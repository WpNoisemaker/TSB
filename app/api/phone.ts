// Premium business line. Two kinds of caller:
//  • Africa's Talking, posting each step of a phone call: ?a=voice&k=PHONE_WEBHOOK_KEY (form-encoded, answered with XML).
//  • The signed-in member: POST {a: save | play | callback | analytics | process}.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { clean, coinRules, db, env, handle, HttpError, notify, phoneE164, safeEqual, user } from '../server/lib.js';
import {
  dequeue, dial, enqueue, greet, insightsFor, lineFor, phoneEnv, placeCall, processPending, processRecording, RECORDINGS, say, tellOwner, voicemail, xml,
} from '../server/phone.js';
import { isOpen, phoneSettings, phoneStats, PHONE_DEFAULTS } from '../src/lib/phone.js';
import type { Call, PhoneSettings } from '../src/lib/types.js';

type Form = Record<string, string | undefined>;

export default handle(async (req: VercelRequest, res: VercelResponse) => {
  const a = String(req.query.a || (req.body as Form)?.a || '');
  if (a === 'voice') return voice(req, res);
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
  const u = await user(req);
  const b = (req.body || {}) as Record<string, unknown>;
  const { data: line } = await db().from('phone_lines').select('id, number, settings, analytics_until, insights').eq('owner', u.id).maybeSingle();
  if (!line) throw new HttpError(404, 'You don’t have a business number yet. TSB assigns one to every Premium member.');

  if (a === 'save') {
    const s = validSettings(b.settings, u.id);
    const { error } = await db().from('phone_lines').update({ settings: s }).eq('id', line.id);
    if (error) throw new HttpError(400, error.message);
    return { settings: s };
  }

  if (a === 'play') {
    const { data: c } = await db().from('calls').select('recording_path, recording_src').eq('id', String(b.id)).eq('owner', u.id).maybeSingle();
    if (!c) throw new HttpError(404, 'Call not found.');
    if (!c.recording_path && c.recording_src) await processPending(u.id, 1);
    const { data: again } = await db().from('calls').select('recording_path').eq('id', String(b.id)).single();
    if (!again?.recording_path) throw new HttpError(404, 'There’s no recording for this call.');
    const { data, error } = await db().storage.from(RECORDINGS).createSignedUrl(again.recording_path, 3600);
    if (error || !data) throw new HttpError(500, 'Could not open the recording.');
    return { url: data.signedUrl };
  }

  if (a === 'callback') {
    const to = phoneE164(String(b.number || ''));
    if (!to) throw new HttpError(400, 'Only Nigerian numbers can be called back from your business line.');
    const s = phoneSettings(line.settings);
    const { data: me } = await db().from('profiles').select('phone').eq('id', u.id).single();
    const mine = s.forward[0] || phoneE164(me?.phone || '');
    if (!mine) throw new HttpError(400, 'Add a forwarding number first. We ring you there, then connect the customer.');
    const today = new Date(Date.now() - 864e5).toISOString();
    const { count } = await db().from('calls').select('id', { count: 'exact', head: true }).eq('owner', u.id).eq('direction', 'out').gte('started_at', today);
    if ((count || 0) >= 40) throw new HttpError(429, 'That’s 40 call-backs in a day. Please try again tomorrow.');
    const sessionId = await placeCall(line.number, mine);
    await db().from('calls').insert({ session_id: sessionId, owner: u.id, line_id: line.id, direction: 'out', caller: to, route: 'dial', status: 'live' });
    return { ringing: mine };
  }

  if (a === 'process') return { processed: await processPending(u.id, 3) };

  if (a === 'analytics') {
    const r = await coinRules();
    const open = !!line.analytics_until && Date.parse(line.analytics_until) > Date.now();
    const since = new Date(Date.now() - 60 * 864e5).toISOString();
    const [{ data: calls }, { data: contacts }, { data: me }] = await Promise.all([
      db().from('calls').select('*').eq('owner', u.id).gte('started_at', since).order('started_at', { ascending: false }).limit(5000),
      db().from('contacts').select('name, phone').eq('owner', u.id).neq('phone', ''),
      db().from('profiles').select('org, title').eq('id', u.id).single(),
    ]);
    const names: Record<string, string> = {};
    for (const c of contacts || []) { const n = phoneE164(c.phone); if (n) names[n] = c.name; }
    const s = phoneSettings(line.settings);
    const stats = phoneStats((calls || []) as Call[], s, names);
    const price = { coins: r.phone_analytics_coins, days: r.phone_analytics_days };
    // Locked: the totals only, so the member sees what they'd get.
    if (!open) return { open: false, until: line.analytics_until, price, teaser: { total: stats.total, callBack: stats.callBack.length, advice: stats.advice.length } };
    const insights = await insightsFor(line.id, line.insights, (calls || []) as Call[], stats, [me?.title, me?.org].filter(Boolean).join(', '))
      .catch((e) => { console.error('insights', e); return line.insights; });
    return { open: true, until: line.analytics_until, price, stats, insights, ai: phoneEnv().insights };
  }

  throw new HttpError(400, 'Unknown action');
});

/** Member settings, checked: Nigerian forwarding numbers only (no premium or foreign numbers on TSB's bill), audio from their own uploads. */
function validSettings(raw: unknown, owner: string): PhoneSettings {
  const x = (raw || {}) as Partial<PhoneSettings>;
  const forward = [...new Set((Array.isArray(x.forward) ? x.forward : []).map((n) => phoneE164(String(n))).filter(Boolean))];
  if ((Array.isArray(x.forward) ? x.forward.filter((n) => String(n).trim()) : []).length !== forward.length) throw new HttpError(400, 'Forwarding numbers must be Nigerian mobile numbers, like 0803 123 4567.');
  if (forward.length > 3) throw new HttpError(400, 'Up to 3 forwarding numbers.');
  const own = `${env.supabaseUrl}/storage/v1/object/public/photos/${owner}/`;
  const audio = (u: unknown) => { const s = clean(u, 500); if (s && !s.startsWith(own)) throw new HttpError(400, 'Upload the audio from the app.'); return s; };
  const hm = (v: unknown, d: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v)) ? String(v) : d);
  const days = [...new Set((x.hours?.days || []).map(Number).filter((d) => d >= 0 && d <= 6))].sort();
  const hours = { days, start: hm(x.hours?.start, '09:00'), end: hm(x.hours?.end, '17:00') };
  if (hours.end <= hours.start) throw new HttpError(400, 'Closing time must be after opening time.');
  return {
    greeting: clean(x.greeting, 400) || PHONE_DEFAULTS.greeting,
    greeting_audio: audio(x.greeting_audio),
    hours,
    closed_message: clean(x.closed_message, 400) || PHONE_DEFAULTS.closed_message,
    forward,
    ring: x.ring === 'together' ? 'together' : 'order',
    record: x.record !== false,
    voicemail: x.voicemail !== false,
    queue: x.queue !== false,
    hold_music: audio(x.hold_music),
  };
}

// ---------- Africa's Talking callbacks ----------
async function voice(req: VercelRequest, res: VercelResponse) {
  if (!env.phoneKey || !safeEqual(String(req.query.k || ''), env.phoneKey)) throw new HttpError(401, 'Not allowed');
  const f = (typeof req.body === 'object' && req.body ? req.body : Object.fromEntries(new URLSearchParams(String(req.body || '')))) as Form;
  const out = (body: string) => { res.setHeader('Content-Type', 'application/xml'); res.status(200).send(body); };
  const sessionId = String(f.sessionId || '');
  if (!sessionId) throw new HttpError(400, 'No session');
  if (f.isActive !== '1') { await finish(f); return void res.status(200).send('OK'); }

  // A voicemail has just been left (partial Record with our callback).
  if (req.query.step === 'vm') {
    if (f.recordingUrl) await db().from('calls').update({ status: 'voicemail', route: 'voicemail', recording_src: f.recordingUrl, recording_kind: 'voicemail' }).eq('session_id', sessionId);
    return out(xml(say('Thank you. We will get back to you soon. Goodbye.')));
  }

  // Call back: the member has picked up; now ring the customer from the business number.
  if (String(f.direction).toLowerCase() === 'outbound') {
    const { data: c } = await db().from('calls').select('caller, line_id').eq('session_id', sessionId).maybeSingle();
    const { data: line } = c?.line_id ? await db().from('phone_lines').select('number, settings').eq('id', c.line_id).single() : { data: null };
    if (!c || !line) return out(xml(say('This call could not be connected.')));
    return out(xml(say('Connecting you now.'), dial([c.caller], phoneSettings(line.settings), line.number)));
  }

  const caller = String(f.callerNumber || '');
  const line = await lineFor(String(f.destinationNumber || ''));
  if (!line) return out(xml('<Reject/>'));
  const s = line.s;

  // The member (or their team) calling their own line from a forwarding phone picks up the next caller on hold.
  if (s.forward.includes(caller)) {
    const { data: waiting } = await db().from('calls').select('id, started_at').eq('line_id', line.id).eq('route', 'queue').eq('status', 'live').order('started_at').limit(1);
    if (!waiting?.length) return out(xml(say('Nobody is waiting on your line. Goodbye.')));
    await db().from('calls').update({ status: 'answered', answered_by: caller, wait_seconds: Math.round((Date.now() - Date.parse(waiting[0].started_at)) / 1000) }).eq('id', waiting[0].id);
    return out(xml(dequeue(line.number, line.id)));
  }

  const open = isOpen(s);
  const busy = open && s.queue && s.forward.length > 0 && !!(await db().from('calls').select('id').eq('line_id', line.id).eq('route', 'dial').eq('status', 'live')
    .gte('started_at', new Date(Date.now() - 2 * 3600e3).toISOString()).limit(1)).data?.length;
  const route = !open ? 'closed' : !s.forward.length ? 'voicemail' : busy ? 'queue' : 'dial';
  await db().from('calls').upsert({ session_id: sessionId, owner: line.owner, line_id: line.id, direction: 'in', caller, route, status: 'live', outside_hours: !open }, { onConflict: 'session_id', ignoreDuplicates: true });

  if (route === 'closed') return out(xml(say(s.closed_message), ...(s.voicemail ? [voicemail()] : [])));
  if (route === 'voicemail') return out(xml(greet(s), ...(s.voicemail ? [voicemail()] : [say('Please call again later. Goodbye.')])));
  if (route === 'queue') {
    await notify(line.owner, 'phone', `Someone is on hold on your business line. Call ${line.number} from your phone to pick up.`, '/me/phone').catch(() => {});
    return out(xml(greet(s), say('All our lines are busy. Please stay on the line and we will be with you shortly.'), enqueue(line.id, s)));
  }
  // Ring the member's phones; if nobody answers, take a message.
  return out(xml(greet(s), dial(s.forward, s), ...(s.voicemail ? [say('Sorry we missed you.'), voicemail()] : [])));
}

/** The last notification of a call: duration, cost, who answered, and the recording. */
async function finish(f: Form) {
  const { data: c } = await db().from('calls').select('*').eq('session_id', String(f.sessionId)).maybeSingle();
  if (!c) return;
  const seconds = Math.round(Number(f.durationInSeconds) || 0);
  const talk = Math.round(Number(f.dialDurationInSeconds) || 0);
  const status = c.status !== 'live' ? c.status
    : talk > 0 || (c.direction === 'out' && seconds > 0) ? 'answered'
    : c.route === 'closed' ? 'closed' : 'missed';
  const patch: Record<string, unknown> = {
    status, ended_at: new Date().toISOString(), seconds, talk_seconds: talk || (status === 'answered' && c.route === 'queue' ? Math.max(0, seconds - c.wait_seconds) : 0),
    answered_by: f.dialDestinationNumber || c.answered_by, hangup: String(f.hangupCause || ''),
    cost: f.amount ? Number(f.amount) : null, currency: String(f.currencyCode || ''),
  };
  if (c.route === 'queue' && status !== 'answered') patch.wait_seconds = seconds;
  const { data: line } = c.line_id ? await db().from('phone_lines').select('settings').eq('id', c.line_id).maybeSingle() : { data: null };
  if (f.recordingUrl && !c.recording_src && !c.recording_path && phoneSettings(line?.settings).record && status === 'answered') {
    patch.recording_src = f.recordingUrl; patch.recording_kind = 'call';
  }
  await db().from('calls').update(patch).eq('id', c.id);
  const done = { ...c, ...patch } as Call & { owner: string; recording_src: string; recording_path: string };
  await tellOwner(done).catch((e) => console.error('phone notify', e));
  await processRecording(done).catch((e) => console.error('recording', c.id, e));
}

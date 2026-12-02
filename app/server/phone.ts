// Premium business line on Africa's Talking (Nigerian +234 numbers, voice XML callbacks).
// Calls: AT posts each step of a call to /api/phone?a=voice&k=PHONE_WEBHOOK_KEY and we answer with XML.
// Recordings are copied into private Supabase storage and transcribed; they're deleted after 90 days.
import Anthropic from '@anthropic-ai/sdk';
import { clean, coinRules, db, env, esc, HttpError, notify, phoneE164 } from './lib.js';
import { linePaid, menuPrompt, phonePlan, phoneSettings, PHONE_DEFAULTS, type PhoneStats } from '../src/lib/phone.js';
import type { Call, Catalog, PhoneInsights, PhoneMenuOption, PhonePlan, PhoneSettings } from '../src/lib/types.js';

export const RECORDINGS = 'call-recordings';
export const KEEP_DAYS = 90;
export const phoneEnv = () => ({
  webhook: !!env.phoneKey,
  callback: !!(env.atUsername && env.atKey),
  transcripts: !!env.openaiKey,
  insights: !!env.anthropicKey,
});
export const webhookUrl = (step = '') => `${env.appUrl}/api/phone?a=voice&k=${encodeURIComponent(env.phoneKey)}${step ? `&step=${step}` : ''}`;

// ---------- Voice XML ----------
export const xml = (...parts: string[]) => `<?xml version="1.0" encoding="UTF-8"?><Response>${parts.join('')}</Response>`;
export const say = (text: string) => `<Say voice="en-US-Standard-C">${esc(text)}</Say>`;
export const play = (url: string) => `<Play url="${esc(url)}"/>`;
export const greet = (s: PhoneSettings) =>
  (s.greeting_audio ? play(s.greeting_audio) : say(s.greeting)) + (s.record ? say('This call may be recorded.') : '');
export const voicemail = () =>
  `<Record finishOnKey="#" maxLength="120" trimSilence="true" playBeep="true" callbackUrl="${esc(webhookUrl('vm'))}">${say('Please leave a message after the tone, then hang up or press hash.')}</Record>`;
export const dial = (numbers: string[], s: PhoneSettings, callerId = '') =>
  `<Dial phoneNumbers="${esc(numbers.join(','))}" record="${s.record}" sequential="${s.ring === 'order'}"${s.hold_music ? ` ringbackTone="${esc(s.hold_music)}"` : ''}${callerId ? ` callerId="${esc(callerId)}"` : ''}/>`;
export const enqueue = (queue: string, s: PhoneSettings) => `<Enqueue name="${esc(queue)}"${s.hold_music ? ` holdMusic="${esc(s.hold_music)}"` : ''}/>`;
export const dequeue = (number: string, queue: string) => `<Dequeue phoneNumber="${esc(number)}" name="${esc(queue)}"/>`;
/** The caller menu. If no key is pressed AT moves on to whatever follows, which is the line's normal route. */
export const menu = (s: PhoneSettings) =>
  `<GetDigits timeout="8" numDigits="1" callbackUrl="${esc(webhookUrl('menu'))}">${say(menuPrompt(s.menu))}</GetDigits>`;
export const menuOption = (s: PhoneSettings, key: string): PhoneMenuOption | undefined => s.menu.options.find((o) => o.key === key);

/** The price of a month: naira and free days from the catalog on tsbcard.ng, coins worked out from the bundles. */
export async function linePlan(): Promise<PhonePlan> {
  const [rules, cat] = await Promise.all([
    coinRules(),
    fetch(`${env.wpUrl}/wp-json/tsb/v1/catalog`).then((r) => (r.ok ? (r.json() as Promise<Catalog>) : null)).catch(() => null),
  ]);
  return phonePlan(rules, cat);
}

/** Line settings, checked, for the member's app and for Admin. Forwarding numbers are Nigerian mobiles only (no
 *  premium or foreign numbers on TSB's bill); audio must be the owner's own upload. */
export function validSettings(raw: unknown, owner: string): PhoneSettings {
  const x = (raw || {}) as Partial<PhoneSettings>;
  const numbers = (list: unknown, max: number, what: string) => {
    const given = (Array.isArray(list) ? list : []).map(String).filter((n) => n.trim());
    if (given.some((n) => !phoneE164(n))) throw new HttpError(400, `${what} must be Nigerian mobile numbers, like 0803 123 4567.`);
    const ok = [...new Set(given.map((n) => phoneE164(n)))];
    if (ok.length > max) throw new HttpError(400, `Up to ${max} ${what.toLowerCase()}.`);
    return ok;
  };
  const forward = numbers(x.forward, 3, 'Forwarding numbers');
  const own = `${env.supabaseUrl}/storage/v1/object/public/photos/${owner}/`;
  const audio = (u: unknown) => { const v = clean(u, 500); if (v && !v.startsWith(own)) throw new HttpError(400, 'Upload the audio from the app.'); return v; };
  const hm = (v: unknown, d: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v)) ? String(v) : d);
  const days = [...new Set((x.hours?.days || []).map(Number).filter((d) => d >= 0 && d <= 6))].sort();
  const hours = { days, start: hm(x.hours?.start, '09:00'), end: hm(x.hours?.end, '17:00') };
  if (hours.end <= hours.start) throw new HttpError(400, 'Closing time must be after opening time.');

  const m = (x.menu || {}) as Partial<PhoneSettings['menu']>;
  const options: PhoneMenuOption[] = [];
  for (const o of Array.isArray(m.options) ? m.options.slice(0, 9) : []) {
    const key = String(o?.key || '');
    if (!/^[1-9]$/.test(key)) throw new HttpError(400, 'Menu keys are 1 to 9.');
    if (options.some((p) => p.key === key)) throw new HttpError(400, `Key ${key} is used twice in the menu.`);
    const label = clean(o.label, 60);
    if (!label) throw new HttpError(400, `Give option ${key} a name, like “sales”.`);
    const action = o.action === 'voicemail' || o.action === 'info' ? o.action : 'ring';
    const opt: PhoneMenuOption = { key, label, action, forward: [], text: '' };
    if (action === 'ring') {
      opt.forward = numbers(o.forward, 3, `Numbers for “${label}”`);
      if (!opt.forward.length && !forward.length) throw new HttpError(400, `Add a number to ring for “${label}”.`);
    }
    if (action === 'info') {
      opt.text = clean(o.text, 600);
      if (!opt.text) throw new HttpError(400, `Write what callers hear for “${label}”.`);
    }
    options.push(opt);
  }
  options.sort((a, b) => a.key.localeCompare(b.key));
  const on = m.on === true && options.length > 0;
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
    menu: { on, prompt: clean(m.prompt, 400), options },
  };
}

/** The line for an AT number, with its owner if they may use it: Premium, not paused, line paid up and not suspended. */
export async function lineFor(number: string) {
  const { data: line } = await db().from('phone_lines').select('id, number, owner, settings, paid_until, suspended').eq('number', number).maybeSingle();
  if (!line?.owner || !linePaid(line)) return null;
  const { data: p } = await db().from('profiles').select('tier, paused').eq('id', line.owner).single();
  if (!p || p.tier !== 'premium' || p.paused) return null;
  return { ...line, owner: line.owner as string, s: phoneSettings(line.settings) };
}

/** Call back from the business number: AT rings the member first, then connects the customer (see the outbound step in /api/phone). */
export async function placeCall(from: string, to: string) {
  if (!env.atUsername || !env.atKey) throw new HttpError(503, 'Calling out isn’t switched on yet (AT_USERNAME and AT_API_KEY).');
  const r = await fetch('https://voice.africastalking.com/call', {
    method: 'POST',
    headers: { apiKey: env.atKey, Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ username: env.atUsername, from, to }),
  });
  const d = (await r.json().catch(() => ({}))) as { entries?: { status: string; sessionId: string; phoneNumber: string }[]; errorMessage?: string };
  const e = d.entries?.[0];
  if (!r.ok || !e || !/queued/i.test(e.status)) throw new HttpError(502, d.errorMessage && d.errorMessage !== 'None' ? d.errorMessage : 'The call couldn’t be placed. Please try again.');
  return e.sessionId;
}

// ---------- After a call: copy the recording, transcribe it, tell the member ----------
export async function processRecording(c: { id: string; owner: string; recording_src: string; recording_path: string }) {
  if (!c.recording_src || c.recording_path) return;
  const r = await fetch(c.recording_src);
  if (!r.ok) throw new Error(`recording ${r.status}`);
  const audio = Buffer.from(await r.arrayBuffer());
  const path = `${c.owner}/${c.id}.mp3`;
  const up = await db().storage.from(RECORDINGS).upload(path, audio, { contentType: 'audio/mpeg', upsert: true });
  if (up.error) throw up.error;
  await db().from('calls').update({ recording_path: path, recording_src: '', transcript_status: env.openaiKey ? 'pending' : 'off' }).eq('id', c.id);
  if (env.openaiKey) {
    const text = await transcribe(audio).catch((e) => { console.error('transcribe', e); return null; });
    await db().from('calls').update(text === null ? { transcript_status: 'failed' } : { transcript: text, transcript_status: 'done' }).eq('id', c.id);
  }
}

/** Speech to text (OpenAI). Nigerian English and Pidgin come through well; set TRANSCRIBE_MODEL to change model. */
async function transcribe(audio: Buffer) {
  if (audio.length > 24 * 1024 * 1024) throw new Error('recording too long to transcribe');
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(audio)], { type: 'audio/mpeg' }), 'call.mp3');
  form.append('model', env.transcribeModel);
  const r = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${env.openaiKey}` }, body: form });
  const d = (await r.json().catch(() => ({}))) as { text?: string; error?: { message: string } };
  if (!r.ok) throw new Error(d.error?.message || `transcribe ${r.status}`);
  return (d.text || '').trim();
}

/** Process recordings that are still waiting (a slow webhook, or a retry from the daily job). */
export async function processPending(owner?: string, limit = 3) {
  let q = db().from('calls').select('id, owner, recording_src, recording_path').neq('recording_src', '').eq('recording_path', '').order('created_at').limit(limit);
  if (owner) q = q.eq('owner', owner);
  const { data } = await q;
  for (const c of data || []) await processRecording(c).catch((e) => console.error('recording', c.id, e));
  return (data || []).length;
}

/** Delete recordings older than 90 days. The call stays in history with its transcript. */
export async function expireRecordings() {
  const cutoff = new Date(Date.now() - KEEP_DAYS * 864e5).toISOString();
  const { data } = await db().from('calls').select('id, recording_path').neq('recording_path', '').lt('started_at', cutoff).limit(500);
  const rows = data || [];
  for (let i = 0; i < rows.length; i += 100) {
    const batch = rows.slice(i, i + 100);
    await db().storage.from(RECORDINGS).remove(batch.map((r) => r.recording_path));
    await db().from('calls').update({ recording_path: '', recording_gone: true }).in('id', batch.map((r) => r.id));
  }
  return rows.length;
}

export async function tellOwner(c: Call & { owner: string }) {
  const who = c.caller || 'a hidden number';
  if (c.status === 'voicemail') await notify(c.owner, 'phone', `Voicemail from ${who}.`, `/me/phone/calls/${c.id}`);
  else if (c.status === 'missed' || c.status === 'closed') await notify(c.owner, 'phone', `Missed call from ${who}${c.status === 'closed' ? ' (after hours)' : ''}.`, `/me/phone/calls/${c.id}`);
}

// ---------- Smart Analytics: what callers ask about, from the transcripts (Claude) ----------
const client = () => new Anthropic({ apiKey: env.anthropicKey });
const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['headline', 'topics', 'actions'],
  properties: {
    headline: { type: 'string', description: 'One sentence: the most useful thing the owner should know about their calls.' },
    topics: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['topic', 'calls'], properties: { topic: { type: 'string' }, calls: { type: 'integer' } } } },
    actions: { type: 'array', items: { type: 'string' } },
  },
};

/** At most once a day per line. Returns null when there's nothing to read or no key. */
export async function insightsFor(lineId: string, cached: PhoneInsights | null, calls: Call[], stats: PhoneStats, business: string) {
  if (!env.anthropicKey) return cached;
  if (cached && Date.now() - Date.parse(cached.at) < 864e5) return cached;
  const said = calls.filter((c) => c.transcript).slice(0, 60)
    .map((c) => `[${c.started_at.slice(0, 16)} · ${c.status}${c.recording_kind === 'voicemail' ? ' · voicemail' : ''}] ${c.transcript.slice(0, 1500)}`);
  if (said.length < 3) return cached;
  const msg = await client().beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema' as const, schema: SCHEMA } },
    system: 'You help a Nigerian small-business owner make decisions from their business phone calls. Be concrete and practical, in plain British English. Name what callers want, what they complain about, and what the owner should change this week. Never invent facts that are not in the calls. Do not quote phone numbers.',
    messages: [{
      role: 'user',
      content: `Business: ${business || 'not given'}\nLast ${stats.days} days: ${stats.total} calls, ${stats.answerRate}% answered, ${stats.callBack.length} waiting for a call back.\n\nTranscripts (most recent first):\n${said.join('\n\n')}\n\nGive a headline, up to 6 topics with how many calls mentioned each, and up to 5 actions.`,
    }],
  });
  if (msg.stop_reason === 'refusal') return cached;
  const text = msg.content.find((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')?.text;
  if (!text) return cached;
  const out = { at: new Date().toISOString(), ...(JSON.parse(text) as Omit<PhoneInsights, 'at'>) };
  await db().from('phone_lines').update({ insights: out }).eq('id', lineId);
  return out;
}

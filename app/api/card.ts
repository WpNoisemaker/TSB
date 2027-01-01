// /c/<token> on the app's address (APP_URL, e.g. tsbcard.vercel.app) → here (see vercel.json). The website also redirects its /c/ paths here.
// GET renders the page and counts the visit. POST handles the forms. Nothing identifies the visitor.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { db, env, handle, HttpError, tokenHash, district, throttle, clean, isEmail, phoneE164, notify } from '../server/lib.js';
import { renderPage, notFound, vcard, type Owner, type PageContent } from '../server/page.js';
import { send, ics } from '../server/mail.js';
import { busy as googleBusy, createEvent } from '../server/google.js';

const LAGOS = 60; // minutes ahead of UTC, no daylight saving

async function load(token: string) {
  if (!/^[A-Za-z0-9-]{10,24}$/.test(token)) return null;
  const { data: card } = await db().from('cards').select('id, card_no, first_opened_at, pack_id, packs(owner, status, tier, size)').eq('token_hash', tokenHash(token)).maybeSingle();
  const pack = card?.packs as unknown as { owner: string | null; status: string; tier: string; size: number } | null;
  if (!card || !pack?.owner || pack.status === 'cancelled') return null;
  const [{ data: owner }, { data: page }, { data: auth }] = await Promise.all([
    db().from('profiles').select('id, name, title, org, city, phone, tier, paused, brand, hours, email_handle, forward_to, mailbox, meet_link, zoom_link').eq('id', pack.owner).single(),
    db().from('pages').select('content').eq('owner', pack.owner).maybeSingle(),
    db().auth.admin.getUserById(pack.owner),
  ]);
  if (!owner || owner.paused) return null; // paused from Admin → Users
  return { card, owner, content: (page?.content || {}) as PageContent, loginEmail: auth.user?.email || '' };
}

type Loaded = NonNullable<Awaited<ReturnType<typeof load>>>;

/** Where page email and bookings reach the cardholder. */
const inboxOf = (l: Loaded) => (l.owner.mailbox as { address?: string } | null)?.address || l.owner.forward_to || l.loginEmail;
const publicEmail = (l: Loaded) => (l.owner.mailbox as { address?: string } | null)?.address || (l.owner.email_handle ? `${l.owner.email_handle}@${env.mailDomain}` : '');

async function event(l: Loaded, type: string, req: VercelRequest) {
  await db().from('page_events').insert({ owner: l.owner.id, card_id: l.card.id, type, district: district(req) });
}

export default handle(async (req: VercelRequest, res: VercelResponse) => {
  const token = String(req.query.t || '');
  const a = String(req.query.a || '');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Referrer-Policy', 'no-referrer');

  const l = await load(token);

  if (req.method === 'GET' && !a) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src https: data:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; base-uri 'none'");
    if (!l) return void res.status(404).send(notFound(env.wpUrl));
    if (!l.card.first_opened_at) {
      await db().from('cards').update({ first_opened_at: new Date().toISOString() }).eq('id', l.card.id).is('first_opened_at', null);
      await event(l, 'card_opened', req);
    }
    await event(l, 'page_view', req);
    return void res.status(200).send(renderPage(l.owner as Owner, l.content, token, env.wpUrl));
  }

  if (!l) throw new HttpError(404, 'This page isn’t available.');

  if (a === 'vcard') {
    await event(l, 'save_clicked', req);
    const links = l.content.links || {};
    res.setHeader('Content-Type', 'text/vcard; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${l.owner.name.replace(/[^\w ]/g, '').trim() || 'contact'}.vcf"`);
    return void res.status(200).send(vcard({ ...(l.owner as Owner), phone: links.phone || l.owner.phone, email: publicEmail(l), website: links.website }));
  }

  if (a === 'ev') {
    const ev = String(req.query.ev);
    if (ev === 'link_opened') await event(l, ev, req);
    return void res.status(204).end();
  }

  if (a === 'slots') return { days: await slots(l, Number(req.query.minutes) || 30) };

  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
  const b = (req.body || {}) as Record<string, string>;
  if (b.website) return { ok: true }; // honeypot: look fine, do nothing
  const first = l.owner.name.split(' ')[0];

  if (a === 'details') {
    await throttle(req, 'details:' + token, 5, 60);
    const name = clean(b.name, 80), email = clean(b.email, 120), phone = clean(b.phone, 30);
    if (!name || !b.consent) throw new HttpError(400, 'Add your name and tick the box to share.');
    if (email && !isEmail(email)) throw new HttpError(400, 'Check the email address.');
    await db().from('contacts').insert({
      owner: l.owner.id, name, email, phone: phoneE164(phone) || phone, source: 'page', stage: 'new',
      how_met: { via: 'scan', card_no: l.card.card_no, at: new Date().toISOString(), place: district(req) },
    });
    await event(l, 'details_sent', req);
    await notify(l.owner.id, 'details', `${name} sent you their details after scanning your card.`, '/network');
    return { ok: true };
  }

  if (a === 'email') {
    await throttle(req, 'email:' + token, 4, 60);
    const name = clean(b.name, 80), email = clean(b.email, 120), message = clean(b.message, 4000);
    if (!name || !isEmail(email) || message.length < 2) throw new HttpError(400, 'Add your name, a valid email and a message.');
    const contact = await findOrAddContact(l, name, email, req);
    await db().from('messages').insert({ owner: l.owner.id, contact_id: contact, direction: 'in', from_name: name, from_email: email, to_email: publicEmail(l), subject: `Message from your TSB page`, body: message, source: 'page' });
    await event(l, 'email_sent', req);
    await notify(l.owner.id, 'email', `${name} emailed you from your page.`, '/inbox');
    const to = inboxOf(l);
    if (to) {
      await send({
        from: `${name} via TSB <hello@${env.mailDomain}>`, to, replyTo: `${name} <${email}>`,
        subject: `${name} wrote from your TSB page`,
        text: `${message}\n\n— ${name} <${email}>\nSent from your TSB page. Reply to this email to answer from your own address.`,
        brand: { title: `${name} wrote to you`, body: message, note: `From ${name} <${email}>, through your TSB page. Reply to this email to answer from your own address.` },
      }, null).catch((e) => console.error('page email', e));
    }
    return { ok: true };
  }

  if (a === 'book') {
    await throttle(req, 'book:' + token, 4, 60);
    const name = clean(b.name, 80), email = clean(b.email, 120), note = clean(b.note, 300);
    const minutes = Number(b.minutes), platform = b.platform === 'zoom' ? 'zoom' : 'meet';
    const start = new Date(String(b.at));
    if (!name || !isEmail(email) || isNaN(start.getTime())) throw new HttpError(400, 'Add your name, a valid email and a time.');
    const free = (await slots(l, minutes)).flatMap((d) => d.slots).some((s) => s.free && s.at === start.toISOString());
    if (!free) throw new HttpError(409, 'That time was just taken. Please pick another.');
    const { data: bk } = await db().from('bookings').insert({ owner: l.owner.id, guest_name: name, guest_email: email, note, starts_at: start.toISOString(), minutes, platform }).select('id').single();
    const contact = await findOrAddContact(l, name, email, req);
    // With Google connected, the meeting goes in their calendar with its own Meet link.
    const meetLink = await createEvent(l.owner.id, { start, minutes, title: `${l.owner.name.split(' ')[0]} and ${name.split(' ')[0]}`, description: note, guest: email, meet: platform === 'meet' }).catch(() => '');
    const link = meetLink || (platform === 'zoom' ? l.owner.zoom_link : l.owner.meet_link);
    if (link) await db().from('bookings').update({ meeting_url: link }).eq('id', bk!.id);
    const when = lagosLabel(start);
    await db().from('messages').insert({ owner: l.owner.id, contact_id: contact, direction: 'in', from_name: name, from_email: email, subject: `Booked: ${when}`, body: `${minutes} minutes on ${platform === 'zoom' ? 'Zoom' : 'Google Meet'}.${note ? `\n\n${note}` : ''}`, source: 'booking' });
    await event(l, 'meeting_booked', req);
    await notify(l.owner.id, 'booking', `${name} booked ${minutes} minutes on ${when}.`, '/meetings');
    const hostEmail = publicEmail(l) || inboxOf(l);
    const invite = ics({ id: bk!.id, start, minutes, title: `${first} and ${name.split(' ')[0]}`, description: `${note}\n${link || 'The meeting link will follow by email.'}`, organizer: hostEmail, attendee: email, url: link });
    const where = link ? `Join: ${link}` : `${first} will send the meeting link.`;
    const facts = `${when} (West Africa Time)\n${minutes} minutes on ${platform === 'zoom' ? 'Zoom' : 'Google Meet'}`;
    const join = link ? { label: 'Join the meeting', url: link } : undefined;
    await Promise.all([
      send({ to: email, replyTo: hostEmail, subject: `Booked with ${l.owner.name}: ${when}`, text: `You’re booked with ${l.owner.name}.\n\n${when} (West Africa Time), ${minutes} minutes on ${platform === 'zoom' ? 'Zoom' : 'Google Meet'}.\n${where}\n\nWant people to book you like this? ${env.wpUrl}/?utm_source=booking`, ics: invite,
        brand: { title: `You’re booked with ${l.owner.name}`, body: `${facts}${link ? '' : `\n\n${where}`}`, button: join, note: `Want people to book you like this? ${env.wpUrl}/?utm_source=booking` } }),
      inboxOf(l) && send({ to: inboxOf(l), replyTo: email, subject: `${name} booked ${minutes} min: ${when}`, text: `${name} <${email}> booked ${minutes} minutes on ${platform === 'zoom' ? 'Zoom' : 'Google Meet'}.\n${note}\n${link ? `Link: ${link}` : 'Add your meeting link in the TSB App (Me → Meetings) so guests get it automatically.'}`, ics: invite,
        brand: { title: `${name} booked you`, body: `${facts}${note ? `\n\n${note}` : ''}${link ? '' : '\n\nAdd your meeting link in the TSB App (Me → Meetings) so guests get it automatically.'}`, button: join, note: `Booked by ${name} <${email}>. Reply to this email to answer them.` } }),
    ].map((p) => Promise.resolve(p).catch((e) => console.error('booking email', e))));
    return { ok: true, when };
  }

  throw new HttpError(400, 'Unknown action');
});

async function findOrAddContact(l: Loaded, name: string, email: string, req: VercelRequest) {
  const { data } = await db().from('contacts').select('id').eq('owner', l.owner.id).ilike('email', email).maybeSingle();
  if (data) return data.id as string;
  const { data: c } = await db().from('contacts').insert({
    owner: l.owner.id, name, email, source: 'page', stage: 'new',
    how_met: { via: 'scan', card_no: l.card.card_no, at: new Date().toISOString(), place: district(req) },
  }).select('id').single();
  return c?.id as string;
}

function lagosLabel(d: Date) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(d);
}

/** Free times over the next week, from the cardholder's hours, minus bookings. */
async function slots(l: Loaded, minutes: number) {
  const h = { days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00', ...(l.owner.hours || {}) } as { days: number[]; start: string; end: string };
  if (!(minutes > 0 && minutes <= 120)) minutes = 30;
  const now = Date.now();
  const { data: taken } = await db().from('bookings').select('starts_at, minutes').eq('owner', l.owner.id).gte('starts_at', new Date(now - 864e5).toISOString());
  const busy = (taken || []).map((t) => [new Date(t.starts_at).getTime(), new Date(t.starts_at).getTime() + t.minutes * 60000])
    .concat(await googleBusy(l.owner.id, new Date(now), new Date(now + 11 * 864e5)));
  const toMin = (s: string) => { const [a, b] = s.split(':').map(Number); return a * 60 + (b || 0); };
  const out: { label: string; slots: { time: string; at: string; free: boolean }[] }[] = [];
  const step = Math.max(15, Math.min(minutes, 30));
  for (let i = 0; i < 10 && out.length < 5; i++) {
    const local = new Date(now + LAGOS * 60000 + i * 864e5); // Lagos wall clock, read with UTC getters
    if (!h.days.includes(local.getUTCDay())) continue;
    const day = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - LAGOS * 60000;
    const list = [];
    for (let m = toMin(h.start); m + minutes <= toMin(h.end); m += step) {
      const s = day + m * 60000, e = s + minutes * 60000;
      if (s < now + 60 * 60000) continue; // at least an hour's notice
      const free = !busy.some(([bs, be]) => s < be && e > bs);
      list.push({ time: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, at: new Date(s).toISOString(), free });
    }
    if (list.some((s) => s.free)) out.push({ label: new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(day + 12 * 3600e3)), slots: list });
  }
  return out;
}


// Email in the app.
//  send    (signed in) Pro sends as name@tsbcard.ng; Premium with a connected mailbox sends as you@yourdomain.
//  mailbox (signed in, Premium) save and test your own mailbox (SMTP).
//  signin  (public)    a branded sign-in email: a link to this app plus the one-time code.
//  inbound (webhook)   mail arriving at name@tsbcard.ng: kept in the app and forwarded to Gmail/Yahoo.
import type { VercelRequest } from '@vercel/node';
import nodemailer from 'nodemailer';
import { db, env, handle, HttpError, user, clean, isEmail, encrypt, safeEqual, notify, throttle } from '../server/lib.js';
import { send, mailReady, type Mailbox } from '../server/mail.js';

export default handle(async (req: VercelRequest) => {
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
  const a = String(req.query.a || (req.body as Record<string, string>)?.a || '');

  if (a === 'inbound') return inbound(req);
  if (a === 'signin') return signin(req);

  const u = await user(req);
  const b = (req.body || {}) as Record<string, string>;
  const { data: me } = await db().from('profiles').select('name, tier, email_handle, mailbox').eq('id', u.id).single();
  if (!me) throw new HttpError(404, 'Profile not found');

  if (a === 'send') {
    const to = clean(b.to, 200), subject = clean(b.subject, 200) || '(no subject)', text = clean(b.body, 20000);
    if (!isEmail(to) || !text) throw new HttpError(400, 'Add an address and a message.');
    const box = me.mailbox as Mailbox | null;
    const fromAddr = box?.address || (me.email_handle ? `${me.email_handle}@${env.mailDomain}` : '');
    if (!fromAddr) throw new HttpError(400, 'Set up your email first (Me → Email).');
    if (!box?.host && !env.resendKey) throw new HttpError(503, `Sending from @${env.mailDomain} is not switched on yet.`);
    await send({ from: `${me.name} <${fromAddr}>`, to, subject, text }, box?.host ? box : null);
    await db().from('messages').insert({ owner: u.id, contact_id: b.contact_id || null, direction: 'out', from_name: me.name, from_email: fromAddr, to_email: to, subject, body: text, source: 'mail', read_at: new Date().toISOString() });
    return { ok: true };
  }

  if (a === 'mailbox') {
    if (me.tier !== 'premium') throw new HttpError(403, 'Connecting your own mailbox comes with TSB Premium.');
    if (b.remove) { await db().from('profiles').update({ mailbox: null }).eq('id', u.id); return { ok: true }; }
    const box = { address: clean(b.address, 200).toLowerCase(), host: clean(b.host, 200), port: Number(b.port) || 465, user: clean(b.user, 200) };
    if (!isEmail(box.address) || !box.host || !box.user || !b.pass) throw new HttpError(400, 'Fill in every field.');
    try {
      await nodemailer.createTransport({ host: box.host, port: box.port, secure: box.port === 465, auth: { user: box.user, pass: b.pass } }).verify();
    } catch {
      throw new HttpError(400, 'Couldn’t sign in to that mailbox. Check the server, port, username and password (an app password if you use 2-step sign-in).');
    }
    await db().from('profiles').update({ mailbox: { ...box, pass_enc: encrypt(b.pass) } }).eq('id', u.id);
    return { ok: true, address: box.address };
  }

  throw new HttpError(400, 'Unknown action');
});

/**
 * The sign-in email. Supabase makes the one-time code; we write the email, so it carries the TSB design
 * and its link always opens APP_URL (Supabase's own email falls back to its Site URL, localhost:3000 by default).
 */
async function signin(req: VercelRequest) {
  // No mail service yet: the app falls back to Supabase's own email.
  if (!mailReady()) return { sent: false };
  const b = (req.body || {}) as Record<string, unknown>;
  const email = clean(b.email, 200).toLowerCase();
  if (!isEmail(email)) throw new HttpError(400, 'Enter your email address.');
  await throttle(req, 'signin', 10, 15);
  await throttle(req, 'signin-to', 4, 15, email);
  // 'recovery' gives the same one-time token as 'magiclink', but never creates an account for an unknown email.
  const { data, error } = await db().auth.admin.generateLink({ type: 'recovery', email });
  if (error?.code === 'user_not_found' || error?.status === 404) throw new HttpError(404, 'That email isn’t on a TSB account. Use your card and code instead.');
  const p = data?.properties;
  if (error || !p?.hashed_token || !p.email_otp) { console.error('signin', error); throw new HttpError(502, 'We couldn’t make a sign-in code. Please try again.'); }
  // After '#', the token stays in the browser: it never reaches server logs or other sites.
  const url = `${env.appUrl}${b.admin ? '/admin' : '/'}#signin=${encodeURIComponent(p.hashed_token)}`;
  const note = 'The link and the code work once, for a limited time. If you didn’t ask to sign in, you can ignore this email.';
  const name = b.admin ? 'TSB Admin' : 'the TSB App';
  await send({
    to: email,
    subject: `${p.email_otp} is your TSB sign-in code`,
    text: `Sign in to ${name}:\n${url}\n\nOr type this code in the app: ${p.email_otp}\n\n${note}\n\nTSB Card`,
    brand: { title: `Sign in to ${name}`, body: 'Tap the button to sign in on this device.', button: { label: 'Sign in', url }, code: p.email_otp, note },
  });
  return { sent: true };
}

/**
 * Incoming mail for name@tsbcard.ng. Point your inbound email provider's webhook here:
 *   POST /api/mail?a=inbound&key=INBOUND_SECRET
 * Accepts Resend's "email.received" event or a plain JSON {from, to, subject, text}.
 */
async function inbound(req: VercelRequest) {
  if (!env.inboundKey || !safeEqual(String(req.query.key || ''), env.inboundKey)) throw new HttpError(401, 'Bad key');
  const raw = (req.body || {}) as Record<string, unknown>;
  let m = (raw.data as Record<string, unknown>) || raw;
  // Resend sends metadata only; fetch the body when it isn't included.
  if (!m.text && !m.html && m.email_id && env.resendKey) {
    const r = await fetch(`https://api.resend.com/emails/receiving/${m.email_id}`, { headers: { Authorization: `Bearer ${env.resendKey}` } });
    if (r.ok) m = { ...m, ...(await r.json()) };
  }
  const list = (v: unknown) => (Array.isArray(v) ? v : [v]).map((x) => String((x as { email?: string })?.email ?? x ?? ''));
  const parse = (s: string) => { const mm = s.match(/^\s*"?([^"<]*)"?\s*<([^>]+)>/); return mm ? { name: mm[1].trim(), email: mm[2].trim().toLowerCase() } : { name: '', email: s.trim().toLowerCase() }; };
  const from = parse(list(m.from)[0] || '');
  const subject = clean(m.subject, 300);
  const text = clean(m.text || String(m.html || '').replace(/<[^>]+>/g, ' '), 20000);

  for (const addr of list(m.to).map((s) => parse(s).email)) {
    const [handleName, domain] = addr.split('@');
    if (domain !== env.mailDomain) continue;
    const { data: p } = await db().from('profiles').select('id, name, forward_to').eq('email_handle', handleName).maybeSingle();
    if (!p) continue;
    const { data: c } = await db().from('contacts').select('id').eq('owner', p.id).ilike('email', from.email).maybeSingle();
    await db().from('messages').insert({ owner: p.id, contact_id: c?.id ?? null, direction: 'in', from_name: from.name || from.email, from_email: from.email, to_email: addr, subject, body: text, source: 'mail' });
    await notify(p.id, 'email', `${from.name || from.email} emailed you.`, '/inbox');
    if (p.forward_to && isEmail(p.forward_to)) {
      await send({ from: `${from.name || from.email} via TSB <hello@${env.mailDomain}>`, to: p.forward_to, replyTo: from.email, subject, text: `${text}\n\n— Sent to ${addr}. Reply from the TSB App to answer as ${addr}.`, brand: { title: subject || '(no subject)', body: text, note: `From ${from.name || from.email} <${from.email}>, sent to ${addr}. Reply from the TSB App to answer as ${addr}.` } }).catch((e) => console.error('forward', e));
    }
  }
  return { ok: true };
}

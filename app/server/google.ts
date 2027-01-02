// Google Calendar + Meet for booked meetings (calendar events and free/busy), and Connect Gmail (send only).
// The two are separate permissions, and nothing here can read anyone's Gmail.
import { randomBytes } from 'node:crypto';
import { db, env, encrypt, decrypt, hmac, safeEqual, HttpError } from './lib.js';

export const googleOn = () => !!(env.googleId && env.googleSecret);
const redirect = () => `${env.appUrl}/api/google?a=callback`;
const SCOPES = ['openid', 'email', 'https://www.googleapis.com/auth/calendar.events', 'https://www.googleapis.com/auth/calendar.freebusy'];

export function authUrl(owner: string) {
  if (!googleOn()) throw new HttpError(503, 'Google Calendar is not switched on yet (GOOGLE_CLIENT_ID).');
  const t = Math.floor(Date.now() / 1000);
  const state = `${owner}.${t}.${hmac(`google:${owner}.${t}`)}`;
  const q = new URLSearchParams({ client_id: env.googleId, redirect_uri: redirect(), response_type: 'code', access_type: 'offline', prompt: 'consent', scope: SCOPES.join(' '), state });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

export function ownerFromState(state: string) {
  const [owner, t, sig] = state.split('.');
  if (!owner || hmac(`google:${owner}.${t}`) !== sig || Date.now() / 1000 - Number(t) > 900) throw new HttpError(400, 'That link expired. Try connecting again.');
  return owner;
}

// ---------- Connect Gmail: send as the cardholder's own address ----------
const SEND = 'https://www.googleapis.com/auth/gmail.send';
export const gmailOn = () => googleOn() && env.googleMail;

/** The Google page, and a nonce kept in a cookie so only the browser that started can finish. */
export function gmailUrl(owner: string, hint = '') {
  if (!gmailOn()) throw new HttpError(503, 'Connect Gmail is not switched on yet.');
  const t = Math.floor(Date.now() / 1000), nonce = randomBytes(16).toString('hex');
  const state = `gmail.${owner}.${t}.${hmac(`gmail:${owner}.${t}.${nonce}`)}`;
  const q = new URLSearchParams({ client_id: env.googleId, redirect_uri: redirect(), response_type: 'code', access_type: 'offline', prompt: 'consent', scope: `openid email ${SEND}`, state });
  if (hint) q.set('login_hint', hint);
  return { url: `https://accounts.google.com/o/oauth2/v2/auth?${q}`, nonce };
}

export function gmailOwner(state: string, nonce: string) {
  const [, owner, t, sig] = state.split('.');
  if (!owner || !nonce || !safeEqual(hmac(`gmail:${owner}.${t}.${nonce}`), sig || '') || Date.now() / 1000 - Number(t) > 900) throw new HttpError(400, 'That link expired. Try connecting again.');
  return owner;
}

/** Swaps Google's code for lasting permission to send. */
export async function gmailConnect(code: string) {
  const t = await token({ code, grant_type: 'authorization_code', redirect_uri: redirect() });
  // People can untick the permission on Google's page.
  if (!t.refresh_token || !(t.scope || '').split(' ').includes(SEND)) throw new HttpError(400, 'Google did not allow sending.');
  const id = JSON.parse(Buffer.from((t.id_token || '').split('.')[1] || 'e30', 'base64url').toString()) as { email?: string; email_verified?: boolean };
  if (!id.email || !id.email_verified) throw new HttpError(400, 'Google did not share the address.');
  return { address: id.email.toLowerCase(), token_enc: encrypt(t.refresh_token) };
}

/** Sends a finished email (RFC 822) from the connected Gmail. It also lands in their Sent folder. */
export async function gmailSend(tokenEnc: string, raw: Buffer) {
  const again = 'Gmail needs you to connect again. Go to Me → Email, disconnect, then connect it once more.';
  const at = await token({ refresh_token: decrypt(tokenEnc), grant_type: 'refresh_token' }).catch((e) => {
    console.error('gmail token', e);
    throw new HttpError(502, again);
  });
  const r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', { method: 'POST', headers: { Authorization: `Bearer ${at.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ raw: raw.toString('base64url') }) });
  if (r.ok) return;
  console.error('gmail', r.status, await r.text());
  throw new HttpError(502, r.status === 401 ? again : 'Gmail could not send this email. Please try again.');
}

async function token(body: Record<string, string>) {
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: env.googleId, client_secret: env.googleSecret, ...body }) });
  const d = await r.json();
  if (!r.ok) throw new HttpError(502, 'Google did not accept the connection. Please try again.');
  return d as { access_token: string; refresh_token?: string; id_token?: string; scope?: string };
}

export async function connect(owner: string, code: string) {
  const t = await token({ code, grant_type: 'authorization_code', redirect_uri: redirect() });
  if (!t.refresh_token) throw new HttpError(400, 'Google did not give long-term access. Remove TSB App in your Google account and connect again.');
  const email = t.id_token ? JSON.parse(Buffer.from(t.id_token.split('.')[1], 'base64url').toString()).email || '' : '';
  await db().from('connections').upsert({ owner, provider: 'google', email, token_enc: encrypt(t.refresh_token) });
}

async function access(owner: string) {
  if (!googleOn()) return null;
  const { data } = await db().from('connections').select('token_enc').eq('owner', owner).eq('provider', 'google').maybeSingle();
  if (!data) return null;
  return (await token({ refresh_token: decrypt(data.token_enc), grant_type: 'refresh_token' })).access_token;
}

/** Busy times on the primary calendar, as [start, end] ms pairs. */
export async function busy(owner: string, from: Date, to: Date): Promise<number[][]> {
  const at = await access(owner).catch(() => null);
  if (!at) return [];
  const r = await fetch('https://www.googleapis.com/calendar/v3/freeBusy', { method: 'POST', headers: { Authorization: `Bearer ${at}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ timeMin: from.toISOString(), timeMax: to.toISOString(), items: [{ id: 'primary' }] }) });
  const d = await r.json().catch(() => ({}));
  return (d.calendars?.primary?.busy || []).map((b: { start: string; end: string }) => [Date.parse(b.start), Date.parse(b.end)]);
}

/** Puts the meeting in the cardholder's calendar, invites the guest, and returns the Meet link. */
export async function createEvent(owner: string, e: { start: Date; minutes: number; title: string; description: string; guest: string; meet: boolean }) {
  const at = await access(owner);
  if (!at) return '';
  const r = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all${e.meet ? '&conferenceDataVersion=1' : ''}`, {
    method: 'POST', headers: { Authorization: `Bearer ${at}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      summary: e.title, description: e.description,
      start: { dateTime: e.start.toISOString() }, end: { dateTime: new Date(e.start.getTime() + e.minutes * 60000).toISOString() },
      attendees: [{ email: e.guest }],
      ...(e.meet ? { conferenceData: { createRequest: { requestId: crypto.randomUUID(), conferenceSolutionKey: { type: 'hangoutsMeet' } } } } : {}),
    }),
  });
  const d = await r.json().catch(() => ({}));
  return (d.hangoutLink as string) || '';
}

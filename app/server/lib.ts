// Shared server helpers for the Vercel functions in /api. Never imported by the browser app.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createHash, createHmac, randomBytes, timingSafeEqual, createCipheriv, createDecipheriv } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';

export const env = {
  supabaseUrl: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
  serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  secret: (process.env.TSB_SECRET || '').trim(),    // shared with WordPress (TSB Core settings); stray spaces or a pasted newline are ignored
  wpUrl: (process.env.WP_URL || 'https://tsbcard.ng').replace(/\/$/, ''),
  appUrl: (process.env.APP_URL || 'https://tsbcard.vercel.app').replace(/\/$/, ''),
  mailDomain: process.env.MAIL_DOMAIN || 'tsbcard.ng',
  resendKey: process.env.RESEND_API_KEY || '',
  mailFrom: process.env.MAIL_FROM || 'TSB Card <hello@tsbcard.ng>',
  inboundKey: process.env.INBOUND_SECRET || '',
  // Optional services. Each feature says so in the app until its keys are set.
  paystackKey: process.env.PAYSTACK_SECRET_KEY || '',
  googleId: process.env.GOOGLE_CLIENT_ID || '',
  googleSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  vapidPublic: process.env.VITE_VAPID_PUBLIC_KEY || '',
  vapidPrivate: process.env.VAPID_PRIVATE_KEY || '',
  cronSecret: process.env.CRON_SECRET || '',
  // Premium business line (Africa's Talking). PHONE_WEBHOOK_KEY goes in each number's callback URL.
  phoneKey: (process.env.PHONE_WEBHOOK_KEY || '').trim(),
  atUsername: (process.env.AT_USERNAME || '').trim(),
  atKey: (process.env.AT_API_KEY || '').trim(),
  openaiKey: (process.env.OPENAI_API_KEY || '').trim(),           // call transcripts
  transcribeModel: process.env.TRANSCRIBE_MODEL || 'gpt-4o-transcribe',
  anthropicKey: (process.env.ANTHROPIC_API_KEY || '').trim(),     // Smart Analytics summaries of what callers ask for
  ownerEmail: (process.env.OWNER_EMAIL || '').trim().toLowerCase(), // opens app.tsbcard.ng/admin with every right
};

let admin: SupabaseClient | null = null;
export function db(): SupabaseClient {
  if (!env.supabaseUrl || !env.serviceKey) throw new HttpError(503, 'The app back end is not configured yet.');
  admin ??= createClient(env.supabaseUrl, env.serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** Wrap a handler: JSON errors, no stack traces to the client. */
export function handle(fn: (req: VercelRequest, res: VercelResponse) => Promise<unknown>) {
  return async (req: VercelRequest, res: VercelResponse) => {
    try {
      const out = await fn(req, res);
      if (!res.headersSent && out !== undefined) res.status(200).json(out);
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) console.error(e);
      if (!res.headersSent) res.status(status).json({ error: e instanceof HttpError ? e.message : 'Something went wrong. Please try again.' });
    }
  };
}

/** The signed-in cardholder, from the Supabase access token the app sends. */
export async function user(req: VercelRequest) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) throw new HttpError(401, 'Please sign in again.');
  const { data, error } = await db().auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'Please sign in again.');
  return data.user;
}

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
export const hmac = (s: string, key = env.secret) => createHmac('sha256', key).update(s).digest('hex');

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// Card tokens: mixed case, no look-alikes (0/O, 1/l/I). 15 characters ≈ 86 bits.
const TOKEN_ABC = '23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
// Activation codes: 8 characters, upper case only, no look-alikes.
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Deterministic from the order, so a replayed webhook gets the same codes back and nothing secret is stored. */
function derive(seed: string, abc: string, len: number) {
  if (!env.secret) throw new HttpError(503, 'TSB_SECRET is not set.');
  let out = '';
  for (let block = 0; out.length < len; block++) {
    for (const b of createHmac('sha256', env.secret).update(`${seed}:${block}`).digest()) {
      if (out.length < len && b < 256 - (256 % abc.length)) out += abc[b % abc.length];
    }
  }
  return out;
}
export const cardToken = (order: string, n: number) => {
  const t = derive(`card:${order}:${n}`, TOKEN_ABC, 15);
  return `${t.slice(0, 5)}-${t.slice(5, 10)}-${t.slice(10)}`;
};
export const activationCode = (order: string) => derive(`code:${order}`, CODE_ABC, 8);
export const tokenHash = (token: string) => sha256('card:' + token.replace(/[^A-Za-z0-9]/g, ''));
export const codeHash = (code: string) => hmac('code:' + code.toUpperCase().replace(/[^A-Z0-9]/g, ''));
export const randomToken = (len = 8) => {
  const b = randomBytes(len * 2);
  let s = '';
  for (const x of b) if (s.length < len && x < 220) s += TOKEN_ABC[x % TOKEN_ABC.length];
  return s;
};

/** City-level location from Vercel's edge headers. Never the IP. */
export function district(req: VercelRequest) {
  const city = decodeURIComponent(String(req.headers['x-vercel-ip-city'] || '')).trim();
  return city.slice(0, 60);
}

/** Short-lived, anonymous rate limit. The key is hashed with a daily salt, never stored raw. */
export async function throttle(req: VercelRequest, scope: string, max: number, minutes: number) {
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const key = sha256(`${scope}:${ip}:${new Date().toISOString().slice(0, 10)}:${env.secret}`);
  const now = new Date();
  const { data } = await db().from('throttle').select('hits, reset_at').eq('key', key).maybeSingle();
  if (!data || new Date(data.reset_at) < now) {
    await db().from('throttle').upsert({ key, hits: 1, reset_at: new Date(now.getTime() + minutes * 60000).toISOString() });
    return;
  }
  if (data.hits >= max) throw new HttpError(429, 'Too many tries. Please wait a few minutes.');
  await db().from('throttle').update({ hits: data.hits + 1 }).eq('key', key);
}

export async function rawBody(req: VercelRequest): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(typeof c === 'string' ? Buffer.from(c) : c);
  return Buffer.concat(chunks).toString('utf8');
}

/** Calls between the website and the app are signed: HMAC-SHA256 over "time.body", 5-minute window. */
export function verifySigned(body: string, time: string, sig: string) {
  if (!env.secret) throw new HttpError(503, 'TSB_SECRET is not set.');
  if (Math.abs(Date.now() / 1000 - Number(time)) > 300) throw new HttpError(401, 'Expired');
  if (!safeEqual(hmac(`${time}.${body}`), String(sig))) throw new HttpError(401, 'Bad signature');
}

export async function callWp(path: string, payload: unknown) {
  if (!env.secret) throw new HttpError(503, 'TSB_SECRET is not set.');
  const body = JSON.stringify(payload);
  const time = String(Math.floor(Date.now() / 1000));
  const r = await fetch(`${env.wpUrl}/wp-json/tsb/v1/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-TSB-Time': time, 'X-TSB-Signature': hmac(`${time}.${body}`) },
    body,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new HttpError(502, (data as { message?: string }).message || 'The website did not answer. Please try again.');
  return data as Record<string, unknown>;
}

// Premium mailbox passwords are encrypted at rest with a key derived from TSB_SECRET.
const key = () => createHash('sha256').update('mailbox:' + env.secret).digest();
export function encrypt(text: string) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
}
export function decrypt(blob: string) {
  const [iv, tag, enc] = blob.split('.').map((s) => Buffer.from(s, 'base64'));
  const d = createDecipheriv('aes-256-gcm', key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
}

export const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const clean = (s: unknown, max = 500) => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);

/** Nigerian numbers → +234…; anything else with a + is kept. */
export function phoneE164(raw: string) {
  let d = raw.replace(/\D/g, '');
  if (raw.trim().startsWith('+') && !d.startsWith('234')) return '+' + d;
  if (d.startsWith('234')) d = d.slice(3);
  d = d.replace(/^0+/, '');
  return /^[789]\d{9}$/.test(d) ? '+234' + d : '';
}

/** In-app notification, plus a push to the owner's phones when they've switched push on. */
export async function notify(owner: string, kind: string, text: string, link = '') {
  await db().from('notifications').insert({ owner, kind, text, link });
  const { pushTo } = await import('./push.js');
  await pushTo(owner, kind, text, link).catch((e) => console.error('push', e));
}

/** The coin economy (coin_rules table): every amount earned, charged or sold. Edit the table to tune it. */
export async function coinRules(): Promise<Record<string, number>> {
  const { data, error } = await db().from('coin_rules').select('key, value');
  if (error) throw new HttpError(500, 'Could not read the coin rules.');
  return Object.fromEntries((data || []).map((r: { key: string; value: number }) => [r.key, r.value]));
}

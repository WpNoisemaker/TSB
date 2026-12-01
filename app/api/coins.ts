// Buying coins on the web app with Paystack. Native builds will swap this for App Store / Play billing.
import type { VercelRequest } from '@vercel/node';
import { createHmac } from 'node:crypto';
import { coinRules, db, env, handle, HttpError, user, rawBody, randomToken, safeEqual, notify } from '../server/lib.js';

// Four bundles in naira. Sizes and prices live in the coin_rules table (bundle_N_coins, bundle_N_naira).
async function bundles() {
  const r = await coinRules();
  return [1, 2, 3, 4].filter((n) => r[`bundle_${n}_coins`] > 0 && r[`bundle_${n}_naira`] > 0)
    .map((n) => ({ id: `b${n}`, coins: r[`bundle_${n}_coins`], naira: r[`bundle_${n}_naira`], ...(n === 2 ? { popular: true } : {}) }));
}

async function paystack(path: string, body?: unknown) {
  if (!env.paystackKey) throw new HttpError(503, 'Buying coins is not switched on yet (PAYSTACK_SECRET_KEY).');
  const r = await fetch(`https://api.paystack.co${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${env.paystackKey}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.status) throw new HttpError(502, d.message || 'Paystack did not answer. Please try again.');
  return d.data;
}

/** Idempotent: credits a paid order once, whoever gets here first (redirect or webhook). */
async function settle(reference: string) {
  const { data: o } = await db().from('coin_orders').select('*').eq('reference', reference).maybeSingle();
  if (!o) throw new HttpError(404, 'Payment not found.');
  if (o.status === 'paid') return o.coins as number;
  const t = await paystack(`/transaction/verify/${encodeURIComponent(reference)}`);
  if (t.status !== 'success' || Number(t.amount) !== o.amount) throw new HttpError(402, 'The payment hasn’t gone through yet.');
  const { data: won } = await db().from('coin_orders').update({ status: 'paid' }).eq('reference', reference).eq('status', 'pending').select('reference');
  if (won?.length) {
    await db().from('coins').insert({ owner: o.owner, amount: o.coins, reason: `Bought ${o.coins.toLocaleString('en-NG')} coins` });
    await notify(o.owner, 'coins', `${o.coins.toLocaleString('en-NG')} coins added.`, '/me/coins');
  }
  return o.coins as number;
}

export const config = { api: { bodyParser: false } };

export default handle(async (req: VercelRequest) => {
  const a = String(req.query.a || '');
  if (a === 'bundles') return { bundles: await bundles(), on: !!env.paystackKey };

  if (a === 'hook') {
    const body = await rawBody(req);
    const sig = createHmac('sha512', env.paystackKey).update(body).digest('hex');
    if (!env.paystackKey || !safeEqual(sig, String(req.headers['x-paystack-signature'] || ''))) throw new HttpError(401, 'Bad signature');
    const ev = JSON.parse(body);
    if (ev.event === 'charge.success' && String(ev.data?.reference || '').startsWith('coins_')) await settle(ev.data.reference).catch(() => {});
    return { ok: true };
  }

  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
  const u = await user(req);
  const b = JSON.parse((await rawBody(req)) || '{}') as { bundle?: string; reference?: string };
  if (a === 'buy') {
    const bundle = (await bundles()).find((x) => x.id === b.bundle);
    if (!bundle) throw new HttpError(400, 'Pick a bundle.');
    const reference = `coins_${randomToken(12)}`;
    await db().from('coin_orders').insert({ reference, owner: u.id, coins: bundle.coins, amount: bundle.naira * 100 });
    const t = await paystack('/transaction/initialize', { email: u.email, amount: bundle.naira * 100, reference, currency: 'NGN', callback_url: `${env.appUrl}/me/buy?ref=${reference}`, metadata: { kind: 'coins' } });
    return { url: t.authorization_url };
  }
  if (a === 'verify') return { coins: await settle(String(b.reference || '')) };
  throw new HttpError(400, 'Unknown action');
});

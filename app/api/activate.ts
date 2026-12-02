// Unlocking the app: scan one of your cards, enter the 8-character code from the packaging.
// The same two things sign you back in on a new phone. No sign-up form.
import type { VercelRequest } from '@vercel/node';
import { coinRules, db, handle, HttpError, tokenHash, codeHash, throttle, notify, env, callWp } from '../server/lib.js';

type Pack = { id: string; owner: string | null; tier: 'pro' | 'premium'; size: number; status: string; printed: Record<string, string>; buyer: Record<string, string>; finish: string; layout: string };
const PACK = 'id, owner, tier, size, status, printed, buyer, finish, layout';

async function packByToken(token: string) {
  const { data } = await db().from('cards').select(`card_no, packs(${PACK})`).eq('token_hash', tokenHash(token)).maybeSingle();
  return data ? { pack: data.packs as unknown as Pack, cardNo: data.card_no as number } : null;
}

export default handle(async (req: VercelRequest) => {
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
  const b = (req.body || {}) as { step?: string; token?: string; code?: string };
  const token = String(b.token || '').trim();

  if (b.step === 'scan') {
    await throttle(req, 'scan', 30, 15);
    const found = token && (await packByToken(token));
    if (!found || found.pack.status === 'cancelled') throw new HttpError(404, 'That isn’t a TSB Card we know. Try another card from your pack.');
    const p = found.pack;
    return { tier: p.tier, size: p.size, finish: p.finish, layout: p.layout, printed: p.printed, card_no: found.cardNo, claimed: !!p.owner };
  }

  if (b.step !== 'claim') throw new HttpError(400, 'Unknown step');
  await throttle(req, 'claim', 5, 15);
  const code = String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 8) throw new HttpError(400, 'The code has 8 characters. Check the inside of your packaging.');

  let pack: Pack | null = null;
  if (token) pack = (await packByToken(token))?.pack ?? null;
  else {
    const { data } = await db().from('packs').select(PACK).eq('code_hash', codeHash(code)).maybeSingle();
    pack = data as Pack | null;
  }
  if (!pack || pack.status === 'cancelled') throw new HttpError(404, 'That code didn’t match this pack. Check it and try again.');
  const { data: check } = await db().from('packs').select('code_hash').eq('id', pack.id).single();
  if (check?.code_hash !== codeHash(code)) throw new HttpError(400, 'That code didn’t match this pack. Check it and try again.');

  const email = String(pack.buyer.email || '').toLowerCase();
  if (!email) throw new HttpError(409, 'This pack has no email on its order. Message us on WhatsApp and we’ll sort it out.');

  // The account: one per buyer email. Create it the first time.
  let uid = pack.owner;
  if (!uid) {
    const created = await db().auth.admin.createUser({ email, email_confirm: true, user_metadata: { name: pack.buyer.name } });
    if (created.data.user) uid = created.data.user.id;
    else {
      const { data: link } = await db().auth.admin.generateLink({ type: 'magiclink', email });
      uid = link.user?.id ?? null;
    }
    if (!uid) throw new HttpError(500, 'Could not set up your account. Please try again.');
  }

  const { data: existing } = await db().from('profiles').select('id, tier').eq('id', uid).maybeSingle();
  if (!existing) {
    const pr = pack.printed;
    const handle = await freeHandle(pack.buyer.handle || pr.name || email.split('@')[0]);
    await db().from('profiles').insert({
      id: uid, name: pr.name || pack.buyer.name || '', title: pr.title || '', org: pr.org || '', city: pr.city || '',
      phone: pack.buyer.phone || '', tier: pack.tier, email_handle: pack.tier === 'pro' ? handle : null, forward_to: email,
      pseudonym: pseudonym(),
    });
    await db().from('pages').insert({ owner: uid, content: { bio: '', services: [], portfolio: [], achievements: [], links: { phone: pack.buyer.phone || '' }, show: {} } });
  } else if (pack.tier === 'premium' && existing.tier !== 'premium') {
    await db().from('profiles').update({ tier: 'premium' }).eq('id', uid);
  }

  if (pack.status !== 'active') {
    await db().from('packs').update({ owner: uid, status: 'active', activated_at: new Date().toISOString() }).eq('id', pack.id);
    const welcome = (await coinRules())[pack.tier === 'premium' ? 'welcome_premium' : 'welcome_pro'] ?? 0;
    const reason = `Welcome to TSB ${pack.tier === 'premium' ? 'Premium' : 'Pro'}`;
    const { count } = await db().from('coins').select('id', { count: 'exact', head: true }).eq('owner', uid).eq('reason', reason);
    if (!count && welcome > 0) {
      await db().from('coins').insert({ owner: uid, amount: welcome, reason });
      await notify(uid, 'coins', `${welcome} welcome coins are in your wallet.`, '/me');
    }
    tellWebsite(pack.id).catch(() => {});
  }

  // Sign in on this phone: a one-time token the app exchanges for a session.
  const { data: link, error } = await db().auth.admin.generateLink({ type: 'magiclink', email, options: { redirectTo: env.appUrl } });
  if (error || !link.properties?.hashed_token) throw new HttpError(500, 'Could not sign you in. Please try again.');
  return { email, token_hash: link.properties.hashed_token, first: !existing };
});

/** Let the website mark the order as Active. Best effort. */
async function tellWebsite(packId: string) {
  const { data } = await db().from('packs').select('woo_order').eq('id', packId).single();
  if (!data?.woo_order) return;
  await callWp('app-event', { event: 'activated', order: data.woo_order });
}

async function freeHandle(base: string) {
  const h = base.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').split('.').slice(0, 2).join('.').slice(0, 30) || 'me';
  for (let i = 1; i < 50; i++) {
    const tryH = i === 1 ? h : `${h}${i}`;
    const { data } = await db().from('profiles').select('id').eq('email_handle', tryH).maybeSingle();
    if (!data) return tryH;
  }
  return `${h}.${Date.now().toString(36)}`;
}

const ADJ = ['Quiet', 'Amber', 'Bright', 'Calm', 'Swift', 'Silver', 'Steady', 'Bold', 'Gentle', 'Clear'];
const NOUN = ['Falcon', 'Heron', 'Baobab', 'River', 'Kestrel', 'Lion', 'Harbour', 'Cedar', 'Eagle', 'Delta'];
const pseudonym = () => `${ADJ[Math.floor(Math.random() * ADJ.length)]} ${NOUN[Math.floor(Math.random() * NOUN.length)]} ${10 + Math.floor(Math.random() * 89)}`;

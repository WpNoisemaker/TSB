// Creates (or updates) the superadmin sign-in account, pre-verified, using the
// Supabase service role, and gives it a normal cardholder profile so the same
// account can use the app like any member. The owner is whoever's email matches
// OWNER_EMAIL in Vercel; this makes sure that email has:
//   1. a confirmed Supabase auth account (nothing to click),
//   2. a password, if you pass one, for email + password sign-in at /admin,
//   3. a cardholder profile row, so signing in opens the app as a member.
// Safe to run again. It won't overwrite a profile that already exists.
//
// Run from the app/ folder with the project's Supabase values in your shell, e.g.:
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
//     node scripts/make-owner.mjs you@example.com 'a-long-password'
// Email and password can also come from OWNER_EMAIL and OWNER_PASSWORD.
// Optional: OWNER_NAME (shown in the app, default "Bello"), OWNER_TIER (pro|premium, default premium).
import { createClient } from '@supabase/supabase-js';
import { createHash, randomBytes } from 'node:crypto';

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const appUrl = (process.env.APP_URL || 'https://app.tsbcard.ng').replace(/\/$/, '');
const email = (process.argv[2] || process.env.OWNER_EMAIL || '').trim().toLowerCase();
const password = process.argv[3] || process.env.OWNER_PASSWORD || '';
const name = process.env.OWNER_NAME || 'Bello';
const tier = process.env.OWNER_TIER === 'pro' ? 'pro' : 'premium';
const makeCard = process.env.OWNER_CARD !== '0'; // mint a complimentary card unless OWNER_CARD=0

const TOKEN_ABC = '23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const randToken = () => { const b = randomBytes(40); let s = ''; for (const x of b) if (s.length < 15 && x < 220) s += TOKEN_ABC[x % TOKEN_ABC.length]; return `${s.slice(0, 5)}-${s.slice(5, 10)}-${s.slice(10, 15)}`; };
const tokenHash = (t) => sha256('card:' + t.replace(/[^A-Za-z0-9]/g, ''));

if (!url || !key) { console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.'); process.exit(1); }
if (!email || !email.includes('@')) { console.error('Pass the owner email, e.g. node scripts/make-owner.mjs you@example.com'); process.exit(1); }
if (password && password.length < 10) { console.error('Use a password of at least 10 characters.'); process.exit(1); }

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

// Find an existing auth account for this email (listUsers is paged).
let found = null;
for (let page = 1; page <= 50 && !found; page++) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) { console.error('Could not read users:', error.message); process.exit(1); }
  found = data.users.find((u) => (u.email || '').toLowerCase() === email) || null;
  if (data.users.length < 1000) break;
}

let id;
if (found) {
  id = found.id;
  const patch = { email_confirm: true };
  if (password) patch.password = password;
  const { error } = await db.auth.admin.updateUserById(id, patch);
  if (error) { console.error('Could not update the account:', error.message); process.exit(1); }
  console.log(`Updated ${email}: confirmed${password ? ', password set' : ''}.`);
} else {
  const payload = { email, email_confirm: true, user_metadata: { name } };
  if (password) payload.password = password;
  const { data, error } = await db.auth.admin.createUser(payload);
  if (error || !data.user) { console.error('Could not create the account:', error?.message); process.exit(1); }
  id = data.user.id;
  console.log(`Created ${email}: confirmed${password ? ', password set' : ''}.`);
}

// Give it a cardholder profile so the app opens as a member. Don't clobber an existing one.
const { error: pErr } = await db.from('profiles').upsert({ id, name, tier }, { onConflict: 'id', ignoreDuplicates: true });
if (pErr) { console.error('Could not create the profile:', pErr.message); process.exit(1); }
// The card page reads from a pages row; make sure one exists.
await db.from('pages').upsert({ owner: id, content: { bio: '', services: [], portfolio: [], achievements: [], links: {}, show: {} } }, { onConflict: 'owner', ignoreDuplicates: true });
console.log(`Cardholder profile ready (${tier}). You can edit the name and details in the app under Me.`);

// Mint a complimentary card (one pack + one card) so the account has a shareable card page.
if (makeCard) {
  const { count } = await db.from('packs').select('id', { count: 'exact', head: true }).eq('owner', id);
  if (count) {
    console.log('Card: this account already has a pack — leaving it as is.');
  } else {
    const { data: pack, error: packErr } = await db.from('packs').insert({
      owner: id, tier, size: 1, status: 'active',
      code_hash: sha256('comp:' + randomBytes(16).toString('hex')), // not used; status is already active
      finish: 'black', layout: 'horizontal',
      printed: { name, title: '', org: '', city: '' }, buyer: { name, email },
      activated_at: new Date().toISOString(),
    }).select('id').single();
    if (packErr) { console.error('Could not create the card pack:', packErr.message); process.exit(1); }
    const token = randToken();
    const { error: cardErr } = await db.from('cards').insert({ pack_id: pack.id, card_no: 1, token_hash: tokenHash(token) });
    if (cardErr) { console.error('Could not create the card:', cardErr.message); process.exit(1); }
    console.log(`Complimentary card ready. Your shareable card link: ${appUrl}/c/${token}`);
  }
}

console.log('Now make sure OWNER_EMAIL in Vercel is exactly this email, then sign in at /admin, or open the app itself.');

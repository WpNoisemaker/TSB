// Creates (or updates) the superadmin sign-in account, pre-verified, using the
// Supabase service role. The owner is whoever's email matches OWNER_EMAIL in Vercel;
// this script makes sure that email has a Supabase auth account it can sign in to,
// already confirmed so there is nothing to click. Pass a password to turn on
// email + password sign-in at /admin. Safe to run again.
//
// Run from the app/ folder with the project's Supabase values in your shell, e.g.:
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
//     node scripts/make-owner.mjs you@example.com 'your-strong-password'
// The email and password can also come from OWNER_EMAIL and OWNER_PASSWORD.
// Leave the password out to set up a code-only (passwordless) account.
import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const email = (process.argv[2] || process.env.OWNER_EMAIL || '').trim().toLowerCase();
const password = process.argv[3] || process.env.OWNER_PASSWORD || '';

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

if (found) {
  const patch = { email_confirm: true };
  if (password) patch.password = password;
  const { error } = await db.auth.admin.updateUserById(found.id, patch);
  if (error) { console.error('Could not update the account:', error.message); process.exit(1); }
  console.log(`Updated ${email}: confirmed${password ? ', password set' : ''}.`);
} else {
  const payload = { email, email_confirm: true, user_metadata: { name: 'Owner' } };
  if (password) payload.password = password;
  const { error } = await db.auth.admin.createUser(payload);
  if (error) { console.error('Could not create the account:', error.message); process.exit(1); }
  console.log(`Created ${email}: confirmed${password ? ', password set' : ''}.`);
}

console.log('Now make sure OWNER_EMAIL in Vercel is exactly this email, then open /admin and sign in.');

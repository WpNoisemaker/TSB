// Runs supabase/schema.sql in an in-memory Postgres (PGlite) with stubs for Supabase's auth/storage.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
const db = new PGlite();
await db.exec(`
  create role authenticated; create role anon; create role service_role;
  create schema auth; create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
  create schema storage; create table storage.buckets (id text primary key, name text, public boolean);
  create table storage.objects (id serial, bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(text) returns text[] language sql as $$ select string_to_array($1, '/') $$;
`);
const sql = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8').replace(/create extension[^;]+;/, '');
await db.exec(sql);
await db.exec(sql); // must be re-runnable
const u = '11111111-1111-1111-1111-111111111111', v = '22222222-2222-2222-2222-222222222222';
await db.exec(`insert into auth.users values ('${u}'),('${v}');
insert into profiles (id, name, tier, pseudonym) values ('${u}','Bello Habeeb Adeshina','pro','Quiet Falcon 82'),('${v}','Ada','premium','Amber Heron 14');
select set_config('request.uid','${u}', false);`);
await db.exec(`insert into posts (author, room, title, as_pseudonym) values ('${u}','hiring','First hire: equity or cash?', true)`);
await db.exec(`insert into posts (author, room, title) values ('${u}','hiring','Second post'),('${u}','hiring','Third'),('${u}','hiring','Fourth')`);
console.log((await db.query(`select author_name, author_tier, mine from community_posts order by created_at`)).rows);
console.log((await db.query(`select sum(amount)::int as coins from coins where owner='${u}'`)).rows);
console.log((await db.query(`select claim_daily() as a, claim_daily() as b`)).rows);
try { await db.exec(`insert into saved_posts (owner, post_id) select '${u}', id from posts limit 1`); } catch (e) { console.log('pro save blocked:', e.message); }
// Stories: free_episodes free, then episode_price coins each, once. Prices come from coin_rules.
const price = (await db.query(`select coin_rule('episode_price_pro') p`)).rows[0].p;
await db.exec(`insert into coins (owner, amount, reason) values ('${u}', 500, 'Test top-up')`);
await db.exec(`insert into content (kind, title) values ('story','Test'); insert into episodes (story_id, n, title, body) select id, g, 'Ep '||g, 'Body '||g from content, generate_series(1,3) g`);
const ep3 = (await db.query(`select id from episodes where n = 3`)).rows[0].id;
const before = (await db.query(`select sum(amount)::int s from coins where owner='${u}'`)).rows[0].s;
await db.query(`select read_episode(${ep3})`); await db.query(`select read_episode(${ep3})`);
const after = (await db.query(`select sum(amount)::int s from coins where owner='${u}'`)).rows[0].s;
if (before - after !== price) throw new Error('episode charge wrong: ' + (before - after));
// Therapy: time bank enforced.
await db.exec(`insert into profiles (id, name, is_therapist) select '${v}', 'x', true where false; insert into therapists (id, name) values ('${v}', 'Dr Ada')`);
try { await db.exec(`insert into therapy_sessions (therapist, starts_at) values ('${v}', now() + interval '2 days')`); throw new Error('bank not enforced'); } catch (e) { if (!/therapy time/.test(e.message)) throw e; }
await db.exec(`update profiles set therapy_minutes = 120 where id = '${u}'; insert into therapy_sessions (therapist, starts_at) values ('${v}', now() + interval '2 days')`);
// Premium: daily claim plus the monthly allowance, once.
await db.exec(`select set_config('request.uid','${v}', false)`);
const prem = (await db.query(`select claim_daily() as a`)).rows[0].a;
if (prem !== 205) throw new Error('premium claim wrong: ' + prem);
// Business line: each month costs phone_line_coins, needs a line and enough coins, and extends 30 days.
await db.exec(`insert into phone_lines (number, owner) values ('+2342012345678', '${v}')`);
try { await db.query(`select buy_phone_line('${v}', 5625, 30)`); throw new Error('line sold without coins'); } catch (e) { if (!/coins for 30/.test(e.message)) throw e; }
const ap = (await db.query(`select coin_rule('phone_line_coins') p`)).rows[0].p;
await db.exec(`insert into coins (owner, amount, reason) values ('${v}', ${ap}, 'Test top-up')`);
const until = (await db.query(`select buy_phone_line('${v}', 5625, 30) t`)).rows[0].t;
if (!(new Date(until) > new Date(Date.now() + 29 * 864e5))) throw new Error('line not extended');
if ((await db.query(`select sum(amount)::int s from coins where owner='${v}'`)).rows[0].s !== 205) throw new Error('line charge wrong');
await db.exec(`insert into calls (owner, line_id, caller) select '${v}', id, '+2348030000000' from phone_lines`);
await db.exec(`select set_config('request.uid','${u}', false)`);
console.log((await db.query(`select key, value from coin_rules order by key`)).rows.map((r) => `${r.key}=${r.value}`).join(' '));
console.log('schema ok');

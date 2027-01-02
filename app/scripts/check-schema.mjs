// Runs supabase/schema.sql in an in-memory Postgres (PGlite) with stubs for Supabase's auth/storage.
import { PGlite } from '@electric-sql/pglite';
import { existsSync, readFileSync } from 'node:fs';
const db = new PGlite();
await db.exec(`
  create role authenticated; create role anon;
  alter default privileges in schema public grant all on tables to anon, authenticated; -- as Supabase does
  create schema auth; create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
  create schema storage; create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id serial, bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(text) returns text[] language sql as $$ select string_to_array($1, '/') $$;
`);
const sql = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8').replace(/create extension[^;]+;/, '');
await db.exec(sql);
await db.exec(sql); // must be re-runnable
// The first five stories are added once, and each file they point at ships with the app.
const seeded = (await db.query(`select video_url, image_url from content where kind = 'video' and published`)).rows;
if (seeded.length !== 5) throw new Error('starter videos: ' + seeded.length);
for (const f of seeded.flatMap(Object.values)) if (!existsSync(new URL('../public' + new URL(f).pathname, import.meta.url))) throw new Error('missing file ' + f);
await db.exec(`delete from content`);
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
// Stories: 2 free episodes, then 20 coins each, once.
await db.exec(`insert into content (kind, title) values ('story','Test'); insert into episodes (story_id, n, title, body) select id, g, 'Ep '||g, 'Body '||g from content, generate_series(1,3) g`);
const ep3 = (await db.query(`select id from episodes where n = 3`)).rows[0].id;
const before = (await db.query(`select sum(amount)::int s from coins where owner='${u}'`)).rows[0].s;
await db.query(`select read_episode(${ep3})`); await db.query(`select read_episode(${ep3})`);
const after = (await db.query(`select sum(amount)::int s from coins where owner='${u}'`)).rows[0].s;
if (before - after !== 20) throw new Error('episode charge wrong: ' + (before - after));
// Therapy: time bank enforced.
await db.exec(`insert into profiles (id, name, is_therapist) select '${v}', 'x', true where false; insert into therapists (id, name) values ('${v}', 'Dr Ada')`);
// Availability: a weekly time, a one-off dated time, and a day off that blocks the weekly time.
const lagos = (days) => { const d = new Date(Date.now() + days * 864e5).toISOString().slice(0, 10); return { d, dow: new Date(d + 'T12:00:00Z').getUTCDay() || 7 }; };
const w = lagos(3), o = lagos(4), off = lagos(10);
await db.exec(`update therapists set slots = '[{"day": ${w.dow}, "start": "18:00"}, {"day": ${off.dow}, "start": "09:00"}]', dates = '[{"date": "${o.d}", "start": "14:30"}]', days_off = '["${off.d}"]' where id = '${v}'`);
const at = (d, hm) => `'${d}T${hm}:00+01:00'`;
try { await db.exec(`insert into therapy_sessions (therapist, starts_at) values ('${v}', ${at(w.d, '18:00')})`); throw new Error('bank not enforced'); } catch (e) { if (!/therapy time/.test(e.message)) throw e; }
await db.exec(`update profiles set therapy_minutes = 600 where id = '${u}'; insert into therapy_sessions (therapist, starts_at) values ('${v}', ${at(w.d, '18:00')})`);
await db.exec(`insert into therapy_sessions (therapist, starts_at) values ('${v}', ${at(o.d, '14:30')})`);
for (const [d, hm, why] of [[w.d, '19:00', 'not a weekly time'], [o.d, '15:00', 'not the dated time'], [off.d, '09:00', 'day off']]) {
  try { await db.exec(`insert into therapy_sessions (therapist, starts_at) values ('${v}', ${at(d, hm)})`); throw new Error('availability not enforced: ' + why); } catch (e) { if (!/isn’t open/.test(e.message)) throw e; }
}
// Business stories: the feed shows published videos only, with counts and your own like and save.
await db.exec(`insert into content (kind, title, video_url, published) values ('video','Live','https://x/a.mp4',true),('video','Draft','https://x/b.mp4',false),('video','No file','',true)`);
const live = (await db.query(`select id from content where title = 'Live'`)).rows[0].id;
await db.exec(`insert into content_likes (owner, content_id) values ('${u}', ${live}), ('${v}', ${live}); insert into content_saves (owner, content_id) values ('${v}', ${live})`);
const feed = (await db.query(`select title, likes, liked, saved from video_feed`)).rows;
if (JSON.stringify(feed) !== JSON.stringify([{ title: 'Live', likes: 2, liked: true, saved: false }])) throw new Error('video feed wrong: ' + JSON.stringify(feed));
// A member only sees and changes their own likes.
await db.exec(`grant usage on schema public, auth to authenticated; grant all on content_likes to authenticated; set role authenticated`);
const mine = (await db.query(`select count(*)::int n from content_likes`)).rows[0].n;
await db.exec(`delete from content_likes`);
let forged = false;
try { await db.exec(`insert into content_likes (owner, content_id) values ('${v}', ${live})`); forged = true; } catch { /* blocked, as it should be */ }
await db.exec(`reset role`);
const left = (await db.query(`select count(*)::int n from content_likes`)).rows[0].n;
if (mine !== 1 || left !== 1 || forged) throw new Error(`likes not private: ${mine} ${left} ${forged}`);
// News posted by hand: members read published posts, not drafts.
await db.exec(`insert into content (kind, title, body, published) values ('news','Out','Text',true),('news','Not yet','Text',false); grant usage on schema public, auth to authenticated; set role authenticated`);
const posts = (await db.query(`select title from content where kind = 'news'`)).rows;
await db.exec(`reset role`);
if (JSON.stringify(posts) !== '[{"title":"Out"}]') throw new Error('news posts wrong: ' + JSON.stringify(posts));
// Only the server publishes: a signed-in member can't add, change or delete videos, through the table, the view or storage.
await db.exec(`grant usage on schema storage, public, auth to authenticated, anon; grant all on storage.objects to authenticated, anon; grant usage on all sequences in schema storage to authenticated, anon;
  drop policy if exists loose on storage.objects; create policy loose on storage.objects for all using (true) with check (true); -- even if someone adds a wide-open policy
  insert into storage.objects (bucket_id, name) values ('stories', 'team.mp4')`);
const state = async () => JSON.stringify((await db.query(`select (select jsonb_agg(c order by id) from content c) c, (select jsonb_agg(o order by id) from storage.objects o) o`)).rows);
const was = await state();
for (const role of ['authenticated', 'anon']) for (const q of [
  `insert into content (kind, title, video_url) values ('video','Mine','https://x/c.mp4')`, `update content set title = 'Mine'`, `delete from content`,
  `insert into video_feed (title, video_url) values ('Mine','https://x/c.mp4')`, `update video_feed set video_url = 'https://x/c.mp4'`, `delete from video_feed`,
  `insert into storage.objects (bucket_id, name) values ('stories','mine.mp4')`, `update storage.objects set name = 'mine.mp4'`, `delete from storage.objects`,
]) {
  await db.exec(`set role ${role}`);
  try { await db.exec(q); } catch { /* refused */ }
  await db.exec(`reset role`);
  if (await state() !== was) throw new Error(`${role} could change videos: ${q}`);
}
console.log('schema ok');

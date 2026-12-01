// Runs supabase/schema.sql in an in-memory Postgres (PGlite) with stubs for Supabase's auth/storage.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
const db = new PGlite();
await db.exec(`
  create role authenticated; create role anon;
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
console.log('schema ok');

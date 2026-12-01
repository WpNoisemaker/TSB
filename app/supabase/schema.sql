-- TSB Card app: run once in Supabase → SQL editor.
-- Owners read and write only their own rows (RLS). Card pages, activation and website
-- calls go through the Vercel functions with the service role key.

create extension if not exists pgcrypto;

-- Cardholder profile. One account per pack owner.
create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default '',
  title text not null default '',
  org text not null default '',
  city text not null default '',
  phone text not null default '',
  tier text not null default 'pro' check (tier in ('pro', 'premium')),
  email_handle text unique,            -- Pro: handle@tsbcard.ng
  forward_to text not null default '', -- Pro: copy incoming mail to Gmail/Yahoo
  mailbox jsonb,                       -- Premium: {address, host, port, user, pass_enc}
  meet_link text not null default '',
  zoom_link text not null default '',
  hours jsonb not null default '{"days":[1,2,3,4,5],"start":"09:00","end":"17:00","lengths":[15,30],"platforms":["meet","zoom"]}',
  brand jsonb,                         -- Premium page colours: {bg, fg, accent, font}
  pseudonym text not null default '',
  notify jsonb not null default '{"visits":"daily","emails":true,"meetings":true,"briefing":true}',
  last_claim date,
  streak int not null default 0,
  created_at timestamptz not null default now()
);

-- A pack of printed cards. Created by the website when an order is paid.
create table if not exists packs (
  id uuid primary key default gen_random_uuid(),
  owner uuid references profiles on delete set null,
  woo_order text unique,
  tier text not null check (tier in ('pro', 'premium')),
  size int not null,
  status text not null default 'ordered', -- ordered, proof, approved, printing, shipped, delivered, active, cancelled
  code_hash text not null,               -- the 8-character code inside the packaging, hashed
  finish text not null default 'black',
  layout text not null default 'horizontal',
  printed jsonb not null default '{}',   -- {name, title, org, city}
  buyer jsonb not null default '{}',     -- {name, email, phone, handle}
  created_at timestamptz not null default now(),
  activated_at timestamptz
);

-- One row per physical card. Only the hash of its private token is kept.
create table if not exists cards (
  id uuid primary key default gen_random_uuid(),
  pack_id uuid not null references packs on delete cascade,
  card_no int not null,
  token_hash text not null unique,
  first_opened_at timestamptz,
  unique (pack_id, card_no)
);

-- What the card opens. content = {bio, photo, services[], portfolio[], achievements[], links{}, show{}}
create table if not exists pages (
  owner uuid primary key references profiles on delete cascade default auth.uid(),
  content jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

-- Counted, anonymous. No IP, no device, no visitor id. district = city-level only.
create table if not exists page_events (
  id bigint generated always as identity primary key,
  owner uuid not null references profiles on delete cascade,
  card_id uuid references cards on delete set null,
  type text not null check (type in ('card_opened','page_view','save_clicked','email_sent','meeting_booked','details_sent','link_opened')),
  district text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists page_events_owner on page_events (owner, created_at desc);

create table if not exists contacts (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references profiles on delete cascade default auth.uid(),
  name text not null,
  role text not null default '',
  email text not null default '',
  phone text not null default '',
  how_met jsonb not null default '{}',   -- {via, card_no, place, at}
  stage text not null default 'new' check (stage in ('new','lead','warm','meeting','client','partner')),
  follow_up date,
  follow_reason text not null default '',
  notes text not null default '',
  source text not null default 'handed' check (source in ('handed','exchange','page','import','manual')),
  created_at timestamptz not null default now()
);
create index if not exists contacts_owner on contacts (owner, created_at desc);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references profiles on delete cascade default auth.uid(),
  contact_id uuid references contacts on delete set null,
  direction text not null default 'in' check (direction in ('in','out')),
  from_name text not null default '',
  from_email text not null default '',
  to_email text not null default '',
  subject text not null default '',
  body text not null default '',
  source text not null default 'page' check (source in ('page','mail','booking')),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists messages_owner on messages (owner, created_at desc);

create table if not exists bookings (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references profiles on delete cascade default auth.uid(),
  guest_name text not null,
  guest_email text not null,
  note text not null default '',
  starts_at timestamptz not null,
  minutes int not null,
  platform text not null check (platform in ('meet','zoom')),
  created_at timestamptz not null default now()
);
create index if not exists bookings_owner on bookings (owner, starts_at);

-- Planner: today's list with snooze of 10 or 15 minutes only.
create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references profiles on delete cascade default auth.uid(),
  title text not null,
  due date not null default current_date,
  at time,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists notifications (
  id bigint generated always as identity primary key,
  owner uuid not null references profiles on delete cascade default auth.uid(),
  kind text not null, -- email, booking, visits, details, coins, private
  text text not null,
  link text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- Coins: append-only ledger. Balance = sum(amount).
create table if not exists coins (
  id bigint generated always as identity primary key,
  owner uuid not null references profiles on delete cascade,
  amount int not null,
  reason text not null,
  created_at timestamptz not null default now()
);

-- Community. Authors are never exposed to other members, only a display name and tier.
create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  author uuid not null references profiles on delete cascade default auth.uid(),
  room text not null,
  as_pseudonym boolean not null default false,
  title text not null check (char_length(title) between 3 and 140),
  body text not null default '' check (char_length(body) <= 4000),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts on delete cascade,
  author uuid not null references profiles on delete cascade default auth.uid(),
  as_pseudonym boolean not null default false,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
-- Official posts from TSB have no member author.
alter table posts add column if not exists official boolean not null default false;
alter table posts alter column author drop not null;
create table if not exists post_votes (
  post_id uuid not null references posts on delete cascade,
  voter uuid not null references profiles on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (post_id, voter)
);
create table if not exists blocks (
  blocker uuid not null references profiles on delete cascade default auth.uid(),
  blocked uuid not null references profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);
create table if not exists saved_posts (
  owner uuid not null references profiles on delete cascade default auth.uid(),
  post_id uuid not null references posts on delete cascade,
  primary key (owner, post_id)
);
create table if not exists reports (
  id bigint generated always as identity primary key,
  reporter uuid not null references profiles on delete cascade default auth.uid(),
  post_id uuid references posts on delete cascade,
  reply_id uuid references replies on delete cascade,
  created_at timestamptz not null default now()
);

-- Shared stories: tsbcard.ng/n/<token> opens a website article with "shared by".
create table if not exists shares (
  token text primary key,
  sharer uuid not null references profiles on delete cascade default auth.uid(),
  post_id int not null,
  created_at timestamptz not null default now()
);

-- Simple rate limits for public endpoints (card page forms, activation).
create table if not exists throttle (
  key text primary key,
  hits int not null default 0,
  reset_at timestamptz not null
);

-- ---------- Row level security ----------
alter table profiles enable row level security;
alter table packs enable row level security;
alter table cards enable row level security;
alter table pages enable row level security;
alter table page_events enable row level security;
alter table contacts enable row level security;
alter table messages enable row level security;
alter table bookings enable row level security;
alter table tasks enable row level security;
alter table notifications enable row level security;
alter table coins enable row level security;
alter table posts enable row level security;
alter table replies enable row level security;
alter table saved_posts enable row level security;
alter table reports enable row level security;
alter table post_votes enable row level security;
alter table blocks enable row level security;
alter table shares enable row level security;
alter table throttle enable row level security;

do $$
declare t text;
begin
  -- Own rows, full access.
  foreach t in array array['contacts','messages','bookings','tasks','notifications'] loop
    execute format('drop policy if exists own on %I', t);
    execute format('create policy own on %I for all using (owner = auth.uid()) with check (owner = auth.uid())', t);
  end loop;
  -- Own rows, read only (written by the server).
  foreach t in array array['packs','page_events','coins'] loop
    execute format('drop policy if exists own_read on %I', t);
    execute format('create policy own_read on %I for select using (owner = auth.uid())', t);
  end loop;
end $$;

drop policy if exists own on profiles;
create policy own on profiles for select using (id = auth.uid());
drop policy if exists own_update on profiles;
create policy own_update on profiles for update using (id = auth.uid()) with check (id = auth.uid());
-- Tier, handle and coins state are server-managed.
revoke update on profiles from authenticated;
grant update (name, title, org, city, phone, forward_to, meet_link, zoom_link, hours, brand, pseudonym, notify) on profiles to authenticated;

drop policy if exists own on pages;
create policy own on pages for all using (owner = auth.uid()) with check (owner = auth.uid());

drop policy if exists own_read on cards;
create policy own_read on cards for select using (exists (select 1 from packs p where p.id = pack_id and p.owner = auth.uid()));
revoke select on cards from authenticated;
grant select (id, pack_id, card_no, first_opened_at) on cards to authenticated;

drop policy if exists add on posts;
create policy add on posts for insert with check (author = auth.uid());
drop policy if exists own_delete on posts;
create policy own_delete on posts for delete using (author = auth.uid());
drop policy if exists add on replies;
create policy add on replies for insert with check (author = auth.uid());
drop policy if exists own_read on posts;
create policy own_read on posts for select using (author = auth.uid());
drop policy if exists own_read on replies;
create policy own_read on replies for select using (author = auth.uid());
-- Members read Community through the views below; the tables only give back ids.
revoke select on posts, replies from authenticated;
grant select (id) on posts, replies to authenticated;

drop policy if exists own on saved_posts;
create policy own on saved_posts for all using (owner = auth.uid()) with check (owner = auth.uid());
drop policy if exists own_read on post_votes;
create policy own_read on post_votes for select using (voter = auth.uid());
drop policy if exists own on blocks;
create policy own on blocks for select using (blocker = auth.uid());
drop policy if exists own_delete on blocks;
create policy own_delete on blocks for delete using (blocker = auth.uid());
drop policy if exists add on reports;
create policy add on reports for insert with check (reporter = auth.uid());
drop policy if exists own on shares;
create policy own on shares for all using (sharer = auth.uid()) with check (sharer = auth.uid());

-- Community, as members see it: a name or pseudonym and a tier. Never the author id.
-- Official TSB posts show as "TSB Card". Authors you have blocked are left out.
create or replace view community_posts with (security_invoker = false) as
select p.id, p.room, p.title, p.body, p.created_at,
  case when p.official then 'TSB Card' when p.as_pseudonym then pr.pseudonym else pr.name end as author_name,
  case when p.official then 'tsb' else pr.tier end as author_tier,
  p.as_pseudonym,
  coalesce(p.author = auth.uid(), false) as mine,
  (select count(*) from replies r where r.post_id = p.id)::int as reply_count,
  exists (select 1 from saved_posts s where s.post_id = p.id and s.owner = auth.uid()) as saved,
  p.official,
  (select count(*) from post_votes v where v.post_id = p.id)::int as vote_count,
  exists (select 1 from post_votes v where v.post_id = p.id and v.voter = auth.uid()) as voted
from posts p left join profiles pr on pr.id = p.author
where not p.hidden and auth.uid() is not null
  and (p.official or pr.id is not null)
  and not exists (select 1 from blocks b where b.blocker = auth.uid() and b.blocked = p.author);

create or replace view community_replies with (security_invoker = false) as
select r.id, r.post_id, r.body, r.created_at,
  case when r.as_pseudonym then pr.pseudonym else pr.name end as author_name,
  pr.tier as author_tier,
  (r.author = auth.uid()) as mine
from replies r join profiles pr on pr.id = r.author
where auth.uid() is not null
  and not exists (select 1 from blocks b where b.blocker = auth.uid() and b.blocked = r.author);

revoke all on community_posts, community_replies from anon;
grant select on community_posts, community_replies to authenticated;

-- Saved posts are Premium only.
create or replace function saved_premium_only() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select tier from profiles where id = new.owner) <> 'premium' then
    raise exception 'Saved posts come with TSB Premium';
  end if;
  return new;
end $$;
drop trigger if exists saved_premium_only on saved_posts;
create trigger saved_premium_only before insert on saved_posts for each row execute function saved_premium_only();

-- Up to three rewarded posts a day: +5 coins each.
create or replace function reward_post() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.author is null then return new; end if;
  if (select count(*) from coins where owner = new.author and reason = 'Community post' and created_at >= date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos') < 3 then
    insert into coins (owner, amount, reason) values (new.author, 5, 'Community post');
  end if;
  return new;
end $$;
drop trigger if exists reward_post on posts;
create trigger reward_post after insert on posts for each row execute function reward_post();

-- Upvote or take it back. Returns the new count.
create or replace function toggle_vote(post uuid) returns int language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if exists (select 1 from post_votes where post_id = post and voter = auth.uid()) then
    delete from post_votes where post_id = post and voter = auth.uid();
  else
    insert into post_votes (post_id, voter) values (post, auth.uid());
  end if;
  return (select count(*) from post_votes where post_id = post)::int;
end $$;

-- Block the author of a post or reply without ever learning who they are.
create or replace function block_author(post uuid default null, reply uuid default null) returns void language plpgsql security definer set search_path = public as $$
declare who uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  who := coalesce((select author from posts where id = post), (select author from replies where id = reply));
  if who is null then raise exception 'You can’t block TSB posts'; end if;
  if who = auth.uid() then raise exception 'That’s your own post'; end if;
  insert into blocks (blocker, blocked) values (auth.uid(), who) on conflict do nothing;
end $$;
revoke all on function toggle_vote(uuid), block_author(uuid, uuid) from public, anon;
grant execute on function toggle_vote(uuid), block_author(uuid, uuid) to authenticated;

-- Starter threads from TSB, one per room, so Community is never empty on day one.
-- Fixed ids: re-running this file never adds them twice, and deleting one keeps it deleted
-- only until the next run (hide it instead: update posts set hidden = true where id = ...).
insert into posts (id, author, official, room, title, body, created_at) values
  ('7b5c0e00-0000-4000-8000-000000000001', null, true, 'General', 'Welcome to Community. Start here.',
   E'This is a members-only room for TSB cardholders. Every member has been handed a card, so you know who you’re talking to: people building something.\n\nSix rooms: Leadership, Mental Health, Work-Life, Scaling, Hiring and General. Post under your own name or your pseudonym. Premium members show a badge either way.\n\nHouse rules: be kind and specific, no selling in threads, and keep what people share here in here. Flag anything that breaks the rules and a moderator will look at it. You can also block an author; they’re never told.\n\nSay hello below: your name or pseudonym, what you do, and one thing you’d like help with this month.',
   now() - interval '6 days'),
  ('7b5c0e00-0000-4000-8000-000000000002', null, true, 'Leadership', 'What’s one decision from this year you’d make again tomorrow?',
   E'Big or small. A hire, a no, a price rise, a client you walked away from. Tell us what it was and how you knew it was right.',
   now() - interval '5 days'),
  ('7b5c0e00-0000-4000-8000-000000000003', null, true, 'Mental Health', 'How do you switch off after a hard week?',
   E'No advice needed, just what actually works for you. Posting under your pseudonym is completely fine here.\n\nIf you’re struggling right now, the Private space in the Me tab has a licensed psychologist you can talk to in confidence.',
   now() - interval '4 days'),
  ('7b5c0e00-0000-4000-8000-000000000004', null, true, 'Work-Life', 'What does a good Sunday look like for you?',
   E'Some members keep a no-email Sunday, some plan the week, some disappear completely. What’s yours, and how do you protect it?',
   now() - interval '3 days'),
  ('7b5c0e00-0000-4000-8000-000000000005', null, true, 'Scaling', 'What broke first when your team doubled?',
   E'Payroll, communication, quality, your calendar? Share what broke and what you changed. Someone here is about to hit the same wall.',
   now() - interval '2 days'),
  ('7b5c0e00-0000-4000-8000-000000000006', null, true, 'Hiring', 'Where are you finding good people right now?',
   E'Referrals, LinkedIn, universities, poaching? Share what has worked for you in Nigeria this year, and what you’d never do again.',
   now() - interval '1 day')
on conflict (id) do nothing;

-- Daily coins: +10 Pro, +20 Premium, once per Lagos day.
create or replace function claim_daily() returns int language plpgsql security definer set search_path = public as $$
declare me profiles; today date := (now() at time zone 'Africa/Lagos')::date; amt int;
begin
  select * into me from profiles where id = auth.uid() for update;
  if me.id is null then raise exception 'Not signed in'; end if;
  if me.last_claim = today then return 0; end if;
  amt := case when me.tier = 'premium' then 20 else 10 end;
  update profiles set last_claim = today, streak = case when me.last_claim = today - 1 then me.streak + 1 else 1 end where id = me.id;
  insert into coins (owner, amount, reason) values (me.id, amt, 'Daily streak');
  return amt;
end $$;
grant execute on function claim_daily() to authenticated;

-- Pack usage: how many cards in each of my packs have been opened at least once.
create or replace view my_packs with (security_invoker = true) as
select p.id, p.tier, p.size, p.status, p.finish, p.layout, p.printed, p.woo_order, p.created_at, p.activated_at,
  (select count(*) from cards c where c.pack_id = p.id and c.first_opened_at is not null)::int as opened
from packs p where p.owner = auth.uid();
grant select on my_packs to authenticated;

-- Public photo bucket for page photos.
insert into storage.buckets (id, name, public) values ('photos', 'photos', true) on conflict (id) do nothing;
drop policy if exists "own photos" on storage.objects;
create policy "own photos" on storage.objects for all to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- =====================================================================
-- Part 2: planner, events, Discover content, wallet, private space,
-- money, therapy, push and connected accounts. Safe to run again.
-- =====================================================================

-- Planner: reminders snooze 10 or 15 minutes only; private reminders never show their text in notifications.
alter table tasks add column if not exists remind_at timestamptz;
alter table tasks add column if not exists private boolean not null default false;
alter table tasks add column if not exists repeat text not null default '' check (repeat in ('', 'daily', 'weekdays', 'weekly'));
alter table bookings add column if not exists meeting_url text not null default '';
alter table profiles add column if not exists therapy_minutes int not null default 0;  -- monthly time bank, set by TSB
alter table profiles add column if not exists is_therapist boolean not null default false;
alter table profiles add column if not exists vault jsonb;  -- private space: {salt, check} for the passcode; never the passcode

-- Events: invites, RSVPs and the guest list. Guests answer on app.tsbcard.ng/e/<token>.
create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references profiles on delete cascade default auth.uid(),
  token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  title text not null check (char_length(title) between 2 and 120),
  starts_at timestamptz not null,
  place text not null default '',
  details text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists rsvps (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events on delete cascade,
  owner uuid not null references profiles on delete cascade,  -- the host, for RLS
  name text not null,
  email text not null default '',
  answer text not null check (answer in ('yes', 'no', 'maybe')),
  created_at timestamptz not null default now()
);

-- Discover content, added by TSB in the Supabase table editor.
-- kind: lesson (audio_url, meta.chapters [{t, at}]), story (episodes below), role (meta {org, place, type}), ad (partner, link; shown to Pro only)
create table if not exists content (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('lesson', 'story', 'role', 'ad')),
  title text not null,
  summary text not null default '',
  image_url text not null default '',
  audio_url text not null default '',
  link text not null default '',
  partner text not null default '',
  meta jsonb not null default '{}',
  published boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists episodes (
  id bigint generated always as identity primary key,
  story_id bigint not null references content on delete cascade,
  n int not null,
  title text not null,
  body text not null,
  unique (story_id, n)
);
create table if not exists unlocks (
  owner uuid not null references profiles on delete cascade,
  episode_id bigint not null references episodes on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner, episode_id)
);

-- Buying coins with Paystack. Written by the server only.
create table if not exists coin_orders (
  reference text primary key,
  owner uuid not null references profiles on delete cascade,
  coins int not null,
  amount int not null,  -- kobo
  status text not null default 'pending' check (status in ('pending', 'paid')),
  created_at timestamptz not null default now()
);

-- Private space. Journal entries are encrypted on the phone with the owner's passcode.
create table if not exists moods (
  owner uuid not null references profiles on delete cascade default auth.uid(),
  day date not null,
  score int not null check (score between 1 and 5),
  primary key (owner, day)
);
create table if not exists journal (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references profiles on delete cascade default auth.uid(),
  iv text not null,
  body text not null,  -- AES-GCM ciphertext, base64
  created_at timestamptz not null default now()
);

-- Money: monthly envelopes, savings goals, bill reminders. Amounts in naira.
create table if not exists envelopes (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references profiles on delete cascade default auth.uid(),
  name text not null, budget int not null default 0, spent int not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists goals (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references profiles on delete cascade default auth.uid(),
  name text not null, target int not null, saved int not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists bills (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references profiles on delete cascade default auth.uid(),
  name text not null, amount int not null default 0, due_day int not null check (due_day between 1 and 31),
  paid_month text not null default '',  -- 'YYYY-MM' of the last month marked paid
  created_at timestamptz not null default now()
);

-- Therapy with licensed psychologists. Therapists are profiles with is_therapist (set by TSB).
create table if not exists therapists (
  id uuid primary key references profiles on delete cascade,
  name text not null, credentials text not null default '', bio text not null default '',
  slots jsonb not null default '[]',  -- weekly: [{day 1-7, start 'HH:MM'}], Lagos time
  active boolean not null default true
);
create table if not exists therapy_sessions (
  id uuid primary key default gen_random_uuid(),
  client uuid not null references profiles on delete cascade default auth.uid(),
  therapist uuid not null references therapists on delete cascade,
  starts_at timestamptz not null,
  minutes int not null default 50 check (minutes between 20 and 90),
  status text not null default 'booked' check (status in ('booked', 'cancelled')),
  created_at timestamptz not null default now(),
  unique (therapist, starts_at)
);
create table if not exists therapy_messages (
  id bigint generated always as identity primary key,
  session_id uuid not null references therapy_sessions on delete cascade,
  sender uuid not null references profiles on delete cascade default auth.uid(),
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

-- Web push and connected accounts.
create table if not exists push_subs (
  endpoint text primary key,
  owner uuid not null references profiles on delete cascade default auth.uid(),
  keys jsonb not null,
  created_at timestamptz not null default now()
);
create table if not exists connections (
  owner uuid not null references profiles on delete cascade,
  provider text not null check (provider in ('google')),
  email text not null default '',
  token_enc text not null,  -- refresh token, encrypted by the server
  created_at timestamptz not null default now(),
  primary key (owner, provider)
);

alter table events enable row level security;
alter table rsvps enable row level security;
alter table content enable row level security;
alter table episodes enable row level security;
alter table unlocks enable row level security;
alter table coin_orders enable row level security;
alter table moods enable row level security;
alter table journal enable row level security;
alter table envelopes enable row level security;
alter table goals enable row level security;
alter table bills enable row level security;
alter table therapists enable row level security;
alter table therapy_sessions enable row level security;
alter table therapy_messages enable row level security;
alter table push_subs enable row level security;
alter table connections enable row level security;

do $$
declare t text;
begin
  foreach t in array array['events','moods','journal','envelopes','goals','bills','push_subs'] loop
    execute format('drop policy if exists own on %I', t);
    execute format('create policy own on %I for all using (owner = auth.uid()) with check (owner = auth.uid())', t);
  end loop;
  foreach t in array array['rsvps','unlocks','coin_orders','connections'] loop
    execute format('drop policy if exists own_read on %I', t);
    execute format('create policy own_read on %I for select using (owner = auth.uid())', t);
  end loop;
end $$;
revoke select on connections from authenticated;
grant select (owner, provider, email, created_at) on connections to authenticated;
drop policy if exists host_delete on rsvps;
create policy host_delete on rsvps for delete using (owner = auth.uid());

-- Content: any signed-in cardholder reads what's published. Episode text is read through read_episode().
drop policy if exists members_read on content;
create policy members_read on content for select to authenticated using (published);
drop policy if exists members_read on episodes;
create policy members_read on episodes for select to authenticated using (true);
revoke select on episodes from authenticated;
grant select (id, story_id, n, title) on episodes to authenticated;

-- Episodes 1 and 2 are free; the rest cost 20 coins each, unlocked for good.
create or replace function read_episode(ep bigint) returns text language plpgsql security definer set search_path = public as $$
declare e episodes; bal int;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select * into e from episodes where id = ep;
  if e.id is null then raise exception 'Episode not found'; end if;
  if e.n > 2 and not exists (select 1 from unlocks where owner = auth.uid() and episode_id = ep) then
    perform 1 from profiles where id = auth.uid() for update;
    select coalesce(sum(amount), 0) into bal from coins where owner = auth.uid();
    if bal < 20 then raise exception 'You need 20 coins to unlock this episode'; end if;
    insert into coins (owner, amount, reason) values (auth.uid(), -20, 'Story episode');
    insert into unlocks (owner, episode_id) values (auth.uid(), ep);
  end if;
  return e.body;
end $$;
grant execute on function read_episode(bigint) to authenticated;

-- Therapy: clients see their own sessions, therapists see theirs. Chat only while the session runs; after that it's archived (read only).
drop policy if exists members_read on therapists;
create policy members_read on therapists for select to authenticated using (active);
drop policy if exists mine on therapy_sessions;
create policy mine on therapy_sessions for select using (client = auth.uid() or therapist = auth.uid());
drop policy if exists book on therapy_sessions;
create policy book on therapy_sessions for insert with check (client = auth.uid() and starts_at > now());
drop policy if exists cancel on therapy_sessions;
create policy cancel on therapy_sessions for update using (client = auth.uid() or therapist = auth.uid());
revoke update on therapy_sessions from authenticated;
grant update (status) on therapy_sessions to authenticated;
drop policy if exists mine on therapy_messages;
create policy mine on therapy_messages for select using (exists (select 1 from therapy_sessions s where s.id = session_id and (s.client = auth.uid() or s.therapist = auth.uid())));
drop policy if exists live on therapy_messages;
create policy live on therapy_messages for insert with check (sender = auth.uid() and exists (
  select 1 from therapy_sessions s where s.id = session_id and s.status = 'booked' and (s.client = auth.uid() or s.therapist = auth.uid())
    and now() between s.starts_at - interval '5 minutes' and s.starts_at + make_interval(mins => s.minutes)));

-- Booking a session spends the monthly time bank.
create or replace function therapy_bank() returns trigger language plpgsql security definer set search_path = public as $$
declare used int; allowed int;
begin
  select therapy_minutes into allowed from profiles where id = new.client;
  select coalesce(sum(minutes), 0) into used from therapy_sessions
    where client = new.client and status = 'booked' and date_trunc('month', starts_at) = date_trunc('month', new.starts_at);
  if used + new.minutes > allowed then raise exception 'Not enough therapy time left this month'; end if;
  return new;
end $$;
drop trigger if exists therapy_bank on therapy_sessions;
create trigger therapy_bank before insert on therapy_sessions for each row execute function therapy_bank();

grant update (vault) on profiles to authenticated;

-- Public photo bucket rules above also cover lesson and story images uploaded by TSB.

-- =====================================================================
-- Part 3: the TSB team and the admin area (app.tsbcard.ng/admin). Safe to run again.
-- The owner is OWNER_EMAIL in Vercel and can't be removed here. Everyone else is a row
-- in `team`, added from Admin → Team. Only the server (service role) reads these tables.
-- Roles: admin (everything but Team), content (Content, Community), support (Users, Therapy,
-- Community), finance (Coins, Affiliates). Every role sees the Overview.
-- =====================================================================
create table if not exists team (
  email text primary key check (email = lower(email)),
  role text not null check (role in ('admin', 'content', 'support', 'finance')),
  name text not null default '',
  added_by text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists admin_log (
  id bigint generated always as identity primary key,
  actor text not null,
  action text not null,
  target text not null default '',
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);
alter table team enable row level security;
alter table admin_log enable row level security;
-- No policies on purpose: members can't read or write either table.

-- Pausing an account stops its card page from opening. Set from Admin → Users.
alter table profiles add column if not exists paused boolean not null default false;
-- Community reports the team has dealt with.
alter table reports add column if not exists resolved_at timestamptz;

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

-- Coin economy: every amount the app earns, charges or sells lives in this one table.
-- Tune it in the Supabase table editor; changes apply at once, no deploy. Re-running this file keeps your edits.
-- (src/lib/economy.ts holds the same starting values for demo mode and as a fallback while the table loads.)
create table if not exists coin_rules (
  key text primary key,
  value int not null check (value >= 0),
  note text not null default ''
);
insert into coin_rules (key, value, note) values
  ('welcome_pro', 20, 'Coins when a Pro pack is switched on'),
  ('welcome_premium', 500, 'Coins when a Premium pack is switched on'),
  ('monthly_pro', 0, 'Allowance each Lagos month, Pro (paid with the first daily claim of the month)'),
  ('monthly_premium', 200, 'Allowance each Lagos month, Premium (paid with the first daily claim of the month)'),
  ('daily_pro', 1, 'Daily claim, Pro'),
  ('daily_premium', 5, 'Daily claim, Premium'),
  ('post_reward_pro', 1, 'Coins for a Community post, Pro'),
  ('post_reward_premium', 2, 'Coins for a Community post, Premium'),
  ('post_reward_cap', 2, 'Rewarded posts a day'),
  ('episode_price_pro', 40, 'Coins to unlock one story episode, Pro'),
  ('episode_price_premium', 25, 'Coins to unlock one story episode, Premium'),
  ('free_episodes', 2, 'Free episodes at the start of every story'),
  ('bundle_1_coins', 200, 'Bundle 1 coins'), ('bundle_1_naira', 1000, 'Bundle 1 price, naira'),
  ('bundle_2_coins', 1050, 'Bundle 2 coins (marked Popular)'), ('bundle_2_naira', 5000, 'Bundle 2 price, naira'),
  ('bundle_3_coins', 2200, 'Bundle 3 coins'), ('bundle_3_naira', 10000, 'Bundle 3 price, naira'),
  ('bundle_4_coins', 4500, 'Bundle 4 coins'), ('bundle_4_naira', 20000, 'Bundle 4 price, naira')
on conflict (key) do nothing;
create or replace function coin_rule(k text) returns int language sql stable security definer set search_path = public as $$
  select value from coin_rules where key = k
$$;
alter table coin_rules enable row level security;
drop policy if exists everyone_reads on coin_rules;
create policy everyone_reads on coin_rules for select to authenticated, anon using (true);
grant select on coin_rules to authenticated, anon;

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
drop policy if exists add on reports;
create policy add on reports for insert with check (reporter = auth.uid());
drop policy if exists own on shares;
create policy own on shares for all using (sharer = auth.uid()) with check (sharer = auth.uid());

-- Community, as members see it: a name or pseudonym and a tier. Never the author id.
create or replace view community_posts with (security_invoker = false) as
select p.id, p.room, p.title, p.body, p.created_at,
  case when p.as_pseudonym then pr.pseudonym else pr.name end as author_name,
  pr.tier as author_tier,
  p.as_pseudonym,
  (p.author = auth.uid()) as mine,
  (select count(*) from replies r where r.post_id = p.id)::int as reply_count,
  exists (select 1 from saved_posts s where s.post_id = p.id and s.owner = auth.uid()) as saved
from posts p join profiles pr on pr.id = p.author
where not p.hidden and auth.uid() is not null;

create or replace view community_replies with (security_invoker = false) as
select r.id, r.post_id, r.body, r.created_at,
  case when r.as_pseudonym then pr.pseudonym else pr.name end as author_name,
  pr.tier as author_tier,
  (r.author = auth.uid()) as mine
from replies r join profiles pr on pr.id = r.author
where auth.uid() is not null;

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

-- Rewarded posts a day and coins for each come from coin_rules.
create or replace function reward_post() returns trigger language plpgsql security definer set search_path = public as $$
declare amt int;
begin
  amt := coin_rule(case when (select tier from profiles where id = new.author) = 'premium' then 'post_reward_premium' else 'post_reward_pro' end);
  if (select count(*) from coins where owner = new.author and reason = 'Community post' and created_at >= date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos') < coin_rule('post_reward_cap')
     and amt > 0 then
    insert into coins (owner, amount, reason) values (new.author, amt, 'Community post');
  end if;
  return new;
end $$;
drop trigger if exists reward_post on posts;
create trigger reward_post after insert on posts for each row execute function reward_post();

-- Daily coins, once per Lagos day, plus the monthly allowance with the first claim of each Lagos month. Amounts from coin_rules.
create or replace function claim_daily() returns int language plpgsql security definer set search_path = public as $$
declare me profiles; today date := (now() at time zone 'Africa/Lagos')::date; amt int; monthly int; month_reason text;
begin
  select * into me from profiles where id = auth.uid() for update;
  if me.id is null then raise exception 'Not signed in'; end if;
  if me.last_claim = today then return 0; end if;
  amt := coin_rule(case when me.tier = 'premium' then 'daily_premium' else 'daily_pro' end);
  update profiles set last_claim = today, streak = case when me.last_claim = today - 1 then me.streak + 1 else 1 end where id = me.id;
  insert into coins (owner, amount, reason) values (me.id, amt, 'Daily streak');
  monthly := coin_rule(case when me.tier = 'premium' then 'monthly_premium' else 'monthly_pro' end);
  month_reason := (case when me.tier = 'premium' then 'Premium' else 'Pro' end) || ' allowance, ' || to_char(today, 'FMMonth YYYY');
  if monthly > 0 and not exists (select 1 from coins where owner = me.id and reason = month_reason) then
    insert into coins (owner, amount, reason) values (me.id, monthly, month_reason);
    amt := amt + monthly;
  end if;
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

-- The first free_episodes are free; the rest cost episode_price coins each, unlocked for good.
create or replace function read_episode(ep bigint) returns text language plpgsql security definer set search_path = public as $$
declare e episodes; bal int; price int;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select * into e from episodes where id = ep;
  if e.id is null then raise exception 'Episode not found'; end if;
  price := coin_rule(case when (select tier from profiles where id = auth.uid()) = 'premium' then 'episode_price_premium' else 'episode_price_pro' end);
  if e.n > coin_rule('free_episodes') and not exists (select 1 from unlocks where owner = auth.uid() and episode_id = ep) then
    perform 1 from profiles where id = auth.uid() for update;
    select coalesce(sum(amount), 0) into bal from coins where owner = auth.uid();
    if bal < price then raise exception 'You need % coins to unlock this episode', price; end if;
    insert into coins (owner, amount, reason) values (auth.uid(), -price, 'Story episode');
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

-- =====================================================================
-- Part 4: Premium business phone line. Safe to run again.
-- Numbers are bought in the Africa's Talking dashboard, added to the pool in Admin → Phone,
-- and assigned to a Premium member. Calls reach /api/phone (the number's callback URL).
-- Members read their own line and calls; every change goes through the server.
-- =====================================================================
create table if not exists phone_lines (
  id uuid primary key default gen_random_uuid(),
  number text not null unique check (number ~ '^\+[1-9][0-9]{7,14}$'),
  owner uuid unique references profiles on delete set null,
  label text not null default '',      -- a note for the team, e.g. "MTN, bought Dec 2026"
  -- {greeting, greeting_audio, hours:{days,start,end}, closed_message, forward:[+234…], ring:'together'|'order',
  --  record, voicemail, queue, hold_music, menu:{on, prompt, options:[{key, label, action:'ring'|'voicemail'|'info', forward, text}]}}
  settings jsonb not null default '{}',
  assigned_at timestamptz,
  paid_until timestamptz,               -- the line works until then (free month, then paid with coins)
  suspended boolean not null default false,  -- set by the team; a suspended line rejects calls
  insights jsonb,                       -- cached AI summary of recent calls {at, ...}
  created_at timestamptz not null default now()
);
-- Earlier versions called paid_until analytics_until (it only covered Smart Analytics).
do $$ begin
  if exists (select 1 from information_schema.columns where table_name = 'phone_lines' and column_name = 'analytics_until') then
    alter table phone_lines rename column analytics_until to paid_until;
  end if;
end $$;
alter table phone_lines add column if not exists paid_until timestamptz;
alter table phone_lines add column if not exists suspended boolean not null default false;
alter table profiles add column if not exists phone_trial_at timestamptz;  -- when the free month started (once per member)

create table if not exists calls (
  id uuid primary key default gen_random_uuid(),
  line_id uuid references phone_lines on delete set null,
  owner uuid not null references profiles on delete cascade,
  session_id text unique,
  direction text not null default 'in' check (direction in ('in', 'out')),
  caller text not null default '',      -- the other party, +234…
  route text not null default '' check (route in ('', 'dial', 'queue', 'voicemail', 'closed', 'agent')),
  status text not null default 'live' check (status in ('live', 'answered', 'missed', 'voicemail', 'closed')),
  outside_hours boolean not null default false,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  seconds int not null default 0,       -- whole call
  talk_seconds int not null default 0,  -- connected to the member
  wait_seconds int not null default 0,  -- time in the queue
  answered_by text not null default '',
  hangup text not null default '',
  cost numeric(12, 4),
  currency text not null default '',
  recording_src text not null default '',   -- Africa's Talking URL, until it's copied into storage
  recording_path text not null default '',  -- call-recordings bucket; removed after 90 days
  recording_kind text not null default '' check (recording_kind in ('', 'call', 'voicemail')),
  recording_gone boolean not null default false,
  transcript text not null default '',
  transcript_status text not null default '' check (transcript_status in ('', 'pending', 'done', 'failed', 'off')),
  read_at timestamptz,
  menu_choice text not null default '',     -- the caller menu option they picked, e.g. "Sales"
  created_at timestamptz not null default now()
);
alter table calls add column if not exists menu_choice text not null default '';
create index if not exists calls_owner on calls (owner, started_at desc);
create index if not exists calls_line_live on calls (line_id, status) where status = 'live';
create index if not exists calls_pending on calls (created_at) where recording_src <> '' and recording_path = '';

alter table phone_lines enable row level security;
alter table calls enable row level security;
drop policy if exists own_read on phone_lines;
create policy own_read on phone_lines for select using (owner = auth.uid());
revoke all on phone_lines from authenticated, anon;
grant select (id, number, settings, assigned_at, paid_until, suspended, insights) on phone_lines to authenticated;
drop policy if exists own_read on calls;
create policy own_read on calls for select using (owner = auth.uid());
drop policy if exists own_mark on calls;
create policy own_mark on calls for update using (owner = auth.uid()) with check (owner = auth.uid());
revoke update on calls from authenticated;
grant update (read_at) on calls to authenticated;
revoke select on calls from authenticated;
grant select (id, line_id, direction, caller, route, status, outside_hours, started_at, ended_at, seconds, talk_seconds, wait_seconds,
  answered_by, recording_kind, recording_gone, transcript, transcript_status, read_at, menu_choice, created_at) on calls to authenticated;
-- recording_path stays server-side: the app asks /api/phone for a short-lived link.

-- Recordings are private. Only the server (service role) reads or writes this bucket.
insert into storage.buckets (id, name, public) values ('call-recordings', 'call-recordings', false) on conflict (id) do nothing;

-- The whole business line: a free month from a member's first number, then ₦25,000 of coins a month.
-- The naira price and free days are set in WordPress → Settings → TSB Card (catalog.phone); the server turns the
-- price into coins at the best bundle rate (₦25,000 → 5,625 coins) and charges through buy_phone_line below.
-- A Premium member earns roughly 450 coins a month, so paying for the line almost always means buying coins.
-- These rules are the fallback when the catalog has no phone price, and phone_line_days is the length of a paid month.
insert into coin_rules (key, value, note) values
  ('phone_line_coins', 5625, 'Business line, coins a month if the catalog has no phone price (₦25,000 at the best bundle rate)'),
  ('phone_line_trial_days', 30, 'Free days with a first business number, if the catalog has none'),
  ('phone_line_days', 30, 'Days each business line payment adds')
on conflict (key) do nothing;
delete from coin_rules where key in ('phone_analytics_coins', 'phone_analytics_trial_days', 'phone_analytics_days');
drop function if exists buy_phone_analytics();
drop function if exists buy_phone_line();

-- Called by /api/phone (service role) with the price it worked out from the catalog. Members can't call it.
create or replace function buy_phone_line(p_owner uuid, p_coins int, p_days int) returns timestamptz language plpgsql security definer set search_path = public as $$
declare line phone_lines; bal int; until timestamptz;
begin
  if p_coins is null or p_coins < 1 or p_days is null or p_days < 1 then raise exception 'The business line price isn’t set'; end if;
  perform 1 from profiles where id = p_owner and tier = 'premium' for update;
  if not found then raise exception 'The business line comes with TSB Premium'; end if;
  select * into line from phone_lines where owner = p_owner for update;
  if line.id is null then raise exception 'You don’t have a business number yet'; end if;
  if line.suspended then raise exception 'Your line is paused by the TSB team. Please contact support.'; end if;
  select coalesce(sum(amount), 0) into bal from coins where owner = p_owner;
  if bal < p_coins then raise exception 'You need % coins for % more days of your business line', p_coins, p_days; end if;
  insert into coins (owner, amount, reason) values (p_owner, -p_coins, 'Business line, ' || p_days || ' days');
  until := greatest(coalesce(line.paid_until, now()), now()) + make_interval(days => p_days);
  update phone_lines set paid_until = until where id = line.id;
  return until;
end $$;
revoke execute on function buy_phone_line(uuid, int, int) from public, anon, authenticated;
grant execute on function buy_phone_line(uuid, int, int) to service_role;

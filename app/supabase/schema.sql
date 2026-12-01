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

-- Up to three rewarded posts a day: +5 coins each.
create or replace function reward_post() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from coins where owner = new.author and reason = 'Community post' and created_at >= date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos') < 3 then
    insert into coins (owner, amount, reason) values (new.author, 5, 'Community post');
  end if;
  return new;
end $$;
drop trigger if exists reward_post on posts;
create trigger reward_post after insert on posts for each row execute function reward_post();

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

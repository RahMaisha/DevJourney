-- ═══════════════════════════════════════════════════════════════════════════
-- DEVJOURNEY — GUILD SCHEMA
-- Paste into Supabase → SQL Editor → New query → Run. Safe to re-run.
--
-- Only guild data lives here. Your own tracking (problems, books, logs, XP)
-- stays in the browser: it is private, works offline, and needs no server.
-- These tables exist purely so friends can see each other.
-- ═══════════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ── TABLES ─────────────────────────────────────────────────────────────────

create table if not exists profiles (
  id           uuid primary key references auth.users on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 32),
  cf_handle    text check (cf_handle is null or length(cf_handle) <= 32),
  cf_rating    int,
  tz           text not null default 'Asia/Dhaka',
  created_at   timestamptz not null default now()
);

create table if not exists guilds (
  id             uuid primary key default gen_random_uuid(),
  name           text not null check (length(trim(name)) between 1 and 32),
  invite_code    text not null unique,
  default_target int  not null default 3 check (default_target between 1 and 20),
  owner_id       uuid not null references profiles(id) on delete cascade,
  created_at     timestamptz not null default now()
);

create table if not exists guild_members (
  guild_id   uuid references guilds(id)   on delete cascade,
  profile_id uuid references profiles(id) on delete cascade,
  joined_at  timestamptz not null default now(),
  primary key (guild_id, profile_id)
);

-- One row per member per day. This is the whole product.
create table if not exists daily_logs (
  id           uuid primary key default gen_random_uuid(),
  guild_id     uuid not null references guilds(id)   on delete cascade,
  profile_id   uuid not null references profiles(id) on delete cascade,
  log_date     date not null,                  -- the member's LOCAL date
  target       int  not null check (target between 1 and 20),
  solved       int  not null default 0 check (solved >= 0),
  completed_at timestamptz,                    -- set when solved >= target
  source       text not null default 'manual'
               check (source in ('manual', 'codeforces')),
  updated_at   timestamptz not null default now(),
  unique (guild_id, profile_id, log_date)
);

create index if not exists daily_logs_board_idx      on daily_logs (guild_id, log_date);
create index if not exists guild_members_profile_idx on guild_members (profile_id);

-- ═══════════════════════════════════════════════════════════════════════════
-- ROW LEVEL SECURITY
-- Without this, any signed-in user can read every guild in the database.
-- The anon key is only safe to ship in client code because of these policies.
-- ═══════════════════════════════════════════════════════════════════════════

alter table profiles      enable row level security;
alter table guilds        enable row level security;
alter table guild_members enable row level security;
alter table daily_logs    enable row level security;

-- Guilds the current user belongs to. SECURITY DEFINER avoids the infinite
-- recursion you get when guild_members policies query guild_members.
create or replace function private.my_guild_ids()
returns setof uuid
language sql
security definer
set search_path = public
stable
as $fn$
  select guild_id from guild_members where profile_id = auth.uid();
$fn$;

-- PROFILES ------------------------------------------------------------------
drop policy if exists "read own profile" on profiles;
create policy "read own profile" on profiles for select
  using (id = auth.uid());

-- Guildmates must be readable or the board has no names on it.
drop policy if exists "read guildmate profiles" on profiles;
create policy "read guildmate profiles" on profiles for select
  using (exists (
    select 1 from guild_members m
    where m.profile_id = profiles.id
      and m.guild_id in (select private.my_guild_ids())
  ));

drop policy if exists "insert own profile" on profiles;
create policy "insert own profile" on profiles for insert
  with check (id = auth.uid());

drop policy if exists "update own profile" on profiles;
create policy "update own profile" on profiles for update
  using (id = auth.uid());

-- GUILDS --------------------------------------------------------------------
-- You can always read your own row. Without this, creating a guild failed:
-- PostgREST's return=representation does INSERT ... RETURNING, and the
-- RETURNING half could not pass a membership-derived policy, because
-- membership is only written on the next statement.
drop policy if exists "read my guilds" on guilds;
create policy "read my guilds" on guilds for select
  using (owner_id = auth.uid() or id in (select private.my_guild_ids()));

drop policy if exists "create guilds" on guilds;
create policy "create guilds" on guilds for insert
  with check (owner_id = auth.uid());

drop policy if exists "owner updates guild" on guilds;
create policy "owner updates guild" on guilds for update
  using (owner_id = auth.uid());

-- GUILD MEMBERS -------------------------------------------------------------
drop policy if exists "read my guild membership" on guild_members;
create policy "read my guild membership" on guild_members for select
  using (profile_id = auth.uid() or guild_id in (select private.my_guild_ids()));

drop policy if exists "join a guild as self" on guild_members;
create policy "join a guild as self" on guild_members for insert
  with check (profile_id = auth.uid());

drop policy if exists "leave a guild as self" on guild_members;
create policy "leave a guild as self" on guild_members for delete
  using (profile_id = auth.uid());

-- DAILY LOGS ----------------------------------------------------------------
drop policy if exists "read my guild logs" on daily_logs;
create policy "read my guild logs" on daily_logs for select
  using (profile_id = auth.uid() or guild_id in (select private.my_guild_ids()));

-- You may only ever write your OWN row. This is the entire integrity of the
-- board: without it anyone could post a score as anyone else.
drop policy if exists "write own log" on daily_logs;
create policy "write own log" on daily_logs for insert
  with check (profile_id = auth.uid());

drop policy if exists "update own log" on daily_logs;
create policy "update own log" on daily_logs for update
  using (profile_id = auth.uid());

-- ═══════════════════════════════════════════════════════════════════════════
-- JOIN BY CODE
-- Members must not be able to read the whole guilds table to hunt for codes,
-- so joining goes through a function instead of a select.
-- ═══════════════════════════════════════════════════════════════════════════

create or replace function join_guild_by_code(code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $fn$
declare
  g_id uuid;
begin
  select id into g_id from guilds where invite_code = upper(trim(code));
  if g_id is null then
    raise exception 'No guild with that code';
  end if;
  insert into guild_members (guild_id, profile_id)
  values (g_id, auth.uid())
  on conflict do nothing;
  return g_id;
end;
$fn$;

-- ═══════════════════════════════════════════════════════════════════════════
-- BOARD
-- Rank by target hit, then who finished first, then progress ratio.
-- cf_rating never appears in the ordering and there is no all-time total
-- anywhere: a beginner who sets 2 and does 2 must be able to place first.
-- ═══════════════════════════════════════════════════════════════════════════

create or replace function guild_board(g_id uuid, on_date date)
returns table (
  profile_id   uuid,
  display_name text,
  cf_handle    text,
  cf_rating    int,
  target       int,
  solved       int,
  hit          boolean,
  completed_at timestamptz
)
language sql
stable
security invoker
as $fn$
  select p.id, p.display_name, p.cf_handle, p.cf_rating,
         coalesce(d.target, gl.default_target)                        as target,
         coalesce(d.solved, 0)                                        as solved,
         coalesce(d.solved, 0) >= coalesce(d.target, gl.default_target) as hit,
         d.completed_at
  from guild_members m
  join guilds   gl on gl.id = m.guild_id
  join profiles p  on p.id  = m.profile_id
  left join daily_logs d
         on d.guild_id   = m.guild_id
        and d.profile_id = m.profile_id
        and d.log_date   = on_date
  where m.guild_id = g_id
  order by hit desc,
           d.completed_at asc nulls last,
           (coalesce(d.solved, 0)::float
             / nullif(coalesce(d.target, gl.default_target), 0)) desc,
           p.display_name asc;
$fn$;

-- ═══════════════════════════════════════════════════════════════════════════
-- CREATE A PROFILE ROW AUTOMATICALLY ON SIGN-UP
-- ═══════════════════════════════════════════════════════════════════════════

create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', 'New member'))
  on conflict (id) do nothing;
  return new;
end;
$fn$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();


-- ═══════════════════════════════════════════════════════════════════════════
-- NOTES FROM DEPLOYING THIS
-- ═══════════════════════════════════════════════════════════════════════════
--
-- 1. Helper functions live in a `private` schema, which PostgREST does not
--    expose, so they are not reachable as REST endpoints. supabase_auth_admin
--    needs USAGE on it and EXECUTE on the sign-up trigger, or every signup
--    fails.
--
-- 2. join_guild_by_code stays SECURITY DEFINER and callable by authenticated
--    users. That is the point: it lets someone join without being able to read
--    the guilds table and harvest invite codes. The linter flags it; the flag
--    is expected.
--
-- 3. Never hand-insert into auth.users without setting confirmation_token,
--    recovery_token, email_change_token_new and email_change to ''. GoTrue
--    scans them into Go strings and NULL makes every login return
--    500 "Database error querying schema".

-- ═══════════════════════════════════════════════════════════════════════════
-- DASHBOARD: shared goals, per-member solved problems, resource bank
-- (added for the weekly LeetCode dashboard)
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists guild_goals (
  id         uuid primary key default gen_random_uuid(),
  guild_id   uuid not null references guilds(id) on delete cascade,
  period     text not null check (period in ('week','month')),
  text       text not null check (length(trim(text)) between 1 and 120),
  done       boolean not null default false,
  -- nullable: a shared goal outlives the member who created it
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists guild_goals_idx on guild_goals (guild_id, period);

create table if not exists solved_problems (
  id         uuid primary key default gen_random_uuid(),
  guild_id   uuid not null references guilds(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  title      text not null check (length(trim(title)) between 1 and 160),
  difficulty text not null default 'medium' check (difficulty in ('easy','medium','hard')),
  topic      text check (topic is null or length(topic) <= 40),
  url        text check (url is null or length(url) <= 300),
  solved_on  date not null default current_date,
  created_at timestamptz not null default now(),
  unique (guild_id, profile_id, title)
);
create index if not exists solved_problems_idx on solved_problems (guild_id, solved_on);

create table if not exists resources (
  id         uuid primary key default gen_random_uuid(),
  guild_id   uuid not null references guilds(id) on delete cascade,
  -- nullable: a shared resource stays in the bank after its author leaves
  profile_id uuid references profiles(id) on delete set null,
  title      text not null check (length(trim(title)) between 1 and 160),
  answer     text check (answer is null or length(answer) <= 4000),
  url        text check (url is null or length(url) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists resources_idx on resources (guild_id, created_at desc);

alter table guild_goals     enable row level security;
alter table solved_problems enable row level security;
alter table resources       enable row level security;

-- Goals are communal: any guild member can read, add, toggle, remove.
create policy "read guild goals"   on guild_goals for select using (guild_id in (select private.my_guild_ids()));
create policy "add guild goals"    on guild_goals for insert with check (guild_id in (select private.my_guild_ids()) and created_by = auth.uid());
create policy "edit guild goals"   on guild_goals for update using (guild_id in (select private.my_guild_ids()));
create policy "remove guild goals" on guild_goals for delete using (guild_id in (select private.my_guild_ids()));

-- Solved problems: everyone in the guild sees them; you write only your own.
create policy "read guild solves" on solved_problems for select using (guild_id in (select private.my_guild_ids()));
create policy "add own solve"     on solved_problems for insert with check (profile_id = auth.uid() and guild_id in (select private.my_guild_ids()));
create policy "remove own solve"  on solved_problems for delete using (profile_id = auth.uid());

-- Resources: shared bank; read by guild, write/edit/remove your own.
create policy "read guild resources" on resources for select using (guild_id in (select private.my_guild_ids()));
create policy "add own resource"     on resources for insert with check (profile_id = auth.uid() and guild_id in (select private.my_guild_ids()));
create policy "edit own resource"    on resources for update using (profile_id = auth.uid());
create policy "remove own resource"  on resources for delete using (profile_id = auth.uid());

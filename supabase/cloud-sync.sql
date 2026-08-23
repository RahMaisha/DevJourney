-- ═══════════════════════════════════════════════════════════════════════════
-- DEVJOURNEY — CLOUD SYNC + ACCOUNTS
-- Paste into Supabase → SQL Editor → New query → Run. Safe to re-run.
-- Run schema.sql first; this builds on the tables it creates.
--
-- WHY THIS IS A DOCUMENT AND NOT THIRTY TABLES
--
-- The tracker is read and written by exactly one person: its owner. Nobody
-- queries your books, nobody joins against your logs, and no view needs a
-- subset of them — the app loads the whole thing on open and saves the whole
-- thing on change. That is a document, and modelling it as thirty relational
-- tables would buy indexes and joins nothing ever uses, at the cost of a
-- migration for every field the tracker grows.
--
-- Guild data is the opposite: other people read it, the board sorts on it, and
-- the dashboard aggregates it across members. That stays relational, in
-- schema.sql, where it already is.
--
-- The line between the two files is therefore "who reads this" — not "how big
-- is it". Anything only you can see belongs in tracker_state; anything a
-- guildmate can see belongs in a real table.
-- ═══════════════════════════════════════════════════════════════════════════


-- ── PROFILE: fields the account owns now that sign-in is required ──────────
-- These were localStorage-only. They move here so a new device shows the same
-- character sheet, and so guildmates can see an avatar and a GitHub handle.

alter table profiles add column if not exists avatar_url  text;
alter table profiles add column if not exists xp          int not null default 0;
alter table profiles add column if not exists level       int not null default 1;
alter table profiles add column if not exists joined_on   date not null default current_date;

-- GitHub. The login is public within a guild; the OAuth token is NOT stored
-- server-side — it stays in the browser that authorised it. Everything here is
-- a cached read of the public API so a guildmate can see the numbers without
-- holding anyone's token.
alter table profiles add column if not exists gh_login       text check (gh_login is null or length(gh_login) <= 39);
alter table profiles add column if not exists gh_commits     int  not null default 0;
alter table profiles add column if not exists gh_streak      int  not null default 0;
alter table profiles add column if not exists gh_repos       int  not null default 0;
alter table profiles add column if not exists gh_prs         int  not null default 0;
alter table profiles add column if not exists gh_synced_at   timestamptz;


-- ── THE TRACKER DOCUMENT ───────────────────────────────────────────────────
-- One row per account. `data` is the same shape the app has always held in
-- memory, so nothing above the storage layer had to change.
--
-- `schema_version` mirrors the client's MIGRATIONS array: the client replays
-- any migration newer than this number after loading, then writes the new
-- number back. That is what lets an old row open in a new build.
--
-- `rev` increments on every write. The client sends the rev it loaded; a write
-- carrying a stale rev means another device saved in between, and the client
-- is told rather than silently overwriting.

create table if not exists tracker_state (
  user_id        uuid primary key references auth.users on delete cascade,
  data           jsonb not null default '{}'::jsonb,
  schema_version int   not null default 0,
  rev            bigint not null default 1,
  updated_at     timestamptz not null default now(),
  updated_by     text                          -- device label, for "saved from Chrome on Windows"
);

alter table tracker_state enable row level security;

drop policy if exists "read own tracker"   on tracker_state;
drop policy if exists "insert own tracker" on tracker_state;
drop policy if exists "update own tracker" on tracker_state;

create policy "read own tracker"   on tracker_state for select using (user_id = auth.uid());
create policy "insert own tracker" on tracker_state for insert with check (user_id = auth.uid());
create policy "update own tracker" on tracker_state for update using (user_id = auth.uid());
-- Deliberately no delete policy: wiping the tracker is "reset", which the app
-- does by writing an empty document, so the row (and its rev) survives.


-- ── SAVE, WITH A CONFLICT CHECK ────────────────────────────────────────────
-- Returns the new rev on success. Raises if `expected_rev` is not current, so
-- two devices editing at once produce an error the client can surface instead
-- of one silently clobbering the other.
--
-- Pass expected_rev = 0 to force a write regardless — that is what "keep this
-- device's copy" does after the user is shown the conflict.

create or replace function save_tracker(
  new_data     jsonb,
  new_version  int,
  expected_rev bigint default 0,
  device       text   default null
)
returns bigint
language plpgsql
security invoker
set search_path = public
as $fn$
declare
  current_rev bigint;
  next_rev    bigint;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select rev into current_rev from tracker_state where user_id = auth.uid();

  if current_rev is null then
    insert into tracker_state (user_id, data, schema_version, rev, updated_by)
    values (auth.uid(), new_data, new_version, 1, device);
    return 1;
  end if;

  if expected_rev <> 0 and expected_rev <> current_rev then
    raise exception 'stale_rev:%', current_rev
      using hint = 'This account was saved from another device.';
  end if;

  next_rev := current_rev + 1;
  update tracker_state
     set data           = new_data,
         schema_version = new_version,
         rev            = next_rev,
         updated_at     = now(),
         updated_by     = device
   where user_id = auth.uid();
  return next_rev;
end;
$fn$;

revoke all on function save_tracker(jsonb, int, bigint, text) from public;
grant execute on function save_tracker(jsonb, int, bigint, text) to authenticated;


-- ── PROFILE ROW ON SIGN-UP, FOR EVERY PROVIDER ─────────────────────────────
-- Replaces the version in schema.sql. Email sign-up carries display_name in
-- user metadata; Google and GitHub use their own field names, and GitHub's
-- "name" can be null for accounts that never set one — so fall back through
-- the options and finally to the local part of the email rather than
-- inserting a NULL into a NOT NULL column and failing the whole signup.

create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  nm   text;
begin
  nm := coalesce(
    nullif(trim(meta->>'display_name'), ''),
    nullif(trim(meta->>'full_name'),    ''),   -- Google
    nullif(trim(meta->>'name'),         ''),   -- GitHub
    nullif(trim(meta->>'user_name'),    ''),   -- GitHub login
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'New member'
  );

  insert into public.profiles (id, display_name, avatar_url, gh_login)
  values (
    new.id,
    left(nm, 32),
    nullif(trim(coalesce(meta->>'avatar_url', meta->>'picture')), ''),
    nullif(trim(meta->>'user_name'), '')       -- present only for GitHub
  )
  on conflict (id) do nothing;

  insert into public.tracker_state (user_id, data, schema_version)
  values (new.id, '{}'::jsonb, 0)
  on conflict (user_id) do nothing;

  return new;
end;
$fn$;

-- PostgREST exposes every function in the public schema, so a SECURITY DEFINER
-- trigger function is also a callable endpoint unless the grant is taken away.
-- The trigger fires as the table owner and needs none of these.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();


-- ── BACKFILL ───────────────────────────────────────────────────────────────
-- Anyone who signed up before this file was run has no tracker row yet.

insert into tracker_state (user_id, data, schema_version)
select id, '{}'::jsonb, 0 from auth.users
on conflict (user_id) do nothing;


-- ═══════════════════════════════════════════════════════════════════════════
-- DASHBOARD SETTINGS THIS EXPECTS
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Authentication → Providers
--   Email     — enable. Turn "Confirm email" OFF unless you want new users to
--               verify before their first login; with it ON, sign-up succeeds
--               but the immediate login fails and the app has to say so.
--   Google    — enable, paste Client ID + Secret from Google Cloud Console.
--   GitHub    — enable, paste Client ID + Secret from a GitHub OAuth App.
--               Request scope `read:user` so the app can read the profile;
--               public repo and event data need no scope at all.
--
-- Authentication → URL Configuration
--   Site URL          — where the app is deployed.
--   Redirect URLs     — add every origin you open the app from, including
--                       http://localhost:8321 for local work. OAuth silently
--                       refuses to come back to an origin that is not listed.
--
-- Authentication → Policies
--   Leaked password protection — worth turning on now that there are passwords.
--                       Checks new passwords against HaveIBeenPwned.
--
-- ═══════════════════════════════════════════════════════════════════════════

# Squad — shared daily targets

## The core design rule

**Rank by whether someone hit *their own* target today. Never by all-time volume or rating.**

A leaderboard sorted by lifetime problems solved, or by Codeforces rating, produces a
fixed ordering that never changes: the strongest person is permanently first and the
newest person is permanently last. The person who most needs a reason to show up gets
the clearest signal that showing up is pointless. They stop opening the app, and the
squad dies down to the two people who were already self-motivated.

Daily target completion fixes this. A 1100-rated member who set a target of 2 and did 2
ranks **above** a 1900-rated member who set 5 and did 3. Everyone can top the board on
any given day by doing the thing they committed to. That is the only ranking that stays
motivating across a mixed-skill group.

### What follows from that rule

| Do | Don't |
|---|---|
| Rank by target hit, then time of completion | Rank by raw problem count |
| Let each member set their own target | Force one squad-wide number on everyone |
| Streak = consecutive days hitting **your own** target | Streak = consecutive days of any activity |
| Show rating as small, optional metadata | Put rating in the sort order |
| Celebrate "3/3 done" | Celebrate "1,240 solved all-time" |

The squad sets a **suggested** daily target. Each member can adjust theirs up or down
without it being visible as a lesser commitment — the board shows `2/2 done`, never
`2 (target lowered)`.

---

## Data model (Supabase / Postgres)

```sql
create table profiles (
  id            uuid primary key references auth.users on delete cascade,
  display_name  text not null,
  cf_handle     text,                        -- optional Codeforces link
  cf_rating     int,                         -- cached, refreshed nightly
  tz            text not null default 'Asia/Dhaka',
  created_at    timestamptz default now()
);

create table squads (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  invite_code    text not null unique,       -- e.g. GRIND-7K2
  default_target int  not null default 3,    -- a suggestion, not a rule
  owner_id       uuid not null references profiles(id),
  created_at     timestamptz default now()
);

create table squad_members (
  squad_id   uuid references squads(id)   on delete cascade,
  profile_id uuid references profiles(id) on delete cascade,
  joined_at  timestamptz default now(),
  primary key (squad_id, profile_id)
);

-- One row per member per day. This is the whole product.
create table daily_logs (
  id           uuid primary key default gen_random_uuid(),
  squad_id     uuid not null references squads(id)   on delete cascade,
  profile_id   uuid not null references profiles(id) on delete cascade,
  log_date     date not null,               -- member's LOCAL date
  target       int  not null,               -- this member's target that day
  solved       int  not null default 0,
  completed_at timestamptz,                 -- set when solved >= target
  source       text not null default 'manual',   -- 'manual' | 'codeforces'
  unique (squad_id, profile_id, log_date)
);

create index on daily_logs (squad_id, log_date);
```

### Today's board

```sql
select p.display_name, p.cf_handle, p.cf_rating,
       d.solved, d.target, d.completed_at,
       (d.solved >= d.target) as hit
from daily_logs d
join profiles p on p.id = d.profile_id
where d.squad_id = $1 and d.log_date = $2
order by hit desc,                                    -- target-hitters first
         d.completed_at asc nulls last,               -- then who got there first
         (d.solved::float / nullif(d.target,0)) desc; -- then by progress
```

Note what is absent: `cf_rating` never appears in the `order by`, and there is no
all-time aggregate anywhere in the query.

---

## Row-level security

Without RLS, any authenticated user can read every squad in your database. Turn it on
before you invite anyone.

```sql
alter table daily_logs    enable row level security;
alter table squad_members enable row level security;
alter table squads        enable row level security;

-- Read logs only for squads you belong to.
create policy "read own squad logs" on daily_logs for select
using (exists (
  select 1 from squad_members m
  where m.squad_id = daily_logs.squad_id and m.profile_id = auth.uid()
));

-- Write only your OWN row. Stops anyone posting a score as someone else.
create policy "insert own logs" on daily_logs for insert
with check (profile_id = auth.uid());

create policy "update own logs" on daily_logs for update
using (profile_id = auth.uid());
```

---

## Codeforces sync — today only, never lifetime

The Codeforces API is public and needs no key:

```
https://codeforces.com/api/user.status?handle=<handle>&from=1&count=200
```

Count **distinct problems solved today**:

```js
function solvedToday(submissions, dayStartUnix) {
  const seen = new Set();
  for (const s of submissions) {
    if (s.verdict !== 'OK') continue;
    if (s.creationTimeSeconds < dayStartUnix) continue;
    seen.add(s.problem.contestId + '-' + s.problem.index);   // dedupe resubmits
  }
  return seen.size;
}
```

Two details that matter:

- **Dedupe by problem, not submission.** Someone who resubmits the same problem four
  times fixing a TLE has solved one problem, not four.
- **Run it server-side.** Put this in a Supabase Edge Function on a ~15 min cron.
  Calling the CF API from the browser risks CORS failures and rate limits, and it would
  let a member spoof their count by intercepting the response. The function writes
  `solved` with `source = 'codeforces'`.

Manual logging stays available alongside it — not everything worth doing is a Codeforces
submission, and the CF link is optional per member.

---

## Timezones

`log_date` must be the member's **local** date. Store each profile's IANA timezone and
derive `log_date` from it. Otherwise a friend in another timezone rolls over at the wrong
moment and appears to break a streak they never broke. "Resets at midnight" is therefore
a per-member label, not a global one.

---

## Build order

1. Auth + profiles, magic-link sign-in.
2. Squad create / join by invite code.
3. Manual daily logging + the board. **Ship here** — this is already the whole product.
4. Realtime subscription on `daily_logs` so the board updates without a refresh.
5. Codeforces Edge Function sync.
6. Streaks and milestone badges.

Steps 1–3 are the minimum worth using with friends. Everything after is polish that can
wait until you know the squad actually sticks.

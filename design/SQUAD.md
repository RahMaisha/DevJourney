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

## Data model

The shipped schema is `supabase/schema.sql` — read it there rather than here, so
there is only one copy to keep true. It uses `guilds` / `guild_members`, plus
`daily_logs` for the board and `guild_goals`, `solved_problems` and `resources`
for the dashboard.

What the ranking rule requires of any schema:

- **A per-member target stored per day**, not one number for the whole guild —
  a target the member can change without it reading as a lesser commitment.
- **A completion timestamp**, so "who finished first" can break ties among
  everyone who hit their target.
- **Rating is optional metadata.** It may be stored and displayed; it must never
  appear in an `order by`.

### Today's board

```sql
select p.display_name, p.cf_handle, p.cf_rating,
       d.solved, d.target, d.completed_at,
       (d.solved >= d.target) as hit
from daily_logs d
join profiles p on p.id = d.profile_id
where d.guild_id = $1 and d.log_date = $2
order by hit desc,                                    -- target-hitters first
         d.completed_at asc nulls last,               -- then who got there first
         (d.solved::float / nullif(d.target,0)) desc; -- then by progress
```

Note what is absent: `cf_rating` never appears in the `order by`, and there is no
all-time aggregate anywhere in the query.

---

## Row-level security

Without RLS, any authenticated user can read every guild in the database. It is on
for every table — see `supabase/schema.sql`, which is the authority.

The two rules that matter, whatever the table names:

- **Read** is scoped to guilds you belong to, never global.
- **Write** is scoped to your own row, so nobody can post a score as someone else.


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

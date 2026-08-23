# DEV//JOURNEY

A personal dev progress tracker built for scattered minds, ADHD brains, and obsessive learners.

Sign in, and your tracker follows you to any device.

## What it tracks
- DSA / Neetcode progress
- Books with chapter tracking
- Fundamentals with inline resource notes
- Projects (P.A.R.A board)
- Skills, Research, Journal
- Daily goals + quick notes
- GitHub activity, read from the real API
- A guild: shared daily targets with friends

## Stack
Vanilla HTML / CSS / JS — no framework, no bundler, no build step.
Supabase for accounts and sync, over plain REST (no SDK).

## Run it

```
npm start
```

Then open the URL it prints. A local server is required — `file://` cannot
register a service worker or complete an OAuth redirect.

## First-time setup

The app needs a Supabase project.

1. Put your project URL and **anon** key in `public/config.js`.
2. In the SQL editor, run `supabase/schema.sql`, then `supabase/cloud-sync.sql`.
3. Under **Authentication → Providers**, enable Email.
4. Under **Authentication → URL Configuration**, set the **Site URL** to your
   deployed origin and list every origin you open the app from under **Redirect
   URLs** — the deployed one and `http://localhost:8321`. Auth silently refuses
   to return to an origin that is not listed.

Google and GitHub sign-in need an OAuth app registered under your own account —
see [docs/OAUTH_SETUP.md](docs/OAUTH_SETUP.md). Until they are set up the login
screen shows email only; it asks Supabase which providers are live and renders
just those, so there are never buttons that cannot work.

## Deploying

The app is static: point any host at `public/`. It is currently deployed at
<https://dev-journey-blond.vercel.app>.

Whatever origin you deploy to must be in the Supabase **Redirect URLs** list, or
sign-in will not come back.

## Where your data lives

Your tracker is one JSON document in your account, cached in the browser so the
app stays fast and keeps working offline. Guild data — members, shared goals,
solved problems, the resource bank — is relational, because other people read
it.

Editing on two devices at once is detected rather than silently merged: the app
shows what each copy holds and asks which to keep.

Settings has Export and Import. Import replaces the tracker in your account, so
a restore reaches every device.

Data left in a browser by a build from before sign-in existed is not adopted
into an account — it belongs to nobody, and guessing an owner would hand one
person's tracker to whoever signed in first on a shared machine.

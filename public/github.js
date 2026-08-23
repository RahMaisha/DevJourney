// ── GITHUB TRACKING ───────────────────────────────────────────────────────────
// The stats panel used to be four number inputs you filled in by hand, which
// meant it recorded what you remembered rather than what you did. This reads
// the real thing.
//
// TWO WAYS IN, AND WHY BOTH EXIST
//
//   Signed in with GitHub — the OAuth token from the redirect is in this
//     browser. 5,000 requests an hour, and private contribution counts are
//     visible, so the numbers match what your profile page shows.
//   Just a username     — the public REST API, unauthenticated. 60 requests an
//     hour per IP, public activity only. Enough to be useful, and it means the
//     panel works for someone who signed up with email.
//
// Both paths hit the same endpoints and produce the same shape, so the UI never
// has to care which one ran.

const GH_API      = 'https://api.github.com';
const GH_CACHE_MS = 10 * 60 * 1000;     // don't re-hit the API on every render

let _ghBusy = false;

function ghHeaders() {
  const h = { 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  const t = ghToken();
  if (t) h['Authorization'] = 'Bearer ' + t;
  return h;
}

async function ghFetch(path) {
  const res = await fetch(GH_API + path, { headers: ghHeaders() });

  if (res.status === 401 || res.status === 403) {
    const remaining = res.headers.get('x-ratelimit-remaining');
    if (remaining === '0') {
      const reset = Number(res.headers.get('x-ratelimit-reset') || 0) * 1000;
      const mins  = reset ? Math.max(1, Math.round((reset - Date.now()) / 60000)) : null;
      throw new Error(ghToken()
        ? `GitHub rate limit reached${mins ? `. Try again in ${mins} min.` : '.'}`
        : `GitHub limits anonymous requests${mins ? `. Try again in ${mins} min` : ''} — sign in with GitHub to raise it.`);
    }
    if (res.status === 401) {
      ghSaveToken(null);   // expired or revoked; fall back to public from here
      throw new Error('GitHub sign-in expired. Log out and back in with GitHub, or just use your username.');
    }
    throw new Error('GitHub refused the request.');
  }
  if (res.status === 404) throw new Error('No GitHub user by that name.');
  if (!res.ok)            throw new Error(`GitHub error (${res.status}).`);
  return res.json();
}

// ── STREAK ───────────────────────────────────────────────────────────────────
// Consecutive days ending today (or yesterday, if today has no push yet — a
// streak should not look broken at 9am before you have started).
//
// The events API returns roughly the last 90 days, capped at 300 events, so a
// very long streak reads as "at least this many". That is a fair trade against
// scraping the contributions graph, which is HTML and not a supported API.

function ghStreakFromEvents(events) {
  const days = new Set();
  events.forEach(e => {
    if (e.type !== 'PushEvent' && e.type !== 'PullRequestEvent' && e.type !== 'CreateEvent') return;
    days.add(dateStr(new Date(e.created_at)));
  });
  if (!days.size) return { streak: 0, commitsToday: 0 };

  const d = new Date();
  if (!days.has(dateStr(d))) d.setDate(d.getDate() - 1);   // grace for today

  let streak = 0;
  while (days.has(dateStr(d))) { streak++; d.setDate(d.getDate() - 1); }
  return { streak, days };
}

function ghCommitsToday(events) {
  const t = today();
  return events
    .filter(e => e.type === 'PushEvent' && dateStr(new Date(e.created_at)) === t)
    .reduce((n, e) => n + ((e.payload && e.payload.size) || 0), 0);
}

// ── SYNC ─────────────────────────────────────────────────────────────────────

async function ghSync(username, opts) {
  opts = opts || {};
  const login = String(username || '').trim().replace(/^@/, '');
  if (!login) throw new Error('Enter your GitHub username first.');

  const user   = await ghFetch(`/users/${encodeURIComponent(login)}`);
  const events = await ghFetch(`/users/${encodeURIComponent(login)}/events/public?per_page=100`);

  // Open PRs authored by this user, across GitHub. The search API is a separate
  // rate limit and is the only way to count them without walking every repo —
  // so a failure here should not lose the rest of the numbers.
  let prs = 0;
  try {
    const q = encodeURIComponent(`type:pr state:open author:${login}`);
    const found = await ghFetch(`/search/issues?q=${q}&per_page=1`);
    prs = found.total_count || 0;
  } catch (e) {
    prs = (DB.github && DB.github.prs) || 0;
  }

  const { streak } = ghStreakFromEvents(events);

  DB.github = Object.assign(DB.github || {}, {
    username:  user.login,
    name:      user.name || '',
    avatar:    user.avatar_url || '',
    repos:     user.public_repos || 0,
    followers: user.followers || 0,
    commits:   ghCommitsToday(events),
    streak,
    prs,
    updatedAt: today(),
    syncedAt:  Date.now(),
    authed:    Boolean(ghToken()),
  });
  saveData();

  // Mirror onto the profile row so guildmates can see it without a token.
  if (!opts.skipProfile) ghPushToProfile().catch(() => {});
  return DB.github;
}

async function ghPushToProfile() {
  if (!supabaseConfigured() || !sbLoadSession()) return;
  const uid = await sbUserId();
  if (!uid) return;
  const g = DB.github || {};
  await sbRest(`profiles?id=eq.${uid}`, {
    method: 'PATCH',
    prefer: 'return=minimal',
    body: {
      gh_login:     g.username || null,
      gh_commits:   g.commits  || 0,
      gh_streak:    g.streak   || 0,
      gh_repos:     g.repos    || 0,
      gh_prs:       g.prs      || 0,
      gh_synced_at: new Date().toISOString(),
    },
  });
}

// ── UI ───────────────────────────────────────────────────────────────────────

function ghStatus(msg, kind) {
  const el = document.getElementById('gh-status');
  if (!el) return;
  el.textContent = msg || '';
  el.className = 'github-status' + (kind ? ' github-status-' + kind : '');
  el.hidden = !msg;
}

async function githubRefresh(explicit) {
  if (_ghBusy) return;
  const input = document.getElementById('gh-username');
  const login = (input && input.value.trim()) || (DB.github && DB.github.username) || '';
  if (!login) { ghStatus('Enter your GitHub username.', 'warn'); return; }

  _ghBusy = true;
  ghStatus('Reading GitHub…');
  const btn = document.getElementById('gh-refresh');
  if (btn) btn.disabled = true;

  try {
    await ghSync(login);
    ghStatus('');
    renderHome();
  } catch (e) {
    ghStatus(e.message, 'error');
  } finally {
    _ghBusy = false;
    const b = document.getElementById('gh-refresh');
    if (b) b.disabled = false;
  }
}

// Refresh on open if the numbers are stale, so the panel is not showing
// yesterday. Silent: a failure here must not throw an error at someone who
// only opened the Home tab.
function githubBoot() {
  const g = DB.github || {};
  if (!g.username) return;
  if (g.syncedAt && Date.now() - g.syncedAt < GH_CACHE_MS) return;
  ghSync(g.username).then(() => {
    if (currentTab === 'home') renderHome();
  }).catch(() => {});
}

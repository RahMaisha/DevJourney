// ── SUPABASE BACKEND ─────────────────────────────────────────────────────────
// Talks to Supabase over plain HTTP rather than pulling in supabase-js. The
// SDK is ~120 KB against a 240 KB app, and this project's best property is
// that it has no dependencies and no build step. Auth (GoTrue) and queries
// (PostgREST) are both ordinary REST, so the whole client is ~200 lines.

const SB_SESSION_KEY = 'dj_sb_session';

// ── SESSION ──────────────────────────────────────────────────────────────────

function sbLoadSession() {
  try { return JSON.parse(localStorage.getItem(SB_SESSION_KEY)) || null; }
  catch (e) { return null; }
}

function sbSaveSession(s) {
  try {
    if (s) localStorage.setItem(SB_SESSION_KEY, JSON.stringify(s));
    else localStorage.removeItem(SB_SESSION_KEY);
  } catch (e) {}
}

function sbSessionValid(s) {
  return Boolean(s && s.access_token && s.expires_at && s.expires_at * 1000 > Date.now() + 30000);
}

// Access tokens last an hour. Refresh transparently rather than logging
// someone out mid-session.
async function sbAccessToken() {
  let s = sbLoadSession();
  if (!s) return null;
  if (sbSessionValid(s)) return s.access_token;
  if (!s.refresh_token) { sbSaveSession(null); return null; }

  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: { 'apikey': SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: s.refresh_token }),
  });
  if (!res.ok) { sbSaveSession(null); return null; }
  const fresh = await res.json();
  fresh.expires_at = Math.floor(Date.now() / 1000) + (fresh.expires_in || 3600);
  sbSaveSession(fresh);
  return fresh.access_token;
}

// ── AUTH ─────────────────────────────────────────────────────────────────────

// GoTrue reports failures in a few different shapes depending on the endpoint
// and the version. Pull out something a person can act on, and translate the
// handful we expect into plain language rather than showing the raw string.
async function sbAuthError(res) {
  const body = await res.json().catch(() => ({}));
  const raw  = body.error_description || body.msg || body.message || body.error || '';
  const code = body.error_code || body.code || '';

  if (/already registered|already been registered/i.test(raw))
    return 'That email already has an account. Log in instead.';
  if (/invalid login credentials/i.test(raw))
    return 'That email and password do not match.';
  if (/email not confirmed/i.test(raw))
    return 'Check your inbox and confirm your email first.';
  if (/password should be at least/i.test(raw))
    return 'Password is too short — use at least 8 characters.';
  if (/rate limit|too many/i.test(raw) || code === 'over_email_send_rate_limit')
    return 'Too many attempts. Wait a minute and try again.';
  if (res.status === 0 || res.status >= 500)
    return 'Could not reach the server. Check your connection.';
  return raw || `Something went wrong (${res.status}).`;
}

function sbStoreSession(json) {
  json.expires_at = Math.floor(Date.now() / 1000) + (json.expires_in || 3600);
  sbSaveSession(json);
  return json;
}

// Sign up and log in are separate endpoints, but on a project with email
// confirmation disabled sign-up already returns a session — so the caller gets
// the same shape either way and never has to branch.
async function sbSignUp(email, password, displayName) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
    method: 'POST',
    headers: { 'apikey': SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email, password,
      data: { display_name: displayName || '' },
    }),
  });
  if (!res.ok) throw new Error(await sbAuthError(res));
  const json = await res.json();

  // Confirmation on: a user comes back with no session. Say so plainly.
  if (!json.access_token) return { needsConfirmation: true, email };
  sbStoreSession(json);
  return { needsConfirmation: false };
}

async function sbSignIn(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { 'apikey': SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(await sbAuthError(res));
  sbStoreSession(await res.json());
  return true;
}

async function sbResetPassword(email) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/recover`, {
    method: 'POST',
    headers: { 'apikey': SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, redirect_to: sbRedirectTarget() }),
  });
  if (!res.ok) throw new Error(await sbAuthError(res));
  return true;
}

// Where a provider sends the browser back. Must be listed under
// Authentication → URL Configuration → Redirect URLs, or the provider refuses.
function sbRedirectTarget() {
  return location.origin + location.pathname;
}

// GoTrue publishes which providers are actually turned on. Worth asking before
// rendering a button: /authorize answers a disabled provider with a raw 400
// JSON page, and since it is a full-page navigation the user lands on that page
// with no way back except the back button. Better to not offer the button.
let _sbSettings = null;

async function sbSettings() {
  if (_sbSettings) return _sbSettings;
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: { 'apikey': SUPABASE_ANON_KEY },
    });
    if (!res.ok) throw new Error('settings ' + res.status);
    _sbSettings = await res.json();
  } catch (e) {
    // Offline or unreachable: assume nothing extra is on rather than showing
    // buttons that cannot work.
    _sbSettings = { external: {}, unreachable: true };
  }
  return _sbSettings;
}

function sbProviderEnabled(name) {
  return Boolean(_sbSettings && _sbSettings.external && _sbSettings.external[name]);
}

// True when a new sign-up is usable immediately, false when GoTrue will hold it
// until the email is confirmed.
function sbAutoConfirms() {
  return Boolean(_sbSettings && _sbSettings.mailer_autoconfirm);
}

// OAuth is a full-page redirect, not a fetch: the browser leaves, the provider
// authenticates, and we come back with tokens in the URL fragment.
function sbOAuth(provider, scopes) {
  const url = new URL(`${SUPABASE_URL}/auth/v1/authorize`);
  url.searchParams.set('provider', provider);
  url.searchParams.set('redirect_to', sbRedirectTarget());
  if (scopes) url.searchParams.set('scopes', scopes);
  location.assign(url.toString());
}

async function sbSendMagicLink(email) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/otp`, {
    method: 'POST',
    headers: { 'apikey': SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      create_user: true,
      options: { email_redirect_to: location.origin + location.pathname },
    }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.msg || body.error_description || 'Could not send the link');
  }
  return true;
}

// The GitHub OAuth token, kept only in the browser that authorised it — never
// sent to our own database. It buys a higher API rate limit and access to the
// signed-in user's own data; without it the app falls back to the public API.
const GH_TOKEN_KEY = 'dj_gh_token';

function ghToken()          { try { return localStorage.getItem(GH_TOKEN_KEY) || null; } catch (e) { return null; } }
function ghSaveToken(t)     { try { t ? localStorage.setItem(GH_TOKEN_KEY, t) : localStorage.removeItem(GH_TOKEN_KEY); } catch (e) {} }

// Supabase returns the session in the URL fragment after a magic link or an
// OAuth round trip — and returns an error there too, which the old version
// ignored, leaving a failed login looking like a silent no-op.
function sbCaptureRedirect() {
  const hash = location.hash || '';
  const qs   = location.search || '';
  const clean = () => history.replaceState(null, '', location.pathname);

  // Providers report failure in the query string, the fragment, or both.
  const errFrom = (str, sep) => {
    if (!str || str.length <= 1) return null;
    const p = new URLSearchParams(str.slice(1));
    const e = p.get('error_description') || p.get('error');
    return e ? decodeURIComponent(e.replace(/\+/g, ' ')) : null;
  };
  const err = errFrom(hash) || errFrom(qs);
  if (err) { clean(); return { ok: false, error: err }; }

  if (!hash.includes('access_token=')) return { ok: false, error: null };

  const p = new URLSearchParams(hash.slice(1));
  const access = p.get('access_token');
  if (!access) return { ok: false, error: null };

  sbSaveSession({
    access_token:  access,
    refresh_token: p.get('refresh_token'),
    expires_at:    Math.floor(Date.now() / 1000) + Number(p.get('expires_in') || 3600),
  });

  // GitHub hands its own token back alongside ours, once, right here.
  const provider = p.get('provider_token');
  if (provider) ghSaveToken(provider);

  // Strip the tokens out of the address bar so they are not shared or bookmarked.
  clean();
  return { ok: true, error: null };
}

async function sbSignOut() {
  const token = await sbAccessToken();
  if (token) {
    fetch(`${SUPABASE_URL}/auth/v1/logout`, {
      method: 'POST',
      headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': 'Bearer ' + token },
    }).catch(() => {});
  }
  sbSaveSession(null);
}

async function sbUserId() {
  const token = await sbAccessToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload.sub || null;
  } catch (e) { return null; }
}

// ── REST ─────────────────────────────────────────────────────────────────────

async function sbRest(path, opts) {
  opts = opts || {};
  const token = await sbAccessToken();
  if (!token) throw new Error('Not signed in');
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method: opts.method || 'GET',
    headers: Object.assign({
      'apikey': SUPABASE_ANON_KEY,
      'Authorization': 'Bearer ' + token,
      'Content-Type': 'application/json',
      'Prefer': opts.prefer || 'return=representation',
    }, opts.headers || {}),
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || body.hint || `Request failed (${res.status})`);
  }
  // return=minimal answers 201/204 with an empty body, so parsing
  // unconditionally throws "Unexpected end of JSON input".
  if (res.status === 204) return null;
  const text = await res.text();
  if (!text) return null;
  try { return JSON.parse(text); } catch (e) { return null; }
}

async function sbRpc(fn, args) {
  return sbRest('rpc/' + fn, { method: 'POST', body: args || {} });
}

// ── GUILD BACKEND ────────────────────────────────────────────────────────────
// Same ten methods as LocalGuild, so no screen has to know which is in use.

const SupabaseGuild = {
  kind: 'supabase',

  _cache: { profile: null, squad: null, board: [], feed: [], target: 3,
            members: [], goals: { week: [], month: [] }, resources: [] },

  signedIn() { return Boolean(sbLoadSession()); },

  profile()   { return this._cache.profile; },
  squad()     { return this._cache.squad; },
  myTarget()  { return this._cache.target || 3; },
  boardRows() { return this._cache.board; },
  feedItems() { return this._cache.feed; },
  members()   { return this._cache.members; },
  goals()     { return this._cache.goals; },
  resources() { return this._cache.resources; },
  myId()      { return this._cache.profile && this._cache.profile.id; },

  async refresh() {
    const uid = await sbUserId();
    if (!uid) { this._cache = { profile: null, squad: null, board: [], feed: [], target: 3 }; return; }

    const rows = await sbRest(`profiles?id=eq.${uid}&select=*`);
    const p = rows && rows[0];
    this._cache.profile = p
      ? { id: p.id, name: p.display_name, cf: p.cf_handle || '', rating: p.cf_rating }
      : null;

    const mem = await sbRest(
      `guild_members?profile_id=eq.${uid}&select=guild_id,guilds(id,name,invite_code,default_target)`);
    const g = mem && mem[0] && mem[0].guilds;
    this._cache.squad = g ? { id: g.id, name: g.name, code: g.invite_code } : null;

    if (!g) {
      this._cache.board = []; this._cache.feed = [];
      this._cache.members = []; this._cache.goals = { week: [], month: [] };
      this._cache.resources = [];
      return;
    }

    const today = todayStr();
    const mine = await sbRest(
      `daily_logs?guild_id=eq.${g.id}&profile_id=eq.${uid}&log_date=eq.${today}&select=target,solved`);
    this._cache.target = (mine && mine[0] && mine[0].target) || g.default_target || 3;

    const board = await sbRpc('guild_board', { g_id: g.id, on_date: today });
    this._cache.board = (board || []).map(r => ({
      id: r.profile_id, name: r.display_name, cf: r.cf_handle || '',
      rating: r.cf_rating, target: r.target, solved: r.solved, hit: r.hit,
      me: r.profile_id === uid,
      finishedAt: r.completed_at ? new Date(r.completed_at).getTime() : null,
    }));

    this._cache.feed = this._cache.board
      .filter(r => !r.me && r.solved > 0)
      .slice(0, 5)
      .map(r => ({
        who: r.name,
        text: r.hit ? `hit today's target of ${r.target}` : `solved ${r.solved}`,
        mins: r.finishedAt ? Math.max(1, Math.round((Date.now() - r.finishedAt) / 60000)) : 0,
      }));

    await this._loadDashboard(g.id, uid);
  },

  // Members (one column each), everyone's solved problems this week, the shared
  // goals, and the resource bank — everything the dashboard renders from.
  async _loadDashboard(guildId, uid) {
    const wk = weekStartStr();

    const mem = await sbRest(
      `guild_members?guild_id=eq.${guildId}` +
      `&select=profile_id,joined_at,profiles(id,display_name,cf_handle,cf_rating)` +
      `&order=joined_at.asc`);

    const solves = await sbRest(
      `solved_problems?guild_id=eq.${guildId}&solved_on=gte.${wk}` +
      `&select=*&order=solved_on.desc`) || [];

    const byMember = {};
    solves.forEach(s => { (byMember[s.profile_id] = byMember[s.profile_id] || []).push(s); });

    this._cache.members = (mem || []).map(m => {
      const pr = m.profiles || {};
      return {
        id: pr.id, name: pr.display_name || 'Member',
        cf: pr.cf_handle || '', rating: pr.cf_rating,
        me: pr.id === uid,
        solves: byMember[pr.id] || [],
      };
    });

    const goals = await sbRest(
      `guild_goals?guild_id=eq.${guildId}&select=*&order=created_at.asc`) || [];
    this._cache.goals = {
      week:  goals.filter(g => g.period === 'week'),
      month: goals.filter(g => g.period === 'month'),
    };

    this._cache.resources = await sbRest(
      `resources?guild_id=eq.${guildId}&select=*&order=created_at.desc`) || [];
  },

  async saveProfile(patch) {
    const uid = await sbUserId();
    if (!uid) throw new Error('Not signed in');
    const body = {};
    if (patch.name !== undefined) body.display_name = patch.name;
    if (patch.cf   !== undefined) body.cf_handle = patch.cf || null;
    await sbRest(`profiles?id=eq.${uid}`, { method: 'PATCH', body });
    await this.refresh();
    return this._cache.profile;
  },

  // ── Goals (shared) ──
  async addGoal(period, text) {
    const uid = await sbUserId(); const g = this._cache.squad;
    if (!uid || !g || !text.trim()) return;
    await sbRest('guild_goals', { method: 'POST', prefer: 'return=minimal',
      body: { guild_id: g.id, period, text: text.trim(), created_by: uid } });
    await this.refresh();
  },
  async toggleGoal(id, done) {
    await sbRest(`guild_goals?id=eq.${id}`, { method: 'PATCH', prefer: 'return=minimal', body: { done } });
    await this.refresh();
  },
  async removeGoal(id) {
    await sbRest(`guild_goals?id=eq.${id}`, { method: 'DELETE', prefer: 'return=minimal' });
    await this.refresh();
  },

  // ── Solved problems ──
  async addSolve(p) {
    const uid = await sbUserId(); const g = this._cache.squad;
    if (!uid || !g || !p.title.trim()) return { ok: false, error: 'Need a title' };
    try {
      await sbRest('solved_problems', { method: 'POST', prefer: 'return=minimal', body: {
        guild_id: g.id, profile_id: uid, title: p.title.trim(),
        difficulty: p.difficulty || 'medium', topic: p.topic || null, url: p.url || null,
      }});
      await this.refresh();
      return { ok: true };
    } catch (e) {
      return { ok: false, error: /duplicate|unique/i.test(e.message) ? 'Already logged that one.' : e.message };
    }
  },
  async removeSolve(id) {
    await sbRest(`solved_problems?id=eq.${id}`, { method: 'DELETE', prefer: 'return=minimal' });
    await this.refresh();
  },

  // ── Resources ──
  async addResource(r) {
    const uid = await sbUserId(); const g = this._cache.squad;
    if (!uid || !g || !r.title.trim()) return;
    await sbRest('resources', { method: 'POST', prefer: 'return=minimal', body: {
      guild_id: g.id, profile_id: uid, title: r.title.trim(),
      answer: r.answer || null, url: r.url || null,
    }});
    await this.refresh();
  },
  async removeResource(id) {
    await sbRest(`resources?id=eq.${id}`, { method: 'DELETE', prefer: 'return=minimal' });
    await this.refresh();
  },

  async createSquad(name) {
    const uid = await sbUserId();
    const code = 'DJ-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    const g = await sbRest('guilds', {
      method: 'POST',
      body: { name: name || 'My Guild', invite_code: code, owner_id: uid },
    });
    const guild = g && g[0];
    await sbRest('guild_members', { method: 'POST', body: { guild_id: guild.id, profile_id: uid } });
    await this.refresh();
    return this._cache.squad;
  },

  async joinSquad(code) {
    try {
      await sbRpc('join_guild_by_code', { code: String(code || '').trim() });
      await this.refresh();
      return { ok: true };
    } catch (e) {
      return { ok: false, error: /No guild/.test(e.message) ? 'No guild with that code.' : e.message };
    }
  },

  async leaveSquad() {
    const uid = await sbUserId();
    const g = this._cache.squad;
    if (!g) return;
    await sbRest(`guild_members?guild_id=eq.${g.id}&profile_id=eq.${uid}`,
                 { method: 'DELETE', prefer: 'return=minimal' });
    await this.refresh();
  },

  async setTarget(n) {
    // upsertLog resolves the user itself; this used to await sbUserId() and
    // throw the result away, costing a round trip per change.
    const g = this._cache.squad;
    if (!g) return;
    const target = clamp(n, 1, 20);
    await this.upsertLog({ target });
    this._cache.target = target;
  },

  // Push today's solved count. Called whenever Trials progress changes.
  async pushSolved(solved) {
    if (!this._cache.squad) return;
    await this.upsertLog({ solved });
  },

  async upsertLog(patch) {
    const uid = await sbUserId();
    const g = this._cache.squad;
    if (!uid || !g) return;
    const target = patch.target !== undefined ? patch.target : this.myTarget();
    const solved = patch.solved !== undefined
      ? patch.solved
      : (typeof doneToday === 'function' ? doneToday().problems : 0);
    await sbRest('daily_logs?on_conflict=guild_id,profile_id,log_date', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        guild_id: g.id, profile_id: uid, log_date: todayStr(),
        target, solved,
        completed_at: solved >= target ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      },
    });
  },
};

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

// Supabase returns the session in the URL fragment after a magic-link click.
function sbCaptureRedirect() {
  const hash = location.hash || '';
  if (!hash.includes('access_token=')) return false;
  const p = new URLSearchParams(hash.slice(1));
  const access = p.get('access_token');
  if (!access) return false;
  sbSaveSession({
    access_token:  access,
    refresh_token: p.get('refresh_token'),
    expires_at:    Math.floor(Date.now() / 1000) + Number(p.get('expires_in') || 3600),
  });
  // Strip the tokens out of the address bar so they are not shared or bookmarked.
  history.replaceState(null, '', location.pathname + location.search);
  return true;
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

  _cache: { profile: null, squad: null, board: [], feed: [], target: 3 },

  signedIn() { return Boolean(sbLoadSession()); },

  profile()  { return this._cache.profile; },
  squad()    { return this._cache.squad; },
  myTarget() { return this._cache.target || 3; },
  boardRows(){ return this._cache.board; },
  feedItems(){ return this._cache.feed; },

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

    if (!g) { this._cache.board = []; this._cache.feed = []; return; }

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
    const uid = await sbUserId();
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

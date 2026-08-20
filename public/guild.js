// ── GUILD ────────────────────────────────────────────────────────────────────
// The social layer, behind a deliberately small interface.
//
// Everything the UI needs goes through GuildAPI. Right now it is backed by
// LocalGuild, which keeps data in this browser and invents plausible members so
// the screens can be built and judged today. Swapping in Supabase means writing
// SupabaseGuild with the same ten methods — no screen changes.
//
// Nothing here is shared with anyone. The UI says so, plainly, so the local
// preview can never be mistaken for a working board.

const AVATAR_TINTS = ['accent', 'info', 'warn', 'danger'];

function initialsOf(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function tintFor(seed) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR_TINTS[h % AVATAR_TINTS.length];
}

// Deterministic per (member, date): the board must not reshuffle on re-render.
function seededInt(seed, lo, hi) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return lo + (h % (hi - lo + 1));
}

// ── LOCAL BACKEND ────────────────────────────────────────────────────────────

const STUB_MEMBERS = [
  { id: 'm1', name: 'Tanvir Ahmed', cf: 'tanvir_a',  rating: 1712, base: 3 },
  { id: 'm2', name: 'Sadia Karim',  cf: 'sadiak',    rating: 1455, base: 3 },
  { id: 'm3', name: 'Nafis Hasan',  cf: 'nafis_h',   rating: 1104, base: 2 },
  { id: 'm4', name: 'Rafi Jaman',   cf: 'rafij',     rating: 1934, base: 5 },
];

const LocalGuild = {
  kind: 'local',

  state() {
    DB.guild = DB.guild || { profile: null, squad: null, target: 3 };
    return DB.guild;
  },

  profile()      { return this.state().profile; },
  squad()        { return this.state().squad; },
  myTarget()     { return this.state().target || 3; },

  saveProfile(p) {
    const s = this.state();
    s.profile = Object.assign({}, s.profile, p);
    saveData();
    return s.profile;
  },

  setTarget(n) {
    this.state().target = clamp(n, 1, 20);
    saveData();
  },

  createSquad(name) {
    const code = 'DJ-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    this.state().squad = { name: name || 'My Guild', code, createdAt: Date.now() };
    saveData();
    return this.state().squad;
  },

  joinSquad(code) {
    const c = String(code || '').trim().toUpperCase();
    if (c.length < 4) return { ok: false, error: 'That code looks too short.' };
    this.state().squad = { name: 'Grind Squad', code: c, createdAt: Date.now() };
    saveData();
    return { ok: true };
  },

  leaveSquad() { this.state().squad = null; saveData(); },

  // Today's board. Mine is real; the rest are invented locally.
  board(date) {
    const day = date || todayStr();
    const me  = this.profile();
    const rows = STUB_MEMBERS.map(m => {
      const target = m.base;
      const solved = seededInt(m.id + day, 0, target + 2);
      const hit    = solved >= target;
      return {
        id: m.id, name: m.name, cf: m.cf, rating: m.rating,
        target, solved, hit, me: false,
        // Minute-of-day they finished, so the tiebreak is stable.
        finishedAt: hit ? seededInt(m.id + day + 'f', 6 * 60, 23 * 60) : null,
      };
    });

    if (me) {
      const target = this.myTarget();
      const solved = typeof doneToday === 'function' ? doneToday().problems : 0;
      const hit    = solved >= target;
      rows.push({
        id: 'me', name: me.name || 'You', cf: me.cf || '', rating: me.rating || null,
        target, solved, hit, me: true,
        finishedAt: hit ? new Date().getHours() * 60 + new Date().getMinutes() : null,
      });
    }

    // Rank by target hit, then who finished first, then progress ratio.
    // Never by raw volume or rating — a beginner must be able to place first.
    rows.sort((a, b) => {
      if (a.hit !== b.hit) return a.hit ? -1 : 1;
      if (a.hit && b.hit) return (a.finishedAt || 0) - (b.finishedAt || 0);
      return (b.solved / b.target) - (a.solved / a.target);
    });
    return rows;
  },

  feed() {
    const day = todayStr();
    return this.board(day)
      .filter(r => !r.me && r.solved > 0)
      .slice(0, 4)
      .map(r => ({
        who: r.name,
        text: r.hit ? `hit today's target of ${r.target}` : `solved ${r.solved}`,
        mins: seededInt(r.id + day + 't', 5, 600),
      }))
      .sort((a, b) => a.mins - b.mins);
  },
};

// LocalGuild is synchronous; the Supabase backend is not. Give both the same
// async surface so no screen has to care which is in use.
LocalGuild.signedIn  = function () { return true; };
LocalGuild.refresh   = function () { return Promise.resolve(); };
LocalGuild.boardRows = function () { return this.board(); };
LocalGuild.feedItems = function () { return this.feed(); };
LocalGuild.pushSolved = function () { return Promise.resolve(); };

const _localWrap = ['saveProfile', 'createSquad', 'joinSquad', 'leaveSquad', 'setTarget'];
_localWrap.forEach(function (fn) {
  const inner = LocalGuild[fn].bind(LocalGuild);
  LocalGuild[fn] = function () { return Promise.resolve(inner.apply(null, arguments)); };
});

// The single seam. Supabase when it is configured, the local stub otherwise —
// so the Guild tab is never a broken screen.
const GuildAPI = (typeof supabaseConfigured === 'function' && supabaseConfigured()
                  && typeof SupabaseGuild !== 'undefined')
  ? SupabaseGuild
  : LocalGuild;

function guildIsLocal() { return GuildAPI.kind === 'local'; }

// Codeforces tier, for the rating chip.
function cfTier(r) {
  if (r == null)  return null;
  if (r < 1200)   return { cls: 'tier-newbie',     name: 'newbie' };
  if (r < 1400)   return { cls: 'tier-pupil',      name: 'pupil' };
  if (r < 1600)   return { cls: 'tier-specialist', name: 'specialist' };
  if (r < 1900)   return { cls: 'tier-expert',     name: 'expert' };
  if (r < 2100)   return { cls: 'tier-cm',         name: 'candidate master' };
  if (r < 2400)   return { cls: 'tier-master',     name: 'master' };
  return { cls: 'tier-gm', name: 'grandmaster' };
}

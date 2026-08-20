// ── GAME LAYER ───────────────────────────────────────────────────────────────
// Sits ON TOP of the XP system that already exists in app.js — addXP(),
// calcLevel(), xpForNextLevel(), XP_LEVELS, LEVEL_NAMES, DB.profile.xp. Nothing
// here replaces any of it, so existing totals and level names carry over
// untouched.
//
// What this adds: a daily quest board, a streak that can survive a missed day,
// and runes that state their own unlock conditions.

// ── DAY BASELINE ─────────────────────────────────────────────────────────────
// Totals are cumulative, so "done today" needs a mark set at the start of the
// day. Snapshot on the first interaction each day; quests measure the delta.

function daySnapshot() {
  let items = 0;
  (DB.learning || []).forEach(ph => (ph.items || []).forEach(it => { if (it.done) items++; }));
  return {
    problems: (DB.neet  || []).reduce((n, c) => n + (c.solved || 0), 0),
    pages:    (DB.books || []).reduce((n, b) => n + (b.read   || 0), 0),
    items,
    papers:   (DB.research || []).filter(r => r.status === 'done').length,
    projects: (DB.projects || []).filter(p => p.stage === 'done').length,
    byCat:    (DB.neet  || []).reduce((m, c) => (m[c.id] = c.solved || 0, m), {}),
    byBook:   (DB.books || []).reduce((m, b) => (m[b.id] = b.read   || 0, m), {}),
  };
}

function ensureDayBase() {
  const t = today();
  if (!DB.dayBase || DB.dayBase.date !== t) {
    DB.dayBase = Object.assign({ date: t }, daySnapshot());
    saveData();
  }
  return DB.dayBase;
}

function doneToday() {
  const base = ensureDayBase();
  const now  = daySnapshot();
  return {
    problems: Math.max(0, now.problems - base.problems),
    pages:    Math.max(0, now.pages    - base.pages),
    items:    Math.max(0, now.items    - base.items),
    papers:   Math.max(0, now.papers   - base.papers),
    projects: Math.max(0, now.projects - base.projects),
    catDelta:  id => Math.max(0, (now.byCat[id]  || 0) - (base.byCat[id]  || 0)),
    bookDelta: id => Math.max(0, (now.byBook[id] || 0) - (base.byBook[id] || 0)),
  };
}

// ── VIGIL ────────────────────────────────────────────────────────────────────
// The streak, with three grace days. An all-or-nothing streak makes quitting
// the rational move after one bad day; one that bends brings people back.

const GRACE_MAX = 3;

function vigil() {
  const dates = Object.keys(DB.logs || {}).filter(d => DB.logs[d].length).sort();
  if (!dates.length) return { days: 0, grace: GRACE_MAX, spent: 0, alive: false };

  let spent = 0, days = 0;
  const d = new Date();
  if (!logsOn(dateStr(d)).length) d.setDate(d.getDate() - 1);  // today still open

  const first = dates[0];
  while (dateStr(d) >= first) {
    if (logsOn(dateStr(d)).length) {
      days++;
    } else {
      spent++;
      if (spent > GRACE_MAX) { spent = GRACE_MAX; break; }
    }
    d.setDate(d.getDate() - 1);
  }

  const earned = Math.floor(days / 14);           // one heart back per fortnight
  return {
    days, spent,
    grace: clamp(GRACE_MAX - spent + earned, 0, GRACE_MAX),
    alive: days > 0,
  };
}

// ── QUESTS ───────────────────────────────────────────────────────────────────
// Generated from what is actually behind, so the board answers "what should I
// do?" instead of asking "what did you do?". Deterministic per day.

function dailyQuests() {
  const t = doneToday();
  const out = [];

  out.push({
    id: 'log', icon: '✎', name: 'Record a deed',
    sub: 'Log anything you worked on',
    have: Math.min(loggedToday(), 1), need: 1, xp: 10,
  });

  const openCat = (DB.neet || [])
    .filter(c => c.solved < c.total)
    .sort((a, b) => (b.total - b.solved) - (a.total - a.solved))[0];
  if (openCat) {
    out.push({
      id: 'dsa:' + openCat.id, icon: '⚔', name: 'Slay two problems',
      sub: openCat.cat, have: Math.min(t.catDelta(openCat.id), 2),
      need: 2, xp: 50,
    });
  }

  // The book furthest along but unfinished — momentum beats fresh starts.
  const openBook = (DB.books || [])
    .filter(b => b.total > 0 && b.read < b.total)
    .sort((a, b) => (b.read / b.total) - (a.read / a.total))[0];
  if (openBook) {
    out.push({
      id: 'book:' + openBook.id, icon: '📖', name: 'Read ten pages',
      sub: openBook.title, have: Math.min(t.bookDelta(openBook.id), 10),
      need: 10, xp: 10,
    });
  }

  if (out.length < 3) {
    for (const ph of (DB.learning || [])) {
      const it = (ph.items || []).find(x => !x.done);
      if (it) {
        out.push({
          id: 'item:' + it.id, icon: '✦', name: 'Lay a foundation',
          sub: it.name, have: Math.min(t.items, 1), need: 1, xp: 40,
        });
        break;
      }
    }
  }
  return out.slice(0, 3);
}

// Pays once per day, through the existing addXP() so levels and the level-up
// toast keep working exactly as before.
function claimQuestBonus() {
  const qs = dailyQuests();
  if (!qs.length || !qs.every(q => q.have >= q.need)) return false;
  DB.questBonus = DB.questBonus || {};
  const t = today();
  if (DB.questBonus[t]) return false;
  DB.questBonus[t] = true;
  addXP(50, 'cleared every quest');
  saveData();
  return true;
}

// ── RUNES ────────────────────────────────────────────────────────────────────
// A locked rune always states its condition and how close you are. A mystery
// box motivates nobody.

function runes() {
  const v      = vigil();
  const solved = getTotalNeetSolved();
  const learn  = getTotalLearningDone();
  const pages  = (DB.books || []).reduce((n, b) => n + (b.read || 0), 0);
  const lvl    = calcLevel((DB.profile && DB.profile.xp) || 0);

  const defs = [
    { name: 'First Light',   icon: '✦', have: Object.keys(DB.logs || {}).length, need: 1, unit: 'deed recorded' },
    { name: '7 Day Vigil',   icon: '◈', have: v.days,   need: 7,   unit: 'day vigil' },
    { name: '30 Day Vigil',  icon: '❋', have: v.days,   need: 30,  unit: 'day vigil' },
    { name: '50 Slain',      icon: '⚔', have: solved,   need: 50,  unit: 'problems' },
    { name: '150 Slain',     icon: '☠', have: solved,   need: 150, unit: 'problems' },
    { name: 'First Forge',   icon: '⬢', have: getProjectsDone(), need: 1, unit: 'work forged' },
    { name: 'Half Founded',  icon: '◐', have: learn.done,
      need: Math.max(1, Math.ceil(learn.total / 2)), unit: 'foundations' },
    { name: 'Tome Finished', icon: '⚜', have: (DB.books || []).filter(b => b.total > 0 && b.read >= b.total).length,
      need: 1, unit: 'tome finished' },
    { name: 'Well Read',     icon: '✒', have: pages, need: 1000, unit: 'pages' },
    { name: 'Adept',         icon: '★', have: lvl,   need: 5,    unit: 'level' },
  ];

  return defs.map(b => {
    const got = b.have >= b.need;
    return Object.assign({}, b, {
      got,
      label: got ? 'Earned' : Math.min(b.have, b.need) + ' / ' + b.need + ' ' + b.unit,
    });
  });
}


// ── RENDER FUNCTIONS ─────────────────────────────────────────────────────────

function renderPageBanner(title) {
  return `
    <div class="page-banner">
      <div class="page-banner-img"></div>
      <div class="page-banner-overlay">
        <div class="page-banner-title">${title}</div>
      </div>
    </div>
  `;
}

function renderHome() {
  const neetSolved = getTotalNeetSolved();
  const learn = getTotalLearningDone();
  const streak = getStreak();
  const weekLogs = getTotalLogsThisWeek();
  const booksInProgress = DB.books.filter(b => b.read > 0 && b.read < b.total).length;
  const neetPct = Math.round(neetSolved / 150 * 100);
  const learnPct = learn.total ? Math.round(learn.done / learn.total * 100) : 0;

  const sticky = DB.sticky || { goals: [], quote: '', notes: '' };
  const goals = sticky.goals || [];
  const weekFocus = DB.weekFocus || [];
  const weekDone = weekFocus.filter(w => w.done).length;
  const gh = DB.github || {};

  document.getElementById('tab-home').innerHTML = `
    ${renderPageBanner('DEV//JOURNEY')}

    ${renderQuestBoard()}

    <div class="stats-grid">
      <div class="stat-card stat-purple">
        <div class="stat-label">NEETCODE</div>
        <div class="stat-value">${neetSolved}<span class="stat-denom">/150</span></div>
        <div class="progress-wrap"><div class="progress-fill" style="width:${neetPct}%;background:var(--neon-purple)"></div></div>
        <div class="stat-sub">${neetPct}% complete</div>
      </div>
      <div class="stat-card stat-cyan">
        <div class="stat-label">FUNDAMENTALS</div>
        <div class="stat-value">${learn.done}<span class="stat-denom">/${learn.total}</span></div>
        <div class="progress-wrap"><div class="progress-fill" style="width:${learnPct}%;background:var(--neon-cyan)"></div></div>
        <div class="stat-sub">${learnPct}% done</div>
      </div>
      <div class="stat-card stat-pink">
        <div class="stat-label">PROJECTS</div>
        <div class="stat-value">${getProjectsDone()}<span class="stat-denom">/${DB.projects.length}</span></div>
        <div class="stat-sub">shipped</div>
      </div>
      <div class="stat-card stat-yellow">
        <div class="stat-label">STREAK</div>
        <div class="stat-value">${streak}<span class="stat-denom">d</span></div>
        <div class="stat-sub">${weekLogs} logs this week</div>
      </div>
      <div class="stat-card stat-green">
        <div class="stat-label">BOOKS ACTIVE</div>
        <div class="stat-value">${booksInProgress}<span class="stat-denom">/${DB.books.length}</span></div>
        <div class="stat-sub">in progress</div>
      </div>
      <div class="stat-card stat-purple">
        <div class="stat-label">PAPERS</div>
        <div class="stat-value">${DB.research.filter(r => r.status === 'done').length}<span class="stat-denom">/${DB.research.length}</span></div>
        <div class="stat-sub">read</div>
      </div>
    </div>

    <!-- INLINE RPG PROFILE -->
    ${renderHomeProfile()}

    <!-- DAILY GOALS -->
    <div class="sticky-panel sticky-panel-goals" style="margin-bottom:20px">
      <div class="sticky-header">
        <span class="sticky-title">📌 TODAY'S GOALS</span>
        ${goals.some(g => g.done) ? `<button class="btn-ghost-xs" onclick="clearDoneGoals()" style="font-size:12px;color:var(--text3)">clear done</button>` : ''}
      </div>
      <div class="sticky-goals-list">
        ${goals.map((g, i) => `
          <div class="sticky-goal-row ${g.done ? 'sticky-goal-done' : ''}">
            <input type="checkbox" class="cp-check" ${g.done ? 'checked' : ''} onchange="toggleStickyGoal(${i},this.checked)">
            <span class="sticky-goal-text">${escHtml(g.text)}</span>
            <button class="btn-icon-sm" onclick="deleteStickyGoal(${i})">✕</button>
          </div>`).join('') || `<div class="empty-msg" style="padding:8px 0">No goals yet — add one below</div>`}
      </div>
      <div class="sticky-input-row">
        <input id="sticky-goal-input" class="sticky-input" placeholder="Add a goal…" onkeydown="if(event.key==='Enter') addStickyGoal()">
        <button class="sticky-add-btn" onclick="addStickyGoal()">+</button>
      </div>
    </div>

    <div class="home-grid">
      <div class="home-col">
        <div class="section-label">// ACTIVITY CALENDAR</div>
        ${renderCalendar()}
      </div>
      <div class="home-col">
        <div class="section-label">// RECENT LOGS</div>
        <div class="recent-logs">${renderRecentLogs()}</div>
        <div class="quick-log-panel">
          <div class="section-label" style="margin-bottom:10px">// QUICK LOG</div>
          <input type="text" id="quick-log-input" class="cp-input" placeholder="What did you work on today?">
          <div class="quick-log-row">
            <select id="quick-log-tag" class="cp-select">
              <option value="dsa">DSA</option>
              <option value="books">Books</option>
              <option value="learning">Learning</option>
              <option value="project">Project</option>
              <option value="research">Research</option>
              <option value="misc">Misc</option>
            </select>
            <button class="btn-neon" onclick="addLog()">[ LOG IT ]</button>
          </div>
        </div>
      </div>
    </div>

    <div class="home-grid" style="margin-top:20px">
      <div class="home-col">
        <div class="section-label">// THIS WEEK'S FOCUS</div>
        <div class="card week-focus-card">
          <div class="week-focus-list">
            ${weekFocus.map((w, i) => `
              <div class="week-focus-row ${w.done ? 'week-focus-done' : ''}">
                <input type="checkbox" class="cp-check" ${w.done ? 'checked' : ''} onchange="toggleWeekFocus(${i},this.checked)">
                <span class="week-focus-text">${escHtml(w.text)}</span>
                <button class="btn-icon-sm" onclick="deleteWeekFocus(${i})">✕</button>
              </div>`).join('') || `<div class="empty-msg">No focus items — add up to 7</div>`}
          </div>
          ${weekFocus.length < 7 ? `
          <div class="week-focus-input-row">
            <input id="week-focus-input" class="week-focus-input" placeholder="Add a focus for this week…" onkeydown="if(event.key==='Enter') addWeekFocus()">
            <button class="sticky-add-btn" style="border-color:var(--neon-yellow);color:var(--neon-yellow)" onclick="addWeekFocus()">+</button>
          </div>` : `<div class="empty-msg" style="text-align:center;padding:6px 0">7/7 slots filled 🔥</div>`}
          ${weekDone > 0 ? `<div style="font-family:var(--font-mono);font-size:12px;color:var(--neon-green);margin-top:8px;text-align:right">${weekDone}/${weekFocus.length} done</div>` : ''}
        </div>
      </div>
      <div class="home-col">
        <div class="section-label">// GITHUB STATS</div>
        <div class="card github-card">
          ${gh.username ? `
            <div class="github-id">
              ${gh.avatar ? `<img src="${safeUrl(gh.avatar)}" alt="" class="github-avatar">` : ''}
              <div class="github-id-text">
                <a href="${safeUrl('https://github.com/' + gh.username)}" target="_blank"
                   rel="noopener noreferrer" class="github-handle">@${escHtml(gh.username)}</a>
                <span class="github-sub">${gh.authed ? 'signed in' : 'public data'}${gh.updatedAt ? ' · ' + escHtml(gh.updatedAt) : ''}</span>
              </div>
            </div>` : ''}

          <div class="github-stats-row">
            <div class="github-stat"><div class="github-stat-val" style="color:var(--chart-5)">${gh.commits || 0}</div><div class="github-stat-key">commits today</div></div>
            <div class="github-stat"><div class="github-stat-val" style="color:var(--chart-4)">${gh.streak || 0}</div><div class="github-stat-key">day streak</div></div>
            <div class="github-stat"><div class="github-stat-val" style="color:var(--chart-2)">${gh.repos || 0}</div><div class="github-stat-key">repos</div></div>
            <div class="github-stat"><div class="github-stat-val" style="color:var(--chart-3)">${gh.prs || 0}</div><div class="github-stat-key">open PRs</div></div>
          </div>

          <div class="github-controls">
            <input id="gh-username" class="github-edit-input" value="${escHtml(gh.username || '')}"
                   placeholder="your-github-handle" aria-label="GitHub username"
                   onkeydown="if(event.key==='Enter'){event.preventDefault();githubRefresh(true)}">
            <button id="gh-refresh" class="btn-neon" onclick="githubRefresh(true)">[ REFRESH ]</button>
          </div>
          <div id="gh-status" class="github-status" hidden></div>
          ${gh.username && !gh.authed ? `
            <div class="github-note">Reading public activity. Log in with GitHub to include private contributions.</div>` : ''}
        </div>
      </div>
    </div>

    <div class="section-label" style="margin-top:28px">// YEARLY ACTIVITY</div>
    <div class="card">
      <div id="heatmap-wrap"></div>
      <div class="heatmap-legend">
        <span class="legend-label">less</span>
        ${[0,1,2,3,4].map(i=>`<div class="heat-cell heat-${i}"></div>`).join('')}
        <span class="legend-label">more</span>
      </div>
    </div>
  `;

  buildHeatmap();
  requestAnimationFrame(() => {
    const hp = getHomeProfileStats();
    if (hp) drawRadar(hp, 'home-radar');
  });
}

// ── HOME INLINE RPG PROFILE ───────────────────────────────────────────────────

// Canvas cannot take a var(), and neither can a colour that has to be composed
// into an inline style. Read the token instead of keeping a second copy of the
// palette in JS — that second copy is what kept the pre-re-skin neon alive.
function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback || '#888';
}

const AXIS_DEFS = [
  { key:'dsa',          label:'DSA',          token:'--chart-1' },
  { key:'fundamentals', label:'Fundamentals', token:'--chart-2' },
  { key:'projects',     label:'Projects',     token:'--chart-3' },
  { key:'reading',      label:'Reading',      token:'--chart-4' },
  { key:'consistency',  label:'Consistency',  token:'--chart-5' },
  { key:'skills',       label:'Skills',       token:'--chart-6' },
];

const CHAR_CLASSES = {
  dsa:          { title: 'Algorithm Slayer', icon: '⚔️' },
  fundamentals: { title: 'System Architect', icon: '🏛️' },
  projects:     { title: 'Ship Master',      icon: '🚀' },
  reading:      { title: 'Lore Keeper',      icon: '📖' },
  consistency:  { title: 'Iron Coder',       icon: '🔥' },
  skills:       { title: 'Skill Collector',  icon: '💎' },
};

function getHomeProfileStats() {
  const streak = getStreak();
  const overrides = DB.profileOverrides || {};
  const learn = getTotalLearningDone();
  const neetPct  = Math.round(getTotalNeetSolved() / 150 * 100);
  const learnPct = learn.total ? Math.round(learn.done / learn.total * 100) : 0;
  const projDone = getProjectsDone(), projTotal = DB.projects.length || 1;
  const booksPct = DB.books.length ? Math.round(DB.books.reduce((s,b) => s + (b.read/Math.max(b.total,1)), 0) / DB.books.length * 100) : 0;
  const papersDone = DB.research.filter(r => r.status === 'done').length;
  const papersTotal = DB.research.length || 1;
  const streakScore = Math.min(100, streak * 10);
  const jobSkillAvg = DB.skills.job.length ? Math.round(DB.skills.job.reduce((s,sk) => s + sk.level, 0) / DB.skills.job.length) : 0;
  const rawMap = {
    dsa: neetPct, fundamentals: learnPct,
    projects: Math.round(projDone / projTotal * 100),
    reading: Math.round((booksPct + Math.round(papersDone / papersTotal * 100)) / 2),
    consistency: streakScore, skills: jobSkillAvg
  };
  return AXIS_DEFS.map(a => {
    const auto   = rawMap[a.key] || 0;
    const weight = overrides[a.key] !== undefined ? parseFloat(overrides[a.key]) : 1;
    return { ...a, color: cssVar(a.token), auto, weight,
             val: Math.min(100, Math.round(auto * weight)) };
  });
}

// ── SHARED CHARACTER SHEET ───────────────────────────────────────────────────
// Home and Profile render the same three panels. They were two hand-maintained
// copies, which is why their markup had already drifted apart. One source now;
// the only differences either caller gets are the canvas id and the legend
// class Home needs for its live-update hook.

const XP_LVL    = [0,100,250,500,900,1400,2100,3000,4200,5800,8000];
const LVL_NAMES = ['Newbie','Initiate','Coder','Builder','Hacker','Architect','Wizard','Master','Legend','Phantom','Ghost'];

function charVitals() {
  const prof  = DB.profile || {};
  const xp    = prof.xp    || 0;
  const level = prof.level || 1;
  const xpCur  = XP_LVL[level - 1] || 0;
  const xpNext = XP_LVL[level]     || 8000;
  const streak = getStreak();
  const hp     = Math.min(5, Math.max(0, streak));
  return {
    prof, xp, level, xpCur, xpNext, streak, hp,
    xpPct: Math.min(100, Math.round((xp - xpCur) / (xpNext - xpCur) * 100)),
    levelName: LVL_NAMES[level - 1] || 'Ghost',
    hearts: Array.from({length:5}, (_,i) => i < hp ? '♥' : '♡').join(''),
    logCount: Object.values(DB.logs || {}).reduce((n,arr) => n + arr.length, 0),
  };
}

function charCard(v, statVals) {
  const dominant   = statVals.reduce((best, s) => s.val > best.val ? s : best, statVals[0]);
  const charClass  = CHAR_CLASSES[dominant.key] || { title: 'Unknown Hero', icon: '❓' };
  const avatar     = v.prof.avatarUrl || 'https://api.dicebear.com/9.x/pixel-art/svg?seed=devjourney';
  return `
    <div class="char-card">
      <div class="char-frame">
        <div class="char-avatar-wrap">
          <div class="char-avatar">
            <img src="${safeUrl(avatar)}" alt="" class="char-avatar-img">
          </div>
          <div class="char-avatar-ring"></div>
        </div>
      </div>
      <div class="char-class-icon">${charClass.icon}</div>
      <div class="char-name">${escHtml(v.prof.name || 'Dev')}</div>
      <div class="char-class-title">${escHtml(charClass.title)}</div>
      <div class="char-level-badge">LEVEL ${v.level} &nbsp;·&nbsp; ${escHtml(v.levelName)}</div>
      <div class="char-xp-bar-wrap">
        <div class="char-xp-label-row">
          <span class="char-xp-label">XP</span>
          <span class="char-xp-val">${v.xp} / ${v.xpNext}</span>
        </div>
        <div class="char-xp-track">
          <div class="char-xp-fill" style="width:${v.xpPct}%"></div>
          <div class="char-xp-glow" style="left:${v.xpPct}%"></div>
        </div>
        <div class="char-xp-sub">${Math.max(0, v.xpNext - v.xp)} XP to next level</div>
      </div>
      <div class="char-hp-row">
        <span class="char-hp-label">HP</span>
        <span class="char-hearts">${v.hearts}</span>
        <span class="char-hp-val">${v.hp}/5</span>
      </div>
      <div class="char-hp-sub">from ${v.streak}-day streak</div>
    </div>`;
}

function battleRecord(v) {
  const learn = getTotalLearningDone();
  const rows = [
    ['DSA Solved',       `${getTotalNeetSolved()} / 150`,                       'var(--chart-1)'],
    ['Fundamentals',     `${learn.done} / ${learn.total}`,                      'var(--chart-2)'],
    ['Projects Shipped', `${getProjectsDone()} / ${DB.projects.length}`,        'var(--chart-3)'],
    ['Books Active',     DB.books.filter(b=>b.read>0&&b.read<b.total).length,   'var(--chart-4)'],
    ['Papers Read',      DB.research.filter(r=>r.status==='done').length,       'var(--chart-5)'],
    ['Activity Logs',    v.logCount,                                            'var(--chart-6)'],
    ['Total XP',         v.xp,                                                  'var(--chart-1)'],
    ['Joined',           v.prof.joinDate || 'unknown',                          'var(--text3)'],
  ];
  return `
    <div class="char-stats-card">
      <div class="char-stats-title">// BATTLE RECORD</div>
      ${rows.map(([k, val, col]) => `
        <div class="char-stat-row">
          <span class="char-stat-key">${k}</span>
          <span class="char-stat-val" style="color:${col}">${escHtml(String(val))}</span>
        </div>`).join('')}
    </div>`;
}

function strengthRadar(statVals, canvasId, valClassPrefix) {
  return `
    <div class="radar-card">
      <div class="radar-card-header">
        <div class="radar-title">// STRENGTH RADAR</div>
      </div>
      <div class="radar-canvas-wrap">
        <canvas id="${canvasId}" width="400" height="400" role="img"
                aria-label="Strength radar: ${statVals.map(s => `${s.label} ${s.val} percent`).join(', ')}"></canvas>
      </div>
      <div class="radar-legend">
        ${statVals.map(s => `
          <div class="radar-legend-item">
            <div class="radar-legend-dot" style="background:${s.color};box-shadow:0 0 6px ${s.color}"></div>
            <span class="radar-legend-label">${s.label}</span>
            <span class="radar-legend-val ${valClassPrefix ? valClassPrefix + s.key : ''}">${s.val}%</span>
          </div>`).join('')}
      </div>
    </div>`;
}

function weightOverride(statVals) {
  return `
    <div class="radar-weights-card">
      <div class="radar-card-header">
        <div class="radar-title">// WEIGHT OVERRIDE</div>
      </div>
      <div class="radar-weights-grid">
        ${statVals.map(s => `
          <div class="radar-weight-row">
            <div class="radar-weight-label"><i class="badge-dot" style="background:${s.color}"></i>${s.label}</div>
            <div class="radar-weight-bar-wrap">
              <input type="range" min="0" max="2" step="0.1"
                value="${s.weight}"
                class="cp-range radar-weight-slider"
                aria-label="${s.label} weight"
                style="--thumb-color:${s.color}"
                oninput="updateProfileWeight('${s.key}',this.value);document.getElementById('pw-val-${s.key}').textContent=parseFloat(this.value).toFixed(1)+'x'">
            </div>
            <span class="radar-weight-val" id="pw-val-${s.key}">${s.weight.toFixed(1)}x</span>
            <span class="radar-auto-val" title="auto-calculated">${s.auto}%</span>
          </div>`).join('')}
      </div>
      <div style="display:flex;gap:8px;margin-top:14px">
        <button class="btn-ghost-sm" style="flex:1" onclick="resetProfileWeights()">[ reset weights ]</button>
      </div>
    </div>`;
}

function renderHomeProfile() {
  const v        = charVitals();
  const statVals = getHomeProfileStats();
  return `
    <div class="section-label" style="margin-top:28px">// CHARACTER SHEET</div>
    <div class="profile-layout home-profile-layout" style="margin-bottom:32px">
      <div class="profile-left">
        ${charCard(v, statVals)}
        ${battleRecord(v)}
      </div>
      <div class="profile-right">
        ${strengthRadar(statVals, 'home-radar', 'home-radar-val-')}
        ${weightOverride(statVals)}
      </div>
    </div>
  `;
}

function renderCalendar() {
  const now = window._calDate || new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const monthName = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }).toUpperCase();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayStr = today();
  const selectedStr = window._calSelected || todayStr;

  const dayNames = ['SU','MO','TU','WE','TH','FR','SA'];
  let days = dayNames.map(d => `<div class="cal-day-name">${d}</div>`).join('');

  for (let i = 0; i < firstDay; i++) {
    days += `<div class="cal-day other-month"></div>`;
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dStr = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const hasLog = DB.logs[dStr] && DB.logs[dStr].length > 0;
    const isToday = dStr === todayStr;
    const isSelected = dStr === selectedStr;
    const cls = ['cal-day', isToday?'today':'', hasLog?'has-log':'', isSelected?'selected':''].filter(Boolean).join(' ');
    days += `<button type="button" class="${cls}" onclick="selectCalDay('${dStr}')"
               aria-pressed="${isSelected}" aria-label="${formatDate(dStr)}${hasLog ? ', has activity' : ''}">${d}</button>`;
  }

  const logsForDay = DB.logs[selectedStr] || [];
  const logItems = logsForDay.map((l, i) => `
    <div class="log-entry">
      <span class="log-tag tag-${l.tag}">#${l.tag}</span>
      <span class="log-text">${escHtml(l.text)}</span>
      <button class="btn-icon-sm" onclick="deleteLog('${selectedStr}',${i})">✕</button>
    </div>`).join('') || `<div class="empty-msg">No logs for this day.</div>`;

  return `
    <div class="calendar-wrap">
      <div class="cal-header">
        <button class="cal-nav" onclick="calNav(-1)">◀</button>
        <div class="cal-title">${monthName}</div>
        <button class="cal-nav" onclick="calNav(1)">▶</button>
      </div>
      <div class="cal-grid">${days}</div>
      <div class="log-panel">
        <div class="log-date-title">${formatDate(selectedStr)}</div>
        <div id="day-logs">${logItems}</div>
      </div>
    </div>`;
}

function renderRecentLogs() {
  const tagColors = {
    dsa: 'var(--neon-purple)', books: 'var(--neon-cyan)', learning: 'var(--neon-green)',
    project: 'var(--neon-yellow)', research: 'var(--neon-pink)', misc: 'var(--text3)'
  };
  const all = [];
  Object.entries(DB.logs).sort((a,b) => b[0].localeCompare(a[0])).slice(0,5).forEach(([date,logs]) => {
    logs.slice().reverse().forEach(l => all.push({ date, ...l }));
  });
  if (!all.length) return `<div class="empty-msg">No activity yet. Use the quick log below!</div>`;
  return all.slice(0,8).map(l => `
    <div class="activity-item">
      <div class="activity-dot" style="background:${tagColors[l.tag]||'var(--text3)'}"></div>
      <div class="activity-text">${escHtml(l.text)}</div>
      <div class="activity-meta">
        <span>${l.date}</span>
        <span style="color:${tagColors[l.tag]||'var(--text3)'}">#${l.tag}</span>
      </div>
    </div>`).join('');
}

function buildHeatmap() {
  const wrap = document.getElementById('heatmap-wrap');
  if (!wrap) return;
  const now = new Date();
  const cells = [];
  for (let i = 363; i >= 0; i--) {
    const d = new Date(now); d.setDate(d.getDate() - i);
    const k = dateStr(d);
    const count = (DB.logs[k] || []).length;
    const level = count === 0 ? 0 : count <= 1 ? 1 : count <= 3 ? 2 : count <= 5 ? 3 : 4;
    cells.push(`<div class="heat-cell heat-${level}" title="${k}: ${count} log(s)"></div>`);
  }
  wrap.innerHTML = `<div class="heatmap-grid">${cells.join('')}</div>`;
}

// ── DSA ──────────────────────────────────────────────────────────────────────

function renderDSA() {
  const total = 150;
  const solved = getTotalNeetSolved();
  const pct = Math.round(solved / total * 100);

  let html = `
    ${renderPageBanner('NEETCODE 150')}
    <div style="display:flex;justify-content:flex-end;margin-bottom:16px">
      <button class="btn-neon" onclick="openAddNeetCat()">[ + CATEGORY ]</button>
    </div>
    <div class="stats-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:20px">
      <div class="stat-card stat-purple"><div class="stat-label">SOLVED</div><div class="stat-value">${solved}</div></div>
      <div class="stat-card stat-pink"><div class="stat-label">REMAINING</div><div class="stat-value">${total - solved}</div></div>
      <div class="stat-card stat-cyan">
        <div class="stat-label">PROGRESS</div>
        <div class="stat-value">${pct}%</div>
        <div class="progress-wrap"><div class="progress-fill" style="width:${pct}%;background:var(--neon-cyan)"></div></div>
      </div>
    </div>
    <div class="neet-grid">`;

  DB.neet.forEach((cat, idx) => {
    const p = cat.total > 0 ? Math.round(cat.solved / cat.total * 100) : 0;
    html += `
      <div class="card neet-card" id="ncat-${cat.id}">
        <div class="neet-card-header">
          <div class="priority-arrows">
            <button class="prio-btn" onclick="moveNeet(${idx},-1)">▲</button>
            <button class="prio-btn" onclick="moveNeet(${idx},1)">▼</button>
          </div>
          <span class="neet-cat-name">${escHtml(cat.cat)}</span>
          <div class="neet-actions">
            <span class="badge"><i class="badge-dot" style="background:${catColor(idx)}"></i>${cat.solved}/${cat.total}</span>
            <button class="btn-icon" onclick="editNeetCat(${idx})">Edit</button>
            <button class="btn-icon danger" onclick="deleteNeetCat(${idx})">Del</button>
          </div>
        </div>
        <div class="progress-wrap" style="margin:8px 0">
          <div class="progress-fill" style="width:${p}%;background:${catColor(idx)};box-shadow:0 0 8px ${catColor(idx)}60"></div>
        </div>
        <div class="neet-controls">
          <button class="counter-btn" onclick="changeSolved('${cat.id}',-1)">−</button>
          <span class="counter-val">${cat.solved} solved</span>
          <button class="counter-btn plus" onclick="changeSolved('${cat.id}',1)">+</button>
          <span class="pct-label">${p}%</span>
        </div>
      </div>`;
  });

  html += `</div>`;
  document.getElementById('tab-dsa').innerHTML = html;
}

// ── BOOKS ────────────────────────────────────────────────────────────────────

function renderBooks() {
  let html = `
    ${renderPageBanner('BOOKS')}
    <div style="display:flex;justify-content:flex-end;margin-bottom:16px">
      <button class="btn-neon" onclick="openAddBook()">[ + BOOK ]</button>
    </div>`;

  if (!DB.books.length) html += `<div class="empty-state">No books yet. Add your first one.</div>`;

  DB.books.forEach((book, bi) => {
    const pct = book.total > 0 ? Math.round(book.read / book.total * 100) : 0;
    const branchHtml = (book.branches || []).map((br, bri) => `
      <div class="sub-item-row">
        <input type="checkbox" class="cp-check" ${br.done?'checked':''} onchange="toggleBookBranch(${bi},${bri},this.checked)">
        <div class="item-content">
          <div class="item-name" style="${br.done?'opacity:.4;text-decoration:line-through':''}">${escHtml(br.name)}</div>
          ${br.pages?`<div class="item-meta">pp. ${escHtml(br.pages)}</div>`:''}
        </div>
        <div class="item-actions">
          <button class="btn-icon" onclick="editBookBranch(${bi},${bri})">Edit</button>
          <button class="btn-icon danger" onclick="deleteBookBranch(${bi},${bri})">Del</button>
        </div>
      </div>`).join('');

    html += `
      <div class="card book-card">
        <div class="book-card-header">
          <div>
            <div class="book-title">${escHtml(book.title)}</div>
            <div class="book-author">${escHtml(book.author)}</div>
          </div>
          <div class="item-actions">
            <button class="btn-icon" onclick="editBook(${bi})">Edit</button>
            <button class="btn-icon danger" onclick="deleteBook(${bi})">Del</button>
          </div>
        </div>
        <div class="book-progress-row">
          <div class="progress-wrap" style="flex:1">
            <div class="progress-fill" style="width:${pct}%;background:var(--neon-cyan);box-shadow:0 0 8px var(--neon-cyan)60"></div>
          </div>
          <span class="mono-sm">${book.read}/${book.total} pg · ${pct}%</span>
        </div>
        <div class="book-pages-row">
          <input type="number" class="cp-input" style="width:90px" min="0" max="${book.total}" value="${book.read}"
            placeholder="Pages" onchange="updateBookPages(${bi},this.value)">
          <span class="item-meta">/ ${book.total} pages</span>
        </div>
        ${book.notes?`<div class="book-notes">${escHtml(book.notes)}</div>`:''}
        ${branchHtml?`<div class="sub-items">${branchHtml}</div>`:''}
        <button class="btn-ghost-sm" onclick="addBookBranch(${bi})">+ add chapter</button>
      </div>`;
  });

  document.getElementById('tab-books').innerHTML = html;
}

// ── LEARNING ─────────────────────────────────────────────────────────────────

function renderLearning() {
  let html = `
    ${renderPageBanner('FUNDAMENTALS')}
    <div style="display:flex;justify-content:flex-end;margin-bottom:16px">
      <button class="btn-neon" onclick="openAddLearnPhase()">[ + PHASE ]</button>
    </div>`;

  DB.learning.forEach((phase, pi) => {
    const done = phase.items.filter(i => i.done).length;
    const pct = phase.items.length ? Math.round(done / phase.items.length * 100) : 0;
    const isOpen = phase.expanded !== false;

    html += `
      <div class="card phase-card">
        <div class="phase-header" onclick="togglePhase(${pi})" role="button" tabindex="0"
             aria-expanded="${isOpen ? 'true' : 'false'}"
             onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();togglePhase(${pi})}">
          <span class="phase-toggle">${isOpen?'▼':'▶'}</span>
          <span class="phase-title">${escHtml(phase.phase)}</span>
          <div class="phase-meta">
            <span class="badge">${done}/${phase.items.length}</span>
            <button class="btn-icon" onclick="event.stopPropagation();editPhase(${pi})">Edit</button>
            <button class="btn-icon danger" onclick="event.stopPropagation();deletePhase(${pi})">Del</button>
          </div>
        </div>
        <div class="progress-wrap" style="margin:8px 0 4px">
          <div class="progress-fill" style="width:${pct}%;background:var(--neon-green);box-shadow:0 0 8px var(--neon-green)60"></div>
        </div>
        <div class="phase-items" style="${isOpen?'':'display:none'}">
          ${phase.items.map((item, ii) => renderLearnItem(pi, ii, item)).join('')}
          <button class="btn-ghost-sm" style="margin-top:8px" onclick="openAddLearnItem(${pi})">+ add topic</button>
        </div>
      </div>`;
  });

  document.getElementById('tab-learning').innerHTML = html;
}

function renderLearnItem(pi, ii, item) {
  const notes = item.miniTasks || [];

  const notesHtml = notes.map((n, ni) => `
    <div class="learn-note-row ${n.done ? 'learn-note-done' : ''}">
      <input type="checkbox" class="cp-check" ${n.done ? 'checked' : ''}
        onchange="toggleMiniTask(${pi},${ii},${ni},this.checked)">
      <span class="learn-note-text">${escHtml(n.text)}</span>
      <button class="btn-icon-sm" onclick="deleteMiniTask(${pi},${ii},${ni})">✕</button>
    </div>`).join('');

  return `
    <div class="item-row">
      <div class="priority-arrows">
        <button class="prio-btn" onclick="moveLearnItem(${pi},${ii},-1)">▲</button>
        <button class="prio-btn" onclick="moveLearnItem(${pi},${ii},1)">▼</button>
      </div>
      <input type="checkbox" class="cp-check" ${item.done ? 'checked' : ''}
        onchange="toggleLearnItem(${pi},${ii},this.checked)">
      <div class="item-content">
        <div class="item-name" style="${item.done ? 'opacity:.45;text-decoration:line-through' : ''}">${escHtml(item.name)}</div>
        ${notesHtml ? `<div class="learn-notes-list">${notesHtml}</div>` : ''}
        <div class="learn-note-input-row">
          <input
            class="learn-note-input"
            placeholder="e.g. 50 min youtube OS from Odin Project…"
            onkeydown="if(event.key==='Enter'&&this.value.trim()){addMiniTaskInline(${pi},${ii},this);}"
          >
          <button class="learn-note-add-btn" onclick="
            const inp=this.previousElementSibling;
            if(inp.value.trim()) addMiniTaskInline(${pi},${ii},inp);
          ">+</button>
        </div>
      </div>
      <div class="item-actions">
        <button class="btn-icon" onclick="editLearnItem(${pi},${ii})">Edit</button>
        <button class="btn-icon danger" onclick="deleteLearnItem(${pi},${ii})">Del</button>
      </div>
    </div>`;
}

// ── PROJECTS ─────────────────────────────────────────────────────────────────

window._projDetailId  = null;
window._projViewMode  = 'board';

// `col` is composed into inline styles, so it has to be a value rather than a
// var() — but it still resolves from the token set, not a literal. Stage and
// priority are states, so they take the semantic colours; area is a category,
// so it takes the categorical ones.
const STAGE_CFG = {
  idea:    { label: '💡 IDEA',        cls: 'badge-purple', token: '--chart-1' },
  wip:     { label: '⚡ IN PROGRESS', cls: 'badge-amber',  token: '--warn'    },
  review:  { label: '👁 REVIEW',      cls: 'badge-blue',   token: '--info'    },
  done:    { label: '✅ DONE',         cls: 'badge-green',  token: '--accent'  },
  paused:  { label: '⏸ PAUSED',       cls: 'badge-gray',   token: '--muted'   },
};

const TODO_PRIO_CFG = {
  high: { label: '!!', token: '--danger' },
  mid:  { label: '!',  token: '--warn'   },
  low:  { label: '·',  token: '--muted'  },
};

const AREA_CFG = {
  Projects:  { icon: '🚀', token: '--chart-1' },
  Areas:     { icon: '🗺', token: '--chart-2' },
  Resources: { icon: '📦', token: '--chart-4' },
  Archive:   { icon: '🗄', token: '--muted'   },
};

// Categories are decorative rotation, not meaning — derive the hue from the
// row's position so the set stays inside the palette instead of being frozen
// at whatever literal was current when the row was created.
function catColor(i) { return cssVar('--chart-' + ((i % 6) + 1)); }

function renderProjects() {
  if (window._projDetailId) {
    const idx = DB.projects.findIndex(p => p.id === window._projDetailId);
    if (idx !== -1) { renderProjectDetail(idx); return; }
    window._projDetailId = null;
  }
  renderProjectBoard();
}

function renderProjectBoard() {
  const mode = window._projViewMode || 'board';
  const totalTodos  = DB.projects.reduce((n,p) => n+(p.todos||[]).length, 0);
  const doneTodos   = DB.projects.reduce((n,p) => n+(p.todos||[]).filter(t=>t.done).length, 0);
  const activeProj  = DB.projects.filter(p => p.stage !== 'done' && p.stage !== 'paused').length;

  let html = `
    ${renderPageBanner('PROJECTS')}
    <div style="display:flex;gap:8px;align-items:center;justify-content:flex-end;margin-bottom:16px">
      <button class="btn-view-toggle ${mode==='board'?'active':''}" onclick="setProjView('board')" title="Board view">⊞</button>
      <button class="btn-view-toggle ${mode==='list'?'active':''}"  onclick="setProjView('list')"  title="List view">☰</button>
      <button class="btn-neon" onclick="openAddProject()">[ + PROJECT ]</button>
    </div>
    <div class="proj-summary-bar">
      <div class="psb-item"><span class="psb-val">${DB.projects.length}</span><span class="psb-key">total</span></div>
      <div class="psb-item"><span class="psb-val" style="color:var(--neon-yellow)">${activeProj}</span><span class="psb-key">active</span></div>
      <div class="psb-item"><span class="psb-val" style="color:var(--neon-green)">${getProjectsDone()}</span><span class="psb-key">shipped</span></div>
      <div class="psb-item"><span class="psb-val" style="color:var(--neon-cyan)">${doneTodos}/${totalTodos}</span><span class="psb-key">tasks done</span></div>
    </div>`;

  if (mode === 'board') {
    html += renderBoardColumns();
  } else {
    html += renderProjectList();
  }

  document.getElementById('tab-projects').innerHTML = html;
}

function renderBoardColumns() {
  const cols = ['idea','wip','review','done','paused'];
  let html = `<div class="kanban-board">`;
  cols.forEach(stage => {
    const cfg = STAGE_CFG[stage];
    const projects = DB.projects.filter(p => p.stage === stage);
    html += `
      <div class="kanban-col">
        <div class="kanban-col-header" style="border-top-color:${cssVar(cfg.token)}">
          <span class="kanban-col-label">${cfg.label}</span>
          <span class="kanban-count">${projects.length}</span>
        </div>
        <div class="kanban-cards">`;

    projects.forEach(p => {
      const idx = DB.projects.indexOf(p);
      const doneTodos = (p.todos||[]).filter(t=>t.done).length;
      const totalTodos = (p.todos||[]).length;
      const pct = totalTodos ? Math.round(doneTodos/totalTodos*100) : 0;
      const areaCfg = AREA_CFG[p.area] || AREA_CFG['Projects'];
      html += `
        <div class="kanban-card" onclick="openProjectDetail('${p.id}')" role="button" tabindex="0"
             onkeydown="if(event.key==='Enter'){event.preventDefault();openProjectDetail('${p.id}')}">
          <div class="kc-top">
            <span class="kc-area"><i class="badge-dot" style="background:${cssVar(areaCfg.token)}"></i>${areaCfg.icon} ${escHtml(p.area)}</span>
            <div class="item-actions" onclick="event.stopPropagation()">
              <button class="btn-icon danger" onclick="deleteProject(${idx})">✕</button>
            </div>
          </div>
          <div class="kc-title">${escHtml(p.name)}</div>
          <div class="kc-desc">${escHtml(p.desc)}</div>
          <div class="kc-tags">${(p.tags||[]).map(t=>`<span class="proj-tag">${escHtml(t)}</span>`).join('')}</div>
          ${totalTodos ? `
          <div class="kc-footer">
            <div class="kc-progress-wrap">
              <div class="kc-progress-fill" style="width:${pct}%;background:${cssVar(cfg.token)}"></div>
            </div>
            <span class="kc-pct">${doneTodos}/${totalTodos}</span>
          </div>` : ''}
          <div class="kc-lang"><span class="badge badge-gray mono-xs">${escHtml(p.lang)}</span></div>
        </div>`;
    });

    html += `
          <button class="kanban-add-btn" onclick="openAddProjectInStage('${stage}')">+ new</button>
        </div>
      </div>`;
  });
  html += `</div>`;
  return html;
}

function renderProjectList() {
  let html = `<div class="proj-list">`;
  ['high','mid','low'].forEach(prio => {
    const list = DB.projects.filter(p => p.priority === prio);
    if (!list.length) return;
    html += `<div class="section-label" style="margin:14px 0 8px">// ${prio.toUpperCase()} PRIORITY</div>`;
    list.forEach(p => {
      const idx = DB.projects.indexOf(p);
      const cfg = STAGE_CFG[p.stage];
      const doneTodos = (p.todos||[]).filter(t=>t.done).length;
      const totalTodos = (p.todos||[]).length;
      const pct = totalTodos ? Math.round(doneTodos/totalTodos*100) : 0;
      html += `
        <div class="proj-list-row card" onclick="openProjectDetail('${p.id}')" style="cursor:pointer" role="button" tabindex="0"
           onkeydown="if(event.key==='Enter'){event.preventDefault();openProjectDetail('${p.id}')}">
          <div style="display:flex;align-items:center;gap:10px">
            <div class="priority-arrows" onclick="event.stopPropagation()">
              <button class="prio-btn" onclick="moveProject(${idx},-1)">▲</button>
              <button class="prio-btn" onclick="moveProject(${idx},1)">▼</button>
            </div>
            <div style="flex:1">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                <span class="proj-list-name">${escHtml(p.name)}</span>
                <span class="badge ${cfg.cls}">${cfg.label}</span>
                <span class="badge badge-gray mono-xs">${escHtml(p.lang)}</span>
                ${(p.tags||[]).map(t=>`<span class="proj-tag">${escHtml(t)}</span>`).join('')}
              </div>
              <div class="item-meta" style="margin-top:3px">${escHtml(p.desc)}</div>
            </div>
            <div style="text-align:right;min-width:80px">
              ${totalTodos?`<div class="item-meta">${doneTodos}/${totalTodos} tasks · ${pct}%</div>`:''}
            </div>
            <div class="item-actions" onclick="event.stopPropagation()">
              <button class="btn-icon danger" onclick="deleteProject(${idx})">Del</button>
            </div>
          </div>
          ${totalTodos ? `<div class="progress-wrap" style="margin-top:8px"><div class="progress-fill" style="width:${pct}%;background:${cssVar(cfg.token)}"></div></div>` : ''}
        </div>`;
    });
  });
  html += `</div>`;
  return html;
}

function renderProjectDetail(idx) {
  const p = DB.projects[idx];
  if (!p) return;
  const cfg = STAGE_CFG[p.stage];
  const areaCfg = AREA_CFG[p.area] || AREA_CFG['Projects'];
  const doneTodos = (p.todos||[]).filter(t=>t.done).length;
  const totalTodos = (p.todos||[]).length;
  const pct = totalTodos ? Math.round(doneTodos/totalTodos*100) : 0;

  const highTodos = (p.todos||[]).filter(t=>t.priority==='high');
  const midTodos  = (p.todos||[]).filter(t=>t.priority==='mid');
  const lowTodos  = (p.todos||[]).filter(t=>t.priority!=='high'&&t.priority!=='mid');

  function renderTodoGroup(list, label) {
    if (!list.length) return '';
    return `
      <div class="todo-group">
        <div class="todo-group-label">${label}</div>
        ${list.map(t => renderTodoItem(idx, p.todos.indexOf(t), t)).join('')}
      </div>`;
  }

  const notesHtml = renderSimpleMarkdown(p.notes || '');

  const imagesHtml = (p.images||[]).length ? `
    <div class="detail-section">
      <div class="detail-section-label">📸 IMAGES</div>
      <div class="proj-images-grid">
        ${(p.images||[]).map((img, ii) => `
          <div class="proj-img-wrap">
            <img src="${img.data}" alt="${escHtml(img.name)}" class="proj-img" role="button" tabindex="0"
                 onclick="previewImage(${idx},${ii})"
                 onkeydown="if(event.key==='Enter'){previewImage(${idx},${ii})}">
            <button class="proj-img-del" onclick="deleteProjectImage(${idx},${ii})">✕</button>
            <div class="proj-img-name">${escHtml(img.name)}</div>
          </div>`).join('')}
      </div>
    </div>` : '';

  document.getElementById('tab-projects').innerHTML = `
    <div class="detail-topbar">
      <button class="btn-back" onclick="closeProjectDetail()">← Back to Board</button>
      <div style="display:flex;gap:8px;align-items:center">
        <button class="btn-icon" onclick="editProject(${idx})">Edit Meta</button>
        <button class="btn-icon danger" onclick="deleteProject(${idx})">Delete</button>
      </div>
    </div>

    <div class="detail-layout">
      <div class="detail-main">
        <div class="detail-hero">
          <div class="detail-area" style="color:${cssVar(areaCfg.token)}">${areaCfg.icon} ${escHtml(p.area)}</div>
          <h1 class="detail-title">${escHtml(p.name)}</h1>
          ${p.goal ? `<div class="detail-goal">🎯 ${escHtml(p.goal)}</div>` : ''}
          <div class="detail-badges">
            <span class="badge ${cfg.cls}">${cfg.label}</span>
            <span class="badge badge-gray mono-xs">${escHtml(p.lang)}</span>
            ${(p.tags||[]).map(t=>`<span class="proj-tag">${escHtml(t)}</span>`).join('')}
          </div>
        </div>

        ${totalTodos ? `
        <div class="detail-section">
          <div class="detail-progress-row">
            <span class="detail-section-label">📋 TASKS — ${doneTodos}/${totalTodos} · ${pct}%</span>
          </div>
          <div class="progress-wrap" style="height:8px;margin-bottom:16px">
            <div class="progress-fill" style="width:${pct}%;background:${cssVar(cfg.token)};box-shadow:0 0 10px ${cssVar(cfg.token)}80"></div>
          </div>
        </div>` : ''}

        <div class="detail-section">
          <div class="detail-section-header">
            <div class="detail-section-label">📋 TASKS</div>
            <button class="btn-ghost-sm" onclick="openAddProjectTodo(${idx})">+ add task</button>
          </div>
          <div class="todo-container">
            ${renderTodoGroup(highTodos,'🔴 High priority')}
            ${renderTodoGroup(midTodos,'🟡 Medium priority')}
            ${renderTodoGroup(lowTodos,'⚪ Low priority')}
            ${!totalTodos ? `<div class="empty-msg">No tasks yet. Add your first one.</div>` : ''}
          </div>
        </div>

        <div class="detail-section">
          <div class="detail-section-header">
            <div class="detail-section-label">📝 NOTES</div>
            <button class="btn-ghost-sm" onclick="editProjectNotes(${idx})">Edit notes</button>
          </div>
          <div class="notes-content ${!p.notes?'notes-empty':''}">
            ${p.notes ? notesHtml : '<span class="empty-msg">No notes yet.</span>'}
          </div>
        </div>

        ${imagesHtml}
        <div class="detail-section">
          <button class="btn-ghost-sm" onclick="openAddProjectImage(${idx})">📎 attach image</button>
        </div>
      </div>

      <div class="detail-sidebar">
        <div class="meta-card">
          <div class="meta-row">
            <span class="meta-key">STATUS</span>
            <select class="cp-select-inline" onchange="quickSetStage(${idx},this.value)">
              ${Object.entries(STAGE_CFG).map(([s,c])=>`<option value="${s}" ${p.stage===s?'selected':''}>${c.label}</option>`).join('')}
            </select>
          </div>
          <div class="meta-row">
            <span class="meta-key">PRIORITY</span>
            <select class="cp-select-inline" onchange="quickSetPriority(${idx},this.value)">
              ${['high','mid','low'].map(s=>`<option value="${s}" ${p.priority===s?'selected':''}>${s.toUpperCase()}</option>`).join('')}
            </select>
          </div>
          <div class="meta-row">
            <span class="meta-key">AREA</span>
            <select class="cp-select-inline" onchange="quickSetArea(${idx},this.value)">
              ${Object.keys(AREA_CFG).map(a=>`<option value="${a}" ${p.area===a?'selected':''}>${AREA_CFG[a].icon} ${a}</option>`).join('')}
            </select>
          </div>
          ${p.dueDate ? `<div class="meta-row"><span class="meta-key">DUE</span><span class="meta-val">${p.dueDate}</span></div>` : ''}
          ${p.repo ? `<div class="meta-row"><span class="meta-key">REPO</span><a href="${safeUrl(p.repo)}" target="_blank" rel="noopener noreferrer" class="resource-link" style="font-size:12px">↗ open</a></div>` : ''}
          <div class="meta-row" style="align-items:flex-start">
            <span class="meta-key">TAGS</span>
            <div class="tag-editor">
              ${(p.tags||[]).map((t,ti)=>`<button type="button" class="proj-tag" onclick="removeProjectTag(${idx},${ti})"
                       aria-label="Remove tag ${escHtml(t)}">${escHtml(t)} ✕</button>`).join('')}
              <button class="btn-ghost-xs" onclick="addProjectTag(${idx})">+ tag</button>
            </div>
          </div>
        </div>

        <div class="meta-card">
          <div class="meta-card-title">🔗 LINKS</div>
          ${(p.links||[]).map((lk, li) => `
            <div class="link-row" style="margin-bottom:4px">
              <a href="${safeUrl(lk.url)}" target="_blank" rel="noopener noreferrer" class="resource-link">↗ ${escHtml(lk.label||lk.url)}</a>
              <button class="btn-icon-sm" onclick="deleteProjectLink(${idx},${li})">✕</button>
            </div>`).join('')}
          <button class="btn-ghost-sm" style="margin-top:6px;width:100%" onclick="addProjectLink(${idx})">+ add link</button>
        </div>

        ${(p.images||[]).length ? `
        <div class="meta-card">
          <div class="meta-card-title">📸 IMAGES (${p.images.length})</div>
          <div class="sidebar-images">
            ${p.images.map((img, ii) => `
              <div class="sidebar-img-wrap">
                <img src="${img.data}" alt="${escHtml(img.name)}" class="sidebar-img" role="button" tabindex="0"
                 onclick="previewImage(${idx},${ii})"
                 onkeydown="if(event.key==='Enter'){previewImage(${idx},${ii})}">
              </div>`).join('')}
          </div>
        </div>` : ''}
      </div>
    </div>`;
}

function renderTodoItem(projIdx, todoIdx, t) {
  const prioCfg = TODO_PRIO_CFG[t.priority] || TODO_PRIO_CFG['mid'];
  const subtasksHtml = (t.subtasks||[]).map((st, si) => `
    <div class="subtask-row">
      <input type="checkbox" class="cp-check" ${st.done?'checked':''}
        onchange="toggleSubtask(${projIdx},${todoIdx},${si},this.checked)">
      <span class="subtask-text" style="${st.done?'opacity:.4;text-decoration:line-through':''}">${escHtml(st.text)}</span>
      <button class="btn-icon-sm" onclick="deleteSubtask(${projIdx},${todoIdx},${si})">✕</button>
    </div>`).join('');

  const doneSubtasks = (t.subtasks||[]).filter(s=>s.done).length;

  return `
    <div class="todo-item-rich ${t.done?'todo-done':''}">
      <div class="todo-main-row">
        <input type="checkbox" class="cp-check" ${t.done?'checked':''}
          onchange="toggleProjectTodo(${projIdx},${todoIdx},this.checked)">
        <span class="todo-prio-dot" style="color:${cssVar(prioCfg.token)}" title="${t.priority}">${prioCfg.label}</span>
        <span class="todo-text-rich">${escHtml(t.text)}</span>
        ${t.dueDate ? `<span class="todo-due">${t.dueDate}</span>` : ''}
        <div class="item-actions">
          ${t.subtasks?.length ? `<span class="mono-xs" style="color:var(--text3)">${doneSubtasks}/${t.subtasks.length}</span>` : ''}
          <button class="btn-icon" onclick="editProjectTodo(${projIdx},${todoIdx})">Edit</button>
          <button class="btn-ghost-xs" onclick="addSubtask(${projIdx},${todoIdx})">+ sub</button>
          <button class="btn-icon danger" onclick="deleteProjectTodo(${projIdx},${todoIdx})">✕</button>
        </div>
      </div>
      ${subtasksHtml ? `<div class="subtask-list">${subtasksHtml}</div>` : ''}
    </div>`;
}

function renderSimpleMarkdown(text) {
  if (!text) return '';
  return text
    .split('\n')
    .map(line => {
      if (line.startsWith('## ')) return `<h3 class="md-h2">${escHtml(line.slice(3))}</h3>`;
      if (line.startsWith('# '))  return `<h2 class="md-h1">${escHtml(line.slice(2))}</h2>`;
      if (line.startsWith('- '))  return `<div class="md-li">• ${escHtml(line.slice(2))}</div>`;
      if (line.trim() === '')     return `<div class="md-spacer"></div>`;
      return `<p class="md-p">${escHtml(line)}</p>`;
    })
    .join('');
}

// ── SKILLS ───────────────────────────────────────────────────────────────────

function renderSkills() {
  function skillSection(list, key) {
    // Address rows by id, never by their position in this sorted copy — the
    // handlers operate on DB.skills[key], which is in a different order.
    return list.slice().sort((a,b) => a.priority - b.priority).map((s, i, all) => `
      <div class="card skill-card">
        <div class="skill-header">
          <div class="priority-arrows">
            <button class="prio-btn" onclick="moveSkill('${key}','${s.id}',-1)"
                    ${i === 0 ? 'disabled' : ''} aria-label="Move ${escHtml(s.name)} up">▲</button>
            <button class="prio-btn" onclick="moveSkill('${key}','${s.id}',1)"
                    ${i === all.length - 1 ? 'disabled' : ''} aria-label="Move ${escHtml(s.name)} down">▼</button>
          </div>
          <div class="skill-info">
            <span class="skill-name">${escHtml(s.name)}</span>
            <div class="item-actions">
              <span class="badge badge-purple skill-pct" id="skill-pct-${key}-${s.id}">${s.level}%</span>
              <button class="btn-icon" onclick="editSkill('${key}','${s.id}')">Edit</button>
              <button class="btn-icon danger" onclick="deleteSkill('${key}','${s.id}')">Del</button>
            </div>
          </div>
        </div>
        <div class="progress-wrap" style="margin:8px 0">
          <div class="progress-fill" style="width:${s.level}%;background:var(--neon-purple);box-shadow:0 0 8px var(--neon-purple)60"></div>
        </div>
        <input type="range" min="0" max="100" value="${s.level}" class="cp-range"
          aria-label="${escHtml(s.name)} level"
          oninput="updateSkillLevel('${key}','${s.id}',this.value)">
        ${s.note?`<div class="item-meta" style="margin-top:6px">${escHtml(s.note)}</div>`:''}
      </div>`).join('');
  }

  document.getElementById('tab-skills').innerHTML = `
    ${renderPageBanner('SKILLS')}
    <div class="skills-grid">
      <div>
        <div class="section-label">// JOB / CAREER</div>
        ${skillSection(DB.skills.job, 'job')}
        <button class="btn-neon" style="margin-top:8px" onclick="openAddSkill('job')">[ + SKILL ]</button>
      </div>
      <div>
        <div class="section-label">// PERSONAL GROWTH</div>
        ${skillSection(DB.skills.personal, 'personal')}
        <button class="btn-neon" style="margin-top:8px" onclick="openAddSkill('personal')">[ + SKILL ]</button>
      </div>
    </div>`;
}

// ── RESEARCH ─────────────────────────────────────────────────────────────────

function renderResearch() {
  const statusColors = { reading:'badge-amber', to_read:'badge-blue', done:'badge-green', paused:'badge-gray' };
  const statusLabel  = { reading:'READING', to_read:'TO READ', done:'DONE', paused:'PAUSED' };

  let html = `
    ${renderPageBanner('RESEARCH')}
    <div style="display:flex;justify-content:flex-end;margin-bottom:16px">
      <button class="btn-neon" onclick="openAddResearch()">[ + PAPER ]</button>
    </div>`;

  DB.research.forEach((r, ri) => {
    const branchHtml = (r.branches || []).map((br, bri) => `
      <div class="sub-item-row">
        <input type="checkbox" class="cp-check" ${br.done?'checked':''} onchange="toggleResearchBranch(${ri},${bri},this.checked)">
        <div class="item-content">
          <div class="item-name" style="${br.done?'opacity:.4;text-decoration:line-through':''}">${escHtml(br.name)}</div>
        </div>
        <div class="item-actions">
          <button class="btn-icon" onclick="editResearchBranch(${ri},${bri})">Edit</button>
          <button class="btn-icon danger" onclick="deleteResearchBranch(${ri},${bri})">Del</button>
        </div>
      </div>`).join('');

    html += `
      <div class="card">
        <div class="research-header">
          <div class="priority-arrows">
            <button class="prio-btn" onclick="moveResearch(${ri},-1)">▲</button>
            <button class="prio-btn" onclick="moveResearch(${ri},1)">▼</button>
          </div>
          <div class="research-info">
            <div class="research-title">${escHtml(r.title)}</div>
            <div class="item-meta">${escHtml(r.authors)}</div>
            ${r.url?`<a href="${safeUrl(r.url)}" target="_blank" rel="noopener noreferrer" class="resource-link">→ open paper</a>`:''}
          </div>
          <div class="item-actions">
            <span class="badge ${statusColors[r.status]}">${statusLabel[r.status]}</span>
            <button class="btn-icon" onclick="editResearch(${ri})">Edit</button>
            <button class="btn-icon danger" onclick="deleteResearch(${ri})">Del</button>
          </div>
        </div>
        ${r.notes?`<div class="research-notes">${escHtml(r.notes)}</div>`:''}
        ${branchHtml?`<div class="sub-items">${branchHtml}</div>`:''}
        <button class="btn-ghost-sm" onclick="addResearchBranch(${ri})">+ add note</button>
      </div>`;
  });

  document.getElementById('tab-research').innerHTML = html;
}

// ── LATER ────────────────────────────────────────────────────────────────────

function renderLater() {
  let html = `
    ${renderPageBanner('LEARN LATER')}`;

  html += `<div style="display:flex;justify-content:flex-end;margin-bottom:16px">
    <button class="btn-neon" onclick="openAddLater()">[ + ADD ]</button>
  </div>`;

  DB.later.forEach((item, i) => {
    html += `
      <div class="card later-card">
        <div class="later-row">
          <div class="priority-arrows">
            <button class="prio-btn" onclick="moveLater(${i},-1)">▲</button>
            <button class="prio-btn" onclick="moveLater(${i},1)">▼</button>
          </div>
          <input type="checkbox" class="cp-check" ${item.done?'checked':''} onchange="toggleLater(${i},this.checked)">
          <div class="item-content">
            <div class="item-name" style="${item.done?'opacity:.4;text-decoration:line-through':''}">${escHtml(item.name)}</div>
            <div class="item-meta">${escHtml(item.why)}</div>
          </div>
          <div class="item-actions">
            <button class="btn-icon" onclick="editLater(${i})">Edit</button>
            <button class="btn-icon danger" onclick="deleteLater(${i})">Del</button>
          </div>
        </div>
      </div>`;
  });

  document.getElementById('tab-later').innerHTML = html;
}

// ── JOURNAL ──────────────────────────────────────────────────────────────────

function renderJournal() {
  const entries = DB.journal || [];
  const searchVal = window._journalSearch || '';
  const filtered = searchVal
    ? entries.filter(e => (e.body+e.title+e.mood).toLowerCase().includes(searchVal.toLowerCase()))
    : entries;

  const entriesHtml = filtered.length ? filtered.map((e, rawIdx) => {
    const idx = entries.indexOf(e);
    const preview = e.body.slice(0, 160) + (e.body.length > 160 ? '…' : '');
    const isLong = e.body.length > 160;
    return `
      <div class="journal-entry-card">
        <div class="journal-entry-top">
          <div class="journal-entry-meta">
            <span class="journal-mood">${escHtml(e.mood || '🎯 Focused')}</span>
            <span class="journal-date">${formatDate(e.date)}</span>
          </div>
          <div class="journal-actions">
            <button class="btn-icon" onclick="editJournalEntry(${idx})">Edit</button>
            <button class="btn-icon danger" onclick="deleteJournalEntry(${idx})">Del</button>
          </div>
        </div>
        ${e.title ? `<div class="journal-title">${escHtml(e.title)}</div>` : ''}
        <div class="journal-preview" id="journal-preview-${idx}">${escHtml(preview)}</div>
        ${isLong ? `<div class="journal-body" id="journal-body-${idx}" style="display:none">${escHtml(e.body)}</div>
        <button class="journal-expand-btn" id="journal-expand-${idx}" onclick="toggleJournalExpand(${idx})">▼ read more</button>` : ''}
      </div>`;
  }).join('') : `<div class="empty-state">No entries yet${searchVal ? ' matching your search' : ''}. Hit the button above to start writing.</div>`;

  document.getElementById('tab-journal').innerHTML = `
    ${renderPageBanner('JOURNAL')}
    <div style="display:flex;gap:8px;margin-bottom:18px;align-items:center;justify-content:space-between">
      <input
        class="cp-input"
        style="margin:0;max-width:320px"
        placeholder="Search entries…"
        value="${escHtml(searchVal)}"
        oninput="window._journalSearch=this.value;renderJournal()"
      >
      <div style="display:flex;align-items:center;gap:10px">
        ${entries.length ? `<span style="font-family:var(--font-mono);font-size:12px;color:var(--text3)">${filtered.length}/${entries.length} entries</span>` : ''}
        <button class="btn-neon" onclick="openAddJournalEntry()">[ + NEW ENTRY ]</button>
      </div>
    </div>
    <div class="journal-list">${entriesHtml}</div>
  `;
}

// ── SETTINGS ─────────────────────────────────────────────────────────────────

function renderSettings() {
  const s = DB.settings || {};
  const labels = s.labels || {};
  const navKeys = ['dsa','books','learning','projects','skills','research','later','journal'];
  const navDefaults = { dsa:'DSA / Neetcode', books:'Books', learning:'Fundamentals', projects:'Projects', skills:'Skills', research:'Research', later:'Learn Later', journal:'Journal' };

  document.getElementById('tab-settings').innerHTML = `
    ${renderPageBanner('SETTINGS')}

    <div class="settings-grid">
      <div class="settings-card">
        <div class="settings-card-title">🎨 APPEARANCE</div>
        <div class="settings-row">
          <div>
            <div class="settings-label">Theme</div>
            <div class="settings-hint">System follows your device.</div>
          </div>
          <div class="theme-seg">
            ${['system','light','dark'].map(t => `
              <button class="theme-seg-btn ${currentTheme() === t ? 'is-on' : ''}"
                      onclick="setTheme('${t}')">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}
          </div>
        </div>
        <div class="settings-row" style="align-items:flex-start;flex-direction:column;gap:10px">
          <div>
            <div class="settings-label">Palette</div>
            <div class="settings-hint">Each works in light and dark.</div>
          </div>
          <div class="pal-grid">
            ${PALETTES_UI.map(p => `
              <button class="pal-btn ${currentPalette() === p.id ? 'is-on' : ''}" onclick="setPalette('${p.id}')">
                <span class="pal-swatch" style="background:linear-gradient(135deg,${p.from} 0%,${p.mid} 55%,${p.to} 100%)">
                  <span class="pal-dot" style="background:${p.accent}"></span>
                </span>
                <span class="pal-label">${escHtml(p.name)}${currentPalette() === p.id ? ' ✓' : ''}</span>
              </button>`).join('')}
          </div>
        </div>
      </div>

      <div class="settings-card">
        <div class="settings-card-title">👤 PROFILE</div>
        <div class="settings-row">
          <div>
            <div class="settings-label">Display name</div>
          </div>
          <input id="set-name" class="settings-input" value="${escHtml(s.profileName || DB.profile?.name || 'Dev')}" placeholder="Your name">
        </div>
        <div class="settings-row">
          <div>
            <div class="settings-label">Avatar URL</div>
            <div class="settings-sub">Link to a profile image</div>
          </div>
          <input id="set-avatar-url" class="settings-input" value="${escHtml(DB.profile?.avatarUrl || '')}" placeholder="https://…">
        </div>
      </div>

      <div class="settings-card">
        <div class="settings-card-title">🎨 APPEARANCE</div>
        <div class="settings-row">
          <div><div class="settings-label">Neon border animations</div></div>
          <label class="toggle-switch">
            <input type="checkbox" id="set-neon-borders" ${(s.neonBorders ?? true) ? 'checked' : ''}>
            <span class="toggle-slider"></span>
          </label>
        </div>
        <div class="settings-row">
          <div><div class="settings-label">UI animations</div></div>
          <label class="toggle-switch">
            <input type="checkbox" id="set-animations" ${(s.animations ?? true) ? 'checked' : ''}>
            <span class="toggle-slider"></span>
          </label>
        </div>
        <div class="settings-row">
          <div><div class="settings-label">Sound effects</div></div>
          <label class="toggle-switch">
            <input type="checkbox" id="set-sfx" ${s.sfx ? 'checked' : ''}>
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>

      <div class="settings-card" style="grid-column:1/-1">
        <div class="settings-card-title">✏️ RENAME SECTIONS</div>
        <div class="settings-label-rename-grid">
          ${navKeys.map(key => `
            <div class="settings-rename-row">
              <span class="settings-rename-key">${navDefaults[key]}</span>
              <input id="set-label-${key}" class="settings-input" value="${escHtml(labels[key] || navDefaults[key])}" placeholder="${navDefaults[key]}">
            </div>`).join('')}
        </div>
      </div>

      <div class="settings-card">
        <div class="settings-card-title" style="color:var(--neon-pink)">⚠️ DATA</div>
        <div class="settings-row">
          <div>
            <div class="settings-label">Backup</div>
            <div class="settings-hint">Stored in this browser only — clearing site data erases it.</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">
            <button class="btn-neon" style="font-size:12px;white-space:nowrap" onclick="exportData()">[ ↓ EXPORT ]</button>
            <button class="btn-neon" style="font-size:12px;white-space:nowrap" onclick="openImportData()">[ ↑ IMPORT ]</button>
          </div>
        </div>
        <div class="settings-row">
          <div>
            <div class="settings-label">Storage used</div>
            <div class="settings-hint">${storageUsedLabel()}</div>
          </div>
        </div>
        <div class="settings-row">
          <div><div class="settings-label" style="color:var(--neon-pink)">Reset all data</div></div>
          <button class="btn-neon" style="font-size:12px;border-color:var(--neon-pink);color:var(--neon-pink);white-space:nowrap"
            onclick="resetAllData()">
            [ RESET ]
          </button>
        </div>
      </div>
    </div>

    <div style="display:flex;justify-content:center;margin-top:28px">
      <button id="settings-save-btn" class="settings-save-btn" onclick="saveSettings()">[ SAVE SETTINGS ]</button>
    </div>
  `;
}

// ── PROFILE (RPG CHARACTER SHEET) ─────────────────────────────────────────────

function renderProfile() {
  const v        = charVitals();
  const statVals = getHomeProfileStats();

  document.getElementById('tab-profile').innerHTML = `
    ${renderPageBanner('CHARACTER SHEET')}

    <div class="card" style="margin-bottom:20px">
      <div class="section-label">// RUNES</div>
      ${renderRunes()}
    </div>
    <div style="display:flex;justify-content:flex-end;margin-bottom:16px">
      <button class="btn-neon" onclick="switchTab('home')">← Back to Home</button>
    </div>

    <div class="profile-layout">
      <div class="profile-left">
        ${charCard(v, statVals)}
        ${battleRecord(v)}
      </div>
      <div class="profile-right">
        ${strengthRadar(statVals, 'profile-radar')}
        ${weightOverride(statVals)}
      </div>
    </div>
  `;

  requestAnimationFrame(() => drawRadar(statVals, 'profile-radar'));
}

function drawRadar(statVals, canvasId) {
  const canvas = document.getElementById(canvasId || 'profile-radar');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const cx = W / 2, cy = H / 2;
  const R = Math.min(W, H) * 0.38;
  const N = statVals.length;
  ctx.clearRect(0, 0, W, H);

  function angleOf(i) { return (Math.PI * 2 * i / N) - Math.PI / 2; }
  function point(i, r) {
    const a = angleOf(i);
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  }

  const RINGS = 5;
  for (let r = 1; r <= RINGS; r++) {
    const rr = R * r / RINGS;
    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      const [x, y] = point(i, rr);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = r === RINGS ? 'rgba(180,75,255,0.25)' : 'rgba(180,75,255,0.10)';
    ctx.lineWidth = r === RINGS ? 1.5 : 0.8;
    ctx.stroke();
    if (r % 2 === 0) {
      ctx.fillStyle = 'rgba(180,180,220,0.35)';
      ctx.font = '9px JetBrains Mono, monospace';
      ctx.fillText(`${r * 20}%`, cx + 4, cy - rr + 10);
    }
  }

  for (let i = 0; i < N; i++) {
    const [x, y] = point(i, R);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(x, y);
    ctx.strokeStyle = 'rgba(180,75,255,0.18)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  ctx.beginPath();
  statVals.forEach((s, i) => {
    const [x, y] = point(i, R * s.val / 100);
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.closePath();
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
  grad.addColorStop(0, 'rgba(201,111,255,0.45)');
  grad.addColorStop(0.6, 'rgba(0,238,255,0.20)');
  grad.addColorStop(1, 'rgba(0,238,255,0.04)');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  statVals.forEach((s, i) => {
    const [x, y] = point(i, R * s.val / 100);
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(0,238,255,0.8)';
  ctx.lineWidth = 2;
  ctx.shadowColor = 'rgba(0,238,255,0.6)';
  ctx.shadowBlur = 8;
  ctx.stroke();
  ctx.shadowBlur = 0;

  statVals.forEach((s, i) => {
    const [x, y] = point(i, R * s.val / 100);
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fillStyle = s.color;
    ctx.shadowColor = s.color;
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;
  });

  ctx.shadowBlur = 0;
  statVals.forEach((s, i) => {
    const [x, y] = point(i, R + 28);
    ctx.font = 'bold 11px Sora, sans-serif';
    ctx.fillStyle = s.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.label, x, y);
    ctx.font = '9px JetBrains Mono, monospace';
    ctx.fillStyle = 'rgba(220,210,255,0.6)';
    ctx.fillText(s.val + '%', x, y + 13);
  });

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

// ── QUEST BOARD ──────────────────────────────────────────────────────────────
// The one change that alters how the app feels: it stops asking "what did you
// do?" and starts saying "do this". Reads only data that already exists.

function renderQuestBoard() {
  const qs   = dailyQuests();
  const v    = vigil();
  const done = qs.filter(q => q.have >= q.need).length;

  return `
    <div class="quest-board">
      <div class="qb-head">
        <div class="qb-title">
          <span class="qb-title-main">Today's quests</span>
          <span class="qb-title-sub">${done} of ${qs.length} complete</span>
        </div>
        <div class="qb-vigil" title="Miss a day and you spend a heart, not the vigil">
          <span class="qb-vigil-days">${v.days}<span class="qb-vigil-unit">d</span></span>
          <span class="qb-vigil-label">vigil</span>
          <span class="qb-hearts">${renderHearts(v.grace)}</span>
        </div>
      </div>

      <div class="qb-list">
        ${qs.map(renderQuestRow).join('')}
      </div>

      ${done === qs.length
        ? `<div class="qb-cleared">All quests cleared${DB.questBonus && DB.questBonus[today()] ? ' — bonus claimed' : ''}</div>`
        : ''}
    </div>`;
}

function renderQuestRow(q) {
  const complete = q.have >= q.need;
  const p = Math.round(Math.min(q.have, q.need) / q.need * 100);
  return `
    <div class="quest-row ${complete ? 'quest-row-done' : ''}">
      <span class="quest-icon">${complete ? '✓' : q.icon}</span>
      <span class="quest-body">
        <span class="quest-name">${escHtml(q.name)}</span>
        <span class="quest-sub">${complete ? 'Complete' : escHtml(q.sub)}</span>
      </span>
      <span class="quest-side">
        <span class="quest-xp">${complete ? '✓ ' : '+'}${q.xp} XP</span>
        <span class="quest-count">${q.have} / ${q.need}</span>
        <span class="quest-bar"><span class="quest-bar-fill" style="width:${p}%"></span></span>
      </span>
    </div>`;
}

function renderHearts(grace) {
  let out = '';
  for (let i = 0; i < 3; i++) out += `<i class="qb-heart${i < grace ? '' : ' qb-heart-empty'}"></i>`;
  return out;
}

// ── RUNES ────────────────────────────────────────────────────────────────────

function renderRunes() {
  return `
    <div class="rune-grid">
      ${runes().map(r => `
        <div class="rune ${r.got ? '' : 'rune-locked'}" title="${escHtml(r.name)} — ${escHtml(r.label)}">
          <div class="rune-face">${r.got ? r.icon : '?'}</div>
          <span class="rune-name">${escHtml(r.name)}</span>
          <span class="rune-req">${escHtml(r.label)}</span>
        </div>`).join('')}
    </div>`;
}

// ── GUILD ────────────────────────────────────────────────────────────────────
// Written in the original app's idiom: inline handlers, .card / .cp-input /
// .btn-neon, and openModal() for edits, so it behaves like every other tab.

function renderGuild() {
  const host = document.getElementById('tab-guild');
  if (!host) return;

  if (!GuildAPI.signedIn())            { host.innerHTML = guildSignInHtml();  return; }
  const me = GuildAPI.profile();
  if (!me || !me.name)                 { host.innerHTML = guildNameHtml();    return; }
  const squad = GuildAPI.squad();
  if (!squad)                          { host.innerHTML = guildJoinHtml(me);  return; }

  const members = GuildAPI.members();
  const view    = window._guildView || 'board';

  host.innerHTML = `
    ${renderPageBanner('GUILD')}
    ${guildIsLocal() ? guildLocalNotice() : ''}

    <div class="card">
      <div class="guild-me">
        <div class="guild-me-id">
          <div class="avatar avatar-lg">${escHtml(initialsOf(me.name))}</div>
          <div>
            <div class="guild-me-name">${escHtml(squad.name)}</div>
            <div class="guild-me-sub">${members.length} member${members.length === 1 ? '' : 's'}
              · week of ${escHtml(formatDate(weekStartStr()))}</div>
          </div>
        </div>
        <div class="invite invite-inline">
          <span class="invite-code">${escHtml(squad.code)}</span>
          <button class="btn-neon" onclick="guildCopyCode('${escHtml(squad.code)}')">[ COPY ]</button>
        </div>
      </div>
    </div>

    <div class="guild-subnav">
      <button class="guild-subnav-btn ${view === 'board' ? 'is-on' : ''}" onclick="guildSetView('board')">Board</button>
      <button class="guild-subnav-btn ${view === 'dsa' ? 'is-on' : ''}" onclick="guildSetView('dsa')">DSA breakdown</button>
    </div>

    ${view === 'dsa' ? guildDsaView(members) : guildBoardView(members)}

    <div class="guild-actions">
      <button class="btn-ghost" onclick="guildEditProfile()">Edit profile</button>
      <button class="btn-ghost" onclick="guildLeave()">Leave guild</button>
      ${guildIsLocal() ? '' : '<button class="btn-ghost" onclick="guildSignOut()">Sign out</button>'}
    </div>
  `;
}

// ── BOARD VIEW: goals → member columns → resources ──────────────────────────

function guildBoardView(members) {
  const goals = GuildAPI.goals();
  const res   = GuildAPI.resources();
  return `
    <div class="goals-row">
      ${guildGoalPanel('Weekly goals', 'week', goals.week)}
      ${guildGoalPanel('Monthly goals', 'month', goals.month)}
    </div>

    ${guildTodayBoard()}

    <div class="section-label" style="margin-top:22px">// WHO SOLVED WHAT — THIS WEEK</div>
    <div class="member-cols">${members.map(guildMemberColumn).join('')}</div>

    <div class="section-label" style="margin-top:22px">// RESOURCES · question &amp; answer bank</div>
    <div class="card">
      <div class="res-add">
        <input id="res-title" class="cp-input" placeholder="Question / topic (e.g. Why does BFS find shortest path?)">
        <textarea id="res-answer" class="cp-textarea" placeholder="The answer, in your own words"></textarea>
        <input id="res-url" class="cp-input" placeholder="Link (optional)">
        <button class="btn-neon" onclick="guildAddResource()">[ ADD RESOURCE ]</button>
      </div>
      <div class="res-list">
        ${res.length ? res.map(guildResourceItem).join('')
          : '<div class="empty-msg">No resources yet — add the first question &amp; answer.</div>'}
      </div>
    </div>`;
}

// ── TODAY'S BOARD ────────────────────────────────────────────────────────────
// The ranking rule from design/SQUAD.md: placement is whether you hit the
// target YOU set, then who finished first, then progress ratio. Never raw
// volume and never rating — otherwise the strongest member is permanently
// first, the newest is permanently last, and the person who most needs a reason
// to show up is told not to bother.
//
// GuildAPI.boardRows() has implemented this in both backends from the start;
// nothing rendered it, so the columns of raw counts below were the whole board.
function guildTodayBoard() {
  const rows = (GuildAPI.boardRows && GuildAPI.boardRows()) || [];
  if (!rows.length) return '';

  const hits = rows.filter(r => r.hit).length;
  return `
    <div class="section-label" style="margin-top:22px">// TODAY — ${hits} of ${rows.length} hit their target</div>
    <div class="card">
      <ol class="today-board">
        ${rows.map((r, i) => {
          const pct  = r.target > 0 ? Math.min(100, Math.round(r.solved / r.target * 100)) : 0;
          const tier = cfTier(r.rating);
          return `
          <li class="tb-row ${r.hit ? 'is-hit' : ''} ${r.me ? 'is-me' : ''}">
            <span class="tb-rank">${r.hit ? i + 1 : '–'}</span>
            <span class="avatar avatar-sm">${escHtml(initialsOf(r.name))}</span>
            <span class="tb-name">${escHtml(r.name)}${r.me ? ' (you)' : ''}
              ${tier ? `<span class="tb-tier ${tier.cls}" title="${escHtml(tier.name)}">${r.rating}</span>` : ''}
            </span>
            <span class="tb-track" role="img"
                  aria-label="${r.solved} of ${r.target} solved">
              <span class="tb-fill" style="width:${pct}%"></span>
            </span>
            <span class="tb-count">${r.solved}/${r.target}</span>
            <span class="tb-flag">${r.hit ? '✓' : ''}</span>
          </li>`;
        }).join('')}
      </ol>
      <div class="tb-note">Ranked by hitting your own target — not by who solved most.</div>
    </div>`;
}

function guildGoalPanel(title, period, list) {
  return `
    <div class="card goal-panel">
      <div class="section-label" style="margin:0 0 10px">// ${title.toUpperCase()}</div>
      <div class="goal-list">
        ${list.length ? list.map(g => `
          <label class="goal-item ${g.done ? 'is-done' : ''}">
            <input type="checkbox" ${g.done ? 'checked' : ''}
                   onchange="guildToggleGoal('${g.id}', this.checked)">
            <span>${escHtml(g.text)}</span>
            <button class="goal-x" onclick="guildRemoveGoal('${g.id}')" aria-label="Remove">✕</button>
          </label>`).join('')
          : '<div class="empty-msg">No ' + period + 'ly goals yet.</div>'}
      </div>
      <div class="goal-add">
        <input id="goal-${period}" class="cp-input" placeholder="Add a shared goal…"
               onkeydown="if(event.key==='Enter') guildAddGoal('${period}')">
        <button class="btn-ghost-xs" onclick="guildAddGoal('${period}')">+ Add</button>
      </div>
    </div>`;
}

function guildMemberColumn(m) {
  const count = m.solves.length;
  const label = { easy: 'E', medium: 'M', hard: 'H' };
  return `
    <div class="member-col ${m.me ? 'member-col-me' : ''}">
      <div class="member-head">
        <div class="avatar">${escHtml(initialsOf(m.name))}</div>
        <div class="member-name">${escHtml(m.name)}${m.me ? ' (you)' : ''}</div>
        <div class="member-count">${count}</div>
      </div>
      ${m.me ? `<button class="col-add" onclick="guildAddSolve()">+ log a problem</button>` : ''}
      <div class="solve-list">
        ${count ? m.solves.map(s => `
          <div class="solve">
            <span class="diff diff-${s.difficulty}">${label[s.difficulty] || 'M'}</span>
            ${s.url ? `<a class="solve-title" href="${safeUrl(s.url)}" target="_blank" rel="noopener noreferrer">${escHtml(s.title)}</a>`
                    : `<span class="solve-title">${escHtml(s.title)}</span>`}
            ${s.topic ? `<span class="solve-topic">${escHtml(s.topic)}</span>` : ''}
            ${m.me ? `<button class="solve-x" onclick="guildRemoveSolve('${s.id}')" aria-label="Remove">✕</button>` : ''}
          </div>`).join('')
          : '<div class="empty-msg" style="padding:8px">Nothing yet this week.</div>'}
      </div>
    </div>`;
}

function guildResourceItem(r) {
  const mine = r.profile_id === GuildAPI.myId();
  return `
    <div class="res-item">
      <div class="res-q">${escHtml(r.title)}
        ${r.url ? `<a class="res-link" href="${safeUrl(r.url)}" target="_blank" rel="noopener noreferrer">↗</a>` : ''}
        ${mine ? `<button class="res-x" onclick="guildRemoveResource('${r.id}')" aria-label="Remove">✕</button>` : ''}
      </div>
      ${r.answer ? `<div class="res-a">${escHtml(r.answer)}</div>` : ''}
    </div>`;
}

// ── DSA BREAKDOWN: difficulty + topic tallies derived from logged problems ──

function guildDsaView(members) {
  const totals = { easy: 0, medium: 0, hard: 0 };
  const topics = {};
  members.forEach(m => m.solves.forEach(s => {
    totals[s.difficulty] = (totals[s.difficulty] || 0) + 1;
    if (s.topic) topics[s.topic] = (topics[s.topic] || 0) + 1;
  }));
  const topTopics = Object.entries(topics).sort((a, b) => b[1] - a[1]).slice(0, 12);
  const grand = totals.easy + totals.medium + totals.hard;

  return `
    <div class="section-label">// DIFFICULTY — GUILD TOTAL (${grand} this week)</div>
    <div class="card">
      <div class="diff-bars">
        ${['easy','medium','hard'].map(d => `
          <div class="diff-bar">
            <span class="diff-bar-label"><span class="diff diff-${d}">${d[0].toUpperCase()}</span> ${d}</span>
            <div class="progress-wrap"><div class="progress-fill diff-fill-${d}"
                 style="width:${grand ? Math.round(totals[d]/grand*100) : 0}%"></div></div>
            <span class="diff-bar-n">${totals[d]}</span>
          </div>`).join('')}
      </div>
    </div>

    <div class="section-label" style="margin-top:22px">// PER MEMBER</div>
    <div class="card">
      ${members.map(m => {
        const t = { easy:0, medium:0, hard:0 };
        m.solves.forEach(s => t[s.difficulty]++);
        return `<div class="dsa-member">
          <div class="avatar avatar-sm">${escHtml(initialsOf(m.name))}</div>
          <span class="dsa-name">${escHtml(m.name)}${m.me ? ' (you)' : ''}</span>
          <span class="dsa-tally"><span class="diff diff-easy">${t.easy}E</span>
            <span class="diff diff-medium">${t.medium}M</span>
            <span class="diff diff-hard">${t.hard}H</span></span>
          <span class="dsa-total">${m.solves.length}</span>
        </div>`;
      }).join('')}
    </div>

    <div class="section-label" style="margin-top:22px">// TOPICS</div>
    <div class="card">
      ${topTopics.length ? `<div class="topic-tags">${topTopics.map(([t, n]) =>
        `<span class="topic-tag">${escHtml(t)} <b>${n}</b></span>`).join('')}</div>`
        : '<div class="empty-msg">Tag your problems with a topic to see this fill in.</div>'}
    </div>`;
}

function guildLocalNotice() {
  return `<div class="guild-notice">
    <span class="guild-notice-icon">!</span>
    <div>
      <strong>Local preview — nothing is shared.</strong>
      <span>These members are generated on this device. Sign in and the same screen shows real people.</span>
    </div>
  </div>`;
}

function guildPips(have, need) {
  let out = '';
  for (let i = 0; i < need; i++) out += `<span class="pip ${i < have ? 'pip-done' : ''}">${i < have ? '✓' : (i + 1)}</span>`;
  return out;
}

function guildBoardRow(r, rank) {
  const tier = cfTier(r.rating);
  return `
    <div class="board-row ${r.me ? 'board-row-me' : ''}">
      <span class="board-rank ${rank === 1 ? 'board-rank-1' : ''}">${rank}</span>
      <div class="avatar-wrap">
        <div class="avatar">${escHtml(initialsOf(r.name))}</div>
        ${r.hit ? '<span class="avatar-tick">✓</span>' : ''}
      </div>
      <div class="board-who">
        <span class="board-name">${escHtml(r.name)}${r.me ? ' (you)' : ''}</span>
        <span class="board-sub">${tier
          ? '<span class="tier ' + tier.cls + '">' + r.rating + '</span>'
          : '<span>unrated</span>'}</span>
      </div>
      <div class="board-score">
        <span class="board-count">${r.solved}<span class="board-goal">/${r.target}</span></span>
        <span class="badge">${r.hit ? 'done' : (r.target - r.solved) + ' to go'}</span>
      </div>
    </div>`;
}

function guildFeedItem(f) {
  const h = Math.floor(f.mins / 60);
  return `
    <div class="feed-item">
      <div class="avatar avatar-sm">${escHtml(initialsOf(f.who))}</div>
      <span class="feed-text"><strong>${escHtml(f.who)}</strong> ${escHtml(f.text)}</span>
      <span class="feed-time">${h >= 1 ? h + 'h' : f.mins + 'm'}</span>
    </div>`;
}

function guildSignInHtml() {
  return `
    ${renderPageBanner('GUILD')}
    <div class="card">
      <div class="empty-state" style="padding:30px 20px">
        <div style="font-size:34px;margin-bottom:10px">⚑</div>
        <div style="font-size:16px;color:var(--ink);margin-bottom:6px">Sign in to join a guild</div>
        <div>We email you a link — no password to invent or remember.</div>
      </div>
      <label>Email</label>
      <input type="email" id="g-email" class="cp-input" placeholder="you@example.com"
             inputmode="email" autocomplete="email"
             onkeydown="if(event.key==='Enter') guildSendLink()">
      <button class="btn-neon" style="width:100%;margin-top:14px" onclick="guildSendLink()">[ EMAIL ME A LINK ]</button>
      <div class="mono-sm" style="margin-top:12px">Your own tracking stays on this device either way.
      Signing in only shares your daily target and count with your guild.</div>
    </div>`;
}

function guildNameHtml() {
  return `
    ${renderPageBanner('GUILD')}
    <div class="card">
      <div class="section-label">// PICK A NAME</div>
      <div class="mono-sm" style="margin-bottom:12px">This is how you appear on the board. Change it any time.</div>
      <label>Display name</label>
      <input type="text" id="g-name" class="cp-input" maxlength="32" placeholder="Maisha"
             onkeydown="if(event.key==='Enter') guildSaveProfile()">
      <label>Codeforces handle (optional)</label>
      <input type="text" id="g-cf" class="cp-input" maxlength="32" placeholder="your_handle">
      <button class="btn-neon" style="width:100%;margin-top:14px" onclick="guildSaveProfile()">[ CONTINUE ]</button>
    </div>`;
}

function guildJoinHtml(me) {
  return `
    ${renderPageBanner('GUILD')}
    ${guildIsLocal() ? guildLocalNotice() : ''}
    <div class="card">
      <div class="guild-me">
        <div class="guild-me-id">
          <div class="avatar avatar-lg">${escHtml(initialsOf(me.name))}</div>
          <div>
            <div class="guild-me-name">${escHtml(me.name)}</div>
            <div class="guild-me-sub">${me.cf ? escHtml(me.cf) : 'No Codeforces handle'}</div>
          </div>
        </div>
        <button class="btn-neon" onclick="guildEditProfile()">[ EDIT ]</button>
      </div>
    </div>

    <div class="lobby">
      <div class="lobby-head">
        <div class="lobby-title">You are not in a guild yet</div>
        <div class="lobby-sub">Start one and invite people, or join with a code someone sent you.</div>
      </div>

      <div class="lobby-cards">
        <div class="lobby-card">
          <div class="lobby-icon" aria-hidden="true">⚔</div>
          <div class="lobby-card-title">Create a guild</div>
          <div class="lobby-card-sub">You get an invite code to share. You own it.</div>
          <label class="lobby-label" for="g-new">Guild name</label>
          <input type="text" id="g-new" class="cp-input" maxlength="32" placeholder="Grind Squad"
                 onkeydown="if(event.key==='Enter'){event.preventDefault();guildCreate()}">
          <button class="lobby-btn lobby-btn-primary" onclick="guildCreate()">Create guild</button>
        </div>

        <div class="lobby-divider" aria-hidden="true"><span>or</span></div>

        <div class="lobby-card">
          <div class="lobby-icon" aria-hidden="true">🛡</div>
          <div class="lobby-card-title">Join a guild</div>
          <div class="lobby-card-sub">Paste the code a guildmate gave you.</div>
          <label class="lobby-label" for="g-code">Invite code</label>
          <input type="text" id="g-code" class="cp-input lobby-code" maxlength="12" placeholder="DJ-7K2K"
                 autocapitalize="characters" spellcheck="false"
                 oninput="this.value=this.value.toUpperCase()"
                 onkeydown="if(event.key==='Enter'){event.preventDefault();guildJoin()}">
          <button class="lobby-btn" onclick="guildJoin()">Join guild</button>
        </div>
      </div>

      <div class="lobby-foot">
        Everyone sets their own daily target. The board ranks by whether you hit
        yours — not by who solved the most.
      </div>
    </div>`;
}

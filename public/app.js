// ── APP LOGIC ─────────────────────────────────────────────────────────────────

const RENDERS = {
  home:     renderHome,
  dsa:      renderDSA,
  books:    renderBooks,
  learning: renderLearning,
  projects: renderProjects,
  skills:   renderSkills,
  research: renderResearch,
  later:    renderLater,
  journal:  renderJournal,
  guild:    renderGuild,
  settings: renderSettings,
};

let currentTab = 'home';

function switchTab(name) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => {
    b.classList.remove('active');
    // Without this a screen reader hears twelve unrelated buttons and no
    // indication of which section is showing.
    b.setAttribute('aria-selected', 'false');
  });
  const tab = document.getElementById('tab-' + name);
  if (tab) tab.classList.add('active');
  const nav = document.querySelector(`[data-tab="${name}"]`);
  if (nav) { nav.classList.add('active'); nav.setAttribute('aria-selected', 'true'); }
  currentTab = name;
  if (RENDERS[name]) RENDERS[name]();
}

// ── MODAL ────────────────────────────────────────────────────────────────────

let _modalConfirmFn = null;
let _modalReturnFocus = null;

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), ' +
                  'textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function modalIsOpen() {
  return !document.getElementById('modal-overlay').classList.contains('hidden');
}

// Tab must not walk out of an open dialog into the page behind it, and closing
// has to put focus back where it came from — otherwise a keyboard user is
// dropped at the top of the document after every edit.
function trapModalFocus(e) {
  if (e.key !== 'Tab' || !modalIsOpen()) return;
  const items = [...document.getElementById('modal-box').querySelectorAll(FOCUSABLE)]
                  .filter(el => el.offsetParent !== null);
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

function openModal(title, bodyHtml, confirmFn, confirmLabel = 'SAVE') {
  _modalReturnFocus = document.activeElement;
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = bodyHtml;
  document.getElementById('modal-confirm').textContent = `[ ${confirmLabel} ]`;
  _modalConfirmFn = confirmFn;
  document.getElementById('modal-confirm').onclick = confirmFn;
  document.getElementById('modal-overlay').classList.remove('hidden');
  setTimeout(() => {
    const first = document.querySelector('#modal-body input, #modal-body textarea, #modal-body select')
               || document.getElementById('modal-confirm');
    if (first) first.focus();
  }, 50);
}

function closeModal(e) {
  if (e && e.target === document.getElementById('modal-overlay')) closeModalDirect();
}

function closeModalDirect() {
  document.getElementById('modal-overlay').classList.add('hidden');
  _modalConfirmFn = null;
  if (_modalReturnFocus && document.contains(_modalReturnFocus)) _modalReturnFocus.focus();
  _modalReturnFocus = null;
}

function mVal(id) { return document.getElementById(id)?.value?.trim() || ''; }

// ── EXPORT / IMPORT ──────────────────────────────────────────────────────────

function exportData() {
  const blob = new Blob([JSON.stringify(DB, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `devjourney-${today()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

// Images dominate the footprint, so showing the number turns "storage is full"
// from a surprise into something the user can see coming.
function storageUsedLabel() {
  try {
    const bytes = new Blob([localStorage.getItem(cloudCacheKey()) || '']).size;
    const imgs  = (DB.projects || []).reduce((n, p) => n + (p.images || []).length, 0);
    const mb    = bytes / (1024 * 1024);
    const size  = mb >= 0.1 ? `${mb.toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
    return imgs ? `${size} · ${imgs} image${imgs === 1 ? '' : 's'}` : size;
  } catch (e) { return 'unknown'; }
}

// Reset has to clear the account, not just this browser: clearing only the
// local cache would look like it worked, then the next load would pull the
// document straight back down.
async function resetAllData() {
  if (!confirm('Reset your tracker on every device?\n\nThis clears your account, not just this browser. Export a backup first if you might want it back.')) return;

  const fresh = JSON.parse(JSON.stringify(DEFAULT_DATA));
  fresh.schemaVersion = SCHEMA_VERSION;
  cloudReplaceDB(fresh);

  try {
    localStorage.removeItem(cloudCacheKey());
  } catch (e) { /* reload rebuilds it anyway */ }

  // Force past the rev check: the point is to overwrite whatever is there.
  const ok = await cloudPush(true);
  if (!ok) {
    alert('Could not clear your account — you may be offline.\n\nYour other devices still have the old data. Try again when you are back online.');
    return;
  }
  location.reload();
}

// An import has to land in the ACCOUNT, not just this browser. Writing only to
// the local cache would look like it worked and then be thrown away by the next
// load, which re-hydrates from the server — so the file is pushed up, forcing
// past the rev check, and only then does the page reload onto it.
function openImportData() {
  openModal('IMPORT BACKUP', `
    <label>Backup file</label>
    <input type="file" id="m-importfile" accept="application/json,.json" class="cp-input" style="padding:6px">
    <div id="m-importinfo" class="item-meta" style="margin-top:8px">
      Choose a file exported from DevJourney.
    </div>
    <div class="item-meta" style="margin-top:10px;color:var(--danger)">
      This replaces your tracker on every device.
    </div>`,
    () => {
      const file = document.getElementById('m-importfile')?.files?.[0];
      if (!file) { alert('Choose a backup file first.'); return; }

      const btn = document.getElementById('modal-confirm');
      if (btn) { btn.disabled = true; btn.textContent = '[ IMPORTING… ]'; }
      const restoreBtn = () => {
        if (btn) { btn.disabled = false; btn.textContent = '[ IMPORT ]'; }
      };

      file.text()
        .then(async text => {
          let incoming;
          try { incoming = JSON.parse(text); }
          catch (e) { throw new Error('That file is not valid JSON.'); }
          if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
            throw new Error('That file is not a DevJourney backup.');
          }
          // Every backup carries at least one of these. Without one, importing
          // would wipe real data in exchange for an unrelated file.
          const known = ['neet', 'books', 'learning', 'projects', 'skills', 'research', 'later', 'logs'];
          if (!known.some(k => k in incoming)) {
            throw new Error('That file is not a DevJourney backup — no tracker data in it.');
          }

          const base = JSON.parse(JSON.stringify(DEFAULT_DATA));
          Object.keys(incoming).forEach(k => { base[k] = incoming[k]; });
          migrate(base);

          cloudReplaceDB(base);
          saveData();                   // cache it locally straight away
          const ok = await cloudPush(true);   // force: the point is to replace
          if (ok === false) throw new Error('Could not save the import to your account. Nothing was changed on your other devices.');

          closeModalDirect();
          location.reload();   // simplest correct way to rebuild every tab from new data
        })
        .catch(err => { restoreBtn(); alert(err.message || 'Could not read that file.'); });
    }, 'IMPORT');

  // Show what is in the file before it replaces anything. openModal writes the
  // body synchronously, so wire this now rather than on a timer — a timer means
  // a file chosen before it fires is silently not previewed.
  const fi   = document.getElementById('m-importfile');
  const info = document.getElementById('m-importinfo');
  if (fi && info) {
    fi.onchange = () => {
      const f = fi.files[0];
      if (!f) return;
      f.text().then(t => {
        const d = JSON.parse(t);
        const n = (a) => (a || []).length;
        const days = d.logs ? Object.keys(d.logs).length : 0;
        const plural = (c, word) => `${c} ${word}${c === 1 ? '' : 's'}`;
        info.textContent = [
          plural(n(d.projects), 'project'),
          plural(n(d.books), 'book'),
          plural(n(d.research), 'paper'),
          `${plural(days, 'day')} logged`,
        ].join(' · ');
      }).catch(() => { info.textContent = 'That file is not readable as JSON.'; });
    };
  }
}

// ── CALENDAR & LOGS ──────────────────────────────────────────────────────────

window._calDate = null;
window._calSelected = today();

function calNav(dir) {
  const d = window._calDate ? new Date(window._calDate) : new Date();
  d.setMonth(d.getMonth() + dir);
  window._calDate = d;
  renderHome();
}

function selectCalDay(dStr) {
  window._calSelected = dStr;
  renderHome();
}

function addLog() {
  const text = document.getElementById('quick-log-input')?.value?.trim();
  const tag  = document.getElementById('quick-log-tag')?.value || 'misc';
  if (!text) return;
  const key = today();
  if (!DB.logs[key]) DB.logs[key] = [];
  DB.logs[key].push({ text, tag, ts: Date.now() });
  addXP(5, 'logged activity');
  saveData();
  if (typeof claimQuestBonus === 'function') claimQuestBonus();
  renderHome();
}

function deleteLog(date, idx) {
  DB.logs[date].splice(idx, 1);
  if (!DB.logs[date].length) delete DB.logs[date];
  saveData(); renderHome();
}

// ── DSA ──────────────────────────────────────────────────────────────────────

function changeSolved(catId, delta) {
  const cat = DB.neet.find(c => c.id === catId);
  if (!cat) return;
  cat.solved = Math.max(0, Math.min(cat.total, cat.solved + delta));
  if (delta > 0) addXP(10, 'solved DSA problem');
  saveData(); renderDSA();
  if (typeof claimQuestBonus === 'function') claimQuestBonus();
  if (typeof guildPushProgress === 'function') guildPushProgress();
}

function moveNeet(idx, dir) {
  const arr = DB.neet, ni = idx + dir;
  if (ni < 0 || ni >= arr.length) return;
  [arr[idx], arr[ni]] = [arr[ni], arr[idx]];
  saveData(); renderDSA();
}

function editNeetCat(idx) {
  const cat = DB.neet[idx];
  openModal('EDIT CATEGORY', `
    <label>Category name</label>
    <input type="text" id="m-cat" class="cp-input" value="${escHtml(cat.cat)}">
    <label>Total problems</label>
    <input type="number" id="m-total" class="cp-input" value="${cat.total}" min="1">`,
    () => {
      cat.cat   = mVal('m-cat') || cat.cat;
      cat.total = parseInt(mVal('m-total')) || cat.total;
      saveData(); renderDSA(); closeModalDirect();
    });
}

function deleteNeetCat(idx) {
  if (!confirm('Delete this category?')) return;
  DB.neet.splice(idx, 1); saveData(); renderDSA();
}

function openAddNeetCat() {
  openModal('ADD CATEGORY', `
    <label>Category name</label>
    <input type="text" id="m-cat" class="cp-input" placeholder="e.g. Monotonic Stack">
    <label>Total problems</label>
    <input type="number" id="m-total" class="cp-input" value="5" min="1">`,
    () => {
      const name = mVal('m-cat'); if (!name) return;
      DB.neet.push({ id: uid(), cat: name, total: parseInt(mVal('m-total')) || 5, solved: 0 });
      saveData(); renderDSA(); closeModalDirect();
    });
}

// ── BOOKS ────────────────────────────────────────────────────────────────────

function openAddBook() {
  openModal('ADD BOOK', `
    <label>Title</label>
    <input type="text" id="m-title" class="cp-input" placeholder="Book title">
    <label>Author</label>
    <input type="text" id="m-author" class="cp-input" placeholder="Author name">
    <label>Total pages</label>
    <input type="number" id="m-total" class="cp-input" value="300" min="1">
    <label>Notes (optional)</label>
    <textarea id="m-notes" class="cp-textarea" placeholder="Why are you reading this?"></textarea>`,
    () => {
      const title = mVal('m-title'); if (!title) return;
      DB.books.push({ id: uid(), title, author: mVal('m-author'), total: parseInt(mVal('m-total')) || 300, read: 0, notes: mVal('m-notes'), branches: [] });
      saveData(); renderBooks(); closeModalDirect();
    });
}

function editBook(bi) {
  const b = DB.books[bi];
  openModal('EDIT BOOK', `
    <label>Title</label>
    <input type="text" id="m-title" class="cp-input" value="${escHtml(b.title)}">
    <label>Author</label>
    <input type="text" id="m-author" class="cp-input" value="${escHtml(b.author)}">
    <label>Total pages</label>
    <input type="number" id="m-total" class="cp-input" value="${b.total}" min="1">
    <label>Notes</label>
    <textarea id="m-notes" class="cp-textarea">${escHtml(b.notes)}</textarea>`,
    () => {
      b.title  = mVal('m-title') || b.title;
      b.author = mVal('m-author');
      b.total  = parseInt(mVal('m-total')) || b.total;
      b.notes  = mVal('m-notes');
      saveData(); renderBooks(); closeModalDirect();
    });
}

function deleteBook(bi) {
  if (!confirm('Delete this book?')) return;
  DB.books.splice(bi, 1); saveData(); renderBooks();
}

function updateBookPages(bi, val) {
  DB.books[bi].read = Math.min(parseInt(val) || 0, DB.books[bi].total);
  saveData();
  if (typeof claimQuestBonus === 'function') claimQuestBonus();
}

function addBookBranch(bi) {
  openModal('ADD CHAPTER', `
    <label>Chapter / section name</label>
    <input type="text" id="m-name" class="cp-input" placeholder="e.g. Chapter 3: Functions">
    <label>Page range (optional)</label>
    <input type="text" id="m-pages" class="cp-input" placeholder="e.g. 45–67">`,
    () => {
      const name = mVal('m-name'); if (!name) return;
      if (!DB.books[bi].branches) DB.books[bi].branches = [];
      DB.books[bi].branches.push({ id: uid(), name, pages: mVal('m-pages'), done: false });
      saveData(); renderBooks(); closeModalDirect();
    });
}

function editBookBranch(bi, bri) {
  const br = DB.books[bi].branches[bri];
  openModal('EDIT CHAPTER', `
    <label>Name</label>
    <input type="text" id="m-name" class="cp-input" value="${escHtml(br.name)}">
    <label>Page range</label>
    <input type="text" id="m-pages" class="cp-input" value="${escHtml(br.pages || '')}">`,
    () => {
      br.name  = mVal('m-name') || br.name;
      br.pages = mVal('m-pages');
      saveData(); renderBooks(); closeModalDirect();
    });
}

function deleteBookBranch(bi, bri) {
  DB.books[bi].branches.splice(bri, 1); saveData(); renderBooks();
}

function toggleBookBranch(bi, bri, val) {
  DB.books[bi].branches[bri].done = val; saveData();
}

// ── LEARNING ─────────────────────────────────────────────────────────────────

function togglePhase(pi) {
  DB.learning[pi].expanded = !DB.learning[pi].expanded;
  saveData(); renderLearning();
}

function openAddLearnPhase() {
  openModal('ADD PHASE', `
    <label>Phase name</label>
    <input type="text" id="m-phase" class="cp-input" placeholder="e.g. Phase 7 — Mobile">`,
    () => {
      const phase = mVal('m-phase'); if (!phase) return;
      DB.learning.push({ id: uid(), phase, expanded: true, items: [] });
      saveData(); renderLearning(); closeModalDirect();
    });
}

function editPhase(pi) {
  openModal('EDIT PHASE', `
    <label>Phase name</label>
    <input type="text" id="m-phase" class="cp-input" value="${escHtml(DB.learning[pi].phase)}">`,
    () => {
      DB.learning[pi].phase = mVal('m-phase') || DB.learning[pi].phase;
      saveData(); renderLearning(); closeModalDirect();
    });
}

function deletePhase(pi) {
  if (!confirm('Delete this entire phase?')) return;
  DB.learning.splice(pi, 1); saveData(); renderLearning();
}

function openAddLearnItem(pi) {
  openModal('ADD TOPIC', `
    <label>Topic name</label>
    <input type="text" id="m-name" class="cp-input" placeholder="What to learn...">`,
    () => {
      const name = mVal('m-name'); if (!name) return;
      DB.learning[pi].items.push({ id: uid(), name, done: false, priority: DB.learning[pi].items.length, branches: [], miniTasks: [] });
      saveData(); renderLearning(); closeModalDirect();
    });
}

function editLearnItem(pi, ii) {
  const item = DB.learning[pi].items[ii];
  openModal('EDIT TOPIC', `
    <label>Topic name</label>
    <input type="text" id="m-name" class="cp-input" value="${escHtml(item.name)}">`,
    () => {
      item.name = mVal('m-name') || item.name;
      saveData(); renderLearning(); closeModalDirect();
    });
}

function deleteLearnItem(pi, ii) {
  DB.learning[pi].items.splice(ii, 1); saveData(); renderLearning();
}

function toggleLearnItem(pi, ii, val) {
  DB.learning[pi].items[ii].done = val;
  if (val) addXP(15, 'completed learning topic');
  saveData();
  if (typeof claimQuestBonus === 'function') claimQuestBonus();
}

function moveLearnItem(pi, ii, dir) {
  const arr = DB.learning[pi].items, ni = ii + dir;
  if (ni < 0 || ni >= arr.length) return;
  [arr[ii], arr[ni]] = [arr[ni], arr[ii]];
  saveData(); renderLearning();
}

function addLearnBranch(pi, ii) {
  openModal('ADD RESOURCE', `
    <label>Name</label>
    <input type="text" id="m-name" class="cp-input" placeholder="e.g. Read MDN docs on Flexbox">
    <label>URL (optional)</label>
    <input type="url" id="m-url" class="cp-input" placeholder="https://...">`,
    () => {
      const name = mVal('m-name'); if (!name) return;
      if (!DB.learning[pi].items[ii].branches) DB.learning[pi].items[ii].branches = [];
      DB.learning[pi].items[ii].branches.push({ id: uid(), name, url: mVal('m-url'), done: false });
      saveData(); renderLearning(); closeModalDirect();
    });
}

function editLearnBranch(pi, ii, bri) {
  const br = DB.learning[pi].items[ii].branches[bri];
  openModal('EDIT RESOURCE', `
    <label>Name</label>
    <input type="text" id="m-name" class="cp-input" value="${escHtml(br.name)}">
    <label>URL</label>
    <input type="url" id="m-url" class="cp-input" value="${escHtml(br.url || '')}">`,
    () => {
      br.name = mVal('m-name') || br.name;
      br.url  = mVal('m-url');
      saveData(); renderLearning(); closeModalDirect();
    });
}

function deleteLearnBranch(pi, ii, bri) {
  DB.learning[pi].items[ii].branches.splice(bri, 1); saveData(); renderLearning();
}

function toggleLearnBranch(pi, ii, bri, val) {
  DB.learning[pi].items[ii].branches[bri].done = val; saveData();
}

// ── MINI TASKS (inline learn notes) ──────────────────────────────────────────

function addMiniTaskInline(pi, ii, input) {
  const text = input.value.trim();
  if (!text) return;
  DB.learning[pi].items[ii].miniTasks = DB.learning[pi].items[ii].miniTasks || [];
  DB.learning[pi].items[ii].miniTasks.push({ id: uid(), text, done: false });
  saveData();
  input.value = '';
  renderLearning();
}

function toggleMiniTask(pi, ii, mti, val) {
  DB.learning[pi].items[ii].miniTasks[mti].done = val;
  if (val) addXP(3, 'completed mini task');
  saveData(); renderLearning();
}

function deleteMiniTask(pi, ii, mti) {
  DB.learning[pi].items[ii].miniTasks.splice(mti, 1);
  saveData(); renderLearning();
}

// ── PROJECTS — P.A.R.A handlers ──────────────────────────────────────────────

function setProjView(mode) { window._projViewMode = mode; renderProjectBoard(); }

function openProjectDetail(id) { window._projDetailId = id; renderProjects(); }

function closeProjectDetail() { window._projDetailId = null; renderProjects(); }

function openAddProject(defaultStage) {
  const stage = defaultStage || 'idea';
  openModal('NEW PROJECT', `
    <label>Project name</label>
    <input type="text" id="m-name" class="cp-input" placeholder="My Awesome Project">
    <label>One-line goal</label>
    <input type="text" id="m-goal" class="cp-input" placeholder="What does success look like?">
    <label>Language / Stack</label>
    <input type="text" id="m-lang" class="cp-input" placeholder="e.g. React, Python, Node">
    <label>Description</label>
    <textarea id="m-desc" class="cp-textarea" rows="2" placeholder="What is this project?"></textarea>
    <label>P.A.R.A Area</label>
    <select id="m-area" class="cp-select">
      <option value="Projects">🚀 Projects</option>
      <option value="Areas">🗺 Areas</option>
      <option value="Resources">📦 Resources</option>
      <option value="Archive">🗄 Archive</option>
    </select>
    <label>Stage</label>
    <select id="m-stage" class="cp-select">
      <option value="idea" ${stage==='idea'?'selected':''}>💡 Idea</option>
      <option value="wip"  ${stage==='wip'?'selected':''}>⚡ In Progress</option>
      <option value="review" ${stage==='review'?'selected':''}>👁 Review</option>
      <option value="done" ${stage==='done'?'selected':''}>✅ Done</option>
      <option value="paused" ${stage==='paused'?'selected':''}>⏸ Paused</option>
    </select>
    <label>Priority</label>
    <select id="m-prio" class="cp-select">
      <option value="high">High</option>
      <option value="mid" selected>Mid</option>
      <option value="low">Low</option>
    </select>
    <label>Repo URL (optional)</label>
    <input type="url" id="m-repo" class="cp-input" placeholder="https://github.com/...">
    <label>Due date (optional)</label>
    <input type="date" id="m-due" class="cp-input">`,
    () => {
      const name = mVal('m-name'); if (!name) return;
      const np = {
        id: uid(), name, goal: mVal('m-goal'), lang: mVal('m-lang'),
        desc: mVal('m-desc'), area: mVal('m-area') || 'Projects',
        stage: mVal('m-stage'), priority: mVal('m-prio'),
        repo: mVal('m-repo'), dueDate: mVal('m-due'),
        notes: '', images: [], links: [], tags: [],
        todos: [], updatedAt: new Date().toISOString(),
      };
      DB.projects.push(np);
      addXP(20, 'created new project');
      saveData(); closeModalDirect(); renderProjects();
    });
}

function openAddProjectInStage(stage) { openAddProject(stage); }

function editProject(idx) {
  const p = DB.projects[idx];
  const stOpts = ['idea','wip','review','done','paused'].map(s=>`<option value="${s}" ${p.stage===s?'selected':''}>${s}</option>`).join('');
  const prOpts = ['high','mid','low'].map(s=>`<option value="${s}" ${p.priority===s?'selected':''}>${s}</option>`).join('');
  const arOpts = ['Projects','Areas','Resources','Archive'].map(a=>`<option value="${a}" ${p.area===a?'selected':''}>${a}</option>`).join('');
  openModal('EDIT PROJECT META', `
    <label>Name</label>
    <input type="text" id="m-name" class="cp-input" value="${escHtml(p.name)}">
    <label>Goal</label>
    <input type="text" id="m-goal" class="cp-input" value="${escHtml(p.goal||'')}">
    <label>Language / Stack</label>
    <input type="text" id="m-lang" class="cp-input" value="${escHtml(p.lang)}">
    <label>Description</label>
    <textarea id="m-desc" class="cp-textarea">${escHtml(p.desc)}</textarea>
    <label>P.A.R.A Area</label>
    <select id="m-area" class="cp-select">${arOpts}</select>
    <label>Stage</label>
    <select id="m-stage" class="cp-select">${stOpts}</select>
    <label>Priority</label>
    <select id="m-prio" class="cp-select">${prOpts}</select>
    <label>Repo URL</label>
    <input type="url" id="m-repo" class="cp-input" value="${escHtml(p.repo||'')}">
    <label>Due date</label>
    <input type="date" id="m-due" class="cp-input" value="${escHtml(p.dueDate||'')}">`,
    () => {
      p.name     = mVal('m-name') || p.name;
      p.goal     = mVal('m-goal');
      p.lang     = mVal('m-lang');
      p.desc     = mVal('m-desc');
      p.area     = mVal('m-area');
      p.stage    = mVal('m-stage');
      p.priority = mVal('m-prio');
      p.repo     = mVal('m-repo');
      p.dueDate  = mVal('m-due');
      p.updatedAt = new Date().toISOString();
      saveData(); closeModalDirect(); renderProjects();
    });
}

function deleteProject(idx) {
  if (!confirm('Delete this project and all its data?')) return;
  const id = DB.projects[idx].id;
  DB.projects.splice(idx, 1);
  if (window._projDetailId === id) window._projDetailId = null;
  saveData(); renderProjects();
}

function moveProject(idx, dir) {
  const arr = DB.projects, ni = idx + dir;
  if (ni < 0 || ni >= arr.length) return;
  [arr[idx], arr[ni]] = [arr[ni], arr[idx]];
  saveData(); renderProjects();
}

function quickSetStage(idx, val)    { DB.projects[idx].stage    = val; saveData(); renderProjects(); }
function quickSetPriority(idx, val) { DB.projects[idx].priority = val; saveData(); renderProjects(); }
function quickSetArea(idx, val)     { DB.projects[idx].area     = val; saveData(); renderProjects(); }

// ── TODOS ─────────────────────────────────────────────────────────────────────

function openAddProjectTodo(pi) {
  openModal('ADD TASK', `
    <label>Task description</label>
    <input type="text" id="m-text" class="cp-input" placeholder="What needs to be done?">
    <label>Priority</label>
    <select id="m-prio" class="cp-select">
      <option value="high">🔴 High</option>
      <option value="mid" selected>🟡 Medium</option>
      <option value="low">⚪ Low</option>
    </select>
    <label>Due date (optional)</label>
    <input type="date" id="m-due" class="cp-input">`,
    () => {
      const text = mVal('m-text'); if (!text) return;
      if (!DB.projects[pi].todos) DB.projects[pi].todos = [];
      DB.projects[pi].todos.push({ id: uid(), text, done: false, priority: mVal('m-prio'), dueDate: mVal('m-due'), subtasks: [] });
      saveData(); closeModalDirect(); renderProjects();
    });
}

function editProjectTodo(pi, ti) {
  const t = DB.projects[pi].todos[ti];
  const prOpts = ['high','mid','low'].map(s=>`<option value="${s}" ${t.priority===s?'selected':''}>${s}</option>`).join('');
  openModal('EDIT TASK', `
    <label>Task</label>
    <input type="text" id="m-text" class="cp-input" value="${escHtml(t.text)}">
    <label>Priority</label>
    <select id="m-prio" class="cp-select">${prOpts}</select>
    <label>Due date</label>
    <input type="date" id="m-due" class="cp-input" value="${escHtml(t.dueDate||'')}">`,
    () => {
      t.text     = mVal('m-text') || t.text;
      t.priority = mVal('m-prio');
      t.dueDate  = mVal('m-due');
      saveData(); closeModalDirect(); renderProjects();
    });
}

function deleteProjectTodo(pi, ti) {
  DB.projects[pi].todos.splice(ti, 1); saveData(); renderProjects();
}

function toggleProjectTodo(pi, ti, val) {
  DB.projects[pi].todos[ti].done = val;
  DB.projects[pi].updatedAt = new Date().toISOString();
  if (val) addXP(8, 'completed project task');
  saveData();
}

// ── SUBTASKS ──────────────────────────────────────────────────────────────────

function addSubtask(pi, ti) {
  openModal('ADD SUBTASK', `
    <label>Subtask</label>
    <input type="text" id="m-text" class="cp-input" placeholder="Smaller step...">`,
    () => {
      const text = mVal('m-text'); if (!text) return;
      if (!DB.projects[pi].todos[ti].subtasks) DB.projects[pi].todos[ti].subtasks = [];
      DB.projects[pi].todos[ti].subtasks.push({ id: uid(), text, done: false });
      saveData(); closeModalDirect(); renderProjects();
    });
}

function toggleSubtask(pi, ti, si, val) {
  DB.projects[pi].todos[ti].subtasks[si].done = val; saveData();
}

function deleteSubtask(pi, ti, si) {
  DB.projects[pi].todos[ti].subtasks.splice(si, 1); saveData(); renderProjects();
}

// ── NOTES ─────────────────────────────────────────────────────────────────────

function editProjectNotes(idx) {
  const p = DB.projects[idx];
  openModal('EDIT NOTES', `
    <div style="font-size:10px;color:var(--text3);font-family:var(--font-mono);margin-bottom:8px">
      Supports: # Heading, ## Sub, - list item, blank line for spacing
    </div>
    <textarea id="m-notes" class="cp-textarea" style="min-height:260px;font-family:var(--font-mono);font-size:12px">${escHtml(p.notes||'')}</textarea>`,
    () => {
      p.notes = document.getElementById('m-notes')?.value || '';
      p.updatedAt = new Date().toISOString();
      saveData(); closeModalDirect(); renderProjects();
    }, 'SAVE NOTES');
}

// ── IMAGES ────────────────────────────────────────────────────────────────────

// Images share the one localStorage blob with everything else, and base64 adds
// a third again on top of the file size. A phone photo stored raw can exhaust
// the budget on its own, so nothing goes in at original resolution: re-encode
// through a canvas, capped on the long edge, JPEG unless transparency matters.
const IMAGE_MAX_EDGE = 1400;
const IMAGE_QUALITY  = 0.82;

function downscaleImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.onload  = e => {
      const img = new Image();
      img.onerror = () => reject(new Error('That file is not an image the browser can open.'));
      img.onload  = () => {
        const scale = Math.min(1, IMAGE_MAX_EDGE / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        // PNGs may be transparent; flatten onto white so JPEG doesn't turn it black.
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve({ data: canvas.toDataURL('image/jpeg', IMAGE_QUALITY), w, h });
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function openAddProjectImage(idx) {
  openModal('ATTACH IMAGE', `
    <label>Image label</label>
    <input type="text" id="m-imgname" class="cp-input" placeholder="e.g. Wireframe v1">
    <label>Select image file</label>
    <input type="file" id="m-imgfile" accept="image/*" class="cp-input" style="padding:6px">
    <div class="item-meta" style="margin-top:6px">Large images are resized to ${IMAGE_MAX_EDGE}px before saving.</div>
    <div id="m-imgpreview" style="margin-top:8px"></div>`,
    () => {
      const file = document.getElementById('m-imgfile')?.files?.[0];
      if (!file) return;
      const name = mVal('m-imgname') || file.name;
      downscaleImage(file).then(({ data }) => {
        const proj = DB.projects[idx];
        if (!proj.images) proj.images = [];
        proj.images.push({ id: uid(), name, data });
        proj.updatedAt = new Date().toISOString();
        // saveData reports quota failure itself; roll the image back out so the
        // screen never shows an attachment that was not actually kept.
        if (!saveData()) { proj.images.pop(); return; }
        closeModalDirect(); renderProjects();
      }).catch(err => alert(err.message));
    }, 'ATTACH');

  setTimeout(() => {
    const fi = document.getElementById('m-imgfile');
    const prev = document.getElementById('m-imgpreview');
    if (fi && prev) {
      fi.onchange = () => {
        const f = fi.files[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = e => { prev.innerHTML = `<img src="${e.target.result}" style="max-width:100%;max-height:140px;border-radius:6px;border:1px solid var(--border)">`; };
        r.readAsDataURL(f);
      };
    }
  }, 80);
}

function deleteProjectImage(idx, ii) {
  DB.projects[idx].images.splice(ii, 1); saveData(); renderProjects();
}

function previewImage(idx, ii) {
  const img = DB.projects[idx].images[ii];
  // openModal sets the title with textContent, so pre-escaping it showed
  // "&amp;" to anyone whose image name contained an ampersand.
  openModal(img.name, `
    <img src="${img.data}" style="width:100%;border-radius:6px;display:block">`,
    closeModalDirect, 'CLOSE');
}

// ── LINKS ─────────────────────────────────────────────────────────────────────

function addProjectLink(idx) {
  openModal('ADD LINK', `
    <label>Label</label>
    <input type="text" id="m-label" class="cp-input" placeholder="e.g. Design Mockup">
    <label>URL</label>
    <input type="url" id="m-url" class="cp-input" placeholder="https://...">`,
    () => {
      const url = mVal('m-url'); if (!url) return;
      if (!DB.projects[idx].links) DB.projects[idx].links = [];
      DB.projects[idx].links.push({ id: uid(), label: mVal('m-label') || url, url });
      saveData(); closeModalDirect(); renderProjects();
    });
}

function editProjectLink(idx, li) {
  const lk = DB.projects[idx].links[li];
  openModal('EDIT LINK', `
    <label>Label</label>
    <input type="text" id="m-label" class="cp-input" value="${escHtml(lk.label)}">
    <label>URL</label>
    <input type="url" id="m-url" class="cp-input" value="${escHtml(lk.url)}">`,
    () => {
      lk.label = mVal('m-label') || lk.label;
      lk.url   = mVal('m-url')   || lk.url;
      saveData(); closeModalDirect(); renderProjects();
    });
}

function deleteProjectLink(idx, li) {
  DB.projects[idx].links.splice(li, 1); saveData(); renderProjects();
}

// ── TAGS ──────────────────────────────────────────────────────────────────────

function addProjectTag(idx) {
  openModal('ADD TAG', `
    <label>Tag name</label>
    <input type="text" id="m-tag" class="cp-input" placeholder="e.g. frontend, career, fun">`,
    () => {
      const tag = mVal('m-tag').toLowerCase().replace(/\s+/g,'-'); if (!tag) return;
      if (!DB.projects[idx].tags) DB.projects[idx].tags = [];
      if (!DB.projects[idx].tags.includes(tag)) DB.projects[idx].tags.push(tag);
      saveData(); closeModalDirect(); renderProjects();
    });
}

function removeProjectTag(idx, ti) {
  DB.projects[idx].tags.splice(ti, 1); saveData(); renderProjects();
}

// ── SKILLS ───────────────────────────────────────────────────────────────────

function openAddSkill(key) {
  openModal('ADD SKILL', `
    <label>Skill name</label>
    <input type="text" id="m-name" class="cp-input" placeholder="e.g. GraphQL">
    <label>Current level (0-100)</label>
    <input type="number" id="m-level" class="cp-input" value="10" min="0" max="100">
    <label>Note</label>
    <input type="text" id="m-note" class="cp-input" placeholder="Context or goal...">`,
    () => {
      const name = mVal('m-name'); if (!name) return;
      DB.skills[key].push({ id: uid(), name, level: parseInt(mVal('m-level')) || 0, note: mVal('m-note'), priority: DB.skills[key].length });
      saveData(); renderSkills(); closeModalDirect();
    });
}

function editSkill(key, id) {
  const s = DB.skills[key].find(x => x.id === id);
  if (!s) return;
  openModal('EDIT SKILL', `
    <label>Name</label>
    <input type="text" id="m-name" class="cp-input" value="${escHtml(s.name)}">
    <label>Level (0-100)</label>
    <input type="number" id="m-level" class="cp-input" value="${s.level}" min="0" max="100">
    <label>Note</label>
    <input type="text" id="m-note" class="cp-input" value="${escHtml(s.note)}">`,
    () => {
      s.name  = mVal('m-name') || s.name;
      s.level = parseInt(mVal('m-level')) || 0;
      s.note  = mVal('m-note');
      saveData(); renderSkills(); closeModalDirect();
    });
}

function deleteSkill(key, id) {
  if (!confirm('Delete this skill?')) return;
  const at = DB.skills[key].findIndex(s => s.id === id);
  if (at < 0) return;
  DB.skills[key].splice(at, 1); saveData(); renderSkills();
}

// The list is rendered in `priority` order, not array order, so a row's screen
// position says nothing about where its object sits in DB.skills[key]. Address
// skills by id and reorder by rewriting `priority` — swapping array positions
// left the two orders to drift apart, after which every arrow and every slider
// hit whichever skill happened to occupy that array slot.
function skillsInOrder(key) {
  return DB.skills[key].slice().sort((a, b) => a.priority - b.priority);
}

function moveSkill(key, id, dir) {
  const ordered = skillsInOrder(key);
  const at = ordered.findIndex(s => s.id === id);
  const to = at + dir;
  if (at < 0 || to < 0 || to >= ordered.length) return;
  const a = ordered[at], b = ordered[to];
  [a.priority, b.priority] = [b.priority, a.priority];
  saveData(); renderSkills();
}

function updateSkillLevel(key, id, val) {
  const skill = DB.skills[key].find(s => s.id === id);
  if (!skill) return;
  skill.level = parseInt(val);
  const el = document.getElementById(`skill-pct-${key}-${id}`);
  if (el) el.textContent = val + '%';
  saveData();
}

// ── RESEARCH ─────────────────────────────────────────────────────────────────

function openAddResearch() {
  openModal('ADD PAPER', `
    <label>Title</label>
    <input type="text" id="m-title" class="cp-input" placeholder="Paper title">
    <label>Authors</label>
    <input type="text" id="m-authors" class="cp-input" placeholder="Author names">
    <label>Status</label>
    <select id="m-status" class="cp-select">
      <option value="to_read">To Read</option>
      <option value="reading">Reading</option>
      <option value="done">Done</option>
      <option value="paused">Paused</option>
    </select>
    <label>Paper URL (optional)</label>
    <input type="url" id="m-url" class="cp-input" placeholder="https://arxiv.org/...">
    <label>Notes</label>
    <textarea id="m-notes" class="cp-textarea" placeholder="Why interesting? Key ideas..."></textarea>`,
    () => {
      const title = mVal('m-title'); if (!title) return;
      DB.research.push({ id: uid(), title, authors: mVal('m-authors'), status: mVal('m-status'), url: mVal('m-url'), notes: mVal('m-notes'), priority: DB.research.length, branches: [] });
      saveData(); renderResearch(); closeModalDirect();
    });
}

function editResearch(ri) {
  const r = DB.research[ri];
  const statusOpts = ['to_read','reading','done','paused'].map(s => `<option value="${s}" ${r.status===s?'selected':''}>${s}</option>`).join('');
  openModal('EDIT PAPER', `
    <label>Title</label>
    <input type="text" id="m-title" class="cp-input" value="${escHtml(r.title)}">
    <label>Authors</label>
    <input type="text" id="m-authors" class="cp-input" value="${escHtml(r.authors)}">
    <label>Status</label>
    <select id="m-status" class="cp-select">${statusOpts}</select>
    <label>URL</label>
    <input type="url" id="m-url" class="cp-input" value="${escHtml(r.url||'')}">
    <label>Notes</label>
    <textarea id="m-notes" class="cp-textarea">${escHtml(r.notes)}</textarea>`,
    () => {
      r.title   = mVal('m-title') || r.title;
      r.authors = mVal('m-authors');
      r.status  = mVal('m-status');
      r.url     = mVal('m-url');
      r.notes   = mVal('m-notes');
      saveData(); renderResearch(); closeModalDirect();
    });
}

function deleteResearch(ri) {
  if (!confirm('Delete this paper?')) return;
  DB.research.splice(ri, 1); saveData(); renderResearch();
}

function moveResearch(ri, dir) {
  const arr = DB.research, ni = ri + dir;
  if (ni < 0 || ni >= arr.length) return;
  [arr[ri], arr[ni]] = [arr[ni], arr[ri]];
  saveData(); renderResearch();
}

function addResearchBranch(ri) {
  openModal('ADD NOTE', `
    <label>Note / insight</label>
    <input type="text" id="m-name" class="cp-input" placeholder="Key insight, question, TODO...">`,
    () => {
      const name = mVal('m-name'); if (!name) return;
      DB.research[ri].branches.push({ id: uid(), name, done: false });
      saveData(); renderResearch(); closeModalDirect();
    });
}

function editResearchBranch(ri, bri) {
  const br = DB.research[ri].branches[bri];
  openModal('EDIT NOTE', `
    <label>Note</label>
    <input type="text" id="m-name" class="cp-input" value="${escHtml(br.name)}">`,
    () => {
      br.name = mVal('m-name') || br.name;
      saveData(); renderResearch(); closeModalDirect();
    });
}

function deleteResearchBranch(ri, bri) {
  DB.research[ri].branches.splice(bri, 1); saveData(); renderResearch();
}

function toggleResearchBranch(ri, bri, val) {
  DB.research[ri].branches[bri].done = val; saveData();
}

// ── LEARN LATER ──────────────────────────────────────────────────────────────

function openAddLater() {
  openModal('ADD TO LEARN LATER', `
    <label>Topic / Technology</label>
    <input type="text" id="m-name" class="cp-input" placeholder="e.g. Elixir">
    <label>Why (optional)</label>
    <input type="text" id="m-why" class="cp-input" placeholder="Reason or context...">`,
    () => {
      const name = mVal('m-name'); if (!name) return;
      DB.later.push({ id: uid(), name, why: mVal('m-why'), done: false, priority: DB.later.length });
      saveData(); renderLater(); closeModalDirect();
    });
}

function editLater(idx) {
  const item = DB.later[idx];
  openModal('EDIT ITEM', `
    <label>Name</label>
    <input type="text" id="m-name" class="cp-input" value="${escHtml(item.name)}">
    <label>Why</label>
    <input type="text" id="m-why" class="cp-input" value="${escHtml(item.why)}">`,
    () => {
      item.name = mVal('m-name') || item.name;
      item.why  = mVal('m-why');
      saveData(); renderLater(); closeModalDirect();
    });
}

function deleteLater(idx) {
  DB.later.splice(idx, 1); saveData(); renderLater();
}

function toggleLater(idx, val) {
  DB.later[idx].done = val; saveData();
}

function moveLater(idx, dir) {
  const arr = DB.later, ni = idx + dir;
  if (ni < 0 || ni >= arr.length) return;
  [arr[idx], arr[ni]] = [arr[ni], arr[idx]];
  saveData(); renderLater();
}

// ── XP / LEVEL SYSTEM ────────────────────────────────────────────────────────

const XP_LEVELS = [0,100,250,500,900,1400,2100,3000,4200,5800,8000];
const LEVEL_NAMES = ['Newbie','Initiate','Coder','Builder','Hacker','Architect','Wizard','Master','Legend','Phantom','Ghost'];

function addXP(amount, reason) {
  if (!DB.profile) DB.profile = { name: 'Dev', avatar: '🧑‍💻', xp: 0, level: 1, joinDate: today() };
  DB.profile.xp = (DB.profile.xp || 0) + amount;
  const newLevel = calcLevel(DB.profile.xp);
  if (newLevel > (DB.profile.level || 1)) {
    DB.profile.level = newLevel;
    showLevelUpToast(newLevel);
  }
}

function calcLevel(xp) {
  for (let i = XP_LEVELS.length - 1; i >= 0; i--) {
    if (xp >= XP_LEVELS[i]) return i + 1;
  }
  return 1;
}

function xpForNextLevel(level) {
  return XP_LEVELS[level] || XP_LEVELS[XP_LEVELS.length - 1];
}

function showLevelUpToast(level) {
  const toast = document.createElement('div');
  toast.className = 'levelup-toast';
  toast.innerHTML = `⚡ LEVEL UP! You are now <strong>${LEVEL_NAMES[level-1] || 'Max'}</strong> — Level ${level}`;
  document.body.appendChild(toast);
  setTimeout(() => toast.classList.add('show'), 50);
  setTimeout(() => { toast.classList.remove('show'); setTimeout(() => toast.remove(), 400); }, 3000);
}

// ── STICKY NOTES ─────────────────────────────────────────────────────────────

function addStickyGoal() {
  const inp = document.getElementById('sticky-goal-input');
  const text = inp?.value?.trim();
  if (!text) return;
  DB.sticky = DB.sticky || { goals: [], quote: '', notes: '' };
  DB.sticky.goals.push({ id: uid(), text, done: false });
  inp.value = '';
  saveData(); renderHome();
}

function toggleStickyGoal(idx, val) {
  DB.sticky.goals[idx].done = val;
  if (val) addXP(5, 'completed daily goal');
  saveData(); renderHome();
}

function deleteStickyGoal(idx) {
  DB.sticky.goals.splice(idx, 1);
  saveData(); renderHome();
}

function saveStickyQuote() {
  const val = document.getElementById('sticky-quote-input')?.value || '';
  DB.sticky = DB.sticky || { goals: [], quote: '', notes: '' };
  DB.sticky.quote = val;
  saveData();
}

function saveStickyNotes() {
  const val = document.getElementById('sticky-notes-input')?.value || '';
  DB.sticky = DB.sticky || { goals: [], quote: '', notes: '' };
  DB.sticky.notes = val;
  saveData();
}

function clearDoneGoals() {
  if (!DB.sticky) return;
  DB.sticky.goals = DB.sticky.goals.filter(g => !g.done);
  saveData(); renderHome();
}

// ── WEEK FOCUS ───────────────────────────────────────────────────────────────

function addWeekFocus() {
  const inp = document.getElementById('week-focus-input');
  const text = inp?.value?.trim();
  if (!text) return;
  DB.weekFocus = DB.weekFocus || [];
  if (DB.weekFocus.length >= 7) return;
  DB.weekFocus.push({ id: uid(), text, done: false });
  inp.value = '';
  saveData(); renderHome();
}

function toggleWeekFocus(idx, val) {
  DB.weekFocus[idx].done = val;
  saveData(); renderHome();
}

function deleteWeekFocus(idx) {
  DB.weekFocus.splice(idx, 1);
  saveData(); renderHome();
}

// ── GITHUB WIDGET ────────────────────────────────────────────────────────────

// The stats are read from the GitHub API now — see github.js. Hand-entered
// numbers recorded what you remembered rather than what you did.

// ── JOURNAL ──────────────────────────────────────────────────────────────────

function openAddJournalEntry() {
  const moods = ['🔥 Grind','😤 Frustrated','😌 Calm','⚡ Energized','😴 Tired','🎯 Focused','🤯 Overwhelmed','✨ Inspired'];
  openModal('NEW ENTRY', `
    <label>Title (optional)</label>
    <input type="text" id="m-jtitle" class="cp-input" placeholder="What's on your mind?">
    <label>Mood</label>
    <select id="m-mood" class="cp-select">
      ${moods.map(m => `<option value="${m}">${m}</option>`).join('')}
    </select>
    <label>Entry</label>
    <textarea id="m-jbody" class="cp-textarea" style="min-height:200px" placeholder="Brain dump it all here..."></textarea>`,
    () => {
      const body = document.getElementById('m-jbody')?.value?.trim();
      if (!body) return;
      DB.journal = DB.journal || [];
      DB.journal.unshift({
        id: uid(),
        title: mVal('m-jtitle'),
        mood: mVal('m-mood'),
        body,
        date: today(),
        ts: Date.now()
      });
      addXP(10, 'wrote journal entry');
      saveData(); renderJournal(); closeModalDirect();
    }, 'SAVE ENTRY');
}

function editJournalEntry(idx) {
  const e = DB.journal[idx];
  const moods = ['🔥 Grind','😤 Frustrated','😌 Calm','⚡ Energized','😴 Tired','🎯 Focused','🤯 Overwhelmed','✨ Inspired'];
  openModal('EDIT ENTRY', `
    <label>Title</label>
    <input type="text" id="m-jtitle" class="cp-input" value="${escHtml(e.title||'')}">
    <label>Mood</label>
    <select id="m-mood" class="cp-select">
      ${moods.map(m => `<option value="${m}" ${e.mood===m?'selected':''}>${m}</option>`).join('')}
    </select>
    <label>Entry</label>
    <textarea id="m-jbody" class="cp-textarea" style="min-height:200px">${escHtml(e.body)}</textarea>`,
    () => {
      e.title = mVal('m-jtitle');
      e.mood  = mVal('m-mood');
      e.body  = document.getElementById('m-jbody')?.value?.trim() || e.body;
      saveData(); renderJournal(); closeModalDirect();
    }, 'UPDATE');
}

function deleteJournalEntry(idx) {
  if (!confirm('Delete this entry?')) return;
  DB.journal.splice(idx, 1); saveData(); renderJournal();
}

function toggleJournalExpand(idx) {
  const el = document.getElementById(`journal-body-${idx}`);
  const btn = document.getElementById(`journal-expand-${idx}`);
  if (!el) return;
  const isExpanded = el.style.display !== 'none';
  el.style.display = isExpanded ? 'none' : 'block';
  if (btn) btn.textContent = isExpanded ? '▼ read more' : '▲ collapse';
}

// ── SETTINGS ─────────────────────────────────────────────────────────────────

function saveSettings() {
  DB.settings = DB.settings || {};
  DB.settings.profileName   = document.getElementById('set-name')?.value?.trim()   || 'Dev';
  DB.settings.profileAvatar = document.getElementById('set-avatar')?.value?.trim() || '🧑‍💻';
  DB.settings.neonBorders   = document.getElementById('set-neon-borders')?.checked  ?? true;
  DB.settings.animations    = document.getElementById('set-animations')?.checked    ?? true;
  DB.settings.sfx           = document.getElementById('set-sfx')?.checked           ?? false;

  // Section renames
  DB.settings.labels = DB.settings.labels || {};
  ['dsa','books','learning','projects','skills','research','later','journal'].forEach(key => {
    const el = document.getElementById(`set-label-${key}`);
    if (el) DB.settings.labels[key] = el.value.trim() || key;
  });

  if (DB.profile) {
    DB.profile.name   = DB.settings.profileName;
    DB.profile.avatar = DB.settings.profileAvatar;
  }

  applySettings();
  saveData();

  const btn = document.getElementById('settings-save-btn');
  if (btn) { btn.textContent = '[ ✓ SAVED ]'; setTimeout(() => btn.textContent = '[ SAVE SETTINGS ]', 1500); }
}

// The redirect fragment is consumed by authBoot before the app renders, so
// there is nothing left to capture here — this only warms the guild cache.
function guildBoot() {
  renderAuthStrip();
  if (GuildAPI.refresh) {
    Promise.resolve(GuildAPI.refresh())
      .then(function () { renderAuthStrip(); if (currentTab === 'guild') renderGuild(); })
      .catch(function (e) { console.warn('Guild refresh failed', e); });
  }
}

function applySettings() {
  const s = DB.settings || {};

  // Apply neon borders
  document.body.classList.toggle('no-neon-borders', !s.neonBorders);
  document.body.classList.toggle('no-animations',   !s.animations);

  // Apply section labels to nav
  const labels = s.labels || {};
  document.querySelectorAll('.nav-btn[data-tab]').forEach(btn => {
    const key = btn.dataset.tab;
    if (labels[key]) btn.textContent = labels[key];
  });
}

// ── INIT ─────────────────────────────────────────────────────────────────────

// Everything the app needs before its first render, once an account's document
// has been loaded. authBoot calls this; nothing else should.
function startApp() {
  // Fields the tracker document may predate.
  if (!DB.profile) DB.profile = { name: 'Dev', avatar: '🧑‍💻', xp: 0, level: 1, joinDate: today() };
  if (!DB.sticky)  DB.sticky  = { goals: [], quote: '', notes: '' };
  if (!DB.weekFocus) DB.weekFocus = [];
  if (!DB.github)  DB.github  = { username: '', commits: 0, streak: 0, repos: 0, prs: 0 };
  if (!DB.journal) DB.journal = [];
  if (!DB.settings) DB.settings = { profileName: 'Dev', profileAvatar: '🧑‍💻', neonBorders: true, animations: true, sfx: false, labels: {} };

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Escape closes the modal; Tab stays inside it while it is open.
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && modalIsOpen()) closeModalDirect();
    else trapModalFocus(e);
  });

  // A pending debounced save must not die with the tab.
  window.addEventListener('pagehide', cloudFlushOnExit);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') cloudFlushOnExit();
  });

  applySettings();
  renderHome();
  guildBoot();
  githubBoot();
}

document.addEventListener('DOMContentLoaded', () => {
  // The gate decides whether startApp ever runs.
  authBoot().catch(err => {
    console.error('[devjourney] boot failed', err);
    const g = document.getElementById('auth-gate');
    if (g) {
      g.hidden = false;
      g.innerHTML = '<div class="auth-panel"><div class="auth-notice auth-notice-error" style="display:block">'
                  + escHtml(err.message || 'Could not start.') + '</div></div>';
    }
  });
});
// ── GUILD ACTIONS ────────────────────────────────────────────────────────────
// Every GuildAPI call is a promise (LocalGuild wraps its sync methods) so both
// backends drive the same handlers.

function guildToast(msg) {
  const t = document.createElement('div');
  t.className = 'levelup-toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

function guildSendLink() {
  const email = (document.getElementById('g-email') || {}).value || '';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) { guildToast('Enter a valid email'); return; }
  sbSendMagicLink(email.trim())
    .then(() => guildToast('Link sent — check ' + email.trim()))
    .catch(err => guildToast(err.message));
}

// Signing out is an account action now, not a guild one: it flushes any pending
// save, drops the session, and returns to the gate.
function guildSignOut() { authSignOut(); }

function guildSaveProfile() {
  const name = ((document.getElementById('g-name') || {}).value || '').trim();
  if (!name) { guildToast('Pick a name first'); return; }
  const cf = ((document.getElementById('g-cf') || {}).value || '').trim();
  Promise.resolve(GuildAPI.saveProfile({ name, cf }))
    .then(() => { closeModalDirect(); renderGuild(); renderAuthStrip(); guildToast('Saved'); })
    .catch(err => guildToast(err.message));
}

function guildEditProfile() {
  const me = GuildAPI.profile() || {};
  openModal('EDIT PROFILE', `
    <label>Display name</label>
    <input type="text" id="g-name" class="cp-input" maxlength="32" value="${escHtml(me.name || '')}">
    <label>Codeforces handle (optional)</label>
    <input type="text" id="g-cf" class="cp-input" maxlength="32" value="${escHtml(me.cf || '')}">`,
    guildSaveProfile);
}

function guildCreate() {
  const n = ((document.getElementById('g-new') || {}).value || '').trim();
  Promise.resolve(GuildAPI.createSquad(n || 'My Guild'))
    .then(() => { renderGuild(); guildToast('Guild created'); })
    .catch(err => guildToast(err.message));
}

function guildJoin() {
  const code = ((document.getElementById('g-code') || {}).value || '').trim();
  Promise.resolve(GuildAPI.joinSquad(code)).then(res => {
    if (res && res.ok === false) { guildToast(res.error); return; }
    renderGuild(); renderAuthStrip(); guildToast('Joined');
  }).catch(err => guildToast(err.message));
}

function guildLeave() {
  if (!confirm('Leave this guild? Your own progress is untouched.')) return;
  Promise.resolve(GuildAPI.leaveSquad())
    .then(() => { renderGuild(); guildToast('Left the guild'); })
    .catch(err => guildToast(err.message));
}

function guildTarget(delta) {
  Promise.resolve(GuildAPI.setTarget(GuildAPI.myTarget() + delta))
    .then(() => renderGuild())
    .catch(err => guildToast(err.message));
}

function guildCopyCode(code) {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(code).then(() => guildToast('Code copied'), () => guildToast('Could not copy'));
  } else guildToast('Code: ' + code);
}

// Solving in DSA feeds the guild board — no second place to enter anything.
function guildPushProgress() {
  if (GuildAPI.pushSolved) Promise.resolve(GuildAPI.pushSolved(doneToday().problems)).catch(function () {});
}

// ── GUILD DASHBOARD ACTIONS ───────────────────────────────────────────────────

function guildSetView(v) { window._guildView = v; renderGuild(); }

function guildAddGoal(period) {
  const inp = document.getElementById('goal-' + period);
  const text = inp && inp.value.trim();
  if (!text) { guildToast('Type a goal first'); return; }
  Promise.resolve(GuildAPI.addGoal(period, text))
    .then(() => renderGuild())
    .catch(err => guildToast(err.message));
}
function guildToggleGoal(id, done) {
  Promise.resolve(GuildAPI.toggleGoal(id, done)).then(() => renderGuild()).catch(e => guildToast(e.message));
}
function guildRemoveGoal(id) {
  Promise.resolve(GuildAPI.removeGoal(id)).then(() => renderGuild()).catch(e => guildToast(e.message));
}

function guildAddSolve() {
  openModal('LOG A PROBLEM', `
    <label>Problem title</label>
    <input type="text" id="sv-title" class="cp-input" placeholder="e.g. Two Sum" maxlength="160">
    <label>Difficulty</label>
    <select id="sv-diff" class="cp-select">
      <option value="easy">Easy</option>
      <option value="medium" selected>Medium</option>
      <option value="hard">Hard</option>
    </select>
    <label>Topic (optional)</label>
    <input type="text" id="sv-topic" class="cp-input" placeholder="e.g. Arrays, Graphs, DP" maxlength="40">
    <label>Link (optional)</label>
    <input type="url" id="sv-url" class="cp-input" placeholder="https://leetcode.com/problems/...">`,
    () => {
      const title = mVal('sv-title');
      if (!title) { guildToast('Give it a title'); return; }
      Promise.resolve(GuildAPI.addSolve({
        title, difficulty: mVal('sv-diff') || 'medium',
        topic: mVal('sv-topic'), url: mVal('sv-url'),
      })).then(res => {
        if (res && res.ok === false) { guildToast(res.error); return; }
        closeModalDirect(); renderGuild(); guildToast('Logged +1');
      }).catch(err => guildToast(err.message));
    }, 'ADD');
}
function guildRemoveSolve(id) {
  Promise.resolve(GuildAPI.removeSolve(id)).then(() => renderGuild()).catch(e => guildToast(e.message));
}

function guildAddResource() {
  const title  = (document.getElementById('res-title')  || {}).value || '';
  const answer = (document.getElementById('res-answer') || {}).value || '';
  const url    = (document.getElementById('res-url')    || {}).value || '';
  if (!title.trim()) { guildToast('Add a question or topic first'); return; }
  Promise.resolve(GuildAPI.addResource({ title, answer, url }))
    .then(() => renderGuild())
    .catch(err => guildToast(err.message));
}
function guildRemoveResource(id) {
  Promise.resolve(GuildAPI.removeResource(id)).then(() => renderGuild()).catch(e => guildToast(e.message));
}

// ── APP-WIDE AUTH STRIP ───────────────────────────────────────────────────────
// A persistent identity in the sidebar, visible from every tab. Personal
// tracking still works signed-out; signing in only powers the shared Guild.

// Reaching the app means being signed in, so this identifies the account rather
// than offering a way into one. DB.profile mirrors the profiles row and is
// populated before the first render, even while the guild cache is still warm.
function renderAuthStrip() {
  const el = document.getElementById('auth-strip');
  if (!el) return;
  const guildMe = GuildAPI.profile && GuildAPI.profile();
  const name    = (guildMe && guildMe.name) || (DB.profile && DB.profile.name) || 'You';
  const avatar  = (DB.profile && DB.profile.avatarUrl) || '';
  el.innerHTML = `
    <button class="auth-me" onclick="switchTab('profile')" title="Open your profile">
      ${avatar
        ? `<img src="${safeUrl(avatar)}" alt="" class="avatar avatar-sm auth-avatar-img">`
        : `<span class="avatar avatar-sm">${escHtml(initialsOf(name))}</span>`}
      <span class="auth-name">${escHtml(name)}</span>
    </button>`;
}

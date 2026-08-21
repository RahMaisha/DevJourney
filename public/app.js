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
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  const tab = document.getElementById('tab-' + name);
  if (tab) tab.classList.add('active');
  const nav = document.querySelector(`[data-tab="${name}"]`);
  if (nav) nav.classList.add('active');
  currentTab = name;
  if (RENDERS[name]) RENDERS[name]();
}

// ── MODAL ────────────────────────────────────────────────────────────────────

let _modalConfirmFn = null;

function openModal(title, bodyHtml, confirmFn, confirmLabel = 'SAVE') {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = bodyHtml;
  document.getElementById('modal-confirm').textContent = `[ ${confirmLabel} ]`;
  _modalConfirmFn = confirmFn;
  document.getElementById('modal-confirm').onclick = confirmFn;
  document.getElementById('modal-overlay').classList.remove('hidden');
  setTimeout(() => {
    const first = document.querySelector('#modal-body input, #modal-body textarea, #modal-body select');
    if (first) first.focus();
  }, 50);
}

function closeModal(e) {
  if (e && e.target === document.getElementById('modal-overlay')) closeModalDirect();
}

function closeModalDirect() {
  document.getElementById('modal-overlay').classList.add('hidden');
  _modalConfirmFn = null;
}

function mVal(id) { return document.getElementById(id)?.value?.trim() || ''; }

// ── EXPORT ───────────────────────────────────────────────────────────────────

function exportData() {
  const blob = new Blob([JSON.stringify(DB, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = 'devjourney-backup.json'; a.click();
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
      DB.neet.push({ id: uid(), cat: name, total: parseInt(mVal('m-total')) || 5, solved: 0, color: '#b44bff' });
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

function openAddProjectImage(idx) {
  openModal('ATTACH IMAGE', `
    <label>Image label</label>
    <input type="text" id="m-imgname" class="cp-input" placeholder="e.g. Wireframe v1">
    <label>Select image file</label>
    <input type="file" id="m-imgfile" accept="image/*" class="cp-input" style="padding:6px">
    <div id="m-imgpreview" style="margin-top:8px"></div>`,
    () => {
      const file = document.getElementById('m-imgfile')?.files?.[0];
      if (!file) return;
      const name = mVal('m-imgname') || file.name;
      const reader = new FileReader();
      reader.onload = e => {
        if (!DB.projects[idx].images) DB.projects[idx].images = [];
        DB.projects[idx].images.push({ id: uid(), name, data: e.target.result });
        DB.projects[idx].updatedAt = new Date().toISOString();
        saveData(); closeModalDirect(); renderProjects();
      };
      reader.readAsDataURL(file);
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
  openModal(escHtml(img.name), `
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

function editSkill(key, idx) {
  const s = DB.skills[key][idx];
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

function deleteSkill(key, idx) {
  if (!confirm('Delete this skill?')) return;
  DB.skills[key].splice(idx, 1); saveData(); renderSkills();
}

function moveSkill(key, idx, dir) {
  const arr = DB.skills[key], ni = idx + dir;
  if (ni < 0 || ni >= arr.length) return;
  [arr[idx], arr[ni]] = [arr[ni], arr[idx]];
  saveData(); renderSkills();
}

function updateSkillLevel(key, idx, val) {
  DB.skills[key][idx].level = parseInt(val);
  const el = document.getElementById(`skill-pct-${key}-${idx}`);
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

function saveGithubStats() {
  DB.github = DB.github || {};
  DB.github.username   = document.getElementById('gh-username')?.value?.trim() || '';
  DB.github.commits    = parseInt(document.getElementById('gh-commits')?.value) || 0;
  DB.github.streak     = parseInt(document.getElementById('gh-streak')?.value)  || 0;
  DB.github.repos      = parseInt(document.getElementById('gh-repos')?.value)   || 0;
  DB.github.prs        = parseInt(document.getElementById('gh-prs')?.value)     || 0;
  DB.github.updatedAt  = today();
  saveData(); renderHome();
}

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

// A magic-link click returns with tokens in the URL fragment.
function guildBoot() {
  if (typeof supabaseConfigured === 'function' && supabaseConfigured()
      && typeof sbCaptureRedirect === 'function' && sbCaptureRedirect()) {
    guildToast('Signed in');
  }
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

document.addEventListener('DOMContentLoaded', () => {
  // Migrate existing learning items
  (DB.learning || []).forEach(phase => {
    (phase.items || []).forEach(item => {
      if (!item.miniTasks) item.miniTasks = [];
    });
  });

  // Init profile if missing
  if (!DB.profile) DB.profile = { name: 'Dev', avatar: '🧑‍💻', xp: 0, level: 1, joinDate: today() };
  if (!DB.sticky)  DB.sticky  = { goals: [], quote: '', notes: '' };
  if (!DB.weekFocus) DB.weekFocus = [];
  if (!DB.github)  DB.github  = { username: '', commits: 0, streak: 0, repos: 0, prs: 0 };
  if (!DB.journal) DB.journal = [];
  if (!DB.settings) DB.settings = { profileName: 'Dev', profileAvatar: '🧑‍💻', neonBorders: true, animations: true, sfx: false, labels: {} };

  // Wire nav buttons
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Escape closes modal
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModalDirect();
  });

  applySettings();
  renderHome();
  guildBoot();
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

function guildSignOut() {
  Promise.resolve(sbSignOut())
    .then(() => GuildAPI.refresh())
    .then(() => { renderGuild(); renderAuthStrip(); guildToast('Signed out'); });
}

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

function renderAuthStrip() {
  const el = document.getElementById('auth-strip');
  if (!el) return;
  const signedIn = GuildAPI.signedIn && GuildAPI.signedIn();
  const me = GuildAPI.profile && GuildAPI.profile();
  if (signedIn && me && me.name) {
    el.innerHTML = `
      <div class="auth-me" onclick="switchTab('guild')" title="Open Guild">
        <div class="avatar avatar-sm">${escHtml(initialsOf(me.name))}</div>
        <span class="auth-name">${escHtml(me.name)}</span>
      </div>`;
  } else if (guildIsLocal && guildIsLocal()) {
    el.innerHTML = `<button class="auth-signin" onclick="switchTab('guild')">Set up profile</button>`;
  } else {
    el.innerHTML = `<button class="auth-signin" onclick="switchTab('guild')">Sign in</button>`;
  }
}

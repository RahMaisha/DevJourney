// ── DATA LAYER ────────────────────────────────────────────────────────────────

const DEFAULT_DATA = {
  neet: [
    { id: 'arr',  cat: 'Arrays & Hashing',          total: 9,  solved: 0, color: '#b44bff' },
    { id: 'tp',   cat: 'Two Pointers',               total: 5,  solved: 0, color: '#00f5ff' },
    { id: 'sw',   cat: 'Sliding Window',             total: 6,  solved: 0, color: '#ff2d78' },
    { id: 'stk',  cat: 'Stack',                      total: 7,  solved: 0, color: '#ffd60a' },
    { id: 'bs',   cat: 'Binary Search',              total: 7,  solved: 0, color: '#39ff14' },
    { id: 'll',   cat: 'Linked List',                total: 11, solved: 0, color: '#b44bff' },
    { id: 'tree', cat: 'Trees',                      total: 15, solved: 0, color: '#00f5ff' },
    { id: 'trie', cat: 'Tries',                      total: 3,  solved: 0, color: '#ff2d78' },
    { id: 'heap', cat: 'Heap / Priority Queue',      total: 7,  solved: 0, color: '#ffd60a' },
    { id: 'bt',   cat: 'Backtracking',               total: 9,  solved: 0, color: '#39ff14' },
    { id: 'gr',   cat: 'Graphs',                     total: 13, solved: 0, color: '#b44bff' },
    { id: 'ag',   cat: 'Advanced Graphs',            total: 6,  solved: 0, color: '#00f5ff' },
    { id: 'dp1',  cat: '1-D Dynamic Programming',   total: 12, solved: 0, color: '#ff2d78' },
    { id: 'dp2',  cat: '2-D Dynamic Programming',   total: 11, solved: 0, color: '#ffd60a' },
    { id: 'grdy', cat: 'Greedy',                     total: 8,  solved: 0, color: '#39ff14' },
    { id: 'intv', cat: 'Intervals',                  total: 6,  solved: 0, color: '#b44bff' },
    { id: 'math', cat: 'Math & Geometry',            total: 8,  solved: 0, color: '#00f5ff' },
    { id: 'bit',  cat: 'Bit Manipulation',           total: 7,  solved: 0, color: '#ff2d78' },
  ],

  books: [
    { id: 'b1', title: 'Clean Code', author: 'Robert C. Martin', total: 431, read: 0, notes: '', branches: [] },
    { id: 'b2', title: 'The Pragmatic Programmer', author: 'Hunt & Thomas', total: 352, read: 0, notes: '', branches: [] },
    { id: 'b3', title: 'Designing Data-Intensive Apps', author: 'Martin Kleppmann', total: 562, read: 0, notes: '', branches: [] },
  ],

  learning: [
    { id: 'ph1', phase: 'Phase 1 — Foundations', expanded: true, items: [
      { id: 'l1', name: 'Computer science basics (binary, memory, how computers work)', done: false, priority: 0, branches: [] },
      { id: 'l2', name: 'Terminal / command line (bash, navigation, file ops)', done: false, priority: 1, branches: [] },
      { id: 'l3', name: 'Git & version control (commits, branches, merge, rebase)', done: false, priority: 2, branches: [] },
      { id: 'l4', name: 'Basic networking (HTTP, DNS, TCP/IP, ports, HTTPS)', done: false, priority: 3, branches: [] },
      { id: 'l5', name: 'Data structures & algorithms (Neetcode 150)', done: false, priority: 4, branches: [] },
    ]},
    { id: 'ph2', phase: 'Phase 2 — A Programming Language', expanded: true, items: [
      { id: 'l6', name: 'Python — scripting, OOP, standard library', done: false, priority: 0, branches: [] },
      { id: 'l7', name: 'JavaScript — ES6+, async/await, closures, event loop', done: false, priority: 1, branches: [] },
      { id: 'l8', name: 'TypeScript — types, interfaces, generics', done: false, priority: 2, branches: [] },
    ]},
    { id: 'ph3', phase: 'Phase 3 — Frontend', expanded: true, items: [
      { id: 'l9',  name: 'HTML & CSS fundamentals (layouts, flexbox, grid)', done: false, priority: 0, branches: [] },
      { id: 'l10', name: 'React — components, hooks, state management', done: false, priority: 1, branches: [] },
      { id: 'l11', name: 'Browser DevTools & debugging', done: false, priority: 2, branches: [] },
      { id: 'l12', name: 'REST APIs — fetch, axios, JSON handling', done: false, priority: 3, branches: [] },
    ]},
    { id: 'ph4', phase: 'Phase 4 — Backend', expanded: true, items: [
      { id: 'l13', name: 'Node.js / Express (or Django / FastAPI)', done: false, priority: 0, branches: [] },
      { id: 'l14', name: 'SQL databases — PostgreSQL / SQLite', done: false, priority: 1, branches: [] },
      { id: 'l15', name: 'NoSQL — MongoDB or Redis basics', done: false, priority: 2, branches: [] },
      { id: 'l16', name: 'Authentication — sessions, JWT, OAuth', done: false, priority: 3, branches: [] },
      { id: 'l17', name: 'Building & consuming REST APIs end-to-end', done: false, priority: 4, branches: [] },
    ]},
    { id: 'ph5', phase: 'Phase 5 — DevOps & Tooling', expanded: false, items: [
      { id: 'l18', name: 'Linux system basics', done: false, priority: 0, branches: [] },
      { id: 'l19', name: 'Docker — containers, images, volumes, compose', done: false, priority: 1, branches: [] },
      { id: 'l20', name: 'CI/CD — GitHub Actions basics', done: false, priority: 2, branches: [] },
      { id: 'l21', name: 'Cloud fundamentals (AWS / GCP / Azure — pick one)', done: false, priority: 3, branches: [] },
      { id: 'l22', name: 'Environment management (.env, secrets, configs)', done: false, priority: 4, branches: [] },
    ]},
    { id: 'ph6', phase: 'Phase 6 — Engineering Practices', expanded: false, items: [
      { id: 'l23', name: 'Writing clean, readable, maintainable code', done: false, priority: 0, branches: [] },
      { id: 'l24', name: 'Testing — unit, integration (pytest or Jest)', done: false, priority: 1, branches: [] },
      { id: 'l25', name: 'Code review practices & contributing to PRs', done: false, priority: 2, branches: [] },
      { id: 'l26', name: 'System design basics', done: false, priority: 3, branches: [] },
      { id: 'l27', name: 'Reading documentation & technical specs', done: false, priority: 4, branches: [] },
    ]},
  ],

  // ── PROJECTS: P.A.R.A enhanced schema ─────────────────────────────────────
  // Each project now has:
  //   todos[]      – task items with sub-tasks, assignee, due date, priority
  //   notes        – rich markdown-like text notes
  //   images[]     – base64 or data-url stored images
  //   links[]      – external resource links with label
  //   tags[]       – free-form colour tags
  //   area         – PARA area (Projects / Areas / Resources / Archive)
  //   goal         – one-line north-star goal
  //   dueDate      – target completion
  //   updatedAt    – ISO timestamp
  projects: [
    {
      id: 'p1', name: 'Personal Portfolio Site', lang: 'HTML/CSS/JS',
      stage: 'wip', priority: 'high', area: 'Projects',
      desc: 'Showcase projects & resume to potential employers.',
      goal: 'Land my first dev job by having a polished online presence.',
      repo: '', dueDate: '', updatedAt: new Date().toISOString(),
      tags: ['frontend', 'career'],
      notes: '## Goals\n- Clean, fast, responsive design\n- Projects section with live demos\n- Blog section later\n\n## Design inspiration\n- Linear.app aesthetic\n- Dark theme with accent colour',
      images: [],
      links: [
        { id: 'lk1', label: 'Vercel Deploy', url: 'https://vercel.com' },
        { id: 'lk2', label: 'Design Inspo', url: 'https://dribbble.com' }
      ],
      todos: [
        { id: 't1', text: 'Add projects section', done: false, priority: 'high', dueDate: '', subtasks: [] },
        { id: 't2', text: 'Write about me content', done: false, priority: 'mid', dueDate: '', subtasks: [] },
        { id: 't3', text: 'Deploy to Vercel', done: false, priority: 'high', dueDate: '', subtasks: [
          { id: 'st1', text: 'Set up custom domain', done: false },
          { id: 'st2', text: 'Configure env vars', done: false },
        ]},
      ],
    },
    {
      id: 'p2', name: 'DSA Visualizer', lang: 'React',
      stage: 'idea', priority: 'high', area: 'Projects',
      desc: 'Visualize sorting & graph algorithms interactively.',
      goal: 'Build a tool that helps me and others understand algorithms visually.',
      repo: '', dueDate: '', updatedAt: new Date().toISOString(),
      tags: ['react', 'dsa', 'education'],
      notes: '## MVP Scope\n- Bubble, merge, quick sort\n- BFS / DFS on a grid\n- Dijkstra pathfinding',
      images: [], links: [],
      todos: [
        { id: 't4', text: 'Scaffold React app', done: false, priority: 'high', dueDate: '', subtasks: [] },
        { id: 't5', text: 'Build bubble sort animation', done: false, priority: 'mid', dueDate: '', subtasks: [] },
      ],
    },
    {
      id: 'p3', name: 'CLI Task Manager', lang: 'Python',
      stage: 'wip', priority: 'mid', area: 'Projects',
      desc: 'Personal to-do manager from terminal.',
      goal: 'Replace manual note-taking with a fast CLI workflow.',
      repo: '', dueDate: '', updatedAt: new Date().toISOString(),
      tags: ['python', 'cli', 'productivity'],
      notes: '',
      images: [], links: [],
      todos: [
        { id: 't6', text: 'Add recurring tasks feature', done: false, priority: 'mid', dueDate: '', subtasks: [] },
        { id: 't7', text: 'Export to JSON/CSV', done: false, priority: 'low', dueDate: '', subtasks: [] },
      ],
    },
  ],

  skills: {
    job: [
      { id: 's1', name: 'Data Structures & Algorithms', level: 20, note: 'Neetcode 150 in progress', priority: 0 },
      { id: 's2', name: 'System Design',                level: 5,  note: 'After DSA solid',         priority: 1 },
      { id: 's3', name: 'React + TypeScript',           level: 40, note: 'Build projects to level up', priority: 2 },
      { id: 's4', name: 'Node.js / Backend APIs',       level: 30, note: 'REST API project ongoing', priority: 3 },
      { id: 's5', name: 'SQL / PostgreSQL',             level: 25, note: 'Practice with real queries', priority: 4 },
      { id: 's6', name: 'Docker & Containers',          level: 10, note: 'Phase 5 fundamentals',     priority: 5 },
      { id: 's7', name: 'Git advanced (rebase, squash)', level: 45, note: 'Daily practice',          priority: 6 },
      { id: 's8', name: 'Technical Interview Prep',     level: 15, note: 'Leetcode + mock interviews', priority: 7 },
    ],
    personal: [
      { id: 'sp1', name: 'Open Source Contributions',  level: 5,  note: 'Find a good first issue',  priority: 0 },
      { id: 'sp2', name: 'Reading Research Papers',     level: 15, note: 'Research tab',             priority: 1 },
      { id: 'sp3', name: 'Building Side Projects',      level: 50, note: 'Projects tab',             priority: 2 },
      { id: 'sp4', name: 'Technical Writing / Blogs',   level: 0,  note: 'Dev.to or personal blog',  priority: 3 },
      { id: 'sp5', name: 'Rust Programming Language',   level: 5,  note: 'Systems programming',      priority: 4 },
    ]
  },

  research: [
    { id: 'r1', title: 'Attention Is All You Need', authors: 'Vaswani et al.', status: 'reading', url: 'https://arxiv.org/abs/1706.03762', notes: 'Understanding self-attention & positional encoding', priority: 0, branches: [] },
    { id: 'r2', title: 'MapReduce: Simplified Data Processing on Large Clusters', authors: 'Dean & Ghemawat, Google', status: 'to_read', url: '', notes: 'Foundational distributed systems paper', priority: 1, branches: [] },
    { id: 'r3', title: 'The Google File System', authors: 'Ghemawat et al.', status: 'to_read', url: '', notes: 'GFS architecture — great for system design prep', priority: 2, branches: [] },
    { id: 'r4', title: 'Bitcoin: A Peer-to-Peer Electronic Cash System', authors: 'Satoshi Nakamoto', status: 'done', url: 'https://bitcoin.org/bitcoin.pdf', notes: 'Classic whitepaper, readable and foundational', priority: 3, branches: [] },
  ],

  later: [
    { id: 'la1',  name: 'Rust Programming Language',      why: 'Systems programming, memory safety without GC', done: false, priority: 0 },
    { id: 'la2',  name: 'Go (Golang)',                    why: 'Backend services, concurrency, very employable', done: false, priority: 1 },
    { id: 'la3',  name: 'Kubernetes',                     why: 'Container orchestration, after Docker is solid', done: false, priority: 2 },
    { id: 'la4',  name: 'WebAssembly (WASM)',             why: 'Near-native browser performance',               done: false, priority: 3 },
    { id: 'la5',  name: 'Compiler Design / Interpreters', why: 'Build Your Own Interpreter', done: false, priority: 4 },
    { id: 'la6',  name: 'Operating Systems deep dive',    why: 'OSTEP book — once fundamentals are solid',     done: false, priority: 5 },
    { id: 'la7',  name: 'Distributed Systems (MIT 6.824)', why: 'After backend experience, highly respected', done: false, priority: 6 },
    { id: 'la8',  name: 'Machine Learning fundamentals',  why: 'Andrew Ng Coursera', done: false, priority: 7 },
    { id: 'la9',  name: 'GraphQL',                        why: 'Alternative to REST APIs, widely used in industry', done: false, priority: 8 },
    { id: 'la10', name: 'WebSockets & Real-time apps',    why: 'Chat apps, live dashboards, multiplayer',      done: false, priority: 9 },
    { id: 'la11', name: 'Microservices Architecture',     why: 'After monolith experience',                    done: false, priority: 10 },
    { id: 'la12', name: 'Blockchain / Smart Contracts',   why: 'Solidity if Web3 interests you',              done: false, priority: 11 },
  ],

  logs: {},
};

function loadData() {
  try {
    const raw = localStorage.getItem('devjourney_v4');
    if (!raw) return JSON.parse(JSON.stringify(DEFAULT_DATA));
    const saved = JSON.parse(raw);
    const base  = JSON.parse(JSON.stringify(DEFAULT_DATA));
    Object.keys(saved).forEach(k => { base[k] = saved[k]; });
    return base;
  } catch(e) { return JSON.parse(JSON.stringify(DEFAULT_DATA)); }
}

function saveData() { localStorage.setItem('devjourney_v4', JSON.stringify(DB)); }

const DB = loadData();

// ── helpers ──────────────────────────────────────────────────────────────────
function uid()        { return Math.random().toString(36).slice(2, 9); }
// toISOString() returns UTC. At UTC+6 that filed every log between midnight
// and 6am under the previous day, quietly breaking streaks. Use the local
// calendar date instead.
function dateStr(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function today()      { return dateStr(new Date()); }
function todayStr()   { return today(); }

function logsOn(date) { return (DB.logs && DB.logs[date]) || []; }
function loggedToday(){ return logsOn(today()).length; }
function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
function pct(n, d)    { return d > 0 ? Math.round((n / d) * 100) : 0; }
function formatDate(iso) {
  const [y, m, dd] = iso.split('-').map(Number);
  const d = new Date(y, m - 1, dd);
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}
function escHtml(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function getTotalNeetSolved()   { return DB.neet.reduce((s, c) => s + c.solved, 0); }
function getTotalLearningDone() {
  let done = 0, total = 0;
  DB.learning.forEach(p => p.items.forEach(i => { total++; if (i.done) done++; }));
  return { done, total };
}
function getProjectsDone()  { return DB.projects.filter(p => p.stage === 'done').length; }
function getStreak() {
  let streak = 0; const d = new Date();
  while (true) {
    const key = dateStr(d);
    if (DB.logs[key]?.length) { streak++; d.setDate(d.getDate()-1); } else break;
  }
  return streak;
}
function getTotalLogsThisWeek() {
  let count = 0;
  for (let i=0; i<7; i++) { const d=new Date(); d.setDate(d.getDate()-i); if(DB.logs[dateStr(d)]) count+=DB.logs[dateStr(d)].length; }
  return count;
}
// Ensure a project has all new fields (migration)
function migrateProject(p) {
  if (!p.area)       p.area      = 'Projects';
  if (!p.goal)       p.goal      = '';
  if (!p.dueDate)    p.dueDate   = '';
  if (!p.notes)      p.notes     = '';
  if (!p.images)     p.images    = [];
  if (!p.links)      p.links     = [];
  if (!p.tags)       p.tags      = [];
  if (!p.updatedAt)  p.updatedAt = new Date().toISOString();
  // migrate todos to new format
  (p.todos||[]).forEach(t => {
    if (!t.priority)  t.priority = 'mid';
    if (!t.dueDate)   t.dueDate  = '';
    if (!t.subtasks)  t.subtasks = [];
  });
  return p;
}
DB.projects = DB.projects.map(migrateProject);

// Game-layer state
DB.logs       = DB.logs       || {};
DB.dayBase    = DB.dayBase    || null;
DB.questBonus = DB.questBonus || {};
DB.guild      = DB.guild      || { profile: null, squad: null, target: 3 };

// Migrate learning items to support miniTasks
DB.learning.forEach(phase => {
  phase.items.forEach(item => {
    if (!item.miniTasks) item.miniTasks = [];
    // miniTask shape: { id, type, title, source, progress, total, unit, done }
  });
});
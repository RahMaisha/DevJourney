// ── CLOUD SYNC ────────────────────────────────────────────────────────────────
// The tracker now lives in the account, not the browser. This file is the seam
// between the two.
//
// THE ONE CONSTRAINT THAT SHAPED EVERYTHING HERE
//
// About two hundred call sites do `DB.something = x; saveData();` synchronously,
// inside click handlers, and they are correct. Making them all async to await a
// network round trip would have meant rewriting every one of them and would have
// made the app feel worse — a checkbox that waits for Supabase before it ticks
// is a worse checkbox.
//
// So `DB` stays exactly what it was: a plain object, mutated synchronously.
// What changed is what happens after:
//
//   1. localStorage is written immediately, as a per-account cache. The app is
//      never waiting on a network to feel responsive, and it still works with
//      the connection down.
//   2. A debounced push sends the document to Supabase a moment later.
//
// `DB` is declared `const` in data.js, so hydration replaces its *contents*
// rather than the binding — every closure holding a reference keeps working.

const CLOUD_DEBOUNCE_MS = 1500;   // typing settles before a push
const CLOUD_RETRY_MS    = 8000;   // after a failed push

let _cloudRev      = 0;       // rev we loaded; sent back to detect other devices
let _cloudTimer    = null;
let _cloudInFlight = false;
let _cloudDirty    = false;
let _cloudConflict = false;   // stop pushing until the user chooses
let _cloudStatus   = 'idle';  // idle | saving | saved | offline | conflict | error

// ── PER-ACCOUNT LOCAL CACHE ──────────────────────────────────────────────────
// Two accounts on one browser must not read each other's cache, so the key
// carries the user id. The old single-key value is treated as belonging to
// whoever signs in first and is imported once — see cloudHydrate.

let _cloudUserId = null;

function cloudCacheKey(uid) {
  return `${STORAGE_KEY}:${uid || _cloudUserId || 'anon'}`;
}

function cloudReadCache() {
  try {
    const raw = localStorage.getItem(cloudCacheKey());
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

function cloudWriteCache() {
  try {
    localStorage.setItem(cloudCacheKey(), JSON.stringify(DB));
    return true;
  } catch (e) {
    return false;   // saveData surfaces quota; this is only the cache half
  }
}

// ── STATUS ───────────────────────────────────────────────────────────────────

function cloudStatus() { return _cloudStatus; }

function cloudSetStatus(s) {
  if (_cloudStatus === s) return;
  _cloudStatus = s;
  const el = document.getElementById('sync-chip');
  if (!el) return;
  const copy = {
    idle:     '',
    saving:   'Saving…',
    saved:    'Saved',
    offline:  'Offline — saved on this device',
    conflict: 'Saved elsewhere — tap to resolve',
    error:    'Not saved — tap to retry',
  };
  el.textContent = copy[s] || '';
  el.className = 'sync-chip sync-' + s;
  el.hidden = !copy[s];

  // Conflict and error both stop the push loop, and the dialog can be
  // dismissed. Without a way back in, the app would sit there never saving
  // again and never saying why — so the chip becomes the way back.
  const actionable = (s === 'conflict' || s === 'error');
  el.classList.toggle('sync-actionable', actionable);
  el.onclick = actionable
    ? () => { if (_cloudStatus === 'conflict') cloudShowConflict(); else cloudPush(false); }
    : null;
  el.setAttribute('role', actionable ? 'button' : 'status');
  if (actionable) el.setAttribute('tabindex', '0'); else el.removeAttribute('tabindex');
  el.onkeydown = actionable
    ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.onclick(); } }
    : null;
}

// ── HYDRATE ──────────────────────────────────────────────────────────────────
// Replace DB's contents in place. Order of preference:
//   1. the account's document, if the server has one with content
//   2. this browser's cache for that account
//   3. the seed defaults
// Whatever wins is run through the migration chain before the app sees it.

function cloudReplaceDB(next) {
  Object.keys(DB).forEach(k => { delete DB[k]; });
  Object.assign(DB, next);
}

function cloudDocIsEmpty(d) {
  return !d || typeof d !== 'object' || Object.keys(d).length === 0;
}

async function cloudHydrate(uid) {
  _cloudUserId = uid;

  let remote = null;
  try {
    const rows = await sbRest(`tracker_state?user_id=eq.${uid}&select=data,schema_version,rev`);
    remote = rows && rows[0];
    _cloudRev = (remote && Number(remote.rev)) || 0;
  } catch (e) {
    // Offline, or the table is not there yet. Fall through to the cache.
    console.warn('[devjourney] could not load from the cloud:', e.message);
  }

  const cached = cloudReadCache();

  // Only two sources, in this order: the account, then this browser's cache of
  // that same account. Data left by the pre-account build is deliberately not
  // adopted — it belongs to no account, so there is no correct account to put
  // it in, and guessing would hand one person's tracker to whoever signs in
  // first on a shared browser.
  let chosen;
  if (remote && !cloudDocIsEmpty(remote.data)) chosen = remote.data;
  else if (cached)                             chosen = cached;
  else                                         chosen = null;

  const base = JSON.parse(JSON.stringify(DEFAULT_DATA));
  if (chosen) Object.keys(chosen).forEach(k => { base[k] = chosen[k]; });
  migrate(base);
  cloudReplaceDB(base);

  cloudWriteCache();

  // If the account had nothing and we brought something up from this browser,
  // push it now so the other devices see it.
  if ((!remote || cloudDocIsEmpty(remote.data)) && chosen) {
    _cloudRev = 0;              // force: there is nothing to conflict with
    await cloudPush(true);
  }
  return true;
}

// ── PUSH ─────────────────────────────────────────────────────────────────────

function cloudDeviceLabel() {
  const ua = navigator.userAgent;
  const br = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome'
           : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS'
           : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS'
           : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${br} on ${os}` : br;
}

// Resolves true when the document is safely in the account, false when it is
// not. Callers that must know — import, reset — check it; the debounced
// autosave path ignores it and relies on the status chip instead.
async function cloudPush(force) {
  if (_cloudInFlight) { _cloudDirty = true; return false; }
  if (_cloudConflict && !force) return false;
  if (!sbLoadSession()) return false;

  _cloudInFlight = true;
  _cloudDirty = false;
  cloudSetStatus('saving');

  try {
    const rev = await sbRpc('save_tracker', {
      new_data:     DB,
      new_version:  SCHEMA_VERSION,
      expected_rev: force ? 0 : _cloudRev,
      device:       cloudDeviceLabel(),
    });
    _cloudRev = Number(rev) || _cloudRev + 1;
    _cloudConflict = false;
    cloudSetStatus('saved');
    setTimeout(() => { if (_cloudStatus === 'saved') cloudSetStatus('idle'); }, 2000);
    return true;
  } catch (e) {
    const msg = e && e.message || '';
    if (/stale_rev/.test(msg)) {
      _cloudConflict = true;
      cloudSetStatus('conflict');
      cloudShowConflict();
    } else if (!navigator.onLine || /Failed to fetch|NetworkError/i.test(msg)) {
      cloudSetStatus('offline');
      setTimeout(cloudQueueSave, CLOUD_RETRY_MS);   // try again shortly
    } else {
      console.warn('[devjourney] cloud save failed:', msg);
      cloudSetStatus('error');
      setTimeout(cloudQueueSave, CLOUD_RETRY_MS);
    }
    return false;
  } finally {
    _cloudInFlight = false;
    if (_cloudDirty) cloudQueueSave();
  }
}

// Called by saveData on every change. Coalesces a burst of edits into one push.
function cloudQueueSave() {
  if (!sbLoadSession()) return;
  clearTimeout(_cloudTimer);
  _cloudTimer = setTimeout(() => cloudPush(false), CLOUD_DEBOUNCE_MS);
}

// A tab being closed will not wait for a debounce. Flush what is pending with
// a keepalive request, which the browser is allowed to finish after unload.
function cloudFlushOnExit() {
  if (_cloudStatus !== 'saving' && !_cloudTimer) return;
  clearTimeout(_cloudTimer);
  const s = sbLoadSession();
  if (!s || !s.access_token) return;
  try {
    fetch(`${SUPABASE_URL}/rest/v1/rpc/save_tracker`, {
      method: 'POST',
      keepalive: true,
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': 'Bearer ' + s.access_token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        new_data: DB, new_version: SCHEMA_VERSION,
        expected_rev: _cloudConflict ? 0 : _cloudRev,
        device: cloudDeviceLabel(),
      }),
    });
  } catch (e) { /* nothing useful to do on the way out */ }
}

// ── CONFLICT ─────────────────────────────────────────────────────────────────
// Two devices edited the same account. Never resolve this silently: show what
// each side holds and let the person choose.

async function cloudShowConflict() {
  let theirs = null;
  try {
    const rows = await sbRest(`tracker_state?user_id=eq.${_cloudUserId}&select=data,rev,updated_at,updated_by`);
    theirs = rows && rows[0];
  } catch (e) { /* shown below as unknown */ }

  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const count = (d) => d ? {
    logs:  d.logs ? Object.keys(d.logs).length : 0,
    dsa:   (d.neet || []).reduce((n, c) => n + (c.solved || 0), 0),
    proj:  (d.projects || []).length,
  } : { logs: 0, dsa: 0, proj: 0 };

  const mine = count(DB), other = count(theirs && theirs.data);
  const when = theirs && theirs.updated_at
    ? new Date(theirs.updated_at).toLocaleString()
    : 'recently';
  const who = (theirs && theirs.updated_by) || 'another device';

  openModal('SAVED SOMEWHERE ELSE', `
    <p style="margin:0 0 14px;color:var(--ink-2)">
      This account was saved from <strong>${escHtml(who)}</strong> at ${escHtml(when)},
      after this device loaded it. Keeping one copy replaces the other.
    </p>
    <div class="conflict-grid">
      <div class="conflict-side">
        <div class="conflict-side-title">This device</div>
        <div class="conflict-stat">${plural(mine.dsa, 'problem')} solved</div>
        <div class="conflict-stat">${plural(mine.logs, 'day')} logged</div>
        <div class="conflict-stat">${plural(mine.proj, 'project')}</div>
      </div>
      <div class="conflict-side">
        <div class="conflict-side-title">${escHtml(who)}</div>
        <div class="conflict-stat">${plural(other.dsa, 'problem')} solved</div>
        <div class="conflict-stat">${plural(other.logs, 'day')} logged</div>
        <div class="conflict-stat">${plural(other.proj, 'project')}</div>
      </div>
    </div>
    <div style="display:flex;gap:8px;margin-top:16px">
      <button class="btn-neon" style="flex:1" onclick="cloudKeepMine()">Keep this device</button>
      <button class="btn-ghost" style="flex:1" onclick="cloudKeepTheirs()">Use the other copy</button>
    </div>
    <p class="item-meta" style="margin-top:12px">
      Nothing saves until you choose. Export a backup from Settings first if you want both.
    </p>`,
    null, 'CLOSE');
  // No confirm button: the choice is the two buttons above.
  const confirm = document.getElementById('modal-confirm');
  if (confirm) confirm.style.display = 'none';
}

function cloudKeepMine() {
  const confirm = document.getElementById('modal-confirm');
  if (confirm) confirm.style.display = '';
  closeModalDirect();
  _cloudConflict = false;
  cloudPush(true);            // force past the rev check
}

async function cloudKeepTheirs() {
  const confirm = document.getElementById('modal-confirm');
  if (confirm) confirm.style.display = '';
  closeModalDirect();
  try {
    const rows = await sbRest(`tracker_state?user_id=eq.${_cloudUserId}&select=data,rev`);
    const row = rows && rows[0];
    if (!row) return;
    const base = JSON.parse(JSON.stringify(DEFAULT_DATA));
    Object.keys(row.data || {}).forEach(k => { base[k] = row.data[k]; });
    migrate(base);
    cloudReplaceDB(base);
    _cloudRev = Number(row.rev) || 0;
    _cloudConflict = false;
    cloudWriteCache();
    location.reload();
  } catch (e) {
    alert('Could not load the other copy: ' + e.message);
  }
}

// ── SIGN OUT ─────────────────────────────────────────────────────────────────
// Flush anything pending before dropping the session, then clear this
// account's cache so the next person to use the browser starts clean.

async function cloudSignOut() {
  clearTimeout(_cloudTimer);
  if (_cloudStatus === 'saving' || _cloudDirty) { try { await cloudPush(false); } catch (e) {} }
  try { localStorage.removeItem(cloudCacheKey()); } catch (e) {}
  ghSaveToken(null);
  _cloudRev = 0; _cloudUserId = null; _cloudConflict = false;
}

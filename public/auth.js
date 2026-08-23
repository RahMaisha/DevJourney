// ── AUTH GATE ─────────────────────────────────────────────────────────────────
// The front door. Nothing else in the app runs until this resolves, because the
// tracker now lives in an account and there is no meaningful "anonymous" state
// to render.
//
// Boot order, and why:
//   1. Capture an OAuth or magic-link redirect FIRST. The tokens arrive in the
//      URL fragment and must be read and stripped before anything else looks at
//      the session, or a returning user is shown the login screen they just
//      completed.
//   2. If a session exists, pull the account's document, then reveal the app.
//   3. Otherwise show this screen.
//
// The gate is a real screen, not a modal: it owns the page until it is done.

let _authMode   = 'login';    // login | signup
let _authBusy   = false;
let _authNotice = null;       // { kind: 'error' | 'info', text }

function authEl() { return document.getElementById('auth-gate'); }

function authShow() {
  document.getElementById('app').hidden = true;
  const g = authEl();
  g.hidden = false;
  authRender();
}

function authHideAndStart() {
  authEl().hidden = true;
  document.getElementById('app').hidden = false;
  startApp();
}

function authSetMode(mode) {
  _authMode = mode;
  _authNotice = null;
  authRender();
  const first = document.getElementById('auth-email');
  if (first) first.focus();
}

function authNotice(kind, text) {
  _authNotice = text ? { kind, text } : null;
  const el = document.getElementById('auth-notice');
  if (!el) return;
  el.hidden = !text;
  el.textContent = text || '';
  el.className = 'auth-notice auth-notice-' + kind;
}

function authBusy(on, label) {
  _authBusy = on;
  const btn = document.getElementById('auth-submit');
  if (btn) {
    btn.disabled = on;
    btn.textContent = on ? (label || 'Working…')
                         : (_authMode === 'signup' ? 'Create account' : 'Log in');
  }
  AUTH_PROVIDERS.forEach(p => {
    const b = document.getElementById('auth-' + p.id);
    if (b) b.disabled = on;
  });
}

// ── PROVIDERS ────────────────────────────────────────────────────────────────
// Only render a button for a provider GoTrue says is enabled. /authorize answers
// a disabled provider with a raw 400 JSON body, and because the button is a
// full-page navigation the user ends up stranded on that page — so an offered
// button that cannot work is worse than no button.

const AUTH_PROVIDERS = [
  { id: 'github', label: 'Continue with GitHub', scopes: 'read:user', icon:
    '<svg viewBox="0 0 16 16" aria-hidden="true" width="18" height="18"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>' },
  { id: 'google', label: 'Continue with Google', icon:
    '<svg viewBox="0 0 18 18" aria-hidden="true" width="18" height="18">' +
    '<path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"/>' +
    '<path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.81.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z"/>' +
    '<path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3-2.33z"/>' +
    '<path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.9 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"/></svg>' },
];

function authProvidersHtml() {
  const on = AUTH_PROVIDERS.filter(p => sbProviderEnabled(p.id));
  if (!on.length) return '';        // email only: no empty row, no dangling "or"
  return `
      <div class="auth-providers">
        ${on.map(p => `
          <button id="auth-${p.id}" class="auth-provider" onclick="authOAuth('${p.id}')">
            ${p.icon}
            ${p.label}
          </button>`).join('')}
      </div>

      <div class="auth-or"><span>or</span></div>`;
}

// ── SCREEN ───────────────────────────────────────────────────────────────────

function authRender() {
  const signup = _authMode === 'signup';
  authEl().innerHTML = `
    <div class="auth-panel">
      <div class="auth-brand">
        <img src="./logo.png" alt="" class="auth-brand-mark" width="70" height="96">
        <div class="auth-brand-name">DEV//JOURNEY</div>
        <div class="auth-brand-sub">level up, daily</div>
      </div>

      <div class="auth-switch" role="tablist" aria-label="Account">
        <button role="tab" aria-selected="${!signup}" class="auth-switch-btn ${!signup ? 'is-on' : ''}"
                onclick="authSetMode('login')">Log in</button>
        <button role="tab" aria-selected="${signup}" class="auth-switch-btn ${signup ? 'is-on' : ''}"
                onclick="authSetMode('signup')">Sign up</button>
      </div>

      ${authProvidersHtml()}

      <form class="auth-form" onsubmit="authSubmit(event)" novalidate>
        ${signup ? `
        <label for="auth-name">Display name</label>
        <input id="auth-name" class="auth-input" type="text" maxlength="32"
               autocomplete="nickname" placeholder="What your guild sees">` : ''}

        <label for="auth-email">Email</label>
        <input id="auth-email" class="auth-input" type="email" required
               autocomplete="email" placeholder="you@example.com">

        <label for="auth-pass">Password</label>
        <input id="auth-pass" class="auth-input" type="password" required
               autocomplete="${signup ? 'new-password' : 'current-password'}"
               placeholder="${signup ? 'At least 8 characters' : ''}">
        ${signup ? `<div class="auth-hint" id="auth-strength">At least 8 characters.</div>` : ''}

        <div id="auth-notice" class="auth-notice" hidden></div>

        <button id="auth-submit" class="auth-submit" type="submit">
          ${signup ? 'Create account' : 'Log in'}
        </button>
      </form>

      <div class="auth-alt">
        ${signup
          ? `Already have an account? <button class="auth-link" onclick="authSetMode('login')">Log in</button>`
          : `<button class="auth-link" onclick="authForgot()">Forgot your password?</button>
             <span class="auth-alt-sep">·</span>
             <button class="auth-link" onclick="authMagic()">Email me a link instead</button>`}
      </div>

      <p class="auth-foot">
        Your tracker is stored in your account, so it follows you to any device.
      </p>
    </div>`;

  if (_authNotice) authNotice(_authNotice.kind, _authNotice.text);

  const pass = document.getElementById('auth-pass');
  if (pass && signup) pass.addEventListener('input', authStrength);
}

// Honest, quiet feedback — not a scolding meter.
function authStrength() {
  const v  = document.getElementById('auth-pass').value;
  const el = document.getElementById('auth-strength');
  if (!el) return;
  if (!v)              { el.textContent = 'At least 8 characters.'; el.className = 'auth-hint'; return; }
  if (v.length < 8)    { el.textContent = `${8 - v.length} more character${8 - v.length === 1 ? '' : 's'}.`; el.className = 'auth-hint auth-hint-warn'; return; }
  const varied = /[a-z]/.test(v) && /[A-Z0-9]/.test(v);
  el.textContent = varied ? 'Good password.' : 'Fine. Mixing in a capital or a number makes it stronger.';
  el.className = 'auth-hint auth-hint-ok';
}

// ── ACTIONS ──────────────────────────────────────────────────────────────────

function authOAuth(provider) {
  if (_authBusy) return;
  // The button is only rendered for an enabled provider, but a provider can be
  // switched off between load and click — better a message than a JSON page.
  if (!sbProviderEnabled(provider)) {
    authNotice('error', `${provider === 'github' ? 'GitHub' : 'Google'} sign-in is not enabled on this project yet.`);
    authRender();
    return;
  }
  const def = AUTH_PROVIDERS.find(p => p.id === provider);
  authBusy(true, 'Redirecting…');
  // read:user lets us read the signed-in user's GitHub profile; public repo and
  // event data need no scope, so this stays the smallest useful request.
  sbOAuth(provider, def && def.scopes);
}

async function authSubmit(e) {
  e.preventDefault();
  if (_authBusy) return;

  const email = (document.getElementById('auth-email').value || '').trim();
  const pass  = document.getElementById('auth-pass').value || '';
  const name  = (document.getElementById('auth-name') || {}).value || '';

  if (!email || !/.+@.+\..+/.test(email)) { authNotice('error', 'Enter a valid email address.'); return; }
  if (!pass) { authNotice('error', 'Enter your password.'); return; }
  if (_authMode === 'signup' && pass.length < 8) {
    authNotice('error', 'Use at least 8 characters.'); return;
  }

  authNotice('error', '');
  authBusy(true, _authMode === 'signup' ? 'Creating account…' : 'Logging in…');

  try {
    if (_authMode === 'signup') {
      const r = await sbSignUp(email, pass, name.trim());
      if (r.needsConfirmation) {
        authBusy(false);
        _authMode = 'login';
        authRender();
        authNotice('info', `Account created. Confirm ${email} from your inbox, then log in.`);
        return;
      }
    } else {
      await sbSignIn(email, pass);
    }
    await authEnterApp();
  } catch (err) {
    authBusy(false);
    authNotice('error', err.message);
  }
}

async function authMagic() {
  const email = ((document.getElementById('auth-email') || {}).value || '').trim();
  if (!email) { authNotice('error', 'Enter your email above first.'); return; }
  authBusy(true, 'Sending…');
  try {
    await sbSendMagicLink(email);
    authBusy(false);
    authNotice('info', `Link sent to ${email}. Open it on this device.`);
  } catch (err) {
    authBusy(false);
    authNotice('error', err.message);
  }
}

async function authForgot() {
  const email = ((document.getElementById('auth-email') || {}).value || '').trim();
  if (!email) { authNotice('error', 'Enter your email above, then choose this again.'); return; }
  authBusy(true, 'Sending…');
  try {
    await sbResetPassword(email);
    authBusy(false);
    authNotice('info', `Reset link sent to ${email}.`);
  } catch (err) {
    authBusy(false);
    authNotice('error', err.message);
  }
}

// ── ENTERING ─────────────────────────────────────────────────────────────────

async function authEnterApp() {
  authBusy(true, 'Loading your tracker…');
  try {
    const uid = await sbUserId();
    if (!uid) throw new Error('Signed in, but the session did not stick. Try again.');
    await cloudHydrate(uid);
    await authSyncProfile(uid);
    authHideAndStart();
  } catch (err) {
    authBusy(false);
    authNotice('error', err.message || 'Could not load your account.');
  }
}

// What a provider knows about you, from the token rather than the profiles row.
// The sign-up trigger only fires when the user is created, so an account that
// existed before Google or GitHub was linked never picked up the name and
// avatar those providers supply — this is where that gets repaired.
async function authProviderIdentity() {
  try {
    const token = await sbAccessToken();
    if (!token) return null;
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': 'Bearer ' + token },
    });
    if (!res.ok) return null;
    const u = await res.json();
    const m = u.user_metadata || {};
    return {
      name:   (m.display_name || m.full_name || m.name || m.user_name || '').trim(),
      avatar: (m.avatar_url || m.picture || '').trim(),
      ghLogin: (m.user_name || '').trim(),   // GitHub only
    };
  } catch (e) { return null; }
}

// The account row is the truth for identity. Pull it into DB.profile so the
// character sheet renders the same on every device, and push up anything the
// row is missing (a name chosen at signup, the GitHub login from OAuth).
async function authSyncProfile(uid) {
  let row = null;
  try {
    const rows = await sbRest(`profiles?id=eq.${uid}&select=*`);
    row = rows && rows[0];
  } catch (e) {
    console.warn('[devjourney] profile load failed:', e.message);
    return;
  }
  if (!row) return;

  // Back-fill from the provider where the row is empty or still carries the
  // placeholder the trigger writes when it has nothing better to use.
  const PLACEHOLDER = /^(new member|dev)$/i;
  const needsName   = !row.display_name || PLACEHOLDER.test(row.display_name.trim());
  const needsAvatar = !row.avatar_url;
  const needsGh     = !row.gh_login;

  if (needsName || needsAvatar || needsGh) {
    const id = await authProviderIdentity();
    if (id) {
      const patch = {};
      if (needsName   && id.name)    patch.display_name = id.name.slice(0, 32);
      if (needsAvatar && id.avatar)  patch.avatar_url   = id.avatar;
      if (needsGh     && id.ghLogin) patch.gh_login     = id.ghLogin;
      if (Object.keys(patch).length) {
        try {
          await sbRest(`profiles?id=eq.${uid}`, { method: 'PATCH', prefer: 'return=minimal', body: patch });
          Object.assign(row, patch);
        } catch (e) {
          console.warn('[devjourney] could not back-fill profile:', e.message);
        }
      }
    }
  }

  DB.profile = DB.profile || {};
  DB.profile.id        = row.id;
  DB.profile.name      = row.display_name || DB.profile.name || 'Dev';
  DB.profile.avatarUrl = row.avatar_url || DB.profile.avatarUrl || '';
  DB.profile.joinDate  = row.joined_on || DB.profile.joinDate || today();
  // XP is earned locally as you use the app; the row is a mirror for guildmates.
  if (typeof row.xp === 'number' && !DB.profile.xp)    DB.profile.xp    = row.xp;
  if (typeof row.level === 'number' && !DB.profile.level) DB.profile.level = row.level;

  DB.github = DB.github || { username: '', commits: 0, streak: 0, repos: 0, prs: 0 };
  if (row.gh_login && !DB.github.username) DB.github.username = row.gh_login;

  DB.settings = DB.settings || {};
  DB.settings.profileName = DB.profile.name;

  saveData();
}

// ── BOOT ─────────────────────────────────────────────────────────────────────

async function authBoot() {
  // Without a configured project there is no account system to gate on. Say so
  // rather than showing a login form that cannot possibly work.
  if (!supabaseConfigured()) {
    authEl().hidden = false;
    document.getElementById('app').hidden = true;
    authEl().innerHTML = `
      <div class="auth-panel">
        <div class="auth-brand">
          <img src="./logo.png" alt="" class="auth-brand-mark" width="70" height="96">
          <div class="auth-brand-name">DEV//JOURNEY</div>
          <div class="auth-brand-sub">not configured</div>
        </div>
        <div class="auth-notice auth-notice-error" style="display:block">
          This build has no Supabase project set.
        </div>
        <p class="auth-foot" style="text-align:left">
          Accounts and sync need a project. Put its URL and anon key in
          <code>public/config.js</code>, then run <code>supabase/schema.sql</code>
          followed by <code>supabase/cloud-sync.sql</code> in the SQL editor.
        </p>
      </div>`;
    return;
  }

  // Which providers are actually on. Needed before the first render so the
  // screen never offers a button that leads to a 400 page.
  await sbSettings();

  // Tokens arrive in the fragment. Read them before anything else looks at the
  // session, and clear them out of the address bar.
  const redirect = sbCaptureRedirect();

  if (redirect.error) {
    authShow();
    authNotice('error', redirect.error);
    return;
  }

  if (redirect.ok || sbSessionValid(sbLoadSession()) || sbLoadSession()) {
    // A stored session may still be expired; sbUserId refreshes or returns null.
    authEl().hidden = false;
    document.getElementById('app').hidden = true;
    authRender();
    authBusy(true, 'Loading your tracker…');
    try {
      const uid = await sbUserId();
      if (uid) {
        await cloudHydrate(uid);
        await authSyncProfile(uid);
        authHideAndStart();
        return;
      }
    } catch (e) {
      console.warn('[devjourney] resume failed:', e.message);
    }
    sbSaveSession(null);
    authBusy(false);
    authShow();
    return;
  }

  authShow();
}

// ── SIGN OUT ─────────────────────────────────────────────────────────────────

async function authSignOut() {
  if (!confirm('Log out of DevJourney on this device?')) return;
  try { await cloudSignOut(); } catch (e) { /* keep going */ }
  try { await sbSignOut(); } catch (e) { /* keep going */ }
  location.reload();
}

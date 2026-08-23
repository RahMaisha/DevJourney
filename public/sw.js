// Cache the app shell. The shell is what makes the app openable offline; the
// tracker itself comes from the account, with a per-account localStorage copy
// behind it, so a cached shell plus that copy is a working offline app.
// Bump SHELL_VERSION whenever a shell file changes.
const SHELL_VERSION = 'dj-shell-v13';

// Must match the files index.html actually loads. addAll() is atomic: one 404
// rejects the whole install and the worker never activates, silently — which is
// how components.css and app.css (which have never existed) kept offline mode
// switched off while style.css was missing from the list entirely.
const SHELL = [
  './',
  './index.html',
  './tokens.css',
  './palettes.css',
  './quest-skin.css',
  './style.css',
  './guild.css',
  './neon.css',
  './auth.css',
  './logo.png',
  './favicon.ico',
  './icons/icon-192.png',
  './fonts/pixelify-latin.woff2',
  './fonts/silkscreen-400-latin.woff2',
  './fonts/silkscreen-700-latin.woff2',
  './data.js',
  './xp.js',
  './config.js',
  './supabase.js',
  './guild.js',
  './cloud.js',
  './github.js',
  './auth.js',
  './render.js',
  './app.js',
  './manifest.json'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL_VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== SHELL_VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network-first for navigations so a deploy is picked up promptly;
// cache-first for static assets.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(SHELL_VERSION).then(c => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Stale-while-revalidate for static assets: serve the cached copy instantly,
  // then refresh it in the background so the next load has the new version.
  // Cache-first alone meant a deploy needed two reloads to appear.
  e.respondWith(
    caches.match(req).then(hit => {
      const fresh = fetch(req).then(res => {
        if (res.ok && new URL(req.url).origin === location.origin) {
          const copy = res.clone();
          caches.open(SHELL_VERSION).then(c => c.put(req, copy));
        }
        return res;
      }).catch(() => hit);
      return hit || fresh;
    })
  );
});

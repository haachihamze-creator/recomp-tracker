// Recomp service worker: phone notifications + fast and usable on slow or no internet.
//  - Files with a version (?v=…) never change, so they're served straight from the phone (instant).
//  - The page itself: try the network for 3.5 s, then use the saved copy (no hanging on weak signal).
//  - Exercise demo pictures/steps and the food database: saved after the first view, so they work offline.
const CACHE = 'recomp-v13';
const RUNTIME = 'recomp-media-v1';
const CORE = ['./', './index.html', './css/styles.css', './manifest.webmanifest', './icons/icon-192.png'];
const MEDIA_HOST = 'raw.githubusercontent.com';
const MEDIA_MAX = 300;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== RUNTIME).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

function save(cacheName, req, res) {
  if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(cacheName).then((c) => c.put(req, copy)).catch(() => {}); }
  return res;
}
async function trimMedia() {
  const c = await caches.open(RUNTIME);
  const keys = await c.keys();
  for (let i = 0; i < keys.length - MEDIA_MAX; i++) await c.delete(keys[i]);
}
function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms)); }

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Exercise demo pictures and steps (open-source library on GitHub): cache-first.
  if (url.hostname === MEDIA_HOST && url.pathname.includes('/free-exercise-db/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { save(RUNTIME, req, res); trimMedia(); return res; })));
    return;
  }
  if (url.origin !== self.location.origin) return; // never touch API, sign-in or other requests

  const versioned = url.searchParams.has('v');
  if (versioned) {
    // Never changes: phone copy first, network only the first time.
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => save(CACHE, req, res))));
    return;
  }
  // Everything else (the page, icons): network with a time limit, then the saved copy.
  e.respondWith(
    Promise.race([fetch(req), timeout(req.mode === 'navigate' ? 3500 : 6000)])
      .then((res) => save(CACHE, req, res))
      .catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : fetch(req))))
  );
});

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: 'Recomp', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Recomp', {
    body: d.body || '',
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    tag: d.tag || 'recomp',
    data: { url: d.url || './' },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ('focus' in c) return c.focus(); }
    return self.clients.openWindow(target);
  }));
});

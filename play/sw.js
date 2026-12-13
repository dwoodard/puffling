// Offline support. Bump VERSION whenever you deploy code changes so phones pick them up.
// Only the core game is downloaded up front. Pet sprite sheets (about 16 MB in all) are saved the first time
// each one is shown, in their own cache that survives version bumps, and refreshed in the background so edits
// from the pet editor still arrive.
const VERSION = 'puffling-play-v43';
const SPRITES = 'puffling-play-sprites-4';  // new name = every phone refetches the sheets (secret pets' coats were restyled)
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './config.js',
  './ads.js',
  './app.js',
  './custom.js',
  './seasons.json',
  './revoked.json',
  './manifest.webmanifest',
  './pets/pets.json',
  './vendor/qrcode.min.js',
  './vendor/jsqr.min.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('puffling') && k !== VERSION && k !== SPRITES).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Serve from cache right away, refresh the cache in the background.
function staleWhileRevalidate(e, cacheName) {
  const req = e.request;
  return caches.open(cacheName).then(async (cache) => {
    const hit = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error());
  });
}
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const path = new URL(req.url).pathname;
  // The revocation list and season schedule must be fresh: try the network first, fall back to the cache offline.
  if (/\/(revoked|seasons)\.json$/.test(path)) {
    e.respondWith(fetch(req).then((res) => { if (res.ok) caches.open(VERSION).then((c) => c.put(req, res.clone())); return res.clone(); })
      .catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  if (/\/pets\/[^/]+\.png$/.test(path)) { e.respondWith(staleWhileRevalidate(e, SPRITES)); return; }
  e.respondWith(staleWhileRevalidate(e, VERSION));
});

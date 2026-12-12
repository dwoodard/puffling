// Offline support. Bump VERSION whenever you deploy changes so phones pick them up.
const VERSION = 'puffling-v5';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.webmanifest',
  './vendor/qrcode.min.js',
  './vendor/jsqr.min.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './pets/bunny_blossom.png',
  './pets/bunny_blueberry.png',
  './pets/bunny_cocoa.png',
  './pets/bunny_lemon.png',
  './pets/bunny_silver.png',
  './pets/bunny_snow.png',
  './pets/bunny_strawberry.png',
  './pets/cat_blueberry.png',
  './pets/cat_calico.png',
  './pets/cat_ginger.png',
  './pets/cat_grey.png',
  './pets/cat_lemon.png',
  './pets/cat_midnight.png',
  './pets/cat_strawberry.png',
  './pets/cloudlet_aurora.png',
  './pets/cloudlet_blueberry.png',
  './pets/cloudlet_fluffy.png',
  './pets/cloudlet_lemon.png',
  './pets/cloudlet_stormy.png',
  './pets/cloudlet_strawberry.png',
  './pets/cloudlet_sunset.png',
  './pets/doodle_apricot.png',
  './pets/doodle_blueberry.png',
  './pets/doodle_chocolate.png',
  './pets/doodle_cookies.png',
  './pets/doodle_cream.png',
  './pets/doodle_lemon.png',
  './pets/doodle_strawberry.png',
  './pets/dragon_blueberry.png',
  './pets/dragon_ember.png',
  './pets/dragon_forest.png',
  './pets/dragon_lemon.png',
  './pets/dragon_royal.png',
  './pets/dragon_sea.png',
  './pets/dragon_strawberry.png',
  './pets/fairy_blossom.png',
  './pets/fairy_blueberry.png',
  './pets/fairy_lemon.png',
  './pets/fairy_lilac.png',
  './pets/fairy_rainbow.png',
  './pets/fairy_sky.png',
  './pets/fairy_strawberry.png',
  './pets/lanternmoth_blueberry.png',
  './pets/lanternmoth_dusk.png',
  './pets/lanternmoth_glowbug.png',
  './pets/lanternmoth_lemon.png',
  './pets/lanternmoth_moonlight.png',
  './pets/lanternmoth_moss.png',
  './pets/lanternmoth_strawberry.png',
  './pets/panda_blueberry.png',
  './pets/panda_classic.png',
  './pets/panda_cocoa.png',
  './pets/panda_jade.png',
  './pets/panda_lemon.png',
  './pets/panda_misty.png',
  './pets/panda_strawberry.png',
  './pets/pebblepup_blueberry.png',
  './pets/pebblepup_geode.png',
  './pets/pebblepup_granite.png',
  './pets/pebblepup_lemon.png',
  './pets/pebblepup_sandstone.png',
  './pets/pebblepup_slate.png',
  './pets/pebblepup_strawberry.png',
  './pets/pets.json',
  './pets/puffling_blueberry.png',
  './pets/puffling_coral.png',
  './pets/puffling_lavender.png',
  './pets/puffling_lemon.png',
  './pets/puffling_mint.png',
  './pets/puffling_starry.png',
  './pets/puffling_strawberry.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Serve from cache right away, refresh the cache in the background.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async (cache) => {
    const hit = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || (req.mode === 'navigate' ? cache.match('./index.html') : Response.error());
  }));
});

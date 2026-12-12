// The game used to live at the top of the site. It moved to /play/ and has its own service worker there.
// This one only cleans up after the old version: it clears the old offline copy, removes itself, and reloads
// any open pages so they get the new site. Saved pets are untouched (they're in localStorage, not the cache).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('puffling-') && !k.startsWith('puffling-play-')).map((k) => caches.delete(k)));
    await self.registration.unregister();
    const wins = await self.clients.matchAll({ type: 'window' });
    wins.forEach((w) => { try { w.navigate(w.url); } catch (err) { /* ignore */ } });
  })());
});

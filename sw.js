// Offline režim: vlastní soubory ze sítě (kvůli aktualizacím), knihovny a model z cache.
const CACHE = 'repranks-v1';
const APP = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'js/app.js', 'js/counter.js', 'js/ranks.js', 'js/store.js', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];
const EXTERNAL = ['cdn.jsdelivr.net', 'storage.googleapis.com'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(APP)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const external = EXTERNAL.includes(url.hostname);
  if (!external && url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(e.request);
    if (external && hit) return hit;
    try {
      const res = await fetch(e.request);
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    } catch (err) {
      if (hit) return hit;
      throw err;
    }
  })());
});

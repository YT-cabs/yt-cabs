// YT Cabs PWA cache (final6). Cached UI opens offline; booking, live
// tracking and AI help still need internet. /api/ is NEVER cached.
const CACHE = 'yt-cabs-final6';
const SHELL = ["/", "/index.html", "/offline.html", "/manifest.json", "/contact.html", "/icons/icon-192.png", "/icons/icon-512.png", "/c-style-0.css?v=final6", "/c-style-1.css?v=final6", "/c-style-2.css?v=final6", "/c-style-3.css?v=final6", "/c-style-4.css?v=final6", "/c-app-0.js?v=final6", "/c-app-1.js?v=final6", "/c-app-2.js?v=final6", "/c-app-3.js?v=final6", "/c-app-4.js?v=final6", "/c-app-5.js?v=final6", "/c-app-6.js?v=final6", "/c-app-7.js?v=final6", "/c-app-8.js?v=final6", "/c-app-9.js?v=final6", "/c-app-10.js?v=final6", "/c-app-11.js?v=final6"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return; // live data only, never cache
  if (e.request.mode === 'navigate') { // network-first page, cached shell offline
    e.respondWith(fetch(e.request).then(r => {
      const copy = r.clone(); caches.open(CACHE).then(c => c.put('/index.html', copy)); return r;
    }).catch(() => caches.match('/index.html').then(m => m || caches.match('/offline.html'))));
    return;
  }
  // Versioned chunks (?v=final6) are immutable: cache-first.
  // Everything else same-origin static: stale-while-revalidate.
  e.respondWith(caches.match(e.request).then(hit => {
    const net = fetch(e.request).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => hit);
    return hit || net;
  }));
});

// YT Cabs PWA cache (final56). Cached UI opens offline; booking, live
// tracking and AI help still need internet. /api/ is NEVER cached.
const CACHE = 'yt-cabs-final56';
const SHELL = ["/", "/index.html", "/offline.html", "/manifest.json", "/bug-ai.js?v=final56", "/contact.html", "/icons/icon-192.png", "/icons/icon-512.png", "/c-style-0.css?v=final56", "/c-style-1.css?v=final56", "/c-style-2.css?v=final56", "/c-style-3.css?v=final56", "/c-style-4.css?v=final56", "/c-style-5.css?v=final56", "/c-style-6.css?v=final56", "/c-app-0.js?v=final56", "/c-app-1.js?v=final56", "/c-app-2.js?v=final56", "/c-app-3.js?v=final56", "/c-app-4.js?v=final56", "/c-app-5.js?v=final56", "/c-app-6.js?v=final56", "/c-app-7.js?v=final56", "/c-app-8.js?v=final56", "/c-app-9.js?v=final56", "/c-app-10.js?v=final56", "/c-app-11.js?v=final56", "/c-app-12.js?v=final56", "/c-app-13.js?v=final56", "/c-app-14.js?v=final56", "/c-app-15.js?v=final56", "/c-app-16.js?v=final56", "/c-app-17.js?v=final56", "/c-app-18.js?v=final56"];
// final56: a shell response is only cached when it is ok AND has the
// expected content type (an HTML error/login page served for a .js/.css
// chunk must never poison the cache). Install FAILS if any shell file is
// missing/wrong: no skipWaiting, old worker/cache keep serving. Old caches
// are deleted only in activate, after the new precache is verified complete.
function shellTypeOk(url, r) {
  if (!r || !r.ok) return false;
  const ct = (r.headers.get('content-type') || '').toLowerCase();
  const p = new URL(url, self.location.origin).pathname;
  if (p === '/' || p.endsWith('.html')) return ct.includes('text/html');
  if (p.endsWith('.js')) return ct.includes('javascript') || ct.includes('ecmascript');
  if (p.endsWith('.css')) return ct.includes('text/css');
  if (p.endsWith('.json')) return ct.includes('json');
  if (p.endsWith('.png')) return ct.includes('image/png');
  return true;
}
async function precacheComplete(cache) {
  const keys = await cache.keys();
  const have = new Set(keys.map(r => { const u = new URL(r.url); return u.pathname + u.search; }));
  return SHELL.every(u => have.has(u));
}
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    try {
      await Promise.all(SHELL.map(async u => {
        const r = await fetch(u, { cache: 'reload' });
        if (!shellTypeOk(u, r)) throw new Error('shell invalid: ' + u + ' ' + (r && r.status) + ' ' + (r && r.headers.get('content-type')));
        await c.put(u, r);
      }));
      if (!(await precacheComplete(c))) throw new Error('shell precache incomplete');
    } catch (err) {
      await caches.delete(CACHE).catch(() => {}); // drop partial new cache; old cache untouched
      throw err; // install fails: no skipWaiting, previous version keeps working
    }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    if (!(await precacheComplete(c))) return; // incomplete: keep old caches, do not claim
    const ks = await caches.keys();
    await Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.endsWith('.apk')) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(r => {
      if (r.ok && (url.pathname === '/' || url.pathname === '/index.html') && (r.headers.get('content-type') || '').includes('text/html')) { const copy = r.clone(); caches.open(CACHE).then(c => c.put('/index.html', copy)); } return r;
    }).catch(() => caches.match('/index.html').then(m => m || caches.match('/offline.html'))));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => {
    const net = fetch(e.request).then(r => {
      if (shellTypeOk(url.pathname + url.search, r) && SHELL.includes(url.pathname + url.search)) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => hit);
    return hit || net;
  }));
});

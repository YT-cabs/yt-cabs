// YT Cabs PWA cache (final57). Cached UI opens offline; booking, live
// tracking and AI help still need internet. /api/ is NEVER cached.
const CACHE = 'yt-cabs-final57';
const SHELL = ["/", "/index.html", "/offline.html", "/manifest.json", "/bug-ai.js?v=final57", "/contact.html", "/privacy.html", "/terms.html", "/refund.html", "/icons/icon-192.png", "/icons/icon-512.png", "/c-style-0.css?v=final57", "/c-style-1.css?v=final57", "/c-style-2.css?v=final57", "/c-style-3.css?v=final57", "/c-style-4.css?v=final57", "/c-style-5.css?v=final57", "/c-style-6.css?v=final57", "/c-app-0.js?v=final57", "/c-app-1.js?v=final57", "/c-app-2.js?v=final57", "/c-app-3.js?v=final57", "/c-app-4.js?v=final57", "/c-app-5.js?v=final57", "/c-app-6.js?v=final57", "/c-app-7.js?v=final57", "/c-app-8.js?v=final57", "/c-app-9.js?v=final57", "/c-app-10.js?v=final57", "/c-app-11.js?v=final57", "/c-app-12.js?v=final57", "/c-app-13.js?v=final57", "/c-app-14.js?v=final57", "/c-app-15.js?v=final57", "/c-app-16.js?v=final57", "/c-app-17.js?v=final57", "/c-app-18.js?v=final57"];
// final57 truncation/integrity validation. NOTE for make-chunks (parent):
// chunk counts/sizes change when app.js/style.css change, so expected
// lengths/hashes are NOT hard-coded here (they would go stale on the next
// chunk regen). If make-chunks is updated to emit a length/hash manifest,
// validate against it here too. Until then a shell response is cached
// only when ALL of these pass:
//  - ok + expected content type (HTML error page for a .js/.css chunk
//    must never poison the cache)
//  - non-empty body
//  - content-length, when present AND body is not content-encoded
//    (gzip length is the compressed size, blob is decoded — comparing
//    those would false-reject), exactly equals the received blob size:
//    a truncated download fails this
//  - structural tail checks: HTML ends </html>, JSON parses, PNG has the
//    PNG signature, JS/CSS is not HTML and CSS contains a rule close.
// Install FAILS if any shell file is missing/wrong/truncated: no
// skipWaiting, old worker/cache keep serving. Old caches are deleted
// only in activate, after the new precache is verified complete.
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
async function shellBodyOk(url, r) {
  if (!shellTypeOk(url, r)) return false;
  try {
    const blob = await r.clone().blob();
    if (!blob || blob.size === 0) return false; // empty = truncated/blank
    const enc = (r.headers.get('content-encoding') || '').toLowerCase();
    const cl = r.headers.get('content-length');
    if (cl && (!enc || enc === 'identity')) {
      const n = Number(cl);
      if (!Number.isFinite(n) || n !== blob.size) return false; // truncated
    }
    const p = new URL(url, self.location.origin).pathname;
    if (p.endsWith('.png')) {
      const head = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
      return head.length === 8 && head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    }
    const text = await blob.text();
    if (!text.trim()) return false;
    if (p === '/' || p.endsWith('.html')) return /<\/html>\s*$/i.test(text);
    if (p.endsWith('.json')) { JSON.parse(text); return true; }
    if (p.endsWith('.js') || p.endsWith('.css')) {
      if (/^\s*</.test(text)) return false; // HTML error page in a chunk
      if (text.includes('\u0000')) return false;
      if (p.endsWith('.css') && !text.includes('}')) return false;
      return true;
    }
    return true;
  } catch { return false; }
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
        if (!(await shellBodyOk(u, r))) throw new Error('shell invalid/truncated: ' + u + ' ' + (r && r.status) + ' ' + (r && r.headers.get('content-type')));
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
    e.respondWith(fetch(e.request).then(async r => {
      // final57: only a complete HTML page may replace the cached shell;
      // offline/contact/policy pages are precached, and a direct visit
      // to them offline falls back to their precached copy below.
      if ((url.pathname === '/' || url.pathname === '/index.html') && await shellBodyOk('/index.html', r)) { const copy = r.clone(); caches.open(CACHE).then(c => c.put('/index.html', copy)); }
      return r;
    }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || caches.match('/index.html').then(m => m || caches.match('/offline.html'))));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => {
    const net = fetch(e.request).then(async r => {
      if (SHELL.includes(url.pathname + url.search) && await shellBodyOk(url.pathname + url.search, r)) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => hit);
    return hit || net;
  }));
});

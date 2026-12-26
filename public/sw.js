// YT Cabs PWA cache (final58). Cached UI opens offline; booking, live
// tracking and AI help still need internet. /api/ is NEVER cached.
const CACHE = 'yt-cabs-final58';
const SHELL = ["/", "/index.html", "/offline.html", "/manifest.json", "/bug-ai.js?v=final58", "/contact.html", "/privacy.html", "/terms.html", "/refund.html", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/logo.png", "/app.js?v=final58", "/style.css?v=final58", "/c-style-0.css?v=final58", "/c-style-1.css?v=final58", "/c-style-2.css?v=final58", "/c-style-3.css?v=final58", "/c-style-4.css?v=final58", "/c-style-5.css?v=final58", "/c-style-6.css?v=final58", "/c-app-0.js?v=final58", "/c-app-1.js?v=final58", "/c-app-2.js?v=final58", "/c-app-3.js?v=final58", "/c-app-4.js?v=final58", "/c-app-5.js?v=final58", "/c-app-6.js?v=final58", "/c-app-7.js?v=final58", "/c-app-8.js?v=final58", "/c-app-9.js?v=final58", "/c-app-10.js?v=final58", "/c-app-11.js?v=final58", "/c-app-12.js?v=final58", "/c-app-13.js?v=final58", "/c-app-14.js?v=final58", "/c-app-15.js?v=final58", "/c-app-16.js?v=final58", "/c-app-17.js?v=final58", "/c-app-18.js?v=final58", "/c-app-19.js?v=final58"];
const CHUNK_MANIFEST = {"/c-style-0.css":[20004,"c4a1cca85781661d424451e9436d489bce7bce8dc3bb8c1b7d559616e336fe96"],"/c-style-1.css":[20002,"d8ae668aea601854ca9d191997d78bfe98639dbc8ff831096e69e208a2625768"],"/c-style-2.css":[20006,"2fb79c6aee8a29cee3e8ce852c226576256648f5114165069d2eb280e2b5bbd2"],"/c-style-3.css":[20006,"a9e155acc2c9ab7a3b5277d0cbf9c0298a83497c12b17cefa0316bd747a759cc"],"/c-style-4.css":[20002,"9eb9987da8607e5d8d1d57d42f9219207cdf191e7b3406e1fe1d0e4d63405d8a"],"/c-style-5.css":[20000,"e5b2a5c8f26ae259fb987671e503c1ce55b196d864e5c4fd8110e7c1c3b62bb8"],"/c-style-6.css":[13791,"afd6048d04eb0b7e9c82871e0d973bc792d1eef6e149cad3131c9f925dffff15"],"/c-app-0.js":[22404,"7a9ae28278f028686136f7921212b3c136f05e33d6da4049ca4c61cfaf3b0806"],"/c-app-1.js":[21045,"942640dc0aced29812d24c742dfd95cef589ed7cbccafbf7e7209a9c01dbb12c"],"/c-app-2.js":[20921,"0b50addc6663a62f30b6f7d0c3cfb8ec5733d28ae11d548378ca4cb4d153d861"],"/c-app-3.js":[21765,"3f84d8e73c573dabd3852782eaf789ecb68385435431853e5e518aac8c450358"],"/c-app-4.js":[22124,"e651a655b7d6f603f51259a5d5b9c76ef5e010c8b8deb5ff9fc38b07aebbacf1"],"/c-app-5.js":[22913,"4080a530194d55ef9878a38bf50e3cf5b53289b018691463c369da237037200e"],"/c-app-6.js":[22210,"02f09a6180702b3949e0190337c2dea39895b9b8ccdc5cf1280d745e7f0780ea"],"/c-app-7.js":[21796,"d23f0be0cd7aaf46312cd57a1835ac7e1b20c4c21c0706e1a4303f813d4c5183"],"/c-app-8.js":[21493,"0ef28a862e3b403b07ad1647557de27f77467a8f66d1aa6c3facec7e13965f1b"],"/c-app-9.js":[24356,"cc8630eccdbe313594595f9814f673905f68378e9e0e7fd39b1467906200a7c5"],"/c-app-10.js":[22520,"d122a21705b0ede0dda23d22e1c60af93ed9dc7a874816de9fc33109f9f81e0f"],"/c-app-11.js":[22830,"318355d1b254ed03be9a4b7a23d4afbd6a88d18438cc626743d7ee6aaa099bd4"],"/c-app-12.js":[21850,"fb83e817cfdcb3d9f6a83a3e8d573ae6f18beca4c20fd5998859dc8f14d096aa"],"/c-app-13.js":[24489,"87e17d4b1554d6391fff7c38f620611bc1bbbb1b77f7c8c37ae2bdd8702d101e"],"/c-app-14.js":[25586,"91775daeeb499842a63cfd6fac879839a502c15bd2ab14f9151b3861f92aeae0"],"/c-app-15.js":[24074,"ace53714ab1176eef4374ae4470339690fe0aeb81b349aa5cab4dc97bb35ca6f"],"/c-app-16.js":[25462,"102d3c72bcad511be5b99aad0bec186636d159df26c327e73fccb5eb0102925b"],"/c-app-17.js":[30519,"c92639583382a7d1e3da590286c21c7441839dd1c90666f683b18af8e8d6e2e8"],"/c-app-18.js":[22244,"99a97aa853f66c57d84a73aba95ad39fd2914c41ed91990099fde27745b63c84"],"/c-app-19.js":[9185,"23d89a325d4fa8e2bc74d3cce4c869d2e7fa0bbd79c5547893afb103e41234dc"],"/app.js":[449786,"045c35dd000e5ca5a71be7529b95c7b5ab9744a758b1e9284bd58f833bcd6c5a"],"/style.css":[133811,"78cc7bce3e1b7d6639ddb23953d1b9a3bfa080f32704599e4f2af969241c9e9c"],"/icons/logo.png":[7354,"82bc4dd7b7d47aa747344dcf47e01ee8ce6d892fd271ea061bd1120133aa5bdf"]}; /* final58 pathname->[byteLength,sha256], emitted by make-chunks.py */
// final58 truncation/integrity validation. make-chunks.py emits
// CHUNK_MANIFEST (lengths+sha256 for chunks, app.js, style.css, logo)
// on every regen; shellBodyOk validates against it before caching.
// A shell response is cached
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
    // final58 chunk/single-file length+hash validation before cache.
    // blob is the DECODED body, so gzip content-encoding never
    // false-rejects; a truncated/corrupt chunk fails here.
    const expect = CHUNK_MANIFEST[p];
    if (expect) {
      if (expect[0] != null && blob.size !== expect[0]) return false;
      if (expect[1] && self.crypto && crypto.subtle) {
        const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
        const hex = [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
        if (hex !== expect[1]) return false;
      }
    }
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
      // final58: only a complete HTML page may replace the cached shell;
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

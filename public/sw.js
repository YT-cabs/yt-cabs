// YT Cabs PWA cache (final59). Cached UI opens offline; booking, live
// tracking and AI help still need internet. /api/ is NEVER cached.
const CACHE = 'yt-cabs-final65';
const SHELL = ["/", "/index.html", "/offline.html", "/manifest.json", "/bug-ai.js?v=final65", "/contact.html", "/privacy.html", "/terms.html", "/refund.html", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/logo.png", "/c-style-0.css?v=final65", "/c-style-1.css?v=final65", "/c-style-2.css?v=final65", "/c-style-3.css?v=final65", "/c-style-4.css?v=final65", "/c-style-5.css?v=final65", "/c-style-6.css?v=final65", "/c-app-0.js?v=final65", "/c-app-1.js?v=final65", "/c-app-2.js?v=final65", "/c-app-3.js?v=final65", "/c-app-4.js?v=final65", "/c-app-5.js?v=final65", "/c-app-6.js?v=final65", "/c-app-7.js?v=final65", "/c-app-8.js?v=final65", "/c-app-9.js?v=final65", "/c-app-10.js?v=final65", "/c-app-11.js?v=final65", "/c-app-12.js?v=final65", "/c-app-13.js?v=final65", "/c-app-14.js?v=final65", "/c-app-15.js?v=final65", "/c-app-16.js?v=final65", "/c-app-17.js?v=final65", "/c-app-18.js?v=final65", "/c-app-19.js?v=final65", "/c-app-20.js?v=final65", "/c-app-21.js?v=final65", "/c-app-22.js?v=final65"];
const CHUNK_MANIFEST = {"/c-style-0.css":[20004,"c4a1cca85781661d424451e9436d489bce7bce8dc3bb8c1b7d559616e336fe96"],"/c-style-1.css":[20002,"d8ae668aea601854ca9d191997d78bfe98639dbc8ff831096e69e208a2625768"],"/c-style-2.css":[20006,"5ea2cdc8c9690f44226549adcf2dd351811e03b883d0d92258371cb3a946c816"],"/c-style-3.css":[20006,"a9e155acc2c9ab7a3b5277d0cbf9c0298a83497c12b17cefa0316bd747a759cc"],"/c-style-4.css":[20002,"9eb9987da8607e5d8d1d57d42f9219207cdf191e7b3406e1fe1d0e4d63405d8a"],"/c-style-5.css":[20000,"e5b2a5c8f26ae259fb987671e503c1ce55b196d864e5c4fd8110e7c1c3b62bb8"],"/c-style-6.css":[18564,"4194819ee6c91027de5c46499d7a870c9aa9c82b02026d1a3ea884ca8a54fb67"],"/c-app-0.js":[21933,"8c37779cac0cfe6b3e48713ab7366cb41c9b49ed4ff5be486736217b4b0b72db"],"/c-app-1.js":[21296,"69d7b75c03b7cecbfd09882d2155028a2d816bbfa37919d5d00a6b342392efe9"],"/c-app-2.js":[21220,"9aa42e95736c308f09f6496d0c16b5d16f4a6b1641696701ff5283491819672a"],"/c-app-3.js":[20519,"26c5eb2ced56d91f6ad829531b08f7c82ee0ceced61b7095d00221991dbaeda9"],"/c-app-4.js":[21692,"8871bcb20c8502c9bc9c395c055dbc8597dc60fa69b9297d8aec93cf502d638d"],"/c-app-5.js":[22752,"0ec7cde333a43e515d96d76ef07d55f2dbcf6a2707d4be7f32f19967c73d1455"],"/c-app-6.js":[23165,"63a90a4fd19b2248c85134d640eff43f69e7bc1b84a779a03c2eaeb709782a9b"],"/c-app-7.js":[21522,"c142f63f641dc5287af513a561828c62a457d5e90ec68d1b16913b0c18dedf78"],"/c-app-8.js":[22286,"51e3f9211935983c0e1ea8325ba0aa4e5806eaa4392b3ded6ad7d86b41ac619f"],"/c-app-9.js":[21915,"e20944f5edd34f555d439a2680b0eceba77222b84c4aee58765afbabcfdde331"],"/c-app-10.js":[22727,"d73024240eb31a34dd17c7a99e1bed59970d5a2d7889ec148074d27d0f098ed3"],"/c-app-11.js":[23448,"1a6f6954abe3fa54dcb07d6415335b5a9e36a2278193dddca4e270bb3d5f4c85"],"/c-app-12.js":[22419,"6fb29edb18bc67f354d4d9acd8b7cd81b6cbfee756ef7e2791fdf1d30d53a604"],"/c-app-13.js":[22373,"b6093d164d7babdb122410aed71eec71502e7f4eed819e17c68ef9e3fb76e3f1"],"/c-app-14.js":[22982,"8c79ac23de3e6973aedffd237d4710798118370a93bfb832bfa6e9eabd4fc07f"],"/c-app-15.js":[24527,"8e0f868d017aae25d0ce553bc52fe28e1294cda0ee78de9e51315ee16382f701"],"/c-app-16.js":[25145,"4fbfb0799db39917ef379652dbc9e9c4cd5018c0009a6adfa0f05046f6998f33"],"/c-app-17.js":[23989,"e97b763eb6f92d66c0a67d3b2be86932c1ad0e489faa46a6e1da91aee25361c6"],"/c-app-18.js":[24590,"fb6f564e0a5ec659d34eedb9c09f482ce072c6c1b0a6017aef88c5cfae379b61"],"/c-app-19.js":[24686,"555dfb00303c6b6bceff624e741eade322c9a2cfe24ef96063e48c74a33a5062"],"/c-app-20.js":[27869,"805d5129e737f9ede93bee3b33b361a1bde33dda320d79b4bece479c727d4792"],"/c-app-21.js":[22254,"2aae5eaaa805772f71e3710314c2dd738b60a614fe564bac0976e11dea2f8f66"],"/c-app-22.js":[10525,"e4b7e91ebf457bb2a66680e13158a24f46c532101b13e1230b0e59c4233c4881"],"/app.js":[515834,"494306b79227845dc82aade6c75710e5cf886ee1ffc5e96fa3cf430dd0db594a"],"/style.css":[138584,"a733b3082bc3440770657b62a7e94e291c724a85ab4495ff6a373c625a63da66"],"/bug-ai.js":[18123,"f46e51b0d27c01c4b4ec692355d13a2da7db9a08b8f98b7ea3d32a3056a62062"],"/offline.html":[1639,"6eace073066ce86fcc9f39cfb0ac6b81a5f7809578c11de59adea072b817b4f5"],"/manifest.json":[461,"d241010f12e604042486ae5878240557f8d8dd7386316418e5338e2b0c8d49c9"],"/contact.html":[2911,"8731a9857a704b4fba656e4363212d3b88741717b421c78e43563746c384d77b"],"/privacy.html":[5189,"9fa888e8b45773ecb4899e9dbeb8c6b5db17735f331ca8fa03da9e0d7c3d28b6"],"/terms.html":[4985,"f5807aecaaf3dada23295c58185c84f720608b3168a51de70a1ca9e8835ce6c8"],"/refund.html":[4446,"62e0ce497e428d38d2b8d3b0bad19fe9898d7eef7e37277b16cc6671d595155c"],"/icons/icon-192.png":[5924,"2e00d9eb71c25dbb4ddaf5090aa5cecdd84a3d7df554c44856662d0bd4ec3ec5"],"/icons/icon-512.png":[16018,"a7d8a5a56f56ea86e989fbdcf23869f01e0e006e9960037402e06c385cae097a"],"/icons/logo.png":[7354,"82bc4dd7b7d47aa747344dcf47e01ee8ce6d892fd271ea061bd1120133aa5bdf"]}; /* final59 placeholders: make-chunks fills [byteLength,sha256] for bug-ai/icons/policy */ /* final59 pathname->[byteLength,sha256], emitted by make-chunks.py */
// final59 truncation/integrity validation. make-chunks.py emits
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
    // final59 chunk/single-file length+hash validation before cache.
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
      if (/^\s*<(?:!doctype|html[\s>])/i.test(text)) return false; // HTML error page in a chunk (a chunk may legitimately start with a template <div>; manifest hash above proves bytes)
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
// final59 M4 staging cache + atomic promote: the new shell is built and
// verified in STAGING first; only a complete, validated staging cache is
// promoted into CACHE. A failed install deletes STAGING only — the old
// cache keeps serving untouched. Fetch matching is scoped to CACHE only
// (never caches.match across versions/staging).
const STAGING = CACHE + '-staging';
const SHELL_PATHS = new Set(SHELL.map(u => u.split('?')[0]));
// final65 version-skew guard: this worker's asset version comes from the
// precache list itself (parent bumps CACHE + every ?v= together). A
// request naming a DIFFERENT ?v= belongs to a newer index.html that this
// old worker must never answer from its cache (new HTML + old chunks =
// loader hash mismatch / broken page): it goes to the network uncached,
// so the page is one consistent new version while the new worker
// installs. Runtime cache writes are manifest-gated below, so a new
// index.html can never be written into this old cache either.
const VERSION = (() => { const u = SHELL.find(x => x.includes('?v=')); return u ? u.split('?v=')[1] : ''; })();
const RECOVERY = 'yt-cabs-recovery'; // last stale-shell recovery stamp
let updateCheckDone = false, recoveryDone = false;
function requestUpdateCheck() { // once per worker lifetime, best-effort
  if (updateCheckDone) return; updateCheckDone = true;
  try { const p = self.registration && self.registration.update(); if (p && p.catch) p.catch(() => {}); } catch {}
}
function versionMismatch(url) {
  const v = url.searchParams.get('v');
  return !!(v && VERSION && v !== VERSION);
}
// Only hash-verified manifest files may be runtime-cached: their bytes
// are proven to be exactly this version. Unhashed shell entries
// (/index.html, /) are precache-only — a network copy may already be a
// newer deploy and writing it here would poison this cache.
function runtimeCacheable(key) {
  return !!key && !!CHUNK_MANIFEST[key.split('?')[0]];
}
// final65 hash-mismatch recovery: the server now serves different bytes
// for this version's shell (a deploy flipped under a live page), so this
// cache is stale. Clear it and reload window clients ONCE (marker cache
// survives worker restarts; a persistently bad deploy must not loop).
// Only called for a foreground shell fetch the page actually needs —
// background revalidation mismatch just triggers an update check, so a
// working page (e.g. mid-payment) is never reloaded from under the user.
async function recoverStaleShell() {
  if (recoveryDone) return; recoveryDone = true;
  try {
    const marker = await caches.open(RECOVERY);
    const prev = await marker.match('/yt-recovery');
    const prevAt = prev ? Number(await prev.text()) : 0;
    if (prevAt && Date.now() - prevAt < 10 * 60 * 1000) return; // already recovered recently
    await marker.put('/yt-recovery', new Response(String(Date.now())));
  } catch {}
  requestUpdateCheck();
  await caches.delete(STAGING).catch(() => {});
  await caches.delete(CACHE).catch(() => {}); // stale shell gone; reload fetches fresh
  try {
    const clients = await self.clients.matchAll({ type: 'window' });
    await Promise.all(clients.map(c => (c.navigate ? c.navigate(c.url).catch(() => {}) : null)));
  } catch {}
}
// Offline fallback files: index.html loads c-app-*/c-style-* chunks first
// and falls back to single-file /app.js + /style.css when chunks fail.
// Those two are NOT in the all-or-nothing SHELL precache (that would
// double install download and could fail the whole install); instead
// they are runtime-cached after shellBodyOk validation, and offline
// with no cached copy they are synthesized by concatenating the
// precached chunks — so the fallback path works offline either way.
const FALLBACK = { '/app.js': '/app.js?v=final65', '/style.css': '/style.css?v=final65' };
async function chunkConcat(pathname) {
  const prefix = pathname === '/app.js' ? '/c-app-' : pathname === '/style.css' ? '/c-style-' : null;
  if (!prefix) return null;
  const keys = SHELL.filter(u => u.startsWith(prefix))
    .sort((a, b) => parseInt(a.slice(prefix.length), 10) - parseInt(b.slice(prefix.length), 10));
  if (!keys.length) return null;
  const c = await caches.open(CACHE);
  let body = '';
  for (const k of keys) {
    const hit = await c.match(k);
    if (!hit) return null; // incomplete chunk set: never serve partial code
    body += await hit.text();
  }
  if (!body) return null;
  return new Response(body, { headers: {
    'content-type': pathname.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8',
    'cache-control': 'no-cache' } });
}
// Leaflet CDN runtime cache: exact pinned-version allowlist only
// (the three CDNs app.js tries), leaflet.js/leaflet.css only, HTTPS,
// response must be ok with the expected content type before caching.
// Version-pinned = immutable, so cache-first is safe. Map tiles and
// every other cross-origin request are never cached.
const LEAFLET_HOSTS = {
  'cdn.jsdelivr.net': /^\/npm\/leaflet@1\.9\.4\/dist\/leaflet\.(js|css)$/,
  'unpkg.com': /^\/leaflet@1\.9\.4\/dist\/leaflet\.(js|css)$/,
  'cdnjs.cloudflare.com': /^\/ajax\/libs\/leaflet\/1\.9\.4\/leaflet\.(js|css)$/
};
function leafletCacheable(url) {
  const re = LEAFLET_HOSTS[url.hostname];
  return url.protocol === 'https:' && !!re && re.test(url.pathname);
}
function leafletTypeOk(url, r) {
  if (!r || !r.ok) return false; // opaque/error responses never cached
  const ct = (r.headers.get('content-type') || '').toLowerCase();
  return url.pathname.endsWith('.css') ? ct.includes('text/css')
    : ct.includes('javascript') || ct.includes('ecmascript');
}
// Normalize query variants to the canonical shell key: ?r= cache-busters,
// ?app/?mode, stale ?v= all map to the one precached entry.
function normalizeShellKey(url) {
  if (FALLBACK[url.pathname]) return FALLBACK[url.pathname]; // any ?v=/?r= variant
  const p = url.pathname === '/' ? '/index.html' : url.pathname;
  if (!SHELL_PATHS.has(p) && !SHELL_PATHS.has(url.pathname)) return null;
  const canonical = SHELL.find(u => u.split('?')[0] === p) || SHELL.find(u => u.split('?')[0] === url.pathname);
  return canonical || null;
}
async function matchCurrent(key) {
  if (!key) return null;
  const c = await caches.open(CACHE); // scoped: current cache only
  return c.match(key);
}
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    await caches.delete(STAGING).catch(() => {});
    const staging = await caches.open(STAGING);
    // final65: remember whether CACHE pre-existed. A failed promote of a
    // brand-new version cache must delete the partial copy (never leave
    // a half shell behind); a pre-existing same-version cache only ever
    // receives hash-verified identical shell bytes, so it stays valid.
    const hadCache = (await caches.keys()).includes(CACHE);
    let promoteStarted = false;
    try {
      // final62 resilient precache: capped parallelism (6) + one retry
      // per file; still all-or-nothing via staging/atomic promote.
      const queue = SHELL.slice();
      const worker = async () => {
        while (queue.length) {
          const u = queue.shift();
          let lastErr = null;
          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              const r = await fetch(u, { cache: 'reload' });
              if (!(await shellBodyOk(u, r))) throw new Error('shell invalid/truncated: ' + u + ' ' + (r && r.status) + ' ' + (r && r.headers.get('content-type')));
              await staging.put(u, r);
              lastErr = null;
              break;
            } catch (e) { lastErr = e; }
          }
          if (lastErr) throw lastErr;
        }
      };
      await Promise.all(Array.from({ length: Math.min(6, SHELL.length) }, worker));
      if (!(await precacheComplete(staging))) throw new Error('shell precache incomplete');
      // final65: the precached index must belong to THIS version. If a
      // newer deploy flipped mid-install and only index.html changed
      // (chunk bytes identical, hashes pass), caching that index here
      // would skew every offline open. Fail install; old cache serves.
      const stagedIndex = await staging.match('/index.html');
      const stagedText = stagedIndex ? await stagedIndex.text() : '';
      const stagedV = (stagedText.match(/[?&]v=(final\d+)/) || [])[1];
      if (stagedV && VERSION && stagedV !== VERSION) throw new Error('staged index version skew: ' + stagedV + ' != ' + VERSION);
      // atomic promote: copy verified staging into CACHE, verify, drop staging
      promoteStarted = true;
      const target = await caches.open(CACHE);
      for (const u of SHELL) {
        const hit = await staging.match(u);
        if (!hit) throw new Error('staging missing: ' + u);
        await target.put(u, hit.clone());
      }
      if (!(await precacheComplete(target))) throw new Error('promote incomplete');
      await caches.delete(STAGING);
    } catch (err) {
      await caches.delete(STAGING).catch(() => {}); // old cache untouched
      // final65 precache/promote failure must not poison anything: drop
      // a partial brand-new CACHE; the previous version cache (a
      // different name) was never written to and keeps serving.
      if (promoteStarted && !hadCache) await caches.delete(CACHE).catch(() => {});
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
  if (e.request.method !== 'GET') return;
  if (url.origin !== self.location.origin) {
    if (!leafletCacheable(url)) return; // other cross-origin: browser default
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(e.request);
      if (hit) return hit; // pinned version: cache-first, no revalidation
      try {
        const r = await fetch(e.request);
        if (leafletTypeOk(url, r)) { const copy = r.clone(); c.put(e.request, copy).catch(() => {}); }
        return r;
      } catch {
        return hit || new Response('', { status: 504, statusText: 'Offline' });
      }
    })());
    return;
  }
  if (url.pathname.startsWith('/api/') || url.pathname.endsWith('.apk')) return;
  if (e.request.mode === 'navigate') {
    e.respondWith((async () => {
      const key = normalizeShellKey(url) || '/index.html';
      try {
        const r = await fetch(e.request);
        // final59 invalid navigation response (error page/truncated/wrong
        // type) falls back to the cached shell, never shown as-is.
        if (await shellBodyOk(key, r)) {
          // final65: a newer index.html is served as-is (its ?v= chunk
          // requests bypass this cache below, so the page stays one
          // consistent version) but is NEVER written into this cache.
          // Only hash-verified manifest pages may be runtime-cached.
          if (key === '/index.html') {
            try {
              const text = await r.clone().text();
              const v = (text.match(/[?&]v=(final\d+)/) || [])[1];
              if (v && VERSION && v !== VERSION) requestUpdateCheck();
            } catch {}
          } else if (runtimeCacheable(key)) {
            const copy = r.clone();
            caches.open(CACHE).then(c => c.put(key, copy)).catch(() => {});
          }
          return r;
        }
        // Hash/type mismatch on a manifest page = newer deploy: keep
        // serving this version's cached page and check for the new worker.
        if (r && r.ok && runtimeCacheable(key)) requestUpdateCheck();
        return (await matchCurrent(key)) || (await matchCurrent('/index.html')) || (await matchCurrent('/offline.html')) || r;
      } catch {
        return (await matchCurrent(key)) || (await matchCurrent('/index.html')) || (await matchCurrent('/offline.html'));
      }
    })());
    return;
  }
  // final65 version skew: a newer index asking for its own ?v= assets
  // must get them from the network, never this cache's old chunks, and
  // the response is never written into this cache. Offline it fails
  // (504) rather than serving old code the new loader would hash-reject.
  if (versionMismatch(url)) {
    requestUpdateCheck();
    e.respondWith(fetch(e.request).catch(() => new Response('', { status: 504, statusText: 'Offline' })));
    return;
  }
  e.respondWith((async () => {
    const key = normalizeShellKey(url); // query variants -> canonical shell entry
    const hit = key ? await matchCurrent(key) : null;
    if (hit) {
      // Cache-first for this version; background revalidation may only
      // refresh hash-verified manifest bytes. A mismatch means a newer
      // deploy: keep serving the consistent old shell, check for update.
      fetch(e.request).then(async r => {
        if (!key || !runtimeCacheable(key)) return;
        if (await shellBodyOk(key, r)) {
          const copy = r.clone();
          caches.open(CACHE).then(c => c.put(key, copy)).catch(() => {});
        } else if (r && r.ok && shellTypeOk(key, r)) requestUpdateCheck();
      }).catch(() => {});
      return hit;
    }
    try {
      const r = await fetch(e.request);
      if (key && runtimeCacheable(key)) {
        if (await shellBodyOk(key, r)) {
          const copy = r.clone();
          caches.open(CACHE).then(c => c.put(key, copy)).catch(() => {});
        } else if (r && r.ok && shellTypeOk(key, r)) {
          // Foreground hash mismatch: this page needs shell bytes the
          // server no longer serves for this version. Recover once:
          // clear the stale cache and reload into the fresh shell.
          recoverStaleShell().catch(() => {});
        }
      }
      return r;
    } catch {
      return (FALLBACK[url.pathname] ? await chunkConcat(url.pathname) : null)
        || new Response('', { status: 504, statusText: 'Offline' });
    }
  })());
});

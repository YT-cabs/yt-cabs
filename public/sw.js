// YT Cabs PWA cache (final59). Cached UI opens offline; booking, live
// tracking and AI help still need internet. /api/ is NEVER cached.
const CACHE = 'yt-cabs-final64';
const SHELL = ["/", "/index.html", "/offline.html", "/manifest.json", "/bug-ai.js?v=final64", "/contact.html", "/privacy.html", "/terms.html", "/refund.html", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/logo.png", "/c-style-0.css?v=final64", "/c-style-1.css?v=final64", "/c-style-2.css?v=final64", "/c-style-3.css?v=final64", "/c-style-4.css?v=final64", "/c-style-5.css?v=final64", "/c-style-6.css?v=final64", "/c-app-0.js?v=final64", "/c-app-1.js?v=final64", "/c-app-2.js?v=final64", "/c-app-3.js?v=final64", "/c-app-4.js?v=final64", "/c-app-5.js?v=final64", "/c-app-6.js?v=final64", "/c-app-7.js?v=final64", "/c-app-8.js?v=final64", "/c-app-9.js?v=final64", "/c-app-10.js?v=final64", "/c-app-11.js?v=final64", "/c-app-12.js?v=final64", "/c-app-13.js?v=final64", "/c-app-14.js?v=final64", "/c-app-15.js?v=final64", "/c-app-16.js?v=final64", "/c-app-17.js?v=final64", "/c-app-18.js?v=final64", "/c-app-19.js?v=final64", "/c-app-20.js?v=final64", "/c-app-21.js?v=final64"];
const CHUNK_MANIFEST = {"/c-style-0.css":[20004,"c4a1cca85781661d424451e9436d489bce7bce8dc3bb8c1b7d559616e336fe96"],"/c-style-1.css":[20002,"d8ae668aea601854ca9d191997d78bfe98639dbc8ff831096e69e208a2625768"],"/c-style-2.css":[20006,"5ea2cdc8c9690f44226549adcf2dd351811e03b883d0d92258371cb3a946c816"],"/c-style-3.css":[20006,"a9e155acc2c9ab7a3b5277d0cbf9c0298a83497c12b17cefa0316bd747a759cc"],"/c-style-4.css":[20002,"9eb9987da8607e5d8d1d57d42f9219207cdf191e7b3406e1fe1d0e4d63405d8a"],"/c-style-5.css":[20000,"e5b2a5c8f26ae259fb987671e503c1ce55b196d864e5c4fd8110e7c1c3b62bb8"],"/c-style-6.css":[18564,"4194819ee6c91027de5c46499d7a870c9aa9c82b02026d1a3ea884ca8a54fb67"],"/c-app-0.js":[21933,"8c37779cac0cfe6b3e48713ab7366cb41c9b49ed4ff5be486736217b4b0b72db"],"/c-app-1.js":[21296,"69d7b75c03b7cecbfd09882d2155028a2d816bbfa37919d5d00a6b342392efe9"],"/c-app-2.js":[21220,"9aa42e95736c308f09f6496d0c16b5d16f4a6b1641696701ff5283491819672a"],"/c-app-3.js":[20519,"26c5eb2ced56d91f6ad829531b08f7c82ee0ceced61b7095d00221991dbaeda9"],"/c-app-4.js":[21692,"8871bcb20c8502c9bc9c395c055dbc8597dc60fa69b9297d8aec93cf502d638d"],"/c-app-5.js":[22752,"0ec7cde333a43e515d96d76ef07d55f2dbcf6a2707d4be7f32f19967c73d1455"],"/c-app-6.js":[23165,"63a90a4fd19b2248c85134d640eff43f69e7bc1b84a779a03c2eaeb709782a9b"],"/c-app-7.js":[21520,"4487dfd9966f5eacc57d7d1088b3f42d715bc096d10a83c8dd9e1db2fc9380ba"],"/c-app-8.js":[22286,"f4c3b57e645e87c1cd4d5594d7dea7631fd4266753cea24e0b41fa6e7fef352d"],"/c-app-9.js":[21915,"44a9a5c4913f8a24bb8253a0e441a8ebb1903860786fed2f0ebc1cd94035efbd"],"/c-app-10.js":[22743,"ebb5cee43b658c6f95efde243369dd54edc2871353c61ec811d47a9b825b8e5b"],"/c-app-11.js":[23482,"3d1380d05d2a32377ead6a8de9f88b296932d0157d51dcae6ac8b55216b088fd"],"/c-app-12.js":[22467,"d20848f35f9b7accafb09f76da3ae5cd1e1c7e0557152392c5d6c929b3d8230c"],"/c-app-13.js":[22275,"94a46e821fe13d3de5e8b8eab977f38ff03c67da06e6e75b5d63f5c0e5390f9f"],"/c-app-14.js":[23183,"65e780dd8ed6934c84b2a83a851267e01a3b2b2d11f58f416e16af65e46d40a4"],"/c-app-15.js":[24364,"3e1a89b0b52288d37992ec146feea2fc7ee3fa5322b18ab8c3ba946098523a24"],"/c-app-16.js":[25107,"d3beb790493cf8b46f7314057f7582d768e2faffca24145554a8df0940d85200"],"/c-app-17.js":[23989,"4e578f1efff75f8a79a4d68f3d35226b44913b01d16c0238f1bc0e43ccddd173"],"/c-app-18.js":[24944,"a7bf128d7100676606150fcf4f00e5dc584726f8ee96e1ba68d608b274119539"],"/c-app-19.js":[24810,"520553e66044df1c5961ef3a0a44276fdf5847ea419aeb46340778e527d4ea57"],"/c-app-20.js":[28532,"90a6ee5d416497f5c9ebe879b053ee1e215247fd52de1b18d3d315c3132149ac"],"/c-app-21.js":[20450,"240bc24417269b433f65aaa164d3dd6799084cdf92a5bc357f17725e0e5368d5"],"/app.js":[504644,"1d21e9086de108c3aacd899846bea34a6293bb50d7c6092846c9710c86d52a54"],"/style.css":[138584,"a733b3082bc3440770657b62a7e94e291c724a85ab4495ff6a373c625a63da66"],"/bug-ai.js":[18123,"3078b2ba98933fb88ca23d820e053856ea89d9c8bbf00366698d501218417a00"],"/offline.html":[1639,"6eace073066ce86fcc9f39cfb0ac6b81a5f7809578c11de59adea072b817b4f5"],"/manifest.json":[461,"d241010f12e604042486ae5878240557f8d8dd7386316418e5338e2b0c8d49c9"],"/contact.html":[2911,"8731a9857a704b4fba656e4363212d3b88741717b421c78e43563746c384d77b"],"/privacy.html":[5189,"9fa888e8b45773ecb4899e9dbeb8c6b5db17735f331ca8fa03da9e0d7c3d28b6"],"/terms.html":[4985,"f5807aecaaf3dada23295c58185c84f720608b3168a51de70a1ca9e8835ce6c8"],"/refund.html":[4446,"62e0ce497e428d38d2b8d3b0bad19fe9898d7eef7e37277b16cc6671d595155c"],"/icons/icon-192.png":[5924,"2e00d9eb71c25dbb4ddaf5090aa5cecdd84a3d7df554c44856662d0bd4ec3ec5"],"/icons/icon-512.png":[16018,"a7d8a5a56f56ea86e989fbdcf23869f01e0e006e9960037402e06c385cae097a"],"/icons/logo.png":[7354,"82bc4dd7b7d47aa747344dcf47e01ee8ce6d892fd271ea061bd1120133aa5bdf"]}; /* final59 placeholders: make-chunks fills [byteLength,sha256] for bug-ai/icons/policy */ /* final59 pathname->[byteLength,sha256], emitted by make-chunks.py */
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
// final59 M4 staging cache + atomic promote: the new shell is built and
// verified in STAGING first; only a complete, validated staging cache is
// promoted into CACHE. A failed install deletes STAGING only — the old
// cache keeps serving untouched. Fetch matching is scoped to CACHE only
// (never caches.match across versions/staging).
const STAGING = CACHE + '-staging';
const SHELL_PATHS = new Set(SHELL.map(u => u.split('?')[0]));
// Offline fallback files: index.html loads c-app-*/c-style-* chunks first
// and falls back to single-file /app.js + /style.css when chunks fail.
// Those two are NOT in the all-or-nothing SHELL precache (that would
// double install download and could fail the whole install); instead
// they are runtime-cached after shellBodyOk validation, and offline
// with no cached copy they are synthesized by concatenating the
// precached chunks — so the fallback path works offline either way.
const FALLBACK = { '/app.js': '/app.js?v=final64', '/style.css': '/style.css?v=final64' };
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
      // atomic promote: copy verified staging into CACHE, verify, drop staging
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
          if (key === '/index.html' || SHELL.includes(key)) {
            const copy = r.clone();
            caches.open(CACHE).then(c => c.put(key, copy)).catch(() => {});
          }
          return r;
        }
        return (await matchCurrent(key)) || (await matchCurrent('/index.html')) || (await matchCurrent('/offline.html')) || r;
      } catch {
        return (await matchCurrent(key)) || (await matchCurrent('/index.html')) || (await matchCurrent('/offline.html'));
      }
    })());
    return;
  }
  e.respondWith((async () => {
    const key = normalizeShellKey(url); // query variants -> canonical shell entry
    const hit = key ? await matchCurrent(key) : null;
    const net = fetch(e.request).then(async r => {
      if (key && await shellBodyOk(key, r)) {
        const copy = r.clone();
        caches.open(CACHE).then(c => c.put(key, copy)).catch(() => {});
      }
      return r;
    }).catch(async () => hit
      || (FALLBACK[url.pathname] ? await chunkConcat(url.pathname) : null)
      || new Response('', { status: 504, statusText: 'Offline' }));
    return hit || net;
  })());
});

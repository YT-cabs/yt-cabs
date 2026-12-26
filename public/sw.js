// YT Cabs PWA cache (final59). Cached UI opens offline; booking, live
// tracking and AI help still need internet. /api/ is NEVER cached.
const CACHE = 'yt-cabs-final59';
const SHELL = ["/", "/index.html", "/offline.html", "/manifest.json", "/bug-ai.js?v=final59", "/contact.html", "/privacy.html", "/terms.html", "/refund.html", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/logo.png", "/app.js?v=final59", "/style.css?v=final59", "/c-style-0.css?v=final59", "/c-style-1.css?v=final59", "/c-style-2.css?v=final59", "/c-style-3.css?v=final59", "/c-style-4.css?v=final59", "/c-style-5.css?v=final59", "/c-style-6.css?v=final59", "/c-app-0.js?v=final59", "/c-app-1.js?v=final59", "/c-app-2.js?v=final59", "/c-app-3.js?v=final59", "/c-app-4.js?v=final59", "/c-app-5.js?v=final59", "/c-app-6.js?v=final59", "/c-app-7.js?v=final59", "/c-app-8.js?v=final59", "/c-app-9.js?v=final59", "/c-app-10.js?v=final59", "/c-app-11.js?v=final59", "/c-app-12.js?v=final59", "/c-app-13.js?v=final59", "/c-app-14.js?v=final59", "/c-app-15.js?v=final59", "/c-app-16.js?v=final59", "/c-app-17.js?v=final59", "/c-app-18.js?v=final59", "/c-app-19.js?v=final59", "/c-app-20.js?v=final59", "/c-app-21.js?v=final59"];
const CHUNK_MANIFEST = {"/c-style-0.css":[20004,"c4a1cca85781661d424451e9436d489bce7bce8dc3bb8c1b7d559616e336fe96"],"/c-style-1.css":[20002,"d8ae668aea601854ca9d191997d78bfe98639dbc8ff831096e69e208a2625768"],"/c-style-2.css":[20006,"5ea2cdc8c9690f44226549adcf2dd351811e03b883d0d92258371cb3a946c816"],"/c-style-3.css":[20006,"a9e155acc2c9ab7a3b5277d0cbf9c0298a83497c12b17cefa0316bd747a759cc"],"/c-style-4.css":[20002,"9eb9987da8607e5d8d1d57d42f9219207cdf191e7b3406e1fe1d0e4d63405d8a"],"/c-style-5.css":[20000,"e5b2a5c8f26ae259fb987671e503c1ce55b196d864e5c4fd8110e7c1c3b62bb8"],"/c-style-6.css":[18564,"4194819ee6c91027de5c46499d7a870c9aa9c82b02026d1a3ea884ca8a54fb67"],"/c-app-0.js":[21977,"2a2d45bf8efdd735ab88a09a62f29193b9e41cf7240a42943a1c9a9a19cc5cd1"],"/c-app-1.js":[21510,"acf9c38fc5a171e530dd0ce93f6c4b65ece2badeb43f7a2fe20eca85a0c95aed"],"/c-app-2.js":[20978,"4e4577d0aed31888b8bfb3d854eb4aed961f7b2aa34fffc6c9de2136d995a118"],"/c-app-3.js":[20549,"0a02936a033d308733912d455a66d66bc2bbb88749271d4084e7ef0103876103"],"/c-app-4.js":[21926,"81fb67923d8dbf401af7927bb9a0478d83572450e1546dd246d945d5b5ede929"],"/c-app-5.js":[22755,"c0c3a6bf687d96e08f3d6efdd6cd293e577be7c05eecff3894baff11b52fc0bd"],"/c-app-6.js":[22383,"723b60bc733326e1178b808a83f9496fdcd0fd582416b6b39a845c2286caecd7"],"/c-app-7.js":[22950,"ffdfa8c9bccbc4b5be90ec5509cda951e8370a6b7318ffd86529cb8a56a750df"],"/c-app-8.js":[21695,"a7b0e74823e98960a6f87ba7614211ee6048eafe538ed97103497355e18cc064"],"/c-app-9.js":[21118,"c19236e571f5f242da2cce7e6f77f64d8d40ba0eb6626279b4224df0acb0a0f1"],"/c-app-10.js":[24584,"f83c7c6a2272c5160cfa05642e18387b6c108ed3b507edcca333615fb638c6ba"],"/c-app-11.js":[22345,"c2eb93cdbeda5c7cfcedf74b1d975742e81f6aa3d49a20ecc51a7a3957c237a6"],"/c-app-12.js":[22710,"4743dd26ad85b9217541724de4f3eef255a5964d768dd2f88c6c1a8db8c40729"],"/c-app-13.js":[21720,"9992cccc735815d2852ef7f10fc4edbadee842a41886689e39ada464ee9e02aa"],"/c-app-14.js":[24469,"51e9dab8d5c855d3d0cea6845f8b014c9c73629bfeef62ec6548354544c62f02"],"/c-app-15.js":[24868,"dc00dd9a8b30850b066af246e4614683969a118d3ddbd8ce05a22e1b7399419b"],"/c-app-16.js":[24181,"18a86823c4ce2f2103071ebbb13d7e8e698719e43e1155fd2052facdcd6d55a1"],"/c-app-17.js":[26223,"fefb9b0b90a1914af8d1a86df628e9e787c80212d6b9e26b8f52f6095781a043"],"/c-app-18.js":[24236,"b38df1e1c6048d5a5b4290729f781099a3dabc7d4ba2514e5b5c36e150c055b7"],"/c-app-19.js":[29062,"087a048548b76ee7e75033ac996639c9b33e431eb4843cbfbb935e18cbbbfb45"],"/c-app-20.js":[20751,"7aa8ac79726a15241bac907e55706a2154fb342b78a74d8d65d6634f46d50415"],"/c-app-21.js":[2975,"c926079e6fac2f5dae4da1ac2708c1112b952389cb44e3aaa9b45a736876169b"],"/app.js":[485965,"4f83af8e7e4de63bfda521f82edfa7291d5f9391f2ecb5fc27853c4e5ad7b9ef"],"/style.css":[138584,"a733b3082bc3440770657b62a7e94e291c724a85ab4495ff6a373c625a63da66"],"/bug-ai.js":[18123,"b5f83db0e65356ed1a66a361e0473ac409881465a55a47f46d98defbea14f307"],"/offline.html":[1639,"6eace073066ce86fcc9f39cfb0ac6b81a5f7809578c11de59adea072b817b4f5"],"/manifest.json":[461,"d241010f12e604042486ae5878240557f8d8dd7386316418e5338e2b0c8d49c9"],"/contact.html":[2911,"8731a9857a704b4fba656e4363212d3b88741717b421c78e43563746c384d77b"],"/privacy.html":[5189,"9fa888e8b45773ecb4899e9dbeb8c6b5db17735f331ca8fa03da9e0d7c3d28b6"],"/terms.html":[4985,"f5807aecaaf3dada23295c58185c84f720608b3168a51de70a1ca9e8835ce6c8"],"/refund.html":[4446,"62e0ce497e428d38d2b8d3b0bad19fe9898d7eef7e37277b16cc6671d595155c"],"/icons/icon-192.png":[5924,"2e00d9eb71c25dbb4ddaf5090aa5cecdd84a3d7df554c44856662d0bd4ec3ec5"],"/icons/icon-512.png":[16018,"a7d8a5a56f56ea86e989fbdcf23869f01e0e006e9960037402e06c385cae097a"],"/icons/logo.png":[7354,"82bc4dd7b7d47aa747344dcf47e01ee8ce6d892fd271ea061bd1120133aa5bdf"]}; /* final59 placeholders: make-chunks fills [byteLength,sha256] for bug-ai/icons/policy */ /* final59 pathname->[byteLength,sha256], emitted by make-chunks.py */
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
// Normalize query variants to the canonical shell key: ?r= cache-busters,
// ?app/?mode, stale ?v= all map to the one precached entry.
function normalizeShellKey(url) {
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
      await Promise.all(SHELL.map(async u => {
        const r = await fetch(u, { cache: 'reload' });
        if (!(await shellBodyOk(u, r))) throw new Error('shell invalid/truncated: ' + u + ' ' + (r && r.status) + ' ' + (r && r.headers.get('content-type')));
        await staging.put(u, r);
      }));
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
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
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
    }).catch(() => hit);
    return hit || net;
  })());
});

// YT Cabs PWA cache (final59). Cached UI opens offline; booking, live
// tracking and AI help still need internet. /api/ is NEVER cached.
const CACHE = 'yt-cabs-final66';
const SHELL = ["/", "/index.html", "/offline.html", "/manifest.json", "/bug-ai.js?v=final66", "/contact.html", "/privacy.html", "/terms.html", "/refund.html", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/logo.png", "/vendor/leaflet/leaflet.js?v=final66", "/vendor/leaflet/leaflet.css?v=final66", "/vendor/leaflet/images/layers.png", "/vendor/leaflet/images/layers-2x.png", "/vendor/leaflet/images/marker-icon.png", "/vendor/leaflet/images/marker-icon-2x.png", "/vendor/leaflet/images/marker-shadow.png", "/c-style-0.css?v=final66", "/c-style-1.css?v=final66", "/c-style-2.css?v=final66", "/c-style-3.css?v=final66", "/c-style-4.css?v=final66", "/c-style-5.css?v=final66", "/c-style-6.css?v=final66", "/c-style-7.css?v=final66", "/c-app-0.js?v=final66", "/c-app-1.js?v=final66", "/c-app-2.js?v=final66", "/c-app-3.js?v=final66", "/c-app-4.js?v=final66", "/c-app-5.js?v=final66", "/c-app-6.js?v=final66", "/c-app-7.js?v=final66", "/c-app-8.js?v=final66", "/c-app-9.js?v=final66", "/c-app-10.js?v=final66", "/c-app-11.js?v=final66", "/c-app-12.js?v=final66", "/c-app-13.js?v=final66", "/c-app-14.js?v=final66", "/c-app-15.js?v=final66", "/c-app-16.js?v=final66", "/c-app-17.js?v=final66", "/c-app-18.js?v=final66", "/c-app-19.js?v=final66", "/c-app-20.js?v=final66", "/c-app-21.js?v=final66", "/c-app-22.js?v=final66", "/c-app-23.js?v=final66"];
const CHUNK_MANIFEST = {"/c-style-0.css":[20004,"c4a1cca85781661d424451e9436d489bce7bce8dc3bb8c1b7d559616e336fe96"],"/c-style-1.css":[20002,"d8ae668aea601854ca9d191997d78bfe98639dbc8ff831096e69e208a2625768"],"/c-style-2.css":[20006,"5ea2cdc8c9690f44226549adcf2dd351811e03b883d0d92258371cb3a946c816"],"/c-style-3.css":[20006,"a9e155acc2c9ab7a3b5277d0cbf9c0298a83497c12b17cefa0316bd747a759cc"],"/c-style-4.css":[20002,"9eb9987da8607e5d8d1d57d42f9219207cdf191e7b3406e1fe1d0e4d63405d8a"],"/c-style-5.css":[20000,"e5b2a5c8f26ae259fb987671e503c1ce55b196d864e5c4fd8110e7c1c3b62bb8"],"/c-style-6.css":[20000,"957fe897b92db479e100d6588fb91b59d7b627c12df82a92d502bd69693c4c3c"],"/c-style-7.css":[752,"0e381c8a3c0f623fdc8ecabdec2225db266de32eac5c4e772cf85a926c087283"],"/c-app-0.js":[21684,"6d86ec2ea395cc3c089c00986b3f37e756711d0bc8262e0935580c15c6742be1"],"/c-app-1.js":[21081,"1a17888648cc436703942b53dbc542d239bcf73d5c72d1d29bdb8c637b3747c6"],"/c-app-2.js":[21237,"9500bd46d0c695a8511d18d685c1dab53dae16bb3433f0115c96b0ff2a6d9429"],"/c-app-3.js":[20785,"f6cc809c65149839abcf46a0964f17a8f04100194bba7bbb1fa48ebaa50bc6c7"],"/c-app-4.js":[21652,"11f2b2103ceb24a057dbc7c9c16333096a1290841a6b5dbb9a8ed853094b6d4b"],"/c-app-5.js":[21796,"fbeacd42d2e8ab3450f7fe3a7ecc2f29ab51e89b219383fb1e6717b4f2ec31bc"],"/c-app-6.js":[23069,"23d56c0c5a9b668fa3519999918428cedca182b485ed3f5db87245d1db3aeb56"],"/c-app-7.js":[21759,"76e00f9d7a73d96f3e4c5c0ed1744031db1854f3796021687db08aba7ab38b4d"],"/c-app-8.js":[23076,"7d043015dea04df2cec1e9cb14c889f7e95ce4bf5fab56d8d24004e76cae076a"],"/c-app-9.js":[21834,"edb4341ff0f360a90b80a4d9914ae63d2e13a26b06ed76f48142da25653e365e"],"/c-app-10.js":[20748,"05c059dbc0284086e68ba6830fb3f2f07ca383b9810d009bc0694d360c699e44"],"/c-app-11.js":[25006,"7036a34424fc3f0d3ce3d0b5b86cfd9bf666c49637da6729d212fb020af05052"],"/c-app-12.js":[22055,"73522e5999d9a203a590e421f714439be0324eaf45bacb7d7b5c1dc0dd5cdac1"],"/c-app-13.js":[22859,"47ade5009a53e1801f5a038f0f716572ae6945a34815e82c5a7a63b14357b973"],"/c-app-14.js":[21684,"d76ecda905d3d2efddaae194c5377d89430873f810cae33b7124afec856c2c31"],"/c-app-15.js":[24567,"79dff1b7186c9f2abc25b057cf98096a55af5f005f9ffdb01363db21992ee6e6"],"/c-app-16.js":[25245,"73f7a26be541819dc25f18e8c5de0db34479532bb926bbdc54d40fca9ff457f7"],"/c-app-17.js":[23764,"8dfd3ac01acac53e3e711b9369720d62ce5dee7df7bbff1d812f5afd2e856ca4"],"/c-app-18.js":[25862,"51485058da7d0f7f01a90450bf650f41c92d4a3097dad3a18a1f48ef7ba78775"],"/c-app-19.js":[21684,"cc8c66e4f4478b41aadb1f822bce2e15710662051f218a44ce9a468b953e25aa"],"/c-app-20.js":[24390,"d40cf56747351189b84fc87be965bc0511b4f93caf689095786c21933f2b149c"],"/c-app-21.js":[28957,"5ab33e633d4b5e8b0cbe90c09494f855e478ad96fb2593ea66170f5652db1cb1"],"/c-app-22.js":[20848,"1153f80110e345a01b61eaf9ce4885ee16b55b08db0cdad5855ce347c59829c2"],"/c-app-23.js":[4684,"29d7debc119e941d53eae4d4b39731b425cd47937003ce007f3365365473215e"],"/app.js":[530326,"e06347c2adfd972c5a61d2d0be213f77bb676d8af17b86d8735826455a5821ce"],"/style.css":[140772,"7839e413e56fd90385e8e867db48411e6842b3ee13bac1a46e74fa8c768f36db"],"/bug-ai.js":[18123,"cd1b5e3248fd87a0b6a2b5bfb9e3b6816c289018b59bd7156d0a816c05bb344a"],"/offline.html":[1639,"6eace073066ce86fcc9f39cfb0ac6b81a5f7809578c11de59adea072b817b4f5"],"/manifest.json":[461,"d241010f12e604042486ae5878240557f8d8dd7386316418e5338e2b0c8d49c9"],"/contact.html":[2911,"8731a9857a704b4fba656e4363212d3b88741717b421c78e43563746c384d77b"],"/privacy.html":[5189,"9fa888e8b45773ecb4899e9dbeb8c6b5db17735f331ca8fa03da9e0d7c3d28b6"],"/terms.html":[4985,"f5807aecaaf3dada23295c58185c84f720608b3168a51de70a1ca9e8835ce6c8"],"/refund.html":[4446,"62e0ce497e428d38d2b8d3b0bad19fe9898d7eef7e37277b16cc6671d595155c"],"/icons/icon-192.png":[5924,"2e00d9eb71c25dbb4ddaf5090aa5cecdd84a3d7df554c44856662d0bd4ec3ec5"],"/icons/icon-512.png":[16018,"a7d8a5a56f56ea86e989fbdcf23869f01e0e006e9960037402e06c385cae097a"],"/icons/logo.png":[7354,"82bc4dd7b7d47aa747344dcf47e01ee8ce6d892fd271ea061bd1120133aa5bdf"],"/vendor/leaflet/leaflet.js":[147552,"db49d009c841f5ca34a888c96511ae936fd9f5533e90d8b2c4d57596f4e5641a"],"/vendor/leaflet/leaflet.css":[14806,"a7837102824184820dfa198d1ebcd109ff6d0ff9a2672a074b9a1b4d147d04c6"],"/vendor/leaflet/images/layers.png":[696,"1dbbe9d028e292f36fcba8f8b3a28d5e8932754fc2215b9ac69e4cdecf5107c6"],"/vendor/leaflet/images/layers-2x.png":[1259,"066daca850d8ffbef007af00b06eac0015728dee279c51f3cb6c716df7c42edf"],"/vendor/leaflet/images/marker-icon.png":[1466,"574c3a5cca85f4114085b6841596d62f00d7c892c7b03f28cbfa301deb1dc437"],"/vendor/leaflet/images/marker-icon-2x.png":[2464,"00179c4c1ee830d3a108412ae0d294f55776cfeb085c60129a39aa6fc4ae2528"],"/vendor/leaflet/images/marker-shadow.png":[618,"264f5c640339f042dd729062cfc04c17f8ea0f29882b538e3848ed8f10edb4da"]}; /* final59 placeholders: make-chunks fills [byteLength,sha256] for bug-ai/icons/policy */ /* final59 pathname->[byteLength,sha256], emitted by make-chunks.py */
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
    // final66 marker = {v, at, count} in its own cache, which activate
    // now preserves (it used to delete it, so recovery looped). Max ONE
    // recovery reload per version per hour.
    const marker = await caches.open(RECOVERY);
    const prev = await marker.match('/yt-recovery');
    let prevRec = null;
    if (prev) { try { prevRec = JSON.parse(await prev.text()); } catch { prevRec = null; } }
    const now = Date.now();
    if (prevRec && prevRec.v === VERSION && now - Number(prevRec.at || 0) < 60 * 60 * 1000
        && Number(prevRec.count || 0) >= 1) return; // already recovered this version within the hour
    const count = prevRec && prevRec.v === VERSION && now - Number(prevRec.at || 0) < 60 * 60 * 1000
      ? Number(prevRec.count || 0) + 1 : 1;
    await marker.put('/yt-recovery', new Response(JSON.stringify({ v: VERSION, at: now, count }),
      { headers: { 'content-type': 'application/json' } }));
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
const FALLBACK = { '/app.js': '/app.js?v=final66', '/style.css': '/style.css?v=final66' };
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
    await Promise.all(ks.filter(k => k !== CACHE && k !== RECOVERY).map(k => caches.delete(k))); // final66 recovery marker survives activate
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

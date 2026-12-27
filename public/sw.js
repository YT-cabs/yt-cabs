// YT Cabs PWA cache (final59). Cached UI opens offline; booking, live
// tracking and AI help still need internet. /api/ is NEVER cached.
const CACHE = 'yt-cabs-final70';
const SHELL = ["/", "/index.html", "/offline.html", "/manifest.json", "/bug-ai.js?v=final70", "/contact.html", "/privacy.html", "/terms.html", "/refund.html", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/logo.png", "/vendor/leaflet/leaflet.js?v=final70", "/vendor/leaflet/leaflet.css?v=final70", "/vendor/leaflet/images/layers.png", "/vendor/leaflet/images/layers-2x.png", "/vendor/leaflet/images/marker-icon.png", "/vendor/leaflet/images/marker-icon-2x.png", "/vendor/leaflet/images/marker-shadow.png", "/c-style-0.css?v=final70", "/c-style-1.css?v=final70", "/c-style-2.css?v=final70", "/c-style-3.css?v=final70", "/c-style-4.css?v=final70", "/c-style-5.css?v=final70", "/c-style-6.css?v=final70", "/c-style-7.css?v=final70", "/c-app-0.js?v=final70", "/c-app-1.js?v=final70", "/c-app-2.js?v=final70", "/c-app-3.js?v=final70", "/c-app-4.js?v=final70", "/c-app-5.js?v=final70", "/c-app-6.js?v=final70", "/c-app-7.js?v=final70", "/c-app-8.js?v=final70", "/c-app-9.js?v=final70", "/c-app-10.js?v=final70", "/c-app-11.js?v=final70", "/c-app-12.js?v=final70", "/c-app-13.js?v=final70", "/c-app-14.js?v=final70", "/c-app-15.js?v=final70", "/c-app-16.js?v=final70", "/c-app-17.js?v=final70", "/c-app-18.js?v=final70", "/c-app-19.js?v=final70", "/c-app-20.js?v=final70", "/c-app-21.js?v=final70", "/c-app-22.js?v=final70", "/c-app-23.js?v=final70", "/c-app-24.js?v=final70", "/c-app-25.js?v=final70", "/c-app-26.js?v=final70"];
const CHUNK_MANIFEST = {"/c-style-0.css":[20004,"874b17183951b4d7f292231e81ad624a1a2054415e3edfd6d6efd80d846c271e"],"/c-style-1.css":[20002,"fdaa3f3a753fdc800e4785d3f62f009c8a6df2e2f3e7b2b1fdc2e2bc472babeb"],"/c-style-2.css":[20006,"d7d5b355a5fb04c7add80361cd850030d545a8f27075ffb91de023aae54c9bad"],"/c-style-3.css":[20006,"410669e2838b7f1597d132f02f3a2a2cdf71a61109921aa6f00329f35a7f9be4"],"/c-style-4.css":[20002,"12b4641967fd37e8e203262d39fc31138a54adec3f7e0327dc8351beef270c2e"],"/c-style-5.css":[20000,"cc27ce7238e6a8d792ca75867c525abf7cfa5406599201b34c96b6cecd28363a"],"/c-style-6.css":[20000,"596c583f05fd43e224f3eeb88b5d06e124b5ec205e85d00825bd32937376c30a"],"/c-style-7.css":[1562,"ff2a94186127f6f6aca3549bcaab1e1ff9520bf38ed79d6b9a272caaf1d5dfea"],"/c-app-0.js":[21542,"ccfaedd597b0f0e1bed56ed17bc00919d58be36252f7091816f7ec247fea69b4"],"/c-app-1.js":[21225,"5f5da9c48df979c4ae0248f36133cd21a13b4246742b8f8580c0a71cc642655b"],"/c-app-2.js":[21000,"8eb65f56ccd01d0fde55b80fbba788017097a555a88e91bd5f723b8c4b520b05"],"/c-app-3.js":[21016,"8e90fb575deb569db15cfc3b575dd6b629b984a6ea9a9b8cebb9cee86b620690"],"/c-app-4.js":[20322,"b65d5a71ca13afdff768801f2e5aee39e85a9c8377c8503fd3063e7c860de3e3"],"/c-app-5.js":[21590,"71c61ab3d9b8f311c246caae5472c03854db24fc0af1f2a8aa6632763a3643e2"],"/c-app-6.js":[21138,"c6c18bfb65b7fab84f5e6b5d5de7535eee1ee25097f10fa75f0114d77cedf9b8"],"/c-app-7.js":[22674,"978989f902d04afab8c82a32c3460eee0a911ef16aadace566fafdb4d5250959"],"/c-app-8.js":[22503,"5907fa479a775b835391f13c5960469083701e16887cc7c44c86c2a193d12fc7"],"/c-app-9.js":[21593,"1bfdc505584984f999e7c0e393c506457ee788a714a34a5432ba22d72ea29943"],"/c-app-10.js":[22081,"9273955c0d4b2a6324f6431cbf809d77e06ff3a4c07cdb7bd7183e50769c68ba"],"/c-app-11.js":[21893,"02b693d348db096c869b87b5bdbc1919c8722b3d8a849948184131567208dde3"],"/c-app-12.js":[21925,"49215e140cb61c548ad3b7067bbf52a93caea643260ec44fa3f9149ceac9931a"],"/c-app-13.js":[24066,"7e15cdd0fb8acc076a355e0de2d8577f2d9dfdd4ada654bd7a0548807ec544a4"],"/c-app-14.js":[22032,"a200c485014eaf4b0393a052ece9e5416fc22580ce8fd926e8502f68e8db9c1f"],"/c-app-15.js":[22141,"d6e4710a397abe62d9c006f509b3af380be81a4add79da9f6cb8f464c43b2fc5"],"/c-app-16.js":[21549,"c4d0a7658846d50bdaeb39bb8254e228f0e7615c949b76893d646b1f6342df55"],"/c-app-17.js":[23693,"2236e11b87c1c99e449f5959a3160593d234919e20abc1019f18a5ca47364a57"],"/c-app-18.js":[24392,"57e110d0dab785e53fd53d81afbe7c23985fb77d8a0d4464b08c1659b66e09fd"],"/c-app-19.js":[24653,"9c444a3115ce9ba1ce9eae215eaab06c109c22f1e535e4d6da5ef09bc0205274"],"/c-app-20.js":[25156,"5b2d99110a34d0893f236f722685a1c754fc3866a5b03fdf22205a43ca504685"],"/c-app-21.js":[23030,"0dc33b5face7cd41795a6915ca568c850441a9c51f41170e40dae344848b2855"],"/c-app-22.js":[21868,"e9275e3aca3b88f5d724bcc643f103530b332cae169951bb6620c65ccf0b8867"],"/c-app-23.js":[22048,"9f100e7c178c6ac8858c2202291d651731bcf1ac3e1b48d6da07ddeacf31a4ca"],"/c-app-24.js":[28515,"9ecc99cbd5d9ce7870aea0cbcfd66a4f8f723065f63b11578acd87ced9ab9438"],"/c-app-25.js":[24113,"2a363f3464585d632c78aaf17da7d8af4b29f7b09d0533389178867b0199ce0b"],"/c-app-26.js":[19294,"df368bdfb187842d22ca7e162df51f94f0b9ec824a5794582d6610e893f82d1f"],"/app.js":[607052,"7d438f4b42ab671b3bf5763f3e21d48ee388684498d91dfecc20488e7c72612a"],"/style.css":[141582,"2fa20c25b6c0a4c710b71e9804c1bbcb729416d867b02577d76bbc75fcdd49ba"],"/bug-ai.js":[18443,"938f7ffff48de54b0e73d3631e3dfd942a08edf5afd6f57187b1a23d821a26aa"],"/offline.html":[1639,"6eace073066ce86fcc9f39cfb0ac6b81a5f7809578c11de59adea072b817b4f5"],"/manifest.json":[461,"d241010f12e604042486ae5878240557f8d8dd7386316418e5338e2b0c8d49c9"],"/contact.html":[2911,"8731a9857a704b4fba656e4363212d3b88741717b421c78e43563746c384d77b"],"/privacy.html":[5189,"9fa888e8b45773ecb4899e9dbeb8c6b5db17735f331ca8fa03da9e0d7c3d28b6"],"/terms.html":[4985,"f5807aecaaf3dada23295c58185c84f720608b3168a51de70a1ca9e8835ce6c8"],"/refund.html":[4446,"62e0ce497e428d38d2b8d3b0bad19fe9898d7eef7e37277b16cc6671d595155c"],"/icons/icon-192.png":[5924,"2e00d9eb71c25dbb4ddaf5090aa5cecdd84a3d7df554c44856662d0bd4ec3ec5"],"/icons/icon-512.png":[16018,"a7d8a5a56f56ea86e989fbdcf23869f01e0e006e9960037402e06c385cae097a"],"/icons/logo.png":[7354,"82bc4dd7b7d47aa747344dcf47e01ee8ce6d892fd271ea061bd1120133aa5bdf"],"/vendor/leaflet/leaflet.js":[147552,"db49d009c841f5ca34a888c96511ae936fd9f5533e90d8b2c4d57596f4e5641a"],"/vendor/leaflet/leaflet.css":[14806,"a7837102824184820dfa198d1ebcd109ff6d0ff9a2672a074b9a1b4d147d04c6"],"/vendor/leaflet/images/layers.png":[696,"1dbbe9d028e292f36fcba8f8b3a28d5e8932754fc2215b9ac69e4cdecf5107c6"],"/vendor/leaflet/images/layers-2x.png":[1259,"066daca850d8ffbef007af00b06eac0015728dee279c51f3cb6c716df7c42edf"],"/vendor/leaflet/images/marker-icon.png":[1466,"574c3a5cca85f4114085b6841596d62f00d7c892c7b03f28cbfa301deb1dc437"],"/vendor/leaflet/images/marker-icon-2x.png":[2464,"00179c4c1ee830d3a108412ae0d294f55776cfeb085c60129a39aa6fc4ae2528"],"/vendor/leaflet/images/marker-shadow.png":[618,"264f5c640339f042dd729062cfc04c17f8ea0f29882b538e3848ed8f10edb4da"]}; /* final59 placeholders: make-chunks fills [byteLength,sha256] for bug-ai/icons/policy */ /* final59 pathname->[byteLength,sha256], emitted by make-chunks.py */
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
// final70: a window client mid-payment/booking must never be reloaded
// by recovery. The page answers 'yt-busy-check' on the message port;
// no answer (old page / no postMessage) = not busy.
async function clientBusy(c) {
  // final70 fail CLOSED: a client that does not answer (old page with
  // no listener, blocked main thread mid-checkout) is treated as busy.
  // The old 400ms fail-open could reload a page mid-payment.
  return new Promise(res => {
    if (!c || typeof c.postMessage !== 'function' || typeof MessageChannel === 'undefined') return res(true);
    let done = false, ch = null;
    const finish = v => { if (!done) { done = true;
      try { if (ch) ch.port1.close(); } catch {} res(!!v); } };
    try {
      ch = new MessageChannel();
      try { if (ch.port1.unref) ch.port1.unref(); } catch {} // Node test harness only
      ch.port1.onmessage = e => finish(e && e.data && e.data.busy);
      setTimeout(() => finish(true), 1500);
      c.postMessage({ type: 'yt-busy-check' }, [ch.port2]);
    } catch { finish(true); }
  });
}
async function anyClientBusy(clients) {
  const answers = await Promise.all((clients || []).map(clientBusy));
  return answers.some(Boolean);
}
async function recoverStaleShell() {
  if (recoveryDone) return; recoveryDone = true;
  try {
    // final70 busy check BEFORE burning the once-per-hour marker or
    // deleting caches: mid-payment recovery is deferred, not lost.
    const windowClients = await self.clients.matchAll({ type: 'window' }).catch(() => []);
    if (await anyClientBusy(windowClients)) { recoveryDone = false; return; }
    // final70 marker = {v, at, count} in its own cache, which activate
    // now preserves (it used to delete it, so recovery looped). Max ONE
    // recovery reload per version per hour.
    const marker = await caches.open(RECOVERY);
    const prev = await marker.match('/yt-recovery');
    let prevRec = null;
    if (prev) { try { prevRec = JSON.parse(await prev.text()); } catch { prevRec = null; } }
    const now = Date.now();
    if (prevRec && prevRec.v === VERSION && now - Number(prevRec.at || 0) < 60 * 60 * 1000
        && Number(prevRec.count || 0) >= 1) return; // already recovered this version within the hour
    // final70 second busy check immediately before the destructive
    // step: a payment that started during the marker read defers the
    // whole recovery (marker unburned, caches intact).
    if (await anyClientBusy(windowClients)) { recoveryDone = false; return; }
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
    // final70 per-client recheck at the navigate moment: a client that
    // became busy meanwhile is NOT navigated (its next open is fresh
    // anyway, cache already cleared); idle clients still recover.
    await Promise.all(clients.map(async c => {
      if (await clientBusy(c)) return;
      if (c.navigate) await c.navigate(c.url).catch(() => {});
    }));
  } catch {}
}
// Offline fallback files: index.html loads c-app-*/c-style-* chunks first
// and falls back to single-file /app.js + /style.css when chunks fail.
// Those two are NOT in the all-or-nothing SHELL precache (that would
// double install download and could fail the whole install); instead
// they are runtime-cached after shellBodyOk validation, and offline
// with no cached copy they are synthesized by concatenating the
// precached chunks — so the fallback path works offline either way.
const FALLBACK = { '/app.js': '/app.js?v=final70', '/style.css': '/style.css?v=final70' };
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
    await Promise.all(ks.filter(k => k !== CACHE && k !== RECOVERY).map(k => caches.delete(k))); // final70 recovery marker survives activate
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

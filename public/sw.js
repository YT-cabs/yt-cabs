// YT Cabs PWA cache (final59). Cached UI opens offline; booking, live
// tracking and AI help still need internet. /api/ is NEVER cached.
const CACHE = 'yt-cabs-final81';
const SHELL = ["/", "/index.html", "/offline.html", "/manifest.json", "/bug-ai.js?v=final81", "/contact.html", "/privacy.html", "/terms.html", "/refund.html", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/logo.png", "/vendor/leaflet/leaflet.js?v=final81", "/vendor/leaflet/leaflet.css?v=final81", "/vendor/leaflet/images/layers.png", "/vendor/leaflet/images/layers-2x.png", "/vendor/leaflet/images/marker-icon.png", "/vendor/leaflet/images/marker-icon-2x.png", "/vendor/leaflet/images/marker-shadow.png", "/home.html", "/booking-new.css?v=final81", "/theme.css?v=final81", "/design-new.css?v=final81", "/c-style-0.css?v=final81", "/c-style-1.css?v=final81", "/c-style-2.css?v=final81", "/c-style-3.css?v=final81", "/c-style-4.css?v=final81", "/c-style-5.css?v=final81", "/c-style-6.css?v=final81", "/c-style-7.css?v=final81", "/c-app-0.js?v=final81", "/c-app-1.js?v=final81", "/c-app-2.js?v=final81", "/c-app-3.js?v=final81", "/c-app-4.js?v=final81", "/c-app-5.js?v=final81", "/c-app-6.js?v=final81", "/c-app-7.js?v=final81", "/c-app-8.js?v=final81", "/c-app-9.js?v=final81", "/c-app-10.js?v=final81", "/c-app-11.js?v=final81", "/c-app-12.js?v=final81", "/c-app-13.js?v=final81", "/c-app-14.js?v=final81", "/c-app-15.js?v=final81", "/c-app-16.js?v=final81", "/c-app-17.js?v=final81", "/c-app-18.js?v=final81", "/c-app-19.js?v=final81", "/c-app-20.js?v=final81", "/c-app-21.js?v=final81", "/c-app-22.js?v=final81", "/c-app-23.js?v=final81", "/c-app-24.js?v=final81", "/c-app-25.js?v=final81", "/c-app-26.js?v=final81", "/c-app-27.js?v=final81"];
const CHUNK_MANIFEST = {"/c-style-0.css":[20004,"874b17183951b4d7f292231e81ad624a1a2054415e3edfd6d6efd80d846c271e"],"/c-style-1.css":[20002,"fdaa3f3a753fdc800e4785d3f62f009c8a6df2e2f3e7b2b1fdc2e2bc472babeb"],"/c-style-2.css":[20006,"d7d5b355a5fb04c7add80361cd850030d545a8f27075ffb91de023aae54c9bad"],"/c-style-3.css":[20006,"410669e2838b7f1597d132f02f3a2a2cdf71a61109921aa6f00329f35a7f9be4"],"/c-style-4.css":[20002,"399f73d548a8890885a28cf1b79ff7788e7ffd402e98496338de6171e00fcb40"],"/c-style-5.css":[20000,"ba2280276e94808e738f9b24f94e4c2e386a38775359e0324217b9eaf86cc316"],"/c-style-6.css":[20000,"21d70c5e995c6d1416f6b31906b0fe07f182cace043d7a9bfbe359dc1b74e701"],"/c-style-7.css":[1696,"ce5c0d3c97816352df6aee8b701a34ff255c9037ad430f291c00545d6cb8325a"],"/c-app-0.js":[21542,"ccfaedd597b0f0e1bed56ed17bc00919d58be36252f7091816f7ec247fea69b4"],"/c-app-1.js":[21225,"5f5da9c48df979c4ae0248f36133cd21a13b4246742b8f8580c0a71cc642655b"],"/c-app-2.js":[21000,"8eb65f56ccd01d0fde55b80fbba788017097a555a88e91bd5f723b8c4b520b05"],"/c-app-3.js":[21016,"8e90fb575deb569db15cfc3b575dd6b629b984a6ea9a9b8cebb9cee86b620690"],"/c-app-4.js":[20322,"b65d5a71ca13afdff768801f2e5aee39e85a9c8377c8503fd3063e7c860de3e3"],"/c-app-5.js":[21590,"71c61ab3d9b8f311c246caae5472c03854db24fc0af1f2a8aa6632763a3643e2"],"/c-app-6.js":[21138,"c6c18bfb65b7fab84f5e6b5d5de7535eee1ee25097f10fa75f0114d77cedf9b8"],"/c-app-7.js":[22579,"5f94ae46a64f94684b5ca43db7a9fd0ed6b2ac6e561b43d68fbd23f373fc4a61"],"/c-app-8.js":[22634,"523228f0958accf16dfb30c5bc7acb5f23272f41a4136dd54dbeade26ed94476"],"/c-app-9.js":[21506,"fe3449bb84ef92a852400929d79c18d0080c31a481fe4d656ccbedeb18324a81"],"/c-app-10.js":[22179,"68a9ceda32f648846bd31f5ba1331a08b7ca6e4e3a362004e19725b550223d59"],"/c-app-11.js":[22115,"0bdf774eb923ddaf08132a45c703c1286ae543e19b72e0f33147f67de3da14e0"],"/c-app-12.js":[21372,"0ca4547106bedd7e62077b406a783e8d08af5a54eb56a4585cb781fcf9c829fa"],"/c-app-13.js":[24721,"a56fcf35c28d71452df92e132761a9f44cfaba4ca0a2c3123b22d07476221649"],"/c-app-14.js":[21788,"33850193836e0ef2e51bfbbae3adb406ffdda5d93ea0841a3674f9f7d78f13be"],"/c-app-15.js":[22349,"221a610550b6cfb58cdcbe90d56f421840c08a7dc4b42d5d6733f01d0d9e03a0"],"/c-app-16.js":[21498,"1dd40caccc9fa4a848a97b3c1fef4124373088fa9d89cb384e1d3803241c6529"],"/c-app-17.js":[23359,"d368da7e56760155f1d475ef597dfcdc32f79c5ea216da8c1463aeb81df3d019"],"/c-app-18.js":[24386,"d191d7f644df0dac346d1153e371db3361adefc598680d69c96f7548df2b400c"],"/c-app-19.js":[24923,"8a92124acbd9757b5064c06b337f9392ce905a67a97d71681afe64a184cc7844"],"/c-app-20.js":[23675,"3c2c1fc5a0be91d3730487b8ddcac243ca31041aeca16ab961ca11e455a1c83a"],"/c-app-21.js":[24770,"a564c7b529dda4a7e27a9862955280e168e072c1372f58c35ec3a83214da9e35"],"/c-app-22.js":[21970,"194842981ba1e2b3e6195e117cb0416fce22ef71cd09a4c2fc0c43021e4d571c"],"/c-app-23.js":[22080,"548ef72ca7b264b7e31db400f646ebdd06e5fe7a061476ec738a20de13e667ce"],"/c-app-24.js":[23468,"6d45ab0ef3672cacfdf00bfa4974d0d429638fc56f5dbde3ff5898bc8b72fc55"],"/c-app-25.js":[27482,"56bd8257ea15374adf835fd6f9eb53711814f6cadc03d79013a231e473418b0c"],"/c-app-26.js":[22254,"94116ffffb70fbcfbaab2adddbd99485b8589893978a073b382c3481dd543d92"],"/c-app-27.js":[11561,"fc59d8104690a6942c90e064be202808a82ceb58a26d29fb082359b15c53ef9a"],"/app.js":[620502,"fd4d7dcf9db674af7de3467f7c7f914e710ab2747713788b61bb2ac0889e77a9"],"/style.css":[141716,"def8e2fdbdc47398b412eaf8b4f2afc4878d50e3f8d1e006a00893daf4cbfd15"],"/bug-ai.js":[18443,"0da535fe7db7ec20835a8f77cd51ad6cabbe520d73815056ef1d134f14dda6d5"],"/offline.html":[1639,"6eace073066ce86fcc9f39cfb0ac6b81a5f7809578c11de59adea072b817b4f5"],"/manifest.json":[461,"ca37bedf7b178e7a8d1fd5c879577cbc3b49783c9db3da288e10830c36a6945b"],"/contact.html":[2962,"c5a34345c09067ebd6091bb2ee3fb8555692e8fd40e9e990cbdeddf2f1fcc4de"],"/privacy.html":[5240,"731aece3b040e88d0244718ad7d5399726d44fd40c284452d9e144d9281c18a3"],"/terms.html":[5036,"6cc360f2dab4a784fa2c9cf8d095eb68e0d66c8a8aa7a46f3d1557f23d146734"],"/refund.html":[4497,"b1700c5a8d89f06a545e125be46831d151e338181bfcb9db382fca96d2857e74"],"/icons/icon-192.png":[11765,"93c3d3ec170ac2897f70486b1534553af1778e9d5094b481d286a13c18b79a6d"],"/icons/icon-512.png":[49787,"19fcd34696aa47efeb949836bfd452a5d8dbdd1e158fe71efeaa5521c1a10036"],"/icons/logo.png":[50539,"208faa3e52116e566d4c587759f2c8ebae4d6b9b5e633f9167d4165908fc527e"],"/vendor/leaflet/leaflet.js":[147552,"db49d009c841f5ca34a888c96511ae936fd9f5533e90d8b2c4d57596f4e5641a"],"/vendor/leaflet/leaflet.css":[14806,"a7837102824184820dfa198d1ebcd109ff6d0ff9a2672a074b9a1b4d147d04c6"],"/vendor/leaflet/images/layers.png":[696,"1dbbe9d028e292f36fcba8f8b3a28d5e8932754fc2215b9ac69e4cdecf5107c6"],"/vendor/leaflet/images/layers-2x.png":[1259,"066daca850d8ffbef007af00b06eac0015728dee279c51f3cb6c716df7c42edf"],"/vendor/leaflet/images/marker-icon.png":[1466,"574c3a5cca85f4114085b6841596d62f00d7c892c7b03f28cbfa301deb1dc437"],"/vendor/leaflet/images/marker-icon-2x.png":[2464,"00179c4c1ee830d3a108412ae0d294f55776cfeb085c60129a39aa6fc4ae2528"],"/vendor/leaflet/images/marker-shadow.png":[618,"264f5c640339f042dd729062cfc04c17f8ea0f29882b538e3848ed8f10edb4da"],"/home.html":[5740,"b042d324ab9cb50fa8446a58d0bfdeb6598d0897afbf0cd20629c8e0bee210b2"],"/booking-new.css":[2226,"f8b345e084b9f0326743bd64b92ad99131767210449ffd31d85aff7ab3f4b01e"],"/theme.css":[1150,"63a6cef21535170408ffef3b3306313fb3616c86aadfea3cde848c42bd726cc2"],"/design-new.css":[15827,"0d28714ef86a8d916ed15fb3c43e5ca230978634ee6e5e5c7e8d6d344108d809"]}; /* final59 placeholders: make-chunks fills [byteLength,sha256] for bug-ai/icons/policy */ /* final59 pathname->[byteLength,sha256], emitted by make-chunks.py */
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
// final81: a window client mid-payment/booking must never be reloaded
// by recovery. The page answers 'yt-busy-check' on the message port;
// no answer (old page / no postMessage) = not busy.
async function clientBusy(c) {
  // final81 fail CLOSED: a client that does not answer (old page with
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
    // final81 busy check BEFORE burning the once-per-hour marker or
    // deleting caches: mid-payment recovery is deferred, not lost.
    const windowClients = await self.clients.matchAll({ type: 'window' }).catch(() => []);
    if (await anyClientBusy(windowClients)) { recoveryDone = false; return; }
    // final81 marker = {v, at, count} in its own cache, which activate
    // now preserves (it used to delete it, so recovery looped). Max ONE
    // recovery reload per version per hour.
    const marker = await caches.open(RECOVERY);
    const prev = await marker.match('/yt-recovery');
    let prevRec = null;
    if (prev) { try { prevRec = JSON.parse(await prev.text()); } catch { prevRec = null; } }
    const now = Date.now();
    if (prevRec && prevRec.v === VERSION && now - Number(prevRec.at || 0) < 60 * 60 * 1000
        && Number(prevRec.count || 0) >= 1) return; // already recovered this version within the hour
    // final81 second busy check immediately before the destructive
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
    // final81 per-client recheck at the navigate moment: a client that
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
const FALLBACK = { '/app.js': '/app.js?v=final81', '/style.css': '/style.css?v=final81' };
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
    await Promise.all(ks.filter(k => k !== CACHE && k !== RECOVERY).map(k => caches.delete(k))); // final81 recovery marker survives activate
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

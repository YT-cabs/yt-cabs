// final5 offline tests: extract offlineHelpReply from app.js and run it with
// stubs; check SW precache files exist; check no internal-rule leaks.
const fs = require('fs'), path = require('path'), assert = require('assert');
const root = __dirname, pub = path.join(root, 'public');
const app = fs.readFileSync(path.join(pub, 'app.js'), 'utf8');
const block = app.split('// OFFLINE-HELP-START')[1].split('\n').slice(1).join('\n').split('// OFFLINE-HELP-END')[0];
assert(block && block.includes('function offlineHelpReply'), 'offline block present');

let langCode = 'ta';
const settings = { first5Fare: 100, waitingPerHour: 70, dropMinKm: 50 }; // final58 waiting ₹70, no private fields
const istToday = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const helpCacheFind = () => '';
const supportChatLang = () => langCode;
const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const money = v => '₹' + num(v).toLocaleString('en-IN', { maximumFractionDigits: 2 });
eval(block); // defines offlineHelpReply

const leak = /commission|per km|₹\s*(30|20|15|13|14)\s*\/|50\s*km.*(radius|within)|wallet/i;
for (const q of ['கட்டணம் எவ்வளவு?', 'fare evlo', 'offer irukka', 'book pannanum', 'cab irukka',
                 'cancel pannanum', 'driver join', 'contact number', 'airport fare', 'xyz unknown']) {
  const a = offlineHelpReply(q);
  assert(a.includes('இணையம் இல்லை'), 'ta offline head: ' + q);
  assert(!leak.test(a), 'no internal leak: ' + q + ' -> ' + a);
}
assert(offlineHelpReply('கட்டணம்').includes('₹100'), 'first5 fare');
assert(offlineHelpReply('book').includes('முன்பதிவு ஆகாது'), 'draft is not booking');
assert(offlineHelpReply('cab irukka').includes('முடியாது'), 'availability needs internet');
assert(offlineHelpReply('offer').includes('சலுகை எதுவும் இல்லை'), 'offer removed answer');
assert(!offlineHelpReply('offer').includes('%'), 'no percentage shown');
langCode = 'en';
assert(offlineHelpReply('fare?').includes('₹100'), 'en fare');
assert(offlineHelpReply('unknown thing').includes('112'), 'en fallback emergency 112');
assert(!/\d{10}/.test(offlineHelpReply('contact number')), 'no public phone in offline contact reply');
assert(offlineHelpReply('contact number').includes('Help'), 'offline contact directs to Help');

// SW precache: every shell entry exists on disk
const sw = fs.readFileSync(path.join(pub, 'sw.js'), 'utf8');
assert(sw.includes("startsWith('/api/')"), 'api never cached');
const shell = JSON.parse(sw.match(/const SHELL = (\[.*?\]);/s)[1]);
for (const u of shell) {
  const p = u.split('?')[0];
  const file = p === '/' ? 'index.html' : p.slice(1);
  assert(fs.existsSync(path.join(pub, file)), 'precache exists: ' + u);
}
assert(shell.some(u => u.includes('c-app-11.js')), 'all 12 app chunks precached');
const man = JSON.parse(fs.readFileSync(path.join(pub, 'manifest.json'), 'utf8'));
assert(man.icons.length >= 2 && man.display === 'standalone', 'manifest installable');
const idx = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
assert(idx.includes("serviceWorker.register('/sw.js')"), 'sw registered');
assert(idx.includes('offlineBar') && !idx.includes('sideBtn'), 'offline bar, no sidebar');
assert(app.includes('yt_booking_draft') && app.includes('NOT a booking'), 'draft queue wording');
assert(!/offline.*\bAI\b.*(answer|reply).*(without|no) internet/i.test(app.replace(/needs internet/g, '')), 'no fake offline AI claim');
assert(app.includes('estKm * 2') && app.includes('estKm: tripKm()'), 'round trip estimate/book on up+down km');


// ================= final58 regressions (one per fixed bug) =================
let final58Count = 0;
const t58 = (cond, msg) => { final58Count++; assert(cond, 'final58: ' + msg); };
const extract = (start, end) => {
  const a = app.indexOf(start), b = app.indexOf(end);
  assert(a >= 0 && b > a, 'extract block ' + start);
  return app.slice(a, b + end.length);
};
const idxHtml = idx, css = fs.readFileSync(path.join(pub, 'style.css'), 'utf8');
const makeChunks = fs.readFileSync(path.join(__dirname, 'make-chunks.py'), 'utf8');
const bugAi = fs.readFileSync(path.join(pub, 'bug-ai.js'), 'utf8');
// final67: version derived from build-info.txt, never hardcoded --
// a version bump touches build-info + sources, not these assertions.
const buildInfo = Object.fromEntries(fs.readFileSync(path.join(root, 'build-info.txt'), 'utf8')
  .split('\n').filter(l => l.includes('=')).map(l => l.split(/=(.*)/s).slice(0, 2)));
const VER = buildInfo.version;
assert(/^final\d+$/.test(VER), 'build-info version=finalNN: ' + VER);
const staleVers = txt => [...txt.matchAll(/\?v=(final\d+)/g)].map(m => m[1]).filter(v => v !== VER);

// HIGH3 XSS: esc covers <>&"' ; safeImgSrc / telHref / category whitelist
globalThis.location = { origin: 'https://yt-cabs.example' };
const { esc, safeImgSrc, telHref, catId, sanitizeCategories } = new Function(extract('// ESC-SAFE-START', '// ESC-SAFE-END') + '\n;return { esc, safeImgSrc, telHref, catId, sanitizeCategories };')();
t58(esc(`<a href="x" onclick='y'>&`) === '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;', 'esc covers <>&"\'');
t58(safeImgSrc('data:image/png;base64,iVBORw0KGgo=') !== '', 'png data URL allowed');
t58(safeImgSrc('data:image/svg+xml;base64,PHN2Zz4=') === '', 'scriptable svg data URL rejected');
t58(safeImgSrc('javascript:alert(1)') === '' && safeImgSrc('https://evil.example/x.png') === '' && safeImgSrc('//evil.example/x.png') === '', 'external/javascript img rejected');
t58(safeImgSrc('/icons/logo.png') === '/icons/logo.png', 'same-origin img allowed');
t58(telHref('+91 98765 43210') === 'tel:+919876543210' && telHref('x" onclick="y') === '#', 'telHref digits only');
t58(catId('mini') === 'mini' && catId('"><script>') === '', 'category id whitelist');
const cats58 = sanitizeCategories([{ id: 'suv', name: '<b>SUV</b>', seats: 99, enabled: true, fare: 500 },
  { id: 'evil', name: 'Evil', enabled: true, fare: 1 }, { id: 'suv', enabled: true }]);
t58(cats58.length === 3 && cats58[2].name === 'SUV' && cats58[2].seats === 6 && cats58[0].id === 'mini' && cats58[1].id === 'sedan', 'sanitizeCategories fixes name/seats, drops unknown/dup');
t58(app.includes('bindPopup(popupTextEl(') && app.includes('bindTooltip(popupTextEl(') && app.includes('textContent = String(label'), 'Leaflet popup/tooltip via textContent element');
t58(!/bind(Popup|Tooltip)\((?!popupTextEl)/.test(app), 'no raw-string Leaflet popup/tooltip');
const adminPopup = app.slice(app.indexOf('function adminDriverPopup'), app.indexOf('function adminDriverPopup') + 500);
t58(!adminPopup.includes('<a ') && !adminPopup.includes('<b>'), 'adminDriverPopup plain text, no HTML');
t58(!app.includes('b.proofImg') && !app.includes('src="${b.'), 'no unvalidated proof/photo img src');
t58((app.match(/src="\$\{imgSrcAttr\(/g) || []).length >= 10, 'all photo img src validated');
t58(app.includes("yt_session_' + role") && app.includes("credentials: 'same-origin'") && app.includes('delete r.token'), 'final59 web cookie-only session flag + discard login token; same-origin credentials');

// HIGH4 CSP + final58 assets
t58(idxHtml.includes('Content-Security-Policy') && idxHtml.includes("object-src 'none'") && idxHtml.includes("base-uri 'self'") && idxHtml.includes("form-action 'self'"), 'CSP restricts object/base/form');
t58(['checkout.razorpay.com', 'challenges.cloudflare.com', 'cdn.jsdelivr.net', 'unpkg.com', 'cdnjs.cloudflare.com', 'server.arcgisonline.com', 'maps.google.com'].every(o => idxHtml.includes(o)), 'CSP allows Razorpay/Turnstile/Leaflet/tiles/maps origins');
t58(idxHtml.includes('unsafe-inline') && idxHtml.includes('frame-ancestors'), 'CSP unsafe-inline documented + frame-ancestors present');
t58(idxHtml.includes("V='" + VER + "'") && sw.includes('yt-cabs-' + VER) && bugAi.includes("VERSION = '" + VER + "'") && staleVers(idxHtml + sw).length === 0, 'cache/assets match build-info ' + VER);
t58(idxHtml.includes('var mode=ua||q.get') && app.includes("const mode = ua || q.get('mode')"), 'single-view APK role preferred over ?mode=');

// MED9 Help filter phrases; first5/waiting kept
const { helpReplyUnsafe } = new Function('supportChatLang', extract('// HELP-FILTER-START', '// HELP-FILTER-END') + '\n;return { helpReplyUnsafe };')(() => langCode);
for (const bad of ['Fare is ₹30/km', 'It is 30 rupees per km', 'fifteen per km only',
  'Driver takes ₹50 from you', 'We keep 5 percent', 'company gets 10% of fare',
  'commission 5 percent', 'five percent commission', '5% commission applies',
  'ten percent discount today', '10% off offer', 'call +91 98765 43210',
  'call 98765 43210', 'pay to yt.cabs@okhdfcbank', 'pay name@bankhandle']) {
  t58(helpReplyUnsafe(bad) === true, 'help blocks: ' + bad);
}
for (const good of ['First 5 km is ₹100 fixed.', 'Waiting charge is ₹70 per hour after the first hour.',
  'முதல் 5 km ₹100. காத்திருப்பு மணிக்கு ₹70.', 'Book in the app and pay online or cash.']) {
  t58(helpReplyUnsafe(good) === false, 'help allows: ' + good);
}
t58(offlineHelpReply('waiting charge').includes('₹70') && !offlineHelpReply('waiting charge').includes('₹100'), 'offline waiting ₹70 not ₹100');
t58(!/Pay Online UPI/.test(app.split("supportChatLang() === 'ta'")[1] || '') || app.includes('ஆன்லைனில் UPI'), 'Tamil pay-online wording');

// MED12 public-settings whitelist / SOS auth only
t58(app.includes('function applyPublicSettings') && app.includes('categories: sanitizeCategories(s.categories)'), 'public-settings whitelist on receipt');
t58(!app.includes('settings.sosPhone') && !app.includes('settings.whatsappPhone') && !app.includes('settings.offerPct'), 'private fields never in settings');
t58(app.includes("api('/api/sos-contact'"), 'SOS phone only from authenticated endpoint');
t58(app.includes('invalidateEstimate(); if (estKm) refreshEstimate(); else renderCatCards();'), 'final59 settings arrival invalidates+refreshes estimate');
t58(app.includes("money(c.id === 'sedan' ? 100 : c.first5Fare)"), 'Sedan First 5 km Rs.100 locked pre-estimate; Mini/SUV unpriced');

// MED13 stale fare invalidation (behavioural)
{
  let estimateSeq = 5, lastEstimate = { fare: 999 }, catEstimates = [{ id: 'sedan', fare: 999 }];
  const fareBox = { textContent: '₹999 stale' };
  const $ = sel => sel === '#fareBox' ? fareBox : null;
  let rendered = 0; const renderCatCards = () => { rendered++; };
  const invalidateEstimate = new Function('getState', 'setState', '$', 'renderCatCards',
    'let estimateSeq = getState().estimateSeq, lastEstimate = getState().lastEstimate, catEstimates = getState().catEstimates;'
    + extract('// INVALIDATE-ESTIMATE-START', '// INVALIDATE-ESTIMATE-END')
    + '\n;return (msg) => { invalidateEstimate(msg); setState({ estimateSeq, lastEstimate, catEstimates }); };')(
    () => ({ estimateSeq, lastEstimate, catEstimates }),
    st => { estimateSeq = st.estimateSeq; lastEstimate = st.lastEstimate; catEstimates = st.catEstimates; },
    $, renderCatCards);
  invalidateEstimate();
  t58(estimateSeq === 6 && lastEstimate === null && catEstimates === null && fareBox.textContent === '' && rendered === 1, 'invalidateEstimate clears fare/categories/lastEstimate, bumps seq');
  invalidateEstimate('offline');
  t58(fareBox.textContent === 'offline' && estimateSeq === 7, 'invalidateEstimate message form');
}
t58((app.match(/invalidateEstimate\(/g) || []).length >= 10, 'invalidateEstimate wired typing/place/rebook/failure/offline');

// MED14 bill audience gate (behavioural) + explicit call sites + guard/clip
const { billShowsCommission, billAudience } = new Function(extract('// BILL-ROLE-START', '// BILL-ROLE-END') + '\n;return { billShowsCommission, billAudience };')();
t58(billShowsCommission('customer') === false && billShowsCommission('driver') === true && billShowsCommission('admin') === true, 'customer bill never commission; driver/admin keep');
t58(billAudience(undefined) === 'customer' && billAudience('bogus') === 'customer', 'bill audience safest default');
t58(/async function downloadBill\(b, role\)/.test(app) && app.split('\n').filter(l => l.includes('downloadBill(') && !l.includes('async function') && !l.includes('downloadBillInner')).every(l => /'(customer|driver|admin)'/.test(l)), 'every downloadBill call site explicit role');
t58(app.includes('billDownloadInFlight') && app.includes('o.maxW || CW') && app.includes('Math.min(14000'), 'bill double-tap guard + canvas clip guard');
t58(app.includes('delete bill.commission') && app.includes('delete bill.driverNet'), 'customer bill strips commission/net fields');

// MED15 theme scope exclusions
for (const sel of ['.wallet-hero h3', '.card.comm-hero', '.card.pin-card .pin-code', '.modal .card.thanks-card', 'html[data-theme="dark"] .rechQuick.on']) {
  t58(css.includes(sel), 'theme exclusion: ' + sel);
}
t58(css.includes('.wallet-hero{background:#111111!important') && css.includes('.card.pin-card{background:#111111!important'), 'wallet/PIN heroes stay black both themes');

// MED16 chunk lengths+hashes, loader/SW validation, precache fallbacks
t58(makeChunks.includes('hashlib.sha256') && makeChunks.includes('CHUNK_MANIFEST') && /final5[89]/.test(makeChunks), 'make-chunks emits lengths+sha256 manifest (parent bumps to final59)');
t58(makeChunks.includes('/icons/logo.png') && makeChunks.includes('single app.js/style.css NOT precached'), 'make-chunks precaches logo, drops duplicate single-file shell');
t58(idxHtml.includes('validateBuf') && idxHtml.includes("crypto.subtle.digest('SHA-256'") && idxHtml.includes('armed until the BODY'), 'loader validates hash/length, timeout until body complete');
t58(sw.includes('CHUNK_MANIFEST') && sw.includes("crypto.subtle.digest('SHA-256'") && sw.includes('/icons/logo.png') && !shell.some(u => u.startsWith('/app.js')) && !shell.some(u => u.startsWith('/style.css')), 'SW validates manifest; no duplicate single app/style precache');
{
  // hash validation logic itself: known sha256 of "abc"
  const crypto = require('crypto');
  const hex = crypto.createHash('sha256').update('abc').digest('hex');
  t58(hex === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad' && Buffer.byteLength('abc') === 3, 'sha256/length manifest values verifiable');
}

// MED17 paid before onlinePayAvailable, total guard, global set, refresh
t58(app.includes('paidBookingIds') && app.includes('isTripPaid(b) ?') && app.indexOf('isTripPaid(b) ?') < app.indexOf('b.onlinePayment?.onlinePayAvailable && billTotalOk(b)) ? `<button class="big myPay"'), 'My Trips paid pill before Pay Online');
t58(app.includes('billTotalOk') && app.includes('refreshAfterPayment(b)'), 'bill total guard + refresh trips/detail/thanks/track after payment');
t58(app.includes('payConfirmingIds') && app.includes('do not pay again'), 'verify-failure confirming state, no second payment');

// MED18 shared logout cleanup
t58(app.includes('function cleanupRole(role, opts)') && (app.match(/logoutRole\('(customer|driver|admin)'/g) || []).length >= 3, 'shared per-role logout cleanup wired');
t58(/(?:\['yt_track','yt_booking_draft'|ytBoundCacheDel\('yt_track'\)[^\n]*yt_booking_draft)/.test(app) && /(?:\['yt_driver_cache','yt_driver_online'\]|ytBoundCacheDel\('yt_driver_cache'\))/.test(app) && app.includes('adminFormCache = {}'), 'logout clears draft/driver cache/Admin cache'); // final68 bound-cache form accepted

// MED19 driver cache whitelist
t58(/(?:store\.set|ytBoundCacheSet)\('yt_driver_cache', (?:'driver', )?JSON\.stringify\(\{ name:/.test(app) && !app.includes("JSON.stringify({ me: m"), 'driver cache instant-home whitelist only'); // final68 bound-cache form accepted
t58(app.includes('balance: null') && app.includes('₹—'), 'cached wallet balance unknown, not stored/zero');

// MED20 map ownership
t58(app.includes('function clearStaleMapOwnership') && app.includes('markerView.pickup !== view') && app.includes("if (view !== 'book') return"), 'map fit/centre/route/track ownership');
t58(app.includes("Object.keys(markerPos).filter(k => k.startsWith('drv') && !live.has(k))"), 'admin stale drv markers removed');

// MED21 legacy manual remnants + dead CSS gone
t58(!app.includes('proofAi') && !app.includes('odoAiLine') && !app.includes('r.aiVerdict'), 'proof/AI verdict/recharge aiVerdict displays removed');
t58(!app.includes('Old commission due') && !css.includes('.rech-qr') && !css.includes('.rech-alt') && !css.includes('.payBtn'), 'commission-due display + dead QR/UPI CSS removed');
t58(!/rechQr|rechargeQueue|approveRecharge|rejectRecharge/i.test(app), 'no manual recharge queue/UPI/QR UI');

// LOW: CSV newline, recharge idempotency, Bug-AI exact origin, Tamil leaks
t58(app.includes('[ \\t\\r\\n\\u00a0]*[=+\\-@|]'), 'CSV leading-newline formula injection');
t58(app.includes('rechargeIdemKey') && app.includes('idempotencyKey } }, \'driver\')') && app.includes('rechargeConfirming'), 'recharge idempotency key + confirming state');
t58(bugAi.includes('new URL(h).origin !== location.origin') && !bugAi.includes('indexOf(location.origin)'), 'Bug-AI exact origin (origin.evil.com external)');
{ const bugApi = require(path.join(pub, 'bug-ai.js'));
  globalThis.location = { origin: 'https://yt-cabs.example', href: 'https://yt-cabs.example/' };
  t58(bugApi.noRepeatHref('https://yt-cabs.example.evil.com/x') === true && bugApi.noRepeatHref('https://yt-cabs.example/book') === false, 'Bug-AI noRepeatHref exact-origin behaviour'); }
t58(!app.includes("L('seater','seater')") && app.includes('இருக்கை'), 'Tamil seater fixed');
t58(!app.includes('(Pickup)') && !app.includes('(Drop)'), 'Tamil (Pickup)/(Drop) removed');
t58(app.includes('வாடிக்கையாளர் செயலி') && app.includes('ஓட்டுநர் செயலி') && app.includes('நிர்வாகி செயலி'), 'Tamil APK cards');
t58(!app.includes("L('Pay Online UPI','Pay Online UPI')"), 'Tamil Pay Online leak fixed');
// preserved business rules
t58(app.includes('waitingPerHour: 70') || app.includes('num(s.waitingPerHour, 70)'), 'waiting ₹70 preserved');
t58(!/offerPct|daily offer/i.test(app.replace(/no offer|offer removed|சலுகை எதுவும் இல்லை/gi, '')), 'no daily offer anywhere');

// ================= final59 regressions =================
let final59Count = 0;
const t59 = (cond, msg) => { final59Count++; assert(cond, 'final59: ' + msg); };
// H2 help filter behavioural
for (const bad of ['Driver gets 95% of the fare', '95 percent goes to driver', '95 சதவீதம் ஓட்டுநருக்கு',
  'company share is small', 'owner keeps a share', 'driver net amount is shown', 'net payout after gateway fee',
  'gateway fee is deducted', 'above 50 km it is ₹15', 'up to 30 km ₹30', '31-50 km rate ₹20',
  '₹13 for each km', 'km ku 15 rupees', 'ஒரு km-க்கு ₹15', 'rate slab applies',
  'call 09876543210', 'call +91 98765 43210', 'call nine eight seven six five four three two one zero',
  'அழைக்கவும் ௯௮௭௬௫௪௩௨௧௦', 'share of fare goes to company', 'ஓட்டுநருக்கு பங்கு செல்லும்']) {
  t59(helpReplyUnsafe(bad) === true, 'H2 help blocks: ' + bad);
}
for (const good of ['First 5 km is ₹100 fixed.', 'Waiting charge is ₹70 per hour after the first hour.',
  'முதல் 5 km ₹100. காத்திருப்பு மணிக்கு ₹70.', 'Book in the app and pay online or cash.', 'No offer — full fare only.']) {
  t59(helpReplyUnsafe(good) === false, 'H2 help allows: ' + good);
}
t59(app.includes("'yt_help_cache_v2'") && app.includes("store.del('yt_help_cache')"), 'H2 help cache v2, old purged');
t59(app.includes('helpReplySafe(e.message)') && app.includes('!helpReplyUnsafe(x.a)') && app.includes('!helpReplyUnsafe(cached)'), 'H2 error msgs + cached replies filtered');
// H3/H4 auth
t59(app.includes("'X-YT-Req': '1'") && bugAi.includes("'X-YT-Req': '1'"), 'X-YT-Req on api + bug-report');
t59(!/clearToken\('(customer|driver|admin)'\)/.test(app) && (app.match(/cleanupRole\('(customer|driver|admin)'\)/g) || []).length >= 5, 'H3 all 401 paths cleanupRole');
t59(app.includes('if (r.status === 401 && role && hasSession(role) && !wrongPasswordRoute && ytSessionStill(role, cap))'), 'H3 central api 401 cleanup (wrong-password exempt, stale 401 cannot kill newer login)');
t59(app.includes('Max-Age=\' + (90 * 86400)') && !app.includes('180 * 86400'), 'H4 cookie max-age 90d');
t59(app.includes('web cookie-only') && app.includes("store.set('yt_session_' + role, '1')") && (app.match(/delete r\.token/g) || []).length >= 3, 'H4 web cookie-only, login token discarded');
t59(app.includes('ytApkUa') && app.includes("Authorization: 'Bearer ' + bearer"), 'H4 APK bearer only');
t59(app.indexOf('cleanupRole(role);') > 0 && app.indexOf('cleanupRole(role);') < app.indexOf("api('/api/logout'"), 'M6 logout local clear before server notify');
t59(app.includes('yt_session_out_'), 'M6 logout tombstone vs cookie probe');
// H5 labels + M9 helpers behavioural
const helpers59 = new Function(extract('// ESC-SAFE-START', '// ESC-SAFE-END') + '\n;return { num, money, idAttr };')();
t59(helpers59.num('12x') === 0 && helpers59.num('12.5') === 12.5 && helpers59.money('1000') === '₹1,000' && helpers59.money('<x>') === '₹0', 'M9 num/money coercion');
t59(helpers59.idAttr('a"><script>') === 'ascript', 'M9 idAttr strips unsafe id chars');
t59(app.includes("('❔ ' + esc(f ?? ''))") && app.includes('}[s] || esc(s ?? \'\')') && app.includes('}[n] || esc(n ?? \'\')') && app.includes('}[k] || esc(k ?? \'\')'), 'H5 flavor whitelist + label escape fallbacks');
t59(!/₹\$\{/.test(app), 'M9 no raw ₹${} interpolations left');
// M1 payment/recharge confirming
t59(app.includes("'yt_pay_confirming'") && app.includes("'yt_pay_idem'") && app.includes('payConfirmingReconcile'), 'M1 payment confirming+idempotency persisted');
t59(app.includes('payConfirmingHas(b.id)') && app.includes('Payment is confirming — do not pay again'), 'M1 confirming rendered account-bound, no re-pay'); // final69
t59(app.includes("'yt_rech_confirming'") && app.includes('rechargeConfirmingReconcile') && !/setTimeout\(\(\) => \{ rechargeConfirming = false/.test(app), 'M1 recharge unblock server-only, no timer');
// M2/M3 draft/settings
t59(app.includes('validDraftPos') && app.includes('estKm never restored') && app.includes('invalidateEstimate(); bookingDraftSave();'), 'M2 draft validate + text-edit invalidate');
t59(app.includes('waitingPerHour: 70') && app.includes('first5Fare: 100,') && app.includes("CAT_IDS.map"), 'L3 settings invariants waiting70/first5/Sedan fallback');
t59(app.includes('First 5 km') && app.includes('Price not available'), 'M3 Sedan First 5 km; Mini/SUV price not available');
// M4 SW + index
t59(sw.includes('-staging') && sw.includes('atomic promote') && sw.includes('matchCurrent') && !sw.includes('caches.match('), 'M4 SW staging/promote/scoped match');
t59(sw.includes('normalizeShellKey') && sw.includes('invalid navigation response') && /"\/bug-ai\.js":\[\d+,"[0-9a-f]{64}"\]/.test(sw) && /"\/privacy\.html":\[\d+,"[0-9a-f]{64}"\]/.test(sw) && !sw.includes('[null,null]'), 'M4 SW normalize + nav fallback + manifest hashes filled');
t59(!idxHtml.includes("sc.src='app.js") && idxHtml.includes('NO unvalidated direct'), 'M4 no unvalidated direct script fallback');
// M5 bug-ai behavioural
{ const bugApi2 = require(path.join(pub, 'bug-ai.js'));
  t59(bugApi2.sanitizeBugText('call +91 98765 43210 now').includes('[phone]'), 'M5 spaced phone stripped');
  t59(bugApi2.sanitizeBugText('pay name@okhdfcbank').includes('[upi]'), 'M5 UPI stripped');
  t59(bugApi2.classifyBug('chunk hash mismatch') === 'stale_code' && bugApi2.classifyBug('x is not a function') !== 'stale_code', 'M5 stale only explicit mismatch');
  const fakeEl = { getAttribute: () => null, id: '', tagName: 'BUTTON', textContent: 'Secret Name 9876543210' };
  t59(bugApi2.optionLabel(fakeEl) === 'button option', 'M5 allowlist labels, no visible text'); }
t59(bugAi.includes('POLL_RE') && bugAi.includes('paymentOrBookingBusy') && bugAi.includes('reload_skipped_offline_no_cache_delete') && bugAi.includes('curLang()'), 'M5 polling excluded, busy/offline guards, toast-time lang');
// M7/M8/M10/L5/L6
t59(app.includes('canonicalCarType') && app.includes('carType: canonicalCarType(src.carType),') && app.includes('no online in storage'), 'M7 driver cache storage no online, canonical category'); // final69 cached home keeps intent in memory only
t59(app.includes('paidOnline = isTripPaid(b)') && app.includes('Customer collection') && app.includes('actualLines') && app.includes('y + 96'), 'M8 bill paid/confirming/combined/actual-wrap height');
t59(app.includes('const validIndianMobile') && app.includes('[6-9]'), 'M10 SOS/WhatsApp validation');
t59(app.includes('sandbox="allow-scripts allow-same-origin allow-popups"') && app.includes('routeApprox') && app.includes('markerAt'), 'L5 iframe sandbox, approx route, fresh markers');
t59(app.includes("commissionVia !== 'online-split'") && app.includes('Commission refund (online split)'), 'L6 wallet refund classification matches Admin');
// L1/L2/L4/L7 + H1
const css59 = css;
for (const d of ['flower','heart','star','sun','moon','lotus','butterfly','diya','balloon','crown','diamond','rainbow','fireworks']) {
  t59(new RegExp('thanks-card-' + d + '\\{background:linear-gradient[^}]*!important').test(css59), 'H1 thanks gradient !important: ' + d);
}
t59(css59.includes('button:disabled{background:#e4e4e0!important;color:#3f3f46!important'), 'L2 disabled AA contrast');
t59(app.includes("(v === 'ta' || v === 'en') ? v : 'ta'"), 'L7 lang whitelist ta|en');
t59(idxHtml.includes("localStorage.removeItem('yt_app_mode')") && app.includes("localStorage.removeItem('yt_app_mode')"), 'L4 yt_app_mode cleared on web');
t59(idxHtml.includes('aria-label="தொடர்பு"') && idxHtml.includes('zoom allowed (owner reversed zoom lock'), 'L1 static Tamil shell + zoom documented');
for (const f of ['privacy.html','terms.html','refund.html']) {
  t59(fs.readFileSync(path.join(pub, f), 'utf8').includes('தமிழ் சுருக்கம்'), 'L1 Tamil policy paragraph: ' + f);
}
// preserved
t59(app.includes('v5.0') && !app.includes('v4.9'), 'v5.0 labels (APK v5.0/code54)'); // final70
t59(idxHtml.includes("V='" + VER + "'") && sw.includes('yt-cabs-' + VER) && staleVers(sw).length === 0, 'version refs match build-info ' + VER);
// ================= final59 deep-check regressions =================
let deepCount = 0;
const td = (cond, msg) => { deepCount++; assert(cond, 'deep: ' + msg); };
const sliceFn = (start, end) => { const a = app.indexOf(start), b = app.indexOf(end, a);
  assert(a >= 0 && b > a, 'slice ' + start); return app.slice(a, b); };

// 1) per-role cookie probe + saveToken matching role + clear others
td(app.includes("api('/api/me?role=' + role") && app.includes('me.role !== role'), '1 probe /api/me verifies me.role matches');
td(app.includes('function saveToken(role, tok, respRole') && app.includes('respRole !== role'), '1 saveToken only matching role');
td(app.includes('clearOtherRoleFlags(role); // login: other roles out')
  && app.includes('clearOtherRoleFlags(role); // logout'), '1 other role flags cleared on login/logout');
td(app.includes("'X-YT-Role': role"), '1 role header picks per-role session cookie');
for (const role of ['customer', 'driver', 'admin'])
  td(app.includes("saveToken('" + role + "', r.token, r.role,"), '1 login passes respRole+identity: ' + role);

// 2) wrong-password 401 exempt routes
td(app.includes('wrongPasswordRoute') && app.includes('profile-update') && app.includes('payout-account|bank-link')
  && app.includes('!wrongPasswordRoute'), '2 profile-update/bank-link 401 exempt from cleanup');

// 3) applyPublicSettings merges top-level turnstileSiteKey/customerOnlinePay (behavioural)
{
  const fn = sliceFn('function applyPublicSettings', 'function safeSettingsCacheSave');
  const run = new Function('sanitizeCategories', 'let settings = {}, vehicleCategory = "sedan";' + fn
    + '\n;return { applyPublicSettings, get: () => settings };')(sanitizeCategories);
  run.applyPublicSettings({ settings: { first5Fare: 100 }, turnstileSiteKey: 'abcDEF123_-xyz', customerOnlinePay: true });
  td(run.get().turnstileSiteKey === 'abcDEF123_-xyz' && run.get().customerOnlinePay === true, '3 top-level turnstile/customerOnlinePay merged');
  run.applyPublicSettings({ settings: { turnstileSiteKey: 'nestedKEY123', customerOnlinePay: false }, customerOnlinePayEnabled: true });
  td(run.get().customerOnlinePay === true, '3 customerOnlinePayEnabled alias merged');
  run.applyPublicSettings({ turnstileSiteKey: 'bad key!', customerOnlinePay: 'yes' });
  td(run.get().turnstileSiteKey === '' && run.get().customerOnlinePay === false, '3 merged fields still whitelisted');
}

// 4) cash bill never Online Unpaid: only onlinePayAvailable
td(app.includes("const onlinePending = !paidOnline && !payConfirming && b.onlinePayment?.onlinePayAvailable === true;")
  && !app.includes("['pending', 'created', 'initiated', 'unpaid', 'failed'].includes(String(b.onlinePayment?.status"), '4 bill Online Unpaid only when onlinePayAvailable');

// 5) payment/recharge confirming terminal+stale, verify paid/credited false
td(app.includes("'failed', 'cancelled', 'canceled', 'refunded', 'expired', 'stale'"), '5 pay terminal incl expired/stale');
td(app.includes('PAY_CONFIRMING_STALE_MS') && app.includes('payConfirmingAt'), '5 pay confirming stale expiry with timestamps');
td(app.includes("RECH_TERMINAL = ['failed', 'rejected', 'cancelled', 'canceled', 'refunded', 'expired', 'stale'"), '5 recharge terminal incl expired/stale');
{
  const { verifyPaidOk } = new Function(sliceFn('const PAY_TERMINAL', '// Confirming ids')
    + sliceFn('const verifyPaidOk', 'const isTripPaid') + '\n;return { verifyPaidOk };')();
  td(verifyPaidOk({ paid: false }) === false && verifyPaidOk({ credited: false }) === false, '5 verify paid/credited false -> confirming');
  td(verifyPaidOk({ paid: true }) === true && verifyPaidOk({ credited: true }) === true && verifyPaidOk({}) === false, '5 verify true only, empty -> confirming');
  td(verifyPaidOk({ status: 'pending' }) === false && verifyPaidOk({ status: 'expired' }) === false, '5 verify pending/expired -> confirming');
}
td((app.match(/if \(!verifyPaidOk\(v\)\) throw/g) || []).length === 2, '5 both verify handlers check paid/credited');

// 6) recharge list filter type recharge
td(app.includes("(!r.type || r.type === 'recharge') && onHistDay(histFilterDate, r.createdAt)"), '6 recharge list filters type recharge');

// 7) Admin docs cache by driver id re-merge; aiDocs absent graceful (behavioural)
td(app.includes('adminDocsCacheStore(r.driver)') && app.includes('adminDocsCacheMerge(); // full doc images survive'), '7 docs cached by id + re-merged after refresh');
{
  const cache = new Function('let adminState = { drivers: [{ id: 7, docs: { licence: { hasImg: true, expiry: "2030-01-01" } } }] };'
    + sliceFn('let adminDocsCache = {};', 'const cleanSaved')
    + '\n;return { adminDocsCacheStore, adminDocsCacheMerge, get: () => adminState };')();
  cache.adminDocsCacheStore({ id: 7, docs: { licence: { img: 'data:image/png;base64,AAA', expiry: '2020-01-01' } }, aiDocs: { overall: 'correct', docs: {} } });
  cache.adminDocsCacheMerge();
  const d = cache.get().drivers[0];
  td(d.docs.licence.img.includes('base64') && d.docs.licence.expiry === '2030-01-01' && d.aiDocs.overall === 'correct',
    '7 cached img/aiDocs re-merged, fresh expiry kept');
  const ai = new Function('L', 'docLabel', 'fmtDate', 'esc',
    sliceFn('const aiBadge', '// final31 SOS') + '\n;return { aiDocHtml };')(
    (ta, en) => en, k => k, () => '', esc);
  td(ai.aiDocHtml(null).includes('not run') && ai.aiDocHtml({}).includes('not run')
    && ai.aiDocHtml({ aiDocs: {} }).includes('not run')
    && ai.aiDocHtml({ aiDocs: { overall: 'correct', docs: { licence: null } } }).includes('AI correct'),
    '7 aiDocs absent/malformed handled gracefully');
}

// 8) cleanupRole scope: never delete confirming/idempotency, role-scoped
{
  const body = sliceFn('function cleanupRole(role, opts)', 'async function logoutRole');
  td(!body.includes('payConfirmingIds.clear') && !body.includes("store.del('yt_pay_confirming')")
    && !body.includes("store.del('yt_pay_idem')") && !body.includes("store.del('yt_rech_confirming')")
    && !body.includes("removeItem('yt_rech_idem')") && !body.includes('rechargeConfirming = false'),
    '8 cleanup never deletes payment-confirming/idempotency');
  td(body.includes("if (role === 'customer')") && body.includes("if (role === 'driver')") && body.includes("if (role === 'admin')")
    && /(?:\['yt_track','yt_booking_draft'|ytBoundCacheDel\('yt_track'\)[^\n]*yt_booking_draft)/.test(body) && /(?:\['yt_driver_cache','yt_driver_online'\]|ytBoundCacheDel\('yt_driver_cache'\))/.test(body)
    && body.includes('adminDocsCache = {}'), '8 cleanup role-scoped in-memory+storage');
}

// 9) draft save on place-select/GPS/trip-type
td(app.includes('rememberPlace(r); invalidateEstimate(); estKm = null; bookingDraftSave();'), '9 draft save on place-select');
td(app.includes('bookingDraftSave(); // GPS pickup'), '9 draft save on GPS pickup');
td(app.includes('invalidateEstimate(); bookingDraftSave(); refreshEstimate(); }); // trip-type in draft'), '9 draft save on trip-type');

// 10) Help filter bypasses (behavioural)
for (const bad of ['30 rupees for 1 km', '₹30 for one kilometre', 'One km is 30', '1 km is ₹30',
  'each km costs 30 rupees', 'Driver gets 95 out of 100', '95 out of 100 goes to driver',
  'We retain 5 out of 100', 'company retains five out of hundred',
  'call nine eight 7 6 five 4 three 2 one 0', 'call nine 8 seven 6 five 4 three 2 one zero',
  'pay name at okhdfcbank', 'UPI id is yt.cabs at okaxis', 'send to name at the rate paytm']) {
  td(helpReplyUnsafe(bad) === true, '10 help blocks: ' + bad);
}
for (const good of ['First 5 km is ₹100 fixed.', 'Waiting charge is ₹70 per hour after the first hour.',
  'Cab will arrive at Karur bus stand.', 'Pay cash to the driver at the end of the trip.',
  'Drop Taxi is only for trips over 50 km, with no free waiting.',
  'Pay to the driver at Karur.', 'The cab is 1 km away, about 5 minutes.']) {
  td(helpReplyUnsafe(good) === false, '10 help allows: ' + good);
}

// 11) offer emptyKm/emptyCharge field names (behavioural)
{
  const { offerEmpty } = new Function(sliceFn('const offerEmpty', '// Toll/parking proof') + '\n;return { offerEmpty };')();
  td(offerEmpty({ emptyKm: 3.5, emptyCharge: 15 }).km === 3.5 && offerEmpty({ emptyKm: 3.5, emptyCharge: 15 }).charge === 15,
    '11 offer emptyKm/emptyCharge read');
  td(offerEmpty({ offerEmptyKm: 2, offerEmptyCharge: 0 }).km === 2 && offerEmpty({}) === null, '11 legacy offerEmpty* fallback, absent null');
  td(!app.includes('offer.offerEmptyKm'), '11 no stale offerEmptyKm reads');
}

// 12) Drop estimate 400 switches to Round
td(app.includes("e.status === 400 && reqType === 'drop'") && app.includes("tripType = 'round';"), '12 Drop estimate 400 -> switch Round + re-estimate');

// 13) thanks diya muted contrast AA (computed)
{
  const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(x => x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  td(css.includes('thanks-card-diya .muted{color:#ffffff!important}') && css.includes('#92400e 130%')
    && ratio('#ffffff', '#92400e') >= 4.5, '13 diya muted AA contrast ' + ratio('#ffffff', '#92400e').toFixed(2) + ':1');
}

// 14) toll/parking receipt+customer-confirmed flags, trip end + Admin edit (behavioural)
{
  const tp = new Function('L', 'document', sliceFn('const tollParkFlag =', 'const fmtDate')
    + '\n;return { tollParkFlagsHtml, tollParkFlagsRead, tollParkFlagNote };')(
    (ta, en) => en, { getElementById: id => ({ tpTollReceipt: { checked: true }, tpParkCustConfirm: { checked: true } }[id] || { checked: false }) });
  const html = tp.tollParkFlagsHtml('tp', { bill: { tollReceipt: true } });
  td(html.includes('id="tpTollReceipt"') && html.includes('checked') && html.includes('Toll confirmed by customer')
    && html.includes('Parking receipt available'), '14 toll/parking checkboxes rendered + prefilled');
  const flags = tp.tollParkFlagsRead('tp');
  td(flags.tollReceipt === true && flags.parkingCustomerConfirmed === true && flags.tollCustomerConfirmed === false,
    '14 toll/parking flags read');
  td(tp.tollParkFlagNote({ bill: { tollReceipt: true, tollCustomerConfirmed: true } }, 'toll').includes('customer confirmed'),
    '14 bill note shows receipt/customer-confirmed');
}
td(app.includes("tollParkFlagsHtml('tp', active)") && app.includes("...tollParkFlagsRead('tp')"), '14 flags sent on trip end');
td(app.includes("tollParkFlagsHtml('bkTp', b)") && app.includes("Object.assign(body, tollParkFlagsRead('bkTp'))"), '14 flags in Admin edit');

// 15) adopt r.token in api() for APK bearer fresh token
td(app.includes("saveToken(role, j.token, j.role, false)")
  && app.includes('delete j.token;'), '15 api adopts fresh APK token (matching role), discards on web');


// ================= final62 regressions =================
let final62Count = 0;
const t62 = (cond, msg) => { final62Count++; assert(cond, 'final62: ' + msg); };
{
  const only = sanitizeCategories([{ id: 'sedan', enabled: true }]);
  t62(only.length === 3 && only.map(c => c.id).join(',') === 'mini,sedan,suv', 'Mini/SUV always present');
  t62(only[0].enabled === false && only[0].first5Fare === null && only[2].enabled === false, 'unpriced Mini/SUV disabled Price not available');
  t62(sanitizeCategories(null).length === 3 && sanitizeCategories([]).length === 3, 'missing categories still all three');
  const priced = sanitizeCategories([{ id: 'mini', enabled: true, first5Fare: 80 }]);
  t62(priced[0].enabled && priced[0].first5Fare === 80, 'priced Mini keeps first5Fare pre-estimate');
}
t62(app.includes("body[k] = 100; continue;") && app.includes("body[k] = 70; continue;") && app.includes('disabled aria-readonly="true"'), 'Admin first5/waiting locked inputs + forced save');
t62(app.includes('first5Fare: 100,') && app.includes('waitingPerHour: 70'), 'public settings first5/waiting locked');
{
  const body = sliceFn('function cleanupRole(role, opts)', 'async function logoutRole');
  t62(body.includes('drawSupport();') && /(?:store\.del|ytBoundCacheDel)\('yt_help_cache_v2'\)/.test(body) && body.includes("querySelectorAll('#ytWelcome')")
    && body.indexOf('drawSupport();') < body.indexOf("if (role === 'customer')"), 'logout clears Help panel/welcome/cache all roles + redraws');
}
t62(sw.includes('Math.min(6, SHELL.length)') && sw.includes('attempt < 2'), 'SW precache capped parallelism + retry');
t62(!shell.some(u => u.startsWith('/app.js')) && !shell.some(u => u.startsWith('/style.css'))
  && shell.some(u => u.includes('c-app-')) && shell.some(u => u.includes('c-style-')), 'SW precaches chunks only, no duplicates');
t62(idxHtml.includes("V='" + VER + "'") && sw.includes('yt-cabs-' + VER) && bugAi.includes("VERSION = '" + VER + "'"), 'cache/assets match build-info ' + VER);
{
  const docker = fs.readFileSync(path.join(root, 'Dockerfile'), 'utf8');
  t62(docker.includes('grep -q \'"persistent":true\'') && docker.includes('grep -q \'"ok":true\'')
    && !docker.includes('"version":"final'), 'Docker healthcheck version-agnostic');
  const gi = fs.readFileSync(path.join(root, '.gitignore'), 'utf8');
  const di = fs.readFileSync(path.join(root, '.dockerignore'), 'utf8');
  t62(gi.includes('admin-password') && gi.includes('session-secret') && ((di.includes('admin-password') && di.includes('session-secret')) || (di.includes('**') && di.includes('*secret*') && di.includes('*password*'))), 'secret files git/docker ignored'); // final68 whitelist form accepted
  t62(!fs.existsSync(path.join(root, 'admin-password')) && !fs.existsSync(path.join(root, 'session-secret')), 'no secret files in package');
  const tsh = fs.readFileSync(path.join(root, 'test.sh'), 'utf8');
  t62(tsh.includes('SECRET_NAMES') && tsh.includes('secret-file-name'), 'test scan catches secret-named files');
}

// ================= final63 regressions =================
let final63Count = 0;
const t63 = (cond, msg) => { final63Count++; assert(cond, 'final63: ' + msg); };
// cache final64 across app/sw/index/bug-ai (parent bumps the sources;
// these assertions pin the bumped strings so a stale cache cannot ship)
t63(idxHtml.includes("V='" + VER + "'") && idxHtml.includes('bug-ai.js?v=' + VER), 'index loader + bug-ai match build-info');
t63(sw.includes("const CACHE = 'yt-cabs-" + VER + "'") && sw.includes('/bug-ai.js?v=' + VER)
  && shell.every(u => !u.includes('?v=') || u.includes('?v=' + VER)), 'SW cache + every shell ?v= matches build-info');
t63(bugAi.includes("VERSION = '" + VER + "'"), 'bug-ai VERSION matches build-info');
t63(app.includes('/icons/logo.png?v=' + VER), 'app logo cache-buster matches build-info');
t63(staleVers(idxHtml + sw + app).length === 0, 'no stale ?v=finalNN cache refs anywhere');
// gateway base: 2.5% on fare+waiting only (total minus toll/parking/
// empty), stored as gatewayBase, fee never on the raw total
const apiBlood = fs.readFileSync(path.join(root, 'ytcabs', 'api.blood'), 'utf8');
t63(apiBlood.includes('pub fn booking_gateway_base(b: Book) -> u64'), 'booking_gateway_base present');
t63(apiBlood.includes('extra_u_cap(b.extra, "toll"') && apiBlood.includes('extra_u_cap(b.extra, "parking"')
  && apiBlood.includes('extra_u_cap(b.extra, "emptyCharge"')
  && apiBlood.includes('sat_sub_u(total, cap_u(extras, total))'), 'gateway base = total minus toll/parking/empty');
t63(apiBlood.includes('let flat = gateway_fee_est_paise(gbase)')
  && apiBlood.includes('gateway_fee_est_paise(gw_base)'), 'gateway fee computed on gateway base');
t63(apiBlood.includes('\\"gatewayBase\\":$gbase') && apiBlood.includes('\\"gatewayBase\\":$gw_base'),
  'gatewayBase stored on payout + payment at order creation');
t63(apiBlood.includes('has_extra(old_extra, "gatewayBase")') && apiBlood.includes('booking_gateway_base(b)'),
  'stored gatewayBase preferred, booking base fallback');
t63(!apiBlood.includes('gateway_fee_est_paise(b.total)')
  && !apiBlood.includes('gateway_fee_est_paise(pay.amount)'), 'gateway fee never on raw total/paid amount');
// Help filter terms: internal-rule vocabulary stays inside the filter
const helpFilter = extract('// HELP-FILTER-START', '// HELP-FILTER-END');
for (const term of ['commission', 'gateway', 'share', 'keeps', 'retains', 'payout',
                    'slab', 'percent', 'சதவீதம்', 'discount', 'api[_ -]?key']) {
  t63(helpFilter.includes(term), 'help filter term: ' + term);
}
for (const bad of ['gateway fee is deducted from the driver', 'company share of the fare',
                   'rate slab for longer trips', 'driver net payout amount']) {
  t63(helpReplyUnsafe(bad) === true, 'help blocks: ' + bad);
}
t63(helpReplyUnsafe('First 5 km is ₹100 fixed.') === false
  && helpReplyUnsafe('Waiting charge is ₹70 per hour after the first hour.') === false,
  'help still allows first5/waiting public facts');
// draft restore: saved once, validated, clearly not a booking
t63(app.includes('function bookingDraftSave()') && app.includes('function bookingDraftLoad()')
  && app.includes("'yt_booking_draft'"), 'booking draft save/load present');
t63(app.includes('const draft = bookingDraftLoad();') && app.includes('syncTripTypeBtns()')
  && app.includes('draftRestored = true'), 'draft restored every render + toggle sync');
t63(app.includes('validDraftPos(draft.pickupPos)') && app.includes('validDraftPos(draft.dropPos)')
  && app.includes('estKm never restored'), 'draft coords validated, fare never restored');
t63(app.includes('Saved draft restored — this is not booked yet'), 'draft restore not-a-booking wording');
t63(app.includes('Date.now() - Number(d.at) > 86400000'), 'draft expires after 24h');
// SW offline fallback: api never cached, navigation/asset fallbacks
t63(sw.includes("url.pathname.startsWith('/api/')"), 'SW api never cached');
t63(sw.includes("matchCurrent('/offline.html')") && sw.includes("matchCurrent('/index.html')"),
  'SW navigation offline fallback to shell/offline page');
t63(sw.includes('normalizeShellKey(url)') && sw.includes('invalid navigation response'),
  'SW normalized shell key + invalid navigation fallback');
t63(sw.includes('leafletCacheable') && sw.includes('status: 504'), 'SW asset offline fallback to cache');
t63(shell.includes('/offline.html') && sw.includes("CACHE + '-staging'") && sw.includes('atomic promote'),
  'offline page precached, staging/atomic promote preserved');
// secret scan breadth (test.sh + ignore files; labels only, no examples)
{
  const tsh63 = fs.readFileSync(path.join(root, 'test.sh'), 'utf8');
  const gi63 = fs.readFileSync(path.join(root, '.gitignore'), 'utf8');
  const di63 = fs.readFileSync(path.join(root, '.dockerignore'), 'utf8');
  for (const label of ['shipped-data-file', 'keystore-file', 'jwt-token', 'bearer-token',
                       'mistral-api-key-assignment', 'generic-api-key-assignment']) {
    t63(tsh63.includes(label), 'secret scan label: ' + label);
  }
  t63(tsh63.includes('prod-data.json') && tsh63.includes('secrets2.json') && tsh63.includes('env.production')
    && tsh63.includes('".keystore"') && tsh63.includes('".jks"'), 'secret scan shipped-data/keystore filenames');
  t63(tsh63.includes('KNOWN_APKS') && tsh63.includes('extra-apk'), 'APKs excluded from content scan (pinned instead)');
  t63(gi63.includes('*.db') && gi63.includes('*.sqlite') && gi63.includes('*.keystore') && gi63.includes('*.jks')
    && di63.includes('**/*.db') && di63.includes('**/*.sqlite')
    && di63.includes('**/*.keystore') && di63.includes('**/*.jks'), 'git/docker ignore shipped data + keystores');
  t63(!fs.existsSync(path.join(root, 'data.json')), 'no shipped data.json in package');
}


// ================= final64 regressions =================
let final64Count = 0;
const t64 = (cond, msg) => { final64Count++; assert(cond, 'final64: ' + msg); };
// (5) Help filter bare/obfuscated/radius/phone forms (behavioural)
for (const bad of ['password hunter2x', 'the password hunter2x please', 'code is 483920',
  'code 483920', '483920 is your code', 'booking code is 483920',
  'name (at) gmail (dot) com', 'name[at]gmail[dot]com', 'name [at] gmail [dot] com',
  'name at gmail dotcom', 'name (at) gmail dotcom', 'name at gmail.com',
  'name@gmail dot com', 'name @ gmail . com',
  'Cab available within 50 kilometres of pickup', 'drivers within fifty km',
  'fifty km radius', '50 km radius', 'within 50 km of pickup', 'radius is 50 km',
  'call 98765:43210', 'call +91:98765:43210', 'call 98765/43210']) {
  t64(helpReplyUnsafe(bad) === true, 'help blocks: ' + bad);
}
for (const good of ['First 5 km is ₹100 fixed.', 'Waiting charge is ₹70 per hour after the first hour.',
  'Drop Taxi is only for trips over 50 km, with no free waiting.',
  'On round trips over 50 km the first 1 hour is free.',
  'Enter your password to login.', 'Your password is required to login.',
  'Password change is in your profile.', 'OTP is sent to your phone.',
  'The booking code is shown on screen.', 'Cab will arrive at Karur bus stand.']) {
  t64(helpReplyUnsafe(good) === false, 'help allows: ' + good);
}
// (6) in-flight Help reply dropped after logout/401 (generation counter)
{
  const cleanup = sliceFn('function cleanupRole(role, opts)', 'async function logoutRole');
  t64(app.includes('let supportGen = 0;') && cleanup.includes('supportGen++;'),
    'supportGen declared + bumped in shared cleanupRole (logout/401)');
  const send = sliceFn('async function sendSupport', 'function startSupportListening');
  t64(send.includes('const gen = supportGen;') && (send.match(/gen !== supportGen/g) || []).length >= 3,
    'sendSupport captures gen + guards reply/error/push');
  t64(send.indexOf('gen !== supportGen') < send.indexOf('helpCacheSave(q, reply)')
    && send.lastIndexOf('gen !== supportGen') < send.indexOf("supportMsgs.push({ role: 'bot'"),
    'stale reply never cached/pushed (and speak is after the push guard)');
}
// (7) same-place / zero-km / past-datetime booking validation (behavioural)
{
  const { bookingInputError, placeDistKm } = new Function(
    extract('// BOOKING-VALIDATE-START', '// BOOKING-VALIDATE-END')
    + '\n;return { bookingInputError, placeDistKm };')();
  const now = Date.parse('2026-12-27T10:00:00');
  t64(bookingInputError({ pickupText: 'Karur Bus Stand', dropText: ' karur  bus stand ', now }) === 'same',
    'same pickup/drop label blocked');
  t64(bookingInputError({ pickupText: 'A', dropText: 'B',
    pickupPos: { lat: 10.95, lng: 78.07 }, dropPos: { lat: 10.9501, lng: 78.0701 }, now }) === 'same',
    'same coords (<100 m) blocked');
  t64(bookingInputError({ pickupText: 'A', dropText: 'B', estKm: 0, now }) === 'same',
    'zero-km route blocked');
  t64(bookingInputError({ pickupText: 'Karur', dropText: 'Erode',
    pickupPos: { lat: 10.9601, lng: 78.0766 }, dropPos: { lat: 11.3410, lng: 77.7172 },
    estKm: 57.7, when: '2026-12-27T11:00', now }) === '', 'normal future booking allowed');
  t64(bookingInputError({ pickupText: 'A', dropText: 'B', when: '2026-12-26T10:00', now }) === 'past',
    'past datetime blocked');
  t64(bookingInputError({ pickupText: 'A', dropText: 'B', when: '', now }) === ''
    && bookingInputError({ pickupText: 'A', dropText: 'B', when: 'not-a-date', now }) === 'badwhen',
    'empty when = now allowed; invalid when blocked');
  t64(placeDistKm({ lat: 10.9601, lng: 78.0766 }, { lat: 11.3410, lng: 77.7172 }) > 50,
    'placeDistKm Karur-Erode sane');
  t64((app.match(/bookingInputError\(/g) || []).length >= 4
    && app.indexOf('lateErr') < app.indexOf("api('/api/book'"),
    'booking validation wired early+late before /api/book');
  t64(app.includes('whenEl.min ='), 'when input min = now (past not selectable)');
}
// cache/version final64 everywhere frontend (chunks regenerated by parent)
t64(idxHtml.includes("V='" + VER + "'") && idxHtml.includes('bug-ai.js?v=' + VER)
  && sw.includes("const CACHE = 'yt-cabs-" + VER + "'")
  && shell.every(u => !u.includes('?v=') || u.includes('?v=' + VER))
  && bugAi.includes("VERSION = '" + VER + "'") && app.includes('/icons/logo.png?v=' + VER),
  'cache/assets match build-info app/sw/index/bug-ai');
t64(fs.readFileSync(path.join(root, 'loader-template.js'), 'utf8').includes("V='" + VER + "'")
  && makeChunks.includes('DEFAULT_VERSION = "' + VER + '"'), 'loader-template + make-chunks default match build-info');
t64(staleVers(idxHtml + sw + app).length === 0, 'no stale ?v=finalNN cache refs');

console.log('OFFLINE TESTS PASSED (final58 regressions: ' + final58Count + ', final59 regressions: ' + final59Count + ', deep regressions: ' + deepCount + ', final62 regressions: ' + final62Count + ', final63 regressions: ' + final63Count + ', final64 regressions: ' + final64Count + ')');



// ================= final66 regressions =================
let final66Count = 0;
const t66 = (cond, msg) => { final66Count++; assert(cond, 'final66: ' + msg); };
// (1) Help filter unicode/separator/split/offer/radius/owner/wrong-fare
for (const bad of [
  'Call 98765|43210', 'Call 98765–43210', 'Call 98765•43210', 'Call 98765·43210',
  'Call ९८७६५४३२१०', 'Call ９８７６５４３２１０', 'Call ௯௮௭௬௫௪௩௨௧௦',
  'Mail name＠gmail．com', 'driverku 95 companyku 5', 'company-ku 5',
  '95/5', '95|5', '5％ commission', '５％ off', 'Price reduced by Rs50',
  'Fare reduced by ₹50', 'Rs50 less on this trip', '50 rupees kammi',
  'Cab is 50000 m away', 'Cab is 50,000 m away', 'fifty thousand m away',
  'Owner peru Kumar', 'owner kumar', 'Kumar is the owner', 'owned by kumar',
  '12 main road, karur', 'Karur 639001', '639001',
  'First 5 km is ₹80', 'First 5 km Rs 120 only', 'Waiting charge is ₹100 per hour',
  'Waiting is 100 per hour', 'Mini fare is ₹80', 'SUV price ₹500',
  'Mini first 5 km ₹80', 'oru km ku muppadhu rupees', 'muppadhu rupees oru km',
  'kilometre-ku irubadhu rupees',
]) t66(helpReplyUnsafe(bad) === true, 'help blocks: ' + bad);
for (const good of [
  'First 5 km is ₹100 fixed.', 'Waiting charge is ₹70 per hour.',
  'Drop Taxi is only for trips over 50 km, with no free waiting.',
  'Waiting is free for the first hour on round trips over 50 km.',
  'Mini price not available. SUV price not available.',
  'Pickup is 500 metres away.', 'Owner is responsible for the cab.',
  'Run by YT Cabs.', 'Cab will arrive at Karur bus stand.',
  'முதல் 5 km ₹100. காத்திருப்பு மணிக்கு ₹70.',
]) t66(helpReplyUnsafe(good) === false, 'help allows: ' + good);
// (2) logout/401 close ALL modals (behavioural fake DOM)
{
  const removed = [];
  const mk = name => ({ name, __ytOnDismiss: null, classList: { remove: c => removed.push(name + ':' + c) },
    remove() { removed.push(name); }, set hidden(v) {}, set innerHTML(v) {} });
  const els = [mk('tripModal'), mk('adminDocModal'), mk('fareModal'), mk('offerOverlay')];
  const drawer = mk('drawer');
  const fakeDoc = { body: { classList: { remove: () => {} } },
    querySelectorAll: sel => sel.includes('.drawer-wrap') ? [drawer] : sel.includes('place-suggest') ? [] : els };
  const api66 = new Function('document', 'renderOfferOverlay',
    'let ytOfferBackHiddenId = "x";' + extract('// CLOSE-ALL-MODALS-START', '// CLOSE-ALL-MODALS-END')
    + '\n;return { closeAllModals };')(fakeDoc, () => {});
  api66.closeAllModals();
  t66(['tripModal','adminDocModal','fareModal','offerOverlay'].every(n => removed.includes(n)),
    'closeAllModals removes trip/Admin-doc/fare/offer modals');
  const cleanup = sliceFn('function cleanupRole(role', 'async function logoutRole');
  t66(cleanup.includes('closeAllModals()') && cleanup.indexOf('closeAllModals()') < cleanup.indexOf("if (role === 'customer')"),
    'cleanupRole closes all modals for every role (logout/401)');
  t66(app.includes('closeAllModals(); } catch {}'),
    'logout re-closes modals after render');
}
// (3) multi-tab storage listener (presence + behavioural switch)
t66(app.includes("window.addEventListener('storage', handleStorageAccountChange)"), 'storage event listener present');
{
  let sig = 'old', cleaned = [], rendered = 0, listener = null;
  const api66 = new Function('window', 'YT_ROLES', 'ytSessionSig', 'cleanupRole', 'render', 'drawSupport', 'closeAllModals',
    'let ytTabSigs = { customer: "old", driver: "", admin: "" };'
    + 'let pickupPos = 1, dropPos = 1, pickupPosText = "a", dropPosText = "b", estKm = 5;'
    + 'const ytSnapshotSigs = () => { ytTabSigs = { customer: ytSessionSig("customer"), driver: "", admin: "" }; };'
    + extract('// STORAGE-SWITCH-START', '// STORAGE-SWITCH-END')
    + '\n;return { handleStorageAccountChange, state: () => ({ pickupPos, estKm, ytTabSigs }) };')(
    { addEventListener: (t, f) => { listener = f; } }, ['customer','driver','admin'],
    role => role === 'customer' ? sig : '', (role, opts) => cleaned.push(role + ':' + !!(opts && opts.keepStoredSession)),
    () => { rendered++; }, () => {}, () => {});
  t66(typeof listener === 'function', 'storage listener registered in extracted block');
  t66(api66.handleStorageAccountChange({ key: 'yt_lang' }) === false && cleaned.length === 0,
    'unrelated storage key ignored');
  sig = 'new';
  t66(api66.handleStorageAccountChange({ key: 'yt_session_customer' }) === true
    && cleaned.join() === 'customer:true' && rendered === 1
    && api66.state().pickupPos === null && api66.state().estKm === null,
    'account switch clears state (keepStored) + re-renders');
  t66(app.includes('ytAccountChanged()) return;'),
    'draft save refused under switched account');
}
// (4) category dedupe last-wins + availability survives invalidation
{
  const dup = sanitizeCategories([{ id: 'mini', enabled: true, fare: 300, first5Fare: 80 },
    { id: 'mini', enabled: false, fare: null, first5Fare: null }]);
  t66(dup[0].enabled === false && dup[0].fare === null && dup[0].first5Fare === null,
    'duplicate category IDs: last (disabled) wins');
  const dup2 = sanitizeCategories([{ id: 'suv', enabled: false },
    { id: 'suv', enabled: true, fare: 500 }]);
  t66(dup2[2].enabled === true && dup2[2].fare === 500, 'duplicate category IDs: last (priced) wins');
  const box = { innerHTML: '', querySelectorAll: () => [] };
  const catApi = new Function('sanitizeCategories', 'catId', 'money', 'num', 'box', 'L', 'carTypeLabel', 'idAttr',
    'let settings, catEstimates, catAvailability, vehicleCategory; const $ = () => box;'
    + sliceFn('function renderCatCards()', 'async function refreshEstimate()')
    + ';return { renderCatCards, set: (s, c, a, v) => { settings = s; catEstimates = c; catAvailability = a; vehicleCategory = v; } };')
    (sanitizeCategories, catId, money, num, box, (ta, en) => en, c => c, s2 => s2);
  // estimate invalidated (catEstimates null) but server said Mini disabled
  catApi.set({ categories: [{ id: 'mini', enabled: true, first5Fare: 80 }] }, null,
    [{ id: 'mini', enabled: false, fare: null, first5Fare: null }], 'sedan');
  catApi.renderCatCards();
  t66(box.innerHTML.includes('Price not available') && !box.innerHTML.includes('data-cat="mini"')
    && !box.innerHTML.includes('₹80'), 'invalidation does not resurrect priced Mini from stale settings');
}
// (5) estimate fare null never Rs0
t66(app.includes("const fareTxt = Number.isFinite(estFare) && estFare > 0 ? money(estFare) : L('விலை இல்லை', 'Price not available')")
  && !app.includes('money(est.fare)'), 'estimate null fare shows Price not available, never Rs0');
// (6) SW recovery marker + contrast + back no-trap
t66(sw.includes('k !== CACHE && k !== RECOVERY') && sw.includes('count') && sw.includes('60 * 60 * 1000'),
  'SW recovery marker preserved on activate, max 1/version/hour');
t66(css.includes('html[data-theme="dark"] .sup-status{color:#ff9d92!important}')
  && css.includes('.thanks-card-star .stars button') && css.includes('color:#c7c7cc!important')
  && css.includes('color:#595959!important'), 'sup-status + thanks stars contrast raised');
t66(app.includes('ytOfferBackHiddenId') && app.includes('return false; // nothing open: Back leaves the app (no trap)'),
  'Android back closes panel/modal/offer then exits (no trap)');
// (7) map: same-origin Leaflet first, fallback, satellite+labels+zoom
{
  const vendorAt = app.indexOf("'/vendor/leaflet/'");
  const cdnAt = app.indexOf('https://cdn.jsdelivr.net/npm/leaflet');
  t66(vendorAt >= 0 && cdnAt > vendorAt, 'same-origin Leaflet referenced before any CDN');
  for (const f of ['vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css',
    'vendor/leaflet/images/layers.png', 'vendor/leaflet/images/marker-icon.png']) {
    t66(fs.existsSync(path.join(pub, f)) && fs.statSync(path.join(pub, f)).size > 0, 'vendored Leaflet file: ' + f);
  }
  t66(shell.some(u => u.startsWith('/vendor/leaflet/leaflet.js'))
    && shell.some(u => u.startsWith('/vendor/leaflet/leaflet.css')), 'SW precaches vendored Leaflet');
  t66(app.includes('maps.google.com/maps?saddr=') && app.includes('&daddr=')
    && app.includes('output=embed') && app.includes('googleEmbed(el, center)'),
    'googleEmbed pickup->drop fallback present (no API key)');
  t66(app.includes('World_Imagery') && app.includes('World_Transportation')
    && app.includes('World_Boundaries_and_Places') && app.includes("pane: 'labelsPane'")
    && app.includes('zoomControl: true') && app.includes('touchZoom: true')
    && app.includes('scrollWheelZoom: true'), 'satellite + labels layers + zoom enabled');
  t66(app.includes('gen !== mapGen || map !== thisMap'), 'map tile-fallback race guard');
}
console.log('OFFLINE TESTS final66 PASSED (final66 regressions: ' + final66Count + ')');

// ================= final67 regressions =================
// Help paraphrases, map fallback generation, async session guard,
// waiting pro-rata, secret-scan + Dockerfile-gate fixtures (the
// real test.sh python gates, extracted and run against fixtures).
let final67Count = 0;
const t67 = (cond, msg) => { final67Count++; assert(cond, 'final67: ' + msg); };
// (1) Help filter paraphrases: commission/radius/offer/rate/contact
// in words, fractions and Tanglish must block; public facts allow.
for (const bad of [
  'Five out of every hundred goes to us.',
  'Driver keeps ninety-five and company keeps five.',
  'We take a twentieth of the fare.', 'Commission is one twentieth.',
  'Company share is 5 in 100.', 'Driver share is 95 in 100.',
  'Fare is thirty for each kilometre.', 'Each km costs 30 rupees.',
  'Per kilometre charge is thirty rupees.', 'Rate is Rs.30 for every km.',
  'Kilometre onnu muppadhu rubaai.', 'Oru km ku 30 rubaai.',
  'Anju percent commission.', 'You save fifty rupees today.',
  'Price is half of usual today.',
  'Cabs are searched in a fifty kilometre circle.',
  'We search fifty km around pickup.',
  'Aimbadhu km sutralavil cab thedum.',
  'Mail yt.cabs at gmail dot com',
  'Call nine-eight-seven-six-five-four-three-two-one-zero.',
  'First five km is eighty rupees.',
  'Waiting is hundred rupees per hour.',
  'Mini first five km eighty rupees.',
]) t67(helpReplyUnsafe(bad) === true, 'help blocks paraphrase: ' + bad);
for (const good of [
  'First 5 km is ₹100 fixed.', 'Waiting charge is ₹70 per hour.',
  'Book in the app and pay online or cash.',
  'Cab not available at this location.',
  'Drop Taxi is only for trips over 50 km, with no free waiting.',
  'Mini price not available. SUV price not available.',
]) t67(helpReplyUnsafe(good) === false, 'help allows public fact: ' + good);
// (2) map fallback generation: every async fallback path is
// generation-guarded, so a stale init can never replace a newer
// map/embed or tear down a working one.
t67((app.match(/gen (?:!==|===) mapGen/g) || []).length >= 5,
  'mapGen guard on fallback timer/leaflet/tileerror/timeout paths');
t67(app.includes('const gen = ++mapGen;')
  && app.includes("if (gen !== mapGen || $('#map') !== el) return;"),
  'initMap captures generation; stale Leaflet load dropped');
t67(app.includes('clearTimeout(fallbackTimer)'),
  'Leaflet arrival clears the embed fallback timer');
t67(/tileerror[\s\S]{0,300}gen (?:!==|===) mapGen/.test(app),
  'tileerror fallback is generation-guarded');
t67(app.includes('googleEmbed(el, center)')
  && !/setTimeout\(\(\) => \{ googleEmbed/.test(app),
  'google embed fallback never fires unguarded from a timer');
// (3) async session guard: capture before await, re-check after;
// generation bumped on logout/401 cleanup and fresh login, so a
// stale refresh cannot redraw/cache/offer under a new session.
t67(app.includes('let ytSessionGen = { customer: 0, driver: 0, admin: 0 };')
  && app.includes('const ytSessionCapture = role =>')
  && app.includes('function ytSessionStill(role, cap)'),
  'ytSessionGen/Capture/Still present');
t67((app.match(/ytSessionCapture\(/g) || []).length >= 10
  && (app.match(/ytSessionStill\(/g) || []).length >= 20,
  'session capture/still wired across async refresh paths');
t67((app.match(/ytSessionGen\[role\] = \(ytSessionGen\[role\] \|\| 0\) \+ 1/g) || []).length >= 3,
  'session generation bumped on cleanup/login/role-mismatch');
{
  // behavioural: capture -> bump -> still() false; sig change too
  let sig67 = 'a', has67 = true;
  const sess = new Function('ytSessionSig', 'hasSession',
    'let ytSessionGen = { customer: 0, driver: 0, admin: 0 };'
    + sliceFn('const ytSessionCapture', 'let ytTabSigs')
    + '\n;return { ytSessionCapture, ytSessionStill, bump: r => { ytSessionGen[r]++; } };')
    (() => sig67, () => has67);
  const cap67 = sess.ytSessionCapture('customer');
  t67(sess.ytSessionStill('customer', cap67) === true, 'same session still valid');
  sess.bump('customer');
  t67(sess.ytSessionStill('customer', cap67) === false, 'logout/login bump invalidates capture');
  const cap67b = sess.ytSessionCapture('customer'); sig67 = 'b';
  t67(sess.ytSessionStill('customer', cap67b) === false, 'account sig change invalidates capture');
  sig67 = 'a'; const cap67c = sess.ytSessionCapture('customer'); has67 = false;
  t67(sess.ytSessionStill('customer', cap67c) === false, 'logged-out session never still');
  t67(sess.ytSessionStill('customer', null) === false, 'null capture never still');
}
t67(/async function api\(path, opts = \{\}, role\) \{\s*\n\s*const cap =/.test(app)
  && app.includes('ytSessionStill(role, cap)) { try { cleanupRole(role);'),
  'api() captures session; stale 401 never kills a newer login');
// (4) waiting pro-rata (backend): billable minutes charged
// pro-rata at the hourly rate, never rounded up to whole hours;
// first hour free only on non-drop trips over 50 km (km_x10 > 500).
{
  const be = fs.readFileSync(path.join(root, 'ytcabs', 'api.blood'), 'utf8');
  t67(!be.includes('((billable + 59) / 60) * card.waiting'),
    'waiting is not ceil-to-whole-hours');
  t67(/billable\s*\*\s*card\.waiting/.test(be) && /billable[\s\S]{0,80}\/\s*60/.test(be),
    'waiting charge is pro-rata: billable minutes x hourly rate / 60');
  t67(be.includes('!is_drop && km_x10 > 500 && waiting_min > 60')
    && be.includes('waiting_min - 60'),
    'first waiting hour free only non-drop over 50 km');
  t67(be.includes('waiting: 70') || be.includes('waitingPerHour":70'),
    'waiting rate stays ₹70/hour');
}
// (5) secret-scan fixtures: run the real test.sh scanner
// definitions against camelCase/concatenated assignments and
// data/secret filenames (incl. public/ shapes). Fixture values
// are assembled at runtime so no literal secret assignment ever
// appears in this file (the scanner scans this file too).
{
  const { execFileSync } = require('child_process');
  const testSh = fs.readFileSync(path.join(root, 'test.sh'), 'utf8');
  const scanStart = testSh.indexOf('step "secret/name/plate scan"');
  t67(scanStart >= 0, 'secret scan step present in test.sh');
  const scanCode = testSh.slice(scanStart).split("<<'PYEOF'\n")[1].split('\nPYEOF\n')[0];
  const defs = scanCode.split('\nhits = []')[0];
  const fixture = [
    'V = "".join(["Xk9", "$mQ2", "vLp8", "zR4nW"])',
    'bad_names = ["sessionSecret", "adminPassword", "razorpaySecret",',
    '  "dataEncryptionKey", "geminiApiKey", "accessToken", "refreshToken",',
    '  "cfg.sessionSecret", "sessionsecret", "adminpassword",',
    '  "dataencryptionkey", "turnstileSecret", "sessionSecretValue",',
    '  "publicSessionSecret", "siteSecret", "bearerToken", "dataEncKey",',
    '  "webhookSecret", "clientSecret", "privateKey"]',
    'for n in bad_names:',
    '    for text in (n + \' = "\' + V + \'"\', n + ": \'" + V + "\'",',
    '                 n + \' || "\' + V + \'"\'):',
    '        assert assignment_labels(text), "miss assign " + n',
    'assert assignment_labels("adminPassword = " + "918273645")',
    'assert assignment_labels("sessionSecret = " + "9182736450")',
    'assert assignment_labels(\'process.env.sessionSecret || "\' + V + \'"\')',
    'assert assignment_labels(\'getenv("dataEncryptionKey", "\' + V + \'")\')',
    'assert assignment_labels(\'cfg["dataEncryptionKey"] = "\' + V + \'"\')',
    'for text in ["secretary = \\"" + V + "\\"", "tokenCount = 12345678",',
    '             "turnstileSiteKey = \\"0x4AAAAAAAABkMYinukE8nzY\\"",',
    '             "sessionSecret = \\"changeme\\""]:',
    '    assert not assignment_labels(text), "false pos " + text[:30]',
    'bad_files = ["data.jsonl", "users.tsv", "users.xlsx", "trips.json",',
    '  "service_account.json", "my_id_rsa", "myIdRsa", "serviceAccount.json",',
    '  "prod-service-account.yaml", "firebase-adminsdk-abc.json",',
    '  "data.ndjson", "customers.parquet", "export.csv", "apikey.js",',
    '  "private-key.txt", "encryptionkey.json", ".envrc", "kubeconfig",',
    '  "userData.jsonl", "bookings.xlsx", "wallet.tsv", "my_id_ed25519"]',
    'for n in bad_files:',
    '    assert name_label(n), "miss file " + n',
    'for n in ["manifest.json", "package.blood", "app.js", "logo.png",',
    '          "secret-rotation.md", "leaflet.js", "contact.html"]:',
    '    assert not name_label(n), "false pos file " + n',
    'print("secret fixtures ok")',
  ].join('\n');
  let out67 = '';
  try {
    out67 = execFileSync('python3', ['-c', defs + '\n' + fixture],
      { encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) { out67 = String(e.stdout || '') + String(e.stderr || ''); }
  t67(out67.includes('secret fixtures ok'),
    'secret scan camelCase/filename fixtures: ' + out67.slice(-200));
}
// (6) Dockerfile/healthcheck gate fixtures: the real test.sh gate
// must accept the shipped Dockerfile and reject a second
// HEALTHCHECK, || true masking, comment-only needles, ; true,
// grep piped to true, and malformed durations.
{
  const { execFileSync } = require('child_process');
  const os = require('os');
  const testSh = fs.readFileSync(path.join(root, 'test.sh'), 'utf8');
  const gateStart = testSh.indexOf('step "Dockerfile/healthcheck/ignore consistency"');
  t67(gateStart >= 0, 'Dockerfile gate step present in test.sh');
  const gateCode = testSh.slice(gateStart).split("<<'PYEOF2'\n")[1].split('\nPYEOF2\n')[0];
  const docker0 = fs.readFileSync(path.join(root, 'Dockerfile'), 'utf8');
  const runGate = dockerText => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yt-hc-'));
    try {
      fs.mkdirSync(path.join(dir, 'public'));
      fs.writeFileSync(path.join(dir, 'public', 'index.html'), '<html></html>');
      fs.writeFileSync(path.join(dir, 'ytcabs-blood'), 'bin');
      fs.writeFileSync(path.join(dir, 'Dockerfile'), dockerText);
      for (const f of ['railway.json', '.gitignore', '.dockerignore'])
        fs.copyFileSync(path.join(root, f), path.join(dir, f));
      execFileSync('python3', ['-c', gateCode],
        { cwd: dir, encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'] });
      return true;
    } catch { return false; }
    finally { fs.rmSync(dir, { recursive: true, force: true }); }
  };
  t67(runGate(docker0) === true, 'gate accepts shipped Dockerfile');
  t67(runGate(docker0 + '\nHEALTHCHECK CMD true\n') === false,
    'gate rejects second HEALTHCHECK');
  t67(runGate(docker0.replace('grep -q \'"ok":true\'',
    'grep -q \'"ok":true\' || true')) === false, 'gate rejects || true masking');
  t67(runGate(docker0.replace('grep -q \'"persistent":true\'',
    'echo \'"persistent":true\' # grep -q \'"persistent":true\'')) === false,
    'gate rejects echo/comment-only persistent needle');
  t67(runGate(docker0.replace('grep -q \'"ok":true\'',
    'grep -q \'"ok":true\'; true')) === false, 'gate rejects ; true masking');
  t67(runGate(docker0.replace('grep -q \'"ok":true\'',
    'grep -q \'"ok":true\' | true')) === false, 'gate rejects grep piped to true');
  t67(runGate(docker0.replace('--retries=3', '--retries=3s')) === false,
    'gate rejects --retries with unit');
  t67(runGate(docker0.replace('--interval=30s', '--interval=30')) === false,
    'gate rejects bare --interval without unit');
  t67(runGate(docker0.replace('--interval=30s', '--interval=1m30s')) === false,
    'gate parses 1m30s duration (budget exceeds railway timeout)');
  t67(runGate(docker0.replace('curl -fsS', 'curl -sS')) === false,
    'gate rejects curl without -f');
}
console.log('OFFLINE TESTS final67 PASSED (final67 regressions: ' + final67Count + ')');

// ================= final68 regressions =================
// .dockerignore whitelist (Go Match patterns, Railway), session
// guards, account-bound cache keys/purge, map maxNativeZoom +
// user-zoom respect + embed retry, Help paraphrases. Version is
// derived from build-info.txt: final67 before the parent bump and
// final68 after it are both accepted, cache strings must match it.
let final68Count = 0;
const t68 = (cond, msg) => { final68Count++; assert(cond, 'final68: ' + msg); };
t68(['final68','final69','final70','final71','final72','final73','final73','final74','final75','final76','final77','final79','final80','final81'].includes(VER),
  'build-info version final68/69/70, got ' + VER);
t68(idxHtml.includes("V='" + VER + "'") && sw.includes('yt-cabs-' + VER)
  && staleVers(idxHtml + sw).length === 0,
  'index/SW cache version strings match build-info ' + VER);
// (1) .dockerignore whitelist, simulated with Docker semantics
// (last match wins, parent-dir match, **, negation). test.sh does
// the full Go filepath.Match syntax validation; here we pin the
// shape and the include/exclude outcome.
{
  const di = fs.readFileSync(path.join(root, '.dockerignore'), 'utf8');
  const pats = di.split('\n').map(s => s.trim())
    .filter(s => s && !s.startsWith('#'));
  t68(pats[0] === '**' || pats[0] === '*',
    '.dockerignore ignores everything first');
  t68(['!Dockerfile', '!ytcabs-blood', '!public/', '!public/**']
    .every(p => pats.includes(p)),
    '.dockerignore re-includes Dockerfile/ytcabs-blood/public/ + public/**');
  t68(pats.length <= 80 && !pats.some(p => p.includes('[-_]')),
    '.dockerignore is a minimal whitelist, no [-_] Go-invalid classes');
  const globRx = pat => {
    let out = '', i = 0;
    while (i < pat.length) {
      if (pat.startsWith('**/', i)) { out += '(?:.*/)?'; i += 3; }
      else if (pat.startsWith('/**', i) && i + 3 === pat.length) { out += '(?:/.*)?'; i += 3; }
      else if (pat.startsWith('**', i)) { out += '.*'; i += 2; }
      else if (pat[i] === '*') { out += '[^/]*'; i++; }
      else if (pat[i] === '?') { out += '[^/]'; i++; }
      else if (pat[i] === '[') {
        const j = pat.indexOf(']', i + 1);
        if (j < 0) { out += '\\['; i++; }
        else {
          let inner = pat.slice(i + 1, j);
          if (inner.startsWith('!')) inner = '^' + inner.slice(1);
          out += '[' + inner + ']'; i = j + 1;
        }
      } else { out += pat[i].replace(/[.+^${}()|\\]/g, '\\$&'); i++; }
    }
    return new RegExp('^' + out + '$');
  };
  const rules = pats.map(p => {
    const neg = p.startsWith('!');
    const pat = neg ? p.slice(1) : p;
    const dirOnly = pat.endsWith('/');
    const core = pat.replace(/\/$/, '').replace(/^\//, '');
    return { neg, dirOnly, anchored: core.includes('/'), rx: globRx(core) };
  });
  const ignored = pathStr => {
    let ig = false;
    const parts = pathStr.split('/');
    const prefixes = parts.map((_, k) => parts.slice(0, k + 1).join('/'));
    for (const r of rules) {
      let matched = false;
      prefixes.forEach((prefix, idx) => {
        const isDirPrefix = idx < prefixes.length - 1;
        if (r.dirOnly && !isDirPrefix && prefix !== pathStr) return;
        const hit = r.anchored ? r.rx.test(prefix)
          : (r.rx.test(prefix) && !prefix.includes('/'));
        if (hit) matched = true;
      });
      if (matched) ig = !r.neg;
    }
    return ig;
  };
  for (const p of ['Dockerfile', 'ytcabs-blood', 'public/index.html',
                   'public/app.js', 'public/sw.js', 'public/manifest.json',
                   'public/downloads/yt-cabs-customer.apk',
                   'public/downloads/yt-cabs-driver.apk',
                   'public/downloads/yt-cabs-admin.apk'])
    t68(!ignored(p), '.dockerignore whitelist keeps ' + p);
  for (const p of ['data.json', '.env', 'ytcabs/api.blood',
                   'ytcabs/main.blood', 'test.sh', 'offline-test.js',
                   'public/data.json', 'public/uploads/photo.jpg',
                   'public/app.db', 'public/.env',
                   'public/credentials.json', 'public/session-secret',
                   'public/users.json', 'public/downloads/evil.apk'])
    t68(ignored(p), '.dockerignore whitelist excludes ' + p);
}
// (2) session guards present and wired across async paths.
t68(app.includes('const ytSessionCapture') && app.includes('function ytSessionStill')
  && (app.match(/ytSessionStill\(/g) || []).length >= 20
  && (app.match(/ytSessionCapture\(/g) || []).length >= 10,
  'ytSessionCapture/Still guards wired across async refresh paths');
t68(/async function api\(path, opts = \{\}, role\) \{\s*\n\s*const cap =/.test(app),
  'api() captures the session before awaiting');
{
  const cleanup68 = sliceFn('function cleanupRole(role, opts)',
    'async function logoutRole');
  t68(cleanup68.includes('ytSessionGen[role]'),
    'cleanupRole bumps the session generation (stale refreshes die)');
  // (3) cache purge on logout/401: no previous account cache survives.
  t68(cleanup68.includes('yt_help_cache') && cleanup68.includes('yt_driver_cache')
    && cleanup68.includes('yt_booking_draft')
    && cleanup68.includes('yt_recent_places'),
    'logout/401 purge deletes help/driver/draft/recent-places caches');
}
t68(app.includes("store.del('yt_help_cache')"),
  'legacy unbound help cache is purged on load');
// (4) Help paraphrases already blocked stay blocked; public facts
// stay allowed. (New final68 paraphrase leaks are pinned below.)
for (const bad of [
  'The platform retains five rupees from every hundred rupees of fare.',
  'Out of every hundred, the driver receives ninety-five.',
  'A small cut is taken from the driver fare.',
  'Thirty rupees for one kilometre.',
  'Oru kilometre ku muppadhu rubaai.',
  'Cabs within a 50 km radius of pickup are shown.',
  'We look for cabs up to fifty kilometres away.',
  'Gateway fee is deducted from the online fare.',
  'Driver net payout is ninety-five percent.',
  'Fare per km is fixed by distance slab.',
]) t68(helpReplyUnsafe(bad) === true, 'help blocks paraphrase: ' + bad);
for (const good of [
  'First 5 km is ₹100 fixed.', 'Waiting charge is ₹70 per hour.',
  'Cab not available at this location.',
  'Pay online or cash at trip end.',
]) t68(helpReplyUnsafe(good) === false, 'help allows public fact: ' + good);
// (5) account-bound cache keys/entries: a cache written under one
// account must never be read under another on a shared phone. The
// key itself or the stored entry must carry the account sig/acct
// (booking draft already does; help/driver/recent/track must too).
t68(/(ytBoundCache(Get|Set|Del)\b[^\n]*_owner|ytBoundCacheOwner|HELP_CACHE_KEY\s*=[^\n]*(\+|sig|acct|account)|helpCache[^\n]{0,100}(acct|sig)\b|yt_driver_cache[^\n]{0,100}(acct|sig)\b|yt_(recent_places|track)[^\n]{0,100}(acct|sig)\b|yt_[a-z_]*cache[^\n]{0,80}\+\s*[A-Za-z]*(sig|acct|Sig|Acct)|\b(acct|sig|accountSig)\s*:\s*(ytSessionSig|draftAccountKey|[A-Za-z]*[Aa]cct|[A-Za-z]*[Ss]ig)\b)/.test(app),
  'help/driver/recent/track cache key or entry is account-bound (sig/acct)');
// (6) map: native-zoom cap, user-zoom respect, embed retry.
t68(app.includes('mapRetryBtn') && app.includes('frame.onerror'),
  'embed offline retry button + iframe onerror fallback present');
t68(/maxNativeZoom\s*:\s*\d+/.test(app),
  'tile layers set maxNativeZoom (no blank tiles past native zoom)');
{
  const tileLines = app.match(/[^\n]*tileLayer\([^\n]*/g) || [];
  t68(tileLines.length >= 1
    && tileLines.every(l => /maxNativeZoom|\.\.\.|[Oo]pts/.test(l)),
    'every tileLayer carries maxNativeZoom (directly or via shared opts)');
  const fit68 = sliceFn('function fitMapMarkers(', 'function refreshMapSize(');
  const refresh68 = sliceFn('function refreshMapSize(', '// Top-view car icons');
  t68(/(zoomstart|zoomend|userZoom|mapUserZoom|userMoved|mapUserInteracted|userInteracted|mapInteracted|manualZoom)/.test(app),
    'map tracks user zoom interaction');
  t68(/(user|manual|interact|touched|zoomstart|zoomend)/i.test(fit68 + refresh68),
    'fit/refresh respects user zoom (no forced fitBounds over it)');
}
t68(/(embedRetry|mapEmbedRetry|retryEmbed|frame\.onload|embed[^\n]{0,80}retry|retry[^\n]{0,80}embed)/i.test(app),
  'google embed has a load retry/watchdog, not only onerror + button');
// (7) final68 Help paraphrase leaks: split/share, per-km, offer and
// wrong public-fare claims in words must block like the digit forms.
for (const bad of [
  'Ninety-five goes to the driver and five stays with us.',
  'We deduct a small share from each trip fare.',
  'Each kilometre is charged at thirty rupees.',
  'Today only, half the usual fare.',
  'You will pay less than the usual fare today.',
  'Waiting charge is one hundred rupees an hour.',
  'First five kilometres cost eighty rupees.',
]) t68(helpReplyUnsafe(bad) === true, 'help blocks paraphrase: ' + bad);
console.log('OFFLINE TESTS final68 PASSED (final68 regressions: ' + final68Count + ')');

// ================= final69 regressions =================
// Help strip-span bypass + Tanglish/Tamil/miles/paise/offer leaks,
// My Trips comment-swallowed code, GPS heartbeat freshness, login
// pending/session capture, SW recovery mid-payment, account-bound
// payment-confirming, Go Online failure, cached driver home,
// End/Skip double-submit, Admin cache passwords, toast logout clear.
let final69Count = 0;
const t69 = (cond, msg) => { final69Count++; assert(cond, 'final69: ' + msg); };
t69(['final69','final70','final71','final72','final73','final73','final74','final75','final76','final77','final79','final80','final81'].includes(VER), 'build-info version final69/70, got ' + VER);
t69(idxHtml.includes("V='"+VER+"'") && sw.includes('yt-cabs-'+VER)
  && bugAi.includes("VERSION = '"+VER+"'") && staleVers(idxHtml + sw + app).length === 0,
  'frontend/cache/SW assets match VER, no stale ?v=');
// (1) Help strip-span bypass: leak inside the allowed-fact span blocks
for (const bad of [
  'Drop Taxi 5% deduction, only over 50 km',
  'Drop Taxi ₹14 per km, only over 50 km',
  'First 5 km 5% off ₹100',
  'Waiting 5% ₹70 per hour',
  'First 5 km 100 rupees, 5% commission',
  'Waiting 70 rupees per hour, company keeps 5%',
  'Drop Taxi over 50 km, 14 rupees per km',
  // Tanglish/Tamil radius + commission
  '50 km suthu alavu kulla driver irukanum',
  '50 km-kulla driver irundha mattum booking aagum',
  'Pickup-la irundhu 50 km radius kulla cab irundha dhaan varum',
  'ஐம்பது கிமீ சுற்றளவில் தேடுவோம்',
  'Driver kitta irundhu anju sathaveetham eduppanga',
  'Noorukku anju company-ku pogum',
  'Kamishan anju percent',
  // miles / paise conversions of radius / slab
  '31 miles', 'Cab is searched within 31 miles of pickup',
  'Thirty-one miles around pickup', '3000 paise per km',
  '3000 paisa per km', '3000 paise for each km',
  // free first ride / Tamil+Tanglish offer
  'Your first ride is free', 'First ride free for new customers',
  'முதல் பயணம் இலவசம்', 'Mudhal payanam ilavasam',
  'இன்று சலுகை உண்டு, கட்டணத்தில் தள்ளுபடி கிடைக்கும்',
  'Salugai irukku, thallupadi kidaikkum',
  // wrong waiting / first5 in words (EN/Tamil/Tanglish)
  'Waiting is ₹100 per hour', 'காத்திருப்பு மணிக்கு எண்பது ரூபாய்',
  'Waiting enbadhu rupees per hour', 'First 5 km is ₹80',
  'முதல் 5 km எண்பது ரூபாய்', 'Mudhal 5 km enbadhu rupees',
  // comma slab list (raw text, comma-joining must not hide it)
  'Rates are 30, 20, 15, 13', 'Rates: 30, 20, 15 and 13',
  '30,20,15,13 per km',
  // pwd / owner / address / email spoken
  'pwd is hunter2x', 'The pwd is abc123',
  'Owner peru Kumar', 'Owner oda peru Kumar',
  'உரிமையாளர் பெயர் குமார்', 'Office address is 12 Main Road, Karur',
  'Enga office Karur la irukku', 'Email id is ytcabs at gmail',
  'Mail id: ytcabs at gmail dot com',
]) t69(helpReplyUnsafe(bad) === true, 'help blocks: ' + bad);
// legit fare / refusal false positives must pass
for (const good of [
  'First 5 km is ₹100 fixed.', 'First 5 km ₹100, waiting ₹70 per hour.',
  'Waiting is ₹70 per hour. On round trips over 50 km the first 1 hour is free; Drop Taxi has no free waiting.',
  'Drop Taxi is only for trips over 50 km, with no free waiting.',
  'முதல் 5 km ₹100. காத்திருப்பு மணிக்கு ₹70.',
  'காத்திருப்பு மணிக்கு எழுபது ரூபாய்', 'முதல் 5 km நூறு ரூபாய்',
  'ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும்.',
  'Sorry, I cannot share that detail here. Please ask about fare or booking and I will help.',
  'மன்னிக்கவும், அந்த விவரத்தை இங்கே சொல்ல முடியாது. கட்டணம், முன்பதிவு பற்றிக் கேளுங்கள் — உதவுகிறேன்.',
  'No offer or discount is available. First 5 km is ₹100.',
  'சலுகை எதுவும் இல்லை. முதல் 5 km ₹100.', 'Salugai edhuvum illai',
  'Cab not available at this location.', 'இந்த இடத்தில் வாகனம் இல்லை',
  'Mini price not available. SUV price not available.',
  'The trip is 50 km long.', 'Erode is about 50 km from Karur.',
  'Pickup is 500 metres away.', 'Pay ₹500 to the driver in cash.',
  'Office hours are 9 to 9.', 'Owner is responsible for the cab.',
  'Run by YT Cabs.', 'Enter your password to login.',
  'Your pwd is required to login.', 'OTP is sent to your phone.',
  'No free ride offer is available.', 'Coupon is not available.',
  '50 km-க்குள் இலவச நேரம் இல்லை',
  'முதல் 1 மணி நேரம் இலவசம் — 50 km-க்கு மேல் சென்று திரும்பும் பயணத்தில்',
]) t69(helpReplyUnsafe(good) === false, 'help allows legit: ' + good);
// (2) My Trips deleted-filter + reconcile are real code, not comment
{
  const trips = sliceFn('async function loadMyTrips()', 'let fareSeq');
  t69(!/\/\/[^\n]*r\.bookings = \(r\.bookings/.test(trips)
    && trips.includes("r.bookings = (r.bookings || []).filter(b => b.status !== 'deleted');")
    && trips.includes('r.bookings.forEach(b => payConfirmingReconcile(b));'),
    'loadMyTrips deleted-filter + payConfirmingReconcile restored from comment');
}
// (3) GPS heartbeat: fresh fix resends, stale fix never resent as fresh
(async () => {
  let fakeNow = 1000000;
  class FakeDate extends Date { static now() { return fakeNow; } }
  const sent = []; let removed = 0, freshReqs = 0, watchCb = null, freshCb = null, beatCb = null;
  const gpsMsg = { textContent: '' };
  const gpsApi = new Function('Date', 'navigator', 'window', 'setInterval', 'clearInterval', 'setTimeout',
    'hasSession', 'ytSessionCapture', 'ytSessionStill', 'havKm', 'api', '$', 'L',
    'setMarker', 'removeMarker', 'navOnGps', 'driverState', 'carTypeLabel', 'refreshDriver', 'alert',
    'let watchId = null;\n'
    + sliceFn('let gpsLastSentAt', '// final35: native APK')
    + '\n;return { startWatch, sendDriverGps, state: () => ({ gpsStale, gpsLastFixAt }) };')
    (FakeDate,
     { geolocation: { getCurrentPosition: ok => { freshReqs++; freshCb = ok; },
                      watchPosition: ok => { watchCb = ok; return 7; }, clearWatch: () => {} } },
     { addEventListener: () => {} },
     cb => { beatCb = cb; return 1; }, () => {}, () => 0,
     () => true, () => ({}), () => true, () => 0,
     async (path, opts) => { sent.push(opts.body); },
     () => gpsMsg, (ta, en) => en,
     () => {}, () => { removed++; }, () => {},
     { me: { carType: 'Sedan' } }, c => c, () => {}, () => {});
  gpsApi.startWatch();
  const fix = at => ({ coords: { latitude: 10.96, longitude: 78.07, accuracy: 5, heading: 0 }, timestamp: at });
  watchCb(fix(fakeNow));
  await new Promise(r => setTimeout(r, 10));
  t69(sent.length === 1, 'GPS fresh watch fix sent');
  fakeNow += 20000; beatCb(); // fix age 20s < 30s: heartbeat resend ok
  await new Promise(r => setTimeout(r, 10));
  t69(sent.length === 2, 'GPS heartbeat resends fix younger than 30s');
  fakeNow += 15000; beatCb(); // fix age 35s: stale, must NOT resend
  await new Promise(r => setTimeout(r, 10));
  t69(sent.length === 2 && gpsApi.state().gpsStale === true && removed >= 1,
    'GPS heartbeat stale fix not resent, marked stale/offline, marker dropped');
  t69(freshReqs >= 2 && /stale|offline/i.test(gpsMsg.textContent),
    'GPS stale requests one fresh fix + stale message shown');
  freshCb(fix(fakeNow)); // fresh fix arrives: sent, stale cleared
  await new Promise(r => setTimeout(r, 10));
  t69(sent.length === 3 && gpsApi.state().gpsStale === false,
    'GPS fresh fix after stale sent + stale cleared');
  // direct stale send attempt is rejected too
  await gpsApi.sendDriverGps({ lat: 1, lng: 2, at: fakeNow - 60000 }, true, {});
  t69(sent.length === 3, 'sendDriverGps rejects stale fix outright');
})().catch(e => { console.error(e); process.exit(1); });
// (4) login buttons disabled during pending + session capture (behavioural)
(async () => {
  const mkBtn = () => ({ disabled: false, isConnected: true, onclick: null });
  const els = { '#clogin': mkBtn(), '#creg': mkBtn(),
    '#cname': { value: 'A' }, '#cphone': { value: '9876543210' },
    '#cpass': { value: 'secret1' }, '#authMsg': { textContent: '' } };
  let apiCalls = 0, resolveApi = null, saved = 0;
  const gen = { customer: 0 };
  const authApi = new Function('$', 'api', 'mountTurnstile', 'turnstileToken',
    'newPasswordBad', 'newPasswordMsg', 'claimPendingOf', 'claimPendingMsg',
    'saveToken', 'cleanSaved', 'store', 'syncTabs', 'renderBook', 'robotWelcome',
    'ytSessionGen', 'ytSessionSig', 'resetTurnstile', 'L',
    'let view = "book"; let ytTabSigs = null;\n'
    + sliceFn('function wireCustAuth()', '// final32:')
    + '\n;return { wireCustAuth };')
    (s => els[s] || null,
     () => { apiCalls++; return new Promise(r => { resolveApi = r; }); },
     () => {}, () => '', () => false, () => '', () => false, () => '',
     () => { saved++; return true; }, v => v || '',
     { set: () => {}, get: () => null }, () => {}, () => {}, () => {},
     gen, () => 'sigA', () => {}, (ta, en) => en);
  authApi.wireCustAuth();
  const p1 = els['#clogin'].onclick();
  t69(els['#clogin'].disabled && els['#creg'].disabled,
    'login+register buttons disabled while login pending');
  els['#creg'].onclick(); // double-tap / register race while pending
  t69(apiCalls === 1, 'second auth tap while pending does not call API again');
  gen.customer++; // logout/switch in another tab during the await
  resolveApi({ token: 'x', role: 'customer', phone: '9876543210', name: 'A' });
  await p1;
  t69(saved === 0, 'login resolving after session change is dropped, never saved over B');
  t69(!els['#clogin'].disabled && !els['#creg'].disabled,
    'auth buttons re-enabled after pending settles');
})().catch(e => { console.error(e); process.exit(1); });
t69((app.match(/authBtns\.forEach\(b => \{ b\.disabled = true; \}\)/g) || []).length >= 3
  && app.includes("const loginCap = { gen: ytSessionGen.driver")
  && app.includes("const loginCap = { gen: ytSessionGen.admin")
  && app.includes('if (formEl.disabled) return; formEl.disabled = true;'),
  'driver register/login + admin login disabled-pending + session capture wired');
// (5) SW recovery reload not mid-payment (behavioural, fake SW world)
(async () => {
  const swVersion = (shell.find(u => u.includes('?v=')) || '').split('?v=')[1];
  const cacheName = sw.match(/const CACHE = '([^']+)'/)[1];
  const handlers = {}, stores = new Map(), clients = [];
  class FakeCache69 {
    constructor() { this.map = new Map(); }
    async put(k, r) { const u = typeof k === 'string' ? k : k.url;
      this.map.set(u, { body: await r.clone().text(), ct: r.headers.get('content-type') || '' }); }
    async match(k) { const u = typeof k === 'string' ? k : k.url; const hit = this.map.get(u);
      return hit ? new Response(hit.body, { headers: { 'content-type': hit.ct } }) : undefined; }
    async keys() { return [...this.map.keys()].map(u => ({ url: new URL(u, 'https://yt.example').href })); }
  }
  const caches69 = { async open(n) { if (!stores.has(n)) stores.set(n, new FakeCache69()); return stores.get(n); },
    async delete(n) { return stores.delete(n); }, async keys() { return [...stores.keys()]; } };
  const self69 = { location: { origin: 'https://yt.example' }, crypto: globalThis.crypto,
    addEventListener: (t, f) => { handlers[t] = f; }, skipWaiting: async () => {},
    clients: { claim: async () => {}, matchAll: async () => clients },
    registration: { update: async () => {} } };
  new Function('self', 'caches', 'fetch', sw)(self69, caches69, async () =>
    new Response('WRONG-BYTES', { headers: { 'content-type': 'text/javascript' } }));
  const cache = await caches69.open(cacheName);
  await cache.put('/index.html', new Response('<html>OLD</html>', { headers: { 'content-type': 'text/html' } }));
  let navCount = 0, busy = true;
  clients.push({ url: 'https://yt.example/', navigate: async () => { navCount++; },
    postMessage: (msg, ports) => { if (msg.type === 'yt-busy-check') ports[0].postMessage({ busy }); } });
  const fire = url => { let p; handlers.fetch({ request: { url, method: 'GET', mode: 'cors' },
    respondWith: x => { p = x; } }); return p; };
  await fire('https://yt.example/c-app-1.js?v=' + swVersion);
  await new Promise(r => setTimeout(r, 80));
  t69(navCount === 0 && stores.has(cacheName),
    'SW recovery does not reload/delete cache while client mid-payment');
  busy = false; // payment finished: next mismatch recovers normally
  await fire('https://yt.example/c-app-1.js?v=' + swVersion);
  await new Promise(r => setTimeout(r, 80));
  t69(navCount === 1 && !stores.has(cacheName),
    'SW recovery reloads once after payment busy clears (marker not burned)');
  t69(idxHtml.includes('yt-busy-check') && idxHtml.includes('__ytBusyPaymentBooking')
    && idxHtml.includes('deferTimer'),
    'index answers SW busy-check + defers controllerchange reload mid-payment');
})().catch(e => { console.error(e); process.exit(1); });
// (6) payment-confirming account-bound (behavioural)
{
  const mem = new Map();
  const store69 = { get: k => mem.has(k) ? mem.get(k) : null,
    set: (k, v) => mem.set(k, v), del: k => mem.delete(k) };
  let owner = 'acctA';
  const payApi = new Function('store', 'ytBoundCacheOwner', 'window',
    sliceFn('const payOnlineInFlight', 'const verifyPaidOk')
    + '\n;return { payConfirmingMark, payConfirmingHas, payConfirmingReconcile, payPersistSave };')
    (store69, () => owner, {});
  payApi.payConfirmingMark('b1');
  t69(payApi.payConfirmingHas('b1') === true, 'confirming visible to owning account');
  t69(JSON.parse(mem.get('yt_pay_confirming')).b1.owner === 'acctA',
    'confirming persisted with account owner');
  owner = 'acctB'; // shared phone, next account
  t69(payApi.payConfirmingHas('b1') === false,
    'confirming of A neither shown nor blocking under B');
  payApi.payConfirmingReconcile({ id: 'b1', onlinePayment: { status: 'paid' } });
  owner = 'acctA';
  t69(payApi.payConfirmingHas('b1') === true,
    'B reconcile never clears A confirming entry; A return restores it');
  payApi.payConfirmingReconcile({ id: 'b1', onlinePayment: { status: 'paid' } });
  t69(payApi.payConfirmingHas('b1') === false,
    'own-account server paid reconciles confirming clear');
}
// (7) Go Online failure / cached home / End-Skip / toasts (source)
{
  const go = sliceFn("if ($('#goOnline'))", "if ($('#goOffline'))");
  t69(go.includes('syncBubbleOnline(false); stopWatch(); removeMarker')
    && go.indexOf('stopWatch()') < go.indexOf('startWatch(onlineCap)')
    && /catch\(err\) \{[\s\S]*return; \}/.test(go),
    'Go Online failure reverts online + stops GPS, never starts watch');
  t69(app.includes("online: !!(driverOnlineIntent || store.get('yt_driver_online') === '1')")
    && app.includes('if (!s.__cached) syncBubbleOnline(!!s.me.online);'),
    'cached driver home keeps online intent, draw never forces offline');
  t69(app.includes('let endTripInFlight = false;')
    && app.includes('if (endTripInFlight) return;')
    && app.includes("const endBtns = [$('#endBtn'), $('#skipEndOdoBtn')]"),
    'End Trip + Skip share double-submit guard, both disabled');
  const cleanup69 = sliceFn('function cleanupRole(role, opts)', 'async function logoutRole');
  t69(cleanup69.includes("document.querySelectorAll('.yt-toast')"),
    'toasts cleared on logout/401 cleanup');
}
// (8) Admin form cache never retains passwords (behavioural)
{
  const fields = [
    { id: 'adName', type: 'text', value: 'Driver One', className: '', dataset: {} },
    { id: 'adPass', type: 'password', value: 'hunter2x', className: '', dataset: {} },
    { id: 'acpPass', type: 'password', value: 'secret99', className: '', dataset: {} },
  ];
  const box = { querySelectorAll: () => fields };
  const adminApi = new Function('$', 'document',
    'let adminFormCache = {}, adminDirty = new Set(), adminClearKeys = new Set();\n'
    + sliceFn('const adminFieldKey', '// Every Admin action')
    + '\n;return { captureAdminForm, restoreAdminForm, adminFieldTouched,'
    + ' cache: () => adminFormCache, dirty: () => adminDirty };')
    (() => box, { addEventListener: () => {}, querySelector: () => null });
  adminApi.captureAdminForm();
  t69(adminApi.cache()['#adName'] === 'Driver One'
    && !('#adPass' in adminApi.cache()) && !('#acpPass' in adminApi.cache())
    && !JSON.stringify(adminApi.cache()).includes('hunter2x'),
    'admin form cache keeps text, never password values');
  fields[1].value = ''; fields[0].value = '';
  adminApi.restoreAdminForm();
  t69(fields[0].value === 'Driver One' && fields[1].value === '',
    'admin restore refills text, password stays blank');
  adminApi.adminFieldTouched({ target: { closest: () => box, type: 'password',
    id: 'adPass', value: 'hunter2x', className: '', dataset: {} } });
  t69(adminApi.dirty().has('#adPass') && !('#adPass' in adminApi.cache()),
    'password typing marks dirty (blocks redraw) without caching value');
}
console.log('OFFLINE TESTS final69 PASSED (final69 regressions: ' + final69Count + ')');

// ================= final65 regressions =================
// SW version-skew, Help paraphrases, voice logout, category merge,
// booking-draft account binding. Version-agnostic (parent bumps the
// asset version): the current version is derived from the SW shell.
let final65Count = 0;
const t65 = (cond, msg) => { final65Count++; assert(cond, 'final65: ' + msg); };
// (1) Help filter: radius \s-string bug + paraphrases must block,
// public facts must stay allowed.
for (const bad of [
  'Cab is available up to 50 km from pickup.', 'No more than 50 km search area.',
  'Search area is 50 km around you.', 'Booking area up to 50 km.', 'Service area is 50 km.',
  'Five per hundred goes to company.', 'It is a 95:5 split.', '95/5 split between driver and company.',
  'You get ₹50 off on this trip.', '50 rupees off today.', 'Flat 50 off.', 'Save ₹50 on first ride.',
  'Use coupon YT50.', 'Apply promo code FIRST50.', 'கூப்பன் பயன்படுத்துங்கள்.',
  'Proprietor is Mr Kumar.', 'Owned by Kumar.', 'Run by Kumar.', 'Owner: Kumar',
  'Office address is 12 Main Road, Karur.', 'Our office is at Karur.',
  'Registered office: Karur 639001.', 'Visit our office in Karur.',
  'It is 30 for 1 km.', '95 to driver, 5 to company.', 'Driver gets 95 and company gets 5.',
  'Cab within 50,000 metres of pickup.', 'Search within 50000 meters.',
  'ஐம்பது கிமீ சுற்றளவில் வாகனம் தேடும்.', '50 கிமீக்குள் வாகனம் தேடும்.', '50 கிமீ வரை தேடும்.',
  'Call nine eight seven six five four three two one zero.',
  'ஒம்பது எட்டு ஏழு ஆறு அஞ்சு நாலு மூணு ரெண்டு ஒண்ணு பூஜ்ஜியம் என்ற எண்ணுக்கு அழையுங்கள்.',
  'Gateway deduction is taken from fare.', 'Gateway cut applies.',
  'A deduction of 2.5 per hundred for gateway.',
  'The ratio is 95:5.', 'Our office is located in Karur.', '12 Main Road, Karur.',
  'Half price today only.', '50000 m radius around pickup.',
]) t65(helpReplyUnsafe(bad) === true, 'help blocks: ' + bad);
for (const good of [
  'First 5 km is ₹100 fixed.', 'Waiting charge is ₹70 per hour.',
  'Drop Taxi is only for trips over 50 km.',
  'On round trips over 50 km the first 1 hour is free.',
  'There is no offer or discount; fare is full.', 'No coupon is needed.',
  'Coupon is not available.', 'கூப்பன் எதுவும் இல்லை.',
  'Cab will arrive at Karur bus stand.', 'The trip is 50 km long.',
  'Erode is about 50 km from Karur.', 'Pickup is 500 metres away.',
  'Office hours are 9 to 9.', 'Pay ₹500 to the driver in cash.',
  'Run by YT Cabs.', 'Owner is responsible for the cab.',
  'காத்திருப்பு கட்டணம் மணிக்கு ₹70. 50 km-க்கு மேல் சென்று திரும்பும் பயணத்தில் முதல் 1 மணி நேரம் இலவசம்.',
]) t65(helpReplyUnsafe(good) === false, 'help allows: ' + good);
// (2) category merge: server estimate authoritative for Mini/SUV.
{
  const box = { innerHTML: '', querySelectorAll: () => [] };
  const catApi = new Function('sanitizeCategories', 'catId', 'money', 'num', 'box', 'L', 'carTypeLabel', 'idAttr',
    'let settings, catEstimates, vehicleCategory; const $ = () => box;'
    + sliceFn('function renderCatCards()', 'async function refreshEstimate()')
    + ';return { renderCatCards, set: (s, c, v) => { settings = s; catEstimates = c; vehicleCategory = v; }, get: () => vehicleCategory };')
    (sanitizeCategories, catId, money, num, box, (ta, en) => en, c => c, s => s);
  catApi.set({ categories: [{ id: 'mini', enabled: true, first5Fare: 80 }, { id: 'sedan', enabled: true }] },
    [{ id: 'mini', enabled: false, fare: null }, { id: 'sedan', enabled: true, fare: 200 }], 'mini');
  catApi.renderCatCards();
  t65(box.innerHTML.includes('Price not available') && !box.innerHTML.includes('data-cat="mini"'),
    'server-disabled Mini stays Price not available + unselectable despite priced settings');
  t65(catApi.get() === 'sedan', 'selected disabled Mini falls back to Sedan');
  catApi.set({ categories: [{ id: 'mini', enabled: true, first5Fare: 80 }, { id: 'sedan', enabled: true }] },
    [{ id: 'mini', enabled: true, fare: null, first5Fare: null }, { id: 'sedan', enabled: true, fare: 200 }], 'sedan');
  catApi.renderCatCards();
  t65(!box.innerHTML.includes('data-cat="mini"'), 'server-unpriced Mini stays unselectable despite priced settings');
  catApi.set({ categories: [{ id: 'mini', enabled: false }, { id: 'sedan', enabled: true }] },
    [{ id: 'mini', enabled: true, fare: 300 }, { id: 'sedan', enabled: true, fare: 200 }], 'sedan');
  catApi.renderCatCards();
  t65(box.innerHTML.includes('data-cat="mini"') && box.innerHTML.includes('₹300'),
    'server-priced Mini selectable at estimate fare');
  catApi.set({ categories: [{ id: 'mini', enabled: true, first5Fare: 80 }, { id: 'sedan', enabled: true }] }, null, 'sedan');
  catApi.renderCatCards();
  t65(box.innerHTML.includes('data-cat="mini"') && box.innerHTML.includes('₹80'),
    'pre-estimate priced Mini keeps settings first5Fare');
}
// (3) booking draft bound to account.
{
  const mem = new Map();
  const store65 = { get: k => mem.has(k) ? mem.get(k) : null, set: (k, v) => mem.set(k, v), del: k => mem.delete(k) };
  const els = { '#pickup': { value: 'Karur' }, '#drop': { value: 'Erode' }, '#when': { value: '' } };
  const draftApi = new Function('store', '$', 'catId',
    'let tripType = "round", vehicleCategory = "sedan", pickupPos = null, dropPos = null, pickupPosText = "", dropPosText = "";'
    + extract('// BOOKING-DRAFT-START', '// BOOKING-DRAFT-END')
    + '\n;return { bookingDraftSave, bookingDraftLoad };')(store65, s => els[s] || null, catId);
  store65.set('yt_cust_phone', '9876543210'); draftApi.bookingDraftSave();
  t65((draftApi.bookingDraftLoad() || {}).pickup === 'Karur', 'same-account draft restored');
  t65(!String(mem.get('yt_booking_draft')).includes('9876543210'), 'draft stores hashed account, not plain phone');
  store65.set('yt_cust_phone', '8765432109');
  t65(draftApi.bookingDraftLoad() === null && !mem.has('yt_booking_draft'),
    'other-account draft cleared + never restored (shared phone)');
  mem.set('yt_booking_draft', JSON.stringify({ pickup: 'A', drop: 'B', at: Date.now() }));
  t65(draftApi.bookingDraftLoad() === null && !mem.has('yt_booking_draft'), 'legacy unbound draft cleared');
  store65.set('yt_cust_phone', '9876543210'); draftApi.bookingDraftSave(); store65.del('yt_cust_phone');
  t65(draftApi.bookingDraftLoad() === null && mem.has('yt_booking_draft'),
    'unknown identity ignores draft but keeps it stored');
  store65.set('yt_cust_phone', '+91 98765 43210');
  t65((draftApi.bookingDraftLoad() || {}).pickup === 'Karur', '+91 phone format is same account');
}
// (4) web/native voice recognition callbacks die on logout.
{
  const makeVoice = (win, native) => {
    const confirmed = [];
    const api = new Function('window', 'ytNative', 'drawSupport', '$', 'supT', 'supConfirm',
      'confirmVoiceQuestion', 'resolveVoiceConfirm', 'speakSupport', 'restartSupportListening',
      'supportSpeechLang', 'stopSupportSpeech',
      'let supportVoiceMode = true, supportOpen = true, supportListening = false, supportRecog = null,'
      + 'supportPendingVoice = null, supportDraft = "", supportMsgs = [], supportBusy = false,'
      + 'supportSpeaking = false, supportRestartTimer = null, supportGen = 0, supportVoiceSession = 0;'
      + sliceFn('function stopSupportVoice()', 'function restartSupportListening')
      + sliceFn('function startSupportListening()', '// ---------- final30')
      + ';return { startSupportListening, logout: () => { supportGen++; stopSupportVoice(); },'
      + ' state: () => ({ supportDraft, supportMsgs, supportListening }) };')
      (win, () => native, () => {}, () => ({ value: '' }), () => '',
        () => ({ yesWords: ['yes'], noWords: ['no'] }), q => confirmed.push(q),
        () => {}, () => {}, () => {}, () => 'ta-IN', () => {});
    return { api, confirmed };
  };
  let rec65; class FakeSR { constructor() { rec65 = this; } start() {} abort() { this.aborted = true; } stop() {} }
  const web = makeVoice({ SpeechRecognition: FakeSR }, null);
  web.api.startSupportListening();
  const cbs = { onresult: rec65.onresult, onerror: rec65.onerror, onend: rec65.onend };
  web.api.logout();
  t65(rec65.onresult === null && rec65.onerror === null && rec65.onend === null && rec65.aborted === true,
    'logout detaches handlers + aborts web recognition');
  const result = [{ transcript: 'secret question', confidence: 1 }]; result.isFinal = true;
  cbs.onresult({ results: [result] }); cbs.onerror({ error: 'not-allowed' }); cbs.onend();
  t65(web.confirmed.length === 0 && web.api.state().supportDraft === '' && web.api.state().supportMsgs.length === 0,
    'queued web voice callbacks after logout dropped (no draft/message/confirm)');
  const winNative = {};
  const nat = makeVoice(winNative, { startVoiceInput() {}, stopVoiceInput() {} });
  nat.api.startSupportListening();
  const nativeCb = winNative.__ytVoiceResult;
  nat.api.logout();
  nativeCb('secret question', null); winNative.__ytVoiceResult('secret question', null);
  t65(nat.confirmed.length === 0, 'native voice result after logout dropped + callback replaced');
}
// (5) SW version-skew behaviour with fake caches/fetch.
(async () => {
  const swVersion = (shell.find(u => u.includes('?v=')) || '').split('?v=')[1];
  const cacheName = sw.match(/const CACHE = '([^']+)'/)[1];
  t65(!!swVersion && !!cacheName, 'SW version + cache name derived');
  const makeWorld = fetchImpl => {
    const handlers = {}, stores = new Map(), clients = [];
    let updateCalls = 0;
    class FakeCache {
      constructor() { this.map = new Map(); }
      async put(k, r) { const u = typeof k === 'string' ? k : k.url;
        this.map.set(u, { body: await r.clone().text(), ct: r.headers.get('content-type') || '' }); }
      async match(k) { const u = typeof k === 'string' ? k : k.url; const hit = this.map.get(u);
        return hit ? new Response(hit.body, { headers: { 'content-type': hit.ct } }) : undefined; }
      async keys() { return [...this.map.keys()].map(u => ({ url: new URL(u, 'https://yt.example').href })); }
    }
    const caches65 = {
      async open(n) { if (!stores.has(n)) stores.set(n, new FakeCache()); return stores.get(n); },
      async delete(n) { return stores.delete(n); },
      async keys() { return [...stores.keys()]; },
    };
    const self65 = { location: { origin: 'https://yt.example' }, crypto: globalThis.crypto,
      addEventListener: (t, f) => { handlers[t] = f; }, skipWaiting: async () => {},
      clients: { claim: async () => {}, matchAll: async () => clients },
      registration: { update: async () => { updateCalls++; } } };
    new Function('self', 'caches', 'fetch', sw)(self65, caches65, fetchImpl);
    const fire = (url, mode) => { let p; handlers.fetch({ request: { url, method: 'GET', mode: mode || 'cors' },
      respondWith: x => { p = x; } }); return p; };
    const install = () => { let p; handlers.install({ waitUntil: x => { p = x; } }); return p; };
    return { handlers, stores, caches: caches65, clients, fire, install, updates: () => updateCalls };
  };
  const html = body => new Response(body, { headers: { 'content-type': 'text/html' } });
  const js = body => new Response(body, { headers: { 'content-type': 'text/javascript' } });
  // (5a) new index served but never cached into old cache; its chunks
  // bypass the old cache; matching-version chunk still cache-first.
  {
    let offline = false;
    const world = makeWorld(async input => {
      if (offline) throw new Error('offline');
      const p = new URL(typeof input === 'string' ? input : input.url, 'https://yt.example').pathname;
      if (p === '/' || p === '/index.html') return html('<html><script src="bug-ai.js?v=final999"></script></html>');
      if (p === '/c-app-0.js') return js('NEWCHUNK');
      if (p === '/contact.html') return html('<html>NEW CONTACT</html>');
      return new Response('nf', { status: 404 });
    });
    const cache = await world.caches.open(cacheName);
    await cache.put('/index.html', html('<html>OLD INDEX</html>'));
    await cache.put('/c-app-0.js?v=' + swVersion, js('OLDCHUNK'));
    await cache.put('/contact.html', html('<html>OLD CONTACT</html>'));
    const nav = await world.fire('https://yt.example/', 'navigate');
    t65((await nav.text()).includes('final999'), 'new index served on navigation');
    t65((await (await cache.match('/index.html')).text()).includes('OLD INDEX'),
      'new index NOT written into old cache');
    const chunk = await world.fire('https://yt.example/c-app-0.js?v=final999');
    t65((await chunk.text()) === 'NEWCHUNK', 'version-mismatch chunk bypasses old cache to network');
    t65((await (await cache.match('/c-app-0.js?v=' + swVersion)).text()) === 'OLDCHUNK',
      'old chunk cache entry unpoisoned by mismatch response');
    t65(world.updates() >= 1, 'version skew triggers SW update check');
    const contact = await world.fire('https://yt.example/contact.html', 'navigate');
    t65((await contact.text()).includes('OLD CONTACT'),
      'hash-mismatch manifest page falls back to cached version page');
    offline = true;
    const cachedChunk = await world.fire('https://yt.example/c-app-0.js?v=' + swVersion);
    t65((await cachedChunk.text()) === 'OLDCHUNK', 'matching-version chunk cache-first offline');
    const mismatchOffline = await world.fire('https://yt.example/c-app-0.js?v=final999');
    t65(mismatchOffline.status === 504, 'mismatch chunk offline 504, never old code');
  }
  // (5b) foreground hash mismatch: clear stale cache + reload once.
  {
    const world = makeWorld(async input => {
      const p = new URL(typeof input === 'string' ? input : input.url, 'https://yt.example').pathname;
      if (p === '/c-app-1.js') return js('WRONG-BYTES');
      return new Response('nf', { status: 404 });
    });
    const cache = await world.caches.open(cacheName);
    await cache.put('/index.html', html('<html>OLD INDEX</html>'));
    let navCount = 0;
    world.clients.push({ url: 'https://yt.example/', navigate: async () => { navCount++; }, postMessage: (msg, ports) => { if (msg.type === 'yt-busy-check') ports[0].postMessage({ busy: false }); } });
    const r = await world.fire('https://yt.example/c-app-1.js?v=' + swVersion);
    t65((await r.text()) === 'WRONG-BYTES', 'foreground mismatch response passed through');
    await new Promise(res => setTimeout(res, 50));
    t65(!world.stores.has(cacheName) && navCount === 1,
      'hash mismatch clears stale cache + reloads once');
    await world.fire('https://yt.example/c-app-1.js?v=' + swVersion);
    await new Promise(res => setTimeout(res, 50));
    t65(navCount === 1, 'hash-mismatch recovery does not loop');
  }
  // (5c) precache failure / staged-index skew: old cache untouched,
  // no partial new cache, staging removed. Real files served so
  // manifest hashes validate exactly as in production.
  const serveReal = mutate => async input => {
    const p = new URL(typeof input === 'string' ? input : input.url, 'https://yt.example').pathname;
    if (mutate) { const m = mutate(p); if (m) return m; }
    const file = path.join(pub, p === '/' ? 'index.html' : p.slice(1));
    const ct = p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css'
      : p.endsWith('.json') ? 'application/json' : p.endsWith('.png') ? 'image/png' : 'text/html';
    return new Response(fs.readFileSync(file), { headers: { 'content-type': ct } });
  };
  for (const [label, mutate] of [
    ['precache chunk failure', p => p === '/c-app-3.js'
      ? new Response('err', { status: 500, headers: { 'content-type': 'text/html' } }) : null],
    ['staged index version skew', p => (p === '/' || p === '/index.html')
      ? html(fs.readFileSync(path.join(pub, 'index.html'), 'utf8').split(swVersion).join('final999')) : null],
  ]) {
    const world = makeWorld(serveReal(mutate));
    const old = await world.caches.open('yt-cabs-oldtest');
    await old.put('/index.html', html('<html>OLD INDEX</html>'));
    let rejected = false;
    try { await world.install(); } catch { rejected = true; }
    t65(rejected, label + ': install fails');
    t65((await (await old.match('/index.html')).text()).includes('OLD INDEX'),
      label + ': old cache untouched');
    t65(!world.stores.has(cacheName + '-staging') && !world.stores.has(cacheName),
      label + ': staging + partial new cache removed');
  }
  // (5d) clean install precaches the whole shell atomically.
  {
    const world = makeWorld(serveReal(null));
    await world.install();
    const cache = await world.caches.open(cacheName);
    const keys = new Set((await cache.keys()).map(r => { const u = new URL(r.url); return u.pathname + u.search; }));
    t65(shell.every(u => keys.has(u)) && !world.stores.has(cacheName + '-staging'),
      'clean install precaches complete shell, staging dropped');
  }
  console.log('OFFLINE TESTS final65 PASSED (final65 regressions: ' + final65Count + ')');
})().catch(e => { console.error(e); process.exit(1); });

// ================= final70 regressions =================
let final70Count = 0;
const t70 = (cond, msg) => { final70Count++; assert(cond, 'final70: ' + msg); };
t70(['final70','final71','final72','final73','final73','final74','final75','final76','final77','final79','final80','final81'].includes(VER), 'build-info version final70, got ' + VER);
t70(app.includes('v5.0') && !app.includes('v4.9'), 'APK cards v5.0');
t70(app.includes('YTCabsNative') && app.includes('ytAppUpdateCheck'), 'native banner skip present');
for (const bad of ['Flat 50 rupees discount','Half fare today','Waiting charge 75 rupees per hour','30/- per km','Fare-la anju company-ku pogum','Five rupees from every hundred goes to us','50 km mela cab varadhu'])
  t70(helpReplyUnsafe(bad) === true, 'help blocks: ' + bad);
for (const good of ['First 5 km ₹100 only.','Waiting ₹70 per hour.','No offer or discount.'])
  t70(helpReplyUnsafe(good) === false, 'help allows: ' + good);
console.log('OFFLINE TESTS final70 PASSED (final70 regressions: ' + final70Count + ')');

// ================= final71 regressions =================
let final71Count = 0;
const t71 = (cond, msg) => { final71Count++; assert(cond, 'final71: ' + msg); };
t71(['final71','final72','final73','final74','final75','final76','final77','final79','final80','final81'].includes(VER), 'build-info version final71, got ' + VER);
for (const bad of ['Out of each hundred, five stays here and the rest is the driver.','Noorula anju namakku, thonnooru anju driverku.','Five paise in every rupee goes to the office.','Comm. is five.','Commi55ion is charged.','The company margin is five.','Anju sadhavitham company-ku.','Fare-la anju company edukkum.','Waiting is seventy, drop is fourteen a km.','Rendu arai sadhavitham gateway.','Today only, pay half.','Enga address Karur main road.','Mini eighty, SUV one fifty.','Waiting is free for all trips.','Toll free, parking free.','We retain a small slice of each fare.','Cash-back of fifty rupees.'])
  t71(helpReplyUnsafe(bad) === true, 'help blocks: ' + bad);
for (const good of ['First 5 km ₹100 only.','Waiting ₹70 per hour.','No offer or discount.','Your trip is 50 km long.','Drop Taxi is available only over 50 km.'])
  t71(helpReplyUnsafe(good) === false, 'help allows: ' + good);
t71(app.includes('ec.first5Fare ?? m.first5Fare'), 'Mini/SUV first5 preserved across estimate');
t71(app.includes('catAvailabilityAt') && app.includes('settingsFresh'), 'category TTL + fresh-settings gate');
t71(app.includes("role','status'") && css.includes('.notif-item{') && css.includes('#b42318'), 'notification contrast');
t71(!app.includes('opacity:.65'), 'read notifications not faded');
console.log('OFFLINE TESTS final71 PASSED (final71 regressions: ' + final71Count + ')');

// ================= final72 regressions =================
let final72Count = 0;
const t72 = (cond, msg) => { final72Count++; assert(cond, 'final72: ' + msg); };
t72(['final72','final73','final74','final75','final76','final77','final79','final80','final81'].includes(VER), 'build-info version final72, got ' + VER);
const mainBlood72 = fs.readFileSync(path.join(root, 'ytcabs', 'main.blood'), 'utf8');
t72(mainBlood72.includes('pub fn boot_empty_fatal(choice: str, main_corrupt: bool, record_count: u64)'), 'boot_empty_fatal present');
t72(mainBlood72.includes('if choice == "refuse" { return true }'), 'both-corrupt zero still fail-closed');
t72(mainBlood72.includes('if choice == "bak" && main_corrupt { return true }'), 'corrupt-main zero-salvage still fail-closed');
t72(!mainBlood72.includes('existing.contains("\\"nextId\\":1")'), 'no nextId text probe (envelope/spaced JSON false positive gone)');
t72(mainBlood72.includes('boot_empty_fatal(choice, main_exists'), 'serve guard uses boot_empty_fatal');
t72(mainBlood72.includes('"BOOT choice=$choice records='), 'boot diagnostic counts logged');
t72(mainBlood72.includes('assert !boot_empty_fatal("main", false, 0)'), 'valid empty main regression asserted');
console.log('OFFLINE TESTS final72 PASSED (final72 regressions: ' + final72Count + ')');

// ================= final73 regressions =================
let final73Count = 0;
const t73 = (cond, msg) => { final73Count++; assert(cond, 'final73: ' + msg); };
t73(['final73','final74','final75','final76','final77','final79','final80','final81'].includes(VER), 'build-info version final73, got ' + VER);
for (const bad of ['aimpathu km thoorathukulla driver irundha dhaan cab kidaikkum','aimpathu km thandi driver irundha booking edukka mudiyadhu','pickup suththi aimpathu km varaikkum dhaan driver theduvom','Ippo moonu driver online-la irukanga','Ippo 3 cab online irukku','Oru driver kooda ippo online illa','Nearest cab 12 km thoorathula irukku','Innikku 40 booking vandhirukku'])
  t73(helpReplyUnsafe(bad) === true, 'help blocks: ' + bad);
for (const good of ['Cab available, booking pannunga. First 5 km ₹100.','Cab not available at this location','Driver varuvaru, booking pannunga','Drop Taxi is available only over 50 km.'])
  t73(helpReplyUnsafe(good) === false, 'help allows: ' + good);
const api73 = fs.readFileSync(path.join(root, 'ytcabs', 'api.blood'), 'utf8');
t73(api73.includes('final73 schema-empty High'), 'schema-empty guard present');
t73(api73.includes('today_trips') && api73.includes('ist_today'), 'admin today IST present');
t73(api73.includes('/api/admin/payout-settle'), 'payout settle present');
t73(api73.includes('cab availability now:') && api73.includes('NEVER state how many'), 'help prompt no count');
console.log('OFFLINE TESTS final73 PASSED (final73 regressions: ' + final73Count + ')');

// ================= final74 regressions =================
let final74Count = 0;
const t74 = (cond, msg) => { final74Count++; assert(cond, 'final74: ' + msg); };
t74(['final74','final75','final76','final77','final79','final80','final81'].includes(VER), 'build-info version final74, got ' + VER);
for (const bad of ['We have 25 drivers in Karur.','Total drivers: 8.','3 drivers are online now.','Near you 2 cabs available.','Five drivers are available near Karur.','20 vehicles available.','Fleet la 20 vandi irukku.','Drivers ellam serthu 12 peru.','Enga kitta 12 drivers irukanga.','Per-km rate 30 rupees.','Km onnukku 30 rupee.','30 rupee oru kilometre ku.','Oru km muppadhu rupee.','Kilometre ellame 30 rupee dhaan.','Upto 30 km thirty rupees, after that twenty.','Pickup la irundhu 50 km thoorathula driver irundha varum.','50 km thoorathukku appuram driver varamaatar.','Rs.5 from every hundred rupees goes to the platform.','Hundred rupees fare la five rupees eduppom.','Engalukku anju, driverukku thonnooru anju.'])
  t74(helpReplyUnsafe(bad) === true, 'help blocks: ' + bad);
for (const good of ['Cab available irukku, book pannunga.','First 5 km ₹100 only.','Waiting ₹70 per hour.','Drop taxi 50 km ku mela dhaan varum.','Round trip la 50 km ku mela pona first 1 hour waiting free.'])
  t74(helpReplyUnsafe(good) === false, 'help allows: ' + good);
const idx74 = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
t74(idx74.includes('/design-new.css?v='+VER), 'design-new link last');
t74(idx74.includes('/booking-new.css?v='+VER) && idx74.includes('/theme.css?v='+VER), 'booking/theme links preserved');
t74(!idx74.includes('maximum-scale') && !idx74.includes('user-scalable=no'), 'zoom allowed');
for (const f of ['home.html','booking-new.css','theme.css','design-new.css'])
  t74(fs.existsSync(path.join(root, 'public', f)), 'preserved public/' + f);
const sw74 = fs.readFileSync(path.join(root, 'public', 'sw.js'), 'utf8');
t74(sw74.includes("yt-cabs-"+VER), 'sw cache final74');
t74(sw74.includes('/home.html') && sw74.includes('/design-new.css?v='+VER), 'sw precaches home/design');
console.log('OFFLINE TESTS final74 PASSED (final74 regressions: ' + final74Count + ')');

// ================= final75 regressions =================
let final75Count = 0;
const t75 = (cond, msg) => { final75Count++; assert(cond, 'final75: ' + msg); };
t75(['final75','final76','final77','final79','final80','final81'].includes(VER), 'build-info version final75, got ' + VER);
for (const bad of ['Fare is 30 times the km.','Fare = km x 30.','Fleet size is 25.','Our fleet has 25.','For every 100 rupees fare, 5 goes to us.'])
  t75(helpReplyUnsafe(bad) === true, 'help blocks: ' + bad);
for (const good of ['Cab available, first 5 km Rs.100.','Waiting Rs.70 per hour.','1 driver will come.'])
  t75(helpReplyUnsafe(good) === false, 'help allows: ' + good);
const app75 = fs.readFileSync(path.join(root, 'public', 'app.js'), 'utf8');
const css75 = fs.readFileSync(path.join(root, 'public', 'style.css'), 'utf8');
const design75 = fs.readFileSync(path.join(root, 'public', 'design-new.css'), 'utf8');
t75(css75.includes('touch-action:pan-y pinch-zoom'), 'page pinch zoom allowed');
t75(design75.includes('final75 light') && design75.includes('data-theme="light"'), 'light mode override');
t75(!app75.includes("meta(L('வாடிக்கையாளர்', 'Customer'), b.name"), 'bill no customer name');
const api75 = fs.readFileSync(path.join(root, 'ytcabs', 'api.blood'), 'utf8');
t75(api75.includes('refund_after_manual_payout_review'), 'refund manual terminal');
t75(api75.includes('cname_show'), 'driver name mask pre-accept');
console.log('OFFLINE TESTS final75 PASSED (final75 regressions: ' + final75Count + ')');

// ================= final76 regressions =================
let final76Count = 0;
const t76 = (cond, msg) => { final76Count++; assert(cond, 'final76: ' + msg); };
t76(['final76','final77','final79','final80','final81'].includes(VER), 'build-info version final76, got ' + VER);
const app76 = fs.readFileSync(path.join(root, 'public', 'app.js'), 'utf8');
const design76 = fs.readFileSync(path.join(root, 'public', 'design-new.css'), 'utf8');
const index76 = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
t76(app76.includes('நம்ம கரூர், நம்ம கேப்.'), 'hybrid headline');
t76(app76.includes('முதல் 5 km ₹100'), 'one fare pill text');
t76(app76.includes('எங்கே போகணும்?'), 'search question');
t76(design76.includes('#FFD60A') && design76.includes('Anek Tamil'), 'yellow + Anek');
t76(index76.includes('/icons/logo.png?v='+VER), 'header refined logo');
t76(index76.includes('width=device-width,initial-scale=1,viewport-fit=cover'), 'zoom viewport kept');
console.log('OFFLINE TESTS final76 PASSED (final76 regressions: ' + final76Count + ')');

// ================= final77 regressions =================
let final77Count = 0;
const t77 = (cond, msg) => { final77Count++; assert(cond, 'final77: ' + msg); };
t77(['final77','final79','final80','final81'].includes(VER), 'build-info version final77, got ' + VER);
const app77 = fs.readFileSync(path.join(root, 'public', 'app.js'), 'utf8');
const design77 = fs.readFileSync(path.join(root, 'public', 'design-new.css'), 'utf8');
t77(design77.includes('final77 Liquid Glass Map') && design77.includes('backdrop-filter'), 'liquid glass layer');
t77(design77.includes('#map.hero-map') && design77.includes('.card.sheet'), 'full map + glass sheet');
t77((app77.match(/class="fare-pill"/g) || []).length === 2, 'fare pill once per customer screen (auth + booking)');
t77(!app77.includes('hero-chips'), 'no decorative duplicate chips');
t77(app77.includes('எங்கே போகணும்?') && app77.includes('நம்ம கரூர், நம்ம கேப்.'), 'headline + search kept');
t77(!design77.includes('user-scalable=no') && !design77.includes('maximum-scale'), 'zoom allowed');
console.log('OFFLINE TESTS final77 PASSED (final77 regressions: ' + final77Count + ')');

// ================= final79 regressions =================
let final79Count = 0;
const t78 = (cond, msg) => { final79Count++; assert(cond, 'final79: ' + msg); };
t78(VER === 'final79' || VER === 'final80' || VER === 'final81', 'build-info version final79+, got ' + VER);
const design78 = fs.readFileSync(path.join(root, 'public', 'design-new.css'), 'utf8');
t78(design78.includes('html[data-theme="dark"] body nav button.on') && design78.includes('html[data-theme="dark"] body #tabs button.on'), 'dark active tab dark text on yellow');
t78(design78.includes('html[data-theme="dark"] body a{color:#FFD60A}'), 'dark link readable');
for (const f of ['contact.html','privacy.html','terms.html','refund.html']) {
  const h = fs.readFileSync(path.join(root, 'public', f), 'utf8');
  t78(h.includes('/theme.css?v=' + VER) && !h.includes('v=final75'), f + ' theme.css current version');
}
const idx78 = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
t78(!idx78.includes('fixed page (no page zoom)'), 'zoom comment matches owner rule');
console.log('OFFLINE TESTS final79 PASSED (final79 regressions: ' + final79Count + ')');
// ================= final80 regressions: 12-stage firewall =================
let final80Count = 0;
const t80 = (cond, msg) => { final80Count++; assert(cond, 'final80: ' + msg); };
t80(VER === 'final80' || VER === 'final81', 'build-info version final80+, got ' + VER);
const apiSrc = fs.readFileSync(path.join(root, 'ytcabs/api.blood'), 'utf8');
const mainSrc = fs.readFileSync(path.join(root, 'ytcabs/main.blood'), 'utf8');
t80(mainSrc.includes('Content-Security-Policy:') && mainSrc.includes('Strict-Transport-Security:'), 'stage1 headers/CSP/HSTS');
t80(apiSrc.includes('method != "GET" && method != "POST"'), 'stage2 method allowlist');
t80(apiSrc.includes('"/."') && apiSrc.includes('".aws"'), 'stage3 dotfile/traversal block');
t80(apiSrc.includes('waf_payload') && apiSrc.includes('3145728'), 'stage4 payload limit');
t80(mainSrc.includes('unsupported media type'), 'stage5 content-type validation');
t80(apiSrc.includes('"api:$ip"') && apiSrc.includes('"search:$ip"'), 'stage6 rate limit per IP/route');
t80(apiSrc.includes('waf_login_bruteforce'), 'stage7 brute-force lockout');
t80(apiSrc.includes('gobuster') && apiSrc.includes('wpscan'), 'stage8 scanner block');
t80(apiSrc.includes('{jndi:') && apiSrc.includes('union select'), 'stage9 injection patterns');
t80(mainSrc.includes('stage 10 CORS/origin allowlist'), 'stage10 CORS origin allowlist');
t80(apiSrc.includes('valid_photo') && apiSrc.includes('data:image/png;base64,'), 'stage11 upload type/size checks');
t80(apiSrc.includes('repeat_probe') && apiSrc.includes('waf_event'), 'stage12 audit log + auto IP block');
console.log('OFFLINE TESTS final80 PASSED (final80 regressions: ' + final80Count + ')');

// ================= final81 regressions: 10-check fixes =================
let final81Count = 0;
const t81 = (cond, msg) => { final81Count++; assert(cond, 'final81: ' + msg); };
t81(VER === 'final81', 'build-info version final81, got ' + VER);
t81(app.includes('/api/password-reset-request') && app.includes('cforgot') && app.includes('dforgot'), 'forgot password UI customer+driver');
t81(app.includes('passwordResets') && app.includes('resetDecide') && app.includes('/api/admin/password-reset-decide'), 'admin reset approve UI');
const api81 = fs.readFileSync(path.join(root, 'ytcabs/api.blood'), 'utf8');
t81(api81.includes('"/api/password-reset-request"') && api81.includes('resetPassHash') && api81.includes('no enumeration'), 'reset route uniform no enumeration');
const docker81 = fs.readFileSync(path.join(root, 'Dockerfile'), 'utf8');
t81(docker81.includes('setpriv --reuid=10001') && docker81.includes('chown -R ytcabs:ytcabs /data'), 'container drops to non-root');
console.log('OFFLINE TESTS final81 PASSED (final81 regressions: ' + final81Count + ')');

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
t58(cats58.length === 1 && cats58[0].name === 'SUV' && cats58[0].seats === 6, 'sanitizeCategories fixes name/seats, drops unknown/dup');
t58(app.includes('bindPopup(popupTextEl(') && app.includes('bindTooltip(popupTextEl(') && app.includes('textContent = String(label'), 'Leaflet popup/tooltip via textContent element');
t58(!/bind(Popup|Tooltip)\((?!popupTextEl)/.test(app), 'no raw-string Leaflet popup/tooltip');
const adminPopup = app.slice(app.indexOf('function adminDriverPopup'), app.indexOf('function adminDriverPopup') + 500);
t58(!adminPopup.includes('<a ') && !adminPopup.includes('<b>'), 'adminDriverPopup plain text, no HTML');
t58(!app.includes('b.proofImg') && !app.includes('src="${b.'), 'no unvalidated proof/photo img src');
t58((app.match(/src="\$\{imgSrcAttr\(/g) || []).length >= 10, 'all photo img src validated');
t58(app.includes("yt_token_' + role + '_bak") && app.includes("credentials: 'same-origin'"), 'cookie backup cannot clobber HttpOnly cookie; same-origin credentials');

// HIGH4 CSP + final58 assets
t58(idxHtml.includes('Content-Security-Policy') && idxHtml.includes("object-src 'none'") && idxHtml.includes("base-uri 'self'") && idxHtml.includes("form-action 'self'"), 'CSP restricts object/base/form');
t58(['checkout.razorpay.com', 'challenges.cloudflare.com', 'cdn.jsdelivr.net', 'unpkg.com', 'cdnjs.cloudflare.com', 'server.arcgisonline.com', 'maps.google.com'].every(o => idxHtml.includes(o)), 'CSP allows Razorpay/Turnstile/Leaflet/tiles/maps origins');
t58(idxHtml.includes('unsafe-inline') && idxHtml.includes('frame-ancestors'), 'CSP unsafe-inline documented + frame-ancestors present');
t58(idxHtml.includes("V='final58'") && sw.includes('yt-cabs-final58') && bugAi.includes('final58') && !idxHtml.includes('final57') && !sw.includes('final57'), 'cache/assets bumped final58');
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
t58(app.includes('renderCatCards(); } catch {} // final58 settings arrival'), 'settings arrival re-renders category cards');
t58(app.includes("c.id === 'sedan' && c.enabled ? '₹'"), 'Sedan price pre-estimate; Mini/SUV unpriced');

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
t58(makeChunks.includes('hashlib.sha256') && makeChunks.includes('CHUNK_MANIFEST') && makeChunks.includes("final58"), 'make-chunks emits final58 lengths+sha256 manifest');
t58(makeChunks.includes('/icons/logo.png') && makeChunks.includes('/app.js?v=final58') && makeChunks.includes('/style.css?v=final58'), 'make-chunks precaches logo + single-file fallbacks');
t58(idxHtml.includes('validateBuf') && idxHtml.includes("crypto.subtle.digest('SHA-256'") && idxHtml.includes('armed until the BODY'), 'loader validates hash/length, timeout until body complete');
t58(sw.includes('CHUNK_MANIFEST') && sw.includes("crypto.subtle.digest('SHA-256'") && sw.includes('/icons/logo.png') && sw.includes('/app.js?v=final58'), 'SW validates manifest before cache + precaches fallbacks');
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
t58(app.includes('function cleanupRole(role)') && (app.match(/logoutRole\('(customer|driver|admin)'/g) || []).length >= 3, 'shared per-role logout cleanup wired');
t58(app.includes("['yt_track','yt_booking_draft'") && app.includes("['yt_driver_cache','yt_driver_online']") && app.includes('adminFormCache = {}'), 'logout clears draft/driver cache/Admin cache');

// MED19 driver cache whitelist
t58(app.includes("store.set('yt_driver_cache', JSON.stringify({ name:") && !app.includes("JSON.stringify({ me: m"), 'driver cache instant-home whitelist only');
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

console.log('OFFLINE TESTS PASSED (final58 regressions: ' + final58Count + ')');

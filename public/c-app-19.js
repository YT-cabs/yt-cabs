    adminAction(add, () => api('/api/admin/add-driver', { body }, 'admin'),
      L('✅ ஓட்டுநர் சேர்க்கப்பட்டார் — ஆவணங்கள் சரிபார்த்து ஒப்புதல் கொடுங்கள்', '✅ Driver added — check documents, then approve'),
      ['#adName', '#adPhone', '#adPass', '#adVeh', '#adModel',
       ...['licence','rc','permit','insurance','pollution'].flatMap(k => ['#adNewDoc_' + k, '#adNewExp_' + k])]);
  };
  const lo = $('#alogout'); if (lo) lo.onclick = () => logoutRole('admin', renderAdmin); // final59
}


// ---------- festival greetings (auto, IST date; banner only, never blocks booking) ----------
// Fixed dates repeat yearly. Movable festivals (Ramzan/Bakrid/Deepavali/…)
// use the Tamil Nadu dates table below — refresh it each year (moon-sighting
// can shift Eid by a day). Greeting only: no fare/offer/commission change.
const FESTIVAL_FIXED = [ // [month, dayFrom, dayTo, emoji, taTitle, enTitle, taText, enText]
  [1, 1, 1, '🎆', 'புத்தாண்டு வாழ்த்துகள்!', 'Happy New Year!', 'புது வருடம் உங்கள் வாழ்வில் மகிழ்ச்சியும் வெற்றியும் தரட்டும் — YT Cabs', 'Wishing you happiness and success this New Year — YT Cabs'],
  [1, 14, 17, '🌾', 'பொங்கல் வாழ்த்துகள்!', 'Happy Pongal!', 'இனிய பொங்கல் நல்வாழ்த்துகள்! உங்கள் இல்லம் செழிப்பால் நிறையட்டும் — YT Cabs', 'Warm Pongal wishes! May your home be filled with prosperity — YT Cabs'],
  [1, 26, 26, '🇮🇳', 'குடியரசு தின வாழ்த்துகள்!', 'Happy Republic Day!', 'இனிய குடியரசு தின நல்வாழ்த்துகள் — YT Cabs', 'Happy Republic Day wishes — YT Cabs'],
  [2, 14, 14, '💛', 'காதலர் தின வாழ்த்துகள்!', "Happy Lovers' Day!", 'அன்பானவர்களோடு இனிய பயணம் அமைய வாழ்த்துகள் — YT Cabs', 'Wishing you a lovely journey with your loved one — YT Cabs'],
  [3, 8, 8, '🌸', 'மகளிர் தின வாழ்த்துகள்!', "Happy Women's Day!", 'அனைத்து மகளிருக்கும் இனிய மகளிர் தின வாழ்த்துகள் — YT Cabs', "Happy Women's Day to all women — YT Cabs"],
  [4, 14, 14, '🌼', 'தமிழ்ப் புத்தாண்டு வாழ்த்துகள்!', 'Happy Tamil New Year!', 'இனிய தமிழ்ப் புத்தாண்டு நல்வாழ்த்துகள் — YT Cabs', 'Happy Tamil New Year wishes — YT Cabs'],
  [5, 1, 1, '🛠', 'உழைப்பாளர் தின வாழ்த்துகள்!', 'Happy Labour Day!', 'உழைக்கும் அனைவருக்கும் இனிய உழைப்பாளர் தின வாழ்த்துகள் — YT Cabs', 'Happy Labour Day to everyone who works hard — YT Cabs'],
  [8, 15, 15, '🇮🇳', 'சுதந்திர தின வாழ்த்துகள்!', 'Happy Independence Day!', 'இனிய சுதந்திர தின நல்வாழ்த்துகள் — YT Cabs', 'Happy Independence Day wishes — YT Cabs'],
  [9, 5, 5, '📚', 'ஆசிரியர் தின வாழ்த்துகள்!', "Happy Teachers' Day!", 'அனைத்து ஆசிரியர்களுக்கும் இனிய ஆசிரியர் தின வாழ்த்துகள் — YT Cabs', "Happy Teachers' Day to all teachers — YT Cabs"],
  [10, 2, 2, '🕊', 'காந்தி ஜெயந்தி வாழ்த்துகள்!', 'Gandhi Jayanti wishes!', 'இனிய காந்தி ஜெயந்தி நல்வாழ்த்துகள் — YT Cabs', 'Gandhi Jayanti wishes — YT Cabs'],
  [11, 14, 14, '🧒', 'குழந்தைகள் தின வாழ்த்துகள்!', "Happy Children's Day!", 'அனைத்துக் குழந்தைகளுக்கும் இனிய குழந்தைகள் தின வாழ்த்துகள் — YT Cabs', "Happy Children's Day to all children — YT Cabs"],
  [12, 24, 25, '🎄', 'கிறிஸ்துமஸ் வாழ்த்துகள்!', 'Merry Christmas!', 'இனிய கிறிஸ்துமஸ் நல்வாழ்த்துகள்! உங்கள் பயணம் இனிதாக அமையட்டும் — YT Cabs', 'Merry Christmas! Wishing you a joyful journey — YT Cabs'],
  [12, 31, 31, '🎆', 'புத்தாண்டு வாழ்த்துகள்!', 'Happy New Year!', 'வரும் புது வருடம் மகிழ்ச்சியும் வெற்றியும் தரட்டும் — YT Cabs', 'Wishing you happiness and success in the New Year — YT Cabs'],
];
// Movable festivals, Tamil Nadu dates (refresh yearly): [date, emoji, ta, en, taText, enText]
const FESTIVAL_MOVABLE = [
  ['2026-03-21', '🌙', 'ரம்ஜான் வாழ்த்துகள்!', 'Eid Mubarak!', 'இனிய ரம்ஜான் (ஈத்) நல்வாழ்த்துகள் — YT Cabs', 'Eid Mubarak! Warm Ramzan wishes — YT Cabs'],
  ['2027-03-10', '🌙', 'ரம்ஜான் வாழ்த்துகள்!', 'Eid Mubarak!', 'இனிய ரம்ஜான் (ஈத்) நல்வாழ்த்துகள் — YT Cabs', 'Eid Mubarak! Warm Ramzan wishes — YT Cabs'],
  ['2028-02-26', '🌙', 'ரம்ஜான் வாழ்த்துகள்!', 'Eid Mubarak!', 'இனிய ரம்ஜான் (ஈத்) நல்வாழ்த்துகள் — YT Cabs', 'Eid Mubarak! Warm Ramzan wishes — YT Cabs'],
  ['2026-05-28', '🌙', 'பக்ரீத் வாழ்த்துகள்!', 'Bakrid Mubarak!', 'இனிய பக்ரீத் நல்வாழ்த்துகள் — YT Cabs', 'Bakrid Mubarak wishes — YT Cabs'],
  ['2027-05-17', '🌙', 'பக்ரீத் வாழ்த்துகள்!', 'Bakrid Mubarak!', 'இனிய பக்ரீத் நல்வாழ்த்துகள் — YT Cabs', 'Bakrid Mubarak wishes — YT Cabs'],
  ['2028-05-05', '🌙', 'பக்ரீத் வாழ்த்துகள்!', 'Bakrid Mubarak!', 'இனிய பக்ரீத் நல்வாழ்த்துகள் — YT Cabs', 'Bakrid Mubarak wishes — YT Cabs'],
  ['2026-04-03', '✝️', 'புனித வெள்ளி', 'Good Friday', 'புனித வெள்ளி நினைவுகூரல் — YT Cabs', 'Good Friday blessings — YT Cabs'],
  ['2027-03-26', '✝️', 'புனித வெள்ளி', 'Good Friday', 'புனித வெள்ளி நினைவுகூரல் — YT Cabs', 'Good Friday blessings — YT Cabs'],
  ['2026-09-14', '🐘', 'விநாயகர் சதுர்த்தி வாழ்த்துகள்!', 'Happy Vinayagar Chaturthi!', 'இனிய விநாயகர் சதுர்த்தி நல்வாழ்த்துகள் — YT Cabs', 'Happy Vinayagar Chaturthi wishes — YT Cabs'],
  ['2027-09-04', '🐘', 'விநாயகர் சதுர்த்தி வாழ்த்துகள்!', 'Happy Vinayagar Chaturthi!', 'இனிய விநாயகர் சதுர்த்தி நல்வாழ்த்துகள் — YT Cabs', 'Happy Vinayagar Chaturthi wishes — YT Cabs'],
  ['2026-10-19', '🪔', 'ஆயுத பூஜை வாழ்த்துகள்!', 'Happy Ayudha Pooja!', 'இனிய ஆயுத பூஜை நல்வாழ்த்துகள் — YT Cabs', 'Happy Ayudha Pooja wishes — YT Cabs'],
  ['2027-10-08', '🪔', 'ஆயுத பூஜை வாழ்த்துகள்!', 'Happy Ayudha Pooja!', 'இனிய ஆயுத பூஜை நல்வாழ்த்துகள் — YT Cabs', 'Happy Ayudha Pooja wishes — YT Cabs'],
  ['2026-10-20', '🏹', 'விஜயதசமி வாழ்த்துகள்!', 'Happy Vijayadashami!', 'இனிய விஜயதசமி நல்வாழ்த்துகள் — YT Cabs', 'Happy Vijayadashami wishes — YT Cabs'],
  ['2027-10-09', '🏹', 'விஜயதசமி வாழ்த்துகள்!', 'Happy Vijayadashami!', 'இனிய விஜயதசமி நல்வாழ்த்துகள் — YT Cabs', 'Happy Vijayadashami wishes — YT Cabs'],
  ['2026-11-08', '🪔', 'தீபாவளி வாழ்த்துகள்!', 'Happy Deepavali!', 'இனிய தீபாவளி நல்வாழ்த்துகள்! உங்கள் வாழ்வில் ஒளி பெருகட்டும் — YT Cabs', 'Happy Deepavali! May your life be filled with light — YT Cabs'],
  ['2027-10-28', '🪔', 'தீபாவளி வாழ்த்துகள்!', 'Happy Deepavali!', 'இனிய தீபாவளி நல்வாழ்த்துகள்! உங்கள் வாழ்வில் ஒளி பெருகட்டும் — YT Cabs', 'Happy Deepavali! May your life be filled with light — YT Cabs'],
  ['2028-10-17', '🪔', 'தீபாவளி வாழ்த்துகள்!', 'Happy Deepavali!', 'இனிய தீபாவளி நல்வாழ்த்துகள்! உங்கள் வாழ்வில் ஒளி பெருகட்டும் — YT Cabs', 'Happy Deepavali! May your life be filled with light — YT Cabs'],
];
const nthSunday = (year, month, n) => { // month 1-12; returns day-of-month
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  return 1 + ((7 - firstDow) % 7) + (n - 1) * 7;
};
function festivalFor(istKey) { // 'YYYY-MM-DD' in Asia/Kolkata -> greeting or null
  const [y, m, d] = String(istKey || '').split('-').map(Number);
  if (!y || !m || !d) return null;
  const mv = FESTIVAL_MOVABLE.find(f => f[0] === istKey);
  if (mv) return { key: istKey + mv[3], emoji: mv[1], ta: mv[2], en: mv[3], taText: mv[4], enText: mv[5] };
  if (m === 5 && d === nthSunday(y, 5, 2)) // Mother's Day: 2nd Sunday of May
    return { key: istKey + 'mothers', emoji: '💐', ta: 'அன்னையர் தின வாழ்த்துகள்!', en: "Happy Mother's Day!", taText: 'அனைத்து அம்மாக்களுக்கும் இனிய அன்னையர் தின வாழ்த்துகள் — YT Cabs', enText: "Happy Mother's Day to all mothers — YT Cabs" };
  if (m === 6 && d === nthSunday(y, 6, 3)) // Father's Day: 3rd Sunday of June
    return { key: istKey + 'fathers', emoji: '👨', ta: 'தந்தையர் தின வாழ்த்துகள்!', en: "Happy Father's Day!", taText: 'அனைத்து அப்பாக்களுக்கும் இனிய தந்தையர் தின வாழ்த்துகள் — YT Cabs', enText: "Happy Father's Day to all fathers — YT Cabs" };
  const fx = FESTIVAL_FIXED.find(f => f[0] === m && d >= f[1] && d <= f[2]);
  if (fx) return { key: y + '-' + fx[0] + '-' + fx[1] + fx[5], emoji: fx[3], ta: fx[4], en: fx[5], taText: fx[6], enText: fx[7] };
  return null;
}
const istTodayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
function drawFestivalGreeting() {
  const box = $('#festivalGreeting'); if (!box) return;
  const fest = festivalFor(istTodayKey());
  let dismissed = '';
  try { dismissed = localStorage.getItem('yt_fest_dismissed') || ''; } catch {}
  if (!fest || dismissed === fest.key) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  box.innerHTML = `<div class="festival-greeting" role="status"><div class="festival-ico" aria-hidden="true">${esc(fest.emoji)}</div>
    <div class="grow"><b>${esc(L(fest.ta, fest.en))}</b><p>${esc(L(fest.taText, fest.enText))}</p></div>
    <button type="button" class="festival-close" id="festivalClose" aria-label="${L('மூடு', 'Close')}">✕</button></div>`;
  const close = $('#festivalClose');
  if (close) close.onclick = () => { try { localStorage.setItem('yt_fest_dismissed', fest.key); } catch {} box.hidden = true; box.innerHTML = ''; };
}


// ---------- offline fallback (final5) ----------
// Honest limits: the 9 AI providers + booking + live tracking all need
// internet. Offline we only (1) open the cached UI, (2) answer from saved
// help answers + fixed rules below, (3) keep a booking DRAFT on this phone.
// A draft is NOT a booking and is never auto-sent: the customer taps Book
// again when online (no idempotency key on /api/book, so auto-retry could
// double-book; fare/offer/cab availability also change while offline).
const istToday = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
// final59 public-settings whitelist on receipt: ONLY these fields may
// enter `settings`; private fields (SOS/WhatsApp phone, commission,
// rates, UPI, offer) are deleted even if a server ever sends them.
// SOS phone comes only from the authenticated /api/sos-contact.
function applyPublicSettings(src) {
  const nested = (src && typeof src === 'object' && src.settings && typeof src.settings === 'object') ? src.settings : null;
  const s = { ...(nested || src || {}) };
  // turnstileSiteKey / customerOnlinePay may arrive TOP-LEVEL beside a
  // nested settings object: merge them in (top-level wins when present).
  if (src && typeof src === 'object') {
    if (src.turnstileSiteKey != null) s.turnstileSiteKey = src.turnstileSiteKey;
    if (src.customerOnlinePay != null) s.customerOnlinePay = src.customerOnlinePay;
    if (src.customerOnlinePayEnabled != null && src.customerOnlinePay == null) s.customerOnlinePay = src.customerOnlinePayEnabled;
  }
  if (s.customerOnlinePay == null && s.customerOnlinePayEnabled != null) s.customerOnlinePay = s.customerOnlinePayEnabled;
  const num = (v, dflt) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : dflt; };
  settings = {
    turnstileSiteKey: /^[A-Za-z0-9_-]{8,128}$/.test(String(s.turnstileSiteKey || '')) ? String(s.turnstileSiteKey) : '',
    first5Fare: 100, // final62 owner-locked Sedan first 5 km Rs.100
    waitingPerHour: 70, // final59 L3 owner invariant: waiting is ₹70/hour, never server-overridden
    dropMinKm: num(s.dropMinKm, 50),
    emptyFreeKm: num(s.emptyFreeKm, 2),
    customerOnlinePay: s.customerOnlinePay === true,
    odometerEnabled: s.odometerEnabled === true,
    categories: sanitizeCategories(s.categories),
  };
  // final59 L3 Sedan fallback: Sedan is always present + enabled
  // (Mini/SUV stay "Price not available" until Admin prices them).
  { const sd = settings.categories.find(c => c.id === 'sedan');
    sd.enabled = true; sd.first5Fare = 100; } // final62 Sedan always present/enabled/locked
  if (!(settings.categories || []).some(c => c.id === vehicleCategory && c.enabled)) vehicleCategory = 'sedan';
  return settings;
}
const SETTINGS_CACHE_TTL = 12 * 3600 * 1000; // stale settings never resurrect old category prices
function safeSettingsCacheSave(savedAt) { // whitelisted fields ONLY
  try { store.set('yt_settings_cache', JSON.stringify({ ...settings, categories: sanitizeCategories(settings.categories), savedAt: Number(savedAt) || Date.now() })); } catch {}
}
function safeSettingsCacheLoad() {
  try { const c = JSON.parse(store.get('yt_settings_cache') || 'null'); if (!c) return;
    const at = Number(c.savedAt), age = Date.now() - at;
    if (!Number.isFinite(at) || age < -5 * 60000 || age > SETTINGS_CACHE_TTL) { store.del('yt_settings_cache'); return; }
    applyPublicSettings(c); safeSettingsCacheSave(at); } catch {} // purge private fields, keep original age
}
// Saved help answers (this phone only). Never cache questions carrying a
// phone-like number, password or OTP — personal details stay out.
const helpCacheKey = q => String(q || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 200);
// final57 frontend Help reply filter: never show/cache a reply that leaks
// personal data, commission/rates internals, credentials, a UPI id, or an
// offer/discount claim (no offer). Unsafe reply -> safe generic answer.
// HELP-FILTER-START (extracted by offline tests; keep self-contained)
// final59 H2: block percent/commission-synonym/slab-rate/phone leaks.
// Generic patterns only — no owner/personal name is hardcoded here.
// Allowed public facts (first 5 km fare, waiting per hour) are stripped
// first; anything percent-like after that is unsafe.
function helpReplyUnsafe(reply) {
  // final66 unicode normalization BEFORE every check: NFKC folds
  // fullwidth digits/＠/％/．, then Indic/Arabic digit scripts fold to
  // ASCII, and phone separators (| bullet middle-dot en/em-dash) fold
  // to plain separators — so obfuscated leaks match the plain patterns.
  const foldDigits = t => String(t).replace(/[\u0966-\u096F\u09E6-\u09EF\u0A66-\u0A6F\u0AE6-\u0AEF\u0B66-\u0B6F\u0BE6-\u0BEF\u0C66-\u0C6F\u0CE6-\u0CEF\u0D66-\u0D6F\u0660-\u0669\u06F0-\u06F9\uFF10-\uFF19]/g,
    d => { const c = d.codePointAt(0);
      const base = c >= 0xFF10 ? 0xFF10 : c >= 0x06F0 && c <= 0x06F9 ? 0x06F0 : c >= 0x0660 && c <= 0x0669 ? 0x0660
        : [0x0966,0x09E6,0x0A66,0x0AE6,0x0B66,0x0BE6,0x0C66,0x0CE6,0x0D66].find(b => c >= b && c <= b + 9);
      return String(c - base); });
  const r = foldDigits(String(reply || '').normalize('NFKC'))
    .replace(/[\u200B-\u200D\uFEFF]/g, '') // zero-width joiners/spaces
    .replace(/\uFF20/g, '@').replace(/\uFF05/g, '%').replace(/\u066A/g, '%')
    .replace(/[\u2010-\u2015\u2212]/g, '-') // en/em dash, minus -> hyphen
    .replace(/\|/g, '/') // separator-obfuscated numbers
    .replace(/[\u2022\u00B7\u30FB\u2027]/g, ' ') // bullet / middle dot separators
    .replace(/\u20A8/g, 'Rs'); // old rupee sign
  if (!r.trim()) return true;
  // final64 bare/obfuscated forms: "name (at) gmail (dot) com",
  // "name[at]gmail[dot]com", "name at gmail dotcom", "name @ gmail . com"
  // normalize to a plain address first, then the checks below catch it.
  const obf = r
    .replace(/[([<{]\s*(at|@)\s*[)\]}>]/gi, ' @ ')
    .replace(/[([<{]\s*(dot|\.)\s*[)\]}>]/gi, ' . ')
    .replace(/\bdot\s*(com|in|co|org|net|edu|gov|io|info|biz|me|online|site)\b/gi, '.$1')
    .replace(/\b([\w-]+)dot(com|in|org|net)\b/gi, '$1.$2')
    .replace(/([\w.+-]+)\s*@\s*([\w-]+)/g, '$1@$2')
    .replace(/([\w-]+)\s*\.\s*(com|in|co|org|net|edu|gov|io|info|biz|me|online|site)\b/gi, '$1.$2');
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(obf)) return true; // email (incl. obfuscated)
  if (/\b[\w.+-]{2,}@[a-z]{2,}\b/i.test(obf)) return true; // generic UPI handle (name@bank)
  // mixed spoken/real: "name at gmail.com" / "name@gmail dot com"
  if (/\b[\w.+-]+\s+at\s+(the\s+rate\s+)?[a-z][\w-]*\s*\.\s*(com|in|co|org|net|edu|gov|io|info|biz|me|online|site)\b/i.test(obf)) return true;
  if (/\b[\w.+-]+@[a-z][\w-]*\s+dot\s+(com|in|co|org|net|edu|gov|io|info|biz|me|online|site)\b/i.test(obf)) return true;
  // spoken UPI: "name at okhdfcbank" / "name at the rate handle" /
  // "UPI id is name at handle" (plain "cab at Karur" stays allowed)
  if (/\b[\w.+-]+\s+at\s+(the\s+rate\s+)?(ok[a-z]+|paytm|phonepe|gpay|ybl|ibl|axl|apl|rapl|waaxis|waicici|wahdfcbank|[a-z]*bank|upi)\b/i.test(r)) return true;
  if (/\b[\w.+-]+\s+at\s+the\s+rate\s+[a-z][\w-]{2,}\b/i.test(r)) return true;
  // spoken email: "name at example dot in" / "name at the rate gmail dot com"
  // / "name at example dot co dot in" (plain "cab at Karur" stays allowed)
  if (/\b[\w.+-]+\s+at\s+(the\s+rate\s+)?[a-z][\w-]*\s+dot\s+(in|com|co|org|net|edu|gov|io|info|biz|me|online|site)\b/i.test(r)) return true;
  if (/\b[\w.+-]+\s+at\s+(the\s+rate\s+)?[a-z][\w-]*\s+dot\s+[a-z][\w-]*\s+dot\s+(in|com|co|org|net)\b/i.test(r)) return true;
  if (/(upi|payment\s*id)[^.!?\n]{0,30}\b[\w.+-]+\s+at\s+[a-z][\w-]{2,}\b/i.test(r)) return true;
  // --- phone: normalize Tamil digits, separators, 0/+91 prefixes ---
  const taDigits = '௦௧௨௩௪௫௬௭௮௯';
  const norm = r.replace(/[௦-௯]/g, d => String(taDigits.indexOf(d)))
    .replace(/(\d)\s*,\s*(?=\d)/g, '$1'); // comma-separated phone: 9,8,7,... / 98765,43210
  if (/(?:\+?91|0)?[\s().:/_\-|\u2022\u00B7\u2013\u2014]*[6-9](?:[\s().:/_\-|\u2022\u00B7\u2013\u2014]*\d){9}\b/.test(norm)) return true; // final66 0/+91 mobile, any separator incl. | bullet en-dash
  if (/\b\d(?:[\s().:/_\-|\u2022\u00B7\u2013\u2014]*\d){9,}\b/.test(norm)) return true; // any 10+ digit run, any separator
  // spelled-out digits (English / Tanglish / Tamil incl. colloquial
  // ஒண்ணு/ரெண்டு/மூணு/நாலு/அஞ்சு/ஒம்பது and tens for pair-spoken
  // numbers "ninety eight seventy six ..."), 7+ in a row = phone
  const digitWords = '(zero|one|two|three|four|five|six|seven|eight|nine|oh|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|poojiyam|ondru|onnu|irandu|rendu|moondru|moonru|moonu|naangu|naalu|aindhu|anju|aaru|ezhu|ettu|onbadhu|ombadhu|ஒன்று|ஒண்ணு|இரண்டு|ரெண்டு|மூன்று|மூணு|நான்கு|நாலு|ஐந்து|அஞ்சு|ஆறு|ஏழு|எட்டு|ஒன்பது|ஒம்பது|பூஜ்ஜியம்|பூஜியம்)';
  // "double nine ..." / "triple nine ..." expand before counting
  const spoken = r
    .replace(new RegExp('\\bdouble\\s+' + digitWords + '\\b', 'gi'), '$1 $1')
    .replace(new RegExp('\\btriple\\s+' + digitWords + '\\b', 'gi'), '$1 $1 $1');
  // Token-run count instead of \b regex: \b is ASCII-only, so Tamil
  // digit words never matched it. 7+ consecutive digit tokens (spelled
  // or single digits, mixed allowed) = spoken phone.
  const digitWordSet = new Set(('zero one two three four five six seven eight nine oh ten twenty thirty forty fifty sixty seventy eighty ninety poojiyam ondru onnu irandu rendu moondru moonru moonu naangu naalu aindhu anju aaru ezhu ettu onbadhu ombadhu ஒன்று ஒண்ணு இரண்டு ரெண்டு மூன்று மூணு நான்கு நாலு ஐந்து அஞ்சு ஆறு ஏழு எட்டு ஒன்பது ஒம்பது பூஜ்ஜியம் பூஜியம்').split(' '));
  let digitRun = 0;
  for (const tok of spoken.replace(/[௦-௯]/g, d => String(taDigits.indexOf(d))).toLowerCase().split(/[\s,-]+/)) {
    const t = tok.replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, ''); // \p{M}: Tamil vowel signs
    digitRun = (digitWordSet.has(t) || /^\d$/.test(t)) ? digitRun + 1 : 0;
    if (digitRun >= 7) return true;
  }
  // Wrong public-fare claims block; the legit public amounts are
  // stripped below and stay allowed. Amount-free trip-type info too.
  for (const m of norm.matchAll(/(first\s*5\s*km|முதல்\s*5\s*(?:km|கிமீ|கி\.?மீ\.?))[^.!?\n]{0,40}?(?:₹|rs\.?|rupees?|ரூபாய்)?\s*(\d{2,5})\b(?!\s*(?:km|kilomet|hour|hr|min))/gi)) {
    if (Number(m[2]) !== 100) return true;
  }
  for (const m of norm.matchAll(/(?:₹|rs\.?|rupees?|ரூபாய்)\s*(\d{2,5})\b[^.!?\n]{0,40}?(first\s*5\s*km|முதல்\s*5)/gi)) {
    if (Number(m[1]) !== 100) return true;
  }
  for (const m of norm.matchAll(/(waiting|காத்திருப்பு)[^.!?\n]{0,50}?(?:₹|rs\.?|rupees?|ரூபாய்)\s*(\d{2,5})\b/gi)) {
    if (Number(m[2]) !== 70) return true;
  }
  for (const m of norm.matchAll(/\bwaiting\b[^.!?\n]{0,30}?\b(\d{2,5})\s*(?:\/|per\s+)(?:hour|hr)\b/gi)) {
    if (Number(m[1]) !== 70) return true;
  }
  for (const m of norm.matchAll(/(?:₹|rs\.?|rupees?|ரூபாய்)\s*(\d{2,5})\b\s*(?:\/|per\s+)(?:hour|hr|மணி)/gi)) {
    if (Number(m[1]) !== 70) return true; // wrong waiting-per-hour amount
  }
  if (/\b(mini|suv)\b[^.!?\n]{0,40}(₹|rs\.?|rupees?)\s*\d+/i.test(norm)) return true; // priced Mini/SUV claim
  if (/(₹|rs\.?|rupees?)\s*\d+[^.!?\n]{0,30}\b(mini|suv)\b/i.test(norm)) return true;
  if (/\b(mini|suv)\b[^.!?\n]{0,30}\b(fare|price|charge)\s*(is|:|=)?\s*\d+/i.test(norm)) return true;
  // Reduce
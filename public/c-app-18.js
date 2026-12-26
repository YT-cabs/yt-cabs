05', '🌙', 'பக்ரீத் வாழ்த்துகள்!', 'Bakrid Mubarak!', 'இனிய பக்ரீத் நல்வாழ்த்துகள் — YT Cabs', 'Bakrid Mubarak wishes — YT Cabs'],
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
function safeSettingsCacheSave() { // whitelisted fields ONLY
  try { store.set('yt_settings_cache', JSON.stringify({ ...settings, categories: sanitizeCategories(settings.categories), savedAt: Date.now() })); } catch {}
}
function safeSettingsCacheLoad() {
  try { const c = JSON.parse(store.get('yt_settings_cache') || 'null'); if (!c) return;
    applyPublicSettings(c); safeSettingsCacheSave(); } catch {} // old cache private fields purged on load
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
  const r = String(reply || '');
  if (!r.trim()) return true;
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(r)) return true; // email
  if (/\b[\w.+-]{2,}@[a-z]{2,}\b/i.test(r)) return true; // generic UPI handle (name@bank)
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
  if (/(?:\+?91|0)?[\s().-]*[6-9](?:[\s().-]*\d){9}\b/.test(norm)) return true; // 0/+91/spaced mobile
  if (/\b\d(?:[\s().-]*\d){9,}\b/.test(norm)) return true; // any 10+ digit run, spaced or not
  // spelled-out digits (English / Tanglish / Tamil), 7+ in a row = phone
  const digitWords = '(zero|one|two|three|four|five|six|seven|eight|nine|oh|poojiyam|ondru|onnu|irandu|rendu|moondru|moonru|naangu|naalu|aindhu|anju|aaru|ezhu|ettu|onbadhu|ombadhu|ஒன்று|இரண்டு|மூன்று|நான்கு|ஐந்து|ஆறு|ஏழு|எட்டு|ஒன்பது|பூஜ்ஜியம்)';
  if (new RegExp('(?:\\b' + digitWords + '\\b[\\s,-]*){7,}', 'i').test(r)) return true;
  // mixed spelled + digit phone: "nine eight 7 6 five 4 three 2 one 0"
  if (new RegExp('(?:\\b(?:' + digitWords + '|\\d)\\b[\\s,-]*){7,}', 'i').test(norm)) return true;
  // --- allowed public facts stripped before rate checks ---
  const stripped = norm
    .replace(/(first\s*5\s*km|முதல்\s*5\s*(km|கி\.?மீ\.?|கிலோ\s*மீட்டர்|கிமீ))[^.!?\n]{0,40}(₹|rs\.?|ரூபாய்|rupees?)?\s*100\b/gi, ' ')
    .replace(/(₹|rs\.?|ரூபாய்|rupees?)?\s*100\b[^.!?\n]{0,40}(first\s*5\s*km|முதல்\s*5)/gi, ' ')
    .replace(/(waiting|காத்திருப்பு)[^.!?\n]{0,50}(₹|rs\.?|rupees?)?\s*70\b/gi, ' ')
    .replace(/(₹|rs\.?|rupees?)?\s*70\b[^.!?\n]{0,40}(waiting|per\s*hour|\/\s*hour|மணி)/gi, ' ');
  const wordNum = '(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)';
  // --- percent: block %/percent/சதவீதம் unless it is only the allowed
  // first5/waiting facts (which never carry a percent) ---
  if (/%|percent|percentage|pct\b|சதவீதம்|சதவிகிதம்/i.test(stripped)) return true;
  if (new RegExp('\\b' + wordNum + '\\s+(percent|percentage)\\b', 'i').test(stripped)) return true;
  // --- commission + synonyms (share/gives/goes/keeps/net/gateway/Tamil) ---
  if (/(commission|தரகு|gateway\s*(fee|charge)|payment\s*gateway)/i.test(r)) return true;
  if (/\b(company|owner|proprietor|platform|yt\s*cabs|driver)\b[^.!?\n]{0,40}\b(share|keeps?|gets?|takes?|deducts?|cuts?|earns?|receives?|retains?|withholds?|holds?\s+back)\b/i.test(stripped)) return true;
  if (/\b(share|keeps?|gets?|takes?|deducts?|cuts?|retains?|withholds?)\b[^.!?\n]{0,40}(₹|rs\.?|rupees?|\d+\s*(%|percent)|of\s+(the\s+)?fare|from\s+(the\s+)?(fare|driver|trip)|out\s+of\s+(100|hundred))/i.test(stripped)) return true;
  // percent in words: "95 out of 100 to the driver", "retain 5 out of 100"
  if (new RegExp('\\b(\\d{1,3}|' + wordNum + '(?:[\\s-]' + wordNum + ')?)\\s+out\\s+of\\s+(100|hundred)\\b[^.!?\\n]{0,40}\\b(driver|company|owner|platform|fare|share|retain|keep|get|goes|given)\\b', 'i').test(stripped)) return true;
  if (new RegExp('\\b(driver|company|owner|platform|retain|retains|keep|keeps|share)\\b[^.!?\\n]{0,40}\\b(\\d{1,3}|' + wordNum + ')\\s+out\\s+of\\s+(100|hundred)\\b', 'i').test(stripped)) return true;
  if (/\b(goes|given|paid|sent|transferred)\s+to\s+(the\s+)?(driver|company|owner|platform)\b[^.!?\n]{0,30}(₹|rs\.?|rupees?|\d|net|after)/i.test(stripped)) return true;
  if (/\b(driver\s*net|net\s*(amount|pay|payout|to\s+driver)|payout\s*(pending|amount)?\s*(₹|rs\.?|\d))/i.test(stripped)) return true;
  if (/(எடுக்கும்|எடுத்துக்கொள்ளும்|வைத்துக்கொள்ளும்|குறைக்கும்|பங்கு|செல்லும்|கிடைக்கும்|நிகர|பிடித்தம்)[^.!?\n]{0,40}(₹|\d|தரகு|ஓட்டுநர்|நிறுவனம்)/.test(stripped)) return true;
  if (/(ஓட்டுநர|நிறுவனம்|உரிமையாளர்)[^.!?\n]{0,40}(பங்கு|செல்லும்|கிடைக்கும்|நிகர|பிடித்தம்)/.test(stripped)) return true;
  if (/(owner|proprietor|உரிமையாளர்)\b[^.!?\n]{0,30}(name|phone|number|mobile|contact|பெயர்|எண்|கைபேசி)/i.test(r)) return true; // generic, no hardcoded name
  if (/(personal|private)\s+(number|phone|mobile)/i.test(r)) return true;
  // --- slab / per-km rate constructions ---
  if (new RegExp('(₹|rs\\.?|rupees?)\\s*\\d+\\s*(\\/|per\\s+)?\\s*(km|kilomet)', 'i').test(stripped)) return true;
  if (new RegExp('\\b(\\d+|' + wordNum + ')\\s*(rupees?|rs\\.?)\\s*(\\/|per\\s+|a\\s+|each\\s+)?\\s*(km|kilomet)', 'i').test(stripped)) return true;
  if (new RegExp('\\b(\\d+|' + wordNum + ')\\s*(per\\s+km|\\/\\s*km|per\\s+kilomet|a\\s+kilomet)\\b', 'i').test(stripped)) return true;
  if (/\b(above|over|up\s*to|upto|below|under|within|between|from)\s*\d+\s*(km|kilomet)[^.!?\n]{0,40}(₹|rs\.?|rupees?)\s*\d+/i.test(stripped)) return true; // slab: above 5 km ₹30
  if (/\b\d+\s*[-–]\s*\d+\s*(km|kilomet)[^.!?\n]{0,40}(₹|rs\.?|rupees?)?\s*\d+/i.test(stripped)) return true; // slab: 31-50 km ₹20
  if (/(₹|rs\.?|rupees?)\s*\d+[^.!?\n]{0,30}\b(for\s+each|per|a)\s*(km|kilomet)/i.test(stripped)) return true;
  // "30 rupees for 1 km" / "₹30 for one kilometre" / "30 for each km"
  if (new RegExp('\\b(\\d+|' + wordNum + ')\\s*(rupees?|rs\\.?)?\\s+for\\s+(1|one|each|every|a)\\s*(km|kilomet)', 'i').test(stripped)) return true;
  if (/(₹|rs\.?|rupees?)\s*\d+\s+for\s+(1|one|each|every|a)\s*(km|kilomet)/i.test(stripped)) return true;
  // "One km is 30" / "1 km = ₹30" / "each km costs 30" / "per km is 30"
  if (new RegExp('\\b(one|1|each|every|per)\\s*(km|kilomet\\w*)\\s*(is|=|:|costs?|charges?|comes\\s+to)?\\s*(₹|rs\\.?|rupees?)?\\s*(\\d+|' + wordNum + ')\\b(?!\\s*(min|minutes?|seconds?|hours?|metres?|meters?))', 'i').test(stripped)) return true;
  if (/\bkm\s*(ku|kku|க்கு)\b[^.!?\n]{0,20}(₹|rs\.?|rupees?)?\s*\d+/i.test(stripped)) return true; // km ku 30 rupees
  if (/(கிலோமீட்டருக்கு|ஒரு\s*km-?க்கு|km-?க்கு)[^.!?\n]{0,20}(₹)?\s*\d+/.test(stripped)) return true;
  // Tamil per-km: கிமீக்கு / ஒரு கிலோமீட்டருக்கு / ஒவ்வொரு கிமீக்கும் + amount
  // (digits or Tamil number words), and reverse "30 ரூபாய் ஒரு கிலோமீட்டருக்கு"
  const taNumWord = '(ஒன்று|இரண்டு|மூன்று|நான்கு|ஐந்து|ஆறு|ஏழு|எட்டு|ஒன்பது|பத்து|பதினைந்து|இருபது|இருபத்தைந்து|முப்பது|நாற்பது|ஐம்பது|அறுபது|எழுபது|எண்பது|தொண்ணூறு|நூறு)';
  const taKmUnit = '(கிலோ\\s*மீட்டர்?|கிமீ|கி\\.?மீ\\.?)';
  if (new RegExp('(?:(?:ஒரு\\s*)?' + taKmUnit + '(?:ுக்கு|ுக்கும்|க்கு|க்கும்|ஒன்றுக்கு)|ஒரு\\s*' + taKmUnit + ')[^.!?\\n]{0,25}(₹|ரூபாய்)?\\s*(\\d+|' + taNumWord + ')').test(stripped)) return true;
  if (new RegExp('(\\d+|' + taNumWord + ')\\s*(₹|ரூபாய்)?[^.!?\\n]{0,25}(?:(?:ஒரு\\s*)?' + taKmUnit + '(?:ுக்கு|ுக்கும்|க்கு|க்கும்)|ஒரு\\s*' + taKmUnit + ')').test(stripped)
      && !/முதல்\s*5/.test(stripped)) return true;
  if (new RegExp(taKmUnit + '\\s*(ஒன்று|1)\\s*(₹|ரூபாய்)?\\s*(\\d+|' + taNumWord + ')').test(stripped)) return true;
  if (/\b(rate\s*card|slab|per\s*kilometre|per\s*kilometer)\b/i.test(stripped)) return true;
  if (/(rate|fare|charge)[^.!?\n]{0,30}(₹|rs\.?|rupees?)\s*\d+/i.test(stripped) && !/first\s*5|waiting/i.test(stripped)) return true;
  if (/(password|otp|கடவுச்சொல்|token|api[_ -]?key|secret)/i.test(r) && /[:=]\s*\S+/.test(r)) return true;
  // "password is <value>" / "OTP is 123456" / "கடவுச்சொல் <value>" leaks.
  // Generic guidance ("password is required", "OTP is sent to your phone")
  // carries no value and stays allowed.
  const credGeneric = /^(required|needed|necessary|wrong|incorrect|invalid|sent|used|using|at|least|the|your|a|an|not|never|always|only|for|to|in|on|case|changed|reset|forgot|forgotten|expired|same|different|strong|weak|safe|secure|private|personal|yours|mine|hidden|masked|shown|visible|entered|typed|given|created|set|kept|shared|asked|checked|verified|confirmed|accepted|rejected|blocked|locked|unlocked|enabled|disabled|available|unavailable|missing|empty|blank|correct|right|true|false|yes|no)$/i;
  const credMatch = r.match(/\b(password|passcode|otp|pin|token|secret|api[_ -]?key)\b\s*(is|was|are|:|=|-|–)\s*["'`]?([^\s"',.;!?]+)/i)
    || r.match(/(கடவுச்சொல்|ரகசிய\s*எண்)\s*(என்பது|:|=|-|–)?\s*["'`]?([^\s"',.;!?]+)/);
  if (credMatch) {
    const val = String(credMatch[3] || '');
    if (val && !credGeneric.test(val) && (/\d/.test(val) || /^[A-Za-z0-9@#$%^&*!._-]{3,}$/.test(val))) return true;
  }
  if (/\b(otp|one[ -]?time\s*(password|code|pin))\b[^.!?\n]{0,20}\b\d{4,8}\b/i.test(norm)) return true; // OTP code nearby
  // discount/offer claims (no offer)
  if (new RegExp('\\b(offer|discount)\\b[^.!?\\n]{0,30}\\b(\\d+|' + wordNum + ')\\b', 'i').test(r)
      && !/no (offer|discount)|offer (is )?not|சலுகை எதுவும் இல்லை/i.test(r)) return true;
  if (/(சலுகை|தள்ளுபடி)\s*\d/.test(r)) return true;
  return false;
}
function helpReplySafe(reply) {
  if (!helpReplyUnsafe(reply)) return String(reply);
  return supportChatLang() === 'ta'
    ? 'மன்னிக்கவும், அந்த விவரத்தை இங்கே சொல்ல முடியாது. கட்டணம், முன்பதிவு பற்றிக் கேளுங்கள் — உதவுகிறேன்.'
    : 'Sorry, I cannot share that detail here. Please ask about fare or booking and I will help.';
}
// HELP-FILTER-END
const HELP_CACHE_TTL = 24 * 3600 * 1000; // cached replies expire after 24h
const HELP_CACHE_KEY = 'yt_help_cache_v2'; // final59 cache version bump (stricter filter)
try { store.del('yt_help_cache'); } catch {} // purge pre-final59 cached replies
function helpCacheSave(q, reply) {
  try { if (!q || !reply || helpReplyUnsafe(q) || /password|otp|கடவுச்சொல்/i.test(q)) return; // final59 never cache personal/unsafe questions
    if (helpReplyUnsafe(reply)) return; // screened: unsafe replies never cached
    const now = Date.now();
    const all = JSON.parse(store.get(HELP_CACHE_KEY) || '[]')
      .filter(x => x && x.q !== helpCacheKey(q) && now - (x.at || 0) < HELP_CACHE_TTL && !helpReplyUnsafe(x.a));
    all.push({ q: helpCacheKey(q), a: String(reply).slice(0, 600), at: now });
    store.set(HELP_CACHE_KEY, JSON.stringify(all.slice(-20))); } catch {}
}
function helpCacheFind(q) {
  try { const k = helpCacheKey(q); if (!k) return '';
    const now = Date.now();
    const all = JSON.parse(store.get(HELP_CACHE_KEY) || '[]')
      .filter(x => x && now - (x.at || 0) < HELP_CACHE_TTL && !helpReplyUnsafe(x.a)); // expired/unsafe screened out
    try { store.set(HELP_CACHE_KEY, JSON.stringify(all)); } catch {}
    const hit = all.find(x => x.q === k) || all.find(x => x.q.length > 8 && (k.includes(x.q) || x.q.includes(k)));
    return hit ? hit.a : ''; } catch { return ''; }
}
// OFFLINE-HELP-START (extracted by offline tests; keep self-contained)
function offlineHelpReply(q) {
  const ta = supportChatLang() === 'ta';
  const m = ' '
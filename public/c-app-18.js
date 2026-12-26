 a booking and is never auto-sent: the customer taps Book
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
  if (/(upi|payment\s*id)[^.!?\n]{0,30}\b[\w.+-]+\s+at\s+[a-z][\w-]{2,}\b/i.test(r)) return true;
  // --- phone: normalize Tamil digits, separators, 0/+91 prefixes ---
  const taDigits = '௦௧௨௩௪௫௬௭௮௯';
  const norm = r.replace(/[௦-௯]/g, d => String(taDigits.indexOf(d)));
  if (/(?:\+?91|0)?[\s().-]*[6-9](?:[\s().-]*\d){9}\b/.test(norm)) return true; // 0/+91/spaced mobile
  if (/\b\d(?:[\s().-]*\d){9,}\b/.test(norm)) return true; // any 10+ digit run, spaced or not
  // spelled-out digits (English / Tanglish / Tamil), 7+ in a row = phone
  const digitWords = '(zero|one|two|three|four|five|six|seven|eight|nine|oh|poojiyam|ondru|onnu|irandu|rendu|moondru|moonru|naangu|naalu|aindhu|anju|aaru|ezhu|ettu|onbadhu|ombadhu|ஒன்று|இரண்டு|மூன்று|நான்கு|ஐந்து|ஆறு|ஏழு|எட்டு|ஒன்பது|பூஜ்ஜியம்)';
  if (new RegExp('(?:\\b' + digitWords + '\\b[\\s,-]*){7,}', 'i').test(r)) return true;
  // mixed spelled + digit phone: "nine eight 7 6 five 4 three 2 one 0"
  if (new RegExp('(?:\\b(?:' + digitWords + '|\\d)\\b[\\s,-]*){7,}', 'i').test(norm)) return true;
  // --- allowed public facts stripped before rate checks ---
  const stripped = norm
    .replace(/(first\s*5\s*km|முதல்\s*5\s*(km|கி\.?மீ\.?))[^.!?\n]{0,40}(₹|rs\.?|rupees?)?\s*100\b/gi, ' ')
    .replace(/(₹|rs\.?|rupees?)?\s*100\b[^.!?\n]{0,40}(first\s*5\s*km|முதல்\s*5)/gi, ' ')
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
  if (/\b(rate\s*card|slab|per\s*kilometre|per\s*kilometer)\b/i.test(stripped)) return true;
  if (/(rate|fare|charge)[^.!?\n]{0,30}(₹|rs\.?|rupees?)\s*\d+/i.test(stripped) && !/first\s*5|waiting/i.test(stripped)) return true;
  if (/(password|otp|கடவுச்சொல்|token|api[_ -]?key|secret)/i.test(r) && /[:=]\s*\S+/.test(r)) return true;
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
  const m = ' ' + String(q || '').toLowerCase() + ' ';
  const has = (...ws) => ws.some(w => m.includes(w));
  const first5 = settings.first5Fare || 100;
  const head = ta ? 'இணையம் இல்லைங்க — AI உதவிக்கு இணையம் வேணும். சேமித்த பதில்: '
                  : 'No internet — AI help needs internet. Saved answer: ';
  let a = '';
  // final57 paraphrase routing: waiting / drop-taxi / payment first, so
  // "waiting charge evlo", "one way price", "upi la pay pannalama" do not
  // fall into the generic fare answer.
  const isWaiting = has('waiting', 'wait panna', 'wait pannina', 'kaathirupp', 'காத்திரு', 'நிறுத்தினா', 'நிக்கிற', 'hold panna', 'delay aana', 'late aana', 'evlo neram', 'எவ்வளவு நேரம்') || /\bwait\b/.test(m);
  const isDrop = has('drop taxi', 'one way', 'oneway', 'one-way', 'oru vazhi', 'ஒரு வழி', 'return varama', 'thirumba varama', 'drop mattum', 'single trip', 'drop only');
  const isPayment = has('payment', 'pay panna', 'pay pannalama', 'upi', 'gpay', 'google pay', 'phonepe', 'card la', 'cash', 'online pay', 'online la seluth', 'seluthurathu', 'seluthanum', 'kaasu koduk', 'பணம் செலுத்த', 'கட்டணம் செலுத்த', 'பணமாக') || /\bpay\b/.test(m);
  if (has('offer', 'discount', 'சலுகை', 'தள்ளுபடி'))
    a = ta ? 'சலுகை எதுவும் இல்லை-ங்க, கட்டணம் முழுசா தான்.' : 'There is no offer or discount; the fare is full.';
  else if (isWaiting)
    a = ta ? `காத்திருப்பு கட்டணம் மணிக்கு ${money(settings.waitingPerHour || 70)}. 50 km-க்கு மேல் சென்று திரும்பும் பயணத்தில் முதல் 1 மணி நேரம் இலவசம்; ஒரு வழிப் பயணத்தில் இலவச நேரம் இல்லை. டோல், பார்க்கிங் தனி.` : `Waiting is ${money(settings.waitingPerHour || 70)} per hour. On round trips over 50 km the first 1 hour is free; Drop Taxi has no free waiting. Toll and parking are extra.`;
  else if (isDrop)
    a = ta ? 'ஒரு வழிப் பயணம் (Drop Taxi) 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். காத்திருப்புக்கு இலவச நேரம் இல்லை.' : 'Drop Taxi (one way) is only for trips over 50 km, with no free waiting.';
  else if (isPayment)
    a = ta ? 'பயணம் முடிந்ததும் ஓட்டுநரிடம் பணமாகச் செலுத்தலாம். திரையில் ஆன்லைனில் UPI செலுத்து என்று காட்டினால் UPI-யிலும் செலுத்தலாம்.' : 'Pay cash to the driver at the end of the trip. If Pay Online UPI is shown on screen, you can pay by UPI too.';
  else if (has('fare', 'price', 'charge', 'cost', 'கட்டணம்', 'விலை', 'எவ்வளவு', 'rate', 'evlo', 'evvalavu'))
    a = ta ? `நகர எல்லைக்குள் முதல் 5 km ${money(first5)} மட்டும். அதற்கு மேல் தூரத்தைப் பொறுத்து கட்டணம் — இணையம் வந்ததும் முன்பதிவு பக்கத்தில் தோராயக் கட்டணம் தெரியும். டோல், பார்க்கிங் தனி.`
           : `City limits: first 5 km is ${money(first5)} only. Above that the fare depends on distance — the approx fare shows on the booking page when online. Toll and parking are extra.`;
  else if (has('book', 'booking', 'முன்பதிவு', 'புக்'))
    a = ta ? 'முன்பதிவுக்கு இணையம் வேணும். முதலில் உள்நுழையுங்கள், ஏறும்/இறங்கும் இடம் போட்டு முன்பதிவு அழுத்துங்கள். இணையம் இல்லாமல் நீங்கள் போட்ட விவரம் இந்தக் கைபேசியில் சேமிக்கப்படும் — ஆனால் அது முன்பதிவு ஆகாது; இணையம் வந்ததும் மீண்டும் முன்பதிவு அழுத்துங்கள்.'
           : 'Booking needs internet. Login first, enter pickup/drop and tap Book. Details typed offline are saved on this phone as a draft only — that is not a booking; tap Book again when online.';
  else if (has('login', 'register', 'account', 'உள்நுழை', 'பதிவு', 'கணக்கு'))
    a = ta ? 'முன்பதிவு செய்ய முதலில் உள்நுழையணும் அல்லது புதிய கணக்கு உருவாக்கணும். அதற்கு இணையம் வேணும்.' : 'You must login or create an account before booking. That needs internet.';
  else if (has('available', 'cab irukka', 'வாகனம் இருக்கா', 'கிடைக்குமா', 'track', 'where', 'எங்கே'))
    a = ta ? 'வாகனம் கிடைக்குமா, வாகனம் எங்கே இருக்கு — இதை இணையம் இல்லாமல் பார்க்க முடியாதுங்க.' : 'Cab availability and live cab location cannot be checked without internet.';
  else if (has('cancel', 'ரத்து'))
    a = ta ? 'முன்பதிவை ரத்து செய்ய இணையம் வேணும் — என் பயணங்களில் ரத்து பொத்தான் இருக்கும்.' : 'Cancelling needs internet — use the Cancel button in My Trips.';
  else if (has('driver', 'join', 'attach', 'ஓட்டுநர்', 'சேர'))
    a = ta ? 'ஓட்டுநராகச் சேர கீழே உள்ள ஓட்டுநர் பக்கத்தில் பதிவு செய்து ஆவணங்கள் கொடுங்கள். ஒப்புதலுக்குப் பிறகு பயணங்கள் வரும். பதிவுக்கு இணையம் வேணும்.' : 'To join as a driver, register in the Driver tab below with your documents. Trips come after approval. Registration needs internet.';
  else if (has('contact', 'phone', 'call', 'தொடர்பு', 'அழை'))
    a = ta ? 'YT Cabs தொடர்புக்கு இணையம் வந்ததும் website-ல் உள்ள Help-ஐப் பயன்படுத்துங்கள்.' : 'To contact YT Cabs, use the Help option on the website when you are back online.';
  else if (has('airport', 'விமான'))
    a = ta ? 'விமான நிலையப் பயணமும் முன்பதிவு செய்யலாம். கட்டணம் தூரத்தைப் பொறுத்தது — இணையம் வந்ததும் தோராயக் கட்டணம் தெரியும்.' : 'Airport trips can be booked too. Fare depends on distance — the approx fare shows when online.';
  if (!a) { const cached = helpCacheFind(q); if (cached && !helpReplyUnsafe(cached)) a = cached; } // final59 cached replies re-filtered
  if (!a) a = ta ? 'இந்தக் கேள்விக்கு இணையம் வந்ததும் AI உதவி பதில் சொல்லும். அவசரம் என்றால் 112-ஐ அழையுங்கள்.'
                 : 'AI help will answer this when internet is back. In an emergency, call 112.';
  return head + a;
}
// OFFLINE-HELP-END
function drawOfflineBar() {
  const bar = $('#offlineBar'); if (!bar) return;
  const off = !navigator.onLine;
  bar.hidden = !off;
  if (off) bar.textContent = L('📴 இணையம் இல்லை — சேமித்த பக்கம் தெரிகிறது. முன்பதிவு/AI உதவிக்கு இணையம் வேணும்.',
                                '📴 No internet — showing the saved page. Booking/AI help need internet.');
}
window.addEventListener('offline', () => { drawOfflineBar(); try { invalidateEstimate(L('📴 இணையம் இல்லை — கட்டணம் மீண்டும் சரிபார்க்கப்படும்', '📴 No internet — fare will be rechecked')); } catch {} }); // final59
window.addEventListener('online', () => { drawOfflineBar(); loadSettings(); loadDailyAd(); });
// Booking draft (this phone only, never auto-sent).
let draftRestored = false;
function bookingDraftSave() {
  try { const p = $('#pickup'), d = $('#drop'); if (!p || !d) return;
    if (!p.value.trim() && !d.value.trim()) { store.del('yt_booking_draft'); return; }
    store.set('yt_booking_draft', JSON.stringify({ pickup: p.value, drop: d.value,
      when: $('#when')?.value || '', tripType, vehicleCategory,
      pickupPos: validDraftPos(pickupPos) ? pickupPos : null,
      dropPos: validDraftPos(dropPos) ? dropPos : null, at: Date.now() })); } catch {} // final59 no stale estKm in draft
}
const validDraftPos = p => !!p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng))
  && Number(p.lat) >= 6 && Number(p.lat) <= 38 && Number(p.lng) >= 68 && Number(p.lng) <= 98;
function bookingDraftLoad() {
  try { const d = JSON.parse(store.get('yt_booking_draft') || 'null');
    if (!d || typeof d !== 'object' || !Number.isFinite(Number(d.at)) || Date.now() - Number(d.at) > 86400000) return null;
    const out = { pickup: String(d.pickup || '').slice(0, 200), drop: String(d.drop || '').slice(0, 200),
      when: '', tripType: d.tripType === 'drop' ? 'drop' : 'round',
      vehicleCategory: catId(d.vehicleCategory) || 'sedan',
      pickupPos: validDraftPos(d.pickupPos) ? { lat: Number(d.pickupPos.lat), lng: Number(d.pickupPos.lng) } : null,
      dropPos: validDraftPos(d.dropPos) ? { lat: Number(d.dropPos.lat), lng: Number(d.dropPos.lng) } : null, at: Number(d.at) };
    const whenMs = d.when ? new Date(d.when).getTime() : NaN;
    if (Numbe
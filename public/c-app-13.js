வம் அப்படியே உள்ளது — சரி செய்து மீண்டும் சேருங்கள்.', 'The form is kept as-is — fix it and add again.')}</p>`); return; }
    adminAction(add, () => api('/api/admin/add-driver', { body }, 'admin'),
      L('✅ ஓட்டுநர் சேர்க்கப்பட்டார் — கைபேசி எண் + கடவுச்சொல்லால் உள்நுழையலாம்', '✅ Driver added — they can login with phone + password'), ['#adName', '#adPhone', '#adPass', '#adVeh']);
  };
  const lo = $('#alogout'); if (lo) lo.onclick = () => { clearToken('admin'); adminState = null; adminFormCache = {}; adminDirty.clear(); adminNotice = ''; adminEditDriverId = ''; renderAdmin(); };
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
  box.innerHTML = `<div class="festival-greeting" role="status"><div class="festival-ico" aria-hidden="true">${fest.emoji}</div>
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
const PUBLIC_PHONE = '7904802980'; // already public in index.html JSON-LD + Contact
function safeSettingsCacheSave() { // customer-safe fields ONLY (no rates/commission/UPI)
  try { store.set('yt_settings_cache', JSON.stringify({
    first5Fare: settings.first5Fare, waitingPerHour: settings.waitingPerHour,
    dropMinKm: settings.dropMinKm, emptyFreeKm: settings.emptyFreeKm,
    sosPhone: settings.sosPhone, whatsappPhone: settings.whatsappPhone,
    customerOnlinePay: settings.customerOnlinePay, odometerEnabled: settings.odometerEnabled === true,
    categories: (settings.categories || []).map(c => ({ id: c.id, name: c.name, enabled: !!c.enabled, first5Fare: c.first5Fare })),
    offerPct: settings.offerDate === istToday() ? settings.offerPct : null,
    offerDate: settings.offerDate === istToday() ? settings.offerDate : '', savedAt: Date.now() })); } catch {}
}
function safeSettingsCacheLoad() {
  try { const c = JSON.parse(store.get('yt_settings_cache') || 'null'); if (!c) return;
    const { savedAt, ...rest } = c;
    if (rest.offerDate !== istToday()) { rest.offerPct = null; rest.offerDate = ''; } // stale offer never shown
    settings = { ...settings, ...rest }; } catch {}
}
function dailyAdCacheSave() {
  try { if (dailyAdData) store.set('yt_daily_ad_cache', JSON.stringify({ date: istToday(), ad: dailyAdData })); } catch {}
}
function dailyAdCacheLoad() {
  try { const c = JSON.parse(store.get('yt_daily_ad_cache') || 'null');
    if (c && c.date === istToday() && c.ad) dailyAdData = c.ad; } catch {} // yesterday's offer/ad never reused
}
// Saved help answers (this phone only). Never cache questions carrying a
// phone-like number, password or OTP — personal details stay out.
const helpCacheKey = q => String(q || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 200);
function helpCacheSave(q, reply) {
  try { if (!q || !reply || /\d{7,}/.test(q) || /password|otp|கடவுச்சொல்/i.test(q)) return;
    const all = JSON.parse(store.get('yt_help_cache') || '[]').filter(x => x.q !== helpCacheKey(q));
    all.push({ q: helpCacheKey(q), a: String(reply).slice(0, 600), at: Date.now() });
    store.set('yt_help_cache', JSON.stringify(all.slice(-20))); } catch {}
}
function helpCacheFind(q) {
  try { const k = helpCacheKey(q); if (!k) return '';
    const all = JSON.parse(store.get('yt_help_cache') || '[]');
    const hit = all.find(x => x.q === k) || all.find(x => x.q.length > 8 && (k.includes(x.q) || x.q.includes(k)));
    return hit ? hit.a : ''; } catch { return ''; }
}
// OFFLINE-HELP-START (extracted by offline tests; keep self-contained)
function offlineHelpReply(q) {
  const ta = supportChatLang() === 'ta';
  const m = ' ' + String(q || '').toLowerCase() + ' ';
  const has = (...ws) => ws.some(w => m.includes(w));
  const first5 = settings.first5Fare || 100;
  const phone = String(settings.whatsappPhone || settings.sosPhone || PUBLIC_PHONE).replace(/\D/g, '') || PUBLIC_PHONE;
  const head = ta ? 'இணையம் இல்லைங்க — AI உதவிக்கு இணையம் வேணும். சேமித்த பதில்: '
                  : 'No internet — AI help needs internet. Saved answer: ';
  let a = '';
  if (has('offer', 'discount', 'சலுகை', 'தள்ளுபடி'))
    a = (settings.offerPct && settings.offerDate === istToday())
      ? (ta ? `இன்றைய சலுகை ${settings.offerPct}% தள்ளுபடி (5 km-க்கு மேல் பயணங்களுக்கு).` : `Today's offer is ${settings.offerPct}% off (trips above 5 km).`)
      : (ta ? 'இன்றைய சலுகையை இணையம் வந்ததும் பாருங்கள்.' : 'Please check today\u2019s offer when you are back online.');
  else if (has('fare', 'price', 'charge', 'cost', 'கட்டணம்', 'விலை', 'எவ்வளவு', 'rate'))
    a = ta ? `நகர எல்லைக்குள் முதல் 5 km ₹${first5} மட்டும். அதற்கு மேல் தூரத்தைப் பொறுத்து கட்டணம் — இணையம் வந்ததும் முன்பதிவு பக்கத்தில் தோராயக் கட்டணம் தெரியும். டோல், பார்க்கிங் தனி.`
           : `City limits: first 5 km is ₹${first5} only. Above that the fare depends on distance — the approx fare shows on the booking page when online. Toll and parking are extra.`;
  else if (has('drop', 'one way', 'ஒரு வழி'))
    a = ta ? 'ஒரு வழிப் பயணம் (Drop Taxi) 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும்.' : 'Drop Taxi (one way) is only for trips over 50 km.';
  else if (has('waiting', 'wait', 'காத்திரு'))
    a = ta ? `காத்திருப்பு கட்டணம் மணிக்கு ₹${settings.waitingPerHour || 100}. டோல், பார்க்கிங் தனி.` : `Waiting is ₹${settings.waitingPerHour || 100} per hour. Toll and parking are extra.`;
  else if (has('book', 'booking', 'முன்பதிவு', 'புக்'))
    a = ta ? 'முன்பதிவுக்கு இணையம் வேணும். முதலில் உள்நுழையுங்கள், ஏறும்/இறங்கும் இடம் போட்டு முன்பதிவு அழுத்துங்கள். இணையம் இல்லாமல் நீங்கள் போட்ட விவரம் இந்தக் கைபேசியில் சேமிக்கப்படும் — ஆனால் அது முன்பதிவு ஆகாது; இணையம் வந்ததும் மீண்டும் முன்பதிவு அழுத்துங்கள்.'
           : 'Booking needs internet. Login first, enter pickup/drop and tap Book. Details typed offline are saved on this phone as a draft only — that is not a booking; tap Book again when online.';
  else if (has('login', 'register', 'account', 'உள்நுழை', 'பதிவு', 'கணக்கு'))
    a = ta ? 'முன்பதிவு செய்ய முதலில் உள்நுழையணும் அல்லது புதிய கணக்கு உருவாக்கணும். அதற்கு இணையம் வேணும்.' : 'You must login or create an account before booking. That needs internet.';
  else if (has('available', 'cab irukka', 'வாகனம் இருக்கா', 'கிடைக்குமா', 'track', 'where', 'எங்கே'))
    a = ta ? 'வாகனம் கிடைக்குமா, வாகனம் எங்கே இருக்கு — இதை இணையம் இல்லாமல் பார்க்க முடியாதுங்க.' : 'Cab availability and live cab location cannot be checked without internet.';
  else if (has('cancel', 'ரத்து'))
    a = ta ? 'முன்பதிவை ரத்து செய்ய இணையம் வேணும் — என் பயணங்களில் ரத்து பொத்தான் இருக்கும்.' : 'Cancelling needs internet — use the Cancel button in My Trips.';
  else if (has('pay', 'payment', 'cash', 'online pay', 'பணம்', 'கட்டணம் செலுத்த'))
    a = ta ? 'பயணம் முடிந்ததும் பணமாகச் செலுத்தலாம். ஆன்லைன் கட்டணம் திரையில் காட்டினால் அதுவும் பயன்படுத்தலாம்.' : 'Pay cash at the end of the trip. If online payment is shown on screen, you can use that too.';
  else if (has('driver', 'join', 'attach', 'ஓட்டுநர்', 'சேர'))
    a = ta ? 'ஓட்டுநராகச் சேர கீழே உள்ள ஓட்டுநர் பக்கத்தில் பதிவு செய்து ஆவணங்கள் கொடுங்கள். ஒப்புதலுக்குப் பிறகு பயணங்கள் வரும். பதிவுக்கு இணையம் வேணும்.' : 'To join as a driver, register in the Driver tab below with your documents. Trips come after approval. Registration needs internet.';
  else if (has('contact', 'phone', 'call', 'தொடர்பு', 'அழை'))
    a = ta ? `YT Cabs-ஐ அழைக்க: ${phone}` : `Call YT Cabs: ${phone}`;
  else if (has('airport', 'விமான'))
    a = ta ? 'விமான நிலையப் பயணமும் முன்பதிவு செய்யலாம். கட்டணம் தூரத்தைப் பொறுத்தது — இணையம் வந்ததும் தோராயக் கட்டணம் தெரியும்.' : 'Airport trips can be booked too. Fare depends on distance — the approx fare shows when online.';
  if (!a) { const cached = helpCacheFind(q); if (cached) a = cached; }
  if (!a) a = ta ? `இந்தக் கேள்விக்கு இணையம் வந்ததும் AI உதவி பதில் சொல்லும். அவசரம் என்றால் அழையுங்கள்: ${phone}`
                 : `AI help will answer this when internet is back. For urgent help, call ${phone}.`;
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
window.addEventListener('offline', drawOfflineBar);
window.addEventListener('online', () => { drawOfflineBar(); loadSettings(); loadDailyAd(); });
// Booking draft (this phone only, never auto-sent).
let draftRestored = false;
function bookingDraftSave() {
  try { const p = $('#pickup'), d = $('#drop'); if (!p || !d) return;
    if (!p.value.trim() && !d.value.trim()) { store.del('yt_booking_draft'); return; }
    store.set('yt_booking_draft', JSON.stringify({ pickup: p.value, drop: d.value,
      when: $('#when')?.value || '', tripType, vehicleCategory, pickupPos, dropPos, estKm, at: Date.now() })); } catch {}
}
function bookingDraftLoad() {
  try { const d = JSON.parse(store.get('yt_booking_draft') || 'null');
    if (!d || Date.now() - (d.at || 0) > 86400000) return null; return d; } catch { return null; }
}

// ---------- daily advertisement + customer support chat ----------
// Ad card sits in normal page flow under the banner — never covers booking.
// Support is a small floating button above the bottom tabs; panel opens on tap.
let dailyAdData = null, supportOpen = false, supportMsgs = [], supportBusy = false;
let supportDraft = '', supportListening = false, supportRecog = null;
let supportVoiceMode = false, supportSpeaking = false, supportRestartTimer = null; // continuous call-like conversation until user taps stop/close
let supportVoiceReply = (() => { try { return localStorage.getItem('yt_support_voice') !== '0'; } catch { return true; } })();

// Help-chat language is SEPARATE from the website interface language:
// saying "Tamil pesu" / "Hindi bolo" / "Speak in Telugu" inside the chat
// switches ONLY this chat (text + mic + voice reply), never the full site.
const SUPPORT_LANGS = {
  ta:{name:'Tamil',speech:'ta-IN',names:['tamil','tamizh','தமிழ்']},
  en:{name:'English',speech:'en-IN',names:['english','ஆங்கிலம்']},
  te:{name:'Telugu',speech:'te-IN',names:['telugu','తెలుగు']},
  ml:{name:'Malayalam',speech:'ml-IN',names:['malayalam','മലയാളം']},
  kn:{name:'Kannada',speech:'kn-IN',names:['kannada','ಕನ್ನಡ']},
  hi:{name:'Hindi',speech:'hi-IN',names:['hindi','हिन्दी','हिंदी']},
  bn:{name:'Bengali',speech:'bn-IN',names:['bengali','bangla','বাংলা']},
  mr:{name:'Marathi',speech:'mr-IN',names:['marathi','मराठी']},
  gu:{name:'Gujarati',speech:'gu-IN',names:['gujarati','ગુજરાતી']},
  pa:{name:'Punjabi',speech:'pa-IN',names:['punjabi','ਪੰਜਾਬੀ']},
  or:{name:'Odia',speech:'or-IN',names:['odia','oriya','ଓଡ଼ିଆ']},
  as:{name:'Assamese',speech:'as-IN',names:['assamese','অসমীয়া']},
  ur:{name:'Urdu',speech:'ur-IN',names:['urdu','اردو']},
  sa:{name:'Sanskrit',speech:'sa-IN',names:['sanskrit','संस्कृत']},
  ne:{name:'Nepali',speech:'ne-IN',names:['nepali','नेपाली']},
  kok:{name:'Konkani',speech:'kok-IN',names:['konkani','कोंकणी']},
  mai:{name:'Maithili',speech:'mai-IN',names:['maithili','मैथिली']},
  doi:{name:'Dogri',speech:'doi-IN',names:['dogri','डोगरी']},
  brx:{name:'Bodo',speech:'brx-IN',names:['bodo','बड़ो']},
  sat:{name:'Santali',speech:'sat-IN',names:['santali','santhali','ᱥᱟᱱᱛᱟᱲᱤ']},
  sd:{name:'Sindhi',speech:'sd-IN',names:['sindhi','سنڌي']},
  ks:{name:'Kashmiri',speech:'ks-IN',names:['kashmiri','कॉशुर']},
  mni:{name:'Manipuri',speech:'mni-IN',names:['manipuri','meitei','ꯃꯅꯤ
// YT Cabs standalone frontend. Geolocation works here because the page is
// top-level (not inside an iframe) on the free-hosting subdomain.
const $ = s => document.querySelector(s);
const app = $('#app');
let lang = (() => { try { return localStorage.getItem('yt_lang'); } catch { return null; } })() || 'ta';
let view = 'book';
try { // APK passes ?mode=driver|customer; remember it so the FIRST render is
  // already the right view (no waiting for native injectMode tab click).
  const qMode = new URLSearchParams(location.search).get('mode');
  if (qMode === 'driver' || qMode === 'customer') localStorage.setItem('yt_app_mode', qMode);
  const appMode0 = qMode || localStorage.getItem('yt_app_mode');
  if (appMode0 === 'driver') view = 'driver';
} catch {}
let settings = { first5Fare: 100, waitingPerHour: 100, dropMinKm: 50, maxBookingRadiusKm: 50, emptyRate: 10, emptyFreeKm: 2, sosPhone: '', whatsappPhone: '', offerPct: null, offerDate: '', customerOnlinePay: false };
let lastEstimate = null; // gross/discount/net for fare info modal
let tripType = 'round'; // 'round' | 'drop' (Drop Taxi)
let myPos = null, pickupPos = null, dropPos = null, estKm = null, map = null, markers = {}, markerPos = {}, mapResizeObs = null, leafletLoading = null;
let routeLayers = [], routePts = [], routeKey = '', routeSeq = 0, routeFetch = { key: '', promise: null }; // pickup->drop road line
let trackBooking = null, driverState = null, adminState = null, adminTab = 'today';
let adminFocusDriverId = ''; // Admin map: driver clicked in list -> map stays centred on them across 5s refresh
let wakeLock = null, watchId = null, lastOfferId = null;
let driverMenuOpen = false, custMenuOpen = false;
let driverWalletTab = 'wallet'; // legacy: wallet panel now shows balance+recharge+history together
let driverMenuSection = ''; // separate view: '' = options list only; else that section alone with Back // profile|wallet|trips|settings — Wallet holds balance+recharge+history together
let alertSoundOn = (() => { try { return localStorage.getItem('yt_alert_sound') !== 'off'; } catch { return true; } })();

// Strict language separation: Tamil mode shows only Tamil UI text,
// English mode only English (brand/proper nouns, km and ₹ excepted).
const L = (ta, en) => lang === 'ta' ? ta : en;
const T = {
  ta: { book: 'முன்பதிவு செய்', track: 'வாகனத்தைப் பார்', banner: f => `நகர எல்லைக்குள்: முதல் 5 km ₹${f} மட்டும்!`, pickup: 'ஏறும் இடம்', drop: 'இறங்கும் இடம்', name: 'பெயர்', phone: 'கைபேசி எண்', when: 'தேதி / நேரம்', fare: 'தோராயக் கட்டணம்', allowLoc: '📍 இருப்பிடத்தை அனுமதிக்க இங்கே தட்டுங்கள்', login: 'உள்நுழை', register: 'பதிவு செய்', password: 'கடவுச்சொல்', logout: 'வெளியேறு', code: 'முன்பதிவுக் குறியீடு', waiting: 'ஓட்டுநருக்காகக் காத்திருக்கிறது…', bill: 'ரசீதைப் பதிவிறக்கு', roundTrip: '🔁 சென்று திரும்பும் பயணம்', dropTaxi: '➡️ ஒரு வழிப் பயணம்' },
  en: { book: 'Book', track: 'View cab', banner: f => `City limits: First 5 km ₹${f} only!`, pickup: 'Pickup place', drop: 'Drop place', name: 'Name', phone: 'Mobile number', when: 'Date / Time', fare: 'Approx fare', allowLoc: '📍 Tap here to allow location', login: 'Login', register: 'Register', password: 'Password', logout: 'Logout', code: 'Booking code', waiting: 'Waiting for a driver…', bill: 'Download bill', roundTrip: '🔁 Round Trip', dropTaxi: '➡️ Drop Taxi (one way)' }
};
const t = k => T[lang][k] || k;
const tripLabel = b => (b && b.tripType === 'drop') ? t('dropTaxi') : t('roundTrip');
const emptyLine = b => { // empty/pickup distance breakup (bill first, else accept-time fields)
  const km = b?.bill?.emptyKm ?? b?.emptyKm, ch = b?.bill?.emptyCharge ?? b?.emptyCharge;
  if (km == null || ch == null) return '';
  return L(`ஏறும் இடத்திற்கு வாகனம் வந்த தூரம் ${Number(km).toFixed(1)} km (முதல் ${settings.emptyFreeKm ?? 2} km இலவசம்) · கூடுதல் கட்டணம் ₹${ch}`,
           `Pickup empty ${Number(km).toFixed(1)} km (first ${settings.emptyFreeKm ?? 2} km free) · empty charge ₹${ch}`);
};
const discountLine = b => { // daily-offer discount breakup (bill first, else booking estimate)
  const pct = b?.bill?.offerPct ?? b?.offerPct, disc = b?.bill?.discount ?? b?.estDiscount;
  if (!pct || !disc) return '';
  return L(`🎉 இன்றைய சலுகை ${pct}% தள்ளுபடி −₹${disc}`, `🎉 Daily offer ${pct}% discount −₹${disc}`);
};
const fmtDate = v => { const d = new Date(v); return isNaN(d) ? '' : d.toLocaleString(lang === 'ta' ? 'ta-IN' : 'en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }); };
const fmtTime = v => { const d = new Date(v); return isNaN(d) ? '' : d.toLocaleTimeString(lang === 'ta' ? 'ta-IN' : 'en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true }); };
// Driver online duration — Admin + driver's own home/profile (server sends own stats only to that driver).
const fmtDur = ms => { const sec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  if (sec < 60) return sec + 's';
  const m = Math.floor(sec / 60), h = Math.floor(m / 60);
  return h ? h + 'h ' + (m % 60) + 'm' : m + 'm'; };
const fmtClock = ms => { const sec = Math.max(0, Math.floor((Number(ms) || 0) / 1000)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), ss = sec % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(ss).padStart(2, '0'); };
const driverOnlinePill = me => { // driver home pill: live timer + today total (own stats)
  if (!me.online) return `<span class="pill off online-pill"><span>⚪ ${L('நிறுத்தம்', 'OFFLINE')}</span>${me.todayOnlineMs != null ? `<span class="online-pill-today">⏱ ${L('இன்று','Today')} ${fmtDur(me.todayOnlineMs)}</span>` : ''}</span>`;
  return `<span class="pill on online-pill"><span>🟢 ${L('இயங்குகிறது', 'ONLINE')}${me.onlineSince ? ` · <b class="online-timer" data-online-since="${me.onlineSince}" data-timer="1">${fmtClock(Date.now() - me.onlineSince)}</b>` : ''}</span>${me.todayOnlineMs != null ? `<span class="online-pill-today">⏱ ${L('இன்று மொத்தம்','Today total')} <b data-online-today="${me.todayOnlineMs}" data-online-at="${Date.now()}">${fmtDur(me.todayOnlineMs)}</b></span>` : ''}</span>`;
};
const onlineDurLine = d => { // compact line under driver name (Admin Map / Drivers list)
  if (!d || (d.todayOnlineMs == null && !d.onlineSince && !d.lastOnlineAt)) return '';
  if (d.online && d.onlineSince) return `<span class="muted online-dur">⏱ ${L('இப்போது ஆன்லைன்','Online now')}: <b data-online-since="${d.onlineSince}">${fmtDur(Date.now() - d.onlineSince)}</b> · ${L('இன்று மொத்தம்','Today')}: <b>${fmtDur(d.todayOnlineMs)}</b></span>`;
  return `<span class="muted online-dur">⏱ ${d.lastOnlineAt ? L('கடைசியாக ஆன்லைன்','Last online') + ': <b>' + fmtDate(d.lastOnlineAt) + '</b> IST · ' : ''}${L('இன்று மொத்தம்','Today')}: <b>${fmtDur(d.todayOnlineMs)}</b></span>`;
};
const onlineDurFull = d => { // Admin + own driver profile: current + today + total + sessions + last online
  if (!d || (d.todayOnlineMs == null && !d.onlineSince && !d.lastOnlineAt)) return '';
  return `<div class="kv"><span>⏱ ${L('ஆன்லைன் நேரம்','Online duration')}</span><b>${d.online && d.onlineSince ? L('இப்போது','Now') + ' <span data-online-since="' + d.onlineSince + '">' + fmtDur(Date.now() - d.onlineSince) + '</span> · ' : ''}${L('இன்று','Today')} ${fmtDur(d.todayOnlineMs)} · ${L('மொத்தம்','Total')} ${fmtDur(d.totalOnlineMs)}</b></div>
  <div class="kv"><span>${L('ஆன்லைன் அமர்வுகள்','Online sessions')}</span><b>${L('இன்று','Today')} ${d.sessionsToday ?? 0} · ${L('மொத்தம்','Total')} ${d.sessionsTotal ?? 0}</b></div>
  ${d.onlineSince ? `<div class="kv"><span>${L('ஆன்லைன் வந்தது','Online since')}</span><b>${fmtDate(d.onlineSince)} IST</b></div>` : d.lastOnlineAt ? `<div class="kv"><span>${L('கடைசியாக ஆன்லைன்','Last online')}</span><b>${fmtDate(d.lastOnlineAt)} IST</b></div>` : ''}`;
};
// Clear IST date+time line for wallet / trip history entries.
const histDate = (ta, en, v) => v ? `<span class="hist-date">📅 ${L(ta, en)}: <b>${fmtDate(v)}</b> IST</span>` : '';
// Date search (IST day) for wallet / trip history, driver + Admin.
let histFilterDate = '', adminHistDate = '';
const istDay = v => { const t = new Date(v).getTime(); return isNaN(t) ? '' : new Date(t + 19800000).toISOString().slice(0, 10); }; // +5:30, no DST
const onHistDay = (day, v) => !day || istDay(v) === day;
const histFilterHtml = (day, cls) => `<div class="hist-filter"><label>🔍 ${L('தேதியில் தேடு', 'Search by date')}</label>
  <div class="row"><input type="date" class="${cls}" value="${day}">
  <button type="button" class="ghost ${cls}-quick" data-off="0">${L('இன்று', 'Today')}</button>
  <button type="button" class="ghost ${cls}-quick" data-off="-1">${L('நேற்று', 'Yesterday')}</button>
  ${day ? `<button type="button" class="ghost ${cls}-quick" data-off="">${L('எல்லாம்', 'All')}</button>` : ''}</div></div>`;
function wireHistFilter(cls, set, redraw) {
  document.querySelectorAll('.' + cls).forEach(el => el.onchange = () => { set(el.value || ''); redraw(); });
  document.querySelectorAll('.' + cls + '-quick').forEach(b => b.onclick = () => { set(b.dataset.off === '' ? '' : istDay(Date.now() + Number(b.dataset.off) * 86400000)); redraw(); });
}
const stateLabel = v => ({ pending: L('காத்திருக்கிறது', 'Pending'), approved: L('ஒப்புதல் பெற்றது', 'Approved'), rejected: L('நிராகரிக்கப்பட்டது', 'Rejected'), blocked: L('தடுக்கப்பட்டது', 'Blocked') }[v] || v);
const carTypeLabel = v => lang === 'ta' ? ({ Mini: 'மினி', Sedan: 'செடான்', SUV: 'எஸ்யூவி' }[v] || v) : v;
const docLabel = k => ({ profile: L('முகப்புப் படம்', 'Profile photo'), licence: L('ஓட்டுநர் உரிமம்', 'Licence'), rc: L('வாகனப் பதிவு', 'RC'), permit: L('அனுமதி', 'Permit'), insurance: L('காப்பீடு', 'Insurance'), pollution: L('மாசுக் கட்டுப்பாடு', 'Pollution') }[k] || k);
const walletNote = n => ({ 'Wallet recharge (AI auto-approved)': L('பணப்பை நிரப்பல் (தானியங்கி ஒப்புதல்)', 'Wallet recharge (AI auto-approved)'), 'Wallet recharge approved': L('பணப்பை நிரப்பல் ஒப்புதல்', 'Wallet recharge approved'), 'Trip commission': L('பயணத் தரகு', 'Trip commission'), 'Commission refund (booking deleted)': L('தரகு திரும்ப வந்தது (முன்பதிவு நீக்கப்பட்டது)', 'Commission refund (booking deleted)'), 'Commission refund (online payment)': L('தரகு திரும்ப வந்தது (ஆன்லைன் கட்டணம்)', 'Commission refund (online payment)'), 'Admin manual adjust': L('நிர்வாகி சரிசெய்தது', 'Admin manual adjust') }[n] || n || '');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Remembered login: localStorage + cookie backup (iOS/private mode can drop
// one of them). Safe wrappers — storage access itself can throw.
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} }
};
const cookieGet = k => { const m = document.cookie.match(new RegExp('(?:^|;\\s*)' + k + '=([^;]+)')); return m ? decodeURIComponent(m[1]) : null; };
const cookieSet = (k, v) => { document.cookie = k + '=' + encodeURIComponent(v) + '; Path=/; Max-Age=' + (180 * 86400) + '; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : ''); };
const cookieDel = k => { document.cookie = k + '=; Path=/; Max-Age=0; SameSite=Lax'; };
function saveToken(role, tok) { if (!tok) return; store.set('yt_token_' + role, tok); cookieSet('yt_token_' + role, tok); }
function clearToken(role) { store.del('yt_token_' + role); cookieDel('yt_token_' + role); }
const token = role => {
  let tok = store.get('yt_token_' + role);
  if (!tok) { tok = cookieGet('yt_token_' + role); if (tok) store.set('yt_token_' + role, tok); } // restore from cookie
  else if (!cookieGet('yt_token_' + role)) cookieSet('yt_token_' + role, tok); // keep backup fresh
  return tok;
};

// ---- Device usage ping (Admin -> Devices chart) ----
// APK: native ping on open (anonymous) + this web ping with the SAME install
// id (JS bridge) links the device to the logged-in driver/customer.
// Browser: anonymous web install id, linked the same way. Guests = unknown.
let lastDevicePingSig = '';
function deviceIdentity() {
  if (view === 'driver' && token('driver') && driverState?.me)
    return { userRole: 'driver', userName: driverState.me.name || '', userPhone: driverState.me.phone || '' };
  if (view === 'admin' && token('admin'))
    return { userRole: 'admin', userName: 'Admin', userPhone: '' };
  if (token('customer') && (store.get('yt_cust_name') || store.get('yt_cust_phone')))
    return { userRole: 'customer', userName: store.get('yt_cust_name') || '', userPhone: store.get('yt_cust_phone') || '' };
  if (token('driver') && driverState?.me)
    return { userRole: 'driver', userName: driverState.me.name || '', userPhone: driverState.me.phone || '' };
  return { userRole: '', userName: '', userPhone: '' };
}
function pingDevice(force) {
  try {
    const appMode = store.get('yt_app_mode') || (/YTCabsApp\/driver/.test(navigator.userAgent) ? 'driver' : /YTCabsApp\/customer/.test(navigator.userAgent) ? 'customer' : '');
    let installId = '';
    try { installId = (window.YTCabsApp && window.YTCabsApp.getInstallId) ? String(window.YTCabsApp.getInstallId() || '') : ''; } catch {}
    if (!installId) {
      installId = store.get('yt_install_id') || '';
      if (!installId) { installId = 'web-' + Math.random().toString(36).slice(2) + Date.now().toString(36); store.set('yt_install_id', installId); }
    }
    const idn = deviceIdentity();
    const sig = [appMode || 'web', installId, idn.userRole, idn.userPhone].join('|');
    if (!force && sig === lastDevicePingSig) return; // identity unchanged: no spam
    lastDevicePingSig = sig;
    fetch('/api/device-ping', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ flavor: appMode || 'web', installId, versionName: appMode ? '' : 'web',
        model: (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '',
        platform: navigator.userAgent.slice(0, 80), ...idn }) }).catch(() => {});
  } catch {}
}

async function api(path, opts = {}, role) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), opts.timeoutMs || 12000); // never hang forever
  let r, j;
  try {
    r = await fetch(path, { method: opts.body ? 'POST' : 'GET', signal: ctl.signal, headers: { 'Content-Type': 'application/json', 'X-Lang': lang, ...(role && token(role) ? { Authorization: 'Bearer ' + token(role) } : {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined });
    j = await r.json().catch(() => ({})); // timeout also covers a stalled body
  } catch (e) {
    const err = new Error(L('பதில் வரவில்லை — இணையத்தைச் சரிபார்த்து மீண்டும் முயலுங்கள்', 'No reply from server — check connection and try again'));
    err.status = 0; throw err;
  } finally { clearTimeout(timer); }
  if (!r.ok) { const err = new Error(j.error || L('ஏதோ தவறு நடந்தது — மீண்டும் முயலுங்கள்', 'Something went wrong — please try again')); err.status = r.status; err.code = j.code || ''; err.radiusKm = j.radiusKm || null; throw err; }
  return j;
}
function pickedFile(input) { // Take Photo (capture) input wins, else Choose File input
  if (!input) return null;
  const cam = document.getElementById(input.id + 'Cam');
  return (cam && cam.files && cam.files[0]) || (input.files && input.files[0]) || null;
}
function fileToDataUrl(input) {
  return new Promise(res => {
    const f = pickedFile(input); if (!f) return res('');
    const done = () => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(''); r.readAsDataURL(f); };
    // Compress big phone photos so odometer/doc uploads don't fail on size
    if (!/^image\//.test(f.type) || f.size < 400000) return done();
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => { try {
      const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', 0.82));
    } catch { URL.revokeObjectURL(url); done(); } };
    img.onerror = () => { URL.revokeObjectURL(url); done(); };
    img.src = url;
  });
}
// Styled Take Photo (camera) + Choose File fallback for every photo upload.
// iPhone Safari shows only "Choose File" without capture="environment".
function photoField(id) {
  return `<div class="photo-field"><label class="photo-btn" for="${id}Cam">📷 ${L('புகைப்படம் எடு', 'Take Photo')}</label><input id="${id}Cam" class="photo-input" type="file" accept="image/*" capture="environment"><label class="photo-btn photo-ghost" for="${id}">🖼 ${L('படத்தைத் தேர்ந்தெடு', 'Choose File')}</label><input id="${id}" class="photo-input" type="file" accept="image/*"><span class="photo-name" id="${id}Name"></span></div>`;
}
document.addEventListener('change', e => {
  if (!e.target.classList || !e.target.classList.contains('photo-input')) return;
  const base = e.target.id.replace(/Cam$/, ''), nameEl = document.getElementById(base + 'Name');
  if (nameEl && e.target.files && e.target.files[0]) nameEl.textContent = '✅ ' + e.target.files[0].name;
});
function getLocation(cb) { // must be called from a tap
  if (!navigator.geolocation) return alert(L('இந்தக் கைபேசியில் இருப்பிட வசதி இல்லை', 'GPS not supported on this phone'));
  navigator.geolocation.getCurrentPosition(p => { myPos = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy || null, speed: p.coords.speed }; cb && cb(myPos); },
    e => alert(L('இருப்பிடம் தடுக்கப்பட்டுள்ளது. கைபேசி அமைப்பில் இருப்பிடத்தை இயக்கி, இந்தப் பக்கத்திற்கு அனுமதி கொடுங்கள்.', 'Location is blocked. Turn on Location in phone Settings and allow it for this page.')), { enableHighAccuracy: true, timeout: 15000 });
}
// ---- Place search: as close to Google Maps as free allows ----
// Two free OpenStreetMap sources merged + locally re-ranked (no API key, no
// card): Nominatim (Tamil names, address details, importance) + Photon
// (autocomplete-tuned, location bias). Ranking = name relevance + place type
// + Tamil Nadu bias + distance from anchor (nearby first for generic searches
// like "bus stand"/"hospital", exact town names still win from far away).
// Results deduped across sources; cached 5 min to respect free fair-use.
const placeCache = new Map();
const normPlace = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
function havKm(a, b) { const R = 6371, rad = x => x * Math.PI / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h)); }
const PLACE_TYPE_BOOST = { city: 18, town: 17, village: 12, suburb: 12, neighbourhood: 10, hamlet: 8,
  bus_station: 15, station: 15, aerodrome: 16, airport: 16, hospital: 13, university: 11, college: 10,
  school: 9, marketplace: 11, place_of_worship: 8, hotel: 9, attraction: 10, administrative: 6,
  residential: 4, road: 1, house: -6, building: -4, postcode: 8 };
function rankPlaces(results, q, anchor) {
  const nq = normPlace(q), tokens = nq.split(' ').filter(w => w.length > 1);
  const scored = results.map((r, idx) => {
    const nn = normPlace(r.name), nl = normPlace(r.label);
    let s = (r.importance || 0) * 22 + Math.max(0, 8 - idx); // source order/importance
    if (nn === nq) s += 90; else if (nn.startsWith(nq)) s += 40;
    else if (nn.includes(nq)) s += 34;
    else if (tokens.length) s += 30 * tokens.filter(w => nn.includes(w)).length / tokens.length;
    if (tokens.length) s += 10 * tokens.filter(w => nl.includes(w)).length / tokens.length;
    s += PLACE_TYPE_BOOST[r.type] ?? 5;
    const inTN = r.lat >= 7.9 && r.lat <= 13.7 && r.lng >= 76.2 && r.lng <= 80.5;
    if (/tamil nadu|தமிழ்நாடு/i.test(r.state || '')) s += 26; else if (inTN) s += 13; else s -= 12;
    r.distKm = anchor ? havKm(anchor, r) : null;
    if (anchor) s -= 20 * Math.log10(1 + r.distKm / 5); // nearby first, gently
    return { ...r, score: s };
  }).sort((a, b) => b.score - a.score);
  const out = [];
  for (const r of scored) { // dedupe: same place from both sources / near-identical pins
    if (out.some(o => (normPlace(o.name) === normPlace(r.name) && havKm(o, r) < 0.6)
      || (o.osmId && r.osmId && o.osmId === r.osmId))) continue;
    out.push(r); if (out.length >= 6) break;
  }
  return out;
}
async function fetchPlacesJson(url, signal) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4500);
  const onAbort = () => ctl.abort(); if (signal) signal.addEventListener('abort', onAbort, { once: true });
  try { const r = await fetch(url, { signal: ctl.signal }); return r.ok ? await r.json() : null; }
  catch { return null; } finally { clearTimeout(t); if (signal) signal.removeEventListener('abort', onAbort); }
}
async function searchPlaces(q, signal, anchor) {
  anchor = anchor || myPos || pickupPos || null;
  const cacheKey = normPlace(q) + '|' + lang + '|' + (anchor ? anchor.lat.toFixed(1) + ',' + anchor.lng.toFixed(1) : '-');
  const hit = placeCache.get(cacheKey);
  if (hit && Date.now() - hit.at < 300000) return hit.results;
  const viewbox = anchor
    ? [anchor.lng - 0.7, anchor.lat + 0.6, anchor.lng + 0.7, anchor.lat - 0.6].map(n => n.toFixed(3)).join(',')
    : '76.2,13.7,80.5,7.9'; // Tamil Nadu box when no GPS yet
  const nomParams = new URLSearchParams({ format: 'jsonv2', limit: '12
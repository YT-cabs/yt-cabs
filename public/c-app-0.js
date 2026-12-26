// YT Cabs standalone frontend. Geolocation works here because the page is
// top-level (not inside an iframe) on the free-hosting subdomain.
const $ = s => document.querySelector(s);
const app = $('#app');
let lang = (() => { try { return localStorage.getItem('yt_lang'); } catch { return null; } })() || 'ta';
let view = (window.__ytView === 'driver' || window.__ytView === 'admin') ? window.__ytView : 'book'; // tab tapped before app.js finished loading
// final29: each APK shows ONLY its own view. Customer APK = book only,
// Driver APK = driver only, Admin APK = admin only; other bottom tabs
// hidden and view locked. Website (no app marker) keeps all 3 tabs.
// App marker = ?app= param or YTCabsApp UA (old APKs have both); a bare
// ?mode= on the website does NOT lock (website keeps all tabs).
const ytAppMode = (() => { try {
  const q = new URLSearchParams(location.search);
  const ua = (navigator.userAgent.match(/YTCabsApp\/[\d.]+\s+(driver|customer|admin)/) || [])[1] || '';
  const mode = q.get('mode') || ua;
  if ((q.get('app') || ua) && ['driver','customer','admin'].includes(mode)) {
    localStorage.setItem('yt_app_mode', mode); return mode;
  }
  return '';
} catch { return ''; } })();
const ytLockedView = ytAppMode === 'driver' ? 'driver' : ytAppMode === 'admin' ? 'admin' : ytAppMode === 'customer' ? 'book' : '';
if (ytLockedView) view = ytLockedView;
// final40 APK parity: Android WebView has NO speechSynthesis, NO
// SpeechRecognition, ignores target=_blank/window.open, and cannot
// download data:/blob: anchors. Native bridge (YTCabsApp) provides
// TTS, mic, file save, print, share inside the APKs; website unchanged.
const ytNative = () => (window.YTCabsApp && ytAppMode) ? window.YTCabsApp : null;
function ytSaveFile(name, mime, base64) {
  const n = ytNative();
  if (n && n.saveFile) { try { return !!n.saveFile(name, mime, base64); } catch { return false; } }
  return false;
}
// Android back button: close topmost UI first, only then leave app.
window.ytBack = () => {
  const clickIf = sel => { const el = document.querySelector(sel); if (el && el.offsetParent !== null) { el.click(); return true; } return false; };
  if (document.querySelector('#ytOfferOverlay')) return true; // offer: back must not lose it
  try { if (supportOpen) { clickIf('#supClose'); return true; } } catch {}
  if (clickIf('#drvDrawerClose') && document.querySelector('#drvDrawer.open')) return true;
  const drawer = document.querySelector('#drvDrawer.open, .drawer-wrap.open');
  if (drawer) { drawer.classList.remove('open'); try { driverMenuOpen = false; } catch {} return true; }
  const modal = document.querySelector('.modal.open, .sheet.open, [data-yt-modal].open');
  if (modal) { modal.classList.remove('open'); return true; }
  return false;
};
function ytApplyAppTabs() {
  if (!ytLockedView) return; // website: all tabs
  document.querySelectorAll('#tabs button').forEach(b => {
    if (b.dataset.view !== ytLockedView) b.style.display = 'none';
  });
  const nav = document.querySelector('#tabs');
  if (nav) nav.classList.add('app-single-tab');
}
const odoOn = () => settings.odometerEnabled === true;
let settings = { turnstileSiteKey: '', first5Fare: 100, waitingPerHour: 100, dropMinKm: 50, emptyFreeKm: 2, sosPhone: '', whatsappPhone: '', offerPct: null, offerDate: '', customerOnlinePay: false, odometerEnabled: false };
let lastEstimate = null; // gross/discount/net for fare info modal
let tripType = 'round'; // 'round' | 'drop' (Drop Taxi)
let vehicleCategory = 'sedan'; // 'mini' | 'sedan' | 'suv' (only Admin-enabled shown)
let myPos = null, pickupPos = null, dropPos = null, estKm = null, map = null, markers = {}, markerPos = {}, mapResizeObs = null, leafletLoading = null;
let routeLayers = [], routePts = [], routeKey = '', routeSeq = 0, routeFetch = { key: '', promise: null }; // pickup->drop road line
let trackBooking = null, driverState = null, adminState = null, adminTab = 'today';
let adminFocusDriverId = ''; // Admin map: driver clicked in list -> map stays centred on them across 5s refresh
let wakeLock = null, watchId = null, lastOfferId = null;
let driverMenuOpen = false, custMenuOpen = false;
let custMenuSection = ''; // '' = menu options only; 'trips' = My Trips panel; 'profile' = profile edit
let custProfile = null;
let driverWalletTab = 'wallet'; // legacy: wallet panel now shows balance+recharge+history together
let driverMenuSection = ''; let driverNotifs = null; // final38 notifications list+unread // separate view: '' = options list only; else that section alone with Back // profile|wallet|trips|settings — Wallet holds balance+recharge+history together
let alertSoundOn = (() => { try { return localStorage.getItem('yt_alert_sound') !== 'off'; } catch { return true; } })();

// Strict language separation: Tamil mode shows only Tamil UI text,
// English mode only English (brand/proper nouns, km and ₹ excepted).
const L = (ta, en) => lang === 'ta' ? ta : en;
const T = {
  ta: { book: 'முன்பதிவு செய்', track: 'வாகனத்தைப் பார்', banner: f => `நகர எல்லைக்குள்: முதல் 5 km ₹${f} மட்டும்!`, pickup: 'ஏறும் இடம்', drop: 'இறங்கும் இடம்', name: 'பெயர்', phone: 'கைபேசி எண்', when: 'தேதி / நேரம்', fare: 'தோராயக் கட்டணம்', allowLoc: '📍 இருப்பிடத்தை அனுமதிக்க இங்கே தட்டுங்கள்', login: 'உள்நுழை', register: 'பதிவு செய்', password: 'கடவுச்சொல்', logout: 'வெளியேறு', code: 'முன்பதிவுக் குறியீடு', waiting: 'ஓட்டுநருக்காகக் காத்திருக்கிறது…', bill: 'ரசீதைப் பதிவிறக்கு', roundTrip: '🔁 சென்று திரும்பும் பயணம்', dropTaxi: '➡️ ஒரு வழிப் பயணம்' },
  en: { book: 'Book', track: 'View cab', banner: f => `City limits: First 5 km ₹${f} only!`, pickup: 'Pickup place', drop: 'Drop place', name: 'Name', phone: 'Mobile number', when: 'Date / Time', fare: 'Approx fare', allowLoc: '📍 Tap here to allow location', login: 'Login', register: 'Register', password: 'Password', logout: 'Logout', code: 'Booking code', waiting: 'Waiting for a driver…', bill: 'Download bill', roundTrip: '🔁 Round Trip', dropTaxi: '➡️ Drop Taxi (one way)' }
};
const t = k => T[lang][k] || k;
// final27 in-app direct APK update: old APKs load this live page, so the
// banner appears INSIDE the installed app. Tap -> downloads new APK ->
// Android install prompt. No chat/file hunting.
const ytAppUpdateCheck = async () => {
  try {
    const q = new URLSearchParams(location.search);
    const ua = (navigator.userAgent.match(/YTCabsApp\/([\d.]+)\s+(driver|customer|admin)/) || []);
    // final48: installed version from native bridge / code param is truth.
    // Old APKs hardcoded app=4.0 in URL+UA, so banner repeated after update.
    let bridgeCode = 0, bridgeName = '';
    try { bridgeCode = Number(window.YTCabsApp?.getAppVersionCode?.() || 0); bridgeName = String(window.YTCabsApp?.getAppVersionName?.() || ''); } catch {}
    const curCode = bridgeCode || Number(q.get('code') || 0);
    const curName = bridgeName;
    // No trustworthy code (old APK hardcodes app=4.0): native banner in
    // the APK already checks BuildConfig correctly, so web stays silent
    // instead of repeating a false popup after a successful update.
    const mode = q.get('mode') || ua[2] || localStorage.getItem('yt_app_mode') || '';
    if (!curCode || !['driver','customer','admin'].includes(mode)) return; // browser/PWA: no banner
    const r = await fetch('/api/app-version', { cache: 'no-store' });
    if (!r.ok) return;
    const info = (await r.json())[mode];
    if (!info || !info.versionName) return;
    const cmp = (a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++){if((x[i]||0)!==(y[i]||0))return (x[i]||0)-(y[i]||0);}return 0;};
    const newer = curCode ? Number(info.versionCode || 0) > curCode : cmp(info.versionName, curName) > 0;
    if (!newer) { document.getElementById('yt-update-banner')?.remove(); return; }
    if (document.getElementById('yt-update-banner')) return;
    const bar = document.createElement('div');
    bar.id = 'yt-update-banner';
    bar.setAttribute('style','position:fixed;left:10px;right:10px;top:calc(8px + env(safe-area-inset-top));z-index:9999;background:#111;color:#fff;border:2px solid #f5c518;border-radius:16px;padding:12px 14px;display:flex;gap:10px;align-items:center;box-shadow:0 8px 30px rgba(0,0,0,.45);font-size:15px');
    bar.innerHTML = `<span style="flex:1">📱 ${L('புது update v'+info.versionName+' வந்திருக்கு','New update v'+info.versionName+' available')}</span>`;
    const btn = document.createElement('button');
    btn.type='button'; btn.textContent = L('Update செய்','Update');
    btn.setAttribute('style','background:#f5c518;color:#111;border:0;border-radius:12px;padding:12px 18px;font-weight:800;font-size:16px;min-height:48px');
    btn.onclick = () => { btn.textContent = L('Download ஆகுது…','Downloading…'); location.href = (info.apkUrl || ('/downloads/yt-cabs-'+mode+'.apk')) + '?v=' + (info.versionCode || info.versionName); };
    bar.appendChild(btn); document.body.appendChild(bar); // final37: no dismiss — update cannot be missed
  } catch {}
};
setTimeout(ytAppUpdateCheck, 1500); setInterval(ytAppUpdateCheck, 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) ytAppUpdateCheck(); });

const tripLabel = b => (b && b.tripType === 'drop') ? t('dropTaxi') : t('roundTrip');
const emptyLine = b => { // empty/pickup distance breakup (bill first, else accept-time fields)
  const km = b?.bill?.emptyKm ?? b?.emptyKm, ch = b?.bill?.emptyCharge ?? b?.emptyCharge;
  if (km == null || ch == null) return '';
  return L(`ஏறும் இடத்திற்கு வாகனம் வந்த தூரம் ${Number(km).toFixed(1)} km (முதல் ${settings.emptyFreeKm ?? 2} km இலவசம்) · கூடுதல் கட்டணம் ₹${ch}`,
           `Pickup empty ${Number(km).toFixed(1)} km (first ${settings.emptyFreeKm ?? 2} km free) · empty charge ₹${ch}`);
};
const discountLine = b => ''; // final48: daily offer removed, never displayed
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
let histFilterDate = '', adminHistDate = '', adminCommSearch = '';
let adminCommPeriod = 'all', adminCommType = 'all';
let tripPeriod = 'all', tripSearch = '', tripStatus = 'all', tripDetailId = '';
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
  const timer = setTimeout(() => ctl.abort(), opt
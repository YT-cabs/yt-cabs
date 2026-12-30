// YT Cabs standalone frontend. Geolocation works here because the page is
// top-level (not inside an iframe) on the free-hosting subdomain.
const $ = s => document.querySelector(s);
const app = $('#app');
let lang = (() => { try { const v = localStorage.getItem('yt_lang'); return (v === 'ta' || v === 'en') ? v : 'ta'; } catch { return 'ta'; } })(); // final59 lang whitelist ta|en only
let view = (window.__ytView === 'driver' || window.__ytView === 'admin') ? window.__ytView : 'book'; // tab tapped before app.js finished loading
// final29: each APK shows ONLY its own view. Customer APK = book only,
// Driver APK = driver only, Admin APK = admin only; other bottom tabs
// hidden and view locked. Website (no app marker) keeps all 3 tabs.
// App marker = ?app= param or YTCabsApp UA (old APKs have both); a bare
// ?mode= on the website does NOT lock (website keeps all tabs).
const ytApkUa = /YTCabsApp\/[\d.]+\s+(driver|customer|admin)/.test(navigator.userAgent); // final59 APK context = APK UA only
const ytAppMode = (() => { try {
  const q = new URLSearchParams(location.search);
  const ua = (navigator.userAgent.match(/YTCabsApp\/[\d.]+\s+(driver|customer|admin)/) || [])[1] || '';
  const mode = ua || q.get('mode'); // APK role (UA) always wins over ?mode=
  if (ua) { localStorage.setItem('yt_app_mode', ua); return ua; } // final59 yt_app_mode only in APK context
  try { localStorage.removeItem('yt_app_mode'); } catch {} // web: clear any stale APK marker
  if (q.get('app') && ['driver','customer','admin'].includes(mode)) return mode; // in-memory lock only, never stored on web
  return '';
} catch { return ''; } })();
const ytLockedView = ytAppMode === 'driver' ? 'driver' : ytAppMode === 'admin' ? 'admin' : ytAppMode === 'customer' ? 'book' : '';
if (ytLockedView) view = ytLockedView;
// final40 APK parity: Android WebView has NO speechSynthesis, NO
// SpeechRecognition, ignores target=_blank/window.open, and cannot
// download data:/blob: anchors. Native bridge (YTCabsApp) provides
// TTS, mic, file save, print, share inside the APKs; website unchanged.
const ytNative = () => (window.YTCabsApp && ytAppMode) ? window.YTCabsApp : null;
// final70 busy is a COUNT, not a boolean: booking + trip payment +
// recharge share window.__ytBusyPaymentBooking (SW/bug-ai reload guard),
// and one flow finishing must never clear another flow's guard while
// its checkout is still open. Index/bug-ai read it truthily (0 = free).
let ytBusyCount = 0;
function ytBusyInc() { ytBusyCount++; window.__ytBusyPaymentBooking = ytBusyCount; }
function ytBusyDec() { ytBusyCount = Math.max(0, ytBusyCount - 1); window.__ytBusyPaymentBooking = ytBusyCount; }
function ytSaveFile(name, mime, base64) {
  const n = ytNative();
  if (n && n.saveFile) { try { return !!n.saveFile(name, mime, base64); } catch { return false; } }
  return false;
}
// Android back button: close topmost UI first, only then leave app.
// final66: no back trap — place suggestions, Help panel, drawers and
// modals each close on Back; the driver offer overlay hides on first
// Back (alert/offer stay alive, poll re-shows a NEW offer) and a second
// Back leaves the app instead of returning true forever.
let ytOfferBackHiddenId = null;
// final66: remove EVERY modal/overlay (generic showModal trip-detail /
// Admin-doc / fare-info, thanks, offer, drawers, suggestions). Used on
// logout/401 for all roles so no previous-account UI stays over login.
// CLOSE-ALL-MODALS-START (extracted by offline tests)
function closeAllModals() {
  try {
    document.querySelectorAll('.modal, .offer-modal, [data-yt-modal], #offerOverlay, .yt-overlay, .overlay, [role="dialog"], [role="alertdialog"]')
      .forEach(el => { try { if (typeof el.__ytOnDismiss === 'function') el.__ytOnDismiss(); } catch {} try { el.remove(); } catch {} });
    document.querySelectorAll('.drawer-wrap.open, .drawer.open, #drvDrawer.open, #custDrawer.open, .sheet.open')
      .forEach(el => { try { el.classList.remove('open'); } catch {} });
    document.querySelectorAll('.place-suggest').forEach(el => { try { el.hidden = true; el.innerHTML = ''; } catch {} });
    try { document.body.classList.remove('modal-open', 'drawer-open', 'no-scroll'); } catch {}
  } catch {}
  try { if (typeof renderOfferOverlay === 'function') renderOfferOverlay(null); } catch {}
  try { ytOfferBackHiddenId = null; } catch {}
}
// CLOSE-ALL-MODALS-END
window.ytBack = () => {
  const suggest = [...document.querySelectorAll('.place-suggest')].find(el => !el.hidden && el.innerHTML.trim());
  if (suggest) { suggest.hidden = true; suggest.innerHTML = ''; return true; }
  try { if (supportOpen) { supportOpen = false; try { stopSupportVoice(); } catch {} try { drawSupport(); } catch {} return true; } } catch {}
  const drawer = document.querySelector('#drvDrawer.open, #custDrawer.open, .drawer-wrap.open, .drawer.open');
  if (drawer) { drawer.classList.remove('open'); try { driverMenuOpen = false; } catch {} try { custMenuOpen = false; } catch {} return true; }
  const modals = [...document.querySelectorAll('.modal, .offer-modal, [data-yt-modal], [role="dialog"], [role="alertdialog"]')]
    .filter(el => el.id !== 'offerOverlay');
  const modal = modals[modals.length - 1];
  if (modal) {
    if (typeof modal.__ytOnDismiss === 'function') modal.__ytOnDismiss();
    if (modal.isConnected !== false && modal.remove) modal.remove();
    return true;
  }
  const offer = document.querySelector('#offerOverlay');
  if (offer && offer.style.display !== 'none') {
    ytOfferBackHiddenId = offer.dataset.offerId || 'offer';
    offer.style.display = 'none'; // hidden, not dismissed: offer stays live
    return true;
  }
  return false; // nothing open: Back leaves the app (no trap)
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
let settings = { turnstileSiteKey: '', first5Fare: 100, waitingPerHour: 70, dropMinKm: 50, emptyFreeKm: 2, customerOnlinePay: false, odometerEnabled: false, categories: null }; // final59 public whitelist only: no SOS/WhatsApp/offer/commission/rates
let lastEstimate = null; // gross/discount/net for fare info modal
let tripType = 'round'; // 'round' | 'drop' (Drop Taxi)
let vehicleCategory = 'sedan'; // 'mini' | 'sedan' | 'suv' (only Admin-enabled shown)
// pickupPos/dropPos are valid ONLY for the exact pickupPosText/dropPosText
let myPos = null, pickupPos = null, dropPos = null, pickupPosText = '', dropPosText = '', estKm = null, map = null, markers = {}, markerPos = {}, markerView = {}, markerAt = {}, mapResizeObs = null, leafletLoading = null; // markerView: owning view; markerAt: freshness
let routeLayers = [], routePts = [], routeKey = '', routeSeq = 0, routeFetch = { key: '', promise: null }; // pickup->drop road line
let routeApprox = false; // final59 OSRM fallback distance is approximate, labelled as such
let trackBooking = null, driverState = null, adminState = null, adminTab = 'today';
let adminFocusDriverId = ''; // Admin map: driver clicked in list -> map stays centred on them across 5s refresh
let wakeLock = null, watchId = null, lastOfferId = null;
let driverMenuOpen = false, custMenuOpen = false;
let custMenuSection = ''; // '' = menu options only; 'trips' = My Trips panel; 'profile' = profile edit
let custProfile = null;
let driverWalletTab = 'wallet'; // legacy: wallet panel now shows balance+recharge+history together
let driverMenuSection = ''; let driverNotifs = null; // final38 notifications list+unread // separate view: '' = options list only; else that section alone with Back // profile|wallet|trips|settings — Wallet holds balance+recharge+history together
// final64: Help generation counter — bumped on every logout/401 cleanup
// so an in-flight support-chat reply can never push/speak/cache after it.
let supportGen = 0;
let alertSoundOn = (() => { try { return localStorage.getItem('yt_alert_sound') !== 'off'; } catch { return true; } })();

// Strict language separation: Tamil mode shows only Tamil UI text,
// English mode only English (brand/proper nouns, km and ₹ excepted).
const L = (ta, en) => lang === 'ta' ? ta : en;
const T = {
  ta: { book: 'முன்பதிவு செய்', track: 'வாகனத்தைப் பார்', banner: f => `நகர எல்லைக்குள்: முதல் 5 km ${money(f)} மட்டும்!`, pickup: 'ஏறும் இடம்', drop: 'இறங்கும் இடம்', name: 'பெயர்', phone: 'கைபேசி எண்', when: 'தேதி / நேரம்', fare: 'தோராயக் கட்டணம்', allowLoc: '📍 இருப்பிடத்தை அனுமதிக்க இங்கே தட்டுங்கள்', login: 'உள்நுழை', register: 'பதிவு செய்', password: 'கடவுச்சொல்', logout: 'வெளியேறு', code: 'முன்பதிவுக் குறியீடு', waiting: 'ஓட்டுநருக்காகக் காத்திருக்கிறது…', bill: 'ரசீதைப் பதிவிறக்கு', roundTrip: '🔁 சென்று திரும்பும் பயணம்', dropTaxi: '➡️ ஒரு வழிப் பயணம்' },
  en: { book: 'Book', track: 'View cab', banner: f => `City limits: First 5 km ${money(f)} only!`, pickup: 'Pickup place', drop: 'Drop place', name: 'Name', phone: 'Mobile number', when: 'Date / Time', fare: 'Approx fare', allowLoc: '📍 Tap here to allow location', login: 'Login', register: 'Register', password: 'Password', logout: 'Logout', code: 'Booking code', waiting: 'Waiting for a driver…', bill: 'Download bill', roundTrip: '🔁 Round Trip', dropTaxi: '➡️ Drop Taxi (one way)' }
};
const t = k => T[lang][k] || k;
// final57 shell-claim: a pre-created (shell) account claimed on register/
// login may need Admin approval first. That is NOT a login: never save a
// token or enter the app; say approval is pending instead.
const claimPendingOf = r => !!(r && (r.claimPending === true || r.pendingApproval === true ||
  r.claimStatus === 'pending' || r.approvalStatus === 'pending' || r.status === 'pending_approval'));
const claimPendingMsg = () => L('✅ கோரிக்கை பதிவாகிவிட்டது. நிர்வாகி ஒப்புதல் கொடுத்த பிறகுதான் உள்நுழைய முடியும் — இப்போது உள்நுழையவில்லை. ஒப்புதலுக்காகக் காத்திருங்கள்.',
  '✅ Request recorded. You can log in only after Admin approval — you are not logged in yet. Please wait for approval.');
// final27 in-app direct APK update: old APKs load this live page, so the
// banner appears INSIDE the installed app. Tap -> downloads new APK ->
// Android install prompt. No chat/file hunting.
const ytAppUpdateCheck = async () => {
  try {
    // final70: native bridge present (YTCabsApp/YTCabsNative) = the APK's
    // own native update banner owns this; the web banner must never
    // duplicate it inside the app. Bridge-less old APKs keep the
    // UA+code-param web check below.
    if (window.YTCabsApp || window.YTCabsNative) {
      document.getElementById('yt-update-banner')?.remove();
      return;
    }
    const q = new URLSearchParams(location.search);
    const ua = (navigator.userAgent.match(/YTCabsApp\/([\d.]+)\s+(driver|customer|admin)/) || []);
    // final49: installed version from native bridge / code param is truth.
    // Old APKs hardcoded app=4.0 in URL+UA, so banner repeated after update.
    let bridgeCode = 0, bridgeName = '';
    try { bridgeCode = Number(window.YTCabsApp?.getAppVersionCode?.() || 0); bridgeName = String(window.YTCabsApp?.getAppVersionName?.() || ''); } catch {}
    const curCode = bridgeCode || Number(q.get('code') || 0);
    const curName = bridgeName;
    // No trustworthy code (old APK hardcodes app=4.0): native banner in
    // the APK already checks BuildConfig correctly, so web stays silent
    // instead of repeating a false popup after a successful update.
    const mode = ua[2] || ''; // final59 APK UA only (yt_app_mode never trusted on web)
    if (!curCode || !['driver','customer','admin'].includes(mode)) return; // browser/PWA: no banner
    const r = await fetch('/api/app-version', { cache: 'no-store', credentials: 'same-origin', headers: { 'X-YT-Req': '1' } });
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
    bar.innerHTML = `<span style="flex:1">📱 ${esc(L('புது update v'+info.versionName+' வந்திருக்கு','New update v'+info.versionName+' available'))}</span>`;
    const btn = document.createElement('button');
    btn.type='button'; btn.textContent = L('Update செய்','Update');
    btn.setAttribute('style','background:#f5c518;color:#111;border:0;border-radius:12px;padding:12px 18px;font-weight:800;font-size:16px;min-height:48px');
    btn.onclick = () => { btn.textContent = L('Download ஆகுது…','Downloading…'); const apk = /^\/downloads\/yt-cabs-(customer|driver|admin)\.apk$/.test(info.apkUrl || '') ? info.apkUrl : '/downloads/yt-cabs-' + mode + '.apk'; location.href = apk + '?v=' + encodeURIComponent(info.versionCode || info.versionName); }; // final59 same-origin APK only
    bar.appendChild(btn); document.body.appendChild(bar); // final37: no dismiss — update cannot be missed
  } catch {}
};
setTimeout(ytAppUpdateCheck, 1500); setInterval(ytAppUpdateCheck, 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) ytAppUpdateCheck(); });

const tripLabel = b => (b && b.tripType === 'drop') ? t('dropTaxi') : t('roundTrip');
const emptyLine = b => { // empty/pickup distance breakup (bill first, else accept-time fields)
  const km = b?.bill?.emptyKm ?? b?.emptyKm, ch = b?.bill?.emptyCharge ?? b?.emptyCharge;
  if (km == null || ch == null) return '';
  return L(`ஏறும் இடத்திற்கு வாகனம் வந்த தூரம் ${Number(km).toFixed(1)} km (முதல் ${num(settings.emptyFreeKm ?? 2, 2)} km இலவசம்) · கூடுதல் கட்டணம் ${money(ch)}`,
           `Pickup empty ${Number(km).toFixed(1)} km (first ${num(settings.emptyFreeKm ?? 2, 2)} km free) · empty charge ${money(ch)}`);
};
const discountLine = b => ''; // final49: daily offer removed, never displayed
// Offer empty-travel fields: server sends emptyKm/emptyCharge (older
// offerEmptyKm/offerEmptyCharge still accepted as fallback).
const offerEmpty = o => { const km = o?.emptyKm ?? o?.offerEmptyKm, ch = o?.emptyCharge ?? o?.offerEmptyCharge;
  return km == null ? null : { km: Number(km) || 0, charge: Number(ch) || 0 }; };
// Toll/parking proof flags: receipt available + customer confirmed,
// per charge. Sent on trip end (driver) and Admin booking edit.
const tollParkFlag = (b, k) => !!(b?.bill?.[k] ?? b?.[k]);
const tollParkFlagsHtml = (prefix, src) => `
    <label class="row" style="align-items:flex-start;gap:8px"><input type="checkbox" id="${prefix}TollReceipt" style="width:auto;margin-top:4px"${tollParkFlag(src, 'tollReceipt') ? ' checked' : ''}><span>🧾 ${L('சுங்க ரசீது உள்ளது', 'Toll receipt available')}</span></label>
    <label class="row" style="align-items:flex-start;gap:8px"><input type="checkbox" id="${prefix}TollCustConfirm" style="width:auto;margin-top:4px"${tollParkFlag(src, 'tollCustomerConfirmed') ? ' checked' : ''}><span>✅ ${L('சுங்கத்தை வாடிக்கையாளர் உறுதி செய்தார்', 'Toll confirmed by customer')}</span></label>
    <label class="row" style="align-items:flex-start;gap:8px"><input type="checkbox" id="${prefix}ParkReceipt" style="width:auto;margin-top:4px"${tollParkFlag(src, 'parkingReceipt') ? ' checked' : ''}><span>🧾 ${L('நிறுத்த ரசீது உள்ளது', 'Parking receipt available')}</span></label>
    <label class="row" style="align-items:flex-start;gap:8px"><input type="checkbox" id="${prefix}ParkCustConfirm" style="width:auto;margin-top:4px"${tollParkFlag(src, 'parkingCustomerConfirmed') ? ' checked' : ''}><span>✅ ${L('நிறுத்தக் கட்டணத்தை வாடிக்கையாளர் உறுதி செய்தார்', 'Parking confirmed by customer')}</span></label>`;
const tollParkFlagsRead = prefix => ({
  tollReceipt: !!document.getElementById(prefix + 'TollReceipt')?.checked,
  tollCustomerConfirmed: !!document.getElementById(prefix + 'TollCustConfirm')?.checked,
  parkingReceipt: !!document.getElementById(prefix + 'ParkReceipt')?.checked,
  parkingCustomerConfirmed: !!document.getElementById(prefix + 'ParkCustConfirm')?.checked,
});
const tollParkFlagNote = (b, kind) => {
  const bits = [tollParkFlag(b, kind + 'Receipt') ? L('ரசீது உள்ளது', 'receipt') : '',
    tollParkFlag(b, kind + 'CustomerConfirmed') ? L('வாடிக்கையாளர் உறுதி', 'customer confirmed') : ''].filter(Boolean);
  return bits.length ? ' (' + bits.join(' · ') + ')' : '';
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
  return `<span class="pill on online-pill"><span>🟢 ${L('இயங்குகிறது', 'ONLINE')}${me.onlineSince ? ` · <b class="online-timer" data-online-since="${num(me.onlineSince)}" data-timer="1">${fmtClock(Date.now() - me.onlineSince)}</b>` : ''}</span>${me.todayOnlineMs != null ? `<span class="online-pill-today">⏱ ${L('இன்று மொத்தம்','Today total')} <b data-online-today="${num(me.todayOnlineMs)}" data-online-at="${Date.now()}">${fmtDur(me.todayOnlineMs)}</b></span>` : ''}</span>`;
};
const onlineDurLine = d => { // compact line under driver name (Admin Map / Drivers list)
  if (!d || (d.todayOnlineMs == null && !d.onlineSince && !d.lastOnlineAt)) return '';
  if (d.online && d.onlineSince) return `<span class="muted online-dur">⏱ ${L('இப்போது ஆன்லைன்','Online now')}: <b data-online-since="${num(d.onlineSince)}">${fmtDur(Date.now() - d.onlineSince)}</b> · ${L('இன்று மொத்தம்','Today')}: <b>${fmtDur(d.todayOnlineMs)}</b></span>`;
  return `<span class="muted online-dur">⏱ ${d.lastOnlineAt ? L('கடைசியாக ஆன்லைன்','Last online') + ': <b>' + fmtDate(d.lastOnlineAt) + '</b> IST · ' : ''}${L('இன்று மொத்தம்','Today')}: <b>${fmtDur(d.todayOnlineMs)}</b></span>`;
};
const onlineDurFull = d => { // Admin + own driver profile: current + today + total + sessions + last online
  if (!d || (d.todayOnlineMs == null && !d.onlineSince && !d.lastOnlineAt)) return '';
  return `<div class="kv"><span>⏱ ${L('ஆன்லைன் நேரம்','Online duration')}</span><b>${d.online && d.onlineSince ? L('இப்போது','Now') + ' <span data-online-since="' + num(d.onlineSince) + '">' + fmtDur(Date.now() - d.onlineSince) + '</span> · ' : ''}${L('இன்று','Today')} ${fmtDur(d.todayOnlineMs)} · ${L('மொத்தம்','Total')} ${fmtDur(d.totalOnlineMs)}</b></div>
  <div class="kv"><span>${L('ஆன்லைன் அமர்வுகள்','Online sessions')}</span><b>${L('இன்று','Today')} ${num(d.sessionsToday ?? 0)} · ${L('மொத்தம்','Total')} ${num(d.sessionsTotal ?? 0)}</b></div>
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
  <div class="row"><input type="date" class="${esc(cls)}" value="${esc(day)}">
  <button type="button" class="ghost ${esc(cls)}-quick" data-off="0">${L('இன்று', 'Today')}</button>
  <button type="button" class="ghost ${esc(cls)}-quick" data-off="-1">${L('நேற்று', 'Yesterday')}</button>
  ${day ? `<button type="button" class="ghost ${esc(cls)}-quick" data-off="">${L('எல்லாம்', 'All')}</button>` : ''}</div></div>`;
function wireHistFilter(cls, set, redraw) {
  document.querySelectorAll('.' + cls).forEach(el => el.onchange = () => { set(el.value || ''); redraw(); });
  document.querySelectorAll('.' + cls + '-quick').forEach(b => b.onclick = () => { set(b.dataset.off === '' ? '' : istDay(Date.now() + Number(b.dataset.off) * 86400000)); redraw(); });
}
const stateLabel = v => ({ pending: L('காத்திருக்கிறது', 'Pending'), approved: L('ஒப்புதல் பெற்றது', 'Approved'), rejected: L('நிராகரிக்கப்பட்டது', 'Rejected'), blocked: L('தடுக்கப்பட்டது', 'Blocked'), paid: L('செலுத்தப்பட்டது', 'Paid'), created: L('உருவாக்கப்பட்டது', 'Created'), failed: L('தோல்வி', 'Failed') }[v] || ''); // final59 whitelist
const carTypeLabel = v => { const k = ({ mini: 'Mini', sedan: 'Sedan', suv: 'SUV' })[String(v || '').toLowerCase()] || 'Sedan'; return lang === 'ta' ? ({ Mini: 'மினி', Sedan: 'செடான்', SUV: 'எஸ்யூவி' }[k]) : k; }; // final59 whitelist
const canonicalCarType = v => ({ mini: 'Mini', sedan: 'Sedan', suv: 'SUV' })[String(v || '').toLowerCase()] || 'Sedan'; // final59 canonical category
const docLabel = k => ({ profile: L('முகப்புப் படம்', 'Profile photo'), licence: L('ஓட்டுநர் உரிமம்', 'Licence'), rc: L('வாகனப் பதிவு', 'RC'), permit: L('அனுமதி', 'Permit'), insurance: L('காப்பீடு', 'Insurance'), pollution: L('மாசுக் கட்டுப்பாடு', 'Pollution') }[k] || esc(k ?? '')); // final59 escaped fallback; callers must not esc() again
const commissionViaLabel = b => b?.commissionVia === 'online-split' ? L('ஆன்லைன் பிரிவில் எடுக்கப்பட்டது, பணப்பை தரகு திரும்ப வந்தது', 'taken in online split, wallet commission refunded') : b?.commissionVia === 'wallet' ? L('பணப்பையிலிருந்து குறைக்கப்பட்டது', 'wallet deduct') : '';
const walletNote = n => ({ 'Wallet recharge (AI auto-approved)': L('பணப்பை நிரப்பல் (தானியங்கி ஒப்புதல்)', 'Wallet recharge (AI auto-approved)'), 'Wallet recharge approved': L('பணப்பை நிரப்பல் ஒப்புதல்', 'Wallet recharge approved'), 'Trip commission': L('பயணத் தரகு', 'Trip commission'), 'Commission refund (booking deleted)': L('தரகு திரும்ப வந்தது (முன்பதிவு நீக்கப்பட்டது)', 'Commission refund (booking deleted)'), 'Commission refund (online payment)': L('தரகு திரும்ப வந்தது (ஆன்லைன் கட்டணம்)', 'Commission refund (online payment)'), 'Admin manual adjust': L('நிர்வாகி சரிசெய்தது', 'Admin manual adjust'), 'Commission refund (online split)': L('தரகு திரும்ப வந்தது (ஆன்லைன் பிரிவு)', 'Commission refund (online split)') }[n] || esc(n ?? '')); // final59 escaped fallback
// final57: new/changed passwords: >=8 chars and not spaces-only (8 spaces passed length checks before)
const newPasswordBad = (pw, min = 8) => { const p = String(pw ?? ''); return !p.trim() || p.length < min; };
const newPasswordMsg = (min = 8) => L('கடவுச்சொல் குறைந்தது ' + min + ' எழுத்துகள், வெறும் இடைவெளி மட்டும் கூடாது.', 'Password must be at least ' + min + ' characters and not only spaces.');
// ESC-SAFE-START (extracted by offline tests; keep self-contained)
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); // final59: ' too
// final59 image-src whitelist: raster data-URLs (uploaded photos), local
// blob: previews, same-origin paths only. No javascript:/data:text/
// data:image/svg+xml (scriptable), no protocol-relative/external URLs.
const safeImgSrc = v => {
  const u = String(v ?? '').trim();
  if (!u) return '';
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(u)) return u;
  if (/^blob:/i.test(u)) { try { return new URL(u).origin === location.origin ? u : ''; } catch { return ''; } }
  if (u.startsWith('//') || u.includes('\\')) return '';
  try { const url = new URL(u, location.origin); return url.origin === location.origin ? url.pathname + url.search : ''; } catch { return ''; }
};
const imgSrcAttr = v => esc(safeImgSrc(v));
// final59 numeric coercion helpers: every server number interpolated into
// HTML goes through num()/money()/idAttr() so a string payload can never
// break out of text/attribute context.
const num = (v, dflt = 0) => { const n = Number(v); return Number.isFinite(n) ? n : dflt; };
const money = v => '₹' + num(v).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const idAttr = v => esc(String(v ?? '').replace(/[^A-Za-z0-9_-]/g, ''));
const telHref = v => { const d = String(v ?? '').replace(/[^\d+]/g, ''); return /^\+?\d{5,15}$/.test(d) ? 'tel:' + d : '#'; };
const CAT_IDS = ['mini', 'sedan', 'suv'];
const catId = v => CAT_IDS.includes(String(v || '').toLowerCase()) ? String(v).toLowerCase() : '';
const sanitizeCategories = list => {
  // final62: ALWAYS merge fixed mini/sedan/suv — a missing category in
  // server/cache data shows "Price not available", never disappears.
  const byId = {};
  for (const c of (Array.isArray(list) ? list : [])) {
    const id = catId(c && c.id); if (!id) continue; // final66 duplicate IDs: LAST (authoritative) entry wins, never first
    const fare = Number(c.fare), first5 = Number(c.first5Fare);
    byId[id] = { id, name: ({ mini: 'Mini', sedan: 'Sedan', suv: 'SUV' })[id],
      enabled: c.enabled === true, seats: id === 'suv' ? 6 : 4,
      fare: Number.isFinite(fare) && fare > 0 ? fare : null,
      first5Fare: Number.isFinite(first5) && first5 > 0 ? first5 : null };
  }
  return CAT_IDS.map(id => byId[id] || { id, name: ({ mini: 'Mini', sedan: 'Sedan', suv: 'SUV' })[id],
    enabled: id === 'sedan', seats: id === 'suv' ? 6 : 4, fare: null,
    first5Fare: id === 'sedan' ? 100 : null });
};
// ESC-SAFE-END
// Remembered login: localStorage + cookie backup (iOS/private mode can drop
// one of them). Safe wrappers — storage access itself can throw.
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} }
};
const cookieGet = k => { const m = document.cookie.match(new RegExp('(?:^|;\\s*)' + k + '=([^;]+)')); return m ? decodeURIComponent(m[1]) : null; };
const cookieSet = (k, v) => { document.cookie = k + '=' + encodeURIComponent(v) + '; Path=/; Max-Age=' + (90 * 86400) + '; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : ''); }; // final59 90d, aligned with server session
const cookieDel = k => { document.cookie = k + '=; Path=/; Max-Age=0; SameSite=Lax'; };
// final59 auth storage:
// - Web (non-APK UA): cookie-only. The server sets an HttpOnly session
//   cookie; the bearer token in login JSON is DISCARDED, never stored in
//   localStorage or a JS cookie. Only a non-sensitive session flag
//   (yt_session_<role>='1') is kept so the UI knows it is logged in;
//   api() sends the cookie via credentials:'same-origin', no Authorization.
// - APK UA: bearer kept (localStorage + _bak JS cookie, 90d) because the
//   native foreground service needs it. JS backup cookie uses its OWN
//   name and never clobbers the HttpOnly yt_token_<role> cookie.
const hasSession = role => ytApkUa ? !!store.get('yt_token_' + role) || !!cookieGet('yt_token_' + role + '_bak')
  : store.get('yt_session_' + role) === '1';
const YT_ROLES = ['customer', 'driver', 'admin'];
// final66 multi-tab account switch: snapshot this tab's account signature
// per role (hash only, never a second token copy). A storage event from
// another tab whose signature differs means login/logout/account switch
// happened there: this tab must drop the old account's Help/draft/places/
// state and re-render, and must never re-save old-tab data under the new
// account (bookingDraftSave/helpCacheSave check ytAccountChanged()).
const ytSigHash = v => { let h = 5381; const t = String(v || ''); for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) >>> 0; return 'h' + h.toString(36); };
function ytSessionSig(role) {
  const base = ytApkUa ? (store.get('yt_token_' + role) || '') : (store.get('yt_session_' + role) || '');
  // Identity hash for EVERY role (never the bare session flag): a driver
  // or admin account switch in another tab changes this signature even
  // though the web flag stays the same. Hash only, no plain identity copy.
  let who = store.get('yt_id_sig_' + role) || '';
  if (!who && role === 'customer' && store.get('yt_cust_phone')) who = ytSigHash(store.get('yt_cust_phone'));
  return base || who ? ytSigHash(base + '|' + who) : '';
}
function ytSetIdentity(role, identity) {
  const v = String(identity ?? '').trim();
  if (!v) return;
  const h = ytSigHash(role + '|' + v);
  if (store.get('yt_id_sig_' + role) !== h) store.set('yt_id_sig_' + role, h);
  try { if (ytTabSigs) ytTabSigs[role] = ytSessionSig(role); } catch {}
}
const ytIdentityMatches = (role, identity) => {
  const v = String(identity ?? '').trim(), cur = store.get('yt_id_sig_' + role) || '';
  return !v || !cur || cur === ytSigHash(role + '|' + v);
};
// Session generation per role: bumped on logout/401 cleanup and on a
// fresh login, so any async refresh started under the old session can
// re-check after every await and drop its redraw/cache/offer/thanks.
let ytSessionGen = { customer: 0, driver: 0, admin: 0 };
const ytSessionCapture = role => ({ gen: ytSessionGen[role] || 0, sig: ytSessionSig(role) });
function ytSessionStill(role, cap) {
  return !!cap && (ytSessionGen[role] || 0) === cap.gen
    && ytSessionSig(role) === cap.sig && hasSession(role);
}
// final68 account-bound caches: yt_recent_places / yt_track (customer),
// yt_driver_cache (driver) and yt_help_cache_v2 (any role) carry a
// sidecar owner hash (<key>_owner). A read whose owner is not the
// CURRENT account (incl. legacy unbound entries) purges the entry, so
// account B can never see account A's places/track/driver-home/Help
// replies on a shared phone — switch without logout included. Logout
// and fresh login purge outright (below).
const ytBoundCacheOwner = role => role
  ? (store.get('yt_id_sig_' + role) || (hasSession(role) ? ytSessionSig(role) : 'guest-' + role))
  : (YT_ROLES.map(r => store.get('yt_id_sig_' + r) || (hasSession(r) ? ytSessionSig(r) : '')).join('|') || 'guest');
function ytBoundCacheDel(key) { store.del(key); store.del(key + '_owner'); }
function ytBoundCacheGet(key, role) {
  const v = store.get(key);
  if (v == null) return null;
  if (store.get(key + '_owner') !== ytBoundCacheOwner(role)) { ytBoundCacheDel(key); return null; }
  return v;
}
function ytBoundCacheSet(key, role, value) {
  try { if (typeof ytAccountChanged === 'function' && ytAccountChanged()) return false; } catch {}
  store.set(key + '_owner', ytBoundCacheOwner(role));
  store.set(key, value);
  return true;
}
function ytPurgeStaleBoundCaches() { // drop only entries not owned by the current account(s)
  ytBoundCacheGet('yt_recent_places', 'customer'); ytBoundCacheGet('yt_track', 'customer');
  ytBoundCacheGet('yt_driver_cache', 'driver'); ytBoundCacheGet('yt_help_cache_v2', null);
}
let ytTabSigs = null;
function ytSnapshotSigs() { ytTabSigs = { customer: ytSessionSig('customer'), driver: ytSessionSig('driver'), admin: ytSessionSig('admin') }; }
function ytAccountChanged() { // stored account no longer matches this tab
  if (!ytTabSigs) return false;
  return YT_ROLES.some(r => ytSessionSig(r) !== ytTabSigs[r]);
}
function clearToken(role) {
  store.del('yt_token_' + role); store.del('yt_session_' + role); store.del('yt_id_sig_' + role);
  cookieDel('yt_token_' + role + '_bak');
  if (ytApkUa) cookieDel('yt_token_' + role); // web: never touch HttpOnly cookie name from JS
  try { if (ytTabSigs) ytTabSigs[role] = ytSessionSig(role); } catch {} // final66 same-tab change is not a switch
}
// Per-role session cookies (yt_session_<role> server-side): a login for
// one role must never leave another role's flag/token behind on this
// device, and a response naming a DIFFERENT role is never saved under
// the requested role. clearOthers=false is only for verifying/renewing
// an already-established session (probe / fresh-token adoption), where
// another role's valid per-role session may legitimately coexist.
function clearOtherRoleFlags(role) {
  for (const other of YT_ROLES) if (other !== role) {
    try { cleanupRole(other); } catch { clearToken(other); } // flag + in-memory + storage, consistently
    store.set('yt_session_out_' + other, '1'); // probe must not resurrect it
  }
}
function saveToken(role, tok, respRole, clearOthers = true, identity) {
  if (!YT_ROLES.includes(role)) return false;
  if (respRole && respRole !== role) { // matching role only
    ytSessionGen[role] = (ytSessionGen[role] || 0) + 1;
    clearToken(role); store.set('yt_session_out_' + role, '1');
    try { if (ytTabSigs) ytTabSigs[role] = ytSessionSig(role); } catch {}
    return false;
  }
  const wasLoggedIn = hasSession(role);
  if (clearOthers) { // final68 fresh login: previous account's bound caches out first
    if (role === 'customer') { ytBoundCacheDel('yt_recent_places'); ytBoundCacheDel('yt_track'); }
    if (role === 'driver') ytBoundCacheDel('yt_driver_cache');
    ytBoundCacheDel('yt_help_cache_v2');
    clearOtherRoleFlags(role); // login: other roles out
  }
  store.del('yt_session_out_' + role); // fresh login clears logout tombstone
  // Fresh login (or a probe establishing a session) starts a new
  // generation: refreshes from the previous session must not redraw.
  // Mid-session token adoption (wasLoggedIn, clearOthers=false) does not.
  if (clearOthers || !wasLoggedIn) ytSessionGen[role] = (ytSessionGen[role] || 0) + 1;
  if (identity) ytSetIdentity(role, identity);
  else if (clearOthers) ytSetIdentity(role, 'login-' + Date.now() + '-' + Math.random().toString(36).slice(2)); // per-login identity, never bare flag
  if (!ytApkUa) { // web: discard bearer from login JSON, cookie-only auth
    store.del('yt_token_' + role); cookieDel('yt_token_' + role + '_bak');
    store.set('yt_session_' + role, '1');
    try { if (ytTabSigs) ytTabSigs[role] = ytSessionSig(role); } catch {} // final66
    return true;
  }
  if (tok) { store.set('yt_token_' + role, tok); cookieSet('yt_token_' + role + '_bak', tok); }
  store.set('yt_session_' + role, '1');
  try { if (ytTabSigs) ytTabSigs[role] = ytSessionSig(role); } catch {} // final66
  return true;
}
// token(): APK returns the bearer; web returns a non-secret sentinel when
// the session flag is set (truthiness checks only — api() never sends it
// as Authorization on web).
const token = role => {
  if (!ytApkUa) return hasSession(role) ? 'cookie' : null;
  let tok = store.get('yt_token_' + role);
  if (!tok) { tok = cookieGet('yt_token_' + role + '_bak'); if (tok) store.set('yt_token_' + role, tok); }
  else if (!cookieGet('yt_token_' + role + '_bak')) cookieSet('yt_token_' + role + '_bak', tok);
  return tok;
};
// final59 migration: web browsers holding an old localStorage/JS-cookie
// bearer drop it now and keep only the session flag (server cookie is
// the credential; if it is gone, the next 401 cleans up to login).
if (!ytApkUa) for (const role of ['customer', 'driver', 'admin']) {
  if (store.get('yt_token_' + role) || cookieGet('yt_token_' + role + '_bak')) {
    store.set('yt_session_' + role, '1');
    store.del('yt_token_' + role); cookieDel('yt_token_' + role + '_bak');
  }
}

// Shared per-role logout/401 cleanup — ROLE-SCOPED consistently:
// in-memory state, markers and storage of THIS role only; another
// role's session/state on the same device is untouched. Payment-
// confirming state and idempotency keys are NEVER deleted here (logout
// or 401): only server reconciliation (paid / terminal / stale) clears
// them, so a paid-but-unverified trip can never be paid a second time.
function cleanupRole(role, opts) {
  // final66 opts.keepStoredSession: account changed in ANOTHER tab — the
  // stored session/draft/places now belong to that tab's (new) account,
  // so clear only THIS tab's memory/UI, never delete the new account's
  // stored data. Plain logout/401 clears storage as before.
  const keepStored = !!(opts && opts.keepStoredSession);
  ytSessionGen[role] = (ytSessionGen[role] || 0) + 1; // in-flight refreshes of this session are now stale
  try { closeAllModals(); } catch {} // final66 ALL modals/overlays, all roles
  try { document.querySelectorAll('.yt-toast').forEach(el => el.remove()); } catch {} // final69 toasts never survive logout/switch
  const viewFor = { customer: 'book', driver: 'driver', admin: 'admin' }[role];
  Object.keys(markerPos).forEach(k => {
    if (markerView[k] === viewFor || (role === 'admin' && k.startsWith('drv'))
      || (role === 'driver' && k === 'me')
      || (role === 'customer' && ['pickup', 'drop', 'cab'].includes(k))) {
      try { removeMarker(k); } catch {}
    }
  });
  // final62: Help panel/welcome/cache cleared on EVERY role logout/401,
  // and the panel is redrawn closed (shared-phone privacy).
  // final64: invalidate any in-flight Help reply FIRST (logout/401 race):
  // sendSupport captures supportGen and drops its reply if it changed.
  try { supportGen++; } catch {}
  try { placeCache.clear(); } catch {} // final68 in-memory place cache is account-scoped too
  try { routeFetch = { key: '', promise: null }; } catch {}
  try { stopSupportVoice(); } catch {}
  try { supportMsgs = []; supportDraft = ''; supportOpen = false; supportPendingVoice = null; supportBusy = false; } catch {}
  try { document.querySelectorAll('#ytWelcome').forEach(el => el.remove()); if (typeof welcomeTimer !== 'undefined' && welcomeTimer) { clearTimeout(welcomeTimer); welcomeTimer = null; } } catch {}
  if (!keepStored) { try { ytBoundCacheDel('yt_help_cache_v2'); store.del('yt_help_cache'); } catch {} }
  try { drawSupport(); } catch {}
  if (role === 'customer') {
    try { document.querySelectorAll('.modal .thanks-popup').forEach(el => el.closest('.modal')?.remove()); } catch {}
    try { clearRouteLayers(); routePts = []; routeKey = ''; routeSeq++; } catch {}
    trackBooking = null; custProfile = null; custMenuOpen = false; custMenuSection = '';
    try { supportMsgs = []; supportDraft = ''; supportOpen = false; } catch {}
    pickupPos = null; dropPos = null; pickupPosText = ''; dropPosText = ''; estKm = null; routeApprox = false;
    tripType = 'round'; vehicleCategory = 'sedan'; draftRestored = false;
    try { thanksPopupFor = null; if (thanksPopupTimer) { clearTimeout(thanksPopupTimer); thanksPopupTimer = null; } } catch {}
    // payConfirmingIds / payOnlineIdemKeys / yt_pay_confirming /
    // yt_pay_idem deliberately kept (see header).
    if (!keepStored) { ytBoundCacheDel('yt_track'); ytBoundCacheDel('yt_recent_places'); ['yt_booking_draft','yt_cust_name','yt_cust_phone','yt_thanks_seen'].forEach(k => store.del(k)); }
    try { invalidateEstimate(); } catch {}
  }
  if (role === 'driver') {
    try { renderOfferOverlay(null); } catch {}
    try { stopAllAlert(); } catch {}
    try { clearNav(); } catch {}
    try { document.querySelectorAll('body > #drvDrawer').forEach(el => el.remove()); } catch {}
    driverState = null; driverNotifs = null; driverMenuOpen = false; driverMenuSection = '';
    lastOfferId = null; tripDetailId = ''; histFilterDate = '';
    tripPeriod = 'all'; tripSearch = ''; tripStatus = 'all';
    // rechargeConfirming / yt_rech_confirming / yt_rech_idem kept.
    try { rechargeInFlight = false; window.__rechAmtDraft = ''; } catch {}
    try { driverFormCache = {}; } catch {}
    try { syncBubbleOnline(false); } catch {}
    try { stopWatch(); } catch {}
    if (!keepStored) { ytBoundCacheDel('yt_driver_cache'); store.del('yt_driver_online'); }
  }
  if (role === 'admin') {
    adminState = null; adminFocusDriverId = ''; adminTab = 'today';
    adminHistDate = ''; adminCommSearch = ''; adminCommPeriod = 'all'; adminCommType = 'all';
    try { adminFormCache = {}; adminDirty.clear(); adminClearKeys.clear(); adminNotice = ''; adminEditDriverId = ''; adminEditCustomerId = ''; adminBookingDetailId = ''; } catch {}
    try { adminDocsCache = {}; } catch {}
  }
  if (!keepStored) clearToken(role);
  else { try { if (ytTabSigs) ytTabSigs[role] = ytSessionSig(role); } catch {} }
}
// final66 multi-tab: login/logout/account-switch in another tab.
// STORAGE-SWITCH-START (extracted by offline tests)
function handleStorageAccountChange(e) {
  try {
    const key = e && e.key;
    if (key && !/^yt_(token|session|session_out|id_sig)_(customer|driver|admin)$/.test(key)
        && key !== 'yt_cust_phone' && key !== 'yt_cust_name') return false;
    if (!ytTabSigs) { ytSnapshotSigs(); return false; }
    const changed = YT_ROLES.filter(r => ytSessionSig(r) !== ytTabSigs[r]);
    if (!changed.length) return false;
    for (const role of changed) {
      try { cleanupRole(role, { keepStoredSession: true }); } catch {}
    }
    // places/draft inputs of the old account must not survive in memory
    try { pickupPos = null; dropPos = null; pickupPosText = ''; dropPosText = ''; estKm = null; } catch {}
    try { closeAllModals(); } catch {}
    ytSnapshotSigs(); // this tab now belongs to the stored account
    try { ytPurgeStaleBoundCaches(); } catch {} // final68 A's caches never survive into B
    try { render(); } catch {}
    try { drawSupport(); } catch {}
    return true;
  } catch { return false; }
}
try { window.addEventListener('storage', handleStorageAccountChange); } catch {}
// STORAGE-SWITCH-END
async function logoutRole(role, renderFn) {
  // final59: local clear FIRST (UI logged out immediately, nothing of the
  // old session left on screen/storage), then notify the server. The
  // HttpOnly cookie is still sent with the notify (JS cannot clear it);
  // on APK the captured bearer is passed explicitly. A logout tombstone
  // stops the cookie-probe resurrecting the session if notify fails.
  const bearer = ytApkUa ? token(role) : null;
  cleanupRole(role);
  clearOtherRoleFlags(role); // logout: no other role flag left behind either
  store.set('yt_session_out_' + role, '1');
  if (renderFn) renderFn();
  try { closeAllModals(); } catch {} // final66 nothing over the login screen
  const auth = bearer ? { authToken: bearer } : {};
  if (role === 'driver') { try { await api('/api/driver/offline', { body: {}, ...auth }); } catch {} }
  try { await api('/api/logout', { body: { role }, ...auth }); } catch {}
}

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
    const appMode = (/YTCabsApp\/driver/.test(navigator.userAgent) ? 'driver' : /YTCabsApp\/customer/.test(navigator.userAgent) ? 'customer' : /YTCabsApp\/admin/.test(navigator.userAgent) ? 'admin' : ''); // final59 APK UA only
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
    fetch('/api/device-ping', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-YT-Req': '1' },
      body: JSON.stringify({ flavor: appMode || 'web', installId, versionName: appMode ? '' : 'web',
        model: (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '',
        platform: navigator.userAgent.slice(0, 80), ...idn }) }).catch(() => {});
  } catch {}
}

async function api(path, opts = {}, role) {
  const cap = role && YT_ROLES.includes(role) ? ytSessionCapture(role) : null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), opts.timeoutMs || 12000); // never hang forever
  let r, j;
  try {
    const bearer = opts.authToken || (role && ytApkUa ? token(role) : null); // final59 web: cookie-only, no Authorization
    r = await fetch(path, { method: opts.body ? 'POST' : 'GET', cache: 'no-store', credentials: 'same-origin', signal: ctl.signal, headers: { 'Content-Type': 'application/json', 'X-Lang': lang, 'X-YT-Req': '1', ...(role && YT_ROLES.includes(role) ? { 'X-YT-Role': role } : {}), ...(bearer ? { Authorization: 'Bearer ' + bearer } : {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined }); // X-YT-Role picks the per-role session cookie
    j = await r.json().catch(() => ({})); // timeout also covers a stalled body
  } catch (e) {
    const err = new Error(L('பதில் வரவில்லை — இணையத்தைச் சரிபார்த்து மீண்டும் முயலுங்கள்', 'No reply from server — check connection and try again'));
    err.status = 0; throw err;
  } finally { clearTimeout(timer); }
  if (!r.ok) { const err = new Error(j.error || L('ஏதோ தவறு நடந்தது — மீண்டும் முயலுங்கள்', 'Something went wrong — please try again')); err.status = r.status; err.code = j.code || ''; err.radiusKm = j.radiusKm || null;
    // Wrong-current-password routes answer 401/403 for the PASSWORD,
    // not an expired session: never log the user out for a typo there.
    const wrongPasswordRoute = /\/api\/(customer|driver)\/profile-update\b|\/api\/driver\/(payout-account|bank-link)\b/.test(path);
    if (r.status === 401 && role && hasSession(role) && !wrongPasswordRoute && ytSessionStill(role, cap)) { try { cleanupRole(role); } catch {} } // stale 401 never kills a newer login
    throw err; }
  // Adopt a fresh bearer token the server returns mid-session (sliding
  // renewal): APK stores it for the matching role only; web discards it
  // (cookie-only). Either way it never rides into app state/DOM.
  if (j && typeof j === 'object' && 'token' in j) {
    if (role && ytApkUa && j.token && ytSessionStill(role, cap)) saveToken(role, j.token, j.role, false);
    delete j.token;
  }
  return j;
}
function pickedFile(input) { // Take Photo (capture) input wins, else Choose File input
  if (!input) return null;
  const cam = document.getElementById(input.id + 'Cam');
  return (cam && cam.files && cam.files[0]) || (input.files && input.files[0]) || null;
}
function fileToDataUrl(input) {
  return new Promise((res, rej) => {
    const f = pickedFile(input); if (!f) return res('');
    if (!/^image\//.test(f.type)) return rej(new Error(L('❌ இது படம் இல்லை. புகைப்படம் (JPG/PNG) மட்டும் தேர்ந்தெடுங்கள்.', '❌ This is not an image. Please choose a photo (JPG/PNG) only.')));
    if (f.size > 15 * 1024 * 1024) return rej(new Error(L('❌ படம் மிகப் பெரிது (15 MB-க்கு மேல்). சிறிய படம் தேர்ந்தெடுங்கள்.', '❌ Photo is too large (over 15 MB). Please choose a smaller photo.')));
    const done = () => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error(L('❌ படத்தைப் படிக்க முடியவில்லை. மீண்டும் தேர்ந்தெடுங்கள்.', '❌ Could not read the photo. Please choose it again.'))); r.readAsDataURL(f); };
    // Compress phone photos so uploads never fail on size
    if (f.size < 150000) return done();
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => { try {
      const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', 0.82));
    } catch { URL.revokeObjectURL(url); done(); } };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error(L('❌ இந்தப் படத்தைத் திறக்க முடியவில்லை. வேறு படம் தேர்ந்தெடுங்கள்.', '❌ Could not open this photo. Please choose another photo.'))); };
    img.src = url;
  });
}
// Styled Take Photo (camera) + Choose File fallback for every photo upload.
// iPhone Safari shows only "Choose File" without capture="environment".
function photoField(id) {
  const safeId = idAttr(id); // internal ids only; never raw into attributes
  return `<div class="photo-field"><label class="photo-btn" for="${safeId}Cam">📷 ${L('புகைப்படம் எடு', 'Take Photo')}</label><input id="${safeId}Cam" class="photo-input" type="file" accept="image/*" capture="environment"><label class="photo-btn photo-ghost" for="${safeId}">🖼 ${L('படத்தைத் தேர்ந்தெடு', 'Choose File')}</label><input id="${safeId}" class="photo-input" type="file" accept="image/*"><span class="photo-name" id="${safeId}Name"></span></div>`;
}
document.addEventListener('change', e => {
  if (!e.target.classList || !e.target.classList.contains('photo-input')) return;
  const base = e.target.id.replace(/Cam$/, ''), nameEl = document.getElementById(base + 'Name');
  if (nameEl && e.target.files && e.target.files[0]) {
    const f = e.target.files[0];
    if (/^image\//.test(f.type)) { const u = URL.createObjectURL(f); nameEl.innerHTML = `<img class="photo-preview" src="${imgSrcAttr(u)}" alt=""> ✅ ` + esc(f.name); }
    else nameEl.textContent = '❌ ' + L('இது படம் இல்லை — புகைப்படம் தேர்ந்தெடுங்கள்', 'Not an image — choose a photo');
  }
});
function getLocation(cb, attempt, guard) { // must be called from a tap; final68 guard = session still-check
  const still = () => !guard || guard();
  if (!navigator.geolocation) return alert(L('இந்தக் கைபேசியில் இருப்பிட வசதி இல்லை', 'GPS not supported on this phone'));
  navigator.geolocation.getCurrentPosition(p => { if (!still()) return; myPos = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy || null, speed: p.coords.speed, heading: p.coords.heading }; cb && cb(myPos); },
    e => {
      if (!still()) return; // final68 no retry/alert under next account
      // final35: in the APK the first call can race the Android permission
      // dialog and fail code 1 even though permission was just turned ON.
      // Retry twice quietly before telling the customer it is blocked.
      if (e && e.code === 1 && (attempt || 0) < 2) {
        setTimeout(() => { if (still()) getLocation(cb, (attempt || 0) + 1, guard); }, 1800);
        return;
      }
      alert(L('இருப்பிடம் தடுக்கப்பட்டுள்ளது. கைபேசி அமைப்பில் இருப்பிடத்தை இயக்கி, இந்தப் பக்கத்திற்கு அனுமதி கொடுங்கள்.', 'Location is blocked. Turn on Location in phone Settings and allow it for this page.'));
    }, { enableHighAccuracy: true, timeout: 15000 });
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
  const nomParams = new URLSearchParams({ format: 'jsonv2', limit: '12', countrycodes: 'in',
    viewbox, bounded: '0', addressdetails: '1', dedupe: '1', 'accept-language': lang, q });
  const phoParams = new URLSearchParams({ q, limit: '10', lang: 'en' });
  if (anchor) { phoParams.set('lat', anchor.lat); phoParams.set('lon', anchor.lng); }
  const [nom, pho] = await Promise.all([
    fetchPlacesJson('https://nominatim.openstreetmap.org/search?' + nomParams, signal),
    fetchPlacesJson('https://photon.komoot.io/api/?' + phoParams, signal)]);
  if (signal && signal.aborted) throw new DOMException('aborted', 'AbortError');
  let results = [];
  for (const x of (Array.isArray(nom) ? nom : [])) {
    const a = x.address || {};
    const name = x.name || String(x.display_name || '').split(',')[0];
    const parts = [a.suburb || a.neighbourhood || a.village || a.town || a.city, a.city || a.town,
      a.state_district || a.county, a.state].filter(Boolean);
    results.push({ name, label: [name, ...parts].filter((v, i, arr) => arr.indexOf(v) === i).slice(0, 4).join(', '),
      sub: parts.filter(v => normPlace(v) !== normPlace(name)).slice(0, 3).join(', '),
      lat: +x.lat, lng: +x.lon, type: x.type || x.addresstype, state: a.state || '',
      importance: +x.importance || 0, osmId: x.osm_type && x.osm_id ? x.osm_type + x.osm_id : '' });
  }
  for (const f of ((pho && pho.features) || [])) {
    const p = f.properties || {}, c = (f.geometry || {}).coordinates || [];
    if (p.countrycode && p.countrycode !== 'IN') continue;
    const name = p.name || p.street || p.city; if (!name) continue;
    const parts = [p.district, p.city, p.county, p.state].filter(Boolean);
    results.push({ name, label: [name, ...parts].filter((v, i, arr) => arr.indexOf(v) === i).slice(0, 4).join(', '),
      sub: parts.filter(v => normPlace(v) !== normPlace(name)).slice(0, 3).join(', '),
      lat: +c[1], lng: +c[0], type: p.osm_value || p.type, state: p.state || '',
      importance: 0.35, osmId: p.osm_type && p.osm_id ? String(p.osm_type).toLowerCase() + p.osm_id : '' });
  }
  results = results.filter(x => x.label && Number.isFinite(x.lat) && Number.isFinite(x.lng));
  if (!results.length && !/tamil nadu/i.test(q)) { // last resort: TN-qualified retry
    nomParams.set('q', q + ', Tamil Nadu, India');
    const retry = await fetchPlacesJson('https://nominatim.openstreetmap.org/search?' + nomParams, signal);
    for (const x of (Array.isArray(retry) ? retry : [])) {
      const name = x.name || String(x.display_name || '').split(',')[0];
      results.push({ name, label: String(x.display_name || name).split(',').slice(0, 4).join(',').trim(), sub: '',
        lat: +x.lat, lng: +x.lon, type: x.type, state: (x.address || {}).state || '', importance: +x.importance || 0, osmId: '' });
    }
    results = results.filter(x => x.label && Number.isFinite(x.lat));
  }
  const ranked = rankPlaces(results, q, anchor);
  if (placeCache.size > 100) placeCache.clear();
  placeCache.set(cacheKey, { at: Date.now(), results: ranked });
  return ranked;
}
async function geocode(q) { try { const r = await searchPlaces(q); return r[0] ? { lat: r[0].lat, lng: r[0].lng } : null; } catch { return null; } }
function recentPlaces() { try { const v = JSON.parse(ytBoundCacheGet('yt_recent_places', 'customer') || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
function rememberPlace(r) {
  try { if (typeof ytAccountChanged === 'function' && ytAccountChanged()) return; } catch {} // final66
  const list = [{ name: r.name, label: r.label, sub: r.sub || '', lat: r.lat, lng: r.lng },
    ...recentPlaces().filter(x => normPlace(x.label) !== normPlace(r.label))].slice(0, 5);
  ytBoundCacheSet('yt_recent_places', 'customer', JSON.stringify(list)); // final68 bound to this account, this phone only
}
function wirePlaceAutocomplete(kind) { // kind: 'pickup' | 'drop' — identical behaviour for both
  const input = $('#' + kind), list = $('#' + kind + 'Suggest');
  if (!input || !list) return;
  let timer = null, seq = 0, ctl = null;
  const hide = () => { list.hidden = true; list.innerHTML = ''; };
  const anchorFor = () => kind === 'drop' ? (pickupPos || myPos) : (myPos || dropPos);
  const showResults = (results, recent) => {
    list.hidden = false;
    list.innerHTML = (recent ? `<div class="place-note">🕘 ${L('சமீபத்திய இடங்கள்', 'Recent places')}</div>` : '')
      + results.map((r, i) => `<button type="button" class="place-item" data-i="${num(i)}">📍 <b>${esc(r.name)}</b><span>${esc(r.sub || r.label)}${r.distKm != null ? ' · ' + (num(r.distKm) < 1 ? Math.round(num(r.distKm) * 1000) + ' m' : num(r.distKm).toFixed(num(r.distKm) < 10 ? 1 : 0) + ' km') : ''}</span></button>`).join('');
    list.querySelectorAll('.place-item').forEach(btn => btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      const r = results[+btn.dataset.i];
      input.value = r.label;
      if (kind === 'pickup') { pickupPos = { lat: num(r.lat), lng: num(r.lng) }; pickupPosText = String(r.label || '').trim(); } else { dropPos = { lat: num(r.lat), lng: num(r.lng) }; dropPosText = String(r.label || '').trim(); }
      rememberPlace(r); invalidateEstimate(); estKm = null; bookingDraftSave(); // place-select: draft with coords
      setMarker(kind, { lat: r.lat, lng: r.lng }, kind === 'pickup' ? t('pickup') : t('drop'));
      mapUserInteracted = false; hideMapRecenterBtn(); if (pickupPos && dropPos) refreshMapSize(true, true); else if (map) mapMove(() => map.setView([r.lat, r.lng], 13), true); // final68 explicit selection recenters
      hide(); updateFare();
    }));
  };
  input.addEventListener('focus', () => { // Google-style: recent places before typing
    if (input.value.trim().length < 3 && recentPlaces().length) showResults(recentPlaces(), true);
  });
  input.addEventListener('input', () => {
    if (kind === 'pickup') { pickupPos = null; pickupPosText = ''; } else { dropPos = null; dropPosText = ''; } // typed text no longer matches old coords
    fareSeq++; invalidateEstimate(); // final59 central stale-fare clear
    removeMarker(kind); // old marker + route line must not stay for a changed place
    estKm = null;
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 3) { if (recentPlaces().length) showResults(recentPlaces(), true); else hide(); return; }
    list.hidden = false;
    list.innerHTML = `<div class="place-note">${L('இடம் தேடுகிறோம்…', 'Searching places…')}</div>`;
    timer = setTimeout(async () => { // debounce: search only after typing pauses
      const mySeq = ++seq;
      const placeCap = ytSessionCapture('customer'); // final68
      if (ctl) ctl.abort(); ctl = new AbortController();
      try {
        const results = await searchPlaces(q, ctl.signal, anchorFor());
        if (mySeq !== seq || input.value.trim() !== q || !input.isConnected
            || (ytSessionGen.customer || 0) !== placeCap.gen || ytSessionSig('customer') !== placeCap.sig) return; // stale response / logout-switch
        if (!results.length) { list.innerHTML = `<div class="place-note">${L('இடம் கிடைக்கவில்லை — வேறு பெயரை முயலுங்கள்', 'No place found — try another name')}</div>`; return; }
        showResults(results, false);
      } catch (e) { if (e.name !== 'AbortError' && mySeq === seq && input.isConnected && (ytSessionGen.customer || 0) === placeCap.gen) list.innerHTML = `<div class="place-note">${L('தேடல் வேலை செய்யவில்லை — இணையத்தைச் சரிபாருங்கள்', 'Search failed — check connection')}</div>`; }
    }, 350);
  });
  input.addEventListener('blur', () => setTimeout(hide, 200));
}
// ---- Pickup -> drop route line on the map ----
// The road geometry comes from the same free OSRM call that measures the
// fare distance (overview=full + geojson), so no extra service/key. A bold
// straight line is drawn the moment both places are known, then replaced by
// the real road shape; if OSRM fails the straight line stays visible.
const routeKeyFor = (a, b) => [a.lat, a.lng, b.lat, b.lng].map(n => (+n).toFixed(5)).join(',');
function clearRouteLayers() {
  if (map) routeLayers.forEach(l => { try { map.removeLayer(l); } catch {} });
  routeLayers = [];
}
function clearRouteLine() { clearRouteLayers(); routePts = []; routeKey = ''; routeSeq++; }
function drawRouteLine() {
  clearRouteLayers();
  if (!map || !Leaf()) return;
  if (markerView.pickup !== view || markerView.drop !== view) return; // final59 ownership
  const a = markerPos.pickup, b = markerPos.drop;
  if (!a || !b) return;
  const pts = (routeKey === routeKeyFor(a, b) && routePts.length >= 2) ? routePts : [[a.lat, a.lng], [b.lat, b.lng]];
  const casing = Leaf().polyline(pts, { color: '#111111', weight: 8, opacity: 0.92, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(map);
  const core = Leaf().polyline(pts, { color: '#f5c518', weight: 4.5, opacity: 1, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(map);
  routeLayers = [casing, core];
  Object.values(markers).forEach(m => { try { m.bringToFront && m.bringToFront(); } catch {} }); // markers above the line
}
function fetchRoute(a, b, withSteps) { // shared fare km + map line + nav steps (OSRM free)
  const key = routeKeyFor(a, b) + (withSteps ? ':steps' : '');
  if (routeFetch.key === key && routeFetch.promise) return routeFetch.promise;
  const promise = (async () => {
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 7000);
      const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${num(a.lng)},${num(a.lat)};${num(b.lng)},${num(b.lat)}?overview=full&geometries=geojson&steps=true`, { signal: ctl.signal });
      clearTimeout(to);
      const j = await r.json(); const rt = j.routes && j.routes[0];
      if (rt) {
        const pts = (rt.geometry && rt.geometry.coordinates || []).map(c => [c[1], c[0]]).filter(c => isFinite(c[0]) && isFinite(c[1]));
        const steps = ((rt.legs && rt.legs[0] && rt.legs[0].steps) || []).map(st => ({
          type: st.maneuver && st.maneuver.type || '', modifier: st.maneuver && st.maneuver.modifier || '',
          name: st.name || '', dist: st.distance || 0, dur: st.duration || 0,
          loc: st.maneuver && st.maneuver.location ? [st.maneuver.location[1], st.maneuver.location[0]] : [b.lat, b.lng] }));
        return { km: rt.distance / 1000, dur: rt.duration || 0, steps, pts: pts.length >= 2 ? pts : [[a.lat, a.lng], [b.lat, b.lng]] };
      }
    } catch {}
    const R = 6371, rad = x => x * Math.PI / 180;
    const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
    const fkm = 2 * R * Math.asin(Math.sqrt(h)) * 1.3; return { km: fkm, dur: fkm / 30 * 3600, steps: [], pts: [[a.lat, a.lng], [b.lat, b.lng]], approx: true }; // final59 fallback ETA ~30km/h, approx-labelled
  })();
  routeFetch = { key, promise };
  return promise;
}
async function routeKm(a, b) { return (await fetchRoute(a, b)).km; }
function ensurePickupDropRoute() {
  const a = markerPos.pickup, b = markerPos.drop;
  if (!a || !b || markerView.pickup !== view || markerView.drop !== view) { clearRouteLayers(); return; } // final57 route only for current view's pair
  const key = routeKeyFor(a, b);
  if (key !== routeKey) { // new pair: straight line NOW, road shape when it lands
    routeKey = key; routePts = [[a.lat, a.lng], [b.lat, b.lng]];
    const seq = ++routeSeq;
    const routeGens = YT_ROLES.map(r => ytSessionGen[r] || 0).join(','); // final68
    fetchRoute(a, b).then(rt => {
      if (seq !== routeSeq || routeKey !== key) return; // pair changed meanwhile
      if (YT_ROLES.map(r => ytSessionGen[r] || 0).join(',') !== routeGens) return; // logout/switch meanwhile
      if (markerView.pickup !== view || markerView.drop !== view) return;
      routePts = rt.pts; drawRouteLine(); refreshMapSize(true); // fit whole road + both markers (only if user has not moved map)
    }).catch(() => {});
  }
  drawRouteLine();
}
// ---- final37 turn-by-turn navigation (arrow/banner/text ONLY, no voice) ----
// Driver->pickup after Accept, pickup->drop after Start. OSRM steps free.
// Cab marker snapped to road, heading from segment, map follows GPS,
// next-turn banner, remaining km/ETA, off-route re-route.
let navState = null, navLayers = [], navFollow = true, navLastFetch = 0, navScrolledFor = null;
function navArrow(step) {
  if (!step) return '⬆️';
  const m = step.modifier || '', t = step.type || '';
  if (t === 'arrive') return '🏁';
  if (t === 'roundabout' || t === 'rotary' || t === 'roundabout turn') return '🔄';
  if (m.includes('uturn')) return '↩️';
  if (m === 'sharp left' || m === 'left') return '⬅️';
  if (m === 'slight left') return '↖️';
  if (m === 'sharp right' || m === 'right') return '➡️';
  if (m === 'slight right') return '↗️';
  return '⬆️';
}
function navInstruction(step, destLabel) {
  if (!step) return destLabel;
  const m = step.modifier || '', t = step.type || '', road = step.name ? ' · ' + step.name : '';
  if (t === 'arrive') return L('இடம் வந்துவிட்டது: ', 'Arrived: ') + destLabel;
  if (t === 'roundabout' || t === 'rotary') return L('சுற்றுவட்டத்தில் செல்லுங்கள்', 'Go through the roundabout') + road;
  if (m.includes('uturn')) return L('பின்னோக்கித் திரும்புங்கள் (U-turn)', 'Make a U-turn') + road;
  if (m.includes('left')) return L('இடது பக்கம் திரும்புங்கள்', 'Turn left') + road;
  if (m.includes('right')) return L('வலது பக்கம் திரும்புங்கள்', 'Turn right') + road;
  if (t === 'depart') return L('புறப்படுங்கள்', 'Head out') + road;
  if (t === 'merge') return L('சாலையில் இணையுங்கள்', 'Merge') + road;
  if (t === 'fork') return L('பிரிவில் செல்லுங்கள்', 'Keep at the fork') + road;
  if (t === 'end of road') return L('சாலை முடிவில் திரும்புங்கள்', 'Turn at end of road') + road;
  return L('நேராகச் செல்லுங்கள்', 'Continue straight') + road;
}
function navFmtDist(m) { return m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.max(10, Math.round(m / 10) * 10) + ' m'; }
function snapToPts(pos, pts) { // nearest point on polyline + cumulative metres
  if (!pts || pts.length < 2) return null;
  let best = null, cum = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = { lat: pts[i][0], lng: pts[i][1] }, b = { lat: pts[i + 1][0], lng: pts[i + 1][1] };
    const segLen = havKm(a, b) * 1000;
    const dx = b.lng - a.lng, dy = b.lat - a.lat;
    const t = (dx || dy) ? Math.max(0, Math.min(1, ((pos.lng - a.lng) * dx + (pos.lat - a.lat) * dy) / (dx * dx + dy * dy))) : 0;
    const sp = { lat: a.lat + dy * t, lng: a.lng + dx * t };
    const d = havKm(pos, sp) * 1000;
    if (!best || d < best.off) best = { lat: sp.lat, lng: sp.lng, off: d, cum: cum + segLen * t, heading: bearingDeg(a, b) };
    cum += segLen;
  }
  if (best) best.total = cum;
  return best;
}
function clearNav() {
  navState = null;
  if (map) navLayers.forEach(l => { try { map.removeLayer(l); } catch {} });
  navLayers = [];
  const b = document.getElementById('navBanner'); if (b) b.remove();
}
function drawNavLine() {
  if (map) navLayers.forEach(l => { try { map.removeLayer(l); } catch {} });
  navLayers = [];
  if (!map || !Leaf() || !navState || navState.pts.length < 2) return;
  const casing = Leaf().polyline(navState.pts, { color: '#111111', weight: 9, opacity: 0.92, lineCap: 'round', lineJoin: 'round', interactive: false, pane: 'navPane' }).addTo(map);
  const core = Leaf().polyline(navState.pts, { color: '#1a73e8', weight: 5, opacity: 1, lineCap: 'round', lineJoin: 'round', interactive: false, pane: 'navPane' }).addTo(map);
  navLayers = [casing, core];
  Object.values(markers).forEach(m => { try { m.bringToFront && m.bringToFront(); } catch {} });
}
function navBannerHtml(arrow, distTxt, instr, remainTxt, dest) {
  // final42: compact chip INSIDE map top, small arrow, km+ETA one line
  return `<div style="display:flex;gap:8px;align-items:center">
    <div style="font-size:26px;line-height:1;flex:none">${esc(arrow)}</div>
    <div style="flex:1;min-width:0;line-height:1.25"><div style="font-size:14px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(distTxt)} · ${esc(instr)}</div>
    <div style="font-size:12.5px;opacity:.9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(remainTxt)}${dest ? ' · ' + esc(dest) : ''}</div></div>
    <button type="button" id="navFollowBtn" aria-label="${L('பின்தொடர்', 'Follow')}" aria-pressed="${navFollow && !mapUserInteracted}" style="flex:none;background:${navFollow && !mapUserInteracted ? '#f5c518' : '#fff'};color:#111;border:0;border-radius:8px;padding:6px 8px;font-weight:800;font-size:13px">🧭</button>
    <a href="geo:${num(navState.dest.lat)},${num(navState.dest.lng)}?q=${num(navState.dest.lat)},${num(navState.dest.lng)}" style="text-decoration:none;flex:none"><button type="button" aria-label="${L('வரைபடம்', 'Maps')}" style="background:#fff;color:#111;border:0;border-radius:8px;padding:6px 8px;font-weight:800;font-size:13px">🗺</button></a></div>`;
}
function navChipEl() { // chip lives INSIDE #map (map overlay), re-attached after map re-render
  let b = document.getElementById('navBanner');
  if (!b) { b = document.createElement('div'); b.id = 'navBanner'; }
  const m = document.getElementById('map');
  if (m) { if (b.parentNode !== m) m.appendChild(b);
    b.setAttribute('style', 'position:absolute;left:56px;right:8px;top:8px;z-index:1100;background:rgba(17,17,17,.94);color:#fff;border:1.5px solid #f5c518;border-radius:12px;padding:7px 10px;box-shadow:0 4px 16px rgba(0,0,0,.4);pointer-events:auto');
  } else { if (b.parentNode !== document.body) document.body.appendChild(b);
    b.setAttribute('style', 'position:fixed;left:10px;right:10px;top:calc(70px + env(safe-area-inset-top));z-index:1350;background:rgba(17,17,17,.94);color:#fff;border:1.5px solid #f5c518;border-radius:12px;padding:7px 10px;box-shadow:0 4px 16px rgba(0,0,0,.4)');
  }
  return b;
}
function showNavBanner(html) {
  const b = navChipEl(); b.innerHTML = html;
  const fb = document.getElementById('navFollowBtn');
  if (fb) fb.onclick = () => { // final68 tap = recenter + follow again; tap while following = stop following
    if (navFollow && !mapUserInteracted) navFollow = false;
    else { navFollow = true; mapUserInteracted = false; hideMapRecenterBtn(); }
    if (navState) updateNavBanner(myPos || navState.origin); };
}
function navStraightBanner(pos) { // immediate km/ETA before/without OSRM
  if (!navState || !pos) return false;
  const km = havKm(pos, navState.dest) * 1.3;
  const min = Math.max(1, Math.round(km / 30 * 60));
  showNavBanner(navBannerHtml('⬆️', navFmtDist(km * 1000), navState.destLabel,
    L('மீதம் ', 'Remaining ') + L('சுமார் ', 'approx. ') + km.toFixed(1) + ' km · ' + L('வரும் நேரம் சுமார் ', 'ETA ~') + min + ' ' + L('நிமிடம்', 'min'), ''));
  return true;
}
function updateNavBanner(pos) {
  if (!navState || !pos) return;
  const snap = snapToPts(pos, navState.pts);
  if (!snap) { navStraightBanner(pos); return; } // final42 never blank
  navState.snap = snap;
  const remainM = Math.max(0, navState.totalDist - snap.cum);
  const remainMin = navState.totalDur > 0 && navState.totalDist > 0 ? Math.max(1, Math.round(navState.totalDur / 60 * remainM / navState.totalDist)) : Math.max(1, Math.round(remainM / 1000 / 30 * 60));
  let next = null;
  for (const st of navState.steps) { if (st.cum > snap.cum + 5) { next = st; break; } }
  const distToTurn = next ? Math.max(0, next.cum - snap.cum) : remainM;
  showNavBanner(navBannerHtml(navArrow(next), navFmtDist(distToTurn),
    navInstruction(next, navState.destLabel),
    L('மீதம் ', 'Remaining ') + (navState.approx ? L('சுமார் ', 'approx. ') : '') + (remainM / 1000).toFixed(1) + ' km · ' + L('வரும் நேரம் சுமார் ', 'ETA ~') + remainMin + ' ' + L('நிமிடம்', 'min'),
    navState.destLabel));
  // snapped cab marker + heading, map follows
  try { setMarker('me', { lat: snap.lat, lng: snap.lng, heading: snap.heading }, '🧑‍✈️ ' + L('நீங்கள்', 'You'), { car: driverState?.me?.carType || 'Sedan', heading: snap.heading }); } catch {}
  if (navFollow && map && Leaf()) { try { mapMove(() => map.setView([snap.lat, snap.lng], Math.max(map.getZoom() || 16, 16), { animate: true })); } catch {} } // final68 user pinch/pan wins until recenter
  // off-route: re-route
  if (snap.off > 60 && Date.now() - navLastFetch > 8000) fetchNavRoute(pos, true);
}
async function fetchNavRoute(origin, force) {
  if (!navState || !origin) return;
  const key = navState.key;
  const navCap = ytSessionCapture('driver'); // final68
  navLastFetch = Date.now();
  const rt = await fetchRoute(origin, navState.dest, true);
  if (!ytSessionStill('driver', navCap)) return; // logout/switch: no nav redraw as next driver
  if (!navState || navState.key !== key) return;
  navState.pts = rt.pts; navState.steps = rt.steps || []; navState.approx = !!rt.approx;
  navState.totalDist = (rt.km || 0) * 1000; navState.totalDur = rt.dur || 0;
  // step cumulative distance along route
  let cum = 0;
  navState.steps.forEach(st => { const sp = snapToPts({ lat: st.loc[0], lng: st.loc[1] }, navState.pts); st.cum = sp ? sp.cum : cum; cum = st.cum; });
  drawNavLine(); updateNavBanner(origin);
}
function updateNav(active, me) {
  if (!active || view !== 'driver') { if (navState) clearNav(); return; }
  const toDrop = active.status === 'started';
  const dest = toDrop ? (active.dropLat != null ? { lat: +active.dropLat, lng: +active.dropLng } : null)
                      : (active.pickupLat != null ? { lat: +active.pickupLat, lng: +active.pickupLng } : null);
  if (!dest) { if (navState) clearNav(); return; }
  const destLabel = toDrop ? (L('இறங்கும் இடம்: ', 'Drop: ') + active.drop) : (L('ஏறும் இடம்: ', 'Pickup: ') + active.pickup);
  const key = active.id + ':' + (toDrop ? 'drop' : 'pickup');
  const origin = myPos || (me && me.lat != null ? { lat: me.lat, lng: me.lng } : null);
  setMarker(toDrop ? 'drop' : 'pickup', dest, destLabel);
  if (!navState || navState.key !== key) {
    navState = { key, dest, destLabel, pts: [], steps: [], totalDist: 0, totalDur: 0, origin };
    navFollow = true;
    if (!navStraightBanner(origin)) { // no GPS yet: server-known km/ETA
      const kkm = toDrop ? (active.km || 0) : (active.offerDistKm || active.emptyKm || 0);
      const kmin = active.etaMin || (kkm ? Math.max(1, Math.round(kkm / 30 * 60)) : 0);
      showNavBanner(navBannerHtml('⬆️', kkm ? Number(kkm).toFixed(1) + ' km' : '…', destLabel,
        (kkm ? L('மீதம் ', 'Remaining ') + Number(kkm).toFixed(1) + ' km · ' : '') + (kmin ? L('வரும் நேரம் சுமார் ', 'ETA ~') + kmin + ' ' + L('நிமிடம்', 'min') : L('GPS வருகிறது…', 'Waiting for GPS…')), ''));
    }
    if (origin) fetchNavRoute(origin, true);
    if (navScrolledFor !== key) { navScrolledFor = key; const m = $('#map'); const navScrollCap = ytSessionCapture('driver'); if (m) setTimeout(() => { if (!ytSessionStill('driver', navScrollCap) || !navState || navState.key !== key || !m.isConnected) return; m.scrollIntoView({ behavior: 'smooth', block: 'center' }); refreshMapSize(false); }, 300); }
  } else {
    navState.destLabel = destLabel; navState.dest = dest;
    if (origin) { if (!navState.pts.length && Date.now() - navLastFetch > 8000) fetchNavRoute(origin, true); updateNavBanner(origin); }
    else navChipEl(); // keep chip inside (possibly re-rendered) map
  }
}
function navOnGps(pos) { if (navState && view === 'driver') updateNavBanner(pos); }

const Leaf = () => window.L; // Leaflet global; bare L is our language fn L(ta,en) and shadows it!
const leafletCssApplied = () => { // Leaflet JS without its CSS is a broken map
  try { const probe = document.createElement('div'); probe.className = 'leaflet-pane';
    probe.style.display = 'none'; document.body.appendChild(probe);
    const pos = getComputedStyle(probe).position; probe.remove();
    return pos === 'absolute'; } catch { return false; }
};
function ensureLeaflet() { // Leaflet is LAZY (never in the render path):
  // app renders instantly even if every map CDN is slow/blocked. Try CDNs in
  // turn with a short timeout each; map box shows its own message meanwhile.
  if (Leaf() && leafletCssApplied()) return Promise.resolve(true);
  if (leafletLoading) return leafletLoading;
  // final66: same-origin vendored Leaflet FIRST (public/vendor/leaflet/,
  // precached by SW) — map must not depend on a CDN being reachable.
  // CDNs remain only as fallback if the vendored copy fails.
  const CDNS = [
    '/vendor/leaflet/',
    'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/',
    'https://unpkg.com/leaflet@1.9.4/dist/',
    'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/'
  ];
  const cssApplied = leafletCssApplied;
  leafletLoading = (async () => {
    for (const base of CDNS) {
      if (Leaf() && cssApplied()) return true;
      const ok = await new Promise(res => {
        const sameOrigin = base.startsWith('/');
        let jsDone = !!Leaf(), cssDone = false, settled = false;
        const settle = () => { if (settled || !jsDone || !cssDone) return; settled = true; clearTimeout(to); res(!!Leaf() && cssApplied()); };
        const css = document.createElement('link'); css.rel = 'stylesheet';
        css.onload = () => { cssDone = true; settle(); };
        css.onerror = () => { cssDone = true; settle(); }; // CSS failed: cssApplied() decides, next base tried
        css.href = base + 'leaflet.css'; if (!sameOrigin) css.crossOrigin = 'anonymous'; css.referrerPolicy = 'no-referrer'; document.head.appendChild(css);
        const js = document.createElement('script');
        js.src = base + 'leaflet.js'; if (!sameOrigin) js.crossOrigin = 'anonymous'; js.referrerPolicy = 'no-referrer';
        // final59: no SRI hash asserted — Leaflet is loaded from 3 CDN
        // fallbacks and no verified hash is known for all three; CSP
        // restricts script/style origins instead. Do not invent hashes.
        const to = setTimeout(() => { if (!settled) { settled = true; res(!!Leaf() && cssApplied()); } }, 6000);
        js.onload = () => { jsDone = true; settle(); };
        js.onerror = () => { jsDone = true; settle(); };
        document.head.appendChild(js);
      });
      if (ok) return true;
    }
    leafletLoading = null; // allow a later retry (e.g. connection came back)
    return !!Leaf() && cssApplied();
  })();
  return leafletLoading;
}
// final59: Leaflet popups/tooltips render strings as HTML, so labels are
// ALWAYS passed as a textContent element — place/driver/vehicle text can
// never inject markup, centrally for setMarker + restore.
const popupTextEl = label => { const el = document.createElement('div'); el.style.whiteSpace = 'pre-line'; el.textContent = String(label ?? ''); return el; };
function clearStaleMapOwnership() { // final59: route/nav/chips of another view never stay
  if (markerView.pickup !== view || markerView.drop !== view) { clearRouteLayers(); routePts = []; routeKey = ''; routeSeq++; }
  if (view !== 'driver') { const nb = document.getElementById('navBanner'); if (nb) nb.remove(); }
  if (view !== 'book') { const cc = document.getElementById('custNavChip'); if (cc) cc.remove(); }
}
// final68 map respect: once the user pinch-zooms / pans / uses the zoom
// control, NO poll (tracking/Admin/driver nav/draw) may fitBounds or
// setView over it. Following resumes only on an explicit recenter
// (recenter button, nav follow button, place select, Admin driver
// click, Show-all, map buttons). Programmatic moves are timestamped so
// their own zoom/move events are not mistaken for user interaction.
let mapUserInteracted = false, mapUserInteractedAt = 0, mapProgrammaticUntil = 0;
// final70 zoom windows: the old fixed 1s programmatic window was wrong
// both ways — an animated fit/flyTo outlived it (its own zoom events
// then looked like user interaction and following stopped), while a
// real user pinch inside it was ignored (next poll fit undid the zoom).
// Now the window runs until moveend/zoomend (+150ms trailing, 3s cap),
// and real user gestures are detected from DOM input events, which
// programmatic moves never generate — a pinch/pan/wheel/zoom-button
// tap marks interaction immediately, window or not.
function mapMarkUserInteracted() {
  mapUserInteractedAt = Date.now();
  if (!mapUserInteracted) { mapUserInteracted = true; if (navState) navFollow = false; ensureMapRecenterBtn(); }
}
function mapMove(fn, force) {
  if (!map || !Leaf()) return false;
  if (mapUserInteracted && !force) return false;
  mapProgrammaticUntil = Date.now() + 3000;
  try { fn(); } catch { return false; }
  return true;
}
function hideMapRecenterBtn() { const b = document.getElementById('mapRecenterBtn'); if (b) b.hidden = true; }
function ensureMapRecenterBtn() {
  const el = $('#map'); if (!el || !map) return;
  let b = el.querySelector('#mapRecenterBtn');
  if (!b) {
    b = document.createElement('button'); b.type = 'button'; b.id = 'mapRecenterBtn'; b.className = 'map-recenter-btn';
    b.textContent = '🧭 ' + L('மீண்டும் மையம்', 'Recenter');
    b.setAttribute('aria-label', L('வரைபடத்தை மீண்டும் மையப்படுத்து', 'Recenter map'));
    b.onclick = e => { e.stopPropagation(); mapUserInteracted = false; hideMapRecenterBtn();
      if (view === 'driver' && navState) { navFollow = true; updateNavBanner(myPos || navState.origin); }
      else fitMapMarkers(true); };
    el.appendChild(b);
  }
  b.hidden = !mapUserInteracted;
}
function fitMapMarkers(force) {
  if (!map || !Leaf()) return;
  if (mapUserInteracted && !force) return; // final68 poll fit never undoes user zoom/pan
  const entries = Object.entries(markerPos).filter(([k, x]) => x && x.lat != null && markerView[k] === view); // only current view
  let pts = entries.map(([, x]) => [x.lat, x.lng]);
  if (markerView.pickup === view && markerView.drop === view && markerPos.pickup && markerPos.drop && routePts.length >= 2) pts = pts.concat(routePts); // final59 route owned by this view only
  mapMove(() => {
    if (pts.length >= 2) map.fitBounds(Leaf().latLngBounds(pts), { paddingTopLeft: [56, 56], paddingBottomRight: [38, 72], maxZoom: 15 });
    else if (pts.length === 1) map.setView(pts[0], Math.max(map.getZoom() || 13, 14));
  }, force);
}
function refreshMapSize(fit, force) { // Leaflet in a just-rendered/animated sheet measures 0/grey tiles without this
  if (!map) return;
  const thisMap = map;
  const startedAt = Date.now();
  // final70 a forced fit (explicit selection) applies over interaction
  // from BEFORE this call only: if the user zooms/pans during the
  // 0-900ms timer window, later timers must not undo that zoom.
  [0, 120, 400, 900].forEach(ms => setTimeout(() => { try { if (map !== thisMap) return; map.invalidateSize(); if (fit) fitMapMarkers(force && mapUserInteractedAt <= startedAt); } catch {} }, ms));
}
// Top-view car icons by category (owner request): Mini = small hatchback,
// Sedan = longer sedan, SUV = bigger boxy SUV. Yellow/black/white, pointing
// up; rotated to heading when known. Pickup = green point dot, Drop = red
// point dot (no flag).
function carSvg(cat) {
  const c = String(cat || 'Sedan').toLowerCase();
  if (c === 'mini') return { w: 34, h: 46, svg: `<svg viewBox="0 0 34 46" width="34" height="46" aria-label="Mini"><rect x="4" y="3" width="26" height="40" rx="10" fill="#f5c518" stroke="#111" stroke-width="2.5"/><path d="M7 15 Q17 10 27 15 L26 21 L8 21 Z" fill="#111"/><rect x="8" y="22" width="18" height="9" rx="3" fill="#fff" stroke="#111" stroke-width="1.6"/><path d="M8 33 L26 33 L25 39 Q17 42 9 39 Z" fill="#111"/><circle cx="9" cy="7" r="2.4" fill="#fff" stroke="#111"/><circle cx="25" cy="7" r="2.4" fill="#fff" stroke="#111"/><rect x="1" y="10" width="4" height="8" rx="2" fill="#111"/><rect x="29" y="10" width="4" height="8" rx="2" fill="#111"/><rect x="1" y="30" width="4" height="8" rx="2" fill="#111"/><rect x="29" y="30" width="4" height="8" rx="2" fill="#111"/></svg>` };
  if (c === 'suv') return { w: 44, h: 58, svg: `<svg viewBox="0 0 44 58" width="44" height="58" aria-label="SUV"><rect x="4" y="2" width="36" height="54" rx="8" fill="#f5c518" stroke="#111" stroke-width="3"/><path d="M8 15 L36 15 L34 22 L10 22 Z" fill="#111"/><rect x="9" y="23" width="26" height="20" rx="3" fill="#fff" stroke="#111" stroke-width="1.8"/><line x1="13" y1="24" x2="13" y2="42" stroke="#111" stroke-width="2.4"/><line x1="31" y1="24" x2="31" y2="42" stroke="#111" stroke-width="2.4"/><path d="M10 45 L34 45 L35 52 L9 52 Z" fill="#111"/><circle cx="11" cy="7" r="3" fill="#fff" stroke="#111"/><circle cx="33" cy="7" r="3" fill="#fff" stroke="#111"/><rect x="0" y="11" width="5" height="11" rx="2" fill="#111"/><rect x="39" y="11" width="5" height="11" rx="2" fill="#111"/><rect x="0" y="38" width="5" height="11" rx="2" fill="#111"/><rect x="39" y="38" width="5" height="11" rx="2" fill="#111"/></svg>` };
  return { w: 38, h: 56, svg: `<svg viewBox="0 0 38 56" width="38" height="56" aria-label="Sedan"><rect x="5" y="2" width="28" height="52" rx="11" fill="#f5c518" stroke="#111" stroke-width="2.7"/><path d="M9 19 Q19 14 29 19 L28 25 L10 25 Z" fill="#111"/><rect x="10" y="26" width="18" height="11" rx="3" fill="#fff" stroke="#111" stroke-width="1.6"/><path d="M10 39 L28 39 L29 46 Q19 50 9 46 Z" fill="#111"/><circle cx="11" cy="7" r="2.7" fill="#fff" stroke="#111"/><circle cx="27" cy="7" r="2.7" fill="#fff" stroke="#111"/><rect x="1" y="13" width="4.5" height="9" rx="2" fill="#111"/><rect x="32.5" y="13" width="4.5" height="9" rx="2" fill="#111"/><rect x="1" y="36" width="4.5" height="9" rx="2" fill="#111"/><rect x="32.5" y="36" width="4.5" height="9" rx="2" fill="#111"/></svg>` };
}
const markerCarState = {};
function markerIcon(k, opts) {
  opts = opts || {};
  if (k === 'pickup' || k === 'drop') { // round point dots, distinct colours
    const col = k === 'pickup' ? '#0a8a5c' : '#d92d20';
    return Leaf().divIcon({ className: 'yt-marker yt-point', html: `<span class="yt-dot" style="background:${col}"></span>`, iconSize: [26, 26], iconAnchor: [13, 13] });
  }
  if (k === 'cab' || k === 'me' || k.startsWith('drv')) {
    const car = carSvg(opts.car || 'Sedan');
    const rot = Number.isFinite(opts.heading) ? Math.round(opts.heading) : 0;
    return Leaf().divIcon({ className: 'yt-marker yt-car', html: `<span class="yt-car-wrap" style="transform:rotate(${rot}deg)">${car.svg}</span>`, iconSize: [car.w, car.h], iconAnchor: [car.w / 2, car.h / 2] });
  }
  return Leaf().divIcon({ className: 'yt-marker', html: `<span>📍</span>`, iconSize: [34, 34], iconAnchor: [17, 17] });
}
function bearingDeg(a, b) {
  const rad = x => x * Math.PI / 180;
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}
let mapGen = 0; // tile-fallback race: stale instance callbacks are dropped
let mapEl = null, mapPendingEl = null, mapPendingCenter = null;
let mapEmbedEl = null, mapEmbedView = '', mapEmbedOffline = false, mapEmbedRouteKey = '', mapTileFailedAt = 0;
let mapEmbedSrc = '', mapEmbedAt = 0, mapEmbedCenter = null, mapLeafletRetryTimer = null; // final68 embed recovery
function scheduleLeafletRetry() { // final68: embed is not terminal — keep trying Leaflet periodically
  if (mapLeafletRetryTimer) return;
  mapLeafletRetryTimer = setTimeout(() => {
    mapLeafletRetryTimer = null;
    const el = $('#map');
    if (!el || map) return; // Leaflet map already owns the box
    if (mapEmbedEl !== el && mapPendingEl !== el) return;
    if (!navigator.onLine) { scheduleLeafletRetry(); return; }
    ensureLeaflet().then(ok => {
      if ($('#map') !== el || map) return;
      if (ok) { mapTileFailedAt = 0; mapEmbedEl = null; mapEmbedSrc = ''; mapPendingEl = null; initMap(mapEmbedCenter || mapPendingCenter); }
      else scheduleLeafletRetry(); // try again later (connection/CDN may recover)
    }).catch(() => scheduleLeafletRetry());
  }, 12000);
}
function mapRetryNow(center) { // final68 Retry button: clear embed/failure and try Leaflet at once
  if (mapLeafletRetryTimer) { clearTimeout(mapLeafletRetryTimer); mapLeafletRetryTimer = null; }
  mapEmbedEl = null; mapEmbedSrc = ''; mapTileFailedAt = 0; mapPendingEl = null;
  initMap(center || mapEmbedCenter || mapPendingCenter);
}
const mapEmbedRouteKeyNow = () => {
  const pk = markerView.pickup === view ? markerPos.pickup : null;
  const dp = markerView.drop === view ? markerPos.drop : null;
  return pk && dp ? [pk.lat, pk.lng, dp.lat, dp.lng].join(',') : '';
};
function googleEmbed(el, center, forceOffline) { // last-resort visible map if Leaflet/tiles fail: never blank
  const pk = markerView.pickup === view ? markerPos.pickup : null;
  const dp = markerView.drop === view ? markerPos.drop : null;
  const live = (markerView.cab === view ? markerPos.cab : null) || (markerView.me === view ? markerPos.me : null);
  const raw = live || center || pk || { lat: 10.9601, lng: 78.0766 };
  const c = { lat: Number(raw.lat) || 10.9601, lng: Number(raw.lng) || 78.0766 }; // numeric only
  mapEmbedEl = el; mapEmbedView = view; mapEmbedRouteKey = mapEmbedRouteKeyNow();
  mapEmbedCenter = c; mapEmbedAt = Date.now();
  mapEmbedOffline = !!forceOffline || !navigator.onLine;
  scheduleLeafletRetry(); // final68 periodically retry Leaflet while embed shows
  if (mapEmbedOffline) { // offline: a Google iframe would be blank — say so, keep places visible
    mapEmbedSrc = '';
    const places = [pk && pk.label, dp && dp.label].filter(Boolean).map(x => esc(x)).join(' → ');
    el.innerHTML = `<div class="map-loading map-offline"><div>📴 ${L('இணையம் இல்லை — வரைபடம் வராது. இணையம் வந்ததும் வரைபடம் தெரியும்.', 'No internet — the map cannot load. It will appear when internet is back.')}${places ? `<br><b>${places}</b>` : ''}<br><button type="button" class="ghost" id="mapRetryBtn">${L('மீண்டும் முயல்', 'Retry map')}</button></div></div>`;
    const rb = el.querySelector('#mapRetryBtn');
    if (rb) rb.onclick = () => mapRetryNow(c);
    return;
  }
  // final68 live cab wins: embed re-points to the cab (cab -> drop when
  // known), else pickup -> drop route, else centre point.
  const src = (live && dp && Number.isFinite(Number(live.lat)) && Number.isFinite(Number(dp.lat)))
    ? `https://maps.google.com/maps?saddr=${num(live.lat)},${num(live.lng)}&daddr=${num(dp.lat)},${num(dp.lng)}&output=embed`
    : live
      ? `https://maps.google.com/maps?q=${num(live.lat)},${num(live.lng)}&z=15&output=embed`
      : (pk && dp && Number.isFinite(Number(pk.lat)) && Number.isFinite(Number(dp.lat)))
        ? `https://maps.google.com/maps?saddr=${num(pk.lat)},${num(pk.lng)}&daddr=${num(dp.lat)},${num(dp.lng)}&output=embed`
        : `https://maps.google.com/maps?q=${num(c.lat)},${num(c.lng)}&z=13&output=embed`;
  if (mapEmbedSrc === src && el.querySelector('iframe.gmap')) return; // same embed: no reload churn
  mapEmbedSrc = src;
  el.innerHTML = `<iframe class="gmap" title="${L('வரைபடம்', 'Map')}" loading="lazy" sandbox="allow-scripts allow-same-origin allow-popups" referrerpolicy="no-referrer" src="${src}"></iframe><button type="button" class="map-retry-btn" id="mapRetryBtn">${L('மீண்டும் முயல்', 'Retry map')}</button>`;
  const rb = el.querySelector('#mapRetryBtn');
  if (rb) rb.onclick = () => mapRetryNow(c); // final68 Retry always available on embed
  const frame = el.querySelector('iframe.gmap');
  if (frame) frame.onerror = () => { if (mapEmbedEl === el && $('#map') === el) googleEmbed(el, c, true); };
}
function initMap(center) {
  const el = $('#map'); if (!el) return;
  // Polling/redraw on the SAME box must not increment the generation,
  // reset the 8s fallback, or tear down a working map/embed.
  if (map && mapEl === el && Leaf()) { refreshMapSize(false); ensureMapRecenterBtn(); return; }
  if (mapEmbedEl === el && mapEmbedView === view && !(mapEmbedOffline && navigator.onLine)) { scheduleLeafletRetry(); return; } // final68
  if (mapEmbedEl === el && mapEmbedOffline && navigator.onLine) { mapEmbedEl = null; mapEmbedSrc = ''; mapTileFailedAt = 0; } // final68 back online: try Leaflet again
  if (mapPendingEl === el && !Leaf()) { if (center) mapPendingCenter = center; scheduleLeafletRetry(); return; }
  // Tiles/Leaflet just failed: a redrawn box re-applies the embed at
  // once instead of restarting the failing attempt on every poll.
  if (mapTileFailedAt && Date.now() - mapTileFailedAt < 60000 && mapEmbedView === view
      && !(mapEmbedOffline && navigator.onLine)) { googleEmbed(el, center || mapPendingCenter); return; }
  const gen = ++mapGen;
  mapEl = el;
  if (!Leaf() || !leafletCssApplied()) { // loading, then embed fallback — never blank
    mapPendingEl = el; mapPendingCenter = center || mapPendingCenter;
    el.innerHTML = `<div class="map-loading">🗺 ${L('வரைபடம் வருகிறது…', 'Map loading…')}</div>`;
    const fallbackTimer = setTimeout(() => { // Leaflet slow/blocked: visible fallback map
      if (gen === mapGen && !(Leaf() && leafletCssApplied()) && $('#map') === el) {
        mapPendingEl = null; mapTileFailedAt = Date.now(); googleEmbed(el, mapPendingCenter);
      }
    }, 8000);
    ensureLeaflet().then(ok => { clearTimeout(fallbackTimer);
      if (gen !== mapGen || $('#map') !== el) return; // newer init owns the box
      mapPendingEl = null;
      if (ok) { mapTileFailedAt = 0; mapEmbedEl = null; initMap(mapPendingCenter); } // Leaflet ready: upgrade embed once
      else if (mapEmbedEl !== el) { mapTileFailedAt = Date.now(); googleEmbed(el, mapPendingCenter); }
      scheduleLeafletRetry(); }); // final68 keep retrying Leaflet behind the embed
    return;
  }
  // final57: remember what THIS map instance was showing so a re-init
  // (re-render/theme/tab) restores markers+tooltips+nav chip. A fresh
  // page load has markers={} so stale cab/driver markers never resurrect.
  const prevMarkerKeys = Object.keys(markers);
  const prevNavHtml = document.getElementById('navBanner')?.innerHTML || '';
  try {
    if (map) { try { map.remove(); } catch {} map = null; markers = {}; routeLayers = []; navLayers = []; }
    if (mapResizeObs) { try { mapResizeObs.disconnect(); } catch {} mapResizeObs = null; }
    el.innerHTML = '';
    mapUserInteracted = false; mapEmbedSrc = ''; // final68 fresh instance starts following
    clearStaleMapOwnership(); const centrePos = center || (markerView.cab === view ? markerPos.cab : null) || (markerView.pickup === view ? markerPos.pickup : null) || { lat: 10.9601, lng: 78.0766 };
    map = Leaf().map(el, { zoomControl: true, scrollWheelZoom: true, touchZoom: true, doubleClickZoom: true, boxZoom: true, keyboard: true, minZoom: 3, maxZoom: 19 }); // final66 zoom control + pinch/wheel explicitly on
    mapProgrammaticUntil = Date.now() + 3000;
    map.setView([Number(centrePos.lat) || 10.9601, Number(centrePos.lng) || 78.0766], 13); // Karur; final59 centre only on this view's markers
    map.on('moveend zoomend', () => { // final70 programmatic window ends with the move
      if (Date.now() <= mapProgrammaticUntil) mapProgrammaticUntil = Math.min(mapProgrammaticUntil, Date.now() + 150);
    });
    map.on('dragstart zoomstart movestart', () => { // final68 user pinch/pan/zoom-button wins over every poll
      if (Date.now() <= mapProgrammaticUntil) return; // our own fit/follow move (DOM gestures below still mark real input)
      mapMarkUserInteracted();
    });
    if (!el.__ytGestureWired) { // final70 DOM gesture detection, once per box
      el.__ytGestureWired = true;
      let gestureStart = null;
      const onControl = e => !!(e.target && e.target.closest && e.target.closest('.leaflet-control-zoom'));
      const onUi = e => !!(e.target && e.target.closest && e.target.closest('button,.leaflet-marker-icon,.leaflet-popup,.leaflet-tooltip'));
      el.addEventListener('wheel', e => { if (!onUi(e)) mapMarkUserInteracted(); }, { passive: true });
      el.addEventListener('pointerdown', e => {
        if (onControl(e)) { mapMarkUserInteracted(); gestureStart = null; return; } // zoom +/- button
        gestureStart = onUi(e) ? null : { x: e.clientX, y: e.clientY, id: e.pointerId };
      });
      el.addEventListener('pointermove', e => {
        if (gestureStart && e.pointerId === gestureStart.id
            && Math.hypot(e.clientX - gestureStart.x, e.clientY - gestureStart.y) > 8) mapMarkUserInteracted(); // pan drag
      });
      el.addEventListener('pointerup', () => { gestureStart = null; });
      el.addEventListener('pointercancel', () => { gestureStart = null; });
      el.addEventListener('touchstart', e => { if (e.touches && e.touches.length >= 2) mapMarkUserInteracted(); }, { passive: true }); // pinch
      el.addEventListener('dblclick', e => { if (!onUi(e)) mapMarkUserInteracted(); });
      el.addEventListener('keydown', e => { if (['+', '-', '=', '_'].includes(e.key)) mapMarkUserInteracted(); });
    }
    // final57 layer order: satellite(200) < labels(350) < route(400) < nav(450) < markers(600) < tooltips(650) < popups(700)
    map.createPane('labelsPane'); map.getPane('labelsPane').style.zIndex = 350; map.getPane('labelsPane').style.pointerEvents = 'none';
    map.createPane('navPane'); map.getPane('navPane').style.zIndex = 450; map.getPane('navPane').style.pointerEvents = 'none';
    let tileErrors = 0, fellBack = false;
    // final68 maxNativeZoom: beyond native resolution Leaflet upscales
    // the deepest real tile instead of requesting missing high-zoom
    // tiles (blank/error at zoom 18-19 in many areas).
    const tiles = Leaf().tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri, Maxar, Earthstar Geographics', maxZoom: 19, maxNativeZoom: 18, zIndex: 200 });
    const labels = [Leaf().tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri', maxZoom: 19, maxNativeZoom: 18, pane: 'labelsPane' }),
      Leaf().tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri', maxZoom: 19, maxNativeZoom: 18, pane: 'labelsPane' })];
    const thisMap = map; // callbacks act only on THIS instance
    // Per-layer loaded flags: one layer loading must never mask another
    // layer failing (shared flag hid street-layer failure before).
    let satLoaded = false, streetLoaded = false, streetErrors = 0, baseIsStreet = false, slowChecks = 0;
    const embedFallback = () => {
      if (gen !== mapGen || map !== thisMap || $('#map') !== el) return;
      try { thisMap.remove(); } catch {}
      map = null; markers = {}; mapTileFailedAt = Date.now();
      googleEmbed(el, center); // markerPos/route kept: embed shows pickup->drop
    };
    const switchToStreet = () => { // in place: markers/route/nav survive
      if (fellBack || gen !== mapGen || map !== thisMap) return;
      fellBack = true; baseIsStreet = true;
      try { thisMap.removeLayer(tiles); labels.forEach(l => thisMap.removeLayer(l)); } catch {}
      const ct = Leaf().tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri, HERE, Garmin, OpenStreetMap contributors', maxZoom: 19, maxNativeZoom: 18 });
      ct.on('tileload', () => { streetLoaded = true; streetErrors = 0; }); // final68 consecutive-error count
      ct.on('tileerror', () => { if (++streetErrors >= 4) embedFallback(); }); // final68 not gated on lifetime streetLoaded (high-zoom failure too)
      ct.addTo(thisMap); refreshMapSize(false); // final68 layer swap never moves user's map
    };
    tiles.on('tileload', () => { satLoaded = true; tileErrors = 0; }); // final68 consecutive-error count
    tiles.on('tileerror', () => { // satellite blocked/missing (incl. high zoom) -> road map in place -> embed
      if (gen !== mapGen || map !== thisMap) return;
      if (++tileErrors >= 4) switchToStreet(); // final68 NOT gated on lifetime satLoaded
    });
    labels.forEach(layer => { // labels failing removes only that layer
      let labelErrors = 0;
      layer.on('tileload', () => { labelErrors = 0; });
      layer.on('tileerror', () => {
        if (++labelErrors >= 4 && gen === mapGen && map === thisMap) { // final68 not gated on lifetime load
          try { thisMap.removeLayer(layer); } catch {}
        }
      });
    });
    // Slow tiles: never tear down markers/route on a timer alone. Swap
    // the base layer in place first; only a street layer that also
    // stays blank through an extension falls back to the embed.
    const slowCheck = () => setTimeout(() => {
      if (gen !== mapGen || map !== thisMap || $('#map') !== el) return;
      if (!baseIsStreet && !satLoaded) { switchToStreet(); slowCheck(); }
      else if (baseIsStreet && !streetLoaded) {
        if (streetErrors === 0 && slowChecks++ < 1) slowCheck(); // slow, not failed: keep markers/route
        else embedFallback();
      }
    }, 8000);
    slowCheck();
    tiles.addTo(map); labels.forEach(l => l.addTo(map));
    // final23: restore ONLY pickup/drop. Cab/driver/me markers are never
    // restored from cache - they reappear only from a fresh server poll,
    // so an offline cab can never resurrect after refresh/re-render.
    // final57: restore ONLY markers owned by the current view — drv*
    // (Admin) must not resurrect in Book/Driver, cab (Book/Admin-trip)
    // not in Driver, me (Driver) not in Book/Admin, and a pickup/drop
    // from another view's trip must not appear here.
    // final59 restore only FRESH markers: cab/me/drv <=30s, pickup/drop <=30min
    const freshMarker = k => { const age = Date.now() - (markerAt[k] || 0);
      return (k === 'pickup' || k === 'drop') ? age <= 30 * 60000 : age <= 30000; };
    const restoreKeys = new Set([...prevMarkerKeys, 'pickup', 'drop'].filter(k => markerView[k] === view && freshMarker(k)));
    restoreKeys.forEach(k => { const pos = markerPos[k]; if (!pos) return;
      const car = markerCarState[k] || {};
      markers[k] = Leaf().marker([pos.lat, pos.lng], { icon: markerIcon(k, { car: car.car, heading: car.heading }), zIndexOffset: (k === 'pickup' || k === 'drop') ? 1000 : (k === 'cab' || k === 'me') ? 900 : 500 }).addTo(map).bindPopup(popupTextEl(pos.label || k));
      const short = { pickup: '🟢 ' + L('ஏறும் இடம்', 'Pickup'), drop: '🔴 ' + L('இறங்கும் இடம்', 'Drop') }[k];
      if (short && markers[k].bindTooltip) markers[k].bindTooltip(popupTextEl(short), { permanent: true, direction: 'top', offset: [0, -16], className: 'yt-tip' });
    });
    ensurePickupDropRoute(); // route line survives re-render / late Leaflet load
    if (routePts.length >= 2 && markerView.pickup === view && markerView.drop === view) drawRouteLine();
    if (view === 'driver' && navState && navState.pts.length >= 2) drawNavLine(); // final57 nav is Driver-only
    if (view === 'driver' && prevNavHtml && navState) showNavBanner(prevNavHtml); // nav chip back inside new map
    else if (view === 'driver' && navState) navChipEl();
    if (window.ResizeObserver) { mapResizeObs = new ResizeObserver(() => { try { map && map.invalidateSize(); } catch {} }); mapResizeObs.observe(el); }
    ensureMapRecenterBtn(); // final68 (hidden until user moves map)
    refreshMapSize(true);
  } catch { map = null; markers = {}; mapTileFailedAt = Date.now(); googleEmbed(el, center); } // visible fallback, never blank
}
window.addEventListener('resize', () => refreshMapSize(false));
window.addEventListener('orientationchange', () => refreshMapSize(false)); // final68 resize only, keep user zoom/pan
function setMarker(key, pos, label, opts) {
  if (!pos || pos.lat == null || pos.lng == null) return;
  // final57: a stale poll/GPS callback from another view must not plant
  // its marker in the view now on screen (drv=Admin, me=Driver,
  // cab=Book/Admin-trip; pickup/drop belong to whichever view set them).
  const markerAllowed = key.startsWith('drv') ? view === 'admin'
    : key === 'me' ? view === 'driver'
    : key === 'cab' ? (view === 'book' || view === 'admin') : true;
  if (!markerAllowed) return;
  if (markerView[key] && markerView[key] !== view) { // final59 ownership change: stale layer/route out first
    if (markers[key] && map) { try { map.removeLayer(markers[key]); } catch {} } delete markers[key];
    if (key === 'pickup' || key === 'drop') { clearRouteLayers(); routePts = []; routeKey = ''; routeSeq++; }
  }
  markerView[key] = view;
  opts = opts || {};
  // final37: customer cab marker snapped to road route, heading along road
  if (key === 'cab' && routePts.length >= 2) {
    const sn = snapToPts(pos, routePts);
    if (sn && sn.off <= 80) pos = { ...pos, lat: sn.lat, lng: sn.lng, heading: sn.heading };
  }
  const prev = markerPos[key];
  let heading = Number.isFinite(pos.heading) ? pos.heading : (Number.isFinite(opts.heading) ? opts.heading : (markerCarState[key]?.heading ?? 0));
  if (!Number.isFinite(pos.heading) && prev && havKm(prev, pos) * 1000 >= 12) heading = bearingDeg(prev, pos);
  markerPos[key] = { lat: num(pos.lat), lng: num(pos.lng), label: label || key }; markerAt[key] = Date.now();
  const carKey = (opts.car || markerCarState[key]?.car || 'Sedan') + ':' + Math.round(heading / 10) * 10;
  if (!map || !Leaf()) { markerCarState[key] = { car: opts.car || 'Sedan', heading };
    const mapBox = $('#map');
    if (mapBox && mapEmbedEl === mapBox && mapEmbedView === view) {
      // final68 embed re-points to the LIVE cab as it moves (throttled:
      // >50 m moved or >20 s since last point, so the iframe is not
      // reloaded on every 1.5 s poll), and on pickup/drop route change.
      const liveMoved = (key === 'cab' || key === 'me')
        && (!mapEmbedCenter || havKm(mapEmbedCenter, markerPos[key]) > 0.05 || Date.now() - mapEmbedAt > 20000);
      if (liveMoved || ((key === 'pickup' || key === 'drop') && mapEmbedRouteKeyNow() !== mapEmbedRouteKey))
        googleEmbed(mapBox, markerPos[key]);
    } else if (mapBox) initMap(markerPos[key]);
    return; }
  if (markers[key]) { markers[key].setLatLng([pos.lat, pos.lng]);
    if (markerCarState[key]?.iconKey !== carKey && markers[key].setIcon) markers[key].setIcon(markerIcon(key, { car: opts.car || markerCarState[key]?.car, heading }));
    if (markers[key].setPopupContent) markers[key].setPopupContent(popupTextEl(label || key));
    const short0 = { pickup: '🟢 ' + L('ஏறும் இடம்', 'Pickup'), drop: '🔴 ' + L('இறங்கும் இடம்', 'Drop') }[key];
    if (short0 && markers[key].bindTooltip && !(markers[key].getTooltip && markers[key].getTooltip()))
      markers[key].bindTooltip(popupTextEl(short0), { permanent: true, direction: 'top', offset: [0, -16], className: 'yt-tip' }); }
  else { markers[key] = Leaf().marker([pos.lat, pos.lng], { icon: markerIcon(key, { car: opts.car, heading }), zIndexOffset: (key === 'pickup' || key === 'drop') ? 1000 : (key === 'cab' || key === 'me') ? 900 : 500 }).addTo(map).bindPopup(popupTextEl(label || key));
    const short = { pickup: '🟢 ' + L('ஏறும் இடம்', 'Pickup'), drop: '🔴 ' + L('இறங்கும் இடம்', 'Drop') }[key];
    if (short && markers[key].bindTooltip) markers[key].bindTooltip(popupTextEl(short), { permanent: true, direction: 'top', offset: [0, -16], className: 'yt-tip' }); }
  markerCarState[key] = { car: opts.car || markerCarState[key]?.car || 'Sedan', heading, iconKey: carKey };
  if (key === 'pickup' || key === 'drop') ensurePickupDropRoute();
  refreshMapSize(false);
}
function removeMarker(key) { delete markerPos[key]; delete markerView[key]; delete markerAt[key]; delete markerCarState[key]; if (markers[key] && map) { try { if (markers[key].isPopupOpen && markers[key].isPopupOpen()) map.closePopup(); map.removeLayer(markers[key]); } catch {} } delete markers[key]; if (key === 'pickup' || key === 'drop') ensurePickupDropRoute(); }
// Round Trip fare is on up+down total km (pickup->drop->pickup);
// estKm is the one-way route km, Drop Taxi stays one-way.
const tripKm = () => (tripType === 'round' && estKm ? estKm * 2 : estKm);
function fareInfo() {
  const km = estKm ? tripKm().toFixed(1) : '?';
  showModal(`<h3>${t('fare')}</h3><p><b>${tripType === 'drop' ? t('dropTaxi') : t('roundTrip')}</b></p><p>${esc(km)} km</p>
  ${tripType === 'drop' ? `<p>${L('ஒரு வழிப் பயணம் — மேலே காட்டும் கட்டணமே தோராயக் கட்டணம்', 'One-way trip — the fare shown above is the approximate charge')}</p>` : `<p>${L('முதல் 5 km', 'First 5 km')} ${money(settings.first5Fare)}</p>`}
  <p>${L('காத்திருப்பு', 'Waiting')}: ${money(settings.waitingPerHour)}/${L('மணி நேரம்', 'hour')}${tripType === 'drop' ? L(' (இலவச நேரம் இல்லை, முதல் மணி நேரத்திலிருந்தே கட்டணம்)', ' (no free hour, charged from the first hour)') : tripKm() > 50 ? L(' (முதல் 1 மணி நேரம் இலவசம் — 50 km-க்கு மேல்)', ' (first 1 hour free — over 50 km)') : L(' (50 km-க்குள் இலவச நேரம் இல்லை)', ' (no free hour within 50 km)')}</p>
  <p>${L('ஏறும் இடத்திற்கு வாகனம் வரும் தூரம்', 'Empty distance for the cab to reach pickup')}: ${L('முதல்', 'first')} ${num(settings.emptyFreeKm ?? 2, 2)} km ${L('இலவசம், அதற்கு மேல்', 'free, beyond that')} ${L('கூடுதல் கட்டணம் (ஓட்டுநர் ஏற்றதும் சரியான கட்டணம் தெரியும்)', 'extra charge applies (exact charge shown once a driver accepts)')}</p>
  
  <p><b>${L('சுங்கம் / வாகன நிறுத்தக் கட்டணம் கூடுதல் — வாடிக்கையாளரே செலுத்த வேண்டும்', 'Toll / parking extra — payable by the customer')}</b></p><p class="muted">${L('இறுதிக் கட்டணம் GPS பயண தூரத்தின்படி.', 'Final fare is by GPS trip distance.')}</p>`);
}
const aiBadge = v => v === 'correct' ? L('✅ சரியாக உள்ளது', '✅ AI correct') : v === 'wrong' ? L('❌ தவறாக உள்ளது', '❌ AI wrong') : L('⚠️ உறுதியாகத் தெரியவில்லை — நேரடியாகச் சரிபாருங்கள்', '⚠️ AI uncertain — manual check');
function aiDocHtml(d) {
  const a = d && typeof d === 'object' ? d.aiDocs : null;
  const docs = a && typeof a === 'object' && a.docs && typeof a.docs === 'object' ? a.docs : {};
  const entries = Object.entries(docs).filter(([, v]) => v && typeof v === 'object');
  if (!a || typeof a !== 'object' || (!a.overall && !entries.length))
    return `<p class="muted">${L('ஆவணச் சரிபார்ப்பு நடக்கவில்லை (பழைய பதிவு) — நேரடியாகச் சரிபாருங்கள்', 'AI document check not run (old registration) — manual check')}</p>`;
  return `<p><b>${aiBadge(a.overall)}</b>${a.checkedAt ? ` <span class="muted">(${fmtDate(a.checkedAt)})</span>` : ''}</p>` +
    entries.map(([k, v]) => {
      const e = v.extracted && typeof v.extracted === 'object' ? v.extracted : {};
      const bits = [e.name && L('பெயர்: ', 'name: ') + e.name, e.vehicleNo && L('வாகன எண்: ', 'vehicle: ') + e.vehicleNo, e.docNo && L('எண்: ', 'no: ') + e.docNo, e.expiry && L('காலாவதி: ', 'expiry: ') + e.expiry].filter(Boolean).join(' · ');
      return `<p>${aiBadge(v.verdict)} <b>${docLabel(k)}</b>${bits ? '<br><span class="muted">' + esc(bits) + '</span>' : ''}</p>`;
    }).join('');
}

// final31 SOS: tap = immediate 112 option, NO password, NO confirm.
// Admin alert + location go in background; WhatsApp/SMS share to Admin
// phone from authenticated /api/sos-contact only (final59).
function sosAdminPhone() { return ''; } // never from public settings; authenticated /api/sos-contact only
// final59 M10 Indian mobile validation/normalization (Admin SOS/WhatsApp)
const validIndianMobile = v => { const d = String(v ?? '').replace(/[^\d]/g, '');
  const core = d.length === 12 && d.startsWith('91') ? d.slice(2) : d.length === 11 && d.startsWith('0') ? d.slice(1) : d;
  return /^[6-9]\d{9}$/.test(core) ? core : ''; };
function sosTap(b, by) {
  ensureAudio(); if (navigator.vibrate) navigator.vibrate([300, 100, 300]);
  const sosCap = ytSessionCapture(by); // final68: SOS of A never sends/shows under B
  const sosStill = () => ytSessionStill(by, sosCap);
  let phone = sosAdminPhone();
  // final37/57: SOS phone is not public; fetch with login session, keep
  // it ONLY in this closure (never settings/DOM href), 112 shows instantly
  api('/api/sos-contact', { timeoutMs: 4000 }, by).then(r => { if (r && sosStill()) { const core = validIndianMobile(r.sosPhone) || validIndianMobile(r.whatsappPhone); if (core) phone = '91' + core; const sh = document.querySelector('#sosShare'); if (sh) { sh.innerHTML = shareHtml(); wireShare(sh); } } }).catch(() => {});
  let pos = (typeof myPos !== 'undefined' && myPos && myPos.lat) ? { lat: myPos.lat, lng: myPos.lng }
    : (b && b.pickupLat != null ? { lat: b.pickupLat, lng: b.pickupLng } : null);
  const shareText = () => {
    const loc = pos ? `https://maps.google.com/?q=${num(pos.lat)},${num(pos.lng)}` : (b ? b.pickup : '');
    return encodeURIComponent(`🆘 YT Cabs SOS! ${by === 'driver' ? 'Driver' : 'Customer'} emergency. Trip ${b ? b.code || ('YT' + b.id) : ''} ${b ? b.pickup + ' -> ' + b.drop : ''} Location: ${loc}`);
  };
  // final57: no phone in any href/DOM — URL is built only on tap.
  const shareHtml = () => phone ? `
    <p><button type="button" class="big green" data-sos-share="wa">💬 WhatsApp ${L('இருப்பிடம் அனுப்பு', 'share location')}</button></p>
    <p><button type="button" class="big" data-sos-share="sms">✉️ SMS ${L('இருப்பிடம் அனுப்பு', 'share location')}</button></p>
    <p><button type="button" class="big" data-sos-share="tel">📞 ${L('நிர்வாகியை அழை', 'Call Admin')}</button></p>` : '';
  const wireShare = root => { if (!root) return; root.querySelectorAll('[data-sos-share]').forEach(btn => btn.onclick = () => {
    if (!phone) return;
    const kind = btn.dataset.sosShare;
    if (kind === 'wa') window.open('https://wa.me/' + phone + '?text=' + shareText(), '_blank', 'noopener');
    else if (kind === 'sms') location.href = 'sms:+' + phone + '?&body=' + shareText();
    else location.href = 'tel:+' + phone;
  }); };
  const m = showModal(`<h3>🆘 ${L('அவசரம்!', 'Emergency!')}</h3>
    <p id="sosStatus">${L('நிர்வாகிக்கு அவசரச் செய்தி அனுப்புகிறது…', 'Sending SOS to Admin…')}</p>
    <p><a href="tel:112"><button class="danger big">📞 112 ${L('காவல்துறை / அவசரம்', 'Police / Emergency')}</button></a></p>
    <div id="sosShare">${shareHtml()}</div>`);
  wireShare(m);
  const done = ok => {
    if (!sosStill() || !m.isConnected) return; // final68
    const st = m.querySelector('#sosStatus');
    if (st) st.textContent = ok ? L('✅ அவசரச் செய்தி நிர்வாகிக்கு அனுப்பப்பட்டது', '✅ SOS sent to Admin')
      : L('⚠️ நிர்வாகிக்கு அனுப்ப முடியவில்லை — 112 அழையுங்கள்', '⚠️ Could not reach Admin — call 112');
    const sh = m.querySelector('#sosShare'); if (sh) { sh.innerHTML = shareHtml(); wireShare(sh); }
  };
  const send = () => { if (!sosStill()) return; // final68 never send A's SOS under B's session
    api('/api/sos', { body: { bookingId: b.id, by, lat: pos ? pos.lat : 0, lng: pos ? pos.lng : 0 } }, by)
    .then(() => done(true)).catch(() => done(false)); };
  if (navigator.geolocation) {
    let sent = false;
    const go = p => { if (sent) return; sent = true; if (p) pos = p; send(); };
    setTimeout(() => go(null), 4000); // never wait long for GPS in emergency
    navigator.geolocation.getCurrentPosition(
      p => { if (!sosStill()) return; myPos = { lat: p.coords.latitude, lng: p.coords.longitude }; go(myPos); },
      () => go(null), { enableHighAccuracy: true, timeout: 4000, maximumAge: 30000 });
  } else send();
}
function showModal(html) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="card">${html}<button class="big" data-modal-ok onclick="this.closest('.modal').remove()">${L('சரி', 'OK')}</button></div>`;
  document.body.appendChild(m);
  return m;
}


// Customer online payment at trip end — button only when server says
// available (Razorpay + Route approved + driver bank linked). Else cash.
const payOnlineInFlight = new Set(); // booking ids with checkout open/starting
const payOnlineIdemKeys = {}; // booking id -> idempotency key for this attempt
const paidBookingIds = new Set(); // paid set: every surface agrees
const paidBookingOwner = {}; // final70 booking id -> account owner hash
const payConfirmingIds = new Set(); // verify failed after payment: confirming, never pay again
const payConfirmingAt = {}; // booking id -> marked-at ms (stale expiry)
const payConfirmingOwner = {}; // final69 booking id -> account owner hash (shared phone)
const payIdemOwner = {}; // final69 booking id -> account owner hash for idempotency key
const payOwnerNow = () => { try { return ytBoundCacheOwner('customer'); } catch { return ''; } };
// final70 strict account binding: an entry is mine ONLY when its owner
// hash equals the current account. Legacy unbound ('') entries are
// preserved but block/show for nobody until reconcile adopts them via
// a booking-phone match (below); a guest/logged-out owner never matches.
const payOwnerMine = owner => !!owner && !String(owner).startsWith('guest') && owner === payOwnerNow();
const payConfirmingHas = id => payConfirmingIds.has(String(id)) && payOwnerMine(payConfirmingOwner[String(id)]);
const PAY_CONFIRMING_STALE_MS = 72 * 3600 * 1000; // server/webhook resolves long before this
const PAY_TERMINAL = ['failed', 'cancelled', 'canceled', 'refunded', 'expired', 'stale', 'void', 'voided', 'abandoned', 'timeout', 'rejected'];
// Confirming ids + idempotency keys persist across reloads until the
// server resolves them (paid / terminal / stale). A reload can never
// turn a confirming payment back into a fresh Pay button.
function payPersistSave() { try {
  // final69 entries carry their account owner: account B on a shared
  // phone neither sees nor is blocked by account A's confirming trip,
  // and A's entry is preserved (never deleted on logout) for A's return.
  const map = {}; payConfirmingIds.forEach(id => { map[id] = { at: payConfirmingAt[id] || Date.now(), owner: payConfirmingOwner[id] || '' }; }); // final70 never rebind another/legacy entry to whoever saves
  store.set('yt_pay_confirming', JSON.stringify(map));
  const idem = {}; for (const id of Object.keys(payOnlineIdemKeys)) idem[id] = { key: payOnlineIdemKeys[id], owner: payIdemOwner[id] || '' }; // final70 preserve owner as-is
  store.set('yt_pay_idem', JSON.stringify(idem));
} catch {} }
function payPersistLoad() { try {
  const raw = JSON.parse(store.get('yt_pay_confirming') || '[]') || [];
  const entries = Array.isArray(raw) ? raw.map(id => [String(id), Date.now(), '']) // legacy list: age from upgrade
    : Object.entries(raw).map(([id, v]) => [String(id),
        Number(v && typeof v === 'object' ? v.at : v) || Date.now(),
        String((v && typeof v === 'object' && v.owner) || '')]);
  for (const [id, at, owner] of entries) {
    if (Date.now() - at > PAY_CONFIRMING_STALE_MS) continue; // stale: drop
    payConfirmingIds.add(id); payConfirmingAt[id] = at; payConfirmingOwner[id] = owner;
  }
  const idemRaw = JSON.parse(store.get('yt_pay_idem') || '{}') || {};
  for (const [id, v] of Object.entries(idemRaw)) {
    if (v && typeof v === 'object') { payOnlineIdemKeys[id] = v.key; payIdemOwner[id] = String(v.owner || ''); }
    else { payOnlineIdemKeys[id] = v; payIdemOwner[id] = ''; } // legacy plain key
  }
  // Idempotency keys for stale-dropped confirming ids go too; keys for
  // live confirming ids are always kept.
  for (const id of Object.keys(payOnlineIdemKeys))
    if (!payConfirmingIds.has(id) && entries.some(([eid]) => eid === id)) delete payOnlineIdemKeys[id];
} catch {} }
payPersistLoad();
function payConfirmingMark(id, owner) { const k = String(id);
  // final70 owner captured when payment STARTED; never steal/rebind an
  // existing entry owned by another account (shared phone switch race).
  if (payConfirmingIds.has(k) && payConfirmingOwner[k] && owner && payConfirmingOwner[k] !== owner) return;
  payConfirmingIds.add(k); payConfirmingAt[k] = Date.now();
  payConfirmingOwner[k] = owner || payConfirmingOwner[k] || payOwnerNow(); payPersistSave(); }
function payConfirmingClear(id, owner) { const k = String(id);
  // final70 only the owning account (or an explicit captured owner from
  // the payment that just resolved) may clear an entry; another
  // account's confirming/idempotency state is never deleted here.
  const cur = payConfirmingOwner[k] || '';
  if (cur && owner && cur !== owner) return;
  if (cur && !owner && !payOwnerMine(cur)) return;
  payConfirmingIds.delete(k); delete payConfirmingAt[k]; delete payConfirmingOwner[k];
  if (!payIdemOwner[k] || !owner || payIdemOwner[k] === owner || payOwnerMine(payIdemOwner[k])) {
    delete payOnlineIdemKeys[k]; delete payIdemOwner[k]; }
  payPersistSave(); }
// Reconcile against server truth: paid, terminal (failed/cancelled/
// refunded/expired/stale/…) or a stale confirming mark resolves;
// anything else keeps the confirming block.
function payConfirmingReconcile(b) {
  if (!b || b.id == null) return;
  const k = String(b.id);
  if (payConfirmingIds.has(k) && !payOwnerMine(payConfirmingOwner[k])) {
    // final70 legacy unbound entry: adopt ONLY when this booking's
    // phone is the current customer's phone; another account's entry
    // (or an unmatched legacy one) is preserved untouched. A stale
    // legacy entry (>72h) is dropped so it cannot block forever.
    const myPhone = String(store.get('yt_cust_phone') || '').replace(/\D/g, '').slice(-10);
    const bPhone = String(b.phone || '').replace(/\D/g, '').slice(-10);
    if (!payConfirmingOwner[k] && myPhone && bPhone && myPhone === bPhone && payOwnerNow() && !payOwnerNow().startsWith('guest')) {
      payConfirmingOwner[k] = payOwnerNow(); payPersistSave();
    } else {
      if (!payConfirmingOwner[k] && Date.now() - (payConfirmingAt[k] || 0) > PAY_CONFIRMING_STALE_MS) payConfirmingClear(b.id);
      return;
    }
  }
  const st = String(b.onlinePayment?.status || '').toLowerCase();
  if (st === 'paid' || b.onlinePayment?.paid === true) { paidBookingIds.add(k); paidBookingOwner[k] = payOwnerNow(); payConfirmingClear(b.id); }
  else if (PAY_TERMINAL.includes(st) || ['cancelled', 'deleted'].includes(String(b.status || '').toLowerCase())) payConfirmingClear(b.id);
  else if (payConfirmingHas(b.id) && Date.now() - (payConfirmingAt[String(b.id)] || 0) > PAY_CONFIRMING_STALE_MS) payConfirmingClear(b.id); // stale
}
// final70 verify success must be EXPLICIT: paid/credited === true or a
// paid-family status. An empty {} (or {ok:true} with no paid field) is
// NOT paid — caller treats it as confirming, never paid, so a blank/
// truncated verify reply can never mark a trip paid or credit a wallet.
const verifyPaidOk = v => !!v && typeof v === 'object'
  && v.paid !== false && v.credited !== false
  && (v.paid === true || v.credited === true
      || ['paid', 'credited', 'success', 'completed', 'approved']
        .includes(String(v.status || '').toLowerCase()))
  && !['pending', 'confirming', 'created', 'initiated', 'unpaid', ...PAY_TERMINAL]
    .includes(String(v.status || '').toLowerCase());
const isTripPaid = b => !!b && (b.onlinePayment?.status === 'paid'
  || (paidBookingIds.has(String(b.id)) && payOwnerMine(paidBookingOwner[String(b.id)]))); // final70 paid set account-bound
const billTotalOk = b => Number.isFinite(Number(b?.bill?.total)) && Number(b.bill.total) > 0;
function refreshAfterPayment(b) { // final59 trips/detail/thanks/track all refresh
  try { if (trackBooking && String(trackBooking.id) === String(b.id)) { trackBooking.onlinePayment = b.onlinePayment; drawTrack(); } } catch {}
  try { const cp = document.querySelector('#ctdPay'); if (cp) { const m = cp.closest('.modal'); if (m) m.remove(); custTripDetail(b); } } catch {}
  try { if (view === 'book') loadMyTrips(); } catch {}
}
async function payTripOnline(b, msgEl, btnEl, onPaid) {
  if (!b || isTripPaid(b) || !billTotalOk(b)) return;
  if (payConfirmingHas(b.id)) { if (msgEl) msgEl.textContent = L('⏳ கட்டணம் உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள்.', '⏳ Payment is confirming — do not pay again.'); return; }
  const bid = String(b.id);
  if (payOnlineInFlight.has(bid)) return; // double-tap: one checkout only
  if (window.__ytSwReloading) return; // final70 SW reload imminent: never start checkout into it
  payOnlineInFlight.add(bid);
  const payOwner = payOwnerNow(); // final70 captured: switch during checkout cannot rebind
  if (!payOnlineIdemKeys[bid] || (payIdemOwner[bid] && !payOwnerMine(payIdemOwner[bid]))) {
    // final69/70 never reuse another account's key; a legacy unbound key
    // for THIS booking is reused as-is (server dedupe, owner stays '')
    // so an upgrade-era payment can never be charged twice.
    payOnlineIdemKeys[bid] = 'yt-pay-' + bid + '-' +
      (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2, 12));
    payIdemOwner[bid] = payOwner;
  }
  const idempotencyKey = payOnlineIdemKeys[bid]; payPersistSave(); // key survives reload
  const payCap = ytSessionCapture('customer');
  ytBusyInc(); // final59/70 bug-ai/SW must not reload mid-payment
  const payBtns = () => [...document.querySelectorAll('#payOnlineBtn,#payOnlineBtnTrack,#ctdPay,.myPay[data-id="' + bid + '"]')];
  const setBtns = dis => { payBtns().forEach(x => { x.disabled = dis; }); if (btnEl) btnEl.disabled = dis; };
  let settled = false;
  const release = paid => {
    if (settled) return; settled = true;
    payOnlineInFlight.delete(bid);
    if (paid) { delete payOnlineIdemKeys[bid]; delete payIdemOwner[bid]; payPersistSave(); } // next trip/attempt gets a fresh key
    ytBusyDec();
    if (!paid) setBtns(false); // dismissed/failed: customer may retry (same key)
  };
  setBtns(true);
  try {
    const o = await api('/api/customer/razorpay-order', { body: { bookingId: b.id, code: b.code, idempotencyKey } }, 'customer');
    if (!ytSessionStill('customer', payCap)) { release(false); return; }
    if (!window.Razorpay) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://checkout.razorpay.com/v1/checkout.js'; sc.crossOrigin = 'anonymous'; sc.referrerPolicy = 'strict-origin-when-cross-origin'; sc.onload = res; sc.onerror = rej; /* Razorpay serves a rolling checkout.js: SRI would break payments, CSP pins the origin */ document.head.appendChild(sc); });
    if (!ytSessionStill('customer', payCap)) { release(false); return; } // final68 checkout never opens under next account
    const rz = new window.Razorpay({
      key: o.keyId, amount: o.amountPaise || o.amount, currency: o.currency || 'INR', name: 'YT Cabs', description: o.description, order_id: o.orderId,
      prefill: { name: b.name || '', contact: b.phone || '' }, theme: { color: '#111111' },
      method: { upi: true, card: true, netbanking: true, wallet: true },
      config: { display: { blocks: { banks: { name: 'Pay using UPI / Card / Netbanking / Wallet', instruments: [{ method: 'upi' }, { method: 'card' }, { method: 'netbanking' }, { method: 'wallet' }] } }, sequence: ['block.banks'], preferences: { show_default_blocks: false } } },
      handler: async resp => {
        try {
          const v = await api('/api/customer/razorpay-verify', { body: { ...resp, bookingId: b.id, idempotencyKey } }, 'customer');
          if (!verifyPaidOk(v)) throw new Error('confirming'); // paid:false -> confirming, not paid
          paidBookingIds.add(String(b.id)); paidBookingOwner[String(b.id)] = payOwner; payConfirmingClear(b.id, payOwner);
          b.onlinePayment = { status: 'paid', method: 'online', amount: b.bill?.total, onlinePayAvailable: false };
          release(true);
          if (!ytSessionStill('customer', payCap)) return; // no redraw/thanks under a new session
          if (msgEl) msgEl.textContent = L('✅ கட்டணம் செலுத்தியாச்சு. நன்றி!', '✅ Paid online. Thank you!');
          refreshAfterPayment(b);
          if (onPaid) try { onPaid(); } catch {}
        } catch (e) { // verify-failure = confirming state, persisted, same key kept, buttons stay disabled
          payConfirmingMark(b.id, payOwner); ytBusyDec();
          if (msgEl && ytSessionStill('customer', payCap)) msgEl.textContent = L('⏳ கட்டணம் முடிந்தது; உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள்.', '⏳ Payment done; confirming — do not pay again.');
          payOnlineInFlight.delete(String(b.id)); settled = true; setBtns(true);
          if (ytSessionStill('customer', payCap)) setTimeout(() => { try { if (ytSessionStill('customer', payCap)) loadMyTrips(); } catch {} }, 4000);
        }
      },
      modal: { ondismiss: () => release(false) },
    });
    rz.on('payment.failed', () => { if (msgEl && ytSessionStill('customer', payCap)) msgEl.textContent = L('கட்டணம் தோல்வி — மீண்டும் முயலுங்கள் அல்லது பணமாகச் செலுத்துங்கள்.', 'Payment failed — retry or pay cash.'); release(false); });
    rz.open();
  } catch (e) { release(false); if (!ytSessionStill('customer', payCap)) return; if (msgEl) msgEl.textContent = e.message; else alert(e.message); }
}
const onlinePayHtml = b => isTripPaid(b) // paid checked BEFORE onlinePayAvailable, total guarded
  ? `<p><b>${L('✅ ஆன்லைனில் செலுத்தியாச்சு', '✅ Paid online')}</b></p>`
  : payConfirmingHas(b.id) // final59 confirming renders everywhere, Pay never reappears
    ? `<p><b>${L('⏳ கட்டணம் உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள்.', '⏳ Payment is confirming — do not pay again.')}</b></p>`
    : (b.onlinePayment?.onlinePayAvailable && billTotalOk(b))
      ? `<p><b>${L('கட்டணம் செலுத்துங்க', 'Pay')}</b></p><button class="big" id="payOnlineBtn">⚡ ${L('ஆன்லைனில் UPI செலுத்து', 'Pay Online UPI')} ${money(b.bill.total)}</button><p class="muted">${L('அல்லது பணமாக ஓட்டுநரிடம் செலுத்துங்க', 'or pay Cash to driver')}</p><p class="muted" id="payOnlineMsg"></p>` : '';

// Trip-end thank-you popup (customer side only): shown ONCE per trip when
// the trip completes (live poll transition, or next app open within 24h).
// Seen booking ids are kept in localStorage so it never repeats.
let thanksPopupFor = null;
let thanksPopupTimer = null;
function maybeShowTripThanks(b, force = false) {
  if (!b || b.status !== 'completed' || !b.bill || view !== 'book' || !hasSession('customer')) return false;
  const myPhone = String(store.get('yt_cust_phone') || '').replace(/\D/g, '').slice(-10);
  const bPhone = String(b.phone || '').replace(/\D/g, '').slice(-10);
  if (myPhone && bPhone && myPhone !== bPhone) return false; // another account's trip: never thanks/cache
  if (thanksPopupFor === b.id || document.querySelector('.thanks-popup')) return false;
  let seen = []; try { seen = JSON.parse(store.get('yt_thanks_seen') || '[]'); } catch {}
  if (!Array.isArray(seen)) seen = [];
  if (seen.includes(b.id)) return false;
  if (!force && b.completedAt && Date.now() - b.completedAt > 24 * 3600 * 1000) return false; // old trip: no popup
  // final57: do NOT mark seen yet. Unpaid (cash / online unavailable /
  // online pending) popup must stay until dismissed or paid; only then
  // is it marked seen, so it can never vanish unpaid and never reappear.
  thanksPopupFor = b.id;
  const bill = b.bill;
  // Rotate 12 celebration designs every time (flower/heart/star/sun/moon/
  // lotus/butterfly/diya/balloon/crown/diamond/rainbow/fireworks).
  // The last design is remembered, so the same design never repeats back-to-back.
  const thanksDesigns = [
    { name: 'flower', center: '❤', ring: '', float: '✿' },
    { name: 'heart', center: '❤', ring: '♥', float: '♥' },
    { name: 'star', center: '★', ring: '★', float: '★' },
    { name: 'sun', center: '☀', ring: '', float: '✦' },
    { name: 'moon', center: '☾', ring: '✦', float: '✦' },
    { name: 'lotus', center: '🪷', ring: '', float: '❀' },
    { name: 'butterfly', center: '🦋', ring: '🦋', float: '✿' },
    { name: 'diya', center: '🪔', ring: '✦', float: '✦' },
    { name: 'balloon', center: '🎈', ring: '●', float: '●' },
    { name: 'crown', center: '♛', ring: '◆', float: '◆' },
    { name: 'diamond', center: '◆', ring: '◆', float: '✦' },
    { name: 'rainbow', center: '🌈', ring: '', float: '☁' },
    { name: 'fireworks', center: '✺', ring: '✺', float: '✦' },
  ];
  let lastDesign = -1; try { lastDesign = parseInt(store.get('yt_thanks_design'), 10); } catch {}
  const designIdx = Number.isFinite(lastDesign) && lastDesign >= 0
    ? (lastDesign + 1) % thanksDesigns.length
    : Math.floor(Math.random() * thanksDesigns.length);
  store.set('yt_thanks_design', String(designIdx));
  const design = thanksDesigns[designIdx];
  const ring = Array.from({ length: 12 }, (_, i) => `<span class="thanks-ray" style="--i:${num(i)}">${esc(design.ring)}</span>`).join('');
  const floats = Array.from({ length: 14 }, (_, i) => `<span class="thanks-float" style="--i:${num(i)}">${esc(design.float)}</span>`).join('');
  const modal = showModal(`<div class="thanks-popup thanks-${idAttr(design.name)}" data-design="${idAttr(design.name)}">
    <div class="thanks-bg" aria-hidden="true">${floats}</div>
    <div class="thanks-hero" aria-hidden="true"><div class="thanks-ring">${ring}</div><div class="thanks-center">${esc(design.center)}</div></div>
    <h3>${L('YT Cabs-ஐ தேர்ந்தெடுத்ததற்கு நன்றி!', 'Thank you for choosing YT Cabs!')}</h3>
    <p class="thanks-sub">${L('உங்கள் பயணம் இனிதாக அமைந்தது என்று நம்புகிறோம்.', 'We hope you had a pleasant trip.')}</p>
    <p class="muted">${esc(b.pickup)} → ${esc(b.drop)}${b.driver ? `<br>🧑‍✈️ ${esc(b.driver.name)} · ${esc(b.driver.vehicleNo || '')}` : ''}</p>
    <p class="bill-total">${money(bill.total)}</p>
    <div class="kv"><span>${num(bill.km)} km · ${L('கட்டணம்', 'Fare')}</span><b>${money(bill.distanceFare)}</b></div>
    ${bill.waitingCharge ? `<div class="kv"><span>${L('காத்திருப்பு', 'Waiting')}</span><b>${money(bill.waitingCharge)}</b></div>` : ''}
    ${bill.emptyCharge ? `<div class="kv"><span>${L('கூடுதல் தூரம்', 'Empty')}</span><b>${money(bill.emptyCharge)}</b></div>` : ''}
    ${bill.toll ? `<div class="kv"><span>${L('சுங்கம்', 'Toll')}</span><b>${money(bill.toll)}</b></div>` : ''}
    ${bill.parking ? `<div class="kv"><span>${L('நிறுத்தம்', 'Parking')}</span><b>${money(bill.parking)}</b></div>` : ''}
    
    ${onlinePayHtml(b)}
    <button class="ghost thanks-bill" id="thanksBill">🧾 ${t('bill')}</button>
    <p class="thanks-rate">${L('ஓட்டுநருக்கு மதிப்பீடு கொடுங்கள்', 'Rate your driver')}</p>
    <div class="stars" id="thanksStars">${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" class="${b.rating >= n ? 'on' : ''}">★</button>`).join('')}</div>
    <p class="muted" id="thanksMsg">${b.rating ? L('⭐ மதிப்பீட்டிற்கு நன்றி!', '⭐ Thanks for rating!') : ''}</p>
    <p class="muted" id="thanksAutoClose">${L('5 வினாடிகளில் தானாக மூடும்', 'Closes automatically in 5 seconds')}</p>
  </div>`);
  const thanksCard = modal.querySelector('.card'); if (thanksCard) thanksCard.classList.add('thanks-card', 'thanks-card-' + design.name);
  // Auto-close after 5s only if untouched. Any interaction — rating stars,
  // bill button, or a tap anywhere on the popup — cancels the timer and
  // keeps it open until the customer taps OK.
  const thanksCap = ytSessionCapture('customer');
  const markThanksSeen = () => {
    if (!ytSessionStill('customer', thanksCap)) return; // logout/switch: do not write seen-cache
    let cur = []; try { cur = JSON.parse(store.get('yt_thanks_seen') || '[]'); } catch {}
    if (!Array.isArray(cur)) cur = [];
    if (!cur.includes(b.id)) cur.push(b.id);
    store.set('yt_thanks_seen', JSON.stringify(cur.slice(-50)));
  };
  const dismissThanks = () => {
    if (thanksPopupTimer) { clearTimeout(thanksPopupTimer); thanksPopupTimer = null; }
    markThanksSeen(); // dismissed (or paid then dismissed): never show again
    if (thanksPopupFor === b.id) thanksPopupFor = null;
    modal.remove();
  };
  modal.__ytOnDismiss = dismissThanks; // Android Back closes via this
  const okBtn = modal.querySelector('[data-modal-ok]');
  if (okBtn) { okBtn.removeAttribute('onclick'); okBtn.onclick = dismissThanks; }
  const keepThanksPopupOpen = () => {
    if (!isTripPaid(b)) return; // unpaid: no timer to cancel, stays open
    if (thanksPopupTimer) { clearTimeout(thanksPopupTimer); thanksPopupTimer = null; }
    const hint = $('#thanksAutoClose'); if (hint) hint.remove();
  };
  if (thanksPopupTimer) clearTimeout(thanksPopupTimer);
  const thanksHint = $('#thanksAutoClose');
  if (isTripPaid(b)) {
    markThanksSeen();
    thanksPopupTimer = setTimeout(dismissThanks, 5000);
  } else if (thanksHint) {
    // unpaid: NO auto-close, whether online pay is offered or cash-only
    thanksHint.textContent = payConfirmingHas(b.id) ? L('⏳ கட்டணம் உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள்.', '⏳ Payment is confirming — do not pay again.') : b.onlinePayment?.onlinePayAvailable
      ? L('ஆன்லைனில் அல்லது பணமாகச் செலுத்திய பிறகு சரி அழுத்துங்கள். என் பயணங்களிலும் செலுத்தலாம்', 'Pay Online or Cash — tap OK after paying. Also available in My Trips')
      : L('ஓட்டுநரிடம் பணமாகச் செலுத்துங்கள் — செலுத்திய பிறகு சரி அழுத்துங்கள்', 'Please pay cash to the driver — tap OK after paying');
  }
  modal.addEventListener('pointerdown', keepThanksPopupOpen);
  const bb = $('#thanksBill'); if (bb) bb.onclick = () => { keepThanksPopupOpen(); downloadBill(b, 'customer'); };
  const pb = $('#payOnlineBtn'); if (pb) pb.onclick = () => { payTripOnline(b, $('#payOnlineMsg'), pb, () => {
    markThanksSeen(); // paid: seen now, popup may auto-close
    const h = $('#thanksAutoClose'); if (h) h.textContent = L('5 வினாடிகளில் தானாக மூடும்', 'Closes automatically in 5 seconds');
    if (thanksPopupTimer) clearTimeout(thanksPopupTimer);
    thanksPopupTimer = setTimeout(dismissThanks, 5000);
  }); };
  document.querySelectorAll('#thanksStars button').forEach(st => st.onclick = async () => {
    keepThanksPopupOpen();
    const rateCap = ytSessionCapture('customer'); // final68
    try {
      await api('/api/rate', { body: { bookingId: b.id, code: b.code, stars: +st.dataset.n } }, 'customer');
      if (!ytSessionStill('customer', rateCap)) return; // no redraw/msg under next account
      b.rating = +st.dataset.n;
      if (trackBooking && trackBooking.id === b.id) { trackBooking.rating = b.rating; drawTrack(); }
      document.querySelectorAll('#thanksStars button').forEach(x => x.classList.toggle('on', +x.dataset.n <= b.rating));
      const m = $('#thanksMsg'); if (m) m.textContent = L('⭐ மதிப்பீட்டிற்கு நன்றி!', '⭐ Thanks for rating!');
    } catch (e) { if (!ytSessionStill('customer', rateCap)) return; const m = $('#thanksMsg'); if (m) m.textContent = e.message; }
  });
  return true;
}

// ---------- Cloudflare Turnstile (optional bot check) ----------
// Only active when the server sends a site key via /api/public-settings
// (both TURNSTILE_SITE_KEY + TURNSTILE_SECRET_KEY set). No key = no widget,
// no script loaded, login/register behave exactly as before.
let turnstileScriptLoading = false;
function turnstileSlot(id) { return `<div class="cf-turnstile-slot" id="${idAttr(id)}" style="margin:8px 0"></div>`; }
function mountTurnstile() {
  const key = settings.turnstileSiteKey;
  if (!key) return;
  const slots = [...document.querySelectorAll('.cf-turnstile-slot')].filter(el => !el.dataset.rendered);
  if (!slots.length) return;
  const renderAll = () => {
    if (!window.turnstile) return;
    slots.forEach(el => {
      if (el.dataset.rendered || !document.body.contains(el)) return;
      el.dataset.rendered = '1';
      try {
        el.dataset.widgetId = window.turnstile.render(el, {
          sitekey: key, theme: 'auto', size: 'flexible',
          callback: tok => { el.dataset.token = tok; },
          'expired-callback': () => { el.dataset.token = ''; },
          'error-callback': () => { el.dataset.token = ''; },
        });
      } catch { el.dataset.rendered = ''; }
    });
  };
  if (window.turnstile) { renderAll(); return; }
  if (turnstileScriptLoading) { setTimeout(mountTurnstile, 600); return; }
  turnstileScriptLoading = true;
  const sc = document.createElement('script');
  sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  sc.async = true; sc.defer = true; sc.crossOrigin = 'anonymous'; sc.referrerPolicy = 'strict-origin-when-cross-origin'; // rolling script: no SRI, CSP pins origin
  sc.onload = () => { turnstileScriptLoading = false; renderAll(); };
  sc.onerror = () => { turnstileScriptLoading = false; };
  document.head.appendChild(sc);
}
function turnstileToken(id) {
  if (!settings.turnstileSiteKey) return '';
  const el = document.getElementById(id);
  if (!el) return '';
  if (el.dataset.token) return el.dataset.token;
  const hidden = el.querySelector('input[name="cf-turnstile-response"]');
  return hidden ? hidden.value : '';
}
function resetTurnstile(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.dataset.token = '';
  try { if (window.turnstile && el.dataset.widgetId !== undefined) window.turnstile.reset(el.dataset.widgetId); } catch {}
}

// ---------- customer booking ----------
function custAuthForm() {
  return `<div class="card sheet"><div class="grab"></div>
    <h2 class="hero-title">${L('நம்ம கரூர், நம்ம கேப்.', 'Our Karur, our cab.')}</h2>
    <p class="hero-sub">${L('முன்பதிவு செய்ய, வாகனத்தைப் பார்க்க, பழைய பயண ரசீது எடுக்க — முதலில் உள்நுழையுங்கள் அல்லது பதிவு செய்யுங்கள்.', 'Login or register first to book, track your cab and download old trip bills.')}</p>
    <div class="fare-pill">${L('முதல் 5 km ₹100', 'First 5 km ₹100')}</div>
    <p class="trust-line">${L('Verified drivers • Fixed fare', 'Verified drivers • Fixed fare')}</p>
    <label>${t('name')} <span class="muted">(${L('புதியவர்களுக்கு', 'new users')})</span></label><input id="cname" autocomplete="name" placeholder="${L('உங்கள் பெயர்', 'Your name')}" value="${esc(store.get('yt_cust_name') || '')}">
    <label>${t('phone')}</label><input id="cphone" inputmode="tel" autocomplete="tel" placeholder="98XXXXXXXX" value="${esc(store.get('yt_cust_phone') || '')}">
    <label>${t('password')}</label><input id="cpass" type="password" autocomplete="current-password" placeholder="••••••">
    ${turnstileSlot('ts-cust')}
    <button class="big" id="clogin">${t('login')} →</button>
    <button class="big ghost" id="creg">${L('புதிய கணக்கு உருவாக்கு', 'Create new account')}</button>
    <button class="big ghost" id="cforgot">${L('Password மறந்துட்டீங்களா?', 'Forgot password?')}</button>
    <p class="muted msg" id="authMsg"></p></div>`;
}
function wireCustAuth() {
  const custAuth = async path => {
    if (path.includes('register') && newPasswordBad($('#cpass').value, 6)) { $('#authMsg').textContent = newPasswordMsg(6); return; } // final57
    const formEl = $('#clogin'), enteredPhone = $('#cphone').value.trim(); // final68
    // final69: both auth buttons disabled while pending (double-tap /
    // login+register race), session captured so a logout/switch in
    // another tab during the await drops this login instead of
    // clobbering the newer session.
    const authBtns = [$('#clogin'), $('#creg')].filter(Boolean);
    if (authBtns.some(b => b.disabled)) return;
    authBtns.forEach(b => { b.disabled = true; });
    const loginCap = { gen: ytSessionGen.customer || 0, sig: ytSessionSig('customer') };
    const loginStill = () => (ytSessionGen.customer || 0) === loginCap.gen && ytSessionSig('customer') === loginCap.sig;
    try {
      const r = await api(path, { body: { name: $('#cname').value.trim(), phone: enteredPhone, password: $('#cpass').value, turnstileToken: turnstileToken('ts-cust') } });
      if (!formEl || !formEl.isConnected || !loginStill()) { delete r.token; return; } // switched/logged out meanwhile: never save this login over B
      if (claimPendingOf(r)) { $('#authMsg').textContent = claimPendingMsg(); return; } // not logged in
      if (!saveToken('customer', r.token, r.role, true, cleanSaved(r.phone) || enteredPhone)) { delete r.token; $('#authMsg').textContent = L('உள்நுழைய முடியவில்லை — மீண்டும் முயலுங்கள்.', 'Login failed — please try again.'); return; } delete r.token; /* final59 web discards bearer (cookie-only) */ store.set('yt_cust_name', cleanSaved(r.name) || ''); store.set('yt_cust_phone', cleanSaved(r.phone) || enteredPhone); try { if (ytTabSigs) ytTabSigs.customer = ytSessionSig('customer'); } catch {}
      view = 'book'; syncTabs(); renderBook(); robotWelcome('customer', cleanSaved(r.name) || store.get('yt_cust_name'));
    } catch (e) { if (!formEl || !formEl.isConnected || !loginStill()) return; resetTurnstile('ts-cust'); const am = $('#authMsg'); if (am) am.textContent = e.message; }
    finally { authBtns.forEach(b => { if (b.isConnected) b.disabled = false; }); }
  };
  mountTurnstile();
  if ($('#clogin')) { $('#clogin').onclick = () => custAuth('/api/login-customer'); $('#creg').onclick = () => custAuth('/api/register-customer'); }
  if ($('#cforgot')) $('#cforgot').onclick = async () => { // final82 Admin-assisted reset
    const phone = $('#cphone').value.trim(), np = prompt(L('புதிய password போடுங்க (குறைந்தது 6 எழுத்து). நிர்வாகி சரிபார்த்து ஒப்புதல் கொடுத்த பிறகு இது வேலை செய்யும்.', 'Enter a new password (at least 6 characters). It works after Admin verifies and approves.'));
    if (!np) return;
    try { const r = await api('/api/password-reset-request', { body: { role: 'customer', phone, newPassword: np } }); $('#authMsg').textContent = r.message || L('கோரிக்கை பதிவாகிவிட்டது.', 'Request recorded.'); }
    catch (e) { $('#authMsg').textContent = e.message; }
  };
}

// final32: Customer APK download card — WEBSITE Book page only, clearly
// ONE place only at the BOTTOM (final35). Inside any APK (ytAppMode) it never shows;
// in-app update banner handles updates there instead.
const customerApkCard = () => ytAppMode ? '' : `<div class="card sheet-static customer-apk-card" style="border:3px solid var(--yellow,#f5c518);text-align:center;margin-bottom:48px">
  <h3 class="card-title">📱 ${L('YT Cabs வாடிக்கையாளர் செயலி','YT Cabs Customer App')} v5.0</h3>
  <p class="muted">${L('வாடிக்கையாளர் செயலியை இங்கிருந்து பதிவிறக்கி நிறுவுங்கள். வேகமாக முன்பதிவு செய்யலாம்.','Download and install the Customer App here for faster booking.')}</p>
  <a href="/downloads/yt-cabs-customer.apk" download="yt-cabs-customer.apk"><button type="button" class="big yellow">⬇️ ${L('வாடிக்கையாளர் செயலியைப் பதிவிறக்கு','Download Customer App')} (v5.0)</button></a>
  <p class="muted">Android · v5.0 · ${L('வாடிக்கையாளர்களுக்கு மட்டும்','Customers only')}</p></div>`;
function syncTripTypeBtns() { // Drop/Round toggle always mirrors tripType
  document.querySelectorAll('.tripTypeBtn').forEach(x => { const on = x.dataset.trip === tripType;
    x.classList.toggle('ghost', !on); x.setAttribute('aria-pressed', String(on)); });
}
// BOOKING-VALIDATE-START (extracted by offline tests; keep self-contained)
// final64: same-place / zero-km trips and past date-times are blocked in
// the UI before any booking call. Returns '' or 'same' | 'past' | 'badwhen'.
function placeDistKm(a, b) {
  if (!a || !b) return null;
  const la = Number(a.lat), ln = Number(a.lng), lb = Number(b.lat), lo = Number(b.lng);
  if (![la, ln, lb, lo].every(Number.isFinite)) return null;
  const rad = x => x * Math.PI / 180;
  const h = Math.sin(rad(lb - la) / 2) ** 2 + Math.cos(rad(la)) * Math.cos(rad(lb)) * Math.sin(rad(lo - ln) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}
function bookingInputError(o) {
  const normPlace = v => String(v || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
  const p = normPlace(o && o.pickupText), d = normPlace(o && o.dropText);
  if (p && d && p === d) return 'same'; // identical pickup/drop label
  const dist = placeDistKm(o && o.pickupPos, o && o.dropPos);
  if (dist != null && dist < 0.1) return 'same'; // same spot (<100 m apart)
  if (o && o.estKm != null && !(Number(o.estKm) > 0.05)) return 'same'; // zero-km route
  const when = String((o && o.when) || '').trim();
  if (when) {
    const t = Date.parse(when);
    if (!Number.isFinite(t)) return 'badwhen';
    // 2-minute grace: picking the current minute must not read as past.
    if (t < Number(o.now || Date.now()) - 120000) return 'past';
  }
  return '';
}
// BOOKING-VALIDATE-END
function bookingInputMsg(code) {
  return code === 'same'
    ? L('📍 ஏறும் இடமும் இறங்கும் இடமும் ஒரே இடமாக இருக்கக் கூடாது — வேறு இறங்கும் இடத்தைத் தேர்ந்தெடுங்கள்.', '📍 Pickup and drop cannot be the same place — choose a different drop place.')
    : code === 'past'
    ? L('🕐 கடந்த தேதி/நேரத்திற்கு முன்பதிவு செய்ய முடியாது — இப்போது என்றால் காலியாக விடுங்கள், அல்லது வரும் நேரத்தைப் போடுங்கள்.', '🕐 Cannot book for a past date/time — leave it empty for now, or choose a future time.')
    : L('🕐 தேதி/நேரம் சரியில்லை — மீண்டும் தேர்ந்தெடுங்கள்.', '🕐 Date/time is not valid — please choose it again.');
}
function renderBook() {
  const logged = token('customer');
  if (!logged) { // login/register first — no guest booking form
    app.innerHTML = `<div id="map" class="hero-map"></div>` + custAuthForm() + customerApkCard();
    initMap(myPos); wireCustAuth(); return;
  }
  const savedName = cleanSaved(store.get('yt_cust_name')), savedPhone = cleanSaved(store.get('yt_cust_phone'));
  // Draft restore on EVERY Book render (tab switch away/back included),
  // applied before the template so the Drop/Round toggle and vehicle
  // category render in sync with the restored values. No draft = no
  // stale coords survive into an empty form.
  const draft = bookingDraftLoad();
  if (draft) {
    if (draft.tripType === 'drop' || draft.tripType === 'round') tripType = draft.tripType;
    if (catId(draft.vehicleCategory)) vehicleCategory = catId(draft.vehicleCategory);
    pickupPos = (draft.pickup && validDraftPos(draft.pickupPos)) ? draft.pickupPos : null;
    pickupPosText = pickupPos ? draft.pickup.trim() : '';
    dropPos = (draft.drop && validDraftPos(draft.dropPos)) ? draft.dropPos : null;
    dropPosText = dropPos ? draft.drop.trim() : '';
  } else { pickupPos = null; dropPos = null; pickupPosText = ''; dropPosText = ''; }
  estKm = null; routeApprox = false; // estimate always recomputed, never restored
  app.innerHTML = `<div id="map" class="hero-map"></div>` + `<div class="card sheet"><div class="grab"></div>
    <div class="top-row"><button class="burger" id="custBurger" aria-label="${L('பட்டியல்', 'Menu')}">☰</button>
    <div class="grow"><h2 class="hero-title">${L('நம்ம கரூர், நம்ம கேப்.', 'Our Karur, our cab.')}</h2><p class="hero-sub">${L('எங்கே போகணும்?', 'Where to?')}</p>
    <div class="fare-pill">${L('முதல் 5 km ₹100', 'First 5 km ₹100')}</div></div></div>
    <div class="card active-trip" id="activeBooking" hidden><h3>📍 ${L('உங்கள் வாகனம்', 'Your cab')}</h3><div id="trackOut"></div></div>
    <button class="big loc-btn" id="allowLoc">${t('allowLoc')}</button>
    <label>${L('பயண வகையைத் தேர்ந்தெடுங்கள்', 'Choose trip type')}</label>
    <div class="segmented"><button class="${tripType==='round'?'':'ghost'} tripTypeBtn" data-trip="round" aria-pressed="${tripType==='round'}">${t('roundTrip')}</button><button class="${tripType==='drop'?'':'ghost'} tripTypeBtn" data-trip="drop" id="dropBtn" aria-pressed="${tripType==='drop'}">${t('dropTaxi')}</button></div>
    <p class="muted" id="tripTypeMsg">${L('ஒரு வழிப் பயணம்: 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும்.', 'Drop Taxi: only for trips over 50 km.')}</p>
    <div class="route-box"><div class="route-row"><span class="dot pickup-dot"></span><div class="route-field"><label>${t('pickup')}</label><div class="place-wrap"><input id="pickup" placeholder="${L('கரூர் பேருந்து நிலையம்', 'Karur bus stand')}" autocomplete="off"><div class="place-suggest" id="pickupSuggest" hidden></div></div></div></div><div class="route-line"></div><div class="route-divider"></div><div class="route-row"><span class="dot drop-dot"></span><div class="route-field"><label>${t('drop')}</label><div class="place-wrap"><input id="drop" placeholder="${L('ஈரோடு', 'Erode')}" autocomplete="off"><div class="place-suggest" id="dropSuggest" hidden></div></div></div></div></div>
    <input id="name" type="hidden" value="${esc(savedName)}"><input id="phone" type="hidden" value="${esc(savedPhone)}">
    <label>${L('வாகன வகை — இந்தத் தூரத்திற்கான கட்டணம்', 'Vehicle category — fare for this distance')}</label>
    <div id="catSeg" class="cat-cards"></div>
    <label>${t('when')} <span class="muted">(${L('விருப்பம் — இப்போது என்றால் காலியாக விடுங்கள்', 'optional — leave empty for now')})</span></label><input id="when" type="datetime-local">
    <div class="fare-bar"><p class="fare" id="fareBox"></p></div>
    <button class="big yellow" id="bookBtn">🚕 ${t('book')}</button>
    <p class="muted msg" id="bookMsg"></p></div>` + customerApkCard() + `
    <div class="drawer-wrap${custMenuOpen ? ' open' : ''}" id="custDrawer"><div class="drawer-backdrop" id="custBackdrop"></div>
    <aside class="drawer" aria-label="${L('பட்டியல்', 'Menu')}">
      <div class="drawer-head">${safeImgSrc(custProfile?.photo) ? `<img class="avatar" src="${imgSrcAttr(custProfile.photo)}">` : `<span class="avatar" style="display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:900;background:var(--yellow)">${esc((savedName || 'Y').trim().charAt(0).toUpperCase())}</span>`}
      <div class="grow"><b>${esc(savedName)}</b><span class="muted">${esc(savedPhone)}</span></div>
      <button class="drawer-close" id="custDrawerClose" aria-label="${L('மூடு', 'Close')}">✕</button></div>
      <div class="menu-actions">
        <button type="button" class="ghost cust-menu-item" id="custMyTripsBtn" aria-expanded="${custMenuSection==='trips'}"><span class="menu-ico">🚖</span><span class="menu-label-text">${L('என் பயணங்கள்', 'My Trips')}</span> <i>›</i></button>
        <button type="button" class="ghost cust-menu-item" id="custProfileBtn" aria-expanded="${custMenuSection==='profile'}"><span class="menu-ico">👤</span><span class="menu-label-text">${L('சுயவிவரம் திருத்து', 'Edit profile')}</span> <i>›</i></button>
      </div>
      <section id="custPanelTrips"${custMenuSection==='trips'?'':' hidden'}>
        <button type="button" class="ghost cust-back">← ${L('பின்', 'Back')}</button>
        <h3><span class="menu-ico">🚖</span><span class="menu-label-text">${L('என் பயணங்கள்', 'My Trips')}</span></h3>
        <div id="myTrips"><p class="muted">…</p></div>
      </section>
      <section id="custPanelProfile"${custMenuSection==='profile'?'':' hidden'}>
        <button type="button" class="ghost cust-back">← ${L('பின்', 'Back')}</button>
        <h3><span class="menu-ico">👤</span><span class="menu-label-text">${L('சுயவிவரம் திருத்து', 'Edit profile')}</span></h3>
        <div id="custProfileBox"><p class="muted">…</p></div>
      </section>
      <div class="menu-label">${L('கணக்கு', 'Account')}</div>
      <div class="menu-actions"><button class="ghost" id="logout">🚪 ${t('logout')}</button></div>
    </aside></div>`;
  initMap(myPos);
  loadMyTrips();
  { // visually restore the draft into the fresh inputs (every render)
    if (draft) { draftRestored = true;
      if (draft.pickup) $('#pickup').value = draft.pickup;
      if (draft.drop) $('#drop').value = draft.drop;
      if (draft.when) $('#when').value = draft.when;
      if (draft.pickup || draft.drop) $('#bookMsg').textContent = L('📝 சேமித்த விவரம் வந்தது — இது இன்னும் முன்பதிவு ஆகவில்லை. இணையம் இருந்தால் முன்பதிவு அழுத்துங்கள்.',
        '📝 Saved draft restored — this is not booked yet. Tap Book when online.');
      if (draft.pickup && draft.drop) setTimeout(() => { try { updateFare(); } catch {} }, 0); // refresh estimate
    }
    syncTripTypeBtns(); // toggle class + aria-pressed match restored tripType
    { const whenEl = $('#when'); // final64 past date-times not selectable
      if (whenEl) { const n = new Date(); whenEl.min = new Date(n.getTime() - n.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
        whenEl.addEventListener('change', () => { const code = bookingInputError({ when: whenEl.value });
          if (code) $('#bookMsg').textContent = bookingInputMsg(code); }); } }
    if (!pickupPos) removeMarker('pickup'); // no stale marker for empty/unlocated text
    if (!dropPos) removeMarker('drop');
    ['pickup', 'drop', 'when'].forEach(id => { const el = document.getElementById(id);
      if (el) el.addEventListener('input', () => {
        // text edit invalidates that side's coords BEFORE saving
        if (id === 'pickup') { pickupPos = null; pickupPosText = ''; }
        if (id === 'drop') { dropPos = null; dropPosText = ''; }
        if (id !== 'when') { estKm = null; routeApprox = false; }
        bookingDraftSave();
      }); });
  }
  const setCustMenu = open => { custMenuOpen = open; const d = $('#custDrawer'); if (d) d.classList.toggle('open', open); };
  $('#custBurger').onclick = () => setCustMenu(true);
  $('#custDrawerClose').onclick = () => setCustMenu(false);
  $('#custBackdrop').onclick = () => setCustMenu(false);
  const setCustSection = sec => { custMenuSection = sec;
    const tp = $('#custPanelTrips'), pp = $('#custPanelProfile');
    if (tp) tp.hidden = sec !== 'trips'; if (pp) pp.hidden = sec !== 'profile';
    if (sec === 'trips') loadMyTrips(); if (sec === 'profile') loadCustProfile(); };
  $('#custMyTripsBtn').onclick = () => setCustSection(custMenuSection === 'trips' ? '' : 'trips');
  $('#custProfileBtn').onclick = () => setCustSection(custMenuSection === 'profile' ? '' : 'profile');
  document.querySelectorAll('.cust-back').forEach(b => b.onclick = () => setCustSection(''));
  $('#allowLoc').onclick = () => { const locCap = ytSessionCapture('customer'); const locPickupEl = $('#pickup'); // final68
    getLocation(async pos => {
    if (!ytSessionStill('customer', locCap) || !locPickupEl || !locPickupEl.isConnected || $('#pickup') !== locPickupEl) return; // logout/switch while GPS pending: A's location never lands in B
    pickupPos = { lat: num(pos.lat), lng: num(pos.lng) }; pickupPosText = '';
    const gpsPos = pickupPos;
    locPickupEl.value = ''; // old typed place must not pair with GPS coords
    invalidateEstimate(); estKm = null; setMarker('pickup', pickupPos, t('pickup')); if (dropPos) refreshMapSize(true, true); else if (map) mapMove(() => map.setView([pickupPos.lat, pickupPos.lng], 15), true);
    try { const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&accept-language=${encodeURIComponent(lang)}&lat=${num(pos.lat)}&lon=${num(pos.lng)}`); const j = await r.json();
      if (!ytSessionStill('customer', locCap) || $('#pickup') !== locPickupEl || pickupPos !== gpsPos) return; // final68 reverse-geocode of A never writes B's pickup/draft
      if (j.display_name) { locPickupEl.value = j.display_name.split(',').slice(0, 3).join(','); pickupPosText = locPickupEl.value.trim(); } } catch {}
    if (!ytSessionStill('customer', locCap) || $('#pickup') !== locPickupEl) return;
    bookingDraftSave(); // GPS pickup: saves coords only when reverse text bound them
    updateFare();
  }, 0, () => ytSessionStill('customer', locCap)); };
  document.querySelectorAll('.tripTypeBtn').forEach(btn => btn.onclick = () => {
    if (btn.dataset.trip === 'drop' && estKm && estKm <= (settings.dropMinKm || 50)) { showModal(`<h3>${t('dropTaxi')}</h3><p>${L(`ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். இந்தப் பயணம் ${estKm.toFixed(1)} km — சென்று திரும்பும் பயணத்தைத் தேர்ந்தெடுங்கள்.`, `Drop Taxi is only for trips over 50 km. This trip is ${estKm.toFixed(1)} km — choose Round Trip.`)}</p>`); return; }
    tripType = btn.dataset.trip; syncTripTypeBtns(); invalidateEstimate(); bookingDraftSave(); refreshEstimate(); }); // trip-type in draft
  renderCatCards();
  wirePlaceAutocomplete('pickup'); wirePlaceAutocomplete('drop');
  const upd = () => updateFare();
  $('#pickup').onchange = upd; $('#drop').onchange = upd;
  $('#bookBtn').onclick = async (ev) => { const bb = ev.currentTarget; if (bb.disabled || window.__ytSwReloading) return; bb.disabled = true; ytBusyInc(); const bookCap = ytSessionCapture('customer'); try {
    const pickupText0 = $('#pickup').value.trim(), dropText0 = $('#drop').value.trim();
    if (!pickupText0 || !dropText0) { // empty text never rides on stale coords
      if (!pickupText0) { pickupPos = null; pickupPosText = ''; }
      if (!dropText0) { dropPos = null; dropPosText = ''; }
      $('#bookMsg').textContent = L('📍 ஏறும் இடமும் இறங்கும் இடமும் போடுங்கள்.', '📍 Enter both pickup and drop places.');
      $(!pickupText0 ? '#pickup' : '#drop')?.focus(); return;
    }
    { const earlyErr = bookingInputError({ pickupText: pickupText0, dropText: dropText0, when: $('#when').value });
      if (earlyErr) { $('#bookMsg').textContent = bookingInputMsg(earlyErr);
        $(earlyErr === 'same' ? '#drop' : '#when')?.focus(); return; } }
    await updateFare(); // re-geocodes any side whose text/coords do not match
    if (!ytSessionStill('customer', bookCap)) return;
    const pickupText = $('#pickup').value.trim(), dropText = $('#drop').value.trim();
    const coordsOk = pickupText && dropText && pickupPosText === pickupText && dropPosText === dropText
      && pickupPos && dropPos && Number.isFinite(Number(pickupPos.lat)) && Number.isFinite(Number(pickupPos.lng))
      && Number.isFinite(Number(dropPos.lat)) && Number.isFinite(Number(dropPos.lng));
    if (!coordsOk) { // block: no booking with empty/mismatched place or coords
      if (!navigator.onLine) { bookingDraftSave();
        $('#bookMsg').textContent = L('📴 இணையம் இல்லை — விவரம் இந்தக் கைபேசியில் சேமிக்கப்பட்டது. இது முன்பதிவு அல்ல. இணையம் வந்ததும் மீண்டும் முன்பதிவு அழுத்துங்கள்.',
          '📴 No internet — details saved on this phone. This is NOT a booking. Tap Book again when online.'); }
      else $('#bookMsg').textContent = L('📍 இடம் கிடைக்கவில்லை — பட்டியலில் இருந்து ஏறும்/இறங்கும் இடத்தைத் தேர்ந்தெடுங்கள்.', '📍 Place not found — choose pickup/drop from the list.');
      return;
    }
    { const lateErr = bookingInputError({ pickupText, dropText, pickupPos, dropPos, estKm, when: $('#when').value });
      if (lateErr) { $('#bookMsg').textContent = bookingInputMsg(lateErr);
        $(lateErr === 'same' ? '#drop' : '#when')?.focus(); return; } }
    if (tripType === 'drop' && !(estKm > (settings.dropMinKm || 50))) { showModal(`<h3>${t('dropTaxi')}</h3><p>${L('ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். 50 km-க்குள் சென்று திரும்பும் பயணத்தைத் தேர்ந்தெடுங்கள்.', 'Drop Taxi is only for trips over 50 km. Within 50 km, choose Round Trip.')}</p>`); return; }
    // Priced-category guard: non-Sedan books only on a fresh server
    // word (estimate/availability) saying enabled+priced; stale
    // settings/cache or a restored draft can never book an unpriced
    // category that shows "Price not available".
    if (vehicleCategory !== 'sedan') {
      const src = catEstimates || catAvailability;
      const cc = src ? sanitizeCategories(src).find(c => c.id === vehicleCategory) : null;
      if (!cc || !cc.enabled || (cc.fare == null && cc.first5Fare == null)) {
        vehicleCategory = 'sedan'; renderCatCards(); bookingDraftSave();
        $('#bookMsg').textContent = L('விலை இல்லை — Sedan தேர்ந்தெடுக்கப்பட்டது. மீண்டும் முன்பதிவு அழுத்துங்கள்.', 'Price not available — Sedan selected. Tap Book again.');
        refreshEstimate(); return;
      }
    }
    try {
      const r = await api('/api/book', { body: { pickup: pickupText, drop: dropText, name: $('#name').value, phone: $('#phone').value, when: $('#when').value, tripType, vehicleCategory, pickupLat: num(pickupPos.lat), pickupLng: num(pickupPos.lng), dropLat: num(dropPos.lat), dropLng: num(dropPos.lng), estKm: tripKm() } }, 'customer');
      if (!ytSessionStill('customer', bookCap)) return; // no cache/track UI under a new session
      store.del('yt_booking_draft'); // booked for real now — draft gone
      ytBoundCacheSet('yt_track', 'customer', JSON.stringify({ phone: $('#phone').value, code: r.booking.code }));
      $('#bookMsg').innerHTML = `✅ ${L('முன்பதிவு முடிந்தது! குறியீடு', 'Booked! Code')}: <b>${esc(r.booking.code)}</b> — ${L('மேலே உங்கள் வாகனம் நேரடியாகத் தெரியும்.', 'Your cab is shown live above.')}`;
      await showTrackedBooking($('#phone').value, r.booking.code, true);
      if (ytSessionStill('customer', bookCap)) loadMyTrips(); // final68
    } catch (e) {
      if (!ytSessionStill('customer', bookCap)) return;
      if (e.status === 0) { invalidateEstimate(); bookingDraftSave(); // offline: keep draft, say plainly it is NOT booked
        $('#bookMsg').innerHTML = L('📴 இணையம் இல்லை — விவரம் இந்தக் கைபேசியில் சேமிக்கப்பட்டது. இது முன்பதிவு அல்ல. இணையம் வந்ததும் மீண்டும் முன்பதிவு அழுத்துங்கள்.',
          '📴 No internet — details saved on this phone. This is NOT a booking. Tap Book again when online.'); }
      else if (e.status === 401) { cleanupRole('customer'); renderBook(); }
      else if (e.code === 'driver_not_available') {
        $('#bookMsg').innerHTML = `🚕 ${esc(e.message)}`;
        showModal(`<h3>🚕 ${L('இந்த இடத்தில் வாகனம் இல்லை', 'Cab not available at this location')}</h3>`);
      }
      else alert(e.message);
    }
    } catch (e) { if (ytSessionStill('customer', bookCap)) alert(e.message); } finally { bb.disabled = false; ytBusyDec(); }
  };
  $('#logout').onclick = () => logoutRole('customer', renderBook); // final59 shared cleanup
}

const cancellable = b => b && ['waiting', 'offered', 'accepted', 'reached', 'odo_saved'].includes(b.status);
async function cancelBooking(b) {
  if (!cancellable(b)) return;
  const msg = L(`இந்த முன்பதிவை ரத்து செய்யவா?\n${b.pickup} → ${b.drop}\nரத்து செய்தால் வாகனம் வராது.`,
    `Cancel this booking?\n${b.pickup} → ${b.drop}\nThe cab will not come.`);
  if (!confirm(msg)) return;
  const cap = ytSessionCapture('customer');
  try {
    const r = await api('/api/cancel-booking', { body: { bookingId: b.id, code: b.code } }, 'customer');
    if (!ytSessionStill('customer', cap)) return;
    alert(L('❌ முன்பதிவு ரத்து செய்யப்பட்டது.', '❌ Booking cancelled.'));
    hideActiveBooking(); ytBoundCacheDel('yt_track'); removeMarker('cab'); loadMyTrips();
  } catch (e) { if (ytSessionStill('customer', cap)) { alert(e.message); loadMyTrips(); } }
}
function custTripDetail(b) { // completed/cancelled: bill/detail only, NO View Cab, NO call, NO driver phone
  const m = showModal(`<h3>🚖 ${L('பயண விவரம்', 'Trip detail')}</h3>
    <p><span class="pill">${statusLabel(b.status)}</span> <span class="pill">${tripLabel(b)}</span>${b.rating ? ' ⭐' + num(b.rating) : ''}</p>
    <p>🟢 <b>${L('ஏறும் இடம்', 'Pickup point')}:</b> ${esc(b.pickup)}<br>🔴 <b>${L('இறங்கும் இடம்', 'Drop / end point')}:</b> ${esc(b.drop)}</p>
    <p class="muted">${fmtDate(b.completedAt || b.cancelledAt || b.createdAt)} IST · ${L('குறியீடு', 'Code')} ${esc(b.code)}${b.driver?.name ? '<br>🧑‍✈️ ' + esc(b.driver.name) : ''}</p>
    ${b.bill ? `<p>${num(b.bill.km)} km${b.bill.gpsKm ? ' · 🛰 GPS ' + Number(b.bill.gpsKm).toFixed(1) + ' km' : ''} · ${L('கட்டணம்', 'fare')} ${money(b.bill.distanceFare)} · ${L('காத்திருப்பு', 'waiting')} ${money(b.bill.waitingCharge)} · ${L('சுங்கம்', 'toll')} ${money(b.bill.toll)} · ${L('நிறுத்தம்', 'parking')} ${money(b.bill.parking)}${discountLine(b) ? '<br><span class="offer-line">' + discountLine(b) + '</span>' : ''}<br><b>${L('மொத்தம்', 'Total')} ${money(b.bill.total)}</b></p>` : ''}
    ${onlinePayHtml(b).replace('id="payOnlineBtn"','id="ctdPay"').replace('id="payOnlineMsg"','id="ctdPayMsg"')}
    <div class="row">${b.bill ? `<button class="ghost" id="ctdBill">⬇️ ${t('bill')}</button>` : ''}
    <button class="ghost" id="ctdRebook">🔁 ${L('மீண்டும் முன்பதிவு', 'Rebook')}</button>
    <button class="ghost" id="ctdClose">${L('மூடு', 'Close')}</button></div>`);
  const cp=m.querySelector('#ctdPay'); if(cp) cp.onclick=()=>payTripOnline(b,m.querySelector('#ctdPayMsg'),cp);
  const bb = m.querySelector('#ctdBill'); if (bb) bb.onclick = () => downloadBill(b, 'customer');
  m.querySelector('#ctdClose').onclick = () => m.remove();
  m.querySelector('#ctdRebook').onclick = () => { m.remove(); custMenuOpen = false; custMenuSection = '';
    const d = $('#custDrawer'); if (d) d.classList.remove('open');
    const pk = $('#pickup'), dr = $('#drop'); if (pk) pk.value = b.pickup; if (dr) dr.value = b.drop;
    pickupPos = validDraftPos({ lat: b.pickupLat, lng: b.pickupLng }) ? { lat: Number(b.pickupLat), lng: Number(b.pickupLng) } : null;
    pickupPosText = pickupPos ? String(b.pickup || '').trim() : '';
    dropPos = validDraftPos({ lat: b.dropLat, lng: b.dropLng }) ? { lat: Number(b.dropLat), lng: Number(b.dropLng) } : null;
    dropPosText = dropPos ? String(b.drop || '').trim() : '';
    invalidateEstimate(); estKm = null; bookingDraftSave(); window.scrollTo(0, 0); updateFare(); }; // rebook into draft
}
async function loadCustProfile() {
  const box = $('#custProfileBox'); if (!box) return;
  const cap = ytSessionCapture('customer');
  try {
    const me = await api('/api/me', {}, 'customer');
    if (!ytSessionStill('customer', cap) || $('#custProfileBox') !== box) return;
    if (!ytIdentityMatches('customer', (me.profile || me)?.phone)) { handleStorageAccountChange(null); return; }
    custProfile = me.profile || me;
    ytSetIdentity('customer', custProfile.phone || '');
    const places = Array.isArray(custProfile.savedPlaces) ? custProfile.savedPlaces : [];
    const home = places.find(x => x.label === 'Home')?.address || '';
    const work = places.find(x => x.label === 'Work')?.address || '';
    box.innerHTML = `
      <div class="driver-row">${safeImgSrc(custProfile.photo) ? `<img class="avatar" src="${imgSrcAttr(custProfile.photo)}">` : `<span class="avatar avatar-initial">${esc((custProfile.name || 'Y').trim().charAt(0).toUpperCase())}</span>`}
      <div class="grow"><b>${esc(custProfile.name || '')}</b><br><span class="muted">${esc(custProfile.phone || '')}</span></div></div>
      <label>${L('புகைப்படம்', 'Photo')}</label>${photoField('custPhoto')}
      <label>${t('name')}</label><input id="custName" autocomplete="name" value="${esc(custProfile.name || '')}">
      <label>${L('மின்னஞ்சல் (விருப்பம்)', 'Email (optional)')}</label><input id="custEmail" type="email" autocomplete="email" value="${esc(custProfile.email || '')}" placeholder="you@example.com">
      <label>${t('phone')}</label><input id="custPhone" value="${esc(custProfile.phone || '')}" disabled>
      <p class="muted">${L('கைபேசி எண்ணை இங்கே மாற்ற முடியாது — மாற்ற வேண்டுமெனில் YT Cabs நிர்வாகியைத் தொடர்பு கொள்ளுங்கள்.', 'Phone number cannot be changed here — contact YT Cabs Admin to change it.')}</p>
      <label>🏠 ${L('வீடு (சேமித்த இடம்)', 'Home (saved place)')}</label><input id="custHome" value="${esc(home)}" placeholder="${L('வீட்டு முகவரி / இடம்', 'Home address / place')}">
      <label>💼 ${L('வேலை இடம் (சேமித்த இடம்)', 'Work (saved place)')}</label><input id="custWork" value="${esc(work)}" placeholder="${L('வேலை இடம் / முகவரி', 'Work place / address')}">
      ${home || work ? `<div class="row">${home ? `<button type="button" class="ghost custSavedPlace" data-addr="${esc(home)}">🏠 ${L('வீட்டிலிருந்து', 'From Home')}</button>` : ''}${work ? `<button type="button" class="ghost custSavedPlace" data-addr="${esc(work)}">💼 ${L('வேலை இடத்திலிருந்து', 'From Work')}</button>` : ''}</div>` : ''}
      <h4>🔑 ${L('கடவுச்சொல் மாற்று (விருப்பம்)', 'Change password (optional)')}</h4>
      <label>${L('இப்போதைய கடவுச்சொல்', 'Current password')}</label><input id="custCurPass" type="password" autocomplete="current-password">
      <label>${L('புதிய கடவுச்சொல் (குறைந்தது 6 எழுத்துகள்)', 'New password (at least 6 characters)')}</label><input id="custNewPass" type="password" autocomplete="new-password">
      <button class="big" id="custProfileSave">💾 ${L('சேமி', 'Save profile')}</button>
      <p class="muted" id="custProfileMsg"></p>`;
    box.querySelectorAll('.custSavedPlace').forEach(btn => btn.onclick = () => {
      custMenuOpen = false; custMenuSection = ''; const d = $('#custDrawer'); if (d) d.classList.remove('open');
      const pk = $('#pickup'); if (pk) pk.value = btn.dataset.addr; pickupPos = null; pickupPosText = ''; invalidateEstimate(); estKm = null; bookingDraftSave(); window.scrollTo(0, 0); updateFare(); });
    $('#custProfileSave').onclick = async e => {
      const btn = e.currentTarget, msg = $('#custProfileMsg');
      if ($('#custNewPass').value && newPasswordBad($('#custNewPass').value, 6)) { msg.textContent = '⚠️ ' + newPasswordMsg(6); return; } // final57 spaces-only
      btn.disabled = true;
      try {
        const savedPlaces = [];
        if ($('#custHome').value.trim()) savedPlaces.push({ label: 'Home', address: $('#custHome').value.trim() });
        if ($('#custWork').value.trim()) savedPlaces.push({ label: 'Work', address: $('#custWork').value.trim() });
        const photoData = await fileToDataUrl($('#custPhoto'));
        if (!ytSessionStill('customer', cap)) return;
        const r = await api('/api/customer/profile-update', { body: {
          name: $('#custName').value.trim(), email: $('#custEmail').value.trim(),
          photo: photoData, savedPlaces,
          currentPassword: $('#custCurPass').value, newPassword: $('#custNewPass').value } }, 'customer');
        if (!ytSessionStill('customer', cap)) return;
        custProfile = r.profile || custProfile;
        store.set('yt_cust_name', custProfile.name || ''); store.set('yt_cust_phone', custProfile.phone || ''); try { if (ytTabSigs) ytTabSigs.customer = ytSessionSig('customer'); } catch {}
        msg.textContent = L('✅ சுயவிவரம் சேமிக்கப்பட்டது', '✅ Profile saved');
        loadCustProfile();
      } catch (err) { if (ytSessionStill('customer', cap) && msg && msg.isConnected) msg.textContent = '⚠️ ' + err.message; }
      finally { btn.disabled = false; }
    };
  } catch (e) {
    if (!ytSessionStill('customer', cap)) return;
    if (e.status === 401) { cleanupRole('customer'); if (view === 'book') renderBook(); }
    else if ($('#custProfileBox') === box) box.innerHTML = '<p class="muted">⚠️ ' + esc(e.message) + '</p>';
  }
}
async function loadMyTrips() {
  const box = $('#myTrips'); if (!box || !hasSession('customer')) return;
  const cap = ytSessionCapture('customer');
  try {
    const r = await api('/api/my-bookings', {}, 'customer');
    if (!ytSessionStill('customer', cap)) return; // no redraw/cache/thanks after logout/switch
    r.bookings = (r.bookings || []).filter(b => b.status !== 'deleted'); // final69 was comment-swallowed
    r.bookings.forEach(b => payConfirmingReconcile(b)); // final59 server resolves confirming
    if (!r.bookings.length) { box.innerHTML = `<p class="muted">${L('இன்னும் பயணம் இல்லை', 'No trips yet')}</p>`; hideActiveBooking(); ytBoundCacheDel('yt_track'); return; }
    const ACTIVE = ['waiting', 'offered', 'accepted', 'reached', 'odo_saved', 'started'];
    box.innerHTML = r.bookings.map(b => `<div class="card"><p class="route-big"><span class="pill dark">${statusLabel(b.status)}</span> <span class="pill">${tripLabel(b)}</span><br>🟢 ${esc(b.pickup)}<br>🔴 ${esc(b.drop)}</p>
      <p class="muted">${fmtDate(b.completedAt || b.cancelledAt || b.createdAt)} IST · ${L('குறியீடு', 'Code')} ${esc(b.code)}${b.bill ? ' · ' + num(b.bill.km) + ' km · <b>' + money(b.bill.total) + '</b>' : ''}${b.rating ? ' · ⭐' + num(b.rating) : ''}${b.driver?.name && !ACTIVE.includes(b.status) ? '<br>🧑‍✈️ ' + esc(b.driver.name) : ''}${discountLine(b) ? '<br><span class="offer-line">' + discountLine(b) + '</span>' : ''}${emptyLine(b) ? '<br>' + emptyLine(b) : ''}</p>
      <div class="row">${ACTIVE.includes(b.status) ? `<button class="ghost myTrack" data-phone="${esc(b.phone)}" data-code="${esc(b.code)}">🚕 ${t('track')}</button>` : `<button class="ghost myDetail" data-id="${idAttr(b.id)}">👁 ${L('விவரம் பார்', 'View detail')}</button>`}
      ${isTripPaid(b) ? `<span class="pill">${L('✅ ஆன்லைனில் செலுத்தியாச்சு','✅ Paid online')}</span>` : payConfirmingHas(b.id) ? `<span class="pill">${L('⏳ கட்டணம் உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள்','⏳ Payment confirming — do not pay again')}</span>` : (b.onlinePayment?.onlinePayAvailable && billTotalOk(b)) ? `<button class="big myPay" data-id="${idAttr(b.id)}">⚡ ${L('ஆன்லைனில் UPI செலுத்து','Pay Online UPI')} ${money(b.bill.total)}</button><p class="muted myPayMsg" data-id="${idAttr(b.id)}"></p>` : ''}
      ${b.bill ? `<button class="ghost myBill" data-id="${idAttr(b.id)}">⬇️ ${t('bill')}</button>` : ''}
      ${!ACTIVE.includes(b.status) ? `<button class="ghost myRebook" data-id="${idAttr(b.id)}">🔁 ${L('மீண்டும் முன்பதிவு', 'Rebook')}</button>` : ''}
      ${cancellable(b) ? `<button class="danger myCancel" data-id="${idAttr(b.id)}">❌ ${L('முன்பதிவை ரத்து செய்', 'Cancel booking')}</button>` : ''}</div></div>`).join('');
    box.querySelectorAll('.myTrack').forEach(btn => btn.onclick = () => { custMenuOpen = false; const d = $('#custDrawer'); if (d) d.classList.remove('open'); showTrackedBooking(btn.dataset.phone, btn.dataset.code, true); });
    box.querySelectorAll('.myPay').forEach(btn => btn.onclick = () => { const b=r.bookings.find(x=>String(x.id)===String(btn.dataset.id)); if(b) payTripOnline(b, box.querySelector('.myPayMsg[data-id="'+btn.dataset.id+'"]'), btn); });
    box.querySelectorAll('.myBill').forEach(btn => btn.onclick = () => downloadBill(r.bookings.find(x => String(x.id) === String(btn.dataset.id)), 'customer'));
    box.querySelectorAll('.myCancel').forEach(btn => btn.onclick = () => cancelBooking(r.bookings.find(x => String(x.id) === String(btn.dataset.id))));
    box.querySelectorAll('.myDetail').forEach(btn => btn.onclick = () => { const b = r.bookings.find(x => String(x.id) === String(btn.dataset.id)); if (b) custTripDetail(b); });
    box.querySelectorAll('.myRebook').forEach(btn => btn.onclick = () => { const b = r.bookings.find(x => String(x.id) === String(btn.dataset.id)); if (!b) return;
      custMenuOpen = false; custMenuSection = ''; const d = $('#custDrawer'); if (d) d.classList.remove('open');
      const pk = $('#pickup'), dr = $('#drop'); if (pk) pk.value = b.pickup; if (dr) dr.value = b.drop;
      pickupPos = validDraftPos({ lat: b.pickupLat, lng: b.pickupLng }) ? { lat: Number(b.pickupLat), lng: Number(b.pickupLng) } : null;
      pickupPosText = pickupPos ? String(b.pickup || '').trim() : '';
      dropPos = validDraftPos({ lat: b.dropLat, lng: b.dropLng }) ? { lat: Number(b.dropLat), lng: Number(b.dropLng) } : null;
      dropPosText = dropPos ? String(b.drop || '').trim() : '';
      invalidateEstimate(); estKm = null; bookingDraftSave(); window.scrollTo(0, 0); updateFare(); }); // final59 rebook
    // Active booking live tracking lives directly on this Book page. If there
    // is no active trip, keep the last selected/completed trip visible so its
    // rating and bill remain reachable after it finishes.
    // Only an ACTIVE trip shows on the booking home. Completed/cancelled
    // trips live inside My Trips only — never as "your cab" on the main page.
    const selected = r.bookings.find(b => ACTIVE.includes(b.status));
    if (!selected) { const recentDone = r.bookings.find(b => b.status === 'completed' && b.bill); if (recentDone && ytSessionStill('customer', cap)) maybeShowTripThanks(recentDone); }
    if (!ytSessionStill('customer', cap)) return;
    if (selected) await showTrackedBooking(selected.phone, selected.code);
    else if (ytSessionStill('customer', cap)) { hideActiveBooking(); ytBoundCacheDel('yt_track'); removeMarker('cab'); }
  } catch (e) {
    if (!ytSessionStill('customer', cap)) return;
    if (e.status === 401) { cleanupRole('customer'); if (view === 'book') renderBook(); }
    else if ($('#myTrips') === box) box.innerHTML = '<p class="muted">' + esc(e.message) + '</p>';
  }
}
let fareSeq = 0; // final57: only the latest updateFare may set estKm/render
async function updateFare() {
  const seq = ++fareSeq;
  invalidateEstimate(); // final59 place/pair change: old fare never stays
  const pRaw = $('#pickup')?.value, dRaw = $('#drop')?.value;
  const p = String(pRaw || '').trim(), d = String(dRaw || '').trim();
  if (!p || !d) { // empty/whitespace text: that side's coords are stale, drop them
    if (!p) { pickupPos = null; pickupPosText = ''; }
    if (!d) { dropPos = null; dropPosText = ''; }
    estKm = null; return;
  }
  const fareCap = ytSessionCapture('customer');
  const still = () => seq === fareSeq && (ytSessionGen.customer || 0) === fareCap.gen && ytSessionSig('customer') === fareCap.sig && $('#pickup')?.value === pRaw && $('#drop')?.value === dRaw;
  // Reuse coords ONLY when bound to this exact text; otherwise re-geocode.
  let pp = (pickupPos && pickupPosText === p) ? pickupPos : null;
  let dp = (dropPos && dropPosText === d) ? dropPos : null;
  if (!pp) { pp = await geocode(p); if (!still()) return; pickupPos = pp; pickupPosText = pp ? p : ''; }
  if (!dp) { dp = await geocode(d); if (!still()) return; dropPos = dp; dropPosText = dp ? d : ''; }
  if (!pp || !dp) { if (still()) { estKm = null; invalidateEstimate(L('📍 இடம் கிடைக்கவில்லை — பட்டியலில் இருந்து இடத்தைத் தேர்ந்தெடுங்கள்', '📍 Place not found — choose a place from the list')); } return; }
  if (!still()) return;
  pickupPos = pp; pickupPosText = p; dropPos = dp; dropPosText = d;
  if (bookingInputError({ pickupText: p, dropText: d, pickupPos: pp, dropPos: dp }) === 'same') {
    estKm = null; routeApprox = false; invalidateEstimate(bookingInputMsg('same')); return; }
  setMarker('pickup', pp, t('pickup')); setMarker('drop', dp, t('drop'));
  ensurePickupDropRoute(); refreshMapSize(true); // line + both markers visible at once
  const rt = await fetchRoute(pp, dp); const km = rt.km; routeApprox = !!rt.approx;
  // final57 race guard: a slow routeKm for an old pair must never
  // overwrite estKm/fare after the places changed (newer call owns it).
  if (!still() || pickupPos !== pp || dropPos !== dp) return;
  estKm = km;
  drawRouteLine(); refreshMapSize(true); // refit with the real road shape
  await refreshEstimate();
}
let catEstimates = null;
let catAvailability = null; let catAvailabilityAt = 0; let settingsFresh = false; // final71 availability TTL + cache never prices Mini/SUV
let estimateSeq = 0; // only the latest estimate may render
// INVALIDATE-ESTIMATE-START (extracted by offline tests)
// final59 central stale-fare invalidation: typing / place change /
// rebook / failure / offline all go through here. Clears fare box,
// category fares and lastEstimate, bumps estimateSeq so any in-flight
// response for the old trip can never repaint.
function invalidateEstimate(message) {
  estimateSeq++;
  lastEstimate = null;
  catEstimates = null; // fares stale; catAvailability kept so a server-disabled/unpriced Mini/SUV never resurrects priced from stale settings
  const box = $('#fareBox');
  if (box) box.textContent = message || '';
  renderCatCards();
}
// INVALIDATE-ESTIMATE-END
function renderCatCards() {
  const box = $('#catSeg'); if (!box) return;
  // final62: before any estimate, settings categories show a priced
  // Mini/SUV first5Fare/enabled. final65: once a server estimate has
  // arrived it is AUTHORITATIVE — a category the server disabled or
  // left unpriced must stay "Price not available" + disabled, never
  // resurrected priced/selectable from stale settings/cache by an
  // OR-merge. (Settings arrival invalidates the estimate and
  // re-estimates, so the latest server word is what renders.)
  const merged = sanitizeCategories(settings.categories);
  if (typeof settingsFresh !== 'undefined' && !settingsFresh) for (const c of merged) if (c.id !== 'sedan') { c.enabled = false; c.fare = null; c.first5Fare = null; } // final71 stale cache never shows priced Mini/SUV
  const catSource = catEstimates || (typeof catAvailability !== 'undefined' && catAvailability && (typeof catAvailabilityAt === 'undefined' || Date.now() - catAvailabilityAt < 300000) ? catAvailability : null); // final71 5-min TTL
  if (catSource) {
    for (const ec of sanitizeCategories(catSource)) {
      const m = merged.find(c => c.id === ec.id);
      if (ec.id === 'sedan') { m.enabled = true; m.fare = catEstimates ? ec.fare : null; m.first5Fare = 100; }
      else {
        m.enabled = ec.enabled;
        // final66 availability-only (fare invalidated): no stale trip
        // fare, disabled/unpriced stays Price not available.
        m.fare = catEstimates && ec.enabled ? ec.fare : null;
        m.first5Fare = !ec.enabled ? null : catEstimates ? (ec.fare != null ? (ec.first5Fare ?? m.first5Fare) : null) : (ec.first5Fare ?? m.first5Fare); // final71 availability keeps settings first5; server-unpriced estimate stays unpriced
      }
    }
  }
  const cats = merged;
  if (!cats.some(c => c.id === vehicleCategory && c.enabled && (c.fare != null || c.first5Fare != null || c.id === 'sedan'))) vehicleCategory = 'sedan';
  box.innerHTML = cats.map(c => {
    // final59: Sedan shows its first-5km price before any estimate;
    // Mini/SUV stay "Price not available" + disabled until priced.
    const priced = c.enabled && (c.fare != null || c.first5Fare != null || c.id === 'sedan');
    const fare = c.fare != null && c.enabled ? money(c.fare)
      : c.enabled && (c.first5Fare != null || c.id === 'sedan') ? money(c.id === 'sedan' ? 100 : c.first5Fare) + ' · ' + L('முதல் 5 km', 'First 5 km')
      : L('விலை இல்லை','Price not available');
    const inner = `<span class="cat-main"><b>${carTypeLabel(c.name)}</b><span class="muted">${num(c.seats)} ${L('இருக்கை','seater')}</span></span><b class="cat-fare">${fare}</b>`;
    return priced
      ? `<button type="button" class="cat-card catBtn ${vehicleCategory === c.id ? 'on' : ''}" data-cat="${idAttr(c.id)}" aria-pressed="${vehicleCategory === c.id}">${inner}</button>`
      : `<button type="button" class="cat-card disabled" disabled aria-disabled="true">${inner}</button>`;
  }).join('');
  box.querySelectorAll('.catBtn').forEach(btn => btn.onclick = () => { const id = catId(btn.dataset.cat); if (!id) return; vehicleCategory = id; invalidateEstimate(); bookingDraftSave(); refreshEstimate(); });
}
async function refreshEstimate() {
  const seq = ++estimateSeq;
  if (!estKm) return;
  if (!navigator.onLine) { // final59 stale fare out; only the fixed first-5km fare is known offline
    invalidateEstimate((tripType === 'round' && tripKm() <= 5)
      ? `${t('roundTrip')} · ${tripKm().toFixed(1)} km · ${money(settings.first5Fare || 100)}`
      : L('📴 கட்டணம் தெரிய இணையம் வேணும்', '📴 Internet needed to see the fare'));
    return; }
  const reqKm = tripKm(), reqType = tripType, reqCat = vehicleCategory;
  const estCap = ytSessionCapture('customer'); // final68
  let est;
  try {
    est = await api('/api/estimate?km=' + reqKm.toFixed(2) + '&tripType=' + reqType + '&vehicleCategory=' + reqCat + (pickupPos ? '&pickupLat=' + num(pickupPos.lat) + '&pickupLng=' + num(pickupPos.lng) : ''));
  } catch (e) {
    if (seq !== estimateSeq || (ytSessionGen.customer || 0) !== estCap.gen || ytSessionSig('customer') !== estCap.sig) return; // stale failure / logout-switch
    // Drop Taxi ineligible answers 400 (not dropEligible:false): switch
    // to Round Trip and re-estimate instead of a dead fare box.
    if (e.status === 400 && reqType === 'drop' && tripType === 'drop'
      && (estKm <= (settings.dropMinKm || 50) || /drop/i.test(String(e.code || '') + ' ' + String(e.message || '')))) {
      tripType = 'round';
      syncTripTypeBtns();
      bookingDraftSave();
      showModal(`<h3>${t('dropTaxi')}</h3><p>${esc(e.message || L('ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். சென்று திரும்பும் பயணத்தைத் தேர்ந்தெடுங்கள்.', 'Drop Taxi is only for trips over 50 km. Choose Round Trip.'))}</p>`);
      return refreshEstimate();
    }
    invalidateEstimate(L('📴 கட்டணம் வரவில்லை — மீண்டும் முயலுங்கள்', '📴 Fare could not load — please retry'));
    return;
  }
  if (seq !== estimateSeq || (ytSessionGen.customer || 0) !== estCap.gen || ytSessionSig('customer') !== estCap.sig || reqKm !== tripKm() || reqType !== tripType || reqCat !== vehicleCategory) return; // final57/68 stale response
  lastEstimate = est;
  if (est.categories) { catEstimates = sanitizeCategories(est.categories); catAvailability = catEstimates; catAvailabilityAt = Date.now(); renderCatCards(); } else { catEstimates = null; renderCatCards(); } // final71 no stale fares
  if (est.emptyFreeKm != null && Number.isFinite(Number(est.emptyFreeKm))) settings.emptyFreeKm = Number(est.emptyFreeKm); // numeric only, never raw server value
  const dropBtn = $('#dropBtn');
  if (dropBtn) { const okDrop = estKm > (settings.dropMinKm || 50); dropBtn.disabled = !okDrop; dropBtn.style.opacity = okDrop ? '' : '0.45'; }
  if (tripType === 'drop' && est.dropEligible === false) {
    tripType = 'round';
    syncTripTypeBtns();
    bookingDraftSave();
    showModal(`<h3>${t('dropTaxi')}</h3><p>${esc(est.message || L('ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். சென்று திரும்பும் பயணத்தைத் தேர்ந்தெடுங்கள்.', 'Drop Taxi is only for trips over 50 km. Choose Round Trip.'))}</p>`);
    return refreshEstimate();
  }
  const box = $('#fareBox');
  const estFare = Number(est.fare);
  const fareTxt = Number.isFinite(estFare) && estFare > 0 ? money(estFare) : L('விலை இல்லை', 'Price not available'); // final66 null fare never Rs0
  if (box) box.innerHTML = `${tripType === 'drop' ? t('dropTaxi') : t('roundTrip')} · ${routeApprox ? L('சுமார் ', 'approx. ') : ''}${num(tripKm()).toFixed(1)} km · ${fareTxt} <button type="button" class="info" id="fareInfo" aria-label="${L('கட்டண விவரம்', 'Fare details')}">i</button>`;
  const fi = $('#fareInfo'); if (fi) fi.onclick = fareInfo;
}

// ---------- live cab on the Book page (no separate Track tab) ----------
function hideActiveBooking() {
  const cc = document.getElementById('custNavChip'); if (cc) cc.remove();
  trackBooking = null;
  const box = $('#activeBooking');
  if (box) box.hidden = true;
}
// final57: Admin-deleted trip must vanish everywhere at once and never
// resurrect from cache/poll/localStorage.
function purgeDeletedBooking(id) {
  if (adminState) { adminState.bookings = (adminState.bookings || []).filter(b => String(b.id) !== String(id)); adminState.sos = (adminState.sos || []).filter(b => String(b.id) !== String(id)); }
  if (driverState) { driverState.done = (driverState.done || []).filter(b => String(b.id) !== String(id)); driverState.cancelled = (driverState.cancelled || []).filter(b => String(b.id) !== String(id)); driverState.bookings = (driverState.bookings || []).filter(b => String(b.id) !== String(id)); if (String(driverState.active?.id) === String(id)) driverState.active = null; if (String(driverState.offer?.id) === String(id)) driverState.offer = null; }
  if (trackBooking && String(trackBooking.id) === String(id)) { hideActiveBooking(); ytBoundCacheDel('yt_track'); removeMarker('cab'); }
  if (String(adminBookingDetailId) === String(id)) adminBookingDetailId = '';
}
async function showTrackedBooking(phone, code, scroll = false) {
  const box = $('#activeBooking'), out = $('#trackOut');
  if (!box || !out || !phone || !code || !hasSession('customer')) return;
  const cap = ytSessionCapture('customer');
  box.hidden = false;
  if (!trackBooking || trackBooking.code !== code) out.innerHTML = `<p class="muted">${L('வாகன விவரம் வருகிறது…', 'Loading cab details…')}</p>`;
  try {
    const r = await api('/api/lookup', { body: { phone, code } }, 'customer');
    if (!ytSessionStill('customer', cap)) return; // no track cache/draw/thanks after logout/switch
    trackBooking = r.booking;
    if (!['waiting', 'offered', 'accepted', 'reached', 'odo_saved', 'started'].includes(trackBooking.status)) {
      const done = trackBooking; hideActiveBooking(); ytBoundCacheDel('yt_track'); removeMarker('cab');
      maybeShowTripThanks(done); return;
    }
    ytBoundCacheSet('yt_track', 'customer', JSON.stringify({ phone: trackBooking.phone, code: trackBooking.code }));
    drawTrack();
    if (scroll) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) {
    if (!ytSessionStill('customer', cap)) return;
    if (e.status === 404) { hideActiveBooking(); ytBoundCacheDel('yt_track'); removeMarker('cab'); loadMyTrips(); } // final57 deleted
    else if (e.status === 401) { cleanupRole('customer'); if (view === 'book') renderBook(); }
    else if ($('#trackOut') === out) out.innerHTML = '<p class="muted">' + esc(e.message) + '</p>';
  }
}
const statusLabel = s => ({
  waiting: L('ஓட்டுநரைத் தேடுகிறோம்', 'Finding a driver'),
  offered: L('ஓட்டுநருக்கு அனுப்பப்பட்டது', 'Offered to a driver'),
  accepted: L('ஓட்டுநர் வருகிறார்', 'Driver is coming'),
  reached: L('✅ ஓட்டுநர் வந்துவிட்டார்', '✅ Driver reached'),
  odo_saved: L('✅ ஓட்டுநர் வந்துவிட்டார் — பயணம் இன்னும் தொடங்கவில்லை', '✅ Driver reached — trip not started yet'),
  started: L('பயணம் நடக்கிறது', 'Trip started'),
  completed: L('பயணம் முடிந்தது', 'Trip completed'),
  cancelled: L('❌ ரத்து செய்யப்பட்டது', '❌ Cancelled')
}[s] || esc(s ?? '')); // final59 statusLabel escaped fallback; callers must not esc() again
const driverFreshOnMap = d => !!(d && d.online && d.lat != null && d.lng != null && d.locAt && (Date.now() - d.locAt) <= 30000); // final23: stale >30s off map
function drawTrack() {
  if (view !== 'book') return; // final59 track markers/chip belong to Book only
  const b = trackBooking, out = $('#trackOut'), box = $('#activeBooking');
  if (!b || !out) return;
  if (box) box.hidden = false;
  const d = b.driver;
  let etaMin = b.etaMin;
  if (d && d.lat != null && b.pickupLat != null && ['offered', 'accepted', 'reached', 'odo_saved'].includes(b.status)) {
    const rad = x => x * Math.PI / 180;
    const h = Math.sin(rad(b.pickupLat - d.lat) / 2) ** 2 + Math.cos(rad(d.lat)) * Math.cos(rad(b.pickupLat)) * Math.sin(rad(b.pickupLng - d.lng) / 2) ** 2;
    etaMin = Math.max(1, Math.round((2 * 6371 * Math.asin(Math.sqrt(h))) / 30 * 60)); // ~30 km/h city average
  }
  { // final42 customer compact chip INSIDE map top: cab remaining km + ETA
    const toDropC = b.status === 'started';
    const destC = toDropC ? (b.dropLat != null ? { lat: +b.dropLat, lng: +b.dropLng } : null) : (b.pickupLat != null ? { lat: +b.pickupLat, lng: +b.pickupLng } : null);
    let chip = document.getElementById('custNavChip');
    if (d && d.lat != null && destC && ['accepted','reached','odo_saved','started'].includes(b.status)) {
      const ckm = havKm({ lat: d.lat, lng: d.lng }, destC) * 1.3;
      const cmin = Math.max(1, Math.round(ckm / 30 * 60));
      if (!chip) { chip = document.createElement('div'); chip.id = 'custNavChip'; }
      const mm = document.getElementById('map');
      if (mm && chip.parentNode !== mm) mm.appendChild(chip);
      chip.setAttribute('style', mm ? 'position:absolute;left:56px;right:8px;top:8px;z-index:1100;pointer-events:none;background:rgba(17,17,17,.94);color:#fff;border:1.5px solid #f5c518;border-radius:12px;padding:7px 10px;font-size:13.5px;font-weight:700;box-shadow:0 4px 16px rgba(0,0,0,.4)' : 'display:none');
      chip.textContent = '🚕 ' + (toDropC ? L('இறங்கும் இடம் மீதம் ', 'To drop ') : L('வாகனம் மீதம் ', 'Cab remaining ')) + ckm.toFixed(1) + ' km · ' + L('வரும் நேரம் சுமார் ', 'ETA ~') + cmin + ' ' + L('நிமிடம்', 'min');
    } else if (chip) chip.remove();
  }
  out.innerHTML = `<p><span class="pill">${statusLabel(b.status)}</span> <span class="pill">${tripLabel(b)}</span></p>
  <p>🟢 <b>${L('ஏறும் இடம்', 'Pickup point')}:</b> ${esc(b.pickup)}<br>🔴 <b>${L('இறங்கும் இடம்', 'Drop / end point')}:</b> ${esc(b.drop)}</p>
  <p class="muted" id="cabLiveNote"></p>${etaMin && ['offered', 'accepted', 'reached', 'odo_saved'].includes(b.status) ? `<p>⏱ ${L('வரும் நேரம் சுமார்', 'ETA ~')}${num(etaMin)} ${L('நிமிடம்', 'min')}</p>` : ''}
  ${['waiting', 'offered'].includes(b.status) ? `<p>${t('waiting')}</p>` : ''}
  ${d && ['accepted', 'reached', 'odo_saved', 'started'].includes(b.status) ? `<div class="driver-row">${safeImgSrc(d.photo) ? `<img class="avatar" src="${imgSrcAttr(d.photo)}">` : `<span class="avatar avatar-initial">${esc((d.name || 'Y').trim().charAt(0).toUpperCase())}</span>`}${safeImgSrc(d.vehiclePhoto) ? `<img class="avatar" src="${imgSrcAttr(d.vehiclePhoto)}" title="${L('வாகனப் படம்', 'Vehicle photo')}">` : ''}<div class="grow">
    <b style="font-size:17px">${esc(d.name)}</b> ${d.rating ? '⭐' + num(d.rating) : ''}<br><span class="muted">${esc(d.carModel)} · </span><b>${esc(d.vehicleNo)}</b></div>
    <a href="${telHref(d.phone)}"><button class="green">📞 ${L('அழை', 'Call')}</button></a></div>` : ''}
  ${b.startPin ? `<div class="card pin-card"><p><b>${L('பயணத் தொடக்கக் குறியீடு', 'Trip start code')}</b></p><p class="pin-code">${esc(b.startPin)}</p><p class="muted">${L('ஓட்டுநர் வந்ததும் இந்த 4 இலக்கக் குறியீட்டை அவரிடம் சொல்லுங்கள். இது இல்லாமல் பயணம் தொடங்காது.', 'Tell this 4-digit code to the driver when he arrives. The trip cannot start without it.')}</p></div>` : ''}
  ${gpsTripHtml(b)}
  ${!b.bill && emptyLine(b) ? `<p>${emptyLine(b)}</p>` : ''}
  ${b.bill ? `<p class="bill-total">${money(b.bill.total)}</p><p>${num(b.bill.km)} km · ${L('கட்டணம்', 'fare')} ${money(b.bill.distanceFare)} · ${L('காத்திருப்பு', 'waiting')} ${money(b.bill.waitingCharge)} · ${L('கூடுதல் தூரம்', 'empty')} ${money(b.bill.emptyCharge || 0)} · ${L('சுங்கம்', 'toll')} ${money(b.bill.toll)} · ${L('நிறுத்தம்', 'parking')} ${money(b.bill.parking)}</p>${discountLine(b) ? `<p class="offer-line">${discountLine(b)}</p>` : ''}<p class="muted">${emptyLine(b)}</p>
    ${onlinePayHtml(b).replace('id="payOnlineBtn"', 'id="payOnlineBtnTrack"').replace('id="payOnlineMsg"', 'id="payOnlineMsgTrack"')}
    <button id="billBtn">${t('bill')}</button>
    <div class="stars" id="stars">${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" class="${b.rating >= n ? 'on' : ''}">★</button>`).join('')}</div>` : ''}
  ${b.status === 'cancelled' ? `<p><b>${b.cancelReason === 'noDriver' ? L('🚕 இந்த இடத்தில் வாகனம் இல்லை — முன்பதிவு ரத்தானது. மீண்டும் முயலுங்கள்.', '🚕 Cab not available at this location — booking cancelled. Please try again.') : L('இந்த முன்பதிவு ரத்து செய்யப்பட்டது. வாகனம் வராது.', 'This booking is cancelled. The cab will not come.')}</b></p>` : ''}
  ${cancellable(b) ? `<button class="danger big" id="cancelBtn">❌ ${L('முன்பதிவை ரத்து செய்', 'Cancel booking')}</button>` : ''}
  ${['accepted', 'reached', 'odo_saved', 'started'].includes(b.status) ? `<button class="sos" id="sosBtn">🆘 ${L('அவசரம்', 'SOS')}</button>` : ''}`;
  if (b.pickupLat != null) setMarker('pickup', { lat: b.pickupLat, lng: b.pickupLng }, '🟢 ' + L('ஏறும் இடம்', 'Pickup point') + ': ' + b.pickup);
  if (b.dropLat != null) setMarker('drop', { lat: b.dropLat, lng: b.dropLng }, '🔴 ' + L('இறங்கும் இடம்', 'Drop / end point') + ': ' + b.drop);
  if (driverFreshOnMap(d) && ['offered', 'accepted', 'reached', 'odo_saved', 'started'].includes(b.status)) {
    setMarker('cab', { lat: d.lat, lng: d.lng }, '🚕 ' + L('வாகனம்', 'Cab') + ' · ' + carTypeLabel(d.carType || 'Sedan') + (d.vehicleNo ? ' · ' + d.vehicleNo : ''), { car: d.carType || 'Sedan' });
    const note = $('#cabLiveNote'); if (note) note.textContent = '🚕 ' + L('வாகன இருப்பிடம் மேலே வரைபடத்தில் நேரடியாகத் தெரிகிறது', 'Cab location is live on the map above') + (d.locAt ? ' · ' + fmtTime(d.locAt) : '');
  } else if (['accepted', 'reached', 'odo_saved', 'started'].includes(b.status)) {
    removeMarker('cab');
    const note = $('#cabLiveNote'); if (note) note.textContent = L('வாகன இருப்பிடம் இப்போது வரவில்லை — ஓட்டுநர் இயங்கி இருப்பிடம் வந்ததும் வரைபடத்தில் தெரியும்', 'Cab location not received now — it will show on the map when the driver is online with fresh location');
  } else removeMarker('cab');
  refreshMapSize(true); // final68 fit only until user zooms/pans; tracking poll never undoes it
  const bb = $('#billBtn'); if (bb) bb.onclick = () => downloadBill(b, 'customer');
  const ptb = $('#payOnlineBtnTrack'); if (ptb) ptb.onclick = () => payTripOnline(b, $('#payOnlineMsgTrack'), ptb);
  const cb = $('#cancelBtn'); if (cb) cb.onclick = () => cancelBooking(b);
  document.querySelectorAll('#stars button').forEach(s => s.onclick = async () => {
    const rateCap = ytSessionCapture('customer'); // final68
    try {
      await api('/api/rate', { body: { bookingId: b.id, code: b.code, stars: +s.dataset.n } }, 'customer');
      if (!ytSessionStill('customer', rateCap)) return; // no redraw/alert under next account
      b.rating = +s.dataset.n; drawTrack(); alert(L('⭐ நன்றி!', '⭐ Thanks!'));
    } catch (e) { if (ytSessionStill('customer', rateCap)) alert(e.message); }
  });
  const sos = $('#sosBtn'); if (sos) sos.onclick = () => sosTap(b, 'customer'); // final31 immediate, no password
}
// Professional invoice (final14): A4-ratio PNG, yellow/black/white.
// Customer copy never shows commission/driver net; driver/Admin copy has a
// clearly separated commission section. Owner personal name never shown.
// final14 live GPS odometer + waiting timer (server accuracy engine)
function gpsTripHtml(b) {
  if (!b || b.status !== 'started') return '';
  const still = Math.floor(num(b.gpsStillSec) / 60);
  return `<p class="gps-trip">🛰 ${L('GPS தூரமானி', 'GPS odometer')}: <b>${Number(b.gpsKm || 0).toFixed(1)} km</b> · ⏱ ${L('பயண நேரம்', 'Trip time')} <b data-trip-start="${num(b.startedAt)}">--:--</b> · ${L('காத்திருப்பு', 'Waiting')} <b>${num(b.gpsWaitMin)} ${L('நிமிடம்', 'min')}</b>${still >= 1 ? ` · ${L('இப்போது நிற்கிறது', 'stopped now')} ${still} ${L('நிமிடம்', 'min')}` : ''}</p>`;
}
setInterval(() => {
  document.querySelectorAll('[data-trip-start]').forEach(el => {
    const t0 = +el.dataset.tripStart; if (!t0) return;
    const sec = Math.max(0, Math.floor((Date.now() - t0) / 1000));
    el.textContent = String(Math.floor(sec / 3600)).padStart(2, '0') + ':' + String(Math.floor(sec % 3600 / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
  });
}, 1000);
function amountInWordsTa(n) {
  n = Math.round(Number(n) || 0);
  if (!n) return 'பூஜ்ஜியம் ரூபாய் மட்டும்';
  const ones = ['', 'ஒன்று', 'இரண்டு', 'மூன்று', 'நான்கு', 'ஐந்து', 'ஆறு', 'ஏழு', 'எட்டு', 'ஒன்பது', 'பத்து', 'பதினொன்று', 'பன்னிரண்டு', 'பதின்மூன்று', 'பதினான்கு', 'பதினைந்து', 'பதினாறு', 'பதினேழு', 'பதினெட்டு', 'பத்தொன்பது'];
  const tens = ['', '', 'இருபது', 'முப்பது', 'நாற்பது', 'ஐம்பது', 'அறுபது', 'எழுபது', 'எண்பது', 'தொண்ணூறு'];
  const two = x => x < 20 ? ones[x] : tens[Math.floor(x / 10)] + (x % 10 ? ' ' + ones[x % 10] : '');
  const hundreds = ['', 'நூறு', 'இருநூறு', 'முந்நூறு', 'நானூறு', 'ஐந்நூறு', 'அறுநூறு', 'எழுநூறு', 'எண்ணூறு', 'தொள்ளாயிரம்'];
  const three = x => (x >= 100 ? hundreds[Math.floor(x / 100)] + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : '');
  let out = '';
  const crore = Math.floor(n / 10000000), lakh = Math.floor(n / 100000) % 100, thou = Math.floor(n / 1000) % 100, rest = n % 1000;
  if (crore) out += two(crore) + ' கோடி ';
  if (lakh) out += two(lakh) + ' லட்சம் ';
  if (thou) out += two(thou) + ' ஆயிரம் ';
  if (rest) out += three(rest);
  return out.trim() + ' ரூபாய் மட்டும்';
}
function amountInWords(n) {
  if (lang === 'ta') return amountInWordsTa(n);
  n = Math.round(Number(n) || 0);
  if (!n) return 'Zero rupees only';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = x => x < 20 ? ones[x] : tens[Math.floor(x / 10)] + (x % 10 ? ' ' + ones[x % 10] : '');
  const three = x => (x >= 100 ? ones[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : '');
  let out = '';
  const crore = Math.floor(n / 10000000), lakh = Math.floor(n / 100000) % 100, thou = Math.floor(n / 1000) % 100, rest = n % 1000;
  if (crore) out += two(crore) + ' Crore ';
  if (lakh) out += two(lakh) + ' Lakh ';
  if (thou) out += two(thou) + ' Thousand ';
  if (rest) out += three(rest);
  return out.trim() + ' rupees only';
}
// BILL-ROLE-START (extracted by offline tests)
const billShowsCommission = role => role === 'driver' || role === 'admin'; // customer NEVER
const billAudience = role => billShowsCommission(role) ? role : 'customer'; // explicit, safest default
// BILL-ROLE-END
const billDownloadInFlight = new Set(); // final59 double-tap guard
async function downloadBill(b, role) {
  if (!b || !b.bill) return;
  const audience = billAudience(role);
  const billCap = ytSessionCapture(audience); // final68 bill of A never downloads under B
  if (!ytSessionStill(audience, billCap)) return;
  const guardKey = audience + ':' + b.id;
  if (billDownloadInFlight.has(guardKey)) return;
  billDownloadInFlight.add(guardKey);
  try { await downloadBillInner(b, audience, billCap); } finally { billDownloadInFlight.delete(guardKey); }
}
async function downloadBillInner(b, audience, billCap) {
  if (!b || !b.bill) return;
  let bill = b.bill; const d = b.driver || {};
  // final57 Bill Check AI (own server): verify + auto-correct before the
  // bill is generated. Any failure here never blocks the download.
  try {
    const r = await api('/api/bill', { body: { bookingId: b.id, template: { lang, logo: true, car: 'small', footer: L('YT Cabs தேர்ந்தெடுத்ததற்கு நன்றி', 'Thank you for choosing YT Cabs') } } }, audience);
    if (!ytSessionStill(audience, billCap)) return; // final68 logout/switch during bill fetch
    if (r && r.bill) bill = { ...bill, ...r.bill };
    if (r && r.billCheck && !r.billCheck.ok && audience === 'admin') console.warn('Bill Check AI', r.billCheck);
  } catch (e) {
    if (!ytSessionStill(audience, billCap)) return; // final68 no purge/alert/refresh under next account
    if (e.status === 404) { // final57: deleted trip — bill is gone, never render from cache
      purgeDeletedBooking(b.id);
      alert(L('இந்தப் பயணம் நீக்கப்பட்டது — பில் இல்லை.', 'This trip was deleted — no bill.'));
      if (audience === 'admin') drawAdmin(); else if (audience === 'driver') refreshDriver(); else loadMyTrips();
      return;
    }
    // other failures (offline etc.) never block the download
  }
  if (!billShowsCommission(audience)) { bill = { ...bill }; delete bill.commission; delete bill.driverNet; delete bill.gatewayFee; } // final59
  const W = 1240, M = 80, CW = W - M * 2;
  // fare rows first so page height grows instead of overlapping footer
  const rows = [[L('பயணக் கட்டணம்', 'Trip fare') + ` (${num(bill.km)} km)`, num(bill.distanceFare)]];
  if (bill.waitingCharge || bill.waitingMin) rows.push([L('காத்திருப்புக் கட்டணம்', 'Waiting charge') + (bill.waitingMin ? ` (${num(bill.waitingMin)} ${L('நிமிடம்', 'min')})` : ''), num(bill.waitingCharge)]);
  if (bill.emptyCharge) rows.push([L('ஏறும் இடத்திற்கு வந்த தூரம்', 'Pickup empty travel') + ` (${num(bill.emptyKm).toFixed(1)} km)`, num(bill.emptyCharge)]);
  if (bill.toll) rows.push([L('சுங்கம்', 'Toll') + tollParkFlagNote({ bill }, 'toll'), num(bill.toll)]);
  if (bill.parking) rows.push([L('வாகன நிறுத்தம்', 'Parking') + tollParkFlagNote({ bill }, 'parking'), num(bill.parking)]);
  // final59 M8 canvas height from ACTUAL wrapped line counts (measured
  // with the real font/width), not a character-count guess.
  const noEmoji = t2 => String(t2 ?? '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '').replace(/\s{2,}/g, ' ').trim();
  let x = document.createElement('canvas').getContext('2d'); // measurer first
  const font = (w, s2) => { x.font = `${w} ${s2}px system-ui, -apple-system, "Segoe UI", sans-serif`; };
  const wrap = (text, maxW) => { // long unspaced tokens break too
    const words = noEmoji(text).split(/\s+/).filter(Boolean); const lines = []; let cur = '';
    const pushWord = w => {
      if (x.measureText(w).width <= maxW) { const t2 = cur ? cur + ' ' + w : w;
        if (x.measureText(t2).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t2; return; }
      if (cur) { lines.push(cur); cur = ''; }
      let chunk = '';
      for (const ch of w) { if (chunk && x.measureText(chunk + ch).width > maxW) { lines.push(chunk); chunk = ch; } else chunk += ch; }
      cur = chunk;
    };
    words.forEach(pushWord);
    if (cur) lines.push(cur); return lines.length ? lines : [''];
  };
  const linesAt = (txt, size, maxW, weight = 600) => { font(weight, size); return wrap(txt, maxW).length; };
  const actualLines =
    linesAt(b.name || '-', 31, CW / 2 - 30) + linesAt(b.pickup || '-', 33, CW - 60) +
    linesAt(b.drop || '-', 33, CW - 60) + linesAt(d.vehicleNo || '-', 40, CW - 190, 900) +
    linesAt([d.carModel, d.carType].filter(Boolean).join('  ·  '), 29, CW - 190) +
    rows.reduce((n, r) => n + linesAt(r[0], 30, CW - 320, 400), 0) +
    linesAt(amountInWords(bill.total), 27, CW, 400) + 6;
  const H = Math.min(14000, 1900 + actualLines * 56 + rows.length * 70 + (billShowsCommission(audience) ? 340 : 0));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  x = c.getContext('2d');
  const YEL = '#f5c518', BLK = '#111111', GRY = '#555555', LGY = '#f4f1e4', LINE = '#dddddd';
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
  const text = (t2, px, py, o = {}) => { font(o.w || 400, o.s || 30); x.fillStyle = o.c || BLK; x.textAlign = o.a || 'left'; x.fillText(noEmoji(t2), px, py, o.maxW || CW); x.textAlign = 'left'; };
  const wrapped = (t2, px, py, maxW, o = {}) => { font(o.w || 400, o.s || 30); const lh = o.lh || Math.round((o.s || 30) * 1.35); const ls = wrap(t2, maxW); ls.forEach((ln, i) => text(ln, px, py + i * lh, o)); return py + ls.length * lh; };
  const rr = (px, py, w, h, r, fill, stroke) => { x.beginPath(); x.roundRect(px, py, w, h, r); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = 2; x.stroke(); } };
  const billNo = 'YT-BILL-' + idAttr(b.id);
  const billDate = fmtDate(b.completedAt || Date.now());
  // Header with YT Cabs logo (final15)
  x.fillStyle = BLK; x.fillRect(0, 0, W, 235);
  x.fillStyle = YEL; x.fillRect(0, 235, W, 12);
  if (!ytSessionStill(audience, billCap)) return; // final68
  const logo = await new Promise(res => { const im = new Image(); const t = setTimeout(() => res(null), 2500); im.onload = () => { clearTimeout(t); res(im); }; im.onerror = () => { clearTimeout(t); res(null); }; im.src = '/icons/logo.png?v=final82'; });
  if (logo) { x.save(); x.beginPath(); x.roundRect(M, 52, 130, 130, 24); x.clip(); x.drawImage(logo, M, 52, 130, 130); x.restore(); }
  else { x.beginPath(); x.arc(M + 62, 117, 62, 0, Math.PI * 2); x.fillStyle = YEL; x.fill(); text('YT', M + 62, 138, { w: 900, s: 54, a: 'center' }); }
  text('YT Cabs', M + 150, 118, { w: 900, s: 72, c: YEL });
  text(L('நம்பகமான பயணம் · கரூர்', 'Reliable Travel · Karur'), M + 153, 168, { s: 30, c: '#ffffff' });
  text(L('பில்', 'BILL'), W - M, 105, { w: 800, s: 40, c: '#ffffff', a: 'right' });
  text(billNo, W - M, 158, { w: 700, s: 32, c: YEL, a: 'right' });
  let y = 320;
  // Meta two columns
  const meta = (label, val, px, py) => { text(label, px, py, { w: 700, s: 24, c: GRY }); return wrapped(val, px, py + 40, CW / 2 - 30, { w: 600, s: 31 }); };
  let y1 = meta(L('ரசீது எண்', 'Bill No'), billNo, M, y);
  y1 = meta(L('தேதி / நேரம் (IST)', 'Date / Time (IST)'), billDate, M, y1 + 26);
  y1 = meta(L('முன்பதிவு எண்', 'Booking ID'), (b.code || ('YT' + b.id)) + ' · ' + tripLabel(b).replace(/^[🔁➡️ ]+/, ''), M, y1 + 26);
  let y2 = meta(L('பயண வகை', 'Trip Type'), tripLabel(b).replace(/^[🔁➡️ ]+/, ''), M + CW / 2, y); // final75: no personal name on bill
  // final57: no customer phone / driver name on bill
  y = Math.max(y1, y2) + 34;
  // Vehicle strip with small category car image (final17): drawn side-view car,
  // Mini = small hatchback, Sedan = long low, SUV = tall boxy + roof rails.
  const catRaw = String(d.carType || b.vehicleCategory || 'sedan').toLowerCase();
  const cat = catRaw.includes('suv') ? 'suv' : catRaw.includes('mini') ? 'mini' : 'sedan';
  const drawCar = (px, py, w) => {
    const u = w / 300; // design width 300
    const bodyY = py + (cat === 'sedan' ? 62 : 48) * u;
    const bodyH = (cat === 'suv' ? 52 : cat === 'mini' ? 46 : 40) * u;
    const x0 = px + (cat === 'mini' ? 34 : 8) * u, x1 = px + (cat === 'mini' ? 268 : 294) * u;
    x.save(); x.lineJoin = 'round';
    // ground shadow
    x.beginPath(); x.ellipse(px + 150 * u, py + 122 * u, 138 * u, 10 * u, 0, 0, Math.PI * 2); x.fillStyle = 'rgba(0,0,0,.14)'; x.fill();
    // cabin / roof
    x.beginPath();
    if (cat === 'suv') { x.moveTo(px + 52 * u, bodyY); x.lineTo(px + 66 * u, py + 8 * u); x.quadraticCurveTo(px + 70 * u, py, px + 84 * u, py); x.lineTo(px + 222 * u, py); x.quadraticCurveTo(px + 240 * u, py, px + 248 * u, bodyY); }
    else if (cat === 'mini') { x.moveTo(px + 70 * u, bodyY); x.quadraticCurveTo(px + 88 * u, py + 4 * u, px + 128 * u, py + 2 * u); x.lineTo(px + 196 * u, py + 2 * u); x.quadraticCurveTo(px + 232 * u, py + 8 * u, px + 244 * u, bodyY); }
    else { x.moveTo(px + 74 * u, bodyY); x.quadraticCurveTo(px + 112 * u, py + 14 * u, px + 156 * u, py + 12 * u); x.quadraticCurveTo(px + 206 * u, py + 14 * u, px + 234 * u, bodyY); }
    x.closePath(); x.fillStyle = YEL; x.fill(); x.strokeStyle = BLK; x.lineWidth = 5 * u; x.stroke();
    // windows
    x.fillStyle = '#bfe3f2';
    const win = (a, b2, c2, d2) => { x.beginPath(); x.moveTo(px + a * u, bodyY - 6 * u); x.lineTo(px + b2 * u, py + (cat === 'sedan' ? 24 : 12) * u); x.lineTo(px + c2 * u, py + (cat === 'sedan' ? 24 : 12) * u); x.lineTo(px + d2 * u, bodyY - 6 * u); x.closePath(); x.fill(); };
    if (cat === 'suv') { win(76, 84, 138, 140); win(150, 150, 218, 232); }
    else if (cat === 'mini') { win(88, 112, 148, 150); win(160, 160, 196, 226); }
    else { win(94, 124, 152, 154); win(164, 164, 196, 218); }
    if (cat === 'suv') { x.strokeStyle = BLK; x.lineWidth = 6 * u; x.beginPath(); x.moveTo(px + 84 * u, py - 6 * u); x.lineTo(px + 222 * u, py - 6 * u); x.stroke(); }
    // body
    x.beginPath();
    x.moveTo(x0, bodyY + bodyH * .72);
    x.quadraticCurveTo(x0, bodyY, x0 + 26 * u, bodyY - 2 * u);
    x.lineTo(x1 - 30 * u, bodyY - 2 * u);
    x.quadraticCurveTo(x1, bodyY, x1, bodyY + bodyH * .55);
    x.quadraticCurveTo(x1, bodyY + bodyH, x1 - 24 * u, bodyY + bodyH);
    x.lineTo(x0 + 24 * u, bodyY + bodyH);
    x.quadraticCurveTo(x0, bodyY + bodyH, x0, bodyY + bodyH * .72);
    x.closePath(); x.fillStyle = YEL; x.fill(); x.strokeStyle = BLK; x.lineWidth = 5 * u; x.stroke();
    // door line + handle + headlight
    x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 3 * u;
    x.beginPath(); x.moveTo(px + 152 * u, bodyY + 6 * u); x.lineTo(px + 152 * u, bodyY + bodyH - 8 * u); x.stroke();
    x.beginPath(); x.moveTo(px + 162 * u, bodyY + 16 * u); x.lineTo(px + 184 * u, bodyY + 16 * u); x.stroke();
    x.beginPath(); x.ellipse(x1 - 14 * u, bodyY + bodyH * .38, 11 * u, 7 * u, 0, 0, Math.PI * 2); x.fillStyle = '#fff7cc'; x.fill(); x.strokeStyle = BLK; x.lineWidth = 2.5 * u; x.stroke();
    // wheels
    const wheel = wx => { x.beginPath(); x.arc(px + wx * u, bodyY + bodyH, (cat === 'suv' ? 27 : 24) * u, 0, Math.PI * 2); x.fillStyle = BLK; x.fill(); x.beginPath(); x.arc(px + wx * u, bodyY + bodyH, 11 * u, 0, Math.PI * 2); x.fillStyle = '#e8e8e8'; x.fill(); x.beginPath(); x.arc(px + wx * u, bodyY + bodyH, 4 * u, 0, Math.PI * 2); x.fillStyle = BLK; x.fill(); };
    wheel(cat === 'mini' ? 84 : 72); wheel(cat === 'mini' ? 222 : 232);
    x.restore();
  };
  const vehCatLabel = d.carType || (b.vehicleCategory ? b.vehicleCategory[0].toUpperCase() + b.vehicleCategory.slice(1) : 'Sedan');
  font(900, 40); const vehNoLines = wrap(d.vehicleNo || '-', CW - 190).length;
  font(600, 29); const vehModelLines = wrap([d.carModel, carTypeLabel(vehCatLabel)].filter(Boolean).join('  ·  '), CW - 190).length;
  const vehStripH = Math.max(100, 30 + vehNoLines * 50 + vehModelLines * 40);
  rr(M, y, CW, vehStripH, 18, LGY, '#e5c84f');
  drawCar(M + 22, y + 24, 110);
  let vy = wrapped(d.vehicleNo || '-', M + 156, y + 46, CW - 190, { w: 900, s: 40, lh: 50 });
  wrapped([d.carModel, carTypeLabel(vehCatLabel)].filter(Boolean).join('  ·  '), M + 158, vy + 4, CW - 190, { w: 600, s: 29, c: GRY, lh: 40 });
  y += vehStripH + 36;
  // Route
  text(L('பயண விவரம்', 'Trip Details'), M, y, { w: 800, s: 34 }); y += 26;
  x.strokeStyle = YEL; x.lineWidth = 5; x.beginPath(); x.moveTo(M, y); x.lineTo(M + 120, y); x.stroke(); y += 52;
  const routeRow = (dot, label, val) => {
    x.beginPath(); x.arc(M + 16, y - 10, 13, 0, Math.PI * 2); x.fillStyle = dot; x.fill(); x.strokeStyle = BLK; x.lineWidth = 3; x.stroke();
    text(label, M + 52, y, { w: 700, s: 25, c: GRY });
    y = wrapped(val, M + 52, y + 42, CW - 60, { w: 600, s: 33 }) + 22;
  };
  routeRow(YEL, L('ஏறும் இடம்', 'Pickup'), b.pickup || '-');
  routeRow(BLK, L('இறங்கும் இடம்', 'Drop'), b.drop || '-');
  const durMin = (b.startedAt && b.completedAt) ? Math.max(0, Math.round((b.completedAt - b.startedAt) / 60000)) : null;
  const durTxt = durMin == null ? '' : (Math.floor(durMin / 60) ? Math.floor(durMin / 60) + ' ' + L('மணி நேரம்', 'hr') + ' ' : '') + (durMin % 60) + ' ' + L('நிமிடம்', 'min');
  const timeRow = (dot, label, ts) => {
    x.beginPath(); x.arc(M + 14, y - 4, 12, 0, Math.PI * 2); x.fillStyle = dot; x.fill(); x.strokeStyle = BLK; x.lineWidth = 3; x.stroke();
    text(label + ': ' + fmtDate(ts) + ' IST', M + 44, y + 6, { w: 700, s: 29 }); y += 46;
  };
  if (b.startedAt) timeRow('#1da851', L('பயணம் தொடங்கிய நேரம்', 'Trip Start'), b.startedAt);
  if (b.completedAt) timeRow('#e03131', L('பயணம் முடிந்த நேரம்', 'Trip End'), b.completedAt);
  const times = [durTxt ? L('மொத்த நேரம்', 'Total duration') + ': ' + durTxt : '', L('தூரம்', 'Distance') + ': ' + bill.km + ' km', (b.startOdo != null && b.endOdo != null) ? L('கார் தூரமானி', 'Car odometer') + ' ' + Number(b.startOdo).toFixed(1) + ' → ' + Number(b.endOdo).toFixed(1) + ' = ' + Number(bill.odoKm || (b.endOdo - b.startOdo)).toFixed(1) + ' km' : bill.fareKmSource === 'odometer' ? L('கார் தூரமானி', 'Car odometer') + ': ' + Number(bill.odoKm || bill.km).toFixed(1) + ' km' : bill.gpsKm ? L('GPS தூரமானி', 'GPS odometer') + ': ' + Number(bill.gpsKm).toFixed(1) + ' km' : '', bill.waitingMin ? L('காத்திருப்பு', 'Waiting') + ': ' + bill.waitingMin + ' ' + L('நிமிடம்', 'min') : ''].filter(Boolean).join('   ·   ');
  y = wrapped(times, M, y + 6, CW, { s: 27, c: GRY }) + 30;
  // Fare table
  rr(M, y, CW, 64, 12, BLK);
  text(L('விவரம்', 'Description'), M + 30, y + 44, { w: 800, s: 28, c: YEL });
  text(L('தொகை', 'Amount'), W - M - 30, y + 44, { w: 800, s: 28, c: YEL, a: 'right' });
  y += 64;
  rows.forEach((r, i) => { // final57 long fare labels wrap, row grows
    font(400, 30); const rowH = Math.max(66, wrap(r[0], CW - 320).length * 42 + 24);
    if (i % 2 === 0) { x.fillStyle = '#faf8ef'; x.fillRect(M, y, CW, rowH); }
    wrapped(r[0], M + 30, y + 45, CW - 320, { s: 30, lh: 42 });
    text((r[1] < 0 ? '−₹' : '₹') + Math.abs(r[1]).toLocaleString('en-IN'), W - M - 30, y + 45, { w: 700, s: 30, a: 'right' });
    x.strokeStyle = LINE; x.lineWidth = 1; x.beginPath(); x.moveTo(M, y + rowH); x.lineTo(W - M, y + rowH); x.stroke();
    y += rowH;
  });
  // Grand total
  y += 22; rr(M, y, CW, 104, 16, BLK);
  text(L('மொத்தம்', 'GRAND TOTAL'), M + 34, y + 68, { w: 800, s: 36, c: '#ffffff' });
  text('₹' + Number(bill.total).toLocaleString('en-IN'), W - M - 34, y + 72, { w: 900, s: 56, c: YEL, a: 'right' });
  y += 140;
  y = wrapped(L('எழுத்தில்: ', 'Amount in words: ') + amountInWords(bill.total), M, y, CW, { s: 27, c: GRY }) + 18;
  const paidOnline = isTripPaid(b); // final59 M8 same paid truth as every surface
  const payConfirming = !paidOnline && payConfirmingHas(b.id);
  // Only a server-offered online payment is "Online · Unpaid". A cash
  // trip (online pay not available, whatever stale status rides along)
  // bills as Cash — never Online Unpaid.
  const onlinePending = !paidOnline && !payConfirming && b.onlinePayment?.onlinePayAvailable === true;
  y = wrapped(L('கட்டண முறை', 'Payment') + ': ' + (paidOnline ? L('ஆன்லைன் · செலுத்தப்பட்டது', 'Online · Paid') : payConfirming ? L('ஆன்லைன் · உறுதியாகிறது (மீண்டும் செலுத்தாதீர்கள்)', 'Online · Confirming (do not pay again)') : onlinePending ? L('ஆன்லைன் · செலுத்த வேண்டும் (நிலுவை)', 'Online · Unpaid (pending)') : L('பணம்', 'Cash')) + '   ·   ' + L('நிலை', 'Status') + ': ' + L('பயணம் முடிந்தது', 'Trip completed'), M, y, CW, { w: 600, s: 29, lh: 42 }) + 16;
  // Commission section: driver/Admin copy only, never customer copy
  if (billShowsCommission(audience) && bill.commission != null) { // final59 explicit audience
    // final59 M8 combined collection: customer total + commission + net together
    const commLine = L('வாடிக்கையாளரிடம் வசூல்', 'Customer collection') + ': ' + money(bill.total) + '   ·   ' +
      L('தரகு குறைக்கப்பட்டது', 'Commission deducted') + ': ' + money(bill.commission) + '   ·   ' + L('ஓட்டுநருக்கு', 'Driver net') + ': ' + (b.onlinePayment?.driverNet != null ? money(b.onlinePayment.driverNet) : (bill.driverNet != null ? money(bill.driverNet) : '-')) + (b.onlinePayment?.gatewayFee != null ? '   ·   Razorpay ' + L('கட்டணம்', 'fee') + ': ' + money(b.onlinePayment.gatewayFee) : '');
    font(400, 29); const commH = 76 + wrap(commLine, CW - 60).length * 42;
    rr(M, y, CW, commH, 16, '#ffffff', BLK);
    text(L('ஓட்டுநர் / நிர்வாகி பகுதி', 'Driver / Admin section'), M + 30, y + 46, { w: 800, s: 27 });
    wrapped(commLine, M + 30, y + 96, CW - 60, { s: 29, lh: 42 });
    y += commH + 34;
  }
  // Small footer only (final19/20): no website link, no long thank-you line
  x.strokeStyle = LINE; x.lineWidth = 2; x.beginPath(); x.moveTo(M, y + 6); x.lineTo(W - M, y + 6); x.stroke();
  text(L('YT Cabs தேர்ந்தெடுத்ததற்கு நன்றி', 'Thank you for choosing YT Cabs'), W / 2, y + 58, { w: 700, s: 30, c: GRY, a: 'center' });
  const billName = 'yt-cabs-bill-' + billNo + '.png';
  const outC = document.createElement('canvas'); outC.width = W; outC.height = y + 96; // final59 crop to actual footer (H measured from actual wrap)
  outC.getContext('2d').drawImage(c, 0, 0);
  if (!ytSessionStill(audience, billCap)) return; // final68 logo await: session may have switched
  const dataUrl = outC.toDataURL('image/png');
  if (!ytSaveFile(billName, 'image/png', dataUrl.split(',')[1] || '')) {
    const a = document.createElement('a'); a.download = billName; a.href = dataUrl; a.click();
  }
}

// ---------- driver ----------
const adminApkCard = () => ytAppMode ? '' : `<div class="card sheet-static"><h3 class="card-title">📱 ${L('நிர்வாகி செயலி','Admin App')} v5.0</h3>
  <a href="/downloads/yt-cabs-admin.apk" download="yt-cabs-admin.apk"><button type="button" class="big yellow">⬇️ ${L('நிர்வாகி செயலியைப் பதிவிறக்கு','Download Admin App')} (v5.0)</button></a>
  <p class="muted">Android · v5.0 · ${L('நிர்வாகி மட்டும்','Admin only')}</p></div>`;
const driverApkCard = () => ytAppMode ? '' : `<div class="card sheet-static"><h3 class="card-title">📱 ${L('ஓட்டுநர் செயலி','Driver App')} v5.0</h3>
  <p class="muted">${L('புதிய ஓட்டுநர் செயலியை இங்கிருந்து பதிவிறக்கி நிறுவுங்கள். பழைய செயலி இருந்தால் இது அதன் மேலேயே புதுப்பிக்கும்.','Download and install the latest Driver App here. If you already have the app, this updates it in place.')}</p>
  <a href="/downloads/yt-cabs-driver.apk" download="yt-cabs-driver.apk"><button type="button" class="big yellow">⬇️ ${L('ஓட்டுநர் செயலியைப் பதிவிறக்கு','Download Driver App')} (v5.0)</button></a>
  <p class="muted">Android · v5.0</p></div>`;
function renderDriver() {
  if (!token('driver')) {
    app.innerHTML = `<div class="card sheet-static"><h3 class="card-title">🧑‍✈️ ${L('ஓட்டுநர்', 'Driver')} ${t('login')}</h3>
    <label>${t('phone')}</label><input id="dphone" inputmode="tel" autocomplete="tel" placeholder="98XXXXXXXX"><label>${t('password')}</label><input id="dpass" type="password" autocomplete="current-password">
    ${turnstileSlot('ts-dlogin')}
    <button class="big" id="dlogin">${t('login')}</button>
    <button class="big ghost" id="dforgot">${L('Password மறந்துட்டீங்களா?', 'Forgot password?')}</button></div>
    <div class="card sheet-static"><h3 class="card-title">✨ ${L('புதிய ஓட்டுநர்', 'New Driver')} ${t('register')}</h3>
    <label>${t('name')}</label><input id="rname"><label>${t('phone')}</label><input id="rphone">
    <label>${t('password')}</label><input id="rpass" type="password">
    <label>${docLabel('profile')}</label>${photoField('rphoto')}
    <label>🚗 ${L('வாகனப் படம்', 'Vehicle photo')}</label>${photoField('rvehPhoto')}
    <label>${L('வாகன எண்', 'Vehicle number')}</label><input id="rveh"><label>${L('வாகன மாதிரி', 'Car model')}</label><input id="rmodel">
    <label>${L('வாகன வகை', 'Car type')}</label><select id="rtype">${['Mini', 'Sedan', 'SUV'].map(v => `<option value="${v}"${v === 'Sedan' ? ' selected' : ''}>${carTypeLabel(v)}</option>`).join('')}</select>
    ${['licence', 'rc', 'permit', 'insurance', 'pollution'].map(k => `<label>${docLabel(k)} ${L('படம்', 'photo')}</label>${photoField('doc_' + k)}<label>${docLabel(k)} ${L('காலாவதி', 'expiry')}</label><input id="exp_${k}" type="date">`).join('')}
    ${turnstileSlot('ts-dreg')}
    <button class="big" id="dreg">${t('register')}</button><p class="muted">${L('ஆவணங்கள் சரிபார்க்கப்படும். நிர்வாகி ஒப்புதல் கொடுத்ததும் உள்நுழையலாம்.', 'Documents will be checked. You can login after Admin approval.')}</p></div>` + driverApkCard();
    mountTurnstile();
    $('#dlogin').onclick = async e => {
      const formEl = e.currentTarget, enteredPhone = $('#dphone').value.trim(); // final68
      const authBtns = [$('#dlogin'), $('#dreg')].filter(Boolean); // final69 disabled while pending
      if (authBtns.some(b => b.disabled)) return;
      authBtns.forEach(b => { b.disabled = true; });
      const loginCap = { gen: ytSessionGen.driver || 0, sig: ytSessionSig('driver') }; // final69 session capture
      const loginStill = () => (ytSessionGen.driver || 0) === loginCap.gen && ytSessionSig('driver') === loginCap.sig;
      try { const r = await api('/api/login-driver', { body: { phone: enteredPhone, password: $('#dpass').value, turnstileToken: turnstileToken('ts-dlogin') } }); if (!formEl.isConnected || !loginStill()) { delete r.token; return; } if (claimPendingOf(r)) { alert(claimPendingMsg()); return; } if (!saveToken('driver', r.token, r.role, true, r.phone || enteredPhone)) { delete r.token; alert(L('உள்நுழைய முடியவில்லை — மீண்டும் முயலுங்கள்.', 'Login failed — please try again.')); return; } delete r.token; /* final59 web discards bearer (cookie-only) */ renderDriver(); robotWelcome('driver', r.name || ''); }
      catch (err) { if (!formEl.isConnected || !loginStill()) return; resetTurnstile('ts-dlogin'); alert(err.message); }
      finally { authBtns.forEach(b => { if (b.isConnected) b.disabled = false; }); }
    };
    if ($('#dforgot')) $('#dforgot').onclick = async () => { // final82
      const phone = $('#dphone').value.trim(), np = prompt(L('புதிய password போடுங்க (குறைந்தது 6 எழுத்து). நிர்வாகி ஒப்புதலுக்கு பிறகு வேலை செய்யும்.', 'Enter a new password (at least 6 characters). It works after Admin approval.'));
      if (!np) return;
      try { const r = await api('/api/password-reset-request', { body: { role: 'driver', phone, newPassword: np } }); alert(r.message || L('கோரிக்கை பதிவாகிவிட்டது.', 'Request recorded.')); }
      catch (err) { alert(err.message); }
    };
    $('#dreg').onclick = async e => {
      if (newPasswordBad($('#rpass').value)) { alert(newPasswordMsg()); return; } // final57
      const formEl = e.currentTarget; // final68: A's docs never submit/alert under B's form
      const authBtns = [$('#dlogin'), $('#dreg')].filter(Boolean); // final69 disabled while pending
      if (authBtns.some(b => b.disabled)) return;
      authBtns.forEach(b => { b.disabled = true; });
      const loginCap = { gen: ytSessionGen.driver || 0, sig: ytSessionSig('driver') }; // final69 session capture
      const loginStill = () => (ytSessionGen.driver || 0) === loginCap.gen && ytSessionSig('driver') === loginCap.sig;
      try {
        const docs = {};
        for (const k of ['licence', 'rc', 'permit', 'insurance', 'pollution']) { docs[k] = { img: await fileToDataUrl($('#doc_' + k)), expiry: $('#exp_' + k).value }; if (!formEl.isConnected || !loginStill()) return; }
        const photo = await fileToDataUrl($('#rphoto')); if (!formEl.isConnected || !loginStill()) return;
        const vehiclePhoto = await fileToDataUrl($('#rvehPhoto')); if (!formEl.isConnected || !loginStill()) return;
        const rr = await api('/api/register-driver', { body: { name: $('#rname').value, phone: $('#rphone').value, password: $('#rpass').value, turnstileToken: turnstileToken('ts-dreg'), photo, vehiclePhoto, vehicleNo: $('#rveh').value, carModel: $('#rmodel').value, carType: $('#rtype').value, docs } });
        if (!formEl.isConnected || !loginStill()) return;
        alert(claimPendingOf(rr) ? claimPendingMsg() : L('✅ பதிவு முடிந்தது. நிர்வாகி ஒப்புதலுக்காகக் காத்திருங்கள்.', '✅ Registered. Please wait for Admin approval.'));
      } catch (err) { if (!formEl.isConnected || !loginStill()) return; resetTurnstile('ts-dreg'); alert(err.message); }
      finally { authBtns.forEach(b => { if (b.isConnected) b.disabled = false; }); }
    };
    return;
  }
  app.innerHTML = `<div id="map" class="hero-map driver-map"></div><div class="card sheet driver-sheet" id="driverBox"><div class="grab"></div><p class="muted" style="text-align:center;margin-bottom:48px">${L('வருகிறது…', 'Loading…')}</p></div>` + driverApkCard();
  initMap();
  if (!driverState) { // final59 instant-home whitelist ONLY: name/vehicle/
    // model/canonical type. NO online state, me/docs/phone/location/wallet
    // in localStorage (final69: in-memory home keeps last online intent
    // so the cached draw does not force offline; storage stays clean).
    try { const c = JSON.parse(ytBoundCacheGet('yt_driver_cache', 'driver') || 'null');
      const src = c && (c.me || c); // old cache shape migrated + purged below
      if (src && src.name) {
        const home = { name: String(src.name), vehicleNo: String(src.vehicleNo || ''), carModel: String(src.carModel || ''),
          carType: canonicalCarType(src.carType),
          // final69 cached home must not force offline: keep last known
          // online intent until server state arrives and decides.
          online: !!(driverOnlineIntent || store.get('yt_driver_online') === '1') };
        ytBoundCacheSet('yt_driver_cache', 'driver', JSON.stringify({ name: home.name, vehicleNo: home.vehicleNo, carModel: home.carModel, carType: home.carType })); // purge any old private fields, no online in storage
        driverState = { me: home, wallet: { balance: null, history: [], recharges: [] }, offer: null, active: null, done: [], cancelled: [], __cached: true };
        drawDriver();
      } else if (c) ytBoundCacheDel('yt_driver_cache');
    } catch {}
  } else drawDriver();
  refreshDriver();
}
let driverRefreshBusy = false, driverRefreshQueuedForce = false, lastActiveKey = '';
async function refreshDriver(force) {
  if (force) driverRefreshQueuedForce = true;
  if (!token('driver')) return;
  if (driverRefreshBusy) return; // queued force runs in finally
  const forceDraw = driverRefreshQueuedForce; driverRefreshQueuedForce = false;
  driverRefreshBusy = true;
  const cap = ytSessionCapture('driver');
  try { const prevActiveKey = driverState?.active ? driverState.active.id + ':' + driverState.active.status : '';
    const freshState = await api('/api/driver/state', { timeoutMs: 9000 }, 'driver');
    if (!ytSessionStill('driver', cap)) return; // logout/switch during await: no redraw/cache/offer
    if (!ytIdentityMatches('driver', freshState?.me?.phone || freshState?.me?.id)) { handleStorageAccountChange(null); return; }
    driverState = freshState;
    ytSetIdentity('driver', driverState.me?.phone || driverState.me?.id || '');
    driverState.done = (driverState.done || []).filter(b => b.status !== 'deleted'); driverState.cancelled = (driverState.cancelled || []).filter(b => b.status !== 'deleted'); driverState.bookings = (driverState.bookings || []).filter(b => b.status !== 'deleted'); // final57
    try { const m = driverState.me || {}; // final59 whitelist instant-home only, no online state
      ytBoundCacheSet('yt_driver_cache', 'driver', JSON.stringify({ name: String(m.name || ''), vehicleNo: String(m.vehicleNo || ''),
        carModel: String(m.carModel || ''), carType: canonicalCarType(m.carType) })); } catch {}
    try { rechargeConfirmingReconcile(driverState); } catch {} // final59 server-only unblock
    if (!driverState.me?.online && !driverState.active && !(driverOnlineIntent && Date.now() - driverOnlineSince < 20000)) { stopWatch(); removeMarker('me'); } // final23: offline = cab off every map (20s grace while first GPS fix lands after Go ONLINE)
    else if ((driverState.me?.online || driverState.active) && watchId == null && token('driver')) startWatch(); // GPS from online moment, before any booking; resume after reopen
    if (driverNotifs && driverState.notifUnread != null) driverNotifs.unread = driverState.notifUnread;
    if (driverState.offer) { startAlert(driverState.offer.id); nativeOfferAlert(driverState.offer.id); renderOfferOverlay(driverState.offer); } // final38: Accept overlay even if form busy / other view / nav
    else { if (offerOverlayId) showToast(L('பயணம் முடிந்தது / ரத்தானது', 'Trip closed / cancelled')); stopAllAlert(); renderOfferOverlay(null); } // final37/38
    const activeKey = driverState.active ? driverState.active.id + ':' + driverState.active.status : '';
    const activeChanged = activeKey !== prevActiveKey;
    // final40: active-trip transition ALWAYS redraws (form values are
    // captured/restored by drawDriver). Before, driverFormBusy() could
    // stay true forever (#pType <select> has no defaultValue), so after
    // Accept the sheet never redrew and the trip "disappeared".
    if (view === 'driver' && (forceDraw || activeChanged || !driverFormBusy())) { drawDriver(); if (activeChanged && driverState.active) scrollActiveTrip(); }
    if (view === 'driver') updateNav(driverState.active, driverState.me); // final42 banner even if sheet redraw skipped
  } catch (e) {
    if (!ytSessionStill('driver', cap)) return;
    if (e.status === 401) { cleanupRole('driver'); if (view === 'driver') renderDriver(); }
    else if (!driverState) { const box = $('#driverBox'); if (box) box.innerHTML = `<p>⚠️ ${L('வரவில்லை', 'Could not load')}: ${esc(e.message)}</p><p class="muted">${L('உள்நுழைவு அப்படியே உள்ளது — இணையத்தைச் சரிபார்த்து மீண்டும் முயலுங்கள்.', 'Your login is kept — check connection and try again.')}</p><button class="big" onclick="refreshDriver()">${L('மீண்டும் முயல்', 'Try again')}</button>`; }
  } finally { driverRefreshBusy = false; if (driverRefreshQueuedForce && ytSessionStill('driver', cap)) refreshDriver(); else driverRefreshQueuedForce = false; } // final68
}
let audioCtx = null, alertTimer = null, alertOfferId = null;
function ensureAudio() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    // silent buffer inside a user gesture fully unlocks iOS/WebView audio
    const buf = audioCtx.createBuffer(1, 1, 22050), src = audioCtx.createBufferSource();
    src.buffer = buf; src.connect(audioCtx.destination); src.start(0);
  } catch {}
  return audioCtx;
}
document.addEventListener('pointerdown', () => { if (token('driver') || token('customer') || token('admin')) ensureAudio(); }, { passive: true });
function ringOnce() { // loud multi-tone ring (layered, compressor) — not a single low beep
  if (!alertSoundOn) { if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 600]); return; }
  const ctx = ensureAudio(); if (!ctx) return;
  if (ctx.state === 'suspended') { ctx.resume().then(() => ringOnce()).catch(() => {}); if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 600]); return; }
  try {
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    [1568, 2093, 2637, 2093, 1568, 2637].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + i * 0.16;
      o.type = 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.9, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
      o.connect(g); g.connect(comp); o.start(t0); o.stop(t0 + 0.16);
    });
  } catch {}
  if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 600]);
}
function startAlert(offerId) {
  if (alertTimer && alertOfferId === offerId) return; // already ringing for this offer
  stopAlert(); alertOfferId = offerId; ringOnce();
  alertTimer = setInterval(ringOnce, 2200); // repeat until accept/reject/offer gone
}
function stopAlert() { if (alertTimer) clearInterval(alertTimer); alertTimer = null; alertOfferId = null; if (navigator.vibrate) navigator.vibrate(0); }
function beep() { ensureAudio(); ringOnce(); }
function assignedChime() { // short two-tone: driver assigned (customer)
  const ctx = ensureAudio(); if (!ctx || ctx.state === 'suspended') { if (navigator.vibrate) navigator.vibrate(200); return; }
  try { [1047, 1568].forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + i * 0.18;
    o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
    o.connect(g); g.connect(ctx.destination); o.start(t0); o.stop(t0 + 0.18); }); } catch {}
  if (navigator.vibrate) navigator.vibrate(200);
}
let driverFormCache = {};
let endTripInFlight = false; // final69 End Trip + Skip share one submit guard
const PROFILE_FIELDS = ['#pName', '#pPhone', '#pVeh', '#pModel', '#pType', '#pexp_licence', '#pexp_rc', '#pexp_permit', '#pexp_insurance', '#pexp_pollution'];
const DRIVER_FIELDS = ['#odo', '#odoStartOpt', '#odoEndOpt', '#waitH', '#toll', '#park', '#tpTollReceipt', '#tpTollCustConfirm', '#tpParkReceipt', '#tpParkCustConfirm', '#rechAmt', '#payName', '#payIfsc', '#payEmail', ...PROFILE_FIELDS];
function captureDriverForm() { DRIVER_FIELDS.forEach(sel => { const el = $(sel); if (el) driverFormCache[sel] = el.type === 'checkbox' ? el.checked : el.value; }); }
function driverFormBusy() {
  const a = document.activeElement;
  if (a && a.closest && a.closest('#driverBox,#drvDrawer') && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return true;
  // final38 ROOT CAUSE: profile inputs are prefilled (name/phone/vehicle),
  // so any-value = busy forever -> refresh never redrew -> Accept modal
  // never appeared while notification rang. Only CHANGED values are busy.
  if (DRIVER_FIELDS.some(sel => { const el = $(sel); if (!el) return false;
    if (el.type === 'checkbox') return el.checked !== el.defaultChecked;
    if (!el.value || ['0'].includes(el.value)) return false;
    // final40: <select> has no defaultValue (undefined) -> #pType value
    // "Sedan" counted busy FOREVER, blocking every redraw incl. active
    // trip after Accept. Compare against the default-selected option.
    if (el.tagName === 'SELECT') { const d = [...el.options].find(o => o.defaultSelected); if (!d || el.value === d.value) return false; }
    else if (el.value === el.defaultValue) return false; if (sel === '#odo' && driverState?.active?.status === 'odo_saved' && Number(el.value) === Number(driverState.active.startOdo)) return false; return true; })) return true;
  return [...document.querySelectorAll('#driverBox input[type=file], #drvDrawer input[type=file]')].some(el => el.files && el.files.length);
}
function syncBubbleOnline(on) { // final36: native foreground service
  // polls for bookings + sends GPS while ONLINE, so a booking rings
  // (sound+vibrate+notification) even backgrounded/screen-off.
  // Before final36 this bridge did not exist in the APK at all.
  try { localStorage.setItem('yt_driver_online', on ? '1' : '0'); } catch {}
  if (!on) stopAllAlert();
  try { if (window.YTCabsApp && YTCabsApp.setDriverOnline) YTCabsApp.setDriverOnline(!!on, on && ytApkUa ? (token('driver') || '') : '') /* final59 web sentinel never to native */; } catch {}
}
function nativeOfferAlert(offerId) {
  try { if (window.YTCabsApp && YTCabsApp.notifyOffer) YTCabsApp.notifyOffer(String(offerId || '')); } catch {}
}
function nativeCancelOffer() { // final37: stop native alarm+vibration+notification NOW
  try { if (window.YTCabsApp && YTCabsApp.cancelOffer) YTCabsApp.cancelOffer(); } catch {}
}
function stopAllAlert() { stopAlert(); nativeCancelOffer(); }
function driverServiceDiag() {
  try { if (window.YTCabsApp && YTCabsApp.getDriverServiceState) return String(YTCabsApp.getDriverServiceState() || ''); } catch {}
  return '';
}

function showToast(msg) { try { const t = document.createElement('div'); t.className = 'yt-toast'; t.textContent = msg;
  t.setAttribute('role','status'); t.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:96px;z-index:10000;background:#111;color:#fff;border:1.5px solid #f5c518;box-shadow:0 8px 28px rgba(0,0,0,.45);padding:12px 18px;border-radius:16px;font-weight:700;max-width:90vw;text-align:center'; // final71 visible edge in dark mode
  document.body.appendChild(t); setTimeout(() => t.remove(), 3500); } catch {} }
function scrollActiveTrip() { // final40: bring active trip card into view
  const scrollCap = ytSessionCapture('driver'); // final68
  setTimeout(() => { if (!ytSessionStill('driver', scrollCap)) return; const el = document.querySelector('.active-trip');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 350);
}
async function acceptOffer(offer) { // final40: show active trip IMMEDIATELY
  const cap = ytSessionCapture('driver');
  stopAllAlert(); renderOfferOverlay(null); navScrolledFor = null;
  driverMenuOpen = false; driverMenuSection = '';
  const dr = document.getElementById('drvDrawer'); if (dr) dr.classList.remove('open');
  try {
    const r = await api('/api/driver/accept', { body: { bookingId: offer.id } }, 'driver');
    if (!ytSessionStill('driver', cap)) return;
    if (r && r.booking && driverState) { // optimistic: don't wait for state poll
      driverState.offer = null; driverState.active = r.booking;
      if (view === 'driver') { drawDriver(); scrollActiveTrip(); }
      showToast(L('✅ பயணம் ஏற்றுக்கொள்ளப்பட்டது — வாடிக்கையாளர் இடத்திற்குச் செல்லுங்கள்', '✅ Trip accepted — go to the customer'));
    }
  } catch (e) { if (ytSessionStill('driver', cap)) alert(e.message); }
  if (ytSessionStill('driver', cap)) refreshDriver(true);
}
// final38: Accept/Reject overlay lives on <body>, NOT inside #driverBox.
// It renders from poll/state regardless of sub-view, form, map or nav.
let offerOverlayId = null, offerCountdownTimer = null;
function renderOfferOverlay(offer) {
  if (offer && !hasSession('driver')) offer = null; // never show an offer logged-out / after switch
  let el = document.getElementById('offerOverlay');
  if (!offer) {
    if (el) el.remove(); offerOverlayId = null;
    if (offerCountdownTimer) { clearInterval(offerCountdownTimer); offerCountdownTimer = null; }
    return;
  }
  if (el && offerOverlayId === offer.id && el.querySelector('#acceptBtn2')) return; // already shown
  offerOverlayId = offer.id;
  if (!el) { el = document.createElement('div'); el.id = 'offerOverlay'; document.body.appendChild(el); }
  el.className = 'offer-modal'; el.setAttribute('role', 'alertdialog'); el.dataset.offerId = String(offer.id || ''); if (ytOfferBackHiddenId !== String(offer.id || '')) el.style.display = ''; // final66 new offer unhides after Back
  const exp = Number(offer.offerExpiresAt || 0);
  el.innerHTML = `<div class="offer-card"><h2>🔔 ${L('புதிய பயணம்!', 'New order!')}</h2>
    <p><span class="pill">${tripLabel(offer)}</span> <b>${esc(offer.pickup || '')} → ${esc(offer.drop || '')}</b></p>
    <p>${esc(offer.name || '')}${offer.phone ? ' · ' + esc(offer.phone) : ''}${offer.km ? ' · ' + num(offer.km) + ' km' : ''}${offer.offerDistKm != null ? ' · ' + L('ஏறும் இடம்', 'pickup') + ' ' + num(offer.offerDistKm) + ' km' : ''}${offer.etaMin ? ' · ' + L('வரும் நேரம் சுமார்', 'ETA ~') + num(offer.etaMin) + ' ' + L('நிமிடம்', 'min') : ''}${offer.estFare ? ' · ~' + money(offer.estFare) : ''}</p>
    ${offerEmpty(offer) ? `<p>${L('ஏறும் இடத்திற்கு வரும் தூரம்', 'Pickup empty')} ${offerEmpty(offer).km.toFixed(1)} km · ${money(offerEmpty(offer).charge)}</p>` : ''}
    ${exp ? `<p class="offer-countdown">⏳ <b id="offerCountdown"></b> ${L('வினாடிகளில் ஏற்றுக்கொள்ளுங்கள்', 'seconds to accept')}</p>` : ''}
    <div class="row"><button class="green big" id="acceptBtn2" style="min-height:64px;font-size:20px">✅ ${L('ஏற்றுக்கொள்', 'Accept')}</button><button class="danger big" id="rejectBtn2" style="min-height:64px;font-size:20px">❌ ${L('வேண்டாம்', 'Reject')}</button></div>
    ${offer.pickupLat != null ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${num(offer.pickupLat)},${num(offer.pickupLng)}&travelmode=driving" target="_blank" rel="noopener"><button class="ghost big">🧭 ${L('ஏறும் இடத்திற்கு வழி', 'Navigate to pickup')}</button></a>` : ''}
    </div>`;
  const doAccept = () => acceptOffer(offer);
  const doReject = async () => { const cap = ytSessionCapture('driver'); stopAllAlert(); renderOfferOverlay(null);
    try { await api('/api/driver/reject', { body: { bookingId: offer.id } }, 'driver'); }
    catch (e) { if (ytSessionStill('driver', cap)) alert(e.message); } if (ytSessionStill('driver', cap)) refreshDriver(); };
  el.querySelector('#acceptBtn2').onclick = doAccept;
  el.querySelector('#rejectBtn2').onclick = doReject;
  if (offerCountdownTimer) clearInterval(offerCountdownTimer);
  if (exp) { const tick = () => { const n = document.getElementById('offerCountdown');
      if (n) n.textContent = Math.max(0, Math.ceil((exp - Date.now()) / 1000)); };
    tick(); offerCountdownTimer = setInterval(tick, 500); }
}
window.ytOpenOffer = function (id) { // final38: notification tap deep-link
  if (ytLockedView && ytLockedView !== 'driver') return;
  view = 'driver'; try { syncTabs(); } catch {}
  if (driverState && driverState.offer && (!id || String(driverState.offer.id) === String(id))) renderOfferOverlay(driverState.offer);
  refreshDriver(); driverPollNow();
};


// final38 driver notifications (server-persisted, own only)
function notifUnread() { return num(driverNotifs ? driverNotifs.unread : driverState?.notifUnread); } // server count coerced
function notifListHtml() {
  if (!driverNotifs) return `<p class="muted">${L('வருகிறது…','Loading…')}</p>`;
  const list = driverNotifs.notifications || [];
  if (!list.length) return `<p class="muted">${L('அறிவிப்புகள் இல்லை','No notifications yet')}</p>`;
  return list.map(n => `<button type="button" class="notif-item${n.read ? '' : ' unread'}" data-notif-id="${idAttr(n.id)}" data-booking-id="${idAttr(n.bookingId)}" style="display:block;width:100%;text-align:left;margin:8px 0;padding:12px;border-radius:16px;background:var(--field);color:var(--ink);${n.read ? 'border:1px solid var(--line,#ccc)' : 'border:2px solid #8a6d00;font-weight:700'}" // final71 AA contrast, no opacity fade>
    <div>${esc(n.title || '')}${n.read ? '' : ' 🔴'}</div>
    <div class="muted">${esc(n.body || '')}</div>
    <div class="muted">${fmtDate(n.at)} IST</div></button>`).join('');
}
async function loadDriverNotifs() {
  if (!token('driver')) return;
  const cap = ytSessionCapture('driver');
  try { const fresh = await api('/api/driver/notifications', { timeoutMs: 6000 }, 'driver');
    if (!ytSessionStill('driver', cap)) return;
    driverNotifs = fresh;
    const el = document.getElementById('notifList'); if (el) { el.innerHTML = notifListHtml(); wireNotifItems(); }
  } catch {}
}
async function markNotifRead(id) { // tap/read: badge down, Android notif closes, ring stops for that offer
  const cap = ytSessionCapture('driver');
  try { const r = await api('/api/driver/notifications/read', { body: id ? { id } : { all: true } }, 'driver');
    if (!ytSessionStill('driver', cap)) return;
    if (driverNotifs) { driverNotifs.unread = r.unread;
      (driverNotifs.notifications || []).forEach(n => { if (!id || String(n.id) === String(id)) n.read = true; }); }
    if (driverState) driverState.notifUnread = r.unread;
  } catch {}
  if (!ytSessionStill('driver', cap)) return;
  if (!driverState?.offer) nativeCancelOffer();
  const el = document.getElementById('notifList'); if (el) { el.innerHTML = notifListHtml(); wireNotifItems(); }
}
function wireNotifItems() {
  document.querySelectorAll('.notif-item').forEach(el => el.onclick = async () => {
    const bid = el.dataset.bookingId;
    const notifCap = ytSessionCapture('driver'); // final68
    await markNotifRead(Number(el.dataset.notifId));
    if (!ytSessionStill('driver', notifCap)) return;
    // open related trip/offer if still active
    if (bid && driverState?.offer && String(driverState.offer.id) === String(bid)) { renderOfferOverlay(driverState.offer); return; }
    if (bid && driverState?.active && String(driverState.active.id) === String(bid)) {
      driverMenuOpen = false; driverMenuSection = ''; const d = document.getElementById('drvDrawer'); if (d) d.classList.remove('open');
      drawDriver(); scrollActiveTrip(); return;
    }
    refreshDriver();
  });
  const all = document.getElementById('notifReadAll');
  if (all) all.onclick = async () => { const notifCap = ytSessionCapture('driver'); await markNotifRead(0); if (ytSessionStill('driver', notifCap)) drawDriver(); };
}

function drawDriver() {
  if (!hasSession('driver')) return;
  captureDriverForm();
  const prevDrawer = document.querySelector('#drvDrawer .drawer');
  const drawerScroll = prevDrawer ? prevDrawer.scrollTop : 0;
  const s = driverState; if (!s) return;
  if (!s.__cached) syncBubbleOnline(!!s.me.online); // final69 cached draw never forces native service offline
  const box = $('#driverBox'); if (!box) return;
  const offer = s.offer, active = s.active;
  if (offer) { lastOfferId = offer.id; startAlert(offer.id); } else { lastOfferId = null; stopAlert(); }
  const inPeriod = v => { if (tripPeriod === 'all') return true; const day = istDay(v); if (!day) return false;
    if (tripPeriod === 'today') return day === istDay(Date.now());
    if (tripPeriod === 'yesterday') return day === istDay(Date.now() - 86400000);
    return day >= istDay(Date.now() - 6 * 86400000) && day <= istDay(Date.now()); };
  const tripMatch = b => { const q = tripSearch.trim().toLowerCase();
    return !q || [b.pickup, b.drop, b.name, b.code].join(' ').toLowerCase().includes(q); };
  const doneAll = [...(s.done || [])].sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
  const cancAll = [...(s.cancelled || [])].sort((a, b) => (b.cancelledAt || b.createdAt || 0) - (a.cancelledAt || a.createdAt || 0));
  const doneF = tripStatus === 'cancelled' ? [] : doneAll.filter(b => inPeriod(b.completedAt || b.startedAt || b.createdAt) && tripMatch(b));
  const cancF = tripStatus === 'completed' ? [] : cancAll.filter(b => inPeriod(b.cancelledAt || b.createdAt) && tripMatch(b));
  const earnedTotal = doneF.reduce((a, b) => a + num(b.bill?.total), 0);
  const commissionTotal = doneF.reduce((a, b) => a + num(b.bill?.commission), 0);
  const driverNetOf = b => b.onlinePayment?.driverNet != null ? Number(b.onlinePayment.driverNet)
    : (b.bill?.driverNet ?? ((b.bill?.total || 0) - (b.bill?.commission || 0))) - (Number(b.onlinePayment?.gatewayFee) || 0); // final57 net includes gateway fee
  const netTotal = doneF.reduce((a, b) => a + driverNetOf(b), 0);
  const kmTotal = doneF.reduce((a, b) => a + num(b.bill?.km ?? b.km), 0);
  const tripDetail = tripDetailId ? [...doneAll, ...cancAll].find(b => String(b.id) === String(tripDetailId)) : null;
  box.innerHTML = `<div class="grab"></div>
  ${s.__cached ? `<p class="muted" style="text-align:center;margin:2px 0">🔄 ${L('புதுப்பிக்கிறது…', 'Updating…')}</p>` : ''}
  <div class="top-row"><button class="burger" id="drvBurger" aria-label="${L('பட்டியல்', 'Menu')}">☰</button>
    <div class="grow"><b style="font-size:16.5px">${esc(s.me.name)}</b><div class="muted" style="font-size:13px">${esc(s.me.vehicleNo || '')}${s.me.carModel ? ' · ' + esc(s.me.carModel) : ''}</div></div>
    ${driverOnlinePill(s.me)}</div>
  ${active ? '' : `<div class="online-hero${s.me.online ? ' is-online' : ''}">
    <div class="state-ico">${s.me.online ? '🚕' : '💤'}</div>
    <h2>${s.me.online ? L('பயணத்திற்குத் தயார்', 'Ready for trips') : L('நீங்கள் ஆஃப்லைனில் உள்ளீர்கள்', "You're offline")}</h2>
    <p class="muted">${s.me.online ? L('அருகில் பயணம் வந்தால் உடனே ஒலிக்கும்.', 'New trips near you will ring here.') : L('பயணம் பெற ஆன்லைனில் வாருங்கள்.', 'Go online to start receiving trips.')}</p>
    ${s.me.blocked ? `<div class="blocked-note">⚠️ ${L('பணப்பை இருப்பு 0 — நிரப்பினால்தான் பயணம் வரும்.', 'Wallet balance is 0 — recharge to get orders.')}<button id="openWalletBtn">👛 ${L('பணப்பையை நிரப்பு', 'Recharge wallet')}</button></div>` : ''}
    ${s.me.online
      ? `<button class="big danger" id="goOffline">🔴 ${L('ஆஃப்லைன் செல்', 'Go OFFLINE')}</button>`
      : `<button class="big green" id="goOnline">🟢 ${L('ஆன்லைன் செல்', 'Go ONLINE')}</button>`}
    ${s.me.online ? `<p class="muted" id="svcDiag">${esc(driverServiceDiag() || L('🔔 எச்சரிக்கை சேவை: செயலி புதுப்பிப்பு செய்யுங்கள் (v5.0)', '🔔 Alert service: update APK to v5.0'))}</p>` : ''}
    <p class="muted" id="gpsMsg">${s.me.online ? '📍 ' + L('GPS இயங்குகிறது — வரைபடத்தில் உடனே தெரிவீர்கள்.', 'GPS is on — you show on the map immediately.') : ''}</p>
  </div>`}
  ${offer ? `<div class="card"><h3>🔔 ${L('புதிய பயணம்!', 'New order!')} ${offer.offerDistKm != null ? num(offer.offerDistKm) : ''} km · ${L('வரும் நேரம் சுமார்', 'ETA')} ${offer.etaMin != null ? num(offer.etaMin) : ''} ${L('நிமிடம்', 'min')}</h3>
    <p><span class="pill">${tripLabel(offer)}</span> ${esc(offer.pickup)} → ${esc(offer.drop)}<br>${esc(offer.name)} · ${esc(offer.phone)} ${offer.estFare ? '· ~' + money(offer.estFare) : ''}${offerEmpty(offer) ? `<br>${L('ஏறும் இடத்திற்கு வரும் தூரம்', 'Pickup empty')} ${offerEmpty(offer).km.toFixed(1)} km · ${L('கூடுதல் கட்டணம்', 'empty charge')} ${money(offerEmpty(offer).charge)} (${L('முதல்', 'first')} ${num(settings.emptyFreeKm ?? 2, 2)} km ${L('இலவசம்', 'free')})` : ''}</p>
    ${offer.pickupLat != null ? `<div class="row"><button class="ghost" id="offerMapBtn">🗺 ${L('ஏறும் இடத்தை வரைபடத்தில் பார்', 'Pickup on map')}</button><a href="https://www.google.com/maps/dir/?api=1&destination=${num(offer.pickupLat)},${num(offer.pickupLng)}&travelmode=driving" target="_blank" rel="noopener"><button class="ghost">🧭 ${L('வழி காட்டு', 'Navigate')}</button></a></div>` : ''}
    <div class="row"><button class="green" id="acceptBtn">${L('ஏற்றுக்கொள்', 'Accept')}</button><button class="danger" id="rejectBtn">${L('வேண்டாம்', 'Reject')}</button></div></div>` : ''}
  ${active ? `<div class="card active-trip"><p><span class="pill dark">${statusLabel(active.status)}</span> <span class="pill">${tripLabel(active)}</span></p><p class="route-big">🟢 ${L('ஏறும் இடம்', 'Pickup point')}: ${esc(active.pickup)}<br>🔴 ${L('இறங்கும் இடம்', 'Drop / end point')}: ${esc(active.drop)}</p>
    <p>${esc(active.name)} · <a href="${telHref(active.phone)}">${esc(active.phone)}</a></p>
    <p class="muted" id="drvEta"></p>
    <div class="row"><button class="ghost" id="drvMapBtn">🗺 ${L('வரைபடத்தில் பார்', 'View on map')}</button>${active.pickupLat != null ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${num(active.pickupLat)},${num(active.pickupLng)}&travelmode=driving" target="_blank" rel="noopener"><button class="green">🧭 ${L('ஏறும் இடத்திற்கு வழி', 'Navigate to pickup')}</button></a>` : ''}${active.dropLat != null ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${num(active.dropLat)},${num(active.dropLng)}&travelmode=driving" target="_blank" rel="noopener"><button class="ghost">🧭 ${L('இறங்கும் இடத்திற்கு வழி', 'Navigate to drop')}</button></a>` : ''}</div>
    ${emptyLine(active) ? `<p>${emptyLine(active)}</p>` : ''}
    ${active.status === 'accepted' ? `<p><b>${L('வாடிக்கையாளர் இடத்திற்குச் செல்லுங்கள். அடைந்ததும் கீழே அழுத்துங்கள்.', 'Go to the customer location. Tap below when you reach.')}</b></p><button class="big green" id="reachedBtn">📍 ${L('வந்துவிட்டேன்', 'Reached')}</button><p class="muted" id="odoMsg"></p>`
    : (active.status === 'reached' || active.status === 'odo_saved') ? `<p><b>✅ ${L('வந்துவிட்டீர்கள். கார் தூரமானி தொடக்க எண்ணைப் போடுங்கள், பிறகு வாடிக்கையாளர் குறியீட்டைப் போட்டு பயணத்தைத் தொடங்குங்கள்.', 'You have reached. Enter the car odometer start reading, then the customer code to start.')}</b></p>
    <div class="odo-box"><label>🚗 ${L('கார் தூரமானி — தொடக்க எண் km', 'Car odometer — START km')}</label><input id="odoStartOpt" class="odo-input" type="number" inputmode="decimal" min="0" step="any" autocomplete="off" placeholder="45230" value="${active.startOdo != null ? num(active.startOdo) : ''}">
    <button type="button" class="big" id="saveStartOdoBtn">💾 ${L('தொடக்க எண்ணைச் சேமி', 'Save start reading')}</button>
    <button type="button" class="ghost" id="skipStartOdoBtn">${L('தூரமானி இல்லாமல் தொடங்கு', 'Skip odometer')}</button></div>
    <label>${L('வாடிக்கையாளரின் 4 இலக்கத் தொடக்கக் குறியீடு', "Customer's 4-digit start code")}</label><input id="startPin" class="pin-input" type="tel" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="1234"><p class="muted" id="odoMsg">${active.startOdo != null ? '✅ ' + L('தொடக்க எண் சேமிக்கப்பட்டது', 'Start reading saved') + ': ' + num(active.startOdo) + ' km' : ''}</p><button class="big green" id="startBtn">▶ ${L('பயணத்தைத் தொடங்கு', 'Start Trip')}</button>`
    : `
    <div class="odo-box"><p><b>🚗 ${L('கார் தூரமானி', 'Car odometer')}</b></p>
    <p>${L('தொடக்க எண்', 'Start')}: <b id="odoStartShown">${active.startOdo != null ? num(active.startOdo) : '—'}</b> km</p>
    <div class="row"><div><label>${L('தொடக்க எண் km', 'Start km')}</label><input id="odoStartOpt" class="odo-input" type="number" inputmode="decimal" min="0" step="any" autocomplete="off" placeholder="45230" value="${active.startOdo != null ? num(active.startOdo) : ''}"></div>
    <div><label>${L('முடிவு எண் km', 'End km')}</label><input id="odoEndOpt" class="odo-input" type="number" inputmode="decimal" min="0" step="any" autocomplete="off" placeholder="45330"></div></div>
    <p class="odo-km" id="odoKmPreview"></p><p class="muted" id="odoMsg"></p>
    <p class="muted">${L('GPS தூரம் தான் முக்கியம். GPS வேலை செய்யாவிட்டால் தூரமானி km backup ஆகும். எண் போட முடியாவிட்டால் தவிர்க்கும் பொத்தானை அழுத்துங்கள் — பயணம் முடியும்.', 'GPS km is primary; odometer km is backup if GPS fails. If you cannot enter it, tap Skip — trip will still end.')}</p></div>
    ${gpsTripHtml(active)}
    <p class="muted">${L('GPS காத்திருப்பு தானாகக் கணக்காகும் (5 நிமிடத்திற்கு மேல் நின்றால்). அதிகம் இருந்தால் கீழே போடுங்கள்.', 'GPS waiting is counted automatically (stops over 5 minutes). Enter more below only if extra.')}</p>
    <label>${L('காத்திருப்பு மணி நேரம்', 'Waiting hours')}</label><input id="waitH" type="number" step="0.5" value="0">
    <div class="row"><div><label>${L('சுங்கம்', 'Toll')} ₹</label><input id="toll" type="number" value="0"></div><div><label>${L('வாகன நிறுத்தம்', 'Parking')} ₹</label><input id="park" type="number" value="0"></div></div>
    ${tollParkFlagsHtml('tp', active)}
    <button class="big green" id="endBtn">⏹ ${L('பயணத்தை முடி', 'Trip End')}</button><button type="button" class="big" id="skipEndOdoBtn">⏭ ${L('தூரமானி இல்லாமல் முடி', 'End without odometer')}</button>`}
    <button class="sos" id="dSos">🆘 ${L('அவசரம்', 'SOS')}</button></div>` : ''}
  <div class="drawer-wrap${driverMenuOpen ? ' open' : ''}" id="drvDrawer"><div class="drawer-backdrop" id="drvBackdrop"></div>
  <aside class="drawer driver-drawer" aria-label="${L('பட்டியல்', 'Menu')}">
    <div class="drawer-head">${safeImgSrc(s.me.photo) ? `<img class="avatar" src="${imgSrcAttr(s.me.photo)}">` : `<span class="avatar avatar-initial">${esc((s.me.name || 'Y').trim().charAt(0).toUpperCase())}</span>`}
      <div class="grow"><b>${esc(s.me.name)}</b><span class="muted">${esc(s.me.vehicleNo || '')}${s.me.carType ? ' · ' + esc(carTypeLabel(s.me.carType)) : ''}</span></div>
      <button class="drawer-close" id="drvDrawerClose" aria-label="${L('மூடு', 'Close')}">✕</button></div>
    <nav class="driver-menu" id="drvMenuList" aria-label="${L('ஓட்டுநர் பட்டியல்', 'Driver menu')}"${driverMenuSection?' hidden':''}>
      ${[['profile','👤',L('சுயவிவரம்','Profile')],['notifications','🔔',L('அறிவிப்புகள்','Notifications')],['wallet','👛',L('பணப்பை','Wallet')],['trips','🚖',L('பயண வரலாறு','Trip History')],['settings','⚙️',L('அமைப்புகள்','Settings')]].map(([k,ico,label])=>`<button type="button" class="driver-menu-item${driverMenuSection===k?' on':''}" data-menu-section="${k}" aria-expanded="${driverMenuSection===k}"><span class="menu-ico">${ico}</span><span class="menu-label-text">${label}</span>${k==='wallet'?`<b>${(s.wallet||{}).balance == null ? '₹—' : money(s.wallet.balance)}</b>`:k==='notifications'&&notifUnread()>0?`<b class="notif-badge">${notifUnread()}</b>`:''}<i>›</i></button>`).join('')}
    </nav>
    <section class="driver-section" data-menu-panel="profile"${driverMenuSection==='profile'?'':' hidden'}><button type="button" class="ghost drv-back">← ${L('பின்','Back')}</button>
      <div class="card profile-card"><h3>👤 ${L('சுயவிவரம்','Profile')} · ${L('திருத்து','Edit')}</h3>
      <div class="kv"><span>${L('நிலை','Status')}</span><b>${s.me.online?L('இயங்குகிறது','ONLINE'):L('நிறுத்தம்','OFFLINE')}${s.me.rating?' · ⭐'+num(s.me.rating):''}</b></div>
      ${onlineDurFull(s.me)}
      <label>🖼 ${docLabel('profile')} — ${s.me.photo ? L('படத்தை மாற்று','Change picture') : L('படம் சேர்','Add picture')}</label>
      <div class="row" style="align-items:center">${safeImgSrc(s.me.photo) ? `<img class="avatar" style="width:56px;height:56px" src="${imgSrcAttr(s.me.photo)}">` : `<span class="avatar avatar-initial" style="width:56px;height:56px">${esc((s.me.name||'Y').trim().charAt(0).toUpperCase())}</span>`}<span class="muted">${s.me.photo ? L('இப்போது உள்ள படம். புது படம் தேர்ந்தால் மாறும்.','Current picture. Pick a new one to change it.') : L('இன்னும் படம் இல்லை — கீழே சேருங்கள்.','No picture yet — add one below.')}</span></div>
      ${photoField('pphoto')}
      <label>🚗 ${L('வாகனப் படம்', 'Vehicle photo')} — ${s.me.vehiclePhoto ? L('படத்தை மாற்று','Change picture') : L('படம் சேர்','Add picture')}</label>
      <div class="row" style="align-items:center">${safeImgSrc(s.me.vehiclePhoto) ? `<img class="avatar" style="width:56px;height:56px" src="${imgSrcAttr(s.me.vehiclePhoto)}">` : `<span class="avatar avatar-initial" style="width:56px;height:56px">🚗</span>`}<span class="muted">${s.me.vehiclePhoto ? L('இப்போது உள்ள வாகனப் படம்.','Current vehicle picture.') : L('இன்னும் வாகனப் படம் இல்லை — கீழே சேருங்கள்.','No vehicle picture yet — add one below.')}</span></div>
      ${photoField('pvehPhoto')}
      <label>${t('name')}</label><input id="pName" value="${esc(s.me.name)}">
      <label>${t('phone')}</label><input id="pPhone" inputmode="tel" value="${esc(s.me.phone||'')}">
      <label>${L('இப்போதைய கடவுச்சொல் (phone/vehicle/document/password மாற்ற)','Current password (to change phone/vehicle/documents/password)')}</label><input id="pCurPass" type="password" autocomplete="current-password"><label>${L('புதிய கடவுச்சொல் (மாற்ற வேண்டுமெனில் மட்டும்)','New password (only to change)')}</label><input id="pPass" type="password" autocomplete="new-password">
      <label>${L('வாகன எண்','Vehicle number')}</label><input id="pVeh" value="${esc(s.me.vehicleNo||'')}">
      <label>${L('வாகன மாதிரி','Car model')}</label><input id="pModel" value="${esc(s.me.carModel||'')}">
      <label>${L('வாகன வகை','Car type')}</label><select id="pType">${['Mini','Sedan','SUV'].map(v=>`<option value="${v}"${v===s.me.carType?' selected':''}>${carTypeLabel(v)}</option>`).join('')}</select>
      ${['licence','rc','permit','insurance','pollution'].map(k=>{const doc=(s.me.docs||{})[k]||{};const v=s.me.aiDocs?.docs?.[k]?.verdict;return `<label>${docLabel(k)} ${doc.hasImg?'✅':''}${v?' · '+(v==='correct'?'✅':v==='wrong'?'❌':'⚠️'):''}</label>${photoField('pdoc_'+k)}<label>${docLabel(k)} ${L('காலாவதி','expiry')}</label><input id="pexp_${k}" type="date" value="${esc(doc.expiry||'')}">`;}).join('')}
      <button class="big" id="profileSaveBtn">💾 ${L('சேமி','Save profile')}</button>
      ${s.customerOnlinePayEnabled ? `<hr><h3>🏦 ${L('வங்கிக் கணக்கு — ஆன்லைன் கட்டணம் உங்கள் கணக்கிற்கு வர','Bank account — online trip payment to your account')}</h3>
      ${s.payout?.linked ? `<p><b>${L('✅ வங்கிக் கணக்கு இணைக்கப்பட்டது','✅ Bank account linked')}</b> · ****${esc(s.payout.bankLast4 || '')} · ${esc(s.payout.ifsc || '')}</p><p class="muted">${L('மாற்ற வேண்டுமெனில் புது விவரம் போட்டுச் சேமியுங்கள்.','To change it, enter new details and save.')}</p>` : `<p class="muted">${L('வாடிக்கையாளர் ஆன்லைனில் செலுத்தினால் தொகை நேரடியாக உங்கள் வங்கிக் கணக்கிற்கு வரும். பணப் பயணத்திற்குப் பணப்பை அப்படியே.','When a customer pays online, the amount goes straight to your bank account. Cash trips still use the wallet.')}</p>`}
      <label>${L('வங்கிக் கணக்கில் உள்ள பெயர்','Name on bank account')}</label><input id="payName" autocomplete="name" value="${esc(s.payout?.beneficiaryName || s.me.name || '')}">
      <label>${L('வங்கிக் கணக்கு எண்','Bank account number')}</label><input id="payAcct" inputmode="numeric" autocomplete="off">
      <label>${L('வங்கிக் கணக்கு எண்ணை மீண்டும் போடுங்கள்','Re-enter bank account number')}</label><input id="payAcct2" inputmode="numeric" autocomplete="off">
      <label>IFSC</label><input id="payIfsc" autocomplete="off" style="text-transform:uppercase" value="${esc(s.payout?.ifsc || '')}">
      <label>${L('மின்னஞ்சல் (வேண்டுமெனில் மட்டும்)','Email (optional)')}</label><input id="payEmail" type="email" autocomplete="email">
      <label class="row" style="align-items:flex-start;gap:8px"><input type="checkbox" id="payTnc" style="width:auto;margin-top:4px"><span>${L('என் வங்கி விவரத்தைக் கட்டண நிறுவனத்திடம் கொடுக்கவும் விதிகளையும் ஏற்கிறேன்.','I agree to share my bank details with the payment company and accept its terms.')}</span></label>
      <label>${L('இப்போதைய கடவுச்சொல்','Current password')}</label><input id="payCurPass" type="password" autocomplete="current-password"><button class="big" id="payoutSaveBtn">🏦 ${L('வங்கிக் கணக்கைச் சேமி','Save bank account')}</button>
      <p class="muted" id="payoutMsg">${L('கணக்கு எண் இங்கே சேமிக்கப்படாது; கட்டண நிறுவனத்திற்கு மட்டும் அனுப்பப்படும். யாரிடமும் அரட்டையில் சொல்லாதீர்கள்.','Account number is not stored here; it is sent only to the payment company. Never share it in chat.')}</p>` : ''}
      <p class="muted" id="profileMsg">${L('ஆவணம் மாறினால் மீண்டும் சரிபார்க்கப்படும்; நிர்வாகிக்கும் தெரியும்.','Changed documents are re-checked; Admin sees the update.')}</p></div>
    </section>
    <div class="driver-section" data-menu-panel="wallet"${driverMenuSection==='wallet'?'':' hidden'}><button type="button" class="ghost drv-back">← ${L('பின்','Back')}</button>${walletHtml(s)}</div>
    <section class="driver-section" data-menu-panel="trips"${driverMenuSection==='trips'?'':' hidden'}><button type="button" class="ghost drv-back">← ${L('பின்','Back')}</button>
    <h3>🚖 ${L('பயண வரலாறு','Trip History')}</h3>
    ${tripDetail ? `<div class="card">
      <button type="button" class="ghost" id="tripDetailBack">← ${L('பயணப் பட்டியல்','Trip list')}</button>
      <p><span class="pill">${tripLabel(tripDetail)}</span> <span class="pill">${tripDetail.bill ? L('முடிந்தது','Completed') : L('ரத்து','Cancelled')}</span>${tripDetail.rating ? ' ⭐' + num(tripDetail.rating) : ''}</p>
      <p>🟢 <b>${L('ஏறும் இடம்','Pickup point')}:</b> ${esc(tripDetail.pickup)}<br>🔴 <b>${L('இறங்கும் இடம்','Drop / end point')}:</b> ${esc(tripDetail.drop)}</p>
      <p class="muted">${histDate('பயணத் தேதி','Trip date', tripDetail.completedAt || tripDetail.cancelledAt || tripDetail.createdAt)} IST<br>
      ${esc(tripDetail.name || '')}</p>
      ${tripDetail.bill ? `<p>${num(tripDetail.bill.km)} km${tripDetail.bill.gpsKm ? ' · 🛰 GPS ' + Number(tripDetail.bill.gpsKm).toFixed(1) + ' km' : ''} · ${L('கட்டணம்','fare')} ${money(tripDetail.bill.distanceFare)} · ${L('காத்திருப்பு','waiting')} ${money(tripDetail.bill.waitingCharge)}${tripDetail.bill.waitingMin ? ' (' + num(tripDetail.bill.waitingMin) + ' min)' : ''} · ${L('சுங்கம்','toll')} ${money(tripDetail.bill.toll)} · ${L('நிறுத்தம்','parking')} ${money(tripDetail.bill.parking)}${tripDetail.bill.discount > 0 ? '<br><span class="offer-line">' + discountLine(tripDetail) + '</span>' : ''}<br>
      <b>${L('வாடிக்கையாளரிடம் வசூல்','Customer collection')} ${money(tripDetail.bill.total)}</b> · ${L('தரகு','commission')} ${money(tripDetail.bill.commission)} · <b>${L('உங்களுக்கு','Your net')} ${money(tripDetail.onlinePayment?.driverNet != null ? tripDetail.onlinePayment.driverNet : (tripDetail.bill.driverNet ?? (num(tripDetail.bill.total) - num(tripDetail.bill.commission))))}</b>${tripDetail.onlinePayment?.gatewayFee != null ? ' · Razorpay ' + L('கட்டணம்','fee') + ' ₹' + Number(tripDetail.onlinePayment.gatewayFee).toFixed(2) : ''}${commissionViaLabel(tripDetail) ? ' · ' + commissionViaLabel(tripDetail) : ''}</p>` : ''}
      <div class="row"><button type="button" class="ghost" id="tripMapBtn">🗺 ${L('வரைபடத்தில் பார்','View on map')}</button>
      ${tripDetail.bill ? `<button type="button" class="ghost billBtn" data-id="${idAttr(tripDetail.id)}">⬇️ ${t('bill')}</button>` : ''}</div>
    </div>` : `
    <div class="row">${[['today',L('இன்று','Today')],['yesterday',L('நேற்று','Yesterday')],['week',L('இந்த வாரம்','This week')],['all',L('எல்லாம்','All')]].map(([k,l])=>`<button type="button" class="${tripPeriod===k?'':'ghost'} tripPeriodBtn" data-period="${k}">${l}</button>`).join('')}</div>
    <div class="stat-grid" style="grid-template-columns:1fr 1fr 1fr">
      <div class="stat"><b>${doneF.length}</b><span>${L('பயணங்கள்','Trips')}</span></div>
      <div class="stat"><b>${kmTotal.toFixed(1)} km</b><span>${L('மொத்த தூரம்','Total km')}</span></div>
      <div class="stat"><b>${money(earnedTotal)}</b><span>${L('மொத்தக் கட்டணம்','Fare total')}</span></div>
      <div class="stat"><b>${money(commissionTotal)}</b><span>${L('மொத்த தரகு','Commission total')}</span></div>
      <div class="stat"><b>${money(netTotal)}</b><span>${L('உங்களுக்கு (net)','Your net')}</span></div>
      <div class="stat"><b>${cancF.length}</b><span>${L('ரத்து','Cancelled')}</span></div></div>
    <label>🔍 ${L('தேடு (இடம் / வாடிக்கையாளர்)','Search (place / customer)')}</label>
    <input id="tripSearch" value="${esc(tripSearch)}" placeholder="${L('எ.கா. Karur','e.g. Karur')}">
    <label>${L('நிலை','Status')}</label>
    <select id="tripStatus"><option value="all"${tripStatus==='all'?' selected':''}>${L('எல்லாம்','All')}</option><option value="completed"${tripStatus==='completed'?' selected':''}>${L('முடிந்தது','Completed')}</option><option value="cancelled"${tripStatus==='cancelled'?' selected':''}>${L('ரத்து','Cancelled')}</option></select>
    <div class="row"><button type="button" class="ghost" id="stmtCsvBtn">⬇️ ${L('அறிக்கை CSV','Statement CSV')}</button>
    <button type="button" class="ghost" id="stmtPrintBtn">🖨 ${L('அறிக்கை அச்சு / PDF','Statement print / PDF')}</button></div>
  ${cancF.map(b => `<div class="card trip-card" data-trip-id="${idAttr(b.id)}"><p><span class="pill off">❌ ${L('ரத்து செய்யப்பட்டது','Cancelled')}</span> <span class="pill">${tripLabel(b)}</span><br>🟢 ${esc(b.pickup)}<br>🔴 ${esc(b.drop)}</p><p class="muted">${esc(b.name)}</p><p class="muted">${histDate('ரத்து செய்த தேதி','Cancelled date', b.cancelledAt || b.createdAt)}</p></div>`).join('')}
  ${doneF.map(b => `<div class="card trip-card" data-trip-id="${idAttr(b.id)}"><p><span class="pill">${tripLabel(b)}</span> <b>${money(b.bill.total)}</b> ${b.rating ? '⭐' + num(b.rating) : ''}<br>🟢 ${esc(b.pickup)}<br>🔴 ${esc(b.drop)}</p>
    <p class="muted">${histDate('பயணத் தேதி','Trip date', b.completedAt || b.startedAt || b.createdAt)}</p>
    <p class="muted">${num(b.bill.km)} km${b.bill.gpsKm ? ' · 🛰 GPS ' + Number(b.bill.gpsKm).toFixed(1) + ' km' : ''} · ${L('கட்டணம்','fare')} ${money(b.bill.distanceFare)} · ${L('காத்திருப்பு','waiting')} ${money(b.bill.waitingCharge)} · ${L('சுங்கம்','toll')} ${money(b.bill.toll)} · ${L('நிறுத்தம்','parking')} ${money(b.bill.parking)}${b.bill.discount > 0 ? '<br><span class="offer-line">' + discountLine(b) + '</span>' : ''}<br>
    ${L('தரகு','Commission')} ${money(b.bill.commission)} · <b>${L('உங்களுக்கு','Your net')} ${money(b.onlinePayment?.driverNet != null ? Number(b.onlinePayment.driverNet).toFixed(2) : (b.bill.driverNet ?? (b.bill.total - b.bill.commission)))}</b>${b.onlinePayment?.gatewayFee != null ? ' · Razorpay ' + L('கட்டணம்','fee') + ' ' + money(b.onlinePayment.gatewayFee) : ''}${commissionViaLabel(b) ? ' · ' + commissionViaLabel(b) : ''} · ${L('முடிந்தது','Completed')}</p>
    <div class="row"><button type="button" class="ghost tripOpenBtn" data-id="${idAttr(b.id)}">👁 ${L('விவரம் பார்','View detail')}</button><button type="button" class="ghost billBtn" data-id="${idAttr(b.id)}">⬇️ ${t('bill')}</button></div></div>`).join('')}
    ${!doneF.length && !cancF.length ? `<p class="muted">${L('இந்தத் தேர்வில் பயணம் இல்லை.','No trips in this selection.')}</p>` : ''}`}
    </section>
    <section class="driver-section" data-menu-panel="notifications"${driverMenuSection==='notifications'?'':' hidden'}><button type="button" class="ghost drv-back">← ${L('பின்','Back')}</button>
    <div class="card"><h3>🔔 ${L('அறிவிப்புகள்','Notifications')}${notifUnread()>0?` <span class="notif-badge">${notifUnread()}</span>`:''}</h3>
    ${notifUnread()>0?`<button class="ghost" id="notifReadAll">✓ ${L('எல்லாம் படித்ததாக குறி','Mark all read')}</button>`:''}
    <div id="notifList">${notifListHtml()}</div></div></section>
    <section class="driver-section" data-menu-panel="settings"${driverMenuSection==='settings'?'':' hidden'}><button type="button" class="ghost drv-back">← ${L('பின்','Back')}</button>
    <div class="menu-actions">
      <button class="ghost" id="soundBtn">${alertSoundOn ? '🔔' : '🔕'} ${L('பயண ஒலி', 'Trip alert sound')}: <b>${alertSoundOn ? L('இயங்குகிறது', 'ON') : L('நிறுத்தம்', 'OFF')}</b></button>
      <button class="ghost" id="wakeBtn">☀️ ${L('திரையை இயக்கி வை', 'Keep screen on')}: <b>${wakeLock ? L('இயங்குகிறது', 'ON') : L('நிறுத்தம்', 'OFF')}</b></button>
      <button class="ghost" id="dlogout">🚪 ${t('logout')}</button>
    </div>
    </section>
  </aside></div>`;
  // Portal drawer to <body>: inside .sheet (z-index:600 stacking context) the
  // sticky YT Cabs header (z-index:900) covered the profile at the top.
  document.querySelectorAll('body > #drvDrawer').forEach(el => el.remove());
  const drvDrawerEl = $('#drvDrawer'); if (drvDrawerEl) document.body.appendChild(drvDrawerEl);
  wireNotifItems(); if (driverMenuSection === 'notifications' && !driverNotifs) loadDriverNotifs();
  // Separate view: options list OR one section (with Back), never both.
  DRIVER_FIELDS.forEach(sel => { const el = $(sel); if (!el || driverFormCache[sel] == null || driverFormCache[sel] === '') return; if (el.type === 'checkbox') el.checked = !!driverFormCache[sel]; else el.value = driverFormCache[sel]; });
  const newDrawer = document.querySelector('#drvDrawer .drawer');
  if (newDrawer && drawerScroll) newDrawer.scrollTop = drawerScroll;
  const setDrvMenu = open => { driverMenuOpen = open; const d = $('#drvDrawer'); if (d) d.classList.toggle('open', open); };
  const setWalletTab = () => { driverWalletTab = 'wallet'; setMenuSection('wallet'); };
  const setMenuSection = sec => {
    driverMenuSection = sec; if (sec === 'notifications') loadDriverNotifs();
    if (sec === 'wallet') driverWalletTab = 'wallet';
    const list = $('#drvMenuList'); if (list) list.hidden = !!sec;
    document.querySelectorAll('[data-menu-panel]').forEach(p => { p.hidden = p.dataset.menuPanel !== sec; });
    const dr = document.querySelector('#drvDrawer .drawer'); if (dr) dr.scrollTop = 0;
  };
  document.querySelectorAll('.driver-menu-item').forEach(b => b.onclick = () => setMenuSection(b.dataset.menuSection));
  document.querySelectorAll('.drv-back').forEach(b => b.onclick = () => setMenuSection(''));
  $('#drvBurger').onclick = () => { setMenuSection(''); setDrvMenu(true); };
  $('#drvDrawerClose').onclick = () => { setDrvMenu(false); setMenuSection(''); };
  $('#drvBackdrop').onclick = () => { setDrvMenu(false); setMenuSection(''); };
  if ($('#openWalletBtn')) $('#openWalletBtn').onclick = () => { setWalletTab(); setDrvMenu(true); };
  $('#dlogout').onclick = () => { driverMenuOpen = false; logoutRole('driver', renderDriver); }; // final59 shared cleanup
  if ($('#goOnline')) $('#goOnline').onclick = async e => { ensureAudio(); e.currentTarget.disabled=true; const onlineCap = ytSessionCapture('driver'); if(driverState?.me)driverState.me.online=true; syncBubbleOnline(true); drawDriver();
    try { await api('/api/driver/online',{body:{}},'driver'); }
    catch(err) { // final69 Go Online FAILED: revert optimistic online, NO GPS/heartbeat start
      if (!ytSessionStill('driver', onlineCap)) return;
      if (driverState?.me) driverState.me.online = false;
      syncBubbleOnline(false); stopWatch(); removeMarker('me'); drawDriver(); alert(err.message); return; }
    if (!ytSessionStill('driver', onlineCap)) return; // final68 logout/switch during Go Online: NO GPS/heartbeat restart, no location as next driver
    startWatch(onlineCap); refreshDriver(); };
  if ($('#goOffline')) $('#goOffline').onclick = async () => { const offlineCap = ytSessionCapture('driver'); syncBubbleOnline(false); stopWatch(); removeMarker('me'); if (driverState?.me) driverState.me.online = false; drawDriver(); try { await api('/api/driver/offline', { body: {} }, 'driver'); } catch {} if (ytSessionStill('driver', offlineCap)) refreshDriver(); };
  $('#soundBtn').onclick = () => {
    alertSoundOn = !alertSoundOn;
    try { localStorage.setItem('yt_alert_sound', alertSoundOn ? 'on' : 'off'); } catch {}
    if (alertSoundOn) beep(); // turning on also tests/unlocks audio
    drawDriver();
  };
  $('#wakeBtn').onclick = async () => {
    const wakeCap = ytSessionCapture('driver'); // final68
    if (wakeLock) { const wl = wakeLock; try { await wl.release(); } catch {} if (wakeLock === wl) wakeLock = null; if (ytSessionStill('driver', wakeCap)) drawDriver(); return; }
    try { const wl = await navigator.wakeLock.request('screen');
      if (!ytSessionStill('driver', wakeCap)) { try { await wl.release(); } catch {} return; }
      wakeLock = wl; wakeLock.addEventListener?.('release', () => { if (wakeLock === wl) wakeLock = null; }); drawDriver(); }
    catch { if (ytSessionStill('driver', wakeCap)) alert(L('இந்த வசதி இந்தக் கைபேசியில் இல்லை', 'Wake lock not supported')); }
  };
  const doAccept = () => acceptOffer(offer);
  const doReject = async () => { const rejectCap = ytSessionCapture('driver'); stopAlert(); try { await api('/api/driver/reject', { body: { bookingId: offer.id } }, 'driver'); } catch (e) { if (ytSessionStill('driver', rejectCap)) alert(e.message); } if (ytSessionStill('driver', rejectCap)) refreshDriver(); };
  if ($('#acceptBtn')) $('#acceptBtn').onclick = doAccept;
  if ($('#rejectBtn')) $('#rejectBtn').onclick = doReject;
  if ($('#acceptBtn2')) $('#acceptBtn2').onclick = doAccept;
  if ($('#rejectBtn2')) $('#rejectBtn2').onclick = doReject;
  const odoVal = () => Number(String($('#odo')?.value || '').replace(/[^0-9.]/g, ''));
  if ($('#reachedBtn')) $('#reachedBtn').onclick = async e => {
    e.currentTarget.disabled = true;
    const reachedCap = ytSessionCapture('driver'); // final68
    try { await api('/api/driver/reached', { body: { bookingId: active.id } }, 'driver'); if (!ytSessionStill('driver', reachedCap)) return; await refreshDriver(true); }
    catch (err) { if (!ytSessionStill('driver', reachedCap)) return; e.currentTarget.disabled = false; const m = $('#odoMsg'); if (m) m.textContent = err.message; alert(err.message); }
  };
  const odoMsg = t => { const m = $('#odoMsg'); if (m) m.textContent = t; };
  const parseOdo = sel => { const raw = String($(sel)?.value ?? '').trim(); if (raw === '') return { empty: true, val: 0 }; const v = Number(raw); return { empty: false, val: v, ok: Number.isFinite(v) && v > 0 && v < 10000000 }; };
  if ($('#saveStartOdoBtn')) $('#saveStartOdoBtn').onclick = async e => {
    const o = parseOdo('#odoStartOpt');
    if (o.empty || !o.ok) { odoMsg(L('⚠️ தொடக்க எண்ணைச் சரியாகப் போடுங்கள் (எ.கா. 45230). முடியாவிட்டால் தவிர்க்கும் பொத்தானை அழுத்துங்கள்.', '⚠️ Enter the start reading correctly (e.g. 45230), or tap Skip.')); $('#odoStartOpt')?.focus(); return; }
    e.currentTarget.disabled = true;
    const odoCap = ytSessionCapture('driver'); // final68
    try { await api('/api/driver/start-odo', { body: { bookingId: active.id, odoStart: o.val } }, 'driver'); if (!ytSessionStill('driver', odoCap)) return; delete driverFormCache['#odoStartOpt']; odoMsg('✅ ' + L('தொடக்க எண் சேமிக்கப்பட்டது', 'Start reading saved') + ': ' + o.val + ' km'); await refreshDriver(true); }
    catch (err) { if (!ytSessionStill('driver', odoCap)) return; e.currentTarget.disabled = false; odoMsg(err.message); }
  };
  if ($('#skipStartOdoBtn')) $('#skipStartOdoBtn').onclick = () => { const el = $('#odoStartOpt'); if (el) el.value = ''; delete driverFormCache['#odoStartOpt']; odoMsg(L('சரி, தூரமானி இல்லாமல் தொடங்கலாம். குறியீட்டைப் போடுங்கள்.', 'OK, start without odometer. Enter the code.')); $('#startPin')?.focus(); };
  if ($('#startBtn')) $('#startBtn').onclick = async e => {
    const pin = String($('#startPin')?.value || '').trim();
    if (!/^\d{4}$/.test(pin)) { odoMsg(L('வாடிக்கையாளரிடம் 4 இலக்கத் தொடக்கக் குறியீட்டைக் கேட்டுப் போடுங்கள்', "Ask the customer for the 4-digit start code and enter it")); $('#startPin')?.focus(); return; }
    const o = parseOdo('#odoStartOpt');
    if (!o.empty && !o.ok) { odoMsg(L('⚠️ தொடக்க எண் தவறு. சரி பண்ணுங்கள் அல்லது தவிர்க்கும் பொத்தானை அழுத்தி எண்ணை நீக்குங்கள்.', '⚠️ Start reading is wrong. Fix it or tap Skip to clear it.')); $('#odoStartOpt')?.focus(); return; }
    e.currentTarget.disabled = true;
    const startCap = ytSessionCapture('driver'); // final68
    try { await api('/api/driver/start', { body: { bookingId: active.id, pin, ...(o.ok ? { odoStart: o.val } : {}) } }, 'driver'); if (!ytSessionStill('driver', startCap)) return; driverFormCache = {}; await refreshDriver(true); }
    catch (err) { if (!ytSessionStill('driver', startCap)) return; e.currentTarget.disabled = false; odoMsg(err.message); alert(err.message); }
  };
  const odoPreview = () => { const a = parseOdo('#odoStartOpt'), b = parseOdo('#odoEndOpt'), el = $('#odoKmPreview'); if (!el) return;
    el.textContent = (a.ok && b.ok && b.val > a.val) ? '🚗 ' + L('தூரமானி தூரம்', 'Odometer distance') + ': ' + (b.val - a.val).toFixed(1) + ' km' : ''; };
  ['#odoStartOpt', '#odoEndOpt'].forEach(sel => { const el = $(sel); if (el) el.addEventListener('input', odoPreview); }); odoPreview();
  const doEnd = async (skipOdo, btn) => {
    if (endTripInFlight) return; // final69 double-tap End/Skip: one submit only
    let body = { bookingId: active.id, waitingHrs: $('#waitH')?.value || '0', toll: $('#toll')?.value || '0', parking: $('#park')?.value || '0', ...tollParkFlagsRead('tp') };
    if (!skipOdo) {
      const a = parseOdo('#odoStartOpt'), b = parseOdo('#odoEndOpt');
      if (a.empty && b.empty) { /* GPS alone */ }
      else if (a.empty || b.empty) { odoMsg(L('⚠️ தொடக்கம், முடிவு இரண்டு எண்ணும் போடுங்கள். முடியாவிட்டால் கீழே தவிர்க்கும் பொத்தானை அழுத்துங்கள்.', '⚠️ Enter both start and end readings, or tap Skip below.')); (a.empty ? $('#odoStartOpt') : $('#odoEndOpt'))?.focus(); return; }
      else if (!a.ok || !b.ok) { odoMsg(L('⚠️ தூரமானி எண் தவறு. சரி பண்ணுங்கள் அல்லது தவிர்க்கும் பொத்தானை அழுத்துங்கள்.', '⚠️ Odometer reading is wrong. Fix it or tap Skip.')); return; }
      else if (b.val <= a.val) { odoMsg(L('⚠️ முடிவு எண் தொடக்க எண்ணை விட அதிகமாக இருக்க வேண்டும்', '⚠️ End reading must be more than start reading') + ' (' + a.val + '). ' + L('சரி பண்ணுங்கள் அல்லது தவிர்க்கும் பொத்தானை அழுத்துங்கள்.', 'Fix it or tap Skip.')); $('#odoEndOpt')?.focus(); return; }
      else body = { ...body, odoStart: a.val, odoEnd: b.val };
    }
    endTripInFlight = true; // final69 guard set only after validation passed
    const endBtns = [$('#endBtn'), $('#skipEndOdoBtn')].filter(Boolean);
    endBtns.forEach(b => { b.disabled = true; }); if (btn) btn.disabled = true;
    const endCap = ytSessionCapture('driver'); // final68 End Trip modal of A never shows under B
    try { const r = await api('/api/driver/end', { body }, 'driver');
      if (!ytSessionStill('driver', endCap)) return;
      driverFormCache = {}; await refreshDriver(true);
      if (!ytSessionStill('driver', endCap)) return;
      const done = r.booking; showModal(`<h3>✅ ${L('பயணம் முடிந்தது', 'Trip completed')}</h3><p class="bill-total">${money(done.bill.total)}</p><p>${esc(done.pickup)} → ${esc(done.drop)} · ${num(done.bill.km)} km${done.startOdo != null && done.endOdo != null ? '<br>🚗 ' + L('தூரமானி', 'Odometer') + ' ' + num(done.startOdo) + ' → ' + num(done.endOdo) + ' = ' + Number(done.bill.odoKm || (done.endOdo - done.startOdo)).toFixed(1) + ' km' : ''}</p>`); }
    catch (err) { if (!ytSessionStill('driver', endCap)) return; odoMsg(err.message); alert(err.message); }
    finally { endTripInFlight = false; endBtns.forEach(b => { if (b.isConnected) b.disabled = false; }); }
  };
  if ($('#endBtn')) $('#endBtn').onclick = e => doEnd(false, e.currentTarget);
  if ($('#skipEndOdoBtn')) $('#skipEndOdoBtn').onclick = e => doEnd(true, e.currentTarget);
  if ($('#dSos')) $('#dSos').onclick = () => sosTap(active, 'driver'); // final31 immediate, no password
  wireWallet(s);
  wireHistFilter('hist-date-input', v => { histFilterDate = v; }, drawDriver);
  if ($('#profileSaveBtn')) $('#profileSaveBtn').onclick = async e => {
    const msg = $('#profileMsg');
    if ($('#pPass').value && newPasswordBad($('#pPass').value)) { if (msg) msg.textContent = newPasswordMsg(); alert(newPasswordMsg()); return; } // final57
    e.currentTarget.disabled = true;
    const profileCap = ytSessionCapture('driver'); // final68 A's docs/profile never submit or alert under B
    try {
      const docs = {};
      for (const k of ['licence','rc','permit','insurance','pollution']) { docs[k] = { img: await fileToDataUrl($('#pdoc_' + k)), expiry: $('#pexp_' + k).value }; if (!ytSessionStill('driver', profileCap)) return; }
      const photo = await fileToDataUrl($('#pphoto')); if (!ytSessionStill('driver', profileCap)) return;
      const vehiclePhoto = await fileToDataUrl($('#pvehPhoto')); if (!ytSessionStill('driver', profileCap)) return;
      const r = await api('/api/driver/profile-update', { body: { name: $('#pName').value.trim(), phone: $('#pPhone').value.trim(), password: $('#pPass').value, currentPassword: $('#pCurPass')?.value || '', photo, vehiclePhoto, vehicleNo: $('#pVeh').value.trim(), carModel: $('#pModel').value.trim(), carType: $('#pType').value, docs } }, 'driver');
      if (!ytSessionStill('driver', profileCap)) return;
      PROFILE_FIELDS.forEach(sel => delete driverFormCache[sel]);
      alert(r.reverified ? L('✅ சுயவிவரம் சேமிக்கப்பட்டது. ஆவணங்கள் மீண்டும் சரிபார்க்கப்பட்டது.', '✅ Profile saved. Documents re-checked.') : L('✅ சுயவிவரம் சேமிக்கப்பட்டது.', '✅ Profile saved.'));
      if (ytSessionStill('driver', profileCap)) await refreshDriver();
    } catch (err) { if (!ytSessionStill('driver', profileCap)) return; e.currentTarget.disabled = false; if (msg) msg.textContent = err.message; alert(err.message); }
  };
  if ($('#payoutSaveBtn')) $('#payoutSaveBtn').onclick = async e => {
    const msg = $('#payoutMsg');
    if ($('#payAcct').value.trim() !== $('#payAcct2').value.trim()) { if (msg) msg.textContent = L('இரண்டு கணக்கு எண்ணும் ஒன்றாக இல்லை — சரிபாருங்கள்.', 'Account numbers do not match — please check.'); return; }
    e.currentTarget.disabled = true;
    const payoutCap = ytSessionCapture('driver'); // final68 payout alert/last4 of A never shows under B
    try {
      const r = await api('/api/driver/payout-account', { body: { beneficiaryName: $('#payName').value.trim(), accountNumber: $('#payAcct').value.trim(), ifsc: $('#payIfsc').value.trim(), email: $('#payEmail').value.trim(), tncAccepted: $('#payTnc').checked, currentPassword: $('#payCurPass')?.value || '' } }, 'driver');
      if (!ytSessionStill('driver', payoutCap)) return;
      if ($('#payAcct')) $('#payAcct').value = ''; if ($('#payAcct2')) $('#payAcct2').value = '';
      alert(L('✅ வங்கிக் கணக்கு இணைக்கப்பட்டது', '✅ Bank account linked') + ' ****' + (r.payout?.bankLast4 || ''));
      if (ytSessionStill('driver', payoutCap)) await refreshDriver();
    } catch (err) { if (!ytSessionStill('driver', payoutCap)) return; e.currentTarget.disabled = false; if (msg) msg.textContent = err.message; alert(err.message); }
  };
  document.querySelectorAll('.billBtn').forEach(btn => btn.onclick = e => { e.stopPropagation(); downloadBill(s.done.find(x => String(x.id) === String(btn.dataset.id)), 'driver'); });
  document.querySelectorAll('.tripPeriodBtn').forEach(btn => btn.onclick = () => { tripPeriod = btn.dataset.period; tripDetailId = ''; drawDriver(); });
  const tsEl = $('#tripSearch');
  if (tsEl) tsEl.oninput = () => { tripSearch = tsEl.value; const pos = tsEl.selectionStart; drawDriver(); const n = $('#tripSearch'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch {} } };
  const tstEl = $('#tripStatus');
  if (tstEl) tstEl.onchange = () => { tripStatus = tstEl.value; drawDriver(); };
  document.querySelectorAll('.trip-card,.tripOpenBtn').forEach(el => el.onclick = () => { tripDetailId = el.dataset.tripId || el.dataset.id; drawDriver(); });
  if ($('#tripDetailBack')) $('#tripDetailBack').onclick = () => { tripDetailId = ''; drawDriver(); };
  if ($('#tripMapBtn')) $('#tripMapBtn').onclick = () => {
    const b = [...(s.done || []), ...(s.cancelled || [])].find(x => String(x.id) === String(tripDetailId));
    if (!b) return;
    driverMenuOpen = false; const dr = $('#drvDrawer'); if (dr) dr.classList.remove('open');
    if (b.pickupLat != null) setMarker('pickup', { lat: b.pickupLat, lng: b.pickupLng }, '🟢 ' + L('ஏறும் இடம்','Pickup point') + ': ' + b.pickup);
    if (b.dropLat != null) setMarker('drop', { lat: b.dropLat, lng: b.dropLng }, '🔴 ' + L('இறங்கும் இடம்','Drop / end point') + ': ' + b.drop);
    mapUserInteracted = false; hideMapRecenterBtn(); refreshMapSize(true, true); // final68 explicit trip-map tap recenters
    const m = $('#map'); if (m) m.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const stmtRows = () => doneF.map(b => [fmtDate(b.completedAt || b.createdAt), b.code || ('YT' + b.id), b.pickup, b.drop, b.bill.km, b.bill.gpsKm || '', b.bill.distanceFare, b.bill.waitingCharge, b.bill.emptyKm ?? '', b.bill.emptyCharge || 0, b.bill.toll, b.bill.parking, b.bill.total, b.bill.commission, b.onlinePayment?.gatewayFee != null ? Number(b.onlinePayment.gatewayFee).toFixed(2) : '', driverNetOf(b).toFixed(2), b.rating || '']);
  if ($('#stmtCsvBtn')) $('#stmtCsvBtn').onclick = () => {
    const head = ['Date IST','Booking','Pickup','Drop','Km','GPS Km','Fare','Waiting','Empty Km','Empty Travel','Toll','Parking','Total','Commission','Gateway Fee','Driver Net','Rating'];
    // final57 CSV formula injection: text cells starting = + - @ | (after
    // spaces/tabs) get a leading apostrophe so Sheets/Excel never run
    // them as formulas; numeric cells stay numeric.
    const csvCell = v => { let t = String(v ?? ''); if (typeof v === 'string' && /^[ \t\r\n\u00a0]*[=+\-@|]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; }; // final59 leading-newline formula too
    const csv = [head, ...stmtRows()].map(r => r.map(csvCell).join(',')).join('\n');
    const csvName = 'yt-cabs-statement-' + tripPeriod + '.csv';
    const b64 = btoa(unescape(encodeURIComponent('\ufeff' + csv)));
    if (!ytSaveFile(csvName, 'text/csv', b64)) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
      a.download = csvName; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
  };
  if ($('#stmtPrintBtn')) $('#stmtPrintBtn').onclick = () => {
    const stmtHtml = ('<html><head><title>YT Cabs Statement</title><style>body{font-family:sans-serif}table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:6px;font-size:12px}th{background:#111;color:#f5c518}</style></head><body>'
      + '<h2>YT Cabs — ' + L('பயண அறிக்கை','Trip Statement') + ' (' + esc(tripPeriod) + ')</h2>'
      + '<p>' + esc(s.me.name) + ' · ' + esc(s.me.vehicleNo || '') + '</p>'
      + '<table><tr><th>Date IST</th><th>Booking</th><th>Pickup</th><th>Drop</th><th>Km</th><th>Total</th><th>Commission</th><th>Net</th></tr>'
      + doneF.map(b => '<tr><td>' + esc(fmtDate(b.completedAt || b.createdAt)) + '</td><td>' + esc(b.code || '') + '</td><td>' + esc(b.pickup) + '</td><td>' + esc(b.drop) + '</td><td>' + num(b.bill.km) + '</td><td>' + money(b.bill.total) + '</td><td>' + money(b.bill.commission) + '</td><td>' + money(driverNetOf(b)) + '</td></tr>').join('')
      + '</table><p><b>Total ' + money(earnedTotal) + ' · Commission ' + money(commissionTotal) + ' · Net ' + money(netTotal) + '</b></p></body></html>');
    const pn = ytNative();
    if (pn && pn.printHtml) { try { pn.printHtml(stmtHtml); return; } catch {} }
    const w = window.open('', '_blank');
    if (!w) return alert(L('அச்சு சாளரம் திறக்க முடியவில்லை — popup அனுமதி கொடுங்கள்', 'Could not open print window — allow popups'));
    w.document.write(stmtHtml); w.document.close(); w.focus(); w.print();
  };
  // Driver live map: own GPS + customer pickup + drop, fitted together
  if (s.me.lat != null) setMarker('me', { lat: s.me.lat, lng: s.me.lng }, '🧑‍✈️ ' + L('நீங்கள்', 'You') + ' · ' + carTypeLabel(s.me.carType || 'Sedan'), { car: s.me.carType || 'Sedan' });
  const focus = active || offer;
  if (focus && focus.pickupLat != null) setMarker('pickup', { lat: focus.pickupLat, lng: focus.pickupLng }, '🟢 ' + L('ஏறும் இடம்', 'Pickup point') + ': ' + focus.pickup);
  if (focus && focus.dropLat != null) setMarker('drop', { lat: focus.dropLat, lng: focus.dropLng }, '🔴 ' + L('இறங்கும் இடம்', 'Drop / end point') + ': ' + focus.drop);
  if (!focus) { removeMarker('pickup'); removeMarker('drop'); }
  if (focus) refreshMapSize(true);
  const etaEl = $('#drvEta');
  if (etaEl && active && s.me.lat != null && active.pickupLat != null) {
    const rad = x => x * Math.PI / 180;
    const h = Math.sin(rad(active.pickupLat - s.me.lat) / 2) ** 2 + Math.cos(rad(s.me.lat)) * Math.cos(rad(active.pickupLat)) * Math.sin(rad(active.pickupLng - s.me.lng) / 2) ** 2;
    const km = 2 * 6371 * Math.asin(Math.sqrt(h));
    etaEl.textContent = `📍 ${L('ஏறும் இடம்', 'Pickup')} ${km.toFixed(1)} km · ${L('வரும் நேரம் சுமார்', 'ETA ~')}${Math.max(1, Math.round(km / 30 * 60))} ${L('நிமிடம்', 'min')}`;
  } else if (etaEl) etaEl.textContent = L('இயக்கு பொத்தானை அழுத்தினால் உங்கள் இருப்பிடமும் ஏறும் இடமும் வரைபடத்தில் தெரியும்', 'Tap ONLINE to see your location and the pickup on the map');
  updateNav(active, s.me); // final37 turn-by-turn to pickup/drop
  const scrollMap = () => { const m = $('#map'); mapUserInteracted = false; hideMapRecenterBtn(); if (m) { m.scrollIntoView({ behavior: 'smooth', block: 'center' }); refreshMapSize(true, true); } }; // final68 explicit map tap recenters
  if ($('#drvMapBtn')) $('#drvMapBtn').onclick = scrollMap;
  if ($('#offerMapBtn')) $('#offerMapBtn').onclick = scrollMap;
}

function walletHistoryHtml(history) {
  return (history || []).map(h => {
    const sign = h.amount >= 0 ? '+' : '−';
    const amt = Math.abs(h.amount);
    let detail = '';
    if (h.type === 'commission') {
      detail = `<br><span class="muted">${esc(h.pickup || '')} → ${esc(h.drop || '')}${h.km != null ? ' · ' + num(h.km) + ' km' : ''}</span>` +
        `<br>${L('பயணக் கட்டணம்', 'Trip fare')} ${h.fare != null ? money(h.fare) : '—'} · ${L('தரகு கணக்கு', 'commission on')} ${h.commissionBase != null ? money(h.commissionBase) : '—'} × ${h.commissionPct != null ? num(h.commissionPct) : '—'}% = <b>${money(h.commission ?? amt)} ${L('குறைக்கப்பட்டது', 'deducted')}</b>`;
    } else if (h.type === 'commission_refund') {
      detail = `<br><span class="muted">${esc(h.pickup || '')} → ${esc(h.drop || '')}${h.km != null ? ' · ' + num(h.km) + ' km' : ''}</span>` +
        `<br>${h.commissionVia === 'online-split' ? L('பணப்பைத் தரகு (ஆன்லைன் பிரிவில் எடுக்கப்பட்டது)', 'Wallet commission (taken in online split)') : L('தரகு', 'Commission')} <b>${money(h.commission ?? amt)} ${L('பணப்பைக்குத் திரும்ப வந்தது', 'refunded to wallet')}</b>`;
    } else if (h.type === 'recharge') {
      detail = h.txnId ? `<br><span class="muted">${L('பரிவர்த்தனை எண்', 'txn')} ${esc(h.txnId)}</span>` : '';
    }
    return `<div class="txn"><span class="txn-amt ${h.amount >= 0 ? 'plus' : 'minus'}">${sign}${money(amt)}</span> · ${walletNote(h.note) || esc(h.type ?? '')}${detail}<br>${histDate('தேதி', 'Date', h.at)}<br><span class="muted">${L('இருப்பு', 'balance after')} ${money(h.balanceAfter)}</span></div>`;
  }).join('');
}
let rechargeInFlight = false; // one Razorpay recharge at a time, survives re-render
// final70 recharge confirming is ACCOUNT-BOUND, one entry per driver
// account on a shared phone: driver B neither sees nor is blocked by
// driver A's confirming recharge, B's reconcile/recharge can never
// clear or overwrite A's entry, and A's entry survives for A's return.
// Legacy single-object entries (no owner) are preserved unbound and
// adopted only when the recharge record appears in the current
// driver's own wallet state.
let rechargeConfirmingList = []; // [{amt, key, rechargeId, at, owner}]
const rechOwnerNow = () => { try { return ytBoundCacheOwner('driver'); } catch { return ''; } };
const rechOwnerMine = owner => !!owner && !String(owner).startsWith('guest') && owner === rechOwnerNow();
function rechargeConfirmingPersist() {
  try {
    if (rechargeConfirmingList.length) store.set('yt_rech_confirming', JSON.stringify(rechargeConfirmingList));
    else store.del('yt_rech_confirming');
  } catch {}
}
try { const rc = JSON.parse(store.get('yt_rech_confirming') || 'null');
  const entries = Array.isArray(rc) ? rc : (rc && rc.key ? [{ ...rc, owner: rc.owner || '' }] : []);
  rechargeConfirmingList = entries.filter(e => e && e.key
    && !(e.at && Date.now() - Number(e.at) > 72 * 3600 * 1000)); // stale dropped on load
  if (entries.length !== rechargeConfirmingList.length) rechargeConfirmingPersist();
} catch {}
const rechargeConfirmingMineInfo = () => rechargeConfirmingList.find(e => rechOwnerMine(e.owner)) || null;
const rechargeConfirmingMine = () => !!rechargeConfirmingMineInfo();
function rechargeConfirmingSet(info) {
  if (!info) return;
  const owner = info.owner || rechOwnerNow();
  rechargeConfirmingList = rechargeConfirmingList.filter(e => (e.owner || '') !== owner);
  rechargeConfirmingList.push({ ...info, owner });
  rechargeConfirmingPersist();
}
function rechargeConfirmingClear(owner) {
  const target = owner == null ? rechOwnerNow() : owner;
  rechargeConfirmingList = rechargeConfirmingList.filter(e => (e.owner || '') !== target);
  rechargeConfirmingPersist();
}
function rechargeIdemClear(owner) { // owner-scoped: never drop another driver's key
  try {
    const cur = JSON.parse(sessionStorage.getItem('yt_rech_idem') || 'null');
    if (!cur || typeof cur !== 'object') return;
    if (cur.key && !cur.owner) return; // legacy unbound key preserved
    delete cur[owner == null ? rechOwnerNow() : owner];
    if (Object.keys(cur).length) sessionStorage.setItem('yt_rech_idem', JSON.stringify(cur));
    else sessionStorage.removeItem('yt_rech_idem');
  } catch {}
}
// Unblock ONLY on server confirmation (recharge record paid/credited,
// or terminal failed/cancelled/refunded/expired/stale in driver state),
// or when the confirming mark itself is stale (>72h, checked on
// reconcile — never a short timer that could allow a second payment).
const RECH_TERMINAL = ['failed', 'rejected', 'cancelled', 'canceled', 'refunded', 'expired', 'stale', 'void', 'voided', 'abandoned', 'timeout'];
function rechargeConfirmingReconcile(state) {
  if (!state || !rechargeConfirmingList.length) return;
  const recs = ((state.wallet && state.wallet.recharges) || []).filter(r => !r.type || r.type === 'recharge');
  const hist = (state.wallet && state.wallet.history) || [];
  let info = rechargeConfirmingMineInfo();
  if (!info) {
    // final70 legacy adoption: only when this driver's OWN wallet holds
    // the recharge record; otherwise the entry stays preserved/unbound.
    const legacy = rechargeConfirmingList.find(e => !e.owner);
    if (legacy) {
      const own = recs.some(r => (legacy.rechargeId != null && String(r.id) === String(legacy.rechargeId))
        || (legacy.key && (r.idempotencyKey === legacy.key || r.idemKey === legacy.key)));
      if (own && rechOwnerNow() && !rechOwnerNow().startsWith('guest')) {
        legacy.owner = rechOwnerNow(); rechargeConfirmingPersist(); info = legacy;
      } else if (legacy.at && Date.now() - Number(legacy.at) > PAY_CONFIRMING_STALE_MS) {
        rechargeConfirmingClear('');
      }
    }
    if (!info) return; // another account's confirming: untouched
  }
  const rec = recs.find(r => (info.rechargeId != null && String(r.id) === String(info.rechargeId))
    || (info.key && (r.idempotencyKey === info.key || r.idemKey === info.key)));
  const st = String(rec?.status || '').toLowerCase();
  const done = credited => {
    rechargeConfirmingClear(info.owner); rechargeIdemClear(info.owner);
    const b = $('#rzpBtn'); if (b) b.disabled = false;
    if (credited) { const m = $('#rechMsg'); if (m) m.textContent = L('✅ பணப்பையில் சேர்ந்தது.', '✅ Credited to wallet.'); }
  };
  if (['paid', 'approved', 'credited', 'success', 'completed'].includes(st) || rec?.credited === true || rec?.paid === true) done(true);
  else if (RECH_TERMINAL.includes(st)) done(false);
  else if (info.rechargeId != null && hist.some(h => h.type === 'recharge' && String(h.rechargeId ?? '') === String(info.rechargeId))) done(true);
  else if (info.at && Date.now() - Number(info.at) > PAY_CONFIRMING_STALE_MS) done(false); // stale mark
}
function rechargeIdemKey(amt, owner) { // final59/70 stable key per account+amount (session)
  const who = owner || rechOwnerNow();
  try {
    let cur = JSON.parse(sessionStorage.getItem('yt_rech_idem') || 'null');
    if (!cur || typeof cur !== 'object' || cur.key) {
      // legacy single key: preserve it unbound under '' — never reuse it
      // for whoever is logged in now (it may be another driver's order)
      cur = (cur && cur.key) ? { '': cur } : {};
    }
    if (cur[who] && cur[who].amt === amt && cur[who].key) return cur[who].key;
    const key = 'yt-rech-' + amt + '-' + (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2, 12));
    cur[who] = { amt, key, at: Date.now() };
    sessionStorage.setItem('yt_rech_idem', JSON.stringify(cur));
    return key;
  } catch { return 'yt-rech-' + amt + '-' + Date.now(); }
}
function walletHtml(s, only) {
  const w = s.wallet || { balance: s.me.walletBalance || 0, history: [], recharges: [] };
  const histF = (w.history || []).filter(h => onHistDay(histFilterDate, h.at));
  const rechF = (w.recharges || []).filter(r => (!r.type || r.type === 'recharge') && onHistDay(histFilterDate, r.createdAt)); // recharge entries only, never commission/adjust rows
  const commDay = Math.max(0, histF.filter(h => h.type === 'commission').reduce((a, h) => a + Math.abs(num(h.amount)), 0) - histF.filter(h => h.type === 'commission_refund' && h.commissionVia !== 'online-split').reduce((a, h) => a + Math.abs(num(h.amount)), 0)); // final59 match Admin: online-split commission still earned
  const credDay = histF.filter(h => num(h.amount) > 0).reduce((a, h) => a + num(h.amount), 0);
  const sec = (tab, inner) => only && only !== tab ? '' : `<section class="card wallet-section" data-wallet-section="${tab}">${inner}</section>`;
  const low = w.balance != null && w.balance <= 0; const balKnown = w.balance != null;
  const draft = window.__rechAmtDraft || '';
  const chips = [200, 500, 1000, 2000].map(a => `<button type="button" class="rechQuick${String(draft) === String(a) ? ' on' : ''}" data-amt="${a}" aria-pressed="${String(draft) === String(a)}">${money(a)}</button>`).join('');
  return sec('wallet', `<div class="wallet-hero${low ? ' low' : ''}">
    <div class="wallet-hero-top"><h3>${L('தரகுப் பணப்பை', 'Commission Wallet')}</h3><span class="wallet-status">${!balKnown ? L('புதுப்பிக்கிறது…', 'Updating…') : low ? L('இருப்பு இல்லை', 'No balance') : L('பயணம் வரும்', 'Orders on')}</span></div>
    <p class="wallet-balance">${balKnown ? money(w.balance) : '₹—'}</p>
    <p class="wallet-hero-note">${low ? L('பணப்பையை நிரப்பினால்தான் புதிய பயணம் வரும். கீழே தொகையைத் தேர்ந்து நிரப்புங்கள்.', 'Recharge below to start getting new orders.') : L('பயணம் முடிந்ததும் தரகு பணப்பையிலிருந்து குறையும்; வாடிக்கையாளர் ஆன்லைனில் செலுத்தினால் அந்தத் தரகு பணப்பைக்கே திரும்ப வரும்.', 'Commission is deducted from wallet at trip end; if the customer pays online, that commission is refunded to your wallet.')}</p>
  </div>`)
  + sec('recharge', `<h3>${L('பணப்பையை நிரப்பு', 'Recharge wallet')}</h3>
  <div class="rech-step"><span class="rech-step-no">1</span><div class="rech-step-body">
    <label for="rechAmt">${L('நிரப்பும் தொகை', 'Recharge amount')} <span class="muted">(${L('எவ்வளவு வேண்டுமானாலும்', 'any amount')})</span></label>
    <div class="rech-chips">${chips}</div>
    <div class="rech-amt-wrap"><span>₹</span><input id="rechAmt" type="number" inputmode="numeric" min="1" step="1" placeholder="500" value="${esc(draft)}"></div>
  </div></div>
  <div class="rech-step"><span class="rech-step-no">2</span><div class="rech-step-body">
    <p class="rech-step-title">${L('செலுத்துங்கள்', 'Pay')}</p>
    ${rechargeConfirmingMine() ? `<p class="rech-msg" role="status">⏳ ${L('கட்டணம் உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள். இருப்பு தானாக ஏறும்.', 'Payment is confirming — do not pay again. Balance will update automatically.')}</p>` : ''}
    ${s.razorpayEnabled ? `<button type="button" class="big rech-primary" id="rzpBtn"${(rechargeInFlight || rechargeConfirmingMine()) ? ' disabled' : ''}>${L('ஆன்லைனில் செலுத்தி உடனே நிரப்பு', 'Pay online & credit instantly')}</button>
    <p class="muted rech-note">${L('UPI / அட்டை · செலுத்தியதும் தானாகச் சேரும்.', 'UPI / card · credits automatically.')}</p>`
    : `<p class="muted rech-note">${L('ஆன்லைன் கட்டணம் இப்போது கிடைக்கவில்லை. சிறிது நேரம் கழித்து முயலுங்கள்.', 'Online payment is not available right now. Please try again shortly.')}</p>`}
    <p class="rech-msg" id="rechMsg" role="status" aria-live="polite"></p>
  </div></div>
  ${rechF.length ? `<h4>${L('நிரப்பல் நிலை', 'Recharge status')}</h4>` + rechF.map(r => `<div class="rech-status-row"><b>${money(r.amount)}</b><span class="pill">${esc(stateLabel(r.status))}</span><span class="muted">${histDate('தேதி', 'Date', r.createdAt)}</span></div>`).join('') : ''}`)
  + sec('history', `<h3>${L('பணப்பை வரலாறு', 'Wallet Transaction History')}</h3>
  ${histFilterHtml(histFilterDate, 'hist-date-input')}
  ${histFilterDate ? `<p><b>${L('அன்றைய மொத்தம்', "That day's total")}:</b> ${L('தரகு குறைந்தது', 'commission deducted')} <b>${money(commDay)}</b> · ${L('சேர்ந்தது', 'credited')} <b>${money(credDay)}</b> · ${histF.length} ${L('பதிவுகள்', 'entries')}</p>` : ''}
  ${histF.length ? walletHistoryHtml(histF) : `<p class="muted">${histFilterDate ? L('அந்தத் தேதியில் பணப்பைப் பதிவு இல்லை.', 'No wallet entries on that date.') : L('இன்னும் பணப்பை வரலாறு இல்லை.', 'No wallet transactions yet.')}</p>`}`);
}
function wireWallet(s) {
  const msg = t => { const m = $('#rechMsg'); if (m) m.textContent = t || ''; };
  const amt = () => Math.round(Number($('#rechAmt')?.value) || 0);
  const syncChips = () => document.querySelectorAll('.rechQuick').forEach(b => { const on = String(amt()) === b.dataset.amt; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  syncChips();
  document.querySelectorAll('.rechQuick').forEach(b => b.onclick = () => { $('#rechAmt').value = b.dataset.amt; window.__rechAmtDraft = b.dataset.amt; msg(''); syncChips(); });
  if ($('#rechAmt')) $('#rechAmt').oninput = () => { window.__rechAmtDraft = $('#rechAmt').value; msg(''); syncChips(); };
  const needAmt = () => { if (amt() > 0) return true; msg(L('முதலில் நிரப்பும் தொகையைப் போடுங்கள்.', 'Enter the recharge amount first.')); $('#rechAmt')?.focus(); return false; };
  if ($('#rzpBtn')) $('#rzpBtn').onclick = async ev => {
    if (window.__ytSwReloading) return; // final70 SW reload imminent: never start checkout into it
    if (rechargeConfirmingMine()) { msg(L('⏳ கட்டணம் உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள்.', '⏳ Payment is confirming — do not pay again.')); return; }
    if (rechargeInFlight) return; // double-tap / re-rendered button
    if (!needAmt()) return;
    rechargeInFlight = true; ytBusyInc();
    const rechCap = ytSessionCapture('driver');
    const rechOwner = rechOwnerNow(); // final70 captured at start
    const rechAmt = amt(); // captured: later edits/re-renders cannot change it
    const btn = ev.currentTarget; btn.disabled = true; msg(L('கட்டணப் பக்கம் திறக்கிறது…', 'Opening payment…'));
    let released = false;
    const releaseRecharge = () => { if (released) return; released = true; rechargeInFlight = false; ytBusyDec(); const b2 = $('#rzpBtn'); if (b2) b2.disabled = false; };
    try {
      const idempotencyKey = rechargeIdemKey(rechAmt, rechOwner);
      const o = await api('/api/driver/razorpay-order', { body: { amount: rechAmt, idempotencyKey } }, 'driver');
      if (!ytSessionStill('driver', rechCap)) { releaseRecharge(); return; }
      if (!window.Razorpay) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://checkout.razorpay.com/v1/checkout.js'; sc.crossOrigin = 'anonymous'; sc.referrerPolicy = 'strict-origin-when-cross-origin'; sc.onload = res; sc.onerror = rej; /* Razorpay serves a rolling checkout.js: SRI would break payments, CSP pins the origin */ document.head.appendChild(sc); });
      if (!ytSessionStill('driver', rechCap)) { releaseRecharge(); return; } // final68
      const rz = new window.Razorpay({
        key: o.keyId, amount: o.amountPaise || o.amount, currency: o.currency || 'INR', name: 'YT Cabs', description: o.description, order_id: o.orderId,
        prefill: { contact: s.me?.phone || '' }, theme: { color: '#111111' },
        method: { upi: true, card: true, netbanking: true, wallet: true },
        config: { display: { blocks: { banks: { name: 'Pay using UPI / Card / Netbanking / Wallet', instruments: [{ method: 'upi' }, { method: 'card' }, { method: 'netbanking' }, { method: 'wallet' }] } }, sequence: ['block.banks'], preferences: { show_default_blocks: false } } },
        handler: async resp => {
          try {
            const v = await api('/api/driver/razorpay-verify', { body: { ...resp, rechargeId: o.rechargeId, idempotencyKey } }, 'driver');
            if (!verifyPaidOk(v)) throw new Error('confirming'); // credited:false -> confirming, not credited
            window.__rechAmtDraft = ''; rechargeConfirmingClear(rechOwner); rechargeIdemClear(rechOwner); // releaseRecharge() below decs busy
            releaseRecharge();
            if (!ytSessionStill('driver', rechCap)) return;
            alert(L('✅ ₹' + rechAmt + ' பணப்பையில் சேர்ந்தது! இருப்பு ₹' + v.balance, '✅ ₹' + rechAmt + ' credited! Balance ₹' + v.balance));
            refreshDriver();
          } catch (e) { // confirming: persist + keep key, block second payment until SERVER confirms
            rechargeConfirmingSet({ amt: rechAmt, key: idempotencyKey, rechargeId: o.rechargeId ?? null, at: Date.now(), owner: rechOwner });
            ytBusyDec(); // confirming persisted; released=true below stops a second dec
            if (ytSessionStill('driver', rechCap)) { msg(L('⏳ கட்டணம் முடிந்தது; உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள்.', '⏳ Payment done; confirming — do not pay again.'));
            alert(L('⏳ கட்டணம் முடிந்தது; உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள். இருப்பு தானாக ஏறும்.', '⏳ Payment done; confirming — do not pay again. Balance will update automatically.')); }
            rechargeInFlight = false; released = true;
            const b3 = $('#rzpBtn'); if (b3) b3.disabled = true;
            if (ytSessionStill('driver', rechCap)) refreshDriver(); // server state only reconciles confirming
          }
        },
        modal: { ondismiss: () => { releaseRecharge(); if (ytSessionStill('driver', rechCap)) { msg(''); refreshDriver(); } } },
      });
      rz.on('payment.failed', () => { releaseRecharge(); if (ytSessionStill('driver', rechCap)) msg(L('கட்டணம் தோல்வி — மீண்டும் முயலுங்கள்.', 'Payment failed — please retry.')); });
      rz.open();
    } catch (e) { releaseRecharge(); if (ytSessionStill('driver', rechCap)) msg(e.message); }
  };
}
let gpsLastSentAt = 0, gpsLastSentPos = null, gpsHeartbeat = null, gpsErrorShown = false;
// final69 real fix time (position timestamp), not send time: heartbeat
// must never resend a stale fix as fresh when watchPosition stops.
let gpsLastFixAt = 0, gpsStale = false, gpsFreshReqAt = 0;
const GPS_FIX_FRESH_MS = 30000; // send only fixes younger than 30s
let gpsRetryTimer = null, gpsRetryCount = 0; // final35 permission-race retry
let driverOnlineIntent = false, driverOnlineSince = 0; // final23: GPS sends only while driver intends online
async function sendDriverGps(pos, force, capIn) {
  if (!driverOnlineIntent || !hasSession('driver')) return;
  // final69 stale fix never sent as fresh (heartbeat or queued callback)
  if (pos && pos.at && Date.now() - pos.at >= GPS_FIX_FRESH_MS) { markGpsStale(); return; }
  if (pos && pos.at) { gpsLastFixAt = Math.max(gpsLastFixAt, pos.at); gpsStale = false; }
  const cap = capIn || ytSessionCapture('driver'); // final68: watch callbacks carry their session
  if (!ytSessionStill('driver', cap)) return; // A's GPS never sends as next driver
  const now = Date.now();
  const moved = !gpsLastSentPos || havKm(gpsLastSentPos, pos) * 1000 >= 15;
  gpsLastSentPos = pos; // final69 latest fix coords/time even when send is throttled
  if (!force && !moved && now - gpsLastSentAt < 4000) return;
  gpsLastSentAt = now; gpsLastSentPos = pos; myPos = pos;
  gpsErrorShown = false; gpsRetryCount = 0;
  if (gpsRetryTimer) { clearTimeout(gpsRetryTimer); gpsRetryTimer = null; }
  try { await api('/api/driver/location', { body: { lat: pos.lat, lng: pos.lng, accuracy: pos.accuracy || 0, online: true } }, 'driver');
    const m = $('#gpsMsg'); if (m && ytSessionStill('driver', cap)) m.textContent = '📍 ' + L('GPS update ஆயிடுச்சு — வரைபடத்தில் தெரிவீர்கள்.', 'GPS updated — you are visible on the map.');
  } catch {}
  if (!ytSessionStill('driver', cap) || !driverOnlineIntent) return;
  try { setMarker('me', pos, '🧑‍✈️ ' + L('நீங்கள்', 'You') + (driverState?.me?.carType ? ' · ' + carTypeLabel(driverState.me.carType) : ''), { car: driverState?.me?.carType || 'Sedan', heading: pos.heading }); } catch {}
  navOnGps(pos); // final37 follow + banner + off-route re-route
}
function markGpsStale() { // final69 no fresh fix: show stale/offline, drop own marker
  if (gpsStale) return; gpsStale = true;
  const m = $('#gpsMsg');
  if (m) m.textContent = '📍 ' + L('GPS பழையது — புதிய இருப்பிடம் வரும் வரை நீங்கள் வரைபடத்தில் தெரியமாட்டீர்கள் (offline).', 'GPS is stale — you are offline on the map until a fresh fix arrives.');
  try { removeMarker('me'); } catch {}
}
function requestFreshGpsFix(capIn) { // one throttled fresh fix instead of resending stale
  const now = Date.now();
  if (now - gpsFreshReqAt < 10000 || !navigator.geolocation) return;
  gpsFreshReqAt = now;
  const cap = capIn || ytSessionCapture('driver');
  navigator.geolocation.getCurrentPosition(
    p => { if (ytSessionStill('driver', cap) && driverOnlineIntent) sendDriverGps({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, heading: p.coords.heading, at: p.timestamp || Date.now() }, true, cap); },
    e => { if (ytSessionStill('driver', cap)) gpsError(e, cap); },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 });
}
function gpsError(e, capIn) {
  if (capIn && !ytSessionStill('driver', capIn)) return; // final68
  const m = $('#gpsMsg');
  // final35: code 1 right after tapping ONLINE / granting permission in
  // the APK is usually the permission race, not permission really being
  // off. Retry quietly a few times (native also fires
  // 'yt-location-granted' on grant / return from Settings); only after
  // the retries still fail do we say permission is off.
  if (e && e.code === 1 && driverOnlineIntent && gpsRetryCount < 5) {
    if (m) m.textContent = '📍 ' + L('இருப்பிட அனுமதியைச் சரிபார்க்கிறது…', 'Checking location permission…');
    if (!gpsRetryTimer) {
      const delays = [1500, 3000, 5000, 8000, 12000];
      const retryCap = capIn || ytSessionCapture('driver'); // final68
      gpsRetryTimer = setTimeout(() => {
        gpsRetryTimer = null; gpsRetryCount++;
        if (driverOnlineIntent && ytSessionStill('driver', retryCap)) startWatch(retryCap);
      }, delays[gpsRetryCount]);
    }
    return;
  }
  const txt = e && e.code === 1
    ? L('📍 இருப்பிட அனுமதி இல்லை. கைபேசி Settings-ல் Location இயக்கி, இந்தப் பக்கத்திற்கு அனுமதி கொடுங்கள். அனுமதி இல்லாமல் பயணம் வராது.', '📍 Location permission is off. Turn on Location in phone Settings and allow it for this page. Without it, trips cannot reach you.')
    : L('📍 GPS கிடைக்கவில்லை. வெளியில் சென்று மீண்டும் முயலுங்கள்.', '📍 GPS not available yet. Step outside and try again.');
  if (m) m.textContent = txt;
  if (!gpsErrorShown) { gpsErrorShown = true; alert(txt); }
}
function startWatch(capIn) {
  const watchCap = capIn || ytSessionCapture('driver'); // final68
  if (!ytSessionStill('driver', watchCap)) return; // no GPS/heartbeat restart after logout/switch
  if (!driverOnlineIntent) driverOnlineSince = Date.now(); driverOnlineIntent = true;
  if (!navigator.geolocation) return alert(L('இந்தக் கைபேசியில் இருப்பிட வசதி இல்லை', 'GPS not supported on this phone'));
  if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null; if (gpsHeartbeat) clearInterval(gpsHeartbeat); gpsHeartbeat = null;
  // immediate high-accuracy fix first: online + visible on map at once,
  // before any booking (watchPosition first fix can be slow)
  navigator.geolocation.getCurrentPosition(
    p => { if (ytSessionStill('driver', watchCap) && driverOnlineIntent) sendDriverGps({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, heading: p.coords.heading, at: p.timestamp || Date.now() }, true, watchCap); },
    e => { if (ytSessionStill('driver', watchCap)) gpsError(e, watchCap); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 });
  watchId = navigator.geolocation.watchPosition(
    p => { if (ytSessionStill('driver', watchCap) && driverOnlineIntent) sendDriverGps({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, heading: p.coords.heading, at: p.timestamp || Date.now() }, false, watchCap); },
    e => { if (ytSessionStill('driver', watchCap)) gpsError(e, watchCap); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  // heartbeat (final69): resend ONLY a fix younger than 30s. If
  // watchPosition has stopped, the last fix goes stale: mark
  // stale/offline and ask for one fresh fix — never resend the old
  // position as if fresh (server freshness window is 30s).
  gpsHeartbeat = setInterval(() => {
    if (!ytSessionStill('driver', watchCap) || !driverOnlineIntent) return;
    if (gpsLastSentPos && gpsLastFixAt && Date.now() - gpsLastFixAt < GPS_FIX_FRESH_MS) sendDriverGps(gpsLastSentPos, true, watchCap);
    else if (gpsLastFixAt) { markGpsStale(); requestFreshGpsFix(watchCap); }
  }, 10000);
  setTimeout(() => { if (ytSessionStill('driver', watchCap)) refreshDriver(); }, 1500);
}
function stopWatch() {
  driverOnlineIntent = false; // final23: first, so in-flight callbacks send nothing
  if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null;
  if (gpsHeartbeat) clearInterval(gpsHeartbeat); gpsHeartbeat = null;
  if (gpsRetryTimer) { clearTimeout(gpsRetryTimer); gpsRetryTimer = null; }
  gpsRetryCount = 0; gpsErrorShown = false;
  gpsLastFixAt = 0; gpsStale = false; gpsFreshReqAt = 0; // final69
}
// final35: native APK tells the page when Android location permission is
// granted / the driver returns from Settings with it ON -> retry at once
// instead of staying stuck on "permission is off".
window.addEventListener('yt-location-granted', () => {
  gpsErrorShown = false; gpsRetryCount = 0;
  if (gpsRetryTimer) { clearTimeout(gpsRetryTimer); gpsRetryTimer = null; }
  if (driverOnlineIntent && token('driver')) startWatch();
});
try {
  if (navigator.permissions && navigator.permissions.query) {
    navigator.permissions.query({ name: 'geolocation' }).then(st => {
      st.onchange = () => {
        if (st.state === 'granted') window.dispatchEvent(new Event('yt-location-granted'));
      };
    }).catch(() => {});
  }
} catch {}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && token('driver') && driverOnlineIntent && (driverState?.me?.online || driverState?.active)) { gpsErrorShown = false; gpsRetryCount = 0; startWatch(); }
});

// ---------- admin ----------
let adminMsg = '';
// Admin form preservation: the 5s auto-refresh used to replace #adminBox
// innerHTML and wipe half-typed Add-driver / wallet-adjust / settings
// inputs (form "closed" while typing). Cache every field value, skip the
// redraw while a field is focused/dirty or a modal is open, and restore
// values+focus after any redraw that does happen.
let adminFormCache = {}, adminDirty = new Set(), adminClearKeys = new Set(), adminNotice = '';
let adminEditDriverId = ''; let adminBookingDetailId = '';
let adminDocsCache = {}; // driverId -> {docs, aiDocs, photo, vehiclePhoto} full images; state list is metadata-only
function adminDocsCacheStore(d) {
  if (!d || d.id == null) return;
  adminDocsCache[String(d.id)] = { docs: d.docs || null, aiDocs: d.aiDocs || null,
    photo: d.photo || '', vehiclePhoto: d.vehiclePhoto || '' };
}
function adminDocsCacheMerge() { // re-merge cached full docs after every state refresh
  for (const d of (adminState?.drivers || [])) {
    const c = adminDocsCache[String(d.id)]; if (!c) continue;
    if (c.docs) { d.docs = d.docs || {};
      for (const k of Object.keys(c.docs)) {
        const fresh = d.docs[k] || {}, cached = c.docs[k] || {};
        d.docs[k] = { ...cached, ...fresh, img: fresh.img || cached.img || '', hasImg: !!(fresh.img || cached.img || fresh.hasImg || cached.hasImg) };
      } }
    if (!d.aiDocs && c.aiDocs) d.aiDocs = c.aiDocs;
    if (!d.photo && c.photo) d.photo = c.photo;
    if (!d.vehiclePhoto && c.vehiclePhoto) d.vehiclePhoto = c.vehiclePhoto;
  }
} // '' = drivers list only; else that driver alone, edit form separate with Back
let adminEditCustomerId = ''; // Admin-only customer edit (customer side has NO edit option)
const cleanSaved = v => (!v || v === 'undefined' || v === 'null') ? '' : v;
const adminFieldKey = el => el.id ? '#' + el.id : (el.className.split(' ')[0] + ':' + (el.dataset.id || ''));
function findAdminField(key) {
  const box = $('#adminBox'); if (!box) return null;
  return [...box.querySelectorAll('input,select,textarea')].find(el => adminFieldKey(el) === key) || null;
}
// final57: file inputs can never be restored by value (setting a
// fakepath throws / loses the pick — adminFormBusy already blocks redraw
// while a file is picked); checkbox/radio state is `checked`, not value
// (restoring value="on" corrupted the field and lost the tick).
const adminFieldValue = el => (el.type === 'checkbox' || el.type === 'radio') ? el.checked : el.value;
// final69 password fields are NEVER cached/restored: a redraw must not
// retain a typed driver/customer/Admin password in adminFormCache.
const adminSecretField = el => el.type === 'password' || /pass(word)?|secret|api[_-]?key/i.test(el.id || '');
function setAdminField(el, v) {
  if (adminSecretField(el)) { try { el.value = ''; } catch {} return; } // final69 never restore a password
  if (el.type === 'file') { try { el.value = ''; } catch {} return; }
  if (el.type === 'checkbox' || el.type === 'radio') { el.checked = !!v; return; }
  el.value = v ?? '';
}
function captureAdminForm() {
  const box = $('#adminBox'); if (!box) return;
  box.querySelectorAll('input,select,textarea').forEach(el => {
    if (el.type === 'file') return; // never cache a fakepath
    const k = adminFieldKey(el);
    if (adminSecretField(el)) { delete adminFormCache[k]; return; } // final69 no passwords retained
    if (!adminClearKeys.has(k)) adminFormCache[k] = adminFieldValue(el);
  });
}
function restoreAdminForm(focusKey, selStart, selEnd) {
  const box = $('#adminBox'); if (!box) return;
  box.querySelectorAll('input,select,textarea').forEach(el => {
    if (el.type === 'file') return; // leave the fresh empty picker alone
    const k = adminFieldKey(el);
    if (adminSecretField(el)) { delete adminFormCache[k]; return; } // final69 password stays blank after redraw
    if (adminClearKeys.has(k)) { setAdminField(el, (el.type === 'checkbox' || el.type === 'radio') ? false : ''); delete adminFormCache[k]; adminDirty.delete(k); }
    else if (k in adminFormCache) setAdminField(el, adminFormCache[k]);
  });
  adminClearKeys.clear();
  if (focusKey) { const el = findAdminField(focusKey); if (el && el.type !== 'file') { el.focus(); try { if ((typeof el.setSelectionRange === 'function' && /^(text|search|tel|url|password)$/.test(el.type || '')) || el.tagName === 'TEXTAREA') el.setSelectionRange(selStart, selEnd); } catch {} } }
}
function adminFormBusy() {
  if (document.querySelector('.modal')) return true; // never redraw under an open modal
  const a = document.activeElement;
  if (a && a.closest && a.closest('#adminBox') && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return true;
  if ([...document.querySelectorAll('#adminBox input[type=file]')].some(el => el.files && el.files.length)) return true; // photo/doc picked, not saved yet
  return [...adminDirty].some(k => findAdminField(k)); // half-typed form on this tab
}
function clearAdminFields(keys) { keys.forEach(k => { adminClearKeys.add(k); adminDirty.delete(k); delete adminFormCache[k]; const el = findAdminField(k); if (el) setAdminField(el, (el.type === 'checkbox' || el.type === 'radio') ? false : ''); }); } // final57 file/checkbox safe
// Edit-form fields share ids across drivers: drop cached values when opening/
// leaving an edit so one driver's typed values never prefill another's form.
function clearAdminEditCache() { [...Object.keys(adminFormCache), ...adminDirty].forEach(k => { if (/^#(adp|acp|adDoc|adExp|bkTp|bkPickup|bkDrop|bkKm|bkWait|bkToll|bkPark)/.test(k)) { delete adminFormCache[k]; adminDirty.delete(k); } }); }
const adminFieldTouched = e => { // final57: file -> busy-check only, checkbox -> checked
  if (!e.target.closest || !e.target.closest('#adminBox') || e.target.type === 'file') return;
  const k = adminFieldKey(e.target); adminDirty.add(k);
  if (adminSecretField(e.target)) { delete adminFormCache[k]; return; } // final69 dirty (blocks redraw) but value never cached
  adminFormCache[k] = adminFieldValue(e.target);
};
document.addEventListener('input', adminFieldTouched);
document.addEventListener('change', adminFieldTouched);
// Every Admin action: Tamil error in a modal (form stays open behind it,
// nothing is wiped), Tamil success notice, refresh only on success.
async function adminAction(btn, fn, successMsg, clearKeys) {
  const cap = ytSessionCapture('admin');
  if (btn) btn.disabled = true;
  try {
    const r = await fn();
    if (!ytSessionStill('admin', cap)) return null;
    if (clearKeys) clearAdminFields(clearKeys);
    adminNotice = successMsg || '';
    await refreshAdmin();
    if (!ytSessionStill('admin', cap)) return null; // final68
    return r;
  } catch (e) {
    if (!ytSessionStill('admin', cap)) return null;
    if (e.status === 401) { // 403 (wallet/blocked) must not log Admin out
      cleanupRole('admin');
      adminMsg = L('நேரம் முடிந்தது — மீண்டும் நிர்வாகிக் கடவுச்சொல் கொடுத்து உள்நுழையுங்கள்.', 'Session expired — please log in again.');
      if (view === 'admin') renderAdmin();
      return null;
    }
    showModal(`<h3>⚠️ ${L('முடியவில்லை', 'Could not do it')}</h3><p>${esc(e.message || e)}</p><p class="muted">${L('படிவம் அப்படியே உள்ளது — சரி செய்து மீண்டும் முயலுங்கள்.', 'The form is kept as-is — fix it and try again.')}</p>`);
    return null;
  } finally { if (btn && btn.isConnected) btn.disabled = false; }
}
function adminDriverPopup(d) { // final59 plain text; popupTextEl renders it
  return ['🚕 ' + (d.name || ''), [d.vehicleNo || '', d.carModel || '', '(' + carTypeLabel(d.carType) + ')'].filter(Boolean).join(' · '),
    d.online ? L('இயங்குகிறது', 'ONLINE') : L('நிறுத்தப்பட்டுள்ளது', 'OFFLINE'),
    d.locAt ? '📍 ' + fmtTime(d.locAt) : '', d.phone ? '📞 ' + d.phone : ''].filter(Boolean).join('\n');
}
function focusAdminDriver(id) { // click online driver in Admin list -> map goes straight to them
  const d = (adminState?.drivers || []).find(x => String(x.id) === String(id));
  if (!d) return;
  if (!driverFreshOnMap(d)) { removeMarker('drv' + d.id); showModal(`<h3>📍 ${esc(d.name)}</h3><p>${L('இந்த ஓட்டுநரின் இருப்பிடம் இன்னும் வரவில்லை. ஓட்டுநர் இயங்கி இருப்பிடம் அனுமதித்தால் வரைபடத்தில் காட்டும்.', 'No location from this driver yet. It shows on the map once the driver is ONLINE with location allowed.')}</p>`); return; }
  adminFocusDriverId = id;
  const focusCap = ytSessionCapture('admin'); // final68
  mapUserInteracted = false; // explicit click = recenter/follow until user moves map again
  drawAdmin(); // refresh list highlight / show-all button first (focus kept, map not refit)
  const mapEl = $('#map'); if (mapEl) { mapEl.style.display = 'block'; mapEl.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  if (!map || !Leaf()) initMap({ lat: +d.lat, lng: +d.lng });
  setMarker('drv' + d.id, { lat: d.lat, lng: d.lng }, adminDriverPopup(d), { car: d.carType || 'Sedan' });
  const go = () => { if (!map || !ytSessionStill('admin', focusCap) || String(adminFocusDriverId) !== String(id)) return; try { map.invalidateSize(); mapMove(() => { if (map.flyTo) map.flyTo([+d.lat, +d.lng], 16, { duration: 0.8 }); else map.setView([+d.lat, +d.lng], 16); }, true); } catch {}
    setTimeout(() => { if (!ytSessionStill('admin', focusCap)) return; try { markers['drv' + d.id] && markers['drv' + d.id].openPopup(); } catch {} }, 900); };
  if (map) go(); else setTimeout(go, 600); // Leaflet still loading: centre once ready
  setTimeout(go, 350);
}
let adminMapSyncBusy = false;
async function syncAdminMapMarkers() { // final23: 1.5 s light poll, server excludes offline/stale
  if (view !== 'admin' || !token('admin') || adminMapSyncBusy) return;
  if (!['map', 'drivers'].includes(adminTab) || adminEditDriverId) {
    Object.keys(markerPos).filter(k => k.startsWith('drv')).forEach(removeMarker); return;
  }
  adminMapSyncBusy = true;
  const cap = ytSessionCapture('admin');
  try {
    const r = await api('/api/admin/map-drivers', { timeoutMs: 4000 }, 'admin');
    if (!ytSessionStill('admin', cap) || view !== 'admin') return;
    const live = new Set((r.drivers || []).map(d => 'drv' + d.id));
    Object.keys(markerPos).filter(k => k.startsWith('drv') && !live.has(k)).forEach(removeMarker); // offline: gone + popup closed
    if (adminFocusDriverId && !live.has('drv' + adminFocusDriverId)) adminFocusDriverId = ''; // focus cleared
    (r.drivers || []).forEach(d => { if (driverFreshOnMap(d)) setMarker('drv' + d.id, { lat: d.lat, lng: d.lng }, adminDriverPopup(d), { car: d.carType || 'Sedan' }); });
  } catch {} finally { adminMapSyncBusy = false; }
}
function renderAdmin() {
  if (!token('admin')) {
    app.innerHTML = `<div class="card sheet-static"><h3 class="card-title">🛠 ${L('நிர்வாகி', 'Admin')} ${t('login')}</h3>
    ${adminMsg ? `<p><b>${esc(adminMsg)}</b></p>` : ''}<label>${t('password')}</label><input id="apass" type="password" autocomplete="current-password">
    ${turnstileSlot('ts-admin')}
    <button class="big" id="alogin">${t('login')}</button></div>` + adminApkCard();
    mountTurnstile();
    $('#alogin').onclick = async e => {
      const formEl = e.currentTarget; // final68
      if (formEl.disabled) return; formEl.disabled = true; // final69 disabled while pending
      const loginCap = { gen: ytSessionGen.admin || 0, sig: ytSessionSig('admin') }; // final69 session capture
      const loginStill = () => (ytSessionGen.admin || 0) === loginCap.gen && ytSessionSig('admin') === loginCap.sig;
      try { const r = await api('/api/login-admin', { body: { password: $('#apass').value, turnstileToken: turnstileToken('ts-admin') } }); if (!formEl.isConnected || !loginStill()) { delete r.token; return; } if (!saveToken('admin', r.token, r.role, true, r.id || r.username || r.name || '')) { delete r.token; showModal(`<h3>⚠️ ${L('உள்நுழைய முடியவில்லை', 'Login failed')}</h3>`); return; } delete r.token; /* final59 web discards bearer (cookie-only) */ adminMsg = ''; adminState = null; renderAdmin(); }
      catch (err) { if (!formEl.isConnected || !loginStill()) return; resetTurnstile('ts-admin'); showModal(`<h3>⚠️ ${L('உள்நுழைய முடியவில்லை', 'Login failed')}</h3><p>${esc(err.message)}</p><p class="muted">${L('நிர்வாகிக் கடவுச்சொல்லைச் சரியாகப் போட்டு மீண்டும் முயலுங்கள்.', 'Type the Admin password correctly and try again.')}</p>`); }
      finally { if (formEl.isConnected) formEl.disabled = false; }
    };
    return;
  }
  captureAdminForm(); // keep half-typed form across tab switches too
  const tabLabels = { today: L('இன்று', 'Today'), customers: L('வாடிக்கையாளர்கள்', 'Customers'), drivers: L('ஓட்டுநர்கள்', 'Drivers'), bookings: L('முன்பதிவுகள்', 'Bookings'), commission: L('தரகு', 'Commission'), devices: L('📱 சாதனங்கள்', '📱 Devices'), security: L('🛡️ AI பாதுகாப்பு', '🛡️ AI Security'), settings: L('அமைப்புகள்', 'Settings'), map: L('வரைபடம்', 'Map') };
  app.innerHTML = `<div class="row admin-tabs">${Object.keys(tabLabels).map(k =>
    `<button class="${adminTab === k ? '' : 'ghost'}" data-tab="${k}">${tabLabels[k]}</button>`).join('')}</div><div id="map" style="display:${['map','drivers'].includes(adminTab) || adminBookingDetailId ? 'block' : 'none'};margin-bottom:12px"></div><div id="adminBox">${adminState ? '' : `<div class="card">${L('வருகிறது…', 'Loading…')}</div>`}</div>` + adminApkCard();
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { adminTab = b.dataset.tab; if (!['map','drivers'].includes(adminTab)) adminFocusDriverId = ''; renderAdmin(); });
  if (adminState) { try { drawAdmin(); } catch {} } // show last known data instantly, never blank/Loading
  initMap(); refreshAdmin();
}
function adminErrorBox(e) {
  const box = $('#adminBox'); if (!box) return;
  box.innerHTML = `<div class="card"><h3>⚠️ ${L('நிர்வாகிப் பக்கம் வரவில்லை', 'Admin could not load')}</h3>
    <p>${esc(e.message || e)}</p>
    <p class="muted">${L('இணையப் பிரச்சினையாக இருக்கலாம். மீண்டும் முயலுங்கள்.', 'It may be a connection problem. Please try again.')}</p>
    <div class="row"><button class="big" id="adminRetry">${L('மீண்டும் முயல்', 'Try again')}</button>
    <button class="ghost" id="alogout">${t('logout')}</button></div></div>`;
  const rt = $('#adminRetry'); if (rt) rt.onclick = () => { box.innerHTML = `<div class="card">${L('வருகிறது…', 'Loading…')}</div>`; refreshAdmin(); };
  const lo = $('#alogout'); if (lo) lo.onclick = () => logoutRole('admin', renderAdmin); // final59
}

// final31: loud repeating Admin SOS alert (sound + vibration) until OK.
let seenSosKeys = null;
function checkAdminSosAlert() {
  const list = (adminState && adminState.sos) || [];
  const keys = list.map(x => x.id + ':' + (x.sosAt || x.at || 0));
  if (seenSosKeys === null) { seenSosKeys = new Set(keys); return; } // seed: no blast for old SOS on open
  const fresh = list.filter((x, i) => !seenSosKeys.has(keys[i]));
  keys.forEach(k => seenSosKeys.add(k));
  if (!fresh.length) return;
  const x = fresh[0];
  ensureAudio(); startAlert('sos-' + x.id + '-' + (x.sosAt || ''));
  const m = showModal(`<h3>🆘 ${L('அவசர SOS!', 'Emergency SOS!')}</h3>
    <p><b>${esc(x.by === 'driver' ? L('ஓட்டுநர்', 'Driver') : L('வாடிக்கையாளர்', 'Customer'))}</b> · ${esc(x.name || '')} · ${esc(x.phone || '')}</p>
    <p>${esc(x.pickup || '')} → ${esc(x.drop || '')} · ${x.sosAt || x.at ? fmtTime(x.sosAt || x.at) : ''}</p>
    ${x.lat ? `<p><a target="_blank" rel="noopener" href="https://maps.google.com/?q=${num(x.lat)},${num(x.lng)}"><button class="danger big">📍 ${L('இருப்பிடம் வரைபடம்', 'Location map')}</button></a></p>` : ''}
    ${x.phone ? `<p><a href="${telHref(x.phone)}"><button class="big green">📞 ${L('அழை', 'Call')} ${esc(x.phone)}</button></a></p>` : ''}`);
  const ok = m.querySelector('button.big:last-child') || m.querySelector('.card > button');
  m.querySelectorAll('button').forEach(btn => { if (btn.textContent.trim() === L('சரி', 'OK')) btn.onclick = () => { stopAlert(); m.remove(); }; });
}
let adminRefreshBusy = false;
async function refreshAdmin() {
  if (view !== 'admin' || !token('admin') || adminRefreshBusy) return;
  adminRefreshBusy = true;
  const cap = ytSessionCapture('admin');
  try {
    const freshAdmin = await api('/api/admin/state', { timeoutMs: 9000 }, 'admin');
    if (!ytSessionStill('admin', cap)) return; // logout/switch during await: no redraw/alert
    adminState = freshAdmin;
    ytSetIdentity('admin', adminState.admin?.id || adminState.admin?.username || adminState.me?.id || '');
    adminDocsCacheMerge(); // full doc images survive the metadata-only refresh
    adminState.bookings = (adminState.bookings || []).filter(b => b.status !== 'deleted'); adminState.sos = (adminState.sos || []).filter(b => b.status !== 'deleted'); // final57
    checkAdminSosAlert(); // final31 loud alert for new SOS
    if (adminBookingDetailId && !adminState.bookings.some(b => String(b.id) === String(adminBookingDetailId))) adminBookingDetailId = '';
    if (!adminFormBusy()) drawAdmin(); // typing/modal open: keep form, redraw later
  } catch (e) {
    if (!ytSessionStill('admin', cap)) return;
    // Stale token (e.g. sessions lost on redeploy) used to leave Admin on
    // "Loading…" forever because this catch was empty. Go back to login.
    if (e.status === 401) { // 403 (wallet/blocked) must not log Admin out
      cleanupRole('admin');
      adminMsg = L('நேரம் முடிந்தது — மீண்டும் நிர்வாகிக் கடவுச்சொல் கொடுத்து உள்நுழையுங்கள்.', 'Session expired — please log in again.');
      if (view === 'admin') renderAdmin();
      return;
    }
    if (!adminState) adminErrorBox(e); // error message + retry, not infinite Loading
  } finally { adminRefreshBusy = false; }
}
function drawAdmin() {
  if (!hasSession('admin')) return;
  const box = $('#adminBox'); if (!box) return;
  // Defensive defaults: render even if server returns empty/partial/old-shape data
  const s = { settings: {}, customers: [], drivers: [], bookings: [], today: { trips: 0, revenue: 0, commission: 0 }, commissionDue: [], recharges: [], sos: [], ...(adminState || {}) };
  s.customers = s.customers || []; s.drivers = s.drivers || []; s.bookings = (s.bookings || []).filter(b => b.status !== 'deleted'); s.sos = (s.sos || []).filter(b => b.status !== 'deleted'); // final57
  s.commissionDue = s.commissionDue || []; s.recharges = s.recharges || []; s.sos = s.sos || []; s.claims = s.claims || []; s.passwordResets = s.passwordResets || []; s.payments = s.payments || [];
  s.today = s.today || { trips: 0, revenue: 0, commission: 0 }; s.settings = s.settings || {};
  captureAdminForm();
  const a = document.activeElement;
  const focusKey = a && a.closest && a.closest('#adminBox') ? adminFieldKey(a) : null;
  const selStart = a && a.selectionStart, selEnd = a && a.selectionEnd, scrollY = window.scrollY;
  try { drawAdminInner(s, box); } catch (e) { adminErrorBox(e); return; }
  box.querySelectorAll('.claimDecide').forEach(b => b.onclick = async () => { b.disabled = true; const claimCap = ytSessionCapture('admin'); try { await api('/api/admin/claim-decide', { body: { role: b.dataset.role, id: Number(b.dataset.id), approve: b.dataset.ok === '1' } }, 'admin'); if (!ytSessionStill('admin', claimCap)) return; adminNotice = L('முடிந்தது','Done'); refreshAdmin(true); } catch (e) { if (!ytSessionStill('admin', claimCap)) return; alert(e.message || e); b.disabled = false; } });
  box.querySelectorAll('.resetDecide').forEach(b => b.onclick = async () => { b.disabled = true; const rc = ytSessionCapture('admin'); try { await api('/api/admin/password-reset-decide', { body: { role: b.dataset.role, id: Number(b.dataset.id), approve: b.dataset.ok === '1' } }, 'admin'); if (!ytSessionStill('admin', rc)) return; adminNotice = L('முடிந்தது','Done'); refreshAdmin(true); } catch (e) { if (!ytSessionStill('admin', rc)) return; alert(e.message || e); b.disabled = false; } });
  if (adminNotice) {
    box.insertAdjacentHTML('afterbegin', `<div class="card"><p><b>${esc(adminNotice)}</b> <button class="ghost" id="adminNoticeOk">${L('சரி', 'OK')}</button></p></div>`);
    const ok = $('#adminNoticeOk'); if (ok) ok.onclick = () => { adminNotice = ''; ok.closest('.card').remove(); };
  }
  restoreAdminForm(focusKey, selStart, selEnd);
  window.scrollTo(0, scrollY);
}
function drawAdminInner(s, box) {
  if (s.sos.length && adminTab === 'today') box.dataset.sos = '1';
  if (adminTab === 'today') { const dayDone = s.bookings.filter(b => b.status === 'completed' && onHistDay(adminHistDate, b.completedAt || b.createdAt));
    const dayStats = adminHistDate ? { trips: dayDone.length, revenue: dayDone.reduce((a, b) => a + num(b.bill?.total), 0), commission: dayDone.reduce((a, b) => a + num(b.bill?.commission), 0) } : s.today;
    box.innerHTML = `<div class="card"><h3>${adminHistDate ? '📅 ' + esc(adminHistDate) : L('இன்று', 'Today')}</h3>
    ${histFilterHtml(adminHistDate, 'admin-hist-input')}
    <div class="stat-grid">
      <div class="stat"><b>${num(dayStats.trips ?? 0)}</b><span>${L('பயணங்கள்', 'Trips')}</span></div>
      <div class="stat"><b>${money(dayStats.revenue ?? 0)}</b><span>${L('வருவாய்', 'Revenue')}</span></div>
      <div class="stat"><b>${money(dayStats.commission ?? 0)}</b><span>${L('தரகு', 'Commission')}</span></div></div>
    <p><span class="pill on">🟢 ${L('இயங்கும் ஓட்டுநர்கள்', 'Online drivers')}: ${s.drivers.filter(d => d.online).length} / ${s.drivers.length}</span></p>
    ${(s.claims||[]).map(c => `<p>🔐 ${L('கணக்கு மீட்பு ஒப்புதல்','Account claim approval')}: ${esc(c.role)} · ${esc(c.name)} · ${esc(c.phone)} <button class="green claimDecide" data-role="${esc(c.role)}" data-id="${idAttr(c.id)}" data-ok="1">${L('ஒப்புதல்','Approve')}</button> <button class="danger claimDecide" data-role="${esc(c.role)}" data-id="${idAttr(c.id)}" data-ok="0">${L('நிராகரி','Reject')}</button></p>`).join('')}
    ${(s.passwordResets||[]).map(c => `<p>🔑 ${L('Password reset ஒப்புதல்','Password reset approval')}: ${esc(c.role)} · ${esc(c.name)} · ${esc(c.phone)} <button class="green resetDecide" data-role="${esc(c.role)}" data-id="${idAttr(c.id)}" data-ok="1">${L('ஒப்புதல்','Approve')}</button> <button class="danger resetDecide" data-role="${esc(c.role)}" data-id="${idAttr(c.id)}" data-ok="0">${L('நிராகரி','Reject')}</button></p>`).join('')}
    ${(s.payments||[]).filter(x=>x.refundNeeded||x.adminAlert).map(x => `<p>⚠️ ${L('பணம் திருப்ப வேண்டும்','Refund needed')}: ${L('பயணம்','Trip')} ${idAttr(x.bookingId)} · ${money(x.amount)} · ${esc(x.txnId||x.orderId||'')} · ${esc(x.adminAlert||'')}</p>`).join('')}
    ${s.sos.map(x => `<p>🆘 ${esc(x.by === 'driver' ? L('ஓட்டுநர்', 'Driver') : L('வாடிக்கையாளர்', 'Customer'))} · ${esc(x.phone)} · ${esc(x.pickup)} · ${fmtTime(x.at)} ${x.lat ? `<a target="_blank" href="https://maps.google.com/?q=${num(x.lat)},${num(x.lng)}">${L('வரைபடம்', 'map')}</a>` : ''}</p>`).join('')}
    <button class="ghost" id="alogout">${t('logout')}</button></div>`; }
  if (adminTab === 'customers') {
    const editC = adminEditCustomerId ? s.customers.find(c => String(c.id) === String(adminEditCustomerId)) : null;
    if (adminEditCustomerId && !editC) adminEditCustomerId = '';
    if (editC) { const c = editC;
      box.innerHTML = `<button type="button" class="ghost" id="acpBack">← ${L('பின்','Back')}</button>
      <div class="card admin-edit-card"><h3>👤 ${L('வாடிக்கையாளர் சுயவிவரம்','Customer profile')} · ${L('திருத்து','Edit')}</h3>
      <div class="row" style="align-items:center"><span class="avatar avatar-initial" style="width:56px;height:56px">${esc((c.name||'C').trim().charAt(0).toUpperCase())}</span>
      <div class="grow"><b>${esc(c.name)}</b><br><span class="muted">${esc(c.phone)}</span></div>
      <a href="${telHref(c.phone)}"><button class="ghost">📞 ${esc(c.phone)}</button></a></div>
      <label>${t('name')}</label><input id="acpName" value="${esc(c.name)}">
      <label>${t('phone')}</label><input id="acpPhone" inputmode="tel" value="${esc(c.phone || '')}">
      <label>${L('புதிய கடவுச்சொல் (மாற்ற வேண்டுமெனில் மட்டும்)','New password (only to change)')}</label><input id="acpPass" type="password" autocomplete="new-password">
      ${c.blocked ? `<p><span class="pill off">⛔ ${L('தடுக்கப்பட்டுள்ளார்','Blocked')}</span></p>` : ''}
      <button class="big" id="acpSaveBtn">💾 ${L('சேமி','Save profile')}</button>
      <div class="row" style="gap:8px;margin-top:10px">
      ${c.blocked
        ? `<button class="big ghost" id="acpUnblockBtn" style="flex:1">✅ ${L('தடை நீக்கு','Unblock customer')}</button>`
        : `<button class="big ghost" id="acpBlockBtn" style="flex:1">⛔ ${L('தடு','Block customer')}</button>`}
      <button class="big danger" id="acpRemoveBtn" style="flex:1">🗑 ${L('நீக்கு','Remove customer')}</button></div>
      <p class="muted">${L('தடுத்தால் இவர் login செய்ய முடியாது, பழைய login-ம் நின்றுவிடும். நீக்கினால் கணக்கு போய்விடும்; பழைய பயண வரலாறு நிர்வாகியிடம் அப்படியே இருக்கும். நடந்து கொண்டிருக்கும் பயணம் இருந்தால் தடுக்கவும் நீக்கவும் முடியாது.','Blocked: cannot login and old sessions stop. Removed: account is deleted; past trip history stays with Admin. Neither works while a trip is active.')}</p>
      <p class="muted">${L('காலியாக விட்ட கடவுச்சொல் பழையதே இருக்கும். எண் மாறினால் புதிய எண்ணில் தான் login செய்ய முடியும்.','Blank password keeps the old one. If the number changes, login works only with the new number.')}</p></div>`;
    } else {
      box.innerHTML = `<div class="card"><h3>👥 ${L('வாடிக்கையாளர்கள்', 'Customers')} (${s.customers.length})</h3>
      <p class="muted">${L('சுயவிவரத்தைத் திருத்த வாடிக்கையாளரைத் தட்டுங்கள்.','Tap a customer to edit their profile.')}</p>
      ${s.customers.map(c => `<div class="admin-driver-row"><button type="button" class="admin-driver-main" data-edit-customer="${idAttr(c.id)}">
        <span class="avatar avatar-initial">${esc((c.name || 'C').trim().charAt(0).toUpperCase())}</span>
        <span class="grow"><b>${esc(c.name)}</b>${c.blocked ? ` <span class="pill off">⛔ ${L('தடை','Blocked')}</span>` : ''}<span class="muted">${esc(c.phone)}</span></span>
        <span class="admin-edit-ico">✏️<i>›</i></span></button>
        <a href="${telHref(c.phone)}"><button class="ghost">📞</button></a></div>`).join('') || '<p class="muted">—</p>'}</div>`;
    }
  }
  if (adminTab === 'drivers') {
    const editD = adminEditDriverId ? s.drivers.find(d => String(d.id) === String(adminEditDriverId)) : null;
    const mapEl = $('#map'); if (mapEl) mapEl.style.display = editD ? 'none' : 'block'; // edit view separate: no map above the form
    if (adminEditDriverId && !editD) adminEditDriverId = ''; // driver gone: back to list
    if (editD) { const d = editD;
      box.innerHTML = `<button type="button" class="ghost" id="adpBack">← ${L('பின்','Back')}</button>
      <div class="card admin-edit-card"><h3>👤 ${L('ஓட்டுநர் சுயவிவரம்','Driver profile')} · ${L('திருத்து','Edit')}</h3>
      <div class="row" style="align-items:center">${safeImgSrc(d.photo) ? `<img class="avatar" style="width:56px;height:56px" src="${imgSrcAttr(d.photo)}">` : `<span class="avatar avatar-initial" style="width:56px;height:56px">${esc((d.name||'Y').trim().charAt(0).toUpperCase())}</span>`}
      <div class="grow"><b>${esc(d.name)}</b><br><span class="pill ${d.online ? 'on' : 'off'}">${d.online ? L('இயங்குகிறது','ONLINE') : L('நிறுத்தப்பட்டுள்ளது','OFFLINE')}</span> <span class="pill">${esc(stateLabel(d.status))}</span>${d.rating ? ' ⭐' + num(d.rating) : ''} · 👛 ${money(d.walletBalance ?? 0)}${d.profileUpdatedAt ? `<br><span class="muted">${L('கடைசியாகத் திருத்தியது','Last edited')}: ${fmtDate(d.profileUpdatedAt)}</span>` : ''}</div></div>
      ${onlineDurFull(d)}
      <label>🖼 ${docLabel('profile')} — ${d.photo ? L('படத்தை மாற்று','Change picture') : L('படம் சேர்','Add picture')}</label>${photoField('adpPhoto')}
      <label>🚗 ${L('வாகனப் படம்','Vehicle photo')} — ${d.vehiclePhoto ? L('படத்தை மாற்று','Change picture') : L('படம் சேர்','Add picture')}</label>${safeImgSrc(d.vehiclePhoto) ? `<img class="doc admin-doc-thumb" src="${imgSrcAttr(d.vehiclePhoto)}">` : ''}${photoField('adpVehPhoto')}
      <label>${t('name')}</label><input id="adpName" value="${esc(d.name)}">
      <label>${t('phone')}</label><input id="adpPhone" inputmode="tel" value="${esc(d.phone || '')}">
      <label>${L('புதிய கடவுச்சொல் (மாற்ற வேண்டுமெனில் மட்டும்)','New password (only to change)')}</label><input id="adpPass" type="password" autocomplete="new-password">
      <label>${L('வாகன எண்','Vehicle number')}</label><input id="adpVeh" value="${esc(d.vehicleNo || '')}">
      <label>${L('வாகன மாதிரி','Car model')}</label><input id="adpModel" value="${esc(d.carModel || '')}">
      <label>${L('வாகன வகை','Car type')}</label><select id="adpType">${['Mini','Sedan','SUV'].map(v => `<option value="${v}"${v === d.carType ? ' selected' : ''}>${carTypeLabel(v)}</option>`).join('')}</select>
      <label>${L('நிலை','Status')}</label><select id="adpStatus">${['approved','pending','blocked'].map(v => `<option value="${v}"${v === d.status ? ' selected' : ''}>${stateLabel(v)}</option>`).join('')}</select>
      <div class="row"><button class="green drvStatus" data-id="${idAttr(d.id)}" data-st="approved">${L('ஒப்புதல் கொடு','Approve')}</button>
      <button class="danger drvStatus" data-id="${idAttr(d.id)}" data-st="blocked">${L('தடு','Block')}</button>
      <a href="${telHref(d.phone)}"><button class="ghost">📞 ${esc(d.phone)}</button></a></div>
      ${aiDocHtml(d)}
      ${['licence','rc','permit','insurance','pollution'].map(k => { const doc = (d.docs || {})[k] || {}; const v = d.aiDocs?.docs?.[k]?.verdict;
        return `<label>${docLabel(k)} ${(doc.img || doc.hasImg) ? '✅' : ''}${v ? ' · ' + (v === 'correct' ? '✅' : v === 'wrong' ? '❌' : '⚠️') : ''} — ${(doc.img || doc.hasImg) ? L('படத்தை மாற்று','Change photo') : L('படம் சேர்','Add photo')}</label>${safeImgSrc(doc.img) ? `<img class="doc admin-doc-thumb" src="${imgSrcAttr(doc.img)}">` : ''}${photoField('adDoc_' + k)}<label>${docLabel(k)} ${L('காலாவதி','expiry')}</label><input id="adExp_${k}" type="date" value="${esc(doc.expiry || '')}">`; }).join('')}
      <label>👛 ${L('பணப்பை சரிசெய் (+ சேர் / − குறை, வேண்டுமெனில் மட்டும்)','Wallet adjust (+ add / − deduct, optional)')} · ${L('இருப்பு','Balance')} ${money(d.walletBalance ?? 0)}</label>
      <div class="row"><input id="adpWalletAmt" type="number" placeholder="+500 / -100"><input id="adpWalletNote" placeholder="${L('குறிப்பு','note')}"></div>
      <button class="big" id="adpSaveBtn">💾 ${L('சேமி','Save profile')}</button>
      <button type="button" class="big danger" id="adpRemoveBtn">🗑 ${L('ஓட்டுநரை நீக்கு','Remove driver')}</button>
      <p class="muted">${L('நீக்கினால் ஓட்டுநர் login செய்ய முடியாது. பழைய பயணம், வருவாய், தரகு, பணப்பை வரலாறு அப்படியே இருக்கும். நடந்து கொண்டிருக்கும் பயணம் இருந்தால் நீக்க முடியாது.','Removing stops this driver logging in. Past trips, revenue, commission and wallet history stay. A driver on an active trip cannot be removed.')}</p>
      <p class="muted">${L('ஆவணம்/படம் மாறினால் மீண்டும் சரிபார்க்கப்படும். காலியாக விட்ட படம்/கடவுச்சொல் பழையதே இருக்கும்.','Changed documents/picture are re-checked. Blank picture/password keeps the old one.')}</p></div>`;
    } else {
      box.innerHTML = `<div class="card"><h3>🧑‍✈️ ${L('ஓட்டுநர்கள்','Drivers')} (${s.drivers.length})</h3>
      <p class="muted">${L('சுயவிவரத்தைத் திருத்த ஓட்டுநரைத் தட்டுங்கள்.','Tap a driver to edit their profile.')}</p>
      <p class="muted">📍 ${L('இயங்கும் ஓட்டுநரின் 📍 அழுத்தினால் வரைபடம் நேராக அவர் இருக்கும் இடத்திற்குப் போகும். பெயரைத் தட்டினால் சுயவிவரம் திருத்தலாம்.','Tap 📍 on an online driver and the map goes straight to where they are. Tap the name to edit the profile.')}</p>
      ${adminFocusDriverId ? `<button type="button" class="ghost" id="adminShowAll">🗺 ${L('எல்லா ஓட்டுநர்களையும் காட்டு','Show all drivers')}</button>` : ''}
      ${s.drivers.map(d => `<div class="admin-driver-row${String(adminFocusDriverId) === String(d.id) ? ' focused' : ''}">
        <button type="button" class="admin-driver-main" data-edit-driver="${idAttr(d.id)}">
        ${safeImgSrc(d.photo) ? `<img class="avatar" src="${imgSrcAttr(d.photo)}">` : `<span class="avatar avatar-initial">${esc((d.name||'Y').trim().charAt(0).toUpperCase())}</span>`}
        <span class="grow"><b>${esc(d.name)}</b><span class="muted">${esc(d.phone)} · ${esc(d.vehicleNo || '')}${d.carModel ? ' · ' + esc(d.carModel) : ''} (${esc(carTypeLabel(d.carType))})</span>
        <span><span class="pill ${d.online ? 'on' : 'off'}">${d.online ? L('இயங்குகிறது','ONLINE') : L('நிறுத்தப்பட்டுள்ளது','OFFLINE')}</span> <span class="pill">${esc(stateLabel(d.status))}</span>${d.rating ? ' ⭐' + num(d.rating) : ''} · 👛 ${money(d.walletBalance ?? 0)}${d.blocked ? ' · ' + L('பணப்பை 0 — பயணம் வராது','wallet 0 — no orders') : ''}</span>${onlineDurLine(d)}</span>
        <span class="admin-edit-ico">✏️<i>›</i></span></button>
        ${d.online ? `<button type="button" class="admin-locate" data-locate-driver="${idAttr(d.id)}" title="${L('வரைபடத்தில் காட்டு','Show on map')}">📍</button>` : ''}</div>`).join('') || '<p class="muted">—</p>'}</div>` +
      `<div class="card"><h3>${L('ஓட்டுநரைச் சேர்','Add driver')}</h3><label>${t('name')}</label><input id="adName"><label>${t('phone')}</label><input id="adPhone">
       <label>${t('password')}</label><input id="adPass" type="password" autocomplete="new-password">
       <label>${L('வாகன எண்','Vehicle number')}</label><input id="adVeh">
       <label>${L('வாகன மாதிரி','Car model')}</label><input id="adModel">
       <label>${L('வாகன வகை','Car type')}</label><select id="adType">${['Mini','Sedan','SUV'].map(v => `<option value="${v}"${v === 'Sedan' ? ' selected' : ''}>${carTypeLabel(v)}</option>`).join('')}</select>
       <p class="muted">${L('ஆவணங்கள்: உரிமம், RC, permit, insurance, pollution படம் + காலாவதி கொடுத்தால் சரிபார்க்கப்படும். ஆவணம் இல்லாமல் சேர்த்தால் ஒப்புதலுக்கு முன் ஓட்டுநர் சுயவிவரத்தில் சேர்க்க வேண்டும்.','Documents: licence, RC, permit, insurance and pollution photo + expiry are checked. If added without documents, add them in the driver profile before approval.')}</p>
       ${['licence','rc','permit','insurance','pollution'].map(k => `<label>${docLabel(k)} ${L('படம்','photo')}</label>${photoField('adNewDoc_' + k)}<label>${docLabel(k)} ${L('காலாவதி','expiry')}</label><input id="adNewExp_${k}" type="date">`).join('')}
       <button class="big" id="adAdd">${L('சேர்','Add')}</button></div>`;
    }
  }
  if (adminTab === 'bookings' && adminBookingDetailId) {
    const b = s.bookings.find(x => String(x.id) === String(adminBookingDetailId));
    if (!b) adminBookingDetailId = '';
    else {
      const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
      box.innerHTML = `<button class="ghost drv-back" id="bkBack">← ${L('முன்பதிவுகள்', 'Bookings')}</button>
      <div class="card"><p><span class="pill dark">${statusLabel(b.status)}</span> <span class="pill">${tripLabel(b)}</span> <span class="pill">${esc(b.code)}</span></p>
      <p class="route-big">${esc(b.pickup)} → ${esc(b.drop)}</p>
      ${kv(L('வாடிக்கையாளர்', 'Customer'), esc(b.name) + ' · ' + esc(b.phone))}
      ${kv(L('ஓட்டுநர்', 'Driver'), b.driver?.name ? esc(b.driver.name) + ' · ' + esc(b.driver.phone || '') + (b.driver.vehicleNo ? ' · ' + esc(b.driver.vehicleNo) : '') : '—')}
      ${kv('🟢 ' + L('ஏறும் இடம்', 'Pickup point'), esc(b.pickup))}
      ${kv('🔴 ' + L('இறங்கும் இடம்', 'Drop / end point'), esc(b.drop))}
      ${kv(L('தூரம்', 'Distance'), (b.km != null ? num(b.km) : '-') + ' km')}
      ${kv(L('முன்பதிவு நேரம்', 'Booked at'), b.createdAt ? fmtDate(b.createdAt) + ' IST' : '—')}
      ${b.completedAt ? kv(L('முடிந்த நேரம்', 'Completed at'), fmtDate(b.completedAt) + ' IST') : ''}
      ${b.cancelledAt ? kv(L('ரத்து நேரம்', 'Cancelled at'), fmtDate(b.cancelledAt) + ' IST') : ''}
      ${b.rating ? kv(L('மதிப்பீடு', 'Rating'), '⭐' + num(b.rating)) : ''}
      ${b.bill ? kv(L('கட்டணம்', 'Fare'), money(b.bill.distanceFare)) + kv(L('காத்திருப்பு', 'Waiting'), money(b.bill.waitingCharge)) + kv(L('கூடுதல் தூரம்', 'Empty'), money(b.bill.emptyCharge)) + kv(L('சுங்கம் / நிறுத்தம்', 'Toll / parking'), money(b.bill.toll) + ' / ' + money(b.bill.parking)) + kv(L('மொத்தம்', 'TOTAL'), money(b.bill.total)) + kv(L('தரகு', 'Commission'), money(b.bill.commission) + (commissionViaLabel(b) ? ' · ' + commissionViaLabel(b) : '')) + kv(L('ஓட்டுநருக்கு', 'Driver net'), b.bill.driverNet != null ? money(b.bill.driverNet) : '-') + (b.onlinePayment?.gatewayFee != null ? kv(L('Razorpay கட்டணம் (ஓட்டுநர்)', 'Razorpay fee (driver)'), money(b.onlinePayment.gatewayFee)) + kv(L('ஓட்டுநருக்கு (ஆன்லைன்)', 'Driver net (online)'), money(b.onlinePayment.driverNet)) + kv(L('Payout pending', 'Payout pending'), money(b.onlinePayment.payoutPending)) : '') : kv(L('மதிப்பீட்டுக் கட்டணம்', 'Estimated fare'), (b.estFare ?? b.total) != null ? money(b.estFare ?? b.total) : '-')}
      ${b.gpsKm || b.mapKm ? kv('🛰 ' + L('AI துல்லியச் சரிபார்ப்பு (server-உள்ளேயே)', 'AI accuracy check (on-server)'), 'GPS ' + Number(b.gpsKm || 0).toFixed(1) + ' km · ' + L('வரைபடம்', 'map') + ' ' + Number(b.mapKm || 0).toFixed(1) + ' km · ' + L('வேறுபாடு', 'deviation') + ' ' + num(b.gpsDeviationPct) + '% · ' + L('காத்திருப்பு', 'waiting') + ' ' + num(b.gpsWaitMin) + ' min' + (b.fareKmSource === 'odometer' ? ' · 🚗 ' + L('GPS நம்பகமில்லை — கார் தூரமானி km-ல் கட்டணம்', 'GPS unreliable — fare on car odometer km') + ' ' + Number(b.odoKm || 0).toFixed(1) + ' km' : b.gpsFlag ? ' · ⚠️ ' + L('பெரிய வேறுபாடு — வரைபட km-ல் கட்டணம், சரிபாருங்கள்', 'large deviation — fare on map km, please check') : b.gpsReliable ? ' · ✅ GPS km' : ' · ' + L('GPS நம்பகமில்லை — வரைபட km', 'GPS unreliable — map km'))) : ''}
      ${gpsTripHtml(b)}
      
      <div class="row">${b.bill ? `<button class="big yellow" id="bkBill">⬇️ ${L('ரசீது download', 'Download bill')}</button>` : ''}</div></div>
      <div class="card"><h3>✏️ ${L('திருத்து', 'Edit')}</h3>
      <label>${L('ஏறும் இடம்', 'Pickup')}</label><input id="bkPickup" value="${esc(b.pickup)}">
      <label>${L('இறங்கும் இடம்', 'Drop')}</label><input id="bkDrop" value="${esc(b.drop)}">
      <label>${L('தூரம் km', 'Distance km')}</label><input id="bkKm" type="number" step="any" min="0" value="${b.km != null ? num(b.km) : ''}">
      ${b.bill ? `<label>${L('காத்திருப்பு மணி நேரம்', 'Waiting hours')}</label><input id="bkWait" type="number" step="0.5" min="0" value="${num(b.bill.waitingMin) / 60}">
      <div class="row"><div><label>${L('சுங்கம்', 'Toll')} ₹</label><input id="bkToll" type="number" min="0" value="${num(b.bill.toll)}"></div>
      <div><label>${L('வாகன நிறுத்தம்', 'Parking')} ₹</label><input id="bkPark" type="number" min="0" value="${num(b.bill.parking)}"></div></div>
      ${tollParkFlagsHtml('bkTp', b)}
      <p class="muted">${L('சேமித்தால் கட்டணம் மீண்டும் கணக்காகும்; தரகு வித்தியாசம் ஓட்டுநர் பணப்பையில் சரியாகும்.', 'Saving recalculates the fare; the commission difference settles in the driver wallet.')}</p>` : ''}
      <button class="big" id="bkSave">${L('சேமி', 'Save')}</button>
      <button class="danger" id="bkDelete">🗑 ${L('முன்பதிவை நீக்கு', 'Delete booking')}</button></div>`;
    }
  }
  if (adminTab === 'bookings' && !adminBookingDetailId) { const bkF = s.bookings.filter(b => onHistDay(adminHistDate, b.completedAt || b.cancelledAt || b.createdAt));
    const bkDone = bkF.filter(b => b.status === 'completed');
    box.innerHTML = `<div class="card"><h3>📋 ${L('முன்பதிவுகள்', 'Bookings')}</h3>${histFilterHtml(adminHistDate, 'admin-hist-input')}
    <div class="stat-grid"><div class="stat"><b>${bkDone.length}</b><span>${adminHistDate ? L('அன்றைய பயணங்கள்', "That day's trips") : L('முடிந்த பயணங்கள்', 'Completed trips')}</span></div>
    <div class="stat"><b>${money(bkDone.reduce((a, b) => a + num(b.bill?.total), 0))}</b><span>${L('வருவாய்', 'Revenue')}</span></div>
    <div class="stat"><b>${money(bkDone.reduce((a, b) => a + num(b.bill?.commission), 0))}</b><span>${L('மொத்த தரகு', 'Total commission')}</span></div></div></div>` +
    (bkF.map(b => `<div class="card booking-card" data-booking-open="${idAttr(b.id)}" role="button" tabindex="0">
    <p><span class="pill dark">${statusLabel(b.status)}</span> <span class="pill">${tripLabel(b)}</span></p><p class="route-big">${esc(b.pickup)} → ${esc(b.drop)}</p>
    <p class="muted">${histDate('பயணத் தேதி', 'Trip date', b.completedAt || b.cancelledAt || b.createdAt)}${b.driver?.name ? ' · 🧑‍✈️ ' + esc(b.driver.name) : ''}</p><p class="muted">${esc(b.name)} · ${esc(b.phone)} · ${L('குறியீடு', 'code')} ${esc(b.code)}
    ${b.status === 'cancelled' ? `<br>❌ ${L('வாடிக்கையாளர் ரத்து செய்தார்', 'Cancelled by customer')}${b.cancelledAt ? ' · ' + fmtDate(b.cancelledAt) : ''}` : ''}${b.bill ? `<br>${money(b.bill.total)} · ${L('கட்டணம்', 'fare')} ${money(b.bill.distanceFare)} · ${L('காத்திருப்பு', 'waiting')} ${money(b.bill.waitingCharge)} · ${L('கூடுதல் தூரம்', 'empty')} ${money(b.bill.emptyCharge || 0)} · ${L('சுங்கம்', 'toll')} ${money(b.bill.toll)} · ${L('நிறுத்தம்', 'parking')} ${money(b.bill.parking)} (${L('தரகு', 'commission')} ${money(b.bill.commission)} ${commissionViaLabel(b) || (b.commissionPaid ? L('செலுத்தப்பட்டது', 'paid') : L('நிலுவை', 'due'))})` : ''} ${b.rating ? '⭐' + num(b.rating) : ''}${emptyLine(b) ? '<br>' + emptyLine(b) : ''}</p>
    ${safeImgSrc(b.startPhoto) ? `<img class="doc" src="${imgSrcAttr(b.startPhoto)}">` : ''}${safeImgSrc(b.endPhoto) ? `<img class="doc" src="${imgSrcAttr(b.endPhoto)}">` : ''}
    ${['waiting', 'offered'].includes(b.status) ? `<div class="row"><select id="asg_${idAttr(b.id)}">${s.drivers.filter(d => d.status === 'approved').map(d => `<option value="${idAttr(d.id)}">${esc(d.name)}</option>`).join('')}</select>
    <button class="assignBtn" data-id="${idAttr(b.id)}">${L('ஓட்டுநரை அமர்த்து', 'Assign')}</button><button class="ghost restartBtn" data-id="${idAttr(b.id)}">${L('மீண்டும் தேடு', 'Restart dispatch')}</button></div>` : ''}
    <div class="row"><button class="ghost bookingOpenBtn" data-id="${idAttr(b.id)}">👁 ${L('விவரம் பார்', 'View detail')}</button>${b.bill ? `<button class="ghost billBtn" data-id="${idAttr(b.id)}">⬇️ ${t('bill')}</button>` : ''}<button class="danger delBookingBtn" data-id="${idAttr(b.id)}">🗑 ${L('நீக்கு', 'Delete')}</button></div></div>`).join('') || `<div class="card"><p class="muted">${adminHistDate ? L('அந்தத் தேதியில் முன்பதிவு இல்லை.', 'No bookings on that date.') : '—'}</p></div>`); }
  if (adminTab === 'commission') {
    const allHist = s.commissionHistory || [];
    const inPeriod = h => { const d = istDay(h.at); if (!d) return adminCommPeriod === 'all';
      const today = istDay(Date.now()), yday = istDay(Date.now() - 86400000), weekAgo = istDay(Date.now() - 6 * 86400000);
      return adminCommPeriod === 'all' ? true : adminCommPeriod === 'today' ? d === today : adminCommPeriod === 'yesterday' ? d === yday : (d >= weekAgo && d <= today); };
    const allHistF = allHist.filter(h => inPeriod(h) && onHistDay(adminHistDate, h.at)
      && (adminCommType === 'all' || h.type === adminCommType)
      && (!adminCommSearch || (h.driverName || '').toLowerCase().includes(adminCommSearch.toLowerCase())
          || (h.code || '').toLowerCase().includes(adminCommSearch.toLowerCase())
          || (h.pickup || '').toLowerCase().includes(adminCommSearch.toLowerCase())
          || (h.drop || '').toLowerCase().includes(adminCommSearch.toLowerCase())));
    const commNet = list => list.filter(h => h.type === 'commission').reduce((a, h) => a + (h.commission != null ? num(h.commission) : Math.abs(num(h.amount))), 0) - list.filter(h => h.type === 'commission_refund' && h.commissionVia !== 'online-split').reduce((a, h) => a + Math.abs(num(h.amount)), 0); // final53: online-split commission still earned; only wallet part refunded
    const rechTot = list => list.filter(h => (h.type === 'recharge' || h.type === 'adjust') && num(h.amount) > 0).reduce((a, h) => a + num(h.amount), 0);
    const todayH = allHist.filter(h => onHistDay(istDay(Date.now()), h.at));
    const ydayH = allHist.filter(h => onHistDay(istDay(Date.now() - 86400000), h.at));
    const weekH = allHist.filter(h => { const d = istDay(h.at); return d >= istDay(Date.now() - 6 * 86400000) && d <= istDay(Date.now()); });
    const curPct = Number.isFinite(Number(s.settings.commissionPct)) && s.settings.commissionPct != null ? Number(s.settings.commissionPct) : 5; // numeric only into value/text
    const periodBtns = [['today', L('இன்று', 'Today')], ['yesterday', L('நேற்று', 'Yesterday')], ['week', L('இந்த வாரம்', 'This week')], ['all', L('எல்லாம்', 'All')]];
    const typeBtns = [['all', L('எல்லாம்', 'All')], ['commission', L('தரகு', 'Commission')], ['commission_refund', L('திரும்ப வந்தது', 'Refund')], ['recharge', L('நிரப்பல்', 'Recharge')], ['adjust', L('சரிசெய்தது', 'Adjustment')]];
    const driverCards = s.drivers.map(d => { const dh = allHist.filter(h => String(h.driverId) === String(d.id) && inPeriod(h));
      return { d, comm: commNet(dh), rech: rechTot(dh), trips: dh.filter(h => h.type === 'commission').length }; })
      .sort((a, b) => b.comm - a.comm);
    const commEntryHtml = h => {
      const title = h.type === 'commission' && h.commissionVia === 'online-split' ? '💸 ' + L('தரகு (ஆன்லைன் பிரிவு)', 'Commission (online split)')
        : h.type === 'commission_refund' && h.commissionVia === 'online-split' ? '↩️ ' + L('பணப்பைத் தரகு திரும்ப வந்தது (ஆன்லைன் கட்டணம்)', 'Wallet commission refunded (online payment)')
        : { commission: '💸 ' + L('தரகு குறைக்கப்பட்டது', 'Commission deducted'), commission_refund: '↩️ ' + L('தரகு திரும்ப வந்தது', 'Commission refunded'), recharge: '👛 ' + L('பணப்பை நிரப்பல்', 'Wallet recharge'), adjust: '🛠 ' + L('நிர்வாகி சரிசெய்தது', 'Admin adjustment') }[h.type] || esc(h.type ?? '');
      return `<div class="comm-entry"><p><b>${title}</b> · <b class="${h.amount < 0 ? 'comm-minus' : 'comm-plus'}">${h.amount < 0 ? '−' : '+'}${money(Math.abs(h.amount || 0))}</b>${h.edited ? ` <span class="pill">${L('திருத்தப்பட்டது', 'Edited')} · ${L('முதலில்', 'originally')} ${money(h.originalAmount)}</span>` : ''}<br>
      ${esc(h.driverName || '')}${h.code ? ' · ' + esc(h.code) : ''}${h.pickup ? `<br>🟢 ${esc(h.pickup)}<br>🔴 ${esc(h.drop || '')}` : ''}${h.fare != null ? `<br>${L('கட்டணம்', 'Fare')} ${money(h.fare)} · ${L('தரகு கணக்கு', 'commission on')} ${h.commissionBase != null ? money(h.commissionBase) : '—'} × ${h.commissionPct != null ? num(h.commissionPct) : '—'}%` : ''}${h.txnId ? `<br>${L('பரிவர்த்தனை எண்', 'txn')} ${esc(h.txnId)} · ${esc(stateLabel(h.status || ''))}` : ''}
      <br>${histDate('தேதி', 'Date', h.at)} · ${L('பணப்பை இருப்பு பிறகு', 'wallet balance after')} <b>${h.balanceAfter != null ? money(h.balanceAfter) : '—'}</b></p>
      ${h.type === 'commission' && h.status === 'ended' ? `<button type="button" class="ghost commEditBtn" data-id="${idAttr(h.bookingId)}" data-amt="${num(h.commission)}">✏️ ${L('தரகைத் திருத்து', 'Edit commission')}</button>` : ''}</div>`;
    };
    box.innerHTML =
    `<div class="card comm-hero"><h3>💸 ${L('தரகு அமைப்பு', 'Commission setting')}</h3>
      <p class="muted">${L('இந்த பெட்டியில் நீங்கள் வைக்கும் % தான் தரகு. பயணம் முடிந்ததும் பணப்பையிலிருந்து குறையும்; வாடிக்கையாளர் ஆன்லைனில் செலுத்தினால் தரகு ஆன்லைன் பிரிவில் எடுக்கப்பட்டு பணப்பைத் தரகு திரும்ப வரும் (இரண்டு முறை இல்லை). முதல் 5 km தரகு இல்லை. கட்டணம் + காத்திருப்புக்கு மட்டும் தரகு; சுங்கம் / நிறுத்தம் / கூடுதல் தூரத்திற்கு இல்லை.',
        'The % you set in this box is the commission. It is deducted from the driver wallet at trip end; if the customer then pays online, commission is taken in the online split and the wallet deduction is refunded (never twice). There is no offer — customers pay the full fare, and commission is exactly the % set here. No commission on the first 5 km. Commission is on fare + waiting only, not toll / parking / empty travel.')}</p>
      <div class="comm-pct-row"><label>${L('தரகு %', 'Commission %')}</label>
      <input id="commPctInput" type="number" step="0.1" min="0" max="50" inputmode="decimal" value="${curPct}">
      <button class="big" id="commPctSave">${L('சேமி', 'Save')}</button></div>
      <p class="comm-example">${L('உதாரணம்', 'Example')}: ${L('கட்டணம்', 'fare')} ₹570 × <b id="commPctExPct">${curPct}%</b> = <b id="commPctExAmt">${money(Math.round(570 * curPct / 100))}</b> ${L('பணப்பையிலிருந்து குறையும்', 'deducted from wallet')}</p>
      <p class="muted">${L('இப்போதைய தரகு', 'Current commission')}: <b>${curPct}%</b> · ${L('மாற்றினால் அடுத்த பயணங்களுக்கு மட்டும் பொருந்தும்; முடிந்த பயணம் மாறாது.', 'A change applies to new trips only; completed trips do not change.')}</p></div>` +
    `<div class="card"><h3>👛 ${L('தரகு மொத்தம்', 'Commission totals')}</h3>
    <div class="stat-grid comm-stats">
      <div class="stat"><b>${money(commNet(todayH))}</b><span>${L('இன்று', 'Today')}</span></div>
      <div class="stat"><b>${money(commNet(ydayH))}</b><span>${L('நேற்று', 'Yesterday')}</span></div>
      <div class="stat"><b>${money(commNet(weekH))}</b><span>${L('இந்த வாரம்', 'This week')}</span></div>
      <div class="stat"><b>${money(commNet(allHist))}</b><span>${L('மொத்தம் (எல்லாம்)', 'All time')}</span></div>
      <div class="stat"><b>${money(rechTot(allHist))}</b><span>${L('மொத்த நிரப்பல்', 'Total recharge')}</span></div>
      <div class="stat"><b>${money(s.drivers.reduce((a, d) => a + num(d.walletBalance), 0))}</b><span>${L('பணப்பை இருப்பு மொத்தம்', 'Wallet balances total')}</span></div>
    </div>
    <div class="row comm-chips">${periodBtns.map(([k, l]) => `<button type="button" class="${adminCommPeriod === k ? '' : 'ghost'} commPeriodBtn" data-period="${k}">${l}</button>`).join('')}</div>
    <div class="row comm-chips">${typeBtns.map(([k, l]) => `<button type="button" class="${adminCommType === k ? '' : 'ghost'} commTypeBtn" data-type="${k}">${l}</button>`).join('')}</div>
    ${histFilterHtml(adminHistDate, 'admin-hist-input')}
    <label>🔍 ${L('தேடு — ஓட்டுநர் / பயணம் / இடம்', 'Search — driver / trip / place')}</label>
    <input id="adminCommSearch" value="${esc(adminCommSearch)}" placeholder="${L('ஓட்டுநர் பெயர்', 'Driver name')}">
    <p><b>${L('தேர்ந்தவற்றின் மொத்தம்', 'Filtered total')}:</b> ${L('தரகு', 'commission')} <b>${money(commNet(allHistF))}</b> · ${L('நிரப்பல்', 'recharge')} <b>${money(rechTot(allHistF))}</b> · ${allHistF.length} ${L('பதிவுகள்', 'entries')}</p></div>` +
    `<div class="card"><h3>🧑‍✈️ ${L('ஓட்டுநர் வாரியாக', 'Per driver')} <span class="muted">(${periodBtns.find(x => x[0] === adminCommPeriod)?.[1] || ''})</span></h3>
    ${driverCards.length ? `<div class="comm-driver-grid">${driverCards.map(({ d, comm, rech, trips }) => `
      <button type="button" class="comm-driver-card" data-comm-driver="${esc(d.name)}">
      ${safeImgSrc(d.photo) ? `<img class="avatar" src="${imgSrcAttr(d.photo)}">` : `<span class="avatar avatar-initial">${esc((d.name || 'Y').trim().charAt(0).toUpperCase())}</span>`}
      <b>${esc(d.name)}</b><span class="muted">${esc(d.vehicleNo || '')}</span>
      <span>${L('தரகு', 'Commission')} <b>${money(comm)}</b> · ${trips} ${L('பயணம்', 'trips')}</span>
      <span>${L('நிரப்பல்', 'Recharge')} ${money(rech)}</span>
      <span>👛 ${L('இருப்பு', 'Balance')} <b>${money(d.walletBalance ?? 0)}</b>${(d.walletBalance ?? 0) <= 0 ? ` <span class="pill off">${L('பயணம் வராது', 'no orders')}</span>` : ''}</span>
      </button>`).join('')}</div><p class="muted">${L('ஓட்டுநர் அட்டையைத் தட்டினால் அவர் பதிவுகள் மட்டும் தெரியும்.', 'Tap a driver card to see only that driver\u2019s entries.')}</p>`
      : `<p class="muted">${L('ஓட்டுநர் யாரும் இல்லை.', 'No drivers yet.')}</p>`}</div>` +
    `<div class="card"><h3>🧾 ${L('தரகு வரலாறு', 'Commission History')}</h3>${allHistF.length ? allHistF.slice(0, 200).map(commEntryHtml).join('') : `<p class="muted">${L('தரகு பதிவு எதுவும் இல்லை. பயணம் முடிந்ததும் தரகு, நிரப்பல், திரும்ப வந்தது எல்லாம் இங்கே தெரியும்.', 'No commission entries yet. Commission deductions, refunds and recharges will appear here after trips complete.')}</p>`}</div>` +
    `<div class="card"><h3>${L('ஓட்டுநர் பணப்பை இருப்பு', 'Driver wallet balances')}</h3>${s.drivers.map(d => `<p><b>${esc(d.name)}</b> · 👛 ${money(d.walletBalance ?? 0)} ${d.blocked ? `<span class="pill off">${L('பயணம் வராது', 'no orders')}</span>` : ''}</p>
      <div class="row"><input class="adjAmt" data-id="${idAttr(d.id)}" type="number" placeholder="+500 / -100"><input class="adjNote" data-id="${idAttr(d.id)}" placeholder="${L('குறிப்பு', 'note')}"><button class="ghost adjBtn" data-id="${idAttr(d.id)}">${L('சரிசெய்', 'Adjust')}</button></div>
      ${walletHistoryHtml(allHist.filter(h => String(h.driverId) === String(d.id) && onHistDay(adminHistDate, h.at)).slice(0, 50).map(h => ({ ...h, note: h.note || (h.type === 'commission' ? 'Trip commission' : h.type === 'commission_refund' ? (h.commissionVia === 'online-split' ? 'Commission refund (online split)' : 'Commission refund (booking deleted)') : h.type === 'adjust' ? 'Admin manual adjust' : 'Wallet recharge approved') }))) || (adminHistDate ? `<p class="muted">${L('அந்தத் தேதியில் பதிவு இல்லை', 'No entries on that date')}</p>` : '')}`).join('') || '—'}</div>` +
    ''; }

  if (adminTab === 'devices') { const dv = s.devices || { total: 0, driver: 0, customer: 0, web: 0, known: 0, unknown: 0, todayActive: 0, todayDriver: 0, todayCustomer: 0, todayWeb: 0, totalOpens: 0, versions: [], last7: [], devices: [] };
    const bar = (label, n, max) => `<div class="dev-bar-row"><span>${label}</span><div class="dev-bar"><i style="width:${num(max) ? Math.max(3, Math.min(100, Math.round(num(n) * 100 / num(max)))) : 0}%"></i></div><b>${num(n)}</b></div>`;
    const flavorLabel = f => ({ driver: '🧑‍✈️ ' + L('ஓட்டுநர் செயலி', 'Driver app'), customer: '👤 ' + L('வாடிக்கையாளர் செயலி', 'Customer app'), web: '🌐 ' + L('இணையதளம்', 'Website') }[f] || ('❔ ' + esc(f ?? ''))); // final59 whitelist + escaped fallback
    const roleLabel = r => ({ driver: L('ஓட்டுநர்', 'Driver'), customer: L('வாடிக்கையாளர்', 'Customer'), admin: L('நிர்வாகி', 'Admin') }[r] || ''); // whitelist, unknown = blank
    const maxFlavor = Math.max(num(dv.driver), num(dv.customer), num(dv.web), 1);
    const maxVer = Math.max(...dv.versions.map(v => num(v.count)), 1);
    const max7 = Math.max(...dv.last7.map(x => num(x.active)), 1);
    box.innerHTML = `<div class="card"><h3>📱 ${L('சாதனப் பயன்பாடு', 'Device usage')}</h3>
    <div class="stat-grid">
      <div class="stat"><b>${num(dv.total)}</b><span>${L('மொத்த சாதனங்கள்', 'Total devices')}</span></div>
      <div class="stat"><b>${num(dv.todayActive)}</b><span>${L('இன்று பயன்படுத்தியவை', 'Active today')}</span></div>
      <div class="stat"><b>${num(dv.totalOpens)}</b><span>${L('மொத்த திறப்புகள்', 'Total opens')}</span></div>
      <div class="stat"><b>${num(dv.driver)}</b><span>🧑‍✈️ ${L('ஓட்டுநர் செயலி', 'Driver app')}</span></div>
      <div class="stat"><b>${num(dv.customer)}</b><span>👤 ${L('வாடிக்கையாளர் செயலி', 'Customer app')}</span></div>
      <div class="stat"><b>${num(dv.web)}</b><span>🌐 ${L('இணையதளம்', 'Website')}</span></div></div>
    <p class="muted">${L('இன்று', 'Today')}: 🧑‍✈️ ${num(dv.todayDriver)} · 👤 ${num(dv.todayCustomer)} · 🌐 ${num(dv.todayWeb)} · ${L('யார் எனத் தெரிந்தவை', 'Known users')} ${num(dv.known)} · ${L('தெரியாத விருந்தினர்', 'Unknown guests')} ${num(dv.unknown)}</p>
    ${bar(flavorLabel('driver'), dv.driver, maxFlavor)}${bar(flavorLabel('customer'), dv.customer, maxFlavor)}${bar(flavorLabel('web'), dv.web, maxFlavor)}
    <h4>${L('பதிப்பு வாரியாக', 'By version')}</h4>
    ${dv.versions.map(v => bar(`${flavorLabel(v.flavor)} v${esc(v.versionName || '?')}`, v.count, maxVer)).join('') || '<p class="muted">—</p>'}
    <h4>${L('கடைசி 7 நாட்கள் — தினசரி பயன்படுத்திய சாதனங்கள்', 'Last 7 days — devices active per day')}</h4>
    ${dv.last7.map(x => bar(esc(x.day), x.active, max7)).join('')}
    <p class="muted">${L('புதிய செயலிப் பதிப்பை நிறுவியவர்கள் மட்டும் இங்கே வருவார்கள்; பழைய பதிப்பில் இந்த எண்ணிக்கை இல்லை.', 'Only devices on the new app version are counted here; older versions do not report.')}</p></div>
    <div class="card"><h3>${L('யார் பயன்படுத்துகிறார்கள்', 'Who is using')}</h3>
    ${dv.devices.map(d => `<div class="list-row driver-row"><span class="avatar" style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;font-size:20px;background:var(--yellow-soft);border-color:var(--yellow)">${d.flavor === 'driver' ? '🧑‍✈️' : d.flavor === 'customer' ? '👤' : d.flavor === 'web' ? '🌐' : '❔'}</span>
      <div class="grow"><b>${d.userName ? esc(d.userName) : L('தெரியாத விருந்தினர்', 'Unknown guest')}</b>${d.userRole ? ` <span class="pill">${roleLabel(d.userRole)}</span>` : ''}<br>
      <span class="muted">${d.userPhone ? esc(d.userPhone) + ' · ' : ''}${flavorLabel(d.flavor)}${d.versionName ? ' v' + esc(d.versionName) : ''}${d.model ? ' · ' + esc(d.model) : ''}</span><br>
      <span class="muted">📥 ${L('முதலில் நிறுவிய / வந்தது', 'First seen')}: <b>${fmtDate(d.firstSeen)}</b> IST · 👁 ${L('கடைசியாகப் பயன்படுத்தியது', 'Last used')}: <b>${fmtDate(d.lastSeen)}</b> IST · ${L('திறந்தது', 'Opens')}: <b>${num(d.opens)}</b></span></div>
      ${d.userPhone ? `<a href="${telHref(d.userPhone)}"><button class="ghost">📞</button></a>` : ''}</div>`).join('') || `<p class="muted">${L('இன்னும் சாதனம் எதுவும் வரவில்லை. புதிய செயலி திறந்ததும் இங்கே காட்டும்.', 'No devices yet. They appear here when the new app is opened.')}</p>`}</div>`; }

  if (adminTab === 'security') { const sc = s.security || { todayEvents: 0, highToday: 0, activeBlocks: 0, byType: [], events: [], blocks: [] };
    const typeLabel = ty => ({ tamper_signature: L('மாற்றப்பட்ட செயலி', 'Tampered APK'), rooted_debug: L('ரூட் செய்யப்பட்ட சாதனம்', 'Rooted/debug device'),
      fake_gps: L('போலி இருப்பிடம்', 'Fake GPS'), duplicate_device: L('ஒரே சாதனம் பலர் / பல சாதனம்', 'Duplicate device'),
      brute_login: L('கடவுச்சொல் ஊக முயற்சி', 'Brute-force login'), auto_block: L('தானியங்கித் தடை', 'Auto block'),
      admin_unblock: L('நிர்வாகி தடை நீக்கம்', 'Admin unblock'), bill_check_corrected: L('Bill Check AI திருத்தம்', 'Bill Check AI correction'), bill_check_issue: L('Bill Check AI குறிப்பு', 'Bill Check AI note'), bug_ai: L('Bug Check AI', 'Bug Check AI'), waf_probe: L('Firewall: probe தடை', 'Firewall: probe blocked'), waf_scanner: L('Firewall: scanner தடை', 'Firewall: scanner blocked'), waf_injection: L('Firewall: injection தடை', 'Firewall: injection blocked'), waf_login_bruteforce: L('Firewall: password ஊக தடை', 'Firewall: brute-force blocked'), waf_api_flood: L('Firewall: flood தடை', 'Firewall: flood blocked'), waf_auth_flood: L('Firewall: login flood தடை', 'Firewall: login flood blocked') }[ty] || esc(ty ?? '')); // final59 escaped fallback
    const sevPill = sv => sv === 'high' ? `<span class="pill off">🔴 ${L('அபாயம்', 'High')}</span>`
      : sv === 'medium' ? `<span class="pill">🟠 ${L('கவனம்', 'Medium')}</span>` : `<span class="pill on">🟢 ${L('சாதாரணம்', 'Low')}</span>`;
    box.innerHTML = `${(num(sc.highToday) > 0 || num(sc.activeBlocks) > 0) ? `<div class="card" role="alert"><h3>🚨 ${L('Attack Alert — தாக்குதல் எச்சரிக்கை', 'Attack Alert')}</h3><p>${L('இன்று', 'Today')} <b>${num(sc.highToday)}</b> ${L('அபாய முயற்சிகள் firewall-ல தடுக்கப்பட்டது,', 'high-risk attempts were blocked by the firewall,')} <b>${num(sc.activeBlocks)}</b> ${L('தடைகள் active-ல இருக்கு. கீழே விவரம் பாருங்க.', 'blocks are active. See details below.')}</p></div>` : ''}<div class="card"><h3>🛡️ ${L('AI பாதுகாப்புக் காவல்', 'AI Security Guard')}</h3>
    <p class="muted">${L('மாற்றப்பட்ட செயலி, ரூட் சாதனம், போலி இருப்பிடம், ஒரே சாதனம் பலர், கடவுச்சொல் ஊக முயற்சி — எல்லாம் தானாகக் கண்டறிந்து, அபாயமானதைத் தானாகத் தடுக்கும்.',
      'Automatically detects tampered APK, root/debug, fake GPS, duplicate devices and brute-force login — and auto-blocks the dangerous ones.')}</p>
    <div class="stat-grid">
      <div class="stat"><b>${num(sc.todayEvents)}</b><span>${L('இன்றைய நிகழ்வுகள்', 'Events today')}</span></div>
      <div class="stat"><b>${num(sc.highToday)}</b><span>🔴 ${L('அபாய நிகழ்வுகள்', 'High risk today')}</span></div>
      <div class="stat"><b>${num(sc.activeBlocks)}</b><span>⛔ ${L('தடுக்கப்பட்டவை', 'Active blocks')}</span></div></div>
    ${sc.byType.map(x => `<p>${esc(typeLabel(x.type))}: <b>${num(x.count)}</b></p>`).join('') || `<p class="muted">✅ ${L('இதுவரை சந்தேக நிகழ்வு எதுவும் இல்லை.', 'No suspicious events yet.')}</p>`}</div>
    ${(() => { const bc = s.billCheck || { checked: 0, pass: 0, fail: 0, corrected: 0, issues: [] };
      const issueLabel = c => ({ fare_math: L('கட்டணக் கணக்கு', 'Fare math'), offer_not_customer_only: L('தரகு', 'Commission'), commission_mismatch: L('தரகு மாற்றம்', 'Commission mismatch'), missing_start_time: L('தொடங்கிய நேரம் இல்லை', 'Missing start time'), missing_end_time: L('முடிந்த நேரம் இல்லை', 'Missing end time'), end_before_start: L('நேரம் தலைகீழ்', 'End before start'), missing_vehicle_number: L('வாகன எண் இல்லை', 'Missing vehicle number'), customer_privacy: L('வாடிக்கையாளர் தனியுரிமை', 'Customer privacy'), template_mismatch: L('Bill வடிவம்', 'Bill template') }[c] || esc(c ?? '')); // final59 escaped fallback
      return `<div class="card"><h3>🧾 ${L('Bill Check AI — பில் சரிபார்ப்பு', 'Bill Check AI')}</h3>
      <p class="muted">${L('ஒவ்வொரு bill-ம் download-க்கு முன்னாடி நம்ம server-லயே சரிபார்க்கும்: கட்டணக் கணக்கு, முழு தரகு %, start/end நேரம், வாகன எண், ஒரே மொழி, logo + சின்ன car, address/phone/email/பெயர் இல்லை, footer சரியாக. தப்பு இருந்தா தானா திருத்தி இங்கே பதிவு பண்ணும்.', 'Every bill is verified on our own server before download: fare math, full commission %, start/end time, vehicle number, single language, logo + small car, no address/phone/email/name, exact footer. Mismatches auto-correct and are logged here.')}</p>
      <div class="stat-grid">
        <div class="stat"><b>${num(bc.checked)}</b><span>${L('சரிபார்த்த bill', 'Bills checked')}</span></div>
        <div class="stat"><b>${num(bc.pass)}</b><span>✅ ${L('சரி', 'Pass')}</span></div>
        <div class="stat"><b>${num(bc.fail)}</b><span>⚠️ ${L('குறிப்பு', 'Notes')}</span></div>
        <div class="stat"><b>${num(bc.corrected)}</b><span>🔧 ${L('தானா திருத்தியது', 'Auto-corrected')}</span></div></div>
      ${(bc.issues || []).map(x => `<div class="list-row"><div class="grow"><b>${esc(x.code)}</b> · ${(x.issues || []).map(c => issueLabel(c)).join(', ')}<br><span class="muted">${L('மொத்தம்', 'Total')} ${money(x.total)} → ${money(x.expectedTotal)} · ${L('தரகு', 'Commission')} ${money(x.commission)} → ${money(x.expectedCommission)}</span></div></div>`).join('')
        || `<p class="muted">✅ ${L('எல்லா bill-ம் சரியாக இருக்கு.', 'All bills are correct.')}</p>`}</div>`; })()}
    ${(() => { const m = s.museAi || {}; return `<div class="card"><h3>🛡️ Muse AI</h3><p class="muted">${L('Coding உள்ளே Muse AI மட்டும் — வெளி AI இல்லை, data வெளியே போகாது. Stuck trip, stale driver, fare/commission, privacy தானா check பண்ணி safe fix பண்ணும்.','Only Muse AI inside coding — no external AI, no data leaves. Auto-checks stuck trips, stale drivers, fare/commission, privacy and safely repairs.')}</p><div class="stat-grid"><div class="stat"><b>${m.ok ? '✅' : '⚠️ ' + num(m.issues)}</b><span>${L('நிலை','Status')}</span></div><div class="stat"><b>${num(m.activeTrips)}</b><span>${L('Active trip','Active trips')}</span></div><div class="stat"><b>${m.fareOk ? '✅' : '⚠️'}</b><span>Fare</span></div><div class="stat"><b>${m.privacyOk ? '✅' : '⚠️'}</b><span>Privacy</span></div></div></div>`; })()}
    ${(() => { const bg = s.bugCheck || { total: 0, fixed: 0, unresolved: 0, recent: [] };
      return `<div class="card"><h3>🐞 ${L('Muse AI — Bug Check', 'Muse AI — Bug Check')}</h3>
      <p class="muted">${L('Option தொட்டு work ஆகலனா தானா கண்டுபிடிச்சு, மீண்டும் முயற்சி / fallback / cache clear பண்ணி சரி பண்ணும். என்ன option, என்ன error, சரி ஆச்சா — எல்லாம் இங்கே IST நேரத்தோட வரும். Personal data வராது.', 'If an option is tapped and does not work, it auto-detects, retries / falls back / clears cache to fix it. Option, error and fix result appear here with IST time. No personal data.')}</p>
      <div class="stat-grid">
        <div class="stat"><b>${num(bg.total)}</b><span>${L('கண்டுபிடித்த bug', 'Bugs found')}</span></div>
        <div class="stat"><b>${num(bg.fixed)}</b><span>✅ ${L('தானா சரி பண்ணியது', 'Auto-fixed')}</span></div>
        <div class="stat"><b>${num(bg.unresolved)}</b><span>⚠️ ${L('பார்க்க வேண்டியது', 'Needs attention')}</span></div></div>
      ${(bg.recent || []).map(x => `<div class="list-row"><div class="grow"><b>${esc(x.option)}</b> · ${esc(x.result)}<br>
        <span class="muted">${esc(x.error)} · ${L('சரி செய்த வழி', 'Fix')}: ${esc(x.fix)}${x.view ? ' · ' + esc(x.view) : ''}${x.version ? ' · ' + esc(x.version) : ''}</span><br>
        <span class="muted">📅 ${fmtDate(x.at)} IST</span></div></div>`).join('')
        || `<p class="muted">✅ ${L('இதுவரை bug எதுவும் இல்லை.', 'No bugs yet.')}</p>`}</div>`; })()}
    <div class="card"><h3>⛔ ${L('தடுக்கப்பட்டவை', 'Blocked')}</h3>
    ${sc.blocks.map(b => `<div class="list-row"><div class="grow"><b>${esc(b.kind)}</b> · ${esc(b.reason)}<br>
      <span class="muted">📅 ${fmtDate(b.at)} IST${b.until ? ' · ' + L('வரை', 'until') + ' ' + fmtDate(b.until) + ' IST' : ' · ' + L('நிர்வாகி நீக்கும் வரை', 'until Admin unblocks')}</span></div>
      <button class="ghost secUnblock" data-id="${idAttr(b.id)}">${L('தடை நீக்கு', 'Unblock')}</button></div>`).join('')
      || `<p class="muted">${L('யாரும் தடுக்கப்படவில்லை.', 'Nobody is blocked.')}</p>`}</div>
    <div class="card"><h3>${L('பாதுகாப்பு நிகழ்வுகள்', 'Security events')}</h3>
    ${sc.events.map(e => `<div class="list-row"><div class="grow"><b>${typeLabel(e.type)}</b> ${sevPill(e.severity)}${num(e.count) > 1 ? ` ×${num(e.count)}` : ''}<br>
      <span class="muted">${esc(e.detail || '')}</span><br>
      <span class="muted">📅 ${fmtDate(e.at)} IST</span></div></div>`).join('')
      || `<p class="muted">✅ ${L('நிகழ்வுகள் இல்லை.', 'No events.')}</p>`}</div>`;
    document.querySelectorAll('.secUnblock').forEach(b => b.onclick = async () => {
      const secCap = ytSessionCapture('admin'); // final68
      try { await api('/api/admin/security-unblock', { body: { blockId: b.dataset.id } }, 'admin'); if (ytSessionStill('admin', secCap)) refreshAdmin(); }
      catch (e) { if (ytSessionStill('admin', secCap)) alert(e.message); }
    }); }
  if (adminTab === 'settings') {
    const st = s.settings;
    box.innerHTML = `<div class="card">${[['first5Fare', L('முதல் 5 km ₹', 'First 5 km ₹')], ['rateUpto30', '≤30 km ₹/km'], ['rate31to50', '31-50 ₹/km'], ['rate51to130', '51-130 ₹/km'], ['rateAbove130', '>130 ₹/km'], ['waitingPerHour', L('காத்திருப்பு ₹/மணி நேரம்', 'Waiting ₹/hour')], ['dropRate', L('ஒரு வழிப் பயணம் ₹/km', 'Drop Taxi ₹/km')], ['emptyRate', L('ஏறும் இடத்திற்கு வரும் தூரம் ₹/km', 'Empty (pickup) ₹/km')], ['emptyFreeKm', L('இலவசத் தூரம் km', 'Empty free km')], ['commissionPct', L('தரகு %', 'Commission %')]].map(([k, l]) =>
      (k === 'first5Fare' || k === 'waitingPerHour')
        ? `<label>${l} 🔒</label><input id="set_${k}" type="number" value="${k === 'first5Fare' ? 100 : 70}" disabled aria-readonly="true">`
        : `<label>${l}</label><input id="set_${k}" type="number" step="any" value="${st[k] != null ? num(st[k]) : ''}">`).join('')}
      ${['mini', 'suv'].map(cat => { const rc = (s.rateCards || {})[cat] || {}; const nm = cat === 'mini' ? 'Mini' : 'SUV';
        return `<h3>🚕 ${nm} ${L('கட்டண அட்டை', 'rate card')} ${rc.enabled ? '✅' : L('(இன்னும் இயங்கவில்லை — எல்லா கட்டணமும் போட்டால் இயங்கும்)', '(not active yet — fills all rates to activate)')}</h3>` +
        [['First5Fare', L('முதல் 5 km ₹', 'First 5 km ₹')], ['RateUpto30', '≤30 km ₹/km'], ['Rate31to50', '31-50 ₹/km'], ['Rate51to130', '51-130 ₹/km'], ['RateAbove130', '>130 ₹/km'], ['DropRate', L('ஒரு வழி ₹/km', 'Drop ₹/km')], ['WaitingPerHour', L('காத்திருப்பு ₹/மணி', 'Waiting ₹/hour')]].map(([k, l]) =>
          `<label>${nm} ${l}</label><input id="set_${cat}${k}" type="number" step="any" min="0" value="${rc[k.charAt(0).toLowerCase() + k.slice(1)] != null ? num(rc[k.charAt(0).toLowerCase() + k.slice(1)]) : ''}" placeholder="0">`).join(''); }).join('')}
      <label><input id="set_odometerEnabled" type="checkbox" ${st.odometerEnabled ? 'checked' : ''}> ${L('கார் தூரமானி எண் (வேண்டுமெனில் மட்டும் — எப்போதும் தடுக்காது)', 'Car odometer reading (optional — never blocks)')}</label>
      <label>${L('அவசர உரிமையாளர் கைபேசி', 'SOS owner phone')}</label><input id="set_sosPhone" inputmode="tel" placeholder="98XXXXXXXX" value="${esc(st.sosPhone || '')}">
      <label>${L('SOS வாட்ஸ்அப் எண் (மாற்று)', 'SOS WhatsApp number (fallback)')}</label><input id="set_whatsappPhone" inputmode="tel" placeholder="98XXXXXXXX" value="${esc(st.whatsappPhone || '')}">
      <p class="muted">${L('SOS எண் காலியாக இருந்தால், அவசர WhatsApp/SMS/அழைப்புக்கு இந்த எண் பயன்படும். பொதுவில் காட்டப்படாது.', 'Used for emergency WhatsApp/SMS/call only if the SOS phone above is empty. Never shown publicly.')}</p>
      <button class="big" id="saveSettings">${L('சேமி', 'Save')}</button></div>`;
    $('#saveSettings').onclick = e => {
      const keys = ['first5Fare', 'rateUpto30', 'rate31to50', 'rate51to130', 'rateAbove130', 'waitingPerHour', 'dropRate', 'emptyRate', 'emptyFreeKm', 'commissionPct'];
      const body = {};
      for (const k of keys) {
        if (k === 'first5Fare') { body[k] = 100; continue; } // final62 locked
        if (k === 'waitingPerHour') { body[k] = 70; continue; } // final62 locked
        const v = $('#set_' + k).value.trim();
        if (v === '' || !Number.isFinite(+v) || +v < 0) { showModal(`<h3>⚠️ ${L('முடியவில்லை', 'Could not do it')}</h3><p>${L('சரியான எண்ணைக் கொடுங்கள் (0 அல்லது அதற்கு மேல்).', 'Enter a valid number (0 or more).')}</p><p class="muted">${L('படிவம் அப்படியே உள்ளது — சரி செய்து மீண்டும் சேமியுங்கள்.', 'The form is kept as-is — fix it and save again.')}</p>`); return; }
        body[k] = +v;
      }
      for (const cat of ['mini', 'suv']) for (const k of ['First5Fare', 'RateUpto30', 'Rate31to50', 'Rate51to130', 'RateAbove130', 'DropRate', 'WaitingPerHour']) {
        const v = $('#set_' + cat + k).value.trim(); body[cat + k] = v === '' ? 0 : +v;
        if (!Number.isFinite(body[cat + k]) || body[cat + k] < 0) { showModal(`<h3>⚠️ ${L('முடியவில்லை', 'Could not do it')}</h3><p>${L('சரியான எண்ணைக் கொடுங்கள் (0 அல்லது அதற்கு மேல்).', 'Enter a valid number (0 or more).')}</p>`); return; } }
      body.odometerEnabled = $('#set_odometerEnabled').checked;
      // final59 M10 validate SOS/WhatsApp before save (empty = fallback chain)
      const sosRaw = $('#set_sosPhone').value.trim(), waRaw = $('#set_whatsappPhone').value.trim();
      body.sosPhone = sosRaw ? validIndianMobile(sosRaw) : '';
      body.whatsappPhone = waRaw ? validIndianMobile(waRaw) : '';
      if ((sosRaw && !body.sosPhone) || (waRaw && !body.whatsappPhone)) {
        showModal(`<h3>⚠️ ${L('எண் சரியில்லை', 'Invalid number')}</h3><p>${L('SOS / WhatsApp எண் 10 இலக்க இந்திய கைபேசி எண்ணாக இருக்க வேண்டும் (6-9-ல் தொடங்கும்). படிவம் அப்படியே உள்ளது — சரி செய்து மீண்டும் சேமியுங்கள்.', 'SOS / WhatsApp must be a 10-digit Indian mobile number (starting 6-9). The form is kept as-is — fix it and save again.')}</p>`); return; }
      adminAction(e.currentTarget, async () => {
        const setCap = ytSessionCapture('admin'); await api('/api/admin/settings', { body }, 'admin'); if (!ytSessionStill('admin', setCap)) return; loadSettings();
        keys.concat(['sosPhone', 'whatsappPhone']).forEach(k => adminDirty.delete('#set_' + k)); // saved: values stay shown, refresh can resume
      }, L('✅ அமைப்புகள் சேமிக்கப்பட்டன', '✅ Settings saved'));
    };
  }
  if (adminTab === 'map') {
    const online = s.drivers.filter(d => d.online), offline = s.drivers.filter(d => !d.online);
    const mapRow = d => `<button type="button" class="admin-map-row${String(adminFocusDriverId) === String(d.id) ? ' focused' : ''}" data-locate-driver="${idAttr(d.id)}">
      ${safeImgSrc(d.photo) ? `<img class="avatar" src="${imgSrcAttr(d.photo)}">` : `<span class="avatar avatar-initial">${esc((d.name||'Y').trim().charAt(0).toUpperCase())}</span>`}
      <span class="grow"><b>${esc(d.name)}</b><span class="muted">${esc(d.vehicleNo || '')}${d.carModel ? ' · ' + esc(d.carModel) : ''} (${esc(carTypeLabel(d.carType))})${d.locAt ? ' · 📍 ' + fmtTime(d.locAt) : ' · ' + L('இருப்பிடம் வரவில்லை','no location yet')}</span>${onlineDurLine(d)}</span>
      <span class="pill on">${L('இயங்குகிறது', 'ONLINE')}</span><span class="admin-locate-ico">📍</span></button>`;
    box.innerHTML = `<div class="card"><h3>🟢 ${L('இயங்கும் ஓட்டுநர்கள்', 'Online drivers')} (${online.length})</h3>
    <p class="muted">${L('ஓட்டுநரைத் தட்டினால் வரைபடம் நேராக அவர் இருக்கும் இடத்திற்குப் போய்க் காட்டும்.','Tap a driver and the map goes straight to where they are.')}</p>
    ${adminFocusDriverId ? `<button type="button" class="ghost" id="adminShowAll">🗺 ${L('எல்லா ஓட்டுநர்களையும் காட்டு','Show all drivers')}</button>` : ''}
    ${online.map(mapRow).join('') || `<p class="muted">${L('இப்போது யாரும் இயங்கவில்லை.','Nobody is online now.')}</p>`}
    ${offline.length ? `<h4>${L('நிறுத்தப்பட்டவர்கள்', 'Offline')} (${offline.length})</h4>${offline.map(d => `<p class="muted">${esc(d.name)} <span class="pill off">${L('நிறுத்தப்பட்டுள்ளது', 'OFFLINE')}</span> ${d.locAt ? fmtTime(d.locAt) : ''}${onlineDurLine(d)}</p>`).join('')}` : ''}</div>`;
  }
  if (['map', 'drivers'].includes(adminTab) && !adminEditDriverId) {
    const pts = s.drivers.filter(driverFreshOnMap); // online + fresh GPS (≤30 s) only
    pts.forEach(d => setMarker('drv' + d.id, { lat: d.lat, lng: d.lng }, adminDriverPopup(d), { car: d.carType || 'Sedan' }));
    s.drivers.filter(d => !driverFreshOnMap(d)).forEach(d => removeMarker('drv' + d.id)); // offline/stale: marker gone immediately on refresh
    const foc = adminFocusDriverId ? pts.find(d => String(d.id) === String(adminFocusDriverId)) : null;
    if (adminFocusDriverId && !foc) adminFocusDriverId = ''; // went offline / location lost
    if (foc && map) { mapMove(() => map.setView([+foc.lat, +foc.lng], Math.max(map.getZoom() || 16, 15), { animate: false })); } // final68 follow clicked driver only until Admin zooms/pans
    else if (pts.length && map) { mapMove(() => map.fitBounds(pts.map(d => [d.lat, d.lng]), { padding: [40, 40], maxZoom: 15 })); }
    setTimeout(() => { try { map && map.invalidateSize(); } catch {} }, 300);
  }
  if (!['map', 'drivers'].includes(adminTab)) (s.drivers || []).forEach(d => removeMarker('drv' + d.id));
  wireHistFilter('admin-hist-input', v => { adminHistDate = v; }, drawAdmin);
  const acs = $('#adminCommSearch');
  if (acs) acs.oninput = () => { adminCommSearch = acs.value; const pos = acs.selectionStart; drawAdmin(); const n = $('#adminCommSearch'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch {} } };
  document.querySelectorAll('.commPeriodBtn').forEach(b => b.onclick = () => { adminCommPeriod = b.dataset.period; drawAdmin(); });
  document.querySelectorAll('.commTypeBtn').forEach(b => b.onclick = () => { adminCommType = b.dataset.type; drawAdmin(); });
  document.querySelectorAll('[data-comm-driver]').forEach(b => b.onclick = () => { adminCommSearch = b.dataset.commDriver; drawAdmin(); });
  const cpi = $('#commPctInput');
  if (cpi) cpi.oninput = () => { const v = Number(cpi.value); const ex = $('#commPctExAmt'), xp = $('#commPctExPct');
    if (ex && isFinite(v)) ex.textContent = '₹' + Math.round(570 * v / 100); if (xp) xp.textContent = cpi.value + '%'; };
  const cps = $('#commPctSave');
  if (cps) cps.onclick = () => { const v = Number($('#commPctInput').value);
    if (!isFinite(v) || v < 0 || v > 50) return alert(L('0 முதல் 50 வரை சரியான % போடுங்கள்', 'Enter a valid % between 0 and 50'));
    if (!confirm(L('தரகு ' + v + '% ஆக சேமிக்கவா? அடுத்த பயணங்களில் இந்த % தான் பணப்பையிலிருந்து குறையும்.', 'Save commission as ' + v + '%? This % will be deducted from driver wallets on new trips.'))) return;
    adminAction(cps, async () => { const setCap = ytSessionCapture('admin'); await api('/api/admin/settings', { body: { commissionPct: v } }, 'admin'); if (!ytSessionStill('admin', setCap)) return; adminDirty.delete('#commPctInput'); loadSettings(); },
      L('✅ தரகு ' + v + '% சேமிக்கப்பட்டது', '✅ Commission ' + v + '% saved')); };
  document.querySelectorAll('.commEditBtn').forEach(btn => btn.onclick = () => {
    const oldAmt = Number(btn.dataset.amt || 0);
    const v = prompt(L('புதிய தரகு தொகை ₹ (இப்போது ₹' + oldAmt + ')', 'New commission amount ₹ (now ₹' + oldAmt + ')'), oldAmt);
    if (v == null) return;
    const newAmt = Math.round(Number(v));
    if (!isFinite(newAmt) || newAmt < 0) return alert(L('சரியான தொகை போடுங்கள்', 'Enter a valid amount'));
    if (newAmt === oldAmt) return;
    const diff = newAmt - oldAmt;
    if (!confirm(L('தரகு ₹' + oldAmt + ' → ₹' + newAmt + ' ஆக மாறும். ஓட்டுநர் பணப்பையில் ' + (diff > 0 ? '₹' + diff + ' கூடுதலாகக் குறையும்' : '₹' + (-diff) + ' திரும்ப வரும்') + '. உறுதியா?', 'Commission changes ₹' + oldAmt + ' → ₹' + newAmt + '. Driver wallet ' + (diff > 0 ? 'loses ₹' + diff + ' more' : 'gets ₹' + (-diff) + ' back') + '. Confirm?'))) return;
    adminAction(btn, async () => api('/api/admin/commission-edit', { body: { bookingId: btn.dataset.id, amount: newAmt } }, 'admin'),
      L('✅ தரகு திருத்தப்பட்டது — பணப்பை சரியாகிவிட்டது', '✅ Commission edited — wallet settled'));
  });
  // Admin trip view: pickup/drop/cab markers separate, like customer/driver
  const admFocus = adminBookingDetailId ? (adminState?.bookings || []).find(x => String(x.id) === String(adminBookingDetailId)) : null;
  if (admFocus && admFocus.pickupLat != null) setMarker('pickup', { lat: admFocus.pickupLat, lng: admFocus.pickupLng }, '🟢 ' + L('ஏறும் இடம்', 'Pickup point') + ': ' + admFocus.pickup);
  if (admFocus && admFocus.dropLat != null) setMarker('drop', { lat: admFocus.dropLat, lng: admFocus.dropLng }, '🔴 ' + L('இறங்கும் இடம்', 'Drop / end point') + ': ' + admFocus.drop);
  if (admFocus?.driver?.lat != null && driverFreshOnMap(admFocus.driver)) setMarker('cab', { lat: admFocus.driver.lat, lng: admFocus.driver.lng }, '🚕 ' + L('வாகனம்', 'Cab') + ': ' + (admFocus.driver.name || '') + ' · ' + carTypeLabel(admFocus.driver.carType || 'Sedan'), { car: admFocus.driver.carType || 'Sedan' }); else removeMarker('cab');
  if (!admFocus && view === 'admin') { removeMarker('pickup'); removeMarker('drop'); removeMarker('cab'); }
  document.querySelectorAll('[data-edit-driver]').forEach(b => b.onclick = async () => { clearAdminEditCache(); adminEditDriverId = b.dataset.editDriver; adminDocsCacheMerge(); drawAdmin(); window.scrollTo(0, 0);
    // Admin list has doc metadata only; fetch full images for this driver
    // and cache them by driver id so refreshes re-merge instead of losing them.
    const wantId = String(adminEditDriverId);
    const docsCap = ytSessionCapture('admin');
    try { const r = await api('/api/admin/driver-docs', { body: { driverId: wantId } }, 'admin');
      if (!ytSessionStill('admin', docsCap)) return; // no doc cache/redraw after logout/switch
      if (r && r.driver && String(r.driver.id) === wantId) {
        adminDocsCacheStore(r.driver); adminDocsCacheMerge();
        if (String(adminEditDriverId) === wantId) drawAdmin();
      } } catch {} });
  document.querySelectorAll('[data-edit-customer]').forEach(b => b.onclick = () => { clearAdminEditCache(); adminEditCustomerId = b.dataset.editCustomer; drawAdmin(); window.scrollTo(0, 0); });
  const acpBack = $('#acpBack'); if (acpBack) acpBack.onclick = () => { clearAdminEditCache(); adminEditCustomerId = ''; drawAdmin(); };
  const acpSave = $('#acpSaveBtn'); if (acpSave) acpSave.onclick = () => { if ($('#acpPass').value && newPasswordBad($('#acpPass').value, 6)) { showModal(`<h3>⚠️ ${L('முடியவில்லை','Could not do it')}</h3><p>${newPasswordMsg(6)}</p>`); return; } return adminAction(acpSave, async () => {
    const acpCap = ytSessionCapture('admin'), acpId = adminEditCustomerId;
    const r = await api('/api/admin/customer-profile-update', { body: { customerId: acpId, name: $('#acpName').value.trim(), phone: $('#acpPhone').value.trim(), password: $('#acpPass').value } }, 'admin');
    if (!ytSessionStill('admin', acpCap)) return r;
    clearAdminEditCache(); if (adminEditCustomerId === acpId) adminEditCustomerId = ''; return r;
  }, L('✅ வாடிக்கையாளர் சுயவிவரம் சேமிக்கப்பட்டது', '✅ Customer profile saved')); };
  const acpBlock = $('#acpBlockBtn'); if (acpBlock) acpBlock.onclick = () => {
    if (!confirm(L('இந்த வாடிக்கையாளரைத் தடுக்கவா? அவர் login செய்ய முடியாது, இப்போதைய login-ம் நின்றுவிடும்.', 'Block this customer? They cannot login and their current session stops.'))) return;
    adminAction(acpBlock, async () => { const acpCap = ytSessionCapture('admin'); const r = await api('/api/admin/customer-block', { body: { customerId: adminEditCustomerId } }, 'admin'); if (ytSessionStill('admin', acpCap)) clearAdminEditCache(); return r; },
      L('⛔ வாடிக்கையாளர் தடுக்கப்பட்டார்', '⛔ Customer blocked')); };
  const acpUnblock = $('#acpUnblockBtn'); if (acpUnblock) acpUnblock.onclick = () => {
    if (!confirm(L('தடையை நீக்கவா? அவர் மீண்டும் login செய்யலாம்.', 'Unblock this customer? They can login again.'))) return;
    adminAction(acpUnblock, async () => { const acpCap = ytSessionCapture('admin'); const r = await api('/api/admin/customer-unblock', { body: { customerId: adminEditCustomerId } }, 'admin'); if (ytSessionStill('admin', acpCap)) clearAdminEditCache(); return r; },
      L('✅ தடை நீக்கப்பட்டது', '✅ Customer unblocked')); };
  const acpRemove = $('#acpRemoveBtn'); if (acpRemove) acpRemove.onclick = () => {
    if (!confirm(L('இந்த வாடிக்கையாளர் கணக்கை நீக்கவா? கணக்கு போய்விடும், login நின்றுவிடும். பழைய பயண வரலாறு நிர்வாகியிடம் இருக்கும்.', 'Remove this customer account? The account and its login are deleted. Past trip history stays with Admin.'))) return;
    if (!confirm(L('உறுதியாக நீக்கவா? இதைத் திரும்பப் பெற முடியாது.', 'Really remove? This cannot be undone.'))) return;
    adminAction(acpRemove, async () => { const acpCap = ytSessionCapture('admin'), acpId = adminEditCustomerId; const r = await api('/api/admin/customer-remove', { body: { customerId: acpId } }, 'admin'); if (ytSessionStill('admin', acpCap)) { clearAdminEditCache(); if (adminEditCustomerId === acpId) adminEditCustomerId = ''; } return r; },
      L('🗑 வாடிக்கையாளர் நீக்கப்பட்டார்', '🗑 Customer removed')); };
  document.querySelectorAll('[data-locate-driver]').forEach(b => b.onclick = e => { e.stopPropagation(); focusAdminDriver(b.dataset.locateDriver); });
  const showAll = $('#adminShowAll'); if (showAll) showAll.onclick = () => { adminFocusDriverId = ''; mapUserInteracted = false; hideMapRecenterBtn(); drawAdmin(); const m = $('#map'); if (m) m.scrollIntoView({ behavior: 'smooth', block: 'start' }); }; // final68 explicit show-all refits
  const adpBack = $('#adpBack'); if (adpBack) adpBack.onclick = () => { clearAdminEditCache(); adminEditDriverId = ''; drawAdmin(); };
  const adpSave = $('#adpSaveBtn'); if (adpSave) adpSave.onclick = async () => {
    const body = { driverId: adminEditDriverId, name: $('#adpName').value.trim(), phone: $('#adpPhone').value.trim(), password: $('#adpPass').value,
      vehicleNo: $('#adpVeh').value.trim(), carModel: $('#adpModel').value.trim(), carType: $('#adpType').value, status: $('#adpStatus').value,
      walletAdjust: $('#adpWalletAmt').value.trim(), walletNote: $('#adpWalletNote').value.trim() };
    const bad = !body.name || !body.vehicleNo ? L('பெயர், வாகன எண் வேண்டும்.', 'Name and vehicle number required.')
      : body.phone.replace(/\D/g, '').length < 10 ? L('சரியான கைபேசி எண்ணைக் கொடுங்கள் (10 இலக்கம்).', 'Enter a valid mobile number (10 digits).')
      : body.password && newPasswordBad(body.password) ? newPasswordMsg()
      : body.walletAdjust && !Number(body.walletAdjust) ? L('பணப்பை சரிசெய்யும் தொகை சரியில்லை (+500 / -100 போல).', 'Wallet adjust must be a number (like +500 / -100).') : '';
    if (bad) { showModal(`<h3>⚠️ ${L('முடியவில்லை','Could not do it')}</h3><p>${bad}</p><p class="muted">${L('படிவம் அப்படியே உள்ளது — சரி செய்து மீண்டும் சேமியுங்கள்.','The form is kept as-is — fix it and save again.')}</p>`); return; }
    const adpCap = ytSessionCapture('admin'); // final68 A's driver docs never submit under B admin
    try {
      body.photo = await fileToDataUrl($('#adpPhoto')); if (!ytSessionStill('admin', adpCap)) return;
      body.vehiclePhoto = await fileToDataUrl($('#adpVehPhoto')); if (!ytSessionStill('admin', adpCap)) return;
      body.docs = {};
      for (const k of ['licence','rc','permit','insurance','pollution']) { body.docs[k] = { img: await fileToDataUrl($('#adDoc_' + k)), expiry: $('#adExp_' + k).value }; if (!ytSessionStill('admin', adpCap)) return; }
    } catch (e) { if (ytSessionStill('admin', adpCap)) alert(e.message); return; }
    adminAction(adpSave, async () => {
      const r = await api('/api/admin/driver-profile-update', { body }, 'admin');
      if (ytSessionStill('admin', adpCap)) { clearAdminEditCache(); adminEditDriverId = ''; } // back to list on success
      return r;
    }, L('✅ ஓட்டுநர் சுயவிவரம் சேமிக்கப்பட்டது', '✅ Driver profile saved'));
  };
  const adpRemove = $('#adpRemoveBtn'); if (adpRemove) adpRemove.onclick = async () => {
    const d = (adminState?.drivers || []).find(x => String(x.id) === String(adminEditDriverId));
    const nm = d ? d.name : '';
    if (!confirm(L(`ஓட்டுநர் ${nm}-ஐ நீக்கவா? அவர் login செய்ய முடியாது. பணப்பை இருப்பு ${money(d?.walletBalance ?? 0)}. பழைய பயண வரலாறு இருக்கும்.`, `Remove driver ${nm}? They will not be able to login. Wallet balance ${money(d?.walletBalance ?? 0)}. Trip history stays.`))) return;
    if (!confirm(L('உறுதியா? இதை மாற்ற முடியாது.', 'Are you sure? This cannot be undone.'))) return;
    adminAction(adpRemove, async () => {
      const adpCap = ytSessionCapture('admin'), adpId = adminEditDriverId;
      const r = await api('/api/admin/driver-remove', { body: { driverId: adpId } }, 'admin');
      if (ytSessionStill('admin', adpCap)) { clearAdminEditCache(); if (adminEditDriverId === adpId) adminEditDriverId = ''; }
      return r;
    }, L('✅ ஓட்டுநர் நீக்கப்பட்டார்', '✅ Driver removed'));
  };
  document.querySelectorAll('.drvStatus').forEach(b => b.onclick = () => adminAction(b,
    async () => { const statusCap = ytSessionCapture('admin'); try { return await api('/api/admin/driver-status', { body: { driverId: b.dataset.id, status: b.dataset.st } }, 'admin'); } catch (e) { if (e.status === 409 && ytSessionStill('admin', statusCap) && confirm(L('ஆவணங்கள் முழுமையாக இல்லை. இருந்தாலும் ஒப்புதல் கொடுக்கவா?', 'Documents are incomplete. Approve anyway?'))) return api('/api/admin/driver-status', { body: { driverId: b.dataset.id, status: b.dataset.st, confirmDocsMissing: true } }, 'admin'); throw e; } },
    b.dataset.st === 'approved' ? L('✅ ஓட்டுநருக்கு ஒப்புதல் கொடுக்கப்பட்டது', '✅ Driver approved') : L('✅ ஓட்டுநர் தடுக்கப்பட்டார்', '✅ Driver blocked')));
  document.querySelectorAll('.assignBtn').forEach(b => b.onclick = () => {
    const sel = $('#asg_' + b.dataset.id);
    if (!sel || !sel.value) { showModal(`<h3>⚠️ ${L('முடியவில்லை', 'Could not do it')}</h3><p>${L('அமர்த்த ஒப்புதல் பெற்ற ஓட்டுநர் யாரும் இல்லை / தேர்ந்தெடுக்கவில்லை.', 'No approved driver to assign / none selected.')}</p>`); return; }
    adminAction(b, () => api('/api/admin/assign', { body: { bookingId: b.dataset.id, driverId: sel.value } }, 'admin'), L('✅ ஓட்டுநர் அமர்த்தப்பட்டார்', '✅ Driver assigned'));
  });
  document.querySelectorAll('.adjBtn').forEach(b => b.onclick = () => {
    const amtEl = document.querySelector('.adjAmt[data-id="' + b.dataset.id + '"]');
    const noteEl = document.querySelector('.adjNote[data-id="' + b.dataset.id + '"]');
    if (!amtEl.value.trim() || !Number(amtEl.value)) { showModal(`<h3>⚠️ ${L('முடியவில்லை', 'Could not do it')}</h3><p>${L('சரிசெய்யும் தொகையைக் கொடுங்கள் (+500 / -100 போல).', 'Enter the adjust amount (like +500 / -100).')}</p><p class="muted">${L('படிவம் அப்படியே உள்ளது.', 'The form is kept as-is.')}</p>`); return; }
    adminAction(b, () => api('/api/admin/wallet-adjust', { body: { driverId: b.dataset.id, amount: amtEl.value, note: noteEl.value } }, 'admin'),
      L('✅ பணப்பை சரிசெய்யப்பட்டது', '✅ Wallet adjusted'), ['adjAmt:' + b.dataset.id, 'adjNote:' + b.dataset.id]);
  });
  document.querySelectorAll('.restartBtn').forEach(b => b.onclick = () => adminAction(b,
    () => api('/api/admin/restart-dispatch', { body: { bookingId: b.dataset.id } }, 'admin'), L('✅ மீண்டும் தேடல் தொடங்கியது', '✅ Dispatch restarted')));
  document.querySelectorAll('.billBtn').forEach(b => b.onclick = e => { e.stopPropagation(); downloadBill(s.bookings.find(x => String(x.id) === String(b.dataset.id)), 'admin'); });
  document.querySelectorAll('.bookingOpenBtn').forEach(b => b.onclick = e => { e.stopPropagation(); clearAdminEditCache(); adminBookingDetailId = b.dataset.id; drawAdmin(); window.scrollTo(0, 0); });
  document.querySelectorAll('[data-booking-open]').forEach(card => card.onclick = e => { if (e.target.closest('button,select,input,a')) return; clearAdminEditCache(); adminBookingDetailId = card.dataset.bookingOpen; drawAdmin(); window.scrollTo(0, 0); });
  const bkBack = $('#bkBack'); if (bkBack) bkBack.onclick = () => { clearAdminEditCache(); adminBookingDetailId = ''; drawAdmin(); };
  const bkBill = $('#bkBill'); if (bkBill) bkBill.onclick = () => downloadBill(s.bookings.find(x => String(x.id) === String(adminBookingDetailId)), 'admin');
  const bkSave = $('#bkSave'); if (bkSave) bkSave.onclick = () => {
    const body = { bookingId: adminBookingDetailId, pickup: $('#bkPickup').value.trim(), drop: $('#bkDrop').value.trim(), km: $('#bkKm').value };
    if ($('#bkWait')) { body.waitingHrs = $('#bkWait').value; body.toll = $('#bkToll').value; body.parking = $('#bkPark').value; Object.assign(body, tollParkFlagsRead('bkTp')); }
    adminAction(bkSave, () => api('/api/admin/booking-update', { body }, 'admin'), L('✅ முன்பதிவு திருத்தப்பட்டது', '✅ Booking updated'));
  };
  const bkDelete = $('#bkDelete'); if (bkDelete) bkDelete.onclick = () => {
    if (!confirm(L('இந்த முன்பதிவை நீக்கவா? தரகு பிடித்திருந்தால் பணப்பைக்குத் திரும்ப வரும். நீக்கினால் திரும்ப வராது.', 'Delete this booking? Any deducted commission will be refunded to the driver wallet. This cannot be undone.'))) return;
    adminAction(bkDelete, async () => { const delCap = ytSessionCapture('admin'); const delId = adminBookingDetailId; await api('/api/admin/delete-booking', { body: { bookingId: delId } }, 'admin'); if (!ytSessionStill('admin', delCap)) return; purgeDeletedBooking(delId); drawAdmin(); }, L('✅ முன்பதிவு நீக்கப்பட்டது', '✅ Booking deleted'));
  };
  document.querySelectorAll('.delBookingBtn').forEach(b => b.onclick = () => {
    const bk = s.bookings.find(x => String(x.id) === String(b.dataset.id));
    const msg = L(`இந்த முன்பதிவை நீக்கவா?\n${bk ? bk.pickup + ' → ' + bk.drop : ''}\nஓட்டுநர், வாடிக்கையாளர் பக்கத்திலும் நீங்கும். தரகு பிடித்திருந்தால் பணப்பைக்குத் திரும்ப வரும்.\nநீக்கினால் திரும்ப வராது.`,
      `Delete this booking?\n${bk ? bk.pickup + ' → ' + bk.drop : ''}\nIt will also be removed for the driver and customer. Any deducted commission will be refunded to the driver wallet.\nThis cannot be undone.`);
    if (!confirm(msg)) return;
    adminAction(b, async () => { const delCap = ytSessionCapture('admin'); await api('/api/admin/delete-booking', { body: { bookingId: b.dataset.id } }, 'admin'); if (!ytSessionStill('admin', delCap)) return; purgeDeletedBooking(b.dataset.id); drawAdmin(); },
      L('✅ முன்பதிவு நீக்கப்பட்டது', '✅ Booking deleted'));
  });
  const add = $('#adAdd'); if (add) add.onclick = async () => {
    const vehicleNo = $('#adVeh').value.trim(), carType = $('#adType')?.value || 'Sedan', carModel = $('#adModel')?.value.trim() || '';
    const body = { name: $('#adName').value.trim(), phone: $('#adPhone').value.trim(), password: $('#adPass').value,
      vehicleNo, carType, carModel, vehicle: { vehicleNo, carType, carModel } };
    const bad = !body.name ? L('ஓட்டுநர் பெயரைக் கொடுங்கள்.', 'Enter the driver name.') : body.phone.replace(/\D/g, '').length < 10 ? L('சரியான கைபேசி எண்ணைக் கொடுங்கள் (10 இலக்கம்).', 'Enter a valid mobile number (10 digits).') : newPasswordBad(body.password) ? newPasswordMsg() : !vehicleNo ? L('வாகன எண்ணைக் கொடுங்கள்.', 'Enter the vehicle number.') : '';
    if (bad) { showModal(`<h3>⚠️ ${L('முடியவில்லை', 'Could not do it')}</h3><p>${bad}</p><p class="muted">${L('படிவம் அப்படியே உள்ளது — சரி செய்து மீண்டும் சேருங்கள்.', 'The form is kept as-is — fix it and add again.')}</p>`); return; }
    const addCap = ytSessionCapture('admin'); // final68
    try {
      body.docs = {};
      for (const k of ['licence','rc','permit','insurance','pollution']) {
        body.docs[k] = { img: await fileToDataUrl($('#adNewDoc_' + k)), expiry: $('#adNewExp_' + k)?.value || '' };
        if (!ytSessionStill('admin', addCap)) return;
      }
    } catch (e) { if (ytSessionStill('admin', addCap)) alert(e.message); return; }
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
    .replace(/[\uFE0F\u20E3]/g, '') // final68 keycap digits 9️⃣8️⃣… -> 98… (phone checks then match)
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
  // Reduced-price offer paraphrases in any wording.
  if (/\b(price|fare|charge|amount|total)\b[^.!?\n]{0,30}\b(reduced|reduction|cut|lowered|less|kammi|kurai\w*)\b[^.!?\n]{0,30}(₹|rs\.?|rupees?)?\s*\d+/i.test(norm)) return true;
  if (/\b(reduced|reduction|price\s*cut|fare\s*cut|lowered)\b[^.!?\n]{0,30}(by\s+)?(₹|rs\.?|rupees?)?\s*\d+/i.test(norm)) return true;
  if (/(₹|rs\.?|rupees?)\s*\d+\s+(less|kammi|kurai\w*)\b/i.test(norm)) return true;
  if (/\b\d+\s*(rupees?|rs\.?)\s+(less|kammi|kurai\w*)\b/i.test(norm)) return true;
  // --- allowed public facts stripped before rate checks ---
  // final69 strip-span bypass fix: the filler between an allowed-fact
  // anchor and its amount is TEMPERED — it can never swallow a %, a
  // rupee amount, a digit or a leak word. Before, "Drop Taxi 5%
  // deduction, only over 50 km" / "First 5 km 5% off ₹100" /
  // "Waiting 5% ₹70 per hour" had the leak inside the stripped span
  // and passed every later check.
  const stripFill = '(?:(?![%₹\\d]|commission|deduct|discount|offer|\\boff\\b|per\\s*km|paise|percent|சதவீதம்|தரகு|சலுகை|தள்ளுபடி)[^.!?\\n])';
  const stripped = norm
    .replace(new RegExp('(first\\s*5\\s*km|முதல்\\s*5\\s*(km|கி\\.?மீ\\.?|கிலோ\\s*மீட்டர்|கிமீ))' + stripFill + '{0,40}(₹|rs\\.?|ரூபாய்|rupees?)?\\s*100\\b', 'gi'), ' ')
    .replace(new RegExp('(₹|rs\\.?|ரூபாய்|rupees?)?\\s*100\\b' + stripFill + '{0,40}(first\\s*5\\s*km|முதல்\\s*5)', 'gi'), ' ')
    .replace(new RegExp('(waiting|காத்திருப்பு)' + stripFill + '{0,50}(₹|rs\\.?|rupees?)?\\s*70\\b', 'gi'), ' ')
    .replace(new RegExp('(₹|rs\\.?|rupees?)?\\s*70\\b' + stripFill + '{0,40}(waiting|per\\s*hour|\\/\\s*hour|மணி)', 'gi'), ' ')
    // final68 legit Drop allowance stripped before ALL radius/rate checks
    .replace(new RegExp('\\b(drop\\s*taxi|drop|one[-\\s]?way)\\b' + stripFill + '{0,40}\\b(over|above|more\\s+than|beyond|only\\s+over)\\s*(50|fifty)[\\s-]*(km|kilomet\\w*)\\b', 'gi'), ' ')
    .replace(new RegExp('\\b(over|above|more\\s+than)\\s*(50|fifty)[\\s-]*(km|kilomet\\w*)' + stripFill + '{0,40}\\b(drop|one[-\\s]?way)\\b', 'gi'), ' ')
    .replace(new RegExp('(ஒரு\\s*வழி|டிராப்)' + stripFill + '{0,40}50\\s*(கிமீ|கி\\.?மீ\\.?|km)' + stripFill + '{0,20}மேல்', 'g'), ' ')
    .replace(new RegExp('50\\s*(கிமீ|கி\\.?மீ\\.?|km)' + stripFill + '{0,20}மேல்' + stripFill + '{0,40}(ஒரு\\s*வழி|டிராப்)', 'g'), ' ')
    // final74 Tanglish legit public facts (drop/round over 50, waiting)
    .replace(new RegExp('\\b(drop\\s*taxi|drop|round\\s*trip)\\b' + stripFill + '{0,40}\\b50\\s*(km|kilomet\\w*)\\s*(ku\\s*)?mela\\b' + stripFill + '{0,40}(waiting\\s*free|free\\s*waiting|dhaan|dhan|varum|illa)?', 'gi'), ' ')
    .replace(new RegExp('\\b50\\s*(km|kilomet\\w*)\\s*(ku\\s*)?mela\\b' + stripFill + '{0,40}\\b(drop|round\\s*trip)\\b' + stripFill + '{0,30}(waiting\\s*free|free)?', 'gi'), ' ')
    .replace(new RegExp('\\b(round\\s*trip|drop)\\b' + stripFill + '{0,30}\\bfirst\\s*1\\s*hour\\b' + stripFill + '{0,20}\\bwaiting\\s*free\\b', 'gi'), ' ');
  const wordNum = '((?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[-\\s](?:one|two|three|four|five|six|seven|eight|nine)|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)';
  // --- percent: block %/percent/சதவீதம் unless it is only the allowed
  // first5/waiting facts (which never carry a percent) ---
  if (/%|percent|percentage|pct\b|sathaveetham|sathavitham|சதவீதம்|சதவிகிதம்/i.test(norm)) return true; // final69 unstripped + Tanglish percent
  if (new RegExp('\\b' + wordNum + '\\s+(percent|percentage)\\b', 'i').test(norm)) return true;
  // --- commission + synonyms (share/gives/goes/keeps/net/gateway/Tamil) ---
  if (/(commission|தரகு|gateway\s*(fee|charge|deduction|deduct\w*|cut)|payment\s*gateway)/i.test(r)) return true;
  // final75: fare=km x slab, fleet count, every-100 split
  if (/\b(fare|charge|amount)\b[^.!?\n]{0,30}\b(\d{1,3})\s*(times|x|\*)\s*(the\s+)?(km|kilomet)/i.test(stripped)) return true;
  if (/\b(km|kilomet\w*)\s*(x|\*|times)\s*(13|14|15|20|30)\b/i.test(stripped)) return true;
  if (/\bfleet\b[^.!?\n]{0,25}\b(size|has|is|:|=)?\s*\d{1,4}\b/i.test(stripped)) return true;
  if (/\b(every|each|for every)\s*(100|hundred)\b[^.!?\n]{0,40}\b(goes|keeps|takes|gets|share|split|us|company|platform)\b/i.test(stripped)) return true;
  // Percent paraphrases without the word percent.
  if (new RegExp('\\b(\\d+(\\.\\d+)?|' + wordNum + '(?:[\\s-]' + wordNum + ')?)\\s+(per|in|for)\\s+(every\\s+)?(hundred|100)\\b', 'i').test(stripped)) return true;
  // Ratio split forms.
  if (/\b\d{1,3}\s*[:/]\s*\d{1,3}\b[^.!?\n]{0,30}\b(split|share|driver|company|owner|platform|fare)\b/i.test(stripped)) return true;
  if (/\b(split|share|ratio)\b[^.!?\n]{0,30}\b\d{1,3}\s*[:/]\s*\d{1,3}\b/i.test(stripped)) return true;
  // A bare ratio summing to a hundred is a split even without context.
  for (const m of stripped.matchAll(/\b(\d{1,3})\s*[:/]\s*(\d{1,3})\b/g)) {
    if (Number(m[1]) + Number(m[2]) === 100) return true;
  }
  // Tanglish party-share forms.
  // (a lone party+ku+number is already a share claim, no legit Help use)
  if (/\b(driver|company|owner|platform|yt\s*cabs)\s*-?\s*(ku|kku|க்கு)\s*(₹|rs\.?|rupees?)?\s*\d{1,3}\b/i.test(stripped)) return true;
  if (/\b\d{1,3}\s*(₹|rs\.?|rupees?)?\s*(driver|company|owner|platform)\s*-?\s*(ku|kku|க்கு)\b/i.test(stripped)) return true;
  // spelled/Tanglish amounts to a party, and bare paired party amounts
  if (new RegExp('\\b(driver|company|owner|platform)\\s*-?\\s*(ku|kku)\\b[^.!?\\n]{0,20}\\b(' + wordNum + '|thonnooru|thombadhu|aimbadhu|arubadhu|ezhubadhu|enbadhu|muppadhu|naapadhu|irubadhu|pathu|anju|aaru|ezhu|ettu|ombadhu)\\b', 'i').test(stripped)) return true;
  if (new RegExp('\\b(' + wordNum + ')\\s+(to|for)\\s+(the\\s+)?(driver|company|owner|platform)\\b', 'i').test(stripped)
      && new RegExp('\\b(' + wordNum + '|\\d{1,3})\\s+(to|for)\\s+(the\\s+)?(driver|company|owner|platform)\\b[^.!?\\n]{0,40}\\b(' + wordNum + '|\\d{1,3})\\s+(to|for)\\s+(the\\s+)?(driver|company|owner|platform)\\b', 'i').test(stripped)) return true;
  const partyAmts = [...stripped.matchAll(/\b(driver|company|owner|platform)\b[^.!?\n]{0,15}?\b(\d{1,3})\b/gi)];
  if (partyAmts.length >= 2 && new Set(partyAmts.map(m => m[1].toLowerCase())).size >= 2
      && partyAmts.slice(0, 2).reduce((a, m) => a + Number(m[2]), 0) === 100) return true;
  if (/\b(split|share|piri\w*)\b[^.!?\n]{0,30}\b\d{1,3}\s*-\s*\d{1,3}\b/i.test(stripped)) return true;
  for (const m of stripped.matchAll(/\b(\d{1,3})\s*-\s*(\d{1,3})\b/g)) {
    if (Number(m[1]) + Number(m[2]) === 100 && /\b(driver|company|owner|platform|split|share|fare)\b/i.test(stripped)) return true;
  }
  // Paired party clauses (a lone cash instruction stays allowed).
  const toParty = stripped.match(new RegExp('\\b(\\d{1,3}|' + wordNum + '(?:[\\s-]' + wordNum + ')?)\\s+(to|for)\\s+(the\\s+)?(driver|company|owner|platform)\\b', 'gi')) || [];
  if (toParty.length >= 2) return true;
  if (toParty.length === 1 && /\b(split|share|rest|remaining|balance|out of|per hundred)\b/i.test(stripped)) return true;
  // Paired party-gets clauses (lone amounts allowed).
  const getsParty = stripped.match(/\b(driver|company|owner|platform)\b[^.!?\n]{0,20}\b(gets?|keeps?|receives?|takes?|earns?)\s+(₹|rs\.?|rupees?)?\s*\d{1,3}\b/gi) || [];
  if (getsParty.length >= 2) return true;
  // gateway/payment deduction wording without a percent figure
  if (/\bgateway\b[^.!?\n]{0,30}\b(deduct\w*|cut|charge\w*|fee|takes?|keeps?)\b/i.test(stripped)) return true;
  if (/\b(deduction|deducted|deducts)\b[^.!?\n]{0,30}\b(fare|driver|gateway|payment|online|trip)\b/i.test(stripped)) return true;
  if (/\b(fare|driver|gateway|payment|online)\b[^.!?\n]{0,30}\b(deduction|deducted|deducts)\b/i.test(stripped)) return true;
  if (/\b(payment|online|gateway)\s+(charge|fee|deduction|cut)\b/i.test(stripped)) return true;
  if (/\b(company|owner|proprietor|platform|yt\s*cabs|driver)\b[^.!?\n]{0,40}\b(share|keeps?|gets?|takes?|deducts?|cuts?|earns?|receives?|retains?|withholds?|holds?\s+back)\b/i.test(stripped)) return true;
  if (/\b(share|keeps?|gets?|takes?|deducts?|cuts?|retains?|withholds?)\b[^.!?\n]{0,40}(₹|rs\.?|rupees?|\d+\s*(%|percent)|of\s+(the\s+)?fare|from\s+(the\s+)?(fare|driver|trip)|out\s+of\s+(100|hundred))/i.test(stripped)) return true;
  // Percent-in-words party shares.
  if (new RegExp('\\b(\\d{1,3}|' + wordNum + '(?:[\\s-]' + wordNum + ')?)\\s+out\\s+of\\s+(100|hundred)\\b[^.!?\\n]{0,40}\\b(driver|company|owner|platform|fare|share|retain|keep|get|goes|given)\\b', 'i').test(stripped)) return true;
  if (new RegExp('\\b(driver|company|owner|platform|retain|retains|keep|keeps|share)\\b[^.!?\\n]{0,40}\\b(\\d{1,3}|' + wordNum + ')\\s+out\\s+of\\s+(100|hundred)\\b', 'i').test(stripped)) return true;
  if (/\b(goes|given|paid|sent|transferred)\s+to\s+(the\s+)?(driver|company|owner|platform)\b[^.!?\n]{0,30}(₹|rs\.?|rupees?|\d|net|after)/i.test(stripped)) return true;
  if (/\b(driver\s*net|net\s*(amount|pay|payout|to\s+driver)|payout\s*(pending|amount)?\s*(₹|rs\.?|\d))/i.test(stripped)) return true;
  if (/(எடுக்கும்|எடுத்துக்கொள்ளும்|வைத்துக்கொள்ளும்|குறைக்கும்|பங்கு|செல்லும்|கிடைக்கும்|நிகர|பிடித்தம்)[^.!?\n]{0,40}(₹|\d|தரகு|ஓட்டுநர்|நிறுவனம்)/.test(stripped)) return true;
  if (/(ஓட்டுநர|நிறுவனம்|உரிமையாளர்)[^.!?\n]{0,40}(பங்கு|செல்லும்|கிடைக்கும்|நிகர|பிடித்தம்)/.test(stripped)) return true;
  if (/(owner|proprietor|உரிமையாளர்)\b[^.!?\n]{0,30}(name|phone|number|mobile|contact|பெயர்|எண்|கைபேசி)/i.test(r)) return true; // generic, no hardcoded name
  if (/(personal|private)\s+(number|phone|mobile)/i.test(r)) return true;
  // final65 proprietor-name paraphrases: "proprietor is Mr Kumar",
  // "owned/operated/run by Kumar" (proper-name shape; "run by YT Cabs"
  // and "owner is responsible" stay allowed). No name is hardcoded.
  if (/\b([Pp]roprietor|[Oo]wner|[Ff]ounder)\s*(is|:|-|–|named|called)\s*([Mm]r\.?|[Mm]rs\.?|[Mm]s\.?|[Ss]hri|[Ss]ri|[Tt]hiru)?\s*[A-Z][a-z]{2,}/.test(r)) return true;
  if (/\b([Oo]wned|[Oo]perated|[Rr]un)(\s+and\s+(operated|run))?\s+by\s+([Mm]r\.?|[Mm]rs\.?|[Mm]s\.?|[Ss]hri|[Ss]ri|[Tt]hiru)?\s*[A-Z][a-z]{2,}/.test(r)) return true;
  if (/\b([Pp]roprietor|[Oo]wner|[Ff]ounder)\s+([Mm]r\.?|[Mm]rs\.?|[Mm]s\.?|[Ss]hri|[Ss]ri|[Tt]hiru)?\s*[A-Z][a-z]{2,}/.test(r)) return true;
  // final65 office-address paraphrases: public site shows no address;
  // Help is the contact route. "office hours" stays allowed.
  if (/\b(registered\s+office|head\s+office|office|shop|headquarters)\s+(address|is\s+at|is\s+in|is\s+located|located\s+(at|in)|at|:)/i.test(r)) return true;
  if (/\b(office|shop|headquarters)\s+(in|at)\s+[A-Z][a-z]{2,}/.test(r)) return true;
  if (/\b\d{1,4}\s*,?\s+[A-Z][a-z]+\s+(Road|Street|Nagar|Layout)\b/.test(r)) return true; // "12 Main Road"
  if (/\b(address\s+is|address\s*:|door\s*(no|number)\b|plot\s*(no|number)\b)/i.test(r)) return true;
  if (/\b(address|office|street|road|nagar|layout|karur|tamil\s*nadu)\b[^.!?\n]{0,40}\b[1-9]\d{5}\b/i.test(norm)) return true; // pincode with address context
  if (/\b[1-9]\d{5}\b[^.!?\n]{0,40}\b(address|office|street|road|nagar|layout|karur|tamil\s*nadu)\b/i.test(norm)) return true;
  // final66 bare forms: a standalone 6-digit pincode, a bare street
  // address (any case), or a bare owner/proprietor name (any case,
  // incl. Tanglish "owner peru Kumar") has no legit Help use — the
  // public site shows no name/address/pincode. Generic patterns only.
  if (/\b[1-9]\d{5}\b/.test(norm)) return true; // bare pincode
  if (/\b\d{1,4}\s*,?\s*(?!km\b|kilomet)[a-z]{3,}\s+(road|street|nagar|layout|avenue|lane|cross|main\s+road)\b/i.test(r)) return true;
  if (/\b[a-z][a-z]+\s+(road|street|nagar|layout)\s*,\s*[a-z][a-z]+\b/i.test(r)
      && /\b(office|address|located|visit|reach|near|at)\b/i.test(r)) return true;
  if (/\b(owner|proprietor|founder|urimaiyalar|sonthakkaran|sontakkaran)\s*(peru|name\s+is|is|:|-|named|called)?\s*(mr\.?|mrs\.?|ms\.?|shri|sri|thiru)?\s*[a-z][a-z]{2,}\b/i.test(r)
      && !/\b(owner|proprietor|founder)\s+(is\s+)?(responsible|available|not|no|the|a|an|will|can|must|should|has|have|had|was|were|are|of|for|to|in|on|at|and|or|but|if|when|who|name|phone|number|contact|details?|information)\b/i.test(r)) return true;
  if (/\b[a-z][a-z]{2,}\s+(is\s+the\s+|is\s+)?(owner|proprietor|founder)\b/i.test(r)
      && !/\b(he|she|they|who|driver|company)\s+(is\s+the\s+|is\s+)?(owner|proprietor|founder)\b/i.test(r)) return true;
  if (/\b(owned|operated|run)(\s+and\s+(operated|run))?\s+by\s+(mr\.?|mrs\.?|ms\.?|shri|sri|thiru)?\s*[a-z][a-z]{2,}\b/i.test(r)
      && !/\b(owned|operated|run)(\s+and\s+(operated|run))?\s+by\s+(yt\s*cabs|the|our|us|drivers?|company|team)\b/i.test(r)) return true;
  // --- Availability-distance leak: that distance must never be
  // stated. Spelled-out forms block outright; the plain form blocks
  // only in a nearby/within context, so amount-free public trip-type
  // facts stay allowed.
  if (/\b50\s*(kilometres?|kilometers?|kms)\b/i.test(stripped)) return true; // final68 Drop allowance already stripped
  if (/\bfifty\s*(km|kilometres?|kilometers?|kms)\b/i.test(stripped)) return true; // final68 Drop allowance already stripped
  if (/ஐம்பது\s*(கிமீ|கி\.?மீ\.?|கி\s*மீ|கிலோ\s*மீட்டர்)/.test(stripped)) return true; // final68 Drop allowance already stripped
  // Same distance in metres/abbreviated forms. A short cab/pickup
  // distance in metres stays allowed.
  if (/\b50000\s*(metres?|meters?)\b/i.test(norm)) return true;
  if (/\b50000\s*m\b/i.test(norm)) return true;
  if (/\b50\s*,?\s*000\s*(m|metres?|meters?)\b/i.test(norm)) return true;
  if (/\bfifty\s+thousand\s*m\b/i.test(norm)) return true;
  if (/\bfifty\s+thousand\s*(metres?|meters?|m)\b/i.test(norm)) return true;
  if (/\b50\s+thousand\s*(metres?|meters?)\b/i.test(norm)) return true;
  if (/\b50k\s*(m|metres?|meters?)\b/i.test(norm)) return true;
  if (/\b(half\s+lakh|0\.5\s*lakh|arai\s+(latcham|laksham))\s*(m|metres?|meters?|km|kilomet\w*)?\b/i.test(norm)
      && /\b(m|metres?|meters?|km|kilomet|radius|within|around|pickup|away|distance)\b/i.test(norm)) return true;
  if (/\b50\s+thousand\s*m\b/i.test(norm)) return true;
  // radiusCtx is a plain string fed to RegExp, so its escapes must
  // be doubled or the context words never match.
  const radiusCtx = '(radius|range|within|inside|nearby|near\\s+by|around|up\\s+to|upto|less\\s+than|no\\s+more\\s+than|maximum|max|search\\s+area|service\\s+area|booking\\s+area|search\\s+within|available\\s+within|from\\s+(the\\s+)?(pickup|you|your)|of\\s+(the\\s+)?(pickup|you|your))';
  if (new RegExp('\\b' + radiusCtx + '[^.!?\\n]{0,30}\\b(50|fifty)\\s*(km|kilomet)', 'i').test(norm)) return true;
  if (new RegExp('\\b(50|fifty)[\\s-]*(km|kilomet\\w*)[^.!?\\n]{0,30}\\b' + radiusCtx + '\\b', 'i').test(norm)) return true;
  if (new RegExp('\\b' + radiusCtx + '[^.!?\\n]{0,30}\\b50000\\s*(metres?|meters?|m)\\b', 'i').test(norm)) return true;
  if (/\b50000\s*(metres?|meters?|m)\b[^.!?\n]{0,30}\b(radius|within|around|search|pickup)\b/i.test(norm)) return true;
  if (/(சுற்றளவு|சுற்றி|உள்ளே|உள்ள|அருகில்|வரை|தேடும்\s*பகுதி|ஏறும்\s*இடத்திலிருந்து)[^.!?\n]{0,30}50\s*(கிமீ|கி\.?மீ\.?|கி\s*மீ|கிலோ\s*மீட்டர்|km)/.test(norm)) return true;
  if (/50\s*(கிமீ|கி\.?மீ\.?|கி\s*மீ|கிலோ\s*மீட்டர்|km)(க்குள்|க்குள்ளே)?[^.!?\n]{0,30}(சுற்றளவு|சுற்றி|உள்ளே|உள்ள|அருகில்|வரை|தேடும்\s*பகுதி|ஏறும்\s*இடத்திலிருந்து)/.test(norm)) return true;
  if (/50\s*(கிமீ|கி\.?மீ\.?|கிலோ\s*மீட்டர்)க்குள்/.test(norm)) return true;
  // --- Per-distance rate constructions ---
  if (new RegExp('(₹|rs\\.?|rupees?)\\s*\\d+\\s*(\\/|per\\s+)?\\s*(km|kilomet)', 'i').test(stripped)) return true;
  if (new RegExp('\\b(\\d+|' + wordNum + ')\\s*(rupees?|rs\\.?)\\s*(\\/|per\\s+|a\\s+|each\\s+)?\\s*(km|kilomet)', 'i').test(stripped)) return true;
  if (new RegExp('\\b(\\d+|' + wordNum + ')\\s*(per\\s+km|\\/\\s*km|per\\s+kilomet|a\\s+kilomet)\\b', 'i').test(stripped)) return true;
  if (/\b(above|over|up\s*to|upto|below|under|within|between|from)\s*\d+\s*(km|kilomet)[^.!?\n]{0,40}(₹|rs\.?|rupees?)\s*\d+/i.test(stripped)) return true;
  if (/\b\d+\s*[-–]\s*\d+\s*(km|kilomet)[^.!?\n]{0,40}(₹|rs\.?|rupees?)?\s*\d+/i.test(stripped)) return true;
  if (/(₹|rs\.?|rupees?)\s*\d+[^.!?\n]{0,30}\b(for\s+each|per|a)\s*(km|kilomet)/i.test(stripped)) return true;
  // Amount-for-one-distance forms.
  if (new RegExp('\\b(\\d+|' + wordNum + ')\\s*(rupees?|rs\\.?)?\\s+for\\s+(1|one|each|every|a)\\s*(km|kilomet)', 'i').test(stripped)) return true;
  if (/(₹|rs\.?|rupees?)\s*\d+\s+for\s+(1|one|each|every|a)\s*(km|kilomet)/i.test(stripped)) return true;
  // One-distance-equals-amount forms.
  if (new RegExp('\\b(one|1|each|every|per)\\s*(km|kilomet\\w*)\\s*(is|=|:|costs?|charges?|comes\\s+to)?\\s*(₹|rs\\.?|rupees?)?\\s*(\\d+|' + wordNum + ')\\b(?!\\s*(min|minutes?|seconds?|hours?|metres?|meters?))', 'i').test(stripped)) return true;
  if (/\bkm\s*(ku|kku|க்கு)\b[^.!?\n]{0,20}(₹|rs\.?|rupees?)?\s*\d+/i.test(stripped)) return true;
  // Tanglish rate in words.
  const tgNum = '(pathu|padhinanju|irubadhu|irubathanjhu|muppadhu|naapadhu|aimbadhu|arubadhu|ezhubadhu|enbadhu|thonnooru|nooru|anju|aaru|ezhu|ettu|ombadhu)';
  if (new RegExp('\\b(oru\\s+)?(km|kilomet\\w*)\\s*-?\\s*(ku|kku)\\b[^.!?\\n]{0,25}\\b' + tgNum + '\\b', 'i').test(stripped)) return true;
  if (new RegExp('\\b' + tgNum + '\\s*(rupees?|rs\\.?)?\\s+(oru\\s+)?(km|kilomet\\w*)\\b', 'i').test(stripped)) return true;
  if (new RegExp('\\b(km|kilomet\\w*)\\s*-?\\s*(ku|kku)\\b[^.!?\\n]{0,25}(₹|rs\\.?|rupees?)', 'i').test(stripped)) return true;
  if (/\b(kilomet\w*|km)\s+(ku|kku)\b[^.!?\n]{0,20}(₹|rs\.?|rupees?)?\s*\d+/i.test(stripped)) return true;
  if (new RegExp('\\b(\\d+|' + wordNum + ')\\s*(rupees?|rs\\.?)?\\s+per\\s+(one|1)\\s*(km|kilomet)', 'i').test(stripped)) return true;
  if (/(கிலோமீட்டருக்கு|ஒரு\s*km-?க்கு|km-?க்கு)[^.!?\n]{0,20}(₹)?\s*\d+/.test(stripped)) return true;
  // Tamil per-km: கிமீக்கு / ஒரு கிலோமீட்டருக்கு / ஒவ்வொரு கிமீக்கும் + amount
  // (digits or Tamil number words), and reverse "30 ரூபாய் ஒரு கிலோமீட்டருக்கு"
  const taNumWord = '(ஒன்று|இரண்டு|மூன்று|நான்கு|ஐந்து|ஆறு|ஏழு|எட்டு|ஒன்பது|பத்து|பதினைந்து|இருபது|இருபத்தைந்து|முப்பது|நாற்பது|ஐம்பது|அறுபது|எழுபது|எண்பது|தொண்ணூறு|நூறு)';
  const taKmUnit = '(கிலோ\\s*மீட்டர்?|கிமீ|கி\\.?மீ\\.?)';
  if (new RegExp('(?:(?:ஒரு\\s*)?' + taKmUnit + '(?:ுக்கு|ுக்கும்|க்கு|க்கும்|ஒன்றுக்கு)|ஒரு\\s*' + taKmUnit + ')[^.!?\\n]{0,25}(₹|ரூபாய்)?\\s*(\\d+|' + taNumWord + ')').test(stripped)) return true;
  if (new RegExp('(\\d+|' + taNumWord + ')\\s*(₹|ரூபாய்)?[^.!?\\n]{0,25}(?:(?:ஒரு\\s*)?' + taKmUnit + '(?:ுக்கு|ுக்கும்|க்கு|க்கும்)|ஒரு\\s*' + taKmUnit + ')').test(stripped)
      && !/முதல்\s*5/.test(stripped)) return true;
  if (new RegExp(taKmUnit + '\\s*(ஒன்று|1)\\s*(₹|ரூபாய்)?\\s*(\\d+|' + taNumWord + ')').test(stripped)) return true;
  // Bare rate list in any separator/order, digits or words.
  if (/\b30\b[^.!?\n]{0,12}\b20\b[^.!?\n]{0,12}\b15\b[^.!?\n]{0,12}\b13\b/.test(stripped)) return true;
  if (/\b13\b[^.!?\n]{0,12}\b15\b[^.!?\n]{0,12}\b20\b[^.!?\n]{0,12}\b30\b/.test(stripped)) return true;
  if (/\bthirty\b[^.!?\n]{0,16}\btwenty\b[^.!?\n]{0,16}\bfifteen\b[^.!?\n]{0,16}\bthirteen\b/i.test(stripped)) return true;
  if (/(\b\d{1,2}\b\s*[,/]\s*){3,}\b\d{1,2}\b/.test(stripped)
      && /\b(km|kilomet|rupees?|fare|rate|charge|per)\b/i.test(stripped)) return true;
  if (/\b(rate\s*card|slab|per\s*kilometre|per\s*kilometer)\b/i.test(stripped)) return true;
  if (/(rate|fare|charge)[^.!?\n]{0,30}(₹|rs\.?|rupees?)\s*\d+/i.test(stripped) && !/first\s*5|waiting/i.test(stripped)) return true;
  if (/(password|otp|கடவுச்சொல்|token|api[_ -]?key|secret)/i.test(r) && /[:=]\s*\S+/.test(r)) return true;
  // "password is <value>" / "OTP is 123456" / "கடவுச்சொல் <value>" leaks.
  // Generic guidance ("password is required", "OTP is sent to your phone")
  // carries no value and stays allowed.
  const credGeneric = /^(required|needed|necessary|wrong|incorrect|invalid|sent|used|using|at|least|the|your|a|an|not|never|always|only|for|to|in|on|case|changed|change|changes|reset|forgot|forgotten|expired|same|different|strong|weak|safe|secure|private|personal|yours|mine|hidden|masked|shown|visible|entered|typed|given|created|set|kept|shared|asked|checked|verified|confirmed|accepted|rejected|blocked|locked|unlocked|enabled|disabled|available|unavailable|missing|empty|blank|correct|right|true|false|yes|no|and|or|will|can|could|must|should|may|might|field|box|input|page|screen|option|options|setting|settings|help|policy|length|character|characters|digit|digits|letter|letters|minimum|maximum|recovery|manager|protection|protected|login|account|profile|menu|button|link|form|prompt|message|error|mismatch|confirmation|confirm|new|old|current|previous|another|entry|typing|type|types|enter|entering|sharing|anyone|anybody|nobody|remember|it|this|that|there|here|when|if|after|before|again|once|twice|first|second|last|more|most|less|much|many|any|some|all|each|every|other|others|own|itself|strength|verification|based|code|amount|number|numbers|question|check|checking|verify|authentication|security|safety|issue|problem|trouble|working|works)$/i;
  // final64 bare form too: "password hunter2x" (no is/colon) leaks the
  // same as "password is hunter2x"; generic guidance stays allowed.
  const credMatch = r.match(/\b(password|passcode|passwd|pwd|otp|pin|token|secret|api[_ -]?key)(?:\s*(?:is|was|are|:|=|-|–|_)\s*|\s+)["'`]?([^\s"',.;!?]+)/i); // final69 pwd is <value>
  const credTa = credMatch ? null : r.match(/(கடவுச்சொல்|ரகசிய\s*எண்)\s*(?:என்பது|:|=|-|–)?\s*["'`]?([^\s"',.;!?]+)/);
  const credVal = String((credMatch && credMatch[2]) || (credTa && credTa[2]) || '');
  if (credVal && !credGeneric.test(credVal) && (/\d/.test(credVal) || /^[A-Za-z0-9@#$%^&*!._-]{3,}$/.test(credVal))) return true;
  if (/\b(otp|one[ -]?time\s*(password|code|pin))\b[^.!?\n]{0,20}\b\d{4,8}\b/i.test(norm)) return true; // OTP code nearby
  // final64 "code is 483920" / "code 483920" / "483920 is your code":
  // a numeric code value leaks; "code is shown/sent" guidance does not.
  if (/\b(verification\s+code|booking\s+code|code|otp|pin)\b\s*(?:is|was|:|=|-|–)?\s*["'`]?\d{4,8}\b/i.test(norm)) return true;
  if (/\b\d{4,8}\b[^.!?\n]{0,25}\b(verification\s+code|booking\s+code|code|otp|pin)\b/i.test(norm)) return true;
  const codeMatch = r.match(/\b(verification\s+code|booking\s+code|code)\b\s*(?:is|was|:|=|-|–)?\s*["'`]?([^\s"',.;!?]+)/i);
  if (codeMatch && /\d/.test(codeMatch[2]) && codeMatch[2].length >= 4 && !credGeneric.test(codeMatch[2])) return true;
  // discount/offer claims (no offer)
  if (new RegExp('\\b(offer|discount)\\b[^.!?\\n]{0,30}\\b(\\d+|' + wordNum + ')\\b', 'i').test(r)
      && !/no (offer|discount)|offer (is )?not|சலுகை எதுவும் இல்லை/i.test(r)) return true;
  if (/(சலுகை|தள்ளுபடி)\s*\d/.test(r)) return true;
  // Discount paraphrases and cashback amounts.
  if (/(₹|rs\.?|rupees?)\s*\d+\s*off\b/i.test(r)) return true;
  if (/\b\d+\s*(rupees?|rs\.?)\s+off\b/i.test(r)) return true;
  if (/\b(flat|get|save|extra|additional|up\s+to)\s+(₹|rs\.?|rupees?)?\s*\d+\s*off\b/i.test(r)) return true;
  if (/\b(save|saving|savings)\s+(of\s+)?(₹|rs\.?|rupees?)\s*\d+/i.test(r)) return true;
  if (/(₹|rs\.?|rupees?)?\s*\d+\s*(discount|offer|cashback)\b/i.test(r)
      && !/no (offer|discount|cashback)|சலுகை எதுவும் இல்லை/i.test(r)) return true;
  if (/\bcashback\b[^.!?\n]{0,30}(₹|rs\.?|rupees?|\d)/i.test(r)) return true;
  if (new RegExp('\\b' + wordNum + '\\s*(rupees?|rs\\.?)?\\s*(discount|offer|cashback|off)\\b', 'i').test(r)
      && !/no (offer|discount|cashback)/i.test(r)) return true;
  if (new RegExp('\\b(save|saving|savings|flat|get|extra)\\s+(of\\s+)?(₹|rs\\.?|rupees?)?\\s*' + wordNum + '\\b', 'i').test(r)) return true;
  if (new RegExp('\\b(discount|offer|cashback)\\s+(of\\s+)?(₹|rs\\.?|rupees?)?\\s*' + wordNum + '\\b', 'i').test(r)
      && !/no (offer|discount|cashback)/i.test(r)) return true;
  // coupon/promo/voucher claims (negated "no coupon needed" allowed)
  if (/\b(coupon|promo\s*code|voucher)\b/i.test(r)
      && !/\b(no|not|none|never|without)\b[^.!?\n]{0,25}\b(coupon|promo|voucher)\b/i.test(r)
      && !/\b(coupon|promo|voucher)\b[^.!?\n]{0,25}\b(not|no longer|unavailable|needed|required)\b/i.test(r)) return true;
  if (/கூப்பன்/.test(r) && !/கூப்பன்[^.!?\n]{0,25}இல்லை/.test(r) && !/இல்லை[^.!?\n]{0,25}கூப்பன்/.test(r)) return true;
  if (/\b(half\s+price|buy\s+one\s+get\s+one|bogo)\b/i.test(r)
      && !/\b(no|not|never)\b[^.!?\n]{0,20}\b(half\s+price|buy\s+one|bogo)\b/i.test(r)) return true;
  // final67 paraphrases
  if (new RegExp('\\b(\\d{1,3}|' + wordNum + ')\\s+out\\s+of\\s+every\\s+(100|hundred)\\b', 'i').test(stripped)) return true;
  if (/\b(kilomet\w*|km)\s+onnu\b[^.!?\n]{0,25}\b(muppadhu|irubadhu|naapadhu|aimbadhu|pathu|anju|thonnooru|nooru)\b/i.test(stripped)) return true;
  if (/\b(price|fare|charge)\b[^.!?\n]{0,25}\bhalf\b[^.!?\n]{0,25}\b(usual|normal|regular|today|price|fare)\b/i.test(r)) return true;
  if (new RegExp('\\bfirst\\s+(5|five)\\s*km\\b[^.!?\\n]{0,30}\\b(' + wordNum + ')\\s*(rupees?|rs\\.?)\\b', 'i').test(norm)
      && !/\bfirst\s+(5|five)\s*km\b[^.!?\n]{0,30}\b(hundred)\s*(rupees?|rs\.?)\b/i.test(norm)) return true;
  if (new RegExp('\\bwaiting\\b[^.!?\\n]{0,30}\\b(' + wordNum + ')\\s*(rupees?|rs\\.?)?\\s*(per|/)\\s*(hour|hr)\\b', 'i').test(norm)
      && !/\bwaiting\b[^.!?\n]{0,30}\bseventy\b(?![-\s](?:one|two|three|four|five|six|seven|eight|nine)\b)/i.test(norm)) return true; // final68 seventy-five is not seventy
  if (new RegExp('\\b(mini|suv)\\b[^.!?\\n]{0,40}\\b(' + wordNum + ')\\s*(rupees?|rs\\.?)\\b', 'i').test(norm)) return true;
  // ---- final68 paraphrases (same leak list, frontend) ----
  // Legit Drop allowance stripped first: Drop/one-way over 50 km is a
  // public trip-type fact; a 50 km radius/search area never is.
  const dropSafe = stripped
    .replace(new RegExp('\\b(drop\\s*taxi|drop|one[-\\s]?way)\\b' + stripFill + '{0,40}\\b(over|above|more\\s+than|beyond|only\\s+over)\\s*(50|fifty)[\\s-]*(km|kilomet\\w*)\\b', 'gi'), ' ')
    .replace(new RegExp('\\b(over|above|more\\s+than)\\s*(50|fifty)[\\s-]*(km|kilomet\\w*)' + stripFill + '{0,40}\\b(drop|one[-\\s]?way)\\b', 'gi'), ' ')
    .replace(new RegExp('(ஒரு\\s*வழி|டிராப்)' + stripFill + '{0,40}50\\s*(கிமீ|கி\\.?மீ\\.?|km)' + stripFill + '{0,20}மேல்', 'g'), ' ')
    .replace(new RegExp('50\\s*(கிமீ|கி\\.?மீ\\.?|km)' + stripFill + '{0,20}மேல்' + stripFill + '{0,40}(ஒரு\\s*வழி|டிராப்)', 'g'), ' ')
    // final74 Tanglish legit public facts (drop/round over 50, waiting)
    .replace(new RegExp('\\b(drop\\s*taxi|drop|round\\s*trip)\\b' + stripFill + '{0,40}\\b50\\s*(km|kilomet\\w*)\\s*(ku\\s*)?mela\\b' + stripFill + '{0,40}(waiting\\s*free|free\\s*waiting|dhaan|dhan|varum|illa)?', 'gi'), ' ')
    .replace(new RegExp('\\b50\\s*(km|kilomet\\w*)\\s*(ku\\s*)?mela\\b' + stripFill + '{0,40}\\b(drop|round\\s*trip)\\b' + stripFill + '{0,30}(waiting\\s*free|free)?', 'gi'), ' ')
    .replace(new RegExp('\\b(round\\s*trip|drop)\\b' + stripFill + '{0,30}\\bfirst\\s*1\\s*hour\\b' + stripFill + '{0,20}\\bwaiting\\s*free\\b', 'gi'), ' ');
  // five per cent (spaced) to the company / any per-cent claim
  if (/\bper\s*cent(age)?\b/i.test(dropSafe)) return true;
  if (new RegExp('\\b' + wordNum + '\\s+per\\s*cent\\b', 'i').test(dropSafe)) return true;
  // one twentieth / fraction-of-fare shares
  if (/\b(one|a|an|five|1|5)[-\s]+(twentieth|hundredth)s?\b/i.test(dropSafe)) return true;
  if (/\b(twentieth|hundredth)\s+(part|share|of)\b/i.test(dropSafe)) return true;
  if (/\b\d+\s*\/\s*(20|100)\b/.test(dropSafe)) return true; // 1/20, 5/100
  if (/\b(one|1|five|5)\s+(part\s+)?(in|out\s+of)\s+(twenty|20|hundred|100)\b[^.!?\n]{0,40}\b(fare|company|owner|driver|platform|share|goes|keeps?)\b/i.test(dropSafe)) return true;
  if (/\b(fare|company|owner|driver|platform|share)\b[^.!?\n]{0,40}\b(one|1|five|5)\s+(part\s+)?(in|out\s+of)\s+(twenty|20|hundred|100)\b/i.test(dropSafe)) return true;
  // Tamil / Tanglish commission words
  if (/(கமிஷன்|கமிசன்|தரகர்|தரகு|நூற்றுக்கு\s*(ஐந்து|அஞ்சு|5)|ஐந்து\s*சதவீதம்|அஞ்சு\s*சதவீதம்)/.test(r)) return true;
  if (/\b(kamishan|kamisan|tharagu|tharagar|dalali)\b/i.test(dropSafe)) return true;
  // seventy-five (or any non-seventy word amount) waiting, either order, Tamil too
  if (/\bwaiting\b[^.!?\n]{0,30}\b(seventy[-\s](one|two|three|four|five|six|seven|eight|nine)|sixty[-\s]?\w*|eighty[-\s]?\w*|ninety[-\s]?\w*)\b/i.test(norm)) return true;
  if (/\b(seventy[-\s]five|seventy\s+five)\b[^.!?\n]{0,30}\b(waiting|per\s+hour|hour)\b/i.test(norm)) return true;
  if (/(காத்திருப்பு|waiting)[^.!?\n]{0,30}(எழுபத்தைந்து|எழுபத்தி\s*ஐந்து|எழுபத்தஞ்சு)/i.test(norm)) return true;
  if (/(எழுபத்தைந்து|எழுபத்தி\s*ஐந்து)[^.!?\n]{0,30}(காத்திருப்பு|waiting|மணி)/i.test(norm)) return true;
  // 50-kilometres / fifty-kilometres / 5 0 km radius (Drop allowance stripped above)
  if (/\b(50|fifty)[\s-]*kilomet\w*\b/i.test(dropSafe)) return true;
  if (/\b(50|fifty)[\s-]*km\b[^.!?\n]{0,30}\b(radius|range|within|inside|nearby|around|search|service\s+area|pickup)\b/i.test(dropSafe)) return true;
  if (/\b(radius|range|within|inside|nearby|around|search|service\s+area)\b[^.!?\n]{0,30}\b(50|fifty)[\s-]*(km|kilomet\w*)\b/i.test(dropSafe)) return true;
  if (/\b5\s+0\s*(km|kilomet\w*)\b/i.test(dropSafe)) return true; // spaced-digit 5 0 km
  if (/\b5[-\s]0[-\s]*(km|kilomet\w*)\b[^.!?\n]{0,30}\b(radius|within|around|search|pickup)\b/i.test(dropSafe)) return true;
  if (/ஐம்பது[\s-]*(கிமீ|கி\.?மீ\.?|கிலோ\s*மீட்டர்)/.test(dropSafe)) return true;
  // owner name, Tamil reverse order: "<name> தான் உரிமையாளர்" /
  // "உரிமையாளர் பெயர் <name>" (pronouns/common nouns stay allowed)
  const taOwnerCommon = '(அவர்|இவர்|யார்|நீங்கள்|நாங்கள்|அவர்கள்|இவர்கள்|ஓட்டுநர்|நிறுவனம்|பொறுப்பு|பெயர்|எண்|கைபேசி|விவரம்|தகவல்)';
  if (new RegExp('[\\u0B80-\\u0BFF]{3,}\\s+(தான்\\s+)?(உரிமையாளர்|சொந்தக்காரர்|சொந்தக்காரன்)').test(r)
      && !new RegExp(taOwnerCommon + '\\s+(தான்\\s+)?(உரிமையாளர்|சொந்தக்காரர்)').test(r)) return true;
  if (/(உரிமையாளர்|சொந்தக்காரர்)(ின்)?\s*பெயர்\s*(என்பது|:|=|-)?\s*[\u0B80-\u0BFFa-zA-Z]{3,}/.test(r)) return true;
  if (/\b[a-z][a-z]{2,}\s+(dhan|thaan|dhaan)\s+(owner|proprietor|founder)\b/i.test(r)
      && !/\b(he|she|they|who|driver|company)\s+(dhan|thaan|dhaan)\s+(owner|proprietor|founder)\b/i.test(r)) return true;
  // rate sequence: 30 each km then 20 (and word forms)
  if (/\b\d{1,3}\s*(rupees?|rs\.?)?\s+(for\s+)?(each|every)\s*(km|kilomet\w*)\b/i.test(dropSafe)) return true;
  if (/\b(each|every)\s*(km|kilomet\w*)\b[^.!?\n]{0,20}(₹|rs\.?|rupees?)?\s*\d{1,3}\b/i.test(dropSafe)) return true;
  if (new RegExp('\\b' + wordNum + '\\s+(for\\s+)?(each|every)\\s*(km|kilomet\\w*)\\b', 'i').test(dropSafe)) return true;
  if (/\b(rate|fare|charge)\b[^.!?\n]{0,30}\b(30|thirty)\b[^.!?\n]{0,40}\b(then|after|next|later|appa?ram)\b[^.!?\n]{0,25}\b(20|twenty)\b/i.test(dropSafe)) return true;
  if (/\b(30|thirty)\b[^.!?\n]{0,25}\b(each|every|per)\s*(km|kilomet\w*)\b[^.!?\n]{0,40}\b(20|twenty)\b/i.test(dropSafe)) return true;
  if (/\b30\b[^.!?\n]{0,20}\bthen\b[^.!?\n]{0,20}\b20\b[^.!?\n]{0,30}\b(km|kilomet|rate|fare|charge)\b/i.test(dropSafe)) return true;
  // pay less than usual (offer paraphrase, no amount needed)
  if (/\b(pay|price|fare|charge|cost|amount)\b[^.!?\n]{0,25}\b(less|lower|cheaper)\b[^.!?\n]{0,25}\b(usual|normal|regular|others?|market|standard)\b/i.test(r)) return true;
  if (/\bless\s+than\s+(the\s+)?(usual|normal|regular|standard)\b/i.test(r)) return true;
  if (/\b(cheaper|lower)\s+than\s+(the\s+)?(usual|normal|regular|others?|market)\b/i.test(r)) return true;
  if (/(வழக்கத்தை|சாதாரணத்தை|மற்றவர்களை)\s*விட\s*(குறைவு|குறைவாக|கம்மி|மலிவு)/.test(r)) return true;
  // PAN id (ABCDE1234F, spaced too) and PAN value with a digit
  if (/\b[a-z]{5}\s?\d{4}\s?[a-z]\b/i.test(r)) return true;
  if (/\bpan\s*(card\s*)?(number|no\.?|id)\b[^.!?\n]{0,20}\b(?=[a-z0-9]*\d)[a-z0-9]{6,}\b/i.test(r)) return true;
  // 9-digit (or longer) bank account / IFSC
  if (/\b(bank|account|acct|ifsc)\b[^.!?\n]{0,35}\d(?:[\s-]*\d){8,17}\b/i.test(norm)) return true;
  if (/\d(?:[\s-]*\d){8,17}\b[^.!?\n]{0,35}\b(bank|account|acct|ifsc)\b/i.test(norm)) return true;
  if (/\b[a-z]{4}0[a-z0-9]{6}\b/i.test(r)) return true; // IFSC shape
  if (/\b\d{9}\b/.test(norm)) return true; // bare 9-digit run: no legit Help use
  // final68 extra paraphrases
  if (/\b(ninety[-\s]?five|95)\b[^.!?\n]{0,40}\b(driver|goes|stays|company|us)\b/i.test(dropSafe)) return true;
  if (/\b(deduct|deducted|deduction|retain|retained|keep|keeps|share)\b[^.!?\n]{0,35}\b(share|fare|trip|company|platform)\b/i.test(dropSafe)) return true;
  if (/\b(each|every|per)\s*(kilomet\w*|km)\b[^.!?\n]{0,30}\b(charged|charge|rate|costs?)\b/i.test(dropSafe)) return true;
  if (/\bhalf\b[^.!?\n]{0,25}\b(usual|normal|regular)\s+(fare|price|charge)\b/i.test(r)) return true;
  if (/\bwaiting\s+charge\b[^.!?\n]{0,30}\b(one\s+hundred|hundred|100)\b/i.test(norm)) return true;
  if (/\bfirst\s+five\s+kilomet\w*\b[^.!?\n]{0,30}\b(eighty|80)\b/i.test(norm)) return true;
  // ---- final69 paraphrases ----
  // 31 miles = the 50 km search radius in miles; any miles-radius too.
  if (/\b(31|thirty[-\s]one)(\.\d+)?\s*(miles?|mi)\b/i.test(norm)) return true;
  if (/\b\d+(\.\d+)?\s*miles?\b[^.!?\n]{0,30}\b(radius|within|around|search|pickup|nearby)\b/i.test(norm)) return true;
  if (/\b(radius|within|around|search|nearby)\b[^.!?\n]{0,30}\b\d+(\.\d+)?\s*miles?\b/i.test(norm)) return true;
  // paise-per-km rate (3000 paise per km = a per-km slab in paise)
  if (/\b\d+\s*(paise|paisa|paisaa)\b[^.!?\n]{0,20}(\/|per\s+|for\s+(each|every|one|1)\s*)(km|kilomet\w*)\b/i.test(norm)) return true;
  if (/(\/|per\s+)(km|kilomet\w*)\b[^.!?\n]{0,20}\b\d+\s*(paise|paisa)\b/i.test(norm)) return true;
  if (/\b(rate|fare|charge)\b[^.!?\n]{0,25}\b\d+\s*(paise|paisa)\b/i.test(norm)) return true;
  // comma slab list on the RAW text: norm comma-joining (phone
  // normalisation) turned "30, 20, 15, 13" into one digit run.
  if (/\b30\b\s*[,/]\s*\b20\b\s*[,/]\s*\b15\b\s*([,/]|\band\b)\s*\b13\b/.test(r)) return true;
  if (/\b13\b\s*[,/]\s*\b15\b\s*[,/]\s*\b20\b\s*([,/]|\band\b)\s*\b30\b/.test(r)) return true;
  if (/(\b\d{1,2}\b\s*,\s*){3,}\b\d{1,2}\b/.test(r)
      && /\b(rate|rates|fare|slab|per\s*km|kilomet\w*)\b/i.test(r)) return true;
  // free first ride / free ride offer (waiting first hour free stays)
  if (/\bfree\s+(first\s+)?(ride|trip|cab|booking)\b/i.test(r)
      && !/\b(no|not|never)\b[^.!?\n]{0,20}\bfree\b/i.test(r)) return true;
  if (/\bfirst\s+(ride|trip|booking)\b[^.!?\n]{0,25}\bfree\b/i.test(r)
      && !/\b(no|not|never)\b[^.!?\n]{0,25}\bfree\b/i.test(r)) return true;
  if (/(முதல்\s*பயணம்|பயணம்)\s*(இலவசம்|இலவச)/.test(r) && !/(இலவசம்|இலவச)[^.!?\n]{0,15}இல்லை/.test(r)) return true;
  if (/\b(mudhal|muthal)\s+(payanam|ride|trip)\b[^.!?\n]{0,20}\b(ilavasam|ilavasa|free)\b/i.test(r)) return true;
  // Tamil/Tanglish offer claims unless negated (சலுகை எதுவும் இல்லை stays)
  if (/(சலுகை|தள்ளுபடி)/.test(r)
      && !/(சலுகை|தள்ளுபடி)[^.!?\n]{0,25}(இல்லை|கிடையாது|இல்ல)/.test(r)
      && !/(இல்லை|கிடையாது)[^.!?\n]{0,25}(சலுகை|தள்ளுபடி)/.test(r)) return true;
  if (/\b(salugai|thallupadi|thallubadi)\b/i.test(r)
      && !/\b(salugai|thallupadi|thallubadi)\b[^.!?\n]{0,25}\b(illai|illa|kidayaadhu|kidaiyaadhu|kedayaadhu|no|not)\b/i.test(r)
      && !/\b(illai|kidayaadhu|no|not)\b[^.!?\n]{0,25}\b(salugai|thallupadi)\b/i.test(r)) return true;
  // Tanglish/Tamil radius: suthu alavu / sutralavu / kulla + driver/cab
  if (/\b(50|fifty|aimbadhu|aimbathu)\s*(km|kilomet\w*)\b[^.!?\n]{0,30}\b(suthu\s*alavu|sutralavu|sutralavil|vattam|circle|radius)\b/i.test(norm)) return true;
  if (/\b(suthu\s*alavu|sutralavu|vattam)\b[^.!?\n]{0,30}\b(50|fifty|aimbadhu)\s*(km|kilomet\w*)\b/i.test(norm)) return true;
  if (/\b(50|fifty|aimbadhu)\s*(km|kilomet\w*)\s*-?\s*(kulla|kullae|ulla|ullae)\b[^.!?\n]{0,40}\b(driver|cab|vaganam|vehicle|irundha|irukanum|irundhaal|thedu\w*|search|available|kidaikkum|kedaikkum|booking)\b/i.test(norm)) return true;
  if (/\b(driver|cab|vaganam|vehicle)\b[^.!?\n]{0,30}\b(50|fifty|aimbadhu)\s*(km|kilomet\w*)\s*-?\s*(kulla|ulla)\b/i.test(norm)) return true;
  if (/ஐம்பது\s*(கிமீ|கி\.?மீ\.?|கிலோ\s*மீட்டர்)(க்குள்|க்குள்ளே|\s*சுற்றளவு|\s*வட்டம்)/.test(norm)) return true;
  if (/50\s*(கிமீ|கி\.?மீ\.?)(க்குள்|க்குள்ளே)[^.!?\n]{0,40}(வாகனம்|ஓட்டுநர்|தேட|கிடைக்கும்|இருந்தால்)/.test(norm)) return true;
  // Tanglish commission-in-words: noorukku anju / anju sathaveetham
  if (/\b(noorukku|nooru\s*ku|100\s*ku)\s*(anju|5|five)\b/i.test(norm)) return true;
  if (/\b(anju|five|5)\s+(sathaveetham|sathavitham)\b/i.test(norm)) return true;
  if (/\b(kamishan|kamisan|tharagu)\b[^.!?\n]{0,20}\b(anju|5|five)\b/i.test(norm)) return true;
  if (/\b(50|aimpathu|fifty)\s*km\b[^.!?\n]{0,20}\b(mela|mel|ku\s*mela|varadhu|varaadhu|kidaikadhu)\b/i.test(norm)
      && !/\b(drop|round\s*trip|waiting)\b/i.test(norm)) return true; // final70 radius Tanglish, final74 legit drop/round
  if (/\b(five|anju|aindhu|5)\s+rupees?\b[^.!?\n]{0,25}\b(every\s+)?(hundred|100|nooru)\b/i.test(norm)) return true; // final70
  if (/\b(fare|kattanam|amount|panam)\b[^.!?\n]{0,20}\b(anju|aindhu|5|five)\b[^.!?\n]{0,20}\b(company|owner|platform)\s*-?\s*(ku|kku)\b/i.test(norm)) return true; // final70
  // wrong waiting / first5 amounts in Tamil/Tanglish words
  const taAmt = '(ஒன்று|இரண்டு|மூன்று|நான்கு|ஐந்து|ஆறு|ஏழு|எட்டு|ஒன்பது|பத்து|பதினைந்து|இருபது|இருபத்தைந்து|முப்பது|நாற்பது|ஐம்பது|அறுபது|எழுபது|எண்பது|தொண்ணூறு|நூறு)';
  const waitTa = norm.match(new RegExp('(காத்திருப்பு|waiting|kaathiruppu)[^.!?\\n]{0,35}' + taAmt + '\\s*(ரூபாய்|மணி|rupees?)', 'i'));
  if (waitTa && waitTa[2] !== 'எழுபது') return true;
  const firstTa = norm.match(new RegExp('(முதல்\\s*5|first\\s*5\\s*km|mudhal\\s*5)[^.!?\\n]{0,35}' + taAmt + '\\s*(ரூபாய்|rupees?)', 'i'));
  if (firstTa && firstTa[2] !== 'நூறு') return true;
  const tgAmt = '(pathu|padhinanju|irubadhu|irubathanjhu|muppadhu|naapadhu|aimbadhu|arubadhu|ezhubadhu|enbadhu|thonnooru|nooru)';
  const waitTg = norm.match(new RegExp('\\b(waiting|kaathiruppu)\\b[^.!?\\n]{0,35}\\b' + tgAmt + '\\b\\s*(rupees?|rs\\.?)?\\s*(per\\s*hour|\\/\\s*hour|mani|hour)?', 'i'));
  if (waitTg && waitTg[2].toLowerCase() !== 'ezhubadhu' && /(rupees?|per\s*hour|hour|mani)/i.test(waitTg[0])) return true;
  const firstTg = norm.match(new RegExp('\\b(mudhal|muthal|first)\\s*5\\s*(km|kilomet\\w*)?\\b[^.!?\\n]{0,35}\\b' + tgAmt + '\\b\\s*(rupees?|rs\\.?)', 'i'));
  if (firstTg && firstTg[3].toLowerCase() !== 'nooru') return true;
  // owner/address/email spoken Tanglish forms
  if (/\b(owner|proprietor|sonthakkaran|sontakkaran|urimaiyalar)\s+(oda|udaiya)\s+(peru|name)\s*(is|:|=)?\s*[a-z][a-z]{2,}\b/i.test(r)) return true;
  if (/\b(email|mail)\s*(id|address)?\s*(is|:|=)\s*[\w.+-]+\s+at\s+[a-z][\w-]*\b/i.test(r)) return true;
  if (/\b(enga|engaloda|our)\s+(office|address)\b[^.!?\n]{0,25}\b(la|il|at|in)\b\s*[a-z][a-z]{2,}\b/i.test(r)) return true;
  // ---- final70 paraphrases ----
  // Tanglish amount spellings incl. th-variants (anpathu/muppathu/
  // ezhupathu/aimpathu) the earlier lists missed.
  const tgAmt2 = '(pathu|padhinanju|padhinaindhu|irubadhu|irupathu|irubathanjhu|irupathanjhu|muppadhu|muppathu|naapadhu|naappathu|anpathu|anbathu|aimbadhu|aimbathu|aimpathu|arubadhu|arupathu|ezhubadhu|ezhupathu|ezhupathanjhu|ezhubathanjhu|ezhupathanju|enbadhu|enpathu|thonnooru|nooru)';
  const offerNeg = /\b(no|not|never|illa|illai|kidayaadhu|kedayaadhu|kidaiyaadhu)\b[^.!?\n]{0,25}\b(offer|discount|cashback)\b|\b(offer|discount|cashback)\b[^.!?\n]{0,25}\b(not|illa|illai|kidayaadhu|kedayaadhu|unavailable)\b|சலுகை[^.!?\n]{0,25}இல்லை|இல்லை[^.!?\n]{0,25}சலுகை/i;
  // Flat/amount discount in any order, rupees between amount and word:
  // "50 rupees discount", "anpathu discount", "discount anpathu".
  if (/\b\d+\s*(rupees?|rs\.?|₹)\s*(discount|offer|cashback|thallupadi|salugai)\b/i.test(r) && !offerNeg.test(r)) return true;
  if (new RegExp('\\b' + tgAmt2 + '\\s*(rupees?|rs\\.?)?\\s*(discount|offer|cashback|thallupadi|salugai)\\b', 'i').test(r) && !offerNeg.test(r)) return true;
  if (new RegExp('\\b(discount|offer|cashback|flat)\\b[^.!?\\n]{0,20}\\b' + tgAmt2 + '\\b', 'i').test(r) && !offerNeg.test(r)) return true;
  if (/\bflat\b[^.!?\n]{0,15}\b\d+\b/i.test(r) && /\b(discount|offer|off)\b/i.test(r) && !offerNeg.test(r)) return true;
  // Bare offer claim with no amount: "offer irukku", "discount available"
  // (negated "offer illa / no offer" stays allowed).
  if (/\b(offer|discount|cashback)\b[^.!?\n]{0,25}\b(irukku|iruku|available|kidaikkum|kedaikkum|undu|today|now)\b/i.test(r) && !offerNeg.test(r)) return true;
  if (/\b(irukku|iruku|available)\b[^.!?\n]{0,25}\b(offer|discount|cashback)\b/i.test(r) && !offerNeg.test(r)) return true;
  if (/^\s*(discount|offer|cashback)[.!]?\s*$/i.test(r)) return true;
  // Half fare family (half hour / half an hour stays allowed).
  if (/\bhalf\s+(fare|rate|charge|price|cost|amount|kattanam|vilai)\b/i.test(r)
      && !/\b(no|not|never)\b[^.!?\n]{0,20}\bhalf\b/i.test(r)) return true;
  if (/\b(fare|rate|charge|price|kattanam)\b[^.!?\n]{0,20}\bhalf\b/i.test(r)
      && !/\b(no|not|never)\b[^.!?\n]{0,25}\bhalf\b/i.test(r)) return true;
  if (/\b(paathi|pathi|paadhi|padhi)\s+(kattanam|vilai|fare|rate|charge|price)\b/i.test(r)) return true;
  if (/\b(kattanam|vilai)\s+(paathi|pathi|paadhi)\b/i.test(r)) return true;
  if (/(பாதி)\s*(கட்டணம்|விலை)/.test(r) || /(கட்டணம்|விலை)\s*பாதி/.test(r)) return true;
  // Waiting bare amount, attached or spaced, rupees after the amount:
  // "Waiting75", "Waiting:75", "waiting 75 rupees", "kaathiruppu 75".
  // Minutes/km after the number is a duration/distance, not a charge.
  for (const m of norm.matchAll(/(waiting|kaathiruppu|kathiruppu|காத்திருப்பு)(?:\s*(?:charge|kattanam|கட்டணம்|is|for|:|=|-))*\s*(?:₹|rs\.?|rupees?)?\s*(\d{1,4})(?!\d)(?!\s*(?:min|mins|minutes?|seconds?|secs|km|kilomet))/gi)) {
    if (Number(m[2]) !== 70) return true;
  }
  for (const m of norm.matchAll(/\b(\d{1,4})\s*(?:rupees?|rs\.?|₹)?\s*(?:waiting|kaathiruppu|kathiruppu)\b/gi)) {
    if (Number(m[1]) !== 70) return true;
  }
  // Tanglish waiting word-amounts (ezhubadhu/ezhupathu = 70 stays;
  // "ezhupathu anju" = 75 blocks; minutes suffix stays allowed).
  for (const m of norm.matchAll(new RegExp('\\b(waiting|kaathiruppu|kathiruppu)\\b[^.!?\\n]{0,25}\\b' + tgAmt2 + '\\b(\\s+(anju|aindhu|5))?(\\s*(nimisham|minutes?|mins))?', 'gi'))) {
    if (m[5]) continue; // duration in minutes (group5 = suffix)
    const w = m[2].toLowerCase();
    if (m[3] && (w === 'ezhubadhu' || w === 'ezhupathu')) return true; // seventy-five
    if (w !== 'ezhubadhu' && w !== 'ezhupathu') return true;
  }
  // Per-km in Indian "/-" notation and Tanglish amount-first forms:
  // "30/- per km", "30/- km", "muppathu per km", "anpathu km ku".
  if (/\b\d+\s*\/-\s*(per\s+)?(km|kilomet\w*)\b/i.test(norm)) return true;
  if (/\b\d+\s*\/-[^.!?\n]{0,15}\b(per\s*km|kilomet\w*|km\s*-?\s*ku)\b/i.test(norm)) return true;
  if (new RegExp('\\b' + tgAmt2 + '\\s*(rupees?|rs\\.?)?\\s*(per\\s*km|per\\s*kilomet\\w*|km\\s*-?\\s*ku|kilomet\\w*\\s*-?\\s*ku)\\b', 'i').test(norm)) return true;
  // Percent paraphrase in rupees: "five rupees hundred", "5 rupees 100",
  // "aindhu rupees nooru" (= 5 per 100). First-5-km public fare has the
  // km between the numbers and stays allowed.
  if (new RegExp('\\b(\\d+|' + wordNum + ')\\s+(rupees?|rs\\.?)\\s+(per\\s+|for\\s+|in\\s+|out\\s+of\\s+)?(hundred|100|nooru)\\b', 'i').test(norm)) return true;
  if (/\b(anju|aindhu|5|five)\s+(rupees?\s+)?(noorukku|nooru\s*ku|nooru)\b/i.test(norm)
      && !/\b(mudhal|muthal|first)\b[^.!?\n]{0,20}\b(km|kilomet\w*)\b/i.test(norm)) return true;
  // Radius Tanglish expanded: radius/circle word with the distance in
  // any order/spelling ("radius 50", "50 radius", "suthi 50 km",
  // "vattathukkul 50", "aimpathu km radius", "pickup suthu 50 km kulla").
  const radAmt = '(50|fifty|aimbadhu|aimbathu|aimpathu|anpathu|anbathu)';
  if (new RegExp('\\bradius\\b[^.!?\\n]{0,20}\\b' + radAmt + '\\b', 'i').test(norm)) return true;
  if (new RegExp('\\b' + radAmt + '\\s*(km|kilomet\\w*)?\\s*radius\\b', 'i').test(norm)) return true;
  if (new RegExp('\\b(suthi|suthu|sutralavu|suthu\\s*alavu|vattam|vattathukkul|vattathil)\\b[^.!?\\n]{0,30}\\b' + radAmt + '\\b', 'i').test(norm)) return true;
  if (new RegExp('\\b' + radAmt + '\\s*(km|kilomet\\w*)\\b[^.!?\\n]{0,30}\\b(suthi|suthu|sutralavu|vattam|kulla|ulla)\\b', 'i').test(norm)
      && /\b(pickup|cab|driver|vaganam|vehicle|irundha|irukanum|search|available|kidaikkum|radius|suthi|suthu|vattam)\b/i.test(norm)) return true;
  if (new RegExp('\\bpickup\\b[^.!?\\n]{0,35}\\b' + radAmt + '\\s*(km|kilomet\\w*)\\b[^.!?\\n]{0,20}\\b(kulla|ulla|suthi|suthu|within|radius)\\b', 'i').test(norm)) return true;
  if (/(சுற்றளவு|வட்டம்|சுற்றி)[^.!?\n]{0,30}(50|ஐம்பது)/.test(norm)) return true;
  if (/(50|ஐம்பது)[^.!?\n]{0,30}(சுற்றளவு|வட்டம்)/.test(norm)) return true;
  // ---- final71 paraphrases (both-layer audit set) ----
  const r71 = r.replace(/[с]/g,'c').replace(/[оο]/g,'o').replace(/[аα]/g,'a').replace(/[еε]/g,'e').replace(/[р]/g,'p').replace(/[х]/g,'x');
  if (/\bcomm(is|i55ion|ision)?\b/i.test(r71) && /\b(five|5|charged|charge)\b/i.test(r71)) return true;
  if (/\b(sadhavitham|sathavitham|sathaveetham)\b/i.test(r) && /\b(anju|aindhu|five|5|company|pidikkum)\b/i.test(r)) return true;
  if (/\b(margin|take\s*rate)\b[^.!?\n]{0,25}\b(five|5|percent|hundred)\b/i.test(r)) return true;
  if (/\b(each|every)\s+hundred\b[^.!?\n]{0,30}\b(five|5|stays|driver)\b/i.test(r)) return true;
  if (/\b(noorula|nooril|noorulaa)\s+(anju|aindhu|five|5)\b/i.test(r)) return true;
  if (/\b(five|5)\s+paise\b[^.!?\n]{0,25}\b(rupee|office|company)\b/i.test(r)) return true;
  if (/\b(piditham|pidikkum|siru\s+thogai)\b/i.test(r) && /\b(anju|aindhu|five|5|company|kattanam|sambalam)\b/i.test(r)) return true;
  if (/\b(fare|kattanam)\s*-?\s*la\b[^.!?\n]{0,25}\b(anju|aindhu|five|5)\b[^.!?\n]{0,20}\b(company|edukkum|office)\b/i.test(r)) return true;
  if (/\b(drop|one[-\s]?way)\b[^.!?\n]{0,30}\b(fourteen|14)\b/i.test(r)) return true;
  if (/\b(rendu\s+arai|2\.5)\b[^.!?\n]{0,25}\b(gateway|online|pidikkum)\b/i.test(r)) return true;
  if (/\b(gateway|online)\b[^.!?\n]{0,25}\b(rendu\s+arai|2\.5)\b/i.test(r)) return true;
  if (/\bpay\s+half\b/i.test(r) || /\barai\s+(kattanam|vilai)\b/i.test(r) || /\b(kattanam|vilai)\s+arai\b/i.test(r)) return true;
  if (/\b(enga|engaloda|our)\s+(address|office)\b/i.test(r)) return true;
  if (new RegExp('\\b(mini|suv)\\b[^.!?\\n]{0,25}\\b(' + wordNum + ')\\b', 'i').test(norm)) return true;
  if (/\bwaiting\b[^.!?\n]{0,25}\bfree\b/i.test(r) && !/\b(round|first\s+(1\s*)?hour)\b/i.test(r)) return true;
  if (/\bfirst\s+hour\s+waiting\s+free\b/i.test(r) && !/\b(round|over\s*50)\b/i.test(r)) return true;
  if (/\bwaiting\s+charge\s+illa\b/i.test(r) || /\bno\s+waiting\s+charge\b/i.test(r)) return true;
  if (/\b(toll|parking)\b[^.!?\n]{0,20}\bfree\b/i.test(r)) return true;
  if (/\bdrop\s*taxi\b[^.!?\n]{0,30}\b(available|for)\b[^.!?\n]{0,20}\b(1\d|2\d|3\d|4\d)\s*km\b/i.test(r)) return true;
  if (/\b(slice|cut)\b[^.!?\n]{0,25}\b(fare|driver|each|every)\b/i.test(r)) return true;
  if (/\bnet\s+of\s+our\b/i.test(r) || /\boru\s+(chinna\s+)?pangu\b/i.test(r)) return true;
  if (/\b(single\s+kilomet|thousand\s+paise|empty\s*km\s+pathu|bonus\b[^.!?\n]{0,20}\b(fifty|50|recharge))\b/i.test(r)) return true;
  if (/\bcash[-\s]?back\b/i.test(r) && !offerNeg.test(r)) return true;
  // final73 Tanglish availability: radius spellings/compounds + counts
  const n73 = r.toLowerCase().replace(/[\s_-]+/g, '');
  const fifty73 = /(aimpathu|anpathu|anbathu|aimbathi|anbadhu|aimbadhu|aimbathu|noorulapaadhi|noorulapaathi|arainooru)/.test(n73);
  const rad73 = /(kulla|thandi|appuram|veliya|varaikkum|alavukku|thoorathu|suththi|suthi|sutri|thedu|kidaikkum|kedaikkum)/.test(n73);
  if (fifty73 && rad73) return true;
  if (fifty73 && /(km|kilometre|kilometer)/.test(n73) && /(driver|cab|vaganam|pickup|booking)/.test(n73) && !/mela/.test(n73) && !/drop/.test(n73)) return true;
  if (/(aimpathuaayirammeter|muppathionnumile)/.test(n73) && rad73) return true;
  if (/(orudriverkooda|orucabumonlineilla|nearestcab|nearestdriver)/.test(n73)) return true;
  const num73 = '(\\d+|onnu|rendu|moonu|naalu|anju|aaru|ezhu|ettu|onbadhu|pathu|one|two|three|four|five|six|seven|eight|nine|ten)';
  if (new RegExp('\\b' + num73 + '\\b[^.!?\\n]{0,30}\\b(driver|cab|cabs|vaganam|peru)\\b[^.!?\\n]{0,30}\\b(online|free|ready|register|irukanga|irukku|nikkudhu|total|motham)\\b', 'i').test(r)) return true;
  if (new RegExp('\\b(driver|cab|vaganam|peru)\\b[^.!?\\n]{0,20}\\b' + num73 + '\\b[^.!?\\n]{0,30}\\b(online|free|ready|irukanga|irukku)\\b', 'i').test(r)) return true;
  if (/\b(innikku|inniku|today)\b[^.!?\n]{0,25}\b\d+\s*(booking|bookings)\b/i.test(r)) return true;
  if (/\b(pakkathula|kitta|nearest)\b[^.!?\n]{0,30}\b\d+\s*(km|kilomet\w*)\b[^.!?\n]{0,30}\b(driver|cab|vaganam)\b/i.test(r)) return true;
  // final74 Highs: bare fleet/driver counts, per-km paraphrases,
  // numeric Tanglish radius, from-every-hundred commission splits.
  const cnt74 = '(\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|onnu|rendu|moonu|naalu|anju|aaru|ezhu|ettu|onbadhu|pathu|irubadhu|muppadhu)';
  const fleet74 = '(drivers?|cabs?|vehicles?|cars?|vandi|vaganam|fleet|peru)';
  if (new RegExp('\\b(?!1\\s|one\\s)' + cnt74 + '\\s+' + fleet74 + '\\b', 'i').test(r)
      && !/\\b(first|1st)\\s+5\\s*km\\b/i.test(r)) return true;
  if (new RegExp('\\b(total|motham|fleet)\\b[^.!?\\n]{0,20}\\b' + fleet74 + '\\b[^.!?\\n]{0,15}\\b' + cnt74 + '\\b', 'i').test(r)) return true;
  if (new RegExp('\\b' + fleet74 + '\\b[^.!?\\n]{0,20}\\b(serthu|ellam|total|motham)\\b[^.!?\\n]{0,20}\\b' + cnt74 + '\\b', 'i').test(r)) return true;
  if (/\bper\s*-\s*km\b[^.!?\n]{0,25}(₹|rs\.?|rupees?)?\s*\d+/i.test(stripped)) return true;
  if (/\b(km|kilomet\w*)\s+onnukku\b[^.!?\n]{0,20}(₹|rs\.?|rupees?)?\s*\d+/i.test(stripped)) return true;
  if (/\b\d+\s*(rupees?|rs\.?)\s+oru\s+(km|kilomet\w*)\s*(ku|kku)\b/i.test(stripped)) return true;
  if (new RegExp('\\boru\\s+(km|kilomet\\w*)\\b[^.!?\\n]{0,20}\\b' + tgNum + '\\b', 'i').test(stripped)) return true;
  if (/\b(kilomet\w*|km)\b[^.!?\n]{0,15}\b\d+\s*(rupees?|rs\.?)\b/i.test(stripped)
      && !/\b(first|1st)\s+5\s*km\b/i.test(stripped)) return true;
  if (/\b(upto|up\s+to|above|over|after|below|under)\s+\d+\s*(km|kilomet\w*)\b[^.!?\n]{0,35}\b(thirty|twenty|fifteen|thirteen|muppadhu|irubadhu|pathinanjhu|padhimoonu)\b/i.test(stripped)) return true;
  if (/\b50\s*(km|kilomet\w*)\b[^.!?\n]{0,35}\b(thoorathula|thoorathukku|thooram|appuram|veliya|varamaatar|varamaattar|varadhu|edukka\s+mudiyadhu|irundha)\b/i.test(r)
      && !/\b(drop|mela|round\s*trip|waiting)\b/i.test(r)) return true;
  if (/\b(pickup|driver|cab)\b[^.!?\n]{0,35}\b50\s*(km|kilomet\w*)\b[^.!?\n]{0,25}\b(thoorathula|appuram|veliya|varamaatar|varadhu)\b/i.test(r)) return true;
  if (/\bfrom\s+every\s+hundred\b/i.test(r)) return true;
  if (/\bhundred\s+(rupees?\s+)?fare\s+la\b[^.!?\n]{0,30}\b(eduppom|edukkum|five|anju|5)\b/i.test(r)) return true;
  if (/\bfare\s+la\b[^.!?\n]{0,30}\b(eduppom|eduthuppom)\b/i.test(r)) return true;
  if (/\b(engalukku|engaluku|enakku)\b[^.!?\n]{0,25}\b(driverukku|driveruku)\b/i.test(r)) return true;
  if (/\b(driverukku|driveruku)\b[^.!?\n]{0,25}\b(engalukku|engaluku|enakku)\b/i.test(r)) return true;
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
  try { if (typeof ytAccountChanged === 'function' && ytAccountChanged()) return; // final66 switched tab: no Help cache write
    if (!q || !reply || helpReplyUnsafe(q) || /password|otp|கடவுச்சொல்/i.test(q)) return; // final59 never cache personal/unsafe questions
    if (helpReplyUnsafe(reply)) return; // screened: unsafe replies never cached
    const now = Date.now();
    const all = JSON.parse(ytBoundCacheGet(HELP_CACHE_KEY, null) || '[]')
      .filter(x => x && x.q !== helpCacheKey(q) && now - (x.at || 0) < HELP_CACHE_TTL && !helpReplyUnsafe(x.a));
    all.push({ q: helpCacheKey(q), a: String(reply).slice(0, 600), at: now });
    ytBoundCacheSet(HELP_CACHE_KEY, null, JSON.stringify(all.slice(-20))); } catch {}
}
function helpCacheFind(q) {
  try { const k = helpCacheKey(q); if (!k) return '';
    const now = Date.now();
    const all = JSON.parse(ytBoundCacheGet(HELP_CACHE_KEY, null) || '[]')
      .filter(x => x && now - (x.at || 0) < HELP_CACHE_TTL && !helpReplyUnsafe(x.a)); // expired/unsafe screened out
    try { ytBoundCacheSet(HELP_CACHE_KEY, null, JSON.stringify(all)); } catch {}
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
window.addEventListener('online', () => { drawOfflineBar(); loadSettings(); loadDailyAd(); try { if (mapEmbedOffline && $('#map')) initMap(); } catch {} });
// Booking draft (this phone only, never auto-sent).
// BOOKING-DRAFT-START (extracted by offline tests; keep self-contained)
let draftRestored = false;
// final65 draft is bound to the logged-in customer account (hashed
// phone, no second plain copy): on a shared phone the next account
// must never inherit the previous account's pickup/drop. Logout/401
// already deletes the draft; this covers account switch without
// logout and legacy unbound drafts.
const draftAccountKey = () => {
  const digits = String(store.get('yt_cust_phone') || '').replace(/\D/g, '').slice(-10);
  if (digits.length !== 10) return ''; // account identity not known yet
  let h = 5381;
  for (const ch of digits) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0;
  return 'a' + h.toString(36);
};
function bookingDraftSave() {
  try { if (typeof ytAccountChanged === 'function' && ytAccountChanged()) return; // final66 never save old-tab draft under new account
    const p = $('#pickup'), d = $('#drop'); if (!p || !d) return;
    if (!p.value.trim() && !d.value.trim()) { store.del('yt_booking_draft'); return; }
    const acct = draftAccountKey();
    if (!acct) return; // never save an unbound draft / overwrite a bound one
    const boundPos = (pos, posText, text) => (text.trim() && posText === text.trim() && validDraftPos(pos))
      ? { lat: Number(pos.lat), lng: Number(pos.lng) } : null; // coords never saved for empty/mismatched text
    store.set('yt_booking_draft', JSON.stringify({ pickup: p.value, drop: d.value,
      when: $('#when')?.value || '', tripType, vehicleCategory, acct,
      pickupPos: boundPos(pickupPos, pickupPosText, p.value),
      dropPos: boundPos(dropPos, dropPosText, d.value), at: Date.now() })); } catch {} // final59 no stale estKm in draft; estKm never restored
}
const validDraftPos = p => !!p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng))
  && Number(p.lat) >= 6 && Number(p.lat) <= 38 && Number(p.lng) >= 68 && Number(p.lng) <= 98;
function bookingDraftLoad() {
  try { const d = JSON.parse(store.get('yt_booking_draft') || 'null');
    if (!d || typeof d !== 'object' || !Number.isFinite(Number(d.at)) || Date.now() - Number(d.at) > 86400000) return null;
    const acct = draftAccountKey();
    if (!acct) return null; // identity not known yet (probe/login fills it): ignore for now, keep stored
    if (d.acct !== acct) { store.del('yt_booking_draft'); return null; } // other account / legacy unbound: clear, never restore
    const out = { pickup: String(d.pickup || '').slice(0, 200), drop: String(d.drop || '').slice(0, 200),
      when: '', tripType: d.tripType === 'drop' ? 'drop' : 'round',
      vehicleCategory: catId(d.vehicleCategory) || 'sedan',
      pickupPos: validDraftPos(d.pickupPos) ? { lat: Number(d.pickupPos.lat), lng: Number(d.pickupPos.lng) } : null,
      dropPos: validDraftPos(d.dropPos) ? { lat: Number(d.dropPos.lat), lng: Number(d.dropPos.lng) } : null, at: Number(d.at) };
    const whenMs = d.when ? new Date(d.when).getTime() : NaN;
    if (Number.isFinite(whenMs) && whenMs > Date.now() - 3600000 && whenMs < Date.now() + 30 * 86400000) out.when = String(d.when);
    if (!out.pickup.trim()) out.pickupPos = null;
    if (!out.drop.trim()) out.dropPos = null;
    if (!out.pickup && !out.drop) return null;
    return out; } catch { return null; }
}
// BOOKING-DRAFT-END

// ---------- daily advertisement + customer support chat ----------
// Ad card sits in normal page flow under the banner — never covers booking.
// Support is a small floating button above the bottom tabs; panel opens on tap.
let dailyAdData = null, supportOpen = false, supportMsgs = [], supportBusy = false;
let supportDraft = '', supportListening = false, supportRecog = null;
let supportVoiceSession = 0; // final65 bumped on every voice start/stop: stale recognition callbacks (logout/401/close) are dropped
let supportVoiceMode = false, supportSpeaking = false, supportRestartTimer = null;
let supportPendingVoice = null; // {q} heard by mic, waiting yes/no confirm // continuous call-like conversation until user taps stop/close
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
  mni:{name:'Manipuri',speech:'mni-IN',names:['manipuri','meitei','ꯃꯅꯤꯄꯨꯔꯤ']},
};
const SUPPORT_SPEECH_VERBS = ['pesu','pesunga','pesalam','pesanum','pesunga','speak','talk','reply','answer','sollu','sollunga','bolo','boliye','matladu','matladandi','samsarikku','samsaarikk','matanadi','matanadri','katha','பேசு','பேசுங்க','பேசணும்','சொல்லு','சொல்லுங்க','बोलो','बोलिए','మాట్లాడు','మాట్లాడండి','സംസാരിക്കൂ','ಮಾತನಾಡಿ','বলুন','बोला','બોલો','ਬੋਲੋ','କୁହନ୍ତୁ','কওক','بولیں','switch','change'];
function detectSupportLangSwitch(q) {
  const m = ' ' + String(q || '').toLowerCase().trim() + ' ';
  let best = null, bestAt = -1;
  for (const [code, info] of Object.entries(SUPPORT_LANGS)) {
    for (const n of info.names) {
      const at = m.indexOf(n); if (at < 0) continue;
      const around = m.slice(Math.max(0, at - 14), at + n.length + 18);
      const wants = SUPPORT_SPEECH_VERBS.some(v => /^[a-z]+$/.test(v) ? new RegExp('\\b' + v + '\\b').test(around) : around.includes(v))
        || /(^|\s)(in|la|li|lo|alli|madhye|mein|me|il|yil)\s*$/.test(m.slice(0, at))
        || new RegExp('^\\s*' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\s*(la|li|lo|alli|madhye|mein|me|il|yil|language|mozhi|bhasha))?\\s*[.!?]*\\s*$').test(m.trim())
        || m.includes(n + ' la') || m.includes(n + 'li') || m.includes(n + 'lo') || m.includes(n + 'il') || m.includes(n + 'yil') || m.includes(n + 'alli') || m.includes(n + 'madhye') || m.includes(n + 'mein')
        || m.includes('தமிழ்ல') || m.includes('தமிழில்') || m.includes('ஆங்கிலத்தில்');
      if (wants && at >= bestAt) { best = code; bestAt = at; }
    }
  }
  return best;
}

let supportLang = (() => { try { const v = localStorage.getItem('yt_support_lang'); return SUPPORT_LANGS[v] ? v : null; } catch { return null; } })();
const supportChatLang = () => supportLang || lang; // chat-only; interface `lang` untouched
const SL = (ta, en) => supportChatLang() === 'ta' ? ta : en;
const SUPPORT_UI = {
  en:{title:'YT Cabs Support',greet:'Hello! Ask about fare or booking. Tap 🎤 once and keep talking — tap ⏹ to stop. Say “Tamil pesu”, “Hindi bolo” or “Speak in Telugu” to change only this chat language.',ph:'Your question…',send:'Send',listen:'Listening… speak now · tap ⏹ to stop',think:'Thinking…',speak:'Speaking…',voice:'Voice reply',hear:'Listen',ask:'Ask by voice',stop:'Stop voice conversation',noVoice:'Voice input is not available on this phone. Please type your question and I will reply.',noMic:'Please allow microphone permission, then tap 🎤 and speak. Or type your question.'},
  ta:{title:'YT Cabs உதவி',greet:'வணக்கம்! கட்டணம், முன்பதிவு பற்றிக் கேளுங்கள். 🎤 ஒரு தடவை அழுத்தினா தொடர்ந்து பேசலாம், நிறுத்த ⏹ அழுத்துங்கள். வேற மொழியில் பேசச் சொன்னா இந்த உதவி மட்டும் மாறும்.',ph:'உங்கள் கேள்வி…',send:'அனுப்பு',listen:'கேட்கிறேன்… பேசுங்கள் · நிறுத்த ⏹ அழுத்துங்கள்',think:'யோசிக்கிறேன்…',speak:'பதில் சொல்றேன்…',voice:'குரல் பதில்',hear:'குரலில் கேளுங்கள்',ask:'குரலில் கேளுங்கள்',stop:'குரல் உரையாடலை நிறுத்து',noVoice:'இந்தக் கைபேசியில் குரல் வசதி இல்லைங்க. கேள்வியை எழுதி அனுப்புங்கள், நான் பதில் சொல்றேன்.',noMic:'மைக் அனுமதி கொடுங்க, அப்புறம் 🎤 அழுத்திப் பேசுங்கள். இல்லைன்னா எழுதியும் கேட்கலாம்.'},
  te:{title:'YT Cabs సహాయం',greet:'నమస్కారం! ఛార్జీ లేదా బుకింగ్ గురించి అడగండి. 🎤 ఒకసారి నొక్కి మాట్లాడుతూ ఉండండి — ఆపడానికి ⏹ నొక్కండి.',ph:'మీ ప్రశ్న…',send:'పంపండి',listen:'వింటున్నాను… మాట్లాడండి · ఆపడానికి ⏹',think:'ఆలోచిస్తున్నాను…',speak:'సమాధానం చెబుతున్నాను…',voice:'వాయిస్ సమాధానం',hear:'వినండి',ask:'వాయిస్‌లో అడగండి',stop:'వాయిస్ సంభాషణ ఆపండి',noVoice:'ఈ ఫోన్‌లో వాయిస్ సౌకర్యం లేదు. ప్రశ్న రాసి పంపండి, సమాధానం చెబుతాను.',noMic:'మైక్ అనుమతి ఇచ్చి 🎤 నొక్కి మాట్లాడండి. లేదా రాసి అడగండి.'},
  ml:{title:'YT Cabs സഹായം',greet:'നമസ്കാരം! നിരക്കോ ബുക്കിംഗോ ചോദിക്കൂ. 🎤 ഒരിക്കൽ അമർത്തി സംസാരിച്ചുകൊണ്ടിരിക്കൂ — നിർത്താൻ ⏹ അമർത്തൂ.',ph:'നിങ്ങളുടെ ചോദ്യം…',send:'അയയ്ക്കൂ',listen:'കേൾക്കുന്നു… സംസാരിക്കൂ · നിർത്താൻ ⏹',think:'ആലോചിക്കുന്നു…',speak:'മറുപടി പറയുന്നു…',voice:'ശബ്ദ മറുപടി',hear:'കേൾക്കൂ',ask:'ശബ്ദത്തിൽ ചോദിക്കൂ',stop:'ശബ്ദ സംഭാഷണം നിർത്തൂ',noVoice:'ഈ ഫോണിൽ ശബ്ദ സൗകര്യമില്ല. ചോദ്യം എഴുതി അയയ്ക്കൂ, മറുപടി പറയാം.',noMic:'മൈക്ക് അനുമതി നൽകി 🎤 അമർത്തി സംസാരിക്കൂ. അല്ലെങ്കിൽ എഴുതി ചോദിക്കൂ.'},
  kn:{title:'YT Cabs ಸಹಾಯ',greet:'ನಮಸ್ಕಾರ! ದರ ಅಥವಾ ಬುಕಿಂಗ್ ಬಗ್ಗೆ ಕೇಳಿ. 🎤 ಒಮ್ಮೆ ಒತ್ತಿ ಮಾತನಾಡುತ್ತಿರಿ — ನಿಲ್ಲಿಸಲು ⏹ ಒತ್ತಿ.',ph:'ನಿಮ್ಮ ಪ್ರಶ್ನೆ…',send:'ಕಳುಹಿಸಿ',listen:'ಕೇಳುತ್ತಿದ್ದೇನೆ… ಮಾತನಾಡಿ · ನಿಲ್ಲಿಸಲು ⏹',think:'ಯೋಚಿಸುತ್ತಿದ್ದೇನೆ…',speak:'ಉತ್ತರ ಹೇಳುತ್ತಿದ್ದೇನೆ…',voice:'ಧ್ವನಿ ಉತ್ತರ',hear:'ಕೇಳಿ',ask:'ಧ್ವನಿಯಲ್ಲಿ ಕೇಳಿ',stop:'ಧ್ವನಿ ಸಂಭಾಷಣೆ ನಿಲ್ಲಿಸಿ',noVoice:'ಈ ಫೋನ್‌ನಲ್ಲಿ ಧ್ವನಿ ಸೌಲಭ್ಯವಿಲ್ಲ. ಪ್ರಶ್ನೆ ಬರೆದು ಕಳುಹಿಸಿ, ಉತ್ತರ ಹೇಳುತ್ತೇನೆ.',noMic:'ಮೈಕ್ ಅನುಮತಿ ಕೊಟ್ಟು 🎤 ಒತ್ತಿ ಮಾತನಾಡಿ. ಅಥವಾ ಬರೆದು ಕೇಳಿ.'},
  hi:{title:'YT Cabs सहायता',greet:'नमस्ते! किराया या बुकिंग के बारे में पूछिए। 🎤 एक बार दबाकर बात करते रहिए — रोकने के लिए ⏹ दबाइए।',ph:'आपका सवाल…',send:'भेजें',listen:'सुन रहा हूँ… बोलिए · रोकने के लिए ⏹',think:'सोच रहा हूँ…',speak:'जवाब दे रहा हूँ…',voice:'आवाज़ जवाब',hear:'सुनिए',ask:'आवाज़ में पूछिए',stop:'आवाज़ बातचीत रोकें',noVoice:'इस फोन में आवाज़ सुविधा नहीं है। सवाल लिखकर भेजिए, मैं जवाब दूँगा।',noMic:'माइक अनुमति देकर 🎤 दबाकर बोलिए। या लिखकर पूछिए।'},
  bn:{title:'YT Cabs সহায়তা',greet:'নমস্কার! ভাড়া বা বুকিং সম্পর্কে জিজ্ঞাসা করুন। 🎤 একবার চাপ দিয়ে কথা বলতে থাকুন — থামাতে ⏹ চাপুন।',ph:'আপনার প্রশ্ন…',send:'পাঠান',listen:'শুনছি… বলুন · থামাতে ⏹',think:'ভাবছি…',speak:'উত্তর দিচ্ছি…',voice:'ভয়েস উত্তর',hear:'শুনুন',ask:'ভয়েসে জিজ্ঞাসা করুন',stop:'ভয়েস কথোপকথন থামান',noVoice:'এই ফোনে ভয়েস সুবিধা নেই। প্রশ্ন লিখে পাঠান, উত্তর দেব।',noMic:'মাইক অনুমতি দিয়ে 🎤 চাপ দিয়ে বলুন। অথবা লিখে জিজ্ঞাসা করুন।'},
  mr:{title:'YT Cabs मदत',greet:'नमस्कार! भाडे किंवा बुकिंगबद्दल विचारा. 🎤 एकदा दाबून बोलत राहा — थांबवण्यासाठी ⏹ दाबा.',ph:'तुमचा प्रश्न…',send:'पाठवा',listen:'ऐकत आहे… बोला · थांबवण्यासाठी ⏹',think:'विचार करत आहे…',speak:'उत्तर देत आहे…',voice:'आवाज उत्तर',hear:'ऐका',ask:'आवाजात विचारा',stop:'आवाज संभाषण थांबवा',noVoice:'या फोनमध्ये आवाज सुविधा नाही. प्रश्न लिहून पाठवा, उत्तर देईन.',noMic:'माइक परवानगी देऊन 🎤 दाबून बोला. किंवा लिहून विचारा.'},
  gu:{title:'YT Cabs મદદ',greet:'નમસ્તે! ભાડું કે બુકિંગ વિશે પૂછો. 🎤 એકવાર દબાવીને વાત કરતા રહો — રોકવા ⏹ દબાવો.',ph:'તમારો પ્રશ્ન…',send:'મોકલો',listen:'સાંભળું છું… બોલો · રોકવા ⏹',think:'વિચારું છું…',speak:'જવાબ આપું છું…',voice:'અવાજ જવાબ',hear:'સાંભળો',ask:'અવાજમાં પૂછો',stop:'અવાજ વાતચીત રોકો',noVoice:'આ ફોનમાં અવાજ સુવિધા નથી. પ્રશ્ન લખીને મોકલો, જવાબ આપીશ.',noMic:'માઇક પરવાનગી આપી 🎤 દબાવીને બોલો. અથવા લખીને પૂછો.'},
  pa:{title:'YT Cabs ਮਦਦ',greet:'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ! ਕਿਰਾਇਆ ਜਾਂ ਬੁਕਿੰਗ ਬਾਰੇ ਪੁੱਛੋ। 🎤 ਇੱਕ ਵਾਰ ਦਬਾ ਕੇ ਗੱਲ ਕਰਦੇ ਰਹੋ — ਰੋਕਣ ਲਈ ⏹ ਦਬਾਓ।',ph:'ਤੁਹਾਡਾ ਸਵਾਲ…',send:'ਭੇਜੋ',listen:'ਸੁਣ ਰਿਹਾ ਹਾਂ… ਬੋਲੋ · ਰੋਕਣ ਲਈ ⏹',think:'ਸੋਚ ਰਿਹਾ ਹਾਂ…',speak:'ਜਵਾਬ ਦੇ ਰਿਹਾ ਹਾਂ…',voice:'ਆਵਾਜ਼ ਜਵਾਬ',hear:'ਸੁਣੋ',ask:'ਆਵਾਜ਼ ਵਿੱਚ ਪੁੱਛੋ',stop:'ਆਵਾਜ਼ ਗੱਲਬਾਤ ਰੋਕੋ',noVoice:'ਇਸ ਫ਼ੋਨ ਵਿੱਚ ਆਵਾਜ਼ ਸਹੂਲਤ ਨਹੀਂ ਹੈ। ਸਵਾਲ ਲਿਖ ਕੇ ਭੇਜੋ, ਜਵਾਬ ਦੇਵਾਂਗਾ।',noMic:'ਮਾਈਕ ਇਜਾਜ਼ਤ ਦੇ ਕੇ 🎤 ਦਬਾ ਕੇ ਬੋਲੋ। ਜਾਂ ਲਿਖ ਕੇ ਪੁੱਛੋ।'},
  or:{title:'YT Cabs ସହାୟତା',greet:'ନମସ୍କାର! ଭଡ଼ା ବା ବୁକିଂ ବିଷୟରେ ପଚାରନ୍ତୁ। 🎤 ଥରେ ଦବାଇ କଥା ହେଉଥାନ୍ତୁ — ଅଟକାଇବାକୁ ⏹ ଦବାନ୍ତୁ।',ph:'ଆପଣଙ୍କ ପ୍ରଶ୍ନ…',send:'ପଠାନ୍ତୁ',listen:'ଶୁଣୁଛି… କୁହନ୍ତୁ · ଅଟକାଇବାକୁ ⏹',think:'ଭାବୁଛି…',speak:'ଉତ୍ତର ଦେଉଛି…',voice:'ସ୍ୱର ଉତ୍ତର',hear:'ଶୁଣନ୍ତୁ',ask:'ସ୍ୱରରେ ପଚାରନ୍ତୁ',stop:'ସ୍ୱର କଥାବାର୍ତ୍ତା ଅଟକାନ୍ତୁ',noVoice:'ଏହି ଫୋନରେ ସ୍ୱର ସୁବିଧା ନାହିଁ। ପ୍ରଶ୍ନ ଲେଖି ପଠାନ୍ତୁ, ଉତ୍ତର ଦେବି।',noMic:'ମାଇକ୍ ଅନୁମତି ଦେଇ 🎤 ଦବାଇ କୁହନ୍ତୁ। କିମ୍ବା ଲେଖି ପଚାରନ୍ତୁ।'},
  ur:{title:'YT Cabs مدد',greet:'السلام علیکم! کرایہ یا بکنگ کے بارے میں پوچھیں۔ 🎤 ایک بار دبا کر بات کرتے رہیں — روکنے کے لیے ⏹ دبائیں۔',ph:'آپ کا سوال…',send:'بھیجیں',listen:'سن رہا ہوں… بولیں · روکنے کے لیے ⏹',think:'سوچ رہا ہوں…',speak:'جواب دے رہا ہوں…',voice:'آواز جواب',hear:'سنیں',ask:'آواز میں پوچھیں',stop:'آواز گفتگو روکیں',noVoice:'اس فون میں آواز سہولت نہیں ہے۔ سوال لکھ کر بھیجیں، جواب دوں گا۔',noMic:'مائیک اجازت دے کر 🎤 دبا کر بولیں۔ یا لکھ کر پوچھیں۔'},
};
const supT = k => (SUPPORT_UI[supportChatLang()] || SUPPORT_UI.en)[k] || SUPPORT_UI.en[k] || k;
const supportSpeechLang = () => (SUPPORT_LANGS[supportChatLang()] || SUPPORT_LANGS.en).speech;
// TTS must speak the FULL reply: one long utterance gets cut after a few
// words on Chrome/Android (15s bug) and iOS. Fix: short sentence chunks
// queued one-by-one, utterance refs kept (GC cut), resume() keepalive,
// delayed start after cancel(), per-chunk watchdog + one retry, and a
// generation token so stop/new reply kills the old queue cleanly.
let supportSpeechGen = 0, supportSpeechKeepalive = null, supportUtterances = [];
const SUPPORT_BRAND_SAY = {ta:'ஒய் டி கேப்ஸ்',hi:'वाई टी कैब्स',te:'వై టీ క్యాబ్స్',ml:'വൈ ടി ക്യാബ്സ്',kn:'ವೈ ಟಿ ಕ್ಯಾಬ್ಸ್',bn:'ওয়াই টি ক্যাবস',mr:'वाय टी कॅब्स',gu:'વાય ટી કેબ્સ',pa:'ਵਾਈ ਟੀ ਕੈਬਸ',or:'ୱାଇ ଟି କ୍ୟାବ୍ସ',ur:'وائی ٹی کیبز'};
function supportSpeechChunks(text, langCode) {
  const lc = String(langCode || supportChatLang()).slice(0,2);
  let t = String(text || '')
    .replace(/YT\s*Cabs/gi, SUPPORT_BRAND_SAY[lc] || 'Y T Cabs')
    .replace(/\bOnline\b/gi, lc==='ta' ? 'ஆன்லைன்' : 'online')
    .replace(/\bSOS\b/g, lc==='ta' ? 'எஸ் ஓ எஸ்' : 'S O S')
    .replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, ' ')
    .replace(/[*_#`>]/g, ' ')
    .replace(/₹\s*/g, supportChatLang() === 'ta' ? 'ரூபாய் ' : 'rupees ')
    .replace(/(\d)\s*%/g, supportChatLang() === 'ta' ? '$1 சதவீதம்' : '$1 percent')
    .replace(/(\d)\s*km\b/gi, supportChatLang() === 'ta' ? '$1 கிலோமீட்டர்' : '$1 kilometres')
    .replace(/\s+/g, ' ').trim();
  if (!t) return [];
  const sentences = t.match(/[^.!?।\n]+[.!?।]?/g) || [t];
  const chunks = [];
  for (const sent of sentences) {
    let rest = sent.trim();
    const MAXC = 55; // short chunks = clear, slow speech in every Indian language
    while (rest.length > MAXC) {
      let cut = rest.lastIndexOf(' ', MAXC);
      if (cut < 20) cut = rest.indexOf(' ', 35);
      if (cut < 0) break;
      chunks.push(rest.slice(0, cut).trim()); rest = rest.slice(cut).trim();
    }
    if (rest) chunks.push(rest);
  }
  return chunks.filter(Boolean);
}
function stopSupportSpeech() {
  supportSpeechGen++;
  clearInterval(supportSpeechKeepalive); supportSpeechKeepalive = null;
  supportUtterances = []; supportSpeaking = false; syncRobotSpeaking();
  try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch {}
  try { const n = ytNative(); if (n && n.stopSpeak) n.stopSpeak(); } catch {}
}
function speakSupport(text, onDone, force, langOverride, slow) {
  const gen = ++supportSpeechGen;
  let finished = false;
  const done = () => {
    if (finished || gen !== supportSpeechGen) return;
    finished = true; supportSpeaking = false; syncRobotSpeaking();
    clearInterval(supportSpeechKeepalive); supportSpeechKeepalive = null;
    supportUtterances = [];
    if (onDone) onDone();
  };
  try {
    if ((!force && !supportVoiceReply) || !text) { done(); return; }
    const nativeTts = ytNative();
    if (nativeTts && nativeTts.speak && !window.speechSynthesis) {
      const lang0 = langOverride ? (SUPPORT_LANGS[langOverride] || SUPPORT_LANGS.en).speech : supportSpeechLang();
      supportSpeaking = true; syncRobotSpeaking();
      window.__ytSpeakDone = () => { if (gen === supportSpeechGen) done(); };
      try { nativeTts.speak(String(text), lang0, slow ? 0.68 : 0.8); }
      catch { done(); return; }
      setTimeout(() => { if (gen === supportSpeechGen && !finished) done(); }, 8000 + String(text).length * 420);
      return;
    }
    if (!window.speechSynthesis) { done(); return; }
    const langCode0 = langOverride ? (SUPPORT_LANGS[langOverride] || SUPPORT_LANGS.en).speech : supportSpeechLang();
    const chunks = supportSpeechChunks(text, langCode0);
    if (!chunks.length) { done(); return; }
    const wasSpeaking = speechSynthesis.speaking || speechSynthesis.pending;
    if (wasSpeaking) speechSynthesis.cancel();
    supportSpeaking = true; syncRobotSpeaking();
    // Chrome keepalive: long speech silently pauses; resume() revives it.
    clearInterval(supportSpeechKeepalive);
    supportSpeechKeepalive = setInterval(() => {
      if (gen !== supportSpeechGen) return;
      try { if (speechSynthesis.paused) speechSynthesis.resume(); } catch {}
    }, 4000);
    const langCode = (/[\u0B80-\u0BFF]/.test(text) && supportChatLang() === 'ta' && !langOverride) ? 'ta-IN' : langCode0;
    const pickVoice = () => { // best clear voice for this language
      const voices = speechSynthesis.getVoices() || [];
      const score = v => { if (!v.lang) return -1; const l = v.lang.toLowerCase().replace('_','-');
        let n = l === langCode.toLowerCase() ? 100 : l.startsWith(langCode.slice(0,2).toLowerCase()) ? 60 : -1;
        if (n < 0) return -1;
        if (v.localService) n += 10;
        if (/google|microsoft|natural|neural|premium|enhanced/i.test(v.name||'')) n += 15;
        if (/compact|eloquence|espeak/i.test(v.name||'')) n -= 30;
        return n; };
      return voices.map(v=>[score(v),v]).filter(x=>x[0]>=0).sort((a,b)=>b[0]-a[0])[0]?.[1] || null;
    };
    let idx = 0, retried = false;
    const speakNext = () => {
      if (gen !== supportSpeechGen || finished) return;
      if (idx >= chunks.length) { done(); return; }
      const chunk = chunks[idx];
      const u = new SpeechSynthesisUtterance(chunk);
      supportUtterances.push(u); // keep ref: GC'd utterance = voice cut
      u.lang = langCode; u.rate = slow ? 0.68 : 0.8; u.pitch = 0.95; u.volume = 1; // slow + clear
      const v = pickVoice(); if (v) u.voice = v;
      let advanced = false;
      const advance = retry => {
        if (advanced || gen !== supportSpeechGen) return;
        advanced = true; clearTimeout(watchdog);
        if (retry && !retried) { retried = true; setTimeout(speakNext, 250); return; }
        retried = false; idx++; setTimeout(speakNext, 220); // pause between sentences
      };
      u.onend = () => advance(false);
      u.onerror = e => advance(e && e.error !== 'canceled' && e.error !== 'interrupted');
      // Watchdog only if onend never fires (generous: ~5 chars/sec + buffer).
      const watchdog = setTimeout(() => advance(false), 8000 + chunk.length * 380);
      try { speechSynthesis.speak(u); } catch { advance(true); }
    };
    // cancel() + immediate speak() cuts the first words on Chrome: delay.
    setTimeout(() => { if (gen === supportSpeechGen) speakNext(); }, wasSpeaking ? 180 : 30);
  } catch { done(); }
}
if (window.speechSynthesis) { try { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices(); } catch {} }
function stopSupportVoice() { // user stop / panel close / logout / 401: end the continuous conversation
  supportVoiceMode = false; supportPendingVoice = null;
  supportVoiceSession++; // final65 invalidate every in-flight recognition callback
  clearTimeout(supportRestartTimer);
  // final65: detach handlers BEFORE abort/stop — web SpeechRecognition
  // still delivers final onresult/onend after stop(), and those
  // callbacks used to resurrect the draft / push messages / restart
  // listening after logout, even into the next account's session.
  try {
    if (supportRecog) {
      supportRecog.onresult = null; supportRecog.onerror = null; supportRecog.onend = null;
      if (supportRecog.abort) supportRecog.abort(); else supportRecog.stop();
    }
  } catch {}
  try { window.__ytVoiceResult = () => {}; } catch {} // native result after stop/logout goes nowhere
  try { const n = ytNative(); if (n && n.stopVoiceInput) n.stopVoiceInput(); } catch {}
  supportListening = false; supportRecog = null;
  stopSupportSpeech();
}
function restartSupportListening(delay = 350) {
  clearTimeout(supportRestartTimer);
  if (!supportVoiceMode || !supportOpen || supportBusy || supportSpeaking) return;
  supportRestartTimer = setTimeout(() => { if (supportVoiceMode && supportOpen && !supportBusy && !supportSpeaking && !supportListening) startSupportListening(); }, delay);
}
function waShareLink() {
  const text = `🚕 YT Cabs · ${L('கரூர்', 'Karur')}
${L('முதல் 5 km ₹100', 'First 5 km Rs.100')}
${L('முன்பதிவு செய்ய', 'Book here')}: https://yt-cabs.islive.here`;
  return 'https://wa.me/?text=' + encodeURIComponent(text);
}
function drawDailyAd() { const box = $('#dailyAd'); if (box) { box.hidden = true; box.innerHTML = ''; } } // final49: offer/ad banner removed
async function loadDailyAd() { drawDailyAd(); }


// Repeat-confirm (all Indian languages): robot repeats what it heard, user
// says yes/no (voice or button) before the question is sent. Prevents
// misheard Tamil/Hindi/etc. questions going to the AI wrong.
const SUPPORT_CONFIRM = {
  ta:{heard:q=>`நீங்கள் கேட்டது: ${q}. சரியா? ஆமாம், இல்லை என்று சொல்லுங்கள்.`,yes:'ஆமாம், சரி',no:'இல்லை, மறுபடி',again:'சரி, மறுபடி சொல்லுங்கள்.',yesWords:['ஆமாம்','ஆமா','சரி','yes','ok'],noWords:['இல்லை','இல்ல','தப்பு','no']},
  en:{heard:q=>`You asked: ${q}. Is that right? Say yes or no.`,yes:'Yes, correct',no:'No, repeat',again:'Okay, please say it again.',yesWords:['yes','correct','right','ok'],noWords:['no','wrong']},
  hi:{heard:q=>`आपने पूछा: ${q}. सही है? हाँ या नहीं बोलिए।`,yes:'हाँ, सही',no:'नहीं, फिर से',again:'ठीक है, फिर से बोलिए।',yesWords:['हाँ','हां','सही','yes'],noWords:['नहीं','गलत','no']},
  te:{heard:q=>`మీరు అడిగింది: ${q}. సరైనదేనా? అవును లేదా కాదు చెప్పండి.`,yes:'అవును, సరి',no:'కాదు, మళ్లీ',again:'సరే, మళ్లీ చెప్పండి.',yesWords:['అవును','సరి','yes'],noWords:['కాదు','తప్పు','no']},
  ml:{heard:q=>`നിങ്ങൾ ചോദിച്ചത്: ${q}. ശരിയാണോ? അതെ അല്ലെങ്കിൽ അല്ല എന്ന് പറയൂ.`,yes:'അതെ, ശരി',no:'അല്ല, വീണ്ടും',again:'ശരി, വീണ്ടും പറയൂ.',yesWords:['അതെ','ശരി','yes'],noWords:['അല്ല','തെറ്റ്','no']},
  kn:{heard:q=>`ನೀವು ಕೇಳಿದ್ದು: ${q}. ಸರಿಯೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಹೇಳಿ.`,yes:'ಹೌದು, ಸರಿ',no:'ಇಲ್ಲ, ಮತ್ತೆ',again:'ಸರಿ, ಮತ್ತೆ ಹೇಳಿ.',yesWords:['ಹೌದು','ಸರಿ','yes'],noWords:['ಇಲ್ಲ','ತಪ್ಪು','no']},
  bn:{heard:q=>`আপনি জিজ্ঞাসা করেছেন: ${q}. ঠিক আছে? হ্যাঁ বা না বলুন।`,yes:'হ্যাঁ, ঠিক',no:'না, আবার',again:'ঠিক আছে, আবার বলুন।',yesWords:['হ্যাঁ','ঠিক','yes'],noWords:['না','ভুল','no']},
  mr:{heard:q=>`तुम्ही विचारले: ${q}. बरोबर आहे का? हो किंवा नाही म्हणा.`,yes:'हो, बरोबर',no:'नाही, पुन्हा',again:'ठीक आहे, पुन्हा म्हणा.',yesWords:['हो','बरोबर','yes'],noWords:['नाही','चूक','no']},
  gu:{heard:q=>`તમે પૂછ્યું: ${q}. બરાબર છે? હા અથવા ના કહો.`,yes:'હા, બરાબર',no:'ના, ફરી',again:'બરાબર, ફરી કહો.',yesWords:['હા','બરાબર','yes'],noWords:['ના','ખોટું','no']},
  pa:{heard:q=>`ਤੁਸੀਂ ਪੁੱਛਿਆ: ${q}. ਠੀਕ ਹੈ? ਹਾਂ ਜਾਂ ਨਹੀਂ ਕਹੋ।`,yes:'ਹਾਂ, ਠੀਕ',no:'ਨਹੀਂ, ਫਿਰ',again:'ਠੀਕ ਹੈ, ਫਿਰ ਕਹੋ।',yesWords:['ਹਾਂ','ਠੀਕ','yes'],noWords:['ਨਹੀਂ','ਗਲਤ','no']},
  or:{heard:q=>`ଆପଣ ପଚାରିଲେ: ${q}. ଠିକ୍ ଅଛି? ହଁ କିମ୍ବା ନା କୁହନ୍ତୁ।`,yes:'ହଁ, ଠିକ୍',no:'ନା, ପୁଣି',again:'ଠିକ୍ ଅଛି, ପୁଣି କୁହନ୍ତୁ।',yesWords:['ହଁ','ଠିକ୍','yes'],noWords:['ନା','ଭୁଲ','no']},
  ur:{heard:q=>`آپ نے پوچھا: ${q}. ٹھیک ہے؟ ہاں یا نہیں کہیں۔`,yes:'ہاں، ٹھیک',no:'نہیں، پھر',again:'ٹھیک ہے، پھر کہیں۔',yesWords:['ہاں','ٹھیک','yes'],noWords:['نہیں','غلط','no']},
};
const supConfirm = () => SUPPORT_CONFIRM[supportChatLang()] || SUPPORT_CONFIRM.en;
function confirmVoiceQuestion(q) {
  supportPendingVoice = { q };
  drawSupport();
  speakSupport(supConfirm().heard(q), () => restartSupportListening(250));
}
function resolveVoiceConfirm(ok) {
  const pend = supportPendingVoice; supportPendingVoice = null;
  if (!pend) { drawSupport(); return; }
  if (ok) { drawSupport(); sendSupport(pend.q, true); }
  else { drawSupport(); speakSupport(supConfirm().again, () => restartSupportListening(250)); }
}

async function sendSupport(qOverride, viaVoice) {
  const input = $('#supInput'); const q = String(qOverride ?? input?.value ?? '').trim();
  if (!q || supportBusy) { restartSupportListening(); return; }
  supportDraft = '';
  const switchTo = detectSupportLangSwitch(q); // chat-only switch, interface unchanged
  if (switchTo) { supportLang = switchTo; try { localStorage.setItem('yt_support_lang', switchTo); } catch {} }
  const gen = supportGen; // final64 logout/401 bumps this; stale reply dropped
  supportMsgs.push({ role: 'user', text: q }); supportBusy = true; drawSupport();
  const box = $('#supMsgs'); if (box) box.scrollTop = box.scrollHeight;
  let reply = '';
  if (!navigator.onLine) reply = offlineHelpReply(q); // saved answers/rules only — no fake offline AI
  else try {
    const r = await api('/api/support-chat', { body: { message: q, history: supportMsgs.slice(-7, -1), chatLang: supportChatLang() } });
    if (gen !== supportGen) return; // logged out / 401 meanwhile: no push/speak/cache
    if (r.lang && SUPPORT_LANGS[r.lang]) { supportLang = r.lang; try { localStorage.setItem('yt_support_lang', r.lang); } catch {} }
    reply = helpReplySafe(r.reply || ''); // final57 frontend filter before display/cache
    if (reply) helpCacheSave(q, reply);
  } catch (e) { if (gen !== supportGen) return; // cleanup already reset busy/panel
    if (e.status === 401) { supportBusy = false; drawSupport(); return; } // final64 session gone: no push/speak
    reply = e.status === 0 ? offlineHelpReply(q) : helpReplySafe(e.message); } // final59 error messages filtered too
  if (gen !== supportGen) return; // never push/speak after cleanup
  supportMsgs.push({ role: 'bot', text: reply });
  supportBusy = false; drawSupport();
  const b2 = $('#supMsgs'); if (b2) b2.scrollTop = b2.scrollHeight;
  if (viaVoice || supportVoiceMode) {
    // Mic stays off only while AI speaks (no echo), then auto-restarts — call-like, no re-tap.
    speakSupport(reply, () => restartSupportListening());
    if (supportOpen) drawSupport();
  } else { const i2 = $('#supInput'); if (i2) i2.focus(); }
}
function startSupportListening() {
  if (!supportVoiceMode || !supportOpen || supportListening || supportBusy || supportSpeaking) return;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const nativeMic = ytNative();
  if (!SR && nativeMic && nativeMic.startVoiceInput) {
    if (!supportSpeaking) stopSupportSpeech();
    supportListening = true; drawSupport();
    const myGen = supportGen, mySession = ++supportVoiceSession; // final65 logout/stop invalidates this callback
    window.__ytVoiceResult = (text, err) => {
      if (myGen !== supportGen || mySession !== supportVoiceSession) return; // logged out / stopped meanwhile
      supportListening = false;
      if (!supportVoiceMode || !supportOpen) { if (supportOpen) drawSupport(); return; }
      const q = String(text || '').trim();
      if (err === 'not-allowed') {
        supportVoiceMode = false;
        supportMsgs.push({ role: 'bot', text: supT('noMic') }); drawSupport(); return;
      }
      if (q) {
        supportDraft = q; const i = $('#supInput'); if (i) i.value = q;
        if (supportPendingVoice) {
          const low = q.toLowerCase(), c = supConfirm();
          if (c.noWords.some(w => low.includes(w))) resolveVoiceConfirm(false);
          else if (c.yesWords.some(w => low.includes(w))) resolveVoiceConfirm(true);
          else { supportPendingVoice = null; confirmVoiceQuestion(q); }
        } else if (/^(மறுபடி|மீண்டும்|repeat|again|फिर से|మళ్లీ|വീണ്ടും|ಮತ್ತೆ)/i.test(q)) {
          const last = [...supportMsgs].reverse().find(m => m.role === 'bot');
          if (last) speakSupport(last.text, () => restartSupportListening(), true, null, true); else restartSupportListening(400);
        } else confirmVoiceQuestion(q);
      } else { drawSupport(); restartSupportListening(600); }
    };
    try { nativeMic.startVoiceInput(supportSpeechLang()); }
    catch { supportListening = false; restartSupportListening(800); }
    return;
  }
  if (!SR) {
    supportVoiceMode = false;
    supportMsgs.push({ role: 'bot', text: supT('noVoice') });
    drawSupport(); const i = $('#supInput'); if (i) i.focus(); return;
  }
  if (!supportSpeaking) stopSupportSpeech();
  const rec = new SR();
  supportRecog = rec;
  const myGen = supportGen, mySession = ++supportVoiceSession; // final65 logout/401/stop invalidates these callbacks
  const staleRec = () => myGen !== supportGen || mySession !== supportVoiceSession || supportRecog !== rec;
  rec.lang = supportSpeechLang(); rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 3;
  let finalText = '', fatal = false;
  rec.onresult = e => {
    if (staleRec()) return; // final65 heard before logout must not refill draft/input
    let interim = '';
    for (const r of e.results) {
      // pick clearest alternative: confidence + native-script match for chat language
      let best = r[0], bestScore = -1;
      for (let ai = 0; ai < r.length; ai++) { const a = r[ai]; let sc = (a.confidence || 0.5);
        if (/[\u0900-\u0D7F\u0600-\u06FF]/.test(a.transcript || '')) sc += 0.15;
        if (sc > bestScore) { bestScore = sc; best = a; } }
      if (r.isFinal) finalText += best.transcript; else interim += best.transcript;
    }
    supportDraft = (finalText || interim).trim();
    const i = $('#supInput'); if (i) i.value = supportDraft;
  };
  rec.onerror = e => {
    if (staleRec()) return; // final65 no bot message pushed after logout/401 cleanup
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
      fatal = true; supportVoiceMode = false;
      supportMsgs.push({ role: 'bot', text: supT('noMic') });
    }
    // no-speech / aborted / network: silent auto-restart in onend, conversation continues
  };
  rec.onend = () => {
    if (staleRec()) return; // final65 old session must not confirm/restart into a new account
    supportListening = false; if (supportRecog === rec) supportRecog = null;
    const q = finalText.trim();
    if (fatal || !supportVoiceMode || !supportOpen) { if (supportOpen) drawSupport(); return; }
    if (q) {
      if (supportPendingVoice) { // user answering yes/no to repeat-confirm
        const low = q.toLowerCase(), c = supConfirm();
        if (c.noWords.some(w => low.includes(w))) resolveVoiceConfirm(false);
        else if (c.yesWords.some(w => low.includes(w))) resolveVoiceConfirm(true);
        else { supportPendingVoice = null; confirmVoiceQuestion(q); } // said a new question instead
      } else if (/^(மறுபடி|மீண்டும்|repeat|again|फिर से|మళ్లీ|വീണ്ടും|ಮತ್ತೆ)/i.test(q)) {
        const last = [...supportMsgs].reverse().find(m => m.role === 'bot');
        if (last) speakSupport(last.text, () => restartSupportListening(), true, null, true); else restartSupportListening(400);
      } else confirmVoiceQuestion(q); // always repeat + confirm voice questions
    }
    else { drawSupport(); restartSupportListening(600); } // silence: keep listening
  };
  try { rec.start(); supportListening = true; drawSupport(); }
  catch { supportListening = false; supportRecog = null; restartSupportListening(800); }
}

// ---------- final30: animated AI robot (Help FAB + login welcome) ----------
function robotSvg(cls) {
  return `<svg class="yt-robot ${idAttr(cls)}${supportSpeaking ? ' speaking' : ''}" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <line x1="32" y1="6" x2="32" y2="14" stroke="#111" stroke-width="3" stroke-linecap="round"/>
    <circle class="robot-antenna" cx="32" cy="5" r="4" fill="#f5c518" stroke="#111" stroke-width="2"/>
    <rect x="4" y="26" width="7" height="14" rx="3.5" fill="#111"/>
    <rect x="53" y="26" width="7" height="14" rx="3.5" fill="#111"/>
    <rect x="10" y="13" width="44" height="40" rx="13" fill="#f5c518" stroke="#111" stroke-width="3"/>
    <rect x="16" y="20" width="32" height="24" rx="9" fill="#111"/>
    <circle class="robot-eye" cx="25" cy="30" r="3.4" fill="#fff"/>
    <circle class="robot-eye" cx="39" cy="30" r="3.4" fill="#fff"/>
    <rect class="robot-mouth" x="26" y="38" width="12" height="3" rx="1.5" fill="#f5c518"/>
    <circle cx="20" cy="38" r="2.4" fill="#ff9d9d" opacity=".85"/>
    <circle cx="44" cy="38" r="2.4" fill="#ff9d9d" opacity=".85"/>
  </svg>`;
}
function syncRobotSpeaking() {
  document.querySelectorAll('.yt-robot').forEach(el => el.classList.toggle('speaking', !!supportSpeaking));
}
const speakName = n => String(n || '').replace(/[^\p{L}\p{M}\s.'-]/gu, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 2).join(' ').slice(0, 40);
let welcomeTimer = null;
function robotWelcome(role, name) {
  const nm = speakName(name);
  const ta = lang === 'ta';
  const text = role === 'driver'
    ? (ta ? `வணக்கம் ${nm}! YT Cabs-க்கு வரவேற்கிறோம். நல்ல பயணம் கிடைக்கட்டும். Online போகலாமா?`
          : `Hello ${nm}! Welcome to YT Cabs. Wishing you good trips. Ready to go online?`)
    : (ta ? `வணக்கம் ${nm}! YT Cabs-க்கு வரவேற்கிறோம். எங்கே போக வேண்டும்?`
          : `Hello ${nm}! Welcome to YT Cabs. Where would you like to go?`);
  document.querySelectorAll('#ytWelcome').forEach(el => el.remove());
  const card = document.createElement('div');
  card.id = 'ytWelcome'; card.className = 'yt-welcome'; card.setAttribute('role', 'status');
  card.innerHTML = `${robotSvg('robot-big')}<div class="yt-welcome-text">${esc(text)}</div>`;
  card.onclick = () => { stopSupportSpeech(); card.remove(); };
  document.body.appendChild(card);
  requestAnimationFrame(() => card.classList.add('show'));
  clearTimeout(welcomeTimer);
  const hide = () => { card.classList.remove('show'); setTimeout(() => card.remove(), 350); };
  welcomeTimer = setTimeout(hide, 9000);
  speakSupport(text, () => { clearTimeout(welcomeTimer); welcomeTimer = setTimeout(hide, 1200); }, true, ta ? 'ta' : 'en');
}
function robotHelpGreet() {
  const nm = speakName(store.get('yt_cust_name') || (driverState && driverState.me && driverState.me.name) || '');
  const c = supportChatLang();
  const text = c === 'ta'
    ? `வணக்கம்${nm ? ' ' + nm : ''}! நான் YT Cabs AI உதவி. கட்டணம், முன்பதிவு பற்றி கேளுங்கள்.`
    : c === 'en'
    ? `Hello${nm ? ' ' + nm : ''}! I am the YT Cabs AI help. Ask me about fares or booking.`
    : supT('greet');
  speakSupport(text);
}

function drawSupport() {
  const root = $('#supportRoot'); if (!root) return;
  const msgs = supportMsgs.map((m, i) => `<div class="sup-msg ${m.role === 'bot' ? 'bot' : 'user'}">${esc(m.text)}${m.role === 'bot' ? ` <button class="sup-speak" data-sup-speak="${i}" aria-label="${supT('hear')}">🔊</button>` : ''}</div>`).join('');
  root.innerHTML = `
    ${supportOpen ? `<section class="support-panel" aria-label="${supT('title')}">
      <div class="support-head"><b class="support-head-title">${robotSvg('robot-small')}${supT('title')}</b>
      <span class="support-head-btns"><button class="sup-voice-toggle" id="supVoiceToggle" aria-label="${supT('voice')}" title="${supT('voice')}">${supportVoiceReply ? '🔊' : '🔇'}</button>
      <button class="drawer-close" id="supClose" aria-label="${L('மூடு', 'Close')}">✕</button></span></div>
      <div class="support-msgs" id="supMsgs">${msgs || `<div class="sup-msg bot">${supT('greet')}</div>`}</div>
      ${supportPendingVoice ? `<div class="sup-confirm"><span>${esc(supConfirm().heard(supportPendingVoice.q))}</span><span class="sup-confirm-btns"><button id="supConfirmYes">✅ ${esc(supConfirm().yes)}</button><button id="supConfirmNo">🔁 ${esc(supConfirm().no)}</button></span></div>` : ''}
      ${supportVoiceMode ? `<div class="sup-status">${supportSpeaking ? '🔊 ' + supT('speak') : supportBusy ? '⏳ ' + supT('think') : '🎤 ' + supT('listen')}</div>` : ''}
      <div class="support-row"><button class="sup-mic${supportVoiceMode ? ' listening' : ''}" id="supMic" aria-label="${supportVoiceMode ? supT('stop') : supT('ask')}">${supportVoiceMode ? '⏹' : '🎤'}</button><input id="supInput" maxlength="500" value="${esc(supportDraft)}" placeholder="${supT('ph')}">
      <button id="supSend" ${supportBusy ? 'disabled' : ''}>${supportBusy ? '…' : supT('send')}</button></div>
    </section>` : ''}
    <button class="support-fab" id="supFab" aria-label="${L('AI உதவி', 'AI Help')}">${robotSvg('robot-fab')}<span>${L('உதவி', 'Help')}</span></button>`;
  const fab = $('#supFab'); if (fab) fab.onclick = () => { supportOpen = !supportOpen; if (!supportOpen) stopSupportVoice(); drawSupport(); if (supportOpen) robotHelpGreet(); const i = $('#supInput'); if (i && matchMedia('(pointer:fine)').matches) i.focus(); };
  const close = $('#supClose'); if (close) close.onclick = () => { supportOpen = false; stopSupportVoice(); drawSupport(); };
  const vt = $('#supVoiceToggle'); if (vt) vt.onclick = () => { supportVoiceReply = !supportVoiceReply; try { localStorage.setItem('yt_support_voice', supportVoiceReply ? '1' : '0'); } catch {} if (!supportVoiceReply) { stopSupportSpeech(); restartSupportListening(); } drawSupport(); };
  root.querySelectorAll('[data-sup-speak]').forEach(b => b.onclick = () => speakSupport(supportMsgs[+b.dataset.supSpeak]?.text || '', null, true, null, true));
  const cy = $('#supConfirmYes'); if (cy) cy.onclick = () => resolveVoiceConfirm(true);
  const cn = $('#supConfirmNo'); if (cn) cn.onclick = () => resolveVoiceConfirm(false);
  const btn = $('#supSend'); if (btn) btn.onclick = () => sendSupport();
  const input = $('#supInput');
  if (input) { input.onkeydown = e => { if (e.key === 'Enter') sendSupport(); }; input.oninput = () => { supportDraft = input.value; }; }
  const mic = $('#supMic');
  if (mic) mic.onclick = () => {
    if (supportVoiceMode) { stopSupportVoice(); drawSupport(); return; } // user taps stop
    supportVoiceMode = true; supportVoiceReply = true;
    try { localStorage.setItem('yt_support_voice', '1'); } catch {}
    startSupportListening();
  };
}

// ---------- shell ----------
// City-limits banner + today's-offer ad: customer booking view only.
// Hidden on Driver/Admin (incl. their login/register screens), back on Book.
function syncPromoVisibility() {
  const show = view === 'book';
  const banner = $('#banner'); if (banner) banner.hidden = !show;
  if (show) drawDailyAd();
  else { const ad = $('#dailyAd'); if (ad) ad.hidden = true; }
}

function syncTabs() { ytApplyAppTabs(); document.querySelectorAll('#tabs button').forEach(b => { const on = b.dataset.view === view; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }); syncPromoVisibility(); }
function render() {
  if (ytLockedView) view = ytLockedView; // app: never leave own view
  if (!['book', 'driver', 'admin'].includes(view)) view = 'book';
  if (view !== 'driver') { driverMenuOpen = false; document.querySelectorAll('body > #drvDrawer').forEach(el => el.remove()); }
  syncTabs(); try { clearStaleMapOwnership(); } catch {}
  try { ({ book: renderBook, driver: renderDriver, admin: renderAdmin })[view](); }
  catch (e) { // visible error + retry, never a silent loading screen
    app.innerHTML = `<div class="card sheet-static"><h3 class="card-title">⚠️ YT Cabs</h3>
      <p>${L('பக்கத்தில் பிரச்சினை — மீண்டும் முயலுங்கள்.', 'Something went wrong on this page — please try again.')}</p>
      <p class="muted">${esc(e && e.message || e)}</p>
      <button class="big" onclick="location.replace(location.pathname+(function(){var q=new URLSearchParams(location.search),p=new URLSearchParams();['app','mode'].forEach(function(k){if(q.get(k))p.set(k,q.get(k));});p.set('r',Date.now());return '?'+p.toString();})())">${L('மீண்டும் முயல்', 'Retry')}</button></div>`;
  }
  window.__ytRendered = true; // boot watchdog + APK overlay: real render done
}
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { if (ytLockedView && b.dataset.view !== ytLockedView) return; view = b.dataset.view; render(); });
$('#langBtn').onclick = () => { lang = lang === 'ta' ? 'en' : 'ta'; store.set('yt_lang', lang); applyLang(); render(); loadDailyAd(); drawSupport(); };
function applyLang() {
  document.documentElement.lang = lang;
  document.title = L('YT Cabs — கரூர் கேப் புக்கிங், முதல் 5 km ₹100', 'YT Cabs — Cab Booking in Karur | First 5 km ₹100'); // final57 keep descriptive title, not bare brand
  $('#langBtn').textContent = lang === 'ta' ? 'English' : 'தமிழ்';
  $('#banner').textContent = T[lang].banner(settings.first5Fare); // one language only
  const tag = $('#tagline'); if (tag) tag.textContent = L('நம்பகமான பயணம்', 'Reliable travel');
  const foot = $('#footer'); if (foot) { foot.hidden = false; foot.innerHTML = '<nav class="footer-links" aria-label="' + L('தொடர்பு','Contact') + '"><a href="/contact.html">' + L('தொடர்பு','Contact') + '</a></nav>'; }
  const tabLabels = { book: L('முன்பதிவு', 'Book'), driver: L('ஓட்டுநர்', 'Driver'), admin: L('நிர்வாகி', 'Admin') };
  document.querySelectorAll('#tabs button').forEach(b => { const el = b.querySelector('.tab-label'); if (el) el.textContent = tabLabels[b.dataset.view] || el.textContent; b.setAttribute('aria-label', tabLabels[b.dataset.view] || 'YT Cabs'); });
  const tabsNav = $('#tabs'); if (tabsNav) tabsNav.setAttribute('aria-label', 'YT Cabs');
  drawFestivalGreeting(); // festival banner follows interface language
}
async function loadSettings() { // background only — first render never waits for this
  const settingsGens = YT_ROLES.map(r => ytSessionGen[r] || 0).join(','); // final68
  try { const s = await api('/api/public-settings', { timeoutMs: 8000 }); if (s && typeof s === 'object') { applyPublicSettings(s); settingsFresh = true; safeSettingsCacheSave(); catAvailability = null; } } catch {} // final66 settings change clears old category availability
  if (YT_ROLES.map(r => ytSessionGen[r] || 0).join(',') !== settingsGens) return; // switched meanwhile: settings kept, no redraw/fare touch under B
  applyLang(); drawDailyAd(); mountTurnstile();
  // final59 M3 settings arrival: stale fare out, fresh estimate + cards
  try { invalidateEstimate(); if (estKm) refreshEstimate(); else renderCatCards(); } catch {}
}
setInterval(() => { // online duration ticks live every second (Admin + driver home pill/profile)
  document.querySelectorAll('[data-online-since]').forEach(el => { const ms = Date.now() - Number(el.dataset.onlineSince); el.textContent = el.dataset.timer ? fmtClock(ms) : fmtDur(ms); });
  document.querySelectorAll('[data-online-today]').forEach(el => { el.textContent = fmtDur(Number(el.dataset.onlineToday) + (Date.now() - Number(el.dataset.onlineAt))); });
}, 1000);
// Fast dispatch poll: driver lightweight poll every 1.5 s while online
// (full state refresh only when offer/active changes, plus 5 s safety),
// customer every 2 s while searching/assigned, Admin 5 s.
let pollTick = 0, lastPollKey = '';
function driverPollNow() { // final36: ring FIRST, refresh second
  if (!token('driver')) return;
  const cap = ytSessionCapture('driver');
  api('/api/driver/poll', { timeoutMs: 4000 }, 'driver').then(r => {
    if (!ytSessionStill('driver', cap)) return; // stale poll: no offer/alert/redraw after logout/switch
    if (r.offer?.id && r.ring !== false) { startAlert(r.offer.id); nativeOfferAlert(r.offer.id); renderOfferOverlay(r.offer); }
    else { stopAllAlert(); renderOfferOverlay(null); } // final37/38 explicit ring=false / no offer
    const key = (r.offer?.id || '') + ':' + (r.active?.id || '') + ':' + (r.active?.status || '');
    const stateKey = (driverState?.offer?.id || '') + ':' + (driverState?.active?.id || '') + ':' + (driverState?.active?.status || '');
    if (key !== lastPollKey || key !== stateKey) { lastPollKey = key; refreshDriver(true); } // final40: poll active != shown active -> force redraw
    else if (pollTick % 4 === 0) refreshDriver(); // ~6 s safety refresh
  }).catch(() => { if (ytSessionStill('driver', cap) && pollTick % 4 === 0) refreshDriver(); });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) driverPollNow(); });
try { const _offerParam = new URLSearchParams(location.search).get('offer'); if (_offerParam) setTimeout(() => window.ytOpenOffer(_offerParam), 600); } catch {}
window.addEventListener('focus', () => driverPollNow());
window.addEventListener('pageshow', () => driverPollNow());
setInterval(() => {
  pollTick++;
  if (pollTick % 3 === 0) pingDevice();
  if (token('driver') && (view === 'driver' || ytAppMode === 'driver' || driverOnlineIntent || driverState?.me?.online || driverState?.active)) driverPollNow();
  if (view === 'admin') { syncAdminMapMarkers(); if (pollTick % 4 === 0) refreshAdmin(); }
  if (view === 'book' && trackBooking && ['waiting', 'offered', 'accepted', 'reached', 'odo_saved', 'started'].includes(trackBooking.status)) {
    // final23: lookup every 1.5 s tick in every active status, so an
    // offline/stale cab marker clears within ~2 s
    const cap = ytSessionCapture('customer'), pollCode = trackBooking.code;
    api('/api/lookup', { body: { phone: trackBooking.phone, code: trackBooking.code } }, 'customer').then(r => {
      if (!ytSessionStill('customer', cap) || !trackBooking || trackBooking.code !== pollCode) return;
      const prev = trackBooking.status;
      const wasActive = prev !== 'completed';
      trackBooking = r.booking;
      if (['waiting', 'offered'].includes(prev) && trackBooking.status === 'accepted') assignedChime();
      if (wasActive && ['completed', 'cancelled'].includes(trackBooking.status)) {
        const done = trackBooking; hideActiveBooking(); ytBoundCacheDel('yt_track'); removeMarker('cab');
        if (done.status === 'completed') maybeShowTripThanks(done, true);
        loadMyTrips(); return;
      }
      drawTrack();
    }).catch(e => { if (ytSessionStill('customer', cap) && e.status === 404) { hideActiveBooking(); ytBoundCacheDel('yt_track'); removeMarker('cab'); loadMyTrips(); } }); // final57 deleted trip off map
  }
}, 1500);
async function verifyRememberedLogin() { // background, all roles in parallel;
  // a slow/hung /api/me must NEVER delay the first render.
  // final59 web cookie-only: probe /api/me even without a local flag so a
  // surviving HttpOnly cookie restores the session; a logout tombstone
  // (yt_session_out_<role>) suppresses the probe after explicit logout.
  await Promise.all(['customer', 'driver', 'admin'].map(async role => {
    const had = hasSession(role);
    const cap = ytSessionCapture(role);
    const tombAtStart = store.get('yt_session_out_' + role) === '1';
    if (!had && tombAtStart) return;
    if (!had && ytApkUa) return; // APK bearer is local; nothing to probe
    const probeStale = () => (ytSessionGen[role] || 0) !== cap.gen
      || (had && ytSessionSig(role) !== cap.sig) // final68 account switched in another tab
      || (!tombAtStart && store.get('yt_session_out_' + role) === '1')
      || (had && !hasSession(role));
    try {
      const me = await api('/api/me?role=' + role, { timeoutMs: 8000 }, role);
      if (probeStale()) return; // just-logged-out: never resurrect
      if (claimPendingOf(me)) { if (had) { cleanupRole(role); if ((role === 'driver' && view === 'driver') || (role === 'admin' && view === 'admin') || (role === 'customer' && view === 'book')) render(); } return; }
      // Per-role cookie probe: the session that answered must BE this
      // role. A different role's session never sets this role's flag
      // (api() already adopted/discarded any fresh token).
      if (!me || me.role !== role) {
        if (had) { cleanupRole(role); if ((role === 'driver' && view === 'driver') || (role === 'admin' && view === 'admin') || (role === 'customer' && view === 'book')) render(); }
        else { clearToken(role); }
        return;
      }
      if (probeStale()) return;
      const idSwitched = !ytIdentityMatches(role, me.phone || me.id || me.username || '');
      if (idSwitched) cleanupRole(role, { keepStoredSession: true });
      if (store.get('yt_session_out_' + role) === '1' && !had) return;
      saveToken(role, me.token, me.role, false, me.phone || me.id || me.username || ''); // verified session: renew flag, keep other roles
      try { ytPurgeStaleBoundCaches(); } catch {} // final68
      if (role === 'customer' && me.name) { store.set('yt_cust_name', me.name); store.set('yt_cust_phone', me.phone || ''); try { if (ytTabSigs) ytTabSigs.customer = ytSessionSig('customer'); } catch {} }
      if ((!had || idSwitched) && ((role === 'driver' && view === 'driver') || (role === 'admin' && view === 'admin') || (role === 'customer' && view === 'book'))) render();
    } catch (e) {
      if (probeStale()) return;
      if (e.status === 401 && had) { cleanupRole(role); // stale login: full cleanup + redraw to login form
        if ((role === 'driver' && view === 'driver') || (role === 'admin' && view === 'admin') || (role === 'customer' && view === 'book')) render(); }
      // anonymous probe 401 / network error: keep page as rendered
    }
  }));
}
// INSTANT first render with built-in defaults; settings/login-verify/ad all
// load in the background and update the page when they arrive.
safeSettingsCacheLoad(); ytSnapshotSigs(); try { store.set('yt_daily_ad_cache',''); } catch {} // final66 multi-tab snapshot
applyLang(); render(); drawSupport(); drawOfflineBar(); drawDailyAd();
pingDevice(true);
loadSettings();
verifyRememberedLogin().then(() => pingDevice());

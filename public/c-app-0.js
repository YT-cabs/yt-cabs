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
// Date search (IST day) f
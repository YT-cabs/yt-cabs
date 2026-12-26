()] || 'Sedan'; return lang === 'ta' ? ({ Mini: 'மினி', Sedan: 'செடான்', SUV: 'எஸ்யூவி' }[k]) : k; }; // final59 whitelist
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
    const id = catId(c && c.id); if (!id || byId[id]) continue;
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
function clearToken(role) {
  store.del('yt_token_' + role); store.del('yt_session_' + role);
  cookieDel('yt_token_' + role + '_bak');
  if (ytApkUa) cookieDel('yt_token_' + role); // web: never touch HttpOnly cookie name from JS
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
function saveToken(role, tok, respRole, clearOthers = true) {
  if (!YT_ROLES.includes(role)) return false;
  if (respRole && respRole !== role) { // matching role only
    clearToken(role); store.set('yt_session_out_' + role, '1');
    return false;
  }
  if (clearOthers) clearOtherRoleFlags(role); // login: other roles out
  store.del('yt_session_out_' + role); // fresh login clears logout tombstone
  if (!ytApkUa) { // web: discard bearer from login JSON, cookie-only auth
    store.del('yt_token_' + role); cookieDel('yt_token_' + role + '_bak');
    store.set('yt_session_' + role, '1'); return true;
  }
  if (tok) { store.set('yt_token_' + role, tok); cookieSet('yt_token_' + role + '_bak', tok); }
  store.set('yt_session_' + role, '1');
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
function cleanupRole(role) {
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
  try { stopSupportVoice(); } catch {}
  try { supportMsgs = []; supportDraft = ''; supportOpen = false; supportPendingVoice = null; supportBusy = false; } catch {}
  try { document.querySelectorAll('#ytWelcome').forEach(el => el.remove()); if (typeof welcomeTimer !== 'undefined' && welcomeTimer) { clearTimeout(welcomeTimer); welcomeTimer = null; } } catch {}
  try { store.del('yt_help_cache_v2'); store.del('yt_help_cache'); } catch {}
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
    ['yt_track','yt_booking_draft','yt_cust_name','yt_cust_phone','yt_thanks_seen','yt_recent_places'].forEach(k => store.del(k));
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
    ['yt_driver_cache','yt_driver_online'].forEach(k => store.del(k));
  }
  if (role === 'admin') {
    adminState = null; adminFocusDriverId = ''; adminTab = 'today';
    adminHistDate = ''; adminCommSearch = ''; adminCommPeriod = 'all'; adminCommType = 'all';
    try { adminFormCache = {}; adminDirty.clear(); adminClearKeys.clear(); adminNotice = ''; adminEditDriverId = ''; adminEditCustomerId = ''; adminBookingDetailId = ''; } catch {}
    try { adminDocsCache = {}; } catch {}
  }
  clearToken(role);
}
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
    if (r.status === 401 && role && hasSession(role) && !wrongPasswordRoute) { try { cleanupRole(role); } catch {} }
    throw err; }
  // Adopt a fresh bearer token the server returns mid-session (sliding
  // renewal): APK stores it for the matching role only; web discards it
  // (cookie-only). Either way it never rides into app state/DOM.
  if (j && typeof j === 'object' && 'token' in j) {
    if (role && ytApkUa && j.token) saveToken(role, j.token, j.role, false);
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
f
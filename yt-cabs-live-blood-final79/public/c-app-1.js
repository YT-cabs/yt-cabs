online-since="' + num(d.onlineSince) + '">' + fmtDur(Date.now() - d.onlineSince) + '</span> · ' : ''}${L('இன்று','Today')} ${fmtDur(d.todayOnlineMs)} · ${L('மொத்தம்','Total')} ${fmtDur(d.totalOnlineMs)}</b></div>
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
    pickupPos = null; dropPos = null; pickupPosText = ''; dropPosText = ''; estKm = n
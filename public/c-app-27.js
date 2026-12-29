 view === 'book';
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

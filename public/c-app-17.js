ls[b.dataset.view] || el.textContent; });
  drawFestivalGreeting(); // festival banner follows interface language
}
async function loadSettings() { // background only — first render never waits for this
  try { const s = await api('/api/public-settings', { timeoutMs: 8000 }); if (s && typeof s === 'object') { settings = { ...settings, ...s }; if (s.settings && s.settings.categories) settings.categories = s.settings.categories; if (!(settings.categories || []).some(c => c.id === vehicleCategory && c.enabled)) vehicleCategory = 'sedan'; safeSettingsCacheSave(); } } catch {}
  applyLang(); drawDailyAd(); mountTurnstile();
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
  api('/api/driver/poll', { timeoutMs: 4000 }, 'driver').then(r => {
    if (r.offer?.id && r.ring !== false) { startAlert(r.offer.id); nativeOfferAlert(r.offer.id); renderOfferOverlay(r.offer); }
    else { stopAllAlert(); renderOfferOverlay(null); } // final37/38 explicit ring=false / no offer
    const key = (r.offer?.id || '') + ':' + (r.active?.id || '') + ':' + (r.active?.status || '');
    if (key !== lastPollKey) { lastPollKey = key; refreshDriver(); }
    else if (pollTick % 4 === 0) refreshDriver(); // ~6 s safety refresh
  }).catch(() => { if (pollTick % 4 === 0) refreshDriver(); });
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
    api('/api/lookup', { body: { phone: trackBooking.phone, code: trackBooking.code } }, 'customer').then(r => {
      const prev = trackBooking.status;
      const wasActive = prev !== 'completed';
      trackBooking = r.booking;
      if (['waiting', 'offered'].includes(prev) && trackBooking.status === 'accepted') assignedChime();
      if (wasActive && ['completed', 'cancelled'].includes(trackBooking.status)) {
        const done = trackBooking; hideActiveBooking(); store.del('yt_track'); removeMarker('cab');
        if (done.status === 'completed') maybeShowTripThanks(done, true);
        loadMyTrips(); return;
      }
      drawTrack();
    }).catch(e => { if (e.status === 404) { hideActiveBooking(); store.del('yt_track'); removeMarker('cab'); loadMyTrips(); } }); // final24 deleted trip off map
  }
}, 1500);
async function verifyRememberedLogin() { // background, all roles in parallel;
  // a slow/hung /api/me must NEVER delay the first render (old code chained
  // customer->driver->admin->settings before render: up to ~48s of loading).
  await Promise.all(['customer', 'driver', 'admin'].map(async role => {
    if (!token(role)) return;
    try {
      const me = await api('/api/me', { timeoutMs: 8000 }, role);
      if (me.token) saveToken(role, me.token); // sliding renewal
      if (role === 'customer' && me.name) { store.set('yt_cust_name', me.name); store.set('yt_cust_phone', me.phone || ''); }
    } catch (e) {
      if (e.status === 401) { clearToken(role); // stale login: redraw that view to login form
        if ((role === 'driver' && view === 'driver') || (role === 'admin' && view === 'admin') || (role === 'customer' && view === 'book')) render(); }
      // network error: keep login, page already rendered
    }
  }));
}
// INSTANT first render with built-in defaults; settings/login-verify/ad all
// load in the background and update the page when they arrive.
safeSettingsCacheLoad(); dailyAdCacheLoad();
applyLang(); render(); drawSupport(); drawOfflineBar(); drawDailyAd();
pingDevice(true);
loadSettings();
verifyRememberedLogin().then(() => pingDevice());

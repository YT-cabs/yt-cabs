geshow', () => driverPollNow());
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
    }).catch(e => { if (e.status === 404) { hideActiveBooking(); store.del('yt_track'); removeMarker('cab'); loadMyTrips(); } }); // final57 deleted trip off map
  }
}, 1500);
async function verifyRememberedLogin() { // background, all roles in parallel;
  // a slow/hung /api/me must NEVER delay the first render.
  // final59 web cookie-only: probe /api/me even without a local flag so a
  // surviving HttpOnly cookie restores the session; a logout tombstone
  // (yt_session_out_<role>) suppresses the probe after explicit logout.
  await Promise.all(['customer', 'driver', 'admin'].map(async role => {
    const had = hasSession(role);
    if (!had && store.get('yt_session_out_' + role) === '1') return;
    if (!had && ytApkUa) return; // APK bearer is local; nothing to probe
    try {
      const me = await api('/api/me?role=' + role, { timeoutMs: 8000 }, role);
      if (claimPendingOf(me)) { if (had) { cleanupRole(role); if ((role === 'driver' && view === 'driver') || (role === 'admin' && view === 'admin') || (role === 'customer' && view === 'book')) render(); } return; }
      // Per-role cookie probe: the session that answered must BE this
      // role. A different role's session never sets this role's flag
      // (api() already adopted/discarded any fresh token).
      if (!me || me.role !== role) {
        if (had) { cleanupRole(role); if ((role === 'driver' && view === 'driver') || (role === 'admin' && view === 'admin') || (role === 'customer' && view === 'book')) render(); }
        else { clearToken(role); }
        return;
      }
      saveToken(role, me.token, me.role, false); // verified session: renew flag, keep other roles
      if (role === 'customer' && me.name) { store.set('yt_cust_name', me.name); store.set('yt_cust_phone', me.phone || ''); }
      if (!had && ((role === 'driver' && view === 'driver') || (role === 'admin' && view === 'admin') || (role === 'customer' && view === 'book'))) render();
    } catch (e) {
      if (e.status === 401 && had) { cleanupRole(role); // stale login: full cleanup + redraw to login form
        if ((role === 'driver' && view === 'driver') || (role === 'admin' && view === 'admin') || (role === 'customer' && view === 'book')) render(); }
      // anonymous probe 401 / network error: keep page as rendered
    }
  }));
}
// INSTANT first render with built-in defaults; settings/login-verify/ad all
// load in the background and update the page when they arrive.
safeSettingsCacheLoad(); try { store.set('yt_daily_ad_cache',''); } catch {}
applyLang(); render(); drawSupport(); drawOfflineBar(); drawDailyAd();
pingDevice(true);
loadSettings();
verifyRememberedLogin().then(() => pingDevice());

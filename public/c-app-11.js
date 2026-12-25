render never waits for this
  try { const s = await api('/api/public-settings', { timeoutMs: 8000 }); if (s && typeof s === 'object') { settings = { ...settings, ...s }; if (s.settings && s.settings.categories) settings.categories = s.settings.categories; if (!(settings.categories || []).some(c => c.id === vehicleCategory && c.enabled)) vehicleCategory = 'sedan'; safeSettingsCacheSave(); } } catch {}
  applyLang(); drawDailyAd(); mountTurnstile();
}
setInterval(() => { // online duration ticks live every second (Admin + driver home pill/profile)
  document.querySelectorAll('[data-online-since]').forEach(el => { const ms = Date.now() - Number(el.dataset.onlineSince); el.textContent = el.dataset.timer ? fmtClock(ms) : fmtDur(ms); });
  document.querySelectorAll('[data-online-today]').forEach(el => { el.textContent = fmtDur(Number(el.dataset.onlineToday) + (Date.now() - Number(el.dataset.onlineAt))); });
}, 1000);
// 5-second auto-refresh (Book-page live cab / driver / admin), preserving
// booking form input by only redrawing the live-cab data box.
setInterval(() => {
  pingDevice(); // links device to logged-in user once identity is known
  if (view === 'driver') refreshDriver();
  if (view === 'admin') refreshAdmin(); // refreshAdmin itself skips redraw while typing/modal open
  if (view === 'book' && trackBooking && ['waiting', 'offered', 'accepted', 'reached', 'odo_saved', 'started'].includes(trackBooking.status)) {
    api('/api/lookup', { body: { phone: trackBooking.phone, code: trackBooking.code } }, 'customer').then(r => {
      const wasActive = trackBooking.status !== 'completed';
      trackBooking = r.booking; drawTrack();
      if (wasActive && trackBooking.status === 'completed') { maybeShowTripThanks(trackBooking, true); loadMyTrips(); } // thank-you popup once + refresh My trips
    }).catch(() => {});
  }
}, 5000);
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

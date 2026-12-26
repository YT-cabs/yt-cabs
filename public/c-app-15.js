rackBooking.status === 'accepted') assignedChime();
      if (wasActive && ['completed', 'cancelled'].includes(trackBooking.status)) {
        const done = trackBooking; hideActiveBooking(); store.del('yt_track'); removeMarker('cab');
        if (done.status === 'completed') maybeShowTripThanks(done, true);
        loadMyTrips(); return;
      }
      drawTrack();
    }).catch(() => {});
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

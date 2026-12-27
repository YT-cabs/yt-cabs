> { if (ytSessionStill('customer', cap) && e.status === 404) { hideActiveBooking(); ytBoundCacheDel('yt_track'); removeMarker('cab'); loadMyTrips(); } }); // final57 deleted trip off map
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

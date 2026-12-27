le, false, me.phone || me.id || me.username || ''); // verified session: renew flag, keep other roles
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

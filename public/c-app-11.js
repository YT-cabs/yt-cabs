ew to login form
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

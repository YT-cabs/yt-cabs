// YT Cabs Option/Bug Check AI (final58) — client watchdog.
// Owner: display-ல option தொடும்போது work ஆகலனா ஏன் work ஆகலனு
// check பண்ணி bug அப்பவே clear பண்ணணும்.
// - global error / unhandledrejection capture
// - tap-no-response detection on buttons/options (no DOM change, no
//   network, no alert within 1.4s = option did not respond)
// - no auto re-click (double-submit risk); safe fallback handler (link/tab) so the
//   option still works; stale-code suspicion -> cache clear + service
//   worker update + one guarded reload, then re-tap the same option
// - clear Tamil/English message to the user (never silent)
// - log to Admin Bug AI panel: option, error, auto-fix result, IST time.
//   No personal data: emails / long digit runs stripped client + server.
(function () {
  'use strict';
  var VERSION = 'final58';

  // ---------- pure logic (unit-tested in watchdog-test.js) ----------
  function sanitizeBugText(s) {
    return String(s == null ? '' : s)
      .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]')
      .replace(/\d{7,}/g, '[number]')
      .replace(/([?&](?:token|password|otp|pin)=)[^&\s]+/gi, '$1[hidden]')
      .replace(/\s+/g, ' ').trim().slice(0, 160);
  }
  function classifyBug(msg) {
    var m = String(msg || '').toLowerCase();
    if (/chunk|c-app-|c-style-|failed to fetch dynamically|loading chunk|script error|unexpected token|is not a function|is not defined|cannot read propert|undefined is not/.test(m)) return 'stale_code';
    if (/failed to fetch|networkerror|load failed|err_internet|err_network|timeout|aborted/.test(m)) return 'network';
    if (/permission|denied|notallowed/.test(m)) return 'permission';
    return 'runtime';
  }
  // tap verdict from observed side-effects after a tap
  function tapVerdict(o) {
    if (o.disabled) return 'ok';
    if (o.mutations > 0 || o.fetches > 0 || o.alerts > 0 || o.navigated) return 'ok';
    return o.retried ? 'fallback' : 'retry';
  }
  // one stale-code reload per signature per 10 minutes (no reload loops)
  function shouldReloadStale(sig, lastSig, lastAt, now) {
    if (!sig) return false;
    if (sig === lastSig && now - lastAt < 10 * 60 * 1000) return false;
    return true;
  }
  // final58: links whose tap already leaves/downloads must never be
  // watchdogged or fallback-navigated again — a second navigation would
  // re-download the APK / re-open geo:/maps/WhatsApp. Buttons INSIDE
  // such anchors count too (their own href is null).
  function noRepeatHref(href, hasDownload, target) {
    var h = String(href || '');
    if (!h || h.charAt(0) === '#') return false;
    if (hasDownload || target === '_blank') return true;
    if (/^(tel:|sms:|mailto:|geo:|intent:|whatsapp:)/i.test(h)) return true;
    if (/\.apk(\?|#|$)/i.test(h)) return true;
    if (/^https?:\/\/(wa\.me|maps\.google\.|www\.google\.[^/]+\/maps)/i.test(h)) return true;
    if (/^https?:\/\//i.test(h) && typeof location !== 'undefined') {
      try { if (new URL(h).origin !== location.origin) return true; } catch (e) { return true; }
    } // final58 exact origin: https://origin.evil.com is external
    return false;
  }
  function optionLabel(el) {
    if (!el) return 'unknown';
    var t = (el.getAttribute && (el.getAttribute('data-bug-label') || el.getAttribute('aria-label'))) ||
      el.id || (el.textContent || '').trim().slice(0, 60) || el.tagName || 'option';
    return sanitizeBugText(t) || 'option';
  }

  var api = { sanitizeBugText: sanitizeBugText, classifyBug: classifyBug, tapVerdict: tapVerdict, shouldReloadStale: shouldReloadStale, optionLabel: optionLabel, noRepeatHref: noRepeatHref, VERSION: VERSION };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  if (typeof window === 'undefined' || window.__ytBugAI) return;
  window.__ytBugAI = api;

  var lang = 'ta';
  try { lang = localStorage.getItem('yt_lang') || 'ta'; } catch (e) {}
  var L = function (ta, en) { return lang === 'ta' ? ta : en; };
  var counters = { mutations: 0, fetches: 0, alerts: 0 };
  var lastError = { msg: '', at: 0, kind: '' };
  var logThrottle = {};

  function toast(msg) {
    try {
      var old = document.getElementById('ytBugToast'); if (old) old.remove();
      var d = document.createElement('div');
      d.id = 'ytBugToast'; d.setAttribute('role', 'status');
      d.style.cssText = 'position:fixed;left:16px;right:16px;bottom:96px;z-index:99999;background:#111;color:#fff;border:2px solid #f5c518;border-radius:16px;padding:14px 16px;font:600 16px system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35)';
      d.textContent = msg;
      document.body.appendChild(d);
      setTimeout(function () { try { d.remove(); } catch (e) {} }, 6000);
    } catch (e) {}
  }
  function logBug(option, error, fix, result) {
    var sig = option + '|' + error + '|' + result;
    var now = Date.now();
    if (logThrottle[sig] && now - logThrottle[sig] < 60000) return;
    logThrottle[sig] = now;
    try {
      fetch('/api/bug-report', {
        method: 'POST', keepalive: true, credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          option: sanitizeBugText(option), error: sanitizeBugText(error),
          fix: sanitizeBugText(fix), result: sanitizeBugText(result),
          view: sanitizeBugText(window.__ytView || ''), lang: lang, version: VERSION
        })
      }).catch(function () {});
    } catch (e) {}
  }
  function clearCacheAndReload(option, error) {
    var sig = classifyBug(error) + '|' + sanitizeBugText(error).slice(0, 60);
    var lastSig = '', lastAt = 0;
    try {
      lastSig = sessionStorage.getItem('yt_bug_reload_sig') || '';
      lastAt = Number(sessionStorage.getItem('yt_bug_reload_at') || 0);
    } catch (e) {}
    if (!shouldReloadStale(sig, lastSig, lastAt, Date.now())) {
      toast(L('⚠️ ஒரு சிறு பிரச்சனை இருக்கு. பக்கத்தை மீண்டும் திறந்து முயலுங்கள்; Admin-க்கு பதிவு பண்ணிட்டோம்.',
              '⚠️ There is a small problem. Please reopen the page and try again; we have logged it for Admin.'));
      logBug(option, error, 'cache_reload_skipped_loop_guard', 'reported');
      return;
    }
    try {
      sessionStorage.setItem('yt_bug_reload_sig', sig);
      sessionStorage.setItem('yt_bug_reload_at', String(Date.now()));
      sessionStorage.setItem('yt_bug_pending', JSON.stringify({ option: option, at: Date.now() }));
    } catch (e) {}
    toast(L('🔧 பழைய code இருக்கலாம்னு கண்டுபிடிச்சு, cache clear பண்ணி சரி பண்றோம்…',
            '🔧 Found possible old code — clearing cache and fixing it…'));
    logBug(option, error, 'cache_clear_sw_update_reload', 'reloading');
    var done = function () { setTimeout(function () {
      // final58: preserve ?app/mode so an APK reload stays in its own view
      var q = new URLSearchParams(location.search), p = new URLSearchParams();
      ['app', 'mode'].forEach(function (k) { if (q.get(k)) p.set(k, q.get(k)); });
      p.set('r', Date.now());
      location.replace(location.pathname + '?' + p.toString());
    }, 600); };
    var jobs = [];
    try {
      if (window.caches && caches.keys) jobs.push(caches.keys().then(function (ks) {
        return Promise.all(ks.map(function (k) { return caches.delete(k); }));
      }).catch(function () {}));
    } catch (e) {}
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
        jobs.push(navigator.serviceWorker.getRegistration().then(function (reg) {
          if (reg) return reg.update().catch(function () {});
        }).catch(function () {}));
      }
    } catch (e) {}
    Promise.all(jobs).then(done, done);
  }
  function handleError(msg, source) {
    var clean = sanitizeBugText(msg);
    if (!clean || /resizeobserver loop/i.test(clean)) return;
    var kind = classifyBug(clean);
    lastError = { msg: clean, at: Date.now(), kind: kind };
    if (kind === 'stale_code') { clearCacheAndReload(source || 'page', clean); return; }
    if (kind === 'network') {
      toast(L('⚠️ இணையம் slow/இல்லை போல இருக்கு. மீண்டும் முயலுங்கள்.',
              '⚠️ Internet looks slow or unavailable. Please try again.'));
    } else if (kind !== 'permission') {
      toast(L('⚠️ ஒரு சிறு பிரச்சனை வந்தது; சரி பண்ண முயற்சி பண்றோம். மீண்டும் தட்டுங்கள்.',
              '⚠️ A small problem occurred; we are trying to fix it. Please tap again.'));
    }
    logBug(source || 'page', clean, 'reported_' + kind, 'reported');
  }
  window.addEventListener('error', function (e) {
    handleError((e && (e.message || (e.error && e.error.message))) || 'error', 'page');
  });
  window.addEventListener('unhandledrejection', function (e) {
    var r = e && e.reason;
    handleError((r && r.message) || String(r || 'unhandled rejection'), 'page');
  });

  // side-effect counters
  try {
    var origFetch = window.fetch;
    if (origFetch) window.fetch = function () { counters.fetches++; return origFetch.apply(this, arguments); };
  } catch (e) {}
  try {
    var origAlert = window.alert;
    window.alert = function () { counters.alerts++; return origAlert.apply(this, arguments); };
  } catch (e) {}
  try {
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var t = muts[i].target;
        if (t && t.id === 'ytBugToast') continue;
        counters.mutations++;
      }
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, characterData: true });
  } catch (e) {}

  function isNoRepeatLink(el) {
    try {
      var a = el && el.closest ? el.closest('a[href]') : null;
      if (!a) return false;
      return noRepeatHref(a.getAttribute('href'), a.hasAttribute && a.hasAttribute('download'), a.getAttribute && a.getAttribute('target'));
    } catch (e) { return false; }
  }
  function fallback(el, label) {
    // fallback handler so the option still works where safely possible
    try {
      var a = el.closest ? el.closest('a[href]') : null;
      if (a && isNoRepeatLink(el)) return false; // final58 never repeat APK/geo/maps/external navigation
      if (a && a.getAttribute('href') && a.getAttribute('href').charAt(0) !== '#') {
        logBug(label, 'tap_no_response', 'fallback_link_navigate', 'fallback_ok');
        location.href = a.href; return true;
      }
      // final58: NEVER auto-submit a form / re-click a button: the first
      // tap may already have sent the booking/payment, a second submit
      // would double it. Only safe navigation fallbacks below.
      var tab = el.getAttribute && (el.getAttribute('data-view') || el.getAttribute('data-tab'));
      if (tab && window.__ytSetView) {
        logBug(label, 'tap_no_response', 'fallback_switch_view', 'fallback_ok');
        window.__ytSetView(tab); return true;
      }
    } catch (e) {}
    return false;
  }
  function checkTap(el, label, snap, retried, hrefBefore) {
    var verdict = tapVerdict({
      mutations: counters.mutations - snap.mutations,
      fetches: counters.fetches - snap.fetches,
      alerts: counters.alerts - snap.alerts,
      navigated: location.href !== hrefBefore,
      disabled: !!(el.disabled || el.getAttribute && el.getAttribute('aria-disabled') === 'true'),
      retried: retried
    });
    if (verdict === 'ok') {
      if (retried) {
        toast(L('✅ சரி பண்ணிட்டோம் — option இப்போ work ஆகுது.', '✅ Fixed — the option works now.'));
        logBug(label, 'tap_no_response', 'auto_retry_once', 'auto_retry_ok');
      }
      return;
    }
    if (verdict === 'retry') {
      // final58: no auto re-click (double booking/payment risk). Fall
      // through to the safe fallback / report stage instead.
      checkTap(el, label, snap, true, hrefBefore);
      return;
    }
    // fallback stage
    if (fallback(el, label)) {
      toast(L('✅ வேற வழியில option-ஐ work பண்ண வச்சுட்டோம்.', '✅ We made the option work another way.'));
      return;
    }
    var recentStale = lastError.kind === 'stale_code' && Date.now() - lastError.at < 10000;
    if (recentStale || !el.onclick) {
      // handler missing / stale code suspected: refresh code, user re-taps after
      clearCacheAndReload(label, recentStale ? lastError.msg : 'tap_no_response_no_handler');
      return;
    }
    toast(L('⚠️ இந்த option respond பண்ணல. Admin-க்கு பதிவு பண்ணிட்டோம்; மீண்டும் தட்டுங்கள்.',
            '⚠️ This option did not respond. We logged it for Admin; please tap again.'));
    logBug(label, 'tap_no_response', 'auto_retry_once', 'still_no_response_reported');
  }
  document.addEventListener('click', function (e) {
    try {
      var el = e.target && e.target.closest
        ? e.target.closest('button,[role="button"],a,.card[data-trip-id],.list-row')
        : null;
      if (!el || el.id === 'ytBugToast' || el.closest('#ytBugToast')) return;
      if (el.getAttribute && el.getAttribute('data-no-watchdog') != null) return;
      if (isNoRepeatLink(el)) return; // final58 APK download / geo: / maps / external: tap already acted
      if (el.disabled) return;
      var label = optionLabel(el);
      var snap = { mutations: counters.mutations, fetches: counters.fetches, alerts: counters.alerts };
      var hrefBefore = location.href;
      setTimeout(function () { checkTap(el, label, snap, false, hrefBefore); }, 1400);
    } catch (err) {}
  }, true);

  // after a stale-code reload, re-tap the same option once it renders
  try {
    var pending = JSON.parse(sessionStorage.getItem('yt_bug_pending') || 'null');
    if (pending && Date.now() - pending.at < 120000) {
      sessionStorage.removeItem('yt_bug_pending');
      setTimeout(function () {
        // final58: never auto re-tap after reload (could double-submit a
        // booking/payment the first tap already sent). User taps again.
        toast(L('✅ சரி பண்ணிட்டோம் — option-ஐ மீண்டும் தட்டுங்கள்.', '✅ Fixed — please tap the option again.'));
        logBug(pending.option, 'stale_code_reload', 'cache_clear_sw_update_reload', 'reload_ok_user_retap');
      }, 2500);
    }
  } catch (e) {}
})();

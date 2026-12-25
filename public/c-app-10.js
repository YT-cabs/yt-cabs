e: 'bot', text: supT('noVoice') });
    drawSupport(); const i = $('#supInput'); if (i) i.focus(); return;
  }
  if (!supportSpeaking) stopSupportSpeech();
  const rec = new SR();
  supportRecog = rec;
  rec.lang = supportSpeechLang(); rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
  let finalText = '', fatal = false;
  rec.onresult = e => {
    let interim = '';
    for (const r of e.results) { if (r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript; }
    supportDraft = (finalText || interim).trim();
    const i = $('#supInput'); if (i) i.value = supportDraft;
  };
  rec.onerror = e => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
      fatal = true; supportVoiceMode = false;
      supportMsgs.push({ role: 'bot', text: supT('noMic') });
    }
    // no-speech / aborted / network: silent auto-restart in onend, conversation continues
  };
  rec.onend = () => {
    supportListening = false; if (supportRecog === rec) supportRecog = null;
    const q = finalText.trim();
    if (fatal || !supportVoiceMode || !supportOpen) { if (supportOpen) drawSupport(); return; }
    if (q) sendSupport(q, true);
    else { drawSupport(); restartSupportListening(600); } // silence: keep listening
  };
  try { rec.start(); supportListening = true; drawSupport(); }
  catch { supportListening = false; supportRecog = null; restartSupportListening(800); }
}
function drawSupport() {
  const root = $('#supportRoot'); if (!root) return;
  const msgs = supportMsgs.map((m, i) => `<div class="sup-msg ${m.role}">${esc(m.text)}${m.role === 'bot' ? ` <button class="sup-speak" data-sup-speak="${i}" aria-label="${supT('hear')}">🔊</button>` : ''}</div>`).join('');
  root.innerHTML = `
    ${supportOpen ? `<section class="support-panel" aria-label="Support">
      <div class="support-head"><b>💬 ${supT('title')}</b>
      <span class="support-head-btns"><button class="sup-voice-toggle" id="supVoiceToggle" aria-label="${supT('voice')}" title="${supT('voice')}">${supportVoiceReply ? '🔊' : '🔇'}</button>
      <button class="drawer-close" id="supClose" aria-label="Close">✕</button></span></div>
      <div class="support-msgs" id="supMsgs">${msgs || `<div class="sup-msg bot">${supT('greet')}</div>`}</div>
      ${supportVoiceMode ? `<div class="sup-status">${supportSpeaking ? '🔊 ' + supT('speak') : supportBusy ? '⏳ ' + supT('think') : '🎤 ' + supT('listen')}</div>` : ''}
      <div class="support-row"><button class="sup-mic${supportVoiceMode ? ' listening' : ''}" id="supMic" aria-label="${supportVoiceMode ? supT('stop') : supT('ask')}">${supportVoiceMode ? '⏹' : '🎤'}</button><input id="supInput" maxlength="500" value="${esc(supportDraft)}" placeholder="${supT('ph')}">
      <button id="supSend" ${supportBusy ? 'disabled' : ''}>${supportBusy ? '…' : supT('send')}</button></div>
    </section>` : ''}
    <button class="support-fab" id="supFab" aria-label="Support">💬<span>${L('உதவி', 'Help')}</span></button>`;
  const fab = $('#supFab'); if (fab) fab.onclick = () => { supportOpen = !supportOpen; if (!supportOpen) stopSupportVoice(); drawSupport(); const i = $('#supInput'); if (i) i.focus(); };
  const close = $('#supClose'); if (close) close.onclick = () => { supportOpen = false; stopSupportVoice(); drawSupport(); };
  const vt = $('#supVoiceToggle'); if (vt) vt.onclick = () => { supportVoiceReply = !supportVoiceReply; try { localStorage.setItem('yt_support_voice', supportVoiceReply ? '1' : '0'); } catch {} if (!supportVoiceReply) { stopSupportSpeech(); restartSupportListening(); } drawSupport(); };
  root.querySelectorAll('[data-sup-speak]').forEach(b => b.onclick = () => speakSupport(supportMsgs[+b.dataset.supSpeak]?.text || '', null, true));
  const btn = $('#supSend'); if (btn) btn.onclick = () => sendSupport();
  const input = $('#supInput');
  if (input) { input.onkeydown = e => { if (e.key === 'Enter') sendSupport(); }; input.oninput = () => { supportDraft = input.value; }; }
  const mic = $('#supMic');
  if (mic) mic.onclick = () => {
    if (supportVoiceMode) { stopSupportVoice(); drawSupport(); return; } // user taps stop
    supportVoiceMode = true; supportVoiceReply = true;
    try { localStorage.setItem('yt_support_voice', '1'); } catch {}
    startSupportListening();
  };
}

// ---------- shell ----------
// City-limits banner + today's-offer ad: customer booking view only.
// Hidden on Driver/Admin (incl. their login/register screens), back on Book.
function syncPromoVisibility() {
  const show = view === 'book';
  const banner = $('#banner'); if (banner) banner.hidden = !show;
  if (show) drawDailyAd();
  else { const ad = $('#dailyAd'); if (ad) ad.hidden = true; }
}

function syncTabs() { document.querySelectorAll('#tabs button').forEach(b => { const on = b.dataset.view === view; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }); syncPromoVisibility(); }
function render() {
  if (!['book', 'driver', 'admin'].includes(view)) view = 'book';
  if (view !== 'driver') { driverMenuOpen = false; document.querySelectorAll('body > #drvDrawer').forEach(el => el.remove()); }
  syncTabs();
  try { ({ book: renderBook, driver: renderDriver, admin: renderAdmin })[view](); }
  catch (e) { // visible error + retry, never a silent loading screen
    app.innerHTML = `<div class="card sheet-static"><h3 class="card-title">⚠️ YT Cabs</h3>
      <p>${L('பக்கத்தில் பிரச்சினை — மீண்டும் முயலுங்கள்.', 'Something went wrong on this page — please try again.')}</p>
      <p class="muted">${esc(e && e.message || e)}</p>
      <button class="big" onclick="location.replace(location.pathname+'?r='+Date.now())">${L('மீண்டும் முயல்', 'Retry')}</button></div>`;
  }
  window.__ytRendered = true; // boot watchdog + APK overlay: real render done
}
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { view = b.dataset.view; render(); });
$('#langBtn').onclick = () => { lang = lang === 'ta' ? 'en' : 'ta'; store.set('yt_lang', lang); applyLang(); render(); loadDailyAd(); drawSupport(); };
function applyLang() {
  document.documentElement.lang = lang;
  document.title = L('YT Cabs · கரூர்', 'YT Cabs Karur');
  $('#langBtn').textContent = lang === 'ta' ? 'English' : 'தமிழ்';
  $('#banner').textContent = T[lang].banner(settings.first5Fare); // one language only
  const city = $('#brandCity'); if (city) city.textContent = L('· கரூர்', '· Karur');
  const tag = $('#tagline'); if (tag) tag.textContent = L('நம்பகமான பயணம்', 'Reliable travel');
  const foot = $('#footer'); if (foot) { foot.hidden = false; foot.innerHTML = '<nav class="footer-links" aria-label="Contact"><a href="/contact.html">' + L('தொடர்பு','Contact') + '</a></nav>'; }
  const tabLabels = { book: L('முன்பதிவு', 'Book'), driver: L('ஓட்டுநர்', 'Driver'), admin: L('நிர்வாகி', 'Admin') };
  document.querySelectorAll('#tabs button').forEach(b => { const el = b.querySelector('.tab-label'); if (el) el.textContent = tabLabels[b.dataset.view] || el.textContent; });
  drawFestivalGreeting(); // festival banner follows interface language
}
async function loadSettings() { // background only — first render never waits for this
  try { const s = await api('/api/public-settings', { timeoutMs: 8000 }); if (s && typeof s === 'object') settings = { ...settings, ...s }; } catch {}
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
applyLang(); render(); drawSupport();
pingDevice(true);
loadSettings();
verifyRememberedLogin().then(() => pingDevice());

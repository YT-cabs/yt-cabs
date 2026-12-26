n confirmVoiceQuestion(q) {
  supportPendingVoice = { q };
  drawSupport();
  speakSupport(supConfirm().heard(q), () => restartSupportListening(250));
}
function resolveVoiceConfirm(ok) {
  const pend = supportPendingVoice; supportPendingVoice = null;
  if (!pend) { drawSupport(); return; }
  if (ok) { drawSupport(); sendSupport(pend.q, true); }
  else { drawSupport(); speakSupport(supConfirm().again, () => restartSupportListening(250)); }
}

async function sendSupport(qOverride, viaVoice) {
  const input = $('#supInput'); const q = String(qOverride ?? input?.value ?? '').trim();
  if (!q || supportBusy) { restartSupportListening(); return; }
  supportDraft = '';
  const switchTo = detectSupportLangSwitch(q); // chat-only switch, interface unchanged
  if (switchTo) { supportLang = switchTo; try { localStorage.setItem('yt_support_lang', switchTo); } catch {} }
  supportMsgs.push({ role: 'user', text: q }); supportBusy = true; drawSupport();
  const box = $('#supMsgs'); if (box) box.scrollTop = box.scrollHeight;
  let reply = '';
  if (!navigator.onLine) reply = offlineHelpReply(q); // saved answers/rules only — no fake offline AI
  else try {
    const r = await api('/api/support-chat', { body: { message: q, history: supportMsgs.slice(-7, -1), chatLang: supportChatLang() } });
    if (r.lang && SUPPORT_LANGS[r.lang]) { supportLang = r.lang; try { localStorage.setItem('yt_support_lang', r.lang); } catch {} }
    reply = helpReplySafe(r.reply || ''); // final57 frontend filter before display/cache
    if (reply) helpCacheSave(q, reply);
  } catch (e) { reply = e.status === 0 ? offlineHelpReply(q) : helpReplySafe(e.message); } // final59 error messages filtered too
  supportMsgs.push({ role: 'bot', text: reply });
  supportBusy = false; drawSupport();
  const b2 = $('#supMsgs'); if (b2) b2.scrollTop = b2.scrollHeight;
  if (viaVoice || supportVoiceMode) {
    // Mic stays off only while AI speaks (no echo), then auto-restarts — call-like, no re-tap.
    speakSupport(reply, () => restartSupportListening());
    if (supportOpen) drawSupport();
  } else { const i2 = $('#supInput'); if (i2) i2.focus(); }
}
function startSupportListening() {
  if (!supportVoiceMode || !supportOpen || supportListening || supportBusy || supportSpeaking) return;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const nativeMic = ytNative();
  if (!SR && nativeMic && nativeMic.startVoiceInput) {
    if (!supportSpeaking) stopSupportSpeech();
    supportListening = true; drawSupport();
    window.__ytVoiceResult = (text, err) => {
      supportListening = false;
      if (!supportVoiceMode || !supportOpen) { if (supportOpen) drawSupport(); return; }
      const q = String(text || '').trim();
      if (err === 'not-allowed') {
        supportVoiceMode = false;
        supportMsgs.push({ role: 'bot', text: supT('noMic') }); drawSupport(); return;
      }
      if (q) {
        supportDraft = q; const i = $('#supInput'); if (i) i.value = q;
        if (supportPendingVoice) {
          const low = q.toLowerCase(), c = supConfirm();
          if (c.noWords.some(w => low.includes(w))) resolveVoiceConfirm(false);
          else if (c.yesWords.some(w => low.includes(w))) resolveVoiceConfirm(true);
          else { supportPendingVoice = null; confirmVoiceQuestion(q); }
        } else if (/^(மறுபடி|மீண்டும்|repeat|again|फिर से|మళ్లీ|വീണ്ടും|ಮತ್ತೆ)/i.test(q)) {
          const last = [...supportMsgs].reverse().find(m => m.role === 'bot');
          if (last) speakSupport(last.text, () => restartSupportListening(), true, null, true); else restartSupportListening(400);
        } else confirmVoiceQuestion(q);
      } else { drawSupport(); restartSupportListening(600); }
    };
    try { nativeMic.startVoiceInput(supportSpeechLang()); }
    catch { supportListening = false; restartSupportListening(800); }
    return;
  }
  if (!SR) {
    supportVoiceMode = false;
    supportMsgs.push({ role: 'bot', text: supT('noVoice') });
    drawSupport(); const i = $('#supInput'); if (i) i.focus(); return;
  }
  if (!supportSpeaking) stopSupportSpeech();
  const rec = new SR();
  supportRecog = rec;
  rec.lang = supportSpeechLang(); rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 3;
  let finalText = '', fatal = false;
  rec.onresult = e => {
    let interim = '';
    for (const r of e.results) {
      // pick clearest alternative: confidence + native-script match for chat language
      let best = r[0], bestScore = -1;
      for (let ai = 0; ai < r.length; ai++) { const a = r[ai]; let sc = (a.confidence || 0.5);
        if (/[\u0900-\u0D7F\u0600-\u06FF]/.test(a.transcript || '')) sc += 0.15;
        if (sc > bestScore) { bestScore = sc; best = a; } }
      if (r.isFinal) finalText += best.transcript; else interim += best.transcript;
    }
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
    if (q) {
      if (supportPendingVoice) { // user answering yes/no to repeat-confirm
        const low = q.toLowerCase(), c = supConfirm();
        if (c.noWords.some(w => low.includes(w))) resolveVoiceConfirm(false);
        else if (c.yesWords.some(w => low.includes(w))) resolveVoiceConfirm(true);
        else { supportPendingVoice = null; confirmVoiceQuestion(q); } // said a new question instead
      } else if (/^(மறுபடி|மீண்டும்|repeat|again|फिर से|మళ్లీ|വീണ്ടും|ಮತ್ತೆ)/i.test(q)) {
        const last = [...supportMsgs].reverse().find(m => m.role === 'bot');
        if (last) speakSupport(last.text, () => restartSupportListening(), true, null, true); else restartSupportListening(400);
      } else confirmVoiceQuestion(q); // always repeat + confirm voice questions
    }
    else { drawSupport(); restartSupportListening(600); } // silence: keep listening
  };
  try { rec.start(); supportListening = true; drawSupport(); }
  catch { supportListening = false; supportRecog = null; restartSupportListening(800); }
}

// ---------- final30: animated AI robot (Help FAB + login welcome) ----------
function robotSvg(cls) {
  return `<svg class="yt-robot ${cls || ''}${supportSpeaking ? ' speaking' : ''}" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <line x1="32" y1="6" x2="32" y2="14" stroke="#111" stroke-width="3" stroke-linecap="round"/>
    <circle class="robot-antenna" cx="32" cy="5" r="4" fill="#f5c518" stroke="#111" stroke-width="2"/>
    <rect x="4" y="26" width="7" height="14" rx="3.5" fill="#111"/>
    <rect x="53" y="26" width="7" height="14" rx="3.5" fill="#111"/>
    <rect x="10" y="13" width="44" height="40" rx="13" fill="#f5c518" stroke="#111" stroke-width="3"/>
    <rect x="16" y="20" width="32" height="24" rx="9" fill="#111"/>
    <circle class="robot-eye" cx="25" cy="30" r="3.4" fill="#fff"/>
    <circle class="robot-eye" cx="39" cy="30" r="3.4" fill="#fff"/>
    <rect class="robot-mouth" x="26" y="38" width="12" height="3" rx="1.5" fill="#f5c518"/>
    <circle cx="20" cy="38" r="2.4" fill="#ff9d9d" opacity=".85"/>
    <circle cx="44" cy="38" r="2.4" fill="#ff9d9d" opacity=".85"/>
  </svg>`;
}
function syncRobotSpeaking() {
  document.querySelectorAll('.yt-robot').forEach(el => el.classList.toggle('speaking', !!supportSpeaking));
}
const speakName = n => String(n || '').replace(/[^\p{L}\p{M}\s.'-]/gu, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 2).join(' ').slice(0, 40);
let welcomeTimer = null;
function robotWelcome(role, name) {
  const nm = speakName(name);
  const ta = lang === 'ta';
  const text = role === 'driver'
    ? (ta ? `வணக்கம் ${nm}! YT Cabs-க்கு வரவேற்கிறோம். நல்ல பயணம் கிடைக்கட்டும். Online போகலாமா?`
          : `Hello ${nm}! Welcome to YT Cabs. Wishing you good trips. Ready to go online?`)
    : (ta ? `வணக்கம் ${nm}! YT Cabs-க்கு வரவேற்கிறோம். எங்கே போக வேண்டும்?`
          : `Hello ${nm}! Welcome to YT Cabs. Where would you like to go?`);
  document.querySelectorAll('#ytWelcome').forEach(el => el.remove());
  const card = document.createElement('div');
  card.id = 'ytWelcome'; card.className = 'yt-welcome'; card.setAttribute('role', 'status');
  card.innerHTML = `${robotSvg('robot-big')}<div class="yt-welcome-text">${esc(text)}</div>`;
  card.onclick = () => { stopSupportSpeech(); card.remove(); };
  document.body.appendChild(card);
  requestAnimationFrame(() => card.classList.add('show'));
  clearTimeout(welcomeTimer);
  const hide = () => { card.classList.remove('show'); setTimeout(() => card.remove(), 350); };
  welcomeTimer = setTimeout(hide, 9000);
  speakSupport(text, () => { clearTimeout(welcomeTimer); welcomeTimer = setTimeout(hide, 1200); }, true, ta ? 'ta' : 'en');
}
function robotHelpGreet() {
  const nm = speakName(store.get('yt_cust_name') || (driverState && driverState.me && driverState.me.name) || '');
  const c = supportChatLang();
  const text = c === 'ta'
    ? `வணக்கம்${nm ? ' ' + nm : ''}! நான் YT Cabs AI உதவி. கட்டணம், முன்பதிவு பற்றி கேளுங்கள்.`
    : c === 'en'
    ? `Hello${nm ? ' ' + nm : ''}! I am the YT Cabs AI help. Ask me about fares or booking.`
    : supT('greet');
  speakSupport(text);
}

function drawSupport() {
  const root = $('#supportRoot'); if (!root) return;
  const msgs = supportMsgs.map((m, i) => `<div class="sup-msg ${m.role}">${esc(m.text)}${m.role === 'bot' ? ` <button class="sup-speak" data-sup-speak="${i}" aria-label="${supT('hear')}">🔊</button>` : ''}</div>`).join('');
  root.innerHTML = `
    ${supportOpen ? `<section class="support-panel" aria-label="${supT('title')}">
      <div class="support-head"><b class="support-head-title">${robotSvg('robot-small')}${supT('title')}</b>
      <span class="support-head-btns"><button class="sup-voice-toggle" id="supVoiceToggle" aria-label="${supT('voice')}" title="${supT('voice')}">${supportVoiceReply ? '🔊' : '🔇'}</button>
      <button class="drawer-close" id="supClose" aria-label="${L('மூடு', 'Close')}">✕</button></span></div>
      <div class="support-msgs" id="supMsgs">${msgs || `<div class="sup-msg bot">${supT('greet')}</div>`}</div>
      ${supportPendingVoice ? `<div class="sup-confirm"><span>${esc(supConfirm().heard(supportPendingVoice.q))}</span><span class="sup-confirm-btns"><button id="supConfirmYes">✅ ${esc(supConfirm().yes)}</button><button id="supConfirmNo">🔁 ${esc(supConfirm().no)}</button></span></div>` : ''}
      ${supportVoiceMode ? `<div class="sup-status">${supportSpeaking ? '🔊 ' + supT('speak') : supportBusy ? '⏳ ' + supT('think') : '🎤 ' + supT('listen')}</div>` : ''}
      <div class="support-row"><button class="sup-mic${supportVoiceMode ? ' listening' : ''}" id="supMic" aria-label="${supportVoiceMode ? supT('stop') : supT('ask')}">${supportVoiceMode ? '⏹' : '🎤'}</button><input id="supInput" maxlength="500" value="${esc(supportDraft)}" placeholder="${supT('ph')}">
      <button id="supSend" ${supportBusy ? 'disabled' : ''}>${supportBusy ? '…' : supT('send')}</button></div>
    </section>` : ''}
    <button class="support-fab" id="supFab" aria-label="${L('AI உதவி', 'AI Help')}">${robotSvg('robot-fab')}<span>${L('உதவி', 'Help')}</span></button>`;
  const fab = $('#supFab'); if (fab) fab.onclick = () => { supportOpen = !supportOpen; if (!supportOpen) stopSupportVoice(); drawSupport(); if (supportOpen) robotHelpGreet(); const i = $('#supInput'); if (i && matchMedia('(pointer:fine)').matches) i.focus(); };
  const close = $('#supClose'); if (close) close.onclick = () => { supportOpen = false; stopSupportVoice(); drawSupport(); };
  const vt = $('#supVoiceToggle'); if (vt) vt.onclick = () => { supportVoiceReply = !supportVoiceReply; try { localStorage.setItem('yt_support_voice', supportVoiceReply ? '1' : '0'); } catch {} if (!supportVoiceReply) { stopSupportSpeech(); restartSupportListening(); } drawSupport(); };
  root.querySelectorAll('[data-sup-speak]').forEach(b => b.onclick = () => speakSupport(supportMsgs[+b.dataset.supSpeak]?.text || '', null, true, null, true));
  const cy = $('#supConfirmYes'); if (cy) cy.onclick = () => resolveVoiceConfirm(true);
  const cn = $('#supConfirmNo'); if (cn) cn.onclick = () => resolveVoiceConfirm(false);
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
  try { const s = await api('/api/public-settings', { timeoutMs: 8000 }); if (s && typeof s === 'object') { applyPublicSettings(s); safeSettingsCacheSave(); } } catch {}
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
  api('/api/driver/poll', { timeoutMs: 4000 }, 'driver').then(r => {
    if (r.offer?.id && r.ring !== false) { startAlert(r.offer.id); nativeOfferAlert(r.offer.id); renderOfferOverlay(r.offer); }
    else { stopAllAlert(); renderOfferOverlay(null); } // final37/38 explicit ring=false / no offer
    const key = (r.offer?.id || '') + ':' + (r.active?.id || '') + ':' + (r.active?.status || '');
    const stateKey = (driverState?.offer?.id || '') + ':' + (driverState?.active?.id || '') + ':' + (driverState?.active?.status || '');
    if (key !== lastPollKey || key !== stateKey) { lastPollKey = key; refreshDriver(true); } // final40: poll active != shown active -> force redraw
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
      if (wasActive && ['
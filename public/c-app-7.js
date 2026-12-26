"rtype">${['Mini', 'Sedan', 'SUV'].map(v => `<option value="${v}"${v === 'Sedan' ? ' selected' : ''}>${carTypeLabel(v)}</option>`).join('')}</select>
    ${['licence', 'rc', 'permit', 'insurance', 'pollution'].map(k => `<label>${docLabel(k)} ${L('படம்', 'photo')}</label>${photoField('doc_' + k)}<label>${docLabel(k)} ${L('காலாவதி', 'expiry')}</label><input id="exp_${k}" type="date">`).join('')}
    ${turnstileSlot('ts-dreg')}
    <button class="big" id="dreg">${t('register')}</button><p class="muted">${L('ஆவணங்கள் சரிபார்க்கப்படும். நிர்வாகி ஒப்புதல் கொடுத்ததும் உள்நுழையலாம்.', 'Documents will be checked. You can login after Admin approval.')}</p></div>` + driverApkCard();
    mountTurnstile();
    $('#dlogin').onclick = async () => {
      try { const r = await api('/api/login-driver', { body: { phone: $('#dphone').value.trim(), password: $('#dpass').value.trim(), turnstileToken: turnstileToken('ts-dlogin') } }); saveToken('driver', r.token); renderDriver(); robotWelcome('driver', r.name || ''); }
      catch (e) { resetTurnstile('ts-dlogin'); alert(e.message); }
    };
    $('#dreg').onclick = async () => {
      try {
        const docs = {};
        for (const k of ['licence', 'rc', 'permit', 'insurance', 'pollution']) docs[k] = { img: await fileToDataUrl($('#doc_' + k)), expiry: $('#exp_' + k).value };
        await api('/api/register-driver', { body: { name: $('#rname').value, phone: $('#rphone').value, password: $('#rpass').value, turnstileToken: turnstileToken('ts-dreg'), photo: await fileToDataUrl($('#rphoto')), vehiclePhoto: await fileToDataUrl($('#rvehPhoto')), vehicleNo: $('#rveh').value, carModel: $('#rmodel').value, carType: $('#rtype').value, docs } });
        alert(L('✅ பதிவு முடிந்தது. நிர்வாகி ஒப்புதலுக்காகக் காத்திருங்கள்.', '✅ Registered. Please wait for Admin approval.'));
      } catch (e) { resetTurnstile('ts-dreg'); alert(e.message); }
    };
    return;
  }
  app.innerHTML = `<div id="map" class="hero-map driver-map"></div><div class="card sheet driver-sheet" id="driverBox"><div class="grab"></div><p class="muted" style="text-align:center;margin-bottom:48px">${L('வருகிறது…', 'Loading…')}</p></div>` + driverApkCard();
  initMap();
  if (!driverState) { // instant home from last known state; fresh state
    // replaces it in background. Offer/active trip are NEVER cached (stale
    // trip actions would be dangerous); only identity/wallet/online status.
    try { const c = JSON.parse(store.get('yt_driver_cache') || 'null');
      if (c && c.me && c.me.name) { driverState = { ...c, offer: null, active: null, done: [], cancelled: [], __cached: true }; drawDriver(); } } catch {}
  } else drawDriver();
  refreshDriver();
}
let driverRefreshBusy = false, driverRefreshQueuedForce = false, lastActiveKey = '';
async function refreshDriver(force) {
  if (force) driverRefreshQueuedForce = true;
  if (!token('driver')) return;
  if (driverRefreshBusy) return; // queued force runs in finally
  const forceDraw = driverRefreshQueuedForce; driverRefreshQueuedForce = false;
  driverRefreshBusy = true;
  try { const prevActiveKey = driverState?.active ? driverState.active.id + ':' + driverState.active.status : '';
    driverState = await api('/api/driver/state', { timeoutMs: 9000 }, 'driver');
    driverState.done = (driverState.done || []).filter(b => b.status !== 'deleted'); driverState.cancelled = (driverState.cancelled || []).filter(b => b.status !== 'deleted'); driverState.bookings = (driverState.bookings || []).filter(b => b.status !== 'deleted'); // final24
    try { const m = { ...driverState.me }; delete m.photo; // photo data-URL too big for localStorage
      store.set('yt_driver_cache', JSON.stringify({ me: m, wallet: { balance: driverState.wallet?.balance ?? m.walletBalance ?? 0, history: [], recharges: [] }, upiId: driverState.upiId || '' })); } catch {}
    if (!driverState.me?.online && !driverState.active && !(driverOnlineIntent && Date.now() - driverOnlineSince < 20000)) { stopWatch(); removeMarker('me'); } // final23: offline = cab off every map (20s grace while first GPS fix lands after Go ONLINE)
    else if ((driverState.me?.online || driverState.active) && watchId == null && token('driver')) startWatch(); // GPS from online moment, before any booking; resume after reopen
    if (driverNotifs && driverState.notifUnread != null) driverNotifs.unread = driverState.notifUnread;
    if (driverState.offer) { startAlert(driverState.offer.id); nativeOfferAlert(driverState.offer.id); renderOfferOverlay(driverState.offer); } // final38: Accept overlay even if form busy / other view / nav
    else { if (offerOverlayId) showToast(L('பயணம் முடிந்தது / ரத்தானது', 'Trip closed / cancelled')); stopAllAlert(); renderOfferOverlay(null); } // final37/38
    const activeKey = driverState.active ? driverState.active.id + ':' + driverState.active.status : '';
    const activeChanged = activeKey !== prevActiveKey;
    // final40: active-trip transition ALWAYS redraws (form values are
    // captured/restored by drawDriver). Before, driverFormBusy() could
    // stay true forever (#pType <select> has no defaultValue), so after
    // Accept the sheet never redrew and the trip "disappeared".
    if (view === 'driver' && (forceDraw || activeChanged || !driverFormBusy())) { drawDriver(); if (activeChanged && driverState.active) scrollActiveTrip(); }
    if (view === 'driver') updateNav(driverState.active, driverState.me); // final42 banner even if sheet redraw skipped
  } catch (e) {
    if (e.status === 401) { clearToken('driver'); syncBubbleOnline(false); if (view === 'driver') renderDriver(); }
    else if (!driverState) { const box = $('#driverBox'); if (box) box.innerHTML = `<p>⚠️ ${L('வரவில்லை', 'Could not load')}: ${esc(e.message)}</p><p class="muted">${L('உள்நுழைவு அப்படியே உள்ளது — இணையத்தைச் சரிபார்த்து மீண்டும் முயலுங்கள்.', 'Your login is kept — check connection and try again.')}</p><button class="big" onclick="refreshDriver()">${L('மீண்டும் முயல்', 'Try again')}</button>`; }
  } finally { driverRefreshBusy = false; if (driverRefreshQueuedForce) refreshDriver(); }
}
let audioCtx = null, alertTimer = null, alertOfferId = null;
function ensureAudio() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    // silent buffer inside a user gesture fully unlocks iOS/WebView audio
    const buf = audioCtx.createBuffer(1, 1, 22050), src = audioCtx.createBufferSource();
    src.buffer = buf; src.connect(audioCtx.destination); src.start(0);
  } catch {}
  return audioCtx;
}
document.addEventListener('pointerdown', () => { if (token('driver') || token('customer') || token('admin')) ensureAudio(); }, { passive: true });
function ringOnce() { // loud multi-tone ring (layered, compressor) — not a single low beep
  if (!alertSoundOn) { if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 600]); return; }
  const ctx = ensureAudio(); if (!ctx) return;
  if (ctx.state === 'suspended') { ctx.resume().then(() => ringOnce()).catch(() => {}); if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 600]); return; }
  try {
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    [1568, 2093, 2637, 2093, 1568, 2637].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + i * 0.16;
      o.type = 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.9, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
      o.connect(g); g.connect(comp); o.start(t0); o.stop(t0 + 0.16);
    });
  } catch {}
  if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 600]);
}
function startAlert(offerId) {
  if (alertTimer && alertOfferId === offerId) return; // already ringing for this offer
  stopAlert(); alertOfferId = offerId; ringOnce();
  alertTimer = setInterval(ringOnce, 2200); // repeat until accept/reject/offer gone
}
function stopAlert() { if (alertTimer) clearInterval(alertTimer); alertTimer = null; alertOfferId = null; if (navigator.vibrate) navigator.vibrate(0); }
function beep() { ensureAudio(); ringOnce(); }
function assignedChime() { // short two-tone: driver assigned (customer)
  const ctx = ensureAudio(); if (!ctx || ctx.state === 'suspended') { if (navigator.vibrate) navigator.vibrate(200); return; }
  try { [1047, 1568].forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + i * 0.18;
    o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
    o.connect(g); g.connect(ctx.destination); o.start(t0); o.stop(t0 + 0.18); }); } catch {}
  if (navigator.vibrate) navigator.vibrate(200);
}
let driverFormCache = {};
const PROFILE_FIELDS = ['#pName', '#pPhone', '#pVeh', '#pModel', '#pType', '#pexp_licence', '#pexp_rc', '#pexp_permit', '#pexp_insurance', '#pexp_pollution'];
const DRIVER_FIELDS = ['#odo', '#odoStartOpt', '#odoEndOpt', '#waitH', '#toll', '#park', '#rechAmt', '#rechTxn', '#payName', '#payIfsc', '#payEmail', ...PROFILE_FIELDS];
function captureDriverForm() { DRIVER_FIELDS.forEach(sel => { const el = $(sel); if (el) driverFormCache[sel] = el.value; }); }
function driverFormBusy() {
  const a = document.activeElement;
  if (a && a.closest && a.closest('#driverBox,#drvDrawer') && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return true;
  // final38 ROOT CAUSE: profile inputs are prefilled (name/phone/vehicle),
  // so any-value = busy forever -> refresh never redrew -> Accept modal
  // never appeared while notification rang. Only CHANGED values are busy.
  if (DRIVER_FIELDS.some(sel => { const el = $(sel); if (!el || !el.value || ['0'].includes(el.value)) return false;
    // final40: <select> has no defaultValue (undefined) -> #pType value
    // "Sedan" counted busy FOREVER, blocking every redraw incl. active
    // trip after Accept. Compare against the default-selected option.
    if (el.tagName === 'SELECT') { const d = [...el.options].find(o => o.defaultSelected); if (!d || el.value === d.value) return false; }
    else if (el.value === el.defaultValue) return false; if (sel === '#odo' && driverState?.active?.status === 'odo_saved' && Number(el.value) === Number(driverState.active.startOdo)) return false; return true; })) return true;
  return [...document.querySelectorAll('#driverBox input[type=file], #drvDrawer input[type=file]')].some(el => el.files && el.files.length);
}
function syncBubbleOnline(on) { // final36: native foreground service
  // polls for bookings + sends GPS while ONLINE, so a booking rings
  // (sound+vibrate+notification) even backgrounded/screen-off.
  // Before final36 this bridge did not exist in the APK at all.
  try { localStorage.setItem('yt_driver_online', on ? '1' : '0'); } catch {}
  if (!on) stopAllAlert();
  try { if (window.YTCabsApp && YTCabsApp.setDriverOnline) YTCabsApp.setDriverOnline(!!on, on ? (token('driver') || '') : ''); } catch {}
}
function nativeOfferAlert(offerId) {
  try { if (window.YTCabsApp && YTCabsApp.notifyOffer) YTCabsApp.notifyOffer(String(offerId || '')); } catch {}
}
function nativeCancelOffer() { // final37: stop native alarm+vibration+notification NOW
  try { if (window.YTCabsApp && YTCabsApp.cancelOffer) YTCabsApp.cancelOffer(); } catch {}
}
function stopAllAlert() { stopAlert(); nativeCancelOffer(); }
function driverServiceDiag() {
  try { if (window.YTCabsApp && YTCabsApp.getDriverServiceState) return String(YTCabsApp.getDriverServiceState() || ''); } catch {}
  return '';
}

function showToast(msg) { try { const t = document.createElement('div'); t.className = 'yt-toast'; t.textContent = msg;
  t.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:96px;z-index:10000;background:#111;color:#fff;padding:12px 18px;border-radius:16px;font-weight:700;max-width:90vw;text-align:center';
  document.body.appendChild(t); setTimeout(() => t.remove(), 3500); } catch {} }
function scrollActiveTrip() { // final40: bring active trip card into view
  setTimeout(() => { const el = document.querySelector('.active-trip');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 350);
}
async function acceptOffer(offer) { // final40: show active trip IMMEDIATELY
  stopAllAlert(); renderOfferOverlay(null); navScrolledFor = null;
  driverMenuOpen = false; driverMenuSection = '';
  const dr = document.getElementById('drvDrawer'); if (dr) dr.classList.remove('open');
  try {
    const r = await api('/api/driver/accept', { body: { bookingId: offer.id } }, 'driver');
    if (r && r.booking && driverState) { // optimistic: don't wait for state poll
      driverState.offer = null; driverState.active = r.booking;
      if (view === 'driver') { drawDriver(); scrollActiveTrip(); }
      showToast(L('✅ பயணம் ஏற்றுக்கொள்ளப்பட்டது — வாடிக்கையாளர் இடத்திற்குச் செல்லுங்கள்', '✅ Trip accepted — go to the customer'));
    }
  } catch (e) { alert(e.message); }
  refreshDriver(true);
}
// final38: Accept/Reject overlay lives on <body>, NOT inside #driverBox.
// It renders from poll/state regardless of sub-view, form, map or nav.
let offerOverlayId = null, offerCountdownTimer = null;
function renderOfferOverlay(offer) {
  let el = document.getElementById('offerOverlay');
  if (!offer) {
    if (el) el.remove(); offerOverlayId = null;
    if (offerCountdownTimer) { clearInterval(offerCountdownTimer); offerCountdownTimer = null; }
    return;
  }
  if (el && offerOverlayId === offer.id && el.querySelector('#acceptBtn2')) return; // already shown
  offerOverlayId = offer.id;
  if (!el) { el = document.createElement('div'); el.id = 'offerOverlay'; document.body.appendChild(el); }
  el.className = 'offer-modal'; el.setAttribute('role', 'alertdialog');
  const exp = Number(offer.offerExpiresAt || 0);
  el.innerHTML = `<div class="offer-card"><h2>🔔 ${L('புதிய பயணம்!', 'New order!')}</h2>
    <p><span class="pill">${tripLabel(offer)}</span> <b>${esc(offer.pickup || '')} → ${esc(offer.drop || '')}</b></p>
    <p>${esc(offer.name || '')}${offer.phone ? ' · ' + esc(offer.phone) : ''}${offer.km ? ' · ' + offer.km + ' km' : ''}${offer.offerDistKm != null ? ' · ' + L('ஏறும் இடம்', 'pickup') + ' ' + offer.offerDistKm + ' km' : ''}${offer.etaMin ? ' · ' + L('வரும் நேரம் சுமார்', 'ETA ~') + offer.etaMin + ' ' + L('நிமிடம்', 'min') : ''}${offer.estFare ? ' · ~₹' + offer.estFare : ''}</p>
    ${offer.offerEmptyKm != null ? `<p>${L('ஏறும் இடத்திற்கு வரும் தூரம்', 'Pickup empty')} ${Number(offer.offerEmptyKm).toFixed(1)} km · ₹${offer.offerEmptyCharge || 0}</p>` : ''}
    ${exp ? `<p class="offer-countdown">⏳ <b id="offerCountdown"></b> ${L('வினாடிகளில் ஏற்றுக்கொள்ளுங்கள்', 'seconds to accept')}</p>` : ''}
    <div class="row"><button class="green big" id="acceptBtn2" style="min-height:64px;font-size:20px">✅ ${L('ஏற்றுக்கொள்', 'Accept')}</button><button class="danger big" id="rejectBtn2" style="min-height:64px;font-size:20px">❌ ${L('வேண்டாம்', 'Reject')}</button></div>
    ${offer.pickupLat != null ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${offer.pickupLat},${offer.pickupLng}&travelmode=driving" target="_blank" rel="noopener"><button class="ghost big">🧭 ${L('ஏறும் இடத்திற்கு வழி', 'Navigate to pickup')}</button></a>` : ''}
    </div>`;
  const doAccept = () => acceptOffer(offer);
  const doReject = async () => { stopAllAlert(); renderOfferOverlay(null);
    try { await api('/api/driver/reject', { body: { bookingId: offer.id } }, 'driver'); }
    catch (e) { alert(e.message); } refreshDriver(); };
  el.querySelector('#acceptBtn2').onclick = doAccept;
  el.querySelector('#rejectBtn2').onclick = doReject;
  if (offerCountdownTimer) clearInterval(offerCountdownTimer);
  if (exp) { const tick = () => { const n = document.getElementById('offerCountdown');
      if (n) n.textContent = Math.max(0, Math.ceil((exp - Date.now()) / 1000)); };
    tick(); offerCountdownTimer = setInterval(tick, 500); }
}
window.ytOpenOffer = function (id) { // final38: notification tap deep-link
  if (ytLockedView && ytLockedView !== 'driver') return;
  view = 'driver'; try { syncTabs(); } catch {}
  if (driverState && driverState.offer && (!id || String(driverState.offer.id) === String(id))) renderOfferOverlay(driverState.offer);
  refreshDriver(); driverPollNow();
};


// final38 driver notifications (server-persisted, own only)
function notifUnread() { return driverNotifs ? (driverNotifs.unread || 0) : (driverState?.notifUnread || 0); }
function notifListHtml() {
  if (!driverNotifs) return `<p class="muted">${L('வருகிறது…','Loading…')}</p>`;
  const list = driverNotifs.notifications || [];
  if (!list.length) return `<p class="muted">${L('அறிவிப்புகள் இல்லை','No notifications yet')}</p>`;
  return list.map(n => `<button type="button" class="notif-item${n.read ? '' : ' unread'}" data-notif-id="${n.id}" data-booking-id="${n.bookingId || ''}" style="display:block;width:100%;text-align:left;margin:8px 0;padding:12px;border-radius:16px;${n.read ? 'opacity:.65' : 'border:2px solid var(--yellow,#f5c518);font-weight:700'}">
    <div>${esc(n.title || '')}${n.read ? '' : ' 🔴'}</div>
    <div class="muted">${esc(n.body || '')}</div>
    <div class="muted">${fmtDate(n.at)} IST</div></button>`).join('');
}
async function loadDriverNotifs() {
  if (!token('driver')) return;
  try { driverNotifs = await api('/api/driver/notifications', { timeoutMs: 6000 }, 'driver');
    const el = document.getElementById('notifList'); if (el) { el.innerHTML = notifListHtml(); wireNotifItems(); }
  } catch {}
}
async function markNotifRead(id) { // tap/read: badge down, Android notif closes, ring stops for that offer
  try { const r = await api('/api/driver/notifications/read', { body: id ? { id } : { all: true } }, 'driver');
    if (driverNotifs) { driverNotifs.unread = r.unread;
      (driverNotifs.notifications || []).forEach(n => { if (!id || String(n.id) === String(id)) n.read = true; }); }
    if (driverState) driverState.notifUnread = r.unread;
  } catch {}
  if (!driverState?.offer) nativeCancelOffer();
  const el = document.getElementById('notifList'); if (el) { el.innerHTML = notifListHtml(); wireNotifItems(); }
}
function wireNotifItems() {
  document.querySelectorAll('.notif-item').forEach(el => el.onclick = async () => {
    const bid = el.dataset.bookingId;
    await markNotifRead(Number(el.dataset.notifId));
    // open related trip/offer if still active
    if (bid && driverState?.offer && String(driverState.offer.id) === String(bid)) { renderOfferOverlay(driverState.offer); return; }
    if (bid && driverState?.active && String(driverState.active.id) === String(bid)) {
      driverMenuOpen = false; driverMenuSection = ''; const d = document.getElementById('drvDrawer'); if (d) d.classList.remove('open');
      drawDriver(); scrollActiveTrip(); return;
    }
    refreshDriver();
  });
  const all = document.getElementById('notifReadAll');
  if (all) all.onclick = async () => { await markNotifRead(0); drawDriver(); };
}

function drawDriver() {
  captureDriverForm();
  const prevDrawer = document.querySelector('#drvDrawer .drawer');
  const drawerScroll = prevDrawer ? prevDrawer.scrollTop : 0;
  const s = driverState; if (!s) return;
  syncBubbleOnline(!!s.me.online);
  const box = $('#driverBox'); if (!box) return;
  const offer = s.offer, active = s.active;
  if (offer) { lastOfferId = offer.id; startAlert(offer.id); } else { lastOfferId = null; stopAlert(); }
  const inPeriod = v => { if (tripPeriod === 'all') return true; const day = istDay(v); if (!day) return false;
    if (tripPeriod === 'today') return day === istDay(Date.now());
    if (tripPeriod === 'yesterday') return day === istDay(Date.now() - 86400000);
    return day >= istDay(Date.now() - 6 * 86400000) && day <= istDay(Date.now()); };
  const tripMatch = b => { const q = tripSearch.tr
நிர்வாகி செயலியைப் பதிவிறக்கு','Download Admin App')} (v4.9)</button></a>
  <p class="muted">Android · v4.9 · ${L('நிர்வாகி மட்டும்','Admin only')}</p></div>`;
const driverApkCard = () => ytAppMode ? '' : `<div class="card sheet-static"><h3 class="card-title">📱 ${L('ஓட்டுநர் செயலி','Driver App')} v4.9</h3>
  <p class="muted">${L('புதிய ஓட்டுநர் செயலியை இங்கிருந்து பதிவிறக்கி நிறுவுங்கள். பழைய செயலி இருந்தால் இது அதன் மேலேயே புதுப்பிக்கும்.','Download and install the latest Driver App here. If you already have the app, this updates it in place.')}</p>
  <a href="/downloads/yt-cabs-driver.apk" download="yt-cabs-driver.apk"><button type="button" class="big yellow">⬇️ ${L('ஓட்டுநர் செயலியைப் பதிவிறக்கு','Download Driver App')} (v4.9)</button></a>
  <p class="muted">Android · v4.9</p></div>`;
function renderDriver() {
  if (!token('driver')) {
    app.innerHTML = `<div class="card sheet-static"><h3 class="card-title">🧑‍✈️ ${L('ஓட்டுநர்', 'Driver')} ${t('login')}</h3>
    <label>${t('phone')}</label><input id="dphone" inputmode="tel" autocomplete="tel" placeholder="98XXXXXXXX"><label>${t('password')}</label><input id="dpass" type="password" autocomplete="current-password">
    ${turnstileSlot('ts-dlogin')}
    <button class="big" id="dlogin">${t('login')}</button></div>
    <div class="card sheet-static"><h3 class="card-title">✨ ${L('புதிய ஓட்டுநர்', 'New Driver')} ${t('register')}</h3>
    <label>${t('name')}</label><input id="rname"><label>${t('phone')}</label><input id="rphone">
    <label>${t('password')}</label><input id="rpass" type="password">
    <label>${docLabel('profile')}</label>${photoField('rphoto')}
    <label>🚗 ${L('வாகனப் படம்', 'Vehicle photo')}</label>${photoField('rvehPhoto')}
    <label>${L('வாகன எண்', 'Vehicle number')}</label><input id="rveh"><label>${L('வாகன மாதிரி', 'Car model')}</label><input id="rmodel">
    <label>${L('வாகன வகை', 'Car type')}</label><select id="rtype">${['Mini', 'Sedan', 'SUV'].map(v => `<option value="${v}"${v === 'Sedan' ? ' selected' : ''}>${carTypeLabel(v)}</option>`).join('')}</select>
    ${['licence', 'rc', 'permit', 'insurance', 'pollution'].map(k => `<label>${docLabel(k)} ${L('படம்', 'photo')}</label>${photoField('doc_' + k)}<label>${docLabel(k)} ${L('காலாவதி', 'expiry')}</label><input id="exp_${k}" type="date">`).join('')}
    ${turnstileSlot('ts-dreg')}
    <button class="big" id="dreg">${t('register')}</button><p class="muted">${L('ஆவணங்கள் சரிபார்க்கப்படும். நிர்வாகி ஒப்புதல் கொடுத்ததும் உள்நுழையலாம்.', 'Documents will be checked. You can login after Admin approval.')}</p></div>` + driverApkCard();
    mountTurnstile();
    $('#dlogin').onclick = async e => {
      const formEl = e.currentTarget, enteredPhone = $('#dphone').value.trim(); // final68
      const authBtns = [$('#dlogin'), $('#dreg')].filter(Boolean); // final69 disabled while pending
      if (authBtns.some(b => b.disabled)) return;
      authBtns.forEach(b => { b.disabled = true; });
      const loginCap = { gen: ytSessionGen.driver || 0, sig: ytSessionSig('driver') }; // final69 session capture
      const loginStill = () => (ytSessionGen.driver || 0) === loginCap.gen && ytSessionSig('driver') === loginCap.sig;
      try { const r = await api('/api/login-driver', { body: { phone: enteredPhone, password: $('#dpass').value, turnstileToken: turnstileToken('ts-dlogin') } }); if (!formEl.isConnected || !loginStill()) { delete r.token; return; } if (claimPendingOf(r)) { alert(claimPendingMsg()); return; } if (!saveToken('driver', r.token, r.role, true, r.phone || enteredPhone)) { delete r.token; alert(L('உள்நுழைய முடியவில்லை — மீண்டும் முயலுங்கள்.', 'Login failed — please try again.')); return; } delete r.token; /* final59 web discards bearer (cookie-only) */ renderDriver(); robotWelcome('driver', r.name || ''); }
      catch (err) { if (!formEl.isConnected || !loginStill()) return; resetTurnstile('ts-dlogin'); alert(err.message); }
      finally { authBtns.forEach(b => { if (b.isConnected) b.disabled = false; }); }
    };
    $('#dreg').onclick = async e => {
      if (newPasswordBad($('#rpass').value)) { alert(newPasswordMsg()); return; } // final57
      const formEl = e.currentTarget; // final68: A's docs never submit/alert under B's form
      const authBtns = [$('#dlogin'), $('#dreg')].filter(Boolean); // final69 disabled while pending
      if (authBtns.some(b => b.disabled)) return;
      authBtns.forEach(b => { b.disabled = true; });
      const loginCap = { gen: ytSessionGen.driver || 0, sig: ytSessionSig('driver') }; // final69 session capture
      const loginStill = () => (ytSessionGen.driver || 0) === loginCap.gen && ytSessionSig('driver') === loginCap.sig;
      try {
        const docs = {};
        for (const k of ['licence', 'rc', 'permit', 'insurance', 'pollution']) { docs[k] = { img: await fileToDataUrl($('#doc_' + k)), expiry: $('#exp_' + k).value }; if (!formEl.isConnected || !loginStill()) return; }
        const photo = await fileToDataUrl($('#rphoto')); if (!formEl.isConnected || !loginStill()) return;
        const vehiclePhoto = await fileToDataUrl($('#rvehPhoto')); if (!formEl.isConnected || !loginStill()) return;
        const rr = await api('/api/register-driver', { body: { name: $('#rname').value, phone: $('#rphone').value, password: $('#rpass').value, turnstileToken: turnstileToken('ts-dreg'), photo, vehiclePhoto, vehicleNo: $('#rveh').value, carModel: $('#rmodel').value, carType: $('#rtype').value, docs } });
        if (!formEl.isConnected || !loginStill()) return;
        alert(claimPendingOf(rr) ? claimPendingMsg() : L('✅ பதிவு முடிந்தது. நிர்வாகி ஒப்புதலுக்காகக் காத்திருங்கள்.', '✅ Registered. Please wait for Admin approval.'));
      } catch (err) { if (!formEl.isConnected || !loginStill()) return; resetTurnstile('ts-dreg'); alert(err.message); }
      finally { authBtns.forEach(b => { if (b.isConnected) b.disabled = false; }); }
    };
    return;
  }
  app.innerHTML = `<div id="map" class="hero-map driver-map"></div><div class="card sheet driver-sheet" id="driverBox"><div class="grab"></div><p class="muted" style="text-align:center;margin-bottom:48px">${L('வருகிறது…', 'Loading…')}</p></div>` + driverApkCard();
  initMap();
  if (!driverState) { // final59 instant-home whitelist ONLY: name/vehicle/
    // model/canonical type. NO online state, me/docs/phone/location/wallet
    // in localStorage (final69: in-memory home keeps last online intent
    // so the cached draw does not force offline; storage stays clean).
    try { const c = JSON.parse(ytBoundCacheGet('yt_driver_cache', 'driver') || 'null');
      const src = c && (c.me || c); // old cache shape migrated + purged below
      if (src && src.name) {
        const home = { name: String(src.name), vehicleNo: String(src.vehicleNo || ''), carModel: String(src.carModel || ''),
          carType: canonicalCarType(src.carType),
          // final69 cached home must not force offline: keep last known
          // online intent until server state arrives and decides.
          online: !!(driverOnlineIntent || store.get('yt_driver_online') === '1') };
        ytBoundCacheSet('yt_driver_cache', 'driver', JSON.stringify({ name: home.name, vehicleNo: home.vehicleNo, carModel: home.carModel, carType: home.carType })); // purge any old private fields, no online in storage
        driverState = { me: home, wallet: { balance: null, history: [], recharges: [] }, offer: null, active: null, done: [], cancelled: [], __cached: true };
        drawDriver();
      } else if (c) ytBoundCacheDel('yt_driver_cache');
    } catch {}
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
  const cap = ytSessionCapture('driver');
  try { const prevActiveKey = driverState?.active ? driverState.active.id + ':' + driverState.active.status : '';
    const freshState = await api('/api/driver/state', { timeoutMs: 9000 }, 'driver');
    if (!ytSessionStill('driver', cap)) return; // logout/switch during await: no redraw/cache/offer
    if (!ytIdentityMatches('driver', freshState?.me?.phone || freshState?.me?.id)) { handleStorageAccountChange(null); return; }
    driverState = freshState;
    ytSetIdentity('driver', driverState.me?.phone || driverState.me?.id || '');
    driverState.done = (driverState.done || []).filter(b => b.status !== 'deleted'); driverState.cancelled = (driverState.cancelled || []).filter(b => b.status !== 'deleted'); driverState.bookings = (driverState.bookings || []).filter(b => b.status !== 'deleted'); // final57
    try { const m = driverState.me || {}; // final59 whitelist instant-home only, no online state
      ytBoundCacheSet('yt_driver_cache', 'driver', JSON.stringify({ name: String(m.name || ''), vehicleNo: String(m.vehicleNo || ''),
        carModel: String(m.carModel || ''), carType: canonicalCarType(m.carType) })); } catch {}
    try { rechargeConfirmingReconcile(driverState); } catch {} // final59 server-only unblock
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
    if (!ytSessionStill('driver', cap)) return;
    if (e.status === 401) { cleanupRole('driver'); if (view === 'driver') renderDriver(); }
    else if (!driverState) { const box = $('#driverBox'); if (box) box.innerHTML = `<p>⚠️ ${L('வரவில்லை', 'Could not load')}: ${esc(e.message)}</p><p class="muted">${L('உள்நுழைவு அப்படியே உள்ளது — இணையத்தைச் சரிபார்த்து மீண்டும் முயலுங்கள்.', 'Your login is kept — check connection and try again.')}</p><button class="big" onclick="refreshDriver()">${L('மீண்டும் முயல்', 'Try again')}</button>`; }
  } finally { driverRefreshBusy = false; if (driverRefreshQueuedForce && ytSessionStill('driver', cap)) refreshDriver(); else driverRefreshQueuedForce = false; } // final68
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
let endTripInFlight = false; // final69 End Trip + Skip share one submit guard
const PROFILE_FIELDS = ['#pName', '#pPhone', '#pVeh', '#pModel', '#pType', '#pexp_licence', '#pexp_rc', '#pexp_permit', '#pexp_insurance', '#pexp_pollution'];
const DRIVER_FIELDS = ['#odo', '#odoStartOpt', '#odoEndOpt', '#waitH', '#toll', '#park', '#tpTollReceipt', '#tpTollCustConfirm', '#tpParkReceipt', '#tpParkCustConfirm', '#rechAmt', '#payName', '#payIfsc', '#payEmail', ...PROFILE_FIELDS];
function captureDriverForm() { DRIVER_FIELDS.forEach(sel => { const el = $(sel); if (el) driverFormCache[sel] = el.type === 'checkbox' ? el.checked : el.value; }); }
function driverFormBusy() {
  const a = document.activeElement;
  if (a && a.closest && a.closest('#driverBox,#drvDrawer') && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return true;
  // final38 ROOT CAUSE: profile inputs are prefilled (name/phone/vehicle),
  // so any-value = busy forever -> refresh never redrew -> Accept modal
  // never appeared while notification rang. Only CHANGED values are busy.
  if (DRIVER_FIELDS.some(sel => { const el = $(sel); if (!el) return false;
    if (el.type === 'checkbox') return el.checked !== el.defaultChecked;
    if (!el.value || ['0'].includes(el.value)) return false;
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
  try { if (window.YTCabsApp && YTCabsApp.setDriverOnline) YTCabsApp.setDriverOnline(!!on, on && ytApkUa ? (token('driver') || '') : '') /* final59 web sentinel never to native */; } catch {}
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
  const scrollCap = ytSessionCapture('driver'); // final68
  setTimeout(() => { if (!ytSessionStill('driver', scrollCap)) return; const el = document.querySelector('.active-trip');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 350);
}
async function acceptOffer(offer) { // final40: show active trip IMMEDIATELY
  const cap = ytSessionCapture('driver');
  stopAllAlert(); renderOfferOverlay(null); navScrolledFor = null;
  driverMenuOpen = false; driverMenuSection = '';
  const dr = document.getElementById('drvDrawer'); if (dr) dr.classList.remove('open');
  try {
    const r = await api('/api/driver/accept', { body: { bookingId: offer.id } }, 'driver');
    if (!ytSessionStill('driver', cap)) return;
    if (r && r.booking && driverState) { // optimistic: don't wait for state poll
      driverState.offer = null; driverState.active = r.booking;
      if (view === 'driver') { drawDriver(); scrollActiveTrip(); }
      showToast(L('✅ பயணம் ஏற்றுக்கொள்ளப்பட்டது — வாடிக்கையாளர் இடத்திற்குச் செல்லுங்கள்', '✅ Trip accepted — go to the customer'));
    }
  } catch (e) { if (ytSessionStill('driver', cap)) alert(e.message); }
  if (ytSessionStill('driver', cap)) refreshDriver(true);
}
// final38: Accept/Reject overlay lives on <body>, NOT inside #driverBox.
// It renders from poll/state regardless of sub-view, form, map or nav.
let offerOverlayId = null, offerCountdownTimer = null;
function renderOfferOverlay(offer) {
  if (offer && !hasSession('driver')) offer = null; // never show an offer logged-out / after switch
  let el = document.getElementById('offerOverlay');
  if (!offer) {
    if (el) el.remove(); offerOverlayId = null;
    if (offerCountdownTimer) { clearInterval(offerCountdownTimer); offerCountdownTimer = null; }
    return;
  }
  if (el && offerOverlayId === offer.id && el.querySelector('#acceptBtn2')) return; // already shown
  offerOverlayId = offer.id;
  if (!el) { el = document.createElement('
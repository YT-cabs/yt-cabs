l(k)} ${L('காலாவதி', 'expiry')}</label><input id="exp_${k}" type="date">`).join('')}
    ${turnstileSlot('ts-dreg')}
    <button class="big" id="dreg">${t('register')}</button><p class="muted">${L('ஆவணங்கள் சரிபார்க்கப்படும். நிர்வாகி ஒப்புதல் கொடுத்ததும் உள்நுழையலாம்.', 'Documents will be checked. You can login after Admin approval.')}</p></div>` + driverApkCard();
    mountTurnstile();
    $('#dlogin').onclick = async () => {
      try { const r = await api('/api/login-driver', { body: { phone: $('#dphone').value.trim(), password: $('#dpass').value.trim(), turnstileToken: turnstileToken('ts-dlogin') } }); saveToken('driver', r.token); renderDriver(); }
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
  app.innerHTML = `<div id="map" class="hero-map driver-map"></div><div class="card sheet driver-sheet" id="driverBox"><div class="grab"></div><p class="muted" style="text-align:center">${L('வருகிறது…', 'Loading…')}</p></div>` + driverApkCard();
  initMap();
  if (!driverState) { // instant home from last known state; fresh state
    // replaces it in background. Offer/active trip are NEVER cached (stale
    // trip actions would be dangerous); only identity/wallet/online status.
    try { const c = JSON.parse(store.get('yt_driver_cache') || 'null');
      if (c && c.me && c.me.name) { driverState = { ...c, offer: null, active: null, done: [], cancelled: [], __cached: true }; drawDriver(); } } catch {}
  } else drawDriver();
  refreshDriver();
}
let driverRefreshBusy = false;
async function refreshDriver() {
  if (view !== 'driver' || !token('driver') || driverRefreshBusy) return;
  driverRefreshBusy = true;
  try { driverState = await api('/api/driver/state', { timeoutMs: 9000 }, 'driver');
    driverState.done = (driverState.done || []).filter(b => b.status !== 'deleted'); driverState.cancelled = (driverState.cancelled || []).filter(b => b.status !== 'deleted'); driverState.bookings = (driverState.bookings || []).filter(b => b.status !== 'deleted'); // final24
    try { const m = { ...driverState.me }; delete m.photo; // photo data-URL too big for localStorage
      store.set('yt_driver_cache', JSON.stringify({ me: m, wallet: { balance: driverState.wallet?.balance ?? m.walletBalance ?? 0, history: [], recharges: [] }, upiId: driverState.upiId || '' })); } catch {}
    if (!driverState.me?.online && !driverState.active && !(driverOnlineIntent && Date.now() - driverOnlineSince < 20000)) { stopWatch(); removeMarker('me'); } // final23: offline = cab off every map (20s grace while first GPS fix lands after Go ONLINE)
    else if ((driverState.me?.online || driverState.active) && watchId == null && token('driver')) startWatch(); // GPS from online moment, before any booking; resume after reopen
    if (!driverFormBusy()) drawDriver(); // never wipe odometer/waiting/toll/photo while typing (5s refresh)
  } catch (e) {
    if (e.status === 401) { clearToken('driver'); renderDriver(); }
    else if (!driverState) { const box = $('#driverBox'); if (box) box.innerHTML = `<p>⚠️ ${L('வரவில்லை', 'Could not load')}: ${esc(e.message)}</p><p class="muted">${L('உள்நுழைவு அப்படியே உள்ளது — இணையத்தைச் சரிபார்த்து மீண்டும் முயலுங்கள்.', 'Your login is kept — check connection and try again.')}</p><button class="big" onclick="refreshDriver()">${L('மீண்டும் முயல்', 'Try again')}</button>`; }
  } finally { driverRefreshBusy = false; }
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
document.addEventListener('pointerdown', () => { if (token('driver') || token('customer')) ensureAudio(); }, { passive: true });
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
const PROFILE_FIELDS = ['#pName', '#pPhone', '#pPass', '#pVeh', '#pModel', '#pType', '#pexp_licence', '#pexp_rc', '#pexp_permit', '#pexp_insurance', '#pexp_pollution'];
const DRIVER_FIELDS = ['#odo', '#startPin', '#waitH', '#toll', '#park', '#rechAmt', '#rechTxn', ...PROFILE_FIELDS];
function captureDriverForm() { DRIVER_FIELDS.forEach(sel => { const el = $(sel); if (el) driverFormCache[sel] = el.value; }); }
function driverFormBusy() {
  const a = document.activeElement;
  if (a && a.closest && a.closest('#driverBox,#drvDrawer') && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return true;
  if (DRIVER_FIELDS.some(sel => { const el = $(sel); if (!el || !el.value || ['0'].includes(el.value)) return false; if (sel === '#odo' && driverState?.active?.status === 'odo_saved' && Number(el.value) === Number(driverState.active.startOdo)) return false; return true; })) return true;
  return [...document.querySelectorAll('#driverBox input[type=file], #drvDrawer input[type=file]')].some(el => el.files && el.files.length);
}
function syncBubbleOnline(on) { // Android driver app: bubble only while ONLINE
  try { localStorage.setItem('yt_driver_online', on ? '1' : '0'); } catch {}
  try { if (window.YTCabsApp && YTCabsApp.setDriverOnline) YTCabsApp.setDriverOnline(!!on); } catch {}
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
  const tripMatch = b => { const q = tripSearch.trim().toLowerCase();
    return !q || [b.pickup, b.drop, b.name, b.code].join(' ').toLowerCase().includes(q); };
  const doneAll = [...(s.done || [])].sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
  const cancAll = [...(s.cancelled || [])].sort((a, b) => (b.cancelledAt || b.createdAt || 0) - (a.cancelledAt || a.createdAt || 0));
  const doneF = tripStatus === 'cancelled' ? [] : doneAll.filter(b => inPeriod(b.completedAt || b.startedAt || b.createdAt) && tripMatch(b));
  const cancF = tripStatus === 'completed' ? [] : cancAll.filter(b => inPeriod(b.cancelledAt || b.createdAt) && tripMatch(b));
  const earnedTotal = doneF.reduce((a, b) => a + (b.bill?.total || 0), 0);
  const commissionTotal = doneF.reduce((a, b) => a + (b.bill?.commission || 0), 0);
  const netTotal = doneF.reduce((a, b) => a + (b.bill?.driverNet ?? ((b.bill?.total || 0) - (b.bill?.commission || 0))), 0);
  const kmTotal = doneF.reduce((a, b) => a + Number(b.bill?.km || b.km || 0), 0);
  const tripDetail = tripDetailId ? [...doneAll, ...cancAll].find(b => String(b.id) === String(tripDetailId)) : null;
  box.innerHTML = `<div class="grab"></div>
  ${s.__cached ? `<p class="muted" style="text-align:center;margin:2px 0">🔄 ${L('புதுப்பிக்கிறது…', 'Updating…')}</p>` : ''}
  <div class="top-row"><button class="burger" id="drvBurger" aria-label="Menu">☰</button>
    <div class="grow"><b style="font-size:16.5px">${esc(s.me.name)}</b><div class="muted" style="font-size:13px">${esc(s.me.vehicleNo || '')}${s.me.carModel ? ' · ' + esc(s.me.carModel) : ''}</div></div>
    ${driverOnlinePill(s.me)}</div>
  ${active ? '' : `<div class="online-hero${s.me.online ? ' is-online' : ''}">
    <div class="state-ico">${s.me.online ? '🚕' : '💤'}</div>
    <h2>${s.me.online ? L('பயணத்திற்குத் தயார்', 'Ready for trips') : L('நீங்கள் ஆஃப்லைனில் உள்ளீர்கள்', "You're offline")}</h2>
    <p class="muted">${s.me.online ? L('அருகில் பயணம் வந்தால் உடனே ஒலிக்கும்.', 'New trips near you will ring here.') : L('பயணம் பெற ஆன்லைனில் வாருங்கள்.', 'Go online to start receiving trips.')}</p>
    ${s.me.blocked ? `<div class="blocked-note">⚠️ ${L('பணப்பை இருப்பு 0 — நிரப்பினால்தான் பயணம் வரும்.', 'Wallet balance is 0 — recharge to get orders.')}<button id="openWalletBtn">👛 ${L('பணப்பையை நிரப்பு', 'Recharge wallet')}</button></div>` : ''}
    ${s.me.online
      ? `<button class="big danger" id="goOffline">🔴 ${L('ஆஃப்லைன் செல்', 'Go OFFLINE')}</button>`
      : `<button class="big green" id="goOnline">🟢 ${L('ஆன்லைன் செல்', 'Go ONLINE')}</button>`}
    <p class="muted" id="gpsMsg">${s.me.online ? '📍 ' + L('GPS இயங்குகிறது — வரைபடத்தில் உடனே தெரிவீர்கள்.', 'GPS is on — you show on the map immediately.') : ''}</p>
  </div>`}
  ${offer ? `<div class="card"><h3>🔔 ${L('புதிய பயணம்!', 'New order!')} ${offer.offerDistKm ?? ''} km · ${L('வரும் நேரம் சுமார்', 'ETA')} ${offer.etaMin ?? ''} ${L('நிமிடம்', 'min')}</h3>
    <p><span class="pill">${tripLabel(offer)}</span> ${esc(offer.pickup)} → ${esc(offer.drop)}<br>${esc(offer.name)} · ${esc(offer.phone)} ${offer.estFare ? '· ~₹' + offer.estFare : ''}${offer.offerEmptyKm != null ? `<br>${L('ஏறும் இடத்திற்கு வரும் தூரம்', 'Pickup empty')} ${Number(offer.offerEmptyKm).toFixed(1)} km · ${L('கூடுதல் கட்டணம்', 'empty charge')} ₹${offer.offerEmptyCharge || 0} (${L('முதல்', 'first')} ${settings.emptyFreeKm ?? 2} km ${L('இலவசம்', 'free')})` : ''}</p>
    ${offer.pickupLat != null ? `<div class="row"><button class="ghost" id="offerMapBtn">🗺 ${L('ஏறும் இடத்தை வரைபடத்தில் பார்', 'Pickup on map')}</button><a href="https://www.google.com/maps/dir/?api=1&destination=${offer.pickupLat},${offer.pickupLng}&travelmode=driving" target="_blank" rel="noopener"><button class="ghost">🧭 ${L('வழி காட்டு', 'Navigate')}</button></a></div>` : ''}
    <div class="row"><button class="green" id="acceptBtn">${L('ஏற்றுக்கொள்', 'Accept')}</button><button class="danger" id="rejectBtn">${L('வேண்டாம்', 'Reject')}</button></div></div>` : ''}
  ${active ? `<div class="card active-trip"><p><span class="pill dark">${esc(statusLabel(active.status))}</span> <span class="pill">${tripLabel(active)}</span></p><p class="route-big">🟢 ${L('ஏறும் இடம் (Pickup)', 'Pickup point')}: ${esc(active.pickup)}<br>🔴 ${L('இறங்கும் இடம் (Drop)', 'Drop / end point')}: ${esc(active.drop)}</p>
    <p>${esc(active.name)} · <a href="tel:${esc(active.phone)}">${esc(active.phone)}</a></p>
    <p class="muted" id="drvEta"></p>
    <div class="row"><button class="ghost" id="drvMapBtn">🗺 ${L('வரைபடத்தில் பார்', 'View on map')}</button>${active.pickupLat != null ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${active.pickupLat},${active.pickupLng}&travelmode=driving" target="_blank" rel="noopener"><button class="green">🧭 ${L('ஏறும் இடத்திற்கு வழி', 'Navigate to pickup')}</button></a>` : ''}${active.dropLat != null ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${active.dropLat},${active.dropLng}&travelmode=driving" target="_blank" rel="noopener"><button class="ghost">🧭 ${L('இறங்கும் இடத்திற்கு வழி', 'Navigate to drop')}</button></a>` : ''}</div>
    ${emptyLine(active) ? `<p>${emptyLine(active)}</p>` : ''}
    ${active.status === 'accepted' ? `<p><b>${L('வாடிக்கையாளர் இடத்திற்குச் செல்லுங்கள். அடைந்ததும் கீழே அழுத்துங்கள்.', 'Go to the customer location. Tap below when you reach.')}</b></p><button class="big green" id="reachedBtn">📍 ${L('வந்துவிட்டேன்', 'Reached')}</button><p class="muted" id="odoMsg"></p>`
    : active.status === 'reached' ? (odoOn() ? `<p><b>✅ ${L('வந்துவிட்டீர்கள். படி 2: தொடக்கத் தூரமானியைப் போடுங்கள். பயணம் இன்னும் தொடங்கவில்லை.', 'You have reached. Step 2: Enter the starting odometer. Trip has NOT started yet.')}</b></p><label>${L('தொடக்கத் தூரமானி km', 'Starting odometer km')}</label><input id="odo" type="number" inputmode="decimal" min="0" step="any" autocomplete="off" placeholder="45230"><label>📸 ${L('தூரமானிப் படம் (கட்டாயம் — AI எண்ணைச் சரிபார்க்கும்)', 'Odometer photo (required — AI verifies the reading)')}</label>${photoField('odoPhoto')}<button class="big" id="saveOdoBtn">💾 ${L('தூரமானியைச் சேமி', 'Save odometer')}</button><p class="muted" id="odoMsg"></p>` : `<p><b>✅ ${L('வந்துவிட்டீர்கள். வாடிக்கையாளர் ஏறியதும் அவரது 4 இலக்கக் குறியீட்டைப் போட்டு பயணத்தைத் தொடங்குங்கள்.', 'You have reached. When the customer boards, enter their 4-digit code and start the trip.')}</b></p><label>${L('வாடிக்கையாளரின் 4 இலக்கத் தொடக்கக் குறியீடு', "Customer's 4-digit start code")}</label><input id="startPin" class="pin-input" type="tel" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="1234"><p class="muted" id="odoMsg"></p><button class="big green" id="startBtn">▶ ${L('பயணத்தைத் தொடங்கு', 'Start Trip')}</button>`)
    : active.status === 'odo_saved' ? (odoOn() ? `<p><b>${L('தொடக்கத் தூரமானி சேமிக்கப்பட்டது', 'Starting odometer saved')}: ${active.startOdo ?? '-'} km</b></p><p>${L('பயணம் இன்னும் தொடங்கவில்லை. வாடிக்கையாளர் ஏறியதும் கீழே உள்ள பொத்தானை அழுத்துங்கள்.', 'Trip has NOT started yet. When the customer boards, tap the button below.')}</p><label>${L('தொடக்கத் தூரமானி km (மாற்ற வேண்டுமெனில் திருத்துங்கள்)', 'Starting odometer km (edit if wrong)')}</label><input id="odo" type="number" inputmode="decimal" min="0" step="any" autocomplete="off" value="${active.startOdo ?? ''}">${active.startOdoAi ? `<p class="muted">${active.startOdoAi.verdict === 'match' ? '✅ ' + L('AI படத்துடன் எண்ணைச் சரிபார்த்தது', 'AI verified the reading against the photo') : '⚠️ ' + L('AI கிடைக்கவில்லை — நிர்வாகி சரிபார்ப்பார்', 'AI unavailable — Admin will check')}</p>` : ''}<label>📸 ${L('எண்ணை மாற்றினால் புது படம் போட்டு மீண்டும் சேமியுங்கள்', 'To change the reading, add a new photo and save again')}</label>${photoField('odoPhoto')}<button class="ghost" id="saveOdoBtn">💾 ${L('மீண்டும் சேமி (AI சரிபார்க்கும்)', 'Save again (AI verifies)')}</button><label>${L('வாடிக்கையாளரின் 4 இலக்கத் தொடக்கக் குறியீடு', "Customer's 4-digit start code")}</label><input id="startPin" class="pin-input" type="tel" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="1234"><p class="muted" id="odoMsg"></p><button class="big green" id="startBtn">▶ ${L('பயணத்தைத் தொடங்கு', 'Start Trip')}</button>` : `<p><b>✅ ${L('வந்துவிட்டீர்கள். வாடிக்கையாளர் ஏறியதும் அவரது 4 இலக்கக் குறியீட்டைப் போட்டு பயணத்தைத் தொடங்குங்கள்.', 'You have reached. When the customer boards, enter their 4-digit code and start the trip.')}</b></p><label>${L('வாடிக்கையாளரின் 4 இலக்கத் தொடக்கக் குறியீடு', "Customer's 4-digit start code")}</label><input id="startPin" class="pin-input" type="tel" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="1234"><p class="muted" id="odoMsg"></p><button class="big green" id="startBtn">▶ ${L('பயணத்தைத் தொடங்கு', 'Start Trip')}</button>`)
    : `
    ${odoOn() ? `    <p>${L('தொடக்கத் தூரமானி', 'Starting odometer')}: <b>${active.startOdo ?? '-'}</b> km</p>
    <label>${L('முடிவுத் தூரமானி km', 'Ending odometer km')}</label><input id="odo" type="number" inputmode="decimal" min="0" step="any" autocomplete="off" placeholder="45330"><label>📸 ${L('தூரமானிப் படம் (கட்டாயம் — AI எண்ணைச் சரிபார்க்கும்)', 'Odometer photo (required — AI verifies the reading)')}</label>${photoField('odoPhoto')}<p class="muted" id="odoMsg"></p>` : '<p class="muted" id="odoMsg"></p>'}
    ${gpsTripHtml(active)}
    <p class="muted">${L('GPS காத்திருப்பு தானாகக் கணக்காகும் (5 நிமிடத்திற்கு மேல் நின்றால்). அதிகம் இருந்தால் கீழே போடுங்கள்.', 'GPS waiting is counted automatically (stops over 5 minutes). Enter more below only if extra.')}</p>
    <label>${L('காத்திருப்பு மணி நேரம்', 'Waiting hours')}</label><input id="waitH" type="number" step="0.5" value="0">
    <div class="row"><div><label>${L('சுங்கம்', 'Toll')} ₹</label><input id="toll" type="number" value="0"></div><div><label>${L('வாகன நிறுத்தம்', 'Parking')} ₹</label><input id="park" type="number" value="0"></div></div>
    <button class="big" id="endBtn">⏹ ${L('பயணத்தை முடி', 'Trip End')}</button>`}
    <button class="sos" id="dSos">🆘 ${L('அவசரம்', 'SOS')}</button></div>` : ''}
  ${offer ? `<div class="offer-modal" role="alertdialog"><div class="offer-card"><h2>🔔 ${L('புதிய பயணம்!', 'New order!')}</h2>
    <p><span class="pill">${tripLabel(offer)}</span> <b>${esc(offer.pickup)} → ${esc(offer.drop)}</b></p>
    <p>${esc(offer.name)} · ${esc(offer.phone)}${offer.offerDistKm != null ? ` · ${offer.offerDistKm} km` : ''}${offer.etaMin != null ? ` · ${L('வரும் நேரம் சுமார்', 'ETA ~')}${offer.etaMin} ${L('நிமிடம்', 'min')}` : ''}${offer.estFare ? ' · ~₹' + offer.estFare : ''}</p>
    ${offer.offerEmptyKm != null ? `<p>${L('ஏறும் இடத்திற்கு வரும் தூரம்', 'Pickup empty')} ${Number(offer.offerEmptyKm).toFixed(1)} km · ₹${offer.offerEmptyCharge || 0}</p>` : ''}
    <div class="row"><button class="green big" id="acceptBtn2">✅ ${L('ஏற்றுக்கொள்', 'Accept')}</button><button class="
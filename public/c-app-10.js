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
    <p>${esc(offer.name || '')}${offer.phone ? ' · ' + esc(offer.phone) : ''}${offer.km ? ' · ' + num(offer.km) + ' km' : ''}${offer.offerDistKm != null ? ' · ' + L('ஏறும் இடம்', 'pickup') + ' ' + num(offer.offerDistKm) + ' km' : ''}${offer.etaMin ? ' · ' + L('வரும் நேரம் சுமார்', 'ETA ~') + num(offer.etaMin) + ' ' + L('நிமிடம்', 'min') : ''}${offer.estFare ? ' · ~' + money(offer.estFare) : ''}</p>
    ${offerEmpty(offer) ? `<p>${L('ஏறும் இடத்திற்கு வரும் தூரம்', 'Pickup empty')} ${offerEmpty(offer).km.toFixed(1)} km · ${money(offerEmpty(offer).charge)}</p>` : ''}
    ${exp ? `<p class="offer-countdown">⏳ <b id="offerCountdown"></b> ${L('வினாடிகளில் ஏற்றுக்கொள்ளுங்கள்', 'seconds to accept')}</p>` : ''}
    <div class="row"><button class="green big" id="acceptBtn2" style="min-height:64px;font-size:20px">✅ ${L('ஏற்றுக்கொள்', 'Accept')}</button><button class="danger big" id="rejectBtn2" style="min-height:64px;font-size:20px">❌ ${L('வேண்டாம்', 'Reject')}</button></div>
    ${offer.pickupLat != null ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${num(offer.pickupLat)},${num(offer.pickupLng)}&travelmode=driving" target="_blank" rel="noopener"><button class="ghost big">🧭 ${L('ஏறும் இடத்திற்கு வழி', 'Navigate to pickup')}</button></a>` : ''}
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
function notifUnread() { return num(driverNotifs ? driverNotifs.unread : driverState?.notifUnread); } // server count coerced
function notifListHtml() {
  if (!driverNotifs) return `<p class="muted">${L('வருகிறது…','Loading…')}</p>`;
  const list = driverNotifs.notifications || [];
  if (!list.length) return `<p class="muted">${L('அறிவிப்புகள் இல்லை','No notifications yet')}</p>`;
  return list.map(n => `<button type="button" class="notif-item${n.read ? '' : ' unread'}" data-notif-id="${idAttr(n.id)}" data-booking-id="${idAttr(n.bookingId)}" style="display:block;width:100%;text-align:left;margin:8px 0;padding:12px;border-radius:16px;${n.read ? 'opacity:.65' : 'border:2px solid var(--yellow,#f5c518);font-weight:700'}">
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
  const tripMatch = b => { const q = tripSearch.trim().toLowerCase();
    return !q || [b.pickup, b.drop, b.name, b.code].join(' ').toLowerCase().includes(q); };
  const doneAll = [...(s.done || [])].sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
  const cancAll = [...(s.cancelled || [])].sort((a, b) => (b.cancelledAt || b.createdAt || 0) - (a.cancelledAt || a.createdAt || 0));
  const doneF = tripStatus === 'cancelled' ? [] : doneAll.filter(b => inPeriod(b.completedAt || b.startedAt || b.createdAt) && tripMatch(b));
  const cancF = tripStatus === 'completed' ? [] : cancAll.filter(b => inPeriod(b.cancelledAt || b.createdAt) && tripMatch(b));
  const earnedTotal = doneF.reduce((a, b) => a + num(b.bill?.total), 0);
  const commissionTotal = doneF.reduce((a, b) => a + num(b.bill?.commission), 0);
  const driverNetOf = b => b.onlinePayment?.driverNet != null ? Number(b.onlinePayment.driverNet)
    : (b.bill?.driverNet ?? ((b.bill?.total || 0) - (b.bill?.commission || 0))) - (Number(b.onlinePayment?.gatewayFee) || 0); // final57 net includes gateway fee
  const netTotal = doneF.reduce((a, b) => a + driverNetOf(b), 0);
  const kmTotal = doneF.reduce((a, b) => a + num(b.bill?.km ?? b.km), 0);
  const tripDetail = tripDetailId ? [...doneAll, ...cancAll].find(b => String(b.id) === String(tripDetailId)) : null;
  box.innerHTML = `<div class="grab"></div>
  ${s.__cached ? `<p class="muted" style="text-align:center;margin:2px 0">🔄 ${L('புதுப்பிக்கிறது…', 'Updating…')}</p>` : ''}
  <div class="top-row"><button class="burger" id="drvBurger" aria-label="${L('பட்டியல்', 'Menu')}">☰</button>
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
    ${s.me.online ? `<p class="muted" id="svcDiag">${esc(driverServiceDiag() || L('🔔 Alert service: APK update செய்யுங்கள் (v4.9)', '🔔 Alert service: update APK to v4.9'))}</p>` : ''}
    <p class="muted" id="gpsMsg">${s.me.online ? '📍 ' + L('GPS இயங்குகிறது — வரைபடத்தில் உடனே தெரிவீர்கள்.', 'GPS is on — you show on the map immediately.') : ''}</p>
  </div>`}
  ${offer ? `<div class="card"><h3>🔔 ${L('புதிய பயணம்!', 'New order!')} ${offer.offerDistKm != null ? num(offer.offerDistKm) : ''} km · ${L('வரும் நேரம் சுமார்', 'ETA')} ${offer.etaMin != null ? num(offer.etaMin) : ''} ${L('நிமிடம்', 'min')}</h3>
    <p><span class="pill">${tripLabel(offer)}</span> ${esc(offer.pickup)} → ${esc(offer.drop)}<br>${esc(offer.name)} · ${esc(offer.phone)} ${offer.estFare ? '· ~' + money(offer.estFare) : ''}${offerEmpty(offer) ? `<br>${L('ஏறும் இடத்திற்கு வரும் தூரம்', 'Pickup empty')} ${offerEmpty(offer).km.toFixed(1)} km · ${L('கூடுதல் கட்டணம்', 'empty charge')} ${money(offerEmpty(offer).charge)} (${L('முதல்', 'first')} ${num(settings.emptyFreeKm ?? 2, 2)} km ${L('இலவசம்', 'free')})` : ''}</p>
    ${offer.pickupLat != null ? `<div class="row"><button class="ghost" id="offerMapBtn">🗺 ${L('ஏறும் இடத்தை வரைபடத்தில் பார்', 'Pickup on map')}</button><a href="https://www.google.com/maps/dir/?api=1&destination=${num(offer.pickupLat)},${num(offer.pickupLng)}&travelmode=driving" target="_blank" rel="noopener"><button class="ghost">🧭 ${L('வழி காட்டு', 'Navigate')}</button></a></div>` : ''}
    <div class="row"><button class="green" id="acceptBtn">${L('ஏற்றுக்கொள்', 'Accept')}</button><button class="danger" id="rejectBtn">${L('வேண்டாம்', 'Reject')}</button></div></div>` : ''}
  ${active ? `<div class="card active-trip"><p><span class="pill dark">${statusLabel(active.status)}</span> <span class="pill">${tripLabel(active)}</span></p><p class="route-big">🟢 ${L('ஏறும் இடம்', 'Pickup point')}: ${esc(active.pickup)}<br>🔴 ${L('இறங்கும் இடம்', 'Drop / end point')}: ${esc(active.drop)}</p>
    <p>${esc(active.name)} · <a href="${telHref(active.phone)}">${esc(active.phone)}</a></p>
    <p class="muted" id="drvEta"></p>
    <div class="row"><button class="ghost" id="drvMapBtn">🗺 ${L('வரைபடத்தில் பார்', 'View on map')}</button>${active.pickupLat != null ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${num(active.pickupLat)},${num(active.pickupLng)}&travelmode=driving" target="_blank" rel="noopener"><button class="green">🧭 ${L('ஏறும் இடத்திற்கு வழி', 'Navigate to pickup')}</button></a>` : ''}${active.dropLat != null ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${num(active.dropLat)},${num(active.dropLng)}&travelmode=driving" target="_blank" rel="noopener"><button class="ghost">🧭 ${L('இறங்கும் இடத்திற்கு வழி', 'Navigate to drop')}</button></a>` : ''}</div>
    ${emptyLine(active) ? `<p>${emptyLine(active)}</p>` : ''}
    ${active.status === 'accepted' ? `<p><b>${L('வாடிக்கையாளர் இடத்திற்குச் செல்லுங்கள். அடைந்ததும் கீழே அழுத்துங்கள்.', 'Go to the customer location. Tap below when you reach.')}</b></p><button class="big green" id="reachedBtn">📍 ${L('வந்துவிட்டேன்', 'Reached')}</button><p class="muted" id="odoMsg"></p>`
    : (active.status === 'reached' || active.status === 'odo_saved') ? `<p><b>✅ ${L('வந்துவிட்டீர்கள். கார் தூரமானி தொடக்க எண்ணைப் போடுங்கள், பிறகு வாடிக்கையாளர் குறியீட்டைப் போட்டு பயணத்தைத் தொடங்குங்கள்.', 'You have reached. Enter the car odometer start reading, then the customer code to start.')}</b></p>
    <div class="odo-box"><label>🚗 ${L('கார் தூரமானி — தொடக்க எண் km', 'Car odometer — START km')}</label><input id="odoStartOpt" class="odo-input" type="number" inputmode="decimal" min="0" step="any" autocomplete="off" placeholder="45230" value="${active.startOdo != null ? num(active.startOdo) : ''}">
    <button type="button" class="big" id="saveStartOdoBtn">💾 ${L('தொடக்க எண்ணைச் சேமி', 'Save start reading')}</button>
    <button type="button" class="ghost" id="skipStartOdoBtn">${L('தூரமானி இல்லாமல் தொடங்கு (Skip)', 'Skip odometer')}</button></div>
    <label>${L('வாடிக்கையாளரின் 4 இலக்கத் தொடக்கக் குறியீடு', "Customer's 4-digit start code")}</label><input id="startPin" class="pin-input" type="tel" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="1234"><p class="muted" id="odoMsg">${active.startOdo != null ? '✅ ' + L('தொடக்க எண் சேமிக்கப்பட்டது', 'Start reading saved') + ': ' + num(active.startOdo) + ' km' : ''}</p><button class="big green" id="startBtn">▶ ${L('பயணத்தைத் தொடங்கு', 'Start Trip')}</button>`
    : `
    <div class="odo-box"><p><b>🚗 ${L('கார் தூரமானி', 'Car odometer')}</b></p>
    <p>${L('தொடக்க எண்', 'Start')}: <b id="odoStartShown">${active.startOdo != null ? num(active.startOdo) : '—'}</b> km</p>
    <div class="row"><div><label>${L('தொடக்க எண் km', 'Start km')}</label><input id="odoStartOpt" class="odo-input" type="number" inputmode="decimal" min="0" step="any" autocomplete="off" placeholder="45230" value="${active.startOdo != null ? num(active.startOdo) : ''}"></div>
    <div><label>${L('முடிவு எண் km', 'End km')}</label><input id="odoEndOpt" class="odo-input" type="number" inputmode="decimal" min="0" step="any" autocomplete="off" placeholder="45330"></div></div>
    <p class="odo-km" id="odoKmPreview"></p><p class="muted" id="odoMsg"></p>
    <p class="muted">${L('GPS தூரம் தான் முக்கியம். GPS வேலை செய்யாவிட்டால் தூரமானி km backup ஆகும். எண் போட முடியாவிட்டால் Skip அழுத்துங்கள் — பயணம் முடியும்.', 'GPS km is primary; odometer km is backup if GPS fails. If you cannot enter it, tap Skip — trip will still end.')}</p></div>
    ${gpsTripHtml(active)}
    <p class="muted">${L('GPS காத்திருப்பு தானாகக் கணக்காகும் (5 நிமிடத்திற்கு மேல் நின்றால்). அதிகம் இருந்தால் கீழே போடுங்கள்.', 'GPS waiting is counted automatically (stops over 5 minutes). Enter more below only if extra.')}</p>
    <label>${L('காத்திருப்பு மணி நேரம்', 'Waiting hours')}</label><input id="waitH" type="number" step="0.5" value="0">
    <div class="row"><div><label>${L('சுங்கம்', 'Toll')} ₹</label><input id="toll" type="number" value="0"></div><div><label>${L('வாகன நிறுத்தம்', 'Parking')} ₹</label><input id="park" type="number" value="0"></div></div>
    ${tollParkFlagsHtml('tp', active)}
    <button class="big green" id="endBtn">⏹ ${L('பயணத்தை முடி', 'Trip End')}</button><button type="button" class="big" id="skipEndOdoBtn">⏭ ${L('தூரமானி இல்லாமல் முடி (Skip)', 'End without odometer (Skip)')}</button>`}
    <button class="sos" id="dSos">🆘 ${L('அவசரம்', 'SOS')}</button></div>` : ''}
 
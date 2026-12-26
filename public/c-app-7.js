Each((f, i) => {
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
const DRIVER_FIELDS = ['#odo', '#odoStartOpt', '#odoEndOpt', '#startPin', '#waitH', '#toll', '#park', '#rechAmt', '#rechTxn', ...PROFILE_FIELDS];
function captureDriverForm() { DRIVER_FIELDS.forEach(sel => { const el = $(sel); if (el) driverFormCache[sel] = el.value; }); }
function driverFormBusy() {
  const a = document.activeElement;
  if (a && a.closest && a.closest('#driverBox,#drvDrawer') && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return true;
  // final38 ROOT CAUSE: profile inputs are prefilled (name/phone/vehicle),
  // so any-value = busy forever -> refresh never redrew -> Accept modal
  // never appeared while notification rang. Only CHANGED values are busy.
  if (DRIVER_FIELDS.some(sel => { const el = $(sel); if (!el || !el.value || ['0'].includes(el.value)) return false; if (el.value === el.defaultValue) return false; if (sel === '#odo' && driverState?.active?.status === 'odo_saved' && Number(el.value) === Number(driverState.active.startOdo)) return false; return true; })) return true;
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
  const doAccept = async () => { stopAllAlert(); renderOfferOverlay(null); navScrolledFor = null;
    try { await api('/api/driver/accept', { body: { bookingId: offer.id } }, 'driver'); }
    catch (e) { alert(e.message); } refreshDriver(); };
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
  nativeCancelOffer(); // close Android notification for it
  const el = document.getElementById('notifList'); if (el) { el.innerHTML = notifListHtml(); wireNotifItems(); }
}
function wireNotifItems() {
  document.querySelectorAll('.notif-item').forEach(el => el.onclick = async () => {
    const bid = el.dataset.bookingId;
    await markNotifRead(Number(el.dataset.notifId));
    // open related trip/offer if still active
    if (bid && driverState?.offer && String(driverState.offer.id) === String(bid)) { renderOfferOverlay(driverState.offer); return; }
    if (bid && driverState?.active && String(driverState.active.id) === String(bid)) {
      driverMenuOpen = false; const d = document.getElementById('drvDrawer'); if (d) d.classList.remove('open');
      drawDriver(); return;
    }
    refreshDriver();
  });
  const all = document.getElementById('notifReadAll');
  if (all) all.onclick = async () => { await markNotifRead(0); stopAllAlert(); drawDriver(); };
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
    ${s.me.online ? `<p class="muted" id="svcDiag">${esc(driverServiceDiag() || L('🔔 Alert service: APK update செய்யுங்கள் (v3.8)', '🔔 Alert service: update APK to v3.8'))}</p>` : ''}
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
    : active.status === 'reached' ? (odoOn() ? `<p><b>✅ ${L('வந்துவிட்டீர்கள். படி 2: தொடக்கத் தூரமானியைப் போடுங்கள். பயணம் இன்னும் தொடங்கவில்லை.', 'You have reached. Step 2: Enter the starting odometer. Trip has NOT started yet.')}</b></p><label>${L('தொடக்கத் தூரமானி km', 'Starting odometer km')}</label><input id="odo" type="number" inputmode="decimal" min="0" step="any" autocomplete="off" placeholder="45230"><label>📸 ${L('தூரமானிப் படம் (கட்டாயம் — AI எண்ணைச் சரிபார்க்கும்)', 'Odometer photo (required — AI verifies the reading)')}</label>${photoField('odoPhoto')}<button class="big" id="saveOdoBtn">💾 ${L('தூரமானியைச் சேமி', 'Save odometer')}</button><p class="muted" id="odoMsg"></p>` : `<p><b>✅ ${L('வந்துவிட்டீர்கள். வாடிக்கையாளர் ஏறியதும் அவரது 4 இலக்கக் குறியீட்டைப் போட்டு பயணத்தைத் தொடங்குங்கள்.', 'You have reached. When the customer boards, enter their 4-digit code and start the trip.')}</b></p><label>${L('கார் தூரமானி தொடக்க எண் (வேண்டுமெனில் மட்டும் — GPS வேலை செய்யாவிட்டால் backup, படம் வேண்டாம்)', 'Car odometer start (optional backup if GPS fails — no photo)')}</label><input id="odoStartOpt" type="number" inputmode="decimal" min="0" step="any" autocomplete="off" placeholder="45230" value="${active.startOdo ?? ''}"><label>${L('வாடிக்கையாளரின் 4 இலக்கத் தொடக்கக் குறியீடு', "Customer's 4-digit start code")}</label><input id="startPin" class="pin-input" type="tel" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="1234"><p class="muted" id="odoMsg"></p><button class="big green" id="startBtn">▶ ${L('பயணத்தைத் தொடங்கு', 'Start Trip')}</button>`)
    : active.status === 'odo_saved' ? (odoOn() ? `<p><b>${L('தொடக்கத் தூரமானி சேமிக்கப்பட்டது', 'Starting odometer saved')}: ${active.startOdo ?? '-'} km</b></p><p>${L('பயணம் இன்னும் தொடங்கவில்லை. வாடிக்கையாளர் ஏறியதும் கீழே உள்ள பொத்தானை அழுத்துங்கள்.', 'Trip has NOT started yet. When the customer boards, tap the button below.')}</p><label>${L('தொடக்கத் தூரமானி km (மாற்ற வேண்டுமெனில் திருத்துங்கள்)', 'Starting odometer km (edit if wrong)')}</label><input id="odo" type="number" inputmode="decimal" min="0" step="any" autocomplete="off" value="${active.startOdo ?? ''}">${active.startOdoAi ? `<p class="muted">${active.startOdoAi.verdict === 'match' ? '✅ ' + L('AI படத்துடன் எண்ணைச் சரிபார்த்தது', 'AI verified the reading against the photo') : '⚠️ ' + L('AI கிடைக்கவில்லை — நிர்வாகி சரிபார்ப்பார்', 'AI unavailable — Admin will check')}</p>` : ''}<label>📸 ${L('எண்ணை மாற்றினால் புது படம் போட்டு மீண்டும் சேமியுங்கள்', 'To change the reading, add a new photo and save again')}</label>${photoField('odoPhoto')}<button class="ghost" id="saveOdoBtn">💾 ${L('மீண்டும் சேமி (AI சரிபார்க்கும்)', 'Save again (AI verifies)')}</button><label>${L('வாடிக்கையாளரின் 4 இலக்கத் தொடக்கக் குறியீடு', "Customer's 4-digit start code")}</label><input id="startPin" class="pin-input" type="tel" inputmode="n
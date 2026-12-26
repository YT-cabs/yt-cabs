w.pickup === view && markerView.drop === view) drawRouteLine();
    if (view === 'driver' && navState && navState.pts.length >= 2) drawNavLine(); // final57 nav is Driver-only
    if (view === 'driver' && prevNavHtml && navState) showNavBanner(prevNavHtml); // nav chip back inside new map
    else if (view === 'driver' && navState) navChipEl();
    if (window.ResizeObserver) { mapResizeObs = new ResizeObserver(() => { try { map && map.invalidateSize(); } catch {} }); mapResizeObs.observe(el); }
    refreshMapSize(true);
  } catch { map = null; markers = {}; googleEmbed(el, center); } // visible fallback, never blank
}
window.addEventListener('resize', () => refreshMapSize(false));
window.addEventListener('orientationchange', () => refreshMapSize(true));
function setMarker(key, pos, label, opts) {
  if (!pos || pos.lat == null || pos.lng == null) return;
  // final57: a stale poll/GPS callback from another view must not plant
  // its marker in the view now on screen (drv=Admin, me=Driver,
  // cab=Book/Admin-trip; pickup/drop belong to whichever view set them).
  const markerAllowed = key.startsWith('drv') ? view === 'admin'
    : key === 'me' ? view === 'driver'
    : key === 'cab' ? (view === 'book' || view === 'admin') : true;
  if (!markerAllowed) return;
  if (markerView[key] && markerView[key] !== view) { // final59 ownership change: stale layer/route out first
    if (markers[key] && map) { try { map.removeLayer(markers[key]); } catch {} } delete markers[key];
    if (key === 'pickup' || key === 'drop') { clearRouteLayers(); routePts = []; routeKey = ''; routeSeq++; }
  }
  markerView[key] = view;
  opts = opts || {};
  // final37: customer cab marker snapped to road route, heading along road
  if (key === 'cab' && routePts.length >= 2) {
    const sn = snapToPts(pos, routePts);
    if (sn && sn.off <= 80) pos = { ...pos, lat: sn.lat, lng: sn.lng, heading: sn.heading };
  }
  const prev = markerPos[key];
  let heading = Number.isFinite(pos.heading) ? pos.heading : (Number.isFinite(opts.heading) ? opts.heading : (markerCarState[key]?.heading ?? 0));
  if (!Number.isFinite(pos.heading) && prev && havKm(prev, pos) * 1000 >= 12) heading = bearingDeg(prev, pos);
  markerPos[key] = { lat: num(pos.lat), lng: num(pos.lng), label: label || key }; markerAt[key] = Date.now();
  const carKey = (opts.car || markerCarState[key]?.car || 'Sedan') + ':' + Math.round(heading / 10) * 10;
  if (!map || !Leaf()) { markerCarState[key] = { car: opts.car || 'Sedan', heading }; if ($('#map')) initMap(markerPos[key]); return; }
  if (markers[key]) { markers[key].setLatLng([pos.lat, pos.lng]);
    if (markerCarState[key]?.iconKey !== carKey && markers[key].setIcon) markers[key].setIcon(markerIcon(key, { car: opts.car || markerCarState[key]?.car, heading }));
    if (markers[key].setPopupContent) markers[key].setPopupContent(popupTextEl(label || key));
    const short0 = { pickup: '🟢 ' + L('ஏறும் இடம்', 'Pickup'), drop: '🔴 ' + L('இறங்கும் இடம்', 'Drop') }[key];
    if (short0 && markers[key].bindTooltip && !(markers[key].getTooltip && markers[key].getTooltip()))
      markers[key].bindTooltip(popupTextEl(short0), { permanent: true, direction: 'top', offset: [0, -16], className: 'yt-tip' }); }
  else { markers[key] = Leaf().marker([pos.lat, pos.lng], { icon: markerIcon(key, { car: opts.car, heading }), zIndexOffset: (key === 'pickup' || key === 'drop') ? 1000 : (key === 'cab' || key === 'me') ? 900 : 500 }).addTo(map).bindPopup(popupTextEl(label || key));
    const short = { pickup: '🟢 ' + L('ஏறும் இடம்', 'Pickup'), drop: '🔴 ' + L('இறங்கும் இடம்', 'Drop') }[key];
    if (short && markers[key].bindTooltip) markers[key].bindTooltip(popupTextEl(short), { permanent: true, direction: 'top', offset: [0, -16], className: 'yt-tip' }); }
  markerCarState[key] = { car: opts.car || markerCarState[key]?.car || 'Sedan', heading, iconKey: carKey };
  if (key === 'pickup' || key === 'drop') ensurePickupDropRoute();
  refreshMapSize(false);
}
function removeMarker(key) { delete markerPos[key]; delete markerView[key]; delete markerAt[key]; delete markerCarState[key]; if (markers[key] && map) { try { if (markers[key].isPopupOpen && markers[key].isPopupOpen()) map.closePopup(); map.removeLayer(markers[key]); } catch {} } delete markers[key]; if (key === 'pickup' || key === 'drop') ensurePickupDropRoute(); }
// Round Trip fare is on up+down total km (pickup->drop->pickup);
// estKm is the one-way route km, Drop Taxi stays one-way.
const tripKm = () => (tripType === 'round' && estKm ? estKm * 2 : estKm);
function fareInfo() {
  const km = estKm ? tripKm().toFixed(1) : '?';
  showModal(`<h3>${t('fare')}</h3><p><b>${tripType === 'drop' ? t('dropTaxi') : t('roundTrip')}</b></p><p>${km} km</p>
  ${tripType === 'drop' ? `<p>${L('ஒரு வழிப் பயணம் — மேலே காட்டும் கட்டணமே தோராயக் கட்டணம்', 'One-way trip — the fare shown above is the approximate charge')}</p>` : `<p>${L('முதல் 5 km', 'First 5 km')} ${money(settings.first5Fare)}</p>`}
  <p>${L('காத்திருப்பு', 'Waiting')}: ${money(settings.waitingPerHour)}/${L('மணி நேரம்', 'hour')}${tripType === 'drop' ? L(' (இலவச நேரம் இல்லை, முதல் மணி நேரத்திலிருந்தே கட்டணம்)', ' (no free hour, charged from the first hour)') : tripKm() > 50 ? L(' (முதல் 1 மணி நேரம் இலவசம் — 50 km-க்கு மேல்)', ' (first 1 hour free — over 50 km)') : L(' (50 km-க்குள் இலவச நேரம் இல்லை)', ' (no free hour within 50 km)')}</p>
  <p>${L('ஏறும் இடத்திற்கு வாகனம் வரும் தூரம்', 'Empty distance for the cab to reach pickup')}: ${L('முதல்', 'first')} ${settings.emptyFreeKm ?? 2} km ${L('இலவசம், அதற்கு மேல்', 'free, beyond that')} ${L('கூடுதல் கட்டணம் (ஓட்டுநர் ஏற்றதும் சரியான கட்டணம் தெரியும்)', 'extra charge applies (exact charge shown once a driver accepts)')}</p>
  
  <p><b>${L('சுங்கம் / வாகன நிறுத்தக் கட்டணம் கூடுதல் — வாடிக்கையாளரே செலுத்த வேண்டும்', 'Toll / parking extra — payable by the customer')}</b></p><p class="muted">${L('இறுதிக் கட்டணம் GPS பயண தூரத்தின்படி.', 'Final fare is by GPS trip distance.')}</p>`);
}
const aiBadge = v => v === 'correct' ? L('✅ சரியாக உள்ளது', '✅ AI correct') : v === 'wrong' ? L('❌ தவறாக உள்ளது', '❌ AI wrong') : L('⚠️ உறுதியாகத் தெரியவில்லை — நேரடியாகச் சரிபாருங்கள்', '⚠️ AI uncertain — manual check');
function aiDocHtml(d) {
  const a = d && typeof d === 'object' ? d.aiDocs : null;
  const docs = a && typeof a === 'object' && a.docs && typeof a.docs === 'object' ? a.docs : {};
  const entries = Object.entries(docs).filter(([, v]) => v && typeof v === 'object');
  if (!a || typeof a !== 'object' || (!a.overall && !entries.length))
    return `<p class="muted">${L('ஆவணச் சரிபார்ப்பு நடக்கவில்லை (பழைய பதிவு) — நேரடியாகச் சரிபாருங்கள்', 'AI document check not run (old registration) — manual check')}</p>`;
  return `<p><b>${aiBadge(a.overall)}</b>${a.checkedAt ? ` <span class="muted">(${fmtDate(a.checkedAt)})</span>` : ''}</p>` +
    entries.map(([k, v]) => {
      const e = v.extracted && typeof v.extracted === 'object' ? v.extracted : {};
      const bits = [e.name && L('பெயர்: ', 'name: ') + e.name, e.vehicleNo && L('வாகன எண்: ', 'vehicle: ') + e.vehicleNo, e.docNo && L('எண்: ', 'no: ') + e.docNo, e.expiry && L('காலாவதி: ', 'expiry: ') + e.expiry].filter(Boolean).join(' · ');
      return `<p>${aiBadge(v.verdict)} <b>${docLabel(k)}</b>${bits ? '<br><span class="muted">' + esc(bits) + '</span>' : ''}</p>`;
    }).join('');
}

// final31 SOS: tap = immediate 112 option, NO password, NO confirm.
// Admin alert + location go in background; WhatsApp/SMS share to Admin
// phone from authenticated /api/sos-contact only (final59).
function sosAdminPhone() { return ''; } // never from public settings; authenticated /api/sos-contact only
// final59 M10 Indian mobile validation/normalization (Admin SOS/WhatsApp)
const validIndianMobile = v => { const d = String(v ?? '').replace(/[^\d]/g, '');
  const core = d.length === 12 && d.startsWith('91') ? d.slice(2) : d.length === 11 && d.startsWith('0') ? d.slice(1) : d;
  return /^[6-9]\d{9}$/.test(core) ? core : ''; };
function sosTap(b, by) {
  ensureAudio(); if (navigator.vibrate) navigator.vibrate([300, 100, 300]);
  let phone = sosAdminPhone();
  // final37/57: SOS phone is not public; fetch with login session, keep
  // it ONLY in this closure (never settings/DOM href), 112 shows instantly
  api('/api/sos-contact', { timeoutMs: 4000 }, by).then(r => { if (r) { const core = validIndianMobile(r.sosPhone) || validIndianMobile(r.whatsappPhone); if (core) phone = '91' + core; const sh = document.querySelector('#sosShare'); if (sh) { sh.innerHTML = shareHtml(); wireShare(sh); } } }).catch(() => {});
  let pos = (typeof myPos !== 'undefined' && myPos && myPos.lat) ? { lat: myPos.lat, lng: myPos.lng }
    : (b && b.pickupLat != null ? { lat: b.pickupLat, lng: b.pickupLng } : null);
  const shareText = () => {
    const loc = pos ? `https://maps.google.com/?q=${pos.lat},${pos.lng}` : (b ? b.pickup : '');
    return encodeURIComponent(`🆘 YT Cabs SOS! ${by === 'driver' ? 'Driver' : 'Customer'} emergency. Trip ${b ? b.code || ('YT' + b.id) : ''} ${b ? b.pickup + ' -> ' + b.drop : ''} Location: ${loc}`);
  };
  // final57: no phone in any href/DOM — URL is built only on tap.
  const shareHtml = () => phone ? `
    <p><button type="button" class="big green" data-sos-share="wa">💬 WhatsApp ${L('இருப்பிடம் அனுப்பு', 'share location')}</button></p>
    <p><button type="button" class="big" data-sos-share="sms">✉️ SMS ${L('இருப்பிடம் அனுப்பு', 'share location')}</button></p>
    <p><button type="button" class="big" data-sos-share="tel">📞 ${L('நிர்வாகியை அழை', 'Call Admin')}</button></p>` : '';
  const wireShare = root => { if (!root) return; root.querySelectorAll('[data-sos-share]').forEach(btn => btn.onclick = () => {
    if (!phone) return;
    const kind = btn.dataset.sosShare;
    if (kind === 'wa') window.open('https://wa.me/' + phone + '?text=' + shareText(), '_blank', 'noopener');
    else if (kind === 'sms') location.href = 'sms:+' + phone + '?&body=' + shareText();
    else location.href = 'tel:+' + phone;
  }); };
  const m = showModal(`<h3>🆘 ${L('அவசரம்!', 'Emergency!')}</h3>
    <p id="sosStatus">${L('நிர்வாகிக்கு அவசரச் செய்தி அனுப்புகிறது…', 'Sending SOS to Admin…')}</p>
    <p><a href="tel:112"><button class="danger big">📞 112 ${L('காவல்துறை / அவசரம்', 'Police / Emergency')}</button></a></p>
    <div id="sosShare">${shareHtml()}</div>`);
  wireShare(m);
  const done = ok => {
    const st = m.querySelector('#sosStatus');
    if (st) st.textContent = ok ? L('✅ அவசரச் செய்தி நிர்வாகிக்கு அனுப்பப்பட்டது', '✅ SOS sent to Admin')
      : L('⚠️ நிர்வாகிக்கு அனுப்ப முடியவில்லை — 112 அழையுங்கள்', '⚠️ Could not reach Admin — call 112');
    const sh = m.querySelector('#sosShare'); if (sh) { sh.innerHTML = shareHtml(); wireShare(sh); }
  };
  const send = () => api('/api/sos', { body: { bookingId: b.id, by, lat: pos ? pos.lat : 0, lng: pos ? pos.lng : 0 } }, by)
    .then(() => done(true)).catch(() => done(false));
  if (navigator.geolocation) {
    let sent = false;
    const go = p => { if (sent) return; sent = true; if (p) pos = p; send(); };
    setTimeout(() => go(null), 4000); // never wait long for GPS in emergency
    navigator.geolocation.getCurrentPosition(
      p => { myPos = { lat: p.coords.latitude, lng: p.coords.longitude }; go(myPos); },
      () => go(null), { enableHighAccuracy: true, timeout: 4000, maximumAge: 30000 });
  } else send();
}
function showModal(html) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="card">${html}<button class="big" data-modal-ok onclick="this.closest('.modal').remove()">${L('சரி', 'OK')}</button></div>`;
  document.body.appendChild(m);
  return m;
}


// Customer online payment at trip end — button only when server says
// available (Razorpay + Route approved + driver bank linked). Else cash.
const payOnlineInFlight = new Set(); // booking ids with checkout open/starting
const payOnlineIdemKeys = {}; // booking id -> idempotency key for this attempt
const paidBookingIds = new Set(); // global paid set: every surface agrees
const payConfirmingIds = new Set(); // verify failed after payment: confirming, never pay again
const payConfirmingAt = {}; // booking id -> marked-at ms (stale expiry)
const PAY_CONFIRMING_STALE_MS = 72 * 3600 * 1000; // server/webhook resolves long before this
const PAY_TERMINAL = ['failed', 'cancelled', 'canceled', 'refunded', 'expired', 'stale', 'void', 'voided', 'abandoned', 'timeout', 'rejected'];
// Confirming ids + idempotency keys persist across reloads until the
// server resolves them (paid / terminal / stale). A reload can never
// turn a confirming payment back into a fresh Pay button.
function payPersistSave() { try {
  const map = {}; payConfirmingIds.forEach(id => { map[id] = payConfirmingAt[id] || Date.now(); });
  store.set('yt_pay_confirming', JSON.stringify(map));
  store.set('yt_pay_idem', JSON.stringify(payOnlineIdemKeys));
} catch {} }
function payPersistLoad() { try {
  const raw = JSON.parse(store.get('yt_pay_confirming') || '[]') || [];
  const entries = Array.isArray(raw) ? raw.map(id => [String(id), Date.now()]) // legacy list: age from upgrade
    : Object.entries(raw).map(([id, at]) => [String(id), Number(at) || Date.now()]);
  for (const [id, at] of entries) {
    if (Date.now() - at > PAY_CONFIRMING_STALE_MS) continue; // stale: drop
    payConfirmingIds.add(id); payConfirmingAt[id] = at;
  }
  Object.assign(payOnlineIdemKeys, JSON.parse(store.get('yt_pay_idem') || '{}') || {});
  // Idempotency keys for stale-dropped confirming ids go too; keys for
  // live confirming ids are always kept.
  for (const id of Object.keys(payOnlineIdemKeys))
    if (!payConfirmingIds.has(id) && entries.some(([eid]) => eid === id)) delete payOnlineIdemKeys[id];
} catch {} }
payPersistLoad();
function payConfirmingMark(id) { payConfirmingIds.add(String(id)); payConfirmingAt[String(id)] = Date.now(); payPersistSave(); }
function payConfirmingClear(id) { payConfirmingIds.delete(String(id)); delete payConfirmingAt[String(id)]; delete payOnlineIdemKeys[String(id)]; payPersistSave(); }
// Reconcile against server truth: paid, terminal (failed/cancelled/
// refunded/expired/stale/…) or a stale confirming mark resolves;
// anything else keeps the confirming block.
function payConfirmingReconcile(b) {
  if (!b || b.id == null) return;
  const st = String(b.onlinePayment?.status || '').toLowerCase();
  if (st === 'paid' || b.onlinePayment?.paid === true) { paidBookingIds.add(String(b.id)); payConfirmingClear(b.id); }
  else if (PAY_TERMINAL.includes(st) || ['cancelled', 'deleted'].includes(String(b.status || '').toLowerCase())) payConfirmingClear(b.id);
  else if (payConfirmingIds.has(String(b.id)) && Date.now() - (payConfirmingAt[String(b.id)] || 0) > PAY_CONFIRMING_STALE_MS) payConfirmingClear(b.id); // stale
}
// A verify response that says paid/credited === false (or a non-paid
// status) is NOT a success: caller treats it as confirming, never paid.
const verifyPaidOk = v => !!v && v.paid !== false && v.credited !== false
  && !['pending', 'confirming', 'created', 'initiated', 'unpaid', ...PAY_TERMINAL]
    .includes(String(v.status || '').toLowerCase());
const isTripPaid = b => !!b && (b.onlinePayment?.status === 'paid' || paidBookingIds.has(String(b.id)));
const billTotalOk = b => Number.isFinite(Number(b?.bill?.total)) && Number(b.bill.total) > 0;
function refreshAfterPayment(b) { // final59 trips/detail/thanks/track all refresh
  try { if (trackBooking && String(trackBooking.id) === String(b.id)) { trackBooking.onlinePayment = b.onlinePayment; drawTrack(); } } catch {}
  try { const cp = document.querySelector('#ctdPay'); if (cp) { const m = cp.closest('.modal'); if (m) m.remove(); custTripDetail(b); } } catch {}
  try { if (view === 'book') loadMyTrips(); } catch {}
}
async function payTripOnline(b, msgEl, btnEl, onPaid) {
  if (!b || isTripPaid(b) || !billTotalOk(b)) return;
  if (payConfirmingIds.has(String(b.id))) { if (msgEl) msgEl.textContent = L('⏳ கட்டணம் உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள்.', '⏳ Payment is confirming — do not pay again.'); return; }
  const bid = String(b.id);
  if (payOnlineInFlight.has(bid)) return; // double-tap: one checkout only
  payOnlineInFlight.add(bid);
  if (!payOnlineIdemKeys[bid]) {
    payOnlineIdemKeys[bid] = 'yt-pay-' + bid + '-' +
      (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2, 12));
  }
  const idempotencyKey = payOnlineIdemKeys[bid]; payPersistSave(); // key survives reload
  window.__ytBusyPaymentBooking = true; // final59 bug-ai must not reload mid-payment
  const payBtns = () => [...document.querySelectorAll('#payOnlineBtn,#payOnlineBtnTrack,#ctdPay,.myPay[data-id="' + bid + '"]')];
  const setBtns = dis => { payBtns().forEach(x => { x.disabled = dis; }); if (btnEl) btnEl.disabled = dis; };
  let settled = false;
  const release = paid => {
    if (settled) return; settled = true;
    payOnlineInFlight.delete(bid);
    if (paid) { delete payOnlineIdemKeys[bid]; payPersistSave(); } // next trip/attempt gets a fresh key
    window.__ytBusyPaymentBooking = false;
    if (!paid) setBtns(false); // dismissed/failed: customer may retry (same key)
  };
  setBtns(true);
  try {
    const o = await api('/api/customer/razorpay-order', { body: { bookingId: b.id, code: b.code, idempotencyKey } }, 'customer');
    if (!window.Razorpay) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://checkout.razorpay.com/v1/checkout.js'; sc.crossOrigin = 'anonymous'; sc.referrerPolicy = 'strict-origin-when-cross-origin'; sc.onload = res; sc.onerror = rej; /* Razorpay serves a rolling checkout.js: SRI would break payments, CSP pins the origin */ document.head.appendChild(sc); });
    const rz = new window.Razorpay({
      key: o.keyId, amount: o.amountPaise || o.amount, currency: o.currency || 'INR', name: 'YT Cabs', description: o.description, order_id: o.orderId,
      prefill: { name: b.name || '', contact: b.phone || '' }, theme: { color: '#111111' },
      method: { upi: true, card: true, netbanking: true, wallet: true },
      config: { display: { blocks: { banks: { name: 'Pay using UPI / Card / Netbanking / Wallet', instruments: [{ method: 'upi' }, { method: 'card' }, { method: 'netbanking' }, { method: 'wallet' }] } }, sequence: ['block.banks'], preferences: { show_default_blocks: false } } },
      handler: async resp => {
        try {
          const v = await api('/api/customer/razorpay-verify', { body: { ...resp, bookingId: b.id, idempotencyKey } }, 'customer');
          if (!verifyPaidOk(v)) throw new Error('confirming'); // paid:false -> confirming, not paid
          paidBookingIds.add(String(b.id)); payConfirmingClear(b.id);
          b.onlinePayment = { status: 'paid', method: 'online', amount: b.bill?.total, onlinePayAvailable: false };
          if (msgEl) msgEl.textContent = L('✅ கட்டணம் செலுத்தியாச்சு. நன்றி!', '✅ Paid online. Thank you!');
          release(true); refreshAfterPayment(b);
          if (onPaid) try { onPaid(); } catch {}
        } catch (e) { // verify-failure = confirming state, persisted, same key kept, buttons stay disabled
          payConfirmingMark(b.id); window.__ytBusyPaymentBooking = false;
          if (msgEl) msgEl.textContent = L('⏳ கட்டணம் முடிந்தது; உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள்.', '⏳ Payment done; confirming — do not pay again.');
          payOnlineInFlight.delete(String(b.id)); settled = true; setBtns(true);
          setTimeout(() => { try { loadMyTrips(); } catch {} }, 4000);
        }
      },
      modal: { ondismiss: () => release(false) },
    });
    rz.on('payment.failed', () => { if (msgEl) msgEl.textContent = L('கட்டணம் தோல்வி — மீண்டும் முயலுங்கள் அல்லது பணமாகச் செலுத்துங்கள்.', 'Payment failed — retry or pay cash.'); release(false); });
    rz.open();
  } catch (e) { release(false); if (msgEl) msgEl.textContent = e.message; else alert(e.message); }
}
const onli
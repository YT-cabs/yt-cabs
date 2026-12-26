 String(x.id) === String(btn.dataset.id)); if (!b) return;
      custMenuOpen = false; custMenuSection = ''; const d = $('#custDrawer'); if (d) d.classList.remove('open');
      const pk = $('#pickup'), dr = $('#drop'); if (pk) pk.value = b.pickup; if (dr) dr.value = b.drop;
      pickupPos = b.pickupLat != null ? { lat: b.pickupLat, lng: b.pickupLng } : null;
      dropPos = b.dropLat != null ? { lat: b.dropLat, lng: b.dropLng } : null;
      window.scrollTo(0, 0); updateFare(); });
    // Active booking live tracking lives directly on this Book page. If there
    // is no active trip, keep the last selected/completed trip visible so its
    // rating and bill remain reachable after it finishes.
    // Only an ACTIVE trip shows on the booking home. Completed/cancelled
    // trips live inside My Trips only — never as "your cab" on the main page.
    const selected = r.bookings.find(b => ACTIVE.includes(b.status));
    if (!selected) { const recentDone = r.bookings.find(b => b.status === 'completed' && b.bill); if (recentDone) maybeShowTripThanks(recentDone); }
    if (selected) await showTrackedBooking(selected.phone, selected.code);
    else { hideActiveBooking(); store.del('yt_track'); removeMarker('cab'); }
  } catch (e) {
    if (e.status === 401) { clearToken('customer'); if (view === 'book') renderBook(); }
    else box.innerHTML = '<p class="muted">' + esc(e.message) + '</p>';
  }
}
async function updateFare() {
  const p = $('#pickup')?.value, d = $('#drop')?.value;
  if (!p || !d) return;
  if (!pickupPos) pickupPos = await geocode(p);
  if (!dropPos) dropPos = await geocode(d);
  if (!pickupPos || !dropPos) return;
  setMarker('pickup', pickupPos, t('pickup')); setMarker('drop', dropPos, t('drop'));
  ensurePickupDropRoute(); refreshMapSize(true); // line + both markers visible at once
  estKm = await routeKm(pickupPos, dropPos);
  drawRouteLine(); refreshMapSize(true); // refit with the real road shape
  await refreshEstimate();
}
let catEstimates = null;
function renderCatCards() {
  const box = $('#catSeg'); if (!box) return;
  const cats = catEstimates || (settings.categories || [{ id: 'mini', name: 'Mini', enabled: false }, { id: 'sedan', name: 'Sedan', enabled: true }, { id: 'suv', name: 'SUV', enabled: false }]);
  box.innerHTML = cats.map(c => {
    const seats = c.seats || (c.id === 'suv' ? 6 : 4);
    const fare = c.enabled && c.fare != null ? '₹' + c.fare : L('விலை இல்லை','Price not available');
    const inner = `<span class="cat-main"><b>${carTypeLabel(c.name)}</b><span class="muted">${seats} ${L('seater','seater')}</span></span><b class="cat-fare">${fare}</b>`;
    return c.enabled
      ? `<button type="button" class="cat-card catBtn ${vehicleCategory === c.id ? 'on' : ''}" data-cat="${c.id}" aria-pressed="${vehicleCategory === c.id}">${inner}</button>`
      : `<button type="button" class="cat-card disabled" disabled aria-disabled="true">${inner}</button>`;
  }).join('');
  box.querySelectorAll('.catBtn').forEach(btn => btn.onclick = () => { vehicleCategory = btn.dataset.cat; renderCatCards(); bookingDraftSave(); refreshEstimate(); });
}
async function refreshEstimate() {
  if (!estKm) return;
  if (!navigator.onLine) { const box = $('#fareBox');
    if (box) box.innerHTML = (tripType === 'round' && estKm <= 5)
      ? `${t('roundTrip')} · ${estKm.toFixed(1)} km · ₹${settings.first5Fare || 100}`
      : L('📴 கட்டணம் தெரிய இணையம் வேணும்', '📴 Internet needed to see the fare');
    return; }
  const est = await api('/api/estimate?km=' + estKm.toFixed(2) + '&tripType=' + tripType + '&vehicleCategory=' + vehicleCategory + (pickupPos ? '&pickupLat=' + pickupPos.lat + '&pickupLng=' + pickupPos.lng : ''));
  lastEstimate = est;
  if (est.categories) { catEstimates = est.categories; renderCatCards(); }
  if (est.emptyFreeKm != null) settings.emptyFreeKm = est.emptyFreeKm;
  if (est.offerPct != null) { settings.offerPct = est.offerPct; settings.offerDate = est.offerDate || ''; }
  const dropBtn = $('#dropBtn');
  if (dropBtn) { const okDrop = estKm > (settings.dropMinKm || 50); dropBtn.disabled = !okDrop; dropBtn.style.opacity = okDrop ? '' : '0.45'; }
  if (tripType === 'drop' && est.dropEligible === false) {
    tripType = 'round';
    document.querySelectorAll('.tripTypeBtn').forEach(x => x.classList.toggle('ghost', x.dataset.trip !== tripType));
    showModal(`<h3>${t('dropTaxi')}</h3><p>${esc(est.message || L('ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். சென்று திரும்பும் பயணத்தைத் தேர்ந்தெடுங்கள்.', 'Drop Taxi is only for trips over 50 km. Choose Round Trip.'))}</p>`);
    return refreshEstimate();
  }
  const box = $('#fareBox');
  if (box) box.innerHTML = `${tripType === 'drop' ? t('dropTaxi') : t('roundTrip')} · ${estKm.toFixed(1)} km · ${est.discount > 0 ? `<s>₹${est.grossFare}</s> <b>₹${est.netFare}</b> <span class="offer-line">🎉 ${est.offerPct}% −₹${est.discount}</span>` : `₹${est.fare}`} <button type="button" class="info" id="fareInfo" aria-label="${L('கட்டண விவரம்', 'Fare details')}">i</button>`;
  const fi = $('#fareInfo'); if (fi) fi.onclick = fareInfo;
}

// ---------- live cab on the Book page (no separate Track tab) ----------
function hideActiveBooking() {
  trackBooking = null;
  const box = $('#activeBooking');
  if (box) box.hidden = true;
}
// final24: Admin-deleted trip must vanish everywhere at once and never
// resurrect from cache/poll/localStorage.
function purgeDeletedBooking(id) {
  if (adminState) { adminState.bookings = (adminState.bookings || []).filter(b => String(b.id) !== String(id)); adminState.sos = (adminState.sos || []).filter(b => String(b.id) !== String(id)); }
  if (driverState) { driverState.done = (driverState.done || []).filter(b => String(b.id) !== String(id)); driverState.cancelled = (driverState.cancelled || []).filter(b => String(b.id) !== String(id)); driverState.bookings = (driverState.bookings || []).filter(b => String(b.id) !== String(id)); if (String(driverState.active?.id) === String(id)) driverState.active = null; if (String(driverState.offer?.id) === String(id)) driverState.offer = null; }
  if (trackBooking && String(trackBooking.id) === String(id)) { hideActiveBooking(); store.del('yt_track'); removeMarker('cab'); }
  if (String(adminBookingDetailId) === String(id)) adminBookingDetailId = '';
}
async function showTrackedBooking(phone, code, scroll = false) {
  const box = $('#activeBooking'), out = $('#trackOut');
  if (!box || !out || !phone || !code) return;
  box.hidden = false;
  if (!trackBooking || trackBooking.code !== code) out.innerHTML = `<p class="muted">${L('வாகன விவரம் வருகிறது…', 'Loading cab details…')}</p>`;
  try {
    const r = await api('/api/lookup', { body: { phone, code } }, 'customer');
    trackBooking = r.booking;
    if (!['waiting', 'offered', 'accepted', 'reached', 'odo_saved', 'started'].includes(trackBooking.status)) {
      const done = trackBooking; hideActiveBooking(); store.del('yt_track'); removeMarker('cab');
      maybeShowTripThanks(done); return;
    }
    localStorage.setItem('yt_track', JSON.stringify({ phone: trackBooking.phone, code: trackBooking.code }));
    drawTrack();
    if (scroll) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) {
    if (e.status === 404) { hideActiveBooking(); store.del('yt_track'); removeMarker('cab'); loadMyTrips(); } // final24 deleted
    else if (e.status === 401) { clearToken('customer'); if (view === 'book') renderBook(); }
    else out.innerHTML = '<p class="muted">' + esc(e.message) + '</p>';
  }
}
const statusLabel = s => ({
  waiting: L('ஓட்டுநரைத் தேடுகிறோம்', 'Finding a driver'),
  offered: L('ஓட்டுநருக்கு அனுப்பப்பட்டது', 'Offered to a driver'),
  accepted: L('ஓட்டுநர் வருகிறார்', 'Driver is coming'),
  reached: L('✅ ஓட்டுநர் வந்துவிட்டார்', '✅ Driver reached'),
  odo_saved: L('✅ ஓட்டுநர் வந்துவிட்டார் — பயணம் இன்னும் தொடங்கவில்லை', '✅ Driver reached — trip not started yet'),
  started: L('பயணம் நடக்கிறது', 'Trip started'),
  completed: L('பயணம் முடிந்தது', 'Trip completed'),
  cancelled: L('❌ ரத்து செய்யப்பட்டது', '❌ Cancelled')
}[s] || s);
const driverFreshOnMap = d => !!(d && d.online && d.lat != null && d.lng != null && d.locAt && (Date.now() - d.locAt) <= 30000); // final23: stale >30s off map
function drawTrack() {
  const b = trackBooking, out = $('#trackOut'), box = $('#activeBooking');
  if (!b || !out) return;
  if (box) box.hidden = false;
  const d = b.driver;
  let etaMin = b.etaMin;
  if (d && d.lat != null && b.pickupLat != null && ['offered', 'accepted', 'reached', 'odo_saved'].includes(b.status)) {
    const rad = x => x * Math.PI / 180;
    const h = Math.sin(rad(b.pickupLat - d.lat) / 2) ** 2 + Math.cos(rad(d.lat)) * Math.cos(rad(b.pickupLat)) * Math.sin(rad(b.pickupLng - d.lng) / 2) ** 2;
    etaMin = Math.max(1, Math.round((2 * 6371 * Math.asin(Math.sqrt(h))) / 30 * 60)); // ~30 km/h city average
  }
  out.innerHTML = `<p><span class="pill">${esc(statusLabel(b.status))}</span> <span class="pill">${tripLabel(b)}</span></p>
  <p>🟢 <b>${L('ஏறும் இடம் (Pickup)', 'Pickup point')}:</b> ${esc(b.pickup)}<br>🔴 <b>${L('இறங்கும் இடம் (Drop)', 'Drop / end point')}:</b> ${esc(b.drop)}</p>
  <p class="muted" id="cabLiveNote"></p>${etaMin && ['offered', 'accepted', 'reached', 'odo_saved'].includes(b.status) ? `<p>⏱ ${L('வரும் நேரம் சுமார்', 'ETA ~')}${etaMin} ${L('நிமிடம்', 'min')}</p>` : ''}
  ${['waiting', 'offered'].includes(b.status) ? `<p>${t('waiting')}</p>` : ''}
  ${d && ['accepted', 'reached', 'odo_saved', 'started'].includes(b.status) ? `<div class="driver-row">${d.photo ? `<img class="avatar" src="${d.photo}">` : `<span class="avatar avatar-initial">${esc((d.name || 'Y').trim().charAt(0).toUpperCase())}</span>`}${d.vehiclePhoto ? `<img class="avatar" src="${d.vehiclePhoto}" title="${L('வாகனப் படம்', 'Vehicle photo')}">` : ''}<div class="grow">
    <b style="font-size:17px">${esc(d.name)}</b> ${d.rating ? '⭐' + d.rating : ''}<br><span class="muted">${esc(d.carModel)} · </span><b>${esc(d.vehicleNo)}</b></div>
    <a href="tel:${esc(d.phone)}"><button class="green">📞 ${L('அழை', 'Call')}</button></a></div>` : ''}
  ${b.startPin ? `<div class="card pin-card"><p><b>${L('பயணத் தொடக்கக் குறியீடு', 'Trip start code')}</b></p><p class="pin-code">${esc(b.startPin)}</p><p class="muted">${L('ஓட்டுநர் வந்ததும் இந்த 4 இலக்கக் குறியீட்டை அவரிடம் சொல்லுங்கள். இது இல்லாமல் பயணம் தொடங்காது.', 'Tell this 4-digit code to the driver when he arrives. The trip cannot start without it.')}</p></div>` : ''}
  ${gpsTripHtml(b)}
  ${!b.bill && emptyLine(b) ? `<p>${emptyLine(b)}</p>` : ''}
  ${b.bill ? `<p class="bill-total">₹${b.bill.total}</p><p>${b.bill.km} km · ${L('கட்டணம்', 'fare')} ₹${b.bill.distanceFare} · ${L('காத்திருப்பு', 'waiting')} ₹${b.bill.waitingCharge} · ${L('கூடுதல் தூரம்', 'empty')} ₹${b.bill.emptyCharge || 0} · ${L('சுங்கம்', 'toll')} ₹${b.bill.toll} · ${L('நிறுத்தம்', 'parking')} ₹${b.bill.parking}</p>${discountLine(b) ? `<p class="offer-line">${discountLine(b)}</p>` : ''}<p class="muted">${emptyLine(b)}</p>
    ${onlinePayHtml(b).replace('id="payOnlineBtn"', 'id="payOnlineBtnTrack"').replace('id="payOnlineMsg"', 'id="payOnlineMsgTrack"')}
    <button id="billBtn">${t('bill')}</button>
    <div class="stars" id="stars">${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" class="${b.rating >= n ? 'on' : ''}">★</button>`).join('')}</div>` : ''}
  ${b.status === 'cancelled' ? `<p><b>${b.cancelReason === 'noDriver' ? L('🚕 இந்த இடத்தில் வாகனம் இல்லை — முன்பதிவு ரத்தானது. மீண்டும் முயலுங்கள்.', '🚕 Cab not available at this location — booking cancelled. Please try again.') : L('இந்த முன்பதிவு ரத்து செய்யப்பட்டது. வாகனம் வராது.', 'This booking is cancelled. The cab will not come.')}</b></p>` : ''}
  ${cancellable(b) ? `<button class="danger big" id="cancelBtn">❌ ${L('முன்பதிவை ரத்து செய்', 'Cancel booking')}</button>` : ''}
  ${['accepted', 'reached', 'odo_saved', 'started'].includes(b.status) ? `<button class="sos" id="sosBtn">🆘 ${L('அவசரம்', 'SOS')}</button>` : ''}`;
  if (b.pickupLat != null) setMarker('pickup', { lat: b.pickupLat, lng: b.pickupLng }, '🟢 ' + L('ஏறும் இடம் (Pickup)', 'Pickup point') + ': ' + b.pickup);
  if (b.dropLat != null) setMarker('drop', { lat: b.dropLat, lng: b.dropLng }, '🔴 ' + L('இறங்கும் இடம் (Drop)', 'Drop / end point') + ': ' + b.drop);
  if (driverFreshOnMap(d) && ['offered', 'accepted', 'reached', 'odo_saved', 'started'].includes(b.status)) {
    setMarker('cab', { lat: d.lat, lng: d.lng }, '🚕 ' + L('வாகனம்', 'Cab') + ' · ' + carTypeLabel(d.carType || 'Sedan') + (d.vehicleNo ? ' · ' + d.vehicleNo : ''), { car: d.carType || 'Sedan' });
    const note = $('#cabLiveNote'); if (note) note.textContent = '🚕 ' + L('வாகன இருப்பிடம் மேலே வரைபடத்தில் நேரடியாகத் தெரிகிறது', 'Cab location is live on the map above') + (d.locAt ? ' · ' + fmtTime(d.locAt) : '');
  } else if (['accepted', 'reached', 'odo_saved', 'started'].includes(b.status)) {
    removeMarker('cab');
    const note = $('#cabLiveNote'); if (note) note.textContent = L('வாகன இருப்பிடம் இப்போது வரவில்லை — ஓட்டுநர் இயங்கி இருப்பிடம் வந்ததும் வரைபடத்தில் தெரியும்', 'Cab location not received now — it will show on the map when the driver is online with fresh location');
  } else removeMarker('cab');
  refreshMapSize(true); // fit pickup+drop+cab in view on every 5s refresh
  const bb = $('#billBtn'); if (bb) bb.onclick = () => downloadBill(b);
  const ptb = $('#payOnlineBtnTrack'); if (ptb) ptb.onclick = () => payTripOnline(b, $('#payOnlineMsgTrack'));
  const cb = $('#cancelBtn'); if (cb) cb.onclick = () => cancelBooking(b);
  document.querySelectorAll('#stars button').forEach(s => s.onclick = async () => {
    await api('/api/rate', { body: { bookingId: b.id, code: b.code, stars: +s.dataset.n } }, 'customer');
    b.rating = +s.dataset.n; drawTrack(); alert(L('⭐ நன்றி!', '⭐ Thanks!'));
  });
  const sos = $('#sosBtn'); if (sos) sos.onclick = () => sosTap(b, 'customer'); // final31 immediate, no password
}
// Professional invoice (final14): A4-ratio PNG, yellow/black/white.
// Customer copy never shows commission/driver net; driver/Admin copy has a
// clearly separated commission section. Owner personal name never shown.
// final14 live GPS odometer + waiting timer (server accuracy engine)
function gpsTripHtml(b) {
  if (!b || b.status !== 'started') return '';
  const still = Math.floor((b.gpsStillSec || 0) / 60);
  return `<p class="gps-trip">🛰 ${L('GPS தூரமானி', 'GPS odometer')}: <b>${Number(b.gpsKm || 0).toFixed(1)} km</b> · ⏱ ${L('பயண நேரம்', 'Trip time')} <b data-trip-start="${b.startedAt || ''}">--:--</b> · ${L('காத்திருப்பு', 'Waiting')} <b>${b.gpsWaitMin || 0} ${L('நிமிடம்', 'min')}</b>${still >= 1 ? ` · ${L('இப்போது நிற்கிறது', 'stopped now')} ${still} ${L('நிமிடம்', 'min')}` : ''}</p>`;
}
setInterval(() => {
  document.querySelectorAll('[data-trip-start]').forEach(el => {
    const t0 = +el.dataset.tripStart; if (!t0) return;
    const sec = Math.max(0, Math.floor((Date.now() - t0) / 1000));
    el.textContent = String(Math.floor(sec / 3600)).padStart(2, '0') + ':' + String(Math.floor(sec % 3600 / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
  });
}, 1000);
function amountInWordsTa(n) {
  n = Math.round(Number(n) || 0);
  if (!n) return 'பூஜ்ஜியம் ரூபாய் மட்டும்';
  const ones = ['', 'ஒன்று', 'இரண்டு', 'மூன்று', 'நான்கு', 'ஐந்து', 'ஆறு', 'ஏழு', 'எட்டு', 'ஒன்பது', 'பத்து', 'பதினொன்று', 'பன்னிரண்டு', 'பதின்மூன்று', 'பதினான்கு', 'பதினைந்து', 'பதினாறு', 'பதினேழு', 'பதினெட்டு', 'பத்தொன்பது'];
  const tens = ['', '', 'இருபது', 'முப்பது', 'நாற்பது', 'ஐம்பது', 'அறுபது', 'எழுபது', 'எண்பது', 'தொண்ணூறு'];
  const two = x => x < 20 ? ones[x] : tens[Math.floor(x / 10)] + (x % 10 ? ' ' + ones[x % 10] : '');
  const hundreds = ['', 'நூறு', 'இருநூறு', 'முந்நூறு', 'நானூறு', 'ஐந்நூறு', 'அறுநூறு', 'எழுநூறு', 'எண்ணூறு', 'தொள்ளாயிரம்'];
  const three = x => (x >= 100 ? hundreds[Math.floor(x / 100)] + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : '');
  let out = '';
  const crore = Math.floor(n / 10000000), lakh = Math.floor(n / 100000) % 100, thou = Math.floor(n / 1000) % 100, rest = n % 1000;
  if (crore) out += two(crore) + ' கோடி ';
  if (lakh) out += two(lakh) + ' லட்சம் ';
  if (thou) out += two(thou) + ' ஆயிரம் ';
  if (rest) out += three(rest);
  return out.trim() + ' ரூபாய் மட்டும்';
}
function amountInWords(n) {
  if (lang === 'ta') return amountInWordsTa(n);
  n = Math.round(Number(n) || 0);
  if (!n) return 'Zero rupees only';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = x => x < 20 ? ones[x] : tens[Math.floor(x / 10)] + (x % 10 ? ' ' + ones[x % 10] : '');
  const three = x => (x >= 100 ? ones[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : '');
  let out = '';
  const crore = Math.floor(n / 10000000), lakh = Math.floor(n / 100000) % 100, thou = Math.floor(n / 1000) % 100, rest = n % 1000;
  if (crore) out += two(crore) + ' Crore ';
  if (lakh) out += two(lakh) + ' Lakh ';
  if (thou) out += two(thou) + ' Thousand ';
  if (rest) out += three(rest);
  return out.trim() + ' rupees only';
}
async function downloadBill(b) {
  if (!b || !b.bill) return;
  let bill = b.bill; const d = b.driver || {};
  // final22 Bill Check AI (own server): verify + auto-correct before the
  // bill is generated. Any failure here never blocks the download.
  try {
    const role = view === 'admin' ? 'admin' : view === 'driver' ? 'driver' : 'customer';
    const r = await api('/api/bill', { body: { bookingId: b.id, template: { lang, logo: true, car: 'small', footer: L('YT Cabs தேர்ந்தெடுத்ததற்கு நன்றி', 'Thank you for choosing YT Cabs') } } }, role);
    if (r && r.bill) bill = { ...bill, ...r.bill };
    if (r && r.billCheck && !r.billCheck.ok && view === 'admin') console.warn('Bill Check AI', r.billCheck);
  } catch (e) {
    if (e.status === 404) { // final24: deleted trip — bill is gone, never render from cache
      purgeDeletedBooking(b.id);
      alert(L('இந்தப் பயணம் நீக்கப்பட்டது — பில் இல்லை.', 'This trip was deleted — no bill.'));
      if (view === 'admin') drawAdmin(); else if (view === 'driver') refreshDriver(); else loadMyTrips();
      return;
    }
    // other failures (offline etc.) never block the download
  }
  const W = 1240, M = 80, CW = W - M * 2;
  // fare rows first so page height grows instead of overlapping footer
  const rows = [[L('பயணக் கட்டணம்', 'Trip fare') + ` (${bill.km} km)`, bill.distanceFare]];
  if (bill.waitingCharge || bill.waitingMin) rows.push([L('காத்திருப்புக் கட்டணம்', 'Waiting charge') + (bill.waitingMin ? ` (${bill.waitingMin} ${L('நிமிடம்', 'min')})` : ''), bill.waitingCharge]);
  if (bill.emptyCharge) rows.push([L('ஏறும் இடத்திற்கு வந்த தூரம்', 'Pickup empty travel') + ` (${Number(bill.emptyKm || 0).toFixed(1)} km)`, bill.emptyCharge]);
  if (bill.toll) rows.push([L('சுங்கம்', 'Toll'), bill.toll]);
  if (bill.parking) rows.push([L('வாகன நிறுத்தம்', 'Parking'), bill.parking]);
  if (bill.discount > 0) rows.push([L('இன்றைய சலுகை', 'Daily offer') + ` ${bill.offerPct}%`, -bill.discount]);
  const wrapExtra = [b.pickup, b.drop, b.name].reduce((n, t) => n + Math.max(0, Math.ceil(String(t || '').length / 42) - 1) * 46, 0);
  const H = 1830 + rows.length * 60 + wrapExtra + (view !== 'book' ? 170 : 0);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const YEL = '#f5c518', BLK = '#111111', GRY = '#555555', LGY = '#f4f1e4', LINE = '#dddddd';
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
  const font = (w, s2) => { x.font = `${w} ${s2}px system-ui, -apple-system, "Segoe UI", sans-serif`; };
  const wrap = (text, maxW) => {
    const words = noEmoji(text).split(/\s+/).filter(Boolean); const lines = []; let cur = '';

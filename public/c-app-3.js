se);
  $('#custBackdrop').onclick = () => setCustMenu(false);
  $('#allowLoc').onclick = () => getLocation(async pos => {
    pickupPos = pos; setMarker('pickup', pos, t('pickup')); if (dropPos) refreshMapSize(true); else if (map) map.setView([pos.lat, pos.lng], 15);
    try { const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&accept-language=${lang}&lat=${pos.lat}&lon=${pos.lng}`); const j = await r.json(); if (j.display_name) $('#pickup').value = j.display_name.split(',').slice(0, 3).join(','); } catch {}
    updateFare();
  });
  document.querySelectorAll('.tripTypeBtn').forEach(btn => btn.onclick = () => {
    if (btn.dataset.trip === 'drop' && estKm && estKm <= (settings.dropMinKm || 50)) { showModal(`<h3>${t('dropTaxi')}</h3><p>${L(`ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். இந்தப் பயணம் ${estKm.toFixed(1)} km — சென்று திரும்பும் பயணத்தைத் தேர்ந்தெடுங்கள்.`, `Drop Taxi is only for trips over 50 km. This trip is ${estKm.toFixed(1)} km — choose Round Trip.`)}</p>`); return; }
    tripType = btn.dataset.trip; document.querySelectorAll('.tripTypeBtn').forEach(x => x.classList.toggle('ghost', x.dataset.trip !== tripType)); refreshEstimate(); });
  wirePlaceAutocomplete('pickup'); wirePlaceAutocomplete('drop');
  const upd = () => updateFare();
  $('#pickup').onchange = upd; $('#drop').onchange = upd;
  $('#bookBtn').onclick = async () => {
    await updateFare(); // ensure typed pickup/drop coords + distance are fresh
    if (tripType === 'drop' && !(estKm > (settings.dropMinKm || 50))) { showModal(`<h3>${t('dropTaxi')}</h3><p>${L('ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். 50 km-க்குள் சென்று திரும்பும் பயணத்தைத் தேர்ந்தெடுங்கள்.', 'Drop Taxi is only for trips over 50 km. Within 50 km, choose Round Trip.')}</p>`); return; }
    try {
      const r = await api('/api/book', { body: { pickup: $('#pickup').value, drop: $('#drop').value, name: $('#name').value, phone: $('#phone').value, when: $('#when').value, tripType, pickupLat: pickupPos?.lat, pickupLng: pickupPos?.lng, dropLat: dropPos?.lat, dropLng: dropPos?.lng, estKm } }, 'customer');
      store.del('yt_booking_draft'); // booked for real now — draft gone
      localStorage.setItem('yt_track', JSON.stringify({ phone: $('#phone').value, code: r.booking.code }));
      $('#bookMsg').innerHTML = `✅ ${L('முன்பதிவு முடிந்தது! குறியீடு', 'Booked! Code')}: <b>${r.booking.code}</b> — ${L('மேலே உங்கள் வாகனம் நேரடியாகத் தெரியும்.', 'Your cab is shown live above.')}`;
      await showTrackedBooking($('#phone').value, r.booking.code, true);
      loadMyTrips();
    } catch (e) {
      if (e.status === 0) { bookingDraftSave(); // offline: keep draft, say plainly it is NOT booked
        $('#bookMsg').innerHTML = L('📴 இணையம் இல்லை — விவரம் இந்தக் கைபேசியில் சேமிக்கப்பட்டது. இது முன்பதிவு அல்ல. இணையம் வந்ததும் மீண்டும் முன்பதிவு அழுத்துங்கள்.',
          '📴 No internet — details saved on this phone. This is NOT a booking. Tap Book again when online.'); }
      else if (e.status === 401) { clearToken('customer'); renderBook(); }
      else if (e.code === 'driver_not_available') {
        $('#bookMsg').innerHTML = `🚕 ${esc(e.message)}`;
        showModal(`<h3>🚕 ${L('இந்த இடத்தில் வாகனம் இல்லை', 'Cab not available at this location')}</h3>`);
      }
      else alert(e.message);
    }
  };
  $('#logout').onclick = () => { clearToken('customer'); api('/api/logout', { body: { role: 'customer' } }).catch(() => {}); store.del('yt_track'); trackBooking = null; renderBook(); };
}

const cancellable = b => b && ['waiting', 'offered', 'accepted', 'reached', 'odo_saved'].includes(b.status);
async function cancelBooking(b) {
  if (!cancellable(b)) return;
  const msg = L(`இந்த முன்பதிவை ரத்து செய்யவா?\n${b.pickup} → ${b.drop}\nரத்து செய்தால் வாகனம் வராது.`,
    `Cancel this booking?\n${b.pickup} → ${b.drop}\nThe cab will not come.`);
  if (!confirm(msg)) return;
  try {
    const r = await api('/api/cancel-booking', { body: { bookingId: b.id, code: b.code } }, 'customer');
    trackBooking = r.booking;
    alert(L('❌ முன்பதிவு ரத்து செய்யப்பட்டது.', '❌ Booking cancelled.'));
    drawTrack(); loadMyTrips();
  } catch (e) { alert(e.message); loadMyTrips(); }
}
async function loadMyTrips() {
  const box = $('#myTrips'); if (!box) return;
  try {
    const r = await api('/api/my-bookings', {}, 'customer');
    if (!r.bookings.length) { box.innerHTML = `<p class="muted">${L('இன்னும் பயணம் இல்லை', 'No trips yet')}</p>`; hideActiveBooking(); return; }
    box.innerHTML = r.bookings.map(b => `<div class="card"><p class="route-big"><span class="pill dark">${esc(statusLabel(b.status))}</span> <span class="pill">${tripLabel(b)}</span><br>${esc(b.pickup)} → ${esc(b.drop)}</p>
      <p class="muted">${fmtDate(b.createdAt)} · ${L('குறியீடு', 'Code')} ${esc(b.code)}${b.bill ? ' · ₹' + b.bill.total : ''}${discountLine(b) ? '<br><span class="offer-line">' + discountLine(b) + '</span>' : ''}${emptyLine(b) ? '<br>' + emptyLine(b) : ''}</p>
      <div class="row"><button class="ghost myTrack" data-phone="${esc(b.phone)}" data-code="${esc(b.code)}">${t('track')}</button>
      ${b.bill ? `<button class="ghost myBill" data-id="${esc(b.id)}">${t('bill')}</button>` : ''}
      ${cancellable(b) ? `<button class="danger myCancel" data-id="${esc(b.id)}">❌ ${L('முன்பதிவை ரத்து செய்', 'Cancel booking')}</button>` : ''}</div></div>`).join('');
    box.querySelectorAll('.myTrack').forEach(btn => btn.onclick = () => { custMenuOpen = false; const d = $('#custDrawer'); if (d) d.classList.remove('open'); showTrackedBooking(btn.dataset.phone, btn.dataset.code, true); });
    box.querySelectorAll('.myBill').forEach(btn => btn.onclick = () => downloadBill(r.bookings.find(x => String(x.id) === String(btn.dataset.id))));
    box.querySelectorAll('.myCancel').forEach(btn => btn.onclick = () => cancelBooking(r.bookings.find(x => String(x.id) === String(btn.dataset.id))));
    // Active booking live tracking lives directly on this Book page. If there
    // is no active trip, keep the last selected/completed trip visible so its
    // rating and bill remain reachable after it finishes.
    const saved = JSON.parse(localStorage.getItem('yt_track') || '{}');
    const selected = r.bookings.find(b => ['waiting', 'offered', 'accepted', 'reached', 'odo_saved', 'started'].includes(b.status))
      || r.bookings.find(b => b.phone === saved.phone && b.code === saved.code)
      || (trackBooking && r.bookings.find(b => b.id === trackBooking.id));
    const hasActive = r.bookings.some(b => ['waiting', 'offered', 'accepted', 'reached', 'odo_saved', 'started'].includes(b.status));
    if (!hasActive) { const recentDone = r.bookings.find(b => b.status === 'completed' && b.bill); if (recentDone) maybeShowTripThanks(recentDone); }
    if (selected) await showTrackedBooking(selected.phone, selected.code);
    else hideActiveBooking();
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
async function refreshEstimate() {
  if (!estKm) return;
  if (!navigator.onLine) { const box = $('#fareBox');
    if (box) box.innerHTML = (tripType === 'round' && estKm <= 5)
      ? `${t('roundTrip')} · ${estKm.toFixed(1)} km · ₹${settings.first5Fare || 100}`
      : L('📴 கட்டணம் தெரிய இணையம் வேணும்', '📴 Internet needed to see the fare');
    return; }
  const est = await api('/api/estimate?km=' + estKm.toFixed(2) + '&tripType=' + tripType);
  lastEstimate = est;
  if (est.emptyRate != null) settings.emptyRate = est.emptyRate; if (est.emptyFreeKm != null) settings.emptyFreeKm = est.emptyFreeKm;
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
async function showTrackedBooking(phone, code, scroll = false) {
  const box = $('#activeBooking'), out = $('#trackOut');
  if (!box || !out || !phone || !code) return;
  box.hidden = false;
  if (!trackBooking || trackBooking.code !== code) out.innerHTML = `<p class="muted">${L('வாகன விவரம் வருகிறது…', 'Loading cab details…')}</p>`;
  try {
    const r = await api('/api/lookup', { body: { phone, code } }, 'customer');
    trackBooking = r.booking;
    localStorage.setItem('yt_track', JSON.stringify({ phone: trackBooking.phone, code: trackBooking.code }));
    drawTrack();
    maybeShowTripThanks(trackBooking);
    if (scroll) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) {
    if (e.status === 401) { clearToken('customer'); if (view === 'book') renderBook(); }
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
  out.innerHTML = `<p><span class="pill">${esc(statusLabel(b.status))}</span> <span class="pill">${tripLabel(b)}</span> ${esc(b.pickup)} → ${esc(b.drop)}</p>
  <p class="muted" id="cabLiveNote"></p>${etaMin && ['offered', 'accepted', 'reached', 'odo_saved'].includes(b.status) ? `<p>⏱ ${L('வரும் நேரம் சுமார்', 'ETA ~')}${etaMin} ${L('நிமிடம்', 'min')}</p>` : ''}
  ${['waiting', 'offered'].includes(b.status) ? `<p>${t('waiting')}</p>` : ''}
  ${d && ['accepted', 'reached', 'odo_saved', 'started', 'completed'].includes(b.status) ? `<div class="driver-row"><img class="avatar" src="${d.photo || ''}"><div class="grow">
    <b style="font-size:17px">${esc(d.name)}</b> ${d.rating ? '⭐' + d.rating : ''}<br><span class="muted">${esc(d.carModel)} · </span><b>${esc(d.vehicleNo)}</b></div>
    <a href="tel:${esc(d.phone)}"><button class="green">📞 ${L('அழை', 'Call')}</button></a></div>` : ''}
  ${b.startPin ? `<div class="card pin-card"><p><b>${L('பயணத் தொடக்கக் குறியீடு', 'Trip start code')}</b></p><p class="pin-code">${esc(b.startPin)}</p><p class="muted">${L('ஓட்டுநர் வந்ததும் இந்த 4 இலக்கக் குறியீட்டை அவரிடம் சொல்லுங்கள். இது இல்லாமல் பயணம் தொடங்காது.', 'Tell this 4-digit code to the driver when he arrives. The trip cannot start without it.')}</p></div>` : ''}
  ${!b.bill && emptyLine(b) ? `<p>${emptyLine(b)}</p>` : ''}
  ${b.bill ? `<p class="bill-total">₹${b.bill.total}</p><p>${b.bill.km} km · ${L('கட்டணம்', 'fare')} ₹${b.bill.distanceFare} · ${L('காத்திருப்பு', 'waiting')} ₹${b.bill.waitingCharge} · ${L('கூடுதல் தூரம்', 'empty')} ₹${b.bill.emptyCharge || 0} · ${L('சுங்கம்', 'toll')} ₹${b.bill.toll} · ${L('நிறுத்தம்', 'parking')} ₹${b.bill.parking}</p>${discountLine(b) ? `<p class="offer-line">${discountLine(b)}</p>` : ''}<p class="muted">${emptyLine(b)}</p>
    ${onlinePayHtml(b).replace('id="payOnlineBtn"', 'id="payOnlineBtnTrack"').replace('id="payOnlineMsg"', 'id="payOnlineMsgTrack"')}
    <button id="billBtn">${t('bill')}</button>
    <div class="stars" id="stars">${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" class="${b.rating >= n ? 'on' : ''}">★</button>`).join('')}</div>` : ''}
  ${b.status === 'cancelled' ? `<p><b>${L('இந்த முன்பதிவு ரத்து செய்யப்பட்டது. வாகனம் வராது.', 'This booking is cancelled. The cab will not come.')}</b></p>` : ''}
  ${cancellable(b) ? `<button class="danger big" id="cancelBtn">❌ ${L('முன்பதிவை ரத்து செய்', 'Cancel booking')}</button>` : ''}
  ${['accepted', 'reached', 'odo_saved', 'started'].includes(b.status) ? `<button class="sos" id="sosBtn">🆘 ${L('அவசரம்', 'SOS')}</button>` : ''}`;
  if (b.pickupLat != null) setMarker('pickup', { lat: b.pickupLat, lng: b.pickupLng }, t('pickup'));
  if (b.dropLat != null) setMarker('drop', { lat: b.dropLat, lng: b.dropLng }, t('drop'));
  if (d && d.lat != null && d.lng != null && ['offered', 'accepted', 'reached', 'odo_saved', 'started'].includes(b.status)) {
    setMarker('cab', { lat: d.lat, lng: d.lng }, '🚕 ' + L('வாகனம்', 'Cab'));
    const note = $('#cabLiveNote'); if (note) note.textContent = '🚕 ' + L('வாகன இருப்பிடம் மேலே வரைபடத்தில் நேரடியாகத் தெரிகிறது', 'Cab location is live on the map above') + (d.locAt ? ' · ' + fmtTime(d.locAt) : '');
  } else if (['accepted', 'reached', 'odo_saved', 'started'].includes(b.status)) {
    removeMarker('cab');
    const note = $('#cabLiveNote'); if (note) note.textContent = L('வாகன இருப்பிடம் இன்னும் வரவில்லை — ஓட்டுநர் இருப்பிடத்தை இயக்கியதும் வரைபடத்தில் தெரியும்', 'Cab location not received yet — it will show on the map once the driver turns location on');
  } else removeMarker('cab');
  refreshMapSize(true); // fit pickup+drop+cab in view on every 5s refresh
  const bb = $('#billBtn'); if (bb) bb.onclick = () => downloadBill(b);
  const ptb = $('#payOnlineBtnTrack'); if (ptb) ptb.onclick = () => payTripOnline(b, $('#payOnlineMsgTrack'));
  const cb = $('#cancelBtn'); if (cb) cb.onclick = () => cancelBooking(b);
  document.querySelectorAll('#stars button').forEach(s => s.onclick = async () => {
    await api('/api/rate', { body: { bookingId: b.id, code: b.code, stars: +s.dataset.n } }, 'customer');
    b.rating = +s.dataset.n; drawTrack(); alert(L('⭐ நன்றி!', '⭐ Thanks!'));
  });
  const sos = $('#sosBtn'); if (sos) sos.onclick = () => getLocation(async pos => {
    await api('/api/sos', { body: { bookingId: b.id, by: 'customer', lat: pos.lat, lng: pos.lng } });
    showModal(`<h3>🆘 ${L('அவசரச் செய்தி நிர்வாகிக்கு அனுப்பப்பட்டது', 'SOS sent to Admin')}</h3><p><a href="tel:112"><button class="danger big">📞 112</button></a></p>${settings.sosPhone ? `<p><a href="tel:${settings.sosPhone}"><button class="big">📞 ${L('உரிமையாளர்', 'Owner')}</button></a></p>` : ''}`);
  });
}
function downloadBill(b) {
  const c = document.createElement('canvas'); c.width = 700; c.height = 1080;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 700, 1080); x.fillStyle = '#000';
  x.font = 'bold 40px sans-serif'; x.fillText(L('YT Cabs · கரூர்', 'YT Cabs · Karur'), 40, 70); x.font = '26px sans-serif';
  const lines = [fmtDate(b.completedAt || Date.now()), tripLabel(b).replace(/^[🔁➡️ ]+/, ''), `${b.name} · ${b.phone}`, `${b.pickup} → ${b.drop}`,
    `${L('தூரம்', 'Distance')}: ${b.bill.km} km`, `${L('கட்டணம்', 'Fare')}: ₹${b.bill.distanceFare}`, `${L('காத்திருப்பு', 'Waiting')}: ₹${b.bill.waitingCharge}`,
    `${L('ஏறும் இடத்திற்கு வந்த தூரம்', 'Pickup empty')}: ${(b.bill.emptyKm || 0).toFixed ? (b.bill.emptyKm || 0).toFixed(1) : b.bill.emptyKm} km (${L('முதல்', 'first')} ${settings.emptyFreeKm ?? 2} km ${L('இலவசம்', 'free')})`, `${L('கூடுதல் தூரக் கட்டணம்', 'Empty charge')}: ₹${b.bill.emptyCharge || 0}`,
    `${L('சுங்கம்', 'Toll')}: ₹${b.bill.toll}`, `${L('வாகன நிறுத்தம்', 'Parking')}: ₹${b.bill.parking}`,
    ...(b.bill.discount > 0 ? [`${L('இன்றைய சலுகை', 'Daily offer')} ${b.bill.offerPct}%: −₹${b.bill.discount}`] : []),
    `${L('மொத்தம்', 'TOTAL')}: ₹${b.bill.total}`];
  lines.forEach((l, i) => x.fillText(l, 40, 140 + i * 55));
  const a = document.createElement('a'); a.download = 'yt-cabs-bill.png'; a.href = c.toDataURL('image/png'); a.click();
}

// ---------- driver ----------
function renderDriver() {
  if (!token('driver')) {
    app.innerHTML = `<div class="card sheet-static"><h3 class="card-title">🧑‍✈️ ${L('ஓட்டுநர்', 'Driver')} ${t('login')}</h3>
    <label>${t('phone')}</label><input id="dphone"><label>${t('password')}</label><input id="dpass" type="password">
    ${turnstileSlot('ts-dlogin')}
    <button class="big" id="dlogin">${t('login')}</button></div>
    <div class="card sheet-static"><h3 class="card-title">✨ ${L('புதிய ஓட்டுநர்', 'New Driver')} ${t('register')}</h3>
    <label>${t('name')}</label><input id="rname"><label>${t('phone')}</label><input id="rphone">
    <label>${t('password')}</label><input id="rpass" type="password">
    <label>${docLabel('profile')}</label>${photoField('rphoto')}
    <label>${L('வாகன எண்', 'Vehicle number')}</label><input id="rveh"><label>${L('வாகன மாதிரி', 'Car model')}</label><input id="rmodel">
    <label>${L('வாகன வகை', 'Car type')}</label><select id="rtype">${['Mini', 'Sedan', 'SUV'].map(v => `<option value="${v}"${v === 'Sedan' ? ' selected' : ''}>${carTypeLabel(v)}</option>`).join('')}</select>
    ${['licence', 'rc', 'permit', 'insurance', 'pollution'].map(k => `<label>${docLabel(k)} ${L('படம்', 'photo')}</label>${photoField('doc_' + k)}<label>${docLabel(k)} ${L('காலாவதி', 'expiry')}</label><input id="exp_${k}" type="date">`).join('')}
    ${turnstileSlot('ts-dreg')}
    <button class="big" id="dreg">${t('register')}</button><p class="muted">${L('ஆவணங்கள் சரிபார்க்கப்படும். நிர்வாகி ஒப்புதல் கொடுத்ததும் உள்நுழையலாம்.', 'Documents will be checked. You can login after Admin approval.')}</p></div>`;
    mountTurnstile();
    $('#dlogin').onclick = async () => {
      try { const r = await api('/api/login-driver', { body: { phone: $('#dphone').value, password: $('#dpass').value, turnstileToken: turnstileToken('ts-dlogin') } }); saveToken('driver', r.token); renderDriver(); }
      catch (e) { resetTurnstile('ts-dlogin'); alert(e.message); }
    };
    $('#dreg').onclick = async () => {
      const docs = {};
      for (const k of ['licence', 'rc', 'permit', 'insurance', 'pollution']) docs[k] = { img: await fileToDataUrl($(
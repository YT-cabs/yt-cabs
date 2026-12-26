en online.'); }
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
    alert(L('❌ முன்பதிவு ரத்து செய்யப்பட்டது.', '❌ Booking cancelled.'));
    hideActiveBooking(); store.del('yt_track'); removeMarker('cab'); loadMyTrips();
  } catch (e) { alert(e.message); loadMyTrips(); }
}
function custTripDetail(b) { // completed/cancelled: bill/detail only, NO View Cab, NO call, NO driver phone
  const m = showModal(`<h3>🚖 ${L('பயண விவரம்', 'Trip detail')}</h3>
    <p><span class="pill">${esc(statusLabel(b.status))}</span> <span class="pill">${tripLabel(b)}</span>${b.rating ? ' ⭐' + b.rating : ''}</p>
    <p>🟢 <b>${L('ஏறும் இடம் (Pickup)', 'Pickup point')}:</b> ${esc(b.pickup)}<br>🔴 <b>${L('இறங்கும் இடம் (Drop)', 'Drop / end point')}:</b> ${esc(b.drop)}</p>
    <p class="muted">${fmtDate(b.completedAt || b.cancelledAt || b.createdAt)} IST · ${L('குறியீடு', 'Code')} ${esc(b.code)}${b.driver?.name ? '<br>🧑‍✈️ ' + esc(b.driver.name) : ''}</p>
    ${b.bill ? `<p>${b.bill.km} km${b.bill.gpsKm ? ' · 🛰 GPS ' + Number(b.bill.gpsKm).toFixed(1) + ' km' : ''} · ${L('கட்டணம்', 'fare')} ₹${b.bill.distanceFare} · ${L('காத்திருப்பு', 'waiting')} ₹${b.bill.waitingCharge} · ${L('சுங்கம்', 'toll')} ₹${b.bill.toll} · ${L('நிறுத்தம்', 'parking')} ₹${b.bill.parking}${discountLine(b) ? '<br><span class="offer-line">' + discountLine(b) + '</span>' : ''}<br><b>${L('மொத்தம்', 'Total')} ₹${b.bill.total}</b></p>` : ''}
    <div class="row">${b.bill ? `<button class="ghost" id="ctdBill">⬇️ ${t('bill')}</button>` : ''}
    <button class="ghost" id="ctdRebook">🔁 ${L('மீண்டும் முன்பதிவு', 'Rebook')}</button>
    <button class="ghost" id="ctdClose">${L('மூடு', 'Close')}</button></div>`);
  const bb = m.querySelector('#ctdBill'); if (bb) bb.onclick = () => downloadBill(b);
  m.querySelector('#ctdClose').onclick = () => m.remove();
  m.querySelector('#ctdRebook').onclick = () => { m.remove(); custMenuOpen = false; custMenuSection = '';
    const d = $('#custDrawer'); if (d) d.classList.remove('open');
    const pk = $('#pickup'), dr = $('#drop'); if (pk) pk.value = b.pickup; if (dr) dr.value = b.drop;
    pickupPos = b.pickupLat != null ? { lat: b.pickupLat, lng: b.pickupLng } : null;
    dropPos = b.dropLat != null ? { lat: b.dropLat, lng: b.dropLng } : null;
    window.scrollTo(0, 0); updateFare(); };
}
async function loadCustProfile() {
  const box = $('#custProfileBox'); if (!box) return;
  try {
    const me = await api('/api/me', {}, 'customer');
    custProfile = me.profile || me;
    const places = Array.isArray(custProfile.savedPlaces) ? custProfile.savedPlaces : [];
    const home = places.find(x => x.label === 'Home')?.address || '';
    const work = places.find(x => x.label === 'Work')?.address || '';
    box.innerHTML = `
      <div class="driver-row">${custProfile.photo ? `<img class="avatar" src="${custProfile.photo}">` : `<span class="avatar avatar-initial">${esc((custProfile.name || 'Y').trim().charAt(0).toUpperCase())}</span>`}
      <div class="grow"><b>${esc(custProfile.name || '')}</b><br><span class="muted">${esc(custProfile.phone || '')}</span></div></div>
      <label>${L('புகைப்படம்', 'Photo')}</label>${photoField('custPhoto')}
      <label>${t('name')}</label><input id="custName" autocomplete="name" value="${esc(custProfile.name || '')}">
      <label>${L('மின்னஞ்சல் (விருப்பம்)', 'Email (optional)')}</label><input id="custEmail" type="email" autocomplete="email" value="${esc(custProfile.email || '')}" placeholder="you@example.com">
      <label>${t('phone')}</label><input id="custPhone" value="${esc(custProfile.phone || '')}" disabled>
      <p class="muted">${L('கைபேசி எண்ணை இங்கே மாற்ற முடியாது — மாற்ற வேண்டுமெனில் YT Cabs நிர்வாகியைத் தொடர்பு கொள்ளுங்கள்.', 'Phone number cannot be changed here — contact YT Cabs Admin to change it.')}</p>
      <label>🏠 ${L('வீடு (சேமித்த இடம்)', 'Home (saved place)')}</label><input id="custHome" value="${esc(home)}" placeholder="${L('வீட்டு முகவரி / இடம்', 'Home address / place')}">
      <label>💼 ${L('வேலை இடம் (சேமித்த இடம்)', 'Work (saved place)')}</label><input id="custWork" value="${esc(work)}" placeholder="${L('வேலை இடம் / முகவரி', 'Work place / address')}">
      ${home || work ? `<div class="row">${home ? `<button type="button" class="ghost custSavedPlace" data-addr="${esc(home)}">🏠 ${L('வீட்டிலிருந்து', 'From Home')}</button>` : ''}${work ? `<button type="button" class="ghost custSavedPlace" data-addr="${esc(work)}">💼 ${L('வேலை இடத்திலிருந்து', 'From Work')}</button>` : ''}</div>` : ''}
      <h4>🔑 ${L('கடவுச்சொல் மாற்று (விருப்பம்)', 'Change password (optional)')}</h4>
      <label>${L('இப்போதைய கடவுச்சொல்', 'Current password')}</label><input id="custCurPass" type="password" autocomplete="current-password">
      <label>${L('புதிய கடவுச்சொல் (குறைந்தது 6 எழுத்துகள்)', 'New password (at least 6 characters)')}</label><input id="custNewPass" type="password" autocomplete="new-password">
      <button class="big" id="custProfileSave">💾 ${L('சேமி', 'Save profile')}</button>
      <p class="muted" id="custProfileMsg"></p>`;
    box.querySelectorAll('.custSavedPlace').forEach(btn => btn.onclick = () => {
      custMenuOpen = false; custMenuSection = ''; const d = $('#custDrawer'); if (d) d.classList.remove('open');
      const pk = $('#pickup'); if (pk) pk.value = btn.dataset.addr; pickupPos = null; window.scrollTo(0, 0); updateFare(); });
    $('#custProfileSave').onclick = async e => {
      const btn = e.currentTarget, msg = $('#custProfileMsg'); btn.disabled = true;
      try {
        const savedPlaces = [];
        if ($('#custHome').value.trim()) savedPlaces.push({ label: 'Home', address: $('#custHome').value.trim() });
        if ($('#custWork').value.trim()) savedPlaces.push({ label: 'Work', address: $('#custWork').value.trim() });
        const r = await api('/api/customer/profile-update', { body: {
          name: $('#custName').value.trim(), email: $('#custEmail').value.trim(),
          photo: await fileToDataUrl($('#custPhoto')), savedPlaces,
          currentPassword: $('#custCurPass').value, newPassword: $('#custNewPass').value } }, 'customer');
        custProfile = r.profile || custProfile;
        store.set('yt_cust_name', custProfile.name || ''); store.set('yt_cust_phone', custProfile.phone || '');
        msg.textContent = L('✅ சுயவிவரம் சேமிக்கப்பட்டது', '✅ Profile saved');
        loadCustProfile();
      } catch (err) { msg.textContent = '⚠️ ' + err.message; }
      finally { btn.disabled = false; }
    };
  } catch (e) {
    if (e.status === 401) { clearToken('customer'); if (view === 'book') renderBook(); }
    else box.innerHTML = '<p class="muted">⚠️ ' + esc(e.message) + '</p>';
  }
}
async function loadMyTrips() {
  const box = $('#myTrips'); if (!box) return;
  try {
    const r = await api('/api/my-bookings', {}, 'customer'); r.bookings = (r.bookings || []).filter(b => b.status !== 'deleted'); // final24
    if (!r.bookings.length) { box.innerHTML = `<p class="muted">${L('இன்னும் பயணம் இல்லை', 'No trips yet')}</p>`; hideActiveBooking(); store.del('yt_track'); return; }
    const ACTIVE = ['waiting', 'offered', 'accepted', 'reached', 'odo_saved', 'started'];
    box.innerHTML = r.bookings.map(b => `<div class="card"><p class="route-big"><span class="pill dark">${esc(statusLabel(b.status))}</span> <span class="pill">${tripLabel(b)}</span><br>🟢 ${esc(b.pickup)}<br>🔴 ${esc(b.drop)}</p>
      <p class="muted">${fmtDate(b.completedAt || b.cancelledAt || b.createdAt)} IST · ${L('குறியீடு', 'Code')} ${esc(b.code)}${b.bill ? ' · ' + b.bill.km + ' km · <b>₹' + b.bill.total + '</b>' : ''}${b.rating ? ' · ⭐' + b.rating : ''}${b.driver?.name && !ACTIVE.includes(b.status) ? '<br>🧑‍✈️ ' + esc(b.driver.name) : ''}${discountLine(b) ? '<br><span class="offer-line">' + discountLine(b) + '</span>' : ''}${emptyLine(b) ? '<br>' + emptyLine(b) : ''}</p>
      <div class="row">${ACTIVE.includes(b.status) ? `<button class="ghost myTrack" data-phone="${esc(b.phone)}" data-code="${esc(b.code)}">🚕 ${t('track')}</button>` : `<button class="ghost myDetail" data-id="${esc(b.id)}">👁 ${L('விவரம் பார்', 'View detail')}</button>`}
      ${b.bill ? `<button class="ghost myBill" data-id="${esc(b.id)}">⬇️ ${t('bill')}</button>` : ''}
      ${!ACTIVE.includes(b.status) ? `<button class="ghost myRebook" data-id="${esc(b.id)}">🔁 ${L('மீண்டும் முன்பதிவு', 'Rebook')}</button>` : ''}
      ${cancellable(b) ? `<button class="danger myCancel" data-id="${esc(b.id)}">❌ ${L('முன்பதிவை ரத்து செய்', 'Cancel booking')}</button>` : ''}</div></div>`).join('');
    box.querySelectorAll('.myTrack').forEach(btn => btn.onclick = () => { custMenuOpen = false; const d = $('#custDrawer'); if (d) d.classList.remove('open'); showTrackedBooking(btn.dataset.phone, btn.dataset.code, true); });
    box.querySelectorAll('.myBill').forEach(btn => btn.onclick = () => downloadBill(r.bookings.find(x => String(x.id) === String(btn.dataset.id))));
    box.querySelectorAll('.myCancel').forEach(btn => btn.onclick = () => cancelBooking(r.bookings.find(x => String(x.id) === String(btn.dataset.id))));
    box.querySelectorAll('.myDetail').forEach(btn => btn.onclick = () => { const b = r.bookings.find(x => String(x.id) === String(btn.dataset.id)); if (b) custTripDetail(b); });
    box.querySelectorAll('.myRebook').forEach(btn => btn.onclick = () => { const b = r.bookings.find(x => String(x.id) === String(btn.dataset.id)); if (!b) return;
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
  ${d && ['accepted', 'reached', 'odo_saved', 'started'].includes(b.status) ? `<div class="driver-row">${d.photo ? `<img class="avatar" src="${d.photo}">` : `<span class="avat
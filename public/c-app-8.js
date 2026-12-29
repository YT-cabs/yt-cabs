Msg(code); }); } }
    if (!pickupPos) removeMarker('pickup'); // no stale marker for empty/unlocated text
    if (!dropPos) removeMarker('drop');
    ['pickup', 'drop', 'when'].forEach(id => { const el = document.getElementById(id);
      if (el) el.addEventListener('input', () => {
        // text edit invalidates that side's coords BEFORE saving
        if (id === 'pickup') { pickupPos = null; pickupPosText = ''; }
        if (id === 'drop') { dropPos = null; dropPosText = ''; }
        if (id !== 'when') { estKm = null; routeApprox = false; }
        bookingDraftSave();
      }); });
  }
  const setCustMenu = open => { custMenuOpen = open; const d = $('#custDrawer'); if (d) d.classList.toggle('open', open); };
  $('#custBurger').onclick = () => setCustMenu(true);
  $('#custDrawerClose').onclick = () => setCustMenu(false);
  $('#custBackdrop').onclick = () => setCustMenu(false);
  const setCustSection = sec => { custMenuSection = sec;
    const tp = $('#custPanelTrips'), pp = $('#custPanelProfile');
    if (tp) tp.hidden = sec !== 'trips'; if (pp) pp.hidden = sec !== 'profile';
    if (sec === 'trips') loadMyTrips(); if (sec === 'profile') loadCustProfile(); };
  $('#custMyTripsBtn').onclick = () => setCustSection(custMenuSection === 'trips' ? '' : 'trips');
  $('#custProfileBtn').onclick = () => setCustSection(custMenuSection === 'profile' ? '' : 'profile');
  document.querySelectorAll('.cust-back').forEach(b => b.onclick = () => setCustSection(''));
  $('#allowLoc').onclick = () => { const locCap = ytSessionCapture('customer'); const locPickupEl = $('#pickup'); // final68
    getLocation(async pos => {
    if (!ytSessionStill('customer', locCap) || !locPickupEl || !locPickupEl.isConnected || $('#pickup') !== locPickupEl) return; // logout/switch while GPS pending: A's location never lands in B
    pickupPos = { lat: num(pos.lat), lng: num(pos.lng) }; pickupPosText = '';
    const gpsPos = pickupPos;
    locPickupEl.value = ''; // old typed place must not pair with GPS coords
    invalidateEstimate(); estKm = null; setMarker('pickup', pickupPos, t('pickup')); if (dropPos) refreshMapSize(true, true); else if (map) mapMove(() => map.setView([pickupPos.lat, pickupPos.lng], 15), true);
    try { const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&accept-language=${encodeURIComponent(lang)}&lat=${num(pos.lat)}&lon=${num(pos.lng)}`); const j = await r.json();
      if (!ytSessionStill('customer', locCap) || $('#pickup') !== locPickupEl || pickupPos !== gpsPos) return; // final68 reverse-geocode of A never writes B's pickup/draft
      if (j.display_name) { locPickupEl.value = j.display_name.split(',').slice(0, 3).join(','); pickupPosText = locPickupEl.value.trim(); } } catch {}
    if (!ytSessionStill('customer', locCap) || $('#pickup') !== locPickupEl) return;
    bookingDraftSave(); // GPS pickup: saves coords only when reverse text bound them
    updateFare();
  }, 0, () => ytSessionStill('customer', locCap)); };
  document.querySelectorAll('.tripTypeBtn').forEach(btn => btn.onclick = () => {
    if (btn.dataset.trip === 'drop' && estKm && estKm <= (settings.dropMinKm || 50)) { showModal(`<h3>${t('dropTaxi')}</h3><p>${L(`ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். இந்தப் பயணம் ${estKm.toFixed(1)} km — சென்று திரும்பும் பயணத்தைத் தேர்ந்தெடுங்கள்.`, `Drop Taxi is only for trips over 50 km. This trip is ${estKm.toFixed(1)} km — choose Round Trip.`)}</p>`); return; }
    tripType = btn.dataset.trip; syncTripTypeBtns(); invalidateEstimate(); bookingDraftSave(); refreshEstimate(); }); // trip-type in draft
  renderCatCards();
  wirePlaceAutocomplete('pickup'); wirePlaceAutocomplete('drop');
  const upd = () => updateFare();
  $('#pickup').onchange = upd; $('#drop').onchange = upd;
  $('#bookBtn').onclick = async (ev) => { const bb = ev.currentTarget; if (bb.disabled || window.__ytSwReloading) return; bb.disabled = true; ytBusyInc(); const bookCap = ytSessionCapture('customer'); try {
    const pickupText0 = $('#pickup').value.trim(), dropText0 = $('#drop').value.trim();
    if (!pickupText0 || !dropText0) { // empty text never rides on stale coords
      if (!pickupText0) { pickupPos = null; pickupPosText = ''; }
      if (!dropText0) { dropPos = null; dropPosText = ''; }
      $('#bookMsg').textContent = L('📍 ஏறும் இடமும் இறங்கும் இடமும் போடுங்கள்.', '📍 Enter both pickup and drop places.');
      $(!pickupText0 ? '#pickup' : '#drop')?.focus(); return;
    }
    { const earlyErr = bookingInputError({ pickupText: pickupText0, dropText: dropText0, when: $('#when').value });
      if (earlyErr) { $('#bookMsg').textContent = bookingInputMsg(earlyErr);
        $(earlyErr === 'same' ? '#drop' : '#when')?.focus(); return; } }
    await updateFare(); // re-geocodes any side whose text/coords do not match
    if (!ytSessionStill('customer', bookCap)) return;
    const pickupText = $('#pickup').value.trim(), dropText = $('#drop').value.trim();
    const coordsOk = pickupText && dropText && pickupPosText === pickupText && dropPosText === dropText
      && pickupPos && dropPos && Number.isFinite(Number(pickupPos.lat)) && Number.isFinite(Number(pickupPos.lng))
      && Number.isFinite(Number(dropPos.lat)) && Number.isFinite(Number(dropPos.lng));
    if (!coordsOk) { // block: no booking with empty/mismatched place or coords
      if (!navigator.onLine) { bookingDraftSave();
        $('#bookMsg').textContent = L('📴 இணையம் இல்லை — விவரம் இந்தக் கைபேசியில் சேமிக்கப்பட்டது. இது முன்பதிவு அல்ல. இணையம் வந்ததும் மீண்டும் முன்பதிவு அழுத்துங்கள்.',
          '📴 No internet — details saved on this phone. This is NOT a booking. Tap Book again when online.'); }
      else $('#bookMsg').textContent = L('📍 இடம் கிடைக்கவில்லை — பட்டியலில் இருந்து ஏறும்/இறங்கும் இடத்தைத் தேர்ந்தெடுங்கள்.', '📍 Place not found — choose pickup/drop from the list.');
      return;
    }
    { const lateErr = bookingInputError({ pickupText, dropText, pickupPos, dropPos, estKm, when: $('#when').value });
      if (lateErr) { $('#bookMsg').textContent = bookingInputMsg(lateErr);
        $(lateErr === 'same' ? '#drop' : '#when')?.focus(); return; } }
    if (tripType === 'drop' && !(estKm > (settings.dropMinKm || 50))) { showModal(`<h3>${t('dropTaxi')}</h3><p>${L('ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். 50 km-க்குள் சென்று திரும்பும் பயணத்தைத் தேர்ந்தெடுங்கள்.', 'Drop Taxi is only for trips over 50 km. Within 50 km, choose Round Trip.')}</p>`); return; }
    // Priced-category guard: non-Sedan books only on a fresh server
    // word (estimate/availability) saying enabled+priced; stale
    // settings/cache or a restored draft can never book an unpriced
    // category that shows "Price not available".
    if (vehicleCategory !== 'sedan') {
      const src = catEstimates || catAvailability;
      const cc = src ? sanitizeCategories(src).find(c => c.id === vehicleCategory) : null;
      if (!cc || !cc.enabled || (cc.fare == null && cc.first5Fare == null)) {
        vehicleCategory = 'sedan'; renderCatCards(); bookingDraftSave();
        $('#bookMsg').textContent = L('விலை இல்லை — Sedan தேர்ந்தெடுக்கப்பட்டது. மீண்டும் முன்பதிவு அழுத்துங்கள்.', 'Price not available — Sedan selected. Tap Book again.');
        refreshEstimate(); return;
      }
    }
    try {
      const r = await api('/api/book', { body: { pickup: pickupText, drop: dropText, name: $('#name').value, phone: $('#phone').value, when: $('#when').value, tripType, vehicleCategory, pickupLat: num(pickupPos.lat), pickupLng: num(pickupPos.lng), dropLat: num(dropPos.lat), dropLng: num(dropPos.lng), estKm: tripKm() } }, 'customer');
      if (!ytSessionStill('customer', bookCap)) return; // no cache/track UI under a new session
      store.del('yt_booking_draft'); // booked for real now — draft gone
      ytBoundCacheSet('yt_track', 'customer', JSON.stringify({ phone: $('#phone').value, code: r.booking.code }));
      $('#bookMsg').innerHTML = `✅ ${L('முன்பதிவு முடிந்தது! குறியீடு', 'Booked! Code')}: <b>${esc(r.booking.code)}</b> — ${L('மேலே உங்கள் வாகனம் நேரடியாகத் தெரியும்.', 'Your cab is shown live above.')}`;
      await showTrackedBooking($('#phone').value, r.booking.code, true);
      if (ytSessionStill('customer', bookCap)) loadMyTrips(); // final68
    } catch (e) {
      if (!ytSessionStill('customer', bookCap)) return;
      if (e.status === 0) { invalidateEstimate(); bookingDraftSave(); // offline: keep draft, say plainly it is NOT booked
        $('#bookMsg').innerHTML = L('📴 இணையம் இல்லை — விவரம் இந்தக் கைபேசியில் சேமிக்கப்பட்டது. இது முன்பதிவு அல்ல. இணையம் வந்ததும் மீண்டும் முன்பதிவு அழுத்துங்கள்.',
          '📴 No internet — details saved on this phone. This is NOT a booking. Tap Book again when online.'); }
      else if (e.status === 401) { cleanupRole('customer'); renderBook(); }
      else if (e.code === 'driver_not_available') {
        $('#bookMsg').innerHTML = `🚕 ${esc(e.message)}`;
        showModal(`<h3>🚕 ${L('இந்த இடத்தில் வாகனம் இல்லை', 'Cab not available at this location')}</h3>`);
      }
      else alert(e.message);
    }
    } catch (e) { if (ytSessionStill('customer', bookCap)) alert(e.message); } finally { bb.disabled = false; ytBusyDec(); }
  };
  $('#logout').onclick = () => logoutRole('customer', renderBook); // final59 shared cleanup
}

const cancellable = b => b && ['waiting', 'offered', 'accepted', 'reached', 'odo_saved'].includes(b.status);
async function cancelBooking(b) {
  if (!cancellable(b)) return;
  const msg = L(`இந்த முன்பதிவை ரத்து செய்யவா?\n${b.pickup} → ${b.drop}\nரத்து செய்தால் வாகனம் வராது.`,
    `Cancel this booking?\n${b.pickup} → ${b.drop}\nThe cab will not come.`);
  if (!confirm(msg)) return;
  const cap = ytSessionCapture('customer');
  try {
    const r = await api('/api/cancel-booking', { body: { bookingId: b.id, code: b.code } }, 'customer');
    if (!ytSessionStill('customer', cap)) return;
    alert(L('❌ முன்பதிவு ரத்து செய்யப்பட்டது.', '❌ Booking cancelled.'));
    hideActiveBooking(); ytBoundCacheDel('yt_track'); removeMarker('cab'); loadMyTrips();
  } catch (e) { if (ytSessionStill('customer', cap)) { alert(e.message); loadMyTrips(); } }
}
function custTripDetail(b) { // completed/cancelled: bill/detail only, NO View Cab, NO call, NO driver phone
  const m = showModal(`<h3>🚖 ${L('பயண விவரம்', 'Trip detail')}</h3>
    <p><span class="pill">${statusLabel(b.status)}</span> <span class="pill">${tripLabel(b)}</span>${b.rating ? ' ⭐' + num(b.rating) : ''}</p>
    <p>🟢 <b>${L('ஏறும் இடம்', 'Pickup point')}:</b> ${esc(b.pickup)}<br>🔴 <b>${L('இறங்கும் இடம்', 'Drop / end point')}:</b> ${esc(b.drop)}</p>
    <p class="muted">${fmtDate(b.completedAt || b.cancelledAt || b.createdAt)} IST · ${L('குறியீடு', 'Code')} ${esc(b.code)}${b.driver?.name ? '<br>🧑‍✈️ ' + esc(b.driver.name) : ''}</p>
    ${b.bill ? `<p>${num(b.bill.km)} km${b.bill.gpsKm ? ' · 🛰 GPS ' + Number(b.bill.gpsKm).toFixed(1) + ' km' : ''} · ${L('கட்டணம்', 'fare')} ${money(b.bill.distanceFare)} · ${L('காத்திருப்பு', 'waiting')} ${money(b.bill.waitingCharge)} · ${L('சுங்கம்', 'toll')} ${money(b.bill.toll)} · ${L('நிறுத்தம்', 'parking')} ${money(b.bill.parking)}${discountLine(b) ? '<br><span class="offer-line">' + discountLine(b) + '</span>' : ''}<br><b>${L('மொத்தம்', 'Total')} ${money(b.bill.total)}</b></p>` : ''}
    ${onlinePayHtml(b).replace('id="payOnlineBtn"','id="ctdPay"').replace('id="payOnlineMsg"','id="ctdPayMsg"')}
    <div class="row">${b.bill ? `<button class="ghost" id="ctdBill">⬇️ ${t('bill')}</button>` : ''}
    <button class="ghost" id="ctdRebook">🔁 ${L('மீண்டும் முன்பதிவு', 'Rebook')}</button>
    <button class="ghost" id="ctdClose">${L('மூடு', 'Close')}</button></div>`);
  const cp=m.querySelector('#ctdPay'); if(cp) cp.onclick=()=>payTripOnline(b,m.querySelector('#ctdPayMsg'),cp);
  const bb = m.querySelector('#ctdBill'); if (bb) bb.onclick = () => downloadBill(b, 'customer');
  m.querySelector('#ctdClose').onclick = () => m.remove();
  m.querySelector('#ctdRebook').onclick = () => { m.remove(); custMenuOpen = false; custMenuSection = '';
    const d = $('#custDrawer'); if (d) d.classList.remove('open');
    const pk = $('#pickup'), dr = $('#drop'); if (pk) pk.value = b.pickup; if (dr) dr.value = b.drop;
    pickupPos = validDraftPos({ lat: b.pickupLat, lng: b.pickupLng }) ? { lat: Number(b.pickupLat), lng: Number(b.pickupLng) } : null;
    pickupPosText = pickupPos ? String(b.pickup || '').trim() : '';
    dropPos = validDraftPos({ lat: b.dropLat, lng: b.dropLng }) ? { lat: Number(b.dropLat), lng: Number(b.dropLng) } : null;
    dropPosText = dropPos ? String(b.drop || '').trim() : '';
    invalidateEstimate(); estKm = null; bookingDraftSave(); window.scrollTo(0, 0); updateFare(); }; // rebook into draft
}
async function loadCustProfile() {
  const box = $('#custProfileBox'); if (!box) return;
  const cap = ytSessionCapture('customer');
  try {
    const me = await api('/api/me', {}, 'customer');
    if (!ytSessionStill('customer', cap) || $('#custProfileBox') !== box) return;
    if (!ytIdentityMatches('customer', (me.profile || me)?.phone)) { handleStorageAccountChange(null); return; }
    custProfile = me.profile || me;
    ytSetIdentity('customer', custProfile.phone || '');
    const places = Array.isArray(custProfile.savedPlaces) ? custProfile.savedPlaces : [];
    const home = places.find(x => x.label === 'Home')?.address || '';
    const work = places.find(x => x.label === 'Work')?.address || '';
    box.innerHTML = `
      <div class="driver-row">${safeImgSrc(custProfile.photo) ? `<img class="avatar" src="${imgSrcAttr(custProfile.photo)}">` : `<span class="avatar avatar-initial">${esc((custProfile.name || 'Y').trim().charAt(0).toUpperCase())}</span>`}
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
      const pk = $('#pickup'); if (pk) pk.value = btn.dataset.addr; pickupPos = null; pickupPosText = ''; invalidateEstimate(); estKm = null; bookingDraftSave(); window.scrollTo(0, 0); updateFare(); });
    $('#custProfileSave').onclick = async e => {
      const btn = e.currentTarget, msg = $('#custProfileMsg');
      if ($('#custNewPass').value && newPasswordBad($('#custNewPass').value, 6)) { msg.textContent = '⚠️ ' + newPasswordMsg(6); return; } // final57 spaces-only
      btn.disabled = true;
      try {
        const savedPlaces = [];
        if ($('#custHome').value.trim()) savedPlaces.push({ label: 'Home', address: $('#custHome').value.trim() });
        if ($('#custWork').value.trim()) savedPlaces.push({ label: 'Work', address: $('#custWork').value.trim() });
        const photoData = await fileToDataUrl($('#custPhoto'));
        if (!ytSessionStill('customer', cap)) return;
        const r = await api('/api/customer/profile-update', { body: {
          name: $('#custName').value.trim(), email: $('#custEmail').value.trim(),
          photo: photoData, savedPlaces,
          currentPassword: $('#custCurPass').value, newPassword: $('#custNewPass').value } }, 'customer');
        if (!ytSessionStill('customer', cap)) return;
        custProfile = r.profile || custProfile;
        store.set('yt_cust_name', custProfile.name || ''); store.set('yt_cust_phone', custProfile.phone || ''); try { if (ytTabSigs) ytTabSigs.customer = ytSessionSig('customer'); } catch {}
        msg.textContent = L('✅ சுயவிவரம் சேமிக்கப்பட்டது', '✅ Profile saved');
        loadCustProfile();
      } catch (err) { if (ytSessionStill('customer', cap) && msg && msg.isConnected) msg.textContent = '⚠️ ' + err.message; }
      finally { btn.disabled = false; }
    };
  } catch (e) {
    if (!ytSessionStill('customer', cap)) return;
    if (e.status === 401) { cleanupRole('customer'); if (view === 'book') renderBook(); }
    else if ($('#custProfileBox') === box) box.innerHTML = '<p class="muted">⚠️ ' + esc(e.message) + '</p>';
  }
}
async function loadMyTrips() {
  const box = $('#myTrips'); if (!box || !hasSession('customer')) return;
  const cap = ytSessionCapture('customer');
  try {
    const r = await api('/api/my-bookings', {}, 'customer');
    if (!ytSessionStill('customer', cap)) return; // no redraw/cache/thanks after logout/switch
    r.bookings = (r.bookings || []).filter(b => b.status !== 'deleted'); // final69 was comment-swallowed
    r.bookings.forEach(b => payConfirmingReconcile(b)); // final59 server resolves confirming
    if (!r.bookings.length) { box.innerHTML = `<p class="muted">${L('இன்னும் பயணம் இல்லை', 'No trips yet')}</p>`; hideActiveBooking(); ytBoundCacheDel('yt_track'); return; }
    const ACTIVE = ['waiting', 'offered', 'accepted', 'reached', 'odo_saved', 'started'];
    box.innerHTML = r.bookings.map(b => `<div class="card"><p class="route-big"><span class="pill dark">${statusLabel(b.status)}</span> <span class="pill">${tripLabel(b)}</span><br>🟢 ${esc(b.pickup)}<br>🔴 ${esc(b.drop)}</p>
      <p class="muted">${fmtDate(b.completedAt || b.cancelledAt || b.createdAt)} IST · ${L('குறியீடு', 'Code')} ${esc(b.code)}${b.bill ? ' · ' + num(b.bill.km) + ' km · <b>' + money(b.bill.total) + '</b>' : ''}${b.rating ? ' · ⭐' + num(b.rating) : ''}${b.driver?.name && !ACTIVE.includes(b.status) ? '<br>🧑‍✈️ ' + esc(b.driver.name) : ''}${discountLine(b) ? '<br><span class="offer-line">' + discountLine(b) + '</span>' : ''}${emptyLine(b) ? '<br>' + emptyLine(b) : ''}</p>
      <div class="row">${ACTIVE.includes(b.status) ? `<button class="ghost myTrack" data-phone="${esc(b.phone)}" data-code="${esc(b.code)}">🚕 ${t('track')}</button>` : `<button class="ghost myDetail" data-id="${idAttr(b.id)}">👁 ${L('விவரம் பார்', 'View detail')}</button>`}
      ${isTripPaid(b) ? `<span class="pill">${L('✅ ஆன்லைனில் செலுத்தியாச்சு','✅ Paid online')}</span>` : payConfirmingHas(b.id) ? `<span class="pill">${L('⏳ கட்டணம் உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள்','⏳ Paym
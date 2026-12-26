gory);
    pickupPos = (draft.pickup && validDraftPos(draft.pickupPos)) ? draft.pickupPos : null;
    pickupPosText = pickupPos ? draft.pickup.trim() : '';
    dropPos = (draft.drop && validDraftPos(draft.dropPos)) ? draft.dropPos : null;
    dropPosText = dropPos ? draft.drop.trim() : '';
  } else { pickupPos = null; dropPos = null; pickupPosText = ''; dropPosText = ''; }
  estKm = null; routeApprox = false; // estimate always recomputed, never restored
  app.innerHTML = `<div id="map" class="hero-map"></div>` + `<div class="card sheet"><div class="grab"></div>
    <div class="top-row"><button class="burger" id="custBurger" aria-label="${L('பட்டியல்', 'Menu')}">☰</button>
    <div class="grow"><h2 class="hero-title">${L('எங்கே போக வேண்டும்?', 'Where to?')}</h2><p class="hero-sub">${L('கரூரில் நம்பகமான வாகனம் — உடனே முன்பதிவு செய்யுங்கள்', 'Reliable cabs in Karur — book in seconds')}</p>
    <div class="hero-chips" aria-hidden="true"><span>📍 ${L('நேரடி வாகன இடம்', 'Live cab location')}</span><span>🤖 ${L('AI பயண ஒதுக்கீடு', 'AI trip assign')}</span><span>🗣️ தமிழ் + English</span></div></div></div>
    <div class="card active-trip" id="activeBooking" hidden><h3>📍 ${L('உங்கள் வாகனம்', 'Your cab')}</h3><div id="trackOut"></div></div>
    <button class="big loc-btn" id="allowLoc">${t('allowLoc')}</button>
    <label>${L('பயண வகையைத் தேர்ந்தெடுங்கள்', 'Choose trip type')}</label>
    <div class="segmented"><button class="${tripType==='round'?'':'ghost'} tripTypeBtn" data-trip="round" aria-pressed="${tripType==='round'}">${t('roundTrip')}</button><button class="${tripType==='drop'?'':'ghost'} tripTypeBtn" data-trip="drop" id="dropBtn" aria-pressed="${tripType==='drop'}">${t('dropTaxi')}</button></div>
    <p class="muted" id="tripTypeMsg">${L('ஒரு வழிப் பயணம்: 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும்.', 'Drop Taxi: only for trips over 50 km.')}</p>
    <div class="route-box"><div class="route-row"><span class="dot pickup-dot"></span><div class="route-field"><label>${t('pickup')}</label><div class="place-wrap"><input id="pickup" placeholder="${L('கரூர் பேருந்து நிலையம்', 'Karur bus stand')}" autocomplete="off"><div class="place-suggest" id="pickupSuggest" hidden></div></div></div></div><div class="route-line"></div><div class="route-divider"></div><div class="route-row"><span class="dot drop-dot"></span><div class="route-field"><label>${t('drop')}</label><div class="place-wrap"><input id="drop" placeholder="${L('ஈரோடு', 'Erode')}" autocomplete="off"><div class="place-suggest" id="dropSuggest" hidden></div></div></div></div></div>
    <input id="name" type="hidden" value="${esc(savedName)}"><input id="phone" type="hidden" value="${esc(savedPhone)}">
    <label>${L('வாகன வகை — இந்தத் தூரத்திற்கான கட்டணம்', 'Vehicle category — fare for this distance')}</label>
    <div id="catSeg" class="cat-cards"></div>
    <label>${t('when')} <span class="muted">(${L('விருப்பம் — இப்போது என்றால் காலியாக விடுங்கள்', 'optional — leave empty for now')})</span></label><input id="when" type="datetime-local">
    <div class="fare-bar"><p class="fare" id="fareBox"></p></div>
    <button class="big yellow" id="bookBtn">🚕 ${t('book')}</button>
    <p class="muted msg" id="bookMsg"></p></div>` + customerApkCard() + `
    <div class="drawer-wrap${custMenuOpen ? ' open' : ''}" id="custDrawer"><div class="drawer-backdrop" id="custBackdrop"></div>
    <aside class="drawer" aria-label="${L('பட்டியல்', 'Menu')}">
      <div class="drawer-head">${safeImgSrc(custProfile?.photo) ? `<img class="avatar" src="${imgSrcAttr(custProfile.photo)}">` : `<span class="avatar" style="display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:900;background:var(--yellow)">${esc((savedName || 'Y').trim().charAt(0).toUpperCase())}</span>`}
      <div class="grow"><b>${esc(savedName)}</b><span class="muted">${esc(savedPhone)}</span></div>
      <button class="drawer-close" id="custDrawerClose" aria-label="${L('மூடு', 'Close')}">✕</button></div>
      <div class="menu-actions">
        <button type="button" class="ghost cust-menu-item" id="custMyTripsBtn" aria-expanded="${custMenuSection==='trips'}"><span class="menu-ico">🚖</span><span class="menu-label-text">${L('என் பயணங்கள்', 'My Trips')}</span> <i>›</i></button>
        <button type="button" class="ghost cust-menu-item" id="custProfileBtn" aria-expanded="${custMenuSection==='profile'}"><span class="menu-ico">👤</span><span class="menu-label-text">${L('சுயவிவரம் திருத்து', 'Edit profile')}</span> <i>›</i></button>
      </div>
      <section id="custPanelTrips"${custMenuSection==='trips'?'':' hidden'}>
        <button type="button" class="ghost cust-back">← ${L('பின்', 'Back')}</button>
        <h3><span class="menu-ico">🚖</span><span class="menu-label-text">${L('என் பயணங்கள்', 'My Trips')}</span></h3>
        <div id="myTrips"><p class="muted">…</p></div>
      </section>
      <section id="custPanelProfile"${custMenuSection==='profile'?'':' hidden'}>
        <button type="button" class="ghost cust-back">← ${L('பின்', 'Back')}</button>
        <h3><span class="menu-ico">👤</span><span class="menu-label-text">${L('சுயவிவரம் திருத்து', 'Edit profile')}</span></h3>
        <div id="custProfileBox"><p class="muted">…</p></div>
      </section>
      <div class="menu-label">${L('கணக்கு', 'Account')}</div>
      <div class="menu-actions"><button class="ghost" id="logout">🚪 ${t('logout')}</button></div>
    </aside></div>`;
  initMap(myPos);
  loadMyTrips();
  { // visually restore the draft into the fresh inputs (every render)
    if (draft) { draftRestored = true;
      if (draft.pickup) $('#pickup').value = draft.pickup;
      if (draft.drop) $('#drop').value = draft.drop;
      if (draft.when) $('#when').value = draft.when;
      if (draft.pickup || draft.drop) $('#bookMsg').textContent = L('📝 சேமித்த விவரம் வந்தது — இது இன்னும் முன்பதிவு ஆகவில்லை. இணையம் இருந்தால் முன்பதிவு அழுத்துங்கள்.',
        '📝 Saved draft restored — this is not booked yet. Tap Book when online.');
      if (draft.pickup && draft.drop) setTimeout(() => { try { updateFare(); } catch {} }, 0); // refresh estimate
    }
    syncTripTypeBtns(); // toggle class + aria-pressed match restored tripType
    { const whenEl = $('#when'); // final64 past date-times not selectable
      if (whenEl) { const n = new Date(); whenEl.min = new Date(n.getTime() - n.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
        whenEl.addEventListener('change', () => { const code = bookingInputError({ when: whenEl.value });
          if (code) $('#bookMsg').textContent = bookingInputMsg(code); }); } }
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
  $('#allowLoc').onclick = () => getLocation(async pos => {
    pickupPos = { lat: num(pos.lat), lng: num(pos.lng) }; pickupPosText = '';
    $('#pickup').value = ''; // old typed place must not pair with GPS coords
    invalidateEstimate(); estKm = null; setMarker('pickup', pickupPos, t('pickup')); if (dropPos) refreshMapSize(true); else if (map) map.setView([pickupPos.lat, pickupPos.lng], 15);
    try { const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&accept-language=${encodeURIComponent(lang)}&lat=${num(pos.lat)}&lon=${num(pos.lng)}`); const j = await r.json();
      if (j.display_name) { $('#pickup').value = j.display_name.split(',').slice(0, 3).join(','); pickupPosText = $('#pickup').value.trim(); } } catch {}
    bookingDraftSave(); // GPS pickup: saves coords only when reverse text bound them
    updateFare();
  });
  document.querySelectorAll('.tripTypeBtn').forEach(btn => btn.onclick = () => {
    if (btn.dataset.trip === 'drop' && estKm && estKm <= (settings.dropMinKm || 50)) { showModal(`<h3>${t('dropTaxi')}</h3><p>${L(`ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். இந்தப் பயணம் ${estKm.toFixed(1)} km — சென்று திரும்பும் பயணத்தைத் தேர்ந்தெடுங்கள்.`, `Drop Taxi is only for trips over 50 km. This trip is ${estKm.toFixed(1)} km — choose Round Trip.`)}</p>`); return; }
    tripType = btn.dataset.trip; syncTripTypeBtns(); invalidateEstimate(); bookingDraftSave(); refreshEstimate(); }); // trip-type in draft
  renderCatCards();
  wirePlaceAutocomplete('pickup'); wirePlaceAutocomplete('drop');
  const upd = () => updateFare();
  $('#pickup').onchange = upd; $('#drop').onchange = upd;
  $('#bookBtn').onclick = async (ev) => { const bb = ev.currentTarget; if (bb.disabled) return; bb.disabled = true; window.__ytBusyPaymentBooking = true; try {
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
    try {
      const r = await api('/api/book', { body: { pickup: pickupText, drop: dropText, name: $('#name').value, phone: $('#phone').value, when: $('#when').value, tripType, vehicleCategory, pickupLat: num(pickupPos.lat), pickupLng: num(pickupPos.lng), dropLat: num(dropPos.lat), dropLng: num(dropPos.lng), estKm: tripKm() } }, 'customer');
      store.del('yt_booking_draft'); // booked for real now — draft gone
      localStorage.setItem('yt_track', JSON.stringify({ phone: $('#phone').value, code: r.booking.code }));
      $('#bookMsg').innerHTML = `✅ ${L('முன்பதிவு முடிந்தது! குறியீடு', 'Booked! Code')}: <b>${esc(r.booking.code)}</b> — ${L('மேலே உங்கள் வாகனம் நேரடியாகத் தெரியும்.', 'Your cab is shown live above.')}`;
      await showTrackedBooking($('#phone').value, r.booking.code, true);
      loadMyTrips();
    } catch (e) {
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
    } catch (e) { alert(e.message); } finally { bb.disabled = false; window.__ytBusyPaymentBooking = false; }
  };
  $('#logout').onclick = () => logoutRole('customer', renderBook); // final59 shared cleanup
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
  try {
    const me = await api('/api/me', {}, 'customer');
    custProfile = me.profile || me;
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
      <label>${L('புதிய கடவுச்சொல் (குறைந்தது 6 எழுத்துகள்)', 'New password (at least 6 characters)')}</label><input id="custNewPass" type="password" autocom
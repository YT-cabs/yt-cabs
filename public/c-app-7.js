 இது முன்பதிவு அல்ல. இணையம் வந்ததும் மீண்டும் முன்பதிவு அழுத்துங்கள்.',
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
        const r = await api('/api/customer/profile-update', { body: {
          name: $('#custName').value.trim(), email: $('#custEmail').value.trim(),
          photo: await fileToDataUrl($('#custPhoto')), savedPlaces,
          currentPassword: $('#custCurPass').value, newPassword: $('#custNewPass').value } }, 'customer');
        custProfile = r.profile || custProfile;
        store.set('yt_cust_name', custProfile.name || ''); store.set('yt_cust_phone', custProfile.phone || ''); try { if (ytTabSigs) ytTabSigs.customer = ytSessionSig('customer'); } catch {}
        msg.textContent = L('✅ சுயவிவரம் சேமிக்கப்பட்டது', '✅ Profile saved');
        loadCustProfile();
      } catch (err) { msg.textContent = '⚠️ ' + err.message; }
      finally { btn.disabled = false; }
    };
  } catch (e) {
    if (e.status === 401) { cleanupRole('customer'); if (view === 'book') renderBook(); }
    else box.innerHTML = '<p class="muted">⚠️ ' + esc(e.message) + '</p>';
  }
}
async function loadMyTrips() {
  const box = $('#myTrips'); if (!box) return;
  try {
    const r = await api('/api/my-bookings', {}, 'customer'); r.bookings = (r.bookings || []).filter(b => b.status !== 'deleted'); r.bookings.forEach(b => payConfirmingReconcile(b)); // final59 server resolves confirming
    if (!r.bookings.length) { box.innerHTML = `<p class="muted">${L('இன்னும் பயணம் இல்லை', 'No trips yet')}</p>`; hideActiveBooking(); store.del('yt_track'); return; }
    const ACTIVE = ['waiting', 'offered', 'accepted', 'reached', 'odo_saved', 'started'];
    box.innerHTML = r.bookings.map(b => `<div class="card"><p class="route-big"><span class="pill dark">${statusLabel(b.status)}</span> <span class="pill">${tripLabel(b)}</span><br>🟢 ${esc(b.pickup)}<br>🔴 ${esc(b.drop)}</p>
      <p class="muted">${fmtDate(b.completedAt || b.cancelledAt || b.createdAt)} IST · ${L('குறியீடு', 'Code')} ${esc(b.code)}${b.bill ? ' · ' + num(b.bill.km) + ' km · <b>' + money(b.bill.total) + '</b>' : ''}${b.rating ? ' · ⭐' + num(b.rating) : ''}${b.driver?.name && !ACTIVE.includes(b.status) ? '<br>🧑‍✈️ ' + esc(b.driver.name) : ''}${discountLine(b) ? '<br><span class="offer-line">' + discountLine(b) + '</span>' : ''}${emptyLine(b) ? '<br>' + emptyLine(b) : ''}</p>
      <div class="row">${ACTIVE.includes(b.status) ? `<button class="ghost myTrack" data-phone="${esc(b.phone)}" data-code="${esc(b.code)}">🚕 ${t('track')}</button>` : `<button class="ghost myDetail" data-id="${idAttr(b.id)}">👁 ${L('விவரம் பார்', 'View detail')}</button>`}
      ${isTripPaid(b) ? `<span class="pill">${L('✅ ஆன்லைனில் செலுத்தியாச்சு','✅ Paid online')}</span>` : payConfirmingIds.has(String(b.id)) ? `<span class="pill">${L('⏳ கட்டணம் உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள்','⏳ Payment confirming — do not pay again')}</span>` : (b.onlinePayment?.onlinePayAvailable && billTotalOk(b)) ? `<button class="big myPay" data-id="${idAttr(b.id)}">⚡ ${L('ஆன்லைனில் UPI செலுத்து','Pay Online UPI')} ${money(b.bill.total)}</button><p class="muted myPayMsg" data-id="${idAttr(b.id)}"></p>` : ''}
      ${b.bill ? `<button class="ghost myBill" data-id="${idAttr(b.id)}">⬇️ ${t('bill')}</button>` : ''}
      ${!ACTIVE.includes(b.status) ? `<button class="ghost myRebook" data-id="${idAttr(b.id)}">🔁 ${L('மீண்டும் முன்பதிவு', 'Rebook')}</button>` : ''}
      ${cancellable(b) ? `<button class="danger myCancel" data-id="${idAttr(b.id)}">❌ ${L('முன்பதிவை ரத்து செய்', 'Cancel booking')}</button>` : ''}</div></div>`).join('');
    box.querySelectorAll('.myTrack').forEach(btn => btn.onclick = () => { custMenuOpen = false; const d = $('#custDrawer'); if (d) d.classList.remove('open'); showTrackedBooking(btn.dataset.phone, btn.dataset.code, true); });
    box.querySelectorAll('.myPay').forEach(btn => btn.onclick = () => { const b=r.bookings.find(x=>String(x.id)===String(btn.dataset.id)); if(b) payTripOnline(b, box.querySelector('.myPayMsg[data-id="'+btn.dataset.id+'"]'), btn); });
    box.querySelectorAll('.myBill').forEach(btn => btn.onclick = () => downloadBill(r.bookings.find(x => String(x.id) === String(btn.dataset.id)), 'customer'));
    box.querySelectorAll('.myCancel').forEach(btn => btn.onclick = () => cancelBooking(r.bookings.find(x => String(x.id) === String(btn.dataset.id))));
    box.querySelectorAll('.myDetail').forEach(btn => btn.onclick = () => { const b = r.bookings.find(x => String(x.id) === String(btn.dataset.id)); if (b) custTripDetail(b); });
    box.querySelectorAll('.myRebook').forEach(btn => btn.onclick = () => { const b = r.bookings.find(x => String(x.id) === String(btn.dataset.id)); if (!b) return;
      custMenuOpen = false; custMenuSection = ''; const d = $('#custDrawer'); if (d) d.classList.remove('open');
      const pk = $('#pickup'), dr = $('#drop'); if (pk) pk.value = b.pickup; if (dr) dr.value = b.drop;
      pickupPos = validDraftPos({ lat: b.pickupLat, lng: b.pickupLng }) ? { lat: Number(b.pickupLat), lng: Number(b.pickupLng) } : null;
      pickupPosText = pickupPos ? String(b.pickup || '').trim() : '';
      dropPos = validDraftPos({ lat: b.dropLat, lng: b.dropLng }) ? { lat: Number(b.dropLat), lng: Number(b.dropLng) } : null;
      dropPosText = dropPos ? String(b.drop || '').trim() : '';
      invalidateEstimate(); estKm = null; bookingDraftSave(); window.scrollTo(0, 0); updateFare(); }); // final59 rebook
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
    if (e.status === 401) { cleanupRole('customer'); if (view === 'book') renderBook(); }
    else box.innerHTML = '<p class="muted">' + esc(e.message) + '</p>';
  }
}
let fareSeq = 0; // final57: only the latest updateFare may set estKm/render
async function updateFare() {
  const seq = ++fareSeq;
  invalidateEstimate(); // final59 place/pair change: old fare never stays
  const pRaw = $('#pickup')?.value, dRaw = $('#drop')?.value;
  const p = String(pRaw || '').trim(), d = String(dRaw || '').trim();
  if (!p || !d) { // empty/whitespace text: that side's coords are stale, drop them
    if (!p) { pickupPos = null; pickupPosText = ''; }
    if (!d) { dropPos = null; dropPosText = ''; }
    estKm = null; return;
  }
  const still = () => seq === fareSeq && $('#pickup')?.value === pRaw && $('#drop')?.value === dRaw;
  // Reuse coords ONLY when bound to this exact text; otherwise re-geocode.
  let pp = (pickupPos && pickupPosText === p) ? pickupPos : null;
  let dp = (dropPos && dropPosText === d) ? dropPos : null;
  if (!pp) { pp = await geocode(p); if (!still()) return; pickupPos = pp; pickupPosText = pp ? p : ''; }
  if (!dp) { dp = await geocode(d); if (!still()) return; dropPos = dp; dropPosText = dp ? d : ''; }
  if (!pp || !dp) { if (still()) { estKm = null; invalidateEstimate(L('📍 இடம் கிடைக்கவில்லை — பட்டியலில் இருந்து இடத்தைத் தேர்ந்தெடுங்கள்', '📍 Place not found — choose a place from the list')); } return; }
  if (!still()) return;
  pickupPos = pp; pickupPosText = p; dropPos = dp; dropPosText = d;
  if (bookingInputError({ pickupText: p, dropText: d, pickupPos: pp, dropPos: dp }) === 'same') {
    estKm = null; routeApprox = false; invalidateEstimate(bookingInputMsg('same')); return; }
  setMarker('pickup', pp, t('pickup')); setMarker('drop', dp, t('drop'));
  ensurePickupDropRoute(); refreshMapSize(true); // line + both markers visible at once
  const rt = await fetchRoute(pp, dp); const km = rt.km; routeApprox = !!rt.approx;
  // final57 race guard: a slow routeKm for an old pair must never
  // overwrite estKm/fare after the places changed (newer call owns it).
  if (!still() || pickupPos !== pp || dropPos !== dp) return;
  estKm = km;
  drawRouteLine(); refreshMapSize(true); // refit with the real road shape
  await refreshEstimate();
}
let catEstimates = null;
let catAvailability = null; // final66 last server category word (enabled/priced) survives fare invalidation
let estimateSeq = 0; // only the latest estimate may render
// INVALIDATE-ESTIMATE-START (extracted by offline tests)
// final59 central stale-fare invalidation: typing / place change /
// rebook / failure / offline all go through here. Clears fare box,
// category fares and lastEstimate, bumps estimateSeq so any in-flight
// response for the old trip can never repaint.
function invalidateEstimate(message) {
  estimateSeq++;
  lastEstimate = null;
  catEstimates = null; // fares stale; catAvailability kept so a server-disabled/unpriced Mini/SUV never resurrects priced from stale settings
  const box = $('#fareBox');
  if (box) box.textContent = message || '';
  renderCatCards();
}
// INVALIDATE-ESTIMATE-END
function renderCatCards() {
  const box = $('#catSeg'); if (!box) return;
  // final62: before any estimate, settings categories show a priced
  // Mini/SUV first5Fare/enabled. final65: once a server estimate has
  // arrived it is AUTHORITATIVE — a category the server disabled or
  // left unpriced must stay "Price not available" + disabled, never
  // resurrected priced/selectable from stale settings/cache by an
  // OR-merge. (Settings arrival invalidates the estimate and
  // re-estimates, so the latest server word is what renders.)
  const merged = sanitizeCategories(settings.categories);
  const catSource = catEstimates || (typeof catAvailability !== 'undefined' ? catAvailability : null);
  if (catSource) {
    for (const ec of sanitizeCategories(catSource)) {
      const m = merged.find(c => c.id === ec.id);
      if (ec.id === 'sedan') { m.enabled = true; m.fare = catEstimates ? ec.fare : null; m.first5Fare = 100; }
      else {
        m.enabled = ec.enabled;
        // final66 availability-only (fare invalidated): no stale trip
        // fare, disabled/unpriced stays Price not available.
        m.fare = catEstimates && ec.enabled ? ec.fare : null;
        m.first5Fare = ec.enabled ? ec.first5Fare : null;
      }
    }
  }
  const cats = merged;
  if (!cats.some(c => c.id === vehicleCategory && c.enabled && (c.fare != null || c.first5Fare != null || c.id === 'sedan'))) vehicleCategory = 'sedan';
  box.innerHTML = cats.map(c => {
    // final59: Sedan shows its first-5km price before any estimate;
    // Mini/SUV stay "Price not available" + disabled until priced.
    const priced = c.enabled && (c.fare != null || c.first5Fare != null || c.id === 'sedan');
    const fare = c.fare != null && c.enabled ? money(c.fare)
      : c.enabled && (c.first5Fare != null || c.id === 'sedan') ? money(c.id === 'sedan' ? 100 : c.first5Fare) + ' · ' + L('முதல் 5 km', 'First 5 km')
      : L('விலை இல்லை','Price not available');
    const inner = `<span class="cat-main"><b>${carTypeLabel(c.name)}</b><span class="muted">${num(c.seats)} ${L('இருக்கை','seater')}</span></span><b class="cat-fare">${fare}</b>`;
    return priced
      ? `<button type="button" class="cat-card catBtn ${vehicleCategory === c.id ? 'on' : ''}" data-cat="${idAttr(c.id)}" aria-pressed="${vehicleCategory === c.id}">${inner}</button>`
      : `<button type="button" class="cat-card disabled" disabled aria-disabled="true">${inner}</button>`;
  }).join('');
  box.querySelectorAll('.catBtn').forEach(btn => btn.onclick = () => { const id = catId(btn.dataset.cat); if (!id) return; vehicleCategory = id; invalidateEstimate(); bookingDraftSave(); refreshEstimate(); });
}
async function refreshEstimate() {
  const seq = ++estimateSeq;
  if (!estKm) return;
  if (!navigator.onLine) { // final59 stale fare out; only the fixed first-5km fare is known offline
    invalidateEstimate((tripType === 'round' && tripKm() <= 5)
      ? `${t('roundTrip')} · ${tripKm().toFixed(1)} km · ${money(settings.first5Fare || 100)}`
      : L('📴 கட்
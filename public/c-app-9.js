ent confirming — do not pay again')}</span>` : (b.onlinePayment?.onlinePayAvailable && billTotalOk(b)) ? `<button class="big myPay" data-id="${idAttr(b.id)}">⚡ ${L('ஆன்லைனில் UPI செலுத்து','Pay Online UPI')} ${money(b.bill.total)}</button><p class="muted myPayMsg" data-id="${idAttr(b.id)}"></p>` : ''}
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
    if (!selected) { const recentDone = r.bookings.find(b => b.status === 'completed' && b.bill); if (recentDone && ytSessionStill('customer', cap)) maybeShowTripThanks(recentDone); }
    if (!ytSessionStill('customer', cap)) return;
    if (selected) await showTrackedBooking(selected.phone, selected.code);
    else if (ytSessionStill('customer', cap)) { hideActiveBooking(); ytBoundCacheDel('yt_track'); removeMarker('cab'); }
  } catch (e) {
    if (!ytSessionStill('customer', cap)) return;
    if (e.status === 401) { cleanupRole('customer'); if (view === 'book') renderBook(); }
    else if ($('#myTrips') === box) box.innerHTML = '<p class="muted">' + esc(e.message) + '</p>';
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
  const fareCap = ytSessionCapture('customer');
  const still = () => seq === fareSeq && (ytSessionGen.customer || 0) === fareCap.gen && ytSessionSig('customer') === fareCap.sig && $('#pickup')?.value === pRaw && $('#drop')?.value === dRaw;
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
let catAvailability = null; let catAvailabilityAt = 0; let settingsFresh = false; // final71 availability TTL + cache never prices Mini/SUV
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
  if (typeof settingsFresh !== 'undefined' && !settingsFresh) for (const c of merged) if (c.id !== 'sedan') { c.enabled = false; c.fare = null; c.first5Fare = null; } // final71 stale cache never shows priced Mini/SUV
  const catSource = catEstimates || (typeof catAvailability !== 'undefined' && catAvailability && (typeof catAvailabilityAt === 'undefined' || Date.now() - catAvailabilityAt < 300000) ? catAvailability : null); // final71 5-min TTL
  if (catSource) {
    for (const ec of sanitizeCategories(catSource)) {
      const m = merged.find(c => c.id === ec.id);
      if (ec.id === 'sedan') { m.enabled = true; m.fare = catEstimates ? ec.fare : null; m.first5Fare = 100; }
      else {
        m.enabled = ec.enabled;
        // final66 availability-only (fare invalidated): no stale trip
        // fare, disabled/unpriced stays Price not available.
        m.fare = catEstimates && ec.enabled ? ec.fare : null;
        m.first5Fare = !ec.enabled ? null : catEstimates ? (ec.fare != null ? (ec.first5Fare ?? m.first5Fare) : null) : (ec.first5Fare ?? m.first5Fare); // final71 availability keeps settings first5; server-unpriced estimate stays unpriced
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
      : L('📴 கட்டணம் தெரிய இணையம் வேணும்', '📴 Internet needed to see the fare'));
    return; }
  const reqKm = tripKm(), reqType = tripType, reqCat = vehicleCategory;
  const estCap = ytSessionCapture('customer'); // final68
  let est;
  try {
    est = await api('/api/estimate?km=' + reqKm.toFixed(2) + '&tripType=' + reqType + '&vehicleCategory=' + reqCat + (pickupPos ? '&pickupLat=' + num(pickupPos.lat) + '&pickupLng=' + num(pickupPos.lng) : ''));
  } catch (e) {
    if (seq !== estimateSeq || (ytSessionGen.customer || 0) !== estCap.gen || ytSessionSig('customer') !== estCap.sig) return; // stale failure / logout-switch
    // Drop Taxi ineligible answers 400 (not dropEligible:false): switch
    // to Round Trip and re-estimate instead of a dead fare box.
    if (e.status === 400 && reqType === 'drop' && tripType === 'drop'
      && (estKm <= (settings.dropMinKm || 50) || /drop/i.test(String(e.code || '') + ' ' + String(e.message || '')))) {
      tripType = 'round';
      syncTripTypeBtns();
      bookingDraftSave();
      showModal(`<h3>${t('dropTaxi')}</h3><p>${esc(e.message || L('ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். சென்று திரும்பும் பயணத்தைத் தேர்ந்தெடுங்கள்.', 'Drop Taxi is only for trips over 50 km. Choose Round Trip.'))}</p>`);
      return refreshEstimate();
    }
    invalidateEstimate(L('📴 கட்டணம் வரவில்லை — மீண்டும் முயலுங்கள்', '📴 Fare could not load — please retry'));
    return;
  }
  if (seq !== estimateSeq || (ytSessionGen.customer || 0) !== estCap.gen || ytSessionSig('customer') !== estCap.sig || reqKm !== tripKm() || reqType !== tripType || reqCat !== vehicleCategory) return; // final57/68 stale response
  lastEstimate = est;
  if (est.categories) { catEstimates = sanitizeCategories(est.categories); catAvailability = catEstimates; catAvailabilityAt = Date.now(); renderCatCards(); } else { catEstimates = null; renderCatCards(); } // final71 no stale fares
  if (est.emptyFreeKm != null && Number.isFinite(Number(est.emptyFreeKm))) settings.emptyFreeKm = Number(est.emptyFreeKm); // numeric only, never raw server value
  const dropBtn = $('#dropBtn');
  if (dropBtn) { const okDrop = estKm > (settings.dropMinKm || 50); dropBtn.disabled = !okDrop; dropBtn.style.opacity = okDrop ? '' : '0.45'; }
  if (tripType === 'drop' && est.dropEligible === false) {
    tripType = 'round';
    syncTripTypeBtns();
    bookingDraftSave();
    showModal(`<h3>${t('dropTaxi')}</h3><p>${esc(est.message || L('ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். சென்று திரும்பும் பயணத்தைத் தேர்ந்தெடுங்கள்.', 'Drop Taxi is only for trips over 50 km. Choose Round Trip.'))}</p>`);
    return refreshEstimate();
  }
  const box = $('#fareBox');
  const estFare = Number(est.fare);
  const fareTxt = Number.isFinite(estFare) && estFare > 0 ? money(estFare) : L('விலை இல்லை', 'Price not available'); // final66 null fare never Rs0
  if (box) box.innerHTML = `${tripType === 'drop' ? t('dropTaxi') : t('roundTrip')} · ${routeApprox ? L('சுமார் ', 'approx. ') : ''}${num(tripKm()).toFixed(1)} km · ${fareTxt} <button type="button" class="info" id="fareInfo" aria-label="${L('கட்டண விவரம்', 'Fare details')}">i</button>`;
  const fi = $('#fareInfo'); if (fi) fi.onclick = fareInfo;
}

// ---------- live cab on the Book page (no separate Track tab) ----------
function hideActiveBooking() {
  const cc = document.getElementById('custNavChip'); if (cc) cc.remove();
  trackBooking = null;
  const box = $('#activeBooking');
  if (box) box.hidden = true;
}
// final57: Admin-deleted trip must vanish everywhere at once and never
// resurrect from cache/poll/localStorage.
function purgeDeletedBooking(id) {
  if (adminState) { adminState.bookings = (adminState.bookings || []).filter(b => String(b.id) !== String(id)); adminState.sos = (adminState.sos || []).filter(b => String(b.id) !== String(id)); }
  if (driverState) { driverState.done = (driverState.done || []).filter(b => String(b.id) !== String(id)); driverState.cancelled = (driverState.cancelled || []).filter(b => String(b.id) !== String(id)); driverState.bookings = (driverState.bookings || []).filter(b => String(b.id) !== String(id)); if (String(driverState.active?.id) === String(id)) driverState.active = null; if (String(driverState.offer?.id) === String(id)) driverState.offer = null; }
  if (trackBooking && String(trackBooking.id) === String(id)) { hideActiveBooking(); ytBoundCacheDel('yt_track'); removeMarker('cab'); }
  if (String(adminBookingDetailId) === String(id)) adminBookingDetailId = '';
}
async function showTrackedBooking(phone, code, scroll = false) {
  const box = $('#activeBooking'), out = $('#trackOut');
  if (!box || !out || !phone || !code || !hasSession('customer')) return;
  const cap = ytSessionCapture('customer');
  box.hidden = false;
  if (!trackBooking || trackBooking.code !== code) out.innerHTML = `<p class="muted">${L('வாகன விவரம் வருகிறது…', 'Loading cab details…')}</p>`;
  try {
    const r = await api('/api/lookup', { body: { phone, code } }, 'customer');
    if (!ytSessionStill('customer', cap)) return; // no track cache/draw/thanks after logout/switch
    trackBooking = r.booking;
    if (!['waiting', 'offered', 'accepted', 'reached', 'odo_saved', 'started'].includes(trackBooking.status)) {
      const done = trackBooking; hideActiveBooking(); ytBoundCacheDel('yt_track'); removeMarker('cab');
      maybeShowTripThanks(done); return;
    }
    ytBoundCacheSet('yt_track', 'customer', JSON.stringify({ phone: trackBooking.phone, code: trackBooking.code }));
    drawTrack();
    if (scroll) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) {
    if (!ytSessionStill('customer', cap)) return;
    if (e.status === 404) { hideActiveBooking(); ytBoundCacheDel('yt_track'); removeMarker('cab'); loadMyTrips(); } // final57 deleted
    else if (e.status === 401) { cleanupRole('customer'); if (view === 'book') renderBook(); }
    else if ($('#trackOut') === out) out.innerHTML = '<p class="muted">' + esc(e.message) + '</p>';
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
}[s] || esc(s ?? '')); // final59 statusLabel escaped fallback; callers must not esc() again
const driverFreshOnMap = d => !!(d && d.online && d.lat != null && d.lng != null && d.locAt && (Date.now() - d.locAt) <= 30000); // final23: stale >30s off map
function drawTrack() {
  if (view !== 'book') return; // final59 track markers/chip belong to Book only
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
  { // final42 customer compact chip INSIDE map top: cab remaining km + ETA
    const toDropC = b.status === 'started';
    const destC = toDropC ? (b.dropLat != null ? { lat: +b.dropLat, lng: +b.dropLng } : null) : (b.pickupLat != null ? { lat: +b.pickupLat, lng: +b.pickupLng } : null);
    let chip = document.getElementById('custNavChip');
    if (d && d.lat != null && destC && ['accepted','reached','odo_saved','started'].includes(b.status)) {
      const ckm = havKm({ lat: d.lat, lng: d.lng }, destC) * 1.3;
      const cmin = Math.max(1, Math.round(ckm / 30 * 60));
      if (!chip) { chip = document.createElement('div'); chip.id = 'custNavChip'; }
      const mm = document.getElementById('map');
      if (mm && chip.parentNode !== mm) mm.appendChild(chip);
      chip.setAttribute('style', mm ? 'position:absolute;left:56px;right:8px;top:8px;z-index:1100;pointer-events:none;background:rgba(17,17,17,.94);color:#fff;border:1.5px solid #f5c518;border-radius:12px;padding:7px 10px;font-size:13.5px;font-weight:700;box-shadow:0 4px 16px rgba(0,0,0,.4)' : 'display:none');
      chip.textContent = '🚕 ' + (toDropC ? L('இறங்கும் இடம் மீதம் ', 'To drop ') : L('வாகனம் மீதம் ', 'Cab remaining ')) + ckm.toFixed(1) + ' km · ' + L('வரும் நேரம் சுமார் ', 'ETA ~') + cmin + ' ' + L('நிமிடம்', 'min');
    } else if (chip) chip.remove();
  }
  out.innerHTML = `<p><span class="pill">${statusLabel(b.status)}</span> <span class="pill">${tripLabel(b)}</span></p>
  <p>🟢 <b>${L('ஏறும் இடம்', 'Pickup point')}:</b> ${esc(b.pickup)}<br>🔴 <b>${L('இறங்கும் இடம்', 'Drop / end point')}:</b> ${esc(b.drop)}</p>
  <p class="muted" id="cabLiveNote"></p>${etaMin && ['offered', 'accepted', 'reached', 'odo_saved'].includes(b.status) ? `<p>⏱ ${L('வரும் நேரம் சுமார்', 'ETA ~')}${num(etaMin)} ${L('நிமிடம்', 'min')}</p>` : ''}
  ${['waiting', 'offered'].includes(b.status) ? `<p>${t('waiting')}</p>` : ''}
  ${d && ['accepted', 'reached', 'odo_saved', 'started'].includes(b.status) ? `<div class="driver-row">${safeImgSrc(d.photo) ? `<img class="avatar" src="${
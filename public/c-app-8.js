டணம் தெரிய இணையம் வேணும்', '📴 Internet needed to see the fare'));
    return; }
  const reqKm = tripKm(), reqType = tripType, reqCat = vehicleCategory;
  let est;
  try {
    est = await api('/api/estimate?km=' + reqKm.toFixed(2) + '&tripType=' + reqType + '&vehicleCategory=' + reqCat + (pickupPos ? '&pickupLat=' + num(pickupPos.lat) + '&pickupLng=' + num(pickupPos.lng) : ''));
  } catch (e) {
    if (seq !== estimateSeq) return; // stale failure: a newer estimate owns the box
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
  if (seq !== estimateSeq || reqKm !== tripKm() || reqType !== tripType || reqCat !== vehicleCategory) return; // final57 stale response
  lastEstimate = est;
  if (est.categories) { catEstimates = sanitizeCategories(est.categories); catAvailability = catEstimates; renderCatCards(); }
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
    if (e.status === 404) { hideActiveBooking(); store.del('yt_track'); removeMarker('cab'); loadMyTrips(); } // final57 deleted
    else if (e.status === 401) { cleanupRole('customer'); if (view === 'book') renderBook(); }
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
      chip.setAttribute('style', mm ? 'position:absolute;left:8px;right:8px;top:8px;z-index:1100;pointer-events:none;background:rgba(17,17,17,.94);color:#fff;border:1.5px solid #f5c518;border-radius:12px;padding:7px 10px;font-size:13.5px;font-weight:700;box-shadow:0 4px 16px rgba(0,0,0,.4)' : 'display:none');
      chip.textContent = '🚕 ' + (toDropC ? L('இறங்கும் இடம் மீதம் ', 'To drop ') : L('வாகனம் மீதம் ', 'Cab remaining ')) + ckm.toFixed(1) + ' km · ' + L('வரும் நேரம் சுமார் ', 'ETA ~') + cmin + ' ' + L('நிமிடம்', 'min');
    } else if (chip) chip.remove();
  }
  out.innerHTML = `<p><span class="pill">${statusLabel(b.status)}</span> <span class="pill">${tripLabel(b)}</span></p>
  <p>🟢 <b>${L('ஏறும் இடம்', 'Pickup point')}:</b> ${esc(b.pickup)}<br>🔴 <b>${L('இறங்கும் இடம்', 'Drop / end point')}:</b> ${esc(b.drop)}</p>
  <p class="muted" id="cabLiveNote"></p>${etaMin && ['offered', 'accepted', 'reached', 'odo_saved'].includes(b.status) ? `<p>⏱ ${L('வரும் நேரம் சுமார்', 'ETA ~')}${num(etaMin)} ${L('நிமிடம்', 'min')}</p>` : ''}
  ${['waiting', 'offered'].includes(b.status) ? `<p>${t('waiting')}</p>` : ''}
  ${d && ['accepted', 'reached', 'odo_saved', 'started'].includes(b.status) ? `<div class="driver-row">${safeImgSrc(d.photo) ? `<img class="avatar" src="${imgSrcAttr(d.photo)}">` : `<span class="avatar avatar-initial">${esc((d.name || 'Y').trim().charAt(0).toUpperCase())}</span>`}${safeImgSrc(d.vehiclePhoto) ? `<img class="avatar" src="${imgSrcAttr(d.vehiclePhoto)}" title="${L('வாகனப் படம்', 'Vehicle photo')}">` : ''}<div class="grow">
    <b style="font-size:17px">${esc(d.name)}</b> ${d.rating ? '⭐' + num(d.rating) : ''}<br><span class="muted">${esc(d.carModel)} · </span><b>${esc(d.vehicleNo)}</b></div>
    <a href="${telHref(d.phone)}"><button class="green">📞 ${L('அழை', 'Call')}</button></a></div>` : ''}
  ${b.startPin ? `<div class="card pin-card"><p><b>${L('பயணத் தொடக்கக் குறியீடு', 'Trip start code')}</b></p><p class="pin-code">${esc(b.startPin)}</p><p class="muted">${L('ஓட்டுநர் வந்ததும் இந்த 4 இலக்கக் குறியீட்டை அவரிடம் சொல்லுங்கள். இது இல்லாமல் பயணம் தொடங்காது.', 'Tell this 4-digit code to the driver when he arrives. The trip cannot start without it.')}</p></div>` : ''}
  ${gpsTripHtml(b)}
  ${!b.bill && emptyLine(b) ? `<p>${emptyLine(b)}</p>` : ''}
  ${b.bill ? `<p class="bill-total">${money(b.bill.total)}</p><p>${num(b.bill.km)} km · ${L('கட்டணம்', 'fare')} ${money(b.bill.distanceFare)} · ${L('காத்திருப்பு', 'waiting')} ${money(b.bill.waitingCharge)} · ${L('கூடுதல் தூரம்', 'empty')} ${money(b.bill.emptyCharge || 0)} · ${L('சுங்கம்', 'toll')} ${money(b.bill.toll)} · ${L('நிறுத்தம்', 'parking')} ${money(b.bill.parking)}</p>${discountLine(b) ? `<p class="offer-line">${discountLine(b)}</p>` : ''}<p class="muted">${emptyLine(b)}</p>
    ${onlinePayHtml(b).replace('id="payOnlineBtn"', 'id="payOnlineBtnTrack"').replace('id="payOnlineMsg"', 'id="payOnlineMsgTrack"')}
    <button id="billBtn">${t('bill')}</button>
    <div class="stars" id="stars">${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" class="${b.rating >= n ? 'on' : ''}">★</button>`).join('')}</div>` : ''}
  ${b.status === 'cancelled' ? `<p><b>${b.cancelReason === 'noDriver' ? L('🚕 இந்த இடத்தில் வாகனம் இல்லை — முன்பதிவு ரத்தானது. மீண்டும் முயலுங்கள்.', '🚕 Cab not available at this location — booking cancelled. Please try again.') : L('இந்த முன்பதிவு ரத்து செய்யப்பட்டது. வாகனம் வராது.', 'This booking is cancelled. The cab will not come.')}</b></p>` : ''}
  ${cancellable(b) ? `<button class="danger big" id="cancelBtn">❌ ${L('முன்பதிவை ரத்து செய்', 'Cancel booking')}</button>` : ''}
  ${['accepted', 'reached', 'odo_saved', 'started'].includes(b.status) ? `<button class="sos" id="sosBtn">🆘 ${L('அவசரம்', 'SOS')}</button>` : ''}`;
  if (b.pickupLat != null) setMarker('pickup', { lat: b.pickupLat, lng: b.pickupLng }, '🟢 ' + L('ஏறும் இடம்', 'Pickup point') + ': ' + b.pickup);
  if (b.dropLat != null) setMarker('drop', { lat: b.dropLat, lng: b.dropLng }, '🔴 ' + L('இறங்கும் இடம்', 'Drop / end point') + ': ' + b.drop);
  if (driverFreshOnMap(d) && ['offered', 'accepted', 'reached', 'odo_saved', 'started'].includes(b.status)) {
    setMarker('cab', { lat: d.lat, lng: d.lng }, '🚕 ' + L('வாகனம்', 'Cab') + ' · ' + carTypeLabel(d.carType || 'Sedan') + (d.vehicleNo ? ' · ' + d.vehicleNo : ''), { car: d.carType || 'Sedan' });
    const note = $('#cabLiveNote'); if (note) note.textContent = '🚕 ' + L('வாகன இருப்பிடம் மேலே வரைபடத்தில் நேரடியாகத் தெரிகிறது', 'Cab location is live on the map above') + (d.locAt ? ' · ' + fmtTime(d.locAt) : '');
  } else if (['accepted', 'reached', 'odo_saved', 'started'].includes(b.status)) {
    removeMarker('cab');
    const note = $('#cabLiveNote'); if (note) note.textContent = L('வாகன இருப்பிடம் இப்போது வரவில்லை — ஓட்டுநர் இயங்கி இருப்பிடம் வந்ததும் வரைபடத்தில் தெரியும்', 'Cab location not received now — it will show on the map when the driver is online with fresh location');
  } else removeMarker('cab');
  refreshMapSize(true); // fit pickup+drop+cab in view on every 5s refresh
  const bb = $('#billBtn'); if (bb) bb.onclick = () => downloadBill(b, 'customer');
  const ptb = $('#payOnlineBtnTrack'); if (ptb) ptb.onclick = () => payTripOnline(b, $('#payOnlineMsgTrack'), ptb);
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
  const still = Math.floor(num(b.gpsStillSec) / 60);
  return `<p class="gps-trip">🛰 ${L('GPS தூரமானி', 'GPS odometer')}: <b>${Number(b.gpsKm || 0).toFixed(1)} km</b> · ⏱ ${L('பயண நேரம்', 'Trip time')} <b data-trip-start="${num(b.startedAt)}">--:--</b> · ${L('காத்திருப்பு', 'Waiting')} <b>${num(b.gpsWaitMin)} ${L('நிமிடம்', 'min')}</b>${still >= 1 ? ` · ${L('இப்போது நிற்கிறது', 'stopped now')} ${still} ${L('நிமிடம்', 'min')}` : ''}</p>`;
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
// BILL-ROLE-START (extracted by offline tests)
const billShowsCommission = role => role === 'driver' || role === 'admin'; // customer NEVER
const billAudience = role => billShowsCommission(role) ? role : 'customer'; // explicit, safest default
// BILL-ROLE-END
const billDownloadInFlight = new Set(); // final59 double-tap guard
async function downloadBill(b, role) {
  if (!b || !b.bill) return;
  const audience = billAudience(role);
  const guardKey = audience + ':' + b.id;
  if (billDownloadInFlight.has(guardKey)) return;
  billDownloadInFlight.add(guardKey);
  try { await downloadBillInner(b, audience); } finally { billDownloadInFlight.delete(guardKey); }
}
async function downloadBillInner(b, audience) {
  if (!b || !b.bill) return;
  let bill = b.bill; const d = b.driver || {};
  // final57 Bill Check AI (own server): verify + auto-correct before the
  // bill is generated. Any failure here never blocks the download.
  try {
    const r = await api('/api/bill', { body: { bookingId: b.id, template: { lang, logo: true, car: 'small', footer: L('YT Cabs தேர்ந்தெடுத்ததற்கு நன்றி', 'Thank you for choosing YT Cabs') } } }, audience);
    if (r && r.bill) bill = { ...bill, ...r.bill };
    if (r && r.billCheck && !r.billCheck.ok && audience === 'admin') console.warn('Bill Check AI', r.billCheck);
  } catch (e) {
    if (e.status === 404) { // final57: deleted trip — bill is gone, never render from cache
      purgeDeletedBooking(b.id);
      alert(L('இந்தப் பயணம் நீக்கப்பட்டது — பில் இல்லை.', 'This trip was deleted — no bill.'));
      if (audience === 'admin') drawAdmin(); else if (audience === 'driver') refreshDriver(); else loadMyTrips();
      return;
    }
    // other failures (offline etc.) never block the download
  }
  if (!billShowsCommission(audience)) { bill = { ...bill }; delete bill.commission; delete bill.driverNet; delete bill.gatewayFee; } // final59
  const W = 1240, M = 80, CW = W - M * 2;
  // fare rows first so page height grows instead of overlapping footer
  const rows = [[L('பயணக் கட்டணம்', 'Trip fare') + ` (${num(bill.km)} km)`, num(bill.distanceFare)]];
  if (bill.waitingCharge || bill.waitingMin) rows.push([L('காத்திருப்புக் கட்டணம்', 'Waiting charge') + (bill.waitingMin ? ` (${num(bill.waitingMin)} ${L('நிமிடம்', 'min')})` : ''), num(bill.waitingCharge)]);
  if (bill.emptyCharge) rows.push([L('ஏறும் இடத்திற்கு வந்த தூரம்', 'Pickup empty travel') + ` (${num(bill.emptyKm).toFixed(1)} km)`, num(bill.emptyCharge)]);
  if (bill.toll) rows.push([L('சுங்கம்', 'Toll') + tollParkFlagNote({ bill }, 'toll'), num(bill.toll)]);
  if (bill.parking) rows.push([L('வாகன நிறுத்தம்', 'Parking') + tollParkFlagNote({ bill }, 'parking'), num(bill.parking)]);
  // final59 M8 canvas height from ACTUAL wrapped line counts (measured
  // with the real font/width), not a character-count guess.
  const noEmoji = t2 => String(t2 ?? '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '').replace(/\s{2,}/g, ' ').trim();
  let x = document.createElement('canvas').getContext('2d'); // measurer first
  const font = (w, s2) => { x.font = `${w} ${s2}px system-ui, -apple-system, "Segoe UI", sans-serif`; };
  const wrap 
((d.name || 'Y').trim().charAt(0).toUpperCase())}</span>`}${d.vehiclePhoto ? `<img class="avatar" src="${d.vehiclePhoto}" title="${L('வாகனப் படம்', 'Vehicle photo')}">` : ''}<div class="grow">
    <b style="font-size:17px">${esc(d.name)}</b> ${d.rating ? '⭐' + d.rating : ''}<br><span class="muted">${esc(d.carModel)} · </span><b>${esc(d.vehicleNo)}</b></div>
    <a href="tel:${esc(d.phone)}"><button class="green">📞 ${L('அழை', 'Call')}</button></a></div>` : ''}
  ${b.startPin ? `<div class="card pin-card"><p><b>${L('பயணத் தொடக்கக் குறியீடு', 'Trip start code')}</b></p><p class="pin-code">${esc(b.startPin)}</p><p class="muted">${L('ஓட்டுநர் வந்ததும் இந்த 4 இலக்கக் குறியீட்டை அவரிடம் சொல்லுங்கள். இது இல்லாமல் பயணம் தொடங்காது.', 'Tell this 4-digit code to the driver when he arrives. The trip cannot start without it.')}</p></div>` : ''}
  ${gpsTripHtml(b)}
  ${!b.bill && emptyLine(b) ? `<p>${emptyLine(b)}</p>` : ''}
  ${b.bill ? `<p class="bill-total">₹${b.bill.total}</p><p>${b.bill.km} km · ${L('கட்டணம்', 'fare')} ₹${b.bill.distanceFare} · ${L('காத்திருப்பு', 'waiting')} ₹${b.bill.waitingCharge} · ${L('கூடுதல் தூரம்', 'empty')} ₹${b.bill.emptyCharge || 0} · ${L('சுங்கம்', 'toll')} ₹${b.bill.toll} · ${L('நிறுத்தம்', 'parking')} ₹${b.bill.parking}</p>${discountLine(b) ? `<p class="offer-line">${discountLine(b)}</p>` : ''}<p class="muted">${emptyLine(b)}</p>
    ${onlinePayHtml(b).replace('id="payOnlineBtn"', 'id="payOnlineBtnTrack"').replace('id="payOnlineMsg"', 'id="payOnlineMsgTrack"')}
    <button id="billBtn">${t('bill')}</button>
    <div class="stars" id="stars">${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" class="${b.rating >= n ? 'on' : ''}">★</button>`).join('')}</div>` : ''}
  ${b.status === 'cancelled' ? `<p><b>${L('இந்த முன்பதிவு ரத்து செய்யப்பட்டது. வாகனம் வராது.', 'This booking is cancelled. The cab will not come.')}</b></p>` : ''}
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
    for (const w of words) { const t2 = cur ? cur + ' ' + w : w; if (x.measureText(t2).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t2; }
    if (cur) lines.push(cur); return lines.length ? lines : [''];
  };
  // final22: no emoji on bill canvas (renders as empty box on some phones);
  // strip pictographs from every bill string incl. user-entered names/places.
  const noEmoji = t2 => String(t2 ?? '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '').replace(/\s{2,}/g, ' ').trim();
  const text = (t2, px, py, o = {}) => { font(o.w || 400, o.s || 30); x.fillStyle = o.c || BLK; x.textAlign = o.a || 'left'; x.fillText(noEmoji(t2), px, py); x.textAlign = 'left'; };
  const wrapped = (t2, px, py, maxW, o = {}) => { font(o.w || 400, o.s || 30); const lh = o.lh || Math.round((o.s || 30) * 1.35); wrap(t2, maxW).forEach((ln, i) => text(ln, px, py + i * lh, o)); return py + wrap(t2, maxW).length * lh; };
  const rr = (px, py, w, h, r, fill, stroke) => { x.beginPath(); x.roundRect(px, py, w, h, r); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = 2; x.stroke(); } };
  const billNo = 'YT-BILL-' + b.id;
  const billDate = fmtDate(b.completedAt || Date.now());
  // Header with YT Cabs logo (final15)
  x.fillStyle = BLK; x.fillRect(0, 0, W, 235);
  x.fillStyle = YEL; x.fillRect(0, 235, W, 12);
  const logo = await new Promise(res => { const im = new Image(); const t = setTimeout(() => res(null), 2500); im.onload = () => { clearTimeout(t); res(im); }; im.onerror = () => { clearTimeout(t); res(null); }; im.src = '/icons/logo.png?v=final24'; });
  if (logo) { x.save(); x.beginPath(); x.roundRect(M, 52, 130, 130, 24); x.clip(); x.drawImage(logo, M, 52, 130, 130); x.restore(); }
  else { x.beginPath(); x.arc(M + 62, 117, 62, 0, Math.PI * 2); x.fillStyle = YEL; x.fill(); text('YT', M + 62, 138, { w: 900, s: 54, a: 'center' }); }
  text('YT Cabs', M + 150, 118, { w: 900, s: 72, c: YEL });
  text(L('நம்பகமான பயணம் · கரூர்', 'Reliable Travel · Karur'), M + 153, 168, { s: 30, c: '#ffffff' });
  text(L('பில்', 'BILL'), W - M, 105, { w: 800, s: 40, c: '#ffffff', a: 'right' });
  text(billNo, W - M, 158, { w: 700, s: 32, c: YEL, a: 'right' });
  let y = 320;
  // Meta two columns
  const meta = (label, val, px, py) => { text(label, px, py, { w: 700, s: 24, c: GRY }); return wrapped(val, px, py + 40, CW / 2 - 30, { w: 600, s: 31 }); };
  let y1 = meta(L('ரசீது எண்', 'Bill No'), billNo, M, y);
  y1 = meta(L('தேதி / நேரம் (IST)', 'Date / Time (IST)'), billDate, M, y1 + 26);
  y1 = meta(L('முன்பதிவு எண்', 'Booking ID'), (b.code || ('YT' + b.id)) + ' · ' + tripLabel(b).replace(/^[🔁➡️ ]+/, ''), M, y1 + 26);
  let y2 = meta(L('வாடிக்கையாளர்', 'Customer'), b.name || '-', M + CW / 2, y);
  y2 = meta(L('கைபேசி', 'Phone'), b.phone || '-', M + CW / 2, y2 + 26);
  y2 = meta(L('ஓட்டுநர்', 'Driver'), d.name || '-', M + CW / 2, y2 + 26);
  y = Math.max(y1, y2) + 34;
  // Vehicle strip with small category car image (final17): drawn side-view car,
  // Mini = small hatchback, Sedan = long low, SUV = tall boxy + roof rails.
  const catRaw = String(d.carType || b.vehicleCategory || 'sedan').toLowerCase();
  const cat = catRaw.includes('suv') ? 'suv' : catRaw.includes('mini') ? 'mini' : 'sedan';
  const drawCar = (px, py, w) => {
    const u = w / 300; // design width 300
    const bodyY = py + (cat === 'sedan' ? 62 : 48) * u;
    const bodyH = (cat === 'suv' ? 52 : cat === 'mini' ? 46 : 40) * u;
    const x0 = px + (cat === 'mini' ? 34 : 8) * u, x1 = px + (cat === 'mini' ? 268 : 294) * u;
    x.save(); x.lineJoin = 'round';
    // ground shadow
    x.beginPath(); x.ellipse(px + 150 * u, py + 122 * u, 138 * u, 10 * u, 0, 0, Math.PI * 2); x.fillStyle = 'rgba(0,0,0,.14)'; x.fill();
    // cabin / roof
    x.beginPath();
    if (cat === 'suv') { x.moveTo(px + 52 * u, bodyY); x.lineTo(px + 66 * u, py + 8 * u); x.quadraticCurveTo(px + 70 * u, py, px + 84 * u, py); x.lineTo(px + 222 * u, py); x.quadraticCurveTo(px + 240 * u, py, px + 248 * u, bodyY); }
    else if (cat === 'mini') { x.moveTo(px + 70 * u, bodyY); x.quadraticCurveTo(px + 88 * u, py + 4 * u, px + 128 * u, py + 2 * u); x.lineTo(px + 196 * u, py + 2 * u); x.quadraticCurveTo(px + 232 * u, py + 8 * u, px + 244 * u, bodyY); }
    else { x.moveTo(px + 74 * u, bodyY); x.quadraticCurveTo(px + 112 * u, py + 14 * u, px + 156 * u, py + 12 * u); x.quadraticCurveTo(px + 206 * u, py + 14 * u, px + 234 * u, bodyY); }
    x.closePath(); x.fillStyle = YEL; x.fill(); x.strokeStyle = BLK; x.lineWidth = 5 * u; x.stroke();
    // windows
    x.fillStyle = '#bfe3f2';
    const win = (a, b2, c2, d2) => { x.beginPath(); x.moveTo(px + a * u, bodyY - 6 * u); x.lineTo(px + b2 * u, py + (cat === 'sedan' ? 24 : 12) * u); x.lineTo(px + c2 * u, py + (cat === 'sedan' ? 24 : 12) * u); x.lineTo(px + d2 * u, bodyY - 6 * u); x.closePath(); x.fill(); };
    if (cat === 'suv') { win(76, 84, 138, 140); win(150, 150, 218, 232); }
    else if (cat === 'mini') { win(88, 112, 148, 150); win(160, 160, 196, 226); }
    else { win(94, 124, 152, 154); win(164, 164, 196, 218); }
    if (cat === 'suv') { x.strokeStyle = BLK; x.lineWidth = 6 * u; x.beginPath(); x.moveTo(px + 84 * u, py - 6 * u); x.lineTo(px + 222 * u, py - 6 * u); x.stroke(); }
    // body
    x.beginPath();
    x.moveTo(x0, bodyY + bodyH * .72);
    x.quadraticCurveTo(x0, bodyY, x0 + 26 * u, bodyY - 2 * u);
    x.lineTo(x1 - 30 * u, bodyY - 2 * u);
    x.quadraticCurveTo(x1, bodyY, x1, bodyY + bodyH * .55);
    x.quadraticCurveTo(x1, bodyY + bodyH, x1 - 24 * u, bodyY + bodyH);
    x.lineTo(x0 + 24 * u, bodyY + bodyH);
    x.quadraticCurveTo(x0, bodyY + bodyH, x0, bodyY + bodyH * .72);
    x.closePath(); x.fillStyle = YEL; x.fill(); x.strokeStyle = BLK; x.lineWidth = 5 * u; x.stroke();
    // door line + handle + headlight
    x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 3 * u;
    x.beginPath(); x.moveTo(px + 152 * u, bodyY + 6 * u); x.lineTo(px + 152 * u, bodyY + bodyH - 8 * u); x.stroke();
    x.beginPath(); x.moveTo(px + 162 * u, bodyY + 16 * u); x.lineTo(px + 184 * u, bodyY + 16 * u); x.stroke();
    x.beginPath(); x.ellipse(x1 - 14 * u, bodyY + bodyH * .38, 11 * u, 7 * u, 0, 0, Math.PI * 2); x.fillStyle = '#fff7cc'; x.fill(); x.strokeStyle = BLK; x.lineWidth = 2.5 * u; x.stroke();
    // wheels
    const wheel = wx => { x.beginPath(); x.arc(px + wx * u, bodyY + bodyH, (cat === 'suv' ? 27 : 24) * u, 0, Math.PI * 2); x.fillStyle = BLK; x.fill(); x.beginPath(); x.arc(px + wx * u, bodyY + bodyH, 11 * u, 0, Math.PI * 2); x.fillStyle = '#e8e8e8'; x.fill(); x.beginPath(); x.arc(px + wx * u, bodyY + bodyH, 4 * u, 0, Math.PI * 2); x.fillStyle = BLK; x.fill(); };
    wheel(cat === 'mini' ? 84 : 72); wheel(cat === 'mini' ? 222 : 232);
    x.restore();
  };
  rr(M, y, CW, 100, 18, LGY, '#e5c84f');
  drawCar(M + 22, y + 24, 110);
  const vehCatLabel = d.carType || (b.vehicleCategory ? b.vehicleCategory[0].toUpperCase() + b.vehicleCategory.slice(1) : 'Sedan');
  text(d.vehicleNo || '-', M + 156, y + 46, { w: 900, s: 40 });
  text([d.carModel, carTypeLabel(vehCatLabel)].filter(Boolean).join('  ·  '), M + 158, y + 82, { w: 600, s: 29, c: GRY });
  y += 136;
  // Route
  text(L('பயண விவரம்', 'Trip Details'), M, y, { w: 800, s: 34 }); y += 26;
  x.strokeStyle = YEL; x.lineWidth = 5; x.beginPath(); x.moveTo(M, y); x.lineTo(M + 120, y); x.stroke(); y += 52;
  const routeRow = (dot, label, val) => {
    x.beginPath(); x.arc(M + 16, y - 10, 13, 0, Math.PI * 2); x.fillStyle = dot; x.fill(); x.strokeStyle = BLK; x.lineWidth = 3; x.stroke();
    text(label, M + 52, y, { w: 700, s: 25, c: GRY });
    y = wrapped(val, M + 52, y + 42, CW - 60, { w: 600, s: 33 }) + 22;
  };
  routeRow(YEL, L('ஏறும் இடம்', 'Pickup'), b.pickup || '-');
  routeRow(BLK, L('இறங்கும் இடம்', 'Drop'), b.drop || '-');
  const durMin = (b.startedAt && b.completedAt) ? Math.max(0, Math.round((b.completedAt - b.startedAt) / 60000)) : null;
  const durTxt = durMin == null ? '' : (Math.floor(durMin / 60) ? Math.floor(durMin / 60) + ' ' + L('மணி நேரம்', 'hr') + ' ' : '') + (durMin % 60) + ' ' + L('நிமிடம்', 'min');
  const timeRow = (dot, label, ts) => {
    x.beginPath(); x.arc(M + 14, y - 4, 12, 0, Math.PI * 2); x.fillStyle = dot; x.fill(); x.strokeStyle = BLK; x.lineWidth = 3; x.stroke();
    text(label + ': ' + fmtDate(ts) + ' IST', M + 44, y + 6, { w: 700, s: 29 }); y += 46;
  };
  if (b.startedAt) timeRow('#1da851', L('பயணம் தொடங்கிய நேரம்', 'Trip Start'), b.startedAt);
  if (b.completedAt) timeRow('#e03131', L('பயணம் முடிந்த நேரம்', 'Trip End'), b.completedAt);
  const times = [durTxt ? L('மொத்த நேரம்', 'Total duration') + ': ' + durTxt : '', L('தூரம்', 'Distance') + ': ' + bill.km + ' km', bill.gpsKm ? L('GPS தூரமானி', 'GPS odometer') + ': ' + Number(bill.gpsKm).toFixed(1) + ' km' : '', bill.waitingMin ? L('காத்திருப்பு', 'Waiting') + ': ' + bill.waitingMin + ' ' + L('நிமிடம்', 'min') : ''].filter(Boolean).join('   ·   ');
  y = wrapped(times, M, y + 6, CW, { s: 27, c: GRY }) + 30;
  // Fare table
  rr(M, y, CW, 64, 12, BLK);
  text(L('விவரம்', 'Description'), M + 30, y + 44, { w: 800, s: 28, c: YEL });
  text(L('தொகை', 'Amount'), W - M - 30, y + 44, { w: 800, s: 28, c: YEL, a: 'right' });
  y += 64;
  rows.forEach((r, i) => {
    if (i % 2 === 0) { x.fillStyle = '#faf8ef'; x.fillRect(M, y, CW, 66); }
    text(r[0], M + 30, y + 45, { s: 30 });
    text((r[1] < 0 ? '−₹' : '₹') + Math.abs(r[1]).toLocaleString('en-IN'), W - M - 30, y + 45, { w: 700, s: 30, a: 'right' });
    x.strokeStyle = LINE; x.lineWidth = 1; x.beginPath(); x.moveTo(M, y + 66); x.lineTo(W - M, y + 66); x.stroke();
    y += 66;
  });
  // Grand total
  y += 22; rr(M, y, CW, 104, 16, BLK);
  text(L('மொத்தம்', 'GRAND TOTAL'), M + 34, y + 68, { w: 800, s: 36, c: '#ffffff' });
  text('₹' + Number(bill.total)
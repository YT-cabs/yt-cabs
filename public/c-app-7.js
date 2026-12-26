, 'Trip time')} <b data-trip-start="${b.startedAt || ''}">--:--</b> · ${L('காத்திருப்பு', 'Waiting')} <b>${b.gpsWaitMin || 0} ${L('நிமிடம்', 'min')}</b>${still >= 1 ? ` · ${L('இப்போது நிற்கிறது', 'stopped now')} ${still} ${L('நிமிடம்', 'min')}` : ''}</p>`;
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
const billDownloadInFlight = new Set(); // final58 double-tap guard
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
  if (!billShowsCommission(audience)) { bill = { ...bill }; delete bill.commission; delete bill.driverNet; delete bill.gatewayFee; } // final58
  const W = 1240, M = 80, CW = W - M * 2;
  // fare rows first so page height grows instead of overlapping footer
  const rows = [[L('பயணக் கட்டணம்', 'Trip fare') + ` (${bill.km} km)`, bill.distanceFare]];
  if (bill.waitingCharge || bill.waitingMin) rows.push([L('காத்திருப்புக் கட்டணம்', 'Waiting charge') + (bill.waitingMin ? ` (${bill.waitingMin} ${L('நிமிடம்', 'min')})` : ''), bill.waitingCharge]);
  if (bill.emptyCharge) rows.push([L('ஏறும் இடத்திற்கு வந்த தூரம்', 'Pickup empty travel') + ` (${Number(bill.emptyKm || 0).toFixed(1)} km)`, bill.emptyCharge]);
  if (bill.toll) rows.push([L('சுங்கம்', 'Toll'), bill.toll]);
  if (bill.parking) rows.push([L('வாகன நிறுத்தம்', 'Parking'), bill.parking]);
  const wrapExtra = [b.pickup, b.drop, b.name, d.carModel, d.vehicleNo].reduce((n, t) => n + Math.max(0, Math.ceil(String(t || '').length / 28) - 1) * 60, 0); // final58 generous: footer never clipped
  // final57: draw on a tall canvas and crop to the real footer below, so
  // however many lines long names/places wrap to, nothing is clipped.
  const H = Math.min(14000, 1830 + rows.length * 90 + wrapExtra + (billShowsCommission(audience) ? 260 : 0) + 2200);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const YEL = '#f5c518', BLK = '#111111', GRY = '#555555', LGY = '#f4f1e4', LINE = '#dddddd';
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
  const font = (w, s2) => { x.font = `${w} ${s2}px system-ui, -apple-system, "Segoe UI", sans-serif`; };
  const wrap = (text, maxW) => { // final57: long unspaced tokens break too
    const words = noEmoji(text).split(/\s+/).filter(Boolean); const lines = []; let cur = '';
    const pushWord = w => {
      if (x.measureText(w).width <= maxW) { const t2 = cur ? cur + ' ' + w : w;
        if (x.measureText(t2).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t2; return; }
      if (cur) { lines.push(cur); cur = ''; }
      let chunk = '';
      for (const ch of w) { if (chunk && x.measureText(chunk + ch).width > maxW) { lines.push(chunk); chunk = ch; } else chunk += ch; }
      cur = chunk;
    };
    words.forEach(pushWord);
    if (cur) lines.push(cur); return lines.length ? lines : [''];
  };
  // final57: no emoji on bill canvas (renders as empty box on some phones);
  // strip pictographs from every bill string incl. user-entered names/places.
  const noEmoji = t2 => String(t2 ?? '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '').replace(/\s{2,}/g, ' ').trim();
  const text = (t2, px, py, o = {}) => { font(o.w || 400, o.s || 30); x.fillStyle = o.c || BLK; x.textAlign = o.a || 'left'; x.fillText(noEmoji(t2), px, py, o.maxW || CW); x.textAlign = 'left'; }; // final58 maxWidth: never off-canvas
  const wrapped = (t2, px, py, maxW, o = {}) => { font(o.w || 400, o.s || 30); const lh = o.lh || Math.round((o.s || 30) * 1.35); const ls = wrap(t2, maxW); ls.forEach((ln, i) => text(ln, px, py + i * lh, o)); return py + ls.length * lh; };
  const rr = (px, py, w, h, r, fill, stroke) => { x.beginPath(); x.roundRect(px, py, w, h, r); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = 2; x.stroke(); } };
  const billNo = 'YT-BILL-' + b.id;
  const billDate = fmtDate(b.completedAt || Date.now());
  // Header with YT Cabs logo (final15)
  x.fillStyle = BLK; x.fillRect(0, 0, W, 235);
  x.fillStyle = YEL; x.fillRect(0, 235, W, 12);
  const logo = await new Promise(res => { const im = new Image(); const t = setTimeout(() => res(null), 2500); im.onload = () => { clearTimeout(t); res(im); }; im.onerror = () => { clearTimeout(t); res(null); }; im.src = '/icons/logo.png?v=final58'; });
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
  // final57: no customer phone / driver name on bill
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
  const vehCatLabel = d.carType || (b.vehicleCategory ? b.vehicleCategory[0].toUpperCase() + b.vehicleCategory.slice(1) : 'Sedan');
  font(900, 40); const vehNoLines = wrap(d.vehicleNo || '-', CW - 190).length;
  font(600, 29); const vehModelLines = wrap([d.carModel, carTypeLabel(vehCatLabel)].filter(Boolean).join('  ·  '), CW - 190).length;
  const vehStripH = Math.max(100, 30 + vehNoLines * 50 + vehModelLines * 40);
  rr(M, y, CW, vehStripH, 18, LGY, '#e5c84f');
  drawCar(M + 22, y + 24, 110);
  let vy = wrapped(d.vehicleNo || '-', M + 156, y + 46, CW - 190, { w: 900, s: 40, lh: 50 });
  wrapped([d.carModel, carTypeLabel(vehCatLabel)].filter(Boolean).join('  ·  '), M + 158, vy + 4, CW - 190, { w: 600, s: 29, c: GRY, lh: 40 });
  y += vehStripH + 36;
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
  const times = [durTxt ? L('மொத்த நேரம்', 'Total duration') + ': ' + durTxt : '', L('தூரம்', 'Distance') + ': ' + bill.km + ' km', (b.startOdo != null && b.endOdo != null) ? L('கார் தூரமானி', 'Car odometer') + ' ' + Number(b.startOdo).toFixed(1) + ' → ' + Number(b.endOdo).toFixed(1) + ' = ' + Number(bill.odoKm || (b.endOdo - b.startOdo)).toFixed(1) + ' km' : bill.fareKmSource === 'odometer' ? L('கார் தூரமானி', 'Car odometer') + ': ' + Number(bill.odoKm || bill.km).toFixed(1) + ' km' : bill.gpsKm ? L('GPS தூரமானி', 'GPS odometer') + ': ' + Number(bill.gpsKm).toFixed(1) + ' km' : '', bill.waitingMin ? L('காத்திருப்பு', 'Waiting') + ': ' + bill.waitingMin + ' ' + L('நிமிடம்', 'min') : ''].filter(Boolean).join('   ·   ');
  y = wrapped(times, M, y + 6, CW, { s: 27, c: GRY }) + 30;
  // Fare table
  rr(M, y, CW, 64, 12, BLK);
  text(L('விவரம்', 'Description'), M + 30, y + 44, { w: 800, s: 28, c: YEL });
  text(L('தொகை', 'Amount'), W - M - 30, y + 44, { w: 800, s: 28, c: YEL, a: 'right' });
  y += 64;
  rows.forEach((r, i) => { // final57 long fare labels wrap, row grows
    font(400, 30); const rowH = Math.max(66, wrap(r[0], CW - 320).length * 42 + 24);
    if (i % 2 === 0) { x.fillStyle = '#faf8ef'; x.fillRect(M, y, CW, rowH); }
    wrapped(r[0], M + 30, y + 45, CW - 320, { s: 30, lh: 42 });
    text((r[1] < 0 ? '−₹' : '₹') + Math.abs(r[1]).toLocaleString('en-IN'), W - M - 30, y + 45, { w: 700, s: 30, a: 'right' });
    x.strokeStyle = LINE; x.lineWidth = 1; x.beginPath(); x.moveTo(M, y + rowH); x.lineTo(W - M, y + rowH); x.stroke();
    y += rowH;
  });
  // Grand total
  y += 22; rr(M, y, CW, 104, 16, BLK);
  text(L('மொத்தம்', 'GRAND TOTAL'), M + 34, y + 68, { w: 800, s: 36, c: '#ffffff' });
  text('₹' + Number(bill.total).toLocaleString('en-IN'), W - M - 34, y + 72, { w: 900, s: 56, c: YEL, a: 'right' });
  y += 140;
  y = wrapped(L('எழுத்தில்: ', 'Amount in words: ') + amountInWords(bill.total), M, y, CW, { s: 27, c: GRY }) + 18;
  const paidOnline = b.onlinePayment?.status === 'paid';
  // final57: unpaid-but-online-available/pending is NOT "Cash"
  const onlinePending = !paidOnline && (b.onlinePayment?.onlinePayAvailable === true ||
    ['pending', 'created', 'initiated', 'unpaid', 'failed'].includes(String(b.onlinePayment?.status || '').toLowerCase()));
  y = wrapped(L('கட்டண முறை', 'Payment') + ': ' + (paidOnline ? L('ஆன்லைன் · செலுத்தப்பட்டது', 'Online · Paid') : onlinePending ? L('ஆன்லைன் · செலுத்த வேண்டும் (நிலுவை)', 'Online · Unpaid (pending)') : L('பணம்', 'Cash')) + '   ·   ' + L('நிலை', 'Status') + ': ' + L('பயணம் முடிந்தது', 'Trip completed'), M, y, CW, { w: 600, s: 29, lh: 42 }) + 16;
  // Commission section: driver/Admin copy only, never customer copy
  if (billShowsCommission(audience) && bill.commission != null) { // final58 explicit audience
    const commLine = L('தரகு குறைக்கப்பட்டது', 'Commission deducted') + ': ₹' + bill.commission + '   ·   ' + L('ஓட்டுநருக்கு', 'Driver net') + ': ₹' + (b.onlinePayment?.driverNet != null ? Number(b.onlinePayment.driverNet).toFixed(2) : (bill.driverNet ?? '-')) + (b.onlinePayment?.gatewayFee != null ? '   ·   Razorpay ' + L('கட்டணம்', 'fee') + ': ₹' + Number(b.onlinePayment.gatewayFee).toFixed(2) : '');
    font(400, 29); const commH = 76 + wrap(commLine, CW - 60).length * 42;
    rr(M, y, CW, commH, 16, '#ffffff', BLK);
    text(L('ஓட்டுநர் / நிர்வாகி பகுதி', 'Driver / Admin section'), M + 30, y + 46, { w: 800, s: 27 });
    wrapped(commLine, M + 30, y + 96, CW - 60, { s: 29, lh: 42 });
    y += commH + 34;
  }
  // Small footer only (final19/20): no website link, no long thank-you line
  x.strokeStyle = LINE; x.lineWidth = 2; x.beginPath(); x.moveTo(M, y + 6); x.lineTo(W - M, y + 6); x.stroke();
  text(L('YT Cabs தேர்ந்தெடுத்ததற்கு நன்றி', 'Thank you for choosing YT Cabs'), W / 2, y + 58, { w: 700, s: 30, c: GRY, a: 'center' });
  const billName = 'yt-cabs-bill-' + billNo + '.png';
  const outC = document.createElement('canvas'); outC.width = W; outC.height = Math.min(H, y + 96); // final57 crop tall canvas
  outC.getContext('2d').drawImage(c, 0, 0);
  const dataUrl = outC.toDataURL('image/png');
  if (!ytSaveFile(billName, 'image/png', dataUrl.split(',')[1] || '')) {
    const a = document.createElement('a'); a.download = billName; a.href = dataUrl; a.click();
  }
}

// ----------
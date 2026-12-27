r: 'small', footer: L('YT Cabs தேர்ந்தெடுத்ததற்கு நன்றி', 'Thank you for choosing YT Cabs') } } }, audience);
    if (!ytSessionStill(audience, billCap)) return; // final68 logout/switch during bill fetch
    if (r && r.bill) bill = { ...bill, ...r.bill };
    if (r && r.billCheck && !r.billCheck.ok && audience === 'admin') console.warn('Bill Check AI', r.billCheck);
  } catch (e) {
    if (!ytSessionStill(audience, billCap)) return; // final68 no purge/alert/refresh under next account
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
  const wrap = (text, maxW) => { // long unspaced tokens break too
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
  const linesAt = (txt, size, maxW, weight = 600) => { font(weight, size); return wrap(txt, maxW).length; };
  const actualLines =
    linesAt(b.name || '-', 31, CW / 2 - 30) + linesAt(b.pickup || '-', 33, CW - 60) +
    linesAt(b.drop || '-', 33, CW - 60) + linesAt(d.vehicleNo || '-', 40, CW - 190, 900) +
    linesAt([d.carModel, d.carType].filter(Boolean).join('  ·  '), 29, CW - 190) +
    rows.reduce((n, r) => n + linesAt(r[0], 30, CW - 320, 400), 0) +
    linesAt(amountInWords(bill.total), 27, CW, 400) + 6;
  const H = Math.min(14000, 1900 + actualLines * 56 + rows.length * 70 + (billShowsCommission(audience) ? 340 : 0));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  x = c.getContext('2d');
  const YEL = '#f5c518', BLK = '#111111', GRY = '#555555', LGY = '#f4f1e4', LINE = '#dddddd';
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
  const text = (t2, px, py, o = {}) => { font(o.w || 400, o.s || 30); x.fillStyle = o.c || BLK; x.textAlign = o.a || 'left'; x.fillText(noEmoji(t2), px, py, o.maxW || CW); x.textAlign = 'left'; };
  const wrapped = (t2, px, py, maxW, o = {}) => { font(o.w || 400, o.s || 30); const lh = o.lh || Math.round((o.s || 30) * 1.35); const ls = wrap(t2, maxW); ls.forEach((ln, i) => text(ln, px, py + i * lh, o)); return py + ls.length * lh; };
  const rr = (px, py, w, h, r, fill, stroke) => { x.beginPath(); x.roundRect(px, py, w, h, r); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = 2; x.stroke(); } };
  const billNo = 'YT-BILL-' + idAttr(b.id);
  const billDate = fmtDate(b.completedAt || Date.now());
  // Header with YT Cabs logo (final15)
  x.fillStyle = BLK; x.fillRect(0, 0, W, 235);
  x.fillStyle = YEL; x.fillRect(0, 235, W, 12);
  if (!ytSessionStill(audience, billCap)) return; // final68
  const logo = await new Promise(res => { const im = new Image(); const t = setTimeout(() => res(null), 2500); im.onload = () => { clearTimeout(t); res(im); }; im.onerror = () => { clearTimeout(t); res(null); }; im.src = '/icons/logo.png?v=final68'; });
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
  const paidOnline = isTripPaid(b); // final59 M8 same paid truth as every surface
  const payConfirming = !paidOnline && payConfirmingIds.has(String(b.id));
  // Only a server-offered online payment is "Online · Unpaid". A cash
  // trip (online pay not available, whatever stale status rides along)
  // bills as Cash — never Online Unpaid.
  const onlinePending = !paidOnline && !payConfirming && b.onlinePayment?.onlinePayAvailable === true;
  y = wrapped(L('கட்டண முறை', 'Payment') + ': ' + (paidOnline ? L('ஆன்லைன் · செலுத்தப்பட்டது', 'Online · Paid') : payConfirming ? L('ஆன்லைன் · உறுதியாகிறது (மீண்டும் செலுத்தாதீர்கள்)', 'Online · Confirming (do not pay again)') : onlinePending ? L('ஆன்லைன் · செலுத்த வேண்டும் (நிலுவை)', 'Online · Unpaid (pending)') : L('பணம்', 'Cash')) + '   ·   ' + L('நிலை', 'Status') + ': ' + L('பயணம் முடிந்தது', 'Trip completed'), M, y, CW, { w: 600, s: 29, lh: 42 }) + 16;
  // Commission section: driver/Admin copy only, never customer copy
  if (billShowsCommission(audience) && bill.commission != null) { // final59 explicit audience
    // final59 M8 combined collection: customer total + commission + net together
    const commLine = L('வாடிக்கையாளரிடம் வசூல்', 'Customer collection') + ': ' + money(bill.total) + '   ·   ' +
      L('தரகு குறைக்கப்பட்டது', 'Commission deducted') + ': ' + money(bill.commission) + '   ·   ' + L('ஓட்டுநருக்கு', 'Driver net') + ': ' + (b.onlinePayment?.driverNet != null ? money(b.onlinePayment.driverNet) : (bill.driverNet != null ? money(bill.driverNet) : '-')) + (b.onlinePayment?.gatewayFee != null ? '   ·   Razorpay ' + L('கட்டணம்', 'fee') + ': ' + money(b.onlinePayment.gatewayFee) : '');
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
  const outC = document.createElement('canvas'); outC.width = W; outC.height = y + 96; // final59 crop to actual footer (H measured from actual wrap)
  outC.getContext('2d').drawImage(c, 0, 0);
  if (!ytSessionStill(audience, billCap)) return; // final68 logo await: session may have switched
  const dataUrl = outC.toDataURL('image/png');
  if (!ytSaveFile(billName, 'image/png', dataUrl.split(',')[1] || '')) {
    const a = document.createElement('a'); a.download = billName; a.href = dataUrl; a.click();
  }
}

// ---------- driver ----------
const adminApkCard = () => ytAppMode ? '' : `<div class="card sheet-static"><h3 class="card-title">📱 ${L('நிர்வாகி செயலி','Admin App')} v4.9</h3>
  <a href="/downloads/yt-cabs-admin.apk" download="yt-cabs-admin.apk"><button type="button" class="big yellow">⬇️ ${L('நிர்வாகி செயலியைப் பதிவிறக்கு','Download Admin App')} (v4.9)</button></a>
  <p class="muted">Android · v4.9 · ${L('நிர்வாகி மட்டும்','Admin only')}</p></div>`;
const driverApkCard = () => ytAppMode ? '' : `<div class="card sheet-static"><h3 class="card-title">📱 ${L('ஓட்டுநர் செயலி','Driver App')} v4.9</h3>
  <p class="muted">${L('புதிய ஓட்டுநர் செயலியை இங்கிருந்து பதிவிறக்கி நிறுவுங்கள். பழைய செயலி இருந்தால் இது அதன் மேலேயே புதுப்பிக்கும்.','Download and install the latest Driver App here. If you already have the app, this updates it in place.')}</p>
  <a href="/downloads/yt-cabs-driver.apk" download="yt-cabs-driver.apk"><button type="button" class="big yellow">⬇️ ${L('ஓட்டுநர் செயலியைப் பதிவிறக்கு','Download Driver App')} (v4.9)</button></a>
  <p class="muted">Android · v4.9</p></div>`;
function renderDriver() {
  if (!token('driver')) {
    app.innerHTML = `<div class="card sheet-static"><h3 class="card-title">🧑‍✈️ ${L('ஓட்டுநர்', 'Driver')} ${t('login')}</h3>
    <label>${t('phone')}</label><input id="dphone" inputmode="tel" autocomplete="tel" placeholder="98XXXXXXXX"><label>${t('password')}</label><input id="dpass" type="password" autocomplete="current-password">
    ${turnstileSlot('ts-dlogin')}
    <button class="big" id="dlogin">${t('login')}</button></div>
    <div class="card sheet-static"><h3 class="card-title">✨ ${L('புதிய ஓட்டுநர்', 'New Driver')} ${t('register')}</h3>
    <label>${t('name')}</label><input id="rname"><label>${t('phone')}</label><input id="rphone">
    <label>${t('password')}</label><input id="rpass" type="password">
    <label>${docLabel('profile')}</label>${photoField('rphoto')}
    <label>🚗 ${L('வாகனப் படம்', 'Vehicle photo')}</label>${photoField('rvehPhoto')}
    <label>${L('வாகன எண்', 'Vehicle number')}</label><input id="rveh"><label>${L('வாகன மாதிரி', 'Car model')}</label><input id="rmodel">
    <label>${L('வாகன வகை', 'Car type')}</label><select id="rtype">${['Mini', 'Sedan', 'SUV'].map(v => `<option value="${v}"${v === 'Sedan' ? ' selected' : ''}>${carTypeLabel(v)}</option>`).join('')}</select>
    ${['licence', 'rc', 'permit', 'insurance', 'pollution'].map(k => `<label>${docLabel(k)} ${L('படம்', 'photo')}</label>${photoField('doc_' + k)}<label>${docLabel(k)} ${L('காலாவதி', 'expiry')}</label><input id="exp_${k}" type="date">`).join('')}
    ${turnstileSlot('ts-dreg')}
    <button class="big" id="dreg">${t('register')}</button><p class="muted">${L('ஆவணங்கள் சரிபார்க்கப்படும். நிர்வாகி ஒப்புதல் கொடுத்ததும் உள்நுழையலாம்.', 'Documen
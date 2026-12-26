nst catRaw = String(d.carType || b.vehicleCategory || 'sedan').toLowerCase();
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
  if (view !== 'book' && bill.commission != null) {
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

// ---------- driver ----------
const adminApkCard = () => ytAppMode ? '' : `<div class="card sheet-static"><h3 class="card-title">📱 ${L('நிர்வாகி App','Admin App')} v4.9</h3>
  <a href="/downloads/yt-cabs-admin.apk" download="yt-cabs-admin.apk"><button type="button" class="big yellow">⬇️ ${L('Admin App download செய்','Download Admin App')} (v4.9)</button></a>
  <p class="muted">Android · v4.9 · ${L('நிர்வாகி மட்டும்','Admin only')}</p></div>`;
const driverApkCard = () => ytAppMode ? '' : `<div class="card sheet-static"><h3 class="card-title">📱 ${L('ஓட்டுநர் App','Driver App')} v4.9</h3>
  <p class="muted">${L('புதிய ஓட்டுநர் App-ஐ இங்கிருந்து download செய்து install செய்யுங்கள். பழைய App இருந்தால் இது அதன் மேலேயே update ஆகும்.','Download and install the latest Driver App here. If you already have the app, this updates it in place.')}</p>
  <a href="/downloads/yt-cabs-driver.apk" download="yt-cabs-driver.apk"><button type="button" class="big yellow">⬇️ ${L('Driver App download செய்','Download Driver App')} (v4.9)</button></a>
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
    <button class="big" id="dreg">${t('register')}</button><p class="muted">${L('ஆவணங்கள் சரிபார்க்கப்படும். நிர்வாகி ஒப்புதல் கொடுத்ததும் உள்நுழையலாம்.', 'Documents will be checked. You can login after Admin approval.')}</p></div>` + driverApkCard();
    mountTurnstile();
    $('#dlogin').onclick = async () => {
      try { const r = await api('/api/login-driver', { body: { phone: $('#dphone').value.trim(), password: $('#dpass').value, turnstileToken: turnstileToken('ts-dlogin') } }); if (claimPendingOf(r)) { alert(claimPendingMsg()); return; } saveToken('driver', r.token); renderDriver(); robotWelcome('driver', r.name || ''); }
      catch (e) { resetTurnstile('ts-dlogin'); alert(e.message); }
    };
    $('#dreg').onclick = async () => {
      if (newPasswordBad($('#rpass').value)) { alert(newPasswordMsg()); return; } // final57
      try {
        const docs = {};
        for (const k of ['licence', 'rc', 'permit', 'insurance', 'pollution']) docs[k] = { img: await fileToDataUrl($('#doc_' + k)), expiry: $('#exp_' + k).value };
        const rr = await api('/api/register-driver', { body: { name: $('#rname').value, phone: $('#rphone').value, password: $('#rpass').value, turnstileToken: turnstileToken('ts-dreg'), photo: await fileToDataUrl($('#rphoto')), vehiclePhoto: await fileToDataUrl($('#rvehPhoto')), vehicleNo: $('#rveh').value, carModel: $('#rmodel').value, carType: $('#rtype').value, docs } });
        alert(claimPendingOf(rr) ? claimPendingMsg() : L('✅ பதிவு முடிந்தது. நிர்வாகி ஒப்புதலுக்காகக் காத்திருங்கள்.', '✅ Registered. Please wait for Admin approval.'));
      } catch (e) { resetTurnstile('ts-dreg'); alert(e.message); }
    };
    return;
  }
  app.innerHTML = `<div id="map" class="hero-map driver-map"></div><div class="card sheet driver-sheet" id="driverBox"><div class="grab"></div><p class="muted" style="text-align:center;margin-bottom:48px">${L('வருகிறது…', 'Loading…')}</p></div>` + driverApkCard();
  initMap();
  if (!driverState) { // instant home from last known state; fresh state
    // replaces it in background. Offer/active trip are NEVER cached (stale
    // trip actions would be dangerous); only identity/wallet/online status.
    try { const c = JSON.parse(store.get('yt_driver_cache') || 'null');
      if (c && c.me && c.me.name) { driverState = { ...c, offer: null, active: null, done: [], cancelled: [], __cached: true }; drawDriver(); } } catch {}
  } else drawDriver();
  refreshDriver();
}
let driverRefreshBusy = false, driverRefreshQueuedForce = false, lastActiveKey = '';
async function refreshDriver(force) {
  if (force) driverRefreshQueuedForce = true;
  if (!token('driver')) return;
  if (driverRefreshBusy) return; // queued force runs in finally
  const forceDraw = driverRefreshQueuedForce; driverRefreshQueuedForce = false;
  driverRefreshBusy = true;
  try { const prevActiveKey = driverState?.active ? driverState.active.id + ':' + driverState.active.status : '';
    driverState = await api('/api/driver/state', { timeoutMs: 9000 }, 'driver');
    driverState.done = (driverState.done || []).filter(b => b.status !== 'deleted'); driverState.cancelled = (driverState.cancelled || []).filter(b => b.status !== 'deleted'); driverState.bookings = (driverState.bookings || []).filter(b => b.status !== 'deleted'); // final57
    try { const m = { ...driverState.me }; delete m.photo; // photo data-URL too big for localStorage
      store.set('yt_driver_cache', JSON.stringify({ me: m, wallet: { balance: driverState.wallet?.balance ?? m.walletBalance ?? 0, history: [], recharges: [] } })); } catch {}
    if (!driverState.me?.online && !driverState.active && !(driverOnlineIntent && Date.now() - driverOnlineSince < 20000)) { stopWatch(); removeMarker('me'); } // final23: offline = cab off every map (20s grace while first GPS fix lands after Go ONLINE)
    else if ((driverState.me?.online || driverState.active) && watchId == null && token('driver')) startWatch(); // GPS from online moment, before any booking; resume after reopen
    if (driverNotifs && driverState.notifUnread != null) driverNotifs.unread = driverState.notifUnread;
    if (driverState.offer) { startAlert(driverState.offer.id); nativeOfferAlert(driverState.offer.id); renderOfferOverlay(driverState.offer); } // final38: Accept overlay even if form busy / other view / nav
    else { if (offerOverlayId) showToast(L('பயணம் முடிந்தது / ரத்தானது', 'Trip closed / cancelled')); stopAllAlert(); renderOfferOverlay(null); } // final37/38
    const activeKey = driverState.active ? driverState.active.id + ':' + driverState.active.status : '';
    const activeChanged = activeKey !== prevActiveKey;
    // final40: active-trip transition ALWAYS redraws (form values are
    // captured/restored by drawDriver). Before, driverFormBusy() could
    // stay true forever (#pType <select> has no defaultValue), so after
    // Accept the sheet never redrew and the trip "disappeared".
    if (view === 'driver' && (forceDraw || activeChanged || !driverFormBusy())) { drawDriver(); if (activeChanged && driverState.active) scrollActiveTrip(); }
    if (view === 'driver') updateNav(driverState.active, driverState.me); // final42 banner even if sheet redraw skipped
  } catch (e) {
    if (e.status === 401) { clearToken('driver'); syncBubbleOnline(false); if (view === 'driver') renderDriver(); }
    else if (!driverState) { const box = $('#driverBox'); if (box) box.innerHTML = `<p>⚠️ ${L('வரவில்லை', 'Could not load')}: ${esc(e.message)}</p><p class="muted">${L('உள்நுழைவு அப்படியே உள்ளது — இணையத்தைச் சரிபார்த்து மீண்டும் முயலுங்கள்.', 'Your login is kept — check connection and try again.')}</p><button class="big" onclick="refreshDriver()">${L('மீண்டும் முயல்', 'Try again')}</button>`; }
  } finally { driverRefreshBusy = false; if (driverRefreshQueuedForce) refreshDriver(); }
}
let audioCtx = null, alertTimer = null, alertOfferId = null;
function ensureAudio() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    // silent buffer inside a user gesture fully unlocks iOS/WebView audio
    const buf = audioCtx.createBuffer(1, 1, 22050), src = audioCtx.createBufferSource();
    src.buffer = buf; src.connect(audioCtx.destination); src.start(0);
  } catch {}
  return audioCtx;
}
document.addEventListener('pointerdown', () => { if (token('driver') || token('customer') || token('admin')) ensureAudio(); }, { passive: true });
function ringOnce() { // loud multi-tone ring (layered, compressor) — not a single low beep
  if (!alertSoundOn) { if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 600]); return; }
  const ctx = ensureAudio(); if (!ctx) return;
  if (ctx.state === 'suspended') { ctx.resume().then(() => ringOnce()).catch(() => {}); if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 600]); return; }
  try {
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    [1568, 2093, 2637, 2093, 1568, 2637].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + i * 0.16;
      o.type = 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.9, t0 + 0.02
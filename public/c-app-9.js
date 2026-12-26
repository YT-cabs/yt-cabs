date', b.cancelledAt || b.createdAt)}</p></div>`).join('')}
  ${doneF.map(b => `<div class="card trip-card" data-trip-id="${b.id}"><p><span class="pill">${tripLabel(b)}</span> <b>₹${b.bill.total}</b> ${b.rating ? '⭐' + b.rating : ''}<br>🟢 ${esc(b.pickup)}<br>🔴 ${esc(b.drop)}</p>
    <p class="muted">${histDate('பயணத் தேதி','Trip date', b.completedAt || b.startedAt || b.createdAt)}</p>
    <p class="muted">${b.bill.km} km${b.bill.gpsKm ? ' · 🛰 GPS ' + Number(b.bill.gpsKm).toFixed(1) + ' km' : ''} · ${L('கட்டணம்','fare')} ₹${b.bill.distanceFare} · ${L('காத்திருப்பு','waiting')} ₹${b.bill.waitingCharge} · ${L('சுங்கம்','toll')} ₹${b.bill.toll} · ${L('நிறுத்தம்','parking')} ₹${b.bill.parking}${b.bill.discount > 0 ? '<br><span class="offer-line">' + discountLine(b) + '</span>' : ''}<br>
    ${L('தரகு','Commission')} ₹${b.bill.commission} · <b>${L('உங்களுக்கு','Your net')} ₹${b.onlinePayment?.driverNet != null ? Number(b.onlinePayment.driverNet).toFixed(2) : (b.bill.driverNet ?? (b.bill.total - b.bill.commission))}</b>${b.onlinePayment?.gatewayFee != null ? ' · Razorpay ' + L('கட்டணம்','fee') + ' ₹' + Number(b.onlinePayment.gatewayFee).toFixed(2) : ''}${commissionViaLabel(b) ? ' · ' + commissionViaLabel(b) : ''} · ${L('முடிந்தது','Completed')}</p>
    <div class="row"><button type="button" class="ghost tripOpenBtn" data-id="${b.id}">👁 ${L('விவரம் பார்','View detail')}</button><button type="button" class="ghost billBtn" data-id="${b.id}">⬇️ ${t('bill')}</button></div></div>`).join('')}
    ${!doneF.length && !cancF.length ? `<p class="muted">${L('இந்தத் தேர்வில் பயணம் இல்லை.','No trips in this selection.')}</p>` : ''}`}
    </section>
    <section class="driver-section" data-menu-panel="notifications"${driverMenuSection==='notifications'?'':' hidden'}><button type="button" class="ghost drv-back">← ${L('பின்','Back')}</button>
    <div class="card"><h3>🔔 ${L('அறிவிப்புகள்','Notifications')}${notifUnread()>0?` <span class="notif-badge">${notifUnread()}</span>`:''}</h3>
    ${notifUnread()>0?`<button class="ghost" id="notifReadAll">✓ ${L('எல்லாம் படித்ததாக குறி','Mark all read')}</button>`:''}
    <div id="notifList">${notifListHtml()}</div></div></section>
    <section class="driver-section" data-menu-panel="settings"${driverMenuSection==='settings'?'':' hidden'}><button type="button" class="ghost drv-back">← ${L('பின்','Back')}</button>
    <div class="menu-actions">
      <button class="ghost" id="soundBtn">${alertSoundOn ? '🔔' : '🔕'} ${L('பயண ஒலி', 'Trip alert sound')}: <b>${alertSoundOn ? L('இயங்குகிறது', 'ON') : L('நிறுத்தம்', 'OFF')}</b></button>
      <button class="ghost" id="wakeBtn">☀️ ${L('திரையை இயக்கி வை', 'Keep screen on')}: <b>${wakeLock ? L('இயங்குகிறது', 'ON') : L('நிறுத்தம்', 'OFF')}</b></button>
      <button class="ghost" id="dlogout">🚪 ${t('logout')}</button>
    </div>
    </section>
  </aside></div>`;
  // Portal drawer to <body>: inside .sheet (z-index:600 stacking context) the
  // sticky YT Cabs header (z-index:900) covered the profile at the top.
  document.querySelectorAll('body > #drvDrawer').forEach(el => el.remove());
  const drvDrawerEl = $('#drvDrawer'); if (drvDrawerEl) document.body.appendChild(drvDrawerEl);
  wireNotifItems(); if (driverMenuSection === 'notifications' && !driverNotifs) loadDriverNotifs();
  // Separate view: options list OR one section (with Back), never both.
  DRIVER_FIELDS.forEach(sel => { const el = $(sel); if (el && driverFormCache[sel] != null && driverFormCache[sel] !== '') el.value = driverFormCache[sel]; });
  const newDrawer = document.querySelector('#drvDrawer .drawer');
  if (newDrawer && drawerScroll) newDrawer.scrollTop = drawerScroll;
  const setDrvMenu = open => { driverMenuOpen = open; const d = $('#drvDrawer'); if (d) d.classList.toggle('open', open); };
  const setWalletTab = () => { driverWalletTab = 'wallet'; setMenuSection('wallet'); };
  const setMenuSection = sec => {
    driverMenuSection = sec; if (sec === 'notifications') loadDriverNotifs();
    if (sec === 'wallet') driverWalletTab = 'wallet';
    const list = $('#drvMenuList'); if (list) list.hidden = !!sec;
    document.querySelectorAll('[data-menu-panel]').forEach(p => { p.hidden = p.dataset.menuPanel !== sec; });
    const dr = document.querySelector('#drvDrawer .drawer'); if (dr) dr.scrollTop = 0;
  };
  document.querySelectorAll('.driver-menu-item').forEach(b => b.onclick = () => setMenuSection(b.dataset.menuSection));
  document.querySelectorAll('.drv-back').forEach(b => b.onclick = () => setMenuSection(''));
  $('#drvBurger').onclick = () => { setMenuSection(''); setDrvMenu(true); };
  $('#drvDrawerClose').onclick = () => { setDrvMenu(false); setMenuSection(''); };
  $('#drvBackdrop').onclick = () => { setDrvMenu(false); setMenuSection(''); };
  if ($('#openWalletBtn')) $('#openWalletBtn').onclick = () => { setWalletTab(); setDrvMenu(true); };
  $('#dlogout').onclick = async () => { driverMenuOpen = false; syncBubbleOnline(false); stopWatch(); removeMarker('me'); try { await api('/api/driver/offline', { body: {} }, 'driver'); } catch {} clearToken('driver'); store.del('yt_driver_cache'); driverState = null; renderDriver(); };
  if ($('#goOnline')) $('#goOnline').onclick = async e => { ensureAudio(); e.currentTarget.disabled=true; if(driverState?.me)driverState.me.online=true; syncBubbleOnline(true); drawDriver(); try{await api('/api/driver/online',{body:{}},'driver');}catch(err){alert(err.message);} startWatch(); refreshDriver(); };
  if ($('#goOffline')) $('#goOffline').onclick = async () => { syncBubbleOnline(false); stopWatch(); removeMarker('me'); if (driverState?.me) driverState.me.online = false; drawDriver(); try { await api('/api/driver/offline', { body: {} }, 'driver'); } catch {} refreshDriver(); };
  $('#soundBtn').onclick = () => {
    alertSoundOn = !alertSoundOn;
    try { localStorage.setItem('yt_alert_sound', alertSoundOn ? 'on' : 'off'); } catch {}
    if (alertSoundOn) beep(); // turning on also tests/unlocks audio
    drawDriver();
  };
  $('#wakeBtn').onclick = async () => {
    if (wakeLock) { try { await wakeLock.release(); } catch {} wakeLock = null; drawDriver(); return; }
    try { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener?.('release', () => { wakeLock = null; }); drawDriver(); }
    catch { alert(L('இந்த வசதி இந்தக் கைபேசியில் இல்லை', 'Wake lock not supported')); }
  };
  const doAccept = () => acceptOffer(offer);
  const doReject = async () => { stopAlert(); try { await api('/api/driver/reject', { body: { bookingId: offer.id } }, 'driver'); } catch (e) { alert(e.message); } refreshDriver(); };
  if ($('#acceptBtn')) $('#acceptBtn').onclick = doAccept;
  if ($('#rejectBtn')) $('#rejectBtn').onclick = doReject;
  if ($('#acceptBtn2')) $('#acceptBtn2').onclick = doAccept;
  if ($('#rejectBtn2')) $('#rejectBtn2').onclick = doReject;
  const odoVal = () => Number(String($('#odo')?.value || '').replace(/[^0-9.]/g, ''));
  if ($('#reachedBtn')) $('#reachedBtn').onclick = async e => {
    e.currentTarget.disabled = true;
    try { await api('/api/driver/reached', { body: { bookingId: active.id } }, 'driver'); await refreshDriver(true); }
    catch (err) { e.currentTarget.disabled = false; const m = $('#odoMsg'); if (m) m.textContent = err.message; alert(err.message); }
  };
  const odoMsg = t => { const m = $('#odoMsg'); if (m) m.textContent = t; };
  const parseOdo = sel => { const raw = String($(sel)?.value ?? '').trim(); if (raw === '') return { empty: true, val: 0 }; const v = Number(raw); return { empty: false, val: v, ok: Number.isFinite(v) && v > 0 && v < 10000000 }; };
  if ($('#saveStartOdoBtn')) $('#saveStartOdoBtn').onclick = async e => {
    const o = parseOdo('#odoStartOpt');
    if (o.empty || !o.ok) { odoMsg(L('⚠️ தொடக்க எண்ணைச் சரியாகப் போடுங்கள் (எ.கா. 45230). முடியாவிட்டால் Skip அழுத்துங்கள்.', '⚠️ Enter the start reading correctly (e.g. 45230), or tap Skip.')); $('#odoStartOpt')?.focus(); return; }
    e.currentTarget.disabled = true;
    try { await api('/api/driver/start-odo', { body: { bookingId: active.id, odoStart: o.val } }, 'driver'); delete driverFormCache['#odoStartOpt']; odoMsg('✅ ' + L('தொடக்க எண் சேமிக்கப்பட்டது', 'Start reading saved') + ': ' + o.val + ' km'); await refreshDriver(true); }
    catch (err) { e.currentTarget.disabled = false; odoMsg(err.message); }
  };
  if ($('#skipStartOdoBtn')) $('#skipStartOdoBtn').onclick = () => { const el = $('#odoStartOpt'); if (el) el.value = ''; delete driverFormCache['#odoStartOpt']; odoMsg(L('சரி, தூரமானி இல்லாமல் தொடங்கலாம். குறியீட்டைப் போடுங்கள்.', 'OK, start without odometer. Enter the code.')); $('#startPin')?.focus(); };
  if ($('#startBtn')) $('#startBtn').onclick = async e => {
    const pin = String($('#startPin')?.value || '').trim();
    if (!/^\d{4}$/.test(pin)) { odoMsg(L('வாடிக்கையாளரிடம் 4 இலக்கத் தொடக்கக் குறியீட்டைக் கேட்டுப் போடுங்கள்', "Ask the customer for the 4-digit start code and enter it")); $('#startPin')?.focus(); return; }
    const o = parseOdo('#odoStartOpt');
    if (!o.empty && !o.ok) { odoMsg(L('⚠️ தொடக்க எண் தவறு. சரி பண்ணுங்கள் அல்லது Skip அழுத்தி எண்ணை நீக்குங்கள்.', '⚠️ Start reading is wrong. Fix it or tap Skip to clear it.')); $('#odoStartOpt')?.focus(); return; }
    e.currentTarget.disabled = true;
    try { await api('/api/driver/start', { body: { bookingId: active.id, pin, ...(o.ok ? { odoStart: o.val } : {}) } }, 'driver'); driverFormCache = {}; await refreshDriver(true); }
    catch (err) { e.currentTarget.disabled = false; odoMsg(err.message); alert(err.message); }
  };
  const odoPreview = () => { const a = parseOdo('#odoStartOpt'), b = parseOdo('#odoEndOpt'), el = $('#odoKmPreview'); if (!el) return;
    el.textContent = (a.ok && b.ok && b.val > a.val) ? '🚗 ' + L('தூரமானி தூரம்', 'Odometer distance') + ': ' + (b.val - a.val).toFixed(1) + ' km' : ''; };
  ['#odoStartOpt', '#odoEndOpt'].forEach(sel => { const el = $(sel); if (el) el.addEventListener('input', odoPreview); }); odoPreview();
  const doEnd = async (skipOdo, btn) => {
    let body = { bookingId: active.id, waitingHrs: $('#waitH')?.value || '0', toll: $('#toll')?.value || '0', parking: $('#park')?.value || '0' };
    if (!skipOdo) {
      const a = parseOdo('#odoStartOpt'), b = parseOdo('#odoEndOpt');
      if (a.empty && b.empty) { /* GPS alone */ }
      else if (a.empty || b.empty) { odoMsg(L('⚠️ தொடக்கம், முடிவு இரண்டு எண்ணும் போடுங்கள். முடியாவிட்டால் கீழே Skip அழுத்துங்கள்.', '⚠️ Enter both start and end readings, or tap Skip below.')); (a.empty ? $('#odoStartOpt') : $('#odoEndOpt'))?.focus(); return; }
      else if (!a.ok || !b.ok) { odoMsg(L('⚠️ தூரமானி எண் தவறு. சரி பண்ணுங்கள் அல்லது Skip அழுத்துங்கள்.', '⚠️ Odometer reading is wrong. Fix it or tap Skip.')); return; }
      else if (b.val <= a.val) { odoMsg(L('⚠️ முடிவு எண் தொடக்க எண்ணை விட அதிகமாக இருக்க வேண்டும்', '⚠️ End reading must be more than start reading') + ' (' + a.val + '). ' + L('சரி பண்ணுங்கள் அல்லது Skip அழுத்துங்கள்.', 'Fix it or tap Skip.')); $('#odoEndOpt')?.focus(); return; }
      else body = { ...body, odoStart: a.val, odoEnd: b.val };
    }
    if (btn) btn.disabled = true;
    try { const r = await api('/api/driver/end', { body }, 'driver'); driverFormCache = {}; await refreshDriver(true);
      const done = r.booking; showModal(`<h3>✅ ${L('பயணம் முடிந்தது', 'Trip completed')}</h3><p class="bill-total">₹${done.bill.total}</p><p>${esc(done.pickup)} → ${esc(done.drop)} · ${done.bill.km} km${done.startOdo != null && done.endOdo != null ? '<br>🚗 ' + L('தூரமானி', 'Odometer') + ' ' + done.startOdo + ' → ' + done.endOdo + ' = ' + Number(done.bill.odoKm || (done.endOdo - done.startOdo)).toFixed(1) + ' km' : ''}</p>`); }
    catch (err) { if (btn) btn.disabled = false; odoMsg(err.message); alert(err.message); }
  };
  if ($('#endBtn')) $('#endBtn').onclick = e => doEnd(false, e.currentTarget);
  if ($('#skipEndOdoBtn')) $('#skipEndOdoBtn').onclick = e => doEnd(true, e.currentTarget);
  if ($('#dSos')) $('#dSos').onclick = () => sosTap(active, 'driver'); // final31 immediate, no password
  wireWallet(s);
  wireHistFilter('hist-date-input', v => { histFilterDate = v; }, drawDriver);
  if ($('#profileSaveBtn')) $('#profileSaveBtn').onclick = async e => {
    e.currentTarget.disabled = true;
    const msg = $('#profileMsg');
    try {
      const docs = {};
      for (const k of ['licence','rc','permit','insurance','pollution']) docs[k] = { img: await fileToDataUrl($('#pdoc_' + k)), expiry: $('#pexp_' + k).value };
      const r = await api('/api/driver/profile-update', { body: { name: $('#pName').value.trim(), phone: $('#pPhone').value.trim(), password: $('#pPass').value, photo: await fileToDataUrl($('#pphoto')), vehiclePhoto: await fileToDataUrl($('#pvehPhoto')), vehicleNo: $('#pVeh').value.trim(), carModel: $('#pModel').value.trim(), carType: $('#pType').value, docs } }, 'driver');
      PROFILE_FIELDS.forEach(sel => delete driverFormCache[sel]);
      alert(r.reverified ? L('✅ சுயவிவரம் சேமிக்கப்பட்டது. ஆவணங்கள் மீண்டும் சரிபார்க்கப்பட்டது.', '✅ Profile saved. Documents re-checked.') : L('✅ சுயவிவரம் சேமிக்கப்பட்டது.', '✅ Profile saved.'));
      await refreshDriver();
    } catch (err) { e.currentTarget.disabled = false; if (msg) msg.textContent = err.message; alert(err.message); }
  };
  if ($('#payoutSaveBtn')) $('#payoutSaveBtn').onclick = async e => {
    const msg = $('#payoutMsg');
    if ($('#payAcct').value.trim() !== $('#payAcct2').value.trim()) { if (msg) msg.textContent = L('இரண்டு கணக்கு எண்ணும் ஒன்றாக இல்லை — சரிபாருங்கள்.', 'Account numbers do not match — please check.'); return; }
    e.currentTarget.disabled = true;
    try {
      const r = await api('/api/driver/payout-account', { body: { beneficiaryName: $('#payName').value.trim(), accountNumber: $('#payAcct').value.trim(), ifsc: $('#payIfsc').value.trim(), email: $('#payEmail').value.trim(), tncAccepted: $('#payTnc').checked } }, 'driver');
      $('#payAcct').value = ''; $('#payAcct2').value = '';
      alert(L('✅ வங்கிக் கணக்கு இணைக்கப்பட்டது', '✅ Bank account linked') + ' ****' + (r.payout?.bankLast4 || ''));
      await refreshDriver();
    } catch (err) { e.currentTarget.disabled = false; if (msg) msg.textContent = err.message; alert(err.message); }
  };
  document.querySelectorAll('.billBtn').forEach(btn => btn.onclick = e => { e.stopPropagation(); downloadBill(s.done.find(x => String(x.id) === String(btn.dataset.id))); });
  document.querySelectorAll('.tripPeriodBtn').forEach(btn => btn.onclick = () => { tripPeriod = btn.dataset.period; tripDetailId = ''; drawDriver(); });
  const tsEl = $('#tripSearch');
  if (tsEl) tsEl.oninput = () => { tripSearch = tsEl.value; const pos = tsEl.selectionStart; drawDriver(); const n = $('#tripSearch'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch {} } };
  const tstEl = $('#tripStatus');
  if (tstEl) tstEl.onchange = () => { tripStatus = tstEl.value; drawDriver(); };
  document.querySelectorAll('.trip-card,.tripOpenBtn').forEach(el => el.onclick = () => { tripDetailId = el.dataset.tripId || el.dataset.id; drawDriver(); });
  if ($('#tripDetailBack')) $('#tripDetailBack').onclick = () => { tripDetailId = ''; drawDriver(); };
  if ($('#tripMapBtn')) $('#tripMapBtn').onclick = () => {
    const b = [...(s.done || []), ...(s.cancelled || [])].find(x => String(x.id) === String(tripDetailId));
    if (!b) return;
    driverMenuOpen = false; const dr = $('#drvDrawer'); if (dr) dr.classList.remove('open');
    if (b.pickupLat != null) setMarker('pickup', { lat: b.pickupLat, lng: b.pickupLng }, '🟢 ' + L('ஏறும் இடம் (Pickup)','Pickup point') + ': ' + b.pickup);
    if (b.dropLat != null) setMarker('drop', { lat: b.dropLat, lng: b.dropLng }, '🔴 ' + L('இறங்கும் இடம் (Drop)','Drop / end point') + ': ' + b.drop);
    refreshMapSize(true);
    const m = $('#map'); if (m) m.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const stmtRows = () => doneF.map(b => [fmtDate(b.completedAt || b.createdAt), b.code || ('YT' + b.id), b.pickup, b.drop, b.bill.km, b.bill.gpsKm || '', b.bill.distanceFare, b.bill.waitingCharge, b.bill.toll, b.bill.parking, b.bill.discount, b.bill.total, b.bill.commission, b.bill.driverNet ?? (b.bill.total - b.bill.commission), b.rating || '']);
  if ($('#stmtCsvBtn')) $('#stmtCsvBtn').onclick = () => {
    const head = ['Date IST','Booking','Pickup','Drop','Km','GPS Km','Fare','Waiting','Toll','Parking','Offer Discount','Total','Commission','Driver Net','Rating'];
    const csv = [head, ...stmtRows()].map(r => r.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\n');
    const csvName = 'yt-cabs-statement-' + tripPeriod + '.csv';
    const b64 = btoa(unescape(encodeURIComponent('\ufeff' + csv)));
    if (!ytSaveFile(csvName, 'text/csv', b64)) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
      a.download = csvName; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
  };
  if ($('#stmtPrintBtn')) $('#stmtPrintBtn').onclick = () => {
    const stmtHtml = ('<html><head><title>YT Cabs Statement</title><style>body{font-family:sans-serif}table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:6px;font-size:12px}th{background:#111;color:#f5c518}</style></head><body>'
      + '<h2>YT Cabs — ' + L('பயண அறிக்கை','Trip Statement') + ' (' + tripPeriod + ')</h2>'
      + '<p>' + esc(s.me.name) + ' · ' + esc(s.me.vehicleNo || '') + '</p>'
      + '<table><tr><th>Date IST</th><th>Booking</th><th>Pickup</th><th>Drop</th><th>Km</th><th>Total</th><th>Commission</th><th>Net</th></tr>'
      + doneF.map(b => '<tr><td>' + esc(fmtDate(b.completedAt || b.createdAt)) + '</td><td>' + esc(b.code || '') + '</td><td>' + esc(b.pickup) + '</td><td>' + esc(b.drop) + '</td><td>' + b.bill.km + '</td><td>₹' + b.bill.total + '</td><td>₹' + b.bill.commission + '</td><td>₹' + (b.bill.driverNet ?? (b.bill.total - b.bill.commission)) + '</td></tr>').join('')
      + '</table><p><b>Total ₹' + earnedTotal + ' · Commission ₹' + commissionTotal + ' · Net ₹' + netTotal + '</b></p></body></html>');
    const pn = ytNative();
    if (pn && pn.printHtml) { try { pn.printHtml(stmtHtml); return; } catch {} }
    const w = window.open('', '_blank');
    if (!w) return alert(L('அச்சு சாளரம் திறக்க முடியவில்லை — popup அனுமதி கொடுங்கள்', 'Could not open print window — allow popups'));
    w.document.write(stmtHtml); w.document.close(); w.focus(); w.print();
  };
  // Driver live map: own GPS + customer pickup + drop, fitted together
  if (s.me.lat != null) setMarker('me', { lat: s.me.lat, lng: s.me.lng }, '🧑‍✈️ ' + L('நீங்கள்', 'You') + ' · ' + carTypeLabel(s.me.carType || 'Sedan'), { car: s.me.carType || 'Sedan' });
  const focus = active || offer;
  if (focus && focus.pickupLat != null) setMarker('pickup', { lat: focus.pickupLat, lng: focus.pickupLng }, '🟢 ' + L('ஏறும் இடம் (Pickup)', 'Pickup point') + ': ' + focus.pickup);
  if (focus && focus.dropLat != null) setMarker('drop', { lat: focus.dropLat, lng: focus.dropLng }, '🔴 ' + L('இறங்கும் இடம் (Drop)', 'Drop / end point') + ': ' + focus.drop);
  if (!focus) { removeMarker('pickup'); removeMarker('drop'); }
  if (focus) refreshMapSize(true);
  const etaEl = $('#drvEta');
  if (etaEl && active && s.me.lat != null && active.pickupLat != null) {
    const rad = x => x * Math.PI / 180;
    const h = Math.sin(rad(active.pickupLat - s.me.lat) / 2) ** 2 + Math.cos(rad(s.me.lat)) * Math.cos(rad(active.pickupLat)) * Math.sin(rad(active.pickupLng - s.me.lng) / 2) ** 2;
    const km = 2 * 6371 * Math.asin(Math.sqrt(h));
    etaEl.textContent = `📍 ${L('ஏறும் இடம்', 'Pickup')} ${km.toFixed(1)} km · ${L('வரும் நேரம் சுமார்', 'ETA ~')}${Math.max(1, Math.round(km / 30 * 60))} ${L('நிமிடம்', 'min')}`;
  } else if (etaEl) etaEl.textContent = L('இயக்கு பொத்தானை அழுத்தினால் உங்கள் இருப்பிடமும் ஏறும் இடமும் வரைபடத்தில் தெரியும்', 'Tap ONLINE to see your location and the pickup on the map'
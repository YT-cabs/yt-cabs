tripDetailBack">← ${L('பயணப் பட்டியல்','Trip list')}</button>
      <p><span class="pill">${tripLabel(tripDetail)}</span> <span class="pill">${tripDetail.bill ? L('முடிந்தது','Completed') : L('ரத்து','Cancelled')}</span>${tripDetail.rating ? ' ⭐' + num(tripDetail.rating) : ''}</p>
      <p>🟢 <b>${L('ஏறும் இடம்','Pickup point')}:</b> ${esc(tripDetail.pickup)}<br>🔴 <b>${L('இறங்கும் இடம்','Drop / end point')}:</b> ${esc(tripDetail.drop)}</p>
      <p class="muted">${histDate('பயணத் தேதி','Trip date', tripDetail.completedAt || tripDetail.cancelledAt || tripDetail.createdAt)} IST<br>
      ${esc(tripDetail.name || '')}</p>
      ${tripDetail.bill ? `<p>${num(tripDetail.bill.km)} km${tripDetail.bill.gpsKm ? ' · 🛰 GPS ' + Number(tripDetail.bill.gpsKm).toFixed(1) + ' km' : ''} · ${L('கட்டணம்','fare')} ${money(tripDetail.bill.distanceFare)} · ${L('காத்திருப்பு','waiting')} ${money(tripDetail.bill.waitingCharge)}${tripDetail.bill.waitingMin ? ' (' + num(tripDetail.bill.waitingMin) + ' min)' : ''} · ${L('சுங்கம்','toll')} ${money(tripDetail.bill.toll)} · ${L('நிறுத்தம்','parking')} ${money(tripDetail.bill.parking)}${tripDetail.bill.discount > 0 ? '<br><span class="offer-line">' + discountLine(tripDetail) + '</span>' : ''}<br>
      <b>${L('வாடிக்கையாளரிடம் வசூல்','Customer collection')} ${money(tripDetail.bill.total)}</b> · ${L('தரகு','commission')} ${money(tripDetail.bill.commission)} · <b>${L('உங்களுக்கு','Your net')} ${money(tripDetail.onlinePayment?.driverNet != null ? tripDetail.onlinePayment.driverNet : (tripDetail.bill.driverNet ?? (num(tripDetail.bill.total) - num(tripDetail.bill.commission))))}</b>${tripDetail.onlinePayment?.gatewayFee != null ? ' · Razorpay ' + L('கட்டணம்','fee') + ' ₹' + Number(tripDetail.onlinePayment.gatewayFee).toFixed(2) : ''}${commissionViaLabel(tripDetail) ? ' · ' + commissionViaLabel(tripDetail) : ''}</p>` : ''}
      <div class="row"><button type="button" class="ghost" id="tripMapBtn">🗺 ${L('வரைபடத்தில் பார்','View on map')}</button>
      ${tripDetail.bill ? `<button type="button" class="ghost billBtn" data-id="${idAttr(tripDetail.id)}">⬇️ ${t('bill')}</button>` : ''}</div>
    </div>` : `
    <div class="row">${[['today',L('இன்று','Today')],['yesterday',L('நேற்று','Yesterday')],['week',L('இந்த வாரம்','This week')],['all',L('எல்லாம்','All')]].map(([k,l])=>`<button type="button" class="${tripPeriod===k?'':'ghost'} tripPeriodBtn" data-period="${k}">${l}</button>`).join('')}</div>
    <div class="stat-grid" style="grid-template-columns:1fr 1fr 1fr">
      <div class="stat"><b>${doneF.length}</b><span>${L('பயணங்கள்','Trips')}</span></div>
      <div class="stat"><b>${kmTotal.toFixed(1)} km</b><span>${L('மொத்த தூரம்','Total km')}</span></div>
      <div class="stat"><b>${money(earnedTotal)}</b><span>${L('மொத்தக் கட்டணம்','Fare total')}</span></div>
      <div class="stat"><b>${money(commissionTotal)}</b><span>${L('மொத்த தரகு','Commission total')}</span></div>
      <div class="stat"><b>${money(netTotal)}</b><span>${L('உங்களுக்கு (net)','Your net')}</span></div>
      <div class="stat"><b>${cancF.length}</b><span>${L('ரத்து','Cancelled')}</span></div></div>
    <label>🔍 ${L('தேடு (இடம் / வாடிக்கையாளர்)','Search (place / customer)')}</label>
    <input id="tripSearch" value="${esc(tripSearch)}" placeholder="${L('எ.கா. Karur','e.g. Karur')}">
    <label>${L('நிலை','Status')}</label>
    <select id="tripStatus"><option value="all"${tripStatus==='all'?' selected':''}>${L('எல்லாம்','All')}</option><option value="completed"${tripStatus==='completed'?' selected':''}>${L('முடிந்தது','Completed')}</option><option value="cancelled"${tripStatus==='cancelled'?' selected':''}>${L('ரத்து','Cancelled')}</option></select>
    <div class="row"><button type="button" class="ghost" id="stmtCsvBtn">⬇️ ${L('அறிக்கை CSV','Statement CSV')}</button>
    <button type="button" class="ghost" id="stmtPrintBtn">🖨 ${L('அறிக்கை அச்சு / PDF','Statement print / PDF')}</button></div>
  ${cancF.map(b => `<div class="card trip-card" data-trip-id="${idAttr(b.id)}"><p><span class="pill off">❌ ${L('ரத்து செய்யப்பட்டது','Cancelled')}</span> <span class="pill">${tripLabel(b)}</span><br>🟢 ${esc(b.pickup)}<br>🔴 ${esc(b.drop)}</p><p class="muted">${esc(b.name)}</p><p class="muted">${histDate('ரத்து செய்த தேதி','Cancelled date', b.cancelledAt || b.createdAt)}</p></div>`).join('')}
  ${doneF.map(b => `<div class="card trip-card" data-trip-id="${idAttr(b.id)}"><p><span class="pill">${tripLabel(b)}</span> <b>${money(b.bill.total)}</b> ${b.rating ? '⭐' + num(b.rating) : ''}<br>🟢 ${esc(b.pickup)}<br>🔴 ${esc(b.drop)}</p>
    <p class="muted">${histDate('பயணத் தேதி','Trip date', b.completedAt || b.startedAt || b.createdAt)}</p>
    <p class="muted">${num(b.bill.km)} km${b.bill.gpsKm ? ' · 🛰 GPS ' + Number(b.bill.gpsKm).toFixed(1) + ' km' : ''} · ${L('கட்டணம்','fare')} ${money(b.bill.distanceFare)} · ${L('காத்திருப்பு','waiting')} ${money(b.bill.waitingCharge)} · ${L('சுங்கம்','toll')} ${money(b.bill.toll)} · ${L('நிறுத்தம்','parking')} ${money(b.bill.parking)}${b.bill.discount > 0 ? '<br><span class="offer-line">' + discountLine(b) + '</span>' : ''}<br>
    ${L('தரகு','Commission')} ${money(b.bill.commission)} · <b>${L('உங்களுக்கு','Your net')} ${money(b.onlinePayment?.driverNet != null ? Number(b.onlinePayment.driverNet).toFixed(2) : (b.bill.driverNet ?? (b.bill.total - b.bill.commission)))}</b>${b.onlinePayment?.gatewayFee != null ? ' · Razorpay ' + L('கட்டணம்','fee') + ' ' + money(b.onlinePayment.gatewayFee) : ''}${commissionViaLabel(b) ? ' · ' + commissionViaLabel(b) : ''} · ${L('முடிந்தது','Completed')}</p>
    <div class="row"><button type="button" class="ghost tripOpenBtn" data-id="${idAttr(b.id)}">👁 ${L('விவரம் பார்','View detail')}</button><button type="button" class="ghost billBtn" data-id="${idAttr(b.id)}">⬇️ ${t('bill')}</button></div></div>`).join('')}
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
  DRIVER_FIELDS.forEach(sel => { const el = $(sel); if (!el || driverFormCache[sel] == null || driverFormCache[sel] === '') return; if (el.type === 'checkbox') el.checked = !!driverFormCache[sel]; else el.value = driverFormCache[sel]; });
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
  $('#dlogout').onclick = () => { driverMenuOpen = false; logoutRole('driver', renderDriver); }; // final59 shared cleanup
  if ($('#goOnline')) $('#goOnline').onclick = async e => { ensureAudio(); e.currentTarget.disabled=true; const onlineCap = ytSessionCapture('driver'); if(driverState?.me)driverState.me.online=true; syncBubbleOnline(true); drawDriver();
    try { await api('/api/driver/online',{body:{}},'driver'); }
    catch(err) { if (!ytSessionStill('driver', onlineCap)) return; alert(err.message); }
    if (!ytSessionStill('driver', onlineCap)) return; // final68 logout/switch during Go Online: NO GPS/heartbeat restart, no location as next driver
    startWatch(onlineCap); refreshDriver(); };
  if ($('#goOffline')) $('#goOffline').onclick = async () => { const offlineCap = ytSessionCapture('driver'); syncBubbleOnline(false); stopWatch(); removeMarker('me'); if (driverState?.me) driverState.me.online = false; drawDriver(); try { await api('/api/driver/offline', { body: {} }, 'driver'); } catch {} if (ytSessionStill('driver', offlineCap)) refreshDriver(); };
  $('#soundBtn').onclick = () => {
    alertSoundOn = !alertSoundOn;
    try { localStorage.setItem('yt_alert_sound', alertSoundOn ? 'on' : 'off'); } catch {}
    if (alertSoundOn) beep(); // turning on also tests/unlocks audio
    drawDriver();
  };
  $('#wakeBtn').onclick = async () => {
    const wakeCap = ytSessionCapture('driver'); // final68
    if (wakeLock) { const wl = wakeLock; try { await wl.release(); } catch {} if (wakeLock === wl) wakeLock = null; if (ytSessionStill('driver', wakeCap)) drawDriver(); return; }
    try { const wl = await navigator.wakeLock.request('screen');
      if (!ytSessionStill('driver', wakeCap)) { try { await wl.release(); } catch {} return; }
      wakeLock = wl; wakeLock.addEventListener?.('release', () => { if (wakeLock === wl) wakeLock = null; }); drawDriver(); }
    catch { if (ytSessionStill('driver', wakeCap)) alert(L('இந்த வசதி இந்தக் கைபேசியில் இல்லை', 'Wake lock not supported')); }
  };
  const doAccept = () => acceptOffer(offer);
  const doReject = async () => { const rejectCap = ytSessionCapture('driver'); stopAlert(); try { await api('/api/driver/reject', { body: { bookingId: offer.id } }, 'driver'); } catch (e) { if (ytSessionStill('driver', rejectCap)) alert(e.message); } if (ytSessionStill('driver', rejectCap)) refreshDriver(); };
  if ($('#acceptBtn')) $('#acceptBtn').onclick = doAccept;
  if ($('#rejectBtn')) $('#rejectBtn').onclick = doReject;
  if ($('#acceptBtn2')) $('#acceptBtn2').onclick = doAccept;
  if ($('#rejectBtn2')) $('#rejectBtn2').onclick = doReject;
  const odoVal = () => Number(String($('#odo')?.value || '').replace(/[^0-9.]/g, ''));
  if ($('#reachedBtn')) $('#reachedBtn').onclick = async e => {
    e.currentTarget.disabled = true;
    const reachedCap = ytSessionCapture('driver'); // final68
    try { await api('/api/driver/reached', { body: { bookingId: active.id } }, 'driver'); if (!ytSessionStill('driver', reachedCap)) return; await refreshDriver(true); }
    catch (err) { if (!ytSessionStill('driver', reachedCap)) return; e.currentTarget.disabled = false; const m = $('#odoMsg'); if (m) m.textContent = err.message; alert(err.message); }
  };
  const odoMsg = t => { const m = $('#odoMsg'); if (m) m.textContent = t; };
  const parseOdo = sel => { const raw = String($(sel)?.value ?? '').trim(); if (raw === '') return { empty: true, val: 0 }; const v = Number(raw); return { empty: false, val: v, ok: Number.isFinite(v) && v > 0 && v < 10000000 }; };
  if ($('#saveStartOdoBtn')) $('#saveStartOdoBtn').onclick = async e => {
    const o = parseOdo('#odoStartOpt');
    if (o.empty || !o.ok) { odoMsg(L('⚠️ தொடக்க எண்ணைச் சரியாகப் போடுங்கள் (எ.கா. 45230). முடியாவிட்டால் Skip அழுத்துங்கள்.', '⚠️ Enter the start reading correctly (e.g. 45230), or tap Skip.')); $('#odoStartOpt')?.focus(); return; }
    e.currentTarget.disabled = true;
    const odoCap = ytSessionCapture('driver'); // final68
    try { await api('/api/driver/start-odo', { body: { bookingId: active.id, odoStart: o.val } }, 'driver'); if (!ytSessionStill('driver', odoCap)) return; delete driverFormCache['#odoStartOpt']; odoMsg('✅ ' + L('தொடக்க எண் சேமிக்கப்பட்டது', 'Start reading saved') + ': ' + o.val + ' km'); await refreshDriver(true); }
    catch (err) { if (!ytSessionStill('driver', odoCap)) return; e.currentTarget.disabled = false; odoMsg(err.message); }
  };
  if ($('#skipStartOdoBtn')) $('#skipStartOdoBtn').onclick = () => { const el = $('#odoStartOpt'); if (el) el.value = ''; delete driverFormCache['#odoStartOpt']; odoMsg(L('சரி, தூரமானி இல்லாமல் தொடங்கலாம். குறியீட்டைப் போடுங்கள்.', 'OK, start without odometer. Enter the code.')); $('#startPin')?.focus(); };
  if ($('#startBtn')) $('#startBtn').onclick = async e => {
    const pin = String($('#startPin')?.value || '').trim();
    if (!/^\d{4}$/.test(pin)) { odoMsg(L('வாடிக்கையாளரிடம் 4 இலக்கத் தொடக்கக் குறியீட்டைக் கேட்டுப் போடுங்கள்', "Ask the customer for the 4-digit start code and enter it")); $('#startPin')?.focus(); return; }
    const o = parseOdo('#odoStartOpt');
    if (!o.empty && !o.ok) { odoMsg(L('⚠️ தொடக்க எண் தவறு. சரி பண்ணுங்கள் அல்லது Skip அழுத்தி எண்ணை நீக்குங்கள்.', '⚠️ Start reading is wrong. Fix it or tap Skip to clear it.')); $('#odoStartOpt')?.focus(); return; }
    e.currentTarget.disabled = true;
    const startCap = ytSessionCapture('driver'); // final68
    try { await api('/api/driver/start', { body: { bookingId: active.id, pin, ...(o.ok ? { odoStart: o.val } : {}) } }, 'driver'); if (!ytSessionStill('driver', startCap)) return; driverFormCache = {}; await refreshDriver(true); }
    catch (err) { if (!ytSessionStill('driver', startCap)) return; e.currentTarget.disabled = false; odoMsg(err.message); alert(err.message); }
  };
  const odoPreview = () => { const a = parseOdo('#odoStartOpt'), b = parseOdo('#odoEndOpt'), el = $('#odoKmPreview'); if (!el) return;
    el.textContent = (a.ok && b.ok && b.val > a.val) ? '🚗 ' + L('தூரமானி தூரம்', 'Odometer distance') + ': ' + (b.val - a.val).toFixed(1) + ' km' : ''; };
  ['#odoStartOpt', '#odoEndOpt'].forEach(sel => { const el = $(sel); if (el) el.addEventListener('input', odoPreview); }); odoPreview();
  const doEnd = async (skipOdo, btn) => {
    let body = { bookingId: active.id, waitingHrs: $('#waitH')?.value || '0', toll: $('#toll')?.value || '0', parking: $('#park')?.value || '0', ...tollParkFlagsRead('tp') };
    if (!skipOdo) {
      const a = parseOdo('#odoStartOpt'), b = parseOdo('#odoEndOpt');
      if (a.empty && b.empty) { /* GPS alone */ }
      else if (a.empty || b.empty) { odoMsg(L('⚠️ தொடக்கம், முடிவு இரண்டு எண்ணும் போடுங்கள். முடியாவிட்டால் கீழே Skip அழுத்துங்கள்.', '⚠️ Enter both start and end readings, or tap Skip below.')); (a.empty ? $('#odoStartOpt') : $('#odoEndOpt'))?.focus(); return; }
      else if (!a.ok || !b.ok) { odoMsg(L('⚠️ தூரமானி எண் தவறு. சரி பண்ணுங்கள் அல்லது Skip அழுத்துங்கள்.', '⚠️ Odometer reading is wrong. Fix it or tap Skip.')); return; }
      else if (b.val <= a.val) { odoMsg(L('⚠️ முடிவு எண் தொடக்க எண்ணை விட அதிகமாக இருக்க வேண்டும்', '⚠️ End reading must be more than start reading') + ' (' + a.val + '). ' + L('சரி பண்ணுங்கள் அல்லது Skip அழுத்துங்கள்.', 'Fix it or tap Skip.')); $('#odoEndOpt')?.focus(); return; }
      else body = { ...body, odoStart: a.val, odoEnd: b.val };
    }
    if (btn) btn.disabled = true;
    const endCap = ytSessionCapture('driver'); // final68 End Trip modal of A never shows under B
    try { const r = await api('/api/driver/end', { body }, 'driver');
      if (!ytSessionStill('driver', endCap)) return;
      driverFormCache = {}; await refreshDriver(true);
      if (!ytSessionStill('driver', endCap)) return;
      const done = r.booking; showModal(`<h3>✅ ${L('பயணம் முடிந்தது', 'Trip completed')}</h3><p class="bill-total">${money(done.bill.total)}</p><p>${esc(done.pickup)} → ${esc(done.drop)} · ${num(done.bill.km)} km${done.startOdo != null && done.endOdo != null ? '<br>🚗 ' + L('தூரமானி', 'Odometer') + ' ' + num(done.startOdo) + ' → ' + num(done.endOdo) + ' = ' + Number(done.bill.odoKm || (done.endOdo - done.startOdo)).toFixed(1) + ' km' : ''}</p>`); }
    catch (err) { if (!ytSessionStill('driver', endCap)) return; if (btn) btn.disabled = false; odoMsg(err.message); alert(err.message); }
  };
  if ($('#endBtn')) $('#endBtn').onclick = e => doEnd(false, e.currentTarget);
  if ($('#skipEndOdoBtn')) $('#skipEndOdoBtn').onclick = e => doEnd(true, e.currentTarget);
  if ($('#dSos')) $('#dSos').onclick = () => sosTap(active, 'driver'); // final31 immediate, no password
  wireWallet(s);
  wireHistFilter('hist-date-input', v => { histFilterDate = v; }, drawDriver);
  if ($('#profileSaveBtn')) $('#profileSaveBtn').onclick = async e => {
    const msg = $('#profileMsg');
    if ($('#pPass').value && newPasswordBad($('#pPass').value)) { if (msg) msg.textContent = newPasswordMsg(); alert(newPasswordMsg()); return; } // final57
    e.currentTarget.disabled = true;
    const profileCap = ytSessionCapture('driver'); // final68 A's docs/profile never submit or alert under B
    try {
      const docs = {};
      for (const k of ['licence','rc','permit','insurance','pollution']) { docs[k] = { img: await fileToDataUrl($('#pdoc_' + k)), expiry: $('#pexp_' + k).value }; if (!ytSessionStill('driver', profileCap)) return; }
      const photo = await fileToDataUrl($('#pphoto')); if (!ytSessionStill('driver', profileCap)) return;
      const vehiclePhoto = await fileToDataUrl($('#pvehPhoto')); if (!ytSessionStill('driver', profileCap)) return;
      const r = await api('/api/driver/profile-update', { body: { name: $('#pName').value.trim(), phone: $('#pPhone').value.trim(), password: $('#pPass').value, currentPassword: $('#pCurPass')?.value || '', photo, vehiclePhoto, vehicleNo: $('#pVeh').value.trim(), carModel: $('#pModel').value.trim(), carType: $('#pType').value, docs } }, 'driver');
      if (!ytSessionStill('driver', profileCap)) return;
      PROFILE_FIELDS.forEach(sel => delete driverFormCache[sel]);
      alert(r.reverified ? L('✅ சுயவிவரம் சேமிக்கப்பட்டது. ஆவணங்கள் மீண்டும் சரிபார்க்கப்பட்டது.', '✅ Profile saved. Documents re-checked.') : L('✅ சுயவிவரம் சேமிக்கப்பட்டது.', '✅ Profile saved.'));
      if (ytSessionStill('driver', profileCap)) await refreshDriver();
    } catch (err) { if (!ytSessionStill('driver', profileCap)) return; e.currentTarget.disabled = false; if (msg) msg.textContent = err.message; alert(err.message); }
  };
  if ($('#payoutSaveBtn')) $('#payoutSaveBtn').onclick = async e => {
    const msg = $('#payoutMsg');
    if ($('#payAcct').value.trim() !== $('#payAcct2').value.trim()) { if (msg) msg.textContent = L('இரண்டு கணக்கு எ
s.me.vehiclePhoto ? L('இப்போது உள்ள வாகனப் படம்.','Current vehicle picture.') : L('இன்னும் வாகனப் படம் இல்லை — கீழே சேருங்கள்.','No vehicle picture yet — add one below.')}</span></div>
      ${photoField('pvehPhoto')}
      <label>${t('name')}</label><input id="pName" value="${esc(s.me.name)}">
      <label>${t('phone')}</label><input id="pPhone" inputmode="tel" value="${esc(s.me.phone||'')}">
      <label>${L('இப்போதைய கடவுச்சொல் (phone/vehicle/document/password மாற்ற)','Current password (to change phone/vehicle/documents/password)')}</label><input id="pCurPass" type="password" autocomplete="current-password"><label>${L('புதிய கடவுச்சொல் (மாற்ற வேண்டுமெனில் மட்டும்)','New password (only to change)')}</label><input id="pPass" type="password" autocomplete="new-password">
      <label>${L('வாகன எண்','Vehicle number')}</label><input id="pVeh" value="${esc(s.me.vehicleNo||'')}">
      <label>${L('வாகன மாதிரி','Car model')}</label><input id="pModel" value="${esc(s.me.carModel||'')}">
      <label>${L('வாகன வகை','Car type')}</label><select id="pType">${['Mini','Sedan','SUV'].map(v=>`<option value="${v}"${v===s.me.carType?' selected':''}>${carTypeLabel(v)}</option>`).join('')}</select>
      ${['licence','rc','permit','insurance','pollution'].map(k=>{const doc=(s.me.docs||{})[k]||{};const v=s.me.aiDocs?.docs?.[k]?.verdict;return `<label>${docLabel(k)} ${doc.hasImg?'✅':''}${v?' · '+(v==='correct'?'✅':v==='wrong'?'❌':'⚠️'):''}</label>${photoField('pdoc_'+k)}<label>${docLabel(k)} ${L('காலாவதி','expiry')}</label><input id="pexp_${k}" type="date" value="${esc(doc.expiry||'')}">`;}).join('')}
      <button class="big" id="profileSaveBtn">💾 ${L('சேமி','Save profile')}</button>
      ${s.customerOnlinePayEnabled ? `<hr><h3>🏦 ${L('வங்கிக் கணக்கு — ஆன்லைன் கட்டணம் உங்கள் கணக்கிற்கு வர','Bank account — online trip payment to your account')}</h3>
      ${s.payout?.linked ? `<p><b>${L('✅ வங்கிக் கணக்கு இணைக்கப்பட்டது','✅ Bank account linked')}</b> · ****${esc(s.payout.bankLast4 || '')} · ${esc(s.payout.ifsc || '')}</p><p class="muted">${L('மாற்ற வேண்டுமெனில் புது விவரம் போட்டுச் சேமியுங்கள்.','To change it, enter new details and save.')}</p>` : `<p class="muted">${L('வாடிக்கையாளர் ஆன்லைனில் செலுத்தினால் தொகை நேரடியாக உங்கள் வங்கிக் கணக்கிற்கு வரும். பணப் பயணத்திற்குப் பணப்பை அப்படியே.','When a customer pays online, the amount goes straight to your bank account. Cash trips still use the wallet.')}</p>`}
      <label>${L('வங்கிக் கணக்கில் உள்ள பெயர்','Name on bank account')}</label><input id="payName" autocomplete="name" value="${esc(s.payout?.beneficiaryName || s.me.name || '')}">
      <label>${L('வங்கிக் கணக்கு எண்','Bank account number')}</label><input id="payAcct" inputmode="numeric" autocomplete="off">
      <label>${L('வங்கிக் கணக்கு எண்ணை மீண்டும் போடுங்கள்','Re-enter bank account number')}</label><input id="payAcct2" inputmode="numeric" autocomplete="off">
      <label>IFSC</label><input id="payIfsc" autocomplete="off" style="text-transform:uppercase" value="${esc(s.payout?.ifsc || '')}">
      <label>${L('மின்னஞ்சல் (வேண்டுமெனில் மட்டும்)','Email (optional)')}</label><input id="payEmail" type="email" autocomplete="email">
      <label class="row" style="align-items:flex-start;gap:8px"><input type="checkbox" id="payTnc" style="width:auto;margin-top:4px"><span>${L('என் வங்கி விவரத்தைக் கட்டண நிறுவனத்திடம் கொடுக்கவும் விதிகளையும் ஏற்கிறேன்.','I agree to share my bank details with the payment company and accept its terms.')}</span></label>
      <label>${L('இப்போதைய கடவுச்சொல்','Current password')}</label><input id="payCurPass" type="password" autocomplete="current-password"><button class="big" id="payoutSaveBtn">🏦 ${L('வங்கிக் கணக்கைச் சேமி','Save bank account')}</button>
      <p class="muted" id="payoutMsg">${L('கணக்கு எண் இங்கே சேமிக்கப்படாது; கட்டண நிறுவனத்திற்கு மட்டும் அனுப்பப்படும். யாரிடமும் அரட்டையில் சொல்லாதீர்கள்.','Account number is not stored here; it is sent only to the payment company. Never share it in chat.')}</p>` : ''}
      <p class="muted" id="profileMsg">${L('ஆவணம் மாறினால் மீண்டும் சரிபார்க்கப்படும்; நிர்வாகிக்கும் தெரியும்.','Changed documents are re-checked; Admin sees the update.')}</p></div>
    </section>
    <div class="driver-section" data-menu-panel="wallet"${driverMenuSection==='wallet'?'':' hidden'}><button type="button" class="ghost drv-back">← ${L('பின்','Back')}</button>${walletHtml(s)}</div>
    <section class="driver-section" data-menu-panel="trips"${driverMenuSection==='trips'?'':' hidden'}><button type="button" class="ghost drv-back">← ${L('பின்','Back')}</button>
    <h3>🚖 ${L('பயண வரலாறு','Trip History')}</h3>
    ${tripDetail ? `<div class="card">
      <button type="button" class="ghost" id="tripDetailBack">← ${L('பயணப் பட்டியல்','Trip list')}</button>
      <p><span class="pill">${tripLabel(tripDetail)}</span> <span class="pill">${tripDetail.bill ? L('முடிந்தது','Completed') : L('ரத்து','Cancelled')}</span>${tripDetail.rating ? ' ⭐' + tripDetail.rating : ''}</p>
      <p>🟢 <b>${L('ஏறும் இடம் (Pickup)','Pickup point')}:</b> ${esc(tripDetail.pickup)}<br>🔴 <b>${L('இறங்கும் இடம் (Drop)','Drop / end point')}:</b> ${esc(tripDetail.drop)}</p>
      <p class="muted">${histDate('பயணத் தேதி','Trip date', tripDetail.completedAt || tripDetail.cancelledAt || tripDetail.createdAt)} IST<br>
      ${esc(tripDetail.name || '')}</p>
      ${tripDetail.bill ? `<p>${tripDetail.bill.km} km${tripDetail.bill.gpsKm ? ' · 🛰 GPS ' + Number(tripDetail.bill.gpsKm).toFixed(1) + ' km' : ''} · ${L('கட்டணம்','fare')} ₹${tripDetail.bill.distanceFare} · ${L('காத்திருப்பு','waiting')} ₹${tripDetail.bill.waitingCharge}${tripDetail.bill.waitingMin ? ' (' + tripDetail.bill.waitingMin + ' min)' : ''} · ${L('சுங்கம்','toll')} ₹${tripDetail.bill.toll} · ${L('நிறுத்தம்','parking')} ₹${tripDetail.bill.parking}${tripDetail.bill.discount > 0 ? '<br><span class="offer-line">' + discountLine(tripDetail) + '</span>' : ''}<br>
      <b>${L('மொத்தம்','Total')} ₹${tripDetail.bill.total}</b> · ${L('தரகு','commission')} ₹${tripDetail.bill.commission} · <b>${L('உங்களுக்கு','Your net')} ₹${tripDetail.onlinePayment?.driverNet != null ? Number(tripDetail.onlinePayment.driverNet).toFixed(2) : (tripDetail.bill.driverNet ?? (tripDetail.bill.total - tripDetail.bill.commission))}</b>${tripDetail.onlinePayment?.gatewayFee != null ? ' · Razorpay ' + L('கட்டணம்','fee') + ' ₹' + Number(tripDetail.onlinePayment.gatewayFee).toFixed(2) : ''}${commissionViaLabel(tripDetail) ? ' · ' + commissionViaLabel(tripDetail) : ''}</p>` : ''}
      <div class="row"><button type="button" class="ghost" id="tripMapBtn">🗺 ${L('வரைபடத்தில் பார்','View on map')}</button>
      ${tripDetail.bill ? `<button type="button" class="ghost billBtn" data-id="${tripDetail.id}">⬇️ ${t('bill')}</button>` : ''}</div>
    </div>` : `
    <div class="row">${[['today',L('இன்று','Today')],['yesterday',L('நேற்று','Yesterday')],['week',L('இந்த வாரம்','This week')],['all',L('எல்லாம்','All')]].map(([k,l])=>`<button type="button" class="${tripPeriod===k?'':'ghost'} tripPeriodBtn" data-period="${k}">${l}</button>`).join('')}</div>
    <div class="stat-grid" style="grid-template-columns:1fr 1fr 1fr">
      <div class="stat"><b>${doneF.length}</b><span>${L('பயணங்கள்','Trips')}</span></div>
      <div class="stat"><b>${kmTotal.toFixed(1)} km</b><span>${L('மொத்த தூரம்','Total km')}</span></div>
      <div class="stat"><b>₹${earnedTotal}</b><span>${L('மொத்தக் கட்டணம்','Fare total')}</span></div>
      <div class="stat"><b>₹${commissionTotal}</b><span>${L('மொத்த தரகு','Commission total')}</span></div>
      <div class="stat"><b>₹${netTotal}</b><span>${L('உங்களுக்கு (net)','Your net')}</span></div>
      <div class="stat"><b>${cancF.length}</b><span>${L('ரத்து','Cancelled')}</span></div></div>
    <label>🔍 ${L('தேடு (இடம் / வாடிக்கையாளர்)','Search (place / customer)')}</label>
    <input id="tripSearch" value="${esc(tripSearch)}" placeholder="${L('எ.கா. Karur','e.g. Karur')}">
    <label>${L('நிலை','Status')}</label>
    <select id="tripStatus"><option value="all"${tripStatus==='all'?' selected':''}>${L('எல்லாம்','All')}</option><option value="completed"${tripStatus==='completed'?' selected':''}>${L('முடிந்தது','Completed')}</option><option value="cancelled"${tripStatus==='cancelled'?' selected':''}>${L('ரத்து','Cancelled')}</option></select>
    <div class="row"><button type="button" class="ghost" id="stmtCsvBtn">⬇️ ${L('அறிக்கை CSV','Statement CSV')}</button>
    <button type="button" class="ghost" id="stmtPrintBtn">🖨 ${L('அறிக்கை அச்சு / PDF','Statement print / PDF')}</button></div>
  ${cancF.map(b => `<div class="card trip-card" data-trip-id="${b.id}"><p><span class="pill off">❌ ${L('ரத்து செய்யப்பட்டது','Cancelled')}</span> <span class="pill">${tripLabel(b)}</span><br>🟢 ${esc(b.pickup)}<br>🔴 ${esc(b.drop)}</p><p class="muted">${esc(b.name)}</p><p class="muted">${histDate('ரத்து செய்த தேதி','Cancelled date', b.cancelledAt || b.createdAt)}</p></div>`).join('')}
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
  $('#dlogout').onclick = async () => { driverMenuOpen = false; syncBubbleOnline(false); stopWatch(); removeMarker('me');
    // final56: logout is ALWAYS attempted, even if going offline fails
    try { await api('/api/driver/offline', { body: {} }, 'driver'); } catch {}
    try { await api('/api/logout', { body: { role: 'driver' } }, 'driver'); } catch {}
    clearToken('driver'); store.del('yt_driver_cache'); driverState = null; renderDriver(); };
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
      else if (b.val <= a.val) { odoMsg(L('⚠️ முடிவு எண் தொடக்க எண்ணை விட அதிகமாக இருக்க வேண்டும்', '⚠️ End reading must be more than start reading') + ' (' + a.val + '). ' + L('சரி பண்ணுங்கள் அல
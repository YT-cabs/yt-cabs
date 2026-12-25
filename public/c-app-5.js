ன்.','I agree to share my bank details with the payment company and accept its terms.')}</span></label>
      <button class="big" id="payoutSaveBtn">🏦 ${L('வங்கிக் கணக்கைச் சேமி','Save bank account')}</button>
      <p class="muted" id="payoutMsg">${L('கணக்கு எண் இங்கே சேமிக்கப்படாது; கட்டண நிறுவனத்திற்கு மட்டும் அனுப்பப்படும். யாரிடமும் அரட்டையில் சொல்லாதீர்கள்.','Account number is not stored here; it is sent only to the payment company. Never share it in chat.')}</p>` : ''}
      <p class="muted" id="profileMsg">${L('ஆவணம் மாறினால் மீண்டும் சரிபார்க்கப்படும்; நிர்வாகிக்கும் தெரியும்.','Changed documents are re-checked; Admin sees the update.')}</p></div>
    </section>
    <div class="driver-section" data-menu-panel="wallet"${driverMenuSection==='wallet'?'':' hidden'}><button type="button" class="ghost drv-back">← ${L('பின்','Back')}</button>${walletHtml(s)}</div>
    <section class="driver-section" data-menu-panel="trips"${driverMenuSection==='trips'?'':' hidden'}><button type="button" class="ghost drv-back">← ${L('பின்','Back')}</button>
    <h3>🚖 ${L('பயண வரலாறு','Trip History')}</h3>
    ${histFilterHtml(histFilterDate, 'hist-date-input')}
    <div class="stat-grid" style="grid-template-columns:1fr 1fr 1fr">
      <div class="stat"><b>${doneF.length}</b><span>${histFilterDate ? L('அன்றைய பயணங்கள்', "That day's trips") : L('முடிந்த பயணங்கள்', 'Completed trips')}</span></div>
      <div class="stat"><b>₹${earnedTotal}</b><span>${L('மொத்த வருவாய்', 'Total earnings')}</span></div>
      <div class="stat"><b>₹${commissionTotal}</b><span>${L('மொத்த தரகு', 'Total commission')}</span></div></div>
  ${cancF.map(b => `<div class="card"><p><span class="pill off">❌ ${L('வாடிக்கையாளர் ரத்து செய்தார்', 'Cancelled by customer')}</span> <span class="pill">${tripLabel(b)}</span> ${esc(b.pickup)} → ${esc(b.drop)}</p><p class="muted">${esc(b.name)} · ${esc(b.phone)}</p>${histDate('ரத்து செய்த தேதி', 'Cancelled date', b.cancelledAt || b.createdAt) ? `<p class="muted">${histDate('ரத்து செய்த தேதி', 'Cancelled date', b.cancelledAt || b.createdAt)}</p>` : ''}</div>`).join('')}
  ${doneF.map(b => `<div class="card"><p><span class="pill">${tripLabel(b)}</span> ${esc(b.pickup)} → ${esc(b.drop)} · ₹${b.bill.total} ${b.rating ? '⭐' + b.rating : ''}</p>
    <p class="muted">${histDate('பயணத் தேதி', 'Trip date', b.completedAt || b.startedAt || b.createdAt)}</p>
    <p class="muted">${b.bill.km} km · ${L('கட்டணம்', 'fare')} ₹${b.bill.distanceFare} · ${L('காத்திருப்பு', 'waiting')} ₹${b.bill.waitingCharge} · ${L('கூடுதல் தூரம்', 'empty')} ₹${b.bill.emptyCharge || 0} · ${L('சுங்கம்', 'toll')} ₹${b.bill.toll} · ${L('நிறுத்தம்', 'parking')} ₹${b.bill.parking}${discountLine(b) ? '<br><span class="offer-line">' + discountLine(b) + '</span>' : ''}<br>${emptyLine(b)}</p>
    <p class="muted">${b.onlinePayment?.status === "paid" ? L(`✅ ஆன்லைனில் செலுத்தப்பட்டது · உங்கள் வங்கிக்கு ₹${b.onlinePayment.driverAmount || 0}`, `✅ Paid online · ₹${b.onlinePayment.driverAmount || 0} to your bank`) : b.bill.commission > 0 ? L(`தரகு ₹${b.bill.commission} பணப்பையிலிருந்து குறைக்கப்பட்டது${b.walletBalanceAfter != null ? ` · இருப்பு ₹${b.walletBalanceAfter}` : ``}`, `Commission ₹${b.bill.commission} deducted from wallet${b.walletBalanceAfter != null ? ` · balance ₹${b.walletBalanceAfter}` : ``}`) : b.bill.discount > 0 ? L(`சலுகை தள்ளுபடி ₹${b.bill.discount} — தரகு ₹0`, `Offer discount ₹${b.bill.discount} — commission ₹0`) : L('தரகு இல்லை (5 km-க்குள்)', 'No commission (within 5 km)')}</p>
    <div class="row"><button class="ghost billBtn" data-id="${b.id}">${t('bill')}</button></div></div>`).join('')}
    ${!doneF.length && !cancF.length ? `<p class="muted">${histFilterDate ? L('அந்தத் தேதியில் பயணம் இல்லை.', 'No trips on that date.') : L('இன்னும் பயண வரலாறு இல்லை.', 'No trip history yet.')}</p>` : ''}
    </section>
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
  // Separate view: options list OR one section (with Back), never both.
  DRIVER_FIELDS.forEach(sel => { const el = $(sel); if (el && driverFormCache[sel] != null && driverFormCache[sel] !== '') el.value = driverFormCache[sel]; });
  const newDrawer = document.querySelector('#drvDrawer .drawer');
  if (newDrawer && drawerScroll) newDrawer.scrollTop = drawerScroll;
  const setDrvMenu = open => { driverMenuOpen = open; const d = $('#drvDrawer'); if (d) d.classList.toggle('open', open); };
  const setWalletTab = () => { driverWalletTab = 'wallet'; setMenuSection('wallet'); };
  const setMenuSection = sec => {
    driverMenuSection = sec;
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
  $('#dlogout').onclick = () => { driverMenuOpen = false; syncBubbleOnline(false); clearToken('driver'); store.del('yt_driver_cache'); driverState = null; stopWatch(); renderDriver(); };
  if ($('#goOnline')) $('#goOnline').onclick = () => { ensureAudio(); startWatch(); };
  if ($('#goOffline')) $('#goOffline').onclick = async () => { syncBubbleOnline(false); stopWatch(); await api('/api/driver/offline', { body: {} }, 'driver'); refreshDriver(); };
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
  const doAccept = async () => { stopAlert(); try { await api('/api/driver/accept', { body: { bookingId: offer.id } }, 'driver'); } catch (e) { alert(e.message); } refreshDriver(); };
  const doReject = async () => { stopAlert(); try { await api('/api/driver/reject', { body: { bookingId: offer.id } }, 'driver'); } catch (e) { alert(e.message); } refreshDriver(); };
  if ($('#acceptBtn')) $('#acceptBtn').onclick = doAccept;
  if ($('#rejectBtn')) $('#rejectBtn').onclick = doReject;
  if ($('#acceptBtn2')) $('#acceptBtn2').onclick = doAccept;
  if ($('#rejectBtn2')) $('#rejectBtn2').onclick = doReject;
  const odoVal = () => Number(String($('#odo')?.value || '').replace(/[^0-9.]/g, ''));
  if ($('#reachedBtn')) $('#reachedBtn').onclick = async e => {
    e.currentTarget.disabled = true;
    try { await api('/api/driver/reached', { body: { bookingId: active.id } }, 'driver'); await refreshDriver(); }
    catch (err) { e.currentTarget.disabled = false; const m = $('#odoMsg'); if (m) m.textContent = err.message; alert(err.message); }
  };
  if ($('#saveOdoBtn')) $('#saveOdoBtn').onclick = async e => {
    const odo = odoVal();
    if (!(odo > 0)) { const m = $('#odoMsg'); if (m) m.textContent = L('தொடக்கத் தூரமானி km-ஐச் சரியாகப் போடுங்கள் (எ.கா. 45230)', 'Enter the starting odometer km correctly (e.g. 45230)'); $('#odo')?.focus(); return; }
    const photo = await fileToDataUrl($('#odoPhoto'));
    if (!photo) { const m = $('#odoMsg'); if (m) m.textContent = L('📸 தூரமானிப் படம் கட்டாயம் — படம் எடுத்துப் போடுங்கள்', '📸 Odometer photo is required — take a photo'); return; }
    e.currentTarget.disabled = true;
    const m0 = $('#odoMsg'); if (m0) m0.textContent = L('🤖 AI படத்தில் எண்ணைச் சரிபார்க்கிறது…', '🤖 AI is verifying the reading from the photo…');
    try { await api('/api/driver/start-odo', { body: { bookingId: active.id, odo, photo } }, 'driver'); driverFormCache = {}; await refreshDriver(); }
    catch (err) { e.currentTarget.disabled = false; const m = $('#odoMsg'); if (m) m.textContent = err.message; alert(err.message); }
  };
  if ($('#startBtn')) $('#startBtn').onclick = async e => {
    const odo = odoVal() || active.startOdo;
    if (!(odo > 0)) { const m = $('#odoMsg'); if (m) m.textContent = L('முதலில் தொடக்கத் தூரமானி km-ஐச் சேமியுங்கள்', 'Save the starting odometer km first'); $('#odo')?.focus(); return; }
    e.currentTarget.disabled = true;
    const pin = String($('#startPin')?.value || '').trim();
    if (!/^\d{4}$/.test(pin)) { const m = $('#odoMsg'); if (m) m.textContent = L('வாடிக்கையாளரிடம் 4 இலக்கத் தொடக்கக் குறியீட்டைக் கேட்டுப் போடுங்கள்', "Ask the customer for the 4-digit start code and enter it"); $('#startPin')?.focus(); return; }
    try { await api('/api/driver/start', { body: { bookingId: active.id, odo, pin } }, 'driver'); driverFormCache = {}; await refreshDriver(); }
    catch (err) { e.currentTarget.disabled = false; const m = $('#odoMsg'); if (m) m.textContent = err.message; alert(err.message); }
  };
  if ($('#endBtn')) $('#endBtn').onclick = async e => {
    const odo = odoVal();
    if (!(odo > 0) || (active.startOdo != null && odo <= active.startOdo)) { const m = $('#odoMsg'); if (m) m.textContent = L('முடிவு km தொடக்க km-ஐ விட அதிகமாக இருக்க வேண்டும்', 'Ending km must be more than starting km') + ' (' + (active.startOdo ?? '-') + ')'; $('#odo')?.focus(); return; }
    const photo = await fileToDataUrl($('#odoPhoto'));
    if (!photo) { const m = $('#odoMsg'); if (m) m.textContent = L('📸 தூரமானிப் படம் கட்டாயம் — படம் எடுத்துப் போடுங்கள்', '📸 Odometer photo is required — take a photo'); return; }
    e.currentTarget.disabled = true;
    const m0 = $('#odoMsg'); if (m0) m0.textContent = L('🤖 AI படத்தில் எண்ணைச் சரிபார்க்கிறது…', '🤖 AI is verifying the reading from the photo…');
    try { const r = await api('/api/driver/end', { body: { bookingId: active.id, odo, photo, waitingHrs: $('#waitH').value, toll: $('#toll').value, parking: $('#park').value } }, 'driver'); driverFormCache = {}; await refreshDriver();
      const done = r.booking; showModal(`<h3>✅ ${L('பயணம் முடிந்தது', 'Trip completed')}</h3><p class="bill-total">₹${done.bill.total}</p><p>${esc(done.pickup)} → ${esc(done.drop)} · ${done.bill.km} km</p>`); }
    catch (err) { e.currentTarget.disabled = false; const m = $('#odoMsg'); if (m) m.textContent = err.message; alert(err.message); }
  };
  if ($('#dSos')) $('#dSos').onclick = () => getLocation(async pos => { await api('/api/sos', { body: { bookingId: active.id, by: 'driver', lat: pos.lat, lng: pos.lng } }); alert(L('🆘 அவசரச் செய்தி அனுப்பப்பட்டது', '🆘 SOS sent')); });
  wireWallet(s);
  wireHistFilter('hist-date-input', v => { histFilterDate = v; }, drawDriver);
  if ($('#profileSaveBtn')) $('#profileSaveBtn').onclick = async e => {
    e.currentTarget.disabled = true;
    const msg = $('#profileMsg');
    try {
      const docs = {};
      for (const k of ['licence','rc','permit','insurance','pollution']) docs[k] = { img: await fileToDataUrl($('#pdoc_' + k)), expiry: $('#pexp_' + k).value };
      const r = await api('/api/driver/profile-update', { body: { name: $('#pName').value.trim(), phone: $('#pPhone').value.trim(), password: $('#pPass').value, photo: await fileToDataUrl($('#pphoto')), vehicleNo: $('#pVeh').value.trim(), carModel: $('#pModel').value.trim(), carType: $('#pType').value, docs } }, 'driver');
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
  document.querySelectorAll('.billBtn').forEach(btn => btn.onclick = () => downloadBill(s.done.find(x => String(x.id) === String(btn.dataset.id))));
  // Driver live map: own GPS + customer pickup + drop, fitted together
  if (s.me.lat != null) setMarker('me', { lat: s.me.lat, lng: s.me.lng }, '🧑‍✈️ ' + L('நீங்கள்', 'You'));
  const focus = active || offer;
  if (focus && focus.pickupLat != null) setMarker('pickup', { lat: focus.pickupLat, lng: focus.pickupLng }, '📍 ' + t('pickup') + ': ' + focus.pickup);
  if (focus && focus.dropLat != null) setMarker('drop', { lat: focus.dropLat, lng: focus.dropLng }, '🏁 ' + t('drop') + ': ' + focus.drop);
  if (focus) refreshMapSize(true);
  const etaEl = $('#drvEta');
  if (etaEl && active && s.me.lat != null && active.pickupLat != null) {
    const rad = x => x * Math.PI / 180;
    const h = Math.sin(rad(active.pickupLat - s.me.lat) / 2) ** 2 + Math.cos(rad(s.me.lat)) * Math.cos(rad(active.pickupLat)) * Math.sin(rad(active.pickupLng - s.me.lng) / 2) ** 2;
    const km = 2 * 6371 * Math.asin(Math.sqrt(h));
    etaEl.textContent = `📍 ${L('ஏறும் இடம்', 'Pickup')} ${km.toFixed(1)} km · ${L('வரும் நேரம் சுமார்', 'ETA ~')}${Math.max(1, Math.round(km / 30 * 60))} ${L('நிமிடம்', 'min')}`;
  } else if (etaEl) etaEl.textContent = L('இயக்கு பொத்தானை அழுத்தினால் உங்கள் இருப்பிடமும் ஏறும் இடமும் வரைபடத்தில் தெரியும்', 'Tap ONLINE to see your location and the pickup on the map');
  const scrollMap = () => { const m = $('#map'); if (m) { m.scrollIntoView({ behavior: 'smooth', block: 'center' }); refreshMapSize(true); } };
  if ($('#drvMapBtn')) $('#drvMapBtn').onclick = scrollMap;
  if ($('#offerMapBtn')) $('#offerMapBtn').onclick = scrollMap;
}

function walletHistoryHtml(history) {
  return (history || []).map(h => {
    const sign = h.amount >= 0 ? '+' : '−';
    const amt = Math.abs(h.amount);
    let detail = '';
    if (h.type === 'commission') {
      detail = `<br><span class="muted">${esc(h.pickup || '')} → ${esc(h.drop || '')}${h.km != null ? ' · ' + h.km + ' km' : ''}</span>` +
        `<br>${L('பயணக் கட்டணம்', 'Trip fare')} ₹${h.fare ?? '—'} · ${L('தரகு கணக்கு', 'commission on')} ₹${h.commissionBase ?? '—'} × ${h.commissionPct ?? '—'}% = <b>₹${h.commission ?? amt} ${L('குறைக்கப்பட்டது', 'deducted')}</b>` +
        (h.discount > 0 ? `<br><span class="offer-line">🎉 ${L('இன்றைய சலுகை', 'Daily offer')} ${h.offerPct}% −₹${h.discount}</span>` : '');
    } else if (h.type === 'commission_refund') {
      detail = `<br><span class="muted">${esc(h.pickup || '')} → ${esc(h.drop || '')}${h.km != null ? ' · ' + h.km + ' km' : ''}</span>` +
        `<br>${L('தரகு', 'Commission')} <b>₹${h.commission ?? amt} ${L('பணப்பைக்குத் திரும்ப வந்தது', 'refunded to wallet')}</b>`;
    } else if (h.type === 'recharge') {
      detail = h.txnId ? `<br><span class="muted">${L('பரிவர்த்தனை எண்', 'txn')} ${esc(h.txnId)}</span>` : '';
    }
    return `<div class="txn"><span class="txn-amt ${h.amount >= 0 ? 'plus' : 'minus'}">${sign}₹${amt}</span> · ${esc(walletNote(h.note) || h.type)}${detail}<br>${histDate('தேதி', 'Date', h.at)}<br><span class="muted">${L('இருப்பு', 'balance after')} ₹${h.balanceAfter}</span></div>`;
  }).join('');
}
function walletHtml(s, only) {
  const w = s.wallet || { balance: s.me.walletBalance || 0, history: [], recharges: [] };
  const histF = (w.history || []).filter(h => onHistDay(histFilterDate, h.at));
  const rechF = (w.recharges || []).filter(r => onHistDay(histFilterDate, r.createdAt));
  const commDay = Math.max(0, histF.filter(h => h.type === 'commission').reduce((a, h) => a + Math.abs(h.amount || 0), 0) - histF.filter(h => h.type === 'commission_refund').reduce((a, h) => a + Math.abs(h.amount || 0), 0));
  const credDay = histF.filter(h => h.amount > 0).reduce((a, h) => a + h.amount, 0);
  const sec = (tab, inner) => only && only !== tab ? '' : `<section class="card wallet-section" data-wallet-section="${tab}">${inner}</section>`;
  return sec('wallet', `<h3>👛 ${L('தரகுப் பணப்பை', 'Commission Wallet')}</h3><p class="wallet-balance">₹${w.balance}</p>
  ${w.balance <= 0 ? `<p><b>${L('இருப்பு 0 — கீழே உள்ள நிரப்புப் பகுதியில் பணப்பையை நிரப்புங்கள். அதன் பிறகே புதிய பயணம் வரும்.', 'Balance is zero — use Recharge below to top up. New orders come only after that.')}</b></p>` : `<p class="muted">${L('பயணம் முடிந்ததும் தரகு பணப்பையிலிருந்து தானாகக் குறையும்.', 'Commission is auto-deducted from wallet at trip end.')}</p>`}`)
  + sec('recharge', `<h3>🔋 ${L('பணப்பையை நிரப்பு', 'Recharge wallet')}</h3>
  <p class="muted">${L('கட்டணப் படம் சரியாக இருந்தால் உடனே இருப்பு ஏறும்; இல்லையெனில் நிர்வாகி ஒப்புதல் கொடுத்ததும் ஏறும்.', 'AI-verified screenshots credit instantly; otherwise Admin approval is needed.')}</p>
  <label>${L('நிரப்பும் தொகை (எவ்வளவு வேண்டுமானாலும்)', 'Recharge amount (any amount)')}</label>
  <div class="row">${[500, 1000, 2000].map(a => `<button class="ghost rechQuick" data-amt="${a}">₹${a}</button>`).join('')}</div>
  <input id="rechAmt" type="number" min="1" placeholder="500">
  ${s.razorpayEnabled ? `<button class="big" id="rzpBtn">⚡ ${L('ஆன்லைனில் செலுத்தி உடனே நிரப்பு', 'Pay online & credit instantly (UPI / card)')}</button>
  <p class="muted">${L('செலுத்தியதும் பணப்பையில் தானாகச் சேரும் — படம் அனுப்பத் தேவையில்லை. அல்லது கீழே பழைய முறையும் உள்ளது.', 'Credits to wallet automatically after payment — no screenshot needed. Or use the UPI method below.')}</p>` : ''}
  <div class="row">${['Google Pay', 'PhonePe', 'Paytm'].map(a => `<button class="payBtn">${a}</button>`).join('')}</div>
  <img class="doc" id="rechQr" style="width:130px;margin:8px auto" alt="${L('கட்டணக் குறியீடு', 'UPI QR')}">
  <label>${L('கட்டணப் படம்', 'Payment screenshot')}</label>${photoField('rechProof')}
  <label>${L('பரிவர்த்தனை எண்', 'UPI transaction ID')}</label><input id="
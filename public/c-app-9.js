ach(b => b.onclick = () => setMenuSection(b.dataset.menuSection));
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
  if ($('#saveOdoBtn')) $('#saveOdoBtn').onclick = async e => {
    const odo = odoVal();
    if (!(odo > 0)) { const m = $('#odoMsg'); if (m) m.textContent = L('தொடக்கத் தூரமானி km-ஐச் சரியாகப் போடுங்கள் (எ.கா. 45230)', 'Enter the starting odometer km correctly (e.g. 45230)'); $('#odo')?.focus(); return; }
    const photo = await fileToDataUrl($('#odoPhoto'));
    if (!photo) { const m = $('#odoMsg'); if (m) m.textContent = L('📸 தூரமானிப் படம் கட்டாயம் — படம் எடுத்துப் போடுங்கள்', '📸 Odometer photo is required — take a photo'); return; }
    e.currentTarget.disabled = true;
    const m0 = $('#odoMsg'); if (m0) m0.textContent = L('🤖 AI படத்தில் எண்ணைச் சரிபார்க்கிறது…', '🤖 AI is verifying the reading from the photo…');
    try { await api('/api/driver/start-odo', { body: { bookingId: active.id, odo, photo } }, 'driver'); driverFormCache = {}; await refreshDriver(true); }
    catch (err) { e.currentTarget.disabled = false; const m = $('#odoMsg'); if (m) m.textContent = err.message; alert(err.message); }
  };
  if ($('#startBtn')) $('#startBtn').onclick = async e => {
    const odo = odoOn() ? (odoVal() || active.startOdo) : 0;
    if (odoOn() && !(odo > 0)) { const m = $('#odoMsg'); if (m) m.textContent = L('முதலில் தொடக்கத் தூரமானி km-ஐச் சேமியுங்கள்', 'Save the starting odometer km first'); $('#odo')?.focus(); return; }
    e.currentTarget.disabled = true;
    const pin = String($('#startPin')?.value || '').trim();
    if (!/^\d{4}$/.test(pin)) { const m = $('#odoMsg'); if (m) m.textContent = L('வாடிக்கையாளரிடம் 4 இலக்கத் தொடக்கக் குறியீட்டைக் கேட்டுப் போடுங்கள்', "Ask the customer for the 4-digit start code and enter it"); $('#startPin')?.focus(); return; }
    const odoStartOpt = Number($('#odoStartOpt')?.value || 0); try { await api('/api/driver/start', { body: odoOn() ? { bookingId: active.id, odo, pin } : { bookingId: active.id, pin, ...(odoStartOpt > 0 ? { odoStart: odoStartOpt } : {}) } }, 'driver'); driverFormCache = {}; await refreshDriver(true); }
    catch (err) { e.currentTarget.disabled = false; const m = $('#odoMsg'); if (m) m.textContent = err.message; alert(err.message); }
  };
  if ($('#endBtn')) $('#endBtn').onclick = async e => {
    const odo = odoOn() ? odoVal() : 0;
    if (odoOn() && (!(odo > 0) || (active.startOdo != null && odo <= active.startOdo))) { const m = $('#odoMsg'); if (m) m.textContent = L('முடிவு km தொடக்க km-ஐ விட அதிகமாக இருக்க வேண்டும்', 'Ending km must be more than starting km') + ' (' + (active.startOdo ?? '-') + ')'; $('#odo')?.focus(); return; }
    const photo = odoOn() ? await fileToDataUrl($('#odoPhoto')) : null;
    if (odoOn() && !photo) { const m = $('#odoMsg'); if (m) m.textContent = L('📸 தூரமானிப் படம் கட்டாயம் — படம் எடுத்துப் போடுங்கள்', '📸 Odometer photo is required — take a photo'); return; }
    e.currentTarget.disabled = true;
    const m0 = $('#odoMsg'); if (m0 && odoOn()) m0.textContent = L('🤖 AI படத்தில் எண்ணைச் சரிபார்க்கிறது…', '🤖 AI is verifying the reading from the photo…');
    const odoStartOpt = Number($('#odoStartOpt')?.value || 0), odoEndOpt = Number($('#odoEndOpt')?.value || 0); try { const r = await api('/api/driver/end', { body: odoOn() ? { bookingId: active.id, odo, photo, waitingHrs: $('#waitH').value, toll: $('#toll').value, parking: $('#park').value } : { bookingId: active.id, waitingHrs: $('#waitH').value, toll: $('#toll').value, parking: $('#park').value, ...(odoStartOpt > 0 ? { odoStart: odoStartOpt } : {}), ...(odoEndOpt > 0 ? { odoEnd: odoEndOpt } : {}) } }, 'driver'); driverFormCache = {}; await refreshDriver();
      const done = r.booking; showModal(`<h3>✅ ${L('பயணம் முடிந்தது', 'Trip completed')}</h3><p class="bill-total">₹${done.bill.total}</p><p>${esc(done.pickup)} → ${esc(done.drop)} · ${done.bill.km} km</p>`); }
    catch (err) { e.currentTarget.disabled = false; const m = $('#odoMsg'); if (m) m.textContent = err.message; alert(err.message); }
  };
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
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
    a.download = 'yt-cabs-statement-' + tripPeriod + '.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  if ($('#stmtPrintBtn')) $('#stmtPrintBtn').onclick = () => {
    const w = window.open('', '_blank');
    if (!w) return alert(L('அச்சு சாளரம் திறக்க முடியவில்லை — popup அனுமதி கொடுங்கள்', 'Could not open print window — allow popups'));
    w.document.write('<html><head><title>YT Cabs Statement</title><style>body{font-family:sans-serif}table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:6px;font-size:12px}th{background:#111;color:#f5c518}</style></head><body>'
      + '<h2>YT Cabs — ' + L('பயண அறிக்கை','Trip Statement') + ' (' + tripPeriod + ')</h2>'
      + '<p>' + esc(s.me.name) + ' · ' + esc(s.me.vehicleNo || '') + '</p>'
      + '<table><tr><th>Date IST</th><th>Booking</th><th>Pickup</th><th>Drop</th><th>Km</th><th>Total</th><th>Commission</th><th>Net</th></tr>'
      + doneF.map(b => '<tr><td>' + esc(fmtDate(b.completedAt || b.createdAt)) + '</td><td>' + esc(b.code || '') + '</td><td>' + esc(b.pickup) + '</td><td>' + esc(b.drop) + '</td><td>' + b.bill.km + '</td><td>₹' + b.bill.total + '</td><td>₹' + b.bill.commission + '</td><td>₹' + (b.bill.driverNet ?? (b.bill.total - b.bill.commission)) + '</td></tr>').join('')
      + '</table><p><b>Total ₹' + earnedTotal + ' · Commission ₹' + commissionTotal + ' · Net ₹' + netTotal + '</b></p></body></html>');
    w.document.close(); w.focus(); w.print();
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
  } else if (etaEl) etaEl.textContent = L('இயக்கு பொத்தானை அழுத்தினால் உங்கள் இருப்பிடமும் ஏறும் இடமும் வரைபடத்தில் தெரியும்', 'Tap ONLINE to see your location and the pickup on the map');
  updateNav(active, s.me); // final37 turn-by-turn to pickup/drop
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
  <label>${L('பரிவர்த்தனை எண்', 'UPI transaction ID')}</label><input id="rechTxn">
  <button class="big" id="rechBtn">${L('நிரப்பலை அனுப்பு', 'Submit recharge')}</button>
  ${rechF.length ? `<h4>${L('நிரப்பல் நிலை', 'Recharge status')}</h4>` + rechF.map(r => `<p>₹${r.amount} · <span class="pill">${esc(stateLabel(r.status))}</span><br>${histDate('தேதி', 'Date', r.createdAt)}${r.aiVerdict ? ' <span class="muted">· ' + aiBadge(r.aiVerdict) + '</span>' : ''}</p>`).join('') : ''}`)
  + sec('history', `<h3>🧾 ${L('பணப்பை வரலாறு', 'Wallet Transaction History')}</h3>
  ${histFilterHtml(histFilterDate, 'hist-date-input')}
  ${histFilterDate ? `<p><b>${L('அன்றைய மொத்தம்', "That day's total")}:</b> ${L('தரகு குறைந்தது', 'commission deducted')} <b>₹${commDay}</b> · ${L('சேர்ந்தது', 'credited')} <b>₹${credDay}</b> · ${histF.length} ${L('பதிவுகள்', 'entries')}</p>` : ''}
  ${histF.length ? walletHistoryHtml(histF) : `<p class="muted">${histFilterDate ? L('அந்தத் தேதியில் பணப்பைப் பதிவு இல்லை.', 'No wallet entries on that date.') : L
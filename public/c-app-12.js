or tap Skip.')); $('#odoStartOpt')?.focus(); return; }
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
    try { const r = await api('/api/driver/end', { body }, 'driver'); driverFormCache = {}; await refreshDriver(true);
      const done = r.booking; showModal(`<h3>✅ ${L('பயணம் முடிந்தது', 'Trip completed')}</h3><p class="bill-total">${money(done.bill.total)}</p><p>${esc(done.pickup)} → ${esc(done.drop)} · ${num(done.bill.km)} km${done.startOdo != null && done.endOdo != null ? '<br>🚗 ' + L('தூரமானி', 'Odometer') + ' ' + num(done.startOdo) + ' → ' + num(done.endOdo) + ' = ' + Number(done.bill.odoKm || (done.endOdo - done.startOdo)).toFixed(1) + ' km' : ''}</p>`); }
    catch (err) { if (btn) btn.disabled = false; odoMsg(err.message); alert(err.message); }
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
    try {
      const docs = {};
      for (const k of ['licence','rc','permit','insurance','pollution']) docs[k] = { img: await fileToDataUrl($('#pdoc_' + k)), expiry: $('#pexp_' + k).value };
      const r = await api('/api/driver/profile-update', { body: { name: $('#pName').value.trim(), phone: $('#pPhone').value.trim(), password: $('#pPass').value, currentPassword: $('#pCurPass')?.value || '', photo: await fileToDataUrl($('#pphoto')), vehiclePhoto: await fileToDataUrl($('#pvehPhoto')), vehicleNo: $('#pVeh').value.trim(), carModel: $('#pModel').value.trim(), carType: $('#pType').value, docs } }, 'driver');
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
      const r = await api('/api/driver/payout-account', { body: { beneficiaryName: $('#payName').value.trim(), accountNumber: $('#payAcct').value.trim(), ifsc: $('#payIfsc').value.trim(), email: $('#payEmail').value.trim(), tncAccepted: $('#payTnc').checked, currentPassword: $('#payCurPass')?.value || '' } }, 'driver');
      $('#payAcct').value = ''; $('#payAcct2').value = '';
      alert(L('✅ வங்கிக் கணக்கு இணைக்கப்பட்டது', '✅ Bank account linked') + ' ****' + (r.payout?.bankLast4 || ''));
      await refreshDriver();
    } catch (err) { e.currentTarget.disabled = false; if (msg) msg.textContent = err.message; alert(err.message); }
  };
  document.querySelectorAll('.billBtn').forEach(btn => btn.onclick = e => { e.stopPropagation(); downloadBill(s.done.find(x => String(x.id) === String(btn.dataset.id)), 'driver'); });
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
    if (b.pickupLat != null) setMarker('pickup', { lat: b.pickupLat, lng: b.pickupLng }, '🟢 ' + L('ஏறும் இடம்','Pickup point') + ': ' + b.pickup);
    if (b.dropLat != null) setMarker('drop', { lat: b.dropLat, lng: b.dropLng }, '🔴 ' + L('இறங்கும் இடம்','Drop / end point') + ': ' + b.drop);
    refreshMapSize(true);
    const m = $('#map'); if (m) m.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const stmtRows = () => doneF.map(b => [fmtDate(b.completedAt || b.createdAt), b.code || ('YT' + b.id), b.pickup, b.drop, b.bill.km, b.bill.gpsKm || '', b.bill.distanceFare, b.bill.waitingCharge, b.bill.emptyKm ?? '', b.bill.emptyCharge || 0, b.bill.toll, b.bill.parking, b.bill.total, b.bill.commission, b.onlinePayment?.gatewayFee != null ? Number(b.onlinePayment.gatewayFee).toFixed(2) : '', driverNetOf(b).toFixed(2), b.rating || '']);
  if ($('#stmtCsvBtn')) $('#stmtCsvBtn').onclick = () => {
    const head = ['Date IST','Booking','Pickup','Drop','Km','GPS Km','Fare','Waiting','Empty Km','Empty Travel','Toll','Parking','Total','Commission','Gateway Fee','Driver Net','Rating'];
    // final57 CSV formula injection: text cells starting = + - @ | (after
    // spaces/tabs) get a leading apostrophe so Sheets/Excel never run
    // them as formulas; numeric cells stay numeric.
    const csvCell = v => { let t = String(v ?? ''); if (typeof v === 'string' && /^[ \t\r\n\u00a0]*[=+\-@|]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; }; // final59 leading-newline formula too
    const csv = [head, ...stmtRows()].map(r => r.map(csvCell).join(',')).join('\n');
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
      + '<h2>YT Cabs — ' + L('பயண அறிக்கை','Trip Statement') + ' (' + esc(tripPeriod) + ')</h2>'
      + '<p>' + esc(s.me.name) + ' · ' + esc(s.me.vehicleNo || '') + '</p>'
      + '<table><tr><th>Date IST</th><th>Booking</th><th>Pickup</th><th>Drop</th><th>Km</th><th>Total</th><th>Commission</th><th>Net</th></tr>'
      + doneF.map(b => '<tr><td>' + esc(fmtDate(b.completedAt || b.createdAt)) + '</td><td>' + esc(b.code || '') + '</td><td>' + esc(b.pickup) + '</td><td>' + esc(b.drop) + '</td><td>' + num(b.bill.km) + '</td><td>' + money(b.bill.total) + '</td><td>' + money(b.bill.commission) + '</td><td>' + money(driverNetOf(b)) + '</td></tr>').join('')
      + '</table><p><b>Total ' + money(earnedTotal) + ' · Commission ' + money(commissionTotal) + ' · Net ' + money(netTotal) + '</b></p></body></html>');
    const pn = ytNative();
    if (pn && pn.printHtml) { try { pn.printHtml(stmtHtml); return; } catch {} }
    const w = window.open('', '_blank');
    if (!w) return alert(L('அச்சு சாளரம் திறக்க முடியவில்லை — popup அனுமதி கொடுங்கள்', 'Could not open print window — allow popups'));
    w.document.write(stmtHtml); w.document.close(); w.focus(); w.print();
  };
  // Driver live map: own GPS + customer pickup + drop, fitted together
  if (s.me.lat != null) setMarker('me', { lat: s.me.lat, lng: s.me.lng }, '🧑‍✈️ ' + L('நீங்கள்', 'You') + ' · ' + carTypeLabel(s.me.carType || 'Sedan'), { car: s.me.carType || 'Sedan' });
  const focus = active || offer;
  if (focus && focus.pickupLat != null) setMarker('pickup', { lat: focus.pickupLat, lng: focus.pickupLng }, '🟢 ' + L('ஏறும் இடம்', 'Pickup point') + ': ' + focus.pickup);
  if (focus && focus.dropLat != null) setMarker('drop', { lat: focus.dropLat, lng: focus.dropLng }, '🔴 ' + L('இறங்கும் இடம்', 'Drop / end point') + ': ' + focus.drop);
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
      detail = `<br><span class="muted">${esc(h.pickup || '')} → ${esc(h.drop || '')}${h.km != null ? ' · ' + num(h.km) + ' km' : ''}</span>` +
        `<br>${L('பயணக் கட்டணம்', 'Trip fare')} ${h.fare != null ? money(h.fare) : '—'} · ${L('தரகு கணக்கு', 'commission on')} ${h.commissionBase != null ? money(h.commissionBase) : '—'} × ${h.commissionPct != null ? num(h.commissionPct) : '—'}% = <b>${money(h.commission ?? amt)} ${L('குறைக்கப்பட்டது', 'deducted')}</b>`;
    } else if (h.type === 'commission_refund') {
      detail = `<br><span class="muted">${esc(h.pickup || '')} → ${esc(h.drop || '')}${h.km != null ? ' · ' + num(h.km) + ' km' : ''}</span>` +
        `<br>${h.commissionVia === 'online-split' ? L('பணப்பைத் தரகு (ஆன்லைன் பிரிவில் எடுக்கப்பட்டது)', 'Wallet commission (taken in online split)') : L('தரகு', 'Commission')} <b>${money(h.commission ?? amt)} ${L('பணப்பைக்குத் திரும்ப வந்தது', 'refunded to wallet')}</b>`;
    } else if (h.type === 'recharge') {
      detail = h.txnId ? `<br><span class="muted">${L('பரிவர்த்தனை எண்', 'txn')} ${esc(h.txnId)}</span>` : '';
    }
    return `<div class="txn"><span class="txn-amt ${h.amount >= 0 ? 'plus' : 'minus'}">${sign}${money(amt)}</span> · ${walletNote(h.note) || esc(h.type ?? '')}${detail}<br>${histDate('தேதி', 'Date', h.at)}<br><span class="muted">${L('இருப்பு', 'balance after')} ${money(h.balanceAfter)}</span></div>`;
  }).join('');
}
let rechargeInFlight = false; // one Razorpay recharge at a time, survives re-render
let rechargeConfirming = false; // verify failed after payment: confirming, no second payment
let rechargeConfirmingInfo = null; // {amt, key, rechargeId, at} persisted until server resolves
try { const rc = JSON.parse(store.get('yt_rech_confirming') || 'null');
  if (rc && rc.key && !(rc.at && Date.now() - Number(rc.at) > 72 * 3600 * 1000)) { rechargeConfirming = true; rechargeConfirmingInfo = rc; }
  else if (rc) { store.del('yt_rech_confirming'); try { sessionStorage.removeItem('yt_rech_idem'); } catch {} } } catch {} // stale confirming dropped on load
function rechargeConfirmingSet(info) { rechargeConfirming = !!info; rechargeConfirmingInfo = info || null;
  try { if (info) store.set('yt_rech_confirming', JSON.stringify(info)); else store.del('yt_rech_confirming'); } catch {} }
// Unblock ONLY on server confirmation (recharge record paid/credited,
// or terminal failed/cancelled/refunded/expired/stale in driver state),
// or when the confirming mark itself is stale (>72h, checked on
// reconcile — never a short timer that could allow a second payment).
const RECH_TERMINAL = ['failed', 'rejected', 'cancelled', 'canceled', 'refunded', 'expired', 'stale', 'void', 'voided', 'abandoned', 'timeout'];
function rechargeConfirmingReconcile(state) {
  if (!rechargeConfirming || !state) return;
  const recs = ((state.wallet && state.wallet.recharges) || []).filter(r => !r.type || r.type === 'recharge');
  const hist = (state.wallet && state.wallet.history) || [];
  const info = rechargeConfirmingInfo || {};
  const rec = recs.find(r => (info.rechargeId != null && String(r.id) === String(info.rechargeId))
    || (info.key && (r.idempotencyKey === info.key || r.idemKey === info.key)));
  const st = String(rec?.status || '').toLowerCase();
  const done = credited => {
    rechargeConfirmingSet(null); try { sessionStorage.removeItem('yt_rech_idem'); } catch {}
    const b = $('#rzpBtn'); if (b) b.disabled = false;
    if (credited) { const m = $('#rechMsg'); if (m) m.textContent = L('✅ பணப்பையில் சேர்ந்தது.', '✅ Credited to wallet.'); }
  };
  if (['paid', 'approved', 'credited', 'success', 'completed'].includes(st) || rec?.credited === true || rec?.paid === true) done(true);
  else if (RECH_TERMINAL.includes(st)) done(false);
  else if (info.rechargeId != null && hist.some(h => h.type === 'recharge' && String(h.rechargeId ?? '') === String(info.rechargeId))) done(true);
  else if (info.at && Date.now() - Number(info.at) > PAY_CONFIRMING_STALE_MS) done(false); // stale mark
}
function rechargeIdemKey(amt) { // final59 stable key per amount attempt (session)
  try {
    const cur = JSON.parse(sessionStorage.getItem('yt_rech_idem') || 'null');
    if (cur && cur.amt === amt && cur.key) return cur.key;
    const key = 'yt-rech-' + amt + '-' + (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2, 12));
    sessionStorage.setItem('yt_rech_idem', JSON.stringify({ amt, key, at: Date.now() }));
    return key;
  } catch { return 'yt-rech-' + amt + '-' + Date.now(); }
}
function walletHtml(s, only) {
  const w = s.wallet || { balance: s.me.walletBalance || 0, history: [], recharges: [] };
  const histF = (w.history || []).filter(h => onHistDay(histFilterDate, h.at));
  const rechF = (w.recharges || []).filter(r => (!r.type || r.type === 'recharge') && onHistDay(histFilterDate, r.createdAt)); // recharge entries only, never commission/adjust rows
  const commDay = Math.max(0, histF.filter(h => h.type === 'commission').reduce((a, h) => a + Math.abs(num(h.amount)), 0) - histF.filter(h => h.type === 'commission_refund' && h.commissionVia !== 'online-split').reduce((a, h) => a + Math.abs(num(h.amount)), 0)); // final59 match Admin: online-split commission still earned
  const credDay = histF.filter(h => num(h.amount) > 0).reduce((a, h) => a + num(h.amount), 0);
  const sec = (tab, inner) => only && only !== tab ? '' : `<section class="card wallet-section" data-wallet-section="${tab}">${inner}</section>`;
  const low = w.balance != null && w.balance <= 0; const balKnown = w.balance != null;
  const draft = window.__rechAmtDraft || '';
  const chips = [200, 500, 1000, 2000].map(a => `<button type="button" class="rechQuick${String(draft) === String(a) ? ' on' : ''}" data-amt="${a}" aria-pressed="${String(draft) === String(a)}">${money(a)}</button>`).join('');
  return sec('wallet', `<div class="wallet-hero${low ? ' low' : ''}">
    <div class="wallet-hero-top"><h3>${L('தரகுப் பணப்பை', 'Commission Wallet')}</h3><span class="wallet-status">${!balKnown ? L('புதுப்பிக்கிறது…', 'Updating…') : low ? L('இருப்பு இல்லை', 'No balance') : L('பயணம் வரும்', 'Orders on')}</span></div>
    <p class="wallet-balance">${balKnown ? money(w.balance) : '₹—'}</p>
    <p class="wallet-hero-note">${low ? L('பணப்பையை நிரப்பினால்தான் புதிய பயணம் வரும். கீழே தொகையைத் தேர்ந்து நிரப்புங்கள்.', 'Recharge below to start getting new orders.') : L('பயணம் முடிந்ததும் தரகு பணப்பையிலிருந்து குறையும்; வாடிக்கையாளர் ஆன்லைனில் செலுத்தினால் அந்தத் தரகு பணப்பைக்கே திரும்ப வரும்.', 'Commission is deduc
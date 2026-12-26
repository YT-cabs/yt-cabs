ill.parking, b.bill.discount, b.bill.total, b.bill.commission, b.bill.driverNet ?? (b.bill.total - b.bill.commission), b.rating || '']);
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
  ${histF.length ? walletHistoryHtml(histF) : `<p class="muted">${histFilterDate ? L('அந்தத் தேதியில் பணப்பைப் பதிவு இல்லை.', 'No wallet entries on that date.') : L('இன்னும் பணப்பை வரலாறு இல்லை.', 'No wallet transactions yet.')}</p>`}`);
}
function wireWallet(s) {
  const amt = () => Math.round(Number($('#rechAmt')?.value) || 0);
  const updQr = () => { const q = $('#rechQr'); if (q) q.src = 'https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=' + encodeURIComponent('upi://pay?pa=' + s.upiId + '&pn=YT%20Cabs' + (amt() > 0 ? '&am=' + amt() : '') + '&cu=INR'); };
  updQr();
  document.querySelectorAll('.rechQuick').forEach(b => b.onclick = () => { $('#rechAmt').value = b.dataset.amt; updQr(); });
  if ($('#rechAmt')) $('#rechAmt').oninput = updQr;
  document.querySelectorAll('.payBtn').forEach(btn => btn.onclick = () => {
    if (!(amt() > 0)) return alert(L('முதலில் தொகையைப் போடுங்கள்', 'Enter amount first'));
    location.href = `upi://pay?pa=${encodeURIComponent(s.upiId)}&pn=YT%20Cabs&am=${amt()}&cu=INR`;
  });
  if ($('#rzpBtn')) $('#rzpBtn').onclick = async () => {
    if (!(amt() > 0)) return alert(L('முதலில் தொகையைப் போடுங்கள்', 'Enter amount first'));
    try {
      const o = await api('/api/driver/razorpay-order', { body: { amount: amt() } }, 'driver');
      if (!window.Razorpay) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://checkout.razorpay.com/v1/checkout.js'; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
      const rz = new window.Razorpay({
        key: o.keyId, amount: o.amount, currency: o.currency, name: 'YT Cabs', description: o.description, order_id: o.orderId,
        prefill: { contact: s.me?.phone || '' }, theme: { color: '#111111' },
        handler: async resp => {
          try {
            const v = await api('/api/driver/razorpay-verify', { body: resp }, 'driver');
            alert(L('✅ ₹' + amt() + ' பணப்பையில் சேர்ந்தது! இருப்பு ₹' + v.balance, '✅ ₹' + amt() + ' credited! Balance ₹' + v.balance));
          } catch (e) { alert(L('கட்டணம் முடிந்தது; இருப்பு சிறிது நேரத்தில் தானாக ஏறும்.', 'Payment done; balance will update automatically shortly.')); }
          refreshDriver();
        },
        modal: { ondismiss: () => refreshDriver() },
      });
      rz.on('payment.failed', () => alert(L('கட்டணம் தோல்வி — மீண்டும் முயலுங்கள் அல்லது கீழே உள்ள முறையைப் பயன்படுத்துங்கள்.', 'Payment failed — retry or use the UPI method below.')));
      rz.open();
    } catch (e) { alert(e.message); }
  };
  if ($('#rechBtn')) $('#rechBtn').onclick = async () => {
    try {
      const r = await api('/api/driver/wallet-recharge', { body: { amount: amt(), proofImg: await fileToDataUrl($('#rechProof')), txnId: $('#rechTxn').value.trim() } }, 'driver');
      alert(r.recharge.status === 'approved'
        ? L('✅ சரிபார்க்கப்பட்டது — பணப்பையில் ₹' + r.recharge.amount + ' சேர்ந்தது!', '✅ AI verified — ₹' + r.recharge.amount + ' credited to wallet!')
        : L('✅ நிரப்பல் அனுப்பப்பட்டது. உறுதி செய்ய முடியவில்லை — நிர்வாகி ஒப்புதல் கொடுத்ததும் இருப்பு ஏறும்.', '✅ Recharge submitted. AI could not confirm — balance updates after Admin approval.'));
      $('#rechAmt').value = ''; $('#rechTxn').value = ''; $('#rechProof').value = ''; const rc = $('#rechProofCam'); if (rc) rc.value = '';
      refreshDriver();
    } catch (e) { alert(e.message); }
  };
}
let gpsLastSentAt = 0, gpsLastSentPos = null, gpsHeartbeat = null, gpsErrorShown = false;
async function sendDriverGps(pos, force) {
  const now = Date.now();
  const moved = !gpsLastSentPos || havKm(gpsLastSentPos, pos) * 1000 >= 15;
  if (!force && !moved && now - gpsLastSentAt < 4000) return;
  gpsLastSentAt = now; gpsLastSentPos = pos; myPos = pos;
  try { await api('/api/driver/location', { body: { lat: pos.lat, lng: pos.lng, accuracy: pos.accuracy || 0 } }, 'driver');
    const m = $('#gpsMsg'); if (m) m.textContent = '📍 ' + L('GPS update ஆயிடுச்சு — வரைபடத்தில் தெரிவீர்கள்.', 'GPS updated — you are visible on the map.');
  } catch {}
  try { setMarker('me', pos, '🧑‍✈️ ' + L('நீங்கள்', 'You') + (driverState?.me?.carType ? ' · ' + carTypeLabel(driverState.me.carType) : ''), { car: driverState?.me?.carType || 'Sedan', heading: pos.heading }); } catch {}
}
function gpsError(e) {
  const m = $('#gpsMsg');
  const txt = e && e.code === 1
    ? L('📍 இருப்பிட அனுமதி இல்லை. கைபேசி Settings-ல் Location இயக்கி, இந்தப் பக்கத்திற்கு அனுமதி கொடுங்கள். அனுமதி இல்லாமல் பயணம் வராது.', '📍 Location permission is off. Turn on Location in phone Settings and allow it for this page. Without it, trips cannot reach you.')
    : L('📍 GPS கிடைக்கவில்லை. வெளியில் சென்று மீண்டும் முயலுங்கள்.', '📍 GPS not available yet. Step outside and try again.');
  if (m) m.textContent = txt;
  if (!gpsErrorShown) { gpsErrorShown = true; alert(txt); }
}
function startWatch() {
  if (!navigator.geolocation) return alert(L('இந்தக் கைபேசியில் இருப்பிட வசதி இல்லை', 'GPS not supported on this phone'));
  stopWatch();
  // immediate high-accuracy fix first: online + visible on map at once,
  // before any booking (watchPosition first fix can be slow)
  navigator.geolocation.getCurrentPosition(
    p => sendDriverGps({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, heading: p.coords.heading }, true),
    gpsError, { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 });
  watchId = navigator.geolocation.watchPosition(
    p => sendDriverGps({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, heading: p.coords.heading }, false),
    gpsError, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  // heartbeat: stationary drivers still stay fresh for dispatch (120s window)
  gpsHeartbeat = setInterval(() => { if (gpsLastSentPos) sendDriverGps(gpsLastSentPos, true); }, 10000);
  setTimeout(refreshDriver, 1500);
}
function stopWatch() {
  if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null;
  if (gpsHeartbeat) clearInterval(gpsHeartbeat); gpsHeartbeat = null;
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && token('driver') && (driverState?.me?.online || driverState?.active)) startWatch();
});

// ---------- admin ----------
let adminMsg = '';
// Admin form preservation: the 5s auto-refresh used to replace #adminBox
// innerHTML and wipe half-typed Add-driver / wallet-adjust / settings
// inputs (form "closed" while typing). Cache every field value, skip the
// redraw while a field is focused/dirty or a modal is open, and restore
// values+focus after any redraw that does happen.
let adminFormCache = {}, adminDirty = new Set(), adminClearKeys = new Set(), adminNotice = '';
let adminEditDriverId = ''; let adminBookingDetailId = ''; // '' = drivers list only; else that driver alone, edit form separate with Back
let adminEditCustomerId = ''; // Admin-only customer edit (customer side has NO edit option)
const cleanSaved = v => (!v || v === 'undefined' || v === 'null') ? '' : v;
const adminFieldKey = el => el.id ? '#' + el.id : (el.className.split(' ')[0] + ':' + (el.dataset.id || ''));
function findAdminField(key) {
  const box = $('#adminBox'); if (!box) return null;
  return [...box.querySelectorAll('input,select,textarea')].find(el => adminFieldKey(el) === key) || null;
}
function captureAdminForm() {
  const box = $('#adminBox'); if (!box) return;
  box.querySelectorAll('input,select,textarea').forEach(el => {
    const k = adminFieldKey(el);
    if (!adminClearKeys.has(k)) adminFormCache[k] = el.value;
  });
}
function restoreAdminForm(focusKey, selStart, selEnd) {
  const box = $('#adminBox'); if (!box) return;
  box.querySelectorAll('input,select,textarea').forEach(el => {
    const k = adminFieldKey(el);
    if (adminClearKeys.has(k)) { el.value = ''; delete adminFormCache[k]; adminDirty.delete(k); }
    else if (k in adminFormCache) el.value = adminFormCache[k];
  });
  adminClearKeys.clear();
  if (focusKey) { const el = findAdminField(focusKey); if (el) { el.focus(); try { el.setSelectionRange(selStart, selEnd); } catch {} } }
}
function adminFormBusy() {
  if (document.querySelector('.modal')) return true; // never redraw under an open modal
  const a = document.activeElement;
  if (a && a.closest && a.closest('#adminBox') && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return true;
  if ([...document.querySelectorAll('#adminBox input[type=file]')].some(el => el.files && el.files.length)) return true; // photo/doc picked, not saved yet
  return [...adminDirty].some(k => findAdminField(k)); // half-typed form on this tab
}
function clearAdminFields(keys) { keys.forEach(k => { adminClearKeys.add(k); adminDirty.delete(k); delete adminFormCache[k]; const el = findAdminField(k); if (el) el.value = ''; }); }
// Edit-form fields share ids across drivers: drop cached values when opening/
// leaving an edit so one driver's typed values never prefill another's form.
function clearAdminEditCache() { [...Object.keys(adminFormCache), ...adminDirty].forEach(k => { if (/^#(adp|acp|adDoc|adExp)/.test(k)) { delete adminFormCache[k]; adminDirty.delete(k); } }); }
document.addEventListener('input', e => {
  if (e.target.closest && e.target.closest('#adminBox')) { const k = adminFieldKey(e.target); adminDirty.add(k); adminFormCache[k] = e.target.value; }
});
document.addEventListener('change', e => {
  if (e.target.closest && e.target.closest('#adminBox')) { const k = adminFieldKey(e.target); adminDirty.add(k); adminFormCache[k] = e.target.value; }
});
// Every Admin action: Tamil error in a modal (form stays open behind it,
// nothing is wiped), Tamil success notice, refresh only on success.
async function adminAction(btn, fn, successMsg, clearKeys) {
  if (btn) btn.disabled = true;
  try {
    const r = await fn();
    if (clearKeys) clearAdminFields(clearKeys);
    adminNotice = successMsg || '';
    await refreshAdmin();
    return r;
  } catch (e) {
    if (e.status === 401) { // 403 (wallet/blocked) must not log Admin out
      clearToken('admin'); adminState = null;
      adminMsg = L('நேரம் முடிந்தது — மீண்டும் நிர்வாகிக் கடவுச்சொல் கொடுத்து உள்நுழையுங்கள்.', 'Session expired — please log in again.');
      if (view === 'admin') renderAdmin();
      return null;
    }
    showModal(`<h3>⚠️ ${L('முடியவில்லை', 'Could not do it')}</h3><p>${esc(e.message || e)}</p><p class="muted">${L('படிவம் அப்படியே உள்ளது — சரி செய்து மீண்டும் முயலுங்கள்.', 'The form is kept as-is — fix it and try again.')}</p>`);
    return null;
  } finally { if (btn && btn.isConnected) btn.disabled = false; }
}
function adminDriverPopup(d) {
  return `<b>🚕 ${esc(d.name)}</b><br>${esc(d.vehicleNo || '')}${d.carModel ? ' · ' + esc(d.carModel) : ''} (${esc(carTypeLabel(d.carType))})<br><span class="pill ${d.online ? 'on' : 'off'}">${d.online ? L('இயங்குகிறது', 'ONLINE') : L('நிறுத்தப்பட்டுள்ளது', 'OFFLINE')}</span>${d.locAt ? '<br>📍 ' + fmtTime(d.locAt) : ''}${onlineDurLine(d) ? '<br>' + onlineDurLine(d) : ''}<br><a href="tel:${esc(d.phone)}">📞 ${esc(d.phone)}</a>`;
}
function focusAdminDriver(id) { // click online driver in Admin list -> map goes straight to them
  const d = (adminState?.drivers || []).find(x => String(x.id) === String
ed to wallet')}</b>`;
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
  if (!s.upiId) api('/api/driver/wallet-info', { timeoutMs: 6000 }, 'driver').then(r => { if (r && r.upiId) { s.upiId = r.upiId; const q = $('#rechQr'); if (q) q.src = 'https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=' + encodeURIComponent('upi://pay?pa=' + s.upiId + '&pn=YT%20Cabs&cu=INR'); } }).catch(() => {});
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
        key: o.keyId, amount: o.amountPaise || o.amount, currency: o.currency || 'INR', name: 'YT Cabs', description: o.description, order_id: o.orderId,
        prefill: { contact: s.me?.phone || '' }, theme: { color: '#111111' },
        handler: async resp => {
          try {
            const v = await api('/api/driver/razorpay-verify', { body: { ...resp, rechargeId: o.rechargeId } }, 'driver');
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
let gpsRetryTimer = null, gpsRetryCount = 0; // final35 permission-race retry
let driverOnlineIntent = false, driverOnlineSince = 0; // final23: GPS sends only while driver intends online
async function sendDriverGps(pos, force) {
  if (!driverOnlineIntent) return; // final23: offline tap stops every GPS send at once
  const now = Date.now();
  const moved = !gpsLastSentPos || havKm(gpsLastSentPos, pos) * 1000 >= 15;
  if (!force && !moved && now - gpsLastSentAt < 4000) return;
  gpsLastSentAt = now; gpsLastSentPos = pos; myPos = pos;
  gpsErrorShown = false; gpsRetryCount = 0;
  if (gpsRetryTimer) { clearTimeout(gpsRetryTimer); gpsRetryTimer = null; }
  try { await api('/api/driver/location', { body: { lat: pos.lat, lng: pos.lng, accuracy: pos.accuracy || 0, online: true } }, 'driver');
    const m = $('#gpsMsg'); if (m) m.textContent = '📍 ' + L('GPS update ஆயிடுச்சு — வரைபடத்தில் தெரிவீர்கள்.', 'GPS updated — you are visible on the map.');
  } catch {}
  try { setMarker('me', pos, '🧑‍✈️ ' + L('நீங்கள்', 'You') + (driverState?.me?.carType ? ' · ' + carTypeLabel(driverState.me.carType) : ''), { car: driverState?.me?.carType || 'Sedan', heading: pos.heading }); } catch {}
  navOnGps(pos); // final37 follow + banner + off-route re-route
}
function gpsError(e) {
  const m = $('#gpsMsg');
  // final35: code 1 right after tapping ONLINE / granting permission in
  // the APK is usually the permission race, not permission really being
  // off. Retry quietly a few times (native also fires
  // 'yt-location-granted' on grant / return from Settings); only after
  // the retries still fail do we say permission is off.
  if (e && e.code === 1 && driverOnlineIntent && gpsRetryCount < 5) {
    if (m) m.textContent = '📍 ' + L('இருப்பிட அனுமதியைச் சரிபார்க்கிறது…', 'Checking location permission…');
    if (!gpsRetryTimer) {
      const delays = [1500, 3000, 5000, 8000, 12000];
      gpsRetryTimer = setTimeout(() => {
        gpsRetryTimer = null; gpsRetryCount++;
        if (driverOnlineIntent) startWatch();
      }, delays[gpsRetryCount]);
    }
    return;
  }
  const txt = e && e.code === 1
    ? L('📍 இருப்பிட அனுமதி இல்லை. கைபேசி Settings-ல் Location இயக்கி, இந்தப் பக்கத்திற்கு அனுமதி கொடுங்கள். அனுமதி இல்லாமல் பயணம் வராது.', '📍 Location permission is off. Turn on Location in phone Settings and allow it for this page. Without it, trips cannot reach you.')
    : L('📍 GPS கிடைக்கவில்லை. வெளியில் சென்று மீண்டும் முயலுங்கள்.', '📍 GPS not available yet. Step outside and try again.');
  if (m) m.textContent = txt;
  if (!gpsErrorShown) { gpsErrorShown = true; alert(txt); }
}
function startWatch() { if (!driverOnlineIntent) driverOnlineSince = Date.now(); driverOnlineIntent = true;
  if (!navigator.geolocation) return alert(L('இந்தக் கைபேசியில் இருப்பிட வசதி இல்லை', 'GPS not supported on this phone'));
  if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null; if (gpsHeartbeat) clearInterval(gpsHeartbeat); gpsHeartbeat = null;
  // immediate high-accuracy fix first: online + visible on map at once,
  // before any booking (watchPosition first fix can be slow)
  navigator.geolocation.getCurrentPosition(
    p => sendDriverGps({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, heading: p.coords.heading }, true),
    gpsError, { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 });
  watchId = navigator.geolocation.watchPosition(
    p => sendDriverGps({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, heading: p.coords.heading }, false),
    gpsError, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  // heartbeat: stationary drivers still stay fresh (30s window, 10s beat)
  gpsHeartbeat = setInterval(() => { if (gpsLastSentPos) sendDriverGps(gpsLastSentPos, true); }, 10000);
  setTimeout(refreshDriver, 1500);
}
function stopWatch() {
  driverOnlineIntent = false; // final23: first, so in-flight callbacks send nothing
  if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null;
  if (gpsHeartbeat) clearInterval(gpsHeartbeat); gpsHeartbeat = null;
  if (gpsRetryTimer) { clearTimeout(gpsRetryTimer); gpsRetryTimer = null; }
  gpsRetryCount = 0; gpsErrorShown = false;
}
// final35: native APK tells the page when Android location permission is
// granted / the driver returns from Settings with it ON -> retry at once
// instead of staying stuck on "permission is off".
window.addEventListener('yt-location-granted', () => {
  gpsErrorShown = false; gpsRetryCount = 0;
  if (gpsRetryTimer) { clearTimeout(gpsRetryTimer); gpsRetryTimer = null; }
  if (driverOnlineIntent && token('driver')) startWatch();
});
try {
  if (navigator.permissions && navigator.permissions.query) {
    navigator.permissions.query({ name: 'geolocation' }).then(st => {
      st.onchange = () => {
        if (st.state === 'granted') window.dispatchEvent(new Event('yt-location-granted'));
      };
    }).catch(() => {});
  }
} catch {}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && token('driver') && driverOnlineIntent && (driverState?.me?.online || driverState?.active)) { gpsErrorShown = false; gpsRetryCount = 0; startWatch(); }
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
  const d = (adminState?.drivers || []).find(x => String(x.id) === String(id));
  if (!d) return;
  if (!driverFreshOnMap(d)) { removeMarker('drv' + d.id); showModal(`<h3>📍 ${esc(d.name)}</h3><p>${L('இந்த ஓட்டுநரின் இருப்பிடம் இன்னும் வரவில்லை. ஓட்டுநர் இயங்கி இருப்பிடம் அனுமதித்தால் வரைபடத்தில் காட்டும்.', 'No location from this driver yet. It shows on the map once the driver is ONLINE with location allowed.')}</p>`); return; }
  adminFocusDriverId = id;
  drawAdmin(); // refresh list highlight / show-all button first (focus kept, map not refit)
  const mapEl = $('#map'); if (mapEl) { mapEl.style.display = 'block'; mapEl.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  if (!map || !Leaf()) initMap({ lat: +d.lat, lng: +d.lng });
  setMarker('drv' + d.id, { lat: d.lat, lng: d.lng }, adminDriverPopup(d), { car: d.carType || 'Sedan' });
  const go = () => { if (!map) return; try { map.invalidateSize(); if (map.flyTo) map.flyTo([+d.lat, +d.lng], 16, { duration: 0.8 }); else map.setView([+d.lat, +d.lng], 16); } catch {}
    setTimeout(() => { try { markers['drv' + d.id] && markers['drv' + d.id].openPopup(); } catch {} }, 900); };
  if (map) go(); else setTimeout(go, 600); // Leaflet still loading: centre once ready
  setTimeout(go, 350);
}
let adminMapSyncBusy = false;
async function syncAdminMapMarkers() { // final23: 1.5 s light poll, server excludes offline/stale
  if (view !== 'admin' || !token('admin') || adminMapSyncBusy) return;
  if (!['map', 'drivers'].includes(adminTab) || adminEditDriverId) {
    Object.keys(markerPos).filter(k => k.startsWith('drv')).forEach(removeMarker); return;
  }
  adminMapSyncBusy = true;
  try {
    const r = await api('/api/admin/map-drivers', { timeoutMs: 4000 }, 'admin');
    const live = new Set((r.drivers || []).map(d => 'drv' + d.id));
    Object.keys(markerPos).filter(k => k.startsWith('drv') && !live.has(k)).forEach(removeMarker); // offline: gone + popup closed
    if (adminFocusDriverId && !live.has('drv' + adminFocusDriverId)) adminFocusDriverId = ''; // focus cleared
    (r.drivers || []).forEach(d
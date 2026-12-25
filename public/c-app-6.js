L('இருப்பு', 'balance after')} ₹${h.balanceAfter}</span></div>`;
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
function startWatch() {
  if (!navigator.geolocation) return alert(L('இந்தக் கைபேசியில் இருப்பிட வசதி இல்லை', 'GPS not supported on this phone'));
  stopWatch();
  watchId = navigator.geolocation.watchPosition(async p => {
    myPos = { lat: p.coords.latitude, lng: p.coords.longitude };
    try { await api('/api/driver/location', { body: myPos }, 'driver'); } catch {}
    setMarker('me', myPos, '🧑‍✈️ ' + L('நீங்கள்', 'You')); refreshMapSize(true);
  }, e => alert(L('இருப்பிடம் தடுக்கப்பட்டுள்ளது. கைபேசி அமைப்பில் இருப்பிடத்தை இயக்கி அனுமதி கொடுங்கள்.', 'Location is blocked. Turn on Location in phone Settings and allow it.')), { enableHighAccuracy: true, maximumAge: 5000 });
  setTimeout(refreshDriver, 1500);
}
function stopWatch() { if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null; }

// ---------- admin ----------
let adminMsg = '';
// Admin form preservation: the 5s auto-refresh used to replace #adminBox
// innerHTML and wipe half-typed Add-driver / wallet-adjust / settings
// inputs (form "closed" while typing). Cache every field value, skip the
// redraw while a field is focused/dirty or a modal is open, and restore
// values+focus after any redraw that does happen.
let adminFormCache = {}, adminDirty = new Set(), adminClearKeys = new Set(), adminNotice = '';
let adminEditDriverId = ''; // '' = drivers list only; else that driver alone, edit form separate with Back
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
  if (d.lat == null || d.lng == null) { showModal(`<h3>📍 ${esc(d.name)}</h3><p>${L('இந்த ஓட்டுநரின் இருப்பிடம் இன்னும் வரவில்லை. ஓட்டுநர் இயங்கி இருப்பிடம் அனுமதித்தால் வரைபடத்தில் காட்டும்.', 'No location from this driver yet. It shows on the map once the driver is ONLINE with location allowed.')}</p>`); return; }
  adminFocusDriverId = id;
  drawAdmin(); // refresh list highlight / show-all button first (focus kept, map not refit)
  const mapEl = $('#map'); if (mapEl) { mapEl.style.display = 'block'; mapEl.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  if (!map || !Leaf()) initMap({ lat: +d.lat, lng: +d.lng });
  setMarker('drv' + d.id, { lat: d.lat, lng: d.lng }, adminDriverPopup(d));
  const go = () => { if (!map) return; try { map.invalidateSize(); if (map.flyTo) map.flyTo([+d.lat, +d.lng], 16, { duration: 0.8 }); else map.setView([+d.lat, +d.lng], 16); } catch {}
    setTimeout(() => { try { markers['drv' + d.id] && markers['drv' + d.id].openPopup(); } catch {} }, 900); };
  if (map) go(); else setTimeout(go, 600); // Leaflet still loading: centre once ready
  setTimeout(go, 350);
}
function renderAdmin() {
  if (!token('admin')) {
    app.innerHTML = `<div class="card sheet-static"><h3 class="card-title">🛠 ${L('நிர்வாகி', 'Admin')} ${t('login')}</h3>
    ${adminMsg ? `<p><b>${esc(adminMsg)}</b></p>` : ''}<label>${t('password')}</label><input id="apass" type="password" autocomplete="current-password">
    ${turnstileSlot('ts-admin')}
    <button class="big" id="alogin">${t('login')}</button></div>`;
    mountTurnstile();
    $('#alogin').onclick = async () => {
      try { const r = await api('/api/login-admin', { body: { password: $('#apass').value.trim(), turnstileToken: turnstileToken('ts-admin') } }); saveToken('admin', r.token); adminMsg = ''; adminState = null; renderAdmin(); }
      catch (e) { resetTurnstile('ts-admin'); showModal(`<h3>⚠️ ${L('உள்நுழைய முடியவில்லை', 'Login failed')}</h3><p>${esc(e.message)}</p><p class="muted">${L('நிர்வாகிக் கடவுச்சொல்லைச் சரியாகப் போட்டு மீண்டும் முயலுங்கள்.', 'Type the Admin password correctly and try again.')}</p>`); }
    };
    return;
  }
  captureAdminForm(); // keep half-typed form across tab switches too
  const tabLabels = { today: L('இன்று', 'Today'), customers: L('வாடிக்கையாளர்கள்', 'Customers'), drivers: L('ஓட்டுநர்கள்', 'Drivers'), bookings: L('முன்பதிவுகள்', 'Bookings'), commission: L('தரகு', 'Commission'), devices: L('📱 சாதனங்கள்', '📱 Devices'), security: L('🛡️ AI பாதுகாப்பு', '🛡️ AI Security'), settings: L('அமைப்புகள்', 'Settings'), map: L('வரைபடம்', 'Map') };
  app.innerHTML = `<div class="row admin-tabs">${Object.keys(tabLabels).map(k =>
    `<button class="${adminTab === k ? '' : 'ghost'}" data-tab="${k}">${tabLabels[k]}</button>`).join('')}</div><div id="map" style="display:${['map','drivers'].includes(adminTab) ? 'block' : 'none'};margin-bottom:12px"></div><div id="adminBox">${adminState ? '' : `<div class="card">${L('வருகிறது…', 'Loading…')}</div>`}</div>`;
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { adminTab = b.dataset.tab; if (!['map','drivers'].includes(adminTab)) adminFocusDriverId = ''; renderAdmin(); });
  if (adminState) { try { drawAdmin(); } catch {} } // show last known data instantly, never blank/Loading
  initMap(); refreshAdmin();
}
function adminErrorBox(e) {
  const box = $('#adminBox'); if (!box) return;
  box.innerHTML = `<div class="card"><h3>⚠️ ${L('நிர்வாகிப் பக்கம் வரவில்லை', 'Admin could not load')}</h3>
    <p>${esc(e.message || e)}</p>
    <p class="muted">${L('இணையப் பிரச்சினையாக இருக்கலாம். மீண்டும் முயலுங்கள்.', 'It may be a connection problem. Please try again.')}</p>
    <div class="row"><button class="big" id="adminRetry">${L('மீண்டும் முயல்', 'Try again')}</button>
    <button class="ghost" id="alogout">${t('logout')}</button></div></div>`;
  const rt = $('#adminRetry'); if (rt) rt.onclick = () => { box.innerHTML = `<div class="card">${L('வருகிறது…', 'Loading…')}</div>`; refreshAdmin(); };
  const lo = $('#alogout'); if (lo) lo.onclick = () => { clearToken('admin'); adminState = null; renderAdmin(); };
}
let adminRefreshBusy = false;
async function refreshAdmin() {
  if (view !== 'admin' || !token('admin') || adminRefreshBusy) return;
  adminRefreshBusy = true;
  try {
    adminState = await api('/api/admin/state', { timeoutMs: 9000 }, 'admin');
    if (!adminFormBusy()) drawAdmin(); // typing/modal open: keep form, redraw later
  } catch (e) {
    // Stale token (e.g. sessions lost on redeploy) used to leave Admin on
    // "Loading…" forever because this catch was empty. Go back to login.
    if (e.status === 401) { // 403 (wallet/blocked) must not log Admin out
      clearToken('admin'); adminState = null;
      adminMsg = L('நேரம் முடிந்தது — மீண்டும் நிர்வாகிக் கடவுச்சொல் கொடுத்து உள்நுழையுங்கள்.', 'Session expired — please log in again.');
      if (view === 'admin') renderAdmin();
      return;
    }
    if (!adminState) adminErrorBox(e); // error message + retry, not infinite Loading
  } finally { adminRefreshBusy = false; }
}
function drawAdmin() {
  const box = $('#adminBox'); if (!box) return;
  // Defensive defaults: render even if server returns empty/partial/old-shape data
  const s = { settings: {}, customers: [], drivers: [], bookings: [], today: { trips: 0, revenue: 0, commission: 0 }, commissionDue: [], recharges: [], sos: [], ...(adminState || {}) };
  s.customers = s.customers || []; s.drivers = s.drivers || []; s.bookings = s.bookings || [];
  s.commissionDue = s.commissionDue || []; s.recharges = s.recharges || []; s.sos = s.sos || [];
  s.today = s.today || { trips: 0, revenue: 0, commission: 0 }; s.settings = s.settings || {};
  captureAdminForm();
  const a = document.activeElement;
  const focusKey = a && a.closest && a.closest('#adminBox') ? adminFieldKey(a) : null;
  const selStart = a && a.selectionStart, selEnd = a && a.selectionEnd, scrollY = window.scrollY;
  try { drawAdminInner(s, box); } catch (e) { adminErrorBox(e); return; }
  if (adminNotice) {
    box.insertAdjacentHTML('afterbegin', `<div class="card"><p><b>${esc(adminNotice)}</b> <button class="ghost" id="adminNoticeOk">${L('சரி', 'OK')}</button></p></div>`);
    const ok = $('#adminNoticeOk'); if (ok) ok.onclick = () => { adminNotice = ''; ok.closest('.card').remove(); };
  }
  restoreAdminForm(focusKey, selStart, selEnd);
  window.scrollTo(0, scrollY);
}
function drawAdminInner(s, box) {
  if (s.sos.length && adminTab === 'today') box.dataset.sos = '1';
  if (adminTab === 'today') { const dayDone = s.bookings.filter(b => b.status === 'completed' && onHistDay(adminHistDate, b.completedAt || b.createdAt));
    const dayStats = adminHistDate ? { trips: dayDone.length, revenue: dayDone.reduce((a, b) => a + (b.bill?.total || 0), 0), commission: dayDone.reduce((a, b) => a + (b.bill?.commission || 0), 0) } : s.today;
    box.innerHTML = `<div class="card"><h3>${adminHistDate ? '📅 ' + adminHistDate : L('இன்று', 'Today')}</h3>
    ${histFilterHtml(adminHistDate, 'admin-hist-input')}
    <div class="stat-grid">
      <div class="stat"><b>${dayStats.trips ?? 0}</b><span>${L('பயணங்கள்', 'Trips')}</span></div>
      <div class="stat"><b>₹${dayStats.revenue ?? 0}</b><span>${L('வருவாய்', 'Revenue')}</span></div>
      <div class="sta
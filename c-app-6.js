() {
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
    ${adminMsg ? `<p><b>${esc(adminMsg)}</b></p>` : ''}<label>${t('password')}</label><input id="apass" type="password">
    <button class="big" id="alogin">${t('login')}</button></div>`;
    $('#alogin').onclick = async () => {
      try { const r = await api('/api/login-admin', { body: { password: $('#apass').value } }); saveToken('admin', r.token); adminMsg = ''; adminState = null; renderAdmin(); }
      catch (e) { showModal(`<h3>⚠️ ${L('உள்நுழைய முடியவில்லை', 'Login failed')}</h3><p>${esc(e.message)}</p><p class="muted">${L('நிர்வாகிக் கடவுச்சொல்லைச் சரியாகப் போட்டு மீண்டும் முயலுங்கள்.', 'Type the Admin password correctly and try again.')}</p>`); }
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
      <div class="stat"><b>₹${dayStats.commission ?? 0}</b><span>${L('தரகு', 'Commission')}</span></div></div>
    <p><span class="pill on">🟢 ${L('இயங்கும் ஓட்டுநர்கள்', 'Online drivers')}: ${s.drivers.filter(d => d.online).length} / ${s.drivers.length}</span></p>
    ${s.sos.map(x => `<p>🆘 ${esc(x.by === 'driver' ? L('ஓட்டுநர்', 'Driver') : L('வாடிக்கையாளர்', 'Customer'))} · ${esc(x.phone)} · ${esc(x.pickup)} · ${fmtTime(x.at)} ${x.lat ? `<a target="_blank" href="https://maps.google.com/?q=${x.lat},${x.lng}">${L('வரைபடம்', 'map')}</a>` : ''}</p>`).join('')}
    <button class="ghost" id="alogout">${t('logout')}</button></div>`; }
  if (adminTab === 'customers') {
    const editC = adminEditCustomerId ? s.customers.find(c => String(c.id) === String(adminEditCustomerId)) : null;
    if (adminEditCustomerId && !editC) adminEditCustomerId = '';
    if (editC) { const c = editC;
      box.innerHTML = `<button type="button" class="ghost" id="acpBack">← ${L('பின்','Back')}</button>
      <div class="card admin-edit-card"><h3>👤 ${L('வாடிக்கையாளர் சுயவிவரம்','Customer profile')} · ${L('திருத்து','Edit')}</h3>
      <div class="row" style="align-items:center"><span class="avatar avatar-initial" style="width:56px;height:56px">${esc((c.name||'C').trim().charAt(0).toUpperCase())}</span>
      <div class="grow"><b>${esc(c.name)}</b><br><span class="muted">${esc(c.phone)}</span></div>
      <a href="tel:${esc(c.phone)}"><button class="ghost">📞 ${esc(c.phone)}</button></a></div>
      <label>${t('name')}</label><input id="acpName" value="${esc(c.name)}">
      <label>${t('phone')}</label><input id="acpPhone" inputmode="tel" value="${esc(c.phone || '')}">
      <label>${L('புதிய கடவுச்சொல் (மாற்ற வேண்டுமெனில் மட்டும்)','New password (only to change)')}</label><input id="acpPass" type="password" autocomplete="new-password">
      <button class="big" id="acpSaveBtn">💾 ${L('சேமி','Save profile')}</button>
      <p class="muted">${L('காலியாக விட்ட கடவுச்சொல் பழையதே இருக்கும். எண் மாறினால் புதிய எண்ணில் தான் login செய்ய முடியும்.','Blank password keeps the old one. If the number changes, login works only with the new number.')}</p></div>`;
    } else {
      box.innerHTML = `<div class="card"><h3>👥 ${L('வாடிக்கையாளர்கள்', 'Customers')} (${s.customers.length})</h3>
      <p class="muted">${L('சுயவிவரத்தைத் திருத்த வாடிக்கையாளரைத் தட்டுங்கள்.','Tap a customer to edit their profile.')}</p>
      ${s.customers.map(c => `<div class="admin-driver-row"><button type="button" class="admin-driver-main" data-edit-customer="${c.id}">
        <span class="avatar avatar-initial">${esc((c.name || 'C').trim().charAt(0).toUpperCase())}</span>
        <span class="grow"><b>${esc(c.name)}</b><span class="muted">${esc(c.phone)}</span></span>
        <span class="admin-edit-ico">✏️<i>›</i></span></button>
        <a href="tel:${esc(c.phone)}"><button class="ghost">📞</button></a></div>`).join('') || '<p class="muted">—</p>'}</div>`;
    }
  }
  if (adminTab === 'drivers') {
    const editD = adminEditDriverId ? s.drivers.find(d => String(d.id) === String(adminEditDriverId)) : null;
    const mapEl = $('#map'); if (mapEl) mapEl.style.display = editD ? 'none' : 'block'; // edit view separate: no map above the form
    if (adminEditDriverId && !editD) adminEditDriverId = ''; // driver gone: back to list
    if (editD) { const d = editD;
      box.innerHTML = `<button type="button" class="ghost" id="adpBack">← ${L('பின்','Back')}</button>
      <div class="card admin-edit-card"><h3>👤 ${L('ஓட்டுநர் சுயவிவரம்','Driver profile')} · ${L('திருத்து','Edit')}</h3>
      <div class="row" style="align-items:center">${d.photo ? `<img class="avatar" style="width:56px;height:56px" src="${d.photo}">` : `<span class="avatar avatar-initial" style="width:56px;height:56px">${esc((d.name||'Y').trim().charAt(0).toUpperCase())}</span>`}
      <div class="grow"><b>${esc(d.name)}</b><br><span class="pill ${d.online ? 'on' : 'off'}">${d.online ? L('இயங்குகிறது','ONLINE') : L('நிறுத்தப்பட்டுள்ளது','OFFLINE')}</span> <span class="pill">${esc(stateLabel(d.status))}</span>${d.rating ? ' ⭐' + d.rating : ''} · 👛 ₹${d.walletBalance ?? 0}${d.profileUpdatedAt ? `<br><span class="muted">${L('கடைசியாகத் திருத்தியது','Last edited')}: ${fmtDate(d.profileUpdatedAt)}</span>` : ''}</div></div>
      ${onlineDurFull(d)}
      <label>🖼 ${docLabel('profile')} — ${d.photo ? L('படத்தை மாற்று','Change picture') : L('படம் சேர்','Add picture')}</label>${photoField('adpPhoto')}
      <label>${t('name')}</label><input id="adpName" value="${esc(d.name)}">
      <label>${t('phone')}</label><input id="adpPhone" inputmode="tel" value="${esc(d.phone || '')}">
      <label>${L('புதிய கடவுச்சொல் (மாற்ற வேண்டுமெனில் மட்டும்)','New password (only to change)')}</label><input id="adpPass" type="password" autocomplete="new-password">
      <label>${L('வாகன எண்','Vehicle number')}</label><input id="adpVeh" value="${esc(d.vehicleNo || '')}">
      <label>${L('வாகன மாதிரி','Car model')}</label><input id="adpModel" value="${esc(d.carModel || '')}">
      <label>${L('வாகன வகை','Car type')}</label><select id="adpType">${['Mini','Sedan','SUV'].map(v => `<option value="${v}"${v === d.carType ? ' selected' : ''}>${carTypeLabel(v)}</option>`).join('')}</select>
      <label>${L('நிலை','Status')}</label><select id="adpStatus">${['approved','pending','blocked'].map(v => `<option value="${v}"${v === d.status ? ' selected' : ''}>${stateLabel(v)}</option>`).join('')}</select>
      <div class="row"><button class="green drvStatus" data-id="${d.id}" data-st="approved">${L('ஒப்புதல் கொடு','Approve')}</button>
      <button class="danger drvStatus" data-id="${d.id}" data-st="blocked">${L('தடு','Block')}</button>
      <a href="tel:${esc(d.phone)}"><button class="ghost">📞 ${esc(d.phone)}</button></a></div>
      ${aiDocHtml(d)}
      ${['licence','rc','permit','insurance','pollution'].map(k => { const doc = (d.docs || {})[k] || {}; const v = d.aiDocs?.docs?.[k]?.verdict;
        return `<label>${docLabel(k)} ${doc.img ? '✅' : ''}${v ? ' · ' + (v === 'correct' ? '✅' : v === 'wrong' ? '❌' : '⚠️') : ''} — ${doc.img ? L('படத்தை மாற்று','Change photo') : L('படம் சேர்','Add photo')}</label>${doc.img ? `<img class="doc admin-doc-thumb" src="${doc.img}">` : ''}${photoField('adDoc_' + k)}<label>${docLabel(k)} ${L('காலாவதி','expiry')}</label><input id="adExp_${k}" type="date" value="${esc(doc.expiry || '')}">`; }).join('')}
      <label>👛 ${L('பணப்பை சரிசெய் (+ சேர் / − குறை, வேண்டுமெனில் மட்டும்)','Wallet adjust (+ add / − deduct, optional)')} · ${L('இருப்பு','Balance')} ₹${d.walletBalance ?? 0}</label>
      <div class="row"><input id="adpWalletAmt" type="number" placeholder="+500 / -100"><input id="adpWalletNote" placeholder="${L('குறிப்பு','note')}"></div>
      <button class="big" id="adpSaveBtn">💾 ${L('சேமி','Save profile')}</button>
      <p class="muted">${L('ஆவணம்/படம் மாறினால் மீண்டும் சரிபார்க்கப்படும். காலியாக விட்ட படம்/கடவுச்சொல் பழையதே இருக்கும்.','Changed documents/picture are re-checked. Blank picture/password keeps the old one.')}</p></div>`;
    } else {
      box.innerHTML = `
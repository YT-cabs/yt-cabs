)}</p><p class="muted">${L('படிவம் அப்படியே உள்ளது — சரி செய்து மீண்டும் முயலுங்கள்.', 'The form is kept as-is — fix it and try again.')}</p>`);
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
    (r.drivers || []).forEach(d => { if (driverFreshOnMap(d)) setMarker('drv' + d.id, { lat: d.lat, lng: d.lng }, adminDriverPopup(d), { car: d.carType || 'Sedan' }); });
  } catch {} finally { adminMapSyncBusy = false; }
}
function renderAdmin() {
  if (!token('admin')) {
    app.innerHTML = `<div class="card sheet-static"><h3 class="card-title">🛠 ${L('நிர்வாகி', 'Admin')} ${t('login')}</h3>
    ${adminMsg ? `<p><b>${esc(adminMsg)}</b></p>` : ''}<label>${t('password')}</label><input id="apass" type="password" autocomplete="current-password">
    ${turnstileSlot('ts-admin')}
    <button class="big" id="alogin">${t('login')}</button></div>` + adminApkCard();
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
    `<button class="${adminTab === k ? '' : 'ghost'}" data-tab="${k}">${tabLabels[k]}</button>`).join('')}</div><div id="map" style="display:${['map','drivers'].includes(adminTab) || adminBookingDetailId ? 'block' : 'none'};margin-bottom:12px"></div><div id="adminBox">${adminState ? '' : `<div class="card">${L('வருகிறது…', 'Loading…')}</div>`}</div>` + adminApkCard();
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
  const lo = $('#alogout'); if (lo) lo.onclick = async () => { try { await api('/api/logout', { body: { role: 'admin' } }, 'admin'); } catch {} clearToken('admin'); adminState = null; renderAdmin(); };
}

// final31: loud repeating Admin SOS alert (sound + vibration) until OK.
let seenSosKeys = null;
function checkAdminSosAlert() {
  const list = (adminState && adminState.sos) || [];
  const keys = list.map(x => x.id + ':' + (x.sosAt || x.at || 0));
  if (seenSosKeys === null) { seenSosKeys = new Set(keys); return; } // seed: no blast for old SOS on open
  const fresh = list.filter((x, i) => !seenSosKeys.has(keys[i]));
  keys.forEach(k => seenSosKeys.add(k));
  if (!fresh.length) return;
  const x = fresh[0];
  ensureAudio(); startAlert('sos-' + x.id + '-' + (x.sosAt || ''));
  const m = showModal(`<h3>🆘 ${L('அவசர SOS!', 'Emergency SOS!')}</h3>
    <p><b>${esc(x.by === 'driver' ? L('ஓட்டுநர்', 'Driver') : L('வாடிக்கையாளர்', 'Customer'))}</b> · ${esc(x.name || '')} · ${esc(x.phone || '')}</p>
    <p>${esc(x.pickup || '')} → ${esc(x.drop || '')} · ${x.sosAt || x.at ? fmtTime(x.sosAt || x.at) : ''}</p>
    ${x.lat ? `<p><a target="_blank" rel="noopener" href="https://maps.google.com/?q=${x.lat},${x.lng}"><button class="danger big">📍 ${L('இருப்பிடம் வரைபடம்', 'Location map')}</button></a></p>` : ''}
    ${x.phone ? `<p><a href="tel:${esc(x.phone)}"><button class="big green">📞 ${L('அழை', 'Call')} ${esc(x.phone)}</button></a></p>` : ''}`);
  const ok = m.querySelector('button.big:last-child') || m.querySelector('.card > button');
  m.querySelectorAll('button').forEach(btn => { if (btn.textContent.trim() === L('சரி', 'OK')) btn.onclick = () => { stopAlert(); m.remove(); }; });
}
let adminRefreshBusy = false;
async function refreshAdmin() {
  if (view !== 'admin' || !token('admin') || adminRefreshBusy) return;
  adminRefreshBusy = true;
  try {
    adminState = await api('/api/admin/state', { timeoutMs: 9000 }, 'admin');
    adminState.bookings = (adminState.bookings || []).filter(b => b.status !== 'deleted'); adminState.sos = (adminState.sos || []).filter(b => b.status !== 'deleted'); // final24
    checkAdminSosAlert(); // final31 loud alert for new SOS
    if (adminBookingDetailId && !adminState.bookings.some(b => String(b.id) === String(adminBookingDetailId))) adminBookingDetailId = '';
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
  s.customers = s.customers || []; s.drivers = s.drivers || []; s.bookings = (s.bookings || []).filter(b => b.status !== 'deleted'); s.sos = (s.sos || []).filter(b => b.status !== 'deleted'); // final24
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
      ${c.blocked ? `<p><span class="pill off">⛔ ${L('தடுக்கப்பட்டுள்ளார்','Blocked')}</span></p>` : ''}
      <button class="big" id="acpSaveBtn">💾 ${L('சேமி','Save profile')}</button>
      <div class="row" style="gap:8px;margin-top:10px">
      ${c.blocked
        ? `<button class="big ghost" id="acpUnblockBtn" style="flex:1">✅ ${L('தடை நீக்கு','Unblock customer')}</button>`
        : `<button class="big ghost" id="acpBlockBtn" style="flex:1">⛔ ${L('தடு','Block customer')}</button>`}
      <button class="big danger" id="acpRemoveBtn" style="flex:1">🗑 ${L('நீக்கு','Remove customer')}</button></div>
      <p class="muted">${L('தடுத்தால் இவர் login செய்ய முடியாது, பழைய login-ம் நின்றுவிடும். நீக்கினால் கணக்கு போய்விடும்; பழைய பயண வரலாறு நிர்வாகியிடம் அப்படியே இருக்கும். நடந்து கொண்டிருக்கும் பயணம் இருந்தால் தடுக்கவும் நீக்கவும் முடியாது.','Blocked: cannot login and old sessions stop. Removed: account is deleted; past trip history stays with Admin. Neither works while a trip is active.')}</p>
      <p class="muted">${L('காலியாக விட்ட கடவுச்சொல் பழையதே இருக்கும். எண் மாறினால் புதிய எண்ணில் தான் login செய்ய முடியும்.','Blank password keeps the old one. If the number changes, login works only with the new number.')}</p></div>`;
    } else {
      box.innerHTML = `<div class="card"><h3>👥 ${L('வாடிக்கையாளர்கள்', 'Customers')} (${s.customers.length})</h3>
      <p class="muted">${L('சுயவிவரத்தைத் திருத்த வாடிக்கையாளரைத் தட்டுங்கள்.','Tap a customer to edit their profile.')}</p>
      ${s.customers.map(c => `<div class="admin-driver-row"><button type="button" class="admin-driver-main" data-edit-customer="${c.id}">
        <span class="avatar avatar-initial">${esc((c.name || 'C').trim().charAt(0).toUpperCase())}</span>
        <span class="grow"><b>${esc(c.name)}</b>${c.blocked ? ` <span class="pill off">⛔ ${L('தடை','Blocked')}</span>` : ''}<span class="muted">${esc(c.phone)}</span></span>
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
      <div class="row" style="align-items:center">${d.photo ? `<img class="avatar" style="width:56px;height:56px" src="${esc(d.photo)}">` : `<span class="avatar avatar-initial" style="width:56px;height:56px">${esc((d.name||'Y').trim().charAt(0).toUpperCase())}</span>`}
      <div class="grow"><b>${esc(d.name)}</b><br><span class="pill ${d.online ? 'on' : 'off'}">${d.online ? L('இயங்குகிறது','ONLINE') : L('நிறுத்தப்பட்டுள்ளது','OFFLINE')}</span> <span class="pill">${esc(stateLabel(d.status))}</span>${d.rating ? ' ⭐' + d.rating : ''} · 👛 ₹${d.walletBalance ?? 0}${d.profileUpdatedAt ? `<br><span class="muted">${L('கடைசியாகத் திருத்தியது','Last edited')}: ${fmtDate(d.profileUpdatedAt)}</span>` : ''}</div></div>
      ${onlineDurFull(d)}
      <label>🖼 ${docLabel('profile')} — ${d.photo ? L('படத்தை மாற்று','Change picture') : L('படம் சேர்','Add picture')}</label>${photoField('adpPhoto')}
      <label>🚗 ${L('வாகனப் படம்','Vehicle photo')} — ${d.vehiclePhoto ? L('படத்தை மாற்று','Change picture') : L('படம் சேர்','Add picture')}</label>${d.vehiclePhoto ? `<img class="doc admin-doc-thumb" src="${esc(d.vehiclePhoto)}">` : ''}${photoField('adpVehPhoto')}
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
        return `<label>${docLabel(k)} ${doc.img ? '✅' : ''}${v ? ' · ' + (v === 'correct' ? '✅' : v === 'wrong' ? '❌' : '⚠️') : ''} — ${doc.img ? L('படத்தை மாற்று','Change photo') : L('படம் சேர்','Add photo')}</label>${doc.img ? `<img class="doc admin-doc-thumb" src="${esc(doc.img)}">` : ''}${photoField('adDoc_' + k)}<label>${docLabel(k)} ${L('காலாவதி','expiry')}</label><input id="adExp_${k}" type="date" value="${esc(doc.expiry || '')}">`; }).join('')}
      <label>👛 ${L('பணப்பை சரிசெய் (+ சேர் / − குறை, வேண்டுமெனில் மட்டும்)','Wallet adjust (+ add / − deduct, optional)')} · ${L('இருப்பு','Balance')} ₹${d.walletBalance ?? 0}</label>
      <div class="row"><input id="adpWalletAmt" type="number" placeholder="+500 / -100"><input id="adpWalletNote" placeholder="${L('குறிப்பு','note')}"></div>
      <button class="big" id="adpSaveBtn">💾 ${L('சேமி','Save profile')}</button>
      <button type="button" class="big danger" id="adpRemoveBtn">🗑 ${L('ஓட்டுநரை நீக்கு','Remove driver')}</button>
      <p class="muted">${L('நீக்கினால் ஓட்டுநர் login செய்ய முடியாது. பழைய பயணம், வருவாய், தரகு, பணப்பை வரலாறு அப்படியே இருக்கும். நடந்து கொண்டிருக்கும் பயணம் இருந்தால் நீக்க முடியாது.','Removing stops this driver logging in. Past trips, revenue, commission and wallet history stay. A driver on an active trip cannot be removed.')}</p>
      <p class="muted">${L('ஆவணம்/படம் மாறினால் மீண்டும் சரிபார்க்கப்படும். காலியாக வி
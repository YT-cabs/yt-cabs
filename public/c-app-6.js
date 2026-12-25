��ிடம் இன்னும் வரவில்லை. ஓட்டுநர் இயங்கி இருப்பிடம் அனுமதித்தால் வரைபடத்தில் காட்டும்.', 'No location from this driver yet. It shows on the map once the driver is ONLINE with location allowed.')}</p>`); return; }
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
  if (adminTab === 'customers') box.innerHTML = `<div class="card"><h3>👥 ${L('வாடிக்கையாளர்கள்', 'Customers')} (${s.customers.length})</h3>${s.customers.map(c => `<div class="list-row driver-row"><span class="avatar" style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;font-weight:900;background:var(--yellow-soft);border-color:var(--yellow)">${esc((c.name || 'C').trim().charAt(0).toUpperCase())}</span><div class="grow"><b>${esc(c.name)}</b><br><span class="muted">${esc(c.phone)}</span></div><a href="tel:${esc(c.phone)}"><button class="ghost">📞</button></a></div>`).join('') || '<p class="muted">—</p>'}</div>`;
  if (adminTab === 'drivers') {
    const editD = adminEditDriverId ? s.drivers.find(d => d.id === adminEditDriverId) : null;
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
      box.innerHTML = `<div class="card"><h3>🧑‍✈️ ${L('ஓட்டுநர்கள்','Drivers')} (${s.drivers.length})</h3>
      <p class="muted">${L('சுயவிவரத்தைத் திருத்த ஓட்டுநரைத் தட்டுங்கள்.','Tap a driver to edit their profile.')}</p>
      <p class="muted">📍 ${L('இயங்கும் ஓட்டுநரின் 📍 அழுத்தினால் வரைபடம் நேராக அவர் இருக்கும் இடத்திற்குப் போகும். பெயரைத் தட்டினால் சுயவிவரம் திருத்தலாம்.','Tap 📍 on an online driver and the map goes straight to where they are. Tap the name to edit the profile.')}</p>
      ${adminFocusDriverId ? `<button type="button" class="ghost" id="adminShowAll">🗺 ${L('எல்லா ஓட்டுநர்களையும் காட்டு','Show all drivers')}</button>` : ''}
      ${s.drivers.map(d => `<div class="admin-driver-row${adminFocusDriverId === d.id ? ' focused' : ''}">
        <button type="button" class="admin-driver-main" data-edit-driver="${d.id}">
        ${d.photo ? `<img class="avatar" src="${d.photo}">` : `<span class="avatar avatar-initial">${esc((d.name||'Y').trim().charAt(0).toUpperCase())}</span>`}
        <span class="grow"><b>${esc(d.name)}</b><span class="muted">${esc(d.phone)} · ${esc(d.vehicleNo || '')}${d.carModel ? ' · ' + esc(d.carModel) : ''} (${esc(carTypeLabel(d.carType))})</span>
        <span><span class="pill ${d.online ? 'on' : 'off'}">${d.online ? L('இயங்குகிறது','ONLINE') : L('நிறுத்தப்பட்டுள்ளது','OFFLINE')}</span> <span class="pill">${esc(stateLabel(d.status))}</span>${d.rating ? ' ⭐' + d.rating : ''} · 👛 ₹${d.walletBalance ?? 0}${d.blocked ? ' · ' + L('பணப்பை 0 — பயணம் வராது','wallet 0 — no orders') : ''}</span>${onlineDurLine(d)}</span>
        <span class="admin-edit-ico">✏️<i>›</i></span></button>
        ${d.online ? `<button type="button" class="admin-locate" data-locate-driver="${d.id}" title="${L('வரைபடத்தில் காட்டு','Show on map')}">📍</button>` : ''}</div>`).join('') || '<p class="muted">—</p>'}</div>` +
      `<div class="card"><h3>${L('ஓட்டுநரைச் சேர்','Add driver')}</h3><label>${t('name')}</label><input id="adName"><label>${t('phone')}</label><input id="adPhone">
       <label>${t('password')}</label><input id="adPass"><label>${L('வாகன எண்','Vehicle')}</label><input id="adVeh">
       <button class="big" id="adAdd">${L('சேர்','Add')}</button></div>`;
    }
  }
  if (adminTab === 'bookings') { const bkF = s.bookings.filter(b => onHistDay(adminHistDate, b.completedAt || b.cancelledAt || b.createdAt));
    const bkDone = bkF.filter(b => b.status === 'completed');
    box.innerHTML = `<div class="card"><h3>📋 ${L('முன்பதிவுகள்', 'Bookings')}</h3>${histFilterHtml(adminHistDate, 'admin-hist-input')}
    <div class="stat-grid"><div class="stat"><b>${bkDone.length}</b><span>${adminHistDate ? L('அன்றைய பயணங்கள்', "That day's trips") : L('முடிந்த பயணங்கள்', 'Completed trips')}</span></div>
    <div class="stat"><b>₹${bkDone.reduce((a, b) => a + (b.bill?.total || 0), 0)}</b><span>${L('வருவாய்', 'Revenue')}</span></div>
    <div class="stat"><b>₹${bkDone.reduce((a, b) => a + (b.bill?.commission || 0), 0)}</b><span>${L('மொத்த தரகு', 'Total commission')}</span></div></div></div>` +
    (bkF.map(b => `<div class="card">
    <p><span class="pill dark">${esc(statusLabel(b.status))}</span> <span class="pill">${tripLabel(b)}</span></p><p class="route-big">${esc(b.pickup)} → ${esc(b.drop)}</p>
    <p class="muted">${histDate('பயணத் தேதி', 'Trip date', b.completedAt || b.cancelledAt || b.createdAt)}${b.driver?.name ? ' · 🧑‍✈️ ' + esc(b.driver.name) : ''}</p><p class="muted">${esc(b.name)} · ${esc(b.phone)} · ${L('குறியீடு', 'code')} ${esc(b.code)}
    ${b.status === 'cancelled' ? `<br>❌ ${L('வாடிக்கையாளர் ரத்து செய்தார்', 'Cancelled by customer')}${b.cancelledAt ? ' · ' + fmtDate(b.cancelledAt) : ''}` : ''}${b.bill ? `<br>₹${b.bill.total} · ${L('கட்டணம்', 'fare')} ₹${b.bill.distanceFare} · ${L('காத்திருப்பு', 'waiting')} ₹${b.bill.waitingCharge} · ${L('கூடுதல் தூரம்', 'empty')} ₹${b.bill.emptyCharge || 0} · ${L('சுங்கம்', 'toll')} ₹${b.bill.toll} · ${L('நிறுத்தம்', 'parking')} ₹${b.bill.parking}${b.bill.discount > 0 ? ` · <span class="offer-line">🎉 ${b.bill.offerPct}% −₹${b.bill.discount}</span>` : ''} (${L('தரகு', 'commission')} ₹${b.bill.commission} ${b.commissionVia === 'wallet' ? L('பணப்பையிலிருந்து குறைக்கப்பட்டது', 'wallet deduct') : b.commissionPaid ? L('செலுத்தப்பட்டது', 'paid') : L('நிலுவை', 'due')})` : ''} ${b.rating ? '⭐' + b.rating : ''}${emptyLine(b) ? '<br>' + emptyLine(b) : ''}</p>
    ${b.proofAi ? `<p>${aiBadge(b.proofAi.verdict)} ${L('தரகுக் கட்டணப் படம்', 'commission screenshot')}${b.proofAi.extracted?.txnId ? '<br><span class="muted">' + L('பரிவர்த்தனை எண்: ', 'txn: ') + esc(b.proofAi.extracted.txnId) + (b.proofAi.extracted.amount ? ' · ₹' + esc(b.proofAi.extracted.amount) : '') + '</span>' : ''}</p>` : ''}
    ${b.proofImg ? `<img class="doc" src="${b.proofImg}">` : ''}
    ${odoAiLine(b, 'start')}${odoAiLine(b, 'end')}${b.startPhoto ? `<img class="doc" src="${b.startPhoto}">` : ''}${b.endPhoto ? `<img class="doc" src="${b.endPhoto}">` : ''}
    ${['waiting', 'offered'].includes(b.status) ? `<div class="row"><select id="asg_${b.id}">${s.drivers.filter(d => d.status === 'approved').map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select>
    <button class="assignBtn" data-id="${b.id}">${L('ஓட்டுநரை அமர்த்து', 'Assign')}</button><button class="ghost restartBtn" data-id="${b.id}">${L('மீண்டும் தேடு', 'Restart dispatch')}</button></div>` : ''}
    <div class="row">${b.bill ? `<button class="ghost billBtn" data-id="${b.id}">${t('bill')}</button>` : ''}<button class="danger delBookingBtn" data-id="${b.id}">🗑 ${L('நீக்கு', 'Delete')}</button></div></div>`).join('') || `<div class="card"><p class="muted">${adminHistDate ? L('அந்தத் தேதியில் முன்பதிவு இல்லை.', 'No bookings on that date.') : '—'}</p></div>`); }
  if (adminTab === 'commission') { const rechF = (s.recharges || []).filter(r => onHistDay(adminHistDate, r.createdAt));
    const allHistF = s.drivers.flatMap(d => (d.walletHistory || []).filter(h => onHistDay(adminHistDate, h.at)));
    box.innerHTML =
    `<div class="card"><h3>👛 ${L('பணப்பை / தரகு', 'Wallet / Commission')}</h3>${histFilterHtml(adminHistDate, 'admin-hist-input')}
    ${adminHistDate ? `<p><b>${L('அன்றைய மொத்தம்', "That day's total")}:</b> ${L('தரகு குறைந்தது', 'commission deducted')} <b>₹${Math.max(0, allHistF.filter(h => h.type === 'commission').reduce((a, h) => a + Math.abs(h.amount || 0), 0) - allHistF.filter(h => h.type === 'commission_refund').reduce((a, h) => a + Math.abs(h.amount || 0), 0))}</b> · ${L('நிரப்பல் சேர்ந்தது', 'recharge credited')} <b>₹${allHistF.filter(h => h.amount > 0).reduce((a, h) => a + h.amount, 0)}</b></p>` : ''}</div>` +
    `<div class="card"><h3>👛 ${L('பணப்பை நிரப்பல் கோரிக்கைகள்', 'Wallet recharge requests')}</h3>${rechF.length ? '' : `<p class="muted">${adminHistDate ? L('அந்தத் தேதியில் நிரப்பல் இல்லை', 'No recharges on that date') : L('நிரப்பல் கோரிக்கை இல்லை', 'No recharge requests')}</p>`}</div>` +
    rechF.map(r => `<div class="card"><p><b>${esc(r.driverName)}</b> ${esc(r.driverPhone)} · ₹${r.amount} · <span class="pill">${esc(stateLabel(r.status))}</span></p>
      <p class="muted">${histDate('தேதி', 'Date', r.createdAt)} · ${L('பரிவர்த்தனை எண்', 'txn')} ${esc(r.txnId)}</p>
      ${r.ai ? `<p>${aiBadge(r.ai.verdict)} ${L('நிரப்பல் கட்டணப் படம்', 'recharge screenshot')}${r.ai.extracted?.txnId ? '<br><span class="muted">' + L('பரிவர்த்தனை எண்: ', 'txn: ') + esc(r.ai.extracted.txnId) + (r.ai.extracted.amount ? ' · ₹' + esc(r.ai.extracted.amount) : '') + '</span>' : ''}</p>` : ''}
      ${r.proofImg ? `<img class="doc" src="${r.proofImg}">` : ''}
      ${r.autoApproved ? `<span class="pill on">${L('தானியங்கி ஒப்புதல்', 'AI auto-approved')}</span>` : ''}${r.status === 'pending' ? `<div class="row"><button class="green rechDecide" data-id="${r.id}" data-dec="approved">${L('ஒப்புதல் + சேர்', 'Approve + credit')}</button><button class="danger rechDecide" data-id="${r.id}" data-dec="rejected">${L('நிராகரி', 'Reject')}</button></div>` : ''}</div>`).join('') +
    `<div class="card"><h3>${L('ஓட்டுநர் பணப்பை இருப்பு', 'Driver wallet 
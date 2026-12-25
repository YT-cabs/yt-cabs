uted">—</p>'}
    <h4>${L('கடைசி 7 நாட்கள் — தினசரி பயன்படுத்திய சாதனங்கள்', 'Last 7 days — devices active per day')}</h4>
    ${dv.last7.map(x => bar(esc(x.day), x.active, max7)).join('')}
    <p class="muted">${L('புதிய செயலிப் பதிப்பை நிறுவியவர்கள் மட்டும் இங்கே வருவார்கள்; பழைய பதிப்பில் இந்த எண்ணிக்கை இல்லை.', 'Only devices on the new app version are counted here; older versions do not report.')}</p></div>
    <div class="card"><h3>${L('யார் பயன்படுத்துகிறார்கள்', 'Who is using')}</h3>
    ${dv.devices.map(d => `<div class="list-row driver-row"><span class="avatar" style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;font-size:20px;background:var(--yellow-soft);border-color:var(--yellow)">${d.flavor === 'driver' ? '🧑‍✈️' : d.flavor === 'customer' ? '👤' : '🌐'}</span>
      <div class="grow"><b>${d.userName ? esc(d.userName) : L('தெரியாத விருந்தினர்', 'Unknown guest')}</b>${d.userRole ? ` <span class="pill">${esc(roleLabel(d.userRole))}</span>` : ''}<br>
      <span class="muted">${d.userPhone ? esc(d.userPhone) + ' · ' : ''}${flavorLabel(d.flavor)}${d.versionName ? ' v' + esc(d.versionName) : ''}${d.model ? ' · ' + esc(d.model) : ''}</span><br>
      <span class="muted">📥 ${L('முதலில் நிறுவிய / வந்தது', 'First seen')}: <b>${fmtDate(d.firstSeen)}</b> IST · 👁 ${L('கடைசியாகப் பயன்படுத்தியது', 'Last used')}: <b>${fmtDate(d.lastSeen)}</b> IST · ${L('திறந்தது', 'Opens')}: <b>${d.opens}</b></span></div>
      ${d.userPhone ? `<a href="tel:${esc(d.userPhone)}"><button class="ghost">📞</button></a>` : ''}</div>`).join('') || `<p class="muted">${L('இன்னும் சாதனம் எதுவும் வரவில்லை. புதிய செயலி திறந்ததும் இங்கே காட்டும்.', 'No devices yet. They appear here when the new app is opened.')}</p>`}</div>`; }

  if (adminTab === 'security') { const sc = s.security || { todayEvents: 0, highToday: 0, activeBlocks: 0, byType: [], events: [], blocks: [] };
    const typeLabel = ty => ({ tamper_signature: L('மாற்றப்பட்ட செயலி', 'Tampered APK'), rooted_debug: L('ரூட் செய்யப்பட்ட சாதனம்', 'Rooted/debug device'),
      fake_gps: L('போலி இருப்பிடம்', 'Fake GPS'), duplicate_device: L('ஒரே சாதனம் பலர் / பல சாதனம்', 'Duplicate device'),
      brute_login: L('கடவுச்சொல் ஊக முயற்சி', 'Brute-force login'), auto_block: L('தானியங்கித் தடை', 'Auto block'),
      admin_unblock: L('நிர்வாகி தடை நீக்கம்', 'Admin unblock') }[ty] || ty);
    const sevPill = sv => sv === 'high' ? `<span class="pill off">🔴 ${L('அபாயம்', 'High')}</span>`
      : sv === 'medium' ? `<span class="pill">🟠 ${L('கவனம்', 'Medium')}</span>` : `<span class="pill on">🟢 ${L('சாதாரணம்', 'Low')}</span>`;
    box.innerHTML = `<div class="card"><h3>🛡️ ${L('AI பாதுகாப்புக் காவல்', 'AI Security Guard')}</h3>
    <p class="muted">${L('மாற்றப்பட்ட செயலி, ரூட் சாதனம், போலி இருப்பிடம், ஒரே சாதனம் பலர், கடவுச்சொல் ஊக முயற்சி — எல்லாம் தானாகக் கண்டறிந்து, அபாயமானதைத் தானாகத் தடுக்கும்.',
      'Automatically detects tampered APK, root/debug, fake GPS, duplicate devices and brute-force login — and auto-blocks the dangerous ones.')}</p>
    <div class="stat-grid">
      <div class="stat"><b>${sc.todayEvents}</b><span>${L('இன்றைய நிகழ்வுகள்', 'Events today')}</span></div>
      <div class="stat"><b>${sc.highToday}</b><span>🔴 ${L('அபாய நிகழ்வுகள்', 'High risk today')}</span></div>
      <div class="stat"><b>${sc.activeBlocks}</b><span>⛔ ${L('தடுக்கப்பட்டவை', 'Active blocks')}</span></div></div>
    ${sc.byType.map(x => `<p>${esc(typeLabel(x.type))}: <b>${x.count}</b></p>`).join('') || `<p class="muted">✅ ${L('இதுவரை சந்தேக நிகழ்வு எதுவும் இல்லை.', 'No suspicious events yet.')}</p>`}</div>
    <div class="card"><h3>⛔ ${L('தடுக்கப்பட்டவை', 'Blocked')}</h3>
    ${sc.blocks.map(b => `<div class="list-row"><div class="grow"><b>${esc(b.kind)}</b> · ${esc(b.reason)}<br>
      <span class="muted">📅 ${fmtDate(b.at)} IST${b.until ? ' · ' + L('வரை', 'until') + ' ' + fmtDate(b.until) + ' IST' : ' · ' + L('நிர்வாகி நீக்கும் வரை', 'until Admin unblocks')}</span></div>
      <button class="ghost secUnblock" data-id="${esc(b.id)}">${L('தடை நீக்கு', 'Unblock')}</button></div>`).join('')
      || `<p class="muted">${L('யாரும் தடுக்கப்படவில்லை.', 'Nobody is blocked.')}</p>`}</div>
    <div class="card"><h3>${L('பாதுகாப்பு நிகழ்வுகள்', 'Security events')}</h3>
    ${sc.events.map(e => `<div class="list-row"><div class="grow"><b>${esc(typeLabel(e.type))}</b> ${sevPill(e.severity)}${e.count > 1 ? ` ×${e.count}` : ''}<br>
      <span class="muted">${esc(e.detail || '')}</span><br>
      <span class="muted">📅 ${fmtDate(e.at)} IST</span></div></div>`).join('')
      || `<p class="muted">✅ ${L('நிகழ்வுகள் இல்லை.', 'No events.')}</p>`}</div>`;
    document.querySelectorAll('.secUnblock').forEach(b => b.onclick = async () => {
      try { await api('/api/admin/security-unblock', { body: { blockId: b.dataset.id } }, 'admin'); refreshAdmin(); }
      catch (e) { alert(e.message); }
    }); }
  if (adminTab === 'settings') {
    const st = s.settings;
    box.innerHTML = `<div class="card">${s.todayOffer ? `<p class="offer-line">🎉 ${L('இன்றைய சலுகை', "Today's offer")}: <b>${s.todayOffer.pct}%</b> ${L('தள்ளுபடி (5 km-க்கு மேல், எல்லா வாடிக்கையாளர்களுக்கும் தானாக)', 'discount (above 5 km, automatic for all customers)')} · ${esc(s.todayOffer.date)}</p>` : ''}${[['first5Fare', L('முதல் 5 km ₹', 'First 5 km ₹')], ['rateUpto30', '≤30 km ₹/km'], ['rate31to50', '31-50 ₹/km'], ['rate51to130', '51-130 ₹/km'], ['rateAbove130', '>130 ₹/km'], ['waitingPerHour', L('காத்திருப்பு ₹/மணி நேரம்', 'Waiting ₹/hour')], ['dropRate', L('ஒரு வழிப் பயணம் ₹/km', 'Drop Taxi ₹/km')], ['emptyRate', L('ஏறும் இடத்திற்கு வரும் தூரம் ₹/km', 'Empty (pickup) ₹/km')], ['emptyFreeKm', L('இலவசத் தூரம் km', 'Empty free km')], ['commissionPct', L('தரகு %', 'Commission %')]].map(([k, l]) =>
      `<label>${l}</label><input id="set_${k}" type="number" step="any" value="${st[k] ?? ''}">`).join('')}
      ${['mini', 'suv'].map(cat => { const rc = (s.rateCards || {})[cat] || {}; const nm = cat === 'mini' ? 'Mini' : 'SUV';
        return `<h3>🚕 ${nm} ${L('கட்டண அட்டை', 'rate card')} ${rc.enabled ? '✅' : L('(இன்னும் இயங்கவில்லை — எல்லா கட்டணமும் போட்டால் இயங்கும்)', '(not active yet — fills all rates to activate)')}</h3>` +
        [['First5Fare', L('முதல் 5 km ₹', 'First 5 km ₹')], ['RateUpto30', '≤30 km ₹/km'], ['Rate31to50', '31-50 ₹/km'], ['Rate51to130', '51-130 ₹/km'], ['RateAbove130', '>130 ₹/km'], ['DropRate', L('ஒரு வழி ₹/km', 'Drop ₹/km')], ['WaitingPerHour', L('காத்திருப்பு ₹/மணி', 'Waiting ₹/hour')]].map(([k, l]) =>
          `<label>${nm} ${l}</label><input id="set_${cat}${k}" type="number" step="any" min="0" value="${rc[k.charAt(0).toLowerCase() + k.slice(1)] ?? ''}" placeholder="0">`).join(''); }).join('')}
      <label>${L('கட்டண முகவரி', 'UPI ID')}</label><input id="set_upiId" value="${esc(st.upiId)}">
      <label>${L('அவசர உரிமையாளர் கைபேசி', 'SOS owner phone')}</label><input id="set_sosPhone" value="${esc(st.sosPhone)}">
      <label>${L('விளம்பர வாட்ஸ்அப் எண்', 'Advertisement WhatsApp number')}</label><input id="set_whatsappPhone" inputmode="tel" placeholder="98XXXXXXXX" value="${esc(st.whatsappPhone || '')}">
      <p class="muted">${L('தினசரி விளம்பரத்தில் உள்ள வாட்ஸ்அப் பொத்தான் இந்த எண்ணுக்குச் செய்தி அனுப்பத் திறக்கும். தானாகச் செய்தி போகாது — அழுத்துபவர் அனுப்ப வேண்டும்.', 'The WhatsApp button on the daily ad opens a message to this number. Nothing is sent automatically — the person tapping it sends/forwards it.')}</p>
      <button class="big" id="saveSettings">${L('சேமி', 'Save')}</button></div>`;
    $('#saveSettings').onclick = e => {
      const keys = ['first5Fare', 'rateUpto30', 'rate31to50', 'rate51to130', 'rateAbove130', 'waitingPerHour', 'dropRate', 'emptyRate', 'emptyFreeKm', 'commissionPct'];
      const body = {};
      for (const k of keys) {
        const v = $('#set_' + k).value.trim();
        if (v === '' || !Number.isFinite(+v) || +v < 0) { showModal(`<h3>⚠️ ${L('முடியவில்லை', 'Could not do it')}</h3><p>${L('சரியான எண்ணைக் கொடுங்கள் (0 அல்லது அதற்கு மேல்).', 'Enter a valid number (0 or more).')}</p><p class="muted">${L('படிவம் அப்படியே உள்ளது — சரி செய்து மீண்டும் சேமியுங்கள்.', 'The form is kept as-is — fix it and save again.')}</p>`); return; }
        body[k] = +v;
      }
      for (const cat of ['mini', 'suv']) for (const k of ['First5Fare', 'RateUpto30', 'Rate31to50', 'Rate51to130', 'RateAbove130', 'DropRate', 'WaitingPerHour']) {
        const v = $('#set_' + cat + k).value.trim(); body[cat + k] = v === '' ? 0 : +v;
        if (!Number.isFinite(body[cat + k]) || body[cat + k] < 0) { showModal(`<h3>⚠️ ${L('முடியவில்லை', 'Could not do it')}</h3><p>${L('சரியான எண்ணைக் கொடுங்கள் (0 அல்லது அதற்கு மேல்).', 'Enter a valid number (0 or more).')}</p>`); return; } }
      body.upiId = $('#set_upiId').value.trim(); body.sosPhone = $('#set_sosPhone').value.trim(); body.whatsappPhone = $('#set_whatsappPhone').value.trim();
      adminAction(e.currentTarget, async () => {
        await api('/api/admin/settings', { body }, 'admin'); loadSettings();
        keys.concat(['upiId', 'sosPhone', 'whatsappPhone']).forEach(k => adminDirty.delete('#set_' + k)); // saved: values stay shown, refresh can resume
      }, L('✅ அமைப்புகள் சேமிக்கப்பட்டன', '✅ Settings saved'));
    };
  }
  if (adminTab === 'map') {
    const online = s.drivers.filter(d => d.online), offline = s.drivers.filter(d => !d.online);
    const mapRow = d => `<button type="button" class="admin-map-row${String(adminFocusDriverId) === String(d.id) ? ' focused' : ''}" data-locate-driver="${d.id}">
      ${d.photo ? `<img class="avatar" src="${d.photo}">` : `<span class="avatar avatar-initial">${esc((d.name||'Y').trim().charAt(0).toUpperCase())}</span>`}
      <span class="grow"><b>${esc(d.name)}</b><span class="muted">${esc(d.vehicleNo || '')}${d.carModel ? ' · ' + esc(d.carModel) : ''} (${esc(carTypeLabel(d.carType))})${d.locAt ? ' · 📍 ' + fmtTime(d.locAt) : ' · ' + L('இருப்பிடம் வரவில்லை','no location yet')}</span>${onlineDurLine(d)}</span>
      <span class="pill on">${L('இயங்குகிறது', 'ONLINE')}</span><span class="admin-locate-ico">📍</span></button>`;
    box.innerHTML = `<div class="card"><h3>🟢 ${L('இயங்கும் ஓட்டுநர்கள்', 'Online drivers')} (${online.length})</h3>
    <p class="muted">${L('ஓட்டுநரைத் தட்டினால் வரைபடம் நேராக அவர் இருக்கும் இடத்திற்குப் போய்க் காட்டும்.','Tap a driver and the map goes straight to where they are.')}</p>
    ${adminFocusDriverId ? `<button type="button" class="ghost" id="adminShowAll">🗺 ${L('எல்லா ஓட்டுநர்களையும் காட்டு','Show all drivers')}</button>` : ''}
    ${online.map(mapRow).join('') || `<p class="muted">${L('இப்போது யாரும் இயங்கவில்லை.','Nobody is online now.')}</p>`}
    ${offline.length ? `<h4>${L('நிறுத்தப்பட்டவர்கள்', 'Offline')} (${offline.length})</h4>${offline.map(d => `<p class="muted">${esc(d.name)} <span class="pill off">${L('நிறுத்தப்பட்டுள்ளது', 'OFFLINE')}</span> ${d.locAt ? fmtTime(d.locAt) : ''}${onlineDurLine(d)}</p>`).join('')}` : ''}</div>`;
  }
  if (['map', 'drivers'].includes(adminTab) && !adminEditDriverId) {
    const pts = s.drivers.filter(d => d.online && d.lat != null && d.lng != null);
    pts.forEach(d => setMarker('drv' + d.id, { lat: d.lat, lng: d.lng }, adminDriverPopup(d)));
    s.drivers.filter(d => !d.online).forEach(d => removeMarker('drv' + d.id)); // offline: no stale cab on map
    const foc = adminFocusDriverId ? pts.find(d => String(d.id) === String(adminFocusDriverId)) : null;
    if (adminFocusDriverId && !foc) adminFocusDriverId = ''; // went offline / location lost
    if (foc && map) { try { map.setView([+foc.lat, +foc.lng], Math.max(map.getZoom() || 16, 15), { animate: false }); } catch {} } // stay on clicked driver, follow live
    else if (pts.length && map) { try { map.fitBounds(pts.map(d => [d.lat, d.lng]), { padding: [40, 40], maxZoom: 15 }); } catch {} }
    setTimeout(() => { try { map && map.invalidateSize(); } catch {} }, 300);
  }
  wireHistFilter('admin-hist-input', v => { adminHistDate = v; }, drawAdmin);
  document.querySelectorAll('[data-edit-driver]').forEach(b => b.onclick = () => { clearAdminEditCache(); adminEditDriverId = b.dataset.editDriver; drawAdmin(); window.scrollTo(0, 0); });
  document.querySelectorAll('[data-edit-customer]').forEach(b => b.onclick = () => { clearAdminEditCache(); adminEditCustomerId = b.dataset.editCustomer; drawAdmin(); window.scrollTo(0, 0); });
  const acpBack = $('#acpBack'); if (acpBack) acpBack.onclick = () => { clearAdminEditCache(); adminEditCustomerId = ''; drawAdmin(); };
  const acpSave = $('#acpSaveBtn'); if (acpSave) acpSave.onclick = () => adminAction(acpSave, async () => {
    const r = await api('/api/admin/customer-profile-update', { body: { customerId: adminEditCustomerId, name: $('#acpName').value.trim(), phone: $('#acpPhone').value.trim(), password: $('#acpPass').value } }, 'admin');
    clearAdminEditCache(); adminEditCustomerId = ''; return r;
  }, L('✅ வாடிக்கையாளர் சுயவிவரம் சேமிக்கப்பட்டது', '✅ Customer profile saved'));
  const acpBlock = $('#acpBlockBtn'); if (acpBlock) acpBlock.onclick = () => {
    if (!confirm(L('இந்த வாடிக்கையாளரைத் தடுக்கவா? அவர் login செய்ய முடியாது, இப்போதைய login-ம் நின்றுவிடும்.', 'Block this customer? They cannot login and their current session stops.'))) return;
    adminAction(acpBlock, async () => { const r = await api('/api/admin/customer-block', { body: { customerId: adminEditCustomerId } }, 'admin'); clearAdminEditCache(); return r; },
      L('⛔ வாடிக்கையாளர் தடுக்கப்பட்டார்', '⛔ Customer blocked')); };
  const acpUnblock = $('#acpUnblockBtn'); if (acpUnblock) acpUnblock.onclick = () => {
    if (!confirm(L('தடையை நீக்கவா? அவர் மீண்டும் login செய்யலாம்.', 'Unblock this customer? They can login again.'))) return;
    adminAction(acpUnblock, async () => { const r = await api('/api/admin/customer-unblock', { body: { customerId: adminEditCustomerId } }, 'admin'); clearAdminEditCache(); return r; },
      L('✅ தடை நீக்கப்பட்டது', '✅ Customer unblocked')); };
  const acpRemove = $('#acpRemoveBtn'); if (acpRemove) acpRemove.onclick = () => {
    if (!confirm(L('இந்த வாடிக்கையாளர் கணக்கை நீக்கவா? கணக்கு போய்விடும், login நின்றுவிடும். பழைய பயண வரலாறு நிர்வாகியிடம் இருக்கும்.', 'Remove this customer account? The account and its login are deleted. Past trip history stays with Admin.'))) return;
    if (!confirm(L('உறுதியாக நீக்கவா? இதைத் திரும்பப் பெற முடியாது.', 'Really remove? This cannot be undone.'))) return;
    adminAction(acpRemove, async () => { const r = await api('/api/admin/customer-remove', { body: { customerId: adminEditCustomerId } }, 'admin'); clearAdminEditCache(); adminEditCustomerId = ''; return r; },
      L('🗑 வாடிக்கையாளர் நீக்கப்பட்டார்', '🗑 Customer removed')); };
  document.querySelectorAll('[data-locate-driver]').forEach(b => b.onclick = e => { e.stopPropagation(); focusAdminDriver(b.dataset.locateDriver); });
  const showAll = $('#adminShowAll'); if (showAll) showAll.onclick = () => { adminFocusDriverId = ''; drawAdmin(); const m = $('#map'); if (m) m.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const adpBack = $('#adpBack'); if (adpBack) adpBack.onclick = () => { clearAdminEditCache(); adminEditDriverId = ''; drawAdmin(); };
  const adpSave = $('#adpSaveBtn'); if (adpSave) adpSave.onclick = async () => {
    const body = { driverId: adminEditDriverId, name: $('#adpName').value.trim(), phone: $('#adpPhone').value.trim(), password: $('#adpPass').value,
      vehicleNo: $('#adpVeh').value.trim(), carModel: $('#adpModel').value.trim(), carType: $('#adpType').value, status: $('#adpStatus').value,
      walletAdjust: $('#adpWalletAmt').value.trim(), walletNote: $('#adpWalletNote').value.trim() };
    const bad = !body.name || !body.vehicleNo ? L('பெயர், வாகன எண் வேண்டும்.', 'Name and vehicle number required.')
      : body.phone.replace(/\D/g, '').length < 10 ? L('சரியான கைபேசி எண்ணைக் கொடுங்கள் (10 இலக்கம்).', 'Enter a valid mobile number (10 digits).')
      : body.password && body.password.length < 4 ? L('கடவுச்சொல் குறைந்தது 4 எழுத்துகள் கொடுங்கள்.', 'Password must be at least 4 characters.')
      : body.walletAdjust && !Number(body.walletAdjust) ? L('பணப்பை சரிசெய்யும் தொகை சரியில்லை (+500 / -100 போல).', 'Wallet adjust must be a number (like +500 / -100).') : '';
    if (bad) { showModal(`<h3>⚠️ ${L('முடியவில்லை','Could not do it')}</h3><p>${bad}</p><p class="muted">${L('படிவம் அப்படியே உள்ளது — சரி செய்து மீண்டும் சேமியுங்கள்.','The form is kept as-is — fix it and save again.')}</p>`); return; }
    body.photo = await fileToDataUrl($('#adpPhoto')); body.docs = {};
    for (const k of ['licence','rc','permit','insurance','pollution']) body.docs[k] = { img: await fileToDataUrl($('#adDoc_' + k)), expiry: $('#adExp_' + k).value };
    adminAction(adpSave, async () => {
      const r = await api('/api/admin/driver-profile-update', { body }, 'admin');
      clearAdminEditCache(); adminEditDriverId = ''; // back to list on success
      return r;
    }, L('✅ ஓட்டுநர் சுயவிவரம் சேமிக்கப்பட்டது', '✅ Driver profile saved'));
  };
  const adpRemove = $('#adpRemoveBtn'); if (adpRemove) adpRemove.onclick = async () => {
    const d = (adminState?.drivers || []).find(x => String(x.id) === String(adminEditDriverId));
    const nm = d ? d.name : '';
    if (!confirm(L(`ஓட்டுநர் ${nm}-ஐ நீக்கவா? அவர் login செய்ய முடியாது. பணப்பை இருப்பு ₹${d?.walletBalance ?? 0}. பழைய பயண வரலாறு இருக்கும்.`, `Remove driver ${nm}? They will not be able to login. Wallet balance ₹${d?.walletBalance ?? 0}. Trip history stays.`))) return;
    if (!confirm(L('உறுதியா? இதை மாற்ற முடியாது.', 'Are you sure? This cannot be undone.'))) return;
    adminAction(adpRemove, async () => {
      const r = await api('/api/admin/driver-remove', { body: { driverId: adminEditDriverId } }, 'admin');
      clearAdminEditCache(); adminEditDriverId = '';
      return r;
    }, L('✅ ஓட்டுநர் நீக்கப்பட்டார்', '✅ Driver removed'));
  };
  document.querySelectorAll('.drvStatus').forEach(b => b.onclick = () => adminAction(b,
    () => api('/api/admin/driver-status', { body: { driverId: b.dataset.id, status: b.dataset.st } }, 'admin'),
    b.dataset.st === 'approved' ? L('✅ ஓட்டுநருக்கு ஒப்புதல் கொடுக்கப்பட்டது', '✅ Driver approved') : L('✅ ஓட்டுநர் தடுக்கப்பட்டார்', '✅ Driver blocked')));
  document.querySelectorAll('.assignBtn').forEach(b => b.onclick = () => {
    const sel = $('#asg_' + b.dataset.id);
    if (!sel || !sel.value) { showModal(`<h3>⚠️ ${L('முடியவில்லை', 'Could not do it')}</h3><p>${L('அமர்த்த ஒப்புதல் பெற்ற ஓட்டுநர் யாரும் இல்லை / தேர்ந்தெடுக்கவில்லை.', 'No approved driver to assign / none selected.')}</p>`); return; }
    adminAction(b, () => api('/api/admin/assign', { body: { bookingId: b.dataset.id, driverId: sel.value } }, 'admin'), L('✅ ஓட்டுநர் அமர்த்தப்பட்டார்', '✅ Driver assigned'));
  });
  document.querySelectorAll('.rechDecide').forEach(b => b.onclick = () => adminAction(b,
    () => api('/api/admin/wallet-recharge-decide', { body: { rechargeId: b.dataset.id, decision: b.dataset.dec } }, 'admin'),
    b.dataset.dec === 'approved' ? L('✅ நிரப்பல் ஒப்புதல் பெற்று பணப்பையில் சேர்ந்தது', '✅ Recharge approved and credited to wallet') : L('✅ நிரப்பல் நிராகரிக்கப்பட்டது', '✅ Recharge rejected')));
  document.querySelectorAll('.adjBtn').forEach(b => b.onclick = () => {
    const amtEl = document.querySelector('.adjAmt[data-id="' + b.dataset.id + '"]');
    const noteEl = document.querySelector('.adjNote[data-id="' + b.dataset.id + '"]');
    if (!amtEl.value.trim() || !Number(amtEl.value)) { showModal(`<h3>⚠️ ${L('முடியவில்லை', 'Could not do it')}</h3><p>${L('சரிசெய்யும் தொகையைக் கொடுங்கள் (+500 / -100 போல).', 'Enter the adjust amount (like +500 / -100).')}</p><p class="muted">${L('படிவம் அப்படியே உள்ளது.', 'The form is kept as-is.')}</p>`); return; }
    adminAction(b, () => api('/api/admin/wallet-adjust', { body: { driverId: b.dataset.id, amount: amtEl.value, note: noteEl.value } }, 'admin'),
      L('✅ பணப்பை சரிசெய்யப்பட்டது', '✅ Wallet adjusted'), ['adjAmt:' + b.
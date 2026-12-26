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
      <div class="row" style="align-items:center">${d.photo ? `<img class="avatar" style="width:56px;height:56px" src="${d.photo}">` : `<span class="avatar avatar-initial" style="width:56px;height:56px">${esc((d.name||'Y').trim().charAt(0).toUpperCase())}</span>`}
      <div class="grow"><b>${esc(d.name)}</b><br><span class="pill ${d.online ? 'on' : 'off'}">${d.online ? L('இயங்குகிறது','ONLINE') : L('நிறுத்தப்பட்டுள்ளது','OFFLINE')}</span> <span class="pill">${esc(stateLabel(d.status))}</span>${d.rating ? ' ⭐' + d.rating : ''} · 👛 ₹${d.walletBalance ?? 0}${d.profileUpdatedAt ? `<br><span class="muted">${L('கடைசியாகத் திருத்தியது','Last edited')}: ${fmtDate(d.profileUpdatedAt)}</span>` : ''}</div></div>
      ${onlineDurFull(d)}
      <label>🖼 ${docLabel('profile')} — ${d.photo ? L('படத்தை மாற்று','Change picture') : L('படம் சேர்','Add picture')}</label>${photoField('adpPhoto')}
      <label>🚗 ${L('வாகனப் படம்','Vehicle photo')} — ${d.vehiclePhoto ? L('படத்தை மாற்று','Change picture') : L('படம் சேர்','Add picture')}</label>${d.vehiclePhoto ? `<img class="doc admin-doc-thumb" src="${d.vehiclePhoto}">` : ''}${photoField('adpVehPhoto')}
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
      <button type="button" class="big danger" id="adpRemoveBtn">🗑 ${L('ஓட்டுநரை நீக்கு','Remove driver')}</button>
      <p class="muted">${L('நீக்கினால் ஓட்டுநர் login செய்ய முடியாது. பழைய பயணம், வருவாய், தரகு, பணப்பை வரலாறு அப்படியே இருக்கும். நடந்து கொண்டிருக்கும் பயணம் இருந்தால் நீக்க முடியாது.','Removing stops this driver logging in. Past trips, revenue, commission and wallet history stay. A driver on an active trip cannot be removed.')}</p>
      <p class="muted">${L('ஆவணம்/படம் மாறினால் மீண்டும் சரிபார்க்கப்படும். காலியாக விட்ட படம்/கடவுச்சொல் பழையதே இருக்கும்.','Changed documents/picture are re-checked. Blank picture/password keeps the old one.')}</p></div>`;
    } else {
      box.innerHTML = `<div class="card"><h3>🧑‍✈️ ${L('ஓட்டுநர்கள்','Drivers')} (${s.drivers.length})</h3>
      <p class="muted">${L('சுயவிவரத்தைத் திருத்த ஓட்டுநரைத் தட்டுங்கள்.','Tap a driver to edit their profile.')}</p>
      <p class="muted">📍 ${L('இயங்கும் ஓட்டுநரின் 📍 அழுத்தினால் வரைபடம் நேராக அவர் இருக்கும் இடத்திற்குப் போகும். பெயரைத் தட்டினால் சுயவிவரம் திருத்தலாம்.','Tap 📍 on an online driver and the map goes straight to where they are. Tap the name to edit the profile.')}</p>
      ${adminFocusDriverId ? `<button type="button" class="ghost" id="adminShowAll">🗺 ${L('எல்லா ஓட்டுநர்களையும் காட்டு','Show all drivers')}</button>` : ''}
      ${s.drivers.map(d => `<div class="admin-driver-row${String(adminFocusDriverId) === String(d.id) ? ' focused' : ''}">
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
  if (adminTab === 'bookings' && adminBookingDetailId) {
    const b = s.bookings.find(x => String(x.id) === String(adminBookingDetailId));
    if (!b) adminBookingDetailId = '';
    else {
      const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
      box.innerHTML = `<button class="ghost drv-back" id="bkBack">← ${L('முன்பதிவுகள்', 'Bookings')}</button>
      <div class="card"><p><span class="pill dark">${esc(statusLabel(b.status))}</span> <span class="pill">${tripLabel(b)}</span> <span class="pill">${esc(b.code)}</span></p>
      <p class="route-big">${esc(b.pickup)} → ${esc(b.drop)}</p>
      ${kv(L('வாடிக்கையாளர்', 'Customer'), esc(b.name) + ' · ' + esc(b.phone))}
      ${kv(L('ஓட்டுநர்', 'Driver'), b.driver?.name ? esc(b.driver.name) + ' · ' + esc(b.driver.phone || '') + (b.driver.vehicleNo ? ' · ' + esc(b.driver.vehicleNo) : '') : '—')}
      ${kv('🟢 ' + L('ஏறும் இடம் (Pickup)', 'Pickup point'), esc(b.pickup))}
      ${kv('🔴 ' + L('இறங்கும் இடம் (Drop)', 'Drop / end point'), esc(b.drop))}
      ${kv(L('தூரம்', 'Distance'), (b.km ?? '-') + ' km')}
      ${kv(L('முன்பதிவு நேரம்', 'Booked at'), b.createdAt ? fmtDate(b.createdAt) + ' IST' : '—')}
      ${b.completedAt ? kv(L('முடிந்த நேரம்', 'Completed at'), fmtDate(b.completedAt) + ' IST') : ''}
      ${b.cancelledAt ? kv(L('ரத்து நேரம்', 'Cancelled at'), fmtDate(b.cancelledAt) + ' IST') : ''}
      ${b.rating ? kv(L('மதிப்பீடு', 'Rating'), '⭐' + b.rating) : ''}
      ${b.bill ? kv(L('கட்டணம்', 'Fare'), '₹' + b.bill.distanceFare) + kv(L('காத்திருப்பு', 'Waiting'), '₹' + b.bill.waitingCharge) + kv(L('கூடுதல் தூரம்', 'Empty'), '₹' + (b.bill.emptyCharge || 0)) + kv(L('சுங்கம் / நிறுத்தம்', 'Toll / parking'), '₹' + b.bill.toll + ' / ₹' + b.bill.parking) + (b.bill.discount > 0 ? kv(L('சலுகை', 'Offer'), b.bill.offerPct + '% −₹' + b.bill.discount) : '') + kv(L('மொத்தம்', 'TOTAL'), '₹' + b.bill.total) + kv(L('தரகு', 'Commission'), '₹' + b.bill.commission + (b.commissionVia === 'wallet' ? ' · ' + L('பணப்பையிலிருந்து', 'wallet') : '')) + kv(L('ஓட்டுநருக்கு', 'Driver net'), '₹' + (b.bill.driverNet ?? '-')) : kv(L('மதிப்பீட்டுக் கட்டணம்', 'Estimated fare'), '₹' + (b.estFare ?? b.total ?? '-'))}
      ${b.gpsKm || b.mapKm ? kv('🛰 ' + L('AI துல்லியச் சரிபார்ப்பு (server-உள்ளேயே)', 'AI accuracy check (on-server)'), 'GPS ' + Number(b.gpsKm || 0).toFixed(1) + ' km · ' + L('வரைபடம்', 'map') + ' ' + Number(b.mapKm || 0).toFixed(1) + ' km · ' + L('வேறுபாடு', 'deviation') + ' ' + (b.gpsDeviationPct || 0) + '% · ' + L('காத்திருப்பு', 'waiting') + ' ' + (b.gpsWaitMin || 0) + ' min' + (b.gpsFlag ? ' · ⚠️ ' + L('பெரிய வேறுபாடு — வரைபட km-ல் கட்டணம், சரிபாருங்கள்', 'large deviation — fare on map km, please check') : b.gpsReliable ? ' · ✅ GPS km' : ' · ' + L('GPS நம்பகமில்லை — வரைபட km', 'GPS unreliable — map km'))) : ''}
      ${gpsTripHtml(b)}
      ${odoAiLine(b, 'start')}${odoAiLine(b, 'end')}
      <div class="row">${b.bill ? `<button class="big yellow" id="bkBill">⬇️ ${L('ரசீது download', 'Download bill')}</button>` : ''}</div></div>
      <div class="card"><h3>✏️ ${L('திருத்து', 'Edit')}</h3>
      <label>${L('ஏறும் இடம்', 'Pickup')}</label><input id="bkPickup" value="${esc(b.pickup)}">
      <label>${L('இறங்கும் இடம்', 'Drop')}</label><input id="bkDrop" value="${esc(b.drop)}">
      <label>${L('தூரம் km', 'Distance km')}</label><input id="bkKm" type="number" step="any" min="0" value="${b.km ?? ''}">
      ${b.bill ? `<label>${L('காத்திருப்பு மணி நேரம்', 'Waiting hours')}</label><input id="bkWait" type="number" step="0.5" min="0" value="${((b.bill.waitingMin || 0) / 60)}">
      <div class="row"><div><label>${L('சுங்கம்', 'Toll')} ₹</label><input id="bkToll" type="number" min="0" value="${b.bill.toll}"></div>
      <div><label>${L('வாகன நிறுத்தம்', 'Parking')} ₹</label><input id="bkPark" type="number" min="0" value="${b.bill.parking}"></div></div>
      <p class="muted">${L('சேமித்தால் கட்டணம் மீண்டும் கணக்காகும்; தரகு வித்தியாசம் ஓட்டுநர் பணப்பையில் சரியாகும்.', 'Saving recalculates the fare; the commission difference settles in the driver wallet.')}</p>` : ''}
      <button class="big" id="bkSave">${L('சேமி', 'Save')}</button>
      <button class="danger" id="bkDelete">🗑 ${L('முன்பதிவை நீக்கு', 'Delete booking')}</button></div>`;
    }
  }
  if (adminTab === 'bookings' && !adminBookingDetailId) { const bkF = s.bookings.filter(b => onHistDay(adminHistDate, b.completedAt || b.cancelledAt || b.createdAt));
    const bkDone = bkF.filter(b => b.status === 'completed');
    box.innerHTML = `<div class="card"><h3>📋 ${L('முன்பதிவுகள்', 'Bookings')}</h3>${histFilterHtml(adminHistDate, 'admin-hist-input')}
    <div class="stat-grid"><div class="stat"><b>${bkDone.length}</b><span>${adminHistDate ? L('அன்றைய பயணங்கள்', "That day's trips") : L('முடிந்த பயணங்கள்', 'Completed trips')}</span></div>
    <div class="stat"><b>₹${bkDone.reduce((a, b) => a + (b.bill?.total || 0), 0)}</b><span>${L('வருவாய்', 'Revenue')}</span></div>
    <div class="stat"><b>₹${bkDone.reduce((a, b) => a + (b.bill?.commission || 0), 0)}</b><span>${L('மொத்த தரகு', 'Total commission')}</span></div></div></div>` +
    (bkF.map(b => `<div class="card booking-card" data-booking-open="${b.id}" role="button" tabindex="0">
    <p><span class="pill dark">${esc(statusLabel(b.status))}</span> <span class="pill">${tripLabel(b)}</span></p><p class="route-big">${esc(b.pickup)} → ${esc(b.drop)}</p>
    <p class="muted">${histDate('பயணத் தேதி', 'Trip date', b.completedAt || b.cancelledAt || b.createdAt)}${b.driver?.name ? ' · 🧑‍✈️ ' + esc(b.driver.name) : ''}</p><p class="muted">${esc(b.name)} · ${esc(b.phone)} · ${L('குறியீடு', 'code')} ${esc(b.code)}
    ${b.status === 'cancelled' ? `<br>❌ ${L('வாடிக்கையாளர் ரத்து செய்தார்', 'Cancelled by customer')}${b.cancelledAt ? ' · ' + fmtDate(b.cancelledAt) : ''}` : ''}${b.bill ? `<br>₹${b.bill.total} · ${L('கட்டணம்', 'fare')} ₹${b.bill.distanceFare} · ${L('காத்திருப்பு', 'waiting')} ₹${b.bill.waitingCharge} · ${L('கூடுதல் தூரம்', 'empty')} ₹${b.bill.emptyCharge || 0} · ${L('சுங்கம்', 'toll')} ₹${b.bill.toll} · ${L('நிறுத்தம்', 'parking')} ₹${b.bill.parking}${b.bill.discount > 0 ? ` · <span class="offer-line">🎉 ${b.bill.offerPct}% −₹${b.bill.discount}</span>` : ''} (${L('தரகு', 'commission')} ₹${b.bill.commission} ${b.commissionVia === 'wallet' ? L('பணப்பையிலிருந்து குறைக்கப்பட்டது', 'wallet deduct') : b.commissionPaid ? L('செலுத்தப்பட்டது', 'paid') : L('நிலுவை', 'due')})` : ''} ${b.rating ? '⭐' + b.rating : ''}${emptyLine(b) ? '<br>' + emptyLine(b) : ''}</p>
    ${b.proofAi ? `<p>${aiBadge(b.proofAi.verdict)} ${L('தரகுக் கட்டணப் படம்', 'commission screenshot')}${b.proofAi.extracted?.txnId ? '<br><span class="muted">' + L('பரிவர்த்தனை எண்: ', 'txn: ') + esc(b.proofAi.extracted.txnId) + (b.proofAi.extracted.amount ? ' · ₹' + esc(b.proofAi.extracted.amount) : '') + '</span>' : ''}</p>` : ''}
    ${b.proofImg ? `<img class="doc" src="${b.proofImg}">` : ''}
    ${odoAiLine(b, 'start')}${odoAiLine(b, 'end')}${b.startPhoto ? `<img class="doc" src="${b.startPhoto}">` : ''}${b.endPhoto ? `<img class="doc" src="${b.endPhoto}">` : ''}
    ${['waiting', 'offered'].includes(b.status) ? `<div class="row"><select id="asg_${b.id}">${s.drivers.filter(d => d.status === 'approved').map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select>
    <button class="assignBtn" data-id="${b.id}">${L('ஓட்டுநரை அமர்த்து', 'Assign')}</button><button class="ghost restartBtn" data-id="${b.id}">${L('மீண்டும் தேடு', 'Restart dispatch')}</button></div>` : ''}
    <div class="row"><button class="ghost bookingOpenBtn" data-id="${b.id}">👁 ${L('விவரம் பார்', 'View detail')}</button>${b.bill ? `<button class="ghost billBtn" data-id="${b.id}">⬇️ ${t('bill')}</button>` : ''}<button class="danger delBookingBtn" data-id="${b.id}">🗑 ${L('நீக்கு', 'Delete')}</button></div></div>`).join('') || `<div class="card"><p class="muted">${adminHistDate ? L('அந்தத் தேதியில் முன்பதிவு இல்லை.', 'No bookings on that date.') : '—'}</p></div>`); }
  if (adminTab === 'commission') { const rechF = (s.recharges || []).filter(r => onHistDay(adminHistDate, r.createdAt));
    const allHist = s.commissionHistory || [];
    const inPeriod = h => { const d = istDay(h.at); if (!d) return adminCommPeriod === 'all';
      const today = istDay(Date.now()), yday = istDay(Date.now() - 86400000), weekAgo = istDay(Date.now() - 6 * 86400000);
      return adminCommPeriod === 'all' ? true : adminCommPeriod === 'today' ? d === today : adminCommPeriod === 'yesterday' ? d === yday : (d >= weekAgo && d <= today); };
    const allHistF = allHist.filter(h => inPeriod(h) && onHistDay(adminHistDate, h.at)
      && (adminCommType === 'all' || h.type === adminCommType)
      && (!adminCommSearch || (h.driverName || '').toLowerCase().include
div>`;
    } else {
      box.innerHTML = `<div class="card"><h3>👥 ${L('வாடிக்கையாளர்கள்', 'Customers')} (${s.customers.length})</h3>
      <p class="muted">${L('சுயவிவரத்தைத் திருத்த வாடிக்கையாளரைத் தட்டுங்கள்.','Tap a customer to edit their profile.')}</p>
      ${s.customers.map(c => `<div class="admin-driver-row"><button type="button" class="admin-driver-main" data-edit-customer="${idAttr(c.id)}">
        <span class="avatar avatar-initial">${esc((c.name || 'C').trim().charAt(0).toUpperCase())}</span>
        <span class="grow"><b>${esc(c.name)}</b>${c.blocked ? ` <span class="pill off">⛔ ${L('தடை','Blocked')}</span>` : ''}<span class="muted">${esc(c.phone)}</span></span>
        <span class="admin-edit-ico">✏️<i>›</i></span></button>
        <a href="${telHref(c.phone)}"><button class="ghost">📞</button></a></div>`).join('') || '<p class="muted">—</p>'}</div>`;
    }
  }
  if (adminTab === 'drivers') {
    const editD = adminEditDriverId ? s.drivers.find(d => String(d.id) === String(adminEditDriverId)) : null;
    const mapEl = $('#map'); if (mapEl) mapEl.style.display = editD ? 'none' : 'block'; // edit view separate: no map above the form
    if (adminEditDriverId && !editD) adminEditDriverId = ''; // driver gone: back to list
    if (editD) { const d = editD;
      box.innerHTML = `<button type="button" class="ghost" id="adpBack">← ${L('பின்','Back')}</button>
      <div class="card admin-edit-card"><h3>👤 ${L('ஓட்டுநர் சுயவிவரம்','Driver profile')} · ${L('திருத்து','Edit')}</h3>
      <div class="row" style="align-items:center">${safeImgSrc(d.photo) ? `<img class="avatar" style="width:56px;height:56px" src="${imgSrcAttr(d.photo)}">` : `<span class="avatar avatar-initial" style="width:56px;height:56px">${esc((d.name||'Y').trim().charAt(0).toUpperCase())}</span>`}
      <div class="grow"><b>${esc(d.name)}</b><br><span class="pill ${d.online ? 'on' : 'off'}">${d.online ? L('இயங்குகிறது','ONLINE') : L('நிறுத்தப்பட்டுள்ளது','OFFLINE')}</span> <span class="pill">${esc(stateLabel(d.status))}</span>${d.rating ? ' ⭐' + num(d.rating) : ''} · 👛 ${money(d.walletBalance ?? 0)}${d.profileUpdatedAt ? `<br><span class="muted">${L('கடைசியாகத் திருத்தியது','Last edited')}: ${fmtDate(d.profileUpdatedAt)}</span>` : ''}</div></div>
      ${onlineDurFull(d)}
      <label>🖼 ${docLabel('profile')} — ${d.photo ? L('படத்தை மாற்று','Change picture') : L('படம் சேர்','Add picture')}</label>${photoField('adpPhoto')}
      <label>🚗 ${L('வாகனப் படம்','Vehicle photo')} — ${d.vehiclePhoto ? L('படத்தை மாற்று','Change picture') : L('படம் சேர்','Add picture')}</label>${safeImgSrc(d.vehiclePhoto) ? `<img class="doc admin-doc-thumb" src="${imgSrcAttr(d.vehiclePhoto)}">` : ''}${photoField('adpVehPhoto')}
      <label>${t('name')}</label><input id="adpName" value="${esc(d.name)}">
      <label>${t('phone')}</label><input id="adpPhone" inputmode="tel" value="${esc(d.phone || '')}">
      <label>${L('புதிய கடவுச்சொல் (மாற்ற வேண்டுமெனில் மட்டும்)','New password (only to change)')}</label><input id="adpPass" type="password" autocomplete="new-password">
      <label>${L('வாகன எண்','Vehicle number')}</label><input id="adpVeh" value="${esc(d.vehicleNo || '')}">
      <label>${L('வாகன மாதிரி','Car model')}</label><input id="adpModel" value="${esc(d.carModel || '')}">
      <label>${L('வாகன வகை','Car type')}</label><select id="adpType">${['Mini','Sedan','SUV'].map(v => `<option value="${v}"${v === d.carType ? ' selected' : ''}>${carTypeLabel(v)}</option>`).join('')}</select>
      <label>${L('நிலை','Status')}</label><select id="adpStatus">${['approved','pending','blocked'].map(v => `<option value="${v}"${v === d.status ? ' selected' : ''}>${stateLabel(v)}</option>`).join('')}</select>
      <div class="row"><button class="green drvStatus" data-id="${idAttr(d.id)}" data-st="approved">${L('ஒப்புதல் கொடு','Approve')}</button>
      <button class="danger drvStatus" data-id="${idAttr(d.id)}" data-st="blocked">${L('தடு','Block')}</button>
      <a href="${telHref(d.phone)}"><button class="ghost">📞 ${esc(d.phone)}</button></a></div>
      ${aiDocHtml(d)}
      ${['licence','rc','permit','insurance','pollution'].map(k => { const doc = (d.docs || {})[k] || {}; const v = d.aiDocs?.docs?.[k]?.verdict;
        return `<label>${docLabel(k)} ${(doc.img || doc.hasImg) ? '✅' : ''}${v ? ' · ' + (v === 'correct' ? '✅' : v === 'wrong' ? '❌' : '⚠️') : ''} — ${(doc.img || doc.hasImg) ? L('படத்தை மாற்று','Change photo') : L('படம் சேர்','Add photo')}</label>${safeImgSrc(doc.img) ? `<img class="doc admin-doc-thumb" src="${imgSrcAttr(doc.img)}">` : ''}${photoField('adDoc_' + k)}<label>${docLabel(k)} ${L('காலாவதி','expiry')}</label><input id="adExp_${k}" type="date" value="${esc(doc.expiry || '')}">`; }).join('')}
      <label>👛 ${L('பணப்பை சரிசெய் (+ சேர் / − குறை, வேண்டுமெனில் மட்டும்)','Wallet adjust (+ add / − deduct, optional)')} · ${L('இருப்பு','Balance')} ${money(d.walletBalance ?? 0)}</label>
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
        <button type="button" class="admin-driver-main" data-edit-driver="${idAttr(d.id)}">
        ${safeImgSrc(d.photo) ? `<img class="avatar" src="${imgSrcAttr(d.photo)}">` : `<span class="avatar avatar-initial">${esc((d.name||'Y').trim().charAt(0).toUpperCase())}</span>`}
        <span class="grow"><b>${esc(d.name)}</b><span class="muted">${esc(d.phone)} · ${esc(d.vehicleNo || '')}${d.carModel ? ' · ' + esc(d.carModel) : ''} (${esc(carTypeLabel(d.carType))})</span>
        <span><span class="pill ${d.online ? 'on' : 'off'}">${d.online ? L('இயங்குகிறது','ONLINE') : L('நிறுத்தப்பட்டுள்ளது','OFFLINE')}</span> <span class="pill">${esc(stateLabel(d.status))}</span>${d.rating ? ' ⭐' + num(d.rating) : ''} · 👛 ${money(d.walletBalance ?? 0)}${d.blocked ? ' · ' + L('பணப்பை 0 — பயணம் வராது','wallet 0 — no orders') : ''}</span>${onlineDurLine(d)}</span>
        <span class="admin-edit-ico">✏️<i>›</i></span></button>
        ${d.online ? `<button type="button" class="admin-locate" data-locate-driver="${idAttr(d.id)}" title="${L('வரைபடத்தில் காட்டு','Show on map')}">📍</button>` : ''}</div>`).join('') || '<p class="muted">—</p>'}</div>` +
      `<div class="card"><h3>${L('ஓட்டுநரைச் சேர்','Add driver')}</h3><label>${t('name')}</label><input id="adName"><label>${t('phone')}</label><input id="adPhone">
       <label>${t('password')}</label><input id="adPass" type="password" autocomplete="new-password">
       <label>${L('வாகன எண்','Vehicle number')}</label><input id="adVeh">
       <label>${L('வாகன மாதிரி','Car model')}</label><input id="adModel">
       <label>${L('வாகன வகை','Car type')}</label><select id="adType">${['Mini','Sedan','SUV'].map(v => `<option value="${v}"${v === 'Sedan' ? ' selected' : ''}>${carTypeLabel(v)}</option>`).join('')}</select>
       <p class="muted">${L('ஆவணங்கள்: உரிமம், RC, permit, insurance, pollution படம் + காலாவதி கொடுத்தால் சரிபார்க்கப்படும். ஆவணம் இல்லாமல் சேர்த்தால் ஒப்புதலுக்கு முன் ஓட்டுநர் சுயவிவரத்தில் சேர்க்க வேண்டும்.','Documents: licence, RC, permit, insurance and pollution photo + expiry are checked. If added without documents, add them in the driver profile before approval.')}</p>
       ${['licence','rc','permit','insurance','pollution'].map(k => `<label>${docLabel(k)} ${L('படம்','photo')}</label>${photoField('adNewDoc_' + k)}<label>${docLabel(k)} ${L('காலாவதி','expiry')}</label><input id="adNewExp_${k}" type="date">`).join('')}
       <button class="big" id="adAdd">${L('சேர்','Add')}</button></div>`;
    }
  }
  if (adminTab === 'bookings' && adminBookingDetailId) {
    const b = s.bookings.find(x => String(x.id) === String(adminBookingDetailId));
    if (!b) adminBookingDetailId = '';
    else {
      const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
      box.innerHTML = `<button class="ghost drv-back" id="bkBack">← ${L('முன்பதிவுகள்', 'Bookings')}</button>
      <div class="card"><p><span class="pill dark">${statusLabel(b.status)}</span> <span class="pill">${tripLabel(b)}</span> <span class="pill">${esc(b.code)}</span></p>
      <p class="route-big">${esc(b.pickup)} → ${esc(b.drop)}</p>
      ${kv(L('வாடிக்கையாளர்', 'Customer'), esc(b.name) + ' · ' + esc(b.phone))}
      ${kv(L('ஓட்டுநர்', 'Driver'), b.driver?.name ? esc(b.driver.name) + ' · ' + esc(b.driver.phone || '') + (b.driver.vehicleNo ? ' · ' + esc(b.driver.vehicleNo) : '') : '—')}
      ${kv('🟢 ' + L('ஏறும் இடம்', 'Pickup point'), esc(b.pickup))}
      ${kv('🔴 ' + L('இறங்கும் இடம்', 'Drop / end point'), esc(b.drop))}
      ${kv(L('தூரம்', 'Distance'), (b.km != null ? num(b.km) : '-') + ' km')}
      ${kv(L('முன்பதிவு நேரம்', 'Booked at'), b.createdAt ? fmtDate(b.createdAt) + ' IST' : '—')}
      ${b.completedAt ? kv(L('முடிந்த நேரம்', 'Completed at'), fmtDate(b.completedAt) + ' IST') : ''}
      ${b.cancelledAt ? kv(L('ரத்து நேரம்', 'Cancelled at'), fmtDate(b.cancelledAt) + ' IST') : ''}
      ${b.rating ? kv(L('மதிப்பீடு', 'Rating'), '⭐' + num(b.rating)) : ''}
      ${b.bill ? kv(L('கட்டணம்', 'Fare'), money(b.bill.distanceFare)) + kv(L('காத்திருப்பு', 'Waiting'), money(b.bill.waitingCharge)) + kv(L('கூடுதல் தூரம்', 'Empty'), money(b.bill.emptyCharge)) + kv(L('சுங்கம் / நிறுத்தம்', 'Toll / parking'), money(b.bill.toll) + ' / ' + money(b.bill.parking)) + kv(L('மொத்தம்', 'TOTAL'), money(b.bill.total)) + kv(L('தரகு', 'Commission'), money(b.bill.commission) + (commissionViaLabel(b) ? ' · ' + commissionViaLabel(b) : '')) + kv(L('ஓட்டுநருக்கு', 'Driver net'), b.bill.driverNet != null ? money(b.bill.driverNet) : '-') + (b.onlinePayment?.gatewayFee != null ? kv(L('Razorpay கட்டணம் (ஓட்டுநர்)', 'Razorpay fee (driver)'), money(b.onlinePayment.gatewayFee)) + kv(L('ஓட்டுநருக்கு (ஆன்லைன்)', 'Driver net (online)'), money(b.onlinePayment.driverNet)) + kv(L('Payout pending', 'Payout pending'), money(b.onlinePayment.payoutPending)) : '') : kv(L('மதிப்பீட்டுக் கட்டணம்', 'Estimated fare'), (b.estFare ?? b.total) != null ? money(b.estFare ?? b.total) : '-')}
      ${b.gpsKm || b.mapKm ? kv('🛰 ' + L('AI துல்லியச் சரிபார்ப்பு (server-உள்ளேயே)', 'AI accuracy check (on-server)'), 'GPS ' + Number(b.gpsKm || 0).toFixed(1) + ' km · ' + L('வரைபடம்', 'map') + ' ' + Number(b.mapKm || 0).toFixed(1) + ' km · ' + L('வேறுபாடு', 'deviation') + ' ' + num(b.gpsDeviationPct) + '% · ' + L('காத்திருப்பு', 'waiting') + ' ' + num(b.gpsWaitMin) + ' min' + (b.fareKmSource === 'odometer' ? ' · 🚗 ' + L('GPS நம்பகமில்லை — கார் தூரமானி km-ல் கட்டணம்', 'GPS unreliable — fare on car odometer km') + ' ' + Number(b.odoKm || 0).toFixed(1) + ' km' : b.gpsFlag ? ' · ⚠️ ' + L('பெரிய வேறுபாடு — வரைபட km-ல் கட்டணம், சரிபாருங்கள்', 'large deviation — fare on map km, please check') : b.gpsReliable ? ' · ✅ GPS km' : ' · ' + L('GPS நம்பகமில்லை — வரைபட km', 'GPS unreliable — map km'))) : ''}
      ${gpsTripHtml(b)}
      
      <div class="row">${b.bill ? `<button class="big yellow" id="bkBill">⬇️ ${L('ரசீது download', 'Download bill')}</button>` : ''}</div></div>
      <div class="card"><h3>✏️ ${L('திருத்து', 'Edit')}</h3>
      <label>${L('ஏறும் இடம்', 'Pickup')}</label><input id="bkPickup" value="${esc(b.pickup)}">
      <label>${L('இறங்கும் இடம்', 'Drop')}</label><input id="bkDrop" value="${esc(b.drop)}">
      <label>${L('தூரம் km', 'Distance km')}</label><input id="bkKm" type="number" step="any" min="0" value="${b.km != null ? num(b.km) : ''}">
      ${b.bill ? `<label>${L('காத்திருப்பு மணி நேரம்', 'Waiting hours')}</label><input id="bkWait" type="number" step="0.5" min="0" value="${num(b.bill.waitingMin) / 60}">
      <div class="row"><div><label>${L('சுங்கம்', 'Toll')} ₹</label><input id="bkToll" type="number" min="0" value="${num(b.bill.toll)}"></div>
      <div><label>${L('வாகன நிறுத்தம்', 'Parking')} ₹</label><input id="bkPark" type="number" min="0" value="${num(b.bill.parking)}"></div></div>
      ${tollParkFlagsHtml('bkTp', b)}
      <p class="muted">${L('சேமித்தால் கட்டணம் மீண்டும் கணக்காகும்; தரகு வித்தியாசம் ஓட்டுநர் பணப்பையில் சரியாகும்.', 'Saving recalculates the fare; the commission difference settles in the driver wallet.')}</p>` : ''}
      <button class="big" id="bkSave">${L('சேமி', 'Save')}</button>
      <button class="danger" id="bkDelete">🗑 ${L('முன்பதிவை நீக்கு', 'Delete booking')}</button></div>`;
    }
  }
  if (adminTab === 'bookings' && !adminBookingDetailId) { const bkF = s.bookings.filter(b => onHistDay(adminHistDate, b.completedAt || b.cancelledAt || b.createdAt));
    const bkDone = bkF.filter(b => b.status === 'completed');
    box.innerHTML = `<div class="card"><h3>📋 ${L('முன்பதிவுகள்', 'Bookings')}</h3>${histFilterHtml(adminHistDate, 'admin-hist-input')}
    <div class="stat-grid"><div class="stat"><b>${bkDone.length}</b><span>${adminHistDate ? L('அன்றைய பயணங்கள்', "That day's trips") : L('முடிந்த பயணங்கள்', 'Completed trips')}</span></div>
    <div class="stat"><b>${money(bkDone.reduce((a, b) => a + num(b.bill?.total), 0))}</b><span>${L('வருவாய்', 'Revenue')}</span></div>
    <div class="stat"><b>${money(bkDone.reduce((a, b) => a + num(b.bill?.commission), 0))}</b><span>${L('மொத்த தரகு', 'Total commission')}</span></div></div></div>` +
    (bkF.map(b => `<div class="card booking-card" data-booking-open="${idAttr(b.id)}" role="button" tabindex="0">
    <p><span class="pill dark">${statusLabel(b.status)}</span> <span class="pill">${tripLabel(b)}</span></p><p class="route-big">${esc(b.pickup)} → ${esc(b.drop)}</p>
    <p class="muted">${histDate('பயணத் தேதி', 'Trip date', b.completedAt || b.cancelledAt || b.createdAt)}${b.driver?.name ? ' · 🧑‍✈️ ' + esc(b.driver.name) : ''}</p><p class="muted">${esc(b.name)} · ${esc(b.phone)} · ${L('குறியீடு', 'code')} ${esc(b.code)}
    ${b.status === 'cancelled' ? `<br>❌ ${L('வாடிக்கையாளர் ரத்து செய்தார்', 'Cancelled by customer')}${b.cancelledAt ? ' · ' + fmtDate(b.cancelledAt) : ''}` : ''}${b.bill ? `<br>${money(b.bill.total)} · ${L('கட்டணம்', 'fare')} ${money(b.bill.distanceFare)} · ${L('காத்திருப்பு', 'waiting')} ${money(b.bill.waitingCharge)} · ${L('கூடுதல் தூரம்', 'empty')} ${money(b.bill.emptyCharge || 0)} · ${L('சுங்கம்', 'toll')} ${money(b.bill.toll)} · ${L('நிறுத்தம்', 'parking')} ${money(b.bill.parking)} (${L('தரகு', 'commission')} ${money(b.bill.commission)} ${commissionViaLabel(b) || (b.commissionPaid ? L('செலுத்தப்பட்டது', 'paid') : L('நிலுவை', 'due'))})` : ''} ${b.rating ? '⭐' + num(b.rating) : ''}${emptyLine(b) ? '<br>' + emptyLine(b) : ''}</p>
    ${safeImgSrc(b.startPhoto) ? `<img class="doc" src="${imgSrcAttr(b.startPhoto)}">` : ''}${safeImgSrc(b.endPhoto) ? `<img class="doc" src="${imgSrcAttr(b.endPhoto)}">` : ''}
    ${['waiting', 'offered'].includes(b.status) ? `<div class="row"><select id="asg_${idAttr(b.id)}">${s.drivers.filter(d => d.status === 'approved').map(d => `<option value="${idAttr(d.id)}">${esc(d.name)}</option>`).join('')}</select>
    <button class="assignBtn" data-id="${idAttr(b.id)}">${L('ஓட்டுநரை அமர்த்து', 'Assign')}</button><button class="ghost restartBtn" data-id="${idAttr(b.id)}">${L('மீண்டும் தேடு', 'Restart dispatch')}</button></div>` : ''}
    <div class="row"><button class="ghost bookingOpenBtn" data-id="${idAttr(b.id)}">👁 ${L('விவரம் பார்', 'View detail')}</button>${b.bill ? `<button class="ghost billBtn" data-id="${idAttr(b.id)}">⬇️ ${t('bill')}</button>` : ''}<button class="danger delBookingBtn" data-id="${idAttr(b.id)}">🗑 ${L('நீக்கு', 'Delete')}</button></div></div>`).join('') || `<div class="card"><p class="muted">${adminHistDate ? L('அந்தத் தேதியில் முன்பதிவு இல்லை.', 'No bookings on that date.') : '—'}</p></div>`); }
  if (adminTab === 'commission') {
    const allHist = s.commissionHistory || [];
    const inPeriod = h => { const d = istDay(h.at); if (!d) return adminCommPeriod === 'all';
      const today = istDay(Date.now()), yday = istDay(Date.now() - 86400000), weekAgo = istDay(Date.now() - 6 * 86400000);
      return adminCommPeriod === 'all' ? true : adminCommPeriod === 'today' ? d === today : adminCommPeriod === 'yesterday' ? d === yday : (d >= weekAgo && d <= today); };
    const allHistF = allHist.filter(h => inPeriod(h) && onHistDay(adminHistDate, h.at)
      && (adminCommType === 'all' || h.type === adminCommType)
      && (!adminCommSearch || (h.driverName || '').toLowerCase().includes(adminCommSearch.toLowerCase())
          || (h.code || '').toLowerCase().includes(adminCommSearch.toLowerCase())
          || (h.pickup || '').toLowerCase().includes(adminCommSearch.toLowerCase())
          || (h.drop || '').toLowerCase().includes(adminCommSearch.toLowerCase())));
    const commNet = list => list.filter(h => h.type === 'commission').reduce((a, h) => a + (h.commission != null ? num(h.commission) : Math.abs(num(h.amount))), 0) - list.filter(h => h.type === 'commission_refund' && h.commissionVia !== 'online-split').reduce((a, h) => a + Math.abs(num(h.amount)), 0); // final53: online-split commission still earned; only wallet part refunded
    const rechTot = list => list.filter(h => (h.type === 'recharge' || h.type === 'adjust') && num(h.amount) > 0).reduce((a, h) => a + num(h.amount), 0);
    const todayH = allHist.filter(h => onHistDay(istDay(Date.now()), h.at));
    const ydayH = allHist.filter(h => onHistDay(istDay(Date.now() - 86400000), h.at));
    const weekH = allHist.filter(h => { const d = istDay(h.at); return d >= istDay(Date.now() - 6 * 86400000) && d <= istDay(Date.now()); });
    const curPct = Number.isFinite(Number(s.settings.commissionPct)) && s.settings.commissionPct != null ? Number(s.settings.commissionPct) : 5; // numeric only into value/text
    const periodBtns = [['today', L('இன்று', 'Today')], ['yesterday', L('நேற்று', 'Yesterday')], ['week', L('இந்த வாரம்', 'This week')], ['all', L('எல்லாம்', 'All')]];
    const typeBtns = [['all', L('எல்லாம்', 'All')], ['commission', L('தரகு', 'Commission')], ['commission_refund', L('திரும்ப வந்தது', 'Refund')], ['recharge', L('நிரப்பல்', 'Recharge')], ['adjust', L('சரிசெய்தது', 'Adjustment')]];
    const driverCards = s.drivers.map(d => { const dh = allHist.filter(h => String(h.driverId) === String(d.id) && inPeriod(h));
      return { d, comm: commNet(dh), rech: rechTot(dh), trips: dh.filter(h => h.type === 'commission').length }; })
      .sort((a, b) => b.comm - a.comm);
    const commEntryHtml = h => {
      const title = h.type === 'commission' && h.commissionVia === 'online-split' ? '💸 ' + L('தரகு (ஆன்லைன் பிரிவு)', 'Commission (online split)')
        : h.
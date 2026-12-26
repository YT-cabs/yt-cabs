ype="number" placeholder="+500 / -100"><input id="adpWalletNote" placeholder="${L('குறிப்பு','note')}"></div>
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
        ${d.photo ? `<img class="avatar" src="${esc(d.photo)}">` : `<span class="avatar avatar-initial">${esc((d.name||'Y').trim().charAt(0).toUpperCase())}</span>`}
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
      ${b.bill ? kv(L('கட்டணம்', 'Fare'), '₹' + b.bill.distanceFare) + kv(L('காத்திருப்பு', 'Waiting'), '₹' + b.bill.waitingCharge) + kv(L('கூடுதல் தூரம்', 'Empty'), '₹' + (b.bill.emptyCharge || 0)) + kv(L('சுங்கம் / நிறுத்தம்', 'Toll / parking'), '₹' + b.bill.toll + ' / ₹' + b.bill.parking) + kv(L('மொத்தம்', 'TOTAL'), '₹' + b.bill.total) + kv(L('தரகு', 'Commission'), '₹' + b.bill.commission + (commissionViaLabel(b) ? ' · ' + commissionViaLabel(b) : '')) + kv(L('ஓட்டுநருக்கு', 'Driver net'), '₹' + (b.bill.driverNet ?? '-')) + (b.onlinePayment?.gatewayFee != null ? kv(L('Razorpay கட்டணம் (ஓட்டுநர்)', 'Razorpay fee (driver)'), '₹' + Number(b.onlinePayment.gatewayFee).toFixed(2)) + kv(L('ஓட்டுநருக்கு (ஆன்லைன்)', 'Driver net (online)'), '₹' + Number(b.onlinePayment.driverNet).toFixed(2)) + kv(L('Payout pending', 'Payout pending'), '₹' + Number(b.onlinePayment.payoutPending).toFixed(2)) : '') : kv(L('மதிப்பீட்டுக் கட்டணம்', 'Estimated fare'), '₹' + (b.estFare ?? b.total ?? '-'))}
      ${b.gpsKm || b.mapKm ? kv('🛰 ' + L('AI துல்லியச் சரிபார்ப்பு (server-உள்ளேயே)', 'AI accuracy check (on-server)'), 'GPS ' + Number(b.gpsKm || 0).toFixed(1) + ' km · ' + L('வரைபடம்', 'map') + ' ' + Number(b.mapKm || 0).toFixed(1) + ' km · ' + L('வேறுபாடு', 'deviation') + ' ' + (b.gpsDeviationPct || 0) + '% · ' + L('காத்திருப்பு', 'waiting') + ' ' + (b.gpsWaitMin || 0) + ' min' + (b.fareKmSource === 'odometer' ? ' · 🚗 ' + L('GPS நம்பகமில்லை — கார் தூரமானி km-ல் கட்டணம்', 'GPS unreliable — fare on car odometer km') + ' ' + Number(b.odoKm || 0).toFixed(1) + ' km' : b.gpsFlag ? ' · ⚠️ ' + L('பெரிய வேறுபாடு — வரைபட km-ல் கட்டணம், சரிபாருங்கள்', 'large deviation — fare on map km, please check') : b.gpsReliable ? ' · ✅ GPS km' : ' · ' + L('GPS நம்பகமில்லை — வரைபட km', 'GPS unreliable — map km'))) : ''}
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
    ${b.status === 'cancelled' ? `<br>❌ ${L('வாடிக்கையாளர் ரத்து செய்தார்', 'Cancelled by customer')}${b.cancelledAt ? ' · ' + fmtDate(b.cancelledAt) : ''}` : ''}${b.bill ? `<br>₹${b.bill.total} · ${L('கட்டணம்', 'fare')} ₹${b.bill.distanceFare} · ${L('காத்திருப்பு', 'waiting')} ₹${b.bill.waitingCharge} · ${L('கூடுதல் தூரம்', 'empty')} ₹${b.bill.emptyCharge || 0} · ${L('சுங்கம்', 'toll')} ₹${b.bill.toll} · ${L('நிறுத்தம்', 'parking')} ₹${b.bill.parking} (${L('தரகு', 'commission')} ₹${b.bill.commission} ${commissionViaLabel(b) || (b.commissionPaid ? L('செலுத்தப்பட்டது', 'paid') : L('நிலுவை', 'due'))})` : ''} ${b.rating ? '⭐' + b.rating : ''}${emptyLine(b) ? '<br>' + emptyLine(b) : ''}</p>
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
      && (!adminCommSearch || (h.driverName || '').toLowerCase().includes(adminCommSearch.toLowerCase())
          || (h.code || '').toLowerCase().includes(adminCommSearch.toLowerCase())
          || (h.pickup || '').toLowerCase().includes(adminCommSearch.toLowerCase())
          || (h.drop || '').toLowerCase().includes(adminCommSearch.toLowerCase())));
    const commNet = list => list.filter(h => h.type === 'commission').reduce((a, h) => a + (h.commission ?? Math.abs(h.amount || 0)), 0) - list.filter(h => h.type === 'commission_refund' && h.commissionVia !== 'online-split').reduce((a, h) => a + Math.abs(h.amount || 0), 0); // final53: online-split commission still earned; only wallet part refunded
    const rechTot = list => list.filter(h => (h.type === 'recharge' || h.type === 'adjust') && h.amount > 0).reduce((a, h) => a + h.amount, 0);
    const todayH = allHist.filter(h => onHistDay(istDay(Date.now()), h.at));
    const ydayH = allHist.filter(h => onHistDay(istDay(Date.now() - 86400000), h.at));
    const weekH = allHist.filter(h => { const d = istDay(h.at); return d >= istDay(Date.now() - 6 * 86400000) && d <= istDay(Date.now()); });
    const curPct = s.settings.commissionPct ?? 5;
    const periodBtns = [['today', L('இன்று', 'Today')], ['yesterday', L('நேற்று', 'Yesterday')], ['week', L('இந்த வாரம்', 'This week')], ['all', L('எல்லாம்', 'All')]];
    const typeBtns = [['all', L('எல்லாம்', 'All')], ['commission', L('தரகு', 'Commission')], ['commission_refund', L('திரும்ப வந்தது', 'Refund')], ['recharge', L('நிரப்பல்', 'Recharge')], ['adjust', L('சரிசெய்தது', 'Adjustment')]];
    const driverCards = s.drivers.map(d => { const dh = allHist.filter(h => String(h.driverId) === String(d.id) && inPeriod(h));
      return { d, comm: commNet(dh), rech: rechTot(dh), trips: dh.filter(h => h.type === 'commission').length }; })
      .sort((a, b) => b.comm - a.comm);
    const commEntryHtml = h => {
      const title = h.type === 'commission' && h.commissionVia === 'online-split' ? '💸 ' + L('தரகு (ஆன்லைன் பிரிவு)', 'Commission (online split)')
        : h.type === 'commission_refund' && h.commissionVia === 'online-split' ? '↩️ ' + L('பணப்பைத் தரகு திரும்ப வந்தது (ஆன்லைன் கட்டணம்)', 'Wallet commission refunded (online payment)')
        : { commission: '💸 ' + L('தரகு குறைக்கப்பட்டது', 'Commission deducted'), commission_refund: '↩️ ' + L('தரகு திரும்ப வந்தது', 'Commission refunded'), recharge: '👛 ' + L('பணப்பை நிரப்பல்', 'Wallet recharge'), adjust: '🛠 ' + L('நிர்வாகி சரிசெய்தது', 'Admin adjustment') }[h.type] || h.type;
      return `<div class="comm-entry"><p><b>${title}</b> · <b class="${h.amount < 0 ? 'comm-minus' : 'comm-plus'}">${h.amount < 0 ? '−' : '+'}₹${Math.abs(h.amount || 0)}</b>${h.edited ? ` <span class="pill">${L('திருத்தப்பட்டது', 'Edited')} · ${L('முதலில்', 'originally')} ₹${h.originalAmount}</span>` : ''}<br>
      ${esc(h.driverName || '')}${h.code ? ' · ' + esc(h.code) : ''}${h.pickup ? `<br>🟢 ${esc(h.pickup)}<br>🔴 ${esc(h.drop || '')}` : ''}${h.fare != null ? `<br>${L('கட்டணம்', 'Fare')} ₹${h.fare} · ${L('தரகு கணக்கு', 'commission on')} ₹${h.commissionBase ?? '—'} × ${h.commissionPct ?? '—'}%` : ''}${h.txnId ? `<br>${L('பரிவர்த்தனை எண்', 'txn')} ${esc(h.txnId)} · ${esc(stateLabel(h.status || ''))}` : ''}
      <br>${histDate('தேதி', 'Date', h.at)} · ${L('பணப்பை இருப்பு பிறகு', 'wallet balance after')} <b>₹${h.balanceAfter ?? '—'}</b></p>
      ${h.type === 'commission' && h.status === 'ended' ? `<button type="button" class="ghost commEditBtn" data-id="${h.bookingId}" data-amt="${h.commission}">✏️ ${L('தரகைத் திருத்து', 'Edit commission')}</button>` : ''}</div>`;
    };
    box.innerHTML =
    `<div class="card comm-hero"><h3>💸 ${L('தரகு அமைப்பு', 'Commission setting')}</h3>
      <p class="muted">${L('இந்த பெட்டியில் நீங்கள் வைக்கும் % தான் தரகு. பயணம் முடிந்ததும் பணப்பையிலிருந்து குறையும்; customer ஆன்லைனில் செலுத்தினால் தரகு ஆன்லைன் பிரிவில் எடுக்கப்பட்டு பணப்பைத் தரகு திரும்ப வரும் (இரண்டு முறை இல்லை). முதல் 5 km தரகு இல்லை. கட்டணம் + காத்திருப்புக்கு மட்டும் தரகு; சுங்கம் / நிறுத்தம் / கூடுதல் தூரத்திற்கு இல்லை.',
        'The % you set in this box is the commission. It is deducted from the driver wallet at trip end; if the customer then pays online, commission is taken in the online split and the wallet deduction is refunded (never twice). There is no offer — customers pay the full fare, and commission is exactly the % set here. No commission on the first 5 km. Commission is on fare + waiting only, not toll / parking / empty travel.')}</p>
      <div class="comm-pct-row"><label>${L('தரகு %', 'Commission %')}</label>
      <input id="commPctInput" type="number" step="0.1" min="0" max="50" inputmode="decimal" value="${curPct}">
      <button class="big" id="commPctSave">${L('சேமி', 'Save')}</button></div>
      <p class="comm-example">${L('உதாரணம்', 'Example')}: ${L('கட்டணம்', 'fare')} ₹570 × <b id="commPctExPct">${curPct}%</b> = <b id="commPctExAmt">₹${Math.round(570 * curPct / 100)}</b> ${L('பணப்பையிலிருந்து குறையும்', 'deducted from wallet')}</p>
      <p class="muted">${L('இப்போதைய தரகு', 'Current commission')}: <b>${curPct}%</b> · ${L('மாற்றினால் அடுத்த பயணங்களுக்கு மட்டும் பொருந்தும்; முடிந்த பயணம் மாறாது.', 'A change applies to new trips only; completed trips do not change.')}</p></div>` +
    `<div class="card"><h3>👛 ${L('தரகு மொத்தம்', 'Commission totals')}</h3>
    <div class="stat-grid comm-stats">
      <div class="stat"><b>₹${commNet(todayH)}</b><span>${L('இன்று', 'Today')}</span></div>
      <div class="stat"><b>₹${commNet(ydayH)}</b><span>${L('நேற்று', 'Yesterday')}</span></div>
      <div class="stat"><b>₹${commNet(weekH)}</b><span>${L('இந்த வாரம்', 'This week')}</span></div>
      <div class="stat"><b>₹${commNet(allHist)}</b><span>${L('மொத்தம் (எல்லாம்)', 'All time')}</span></div>
      <div class="stat"><b>₹${rechTot(allHist)}</b><span>${L('மொத்த நிரப்பல்', 'Total recharge')}</span></div>
      <div class="stat"><b>₹${s.drivers.reduce((a, d) => a + (d.walletBalance || 0), 0)}</b><span>${L('பணப்பை இருப்பு மொத்தம்', 'Wallet balances total')}</span></div>
    </div>
    <div class="row comm-chips">${periodBtns.map(([k, l]) => `<button type="button" class="${adminCommPeriod === k ? '' : 'ghost'} commPeriodBtn" data-period="${k}">${l}</button>`).join('')}</div>
    <div class="row comm-chips">${typeBtns.map(([k, l]) => `<button type="button" class="${adminCommType === k ? '' : 'ghost'} commTypeBtn" data-type="${k}">${l}</button>`).join('')}</div>
    ${histFilterHtml(adminHistDate, 'admin-hist-input')}
    <label>🔍 ${L('தேடு — ஓட்டுநர் / பயணம் / இடம்', 'Search — driver / trip / place')}</label>
    <input id="adminCommSearch" value="${esc(adminCommSearch)}" placeholder="${L('ஓட்டுநர் பெயர்', 'Driver name')}">
    <p><b>${L('தேர்ந்தவற்றின் மொத்தம்', 'Filtered total')}:</b> ${L('தரகு', 'commission')} <b>₹${commNet(allHistF)}</b> · ${L('நிரப்பல்', 'recharge')} <b>₹${rechTot(allHistF)}</b> · ${allHistF.length} ${L('பதிவுகள்', 'entries')}</p></div>` +
    `<div class="card"><h3>🧑‍✈️ ${L('ஓட்டுநர் வாரியாக', 'Per driver')} <span class="muted">(${periodBtns.find(x => x[0] === adminCommPeriod)?.[1] || ''})</span></h3>
    ${driverCards.length ? `<div class="comm-driver-grid">${driverCards.map(({ d, comm, rech, trips }) => `
      <button type="button" class="comm-driver-card" data-comm-driver="${esc(d.name)}">
      ${d.photo ? `<img class="avatar" src="${esc(d.photo)}">` : `<span class="avatar avatar-initial">${esc((d.name || 'Y').trim().charAt(0).toUpperCase())}</span>`}
      <b>${esc(d.name)}</b><span class="muted">${esc(d.vehicleNo || '')}</span>
      <span>${L('தரகு', 'Commission')} <b>₹${comm}</b> · ${trips} ${L('பயணம்', 'trips')}</span>
      <span>${L('நிரப்பல்', 'Recharge')} ₹${rech}</span>
      <span>👛 ${L('இருப்பு', 'Balance')} <b>₹${d.walletBalance ?? 0}</b>${(d.walletBalance ?? 0) <= 0 ? ` <span class="pill off"
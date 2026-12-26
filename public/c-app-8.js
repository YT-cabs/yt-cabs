 a + (b.bill?.total || 0), 0);
  const commissionTotal = doneF.reduce((a, b) => a + (b.bill?.commission || 0), 0);
  const netTotal = doneF.reduce((a, b) => a + (b.bill?.driverNet ?? ((b.bill?.total || 0) - (b.bill?.commission || 0))), 0);
  const kmTotal = doneF.reduce((a, b) => a + Number(b.bill?.km || b.km || 0), 0);
  const tripDetail = tripDetailId ? [...doneAll, ...cancAll].find(b => String(b.id) === String(tripDetailId)) : null;
  box.innerHTML = `<div class="grab"></div>
  ${s.__cached ? `<p class="muted" style="text-align:center;margin:2px 0">🔄 ${L('புதுப்பிக்கிறது…', 'Updating…')}</p>` : ''}
  <div class="top-row"><button class="burger" id="drvBurger" aria-label="Menu">☰</button>
    <div class="grow"><b style="font-size:16.5px">${esc(s.me.name)}</b><div class="muted" style="font-size:13px">${esc(s.me.vehicleNo || '')}${s.me.carModel ? ' · ' + esc(s.me.carModel) : ''}</div></div>
    ${driverOnlinePill(s.me)}</div>
  ${active ? '' : `<div class="online-hero${s.me.online ? ' is-online' : ''}">
    <div class="state-ico">${s.me.online ? '🚕' : '💤'}</div>
    <h2>${s.me.online ? L('பயணத்திற்குத் தயார்', 'Ready for trips') : L('நீங்கள் ஆஃப்லைனில் உள்ளீர்கள்', "You're offline")}</h2>
    <p class="muted">${s.me.online ? L('அருகில் பயணம் வந்தால் உடனே ஒலிக்கும்.', 'New trips near you will ring here.') : L('பயணம் பெற ஆன்லைனில் வாருங்கள்.', 'Go online to start receiving trips.')}</p>
    ${s.me.blocked ? `<div class="blocked-note">⚠️ ${L('பணப்பை இருப்பு 0 — நிரப்பினால்தான் பயணம் வரும்.', 'Wallet balance is 0 — recharge to get orders.')}<button id="openWalletBtn">👛 ${L('பணப்பையை நிரப்பு', 'Recharge wallet')}</button></div>` : ''}
    ${s.me.online
      ? `<button class="big danger" id="goOffline">🔴 ${L('ஆஃப்லைன் செல்', 'Go OFFLINE')}</button>`
      : `<button class="big green" id="goOnline">🟢 ${L('ஆன்லைன் செல்', 'Go ONLINE')}</button>`}
    ${s.me.online ? `<p class="muted" id="svcDiag">${esc(driverServiceDiag() || L('🔔 Alert service: APK update செய்யுங்கள் (v4.9)', '🔔 Alert service: update APK to v4.9'))}</p>` : ''}
    <p class="muted" id="gpsMsg">${s.me.online ? '📍 ' + L('GPS இயங்குகிறது — வரைபடத்தில் உடனே தெரிவீர்கள்.', 'GPS is on — you show on the map immediately.') : ''}</p>
  </div>`}
  ${offer ? `<div class="card"><h3>🔔 ${L('புதிய பயணம்!', 'New order!')} ${offer.offerDistKm ?? ''} km · ${L('வரும் நேரம் சுமார்', 'ETA')} ${offer.etaMin ?? ''} ${L('நிமிடம்', 'min')}</h3>
    <p><span class="pill">${tripLabel(offer)}</span> ${esc(offer.pickup)} → ${esc(offer.drop)}<br>${esc(offer.name)} · ${esc(offer.phone)} ${offer.estFare ? '· ~₹' + offer.estFare : ''}${offer.offerEmptyKm != null ? `<br>${L('ஏறும் இடத்திற்கு வரும் தூரம்', 'Pickup empty')} ${Number(offer.offerEmptyKm).toFixed(1)} km · ${L('கூடுதல் கட்டணம்', 'empty charge')} ₹${offer.offerEmptyCharge || 0} (${L('முதல்', 'first')} ${settings.emptyFreeKm ?? 2} km ${L('இலவசம்', 'free')})` : ''}</p>
    ${offer.pickupLat != null ? `<div class="row"><button class="ghost" id="offerMapBtn">🗺 ${L('ஏறும் இடத்தை வரைபடத்தில் பார்', 'Pickup on map')}</button><a href="https://www.google.com/maps/dir/?api=1&destination=${offer.pickupLat},${offer.pickupLng}&travelmode=driving" target="_blank" rel="noopener"><button class="ghost">🧭 ${L('வழி காட்டு', 'Navigate')}</button></a></div>` : ''}
    <div class="row"><button class="green" id="acceptBtn">${L('ஏற்றுக்கொள்', 'Accept')}</button><button class="danger" id="rejectBtn">${L('வேண்டாம்', 'Reject')}</button></div></div>` : ''}
  ${active ? `<div class="card active-trip"><p><span class="pill dark">${esc(statusLabel(active.status))}</span> <span class="pill">${tripLabel(active)}</span></p><p class="route-big">🟢 ${L('ஏறும் இடம் (Pickup)', 'Pickup point')}: ${esc(active.pickup)}<br>🔴 ${L('இறங்கும் இடம் (Drop)', 'Drop / end point')}: ${esc(active.drop)}</p>
    <p>${esc(active.name)} · <a href="tel:${esc(active.phone)}">${esc(active.phone)}</a></p>
    <p class="muted" id="drvEta"></p>
    <div class="row"><button class="ghost" id="drvMapBtn">🗺 ${L('வரைபடத்தில் பார்', 'View on map')}</button>${active.pickupLat != null ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${active.pickupLat},${active.pickupLng}&travelmode=driving" target="_blank" rel="noopener"><button class="green">🧭 ${L('ஏறும் இடத்திற்கு வழி', 'Navigate to pickup')}</button></a>` : ''}${active.dropLat != null ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${active.dropLat},${active.dropLng}&travelmode=driving" target="_blank" rel="noopener"><button class="ghost">🧭 ${L('இறங்கும் இடத்திற்கு வழி', 'Navigate to drop')}</button></a>` : ''}</div>
    ${emptyLine(active) ? `<p>${emptyLine(active)}</p>` : ''}
    ${active.status === 'accepted' ? `<p><b>${L('வாடிக்கையாளர் இடத்திற்குச் செல்லுங்கள். அடைந்ததும் கீழே அழுத்துங்கள்.', 'Go to the customer location. Tap below when you reach.')}</b></p><button class="big green" id="reachedBtn">📍 ${L('வந்துவிட்டேன்', 'Reached')}</button><p class="muted" id="odoMsg"></p>`
    : (active.status === 'reached' || active.status === 'odo_saved') ? `<p><b>✅ ${L('வந்துவிட்டீர்கள். கார் தூரமானி தொடக்க எண்ணைப் போடுங்கள், பிறகு வாடிக்கையாளர் குறியீட்டைப் போட்டு பயணத்தைத் தொடங்குங்கள்.', 'You have reached. Enter the car odometer start reading, then the customer code to start.')}</b></p>
    <div class="odo-box"><label>🚗 ${L('கார் தூரமானி — தொடக்க எண் km', 'Car odometer — START km')}</label><input id="odoStartOpt" class="odo-input" type="number" inputmode="decimal" min="0" step="any" autocomplete="off" placeholder="45230" value="${active.startOdo ?? ''}">
    <button type="button" class="big" id="saveStartOdoBtn">💾 ${L('தொடக்க எண்ணைச் சேமி', 'Save start reading')}</button>
    <button type="button" class="ghost" id="skipStartOdoBtn">${L('தூரமானி இல்லாமல் தொடங்கு (Skip)', 'Skip odometer')}</button></div>
    <label>${L('வாடிக்கையாளரின் 4 இலக்கத் தொடக்கக் குறியீடு', "Customer's 4-digit start code")}</label><input id="startPin" class="pin-input" type="tel" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="1234"><p class="muted" id="odoMsg">${active.startOdo != null ? '✅ ' + L('தொடக்க எண் சேமிக்கப்பட்டது', 'Start reading saved') + ': ' + active.startOdo + ' km' : ''}</p><button class="big green" id="startBtn">▶ ${L('பயணத்தைத் தொடங்கு', 'Start Trip')}</button>`
    : `
    <div class="odo-box"><p><b>🚗 ${L('கார் தூரமானி', 'Car odometer')}</b></p>
    <p>${L('தொடக்க எண்', 'Start')}: <b id="odoStartShown">${active.startOdo ?? '—'}</b> km</p>
    <div class="row"><div><label>${L('தொடக்க எண் km', 'Start km')}</label><input id="odoStartOpt" class="odo-input" type="number" inputmode="decimal" min="0" step="any" autocomplete="off" placeholder="45230" value="${active.startOdo ?? ''}"></div>
    <div><label>${L('முடிவு எண் km', 'End km')}</label><input id="odoEndOpt" class="odo-input" type="number" inputmode="decimal" min="0" step="any" autocomplete="off" placeholder="45330"></div></div>
    <p class="odo-km" id="odoKmPreview"></p><p class="muted" id="odoMsg"></p>
    <p class="muted">${L('GPS தூரம் தான் முக்கியம். GPS வேலை செய்யாவிட்டால் தூரமானி km backup ஆகும். எண் போட முடியாவிட்டால் Skip அழுத்துங்கள் — பயணம் முடியும்.', 'GPS km is primary; odometer km is backup if GPS fails. If you cannot enter it, tap Skip — trip will still end.')}</p></div>
    ${gpsTripHtml(active)}
    <p class="muted">${L('GPS காத்திருப்பு தானாகக் கணக்காகும் (5 நிமிடத்திற்கு மேல் நின்றால்). அதிகம் இருந்தால் கீழே போடுங்கள்.', 'GPS waiting is counted automatically (stops over 5 minutes). Enter more below only if extra.')}</p>
    <label>${L('காத்திருப்பு மணி நேரம்', 'Waiting hours')}</label><input id="waitH" type="number" step="0.5" value="0">
    <div class="row"><div><label>${L('சுங்கம்', 'Toll')} ₹</label><input id="toll" type="number" value="0"></div><div><label>${L('வாகன நிறுத்தம்', 'Parking')} ₹</label><input id="park" type="number" value="0"></div></div>
    <button class="big green" id="endBtn">⏹ ${L('பயணத்தை முடி', 'Trip End')}</button><button type="button" class="big" id="skipEndOdoBtn">⏭ ${L('தூரமானி இல்லாமல் முடி (Skip)', 'End without odometer (Skip)')}</button>`}
    <button class="sos" id="dSos">🆘 ${L('அவசரம்', 'SOS')}</button></div>` : ''}
  <div class="drawer-wrap${driverMenuOpen ? ' open' : ''}" id="drvDrawer"><div class="drawer-backdrop" id="drvBackdrop"></div>
  <aside class="drawer driver-drawer" aria-label="Menu">
    <div class="drawer-head">${s.me.photo ? `<img class="avatar" src="${esc(s.me.photo)}">` : `<span class="avatar avatar-initial">${esc((s.me.name || 'Y').trim().charAt(0).toUpperCase())}</span>`}
      <div class="grow"><b>${esc(s.me.name)}</b><span class="muted">${esc(s.me.vehicleNo || '')}${s.me.carType ? ' · ' + esc(carTypeLabel(s.me.carType)) : ''}</span></div>
      <button class="drawer-close" id="drvDrawerClose" aria-label="Close">✕</button></div>
    <nav class="driver-menu" id="drvMenuList" aria-label="Driver menu"${driverMenuSection?' hidden':''}>
      ${[['profile','👤',L('சுயவிவரம்','Profile')],['notifications','🔔',L('அறிவிப்புகள்','Notifications')],['wallet','👛',L('பணப்பை','Wallet')],['trips','🚖',L('பயண வரலாறு','Trip History')],['settings','⚙️',L('அமைப்புகள்','Settings')]].map(([k,ico,label])=>`<button type="button" class="driver-menu-item${driverMenuSection===k?' on':''}" data-menu-section="${k}" aria-expanded="${driverMenuSection===k}"><span class="menu-ico">${ico}</span><span class="menu-label-text">${label}</span>${k==='wallet'?`<b>₹${(s.wallet||{}).balance ?? s.me.walletBalance ?? 0}</b>`:k==='notifications'&&notifUnread()>0?`<b class="notif-badge">${notifUnread()}</b>`:''}<i>›</i></button>`).join('')}
    </nav>
    <section class="driver-section" data-menu-panel="profile"${driverMenuSection==='profile'?'':' hidden'}><button type="button" class="ghost drv-back">← ${L('பின்','Back')}</button>
      <div class="card profile-card"><h3>👤 ${L('சுயவிவரம்','Profile')} · ${L('திருத்து','Edit')}</h3>
      <div class="kv"><span>${L('நிலை','Status')}</span><b>${s.me.online?L('இயங்குகிறது','ONLINE'):L('நிறுத்தம்','OFFLINE')}${s.me.rating?' · ⭐'+s.me.rating:''}</b></div>
      ${onlineDurFull(s.me)}
      <label>🖼 ${docLabel('profile')} — ${s.me.photo ? L('படத்தை மாற்று','Change picture') : L('படம் சேர்','Add picture')}</label>
      <div class="row" style="align-items:center">${s.me.photo ? `<img class="avatar" style="width:56px;height:56px" src="${esc(s.me.photo)}">` : `<span class="avatar avatar-initial" style="width:56px;height:56px">${esc((s.me.name||'Y').trim().charAt(0).toUpperCase())}</span>`}<span class="muted">${s.me.photo ? L('இப்போது உள்ள படம். புது படம் தேர்ந்தால் மாறும்.','Current picture. Pick a new one to change it.') : L('இன்னும் படம் இல்லை — கீழே சேருங்கள்.','No picture yet — add one below.')}</span></div>
      ${photoField('pphoto')}
      <label>🚗 ${L('வாகனப் படம்', 'Vehicle photo')} — ${s.me.vehiclePhoto ? L('படத்தை மாற்று','Change picture') : L('படம் சேர்','Add picture')}</label>
      <div class="row" style="align-items:center">${s.me.vehiclePhoto ? `<img class="avatar" style="width:56px;height:56px" src="${esc(s.me.vehiclePhoto)}">` : `<span class="avatar avatar-initial" style="width:56px;height:56px">🚗</span>`}<span class="muted">${s.me.vehiclePhoto ? L('இப்போது உள்ள வாகனப் படம்.','Current vehicle picture.') : L('இன்னும் வாகனப் படம் இல்லை — கீழே சேருங்கள்.','No vehicle picture yet — add one below.')}</span></div>
      ${photoField('pvehPhoto')}
      <label>${t('name')}</label><input id="pName" value="${esc(s.me.name)}">
      <label>${t('phone')}</label><input id="pPhone" inputmode="tel" value="${esc(s.me.phone||'')}">
      <label>${L('புதிய கடவுச்சொல் (மாற்ற வேண்டுமெனில் மட்டும்)','New password (only to change)')}</label><input id="pPass" type="password" autocomplete="new-password">
      <label>${L('வாகன எண்','Vehicle number')}</label><input id="pVeh" value="${esc(s.me.vehicleNo||'')}">
      <label>${L('வாகன மாதிரி','Car model')}</label><input id="pModel" value="${esc(s.me.carModel||'')}">
      <label>${L('வாகன வகை','Car type')}</label><select id="pType">${['Mini','Sedan','SUV'].map(v=>`<option value="${v}"${v===s.me.carType?' selected':''}>${carTypeLabel(v)}</option>`).join('')}</select>
      ${['licence','rc','permit','insurance','pollution'].map(k=>{const doc=(s.me.docs||{})[k]||{};const v=s.me.aiDocs?.docs?.[k]?.verdict;return `<label>${docLabel(k)} ${doc.hasImg?'✅':''}${v?' · '+(v==='correct'?'✅':v==='wrong'?'❌':'⚠️'):''}</label>${photoField('pdoc_'+k)}<label>${docLabel(k)} ${L('காலாவதி','expiry')}</label><input id="pexp_${k}" type="date" value="${esc(doc.expiry||'')}">`;}).join('')}
      <button class="big" id="profileSaveBtn">💾 ${L('சேமி','Save profile')}</button>
      ${s.customerOnlinePayEnabled ? `<hr><h3>🏦 ${L('வங்கிக் கணக்கு — ஆன்லைன் கட்டணம் உங்கள் கணக்கிற்கு வர','Bank account — online trip payment to your account')}</h3>
      ${s.payout?.linked ? `<p><b>${L('✅ வங்கிக் கணக்கு இணைக்கப்பட்டது','✅ Bank account linked')}</b> · ****${esc(s.payout.bankLast4 || '')} · ${esc(s.payout.ifsc || '')}</p><p class="muted">${L('மாற்ற வேண்டுமெனில் புது விவரம் போட்டுச் சேமியுங்கள்.','To change it, enter new details and save.')}</p>` : `<p class="muted">${L('வாடிக்கையாளர் ஆன்லைனில் செலுத்தினால் தொகை நேரடியாக உங்கள் வங்கிக் கணக்கிற்கு வரும். பணப் பயணத்திற்குப் பணப்பை அப்படியே.','When a customer pays online, the amount goes straight to your bank account. Cash trips still use the wallet.')}</p>`}
      <label>${L('வங்கிக் கணக்கில் உள்ள பெயர்','Name on bank account')}</label><input id="payName" autocomplete="name" value="${esc(s.payout?.beneficiaryName || s.me.name || '')}">
      <label>${L('வங்கிக் கணக்கு எண்','Bank account number')}</label><input id="payAcct" inputmode="numeric" autocomplete="off">
      <label>${L('வங்கிக் கணக்கு எண்ணை மீண்டும் போடுங்கள்','Re-enter bank account number')}</label><input id="payAcct2" inputmode="numeric" autocomplete="off">
      <label>IFSC</label><input id="payIfsc" autocomplete="off" style="text-transform:uppercase" value="${esc(s.payout?.ifsc || '')}">
      <label>${L('மின்னஞ்சல் (வேண்டுமெனில் மட்டும்)','Email (optional)')}</label><input id="payEmail" type="email" autocomplete="email">
      <label class="row" style="align-items:flex-start;gap:8px"><input type="checkbox" id="payTnc" style="width:auto;margin-top:4px"><span>${L('என் வங்கி விவரத்தைக் கட்டண நிறுவனத்திடம் கொடுக்கவும் விதிகளையும் ஏற்கிறேன்.','I agree to share my bank details with the payment company and accept its terms.')}</span></label>
      <button class="big" id="payoutSaveBtn">🏦 ${L('வங்கிக் கணக்கைச் சேமி','Save bank account')}</button>
      <p class="muted" id="payoutMsg">${L('கணக்கு எண் இங்கே சேமிக்கப்படாது; கட்டண நிறுவனத்திற்கு மட்டும் அனுப்பப்படும். யாரிடமும் அரட்டையில் சொல்லாதீர்கள்.','Account number is not stored here; it is sent only to the payment company. Never share it in chat.')}</p>` : ''}
      <p class="muted" id="profileMsg">${L('ஆவணம் மாறினால் மீண்டும் சரிபார்க்கப்படும்; நிர்வாகிக்கும் தெரியும்.','Changed documents are re-checked; Admin sees the update.')}</p></div>
    </section>
    <div class="driver-section" data-menu-panel="wallet"${driverMenuSection==='wallet'?'':' hidden'}><button type="button" class="ghost drv-back">← ${L('பின்','Back')}</button>${walletHtml(s)}</div>
    <section class="driver-section" data-menu-panel="trips"${driverMenuSection==='trips'?'':' hidden'}><button type="button" class="ghost drv-back">← ${L('பின்','Back')}</button>
    <h3>🚖 ${L('பயண வரலாறு','Trip History')}</h3>
    ${tripDetail ? `<div class="card">
      <button type="button" class="ghost" id="tripDetailBack">← ${L('பயணப் பட்டியல்','Trip list')}</button>
      <p><span class="pill">${tripLabel(tripDetail)}</span> <span class="pill">${tripDetail.bill ? L('முடிந்தது','Completed') : L('ரத்து','Cancelled')}</span>${tripDetail.rating ? ' ⭐' + tripDetail.rating : ''}</p>
      <p>🟢 <b>${L('ஏறும் இடம் (Pickup)','Pickup point')}:</b> ${esc(tripDetail.pickup)}<br>🔴 <b>${L('இறங்கும் இடம் (Drop)','Drop / end point')}:</b> ${esc(tripDetail.drop)}</p>
      <p class="muted">${histDate('பயணத் தேதி','Trip date', tripDetail.completedAt || tripDetail.cancelledAt || tripDetail.createdAt)} IST<br>
      ${esc(tripDetail.name || '')}</p>
      ${tripDetail.bill ? `<p>${tripDetail.bill.km} km${tripDetail.bill.gpsKm ? ' · 🛰 GPS ' + Number(tripDetail.bill.gpsKm).toFixed(1) + ' km' : ''} · ${L('கட்டணம்','fare')} ₹${tripDetail.bill.distanceFare} · ${L('காத்திருப்பு','waiting')} ₹${tripDetail.bill.waitingCharge}${tripDetail.bill.waitingMin ? ' (' + tripDetail.bill.waitingMin + ' min)' : ''} · ${L('சுங்கம்','toll')} ₹${tripDetail.bill.toll} · ${L('நிறுத்தம்','parking')} ₹${tripDetail.bill.parking}${tripDetail.bill.discount > 0 ? '<br><span class="offer-line">' + discountLine(tripDetail) + '</span>' : ''}<br>
      <b>${L('மொத்தம்','Total')} ₹${tripDetail.bill.total}</b> · ${L('தரகு','commission')} ₹${tripDetail.bill.commission} · <b>${L('உங்களுக்கு','Your net')} ₹${tripDetail.bill.driverNet ?? (tripDetail.bill.total - tripDetail.bill.commission)}</b></p>` : ''}
      <div class="row"><button type="button" class="ghost" id="tripMapBtn">🗺 ${L('வரைபடத்தில் பார்','View on map')}</button>
      ${tripDetail.bill ? `<button type="button" class="ghost billBtn" data-id="${tripDetail.id}">⬇️ ${t('bill')}</button>` : ''}</div>
    </div>` : `
    <div class="row">${[['today',L('இன்று','Today')],['yesterday',L('நேற்று','Yesterday')],['week',L('இந்த வாரம்','This week')],['all',L('எல்லாம்','All')]].map(([k,l])=>`<button type="button" class="${tripPeriod===k?'':'ghost'} tripPeriodBtn" data-period="${k}">${l}</button>`).join('')}</div>
    <div class="stat-grid" style="grid-template-columns:1fr 1fr 1fr">
      <div class="stat"><b>${doneF.length}</b><span>${L('பயணங்கள்','Trips')}</span></div>
      <div class="stat"><b>${kmTotal.toFixed(1)} km</b><span>${L('மொத்த தூரம்','Total km')}</span></div>
      <div class="stat"><b>₹${earnedTotal}</b><span>${L('மொத்தக் கட்டணம்','Fare total')}</span></div>
      <div class="stat"><b>₹${commissionTotal}</b><span>${L('மொத்த தரகு','Commission total')}</span></div>
      <div class="stat"><b>₹${netTotal}</b><span>${L('உங்களுக்கு (net)','Your net')}</span></div>
      <div class="stat"><b>${cancF.length}</b><span>${L('ரத்து','Cancelled')}</span></div></div>
    <label>🔍 ${L('தேடு (இடம் / வாடிக்கையாளர்)','Search (place / customer)')}</label>
    <input id="tripSearch" value="${esc(tripSearch)}" placeholder="${L('எ.கா. Karur','e.g. Karur')}">
    <label>${L('நிலை','Status')}</label>
    <select id="tripStatus"><option value="all"${tripStatus==='all'?' selected':''}>${L('எல்லாம்','All')}</option><option value="completed"${tripStatus==='completed'?' selected':''}>${L('முடிந்தது','Completed')}</option><option value="cancelled"${tripStatus==='cancelled'?' selected':''}>${L('ரத்து','Cancelled')}</option></select>
    <div class="row"><button type="button" class="ghost" id="stmtCsvBtn">⬇️ ${L('அறிக்கை CSV','Statement CSV')}</button>
    <button type="button" class="ghost" id="stmtPrintBtn">🖨 ${L('அறிக்கை அச்சு / PDF','Statement print / PDF')}</button></div>
  ${cancF.map(b => `<div class="card trip-card" data-trip-id="${b.id}"><p><span class="pill off">❌ ${L('ரத்து செய்யப்பட்டது','Cancelled')}</span> <span class="pill">${tripLabel(b)}</span><br>🟢 ${esc(b.pickup)}<br>🔴 ${esc(b.drop)}</p><p class="muted">${esc(b.name)}</p><p class="muted">${histDate('ரத்து செய்த தேதி','Cancelled date', b.cancelledAt || b.createdAt)}</p></div>`).join('')}
  ${doneF.map(b => `<div class="card trip-card" data-trip-id="${b.id}"><p><span class="pill">${tripLabel(b)}</span> <b>₹${b.bill.total}</b> ${b.rating ? '⭐' + b.rating : ''}<br>🟢 ${esc(b.pickup)}<br>🔴 ${esc(b.drop)}</p>
    <p class="muted">${histDate('பயணத் தேதி','Trip date', b.completedAt || b.startedAt || b.createdAt)}</p>
    <p class="muted">${b.bill.km} km${b.bill.gpsKm ? ' · 🛰 GPS ' + Number(b.bill.gpsKm).toFixed(1) + ' km' : ''} · ${L('கட்டணம்','fare')} ₹${b.bill.distanceFare} · ${L('காத்திருப்பு','waiting')} ₹${b.bill.waitingCharge} · ${L('சுங்க
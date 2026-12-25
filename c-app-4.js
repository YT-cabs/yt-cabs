#pVeh', '#pModel', '#pType', '#pexp_licence', '#pexp_rc', '#pexp_permit', '#pexp_insurance', '#pexp_pollution'];
const DRIVER_FIELDS = ['#odo', '#startPin', '#waitH', '#toll', '#park', '#rechAmt', '#rechTxn', ...PROFILE_FIELDS];
function captureDriverForm() { DRIVER_FIELDS.forEach(sel => { const el = $(sel); if (el) driverFormCache[sel] = el.value; }); }
function driverFormBusy() {
  const a = document.activeElement;
  if (a && a.closest && a.closest('#driverBox,#drvDrawer') && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return true;
  if (DRIVER_FIELDS.some(sel => { const el = $(sel); if (!el || !el.value || ['0'].includes(el.value)) return false; if (sel === '#odo' && driverState?.active?.status === 'odo_saved' && Number(el.value) === Number(driverState.active.startOdo)) return false; return true; })) return true;
  return [...document.querySelectorAll('#driverBox input[type=file], #drvDrawer input[type=file]')].some(el => el.files && el.files.length);
}
function syncBubbleOnline(on) { // Android driver app: bubble only while ONLINE
  try { localStorage.setItem('yt_driver_online', on ? '1' : '0'); } catch {}
  try { if (window.YTCabsApp && YTCabsApp.setDriverOnline) YTCabsApp.setDriverOnline(!!on); } catch {}
}
function drawDriver() {
  captureDriverForm();
  const prevDrawer = document.querySelector('#drvDrawer .drawer');
  const drawerScroll = prevDrawer ? prevDrawer.scrollTop : 0;
  const s = driverState; if (!s) return;
  syncBubbleOnline(!!s.me.online);
  const box = $('#driverBox'); if (!box) return;
  const offer = s.offer, active = s.active;
  if (offer) { lastOfferId = offer.id; startAlert(offer.id); } else { lastOfferId = null; stopAlert(); }
  const doneF = (s.done || []).filter(b => onHistDay(histFilterDate, b.completedAt || b.startedAt || b.createdAt));
  const cancF = (s.cancelled || []).filter(b => onHistDay(histFilterDate, b.cancelledAt || b.createdAt));
  const earnedTotal = doneF.reduce((a, b) => a + (b.bill?.total || 0), 0);
  const commissionTotal = doneF.reduce((a, b) => a + (b.bill?.commission || 0), 0);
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
  </div>`}
  ${offer ? `<div class="card"><h3>🔔 ${L('புதிய பயணம்!', 'New order!')} ${offer.offerDistKm ?? ''} km · ${L('வரும் நேரம் சுமார்', 'ETA')} ${offer.etaMin ?? ''} ${L('நிமிடம்', 'min')}</h3>
    <p><span class="pill">${tripLabel(offer)}</span> ${esc(offer.pickup)} → ${esc(offer.drop)}<br>${esc(offer.name)} · ${esc(offer.phone)} ${offer.estFare ? '· ~₹' + offer.estFare : ''}${offer.offerEmptyKm != null ? `<br>${L('ஏறும் இடத்திற்கு வரும் தூரம்', 'Pickup empty')} ${Number(offer.offerEmptyKm).toFixed(1)} km · ${L('கூடுதல் கட்டணம்', 'empty charge')} ₹${offer.offerEmptyCharge || 0} (${L('முதல்', 'first')} ${settings.emptyFreeKm ?? 2} km ${L('இலவசம்', 'free')})` : ''}</p>
    ${offer.pickupLat != null ? `<div class="row"><button class="ghost" id="offerMapBtn">🗺 ${L('ஏறும் இடத்தை வரைபடத்தில் பார்', 'Pickup on map')}</button><a href="https://www.google.com/maps/dir/?api=1&destination=${offer.pickupLat},${offer.pickupLng}&travelmode=driving" target="_blank" rel="noopener"><button class="ghost">🧭 ${L('வழி காட்டு', 'Navigate')}</button></a></div>` : ''}
    <div class="row"><button class="green" id="acceptBtn">${L('ஏற்றுக்கொள்', 'Accept')}</button><button class="danger" id="rejectBtn">${L('வேண்டாம்', 'Reject')}</button></div></div>` : ''}
  ${active ? `<div class="card active-trip"><p><span class="pill dark">${esc(statusLabel(active.status))}</span> <span class="pill">${tripLabel(active)}</span></p><p class="route-big">${esc(active.pickup)} → ${esc(active.drop)}</p>
    <p>${esc(active.name)} · <a href="tel:${esc(active.phone)}">${esc(active.phone)}</a></p>
    <p class="muted" id="drvEta"></p>
    <div class="row"><button class="ghost" id="drvMapBtn">🗺 ${L('வரைபடத்தில் பார்', 'View on map')}</button>${active.pickupLat != null ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${active.pickupLat},${active.pickupLng}&travelmode=driving" target="_blank" rel="noopener"><button class="green">🧭 ${L('ஏறும் இடத்திற்கு வழி', 'Navigate to pickup')}</button></a>` : ''}${active.dropLat != null ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${active.dropLat},${active.dropLng}&travelmode=driving" target="_blank" rel="noopener"><button class="ghost">🧭 ${L('இறங்கும் இடத்திற்கு வழி', 'Navigate to drop')}</button></a>` : ''}</div>
    ${emptyLine(active) ? `<p>${emptyLine(active)}</p>` : ''}
    ${active.status === 'accepted' ? `<p><b>${L('வாடிக்கையாளர் இடத்திற்குச் செல்லுங்கள். அடைந்ததும் கீழே அழுத்துங்கள்.', 'Go to the customer location. Tap below when you reach.')}</b></p><button class="big green" id="reachedBtn">📍 ${L('வந்துவிட்டேன்', 'Reached')}</button><p class="muted" id="odoMsg"></p>`
    : active.status === 'reached' ? `<p><b>✅ ${L('வந்துவிட்டீர்கள். படி 2: தொடக்கத் தூரமானியைப் போடுங்கள். பயணம் இன்னும் தொடங்கவில்லை.', 'You have reached. Step 2: Enter the starting odometer. Trip has NOT started yet.')}</b></p><label>${L('தொடக்கத் தூரமானி km', 'Starting odometer km')}</label><input id="odo" type="number" inputmode="decimal" min="0" step="any" autocomplete="off" placeholder="45230"><label>📸 ${L('தூரமானிப் படம் (கட்டாயம் — AI எண்ணைச் சரிபார்க்கும்)', 'Odometer photo (required — AI verifies the reading)')}</label>${photoField('odoPhoto')}<button class="big" id="saveOdoBtn">💾 ${L('தூரமானியைச் சேமி', 'Save odometer')}</button><p class="muted" id="odoMsg"></p>`
    : active.status === 'odo_saved' ? `<p><b>${L('தொடக்கத் தூரமானி சேமிக்கப்பட்டது', 'Starting odometer saved')}: ${active.startOdo ?? '-'} km</b></p><p>${L('பயணம் இன்னும் தொடங்கவில்லை. வாடிக்கையாளர் ஏறியதும் கீழே உள்ள பொத்தானை அழுத்துங்கள்.', 'Trip has NOT started yet. When the customer boards, tap the button below.')}</p><label>${L('தொடக்கத் தூரமானி km (மாற்ற வேண்டுமெனில் திருத்துங்கள்)', 'Starting odometer km (edit if wrong)')}</label><input id="odo" type="number" inputmode="decimal" min="0" step="any" autocomplete="off" value="${active.startOdo ?? ''}">${active.startOdoAi ? `<p class="muted">${active.startOdoAi.verdict === 'match' ? '✅ ' + L('AI படத்துடன் எண்ணைச் சரிபார்த்தது', 'AI verified the reading against the photo') : '⚠️ ' + L('AI கிடைக்கவில்லை — நிர்வாகி சரிபார்ப்பார்', 'AI unavailable — Admin will check')}</p>` : ''}<label>📸 ${L('எண்ணை மாற்றினால் புது படம் போட்டு மீண்டும் சேமியுங்கள்', 'To change the reading, add a new photo and save again')}</label>${photoField('odoPhoto')}<button class="ghost" id="saveOdoBtn">💾 ${L('மீண்டும் சேமி (AI சரிபார்க்கும்)', 'Save again (AI verifies)')}</button><label>${L('வாடிக்கையாளரின் 4 இலக்கத் தொடக்கக் குறியீடு', "Customer's 4-digit start code")}</label><input id="startPin" class="pin-input" type="tel" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="1234"><p class="muted" id="odoMsg"></p><button class="big green" id="startBtn">▶ ${L('பயணத்தைத் தொடங்கு', 'Start Trip')}</button>`
    : `
    <p>${L('தொடக்கத் தூரமானி', 'Starting odometer')}: <b>${active.startOdo ?? '-'}</b> km</p>
    <label>${L('முடிவுத் தூரமானி km', 'Ending odometer km')}</label><input id="odo" type="number" inputmode="decimal" min="0" step="any" autocomplete="off" placeholder="45330"><label>📸 ${L('தூரமானிப் படம் (கட்டாயம் — AI எண்ணைச் சரிபார்க்கும்)', 'Odometer photo (required — AI verifies the reading)')}</label>${photoField('odoPhoto')}<p class="muted" id="odoMsg"></p>
    <label>${L('காத்திருப்பு மணி நேரம்', 'Waiting hours')}</label><input id="waitH" type="number" step="0.5" value="0">
    <div class="row"><div><label>${L('சுங்கம்', 'Toll')} ₹</label><input id="toll" type="number" value="0"></div><div><label>${L('வாகன நிறுத்தம்', 'Parking')} ₹</label><input id="park" type="number" value="0"></div></div>
    <button class="big" id="endBtn">⏹ ${L('பயணத்தை முடி', 'Trip End')}</button>`}
    <button class="sos" id="dSos">🆘 ${L('அவசரம்', 'SOS')}</button></div>` : ''}
  ${offer ? `<div class="offer-modal" role="alertdialog"><div class="offer-card"><h2>🔔 ${L('புதிய பயணம்!', 'New order!')}</h2>
    <p><span class="pill">${tripLabel(offer)}</span> <b>${esc(offer.pickup)} → ${esc(offer.drop)}</b></p>
    <p>${esc(offer.name)} · ${esc(offer.phone)}${offer.offerDistKm != null ? ` · ${offer.offerDistKm} km` : ''}${offer.etaMin != null ? ` · ${L('வரும் நேரம் சுமார்', 'ETA ~')}${offer.etaMin} ${L('நிமிடம்', 'min')}` : ''}${offer.estFare ? ' · ~₹' + offer.estFare : ''}</p>
    ${offer.offerEmptyKm != null ? `<p>${L('ஏறும் இடத்திற்கு வரும் தூரம்', 'Pickup empty')} ${Number(offer.offerEmptyKm).toFixed(1)} km · ₹${offer.offerEmptyCharge || 0}</p>` : ''}
    <div class="row"><button class="green big" id="acceptBtn2">✅ ${L('ஏற்றுக்கொள்', 'Accept')}</button><button class="danger big" id="rejectBtn2">❌ ${L('வேண்டாம்', 'Reject')}</button></div>
    ${offer.pickupLat != null ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${offer.pickupLat},${offer.pickupLng}&travelmode=driving" target="_blank" rel="noopener"><button class="ghost big">🧭 ${L('ஏறும் இடத்திற்கு வழி', 'Navigate to pickup')}</button></a>` : ''}
    </div></div>` : ''}
  <div class="drawer-wrap${driverMenuOpen ? ' open' : ''}" id="drvDrawer"><div class="drawer-backdrop" id="drvBackdrop"></div>
  <aside class="drawer driver-drawer" aria-label="Menu">
    <div class="drawer-head">${s.me.photo ? `<img class="avatar" src="${s.me.photo}">` : `<span class="avatar avatar-initial">${esc((s.me.name || 'Y').trim().charAt(0).toUpperCase())}</span>`}
      <div class="grow"><b>${esc(s.me.name)}</b><span class="muted">${esc(s.me.vehicleNo || '')}${s.me.carType ? ' · ' + esc(carTypeLabel(s.me.carType)) : ''}</span></div>
      <button class="drawer-close" id="drvDrawerClose" aria-label="Close">✕</button></div>
    <nav class="driver-menu" id="drvMenuList" aria-label="Driver menu"${driverMenuSection?' hidden':''}>
      ${[['profile','👤',L('சுயவிவரம்','Profile')],['wallet','👛',L('பணப்பை','Wallet')],['trips','🚖',L('பயண வரலாறு','Trip History')],['settings','⚙️',L('அமைப்புகள்','Settings')]].map(([k,ico,label])=>`<button type="button" class="driver-menu-item${driverMenuSection===k?' on':''}" data-menu-section="${k}" aria-expanded="${driverMenuSection===k}"><span>${ico} ${label}</span>${k==='wallet'?`<b>₹${(s.wallet||{}).balance ?? s.me.walletBalance ?? 0}</b>`:''}<i>›</i></button>`).join('')}
    </nav>
    <section class="driver-section" data-menu-panel="profile"${driverMenuSection==='profile'?'':' hidden'}><button type="button" class="ghost drv-back">← ${L('பின்','Back')}</button>
      <div class="card profile-card"><h3>👤 ${L('சுயவிவரம்','Profile')} · ${L('திருத்து','Edit')}</h3>
      <div class="kv"><span>${L('நிலை','Status')}</span><b>${s.me.online?L('இயங்குகிறது','ONLINE'):L('நிறுத்தம்','OFFLINE')}${s.me.rating?' · ⭐'+s.me.rating:''}</b></div>
      ${onlineDurFull(s.me)}
      <label>🖼 ${docLabel('profile')} — ${s.me.photo ? L('படத்தை மாற்று','Change picture') : L('படம் சேர்','Add picture')}</label>
      <div class="row" style="align-items:center">${s.me.photo ? `<img class="avatar" style="width:56px;height:56px" src="${s.me.photo}">` : `<span class="avatar avatar-initial" style="width:56px;height:56px">${esc((s.me.name||'Y').trim().charAt(0).toUpperCase())}</span>`}<span class="muted">${s.me.photo ? L('இப்போது உள்ள படம். புது படம் தேர்ந்தால் மாறும்.','Current picture. Pick a new one to change it.') : L('இன்னும் படம் இல்லை — கீழே சேருங்கள்.','No picture yet — add one below.')}</span></div>
      ${photoField('pphoto')}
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
    ${histFilterHtml(histFilterDate, 'hist-date-input')}
    <div class="stat-grid" style="grid-template-columns:1fr 1fr 1fr">
      <div class="stat"><b>${doneF.length}</b><span>${histFilterDate ? L('அன்றைய பயணங்கள்', "That day's trips") : L('முடிந்த பயணங்கள்', 'Completed trips')}</span></div>
      <div class="stat"><b>₹${earnedTotal}</b><span>${L('மொத்த வருவாய்', 'Total earnings')}</span></div>
      <div class="stat"><b>₹${commissionTotal}</b><span>${L('மொத்த தரகு', 'Total commission')}</span></div></div>
  ${cancF.map(b => `<div class="card"><p><span class="pill off">❌ ${L('வாடிக்கையாளர் ரத்து செய்தார்', 'Cancelled by customer')}</span> <span class="pill">${tripLabel(b)}</span> ${esc(b.pickup)} → ${esc(b.drop)}</p><p class="muted">${esc(b.name)} · ${esc(b.phone)}</p>${histDate('ரத்து செய்த தேதி', 'Cancelled date', b.cancelledAt || b.createdAt) ? `<p class="muted">${histDate('ரத்து செய்த தேதி', 'Cancelled date', b.cancelledAt || b.createdAt)}</p>` : ''}</div>`).join('')}
  ${doneF.map(b => `<div class="card"><p><span class="pill">${tripLabel(b)}</span> ${esc(b.pickup)} → ${esc(b.drop)} · ₹${b.bill.total} ${b.rating ? '⭐' + b.rating : ''}</p>
    <p class="muted">${histDate('பயணத் தேதி', 'Trip date', b.completedAt || b.startedAt || b.createdAt)}</p>
    <p class="muted">${b.bill.km} km · ${L('கட்டணம்', 'fare')} ₹${b.bill.distanceFare} · ${L('காத்திருப்பு', 'waiting')} ₹${b.bill.waitingCharge} · ${L('கூடுதல் தூரம்', 'empty')} ₹${b.bill.emptyCharge || 0} · ${L('சுங்கம்', 'toll')} ₹${b.bill.toll} · ${L('நிறுத்தம்', 'parking')} ₹${b.bill.parking}${discountLine(b) ? '<br><span class="offer-line">' + discountLine(b) + '</span>' : ''}<br>${emptyLine(b)}</p>
    <p class="muted">${b.onlinePayment?.status === "paid" ? L(`✅ ஆன்லைனில் செலுத்தப்பட்டது · உங்கள் வங்கிக்கு ₹${b.onlinePayment.driverAmount || 0}`, `✅ Paid online · ₹${b.onlinePayment.driverAmount || 0} to your bank`) : b.bill.commission > 0 ? L(`தரகு ₹${b.bill.commission} பணப்பையிலிருந்து குறைக்கப்பட்டது${b.walletBalanceAfter != null ? ` · இருப்பு ₹${b.walletBalanceAfter}` : ``}`, `Commission ₹${b.bill.commission} deducted from wallet${b.walletBalanceAfter != null ? ` · balance ₹${b.walletBalanceAfter}` : ``}`) : b.bill.discount > 0 ? L(`சலுகை தள்ளுபடி ₹${b.bill.discount} — தரகு ₹0`, `Offer discount ₹${b.bill.discount} — commission ₹0`) : L('தரகு இல்லை (5 km-க்குள்)', 'No commission (within 5 km)')}</p>
    <div class="row"><button class="ghost billBtn" data-id="${b.id}">${t('bill')}</button></div></div>`).join('')}
    ${!doneF.length && !cancF.length ? `<p class="muted">${histFilterDate ? L('அந்தத் தேதியில் பயணம் இல்லை.', 'No trips on that date.') : L('இன்னும் பயண வரலாறு இல்லை.', 'No trip history yet.')}</p>` : ''}
    </section>
    <section class="driver-section" data-menu-panel="settings"${driverMenuSection==='settings'?'':' hidden'}><button type="button" class="ghost drv-back">← ${L('பின்','Back')}</button>
    <div class="menu-actions">
      <button class="ghost" id="soundBtn">${alertSoundOn ? '🔔' : '🔕'} ${L('பயண ஒலி', 'Trip alert sound')}: <b>${alertSoundOn ? L('இயங்குகிறது', 'ON') : L('நிறுத்தம்',
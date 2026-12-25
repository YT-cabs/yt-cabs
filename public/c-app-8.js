`}</div>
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
      L('✅ பணப்பை சரிசெய்யப்பட்டது', '✅ Wallet adjusted'), ['adjAmt:' + b.dataset.id, 'adjNote:' + b.dataset.id]);
  });
  document.querySelectorAll('.restartBtn').forEach(b => b.onclick = () => adminAction(b,
    () => api('/api/admin/restart-dispatch', { body: { bookingId: b.dataset.id } }, 'admin'), L('✅ மீண்டும் தேடல் தொடங்கியது', '✅ Dispatch restarted')));
  document.querySelectorAll('.billBtn').forEach(b => b.onclick = () => downloadBill(s.bookings.find(x => String(x.id) === String(b.dataset.id))));
  document.querySelectorAll('.delBookingBtn').forEach(b => b.onclick = () => {
    const bk = s.bookings.find(x => String(x.id) === String(b.dataset.id));
    const msg = L(`இந்த முன்பதிவை நீக்கவா?\n${bk ? bk.pickup + ' → ' + bk.drop : ''}\nஓட்டுநர், வாடிக்கையாளர் பக்கத்திலும் நீங்கும். தரகு பிடித்திருந்தால் பணப்பைக்குத் திரும்ப வரும்.\nநீக்கினால் திரும்ப வராது.`,
      `Delete this booking?\n${bk ? bk.pickup + ' → ' + bk.drop : ''}\nIt will also be removed for the driver and customer. Any deducted commission will be refunded to the driver wallet.\nThis cannot be undone.`);
    if (!confirm(msg)) return;
    adminAction(b, () => api('/api/admin/delete-booking', { body: { bookingId: b.dataset.id } }, 'admin'),
      L('✅ முன்பதிவு நீக்கப்பட்டது', '✅ Booking deleted'));
  });
  const add = $('#adAdd'); if (add) add.onclick = () => {
    const body = { name: $('#adName').value.trim(), phone: $('#adPhone').value.trim(), password: $('#adPass').value, vehicleNo: $('#adVeh').value.trim() };
    const bad = !body.name ? L('ஓட்டுநர் பெயரைக் கொடுங்கள்.', 'Enter the driver name.') : body.phone.replace(/\D/g, '').length < 10 ? L('சரியான கைபேசி எண்ணைக் கொடுங்கள் (10 இலக்கம்).', 'Enter a valid mobile number (10 digits).') : body.password.length < 4 ? L('கடவுச்சொல் குறைந்தது 4 எழுத்துகள் கொடுங்கள்.', 'Password must be at least 4 characters.') : '';
    if (bad) { showModal(`<h3>⚠️ ${L('முடியவில்லை', 'Could not do it')}</h3><p>${bad}</p><p class="muted">${L('படிவம் அப்படியே உள்ளது — சரி செய்து மீண்டும் சேருங்கள்.', 'The form is kept as-is — fix it and add again.')}</p>`); return; }
    adminAction(add, () => api('/api/admin/add-driver', { body }, 'admin'),
      L('✅ ஓட்டுநர் சேர்க்கப்பட்டார் — கைபேசி எண் + கடவுச்சொல்லால் உள்நுழையலாம்', '✅ Driver added — they can login with phone + password'), ['#adName', '#adPhone', '#adPass', '#adVeh']);
  };
  const lo = $('#alogout'); if (lo) lo.onclick = () => { clearToken('admin'); adminState = null; adminFormCache = {}; adminDirty.clear(); adminNotice = ''; adminEditDriverId = ''; renderAdmin(); };
}


// ---------- festival greetings (auto, IST date; banner only, never blocks booking) ----------
// Fixed dates repeat yearly. Movable festivals (Ramzan/Bakrid/Deepavali/…)
// use the Tamil Nadu dates table below — refresh it each year (moon-sighting
// can shift Eid by a day). Greeting only: no fare/offer/commission change.
const FESTIVAL_FIXED = [ // [month, dayFrom, dayTo, emoji, taTitle, enTitle, taText, enText]
  [1, 1, 1, '🎆', 'புத்தாண்டு வாழ்த்துகள்!', 'Happy New Year!', 'புது வருடம் உங்கள் வாழ்வில் மகிழ்ச்சியும் வெற்றியும் தரட்டும் — YT Cabs கரூர்', 'Wishing you happiness and success this New Year — YT Cabs Karur'],
  [1, 14, 17, '🌾', 'பொங்கல் வாழ்த்துகள்!', 'Happy Pongal!', 'இனிய பொங்கல் நல்வாழ்த்துகள்! உங்கள் இல்லம் செழிப்பால் நிறையட்டும் — YT Cabs கரூர்', 'Warm Pongal wishes! May your home be filled with prosperity — YT Cabs Karur'],
  [1, 26, 26, '🇮🇳', 'குடியரசு தின வாழ்த்துகள்!', 'Happy Republic Day!', 'இனிய குடியரசு தின நல்வாழ்த்துகள் — YT Cabs கரூர்', 'Happy Republic Day wishes — YT Cabs Karur'],
  [2, 14, 14, '💛', 'காதலர் தின வாழ்த்துகள்!', "Happy Lovers' Day!", 'அன்பானவர்களோடு இனிய பயணம் அமைய வாழ்த்துகள் — YT Cabs கரூர்', 'Wishing you a lovely journey with your loved one — YT Cabs Karur'],
  [3, 8, 8, '🌸', 'மகளிர் தின வாழ்த்துகள்!', "Happy Women's Day!", 'அனைத்து மகளிருக்கும் இனிய மகளிர் தின வாழ்த்துகள் — YT Cabs கரூர்', "Happy Women's Day to all women — YT Cabs Karur"],
  [4, 14, 14, '🌼', 'தமிழ்ப் புத்தாண்டு வாழ்த்துகள்!', 'Happy Tamil New Year!', 'இனிய தமிழ்ப் புத்தாண்டு நல்வாழ்த்துகள் — YT Cabs கரூர்', 'Happy Tamil New Year wishes — YT Cabs Karur'],
  [5, 1, 1, '🛠', 'உழைப்பாளர் தின வாழ்த்துகள்!', 'Happy Labour Day!', 'உழைக்கும் அனைவருக்கும் இனிய உழைப்பாளர் தின வாழ்த்துகள் — YT Cabs கரூர்', 'Happy Labour Day to everyone who works hard — YT Cabs Karur'],
  [8, 15, 15, '🇮🇳', 'சுதந்திர தின வாழ்த்துகள்!', 'Happy Independence Day!', 'இனிய சுதந்திர தின நல்வாழ்த்துகள் — YT Cabs கரூர்', 'Happy Independence Day wishes — YT Cabs Karur'],
  [9, 5, 5, '📚', 'ஆசிரியர் தின வாழ்த்துகள்!', "Happy Teachers' Day!", 'அனைத்து ஆசிரியர்களுக்கும் இனிய ஆசிரியர் தின வாழ்த்துகள் — YT Cabs கரூர்', "Happy Teachers' Day to all teachers — YT Cabs Karur"],
  [10, 2, 2, '🕊', 'காந்தி ஜெயந்தி வாழ்த்துகள்!', 'Gandhi Jayanti wishes!', 'இனிய காந்தி ஜெயந்தி நல்வாழ்த்துகள் — YT Cabs கரூர்', 'Gandhi Jayanti wishes — YT Cabs Karur'],
  [11, 14, 14, '🧒', 'குழந்தைகள் தின வாழ்த்துகள்!', "Happy Children's Day!", 'அனைத்துக் குழந்தைகளுக்கும் இனிய குழந்தைகள் தின வாழ்த்துகள் — YT Cabs கரூர்', "Happy Children's Day to all children — YT Cabs Karur"],
  [12, 24, 25, '🎄', 'கிறிஸ்துமஸ் வாழ்த்துகள்!', 'Merry Christmas!', 'இனிய கிறிஸ்துமஸ் நல்வாழ்த்துகள்! உங்கள் பயணம் இனிதாக அமையட்டும் — YT Cabs கரூர்', 'Merry Christmas! Wishing you a joyful journey — YT Cabs Karur'],
  [12, 31, 31, '🎆', 'புத்தாண்டு வாழ்த்துகள்!', 'Happy New Year!', 'வரும் புது வருடம் மகிழ்ச்சியும் வெற்றியும் தரட்டும் — YT Cabs கரூர்', 'Wishing you happiness and success in the New Year — YT Cabs Karur'],
];
// Movable festivals, Tamil Nadu dates (refresh yearly): [date, emoji, ta, en, taText, enText]
const FESTIVAL_MOVABLE = [
  ['2026-03-21', '🌙', 'ரம்ஜான் வாழ்த்துகள்!', 'Eid Mubarak!', 'இனிய ரம்ஜான் (ஈத்) நல்வாழ்த்துகள் — YT Cabs கரூர்', 'Eid Mubarak! Warm Ramzan wishes — YT Cabs Karur'],
  ['2027-03-10', '🌙', 'ரம்ஜான் வாழ்த்துகள்!', 'Eid Mubarak!', 'இனிய ரம்ஜான் (ஈத்) நல்வாழ்த்துகள் — YT Cabs கரூர்', 'Eid Mubarak! Warm Ramzan wishes — YT Cabs Karur'],
  ['2028-02-26', '🌙', 'ரம்ஜான் வாழ்த்துகள்!', 'Eid Mubarak!', 'இனிய ரம்ஜான் (ஈத்) நல்வாழ்த்துகள் — YT Cabs கரூர்', 'Eid Mubarak! Warm Ramzan wishes — YT Cabs Karur'],
  ['2026-05-28', '🌙', 'பக்ரீத் வாழ்த்துகள்!', 'Bakrid Mubarak!', 'இனிய பக்ரீத் நல்வாழ்த்துகள் — YT Cabs கரூர்', 'Bakrid Mubarak wishes — YT Cabs Karur'],
  ['2027-05-17', '🌙', 'பக்ரீத் வாழ்த்துகள்!', 'Bakrid Mubarak!', 'இனிய பக்ரீத் நல்வாழ்த்துகள் — YT Cabs கரூர்', 'Bakrid Mubarak wishes — YT Cabs Karur'],
  ['2028-05-05', '🌙', 'பக்ரீத் வாழ்த்துகள்!', 'Bakrid Mubarak!', 'இனிய பக்ரீத் நல்வாழ்த்துகள் — YT Cabs கரூர்', 'Bakrid Mubarak wishes — YT Cabs Karur'],
  ['2026-04-03', '✝️', 'புனித வெள்ளி', 'Good Friday', 'புனித வெள்ளி நினைவுகூரல் — YT Cabs கரூர்', 'Good Friday blessings — YT Cabs Karur'],
  ['2027-03-26', '✝️', 'புனித வெள்ளி', 'Good Friday', 'புனித வெள்ளி நினைவுகூரல் — YT Cabs கரூர்', 'Good Friday blessings — YT Cabs Karur'],
  ['2026-09-14', '🐘', 'விநாயகர் சதுர்த்தி வாழ்த்துகள்!', 'Happy Vinayagar Chaturthi!', 'இனிய விநாயகர் சதுர்த்தி நல்வாழ்த்துகள் — YT Cabs கரூர்', 'Happy Vinayagar Chaturthi wishes — YT Cabs Karur'],
  ['2027-09-04', '🐘', 'விநாயகர் சதுர்த்தி வாழ்த்துகள்!', 'Happy Vinayagar Chaturthi!', 'இனிய விநாயகர் சதுர்த்தி நல்வாழ்த்துகள் — YT Cabs கரூர்', 'Happy Vinayagar Chaturthi wishes — YT Cabs Karur'],
  ['2026-10-19', '🪔', 'ஆயுத பூஜை வாழ்த்துகள்!', 'Happy Ayudha Pooja!', 'இனிய ஆயுத பூஜை நல்வாழ்த்துகள் — YT Cabs கரூர்', 'Happy Ayudha Pooja wishes — YT Cabs Karur'],
  ['2027-10-08', '🪔', 'ஆயுத பூஜை வாழ்த்துகள்!', 'Happy Ayudha Pooja!', 'இனிய ஆயுத பூஜை நல்வாழ்த்துகள் — YT Cabs கரூர்', 'Happy Ayudha Pooja wishes — YT Cabs Karur'],
  ['2026-10-20', '🏹', 'விஜயதசமி வாழ்த்துகள்!', 'Happy Vijayadashami!', 'இனிய விஜயதசமி நல்வாழ்த்துகள் — YT Cabs கரூர்', 'Happy Vijayadashami wishes — YT Cabs Karur'],
  ['2027-10-09', '🏹', 'விஜயதசமி வாழ்த்துகள்!', 'Happy Vijayadashami!', 'இனிய விஜயதசமி நல்வாழ்த்துகள் — YT Cabs கரூர்', 'Happy Vijayadashami wishes — YT Cabs Karur'],
  ['2026-11-08', '🪔', 'தீபாவளி வாழ்த்துகள்!', 'Happy Deepavali!', 'இனிய தீபாவளி நல்வாழ்த்துகள்! உங்கள் வாழ்வில் ஒளி பெருகட்டும் — YT Cabs கரூர்', 'Happy Deepavali! May your life be filled with 
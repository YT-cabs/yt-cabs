 }); } catch {} } // stay on clicked driver, follow live
    else if (pts.length && map) { try { map.fitBounds(pts.map(d => [d.lat, d.lng]), { padding: [40, 40], maxZoom: 15 }); } catch {} }
    setTimeout(() => { try { map && map.invalidateSize(); } catch {} }, 300);
  }
  if (!['map', 'drivers'].includes(adminTab)) (s.drivers || []).forEach(d => removeMarker('drv' + d.id));
  wireHistFilter('admin-hist-input', v => { adminHistDate = v; }, drawAdmin);
  const acs = $('#adminCommSearch');
  if (acs) acs.oninput = () => { adminCommSearch = acs.value; const pos = acs.selectionStart; drawAdmin(); const n = $('#adminCommSearch'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch {} } };
  document.querySelectorAll('.commPeriodBtn').forEach(b => b.onclick = () => { adminCommPeriod = b.dataset.period; drawAdmin(); });
  document.querySelectorAll('.commTypeBtn').forEach(b => b.onclick = () => { adminCommType = b.dataset.type; drawAdmin(); });
  document.querySelectorAll('[data-comm-driver]').forEach(b => b.onclick = () => { adminCommSearch = b.dataset.commDriver; drawAdmin(); });
  const cpi = $('#commPctInput');
  if (cpi) cpi.oninput = () => { const v = Number(cpi.value); const ex = $('#commPctExAmt'), xp = $('#commPctExPct');
    if (ex && isFinite(v)) ex.textContent = '₹' + Math.round(570 * v / 100); if (xp) xp.textContent = cpi.value + '%'; };
  const cps = $('#commPctSave');
  if (cps) cps.onclick = () => { const v = Number($('#commPctInput').value);
    if (!isFinite(v) || v < 0 || v > 50) return alert(L('0 முதல் 50 வரை சரியான % போடுங்கள்', 'Enter a valid % between 0 and 50'));
    if (!confirm(L('தரகு ' + v + '% ஆக சேமிக்கவா? அடுத்த பயணங்களில் இந்த % தான் பணப்பையிலிருந்து குறையும்.', 'Save commission as ' + v + '%? This % will be deducted from driver wallets on new trips.'))) return;
    adminAction(cps, async () => { await api('/api/admin/settings', { body: { commissionPct: v } }, 'admin'); adminDirty.delete('#commPctInput'); loadSettings(); },
      L('✅ தரகு ' + v + '% சேமிக்கப்பட்டது', '✅ Commission ' + v + '% saved')); };
  document.querySelectorAll('.commEditBtn').forEach(btn => btn.onclick = () => {
    const oldAmt = Number(btn.dataset.amt || 0);
    const v = prompt(L('புதிய தரகு தொகை ₹ (இப்போது ₹' + oldAmt + ')', 'New commission amount ₹ (now ₹' + oldAmt + ')'), oldAmt);
    if (v == null) return;
    const newAmt = Math.round(Number(v));
    if (!isFinite(newAmt) || newAmt < 0) return alert(L('சரியான தொகை போடுங்கள்', 'Enter a valid amount'));
    if (newAmt === oldAmt) return;
    const diff = newAmt - oldAmt;
    if (!confirm(L('தரகு ₹' + oldAmt + ' → ₹' + newAmt + ' ஆக மாறும். ஓட்டுநர் பணப்பையில் ' + (diff > 0 ? '₹' + diff + ' கூடுதலாகக் குறையும்' : '₹' + (-diff) + ' திரும்ப வரும்') + '. உறுதியா?', 'Commission changes ₹' + oldAmt + ' → ₹' + newAmt + '. Driver wallet ' + (diff > 0 ? 'loses ₹' + diff + ' more' : 'gets ₹' + (-diff) + ' back') + '. Confirm?'))) return;
    adminAction(btn, async () => api('/api/admin/commission-edit', { body: { bookingId: btn.dataset.id, amount: newAmt } }, 'admin'),
      L('✅ தரகு திருத்தப்பட்டது — பணப்பை சரியாகிவிட்டது', '✅ Commission edited — wallet settled'));
  });
  // Admin trip view: pickup/drop/cab markers separate, like customer/driver
  const admFocus = adminBookingDetailId ? (adminState?.bookings || []).find(x => String(x.id) === String(adminBookingDetailId)) : null;
  if (admFocus && admFocus.pickupLat != null) setMarker('pickup', { lat: admFocus.pickupLat, lng: admFocus.pickupLng }, '🟢 ' + L('ஏறும் இடம் (Pickup)', 'Pickup point') + ': ' + admFocus.pickup);
  if (admFocus && admFocus.dropLat != null) setMarker('drop', { lat: admFocus.dropLat, lng: admFocus.dropLng }, '🔴 ' + L('இறங்கும் இடம் (Drop)', 'Drop / end point') + ': ' + admFocus.drop);
  if (admFocus?.driver?.lat != null && driverFreshOnMap(admFocus.driver)) setMarker('cab', { lat: admFocus.driver.lat, lng: admFocus.driver.lng }, '🚕 ' + L('வாகனம்', 'Cab') + ': ' + (admFocus.driver.name || '') + ' · ' + carTypeLabel(admFocus.driver.carType || 'Sedan'), { car: admFocus.driver.carType || 'Sedan' }); else removeMarker('cab');
  if (!admFocus && view === 'admin') { removeMarker('pickup'); removeMarker('drop'); removeMarker('cab'); }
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
    try {
      body.photo = await fileToDataUrl($('#adpPhoto'));
      body.vehiclePhoto = await fileToDataUrl($('#adpVehPhoto'));
      body.docs = {};
      for (const k of ['licence','rc','permit','insurance','pollution']) body.docs[k] = { img: await fileToDataUrl($('#adDoc_' + k)), expiry: $('#adExp_' + k).value };
    } catch (e) { alert(e.message); return; }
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
      L('✅ பணப்பை சரிசெய்யப்பட்டது', '✅ Wallet adjusted'), ['adjAmt:' + b.dataset.id, 'adjNote:' + b.dataset.id]);
  });
  document.querySelectorAll('.restartBtn').forEach(b => b.onclick = () => adminAction(b,
    () => api('/api/admin/restart-dispatch', { body: { bookingId: b.dataset.id } }, 'admin'), L('✅ மீண்டும் தேடல் தொடங்கியது', '✅ Dispatch restarted')));
  document.querySelectorAll('.billBtn').forEach(b => b.onclick = e => { e.stopPropagation(); downloadBill(s.bookings.find(x => String(x.id) === String(b.dataset.id))); });
  document.querySelectorAll('.bookingOpenBtn').forEach(b => b.onclick = e => { e.stopPropagation(); adminBookingDetailId = b.dataset.id; drawAdmin(); window.scrollTo(0, 0); });
  document.querySelectorAll('[data-booking-open]').forEach(card => card.onclick = e => { if (e.target.closest('button,select,input,a')) return; adminBookingDetailId = card.dataset.bookingOpen; drawAdmin(); window.scrollTo(0, 0); });
  const bkBack = $('#bkBack'); if (bkBack) bkBack.onclick = () => { adminBookingDetailId = ''; drawAdmin(); };
  const bkBill = $('#bkBill'); if (bkBill) bkBill.onclick = () => downloadBill(s.bookings.find(x => String(x.id) === String(adminBookingDetailId)));
  const bkSave = $('#bkSave'); if (bkSave) bkSave.onclick = () => {
    const body = { bookingId: adminBookingDetailId, pickup: $('#bkPickup').value.trim(), drop: $('#bkDrop').value.trim(), km: $('#bkKm').value };
    if ($('#bkWait')) { body.waitingHrs = $('#bkWait').value; body.toll = $('#bkToll').value; body.parking = $('#bkPark').value; }
    adminAction(bkSave, () => api('/api/admin/booking-update', { body }, 'admin'), L('✅ முன்பதிவு திருத்தப்பட்டது', '✅ Booking updated'));
  };
  const bkDelete = $('#bkDelete'); if (bkDelete) bkDelete.onclick = () => {
    if (!confirm(L('இந்த முன்பதிவை நீக்கவா? தரகு பிடித்திருந்தால் பணப்பைக்குத் திரும்ப வரும். நீக்கினால் திரும்ப வராது.', 'Delete this booking? Any deducted commission will be refunded to the driver wallet. This cannot be undone.'))) return;
    adminAction(bkDelete, async () => { const delId = adminBookingDetailId; await api('/api/admin/delete-booking', { body: { bookingId: delId } }, 'admin'); purgeDeletedBooking(delId); drawAdmin(); }, L('✅ முன்பதிவு நீக்கப்பட்டது', '✅ Booking deleted'));
  };
  document.querySelectorAll('.delBookingBtn').forEach(b => b.onclick = () => {
    const bk = s.bookings.find(x => String(x.id) === String(b.dataset.id));
    const msg = L(`இந்த முன்பதிவை நீக்கவா?\n${bk ? bk.pickup + ' → ' + bk.drop : ''}\nஓட்டுநர், வாடிக்கையாளர் பக்கத்திலும் நீங்கும். தரகு பிடித்திருந்தால் பணப்பைக்குத் திரும்ப வரும்.\nநீக்கினால் திரும்ப வராது.`,
      `Delete this booking?\n${bk ? bk.pickup + ' → ' + bk.drop : ''}\nIt will also be removed for the driver and customer. Any deducted commission will be refunded to the driver wallet.\nThis cannot be undone.`);
    if (!confirm(msg)) return;
    adminAction(b, async () => { await api('/api/admin/delete-booking', { body: { bookingId: b.dataset.id } }, 'admin'); purgeDeletedBooking(b.dataset.id); drawAdmin(); },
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
  [1, 1, 1, '🎆', 'புத்தாண்டு வாழ்த்துகள்!', 'Happy New Year!', 'புது வருடம் உங்கள் வாழ்வில் மகிழ்ச்சியும் வெற்றியும் தரட்டும் — YT Cabs', 'Wishing you happiness and success this New Year — YT Cabs'],
  [1, 14, 17, '🌾', 'பொங்கல் வாழ்த்துகள்!', 'Happy Pongal!', 'இனிய பொங்கல் நல்வாழ்த்துகள்! உங்கள் இல்லம் செழிப்பால் நிறையட்டும் — YT Cabs', 'Warm Pongal wishes! May your home be filled with prosperity — YT Cabs'],
  [1, 26, 26, '🇮🇳', 'குடியரசு தின வாழ்த்துகள்!', 'Happy Republic Day!', 'இனிய குடியரசு தின நல்வாழ்த்துகள் — YT Cabs', 'Happy Republic Day wishes — YT Cabs'],
  [2, 14, 14, '💛', 'காதலர் தின வாழ்த்துகள்!', "Happy Lovers' Day!", 'அன்பானவர்களோடு இனிய பயணம் அமைய வாழ்த்துகள் — YT Cabs', 'Wishing you a lovely journey with your loved one — YT Cabs'],
  [3, 8, 8, '🌸', 'மகளிர் தின வாழ்த்துகள்!', "Happy Women's Day!", 'அனைத்து மகளிருக்கும் இனிய மகளிர் தின வாழ்த்துகள் — YT Cabs', "Happy Women's Day to all women — YT Cabs"],
  [4, 14, 14, '🌼', 'தமிழ்ப் புத்தாண்டு வாழ்த்துகள்!', 'Happy Tamil New Year!', 'இனிய தமிழ்ப் புத்தாண்டு நல்வாழ்த்துகள் — YT Cabs', 'Happy Tamil New Year wishes — YT Cabs'],
  [5, 1, 1, '🛠', 'உழைப்பாளர் தின வாழ்த்துகள்!', 'Happy Labour Day!', 'உழைக்கும் அனைவருக்கும் இனிய உழைப்பாளர் தின வாழ்த்துகள் — YT Cabs', 'Happy Labour Day to everyone who works hard — YT Cabs'],
  [8, 15, 15, '🇮🇳', 'சுதந்திர தின வாழ்த்துகள்!', 'Happy Independence Day!', 'இனிய சுதந்திர தின நல்வாழ்த்துகள் — YT Cabs', 'Happy Independence Day wishes — YT Cabs'],
  [9, 5, 5, '📚', 'ஆசிரியர் தின வாழ்த்துகள்!', "Happy Teachers' Day!", 'அனைத்து ஆசிரியர்களுக்கும் இனிய ஆசிரியர் தின வாழ்த்துகள் — YT Cabs', "Happy Teachers' Day to all teachers — YT Cabs"],
  [10, 2, 2, '🕊', 'காந்தி ஜெயந்தி வாழ்த்துகள்!', 'Gandhi Jayanti wishes!', 'இனிய காந்தி ஜெயந்தி நல்வாழ்த்துகள் — YT Cabs', 'Gandhi Jayanti wishes — YT Cabs'],
  [11, 14, 14, '🧒', 'குழந்தைகள் தின வாழ்த்துகள்!', "Happy Children's Day!", 'அனைத்துக் குழந்தைகளுக்கும் இனிய குழந்தைகள் தின வாழ்த்துகள் — YT Cabs', "Happy Children's Day to all children — YT Cabs"],
  [12, 24, 25, '🎄', 'கிறிஸ்துமஸ் வாழ்த்துகள்!', 'Merry Christmas!', 'இனிய கிறிஸ்துமஸ் நல்வாழ்த்துகள்! உங்கள் பயணம் இனிதாக அமையட்டும் — YT Cabs', 'Merry Christmas! Wishing you a joyful journey — YT Cabs'],
  [12, 31, 31, '🎆', 'புத்தாண்டு வாழ்த்துகள்!', 'Happy New Year!', 'வரும் புது வருடம் மகிழ்ச்சியும் வெற்றியும் தரட்டும் — YT Cabs', 'Wishing you happiness and success in the New Year — YT Cabs'],
];
// Movable festivals, Tamil Nadu dates (refresh yearly): [date, emoji, ta, en, taText, enText]
const FESTIVAL_MOVABLE = [
  ['2026-03-21', '🌙', 'ரம்ஜான் வாழ்த்துகள்!', 'Eid Mubarak!', 'இனிய ரம்ஜான் (ஈத்) நல்வாழ்த்துகள் — YT Cabs', 'Eid Mubarak! Warm Ramzan wishes — YT Cabs'],
  ['2027-03-10', '🌙', 'ரம்ஜான் வாழ்த்துகள்!', 'Eid Mubarak!', 'இனிய ரம்ஜான் (ஈத்) நல்வாழ்த்துகள் — YT Cabs', 'Eid Mubarak! Warm Ramzan wishes — YT Cabs'],
  ['2028-02-26', '🌙', 'ரம்ஜான் வாழ்த்த
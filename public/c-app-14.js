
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
  ['2028-02-26', '🌙', 'ரம்ஜான் வாழ்த்துகள்!', 'Eid Mubarak!', 'இனிய ரம்ஜான் (ஈத்) நல்வாழ்த்துகள் — YT Cabs', 'Eid Mubarak! Warm Ramzan wishes — YT Cabs'],
  ['2026-05-28', '🌙', 'பக்ரீத் வாழ்த்துகள்!', 'Bakrid Mubarak!', 'இனிய பக்ரீத் நல்வாழ்த்துகள் — YT Cabs', 'Bakrid Mubarak wishes — YT Cabs'],
  ['2027-05-17', '🌙', 'பக்ரீத் வாழ்த்துகள்!', 'Bakrid Mubarak!', 'இனிய பக்ரீத் நல்வாழ்த்துகள் — YT Cabs', 'Bakrid Mubarak wishes — YT Cabs'],
  ['2028-05-05', '🌙', 'பக்ரீத் வாழ்த்துகள்!', 'Bakrid Mubarak!', 'இனிய பக்ரீத் நல்வாழ்த்துகள் — YT Cabs', 'Bakrid Mubarak wishes — YT Cabs'],
  ['2026-04-03', '✝️', 'புனித வெள்ளி', 'Good Friday', 'புனித வெள்ளி நினைவுகூரல் — YT Cabs', 'Good Friday blessings — YT Cabs'],
  ['2027-03-26', '✝️', 'புனித வெள்ளி', 'Good Friday', 'புனித வெள்ளி நினைவுகூரல் — YT Cabs', 'Good Friday blessings — YT Cabs'],
  ['2026-09-14', '🐘', 'விநாயகர் சதுர்த்தி வாழ்த்துகள்!', 'Happy Vinayagar Chaturthi!', 'இனிய விநாயகர் சதுர்த்தி நல்வாழ்த்துகள் — YT Cabs', 'Happy Vinayagar Chaturthi wishes — YT Cabs'],
  ['2027-09-04', '🐘', 'விநாயகர் சதுர்த்தி வாழ்த்துகள்!', 'Happy Vinayagar Chaturthi!', 'இனிய விநாயகர் சதுர்த்தி நல்வாழ்த்துகள் — YT Cabs', 'Happy Vinayagar Chaturthi wishes — YT Cabs'],
  ['2026-10-19', '🪔', 'ஆயுத பூஜை வாழ்த்துகள்!', 'Happy Ayudha Pooja!', 'இனிய ஆயுத பூஜை நல்வாழ்த்துகள் — YT Cabs', 'Happy Ayudha Pooja wishes — YT Cabs'],
  ['2027-10-08', '🪔', 'ஆயுத பூஜை வாழ்த்துகள்!', 'Happy Ayudha Pooja!', 'இனிய ஆயுத பூஜை நல்வாழ்த்துகள் — YT Cabs', 'Happy Ayudha Pooja wishes — YT Cabs'],
  ['2026-10-20', '🏹', 'விஜயதசமி வாழ்த்துகள்!', 'Happy Vijayadashami!', 'இனிய விஜயதசமி நல்வாழ்த்துகள் — YT Cabs', 'Happy Vijayadashami wishes — YT Cabs'],
  ['2027-10-09', '🏹', 'விஜயதசமி வாழ்த்துகள்!', 'Happy Vijayadashami!', 'இனிய விஜயதசமி நல்வாழ்த்துகள் — YT Cabs', 'Happy Vijayadashami wishes — YT Cabs'],
  ['2026-11-08', '🪔', 'தீபாவளி வாழ்த்துகள்!', 'Happy Deepavali!', 'இனிய தீபாவளி நல்வாழ்த்துகள்! உங்கள் வாழ்வில் ஒளி பெருகட்டும் — YT Cabs', 'Happy Deepavali! May your life be filled with light — YT Cabs'],
  ['2027-10-28', '🪔', 'தீபாவளி வாழ்த்துகள்!', 'Happy Deepavali!', 'இனிய தீபாவளி நல்வாழ்த்துகள்! உங்கள் வாழ்வில் ஒளி பெருகட்டும் — YT Cabs', 'Happy Deepavali! May your life be filled with light — YT Cabs'],
  ['2028-10-17', '🪔', 'தீபாவளி வாழ்த்துகள்!', 'Happy Deepavali!', 'இனிய தீபாவளி நல்வாழ்த்துகள்! உங்கள் வாழ்வில் ஒளி பெருகட்டும் — YT Cabs', 'Happy Deepavali! May your life be filled with light — YT Cabs'],
];
const nthSunday = (year, month, n) => { // month 1-12; returns day-of-month
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  return 1 + ((7 - firstDow) % 7) + (n - 1) * 7;
};
function festivalFor(istKey) { // 'YYYY-MM-DD' in Asia/Kolkata -> greeting or null
  const [y, m, d] = String(istKey || '').split('-').map(Number);
  if (!y || !m || !d) return null;
  const mv = FESTIVAL_MOVABLE.find(f => f[0] === istKey);
  if (mv) return { key: istKey + mv[3], emoji: mv[1], ta: mv[2], en: mv[3], taText: mv[4], enText: mv[5] };
  if (m === 5 && d === nthSunday(y, 5, 2)) // Mother's Day: 2nd Sunday of May
    return { key: istKey + 'mothers', emoji: '💐', ta: 'அன்னையர் தின வாழ்த்துகள்!', en: "Happy Mother's Day!", taText: 'அனைத்து அம்மாக்களுக்கும் இனிய அன்னையர் தின வாழ்த்துகள் — YT Cabs', enText: "Happy Mother's Day to all mothers — YT Cabs" };
  if (m === 6 && d === nthSunday(y, 6, 3)) // Father's Day: 3rd Sunday of June
    return { key: istKey + 'fathers', emoji: '👨', ta: 'தந்தையர் தின வாழ்த்துகள்!', en: "Happy Father's Day!", taText: 'அனைத்து அப்பாக்களுக்கும் இனிய தந்தையர் தின வாழ்த்துகள் — YT Cabs', enText: "Happy Father's Day to all fathers — YT Cabs" };
  const fx = FESTIVAL_FIXED.find(f => f[0] === m && d >= f[1] && d <= f[2]);
  if (fx) return { key: y + '-' + fx[0] + '-' + fx[1] + fx[5], emoji: fx[3], ta: fx[4], en: fx[5], taText: fx[6], enText: fx[7] };
  return null;
}
const istTodayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
function drawFestivalGreeting() {
  const box = $('#festivalGreeting'); if (!box) return;
  const fest = festivalFor(istTodayKey());
  let dismissed = '';
  try { dismissed = localStorage.getItem('yt_fest_dismissed') || ''; } catch {}
  if (!fest || dismissed === fest.key) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  box.innerHTML = `<div class="festival-greeting" role="status"><div class="festival-ico" aria-hidden="true">${fest.emoji}</div>
    <div class="grow"><b>${esc(L(fest.ta, fest.en))}</b><p>${esc(L(fest.taText, fest.enText))}</p></div>
    <button type="button" class="festival-close" id="festivalClose" aria-label="${L('மூடு', 'Close')}">✕</button></div>`;
  const close = $('#festivalClose');
  if (close) close.onclick = () => { try { localStorage.setItem('yt_fest_dismissed', fest.key); } catch {} box.hidden = true; box.innerHTML = ''; };
}


// ---------- offline fallback (final5) ----------
// Honest limits: the 9 AI providers + booking + live tracking all need
// internet. Offline we only (1) open the cached UI, (2) answer from saved
// help answers + fixed rules below, (3) keep a booking DRAFT on this phone.
// A draft is NOT a booking and is never auto-sent: the customer taps Book
// again when online (no idempotency key on /api/book, so auto-retry could
// double-book; fare/offer/cab availability also change while offline).
const istToday = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const PUBLIC_PHONE = '7904802980'; // already public in index.html JSON-LD + Contact
function safeSettingsCacheSave() { // customer-safe fields ONLY (no rates/commission/UPI)
  try { store.set('yt_settings_cache', JSON.stringify({
    first5Fare: settings.first5Fare, waitingPerHour: settings.waitingPerHour,
    dropMinKm: settings.dropMinKm, emptyFreeKm: settings.emptyFreeKm,
    customerOnlinePay: settings.customerOnlinePay, odometerEnabled: settings.odometerEnabled === true,
    categories: (settings.categories || []).map(c => ({ id: c.id, name: c.name, enabled: !!c.enabled, first5Fare: c.first5Fare })),
    offerPct: settings.offerDate === istToday() ? settings.offerPct : null,
    offerDate: settings.offerDate === istToday() ? settings.offerDate : '', savedAt: Date.now() })); } catch {}
}
function safeSettingsCacheLoad() {
  try { const c = JSON.parse(store.get('yt_settings_cache') || 'null'); if (!c) return;
    const { savedAt, ...rest } = c;
    if (rest.offerDate !== istToday()) { rest.offerPct = null; rest.offerDate = ''; } // stale offer never shown
    settings = { ...settings, ...rest }; } catch {}
}
function dailyAdCacheSave() {
  try { if (dailyAdData) store.set('yt_daily_ad_cache', JSON.stringify({ date: istToday(), ad: dailyAdData })); } catch {}
}
function dailyAdCacheLoad() {
  try { const c = JSON.parse(store.get('yt_daily_ad_cache') || 'null');
    if (c && c.date === istToday() && c.ad) dailyAdData = c.ad; } catch {} // yesterday's offer/ad never reused
}
// Saved help answers (this phone only). Never cache questions carrying a
// phone-like number, password or OTP — personal details stay out.
const helpCacheKey = q => String(q || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 200);
function helpCacheSave(q, reply) {
  try { if (!q || !reply || /\d{7,}/.test(q) || /password|otp|கடவுச்சொல்/i.test(q)) return;
    const all = JSON.parse(store.get('yt_help_cache') || '[]').filter(x => x.q !== helpCacheKey(q));
    all.push({ q: helpCacheKey(q), a: String(reply).slice(0, 600), at: Date.now() });
    store.set('yt_help_cache', JSON.stringify(all.slice(-20))); } catch {}
}
function helpCacheFind(q) {
  try { const k = helpCacheKey(q); if (!k) return '';
    const all = JSON.parse(store.get('yt_help_cache') || '[]');
    const hit = all.find(x => x.q === k) || all.find(x => x.q.length > 8 && (k.includes(x.q) || x.q.includes(k)));
    return hit ? hit.a : ''; } catch { return ''; }
}
// OFFLINE-HELP-START (extracted by offline tests; keep self-contained)
function offlineHelpReply(q) {
  const ta = supportChatLang() === 'ta';
  const m = ' ' + String(q || '').toLowerCase() + ' ';
  const has = (...ws) => ws.some(w => m.includes(w));
  const first5 = settings.first5Fare || 100;
  const phone = PUBLIC_PHONE; // final37: SOS/WhatsApp phone never cached/public
  const head = ta ? 'இணையம் இல்லைங்க — AI உதவிக்கு இணையம் வேணும். சேமித்த பதில்: '
                  : 'No internet — AI help needs internet. Saved answer: ';
  let a = '';
  if (has('offer', 'discount', 'சலுகை', 'தள்ளுபடி'))
    a = (settings.offerPct && settings.offerDate === istToday())
      ? (ta ? `இன்றைய சலுகை ${settings.offerPct}% தள்ளுபடி (5 km-க்கு மேல் பயணங்களுக்கு).` : `Today's offer is ${settings.offerPct}% off (trips above 5 km).`)
      
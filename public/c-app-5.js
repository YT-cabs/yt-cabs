 w : w; if (x.measureText(t2).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t2; }
    if (cur) lines.push(cur); return lines.length ? lines : [''];
  };
  const text = (t2, px, py, o = {}) => { font(o.w || 400, o.s || 30); x.fillStyle = o.c || BLK; x.textAlign = o.a || 'left'; x.fillText(String(t2 ?? ''), px, py); x.textAlign = 'left'; };
  const wrapped = (t2, px, py, maxW, o = {}) => { font(o.w || 400, o.s || 30); const lh = o.lh || Math.round((o.s || 30) * 1.35); wrap(t2, maxW).forEach((ln, i) => text(ln, px, py + i * lh, o)); return py + wrap(t2, maxW).length * lh; };
  const rr = (px, py, w, h, r, fill, stroke) => { x.beginPath(); x.roundRect(px, py, w, h, r); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = 2; x.stroke(); } };
  const billNo = 'YT-INV-' + b.id;
  const billDate = fmtDate(b.completedAt || Date.now());
  // Header
  x.fillStyle = BLK; x.fillRect(0, 0, W, 235);
  x.fillStyle = YEL; x.fillRect(0, 235, W, 12);
  x.beginPath(); x.arc(M + 62, 117, 62, 0, Math.PI * 2); x.fillStyle = YEL; x.fill();
  text('🚕', M + 62, 140, { s: 62, a: 'center' });
  text('YT Cabs', M + 150, 118, { w: 900, s: 72, c: YEL });
  text('Reliable Travel · Karur', M + 153, 168, { s: 30, c: '#ffffff' });
  text(L('வரி ரசீது / BILL', 'TAX INVOICE / BILL'), W - M, 105, { w: 800, s: 40, c: '#ffffff', a: 'right' });
  text(billNo, W - M, 158, { w: 700, s: 32, c: YEL, a: 'right' });
  let y = 320;
  // Meta two columns
  const meta = (label, val, px, py) => { text(label, px, py, { w: 700, s: 24, c: GRY }); return wrapped(val, px, py + 40, CW / 2 - 30, { w: 600, s: 31 }); };
  let y1 = meta(L('ரசீது எண்', 'Bill No'), billNo, M, y);
  y1 = meta(L('தேதி / நேரம் (IST)', 'Date / Time (IST)'), billDate, M, y1 + 26);
  y1 = meta(L('முன்பதிவு எண்', 'Booking ID'), (b.code || ('YT' + b.id)) + ' · ' + tripLabel(b).replace(/^[🔁➡️ ]+/, ''), M, y1 + 26);
  let y2 = meta(L('வாடிக்கையாளர்', 'Customer'), b.name || '-', M + CW / 2, y);
  y2 = meta(L('கைபேசி', 'Phone'), b.phone || '-', M + CW / 2, y2 + 26);
  y2 = meta(L('ஓட்டுநர்', 'Driver'), d.name || '-', M + CW / 2, y2 + 26);
  y = Math.max(y1, y2) + 34;
  // Vehicle strip
  rr(M, y, CW, 92, 18, LGY, '#e5c84f');
  text('🚗 ' + [d.vehicleNo, d.carModel, d.carType || (b.vehicleCategory ? b.vehicleCategory[0].toUpperCase() + b.vehicleCategory.slice(1) : '')].filter(Boolean).join('  ·  '), M + 34, y + 60, { w: 800, s: 34 });
  y += 128;
  // Route
  text(L('பயண விவரம்', 'Trip Details'), M, y, { w: 800, s: 34 }); y += 26;
  x.strokeStyle = YEL; x.lineWidth = 5; x.beginPath(); x.moveTo(M, y); x.lineTo(M + 120, y); x.stroke(); y += 52;
  const routeRow = (dot, label, val) => {
    x.beginPath(); x.arc(M + 16, y - 10, 13, 0, Math.PI * 2); x.fillStyle = dot; x.fill(); x.strokeStyle = BLK; x.lineWidth = 3; x.stroke();
    text(label, M + 52, y, { w: 700, s: 25, c: GRY });
    y = wrapped(val, M + 52, y + 42, CW - 60, { w: 600, s: 33 }) + 22;
  };
  routeRow(YEL, L('ஏறும் இடம்', 'Pickup'), b.pickup || '-');
  routeRow(BLK, L('இறங்கும் இடம்', 'Drop'), b.drop || '-');
  const times = [b.createdAt ? L('முன்பதிவு', 'Booked') + ': ' + fmtDate(b.createdAt) : '', b.completedAt ? L('பயணம் முடிந்தது', 'Completed') + ': ' + fmtDate(b.completedAt) : '', L('தூரம்', 'Distance') + ': ' + bill.km + ' km', bill.gpsKm ? L('GPS தூரமானி', 'GPS odometer') + ': ' + Number(bill.gpsKm).toFixed(1) + ' km' : '', bill.waitingMin ? L('காத்திருப்பு', 'Waiting') + ': ' + bill.waitingMin + ' min' : ''].filter(Boolean).join('   ·   ');
  y = wrapped(times, M, y + 6, CW, { s: 27, c: GRY }) + 30;
  // Fare table
  rr(M, y, CW, 64, 12, BLK);
  text(L('விவரம்', 'Description'), M + 30, y + 44, { w: 800, s: 28, c: YEL });
  text(L('தொகை', 'Amount'), W - M - 30, y + 44, { w: 800, s: 28, c: YEL, a: 'right' });
  y += 64;
  rows.forEach((r, i) => {
    if (i % 2 === 0) { x.fillStyle = '#faf8ef'; x.fillRect(M, y, CW, 66); }
    text(r[0], M + 30, y + 45, { s: 30 });
    text((r[1] < 0 ? '−₹' : '₹') + Math.abs(r[1]).toLocaleString('en-IN'), W - M - 30, y + 45, { w: 700, s: 30, a: 'right' });
    x.strokeStyle = LINE; x.lineWidth = 1; x.beginPath(); x.moveTo(M, y + 66); x.lineTo(W - M, y + 66); x.stroke();
    y += 66;
  });
  // Grand total
  y += 22; rr(M, y, CW, 104, 16, BLK);
  text(L('மொத்தம்', 'GRAND TOTAL'), M + 34, y + 68, { w: 800, s: 36, c: '#ffffff' });
  text('₹' + Number(bill.total).toLocaleString('en-IN'), W - M - 34, y + 72, { w: 900, s: 56, c: YEL, a: 'right' });
  y += 140;
  y = wrapped(L('எழுத்தில்: ', 'Amount in words: ') + amountInWords(bill.total), M, y, CW, { s: 27, c: GRY }) + 18;
  const paidOnline = b.onlinePayment?.status === 'paid';
  text(L('கட்டண முறை', 'Payment') + ': ' + (paidOnline ? L('ஆன்லைன் · செலுத்தப்பட்டது', 'Online · Paid') : L('பணம் (Cash)', 'Cash')) + '   ·   ' + L('நிலை', 'Status') + ': ' + L('பயணம் முடிந்தது', 'Trip completed'), M, y, { w: 600, s: 29 });
  y += 54;
  // Commission section: driver/Admin copy only, never customer copy
  if (view !== 'book' && bill.commission != null) {
    rr(M, y, CW, 128, 16, '#ffffff', BLK);
    text(L('ஓட்டுநர் / நிர்வாகி பகுதி', 'Driver / Admin section'), M + 30, y + 46, { w: 800, s: 27 });
    text(L('தரகு குறைக்கப்பட்டது', 'Commission deducted') + ': ₹' + bill.commission + '   ·   ' + L('ஓட்டுநருக்கு', 'Driver net') + ': ₹' + (bill.driverNet ?? '-'), M + 30, y + 96, { s: 29 });
    y += 162;
  }
  // Thank you + footer (fixed at page bottom)
  const fy = Math.max(y + 30, H - 280);
  x.strokeStyle = YEL; x.lineWidth = 5; x.beginPath(); x.moveTo(M, fy); x.lineTo(W - M, fy); x.stroke();
  text('🙏 ' + L('YT Cabs-ஐ தேர்ந்தெடுத்ததற்கு நன்றி!', 'Thank you for choosing YT Cabs!'), W / 2, fy + 62, { w: 800, s: 36, a: 'center' });
  text(L('உங்கள் பயணம் இனிதாக அமைந்தது என்று நம்புகிறோம்.', 'We hope you had a pleasant journey.'), W / 2, fy + 112, { s: 29, c: GRY, a: 'center' });
  text('YT Cabs · 54, Velliyampalayam, Vettamangalam West, Noyyal Post, Karur, Tamil Nadu 639117', W / 2, fy + 176, { s: 25, c: GRY, a: 'center' });
  text('📞 7904802980 · yt-cabs.islive.here', W / 2, fy + 222, { w: 700, s: 27, a: 'center' });
  text(L('இது கணினியால் உருவாக்கப்பட்ட ரசீது.', 'This is a computer-generated bill.'), W / 2, fy + 266, { s: 23, c: GRY, a: 'center' });
  const a = document.createElement('a'); a.download = 'yt-cabs-bill-' + billNo + '.png'; a.href = c.toDataURL('image/png'); a.click();
}

// ---------- driver ----------
const driverApkCard = () => `<div class="card sheet-static"><h3 class="card-title">📱 ${L('ஓட்டுநர் App','Driver App')} v2.5</h3>
  <p class="muted">${L('புதிய ஓட்டுநர் App-ஐ இங்கிருந்து download செய்து install செய்யுங்கள். பழைய App இருந்தால் இது அதன் மேலேயே update ஆகும்.','Download and install the latest Driver App here. If you already have the app, this updates it in place.')}</p>
  <a href="/downloads/yt-cabs-driver.apk" download="yt-cabs-driver.apk"><button type="button" class="big yellow">⬇️ ${L('Driver App download செய்','Download Driver App')} (v2.5)</button></a>
  <p class="muted">Android · v2.5</p></div>`;
function renderDriver() {
  if (!token('driver')) {
    app.innerHTML = `<div class="card sheet-static"><h3 class="card-title">🧑‍✈️ ${L('ஓட்டுநர்', 'Driver')} ${t('login')}</h3>
    <label>${t('phone')}</label><input id="dphone" inputmode="tel" autocomplete="tel" placeholder="98XXXXXXXX"><label>${t('password')}</label><input id="dpass" type="password" autocomplete="current-password">
    ${turnstileSlot('ts-dlogin')}
    <button class="big" id="dlogin">${t('login')}</button></div>
    <div class="card sheet-static"><h3 class="card-title">✨ ${L('புதிய ஓட்டுநர்', 'New Driver')} ${t('register')}</h3>
    <label>${t('name')}</label><input id="rname"><label>${t('phone')}</label><input id="rphone">
    <label>${t('password')}</label><input id="rpass" type="password">
    <label>${docLabel('profile')}</label>${photoField('rphoto')}
    <label>🚗 ${L('வாகனப் படம்', 'Vehicle photo')}</label>${photoField('rvehPhoto')}
    <label>${L('வாகன எண்', 'Vehicle number')}</label><input id="rveh"><label>${L('வாகன மாதிரி', 'Car model')}</label><input id="rmodel">
    <label>${L('வாகன வகை', 'Car type')}</label><select id="rtype">${['Mini', 'Sedan', 'SUV'].map(v => `<option value="${v}"${v === 'Sedan' ? ' selected' : ''}>${carTypeLabel(v)}</option>`).join('')}</select>
    ${['licence', 'rc', 'permit', 'insurance', 'pollution'].map(k => `<label>${docLabel(k)} ${L('படம்', 'photo')}</label>${photoField('doc_' + k)}<label>${docLabel(k)} ${L('காலாவதி', 'expiry')}</label><input id="exp_${k}" type="date">`).join('')}
    ${turnstileSlot('ts-dreg')}
    <button class="big" id="dreg">${t('register')}</button><p class="muted">${L('ஆவணங்கள் சரிபார்க்கப்படும். நிர்வாகி ஒப்புதல் கொடுத்ததும் உள்நுழையலாம்.', 'Documents will be checked. You can login after Admin approval.')}</p></div>` + driverApkCard();
    mountTurnstile();
    $('#dlogin').onclick = async () => {
      try { const r = await api('/api/login-driver', { body: { phone: $('#dphone').value.trim(), password: $('#dpass').value.trim(), turnstileToken: turnstileToken('ts-dlogin') } }); saveToken('driver', r.token); renderDriver(); }
      catch (e) { resetTurnstile('ts-dlogin'); alert(e.message); }
    };
    $('#dreg').onclick = async () => {
      try {
        const docs = {};
        for (const k of ['licence', 'rc', 'permit', 'insurance', 'pollution']) docs[k] = { img: await fileToDataUrl($('#doc_' + k)), expiry: $('#exp_' + k).value };
        await api('/api/register-driver', { body: { name: $('#rname').value, phone: $('#rphone').value, password: $('#rpass').value, turnstileToken: turnstileToken('ts-dreg'), photo: await fileToDataUrl($('#rphoto')), vehiclePhoto: await fileToDataUrl($('#rvehPhoto')), vehicleNo: $('#rveh').value, carModel: $('#rmodel').value, carType: $('#rtype').value, docs } });
        alert(L('✅ பதிவு முடிந்தது. நிர்வாகி ஒப்புதலுக்காகக் காத்திருங்கள்.', '✅ Registered. Please wait for Admin approval.'));
      } catch (e) { resetTurnstile('ts-dreg'); alert(e.message); }
    };
    return;
  }
  app.innerHTML = `<div id="map" class="hero-map driver-map"></div><div class="card sheet driver-sheet" id="driverBox"><div class="grab"></div><p class="muted" style="text-align:center">${L('வருகிறது…', 'Loading…')}</p></div>` + driverApkCard();
  initMap();
  if (!driverState) { // instant home from last known state; fresh state
    // replaces it in background. Offer/active trip are NEVER cached (stale
    // trip actions would be dangerous); only identity/wallet/online status.
    try { const c = JSON.parse(store.get('yt_driver_cache') || 'null');
      if (c && c.me && c.me.name) { driverState = { ...c, offer: null, active: null, done: [], cancelled: [], __cached: true }; drawDriver(); } } catch {}
  } else drawDriver();
  refreshDriver();
}
let driverRefreshBusy = false;
async function refreshDriver() {
  if (view !== 'driver' || !token('driver') || driverRefreshBusy) return;
  driverRefreshBusy = true;
  try { driverState = await api('/api/driver/state', { timeoutMs: 9000 }, 'driver');
    try { const m = { ...driverState.me }; delete m.photo; // photo data-URL too big for localStorage
      store.set('yt_driver_cache', JSON.stringify({ me: m, wallet: { balance: driverState.wallet?.balance ?? m.walletBalance ?? 0, history: [], recharges: [] }, upiId: driverState.upiId || '' })); } catch {}
    if ((driverState.me?.online || driverState.active) && watchId == null && token('driver')) startWatch(); // GPS from online moment, before any booking; resume after reopen
    if (!driverFormBusy()) drawDriver(); // never wipe odometer/waiting/toll/photo while typing (5s refresh)
  } catch (e) {
    if (e.status === 401) { clearToken('driver'); renderDriver(); }
    else if (!driverState) { const box = $('#driverBox'); if (box) box.innerHTML = `<p>⚠️ ${L('வரவில்லை', 'Could not load')}: ${esc(e.message)}</p><p class="muted">${L('உள்நுழைவு அப்படியே உள்ளது — இணையத்தைச் சரிபார்த்து மீண்டும் முயலுங்கள்.', 'Your login is kept — check connection and try again.')}</p><button class="big" onclick="refreshDriver()">${L('மீண்டும் முயல்', 'Try again')}</button>`; }
  } finally { driverRefreshBusy = false; }
}
let audioCtx = null, alertTimer = null, alertOfferId = null;
function ensureAudio() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    // silent buffer inside a user gesture fully unlocks iOS/WebView audio
    const buf = audioCtx.createBuffer(1, 1, 22050), src = audioCtx.createBufferSource();
    src.buffer = buf; src.connect(audioCtx.destination); src.start(0);
  } catch {}
  return audioCtx;
}
document.addEventListener('pointerdown', () => { if (token('driver') || token('customer')) ensureAudio(); }, { passive: true });
function ringOnce() { // loud multi-tone ring (layered, compressor) — not a single low beep
  if (!alertSoundOn) { if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 600]); return; }
  const ctx = ensureAudio(); if (!ctx) return;
  if (ctx.state === 'suspended') { ctx.resume().then(() => ringOnce()).catch(() => {}); if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 600]); return; }
  try {
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    [1568, 2093, 2637, 2093, 1568, 2637].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + i * 0.16;
      o.type = 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.9, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
      o.connect(g); g.connect(comp); o.start(t0); o.stop(t0 + 0.16);
    });
  } catch {}
  if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 600]);
}
function startAlert(offerId) {
  if (alertTimer && alertOfferId === offerId) return; // already ringing for this offer
  stopAlert(); alertOfferId = offerId; ringOnce();
  alertTimer = setInterval(ringOnce, 2200); // repeat until accept/reject/offer gone
}
function stopAlert() { if (alertTimer) clearInterval(alertTimer); alertTimer = null; alertOfferId = null; if (navigator.vibrate) navigator.vibrate(0); }
function beep() { ensureAudio(); ringOnce(); }
function assignedChime() { // short two-tone: driver assigned (customer)
  const ctx = ensureAudio(); if (!ctx || ctx.state === 'suspended') { if (navigator.vibrate) navigator.vibrate(200); return; }
  try { [1047, 1568].forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + i * 0.18;
    o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
    o.connect(g); g.connect(ctx.destination); o.start(t0); o.stop(t0 + 0.18); }); } catch {}
  if (navigator.vibrate) navigator.vibrate(200);
}
let driverFormCache = {};
const PROFILE_FIELDS = ['#pName', '#pPhone', '#pPass', '#pVeh', '#pModel', '#pType', '#pexp_licence', '#pexp_rc', '#pexp_permit', '#pexp_insurance', '#pexp_pollution'];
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
  const inPeriod = v => { if (tripPeriod === 'all') return true; const day = istDay(v); if (!day) return false;
    if (tripPeriod === 'today') return day === istDay(Date.now());
    if (tripPeriod === 'yesterday') return day === istDay(Date.now() - 86400000);
    return day >= istDay(Date.now() - 6 * 86400000) && day <= istDay(Date.now()); };
  const tripMatch = b => { const q = tripSearch.trim().toLowerCase();
    return !q || [b.pickup, b.drop, b.name, b.code].join(' ').toLowerCase().includes(q); };
  const doneAll = [...(s.done || [])].sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
  const cancAll = [...(s.cancelled || [])].sort((a, b) => (b.cancelledAt || b.createdAt || 0) - (a.cancelledAt || a.createdAt || 0));
  const doneF = tripStatus === 'cancelled' ? [] : doneAll.filter(b => inPeriod(b.completedAt || b.startedAt || b.createdAt) && tripMatch(b));
  const cancF = tripStatus === 'completed' ? [] : cancAll.filter(b => inPeriod(b.cancelledAt || b.createdAt) && tripMatch(b));
  const earnedTotal = doneF.reduce((a, b) => a + (b.bill?.total || 0), 0);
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
    <p class="muted" id="gpsMsg">${s.me.online ? '📍 ' + L('GPS இயங்குகிறது — வரைபடத்தில் உடனே தெரிவீர்கள்.', 'GPS is on — you show on the map immediately.') : ''}</p>
  </div>`}
  ${offer ? `<div class="card"><h3>🔔 ${L('புதிய பயணம்!', 'New order!')} ${offer.offerDistKm ?? ''} km · ${L('வரும் நேரம் சுமார்', 'ETA')} ${offer.etaMin ?? ''} ${L('நிமிடம்', 'm
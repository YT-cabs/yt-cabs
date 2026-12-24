// YT Cabs standalone frontend. Geolocation works here because the page is
// top-level (not inside an iframe) on the free-hosting subdomain.
const $ = s => document.querySelector(s);
const app = $('#app');
let lang = localStorage.getItem('yt_lang') || 'ta';
let view = 'book';
let settings = { first5Fare: 100, waitingPerHour: 100, sosPhone: '' };
let myPos = null, pickupPos = null, dropPos = null, estKm = null, map = null, markers = {};
let trackBooking = null, driverState = null, adminState = null, adminTab = 'today';
let wakeLock = null, watchId = null, lastOfferId = null;

const T = {
  ta: { book: 'புக் செய்', track: 'டிராக்', banner: f => `நகர எல்லைக்குள் / லோக்கல்: முதல் 5 km ₹${f} மட்டும்!`, pickup: 'Pickup இடம்', drop: 'Drop இடம்', name: 'பெயர்', phone: 'Mobile number', when: 'Date / Time', fare: 'தோராய கட்டணம்', allowLoc: '📍 Location Allow பண்ண இங்கே தட்டுங்க', login: 'Login', register: 'Register', password: 'Password', logout: 'Logout', code: 'Booking code', search: 'பார்', waiting: 'Driver-க்காக காத்திருக்கிறது…', bill: 'Bill download' },
  en: { book: 'Book', track: 'Track', banner: f => `City limits / local: First 5 km ₹${f} only!`, pickup: 'Pickup place', drop: 'Drop place', name: 'Name', phone: 'Mobile number', when: 'Date / Time', fare: 'Approx fare', allowLoc: '📍 Tap here to allow location', login: 'Login', register: 'Register', password: 'Password', logout: 'Logout', code: 'Booking code', search: 'View', waiting: 'Waiting for a driver…', bill: 'Download bill' }
};
const t = k => T[lang][k] || k;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const token = role => localStorage.getItem('yt_token_' + role);
async function api(path, opts = {}, role) {
  const r = await fetch(path, { method: opts.body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(role && token(role) ? { Authorization: 'Bearer ' + token(role) } : {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || r.status);
  return j;
}
function fileToDataUrl(input) {
  return new Promise(res => { const f = input.files && input.files[0]; if (!f) return res(''); const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); });
}
function getLocation(cb) { // must be called from a tap
  if (!navigator.geolocation) return alert('GPS not supported');
  navigator.geolocation.getCurrentPosition(p => { myPos = { lat: p.coords.latitude, lng: p.coords.longitude }; cb && cb(myPos); },
    e => alert('Location block: ' + e.message + '\nPhone Settings → Location ON, browser-க்கு Allow கொடுங்க.'), { enableHighAccuracy: true, timeout: 15000 });
}
async function geocode(q) {
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q + ', Tamil Nadu, India'));
  const j = await r.json(); return j[0] ? { lat: +j[0].lat, lng: +j[0].lon } : null;
}
async function routeKm(a, b) {
  try {
    const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=false`);
    const j = await r.json(); if (j.routes && j.routes[0]) return j.routes[0].distance / 1000;
  } catch {}
  const R = 6371, rad = x => x * Math.PI / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h)) * 1.3;
}
function initMap(center) {
  const el = $('#map'); if (!el || typeof L === 'undefined') return;
  if (map) { map.remove(); map = null; markers = {}; }
  map = L.map('map').setView([center?.lat || 10.9601, center?.lng || 78.0766], 13); // Karur
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(map);
}
function setMarker(key, pos, label) {
  if (!map || !pos) return;
  if (markers[key]) markers[key].setLatLng([pos.lat, pos.lng]);
  else markers[key] = L.marker([pos.lat, pos.lng]).addTo(map).bindPopup(label || key);
}
function fareInfo() {
  const km = estKm ? estKm.toFixed(1) : '?';
  showModal(`<h3>${t('fare')}</h3><p>${km} km</p>
  <p>Waiting: ₹${settings.waitingPerHour}/hour${estKm > 50 ? ' (முதல் 1 hour free — 50 km-க்கு மேல்)' : ' (50 km-க்குள் free hour கிடையாது)'}</p>
  <p><b>Toll/Parking Extra — customer தான் கட்டணும்</b></p><p class="muted">Final fare odometer படி.</p>`);
}
const aiBadge = v => v === 'correct' ? '✅ AI correct' : v === 'wrong' ? '❌ AI wrong' : '⚠️ AI uncertain — manual check';
function aiDocHtml(d) {
  if (!d.aiDocs) return '<p class="muted">AI document check: not run (old registration) — manual check</p>';
  const a = d.aiDocs;
  return `<p><b>${aiBadge(a.overall)}</b> <span class="muted">(${esc(a.status)}${a.checkedAt ? ' · ' + new Date(a.checkedAt).toLocaleString() : ''})</span></p>` +
    Object.entries(a.docs || {}).map(([k, v]) => {
      const e = v.extracted || {};
      const bits = [e.name && 'name: ' + e.name, e.vehicleNo && 'vehicle: ' + e.vehicleNo, e.docNo && 'no: ' + e.docNo, e.expiry && 'expiry: ' + e.expiry].filter(Boolean).join(' · ');
      return `<p>${aiBadge(v.verdict)} <b>${esc(k)}</b>${v.reason ? ' — ' + esc(v.reason) : ''}${bits ? '<br><span class="muted">' + esc(bits) + '</span>' : ''}</p>`;
    }).join('');
}
function showModal(html) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="card">${html}<button class="big" onclick="this.closest('.modal').remove()">OK</button></div>`;
  document.body.appendChild(m);
}

// ---------- customer booking ----------
function renderBook() {
  const logged = token('customer');
  const savedName = localStorage.getItem('yt_cust_name') || '', savedPhone = localStorage.getItem('yt_cust_phone') || '';
  app.innerHTML = `<div id="map" class="hero-map"></div><div class="card sheet"><div class="grab"></div><h2 class="hero-title">${lang==='ta'?'எங்கே போகணும்?':'Where to?'}</h2><p class="hero-sub">${lang==='ta'?'கரூரில் நம்பகமான cab — உடனே book செய்யுங்க':'Reliable cabs in Karur — book in seconds'}</p>
    ${logged ? `<p>👋 ${esc(savedName)} <button class="ghost" id="logout">${t('logout')}</button></p>` :
      `<details><summary>${t('login')} / ${t('register')}</summary>
       <label>${t('name')}</label><input id="cname"><label>${t('phone')}</label><input id="cphone" inputmode="tel">
       <label>${t('password')}</label><input id="cpass" type="password">
       <div class="row"><button id="clogin">${t('login')}</button><button id="creg" class="ghost">${t('register')}</button></div></details>`}
    <button class="big loc-btn" id="allowLoc">${t('allowLoc')}</button>
    <div class="route-box"><div class="route-row"><span class="dot pickup-dot"></span><div class="route-field"><label>${t('pickup')}</label><input id="pickup" placeholder="Karur bus stand"></div></div><div class="route-line"></div><div class="route-row"><span class="dot drop-dot"></span><div class="route-field"><label>${t('drop')}</label><input id="drop" placeholder="Erode"></div></div></div>
    <div class="row"><div><label>${t('name')}</label><input id="name" value="${esc(savedName)}"></div>
    <div><label>${t('phone')}</label><input id="phone" inputmode="tel" value="${esc(savedPhone)}"></div></div>
    <label>${t('when')}</label><input id="when" type="datetime-local">
    <div class="fare-bar"><p class="fare" id="fareBox"></p></div>
    <button class="big" id="bookBtn">🚕 ${t('book')}</button>
    <p class="muted" id="bookMsg"></p></div>`;
  initMap(myPos);
  $('#allowLoc').onclick = () => getLocation(async pos => {
    pickupPos = pos; setMarker('pickup', pos, 'Pickup'); map && map.setView([pos.lat, pos.lng], 15);
    try { const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${pos.lat}&lon=${pos.lng}`); const j = await r.json(); if (j.display_name) $('#pickup').value = j.display_name.split(',').slice(0, 3).join(','); } catch {}
    updateFare();
  });
  const upd = () => updateFare();
  $('#pickup').onchange = upd; $('#drop').onchange = upd;
  $('#bookBtn').onclick = async () => {
    try {
      const r = await api('/api/book', { body: { pickup: $('#pickup').value, drop: $('#drop').value, name: $('#name').value, phone: $('#phone').value, when: $('#when').value, pickupLat: pickupPos?.lat, pickupLng: pickupPos?.lng, dropLat: dropPos?.lat, dropLng: dropPos?.lng, estKm } }, 'customer');
      localStorage.setItem('yt_track', JSON.stringify({ phone: $('#phone').value, code: r.booking.code }));
      $('#bookMsg').innerHTML = `✅ Booked! Code: <b>${r.booking.code}</b> — Track tab-ல பாருங்க.`;
      view = 'track'; syncTabs(); renderTrack();
    } catch (e) { alert(e.message); }
  };
  const custAuth = async path => {
    try {
      const r = await api(path, { body: { name: $('#cname').value, phone: $('#cphone').value, password: $('#cpass').value } });
      localStorage.setItem('yt_token_customer', r.token); localStorage.setItem('yt_cust_name', r.name); localStorage.setItem('yt_cust_phone', r.phone);
      renderBook();
    } catch (e) { alert(e.message); }
  };
  if ($('#clogin')) { $('#clogin').onclick = () => custAuth('/api/login-customer'); $('#creg').onclick = () => custAuth('/api/register-customer'); }
  if ($('#logout')) $('#logout').onclick = () => { localStorage.removeItem('yt_token_customer'); renderBook(); };
}
async function updateFare() {
  const p = $('#pickup')?.value, d = $('#drop')?.value;
  if (!p || !d) return;
  if (!pickupPos) pickupPos = await geocode(p);
  dropPos = await geocode(d);
  if (!pickupPos || !dropPos) return;
  setMarker('pickup', pickupPos, 'Pickup'); setMarker('drop', dropPos, 'Drop');
  estKm = await routeKm(pickupPos, dropPos);
  const est = await api('/api/estimate?km=' + estKm.toFixed(2));
  const box = $('#fareBox');
  if (box) box.innerHTML = `${estKm.toFixed(1)} km · ₹${est.fare} <button class="info" id="fareInfo">i</button>`;
  const fi = $('#fareInfo'); if (fi) fi.onclick = fareInfo;
}

// ---------- track / live cab ----------
function renderTrack() {
  const saved = JSON.parse(localStorage.getItem('yt_track') || '{}');
  app.innerHTML = `<div class="card sheet-static"><h2 class="hero-title">${lang==='ta'?'உங்க cab எங்கே?':'Track your cab'}</h2><label>${t('phone')}</label><input id="tphone" value="${esc(saved.phone || '')}">
  <label>${t('code')}</label><input id="tcode" value="${esc(saved.code || '')}">
  <button class="big" id="tsearch">${t('search')}</button><div id="trackOut"></div></div><div id="map"></div>`;
  initMap();
  const load = async () => {
    try {
      const r = await api('/api/lookup', { body: { phone: $('#tphone').value, code: $('#tcode').value } });
      trackBooking = r.booking; drawTrack();
    } catch (e) { $('#trackOut').innerHTML = '<p class="muted">' + esc(e.message) + '</p>'; }
  };
  $('#tsearch').onclick = load;
  if (saved.phone && saved.code) load();
}
function drawTrack() {
  const b = trackBooking; if (!b) return;
  const d = b.driver;
  $('#trackOut').innerHTML = `<p><span class="pill">${esc(b.status)}</span> ${esc(b.pickup)} → ${esc(b.drop)}</p>
  ${b.etaMin && b.status === 'offered' ? `<p>ETA ~${b.etaMin} min</p>` : ''}
  ${['waiting', 'offered'].includes(b.status) ? `<p>${t('waiting')}</p>` : ''}
  ${d && ['accepted', 'started', 'completed'].includes(b.status) ? `<div class="row"><img class="avatar" src="${d.photo || ''}"><div>
    <b>${esc(d.name)}</b> ${d.rating ? '⭐' + d.rating : ''}<br>${esc(d.carModel)} · <b>${esc(d.vehicleNo)}</b><br>
    <a href="tel:${esc(d.phone)}"><button class="green">📞 Call</button></a></div></div>` : ''}
  ${b.bill ? `<p class="fare">₹${b.bill.total}</p><p>${b.bill.km} km · fare ₹${b.bill.distanceFare} · waiting ₹${b.bill.waitingCharge} · toll ₹${b.bill.toll} · parking ₹${b.bill.parking}</p>
    <button id="billBtn">${t('bill')}</button>
    <div class="stars" id="stars">${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" class="${b.rating >= n ? 'on' : ''}">★</button>`).join('')}</div>` : ''}
  ${['accepted', 'started'].includes(b.status) ? `<button class="sos" id="sosBtn">🆘 SOS</button>` : ''}`;
  if (b.pickupLat) setMarker('pickup', { lat: b.pickupLat, lng: b.pickupLng }, 'Pickup');
  if (d && d.lat) { setMarker('cab', { lat: d.lat, lng: d.lng }, 'Cab'); map && map.setView([d.lat, d.lng], 14); }
  const bb = $('#billBtn'); if (bb) bb.onclick = () => downloadBill(b);
  document.querySelectorAll('#stars button').forEach(s => s.onclick = async () => {
    await api('/api/rate', { body: { bookingId: b.id, code: b.code, stars: +s.dataset.n } }); alert('⭐ Thanks!');
  });
  const sos = $('#sosBtn'); if (sos) sos.onclick = () => getLocation(async pos => {
    await api('/api/sos', { body: { bookingId: b.id, by: 'customer', lat: pos.lat, lng: pos.lng } });
    showModal(`<h3>🆘 SOS sent to Admin</h3><p><a href="tel:112"><button class="danger big">📞 112</button></a></p>${settings.sosPhone ? `<p><a href="tel:${settings.sosPhone}"><button class="big">📞 Owner</button></a></p>` : ''}`);
  });
}
function downloadBill(b) {
  const c = document.createElement('canvas'); c.width = 700; c.height = 900;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 700, 900); x.fillStyle = '#000';
  x.font = 'bold 40px sans-serif'; x.fillText('YT Cabs · கரூர்', 40, 70); x.font = '26px sans-serif';
  const lines = [new Date(b.completedAt || Date.now()).toLocaleString(), `${b.name} · ${b.phone}`, `${b.pickup} → ${b.drop}`,
    `Distance: ${b.bill.km} km`, `Fare: ₹${b.bill.distanceFare}`, `Waiting: ₹${b.bill.waitingCharge}`,
    `Toll: ₹${b.bill.toll}`, `Parking: ₹${b.bill.parking}`, `TOTAL: ₹${b.bill.total}`];
  lines.forEach((l, i) => x.fillText(l, 40, 140 + i * 55));
  const a = document.createElement('a'); a.download = 'yt-cabs-bill.png'; a.href = c.toDataURL('image/png'); a.click();
}

// ---------- driver ----------
function renderDriver() {
  if (!token('driver')) {
    app.innerHTML = `<div class="card sheet-static"><h3 class="card-title">🧑‍✈️ Driver ${t('login')}</h3>
    <label>${t('phone')}</label><input id="dphone"><label>${t('password')}</label><input id="dpass" type="password">
    <button class="big" id="dlogin">${t('login')}</button></div>
    <div class="card sheet-static"><h3 class="card-title">✨ New Driver ${t('register')}</h3>
    <label>${t('name')}</label><input id="rname"><label>${t('phone')}</label><input id="rphone">
    <label>${t('password')}</label><input id="rpass" type="password">
    <label>Profile photo</label><input id="rphoto" type="file" accept="image/*">
    <label>Vehicle number</label><input id="rveh"><label>Car model</label><input id="rmodel">
    <label>Car type</label><select id="rtype"><option>Mini</option><option selected>Sedan</option><option>SUV</option></select>
    ${['licence', 'rc', 'permit', 'insurance', 'pollution'].map(k => `<label>${k} photo</label><input id="doc_${k}" type="file" accept="image/*"><label>${k} expiry</label><input id="exp_${k}" type="date">`).join('')}
    <button class="big" id="dreg">${t('register')}</button><p class="muted">Documents AI check ஆகும். Admin approve பண்ணதும் login பண்ணலாம்.</p></div>`;
    $('#dlogin').onclick = async () => {
      try { const r = await api('/api/login-driver', { body: { phone: $('#dphone').value, password: $('#dpass').value } }); localStorage.setItem('yt_token_driver', r.token); renderDriver(); }
      catch (e) { alert(e.message); }
    };
    $('#dreg').onclick = async () => {
      const docs = {};
      for (const k of ['licence', 'rc', 'permit', 'insurance', 'pollution']) docs[k] = { img: await fileToDataUrl($('#doc_' + k)), expiry: $('#exp_' + k).value };
      try {
        await api('/api/register-driver', { body: { name: $('#rname').value, phone: $('#rphone').value, password: $('#rpass').value, photo: await fileToDataUrl($('#rphoto')), vehicleNo: $('#rveh').value, carModel: $('#rmodel').value, carType: $('#rtype').value, docs } });
        alert('✅ Registered. Admin approval-க்கு wait பண்ணுங்க.');
      } catch (e) { alert(e.message); }
    };
    return;
  }
  app.innerHTML = `<div class="card" id="driverBox">Loading…</div><div id="map"></div>`;
  initMap();
  refreshDriver();
}
async function refreshDriver() {
  if (view !== 'driver' || !token('driver')) return;
  try { driverState = await api('/api/driver/state', {}, 'driver'); drawDriver(); } catch (e) { if (String(e.message).includes('login')) { localStorage.removeItem('yt_token_driver'); renderDriver(); } }
}
function beep() {
  try { const ctx = new (window.AudioContext || window.webkitAudioContext)(); const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 1568; g.gain.value = .9; o.connect(g); g.connect(ctx.destination); o.start(); setTimeout(() => o.stop(), 700); } catch {}
  navigator.vibrate && navigator.vibrate([300, 100, 300]);
}
function drawDriver() {
  const s = driverState; if (!s) return;
  const box = $('#driverBox'); if (!box) return;
  const offer = s.offer, active = s.active;
  if (offer && offer.id !== lastOfferId) { lastOfferId = offer.id; beep(); }
  box.innerHTML = `<p><b>${esc(s.me.name)}</b> <span class="pill ${s.me.online ? 'on' : 'off'}">${s.me.online ? 'ONLINE' : 'OFFLINE'}</span>
    ${s.me.blocked ? '<span class="pill off">Commission pending — order வராது</span>' : ''}
    <button class="ghost" id="dlogout">${t('logout')}</button></p>
  <div class="row"><button class="green" id="goOnline">🟢 ONLINE (GPS)</button><button class="danger" id="goOffline">🔴 OFFLINE</button></div>
  <div class="row"><button class="ghost" id="wakeBtn">Screen ON வை</button><button class="ghost" id="soundBtn">🔔 Alert sound test</button></div>
  ${offer ? `<div class="card"><h3>🔔 New order! ${offer.offerDistKm ?? ''} km · ETA ${offer.etaMin ?? ''} min</h3>
    <p>${esc(offer.pickup)} → ${esc(offer.drop)}<br>${esc(offer.name)} · ${esc(offer.phone)} ${offer.estFare ? '· ~₹' + offer.estFare : ''}</p>
    <div class="row"><button class="green" id="acceptBtn">Accept</button><button class="danger" id="rejectBtn">Reject</button></div></div>` : ''}
  ${active ? `<div class="card"><h3>${esc(active.status)}: ${esc(active.pickup)} → ${esc(active.drop)}</h3>
    <p>${esc(active.name)} · <a href="tel:${esc(active.phone)}">${esc(active.phone)}</a></p>
    ${active.status === 'accepted' ? `<label>Starting odometer km</label><input id="odo" type="number"><label>Photo</label><input id="odoPhoto" type="file" accept="image/*"><button class="big" id="startBtn">▶ Trip Start</button>` : `
    <label>Ending odometer km</label><input id="odo" type="number"><label>Photo</label><input id="odoPhoto" type="file" accept="image/*">
    <label>Waiting hours</label><input id="waitH" type="number" step="0.5" value="0">
    <div class="row"><div><label>Toll ₹</label><input id="toll" type="number" value="0"></div><div><label>Parking ₹</label><input id="park" type="number" value="0"></div></div>
    <button class="big" id="endBtn">⏹ Trip End</button>`}
    <button class="sos" id="dSos">🆘 SOS</button></div>` : ''}
  ${s.done.map(b => `<div class="card"><p>${esc(b.pickup)} → ${esc(b.drop)} · ₹${b.bill.total} ${b.rating ? '⭐' + b.rating : ''}</p>
    ${b.bill.commission > 0 && !b.commissionPaid ? `<p><b>YT Cabs commission: ₹${b.bill.commission}</b></p>
      <div class="row">${['Google Pay', 'PhonePe', 'Paytm'].map(a => `<button class="payBtn" data-amt="${b.bill.commission}">${a}</button>`).join('')}</div>
      <img class="doc" style="width:180px" src="https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent('upi://pay?pa=' + s.upiId + '&pn=YT%20Cabs&am=' + b.bill.commission + '&cu=INR')}">
      <label>Payment screenshot</label><input type="file" accept="image/*" class="proof">
      <label>UPI transaction ID</label><input class="txn">
      <button class="big paidBtn" data-id="${b.id}">Commission paid ✅</button>` : '<p class="muted">Commission settled</p>'}
    <button class="ghost billBtn" data-id="${b.id}">${t('bill')}</button></div>`).join('')}`;
  $('#dlogout').onclick = () => { localStorage.removeItem('yt_token_driver'); stopWatch(); renderDriver(); };
  $('#goOnline').onclick = () => startWatch();
  $('#goOffline').onclick = async () => { stopWatch(); await api('/api/driver/offline', { body: {} }, 'driver'); refreshDriver(); };
  $('#soundBtn').onclick = beep;
  $('#wakeBtn').onclick = async () => { try { wakeLock = await navigator.wakeLock.request('screen'); alert('Screen ON இருக்கும் (battery கவனம்)'); } catch { alert('Wake lock support இல்லை'); } };
  if ($('#acceptBtn')) $('#acceptBtn').onclick = async () => { await api('/api/driver/accept', { body: { bookingId: offer.id } }, 'driver'); refreshDriver(); };
  if ($('#rejectBtn')) $('#rejectBtn').onclick = async () => { await api('/api/driver/reject', { body: { bookingId: offer.id } }, 'driver'); refreshDriver(); };
  if ($('#startBtn')) $('#startBtn').onclick = async () => { await api('/api/driver/start', { body: { bookingId: active.id, odo: $('#odo').value, photo: await fileToDataUrl($('#odoPhoto')) } }, 'driver'); refreshDriver(); };
  if ($('#endBtn')) $('#endBtn').onclick = async () => {
    try { await api('/api/driver/end', { body: { bookingId: active.id, odo: $('#odo').value, photo: await fileToDataUrl($('#odoPhoto')), waitingHrs: $('#waitH').value, toll: $('#toll').value, parking: $('#park').value } }, 'driver'); refreshDriver(); }
    catch (e) { alert(e.message); }
  };
  if ($('#dSos')) $('#dSos').onclick = () => getLocation(async pos => { await api('/api/sos', { body: { bookingId: active.id, by: 'driver', lat: pos.lat, lng: pos.lng } }); alert('🆘 SOS sent'); });
  document.querySelectorAll('.payBtn').forEach(btn => btn.onclick = () => {
    location.href = `upi://pay?pa=${encodeURIComponent(s.upiId)}&pn=YT%20Cabs&am=${btn.dataset.amt}&cu=INR`;
  });
  document.querySelectorAll('.paidBtn').forEach(btn => btn.onclick = async () => {
    const card = btn.closest('.card');
    try { await api('/api/driver/commission-paid', { body: { bookingId: btn.dataset.id, proofImg: await fileToDataUrl(card.querySelector('.proof')), txnId: card.querySelector('.txn').value } }, 'driver'); refreshDriver(); }
    catch (e) { alert(e.message); }
  });
  document.querySelectorAll('.billBtn').forEach(btn => btn.onclick = () => downloadBill(s.done.find(x => x.id === btn.dataset.id)));
  if (s.me.lat) { setMarker('me', { lat: s.me.lat, lng: s.me.lng }, 'You'); }
}
function startWatch() {
  if (!navigator.geolocation) return alert('GPS not supported');
  stopWatch();
  watchId = navigator.geolocation.watchPosition(async p => {
    myPos = { lat: p.coords.latitude, lng: p.coords.longitude };
    try { await api('/api/driver/location', { body: myPos }, 'driver'); } catch {}
    setMarker('me', myPos, 'You');
  }, e => alert('Location block: ' + e.message), { enableHighAccuracy: true, maximumAge: 5000 });
  setTimeout(refreshDriver, 1500);
}
function stopWatch() { if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null; }

// ---------- admin ----------
function renderAdmin() {
  if (!token('admin')) {
    app.innerHTML = `<div class="card sheet-static"><h3 class="card-title">🛠 Admin ${t('login')}</h3><label>${t('password')}</label><input id="apass" type="password">
    <button class="big" id="alogin">${t('login')}</button></div>`;
    $('#alogin').onclick = async () => {
      try { const r = await api('/api/login-admin', { body: { password: $('#apass').value } }); localStorage.setItem('yt_token_admin', r.token); renderAdmin(); }
      catch (e) { alert(e.message); }
    };
    return;
  }
  app.innerHTML = `<div class="row admin-tabs">${['today', 'customers', 'drivers', 'bookings', 'commission', 'settings', 'map'].map(k =>
    `<button class="${adminTab === k ? '' : 'ghost'}" data-tab="${k}">${k}</button>`).join('')}</div><div id="adminBox">Loading…</div><div id="map"></div>`;
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { adminTab = b.dataset.tab; renderAdmin(); });
  initMap(); refreshAdmin();
}
async function refreshAdmin() {
  if (view !== 'admin' || !token('admin')) return;
  try { adminState = await api('/api/admin/state', {}, 'admin'); drawAdmin(); } catch {}
}
function drawAdmin() {
  const s = adminState, box = $('#adminBox'); if (!s || !box) return;
  if (s.sos.length && adminTab === 'today') box.dataset.sos = '1';
  if (adminTab === 'today') box.innerHTML = `<div class="card"><h3>இன்று</h3>
    <p>Trips: <b>${s.today.trips}</b> · Revenue: <b>₹${s.today.revenue}</b> · Commission: <b>₹${s.today.commission}</b></p>
    <p>Online drivers: ${s.drivers.filter(d => d.online).length} / ${s.drivers.length}</p>
    ${s.sos.map(x => `<p>🆘 ${esc(x.by)} · ${esc(x.phone)} · ${esc(x.pickup)} · ${new Date(x.at).toLocaleTimeString()} ${x.lat ? `<a target="_blank" href="https://maps.google.com/?q=${x.lat},${x.lng}">map</a>` : ''}</p>`).join('')}
    <button class="ghost" id="alogout">${t('logout')}</button></div>`;
  if (adminTab === 'customers') box.innerHTML = `<div class="card">${s.customers.map(c => `<p>${esc(c.name)} · ${esc(c.phone)}</p>`).join('') || '—'}</div>`;
  if (adminTab === 'drivers') box.innerHTML = s.drivers.map(d => `<div class="card">
    <img class="avatar" src="${d.photo || ''}"><p><b>${esc(d.name)}</b> · ${esc(d.phone)} · ${esc(d.vehicleNo)} ${esc(d.carModel)} (${esc(d.carType)})
    <span class="pill ${d.online ? 'on' : 'off'}">${d.online ? 'ONLINE' : 'OFFLINE'}</span> <span class="pill">${esc(d.status)}</span> ${d.rating ? '⭐' + d.rating : ''} ${d.blocked ? '· commission pending' : ''}</p>
    ${aiDocHtml(d)}
    ${Object.entries(d.docs || {}).map(([k, v]) => `<p>${k} expiry: ${esc(v.expiry || '-')}</p>${v.img ? `<img class="doc" src="${v.img}">` : ''}`).join('')}
    <div class="row"><button class="green drvStatus" data-id="${d.id}" data-st="approved">Approve</button>
    <button class="danger drvStatus" data-id="${d.id}" data-st="blocked">Block</button></div></div>`).join('') +
    `<div class="card"><h3>Add driver</h3><label>${t('name')}</label><input id="adName"><label>${t('phone')}</label><input id="adPhone">
     <label>${t('password')}</label><input id="adPass"><label>Vehicle</label><input id="adVeh">
     <button class="big" id="adAdd">Add</button></div>`;
  if (adminTab === 'bookings') box.innerHTML = s.bookings.map(b => `<div class="card">
    <p><span class="pill">${esc(b.status)}</span> ${esc(b.pickup)} → ${esc(b.drop)}<br>${esc(b.name)} ${esc(b.phone)} · code ${esc(b.code)}
    ${b.bill ? `<br>₹${b.bill.total} (commission ₹${b.bill.commission} ${b.commissionPaid ? 'paid' : 'due'})` : ''} ${b.rating ? '⭐' + b.rating : ''}</p>
    ${b.proofAi ? `<p>${aiBadge(b.proofAi.verdict)} commission screenshot${b.proofAi.reason ? ' — ' + esc(b.proofAi.reason) : ''}${b.proofAi.extracted?.txnId ? '<br><span class="muted">txn: ' + esc(b.proofAi.extracted.txnId) + (b.proofAi.extracted.amount ? ' · ₹' + esc(b.proofAi.extracted.amount) : '') + '</span>' : ''}</p>` : ''}
    ${b.proofImg ? `<img class="doc" src="${b.proofImg}">` : ''}
    ${b.startPhoto ? `<img class="doc" src="${b.startPhoto}">` : ''}${b.endPhoto ? `<img class="doc" src="${b.endPhoto}">` : ''}
    ${['waiting', 'offered'].includes(b.status) ? `<div class="row"><select id="asg_${b.id}">${s.drivers.filter(d => d.status === 'approved').map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select>
    <button class="assignBtn" data-id="${b.id}">Assign</button><button class="ghost restartBtn" data-id="${b.id}">Restart dispatch</button></div>` : ''}
    ${b.bill ? `<button class="ghost billBtn" data-id="${b.id}">${t('bill')}</button>` : ''}</div>`).join('') || '<div class="card">—</div>';
  if (adminTab === 'commission') box.innerHTML = s.commissionDue.map(b => `<div class="card"><p>${esc(b.driver?.name || '')} · ₹${b.bill.commission} due · ${esc(b.pickup)} → ${esc(b.drop)}</p>
    ${b.proofImg ? `<img class="doc" src="${b.proofImg}">` : ''}</div>`).join('') || '<div class="card">Commission due இல்லை ✅</div>';
  if (adminTab === 'settings') {
    const st = s.settings;
    box.innerHTML = `<div class="card">${[['first5Fare', 'First 5 km ₹'], ['rateUpto30', '≤30 km ₹/km'], ['rate31to50', '31-50 ₹/km'], ['rate51to130', '51-130 ₹/km'], ['rateAbove130', '>130 ₹/km'], ['waitingPerHour', 'Waiting ₹/hour'], ['commissionPct', 'Commission %']].map(([k, l]) =>
      `<label>${l}</label><input id="set_${k}" type="number" value="${st[k]}">`).join('')}
      <label>UPI ID</label><input id="set_upiId" value="${esc(st.upiId)}">
      <label>SOS owner phone</label><input id="set_sosPhone" value="${esc(st.sosPhone)}">
      <button class="big" id="saveSettings">Save</button></div>`;
    $('#saveSettings').onclick = async () => {
      const body = {}; ['first5Fare', 'rateUpto30', 'rate31to50', 'rate51to130', 'rateAbove130', 'waitingPerHour', 'commissionPct'].forEach(k => body[k] = +$('#set_' + k).value);
      body.upiId = $('#set_upiId').value; body.sosPhone = $('#set_sosPhone').value;
      await api('/api/admin/settings', { body }, 'admin'); alert('Saved ✅'); loadSettings();
    };
  }
  if (adminTab === 'map') {
    box.innerHTML = `<div class="card">${s.drivers.map(d => `<p>${esc(d.name)} <span class="pill ${d.online ? 'on' : 'off'}">${d.online ? 'ONLINE' : 'OFFLINE'}</span> ${d.locAt ? new Date(d.locAt).toLocaleTimeString() : ''}</p>`).join('')}</div>`;
    s.drivers.filter(d => d.lat).forEach(d => setMarker('drv' + d.id, { lat: d.lat, lng: d.lng }, d.name));
  }
  document.querySelectorAll('.drvStatus').forEach(b => b.onclick = async () => { await api('/api/admin/driver-status', { body: { driverId: b.dataset.id, status: b.dataset.st } }, 'admin'); refreshAdmin(); });
  document.querySelectorAll('.assignBtn').forEach(b => b.onclick = async () => { await api('/api/admin/assign', { body: { bookingId: b.dataset.id, driverId: $('#asg_' + b.dataset.id).value } }, 'admin'); refreshAdmin(); });
  document.querySelectorAll('.restartBtn').forEach(b => b.onclick = async () => { await api('/api/admin/restart-dispatch', { body: { bookingId: b.dataset.id } }, 'admin'); refreshAdmin(); });
  document.querySelectorAll('.billBtn').forEach(b => b.onclick = () => downloadBill(s.bookings.find(x => x.id === b.dataset.id)));
  const add = $('#adAdd'); if (add) add.onclick = async () => { await api('/api/admin/add-driver', { body: { name: $('#adName').value, phone: $('#adPhone').value, password: $('#adPass').value, vehicleNo: $('#adVeh').value } }, 'admin'); refreshAdmin(); };
  const lo = $('#alogout'); if (lo) lo.onclick = () => { localStorage.removeItem('yt_token_admin'); renderAdmin(); };
}

// ---------- shell ----------
function syncTabs() { document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.view === view)); }
function render() { syncTabs(); ({ book: renderBook, track: renderTrack, driver: renderDriver, admin: renderAdmin })[view](); }
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { view = b.dataset.view; render(); });
$('#langBtn').onclick = () => { lang = lang === 'ta' ? 'en' : 'ta'; localStorage.setItem('yt_lang', lang); applyLang(); render(); };
function applyLang() {
  $('#langBtn').textContent = lang === 'ta' ? 'English' : 'தமிழ்';
  $('#banner').textContent = T[lang].banner(settings.first5Fare) + ' · ' + T[lang === 'ta' ? 'en' : 'ta'].banner(settings.first5Fare);
  document.querySelectorAll('[data-t]').forEach(el => el.textContent = t(el.dataset.t));
}
async function loadSettings() { try { settings = await api('/api/public-settings'); } catch {} applyLang(); }
// 5-second auto-refresh (track / driver / admin), preserving form input by only redrawing data boxes
setInterval(() => {
  if (view === 'driver') refreshDriver();
  if (view === 'admin' && adminTab !== 'settings') refreshAdmin();
  if (view === 'track' && trackBooking) {
    api('/api/lookup', { body: { phone: trackBooking.phone, code: trackBooking.code } }).then(r => { trackBooking = r.booking; drawTrack(); }).catch(() => {});
  }
}, 5000);
loadSettings().then(render);

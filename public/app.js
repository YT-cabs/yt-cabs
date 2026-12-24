// YT Cabs standalone frontend. Geolocation works here because the page is
// top-level (not inside an iframe) on the free-hosting subdomain.
const $ = s => document.querySelector(s);
const app = $('#app');
let lang = localStorage.getItem('yt_lang') || 'ta';
let view = 'book';
let settings = { first5Fare: 100, waitingPerHour: 100, dropMinKm: 50, emptyRate: 10, emptyFreeKm: 2, sosPhone: '' };
let tripType = 'round'; // 'round' | 'drop' (Drop Taxi)
let myPos = null, pickupPos = null, dropPos = null, estKm = null, map = null, markers = {};
let trackBooking = null, driverState = null, adminState = null, adminTab = 'today';
let wakeLock = null, watchId = null, lastOfferId = null;

const T = {
  ta: { book: 'புக் செய்', track: 'Cab பார்', banner: f => `நகர எல்லைக்குள் / லோக்கல்: முதல் 5 km ₹${f} மட்டும்!`, pickup: 'Pickup இடம்', drop: 'Drop இடம்', name: 'பெயர்', phone: 'Mobile number', when: 'Date / Time', fare: 'தோராய கட்டணம்', allowLoc: '📍 Location Allow பண்ண இங்கே தட்டுங்க', login: 'Login', register: 'Register', password: 'Password', logout: 'Logout', code: 'Booking code', search: 'பார்', waiting: 'Driver-க்காக காத்திருக்கிறது…', bill: 'Bill download', roundTrip: '🔁 Round Trip (போய் வருவது)', dropTaxi: '➡️ Drop Taxi (ஒரு வழி)' },
  en: { book: 'Book', track: 'View cab', banner: f => `City limits / local: First 5 km ₹${f} only!`, pickup: 'Pickup place', drop: 'Drop place', name: 'Name', phone: 'Mobile number', when: 'Date / Time', fare: 'Approx fare', allowLoc: '📍 Tap here to allow location', login: 'Login', register: 'Register', password: 'Password', logout: 'Logout', code: 'Booking code', search: 'View', waiting: 'Waiting for a driver…', bill: 'Download bill', roundTrip: '🔁 Round Trip', dropTaxi: '➡️ Drop Taxi (one way)' }
};
const t = k => T[lang][k] || k;
const tripLabel = b => (b && b.tripType === 'drop') ? t('dropTaxi') : t('roundTrip');
const emptyLine = b => { // empty/pickup distance breakup (bill first, else accept-time fields)
  const km = b?.bill?.emptyKm ?? b?.emptyKm, ch = b?.bill?.emptyCharge ?? b?.emptyCharge;
  if (km == null || ch == null) return '';
  return lang==='ta' ? `Pickup empty ${Number(km).toFixed(1)} km (first ${settings.emptyFreeKm ?? 2} km free) · empty charge ₹${ch}`
                     : `Pickup empty ${Number(km).toFixed(1)} km (first ${settings.emptyFreeKm ?? 2} km free) · empty charge ₹${ch}`;
};
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const token = role => localStorage.getItem('yt_token_' + role);
async function api(path, opts = {}, role) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12000); // never hang forever (e.g. Admin "Loading…")
  let r;
  try {
    r = await fetch(path, { method: opts.body ? 'POST' : 'GET', signal: ctl.signal, headers: { 'Content-Type': 'application/json', ...(role && token(role) ? { Authorization: 'Bearer ' + token(role) } : {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined });
  } catch (e) {
    const err = new Error(e.name === 'AbortError' ? 'Server reply வரல — net check பண்ணி மறுபடி try பண்ணுங்க' : (e.message || 'Network error'));
    err.status = 0; throw err;
  } finally { clearTimeout(timer); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const err = new Error(j.error || ('HTTP ' + r.status)); err.status = r.status; throw err; }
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
async function searchPlaces(q, signal) { // Nominatim, Tamil Nadu-biased suggestions
  const params = new URLSearchParams({ format: 'jsonv2', limit: '6', countrycodes: 'in',
    viewbox: '76.2,13.7,80.5,7.9', bounded: '0', addressdetails: '1', 'accept-language': 'ta,en',
    q: /tamil nadu/i.test(q) ? q : q + ', Tamil Nadu, India' });
  const r = await fetch('https://nominatim.openstreetmap.org/search?' + params, { signal });
  if (!r.ok) return [];
  const j = await r.json();
  return (Array.isArray(j) ? j : []).map(x => ({ name: x.name || String(x.display_name || '').split(',')[0],
    label: String(x.display_name || x.name || '').split(',').slice(0, 4).join(',').trim(),
    lat: +x.lat, lng: +x.lon })).filter(x => x.label && Number.isFinite(x.lat) && Number.isFinite(x.lng));
}
async function geocode(q) { try { const r = await searchPlaces(q); return r[0] ? { lat: r[0].lat, lng: r[0].lng } : null; } catch { return null; } }
function wirePlaceAutocomplete(kind) { // kind: 'pickup' | 'drop' — identical behaviour for both
  const input = $('#' + kind), list = $('#' + kind + 'Suggest');
  if (!input || !list) return;
  let timer = null, seq = 0, ctl = null;
  const hide = () => { list.hidden = true; list.innerHTML = ''; };
  input.addEventListener('input', () => {
    if (kind === 'pickup') pickupPos = null; else dropPos = null; // typed text no longer matches old coords
    estKm = null;
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 3) { hide(); return; }
    list.hidden = false;
    list.innerHTML = `<div class="place-note">${lang==='ta'?'இடம் தேடுறோம்…':'Searching places…'}</div>`;
    timer = setTimeout(async () => { // debounce: search only after typing pauses
      const mySeq = ++seq;
      if (ctl) ctl.abort(); ctl = new AbortController();
      try {
        const results = await searchPlaces(q, ctl.signal);
        if (mySeq !== seq || input.value.trim() !== q) return; // stale response
        if (!results.length) { list.innerHTML = `<div class="place-note">${lang==='ta'?'இடம் கிடைக்கல — வேற பேர் try பண்ணுங்க':'No place found — try another name'}</div>`; return; }
        list.innerHTML = results.map((r, i) => `<button type="button" class="place-item" data-i="${i}">📍 <b>${esc(r.name)}</b><span>${esc(r.label)}</span></button>`).join('');
        list.querySelectorAll('.place-item').forEach(btn => btn.addEventListener('pointerdown', e => {
          e.preventDefault();
          const r = results[+btn.dataset.i];
          input.value = r.label;
          if (kind === 'pickup') pickupPos = { lat: r.lat, lng: r.lng }; else dropPos = { lat: r.lat, lng: r.lng };
          setMarker(kind, { lat: r.lat, lng: r.lng }, kind === 'pickup' ? 'Pickup' : 'Drop');
          map && map.setView([r.lat, r.lng], 13);
          hide(); updateFare();
        }));
      } catch (e) { if (e.name !== 'AbortError' && mySeq === seq) list.innerHTML = `<div class="place-note">${lang==='ta'?'Search வேலை செய்யல — net check பண்ணுங்க':'Search failed — check connection'}</div>`; }
    }, 350);
  });
  input.addEventListener('blur', () => setTimeout(hide, 200));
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
  try {
    const el = $('#map'); if (!el || typeof L === 'undefined') return;
    if (map) { try { map.remove(); } catch {} map = null; markers = {}; }
    map = L.map(el).setView([center?.lat || 10.9601, center?.lng || 78.0766], 13); // Karur
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(map);
  } catch { map = null; markers = {}; } // map failure must never block the page (Admin stuck on Loading)
}
function setMarker(key, pos, label) {
  if (!map || !pos) return;
  if (markers[key]) markers[key].setLatLng([pos.lat, pos.lng]);
  else markers[key] = L.marker([pos.lat, pos.lng]).addTo(map).bindPopup(label || key);
}
function fareInfo() {
  const km = estKm ? estKm.toFixed(1) : '?';
  showModal(`<h3>${t('fare')}</h3><p><b>${tripType === 'drop' ? t('dropTaxi') : t('roundTrip')}</b></p><p>${km} km</p>
  ${tripType === 'drop' ? `<p>${lang==='ta'?'ஒரு வழி trip — மேலே காட்டுற fare தான் தோராய கட்டணம்':'One-way trip — the fare shown above is the approximate charge'}</p>` : `<p>${lang==='ta'?'முதல் 5 km':'First 5 km'} ₹${settings.first5Fare}</p>`}
  <p>Waiting: ₹${settings.waitingPerHour}/hour${tripType === 'drop' ? ' (Drop Taxi: free hour கிடையாது, முதல் hour-ல இருந்தே charge)' : estKm > 50 ? ' (முதல் 1 hour free — 50 km-க்கு மேல்)' : ' (50 km-க்குள் free hour கிடையாது)'}</p>
  <p>${lang==='ta'?'Cab pickup-க்கு வர்ற empty distance':'Empty distance for cab to reach pickup'}: first ${settings.emptyFreeKm ?? 2} km free, ${lang==='ta'?'அதுக்கு மேல':'beyond that'} ₹${settings.emptyRate ?? 10}/km extra ${lang==='ta'?'(driver accept பண்ணதும் exact charge தெரியும்)':'(exact charge shown once a driver accepts)'}</p>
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
function custAuthForm() {
  return `<div class="card sheet"><div class="grab"></div>
    <h2 class="hero-title">${lang==='ta'?'Login பண்ணுங்க':'Please login'}</h2>
    <p class="hero-sub">${lang==='ta'?'Book பண்ண, cab track பண்ண, பழைய trip bill எடுக்க — முதலில் login / register பண்ணுங்க.':'Login or register first to book, track your cab and download old trip bills.'}</p>
    <label>${t('name')} <span class="muted">(${lang==='ta'?'புதியவர்களுக்கு':'new users'})</span></label><input id="cname" autocomplete="name">
    <label>${t('phone')}</label><input id="cphone" inputmode="tel" autocomplete="tel">
    <label>${t('password')}</label><input id="cpass" type="password" autocomplete="current-password">
    <button class="big" id="clogin">${t('login')}</button>
    <button class="big ghost" id="creg">${t('register')}</button>
    <p class="muted" id="authMsg"></p></div>`;
}
function wireCustAuth() {
  const custAuth = async path => {
    try {
      const r = await api(path, { body: { name: $('#cname').value, phone: $('#cphone').value, password: $('#cpass').value } });
      localStorage.setItem('yt_token_customer', r.token); localStorage.setItem('yt_cust_name', r.name); localStorage.setItem('yt_cust_phone', r.phone);
      view = 'book'; syncTabs(); renderBook();
    } catch (e) { $('#authMsg').textContent = e.message; }
  };
  if ($('#clogin')) { $('#clogin').onclick = () => custAuth('/api/login-customer'); $('#creg').onclick = () => custAuth('/api/register-customer'); }
}
function renderBook() {
  const logged = token('customer');
  if (!logged) { // login/register first — no guest booking form
    app.innerHTML = `<div id="map" class="hero-map"></div>` + custAuthForm();
    initMap(myPos); wireCustAuth(); return;
  }
  const savedName = localStorage.getItem('yt_cust_name') || '', savedPhone = localStorage.getItem('yt_cust_phone') || '';
  app.innerHTML = `<div id="map" class="hero-map"></div><div class="card sheet"><div class="grab"></div><h2 class="hero-title">${lang==='ta'?'எங்கே போகணும்?':'Where to?'}</h2><p class="hero-sub">${lang==='ta'?'கரூரில் நம்பகமான cab — உடனே book செய்யுங்க':'Reliable cabs in Karur — book in seconds'}</p>
    <p>👋 ${esc(savedName)} · ${esc(savedPhone)} <button class="ghost" id="logout">${t('logout')}</button></p>
    <div class="card" id="activeBooking" hidden><h3>📍 ${lang==='ta'?'உங்க cab':'Your cab'}</h3><div id="trackOut"></div></div>
    <button class="big loc-btn" id="allowLoc">${t('allowLoc')}</button>
    <label>${lang==='ta'?'Trip type தேர்ந்தெடுங்க':'Choose trip type'}</label>
    <div class="row"><button class="${tripType==='round'?'':'ghost'} tripTypeBtn" data-trip="round">${t('roundTrip')}</button><button class="${tripType==='drop'?'':'ghost'} tripTypeBtn" data-trip="drop" id="dropBtn">${t('dropTaxi')}</button></div>
    <p class="muted" id="tripTypeMsg">${lang==='ta'?'Drop Taxi: 50 km-க்கு மேல் போற trip-க்கு மட்டும்.':'Drop Taxi: only for trips over 50 km.'}</p>
    <div class="route-box"><div class="route-row"><span class="dot pickup-dot"></span><div class="route-field"><label>${t('pickup')}</label><div class="place-wrap"><input id="pickup" placeholder="Karur bus stand" autocomplete="off"><div class="place-suggest" id="pickupSuggest" hidden></div></div></div></div><div class="route-line"></div><div class="route-row"><span class="dot drop-dot"></span><div class="route-field"><label>${t('drop')}</label><div class="place-wrap"><input id="drop" placeholder="Erode" autocomplete="off"><div class="place-suggest" id="dropSuggest" hidden></div></div></div></div></div>
    <div class="row"><div><label>${t('name')}</label><input id="name" value="${esc(savedName)}" readonly></div>
    <div><label>${t('phone')}</label><input id="phone" inputmode="tel" value="${esc(savedPhone)}" readonly></div></div>
    <label>${t('when')}</label><input id="when" type="datetime-local">
    <div class="fare-bar"><p class="fare" id="fareBox"></p></div>
    <button class="big" id="bookBtn">🚕 ${t('book')}</button>
    <p class="muted" id="bookMsg"></p>
    <h3>${lang==='ta'?'என் trip-கள் / பழைய bill-கள்':'My trips / old bills'}</h3><div id="myTrips"><p class="muted">…</p></div></div>`;
  initMap(myPos);
  loadMyTrips();
  $('#allowLoc').onclick = () => getLocation(async pos => {
    pickupPos = pos; setMarker('pickup', pos, 'Pickup'); map && map.setView([pos.lat, pos.lng], 15);
    try { const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${pos.lat}&lon=${pos.lng}`); const j = await r.json(); if (j.display_name) $('#pickup').value = j.display_name.split(',').slice(0, 3).join(','); } catch {}
    updateFare();
  });
  document.querySelectorAll('.tripTypeBtn').forEach(btn => btn.onclick = () => {
    if (btn.dataset.trip === 'drop' && estKm && estKm <= (settings.dropMinKm || 50)) { showModal(`<h3>${t('dropTaxi')}</h3><p>Drop Taxi 50 km-க்கு மேல் போற trip-க்கு மட்டும். இந்த trip ${estKm.toFixed(1)} km — Round Trip தேர்ந்தெடுங்க.</p>`); return; }
    tripType = btn.dataset.trip; document.querySelectorAll('.tripTypeBtn').forEach(x => x.classList.toggle('ghost', x.dataset.trip !== tripType)); refreshEstimate(); });
  wirePlaceAutocomplete('pickup'); wirePlaceAutocomplete('drop');
  const upd = () => updateFare();
  $('#pickup').onchange = upd; $('#drop').onchange = upd;
  $('#bookBtn').onclick = async () => {
    await updateFare(); // ensure typed pickup/drop coords + distance are fresh
    if (tripType === 'drop' && !(estKm > (settings.dropMinKm || 50))) { showModal(`<h3>${t('dropTaxi')}</h3><p>Drop Taxi 50 km-க்கு மேல் போற trip-க்கு மட்டும். 50 km-க்குள் Round Trip தேர்ந்தெடுங்க.</p>`); return; }
    try {
      const r = await api('/api/book', { body: { pickup: $('#pickup').value, drop: $('#drop').value, name: $('#name').value, phone: $('#phone').value, when: $('#when').value, tripType, pickupLat: pickupPos?.lat, pickupLng: pickupPos?.lng, dropLat: dropPos?.lat, dropLng: dropPos?.lng, estKm } }, 'customer');
      localStorage.setItem('yt_track', JSON.stringify({ phone: $('#phone').value, code: r.booking.code }));
      $('#bookMsg').innerHTML = `✅ Booked! Code: <b>${r.booking.code}</b> — ${lang==='ta'?'மேலே உங்க cab live-ஆ தெரியும்.':'Your cab is shown live above.'}`;
      await showTrackedBooking($('#phone').value, r.booking.code, true);
      loadMyTrips();
    } catch (e) {
      if (e.status === 401) { localStorage.removeItem('yt_token_customer'); renderBook(); }
      else alert(e.message);
    }
  };
  $('#logout').onclick = () => { localStorage.removeItem('yt_token_customer'); localStorage.removeItem('yt_track'); trackBooking = null; renderBook(); };
}

const cancellable = b => b && ['waiting', 'offered', 'accepted'].includes(b.status);
async function cancelBooking(b) {
  if (!cancellable(b)) return;
  const msg = lang==='ta'
    ? `இந்த booking-ஐ cancel பண்ணவா?\n${b.pickup} → ${b.drop}\nCancel பண்ணினா cab வராது.`
    : `Cancel this booking?\n${b.pickup} → ${b.drop}\nThe cab will not come.`;
  if (!confirm(msg)) return;
  try {
    const r = await api('/api/cancel-booking', { body: { bookingId: b.id, code: b.code } }, 'customer');
    trackBooking = r.booking;
    alert(lang==='ta' ? '❌ Booking cancel ஆயிடுச்சு.' : '❌ Booking cancelled.');
    drawTrack(); loadMyTrips();
  } catch (e) { alert(e.message); loadMyTrips(); }
}
async function loadMyTrips() {
  const box = $('#myTrips'); if (!box) return;
  try {
    const r = await api('/api/my-bookings', {}, 'customer');
    if (!r.bookings.length) { box.innerHTML = `<p class="muted">${lang==='ta'?'இன்னும் trip இல்லை':'No trips yet'}</p>`; hideActiveBooking(); return; }
    box.innerHTML = r.bookings.map(b => `<div class="card"><p><span class="pill">${esc(statusLabel(b.status))}</span> <span class="pill">${tripLabel(b)}</span> ${esc(b.pickup)} → ${esc(b.drop)}</p>
      <p class="muted">${new Date(b.createdAt).toLocaleString()} · Code ${esc(b.code)}${b.bill ? ' · ₹' + b.bill.total : ''}${emptyLine(b) ? '<br>' + emptyLine(b) : ''}</p>
      <div class="row"><button class="ghost myTrack" data-phone="${esc(b.phone)}" data-code="${esc(b.code)}">${t('track')}</button>
      ${b.bill ? `<button class="ghost myBill" data-id="${esc(b.id)}">${t('bill')}</button>` : ''}
      ${cancellable(b) ? `<button class="danger myCancel" data-id="${esc(b.id)}">❌ ${lang==='ta'?'Booking cancel பண்ணு':'Cancel booking'}</button>` : ''}</div></div>`).join('');
    box.querySelectorAll('.myTrack').forEach(btn => btn.onclick = () => showTrackedBooking(btn.dataset.phone, btn.dataset.code, true));
    box.querySelectorAll('.myBill').forEach(btn => btn.onclick = () => downloadBill(r.bookings.find(x => x.id === btn.dataset.id)));
    box.querySelectorAll('.myCancel').forEach(btn => btn.onclick = () => cancelBooking(r.bookings.find(x => x.id === btn.dataset.id)));
    // Active booking live tracking lives directly on this Book page. If there
    // is no active trip, keep the last selected/completed trip visible so its
    // rating and bill remain reachable after it finishes.
    const saved = JSON.parse(localStorage.getItem('yt_track') || '{}');
    const selected = r.bookings.find(b => ['waiting', 'offered', 'accepted', 'started'].includes(b.status))
      || r.bookings.find(b => b.phone === saved.phone && b.code === saved.code)
      || (trackBooking && r.bookings.find(b => b.id === trackBooking.id));
    if (selected) await showTrackedBooking(selected.phone, selected.code);
    else hideActiveBooking();
  } catch (e) {
    if (e.status === 401) { localStorage.removeItem('yt_token_customer'); if (view === 'book') renderBook(); }
    else box.innerHTML = '<p class="muted">' + esc(e.message) + '</p>';
  }
}
async function updateFare() {
  const p = $('#pickup')?.value, d = $('#drop')?.value;
  if (!p || !d) return;
  if (!pickupPos) pickupPos = await geocode(p);
  if (!dropPos) dropPos = await geocode(d);
  if (!pickupPos || !dropPos) return;
  setMarker('pickup', pickupPos, 'Pickup'); setMarker('drop', dropPos, 'Drop');
  estKm = await routeKm(pickupPos, dropPos);
  await refreshEstimate();
}
async function refreshEstimate() {
  if (!estKm) return;
  const est = await api('/api/estimate?km=' + estKm.toFixed(2) + '&tripType=' + tripType);
  if (est.emptyRate != null) settings.emptyRate = est.emptyRate; if (est.emptyFreeKm != null) settings.emptyFreeKm = est.emptyFreeKm;
  const dropBtn = $('#dropBtn');
  if (dropBtn) { const okDrop = estKm > (settings.dropMinKm || 50); dropBtn.disabled = !okDrop; dropBtn.style.opacity = okDrop ? '' : '0.45'; }
  if (tripType === 'drop' && est.dropEligible === false) {
    tripType = 'round';
    document.querySelectorAll('.tripTypeBtn').forEach(x => x.classList.toggle('ghost', x.dataset.trip !== tripType));
    showModal(`<h3>${t('dropTaxi')}</h3><p>${esc(est.message || 'Drop Taxi 50 km-க்கு மேல் போற trip-க்கு மட்டும். Round Trip தேர்ந்தெடுங்க.')}</p>`);
    return refreshEstimate();
  }
  const box = $('#fareBox');
  if (box) box.innerHTML = `${tripType === 'drop' ? t('dropTaxi') : t('roundTrip')} · ${estKm.toFixed(1)} km · ₹${est.fare} <button class="info" id="fareInfo">i</button>`;
  const fi = $('#fareInfo'); if (fi) fi.onclick = fareInfo;
}

// ---------- live cab on the Book page (no separate Track tab) ----------
function hideActiveBooking() {
  trackBooking = null;
  const box = $('#activeBooking');
  if (box) box.hidden = true;
}
async function showTrackedBooking(phone, code, scroll = false) {
  const box = $('#activeBooking'), out = $('#trackOut');
  if (!box || !out || !phone || !code) return;
  box.hidden = false;
  if (!trackBooking || trackBooking.code !== code) out.innerHTML = `<p class="muted">${lang==='ta'?'Cab details load ஆகுது…':'Loading cab details…'}</p>`;
  try {
    const r = await api('/api/lookup', { body: { phone, code } }, 'customer');
    trackBooking = r.booking;
    localStorage.setItem('yt_track', JSON.stringify({ phone: trackBooking.phone, code: trackBooking.code }));
    drawTrack();
    if (scroll) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) {
    if (e.status === 401) { localStorage.removeItem('yt_token_customer'); if (view === 'book') renderBook(); }
    else out.innerHTML = '<p class="muted">' + esc(e.message) + '</p>';
  }
}
const statusLabel = s => ({
  waiting: lang==='ta' ? 'Driver தேடுறோம்' : 'Finding a driver',
  offered: lang==='ta' ? 'Driver-க்கு order போயிருக்கு' : 'Offered to a driver',
  accepted: lang==='ta' ? 'Driver வர்றார்' : 'Driver is coming',
  started: lang==='ta' ? 'Trip நடக்குது' : 'Trip started',
  completed: lang==='ta' ? 'Trip முடிஞ்சது' : 'Trip completed',
  cancelled: lang==='ta' ? '❌ Cancel ஆயிடுச்சு' : '❌ Cancelled'
}[s] || s);
function drawTrack() {
  const b = trackBooking, out = $('#trackOut'), box = $('#activeBooking');
  if (!b || !out) return;
  if (box) box.hidden = false;
  const d = b.driver;
  let etaMin = b.etaMin;
  if (d && d.lat != null && b.pickupLat != null && ['offered', 'accepted'].includes(b.status)) {
    const rad = x => x * Math.PI / 180;
    const h = Math.sin(rad(b.pickupLat - d.lat) / 2) ** 2 + Math.cos(rad(d.lat)) * Math.cos(rad(b.pickupLat)) * Math.sin(rad(b.pickupLng - d.lng) / 2) ** 2;
    etaMin = Math.max(1, Math.round((2 * 6371 * Math.asin(Math.sqrt(h))) / 30 * 60)); // ~30 km/h city average
  }
  out.innerHTML = `<p><span class="pill">${esc(statusLabel(b.status))}</span> <span class="pill">${tripLabel(b)}</span> ${esc(b.pickup)} → ${esc(b.drop)}</p>
  ${etaMin && ['offered', 'accepted'].includes(b.status) ? `<p>⏱ ETA ~${etaMin} min</p>` : ''}
  ${['waiting', 'offered'].includes(b.status) ? `<p>${t('waiting')}</p>` : ''}
  ${d && ['accepted', 'started', 'completed'].includes(b.status) ? `<div class="row"><img class="avatar" src="${d.photo || ''}"><div>
    <b>${esc(d.name)}</b> ${d.rating ? '⭐' + d.rating : ''}<br>${esc(d.carModel)} · <b>${esc(d.vehicleNo)}</b><br>
    <a href="tel:${esc(d.phone)}"><button class="green">📞 Call</button></a></div></div>` : ''}
  ${!b.bill && emptyLine(b) ? `<p>${emptyLine(b)}</p>` : ''}
  ${b.bill ? `<p class="fare">₹${b.bill.total}</p><p>${b.bill.km} km · fare ₹${b.bill.distanceFare} · waiting ₹${b.bill.waitingCharge} · empty ₹${b.bill.emptyCharge || 0} · toll ₹${b.bill.toll} · parking ₹${b.bill.parking}</p><p class="muted">${emptyLine(b)}</p>
    <button id="billBtn">${t('bill')}</button>
    <div class="stars" id="stars">${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" class="${b.rating >= n ? 'on' : ''}">★</button>`).join('')}</div>` : ''}
  ${b.status === 'cancelled' ? `<p><b>${lang==='ta'?'இந்த booking cancel ஆயிடுச்சு. Cab வராது.':'This booking is cancelled. The cab will not come.'}</b></p>` : ''}
  ${cancellable(b) ? `<button class="danger big" id="cancelBtn">❌ ${lang==='ta'?'Booking cancel பண்ணு':'Cancel booking'}</button>` : ''}
  ${['accepted', 'started'].includes(b.status) ? `<button class="sos" id="sosBtn">🆘 SOS</button>` : ''}`;
  if (b.pickupLat != null) setMarker('pickup', { lat: b.pickupLat, lng: b.pickupLng }, 'Pickup');
  if (b.dropLat != null) setMarker('drop', { lat: b.dropLat, lng: b.dropLng }, 'Drop');
  if (d && d.lat != null && ['offered', 'accepted', 'started'].includes(b.status)) { setMarker('cab', { lat: d.lat, lng: d.lng }, 'Cab'); map && map.setView([d.lat, d.lng], 14); }
  else if (markers.cab && map) { map.removeLayer(markers.cab); delete markers.cab; }
  else if (b.pickupLat != null && ['waiting', 'offered', 'accepted', 'started'].includes(b.status)) map && map.setView([b.pickupLat, b.pickupLng], 14);
  const bb = $('#billBtn'); if (bb) bb.onclick = () => downloadBill(b);
  const cb = $('#cancelBtn'); if (cb) cb.onclick = () => cancelBooking(b);
  document.querySelectorAll('#stars button').forEach(s => s.onclick = async () => {
    await api('/api/rate', { body: { bookingId: b.id, code: b.code, stars: +s.dataset.n } }, 'customer');
    b.rating = +s.dataset.n; drawTrack(); alert('⭐ Thanks!');
  });
  const sos = $('#sosBtn'); if (sos) sos.onclick = () => getLocation(async pos => {
    await api('/api/sos', { body: { bookingId: b.id, by: 'customer', lat: pos.lat, lng: pos.lng } });
    showModal(`<h3>🆘 SOS sent to Admin</h3><p><a href="tel:112"><button class="danger big">📞 112</button></a></p>${settings.sosPhone ? `<p><a href="tel:${settings.sosPhone}"><button class="big">📞 Owner</button></a></p>` : ''}`);
  });
}
function downloadBill(b) {
  const c = document.createElement('canvas'); c.width = 700; c.height = 1080;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 700, 1080); x.fillStyle = '#000';
  x.font = 'bold 40px sans-serif'; x.fillText('YT Cabs · கரூர்', 40, 70); x.font = '26px sans-serif';
  const lines = [new Date(b.completedAt || Date.now()).toLocaleString(), tripLabel(b), `${b.name} · ${b.phone}`, `${b.pickup} → ${b.drop}`,
    `Distance: ${b.bill.km} km`, `Fare: ₹${b.bill.distanceFare}`, `Waiting: ₹${b.bill.waitingCharge}`,
    `Pickup empty: ${(b.bill.emptyKm || 0).toFixed ? (b.bill.emptyKm || 0).toFixed(1) : b.bill.emptyKm} km (first ${settings.emptyFreeKm ?? 2} km free)`, `Empty charge: ₹${b.bill.emptyCharge || 0}`,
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
  try { driverState = await api('/api/driver/state', {}, 'driver');
    const typing = ['#rechAmt', '#rechTxn'].some(sel => $(sel) && $(sel).value) || ($('#rechProof') && $('#rechProof').files.length);
    if (!typing) drawDriver();
  } catch (e) {
    if (e.status === 401) { localStorage.removeItem('yt_token_driver'); renderDriver(); }
    else if (!driverState) { const box = $('#driverBox'); if (box) box.innerHTML = `<p>⚠️ Load ஆகல-ங்க: ${esc(e.message)}</p><p class="muted">Login அப்படியே இருக்கு — net check பண்ணி மறுபடி try பண்ணுங்க.</p><button class="big" onclick="refreshDriver()">மறுபடி try பண்ணு</button>`; }
  }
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
    ${s.me.blocked ? '<span class="pill off">Wallet balance 0 — recharge பண்ணினா தான் order வரும்</span>' : ''}
    <button class="ghost" id="dlogout">${t('logout')}</button></p>
  <div class="row"><button class="green" id="goOnline">🟢 ONLINE (GPS)</button><button class="danger" id="goOffline">🔴 OFFLINE</button></div>
  <div class="row"><button class="ghost" id="wakeBtn">Screen ON வை</button><button class="ghost" id="soundBtn">🔔 Alert sound test</button></div>
  ${walletHtml(s)}
  ${offer ? `<div class="card"><h3>🔔 New order! ${offer.offerDistKm ?? ''} km · ETA ${offer.etaMin ?? ''} min</h3>
    <p><span class="pill">${tripLabel(offer)}</span> ${esc(offer.pickup)} → ${esc(offer.drop)}<br>${esc(offer.name)} · ${esc(offer.phone)} ${offer.estFare ? '· ~₹' + offer.estFare : ''}${offer.offerEmptyKm != null ? `<br>Pickup empty ${Number(offer.offerEmptyKm).toFixed(1)} km · empty charge ₹${offer.offerEmptyCharge || 0} (first ${settings.emptyFreeKm ?? 2} km free)` : ''}</p>
    <div class="row"><button class="green" id="acceptBtn">Accept</button><button class="danger" id="rejectBtn">Reject</button></div></div>` : ''}
  ${active ? `<div class="card"><h3>${esc(active.status)} · ${tripLabel(active)}: ${esc(active.pickup)} → ${esc(active.drop)}</h3>
    <p>${esc(active.name)} · <a href="tel:${esc(active.phone)}">${esc(active.phone)}</a></p>
    ${emptyLine(active) ? `<p>${emptyLine(active)}</p>` : ''}
    ${active.status === 'accepted' ? `<label>Starting odometer km</label><input id="odo" type="number"><label>Photo</label><input id="odoPhoto" type="file" accept="image/*"><button class="big" id="startBtn">▶ Trip Start</button>` : `
    <label>Ending odometer km</label><input id="odo" type="number"><label>Photo</label><input id="odoPhoto" type="file" accept="image/*">
    <label>Waiting hours</label><input id="waitH" type="number" step="0.5" value="0">
    <div class="row"><div><label>Toll ₹</label><input id="toll" type="number" value="0"></div><div><label>Parking ₹</label><input id="park" type="number" value="0"></div></div>
    <button class="big" id="endBtn">⏹ Trip End</button>`}
    <button class="sos" id="dSos">🆘 SOS</button></div>` : ''}
  ${(s.cancelled || []).map(b => `<div class="card"><p><span class="pill off">❌ ${lang==='ta'?'Customer cancel பண்ணிட்டாங்க':'Cancelled by customer'}</span> <span class="pill">${tripLabel(b)}</span> ${esc(b.pickup)} → ${esc(b.drop)}</p><p class="muted">${esc(b.name)} · ${esc(b.phone)}${b.cancelledAt ? ' · ' + new Date(b.cancelledAt).toLocaleString() : ''}</p></div>`).join('')}
  ${s.done.map(b => `<div class="card"><p><span class="pill">${tripLabel(b)}</span> ${esc(b.pickup)} → ${esc(b.drop)} · ₹${b.bill.total} ${b.rating ? '⭐' + b.rating : ''}</p>
    <p class="muted">${b.bill.km} km · fare ₹${b.bill.distanceFare} · waiting ₹${b.bill.waitingCharge} · empty ₹${b.bill.emptyCharge || 0} · toll ₹${b.bill.toll} · parking ₹${b.bill.parking}<br>${emptyLine(b)}</p>
    <p class="muted">${b.bill.commission > 0 ? `Commission ₹${b.bill.commission} wallet-ல இருந்து deduct ஆச்சு${b.walletBalanceAfter != null ? ' · balance ₹' + b.walletBalanceAfter : ''}` : 'Commission இல்லை (5 km-க்குள்)'}</p>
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
  wireWallet(s);
  document.querySelectorAll('.billBtn').forEach(btn => btn.onclick = () => downloadBill(s.done.find(x => x.id === btn.dataset.id)));
  if (s.me.lat) { setMarker('me', { lat: s.me.lat, lng: s.me.lng }, 'You'); }
}
function walletHtml(s) {
  const w = s.wallet || { balance: s.me.walletBalance || 0, history: [], recharges: [] };
  const ta = lang === 'ta';
  return `<div class="card"><h3>👛 ${ta ? 'Commission Wallet' : 'Commission Wallet'}: ₹${w.balance}</h3>
  ${w.balance <= 0 ? `<p><b>${ta ? 'Balance 0 — recharge பண்ணுங்க. AI screenshot correct-னா உடனே balance ஏறும்; இல்லன்னா Admin approve பண்ணனும். அப்புறம் தான் புது order வரும்.' : 'Balance is zero — recharge to receive new orders. AI-verified screenshots credit instantly; otherwise Admin approval is needed.'}</b></p>` : `<p class="muted">${ta ? 'Trip முடிஞ்சதும் commission wallet-ல இருந்து automatic-ஆ குறையும்.' : 'Commission is auto-deducted from wallet at trip end.'}</p>`}
  <label>${ta ? 'Recharge amount (எவ்வளவு வேணும்னாலும்)' : 'Recharge amount (any amount)'}</label>
  <div class="row">${[500, 1000, 2000].map(a => `<button class="ghost rechQuick" data-amt="${a}">₹${a}</button>`).join('')}</div>
  <input id="rechAmt" type="number" min="1" placeholder="500">
  <div class="row">${['Google Pay', 'PhonePe', 'Paytm'].map(a => `<button class="payBtn">${a}</button>`).join('')}</div>
  <img class="doc" id="rechQr" style="width:180px" alt="UPI QR">
  <label>${ta ? 'Payment screenshot' : 'Payment screenshot'}</label><input type="file" accept="image/*" id="rechProof">
  <label>UPI transaction ID</label><input id="rechTxn">
  <button class="big" id="rechBtn">${ta ? 'Recharge submit பண்ணு' : 'Submit recharge'}</button>
  ${(w.recharges || []).length ? `<h4>${ta ? 'Recharge status' : 'Recharge status'}</h4>` + w.recharges.map(r => `<p>₹${r.amount} · <span class="pill">${esc(r.status)}</span> <span class="muted">${new Date(r.createdAt).toLocaleString()}${r.aiVerdict ? ' · AI ' + esc(r.aiVerdict) : ''}</span></p>`).join('') : ''}
  ${(w.history || []).length ? `<h4>${ta ? 'Wallet history' : 'Wallet history'}</h4>` + w.history.map(h => `<p>${h.amount >= 0 ? '+' : ''}₹${h.amount} · ${esc(h.note || h.type)} <span class="muted">balance ₹${h.balanceAfter} · ${new Date(h.at).toLocaleString()}</span></p>`).join('') : ''}
  </div>`;
}
function wireWallet(s) {
  const amt = () => Math.round(Number($('#rechAmt')?.value) || 0);
  const updQr = () => { const q = $('#rechQr'); if (q) q.src = 'https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=' + encodeURIComponent('upi://pay?pa=' + s.upiId + '&pn=YT%20Cabs' + (amt() > 0 ? '&am=' + amt() : '') + '&cu=INR'); };
  updQr();
  document.querySelectorAll('.rechQuick').forEach(b => b.onclick = () => { $('#rechAmt').value = b.dataset.amt; updQr(); });
  if ($('#rechAmt')) $('#rechAmt').oninput = updQr;
  document.querySelectorAll('.payBtn').forEach(btn => btn.onclick = () => {
    if (!(amt() > 0)) return alert(lang === 'ta' ? 'முதலில் amount போடுங்க' : 'Enter amount first');
    location.href = `upi://pay?pa=${encodeURIComponent(s.upiId)}&pn=YT%20Cabs&am=${amt()}&cu=INR`;
  });
  if ($('#rechBtn')) $('#rechBtn').onclick = async () => {
    try {
      const r = await api('/api/driver/wallet-recharge', { body: { amount: amt(), proofImg: await fileToDataUrl($('#rechProof')), txnId: $('#rechTxn').value.trim() } }, 'driver');
      alert(r.recharge.status === 'approved'
        ? (lang === 'ta' ? '✅ AI verify ஆச்சு — wallet-ல ₹' + r.recharge.amount + ' credit ஆயிடுச்சு!' : '✅ AI verified — ₹' + r.recharge.amount + ' credited to wallet!')
        : (lang === 'ta' ? '✅ Recharge submit ஆச்சு. AI-க்கு confirm ஆகல — Admin approve பண்ணதும் balance ஏறும்.' : '✅ Recharge submitted. AI could not confirm — balance updates after Admin approval.'));
      $('#rechAmt').value = ''; $('#rechTxn').value = ''; $('#rechProof').value = '';
      refreshDriver();
    } catch (e) { alert(e.message); }
  };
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
let adminMsg = '';
// Admin form preservation: the 5s auto-refresh used to replace #adminBox
// innerHTML and wipe half-typed Add-driver / wallet-adjust / settings
// inputs (form "closed" while typing). Cache every field value, skip the
// redraw while a field is focused/dirty or a modal is open, and restore
// values+focus after any redraw that does happen.
let adminFormCache = {}, adminDirty = new Set(), adminClearKeys = new Set(), adminNotice = '';
const adminFieldKey = el => el.id ? '#' + el.id : (el.className.split(' ')[0] + ':' + (el.dataset.id || ''));
function findAdminField(key) {
  const box = $('#adminBox'); if (!box) return null;
  return [...box.querySelectorAll('input,select,textarea')].find(el => adminFieldKey(el) === key) || null;
}
function captureAdminForm() {
  const box = $('#adminBox'); if (!box) return;
  box.querySelectorAll('input,select,textarea').forEach(el => {
    const k = adminFieldKey(el);
    if (!adminClearKeys.has(k)) adminFormCache[k] = el.value;
  });
}
function restoreAdminForm(focusKey, selStart, selEnd) {
  const box = $('#adminBox'); if (!box) return;
  box.querySelectorAll('input,select,textarea').forEach(el => {
    const k = adminFieldKey(el);
    if (adminClearKeys.has(k)) { el.value = ''; delete adminFormCache[k]; adminDirty.delete(k); }
    else if (k in adminFormCache) el.value = adminFormCache[k];
  });
  adminClearKeys.clear();
  if (focusKey) { const el = findAdminField(focusKey); if (el) { el.focus(); try { el.setSelectionRange(selStart, selEnd); } catch {} } }
}
function adminFormBusy() {
  if (document.querySelector('.modal')) return true; // never redraw under an open modal
  const a = document.activeElement;
  if (a && a.closest && a.closest('#adminBox') && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return true;
  return [...adminDirty].some(k => findAdminField(k)); // half-typed form on this tab
}
function clearAdminFields(keys) { keys.forEach(k => { adminClearKeys.add(k); adminDirty.delete(k); delete adminFormCache[k]; const el = findAdminField(k); if (el) el.value = ''; }); }
document.addEventListener('input', e => {
  if (e.target.closest && e.target.closest('#adminBox')) { const k = adminFieldKey(e.target); adminDirty.add(k); adminFormCache[k] = e.target.value; }
});
document.addEventListener('change', e => {
  if (e.target.closest && e.target.closest('#adminBox')) { const k = adminFieldKey(e.target); adminDirty.add(k); adminFormCache[k] = e.target.value; }
});
// Every Admin action: Tamil error in a modal (form stays open behind it,
// nothing is wiped), Tamil success notice, refresh only on success.
async function adminAction(btn, fn, successMsg, clearKeys) {
  if (btn) btn.disabled = true;
  try {
    const r = await fn();
    if (clearKeys) clearAdminFields(clearKeys);
    adminNotice = successMsg || '';
    await refreshAdmin();
    return r;
  } catch (e) {
    if (e.status === 401) { // 403 (wallet/blocked) must not log Admin out
      localStorage.removeItem('yt_token_admin'); adminState = null;
      adminMsg = 'Session முடிஞ்சிடுச்சு — மறுபடி Admin password கொடுத்து login பண்ணுங்க.';
      if (view === 'admin') renderAdmin();
      return null;
    }
    showModal(`<h3>⚠️ முடியல-ங்க</h3><p>${esc(e.message || e)}</p><p class="muted">Form அப்படியே இருக்கு — சரி பண்ணி மறுபடி try பண்ணுங்க.</p>`);
    return null;
  } finally { if (btn && btn.isConnected) btn.disabled = false; }
}
function renderAdmin() {
  if (!token('admin')) {
    app.innerHTML = `<div class="card sheet-static"><h3 class="card-title">🛠 Admin ${t('login')}</h3>
    ${adminMsg ? `<p><b>${esc(adminMsg)}</b></p>` : ''}<label>${t('password')}</label><input id="apass" type="password">
    <button class="big" id="alogin">${t('login')}</button></div>`;
    $('#alogin').onclick = async () => {
      try { const r = await api('/api/login-admin', { body: { password: $('#apass').value } }); localStorage.setItem('yt_token_admin', r.token); adminMsg = ''; adminState = null; renderAdmin(); }
      catch (e) { showModal(`<h3>⚠️ Login முடியல-ங்க</h3><p>${esc(e.message)}</p><p class="muted">Admin password சரியா type பண்ணி மறுபடி try பண்ணுங்க.</p>`); }
    };
    return;
  }
  captureAdminForm(); // keep half-typed form across tab switches too
  app.innerHTML = `<div class="row admin-tabs">${['today', 'customers', 'drivers', 'bookings', 'commission', 'settings', 'map'].map(k =>
    `<button class="${adminTab === k ? '' : 'ghost'}" data-tab="${k}">${k}</button>`).join('')}</div><div id="adminBox">${adminState ? '' : '<div class="card">Loading…</div>'}</div><div id="map"></div>`;
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { adminTab = b.dataset.tab; renderAdmin(); });
  if (adminState) { try { drawAdmin(); } catch {} } // show last known data instantly, never blank/Loading
  initMap(); refreshAdmin();
}
function adminErrorBox(e) {
  const box = $('#adminBox'); if (!box) return;
  box.innerHTML = `<div class="card"><h3>⚠️ Admin load ஆகல</h3>
    <p>${esc(e.message || e)}</p>
    <p class="muted">Net/server பிரச்சினையா இருக்கலாம். மறுபடி try பண்ணுங்க.</p>
    <div class="row"><button class="big" id="adminRetry">மறுபடி try பண்ணு</button>
    <button class="ghost" id="alogout">${t('logout')}</button></div></div>`;
  const rt = $('#adminRetry'); if (rt) rt.onclick = () => { box.innerHTML = '<div class="card">Loading…</div>'; refreshAdmin(); };
  const lo = $('#alogout'); if (lo) lo.onclick = () => { localStorage.removeItem('yt_token_admin'); adminState = null; renderAdmin(); };
}
async function refreshAdmin() {
  if (view !== 'admin' || !token('admin')) return;
  try {
    adminState = await api('/api/admin/state', {}, 'admin');
    if (!adminFormBusy()) drawAdmin(); // typing/modal open: keep form, redraw later
  } catch (e) {
    // Stale token (e.g. sessions lost on redeploy) used to leave Admin on
    // "Loading…" forever because this catch was empty. Go back to login.
    if (e.status === 401) { // 403 (wallet/blocked) must not log Admin out
      localStorage.removeItem('yt_token_admin'); adminState = null;
      adminMsg = lang === 'ta' ? 'Session முடிஞ்சிடுச்சு — மறுபடி Admin password கொடுத்து login பண்ணுங்க.' : 'Session expired — please log in again.';
      if (view === 'admin') renderAdmin();
      return;
    }
    if (!adminState) adminErrorBox(e); // error message + retry, not infinite Loading
  }
}
function drawAdmin() {
  const box = $('#adminBox'); if (!box) return;
  // Defensive defaults: render even if server returns empty/partial/old-shape data
  const s = { settings: {}, customers: [], drivers: [], bookings: [], today: { trips: 0, revenue: 0, commission: 0 }, commissionDue: [], recharges: [], sos: [], ...(adminState || {}) };
  s.customers = s.customers || []; s.drivers = s.drivers || []; s.bookings = s.bookings || [];
  s.commissionDue = s.commissionDue || []; s.recharges = s.recharges || []; s.sos = s.sos || [];
  s.today = s.today || { trips: 0, revenue: 0, commission: 0 }; s.settings = s.settings || {};
  captureAdminForm();
  const a = document.activeElement;
  const focusKey = a && a.closest && a.closest('#adminBox') ? adminFieldKey(a) : null;
  const selStart = a && a.selectionStart, selEnd = a && a.selectionEnd, scrollY = window.scrollY;
  try { drawAdminInner(s, box); } catch (e) { adminErrorBox(e); return; }
  if (adminNotice) {
    box.insertAdjacentHTML('afterbegin', `<div class="card"><p><b>${esc(adminNotice)}</b> <button class="ghost" id="adminNoticeOk">OK</button></p></div>`);
    const ok = $('#adminNoticeOk'); if (ok) ok.onclick = () => { adminNotice = ''; ok.closest('.card').remove(); };
  }
  restoreAdminForm(focusKey, selStart, selEnd);
  window.scrollTo(0, scrollY);
}
function drawAdminInner(s, box) {
  if (s.sos.length && adminTab === 'today') box.dataset.sos = '1';
  if (adminTab === 'today') box.innerHTML = `<div class="card"><h3>இன்று</h3>
    <p>Trips: <b>${s.today.trips ?? 0}</b> · Revenue: <b>₹${s.today.revenue ?? 0}</b> · Commission: <b>₹${s.today.commission ?? 0}</b></p>
    <p>Online drivers: ${s.drivers.filter(d => d.online).length} / ${s.drivers.length}</p>
    ${s.sos.map(x => `<p>🆘 ${esc(x.by)} · ${esc(x.phone)} · ${esc(x.pickup)} · ${new Date(x.at).toLocaleTimeString()} ${x.lat ? `<a target="_blank" href="https://maps.google.com/?q=${x.lat},${x.lng}">map</a>` : ''}</p>`).join('')}
    <button class="ghost" id="alogout">${t('logout')}</button></div>`;
  if (adminTab === 'customers') box.innerHTML = `<div class="card">${s.customers.map(c => `<p>${esc(c.name)} · ${esc(c.phone)}</p>`).join('') || '—'}</div>`;
  if (adminTab === 'drivers') box.innerHTML = s.drivers.map(d => `<div class="card">
    <img class="avatar" src="${d.photo || ''}"><p><b>${esc(d.name)}</b> · ${esc(d.phone)} · ${esc(d.vehicleNo)} ${esc(d.carModel)} (${esc(d.carType)})
    <span class="pill ${d.online ? 'on' : 'off'}">${d.online ? 'ONLINE' : 'OFFLINE'}</span> <span class="pill">${esc(d.status)}</span> ${d.rating ? '⭐' + d.rating : ''} ${d.blocked ? '· wallet 0 — order வராது' : ''} · 👛 ₹${d.walletBalance ?? 0}</p>
    ${aiDocHtml(d)}
    ${Object.entries(d.docs || {}).map(([k, v]) => `<p>${k} expiry: ${esc(v.expiry || '-')}</p>${v.img ? `<img class="doc" src="${v.img}">` : ''}`).join('')}
    <div class="row"><button class="green drvStatus" data-id="${d.id}" data-st="approved">Approve</button>
    <button class="danger drvStatus" data-id="${d.id}" data-st="blocked">Block</button></div></div>`).join('') +
    `<div class="card"><h3>Add driver</h3><label>${t('name')}</label><input id="adName"><label>${t('phone')}</label><input id="adPhone">
     <label>${t('password')}</label><input id="adPass"><label>Vehicle</label><input id="adVeh">
     <button class="big" id="adAdd">Add</button></div>`;
  if (adminTab === 'bookings') box.innerHTML = s.bookings.map(b => `<div class="card">
    <p><span class="pill">${esc(statusLabel(b.status))}</span> <span class="pill">${tripLabel(b)}</span> ${esc(b.pickup)} → ${esc(b.drop)}<br>${esc(b.name)} ${esc(b.phone)} · code ${esc(b.code)}
    ${b.status === 'cancelled' ? `<br>❌ Customer cancel பண்ணிட்டாங்க${b.cancelledAt ? ' · ' + new Date(b.cancelledAt).toLocaleString() : ''}` : ''}${b.bill ? `<br>₹${b.bill.total} · fare ₹${b.bill.distanceFare} · waiting ₹${b.bill.waitingCharge} · empty ₹${b.bill.emptyCharge || 0} · toll ₹${b.bill.toll} · parking ₹${b.bill.parking} (commission ₹${b.bill.commission} ${b.commissionVia === 'wallet' ? 'wallet deduct' : b.commissionPaid ? 'paid' : 'due'})` : ''} ${b.rating ? '⭐' + b.rating : ''}${emptyLine(b) ? '<br>' + emptyLine(b) : ''}</p>
    ${b.proofAi ? `<p>${aiBadge(b.proofAi.verdict)} commission screenshot${b.proofAi.reason ? ' — ' + esc(b.proofAi.reason) : ''}${b.proofAi.extracted?.txnId ? '<br><span class="muted">txn: ' + esc(b.proofAi.extracted.txnId) + (b.proofAi.extracted.amount ? ' · ₹' + esc(b.proofAi.extracted.amount) : '') + '</span>' : ''}</p>` : ''}
    ${b.proofImg ? `<img class="doc" src="${b.proofImg}">` : ''}
    ${b.startPhoto ? `<img class="doc" src="${b.startPhoto}">` : ''}${b.endPhoto ? `<img class="doc" src="${b.endPhoto}">` : ''}
    ${['waiting', 'offered'].includes(b.status) ? `<div class="row"><select id="asg_${b.id}">${s.drivers.filter(d => d.status === 'approved').map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select>
    <button class="assignBtn" data-id="${b.id}">Assign</button><button class="ghost restartBtn" data-id="${b.id}">Restart dispatch</button></div>` : ''}
    ${b.bill ? `<button class="ghost billBtn" data-id="${b.id}">${t('bill')}</button>` : ''}</div>`).join('') || '<div class="card">—</div>';
  if (adminTab === 'commission') box.innerHTML =
    `<div class="card"><h3>👛 Wallet recharge requests</h3>${(s.recharges || []).length ? '' : '<p class="muted">Recharge request இல்லை</p>'}</div>` +
    (s.recharges || []).map(r => `<div class="card"><p><b>${esc(r.driverName)}</b> ${esc(r.driverPhone)} · ₹${r.amount} · <span class="pill">${esc(r.status)}</span></p>
      <p class="muted">${new Date(r.createdAt).toLocaleString()} · txn ${esc(r.txnId)}</p>
      ${r.ai ? `<p>${aiBadge(r.ai.verdict)} recharge screenshot${r.ai.reason ? ' — ' + esc(r.ai.reason) : ''}${r.ai.extracted?.txnId ? '<br><span class="muted">txn: ' + esc(r.ai.extracted.txnId) + (r.ai.extracted.amount ? ' · ₹' + esc(r.ai.extracted.amount) : '') + '</span>' : ''}</p>` : ''}
      ${r.proofImg ? `<img class="doc" src="${r.proofImg}">` : ''}
      ${r.autoApproved ? '<span class="pill on">AI auto-approved</span>' : ''}${r.status === 'pending' ? `<div class="row"><button class="green rechDecide" data-id="${r.id}" data-dec="approved">Approve + credit</button><button class="danger rechDecide" data-id="${r.id}" data-dec="rejected">Reject</button></div>` : ''}</div>`).join('') +
    `<div class="card"><h3>Driver wallet balances</h3>${s.drivers.map(d => `<p><b>${esc(d.name)}</b> · 👛 ₹${d.walletBalance ?? 0} ${d.blocked ? '<span class="pill off">order வராது</span>' : ''}</p>
      <div class="row"><input class="adjAmt" data-id="${d.id}" type="number" placeholder="+500 / -100"><input class="adjNote" data-id="${d.id}" placeholder="note"><button class="ghost adjBtn" data-id="${d.id}">Adjust</button></div>
      ${(d.walletHistory || []).slice(0, 5).map(h => `<p class="muted">${h.amount >= 0 ? '+' : ''}₹${h.amount} ${esc(h.note || h.type)} · balance ₹${h.balanceAfter}</p>`).join('')}`).join('') || '—'}</div>` +
    (s.commissionDue.length ? `<div class="card"><h3>பழைய commission due (wallet-க்கு முன்னாடி)</h3>${s.commissionDue.map(b => `<p>${esc(b.driver?.name || '')} · ₹${b.bill?.commission ?? 0} due · ${esc(b.pickup)} → ${esc(b.drop)}</p>`).join('')}</div>` : '');
  if (adminTab === 'settings') {
    const st = s.settings;
    box.innerHTML = `<div class="card">${[['first5Fare', 'First 5 km ₹'], ['rateUpto30', '≤30 km ₹/km'], ['rate31to50', '31-50 ₹/km'], ['rate51to130', '51-130 ₹/km'], ['rateAbove130', '>130 ₹/km'], ['waitingPerHour', 'Waiting ₹/hour'], ['dropRate', 'Drop Taxi ₹/km'], ['emptyRate', 'Empty (pickup) ₹/km'], ['emptyFreeKm', 'Empty free km'], ['commissionPct', 'Commission %']].map(([k, l]) =>
      `<label>${l}</label><input id="set_${k}" type="number" step="any" value="${st[k] ?? ''}">`).join('')}
      <label>UPI ID</label><input id="set_upiId" value="${esc(st.upiId)}">
      <label>SOS owner phone</label><input id="set_sosPhone" value="${esc(st.sosPhone)}">
      <button class="big" id="saveSettings">Save</button></div>`;
    $('#saveSettings').onclick = e => {
      const keys = ['first5Fare', 'rateUpto30', 'rate31to50', 'rate51to130', 'rateAbove130', 'waitingPerHour', 'dropRate', 'emptyRate', 'emptyFreeKm', 'commissionPct'];
      const body = {};
      for (const k of keys) {
        const v = $('#set_' + k).value.trim();
        if (v === '' || !Number.isFinite(+v) || +v < 0) { showModal(`<h3>⚠️ முடியல-ங்க</h3><p>${k} சரியான number கொடுங்க (0 அல்லது அதுக்கு மேல).</p><p class="muted">Form அப்படியே இருக்கு — சரி பண்ணி மறுபடி Save பண்ணுங்க.</p>`); return; }
        body[k] = +v;
      }
      body.upiId = $('#set_upiId').value.trim(); body.sosPhone = $('#set_sosPhone').value.trim();
      adminAction(e.currentTarget, async () => {
        await api('/api/admin/settings', { body }, 'admin'); loadSettings();
        keys.concat(['upiId', 'sosPhone']).forEach(k => adminDirty.delete('#set_' + k)); // saved: values stay shown, refresh can resume
      }, '✅ Settings save ஆயிடுச்சு');
    };
  }
  if (adminTab === 'map') {
    box.innerHTML = `<div class="card">${s.drivers.map(d => `<p>${esc(d.name)} <span class="pill ${d.online ? 'on' : 'off'}">${d.online ? 'ONLINE' : 'OFFLINE'}</span> ${d.locAt ? new Date(d.locAt).toLocaleTimeString() : ''}</p>`).join('') || 'Driver யாரும் இல்லை'}</div>`;
    s.drivers.filter(d => d.lat).forEach(d => setMarker('drv' + d.id, { lat: d.lat, lng: d.lng }, d.name));
  }
  document.querySelectorAll('.drvStatus').forEach(b => b.onclick = () => adminAction(b,
    () => api('/api/admin/driver-status', { body: { driverId: b.dataset.id, status: b.dataset.st } }, 'admin'),
    b.dataset.st === 'approved' ? '✅ Driver approve ஆயிட்டாரு' : '✅ Driver block ஆயிட்டாரு'));
  document.querySelectorAll('.assignBtn').forEach(b => b.onclick = () => {
    const sel = $('#asg_' + b.dataset.id);
    if (!sel || !sel.value) { showModal('<h3>⚠️ முடியல-ங்க</h3><p>Assign பண்ண approved driver யாரும் இல்லை / select பண்ணல.</p>'); return; }
    adminAction(b, () => api('/api/admin/assign', { body: { bookingId: b.dataset.id, driverId: sel.value } }, 'admin'), '✅ Driver assign ஆயிட்டாரு');
  });
  document.querySelectorAll('.rechDecide').forEach(b => b.onclick = () => adminAction(b,
    () => api('/api/admin/wallet-recharge-decide', { body: { rechargeId: b.dataset.id, decision: b.dataset.dec } }, 'admin'),
    b.dataset.dec === 'approved' ? '✅ Recharge approve ஆகி wallet-ல credit ஆயிடுச்சு' : '✅ Recharge reject ஆயிடுச்சு'));
  document.querySelectorAll('.adjBtn').forEach(b => b.onclick = () => {
    const amtEl = document.querySelector('.adjAmt[data-id="' + b.dataset.id + '"]');
    const noteEl = document.querySelector('.adjNote[data-id="' + b.dataset.id + '"]');
    if (!amtEl.value.trim() || !Number(amtEl.value)) { showModal('<h3>⚠️ முடியல-ங்க</h3><p>Adjust amount கொடுங்க (+500 / -100 மாதிரி).</p><p class="muted">Form அப்படியே இருக்கு.</p>'); return; }
    adminAction(b, () => api('/api/admin/wallet-adjust', { body: { driverId: b.dataset.id, amount: amtEl.value, note: noteEl.value } }, 'admin'),
      '✅ Wallet adjust ஆயிடுச்சு', ['adjAmt:' + b.dataset.id, 'adjNote:' + b.dataset.id]);
  });
  document.querySelectorAll('.restartBtn').forEach(b => b.onclick = () => adminAction(b,
    () => api('/api/admin/restart-dispatch', { body: { bookingId: b.dataset.id } }, 'admin'), '✅ Dispatch மறுபடி start ஆயிடுச்சு'));
  document.querySelectorAll('.billBtn').forEach(b => b.onclick = () => downloadBill(s.bookings.find(x => x.id === b.dataset.id)));
  const add = $('#adAdd'); if (add) add.onclick = () => {
    const body = { name: $('#adName').value.trim(), phone: $('#adPhone').value.trim(), password: $('#adPass').value, vehicleNo: $('#adVeh').value.trim() };
    const bad = !body.name ? 'Driver பெயர் கொடுங்க.' : body.phone.replace(/\D/g, '').length < 10 ? 'சரியான mobile number கொடுங்க (10 digit).' : body.password.length < 4 ? 'Password குறைஞ்சது 4 எழுத்து கொடுங்க.' : '';
    if (bad) { showModal(`<h3>⚠️ முடியல-ங்க</h3><p>${bad}</p><p class="muted">Form அப்படியே இருக்கு — சரி பண்ணி மறுபடி Add பண்ணுங்க.</p>`); return; }
    adminAction(add, () => api('/api/admin/add-driver', { body }, 'admin'),
      '✅ Driver add ஆயிட்டாரு — அவரு phone + password வச்சு login பண்ணலாம்', ['#adName', '#adPhone', '#adPass', '#adVeh']);
  };
  const lo = $('#alogout'); if (lo) lo.onclick = () => { localStorage.removeItem('yt_token_admin'); adminState = null; adminFormCache = {}; adminDirty.clear(); adminNotice = ''; renderAdmin(); };
}

// ---------- shell ----------
function syncTabs() { document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.view === view)); }
function render() { if (!['book', 'driver', 'admin'].includes(view)) view = 'book'; syncTabs(); ({ book: renderBook, driver: renderDriver, admin: renderAdmin })[view](); }
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { view = b.dataset.view; render(); });
$('#langBtn').onclick = () => { lang = lang === 'ta' ? 'en' : 'ta'; localStorage.setItem('yt_lang', lang); applyLang(); render(); };
function applyLang() {
  $('#langBtn').textContent = lang === 'ta' ? 'English' : 'தமிழ்';
  $('#banner').textContent = T[lang].banner(settings.first5Fare) + ' · ' + T[lang === 'ta' ? 'en' : 'ta'].banner(settings.first5Fare);
  document.querySelectorAll('[data-t]').forEach(el => el.textContent = t(el.dataset.t));
}
async function loadSettings() { try { settings = await api('/api/public-settings'); } catch {} applyLang(); }
// 5-second auto-refresh (Book-page live cab / driver / admin), preserving
// booking form input by only redrawing the live-cab data box.
setInterval(() => {
  if (view === 'driver') refreshDriver();
  if (view === 'admin') refreshAdmin(); // refreshAdmin itself skips redraw while typing/modal open
  if (view === 'book' && trackBooking && ['waiting', 'offered', 'accepted', 'started'].includes(trackBooking.status)) {
    api('/api/lookup', { body: { phone: trackBooking.phone, code: trackBooking.code } }, 'customer').then(r => {
      const wasActive = trackBooking.status !== 'completed';
      trackBooking = r.booking; drawTrack();
      if (wasActive && trackBooking.status === 'completed') loadMyTrips(); // refresh My trips bill/rating list
    }).catch(() => {});
  }
}, 5000);
loadSettings().then(render);

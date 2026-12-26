{ map && map.invalidateSize(); if (fit) fitMapMarkers(); } catch {} }, ms));
}
// Top-view car icons by category (owner request): Mini = small hatchback,
// Sedan = longer sedan, SUV = bigger boxy SUV. Yellow/black/white, pointing
// up; rotated to heading when known. Pickup = green point dot, Drop = red
// point dot (no flag).
function carSvg(cat) {
  const c = String(cat || 'Sedan').toLowerCase();
  if (c === 'mini') return { w: 34, h: 46, svg: `<svg viewBox="0 0 34 46" width="34" height="46" aria-label="Mini"><rect x="4" y="3" width="26" height="40" rx="10" fill="#f5c518" stroke="#111" stroke-width="2.5"/><path d="M7 15 Q17 10 27 15 L26 21 L8 21 Z" fill="#111"/><rect x="8" y="22" width="18" height="9" rx="3" fill="#fff" stroke="#111" stroke-width="1.6"/><path d="M8 33 L26 33 L25 39 Q17 42 9 39 Z" fill="#111"/><circle cx="9" cy="7" r="2.4" fill="#fff" stroke="#111"/><circle cx="25" cy="7" r="2.4" fill="#fff" stroke="#111"/><rect x="1" y="10" width="4" height="8" rx="2" fill="#111"/><rect x="29" y="10" width="4" height="8" rx="2" fill="#111"/><rect x="1" y="30" width="4" height="8" rx="2" fill="#111"/><rect x="29" y="30" width="4" height="8" rx="2" fill="#111"/></svg>` };
  if (c === 'suv') return { w: 44, h: 58, svg: `<svg viewBox="0 0 44 58" width="44" height="58" aria-label="SUV"><rect x="4" y="2" width="36" height="54" rx="8" fill="#f5c518" stroke="#111" stroke-width="3"/><path d="M8 15 L36 15 L34 22 L10 22 Z" fill="#111"/><rect x="9" y="23" width="26" height="20" rx="3" fill="#fff" stroke="#111" stroke-width="1.8"/><line x1="13" y1="24" x2="13" y2="42" stroke="#111" stroke-width="2.4"/><line x1="31" y1="24" x2="31" y2="42" stroke="#111" stroke-width="2.4"/><path d="M10 45 L34 45 L35 52 L9 52 Z" fill="#111"/><circle cx="11" cy="7" r="3" fill="#fff" stroke="#111"/><circle cx="33" cy="7" r="3" fill="#fff" stroke="#111"/><rect x="0" y="11" width="5" height="11" rx="2" fill="#111"/><rect x="39" y="11" width="5" height="11" rx="2" fill="#111"/><rect x="0" y="38" width="5" height="11" rx="2" fill="#111"/><rect x="39" y="38" width="5" height="11" rx="2" fill="#111"/></svg>` };
  return { w: 38, h: 56, svg: `<svg viewBox="0 0 38 56" width="38" height="56" aria-label="Sedan"><rect x="5" y="2" width="28" height="52" rx="11" fill="#f5c518" stroke="#111" stroke-width="2.7"/><path d="M9 19 Q19 14 29 19 L28 25 L10 25 Z" fill="#111"/><rect x="10" y="26" width="18" height="11" rx="3" fill="#fff" stroke="#111" stroke-width="1.6"/><path d="M10 39 L28 39 L29 46 Q19 50 9 46 Z" fill="#111"/><circle cx="11" cy="7" r="2.7" fill="#fff" stroke="#111"/><circle cx="27" cy="7" r="2.7" fill="#fff" stroke="#111"/><rect x="1" y="13" width="4.5" height="9" rx="2" fill="#111"/><rect x="32.5" y="13" width="4.5" height="9" rx="2" fill="#111"/><rect x="1" y="36" width="4.5" height="9" rx="2" fill="#111"/><rect x="32.5" y="36" width="4.5" height="9" rx="2" fill="#111"/></svg>` };
}
const markerCarState = {};
function markerIcon(k, opts) {
  opts = opts || {};
  if (k === 'pickup' || k === 'drop') { // round point dots, distinct colours
    const col = k === 'pickup' ? '#0a8a5c' : '#d92d20';
    return Leaf().divIcon({ className: 'yt-marker yt-point', html: `<span class="yt-dot" style="background:${col}"></span>`, iconSize: [26, 26], iconAnchor: [13, 13] });
  }
  if (k === 'cab' || k === 'me' || k.startsWith('drv')) {
    const car = carSvg(opts.car || 'Sedan');
    const rot = Number.isFinite(opts.heading) ? Math.round(opts.heading) : 0;
    return Leaf().divIcon({ className: 'yt-marker yt-car', html: `<span class="yt-car-wrap" style="transform:rotate(${rot}deg)">${car.svg}</span>`, iconSize: [car.w, car.h], iconAnchor: [car.w / 2, car.h / 2] });
  }
  return Leaf().divIcon({ className: 'yt-marker', html: `<span>📍</span>`, iconSize: [34, 34], iconAnchor: [17, 17] });
}
function bearingDeg(a, b) {
  const rad = x => x * Math.PI / 180;
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}
function googleEmbed(el, center) { // last-resort visible map if Leaflet/tiles blocked
  const raw = center || (markerView.cab === view ? markerPos.cab : null) || (markerView.pickup === view ? markerPos.pickup : null) || { lat: 10.9601, lng: 78.0766 };
  const c = { lat: Number(raw.lat) || 10.9601, lng: Number(raw.lng) || 78.0766 }; // final58 numeric only
  el.innerHTML = `<iframe class="gmap" title="map" loading="lazy" src="https://maps.google.com/maps?q=${c.lat},${c.lng}&z=13&output=embed"></iframe>`;
}
function initMap(center) {
  const el = $('#map'); if (!el) return;
  if (!Leaf()) { // show loading, retry with fallback CDN, never blank grey box
    el.innerHTML = `<div class="map-loading">🗺 ${L('வரைபடம் வருகிறது…', 'Map loading…')}</div>`;
    ensureLeaflet().then(ok => { if (ok && $('#map') === el) initMap(center);
      else if ($('#map') === el) el.innerHTML = `<div class="map-loading">🗺 ${L('வரைபடம் வரவில்லை — இணையத்தைச் சரிபார்த்து பக்கத்தை மீண்டும் திறவுங்கள்', 'Map could not load — check connection and reopen the page')}</div>`; });
    return;
  }
  // final57: remember what THIS map instance was showing so a re-init
  // (re-render/theme/tab) restores markers+tooltips+nav chip. A fresh
  // page load has markers={} so stale cab/driver markers never resurrect.
  const prevMarkerKeys = Object.keys(markers);
  const prevNavHtml = document.getElementById('navBanner')?.innerHTML || '';
  try {
    if (map) { try { map.remove(); } catch {} map = null; markers = {}; routeLayers = []; navLayers = []; }
    if (mapResizeObs) { try { mapResizeObs.disconnect(); } catch {} mapResizeObs = null; }
    el.innerHTML = '';
    clearStaleMapOwnership(); const centrePos = center || (markerView.cab === view ? markerPos.cab : null) || (markerView.pickup === view ? markerPos.pickup : null) || { lat: 10.9601, lng: 78.0766 }; map = Leaf().map(el, { zoomControl: true }).setView([Number(centrePos.lat) || 10.9601, Number(centrePos.lng) || 78.0766], 13); // Karur; final58 centre only on this view's markers
    // final57 layer order: satellite(200) < labels(350) < route(400) < nav(450) < markers(600) < tooltips(650) < popups(700)
    map.createPane('labelsPane'); map.getPane('labelsPane').style.zIndex = 350; map.getPane('labelsPane').style.pointerEvents = 'none';
    map.createPane('navPane'); map.getPane('navPane').style.zIndex = 450; map.getPane('navPane').style.pointerEvents = 'none';
    let tileErrors = 0, fellBack = false;
    // Full satellite view (Esri World Imagery) + place/road labels overlay.
    // Route polyline (black casing + yellow core) and markers draw above.
    const tiles = Leaf().tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri, Maxar, Earthstar Geographics', maxZoom: 19 });
    // Labels: Esri reference layers (keyless). CARTO keyless basemap
    // tiles now return an "API KEY REQUIRED" watermark image (final11).
    const labels = [Leaf().tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri', maxZoom: 19, pane: 'labelsPane' }),
      Leaf().tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri', maxZoom: 19, pane: 'labelsPane' })];
    let tileLoaded = false; tiles.on('tileload', () => { tileLoaded = true; });
    tiles.on('tileerror', () => { // satellite blocked -> Esri road map -> Google embed
      if (++tileErrors >= 4 && !fellBack && map) { fellBack = true; try { map.removeLayer(tiles); labels.forEach(l => map.removeLayer(l)); } catch {}
        const ct = Leaf().tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri, HERE, Garmin, OpenStreetMap contributors', maxZoom: 19 });
        let ce = 0; ct.on('tileload', () => { tileLoaded = true; });
        ct.on('tileerror', () => { if (++ce >= 4 && !tileLoaded && $('#map') === el) { map = null; googleEmbed(el, center); } });
        ct.addTo(map); refreshMapSize(true); }
    });
    setTimeout(() => { if (!tileLoaded && $('#map') === el && map) { try { map.remove(); } catch {} map = null; googleEmbed(el, center); } }, 7000);
    tiles.addTo(map); labels.forEach(l => l.addTo(map));
    // final23: restore ONLY pickup/drop. Cab/driver/me markers are never
    // restored from cache - they reappear only from a fresh server poll,
    // so an offline cab can never resurrect after refresh/re-render.
    // final57: restore ONLY markers owned by the current view — drv*
    // (Admin) must not resurrect in Book/Driver, cab (Book/Admin-trip)
    // not in Driver, me (Driver) not in Book/Admin, and a pickup/drop
    // from another view's trip must not appear here.
    const restoreKeys = new Set([...prevMarkerKeys, 'pickup', 'drop'].filter(k => markerView[k] === view));
    restoreKeys.forEach(k => { const pos = markerPos[k]; if (!pos) return;
      const car = markerCarState[k] || {};
      markers[k] = Leaf().marker([pos.lat, pos.lng], { icon: markerIcon(k, { car: car.car, heading: car.heading }), zIndexOffset: (k === 'pickup' || k === 'drop') ? 1000 : (k === 'cab' || k === 'me') ? 900 : 500 }).addTo(map).bindPopup(popupTextEl(pos.label || k));
      const short = { pickup: '🟢 ' + L('ஏறும் இடம்', 'Pickup'), drop: '🔴 ' + L('இறங்கும் இடம்', 'Drop') }[k];
      if (short && markers[k].bindTooltip) markers[k].bindTooltip(popupTextEl(short), { permanent: true, direction: 'top', offset: [0, -16], className: 'yt-tip' });
    });
    ensurePickupDropRoute(); // route line survives re-render / late Leaflet load
    if (routePts.length >= 2 && markerView.pickup === view && markerView.drop === view) drawRouteLine();
    if (view === 'driver' && navState && navState.pts.length >= 2) drawNavLine(); // final57 nav is Driver-only
    if (view === 'driver' && prevNavHtml && navState) showNavBanner(prevNavHtml); // nav chip back inside new map
    else if (view === 'driver' && navState) navChipEl();
    if (window.ResizeObserver) { mapResizeObs = new ResizeObserver(() => { try { map && map.invalidateSize(); } catch {} }); mapResizeObs.observe(el); }
    refreshMapSize(true);
  } catch { map = null; markers = {}; googleEmbed(el, center); } // visible fallback, never blank
}
window.addEventListener('resize', () => refreshMapSize(false));
window.addEventListener('orientationchange', () => refreshMapSize(true));
function setMarker(key, pos, label, opts) {
  if (!pos || pos.lat == null || pos.lng == null) return;
  // final57: a stale poll/GPS callback from another view must not plant
  // its marker in the view now on screen (drv=Admin, me=Driver,
  // cab=Book/Admin-trip; pickup/drop belong to whichever view set them).
  const markerAllowed = key.startsWith('drv') ? view === 'admin'
    : key === 'me' ? view === 'driver'
    : key === 'cab' ? (view === 'book' || view === 'admin') : true;
  if (!markerAllowed) return;
  if (markerView[key] && markerView[key] !== view) { // final58 ownership change: stale layer/route out first
    if (markers[key] && map) { try { map.removeLayer(markers[key]); } catch {} } delete markers[key];
    if (key === 'pickup' || key === 'drop') { clearRouteLayers(); routePts = []; routeKey = ''; routeSeq++; }
  }
  markerView[key] = view;
  opts = opts || {};
  // final37: customer cab marker snapped to road route, heading along road
  if (key === 'cab' && routePts.length >= 2) {
    const sn = snapToPts(pos, routePts);
    if (sn && sn.off <= 80) pos = { ...pos, lat: sn.lat, lng: sn.lng, heading: sn.heading };
  }
  const prev = markerPos[key];
  let heading = Number.isFinite(pos.heading) ? pos.heading : (Number.isFinite(opts.heading) ? opts.heading : (markerCarState[key]?.heading ?? 0));
  if (!Number.isFinite(pos.heading) && prev && havKm(prev, pos) * 1000 >= 12) heading = bearingDeg(prev, pos);
  markerPos[key] = { lat: +pos.lat, lng: +pos.lng, label: label || key };
  const carKey = (opts.car || markerCarState[key]?.car || 'Sedan') + ':' + Math.round(heading / 10) * 10;
  if (!map || !Leaf()) { markerCarState[key] = { car: opts.car || 'Sedan', heading }; if ($('#map')) initMap(markerPos[key]); return; }
  if (markers[key]) { markers[key].setLatLng([pos.lat, pos.lng]);
    if (markerCarState[key]?.iconKey !== carKey && markers[key].setIcon) markers[key].setIcon(markerIcon(key, { car: opts.car || markerCarState[key]?.car, heading }));
    if (markers[key].setPopupContent) markers[key].setPopupContent(popupTextEl(label || key));
    const short0 = { pickup: '🟢 ' + L('ஏறும் இடம்', 'Pickup'), drop: '🔴 ' + L('இறங்கும் இடம்', 'Drop') }[key];
    if (short0 && markers[key].bindTooltip && !(markers[key].getTooltip && markers[key].getTooltip()))
      markers[key].bindTooltip(popupTextEl(short0), { permanent: true, direction: 'top', offset: [0, -16], className: 'yt-tip' }); }
  else { markers[key] = Leaf().marker([pos.lat, pos.lng], { icon: markerIcon(key, { car: opts.car, heading }), zIndexOffset: (key === 'pickup' || key === 'drop') ? 1000 : (key === 'cab' || key === 'me') ? 900 : 500 }).addTo(map).bindPopup(popupTextEl(label || key));
    const short = { pickup: '🟢 ' + L('ஏறும் இடம்', 'Pickup'), drop: '🔴 ' + L('இறங்கும் இடம்', 'Drop') }[key];
    if (short && markers[key].bindTooltip) markers[key].bindTooltip(popupTextEl(short), { permanent: true, direction: 'top', offset: [0, -16], className: 'yt-tip' }); }
  markerCarState[key] = { car: opts.car || markerCarState[key]?.car || 'Sedan', heading, iconKey: carKey };
  if (key === 'pickup' || key === 'drop') ensurePickupDropRoute();
  refreshMapSize(false);
}
function removeMarker(key) { delete markerPos[key]; delete markerView[key]; delete markerCarState[key]; if (markers[key] && map) { try { if (markers[key].isPopupOpen && markers[key].isPopupOpen()) map.closePopup(); map.removeLayer(markers[key]); } catch {} } delete markers[key]; if (key === 'pickup' || key === 'drop') ensurePickupDropRoute(); }
// Round Trip fare is on up+down total km (pickup->drop->pickup);
// estKm is the one-way route km, Drop Taxi stays one-way.
const tripKm = () => (tripType === 'round' && estKm ? estKm * 2 : estKm);
function fareInfo() {
  const km = estKm ? tripKm().toFixed(1) : '?';
  showModal(`<h3>${t('fare')}</h3><p><b>${tripType === 'drop' ? t('dropTaxi') : t('roundTrip')}</b></p><p>${km} km</p>
  ${tripType === 'drop' ? `<p>${L('ஒரு வழிப் பயணம் — மேலே காட்டும் கட்டணமே தோராயக் கட்டணம்', 'One-way trip — the fare shown above is the approximate charge')}</p>` : `<p>${L('முதல் 5 km', 'First 5 km')} ₹${settings.first5Fare}</p>`}
  <p>${L('காத்திருப்பு', 'Waiting')}: ₹${settings.waitingPerHour}/${L('மணி நேரம்', 'hour')}${tripType === 'drop' ? L(' (இலவச நேரம் இல்லை, முதல் மணி நேரத்திலிருந்தே கட்டணம்)', ' (no free hour, charged from the first hour)') : tripKm() > 50 ? L(' (முதல் 1 மணி நேரம் இலவசம் — 50 km-க்கு மேல்)', ' (first 1 hour free — over 50 km)') : L(' (50 km-க்குள் இலவச நேரம் இல்லை)', ' (no free hour within 50 km)')}</p>
  <p>${L('ஏறும் இடத்திற்கு வாகனம் வரும் தூரம்', 'Empty distance for the cab to reach pickup')}: ${L('முதல்', 'first')} ${settings.emptyFreeKm ?? 2} km ${L('இலவசம், அதற்கு மேல்', 'free, beyond that')} ${L('கூடுதல் கட்டணம் (ஓட்டுநர் ஏற்றதும் சரியான கட்டணம் தெரியும்)', 'extra charge applies (exact charge shown once a driver accepts)')}</p>
  
  <p><b>${L('சுங்கம் / வாகன நிறுத்தக் கட்டணம் கூடுதல் — வாடிக்கையாளரே செலுத்த வேண்டும்', 'Toll / parking extra — payable by the customer')}</b></p><p class="muted">${L('இறுதிக் கட்டணம் GPS பயண தூரத்தின்படி.', 'Final fare is by GPS trip distance.')}</p>`);
}
const aiBadge = v => v === 'correct' ? L('✅ சரியாக உள்ளது', '✅ AI correct') : v === 'wrong' ? L('❌ தவறாக உள்ளது', '❌ AI wrong') : L('⚠️ உறுதியாகத் தெரியவில்லை — நேரடியாகச் சரிபாருங்கள்', '⚠️ AI uncertain — manual check');
function aiDocHtml(d) {
  if (!d.aiDocs) return `<p class="muted">${L('ஆவணச் சரிபார்ப்பு நடக்கவில்லை (பழைய பதிவு) — நேரடியாகச் சரிபாருங்கள்', 'AI document check not run (old registration) — manual check')}</p>`;
  const a = d.aiDocs;
  return `<p><b>${aiBadge(a.overall)}</b>${a.checkedAt ? ` <span class="muted">(${fmtDate(a.checkedAt)})</span>` : ''}</p>` +
    Object.entries(a.docs || {}).map(([k, v]) => {
      const e = v.extracted || {};
      const bits = [e.name && L('பெயர்: ', 'name: ') + e.name, e.vehicleNo && L('வாகன எண்: ', 'vehicle: ') + e.vehicleNo, e.docNo && L('எண்: ', 'no: ') + e.docNo, e.expiry && L('காலாவதி: ', 'expiry: ') + e.expiry].filter(Boolean).join(' · ');
      return `<p>${aiBadge(v.verdict)} <b>${esc(docLabel(k))}</b>${bits ? '<br><span class="muted">' + esc(bits) + '</span>' : ''}</p>`;
    }).join('');
}

// final31 SOS: tap = immediate 112 option, NO password, NO confirm.
// Admin alert + location go in background; WhatsApp/SMS share to Admin
// phone from authenticated /api/sos-contact only (final58).
function sosAdminPhone() { return ''; } // final58: never from public settings; authenticated /api/sos-contact only
function sosTap(b, by) {
  ensureAudio(); if (navigator.vibrate) navigator.vibrate([300, 100, 300]);
  let phone = sosAdminPhone();
  // final37/57: SOS phone is not public; fetch with login session, keep
  // it ONLY in this closure (never settings/DOM href), 112 shows instantly
  api('/api/sos-contact', { timeoutMs: 4000 }, by).then(r => { if (r) { let d = String(r.sosPhone || r.whatsappPhone || '').replace(/\D/g, ''); if (d.length === 10) d = '91' + d; if (d.length >= 11) phone = d; const sh = document.querySelector('#sosShare'); if (sh) { sh.innerHTML = shareHtml(); wireShare(sh); } } }).catch(() => {});
  let pos = (typeof myPos !== 'undefined' && myPos && myPos.lat) ? { lat: myPos.lat, lng: myPos.lng }
    : (b && b.pickupLat != null ? { lat: b.pickupLat, lng: b.pickupLng } : null);
  const shareText = () => {
    const loc = pos ? `https://maps.google.com/?q=${pos.lat},${pos.lng}` : (b ? b.pickup : '');
    return encodeURIComponent(`🆘 YT Cabs SOS! ${by === 'driver' ? 'Driver' : 'Customer'} emergency. Trip ${b ? b.code || ('YT' + b.id) : ''} ${b ? b.pickup + ' -> ' + b.drop : ''} Location: ${loc}`);
  };
  // final57: no phone in any href/DOM — URL is built only on tap.
  const shareHtml = () => phone ? `
    <p><button type="button" class="big green" data-sos-share="wa">💬 WhatsApp ${L('இருப்பிடம் அனுப்பு', 'share location')}</button></p>
    <p><button type="button" class="big" data-sos-share="sms">✉️ SMS ${L('இருப்பிடம் அனுப்பு', 'share location')}</button></p>
    <p><button type="button" class="big" data-sos-share="tel">📞 ${L('நிர்வாகியை அழை', 'Call Admin')}</button></p>` : '';
  const wireShare = root => { if (!root) return; root.querySelectorAll('[data-sos-share]').forEach(btn => btn.onclick = () => {
    if (!phone) return;
    const kind = btn.dataset.sosShare;
    if (kind === 'wa') window.open('https://wa.me/' + phone + '?text=' + shareText(), '_blank', 'noopener');
    else if (kind === 'sms') location.href = 'sms:+' + phone + '?&body=' + shareText();
    else location.href = 'tel:+' + phone;
  }); };
  const m = showModal(`<h3>🆘 ${L('அவசரம்!', 'Emergency!')}</h3>
    <p id="sosStatus">${L('நிர்வாகிக்கு அவசரச் செய்தி அனுப்புகிறது…', 'Sending SOS to Admin…')}</p>
    <p><a href="tel:112"><button class="danger big">📞 112 ${L('காவல்துறை / அவசரம்', 'Police / Emergency')}</button></a></p>
    <div id="sosShare">${shareHtml()}</div>`);
  wireShare(m);
  const done = ok => {
    const st = m.querySelector('#sosStatus');
    if (st) st.textContent = ok ? L('✅ அவசரச் செய்தி நிர்வாகிக்கு அனுப்பப்பட்டது', '✅ SOS sent to Admin')
      : L('⚠️ நிர்வாகிக்கு அனுப்ப முடியவில்லை — 112 அழையுங்கள்', '⚠️ Could not reach Admin — call 112');
    const sh = m.querySelector('#sosShare'); if (sh) { sh.innerHTML = shareHtml(); wireShare(sh); }
  };
  const send = () => api
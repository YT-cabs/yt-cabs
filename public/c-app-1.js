', countrycodes: 'in',
    viewbox, bounded: '0', addressdetails: '1', dedupe: '1', 'accept-language': lang, q });
  const phoParams = new URLSearchParams({ q, limit: '10', lang: 'en' });
  if (anchor) { phoParams.set('lat', anchor.lat); phoParams.set('lon', anchor.lng); }
  const [nom, pho] = await Promise.all([
    fetchPlacesJson('https://nominatim.openstreetmap.org/search?' + nomParams, signal),
    fetchPlacesJson('https://photon.komoot.io/api/?' + phoParams, signal)]);
  if (signal && signal.aborted) throw new DOMException('aborted', 'AbortError');
  let results = [];
  for (const x of (Array.isArray(nom) ? nom : [])) {
    const a = x.address || {};
    const name = x.name || String(x.display_name || '').split(',')[0];
    const parts = [a.suburb || a.neighbourhood || a.village || a.town || a.city, a.city || a.town,
      a.state_district || a.county, a.state].filter(Boolean);
    results.push({ name, label: [name, ...parts].filter((v, i, arr) => arr.indexOf(v) === i).slice(0, 4).join(', '),
      sub: parts.filter(v => normPlace(v) !== normPlace(name)).slice(0, 3).join(', '),
      lat: +x.lat, lng: +x.lon, type: x.type || x.addresstype, state: a.state || '',
      importance: +x.importance || 0, osmId: x.osm_type && x.osm_id ? x.osm_type + x.osm_id : '' });
  }
  for (const f of ((pho && pho.features) || [])) {
    const p = f.properties || {}, c = (f.geometry || {}).coordinates || [];
    if (p.countrycode && p.countrycode !== 'IN') continue;
    const name = p.name || p.street || p.city; if (!name) continue;
    const parts = [p.district, p.city, p.county, p.state].filter(Boolean);
    results.push({ name, label: [name, ...parts].filter((v, i, arr) => arr.indexOf(v) === i).slice(0, 4).join(', '),
      sub: parts.filter(v => normPlace(v) !== normPlace(name)).slice(0, 3).join(', '),
      lat: +c[1], lng: +c[0], type: p.osm_value || p.type, state: p.state || '',
      importance: 0.35, osmId: p.osm_type && p.osm_id ? String(p.osm_type).toLowerCase() + p.osm_id : '' });
  }
  results = results.filter(x => x.label && Number.isFinite(x.lat) && Number.isFinite(x.lng));
  if (!results.length && !/tamil nadu/i.test(q)) { // last resort: TN-qualified retry
    nomParams.set('q', q + ', Tamil Nadu, India');
    const retry = await fetchPlacesJson('https://nominatim.openstreetmap.org/search?' + nomParams, signal);
    for (const x of (Array.isArray(retry) ? retry : [])) {
      const name = x.name || String(x.display_name || '').split(',')[0];
      results.push({ name, label: String(x.display_name || name).split(',').slice(0, 4).join(',').trim(), sub: '',
        lat: +x.lat, lng: +x.lon, type: x.type, state: (x.address || {}).state || '', importance: +x.importance || 0, osmId: '' });
    }
    results = results.filter(x => x.label && Number.isFinite(x.lat));
  }
  const ranked = rankPlaces(results, q, anchor);
  if (placeCache.size > 100) placeCache.clear();
  placeCache.set(cacheKey, { at: Date.now(), results: ranked });
  return ranked;
}
async function geocode(q) { try { const r = await searchPlaces(q); return r[0] ? { lat: r[0].lat, lng: r[0].lng } : null; } catch { return null; } }
function recentPlaces() { try { return JSON.parse(store.get('yt_recent_places') || '[]'); } catch { return []; } }
function rememberPlace(r) {
  const list = [{ name: r.name, label: r.label, sub: r.sub || '', lat: r.lat, lng: r.lng },
    ...recentPlaces().filter(x => normPlace(x.label) !== normPlace(r.label))].slice(0, 5);
  store.set('yt_recent_places', JSON.stringify(list)); // on this phone only
}
function wirePlaceAutocomplete(kind) { // kind: 'pickup' | 'drop' — identical behaviour for both
  const input = $('#' + kind), list = $('#' + kind + 'Suggest');
  if (!input || !list) return;
  let timer = null, seq = 0, ctl = null;
  const hide = () => { list.hidden = true; list.innerHTML = ''; };
  const anchorFor = () => kind === 'drop' ? (pickupPos || myPos) : (myPos || dropPos);
  const showResults = (results, recent) => {
    list.hidden = false;
    list.innerHTML = (recent ? `<div class="place-note">🕘 ${L('சமீபத்திய இடங்கள்', 'Recent places')}</div>` : '')
      + results.map((r, i) => `<button type="button" class="place-item" data-i="${i}">📍 <b>${esc(r.name)}</b><span>${esc(r.sub || r.label)}${r.distKm != null ? ' · ' + (r.distKm < 1 ? Math.round(r.distKm * 1000) + ' m' : r.distKm.toFixed(r.distKm < 10 ? 1 : 0) + ' km') : ''}</span></button>`).join('');
    list.querySelectorAll('.place-item').forEach(btn => btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      const r = results[+btn.dataset.i];
      input.value = r.label;
      if (kind === 'pickup') pickupPos = { lat: r.lat, lng: r.lng }; else dropPos = { lat: r.lat, lng: r.lng };
      rememberPlace(r);
      setMarker(kind, { lat: r.lat, lng: r.lng }, kind === 'pickup' ? t('pickup') : t('drop'));
      if (pickupPos && dropPos) refreshMapSize(true); else if (map) map.setView([r.lat, r.lng], 13);
      hide(); updateFare();
    }));
  };
  input.addEventListener('focus', () => { // Google-style: recent places before typing
    if (input.value.trim().length < 3 && recentPlaces().length) showResults(recentPlaces(), true);
  });
  input.addEventListener('input', () => {
    if (kind === 'pickup') pickupPos = null; else dropPos = null; // typed text no longer matches old coords
    removeMarker(kind); // old marker + route line must not stay for a changed place
    estKm = null;
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 3) { if (recentPlaces().length) showResults(recentPlaces(), true); else hide(); return; }
    list.hidden = false;
    list.innerHTML = `<div class="place-note">${L('இடம் தேடுகிறோம்…', 'Searching places…')}</div>`;
    timer = setTimeout(async () => { // debounce: search only after typing pauses
      const mySeq = ++seq;
      if (ctl) ctl.abort(); ctl = new AbortController();
      try {
        const results = await searchPlaces(q, ctl.signal, anchorFor());
        if (mySeq !== seq || input.value.trim() !== q) return; // stale response
        if (!results.length) { list.innerHTML = `<div class="place-note">${L('இடம் கிடைக்கவில்லை — வேறு பெயரை முயலுங்கள்', 'No place found — try another name')}</div>`; return; }
        showResults(results, false);
      } catch (e) { if (e.name !== 'AbortError' && mySeq === seq) list.innerHTML = `<div class="place-note">${L('தேடல் வேலை செய்யவில்லை — இணையத்தைச் சரிபாருங்கள்', 'Search failed — check connection')}</div>`; }
    }, 350);
  });
  input.addEventListener('blur', () => setTimeout(hide, 200));
}
// ---- Pickup -> drop route line on the map ----
// The road geometry comes from the same free OSRM call that measures the
// fare distance (overview=full + geojson), so no extra service/key. A bold
// straight line is drawn the moment both places are known, then replaced by
// the real road shape; if OSRM fails the straight line stays visible.
const routeKeyFor = (a, b) => [a.lat, a.lng, b.lat, b.lng].map(n => (+n).toFixed(5)).join(',');
function clearRouteLayers() {
  if (map) routeLayers.forEach(l => { try { map.removeLayer(l); } catch {} });
  routeLayers = [];
}
function clearRouteLine() { clearRouteLayers(); routePts = []; routeKey = ''; routeSeq++; }
function drawRouteLine() {
  clearRouteLayers();
  if (!map || !Leaf() || view === 'admin') return;
  const a = markerPos.pickup, b = markerPos.drop;
  if (!a || !b) return;
  const pts = (routeKey === routeKeyFor(a, b) && routePts.length >= 2) ? routePts : [[a.lat, a.lng], [b.lat, b.lng]];
  const casing = Leaf().polyline(pts, { color: '#111111', weight: 8, opacity: 0.92, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(map);
  const core = Leaf().polyline(pts, { color: '#f5c518', weight: 4.5, opacity: 1, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(map);
  routeLayers = [casing, core];
  Object.values(markers).forEach(m => { try { m.bringToFront && m.bringToFront(); } catch {} }); // markers above the line
}
function fetchRoute(a, b) { // shared by fare km + map line; one OSRM call per pair
  const key = routeKeyFor(a, b);
  if (routeFetch.key === key && routeFetch.promise) return routeFetch.promise;
  const promise = (async () => {
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 7000);
      const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`, { signal: ctl.signal });
      clearTimeout(to);
      const j = await r.json(); const rt = j.routes && j.routes[0];
      if (rt) {
        const pts = (rt.geometry && rt.geometry.coordinates || []).map(c => [c[1], c[0]]).filter(c => isFinite(c[0]) && isFinite(c[1]));
        return { km: rt.distance / 1000, pts: pts.length >= 2 ? pts : [[a.lat, a.lng], [b.lat, b.lng]] };
      }
    } catch {}
    const R = 6371, rad = x => x * Math.PI / 180;
    const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
    return { km: 2 * R * Math.asin(Math.sqrt(h)) * 1.3, pts: [[a.lat, a.lng], [b.lat, b.lng]] };
  })();
  routeFetch = { key, promise };
  return promise;
}
async function routeKm(a, b) { return (await fetchRoute(a, b)).km; }
function ensurePickupDropRoute() {
  if (view === 'admin') { clearRouteLayers(); return; }
  const a = markerPos.pickup, b = markerPos.drop;
  if (!a || !b) { clearRouteLine(); return; }
  const key = routeKeyFor(a, b);
  if (key !== routeKey) { // new pair: straight line NOW, road shape when it lands
    routeKey = key; routePts = [[a.lat, a.lng], [b.lat, b.lng]];
    const seq = ++routeSeq;
    fetchRoute(a, b).then(rt => {
      if (seq !== routeSeq || routeKey !== key) return; // pair changed meanwhile
      routePts = rt.pts; drawRouteLine(); refreshMapSize(true); // fit whole road + both markers
    }).catch(() => {});
  }
  drawRouteLine();
}
const Leaf = () => window.L; // Leaflet global; bare L is our language fn L(ta,en) and shadows it!
function ensureLeaflet() { // Leaflet is LAZY (never in the render path):
  // app renders instantly even if every map CDN is slow/blocked. Try CDNs in
  // turn with a short timeout each; map box shows its own message meanwhile.
  if (Leaf()) return Promise.resolve(true);
  if (leafletLoading) return leafletLoading;
  const CDNS = [
    'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/',
    'https://unpkg.com/leaflet@1.9.4/dist/',
    'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/'
  ];
  leafletLoading = (async () => {
    for (const base of CDNS) {
      if (Leaf()) return true;
      const ok = await new Promise(res => {
        const css = document.createElement('link'); css.rel = 'stylesheet';
        css.href = base + 'leaflet.css'; document.head.appendChild(css);
        const js = document.createElement('script');
        js.src = base + 'leaflet.js';
        const to = setTimeout(() => res(!!Leaf()), 6000);
        js.onload = () => { clearTimeout(to); res(!!Leaf()); };
        js.onerror = () => { clearTimeout(to); res(false); };
        document.head.appendChild(js);
      });
      if (ok) return true;
    }
    leafletLoading = null; // allow a later retry (e.g. connection came back)
    return !!Leaf();
  })();
  return leafletLoading;
}
function fitMapMarkers() {
  if (!map || !Leaf()) return;
  const entries = Object.entries(markerPos).filter(([k, x]) => x && x.lat != null && (view === 'admin' ? k.startsWith('drv') : !k.startsWith('drv')));
  let pts = entries.map(([, x]) => [x.lat, x.lng]);
  if (view !== 'admin' && markerPos.pickup && markerPos.drop && routePts.length >= 2) pts = pts.concat(routePts);
  try {
    if (pts.length >= 2) map.fitBounds(Leaf().latLngBounds(pts), { paddingTopLeft: [38, 38], paddingBottomRight: [38, 72], maxZoom: 15 });
    else if (pts.length === 1) map.setView(pts[0], Math.max(map.getZoom() || 13, 14));
  } catch {}
}
function refreshMapSize(fit) { // Leaflet in a just-rendered/animated sheet measures 0/grey tiles without this
  if (!map) return;
  [0, 120, 400, 900].forEach(ms => setTimeout(() => { try { map && map.invalidateSize(); if (fit) fitMapMarkers(); } catch {} }, ms));
}
function markerIcon(k) { const e = k.startsWith('drv') ? '🚕' : ({ cab: '🚕', pickup: '🟢', drop: '🏁', me: '🧑‍✈️' }[k] || '📍');
  return Leaf().divIcon({ className: 'yt-marker', html: `<span>${e}</span>`, iconSize: [34, 34], iconAnchor: [17, 17] }); }
function googleEmbed(el, center) { // last-resort visible map if Leaflet/tiles blocked
  const c = center || markerPos.cab || markerPos.pickup || { lat: 10.9601, lng: 78.0766 };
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
  try {
    if (map) { try { map.remove(); } catch {} map = null; markers = {}; routeLayers = []; }
    if (mapResizeObs) { try { mapResizeObs.disconnect(); } catch {} mapResizeObs = null; }
    el.innerHTML = '';
    map = Leaf().map(el, { zoomControl: true }).setView([center?.lat || markerPos.cab?.lat || markerPos.pickup?.lat || 10.9601, center?.lng || markerPos.cab?.lng || markerPos.pickup?.lng || 78.0766], 13); // Karur
    let tileErrors = 0, fellBack = false;
    const tiles = Leaf().tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap', maxZoom: 19 });
    let tileLoaded = false; tiles.on('tileload', () => { tileLoaded = true; });
    tiles.on('tileerror', () => { // OSM tiles blocked -> CARTO -> Google embed
      if (++tileErrors >= 4 && !fellBack && map) { fellBack = true; try { map.removeLayer(tiles); } catch {}
        const ct = Leaf().tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { attribution: '© OpenStreetMap © CARTO', maxZoom: 19 });
        let ce = 0; ct.on('tileload', () => { tileLoaded = true; });
        ct.on('tileerror', () => { if (++ce >= 4 && !tileLoaded && $('#map') === el) { map = null; googleEmbed(el, center); } });
        ct.addTo(map); refreshMapSize(true); }
    });
    setTimeout(() => { if (!tileLoaded && $('#map') === el && map) { try { map.remove(); } catch {} map = null; googleEmbed(el, center); } }, 7000);
    tiles.addTo(map);
    // restore known markers (pickup/drop/cab/me) lost on re-render/language/login
    Object.entries(markerPos).forEach(([k, pos]) => { if (pos && (view === 'admin' ? k.startsWith('drv') : !k.startsWith('drv'))) markers[k] = Leaf().marker([pos.lat, pos.lng], { icon: markerIcon(k) }).addTo(map).bindPopup(pos.label || k); });
    ensurePickupDropRoute(); // route line survives re-render / late Leaflet load
    if (window.ResizeObserver) { mapResizeObs = new ResizeObserver(() => { try { map && map.invalidateSize(); } catch {} }); mapResizeObs.observe(el); }
    refreshMapSize(true);
  } catch { map = null; markers = {}; googleEmbed(el, center); } // visible fallback, never blank
}
window.addEventListener('resize', () => refreshMapSize(false));
window.addEventListener('orientationchange', () => refreshMapSize(true));
function setMarker(key, pos, label) {
  if (!pos || pos.lat == null || pos.lng == null) return;
  markerPos[key] = { lat: +pos.lat, lng: +pos.lng, label: label || key };
  if (!map || !Leaf()) { if ($('#map')) initMap(markerPos[key]); return; }
  if (markers[key]) { markers[key].setLatLng([pos.lat, pos.lng]); if (markers[key].setPopupContent) markers[key].setPopupContent(label || key); }
  else markers[key] = Leaf().marker([pos.lat, pos.lng], { icon: markerIcon(key) }).addTo(map).bindPopup(label || key);
  if (key === 'pickup' || key === 'drop') ensurePickupDropRoute();
  refreshMapSize(false);
}
function removeMarker(key) { delete markerPos[key]; if (markers[key] && map) { try { map.removeLayer(markers[key]); } catch {} } delete markers[key]; if (key === 'pickup' || key === 'drop') ensurePickupDropRoute(); }
function fareInfo() {
  const km = estKm ? estKm.toFixed(1) : '?';
  showModal(`<h3>${t('fare')}</h3><p><b>${tripType === 'drop' ? t('dropTaxi') : t('roundTrip')}</b></p><p>${km} km</p>
  ${tripType === 'drop' ? `<p>${L('ஒரு வழிப் பயணம் — மேலே காட்டும் கட்டணமே தோராயக் கட்டணம்', 'One-way trip — the fare shown above is the approximate charge')}</p>` : `<p>${L('முதல் 5 km', 'First 5 km')} ₹${settings.first5Fare}</p>`}
  <p>${L('காத்திருப்பு', 'Waiting')}: ₹${settings.waitingPerHour}/${L('மணி நேரம்', 'hour')}${tripType === 'drop' ? L(' (இலவச நேரம் இல்லை, முதல் மணி நேரத்திலிருந்தே கட்டணம்)', ' (no free hour, charged from the first hour)') : estKm > 50 ? L(' (முதல் 1 மணி நேரம் இலவசம் — 50 km-க்கு மேல்)', ' (first 1 hour free — over 50 km)') : L(' (50 km-க்குள் இலவச நேரம் இல்லை)', ' (no free hour within 50 km)')}</p>
  <p>${L('ஏறும் இடத்திற்கு வாகனம் வரும் தூரம்', 'Empty distance for the cab to reach pickup')}: ${L('முதல்', 'first')} ${settings.emptyFreeKm ?? 2} km ${L('இலவசம், அதற்கு மேல்', 'free, beyond that')} ₹${settings.emptyRate ?? 10}/km ${L('கூடுதல் (ஓட்டுநர் ஏற்றதும் சரியான கட்டணம் தெரியும்)', 'extra (exact charge shown once a driver accepts)')}</p>
  ${lastEstimate && lastEstimate.discount > 0 ? `<p class="offer-line">🎉 ${L('இன்றைய சலுகை', "Today's offer")} ${lastEstimate.offerPct}%: <s>₹${lastEstimate.grossFare}</s> − ₹${lastEstimate.discount} = <b>₹${lastEstimate.netFare}</b><br><span class="muted">${L('5 km-க்கு மேல் பயணங்களுக்குத் தானாகக் கிடைக்கும்; காத்திருப்புக் கட்டணத்திற்கும் இறுதி ரசீதில் தள்ளுபடி உண்டு.', 'Applied automatically on trips above 5 km; waiting charge is also discounted in the final bill.')}</span></p>` : settings.offerPct ? `<p class="offer-line">🎉 ${L('இன்றைய சலுகை', "Today's offer")} ${settings.offerPct}% ${L('தள்ளுபடி — 5 km-க்கு மேல் பயணங்களுக்குத் தானாகக் கிடைக்கும்.', 'discount — applied automatically on trips above 5 km.')}</p>` : ''}
  <p><b>${L('சுங்கம் / வாகன நிறுத்தக் கட்டணம் கூடுதல் — வாடிக்கையாளரே செலுத்த வேண்டும்', 'Toll / parking extra — payable by the customer')}</b></p><p class="muted">${L('இறுதிக் கட்டணம் தூரமானிப்படி.', 'Final fare is by odometer.')}</p>`);
}
const odoAiLine = (b, kind) => { const v = b[kind + 'OdoAi']; if (!v) return '';
  const badge = v.verdict === 'match' ? L('✅ AI சரிபார்த்தது', '✅ AI verified') : v.verdict === 'unavailable' ? L('⚠️ AI கிடைக்கவில்லை — நேரடியாகச் சரிபாருங்கள்', '⚠️ AI unavailable — manual check') : L('❌ AI தடுத்தது', '❌ AI blocked');
  return `<p>${badge} ${kind === 'start' ? L('தொடக்கத் தூரமானி', 'start odometer') : L('முடிவுத் தூரமானி', 'end odometer')}<br><span class="muted">${L('போட்ட எண்', 'typed')} ${esc(v.typed ?? '-')} km${v.aiReading != null ? ' · AI ' + esc(v.aiReading) + ' km' : ''}${b[kind + 'OdoAiAttempts'] > 1 ? ' · ' + b[kind + 'OdoAiAttempts'] + ' ' + L('முயற்சிகள்', 'attempts') : ''}${v.reason ? ' · ' + esc(v.reason) : ''}</span></p>`; };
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
function showModal(html) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="card">${html}<button class="big" onclick="this.closest('.modal').remove()">${L('சரி', 'OK')}</button></div>`;
  document.body.appendChild(m);
  return m;
}


// Customer online payment at trip end — button only when server says
// available (Razorpay + Route approved + driver bank linked). Else cash.
async function payTripOnline(b, msgEl) {
  try {
    const o = await api('/api/customer/razorpay-order', { body: { bookingId: b.id, code: b.code } }, 'customer');
    if (!window.Razorpay) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://checkout.razorpay.com/v1/checkout.js'; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
    const rz = new window.Razorpay({
      key: o.keyId, amount: o.amount, currency: o.currency, name: 'YT Cabs', description: o.description, order_id: o.orderId,
      prefill: { name: b.name || '', contact: b.phone || '' }, theme: { color: '#111111' },
      handler: async resp => {
        try {
          const v = await api('/api/customer/razorpay-verify', { body: resp }, 'customer');
          b.onlinePayment = { status: 'paid', method: 'online', amount: b.bill?.total, onlinePayAvailable: false };
          if (msgEl) msgEl.textContent = L('✅ கட்டணம் செலுத்தியாச்சு. நன்றி!', '✅ Paid online. Thank you!');
          if (trackBo
(ms => setTimeout(() => { try { map && map.invalidateSize(); if (fit) fitMapMarkers(); } catch {} }, ms));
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
let mapGen = 0; // tile-fallback race: stale instance callbacks are dropped
let mapEl = null, mapPendingEl = null, mapPendingCenter = null;
let mapEmbedEl = null, mapEmbedView = '', mapEmbedOffline = false, mapEmbedRouteKey = '', mapTileFailedAt = 0;
const mapEmbedRouteKeyNow = () => {
  const pk = markerView.pickup === view ? markerPos.pickup : null;
  const dp = markerView.drop === view ? markerPos.drop : null;
  return pk && dp ? [pk.lat, pk.lng, dp.lat, dp.lng].join(',') : '';
};
function googleEmbed(el, center, forceOffline) { // last-resort visible map if Leaflet/tiles fail: never blank
  const pk = markerView.pickup === view ? markerPos.pickup : null;
  const dp = markerView.drop === view ? markerPos.drop : null;
  const live = (markerView.cab === view ? markerPos.cab : null) || (markerView.me === view ? markerPos.me : null);
  const raw = live || center || pk || { lat: 10.9601, lng: 78.0766 };
  const c = { lat: Number(raw.lat) || 10.9601, lng: Number(raw.lng) || 78.0766 }; // numeric only
  mapEmbedEl = el; mapEmbedView = view; mapEmbedRouteKey = mapEmbedRouteKeyNow();
  mapEmbedOffline = !!forceOffline || !navigator.onLine;
  if (mapEmbedOffline) { // offline: a Google iframe would be blank — say so, keep places visible
    const places = [pk && pk.label, dp && dp.label].filter(Boolean).map(x => esc(x)).join(' → ');
    el.innerHTML = `<div class="map-loading map-offline"><div>📴 ${L('இணையம் இல்லை — வரைபடம் வராது. இணையம் வந்ததும் வரைபடம் தெரியும்.', 'No internet — the map cannot load. It will appear when internet is back.')}${places ? `<br><b>${places}</b>` : ''}<br><button type="button" class="ghost" id="mapRetryBtn">${L('மீண்டும் முயல்', 'Retry map')}</button></div></div>`;
    const rb = el.querySelector('#mapRetryBtn');
    if (rb) rb.onclick = () => { mapEmbedEl = null; mapTileFailedAt = 0; initMap(center); };
    return;
  }
  const src = (pk && dp && Number.isFinite(Number(pk.lat)) && Number.isFinite(Number(dp.lat)))
    ? `https://maps.google.com/maps?saddr=${num(pk.lat)},${num(pk.lng)}&daddr=${num(dp.lat)},${num(dp.lng)}&output=embed`
    : `https://maps.google.com/maps?q=${num(c.lat)},${num(c.lng)}&z=13&output=embed`;
  el.innerHTML = `<iframe class="gmap" title="${L('வரைபடம்', 'Map')}" loading="lazy" sandbox="allow-scripts allow-same-origin allow-popups" referrerpolicy="no-referrer" src="${src}"></iframe>`;
  const frame = el.querySelector('iframe.gmap');
  if (frame) frame.onerror = () => { if (mapEmbedEl === el && $('#map') === el) googleEmbed(el, center, true); };
}
function initMap(center) {
  const el = $('#map'); if (!el) return;
  // Polling/redraw on the SAME box must not increment the generation,
  // reset the 8s fallback, or tear down a working map/embed.
  if (map && mapEl === el && Leaf()) { refreshMapSize(false); return; }
  if (mapEmbedEl === el && mapEmbedView === view && !(mapEmbedOffline && navigator.onLine)) return;
  if (mapPendingEl === el && !Leaf()) { if (center) mapPendingCenter = center; return; }
  // Tiles/Leaflet just failed: a redrawn box re-applies the embed at
  // once instead of restarting the failing attempt on every poll.
  if (mapTileFailedAt && Date.now() - mapTileFailedAt < 60000 && mapEmbedView === view
      && !(mapEmbedOffline && navigator.onLine)) { googleEmbed(el, center || mapPendingCenter); return; }
  const gen = ++mapGen;
  mapEl = el;
  if (!Leaf() || !leafletCssApplied()) { // loading, then embed fallback — never blank
    mapPendingEl = el; mapPendingCenter = center || mapPendingCenter;
    el.innerHTML = `<div class="map-loading">🗺 ${L('வரைபடம் வருகிறது…', 'Map loading…')}</div>`;
    const fallbackTimer = setTimeout(() => { // Leaflet slow/blocked: visible fallback map
      if (gen === mapGen && !(Leaf() && leafletCssApplied()) && $('#map') === el) {
        mapPendingEl = null; mapTileFailedAt = Date.now(); googleEmbed(el, mapPendingCenter);
      }
    }, 8000);
    ensureLeaflet().then(ok => { clearTimeout(fallbackTimer);
      if (gen !== mapGen || $('#map') !== el) return; // newer init owns the box
      mapPendingEl = null;
      if (ok) { mapTileFailedAt = 0; mapEmbedEl = null; initMap(mapPendingCenter); } // Leaflet ready: upgrade embed once
      else if (mapEmbedEl !== el) { mapTileFailedAt = Date.now(); googleEmbed(el, mapPendingCenter); } });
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
    clearStaleMapOwnership(); const centrePos = center || (markerView.cab === view ? markerPos.cab : null) || (markerView.pickup === view ? markerPos.pickup : null) || { lat: 10.9601, lng: 78.0766 }; map = Leaf().map(el, { zoomControl: true, scrollWheelZoom: true, touchZoom: true, doubleClickZoom: true, boxZoom: true, keyboard: true, minZoom: 3, maxZoom: 19 }) // final66 zoom control + pinch/wheel explicitly on.setView([Number(centrePos.lat) || 10.9601, Number(centrePos.lng) || 78.0766], 13); // Karur; final59 centre only on this view's markers
    // final57 layer order: satellite(200) < labels(350) < route(400) < nav(450) < markers(600) < tooltips(650) < popups(700)
    map.createPane('labelsPane'); map.getPane('labelsPane').style.zIndex = 350; map.getPane('labelsPane').style.pointerEvents = 'none';
    map.createPane('navPane'); map.getPane('navPane').style.zIndex = 450; map.getPane('navPane').style.pointerEvents = 'none';
    let tileErrors = 0, fellBack = false;
    const tiles = Leaf().tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri, Maxar, Earthstar Geographics', maxZoom: 19, zIndex: 200 });
    const labels = [Leaf().tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri', maxZoom: 19, pane: 'labelsPane' }),
      Leaf().tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri', maxZoom: 19, pane: 'labelsPane' })];
    const thisMap = map; // callbacks act only on THIS instance
    // Per-layer loaded flags: one layer loading must never mask another
    // layer failing (shared flag hid street-layer failure before).
    let satLoaded = false, streetLoaded = false, streetErrors = 0, baseIsStreet = false, slowChecks = 0;
    const embedFallback = () => {
      if (gen !== mapGen || map !== thisMap || $('#map') !== el) return;
      try { thisMap.remove(); } catch {}
      map = null; markers = {}; mapTileFailedAt = Date.now();
      googleEmbed(el, center); // markerPos/route kept: embed shows pickup->drop
    };
    const switchToStreet = () => { // in place: markers/route/nav survive
      if (fellBack || gen !== mapGen || map !== thisMap) return;
      fellBack = true; baseIsStreet = true;
      try { thisMap.removeLayer(tiles); labels.forEach(l => thisMap.removeLayer(l)); } catch {}
      const ct = Leaf().tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri, HERE, Garmin, OpenStreetMap contributors', maxZoom: 19 });
      ct.on('tileload', () => { streetLoaded = true; });
      ct.on('tileerror', () => { if (++streetErrors >= 4 && !streetLoaded) embedFallback(); });
      ct.addTo(thisMap); refreshMapSize(true);
    };
    tiles.on('tileload', () => { satLoaded = true; });
    tiles.on('tileerror', () => { // satellite blocked -> road map in place -> embed
      if (gen !== mapGen || map !== thisMap) return;
      if (++tileErrors >= 4 && !satLoaded) switchToStreet();
    });
    labels.forEach(layer => { // labels failing removes only that layer
      let labelErrors = 0, labelLoaded = false;
      layer.on('tileload', () => { labelLoaded = true; });
      layer.on('tileerror', () => {
        if (++labelErrors >= 4 && !labelLoaded && gen === mapGen && map === thisMap) {
          try { thisMap.removeLayer(layer); } catch {}
        }
      });
    });
    // Slow tiles: never tear down markers/route on a timer alone. Swap
    // the base layer in place first; only a street layer that also
    // stays blank through an extension falls back to the embed.
    const slowCheck = () => setTimeout(() => {
      if (gen !== mapGen || map !== thisMap || $('#map') !== el) return;
      if (!baseIsStreet && !satLoaded) { switchToStreet(); slowCheck(); }
      else if (baseIsStreet && !streetLoaded) {
        if (streetErrors === 0 && slowChecks++ < 1) slowCheck(); // slow, not failed: keep markers/route
        else embedFallback();
      }
    }, 8000);
    slowCheck();
    tiles.addTo(map); labels.forEach(l => l.addTo(map));
    // final23: restore ONLY pickup/drop. Cab/driver/me markers are never
    // restored from cache - they reappear only from a fresh server poll,
    // so an offline cab can never resurrect after refresh/re-render.
    // final57: restore ONLY markers owned by the current view — drv*
    // (Admin) must not resurrect in Book/Driver, cab (Book/Admin-trip)
    // not in Driver, me (Driver) not in Book/Admin, and a pickup/drop
    // from another view's trip must not appear here.
    // final59 restore only FRESH markers: cab/me/drv <=30s, pickup/drop <=30min
    const freshMarker = k => { const age = Date.now() - (markerAt[k] || 0);
      return (k === 'pickup' || k === 'drop') ? age <= 30 * 60000 : age <= 30000; };
    const restoreKeys = new Set([...prevMarkerKeys, 'pickup', 'drop'].filter(k => markerView[k] === view && freshMarker(k)));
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
  } catch { map = null; markers = {}; mapTileFailedAt = Date.now(); googleEmbed(el, center); } // visible fallback, never blank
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
  if (markerView[key] && markerView[key] !== view) { // final59 ownership change: stale layer/route out first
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
  markerPos[key] = { lat: num(pos.lat), lng: num(pos.lng), label: label || key }; markerAt[key] = Date.now();
  const carKey = (opts.car || markerCarState[key]?.car || 'Sedan') + ':' + Math.round(heading / 10) * 10;
  if (!map || !Leaf()) { markerCarState[key] = { car: opts.car || 'Sedan', heading };
    const mapBox = $('#map');
    if (mapBox && mapEmbedEl === mapBox && mapEmbedView === view) {
      // Polling (cab/me/drv) never tears down the embed; only a real
      // pickup/drop route change re-points it.
      if ((key === 'pickup' || key === 'drop') && mapEmbedRouteKeyNow() !== mapEmbedRouteKey) googleEmbed(mapBox, markerPos[key]);
    } else if (mapBox) initMap(markerPos[key]);
    return; }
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
function removeMarker(key) { delete markerPos[key]; delete markerView[key]; delete markerAt[key]; delete markerCarState[key]; if (markers[key] && map) { try { if (markers[key].isPopupOpen && markers[key].isPopupOpen()) map.closePopup(); map.removeLayer(markers[key]); } catch {} } delete markers[key]; if (key === 'pickup' || key === 'drop') ensurePickupDropRoute(); }
// Round Trip fare is on up+down total km (pickup->drop->pickup);
// estKm is the one-way route km, Drop Taxi stays one-way.
const tripKm = () => (tripType === 'round' && estKm ? estKm * 2 : estKm);
function fareInfo() {
  const km = estKm ? tripKm().toFixed(1) : '?';
  showModal(`<h3>${t('fare')}</h3><p><b>${tripTyp
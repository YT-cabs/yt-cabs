கம் திரும்புங்கள்', 'Turn right') + road;
  if (t === 'depart') return L('புறப்படுங்கள்', 'Head out') + road;
  if (t === 'merge') return L('சாலையில் இணையுங்கள்', 'Merge') + road;
  if (t === 'fork') return L('பிரிவில் செல்லுங்கள்', 'Keep at the fork') + road;
  if (t === 'end of road') return L('சாலை முடிவில் திரும்புங்கள்', 'Turn at end of road') + road;
  return L('நேராகச் செல்லுங்கள்', 'Continue straight') + road;
}
function navFmtDist(m) { return m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.max(10, Math.round(m / 10) * 10) + ' m'; }
function snapToPts(pos, pts) { // nearest point on polyline + cumulative metres
  if (!pts || pts.length < 2) return null;
  let best = null, cum = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = { lat: pts[i][0], lng: pts[i][1] }, b = { lat: pts[i + 1][0], lng: pts[i + 1][1] };
    const segLen = havKm(a, b) * 1000;
    const dx = b.lng - a.lng, dy = b.lat - a.lat;
    const t = (dx || dy) ? Math.max(0, Math.min(1, ((pos.lng - a.lng) * dx + (pos.lat - a.lat) * dy) / (dx * dx + dy * dy))) : 0;
    const sp = { lat: a.lat + dy * t, lng: a.lng + dx * t };
    const d = havKm(pos, sp) * 1000;
    if (!best || d < best.off) best = { lat: sp.lat, lng: sp.lng, off: d, cum: cum + segLen * t, heading: bearingDeg(a, b) };
    cum += segLen;
  }
  if (best) best.total = cum;
  return best;
}
function clearNav() {
  navState = null;
  if (map) navLayers.forEach(l => { try { map.removeLayer(l); } catch {} });
  navLayers = [];
  const b = document.getElementById('navBanner'); if (b) b.remove();
}
function drawNavLine() {
  if (map) navLayers.forEach(l => { try { map.removeLayer(l); } catch {} });
  navLayers = [];
  if (!map || !Leaf() || !navState || navState.pts.length < 2) return;
  const casing = Leaf().polyline(navState.pts, { color: '#111111', weight: 9, opacity: 0.92, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(map);
  const core = Leaf().polyline(navState.pts, { color: '#1a73e8', weight: 5, opacity: 1, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(map);
  navLayers = [casing, core];
  Object.values(markers).forEach(m => { try { m.bringToFront && m.bringToFront(); } catch {} });
}
function navBannerHtml(arrow, distTxt, instr, remainTxt, dest) {
  return `<div style="display:flex;gap:12px;align-items:center">
    <div style="font-size:42px;line-height:1">${arrow}</div>
    <div style="flex:1;min-width:0"><div style="font-size:20px;font-weight:800">${distTxt}</div>
    <div style="font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(instr)}</div>
    <div style="font-size:13px;opacity:.85">${remainTxt} · ${esc(dest)}</div></div>
    <button type="button" id="navFollowBtn" style="background:#f5c518;color:#111;border:0;border-radius:10px;padding:10px;font-weight:800">${navFollow ? '🧭 ' + L('பின்தொடர்','Follow') : '🧭 ' + L('தொடர்','Resume')}</button>
    <a href="geo:${navState.dest.lat},${navState.dest.lng}?q=${navState.dest.lat},${navState.dest.lng}" style="text-decoration:none"><button type="button" style="background:#fff;color:#111;border:0;border-radius:10px;padding:10px;font-weight:800">🗺 Maps</button></a></div>`;
}
function showNavBanner(html) {
  let b = document.getElementById('navBanner');
  if (!b) { b = document.createElement('div'); b.id = 'navBanner';
    b.setAttribute('style', 'position:fixed;left:10px;right:10px;top:calc(64px + env(safe-area-inset-top));z-index:960;background:#111;color:#fff;border:2px solid #f5c518;border-radius:16px;padding:12px 14px;box-shadow:0 8px 30px rgba(0,0,0,.45)');
    document.body.appendChild(b); }
  b.innerHTML = html;
  const fb = document.getElementById('navFollowBtn');
  if (fb) fb.onclick = () => { navFollow = !navFollow; if (navState) updateNavBanner(myPos || navState.origin); };
}
function updateNavBanner(pos) {
  if (!navState || !pos) return;
  const snap = snapToPts(pos, navState.pts);
  if (!snap) return;
  navState.snap = snap;
  const remainM = Math.max(0, navState.totalDist - snap.cum);
  const remainMin = navState.totalDist > 0 ? Math.max(1, Math.round(navState.totalDur / 60 * remainM / navState.totalDist)) : 1;
  let next = null;
  for (const st of navState.steps) { if (st.cum > snap.cum + 5) { next = st; break; } }
  const distToTurn = next ? Math.max(0, next.cum - snap.cum) : remainM;
  showNavBanner(navBannerHtml(navArrow(next), navFmtDist(distToTurn),
    navInstruction(next, navState.destLabel),
    navFmtDist(remainM) + ' · ' + L('வரும் நேரம் சுமார் ', 'ETA ~') + remainMin + ' ' + L('நிமிடம்', 'min'),
    navState.destLabel));
  // snapped cab marker + heading, map follows
  try { setMarker('me', { lat: snap.lat, lng: snap.lng, heading: snap.heading }, '🧑‍✈️ ' + L('நீங்கள்', 'You'), { car: driverState?.me?.carType || 'Sedan', heading: snap.heading }); } catch {}
  if (navFollow && map && Leaf()) { try { map.setView([snap.lat, snap.lng], Math.max(map.getZoom() || 16, 16), { animate: true }); } catch {} }
  // off-route: re-route
  if (snap.off > 60 && Date.now() - navLastFetch > 8000) fetchNavRoute(pos, true);
}
async function fetchNavRoute(origin, force) {
  if (!navState || !origin) return;
  const key = navState.key;
  navLastFetch = Date.now();
  const rt = await fetchRoute(origin, navState.dest, true);
  if (!navState || navState.key !== key) return;
  navState.pts = rt.pts; navState.steps = rt.steps || [];
  navState.totalDist = (rt.km || 0) * 1000; navState.totalDur = rt.dur || 0;
  // step cumulative distance along route
  let cum = 0;
  navState.steps.forEach(st => { const sp = snapToPts({ lat: st.loc[0], lng: st.loc[1] }, navState.pts); st.cum = sp ? sp.cum : cum; cum = st.cum; });
  drawNavLine(); updateNavBanner(origin);
}
function updateNav(active, me) {
  if (!active || view !== 'driver') { if (navState) clearNav(); return; }
  const toDrop = active.status === 'started';
  const dest = toDrop ? (active.dropLat != null ? { lat: +active.dropLat, lng: +active.dropLng } : null)
                      : (active.pickupLat != null ? { lat: +active.pickupLat, lng: +active.pickupLng } : null);
  if (!dest) { if (navState) clearNav(); return; }
  const destLabel = toDrop ? (L('இறங்கும் இடம்: ', 'Drop: ') + active.drop) : (L('ஏறும் இடம்: ', 'Pickup: ') + active.pickup);
  const key = active.id + ':' + (toDrop ? 'drop' : 'pickup');
  const origin = myPos || (me && me.lat != null ? { lat: me.lat, lng: me.lng } : null);
  setMarker(toDrop ? 'drop' : 'pickup', dest, destLabel);
  if (!navState || navState.key !== key) {
    navState = { key, dest, destLabel, pts: [], steps: [], totalDist: 0, totalDur: 0, origin };
    navFollow = true;
    showNavBanner(navBannerHtml('🧭', '…', L('வழி கணக்கிடுகிறது…', 'Finding route…'), '', destLabel));
    if (origin) fetchNavRoute(origin, true);
    if (navScrolledFor !== key) { navScrolledFor = key; const m = $('#map'); if (m) setTimeout(() => { m.scrollIntoView({ behavior: 'smooth', block: 'center' }); refreshMapSize(false); }, 300); }
  } else {
    navState.destLabel = destLabel;
    if (origin) updateNavBanner(origin);
  }
}
function navOnGps(pos) { if (navState && view === 'driver') updateNavBanner(pos); }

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
    // Full satellite view (Esri World Imagery) + place/road labels overlay.
    // Route polyline (black casing + yellow core) and markers draw above.
    const tiles = Leaf().tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri, Maxar, Earthstar Geographics', maxZoom: 19 });
    // Labels: Esri reference layers (keyless). CARTO keyless basemap
    // tiles now return an "API KEY REQUIRED" watermark image (final11).
    const labels = [Leaf().tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri', maxZoom: 19, pane: 'shadowPane' }),
      Leaf().tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri', maxZoom: 19, pane: 'shadowPane' })];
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
    Object.entries(markerPos).forEach(([k, pos]) => { if (pos && (k === 'pickup' || k === 'drop')) markers[k] = Leaf().marker([pos.lat, pos.lng], { icon: markerIcon(k) }).addTo(map).bindPopup(pos.label || k); });
    ensurePickupDropRoute(); // route line survives re-render / late Leaflet load
    if (window.ResizeObserver) { mapResizeObs = new ResizeObserver(() => { try { map && map.invalidateSize(); } catch {} }); mapResizeObs.observe(el); }
    refreshMapSize(true);
  } catch { map = null; markers = {}; googleEmbed(el, center); } // visible fallback, never blank
}
window.addEventListener('resize', () => refreshMapSize(false));
window.addEventListener('orientationchange', () => refreshMapSize(true));
function setMarker(key, pos, label, opts) {
  if (!pos || pos.lat == null || pos.lng == null) return;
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
    if (markers[key].setPopupContent) markers[key].setPopupContent(label || key); }
  else { markers[key] = Leaf().marker([pos.lat, pos.lng], { icon: markerIcon(key, { car: opts.car, heading }) }).addTo(map).bindPopup(label || key);
    const short = { pickup: '🟢 ' + L('ஏறும் இடம்', 'Pickup'), drop: '🔴 ' + L('இறங்கும் இடம்', 'Drop') }[key];
    if (short && markers[key].bindTooltip) markers[key].bindTooltip(short, { permanent: true, direction: 'top', offset: [0, -16], className: 'yt-tip' }); }
  markerCarState[key] = { car: opts.car || markerCarState[key]?.car || 'Sedan', heading, iconKey: carKey };
  if (key === 'pickup' || key === 'drop') ensurePickupDropRoute();
  refreshMapSize(false);
}
function removeMarker(key) { delete markerPos[key]; delete markerCarState[key]; if (markers[key] && map) { try { if (markers[key].isPopupOpen && markers[key].isPopupOpen()) map.closePopup(); map.removeLayer(markers[key]); } catch {} } delete markers[key]; if (key === 'pickup' || key === 'drop') ensurePickupDropRoute(); }
function fareInfo() {
  const km = estKm ? estKm.toFixed(1) : '?';
 
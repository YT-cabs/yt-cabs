 map box shows its own message meanwhile.
  if (Leaf() && leafletCssApplied()) return Promise.resolve(true);
  if (leafletLoading) return leafletLoading;
  // final66: same-origin vendored Leaflet FIRST (public/vendor/leaflet/,
  // precached by SW) — map must not depend on a CDN being reachable.
  // CDNs remain only as fallback if the vendored copy fails.
  const CDNS = [
    '/vendor/leaflet/',
    'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/',
    'https://unpkg.com/leaflet@1.9.4/dist/',
    'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/'
  ];
  const cssApplied = leafletCssApplied;
  leafletLoading = (async () => {
    for (const base of CDNS) {
      if (Leaf() && cssApplied()) return true;
      const ok = await new Promise(res => {
        const sameOrigin = base.startsWith('/');
        let jsDone = !!Leaf(), cssDone = false, settled = false;
        const settle = () => { if (settled || !jsDone || !cssDone) return; settled = true; clearTimeout(to); res(!!Leaf() && cssApplied()); };
        const css = document.createElement('link'); css.rel = 'stylesheet';
        css.onload = () => { cssDone = true; settle(); };
        css.onerror = () => { cssDone = true; settle(); }; // CSS failed: cssApplied() decides, next base tried
        css.href = base + 'leaflet.css'; if (!sameOrigin) css.crossOrigin = 'anonymous'; css.referrerPolicy = 'no-referrer'; document.head.appendChild(css);
        const js = document.createElement('script');
        js.src = base + 'leaflet.js'; if (!sameOrigin) js.crossOrigin = 'anonymous'; js.referrerPolicy = 'no-referrer';
        // final59: no SRI hash asserted — Leaflet is loaded from 3 CDN
        // fallbacks and no verified hash is known for all three; CSP
        // restricts script/style origins instead. Do not invent hashes.
        const to = setTimeout(() => { if (!settled) { settled = true; res(!!Leaf() && cssApplied()); } }, 6000);
        js.onload = () => { jsDone = true; settle(); };
        js.onerror = () => { jsDone = true; settle(); };
        document.head.appendChild(js);
      });
      if (ok) return true;
    }
    leafletLoading = null; // allow a later retry (e.g. connection came back)
    return !!Leaf() && cssApplied();
  })();
  return leafletLoading;
}
// final59: Leaflet popups/tooltips render strings as HTML, so labels are
// ALWAYS passed as a textContent element — place/driver/vehicle text can
// never inject markup, centrally for setMarker + restore.
const popupTextEl = label => { const el = document.createElement('div'); el.style.whiteSpace = 'pre-line'; el.textContent = String(label ?? ''); return el; };
function clearStaleMapOwnership() { // final59: route/nav/chips of another view never stay
  if (markerView.pickup !== view || markerView.drop !== view) { clearRouteLayers(); routePts = []; routeKey = ''; routeSeq++; }
  if (view !== 'driver') { const nb = document.getElementById('navBanner'); if (nb) nb.remove(); }
  if (view !== 'book') { const cc = document.getElementById('custNavChip'); if (cc) cc.remove(); }
}
// final68 map respect: once the user pinch-zooms / pans / uses the zoom
// control, NO poll (tracking/Admin/driver nav/draw) may fitBounds or
// setView over it. Following resumes only on an explicit recenter
// (recenter button, nav follow button, place select, Admin driver
// click, Show-all, map buttons). Programmatic moves are timestamped so
// their own zoom/move events are not mistaken for user interaction.
let mapUserInteracted = false, mapProgrammaticUntil = 0;
function mapMove(fn, force) {
  if (!map || !Leaf()) return false;
  if (mapUserInteracted && !force) return false;
  mapProgrammaticUntil = Date.now() + 1000;
  try { fn(); } catch { return false; }
  return true;
}
function hideMapRecenterBtn() { const b = document.getElementById('mapRecenterBtn'); if (b) b.hidden = true; }
function ensureMapRecenterBtn() {
  const el = $('#map'); if (!el || !map) return;
  let b = el.querySelector('#mapRecenterBtn');
  if (!b) {
    b = document.createElement('button'); b.type = 'button'; b.id = 'mapRecenterBtn'; b.className = 'map-recenter-btn';
    b.textContent = '🧭 ' + L('மீண்டும் மையம்', 'Recenter');
    b.setAttribute('aria-label', L('வரைபடத்தை மீண்டும் மையப்படுத்து', 'Recenter map'));
    b.onclick = e => { e.stopPropagation(); mapUserInteracted = false; hideMapRecenterBtn();
      if (view === 'driver' && navState) { navFollow = true; updateNavBanner(myPos || navState.origin); }
      else fitMapMarkers(true); };
    el.appendChild(b);
  }
  b.hidden = !mapUserInteracted;
}
function fitMapMarkers(force) {
  if (!map || !Leaf()) return;
  if (mapUserInteracted && !force) return; // final68 poll fit never undoes user zoom/pan
  const entries = Object.entries(markerPos).filter(([k, x]) => x && x.lat != null && markerView[k] === view); // only current view
  let pts = entries.map(([, x]) => [x.lat, x.lng]);
  if (markerView.pickup === view && markerView.drop === view && markerPos.pickup && markerPos.drop && routePts.length >= 2) pts = pts.concat(routePts); // final59 route owned by this view only
  mapMove(() => {
    if (pts.length >= 2) map.fitBounds(Leaf().latLngBounds(pts), { paddingTopLeft: [56, 56], paddingBottomRight: [38, 72], maxZoom: 15 });
    else if (pts.length === 1) map.setView(pts[0], Math.max(map.getZoom() || 13, 14));
  }, force);
}
function refreshMapSize(fit, force) { // Leaflet in a just-rendered/animated sheet measures 0/grey tiles without this
  if (!map) return;
  const thisMap = map;
  [0, 120, 400, 900].forEach(ms => setTimeout(() => { try { if (map !== thisMap) return; map.invalidateSize(); if (fit) fitMapMarkers(force); } catch {} }, ms));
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
let mapEmbedSrc = '', mapEmbedAt = 0, mapEmbedCenter = null, mapLeafletRetryTimer = null; // final68 embed recovery
function scheduleLeafletRetry() { // final68: embed is not terminal — keep trying Leaflet periodically
  if (mapLeafletRetryTimer) return;
  mapLeafletRetryTimer = setTimeout(() => {
    mapLeafletRetryTimer = null;
    const el = $('#map');
    if (!el || map) return; // Leaflet map already owns the box
    if (mapEmbedEl !== el && mapPendingEl !== el) return;
    if (!navigator.onLine) { scheduleLeafletRetry(); return; }
    ensureLeaflet().then(ok => {
      if ($('#map') !== el || map) return;
      if (ok) { mapTileFailedAt = 0; mapEmbedEl = null; mapEmbedSrc = ''; mapPendingEl = null; initMap(mapEmbedCenter || mapPendingCenter); }
      else scheduleLeafletRetry(); // try again later (connection/CDN may recover)
    }).catch(() => scheduleLeafletRetry());
  }, 12000);
}
function mapRetryNow(center) { // final68 Retry button: clear embed/failure and try Leaflet at once
  if (mapLeafletRetryTimer) { clearTimeout(mapLeafletRetryTimer); mapLeafletRetryTimer = null; }
  mapEmbedEl = null; mapEmbedSrc = ''; mapTileFailedAt = 0; mapPendingEl = null;
  initMap(center || mapEmbedCenter || mapPendingCenter);
}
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
  mapEmbedCenter = c; mapEmbedAt = Date.now();
  mapEmbedOffline = !!forceOffline || !navigator.onLine;
  scheduleLeafletRetry(); // final68 periodically retry Leaflet while embed shows
  if (mapEmbedOffline) { // offline: a Google iframe would be blank — say so, keep places visible
    mapEmbedSrc = '';
    const places = [pk && pk.label, dp && dp.label].filter(Boolean).map(x => esc(x)).join(' → ');
    el.innerHTML = `<div class="map-loading map-offline"><div>📴 ${L('இணையம் இல்லை — வரைபடம் வராது. இணையம் வந்ததும் வரைபடம் தெரியும்.', 'No internet — the map cannot load. It will appear when internet is back.')}${places ? `<br><b>${places}</b>` : ''}<br><button type="button" class="ghost" id="mapRetryBtn">${L('மீண்டும் முயல்', 'Retry map')}</button></div></div>`;
    const rb = el.querySelector('#mapRetryBtn');
    if (rb) rb.onclick = () => mapRetryNow(c);
    return;
  }
  // final68 live cab wins: embed re-points to the cab (cab -> drop when
  // known), else pickup -> drop route, else centre point.
  const src = (live && dp && Number.isFinite(Number(live.lat)) && Number.isFinite(Number(dp.lat)))
    ? `https://maps.google.com/maps?saddr=${num(live.lat)},${num(live.lng)}&daddr=${num(dp.lat)},${num(dp.lng)}&output=embed`
    : live
      ? `https://maps.google.com/maps?q=${num(live.lat)},${num(live.lng)}&z=15&output=embed`
      : (pk && dp && Number.isFinite(Number(pk.lat)) && Number.isFinite(Number(dp.lat)))
        ? `https://maps.google.com/maps?saddr=${num(pk.lat)},${num(pk.lng)}&daddr=${num(dp.lat)},${num(dp.lng)}&output=embed`
        : `https://maps.google.com/maps?q=${num(c.lat)},${num(c.lng)}&z=13&output=embed`;
  if (mapEmbedSrc === src && el.querySelector('iframe.gmap')) return; // same embed: no reload churn
  mapEmbedSrc = src;
  el.innerHTML = `<iframe class="gmap" title="${L('வரைபடம்', 'Map')}" loading="lazy" sandbox="allow-scripts allow-same-origin allow-popups" referrerpolicy="no-referrer" src="${src}"></iframe><button type="button" class="map-retry-btn" id="mapRetryBtn">${L('மீண்டும் முயல்', 'Retry map')}</button>`;
  const rb = el.querySelector('#mapRetryBtn');
  if (rb) rb.onclick = () => mapRetryNow(c); // final68 Retry always available on embed
  const frame = el.querySelector('iframe.gmap');
  if (frame) frame.onerror = () => { if (mapEmbedEl === el && $('#map') === el) googleEmbed(el, c, true); };
}
function initMap(center) {
  const el = $('#map'); if (!el) return;
  // Polling/redraw on the SAME box must not increment the generation,
  // reset the 8s fallback, or tear down a working map/embed.
  if (map && mapEl === el && Leaf()) { refreshMapSize(false); ensureMapRecenterBtn(); return; }
  if (mapEmbedEl === el && mapEmbedView === view && !(mapEmbedOffline && navigator.onLine)) { scheduleLeafletRetry(); return; } // final68
  if (mapEmbedEl === el && mapEmbedOffline && navigator.onLine) { mapEmbedEl = null; mapEmbedSrc = ''; mapTileFailedAt = 0; } // final68 back online: try Leaflet again
  if (mapPendingEl === el && !Leaf()) { if (center) mapPendingCenter = center; scheduleLeafletRetry(); return; }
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
      else if (mapEmbedEl !== el) { mapTileFailedAt = Date.now(); googleEmbed(el, mapPendingCenter); }
      scheduleLeafletRetry(); }); // final68 keep retrying Leaflet behind the embed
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
    mapUserInteracted = false; mapEmbedSrc = ''; // final68 fresh instance starts following
    clearStaleMapOwnership(); const centrePos = center || (markerView.cab === view ? markerPos.cab : null) || (markerView.pickup === view ? markerPos.pickup : null) || { lat: 10.9601, lng: 78.0766 };
    map = Leaf().map(el, { zoomControl: true, scrollWheelZoom: true, touchZoom: true, doubleClickZoom: true, boxZoom: true, keyboard: true, minZoom: 3, maxZoom: 19 }); // final66 zoom control + pinch/wheel explicitly on
    mapProgrammaticUntil = Date.now() + 1000;
    map.setView([Number(centrePos.lat) || 10.9601, Number(centrePos.lng) || 78.0766], 13); // Karur; final59 centre only on this view's markers
    map.on('dragstart zoomstart movestart', () => { // final68 user pinch/pan/zoom-button wins over every poll
      if (Date.now() <= mapProgrammaticUntil) return; // our own fit/follow move
      if (!mapUserInteracted) { mapUserInteracted = true; if (navState) navFollow = false; ensureMapRecenterBtn(); }
    });
    // final57 layer order: satellite(200) < labels(350) < route(400) < nav(450) < markers(600) < tooltips(650) < popups(700)
    map.createPane('labelsPane'); map.getPane('labelsPane').style.zIndex = 350; map.getPane('labelsPane').style.pointerEvents = 'none';
    map.createPane('navPane'); map.getPane('navPane').style.zIndex = 450; map.getPane('navPane').style.pointerEvents = 'none';
    let tileErrors = 0, fellBack = false;
    // final68 maxNativeZoom: beyond native resolution Leaflet upscales
    // the deepest real tile instead of requesting missing high-zoom
    // tiles (blank/error at zoom 18-19 in many areas).
    const tiles = Leaf().tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri, Maxar, Earthstar Geographics', maxZoom: 19, maxNativeZoom: 18, zIndex: 200 });
    const labels = [Leaf().tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri', maxZoom: 19, maxNativeZoom: 18, pane: 'labelsPane' }),
      Leaf().tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri', maxZoom: 19, maxNativeZoom: 18, pane: 'labelsPane' })];
    const thisMap = map; // callbacks act only on THIS instance
    // Per-layer loaded flags: one layer loading must never mask another
    // layer failing (shared flag hid street-layer failure before).
    let satLoaded = false, streetLoaded = false, streetErrors = 0, baseIsStreet = false, slowChecks = 0;
    const embedFallback = () => {
      if (gen !== mapGen || map !== thisMap || $('#map') !== el) return;
      try { thisMap.remove(); } catch {}
      map = null; markers = {}; mapTileFailedAt = Date.now();
      googleEmbed(el, c
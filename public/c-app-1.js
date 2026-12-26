min to respect free fair-use.
const placeCache = new Map();
const normPlace = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
function havKm(a, b) { const R = 6371, rad = x => x * Math.PI / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h)); }
const PLACE_TYPE_BOOST = { city: 18, town: 17, village: 12, suburb: 12, neighbourhood: 10, hamlet: 8,
  bus_station: 15, station: 15, aerodrome: 16, airport: 16, hospital: 13, university: 11, college: 10,
  school: 9, marketplace: 11, place_of_worship: 8, hotel: 9, attraction: 10, administrative: 6,
  residential: 4, road: 1, house: -6, building: -4, postcode: 8 };
function rankPlaces(results, q, anchor) {
  const nq = normPlace(q), tokens = nq.split(' ').filter(w => w.length > 1);
  const scored = results.map((r, idx) => {
    const nn = normPlace(r.name), nl = normPlace(r.label);
    let s = (r.importance || 0) * 22 + Math.max(0, 8 - idx); // source order/importance
    if (nn === nq) s += 90; else if (nn.startsWith(nq)) s += 40;
    else if (nn.includes(nq)) s += 34;
    else if (tokens.length) s += 30 * tokens.filter(w => nn.includes(w)).length / tokens.length;
    if (tokens.length) s += 10 * tokens.filter(w => nl.includes(w)).length / tokens.length;
    s += PLACE_TYPE_BOOST[r.type] ?? 5;
    const inTN = r.lat >= 7.9 && r.lat <= 13.7 && r.lng >= 76.2 && r.lng <= 80.5;
    if (/tamil nadu|தமிழ்நாடு/i.test(r.state || '')) s += 26; else if (inTN) s += 13; else s -= 12;
    r.distKm = anchor ? havKm(anchor, r) : null;
    if (anchor) s -= 20 * Math.log10(1 + r.distKm / 5); // nearby first, gently
    return { ...r, score: s };
  }).sort((a, b) => b.score - a.score);
  const out = [];
  for (const r of scored) { // dedupe: same place from both sources / near-identical pins
    if (out.some(o => (normPlace(o.name) === normPlace(r.name) && havKm(o, r) < 0.6)
      || (o.osmId && r.osmId && o.osmId === r.osmId))) continue;
    out.push(r); if (out.length >= 6) break;
  }
  return out;
}
async function fetchPlacesJson(url, signal) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4500);
  const onAbort = () => ctl.abort(); if (signal) signal.addEventListener('abort', onAbort, { once: true });
  try { const r = await fetch(url, { signal: ctl.signal }); return r.ok ? await r.json() : null; }
  catch { return null; } finally { clearTimeout(t); if (signal) signal.removeEventListener('abort', onAbort); }
}
async function searchPlaces(q, signal, anchor) {
  anchor = anchor || myPos || pickupPos || null;
  const cacheKey = normPlace(q) + '|' + lang + '|' + (anchor ? anchor.lat.toFixed(1) + ',' + anchor.lng.toFixed(1) : '-');
  const hit = placeCache.get(cacheKey);
  if (hit && Date.now() - hit.at < 300000) return hit.results;
  const viewbox = anchor
    ? [anchor.lng - 0.7, anchor.lat + 0.6, anchor.lng + 0.7, anchor.lat - 0.6].map(n => n.toFixed(3)).join(',')
    : '76.2,13.7,80.5,7.9'; // Tamil Nadu box when no GPS yet
  const nomParams = new URLSearchParams({ format: 'jsonv2', limit: '12', countrycodes: 'in',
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
  if (!map || !Leaf()) return;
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
// Top-view car icons by category (Ponnuvel 07:25): Mini = small hatchback,
// Sedan = longer sedan, SUV = bigger boxy SUV. Yellow/black/white, pointing
// up; rotated to heading when known. Pickup = green point dot, Drop = red
// point dot (no flag).
function carSvg(cat) {
  const c = String(cat || 'Sedan').toLowerCase();
  if (c === 'mini') return { w: 34, h: 46, svg: `<svg viewBox="0 0 34 46" width="34" height="46" aria-label="Mini"><rect x="4" y="3" width="26" height="40" rx="10" fill="#f5c518" stroke="#111" stroke-width="2.5"/><path d="M7 15 Q17 10 27 15 L26 21 L8 21 Z" fill="#111"/><rect x="8" y="22" width="18" height="9" rx="3" fill="#fff" stroke="#111" stroke-width="1.6"/><path d="M8 33 L26 33 L25 39 Q17 42 9 39 Z" fill="#111"/><circle cx="9" cy="7" r="2.4" fill="#fff" stroke="#111"/><circle cx="25" cy="7" r="2.4" fill="#fff" stroke="#111"/><rect x="1" y="10" width="4" height="8" rx="2" fill="#111"/><rect x="29" y="10" width="4" height="8" rx="2" fill="#111"/><rect x="1" y="30" width="4" height="8" rx="2" fill="#111"/><rect x="29" y="30" width="4" height="8" rx="2" fill="#111"/></svg>` };
  if (c === 'suv') return { w: 44, h: 58, svg: `<svg viewBox="0 0 44 58" width="44" height="58" aria-label="SUV"><rect x="4" y="2" width="36" height="54" rx="8" fill="#f5c518" stroke="#111" stroke-width="3"/><path d="M8 15 L36 15 L34 22 L10 22 Z" fill="#111"/><rect x="9" y="23" width="26" height="20" rx="3" fill="#fff" stroke="#111" stroke-width="1.8"/><line x1="13" y1="24" x2="13" y2="42" stroke="#111" stroke-width="2.4"/><line x1="31" y1="24" x2="31" y2="42" stroke="#111" stroke-width="2.4"/><path d="M10 45 L34 45 L35 52 L9 52 Z" fill="#111"/><circle cx="11" cy="7" r="3" fill="#fff" stroke="#111"/><circle cx="33" cy="7" r="3" fill="#fff" stroke="#111"/><rect x="0" y="11" width="5" height="11" rx="2" fill="#111"/><rect x="39" y="11" width="5" height="11" rx="2" fill="#111"/><rect x="0" y="38" width="5" height="11" rx="2" fill="#111"/><rect x="39" y="38" width="5" height="11" rx="2" fill="#111"/></svg>` };
  return { w: 38, h: 56, svg: `<svg viewBox="0 0 38 56" width="38" height="56" aria-label="Sedan"><rect x="5" y="2" width="28" height="52" rx="11" fill="#f5c518" stroke="#111" stroke-width="2.6"/><path d="M9 19 Q19 14 29 19 L28 25 L10 25 Z" fill="#111"/><rect x="10" y="26" width="18" height="11" rx="3" fill="#fff" stroke="#111" stroke-width="1.6"/><path d="M10 39 L28 39 L29 46 Q19 50 9 46 Z" fill="#111"/><circle cx="11" cy="7" r="2.6" fill="#fff" stroke="#111"/><circle cx="27" cy="7" r="2.6" fill="#fff" stroke="#111"/><rect x="1" y="13" width="4.5" height="9" rx="2" fill="#111"/><rect x="32.5" y="13" width="4.5" height="9" rx="2" fill="#111"/><rect x="1" y="36" width="4.5" height="9" rx="2" fill="#111"/><rect x="32.5" y="36" width="4.5" height="9" rx="2" fill="#111"/></svg>` };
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
    ensureLeaflet().then(ok => { if 
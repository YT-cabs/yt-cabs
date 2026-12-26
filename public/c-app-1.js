: '', userPhone: '' };
}
function pingDevice(force) {
  try {
    const appMode = store.get('yt_app_mode') || (/YTCabsApp\/driver/.test(navigator.userAgent) ? 'driver' : /YTCabsApp\/customer/.test(navigator.userAgent) ? 'customer' : '');
    let installId = '';
    try { installId = (window.YTCabsApp && window.YTCabsApp.getInstallId) ? String(window.YTCabsApp.getInstallId() || '') : ''; } catch {}
    if (!installId) {
      installId = store.get('yt_install_id') || '';
      if (!installId) { installId = 'web-' + Math.random().toString(36).slice(2) + Date.now().toString(36); store.set('yt_install_id', installId); }
    }
    const idn = deviceIdentity();
    const sig = [appMode || 'web', installId, idn.userRole, idn.userPhone].join('|');
    if (!force && sig === lastDevicePingSig) return; // identity unchanged: no spam
    lastDevicePingSig = sig;
    fetch('/api/device-ping', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ flavor: appMode || 'web', installId, versionName: appMode ? '' : 'web',
        model: (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '',
        platform: navigator.userAgent.slice(0, 80), ...idn }) }).catch(() => {});
  } catch {}
}

async function api(path, opts = {}, role) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), opts.timeoutMs || 12000); // never hang forever
  let r, j;
  try {
    r = await fetch(path, { method: opts.body ? 'POST' : 'GET', cache: 'no-store', signal: ctl.signal, headers: { 'Content-Type': 'application/json', 'X-Lang': lang, ...(role && token(role) ? { Authorization: 'Bearer ' + token(role) } : {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined });
    j = await r.json().catch(() => ({})); // timeout also covers a stalled body
  } catch (e) {
    const err = new Error(L('பதில் வரவில்லை — இணையத்தைச் சரிபார்த்து மீண்டும் முயலுங்கள்', 'No reply from server — check connection and try again'));
    err.status = 0; throw err;
  } finally { clearTimeout(timer); }
  if (!r.ok) { const err = new Error(j.error || L('ஏதோ தவறு நடந்தது — மீண்டும் முயலுங்கள்', 'Something went wrong — please try again')); err.status = r.status; err.code = j.code || ''; err.radiusKm = j.radiusKm || null; throw err; }
  return j;
}
function pickedFile(input) { // Take Photo (capture) input wins, else Choose File input
  if (!input) return null;
  const cam = document.getElementById(input.id + 'Cam');
  return (cam && cam.files && cam.files[0]) || (input.files && input.files[0]) || null;
}
function fileToDataUrl(input) {
  return new Promise((res, rej) => {
    const f = pickedFile(input); if (!f) return res('');
    if (!/^image\//.test(f.type)) return rej(new Error(L('❌ இது படம் இல்லை. புகைப்படம் (JPG/PNG) மட்டும் தேர்ந்தெடுங்கள்.', '❌ This is not an image. Please choose a photo (JPG/PNG) only.')));
    if (f.size > 15 * 1024 * 1024) return rej(new Error(L('❌ படம் மிகப் பெரிது (15 MB-க்கு மேல்). சிறிய படம் தேர்ந்தெடுங்கள்.', '❌ Photo is too large (over 15 MB). Please choose a smaller photo.')));
    const done = () => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error(L('❌ படத்தைப் படிக்க முடியவில்லை. மீண்டும் தேர்ந்தெடுங்கள்.', '❌ Could not read the photo. Please choose it again.'))); r.readAsDataURL(f); };
    // Compress phone photos so uploads never fail on size
    if (f.size < 150000) return done();
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => { try {
      const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', 0.82));
    } catch { URL.revokeObjectURL(url); done(); } };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error(L('❌ இந்தப் படத்தைத் திறக்க முடியவில்லை. வேறு படம் தேர்ந்தெடுங்கள்.', '❌ Could not open this photo. Please choose another photo.'))); };
    img.src = url;
  });
}
// Styled Take Photo (camera) + Choose File fallback for every photo upload.
// iPhone Safari shows only "Choose File" without capture="environment".
function photoField(id) {
  return `<div class="photo-field"><label class="photo-btn" for="${id}Cam">📷 ${L('புகைப்படம் எடு', 'Take Photo')}</label><input id="${id}Cam" class="photo-input" type="file" accept="image/*" capture="environment"><label class="photo-btn photo-ghost" for="${id}">🖼 ${L('படத்தைத் தேர்ந்தெடு', 'Choose File')}</label><input id="${id}" class="photo-input" type="file" accept="image/*"><span class="photo-name" id="${id}Name"></span></div>`;
}
document.addEventListener('change', e => {
  if (!e.target.classList || !e.target.classList.contains('photo-input')) return;
  const base = e.target.id.replace(/Cam$/, ''), nameEl = document.getElementById(base + 'Name');
  if (nameEl && e.target.files && e.target.files[0]) {
    const f = e.target.files[0];
    if (/^image\//.test(f.type)) { const u = URL.createObjectURL(f); nameEl.innerHTML = `<img class="photo-preview" src="${u}" alt=""> ✅ ` + esc(f.name); }
    else nameEl.textContent = '❌ ' + L('இது படம் இல்லை — புகைப்படம் தேர்ந்தெடுங்கள்', 'Not an image — choose a photo');
  }
});
function getLocation(cb, attempt) { // must be called from a tap
  if (!navigator.geolocation) return alert(L('இந்தக் கைபேசியில் இருப்பிட வசதி இல்லை', 'GPS not supported on this phone'));
  navigator.geolocation.getCurrentPosition(p => { myPos = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy || null, speed: p.coords.speed, heading: p.coords.heading }; cb && cb(myPos); },
    e => {
      // final35: in the APK the first call can race the Android permission
      // dialog and fail code 1 even though permission was just turned ON.
      // Retry twice quietly before telling the customer it is blocked.
      if (e && e.code === 1 && (attempt || 0) < 2) {
        setTimeout(() => getLocation(cb, (attempt || 0) + 1), 1800);
        return;
      }
      alert(L('இருப்பிடம் தடுக்கப்பட்டுள்ளது. கைபேசி அமைப்பில் இருப்பிடத்தை இயக்கி, இந்தப் பக்கத்திற்கு அனுமதி கொடுங்கள்.', 'Location is blocked. Turn on Location in phone Settings and allow it for this page.'));
    }, { enableHighAccuracy: true, timeout: 15000 });
}
// ---- Place search: as close to Google Maps as free allows ----
// Two free OpenStreetMap sources merged + locally re-ranked (no API key, no
// card): Nominatim (Tamil names, address details, importance) + Photon
// (autocomplete-tuned, location bias). Ranking = name relevance + place type
// + Tamil Nadu bias + distance from anchor (nearby first for generic searches
// like "bus stand"/"hospital", exact town names still win from far away).
// Results deduped across sources; cached 5 min to respect free fair-use.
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
function fetchRoute(a, b, withSteps) { // shared fare km + map line + nav steps (OSRM free)
  const key = routeKeyFor(a, b) + (withSteps ? ':steps' : '');
  if (routeFetch.key === key && routeFetch.promise) return routeFetch.promise;
  const promise = (async () => {
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 7000);
      const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson&steps=true`, { signal: ctl.signal });
      clearTimeout(to);
      const j = await r.json(); const rt = j.routes && j.routes[0];
      if (rt) {
        const pts = (rt.geometry && rt.geometry.coordinates || []).map(c => [c[1], c[0]]).filter(c => isFinite(c[0]) && isFinite(c[1]));
        const steps = ((rt.legs && rt.legs[0] && rt.legs[0].steps) || []).map(st => ({
          type: st.maneuver && st.maneuver.type || '', modifier: st.maneuver && st.maneuver.modifier || '',
          name: st.name || '', dist: st.distance || 0, dur: st.duration || 0,
          loc: st.maneuver && st.maneuver.location ? [st.maneuver.location[1], st.maneuver.location[0]] : [b.lat, b.lng] }));
        return { km: rt.distance / 1000, dur: rt.duration || 0, steps, pts: pts.length >= 2 ? pts : [[a.lat, a.lng], [b.lat, b.lng]] };
      }
    } catch {}
    const R = 6371, rad = x => x * Math.PI / 180;
    const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
    const fkm = 2 * R * Math.asin(Math.sqrt(h)) * 1.3; return { km: fkm, dur: fkm / 30 * 3600, steps: [], pts: [[a.lat, a.lng], [b.lat, b.lng]] }; // final42 fallback ETA ~30km/h
  })();
  routeFetch = { key, promise };
  return promise;
}
async function routeKm(a, b) { return (await fetchRoute(a, b)).km; }
function ensurePickupDropRoute() {
  const a = 
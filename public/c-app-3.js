s = (results, recent) => {
    list.hidden = false;
    list.innerHTML = (recent ? `<div class="place-note">🕘 ${L('சமீபத்திய இடங்கள்', 'Recent places')}</div>` : '')
      + results.map((r, i) => `<button type="button" class="place-item" data-i="${num(i)}">📍 <b>${esc(r.name)}</b><span>${esc(r.sub || r.label)}${r.distKm != null ? ' · ' + (num(r.distKm) < 1 ? Math.round(num(r.distKm) * 1000) + ' m' : num(r.distKm).toFixed(num(r.distKm) < 10 ? 1 : 0) + ' km') : ''}</span></button>`).join('');
    list.querySelectorAll('.place-item').forEach(btn => btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      const r = results[+btn.dataset.i];
      input.value = r.label;
      if (kind === 'pickup') { pickupPos = { lat: num(r.lat), lng: num(r.lng) }; pickupPosText = String(r.label || '').trim(); } else { dropPos = { lat: num(r.lat), lng: num(r.lng) }; dropPosText = String(r.label || '').trim(); }
      rememberPlace(r); invalidateEstimate(); estKm = null; bookingDraftSave(); // place-select: draft with coords
      setMarker(kind, { lat: r.lat, lng: r.lng }, kind === 'pickup' ? t('pickup') : t('drop'));
      mapUserInteracted = false; hideMapRecenterBtn(); if (pickupPos && dropPos) refreshMapSize(true, true); else if (map) mapMove(() => map.setView([r.lat, r.lng], 13), true); // final68 explicit selection recenters
      hide(); updateFare();
    }));
  };
  input.addEventListener('focus', () => { // Google-style: recent places before typing
    if (input.value.trim().length < 3 && recentPlaces().length) showResults(recentPlaces(), true);
  });
  input.addEventListener('input', () => {
    if (kind === 'pickup') { pickupPos = null; pickupPosText = ''; } else { dropPos = null; dropPosText = ''; } // typed text no longer matches old coords
    fareSeq++; invalidateEstimate(); // final59 central stale-fare clear
    removeMarker(kind); // old marker + route line must not stay for a changed place
    estKm = null;
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 3) { if (recentPlaces().length) showResults(recentPlaces(), true); else hide(); return; }
    list.hidden = false;
    list.innerHTML = `<div class="place-note">${L('இடம் தேடுகிறோம்…', 'Searching places…')}</div>`;
    timer = setTimeout(async () => { // debounce: search only after typing pauses
      const mySeq = ++seq;
      const placeCap = ytSessionCapture('customer'); // final68
      if (ctl) ctl.abort(); ctl = new AbortController();
      try {
        const results = await searchPlaces(q, ctl.signal, anchorFor());
        if (mySeq !== seq || input.value.trim() !== q || !input.isConnected
            || (ytSessionGen.customer || 0) !== placeCap.gen || ytSessionSig('customer') !== placeCap.sig) return; // stale response / logout-switch
        if (!results.length) { list.innerHTML = `<div class="place-note">${L('இடம் கிடைக்கவில்லை — வேறு பெயரை முயலுங்கள்', 'No place found — try another name')}</div>`; return; }
        showResults(results, false);
      } catch (e) { if (e.name !== 'AbortError' && mySeq === seq && input.isConnected && (ytSessionGen.customer || 0) === placeCap.gen) list.innerHTML = `<div class="place-note">${L('தேடல் வேலை செய்யவில்லை — இணையத்தைச் சரிபாருங்கள்', 'Search failed — check connection')}</div>`; }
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
  if (markerView.pickup !== view || markerView.drop !== view) return; // final59 ownership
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
      const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${num(a.lng)},${num(a.lat)};${num(b.lng)},${num(b.lat)}?overview=full&geometries=geojson&steps=true`, { signal: ctl.signal });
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
    const fkm = 2 * R * Math.asin(Math.sqrt(h)) * 1.3; return { km: fkm, dur: fkm / 30 * 3600, steps: [], pts: [[a.lat, a.lng], [b.lat, b.lng]], approx: true }; // final59 fallback ETA ~30km/h, approx-labelled
  })();
  routeFetch = { key, promise };
  return promise;
}
async function routeKm(a, b) { return (await fetchRoute(a, b)).km; }
function ensurePickupDropRoute() {
  const a = markerPos.pickup, b = markerPos.drop;
  if (!a || !b || markerView.pickup !== view || markerView.drop !== view) { clearRouteLayers(); return; } // final57 route only for current view's pair
  const key = routeKeyFor(a, b);
  if (key !== routeKey) { // new pair: straight line NOW, road shape when it lands
    routeKey = key; routePts = [[a.lat, a.lng], [b.lat, b.lng]];
    const seq = ++routeSeq;
    const routeGens = YT_ROLES.map(r => ytSessionGen[r] || 0).join(','); // final68
    fetchRoute(a, b).then(rt => {
      if (seq !== routeSeq || routeKey !== key) return; // pair changed meanwhile
      if (YT_ROLES.map(r => ytSessionGen[r] || 0).join(',') !== routeGens) return; // logout/switch meanwhile
      if (markerView.pickup !== view || markerView.drop !== view) return;
      routePts = rt.pts; drawRouteLine(); refreshMapSize(true); // fit whole road + both markers (only if user has not moved map)
    }).catch(() => {});
  }
  drawRouteLine();
}
// ---- final37 turn-by-turn navigation (arrow/banner/text ONLY, no voice) ----
// Driver->pickup after Accept, pickup->drop after Start. OSRM steps free.
// Cab marker snapped to road, heading from segment, map follows GPS,
// next-turn banner, remaining km/ETA, off-route re-route.
let navState = null, navLayers = [], navFollow = true, navLastFetch = 0, navScrolledFor = null;
function navArrow(step) {
  if (!step) return '⬆️';
  const m = step.modifier || '', t = step.type || '';
  if (t === 'arrive') return '🏁';
  if (t === 'roundabout' || t === 'rotary' || t === 'roundabout turn') return '🔄';
  if (m.includes('uturn')) return '↩️';
  if (m === 'sharp left' || m === 'left') return '⬅️';
  if (m === 'slight left') return '↖️';
  if (m === 'sharp right' || m === 'right') return '➡️';
  if (m === 'slight right') return '↗️';
  return '⬆️';
}
function navInstruction(step, destLabel) {
  if (!step) return destLabel;
  const m = step.modifier || '', t = step.type || '', road = step.name ? ' · ' + step.name : '';
  if (t === 'arrive') return L('இடம் வந்துவிட்டது: ', 'Arrived: ') + destLabel;
  if (t === 'roundabout' || t === 'rotary') return L('சுற்றுவட்டத்தில் செல்லுங்கள்', 'Go through the roundabout') + road;
  if (m.includes('uturn')) return L('பின்னோக்கித் திரும்புங்கள் (U-turn)', 'Make a U-turn') + road;
  if (m.includes('left')) return L('இடது பக்கம் திரும்புங்கள்', 'Turn left') + road;
  if (m.includes('right')) return L('வலது பக்கம் திரும்புங்கள்', 'Turn right') + road;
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
  const casing = Leaf().polyline(navState.pts, { color: '#111111', weight: 9, opacity: 0.92, lineCap: 'round', lineJoin: 'round', interactive: false, pane: 'navPane' }).addTo(map);
  const core = Leaf().polyline(navState.pts, { color: '#1a73e8', weight: 5, opacity: 1, lineCap: 'round', lineJoin: 'round', interactive: false, pane: 'navPane' }).addTo(map);
  navLayers = [casing, core];
  Object.values(markers).forEach(m => { try { m.bringToFront && m.bringToFront(); } catch {} });
}
function navBannerHtml(arrow, distTxt, instr, remainTxt, dest) {
  // final42: compact chip INSIDE map top, small arrow, km+ETA one line
  return `<div style="display:flex;gap:8px;align-items:center">
    <div style="font-size:26px;line-height:1;flex:none">${esc(arrow)}</div>
    <div style="flex:1;min-width:0;line-height:1.25"><div style="font-size:14px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(distTxt)} · ${esc(instr)}</div>
    <div style="font-size:12.5px;opacity:.9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(remainTxt)}${dest ? ' · ' + esc(dest) : ''}</div></div>
    <button type="button" id="navFollowBtn" aria-label="${L('பின்தொடர்', 'Follow')}" aria-pressed="${navFollow && !mapUserInteracted}" style="flex:none;background:${navFollow && !mapUserInteracted ? '#f5c518' : '#fff'};color:#111;border:0;border-radius:8px;padding:6px 8px;font-weight:800;font-size:13px">🧭</button>
    <a href="geo:${num(navState.dest.lat)},${num(navState.dest.lng)}?q=${num(navState.dest.lat)},${num(navState.dest.lng)}" style="text-decoration:none;flex:none"><button type="button" aria-label="${L('வரைபடம்', 'Maps')}" style="background:#fff;color:#111;border:0;border-radius:8px;padding:6px 8px;font-weight:800;font-size:13px">🗺</button></a></div>`;
}
function navChipEl() { // chip lives INSIDE #map (map overlay), re-attached after map re-render
  let b = document.getElementById('navBanner');
  if (!b) { b = document.createElement('div'); b.id = 'navBanner'; }
  const m = document.getElementById('map');
  if (m) { if (b.parentNode !== m) m.appendChild(b);
    b.setAttribute('style', 'position:absolute;left:56px;right:8px;top:8px;z-index:1100;background:rgba(17,17,17,.94);color:#fff;border:1.5px solid #f5c518;border-radius:12px;padding:7px 10px;box-shadow:0 4px 16px rgba(0,0,0,.4);pointer-events:auto');
  } else { if (b.parentNode !== document.body) document.body.appendChild(b);
    b.setAttribute('style', 'position:fixed;left:10px;right:10px;top:calc(70px + env(safe-area-inset-top));z-index:1350;background:rgba(17,17,17,.94);color:#fff;border:1.5px solid #f5c518;border-radius:12px;padding:7px 10px;box-shadow:0 4px 16px rgba(0,0,0,.4)');
  }
  return b;
}
function showNavBanner(html) {
  const b = navChipEl(); b.innerHTML = html;
  const fb = document.getElementById('navFollowBtn');
  if (fb) fb.onclick = () => { // final68 tap = recenter + follow again; tap while following = stop following
    if (navFollow && !mapUserInteracted) navFollow = false;
    else { navFollow = true; mapUserInteracted = false; hideMapRecenterBtn(); }
    if (navState) updateNavBanner(myPos || navState.origin); };
}
function navStraightBanner(pos) { // immediate km/ETA before/without OSRM
  if (!navState || !pos) return false;
  const km = havKm(pos, navState.dest) * 1.3;
  const min = Math.max(1, Math.round(km / 30 * 60));
  showNavBanner(navBannerHtml('⬆️', navFmtDist(km * 1000), navState.destLabel,
    L('மீதம் ', 'Remaining ') + L('சுமார் ', 'approx. ') + km.toFixed(1) + ' km · ' + L('வரும் நேரம் சுமார் ', 'ETA ~') + min + ' ' + L('நிமிடம்', 'min'), ''));
  return true;
}
function updateNavBanner(pos) {
  if (!navState || !pos) return;
  const snap = snapToPts(pos, navState.pts);
  if (!snap) { navStraightBanner(pos); return; } // final42 never blank
  navState.snap = snap;
  const remainM = Math.max(0, navState.totalDist - snap.cum);
  const remainMin = navState.totalDur > 0 && navState.totalDist > 0 ? Math.max(1, Math.round(navState.totalDur / 60 * remainM / navState.totalDist)) : Math.max(1, Math.round(remainM / 1000 / 30 * 60));
  let next = null;
  for (const st of navState.steps) { if (st.cum > snap.cum + 5) { next = st; break; } }
  const distToTurn = next ? Math.max(0, next.cum - snap.cum) : remainM;
  showNavBanner(navBannerHtml(navArrow(next), navFmtDist(distToTurn),
    navInstruction(next, navState.destLabel),
    L('மீதம் ', 'Remaining ') + (navState.approx ? L('சுமார் ', 'approx. ') : '') + (remainM / 1000).toFixed(1) + ' km · ' + L('வரும் நேரம் சுமார் ', 'ETA ~') + remainMin + ' ' + L('நிமிடம்', 'min'),
    navState.destLabel));
  // snapped cab marker + heading, map follows
  try { setMarker('me', { lat: snap.lat, lng: snap.lng, heading: snap.heading }, '🧑‍✈️ ' + L('நீங்கள்', 'You'), { car: driverState?.me?.carType || 'Sedan', heading: snap.heading }); } catch {}
  if (navFollow && map && Leaf()) { try { mapMove(() => map.setView([snap.lat, snap.lng], Math.max(map.getZoom() || 16, 16), { animate: true })); } catch {} } // final68 user pinch/pan wins until recenter
  // off-route: re-route
  if (snap.off > 60 && Date.now() - navLastFetch > 8000) fetchNavRoute(pos, true);
}
async function fetchNavRoute(origin, force) {
  if (!navState || !origin) return;
  const key = navState.key;
  const navCap = ytSessionCapture('driver'); // final68
  navLastFetch = Date.now();
  const rt = await fetchRoute(origin, navState.dest, true);
  if (!ytSessionStill('driver', navCap)) return; // logout/switch: no nav redraw as next driver
  if (!navState || navState.key !== key) return;
  navState.pts = rt.pts; navState.steps = rt.steps || []; navState.approx = !!rt.approx;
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
    if (!navStraightBanner(origin)) { // no GPS yet: server-known km/ETA
      const kkm = toDrop ? (active.km || 0) : (active.offerDistKm || active.emptyKm || 0);
      const kmin = active.etaMin || (kkm ? Math.max(1, Math.round(kkm / 30 * 60)) : 0);
      showNavBanner(navBannerHtml('⬆️', kkm ? Number(kkm).toFixed(1) + ' km' : '…', destLabel,
        (kkm ? L('மீதம் ', 'Remaining ') + Number(kkm).toFixed(1) + ' km · ' : '') + (kmin ? L('வரும் நேரம் சுமார் ', 'ETA ~') + kmin + ' ' + L('நிமிடம்', 'min') : L('GPS வருகிறது…', 'Waiting for GPS…')), ''));
    }
    if (origin) fetchNavRoute(origin, true);
    if (navScrolledFor !== key) { navScrolledFor = key; const m = $('#map'); const navScrollCap = ytSessionCapture('driver'); if (m) setTimeout(() => { if (!ytSessionStill('driver', navScrollCap) || !navState || navState.key !== key || !m.isConnected) return; m.scrollIntoView({ behavior: 'smooth', block: 'center' }); refreshMapSize(false); }, 300); }
  } else {
    navState.destLabel = destLabel; navState.dest = dest;
    if (origin) { if (!navState.pts.length && Date.now() - navLastFetch > 8000) fetchNavRoute(origin, true); updateNavBanner(origin); }
    else navChipEl(); // keep chip inside (possibly re-rendered) map
  }
}
function navOnGps(pos) { if (navState && view === 'driver') updateNavBanner(pos); }

const Leaf = () => window.L; // Leaflet global; bare L is our language fn L(ta,en) and shadows it!
const leafletCssApplied = () => { // Leaflet JS without its CSS is a broken map
  try { const probe = document.createElement('div'); probe.className = 'leaflet-pane';
    probe.style.display = 'none'; document.body.appendChild(probe);
    const pos = getComputedStyle(probe).position; probe.remove();
    return pos === 'absolute'; } catch { return false; }
};
function ensureLeaflet() { // Leaflet is LAZY (never in the render path):
  // app renders instantly even if every map CDN is slow/blocked. Try CDNs in
  // turn with a short timeout each; map box shows its own message meanwhile.
  if (Leaf() && leafletCssApplied()) return Promise.resolve(true);
  if (leafletLoading) r
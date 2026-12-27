enter); // markerPos/route kept: embed shows pickup->drop
    };
    const switchToStreet = () => { // in place: markers/route/nav survive
      if (fellBack || gen !== mapGen || map !== thisMap) return;
      fellBack = true; baseIsStreet = true;
      try { thisMap.removeLayer(tiles); labels.forEach(l => thisMap.removeLayer(l)); } catch {}
      const ct = Leaf().tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri, HERE, Garmin, OpenStreetMap contributors', maxZoom: 19, maxNativeZoom: 18 });
      ct.on('tileload', () => { streetLoaded = true; streetErrors = 0; }); // final68 consecutive-error count
      ct.on('tileerror', () => { if (++streetErrors >= 4) embedFallback(); }); // final68 not gated on lifetime streetLoaded (high-zoom failure too)
      ct.addTo(thisMap); refreshMapSize(false); // final68 layer swap never moves user's map
    };
    tiles.on('tileload', () => { satLoaded = true; tileErrors = 0; }); // final68 consecutive-error count
    tiles.on('tileerror', () => { // satellite blocked/missing (incl. high zoom) -> road map in place -> embed
      if (gen !== mapGen || map !== thisMap) return;
      if (++tileErrors >= 4) switchToStreet(); // final68 NOT gated on lifetime satLoaded
    });
    labels.forEach(layer => { // labels failing removes only that layer
      let labelErrors = 0;
      layer.on('tileload', () => { labelErrors = 0; });
      layer.on('tileerror', () => {
        if (++labelErrors >= 4 && gen === mapGen && map === thisMap) { // final68 not gated on lifetime load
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
    ensureMapRecenterBtn(); // final68 (hidden until user moves map)
    refreshMapSize(true);
  } catch { map = null; markers = {}; mapTileFailedAt = Date.now(); googleEmbed(el, center); } // visible fallback, never blank
}
window.addEventListener('resize', () => refreshMapSize(false));
window.addEventListener('orientationchange', () => refreshMapSize(false)); // final68 resize only, keep user zoom/pan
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
      // final68 embed re-points to the LIVE cab as it moves (throttled:
      // >50 m moved or >20 s since last point, so the iframe is not
      // reloaded on every 1.5 s poll), and on pickup/drop route change.
      const liveMoved = (key === 'cab' || key === 'me')
        && (!mapEmbedCenter || havKm(mapEmbedCenter, markerPos[key]) > 0.05 || Date.now() - mapEmbedAt > 20000);
      if (liveMoved || ((key === 'pickup' || key === 'drop') && mapEmbedRouteKeyNow() !== mapEmbedRouteKey))
        googleEmbed(mapBox, markerPos[key]);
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
  showModal(`<h3>${t('fare')}</h3><p><b>${tripType === 'drop' ? t('dropTaxi') : t('roundTrip')}</b></p><p>${esc(km)} km</p>
  ${tripType === 'drop' ? `<p>${L('ஒரு வழிப் பயணம் — மேலே காட்டும் கட்டணமே தோராயக் கட்டணம்', 'One-way trip — the fare shown above is the approximate charge')}</p>` : `<p>${L('முதல் 5 km', 'First 5 km')} ${money(settings.first5Fare)}</p>`}
  <p>${L('காத்திருப்பு', 'Waiting')}: ${money(settings.waitingPerHour)}/${L('மணி நேரம்', 'hour')}${tripType === 'drop' ? L(' (இலவச நேரம் இல்லை, முதல் மணி நேரத்திலிருந்தே கட்டணம்)', ' (no free hour, charged from the first hour)') : tripKm() > 50 ? L(' (முதல் 1 மணி நேரம் இலவசம் — 50 km-க்கு மேல்)', ' (first 1 hour free — over 50 km)') : L(' (50 km-க்குள் இலவச நேரம் இல்லை)', ' (no free hour within 50 km)')}</p>
  <p>${L('ஏறும் இடத்திற்கு வாகனம் வரும் தூரம்', 'Empty distance for the cab to reach pickup')}: ${L('முதல்', 'first')} ${num(settings.emptyFreeKm ?? 2, 2)} km ${L('இலவசம், அதற்கு மேல்', 'free, beyond that')} ${L('கூடுதல் கட்டணம் (ஓட்டுநர் ஏற்றதும் சரியான கட்டணம் தெரியும்)', 'extra charge applies (exact charge shown once a driver accepts)')}</p>
  
  <p><b>${L('சுங்கம் / வாகன நிறுத்தக் கட்டணம் கூடுதல் — வாடிக்கையாளரே செலுத்த வேண்டும்', 'Toll / parking extra — payable by the customer')}</b></p><p class="muted">${L('இறுதிக் கட்டணம் GPS பயண தூரத்தின்படி.', 'Final fare is by GPS trip distance.')}</p>`);
}
const aiBadge = v => v === 'correct' ? L('✅ சரியாக உள்ளது', '✅ AI correct') : v === 'wrong' ? L('❌ தவறாக உள்ளது', '❌ AI wrong') : L('⚠️ உறுதியாகத் தெரியவில்லை — நேரடியாகச் சரிபாருங்கள்', '⚠️ AI uncertain — manual check');
function aiDocHtml(d) {
  const a = d && typeof d === 'object' ? d.aiDocs : null;
  const docs = a && typeof a === 'object' && a.docs && typeof a.docs === 'object' ? a.docs : {};
  const entries = Object.entries(docs).filter(([, v]) => v && typeof v === 'object');
  if (!a || typeof a !== 'object' || (!a.overall && !entries.length))
    return `<p class="muted">${L('ஆவணச் சரிபார்ப்பு நடக்கவில்லை (பழைய பதிவு) — நேரடியாகச் சரிபாருங்கள்', 'AI document check not run (old registration) — manual check')}</p>`;
  return `<p><b>${aiBadge(a.overall)}</b>${a.checkedAt ? ` <span class="muted">(${fmtDate(a.checkedAt)})</span>` : ''}</p>` +
    entries.map(([k, v]) => {
      const e = v.extracted && typeof v.extracted === 'object' ? v.extracted : {};
      const bits = [e.name && L('பெயர்: ', 'name: ') + e.name, e.vehicleNo && L('வாகன எண்: ', 'vehicle: ') + e.vehicleNo, e.docNo && L('எண்: ', 'no: ') + e.docNo, e.expiry && L('காலாவதி: ', 'expiry: ') + e.expiry].filter(Boolean).join(' · ');
      return `<p>${aiBadge(v.verdict)} <b>${docLabel(k)}</b>${bits ? '<br><span class="muted">' + esc(bits) + '</span>' : ''}</p>`;
    }).join('');
}

// final31 SOS: tap = immediate 112 option, NO password, NO confirm.
// Admin alert + location go in background; WhatsApp/SMS share to Admin
// phone from authenticated /api/sos-contact only (final59).
function sosAdminPhone() { return ''; } // never from public settings; authenticated /api/sos-contact only
// final59 M10 Indian mobile validation/normalization (Admin SOS/WhatsApp)
const validIndianMobile = v => { const d = String(v ?? '').replace(/[^\d]/g, '');
  const core = d.length === 12 && d.startsWith('91') ? d.slice(2) : d.length === 11 && d.startsWith('0') ? d.slice(1) : d;
  return /^[6-9]\d{9}$/.test(core) ? core : ''; };
function sosTap(b, by) {
  ensureAudio(); if (navigator.vibrate) navigator.vibrate([300, 100, 300]);
  const sosCap = ytSessionCapture(by); // final68: SOS of A never sends/shows under B
  const sosStill = () => ytSessionStill(by, sosCap);
  let phone = sosAdminPhone();
  // final37/57: SOS phone is not public; fetch with login session, keep
  // it ONLY in this closure (never settings/DOM href), 112 shows instantly
  api('/api/sos-contact', { timeoutMs: 4000 }, by).then(r => { if (r && sosStill()) { const core = validIndianMobile(r.sosPhone) || validIndianMobile(r.whatsappPhone); if (core) phone = '91' + core; const sh = document.querySelector('#sosShare'); if (sh) { sh.innerHTML = shareHtml(); wireShare(sh); } } }).catch(() => {});
  let pos = (typeof myPos !== 'undefined' && myPos && myPos.lat) ? { lat: myPos.lat, lng: myPos.lng }
    : (b && b.pickupLat != null ? { lat: b.pickupLat, lng: b.pickupLng } : null);
  const shareText = () => {
    const loc = pos ? `https://maps.google.com/?q=${num(pos.lat)},${num(pos.lng)}` : (b ? b.pickup : '');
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
    if (!sosStill() || !m.isConnected) return; // final68
    const st = m.querySelector('#sosStatus');
    if (st) st.textContent = ok ? L('✅ அவசரச் செய்தி நிர்வாகிக்கு அனுப்பப்பட்டது', '✅ SOS sent to Admin')
      : L('⚠️ நிர்வாகிக்கு அனுப்ப முடியவில்லை — 112 அழையுங்கள்', '⚠️ Could not reach Admin — call 112');
    const sh = m.querySelector('#sosShare'); if (sh) { sh.innerHTML = shareHtml(); wireShare(sh); }
  };
  const send = () => { if (!sosStill()) return; // final68 never send A's SOS under B's session
    api('/api/sos', { body: { bookingId: b.id, by, lat: pos ? pos.lat : 0, lng: pos ? pos.lng : 0 } }, by)
    .then(() => done(true)).catch(() => done(false)); };
  if (navigator.geolocation) {
    let sent = false;
    const go = p => { if (sent) return; sent = true; if (p) pos = p; send(); };
    setTimeout(() => go(null), 4000); // never wait long for GPS in emergency
    navigator.geolocation.getCurrentPosition(
      p => { if (!sosStill()) return; myPos = { lat: p.coords.latitude, lng: p.coords.longitude }; go(myPos); },
      () => go(null), { enableHighAccuracy: true, timeout: 4000, maximumAge: 30000 });
  } else send();
}
function showModal(html) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="card">${html}<button class="big" data-modal-ok onclick="this.closest('.modal').remove()">${L('சரி', 'OK')}</button></div>`;
  document.body.appendChild(m);
  return m;
}


// Customer online payment at trip end — button only when server says
// available (Razorpay + Route approved + driver bank linked). Else cash.
const payOnlineInFlight = new Set(); // booking ids with checkout open/starting
const payOnlineIdemKeys = {}; // booking id -> idempotency key for this attempt
const paidBookingIds = new Set(); // global paid set: every surface agrees
const payConfirmingIds = new Set(); // verify failed after payment: confirming, never pay again
const payConfirmingAt = {}; // booking id -> marked-at ms (stale expiry)
const payConfirmingOwner = {}; // final69 booking id -> account owner hash (shared phone)
const payIdemOwner = {}; // final69 booking id -> account owner hash for idempotency key
const payOwnerNow = () => { try { return ytBoundCacheOwner('customer'); } catch { return ''; } };
const payOwnerMine = owner => !owner || owner === payOwnerNow(); // legacy unbound = adopt
const payConfirmingHas = id => payConfirmingIds.has(String(id)) && payOwnerMine(payConfirmingOwner[String(id)]);
const PAY_CONFIRMING_STALE_MS = 72 * 3600 * 1000; // server/webhook resolves long before this
const PAY_TERMINAL = ['failed', 'cancelled', 'canceled', 'refunded', 'expired', 'stale', 'void', 'voided', 'abandoned', 'timeout', 'rejected'];
// Confirming ids + idempotency keys persist across reloads until the
// server resolves them (paid / terminal / stale). A reload can never
// turn a confirming payment back into a fresh Pay button.
function payPersistSave() { try {
  // final69 entries carry their account owner: account B on a shared
  // phone neither sees nor is blocked by account A's confirming trip,
  // and A's entry is preserved (never deleted on logout) for A's return.
  const map = {}; payConfirmingIds.forEach(id => { map[id] = { at: payConfirmingAt[id] || Date.now(), owner: payConfirmingOwner[id] || payOwnerNow() }; });
  store.set('yt_pay_confirming', JSON.stringify(map));
  const idem = {}; for (const id of Object.keys(payOnlineIdemKeys)) idem[id] = { key: payOnlineIdemKeys[id], owner: payIdemOwner[id] || payOwnerNow() };
  store.set('yt_pay_idem', JSON.stringify(idem));
} catch {} }
function payPersistLoad() { try {
  const raw = JSON.parse(store.get('yt_pay_confirming') || '[]') || [];
  const entries = Array.isArray(raw) ? raw.map(id => [String(id), Date.now(), '']) // legacy list: age from upgrade
    : Object.entries(raw).map(([id, v]) => [String(id),
        Number(v && typeof v === 'object' ? v.at : v) || Date.now(),
        String((v && typeof v === 'object' && v.owner) || '')]);
  for (const [id, at, owner] of entries) {
    if (Date.now() - at > PAY_CONFIRMING_STALE_MS) continue; // stale: drop
    payConfirmingIds.add(id); payConfirmingAt[id] = at; payConfirmingOwner[id] = owner;
  }
  const idemRaw = JSON.parse(store.get('yt_pay_idem') || '{}') || {};
  for (const [id, v] of Object.entries(idemRaw)) {
    if (v && typeof v === 'object') { payOnlineIdemKeys[id] = v.key; payIdemOwner[id] = String(v.owner || ''); }
    else { payOnlineIdemKeys[id] = v; payIdemOwner[id] = ''; } // legacy plain key
  }
  // Idempotency keys for stale-dropped confirming ids go too; keys for
  // live confirmin
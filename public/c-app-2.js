"2.7"/><path d="M9 19 Q19 14 29 19 L28 25 L10 25 Z" fill="#111"/><rect x="10" y="26" width="18" height="11" rx="3" fill="#fff" stroke="#111" stroke-width="1.6"/><path d="M10 39 L28 39 L29 46 Q19 50 9 46 Z" fill="#111"/><circle cx="11" cy="7" r="2.7" fill="#fff" stroke="#111"/><circle cx="27" cy="7" r="2.7" fill="#fff" stroke="#111"/><rect x="1" y="13" width="4.5" height="9" rx="2" fill="#111"/><rect x="32.5" y="13" width="4.5" height="9" rx="2" fill="#111"/><rect x="1" y="36" width="4.5" height="9" rx="2" fill="#111"/><rect x="32.5" y="36" width="4.5" height="9" rx="2" fill="#111"/></svg>` };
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
  showModal(`<h3>${t('fare')}</h3><p><b>${tripType === 'drop' ? t('dropTaxi') : t('roundTrip')}</b></p><p>${km} km</p>
  ${tripType === 'drop' ? `<p>${L('ஒரு வழிப் பயணம் — மேலே காட்டும் கட்டணமே தோராயக் கட்டணம்', 'One-way trip — the fare shown above is the approximate charge')}</p>` : `<p>${L('முதல் 5 km', 'First 5 km')} ₹${settings.first5Fare}</p>`}
  <p>${L('காத்திருப்பு', 'Waiting')}: ₹${settings.waitingPerHour}/${L('மணி நேரம்', 'hour')}${tripType === 'drop' ? L(' (இலவச நேரம் இல்லை, முதல் மணி நேரத்திலிருந்தே கட்டணம்)', ' (no free hour, charged from the first hour)') : estKm > 50 ? L(' (முதல் 1 மணி நேரம் இலவசம் — 50 km-க்கு மேல்)', ' (first 1 hour free — over 50 km)') : L(' (50 km-க்குள் இலவச நேரம் இல்லை)', ' (no free hour within 50 km)')}</p>
  <p>${L('ஏறும் இடத்திற்கு வாகனம் வரும் தூரம்', 'Empty distance for the cab to reach pickup')}: ${L('முதல்', 'first')} ${settings.emptyFreeKm ?? 2} km ${L('இலவசம், அதற்கு மேல்', 'free, beyond that')} ₹${settings.emptyRate ?? 10}/km ${L('கூடுதல் (ஓட்டுநர் ஏற்றதும் சரியான கட்டணம் தெரியும்)', 'extra (exact charge shown once a driver accepts)')}</p>
  ${lastEstimate && lastEstimate.discount > 0 ? `<p class="offer-line">🎉 ${L('இன்றைய சலுகை', "Today's offer")} ${lastEstimate.offerPct}%: <s>₹${lastEstimate.grossFare}</s> − ₹${lastEstimate.discount} = <b>₹${lastEstimate.netFare}</b><br><span class="muted">${L('5 km-க்கு மேல் பயணங்களுக்குத் தானாகக் கிடைக்கும்; காத்திருப்புக் கட்டணத்திற்கும் இறுதி ரசீதில் தள்ளுபடி உண்டு.', 'Applied automatically on trips above 5 km; waiting charge is also discounted in the final bill.')}</span></p>` : settings.offerPct ? `<p class="offer-line">🎉 ${L('இன்றைய சலுகை', "Today's offer")} ${settings.offerPct}% ${L('தள்ளுபடி — 5 km-க்கு மேல் பயணங்களுக்குத் தானாகக் கிடைக்கும்.', 'discount — applied automatically on trips above 5 km.')}</p>` : ''}
  <p><b>${L('சுங்கம் / வாகன நிறுத்தக் கட்டணம் கூடுதல் — வாடிக்கையாளரே செலுத்த வேண்டும்', 'Toll / parking extra — payable by the customer')}</b></p><p class="muted">${odoOn() ? L('இறுதிக் கட்டணம் தூரமானிப்படி.', 'Final fare is by odometer.') : L('இறுதிக் கட்டணம் பயண தூரத்தின்படி.', 'Final fare is by trip distance.')}</p>`);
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
          if (trackBooking && trackBooking.id === b.id) { trackBooking.onlinePayment = b.onlinePayment; drawTrack(); }
        } catch (e) { if (msgEl) msgEl.textContent = L('கட்டணம் முடிந்தது; சிறிது நேரத்தில் உறுதியாகும்.', 'Payment done; it will confirm shortly.'); }
      },
      modal: { ondismiss: () => {} },
    });
    rz.on('payment.failed', () => { if (msgEl) msgEl.textContent = L('கட்டணம் தோல்வி — மீண்டும் முயலுங்கள் அல்லது பணமாகச் செலுத்துங்கள்.', 'Payment failed — retry or pay cash.'); });
    rz.open();
  } catch (e) { if (msgEl) msgEl.textContent = e.message; else alert(e.message); }
}
const onlinePayHtml = b => b.onlinePayment?.status === 'paid'
  ? `<p><b>${L('✅ ஆன்லைனில் செலுத்தியாச்சு', '✅ Paid online')}</b></p>`
  : b.onlinePayment?.onlinePayAvailable
    ? `<button class="big" id="payOnlineBtn">⚡ ${L('ஆன்லைனில் செலுத்து', 'Pay online')} ₹${b.bill.total}</button><p class="muted" id="payOnlineMsg"></p>` : '';

// Trip-end thank-you popup (customer side only): shown ONCE per trip when
// the trip completes (live poll transition, or next app open within 24h).
// Seen booking ids are kept in localStorage so it never repeats.
let thanksPopupFor = null;
let thanksPopupTimer = null;
function maybeShowTripThanks(b, force = false) {
  if (!b || b.status !== 'completed' || !b.bill || view !== 'book') return false;
  if (thanksPopupFor === b.id || document.querySelector('.thanks-popup')) return false;
  let seen = []; try { seen = JSON.parse(store.get('yt_thanks_seen') || '[]'); } catch {}
  if (!Array.isArray(seen)) seen = [];
  if (seen.includes(b.id)) return false;
  if (!force && b.completedAt && Date.now() - b.completedAt > 24 * 3600 * 1000) return false; // old trip: no popup
  seen.push(b.id); store.set('yt_thanks_seen', JSON.stringify(seen.slice(-50)));
  thanksPopupFor = b.id;
  const bill = b.bill;
  // Rotate 12 celebration designs every time (flower/heart/star/sun/moon/
  // lotus/butterfly/diya/balloon/crown/diamond/rainbow/fireworks).
  // The last design is remembered, so the same design never repeats back-to-back.
  const thanksDesigns = [
    { name: 'flower', center: '❤', ring: '', float: '✿' },
    { name: 'heart', center: '❤', ring: '♥', float: '♥' },
    { name: 'star', center: '★', ring: '★', float: '★' },
    { name: 'sun', center: '☀', ring: '', float: '✦' },
    { name: 'moon', center: '☾', ring: '✦', float: '✦' },
    { name: 'lotus', center: '🪷', ring: '', float: '❀' },
    { name: 'butterfly', center: '🦋', ring: '🦋', float: '✿' },
    { name: 'diya', center: '🪔', ring: '✦', float: '✦' },
    { name: 'balloon', center: '🎈', ring: '●', float: '●' },
    { name: 'crown', center: '♛', ring: '◆', float: '◆' },
    { name: 'diamond', center: '◆', ring: '◆', float: '✦' },
    { name: 'rainbow', center: '🌈', ring: '', float: '☁' },
    { name: 'fireworks', center: '✺', ring: '✺', float: '✦' },
  ];
  let lastDesign = -1; try { lastDesign = parseInt(store.get('yt_thanks_design'), 10); } catch {}
  const designIdx = Number.isFinite(lastDesign) && lastDesign >= 0
    ? (lastDesign + 1) % thanksDesigns.length
    : Math.floor(Math.random() * thanksDesigns.length);
  store.set('yt_thanks_design', String(designIdx));
  const design = thanksDesigns[designIdx];
  const ring = Array.from({ length: 12 }, (_, i) => `<span class="thanks-ray" style="--i:${i}">${design.ring}</span>`).join('');
  const floats = Array.from({ length: 14 }, (_, i) => `<span class="thanks-float" style="--i:${i}">${design.float}</span>`).join('');
  const modal = showModal(`<div class="thanks-popup thanks-${design.name}" data-design="${design.name}">
    <div class="thanks-bg" aria-hidden="true">${floats}</div>
    <div class="thanks-hero" aria-hidden="true"><div class="thanks-ring">${ring}</div><div class="thanks-center">${design.center}</div></div>
    <h3>${L('YT Cabs-ஐ தேர்ந்தெடுத்ததற்கு நன்றி!', 'Thank you for choosing YT Cabs!')}</h3>
    <p class="thanks-sub">${L('உங்கள் பயணம் இனிதாக அமைந்தது என்று நம்புகிறோம்.', 'We hope you had a pleasant trip.')}</p>
    <p class="muted">${esc(b.pickup)} → ${esc(b.drop)}${b.driver ? `<br>🧑‍✈️ ${esc(b.driver.name)} · ${esc(b.driver.vehicleNo || '')}` : ''}</p>
    <p class="bill-total">₹${bill.total}</p>
    <div class="kv"><span>${bill.km} km · ${L('கட்டணம்', 'Fare')}</span><b>₹${bill.distanceFare}</b></div>
    ${bill.waitingCharge ? `<div class="kv"><span>${L('காத்திருப்பு', 'Waiting')}</span><b>₹${bill.waitingCharge}</b></div>` : ''}
    ${bill.emptyCharge ? `<div class="kv"><span>${L('கூடுதல் தூரம்', 'Empty')}</span><b>₹${bill.emptyCharge}</b></div>` : ''}
    ${bill.toll ? `<div class="kv"><span>${L('சுங்கம்', 'Toll')}</span><b>₹${bill.toll}</b></div>` : ''}
    ${bill.parking ? `<div class="kv"><span>${L('நிறுத்தம்', 'Parking')}</span><b>₹${bill.parking}</b></div>` : ''}
    ${bill.discount > 0 ? `<div class="kv"><span>🎉 ${L('இன்றைய சலுகை', "Today's offer")} ${bill.offerPct}%</span><b>−₹${bill.discount}</b></div>` : ''}
    ${onlinePayHtml(b)}
    <button class="ghost thanks-bill" id="thanksBill">🧾 ${t('bill')}</button>
    <p class="thanks-rate">${L('ஓட்டுநருக்கு மதிப்பீடு கொடுங்கள்', 'Rate your driver')}</p>
    <div class="stars" id="thanksStars">${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" class="${b.rating >= n ? 'on' : ''}">★</button>`).join('')}</div>
    <p class="muted" id="thanksMsg">${b.rating ? L('⭐ மதிப்பீட்டிற்கு நன்றி!', '⭐ Thanks for rating!') : ''}</p>
    <p class="muted" id="thanksAutoClose">${L('5 வினாடிகளில் தானாக மூடும்', 'Closes automatically in 5 seconds')}</p>
  </div>`);
  const thanksCard = modal.querySelector('.card'); if (thanksCard) thanksCard.classList.add('thanks-card', 'thanks-card-' + design.name);
  // Auto-close after 5s only if untouched. Any interaction — rating stars,
  // bill button, or a tap anywhere on the popup — cancels the timer and
  // keeps it open until the customer taps OK.
  const keepThanksPopupOpen = () => {
    if (thanksPopupTimer) { clearTimeout(thanksPopupTimer); thanksPopupTimer = null; }
    const hint = $('#thanksAutoClose'); if (hint) hint.remove();
  };
  if (thanksPopupTimer) clearTimeout(thanksPopupTimer);
  thanksPopupTimer = setTimeout(() => { thanksPopupTimer = null; modal.remove(); }, 5000);
  modal.addEventListener('pointerdown', keepThanksPopupOpen);
  const bb = $('#thanksBill'); if (bb) bb.onclick = () => { keepThanksPopupOpen(); downloadBill(b); };
  const pb = $('#payOnlineBtn'); if (pb) pb.onclick = () => { keepThanksPopupOpen(); payTripOnline(b, $('#payOn
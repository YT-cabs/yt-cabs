ize(true);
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
  showModal(`<h3>${t('fare')}</h3><p><b>${tripType === 'drop' ? t('dropTaxi') : t('roundTrip')}</b></p><p>${km} km</p>
  ${tripType === 'drop' ? `<p>${L('ஒரு வழிப் பயணம் — மேலே காட்டும் கட்டணமே தோராயக் கட்டணம்', 'One-way trip — the fare shown above is the approximate charge')}</p>` : `<p>${L('முதல் 5 km', 'First 5 km')} ₹${settings.first5Fare}</p>`}
  <p>${L('காத்திருப்பு', 'Waiting')}: ₹${settings.waitingPerHour}/${L('மணி நேரம்', 'hour')}${tripType === 'drop' ? L(' (இலவச நேரம் இல்லை, முதல் மணி நேரத்திலிருந்தே கட்டணம்)', ' (no free hour, charged from the first hour)') : estKm > 50 ? L(' (முதல் 1 மணி நேரம் இலவசம் — 50 km-க்கு மேல்)', ' (first 1 hour free — over 50 km)') : L(' (50 km-க்குள் இலவச நேரம் இல்லை)', ' (no free hour within 50 km)')}</p>
  <p>${L('ஏறும் இடத்திற்கு வாகனம் வரும் தூரம்', 'Empty distance for the cab to reach pickup')}: ${L('முதல்', 'first')} ${settings.emptyFreeKm ?? 2} km ${L('இலவசம், அதற்கு மேல்', 'free, beyond that')} ${L('கூடுதல் கட்டணம் (ஓட்டுநர் ஏற்றதும் சரியான கட்டணம் தெரியும்)', 'extra charge applies (exact charge shown once a driver accepts)')}</p>
  
  <p><b>${L('சுங்கம் / வாகன நிறுத்தக் கட்டணம் கூடுதல் — வாடிக்கையாளரே செலுத்த வேண்டும்', 'Toll / parking extra — payable by the customer')}</b></p><p class="muted">${L('இறுதிக் கட்டணம் GPS பயண தூரத்தின்படி.', 'Final fare is by GPS trip distance.')}</p>`);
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

// final31 SOS: tap = immediate 112 option, NO password, NO confirm.
// Admin alert + location go in background; WhatsApp/SMS share to Admin
// phone (settings sosPhone/whatsappPhone) when set.
function sosAdminPhone() {
  let d = String(settings.sosPhone || settings.whatsappPhone || '').replace(/\D/g, '');
  if (d.length === 10) d = '91' + d;
  return d.length >= 11 ? d : '';
}
function sosTap(b, by) {
  ensureAudio(); if (navigator.vibrate) navigator.vibrate([300, 100, 300]);
  let phone = sosAdminPhone();
  // final37: SOS phone is not public; fetch with login session, 112 shows instantly regardless
  api('/api/sos-contact', { timeoutMs: 4000 }, by).then(r => { if (r) { settings.sosPhone = r.sosPhone || settings.sosPhone; settings.whatsappPhone = r.whatsappPhone || settings.whatsappPhone; phone = sosAdminPhone(); const sh = document.querySelector('#sosShare'); if (sh) sh.innerHTML = shareHtml(); } }).catch(() => {});
  let pos = (typeof myPos !== 'undefined' && myPos && myPos.lat) ? { lat: myPos.lat, lng: myPos.lng }
    : (b && b.pickupLat != null ? { lat: b.pickupLat, lng: b.pickupLng } : null);
  const shareText = () => {
    const loc = pos ? `https://maps.google.com/?q=${pos.lat},${pos.lng}` : (b ? b.pickup : '');
    return encodeURIComponent(`🆘 YT Cabs SOS! ${by === 'driver' ? 'Driver' : 'Customer'} emergency. Trip ${b ? b.code || ('YT' + b.id) : ''} ${b ? b.pickup + ' -> ' + b.drop : ''} Location: ${loc}`);
  };
  const shareHtml = () => phone ? `
    <p><a href="https://wa.me/${phone}?text=${shareText()}" target="_blank" rel="noopener"><button class="big green">💬 WhatsApp ${L('இருப்பிடம் அனுப்பு', 'share location')}</button></a></p>
    <p><a href="sms:+${phone}?&body=${shareText()}"><button class="big">✉️ SMS ${L('இருப்பிடம் அனுப்பு', 'share location')}</button></a></p>
    <p><a href="tel:+${phone}"><button class="big">📞 ${L('நிர்வாகியை அழை', 'Call Admin')}</button></a></p>` : '';
  const m = showModal(`<h3>🆘 ${L('அவசரம்!', 'Emergency!')}</h3>
    <p id="sosStatus">${L('நிர்வாகிக்கு அவசரச் செய்தி அனுப்புகிறது…', 'Sending SOS to Admin…')}</p>
    <p><a href="tel:112"><button class="danger big">📞 112 ${L('காவல்துறை / அவசரம்', 'Police / Emergency')}</button></a></p>
    <div id="sosShare">${shareHtml()}</div>`);
  const done = ok => {
    const st = m.querySelector('#sosStatus');
    if (st) st.textContent = ok ? L('✅ அவசரச் செய்தி நிர்வாகிக்கு அனுப்பப்பட்டது', '✅ SOS sent to Admin')
      : L('⚠️ நிர்வாகிக்கு அனுப்ப முடியவில்லை — 112 அழையுங்கள்', '⚠️ Could not reach Admin — call 112');
    const sh = m.querySelector('#sosShare'); if (sh) sh.innerHTML = shareHtml();
  };
  const send = () => api('/api/sos', { body: { bookingId: b.id, by, lat: pos ? pos.lat : 0, lng: pos ? pos.lng : 0 } }, by)
    .then(() => done(true)).catch(() => done(false));
  if (navigator.geolocation) {
    let sent = false;
    const go = p => { if (sent) return; sent = true; if (p) pos = p; send(); };
    setTimeout(() => go(null), 4000); // never wait long for GPS in emergency
    navigator.geolocation.getCurrentPosition(
      p => { myPos = { lat: p.coords.latitude, lng: p.coords.longitude }; go(myPos); },
      () => go(null), { enableHighAccuracy: true, timeout: 4000, maximumAge: 30000 });
  } else send();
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
      key: o.keyId, amount: o.amountPaise || o.amount, currency: o.currency || 'INR', name: 'YT Cabs', description: o.description, order_id: o.orderId,
      prefill: { name: b.name || '', contact: b.phone || '' }, theme: { color: '#111111' },
      method: { upi: true, card: true, netbanking: true, wallet: true },
      config: { display: { blocks: { banks: { name: 'Pay using UPI / Card / Netbanking / Wallet', instruments: [{ method: 'upi' }, { method: 'card' }, { method: 'netbanking' }, { method: 'wallet' }] } }, sequence: ['block.banks'], preferences: { show_default_blocks: false } } },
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
    ? `<p><b>${L('கட்டணம் செலுத்துங்க', 'Pay')}</b></p><button class="big" id="payOnlineBtn">⚡ ${L('Pay Online UPI', 'Pay Online UPI')} ₹${b.bill.total}</button><p class="muted">${L('அல்லது Cash-ஆ ஓட்டுநரிடம் செலுத்துங்க', 'or pay Cash to driver')}</p><p class="muted" id="payOnlineMsg"></p>` : '';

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
  const pb = $('#payOnlineBtn'); if (pb) pb.onclick = () => { keepThanksPopupOpen(); payTripOnline(b, $('#payOnlineMsg')); };
  document.querySelectorAll('#thanksStars button').forEach(st => st.onclick = async () => {
    keepThanksPopupOpen();
    try {
      await api('/api/rate', { body: { bookingId: b.id, code: b.code, stars: +st.dataset.n } }, 'customer');
      b.rating = +st.dataset.n;
      if (trackBooking && trackBooking.id === b.id) { trackBooking.rating = b.rating; drawTrack(); }
      document.querySelectorAll('#thanksStars button').forEach(x => x.classList.toggle('on', +x.dataset.n <= b.rating));
      const m = $('#thanksMsg'); if (m) m.textContent = L('⭐ மதிப்பீட்டிற்கு நன்றி!', '⭐ Thanks for rating!');
    } catch (e) { const m = $('#thanksMsg'); if (m) m.textContent = e.message; }
  });
  return true;
}

// ---------- Cloudflare Turnstile (optional bot check) ----------
// Only active when the server sends a site key via /api/public-settings
// (both TURNSTILE_SITE_KEY + TURNSTILE_SECRET_KEY set). No key = no widget,
// no script loaded, login/register behave exactly as before.
let turnstileScriptLoading = false;
function turnstileSlot(id) { return `<div class="cf-turnstile-slot" id="${id}" style="margin:8px 0"></div>`; }
function mountTurnstile() {
  const key = settings.turnstileSiteKey;
  if (!key) return;
  const slots = [...document.querySelectorAll('.cf-turnstile-slot')].filter(el => !el.dataset.rendered);
  if (!slots.length) return;
  const renderAll = () => {
    if (!window.turnstile) return;
    slots.forEach(el => {
      if (el.dataset.rendered || !document.body.contains(el)) return;
      el.dataset.rendered = '1';
      try {
        el.dataset.widgetId = window.turnstile.render(el, {
          sitekey: key, theme: 'auto', size: 'flexible',
          callback: tok => { el.dataset.token = tok; },
          'expired-callback': () => { el.dataset.token = ''; },
          'error-callback': () => { el.dataset.token = ''; },
        });
      } catch { el.dataset.rendered = ''; }
    });
  };
  if (window.turnstile) { renderAll(); return; }
  if (turnstileScriptLoading) { setTimeout(mountTurnstile, 600); return; }
  turnstileScriptLoading = true;
  const sc = document.createElement('script');
  sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  sc.async = true; sc.defer = true;
  sc.onload = () => { turnstileScriptLoading = false; renderAll(); };
  sc.onerror = () => { turnstileScriptLoading = false; };
  document.head.appendChild(sc);
}
function turnstileToken(id) {
  if (!settings.turnstileSiteKey) return '';
  const el = document.getElementById(id);
  if (!el) return '';
  if (el.dataset.token) return el.dataset.token;
  const hidden = el.querySelector('input[name="cf-turnstile-response"]');
  return
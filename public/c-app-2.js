', "Today's offer")} ${settings.offerPct}% ${L('தள்ளுபடி — 5 km-க்கு மேல் பயணங்களுக்குத் தானாகக் கிடைக்கும்.', 'discount — applied automatically on trips above 5 km.')}</p>` : ''}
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
    <h3>Thank you for choosing YT Cabs!</h3>
    <p class="thanks-sub">உங்கள் பயணம் இனிதாக அமைந்தது என்று நம்புகிறோம்.</p>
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
  return hidden ? hidden.value : '';
}
function resetTurnstile(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.dataset.token = '';
  try { if (window.turnstile && el.dataset.widgetId !== undefined) window.turnstile.reset(el.dataset.widgetId); } catch {}
}

// ---------- customer booking ----------
function custAuthForm() {
  return `<div class="card sheet"><div class="grab"></div>
    <h2 class="hero-title">${L('வணக்கம் 👋', 'Welcome 👋')}</h2>
    <p class="hero-sub">${L('முன்பதிவு செய்ய, வாகனத்தைப் பார்க்க, பழைய பயண ரசீது எடுக்க — முதலில் உள்நுழையுங்கள் அல்லது பதிவு செய்யுங்கள்.', 'Login or register first to book, track your cab and download old trip bills.')}</p>
    <div class="hero-chips" aria-hidden="true"><span>📍 ${L('நேரடி வாகன இடம்', 'Live cab location')}</span><span>🤖 ${L('AI பயண ஒதுக்கீடு', 'AI trip assign')}</span><span>🗣️ தமிழ் + English</span></div>
    <label>${t('name')} <span class="muted">(${L('புதியவர்களுக்கு', 'new users')})</span></label><input id="cname" autocomplete="name" placeholder="${L('உங்கள் பெயர்', 'Your name')}" value="${esc(store.get('yt_cust_name') || '')}">
    <label>${t('phone')}</label><input id="cphone" inputmode="tel" autocomplete="tel" placeholder="98XXXXXXXX" value="${esc(store.get('yt_cust_phone') || '')}">
    <label>${t('password')}</label><input id="cpass" type="password" autocomplete="current-password" placeholder="••••••">
    ${turnstileSlot('ts-cust')}
    <button class="big" id="clogin">${t('login')} →</button>
    <button class="big ghost" id="creg">${L('புதிய கணக்கு உருவாக்கு', 'Create new account')}</button>
    <p class="muted msg" id="authMsg"></p></div>`;
}
function wireCustAuth() {
  const custAuth = async path => {
    try {
      const r = await api(path, { body: { name: $('#cname').value, phone: $('#cphone').value, password: $('#cpass').value, turnstileToken: turnstileToken('ts-cust') } });
      saveToken('customer', r.token); store.set('yt_cust_name', cleanSaved(r.name) || $('#cname').value.trim()); store.set('yt_cust_phone', cleanSaved(r.phone) || $('#cphone').value.trim());
      view = 'book'; syncTabs(); renderBook();
    } catch (e) { resetTurnstile('ts-cust'); $('#authMsg').textContent = e.message; }
  };
  mountTurnstile();
  if ($('#clogin')) { $('#clogin').onclick = () => custAuth('/api/login-customer'); $('#creg').onclick = () => custAuth('/api/register-customer'); }
}
function renderBook() {
  const logged = token('customer');
  if (!logged) { // login/register first — no guest booking form
    app.innerHTML = `<div id="map" class="hero-map"></div>` + custAuthForm();
    initMap(myPos); wireCustAuth(); return;
  }
  const savedName = cleanSaved(store.get('yt_cust_name')), savedPhone = cleanSaved(store.get('yt_cust_phone'));
  app.innerHTML = `<div id="map" class="hero-map"></div><div class="card sheet"><div class="grab"></div>
    <div class="top-row"><button class="burger" id="custBurger" aria-label="Menu">☰</button>
    <div class="grow"><h2 class="hero-title">${L('எங்கே போக வேண்டும்?', 'Where to?')}</h2><p class="hero-sub">${L('கரூரில் நம்பகமான வாகனம் — உடனே முன்பதிவு செய்யுங்கள்', 'Reliable cabs in Karur — book in seconds')}</p>
    <div class="hero-chips" aria-hidden="true"><span>📍 ${L('நேரடி வாகன இடம்', 'Live cab location')}</span><span>🤖 ${L('AI பயண ஒதுக்கீடு', 'AI trip assign')}</span><span>🗣️ தமிழ் + English</span></div></div></div>
    <div class="card active-trip" id="activeBooking" hidden><h3>📍 ${L('உங்கள் வாகனம்', 'Your cab')}</h3><div id="trackOut"></div></div>
    <button class="big loc-btn" id="allowLoc">${t('allowLoc')}</button>
    <label>${L('பயண வகையைத் தேர்ந்தெடுங்கள்', 'Choose trip type')}</label>
    <div class="segmented"><button class="${tripType==='round'?'':'ghost'} tripTypeBtn" data-trip="round">${t('roundTrip')}</button><button class="${tripType==='drop'?'':'ghost'} tripTypeBtn" data-trip="drop" id="dropBtn">${t('dropTaxi')}</button></div>
    <p class="muted" id="tripTypeMsg">${L('ஒரு வழிப் பயணம்: 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும்.', 'Drop Taxi: only for trips over 50 km.')}</p>
    <label>${L('வாகன வகை', 'Vehicle category')}</label>
    <div class="segmented" id="catSeg">${(settings.categories || [{ id: 'sedan', name: 'Sedan', enabled: true }]).filter(c => c.enabled).map(c => `<button class="${vehicleCategory === c.id ? '' : 'ghost'} catBtn" data-cat="${c.id}">${carTypeLabel(c.name)}${c.first5Fare ? ` · 5km ₹${c.first5Fare}` : ''}</button>`).join('')}</div>
    <div class="route-box"><div class="route-row"><span class="dot pickup-dot"></span><div class="route-field"><label>${t('pickup')}</label><div class="place-wrap"><input id="pickup" placeholder="${L('கரூர் பேருந்து நிலையம்', 'Karur bus stand')}" autocomplete="off"><div class="place-suggest" id="pickupSuggest" hidden></div></div></div></div><div class="route-line"></div><div class="route-divider"></div><div class="route-row"><span class="dot drop-dot"></span><div class="route-field"><label>${t('drop')}</label><div class="place-wrap"><input id="drop" placeholder="${L('ஈரோடு', 'Erode')}" autocomplete="off"><div class="place-suggest" id="dropSuggest" hidden></div></div></div></div></div>
    <input id="name" type="hidden" value="${esc(savedName)}"><input id="phone" type="hidden" value="${esc(savedPhone)}">
    <label>${t('when')} <span class="muted">(${L('விருப்பம் — இப்போது என்றால் காலியாக விடுங்கள்', 'optional — leave empty for now')})</span></label><input id="when" type="datetime-local">
    <div class="fare-bar"><p class="fare" id="fareBox"></p></div>
    <button class="big yellow" id="bookBtn">🚕 ${t('book')}</button>
    <p class="muted msg" id="bookMsg"></p></div>
    <div class="drawer-wrap${custMenuOpen ? ' open' : ''}" id="custDrawer"><div class="drawer-backdrop" id="custBackdrop"></div>
    <aside class="drawer" aria-label="Menu">
      <div class="drawer-head"><span class="avatar" style="display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:900;background:var(--yellow)">${esc((savedName || 'Y').trim().charAt(0).toUpperCase())}</span>
      <div class="grow"><b>${esc(savedName)}</b><span class="muted">${esc(savedPhone)}</span></div>
      <button class="drawer-close" id="custDrawerClose" aria-label="Close">✕</button></div>
      <div class="menu-label">${L('என் பயணங்கள் / பழைய ரசீதுகள்', 'My trips / old bills')}</div>
      <div id="myTrips"><p class="muted">…</p></div>
      <div class="menu-label">${L('கணக்கு', 'Account')}</div>
      <div class="menu-actions"><button class="ghost" id="logout">🚪 ${t('logout')}</button></div>
    </aside></div>`;
  initMap(myPos);
  loadMyTrips();
  { const draft = bookingDraftLoad(); // restore saved draft once, clearly NOT booked
    if (draft && !draftRestored) { draftRestored = true;
      if (draft.pickup) $('#pickup').value = draft.pickup;
      if (draft.drop) $('#drop').value = draft.drop;
      if (draft.when) $('#when').value = draft.when;
      if (draft.vehicleCategory) vehicleCategory = draft.vehicleCategory;
      pickupPos = draft.pickupPos || pickupPos; dropPos = draft.dropPos || dropPos; estKm = draft.estKm || estKm;
      if (draft.pickup || draft.drop) $('#bookMsg').innerHTML = L('📝 சேமித்த விவரம் வந்தது — இது இன்ன
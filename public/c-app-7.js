!Array.isArray(cur)) cur = [];
    if (!cur.includes(b.id)) cur.push(b.id);
    store.set('yt_thanks_seen', JSON.stringify(cur.slice(-50)));
  };
  const dismissThanks = () => {
    if (thanksPopupTimer) { clearTimeout(thanksPopupTimer); thanksPopupTimer = null; }
    markThanksSeen(); // dismissed (or paid then dismissed): never show again
    if (thanksPopupFor === b.id) thanksPopupFor = null;
    modal.remove();
  };
  modal.__ytOnDismiss = dismissThanks; // Android Back closes via this
  const okBtn = modal.querySelector('[data-modal-ok]');
  if (okBtn) { okBtn.removeAttribute('onclick'); okBtn.onclick = dismissThanks; }
  const keepThanksPopupOpen = () => {
    if (!isTripPaid(b)) return; // unpaid: no timer to cancel, stays open
    if (thanksPopupTimer) { clearTimeout(thanksPopupTimer); thanksPopupTimer = null; }
    const hint = $('#thanksAutoClose'); if (hint) hint.remove();
  };
  if (thanksPopupTimer) clearTimeout(thanksPopupTimer);
  const thanksHint = $('#thanksAutoClose');
  if (isTripPaid(b)) {
    markThanksSeen();
    thanksPopupTimer = setTimeout(dismissThanks, 5000);
  } else if (thanksHint) {
    // unpaid: NO auto-close, whether online pay is offered or cash-only
    thanksHint.textContent = payConfirmingHas(b.id) ? L('⏳ கட்டணம் உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள்.', '⏳ Payment is confirming — do not pay again.') : b.onlinePayment?.onlinePayAvailable
      ? L('ஆன்லைனில் அல்லது பணமாகச் செலுத்திய பிறகு சரி அழுத்துங்கள். என் பயணங்களிலும் செலுத்தலாம்', 'Pay Online or Cash — tap OK after paying. Also available in My Trips')
      : L('ஓட்டுநரிடம் பணமாகச் செலுத்துங்கள் — செலுத்திய பிறகு சரி அழுத்துங்கள்', 'Please pay cash to the driver — tap OK after paying');
  }
  modal.addEventListener('pointerdown', keepThanksPopupOpen);
  const bb = $('#thanksBill'); if (bb) bb.onclick = () => { keepThanksPopupOpen(); downloadBill(b, 'customer'); };
  const pb = $('#payOnlineBtn'); if (pb) pb.onclick = () => { payTripOnline(b, $('#payOnlineMsg'), pb, () => {
    markThanksSeen(); // paid: seen now, popup may auto-close
    const h = $('#thanksAutoClose'); if (h) h.textContent = L('5 வினாடிகளில் தானாக மூடும்', 'Closes automatically in 5 seconds');
    if (thanksPopupTimer) clearTimeout(thanksPopupTimer);
    thanksPopupTimer = setTimeout(dismissThanks, 5000);
  }); };
  document.querySelectorAll('#thanksStars button').forEach(st => st.onclick = async () => {
    keepThanksPopupOpen();
    const rateCap = ytSessionCapture('customer'); // final68
    try {
      await api('/api/rate', { body: { bookingId: b.id, code: b.code, stars: +st.dataset.n } }, 'customer');
      if (!ytSessionStill('customer', rateCap)) return; // no redraw/msg under next account
      b.rating = +st.dataset.n;
      if (trackBooking && trackBooking.id === b.id) { trackBooking.rating = b.rating; drawTrack(); }
      document.querySelectorAll('#thanksStars button').forEach(x => x.classList.toggle('on', +x.dataset.n <= b.rating));
      const m = $('#thanksMsg'); if (m) m.textContent = L('⭐ மதிப்பீட்டிற்கு நன்றி!', '⭐ Thanks for rating!');
    } catch (e) { if (!ytSessionStill('customer', rateCap)) return; const m = $('#thanksMsg'); if (m) m.textContent = e.message; }
  });
  return true;
}

// ---------- Cloudflare Turnstile (optional bot check) ----------
// Only active when the server sends a site key via /api/public-settings
// (both TURNSTILE_SITE_KEY + TURNSTILE_SECRET_KEY set). No key = no widget,
// no script loaded, login/register behave exactly as before.
let turnstileScriptLoading = false;
function turnstileSlot(id) { return `<div class="cf-turnstile-slot" id="${idAttr(id)}" style="margin:8px 0"></div>`; }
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
  sc.async = true; sc.defer = true; sc.crossOrigin = 'anonymous'; sc.referrerPolicy = 'strict-origin-when-cross-origin'; // rolling script: no SRI, CSP pins origin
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
    if (path.includes('register') && newPasswordBad($('#cpass').value, 6)) { $('#authMsg').textContent = newPasswordMsg(6); return; } // final57
    const formEl = $('#clogin'), enteredPhone = $('#cphone').value.trim(); // final68
    // final69: both auth buttons disabled while pending (double-tap /
    // login+register race), session captured so a logout/switch in
    // another tab during the await drops this login instead of
    // clobbering the newer session.
    const authBtns = [$('#clogin'), $('#creg')].filter(Boolean);
    if (authBtns.some(b => b.disabled)) return;
    authBtns.forEach(b => { b.disabled = true; });
    const loginCap = { gen: ytSessionGen.customer || 0, sig: ytSessionSig('customer') };
    const loginStill = () => (ytSessionGen.customer || 0) === loginCap.gen && ytSessionSig('customer') === loginCap.sig;
    try {
      const r = await api(path, { body: { name: $('#cname').value.trim(), phone: enteredPhone, password: $('#cpass').value, turnstileToken: turnstileToken('ts-cust') } });
      if (!formEl || !formEl.isConnected || !loginStill()) { delete r.token; return; } // switched/logged out meanwhile: never save this login over B
      if (claimPendingOf(r)) { $('#authMsg').textContent = claimPendingMsg(); return; } // not logged in
      if (!saveToken('customer', r.token, r.role, true, cleanSaved(r.phone) || enteredPhone)) { delete r.token; $('#authMsg').textContent = L('உள்நுழைய முடியவில்லை — மீண்டும் முயலுங்கள்.', 'Login failed — please try again.'); return; } delete r.token; /* final59 web discards bearer (cookie-only) */ store.set('yt_cust_name', cleanSaved(r.name) || ''); store.set('yt_cust_phone', cleanSaved(r.phone) || enteredPhone); try { if (ytTabSigs) ytTabSigs.customer = ytSessionSig('customer'); } catch {}
      view = 'book'; syncTabs(); renderBook(); robotWelcome('customer', cleanSaved(r.name) || store.get('yt_cust_name'));
    } catch (e) { if (!formEl || !formEl.isConnected || !loginStill()) return; resetTurnstile('ts-cust'); const am = $('#authMsg'); if (am) am.textContent = e.message; }
    finally { authBtns.forEach(b => { if (b.isConnected) b.disabled = false; }); }
  };
  mountTurnstile();
  if ($('#clogin')) { $('#clogin').onclick = () => custAuth('/api/login-customer'); $('#creg').onclick = () => custAuth('/api/register-customer'); }
}

// final32: Customer APK download card — WEBSITE Book page only, clearly
// ONE place only at the BOTTOM (final35). Inside any APK (ytAppMode) it never shows;
// in-app update banner handles updates there instead.
const customerApkCard = () => ytAppMode ? '' : `<div class="card sheet-static customer-apk-card" style="border:3px solid var(--yellow,#f5c518);text-align:center;margin-bottom:48px">
  <h3 class="card-title">📱 ${L('YT Cabs வாடிக்கையாளர் செயலி','YT Cabs Customer App')} v5.0</h3>
  <p class="muted">${L('வாடிக்கையாளர் செயலியை இங்கிருந்து பதிவிறக்கி நிறுவுங்கள். வேகமாக முன்பதிவு செய்யலாம்.','Download and install the Customer App here for faster booking.')}</p>
  <a href="/downloads/yt-cabs-customer.apk" download="yt-cabs-customer.apk"><button type="button" class="big yellow">⬇️ ${L('வாடிக்கையாளர் செயலியைப் பதிவிறக்கு','Download Customer App')} (v5.0)</button></a>
  <p class="muted">Android · v5.0 · ${L('வாடிக்கையாளர்களுக்கு மட்டும்','Customers only')}</p></div>`;
function syncTripTypeBtns() { // Drop/Round toggle always mirrors tripType
  document.querySelectorAll('.tripTypeBtn').forEach(x => { const on = x.dataset.trip === tripType;
    x.classList.toggle('ghost', !on); x.setAttribute('aria-pressed', String(on)); });
}
// BOOKING-VALIDATE-START (extracted by offline tests; keep self-contained)
// final64: same-place / zero-km trips and past date-times are blocked in
// the UI before any booking call. Returns '' or 'same' | 'past' | 'badwhen'.
function placeDistKm(a, b) {
  if (!a || !b) return null;
  const la = Number(a.lat), ln = Number(a.lng), lb = Number(b.lat), lo = Number(b.lng);
  if (![la, ln, lb, lo].every(Number.isFinite)) return null;
  const rad = x => x * Math.PI / 180;
  const h = Math.sin(rad(lb - la) / 2) ** 2 + Math.cos(rad(la)) * Math.cos(rad(lb)) * Math.sin(rad(lo - ln) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}
function bookingInputError(o) {
  const normPlace = v => String(v || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
  const p = normPlace(o && o.pickupText), d = normPlace(o && o.dropText);
  if (p && d && p === d) return 'same'; // identical pickup/drop label
  const dist = placeDistKm(o && o.pickupPos, o && o.dropPos);
  if (dist != null && dist < 0.1) return 'same'; // same spot (<100 m apart)
  if (o && o.estKm != null && !(Number(o.estKm) > 0.05)) return 'same'; // zero-km route
  const when = String((o && o.when) || '').trim();
  if (when) {
    const t = Date.parse(when);
    if (!Number.isFinite(t)) return 'badwhen';
    // 2-minute grace: picking the current minute must not read as past.
    if (t < Number(o.now || Date.now()) - 120000) return 'past';
  }
  return '';
}
// BOOKING-VALIDATE-END
function bookingInputMsg(code) {
  return code === 'same'
    ? L('📍 ஏறும் இடமும் இறங்கும் இடமும் ஒரே இடமாக இருக்கக் கூடாது — வேறு இறங்கும் இடத்தைத் தேர்ந்தெடுங்கள்.', '📍 Pickup and drop cannot be the same place — choose a different drop place.')
    : code === 'past'
    ? L('🕐 கடந்த தேதி/நேரத்திற்கு முன்பதிவு செய்ய முடியாது — இப்போது என்றால் காலியாக விடுங்கள், அல்லது வரும் நேரத்தைப் போடுங்கள்.', '🕐 Cannot book for a past date/time — leave it empty for now, or choose a future time.')
    : L('🕐 தேதி/நேரம் சரியில்லை — மீண்டும் தேர்ந்தெடுங்கள்.', '🕐 Date/time is not valid — please choose it again.');
}
function renderBook() {
  const logged = token('customer');
  if (!logged) { // login/register first — no guest booking form
    app.innerHTML = `<div id="map" class="hero-map"></div>` + custAuthForm() + customerApkCard();
    initMap(myPos); wireCustAuth(); return;
  }
  const savedName = cleanSaved(store.get('yt_cust_name')), savedPhone = cleanSaved(store.get('yt_cust_phone'));
  // Draft restore on EVERY Book render (tab switch away/back included),
  // applied before the template so the Drop/Round toggle and vehicle
  // category render in sync with the restored values. No draft = no
  // stale coords survive into an empty form.
  const draft = bookingDraftLoad();
  if (draft) {
    if (draft.tripType === 'drop' || draft.tripType === 'round') tripType = draft.tripType;
    if (catId(draft.vehicleCategory)) vehicleCategory = catId(draft.vehicleCategory);
    pickupPos = (draft.pickup && validDraftPos(draft.pickupPos)) ? draft.pickupPos : null;
    pickupPosText = pickupPos ? draft.pickup.trim() : '';
    dropPos = (draft.drop && validDraftPos(draft.dropPos)) ? draft.dropPos : null;
    dropPosText = dropPos ? draft.drop.trim() : '';
  } else { pickupPos = null; dropPos = null; pickupPosText = ''; dropPosText = ''; }
  estKm = null; routeApprox = false; // estimate always recomputed, never restored
  app.innerHTML = `<div id="map" class="hero-map"></div>` + `<div class="card sheet"><div class="grab"></div>
    <div class="top-row"><button class="burger" id="custBurger" aria-label="${L('பட்டியல்', 'Menu')}">☰</button>
    <div class="grow"><h2 class="hero-title">${L('எங்கே போக வேண்டும்?', 'Where to?')}</h2><p class="hero-sub">${L('கரூரில் நம்பகமான வாகனம் — உடனே முன்பதிவு செய்யுங்கள்', 'Reliable cabs in Karur — book in seconds')}</p>
    <div class="hero-chips" aria-hidden="true"><span>📍 ${L('நேரடி வாகன இடம்', 'Live cab location')}</span><span>🤖 ${L('AI பயண ஒதுக்கீடு', 'AI trip assign')}</span><span>🗣️ தமிழ் + English</span></div></div></div>
    <div class="card active-trip" id="activeBooking" hidden><h3>📍 ${L('உங்கள் வாகனம்', 'Your cab')}</h3><div id="trackOut"></div></div>
    <button class="big loc-btn" id="allowLoc">${t('allowLoc')}</button>
    <label>${L('பயண வகையைத் தேர்ந்தெடுங்கள்', 'Choose trip type')}</label>
    <div class="segmented"><button class="${tripType==='round'?'':'ghost'} tripTypeBtn" data-trip="round" aria-pressed="${tripType==='round'}">${t('roundTrip')}</button><button class="${tripType==='drop'?'':'ghost'} tripTypeBtn" data-trip="drop" id="dropBtn" aria-pressed="${tripType==='drop'}">${t('dropTaxi')}</button></div>
    <p class="muted" id="tripTypeMsg">${L('ஒரு வழிப் பயணம்: 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும்.', 'Drop Taxi: only for trips over 50 km.')}</p>
    <div class="route-box"><div class="route-row"><span class="dot pickup-dot"></span><div class="route-field"><label>${t('pickup')}</label><div class="place-wrap"><input id="pickup" placeholder="${L('கரூர் பேருந்து நிலையம்', 'Karur bus stand')}" autocomplete="off"><div class="place-suggest" id="pickupSuggest" hidden></div></div></div></div><div class="route-line"></div><div class="route-divider"></div><div class="route-row"><span class="dot drop-dot"></span><div class="route-field"><label>${t('drop')}</label><div class="place-wrap"><input id="drop" placeholder="${L('ஈரோடு', 'Erode')}" autocomplete="off"><div class="place-suggest" id="dropSuggest" hidden></div></div></div></div></div>
    <input id="name" type="hidden" value="${esc(savedName)}"><input id="phone" type="hidden" value="${esc(savedPhone)}">
    <label>${L('வாகன வகை — இந்தத் தூரத்திற்கான கட்டணம்', 'Vehicle category — fare for this distance')}</label>
    <div id="catSeg" class="cat-cards"></div>
    <label>${t('when')} <span class="muted">(${L('விருப்பம் — இப்போது என்றால் காலியாக விடுங்கள்', 'optional — leave empty for now')})</span></label><input id="when" type="datetime-local">
    <div class="fare-bar"><p class="fare" id="fareBox"></p></div>
    <button class="big yellow" id="bookBtn">🚕 ${t('book')}</button>
    <p class="muted msg" id="bookMsg"></p></div>` + customerApkCard() + `
    <div class="drawer-wrap${custMenuOpen ? ' open' : ''}" id="custDrawer"><div class="drawer-backdrop" id="custBackdrop"></div>
    <aside class="drawer" aria-label="${L('பட்டியல்', 'Menu')}">
      <div class="drawer-head">${safeImgSrc(custProfile?.photo) ? `<img class="avatar" src="${imgSrcAttr(custProfile.photo)}">` : `<span class="avatar" style="display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:900;background:var(--yellow)">${esc((savedName || 'Y').trim().charAt(0).toUpperCase())}</span>`}
      <div class="grow"><b>${esc(savedName)}</b><span class="muted">${esc(savedPhone)}</span></div>
      <button class="drawer-close" id="custDrawerClose" aria-label="${L('மூடு', 'Close')}">✕</button></div>
      <div class="menu-actions">
        <button type="button" class="ghost cust-menu-item" id="custMyTripsBtn" aria-expanded="${custMenuSection==='trips'}"><span class="menu-ico">🚖</span><span class="menu-label-text">${L('என் பயணங்கள்', 'My Trips')}</span> <i>›</i></button>
        <button type="button" class="ghost cust-menu-item" id="custProfileBtn" aria-expanded="${custMenuSection==='profile'}"><span class="menu-ico">👤</span><span class="menu-label-text">${L('சுயவிவரம் திருத்து', 'Edit profile')}</span> <i>›</i></button>
      </div>
      <section id="custPanelTrips"${custMenuSection==='trips'?'':' hidden'}>
        <button type="button" class="ghost cust-back">← ${L('பின்', 'Back')}</button>
        <h3><span class="menu-ico">🚖</span><span class="menu-label-text">${L('என் பயணங்கள்', 'My Trips')}</span></h3>
        <div id="myTrips"><p class="muted">…</p></div>
      </section>
      <section id="custPanelProfile"${custMenuSection==='profile'?'':' hidden'}>
        <button type="button" class="ghost cust-back">← ${L('பின்', 'Back')}</button>
        <h3><span class="menu-ico">👤</span><span class="menu-label-text">${L('சுயவிவரம் திருத்து', 'Edit profile')}</span></h3>
        <div id="custProfileBox"><p class="muted">…</p></div>
      </section>
      <div class="menu-label">${L('கணக்கு', 'Account')}</div>
      <div class="menu-actions"><button class="ghost" id="logout">🚪 ${t('logout')}</button></div>
    </aside></div>`;
  initMap(myPos);
  loadMyTrips();
  { // visually restore the draft into the fresh inputs (every render)
    if (draft) { draftRestored = true;
      if (draft.pickup) $('#pickup').value = draft.pickup;
      if (draft.drop) $('#drop').value = draft.drop;
      if (draft.when) $('#when').value = draft.when;
      if (draft.pickup || draft.drop) $('#bookMsg').textContent = L('📝 சேமித்த விவரம் வந்தது — இது இன்னும் முன்பதிவு ஆகவில்லை. இணையம் இருந்தால் முன்பதிவு அழுத்துங்கள்.',
        '📝 Saved draft restored — this is not booked yet. Tap Book when online.');
      if (draft.pickup && draft.drop) setTimeout(() => { try { updateFare(); } catch {} }, 0); // refresh estimate
    }
    syncTripTypeBtns(); // toggle class + aria-pressed match restored tripType
    { const whenEl = $('#when'); // final64 past date-times not selectable
      if (whenEl) { const n = new Date(); whenEl.min = new Date(n.getTime() - n.getTimezoneOffset() * 60000).toISOString(
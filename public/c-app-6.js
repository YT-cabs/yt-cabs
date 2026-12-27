g ids are always kept.
  for (const id of Object.keys(payOnlineIdemKeys))
    if (!payConfirmingIds.has(id) && entries.some(([eid]) => eid === id)) delete payOnlineIdemKeys[id];
} catch {} }
payPersistLoad();
function payConfirmingMark(id) { payConfirmingIds.add(String(id)); payConfirmingAt[String(id)] = Date.now(); payConfirmingOwner[String(id)] = payOwnerNow(); payPersistSave(); }
function payConfirmingClear(id) { payConfirmingIds.delete(String(id)); delete payConfirmingAt[String(id)]; delete payConfirmingOwner[String(id)]; delete payOnlineIdemKeys[String(id)]; delete payIdemOwner[String(id)]; payPersistSave(); }
// Reconcile against server truth: paid, terminal (failed/cancelled/
// refunded/expired/stale/…) or a stale confirming mark resolves;
// anything else keeps the confirming block.
function payConfirmingReconcile(b) {
  if (!b || b.id == null) return;
  if (payConfirmingIds.has(String(b.id)) && !payOwnerMine(payConfirmingOwner[String(b.id)])) return; // final69 another account's entry
  const st = String(b.onlinePayment?.status || '').toLowerCase();
  if (st === 'paid' || b.onlinePayment?.paid === true) { paidBookingIds.add(String(b.id)); payConfirmingClear(b.id); }
  else if (PAY_TERMINAL.includes(st) || ['cancelled', 'deleted'].includes(String(b.status || '').toLowerCase())) payConfirmingClear(b.id);
  else if (payConfirmingHas(b.id) && Date.now() - (payConfirmingAt[String(b.id)] || 0) > PAY_CONFIRMING_STALE_MS) payConfirmingClear(b.id); // stale
}
// A verify response that says paid/credited === false (or a non-paid
// status) is NOT a success: caller treats it as confirming, never paid.
const verifyPaidOk = v => !!v && v.paid !== false && v.credited !== false
  && !['pending', 'confirming', 'created', 'initiated', 'unpaid', ...PAY_TERMINAL]
    .includes(String(v.status || '').toLowerCase());
const isTripPaid = b => !!b && (b.onlinePayment?.status === 'paid' || paidBookingIds.has(String(b.id)));
const billTotalOk = b => Number.isFinite(Number(b?.bill?.total)) && Number(b.bill.total) > 0;
function refreshAfterPayment(b) { // final59 trips/detail/thanks/track all refresh
  try { if (trackBooking && String(trackBooking.id) === String(b.id)) { trackBooking.onlinePayment = b.onlinePayment; drawTrack(); } } catch {}
  try { const cp = document.querySelector('#ctdPay'); if (cp) { const m = cp.closest('.modal'); if (m) m.remove(); custTripDetail(b); } } catch {}
  try { if (view === 'book') loadMyTrips(); } catch {}
}
async function payTripOnline(b, msgEl, btnEl, onPaid) {
  if (!b || isTripPaid(b) || !billTotalOk(b)) return;
  if (payConfirmingHas(b.id)) { if (msgEl) msgEl.textContent = L('⏳ கட்டணம் உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள்.', '⏳ Payment is confirming — do not pay again.'); return; }
  const bid = String(b.id);
  if (payOnlineInFlight.has(bid)) return; // double-tap: one checkout only
  payOnlineInFlight.add(bid);
  if (!payOnlineIdemKeys[bid] || !payOwnerMine(payIdemOwner[bid])) { // final69 never reuse another account's key
    payOnlineIdemKeys[bid] = 'yt-pay-' + bid + '-' +
      (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2, 12));
    payIdemOwner[bid] = payOwnerNow();
  }
  const idempotencyKey = payOnlineIdemKeys[bid]; payPersistSave(); // key survives reload
  const payCap = ytSessionCapture('customer');
  window.__ytBusyPaymentBooking = true; // final59 bug-ai must not reload mid-payment
  const payBtns = () => [...document.querySelectorAll('#payOnlineBtn,#payOnlineBtnTrack,#ctdPay,.myPay[data-id="' + bid + '"]')];
  const setBtns = dis => { payBtns().forEach(x => { x.disabled = dis; }); if (btnEl) btnEl.disabled = dis; };
  let settled = false;
  const release = paid => {
    if (settled) return; settled = true;
    payOnlineInFlight.delete(bid);
    if (paid) { delete payOnlineIdemKeys[bid]; delete payIdemOwner[bid]; payPersistSave(); } // next trip/attempt gets a fresh key
    window.__ytBusyPaymentBooking = false;
    if (!paid) setBtns(false); // dismissed/failed: customer may retry (same key)
  };
  setBtns(true);
  try {
    const o = await api('/api/customer/razorpay-order', { body: { bookingId: b.id, code: b.code, idempotencyKey } }, 'customer');
    if (!ytSessionStill('customer', payCap)) { release(false); return; }
    if (!window.Razorpay) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://checkout.razorpay.com/v1/checkout.js'; sc.crossOrigin = 'anonymous'; sc.referrerPolicy = 'strict-origin-when-cross-origin'; sc.onload = res; sc.onerror = rej; /* Razorpay serves a rolling checkout.js: SRI would break payments, CSP pins the origin */ document.head.appendChild(sc); });
    if (!ytSessionStill('customer', payCap)) { release(false); return; } // final68 checkout never opens under next account
    const rz = new window.Razorpay({
      key: o.keyId, amount: o.amountPaise || o.amount, currency: o.currency || 'INR', name: 'YT Cabs', description: o.description, order_id: o.orderId,
      prefill: { name: b.name || '', contact: b.phone || '' }, theme: { color: '#111111' },
      method: { upi: true, card: true, netbanking: true, wallet: true },
      config: { display: { blocks: { banks: { name: 'Pay using UPI / Card / Netbanking / Wallet', instruments: [{ method: 'upi' }, { method: 'card' }, { method: 'netbanking' }, { method: 'wallet' }] } }, sequence: ['block.banks'], preferences: { show_default_blocks: false } } },
      handler: async resp => {
        try {
          const v = await api('/api/customer/razorpay-verify', { body: { ...resp, bookingId: b.id, idempotencyKey } }, 'customer');
          if (!verifyPaidOk(v)) throw new Error('confirming'); // paid:false -> confirming, not paid
          paidBookingIds.add(String(b.id)); payConfirmingClear(b.id);
          b.onlinePayment = { status: 'paid', method: 'online', amount: b.bill?.total, onlinePayAvailable: false };
          release(true);
          if (!ytSessionStill('customer', payCap)) return; // no redraw/thanks under a new session
          if (msgEl) msgEl.textContent = L('✅ கட்டணம் செலுத்தியாச்சு. நன்றி!', '✅ Paid online. Thank you!');
          refreshAfterPayment(b);
          if (onPaid) try { onPaid(); } catch {}
        } catch (e) { // verify-failure = confirming state, persisted, same key kept, buttons stay disabled
          payConfirmingMark(b.id); window.__ytBusyPaymentBooking = false;
          if (msgEl && ytSessionStill('customer', payCap)) msgEl.textContent = L('⏳ கட்டணம் முடிந்தது; உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள்.', '⏳ Payment done; confirming — do not pay again.');
          payOnlineInFlight.delete(String(b.id)); settled = true; setBtns(true);
          if (ytSessionStill('customer', payCap)) setTimeout(() => { try { if (ytSessionStill('customer', payCap)) loadMyTrips(); } catch {} }, 4000);
        }
      },
      modal: { ondismiss: () => release(false) },
    });
    rz.on('payment.failed', () => { if (msgEl && ytSessionStill('customer', payCap)) msgEl.textContent = L('கட்டணம் தோல்வி — மீண்டும் முயலுங்கள் அல்லது பணமாகச் செலுத்துங்கள்.', 'Payment failed — retry or pay cash.'); release(false); });
    rz.open();
  } catch (e) { release(false); if (!ytSessionStill('customer', payCap)) return; if (msgEl) msgEl.textContent = e.message; else alert(e.message); }
}
const onlinePayHtml = b => isTripPaid(b) // paid checked BEFORE onlinePayAvailable, total guarded
  ? `<p><b>${L('✅ ஆன்லைனில் செலுத்தியாச்சு', '✅ Paid online')}</b></p>`
  : payConfirmingHas(b.id) // final59 confirming renders everywhere, Pay never reappears
    ? `<p><b>${L('⏳ கட்டணம் உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள்.', '⏳ Payment is confirming — do not pay again.')}</b></p>`
    : (b.onlinePayment?.onlinePayAvailable && billTotalOk(b))
      ? `<p><b>${L('கட்டணம் செலுத்துங்க', 'Pay')}</b></p><button class="big" id="payOnlineBtn">⚡ ${L('ஆன்லைனில் UPI செலுத்து', 'Pay Online UPI')} ${money(b.bill.total)}</button><p class="muted">${L('அல்லது பணமாக ஓட்டுநரிடம் செலுத்துங்க', 'or pay Cash to driver')}</p><p class="muted" id="payOnlineMsg"></p>` : '';

// Trip-end thank-you popup (customer side only): shown ONCE per trip when
// the trip completes (live poll transition, or next app open within 24h).
// Seen booking ids are kept in localStorage so it never repeats.
let thanksPopupFor = null;
let thanksPopupTimer = null;
function maybeShowTripThanks(b, force = false) {
  if (!b || b.status !== 'completed' || !b.bill || view !== 'book' || !hasSession('customer')) return false;
  const myPhone = String(store.get('yt_cust_phone') || '').replace(/\D/g, '').slice(-10);
  const bPhone = String(b.phone || '').replace(/\D/g, '').slice(-10);
  if (myPhone && bPhone && myPhone !== bPhone) return false; // another account's trip: never thanks/cache
  if (thanksPopupFor === b.id || document.querySelector('.thanks-popup')) return false;
  let seen = []; try { seen = JSON.parse(store.get('yt_thanks_seen') || '[]'); } catch {}
  if (!Array.isArray(seen)) seen = [];
  if (seen.includes(b.id)) return false;
  if (!force && b.completedAt && Date.now() - b.completedAt > 24 * 3600 * 1000) return false; // old trip: no popup
  // final57: do NOT mark seen yet. Unpaid (cash / online unavailable /
  // online pending) popup must stay until dismissed or paid; only then
  // is it marked seen, so it can never vanish unpaid and never reappear.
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
  const ring = Array.from({ length: 12 }, (_, i) => `<span class="thanks-ray" style="--i:${num(i)}">${esc(design.ring)}</span>`).join('');
  const floats = Array.from({ length: 14 }, (_, i) => `<span class="thanks-float" style="--i:${num(i)}">${esc(design.float)}</span>`).join('');
  const modal = showModal(`<div class="thanks-popup thanks-${idAttr(design.name)}" data-design="${idAttr(design.name)}">
    <div class="thanks-bg" aria-hidden="true">${floats}</div>
    <div class="thanks-hero" aria-hidden="true"><div class="thanks-ring">${ring}</div><div class="thanks-center">${esc(design.center)}</div></div>
    <h3>${L('YT Cabs-ஐ தேர்ந்தெடுத்ததற்கு நன்றி!', 'Thank you for choosing YT Cabs!')}</h3>
    <p class="thanks-sub">${L('உங்கள் பயணம் இனிதாக அமைந்தது என்று நம்புகிறோம்.', 'We hope you had a pleasant trip.')}</p>
    <p class="muted">${esc(b.pickup)} → ${esc(b.drop)}${b.driver ? `<br>🧑‍✈️ ${esc(b.driver.name)} · ${esc(b.driver.vehicleNo || '')}` : ''}</p>
    <p class="bill-total">${money(bill.total)}</p>
    <div class="kv"><span>${num(bill.km)} km · ${L('கட்டணம்', 'Fare')}</span><b>${money(bill.distanceFare)}</b></div>
    ${bill.waitingCharge ? `<div class="kv"><span>${L('காத்திருப்பு', 'Waiting')}</span><b>${money(bill.waitingCharge)}</b></div>` : ''}
    ${bill.emptyCharge ? `<div class="kv"><span>${L('கூடுதல் தூரம்', 'Empty')}</span><b>${money(bill.emptyCharge)}</b></div>` : ''}
    ${bill.toll ? `<div class="kv"><span>${L('சுங்கம்', 'Toll')}</span><b>${money(bill.toll)}</b></div>` : ''}
    ${bill.parking ? `<div class="kv"><span>${L('நிறுத்தம்', 'Parking')}</span><b>${money(bill.parking)}</b></div>` : ''}
    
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
  const thanksCap = ytSessionCapture('customer');
  const markThanksSeen = () => {
    if (!ytSessionStill('customer', thanksCap)) return; // logout/switch: do not write seen-cache
    let cur = []; try { cur = JSON.parse(store.get('yt_thanks_seen') || '[]'); } catch {}
    if (!Array.isArray(cur)) cur = [];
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
    <label>${t('name')} <span class="muted">(${L('புதியவர்களுக்கு', 'new users')})
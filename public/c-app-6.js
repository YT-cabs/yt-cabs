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
const paidBookingIds = new Set(); // paid set: every surface agrees
const paidBookingOwner = {}; // final70 booking id -> account owner hash
const payConfirmingIds = new Set(); // verify failed after payment: confirming, never pay again
const payConfirmingAt = {}; // booking id -> marked-at ms (stale expiry)
const payConfirmingOwner = {}; // final69 booking id -> account owner hash (shared phone)
const payIdemOwner = {}; // final69 booking id -> account owner hash for idempotency key
const payOwnerNow = () => { try { return ytBoundCacheOwner('customer'); } catch { return ''; } };
// final70 strict account binding: an entry is mine ONLY when its owner
// hash equals the current account. Legacy unbound ('') entries are
// preserved but block/show for nobody until reconcile adopts them via
// a booking-phone match (below); a guest/logged-out owner never matches.
const payOwnerMine = owner => !!owner && !String(owner).startsWith('guest') && owner === payOwnerNow();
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
  const map = {}; payConfirmingIds.forEach(id => { map[id] = { at: payConfirmingAt[id] || Date.now(), owner: payConfirmingOwner[id] || '' }; }); // final70 never rebind another/legacy entry to whoever saves
  store.set('yt_pay_confirming', JSON.stringify(map));
  const idem = {}; for (const id of Object.keys(payOnlineIdemKeys)) idem[id] = { key: payOnlineIdemKeys[id], owner: payIdemOwner[id] || '' }; // final70 preserve owner as-is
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
  // live confirming ids are always kept.
  for (const id of Object.keys(payOnlineIdemKeys))
    if (!payConfirmingIds.has(id) && entries.some(([eid]) => eid === id)) delete payOnlineIdemKeys[id];
} catch {} }
payPersistLoad();
function payConfirmingMark(id, owner) { const k = String(id);
  // final70 owner captured when payment STARTED; never steal/rebind an
  // existing entry owned by another account (shared phone switch race).
  if (payConfirmingIds.has(k) && payConfirmingOwner[k] && owner && payConfirmingOwner[k] !== owner) return;
  payConfirmingIds.add(k); payConfirmingAt[k] = Date.now();
  payConfirmingOwner[k] = owner || payConfirmingOwner[k] || payOwnerNow(); payPersistSave(); }
function payConfirmingClear(id, owner) { const k = String(id);
  // final70 only the owning account (or an explicit captured owner from
  // the payment that just resolved) may clear an entry; another
  // account's confirming/idempotency state is never deleted here.
  const cur = payConfirmingOwner[k] || '';
  if (cur && owner && cur !== owner) return;
  if (cur && !owner && !payOwnerMine(cur)) return;
  payConfirmingIds.delete(k); delete payConfirmingAt[k]; delete payConfirmingOwner[k];
  if (!payIdemOwner[k] || !owner || payIdemOwner[k] === owner || payOwnerMine(payIdemOwner[k])) {
    delete payOnlineIdemKeys[k]; delete payIdemOwner[k]; }
  payPersistSave(); }
// Reconcile against server truth: paid, terminal (failed/cancelled/
// refunded/expired/stale/…) or a stale confirming mark resolves;
// anything else keeps the confirming block.
function payConfirmingReconcile(b) {
  if (!b || b.id == null) return;
  const k = String(b.id);
  if (payConfirmingIds.has(k) && !payOwnerMine(payConfirmingOwner[k])) {
    // final70 legacy unbound entry: adopt ONLY when this booking's
    // phone is the current customer's phone; another account's entry
    // (or an unmatched legacy one) is preserved untouched. A stale
    // legacy entry (>72h) is dropped so it cannot block forever.
    const myPhone = String(store.get('yt_cust_phone') || '').replace(/\D/g, '').slice(-10);
    const bPhone = String(b.phone || '').replace(/\D/g, '').slice(-10);
    if (!payConfirmingOwner[k] && myPhone && bPhone && myPhone === bPhone && payOwnerNow() && !payOwnerNow().startsWith('guest')) {
      payConfirmingOwner[k] = payOwnerNow(); payPersistSave();
    } else {
      if (!payConfirmingOwner[k] && Date.now() - (payConfirmingAt[k] || 0) > PAY_CONFIRMING_STALE_MS) payConfirmingClear(b.id);
      return;
    }
  }
  const st = String(b.onlinePayment?.status || '').toLowerCase();
  if (st === 'paid' || b.onlinePayment?.paid === true) { paidBookingIds.add(k); paidBookingOwner[k] = payOwnerNow(); payConfirmingClear(b.id); }
  else if (PAY_TERMINAL.includes(st) || ['cancelled', 'deleted'].includes(String(b.status || '').toLowerCase())) payConfirmingClear(b.id);
  else if (payConfirmingHas(b.id) && Date.now() - (payConfirmingAt[String(b.id)] || 0) > PAY_CONFIRMING_STALE_MS) payConfirmingClear(b.id); // stale
}
// final70 verify success must be EXPLICIT: paid/credited === true or a
// paid-family status. An empty {} (or {ok:true} with no paid field) is
// NOT paid — caller treats it as confirming, never paid, so a blank/
// truncated verify reply can never mark a trip paid or credit a wallet.
const verifyPaidOk = v => !!v && typeof v === 'object'
  && v.paid !== false && v.credited !== false
  && (v.paid === true || v.credited === true
      || ['paid', 'credited', 'success', 'completed', 'approved']
        .includes(String(v.status || '').toLowerCase()))
  && !['pending', 'confirming', 'created', 'initiated', 'unpaid', ...PAY_TERMINAL]
    .includes(String(v.status || '').toLowerCase());
const isTripPaid = b => !!b && (b.onlinePayment?.status === 'paid'
  || (paidBookingIds.has(String(b.id)) && payOwnerMine(paidBookingOwner[String(b.id)]))); // final70 paid set account-bound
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
  if (window.__ytSwReloading) return; // final70 SW reload imminent: never start checkout into it
  payOnlineInFlight.add(bid);
  const payOwner = payOwnerNow(); // final70 captured: switch during checkout cannot rebind
  if (!payOnlineIdemKeys[bid] || (payIdemOwner[bid] && !payOwnerMine(payIdemOwner[bid]))) {
    // final69/70 never reuse another account's key; a legacy unbound key
    // for THIS booking is reused as-is (server dedupe, owner stays '')
    // so an upgrade-era payment can never be charged twice.
    payOnlineIdemKeys[bid] = 'yt-pay-' + bid + '-' +
      (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2, 12));
    payIdemOwner[bid] = payOwner;
  }
  const idempotencyKey = payOnlineIdemKeys[bid]; payPersistSave(); // key survives reload
  const payCap = ytSessionCapture('customer');
  ytBusyInc(); // final59/70 bug-ai/SW must not reload mid-payment
  const payBtns = () => [...document.querySelectorAll('#payOnlineBtn,#payOnlineBtnTrack,#ctdPay,.myPay[data-id="' + bid + '"]')];
  const setBtns = dis => { payBtns().forEach(x => { x.disabled = dis; }); if (btnEl) btnEl.disabled = dis; };
  let settled = false;
  const release = paid => {
    if (settled) return; settled = true;
    payOnlineInFlight.delete(bid);
    if (paid) { delete payOnlineIdemKeys[bid]; delete payIdemOwner[bid]; payPersistSave(); } // next trip/attempt gets a fresh key
    ytBusyDec();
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
          paidBookingIds.add(String(b.id)); paidBookingOwner[String(b.id)] = payOwner; payConfirmingClear(b.id, payOwner);
          b.onlinePayment = { status: 'paid', method: 'online', amount: b.bill?.total, onlinePayAvailable: false };
          release(true);
          if (!ytSessionStill('customer', payCap)) return; // no redraw/thanks under a new session
          if (msgEl) msgEl.textContent = L('✅ கட்டணம் செலுத்தியாச்சு. நன்றி!', '✅ Paid online. Thank you!');
          refreshAfterPayment(b);
          if (onPaid) try { onPaid(); } catch {}
        } catch (e) { // verify-failure = confirming state, persisted, same key kept, buttons stay disabled
          payConfirmingMark(b.id, payOwner); ytBusyDec();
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
    if (
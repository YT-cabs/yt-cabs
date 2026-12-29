ickup || '')} → ${esc(h.drop || '')}${h.km != null ? ' · ' + num(h.km) + ' km' : ''}</span>` +
        `<br>${L('பயணக் கட்டணம்', 'Trip fare')} ${h.fare != null ? money(h.fare) : '—'} · ${L('தரகு கணக்கு', 'commission on')} ${h.commissionBase != null ? money(h.commissionBase) : '—'} × ${h.commissionPct != null ? num(h.commissionPct) : '—'}% = <b>${money(h.commission ?? amt)} ${L('குறைக்கப்பட்டது', 'deducted')}</b>`;
    } else if (h.type === 'commission_refund') {
      detail = `<br><span class="muted">${esc(h.pickup || '')} → ${esc(h.drop || '')}${h.km != null ? ' · ' + num(h.km) + ' km' : ''}</span>` +
        `<br>${h.commissionVia === 'online-split' ? L('பணப்பைத் தரகு (ஆன்லைன் பிரிவில் எடுக்கப்பட்டது)', 'Wallet commission (taken in online split)') : L('தரகு', 'Commission')} <b>${money(h.commission ?? amt)} ${L('பணப்பைக்குத் திரும்ப வந்தது', 'refunded to wallet')}</b>`;
    } else if (h.type === 'recharge') {
      detail = h.txnId ? `<br><span class="muted">${L('பரிவர்த்தனை எண்', 'txn')} ${esc(h.txnId)}</span>` : '';
    }
    return `<div class="txn"><span class="txn-amt ${h.amount >= 0 ? 'plus' : 'minus'}">${sign}${money(amt)}</span> · ${walletNote(h.note) || esc(h.type ?? '')}${detail}<br>${histDate('தேதி', 'Date', h.at)}<br><span class="muted">${L('இருப்பு', 'balance after')} ${money(h.balanceAfter)}</span></div>`;
  }).join('');
}
let rechargeInFlight = false; // one Razorpay recharge at a time, survives re-render
// final70 recharge confirming is ACCOUNT-BOUND, one entry per driver
// account on a shared phone: driver B neither sees nor is blocked by
// driver A's confirming recharge, B's reconcile/recharge can never
// clear or overwrite A's entry, and A's entry survives for A's return.
// Legacy single-object entries (no owner) are preserved unbound and
// adopted only when the recharge record appears in the current
// driver's own wallet state.
let rechargeConfirmingList = []; // [{amt, key, rechargeId, at, owner}]
const rechOwnerNow = () => { try { return ytBoundCacheOwner('driver'); } catch { return ''; } };
const rechOwnerMine = owner => !!owner && !String(owner).startsWith('guest') && owner === rechOwnerNow();
function rechargeConfirmingPersist() {
  try {
    if (rechargeConfirmingList.length) store.set('yt_rech_confirming', JSON.stringify(rechargeConfirmingList));
    else store.del('yt_rech_confirming');
  } catch {}
}
try { const rc = JSON.parse(store.get('yt_rech_confirming') || 'null');
  const entries = Array.isArray(rc) ? rc : (rc && rc.key ? [{ ...rc, owner: rc.owner || '' }] : []);
  rechargeConfirmingList = entries.filter(e => e && e.key
    && !(e.at && Date.now() - Number(e.at) > 72 * 3600 * 1000)); // stale dropped on load
  if (entries.length !== rechargeConfirmingList.length) rechargeConfirmingPersist();
} catch {}
const rechargeConfirmingMineInfo = () => rechargeConfirmingList.find(e => rechOwnerMine(e.owner)) || null;
const rechargeConfirmingMine = () => !!rechargeConfirmingMineInfo();
function rechargeConfirmingSet(info) {
  if (!info) return;
  const owner = info.owner || rechOwnerNow();
  rechargeConfirmingList = rechargeConfirmingList.filter(e => (e.owner || '') !== owner);
  rechargeConfirmingList.push({ ...info, owner });
  rechargeConfirmingPersist();
}
function rechargeConfirmingClear(owner) {
  const target = owner == null ? rechOwnerNow() : owner;
  rechargeConfirmingList = rechargeConfirmingList.filter(e => (e.owner || '') !== target);
  rechargeConfirmingPersist();
}
function rechargeIdemClear(owner) { // owner-scoped: never drop another driver's key
  try {
    const cur = JSON.parse(sessionStorage.getItem('yt_rech_idem') || 'null');
    if (!cur || typeof cur !== 'object') return;
    if (cur.key && !cur.owner) return; // legacy unbound key preserved
    delete cur[owner == null ? rechOwnerNow() : owner];
    if (Object.keys(cur).length) sessionStorage.setItem('yt_rech_idem', JSON.stringify(cur));
    else sessionStorage.removeItem('yt_rech_idem');
  } catch {}
}
// Unblock ONLY on server confirmation (recharge record paid/credited,
// or terminal failed/cancelled/refunded/expired/stale in driver state),
// or when the confirming mark itself is stale (>72h, checked on
// reconcile — never a short timer that could allow a second payment).
const RECH_TERMINAL = ['failed', 'rejected', 'cancelled', 'canceled', 'refunded', 'expired', 'stale', 'void', 'voided', 'abandoned', 'timeout'];
function rechargeConfirmingReconcile(state) {
  if (!state || !rechargeConfirmingList.length) return;
  const recs = ((state.wallet && state.wallet.recharges) || []).filter(r => !r.type || r.type === 'recharge');
  const hist = (state.wallet && state.wallet.history) || [];
  let info = rechargeConfirmingMineInfo();
  if (!info) {
    // final70 legacy adoption: only when this driver's OWN wallet holds
    // the recharge record; otherwise the entry stays preserved/unbound.
    const legacy = rechargeConfirmingList.find(e => !e.owner);
    if (legacy) {
      const own = recs.some(r => (legacy.rechargeId != null && String(r.id) === String(legacy.rechargeId))
        || (legacy.key && (r.idempotencyKey === legacy.key || r.idemKey === legacy.key)));
      if (own && rechOwnerNow() && !rechOwnerNow().startsWith('guest')) {
        legacy.owner = rechOwnerNow(); rechargeConfirmingPersist(); info = legacy;
      } else if (legacy.at && Date.now() - Number(legacy.at) > PAY_CONFIRMING_STALE_MS) {
        rechargeConfirmingClear('');
      }
    }
    if (!info) return; // another account's confirming: untouched
  }
  const rec = recs.find(r => (info.rechargeId != null && String(r.id) === String(info.rechargeId))
    || (info.key && (r.idempotencyKey === info.key || r.idemKey === info.key)));
  const st = String(rec?.status || '').toLowerCase();
  const done = credited => {
    rechargeConfirmingClear(info.owner); rechargeIdemClear(info.owner);
    const b = $('#rzpBtn'); if (b) b.disabled = false;
    if (credited) { const m = $('#rechMsg'); if (m) m.textContent = L('✅ பணப்பையில் சேர்ந்தது.', '✅ Credited to wallet.'); }
  };
  if (['paid', 'approved', 'credited', 'success', 'completed'].includes(st) || rec?.credited === true || rec?.paid === true) done(true);
  else if (RECH_TERMINAL.includes(st)) done(false);
  else if (info.rechargeId != null && hist.some(h => h.type === 'recharge' && String(h.rechargeId ?? '') === String(info.rechargeId))) done(true);
  else if (info.at && Date.now() - Number(info.at) > PAY_CONFIRMING_STALE_MS) done(false); // stale mark
}
function rechargeIdemKey(amt, owner) { // final59/70 stable key per account+amount (session)
  const who = owner || rechOwnerNow();
  try {
    let cur = JSON.parse(sessionStorage.getItem('yt_rech_idem') || 'null');
    if (!cur || typeof cur !== 'object' || cur.key) {
      // legacy single key: preserve it unbound under '' — never reuse it
      // for whoever is logged in now (it may be another driver's order)
      cur = (cur && cur.key) ? { '': cur } : {};
    }
    if (cur[who] && cur[who].amt === amt && cur[who].key) return cur[who].key;
    const key = 'yt-rech-' + amt + '-' + (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2, 12));
    cur[who] = { amt, key, at: Date.now() };
    sessionStorage.setItem('yt_rech_idem', JSON.stringify(cur));
    return key;
  } catch { return 'yt-rech-' + amt + '-' + Date.now(); }
}
function walletHtml(s, only) {
  const w = s.wallet || { balance: s.me.walletBalance || 0, history: [], recharges: [] };
  const histF = (w.history || []).filter(h => onHistDay(histFilterDate, h.at));
  const rechF = (w.recharges || []).filter(r => (!r.type || r.type === 'recharge') && onHistDay(histFilterDate, r.createdAt)); // recharge entries only, never commission/adjust rows
  const commDay = Math.max(0, histF.filter(h => h.type === 'commission').reduce((a, h) => a + Math.abs(num(h.amount)), 0) - histF.filter(h => h.type === 'commission_refund' && h.commissionVia !== 'online-split').reduce((a, h) => a + Math.abs(num(h.amount)), 0)); // final59 match Admin: online-split commission still earned
  const credDay = histF.filter(h => num(h.amount) > 0).reduce((a, h) => a + num(h.amount), 0);
  const sec = (tab, inner) => only && only !== tab ? '' : `<section class="card wallet-section" data-wallet-section="${tab}">${inner}</section>`;
  const low = w.balance != null && w.balance <= 0; const balKnown = w.balance != null;
  const draft = window.__rechAmtDraft || '';
  const chips = [200, 500, 1000, 2000].map(a => `<button type="button" class="rechQuick${String(draft) === String(a) ? ' on' : ''}" data-amt="${a}" aria-pressed="${String(draft) === String(a)}">${money(a)}</button>`).join('');
  return sec('wallet', `<div class="wallet-hero${low ? ' low' : ''}">
    <div class="wallet-hero-top"><h3>${L('தரகுப் பணப்பை', 'Commission Wallet')}</h3><span class="wallet-status">${!balKnown ? L('புதுப்பிக்கிறது…', 'Updating…') : low ? L('இருப்பு இல்லை', 'No balance') : L('பயணம் வரும்', 'Orders on')}</span></div>
    <p class="wallet-balance">${balKnown ? money(w.balance) : '₹—'}</p>
    <p class="wallet-hero-note">${low ? L('பணப்பையை நிரப்பினால்தான் புதிய பயணம் வரும். கீழே தொகையைத் தேர்ந்து நிரப்புங்கள்.', 'Recharge below to start getting new orders.') : L('பயணம் முடிந்ததும் தரகு பணப்பையிலிருந்து குறையும்; வாடிக்கையாளர் ஆன்லைனில் செலுத்தினால் அந்தத் தரகு பணப்பைக்கே திரும்ப வரும்.', 'Commission is deducted from wallet at trip end; if the customer pays online, that commission is refunded to your wallet.')}</p>
  </div>`)
  + sec('recharge', `<h3>${L('பணப்பையை நிரப்பு', 'Recharge wallet')}</h3>
  <div class="rech-step"><span class="rech-step-no">1</span><div class="rech-step-body">
    <label for="rechAmt">${L('நிரப்பும் தொகை', 'Recharge amount')} <span class="muted">(${L('எவ்வளவு வேண்டுமானாலும்', 'any amount')})</span></label>
    <div class="rech-chips">${chips}</div>
    <div class="rech-amt-wrap"><span>₹</span><input id="rechAmt" type="number" inputmode="numeric" min="1" step="1" placeholder="500" value="${esc(draft)}"></div>
  </div></div>
  <div class="rech-step"><span class="rech-step-no">2</span><div class="rech-step-body">
    <p class="rech-step-title">${L('செலுத்துங்கள்', 'Pay')}</p>
    ${rechargeConfirmingMine() ? `<p class="rech-msg" role="status">⏳ ${L('கட்டணம் உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள். இருப்பு தானாக ஏறும்.', 'Payment is confirming — do not pay again. Balance will update automatically.')}</p>` : ''}
    ${s.razorpayEnabled ? `<button type="button" class="big rech-primary" id="rzpBtn"${(rechargeInFlight || rechargeConfirmingMine()) ? ' disabled' : ''}>${L('ஆன்லைனில் செலுத்தி உடனே நிரப்பு', 'Pay online & credit instantly')}</button>
    <p class="muted rech-note">${L('UPI / அட்டை · செலுத்தியதும் தானாகச் சேரும்.', 'UPI / card · credits automatically.')}</p>`
    : `<p class="muted rech-note">${L('ஆன்லைன் கட்டணம் இப்போது கிடைக்கவில்லை. சிறிது நேரம் கழித்து முயலுங்கள்.', 'Online payment is not available right now. Please try again shortly.')}</p>`}
    <p class="rech-msg" id="rechMsg" role="status" aria-live="polite"></p>
  </div></div>
  ${rechF.length ? `<h4>${L('நிரப்பல் நிலை', 'Recharge status')}</h4>` + rechF.map(r => `<div class="rech-status-row"><b>${money(r.amount)}</b><span class="pill">${esc(stateLabel(r.status))}</span><span class="muted">${histDate('தேதி', 'Date', r.createdAt)}</span></div>`).join('') : ''}`)
  + sec('history', `<h3>${L('பணப்பை வரலாறு', 'Wallet Transaction History')}</h3>
  ${histFilterHtml(histFilterDate, 'hist-date-input')}
  ${histFilterDate ? `<p><b>${L('அன்றைய மொத்தம்', "That day's total")}:</b> ${L('தரகு குறைந்தது', 'commission deducted')} <b>${money(commDay)}</b> · ${L('சேர்ந்தது', 'credited')} <b>${money(credDay)}</b> · ${histF.length} ${L('பதிவுகள்', 'entries')}</p>` : ''}
  ${histF.length ? walletHistoryHtml(histF) : `<p class="muted">${histFilterDate ? L('அந்தத் தேதியில் பணப்பைப் பதிவு இல்லை.', 'No wallet entries on that date.') : L('இன்னும் பணப்பை வரலாறு இல்லை.', 'No wallet transactions yet.')}</p>`}`);
}
function wireWallet(s) {
  const msg = t => { const m = $('#rechMsg'); if (m) m.textContent = t || ''; };
  const amt = () => Math.round(Number($('#rechAmt')?.value) || 0);
  const syncChips = () => document.querySelectorAll('.rechQuick').forEach(b => { const on = String(amt()) === b.dataset.amt; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  syncChips();
  document.querySelectorAll('.rechQuick').forEach(b => b.onclick = () => { $('#rechAmt').value = b.dataset.amt; window.__rechAmtDraft = b.dataset.amt; msg(''); syncChips(); });
  if ($('#rechAmt')) $('#rechAmt').oninput = () => { window.__rechAmtDraft = $('#rechAmt').value; msg(''); syncChips(); };
  const needAmt = () => { if (amt() > 0) return true; msg(L('முதலில் நிரப்பும் தொகையைப் போடுங்கள்.', 'Enter the recharge amount first.')); $('#rechAmt')?.focus(); return false; };
  if ($('#rzpBtn')) $('#rzpBtn').onclick = async ev => {
    if (window.__ytSwReloading) return; // final70 SW reload imminent: never start checkout into it
    if (rechargeConfirmingMine()) { msg(L('⏳ கட்டணம் உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள்.', '⏳ Payment is confirming — do not pay again.')); return; }
    if (rechargeInFlight) return; // double-tap / re-rendered button
    if (!needAmt()) return;
    rechargeInFlight = true; ytBusyInc();
    const rechCap = ytSessionCapture('driver');
    const rechOwner = rechOwnerNow(); // final70 captured at start
    const rechAmt = amt(); // captured: later edits/re-renders cannot change it
    const btn = ev.currentTarget; btn.disabled = true; msg(L('கட்டணப் பக்கம் திறக்கிறது…', 'Opening payment…'));
    let released = false;
    const releaseRecharge = () => { if (released) return; released = true; rechargeInFlight = false; ytBusyDec(); const b2 = $('#rzpBtn'); if (b2) b2.disabled = false; };
    try {
      const idempotencyKey = rechargeIdemKey(rechAmt, rechOwner);
      const o = await api('/api/driver/razorpay-order', { body: { amount: rechAmt, idempotencyKey } }, 'driver');
      if (!ytSessionStill('driver', rechCap)) { releaseRecharge(); return; }
      if (!window.Razorpay) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://checkout.razorpay.com/v1/checkout.js'; sc.crossOrigin = 'anonymous'; sc.referrerPolicy = 'strict-origin-when-cross-origin'; sc.onload = res; sc.onerror = rej; /* Razorpay serves a rolling checkout.js: SRI would break payments, CSP pins the origin */ document.head.appendChild(sc); });
      if (!ytSessionStill('driver', rechCap)) { releaseRecharge(); return; } // final68
      const rz = new window.Razorpay({
        key: o.keyId, amount: o.amountPaise || o.amount, currency: o.currency || 'INR', name: 'YT Cabs', description: o.description, order_id: o.orderId,
        prefill: { contact: s.me?.phone || '' }, theme: { color: '#111111' },
        method: { upi: true, card: true, netbanking: true, wallet: true },
        config: { display: { blocks: { banks: { name: 'Pay using UPI / Card / Netbanking / Wallet', instruments: [{ method: 'upi' }, { method: 'card' }, { method: 'netbanking' }, { method: 'wallet' }] } }, sequence: ['block.banks'], preferences: { show_default_blocks: false } } },
        handler: async resp => {
          try {
            const v = await api('/api/driver/razorpay-verify', { body: { ...resp, rechargeId: o.rechargeId, idempotencyKey } }, 'driver');
            if (!verifyPaidOk(v)) throw new Error('confirming'); // credited:false -> confirming, not credited
            window.__rechAmtDraft = ''; rechargeConfirmingClear(rechOwner); rechargeIdemClear(rechOwner); // releaseRecharge() below decs busy
            releaseRecharge();
            if (!ytSessionStill('driver', rechCap)) return;
            alert(L('✅ ₹' + rechAmt + ' பணப்பையில் சேர்ந்தது! இருப்பு ₹' + v.balance, '✅ ₹' + rechAmt + ' credited! Balance ₹' + v.balance));
            refreshDriver();
          } catch (e) { // confirming: persist + keep key, block second payment until SERVER confirms
            rechargeConfirmingSet({ amt: rechAmt, key: idempotencyKey, rechargeId: o.rechargeId ?? null, at: Date.now(), owner: rechOwner });
            ytBusyDec(); // confirming persisted; released=true below stops a second dec
            if (ytSessionStill('driver', rechCap)) { msg(L('⏳ கட்டணம் முடிந்தது; உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள்.', '⏳ Payment done; confirming — do not pay again.'));
            alert(L('⏳ கட்டணம் முடிந்தது; உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள். இருப்பு தானாக ஏறும்.', '⏳ Payment done; confirming — do not pay again. Balance will update automatically.')); }
            rechargeInFlight = false; released = true;
            const b3 = $('#rzpBtn'); if (b3) b3.disabled = true;
            if (ytSessionStill('driver', rechCap)) refreshDriver(); // server state only reconciles confirming
          }
        },
        modal: { ondismiss: () => { releaseRecharge(); if (ytSessionStill('driver', rechCap)) { msg(''); refreshDriver(); } } },
      });
      rz.on('payment.failed', () => { releaseRecharge(); if (ytSessionStill('driver', rechCap)) msg(L('கட்டணம் தோல்வி — மீண்டும் முயலுங்கள்.', 'Payment failed — please retry.')); });
      rz.open();
    } catch (e) { releaseRecharge(); if (ytSessionStill('driver', rechCap)) msg(e.message); }
  };
}
let gpsLastSentAt = 0, gpsLastSentPos = null, gpsHeartbeat = null, gpsErrorShown = false;
// final69 real fix time (position timestamp), not send time: heartbeat
// must never resend a stale fix as fresh when watchPosition stops.
let gpsLastFixAt = 0, gpsStale = false, gpsFreshReqAt = 0;
const GPS_FIX_FRESH_MS = 30000; // send only fixes younger than 30s
let gpsRetryTimer = null, gpsRetryCount = 0; // final35 permission-race retry
let driverOnlineIntent = false, driverOnlineSince = 0; // final23: GPS sends only while driver intends online
async function sendDriverGps(pos, force, capIn) {
  if (!driverOnlineIntent || !hasSession('driver')) return;
  // final69 stale fix never sent as fresh (heartbeat or queued callback)
  if (pos && pos.at && Date.now() - pos.at >= GPS_FIX_FRESH_MS) { markGpsStale(); return; }
  if (pos && pos.at) { gpsLastFixAt = Math.max(gpsLastFixAt, pos.at); gpsStale = false; }
  const cap = capIn || ytSessionCapture('driver'); // final68: watch callbacks carry their session
  if (!ytSessionStill('driver', cap)) return; // A's GPS never sends as next driver
  const now = Date.now();
  const moved = !gpsLastSentPos || havKm(gpsLastSentPos, pos) * 1000 >= 15;
  gpsLastSentPos = pos; // final69 latest fix coords/time even when send is throttled
  if (!force && !moved && now - gpsLastSentAt < 4000) return;
  gpsLastSentAt = now; gpsLastSentPos = pos; myPos = pos;
  gpsErrorShown = false; gpsRetryCount = 0;
  if (gpsRetryTimer) { clearTimeout(gpsRetryTimer); gpsRetryTimer = null; }
  try { await api('/api/driver/location', { body: { lat: pos.lat, lng: pos.lng, accuracy: pos.accuracy || 0, online: true } }, 'driver');
    const m = $('#gpsMsg'); if (m && ytSessionStill('driver', cap)) m.textContent = '📍 ' + L('GPS update ஆயிடுச்சு — வரைபடத்தில் தெரிவீர்கள்.', 'GPS updated — you are visible on the map.');
  } catch {}
  if (!ytSessionStill('driver', cap) || !driverOnlineIntent) return;
  try { setMarker('me', pos, '🧑‍✈️ ' + L('நீங்கள்', 'You') + (driverState?.me?.carType ? ' · ' + carTypeLabel(driverState.me.carType) : ''), { car: driverState?.me?.carType || 'Sedan', heading: pos.heading }); } catch {}
  navOnGps(pos); // final37 follow + banner + off-route re-route
}
function markGpsStale() { // final69 no fresh fix: show stale/offline, drop own marker
  if (gpsStale) return; gpsStale = true;
  const m = $('#gpsMsg');
  if (m) m.textContent = '📍 ' + L('GPS பழையது — புதிய இருப்பிடம் வரும் வரை நீங்கள் வரைபடத்தில் தெரியமாட்டீர்கள் (offline).', 'GPS is stale — you are offline on the map until a fresh fix arrives.');
  try { removeMarker('me'); } catch {}
}
function requestFreshGpsFix(capIn) { /
ission ₹' + commissionTotal + ' · Net ₹' + netTotal + '</b></p></body></html>');
    const pn = ytNative();
    if (pn && pn.printHtml) { try { pn.printHtml(stmtHtml); return; } catch {} }
    const w = window.open('', '_blank');
    if (!w) return alert(L('அச்சு சாளரம் திறக்க முடியவில்லை — popup அனுமதி கொடுங்கள்', 'Could not open print window — allow popups'));
    w.document.write(stmtHtml); w.document.close(); w.focus(); w.print();
  };
  // Driver live map: own GPS + customer pickup + drop, fitted together
  if (s.me.lat != null) setMarker('me', { lat: s.me.lat, lng: s.me.lng }, '🧑‍✈️ ' + L('நீங்கள்', 'You') + ' · ' + carTypeLabel(s.me.carType || 'Sedan'), { car: s.me.carType || 'Sedan' });
  const focus = active || offer;
  if (focus && focus.pickupLat != null) setMarker('pickup', { lat: focus.pickupLat, lng: focus.pickupLng }, '🟢 ' + L('ஏறும் இடம் (Pickup)', 'Pickup point') + ': ' + focus.pickup);
  if (focus && focus.dropLat != null) setMarker('drop', { lat: focus.dropLat, lng: focus.dropLng }, '🔴 ' + L('இறங்கும் இடம் (Drop)', 'Drop / end point') + ': ' + focus.drop);
  if (!focus) { removeMarker('pickup'); removeMarker('drop'); }
  if (focus) refreshMapSize(true);
  const etaEl = $('#drvEta');
  if (etaEl && active && s.me.lat != null && active.pickupLat != null) {
    const rad = x => x * Math.PI / 180;
    const h = Math.sin(rad(active.pickupLat - s.me.lat) / 2) ** 2 + Math.cos(rad(s.me.lat)) * Math.cos(rad(active.pickupLat)) * Math.sin(rad(active.pickupLng - s.me.lng) / 2) ** 2;
    const km = 2 * 6371 * Math.asin(Math.sqrt(h));
    etaEl.textContent = `📍 ${L('ஏறும் இடம்', 'Pickup')} ${km.toFixed(1)} km · ${L('வரும் நேரம் சுமார்', 'ETA ~')}${Math.max(1, Math.round(km / 30 * 60))} ${L('நிமிடம்', 'min')}`;
  } else if (etaEl) etaEl.textContent = L('இயக்கு பொத்தானை அழுத்தினால் உங்கள் இருப்பிடமும் ஏறும் இடமும் வரைபடத்தில் தெரியும்', 'Tap ONLINE to see your location and the pickup on the map');
  updateNav(active, s.me); // final37 turn-by-turn to pickup/drop
  const scrollMap = () => { const m = $('#map'); if (m) { m.scrollIntoView({ behavior: 'smooth', block: 'center' }); refreshMapSize(true); } };
  if ($('#drvMapBtn')) $('#drvMapBtn').onclick = scrollMap;
  if ($('#offerMapBtn')) $('#offerMapBtn').onclick = scrollMap;
}

function walletHistoryHtml(history) {
  return (history || []).map(h => {
    const sign = h.amount >= 0 ? '+' : '−';
    const amt = Math.abs(h.amount);
    let detail = '';
    if (h.type === 'commission') {
      detail = `<br><span class="muted">${esc(h.pickup || '')} → ${esc(h.drop || '')}${h.km != null ? ' · ' + h.km + ' km' : ''}</span>` +
        `<br>${L('பயணக் கட்டணம்', 'Trip fare')} ₹${h.fare ?? '—'} · ${L('தரகு கணக்கு', 'commission on')} ₹${h.commissionBase ?? '—'} × ${h.commissionPct ?? '—'}% = <b>₹${h.commission ?? amt} ${L('குறைக்கப்பட்டது', 'deducted')}</b>`;
    } else if (h.type === 'commission_refund') {
      detail = `<br><span class="muted">${esc(h.pickup || '')} → ${esc(h.drop || '')}${h.km != null ? ' · ' + h.km + ' km' : ''}</span>` +
        `<br>${L('தரகு', 'Commission')} <b>₹${h.commission ?? amt} ${L('பணப்பைக்குத் திரும்ப வந்தது', 'refunded to wallet')}</b>`;
    } else if (h.type === 'recharge') {
      detail = h.txnId ? `<br><span class="muted">${L('பரிவர்த்தனை எண்', 'txn')} ${esc(h.txnId)}</span>` : '';
    }
    return `<div class="txn"><span class="txn-amt ${h.amount >= 0 ? 'plus' : 'minus'}">${sign}₹${amt}</span> · ${esc(walletNote(h.note) || h.type)}${detail}<br>${histDate('தேதி', 'Date', h.at)}<br><span class="muted">${L('இருப்பு', 'balance after')} ₹${h.balanceAfter}</span></div>`;
  }).join('');
}
function walletHtml(s, only) {
  const w = s.wallet || { balance: s.me.walletBalance || 0, history: [], recharges: [] };
  const histF = (w.history || []).filter(h => onHistDay(histFilterDate, h.at));
  const rechF = (w.recharges || []).filter(r => onHistDay(histFilterDate, r.createdAt));
  const commDay = Math.max(0, histF.filter(h => h.type === 'commission').reduce((a, h) => a + Math.abs(h.amount || 0), 0) - histF.filter(h => h.type === 'commission_refund').reduce((a, h) => a + Math.abs(h.amount || 0), 0));
  const credDay = histF.filter(h => h.amount > 0).reduce((a, h) => a + h.amount, 0);
  const sec = (tab, inner) => only && only !== tab ? '' : `<section class="card wallet-section" data-wallet-section="${tab}">${inner}</section>`;
  const low = w.balance <= 0;
  const draft = window.__rechAmtDraft || '';
  const chips = [200, 500, 1000, 2000].map(a => `<button type="button" class="rechQuick${String(draft) === String(a) ? ' on' : ''}" data-amt="${a}" aria-pressed="${String(draft) === String(a)}">₹${a}</button>`).join('');
  return sec('wallet', `<div class="wallet-hero${low ? ' low' : ''}">
    <div class="wallet-hero-top"><h3>${L('தரகுப் பணப்பை', 'Commission Wallet')}</h3><span class="wallet-status">${low ? L('இருப்பு இல்லை', 'No balance') : L('பயணம் வரும்', 'Orders on')}</span></div>
    <p class="wallet-balance">₹${w.balance}</p>
    <p class="wallet-hero-note">${low ? L('பணப்பையை நிரப்பினால்தான் புதிய பயணம் வரும். கீழே தொகையைத் தேர்ந்து நிரப்புங்கள்.', 'Recharge below to start getting new orders.') : L('பயணம் முடிந்ததும் தரகு பணப்பையிலிருந்து குறையும்; customer ஆன்லைனில் செலுத்தினால் அந்தத் தரகு பணப்பைக்கே திரும்ப வரும்.', 'Commission is deducted from wallet at trip end; if the customer pays online, that commission is refunded to your wallet.')}</p>
  </div>`)
  + sec('recharge', `<h3>${L('பணப்பையை நிரப்பு', 'Recharge wallet')}</h3>
  <div class="rech-step"><span class="rech-step-no">1</span><div class="rech-step-body">
    <label for="rechAmt">${L('நிரப்பும் தொகை', 'Recharge amount')} <span class="muted">(${L('எவ்வளவு வேண்டுமானாலும்', 'any amount')})</span></label>
    <div class="rech-chips">${chips}</div>
    <div class="rech-amt-wrap"><span>₹</span><input id="rechAmt" type="number" inputmode="numeric" min="1" step="1" placeholder="500" value="${esc(draft)}"></div>
  </div></div>
  <div class="rech-step"><span class="rech-step-no">2</span><div class="rech-step-body">
    <p class="rech-step-title">${L('செலுத்துங்கள்', 'Pay')}</p>
    ${s.razorpayEnabled ? `<button type="button" class="big rech-primary" id="rzpBtn">${L('ஆன்லைனில் செலுத்தி உடனே நிரப்பு', 'Pay online & credit instantly')}</button>
    <p class="muted rech-note">${L('UPI / அட்டை · செலுத்தியதும் தானாகச் சேரும்.', 'UPI / card · credits automatically.')}</p>`
    : `<p class="muted rech-note">${L('ஆன்லைன் கட்டணம் இப்போது கிடைக்கவில்லை. சிறிது நேரம் கழித்து முயலுங்கள்.', 'Online payment is not available right now. Please try again shortly.')}</p>`}
    <p class="rech-msg" id="rechMsg" role="status" aria-live="polite"></p>
  </div></div>
  ${rechF.length ? `<h4>${L('நிரப்பல் நிலை', 'Recharge status')}</h4>` + rechF.map(r => `<div class="rech-status-row"><b>₹${r.amount}</b><span class="pill">${esc(stateLabel(r.status))}</span><span class="muted">${histDate('தேதி', 'Date', r.createdAt)}${r.aiVerdict ? ' · ' + aiBadge(r.aiVerdict) : ''}</span></div>`).join('') : ''}`)
  + sec('history', `<h3>${L('பணப்பை வரலாறு', 'Wallet Transaction History')}</h3>
  ${histFilterHtml(histFilterDate, 'hist-date-input')}
  ${histFilterDate ? `<p><b>${L('அன்றைய மொத்தம்', "That day's total")}:</b> ${L('தரகு குறைந்தது', 'commission deducted')} <b>₹${commDay}</b> · ${L('சேர்ந்தது', 'credited')} <b>₹${credDay}</b> · ${histF.length} ${L('பதிவுகள்', 'entries')}</p>` : ''}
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
    if (!needAmt()) return;
    const btn = ev.currentTarget; btn.disabled = true; msg(L('கட்டணப் பக்கம் திறக்கிறது…', 'Opening payment…'));
    try {
      const o = await api('/api/driver/razorpay-order', { body: { amount: amt() } }, 'driver');
      if (!window.Razorpay) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://checkout.razorpay.com/v1/checkout.js'; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
      const rz = new window.Razorpay({
        key: o.keyId, amount: o.amountPaise || o.amount, currency: o.currency || 'INR', name: 'YT Cabs', description: o.description, order_id: o.orderId,
        prefill: { contact: s.me?.phone || '' }, theme: { color: '#111111' },
        method: { upi: true, card: true, netbanking: true, wallet: true },
        config: { display: { blocks: { banks: { name: 'Pay using UPI / Card / Netbanking / Wallet', instruments: [{ method: 'upi' }, { method: 'card' }, { method: 'netbanking' }, { method: 'wallet' }] } }, sequence: ['block.banks'], preferences: { show_default_blocks: false } } },
        handler: async resp => {
          try {
            const v = await api('/api/driver/razorpay-verify', { body: { ...resp, rechargeId: o.rechargeId } }, 'driver');
            window.__rechAmtDraft = '';
            alert(L('✅ ₹' + amt() + ' பணப்பையில் சேர்ந்தது! இருப்பு ₹' + v.balance, '✅ ₹' + amt() + ' credited! Balance ₹' + v.balance));
          } catch (e) { alert(L('கட்டணம் முடிந்தது; இருப்பு சிறிது நேரத்தில் தானாக ஏறும்.', 'Payment done; balance will update automatically shortly.')); }
          refreshDriver();
        },
        modal: { ondismiss: () => { btn.disabled = false; msg(''); refreshDriver(); } },
      });
      rz.on('payment.failed', () => { btn.disabled = false; msg(L('கட்டணம் தோல்வி — மீண்டும் முயலுங்கள்.', 'Payment failed — please retry.')); });
      rz.open();
    } catch (e) { btn.disabled = false; msg(e.message); }
  };
}
let gpsLastSentAt = 0, gpsLastSentPos = null, gpsHeartbeat = null, gpsErrorShown = false;
let gpsRetryTimer = null, gpsRetryCount = 0; // final35 permission-race retry
let driverOnlineIntent = false, driverOnlineSince = 0; // final23: GPS sends only while driver intends online
async function sendDriverGps(pos, force) {
  if (!driverOnlineIntent) return; // final23: offline tap stops every GPS send at once
  const now = Date.now();
  const moved = !gpsLastSentPos || havKm(gpsLastSentPos, pos) * 1000 >= 15;
  if (!force && !moved && now - gpsLastSentAt < 4000) return;
  gpsLastSentAt = now; gpsLastSentPos = pos; myPos = pos;
  gpsErrorShown = false; gpsRetryCount = 0;
  if (gpsRetryTimer) { clearTimeout(gpsRetryTimer); gpsRetryTimer = null; }
  try { await api('/api/driver/location', { body: { lat: pos.lat, lng: pos.lng, accuracy: pos.accuracy || 0, online: true } }, 'driver');
    const m = $('#gpsMsg'); if (m) m.textContent = '📍 ' + L('GPS update ஆயிடுச்சு — வரைபடத்தில் தெரிவீர்கள்.', 'GPS updated — you are visible on the map.');
  } catch {}
  try { setMarker('me', pos, '🧑‍✈️ ' + L('நீங்கள்', 'You') + (driverState?.me?.carType ? ' · ' + carTypeLabel(driverState.me.carType) : ''), { car: driverState?.me?.carType || 'Sedan', heading: pos.heading }); } catch {}
  navOnGps(pos); // final37 follow + banner + off-route re-route
}
function gpsError(e) {
  const m = $('#gpsMsg');
  // final35: code 1 right after tapping ONLINE / granting permission in
  // the APK is usually the permission race, not permission really being
  // off. Retry quietly a few times (native also fires
  // 'yt-location-granted' on grant / return from Settings); only after
  // the retries still fail do we say permission is off.
  if (e && e.code === 1 && driverOnlineIntent && gpsRetryCount < 5) {
    if (m) m.textContent = '📍 ' + L('இருப்பிட அனுமதியைச் சரிபார்க்கிறது…', 'Checking location permission…');
    if (!gpsRetryTimer) {
      const delays = [1500, 3000, 5000, 8000, 12000];
      gpsRetryTimer = setTimeout(() => {
        gpsRetryTimer = null; gpsRetryCount++;
        if (driverOnlineIntent) startWatch();
      }, delays[gpsRetryCount]);
    }
    return;
  }
  const txt = e && e.code === 1
    ? L('📍 இருப்பிட அனுமதி இல்லை. கைபேசி Settings-ல் Location இயக்கி, இந்தப் பக்கத்திற்கு அனுமதி கொடுங்கள். அனுமதி இல்லாமல் பயணம் வராது.', '📍 Location permission is off. Turn on Location in phone Settings and allow it for this page. Without it, trips cannot reach you.')
    : L('📍 GPS கிடைக்கவில்லை. வெளியில் சென்று மீண்டும் முயலுங்கள்.', '📍 GPS not available yet. Step outside and try again.');
  if (m) m.textContent = txt;
  if (!gpsErrorShown) { gpsErrorShown = true; alert(txt); }
}
function startWatch() { if (!driverOnlineIntent) driverOnlineSince = Date.now(); driverOnlineIntent = true;
  if (!navigator.geolocation) return alert(L('இந்தக் கைபேசியில் இருப்பிட வசதி இல்லை', 'GPS not supported on this phone'));
  if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null; if (gpsHeartbeat) clearInterval(gpsHeartbeat); gpsHeartbeat = null;
  // immediate high-accuracy fix first: online + visible on map at once,
  // before any booking (watchPosition first fix can be slow)
  navigator.geolocation.getCurrentPosition(
    p => sendDriverGps({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, heading: p.coords.heading }, true),
    gpsError, { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 });
  watchId = navigator.geolocation.watchPosition(
    p => sendDriverGps({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, heading: p.coords.heading }, false),
    gpsError, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  // heartbeat: stationary drivers still stay fresh (30s window, 10s beat)
  gpsHeartbeat = setInterval(() => { if (gpsLastSentPos) sendDriverGps(gpsLastSentPos, true); }, 10000);
  setTimeout(refreshDriver, 1500);
}
function stopWatch() {
  driverOnlineIntent = false; // final23: first, so in-flight callbacks send nothing
  if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null;
  if (gpsHeartbeat) clearInterval(gpsHeartbeat); gpsHeartbeat = null;
  if (gpsRetryTimer) { clearTimeout(gpsRetryTimer); gpsRetryTimer = null; }
  gpsRetryCount = 0; gpsErrorShown = false;
}
// final35: native APK tells the page when Android location permission is
// granted / the driver returns from Settings with it ON -> retry at once
// instead of staying stuck on "permission is off".
window.addEventListener('yt-location-granted', () => {
  gpsErrorShown = false; gpsRetryCount = 0;
  if (gpsRetryTimer) { clearTimeout(gpsRetryTimer); gpsRetryTimer = null; }
  if (driverOnlineIntent && token('driver')) startWatch();
});
try {
  if (navigator.permissions && navigator.permissions.query) {
    navigator.permissions.query({ name: 'geolocation' }).then(st => {
      st.onchange = () => {
        if (st.state === 'granted') window.dispatchEvent(new Event('yt-location-granted'));
      };
    }).catch(() => {});
  }
} catch {}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && token('driver') && driverOnlineIntent && (driverState?.me?.online || driverState?.active)) { gpsErrorShown = false; gpsRetryCount = 0; startWatch(); }
});

// ---------- admin ----------
let adminMsg = '';
// Admin form preservation: the 5s auto-refresh used to replace #adminBox
// innerHTML and wipe half-typed Add-driver / wallet-adjust / settings
// inputs (form "closed" while typing). Cache every field value, skip the
// redraw while a field is focused/dirty or a modal is open, and restore
// values+focus after any redraw that does happen.
let adminFormCache = {}, adminDirty = new Set(), adminClearKeys = new Set(), adminNotice = '';
let adminEditDriverId = ''; let adminBookingDetailId = ''; // '' = drivers list only; else that driver alone, edit form separate with Back
let adminEditCustomerId = ''; // Admin-only customer edit (customer side has NO edit option)
const cleanSaved = v => (!v || v === 'undefined' || v === 'null') ? '' : v;
const adminFieldKey = el => el.id ? '#' + el.id : (el.className.split(' ')[0] + ':' + (el.dataset.id || ''));
function findAdminField(key) {
  const box = $('#adminBox'); if (!box) return null;
  return [...box.querySelectorAll('input,select,textarea')].find(el => adminFieldKey(el) === key) || null;
}
function captureAdminForm() {
  const box = $('#adminBox'); if (!box) return;
  box.querySelectorAll('input,select,textarea').forEach(el => {
    const k = adminFieldKey(el);
    if (!adminClearKeys.has(k)) adminFormCache[k] = el.value;
  });
}
function restoreAdminForm(focusKey, selStart, selEnd) {
  const box = $('#adminBox'); if (!box) return;
  box.querySelectorAll('input,select,textarea').forEach(el => {
    const k = adminFieldKey(el);
    if (adminClearKeys.has(k)) { el.value = ''; delete adminFormCache[k]; adminDirty.delete(k); }
    else if (k in adminFormCache) el.value = adminFormCache[k];
  });
  adminClearKeys.clear();
  if (focusKey) { const el = findAdminField(focusKey); if (el) { el.focus(); try { el.setSelectionRange(selStart, selEnd); } catch {} } }
}
function adminFormBusy() {
  if (document.querySelector('.modal')) return true; // never redraw under an open modal
  const a = document.activeElement;
  if (a && a.closest && a.closest('#adminBox') && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return true;
  if ([...document.querySelectorAll('#adminBox input[type=file]')].some(el => el.files && el.files.length)) return true; // photo/doc picked, not saved yet
  return [...adminDirty].some(k => findAdminField(k)); // half-typed form on this tab
}
function clearAdminFields(keys) { keys.forEach(k => { adminClearKeys.add(k); adminDirty.delete(k); delete adminFormCache[k]; const el = findAdminField(k); if (el) el.value = ''; }); }
// Edit-form fields share ids across drivers: drop cached values when opening/
// leaving an edit so one driver's typed values never prefill another's form.
function clearAdminEditCache() { [...Object.keys(adminFormCache), ...adminDirty].forEach(k => { if (/^#(adp|acp|adDoc|adExp)/.test(k)) { delete adminFormCache[k]; adminDirty.delete(k); } }); }
document.addEventListener('input', e => {
  if (e.target.closest && e.target.closest('#adminBox')) { const k = adminFieldKey(e.target); adminDirty.add(k); adminFormCache[k] = e.target.value; }
});
document.addEventListener('change', e => {
  if (e.target.closest && e.target.closest('#adminBox')) { const k = adminFieldKey(e.target); adminDirty.add(k); adminFormCache[k] = e.target.value; }
});
// Every Admin action: Tamil error in a modal (form stays open behind it,
// nothing is wiped), Tamil success notice, refresh only on success.
async function adminAction(btn, fn, successMsg, clearKeys) {
  if (btn) btn.disabled = true;
  try {
    const r = await fn();
    if (clearKeys) clearAdminFields(clearKeys);
    adminNotice = successMsg || '';
    await refreshAdmin();
    return r;
  } catch (e) {
    if (e.status === 401) { // 403 (wallet/blocked) must not log Admin out
      clearToken('admin'); adminState = null;
      adminMsg = L('நேரம் முடிந்தது — மீண்டும் நிர்வாகிக் கடவுச்சொல் கொடுத்து உள்நுழையுங்கள்.', 'Session expired — please log in again.');
      if (view === 'admin') renderAdmin();
      return null;
    }
    showModal(`<h3>⚠️ ${L('முடியவில்லை', 'Could not do it')}</h3><p>${esc(e.message || e
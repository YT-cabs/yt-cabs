r="500" value="${esc(draft)}"></div>
  </div></div>
  <div class="rech-step"><span class="rech-step-no">2</span><div class="rech-step-body">
    <p class="rech-step-title">${L('செலுத்துங்கள்', 'Pay')}</p>
    ${rechargeConfirming ? `<p class="rech-msg" role="status">⏳ ${L('கட்டணம் உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள். இருப்பு தானாக ஏறும்.', 'Payment is confirming — do not pay again. Balance will update automatically.')}</p>` : ''}
    ${s.razorpayEnabled ? `<button type="button" class="big rech-primary" id="rzpBtn"${(rechargeInFlight || rechargeConfirming) ? ' disabled' : ''}>${L('ஆன்லைனில் செலுத்தி உடனே நிரப்பு', 'Pay online & credit instantly')}</button>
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
    if (rechargeConfirming) { msg(L('⏳ கட்டணம் உறுதியாகிறது — மீண்டும் செலுத்தாதீர்கள்.', '⏳ Payment is confirming — do not pay again.')); return; }
    if (rechargeInFlight) return; // double-tap / re-rendered button
    if (!needAmt()) return;
    rechargeInFlight = true; window.__ytBusyPaymentBooking = true;
    const rechCap = ytSessionCapture('driver');
    const rechAmt = amt(); // captured: later edits/re-renders cannot change it
    const btn = ev.currentTarget; btn.disabled = true; msg(L('கட்டணப் பக்கம் திறக்கிறது…', 'Opening payment…'));
    let released = false;
    const releaseRecharge = () => { if (released) return; released = true; rechargeInFlight = false; window.__ytBusyPaymentBooking = false; const b2 = $('#rzpBtn'); if (b2) b2.disabled = false; };
    try {
      const idempotencyKey = rechargeIdemKey(rechAmt);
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
            window.__rechAmtDraft = ''; rechargeConfirmingSet(null); window.__ytBusyPaymentBooking = false;
            try { sessionStorage.removeItem('yt_rech_idem'); } catch {}
            releaseRecharge();
            if (!ytSessionStill('driver', rechCap)) return;
            alert(L('✅ ₹' + rechAmt + ' பணப்பையில் சேர்ந்தது! இருப்பு ₹' + v.balance, '✅ ₹' + rechAmt + ' credited! Balance ₹' + v.balance));
            refreshDriver();
          } catch (e) { // confirming: persist + keep key, block second payment until SERVER confirms
            rechargeConfirmingSet({ amt: rechAmt, key: idempotencyKey, rechargeId: o.rechargeId ?? null, at: Date.now() });
            window.__ytBusyPaymentBooking = false;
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
function requestFreshGpsFix(capIn) { // one throttled fresh fix instead of resending stale
  const now = Date.now();
  if (now - gpsFreshReqAt < 10000 || !navigator.geolocation) return;
  gpsFreshReqAt = now;
  const cap = capIn || ytSessionCapture('driver');
  navigator.geolocation.getCurrentPosition(
    p => { if (ytSessionStill('driver', cap) && driverOnlineIntent) sendDriverGps({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, heading: p.coords.heading, at: p.timestamp || Date.now() }, true, cap); },
    e => { if (ytSessionStill('driver', cap)) gpsError(e, cap); },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 });
}
function gpsError(e, capIn) {
  if (capIn && !ytSessionStill('driver', capIn)) return; // final68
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
      const retryCap = capIn || ytSessionCapture('driver'); // final68
      gpsRetryTimer = setTimeout(() => {
        gpsRetryTimer = null; gpsRetryCount++;
        if (driverOnlineIntent && ytSessionStill('driver', retryCap)) startWatch(retryCap);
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
function startWatch(capIn) {
  const watchCap = capIn || ytSessionCapture('driver'); // final68
  if (!ytSessionStill('driver', watchCap)) return; // no GPS/heartbeat restart after logout/switch
  if (!driverOnlineIntent) driverOnlineSince = Date.now(); driverOnlineIntent = true;
  if (!navigator.geolocation) return alert(L('இந்தக் கைபேசியில் இருப்பிட வசதி இல்லை', 'GPS not supported on this phone'));
  if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null; if (gpsHeartbeat) clearInterval(gpsHeartbeat); gpsHeartbeat = null;
  // immediate high-accuracy fix first: online + visible on map at once,
  // before any booking (watchPosition first fix can be slow)
  navigator.geolocation.getCurrentPosition(
    p => { if (ytSessionStill('driver', watchCap) && driverOnlineIntent) sendDriverGps({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, heading: p.coords.heading, at: p.timestamp || Date.now() }, true, watchCap); },
    e => { if (ytSessionStill('driver', watchCap)) gpsError(e, watchCap); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 });
  watchId = navigator.geolocation.watchPosition(
    p => { if (ytSessionStill('driver', watchCap) && driverOnlineIntent) sendDriverGps({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, heading: p.coords.heading, at: p.timestamp || Date.now() }, false, watchCap); },
    e => { if (ytSessionStill('driver', watchCap)) gpsError(e, watchCap); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  // heartbeat (final69): resend ONLY a fix younger than 30s. If
  // watchPosition has stopped, the last fix goes stale: mark
  // stale/offline and ask for one fresh fix — never resend the old
  // position as if fresh (server freshness window is 30s).
  gpsHeartbeat = setInterval(() => {
    if (!ytSessionStill('driver', watchCap) || !driverOnlineIntent) return;
    if (gpsLastSentPos && gpsLastFixAt && Date.now() - gpsLastFixAt < GPS_FIX_FRESH_MS) sendDriverGps(gpsLastSentPos, true, watchCap);
    else if (gpsLastFixAt) { markGpsStale(); requestFreshGpsFix(watchCap); }
  }, 10000);
  setTimeout(() => { if (ytSessionStill('driver', watchCap)) refreshDriver(); }, 1500);
}
function stopWatch() {
  driverOnlineIntent = false; // final23: first, so in-flight callbacks send nothing
  if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null;
  if (gpsHeartbeat) clearInterval(gpsHeartbeat); gpsHeartbeat = null;
  if (gpsRetryTimer) { clearTimeout(gpsRetryTimer); gpsRetryTimer = null; }
  gpsRetryCount = 0; gpsErrorShown = false;
  gpsLastFixAt = 0; gpsStale = false; gpsFreshReqAt = 0; // final69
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
let adminEditDriverId = ''; let adminBookingDetailId = '';
let adminDocsCache = {}; // driverId -> {docs, aiDocs, photo, vehiclePhoto} full images; state list is metadata-only
function adminDocsCacheStore(d) {
  if (!d || d.id == null) return;
  adminDocsCache[String(d.id)] = { docs: d.docs || null, aiDocs: d.aiDocs || null,
    photo: d.photo || '', vehiclePhoto: d.vehiclePhoto || '' };
}
function adminDocsCacheMerge() { // re-merge cached full docs after every state refresh
  for (const d of (adminState?.drivers || [])) {
    const c = adminDocsCache[String(d.id)]; if (!c) continue;
    if (c.docs) { d.docs = d.docs || {};
      for (const k of Object.keys(c.docs)) {
        const fresh = d.docs[k] || {}, cached = c.docs[k] || {};
        d.docs[k] = { ...cached, ...fresh, img: fresh.img || cached.img || '', hasImg: !!(fresh.img || cached.img || fresh.hasImg || cached.hasImg) };
      } }
    if (!d.aiDocs && c.aiDocs) d.aiDocs = c.aiDocs;
    if (!d.photo && c.photo) d.photo = c.photo;
    if (!d.vehiclePhoto && c.vehiclePhoto) d.vehiclePhoto = c.vehiclePhoto;
  }
} // '' = drivers list only; else that driver alone, edit form separate with Back
let adminEditCustomerId = ''; // Admin-only customer edit (customer side has NO edit option)
const cleanSaved = v => (!v || v === 'undefined' || v === 'null') ? '' : v;
const adminFieldKey = el => el.id ? '#' + el.id : (el.className.split(' ')[0] + ':' + (el.dataset.id || ''));
function findAdminField(key) {
  const box = $('#adminBox'); if (!box) return null;
  return [...box.querySelectorAll('input,select,textarea')].find(el => adminFieldKey(el) === key) || null;
}
// final57: file inputs can never be restored by value (setting a
// fakepath throws / loses the pick — adminFormBusy already blocks redraw
// while a file is picked); checkbox/radio state is `checked`, not value
// (restoring value="on" corrupted the field and lost the tick).
const adminFieldValue = el => (el.type === 'checkbox' || el.type === 'radio') ? el.checked : el.value;
// final69 password fields are NEVER cached/restored: a redraw must not
// retain a typed driver/customer/Admin password in adminFormCache.
const adminSecretField = el => el.type === 'password' || /pass(word)?|secret|api[_-]?key/i.test(el.id || '');
function setAdminField(el, v) {
  if (adminSecretField(el)) { try { el.value = ''; } catch {} return; } // final69 never restore a password
  if (el.type === 'file') { try { el.value = ''; } catch {} return; }
  if (el.type === 'checkbox' || el.type === 'radio') { el.checked = !!v; return; }
  el.value = v ?? '';
}
function captureAdminForm() {
  const box = $('#adminBox'); if (!box) return;
  box.querySelectorAll('input,select,textarea').forEach(el => {
    if (el.type === 'file') return; // never cache a fakepath
    const k = adminFieldKey(el);
    if (adminSecretField(el)) { delete adminFormCache[k]; return; } // final69 no passwords retained
    if (!adminClearKeys.has(k)) adminFormCache[k] = adminFieldValue(el);
  });
}
function restoreAdminForm(focusKey, selStart, selEnd) {
  const box = $('#adminBox'); if (!box) return;
  box.querySelectorAll('input,select,textarea').forEach(el => {
    if (el.type === 'file') return; // leave the fresh empty picker alone
    const k = adminFieldKey(el);
    if (adminSecretField(el)) { delete adminFormCache[k]; return; } // final69 password stays blank after redraw
    if (adminClearKeys.has(k)) { setAdminField(el, (el.type === 'checkbox' || el.type === 'radio') ? false : ''); delete adminFormCache[k]; adminDirty.delete(k); }
    else if (k in adminFormCache) setAdminField(el, adminFormCache[k]);
  });
  adminClearKeys.clear();
  if (focusKey) { const el = findAdminField(focusKey); if (el && el.type !== 'file') { el.focus(); try { if ((typeof el.setSelectionRange === 'function' && /^(text|search|tel|url|password)
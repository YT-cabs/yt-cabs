e = true;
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
  if (focusKey) { const el = findAdminField(focusKey); if (el && el.type !== 'file') { el.focus(); try { if ((typeof el.setSelectionRange === 'function' && /^(text|search|tel|url|password)$/.test(el.type || '')) || el.tagName === 'TEXTAREA') el.setSelectionRange(selStart, selEnd); } catch {} } }
}
function adminFormBusy() {
  if (document.querySelector('.modal')) return true; // never redraw under an open modal
  const a = document.activeElement;
  if (a && a.closest && a.closest('#adminBox') && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return true;
  if ([...document.querySelectorAll('#adminBox input[type=file]')].some(el => el.files && el.files.length)) return true; // photo/doc picked, not saved yet
  return [...adminDirty].some(k => findAdminField(k)); // half-typed form on this tab
}
function clearAdminFields(keys) { keys.forEach(k => { adminClearKeys.add(k); adminDirty.delete(k); delete adminFormCache[k]; const el = findAdminField(k); if (el) setAdminField(el, (el.type === 'checkbox' || el.type === 'radio') ? false : ''); }); } // final57 file/checkbox safe
// Edit-form fields share ids across drivers: drop cached values when opening/
// leaving an edit so one driver's typed values never prefill another's form.
function clearAdminEditCache() { [...Object.keys(adminFormCache), ...adminDirty].forEach(k => { if (/^#(adp|acp|adDoc|adExp|bkTp|bkPickup|bkDrop|bkKm|bkWait|bkToll|bkPark)/.test(k)) { delete adminFormCache[k]; adminDirty.delete(k); } }); }
const adminFieldTouched = e => { // final57: file -> busy-check only, checkbox -> checked
  if (!e.target.closest || !e.target.closest('#adminBox') || e.target.type === 'file') return;
  const k = adminFieldKey(e.target); adminDirty.add(k);
  if (adminSecretField(e.target)) { delete adminFormCache[k]; return; } // final69 dirty (blocks redraw) but value never cached
  adminFormCache[k] = adminFieldValue(e.target);
};
document.addEventListener('input', adminFieldTouched);
document.addEventListener('change', adminFieldTouched);
// Every Admin action: Tamil error in a modal (form stays open behind it,
// nothing is wiped), Tamil success notice, refresh only on success.
async function adminAction(btn, fn, successMsg, clearKeys) {
  const cap = ytSessionCapture('admin');
  if (btn) btn.disabled = true;
  try {
    const r = await fn();
    if (!ytSessionStill('admin', cap)) return null;
    if (clearKeys) clearAdminFields(clearKeys);
    adminNotice = successMsg || '';
    await refreshAdmin();
    if (!ytSessionStill('admin', cap)) return null; // final68
    return r;
  } catch (e) {
    if (!ytSessionStill('admin', cap)) return null;
    if (e.status === 401) { // 403 (wallet/blocked) must not log Admin out
      cleanupRole('admin');
      adminMsg = L('நேரம் முடிந்தது — மீண்டும் நிர்வாகிக் கடவுச்சொல் கொடுத்து உள்நுழையுங்கள்.', 'Session expired — please log in again.');
      if (view === 'admin') renderAdmin();
      return null;
    }
    showModal(`<h3>⚠️ ${L('முடியவில்லை', 'Could not do it')}</h3><p>${esc(e.message || e)}</p><p class="muted">${L('படிவம் அப்படியே உள்ளது — சரி செய்து மீண்டும் முயலுங்கள்.', 'The form is kept as-is — fix it and try again.')}</p>`);
    return null;
  } finally { if (btn && btn.isConnected) btn.disabled = false; }
}
function adminDriverPopup(d) { // final59 plain text; popupTextEl renders it
  return ['🚕 ' + (d.name || ''), [d.vehicleNo || '', d.carModel || '', '(' + carTypeLabel(d.carType) + ')'].filter(Boolean).join(' · '),
    d.online ? L('இயங்குகிறது', 'ONLINE') : L('நிறுத்தப்பட்டுள்ளது', 'OFFLINE'),
    d.locAt ? '📍 ' + fmtTime(d.locAt) : '', d.phone ? '📞 ' + d.phone : ''].filter(Boolean).join('\n');
}
function focusAdminDriver(id) { // click online driver in Admin list -> map goes straight to them
  const d = (adminState?.drivers || []).find(x => String(x.id) === String(id));
  if (!d) return;
  if (!driverFreshOnMap(d)) { removeMarker('drv' + d.id); showModal(`<h3>📍 ${esc(d.name)}</h3><p>${L('இந்த ஓட்டுநரின் இருப்பிடம் இன்னும் வரவில்லை. ஓட்டுநர் இயங்கி இருப்பிடம் அனுமதித்தால் வரைபடத்தில் காட்டும்.', 'No location from this driver yet. It shows on the map once the driver is ONLINE with location allowed.')}</p>`); return; }
  adminFocusDriverId = id;
  const focusCap = ytSessionCapture('admin'); // final68
  mapUserInteracted = false; // explicit click = recenter/follow until user moves map again
  drawAdmin(); // refresh list highlight / show-all button first (focus kept, map not refit)
  const mapEl = $('#map'); if (mapEl) { mapEl.style.display = 'block'; mapEl.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  if (!map || !Leaf()) initMap({ lat: +d.lat, lng: +d.lng });
  setMarker('drv' + d.id, { lat: d.lat, lng: d.lng }, adminDriverPopup(d), { car: d.carType || 'Sedan' });
  const go = () => { if (!map || !ytSessionStill('admin', focusCap) || String(adminFocusDriverId) !== String(id)) return; try { map.invalidateSize(); mapMove(() => { if (map.flyTo) map.flyTo([+d.lat, +d.lng], 16, { duration: 0.8 }); else map.setView([+d.lat, +d.lng], 16); }, true); } catch {}
    setTimeout(() => { if (!ytSessionStill('admin', focusCap)) return; try { markers['drv' + d.id] && markers['drv' + d.id].openPopup(); } catch {} }, 900); };
  if (map) go(); else setTimeout(go, 600); // Leaflet still loading: centre once ready
  setTimeout(go, 350);
}
let adminMapSyncBusy = false;
async function syncAdminMapMarkers() { // final23: 1.5 s light poll, server excludes offline/stale
  if (view !== 'admin' || !token('admin') || adminMapSyncBusy) return;
  if (!['map', 'drivers'].includes(adminTab) || adminEditDriverId) {
    Object.keys(markerPos).filter(k => k.startsWith('drv')).forEach(removeMarker); return;
  }
  adminMapSyncBusy = true;
  const cap = ytSessionCapture('admin');
  try {
    const r = await api('/api/admin/map-drivers', { timeoutMs: 4000 }, 'admin');
    if (!ytSessionStill('admin', cap) || view !== 'admin') return;
    const live = new Set((r.drivers || []).map(d => 'drv' + d.id));
    Object.keys(markerPos).filter(k => k.startsWith('drv') && !live.has(k)).forEach(removeMarker); // offline: gone + popup closed
    if (adminFocusDriverId && !live.has('drv' + adminFocusDriverId)) adminFocusDriverId = ''; // focus cleared
    (r.drivers || []).forEach(d => { if (driverFreshOnMap(d)) setMarker('drv' + d.id, { lat: d.lat, lng: d.lng }, adminDriverPopup(d), { car: d.carType || 'Sedan' }); });
  } catch {} finally { adminMapSyncBusy = false; }
}
function renderAdmin() {
  if (!token('admin')) {
    app.innerHTML = `<div class="card sheet-static"><h3 class="card-title">🛠 ${L('நிர்வாகி', 'Admin')} ${t('login')}</h3>
    ${adminMsg ? `<p><b>${esc(adminMsg)}</b></p>` : ''}<label>${t('password')}</label><input id="apass" type="password" autocomplete="current-password">
    ${turnstileSlot('ts-admin')}
    <button class="big" id="alogin">${t('login')}</button></div>` + adminApkCard();
    mountTurnstile();
    $('#alogin').onclick = async e => {
      const formEl = e.currentTarget; // final68
      if (formEl.disabled) return; formEl.disabled = true; // final69 disabled while pending
      const loginCap = { gen: ytSessionGen.admin || 0, sig: ytSessionSig('admin') }; // final69 session capture
      const loginStill = () => (ytSessionGen.admin || 0) === loginCap.gen && ytSessionSig('admin') === loginCap.sig;
      try { const r = await api('/api/login-admin', { body: { password: $('#apass').value, turnstileToken: turnstileToken('ts-admin') } }); if (!formEl.isConnected || !loginStill()) { delete r.token; return; } if (!saveToken('admin', r.token, r.role, true, r.id || r.username || r.name || '')) { delete r.token; showModal(`<h3>⚠️ ${L('உள்நுழைய முடியவில்லை', 'Login failed')}</h3>`); return; } delete r.token; /* final59 web discards bearer (cookie-only) */ adminMsg = ''; adminState = null; renderAdmin(); }
      catch (err) { if (!formEl.isConnected || !loginStill()) return; resetTurnstile('ts-admin'); showModal(`<h3>⚠️ ${L('உள்நுழைய முடியவில்லை', 'Login failed')}</h3><p>${esc(err.message)}</p><p class="muted">${L('நிர்வாகிக் கடவுச்சொல்லைச் சரியாகப் போட்டு மீண்டும் முயலுங்கள்.', 'Type the Admin password correctly and try again.')}</p>`); }
      finally { if (formEl.isConnected) formEl.disabled = false; }
    };
    return;
  }
  captureAdminForm(); // keep half-typed form across tab switches too
  const tabLabels = { today: L('இன்று', 'Today'), customers: L('வாடிக்கையாளர்கள்', 'Customers'), drivers: L('ஓட்டுநர்கள்', 'Drivers'), bookings: L('முன்பதிவுகள்', 'Bookings'), commission: L('தரகு', 'Commission'), devices: L('📱 சாதனங்கள்', '📱 Devices'), security: L('🛡️ AI பாதுகாப்பு', '🛡️ AI Security'), settings: L('அமைப்புகள்', 'Settings'), map: L('வரைபடம்', 'Map') };
  app.innerHTML = `<div class="row admin-tabs">${Object.keys(tabLabels).map(k =>
    `<button class="${adminTab === k ? '' : 'ghost'}" data-tab="${k}">${tabLabels[k]}</button>`).join('')}</div><div id="map" style="display:${['map','drivers'].includes(adminTab) || adminBookingDetailId ? 'block' : 'none'};margin-bottom:12px"></div><div id="adminBox">${adminState ? '' : `<div class="card">${L('வருகிறது…', 'Loading…')}</div>`}</div>` + adminApkCard();
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { adminTab = b.dataset.tab; if (!['map','drivers'].includes(adminTab)) adminFocusDriverId = ''; renderAdmin(); });
  if (adminState) { try { drawAdmin(); } catch {} } // show last known data instantly, never blank/Loading
  initMap(); refreshAdmin();
}
function adminErrorBox(e) {
  const box = $('#adminBox'); if (!box) return;
  box.innerHTML = `<div class="card"><h3>⚠️ ${L('நிர்வாகிப் பக்கம் வரவில்லை', 'Admin could not load')}</h3>
    <p>${esc(e.message || e)}<
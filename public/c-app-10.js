  sideOpen=open;
  const nav=$('#sideNav'), bd=$('#sideBackdrop'), btn=$('#sideBtn');
  if(nav){nav.classList.toggle('open',open);nav.setAttribute('aria-hidden',String(!open));}
  if(bd) bd.hidden=!open;
  if(btn) btn.setAttribute('aria-expanded',String(open));
  if(open) drawSideNav();
}
function goSide(k){
  sideSection=k; setSide(false);
  if(k==='contact'){ location.href='/contact.html'; return; }
  if(k==='help'){ supportOpen=true; drawSupport(); const i=$('#supInput'); if(i)i.focus(); return; }
  if(k==='mytrips'){ view='book'; custMenuOpen=true; render(); const d=$('#custDrawer'); if(d)d.classList.add('open'); return; }
  if(k.startsWith('drv-')){
    view='driver'; driverMenuOpen=true; driverMenuSection=k.slice(4); render();
    const d=$('#drvDrawer'); if(d)d.classList.add('open'); return;
  }
  view=k; custMenuOpen=false; driverMenuOpen=false; render();
  window.scrollTo({top:0,behavior:'smooth'});
}

function syncTabs() { drawSideNav(); document.querySelectorAll('#tabs button').forEach(b => { const on = b.dataset.view === view; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }); syncPromoVisibility(); }
function render() {
  if (!['book', 'driver', 'admin'].includes(view)) view = 'book';
  if (view !== 'driver') { driverMenuOpen = false; document.querySelectorAll('body > #drvDrawer').forEach(el => el.remove()); }
  syncTabs();
  try { ({ book: renderBook, driver: renderDriver, admin: renderAdmin })[view](); }
  catch (e) { // visible error + retry, never a silent loading screen
    app.innerHTML = `<div class="card sheet-static"><h3 class="card-title">⚠️ YT Cabs</h3>
      <p>${L('பக்கத்தில் பிரச்சினை — மீண்டும் முயலுங்கள்.', 'Something went wrong on this page — please try again.')}</p>
      <p class="muted">${esc(e && e.message || e)}</p>
      <button class="big" onclick="location.replace(location.pathname+'?r='+Date.now())">${L('மீண்டும் முயல்', 'Retry')}</button></div>`;
  }
  window.__ytRendered = true; // boot watchdog + APK overlay: real render done
}
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { sideSection=b.dataset.view; view = b.dataset.view; render(); });
{ const sb=$('#sideBtn'); if(sb) sb.onclick=()=>setSide(!sideOpen); const sc=$('#sideClose'); if(sc) sc.onclick=()=>setSide(false); const bd=$('#sideBackdrop'); if(bd) bd.onclick=()=>setSide(false); document.addEventListener('keydown',e=>{if(e.key==='Escape')setSide(false);}); }
$('#langBtn').onclick = () => { lang = lang === 'ta' ? 'en' : 'ta'; store.set('yt_lang', lang); applyLang(); render(); loadDailyAd(); drawSupport(); };
function applyLang() {
  document.documentElement.lang = lang;
  document.title = L('YT Cabs · கரூர்', 'YT Cabs Karur');
  $('#langBtn').textContent = lang === 'ta' ? 'English' : 'தமிழ்';
  $('#banner').textContent = T[lang].banner(settings.first5Fare); // one language only
  const city = $('#brandCity'); if (city) city.textContent = L('· கரூர்', '· Karur');
  const tag = $('#tagline'); if (tag) tag.textContent = L('நம்பகமான பயணம்', 'Reliable travel');
  const foot = $('#footer'); if (foot) { foot.hidden = false; foot.innerHTML = '<nav class="footer-links" aria-label="Contact"><a href="/contact.html">' + L('தொடர்பு','Contact') + '</a></nav>'; }
  const tabLabels = { book: L('முன்பதிவு', 'Book'), driver: L('ஓட்டுநர்', 'Driver'), admin: L('நிர்வாகி', 'Admin') };
  document.querySelectorAll('#tabs button').forEach(b => { const el = b.querySelector('.tab-label'); if (el) el.textContent = tabLabels[b.dataset.view] || el.textContent; });
  drawFestivalGreeting(); // festival banner follows interface language
}
async function loadSettings() { // background only — first render never waits for this
  try { const s = await api('/api/public-settings', { timeoutMs: 8000 }); if (s && typeof s === 'object') settings = { ...settings, ...s }; } catch {}
  applyLang(); drawDailyAd();
}
setInterval(() => { // online duration ticks live every second (Admin + driver home pill/profile)
  document.querySelectorAll('[data-online-since]').forEach(el => { const ms = Date.now() - Number(el.dataset.onlineSince); el.textContent = el.dataset.timer ? fmtClock(ms) : fmtDur(ms); });
  document.querySelectorAll('[data-online-today]').forEach(el => { el.textContent = fmtDur(Number(el.dataset.onlineToday) + (Date.now() - Number(el.dataset.onlineAt))); });
}, 1000);
// 5-second auto-refresh (Book-page live cab / driver / admin), preserving
// booking form input by only redrawing the live-cab data box.
setInterval(() => {
  pingDevice(); // links device to logged-in user once identity is known
  if (view === 'driver') refreshDriver();
  if (view === 'admin') refreshAdmin(); // refreshAdmin itself skips redraw while typing/modal open
  if (view === 'book' && trackBooking && ['waiting', 'offered', 'accepted', 'reached', 'odo_saved', 'started'].includes(trackBooking.status)) {
    api('/api/lookup', { body: { phone: trackBooking.phone, code: trackBooking.code } }, 'customer').then(r => {
      const wasActive = trackBooking.status !== 'completed';
      trackBooking = r.booking; drawTrack();
      if (wasActive && trackBooking.status === 'completed') { maybeShowTripThanks(trackBooking, true); loadMyTrips(); } // thank-you popup once + refresh My trips
    }).catch(() => {});
  }
}, 5000);
async function verifyRememberedLogin() { // background, all roles in parallel;
  // a slow/hung /api/me must NEVER delay the first render (old code chained
  // customer->driver->admin->settings before render: up to ~48s of loading).
  await Promise.all(['customer', 'driver', 'admin'].map(async role => {
    if (!token(role)) return;
    try {
      const me = await api('/api/me', { timeoutMs: 8000 }, role);
      if (me.token) saveToken(role, me.token); // sliding renewal
      if (role === 'customer' && me.name) { store.set('yt_cust_name', me.name); store.set('yt_cust_phone', me.phone || ''); }
    } catch (e) {
      if (e.status === 401) { clearToken(role); // stale login: redraw that view to login form
        if ((role === 'driver' && view === 'driver') || (role === 'admin' && view === 'admin') || (role === 'customer' && view === 'book')) render(); }
      // network error: keep login, page already rendered
    }
  }));
}
// INSTANT first render with built-in defaults; settings/login-verify/ad all
// load in the background and update the page when they arrive.
applyLang(); render(); drawSupport();
pingDevice(true);
loadSettings();
verifyRememberedLogin().then(() => pingDevice());

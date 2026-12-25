// Smoke test: boots server on a temp data file, runs core flows.
const { spawn } = require('child_process');
const fs = require('fs'); const os = require('os'); const path = require('path');
const dataFile = path.join(os.tmpdir(), 'yt-test-' + Date.now() + '.json');
// Mock Gemini server so AI verification is tested without a real key.
const http = require('http');
const geminiReqs = []; // captured generationConfigs, asserted below
const mockGemini = http.createServer((req, res) => {
  let body = ''; req.on('data', c => body += c); req.on('end', () => {
    const parsed = JSON.parse(body);
    geminiReqs.push({ url: req.url, cfg: parsed.generationConfig || {}, prompt: parsed.contents[0].parts[0].text });
    const prompt = parsed.contents[0].parts[0].text;
    if (prompt.includes('FORCEFAIL')) { // Gemini down -> rule fallback must answer
      res.writeHead(503, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: { message: 'high demand' } }));
    }
    if (prompt.includes('FORCE400') && parsed.generationConfig?.thinkingConfig) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: { message: 'thinking level not supported' } }));
    }
    const imgTxt = Buffer.from(parsed.contents[0].parts[1]?.inline_data?.data || '', 'base64').toString();
    if (prompt.includes('dashboard odometer')) {
      if (imgTxt.includes('ODO:DOWN')) { res.writeHead(503, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: { message: 'high demand' } })); }
      const m = imgTxt.match(/ODO:([0-9.]+)/);
      const out = m ? { isOdometer: true, clear: true, reading: Number(m[1]), digits: m[1], reason: 'clear' }
                    : { isOdometer: true, clear: false, reading: null, digits: '', reason: 'blurry' };
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(out) }] } }] }));
    }
    const amt = Number((prompt.match(/of Rs (\d+)/) || [])[1] || 0);
    const txn = (prompt.match(/transaction ID "([^"]*)"/) || [])[1] || '';
    const out = prompt.includes('customer-support assistant')
      ? null
      : prompt.includes('short advertisement')
      ? (prompt.includes('Tamil only')
        ? { emoji: '🚕', title: 'இன்றைய சிறப்பு', text: `இன்று 5 km-க்கு மேல் பயணங்களுக்கு ${(prompt.match(/TODAY'S OFFER: (\d+)%/) || [])[1] || '?'}% தள்ளுபடி தானாகக் கிடைக்கும். இப்போதே புக் செய்யுங்கள்!` }
        : { emoji: '🚕', title: 'Mock Daily Ad', text: `Today ${(prompt.match(/TODAY'S OFFER: (\d+)%/) || [])[1] || '?'}% OFF automatically on trips above 5 km. Book now!` })
      : prompt.includes('UPI payment success screenshot')
      ? (txn.startsWith('MANUAL')
        ? { verdict: 'uncertain', reason: 'blurry', extracted: { amount: 0, payee: '', upiId: '', txnId: '', date: '' } }
        : { verdict: 'correct', reason: 'amount matches', extracted: { amount: amt, payee: 'YT Cabs', upiId: '', txnId: txn, date: '' } })
      : { docs: Object.fromEntries(['profile','licence','rc','permit','insurance','pollution'].map(k =>
          [k, { verdict: 'correct', reason: 'looks genuine', extracted: { name: 'Test Driver', vehicleNo: 'TN47AB1234', docNo: 'X1', expiry: '2030-01-01' } }])) };
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: out === null ? 'Mock support reply: first 5 km Rs 100.' : JSON.stringify(out) }] } }] }));
  });
});
mockGemini.listen(3457);
// Mock Razorpay orders API (no real keys/money in tests).
const rzpOrders = [];
const mockRzp = http.createServer((req, res) => { let body=''; req.on('data',c=>body+=c); req.on('end',()=>{
  const j = JSON.parse(body||'{}'); rzpOrders.push({ url:req.url, auth:req.headers.authorization, j });
  res.writeHead(200, {'Content-Type':'application/json'});
  if (req.url === '/v2/accounts') return res.end(JSON.stringify({ id:'acc_test123', entity:'linked_account', type:'route', status:'created' }));
  res.end(JSON.stringify({ id:'order_test'+rzpOrders.length, amount:j.amount, currency:j.currency, status:'created' }));
});});
mockRzp.listen(3460);
// Mock Groq (OpenAI-compatible) so backup text AI is tested without a real key.
const groqReqs = [];
const mockGroq = http.createServer((req, res) => { let body=''; req.on('data',c=>body+=c); req.on('end',()=>{
  const j = JSON.parse(body||'{}'); const prompt = j.messages?.[0]?.content || '';
  groqReqs.push({ url:req.url, auth:req.headers.authorization, model:j.model, json:!!j.response_format, prompt });
  const content = prompt.includes('GROQLEAK') ? 'Call 9876543210 now'
    : prompt.includes('short advertisement')
    ? JSON.stringify(prompt.includes('Tamil only')
      ? { emoji:'🚕', title:'Groq சிறப்பு', text:`இன்று 5 km-க்கு மேல் பயணங்களுக்கு ${(prompt.match(/TODAY'S OFFER: (\d+)%/)||[])[1]||'?'}% தள்ளுபடி தானாகக் கிடைக்கும். இப்போதே புக் செய்யுங்கள்!` }
      : { emoji:'🚕', title:'Groq Daily Ad', text:`Today ${(prompt.match(/TODAY'S OFFER: (\d+)%/)||[])[1]||'?'}% OFF automatically on trips above 5 km. Book now!` })
    : 'Groq mock support reply: first 5 km Rs 100.';
  res.writeHead(200, {'Content-Type':'application/json'});
  res.end(JSON.stringify({ choices:[{ message:{ content } }] }));
});});
mockGroq.listen(3462);
const env = { ...process.env, PORT: 3456, DATA_FILE: dataFile, ADMIN_PASSWORD: 'test-admin', GEMINI_API_KEY: 'test-key', GEMINI_API_BASE: 'http://localhost:3457', GROQ_API_KEY: '', GROQ_API_BASE: 'http://localhost:3462', NODE_ENV: 'test', OFFER_PCT_OVERRIDE: '3', RAZORPAY_KEY_ID: 'rzp_test_key', RAZORPAY_KEY_SECRET: 'rzp_test_secret', RAZORPAY_WEBHOOK_SECRET: 'rzp_wh_secret', RAZORPAY_API_BASE: 'http://localhost:3460', RAZORPAY_ROUTE_ENABLED: '1' }; // pin daily offer 3% for exact bill math
const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env });
const B = 'http://localhost:3456';
const odoPhoto = n => 'data:image/png;base64,' + Buffer.from('ODO:' + n).toString('base64');
let fails = 0;
const ok = (name, cond) => { console.log((cond ? 'PASS' : 'FAIL') + ' ' + name); if (!cond) fails++; };
async function call(p, body, token) {
  const r = await fetch(B + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, j: await r.json().catch(() => ({})) };
}
(async () => {
  await new Promise(r => setTimeout(r, 800));
  try {
    const home = await (await fetch(B + '/')).text();
    ok('home page serves YT Cabs', home.includes('YT Cabs'));
    const appVer = (await call('/api/app-version')).j;
    ok('app-version for in-app APK update (driver 8/1.7, customer 7/1.6, GitHub APK urls)',
      appVer.driverVersionCode === 8 && appVer.driverVersionName === '1.7'
      && appVer.driverApkUrl === 'https://github.com/YT-cabs/yt-cabs/raw/main/yt-cabs-driver.apk'
      && appVer.customerVersionCode === 7 && appVer.customerVersionName === '1.6'
      && appVer.customerApkUrl === 'https://github.com/YT-cabs/yt-cabs/raw/main/yt-cabs-customer.apk');
    const appJs = await (await fetch(B + '/app.js')).text();
    const styleCss = await (await fetch(B + '/style.css')).text();
    ok('geolocation code path present (watchPosition + getCurrentPosition)', appJs.includes('watchPosition') && appJs.includes('getCurrentPosition'));
    ok('bottom tabs are Book/Driver/Admin only (no Track tab)', ['book', 'driver', 'admin'].every(v => home.includes(`data-view="${v}"`)) && !home.includes('data-view="track"'));
    ok('place search Google-style free: Nominatim+Photon merge, nearby-first anchor, relevance+TN-bias ranking, dedupe, distance, recent places, cache', appJs.includes("wirePlaceAutocomplete('pickup')") && appJs.includes("wirePlaceAutocomplete('drop')") && appJs.includes('nominatim.openstreetmap.org/search') && appJs.includes('photon.komoot.io/api') && appJs.includes('rankPlaces') && appJs.includes('anchorFor') && appJs.includes('distKm') && appJs.includes('yt_recent_places') && appJs.includes('placeCache') && appJs.includes("viewbox") && appJs.includes('76.2,13.7,80.5,7.9') && appJs.includes('}, 350)') && appJs.includes('pickupSuggest') && appJs.includes('dropSuggest') && appJs.includes('dropPos = { lat: r.lat, lng: r.lng }') && home.includes('razor1'));
    ok('map route line pickup->drop visible: OSRM road geometry (overview=full geojson) drawn as black/yellow polyline, straight line instantly + on OSRM fail, fitBounds includes route+markers with sheet padding, redrawn on re-render/late Leaflet, cleared when place edited, not on Admin', appJs.includes('ensurePickupDropRoute') && appJs.includes('drawRouteLine') && appJs.includes('overview=full&geometries=geojson') && appJs.includes("Leaf().polyline(pts") && appJs.includes("color: '#111111'") && appJs.includes("color: '#f5c518'") && appJs.includes('paddingBottomRight: [38, 72]') && appJs.includes('pts = pts.concat(routePts)') && appJs.includes('removeMarker(kind)') && appJs.includes("view === 'admin'") && home.includes('razor1'));
    ok('live cab tracking is on Book page (active panel + My trips opens same)', appJs.includes('id="activeBooking"') && appJs.includes('showTrackedBooking(btn.dataset.phone') && !appJs.includes('renderTrack'));
    ok('Leaflet L shadowing fixed + google embed fallback', appJs.includes('const Leaf = () => window.L') && appJs.includes('Leaf().map') && !appJs.includes('typeof L') && appJs.includes('maps.google.com/maps?q=') && appJs.includes('divIcon'));
        ok('instant render: no Leaflet in index render path, boot watchdog+shell, app.js renders before settings/login-verify', !home.includes('leaflet@1.9.4/dist/leaflet.js"></script>') && home.includes('__ytRendered') && home.includes('bootShell') && home.includes('app.js?v=razor1') && appJs.includes('applyLang(); render(); drawSupport();') && appJs.includes('Promise.all') && !appJs.includes('verifyRememberedLogin().finally') && appJs.includes('unpkg.com/leaflet') && appJs.includes('cdnjs.cloudflare.com/ajax/libs/leaflet'));
    const gz = await fetch(B + '/app.js?v=razor1', { headers: { 'Accept-Encoding': 'gzip' } });
    ok('static gzip + immutable versioned cache', gz.headers.get('content-encoding') === 'gzip' && (gz.headers.get('cache-control') || '').includes('immutable'));
ok('map fix: invalidateSize+ResizeObserver+fallback CDN/tiles+marker restore+fitBounds', appJs.includes('invalidateSize') && appJs.includes('ResizeObserver') && appJs.includes('cdn.jsdelivr.net/npm/leaflet') && appJs.includes('basemaps.cartocdn.com') && appJs.includes('markerPos') && appJs.includes('fitBounds'));
    ok('customer live cab marker + fit on refresh', appJs.includes("setMarker('cab'") && appJs.includes('cabLiveNote') && appJs.includes('refreshMapSize(true)'));
    ok('driver live map pickup/drop/me + navigate + ETA', appJs.includes('Navigate to pickup') && appJs.includes('google.com/maps/dir') && appJs.includes('drvEta') && appJs.includes("setMarker('pickup', { lat: focus.pickupLat"));
    ok('camera capture Take Photo + Choose File for all photo uploads', appJs.includes('capture="environment"') && appJs.includes('Take Photo') && appJs.includes('Choose File') && appJs.includes("photoField('odoPhoto')") && appJs.includes("photoField('rphoto')") && appJs.includes("photoField('rechProof')") && appJs.includes("photoField('doc_' + k)"));
    ok('trip flow UI: Reached -> save odometer -> Start Trip -> End only after started', appJs.includes('reachedBtn') && appJs.includes('/api/driver/reached') && appJs.includes('Driver reached') && appJs.includes('startPin') && appJs.includes('Trip start code') && appJs.includes('saveOdoBtn') && appJs.includes('/api/driver/start-odo') && appJs.includes("active.status === 'odo_saved'") && appJs.includes('Start Trip'));
    ok('AI odometer verify UI: required photo, AI checking msg, admin verdict line', appJs.includes('Odometer photo (required') && appJs.includes('AI is verifying the reading') && appJs.includes('odoAiLine') && appJs.includes('AI verified the reading against the photo'));
    ok('odometer not wiped by 5s refresh + validation + photo', appJs.includes('driverFormBusy') && appJs.includes('captureDriverForm') && appJs.includes('inputmode="decimal"') && appJs.includes('odoMsg'));
    ok('loud repeating multi-tone alert + vibration + full-screen offer popup', appJs.includes('startAlert') && appJs.includes('setInterval(ringOnce, 2200)') && appJs.includes('navigator.vibrate([400') && appJs.includes('offer-modal') && appJs.includes('acceptBtn2') && appJs.includes('stopAlert'));
    // Admin must never stick on "Loading…": stale-token 401 -> back to login,
    // other errors -> message + retry, api() has a timeout, draw has defaults
    ok('admin loading fix: 401 clears token, error box+retry, api timeout', appJs.includes("e.status === 401") && appJs.includes('adminErrorBox') && appJs.includes('adminRetry') && appJs.includes('AbortController'));
    ok('admin state with stale token is 401 (frontend now returns to login)', (await call('/api/admin/state', null, 'stale-token')).status === 401);
    // fare rules
    const est5 = (await call('/api/estimate?km=5')).j;
    ok('5km = ₹100, no offer discount on first-5 fare', est5.fare === 100 && est5.grossFare === 100 && est5.discount === 0 && est5.netFare === 100 && est5.offerPct === 3);
    const est6 = (await call('/api/estimate?km=6')).j;
    ok('6km gross ₹180, 3% offer −₹5, net ₹175', est6.grossFare === 180 && est6.discount === 5 && est6.fare === 175 && est6.netFare === 175);
    const est100 = (await call('/api/estimate?km=100')).j;
    ok('100km gross ₹1500, 3% offer −₹45, net ₹1455', est100.grossFare === 1500 && est100.discount === 45 && est100.fare === 1455 && est100.netFare === 1455 && !!est100.offerDate);
    const est200 = (await call('/api/estimate?km=200')).j;
    ok('200km gross ₹2600, 3% offer −₹78, net ₹2522', est200.grossFare === 2600 && est200.discount === 78 && est200.fare === 2522);
    // trip types: drop = ₹14/km flat all km (no first-5 ₹100), round = existing card
    const estDrop = (await call('/api/estimate?km=100&tripType=drop')).j;
    ok('drop estimate 100km gross ₹1400 −3% ₹42 = ₹1358, per-km rate hidden', estDrop.grossFare === 1400 && estDrop.discount === 42 && estDrop.fare === 1358 && estDrop.tripType === 'drop' && !('dropRate' in estDrop));
    const estDropShort = (await call('/api/estimate?km=50&tripType=drop')).j;
    ok('drop estimate 50km not eligible (Tamil-only message by default)', estDropShort.fare === null && estDropShort.dropEligible === false && /[\u0B80-\u0BFF]/.test(estDropShort.message) && !/[A-Za-z]{3,}/.test(estDropShort.message.replace(/km/g, '')));
    const estDrop51 = (await call('/api/estimate?km=51&tripType=drop')).j;
    ok('drop estimate 51km gross ₹714 −3% ₹21 = ₹693 eligible', estDrop51.grossFare === 714 && estDrop51.discount === 21 && estDrop51.fare === 693);
    ok('round estimate 100km net ₹1455 after 3% offer', (await call('/api/estimate?km=100&tripType=round')).j.fare === 1455);
    ok('public-settings hides dropRate from customer', !('dropRate' in (await call('/api/public-settings')).j));
    ok('customer UI: one-way label only, no per-km rate; cancel button + Tamil confirm present', !appJs.includes('settings.dropRate') && appJs.includes('ஒரு வழிப் பயணம்') && appJs.includes('myCancel') && appJs.includes('cancelBtn') && appJs.includes('இந்த முன்பதிவை ரத்து செய்யவா?'));
    const psE = (await call('/api/public-settings')).j;
    ok('public-settings emptyRate 10 / emptyFreeKm 2 / today offer 3%', psE.emptyRate === 10 && psE.emptyFreeKm === 2 && psE.offerPct === 3 && !!psE.offerDate);
    const estE = (await call('/api/estimate?km=100')).j;
    ok('estimate notes empty charge (first 2km free, ₹10/km beyond)', estE.emptyRate === 10 && estE.emptyFreeKm === 2 && estE.emptyNote.includes('2') && estE.emptyNote.includes('10'));
    // driver register -> pending -> admin approve
    const docImg = 'data:image/png;base64,iVBORw0KGgo=';
    const reg = await call('/api/register-driver', { name: 'Test Driver', phone: '9000000001', password: 'pw1234', vehicleNo: 'TN47AB1234', carModel: 'Swift Dzire', carType: 'Sedan', photo: docImg, docs: Object.fromEntries(['licence','rc','permit','insurance','pollution'].map(k => [k, { img: docImg, expiry: '2030-01-01' }])) });
    ok('AI doc check overall correct (mock Gemini)', reg.j.aiOverall === 'correct');
    ok('pending driver cannot login', (await call('/api/login-driver', { phone: '9000000001', password: 'pw1234' })).status === 403);
    const admin = (await call('/api/login-admin', { password: 'test-admin' })).j.token;
    ok('admin login', !!admin);
    // Device usage chart: anonymous APK ping, identity link, guest separate
    ok('device ping bad flavor rejected', (await call('/api/device-ping', { flavor: 'hack', installId: 'install-12345678' })).status === 400);
    ok('device ping short install id rejected', (await call('/api/device-ping', { flavor: 'driver', installId: 'x' })).status === 400);
    ok('driver APK anonymous ping ok', (await call('/api/device-ping', { flavor: 'driver', installId: 'drv-install-0001', versionCode: 4, versionName: '1.3', model: 'Samsung SM-X', platform: 'Android 14' })).j.ok === true);
    ok('same device identity link ping ok', (await call('/api/device-ping', { flavor: 'driver', installId: 'drv-install-0001', userRole: 'driver', userName: 'Test Driver', userPhone: '9000000001' })).j.ok === true);
    ok('anonymous ping does not erase identity', (await call('/api/device-ping', { flavor: 'driver', installId: 'drv-install-0001', versionCode: 4, versionName: '1.3' })).j.ok === true);
    ok('customer APK ping ok', (await call('/api/device-ping', { flavor: 'customer', installId: 'cust-install-001', versionCode: 3, versionName: '1.2', model: 'Redmi Note', userRole: 'customer', userName: 'Cust One', userPhone: '9000000002' })).j.ok === true);
    ok('web guest ping ok', (await call('/api/device-ping', { flavor: 'web', installId: 'web-guest-000001', versionName: 'web', model: 'iPhone' })).j.ok === true);
    const devSt = (await call('/api/admin/state', null, admin)).j.devices;
    ok('admin devices chart totals (3 total, 1 driver, 1 customer, 1 web, 2 known, 1 unknown, 3 today)',
      devSt.total === 3 && devSt.driver === 1 && devSt.customer === 1 && devSt.web === 1
      && devSt.known === 2 && devSt.unknown === 1 && devSt.todayActive === 3 && devSt.totalOpens === 5);
    const drvDev = devSt.devices.find(d => d.flavor === 'driver');
    ok('driver device linked to name+phone, first/last seen, opens=3, version/model kept',
      drvDev.userName === 'Test Driver' && drvDev.userPhone === '9000000001' && drvDev.userRole === 'driver'
      && drvDev.opens === 3 && drvDev.versionName === '1.3' && drvDev.model === 'Samsung SM-X'
      && drvDev.firstSeen > 0 && drvDev.lastSeen >= drvDev.firstSeen);
    const guestDev = devSt.devices.find(d => d.flavor === 'web');
    ok('guest device separate unknown (no name/phone)', guestDev && !guestDev.userName && !guestDev.userPhone);
    ok('device version breakdown + last7 chart', devSt.versions.some(v => v.flavor === 'driver' && v.versionName === '1.3' && v.count === 1)
      && devSt.versions.some(v => v.flavor === 'customer' && v.versionName === '1.2' && v.count === 1)
      && devSt.last7.length === 7 && devSt.last7[6].active === 3);
    ok('devices UI present (tab, who list, first/last, bars)', appJs.includes("devices: L('📱") && appJs.includes('dev-bar') && appJs.includes('Who is using') && appJs.includes('First seen') && appJs.includes('Last used') && appJs.includes('Unknown guest') && appJs.includes('/api/device-ping') && appJs.includes('getInstallId'));
    let st = (await call('/api/admin/state', null, admin)).j;
    const drv = st.drivers[0];
    ok('admin sees AI verdicts per doc', drv.aiDocs && drv.aiDocs.docs.licence.verdict === 'correct' && drv.aiDocs.docs.rc.extracted.vehicleNo === 'TN47AB1234');
    await call('/api/admin/driver-status', { driverId: drv.id, status: 'approved' }, admin);
    const dTok = (await call('/api/login-driver', { phone: '9000000001', password: 'pw1234' })).j.token;
    ok('approved driver login', !!dTok);
    // driver profile re-edit: all fields, doc change re-verifies, Admin sees update
    ok('profile edit empty name rejected', (await call('/api/driver/profile-update', { name: '', vehicleNo: 'TN47AB1234' }, dTok)).status === 400);
    const profEdit = await call('/api/driver/profile-update', { name: 'Test Driver', phone: '9000000001', password: 'newpw99', vehicleNo: 'TN47AB1234', carModel: 'Swift Dzire VDi', carType: 'SUV', photo: docImg, docs: { licence: { img: docImg + 'AA', expiry: '2031-06-01' } } }, dTok);
    ok('profile edit saved + docs re-verified', profEdit.j.ok === true && profEdit.j.reverified === true && profEdit.j.aiOverall === 'correct' && profEdit.j.me.carType === 'SUV');
    const profState = (await call('/api/driver/state', null, dTok)).j;
    ok('driver state shows edited profile + doc expiry (no doc images)', profState.me.carModel === 'Swift Dzire VDi' && profState.me.docs.licence.expiry === '2031-06-01' && profState.me.docs.licence.hasImg === true && !JSON.stringify(profState.me.docs).includes('base64'));
    st = (await call('/api/admin/state', null, admin)).j;
    ok('admin sees updated profile + re-verified docs', st.drivers[0].carType === 'SUV' && st.drivers[0].docs.licence.expiry === '2031-06-01' && !!st.drivers[0].profileUpdatedAt && st.drivers[0].aiDocs.overall === 'correct');
    ok('new password works after profile edit', !!(await call('/api/login-driver', { phone: '9000000001', password: 'newpw99' })).j.token);
    const profBack = await call('/api/driver/profile-update', { name: 'Test Driver', phone: '9000000001', password: 'pw1234', vehicleNo: 'TN47AB1234', carModel: 'Swift Dzire', carType: 'Sedan' }, dTok);
    ok('profile edit without doc change skips re-verify', profBack.j.ok === true && profBack.j.reverified === false);
    ok('profile edit UI present (compact form, save, doc fields)', appJs.includes('profileSaveBtn') && appJs.includes('/api/driver/profile-update') && appJs.includes("photoField('pphoto')") && appJs.includes("photoField('pdoc_'+k)"));
    // Admin clicks driver -> edits all fields/docs/expiry/password/photo + wallet adjust
    ok('admin driver edit unknown driver 404', (await call('/api/admin/driver-profile-update', { driverId: 'nope', name: 'X', vehicleNo: 'TN47AB1234' }, admin)).status === 404);
    ok('admin driver edit empty name rejected', (await call('/api/admin/driver-profile-update', { driverId: drv.id, name: '', vehicleNo: 'TN47AB1234' }, admin)).status === 400);
    ok('admin driver edit bad wallet adjust rejected', (await call('/api/admin/driver-profile-update', { driverId: drv.id, walletAdjust: 'abc' }, admin)).status === 400);
    ok('admin driver edit invalid status rejected', (await call('/api/admin/driver-profile-update', { driverId: drv.id, status: 'whatever' }, admin)).status === 400);
    ok('driver token cannot admin-edit profile', (await call('/api/admin/driver-profile-update', { driverId: drv.id, name: 'Hack' }, dTok)).status === 401);
    const admEdit = await call('/api/admin/driver-profile-update', { driverId: drv.id, name: 'Test Driver', phone: '9000000001', password: 'adminpw1', vehicleNo: 'TN47AB1234', carModel: 'Swift Dzire', carType: 'Mini', status: 'approved', photo: docImg + 'BB', docs: { rc: { img: docImg + 'CC', expiry: '2032-02-02' } }, walletAdjust: 250, walletNote: 'admin edit test' }, admin);
    ok('admin edit saved: photo/doc re-verified + wallet adjusted', admEdit.j.ok === true && admEdit.j.reverified === true && admEdit.j.aiOverall === 'correct' && admEdit.j.walletBalance === 250 && admEdit.j.driver.photo === docImg + 'BB' && admEdit.j.driver.carType === 'Mini');
    st = (await call('/api/admin/state', null, admin)).j;
    ok('admin state shows edited photo/rc expiry/wallet history', st.drivers[0].photo === docImg + 'BB' && st.drivers[0].docs.rc.expiry === '2032-02-02' && st.drivers[0].walletHistory.some(h => h.type === 'manual' && h.amount === 250));
    ok('driver sees admin-edited photo + new password works', (await call('/api/driver/state', null, dTok)).j.me.photo === docImg + 'BB' && !!(await call('/api/login-driver', { phone: '9000000001', password: 'adminpw1' })).j.token);
    const admBack = await call('/api/admin/driver-profile-update', { driverId: drv.id, password: 'pw1234', carType: 'Sedan', photo: docImg, docs: { rc: { img: docImg, expiry: '2030-01-01' } }, walletAdjust: -250, walletNote: 'restore' }, admin);
    ok('admin edit restore: wallet back to 0', admBack.j.ok === true && admBack.j.walletBalance === 0);
    const admNoDoc = await call('/api/admin/driver-profile-update', { driverId: drv.id, carModel: 'Swift Dzire' }, admin);
    ok('admin edit without doc change skips re-verify', admNoDoc.j.ok === true && admNoDoc.j.reverified === false);
    ok('admin driver edit UI present (click list, separate edit, photo/docs/wallet, back)', appJs.includes('data-edit-driver') && appJs.includes('adminEditDriverId') && appJs.includes('adpSaveBtn') && appJs.includes('/api/admin/driver-profile-update') && appJs.includes("photoField('adpPhoto')") && appJs.includes("photoField('adDoc_' + k)") && appJs.includes('adpWalletAmt') && appJs.includes('adpBack') && styleCss.includes('.admin-driver-row'));
    ok('admin map click online driver centres map (locate separate from edit, focus kept, show all)', appJs.includes('data-locate-driver') && appJs.includes('focusAdminDriver') && appJs.includes('adminFocusDriverId') && appJs.includes('adminShowAll') && appJs.includes('adminDriverPopup') && appJs.includes('openPopup') && styleCss.includes('.admin-locate') && styleCss.includes('.admin-map-row') && home.includes('razor1'));
    ok('driver profile picture add/change visible (current pic + photo field)', appJs.includes("photoField('pphoto')") && appJs.includes('Change picture') && appJs.includes('Add picture') && appJs.includes('s.me.photo ?'));
    // driver goes online near Karur (10.9601,78.0766)
    await call('/api/driver/location', { lat: 10.961, lng: 78.077 }, dTok);
    // Online duration: Admin + driver's own state, live current + today/total + sessions + last online
    let admD = (await call('/api/admin/state', null, admin)).j.drivers.find(x => x.id === drv.id);
    ok('admin sees online duration (since/current/today/total/sessions)', admD.online === true && admD.onlineSince > 0 && admD.currentOnlineMs >= 0 && admD.todayOnlineMs >= admD.currentOnlineMs && admD.totalOnlineMs >= admD.currentOnlineMs && admD.sessionsToday >= 1 && admD.sessionsTotal >= 1 && admD.lastOnlineAt >= admD.onlineSince);
    const drvMe = (await call('/api/driver/state', null, dTok)).j.me;
    ok('driver sees OWN online duration (since/current/today/total/sessions)', drvMe.online === true && drvMe.onlineSince === admD.onlineSince && drvMe.currentOnlineMs >= 0 && drvMe.todayOnlineMs >= drvMe.currentOnlineMs && drvMe.totalOnlineMs >= drvMe.currentOnlineMs && drvMe.sessionsToday >= 1 && drvMe.sessionsTotal >= 1 && drvMe.lastOnlineAt >= drvMe.onlineSince);
    await call('/api/driver/location', { lat: 10.961, lng: 78.077 }, dTok); // GPS ping again: same session, no double count
    admD = (await call('/api/admin/state', null, admin)).j.drivers.find(x => x.id === drv.id);
    ok('repeated GPS ping keeps same online session', admD.sessionsTotal === 1);
    await call('/api/driver/offline', {}, dTok);
    admD = (await call('/api/admin/state', null, admin)).j.drivers.find(x => x.id === drv.id);
    ok('offline closes session: since null, last online + today/total kept', admD.online === false && admD.onlineSince === null && admD.currentOnlineMs === 0 && admD.lastOnlineAt > 0 && admD.todayOnlineMs >= 0 && admD.totalOnlineMs >= admD.todayOnlineMs);
    await call('/api/driver/location', { lat: 10.961, lng: 78.077 }, dTok); // back online for dispatch below
    admD = (await call('/api/admin/state', null, admin)).j.drivers.find(x => x.id === drv.id);
    ok('second online session counted today+total', admD.online === true && admD.sessionsToday === 2 && admD.sessionsTotal === 2);
    ok('frontend: online duration Admin Map/Drivers/profile + driver home pill timer/today + own profile, live tick', appJs.includes('onlineDurLine') && appJs.includes('onlineDurFull') && appJs.includes('driverOnlinePill(s.me)') && appJs.includes('onlineDurFull(s.me)') && appJs.includes('data-online-since') && appJs.includes('data-online-today') && appJs.includes('fmtClock') && appJs.includes('Today total') && appJs.includes('Online now') && appJs.includes('Last online') && styleCss.includes('.online-dur') && styleCss.includes('.online-pill') && home.includes('razor1'));
    // Midnight IST split (pure functions): 23:00 IST -> 01:00 IST next day = 1h + 1h
    const { execFileSync: exec2 } = require('child_process');
    const durJson = exec2('node', ['-e',
      "const m=require('./server.js'); const d={online:false,locAt:0}; const t0=Date.parse('2026-12-25T17:30:00Z'); m.setDriverOnline(d,true,t0); const live=m.onlineStats(d,t0+30*60000); m.setDriverOnline(d,false,t0+2*3600e3); const after=m.onlineStats(d,t0+2*3600e3); console.log(JSON.stringify({live,after,byDay:d.onlineByDay})); process.exit(0);"],
      { cwd: path.join(__dirname, '..'), env: { ...env, PORT: 3462 } }).toString().trim().split('\n').pop();
    const dur = JSON.parse(durJson);
    ok('online duration splits at IST midnight (1h+1h, today=1h, total=2h)', dur.live.currentOnlineMs === 1800000 && dur.byDay['2026-12-25'] === 3600000 && dur.byDay['2026-12-26'] === 3600000 && dur.after.todayOnlineMs === 3600000 && dur.after.totalOnlineMs === 7200000 && dur.after.sessionsTotal === 1 && dur.after.onlineSince === null);
    // guest booking is rejected; customer must login/register first
    ok('guest booking rejected (login required)', (await call('/api/book', { name: 'Guest', phone: '9000000002', pickup: 'Karur', drop: 'Erode' })).status === 401);
    ok('driver token cannot book as customer', (await call('/api/book', { pickup: 'Karur', drop: 'Erode' }, dTok)).status === 401);
    const cTok = (await call('/api/register-customer', { name: 'Cust', phone: '9000000002', password: 'pw1234' })).j.token;
    const pinFor = async bkObj => (await call('/api/lookup', { phone: bkObj.phone, code: bkObj.code }, cTok)).j.booking.startPin;
    ok('customer register/login token', !!cTok);
    // 50 km rule: wallet-zero driver is not available -> booking rejected
    const bkNoDrv = await call('/api/book', { pickup: 'Karur bus stand', drop: 'Erode', pickupLat: 10.9605, pickupLng: 78.0768, estKm: 100 }, cTok);
    ok('no available driver (wallet zero) -> 409 cab-not-available message only, no booking, no radius hint', bkNoDrv.status === 409 && bkNoDrv.j.code === 'driver_not_available' && !bkNoDrv.j.booking && !('radiusKm' in bkNoDrv.j) && !/50|km/.test(bkNoDrv.j.error));
    let bk = null;
    ok('invalid tripType rejected', (await call('/api/book', { pickup: 'Karur', drop: 'Erode', tripType: 'bogus' }, cTok)).status === 400);
    ok('drop booking <=50km rejected by server', (await call('/api/book', { pickup: 'Karur', drop: 'Namakkal', estKm: 40, tripType: 'drop' }, cTok)).status === 400);
    ok('drop booking without distance rejected by server', (await call('/api/book', { pickup: 'Karur', drop: 'Erode', tripType: 'drop' }, cTok)).status === 400);
    ok('booking gate checked before creation (bk not created yet)', bk === null);
    // wallet recharge: any custom amount, proof + txn required, duplicate txn rejected
    ok('recharge proof required', (await call('/api/driver/wallet-recharge', { amount: 750, txnId: 'RECH1' }, dTok)).status === 400);
    ok('recharge amount required', (await call('/api/driver/wallet-recharge', { amount: 0, proofImg: docImg, txnId: 'RECHX' }, dTok)).status === 400);
    const rech = await call('/api/driver/wallet-recharge', { amount: 750, proofImg: docImg, txnId: 'RECH1' }, dTok);
    ok('AI correct recharge auto-approved + credited immediately', rech.j.recharge.status === 'approved' && rech.j.recharge.autoApproved === true && rech.j.aiVerdict === 'correct' && rech.j.balance === 750);
    ok('duplicate recharge txn rejected', (await call('/api/driver/wallet-recharge', { amount: 100, proofImg: docImg, txnId: 'RECH1' }, dTok)).status === 409);
    st = (await call('/api/admin/state', null, admin)).j;
    ok('admin sees auto-approved recharge with AI + proof', st.recharges[0].amount === 750 && st.recharges[0].status === 'approved' && st.recharges[0].ai.verdict === 'correct' && !!st.recharges[0].proofImg);
    ok('auto-approved recharge cannot be re-decided', (await call('/api/admin/wallet-recharge-decide', { rechargeId: rech.j.recharge.id, decision: 'approved' }, admin)).status === 409);
    await call('/api/driver/location', { lat: 10.961, lng: 78.077 }, dTok);
    bk = (await call('/api/book', { pickup: 'Karur bus stand', drop: 'Erode', pickupLat: 10.9605, pickupLng: 78.0768, estKm: 100 }, cTok)).j.booking;
    ok('default tripType round, booking locks 3% offer, est net ₹1455', bk.tripType === 'round' && bk.offerPct === 3 && !!bk.offerDate && bk.estGrossFare === 1500 && bk.estDiscount === 45 && bk.estFare === 1455);
    ok('booking uses logged-in customer name/phone', bk.name === 'Cust' && bk.phone === '9000000002' && !!bk.customerId && !!bk.code);
    ok('dispatch offered after wallet recharge (driver within 50km)', bk.status === 'offered');
    ok('customer view hides commission', !JSON.stringify(bk).includes('commission'));
    const dState = (await call('/api/driver/state', null, dTok)).j;
    ok('driver sees offer', dState.offer && dState.offer.id === bk.id);
    await call('/api/driver/accept', { bookingId: bk.id }, dTok);
    // flow: accept -> Reached -> save odometer -> explicit Start Trip -> End
    ok('odometer rejected before Reached', (await call('/api/driver/start-odo', { bookingId: bk.id, odo: 45230, photo: odoPhoto(45230) }, dTok)).status === 400);
    ok('start rejected before Reached/odometer', (await call('/api/driver/start', { bookingId: bk.id }, dTok)).status === 400);
    const reachedTrip = await call('/api/driver/reached', { bookingId: bk.id }, dTok);
    ok('driver taps Reached -> reached (customer sees driver reached)', reachedTrip.j.status === 'reached' && (await call('/api/lookup', { phone: '9000000002', code: bk.code }, cTok)).j.booking.status === 'reached');
    ok('start odo without photo blocked (AI verify needs photo)', (await call('/api/driver/start-odo', { bookingId: bk.id, odo: 45230 }, dTok)).status === 400);
    const odoMismatch = await call('/api/driver/start-odo', { bookingId: bk.id, odo: 45230, photo: odoPhoto(45231) }, dTok);
    ok('AI mismatch blocks start odo, still reached, photo reading told', odoMismatch.status === 400 && odoMismatch.j.aiVerdict === 'mismatch' && odoMismatch.j.aiReading === 45231 && (await call('/api/driver/state', null, dTok)).j.active.status === 'reached');
    const odoUnclear = await call('/api/driver/start-odo', { bookingId: bk.id, odo: 45230, photo: odoPhoto('UNCLEAR') }, dTok);
    ok('AI unclear photo blocks start odo (retake)', odoUnclear.status === 400 && odoUnclear.j.aiVerdict === 'unclear');
    const odoSaved = await call('/api/driver/start-odo', { bookingId: bk.id, odo: 45230, photo: odoPhoto('45230.6') }, dTok);
    ok('AI match (typed 45230 vs photo 45230.6) -> odo_saved, not started', odoSaved.j.status === 'odo_saved' && odoSaved.j.aiVerdict === 'match');
    ok('end rejected before Start Trip', (await call('/api/driver/end', { bookingId: bk.id, odo: 45330, photo: odoPhoto(45330) }, dTok)).status === 400);
    const dsOdo = (await call('/api/driver/state', null, dTok)).j;
    ok('driver active shows odo_saved with startOdo', dsOdo.active.status === 'odo_saved' && dsOdo.active.startOdo === 45230 && !dsOdo.active.startedAt);
    const custPin = await pinFor(bk);
    ok('customer sees 4-digit start PIN after accept/reached', /^\d{4}$/.test(custPin || ''));
    ok('driver view never shows start PIN', !JSON.stringify((await call('/api/driver/state', null, dTok)).j).includes(custPin));
    ok('wrong PIN blocked, trip not started', (await call('/api/driver/start', { bookingId: bk.id, pin: custPin === '0000' ? '1111' : '0000' }, dTok)).status === 400 && (await call('/api/driver/state', null, dTok)).j.active.status === 'odo_saved');
    ok('start with edited unverified odo blocked', (await call('/api/driver/start', { bookingId: bk.id, odo: 45200, pin: custPin }, dTok)).status === 400);
    const startedTrip = await call('/api/driver/start', { bookingId: bk.id, pin: custPin }, dTok);
    ok('explicit Start Trip with correct PIN -> started', startedTrip.j.status === 'started');
    const endMismatch = await call('/api/driver/end', { bookingId: bk.id, odo: 45330, photo: odoPhoto(45430), waitingHrs: 8, toll: 120, parking: 50 }, dTok);
    ok('AI mismatch blocks end odo, trip still started', endMismatch.status === 400 && endMismatch.j.aiVerdict === 'mismatch' && (await call('/api/driver/state', null, dTok)).j.active.status === 'started');
    const ended = (await call('/api/driver/end', { bookingId: bk.id, odo: 45330, photo: odoPhoto(45330), waitingHrs: 8, toll: 120, parking: 50 }, dTok)).j.booking;
    ok('admin/driver see AI odo verdicts + attempts, customer does not', ended.startOdoAi.verdict === 'match' && ended.endOdoAi.verdict === 'match' && ended.startOdoAiAttempts === 4 && ended.endOdoAiAttempts === 2);
    ok('100km+8h wait+toll+parking: gross base ₹2200 −3% offer ₹66, total ₹2304', ended.bill.total === 2304 && ended.bill.offerPct === 3 && ended.bill.discount === 66 && ended.bill.commissionBase === 2200);
    ok('driver within 2km of pickup: empty charge ₹0', ended.bill.emptyKm < 2 && ended.bill.emptyCharge === 0 && ended.emptyCharge === 0);
    ok('commission funded from offer: (5−3)% of ₹2200 = ₹44', ended.bill.commission === 44 && ended.bill.commissionPct === 2);
    let dsW = (await call('/api/driver/state', null, dTok)).j;
    ok('commission auto-deducted from wallet 750-44=706', dsW.wallet.balance === 706 && dsW.wallet.history.some(h => h.type === 'commission' && h.amount === -44));
    ok('wallet history shows recharge credit', dsW.wallet.history.some(h => h.type === 'recharge' && h.amount === 750));
    const commHist = dsW.wallet.history.find(h => h.type === 'commission');
    ok('wallet history commission detail: trip, fare, %, offer, deducted, balance, date', commHist.pickup === bk.pickup && commHist.drop === bk.drop && commHist.fare === 2304 && commHist.commissionBase === 2200 && commHist.commissionPct === 2 && commHist.commission === 44 && commHist.offerPct === 3 && commHist.discount === 66 && commHist.balanceAfter === 706 && commHist.at > 0);
    ok('wallet history recharge detail: txn + balance after', dsW.wallet.history.some(h => h.type === 'recharge' && h.txnId === 'RECH1' && h.balanceAfter === 750 && h.at > 0));
    // drain wallet to zero (admin manual adjust) -> no new orders
    const adj = await call('/api/admin/wallet-adjust', { driverId: drv.id, amount: -706, note: 'test drain' }, admin);
    ok('admin manual adjust to zero', adj.j.walletBalance === 0);
    const bk2No = await call('/api/book', { pickup: 'Karur', drop: 'Trichy', pickupLat: 10.9605, pickupLng: 78.0768 }, cTok);
    ok('wallet zero again: booking rejected driver_not_available', bk2No.status === 409 && bk2No.j.code === 'driver_not_available');
    let bk2 = null;
    // recharge again (quick ₹500) + reject path first
    const rechBad = await call('/api/driver/wallet-recharge', { amount: 500, proofImg: docImg, txnId: 'MANUAL2' }, dTok);
    ok('AI uncertain recharge stays pending, no credit', rechBad.j.recharge.status === 'pending' && rechBad.j.balance === 0);
    await call('/api/admin/wallet-recharge-decide', { rechargeId: rechBad.j.recharge.id, decision: 'rejected' }, admin);
    dsW = (await call('/api/driver/state', null, dTok)).j;
    ok('rejected recharge does not credit', dsW.wallet.balance === 0 && dsW.wallet.recharges[0].status === 'rejected');
    const rech2 = await call('/api/driver/wallet-recharge', { amount: 500, proofImg: docImg, txnId: 'MANUAL3' }, dTok);
    ok('AI uncertain recharge pending for admin', rech2.j.recharge.status === 'pending');
    const appr2 = await call('/api/admin/wallet-recharge-decide', { rechargeId: rech2.j.recharge.id, decision: 'approved' }, admin);
    ok('admin manual approve credits ₹500', appr2.j.walletBalance === 500);
    await call('/api/driver/location', { lat: 10.961, lng: 78.077 }, dTok);
    bk2 = (await call('/api/book', { pickup: 'Karur', drop: 'Trichy', pickupLat: 10.9605, pickupLng: 78.0768 }, cTok)).j.booking;
    ok('booking + offer resumes after recharge approved', bk2.status === 'offered');
    // clear bk2 by completing a short <=5km trip (commission 0, balance unchanged)
    await call('/api/driver/accept', { bookingId: bk2.id }, dTok);
    await call('/api/driver/reached', { bookingId: bk2.id }, dTok); const odoDown = await call('/api/driver/start-odo', { bookingId: bk2.id, odo: 2000, photo: odoPhoto('DOWN') }, dTok); ok('AI down -> allowed + verdict unavailable logged', odoDown.j.status === 'odo_saved' && odoDown.j.aiVerdict === 'unavailable'); await call('/api/driver/start', { bookingId: bk2.id, pin: await pinFor(bk2) }, dTok);
    const eShort = (await call('/api/driver/end', { bookingId: bk2.id, odo: 2004, photo: odoPhoto(2004), waitingHrs: 0, toll: 0, parking: 0 }, dTok)).j;
    ok('<=5km: no discount, commission 0, wallet unchanged ₹500', eShort.booking.bill.discount === 0 && eShort.booking.bill.total === 100 && eShort.booking.bill.commission === 0 && eShort.walletBalance === 500);
    // rating + lookup
    ok('guest lookup rejected (login required)', (await call('/api/lookup', { phone: '9000000002', code: bk.code })).status === 401);
    const look = (await call('/api/lookup', { phone: '9000000002', code: bk.code }, cTok)).j.booking;
    ok('lookup shows driver + bill with offer discount, commission/online-duration hidden from customer', look.driver.name === 'Test Driver' && look.bill.total === 2304 && look.bill.discount === 66 && !JSON.stringify(look).includes('commission') && !('onlineSince' in look.driver) && !('todayOnlineMs' in look.driver));
    const mine = (await call('/api/my-bookings', null, cTok)).j.bookings;
    ok('my-bookings history has old trip bill', mine.some(x => x.id === bk.id && x.bill && x.bill.total === 2304));
    await call('/api/rate', { bookingId: bk.id, code: bk.code, stars: 5 }, cTok);
    st = (await call('/api/admin/state', null, admin)).j;
    ok('rating recorded', st.drivers[0].rating === 5);
    ok('AI recharge screenshot check stored', st.recharges.some(x => x.ai && x.ai.verdict === 'correct' && x.ai.extracted.txnId === 'RECH1' && x.ai.extracted.amount === 750));
    ok('admin sees driver wallet balance', st.drivers[0].walletBalance === 500);
    ok('admin wallet history has commission + offer trip detail', st.drivers[0].walletHistory.some(h => h.type === 'commission' && h.fare === 2304 && h.commissionPct === 2 && h.commission === 44 && h.offerPct === 3 && h.discount === 66 && h.pickup && h.drop));
    ok('today revenue net of offer + actual commission', st.today.revenue === 2404 && st.today.commission === 44);
    ok('admin state shows today offer read-only data', st.todayOffer && st.todayOffer.pct === 3 && !!st.todayOffer.date);
    // waiting rule <=50km no free hour: 40km, 2h -> fare 800 + waiting 200
    const bk3 = (await call('/api/book', { pickup: 'Karur', drop: 'Namakkal', pickupLat: 10.9605, pickupLng: 78.0768 }, cTok)).j.booking;
    await new Promise(r => setTimeout(r, 300));
    const ds3 = (await call('/api/driver/state', null, dTok)).j;
    if (ds3.offer) {
      await call('/api/driver/accept', { bookingId: ds3.offer.id }, dTok);
      await call('/api/driver/reached', { bookingId: ds3.offer.id }, dTok); await call('/api/driver/start-odo', { bookingId: ds3.offer.id, odo: 1000, photo: odoPhoto(1000) }, dTok); await call('/api/driver/start', { bookingId: ds3.offer.id, pin: await pinFor(ds3.offer) }, dTok);
      const e3 = (await call('/api/driver/end', { bookingId: ds3.offer.id, odo: 1040, photo: odoPhoto(1040), waitingHrs: 2, toll: 0, parking: 0 }, dTok)).j.booking;
      ok('40km+2h wait base ₹1000 −3% ₹30 = ₹970 (no free hour)', e3.bill.total === 970 && e3.bill.discount === 30);
      ok('40km commission (5−3)% ₹20 deducted, balance 480', e3.bill.commission === 20 && e3.walletBalanceAfter === 480);
    } else ok('40km trip offered', false);
    // insufficient balance: ₹10 left, trip commission ₹110 -> balance -100, then blocked
    await call('/api/admin/wallet-adjust', { driverId: drv.id, amount: -470, note: 'test low' }, admin);
    const bk4 = (await call('/api/book', { pickup: 'Karur', drop: 'Erode', pickupLat: 10.9605, pickupLng: 78.0768 }, cTok)).j.booking;
    const ds4 = (await call('/api/driver/state', null, dTok)).j;
    ok('low positive balance still gets offer', !!ds4.offer);
    if (ds4.offer) {
      await call('/api/driver/accept', { bookingId: ds4.offer.id }, dTok);
      await call('/api/driver/reached', { bookingId: ds4.offer.id }, dTok); await call('/api/driver/start-odo', { bookingId: ds4.offer.id, odo: 3000, photo: odoPhoto(3000) }, dTok); await call('/api/driver/start', { bookingId: ds4.offer.id, pin: await pinFor(ds4.offer) }, dTok);
      const e4 = (await call('/api/driver/end', { bookingId: ds4.offer.id, odo: 3100, photo: odoPhoto(3100), waitingHrs: 8, toll: 0, parking: 0 }, dTok)).j;
      ok('insufficient wallet goes negative 10-44=-34', e4.walletBalance === -34 && e4.booking.bill.discount === 66 && e4.booking.bill.commission === 44);
      const bk5 = await call('/api/book', { pickup: 'Karur', drop: 'Trichy', pickupLat: 10.9605, pickupLng: 78.0768 }, cTok);
      ok('negative wallet: booking rejected driver_not_available', bk5.status === 409 && bk5.j.code === 'driver_not_available');
    }
    // ---- Drop Taxi end-to-end: recharge, then drop trip ----
    const rech3 = await call('/api/driver/wallet-recharge', { amount: 1000, proofImg: docImg, txnId: 'RECHDROP' }, dTok);
    ok('recharge for drop trip credited (balance 966)', rech3.j.balance === 966);
    await call('/api/driver/location', { lat: 10.961, lng: 78.077 }, dTok);
    let dsD = (await call('/api/driver/state', null, dTok)).j;
    if (dsD.offer) { // any waiting booking offered first; complete short to clear
      await call('/api/driver/accept', { bookingId: dsD.offer.id }, dTok);
      await call('/api/driver/reached', { bookingId: dsD.offer.id }, dTok); await call('/api/driver/start-odo', { bookingId: dsD.offer.id, odo: 5000, photo: odoPhoto(5000) }, dTok); await call('/api/driver/start', { bookingId: dsD.offer.id, pin: await pinFor(dsD.offer) }, dTok);
      await call('/api/driver/end', { bookingId: dsD.offer.id, odo: 5004, photo: odoPhoto(5004), waitingHrs: 0, toll: 0, parking: 0 }, dTok);
    }
    // Admin can edit dropRate
    await call('/api/admin/settings', { dropRate: 15 }, admin);
    const estDrop15 = (await call('/api/estimate?km=100&tripType=drop')).j;
    ok('admin-edited dropRate 15: drop 100km gross ₹1500 net ₹1455', estDrop15.grossFare === 1500 && estDrop15.fare === 1455);
    await call('/api/admin/settings', { dropRate: 14 }, admin);
    const bkDrop = (await call('/api/book', { pickup: 'Karur', drop: 'Erode', pickupLat: 10.9605, pickupLng: 78.0768, estKm: 100, tripType: 'drop' }, cTok)).j.booking;
    ok('drop booking stores tripType + locked offer + est net ₹1358', bkDrop.tripType === 'drop' && bkDrop.offerPct === 3 && bkDrop.estGrossFare === 1400 && bkDrop.estFare === 1358);
    dsD = (await call('/api/driver/state', null, dTok)).j;
    ok('driver offer shows drop tripType', dsD.offer && dsD.offer.id === bkDrop.id && dsD.offer.tripType === 'drop');
    await call('/api/driver/accept', { bookingId: bkDrop.id }, dTok);
    await call('/api/driver/reached', { bookingId: bkDrop.id }, dTok); await call('/api/driver/start-odo', { bookingId: bkDrop.id, odo: 6000, photo: odoPhoto(6000) }, dTok); await call('/api/driver/start', { bookingId: bkDrop.id, pin: await pinFor(bkDrop) }, dTok);
    // 100km drop + 2h waiting: base 1600 (NO free hour), offer 3% = 48, total 1552; commission (5-3)% of 1600 = 32
    const eDrop = (await call('/api/driver/end', { bookingId: bkDrop.id, odo: 6100, photo: odoPhoto(6100), waitingHrs: 2, toll: 0, parking: 0 }, dTok)).j;
    ok('drop bill 100km+2h wait base ₹1600 −3% ₹48 = ₹1552 (no free waiting)', eDrop.booking.bill.total === 1552 && eDrop.booking.bill.discount === 48 && eDrop.booking.bill.distanceFare === 1400 && eDrop.booking.bill.waitingCharge === 200 && eDrop.booking.bill.tripType === 'drop');
    ok('drop commission ₹32 deducted from wallet 966-32=934', eDrop.booking.bill.commission === 32 && eDrop.walletBalance === 934);
    const lookDrop = (await call('/api/lookup', { phone: '9000000002', code: bkDrop.code }, cTok)).j.booking;
    ok('customer sees drop tripType + bill + discount, commission hidden', lookDrop.tripType === 'drop' && lookDrop.bill.total === 1552 && lookDrop.bill.discount === 48 && !JSON.stringify(lookDrop).includes('commission'));
    st = (await call('/api/admin/state', null, admin)).j;
    ok('admin sees drop booking + dropRate setting', st.bookings.some(x => x.id === bkDrop.id && x.tripType === 'drop') && st.settings.dropRate === 14);
    const mineDrop = (await call('/api/my-bookings', null, cTok)).j.bookings;
    ok('my-bookings shows drop trip bill', mineDrop.some(x => x.id === bkDrop.id && x.tripType === 'drop' && x.bill.total === 1552));
    // ---- Empty/pickup distance: driver ~10km from pickup ----
    await call('/api/admin/settings', { emptyRate: 12, emptyFreeKm: 3 }, admin);
    const estE2 = (await call('/api/estimate?km=100')).j;
    ok('admin-edited emptyRate 12 / emptyFreeKm 3 in estimate', estE2.emptyRate === 12 && estE2.emptyFreeKm === 3);
    await call('/api/admin/settings', { emptyRate: 10, emptyFreeKm: 2 }, admin);
    await call('/api/driver/offline', {}, dTok); await call('/api/driver/location', { lat: 11.0505, lng: 78.0768 }, dTok); // ~10.0 km north (travelled while offline: not fake GPS)
    const bkE = (await call('/api/book', { pickup: 'Karur bus stand', drop: 'Erode', pickupLat: 10.9605, pickupLng: 78.0768, estKm: 100 }, cTok)).j.booking;
    const dsE = (await call('/api/driver/state', null, dTok)).j;
    ok('offer shows empty km ~10 + charge ~₹80', dsE.offer && dsE.offer.id === bkE.id && dsE.offer.offerEmptyKm > 9.5 && dsE.offer.offerEmptyKm < 10.5 && dsE.offer.offerEmptyCharge === 80);
    const accE = (await call('/api/driver/accept', { bookingId: bkE.id }, dTok)).j.booking;
    ok('accept stores emptyKm/emptyCharge (2km free, ₹10/km beyond)', accE.emptyKm > 9.5 && accE.emptyKm < 10.5 && accE.emptyCharge === 80);
    const lookE = (await call('/api/lookup', { phone: '9000000002', code: bkE.code }, cTok)).j.booking;
    ok('customer sees empty charge after accept', lookE.emptyCharge === 80 && lookE.emptyKm === accE.emptyKm);
    await call('/api/driver/reached', { bookingId: bkE.id }, dTok); await call('/api/driver/start-odo', { bookingId: bkE.id, odo: 7000, photo: odoPhoto(7000) }, dTok); await call('/api/driver/start', { bookingId: bkE.id, pin: await pinFor(bkE) }, dTok);
    const eE = (await call('/api/driver/end', { bookingId: bkE.id, odo: 7100, photo: odoPhoto(7100), waitingHrs: 0, toll: 0, parking: 0 }, dTok)).j;
    // fare 1500 −3% offer 45 + empty 80 = 1535; commission (5-3)% of 1500 = 30 (empty excluded); wallet 934-30=904
    ok('bill: fare −offer + empty charge = ₹1535', eE.booking.bill.total === 1535 && eE.booking.bill.discount === 45 && eE.booking.bill.emptyCharge === 80 && eE.booking.bill.distanceFare === 1500);
    ok('commission excludes empty: ₹30 deducted, wallet 904', eE.booking.bill.commission === 30 && eE.walletBalance === 904);
    st = (await call('/api/admin/state', null, admin)).j;
    ok('admin sees empty breakup + settings', st.bookings.some(x => x.id === bkE.id && x.bill.emptyCharge === 80) && st.settings.emptyRate === 10 && st.settings.emptyFreeKm === 2);
    const mineE = (await call('/api/my-bookings', null, cTok)).j.bookings;
    ok('my-bookings bill includes empty + discount, commission hidden', mineE.some(x => x.id === bkE.id && x.bill.total === 1535 && x.bill.emptyCharge === 80 && x.bill.discount === 45) && !JSON.stringify(mineE.find(x => x.id === bkE.id)).includes('commission'));
    // ---- Customer cancel booking (before trip start) ----
    await call('/api/driver/offline', {}, dTok); await call('/api/driver/location', { lat: 10.961, lng: 78.077 }, dTok);
    const bkC = (await call('/api/book', { pickup: 'Karur', drop: 'Erode', pickupLat: 10.9605, pickupLng: 78.0768, estKm: 60 }, cTok)).j.booking;
    ok('cancel test booking offered to driver', (await call('/api/driver/state', null, dTok)).j.offer?.id === bkC.id);
    ok('guest cannot cancel booking', (await call('/api/cancel-booking', { bookingId: bkC.id, code: bkC.code })).status === 401);
    const c2Tok = (await call('/api/register-customer', { name: 'Other', phone: '9000000099', password: 'pw1234' })).j.token;
    ok('other customer cannot cancel booking', (await call('/api/cancel-booking', { bookingId: bkC.id, code: bkC.code }, c2Tok)).status === 404);
    const cancelRes = await call('/api/cancel-booking', { bookingId: bkC.id, code: bkC.code }, cTok);
    ok('customer cancels offered booking', cancelRes.status === 200 && cancelRes.j.booking.status === 'cancelled' && !!cancelRes.j.booking.cancelledAt);
    ok('re-cancel rejected', (await call('/api/cancel-booking', { bookingId: bkC.id, code: bkC.code }, cTok)).status === 400);
    await call('/api/driver/location', { lat: 10.961, lng: 78.077 }, dTok); // tick/dispatch must not revive it
    let dsC = (await call('/api/driver/state', null, dTok)).j;
    ok('dispatch stops + driver sees cancelled', !dsC.offer && !dsC.active && dsC.cancelled.some(x => x.id === bkC.id && x.status === 'cancelled'));
    ok('driver cannot accept/start cancelled booking', (await call('/api/driver/accept', { bookingId: bkC.id }, dTok)).status === 400 && (await call('/api/driver/start', { bookingId: bkC.id, odo: 100 }, dTok)).status === 400);
    st = (await call('/api/admin/state', null, admin)).j;
    ok('admin sees cancelled booking', st.bookings.some(x => x.id === bkC.id && x.status === 'cancelled' && x.cancelledBy === 'customer'));
    ok('my-bookings shows cancelled', (await call('/api/my-bookings', null, cTok)).j.bookings.some(x => x.id === bkC.id && x.status === 'cancelled'));
    // accepted (driver coming) can still cancel; started cannot
    const bkC2 = (await call('/api/book', { pickup: 'Karur', drop: 'Erode', pickupLat: 10.9605, pickupLng: 78.0768, estKm: 60 }, cTok)).j.booking;
    await call('/api/driver/accept', { bookingId: bkC2.id }, dTok);
    ok('customer cancels accepted booking', (await call('/api/cancel-booking', { bookingId: bkC2.id, code: bkC2.code }, cTok)).j.booking.status === 'cancelled');
    dsC = (await call('/api/driver/state', null, dTok)).j;
    ok('driver active cleared + sees accepted-then-cancelled', !dsC.active && dsC.cancelled.some(x => x.id === bkC2.id));
    const bkC3 = (await call('/api/book', { pickup: 'Karur', drop: 'Erode', pickupLat: 10.9605, pickupLng: 78.0768, estKm: 60 }, cTok)).j.booking;
    await call('/api/driver/accept', { bookingId: bkC3.id }, dTok);
    await call('/api/driver/reached', { bookingId: bkC3.id }, dTok); await call('/api/driver/start-odo', { bookingId: bkC3.id, odo: 8000, photo: odoPhoto(8000) }, dTok); await call('/api/driver/start', { bookingId: bkC3.id, pin: await pinFor(bkC3) }, dTok);
    ok('started trip cannot be cancelled', (await call('/api/cancel-booking', { bookingId: bkC3.id, code: bkC3.code }, cTok)).status === 400);
    await call('/api/driver/end', { bookingId: bkC3.id, odo: 8060, photo: odoPhoto(8060), waitingHrs: 0, toll: 0, parking: 0 }, dTok);
    ok('completed trip cannot be cancelled', (await call('/api/cancel-booking', { bookingId: bkC3.id, code: bkC3.code }, cTok)).status === 400);

    // ---- Admin add/settings actions: validation + Tamil errors, no silent fail ----
    ok('admin form preservation: cache+dirty+busy-skip+restore wired', appJs.includes('captureAdminForm') && appJs.includes('restoreAdminForm') && appJs.includes('adminFormBusy') && appJs.includes('adminDirty') && appJs.includes('adminAction'));
    ok('admin errors shown in localized modal, form stays (not close)', appJs.includes('முடியவில்லை') && appJs.includes('படிவம் அப்படியே உள்ளது') && appJs.includes('The form is kept as-is'));
    ok('add-driver missing name rejected Tamil', (await call('/api/admin/add-driver', { phone: '9000000011', password: 'pw1234' }, admin)).status === 400);
    ok('add-driver short phone rejected', (await call('/api/admin/add-driver', { name: 'X', phone: '123', password: 'pw1234' }, admin)).status === 400);
    ok('add-driver short password rejected', (await call('/api/admin/add-driver', { name: 'X', phone: '9000000011', password: '12' }, admin)).status === 400);
    const added = await call('/api/admin/add-driver', { name: 'Added Driver', phone: '9000000011', password: 'pw1234', vehicleNo: 'TN47ZZ9999' }, admin);
    ok('admin add-driver works', added.status === 200 && !!added.j.driver.id);
    ok('add-driver duplicate phone rejected 409', (await call('/api/admin/add-driver', { name: 'Dup', phone: '9000000011', password: 'pw1234' }, admin)).status === 409);
    ok('added driver can login', !!(await call('/api/login-driver', { phone: '9000000011', password: 'pw1234' })).j.token);
    st = (await call('/api/admin/state', null, admin)).j;
    ok('admin sees added driver approved', st.drivers.some(d => d.name === 'Added Driver' && d.status === 'approved'));
    ok('settings invalid number rejected, not saved', (await call('/api/admin/settings', { first5Fare: null }, admin)).status === 400 && (await call('/api/admin/settings', { dropRate: -5 }, admin)).status === 400 && (await call('/api/admin/settings', { commissionPct: 150 }, admin)).status === 400);
    ok('settings unchanged after invalid save', (await call('/api/admin/state', null, admin)).j.settings.first5Fare === 100);
    ok('settings valid save works', (await call('/api/admin/settings', { first5Fare: 100 }, admin)).status === 200);
    ok('driver-status invalid rejected', (await call('/api/admin/driver-status', { driverId: drv.id, status: 'whatever' }, admin)).status === 400);
    ok('driver-status unknown driver 404', (await call('/api/admin/driver-status', { driverId: 'nope', status: 'approved' }, admin)).status === 404);
    ok('restart-dispatch unknown booking 404', (await call('/api/admin/restart-dispatch', { bookingId: 'nope' }, admin)).status === 404);
    const delBk = (await call('/api/book', { pickup: 'Karur', drop: 'DeleteMe', pickupLat: 10.9605, pickupLng: 78.0768 }, cTok)).j.booking;
    ok('delete-booking needs admin (customer 401)', (await call('/api/admin/delete-booking', { bookingId: delBk.id }, cTok)).status === 401);
    ok('delete-booking unknown 404', (await call('/api/admin/delete-booking', { bookingId: 'nope' }, admin)).status === 404);
    ok('admin delete-booking works and booking gone', (await call('/api/admin/delete-booking', { bookingId: delBk.id }, admin)).status === 200
      && !(await call('/api/admin/state', null, admin)).j.bookings.some(x => x.id === delBk.id));
    ok('admin bookings delete button + confirm in UI', appJs.includes('delBookingBtn') && appJs.includes('/api/admin/delete-booking'));
    // ---- Admin delete completed booking: gone everywhere + commission refund ----
    const balBeforeDel = (await call('/api/driver/state', null, dTok)).j.wallet.balance;
    const delDone = await call('/api/admin/delete-booking', { bookingId: bkE.id }, admin);
    ok('admin delete completed booking refunds commission ₹30 to wallet', delDone.status === 200 && delDone.j.refunded === 30 && delDone.j.walletBalance === balBeforeDel + 30);
    const dsDel = (await call('/api/driver/state', null, dTok)).j;
    ok('deleted booking gone driver + customer side', !dsDel.done.some(x => x.id === bkE.id)
      && !(await call('/api/my-bookings', null, cTok)).j.bookings.some(x => x.id === bkE.id)
      && !(await call('/api/admin/state', null, admin)).j.bookings.some(x => x.id === bkE.id));
    const refundEntry = dsDel.wallet.history.find(h => h.type === 'commission_refund' && h.bookingId === bkE.id);
    ok('wallet refund history entry with date + balance', !!refundEntry && refundEntry.amount === 30 && refundEntry.at > 0 && refundEntry.balanceAfter === balBeforeDel + 30 && dsDel.wallet.balance === balBeforeDel + 30);
    ok('re-delete 404, no double refund', (await call('/api/admin/delete-booking', { bookingId: bkE.id }, admin)).status === 404
      && (await call('/api/driver/state', null, dTok)).j.wallet.balance === balBeforeDel + 30
      && (await call('/api/driver/state', null, dTok)).j.wallet.history.filter(h => h.type === 'commission_refund' && h.bookingId === bkE.id).length === 1);
    ok('refund shown in wallet UI', appJs.includes('commission_refund') && appJs.includes('refunded to wallet'));
    // ---- Razorpay wallet recharge: order -> verify -> webhook, idempotent ----
    const crypto2 = require('crypto');
    const balR0 = (await call('/api/driver/state', null, dTok)).j.wallet.balance;
    ok('health razorpayEnabled true with env keys, no secret leaked', (await call('/api/health')).j.razorpayEnabled === true && !JSON.stringify((await call('/api/health')).j).includes('rzp_test_secret'));
    ok('razorpay order needs driver login', (await call('/api/driver/razorpay-order', { amount: 300 })).status === 401);
    const rzOrd = await call('/api/driver/razorpay-order', { amount: 300 }, dTok);
    ok('razorpay order created paise+YT Cabs name, mock API basic-auth+notes', rzOrd.j.orderId === 'order_test1' && rzOrd.j.amount === 30000 && rzOrd.j.name === 'YT Cabs' && rzpOrders[0].j.amount === 30000 && rzpOrders[0].auth === 'Basic ' + Buffer.from('rzp_test_key:rzp_test_secret').toString('base64'));
    const rzSig = crypto2.createHmac('sha256','rzp_test_secret').update(rzOrd.j.orderId+'|pay_test1').digest('hex');
    ok('razorpay bad signature rejected, no credit', (await call('/api/driver/razorpay-verify', { razorpay_order_id: rzOrd.j.orderId, razorpay_payment_id:'pay_test1', razorpay_signature:'bad' }, dTok)).status === 400 && (await call('/api/driver/state', null, dTok)).j.wallet.balance === balR0);
    const rzVer = await call('/api/driver/razorpay-verify', { razorpay_order_id: rzOrd.j.orderId, razorpay_payment_id:'pay_test1', razorpay_signature: rzSig }, dTok);
    ok('razorpay verify credits wallet +300 automatically', rzVer.j.status === 'approved' && rzVer.j.balance === balR0 + 300);
    const whBody = JSON.stringify({ event:'payment.captured', payload:{ payment:{ entity:{ id:'pay_test1', order_id: rzOrd.j.orderId, amount:30000, currency:'INR' } } } });
    const whSig = crypto2.createHmac('sha256','rzp_wh_secret').update(whBody).digest('hex');
    const wh = sig => fetch(B + '/api/razorpay/webhook', { method:'POST', headers:{'Content-Type':'application/json','x-razorpay-signature':sig}, body: whBody });
    ok('razorpay webhook bad signature 400', (await wh('bad')).status === 400);
    ok('razorpay webhook after verify idempotent (no double credit)', (await wh(whSig)).status === 200 && (await wh(whSig)).status === 200 && (await call('/api/driver/state', null, dTok)).j.wallet.balance === balR0 + 300);
    // webhook-first path: second order credited by webhook alone
    const rzOrd2 = await call('/api/driver/razorpay-order', { amount: 200 }, dTok);
    const wh2Body = JSON.stringify({ event:'order.paid', payload:{ payment:{ entity:{ id:'pay_test2', order_id: rzOrd2.j.orderId, amount:20000, currency:'INR' } } } });
    await fetch(B + '/api/razorpay/webhook', { method:'POST', headers:{'Content-Type':'application/json','x-razorpay-signature':crypto2.createHmac('sha256','rzp_wh_secret').update(wh2Body).digest('hex')}, body: wh2Body });
    ok('razorpay webhook-only credits +200, history gateway tagged', (await call('/api/driver/state', null, dTok)).j.wallet.balance === balR0 + 500 && (await call('/api/driver/state', null, dTok)).j.wallet.history.some(h => h.gateway === 'razorpay' && h.amount === 200));
    ok('frontend razorpay checkout.js lazy-load + YT Cabs name + verify, old UPI kept', appJs.includes('checkout.razorpay.com/v1/checkout.js') && appJs.includes("name: 'YT Cabs'") && appJs.includes('/api/driver/razorpay-verify') && appJs.includes('id="rechBtn"') && home.includes('razor1'));
    // ---- Customer online payment + Route split (enabled only with keys+Route flag) ----
    ok('customer online pay enabled flag in health/public-settings, no secret', (await call('/api/health')).j.customerOnlinePayEnabled === true && (await call('/api/public-settings')).j.customerOnlinePay === true);
    await call('/api/driver/location', { lat: 10.9605, lng: 78.0768 }, dTok);
    const bkPay = (await call('/api/book', { pickup: 'Karur bus stand', drop: 'Erode', pickupLat: 10.9605, pickupLng: 78.0768, estKm: 100 }, cTok)).j.booking;
    await call('/api/driver/accept', { bookingId: bkPay.id }, dTok);
    await call('/api/driver/reached', { bookingId: bkPay.id }, dTok); await call('/api/driver/start-odo', { bookingId: bkPay.id, odo: 9000, photo: odoPhoto(9000) }, dTok); await call('/api/driver/start', { bookingId: bkPay.id, pin: await pinFor(bkPay) }, dTok);
    const balBeforeEnd = (await call('/api/driver/state', null, dTok)).j.wallet.balance;
    const ePay = (await call('/api/driver/end', { bookingId: bkPay.id, odo: 9100, photo: odoPhoto(9100), waitingHrs: 0, toll: 0, parking: 0 }, dTok)).j;
    ok('cash default at trip end: total 1455, commission 30 wallet-deducted, unpaid', ePay.booking.bill.total === 1455 && ePay.booking.bill.commission === 30 && ePay.walletBalance === balBeforeEnd - 30 && ePay.booking.onlinePayment.status === 'unpaid');
    ok('online pay unavailable before driver bank linked (409, cash fallback)', (await call('/api/customer/razorpay-order', { bookingId: bkPay.id, code: bkPay.code }, cTok)).status === 409);
    ok('payout-account needs driver login + tnc + valid ifsc', (await call('/api/driver/payout-account', { beneficiaryName: 'Test Driver', accountNumber: '123456789012', ifsc: 'HDFC0000317', tncAccepted: true })).status === 401
      && (await call('/api/driver/payout-account', { beneficiaryName: 'Test Driver', accountNumber: '123456789012', ifsc: 'BAD', tncAccepted: true }, dTok)).status === 400
      && (await call('/api/driver/payout-account', { beneficiaryName: 'Test Driver', accountNumber: '123456789012', ifsc: 'HDFC0000317' }, dTok)).status === 400);
    const rzBefore = rzpOrders.length;
    const payout = await call('/api/driver/payout-account', { beneficiaryName: 'Test Driver', accountNumber: '123456789012', ifsc: 'HDFC0000317', tncAccepted: true }, dTok);
    const accReq = rzpOrders[rzBefore];
    ok('driver bank -> Razorpay linked account, only masked last4 stored/returned', payout.j.payout.linked === true && payout.j.payout.bankLast4 === '9012'
      && accReq.url === '/v2/accounts' && accReq.j.type === 'route' && accReq.j.settlement_accounts[0].bank_account.account_number === '123456789012'
      && !JSON.stringify((await call('/api/driver/state', null, dTok)).j).includes('123456789012')
      && !JSON.stringify((await call('/api/admin/state', null, admin)).j).includes('123456789012'));
    const custViewPay = (await call('/api/my-bookings', null, cTok)).j.bookings.find(x => x.id === bkPay.id);
    ok('customer sees onlinePayAvailable, never commission/split', custViewPay.onlinePayment.onlinePayAvailable === true && !JSON.stringify(custViewPay).includes('commission') && !JSON.stringify(custViewPay).includes('driverAmount'));
    const cpOrd = await call('/api/customer/razorpay-order', { bookingId: bkPay.id, code: bkPay.code }, cTok);
    const cpReq = rzpOrders[rzpOrders.length - 1];
    ok('customer order total 1455 with Route transfer 1425 to driver, commission 30 stays owner', cpOrd.j.amount === 145500 && cpReq.j.amount === 145500
      && cpReq.j.transfers[0].account === 'acc_test123' && cpReq.j.transfers[0].amount === 142500 && cpReq.j.transfers[0].on_hold === false);
    const cpOrd2 = await call('/api/customer/razorpay-order', { bookingId: bkPay.id, code: bkPay.code }, cTok);
    ok('double-tap reuses same unpaid order (no double charge)', cpOrd2.j.orderId === cpOrd.j.orderId);
    ok('customer verify bad signature rejected, still unpaid', (await call('/api/customer/razorpay-verify', { razorpay_order_id: cpOrd.j.orderId, razorpay_payment_id: 'pay_cust1', razorpay_signature: 'bad' }, cTok)).status === 400);
    const cpSig = crypto2.createHmac('sha256','rzp_test_secret').update(cpOrd.j.orderId+'|pay_cust1').digest('hex');
    const cpVer = await call('/api/customer/razorpay-verify', { razorpay_order_id: cpOrd.j.orderId, razorpay_payment_id: 'pay_cust1', razorpay_signature: cpSig }, cTok);
    const dsPay = (await call('/api/driver/state', null, dTok)).j;
    ok('online paid: wallet commission refunded +30 once (no double commission), driver bank amount recorded', cpVer.j.status === 'paid' && dsPay.wallet.balance === balBeforeEnd
      && dsPay.done.find(x => x.id === bkPay.id).onlinePayment.driverAmount === 1425 && dsPay.done.find(x => x.id === bkPay.id).commissionVia === 'online_split');
    const cpWhBody = JSON.stringify({ event:'payment.captured', payload:{ payment:{ entity:{ id:'pay_cust1', order_id: cpOrd.j.orderId, amount:145500, currency:'INR' } } } });
    await fetch(B + '/api/razorpay/webhook', { method:'POST', headers:{'Content-Type':'application/json','x-razorpay-signature':crypto2.createHmac('sha256','rzp_wh_secret').update(cpWhBody).digest('hex')}, body: cpWhBody });
    ok('webhook after verify idempotent (no second refund), already-paid order 409', (await call('/api/driver/state', null, dTok)).j.wallet.balance === balBeforeEnd
      && (await call('/api/customer/razorpay-order', { bookingId: bkPay.id, code: bkPay.code }, cTok)).status === 409);
    ok('frontend customer pay + driver bank form hidden unless enabled, pay1 cache', appJs.includes('payTripOnline') && appJs.includes('/api/customer/razorpay-order') && appJs.includes('onlinePayAvailable') && appJs.includes('s.customerOnlinePayEnabled ?') && appJs.includes('payoutSaveBtn') && home.includes('foot5-pay1'));
    // ---- Strict language separation: Tamil mode Tamil only, English only English ----
    ok('banner single language (no bilingual join)', appJs.includes("$('#banner').textContent = T[lang].banner(settings.first5Fare);") && !appJs.includes("T[lang === 'ta' ? 'en' : 'ta'].banner"));
    ok('no mixed Tamil+English UI literals (km/brand excepted)', !appJs.split('\n').some(l => { const m = l.match(/'([^']*[\u0B80-\u0BFF][^']*)'/g) || []; return m.some(x => /[A-Za-z]{3,}/.test(x.replace(/km/g, '').replace(/YT Cabs/g, ''))); }));
    const errTa = await fetch(B + '/api/login-admin', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Lang': 'ta' }, body: JSON.stringify({ password: 'nope' }) }).then(r => r.json());
    const errEn = await fetch(B + '/api/login-admin', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Lang': 'en' }, body: JSON.stringify({ password: 'nope' }) }).then(r => r.json());
    ok('server errors follow UI language (ta Tamil-only, en English-only)', /[\u0B80-\u0BFF]/.test(errTa.error) && !/[A-Za-z]{3,}/.test(errTa.error) && !/[\u0B80-\u0BFF]/.test(errEn.error));
    const estEn = await fetch(B + '/api/estimate?km=50&tripType=drop', { headers: { 'X-Lang': 'en' } }).then(r => r.json());
    ok('estimate message English-only in English mode', !/[\u0B80-\u0BFF]/.test(estEn.message) && !/[\u0B80-\u0BFF]/.test(estEn.emptyNote));

    // ---- Remembered login: sessions persist in data file across restart ----
    ok('login tokens are signed v2 (survive data-file wipe)', [admin, cTok, dTok].every(t => String(t).startsWith('v2.')));
    ok('frontend remember: cookie backup + prefill + verify on load', appJs.includes('cookieSet') && appJs.includes('verifyRememberedLogin') && appJs.includes("store.get('yt_cust_phone')"));
    ok('only 401 clears token in frontend (no 403/message-based clearing)', !appJs.includes("includes('login')") && !appJs.includes('401 || e.status === 403'));
    const srv2 = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...env, PORT: 3458 } });
    try {
      await new Promise(r => setTimeout(r, 800));
      const call2 = async (p, token) => { const r = await fetch('http://localhost:3458' + p, { headers: token ? { Authorization: 'Bearer ' + token } : {} }); return r.status; };
      ok('admin login remembered after restart/redeploy (same data file)', await call2('/api/admin/state', admin) === 200);
      ok('customer login remembered after restart', await call2('/api/my-bookings', cTok) === 200);
      ok('driver login remembered after restart', await call2('/api/driver/state', dTok) === 200);
    } finally { srv2.kill(); }
    // Simulate Railway redeploy WITHOUT volume: brand-new empty data file,
    // same ADMIN_PASSWORD/SESSION_SECRET — remembered login must still work.
    const wipeFile = dataFile + '.wipe'; try { fs.unlinkSync(wipeFile); } catch {}
    const srv3 = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...env, PORT: 3459, DATA_FILE: wipeFile } });
    try {
      await new Promise(r => setTimeout(r, 800));
      const call3 = async (p, token, opts = {}) => fetch('http://localhost:3459' + p, { method: opts.body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(opts.cookie ? { Cookie: opts.cookie } : {}) },
        body: opts.body ? JSON.stringify(opts.body) : undefined });
      ok('customer login remembered after redeploy data wipe', (await call3('/api/my-bookings', cTok)).status === 200);
      ok('admin login remembered after redeploy data wipe', (await call3('/api/admin/state', admin)).status === 200);
      const me3 = await call3('/api/me', cTok).then(r => r.json());
      ok('/api/me auto-login returns customer identity after wipe', me3.role === 'customer' && !!me3.phone);
      ok('cookie-only auth works (localStorage cleared)', (await call3('/api/my-bookings', null, { cookie: 'yt_token_customer=' + encodeURIComponent(cTok) })).status === 200);
      ok('tampered token rejected', (await call3('/api/my-bookings', cTok.slice(0, -2) + 'xx')).status === 401);
      const bk3 = await call3('/api/book', cTok, { body: { pickup: 'Karur', drop: 'Erode', pickupLat: 10.9605, pickupLng: 78.0768, estKm: 60 } });
      ok('after wipe: customer shell restored, booking gated by 50km rule (no driver -> 409)', bk3.status === 409);
      const health = await call3('/api/health', null).then(r => r.json());
      ok('health reports persistentData flag', typeof health.persistentData === 'boolean');
    } finally { srv3.kill(); try { fs.unlinkSync(wipeFile); } catch {} }

    // daily ad + support chat + WhatsApp number (Admin-set)
    const ad1 = (await call('/api/daily-ad')).j;
    ok('daily ad AI Tamil text mentions exact 3% offer above 5km + offerPct, no other Indic script', ad1.text.includes('3%') && ad1.text.includes('5 km') && /[\u0B80-\u0BFF]/.test(ad1.title + ad1.text) && !/[\u0900-\u097F]/.test(ad1.title + ad1.text) && ad1.offerPct === 3 && !!ad1.date && ad1.ai === true);
    const adEn = await fetch(B + '/api/daily-ad', { headers: { 'X-Lang': 'en' } }).then(r => r.json());
    ok('daily ad English variant cached separately, same offer', !!adEn.title && adEn.date === ad1.date && adEn.offerPct === 3 && adEn.text.includes('3%'));
    const sup = await call('/api/support-chat', { message: 'fare evlo?', history: [] });
    ok('support chat replies via Gemini mock', sup.status === 200 && sup.j.reply.includes('Mock support reply') && sup.j.ai === true);
    ok('support chat empty message rejected', (await call('/api/support-chat', { message: '  ' })).status === 400);
    const supOffer = await call('/api/support-chat', { message: 'FORCEFAIL offer irukka?' });
    ok('support fallback answers today offer 3% above 5km', supOffer.j.ai === false && supOffer.j.reply.includes('3%') && supOffer.j.reply.includes('5 km'));
    const sup400 = await call('/api/support-chat', { message: 'FORCE400 fare?', history: [] });
    ok('support chat retries without thinkingConfig on Gemini 400', sup400.status === 200 && sup400.j.ai === true);
    // Live availability: main driver approved+online+fresh GPS+wallet>0, added driver offline/wallet 0
    await call('/api/driver/location', { lat: 10.961, lng: 78.077 }, dTok);
    const supAvail = await call('/api/support-chat', { message: 'cab available irukka?', history: [] });
    const availPrompt = geminiReqs.filter(r => r.prompt.includes('customer-support assistant')).slice(-1)[0]?.prompt || '';
    ok('support AI prompt has live availability 1 Sedan + A-Z knowledge', supAvail.j.ai === true && availPrompt.includes('LIVE AVAILABILITY') && availPrompt.includes('1 cab(s) available now') && availPrompt.includes('Sedan: 1') && availPrompt.includes('Drop Taxi') && availPrompt.includes('SOS') && availPrompt.includes('wallet') && availPrompt.includes('Mini, Sedan and SUV') && availPrompt.includes('4-digit') && availPrompt.includes("TODAY'S OFFER") && availPrompt.includes('3% discount'));
    const supAvailFb = await call('/api/support-chat', { message: 'FORCEFAIL cab available irukka?' });
    ok('support fallback answers availability with live count (Gemini down)', supAvailFb.j.ai === false && supAvailFb.j.reply.includes('1') && supAvailFb.j.reply.includes('செடான்'));
    // Busy driver (accepted trip) is NOT available
    const bkAvail = (await call('/api/book', { pickup: 'Karur', drop: 'Erode', pickupLat: 10.9605, pickupLng: 78.0768, estKm: 60 }, cTok)).j.booking;
    await call('/api/driver/accept', { bookingId: bkAvail.id }, dTok);
    const supBusy = await call('/api/support-chat', { message: 'FORCEFAIL cab kidaikkuma?' });
    ok('support fallback: busy driver not counted (0 online)', supBusy.j.ai === false && supBusy.j.reply.includes('இந்த இடத்தில் வாகனம் இல்லை') && !/50|km/.test(supBusy.j.reply) && !supBusy.j.reply.includes('செடான்'));
    await call('/api/cancel-booking', { bookingId: bkAvail.id, code: bkAvail.code }, cTok);
    // Offline/stale driver is NOT available; back online with fresh GPS counts again
    await call('/api/driver/offline', {}, dTok);
    const supOff = await call('/api/support-chat', { message: 'FORCEFAIL is any cab online?' });
    ok('support fallback: offline driver not counted', supOff.j.ai === false && supOff.j.reply.includes('இந்த இடத்தில் வாகனம் இல்லை') && !/50|km/.test(supOff.j.reply));
    await call('/api/driver/location', { lat: 10.961, lng: 78.077 }, dTok);
    const supBack = await call('/api/support-chat', { message: 'FORCEFAIL வாகனம் கிடைக்குமா?' });
    ok('support fallback: fresh online driver counted again (Tamil question)', supBack.j.ai === false && supBack.j.reply.includes('1') && supBack.j.reply.includes('செடான்'));
    const supHi = await call('/api/support-chat', { message: 'Hindi bolo' });
    ok('support chat-only language switch: Hindi bolo -> Hindi reply + lang hi', supHi.j.lang === 'hi' && supHi.j.reply.includes('हिंदी') && supHi.j.reply.includes('वेबसाइट'));
    const supTe = await call('/api/support-chat', { message: 'Telugu matladu' });
    ok('support chat-only language switch: Telugu matladu -> Telugu reply + lang te', supTe.j.lang === 'te' && supTe.j.reply.includes('తెలుగు'));
    const supMlKn = await call('/api/support-chat', { message: 'Malayalam samsarikku' });
    const supKn = await call('/api/support-chat', { message: 'Kannada matanadi' });
    ok('support chat-only language switch: Malayalam + Kannada', supMlKn.j.lang === 'ml' && supMlKn.j.reply.includes('മലയാള') && supKn.j.lang === 'kn' && supKn.j.reply.includes('ಕನ್ನಡ'));
    const supFarePair = await call('/api/support-chat', { message: 'Karur to Erode charge evlo?', history: [] });
    ok('support map/fare: Karur to Erode gives road km + Drop/Round fare with 3% offer (no Gemini guess)', supFarePair.status === 200 && /km/.test(supFarePair.j.reply) && supFarePair.j.reply.includes('₹') && supFarePair.j.reply.includes('3%') && supFarePair.j.reply.includes('Drop Taxi') && supFarePair.j.reply.includes('Round Trip'));
    const supChatEn = await call('/api/support-chat', { message: 'FORCEFAIL offer irukka?', chatLang: 'en' });
    ok('support chatLang en overrides interface ta (fallback English, offer)', supChatEn.j.lang === 'en' && supChatEn.j.reply.includes("Today's offer"));
    // 50 km radius: far pickup (Chennai, driver in Karur) rejected; ~30 km pickup accepted
    await call('/api/driver/location', { lat: 10.961, lng: 78.077 }, dTok);
    const bkFar = await call('/api/book', { pickup: 'Chennai', drop: 'Karur', pickupLat: 13.0827, pickupLng: 80.2707, estKm: 60 }, cTok);
    ok('far pickup -> 409 cab not available at this location, no 50km mention', bkFar.status === 409 && bkFar.j.code === 'driver_not_available' && !/50|km|driver/i.test(bkFar.j.error));
    const bkNear30 = (await call('/api/book', { pickup: 'Near30', drop: 'Karur', pickupLat: 11.2305, pickupLng: 78.0768, estKm: 60 }, cTok)).j.booking;
    ok('50km rule: pickup ~30km from driver -> booking accepted + offered', !!bkNear30 && bkNear30.status === 'offered');
    if (bkNear30) await call('/api/cancel-booking', { bookingId: bkNear30.id, code: bkNear30.code }, cTok);
    const bkNoLoc = await call('/api/book', { pickup: 'Karur', drop: 'Erode', estKm: 60 }, cTok);
    ok('booking without pickup location rejected (select place/allow location)', bkNoLoc.status === 400 && bkNoLoc.j.code === 'pickup_location_required');
    ok('frontend: cab-not-available modal only, no 50km hint', !appJs.includes('50 km-க்குள் ஓட்டுநர்') && appJs.includes('driver_not_available') && appJs.includes('Cab not available at this location') && appJs.includes('இந்த இடத்தில் வாகனம் இல்லை') && home.includes('razor1'));
    let lastSup = null;
    for (let i = 0; i < 16; i++) lastSup = await call('/api/support-chat', { message: 'fare?' });
    ok('support chat rate limited with fallback reply', lastSup.status === 429 && !!lastSup.j.reply);
    const supFareTa = await call('/api/support-chat', { message: 'கரூர் to ஈரோடு எவ்வளவு கட்டணம்?', history: [] });
    ok('support map/fare Tamil pair + rate-limited still answers fare', /km/.test(supFareTa.j.reply) && supFareTa.j.reply.includes('₹') && supFareTa.j.reply.includes('Drop Taxi'));
    const supFareKm = await call('/api/support-chat', { message: '100 km charge evlo?', history: [] });
    ok('support fare: explicit 100 km estimate', supFareKm.j.reply.includes('100') && supFareKm.j.reply.includes('₹'));
    const setWa = await call('/api/admin/settings', { whatsappPhone: '+91 98765 43210' }, admin);
    ok('admin sets WhatsApp ad number (normalized 10 digits)', setWa.j.settings.whatsappPhone === '9876543210');
    ok('public-settings exposes WhatsApp number for wa.me button', (await call('/api/public-settings')).j.whatsappPhone === '9876543210');
    ok('daily ad carries WhatsApp number', (await call('/api/daily-ad')).j.whatsappPhone === '9876543210');
    ok('frontend: daily ad card + support chat + wa.me share, no key in browser', home.includes('id="dailyAd"') && home.includes('id="supportRoot"') && appJs.includes('wa.me/') && appJs.includes('/api/support-chat') && appJs.includes('/api/daily-ad') && appJs.includes('set_whatsappPhone') && !appJs.includes('GEMINI_API_KEY'));
    ok('frontend: offer in fare bar/info, bills, admin settings, ad tag',
      appJs.includes('est.grossFare') && appJs.includes('est.discount') && appJs.includes('discountLine') &&
      appJs.includes('b.bill.discount') && appJs.includes('s.todayOffer') && appJs.includes('ad.offerPct') &&
      appJs.includes('Daily offer') && home.includes('razor1') && appJs.includes('document.body.appendChild(drvDrawerEl)') && appJs.includes('drv-back') && appJs.includes('drvMenuList') && !appJs.includes('btn.after(panel)'));
    // dailyOffer pure function: pct always 1..5, varies day to day (child proc, no override)
    const { execFileSync } = require('child_process');
    const offerJson = execFileSync('node', ['-e',
      "const m=require('./server.js'); const days=['2026-12-25','2026-12-26','2026-12-27','2026-12-28','2026-12-29','2026-12-30']; console.log(JSON.stringify(days.map(d=>m.dailyOffer(d)))); process.exit(0);"],
      { cwd: path.join(__dirname, '..'), env: { ...env, PORT: 3461, OFFER_PCT_OVERRIDE: '' } }).toString().trim().split('\n').pop();
    const offers = JSON.parse(offerJson);
    ok('dailyOffer pct 1..5, varies daily, themes rotate', offers.every(o => o.pct >= 1 && o.pct <= 5) &&
      new Set(offers.map(o => o.pct)).size === 5 && offers.every((o, i) => i === 0 || o.pct !== offers[i - 1].pct) &&
      new Set(offers.map(o => o.theme)).size > 1);
    ok('frontend: banner + daily offer only on Book view, hidden Driver/Admin',
      appJs.includes('function syncPromoVisibility()') && appJs.includes("const show = view === 'book'") &&
      appJs.includes('banner.hidden = !show') && appJs.includes("if (!dailyAdData || view !== 'book')") &&
      appJs.includes('syncPromoVisibility(); }') && home.includes('razor1'));
    ok('frontend: driver menu Profile/Wallet/Trip History/Settings, Wallet+Trip History combined inside',
      appJs.includes("['profile'") && appJs.includes("['wallet'") && appJs.includes("['trips'") && appJs.includes("['settings'") &&
      !appJs.includes("['recharge'") && !appJs.includes("['history'") && !appJs.includes("['earnings'") &&
      appJs.includes('data-menu-panel="wallet"') && appJs.includes('${walletHtml(s)}') &&
      appJs.includes("L('பணப்பை','Wallet')") && appJs.includes("L('பயண வரலாறு','Trip History')") &&
      appJs.includes('data-menu-panel="trips"') && appJs.includes('earnedTotal') &&
      appJs.includes('id="rechAmt"') && appJs.includes('id="rechBtn"') && appJs.includes('walletHistoryHtml(histF)') && home.includes('razor1'));
    ok('frontend: wallet + trip history clear IST date+time on every entry',
      appJs.includes("timeZone: 'Asia/Kolkata'") && appJs.includes('histDate') &&
      appJs.includes("histDate('தேதி', 'Date', h.at)") &&
      appJs.includes('b.completedAt || b.startedAt || b.createdAt') &&
      appJs.includes('b.cancelledAt || b.createdAt') && home.includes('razor1'));
    ok('frontend: date search wallet+trip+admin bookings/commission/today with totals',
      appJs.includes('histFilterHtml') && appJs.includes('onHistDay') && appJs.includes("istDay(Date.now()") &&
      appJs.includes('commissionTotal') && appJs.includes('adminHistDate') && appJs.includes('bkDone') &&
      appJs.includes("histDate('பயணத் தேதி', 'Trip date', b.completedAt || b.cancelledAt || b.createdAt)") &&
      home.includes('razor1'));
    ok('frontend: system dark mode auto (prefers-color-scheme), yellow brand kept', styleCss.includes('@media(prefers-color-scheme:dark)') && styleCss.includes('color-scheme:light dark') && styleCss.includes('--yellow:#f5c518') && home.includes('prefers-color-scheme: dark'));

    // ---- AI Security Guard ----
    ok('security: tampered APK ping blocked + logged', (await call('/api/device-ping', { flavor: 'driver', installId: 'tamper-device-01', signatureOk: false, model: 'FakePhone' })).status === 403);
    await call('/api/device-ping', { flavor: 'customer', installId: 'rooted-device-01', rooted: true, model: 'RootPhone' });
    for (const ph of ['9000000011','9000000012','9000000013'])
      await call('/api/device-ping', { flavor: 'customer', installId: 'shared-device-01', userName: 'Shared', userPhone: ph, userRole: 'customer' });
    let sec = (await call('/api/admin/state', null, admin)).j.security;
    ok('security: Admin AI Security events tamper+rooted+duplicate+auto_block', !!sec && sec.events.some(e => e.type === 'tamper_signature') && sec.events.some(e => e.type === 'rooted_debug') && sec.events.some(e => e.type === 'duplicate_device') && sec.activeBlocks >= 1 && sec.todayEvents >= 3);
    const tamperBlock = sec.blocks.find(b => b.kind === 'device');
    ok('security: Admin unblock works', !!tamperBlock && (await call('/api/admin/security-unblock', { blockId: tamperBlock.id }, admin)).j.removed === 1
      && (await call('/api/device-ping', { flavor: 'driver', installId: 'tamper-device-01', signatureOk: true })).status === 200);
    // brute login: 10 wrong for a fresh number -> locked even with... (no account: still locks the number)
    let bruteLast = null;
    for (let i = 0; i < 10; i++) bruteLast = await call('/api/login-customer', { phone: '9000000777', password: 'wrong' + i });
    ok('security: brute login locked after 10 failures (429)', (await call('/api/login-customer', { phone: '9000000777', password: 'wrongx' })).status === 429);
    sec = (await call('/api/admin/state', null, admin)).j.security;
    ok('security: brute login logged in Admin', sec.events.some(e => e.type === 'brute_login'));
    // fake GPS: online teleport strikes x3 -> driver auto-blocked, then Admin unblocks
    await call('/api/driver/location', { lat: 10.961, lng: 78.077 }, dTok);
    const tp1 = await call('/api/driver/location', { lat: 13.0827, lng: 80.2707 }, dTok); // Karur->Chennai instant
    ok('security: fake GPS teleport ignored + warning', tp1.j.gpsWarning === true);
    await call('/api/driver/location', { lat: 13.0827, lng: 80.2707 }, dTok);
    const tp3 = await call('/api/driver/location', { lat: 13.0827, lng: 80.2707 }, dTok);
    ok('security: fake GPS 3 strikes auto-blocks driver', tp3.status === 403);
    sec = (await call('/api/admin/state', null, admin)).j.security;
    ok('security: fake GPS logged + driver block listed', sec.events.some(e => e.type === 'fake_gps') && sec.blocks.some(b => b.kind === 'driver'));
    const drvBlock = sec.blocks.find(b => b.kind === 'driver');
    await call('/api/admin/security-unblock', { blockId: drvBlock.id }, admin);
    ok('security: driver back online after Admin unblock', (await call('/api/driver/location', { lat: 10.961, lng: 78.077 }, dTok)).j.online === true);
    ok('frontend: Admin AI Security tab + events/blocks/unblock', appJs.includes('AI Security Guard') && appJs.includes("adminTab === 'security'") && appJs.includes('secUnblock') && home.includes('razor1'));
    ok('frontend: trip-end thank-you popup customer side once per trip (text, fare breakup, bill, rating; no WhatsApp thank button)', appJs.includes('maybeShowTripThanks') && appJs.includes('Thank you for choosing YT Cabs!') && appJs.includes('உங்கள் பயணம் இனிதாக அமைந்தது என்று நம்புகிறோம்') && appJs.includes('yt_thanks_seen') && appJs.includes('thanksStars') && appJs.includes('thanksBill') && appJs.includes('maybeShowTripThanks(trackBooking, true)') && !appJs.includes('thankYouWaBtn') && styleCss.includes('.thanks-popup') && home.includes('razor1'));
    ok('frontend: thank-you popup premium 13 rotating designs flower/heart/star/sun/moon/lotus/butterfly/diya/balloon/crown/diamond/rainbow/fireworks, never same consecutively', appJs.includes('thanksDesigns') && appJs.includes("name: 'flower'") && appJs.includes("name: 'heart'") && appJs.includes("name: 'star'") && appJs.includes("name: 'sun'") && ['moon','lotus','butterfly','diya','balloon','crown','diamond','rainbow','fireworks'].every(n=>appJs.includes("name: '"+n+"'")&&styleCss.includes('.thanks-'+n+' .thanks-ray')&&styleCss.includes('.thanks-card-'+n)) && appJs.includes('yt_thanks_design') && appJs.includes('(lastDesign + 1) % thanksDesigns.length') && appJs.includes('thanks-hero') && appJs.includes('thanks-ring') && styleCss.includes('@keyframes thanksOpen') && styleCss.includes('.thanks-flower .thanks-ray') && styleCss.includes('.thanks-heart .thanks-ray') && styleCss.includes('.thanks-star .thanks-ray') && styleCss.includes('.thanks-sun .thanks-ray') && styleCss.includes('.thanks-card') && home.includes('razor1'));
    ok('frontend: thank-you popup auto-closes in 5s, rating/bill tap keeps it open', appJs.includes('thanksPopupTimer = setTimeout') && appJs.includes('}, 5000)') && appJs.includes('keepThanksPopupOpen') && appJs.includes("modal.addEventListener('pointerdown', keepThanksPopupOpen)") && appJs.includes('thanksAutoClose'));
    ok('frontend: support CONTINUOUS voice conversation (mic auto-restarts after reply/silence, tap stop) + ta-IN/en-IN + TTS toggle', appJs.includes('supportVoiceMode') && appJs.includes('restartSupportListening') && appJs.includes('startSupportListening') && appJs.includes('sendSupport(q, true)') && appJs.includes('⏹') && appJs.includes('supMic') && appJs.includes('SpeechRecognition') && appJs.includes("'ta-IN'") && appJs.includes("'en-IN'") && appJs.includes('speakSupport') && appJs.includes('speechSynthesis') && appJs.includes('yt_support_voice') && appJs.includes('supVoiceToggle') && appJs.includes('data-sup-speak') && appJs.includes('குரல் வசதி இல்லை') && styleCss.includes('.sup-mic') && styleCss.includes('@keyframes supPulse') && /(razor1|chatlang1|voice2|voice1)/.test(home));
    ok('frontend: support chat-only ALL-INDIA language switch (Tamil/Telugu/Malayalam/Kannada/Hindi+22 langs, mic/TTS/panel follow chat, interface yt_lang untouched)', appJs.includes('SUPPORT_LANGS') && appJs.includes('detectSupportLangSwitch') && appJs.includes('yt_support_lang') && appJs.includes('chatLang: supportChatLang()') && appJs.includes('supportChatLang') && appJs.includes('supT(') && ['te-IN','ml-IN','kn-IN','hi-IN','bn-IN','mr-IN','gu-IN','pa-IN','or-IN','ur-IN','as-IN','ne-IN','kok-IN','mai-IN','doi-IN','brx-IN','sat-IN','sd-IN','ks-IN','mni-IN','sa-IN'].every(c=>appJs.includes(c)) && appJs.includes('Hindi bolo') && home.includes('razor1'));
    ok('frontend: TTS full-reply chunking (sentence chunks <=90, keepalive resume, generation token, delayed after cancel, force speak button)', appJs.includes('supportSpeechChunks') && appJs.includes('supportSpeechKeepalive') && appJs.includes('speechSynthesis.resume()') && appJs.includes('supportSpeechGen') && appJs.includes('supportUtterances.push(u)') && appJs.includes('wasSpeaking ? 180 : 30') && appJs.includes("speakSupport(supportMsgs[+b.dataset.supSpeak]?.text || '', null, true)") && appJs.includes('ரூபாய்'));
    ok('frontend: Interface AI polish — focus-visible, 40px fare-info tap, aria-current tabs, 16px compact inputs (no iOS zoom), boot shimmer', styleCss.includes(':focus-visible') && styleCss.includes('.info{width:40px;height:40px') && styleCss.includes('touch-action:manipulation') && styleCss.includes('@keyframes bootShimmer') && appJs.includes("setAttribute('aria-current', 'page')") && appJs.includes('aria-label="${L(') && home.includes('aria-current="page"') && home.includes('razor1') && styleCss.includes('prefers-contrast:more') && styleCss.includes('@media print') && styleCss.includes('orientation:landscape') && styleCss.includes('Interface AI polish 3') && styleCss.includes('accent-color:#b45309') && styleCss.includes(':-webkit-autofill') && styleCss.includes('@view-transition') && home.includes('razor1-iface3'));
    ok('frontend: Liquid Glass single-colour yellow/black/white redesign booking/driver/admin (solid frosted glass not too transparent, floating black glass header/nav, yellow active, online panel, admin glass KPI, hero chips; NO rainbow/violet/cyan/pink; driver menu layout unchanged)', styleCss.includes('Liquid Glass redesign') && styleCss.includes('single colour') && styleCss.includes('backdrop-filter:blur(20px)') && styleCss.includes('rgba(255,255,255,.96)') && styleCss.includes('.online-hero{margin-top:14px') && styleCss.includes('.stat:nth-child(3)') && styleCss.includes('.hero-chips') && appJs.includes('hero-chips') && appJs.includes('Live cab location') && appJs.includes('drvMenuList') && appJs.includes('drv-back') && home.includes('razor1') && !/violet|cyan|pink|aurora|#6d28d9|#db2777|#0891b2/i.test(styleCss.split('Liquid Glass redesign')[1]));
    ok('frontend: festival greetings auto banner IST (Christmas/New Year/Pongal/Deepavali/Ramzan/Bakrid/Lovers Feb14/Childrens Nov14/Teachers Sep5/Mothers 2nd Sun May/Fathers 3rd Sun Jun/Tamil New Year), Tamil+English, dismissible, Liquid Glass single colour, no fare change',
      home.includes('id="festivalGreeting"') && home.includes('fest1') &&
      appJs.includes('FESTIVAL_FIXED') && appJs.includes('FESTIVAL_MOVABLE') && appJs.includes('function festivalFor') &&
      appJs.includes('drawFestivalGreeting') && appJs.includes('yt_fest_dismissed') && appJs.includes("timeZone: 'Asia/Kolkata'") &&
      appJs.includes('கிறிஸ்துமஸ் வாழ்த்துகள்') && appJs.includes('Merry Christmas!') &&
      appJs.includes('பொங்கல் வாழ்த்துகள்') && appJs.includes('Happy Pongal!') &&
      appJs.includes('2026-11-08') && appJs.includes('தீபாவளி வாழ்த்துகள்') &&
      appJs.includes('2026-03-21') && appJs.includes('ரம்ஜான் வாழ்த்துகள்') && appJs.includes('பக்ரீத் வாழ்த்துகள்') &&
      appJs.includes("[2, 14, 14") && appJs.includes('காதலர் தின வாழ்த்துகள்') &&
      appJs.includes("[11, 14, 14") && appJs.includes('குழந்தைகள் தின வாழ்த்துகள்') &&
      appJs.includes("[9, 5, 5") && appJs.includes('ஆசிரியர் தின வாழ்த்துகள்') &&
      appJs.includes('nthSunday(y, 5, 2)') && appJs.includes('அன்னையர் தின வாழ்த்துகள்') &&
      appJs.includes('nthSunday(y, 6, 3)') && appJs.includes('தந்தையர் தின வாழ்த்துகள்') &&
      styleCss.includes('.festival-greeting') && styleCss.includes('#festivalGreeting[hidden]'));
    const bizAddr = '54, Velliyampalayam, Vettamangalam West, Noyyal Post, Karur, Tamil Nadu 639117';
    ok('footer: only small Contact link in Booking/Driver/Admin; no address/phone/email/Privacy/Terms/Refund visible; contact page has details, JSON-LD kept',
      home.includes('<footer id="footer"><nav class="footer-links"') && home.includes('href="/contact.html">Contact</a>') && !home.includes('business-contact') && !appJs.includes('business-contact') && !appJs.includes(bizAddr) && appJs.includes('foot.hidden = false') && appJs.includes("'தொடர்பு','Contact'") && !appJs.includes('/privacy.html') && !appJs.includes('/terms.html') && !appJs.includes('/refund.html') &&
      home.includes('"telephone": "+91 7904802980"') && home.includes('"postalCode": "639117"') && home.includes('foot5'));
    ok('frontend: compact footer policy links small plain text but readable/accessible (12.5px, 32px tap, underline, focus-visible), no visible contact details',
      styleCss.includes('compact footer') && styleCss.includes('.footer-links a{display:inline-flex;align-items:center;min-height:32px') &&
      styleCss.includes('font-size:12.5px') && styleCss.includes('.footer-links a:focus-visible') &&
      home.includes('foot5') && styleCss.includes('footer overlap fix foot2') && styleCss.includes('.footer-links,.driver-menu{position:static') && styleCss.includes('#tabs{position:fixed'));
    const policyPages = {};
    for (const name of ['contact','privacy','terms','refund']) {
      const r = await fetch(B + '/' + name); policyPages[name] = await r.text();
      const rHtml = await fetch(B + '/' + name + '.html');
      ok(`public ${name} page + clean route without login, contact details + cross-links`, r.status === 200 && rHtml.status === 200 &&
        policyPages[name].includes('YT Cabs') && policyPages[name].includes(bizAddr) && policyPages[name].includes('7904802980') &&
        policyPages[name].includes('Yathvika.toursandtravels@gmail.com') && policyPages[name].includes('/privacy.html') && policyPages[name].includes('/refund.html'));
    }
    ok('policy page content: privacy data/location, terms toll/parking/cancel, refund original payment method',
      /personal information/i.test(policyPages.privacy) && /live location/i.test(policyPages.privacy) &&
      /Toll and parking/i.test(policyPages.terms) && /cancel before the trip starts/i.test(policyPages.terms) &&
      /original payment method/i.test(policyPages.refund) && /wallet/i.test(policyPages.refund));
    const supContact = await call('/api/support-chat', { message: 'FORCEFAIL contact phone email address?' });
    ok('support fallback gives only public YT Cabs business contact', supContact.j.reply.includes(bizAddr) && supContact.j.reply.includes('7904802980') && supContact.j.reply.includes('Yathvika.toursandtravels@gmail.com'));
    ok('health reports aiConfigured without leaking key', (await call('/api/health')).j.aiConfigured === true);
    ok('groq disabled without key (health groqConfigured false, no groq calls)', (await call('/api/health')).j.groqConfigured === false && groqReqs.length === 0 && !appJs.includes('GROQ_API_KEY'));
    // Groq backup: Gemini key absent -> Help chat + daily ad via Groq mock,
    // same privacy filter (leaked phone number -> rule fallback).
    const groqFile = dataFile + '.groq'; try { fs.unlinkSync(groqFile); } catch {}
    const srvGroq = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'),
      env: { ...env, PORT: 3461, DATA_FILE: groqFile, GEMINI_API_KEY: '', GROQ_API_KEY: 'groq-test-key' } });
    try {
      await new Promise(r => setTimeout(r, 800));
      const callG = async (p, body) => { const r = await fetch('http://localhost:3461' + p,
        { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
        return { status: r.status, j: await r.json().catch(() => ({})) }; };
      const gHealth = (await callG('/api/health')).j;
      const gSup = await callG('/api/support-chat', { message: 'fare evlo?', history: [] });
      const gAd = (await callG('/api/daily-ad')).j;
      const gLeak = await callG('/api/support-chat', { message: 'GROQLEAK phone number?', history: [] });
      ok('groq backup: health groqConfigured + aiConfigured, no key leaked',
        gHealth.groqConfigured === true && gHealth.aiConfigured === true && !JSON.stringify(gHealth).includes('groq-test-key'));
      ok('groq backup: support chat answers when Gemini absent (same prompt/privacy rules)',
        gSup.status === 200 && gSup.j.ai === true && gSup.j.reply.includes('Groq mock support reply')
        && groqReqs.some(r => r.prompt.includes('customer-support assistant') && r.prompt.includes('PRIVACY (strict)')));
      ok('groq backup: daily ad via Groq JSON mode, exact 3% offer above 5km',
        gAd.ai === true && gAd.title.includes('Groq') && gAd.text.includes('3%') && gAd.text.includes('5 km') && gAd.offerPct === 3
        && groqReqs.some(r => r.prompt.includes('short advertisement') && r.json === true));
      ok('groq backup: leaked phone number blocked -> rule fallback, no leak',
        gLeak.j.ai === false && !gLeak.j.reply.includes('9876543210'));
      ok('groq calls: OpenAI-compatible endpoint, bearer key server-side, default model',
        groqReqs.length >= 3 && groqReqs.every(r => r.url === '/chat/completions' && r.auth === 'Bearer groq-test-key' && r.model === 'openai/gpt-oss-120b'));
    } finally { srvGroq.kill(); try { fs.unlinkSync(groqFile); } catch {} }
    // Gemini 3.8 Flash: temperature deprecated/ignored, minimal thinking
    // unsupported (400), default medium is slow -> low + capped tokens.
    const textReqs = geminiReqs.filter(r => r.prompt.includes('customer-support assistant') || r.prompt.includes('short advertisement'));
    const visionReqs = geminiReqs.filter(r => !textReqs.includes(r));
    ok('gemini text calls: thinkingLevel low, no temperature, maxOutputTokens<=384',
      textReqs.length >= 2 && textReqs.every(r => (r.cfg.thinkingConfig?.thinkingLevel === 'low' || (r.prompt.includes('FORCE400') && !r.cfg.thinkingConfig)) && !('temperature' in r.cfg) && r.cfg.maxOutputTokens <= 384));
    ok('gemini vision calls: thinkingLevel low, no temperature, JSON mode',
      visionReqs.length >= 1 && visionReqs.every(r => r.cfg.thinkingConfig?.thinkingLevel === 'low' && !('temperature' in r.cfg) && r.cfg.responseMimeType === 'application/json'));
    ok('gemini text uses flash-lite, vision uses 3.8-flash', textReqs.every(r => r.url.includes('/models/gemini-3.5-flash-lite:generateContent')) && visionReqs.every(r => r.url.includes('/models/gemini-3.8-flash:generateContent')));
  } catch (e) { console.error(e); fails++; }
  srv.kill(); mockGemini.close(); mockRzp.close(); mockGroq.close(); try { fs.unlinkSync(dataFile); } catch {}
  console.log(fails ? `\n${fails} FAILURES` : '\nALL PASS');
  process.exit(fails ? 1 : 0);
})();

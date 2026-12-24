// YT Cabs standalone — zero-dependency Node 18+ server.
// Deploy free on Render/Railway/Fly (see README). Data in a JSON file
// (DATA_FILE env). On free tiers the disk may reset on redeploy —
// attach a persistent disk or move to Postgres/D1 for production.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data.json');
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'change-me-admin';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const GEMINI_API_BASE = (process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com').replace(/\/$/, '');

const DEFAULT_SETTINGS = {
  first5Fare: 100, rateUpto30: 30, rate31to50: 20, rate51to130: 15, rateAbove130: 13,
  waitingPerHour: 100, commissionPct: 5, upiId: 'Ponnuvel.tl-2@oksbi', sosPhone: ''
};

let db;
function load() {
  try { db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); }
  catch { db = { settings: { ...DEFAULT_SETTINGS }, customers: [], drivers: [], bookings: [], sessions: [] }; save(); }
  db.settings = { ...DEFAULT_SETTINGS, ...db.settings };
}
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { fs.writeFileSync(DATA_FILE, JSON.stringify(db)); } catch (e) { console.error('save', e); } }, 50);
}
load();

const uid = () => crypto.randomBytes(8).toString('hex');
const code10 = () => crypto.randomBytes(5).toString('hex').toUpperCase();
function hashPass(p) { const s = crypto.randomBytes(16).toString('hex'); return s + ':' + crypto.scryptSync(String(p), s, 32).toString('hex'); }
function checkPass(p, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [s, h] = stored.split(':');
  return crypto.timingSafeEqual(Buffer.from(h, 'hex'), crypto.scryptSync(String(p), s, 32));
}
function newSession(role, id) {
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions.push({ tokenHash: crypto.createHash('sha256').update(token).digest('hex'), role, id, exp: Date.now() + 30 * 864e5 });
  save(); return token;
}
function auth(req) {
  const t = (req.headers.authorization || '').replace('Bearer ', '');
  if (!t) return null;
  const h = crypto.createHash('sha256').update(t).digest('hex');
  const s = db.sessions.find(x => x.tokenHash === h && x.exp > Date.now());
  return s ? { role: s.role, id: s.id } : null;
}

// ---- fare rules (Ponnuvel's rate card) ----
function fareFor(km, s = db.settings) {
  km = Number(km) || 0;
  if (km <= 5) return s.first5Fare;
  const rate = km <= 30 ? s.rateUpto30 : km <= 50 ? s.rate31to50 : km <= 130 ? s.rate51to130 : s.rateAbove130;
  return Math.round(km * rate);
}
function billFor(km, waitingHrs, toll, parking, s = db.settings) {
  const distanceFare = fareFor(km, s);
  const freeHrs = km > 50 ? 1 : 0; // first waiting hour free only over 50 km
  const waitingCharge = Math.max(0, (Number(waitingHrs) || 0) - freeHrs) * s.waitingPerHour;
  const total = distanceFare + waitingCharge + (Number(toll) || 0) + (Number(parking) || 0);
  const commission = km > 5 ? Math.round((distanceFare + waitingCharge) * s.commissionPct / 100) : 0;
  return { km, distanceFare, waitingHrs: Number(waitingHrs) || 0, waitingCharge, toll: Number(toll) || 0, parking: Number(parking) || 0, total, commission };
}
const haversine = (a, b, c, d) => {
  const R = 6371, rad = x => x * Math.PI / 180;
  const h = Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

// ---- AI dispatch: fastest (nearest) within 2km, rotate 30s, widen 5/10/any ----
const RADII = [2, 5, 10, Infinity];
function driverBlocked(d) { // unpaid commission -> no new orders
  return db.bookings.some(b => b.driverId === d.id && b.status === 'completed' && b.bill && b.bill.commission > 0 && !b.commissionPaid);
}
function eligibleDrivers(b) {
  return db.drivers.filter(d => d.status === 'approved' && d.online && d.lat != null &&
    Date.now() - (d.locAt || 0) < 90000 && !driverBlocked(d) &&
    !db.bookings.some(x => x.driverId === d.id && ['accepted', 'started'].includes(x.status)))
    .map(d => ({ d, dist: (b.pickupLat != null) ? haversine(b.pickupLat, b.pickupLng, d.lat, d.lng) : 0 }))
    .sort((x, y) => x.dist - y.dist);
}
function dispatch(b) {
  if (!['waiting', 'offered'].includes(b.status)) return;
  b.offeredTo = b.offeredTo || []; b.radiusStage = b.radiusStage || 0;
  const pool = eligibleDrivers(b);
  while (b.radiusStage < RADII.length) {
    const cand = pool.find(x => x.dist <= RADII[b.radiusStage] && !b.offeredTo.includes(x.d.id));
    if (cand) {
      b.status = 'offered'; b.offerDriverId = cand.d.id; b.offerDistKm = +cand.dist.toFixed(2);
      b.etaMin = Math.max(1, Math.round(cand.dist / 30 * 60)); // ~30 km/h city avg
      b.offerExpires = Date.now() + 30000; b.offeredTo.push(cand.d.id); save(); return;
    }
    b.radiusStage++;
  }
  b.status = 'waiting'; b.offerDriverId = null; b.offerExpires = null; save();
}
function tick() { // expire offers, retry waiting bookings (drivers may come online)
  for (const b of db.bookings) {
    if (b.status === 'offered' && b.offerExpires && Date.now() > b.offerExpires) { b.offerDriverId = null; dispatch(b); }
    else if (b.status === 'waiting') dispatch(b);
  }
}
setInterval(tick, 5000);


// ---- AI verification (Google Gemini free tier, optional) ----
// No GEMINI_API_KEY (or API error) -> verdict "uncertain", Admin manual review.
function parseDataUrl(u) {
  const m = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(String(u || ''));
  return m ? { mimeType: m[1], data: m[2] } : null;
}
async function geminiVision(prompt, images) {
  if (!GEMINI_API_KEY || !images.length) return null;
  const parts = [{ text: prompt }];
  for (const img of images) parts.push({ inline_data: { mime_type: img.mimeType, data: img.data } });
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 30000);
  try {
    const r = await fetch(`${GEMINI_API_BASE}/v1beta/models/${GEMINI_MODEL}:generateContent`, {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } })
    });
    if (!r.ok) { console.error('gemini', r.status, (await r.text()).slice(0, 200)); return null; }
    const j = await r.json();
    const text = (j.candidates?.[0]?.content?.parts || []).map(x => x.text || '').join('');
    return JSON.parse(text.replace(/^```(?:json)?|```$/gm, '').trim());
  } catch (e) { console.error('gemini', e.message); return null; }
  finally { clearTimeout(timer); }
}
const DOC_LABELS = { profile: 'profile photo of a person (face clearly visible)', licence: 'Indian driving licence', rc: 'vehicle Registration Certificate (RC book/card)', permit: 'vehicle permit document', insurance: 'vehicle insurance policy/certificate', pollution: 'PUC pollution certificate' };
const cleanVerdict = v => ['correct', 'wrong', 'uncertain'].includes(v) ? v : 'uncertain';
async function verifyDriverDocs(d) {
  const entries = [['profile', d.photo], ...Object.keys(DOC_LABELS).slice(1).map(k => [k, d.docs?.[k]?.img])];
  const docs = {}; const images = []; const keys = [];
  for (const [k, img] of entries) {
    const parsed = parseDataUrl(img);
    if (!parsed) docs[k] = { verdict: 'uncertain', reason: 'photo missing / unreadable — manual check', extracted: {} };
    else { images.push(parsed); keys.push(k); }
  }
  let status = GEMINI_API_KEY ? 'checked' : 'not_configured';
  if (keys.length && GEMINI_API_KEY) {
    const prompt = `You verify driver documents for a cab service in Tamil Nadu, India. The ${keys.length} attached images are, in order: ${keys.map((k, i) => `${i + 1}. ${k} — should be a ${DOC_LABELS[k]}`).join('; ')}.
Driver entered: name "${d.name}", vehicle number "${d.vehicleNo}".
For each image decide: "correct" if it clearly is that document type and (where readable) name/vehicle matches and it is not expired; "wrong" if it is a different document/photo, clearly mismatched, or expired; "uncertain" if blurry/unreadable/cannot tell.
Extract where readable: holder name, vehicle number, document/licence number, expiry date (YYYY-MM-DD if possible).
Reply ONLY JSON: {"docs":{"<key>":{"verdict":"correct|wrong|uncertain","reason":"short reason","extracted":{"name":"","vehicleNo":"","docNo":"","expiry":""}}}} with one entry per key: ${keys.join(', ')}.`;
    const out = await geminiVision(prompt, images);
    if (!out || !out.docs) status = 'api_failed';
    for (const k of keys) {
      const v = out?.docs?.[k];
      docs[k] = v ? { verdict: cleanVerdict(v.verdict), reason: String(v.reason || '').slice(0, 300), extracted: v.extracted || {} }
                  : { verdict: 'uncertain', reason: 'AI check unavailable — manual check', extracted: {} };
    }
  } else {
    for (const k of keys) docs[k] = { verdict: 'uncertain', reason: 'AI not configured (GEMINI_API_KEY) — manual check', extracted: {} };
  }
  const verdicts = Object.values(docs).map(x => x.verdict);
  const overall = verdicts.includes('wrong') ? 'wrong' : verdicts.every(v => v === 'correct') ? 'correct' : 'uncertain';
  return { status, overall, model: GEMINI_API_KEY ? GEMINI_MODEL : null, checkedAt: Date.now(), docs };
}
async function verifyProofScreenshot(bk, proofImg, txnId) {
  const img = parseDataUrl(proofImg);
  if (!img) return { verdict: 'uncertain', reason: 'screenshot unreadable — manual check', extracted: {} };
  if (!GEMINI_API_KEY) return { verdict: 'uncertain', reason: 'AI not configured (GEMINI_API_KEY) — manual check', extracted: {} };
  const prompt = `This image should be a UPI payment success screenshot (GPay/PhonePe/Paytm) paying YT Cabs commission of Rs ${bk.bill?.commission} to UPI ID "${db.settings.upiId}". Driver entered transaction ID "${txnId || ''}".
Decide: "correct" if it is a successful payment screenshot and amount matches Rs ${bk.bill?.commission} (payee/UPI matching where readable); "wrong" if not a payment success screenshot, amount clearly differs, or payment failed; "uncertain" if unreadable.
Extract where readable: amount (number), payee name, payee UPI ID, transaction/UTR ID, date.
Reply ONLY JSON: {"verdict":"correct|wrong|uncertain","reason":"short reason","extracted":{"amount":0,"payee":"","upiId":"","txnId":"","date":""}}`;
  const out = await geminiVision(prompt, [img]);
  if (!out) return { verdict: 'uncertain', reason: 'AI check unavailable — manual check', extracted: {} };
  return { verdict: cleanVerdict(out.verdict), reason: String(out.reason || '').slice(0, 300), extracted: out.extracted || {}, checkedAt: Date.now() };
}

// ---- views (never leak passwords / rate card to customers) ----
const pubDriver = d => d && ({ id: d.id, name: d.name, phone: d.phone, photo: d.photo, vehicleNo: d.vehicleNo, carModel: d.carModel, carType: d.carType, status: d.status, online: !!d.online, lat: d.lat, lng: d.lng, locAt: d.locAt, rating: d.ratingCount ? +(d.ratingSum / d.ratingCount).toFixed(1) : null, ratingCount: d.ratingCount || 0, blocked: driverBlocked(d) });
const adminDriver = d => ({ ...pubDriver(d), docs: d.docs, aiDocs: d.aiDocs || null });
function bookingView(b, role) {
  const v = { ...b };
  const drv = db.drivers.find(d => d.id === (b.driverId || b.offerDriverId));
  v.driver = drv ? pubDriver(drv) : null;
  if (role === 'customer' || role === 'guest') { delete v.offeredTo; if (v.bill) { v.bill = { ...v.bill }; delete v.bill.commission; } delete v.commissionPaid; delete v.proofImg; delete v.txnId; delete v.proofAi; }
  return v;
}

function send(res, status, obj) { const s = JSON.stringify(obj); res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(s); }
function body(req) {
  return new Promise((resolve, reject) => {
    let n = 0; const chunks = [];
    req.on('data', c => { n += c.length; if (n > 15e6) { reject(new Error('too large')); req.destroy(); } chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks)) : {}); } catch { resolve({}); } });
    req.on('error', reject);
  });
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  try {
    if (!p.startsWith('/api/')) { // static SPA
      const file = p === '/' ? 'index.html' : p.slice(1);
      const fp = path.join(__dirname, 'public', file);
      if (!fp.startsWith(path.join(__dirname, 'public')) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
        res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(fs.readFileSync(path.join(__dirname, 'public', 'index.html')));
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream' });
      return res.end(fs.readFileSync(fp));
    }
    const me = auth(req);
    const b = req.method === 'POST' ? await body(req) : {};
    const need = role => { if (!me || (role && me.role !== role)) { send(res, 401, { error: 'login required' }); return false; } return true; };
    tick();

    if (p === '/api/public-settings') return send(res, 200, { first5Fare: db.settings.first5Fare, waitingPerHour: db.settings.waitingPerHour, sosPhone: db.settings.sosPhone });
    if (p === '/api/estimate') { const km = +url.searchParams.get('km') || 0; return send(res, 200, { km, fare: fareFor(km), waitingPerHour: db.settings.waitingPerHour, first5Fare: db.settings.first5Fare }); }

    // auth
    if (p === '/api/register-customer') {
      if (!b.name || !b.phone || !b.password) return send(res, 400, { error: 'name, phone, password required' });
      if (db.customers.some(c => c.phone === b.phone)) return send(res, 409, { error: 'phone already registered' });
      const c = { id: uid(), name: b.name, phone: b.phone, passHash: hashPass(b.password) };
      db.customers.push(c); save();
      return send(res, 200, { token: newSession('customer', c.id), name: c.name, phone: c.phone });
    }
    if (p === '/api/login-customer' || p === '/api/login-driver') {
      const list = p.endsWith('customer') ? db.customers : db.drivers;
      const u = list.find(x => x.phone === b.phone);
      if (!u || !checkPass(b.password, u.passHash)) return send(res, 401, { error: 'wrong phone/password' });
      if (p.endsWith('driver') && u.status !== 'approved') return send(res, 403, { error: u.status === 'pending' ? 'pending approval' : 'blocked' });
      return send(res, 200, { token: newSession(p.endsWith('customer') ? 'customer' : 'driver', u.id), name: u.name, phone: u.phone });
    }
    if (p === '/api/login-admin') {
      if (b.password !== ADMIN_PASSWORD) return send(res, 401, { error: 'wrong admin password' });
      return send(res, 200, { token: newSession('admin', 'admin') });
    }
    if (p === '/api/register-driver') {
      if (!b.name || !b.phone || !b.password || !b.vehicleNo) return send(res, 400, { error: 'name, phone, password, vehicle number required' });
      if (db.drivers.some(d => d.phone === b.phone)) return send(res, 409, { error: 'phone already registered' });
      const d = { id: uid(), name: b.name, phone: b.phone, passHash: hashPass(b.password), photo: b.photo || '', docs: b.docs || {}, vehicleNo: b.vehicleNo, carModel: b.carModel || '', carType: b.carType || 'Sedan', status: 'pending', online: false, lat: null, lng: null, locAt: 0, ratingSum: 0, ratingCount: 0 };
      d.aiDocs = await verifyDriverDocs(d);
      db.drivers.push(d); save();
      return send(res, 200, { ok: true, status: 'pending', aiOverall: d.aiDocs.overall });
    }

    // booking (guest or customer)
    if (p === '/api/book') {
      if (!b.pickup || !b.drop || !b.phone) return send(res, 400, { error: 'pickup, drop, phone required' });
      const bk = { id: uid(), code: code10(), customerId: me && me.role === 'customer' ? me.id : null, name: b.name || '', phone: b.phone, pickup: b.pickup, drop: b.drop, pickupLat: b.pickupLat ?? null, pickupLng: b.pickupLng ?? null, dropLat: b.dropLat ?? null, dropLng: b.dropLng ?? null, estKm: b.estKm || null, estFare: b.estKm ? fareFor(b.estKm) : null, when: b.when || '', status: 'waiting', driverId: null, offeredTo: [], radiusStage: 0, createdAt: Date.now(), sos: [] };
      db.bookings.push(bk); dispatch(bk); save();
      return send(res, 200, { booking: bookingView(bk, 'customer') });
    }
    if (p === '/api/lookup') { // phone + secret code
      const bk = db.bookings.find(x => x.phone === b.phone && x.code === String(b.code || '').toUpperCase());
      if (!bk) return send(res, 404, { error: 'not found' });
      return send(res, 200, { booking: bookingView(bk, 'customer') });
    }
    if (p === '/api/my-bookings') {
      if (!need('customer')) return;
      return send(res, 200, { bookings: db.bookings.filter(x => x.customerId === me.id).slice(-20).reverse().map(x => bookingView(x, 'customer')) });
    }
    if (p === '/api/rate') {
      const bk = db.bookings.find(x => x.id === b.bookingId && x.code === String(b.code || '').toUpperCase());
      if (!bk || bk.status !== 'completed') return send(res, 400, { error: 'trip not completed' });
      bk.rating = Math.min(5, Math.max(1, +b.stars || 5));
      const d = db.drivers.find(x => x.id === bk.driverId);
      if (d && !bk.rated) { d.ratingSum = (d.ratingSum || 0) + bk.rating; d.ratingCount = (d.ratingCount || 0) + 1; bk.rated = true; }
      save(); return send(res, 200, { ok: true });
    }
    if (p === '/api/sos') {
      const bk = db.bookings.find(x => x.id === b.bookingId);
      if (!bk) return send(res, 404, { error: 'not found' });
      bk.sos = bk.sos || []; bk.sos.push({ by: b.by || 'customer', lat: b.lat ?? null, lng: b.lng ?? null, at: Date.now() });
      save(); return send(res, 200, { ok: true, sosPhone: db.settings.sosPhone });
    }

    // driver
    if (p.startsWith('/api/driver/')) {
      if (!need('driver')) return;
      const d = db.drivers.find(x => x.id === me.id);
      if (!d) return send(res, 404, { error: 'driver not found' });
      if (p === '/api/driver/location') { // ONLINE only with live GPS
        d.lat = b.lat; d.lng = b.lng; d.locAt = Date.now(); d.online = true; save(); tick();
        return send(res, 200, { online: true, blocked: driverBlocked(d) });
      }
      if (p === '/api/driver/offline') { d.online = false; save(); return send(res, 200, { online: false }); }
      if (p === '/api/driver/state') {
        const offer = db.bookings.find(x => x.status === 'offered' && x.offerDriverId === d.id);
        const active = db.bookings.find(x => x.driverId === d.id && ['accepted', 'started'].includes(x.status));
        const done = db.bookings.filter(x => x.driverId === d.id && x.status === 'completed').slice(-10).reverse();
        return send(res, 200, { me: pubDriver(d), offer: offer ? bookingView(offer, 'driver') : null, active: active ? bookingView(active, 'driver') : null, done: done.map(x => bookingView(x, 'driver')), upiId: db.settings.upiId });
      }
      const bk = db.bookings.find(x => x.id === b.bookingId);
      if (p === '/api/driver/accept') {
        if (!bk || bk.status !== 'offered' || bk.offerDriverId !== d.id) return send(res, 400, { error: 'offer expired' });
        if (driverBlocked(d)) return send(res, 403, { error: 'unpaid commission' });
        bk.status = 'accepted'; bk.driverId = d.id; bk.offerDriverId = null; save();
        return send(res, 200, { booking: bookingView(bk, 'driver') });
      }
      if (p === '/api/driver/reject') { if (bk && bk.offerDriverId === d.id) { bk.offerDriverId = null; dispatch(bk); } return send(res, 200, { ok: true }); }
      if (!bk || bk.driverId !== d.id) return send(res, 404, { error: 'booking not yours' });
      if (p === '/api/driver/start') { bk.status = 'started'; bk.startOdo = +b.odo; bk.startPhoto = b.photo || ''; save(); return send(res, 200, { ok: true }); }
      if (p === '/api/driver/end') {
        const km = (+b.odo) - (bk.startOdo || 0);
        if (!(km > 0)) return send(res, 400, { error: 'ending km must be more than starting km' });
        bk.endOdo = +b.odo; bk.endPhoto = b.photo || '';
        bk.bill = billFor(km, b.waitingHrs, b.toll, b.parking);
        bk.status = 'completed'; bk.completedAt = Date.now(); bk.commissionPaid = bk.bill.commission === 0;
        save(); return send(res, 200, { booking: bookingView(bk, 'driver') });
      }
      if (p === '/api/driver/commission-paid') {
        if (!b.proofImg) return send(res, 400, { error: 'screenshot proof required' });
        if (b.txnId && db.bookings.some(x => x.id !== bk.id && x.txnId === b.txnId)) return send(res, 409, { error: 'duplicate transaction id' });
        bk.proofAi = await verifyProofScreenshot(bk, b.proofImg, b.txnId);
        const aiTxn = String(bk.proofAi.extracted?.txnId || '');
        if (aiTxn && db.bookings.some(x => x.id !== bk.id && (x.txnId === aiTxn || x.proofAi?.extracted?.txnId === aiTxn)))
          return send(res, 409, { error: 'duplicate transaction id (AI check)' });
        bk.proofImg = b.proofImg; bk.txnId = b.txnId || aiTxn; bk.commissionPaid = true; bk.commissionPaidAt = Date.now(); save();
        return send(res, 200, { ok: true, aiVerdict: bk.proofAi.verdict });
      }
    }

    // admin
    if (p.startsWith('/api/admin/')) {
      if (!need('admin')) return;
      if (p === '/api/admin/state') {
        const today = new Date().setHours(0, 0, 0, 0);
        const doneToday = db.bookings.filter(x => x.status === 'completed' && x.completedAt >= today);
        return send(res, 200, {
          settings: db.settings,
          customers: db.customers.map(c => ({ id: c.id, name: c.name, phone: c.phone })),
          drivers: db.drivers.map(adminDriver),
          bookings: db.bookings.slice(-100).reverse().map(x => bookingView(x, 'admin')),
          today: { trips: doneToday.length, revenue: doneToday.reduce((s, x) => s + (x.bill?.total || 0), 0), commission: doneToday.reduce((s, x) => s + (x.bill?.commission || 0), 0) },
          commissionDue: db.bookings.filter(x => x.status === 'completed' && x.bill?.commission > 0 && !x.commissionPaid).map(x => bookingView(x, 'admin')),
          sos: db.bookings.flatMap(x => (x.sos || []).map(s => ({ ...s, bookingId: x.id, phone: x.phone, pickup: x.pickup }))).slice(-20).reverse()
        });
      }
      if (p === '/api/admin/driver-status') { const d = db.drivers.find(x => x.id === b.driverId); if (d) { d.status = b.status; if (b.status !== 'approved') d.online = false; save(); } return send(res, 200, { ok: true }); }
      if (p === '/api/admin/add-driver') {
        const d = { id: uid(), name: b.name, phone: b.phone, passHash: hashPass(b.password || '1234'), photo: b.photo || '', docs: {}, vehicleNo: b.vehicleNo || '', carModel: b.carModel || '', carType: b.carType || 'Sedan', status: 'approved', online: false, lat: null, lng: null, locAt: 0, ratingSum: 0, ratingCount: 0 };
        db.drivers.push(d); save(); return send(res, 200, { ok: true });
      }
      if (p === '/api/admin/assign') { const bk = db.bookings.find(x => x.id === b.bookingId); if (bk) { bk.driverId = b.driverId; bk.status = 'accepted'; bk.offerDriverId = null; save(); } return send(res, 200, { ok: true }); }
      if (p === '/api/admin/restart-dispatch') { const bk = db.bookings.find(x => x.id === b.bookingId); if (bk && ['waiting', 'offered'].includes(bk.status)) { bk.offeredTo = []; bk.radiusStage = 0; bk.offerDriverId = null; dispatch(bk); } return send(res, 200, { ok: true }); }
      if (p === '/api/admin/settings') { db.settings = { ...db.settings, ...b }; save(); return send(res, 200, { settings: db.settings }); }
    }
    return send(res, 404, { error: 'unknown api' });
  } catch (e) { console.error(e); return send(res, 500, { error: String(e.message || e) }); }
});
server.listen(PORT, () => console.log('YT Cabs listening on', PORT));
module.exports = { fareFor, billFor, server, verifyDriverDocs, verifyProofScreenshot };

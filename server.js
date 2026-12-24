// YT Cabs standalone — zero-dependency Node 18+ server.
// Deploy free on Render/Railway/Fly (see README). Data in a JSON file
// (DATA_FILE env). On free tiers the disk may reset on redeploy —
// attach a persistent disk or move to Postgres/D1 for production.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
// Sessions/data survive redeploy only if DATA_FILE is on a persistent disk.
// Railway volumes expose RAILWAY_VOLUME_MOUNT_PATH — use it automatically.
const DATA_FILE = process.env.DATA_FILE
  || (process.env.RAILWAY_VOLUME_MOUNT_PATH ? path.join(process.env.RAILWAY_VOLUME_MOUNT_PATH, 'data.json') : path.join(__dirname, 'data.json'));
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'change-me-admin';
// Stable across redeploys (Railway Variables persist): signs login tokens so
// remembered login survives even if the JSON data file is wiped. Optionally
// set a long random SESSION_SECRET in Railway Variables.
const SESSION_SECRET = process.env.SESSION_SECRET || ('yt:' + ADMIN_PASSWORD);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const GEMINI_API_BASE = (process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com').replace(/\/$/, '');

const DEFAULT_SETTINGS = {
  first5Fare: 100, rateUpto30: 30, rate31to50: 20, rate51to130: 15, rateAbove130: 13,
  waitingPerHour: 100, commissionPct: 5, dropRate: 14, emptyRate: 10, emptyFreeKm: 2, upiId: 'Ponnuvel.tl-2@oksbi', sosPhone: ''
};

let db;
function load() {
  try { db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); }
  catch { db = { settings: { ...DEFAULT_SETTINGS }, customers: [], drivers: [], bookings: [], sessions: [], recharges: [] }; save(); }
  db.settings = { ...DEFAULT_SETTINGS, ...db.settings };
  db.customers = db.customers || []; db.drivers = db.drivers || []; db.bookings = db.bookings || [];
  db.sessions = (db.sessions || []).filter(s => s.exp > Date.now()); db.recharges = db.recharges || [];
  for (const d of db.drivers) { if (typeof d.walletBalance !== 'number') d.walletBalance = 0; d.walletHistory = d.walletHistory || []; }
}
function save() {
  // Synchronous + atomic: a redeploy/restart right after login must not lose
  // the just-created session (the old 50ms debounce could). Small JSON file.
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    const tmp = DATA_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db));
    fs.renameSync(tmp, DATA_FILE);
  } catch (e) { console.error('save', e); }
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
const SESSION_MS = 180 * 864e5; // remembered login: 180 days, sliding
const b64u = b => Buffer.from(b).toString('base64url');
const signTok = payload => crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
// Stateless signed token (role/id/name/phone/exp) — NOT stored only in the
// JSON data file, so a Railway redeploy that wipes data.json no longer logs
// everyone out. Legacy opaque db sessions are still accepted below.
function newSession(role, id, extra = {}) {
  const payload = b64u(JSON.stringify({ role, id, name: extra.name || '', phone: extra.phone || '', iat: Date.now(), exp: Date.now() + SESSION_MS }));
  return 'v2.' + payload + '.' + signTok(payload);
}
function parseSigned(t) {
  const parts = String(t || '').split('.');
  if (parts.length !== 3 || parts[0] !== 'v2') return null;
  const expect = signTok(parts[1]);
  if (expect.length !== parts[2].length || !crypto.timingSafeEqual(Buffer.from(expect), Buffer.from(parts[2]))) return null;
  try { const c = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    if (!c.role || !c.id || !(c.exp > Date.now())) return null; return c; } catch { return null; }
}
function cookieToken(req, role) {
  const m = String(req.headers.cookie || '').match(new RegExp('(?:^|;\\s*)yt_token_' + role + '=([^;]+)'));
  return m ? decodeURIComponent(m[1]) : '';
}
function auth(req) {
  let t = (req.headers.authorization || '').replace('Bearer ', '');
  // Cookie backup (set at login): works even if localStorage was cleared.
  if (!t) t = cookieToken(req, 'customer') || cookieToken(req, 'driver') || cookieToken(req, 'admin');
  if (!t) return null;
  const c = parseSigned(t);
  if (c) {
    // Data file wiped on redeploy? Restore the customer shell from the signed
    // claims so booking/my-trips keep working instead of a forced re-login.
    // (Bookings/drivers/wallet in a wiped file are still gone — Volume needed.)
    if (c.role === 'customer' && !db.customers.some(x => x.id === c.id)) {
      db.customers.push({ id: c.id, name: c.name || 'Customer', phone: c.phone || '', passHash: '', restored: true }); save();
    }
    if (c.role === 'driver' && !db.drivers.some(x => x.id === c.id)) {
      // Restored as PENDING (never auto-approved): Admin must re-approve after
      // a data wipe, but the driver is not stuck on a broken login either.
      db.drivers.push({ id: c.id, name: c.name || 'Driver', phone: c.phone || '', passHash: '', photo: '', docs: {},
        vehicleNo: '', carModel: '', carType: 'Sedan', status: 'pending', online: false, lat: null, lng: null,
        locAt: 0, ratingSum: 0, ratingCount: 0, walletBalance: 0, walletHistory: [], restored: true }); save();
    }
    return { role: c.role, id: c.id, name: c.name, phone: c.phone, exp: c.exp };
  }
  const h = crypto.createHash('sha256').update(t).digest('hex');
  const sess = db.sessions.find(x => x.tokenHash === h && x.exp > Date.now());
  if (!sess) return null;
  if (sess.exp < Date.now() + SESSION_MS / 2) { sess.exp = Date.now() + SESSION_MS; save(); } // sliding renewal
  const u = sess.role === 'customer' ? db.customers.find(x => x.id === sess.id)
    : sess.role === 'driver' ? db.drivers.find(x => x.id === sess.id) : null;
  return { role: sess.role, id: sess.id, name: u?.name || '', phone: u?.phone || '', exp: sess.exp };
}
function loginReply(req, res, role, id, extra = {}) {
  const token = newSession(role, id, extra);
  const secure = String(req.headers['x-forwarded-proto'] || '').includes('https') ? '; Secure' : '';
  res.setHeader('Set-Cookie', `yt_token_${role}=${encodeURIComponent(token)}; Path=/; Max-Age=${Math.floor(SESSION_MS / 1000)}; SameSite=Lax${secure}`);
  return send(res, 200, { token, name: extra.name || '', phone: extra.phone || '' });
}
// ---- fare rules (Ponnuvel's rate card) ----
// tripType 'round' = existing rate card; 'drop' = Drop Taxi flat dropRate/km on ALL km (no first-5km fare)
const normTripType = t => (t === 'drop' ? 'drop' : 'round');
const DROP_MIN_KM = 50; // Drop Taxi only when trip distance > 50 km
function fareFor(km, s = db.settings, tripType = 'round') {
  km = Number(km) || 0;
  if (normTripType(tripType) === 'drop') return Math.round(km * (Number(s.dropRate) || 14));
  if (km <= 5) return s.first5Fare;
  const rate = km <= 30 ? s.rateUpto30 : km <= 50 ? s.rate31to50 : km <= 130 ? s.rate51to130 : s.rateAbove130;
  return Math.round(km * rate);
}
// Empty (pickup) distance: cab coming to pickup within emptyFreeKm free;
// beyond that emptyRate/km for the km beyond the free limit.
function emptyChargeFor(emptyKm, s = db.settings) {
  const km = Math.max(0, Number(emptyKm) || 0);
  const freeKm = Number(s.emptyFreeKm ?? 2);
  const chargeKm = Math.max(0, km - freeKm);
  return { emptyKm: +km.toFixed(2), emptyFreeKm: freeKm, emptyChargeKm: +chargeKm.toFixed(2),
    emptyRate: Number(s.emptyRate ?? 10), emptyCharge: Math.round(chargeKm * (Number(s.emptyRate ?? 10))) };
}
function billFor(km, waitingHrs, toll, parking, s = db.settings, tripType = 'round', emptyKm = 0) {
  tripType = normTripType(tripType);
  const distanceFare = fareFor(km, s, tripType);
  const freeHrs = (tripType === 'round' && km > 50) ? 1 : 0; // round: first waiting hour free only over 50 km; drop: no free waiting at all
  const waitingCharge = Math.max(0, (Number(waitingHrs) || 0) - freeHrs) * s.waitingPerHour;
  const empty = emptyChargeFor(emptyKm, s);
  const total = distanceFare + waitingCharge + empty.emptyCharge + (Number(toll) || 0) + (Number(parking) || 0);
  const commission = km > 5 ? Math.round((distanceFare + waitingCharge) * s.commissionPct / 100) : 0; // empty charge excluded, like toll/parking
  return { km, tripType, distanceFare, waitingHrs: Number(waitingHrs) || 0, waitingCharge, ...empty, toll: Number(toll) || 0, parking: Number(parking) || 0, total, commission, commissionPct: s.commissionPct, commissionBase: distanceFare + waitingCharge };
}
function setEmptyCharge(bk, drv) { // at accept/assign: driver location -> pickup
  const km = (drv && drv.lat != null && bk.pickupLat != null) ? haversine(bk.pickupLat, bk.pickupLng, drv.lat, drv.lng) : 0;
  Object.assign(bk, emptyChargeFor(km));
  return bk;
}
const haversine = (a, b, c, d) => {
  const R = 6371, rad = x => x * Math.PI / 180;
  const h = Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

// ---- AI dispatch: fastest (nearest) within 2km, rotate 30s, widen 5/10/any ----
const RADII = [2, 5, 10, Infinity];
function walletBalance(d) { return typeof d.walletBalance === 'number' ? d.walletBalance : 0; }
function driverBlocked(d) { // wallet zero/negative -> no new orders until recharge approved
  return walletBalance(d) <= 0;
}
function walletTxn(d, type, amount, note, extra = {}) {
  d.walletBalance = walletBalance(d) + amount;
  const entry = { id: uid(), type, amount, balanceAfter: d.walletBalance, note: note || '', at: Date.now(), ...extra };
  d.walletHistory = d.walletHistory || []; d.walletHistory.push(entry);
  return entry;
}
function walletHistoryView(d, limit = 50) {
  // Enrich each entry for driver/Admin history; old entries are joined to their booking.
  return (d.walletHistory || []).slice(-limit).reverse().map(h => {
    const v = { ...h };
    if (h.type === 'commission' && h.bookingId) {
      const bk = db.bookings.find(x => x.id === h.bookingId);
      if (bk) {
        v.pickup = v.pickup ?? bk.pickup; v.drop = v.drop ?? bk.drop;
        v.customerName = v.customerName ?? bk.name;
        if (bk.bill) {
          v.km = v.km ?? bk.bill.km; v.fare = v.fare ?? bk.bill.total;
          v.distanceFare = v.distanceFare ?? bk.bill.distanceFare;
          v.waitingCharge = v.waitingCharge ?? bk.bill.waitingCharge;
          v.commissionBase = v.commissionBase ?? bk.bill.commissionBase ?? ((bk.bill.distanceFare || 0) + (bk.bill.waitingCharge || 0));
          v.commissionPct = v.commissionPct ?? bk.bill.commissionPct ?? (v.commissionBase ? Math.round(Math.abs(h.amount) / v.commissionBase * 1000) / 10 : db.settings.commissionPct);
          v.commission = v.commission ?? Math.abs(h.amount);
        }
      }
    }
    return v;
  });
}
function txnAlreadyUsed(txnId, exceptRechargeId) {
  if (!txnId) return false;
  return db.bookings.some(x => x.txnId === txnId || x.proofAi?.extracted?.txnId === txnId) ||
    (db.recharges || []).some(x => x.id !== exceptRechargeId && (x.txnId === txnId || x.ai?.extracted?.txnId === txnId));
}
function eligibleDrivers(b) {
  return db.drivers.filter(d => d.status === 'approved' && d.online && d.lat != null &&
    Date.now() - (d.locAt || 0) < 90000 && !driverBlocked(d) &&
    !db.bookings.some(x => x.driverId === d.id && ['accepted', 'reached', 'odo_saved', 'started'].includes(x.status)))
    .map(d => ({ d, dist: (b.pickupLat != null) ? haversine(b.pickupLat, b.pickupLng, d.lat, d.lng) : 0 }))
    .sort((x, y) => x.dist - y.dist);
}
function dispatch(b) {
  if (!['waiting', 'offered'].includes(b.status)) return;
  b.offeredTo = b.offeredTo || []; b.radiusStage = 0; // re-scan 2/5/10/any each retry (wallet recharge / driver online)
  const pool = eligibleDrivers(b);
  while (b.radiusStage < RADII.length) {
    const cand = pool.find(x => x.dist <= RADII[b.radiusStage] && !b.offeredTo.includes(x.d.id));
    if (cand) {
      b.status = 'offered'; b.offerDriverId = cand.d.id; b.offerDistKm = +cand.dist.toFixed(2);
      b.etaMin = Math.max(1, Math.round(cand.dist / 30 * 60)); // ~30 km/h city avg
      Object.assign(b, { offerEmptyKm: emptyChargeFor(cand.dist).emptyKm, offerEmptyCharge: emptyChargeFor(cand.dist).emptyCharge }); b.offerExpires = Date.now() + 30000; b.offeredTo.push(cand.d.id); save(); return;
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
async function verifyPaymentScreenshot(amount, proofImg, txnId, purpose) {
  const img = parseDataUrl(proofImg);
  if (!img) return { verdict: 'uncertain', reason: 'screenshot unreadable — manual check', extracted: {} };
  if (!GEMINI_API_KEY) return { verdict: 'uncertain', reason: 'AI not configured (GEMINI_API_KEY) — manual check', extracted: {} };
  const prompt = `This image should be a UPI payment success screenshot (GPay/PhonePe/Paytm) paying YT Cabs ${purpose} of Rs ${amount} to UPI ID "${db.settings.upiId}". Driver entered transaction ID "${txnId || ''}".
Decide: "correct" if it is a successful payment screenshot and amount matches Rs ${amount} (payee/UPI matching where readable); "wrong" if not a payment success screenshot, amount clearly differs, or payment failed; "uncertain" if unreadable.
Extract where readable: amount (number), payee name, payee UPI ID, transaction/UTR ID, date.
Reply ONLY JSON: {"verdict":"correct|wrong|uncertain","reason":"short reason","extracted":{"amount":0,"payee":"","upiId":"","txnId":"","date":""}}`;
  const out = await geminiVision(prompt, [img]);
  if (!out) return { verdict: 'uncertain', reason: 'AI check unavailable — manual check', extracted: {} };
  return { verdict: cleanVerdict(out.verdict), reason: String(out.reason || '').slice(0, 300), extracted: out.extracted || {}, checkedAt: Date.now() };
}
async function verifyProofScreenshot(bk, proofImg, txnId) {
  return verifyPaymentScreenshot(bk.bill?.commission, proofImg, txnId, 'commission');
}

// ---- views (never leak passwords / rate card to customers) ----
const pubDriver = d => d && ({ id: d.id, name: d.name, phone: d.phone, photo: d.photo, vehicleNo: d.vehicleNo, carModel: d.carModel, carType: d.carType, status: d.status, online: !!d.online, lat: d.lat, lng: d.lng, locAt: d.locAt, rating: d.ratingCount ? +(d.ratingSum / d.ratingCount).toFixed(1) : null, ratingCount: d.ratingCount || 0, blocked: driverBlocked(d) });
const adminDriver = d => ({ ...pubDriver(d), docs: d.docs, aiDocs: d.aiDocs || null, walletBalance: walletBalance(d), walletHistory: walletHistoryView(d) });
const rechargeView = r => ({ ...r, driverName: db.drivers.find(d => d.id === r.driverId)?.name || '', driverPhone: db.drivers.find(d => d.id === r.driverId)?.phone || '' });
function bookingView(b, role) {
  // Trip-start PIN: generated per booking, shown ONLY to customer after accept/reached (until started).
  if (!b.startPin && ['accepted', 'reached', 'odo_saved'].includes(b.status)) { b.startPin = String(crypto.randomInt(1000, 10000)); save(); }
  const v = { ...b }; v.tripType = normTripType(b.tripType);
  if (!(role === 'customer' && ['accepted', 'reached', 'odo_saved'].includes(b.status))) delete v.startPin;
  const drv = db.drivers.find(d => d.id === (b.driverId || b.offerDriverId));
  v.driver = drv ? pubDriver(drv) : null;
  if (role === 'customer') { delete v.offeredTo; if (v.bill) { v.bill = { ...v.bill }; delete v.bill.commission; delete v.bill.commissionPct; delete v.bill.commissionBase; } delete v.commissionPaid; delete v.proofImg; delete v.txnId; delete v.proofAi; delete v.commissionVia; delete v.walletBalanceAfter; }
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
  let lang = 'ta';
  const E = (ta, en) => lang === 'ta' ? ta : en; // strict UI language separation
  try {
    if (!p.startsWith('/api/')) { // static SPA
      const file = p === '/' ? 'index.html' : p.slice(1);
      const fp = path.join(__dirname, 'public', file);
      if (!fp.startsWith(path.join(__dirname, 'public')) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
        res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(fs.readFileSync(path.join(__dirname, 'public', 'index.html')));
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      return res.end(fs.readFileSync(fp));
    }
    lang = (req.headers['x-lang'] || url.searchParams.get('lang')) === 'en' ? 'en' : 'ta';
    const me = auth(req);
    const b = req.method === 'POST' ? await body(req) : {};
    const need = role => { if (!me || (role && me.role !== role)) { send(res, 401, { error: E('முதலில் உள்நுழையுங்கள்', 'Login required') }); return false; } return true; };
    tick();

    if (p === '/api/health') return send(res, 200, { ok: true, persistentData: !!(process.env.DATA_FILE || process.env.RAILWAY_VOLUME_MOUNT_PATH) });
    if (p === '/api/public-settings') return send(res, 200, { first5Fare: db.settings.first5Fare, waitingPerHour: db.settings.waitingPerHour, dropMinKm: DROP_MIN_KM, emptyRate: db.settings.emptyRate, emptyFreeKm: db.settings.emptyFreeKm, sosPhone: db.settings.sosPhone });
    if (p === '/api/estimate') { const km = +url.searchParams.get('km') || 0; const tripType = normTripType(url.searchParams.get('tripType')); const dropEligible = km > DROP_MIN_KM;
      if (tripType === 'drop' && !dropEligible) return send(res, 200, { km, tripType, fare: null, dropEligible: false, dropMinKm: DROP_MIN_KM, message: E('ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். 50 km-க்குள் சென்று திரும்பும் பயணத்தைத் தேர்ந்தெடுங்கள்.', 'Drop Taxi is only for trips over 50 km. Within 50 km, choose Round Trip.'), waitingPerHour: db.settings.waitingPerHour, first5Fare: db.settings.first5Fare, emptyRate: db.settings.emptyRate, emptyFreeKm: db.settings.emptyFreeKm, emptyNote: E(`ஏறும் இடத்திற்கு வாகனம் வரும் தூரம் முதல் ${db.settings.emptyFreeKm} km இலவசம்; அதற்கு மேல் km-க்கு ₹${db.settings.emptyRate} கூடுதல் (ஓட்டுநர் ஏற்றதும் சரியான கட்டணம் தெரியும்).`, `Empty distance to pickup: first ${db.settings.emptyFreeKm} km free; beyond that ₹${db.settings.emptyRate}/km extra (exact charge shown once a driver accepts).`) });
      return send(res, 200, { km, tripType, fare: fareFor(km, db.settings, tripType), dropEligible, dropMinKm: DROP_MIN_KM, waitingPerHour: db.settings.waitingPerHour, first5Fare: db.settings.first5Fare, emptyRate: db.settings.emptyRate, emptyFreeKm: db.settings.emptyFreeKm, emptyNote: E(`ஏறும் இடத்திற்கு வாகனம் வரும் தூரம் முதல் ${db.settings.emptyFreeKm} km இலவசம்; அதற்கு மேல் km-க்கு ₹${db.settings.emptyRate} கூடுதல் (ஓட்டுநர் ஏற்றதும் சரியான கட்டணம் தெரியும்).`, `Empty distance to pickup: first ${db.settings.emptyFreeKm} km free; beyond that ₹${db.settings.emptyRate}/km extra (exact charge shown once a driver accepts).`) }); }

    // auth
    if (p === '/api/register-customer') {
      if (!b.name || !b.phone || !b.password) return send(res, 400, { error: E('பெயர், கைபேசி எண், கடவுச்சொல் வேண்டும்', 'Name, phone and password required') });
      const existing = db.customers.find(c => c.phone === b.phone);
      if (existing && existing.passHash) return send(res, 409, { error: E('இந்தக் கைபேசி எண் ஏற்கனவே பதிவு செய்யப்பட்டுள்ளது', 'Phone already registered') });
      // Restored shell after a data wipe has no password yet — let the owner
      // set one by registering again with the same phone (keeps same id/trips).
      const c = existing || { id: uid(), name: b.name, phone: b.phone };
      c.name = b.name; c.passHash = hashPass(b.password); delete c.restored;
      if (!existing) db.customers.push(c);
      save();
      return loginReply(req, res, 'customer', c.id, c);
    }
    if (p === '/api/login-customer' || p === '/api/login-driver') {
      const list = p.endsWith('customer') ? db.customers : db.drivers;
      const u = list.find(x => x.phone === b.phone);
      if (!u || !checkPass(b.password, u.passHash)) return send(res, 401, { error: E('கைபேசி எண் அல்லது கடவுச்சொல் தவறு', 'Wrong phone/password') });
      if (p.endsWith('driver') && u.status !== 'approved') return send(res, 403, { error: u.status === 'pending' ? E('ஒப்புதலுக்காகக் காத்திருக்கிறது', 'Pending approval') : E('தடுக்கப்பட்டுள்ளது', 'Blocked') });
      return loginReply(req, res, p.endsWith('customer') ? 'customer' : 'driver', u.id, u);
    }
    if (p === '/api/login-admin') {
      if (b.password !== ADMIN_PASSWORD) return send(res, 401, { error: E('நிர்வாகிக் கடவுச்சொல் தவறு', 'Wrong admin password') });
      return loginReply(req, res, 'admin', 'admin');
    }
    if (p === '/api/me') { // auto-login check on page load + sliding renewal
      if (!me) return send(res, 401, { error: E('முதலில் உள்நுழையுங்கள்', 'Login required') });
      const u = me.role === 'customer' ? db.customers.find(x => x.id === me.id)
        : me.role === 'driver' ? db.drivers.find(x => x.id === me.id) : null;
      const name = u?.name || me.name || '', phone = u?.phone || me.phone || '';
      const renew = !me.exp || me.exp < Date.now() + SESSION_MS / 2;
      return send(res, 200, { role: me.role, id: me.id, name, phone,
        ...(renew ? { token: newSession(me.role, me.id, { name, phone }) } : {}) });
    }
    if (p === '/api/logout') {
      const roles = ['customer', 'driver', 'admin'].includes(b.role) ? [b.role] : ['customer', 'driver', 'admin'];
      res.setHeader('Set-Cookie', roles.map(r => `yt_token_${r}=; Path=/; Max-Age=0; SameSite=Lax`));
      return send(res, 200, { ok: true });
    }
    if (p === '/api/register-driver') {
      if (!b.name || !b.phone || !b.password || !b.vehicleNo) return send(res, 400, { error: E('பெயர், கைபேசி எண், கடவுச்சொல், வாகன எண் வேண்டும்', 'Name, phone, password and vehicle number required') });
      const existingDrv = db.drivers.find(d => d.phone === b.phone);
      if (existingDrv && existingDrv.passHash) return send(res, 409, { error: E('இந்தக் கைபேசி எண் ஏற்கனவே பதிவு செய்யப்பட்டுள்ளது', 'Phone already registered') });
      const d = { id: existingDrv?.id || uid(), name: b.name, phone: b.phone, passHash: hashPass(b.password), photo: b.photo || '', docs: b.docs || {}, vehicleNo: b.vehicleNo, carModel: b.carModel || '', carType: b.carType || 'Sedan', status: 'pending', online: false, lat: null, lng: null, locAt: 0, ratingSum: 0, ratingCount: 0, walletBalance: existingDrv?.walletBalance || 0, walletHistory: existingDrv?.walletHistory || [] };
      d.aiDocs = await verifyDriverDocs(d);
      if (existingDrv) Object.assign(existingDrv, d); else db.drivers.push(d);
      save();
      return send(res, 200, { ok: true, status: 'pending', aiOverall: d.aiDocs.overall });
    }

    // booking: customer login required (no guest booking)
    if (p === '/api/book') {
      if (!need('customer')) return;
      const cust = db.customers.find(c => c.id === me.id);
      if (!cust) return send(res, 401, { error: E('முதலில் உள்நுழையுங்கள்', 'Login required') });
      if (!b.pickup || !b.drop) return send(res, 400, { error: E('ஏறும் இடமும் இறங்கும் இடமும் வேண்டும்', 'Pickup and drop required') });
      if (b.tripType && !['round', 'drop'].includes(b.tripType)) return send(res, 400, { error: E('பயண வகை சரியில்லை', 'Trip type must be round or drop') });
      const tripType = normTripType(b.tripType);
      if (tripType === 'drop' && !(Number(b.estKm) > DROP_MIN_KM)) return send(res, 400, { error: E('ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். 50 km-க்குள் சென்று திரும்பும் பயணத்தைத் தேர்ந்தெடுங்கள்.', 'Drop Taxi is only for trips over 50 km. Within 50 km, choose Round Trip.') });
      const bk = { id: uid(), code: code10(), customerId: cust.id, name: cust.name, phone: cust.phone, pickup: b.pickup, drop: b.drop, pickupLat: b.pickupLat ?? null, pickupLng: b.pickupLng ?? null, dropLat: b.dropLat ?? null, dropLng: b.dropLng ?? null, tripType, estKm: b.estKm || null, estFare: b.estKm ? fareFor(b.estKm, db.settings, tripType) : null, when: b.when || '', status: 'waiting', startPin: String(crypto.randomInt(1000, 10000)), driverId: null, offeredTo: [], radiusStage: 0, emptyKm: null, emptyCharge: null, createdAt: Date.now(), sos: [] };
      db.bookings.push(bk); dispatch(bk); save();
      return send(res, 200, { booking: bookingView(bk, 'customer') });
    }
    if (p === '/api/lookup') { // logged-in customer, own booking, phone + secret code
      if (!need('customer')) return;
      const bk = db.bookings.find(x => x.customerId === me.id && x.phone === b.phone && x.code === String(b.code || '').toUpperCase());
      if (!bk) return send(res, 404, { error: E('கிடைக்கவில்லை', 'Not found') });
      return send(res, 200, { booking: bookingView(bk, 'customer') });
    }
    if (p === '/api/my-bookings') {
      if (!need('customer')) return;
      return send(res, 200, { bookings: db.bookings.filter(x => x.customerId === me.id).slice(-20).reverse().map(x => bookingView(x, 'customer')) });
    }
    if (p === '/api/cancel-booking') { // customer cancels own booking before trip start
      if (!need('customer')) return;
      const bk = db.bookings.find(x => x.customerId === me.id && x.id === b.bookingId && (!b.code || x.code === String(b.code).toUpperCase()));
      if (!bk) return send(res, 404, { error: E('முன்பதிவு கிடைக்கவில்லை', 'Booking not found') });
      if (!['waiting', 'offered', 'accepted', 'reached', 'odo_saved'].includes(bk.status))
        return send(res, 400, { error: bk.status === 'cancelled' ? E('முன்பதிவு ஏற்கனவே ரத்து செய்யப்பட்டது', 'Booking already cancelled') : E('பயணம் தொடங்கிவிட்டது — இப்போது ரத்து செய்ய முடியாது', 'Trip already started — cannot cancel now') });
      bk.cancelledDriverId = bk.driverId || bk.offerDriverId || null;
      bk.status = 'cancelled'; bk.cancelledAt = Date.now(); bk.cancelledBy = 'customer';
      bk.offerDriverId = null; bk.offerExpires = null; // dispatch stops (tick/dispatch only waiting/offered)
      save();
      return send(res, 200, { ok: true, booking: bookingView(bk, 'customer') });
    }
    if (p === '/api/rate') {
      if (!need('customer')) return;
      const bk = db.bookings.find(x => x.customerId === me.id && x.id === b.bookingId && x.code === String(b.code || '').toUpperCase());
      if (!bk || bk.status !== 'completed') return send(res, 400, { error: E('பயணம் முடியவில்லை', 'Trip not completed') });
      bk.rating = Math.min(5, Math.max(1, +b.stars || 5));
      const d = db.drivers.find(x => x.id === bk.driverId);
      if (d && !bk.rated) { d.ratingSum = (d.ratingSum || 0) + bk.rating; d.ratingCount = (d.ratingCount || 0) + 1; bk.rated = true; }
      save(); return send(res, 200, { ok: true });
    }
    if (p === '/api/sos') {
      const bk = db.bookings.find(x => x.id === b.bookingId);
      if (!bk) return send(res, 404, { error: E('கிடைக்கவில்லை', 'Not found') });
      bk.sos = bk.sos || []; bk.sos.push({ by: b.by || 'customer', lat: b.lat ?? null, lng: b.lng ?? null, at: Date.now() });
      save(); return send(res, 200, { ok: true, sosPhone: db.settings.sosPhone });
    }

    // driver
    if (p.startsWith('/api/driver/')) {
      if (!need('driver')) return;
      const d = db.drivers.find(x => x.id === me.id);
      if (!d) return send(res, 404, { error: E('ஓட்டுநர் கிடைக்கவில்லை', 'Driver not found') });
      if (p === '/api/driver/location') { // ONLINE only with live GPS
        d.lat = b.lat; d.lng = b.lng; d.locAt = Date.now(); d.online = true; save(); tick();
        return send(res, 200, { online: true, blocked: driverBlocked(d) });
      }
      if (p === '/api/driver/offline') { d.online = false; save(); return send(res, 200, { online: false }); }
      if (p === '/api/driver/state') {
        const offer = db.bookings.find(x => x.status === 'offered' && x.offerDriverId === d.id);
        const active = db.bookings.find(x => x.driverId === d.id && ['accepted', 'reached', 'odo_saved', 'started'].includes(x.status));
        const done = db.bookings.filter(x => x.driverId === d.id && x.status === 'completed').slice(-10).reverse();
        const cancelled = db.bookings.filter(x => x.status === 'cancelled' && (x.driverId === d.id || x.cancelledDriverId === d.id)).slice(-10).reverse();
        return send(res, 200, { me: { ...pubDriver(d), walletBalance: walletBalance(d) },
          wallet: { balance: walletBalance(d), history: walletHistoryView(d),
            recharges: (db.recharges || []).filter(r => r.driverId === d.id).slice(-20).reverse().map(r => ({ id: r.id, amount: r.amount, txnId: r.txnId, status: r.status, createdAt: r.createdAt, decidedAt: r.decidedAt || null, aiVerdict: r.ai?.verdict || null })) },
          offer: offer ? bookingView(offer, 'driver') : null, active: active ? bookingView(active, 'driver') : null, done: done.map(x => bookingView(x, 'driver')), cancelled: cancelled.map(x => bookingView(x, 'driver')), upiId: db.settings.upiId });
      }
      if (p === '/api/driver/wallet-recharge') {
        const amount = Math.round(Number(b.amount) || 0);
        if (!(amount > 0)) return send(res, 400, { error: E('நிரப்பும் தொகை வேண்டும் (எவ்வளவு வேண்டுமானாலும்)', 'Recharge amount required (any amount)') });
        if (!b.proofImg) return send(res, 400, { error: E('கட்டணப் படம் வேண்டும்', 'Payment screenshot proof required') });
        if (!b.txnId) return send(res, 400, { error: E('பரிவர்த்தனை எண் வேண்டும்', 'UPI transaction ID required') });
        if (txnAlreadyUsed(String(b.txnId))) return send(res, 409, { error: E('இந்தப் பரிவர்த்தனை எண் ஏற்கனவே பயன்படுத்தப்பட்டது', 'Duplicate transaction id') });
        const ai = await verifyPaymentScreenshot(amount, b.proofImg, b.txnId, 'driver wallet recharge');
        const aiTxn = String(ai.extracted?.txnId || '');
        if (aiTxn && aiTxn !== String(b.txnId) && txnAlreadyUsed(aiTxn)) return send(res, 409, { error: E('இந்தப் பரிவர்த்தனை எண் ஏற்கனவே பயன்படுத்தப்பட்டது', 'Duplicate transaction id (AI check)') });
        const r = { id: uid(), driverId: d.id, amount, proofImg: b.proofImg, txnId: String(b.txnId), status: 'pending', ai, createdAt: Date.now() };
        db.recharges.push(r);
        // AI verified (amount + txn match, not duplicate) -> auto-approve + credit immediately.
        // Uncertain / wrong / no AI key -> stays pending for Admin manual approve/reject.
        const aiAmount = Number(ai.extracted?.amount) || 0;
        if (ai.verdict === 'correct' && aiAmount === amount && (!aiTxn || aiTxn === String(b.txnId))) {
          r.status = 'approved'; r.autoApproved = true; r.decidedAt = Date.now();
          walletTxn(d, 'recharge', amount, 'Wallet recharge (AI auto-approved)', { rechargeId: r.id, txnId: r.txnId });
        }
        save(); tick();
        return send(res, 200, { ok: true, recharge: { id: r.id, amount: r.amount, status: r.status, autoApproved: !!r.autoApproved }, aiVerdict: ai.verdict, balance: walletBalance(d) });
      }
      const bk = db.bookings.find(x => x.id === b.bookingId);
      if (p === '/api/driver/accept') {
        if (!bk || bk.status !== 'offered' || bk.offerDriverId !== d.id) return send(res, 400, { error: E('இந்தப் பயண வாய்ப்பு முடிந்தது', 'Offer expired') });
        if (driverBlocked(d)) return send(res, 403, { error: E('பணப்பை இருப்பு 0 — நிரப்புங்கள்', 'Wallet balance zero — please recharge') });
        bk.status = 'accepted'; bk.driverId = d.id; bk.offerDriverId = null; setEmptyCharge(bk, d); save();
        return send(res, 200, { booking: bookingView(bk, 'driver') });
      }
      if (p === '/api/driver/reject') { if (bk && bk.offerDriverId === d.id) { bk.offerDriverId = null; dispatch(bk); } return send(res, 200, { ok: true }); }
      if (bk && bk.status === 'cancelled' && (bk.driverId === d.id || bk.cancelledDriverId === d.id)) return send(res, 400, { error: E('வாடிக்கையாளர் முன்பதிவை ரத்து செய்தார்', 'Booking cancelled by customer') });
      if (!bk || bk.driverId !== d.id) return send(res, 404, { error: E('இந்த முன்பதிவு உங்களுடையது அல்ல', 'Booking not yours') });
      // Step 1: driver reached customer location (customer sees 'Driver reached').
      if (p === '/api/driver/reached') {
        if (bk.status !== 'accepted') return send(res, 400, { error: bk.status === 'cancelled' ? E('வாடிக்கையாளர் முன்பதிவை ரத்து செய்தார்', 'Booking cancelled by customer') : E('பயணம் ஏற்கப்படவில்லை', 'Trip not accepted') });
        bk.status = 'reached'; bk.reachedAt = Date.now(); save();
        return send(res, 200, { ok: true, status: bk.status });
      }
      // Step 2: save starting odometer only — trip is NOT started yet, no End Trip shown.
      if (p === '/api/driver/start-odo') {
        if (!['reached', 'odo_saved'].includes(bk.status)) return send(res, 400, { error: bk.status === 'cancelled' ? E('வாடிக்கையாளர் முன்பதிவை ரத்து செய்தார்', 'Booking cancelled by customer') : E('முதலில் வாடிக்கையாளர் இடத்தை அடைந்ததும் "வந்துவிட்டேன்" அழுத்துங்கள்', 'Tap Reached at the customer location first') });
        if (!(+b.odo > 0)) return send(res, 400, { error: E('தொடக்கத் தூரமானி km-ஐச் சரியாகப் போடுங்கள்', 'Enter the starting odometer km correctly') });
        bk.status = 'odo_saved'; bk.startOdo = +b.odo; bk.startPhoto = b.photo || bk.startPhoto || ''; bk.odoSavedAt = Date.now(); bk.startedAt = null; save();
        return send(res, 200, { ok: true, status: bk.status, startOdo: bk.startOdo });
      }
      // Step 3: explicit Start Trip — only after Reached + odometer saved.
      if (p === '/api/driver/start') {
        if (bk.status !== 'odo_saved') return send(res, 400, { error: bk.status === 'cancelled' ? E('வாடிக்கையாளர் முன்பதிவை ரத்து செய்தார்', 'Booking cancelled by customer') : bk.status === 'started' ? E('பயணம் ஏற்கனவே தொடங்கிவிட்டது', 'Trip already started') : E('பயணம் ஏற்கப்படவில்லை', 'Trip not accepted') });
        const odo = +b.odo > 0 ? +b.odo : bk.startOdo;
        if (!(odo > 0)) return send(res, 400, { error: E('முதலில் தொடக்கத் தூரமானி km-ஐச் சேமியுங்கள்', 'Save the starting odometer km first') });
        if (!bk.startPin) bk.startPin = String(crypto.randomInt(1000, 10000));
        if (String(b.pin || '').trim() !== bk.startPin) { bk.pinAttempts = (bk.pinAttempts || 0) + 1; save(); return send(res, 400, { error: E('தொடக்கக் குறியீடு தவறு — வாடிக்கையாளரிடம் சரியான 4 இலக்கக் குறியீட்டைக் கேளுங்கள்', 'Wrong start code — ask the customer for the correct 4-digit code') }); }
        bk.status = 'started'; bk.startOdo = odo; bk.startedAt = Date.now(); if (b.photo) bk.startPhoto = b.photo; save();
        return send(res, 200, { ok: true, status: bk.status });
      }
      if (p === '/api/driver/end') {
        if (bk.status !== 'started') return send(res, 400, { error: bk.status === 'cancelled' ? E('வாடிக்கையாளர் முன்பதிவை ரத்து செய்தார்', 'Booking cancelled by customer') : E('பயணம் தொடங்கவில்லை', 'Trip not started') });
        const km = (+b.odo) - (bk.startOdo || 0);
        if (!(km > 0)) return send(res, 400, { error: E('முடிவு km தொடக்க km-ஐ விட அதிகமாக இருக்க வேண்டும்', 'Ending km must be more than starting km') });
        bk.endOdo = +b.odo; bk.endPhoto = b.photo || '';
        bk.bill = billFor(km, b.waitingHrs, b.toll, b.parking, db.settings, bk.tripType, bk.emptyKm || 0);
        bk.emptyKm = bk.bill.emptyKm; bk.emptyCharge = bk.bill.emptyCharge; bk.emptyChargeKm = bk.bill.emptyChargeKm;
        bk.status = 'completed'; bk.completedAt = Date.now();
        // commission auto-deducted from driver wallet (may go zero/negative; then blocked till recharge)
        if (bk.bill.commission > 0) walletTxn(d, 'commission', -bk.bill.commission, 'Trip commission', { bookingId: bk.id, pickup: bk.pickup, drop: bk.drop, customerName: bk.name, km: bk.bill.km, fare: bk.bill.total, distanceFare: bk.bill.distanceFare, waitingCharge: bk.bill.waitingCharge, commissionBase: bk.bill.commissionBase, commissionPct: bk.bill.commissionPct, commission: bk.bill.commission });
        bk.commissionPaid = true; bk.commissionVia = 'wallet'; bk.walletBalanceAfter = walletBalance(d);
        save(); return send(res, 200, { booking: bookingView(bk, 'driver'), walletBalance: walletBalance(d) });
      }
      if (p === '/api/driver/commission-paid') {
        if (!b.proofImg) return send(res, 400, { error: E('கட்டணப் படம் வேண்டும்', 'Screenshot proof required') });
        if (b.txnId && txnAlreadyUsed(String(b.txnId))) return send(res, 409, { error: E('இந்தப் பரிவர்த்தனை எண் ஏற்கனவே பயன்படுத்தப்பட்டது', 'Duplicate transaction id') });
        bk.proofAi = await verifyProofScreenshot(bk, b.proofImg, b.txnId);
        const aiTxn = String(bk.proofAi.extracted?.txnId || '');
        if (aiTxn && db.bookings.some(x => x.id !== bk.id && (x.txnId === aiTxn || x.proofAi?.extracted?.txnId === aiTxn)))
          return send(res, 409, { error: E('இந்தப் பரிவர்த்தனை எண் ஏற்கனவே பயன்படுத்தப்பட்டது', 'Duplicate transaction id (AI check)') });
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
          recharges: (db.recharges || []).slice(-50).reverse().map(rechargeView),
          sos: db.bookings.flatMap(x => (x.sos || []).map(s => ({ ...s, bookingId: x.id, phone: x.phone, pickup: x.pickup }))).slice(-20).reverse()
        });
      }
      if (p === '/api/admin/driver-status') {
        const d = db.drivers.find(x => x.id === b.driverId);
        if (!d) return send(res, 404, { error: E('ஓட்டுநர் கிடைக்கவில்லை — பக்கத்தைப் புதுப்பித்து மீண்டும் முயலுங்கள்', 'Driver not found — refresh the page and try again') });
        if (!['approved', 'blocked', 'pending'].includes(b.status)) return send(res, 400, { error: E('சரியான நிலை இல்லை', 'Invalid status (approved/blocked)') });
        d.status = b.status; if (b.status !== 'approved') d.online = false; save(); return send(res, 200, { ok: true });
      }
      if (p === '/api/admin/add-driver') {
        const name = String(b.name || '').trim(), phone = String(b.phone || '').trim(), password = String(b.password || '');
        if (!name) return send(res, 400, { error: E('ஓட்டுநர் பெயரைக் கொடுங்கள்', 'Enter the driver name') });
        if (phone.replace(/\D/g, '').length < 10) return send(res, 400, { error: E('சரியான கைபேசி எண்ணைக் கொடுங்கள் (10 இலக்கம்)', 'Enter a valid mobile number (10 digits)') });
        if (password.length < 4) return send(res, 400, { error: E('கடவுச்சொல் குறைந்தது 4 எழுத்துகள் கொடுங்கள்', 'Password must be at least 4 characters') });
        if (db.drivers.some(x => String(x.phone || '').replace(/\D/g, '').slice(-10) === phone.replace(/\D/g, '').slice(-10)))
          return send(res, 409, { error: E('இந்தக் கைபேசி எண்ணில் ஏற்கனவே ஒரு ஓட்டுநர் உள்ளார்', 'A driver already exists with this mobile number') });
        const carType = ['Mini', 'Sedan', 'SUV'].includes(b.carType) ? b.carType : 'Sedan';
        const d = { id: uid(), name, phone, passHash: hashPass(password), photo: b.photo || '', docs: {}, vehicleNo: String(b.vehicleNo || '').trim(), carModel: b.carModel || '', carType, status: 'approved', online: false, lat: null, lng: null, locAt: 0, ratingSum: 0, ratingCount: 0, walletBalance: 0, walletHistory: [] };
        db.drivers.push(d); save(); return send(res, 200, { ok: true, driver: { id: d.id, name: d.name, phone: d.phone } });
      }
      if (p === '/api/admin/wallet-recharge-decide') {
        const r = (db.recharges || []).find(x => x.id === b.rechargeId);
        if (!r) return send(res, 404, { error: E('நிரப்பல் கிடைக்கவில்லை', 'Recharge not found') });
        if (r.status !== 'pending') return send(res, 409, { error: E('ஏற்கனவே முடிவு செய்யப்பட்டது', 'Already ' + r.status) });
        const drv = db.drivers.find(x => x.id === r.driverId);
        if (!drv) return send(res, 404, { error: E('ஓட்டுநர் கிடைக்கவில்லை', 'Driver not found') });
        if (b.decision === 'approved') { r.status = 'approved'; walletTxn(drv, 'recharge', r.amount, 'Wallet recharge approved', { rechargeId: r.id, txnId: r.txnId }); }
        else if (b.decision === 'rejected') r.status = 'rejected';
        else return send(res, 400, { error: E('முடிவு சரியில்லை', 'Decision must be approved or rejected') });
        r.decidedAt = Date.now(); save(); tick();
        return send(res, 200, { ok: true, status: r.status, walletBalance: walletBalance(drv) });
      }
      if (p === '/api/admin/wallet-adjust') {
        const drv = db.drivers.find(x => x.id === b.driverId);
        const amount = Math.round(Number(b.amount) || 0);
        if (!drv) return send(res, 404, { error: E('ஓட்டுநர் கிடைக்கவில்லை', 'Driver not found') });
        if (!amount) return send(res, 400, { error: E('சரிசெய்யும் தொகை வேண்டும் (குறைக்க - போடுங்கள்)', 'Adjust amount required (use - for debit)') });
        walletTxn(drv, 'manual', amount, String(b.note || 'Admin manual adjust'));
        save(); tick();
        return send(res, 200, { ok: true, walletBalance: walletBalance(drv) });
      }
      if (p === '/api/admin/assign') {
        const bk = db.bookings.find(x => x.id === b.bookingId);
        const drv = db.drivers.find(x => x.id === b.driverId);
        if (!bk) return send(res, 404, { error: E('முன்பதிவு கிடைக்கவில்லை', 'Booking not found') });
        if (!['waiting', 'offered'].includes(bk.status)) return send(res, 400, { error: E('இந்த முன்பதிவில் ஓட்டுநரை அமர்த்த முடியாது', 'Booking ' + bk.status + ' — cannot assign') });
        if (!drv || drv.status !== 'approved') return send(res, 400, { error: E('ஓட்டுநருக்கு ஒப்புதல் இல்லை', 'Driver not approved') });
        if (driverBlocked(drv)) return send(res, 403, { error: E('ஓட்டுநர் பணப்பை இருப்பு 0 — நிரப்ப வேண்டும்', 'Driver wallet balance zero — recharge needed') });
        bk.driverId = b.driverId; bk.status = 'accepted'; bk.offerDriverId = null; setEmptyCharge(bk, drv); save();
        return send(res, 200, { ok: true });
      }
      if (p === '/api/admin/restart-dispatch') {
        const bk = db.bookings.find(x => x.id === b.bookingId);
        if (!bk) return send(res, 404, { error: E('முன்பதிவு கிடைக்கவில்லை — பக்கத்தைப் புதுப்பியுங்கள்', 'Booking not found — refresh the page') });
        if (!['waiting', 'offered'].includes(bk.status)) return send(res, 400, { error: E('இந்த முன்பதிவில் மீண்டும் தேட முடியாது', 'Booking ' + bk.status + ' — cannot restart dispatch') });
        bk.offeredTo = []; bk.radiusStage = 0; bk.offerDriverId = null; dispatch(bk); save(); return send(res, 200, { ok: true });
      }
      if (p === '/api/admin/delete-booking') {
        const i = db.bookings.findIndex(x => x.id === b.bookingId);
        if (i < 0) return send(res, 404, { error: E('முன்பதிவு கிடைக்கவில்லை — பக்கத்தைப் புதுப்பியுங்கள்', 'Booking not found — refresh the page') });
        if (db.bookings[i].status === 'started') return send(res, 400, { error: E('பயணம் நடந்து கொண்டிருக்கிறது — முடிந்த பிறகு நீக்குங்கள்', 'Trip is in progress — delete after it ends') });
        db.bookings.splice(i, 1); save(); tick();
        return send(res, 200, { ok: true });
      }
      if (p === '/api/admin/settings') {
        const numKeys = ['first5Fare', 'rateUpto30', 'rate31to50', 'rate51to130', 'rateAbove130', 'waitingPerHour', 'dropRate', 'emptyRate', 'emptyFreeKm', 'commissionPct'];
        const next = { ...db.settings };
        for (const k of numKeys) if (k in b) {
          const v = Number(b[k]);
          if (b[k] === '' || b[k] == null || !Number.isFinite(v) || v < 0 || (k === 'commissionPct' && v > 100))
            return send(res, 400, { error: E('சரியான எண்ணைக் கொடுங்கள்', k + ': enter a valid number') + (k === 'commissionPct' ? ' (0-100)' : E(' (0 அல்லது அதற்கு மேல்)', ' (0 or more)')) });
          next[k] = v;
        }
        for (const k of ['upiId', 'sosPhone']) if (k in b) next[k] = String(b[k] || '').trim();
        db.settings = next; save(); return send(res, 200, { settings: db.settings });
      }
    }
    return send(res, 404, { error: E('தெரியாத கோரிக்கை', 'Unknown request') });
  } catch (e) { console.error(e); return send(res, 500, { error: E('ஏதோ தவறு நடந்தது — மீண்டும் முயலுங்கள்', 'Something went wrong — please try again') }); }
});
server.listen(PORT, () => console.log('YT Cabs listening on', PORT));
module.exports = { fareFor, billFor, emptyChargeFor, normTripType, DROP_MIN_KM, server, verifyDriverDocs, verifyProofScreenshot, verifyPaymentScreenshot };

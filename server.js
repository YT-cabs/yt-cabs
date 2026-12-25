// YT Cabs standalone — zero-dependency Node 18+ server.
// Deploy free on Render/Railway/Fly (see README). Data in a JSON file
// (DATA_FILE env). On free tiers the disk may reset on redeploy —
// attach a persistent disk or move to Postgres/D1 for production.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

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
// Groq (free tier, no card): BACKUP text AI only — Help chat + daily ad.
// Gemini stays primary; Groq answers only when Gemini is unset/down/empty.
// Disabled until owner sets GROQ_API_KEY in Railway Variables himself.
// Vision checks (documents/odometer/screenshots) stay Gemini-only.
const GROQ_API_KEY = process.env.GROQ_API_KEY || '';
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const GROQ_API_BASE = (process.env.GROQ_API_BASE || 'https://api.groq.com/openai/v1').replace(/\/$/, '');
// Razorpay wallet recharge: DISABLED until owner sets these in Railway
// Variables himself (after KYC approval). Never hardcode/ask for values.
const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || '';
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || '';
const RAZORPAY_WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || '';
const RAZORPAY_API_BASE = (process.env.RAZORPAY_API_BASE || 'https://api.razorpay.com').replace(/\/$/, '');
const razorpayEnabled = () => !!(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET);
// Customer online payment + Route split to driver: extra gate. Route needs
// separate Razorpay activation; owner sets RAZORPAY_ROUTE_ENABLED=1 in Railway
// only after Route is approved. Until then customer pay UI/endpoints stay off
// and cash + wallet commission works exactly as before.
const routeEnabled = () => razorpayEnabled() && ['1', 'true'].includes(String(process.env.RAZORPAY_ROUTE_ENABLED || '').toLowerCase());
const customerPayEnabled = () => routeEnabled();

const DEFAULT_SETTINGS = {
  first5Fare: 100, rateUpto30: 30, rate31to50: 20, rate51to130: 15, rateAbove130: 13,
  waitingPerHour: 100, commissionPct: 5, dropRate: 14, emptyRate: 10, emptyFreeKm: 2, upiId: 'Ponnuvel.tl-2@oksbi', sosPhone: '', whatsappPhone: ''
};

let db;
function load() {
  try { db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); }
  catch { db = { settings: { ...DEFAULT_SETTINGS }, customers: [], drivers: [], bookings: [], sessions: [], recharges: [], devices: [], payments: [] }; save(); }
  db.settings = { ...DEFAULT_SETTINGS, ...db.settings };
  db.customers = db.customers || []; db.drivers = db.drivers || []; db.bookings = db.bookings || [];
  db.sessions = (db.sessions || []).filter(s => s.exp > Date.now()); db.recharges = db.recharges || []; db.devices = db.devices || []; db.payments = db.payments || [];
  db.security = db.security || { events: [], blocks: [], fails: {} }; db.security.events = db.security.events || []; db.security.blocks = db.security.blocks || []; db.security.fails = db.security.fails || {};
  for (const d of db.drivers) { if (typeof d.walletBalance !== 'number') d.walletBalance = 0; d.walletHistory = d.walletHistory || []; if (typeof ensureOnlineFields === 'function') ensureOnlineFields(d); }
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
  return send(req, res, 200, { token, name: extra.name || '', phone: extra.phone || '' });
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
// ---- daily offer: real discount, same for ALL customers that IST day ----
// Deterministic by IST date: pct cycles 3,5,2,4,1 (always 1..5, changes daily,
// never always 5); theme/angle rotates separately. Locked on each booking at
// creation, so a trip ending next day keeps the booking day's offer.
const OFFER_PCTS = [3, 5, 2, 4, 1];
const OFFER_THEMES = ['local city rides', 'airport trips', 'family trips', 'outstation trips', 'night rides', 'shopping trips', 'temple trips'];
function istDateKey(d = new Date()) { return new Date(d.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10); }

// ---- driver online duration (Admin + driver's OWN state only: never in pubDriver/customer views) ----
// onlineSince = current session start; completed sessions accumulate into
// onlineByDay (IST day -> ms), totalOnlineMs, onlineSessionCount (+ per-day).
function ensureOnlineFields(d) {
  if (!d.onlineByDay || typeof d.onlineByDay !== 'object') d.onlineByDay = {};
  if (!d.onlineSessionsByDay || typeof d.onlineSessionsByDay !== 'object') d.onlineSessionsByDay = {};
  if (typeof d.totalOnlineMs !== 'number') d.totalOnlineMs = 0;
  if (typeof d.onlineSessionCount !== 'number') d.onlineSessionCount = 0;
  if (d.onlineSince === undefined) d.onlineSince = null;
  if (d.lastOnlineAt === undefined) d.lastOnlineAt = null;
  return d;
}
function addOnlineSpan(d, start, end) { // split a finished span across IST days
  ensureOnlineFields(d);
  let t = Math.min(start, end);
  while (t < end) {
    const day = istDateKey(new Date(t));
    const nextMidnightIst = Date.parse(day + 'T00:00:00Z') - 5.5 * 3600e3 + 864e5;
    const segEnd = Math.min(end, nextMidnightIst);
    d.onlineByDay[day] = (d.onlineByDay[day] || 0) + (segEnd - t);
    t = segEnd;
  }
  d.totalOnlineMs += Math.max(0, end - start);
}
function setDriverOnline(d, on, now = Date.now()) {
  ensureOnlineFields(d);
  if (on) {
    if (!d.online) {
      d.online = true; d.onlineSince = now; d.lastOnlineAt = now;
      d.onlineSessionCount += 1;
      const day = istDateKey(new Date(now));
      d.onlineSessionsByDay[day] = (d.onlineSessionsByDay[day] || 0) + 1;
    } else if (!d.onlineSince) { // legacy driver already online before tracking
      d.onlineSince = d.locAt || now; d.lastOnlineAt = d.lastOnlineAt || d.onlineSince;
    }
  } else {
    if (d.online && d.onlineSince) addOnlineSpan(d, d.onlineSince, now);
    if (d.online) { d.lastOnlineAt = now; d.lastOfflineAt = now; }
    d.online = false; d.onlineSince = null;
  }
  return d;
}
function onlineStats(d, now = Date.now()) { // live: current session included
  ensureOnlineFields(d);
  const since = d.online ? (d.onlineSince || d.locAt || null) : null;
  const currentMs = since ? Math.max(0, now - since) : 0;
  const today = istDateKey(new Date(now));
  // portion of current session that falls today (IST)
  const todayStart = Date.parse(today + 'T00:00:00Z') - 5.5 * 3600e3;
  const currentTodayMs = since ? Math.max(0, now - Math.max(since, todayStart)) : 0;
  return {
    onlineSince: since,
    currentOnlineMs: currentMs,
    todayOnlineMs: (d.onlineByDay[today] || 0) + currentTodayMs,
    totalOnlineMs: d.totalOnlineMs + currentMs,
    sessionsToday: d.onlineSessionsByDay[today] || 0,
    sessionsTotal: d.onlineSessionCount,
    lastOnlineAt: d.online ? (d.lastOnlineAt || since) : (d.lastOnlineAt || null),
    lastOfflineAt: d.lastOfflineAt || null,
  };
}
function dailyOffer(dateKey = istDateKey()) {
  const dayNum = Math.floor(Date.parse(dateKey + 'T00:00:00Z') / 864e5);
  const idx = ((dayNum % OFFER_PCTS.length) + OFFER_PCTS.length) % OFFER_PCTS.length;
  const tIdx = ((dayNum % OFFER_THEMES.length) + OFFER_THEMES.length) % OFFER_THEMES.length;
  return { pct: OFFER_PCTS[idx], theme: OFFER_THEMES[tIdx], date: dateKey };
}
function todaysOffer() {
  const o = dailyOffer();
  // Test-only override (smoke tests pin pct=3 for exact bill math).
  // Ignored unless NODE_ENV=test, so production always uses the daily cycle.
  if (process.env.NODE_ENV === 'test' && process.env.OFFER_PCT_OVERRIDE) {
    const pct = Math.min(5, Math.max(1, Math.round(Number(process.env.OFFER_PCT_OVERRIDE) || o.pct)));
    return { ...o, pct };
  }
  return o;
}
function billFor(km, waitingHrs, toll, parking, s = db.settings, tripType = 'round', emptyKm = 0, offerPct = 0) {
  tripType = normTripType(tripType);
  const distanceFare = fareFor(km, s, tripType);
  const freeHrs = (tripType === 'round' && km > 50) ? 1 : 0; // round: first waiting hour free only over 50 km; drop: no free waiting at all
  const waitingCharge = Math.max(0, (Number(waitingHrs) || 0) - freeHrs) * s.waitingPerHour;
  const empty = emptyChargeFor(emptyKm, s);
  const base = distanceFare + waitingCharge; // discount + commission base (empty/toll/parking excluded)
  const pct = Math.min(5, Math.max(0, Number(offerPct) || 0));
  // Offer applies only above 5 km; first-5km fixed fare is unchanged.
  const discount = km > 5 ? Math.round(base * pct / 100) : 0;
  const total = base - discount + empty.emptyCharge + (Number(toll) || 0) + (Number(parking) || 0);
  // Discount is funded from commission so driver net is unchanged:
  // effective commission % = max(0, commissionPct - offerPct). If Admin set
  // commission below the offer, commission is 0 (owner absorbs the rest).
  const commissionPct = km > 5 ? Math.max(0, (Number(s.commissionPct) || 0) - pct) : 0;
  const commission = km > 5 ? Math.round(base * commissionPct / 100) : 0;
  return { km, tripType, distanceFare, waitingHrs: Number(waitingHrs) || 0, waitingCharge, ...empty, toll: Number(toll) || 0, parking: Number(parking) || 0, offerPct: pct, discount, total, commission, commissionPct, commissionBase: base };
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

// ---- AI dispatch: fastest (nearest) within 2km, rotate 30s, widen 5/10/50 ----
// Booking rule (Ponnuvel): a booking is accepted ONLY if an available driver
// (approved, online, fresh GPS, wallet > 0, not on a trip) is within 50 km of
// the pickup. Otherwise: driver-not-available message, no booking created.
const MAX_BOOKING_RADIUS_KM = 50;
const RADII = [2, 5, 10, MAX_BOOKING_RADIUS_KM];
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
          v.offerPct = v.offerPct ?? bk.bill.offerPct ?? 0;
          v.discount = v.discount ?? bk.bill.discount ?? 0;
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
// ---- Razorpay (driver wallet recharge only; old UPI screenshot flow stays) ----
function rzpHmac(secret, data) { return crypto.createHmac('sha256', secret).update(data).digest('hex'); }
function rzpSigOk(secret, data, sig) {
  if (!secret || !sig) return false;
  const exp = Buffer.from(rzpHmac(secret, data)), got = Buffer.from(String(sig));
  return exp.length === got.length && crypto.timingSafeEqual(exp, got);
}
// Idempotent: credits a Razorpay recharge exactly once, whichever of
// checkout-verify / webhook arrives first (or both, or repeats).
function creditRazorpayRecharge(r, paymentId) {
  if (!r || r.gateway !== 'razorpay' || r.status === 'approved') return false;
  if (paymentId && (db.recharges || []).some(x => x.id !== r.id && x.txnId === paymentId && x.status === 'approved')) return false;
  const d = db.drivers.find(x => x.id === r.driverId); if (!d) return false;
  r.status = 'approved'; r.decidedAt = Date.now(); r.txnId = paymentId || r.txnId || '';
  walletTxn(d, 'recharge', r.amount, 'Wallet recharge (Razorpay)', { rechargeId: r.id, txnId: r.txnId, gateway: 'razorpay', orderId: r.orderId });
  save(); return true;
}
async function razorpayApi(method, path, body, extraHeaders = {}) {
  const r = await fetch(RAZORPAY_API_BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + Buffer.from(RAZORPAY_KEY_ID + ':' + RAZORPAY_KEY_SECRET).toString('base64'), ...extraHeaders },
    body: body == null ? undefined : JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('razorpay ' + method + ' ' + path + ' failed ' + r.status + ' ' + (j.error?.description || j.error?.code || ''));
  return j;
}
async function razorpayCreateOrder(amount, receipt, notes, transfers) {
  const body = { amount: Math.round(amount * 100), currency: 'INR', receipt, notes };
  if (transfers && transfers.length) body.transfers = transfers; // Route split decided at order creation
  const j = await razorpayApi('POST', '/v1/orders', body);
  if (!j.id) throw new Error('razorpay order failed: no id');
  return j;
}
// Driver payout (Route linked account): full bank number is sent to Razorpay
// only and NEVER stored here — only linkedAccountId + masked last4 + IFSC.
const payoutView = d => d?.payout ? { linked: !!d.payout.linkedAccountId, status: d.payout.status || '', bankLast4: d.payout.bankLast4 || '', ifsc: d.payout.ifsc || '', beneficiaryName: d.payout.beneficiaryName || '', updatedAt: d.payout.updatedAt || null } : { linked: false, status: '', bankLast4: '', ifsc: '', beneficiaryName: '', updatedAt: null };
const driverCanReceiveOnline = d => !!(d?.payout?.linkedAccountId && ['created', 'activated', 'active'].includes(String(d.payout.status || 'created').toLowerCase()));
// Idempotent settle for a customer online payment (verify OR webhook, repeats safe).
// Split already set on the order: driverAmount -> driver linked account,
// commission stays with owner. Commission was wallet-deducted at trip end
// (cash default), so refund it to the wallet here — never double commission.
function settleCustomerPayment(pay, paymentId) {
  if (!pay || pay.gateway !== 'razorpay' || pay.status === 'paid') return false;
  const bk = db.bookings.find(x => x.id === pay.bookingId); if (!bk) return false;
  if (bk.onlinePayment?.status === 'paid' && bk.onlinePayment.paymentId && bk.onlinePayment.paymentId !== paymentId) {
    pay.status = 'duplicate_paid'; pay.paymentId = paymentId || pay.paymentId || ''; pay.paidAt = Date.now(); save(); return false; // Admin attention; no second wallet refund
  }
  pay.status = 'paid'; pay.paymentId = paymentId || pay.paymentId || ''; pay.paidAt = Date.now();
  bk.onlinePayment = { status: 'paid', method: 'online', amount: pay.amount, commission: pay.commission, driverAmount: pay.driverAmount, orderId: pay.orderId, paymentId: pay.paymentId, paidAt: pay.paidAt };
  bk.paymentStatus = 'paid'; bk.paymentMethod = 'online';
  const drv = db.drivers.find(x => x.id === bk.driverId);
  if (drv && bk.commissionVia === 'wallet' && bk.bill?.commission > 0 &&
      !(drv.walletHistory || []).some(h => h.type === 'commission_refund' && h.bookingId === bk.id)) {
    walletTxn(drv, 'commission_refund', bk.bill.commission, 'Commission refund (online payment)', { bookingId: bk.id, pickup: bk.pickup, drop: bk.drop, customerName: bk.name, km: bk.bill.km, fare: bk.bill.total, commission: bk.bill.commission });
    bk.walletBalanceAfter = walletBalance(drv);
  }
  bk.commissionPaid = true; bk.commissionVia = 'online_split';
  save(); return true;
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
  b.offeredTo = b.offeredTo || []; b.radiusStage = 0; // re-scan 2/5/10/50 each retry (never beyond 50 km)
  const pool = eligibleDrivers(b).filter(x => b.pickupLat == null || x.dist <= MAX_BOOKING_RADIUS_KM);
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
// Gemini 3.8 Flash: default thinking is "medium" and "minimal" is NOT
// supported on this model (400) — "low" is the fastest valid level.
// temperature/topP/topK are deprecated+ignored on Gemini 3.x, so omit them.
// maxOutputTokens covers thinking + reply together, so keep enough headroom
// or the reply can come back empty/truncated (MAX_TOKENS) -> fallback.
async function geminiGenerate(parts, generationConfig, timeoutMs, label, model = GEMINI_MODEL) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  const post = cfg => fetch(`${GEMINI_API_BASE}/v1beta/models/${model}:generateContent`, {
    method: 'POST', signal: ctl.signal,
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ parts }], generationConfig: cfg })
  });
  try {
    let r = await post(generationConfig);
    if (r.status === 400 && generationConfig.thinkingConfig) {
      // Model override may not accept thinkingConfig — retry once without it.
      const { thinkingConfig, ...rest } = generationConfig;
      console.error(label, '400 with thinkingConfig, retrying without:', (await r.text()).slice(0, 200));
      r = await post(rest);
    }
    if (!r.ok) { console.error(label, r.status, (await r.text()).slice(0, 200)); return null; }
    const j = await r.json();
    const cand = j.candidates?.[0];
    const text = (cand?.content?.parts || []).filter(x => !x.thought).map(x => x.text || '').join('').trim();
    if (!text) console.error(label, 'empty reply, finishReason:', cand?.finishReason || 'none');
    return text || null;
  } catch (e) { console.error(label, e.name === 'AbortError' ? `timeout ${timeoutMs}ms` : e.message); return null; }
  finally { clearTimeout(timer); }
}
async function geminiVision(prompt, images) {
  if (!GEMINI_API_KEY || !images.length) return null;
  const parts = [{ text: prompt }];
  for (const img of images) parts.push({ inline_data: { mime_type: img.mimeType, data: img.data } });
  const text = await geminiGenerate(parts,
    { maxOutputTokens: 2048, responseMimeType: 'application/json', thinkingConfig: { thinkingLevel: 'low' } },
    30000, 'gemini');
  if (!text) return null;
  try { return JSON.parse(text.replace(/^```(?:json)?|```$/gm, '').trim()); }
  catch (e) { console.error('gemini', 'bad JSON:', e.message); return null; }
}

// Text-only AI call (customer support + daily ad). Keys stay server-side.
// Gemini first (short replies, low thinking, 8s cap); Groq backup with the
// SAME prompt, so the same privacy/knowledge rules apply either way.
// Caller falls back to built-in rules when both return null.
function parseAiJson(text, label) {
  try { return JSON.parse(text.replace(/^```(?:json)?|```$/gm, '').trim()); }
  catch (e) { console.error(label, 'bad JSON:', e.message); return null; }
}
async function geminiText(prompt, json = false) {
  if (!GEMINI_API_KEY) return null;
  const text = await geminiGenerate([{ text: prompt }],
    { maxOutputTokens: 384, thinkingConfig: { thinkingLevel: 'low' },
      ...(json ? { responseMimeType: 'application/json' } : {}) },
    8000, 'gemini-text', process.env.GEMINI_TEXT_MODEL || 'gemini-3.5-flash-lite');
  if (!text) return null;
  return json ? parseAiJson(text, 'gemini-text') : text;
}
async function groqText(prompt, json = false) {
  if (!GROQ_API_KEY) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(`${GROQ_API_BASE}/chat/completions`, {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + GROQ_API_KEY },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [{ role: 'user', content: prompt }],
        max_completion_tokens: 384,
        ...(json ? { response_format: { type: 'json_object' } } : {})
      })
    });
    if (!r.ok) { console.error('groq-text', r.status, (await r.text()).slice(0, 200)); return null; }
    const j = await r.json();
    const text = String(j.choices?.[0]?.message?.content || '').trim();
    if (!text) { console.error('groq-text', 'empty reply'); return null; }
    return json ? parseAiJson(text, 'groq-text') : text;
  } catch (e) { console.error('groq-text', e.name === 'AbortError' ? 'timeout 8000ms' : e.message); return null; }
  finally { clearTimeout(timer); }
}
async function aiText(prompt, json = false) {
  const out = await geminiText(prompt, json);
  return out ?? groqText(prompt, json);
}

// ---- customer support chat (Gemini, Groq backup, rule fallback, rate limited) ----
const supportHits = new Map(); // ip -> [timestamps]
function supportRateLimited(ip) {
  const now = Date.now(), win = 10 * 60 * 1000, max = 15;
  const arr = (supportHits.get(ip) || []).filter(t => now - t < win);
  arr.push(now); supportHits.set(ip, arr);
  if (supportHits.size > 5000) supportHits.clear();
  return arr.length > max;
}
// Live cab availability right now: same eligibility as dispatch (approved,
// online, GPS fresh <90s, wallet not blocked, not on an active trip).
// Counts + car types only — never driver names/phones/locations.
function liveAvailability() {
  const pool = eligibleDrivers({}); // no pickup -> dist 0 for all
  const byType = { Mini: 0, Sedan: 0, SUV: 0 };
  for (const { d } of pool) byType[['Mini', 'Sedan', 'SUV'].includes(d.carType) ? d.carType : 'Sedan']++;
  return { count: pool.length, byType };
}
function availabilityReply(lang) {
  const ta = lang !== 'en';
  const { count, byType } = liveAvailability();
  const types = Object.entries(byType).filter(([, n]) => n > 0)
    .map(([t, n]) => `${ta ? ({ Mini: 'மினி', Sedan: 'செடான்', SUV: 'எஸ்யூவி' }[t]) : t}: ${n}`).join(', ');
  if (count > 0) return ta
    ? `ஆமாங்க! 🚕 இப்போ ${count} வாகனம் இணையத்தில் உள்ளது (${types}). ஏறும் இடம், இறங்கும் இடம் போட்டு முன்பதிவு செய்யுங்கள் — அருகில் உள்ள வாகனத்திற்கு முன்பதிவு தானாகச் செல்லும். எங்கிருந்து எங்கே போகணும்?`
    : `Yes! 🚕 ${count} cab(s) available now (${types}). Enter pickup and drop and book — your booking goes automatically to a nearby cab. Where are you travelling from and to?`;
  return ta
    ? 'இந்த இடத்தில் வாகனம் இல்லை. சிறிது நேரம் கழித்து மீண்டும் முயலுங்கள்.'
    : 'Cab not available at this location. Please try again in a little while.';
}

// Help-chat language is SEPARATE from the website interface language:
// saying "Tamil pesu" / "Hindi bolo" / "Speak in Telugu" inside the chat
// switches ONLY this chat (text + mic + voice reply), never the full site.
const SUPPORT_LANGS = {
  ta:{name:'Tamil',speech:'ta-IN',names:['tamil','tamizh','தமிழ்']},
  en:{name:'English',speech:'en-IN',names:['english','ஆங்கிலம்']},
  te:{name:'Telugu',speech:'te-IN',names:['telugu','తెలుగు']},
  ml:{name:'Malayalam',speech:'ml-IN',names:['malayalam','മലയാളം']},
  kn:{name:'Kannada',speech:'kn-IN',names:['kannada','ಕನ್ನಡ']},
  hi:{name:'Hindi',speech:'hi-IN',names:['hindi','हिन्दी','हिंदी']},
  bn:{name:'Bengali',speech:'bn-IN',names:['bengali','bangla','বাংলা']},
  mr:{name:'Marathi',speech:'mr-IN',names:['marathi','मराठी']},
  gu:{name:'Gujarati',speech:'gu-IN',names:['gujarati','ગુજરાતી']},
  pa:{name:'Punjabi',speech:'pa-IN',names:['punjabi','ਪੰਜਾਬੀ']},
  or:{name:'Odia',speech:'or-IN',names:['odia','oriya','ଓଡ଼ିଆ']},
  as:{name:'Assamese',speech:'as-IN',names:['assamese','অসমীয়া']},
  ur:{name:'Urdu',speech:'ur-IN',names:['urdu','اردو']},
  sa:{name:'Sanskrit',speech:'sa-IN',names:['sanskrit','संस्कृत']},
  ne:{name:'Nepali',speech:'ne-IN',names:['nepali','नेपाली']},
  kok:{name:'Konkani',speech:'kok-IN',names:['konkani','कोंकणी']},
  mai:{name:'Maithili',speech:'mai-IN',names:['maithili','मैथिली']},
  doi:{name:'Dogri',speech:'doi-IN',names:['dogri','डोगरी']},
  brx:{name:'Bodo',speech:'brx-IN',names:['bodo','बड़ो']},
  sat:{name:'Santali',speech:'sat-IN',names:['santali','santhali','ᱥᱟᱱᱛᱟᱲᱤ']},
  sd:{name:'Sindhi',speech:'sd-IN',names:['sindhi','سنڌي']},
  ks:{name:'Kashmiri',speech:'ks-IN',names:['kashmiri','कॉशुर']},
  mni:{name:'Manipuri',speech:'mni-IN',names:['manipuri','meitei','ꯃꯅꯤꯄꯨꯔꯤ']},
};
const SUPPORT_SPEECH_VERBS = ['pesu','pesunga','pesalam','pesanum','pesunga','speak','talk','reply','answer','sollu','sollunga','bolo','boliye','matladu','matladandi','samsarikku','samsaarikk','matanadi','matanadri','katha','பேசு','பேசுங்க','பேசணும்','சொல்லு','சொல்லுங்க','बोलो','बोलिए','మాట్లాడు','మాట్లాడండి','സംസാരിക്കൂ','ಮಾತನಾಡಿ','বলুন','बोला','બોલો','ਬੋਲੋ','କୁହନ୍ତୁ','কওক','بولیں','switch','change'];
function detectSupportLangSwitch(q) {
  const m = ' ' + String(q || '').toLowerCase().trim() + ' ';
  let best = null, bestAt = -1;
  for (const [code, info] of Object.entries(SUPPORT_LANGS)) {
    for (const n of info.names) {
      const at = m.indexOf(n); if (at < 0) continue;
      const around = m.slice(Math.max(0, at - 14), at + n.length + 18);
      const wants = SUPPORT_SPEECH_VERBS.some(v => /^[a-z]+$/.test(v) ? new RegExp('\\b' + v + '\\b').test(around) : around.includes(v))
        || /(^|\s)(in|la|li|lo|alli|madhye|mein|me|il|yil)\s*$/.test(m.slice(0, at))
        || new RegExp('^\\s*' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\s*(la|li|lo|alli|madhye|mein|me|il|yil|language|mozhi|bhasha))?\\s*[.!?]*\\s*$').test(m.trim())
        || m.includes(n + ' la') || m.includes(n + 'li') || m.includes(n + 'lo') || m.includes(n + 'il') || m.includes(n + 'yil') || m.includes(n + 'alli') || m.includes(n + 'madhye') || m.includes(n + 'mein')
        || m.includes('தமிழ்ல') || m.includes('தமிழில்') || m.includes('ஆங்கிலத்தில்');
      if (wants && at >= bestAt) { best = code; bestAt = at; }
    }
  }
  return best;
}

const SUPPORT_CONFIRM = {
  ta:'சரிங்க, இனிமே இந்த உதவி chat-ல தமிழ்லயே பேசுறேன். Website அப்படியே இருக்கும். என்ன தெரியணும், கேளுங்க!',
  en:'Sure! I will speak in English in this Help chat from now. The website will stay as it is. What would you like to know?',
  te:'సరే, ఇక నుంచి ఈ సహాయ చాట్‌లో తెలుగులోనే మాట్లాడతాను. వెబ్‌సైట్ అలాగే ఉంటుంది. ఏమి తెలుసుకోవాలి, అడగండి!',
  ml:'ശരി, ഇനി ഈ സഹായ ചാറ്റിൽ മലയാളത്തിൽ തന്നെ സംസാരിക്കാം. വെബ്സൈറ്റ് അതുപോലെ തന്നെ ഇരിക്കും. എന്താണ് അറിയേണ്ടത്, ചോദിക്കൂ!',
  kn:'ಸರಿ, ಇನ್ನು ಮುಂದೆ ಈ ಸಹಾಯ ಚಾಟ್‌ನಲ್ಲಿ ಕನ್ನಡದಲ್ಲೇ ಮಾತನಾಡುತ್ತೇನೆ. ವೆಬ್‌ಸೈಟ್ ಹಾಗೆಯೇ ಇರುತ್ತದೆ. ಏನು ತಿಳಿಯಬೇಕು, ಕೇಳಿ!',
  hi:'ठीक है, अब से इस सहायता चैट में हिंदी में ही बात करूँगा। वेबसाइट वैसी ही रहेगी। क्या जानना है, पूछिए!',
  bn:'ঠিক আছে, এখন থেকে এই সহায়তা চ্যাটে বাংলাতেই কথা বলব। ওয়েবসাইট যেমন আছে তেমনই থাকবে। কী জানতে চান, জিজ্ঞাসা করুন!',
  mr:'ठीक आहे, आता या मदत चॅटमध्ये मराठीतच बोलेन. वेबसाइट तशीच राहील. काय जाणून घ्यायचे आहे, विचारा!',
  gu:'બરાબર, હવેથી આ મદદ ચેટમાં ગુજરાતીમાં જ વાત કરીશ. વેબસાઇટ એવી જ રહેશે. શું જાણવું છે, પૂછો!',
  pa:'ਠੀਕ ਹੈ, ਹੁਣ ਤੋਂ ਇਸ ਮਦਦ ਚੈਟ ਵਿੱਚ ਪੰਜਾਬੀ ਵਿੱਚ ਹੀ ਗੱਲ ਕਰਾਂਗਾ। ਵੈੱਬਸਾਈਟ ਉਵੇਂ ਹੀ ਰਹੇਗੀ। ਕੀ ਜਾਣਨਾ ਹੈ, ਪੁੱਛੋ!',
  or:'ଠିକ୍ ଅଛି, ଏବେଠାରୁ ଏହି ସହାୟତା ଚାଟ୍‌ରେ ଓଡ଼ିଆରେ ହିଁ କଥା ହେବି। ୱେବସାଇଟ୍ ସେମିତି ରହିବ। କଣ ଜାଣିବାକୁ ଚାହାଁନ୍ତି, ପଚାରନ୍ତୁ!',
  ur:'ٹھیک ہے، اب سے اس مدد چیٹ میں اردو میں ہی بات کروں گا۔ ویب سائٹ ویسی ہی رہے گی۔ کیا جاننا ہے، پوچھیں!',
  as:'ঠিক আছে, এতিয়াৰ পৰা এই সহায় চেটত অসমীয়াতে কথা পাতিম। ৱেবছাইটটো যেনেকৈ আছে তেনেকৈ থাকিব। কি জানিব বিচাৰে, সোধক!',
  ne:'ठीक छ, अबदेखि यो सहायता च्याटमा नेपालीमै कुरा गर्नेछु। वेबसाइट त्यस्तै रहनेछ। के जान्न चाहनुहुन्छ, सोध्नुहोस्!',
};
const supportConfirm = code => SUPPORT_CONFIRM[code] || `Sure! I will speak in ${(SUPPORT_LANGS[code] || {}).name || code} in this Help chat from now. The website will stay as it is. What would you like to know?`;
const SUPPORT_FALLBACK_GENERIC = {
  te:'నమస్కారం! YT Cabs సహాయం. నగర పరిధిలో మొదటి 5 km కేవలం ₹{f}. ఛార్జీ, బుకింగ్ గురించి అడగండి.',
  ml:'നമസ്കാരം! YT Cabs സഹായം. നഗരപരിധിയിൽ ആദ്യ 5 km വെറും ₹{f}. നിരക്ക്, ബുക്കിംഗ് എന്നിവ ചോദിക്കൂ.',
  kn:'ನಮಸ್ಕಾರ! YT Cabs ಸಹಾಯ. ನಗರ ಮಿತಿಯಲ್ಲಿ ಮೊದಲ 5 km ಕೇವಲ ₹{f}. ದರ, ಬುಕಿಂಗ್ ಬಗ್ಗೆ ಕೇಳಿ.',
  hi:'नमस्ते! YT Cabs सहायता। शहर सीमा में पहले 5 km सिर्फ ₹{f}। किराया, बुकिंग के बारे में पूछिए।',
  bn:'নমস্কার! YT Cabs সহায়তা। শহরের সীমায় প্রথম 5 km মাত্র ₹{f}। ভাড়া, বুকিং সম্পর্কে জিজ্ঞাসা করুন।',
  mr:'नमस्कार! YT Cabs मदत. शहर मर्यादेत पहिले 5 km फक्त ₹{f}. भाडे, बुकिंगबद्दल विचारा.',
  gu:'નમસ્તે! YT Cabs મદદ. શહેર મર્યાદામાં પહેલા 5 km ફક્ત ₹{f}. ભાડું, બુકિંગ વિશે પૂછો.',
  pa:'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ! YT Cabs ਮਦਦ। ਸ਼ਹਿਰ ਹੱਦ ਵਿੱਚ ਪਹਿਲੇ 5 km ਸਿਰਫ਼ ₹{f}। ਕਿਰਾਇਆ, ਬੁਕਿੰਗ ਬਾਰੇ ਪੁੱਛੋ।',
  or:'ନମସ୍କାର! YT Cabs ସହାୟତା। ସହର ସୀମା ଭିତରେ ପ୍ରଥମ 5 km ମାତ୍ର ₹{f}। ଭଡ଼ା, ବୁକିଂ ବିଷୟରେ ପଚାରନ୍ତୁ।',
  ur:'السلام علیکم! YT Cabs مدد۔ شہر کی حد میں پہلے 5 km صرف ₹{f}۔ کرایہ، بکنگ کے بارے میں پوچھیں۔',
  as:'নমস্কাৰ! YT Cabs সহায়। চহৰ সীমাৰ ভিতৰত প্ৰথম 5 km মাত্ৰ ₹{f}। ভাড়া, বুকিং সম্পৰ্কে সোধক।',
  ne:'नमस्ते! YT Cabs सहायता। शहर सीमा भित्र पहिलो 5 km मात्र ₹{f}। भाडा, बुकिङबारे सोध्नुहोस्।',
};

// ---- Help AI map/fare access: place pair -> road distance -> real fare ----
// Deterministic (never Gemini-invented): known TN places + Nominatim geocode
// (same source as booking autocomplete) + OSRM road route (same as booking
// estimate), haversine fallback. Fare = Ponnuvel rules via fareFor/billFor
// logic + today's offer. Per-km rates are never quoted.
const KNOWN_PLACES = [
  ['Karur','கரூர்',10.9601,78.0766,['karur','கரூர்']],
  ['Erode','ஈரோடு',11.3410,77.7172,['erode','ஈரோடு','eerodu']],
  ['Tiruchirappalli','திருச்சி',10.7905,78.7047,['tiruchirappalli','trichy','tiruchi','திருச்சி','திருச்சிராப்பள்ளி']],
  ['Coimbatore','கோயம்புத்தூர்',11.0168,76.9558,['coimbatore','kovai','கோயம்புத்தூர்','கோவை']],
  ['Salem','சேலம்',11.6643,78.1460,['salem','சேலம்']],
  ['Namakkal','நாமக்கல்',11.2189,78.1674,['namakkal','நாமக்கல்']],
  ['Dindigul','திண்டுக்கல்',10.3673,77.9803,['dindigul','திண்டுக்கல்']],
  ['Madurai','மதுரை',9.9252,78.1198,['madurai','மதுரை']],
  ['Chennai','சென்னை',13.0827,80.2707,['chennai','madras','சென்னை']],
  ['Tiruppur','திருப்பூர்',11.1085,77.3411,['tiruppur','tirupur','திருப்பூர்']],
  ['Palani','பழனி',10.4500,77.5200,['palani','பழனி']],
  ['Thanjavur','தஞ்சாவூர்',10.7870,79.1378,['thanjavur','tanjore','தஞ்சாவூர்']],
  ['Kumbakonam','கும்பகோணம்',10.9602,79.3845,['kumbakonam','கும்பகோணம்']],
  ['Pollachi','பொள்ளாச்சி',10.6580,77.0081,['pollachi','பொள்ளாச்சி']],
  ['Udumalpet','உடுமலைப்பேட்டை',10.5828,77.2447,['udumalpet','udumalai','உடுமலை']],
  ['Aravakurichi','அரவக்குறிச்சி',10.7700,77.9100,['aravakurichi','அரவக்குறிச்சி']],
  ['Kulithalai','குளித்தலை',10.9400,78.4200,['kulithalai','குளித்தலை']],
  ['Musiri','முசிறி',10.9500,78.4400,['musiri','முசிறி']],
  ['Perambalur','பெரம்பலூர்',11.2320,78.8820,['perambalur','பெரம்பலூர்']],
  ['Ariyalur','அரியலூர்',11.1400,79.0780,['ariyalur','அரியலூர்']],
  ['Pudukkottai','புதுக்கோட்டை',10.3797,78.8208,['pudukkottai','புதுக்கோட்டை']],
  ['Theni','தேனி',10.0104,77.4768,['theni','தேனி']],
  ['Tirunelveli','திருநெல்வேலி',8.7139,77.7567,['tirunelveli','nellai','திருநெல்வேலி']],
  ['Kanyakumari','கன்னியாகுமரி',8.0883,77.5385,['kanyakumari','கன்னியாகுமரி']],
  ['Vellore','வேலூர்',12.9165,79.1325,['vellore','வேலூர்']],
  ['Puducherry','புதுச்சேரி',11.9416,79.8083,['puducherry','pondicherry','புதுச்சேரி','பாண்டிச்சேரி']],
  ['Bengaluru','பெங்களூரு',12.9716,77.5946,['bengaluru','bangalore','பெங்களூரு']],
  ['Mysuru','மைசூரு',12.2958,76.6394,['mysuru','mysore','மைசூரு']],
  ['Kochi','கொச்சி',9.9312,76.2673,['kochi','cochin','கொச்சி']],
  ['Thiruvananthapuram','திருவனந்தபுரம்',8.5241,76.9366,['thiruvananthapuram','trivandrum','திருவனந்தபுரம்']],
  ['Coimbatore Airport','கோயம்புத்தூர் விமான நிலையம்',11.0300,77.0434,['coimbatore airport','kovai airport']],
  ['Trichy Airport','திருச்சி விமான நிலையம்',10.7654,78.7097,['trichy airport','tiruchirappalli airport']],
  ['Madurai Airport','மதுரை விமான நிலையம்',9.8345,78.0934,['madurai airport']],
  ['Chennai Airport','சென்னை விமான நிலையம்',13.0600,80.1660,['chennai airport']],
].map(([en,ta,lat,lng,aliases]) => ({ en, ta, lat, lng, aliases }));
const geoCache = new Map();
function knownPlacesIn(text) {
  const m = ' ' + String(text || '').toLowerCase() + ' ';
  const hits = [];
  for (const pl of KNOWN_PLACES) for (const a of pl.aliases) {
    const at = m.indexOf(a.toLowerCase());
    if (at >= 0) { hits.push({ pl, at, len: a.length }); break; }
  }
  // Drop a shorter place contained inside a longer match (airport vs city).
  return hits.filter(h => !hits.some(o => o !== h && o.at <= h.at && o.at + o.len >= h.at + h.len && o.len > h.len))
    .sort((a, b) => a.at - b.at).map(h => h.pl);
}
async function fetchJsonTimeout(url, ms = 3500, headers = {}) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, { signal: ctl.signal, headers }); if (!r.ok) return null; return await r.json(); }
  catch { return null; } finally { clearTimeout(t); }
}
async function geocodePlace(name) {
  const key = String(name || '').trim().toLowerCase();
  if (!key) return null;
  const known = KNOWN_PLACES.find(pl => pl.aliases.some(a => a.toLowerCase() === key) || pl.en.toLowerCase() === key);
  if (known) return known;
  if (geoCache.has(key)) return geoCache.get(key);
  // Google-style free ranking: fetch candidates, prefer exact name + Tamil
  // Nadu + importance (no blind ", Tamil Nadu" suffix hurting POI names).
  const params = new URLSearchParams({ format: 'jsonv2', limit: '8', countrycodes: 'in',
    viewbox: '76.2,13.7,80.5,7.9', bounded: '0', addressdetails: '1', dedupe: '1', q: name });
  let j = await fetchJsonTimeout('https://nominatim.openstreetmap.org/search?' + params, 3500,
    { 'User-Agent': 'YT-Cabs-Support/1.0 (cab booking help chat)' });
  if ((!Array.isArray(j) || !j.length) && !/tamil nadu|india/i.test(name)) {
    params.set('q', name + ', Tamil Nadu, India');
    j = await fetchJsonTimeout('https://nominatim.openstreetmap.org/search?' + params, 3500,
      { 'User-Agent': 'YT-Cabs-Support/1.0 (cab booking help chat)' });
  }
  const nq = String(name).trim().toLowerCase();
  const best = (Array.isArray(j) ? j : []).map(x => {
    const nm = String(x.name || String(x.display_name || '').split(',')[0]).toLowerCase();
    let s = (+x.importance || 0) * 22 + (nm === nq ? 90 : nm.startsWith(nq) ? 40 : nm.includes(nq) ? 36 : 0);
    if (/tamil nadu/i.test((x.address || {}).state || '')) s += 26;
    else if (+x.lat >= 7.9 && +x.lat <= 13.7 && +x.lon >= 76.2 && +x.lon <= 80.5) s += 13; else s -= 12;
    return { x, s };
  }).sort((a, b) => b.s - a.s)[0]?.x;
  const hit = best ? { en: String(name).trim().replace(/\b\w/g, c => c.toUpperCase()),
    ta: String(name).trim(), lat: +best.lat, lng: +best.lon } : null;
  const out = hit && Number.isFinite(hit.lat) && Number.isFinite(hit.lng) ? hit : null;
  if (geoCache.size > 500) geoCache.clear();
  geoCache.set(key, out);
  return out;
}
async function roadKm(a, b) {
  const j = await fetchJsonTimeout(`https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=false`);
  const d = j?.routes?.[0]?.distance;
  if (d > 0) return d / 1000;
  return haversine(a.lat, a.lng, b.lat, b.lng) * 1.25; // approx road distance
}
const FARE_INTENT = /(fare|charge|price|cost|how much|evlo|evvalavu|evlavu|rate|amount|pay|கட்டண|எவ்வளவு|விலை|காசு|செலவு|ரேட்)/i;
function cleanPlaceName(x) {
  return String(x || '').replace(/[?.!,]/g, ' ')
    .replace(/\b(fare|charge|price|cost|how much|evlo|evvalavu|rate|amount|cab|taxi|booking|book|panna|venum|poganum|travel|trip|round trip|drop taxi|one way|please|yt cabs|yt|ku|kku|la|ilirundhu|irundhu|from|to)\b/gi, ' ')
    .replace(/(கட்டணம்|எவ்வளவு|விலை|முன்பதிவு|போகணும்|வேண்டும்|சென்று திரும்பும்|ஒரு வழி|க்கு|வரை)/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
function parsePlacePair(msg, history) {
  const text = String(msg || '');
  const known = knownPlacesIn(text);
  const uniq = [...new Map(known.map(p => [p.en, p])).values()];
  if (uniq.length >= 2) return { fromName: uniq[0].en, toName: uniq[1].en };
  const m = text.match(/(?:from\s+)?(.+?)\s+(?:to|→|->)\s+(.+)/i)
    || text.match(/(.+?)\s+(?:la irundhu|ilirundhu|irundhu|இலிருந்து|இருந்து)\s+(.+)/i);
  if (m) {
    const a = cleanPlaceName(m[1]), b = cleanPlaceName(m[2]);
    if (a.length >= 3 && b.length >= 3) return { fromName: a, toName: b };
  }
  if (uniq.length === 1 && FARE_INTENT.test(text)) {
    // Follow-up: previous user message named the other place.
    const prev = (Array.isArray(history) ? history : []).filter(h => h.role === 'user').map(h => knownPlacesIn(h.text)).flat();
    const other = prev.find(p => p.en !== uniq[0].en);
    if (other) return { fromName: other.en, toName: uniq[0].en };
    if (uniq[0].en !== 'Karur') return { fromName: 'Karur', toName: uniq[0].en, assumedFrom: true };
  }
  return null;
}
function fareEstimateText(from, to, km, lang, assumedFrom) {
  const s = db.settings, offer = todaysOffer();
  const net = gross => gross - (km > 5 ? Math.round(gross * offer.pct / 100) : 0);
  const kmTxt = (Math.round(km * 10) / 10).toFixed(km < 10 ? 1 : 0);
  const dropTxt = km > DROP_MIN_KM ? net(fareFor(km, s, 'drop')) : null;
  const roundKm = km * 2;
  const roundNet = (g => g - (roundKm > 5 ? Math.round(g * offer.pct / 100) : 0))(fareFor(roundKm, s, 'round'));
  const oneNet = net(fareFor(km, s, 'round'));
  const name = p => lang === 'ta' ? p.ta : p.en;
  const route = `${name(from)} → ${name(to)}`;
  if (lang === 'ta') {
    const main = km <= 5 ? `முதல் 5 km கட்டணம் ₹${s.first5Fare} மட்டும்`
      : dropTxt ? `ஒரு வழி Drop Taxi தோராயமாக ₹${dropTxt} (இன்றைய ${offer.pct}% சலுகையுடன்). சென்று திரும்பும் Round Trip மொத்தம் சுமார் ${Math.round(roundKm)} km, தோராயமாக ₹${roundNet}`
      : `தோராயக் கட்டணம் ₹${oneNet} (இன்றைய ${offer.pct}% சலுகையுடன்)`;
    return `🚕 ${route}: சுமார் ${kmTxt} km. ${main}. சுங்கம்/பார்க்கிங் கூடுதல்; இறுதிக் கட்டணம் odometer தூரப்படி. ${assumedFrom ? 'கரூரில் இருந்து என்று கணக்கிட்டேன். ' : ''}Booking page-ல் ஏறும்/இறங்கும் இடம் போட்டு முன்பதிவு செய்யுங்கள் — எப்போ போகணும்?`;
  }
  const main = km <= 5 ? `first 5 km fare is ₹${s.first5Fare} only`
    : dropTxt ? `one-way Drop Taxi approx ₹${dropTxt} (with today's ${offer.pct}% offer). Round Trip go + return is about ${Math.round(roundKm)} km total, approx ₹${roundNet}`
    : `approx fare ₹${oneNet} (with today's ${offer.pct}% offer)`;
  return `🚕 ${route}: about ${kmTxt} km, ${main}. Toll/parking extra; final fare follows the odometer. ${assumedFrom ? 'I calculated from Karur. ' : ''}Enter pickup and drop on the booking page to book — when do you want to travel?`;
}
async function supportFareReply(msg, history, lang) {
  const text = String(msg || '');
  const kmMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:km|கி\.?\s*மீ|kilomet)/i);
  if (kmMatch && FARE_INTENT.test(text) && !parsePlacePair(text, history)) {
    const km = Number(kmMatch[1]);
    if (km > 0 && km <= 2000)
      return fareEstimateText({ en: 'Your trip', ta: 'உங்கள் பயணம்' }, { en: km + ' km', ta: km + ' km' }, km, lang, false)
        .replace(/Your trip → [\d.]+ km: about [\d.]+ km,/, `For ${km} km:`)
        .replace(/உங்கள் பயணம் → [\d.]+ km: சுமார் [\d.]+ km\./, `${km} km பயணத்திற்கு:`);
  }
  const pair = parsePlacePair(text, history);
  if (!pair) return null;
  if (!FARE_INTENT.test(text) && !/(poganum|travel|trip|book|போகணும்|பயணம்|முன்பதிவு)/i.test(text)) return null;
  const [from, to] = await Promise.all([geocodePlace(pair.fromName), geocodePlace(pair.toName)]);
  if (!from || !to) return lang === 'ta'
    ? 'அந்த இடம் map-ல் கிடைக்கலைங்க. இடத்தின் பெயரைச் சரியாகச் சொல்லுங்கள், இல்லை booking page-ல் ஏறும்/இறங்கும் இடம் போட்டால் கட்டணம் தெரியும்.'
    : 'I could not find that place on the map. Please check the place name, or enter pickup and drop on the booking page to see the fare.';
  const km = await roadKm(from, to);
  if (!(km > 0)) return null;
  return fareEstimateText(from, to, km, lang, pair.assumedFrom);
}

function supportFallback(msg, lang) {
  const s = db.settings, m = String(msg || '').toLowerCase();
  if (lang && lang !== 'ta' && lang !== 'en') // AI down: still answer in chat language (generic)
    return (SUPPORT_FALLBACK_GENERIC[lang] || supportConfirm(lang)).replace('{f}', s.first5Fare);
  const ta = lang !== 'en';
  const has = (...ws) => ws.some(w => m.includes(w));
  // Offer question first (may also contain irukka/kidaikkuma)
  if (has('offer', 'discount', 'சலுகை', 'தள்ளுபடி')) {
    const o = todaysOffer();
    return ta ? `🎉 இன்றைய சலுகை: 5 km-க்கு மேல் எல்லாப் பயணங்களுக்கும் ${o.pct}% தள்ளுபடி தானாகக் கிடைக்கும்! முதல் 5 km ₹${s.first5Fare} அப்படியே. இன்றே முன்பதிவு செய்யுங்கள் — எங்கிருந்து எங்கே போகணும்?`
              : `🎉 Today's offer: ${o.pct}% discount applied automatically on every trip above 5 km! First 5 km stays ₹${s.first5Fare}. Book today — where are you travelling from and to?`;
  }
  // Live availability first (before generic driver/book branches swallow it)
  if (has('available', 'availability', 'irukka', 'iruka', 'kidaikk', 'kidaik', 'கிடைக்க', 'இருக்கா', 'இருக்கிறதா', 'உள்ளதா', 'free cab', 'cab free') ||
      (has('online') && has('cab', 'car', 'vehicle', 'வாகன', 'கார்')))
    return availabilityReply(lang);
  if (has('sos', 'emergency', 'அவசர', 'ஆபத்து'))
    return ta ? 'அவசரம் என்றால் உடனே 112-க்கு அழைக்கவும். பயணத்தின் போது இந்தப் பக்கத்தில் உள்ள SOS பொத்தானையும் அழுத்தலாம்.'
              : 'In an emergency call 112 immediately. During a trip you can also press the SOS button on this page.';
  if (has('cancel', 'ரத்து'))
    return ta ? 'பயணம் தொடங்குவதற்கு முன், "என் பயணங்கள்" பகுதியில் முன்பதிவை ரத்து செய்யலாம். பயணம் தொடங்கிய பிறகு ரத்து செய்ய முடியாது.'
              : 'Before the trip starts, cancel from "My trips". After the trip starts it cannot be cancelled.';
  if (has('drop', 'one way', 'ஒரு வழி'))
    return ta ? `ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். அதில் இலவசக் காத்திருப்பு நேரம் இல்லை; காத்திருப்பு மணிக்கு ₹${s.waitingPerHour}. சுங்கம்/வாகன நிறுத்தக் கட்டணம் கூடுதல்.`
              : `Drop Taxi is only for trips over 50 km, with no free waiting; waiting is ₹${s.waitingPerHour}/hour. Toll/parking extra.`;
  if (has('wait', 'காத்திருப்பு'))
    return ta ? `காத்திருப்பு மணிக்கு ₹${s.waitingPerHour}. சென்று திரும்பும் பயணம் 50 km-க்கு மேல் என்றால் முதல் 1 மணி நேரம் இலவசம்.`
              : `Waiting is ₹${s.waitingPerHour}/hour. On a Round Trip over 50 km the first waiting hour is free.`;
  if (has('fare', 'price', 'charge', 'cost', 'கட்டண', 'விலை', 'எவ்வளவு')) {
    const o = todaysOffer();
    return ta ? `நகர எல்லைக்குள் முதல் 5 km ₹${s.first5Fare} மட்டும். 5 km-க்கு மேல் இன்று ${o.pct}% தள்ளுபடி தானாகக் கிடைக்கும். ஏறும் இடம், இறங்கும் இடம் போட்டால் தள்ளுபடியுடன் தோராயக் கட்டணம் முன்பதிவுப் பக்கத்தில் தெரியும். சுங்கம்/வாகன நிறுத்தக் கட்டணம் கூடுதல்.`
              : `Within city limits the first 5 km is ₹${s.first5Fare} only. Above 5 km, today's ${o.pct}% discount applies automatically. Enter pickup and drop to see the approx fare after discount. Toll/parking extra.`;
  }
  if (has('code', 'pin', 'குறியீடு'))
    return ta ? 'ஓட்டுநர் ஏற்றதும் உங்கள் முன்பதிவில் 4 இலக்கத் தொடக்கக் குறியீடு தெரியும். ஓட்டுநர் வந்து தூரமானி பதிந்த பிறகு அந்தக் குறியீட்டைச் சொல்லுங்கள்; அப்போதுதான் பயணம் தொடங்கும்.'
              : 'After a driver accepts, a 4-digit start code shows on your booking. Tell it to the driver after he arrives and saves the odometer; only then the trip starts.';
  if (has('book', 'login', 'register', 'முன்பதிவு', 'உள்நுழை', 'பதிவு'))
    return ta ? 'முதலில் பெயர், கைபேசி எண், கடவுச்சொல் கொடுத்து உள்நுழையுங்கள் அல்லது பதிவு செய்யுங்கள். பிறகு ஏறும் இடம், இறங்கும் இடம் போட்டு முன்பதிவு செய்யுங்கள். அருகில் உள்ள வாகனத்திற்கு முன்பதிவு தானாகச் செல்லும்.'
              : 'First login or register with name, mobile number and password. Then enter pickup and drop and book — the booking goes automatically to a nearby cab.';
  if (has('wallet', 'recharge', 'பணப்பை'))
    return ta ? 'ஓட்டுநர் பகுதியில் பணப்பையில் எந்தத் தொகையும் நிரப்பலாம்; கட்டணப் படத்தையும் பரிவர்த்தனை எண்ணையும் போடுங்கள். சரிபார்ப்பு முடிந்ததும் இருப்பு ஏறும். இருப்பு பூஜ்ஜியம் என்றால் நிரப்பும் வரை புதிய பயணம் வராது.'
              : 'Drivers can recharge the wallet by any amount in the Driver section with the payment screenshot and transaction ID; balance is credited after verification. At zero balance no new orders come until recharge.';
  if (has('bill', 'receipt', 'ரசீது', 'my trips', 'old trip', 'பழைய பயண'))
    return ta ? 'பயணம் முடிந்ததும் ரசீதைப் பதிவிறக்கலாம். பழைய பயணங்களும் ரசீதுகளும் மெனுவில் "என் பயணங்கள் / பழைய ரசீதுகள்" பகுதியில் உள்ளன.'
              : 'After the trip you can download the bill. Past trips and old bills are under "My trips / old bills" in the menu.';
  if (has('rating', 'star', 'மதிப்பீடு', 'நட்சத்திர'))
    return ta ? 'பயணம் முடிந்ததும் 1 முதல் 5 நட்சத்திரம் வரை ஓட்டுநருக்கு மதிப்பீடு கொடுக்கலாம்.'
              : 'After the trip ends you can rate the driver from 1 to 5 stars.';
  if (has('track', 'live location', 'where is', 'எங்கே', 'நேரடி இருப்பிட'))
    return ta ? 'ஓட்டுநர் ஏற்றதும் வாகனத்தின் நேரடி இருப்பிடம் வரைபடத்தில் தெரியும்; ஓட்டுநர் பெயர், வாகன எண், மதிப்பீடும் தெரியும்.'
              : 'Once a driver accepts, the cab live location shows on the map, with driver name, vehicle number and rating.';
  if (has('reached', 'odometer', 'start trip', 'end trip', 'தூரமானி', 'வந்துவிட்ட'))
    return ta ? 'ஓட்டுநர் வந்ததும் "வந்துவிட்டேன்" அழுத்தி, தொடக்கத் தூரமானி எண்ணையும் அதன் படத்தையும் போடுவார்; AI படத்தில் உள்ள எண்ணைச் சரிபார்க்கும். பிறகு உங்கள் 4 இலக்கக் குறியீட்டைப் போட்டால்தான் பயணம் தொடங்கும். முடிவிலும் இறுதித் தூரமானி படத்துடன் சரிபார்க்கப்பட்டு ரசீது வரும்.'
              : 'The driver taps Reached, enters the start odometer with its photo (AI verifies the number in the photo), then enters your 4-digit code to start. At the end the final odometer photo is verified too and the bill is generated.';
  if (has('mini', 'sedan', 'suv', 'car type', 'வாகன வகை'))
    return ta ? 'மினி, செடான், எஸ்யூவி வகை வாகனங்கள் உள்ளன. அருகில் உள்ள வாகனமே முன்பதிவுக்கு வரும்.'
              : 'Mini, Sedan and SUV cars are on YT Cabs. The nearby available cab gets your booking.';
  if (has('language', 'english', 'tamil', 'hindi', 'telugu', 'malayalam', 'kannada', 'மொழி', 'ஆங்கிலம்'))
    return ta ? 'இந்த chat-லயே “English la pesu”, “Hindi bolo”, “Telugu matladu”னு சொல்லுங்க — இந்த chat மட்டும் மாறும், website அப்படியே இருக்கும். Website மொழிக்கு மேலே உள்ள பொத்தான்.'
              : 'Just say “Tamil pesu”, “Hindi bolo” or “Speak in Telugu” here — only this chat changes, the website stays as it is. For the website language, use the button at the top.';
  if (has('contact', 'phone number', 'email', 'address', 'office', 'தொடர்பு', 'முகவரி', 'மின்னஞ்சல்'))
    return ta ? 'YT Cabs, 54, Velliyampalayam, Vettamangalam West, Noyyal Post, Karur, Tamil Nadu 639117. கைபேசி: 7904802980. மின்னஞ்சல்: Yathvika.toursandtravels@gmail.com.'
              : 'YT Cabs, 54, Velliyampalayam, Vettamangalam West, Noyyal Post, Karur, Tamil Nadu 639117. Phone: 7904802980. Email: Yathvika.toursandtravels@gmail.com.';
  if (has('privacy', 'personal data', 'data leak', 'leak', 'தனிப்பட்ட தகவல', 'தகவல் பாதுகாப்ப'))
    return ta ? 'உங்கள் தனிப்பட்ட தகவல் வெளியே யாருக்கும் கொடுக்கப்படாதுங்க. பயணத்திற்குத் தேவையான அளவு மட்டுமே ஓட்டுநர்/வாடிக்கையாளருக்குத் தெரியும்.'
              : 'Your personal data is never shared outside. Only what is needed for the trip is visible to the driver/customer.';
  if (has('mic', 'microphone', 'voice', 'speak', 'குரல்', 'பேசி', 'மைக்'))
    return ta ? 'உதவி பகுதியில் 🎤 அழுத்திப் பேசியே கேட்கலாம்ங்க; நான் குரலிலேயே பதில் சொல்வேன். 🔊 பொத்தானில் குரல் பதிலை நிறுத்தலாம்/இயக்கலாம். குரல் வசதி இல்லாத கைபேசியில் எழுதிக் கேளுங்கள்.'
              : 'Tap 🎤 in this Help chat and speak your question; I will reply by voice. Use the 🔊 button to turn voice reply on/off. If voice is unavailable on your phone, type instead.';
  if (has('app download', 'download app', 'install', 'iphone', 'ios', 'android app', 'செயலி பதிவிறக்க'))
    return ta ? 'Android-ல் YT Cabs செயலி உள்ளதுங்க; புதிய பதிப்பு வந்தால் செயலியிலேயே update கேட்கும். iPhone-ல் இந்த website-ஐயே பயன்படுத்துங்கள் — எல்லா வசதியும் இங்கேயே உள்ளது.'
              : 'On Android there is a YT Cabs app and updates are offered inside the app. On iPhone, use this website — all features work here.';
  if (has('joining', 'join fee', 'attach', 'cab attachment', 'சேர கட்டண', 'இணைக்க'))
    return ta ? 'ஓட்டுநராகச் சேர joining fees கிடையாதுங்க. ஓட்டுநர் பகுதியில் பதிவு செய்து ஆவணங்களைப் போடுங்கள்; சரிபார்ப்பு மற்றும் நிர்வாகி ஒப்புதலுக்குப் பிறகு பயணங்கள் வரும்.'
              : 'There is no joining fee to join as a driver. Register in the Driver section and upload your documents; trips come after verification and Admin approval.';
  if (has('dark', 'theme', 'இருள்'))
    return ta ? 'கைபேசியின் dark/light mode-க்கு ஏற்ப website தானாக மாறும்ங்க.'
              : 'The website follows your phone dark/light mode automatically.';
  if (has('history', 'date search', 'வரலாறு', 'தேதி தேட'))
    return ta ? 'பயண வரலாறு/பணப்பை வரலாற்றில் தேதி போட்டுத் தேடலாம்ங்க; இன்று/நேற்று/எல்லாம் என்றும் பார்க்கலாம். ஒவ்வொன்றிலும் தேதி, நேரம் தெரியும்.'
              : 'In trip/wallet history you can search by date, or view Today/Yesterday/All. Each entry shows date and time.';
  if (has('bubble', 'floating', 'மிதக்கும்'))
    return ta ? 'ஓட்டுநர் online-ல் இருக்கும்போது மட்டும் பக்கவாட்டில் YT CABS bubble தெரியும்ங்க; அதை அழுத்தினால் செயலி திறக்கும். Offline என்றால் bubble வராது.'
              : 'The side YT CABS bubble shows only while the driver is online; tap it to reopen the app. It does not show when offline.';
  if (has('profile edit', 'change photo', 'document', 'ஆவண', 'சுயவிவர'))
    return ta ? 'ஓட்டுநர் மெனுவில் Profile-ல் படம், பெயர், வாகன விவரம், ஆவணங்களை மாற்றலாம்ங்க. மாற்றிய ஆவணம் மீண்டும் AI சரிபார்ப்புக்குப் போகும்.'
              : 'Drivers can edit photo, name, vehicle details and documents under Profile in the driver menu. Changed documents are AI-verified again.';
  if (has('driver', 'ஓட்டுநர்'))
    return ta ? 'ஓட்டுநராகச் சேர, மேலே உள்ள ஓட்டுநர் பகுதியில் பதிவு செய்து உரிமம், RC, அனுமதி, காப்பீடு, மாசுக் கட்டுப்பாடு படங்களைப் போடுங்கள். நிர்வாகி ஒப்புதலுக்குப் பிறகு பயணங்கள் வரும்.'
              : 'To join as a driver, register in the Driver section with licence, RC, permit, insurance and pollution photos. Trips come after Admin approval.';
  return ta ? `வணக்கம்! YT Cabs உதவி. நகர எல்லைக்குள் முதல் 5 km ₹${s.first5Fare} மட்டும். கட்டணம், முன்பதிவு, ரத்து, காத்திருப்பு பற்றிக் கேளுங்கள்.`
            : `Hello! YT Cabs support. First 5 km within city limits is ₹${s.first5Fare} only. Ask me about fare, booking, cancellation or waiting.`;
}
async function supportReply(msg, history, lang) {
  const switchTo = detectSupportLangSwitch(msg);
  if (switchTo) lang = switchTo; // chat-only switch; website interface untouched
  if (!SUPPORT_LANGS[lang]) lang = 'ta';
  const words = String(msg || '').trim().split(/\s+/).filter(Boolean);
  if (switchTo && words.length <= 5 && !/[?？]/.test(msg) && !/(fare|offer|book|price|cab|கட்டண|சலுகை|முன்பதிவு)/i.test(msg))
    return { reply: supportConfirm(lang), ai: false, lang };
  const fareReply = await supportFareReply(msg, history, lang);
  if (fareReply) return { reply: fareReply, ai: false, lang };
  const s = db.settings;
  const avail = liveAvailability();
  const offer = todaysOffer();
  const hist = (Array.isArray(history) ? history : []).slice(-6)
    .map(h => `${h.role === 'user' ? 'Customer' : 'Support'}: ${String(h.text || '').slice(0, 300)}`).join('\n');
  const prompt = `You are the smart customer-support assistant for "YT Cabs" (helping both customers and drivers), a cab booking service in Karur, Tamil Nadu, India. Reply in ${lang === 'en' ? 'simple English only' : 'simple ' + SUPPORT_LANGS[lang].name + ' only (native script)'}${switchTo ? '; first briefly confirm in that language that you will now speak ' + SUPPORT_LANGS[lang].name + ' in this chat only, then answer' : ''}, short (max 4 sentences), warm, enthusiastic and persuasive like an excellent salesperson who genuinely wants to help the customer book; use at most one fitting emoji, highlight the best true benefit for their question (today's ${offer.pct}% offer, first 5 km fare, live tracking, nearby cab, safety), answer the question clearly first, then end with one inviting call to action or question such as asking their pickup and drop place. Never pressure, exaggerate or promise a cab/time you cannot guarantee.
THINK SMART: understand the real intent even from Tanglish/transliterated Tamil/short or misspelled messages; use the conversation context and do not repeat what was already said; for how-to questions give clear step-by-step; if truly ambiguous ask ONE short clarifying question; if you do not know, say so honestly and suggest the nearest helpful action; never invent features, prices or policies.
PRIVACY (strict): never reveal or repeat any person's personal data — no personal names of owner/admin/other customers or drivers, no personal phone numbers, UPI IDs or personal addresses. The only public business contact you may share is YT Cabs, 54, Velliyampalayam, Vettamangalam West, Noyyal Post, Karur, Tamil Nadu 639117, phone 7904802980, email Yathvika.toursandtravels@gmail.com. Never share vehicle-owner details, another person's trip/location/wallet, commission or internal rates per km. If asked for someone else's data, politely refuse and say personal data is never shared. Do not ask users to share OTP, password, card or bank details in chat; warn them never to share those. Do not invent discounts, offers, timings or services — the ONLY discount is today's offer below, quote its exact percentage only.
LIVE AVAILABILITY (checked just now, use exactly this): ${avail.count > 0
    ? `${avail.count} cab(s) available now (${Object.entries(avail.byType).filter(([, n]) => n > 0).map(([t, n]) => `${t}: ${n}`).join(', ')}). If asked about availability, happily say a cab is available now with this count/types and ask their pickup and drop place. Never guarantee a specific cab, arrival time or that it will still be free when they book.`
    : '0 cabs online right now. If asked about availability, honestly say only: cab not available at this location, and ask them to try again in a little while. Never mention any distance/radius limit. Never claim a cab is available.'}
Complete YT Cabs knowledge (answer any of these):
- Website: YT Cabs Karur cab booking, works across Tamil Nadu (any pincode). Tamil/English website toggle button at top; this Help chat language is separate — user can say Tamil pesu / Hindi bolo / Speak in Telugu etc. (any Indian language) and only the chat switches. A daily advertisement card shows on the home page; this support chat is the floating Help button.
- Account: customers must register/login first (name, mobile number, password) before booking; login is remembered on the phone. Menu has profile, My trips/old bills, logout.
- Booking: enter pickup and drop (place suggestions appear; pickup can use phone GPS location), choose date/time if shown, tap Book. Approx fare estimate appears from pickup/drop distance; the ⓘ info symbol beside fare shows distance, fare, waiting charge and toll/parking extra. Final fare follows the odometer.
- Trip types: Round Trip (go and return) and Drop Taxi (one way, only for trips over 50 km, no free waiting on Drop Taxi).
- TODAY'S OFFER (real, checked just now): ${offer.pct}% discount applied automatically to every booking made today (${offer.date}) for trips above 5 km, for all customers; discount is on distance fare + waiting charge, shown in estimate and bill; first 5 km fixed fare unchanged; toll/parking/empty charge not discounted. Mention it when relevant (fare/offer/booking questions) with the exact ${offer.pct}% and invite them to book today. Never quote any other percentage or discount.
- Fare for a named route (e.g. Karur to Erode): the system calculates road distance from the map and the exact fare estimate with today's offer before you reply, so never guess a route distance or fare yourself; if no calculated fare is given, ask pickup and drop place.
- Fare: city limits first 5 km Rs ${s.first5Fare} fixed. Above that the estimate on the booking page shows the fare for that trip (do not quote per-km rates). Empty/pickup distance: cab coming to pickup first ${s.emptyFreeKm} km free, beyond that Rs ${s.emptyRate}/km extra added to bill. Waiting Rs ${s.waitingPerHour}/hour; Round Trip over 50 km first waiting hour free, at/under 50 km and on Drop Taxi waiting is charged from the first hour. Toll and parking extra, paid by customer.
- Dispatch: if no cab is available for the pickup place, the customer sees only 'Cab not available at this location' and no booking is created — NEVER mention any distance/radius limit to the customer. Booking goes automatically to a nearby online cab. Drivers must keep live GPS on to be online/receive orders.
- Trip flow: driver accepts -> customer sees driver name/photo, car model, vehicle number, rating and live cab location on map, and a random 4-digit start code (new every booking). Driver taps Reached at pickup, saves start odometer number WITH photo (photo is mandatory; AI reads the photo and verifies it matches the typed number — mismatch/blur blocks until corrected/retaken), enters customer's 4-digit code, only then Start Trip. End Trip after final odometer number + photo (AI-verified the same way); bill breakup shows distance fare, waiting, empty charge, toll, parking, total. Bill downloadable; old bills in My trips.
- Cancel: customer can cancel free before trip start from My trips; after trip starts cannot cancel.
- Rating: after trip, customer rates driver 1-5 stars.
- Safety/SOS: SOS button for customer and driver during trip alerts Admin with location; emergency call 112.
- Cars: Mini, Sedan and SUV types.
- Drivers: register in Driver section with name, mobile login, password, profile photo, licence, RC, vehicle number, car model/type, permit, insurance, pollution documents; documents are AI-checked and Admin approves before trips. Driver goes online only with live GPS. Driver wallet: recharge any amount with payment screenshot + transaction ID, verified (AI/Admin) then credited; trip charges are deducted from wallet at trip end (never state any percentage); zero balance means no new orders until recharge. Driver sees earnings, trip history, wallet history and bills in the menu.
- Payments: customer pays the bill amount to the driver as shown; toll/parking extra.
- Thank-you popup: when a trip ends, the customer sees a thank-you popup with fare breakup, bill download and 5-star rating; it auto-closes in a few seconds unless tapped.
- Voice help: this support chat has a mic button — tap once and keep talking in any Indian language (Tamil, Telugu, Malayalam, Kannada, Hindi, Bengali, Marathi, Gujarati, Punjabi, Odia, Assamese, Urdu and more), the assistant replies in text and voice in the chat language; saying e.g. Hindi bolo switches only this chat, not the website; speaker toggle turns voice reply on/off. If voice is unavailable on the phone, type instead.
- App: Android customer/driver apps exist; new versions are offered as an in-app update (install over the old app, do not delete — login/data stays). iPhone users use this website with all features. Website follows phone dark/light mode automatically.
- Driver extras: side menu has Profile / Wallet / Trip History / Settings, each opening separately with Back. Profile can edit photo/name/vehicle/documents (changed documents re-verified by AI). Trip and wallet history can be searched by date (Today/Yesterday/All) with IST date+time and balance after each entry. Online timer shows current session and today total. Floating side bubble appears only while online (needs display-over-apps permission). NO joining fee to attach a cab as driver. Duplicate/reused payment screenshots or transaction IDs are rejected.
- Public business contact: YT Cabs, 54, Velliyampalayam, Vettamangalam West, Noyyal Post, Karur, Tamil Nadu 639117; phone 7904802980; email Yathvika.toursandtravels@gmail.com; Contact/Privacy/Terms/Refund pages are linked in the website footer.
- Privacy promise: customer/driver personal data is never shared or leaked outside; only trip-necessary details (driver name/photo/vehicle/rating to the booked customer) are shown.
If the question is outside YT Cabs, politely say you can help only with YT Cabs booking/fare/trip questions.
${hist ? 'Conversation so far:\n' + hist + '\n' : ''}Customer: ${msg}
Support reply:`;
  const out = await aiText(prompt);
  const clean = out && out.replace(/\s+/g, ' ').trim().slice(0, 900);
  // Safety: never leak a phone-like number or UPI id from the model.
  if (!clean || /\b(?!7904802980\b)\d{10}\b/.test(clean) || /\+?91[\s-]?\d{5}[\s-]?\d{5}\b/.test(clean) || /[\w.-]+@(?:oksbi|okhdfcbank|okicici|okaxis|paytm|ybl|upi)\b/i.test(clean)) return { reply: supportFallback(msg, lang), ai: false, lang };
  return { reply: clean, ai: true, lang };
}

// ---- daily rotating advertisement (AI text, safe built-in fallback) ----
const DAILY_ADS = [
  { emoji: '🚕', ta: ['இன்றைய சிறப்பு!', 'நகர எல்லைக்குள் முதல் 5 km வெறும் ₹{f} மட்டும். இப்போதே முன்பதிவு செய்யுங்கள்!'],
    en: ['Today\u2019s special!', 'First 5 km within city limits for just ₹{f}. Book your cab now!'] },
  { emoji: '✈️', ta: ['விமான நிலையப் பயணமா?', 'YT Cabs-இல் நம்பகமான வாகனம், நேரடி இருப்பிடம் பார்த்து நிம்மதியாகப் பயணம் செய்யுங்கள்.'],
    en: ['Airport trip?', 'Ride with YT Cabs and watch your cab live on the map.'] },
  { emoji: '🛣️', ta: ['வெளியூர்ப் பயணமா?', '50 km-க்கு மேல் ஒரு வழிப் பயணம் உண்டு. ஏறும்/இறங்கும் இடம் போட்டுக் கட்டணம் பாருங்கள்!'],
    en: ['Outstation trip?', 'Drop Taxi available for trips over 50 km. Enter pickup & drop to see your fare!'] },
  { emoji: '📍', ta: ['உங்கள் வாகனம் எங்கே?', 'முன்பதிவு செய்ததும் வாகனத்தின் நேரடி இருப்பிடம் வரைபடத்தில் தெரியும்.'],
    en: ['Where is my cab?', 'After booking, watch your cab live on the map.'] },
  { emoji: '🌙', ta: ['இரவுப் பயணமா?', 'YT Cabs உடன் பாதுகாப்பாக வீடு சேருங்கள். முதல் 5 km ₹{f} மட்டும்!'],
    en: ['Night ride?', 'Reach home safe with YT Cabs. First 5 km just ₹{f}!'] },
  { emoji: '👨‍👩‍👧', ta: ['குடும்பப் பயணத்திற்கு', 'கரூரில் நம்பகமான வாகனம் — YT Cabs. இப்போதே முன்பதிவு செய்யுங்கள்!'],
    en: ['For family trips', 'Reliable cabs in Karur — YT Cabs. Book now!'] },
  { emoji: '⚡', ta: ['உடனே வாகனம் வேண்டுமா?', 'அருகில் உள்ள வாகனத்திற்கு முன்பதிவு தானாகச் செல்லும். முதல் 5 km ₹{f}!'],
    en: ['Need a cab fast?', 'Your booking goes automatically to a nearby cab. First 5 km ₹{f}!'] },
];
function dailyAdFallback(lang, dateKey = istDateKey()) {
  const dayNum = Math.floor(Date.parse(dateKey + 'T00:00:00Z') / 864e5);
  const ad = DAILY_ADS[((dayNum % DAILY_ADS.length) + DAILY_ADS.length) % DAILY_ADS.length];
  const offer = dateKey === istDateKey() ? todaysOffer() : dailyOffer(dateKey);
  const [title, baseText] = (lang === 'en' ? ad.en : ad.ta).map(x => x.replace('{f}', db.settings.first5Fare));
  const text = baseText + (lang === 'en'
    ? ` 🎉 Today ${offer.pct}% OFF automatically on trips above 5 km!`
    : ` 🎉 இன்று 5 km-க்கு மேல் பயணங்களுக்கு ${offer.pct}% தள்ளுபடி தானாகக் கிடைக்கும்!`);
  return { emoji: ad.emoji, title, text, date: dateKey, offerPct: offer.pct, ai: false };
}
const adCache = new Map(); // date|lang -> {ad, until}
async function dailyAd(lang) {
  const dateKey = istDateKey(), key = dateKey + '|' + lang;
  const hit = adCache.get(key);
  if (hit && hit.until > Date.now()) return hit.ad;
  const fb = dailyAdFallback(lang, dateKey);
  let ad = fb;
  const offer = todaysOffer();
  if (GEMINI_API_KEY || GROQ_API_KEY) {
    const out = await aiText(`Write ONE short advertisement for "YT Cabs", a cab service in Karur, Tamil Nadu, for ${dateKey}. Language: ${lang === 'en' ? 'simple English only' : 'Tamil only (Tamil script)'}. TODAY'S OFFER: ${offer.pct}% discount applied automatically to every trip above 5 km booked today, for all customers. Theme/angle for today: ${offer.theme}. The advertisement MUST mention exactly "${offer.pct}%" and that it applies automatically to trips above 5 km. Use ONLY these true facts: today's ${offer.pct}% offer above 5 km; first 5 km within city limits Rs ${db.settings.first5Fare} (no discount on that); live cab tracking on map; Drop Taxi for trips over 50 km; booking across Tamil Nadu; toll/parking extra. Do NOT invent any other discount, percentage, free ride, coupon, phone number, or person's name. Reply ONLY JSON: {"emoji":"one emoji","title":"max 6 words","text":"max 30 words, includes ${offer.pct}% and above 5 km, ends with a call to book"}`, true);
    const title = String(out?.title || '').trim().slice(0, 80), text = String(out?.text || '').trim().slice(0, 260);
    const all = title + ' ' + text;
    // Reject any percentage other than today's exact offer, and other invented claims.
    const pcts = [...all.matchAll(/(\d+(?:\.\d+)?)\s*(?:%|percent|சதவீதம்)/gi)].map(m => Number(m[1]));
    const bad = !all.includes(offer.pct + '%') || pcts.some(v => v !== offer.pct) ||
      /coupon|free ride|இலவசப் பயணம்|\b\d{10}\b|@|http/i.test(all) ||
      !/(5\s*km|5 கி)/i.test(all) ||
      // Language purity: Tamil ad must not contain other Indic scripts
      // (e.g. Hindi Devanagari word slipped in on 2026-12-25), English ad
      // must not contain Tamil/Indic script. Fall back to built-in ad.
      (lang === 'en'
        ? /[\u0900-\u097F\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F]/.test(all)
        : /[\u0900-\u097F\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F]/.test(all) || !/[\u0B80-\u0BFF]/.test(all));
    if (title && text && !bad) ad = { emoji: String(out.emoji || '🚕').slice(0, 4), title, text, date: dateKey, offerPct: offer.pct, ai: true };
  }
  // AI ad: cache all day. Fallback: retry AI in an hour.
  adCache.set(key, { ad, until: Date.now() + (ad.ai ? 12 * 3600e3 : 3600e3) });
  return ad;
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

// ---- AI odometer verification ----
// Driver must upload the odometer photo with the typed reading. Gemini reads
// the digits itself (typed value is NOT sent, so it cannot just echo it).
// match -> proceed. mismatch/unclear -> blocked, retake/correct.
// AI down / no key -> allowed (trip must not strand) but logged + Admin sees
// verdict 'unavailable'. Every attempt (incl. blocked) is stored on booking.
async function verifyOdometer(photo, typed) {
  const base = { typed, aiReading: null, checkedAt: Date.now() };
  const img = parseDataUrl(photo);
  if (!img) return { ...base, verdict: 'no_photo', reason: 'odometer photo missing/unreadable' };
  if (!GEMINI_API_KEY) return { ...base, verdict: 'unavailable', reason: 'AI not configured (GEMINI_API_KEY)' };
  const prompt = `This photo should show a car dashboard odometer (total distance travelled, in km). Read ONLY the main total odometer reading — NOT the trip meter (TRIP A/B), NOT the clock, fuel, speed or temperature. The last digit may be a decimal tenth (often smaller or a different colour); include it as a decimal if clearly shown.
Reply ONLY JSON: {"isOdometer":true/false,"clear":true/false,"reading":12345.6,"digits":"123456","reason":"short reason"}
"clear" is true only if every digit of the total odometer can be read with confidence. If it is not an odometer, or digits are blurry/cut off/glare, set clear=false and reading=null. Never guess a digit.`;
  const out = await geminiVision(prompt, [img]);
  if (!out) return { ...base, verdict: 'unavailable', reason: 'AI check unavailable (Gemini error/timeout)' };
  const reading = Number(out.reading);
  if (!out.isOdometer || !out.clear || !(reading > 0))
    return { ...base, verdict: 'unclear', reason: String(out.reason || 'digits not clear').slice(0, 300) };
  // Typed integer matches photo with a decimal tenth (45230 vs 45230.6).
  const match = Number.isInteger(typed)
    ? Math.floor(reading) === typed
    : Math.abs(reading - typed) <= 0.2;
  return { ...base, verdict: match ? 'match' : 'mismatch', aiReading: reading,
    reason: String(out.reason || '').slice(0, 300) };
}
// kind: 'start' | 'end'. Returns {ai} to proceed, or {status,error,ai} blocked.
async function odoGate(bk, kind, typed, photo, E) {
  const ai = await verifyOdometer(photo, typed);
  bk[kind + 'OdoAi'] = ai;
  bk[kind + 'OdoAiAttempts'] = (bk[kind + 'OdoAiAttempts'] || 0) + 1;
  if (photo) bk[kind + 'Photo'] = photo; // Admin sees even a blocked attempt
  save();
  if (ai.verdict === 'no_photo')
    return { status: 400, ai, error: E('தூரமானிப் படம் கட்டாயம் — படம் எடுத்துப் போடுங்கள், AI சரிபார்க்கும்', 'Odometer photo is required — take a photo, AI will verify it') };
  if (ai.verdict === 'mismatch')
    return { status: 400, ai, error: E(`❌ படத்தில் ${ai.aiReading} km தெரிகிறது, நீங்கள் ${typed} km போட்டீர்கள் — சரியான எண்ணைப் போடுங்கள் அல்லது தெளிவாக மீண்டும் படம் எடுங்கள்`, `❌ Photo shows ${ai.aiReading} km but you entered ${typed} km — correct the number or retake a clear photo`) };
  if (ai.verdict === 'unclear')
    return { status: 400, ai, error: E('❌ படத்தில் தூரமானி எண் தெளிவாகத் தெரியவில்லை — அருகில், வெளிச்சத்தில், எண் முழுவதும் தெரியும்படி மீண்டும் படம் எடுங்கள்', '❌ Odometer digits are not clear in the photo — retake close-up in good light with all digits visible') };
  if (ai.verdict === 'unavailable')
    console.error('odometer AI unavailable, allowing trip:', bk.id, kind, ai.reason);
  return { ai };
}

// Shared driver profile edit (driver re-edits own, Admin edits any driver):
// all fields/docs/expiry/password; doc-relevant change -> AI re-verify.
// Returns {status,error} on validation failure, else {reverified}.
async function applyDriverProfileUpdate(d, b, E) {
  const name = String(b.name ?? d.name).trim(), phone = String(b.phone ?? d.phone).trim(), vehicleNo = String(b.vehicleNo ?? d.vehicleNo).trim();
  if (!name || !vehicleNo) return { status: 400, error: E('பெயர், வாகன எண் வேண்டும்', 'Name and vehicle number required') };
  if (phone.replace(/\D/g, '').length < 10) return { status: 400, error: E('சரியான கைபேசி எண்ணைக் கொடுங்கள் (10 இலக்கம்)', 'Enter a valid mobile number (10 digits)') };
  if (db.drivers.some(x => x.id !== d.id && String(x.phone || '').replace(/\D/g, '').slice(-10) === phone.replace(/\D/g, '').slice(-10)))
    return { status: 409, error: E('இந்தக் கைபேசி எண் ஏற்கனவே பதிவு செய்யப்பட்டுள்ளது', 'Phone already registered') };
  if (b.password && String(b.password).length < 4) return { status: 400, error: E('கடவுச்சொல் குறைந்தது 4 எழுத்துகள் கொடுங்கள்', 'Password must be at least 4 characters') };
  let docsChanged = name !== d.name || vehicleNo !== d.vehicleNo || !!(b.photo && b.photo !== d.photo);
  d.docs = d.docs || {};
  for (const k of ['licence', 'rc', 'permit', 'insurance', 'pollution']) {
    const nd = b.docs?.[k]; if (!nd) continue;
    const cur = d.docs[k] || {};
    if (nd.img && nd.img !== cur.img) docsChanged = true;
    if (nd.expiry != null && String(nd.expiry) !== String(cur.expiry || '')) docsChanged = true;
    d.docs[k] = { img: nd.img || cur.img || '', expiry: nd.expiry != null ? String(nd.expiry) : (cur.expiry || '') };
  }
  d.name = name; d.phone = phone; d.vehicleNo = vehicleNo;
  if (b.carModel != null) d.carModel = String(b.carModel).trim();
  if (['Mini', 'Sedan', 'SUV'].includes(b.carType)) d.carType = b.carType;
  if (b.photo) d.photo = b.photo; // profile picture add/change (blank keeps old)
  if (b.password) d.passHash = hashPass(String(b.password));
  d.profileUpdatedAt = Date.now();
  if (docsChanged) d.aiDocs = await verifyDriverDocs(d); // re-verify only when doc-relevant fields changed
  return { reverified: docsChanged };
}

// ---- views (never leak passwords / rate card to customers) ----
const pubDriver = d => d && ({ id: d.id, name: d.name, phone: d.phone, photo: d.photo, vehicleNo: d.vehicleNo, carModel: d.carModel, carType: d.carType, status: d.status, online: !!d.online, lat: d.lat, lng: d.lng, locAt: d.locAt, rating: d.ratingCount ? +(d.ratingSum / d.ratingCount).toFixed(1) : null, ratingCount: d.ratingCount || 0, blocked: driverBlocked(d) });
const adminDriver = d => ({ ...pubDriver(d), ...onlineStats(d), docs: d.docs, aiDocs: d.aiDocs || null, profileUpdatedAt: d.profileUpdatedAt || null, walletBalance: walletBalance(d), walletHistory: walletHistoryView(d, 200), payout: payoutView(d) }); // online duration: Admin + own driver state, not pubDriver
const rechargeView = r => ({ ...r, driverName: db.drivers.find(d => d.id === r.driverId)?.name || '', driverPhone: db.drivers.find(d => d.id === r.driverId)?.phone || '' });
function bookingView(b, role) {
  // Trip-start PIN: generated per booking, shown ONLY to customer after accept/reached (until started).
  if (!b.startPin && ['accepted', 'reached', 'odo_saved'].includes(b.status)) { b.startPin = String(crypto.randomInt(1000, 10000)); save(); }
  const v = { ...b }; v.tripType = normTripType(b.tripType);
  if (!(role === 'customer' && ['accepted', 'reached', 'odo_saved'].includes(b.status))) delete v.startPin;
  const drv = db.drivers.find(d => d.id === (b.driverId || b.offerDriverId));
  v.driver = drv ? pubDriver(drv) : null;
  if (role === 'customer') { delete v.offeredTo; if (v.bill) { v.bill = { ...v.bill }; delete v.bill.commission; delete v.bill.commissionPct; delete v.bill.commissionBase; } delete v.commissionPaid; delete v.startOdoAi; delete v.endOdoAi; delete v.startOdoAiAttempts; delete v.endOdoAiAttempts; delete v.proofImg; delete v.txnId; delete v.proofAi; delete v.commissionVia; delete v.walletBalanceAfter;
    // Customer sees only paid/unpaid + whether online pay is available; never split/commission.
    v.onlinePayment = { status: b.onlinePayment?.status || (b.status === 'completed' ? 'unpaid' : 'pending'), method: b.onlinePayment?.method || 'cash', amount: b.bill?.total ?? null, paidAt: b.onlinePayment?.paidAt || null,
      onlinePayAvailable: !!(customerPayEnabled() && b.status === 'completed' && b.bill?.total > 0 && b.onlinePayment?.status !== 'paid' && driverCanReceiveOnline(drv)) }; }
  return v;
}

function send(req, res, status, obj) { // gzip JSON (driver/admin state can be
  // large with photos/history; uncompressed over slow mobile = long loading)
  if (obj === undefined) { obj = status; status = res; res = req; req = null; } // legacy send(res,status,obj)
  const s = JSON.stringify(obj);
  const accept = (req && req.headers && req.headers['accept-encoding']) || '';
  if (s.length > 1024 && /\bgzip\b/.test(accept)) {
    zlib.gzip(s, (e, buf) => {
      if (e) { res.writeHead(status, { 'Content-Type': 'application/json' }); return res.end(s); }
      res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip', 'Vary': 'Accept-Encoding' });
      res.end(buf);
    });
    return;
  }
  res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(s);
}
function body(req) {
  return new Promise((resolve, reject) => {
    let n = 0; const chunks = [];
    req.on('data', c => { n += c.length; if (n > 15e6) { reject(new Error('too large')); req.destroy(); } chunks.push(c); });
    req.on('end', () => { const raw = Buffer.concat(chunks); req.rawBody = raw; try { resolve(raw.length ? JSON.parse(raw) : {}); } catch { resolve({}); } });
    req.on('error', reject);
  });
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8' };

// In-app APK update: Android app checks /api/app-version on open; if its
// versionCode is lower, it shows an Update dialog and downloads the APK.
// New native release = bump versionCode/name here + upload the new APK file
// (yt-cabs-driver.apk / yt-cabs-customer.apk) to the GitHub repo root.
const APP_VERSION = {
  driverVersionCode: 8, driverVersionName: '1.7',
  driverApkUrl: 'https://github.com/YT-cabs/yt-cabs/raw/main/yt-cabs-driver.apk',
  customerVersionCode: 7, customerVersionName: '1.6',
  customerApkUrl: 'https://github.com/YT-cabs/yt-cabs/raw/main/yt-cabs-customer.apk',
};


// ---- Device usage chart (Admin -> Devices) ----
// APKs ping on open with an anonymous install id (no personal data). The
// website inside the APK (same install id via JS bridge) or in a browser
// links the device to the logged-in driver/customer name+phone when known,
// so Admin can see WHO installed/uses each device. Guests stay "unknown".
const deviceKey = (flavor, installId) => crypto.createHash('sha256').update(flavor + ':' + installId).digest('hex').slice(0, 24);
function recordDevicePing(b) {
  const flavor = ['driver', 'customer', 'web'].includes(b.flavor) ? b.flavor : null;
  const installId = String(b.installId || '').trim();
  if (!flavor || installId.length < 8 || installId.length > 128) return null;
  const clean = (v, n) => String(v || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
  const now = Date.now(), day = istDateKey(new Date(now));
  const key = deviceKey(flavor, installId);
  let d = db.devices.find(x => x.key === key);
  if (!d) {
    d = { key, flavor, firstSeen: now, lastSeen: now, opens: 0, activeDays: [],
      versionCode: 0, versionName: '', model: '', platform: '',
      userName: '', userPhone: '', userRole: '', linkedAt: null };
    db.devices.push(d);
  }
  d.lastSeen = now; d.opens = (d.opens || 0) + 1;
  if (!d.activeDays.includes(day)) { d.activeDays.push(day); d.activeDays = d.activeDays.slice(-90); }
  const vc = Math.round(Number(b.versionCode) || 0);
  if (vc > 0) d.versionCode = vc;
  if (clean(b.versionName, 20)) d.versionName = clean(b.versionName, 20);
  if (clean(b.model, 80)) d.model = clean(b.model, 80);
  if (clean(b.platform, 80)) d.platform = clean(b.platform, 80);
  // Identity link: only overwrite when a logged-in user is reported, so an
  // anonymous app-open ping never erases who the device belongs to.
  const userName = clean(b.userName, 80), userPhone = clean(b.userPhone, 20).replace(/[^\d+]/g, '');
  const userRole = ['driver', 'customer', 'admin'].includes(b.userRole) ? b.userRole : '';
  // AI Security Guard signals from the APK
  d.phonesSeen = d.phonesSeen || [];
  if (b.signatureOk === false) {
    secLog('tamper_signature', 'high', key, `Tampered APK signature (${flavor}, ${clean(b.model, 60) || 'unknown model'})`, { flavor });
    secBlock('device', key, 0, 'Tampered APK signature');
    d.securityBlocked = true;
  }
  if (b.rooted === true || b.debuggable === true) {
    d.rooted = true;
    secLog('rooted_debug', 'medium', key, `Rooted/debugged device (${flavor}, ${clean(b.model, 60) || 'unknown model'})`, { flavor });
  }
  if (userName || userPhone) {
    if (userPhone && !d.phonesSeen.includes(userPhone)) {
      d.phonesSeen.push(userPhone); d.phonesSeen = d.phonesSeen.slice(-10);
      if (d.phonesSeen.length > 2)
        secLog('duplicate_device', 'medium', key, `One device used by ${d.phonesSeen.length} different numbers`, { flavor });
      const samePhoneDevices = db.devices.filter(x => x.key !== key && (x.phonesSeen || []).includes(userPhone)
        && now - x.lastSeen < 24 * 3600e3).length + 1;
      if (samePhoneDevices > 4)
        secLog('duplicate_device', 'medium', userPhone, `Number active on ${samePhoneDevices} devices in 24h`, { flavor });
    }
    if (d.userName !== userName || d.userPhone !== userPhone || d.userRole !== userRole) d.linkedAt = now;
    if (userName) d.userName = userName;
    if (userPhone) d.userPhone = userPhone;
    if (userRole) d.userRole = userRole;
  }
  if (db.devices.length > 5000) db.devices = db.devices.sort((a, c) => c.lastSeen - a.lastSeen).slice(0, 5000);
  save();
  return d;
}
function deviceStats() {
  const all = db.devices || [], today = istDateKey();
  const by = f => all.filter(d => d.flavor === f);
  const activeOn = day => all.filter(d => (d.activeDays || []).includes(day)).length;
  const versions = {};
  for (const d of all) {
    const k = d.flavor + '|' + (d.versionName || '?') + '|' + (d.versionCode || 0);
    versions[k] = (versions[k] || 0) + 1;
  }
  const last7 = [];
  for (let i = 6; i >= 0; i--) {
    const day = istDateKey(new Date(Date.now() - i * 864e5));
    last7.push({ day, active: activeOn(day) });
  }
  return {
    total: all.length,
    driver: by('driver').length, customer: by('customer').length, web: by('web').length,
    known: all.filter(d => d.userName || d.userPhone).length,
    unknown: all.filter(d => !d.userName && !d.userPhone).length,
    todayActive: activeOn(today),
    todayDriver: by('driver').filter(d => (d.activeDays || []).includes(today)).length,
    todayCustomer: by('customer').filter(d => (d.activeDays || []).includes(today)).length,
    todayWeb: by('web').filter(d => (d.activeDays || []).includes(today)).length,
    totalOpens: all.reduce((s, d) => s + (d.opens || 0), 0),
    versions: Object.entries(versions).map(([k, count]) => { const [flavor, versionName, versionCode] = k.split('|'); return { flavor, versionName, versionCode: +versionCode, count }; })
      .sort((a, b) => b.count - a.count),
    last7,
    devices: [...all].sort((a, b) => b.lastSeen - a.lastSeen).slice(0, 200)
      .map(d => ({ flavor: d.flavor, model: d.model, platform: d.platform, versionName: d.versionName, versionCode: d.versionCode,
        firstSeen: d.firstSeen, lastSeen: d.lastSeen, opens: d.opens, userName: d.userName, userPhone: d.userPhone, userRole: d.userRole }))
  };
}

// ---- AI Security Guard (automated anomaly checks, Admin -> AI Security) ----
// Scores suspicious signals and auto-blocks severe/repeated abuse:
// tampered APK signature, rooted/debugged device, fake-GPS teleport,
// duplicate-device abuse, brute-force login. Every event is logged for
// Admin with date/time; Admin can unblock. Rule-based scoring (fast,
// no per-event AI call), thresholds tuned to avoid blocking real users.
function secState() { if (!db.security) db.security = { events: [], blocks: [], fails: {} }; return db.security; }
function secLog(type, severity, key, detail, meta = {}) {
  const st = secState(), now = Date.now();
  const recent = st.events.find(e => e.type === type && e.key === key && now - e.at < 10 * 60e3);
  if (recent) { recent.count = (recent.count || 1) + 1; recent.at = now; recent.detail = detail; }
  else st.events.push({ id: uid(), type, severity, key: String(key || '').slice(0, 80), detail: String(detail || '').slice(0, 300), at: now, count: 1, ...meta });
  st.events = st.events.slice(-500);
}
function secBlock(kind, key, minutes, reason) {
  const st = secState(), until = minutes ? Date.now() + minutes * 60e3 : 0; // 0 = until Admin unblocks
  const ex = st.blocks.find(x => x.kind === kind && x.key === key);
  if (ex) { ex.until = until; ex.reason = reason; ex.at = Date.now(); }
  else st.blocks.push({ id: uid(), kind, key: String(key).slice(0, 80), until, reason, at: Date.now() });
  secLog('auto_block', 'high', kind + ':' + key, reason + (minutes ? ` (${minutes} min)` : ' (Admin unblock வரை)'));
}
function secBlocked(kind, key) {
  const st = secState(), now = Date.now();
  st.blocks = st.blocks.filter(x => !x.until || x.until > now);
  return st.blocks.find(x => x.kind === kind && x.key === key) || null;
}
const clientIp = req => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'x').split(',')[0].trim();
// Brute-force login: 10 failures / 10 min for a phone (or Admin) + IP -> 30 min lock
function loginGuardCheck(req, who) {
  return secBlocked('login', who) || secBlocked('login', 'ip:' + clientIp(req));
}
function loginFailed(req, who, label) {
  const st = secState(), now = Date.now();
  for (const k of [who, 'ip:' + clientIp(req)]) {
    st.fails[k] = (st.fails[k] || []).filter(x => now - x < 10 * 60e3);
    st.fails[k].push(now);
    if (st.fails[k].length === 5) secLog('brute_login', 'medium', k, `${label}: 5 failed logins in 10 min`);
    if (st.fails[k].length >= 10) { secBlock('login', k, 30, `${label}: brute-force login (10+ failures)`); st.fails[k] = []; }
  }
  save();
}
function loginSucceeded(who) { const st = secState(); if (st.fails[who]) { delete st.fails[who]; save(); } }
function securityStats() {
  const st = secState(), now = Date.now(), today = istDateKey();
  const ev = [...st.events].reverse();
  return {
    todayEvents: st.events.filter(e => istDateKey(new Date(e.at)) === today).length,
    highToday: st.events.filter(e => e.severity === 'high' && istDateKey(new Date(e.at)) === today).length,
    activeBlocks: st.blocks.filter(x => !x.until || x.until > now).length,
    byType: Object.entries(st.events.reduce((m, e) => (m[e.type] = (m[e.type] || 0) + (e.count || 1), m), {}))
      .map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count),
    events: ev.slice(0, 100),
    blocks: st.blocks.filter(x => !x.until || x.until > now).slice().reverse(),
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  let lang = 'ta';
  const E = (ta, en) => lang === 'ta' ? ta : en; // strict UI language separation
  try {
    if (!p.startsWith('/api/')) { // static SPA: gzip + real caching.
      // Old: no-cache + uncompressed 168KB app.js re-downloaded on every app
      // open (APK also cache-busts HTML) — slow mobile sat on loading.
      const cleanPage = { '/contact': 'contact.html', '/privacy': 'privacy.html', '/terms': 'terms.html', '/refund': 'refund.html', '/contact/': 'contact.html', '/privacy/': 'privacy.html', '/terms/': 'terms.html', '/refund/': 'refund.html' }[p];
      const file = p === '/' ? 'index.html' : cleanPage || p.slice(1);
      const fp = path.join(__dirname, 'public', file);
      const isIndex = file === 'index.html' || !fp.startsWith(path.join(__dirname, 'public')) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory();
      const servePath = isIndex ? path.join(__dirname, 'public', 'index.html') : fp;
      const ext = path.extname(servePath);
      const versioned = /[?&]v=/.test(req.url); // app.js?v=instant1 etc: immutable
      const cache = isIndex ? 'no-cache' : versioned ? 'public, max-age=31536000, immutable' : 'public, max-age=3600';
      const st = fs.statSync(servePath);
      const etag = '"' + st.size + '-' + Math.round(st.mtimeMs) + '"';
      if (req.headers['if-none-match'] === etag && !isIndex) { res.writeHead(304, { ETag: etag, 'Cache-Control': cache }); return res.end(); }
      const raw = fs.readFileSync(servePath);
      const type = MIME[ext] || 'application/octet-stream';
      const compressible = /text|javascript|json|xml|svg/.test(type);
      if (compressible && raw.length > 1024 && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
        return zlib.gzip(raw, (e, buf) => {
          if (e) { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': cache, ETag: etag }); return res.end(raw); }
          res.writeHead(200, { 'Content-Type': type, 'Cache-Control': cache, ETag: etag, 'Content-Encoding': 'gzip', 'Vary': 'Accept-Encoding' });
          res.end(buf);
        });
      }
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': cache, ETag: etag });
      return res.end(raw);
    }
    lang = (req.headers['x-lang'] || url.searchParams.get('lang')) === 'en' ? 'en' : 'ta';
    const me = auth(req);
    const b = req.method === 'POST' ? await body(req) : {};
    const need = role => { if (!me || (role && me.role !== role)) { send(req, res, 401, { error: E('முதலில் உள்நுழையுங்கள்', 'Login required') }); return false; } return true; };
    tick();

    if (p === '/api/health') return send(req, res, 200, { ok: true, aiConfigured: !!(GEMINI_API_KEY || GROQ_API_KEY), groqConfigured: !!GROQ_API_KEY, razorpayEnabled: razorpayEnabled(), customerOnlinePayEnabled: customerPayEnabled(), persistentData: !!(process.env.DATA_FILE || process.env.RAILWAY_VOLUME_MOUNT_PATH) });
    if (p === '/api/app-version') return send(req, res, 200, APP_VERSION); // public: APK in-app update check
    if (p === '/api/device-ping') { const d = recordDevicePing(b); if (!d) return send(req, res, 400, { error: E('சரியான சாதன விவரம் வேண்டும்', 'Valid device ping required') }); if (secBlocked('device', d.key)) return send(req, res, 403, { ok: false, blocked: true }); return send(req, res, 200, { ok: true }); } // public: anonymous install ping + optional logged-in identity link
    if (p === '/api/public-settings') { const o = todaysOffer(); return send(req, res, 200, { first5Fare: db.settings.first5Fare, waitingPerHour: db.settings.waitingPerHour, dropMinKm: DROP_MIN_KM, emptyRate: db.settings.emptyRate, emptyFreeKm: db.settings.emptyFreeKm, sosPhone: db.settings.sosPhone, whatsappPhone: db.settings.whatsappPhone || '', offerPct: o.pct, offerDate: o.date, maxBookingRadiusKm: MAX_BOOKING_RADIUS_KM, customerOnlinePay: customerPayEnabled() }); }
    if (p === '/api/daily-ad') { const ad = await dailyAd(lang); return send(req, res, 200, { ...ad, whatsappPhone: db.settings.whatsappPhone || '' }); }
    if (p === '/api/razorpay/webhook') { // server-to-server; signature over RAW body
      if (!RAZORPAY_WEBHOOK_SECRET) return send(req, res, 503, { error: 'webhook not configured' });
      if (!rzpSigOk(RAZORPAY_WEBHOOK_SECRET, req.rawBody || Buffer.from(''), req.headers['x-razorpay-signature']))
        return send(req, res, 400, { error: 'bad signature' });
      const ev = b.event, pay = b.payload?.payment?.entity;
      if ((ev === 'payment.captured' || ev === 'order.paid') && pay?.order_id) {
        const r = (db.recharges || []).find(x => x.gateway === 'razorpay' && x.orderId === pay.order_id);
        if (r && Math.round((pay.amount || 0) / 100) === r.amount && pay.currency === 'INR') creditRazorpayRecharge(r, pay.id);
        const cp = (db.payments || []).find(x => x.gateway === 'razorpay' && x.orderId === pay.order_id);
        if (cp && Math.round((pay.amount || 0) / 100) === cp.amount && pay.currency === 'INR') settleCustomerPayment(cp, pay.id);
      } else if (ev === 'payment.failed' && pay?.order_id) {
        const r = (db.recharges || []).find(x => x.gateway === 'razorpay' && x.orderId === pay.order_id);
        if (r && r.status !== 'approved') { r.status = 'failed'; r.decidedAt = Date.now(); save(); }
        const cp = (db.payments || []).find(x => x.gateway === 'razorpay' && x.orderId === pay.order_id);
        if (cp && cp.status === 'created') { cp.status = 'failed'; cp.decidedAt = Date.now(); save(); } // booking stays unpaid -> cash
      }
      return send(req, res, 200, { ok: true });
    }
    if (p === '/api/support-chat') {
      const msg = String(b.message || '').trim().slice(0, 500);
      if (!msg) return send(req, res, 400, { error: E('கேள்வியை எழுதுங்கள்', 'Type your question') });
      const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'x').split(',')[0].trim();
      const chatLang = SUPPORT_LANGS[b.chatLang] ? b.chatLang : (SUPPORT_LANGS[b.lang] ? b.lang : lang);
      if (supportRateLimited(ip)) { const eff = detectSupportLangSwitch(msg) || chatLang; const fr = await supportFareReply(msg, b.history, eff); return send(req, res, 429, { error: E('சிறிது நேரம் கழித்து மீண்டும் கேளுங்கள்', 'Please wait a little and ask again'), reply: fr || supportFallback(msg, eff), lang: eff }); }
      const r = await supportReply(msg, b.history, chatLang);
      return send(req, res, 200, r);
    }
    if (p === '/api/estimate') { const km = +url.searchParams.get('km') || 0; const tripType = normTripType(url.searchParams.get('tripType')); const dropEligible = km > DROP_MIN_KM;
      const offer = todaysOffer();
      const common = { waitingPerHour: db.settings.waitingPerHour, first5Fare: db.settings.first5Fare, emptyRate: db.settings.emptyRate, emptyFreeKm: db.settings.emptyFreeKm, offerPct: offer.pct, offerDate: offer.date,
        emptyNote: E(`ஏறும் இடத்திற்கு வாகனம் வரும் தூரம் முதல் ${db.settings.emptyFreeKm} km இலவசம்; அதற்கு மேல் km-க்கு ₹${db.settings.emptyRate} கூடுதல் (ஓட்டுநர் ஏற்றதும் சரியான கட்டணம் தெரியும்).`, `Empty distance to pickup: first ${db.settings.emptyFreeKm} km free; beyond that ₹${db.settings.emptyRate}/km extra (exact charge shown once a driver accepts).`) };
      if (tripType === 'drop' && !dropEligible) return send(req, res, 200, { km, tripType, fare: null, grossFare: null, discount: 0, netFare: null, dropEligible: false, dropMinKm: DROP_MIN_KM, message: E('ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். 50 km-க்குள் சென்று திரும்பும் பயணத்தைத் தேர்ந்தெடுங்கள்.', 'Drop Taxi is only for trips over 50 km. Within 50 km, choose Round Trip.'), ...common });
      const grossFare = fareFor(km, db.settings, tripType);
      const discount = km > 5 ? Math.round(grossFare * offer.pct / 100) : 0; // waiting discount added in final bill
      const netFare = grossFare - discount;
      return send(req, res, 200, { km, tripType, fare: netFare, grossFare, discount, netFare, dropEligible, dropMinKm: DROP_MIN_KM, ...common }); }
    // auth
    if (p === '/api/register-customer') {
      if (!b.name || !b.phone || !b.password) return send(req, res, 400, { error: E('பெயர், கைபேசி எண், கடவுச்சொல் வேண்டும்', 'Name, phone and password required') });
      const existing = db.customers.find(c => c.phone === b.phone);
      if (existing && existing.passHash) return send(req, res, 409, { error: E('இந்தக் கைபேசி எண் ஏற்கனவே பதிவு செய்யப்பட்டுள்ளது', 'Phone already registered') });
      // Restored shell after a data wipe has no password yet — let the owner
      // set one by registering again with the same phone (keeps same id/trips).
      const c = existing || { id: uid(), name: b.name, phone: b.phone };
      c.name = b.name; c.passHash = hashPass(b.password); delete c.restored;
      if (!existing) db.customers.push(c);
      save();
      return loginReply(req, res, 'customer', c.id, c);
    }
    if (p === '/api/login-customer' || p === '/api/login-driver') {
      const who = (p.endsWith('customer') ? 'customer:' : 'driver:') + String(b.phone || '');
      if (loginGuardCheck(req, who)) return send(req, res, 429, { error: E('பல தவறான முயற்சிகள் — 30 நிமிடம் கழித்து முயலுங்கள்', 'Too many failed attempts — try again in 30 minutes') });
      const list = p.endsWith('customer') ? db.customers : db.drivers;
      const u = list.find(x => x.phone === b.phone);
      if (!u || !checkPass(b.password, u.passHash)) { loginFailed(req, who, p.endsWith('customer') ? 'Customer login' : 'Driver login'); return send(req, res, 401, { error: E('கைபேசி எண் அல்லது கடவுச்சொல் தவறு', 'Wrong phone/password') }); }
      loginSucceeded(who);
      if (p.endsWith('driver') && u.status !== 'approved') return send(req, res, 403, { error: u.status === 'pending' ? E('ஒப்புதலுக்காகக் காத்திருக்கிறது', 'Pending approval') : E('தடுக்கப்பட்டுள்ளது', 'Blocked') });
      return loginReply(req, res, p.endsWith('customer') ? 'customer' : 'driver', u.id, u);
    }
    if (p === '/api/login-admin') {
      if (loginGuardCheck(req, 'admin')) return send(req, res, 429, { error: E('பல தவறான முயற்சிகள் — 30 நிமிடம் கழித்து முயலுங்கள்', 'Too many failed attempts — try again in 30 minutes') });
      if (b.password !== ADMIN_PASSWORD) { loginFailed(req, 'admin', 'Admin login'); return send(req, res, 401, { error: E('நிர்வாகிக் கடவுச்சொல் தவறு', 'Wrong admin password') }); }
      loginSucceeded('admin');
      return loginReply(req, res, 'admin', 'admin');
    }
    if (p === '/api/me') { // auto-login check on page load + sliding renewal
      if (!me) return send(req, res, 401, { error: E('முதலில் உள்நுழையுங்கள்', 'Login required') });
      const u = me.role === 'customer' ? db.customers.find(x => x.id === me.id)
        : me.role === 'driver' ? db.drivers.find(x => x.id === me.id) : null;
      const name = u?.name || me.name || '', phone = u?.phone || me.phone || '';
      const renew = !me.exp || me.exp < Date.now() + SESSION_MS / 2;
      return send(req, res, 200, { role: me.role, id: me.id, name, phone,
        ...(renew ? { token: newSession(me.role, me.id, { name, phone }) } : {}) });
    }
    if (p === '/api/logout') {
      const roles = ['customer', 'driver', 'admin'].includes(b.role) ? [b.role] : ['customer', 'driver', 'admin'];
      res.setHeader('Set-Cookie', roles.map(r => `yt_token_${r}=; Path=/; Max-Age=0; SameSite=Lax`));
      return send(req, res, 200, { ok: true });
    }
    if (p === '/api/register-driver') {
      if (!b.name || !b.phone || !b.password || !b.vehicleNo) return send(req, res, 400, { error: E('பெயர், கைபேசி எண், கடவுச்சொல், வாகன எண் வேண்டும்', 'Name, phone, password and vehicle number required') });
      const existingDrv = db.drivers.find(d => d.phone === b.phone);
      if (existingDrv && existingDrv.passHash) return send(req, res, 409, { error: E('இந்தக் கைபேசி எண் ஏற்கனவே பதிவு செய்யப்பட்டுள்ளது', 'Phone already registered') });
      const d = { id: existingDrv?.id || uid(), name: b.name, phone: b.phone, passHash: hashPass(b.password), photo: b.photo || '', docs: b.docs || {}, vehicleNo: b.vehicleNo, carModel: b.carModel || '', carType: b.carType || 'Sedan', status: 'pending', online: false, lat: null, lng: null, locAt: 0, ratingSum: 0, ratingCount: 0, walletBalance: existingDrv?.walletBalance || 0, walletHistory: existingDrv?.walletHistory || [], onlineSince: null, lastOnlineAt: existingDrv?.lastOnlineAt || null, lastOfflineAt: existingDrv?.lastOfflineAt || null, onlineByDay: existingDrv?.onlineByDay || {}, onlineSessionsByDay: existingDrv?.onlineSessionsByDay || {}, totalOnlineMs: existingDrv?.totalOnlineMs || 0, onlineSessionCount: existingDrv?.onlineSessionCount || 0 };
      d.aiDocs = await verifyDriverDocs(d);
      if (existingDrv) Object.assign(existingDrv, d); else db.drivers.push(d);
      save();
      return send(req, res, 200, { ok: true, status: 'pending', aiOverall: d.aiDocs.overall });
    }

    // booking: customer login required (no guest booking)
    if (p === '/api/book') {
      if (!need('customer')) return;
      const cust = db.customers.find(c => c.id === me.id);
      if (!cust) return send(req, res, 401, { error: E('முதலில் உள்நுழையுங்கள்', 'Login required') });
      if (!b.pickup || !b.drop) return send(req, res, 400, { error: E('ஏறும் இடமும் இறங்கும் இடமும் வேண்டும்', 'Pickup and drop required') });
      if (b.tripType && !['round', 'drop'].includes(b.tripType)) return send(req, res, 400, { error: E('பயண வகை சரியில்லை', 'Trip type must be round or drop') });
      const tripType = normTripType(b.tripType);
      if (tripType === 'drop' && !(Number(b.estKm) > DROP_MIN_KM)) return send(req, res, 400, { error: E('ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். 50 km-க்குள் சென்று திரும்பும் பயணத்தைத் தேர்ந்தெடுங்கள்.', 'Drop Taxi is only for trips over 50 km. Within 50 km, choose Round Trip.') });
      // 50 km rule: pickup location required + available driver within 50 km.
      const pickupLat = Number(b.pickupLat), pickupLng = Number(b.pickupLng);
      if (!Number.isFinite(pickupLat) || !Number.isFinite(pickupLng))
        return send(req, res, 400, { error: E('ஏறும் இடத்தைப் பரிந்துரையில் இருந்து தேர்ந்தெடுங்கள் அல்லது இருப்பிடத்தை அனுமதிக்கவும்', 'Please select the pickup place from suggestions or allow location'), code: 'pickup_location_required' });
      const nearDriver = eligibleDrivers({ pickupLat, pickupLng }).find(x => x.dist <= MAX_BOOKING_RADIUS_KM);
      if (!nearDriver)
        return send(req, res, 409, { error: E('இந்த இடத்தில் வாகனம் இல்லை', 'Cab not available at this location'), code: 'driver_not_available' });
      const offer = todaysOffer(); // lock today's offer on the booking (all customers, that IST day)
      const estGrossFare = b.estKm ? fareFor(b.estKm, db.settings, tripType) : null;
      const estDiscount = (b.estKm > 5 && estGrossFare != null) ? Math.round(estGrossFare * offer.pct / 100) : 0;
      const bk = { id: uid(), code: code10(), customerId: cust.id, name: cust.name, phone: cust.phone, pickup: b.pickup, drop: b.drop, pickupLat, pickupLng, dropLat: b.dropLat ?? null, dropLng: b.dropLng ?? null, tripType, estKm: b.estKm || null, estFare: estGrossFare != null ? estGrossFare - estDiscount : null, estGrossFare, estDiscount, offerPct: offer.pct, offerDate: offer.date, when: b.when || '', status: 'waiting', startPin: String(crypto.randomInt(1000, 10000)), driverId: null, offeredTo: [], radiusStage: 0, emptyKm: null, emptyCharge: null, createdAt: Date.now(), sos: [] };
      db.bookings.push(bk); dispatch(bk); save();
      return send(req, res, 200, { booking: bookingView(bk, 'customer') });
    }
    if (p === '/api/lookup') { // logged-in customer, own booking, phone + secret code
      if (!need('customer')) return;
      const bk = db.bookings.find(x => x.customerId === me.id && x.phone === b.phone && x.code === String(b.code || '').toUpperCase());
      if (!bk) return send(req, res, 404, { error: E('கிடைக்கவில்லை', 'Not found') });
      return send(req, res, 200, { booking: bookingView(bk, 'customer') });
    }
    if (p === '/api/my-bookings') {
      if (!need('customer')) return;
      return send(req, res, 200, { bookings: db.bookings.filter(x => x.customerId === me.id).slice(-20).reverse().map(x => bookingView(x, 'customer')) });
    }
    if (p === '/api/cancel-booking') { // customer cancels own booking before trip start
      if (!need('customer')) return;
      const bk = db.bookings.find(x => x.customerId === me.id && x.id === b.bookingId && (!b.code || x.code === String(b.code).toUpperCase()));
      if (!bk) return send(req, res, 404, { error: E('முன்பதிவு கிடைக்கவில்லை', 'Booking not found') });
      if (!['waiting', 'offered', 'accepted', 'reached', 'odo_saved'].includes(bk.status))
        return send(req, res, 400, { error: bk.status === 'cancelled' ? E('முன்பதிவு ஏற்கனவே ரத்து செய்யப்பட்டது', 'Booking already cancelled') : E('பயணம் தொடங்கிவிட்டது — இப்போது ரத்து செய்ய முடியாது', 'Trip already started — cannot cancel now') });
      bk.cancelledDriverId = bk.driverId || bk.offerDriverId || null;
      bk.status = 'cancelled'; bk.cancelledAt = Date.now(); bk.cancelledBy = 'customer';
      bk.offerDriverId = null; bk.offerExpires = null; // dispatch stops (tick/dispatch only waiting/offered)
      save();
      return send(req, res, 200, { ok: true, booking: bookingView(bk, 'customer') });
    }
    if (p === '/api/rate') {
      if (!need('customer')) return;
      const bk = db.bookings.find(x => x.customerId === me.id && x.id === b.bookingId && x.code === String(b.code || '').toUpperCase());
      if (!bk || bk.status !== 'completed') return send(req, res, 400, { error: E('பயணம் முடியவில்லை', 'Trip not completed') });
      bk.rating = Math.min(5, Math.max(1, +b.stars || 5));
      const d = db.drivers.find(x => x.id === bk.driverId);
      if (d && !bk.rated) { d.ratingSum = (d.ratingSum || 0) + bk.rating; d.ratingCount = (d.ratingCount || 0) + 1; bk.rated = true; }
      save(); return send(req, res, 200, { ok: true });
    }
    if (p === '/api/sos') {
      const bk = db.bookings.find(x => x.id === b.bookingId);
      if (!bk) return send(req, res, 404, { error: E('கிடைக்கவில்லை', 'Not found') });
      bk.sos = bk.sos || []; bk.sos.push({ by: b.by || 'customer', lat: b.lat ?? null, lng: b.lng ?? null, at: Date.now() });
      save(); return send(req, res, 200, { ok: true, sosPhone: db.settings.sosPhone });
    }

    // customer online payment at trip end (disabled until Razorpay + Route approved)
    if (p === '/api/customer/razorpay-order' || p === '/api/customer/razorpay-verify') {
      if (!need('customer')) return;
      if (!customerPayEnabled()) return send(req, res, 503, { error: E('ஆன்லைன் கட்டணம் இன்னும் இயக்கப்படவில்லை', 'Online payment not enabled yet'), customerOnlinePayEnabled: false });
      if (p === '/api/customer/razorpay-order') {
        const bk = db.bookings.find(x => x.id === b.bookingId && x.customerId === me.id && (!b.code || x.code === String(b.code).toUpperCase()));
        if (!bk || bk.status !== 'completed' || !(bk.bill?.total > 0)) return send(req, res, 400, { error: E('பயணம் முடிந்த பிறகே செலுத்த முடியும்', 'Pay after the trip is completed') });
        if (bk.onlinePayment?.status === 'paid') return send(req, res, 409, { error: E('ஏற்கனவே செலுத்தியாச்சு', 'Already paid') });
        const drv = db.drivers.find(x => x.id === bk.driverId);
        if (!driverCanReceiveOnline(drv)) return send(req, res, 409, { error: E('இந்தப் பயணத்திற்கு ஆன்லைன் கட்டணம் இல்லை — பணமாகச் செலுத்துங்கள்', 'Online payment unavailable for this trip — please pay cash') });
        const amount = Math.round(bk.bill.total), commission = Math.min(amount, Math.max(0, Math.round(bk.bill.commission || 0))), driverAmount = amount - commission;
        // Reuse a fresh unpaid order so double-tap / two checkouts cannot double-charge.
        const fresh = (db.payments || []).find(x => x.bookingId === bk.id && x.status === 'created' && Date.now() - x.createdAt < 15 * 60e3);
        if (fresh) return send(req, res, 200, { ok: true, keyId: RAZORPAY_KEY_ID, orderId: fresh.orderId, amount: amount * 100, currency: 'INR', name: 'YT Cabs', description: 'Trip payment', paymentId: fresh.id });
        const pay = { id: uid(), bookingId: bk.id, customerId: me.id, driverId: drv.id, amount, commission, driverAmount, gateway: 'razorpay', status: 'created', createdAt: Date.now() };
        try {
          const transfers = driverAmount > 0 ? [{ account: drv.payout.linkedAccountId, amount: driverAmount * 100, currency: 'INR', notes: { bookingId: bk.id, purpose: 'YT Cabs trip payment' }, linked_account_notes: ['purpose'], on_hold: false }] : [];
          const order = await razorpayCreateOrder(amount, 'yt_trip_' + pay.id, { bookingId: bk.id, paymentId: pay.id, purpose: 'YT Cabs trip payment' }, transfers);
          pay.orderId = order.id; db.payments.push(pay); save();
          return send(req, res, 200, { ok: true, keyId: RAZORPAY_KEY_ID, orderId: order.id, amount: amount * 100, currency: 'INR', name: 'YT Cabs', description: 'Trip payment', paymentId: pay.id });
        } catch (e) { console.error('customer razorpay order', e.message); return send(req, res, 502, { error: E('கட்டணம் தொடங்க முடியவில்லை — மீண்டும் முயலுங்கள் அல்லது பணமாகச் செலுத்துங்கள்', 'Could not start payment — retry or pay cash') }); }
      }
      const pay = (db.payments || []).find(x => x.gateway === 'razorpay' && x.orderId === String(b.razorpay_order_id || '') && x.customerId === me.id);
      if (!pay) return send(req, res, 404, { error: E('கட்டணம் கிடைக்கவில்லை', 'Payment not found') });
      if (!rzpSigOk(RAZORPAY_KEY_SECRET, pay.orderId + '|' + String(b.razorpay_payment_id || ''), b.razorpay_signature))
        return send(req, res, 400, { error: E('கட்டண உறுதி தோல்வி', 'Payment verification failed') });
      settleCustomerPayment(pay, String(b.razorpay_payment_id)); // idempotent vs webhook
      const bk2 = db.bookings.find(x => x.id === pay.bookingId);
      return send(req, res, 200, { ok: true, status: pay.status, booking: bk2 ? bookingView(bk2, 'customer') : null });
    }

    // driver
    if (p.startsWith('/api/driver/')) {
      if (!need('driver')) return;
      const d = db.drivers.find(x => x.id === me.id);
      if (!d) return send(req, res, 404, { error: E('ஓட்டுநர் கிடைக்கவில்லை', 'Driver not found') });
      if (p === '/api/driver/location') { // ONLINE only with live GPS
        const lat = Number(b.lat), lng = Number(b.lng);
        if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180)
          return send(req, res, 400, { error: E('சரியான இருப்பிடம் வேண்டும்', 'Valid GPS location required') });
        if (secBlocked('driver', d.id)) { setDriverOnline(d, false); save(); return send(req, res, 403, { online: false, blocked: true, error: E('பாதுகாப்புக் காரணத்தால் தடுக்கப்பட்டுள்ளது — நிர்வாகியைத் தொடர்பு கொள்ளுங்கள்', 'Blocked by AI Security — contact Admin') }); }
        // Fake-GPS teleport check: impossible speed from previous fix
        const nowMs = Date.now();
        if (d.online && d.lat != null && d.locAt && nowMs > d.locAt) { // offline travel then online elsewhere is legit
          const distKm = haversine(d.lat, d.lng, lat, lng);
          const speedKmh = distKm / ((nowMs - d.locAt) / 3600e3);
          if (distKm > 2 && speedKmh > 200) {
            d.gpsStrikes = (d.gpsStrikes || []).filter(x => nowMs - x < 3600e3);
            d.gpsStrikes.push(nowMs);
            secLog('fake_gps', d.gpsStrikes.length >= 3 ? 'high' : 'medium', d.id,
              `Fake GPS suspected: ${d.name} (${d.phone}) moved ${distKm.toFixed(1)} km at ${Math.round(speedKmh)} km/h (strike ${d.gpsStrikes.length}/3)`);
            if (d.gpsStrikes.length >= 3) {
              secBlock('driver', d.id, 0, `Fake GPS: ${d.name} (${d.phone})`);
              setDriverOnline(d, false); save();
              return send(req, res, 403, { online: false, blocked: true, error: E('போலி GPS கண்டறியப்பட்டது — நிர்வாகியைத் தொடர்பு கொள்ளுங்கள்', 'Fake GPS detected — contact Admin') });
            }
            save(); // keep old location; ignore the teleported fix
            return send(req, res, 200, { online: !!d.online, blocked: driverBlocked(d), gpsWarning: true });
          }
        }
        d.lat = lat; d.lng = lng; d.locAt = nowMs; setDriverOnline(d, true); save(); tick();
        return send(req, res, 200, { online: true, blocked: driverBlocked(d) });
      }
      if (p === '/api/driver/offline') { setDriverOnline(d, false); save(); return send(req, res, 200, { online: false }); }
      if (p === '/api/driver/state') {
        const offer = db.bookings.find(x => x.status === 'offered' && x.offerDriverId === d.id);
        const active = db.bookings.find(x => x.driverId === d.id && ['accepted', 'reached', 'odo_saved', 'started'].includes(x.status));
        const done = db.bookings.filter(x => x.driverId === d.id && x.status === 'completed').slice(-200).reverse(); // date search
        const cancelled = db.bookings.filter(x => x.status === 'cancelled' && (x.driverId === d.id || x.cancelledDriverId === d.id)).slice(-200).reverse();
        return send(req, res, 200, { me: { ...pubDriver(d), ...onlineStats(d), walletBalance: walletBalance(d), profileUpdatedAt: d.profileUpdatedAt || null, docs: Object.fromEntries(['licence','rc','permit','insurance','pollution'].map(k => [k, { expiry: d.docs?.[k]?.expiry || '', hasImg: !!d.docs?.[k]?.img }])), aiDocs: d.aiDocs ? { overall: d.aiDocs.overall, checkedAt: d.aiDocs.checkedAt, docs: Object.fromEntries(Object.entries(d.aiDocs.docs || {}).map(([k, v]) => [k, { verdict: v.verdict }])) } : null },
          wallet: { balance: walletBalance(d), history: walletHistoryView(d, 200),
            recharges: (db.recharges || []).filter(r => r.driverId === d.id).slice(-100).reverse().map(r => ({ id: r.id, amount: r.amount, txnId: r.txnId, status: r.status, gateway: r.gateway || 'upi', createdAt: r.createdAt, decidedAt: r.decidedAt || null, aiVerdict: r.ai?.verdict || null })) }, razorpayEnabled: razorpayEnabled(), customerOnlinePayEnabled: customerPayEnabled(), payout: payoutView(d),
          offer: offer ? bookingView(offer, 'driver') : null, active: active ? bookingView(active, 'driver') : null, done: done.map(x => { const v = bookingView(x, 'driver'); delete v.startPhoto; delete v.endPhoto; delete v.proofImg; return v; }), cancelled: cancelled.map(x => { const v = bookingView(x, 'driver'); delete v.startPhoto; delete v.endPhoto; delete v.proofImg; return v; }), upiId: db.settings.upiId });
      }
      if (p === '/api/driver/profile-update') { // driver re-edits own profile; changed docs re-verified, Admin sees update
        const r = await applyDriverProfileUpdate(d, b, E);
        if (r.error) return send(req, res, r.status, { error: r.error });
        save();
        return send(req, res, 200, { ok: true, reverified: r.reverified, aiOverall: d.aiDocs?.overall || null, me: { ...pubDriver(d), ...onlineStats(d) } });
      }
      if (p === '/api/driver/payout-account') { // bank details -> Razorpay linked account; full number never stored/logged
        if (!customerPayEnabled()) return send(req, res, 503, { error: E('ஆன்லைன் கட்டணம் இன்னும் இயக்கப்படவில்லை', 'Online payment not enabled yet'), customerOnlinePayEnabled: false });
        const beneficiaryName = String(b.beneficiaryName || '').trim();
        const accountNumber = String(b.accountNumber || '').replace(/\s/g, '');
        const ifsc = String(b.ifsc || '').trim().toUpperCase();
        const email = String(b.email || '').trim();
        if (beneficiaryName.length < 4) return send(req, res, 400, { error: E('வங்கிக் கணக்கில் உள்ள பெயரைச் சரியாகப் போடுங்கள்', 'Enter the exact name on the bank account') });
        if (!/^[0-9]{5,20}$/.test(accountNumber)) return send(req, res, 400, { error: E('வங்கிக் கணக்கு எண்ணைச் சரியாகப் போடுங்கள்', 'Enter a valid bank account number') });
        if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) return send(req, res, 400, { error: E('வங்கிக் குறியீட்டைச் சரியாகப் போடுங்கள்', 'Enter a valid IFSC code') });
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return send(req, res, 400, { error: E('மின்னஞ்சலைச் சரியாகப் போடுங்கள்', 'Enter a valid email') });
        if (b.tncAccepted !== true) return send(req, res, 400, { error: E('விதிகளை ஏற்றுக் குறியிடுங்கள்', 'Please accept the terms') });
        try {
          const acc = await razorpayApi('POST', '/v2/accounts', {
            type: 'route', tnc_accepted: true, reference_id: 'yt_driver_' + d.id,
            legal_business_name: beneficiaryName, business_type: 'individual',
            ...(email ? { email } : {}), phone: String(d.phone || ''),
            notes: { driverId: d.id, purpose: 'YT Cabs driver payout' },
            settlement_accounts: [{ method: 'bank_account', bank_account: {
              account_number: accountNumber, beneficiary_name: beneficiaryName,
              ifsc_code: ifsc, routing_code_type: 'ifsc', routing_code: ifsc,
              currency: 'INR', is_default: true } }],
          }, { 'Idempotency-Key': 'yt-driver-' + d.id + '-' + accountNumber.slice(-4) + '-' + ifsc });
          if (!acc.id) throw new Error('linked account: no id');
          d.payout = { linkedAccountId: acc.id, status: acc.status || 'created', bankLast4: accountNumber.slice(-4), ifsc, beneficiaryName, updatedAt: Date.now() };
          save();
          return send(req, res, 200, { ok: true, payout: payoutView(d) });
        } catch (e) { console.error('payout account', e.message); return send(req, res, 502, { error: E('வங்கி விவரம் சேமிக்க முடியவில்லை — எண்ணையும் குறியீட்டையும் சரிபார்த்து மீண்டும் முயலுங்கள்', 'Could not save bank details — check account number and IFSC and retry') }); }
      }
      if (p === '/api/driver/razorpay-order') {
        if (!razorpayEnabled()) return send(req, res, 503, { error: E('ஆன்லைன் கட்டணம் இன்னும் இயக்கப்படவில்லை — கீழே UPI முறையில் நிரப்புங்கள்', 'Online payment not enabled yet — use UPI below'), razorpayEnabled: false });
        const amount = Math.round(Number(b.amount) || 0);
        if (!(amount >= 1 && amount <= 100000)) return send(req, res, 400, { error: E('நிரப்பும் தொகை வேண்டும் (எவ்வளவு வேண்டுமானாலும்)', 'Recharge amount required (any amount)') });
        const r = { id: uid(), driverId: d.id, amount, gateway: 'razorpay', status: 'created', txnId: '', createdAt: Date.now() };
        try {
          const order = await razorpayCreateOrder(amount, 'yt_' + r.id, { rechargeId: r.id, driverId: d.id, purpose: 'YT Cabs wallet recharge' });
          r.orderId = order.id; db.recharges.push(r); save();
          return send(req, res, 200, { ok: true, keyId: RAZORPAY_KEY_ID, orderId: order.id, amount: amount * 100, currency: 'INR', name: 'YT Cabs', description: 'Wallet recharge', rechargeId: r.id });
        } catch (e) { console.error('razorpay order', e.message); return send(req, res, 502, { error: E('கட்டணம் தொடங்க முடியவில்லை — மீண்டும் முயலுங்கள் அல்லது UPI முறையைப் பயன்படுத்துங்கள்', 'Could not start payment — retry or use UPI below') }); }
      }
      if (p === '/api/driver/razorpay-verify') {
        if (!razorpayEnabled()) return send(req, res, 503, { error: E('ஆன்லைன் கட்டணம் இன்னும் இயக்கப்படவில்லை', 'Online payment not enabled yet') });
        const r = (db.recharges || []).find(x => x.gateway === 'razorpay' && x.orderId === String(b.razorpay_order_id || '') && x.driverId === d.id);
        if (!r) return send(req, res, 404, { error: E('கட்டணம் கிடைக்கவில்லை', 'Payment not found') });
        if (!rzpSigOk(RAZORPAY_KEY_SECRET, r.orderId + '|' + String(b.razorpay_payment_id || ''), b.razorpay_signature))
          return send(req, res, 400, { error: E('கட்டண உறுதி தோல்வி', 'Payment verification failed') });
        creditRazorpayRecharge(r, String(b.razorpay_payment_id)); // idempotent vs webhook
        return send(req, res, 200, { ok: true, status: r.status, balance: walletBalance(d) });
      }
      if (p === '/api/driver/wallet-recharge') {
        const amount = Math.round(Number(b.amount) || 0);
        if (!(amount > 0)) return send(req, res, 400, { error: E('நிரப்பும் தொகை வேண்டும் (எவ்வளவு வேண்டுமானாலும்)', 'Recharge amount required (any amount)') });
        if (!b.proofImg) return send(req, res, 400, { error: E('கட்டணப் படம் வேண்டும்', 'Payment screenshot proof required') });
        if (!b.txnId) return send(req, res, 400, { error: E('பரிவர்த்தனை எண் வேண்டும்', 'UPI transaction ID required') });
        if (txnAlreadyUsed(String(b.txnId))) return send(req, res, 409, { error: E('இந்தப் பரிவர்த்தனை எண் ஏற்கனவே பயன்படுத்தப்பட்டது', 'Duplicate transaction id') });
        const ai = await verifyPaymentScreenshot(amount, b.proofImg, b.txnId, 'driver wallet recharge');
        const aiTxn = String(ai.extracted?.txnId || '');
        if (aiTxn && aiTxn !== String(b.txnId) && txnAlreadyUsed(aiTxn)) return send(req, res, 409, { error: E('இந்தப் பரிவர்த்தனை எண் ஏற்கனவே பயன்படுத்தப்பட்டது', 'Duplicate transaction id (AI check)') });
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
        return send(req, res, 200, { ok: true, recharge: { id: r.id, amount: r.amount, status: r.status, autoApproved: !!r.autoApproved }, aiVerdict: ai.verdict, balance: walletBalance(d) });
      }
      const bk = db.bookings.find(x => x.id === b.bookingId);
      if (p === '/api/driver/accept') {
        if (!bk || bk.status !== 'offered' || bk.offerDriverId !== d.id) return send(req, res, 400, { error: E('இந்தப் பயண வாய்ப்பு முடிந்தது', 'Offer expired') });
        if (driverBlocked(d)) return send(req, res, 403, { error: E('பணப்பை இருப்பு 0 — நிரப்புங்கள்', 'Wallet balance zero — please recharge') });
        bk.status = 'accepted'; bk.driverId = d.id; bk.offerDriverId = null; setEmptyCharge(bk, d); save();
        return send(req, res, 200, { booking: bookingView(bk, 'driver') });
      }
      if (p === '/api/driver/reject') { if (bk && bk.offerDriverId === d.id) { bk.offerDriverId = null; dispatch(bk); } return send(req, res, 200, { ok: true }); }
      if (bk && bk.status === 'cancelled' && (bk.driverId === d.id || bk.cancelledDriverId === d.id)) return send(req, res, 400, { error: E('வாடிக்கையாளர் முன்பதிவை ரத்து செய்தார்', 'Booking cancelled by customer') });
      if (!bk || bk.driverId !== d.id) return send(req, res, 404, { error: E('இந்த முன்பதிவு உங்களுடையது அல்ல', 'Booking not yours') });
      // Step 1: driver reached customer location (customer sees 'Driver reached').
      if (p === '/api/driver/reached') {
        if (bk.status !== 'accepted') return send(req, res, 400, { error: bk.status === 'cancelled' ? E('வாடிக்கையாளர் முன்பதிவை ரத்து செய்தார்', 'Booking cancelled by customer') : E('பயணம் ஏற்கப்படவில்லை', 'Trip not accepted') });
        bk.status = 'reached'; bk.reachedAt = Date.now(); save();
        return send(req, res, 200, { ok: true, status: bk.status });
      }
      // Step 2: save starting odometer only — trip is NOT started yet, no End Trip shown.
      if (p === '/api/driver/start-odo') {
        if (!['reached', 'odo_saved'].includes(bk.status)) return send(req, res, 400, { error: bk.status === 'cancelled' ? E('வாடிக்கையாளர் முன்பதிவை ரத்து செய்தார்', 'Booking cancelled by customer') : E('முதலில் வாடிக்கையாளர் இடத்தை அடைந்ததும் "வந்துவிட்டேன்" அழுத்துங்கள்', 'Tap Reached at the customer location first') });
        if (!(+b.odo > 0)) return send(req, res, 400, { error: E('தொடக்கத் தூரமானி km-ஐச் சரியாகப் போடுங்கள்', 'Enter the starting odometer km correctly') });
        const gate = await odoGate(bk, 'start', +b.odo, b.photo || '', E);
        if (gate.error) return send(req, res, gate.status, { error: gate.error, aiVerdict: gate.ai.verdict, aiReading: gate.ai.aiReading });
        bk.status = 'odo_saved'; bk.startOdo = +b.odo; bk.odoSavedAt = Date.now(); bk.startedAt = null; save();
        return send(req, res, 200, { ok: true, status: bk.status, startOdo: bk.startOdo, aiVerdict: gate.ai.verdict });
      }
      // Step 3: explicit Start Trip — only after Reached + odometer saved.
      if (p === '/api/driver/start') {
        if (bk.status !== 'odo_saved') return send(req, res, 400, { error: bk.status === 'cancelled' ? E('வாடிக்கையாளர் முன்பதிவை ரத்து செய்தார்', 'Booking cancelled by customer') : bk.status === 'started' ? E('பயணம் ஏற்கனவே தொடங்கிவிட்டது', 'Trip already started') : E('பயணம் ஏற்கப்படவில்லை', 'Trip not accepted') });
        const odo = bk.startOdo; // only the AI-verified saved reading starts the trip
        if (!(odo > 0)) return send(req, res, 400, { error: E('முதலில் தொடக்கத் தூரமானி km-ஐச் சேமியுங்கள்', 'Save the starting odometer km first') });
        if (+b.odo > 0 && +b.odo !== odo) return send(req, res, 400, { error: E('எண்ணை மாற்றினால் புது படத்துடன் மீண்டும் சேமியுங்கள் — AI சரிபார்க்கும்', 'If you change the reading, save again with a new photo — AI will verify it') });
        if (!bk.startPin) bk.startPin = String(crypto.randomInt(1000, 10000));
        if (String(b.pin || '').trim() !== bk.startPin) { bk.pinAttempts = (bk.pinAttempts || 0) + 1; save(); return send(req, res, 400, { error: E('தொடக்கக் குறியீடு தவறு — வாடிக்கையாளரிடம் சரியான 4 இலக்கக் குறியீட்டைக் கேளுங்கள்', 'Wrong start code — ask the customer for the correct 4-digit code') }); }
        bk.status = 'started'; bk.startOdo = odo; bk.startedAt = Date.now(); save();
        return send(req, res, 200, { ok: true, status: bk.status });
      }
      if (p === '/api/driver/end') {
        if (bk.status !== 'started') return send(req, res, 400, { error: bk.status === 'cancelled' ? E('வாடிக்கையாளர் முன்பதிவை ரத்து செய்தார்', 'Booking cancelled by customer') : E('பயணம் தொடங்கவில்லை', 'Trip not started') });
        const km = (+b.odo) - (bk.startOdo || 0);
        if (!(km > 0)) return send(req, res, 400, { error: E('முடிவு km தொடக்க km-ஐ விட அதிகமாக இருக்க வேண்டும்', 'Ending km must be more than starting km') });
        const gate = await odoGate(bk, 'end', +b.odo, b.photo || '', E);
        if (gate.error) return send(req, res, gate.status, { error: gate.error, aiVerdict: gate.ai.verdict, aiReading: gate.ai.aiReading });
        bk.endOdo = +b.odo;
        bk.bill = billFor(km, b.waitingHrs, b.toll, b.parking, db.settings, bk.tripType, bk.emptyKm || 0, bk.offerPct || 0);
        bk.emptyKm = bk.bill.emptyKm; bk.emptyCharge = bk.bill.emptyCharge; bk.emptyChargeKm = bk.bill.emptyChargeKm;
        bk.status = 'completed'; bk.completedAt = Date.now(); bk.paymentStatus = 'unpaid'; bk.paymentMethod = 'cash'; bk.onlinePayment = { status: 'unpaid', method: 'cash' }; // cash default; online pay (if enabled) settles + refunds wallet commission
        // commission auto-deducted from driver wallet (may go zero/negative; then blocked till recharge)
        if (bk.bill.commission > 0) walletTxn(d, 'commission', -bk.bill.commission, 'Trip commission', { bookingId: bk.id, pickup: bk.pickup, drop: bk.drop, customerName: bk.name, km: bk.bill.km, fare: bk.bill.total, distanceFare: bk.bill.distanceFare, waitingCharge: bk.bill.waitingCharge, commissionBase: bk.bill.commissionBase, commissionPct: bk.bill.commissionPct, commission: bk.bill.commission, offerPct: bk.bill.offerPct, discount: bk.bill.discount });
        bk.commissionPaid = true; bk.commissionVia = 'wallet'; bk.walletBalanceAfter = walletBalance(d);
        save(); return send(req, res, 200, { booking: bookingView(bk, 'driver'), walletBalance: walletBalance(d) });
      }
      if (p === '/api/driver/commission-paid') {
        if (!b.proofImg) return send(req, res, 400, { error: E('கட்டணப் படம் வேண்டும்', 'Screenshot proof required') });
        if (b.txnId && txnAlreadyUsed(String(b.txnId))) return send(req, res, 409, { error: E('இந்தப் பரிவர்த்தனை எண் ஏற்கனவே பயன்படுத்தப்பட்டது', 'Duplicate transaction id') });
        bk.proofAi = await verifyProofScreenshot(bk, b.proofImg, b.txnId);
        const aiTxn = String(bk.proofAi.extracted?.txnId || '');
        if (aiTxn && db.bookings.some(x => x.id !== bk.id && (x.txnId === aiTxn || x.proofAi?.extracted?.txnId === aiTxn)))
          return send(req, res, 409, { error: E('இந்தப் பரிவர்த்தனை எண் ஏற்கனவே பயன்படுத்தப்பட்டது', 'Duplicate transaction id (AI check)') });
        bk.proofImg = b.proofImg; bk.txnId = b.txnId || aiTxn; bk.commissionPaid = true; bk.commissionPaidAt = Date.now(); save();
        return send(req, res, 200, { ok: true, aiVerdict: bk.proofAi.verdict });
      }
    }

    // admin
    if (p.startsWith('/api/admin/')) {
      if (!need('admin')) return;
      if (p === '/api/admin/state') {
        const today = new Date().setHours(0, 0, 0, 0);
        const doneToday = db.bookings.filter(x => x.status === 'completed' && x.completedAt >= today);
        return send(req, res, 200, {
          settings: db.settings,
          todayOffer: todaysOffer(),
          customers: db.customers.map(c => ({ id: c.id, name: c.name, phone: c.phone })),
          drivers: db.drivers.map(adminDriver),
          bookings: db.bookings.slice(-100).reverse().map(x => bookingView(x, 'admin')),
          today: { trips: doneToday.length, revenue: doneToday.reduce((s, x) => s + (x.bill?.total || 0), 0), commission: doneToday.reduce((s, x) => s + (x.bill?.commission || 0), 0) },
          commissionDue: db.bookings.filter(x => x.status === 'completed' && x.bill?.commission > 0 && !x.commissionPaid).map(x => bookingView(x, 'admin')),
          devices: deviceStats(),
          security: securityStats(),
          recharges: (db.recharges || []).slice(-50).reverse().map(rechargeView),
          sos: db.bookings.flatMap(x => (x.sos || []).map(s => ({ ...s, bookingId: x.id, phone: x.phone, pickup: x.pickup }))).slice(-20).reverse()
        });
      }
      if (p === '/api/admin/security-unblock') {
        const st = secState();
        const before = st.blocks.length;
        st.blocks = st.blocks.filter(x => x.id !== b.blockId);
        // clearing a device block also clears its tamper flag; driver GPS strikes reset
        for (const dv of db.devices) if (!secBlocked('device', dv.key)) dv.securityBlocked = false;
        for (const dr of db.drivers) if (!secBlocked('driver', dr.id)) dr.gpsStrikes = [];
        secLog('admin_unblock', 'low', String(b.blockId || ''), 'Admin unblocked');
        save(); return send(req, res, 200, { ok: true, removed: before - st.blocks.length });
      }
      if (p === '/api/admin/driver-status') {
        const d = db.drivers.find(x => x.id === b.driverId);
        if (!d) return send(req, res, 404, { error: E('ஓட்டுநர் கிடைக்கவில்லை — பக்கத்தைப் புதுப்பித்து மீண்டும் முயலுங்கள்', 'Driver not found — refresh the page and try again') });
        if (!['approved', 'blocked', 'pending'].includes(b.status)) return send(req, res, 400, { error: E('சரியான நிலை இல்லை', 'Invalid status (approved/blocked)') });
        d.status = b.status; if (b.status !== 'approved') setDriverOnline(d, false); save(); return send(req, res, 200, { ok: true });
      }
      if (p === '/api/admin/add-driver') {
        const name = String(b.name || '').trim(), phone = String(b.phone || '').trim(), password = String(b.password || '');
        if (!name) return send(req, res, 400, { error: E('ஓட்டுநர் பெயரைக் கொடுங்கள்', 'Enter the driver name') });
        if (phone.replace(/\D/g, '').length < 10) return send(req, res, 400, { error: E('சரியான கைபேசி எண்ணைக் கொடுங்கள் (10 இலக்கம்)', 'Enter a valid mobile number (10 digits)') });
        if (password.length < 4) return send(req, res, 400, { error: E('கடவுச்சொல் குறைந்தது 4 எழுத்துகள் கொடுங்கள்', 'Password must be at least 4 characters') });
        if (db.drivers.some(x => String(x.phone || '').replace(/\D/g, '').slice(-10) === phone.replace(/\D/g, '').slice(-10)))
          return send(req, res, 409, { error: E('இந்தக் கைபேசி எண்ணில் ஏற்கனவே ஒரு ஓட்டுநர் உள்ளார்', 'A driver already exists with this mobile number') });
        const carType = ['Mini', 'Sedan', 'SUV'].includes(b.carType) ? b.carType : 'Sedan';
        const d = { id: uid(), name, phone, passHash: hashPass(password), photo: b.photo || '', docs: {}, vehicleNo: String(b.vehicleNo || '').trim(), carModel: b.carModel || '', carType, status: 'approved', online: false, lat: null, lng: null, locAt: 0, ratingSum: 0, ratingCount: 0, walletBalance: 0, walletHistory: [] };
        db.drivers.push(d); save(); return send(req, res, 200, { ok: true, driver: { id: d.id, name: d.name, phone: d.phone } });
      }
      if (p === '/api/admin/driver-profile-update') { // Admin clicks a driver -> edits all fields/docs/expiry/password (+ optional wallet adjust)
        const drv = db.drivers.find(x => x.id === b.driverId);
        if (!drv) return send(req, res, 404, { error: E('ஓட்டுநர் கிடைக்கவில்லை — பக்கத்தைப் புதுப்பித்து மீண்டும் முயலுங்கள்', 'Driver not found — refresh the page and try again') });
        if (b.status != null && !['approved', 'blocked', 'pending'].includes(b.status)) return send(req, res, 400, { error: E('சரியான நிலை இல்லை', 'Invalid status (approved/blocked)') });
        const walletAdjust = (b.walletAdjust === '' || b.walletAdjust == null) ? 0 : Math.round(Number(b.walletAdjust));
        if (!Number.isFinite(walletAdjust)) return send(req, res, 400, { error: E('சரிசெய்யும் தொகை சரியில்லை (+500 / -100 போல)', 'Wallet adjust must be a number (like +500 / -100)') });
        const r = await applyDriverProfileUpdate(drv, b, E);
        if (r.error) return send(req, res, r.status, { error: r.error });
        if (b.status != null) { drv.status = b.status; if (b.status !== 'approved') setDriverOnline(drv, false); }
        if (walletAdjust) walletTxn(drv, 'manual', walletAdjust, String(b.walletNote || 'Admin manual adjust'));
        save(); tick();
        return send(req, res, 200, { ok: true, reverified: r.reverified, aiOverall: drv.aiDocs?.overall || null, driver: adminDriver(drv), walletBalance: walletBalance(drv) });
      }
      if (p === '/api/admin/wallet-recharge-decide') {
        const r = (db.recharges || []).find(x => x.id === b.rechargeId);
        if (!r) return send(req, res, 404, { error: E('நிரப்பல் கிடைக்கவில்லை', 'Recharge not found') });
        if (r.status !== 'pending') return send(req, res, 409, { error: E('ஏற்கனவே முடிவு செய்யப்பட்டது', 'Already ' + r.status) });
        const drv = db.drivers.find(x => x.id === r.driverId);
        if (!drv) return send(req, res, 404, { error: E('ஓட்டுநர் கிடைக்கவில்லை', 'Driver not found') });
        if (b.decision === 'approved') { r.status = 'approved'; walletTxn(drv, 'recharge', r.amount, 'Wallet recharge approved', { rechargeId: r.id, txnId: r.txnId }); }
        else if (b.decision === 'rejected') r.status = 'rejected';
        else return send(req, res, 400, { error: E('முடிவு சரியில்லை', 'Decision must be approved or rejected') });
        r.decidedAt = Date.now(); save(); tick();
        return send(req, res, 200, { ok: true, status: r.status, walletBalance: walletBalance(drv) });
      }
      if (p === '/api/admin/wallet-adjust') {
        const drv = db.drivers.find(x => x.id === b.driverId);
        const amount = Math.round(Number(b.amount) || 0);
        if (!drv) return send(req, res, 404, { error: E('ஓட்டுநர் கிடைக்கவில்லை', 'Driver not found') });
        if (!amount) return send(req, res, 400, { error: E('சரிசெய்யும் தொகை வேண்டும் (குறைக்க - போடுங்கள்)', 'Adjust amount required (use - for debit)') });
        walletTxn(drv, 'manual', amount, String(b.note || 'Admin manual adjust'));
        save(); tick();
        return send(req, res, 200, { ok: true, walletBalance: walletBalance(drv) });
      }
      if (p === '/api/admin/assign') {
        const bk = db.bookings.find(x => x.id === b.bookingId);
        const drv = db.drivers.find(x => x.id === b.driverId);
        if (!bk) return send(req, res, 404, { error: E('முன்பதிவு கிடைக்கவில்லை', 'Booking not found') });
        if (!['waiting', 'offered'].includes(bk.status)) return send(req, res, 400, { error: E('இந்த முன்பதிவில் ஓட்டுநரை அமர்த்த முடியாது', 'Booking ' + bk.status + ' — cannot assign') });
        if (!drv || drv.status !== 'approved') return send(req, res, 400, { error: E('ஓட்டுநருக்கு ஒப்புதல் இல்லை', 'Driver not approved') });
        if (driverBlocked(drv)) return send(req, res, 403, { error: E('ஓட்டுநர் பணப்பை இருப்பு 0 — நிரப்ப வேண்டும்', 'Driver wallet balance zero — recharge needed') });
        bk.driverId = b.driverId; bk.status = 'accepted'; bk.offerDriverId = null; setEmptyCharge(bk, drv); save();
        return send(req, res, 200, { ok: true });
      }
      if (p === '/api/admin/restart-dispatch') {
        const bk = db.bookings.find(x => x.id === b.bookingId);
        if (!bk) return send(req, res, 404, { error: E('முன்பதிவு கிடைக்கவில்லை — பக்கத்தைப் புதுப்பியுங்கள்', 'Booking not found — refresh the page') });
        if (!['waiting', 'offered'].includes(bk.status)) return send(req, res, 400, { error: E('இந்த முன்பதிவில் மீண்டும் தேட முடியாது', 'Booking ' + bk.status + ' — cannot restart dispatch') });
        bk.offeredTo = []; bk.radiusStage = 0; bk.offerDriverId = null; dispatch(bk); save(); return send(req, res, 200, { ok: true });
      }
      if (p === '/api/admin/delete-booking') {
        const i = db.bookings.findIndex(x => x.id === b.bookingId);
        if (i < 0) return send(req, res, 404, { error: E('முன்பதிவு கிடைக்கவில்லை — பக்கத்தைப் புதுப்பியுங்கள்', 'Booking not found — refresh the page') });
        const bk = db.bookings[i];
        if (bk.status === 'started') return send(req, res, 400, { error: E('பயணம் நடந்து கொண்டிருக்கிறது — முடிந்த பிறகு நீக்குங்கள்', 'Trip is in progress — delete after it ends') });
        // Refund any commission actually deducted from a driver wallet for
        // this booking (net of refunds already given — never double-refund).
        // Removing the booking also removes it from driver + customer views,
        // which are both built from db.bookings.
        let refunded = 0, refundDriver = null;
        for (const drv of db.drivers) {
          const hist = drv.walletHistory || [];
          const deducted = hist.filter(h => h.type === 'commission' && h.bookingId === bk.id).reduce((s, h) => s + Math.abs(h.amount || 0), 0);
          const already = hist.filter(h => h.type === 'commission_refund' && h.bookingId === bk.id).reduce((s, h) => s + Math.abs(h.amount || 0), 0);
          const due = Math.max(0, deducted - already);
          if (due > 0) {
            walletTxn(drv, 'commission_refund', due, 'Commission refund (booking deleted)', { bookingId: bk.id, pickup: bk.pickup, drop: bk.drop, customerName: bk.name, km: bk.bill?.km ?? null, fare: bk.bill?.total ?? null, commission: due });
            refunded += due; refundDriver = drv;
          }
        }
        // Legacy fallback: wallet-paid but no history entry survived.
        if (!refunded && bk.commissionVia === 'wallet' && bk.commissionPaid && bk.bill?.commission > 0) {
          const drv = db.drivers.find(x => x.id === bk.driverId);
          if (drv && !(drv.walletHistory || []).some(h => h.type === 'commission_refund' && h.bookingId === bk.id)) {
            walletTxn(drv, 'commission_refund', bk.bill.commission, 'Commission refund (booking deleted)', { bookingId: bk.id, pickup: bk.pickup, drop: bk.drop, customerName: bk.name, km: bk.bill.km, fare: bk.bill.total, commission: bk.bill.commission });
            refunded = bk.bill.commission; refundDriver = drv;
          }
        }
        // Undo the trip rating too, so the deleted trip leaves no trace.
        const drv = db.drivers.find(x => x.id === bk.driverId);
        if (drv && bk.rated && bk.rating) { drv.ratingSum = Math.max(0, (drv.ratingSum || 0) - bk.rating); drv.ratingCount = Math.max(0, (drv.ratingCount || 0) - 1); }
        db.bookings.splice(i, 1); save(); tick();
        return send(req, res, 200, { ok: true, refunded, walletBalance: refundDriver ? walletBalance(refundDriver) : null });
      }
      if (p === '/api/admin/settings') {
        const numKeys = ['first5Fare', 'rateUpto30', 'rate31to50', 'rate51to130', 'rateAbove130', 'waitingPerHour', 'dropRate', 'emptyRate', 'emptyFreeKm', 'commissionPct'];
        const next = { ...db.settings };
        for (const k of numKeys) if (k in b) {
          const v = Number(b[k]);
          if (b[k] === '' || b[k] == null || !Number.isFinite(v) || v < 0 || (k === 'commissionPct' && v > 100))
            return send(req, res, 400, { error: E('சரியான எண்ணைக் கொடுங்கள்', k + ': enter a valid number') + (k === 'commissionPct' ? ' (0-100)' : E(' (0 அல்லது அதற்கு மேல்)', ' (0 or more)')) });
          next[k] = v;
        }
        for (const k of ['upiId', 'sosPhone', 'whatsappPhone']) if (k in b) next[k] = String(b[k] || '').trim();
        next.whatsappPhone = String(next.whatsappPhone || '').replace(/\D/g, '').slice(-10); db.settings = next; save(); return send(req, res, 200, { settings: db.settings });
      }
    }
    return send(req, res, 404, { error: E('தெரியாத கோரிக்கை', 'Unknown request') });
  } catch (e) { console.error(e); return send(req, res, 500, { error: E('ஏதோ தவறு நடந்தது — மீண்டும் முயலுங்கள்', 'Something went wrong — please try again') }); }
});
server.listen(PORT, () => console.log('YT Cabs listening on', PORT));
module.exports = { fareFor, billFor, emptyChargeFor, normTripType, DROP_MIN_KM, server, verifyDriverDocs, verifyProofScreenshot, verifyPaymentScreenshot, supportFallback, liveAvailability, dailyAdFallback, DAILY_ADS, dailyOffer, todaysOffer, istDateKey, setDriverOnline, onlineStats };

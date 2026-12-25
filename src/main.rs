// YT Cabs — Rust rewrite of the Node standalone server (yt-cabs-standalone).
// Same data.json format (serde_json::Value: unknown fields are preserved),
// same API paths/shapes, same fare/offer/commission/wallet rules, scrypt
// password hashes and v2 HMAC session tokens compatible with the Node server.
// NOT deployed: live site stays on Node until owner approves cutover.
use base64::{engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD}, Engine};
use hmac::{Hmac, Mac};
use serde_json::{json, Map, Value};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

type HmacSha256 = Hmac<Sha256>;
const SESSION_MS: i64 = 180 * 86_400_000;
const DROP_MIN_KM: f64 = 50.0;
const MAX_BOOKING_RADIUS_KM: f64 = 50.0;
const RADII: [f64; 4] = [2.0, 5.0, 10.0, 50.0];
const OFFER_PCTS: [i64; 5] = [3, 5, 2, 4, 1];
const OFFER_THEMES: [&str; 7] = ["local city rides","airport trips","family trips","outstation trips","night rides","shopping trips","temple trips"];

fn now_ms() -> i64 { SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0) }
fn env_or(k: &str, d: &str) -> String { std::env::var(k).ok().filter(|v| !v.is_empty()).unwrap_or_else(|| d.to_string()) }

#[derive(Clone)]
struct Config {
    port: u16, admin_password: String, session_secret: String,
    gemini_key: String, gemini_model: String, gemini_text_model: String, gemini_base: String,
    groq_key: String, groq_model: String, groq_base: String,
    rzp_key_id: String, rzp_key_secret: String, rzp_webhook_secret: String, rzp_base: String,
    route_enabled: bool, test_offer_override: Option<i64>, public_dir: PathBuf,
}
impl Config {
    fn from_env() -> Self {
        let route = matches!(env_or("RAZORPAY_ROUTE_ENABLED","").to_lowercase().as_str(), "1"|"true");
        Config {
            port: env_or("PORT","3000").parse().unwrap_or(3000),
            admin_password: env_or("ADMIN_PASSWORD",""),
            session_secret: env_or("SESSION_SECRET","yt-cabs-rust-dev-secret-change-me"),
            gemini_key: env_or("GEMINI_API_KEY",""),
            gemini_model: env_or("GEMINI_MODEL","gemini-3.8-flash"),
            gemini_text_model: env_or("GEMINI_TEXT_MODEL","gemini-3.5-flash-lite"),
            gemini_base: env_or("GEMINI_API_BASE","https://generativelanguage.googleapis.com").trim_end_matches('/').into(),
            groq_key: env_or("GROQ_API_KEY",""),
            groq_model: env_or("GROQ_MODEL","openai/gpt-oss-120b"),
            groq_base: env_or("GROQ_API_BASE","https://api.groq.com/openai/v1").trim_end_matches('/').into(),
            rzp_key_id: env_or("RAZORPAY_KEY_ID",""),
            rzp_key_secret: env_or("RAZORPAY_KEY_SECRET",""),
            rzp_webhook_secret: env_or("RAZORPAY_WEBHOOK_SECRET",""),
            rzp_base: env_or("RAZORPAY_API_BASE","https://api.razorpay.com").trim_end_matches('/').into(),
            route_enabled: route,
            test_offer_override: if env_or("NODE_ENV","")=="test" { std::env::var("OFFER_PCT_OVERRIDE").ok().and_then(|v| v.parse().ok()) } else { None },
            public_dir: PathBuf::from(env_or("PUBLIC_DIR","public")),
        }
    }
    fn razorpay_enabled(&self) -> bool { !self.rzp_key_id.is_empty() && !self.rzp_key_secret.is_empty() }
    fn customer_pay_enabled(&self) -> bool { self.razorpay_enabled() && self.route_enabled }
}

struct App {
    cfg: Config, data_file: PathBuf, db: Mutex<Value>,
    support_hits: Mutex<HashMap<String, Vec<i64>>>,
    ad_cache: Mutex<HashMap<String, (Value, i64)>>,
    geo_cache: Mutex<HashMap<String, Option<Place>>>,
}

// ---------- Value helpers ----------
fn gs(v: &Value, k: &str) -> String { v.get(k).and_then(|x| x.as_str()).unwrap_or("").to_string() }
fn gn(v: &Value, k: &str) -> f64 { v.get(k).and_then(|x| x.as_f64()).unwrap_or(0.0) }
fn gi(v: &Value, k: &str) -> i64 { v.get(k).and_then(|x| x.as_i64()).unwrap_or_else(|| gn(v,k) as i64) }
fn gb(v: &Value, k: &str) -> bool { v.get(k).and_then(|x| x.as_bool()).unwrap_or(false) }
fn has(v: &Value, k: &str) -> bool { v.get(k).map(|x| !x.is_null()).unwrap_or(false) }
fn set(v: &mut Value, k: &str, val: Value) { if let Some(o) = v.as_object_mut() { o.insert(k.to_string(), val); } }
fn del(v: &mut Value, k: &str) { if let Some(o) = v.as_object_mut() { o.remove(k); } }
fn arr<'a>(db: &'a Value, k: &str) -> &'a Vec<Value> {
    static EMPTY: Vec<Value> = Vec::new();
    db.get(k).and_then(|x| x.as_array()).unwrap_or(&EMPTY)
}
fn arr_mut<'a>(db: &'a mut Value, k: &str) -> &'a mut Vec<Value> {
    if !db.get(k).map(|x| x.is_array()).unwrap_or(false) { set(db, k, json!([])); }
    db.get_mut(k).unwrap().as_array_mut().unwrap()
}
fn find_idx(list: &[Value], k: &str, val: &str) -> Option<usize> { list.iter().position(|x| gs(x,k)==val) }
fn num(v: f64) -> Value { if v == v.trunc() && v.abs() < 9e15 { json!(v as i64) } else { json!((v*100.0).round()/100.0) } }
fn round2(v: f64) -> f64 { (v*100.0).round()/100.0 }
fn digits(s: &str) -> String { s.chars().filter(|c| c.is_ascii_digit()).collect() }
fn last10(s: &str) -> String { let d = digits(s); d.chars().skip(d.len().saturating_sub(10)).collect() }

fn rand_bytes(n: usize) -> Vec<u8> {
    let mut buf = vec![0u8; n];
    if let Ok(mut f) = std::fs::File::open("/dev/urandom") { let _ = f.read_exact(&mut buf); }
    buf
}
fn hex(bytes: &[u8]) -> String { bytes.iter().map(|b| format!("{:02x}", b)).collect() }
fn uid() -> String { hex(&rand_bytes(8)) }
fn code10() -> String { hex(&rand_bytes(5)).to_uppercase() }
fn rand_pin() -> String { let b = rand_bytes(2); format!("{}", 1000 + ((b[0] as u32 * 256 + b[1] as u32) % 9000)) }
fn sha256_hex(s: &str) -> String { hex(&Sha256::digest(s.as_bytes())) }

// ---------- passwords (Node scryptSync compatible: N=16384,r=8,p=1,32) ----------
fn scrypt_hash(pass: &str, salt: &str) -> Option<Vec<u8>> {
    let params = scrypt::Params::new(14, 8, 1, 32).ok()?;
    let mut out = vec![0u8; 32];
    scrypt::scrypt(pass.as_bytes(), salt.as_bytes(), &params, &mut out).ok()?;
    Some(out)
}
fn hash_pass(p: &str) -> String {
    let salt = hex(&rand_bytes(16));
    format!("{}:{}", salt, hex(&scrypt_hash(p, &salt).unwrap_or_default()))
}
fn check_pass(p: &str, stored: &str) -> bool {
    let mut it = stored.splitn(2, ':');
    let (Some(salt), Some(h)) = (it.next(), it.next()) else { return false };
    match scrypt_hash(p, salt) { Some(out) => hex(&out) == h, None => false }
}

// ---------- sessions (v2 HMAC token, same format as Node) ----------
fn sign_tok(secret: &str, payload: &str) -> String {
    let mut mac = HmacSha256::new_from_slice(secret.as_bytes()).unwrap();
    mac.update(payload.as_bytes());
    URL_SAFE_NO_PAD.encode(mac.finalize().into_bytes())
}
fn new_session(cfg: &Config, role: &str, id: &str, name: &str, phone: &str) -> String {
    let payload = URL_SAFE_NO_PAD.encode(json!({"role":role,"id":id,"name":name,"phone":phone,
        "iat":now_ms(),"exp":now_ms()+SESSION_MS}).to_string());
    format!("v2.{}.{}", payload, sign_tok(&cfg.session_secret, &payload))
}
#[derive(Clone)]
struct Me { role: String, id: String, name: String, phone: String, exp: i64 }
fn parse_signed(cfg: &Config, t: &str) -> Option<Me> {
    let parts: Vec<&str> = t.split('.').collect();
    if parts.len() != 3 || parts[0] != "v2" { return None; }
    if sign_tok(&cfg.session_secret, parts[1]) != parts[2] { return None; }
    let raw = URL_SAFE_NO_PAD.decode(parts[1]).ok()?;
    let c: Value = serde_json::from_slice(&raw).ok()?;
    let me = Me { role: gs(&c,"role"), id: gs(&c,"id"), name: gs(&c,"name"), phone: gs(&c,"phone"), exp: gi(&c,"exp") };
    if me.role.is_empty() || me.id.is_empty() || me.exp <= now_ms() { None } else { Some(me) }
}

// ---------- dates / offer ----------
fn ist_days(ms: i64) -> i64 { (ms + 5*3600_000 + 1800_000).div_euclid(86_400_000) }
fn ist_date_key(ms: i64) -> String {
    // civil-from-days (Howard Hinnant algorithm)
    let z = ist_days(ms) + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe/1460 + doe/36524 - doe/146096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365*yoe + yoe/4 - yoe/100);
    let mp = (5*doy + 2)/153;
    let d = doy - (153*mp+2)/5 + 1;
    let m = if mp < 10 { mp+3 } else { mp-9 };
    let y = if m <= 2 { y+1 } else { y };
    format!("{:04}-{:02}-{:02}", y, m, d)
}
fn daily_offer(ms: i64) -> (i64, &'static str, String) {
    let day = ist_days(ms);
    (OFFER_PCTS[day.rem_euclid(5) as usize], OFFER_THEMES[day.rem_euclid(7) as usize], ist_date_key(ms))
}
fn todays_offer(cfg: &Config) -> (i64, &'static str, String) {
    let (pct, theme, date) = daily_offer(now_ms());
    (cfg.test_offer_override.map(|p| p.clamp(1,5)).unwrap_or(pct), theme, date)
}

// ---------- fare rules (Ponnuvel's rate card, identical to Node) ----------
fn norm_trip_type(t: &str) -> &'static str { if t=="drop" {"drop"} else {"round"} }
fn setting(s: &Value, k: &str, d: f64) -> f64 { s.get(k).and_then(|x| x.as_f64()).unwrap_or(d) }
fn fare_for(km: f64, s: &Value, trip_type: &str) -> i64 {
    if norm_trip_type(trip_type)=="drop" { return (km * setting(s,"dropRate",14.0)).round() as i64; }
    if km <= 5.0 { return setting(s,"first5Fare",100.0).round() as i64; }
    let rate = if km<=30.0 { setting(s,"rateUpto30",30.0) } else if km<=50.0 { setting(s,"rate31to50",20.0) }
        else if km<=130.0 { setting(s,"rate51to130",15.0) } else { setting(s,"rateAbove130",13.0) };
    (km * rate).round() as i64
}
fn empty_charge_for(empty_km: f64, s: &Value) -> Value {
    let km = empty_km.max(0.0);
    let free = setting(s,"emptyFreeKm",2.0);
    let charge_km = (km - free).max(0.0);
    let rate = setting(s,"emptyRate",10.0);
    json!({"emptyKm":round2(km),"emptyFreeKm":num(free),"emptyChargeKm":round2(charge_km),
           "emptyRate":num(rate),"emptyCharge":(charge_km*rate).round() as i64})
}
fn bill_for(km: f64, waiting_hrs: f64, toll: f64, parking: f64, s: &Value, trip_type: &str, empty_km: f64, offer_pct: f64) -> Value {
    let tt = norm_trip_type(trip_type);
    let distance_fare = fare_for(km, s, tt);
    let free_hrs = if tt=="round" && km > 50.0 { 1.0 } else { 0.0 };
    let waiting_charge = (waiting_hrs - free_hrs).max(0.0) * setting(s,"waitingPerHour",100.0);
    let empty = empty_charge_for(empty_km, s);
    let base = distance_fare as f64 + waiting_charge;
    let pct = offer_pct.clamp(0.0, 5.0);
    let discount = if km > 5.0 { (base * pct / 100.0).round() as i64 } else { 0 };
    let total = base - discount as f64 + gn(&empty,"emptyCharge") + toll + parking;
    let commission_pct = if km > 5.0 { (setting(s,"commissionPct",5.0) - pct).max(0.0) } else { 0.0 };
    let commission = if km > 5.0 { (base * commission_pct / 100.0).round() as i64 } else { 0 };
    let mut bill = json!({"km":num(km),"tripType":tt,"distanceFare":distance_fare,"waitingHrs":num(waiting_hrs),
        "waitingCharge":num(waiting_charge),"toll":num(toll),"parking":num(parking),
        "offerPct":num(pct),"discount":discount,"total":num(total),"commission":commission,
        "commissionPct":num(commission_pct),"commissionBase":num(base)});
    if let (Some(b), Some(e)) = (bill.as_object_mut(), empty.as_object()) {
        for (k,v) in e { b.insert(k.clone(), v.clone()); }
    }
    bill
}
fn haversine(a: f64, b: f64, c: f64, d: f64) -> f64 {
    let rad = |x: f64| x * std::f64::consts::PI / 180.0;
    let h = (rad(c-a)/2.0).sin().powi(2) + rad(a).cos()*rad(c).cos()*(rad(d-b)/2.0).sin().powi(2);
    2.0 * 6371.0 * h.sqrt().asin()
}

// ---------- data file (same data.json; atomic save; pre-rust backup once) ----------
fn default_settings() -> Value {
    json!({"first5Fare":100,"rateUpto30":30,"rate31to50":20,"rate51to130":15,"rateAbove130":13,
        "waitingPerHour":100,"commissionPct":5,"dropRate":14,"emptyRate":10,"emptyFreeKm":2,
        "upiId":"","sosPhone":"","whatsappPhone":""})
}
fn load_db(path: &Path) -> Value {
    let existed = path.exists();
    let mut db: Value = std::fs::read_to_string(path).ok()
        .and_then(|t| serde_json::from_str(&t).ok())
        .unwrap_or_else(|| json!({"settings":default_settings(),"customers":[],"drivers":[],
            "bookings":[],"sessions":[],"recharges":[],"devices":[],"payments":[]}));
    if existed {
        // Safety: one-time backup of the Node-era data before Rust first writes.
        let bak = path.with_extension("json.pre-rust.bak");
        if !bak.exists() { let _ = std::fs::copy(path, &bak); }
    }
    let mut settings = default_settings();
    if let (Some(dst), Some(src)) = (settings.as_object_mut(), db.get("settings").and_then(|x| x.as_object())) {
        for (k,v) in src { dst.insert(k.clone(), v.clone()); }
    }
    set(&mut db, "settings", settings);
    for k in ["customers","drivers","bookings","recharges","devices","payments"] { arr_mut(&mut db, k); }
    let now = now_ms();
    let sessions: Vec<Value> = arr(&db,"sessions").iter().filter(|s| gi(s,"exp") > now).cloned().collect();
    set(&mut db, "sessions", Value::Array(sessions));
    if !db.get("security").map(|x| x.is_object()).unwrap_or(false) {
        set(&mut db, "security", json!({"events":[],"blocks":[],"fails":{}}));
    }
    for d in arr_mut(&mut db, "drivers").iter_mut() {
        if d.get("walletBalance").and_then(|x| x.as_f64()).is_none() { set(d,"walletBalance",json!(0)); }
        if !d.get("walletHistory").map(|x| x.is_array()).unwrap_or(false) { set(d,"walletHistory",json!([])); }
        ensure_online_fields(d);
    }
    db
}
fn save_db(path: &Path, db: &Value) {
    if let Some(parent) = path.parent() { let _ = std::fs::create_dir_all(parent); }
    let tmp = path.with_extension("json.tmp");
    if std::fs::write(&tmp, db.to_string()).is_ok() { let _ = std::fs::rename(&tmp, path); }
}
impl App {
    fn save(&self, db: &Value) { save_db(&self.data_file, db); }
}

// ---------- driver online duration ----------
fn ensure_online_fields(d: &mut Value) {
    for k in ["onlineByDay","onlineSessionsByDay"] {
        if !d.get(k).map(|x| x.is_object()).unwrap_or(false) { set(d,k,json!({})); }
    }
    for k in ["totalOnlineMs","onlineSessionCount"] {
        if d.get(k).and_then(|x| x.as_f64()).is_none() { set(d,k,json!(0)); }
    }
    if !has(d,"onlineSince") && d.get("onlineSince").is_none() { set(d,"onlineSince",Value::Null); }
    if d.get("lastOnlineAt").is_none() { set(d,"lastOnlineAt",Value::Null); }
}
fn add_online_span(d: &mut Value, start: i64, end: i64) {
    ensure_online_fields(d);
    let mut t = start.min(end);
    while t < end {
        let day = ist_date_key(t);
        let next_midnight = (ist_days(t)+1)*86_400_000 - (5*3600_000+1800_000);
        let seg_end = end.min(next_midnight);
        let cur = d.get("onlineByDay").and_then(|x| x.get(&day)).and_then(|x| x.as_i64()).unwrap_or(0);
        if let Some(m) = d.get_mut("onlineByDay").and_then(|x| x.as_object_mut()) {
            m.insert(day, json!(cur + (seg_end - t)));
        }
        t = seg_end;
    }
    let total = gi(d,"totalOnlineMs") + (end-start).max(0);
    set(d,"totalOnlineMs",json!(total));
}
fn set_driver_online(d: &mut Value, on: bool) {
    ensure_online_fields(d);
    let now = now_ms();
    if on {
        if !gb(d,"online") {
            set(d,"online",json!(true)); set(d,"onlineSince",json!(now)); set(d,"lastOnlineAt",json!(now));
            let c = gi(d,"onlineSessionCount")+1; set(d,"onlineSessionCount",json!(c));
            let day = ist_date_key(now);
            let cur = d.get("onlineSessionsByDay").and_then(|x| x.get(&day)).and_then(|x| x.as_i64()).unwrap_or(0);
            if let Some(m) = d.get_mut("onlineSessionsByDay").and_then(|x| x.as_object_mut()) { m.insert(day, json!(cur+1)); }
        } else if !has(d,"onlineSince") {
            let since = if gi(d,"locAt")>0 { gi(d,"locAt") } else { now };
            set(d,"onlineSince",json!(since));
            if !has(d,"lastOnlineAt") { set(d,"lastOnlineAt",json!(since)); }
        }
    } else {
        if gb(d,"online") && has(d,"onlineSince") { let s = gi(d,"onlineSince"); add_online_span(d, s, now); }
        if gb(d,"online") { set(d,"lastOnlineAt",json!(now)); set(d,"lastOfflineAt",json!(now)); }
        set(d,"online",json!(false)); set(d,"onlineSince",Value::Null);
    }
}
fn online_stats(d: &Value) -> Value {
    let now = now_ms();
    let since: Option<i64> = if gb(d,"online") {
        if has(d,"onlineSince") { Some(gi(d,"onlineSince")) }
        else if gi(d,"locAt")>0 { Some(gi(d,"locAt")) } else { None }
    } else { None };
    let current = since.map(|s| (now-s).max(0)).unwrap_or(0);
    let today = ist_date_key(now);
    let today_start = ist_days(now)*86_400_000 - (5*3600_000+1800_000);
    let current_today = since.map(|s| (now - s.max(today_start)).max(0)).unwrap_or(0);
    let by_day = d.get("onlineByDay").and_then(|x| x.get(&today)).and_then(|x| x.as_i64()).unwrap_or(0);
    json!({"onlineSince":since,"currentOnlineMs":current,"todayOnlineMs":by_day+current_today,
        "totalOnlineMs":gi(d,"totalOnlineMs")+current,
        "sessionsToday":d.get("onlineSessionsByDay").and_then(|x| x.get(&today)).and_then(|x| x.as_i64()).unwrap_or(0),
        "sessionsTotal":gi(d,"onlineSessionCount"),
        "lastOnlineAt":if gb(d,"online") { d.get("lastOnlineAt").cloned().unwrap_or(Value::Null) }
                       else { d.get("lastOnlineAt").cloned().unwrap_or(Value::Null) },
        "lastOfflineAt":d.get("lastOfflineAt").cloned().unwrap_or(Value::Null)})
}

// ---------- wallet / dispatch ----------
fn wallet_balance(d: &Value) -> f64 { gn(d,"walletBalance") }
fn driver_blocked(d: &Value) -> bool { wallet_balance(d) <= 0.0 }
fn wallet_txn(d: &mut Value, typ: &str, amount: f64, note: &str, extra: Value) -> Value {
    let bal = wallet_balance(d) + amount;
    set(d,"walletBalance",num(bal));
    let mut entry = json!({"id":uid(),"type":typ,"amount":num(amount),"balanceAfter":num(bal),
        "note":note,"at":now_ms()});
    if let (Some(e), Some(x)) = (entry.as_object_mut(), extra.as_object()) {
        for (k,v) in x { e.insert(k.clone(), v.clone()); }
    }
    arr_mut(d,"walletHistory").push(entry.clone());
    entry
}
fn wallet_history_view(db: &Value, d: &Value, limit: usize) -> Value {
    let hist = arr(d,"walletHistory");
    let start = hist.len().saturating_sub(limit);
    let mut out: Vec<Value> = Vec::new();
    for h in hist[start..].iter().rev() {
        let mut v = h.clone();
        if gs(h,"type")=="commission" && has(h,"bookingId") {
            if let Some(bk) = arr(db,"bookings").iter().find(|x| gs(x,"id")==gs(h,"bookingId")) {
                for (vk,bk_k) in [("pickup","pickup"),("drop","drop")] {
                    if !has(&v,vk) { set(&mut v,vk,bk.get(bk_k).cloned().unwrap_or(Value::Null)); }
                }
                if !has(&v,"customerName") { set(&mut v,"customerName",json!(gs(bk,"name"))); }
                if let Some(bill) = bk.get("bill") {
                    for k in ["km","distanceFare","waitingCharge","commissionBase","commissionPct","offerPct","discount"] {
                        if !has(&v,k) { if let Some(x)=bill.get(k) { set(&mut v,k,x.clone()); } }
                    }
                    if !has(&v,"fare") { if let Some(x)=bill.get("total") { set(&mut v,"fare",x.clone()); } }
                    if !has(&v,"commission") { set(&mut v,"commission",num(gn(h,"amount").abs())); }
                }
            }
        }
        out.push(v);
    }
    Value::Array(out)
}
fn txn_already_used(db: &Value, txn: &str, except_recharge: &str) -> bool {
    if txn.is_empty() { return false; }
    arr(db,"bookings").iter().any(|x| gs(x,"txnId")==txn
        || x.get("proofAi").and_then(|p| p.get("extracted")).map(|e| gs(e,"txnId")==txn).unwrap_or(false))
    || arr(db,"recharges").iter().any(|x| gs(x,"id")!=except_recharge && (gs(x,"txnId")==txn
        || x.get("ai").and_then(|p| p.get("extracted")).map(|e| gs(e,"txnId")==txn).unwrap_or(false)))
}
fn eligible_drivers(db: &Value, pickup: Option<(f64,f64)>) -> Vec<(usize,f64)> {
    let now = now_ms();
    let mut pool: Vec<(usize,f64)> = Vec::new();
    for (i,d) in arr(db,"drivers").iter().enumerate() {
        if gs(d,"status")!="approved" || !gb(d,"online") || !has(d,"lat") { continue; }
        if now - gi(d,"locAt") >= 90_000 || driver_blocked(d) { continue; }
        let on_trip = arr(db,"bookings").iter().any(|x| gs(x,"driverId")==gs(d,"id")
            && ["accepted","reached","odo_saved","started"].contains(&gs(x,"status").as_str()));
        if on_trip { continue; }
        let dist = pickup.map(|(la,ln)| haversine(la,ln,gn(d,"lat"),gn(d,"lng"))).unwrap_or(0.0);
        pool.push((i,dist));
    }
    pool.sort_by(|a,b| a.1.partial_cmp(&b.1).unwrap_or(std::cmp::Ordering::Equal));
    pool
}
fn dispatch(db: &mut Value, bk_id: &str) {
    let Some(bi) = find_idx(arr(db,"bookings"),"id",bk_id) else { return };
    let status = gs(&arr(db,"bookings")[bi],"status");
    if status!="waiting" && status!="offered" { return; }
    let pickup = if has(&arr(db,"bookings")[bi],"pickupLat") {
        Some((gn(&arr(db,"bookings")[bi],"pickupLat"), gn(&arr(db,"bookings")[bi],"pickupLng")))
    } else { None };
    let offered: Vec<String> = arr(&arr(db,"bookings")[bi],"offeredTo").iter()
        .filter_map(|x| x.as_str().map(|s| s.to_string())).collect();
    let pool: Vec<(usize,f64)> = eligible_drivers(db,pickup).into_iter()
        .filter(|(_,dist)| pickup.is_none() || *dist <= MAX_BOOKING_RADIUS_KM).collect();
    for (stage,radius) in RADII.iter().enumerate() {
        if let Some((di,dist)) = pool.iter().find(|(di,dist)| {
            *dist <= *radius && !offered.contains(&gs(&arr(db,"drivers")[*di],"id"))
        }) {
            let driver_id = gs(&arr(db,"drivers")[*di],"id");
            let settings = db.get("settings").cloned().unwrap_or_else(default_settings);
            let empty = empty_charge_for(*dist,&settings);
            let bk = &mut arr_mut(db,"bookings")[bi];
            set(bk,"status",json!("offered")); set(bk,"offerDriverId",json!(driver_id.clone()));
            set(bk,"offerDistKm",json!(round2(*dist)));
            set(bk,"etaMin",json!(((dist/30.0*60.0).round() as i64).max(1)));
            set(bk,"offerEmptyKm",empty.get("emptyKm").cloned().unwrap_or(json!(0)));
            set(bk,"offerEmptyCharge",empty.get("emptyCharge").cloned().unwrap_or(json!(0)));
            set(bk,"offerExpires",json!(now_ms()+30_000));
            set(bk,"radiusStage",json!(stage));
            arr_mut(bk,"offeredTo").push(json!(driver_id));
            return;
        }
    }
    let bk = &mut arr_mut(db,"bookings")[bi];
    set(bk,"status",json!("waiting")); set(bk,"offerDriverId",Value::Null);
    set(bk,"offerExpires",Value::Null); set(bk,"radiusStage",json!(RADII.len()));
}
fn tick(db: &mut Value) {
    let now = now_ms();
    let ids: Vec<String> = arr(db,"bookings").iter().filter(|b| {
        (gs(b,"status")=="offered" && gi(b,"offerExpires")>0 && now>gi(b,"offerExpires"))
        || gs(b,"status")=="waiting"
    }).map(|b| gs(b,"id")).collect();
    for id in ids {
        if let Some(bi) = find_idx(arr(db,"bookings"),"id",&id) {
            if gs(&arr(db,"bookings")[bi],"status")=="offered" {
                set(&mut arr_mut(db,"bookings")[bi],"offerDriverId",Value::Null);
            }
        }
        dispatch(db,&id);
    }
}
fn set_empty_charge(db: &mut Value, bk_id: &str, driver_id: &str) {
    let drv = arr(db,"drivers").iter().find(|d| gs(d,"id")==driver_id).cloned();
    let Some(bi) = find_idx(arr(db,"bookings"),"id",bk_id) else { return };
    let bk = &arr(db,"bookings")[bi];
    let km = match (&drv, has(bk,"pickupLat")) {
        (Some(d), true) if has(d,"lat") => haversine(gn(bk,"pickupLat"),gn(bk,"pickupLng"),gn(d,"lat"),gn(d,"lng")),
        _ => 0.0,
    };
    let settings = db.get("settings").cloned().unwrap_or_else(default_settings);
    let empty = empty_charge_for(km,&settings);
    let bk = &mut arr_mut(db,"bookings")[bi];
    if let (Some(b),Some(e)) = (bk.as_object_mut(), empty.as_object()) {
        for (k,v) in e { b.insert(k.clone(), v.clone()); }
    }
}

// ---------- AI Security Guard + devices ----------
fn sec_log(db: &mut Value, typ: &str, severity: &str, key: &str, detail: &str) {
    let now = now_ms();
    if !db.get("security").map(|x| x.is_object()).unwrap_or(false) {
        set(db,"security",json!({"events":[],"blocks":[],"fails":{}}));
    }
    let sec = db.get_mut("security").unwrap();
    if !sec.get("events").map(|x| x.is_array()).unwrap_or(false) { set(sec,"events",json!([])); }
    let events = arr_mut(sec,"events");
    if let Some(recent) = events.iter_mut().find(|e| gs(e,"type")==typ && gs(e,"key")==key && now-gi(e,"at")<600_000) {
        let c = gi(recent,"count")+1; set(recent,"count",json!(c));
        set(recent,"at",json!(now)); set(recent,"detail",json!(detail.chars().take(300).collect::<String>()));
    } else {
        events.push(json!({"id":uid(),"type":typ,"severity":severity,
            "key":key.chars().take(80).collect::<String>(),
            "detail":detail.chars().take(300).collect::<String>(),"at":now,"count":1}));
    }
    let len = events.len();
    if len > 500 { events.drain(0..len-500); }
}
fn sec_block(db: &mut Value, kind: &str, key: &str, minutes: i64, reason: &str) {
    let until = if minutes>0 { now_ms()+minutes*60_000 } else { 0 };
    if !db.get("security").map(|x| x.is_object()).unwrap_or(false) {
        set(db,"security",json!({"events":[],"blocks":[],"fails":{}}));
    }
    {
        let sec = db.get_mut("security").unwrap();
        if !sec.get("blocks").map(|x| x.is_array()).unwrap_or(false) { set(sec,"blocks",json!([])); }
        let blocks = arr_mut(sec,"blocks");
        if let Some(ex) = blocks.iter_mut().find(|x| gs(x,"kind")==kind && gs(x,"key")==key) {
            set(ex,"until",json!(until)); set(ex,"reason",json!(reason)); set(ex,"at",json!(now_ms()));
        } else {
            blocks.push(json!({"id":uid(),"kind":kind,"key":key.chars().take(80).collect::<String>(),
                "until":until,"reason":reason,"at":now_ms()}));
        }
    }
    let suffix = if minutes>0 { format!(" ({} min)",minutes) } else { " (Admin unblock வரை)".into() };
    sec_log(db,"auto_block","high",&format!("{}:{}",kind,key),&format!("{}{}",reason,suffix));
}
fn sec_blocked(db: &Value, kind: &str, key: &str) -> bool {
    let now = now_ms();
    db.get("security").map(|sec| arr(sec,"blocks").iter().any(|x|
        gs(x,"kind")==kind && gs(x,"key")==key && (gi(x,"until")==0 || gi(x,"until")>now))).unwrap_or(false)
}
fn login_failed(db: &mut Value, ip: &str, who: &str, label: &str) {
    let now = now_ms();
    for k in [who.to_string(), format!("ip:{}",ip)] {
        let mut fails: Vec<i64> = db.get("security").and_then(|s| s.get("fails"))
            .and_then(|f| f.get(&k)).and_then(|x| x.as_array())
            .map(|a| a.iter().filter_map(|x| x.as_i64()).filter(|x| now-x<600_000).collect())
            .unwrap_or_default();
        fails.push(now);
        let count = fails.len();
        if !db.get("security").map(|x| x.is_object()).unwrap_or(false) {
            set(db,"security",json!({"events":[],"blocks":[],"fails":{}}));
        }
        {
            let sec = db.get_mut("security").unwrap();
            if !sec.get("fails").map(|x| x.is_object()).unwrap_or(false) { set(sec,"fails",json!({})); }
            if let Some(f) = sec.get_mut("fails").and_then(|x| x.as_object_mut()) {
                f.insert(k.clone(), json!(if count>=10 { Vec::<i64>::new() } else { fails }));
            }
        }
        if count==5 { sec_log(db,"brute_login","medium",&k,&format!("{}: 5 failed logins in 10 min",label)); }
        if count>=10 { sec_block(db,"login",&k,30,&format!("{}: brute-force login (10+ failures)",label)); }
    }
}
fn login_succeeded(db: &mut Value, who: &str) {
    if let Some(f) = db.get_mut("security").and_then(|s| s.get_mut("fails")).and_then(|x| x.as_object_mut()) {
        f.remove(who);
    }
}
fn security_stats(db: &Value) -> Value {
    let now = now_ms(); let today = ist_date_key(now);
    let sec = db.get("security").cloned().unwrap_or_else(|| json!({"events":[],"blocks":[]}));
    let events = arr(&sec,"events");
    let mut by_type: HashMap<String,i64> = HashMap::new();
    for e in events { *by_type.entry(gs(e,"type")).or_default() += gi(e,"count").max(1); }
    let mut types: Vec<Value> = by_type.into_iter().map(|(t,c)| json!({"type":t,"count":c})).collect();
    types.sort_by(|a,b| gi(b,"count").cmp(&gi(a,"count")));
    let blocks: Vec<Value> = arr(&sec,"blocks").iter()
        .filter(|x| gi(x,"until")==0 || gi(x,"until")>now).rev().cloned().collect();
    json!({"todayEvents":events.iter().filter(|e| ist_date_key(gi(e,"at"))==today).count(),
        "highToday":events.iter().filter(|e| gs(e,"severity")=="high" && ist_date_key(gi(e,"at"))==today).count(),
        "activeBlocks":blocks.len(),"byType":types,
        "events":events.iter().rev().take(100).cloned().collect::<Vec<_>>(),"blocks":blocks})
}
fn clean_str(v: &Value, k: &str, n: usize) -> String {
    gs(v,k).chars().filter(|c| !c.is_control() && *c!='<' && *c!='>').collect::<String>()
        .trim().chars().take(n).collect()
}
fn record_device_ping(db: &mut Value, b: &Value) -> Option<String> {
    let flavor = gs(b,"flavor");
    if !["driver","customer","web"].contains(&flavor.as_str()) { return None; }
    let install_id = gs(b,"installId").trim().to_string();
    if install_id.len()<8 || install_id.len()>128 { return None; }
    let key = sha256_hex(&format!("{}:{}",flavor,install_id))[..24].to_string();
    let now = now_ms(); let day = ist_date_key(now);
    let idx = match find_idx(arr(db,"devices"),"key",&key) {
        Some(i) => i,
        None => { arr_mut(db,"devices").push(json!({"key":key,"flavor":flavor,"firstSeen":now,
            "lastSeen":now,"opens":0,"activeDays":[],"versionCode":0,"versionName":"","model":"",
            "platform":"","userName":"","userPhone":"","userRole":"","linkedAt":null}));
            arr(db,"devices").len()-1 }
    };
    // security signals first (need db-level logging)
    let model = clean_str(b,"model",80);
    if b.get("signatureOk").and_then(|x| x.as_bool())==Some(false) {
        sec_log(db,"tamper_signature","high",&key,&format!("Tampered APK signature ({}, {})",
            gs(b,"flavor"), if model.is_empty() {"unknown model".into()} else {model.clone()}));
        sec_block(db,"device",&key,0,"Tampered APK signature");
        set(&mut arr_mut(db,"devices")[idx],"securityBlocked",json!(true));
    }
    if gb(b,"rooted") || gb(b,"debuggable") {
        set(&mut arr_mut(db,"devices")[idx],"rooted",json!(true));
        sec_log(db,"rooted_debug","medium",&key,&format!("Rooted/debugged device ({}, {})",
            gs(b,"flavor"), if model.is_empty() {"unknown model".into()} else {model.clone()}));
    }
    let user_name = clean_str(b,"userName",80);
    let user_phone: String = clean_str(b,"userPhone",20).chars().filter(|c| c.is_ascii_digit()||*c=='+').collect();
    let user_role = if ["driver","customer","admin"].contains(&gs(b,"userRole").as_str()) { gs(b,"userRole") } else { String::new() };
    let mut dup_log: Option<String> = None;
    {
        let d = &mut arr_mut(db,"devices")[idx];
        set(d,"lastSeen",json!(now));
        let opens = gi(d,"opens")+1; set(d,"opens",json!(opens));
        if !arr(d,"activeDays").iter().any(|x| x.as_str()==Some(&day)) {
            arr_mut(d,"activeDays").push(json!(day));
            let len = arr(d,"activeDays").len();
            if len>90 { arr_mut(d,"activeDays").drain(0..len-90); }
        }
        let vc = gn(b,"versionCode").round() as i64;
        if vc>0 { set(d,"versionCode",json!(vc)); }
        for (k,n) in [("versionName",20),("model",80),("platform",80)] {
            let v = clean_str(b,k,n);
            if !v.is_empty() { set(d,k,json!(v)); }
        }
        if !user_name.is_empty() || !user_phone.is_empty() {
            if !user_phone.is_empty() && !arr(d,"phonesSeen").iter().any(|x| x.as_str()==Some(&user_phone)) {
                arr_mut(d,"phonesSeen").push(json!(user_phone.clone()));
                let len = arr(d,"phonesSeen").len();
                if len>10 { arr_mut(d,"phonesSeen").drain(0..len-10); }
                if len>2 { dup_log = Some(format!("One device used by {} different numbers",len)); }
            }
            if gs(d,"userName")!=user_name || gs(d,"userPhone")!=user_phone || gs(d,"userRole")!=user_role {
                set(d,"linkedAt",json!(now));
            }
            if !user_name.is_empty() { set(d,"userName",json!(user_name)); }
            if !user_phone.is_empty() { set(d,"userPhone",json!(user_phone)); }
            if !user_role.is_empty() { set(d,"userRole",json!(user_role)); }
        }
    }
    if let Some(detail) = dup_log { sec_log(db,"duplicate_device","medium",&key,&detail); }
    if arr(db,"devices").len() > 5000 {
        let mut devs = arr(db,"devices").clone();
        devs.sort_by(|a,c| gi(c,"lastSeen").cmp(&gi(a,"lastSeen")));
        devs.truncate(5000);
        set(db,"devices",Value::Array(devs));
    }
    Some(key)
}
fn device_stats(db: &Value) -> Value {
    let all = arr(db,"devices"); let today = ist_date_key(now_ms());
    let by = |f:&str| all.iter().filter(|d| gs(d,"flavor")==f).count();
    let active_on = |day:&str| all.iter().filter(|d| arr(d,"activeDays").iter().any(|x| x.as_str()==Some(day))).count();
    let mut versions: HashMap<String,i64> = HashMap::new();
    for d in all {
        let k = format!("{}|{}|{}",gs(d,"flavor"),
            if gs(d,"versionName").is_empty() {"?".into()} else {gs(d,"versionName")},gi(d,"versionCode"));
        *versions.entry(k).or_default() += 1;
    }
    let mut vlist: Vec<Value> = versions.into_iter().map(|(k,count)| {
        let p: Vec<&str> = k.split('|').collect();
        json!({"flavor":p[0],"versionName":p[1],"versionCode":p[2].parse::<i64>().unwrap_or(0),"count":count})
    }).collect();
    vlist.sort_by(|a,b| gi(b,"count").cmp(&gi(a,"count")));
    let last7: Vec<Value> = (0..7).rev().map(|i| {
        let day = ist_date_key(now_ms()-i*86_400_000);
        json!({"day":day,"active":active_on(&day)})
    }).collect();
    let mut sorted = all.clone();
    sorted.sort_by(|a,c| gi(c,"lastSeen").cmp(&gi(a,"lastSeen")));
    json!({"total":all.len(),"driver":by("driver"),"customer":by("customer"),"web":by("web"),
        "known":all.iter().filter(|d| !gs(d,"userName").is_empty()||!gs(d,"userPhone").is_empty()).count(),
        "unknown":all.iter().filter(|d| gs(d,"userName").is_empty()&&gs(d,"userPhone").is_empty()).count(),
        "todayActive":active_on(&today),
        "todayDriver":all.iter().filter(|d| gs(d,"flavor")=="driver"&&arr(d,"activeDays").iter().any(|x| x.as_str()==Some(&today))).count(),
        "todayCustomer":all.iter().filter(|d| gs(d,"flavor")=="customer"&&arr(d,"activeDays").iter().any(|x| x.as_str()==Some(&today))).count(),
        "todayWeb":all.iter().filter(|d| gs(d,"flavor")=="web"&&arr(d,"activeDays").iter().any(|x| x.as_str()==Some(&today))).count(),
        "totalOpens":all.iter().map(|d| gi(d,"opens")).sum::<i64>(),
        "versions":vlist,"last7":last7,
        "devices":sorted.iter().take(200).map(|d| json!({"flavor":gs(d,"flavor"),"model":gs(d,"model"),
            "platform":gs(d,"platform"),"versionName":gs(d,"versionName"),"versionCode":gi(d,"versionCode"),
            "firstSeen":gi(d,"firstSeen"),"lastSeen":gi(d,"lastSeen"),"opens":gi(d,"opens"),
            "userName":gs(d,"userName"),"userPhone":gs(d,"userPhone"),"userRole":gs(d,"userRole")})).collect::<Vec<_>>()})
}

// ---------- views (never leak passwords / rate card to customers) ----------
fn pub_driver(d: &Value) -> Value {
    json!({"id":gs(d,"id"),"name":gs(d,"name"),"phone":gs(d,"phone"),
        "photo":d.get("photo").cloned().unwrap_or(json!("")),"vehicleNo":gs(d,"vehicleNo"),
        "carModel":gs(d,"carModel"),"carType":gs(d,"carType"),"status":gs(d,"status"),
        "online":gb(d,"online"),"lat":d.get("lat").cloned().unwrap_or(Value::Null),
        "lng":d.get("lng").cloned().unwrap_or(Value::Null),"locAt":gi(d,"locAt"),
        "rating":if gi(d,"ratingCount")>0 { json!((gn(d,"ratingSum")/gn(d,"ratingCount")*10.0).round()/10.0) } else { Value::Null },
        "ratingCount":gi(d,"ratingCount"),"blocked":driver_blocked(d)})
}
fn payout_view(d: &Value) -> Value {
    match d.get("payout") {
        Some(p) => json!({"linked":!gs(p,"linkedAccountId").is_empty(),"status":gs(p,"status"),
            "bankLast4":gs(p,"bankLast4"),"ifsc":gs(p,"ifsc"),"beneficiaryName":gs(p,"beneficiaryName"),
            "updatedAt":p.get("updatedAt").cloned().unwrap_or(Value::Null)}),
        None => json!({"linked":false,"status":"","bankLast4":"","ifsc":"","beneficiaryName":"","updatedAt":null}),
    }
}
fn driver_can_receive_online(d: Option<&Value>) -> bool {
    d.map(|d| {
        let p = d.get("payout");
        p.map(|p| !gs(p,"linkedAccountId").is_empty()
            && ["created","activated","active"].contains(&gs(p,"status").to_lowercase().as_str())
            || (!gs(p,"linkedAccountId").is_empty() && gs(p,"status").is_empty())).unwrap_or(false)
    }).unwrap_or(false)
}
fn admin_driver(db: &Value, d: &Value) -> Value {
    let mut v = pub_driver(d);
    if let (Some(o),Some(s)) = (v.as_object_mut(), online_stats(d).as_object()) {
        for (k,val) in s { o.insert(k.clone(), val.clone()); }
    }
    set(&mut v,"docs",d.get("docs").cloned().unwrap_or(json!({})));
    set(&mut v,"aiDocs",d.get("aiDocs").cloned().unwrap_or(Value::Null));
    set(&mut v,"profileUpdatedAt",d.get("profileUpdatedAt").cloned().unwrap_or(Value::Null));
    set(&mut v,"walletBalance",num(wallet_balance(d)));
    set(&mut v,"walletHistory",wallet_history_view(db,d,200));
    set(&mut v,"payout",payout_view(d));
    v
}
fn booking_view(app: &App, db: &mut Value, bk_id: &str, role: &str) -> Value {
    let Some(bi) = find_idx(arr(db,"bookings"),"id",bk_id) else { return Value::Null };
    let status = gs(&arr(db,"bookings")[bi],"status");
    if !has(&arr(db,"bookings")[bi],"startPin") && ["accepted","reached","odo_saved"].contains(&status.as_str()) {
        let pin = rand_pin();
        set(&mut arr_mut(db,"bookings")[bi],"startPin",json!(pin));
        app.save(db);
    }
    let b = arr(db,"bookings")[bi].clone();
    let mut v = b.clone();
    set(&mut v,"tripType",json!(norm_trip_type(&gs(&b,"tripType"))));
    if !(role=="customer" && ["accepted","reached","odo_saved"].contains(&status.as_str())) { del(&mut v,"startPin"); }
    let drv_id = if has(&b,"driverId") { gs(&b,"driverId") } else { gs(&b,"offerDriverId") };
    let drv = arr(db,"drivers").iter().find(|d| gs(d,"id")==drv_id).cloned();
    set(&mut v,"driver",drv.as_ref().map(|d| pub_driver(d)).unwrap_or(Value::Null));
    if role=="customer" {
        del(&mut v,"offeredTo");
        if let Some(bill) = v.get_mut("bill") {
            del(bill,"commission"); del(bill,"commissionPct"); del(bill,"commissionBase");
        }
        for k in ["commissionPaid","startOdoAi","endOdoAi","startOdoAiAttempts","endOdoAiAttempts",
                  "proofImg","txnId","proofAi","commissionVia","walletBalanceAfter"] { del(&mut v,k); }
        let op = b.get("onlinePayment");
        let paid = op.map(|o| gs(o,"status")=="paid").unwrap_or(false);
        set(&mut v,"onlinePayment",json!({
            "status":op.map(|o| gs(o,"status")).filter(|s| !s.is_empty())
                .unwrap_or_else(|| if status=="completed" {"unpaid".into()} else {"pending".into()}),
            "method":op.map(|o| gs(o,"method")).filter(|s| !s.is_empty()).unwrap_or_else(|| "cash".into()),
            "amount":b.get("bill").and_then(|x| x.get("total")).cloned().unwrap_or(Value::Null),
            "paidAt":op.and_then(|o| o.get("paidAt")).cloned().unwrap_or(Value::Null),
            "onlinePayAvailable":app.cfg.customer_pay_enabled() && status=="completed"
                && b.get("bill").map(|x| gn(x,"total")>0.0).unwrap_or(false) && !paid
                && driver_can_receive_online(drv.as_ref())}));
    }
    v
}

// ---------- auth ----------
fn auth(app: &App, db: &mut Value, headers: &HashMap<String,String>) -> Option<Me> {
    let mut token = headers.get("authorization").map(|h| h.replace("Bearer ","")).unwrap_or_default();
    if token.is_empty() {
        let cookie = headers.get("cookie").cloned().unwrap_or_default();
        for role in ["customer","driver","admin"] {
            let needle = format!("yt_token_{}=",role);
            if let Some(pos) = cookie.find(&needle) {
                let rest = &cookie[pos+needle.len()..];
                token = rest.split(';').next().unwrap_or("").trim().to_string();
                token = percent_decode(&token);
                if !token.is_empty() { break; }
            }
        }
    }
    if token.is_empty() { return None; }
    if let Some(me) = parse_signed(&app.cfg,&token) {
        // Restore shell after a data wipe (driver restored PENDING, never approved).
        if me.role=="customer" && !arr(db,"customers").iter().any(|x| gs(x,"id")==me.id) {
            arr_mut(db,"customers").push(json!({"id":me.id,
                "name":if me.name.is_empty() {"Customer".into()} else {me.name.clone()},
                "phone":me.phone,"passHash":"","restored":true}));
            app.save(db);
        }
        if me.role=="driver" && !arr(db,"drivers").iter().any(|x| gs(x,"id")==me.id) {
            arr_mut(db,"drivers").push(json!({"id":me.id,
                "name":if me.name.is_empty() {"Driver".into()} else {me.name.clone()},
                "phone":me.phone,"passHash":"","photo":"","docs":{},"vehicleNo":"","carModel":"",
                "carType":"Sedan","status":"pending","online":false,"lat":null,"lng":null,"locAt":0,
                "ratingSum":0,"ratingCount":0,"walletBalance":0,"walletHistory":[],"restored":true}));
            app.save(db);
        }
        return Some(me);
    }
    let h = sha256_hex(&token);
    let sess = arr(db,"sessions").iter().find(|x| gs(x,"tokenHash")==h && gi(x,"exp")>now_ms()).cloned()?;
    let (role,id) = (gs(&sess,"role"), gs(&sess,"id"));
    let user = match role.as_str() {
        "customer" => arr(db,"customers").iter().find(|x| gs(x,"id")==id).cloned(),
        "driver" => arr(db,"drivers").iter().find(|x| gs(x,"id")==id).cloned(),
        _ => None,
    };
    Some(Me{ role, id,
        name:user.as_ref().map(|u| gs(u,"name")).unwrap_or_default(),
        phone:user.as_ref().map(|u| gs(u,"phone")).unwrap_or_default(),
        exp:gi(&sess,"exp") })
}
fn percent_decode(s: &str) -> String {
    let bytes = s.as_bytes(); let mut out = Vec::new(); let mut i = 0;
    while i < bytes.len() {
        if bytes[i]==b'%' && i+2 < bytes.len() {
            if let Ok(v) = u8::from_str_radix(&s[i+1..i+3],16) { out.push(v); i+=3; continue; }
        }
        out.push(if bytes[i]==b'+' { b' ' } else { bytes[i] }); i+=1;
    }
    String::from_utf8_lossy(&out).to_string()
}
fn percent_encode(s: &str) -> String {
    s.bytes().map(|b| match b {
        b'A'..=b'Z'|b'a'..=b'z'|b'0'..=b'9'|b'-'|b'_'|b'.'|b'~' => (b as char).to_string(),
        _ => format!("%{:02X}",b),
    }).collect()
}

// ---------- outbound HTTP (Gemini / Groq / Razorpay / maps) ----------
fn http_post_json(url: &str, headers: &[(&str,String)], body: &Value, timeout_s: u64) -> Option<Value> {
    let mut req = ureq::post(url).timeout(Duration::from_secs(timeout_s))
        .set("Content-Type","application/json");
    for (k,v) in headers { req = req.set(k,v); }
    match req.send_json(body.clone()) {
        Ok(r) => r.into_json().ok(),
        Err(ureq::Error::Status(_, r)) => r.into_json().ok(),
        Err(_) => None,
    }
}
fn http_get_json(url: &str, headers: &[(&str,String)], timeout_s: u64) -> Option<Value> {
    let mut req = ureq::get(url).timeout(Duration::from_secs(timeout_s));
    for (k,v) in headers { req = req.set(k,v); }
    match req.call() { Ok(r) => r.into_json().ok(), Err(_) => None }
}
fn parse_ai_json(text: &str) -> Option<Value> {
    let t = text.trim().trim_start_matches("```json").trim_start_matches("```")
        .trim_end_matches("```").trim();
    serde_json::from_str(t).ok()
}
fn gemini_generate(cfg: &Config, parts: Value, gen_cfg: Value, timeout_s: u64, model: &str) -> Option<String> {
    if cfg.gemini_key.is_empty() { return None; }
    let url = format!("{}/v1beta/models/{}:generateContent",cfg.gemini_base,model);
    let body = json!({"contents":[{"parts":parts}],"generationConfig":gen_cfg});
    let mut j = http_post_json(&url,&[("x-goog-api-key",cfg.gemini_key.clone())],&body,timeout_s)?;
    if j.get("candidates").is_none() && gen_cfg.get("thinkingConfig").is_some() {
        let mut cfg2 = gen_cfg.clone(); del(&mut cfg2,"thinkingConfig");
        let body2 = json!({"contents":[{"parts":parts}],"generationConfig":cfg2});
        j = http_post_json(&url,&[("x-goog-api-key",cfg.gemini_key.clone())],&body2,timeout_s)?;
    }
    let text: String = j.get("candidates").and_then(|c| c.get(0))
        .and_then(|c| c.get("content")).and_then(|c| c.get("parts"))
        .and_then(|p| p.as_array())
        .map(|parts| parts.iter().filter(|p| !gb(p,"thought"))
            .map(|p| gs(p,"text")).collect::<Vec<_>>().join(""))
        .unwrap_or_default();
    let text = text.trim().to_string();
    if text.is_empty() { None } else { Some(text) }
}
fn parse_data_url(u: &str) -> Option<(String,String)> {
    let rest = u.strip_prefix("data:")?;
    let (mime, data) = rest.split_once(";base64,")?;
    if !mime.starts_with("image/") || data.is_empty() { return None; }
    Some((mime.to_string(), data.to_string()))
}
fn gemini_vision(cfg: &Config, prompt: &str, images: &[(String,String)]) -> Option<Value> {
    if cfg.gemini_key.is_empty() || images.is_empty() { return None; }
    let mut parts = vec![json!({"text":prompt})];
    for (mime,data) in images { parts.push(json!({"inline_data":{"mime_type":mime,"data":data}})); }
    let text = gemini_generate(cfg, Value::Array(parts),
        json!({"maxOutputTokens":2048,"responseMimeType":"application/json",
               "thinkingConfig":{"thinkingLevel":"low"}}), 30, &cfg.gemini_model)?;
    parse_ai_json(&text)
}
fn ai_text(cfg: &Config, prompt: &str, json_mode: bool) -> Option<Value> {
    // Gemini first, Groq backup — same prompt/rules either way.
    if !cfg.gemini_key.is_empty() {
        let mut gen = json!({"maxOutputTokens":384,"thinkingConfig":{"thinkingLevel":"low"}});
        if json_mode { set(&mut gen,"responseMimeType",json!("application/json")); }
        if let Some(text) = gemini_generate(cfg, json!([{"text":prompt}]), gen, 8, &cfg.gemini_text_model) {
            if json_mode { if let Some(v) = parse_ai_json(&text) { return Some(v); } }
            else { return Some(json!(text)); }
        }
    }
    if cfg.groq_key.is_empty() { return None; }
    let mut body = json!({"model":cfg.groq_model,
        "messages":[{"role":"user","content":prompt}],"max_completion_tokens":384});
    if json_mode { set(&mut body,"response_format",json!({"type":"json_object"})); }
    let j = http_post_json(&format!("{}/chat/completions",cfg.groq_base),
        &[("Authorization",format!("Bearer {}",cfg.groq_key))],&body,8)?;
    let text = j.get("choices").and_then(|c| c.get(0)).and_then(|c| c.get("message"))
        .map(|m| gs(m,"content")).unwrap_or_default();
    let text = text.trim().to_string();
    if text.is_empty() { return None; }
    if json_mode { parse_ai_json(&text) } else { Some(json!(text)) }
}

// ---------- Razorpay ----------
fn rzp_hmac(secret: &str, data: &[u8]) -> String {
    let mut mac = HmacSha256::new_from_slice(secret.as_bytes()).unwrap();
    mac.update(data);
    hex(&mac.finalize().into_bytes())
}
fn rzp_sig_ok(secret: &str, data: &[u8], sig: &str) -> bool {
    !secret.is_empty() && !sig.is_empty() && rzp_hmac(secret,data)==sig
}
fn razorpay_api(cfg: &Config, path: &str, body: &Value, idempotency: Option<&str>) -> Option<Value> {
    let auth = STANDARD.encode(format!("{}:{}",cfg.rzp_key_id,cfg.rzp_key_secret));
    let mut headers = vec![("Authorization",format!("Basic {}",auth))];
    if let Some(k) = idempotency { headers.push(("Idempotency-Key",k.to_string())); }
    let j = http_post_json(&format!("{}{}",cfg.rzp_base,path),&headers,body,20)?;
    if j.get("error").is_some() { None } else { Some(j) }
}
fn razorpay_create_order(cfg: &Config, amount: i64, receipt: &str, notes: Value, transfers: Option<Value>) -> Option<Value> {
    let mut body = json!({"amount":amount*100,"currency":"INR","receipt":receipt,"notes":notes});
    if let Some(t) = transfers { if t.as_array().map(|a| !a.is_empty()).unwrap_or(false) { set(&mut body,"transfers",t); } }
    let j = razorpay_api(cfg,"/v1/orders",&body,None)?;
    if gs(&j,"id").is_empty() { None } else { Some(j) }
}
fn credit_razorpay_recharge(db: &mut Value, recharge_id: &str, payment_id: &str) -> bool {
    let Some(ri) = find_idx(arr(db,"recharges"),"id",recharge_id) else { return false };
    let r = arr(db,"recharges")[ri].clone();
    if gs(&r,"gateway")!="razorpay" || gs(&r,"status")=="approved" { return false; }
    if !payment_id.is_empty() && arr(db,"recharges").iter().any(|x|
        gs(x,"id")!=recharge_id && gs(x,"txnId")==payment_id && gs(x,"status")=="approved") { return false; }
    let Some(di) = find_idx(arr(db,"drivers"),"id",&gs(&r,"driverId")) else { return false };
    let txn = if payment_id.is_empty() { gs(&r,"txnId") } else { payment_id.to_string() };
    {
        let rec = &mut arr_mut(db,"recharges")[ri];
        set(rec,"status",json!("approved")); set(rec,"decidedAt",json!(now_ms())); set(rec,"txnId",json!(txn.clone()));
    }
    let amount = gn(&r,"amount");
    wallet_txn(&mut arr_mut(db,"drivers")[di],"recharge",amount,"Wallet recharge (Razorpay)",
        json!({"rechargeId":recharge_id,"txnId":txn,"gateway":"razorpay","orderId":gs(&r,"orderId")}));
    true
}
fn settle_customer_payment(db: &mut Value, payment_id_record: &str, payment_id: &str) -> bool {
    let Some(pi) = find_idx(arr(db,"payments"),"id",payment_id_record) else { return false };
    let pay = arr(db,"payments")[pi].clone();
    if gs(&pay,"gateway")!="razorpay" || gs(&pay,"status")=="paid" { return false; }
    let Some(bi) = find_idx(arr(db,"bookings"),"id",&gs(&pay,"bookingId")) else { return false };
    let bk = arr(db,"bookings")[bi].clone();
    let existing_paid = bk.get("onlinePayment").map(|o| gs(o,"status")=="paid" && !gs(o,"paymentId").is_empty()
        && gs(o,"paymentId")!=payment_id).unwrap_or(false);
    if existing_paid {
        let p = &mut arr_mut(db,"payments")[pi];
        set(p,"status",json!("duplicate_paid")); set(p,"paymentId",json!(payment_id));
        set(p,"paidAt",json!(now_ms()));
        return false;
    }
    let pid = if payment_id.is_empty() { gs(&pay,"paymentId") } else { payment_id.to_string() };
    {
        let p = &mut arr_mut(db,"payments")[pi];
        set(p,"status",json!("paid")); set(p,"paymentId",json!(pid.clone())); set(p,"paidAt",json!(now_ms()));
    }
    let commission = bk.get("bill").map(|b| gn(b,"commission")).unwrap_or(0.0);
    let mut wallet_after: Option<f64> = None;
    if gs(&bk,"commissionVia")=="wallet" && commission>0.0 {
        if let Some(di) = find_idx(arr(db,"drivers"),"id",&gs(&bk,"driverId")) {
            let already = arr(&arr(db,"drivers")[di],"walletHistory").iter()
                .any(|h| gs(h,"type")=="commission_refund" && gs(h,"bookingId")==gs(&bk,"id"));
            if !already {
                wallet_txn(&mut arr_mut(db,"drivers")[di],"commission_refund",commission,
                    "Commission refund (online payment)",
                    json!({"bookingId":gs(&bk,"id"),"pickup":gs(&bk,"pickup"),"drop":gs(&bk,"drop"),
                        "customerName":gs(&bk,"name"),
                        "km":bk.get("bill").and_then(|b| b.get("km")).cloned().unwrap_or(Value::Null),
                        "fare":bk.get("bill").and_then(|b| b.get("total")).cloned().unwrap_or(Value::Null),
                        "commission":num(commission)}));
                wallet_after = Some(wallet_balance(&arr(db,"drivers")[di]));
            }
        }
    }
    let bk = &mut arr_mut(db,"bookings")[bi];
    set(bk,"onlinePayment",json!({"status":"paid","method":"online","amount":pay.get("amount").cloned().unwrap_or(json!(0)),
        "commission":pay.get("commission").cloned().unwrap_or(json!(0)),
        "driverAmount":pay.get("driverAmount").cloned().unwrap_or(json!(0)),
        "orderId":gs(&pay,"orderId"),"paymentId":pid,"paidAt":now_ms()}));
    set(bk,"paymentStatus",json!("paid")); set(bk,"paymentMethod",json!("online"));
    if let Some(bal) = wallet_after { set(bk,"walletBalanceAfter",num(bal)); }
    set(bk,"commissionPaid",json!(true)); set(bk,"commissionVia",json!("online_split"));
    true
}

// ---------- AI verification (docs / payment screenshot / odometer) ----------
fn clean_verdict(v: &str) -> &'static str {
    match v { "correct"=>"correct", "wrong"=>"wrong", _=>"uncertain" }
}
fn verify_driver_docs(cfg: &Config, d: &Value) -> Value {
    let labels: [(&str,&str);6] = [
        ("profile","profile photo of a person (face clearly visible)"),
        ("licence","Indian driving licence"),
        ("rc","vehicle Registration Certificate (RC book/card)"),
        ("permit","vehicle permit document"),
        ("insurance","vehicle insurance policy/certificate"),
        ("pollution","PUC pollution certificate")];
    let mut docs = Map::new();
    let mut images: Vec<(String,String)> = Vec::new();
    let mut keys: Vec<&str> = Vec::new();
    for (k,_) in labels {
        let img = if k=="profile" { gs(d,"photo") }
            else { d.get("docs").and_then(|x| x.get(k)).map(|x| gs(x,"img")).unwrap_or_default() };
        match parse_data_url(&img) {
            Some(p) => { images.push(p); keys.push(k); }
            None => { docs.insert(k.into(), json!({"verdict":"uncertain",
                "reason":"photo missing / unreadable — manual check","extracted":{}})); }
        }
    }
    let mut status = if cfg.gemini_key.is_empty() { "not_configured" } else { "checked" };
    if !keys.is_empty() && !cfg.gemini_key.is_empty() {
        let listing = keys.iter().enumerate().map(|(i,k)| {
            let label = labels.iter().find(|(x,_)| x==k).map(|(_,l)| *l).unwrap_or(k);
            format!("{}. {} — should be a {}",i+1,k,label)
        }).collect::<Vec<_>>().join("; ");
        let prompt = format!("You verify driver documents for a cab service in Tamil Nadu, India. The {} attached images are, in order: {}.\nDriver entered: name \"{}\", vehicle number \"{}\".\nFor each image decide: \"correct\" if it clearly is that document type and (where readable) name/vehicle matches and it is not expired; \"wrong\" if it is a different document/photo, clearly mismatched, or expired; \"uncertain\" if blurry/unreadable/cannot tell.\nExtract where readable: holder name, vehicle number, document/licence number, expiry date (YYYY-MM-DD if possible).\nReply ONLY JSON: {{\"docs\":{{\"<key>\":{{\"verdict\":\"correct|wrong|uncertain\",\"reason\":\"short reason\",\"extracted\":{{\"name\":\"\",\"vehicleNo\":\"\",\"docNo\":\"\",\"expiry\":\"\"}}}}}}}} with one entry per key: {}.",
            keys.len(), listing, gs(d,"name"), gs(d,"vehicleNo"), keys.join(", "));
        let out = gemini_vision(cfg,&prompt,&images);
        if out.as_ref().and_then(|o| o.get("docs")).is_none() { status = "api_failed"; }
        for k in &keys {
            let v = out.as_ref().and_then(|o| o.get("docs")).and_then(|x| x.get(k));
            docs.insert(k.to_string(), match v {
                Some(v) => json!({"verdict":clean_verdict(&gs(v,"verdict")),
                    "reason":gs(v,"reason").chars().take(300).collect::<String>(),
                    "extracted":v.get("extracted").cloned().unwrap_or(json!({}))}),
                None => json!({"verdict":"uncertain","reason":"AI check unavailable — manual check","extracted":{}}),
            });
        }
    } else {
        for k in &keys {
            docs.insert(k.to_string(), json!({"verdict":"uncertain",
                "reason":"AI not configured (GEMINI_API_KEY) — manual check","extracted":{}}));
        }
    }
    let verdicts: Vec<String> = docs.values().map(|v| gs(v,"verdict")).collect();
    let overall = if verdicts.iter().any(|v| v=="wrong") { "wrong" }
        else if verdicts.iter().all(|v| v=="correct") { "correct" } else { "uncertain" };
    json!({"status":status,"overall":overall,
        "model":if cfg.gemini_key.is_empty() { Value::Null } else { json!(cfg.gemini_model) },
        "checkedAt":now_ms(),"docs":Value::Object(docs)})
}
fn verify_payment_screenshot(cfg: &Config, upi_id: &str, amount: f64, proof: &str, txn: &str, purpose: &str) -> Value {
    let Some(img) = parse_data_url(proof) else {
        return json!({"verdict":"uncertain","reason":"screenshot unreadable — manual check","extracted":{}});
    };
    if cfg.gemini_key.is_empty() {
        return json!({"verdict":"uncertain","reason":"AI not configured (GEMINI_API_KEY) — manual check","extracted":{}});
    }
    let prompt = format!("This image should be a UPI payment success screenshot (GPay/PhonePe/Paytm) paying YT Cabs {} of Rs {} to UPI ID \"{}\". Driver entered transaction ID \"{}\".\nDecide: \"correct\" if it is a successful payment screenshot and amount matches Rs {} (payee/UPI matching where readable); \"wrong\" if not a payment success screenshot, amount clearly differs, or payment failed; \"uncertain\" if unreadable.\nExtract where readable: amount (number), payee name, payee UPI ID, transaction/UTR ID, date.\nReply ONLY JSON: {{\"verdict\":\"correct|wrong|uncertain\",\"reason\":\"short reason\",\"extracted\":{{\"amount\":0,\"payee\":\"\",\"upiId\":\"\",\"txnId\":\"\",\"date\":\"\"}}}}",
        purpose, num(amount), upi_id, txn, num(amount));
    match gemini_vision(cfg,&prompt,&[img]) {
        Some(out) => json!({"verdict":clean_verdict(&gs(&out,"verdict")),
            "reason":gs(&out,"reason").chars().take(300).collect::<String>(),
            "extracted":out.get("extracted").cloned().unwrap_or(json!({})),"checkedAt":now_ms()}),
        None => json!({"verdict":"uncertain","reason":"AI check unavailable — manual check","extracted":{}}),
    }
}
fn verify_odometer(cfg: &Config, photo: &str, typed: f64) -> Value {
    let base = |verdict:&str, reason:&str, reading:Value| json!({"typed":num(typed),
        "aiReading":reading,"checkedAt":now_ms(),"verdict":verdict,"reason":reason});
    let Some(img) = parse_data_url(photo) else {
        return base("no_photo","odometer photo missing/unreadable",Value::Null);
    };
    if cfg.gemini_key.is_empty() {
        return base("unavailable","AI not configured (GEMINI_API_KEY)",Value::Null);
    }
    let prompt = "This photo should show a car dashboard odometer (total distance travelled, in km). Read ONLY the main total odometer reading — NOT the trip meter (TRIP A/B), NOT the clock, fuel, speed or temperature. The last digit may be a decimal tenth (often smaller or a different colour); include it as a decimal if clearly shown.\nReply ONLY JSON: {\"isOdometer\":true/false,\"clear\":true/false,\"reading\":12345.6,\"digits\":\"123456\",\"reason\":\"short reason\"}\n\"clear\" is true only if every digit of the total odometer can be read with confidence. If it is not an odometer, or digits are blurry/cut off/glare, set clear=false and reading=null. Never guess a digit.";
    let Some(out) = gemini_vision(cfg,prompt,&[img]) else {
        return base("unavailable","AI check unavailable (Gemini error/timeout)",Value::Null);
    };
    let reading = gn(&out,"reading");
    if !gb(&out,"isOdometer") || !gb(&out,"clear") || reading<=0.0 {
        return base("unclear",&gs(&out,"reason").chars().take(300).collect::<String>(),Value::Null);
    }
    let matched = if typed==typed.trunc() { reading.floor()==typed } else { (reading-typed).abs()<=0.2 };
    base(if matched {"match"} else {"mismatch"},
        &gs(&out,"reason").chars().take(300).collect::<String>(), json!(reading))
}

// ---------- Help AI: places, fare reply, fallback, daily ad ----------
#[derive(Clone)]
struct Place { en: String, ta: String, lat: f64, lng: f64 }
fn known_places() -> Vec<(Place, Vec<&'static str>)> {
    let raw: [(&str,&str,f64,f64,&[&str]);36] = [
        ("Karur","கரூர்",10.9601,78.0766,&["karur","கரூர்"]),
        ("Erode","ஈரோடு",11.3410,77.7172,&["erode","ஈரோடு","eerodu"]),
        ("Tiruchirappalli","திருச்சி",10.7905,78.7047,&["tiruchirappalli","trichy","tiruchi","திருச்சி","திருச்சிராப்பள்ளி"]),
        ("Coimbatore","கோயம்புத்தூர்",11.0168,76.9558,&["coimbatore","kovai","கோயம்புத்தூர்","கோவை"]),
        ("Salem","சேலம்",11.6643,78.1460,&["salem","சேலம்"]),
        ("Namakkal","நாமக்கல்",11.2189,78.1674,&["namakkal","நாமக்கல்"]),
        ("Dindigul","திண்டுக்கல்",10.3673,77.9803,&["dindigul","திண்டுக்கல்"]),
        ("Madurai","மதுரை",9.9252,78.1198,&["madurai","மதுரை"]),
        ("Chennai","சென்னை",13.0827,80.2707,&["chennai","madras","சென்னை"]),
        ("Tiruppur","திருப்பூர்",11.1085,77.3411,&["tiruppur","tirupur","திருப்பூர்"]),
        ("Palani","பழனி",10.4500,77.5200,&["palani","பழனி"]),
        ("Thanjavur","தஞ்சாவூர்",10.7870,79.1378,&["thanjavur","tanjore","தஞ்சாவூர்"]),
        ("Kumbakonam","கும்பகோணம்",10.9602,79.3845,&["kumbakonam","கும்பகோணம்"]),
        ("Pollachi","பொள்ளாச்சி",10.6580,77.0081,&["pollachi","பொள்ளாச்சி"]),
        ("Udumalpet","உடுமலைப்பேட்டை",10.5828,77.2447,&["udumalpet","udumalai","உடுமலை"]),
        ("Aravakurichi","அரவக்குறிச்சி",10.7700,77.9100,&["aravakurichi","அரவக்குறிச்சி"]),
        ("Kulithalai","குளித்தலை",10.9400,78.4200,&["kulithalai","குளித்தலை"]),
        ("Musiri","முசிறி",10.9500,78.4400,&["musiri","முசிறி"]),
        ("Perambalur","பெரம்பலூர்",11.2320,78.8820,&["perambalur","பெரம்பலூர்"]),
        ("Ariyalur","அரியலூர்",11.1400,79.0780,&["ariyalur","அரியலூர்"]),
        ("Pudukkottai","புதுக்கோட்டை",10.3797,78.8208,&["pudukkottai","புதுக்கோட்டை"]),
        ("Theni","தேனி",10.0104,77.4768,&["theni","தேனி"]),
        ("Tirunelveli","திருநெல்வேலி",8.7139,77.7567,&["tirunelveli","nellai","திருநெல்வேலி"]),
        ("Kanyakumari","கன்னியாகுமரி",8.0883,77.5385,&["kanyakumari","கன்னியாகுமரி"]),
        ("Vellore","வேலூர்",12.9165,79.1325,&["vellore","வேலூர்"]),
        ("Puducherry","புதுச்சேரி",11.9416,79.8083,&["puducherry","pondicherry","புதுச்சேரி","பாண்டிச்சேரி"]),
        ("Bengaluru","பெங்களூரு",12.9716,77.5946,&["bengaluru","bangalore","பெங்களூரு"]),
        ("Mysuru","மைசூரு",12.2958,76.6394,&["mysuru","mysore","மைசூரு"]),
        ("Kochi","கொச்சி",9.9312,76.2673,&["kochi","cochin","கொச்சி"]),
        ("Thiruvananthapuram","திருவனந்தபுரம்",8.5241,76.9366,&["thiruvananthapuram","trivandrum","திருவனந்தபுரம்"]),
        ("Coimbatore Airport","கோயம்புத்தூர் விமான நிலையம்",11.0300,77.0434,&["coimbatore airport","kovai airport"]),
        ("Trichy Airport","திருச்சி விமான நிலையம்",10.7654,78.7097,&["trichy airport","tiruchirappalli airport"]),
        ("Madurai Airport","மதுரை விமான நிலையம்",9.8345,78.0934,&["madurai airport"]),
        ("Chennai Airport","சென்னை விமான நிலையம்",13.0600,80.1660,&["chennai airport"]),
        ("Bengaluru Airport","பெங்களூரு விமான நிலையம்",13.1986,77.7066,&["bengaluru airport","bangalore airport"]),
        ("Salem Airport","சேலம் விமான நிலையம்",11.7833,78.0656,&["salem airport"]),
    ];
    raw.into_iter().map(|(en,ta,lat,lng,aliases)|
        (Place{en:en.into(),ta:ta.into(),lat,lng}, aliases.to_vec())).collect()
}
fn known_places_in(text: &str) -> Vec<Place> {
    let m = format!(" {} ", text.to_lowercase());
    let mut hits: Vec<(Place,usize,usize)> = Vec::new();
    for (pl,aliases) in known_places() {
        for a in aliases {
            if let Some(at) = m.find(&a.to_lowercase()) { hits.push((pl,at,a.len())); break; }
        }
    }
    let kept: Vec<(Place,usize,usize)> = hits.iter().filter(|h|
        !hits.iter().any(|o| o.1<=h.1 && o.1+o.2>=h.1+h.2 && o.2>h.2)).cloned().collect();
    let mut kept = kept;
    kept.sort_by_key(|h| h.1);
    kept.into_iter().map(|h| h.0).collect()
}
fn geocode_place(app: &App, name: &str) -> Option<Place> {
    let key = name.trim().to_lowercase();
    if key.is_empty() { return None; }
    for (pl,aliases) in known_places() {
        if aliases.iter().any(|a| a.to_lowercase()==key) || pl.en.to_lowercase()==key { return Some(pl); }
    }
    if let Some(hit) = app.geo_cache.lock().unwrap().get(&key) { return hit.clone(); }
    let search = |q: &str| -> Vec<Value> {
        let url = format!("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&countrycodes=in&viewbox=76.2,13.7,80.5,7.9&bounded=0&addressdetails=1&dedupe=1&q={}",
            percent_encode(q));
        http_get_json(&url,&[("User-Agent","YT-Cabs-Support/1.0 (cab booking help chat)".into())],4)
            .and_then(|j| j.as_array().cloned()).unwrap_or_default()
    };
    let mut results = search(name);
    let lower = name.to_lowercase();
    if results.is_empty() && !lower.contains("tamil nadu") && !lower.contains("india") {
        results = search(&format!("{}, Tamil Nadu, India",name));
    }
    let nq = key.clone();
    let best = results.iter().max_by(|a,b| {
        let score = |x:&Value| {
            let nm = {
                let n = gs(x,"name");
                if n.is_empty() { gs(x,"display_name").split(',').next().unwrap_or("").to_string() } else { n }
            }.to_lowercase();
            let mut s = gn(x,"importance")*22.0
                + if nm==nq {90.0} else if nm.starts_with(&nq) {40.0} else if nm.contains(&nq) {36.0} else {0.0};
            let state = x.get("address").map(|a| gs(a,"state")).unwrap_or_default().to_lowercase();
            let lat: f64 = gs(x,"lat").parse().unwrap_or(0.0);
            let lon: f64 = gs(x,"lon").parse().unwrap_or(0.0);
            if state.contains("tamil nadu") { s+=26.0; }
            else if (7.9..=13.7).contains(&lat) && (76.2..=80.5).contains(&lon) { s+=13.0; } else { s-=12.0; }
            s
        };
        score(a).partial_cmp(&score(b)).unwrap_or(std::cmp::Ordering::Equal)
    }).cloned();
    let out = best.and_then(|x| {
        let lat: f64 = gs(&x,"lat").parse().ok()?;
        let lng: f64 = gs(&x,"lon").parse().ok()?;
        Some(Place{en:name.trim().to_string(),ta:name.trim().to_string(),lat,lng})
    });
    {
        let mut cache = app.geo_cache.lock().unwrap();
        if cache.len()>500 { cache.clear(); }
        cache.insert(key,out.clone());
    }
    out
}
fn road_km(a: &Place, b: &Place) -> f64 {
    let url = format!("https://router.project-osrm.org/route/v1/driving/{},{};{},{}?overview=false",
        a.lng,a.lat,b.lng,b.lat);
    if let Some(j) = http_get_json(&url,&[],4) {
        let d = j.get("routes").and_then(|r| r.get(0)).map(|r| gn(r,"distance")).unwrap_or(0.0);
        if d>0.0 { return d/1000.0; }
    }
    haversine(a.lat,a.lng,b.lat,b.lng)*1.25
}
fn fare_intent(text: &str) -> bool {
    let m = text.to_lowercase();
    ["fare","charge","price","cost","how much","evlo","evvalavu","evlavu","rate","amount","pay",
     "கட்டண","எவ்வளவு","விலை","காசு","செலவு","ரேட்"].iter().any(|w| m.contains(w))
}
fn fare_estimate_text(app: &App, settings: &Value, from: &Place, to: &Place, km: f64, lang: &str, assumed: bool) -> String {
    let (pct,_,_) = todays_offer(&app.cfg);
    let net = |gross: i64, k: f64| gross - if k>5.0 { (gross as f64*pct as f64/100.0).round() as i64 } else {0};
    let km_txt = if km<10.0 { format!("{:.1}",(km*10.0).round()/10.0) } else { format!("{}",km.round() as i64) };
    let first5 = setting(settings,"first5Fare",100.0).round() as i64;
    let route = if lang=="ta" { format!("{} → {}",from.ta,to.ta) } else { format!("{} → {}",from.en,to.en) };
    if lang=="ta" {
        let main = if km<=5.0 { format!("முதல் 5 km கட்டணம் ₹{} மட்டும்",first5) }
            else if km>DROP_MIN_KM {
                format!("ஒரு வழி Drop Taxi தோராயமாக ₹{} (இன்றைய {}% சலுகையுடன்). சென்று திரும்பும் Round Trip மொத்தம் சுமார் {} km, தோராயமாக ₹{}",
                    net(fare_for(km,settings,"drop"),km), pct, (km*2.0).round() as i64,
                    net(fare_for(km*2.0,settings,"round"),km*2.0))
            } else { format!("தோராயக் கட்டணம் ₹{} (இன்றைய {}% சலுகையுடன்)",net(fare_for(km,settings,"round"),km),pct) };
        format!("🚕 {}: சுமார் {} km. {}. சுங்கம்/பார்க்கிங் கூடுதல்; இறுதிக் கட்டணம் odometer தூரப்படி. {}Booking page-ல் ஏறும்/இறங்கும் இடம் போட்டு முன்பதிவு செய்யுங்கள் — எப்போ போகணும்?",
            route,km_txt,main,if assumed {"கரூரில் இருந்து என்று கணக்கிட்டேன். "} else {""})
    } else {
        let main = if km<=5.0 { format!("first 5 km fare is ₹{} only",first5) }
            else if km>DROP_MIN_KM {
                format!("one-way Drop Taxi approx ₹{} (with today's {}% offer). Round Trip go + return is about {} km total, approx ₹{}",
                    net(fare_for(km,settings,"drop"),km), pct, (km*2.0).round() as i64,
                    net(fare_for(km*2.0,settings,"round"),km*2.0))
            } else { format!("approx fare ₹{} (with today's {}% offer)",net(fare_for(km,settings,"round"),km),pct) };
        format!("🚕 {}: about {} km, {}. Toll/parking extra; final fare follows the odometer. {}Enter pickup and drop on the booking page to book — when do you want to travel?",
            route,km_txt,main,if assumed {"I calculated from Karur. "} else {""})
    }
}
fn support_fare_reply(app: &App, settings: &Value, msg: &str, history: &Value, lang: &str) -> Option<String> {
    // "<n> km fare?" without places
    let lower = msg.to_lowercase();
    if fare_intent(msg) && known_places_in(msg).is_empty() {
        if let Some(pos) = lower.find("km") {
            let before: String = lower[..pos].chars().rev().take_while(|c| c.is_ascii_digit()||*c=='.'||*c==' ')
                .collect::<String>().chars().rev().collect();
            if let Ok(km) = before.trim().parse::<f64>() {
                if km>0.0 && km<=2000.0 {
                    let from = Place{en:"Your trip".into(),ta:"உங்கள் பயணம்".into(),lat:0.0,lng:0.0};
                    let to = Place{en:format!("{} km",km),ta:format!("{} km",km),lat:0.0,lng:0.0};
                    let text = fare_estimate_text(app,settings,&from,&to,km,lang,false);
                    // strip the synthetic route prefix like Node does
                    let text = if lang=="ta" {
                        match text.find(". ") { Some(i) => format!("{} km பயணத்திற்கு: {}",km,&text[i+2..]), None => text }
                    } else {
                        match text.find(", ") { Some(i) => format!("For {} km: {}",km,&text[i+2..]), None => text }
                    };
                    return Some(text);
                }
            }
        }
    }
    let known = known_places_in(msg);
    let mut uniq: Vec<Place> = Vec::new();
    for p in known { if !uniq.iter().any(|x| x.en==p.en) { uniq.push(p); } }
    let (from_name,to_name,assumed) = if uniq.len()>=2 {
        (uniq[0].en.clone(), uniq[1].en.clone(), false)
    } else if uniq.len()==1 && fare_intent(msg) {
        let prev: Vec<Place> = history.as_array().map(|a| a.iter()
            .filter(|h| gs(h,"role")=="user").flat_map(|h| known_places_in(&gs(h,"text"))).collect())
            .unwrap_or_default();
        if let Some(other) = prev.iter().find(|p| p.en!=uniq[0].en) {
            (other.en.clone(), uniq[0].en.clone(), false)
        } else if uniq[0].en!="Karur" {
            ("Karur".into(), uniq[0].en.clone(), true)
        } else { return None; }
    } else {
        // "from X to Y" / "X irundhu Y" with unknown place names
        let text = msg;
        let mut pair: Option<(String,String)> = None;
        for sep in [" to "," → "," -> "," irundhu "," ilirundhu "," la irundhu ","இலிருந்து","இருந்து"] {
            if let Some(pos) = text.to_lowercase().find(sep) {
                let a = clean_place_name(&text[..pos]);
                let b = clean_place_name(&text[pos+sep.len()..]);
                if a.chars().count()>=3 && b.chars().count()>=3 { pair = Some((a,b)); break; }
            }
        }
        match pair { Some((a,b)) => (a,b,false), None => return None }
    };
    if !fare_intent(msg) && !["poganum","travel","trip","book","போகணும்","பயணம்","முன்பதிவு"]
        .iter().any(|w| lower.contains(w)) { return None; }
    let (Some(from),Some(to)) = (geocode_place(app,&from_name), geocode_place(app,&to_name)) else {
        return Some(if lang=="ta" {
            "அந்த இடம் map-ல் கிடைக்கலைங்க. இடத்தின் பெயரைச் சரியாகச் சொல்லுங்கள், இல்லை booking page-ல் ஏறும்/இறங்கும் இடம் போட்டால் கட்டணம் தெரியும்.".into()
        } else {
            "I could not find that place on the map. Please check the place name, or enter pickup and drop on the booking page to see the fare.".into()
        });
    };
    let km = road_km(&from,&to);
    if km<=0.0 { return None; }
    Some(fare_estimate_text(app,settings,&from,&to,km,lang,assumed))
}
fn clean_place_name(x: &str) -> String {
    let mut s = x.replace(['?','.','!',',']," ");
    for w in ["fare","charge","price","cost","how much","evlo","evvalavu","rate","amount","cab","taxi",
              "booking","book","panna","venum","poganum","travel","trip","round trip","drop taxi",
              "one way","please","yt cabs","yt","from","கட்டணம்","எவ்வளவு","விலை","முன்பதிவு",
              "போகணும்","வேண்டும்","சென்று திரும்பும்","ஒரு வழி","க்கு","வரை"] {
        s = s.to_lowercase().replace(w," ");
    }
    s.split_whitespace().collect::<Vec<_>>().join(" ")
}
fn live_availability(db: &Value) -> (usize, HashMap<String,usize>) {
    let pool = eligible_drivers(db,None);
    let mut by_type: HashMap<String,usize> = HashMap::new();
    for (i,_) in &pool {
        let t = gs(&arr(db,"drivers")[*i],"carType");
        let t = if ["Mini","Sedan","SUV"].contains(&t.as_str()) { t } else { "Sedan".into() };
        *by_type.entry(t).or_default() += 1;
    }
    (pool.len(), by_type)
}
fn availability_reply(db: &Value, lang: &str) -> String {
    let (count,by_type) = live_availability(db);
    let ta = lang!="en";
    let types: Vec<String> = ["Mini","Sedan","SUV"].iter()
        .filter(|t| by_type.get(**t).copied().unwrap_or(0)>0)
        .map(|t| format!("{}: {}", if ta {match *t {"Mini"=>"மினி","SUV"=>"எஸ்யூவி",_=>"செடான்"}} else {t},
            by_type[*t])).collect();
    if count>0 {
        if ta { format!("ஆமாங்க! 🚕 இப்போ {} வாகனம் இணையத்தில் உள்ளது ({}). ஏறும் இடம், இறங்கும் இடம் போட்டு முன்பதிவு செய்யுங்கள் — அருகில் உள்ள வாகனத்திற்கு முன்பதிவு தானாகச் செல்லும். எங்கிருந்து எங்கே போகணும்?",count,types.join(", ")) }
        else { format!("Yes! 🚕 {} cab(s) available now ({}). Enter pickup and drop and book — your booking goes automatically to a nearby cab. Where are you travelling from and to?",count,types.join(", ")) }
    } else if ta {
        "இந்த இடத்தில் வாகனம் இல்லை. சிறிது நேரம் கழித்து மீண்டும் முயலுங்கள்.".into()
    } else {
        "Cab not available at this location. Please try again in a little while.".into()
    }
}
const SUPPORT_LANGS: [(&str,&str,&[&str]);23] = [
    ("ta","Tamil",&["tamil","tamizh","தமிழ்"]),("en","English",&["english","ஆங்கிலம்"]),
    ("te","Telugu",&["telugu","తెలుగు"]),("ml","Malayalam",&["malayalam","മലയാളം"]),
    ("kn","Kannada",&["kannada","ಕನ್ನಡ"]),("hi","Hindi",&["hindi","हिन्दी","हिंदी"]),
    ("bn","Bengali",&["bengali","bangla","বাংলা"]),("mr","Marathi",&["marathi","मराठी"]),
    ("gu","Gujarati",&["gujarati","ગુજરાતી"]),("pa","Punjabi",&["punjabi","ਪੰਜਾਬੀ"]),
    ("or","Odia",&["odia","oriya","ଓଡ଼ିଆ"]),("as","Assamese",&["assamese","অসমীয়া"]),
    ("ur","Urdu",&["urdu","اردو"]),("sa","Sanskrit",&["sanskrit","संस्कृत"]),
    ("ne","Nepali",&["nepali","नेपाली"]),("kok","Konkani",&["konkani","कोंकणी"]),
    ("mai","Maithili",&["maithili","मैथिली"]),("doi","Dogri",&["dogri","डोगरी"]),
    ("brx","Bodo",&["bodo","बड़ो"]),("sat","Santali",&["santali","santhali","ᱥᱟᱱᱛᱟᱲᱤ"]),
    ("sd","Sindhi",&["sindhi","سنڌي"]),("ks","Kashmiri",&["kashmiri","कॉशुर"]),
    ("mni","Manipuri",&["manipuri","meitei","ꯃꯅꯤꯄꯨꯔꯤ"]),
];
fn support_lang_name(code: &str) -> Option<&'static str> {
    SUPPORT_LANGS.iter().find(|(c,_,_)| *c==code).map(|(_,n,_)| *n)
}
fn detect_support_lang_switch(q: &str) -> Option<&'static str> {
    let m = format!(" {} ", q.to_lowercase().trim());
    let verbs = ["pesu","pesunga","pesalam","speak","talk","reply","answer","sollu","sollunga",
        "bolo","boliye","matladu","matladandi","samsarikku","matanadi","katha","பேசு","பேசுங்க",
        "பேசணும்","சொல்லு","சொல்லுங்க","बोलो","बोलिए","switch","change"];
    let mut best: Option<(&'static str,usize)> = None;
    for (code,_,names) in SUPPORT_LANGS {
        for n in names {
            if let Some(at) = m.find(n) {
                let around_start = at.saturating_sub(14);
                let around_end = (at+n.len()+18).min(m.len());
                let around = &m[around_start..around_end];
                let wants = verbs.iter().any(|v| around.contains(v))
                    || m.contains(&format!("{} la",n)) || m.contains(&format!("{}li",n))
                    || m.contains(&format!("{}lo",n)) || m.contains(&format!("{}il",n))
                    || m.trim()==*n || m.contains("தமிழ்ல") || m.contains("தமிழில்");
                if wants && best.map(|(_,b)| at>=b).unwrap_or(true) { best = Some((code,at)); }
            }
        }
    }
    best.map(|(c,_)| c)
}
fn support_confirm(code: &str) -> String {
    match code {
        "ta" => "சரிங்க, இனிமே இந்த உதவி chat-ல தமிழ்லயே பேசுறேன். Website அப்படியே இருக்கும். என்ன தெரியணும், கேளுங்க!".into(),
        "en" => "Sure! I will speak in English in this Help chat from now. The website will stay as it is. What would you like to know?".into(),
        "te" => "సరే, ఇక నుంచి ఈ సహాయ చాట్‌లో తెలుగులోనే మాట్లాడతాను. వెబ్‌సైట్ అలాగే ఉంటుంది. ఏమి తెలుసుకోవాలి, అడగండి!".into(),
        "ml" => "ശരി, ഇനി ഈ സഹായ ചാറ്റിൽ മലയാളത്തിൽ തന്നെ സംസാരിക്കാം. വെബ്സൈറ്റ് അതുപോലെ തന്നെ ഇരിക്കും. എന്താണ് അറിയേണ്ടത്, ചോദിക്കൂ!".into(),
        "kn" => "ಸರಿ, ಇನ್ನು ಮುಂದೆ ಈ ಸಹಾಯ ಚಾಟ್‌ನಲ್ಲಿ ಕನ್ನಡದಲ್ಲೇ ಮಾತನಾಡುತ್ತೇನೆ. ವೆಬ್‌ಸೈಟ್ ಹಾಗೆಯೇ ಇರುತ್ತದೆ. ಏನು ತಿಳಿಯಬೇಕು, ಕೇಳಿ!".into(),
        "hi" => "ठीक है, अब से इस सहायता चैट में हिंदी में ही बात करूँगा। वेबसाइट वैसी ही रहेगी। क्या जानना है, पूछिए!".into(),
        _ => format!("Sure! I will speak in {} in this Help chat from now. The website will stay as it is. What would you like to know?",
            support_lang_name(code).unwrap_or(code)),
    }
}
fn support_fallback(app: &App, db: &Value, msg: &str, lang: &str) -> String {
    let s = db.get("settings").cloned().unwrap_or_else(default_settings);
    let first5 = setting(&s,"first5Fare",100.0).round() as i64;
    let waiting = setting(&s,"waitingPerHour",100.0).round() as i64;
    if lang!="ta" && lang!="en" {
        return format!("Hello! YT Cabs support. First 5 km within city limits is ₹{} only. Ask me about fare and booking.",first5);
    }
    let ta = lang!="en";
    let m = msg.to_lowercase();
    let has = |ws:&[&str]| ws.iter().any(|w| m.contains(w));
    let (pct,_,_) = todays_offer(&app.cfg);
    if has(&["offer","discount","சலுகை","தள்ளுபடி"]) {
        return if ta { format!("🎉 இன்றைய சலுகை: 5 km-க்கு மேல் எல்லாப் பயணங்களுக்கும் {}% தள்ளுபடி தானாகக் கிடைக்கும்! முதல் 5 km ₹{} அப்படியே. இன்றே முன்பதிவு செய்யுங்கள் — எங்கிருந்து எங்கே போகணும்?",pct,first5) }
            else { format!("🎉 Today's offer: {}% discount applied automatically on every trip above 5 km! First 5 km stays ₹{}. Book today — where are you travelling from and to?",pct,first5) };
    }
    if has(&["available","availability","irukka","iruka","kidaikk","kidaik","கிடைக்க","இருக்கா","இருக்கிறதா","உள்ளதா","free cab","cab free"])
        || (has(&["online"]) && has(&["cab","car","vehicle","வாகன","கார்"])) {
        return availability_reply(db,lang);
    }
    if has(&["sos","emergency","அவசர","ஆபத்து"]) {
        return if ta { "அவசரம் என்றால் உடனே 112-க்கு அழைக்கவும். பயணத்தின் போது இந்தப் பக்கத்தில் உள்ள SOS பொத்தானையும் அழுத்தலாம்.".into() }
            else { "In an emergency call 112 immediately. During a trip you can also press the SOS button on this page.".into() };
    }
    if has(&["cancel","ரத்து"]) {
        return if ta { "பயணம் தொடங்குவதற்கு முன், \"என் பயணங்கள்\" பகுதியில் முன்பதிவை ரத்து செய்யலாம். பயணம் தொடங்கிய பிறகு ரத்து செய்ய முடியாது.".into() }
            else { "Before the trip starts, cancel from \"My trips\". After the trip starts it cannot be cancelled.".into() };
    }
    if has(&["drop","one way","ஒரு வழி"]) {
        return if ta { format!("ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். அதில் இலவசக் காத்திருப்பு நேரம் இல்லை; காத்திருப்பு மணிக்கு ₹{}. சுங்கம்/வாகன நிறுத்தக் கட்டணம் கூடுதல்.",waiting) }
            else { format!("Drop Taxi is only for trips over 50 km, with no free waiting; waiting is ₹{}/hour. Toll/parking extra.",waiting) };
    }
    if has(&["wait","காத்திருப்பு"]) {
        return if ta { format!("காத்திருப்பு மணிக்கு ₹{}. சென்று திரும்பும் பயணம் 50 km-க்கு மேல் என்றால் முதல் 1 மணி நேரம் இலவசம்.",waiting) }
            else { format!("Waiting is ₹{}/hour. On a Round Trip over 50 km the first waiting hour is free.",waiting) };
    }
    if has(&["fare","price","charge","cost","கட்டண","விலை","எவ்வளவு"]) {
        return if ta { format!("நகர எல்லைக்குள் முதல் 5 km ₹{} மட்டும். 5 km-க்கு மேல் இன்று {}% தள்ளுபடி தானாகக் கிடைக்கும். ஏறும் இடம், இறங்கும் இடம் போட்டால் தள்ளுபடியுடன் தோராயக் கட்டணம் முன்பதிவுப் பக்கத்தில் தெரியும். சுங்கம்/வாகன நிறுத்தக் கட்டணம் கூடுதல்.",first5,pct) }
            else { format!("Within city limits the first 5 km is ₹{} only. Above 5 km, today's {}% discount applies automatically. Enter pickup and drop to see the approx fare after discount. Toll/parking extra.",first5,pct) };
    }
    if has(&["code","pin","குறியீடு"]) {
        return if ta { "ஓட்டுநர் ஏற்றதும் உங்கள் முன்பதிவில் 4 இலக்கத் தொடக்கக் குறியீடு தெரியும். ஓட்டுநர் வந்து தூரமானி பதிந்த பிறகு அந்தக் குறியீட்டைச் சொல்லுங்கள்; அப்போதுதான் பயணம் தொடங்கும்.".into() }
            else { "After a driver accepts, a 4-digit start code shows on your booking. Tell it to the driver after he arrives and saves the odometer; only then the trip starts.".into() };
    }
    if has(&["wallet","recharge","பணப்பை"]) {
        return if ta { "ஓட்டுநர் பகுதியில் பணப்பையில் எந்தத் தொகையும் நிரப்பலாம்; கட்டணப் படத்தையும் பரிவர்த்தனை எண்ணையும் போடுங்கள். சரிபார்ப்பு முடிந்ததும் இருப்பு ஏறும். இருப்பு பூஜ்ஜியம் என்றால் நிரப்பும் வரை புதிய பயணம் வராது.".into() }
            else { "Drivers can recharge the wallet by any amount in the Driver section with the payment screenshot and transaction ID; balance is credited after verification. At zero balance no new orders come until recharge.".into() };
    }
    if has(&["bill","receipt","ரசீது","my trips","old trip","பழைய பயண"]) {
        return if ta { "பயணம் முடிந்ததும் ரசீதைப் பதிவிறக்கலாம். பழைய பயணங்களும் ரசீதுகளும் மெனுவில் \"என் பயணங்கள் / பழைய ரசீதுகள்\" பகுதியில் உள்ளன.".into() }
            else { "After the trip you can download the bill. Past trips and old bills are under \"My trips / old bills\" in the menu.".into() };
    }
    if has(&["rating","star","மதிப்பீடு","நட்சத்திர"]) {
        return if ta { "பயணம் முடிந்ததும் 1 முதல் 5 நட்சத்திரம் வரை ஓட்டுநருக்கு மதிப்பீடு கொடுக்கலாம்.".into() }
            else { "After the trip ends you can rate the driver from 1 to 5 stars.".into() };
    }
    if has(&["contact","phone number","email","address","office","தொடர்பு","முகவரி","மின்னஞ்சல்"]) {
        return if ta { "YT Cabs, 54, Velliyampalayam, Vettamangalam West, Noyyal Post, Karur, Tamil Nadu 639117. கைபேசி: 7904802980. மின்னஞ்சல்: Yathvika.toursandtravels@gmail.com.".into() }
            else { "YT Cabs, 54, Velliyampalayam, Vettamangalam West, Noyyal Post, Karur, Tamil Nadu 639117. Phone: 7904802980. Email: Yathvika.toursandtravels@gmail.com.".into() };
    }
    if has(&["privacy","personal data","data leak","leak","தனிப்பட்ட தகவல","தகவல் பாதுகாப்ப"]) {
        return if ta { "உங்கள் தனிப்பட்ட தகவல் வெளியே யாருக்கும் கொடுக்கப்படாதுங்க. பயணத்திற்குத் தேவையான அளவு மட்டுமே ஓட்டுநர்/வாடிக்கையாளருக்குத் தெரியும்.".into() }
            else { "Your personal data is never shared outside. Only what is needed for the trip is visible to the driver/customer.".into() };
    }
    if has(&["joining","join fee","attach","cab attachment","சேர கட்டண","இணைக்க"]) {
        return if ta { "ஓட்டுநராகச் சேர joining fees கிடையாதுங்க. ஓட்டுநர் பகுதியில் பதிவு செய்து ஆவணங்களைப் போடுங்கள்; சரிபார்ப்பு மற்றும் நிர்வாகி ஒப்புதலுக்குப் பிறகு பயணங்கள் வரும்.".into() }
            else { "There is no joining fee to join as a driver. Register in the Driver section and upload your documents; trips come after verification and Admin approval.".into() };
    }
    if has(&["book","login","register","முன்பதிவு","உள்நுழை","பதிவு"]) {
        return if ta { "முதலில் பெயர், கைபேசி எண், கடவுச்சொல் கொடுத்து உள்நுழையுங்கள் அல்லது பதிவு செய்யுங்கள். பிறகு ஏறும் இடம், இறங்கும் இடம் போட்டு முன்பதிவு செய்யுங்கள். அருகில் உள்ள வாகனத்திற்கு முன்பதிவு தானாகச் செல்லும்.".into() }
            else { "First login or register with name, mobile number and password. Then enter pickup and drop and book — the booking goes automatically to a nearby cab.".into() };
    }
    if has(&["driver","ஓட்டுநர்"]) {
        return if ta { "ஓட்டுநராகச் சேர, மேலே உள்ள ஓட்டுநர் பகுதியில் பதிவு செய்து உரிமம், RC, அனுமதி, காப்பீடு, மாசுக் கட்டுப்பாடு படங்களைப் போடுங்கள். நிர்வாகி ஒப்புதலுக்குப் பிறகு பயணங்கள் வரும்.".into() }
            else { "To join as a driver, register in the Driver section with licence, RC, permit, insurance and pollution photos. Trips come after Admin approval.".into() };
    }
    if ta { format!("வணக்கம்! YT Cabs உதவி. நகர எல்லைக்குள் முதல் 5 km ₹{} மட்டும். கட்டணம், முன்பதிவு, ரத்து, காத்திருப்பு பற்றிக் கேளுங்கள்.",first5) }
    else { format!("Hello! YT Cabs support. First 5 km within city limits is ₹{} only. Ask me about fare, booking, cancellation or waiting.",first5) }
}
fn leak_check(text: &str) -> bool {
    // true = leak found (10-digit number other than public phone, or UPI id)
    let digits_only: Vec<char> = text.chars().collect();
    let mut run = String::new();
    for c in digits_only.iter().chain(std::iter::once(&' ')) {
        if c.is_ascii_digit() { run.push(*c); }
        else {
            if run.len()==10 && run!="7904802980" { return true; }
            run.clear();
        }
    }
    let lower = text.to_lowercase();
    ["@oksbi","@okhdfcbank","@okicici","@okaxis","@paytm","@ybl","@upi"].iter().any(|s| lower.contains(s))
}
fn support_reply(app: &App, msg: &str, history: &Value, lang_in: &str) -> Value {
    let switch_to = detect_support_lang_switch(msg);
    let mut lang = switch_to.unwrap_or(lang_in).to_string();
    if support_lang_name(&lang).is_none() { lang = "ta".into(); }
    let words = msg.split_whitespace().count();
    let lower = msg.to_lowercase();
    if switch_to.is_some() && words<=5 && !msg.contains('?')
        && !["fare","offer","book","price","cab","கட்டண","சலுகை","முன்பதிவு"].iter().any(|w| lower.contains(w)) {
        return json!({"reply":support_confirm(&lang),"ai":false,"lang":lang});
    }
    let (settings, avail_count, avail_types) = {
        let db = app.db.lock().unwrap();
        let (c,t) = live_availability(&db);
        (db.get("settings").cloned().unwrap_or_else(default_settings), c, t)
    };
    if let Some(fare) = support_fare_reply(app,&settings,msg,history,&lang) {
        return json!({"reply":fare,"ai":false,"lang":lang});
    }
    let (pct,_,date) = todays_offer(&app.cfg);
    let first5 = setting(&settings,"first5Fare",100.0).round() as i64;
    let waiting = setting(&settings,"waitingPerHour",100.0).round() as i64;
    let empty_rate = setting(&settings,"emptyRate",10.0).round() as i64;
    let empty_free = setting(&settings,"emptyFreeKm",2.0);
    let hist: String = history.as_array().map(|a| {
        let start = a.len().saturating_sub(6);
        a[start..].iter().map(|h| format!("{}: {}",
            if gs(h,"role")=="user" {"Customer"} else {"Support"},
            gs(h,"text").chars().take(300).collect::<String>())).collect::<Vec<_>>().join("\n")
    }).unwrap_or_default();
    let avail_text = if avail_count>0 {
        let types: Vec<String> = avail_types.iter().filter(|(_,n)| **n>0)
            .map(|(t,n)| format!("{}: {}",t,n)).collect();
        format!("{} cab(s) available now ({}). If asked about availability, happily say a cab is available now with this count/types and ask their pickup and drop place. Never guarantee a specific cab, arrival time or that it will still be free when they book.",avail_count,types.join(", "))
    } else {
        "0 cabs online right now. If asked about availability, honestly say only: cab not available at this location, and ask them to try again in a little while. Never mention any distance/radius limit. Never claim a cab is available.".into()
    };
    let lang_name = support_lang_name(&lang).unwrap_or("Tamil");
    let prompt = format!(r#"You are the smart customer-support assistant for "YT Cabs" (helping both customers and drivers), a cab booking service in Karur, Tamil Nadu, India. Reply in {lang_reply}, short (max 4 sentences), warm and helpful, at most one emoji, answer clearly first, end with one inviting question such as pickup and drop place. Never pressure, exaggerate or promise a cab/time you cannot guarantee. Understand Tanglish/misspelled messages; use conversation context; if ambiguous ask ONE short clarifying question; never invent features, prices or policies.
PRIVACY (strict): never reveal any person's personal data — no owner/admin/other customer or driver names, personal phones, UPI IDs or personal addresses. Only public business contact: YT Cabs, 54, Velliyampalayam, Vettamangalam West, Noyyal Post, Karur, Tamil Nadu 639117, phone 7904802980, email Yathvika.toursandtravels@gmail.com. Never share another person's trip/location/wallet, commission or per-km rates. Never ask OTP/password/card/bank details in chat.
LIVE AVAILABILITY (checked just now, use exactly this): {avail_text}
Knowledge: customers register/login before booking; enter pickup/drop, approx fare estimate shown, final fare by odometer; Round Trip and Drop Taxi (one way, only over 50 km, no free waiting); TODAY'S OFFER {pct}% discount automatically on trips above 5 km booked today ({date}), first 5 km Rs {first5} fixed unchanged, toll/parking/empty not discounted — quote only this exact percentage. Empty/pickup: first {empty_free} km free, beyond Rs {empty_rate}/km. Waiting Rs {waiting}/hour; Round Trip over 50 km first waiting hour free. If no cab for pickup, customer sees only 'Cab not available at this location' — NEVER mention any distance/radius limit. Trip flow: driver accepts, customer sees driver/vehicle/rating/live location and random 4-digit start code; driver Reached, start odometer + photo (AI verified), enters code, Start Trip; End Trip with final odometer photo, bill breakup, downloadable bill, rating. Cancel free before trip start. SOS alerts Admin; emergency 112. Mini/Sedan/SUV. Drivers register with documents, AI check + Admin approval, online only with live GPS, wallet recharge any amount with screenshot+txn ID, zero balance = no new orders, NO joining fee. Duplicate screenshots/txn IDs rejected. Android apps exist; iPhone uses website. Help chat mic/voice in Indian languages; saying "Hindi bolo" switches only this chat. Personal data never shared outside.
If outside YT Cabs, politely say you can help only with YT Cabs booking/fare/trip questions.
{hist}Customer: {msg}
Support reply:"#,
        lang_reply = if lang=="en" { "simple English only".to_string() }
                     else { format!("simple {} only (native script)",lang_name) },
        avail_text=avail_text, pct=pct, date=date, first5=first5,
        empty_free=num(empty_free), empty_rate=empty_rate, waiting=waiting,
        hist=if hist.is_empty() { String::new() } else { format!("Conversation so far:\n{}\n",hist) },
        msg=msg);
    let out = ai_text(&app.cfg,&prompt,false)
        .and_then(|v| v.as_str().map(|s| s.to_string()));
    let clean = out.map(|t| t.split_whitespace().collect::<Vec<_>>().join(" "))
        .map(|t| t.chars().take(900).collect::<String>());
    match clean {
        Some(text) if !text.is_empty() && !leak_check(&text) =>
            json!({"reply":text,"ai":true,"lang":lang}),
        _ => {
            let db = app.db.lock().unwrap();
            json!({"reply":support_fallback(app,&db,msg,&lang),"ai":false,"lang":lang})
        }
    }
}

// ---------- daily ad ----------
fn daily_ad_fallback(app: &App, settings: &Value, lang: &str) -> Value {
    let ads: [(&str,(&str,&str),(&str,&str));7] = [
        ("🚕",("இன்றைய சிறப்பு!","நகர எல்லைக்குள் முதல் 5 km வெறும் ₹{f} மட்டும். இப்போதே முன்பதிவு செய்யுங்கள்!"),
              ("Today's special!","First 5 km within city limits for just ₹{f}. Book your cab now!")),
        ("✈️",("விமான நிலையப் பயணமா?","YT Cabs-இல் நம்பகமான வாகனம், நேரடி இருப்பிடம் பார்த்து நிம்மதியாகப் பயணம் செய்யுங்கள்."),
              ("Airport trip?","Ride with YT Cabs and watch your cab live on the map.")),
        ("🛣️",("வெளியூர்ப் பயணமா?","50 km-க்கு மேல் ஒரு வழிப் பயணம் உண்டு. ஏறும்/இறங்கும் இடம் போட்டுக் கட்டணம் பாருங்கள்!"),
              ("Outstation trip?","Drop Taxi available for trips over 50 km. Enter pickup & drop to see your fare!")),
        ("📍",("உங்கள் வாகனம் எங்கே?","முன்பதிவு செய்ததும் வாகனத்தின் நேரடி இருப்பிடம் வரைபடத்தில் தெரியும்."),
              ("Where is my cab?","After booking, watch your cab live on the map.")),
        ("🌙",("இரவுப் பயணமா?","YT Cabs உடன் பாதுகாப்பாக வீடு சேருங்கள். முதல் 5 km ₹{f} மட்டும்!"),
              ("Night ride?","Reach home safe with YT Cabs. First 5 km just ₹{f}!")),
        ("👨‍👩‍👧",("குடும்பப் பயணத்திற்கு","கரூரில் நம்பகமான வாகனம் — YT Cabs. இப்போதே முன்பதிவு செய்யுங்கள்!"),
              ("For family trips","Reliable cabs in Karur — YT Cabs. Book now!")),
        ("⚡",("உடனே வாகனம் வேண்டுமா?","அருகில் உள்ள வாகனத்திற்கு முன்பதிவு தானாகச் செல்லும். முதல் 5 km ₹{f}!"),
              ("Need a cab fast?","Your booking goes automatically to a nearby cab. First 5 km ₹{f}!")),
    ];
    let day = ist_days(now_ms());
    let (emoji,ta,en) = &ads[day.rem_euclid(7) as usize];
    let (pct,_,date) = todays_offer(&app.cfg);
    let first5 = setting(settings,"first5Fare",100.0).round() as i64;
    let (title,base) = if lang=="en" { en } else { ta };
    let text = format!("{}{}", base.replace("{f}",&first5.to_string()),
        if lang=="en" { format!(" 🎉 Today {}% OFF automatically on trips above 5 km!",pct) }
        else { format!(" 🎉 இன்று 5 km-க்கு மேல் பயணங்களுக்கு {}% தள்ளுபடி தானாகக் கிடைக்கும்!",pct) });
    json!({"emoji":emoji,"title":title.replace("{f}",&first5.to_string()),
        "text":text,"date":date,"offerPct":pct,"ai":false})
}
fn daily_ad(app: &App, lang: &str) -> Value {
    let date = ist_date_key(now_ms());
    let key = format!("{}|{}",date,lang);
    if let Some((ad,until)) = app.ad_cache.lock().unwrap().get(&key) {
        if *until > now_ms() { return ad.clone(); }
    }
    let settings = { let db = app.db.lock().unwrap();
        db.get("settings").cloned().unwrap_or_else(default_settings) };
    let mut ad = daily_ad_fallback(app,&settings,lang);
    let (pct,theme,_) = todays_offer(&app.cfg);
    if !app.cfg.gemini_key.is_empty() || !app.cfg.groq_key.is_empty() {
        let first5 = setting(&settings,"first5Fare",100.0).round() as i64;
        let prompt = format!("Write ONE short advertisement for \"YT Cabs\", a cab service in Karur, Tamil Nadu, for {}. Language: {}. TODAY'S OFFER: {}% discount applied automatically to every trip above 5 km booked today, for all customers. Theme/angle for today: {}. The advertisement MUST mention exactly \"{}%\" and that it applies automatically to trips above 5 km. Use ONLY these true facts: today's {}% offer above 5 km; first 5 km within city limits Rs {} (no discount on that); live cab tracking on map; Drop Taxi for trips over 50 km; booking across Tamil Nadu; toll/parking extra. Do NOT invent any other discount, percentage, free ride, coupon, phone number, or person's name. Reply ONLY JSON: {{\"emoji\":\"one emoji\",\"title\":\"max 6 words\",\"text\":\"max 30 words, includes {}% and above 5 km, ends with a call to book\"}}",
            date, if lang=="en" {"simple English only"} else {"Tamil only (Tamil script)"},
            pct, theme, pct, pct, first5, pct);
        if let Some(out) = ai_text(&app.cfg,&prompt,true) {
            let title: String = gs(&out,"title").trim().chars().take(80).collect();
            let text: String = gs(&out,"text").trim().chars().take(260).collect();
            let all = format!("{} {}",title,text);
            let lower = all.to_lowercase();
            // every % number must be today's exact offer
            let mut pcts_ok = all.contains(&format!("{}%",pct));
            for (i,c) in all.char_indices() {
                if c=='%' {
                    let before: String = all[..i].chars().rev()
                        .take_while(|ch| ch.is_ascii_digit()||*ch=='.')
                        .collect::<String>().chars().rev().collect();
                    if before.parse::<f64>().map(|v| v!=pct as f64).unwrap_or(true) { pcts_ok = false; }
                }
            }
            let indic_other = all.chars().any(|c| ('\u{0900}'..='\u{097F}').contains(&c)
                || ('\u{0C00}'..='\u{0C7F}').contains(&c) || ('\u{0C80}'..='\u{0CFF}').contains(&c)
                || ('\u{0D00}'..='\u{0D7F}').contains(&c));
            let has_tamil = all.chars().any(|c| ('\u{0B80}'..='\u{0BFF}').contains(&c));
            let bad = !pcts_ok
                || lower.contains("coupon") || lower.contains("free ride")
                || all.contains("இலவசப் பயணம்") || leak_check(&all)
                || all.contains('@') || lower.contains("http")
                || !(lower.contains("5 km") || all.contains("5 கி"))
                || if lang=="en" { indic_other || has_tamil } else { indic_other || !has_tamil };
            if !title.is_empty() && !text.is_empty() && !bad {
                ad = json!({"emoji":gs(&out,"emoji").chars().take(4).collect::<String>(),
                    "title":title,"text":text,"date":date,"offerPct":pct,"ai":true});
            }
        }
    }
    let ttl = if gb(&ad,"ai") { 12*3600_000 } else { 3600_000 };
    app.ad_cache.lock().unwrap().insert(key,(ad.clone(),now_ms()+ttl));
    ad
}


fn data_file_path() -> PathBuf {
    if let Ok(v) = std::env::var("DATA_FILE") { if !v.is_empty() { return PathBuf::from(v); } }
    if let Ok(v) = std::env::var("RAILWAY_VOLUME_MOUNT_PATH") {
        if !v.is_empty() { return PathBuf::from(v).join("data.json"); }
    }
    PathBuf::from("data.json")
}
const MAX_BODY: usize = 15*1024*1024;
fn assign_booking(db: &mut Value, bk_id: &str, driver_id: &str) -> bool {
    let Some(bi) = find_idx(arr(db,"bookings"),"id",bk_id) else { return false };
    {
        let bk = &mut arr_mut(db,"bookings")[bi];
        set(bk,"status",json!("accepted")); set(bk,"driverId",json!(driver_id));
        set(bk,"offerDriverId",Value::Null); set(bk,"offerExpires",Value::Null);
    }
    set_empty_charge(db,bk_id,driver_id);
    true
}
fn recharge_view(db: &Value, r: &Value) -> Value {
    let mut v = r.clone();
    let drv = arr(db,"drivers").iter().find(|d| gs(d,"id")==gs(r,"driverId"));
    set(&mut v,"driverName",json!(drv.map(|d| gs(d,"name")).unwrap_or_default()));
    set(&mut v,"driverPhone",json!(drv.map(|d| gs(d,"phone")).unwrap_or_default()));
    v
}

// ---------- HTTP layer ----------
struct Resp { status: u16, body: Vec<u8>, content_type: String, headers: Vec<(String,String)> }
fn json_resp(status: u16, v: Value) -> Resp {
    Resp{ status, body: v.to_string().into_bytes(), content_type: "application/json".into(), headers: vec![] }
}
fn err_resp(status: u16, ta: &str, en: &str, lang: &str) -> Resp {
    json_resp(status, json!({"error": if lang=="ta" {ta} else {en}}))
}
struct Req {
    method: String, path: String, query: HashMap<String,String>,
    headers: HashMap<String,String>, body: Value, raw: Vec<u8>, ip: String,
}
impl Req {
    fn e<'a>(&self, ta: &'a str, en: &'a str) -> &'a str { if self.lang()=="ta" {ta} else {en} }
    fn lang(&self) -> &str {
        let h = self.headers.get("x-lang").map(|s| s.as_str())
            .or_else(|| self.query.get("lang").map(|s| s.as_str())).unwrap_or("ta");
        if h=="en" {"en"} else {"ta"}
    }
}
fn login_reply(app: &App, req: &Req, role: &str, id: &str, name: &str, phone: &str) -> Resp {
    let token = new_session(&app.cfg,role,id,name,phone);
    let secure = if req.headers.get("x-forwarded-proto").map(|v| v.contains("https")).unwrap_or(false) { "; Secure" } else { "" };
    let mut r = json_resp(200, json!({"token":token,"name":name,"phone":phone}));
    r.headers.push(("Set-Cookie".into(),
        format!("yt_token_{}={}; Path=/; Max-Age={}; SameSite=Lax{}",role,percent_encode(&token),SESSION_MS/1000,secure)));
    r
}
fn apply_driver_profile_update(_app: &App, db: &mut Value, driver_id: &str, b: &Value, lang: &str)
    -> Result<(bool,Value), Resp> {
    let Some(di) = find_idx(arr(db,"drivers"),"id",driver_id) else {
        return Err(err_resp(404,"ஓட்டுநர் கிடைக்கவில்லை","Driver not found",lang));
    };
    let cur = arr(db,"drivers")[di].clone();
    let pick = |k:&str| if has(b,k) { gs(b,k).trim().to_string() } else { gs(&cur,k) };
    let (name,phone,vehicle_no) = (pick("name"),pick("phone"),pick("vehicleNo"));
    if name.is_empty() || vehicle_no.is_empty() {
        return Err(err_resp(400,"பெயர், வாகன எண் வேண்டும்","Name and vehicle number required",lang));
    }
    if digits(&phone).len()<10 {
        return Err(err_resp(400,"சரியான கைபேசி எண்ணைக் கொடுங்கள் (10 இலக்கம்)","Enter a valid mobile number (10 digits)",lang));
    }
    if arr(db,"drivers").iter().any(|x| gs(x,"id")!=driver_id && last10(&gs(x,"phone"))==last10(&phone)) {
        return Err(err_resp(409,"இந்தக் கைபேசி எண் ஏற்கனவே பதிவு செய்யப்பட்டுள்ளது","Phone already registered",lang));
    }
    if has(b,"password") && !gs(b,"password").is_empty() && gs(b,"password").len()<4 {
        return Err(err_resp(400,"கடவுச்சொல் குறைந்தது 4 எழுத்துகள் கொடுங்கள்","Password must be at least 4 characters",lang));
    }
    let mut docs_changed = name!=gs(&cur,"name") || vehicle_no!=gs(&cur,"vehicleNo")
        || (has(b,"photo") && !gs(b,"photo").is_empty() && gs(b,"photo")!=gs(&cur,"photo"));
    let mut docs = cur.get("docs").cloned().unwrap_or(json!({}));
    for k in ["licence","rc","permit","insurance","pollution"] {
        let Some(nd) = b.get("docs").and_then(|d| d.get(k)) else { continue };
        let cur_doc = docs.get(k).cloned().unwrap_or(json!({}));
        if has(nd,"img") && !gs(nd,"img").is_empty() && gs(nd,"img")!=gs(&cur_doc,"img") { docs_changed = true; }
        if has(nd,"expiry") && gs(nd,"expiry")!=gs(&cur_doc,"expiry") { docs_changed = true; }
        set(&mut docs,k,json!({
            "img":if has(nd,"img") && !gs(nd,"img").is_empty() { gs(nd,"img") } else { gs(&cur_doc,"img") },
            "expiry":if has(nd,"expiry") { gs(nd,"expiry") } else { gs(&cur_doc,"expiry") }}));
    }
    let d = &mut arr_mut(db,"drivers")[di];
    set(d,"name",json!(name)); set(d,"phone",json!(phone)); set(d,"vehicleNo",json!(vehicle_no));
    set(d,"docs",docs);
    if has(b,"carModel") { set(d,"carModel",json!(gs(b,"carModel").trim())); }
    if ["Mini","Sedan","SUV"].contains(&gs(b,"carType").as_str()) { set(d,"carType",json!(gs(b,"carType"))); }
    if has(b,"photo") && !gs(b,"photo").is_empty() { set(d,"photo",json!(gs(b,"photo"))); }
    if has(b,"password") && !gs(b,"password").is_empty() {
        let h = hash_pass(&gs(b,"password")); set(d,"passHash",json!(h));
    }
    set(d,"profileUpdatedAt",json!(now_ms()));
    let snapshot = arr(db,"drivers")[di].clone();
    Ok((docs_changed, snapshot))
}
fn odo_gate(app: &App, db: &mut Value, bk_id: &str, kind: &str, typed: f64, photo: &str, lang: &str)
    -> Result<Value, Resp> {
    let ai = verify_odometer(&app.cfg,photo,typed);
    if let Some(bi) = find_idx(arr(db,"bookings"),"id",bk_id) {
        let bk = &mut arr_mut(db,"bookings")[bi];
        set(bk,&format!("{}OdoAi",kind),ai.clone());
        let attempts = gi(bk,&format!("{}OdoAiAttempts",kind))+1;
        set(bk,&format!("{}OdoAiAttempts",kind),json!(attempts));
        if !photo.is_empty() { set(bk,&format!("{}Photo",kind),json!(photo)); }
    }
    app.save(db);
    match gs(&ai,"verdict").as_str() {
        "no_photo" => Err(json_resp(400,json!({"error":if lang=="ta"
            {"தூரமானிப் படம் கட்டாயம் — படம் எடுத்துப் போடுங்கள், AI சரிபார்க்கும்"}
            else {"Odometer photo is required — take a photo, AI will verify it"},
            "aiVerdict":"no_photo","aiReading":ai.get("aiReading").cloned().unwrap_or(Value::Null)}))),
        "mismatch" => Err(json_resp(400,json!({"error":if lang=="ta" {
                format!("❌ படத்தில் {} km தெரிகிறது, நீங்கள் {} km போட்டீர்கள் — சரியான எண்ணைப் போடுங்கள் அல்லது தெளிவாக மீண்டும் படம் எடுங்கள்",
                    ai.get("aiReading").cloned().unwrap_or(json!(0)), num(typed))
            } else {
                format!("❌ Photo shows {} km but you entered {} km — correct the number or retake a clear photo",
                    ai.get("aiReading").cloned().unwrap_or(json!(0)), num(typed))
            },"aiVerdict":"mismatch","aiReading":ai.get("aiReading").cloned().unwrap_or(Value::Null)}))),
        "unclear" => Err(json_resp(400,json!({"error":if lang=="ta"
            {"❌ படத்தில் தூரமானி எண் தெளிவாகத் தெரியவில்லை — அருகில், வெளிச்சத்தில், எண் முழுவதும் தெரியும்படி மீண்டும் படம் எடுங்கள்"}
            else {"❌ Odometer digits are not clear in the photo — retake close-up in good light with all digits visible"},
            "aiVerdict":"unclear","aiReading":ai.get("aiReading").cloned().unwrap_or(Value::Null)}))),
        _ => Ok(ai),
    }
}

const APP_VERSION: &str = r#"{"driverVersionCode":8,"driverVersionName":"1.7","driverApkUrl":"https://github.com/YT-cabs/yt-cabs/raw/main/yt-cabs-driver.apk","customerVersionCode":7,"customerVersionName":"1.6","customerApkUrl":"https://github.com/YT-cabs/yt-cabs/raw/main/yt-cabs-customer.apk"}"#;

fn handle_api(app: &App, req: &Req) -> Resp {
    let p = req.path.as_str();
    let b = &req.body;
    let lang = req.lang();
    // endpoints that do outbound AI/network work: handle before taking db lock
    match p {
        "/api/daily-ad" => {
            let mut ad = daily_ad(app,lang);
            let whatsapp = { let db = app.db.lock().unwrap();
                db.get("settings").map(|s| gs(s,"whatsappPhone")).unwrap_or_default() };
            set(&mut ad,"whatsappPhone",json!(whatsapp));
            return json_resp(200,ad);
        }
        "/api/support-chat" => {
            let msg: String = gs(b,"message").trim().chars().take(500).collect();
            if msg.is_empty() { return err_resp(400,"கேள்வியை எழுதுங்கள்","Type your question",lang); }
            let chat_lang = {
                let cl = gs(b,"chatLang"); let l = gs(b,"lang");
                if support_lang_name(&cl).is_some() { cl }
                else if support_lang_name(&l).is_some() { l } else { lang.to_string() }
            };
            let limited = {
                let now = now_ms();
                let mut hits = app.support_hits.lock().unwrap();
                let arr_h = hits.entry(req.ip.clone()).or_default();
                arr_h.retain(|t| now-t < 600_000);
                arr_h.push(now);
                let over = arr_h.len() > 15;
                if hits.len()>5000 { hits.clear(); }
                over
            };
            let history = b.get("history").cloned().unwrap_or(json!([]));
            if limited {
                let eff = detect_support_lang_switch(&msg).map(|s| s.to_string()).unwrap_or(chat_lang);
                let settings = { let db = app.db.lock().unwrap();
                    db.get("settings").cloned().unwrap_or_else(default_settings) };
                let reply = support_fare_reply(app,&settings,&msg,&history,&eff)
                    .unwrap_or_else(|| { let db = app.db.lock().unwrap();
                        support_fallback(app,&db,&msg,&eff) });
                return json_resp(429,json!({"error":req.e("சிறிது நேரம் கழித்து மீண்டும் கேளுங்கள்",
                    "Please wait a little and ask again"),"reply":reply,"lang":eff}));
            }
            return json_resp(200, support_reply(app,&msg,&history,&chat_lang));
        }
        _ => {}
    }

    let mut db = app.db.lock().unwrap();
    tick(&mut db);
    let me = auth(app,&mut db,&req.headers);
    let need = |role:&str, me:&Option<Me>| -> Option<Resp> {
        match me { Some(m) if role.is_empty() || m.role==role => None,
            _ => Some(err_resp(401,"முதலில் உள்நுழையுங்கள்","Login required",lang)) }
    };
    let settings = db.get("settings").cloned().unwrap_or_else(default_settings);

    match p {
        "/api/health" => json_resp(200,json!({"ok":true,
            "aiConfigured":!app.cfg.gemini_key.is_empty()||!app.cfg.groq_key.is_empty(),
            "groqConfigured":!app.cfg.groq_key.is_empty(),
            "razorpayEnabled":app.cfg.razorpay_enabled(),
            "customerOnlinePayEnabled":app.cfg.customer_pay_enabled(),
            "persistentData":std::env::var("DATA_FILE").is_ok()
                || std::env::var("RAILWAY_VOLUME_MOUNT_PATH").is_ok(),
            "engine":"rust"})),
        "/api/app-version" => json_resp(200, serde_json::from_str(APP_VERSION).unwrap()),
        "/api/device-ping" => {
            match record_device_ping(&mut db,b) {
                None => err_resp(400,"சரியான சாதன விவரம் வேண்டும்","Valid device ping required",lang),
                Some(key) => {
                    let blocked = sec_blocked(&db,"device",&key);
                    app.save(&db);
                    if blocked { json_resp(403,json!({"ok":false,"blocked":true})) }
                    else { json_resp(200,json!({"ok":true})) }
                }
            }
        }
        "/api/public-settings" => {
            let (pct,_,date) = todays_offer(&app.cfg);
            json_resp(200,json!({"first5Fare":settings.get("first5Fare").cloned().unwrap_or(json!(100)),
                "waitingPerHour":settings.get("waitingPerHour").cloned().unwrap_or(json!(100)),
                "dropMinKm":50,"emptyRate":settings.get("emptyRate").cloned().unwrap_or(json!(10)),
                "emptyFreeKm":settings.get("emptyFreeKm").cloned().unwrap_or(json!(2)),
                "sosPhone":gs(&settings,"sosPhone"),"whatsappPhone":gs(&settings,"whatsappPhone"),
                "offerPct":pct,"offerDate":date,"maxBookingRadiusKm":50,
                "customerOnlinePay":app.cfg.customer_pay_enabled()}))
        }
        "/api/razorpay/webhook" => {
            if app.cfg.rzp_webhook_secret.is_empty() {
                return json_resp(503,json!({"error":"webhook not configured"}));
            }
            let sig = req.headers.get("x-razorpay-signature").cloned().unwrap_or_default();
            if !rzp_sig_ok(&app.cfg.rzp_webhook_secret,&req.raw,&sig) {
                return json_resp(400,json!({"error":"bad signature"}));
            }
            let ev = gs(b,"event");
            let pay = b.get("payload").and_then(|x| x.get("payment")).and_then(|x| x.get("entity")).cloned();
            if let Some(pay) = pay {
                let order_id = gs(&pay,"order_id");
                if (ev=="payment.captured"||ev=="order.paid") && !order_id.is_empty() {
                    let amount_ok = |rec:&Value| (gn(&pay,"amount")/100.0).round()==gn(rec,"amount")
                        && gs(&pay,"currency")=="INR";
                    if let Some(r) = arr(&db,"recharges").iter()
                        .find(|x| gs(x,"gateway")=="razorpay" && gs(x,"orderId")==order_id).cloned() {
                        if amount_ok(&r) { credit_razorpay_recharge(&mut db,&gs(&r,"id"),&gs(&pay,"id")); }
                    }
                    if let Some(cp) = arr(&db,"payments").iter()
                        .find(|x| gs(x,"gateway")=="razorpay" && gs(x,"orderId")==order_id).cloned() {
                        if amount_ok(&cp) { settle_customer_payment(&mut db,&gs(&cp,"id"),&gs(&pay,"id")); }
                    }
                } else if ev=="payment.failed" && !order_id.is_empty() {
                    if let Some(ri) = arr(&db,"recharges").iter().position(|x|
                        gs(x,"gateway")=="razorpay" && gs(x,"orderId")==order_id) {
                        if gs(&arr(&db,"recharges")[ri],"status")!="approved" {
                            let r = &mut arr_mut(&mut db,"recharges")[ri];
                            set(r,"status",json!("failed")); set(r,"decidedAt",json!(now_ms()));
                        }
                    }
                    if let Some(pi) = arr(&db,"payments").iter().position(|x|
                        gs(x,"gateway")=="razorpay" && gs(x,"orderId")==order_id) {
                        if gs(&arr(&db,"payments")[pi],"status")=="created" {
                            let r = &mut arr_mut(&mut db,"payments")[pi];
                            set(r,"status",json!("failed")); set(r,"decidedAt",json!(now_ms()));
                        }
                    }
                }
            }
            app.save(&db);
            json_resp(200,json!({"ok":true}))
        }
        "/api/estimate" => {
            let km: f64 = req.query.get("km").and_then(|v| v.parse().ok()).unwrap_or(0.0);
            let tt = norm_trip_type(req.query.get("tripType").map(|s| s.as_str()).unwrap_or("round"));
            let drop_eligible = km > DROP_MIN_KM;
            let (pct,_,date) = todays_offer(&app.cfg);
            let common = json!({"waitingPerHour":settings.get("waitingPerHour").cloned().unwrap_or(json!(100)),
                "first5Fare":settings.get("first5Fare").cloned().unwrap_or(json!(100)),
                "emptyRate":settings.get("emptyRate").cloned().unwrap_or(json!(10)),
                "emptyFreeKm":settings.get("emptyFreeKm").cloned().unwrap_or(json!(2)),
                "offerPct":pct,"offerDate":date,
                "emptyNote":if lang=="ta" {
                    format!("ஏறும் இடத்திற்கு வாகனம் வரும் தூரம் முதல் {} km இலவசம்; அதற்கு மேல் km-க்கு ₹{} கூடுதல் (ஓட்டுநர் ஏற்றதும் சரியான கட்டணம் தெரியும்).",
                        num(setting(&settings,"emptyFreeKm",2.0)), num(setting(&settings,"emptyRate",10.0)))
                } else {
                    format!("Empty distance to pickup: first {} km free; beyond that ₹{}/km extra (exact charge shown once a driver accepts).",
                        num(setting(&settings,"emptyFreeKm",2.0)), num(setting(&settings,"emptyRate",10.0)))
                }});
            if tt=="drop" && !drop_eligible {
                let mut out = json!({"km":num(km),"tripType":tt,"fare":null,"grossFare":null,
                    "discount":0,"netFare":null,"dropEligible":false,"dropMinKm":50,
                    "message":req.e("ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். 50 km-க்குள் சென்று திரும்பும் பயணத்தைத் தேர்ந்தெடுங்கள்.",
                        "Drop Taxi is only for trips over 50 km. Within 50 km, choose Round Trip.")});
                if let (Some(o),Some(c)) = (out.as_object_mut(),common.as_object()) {
                    for (k,v) in c { o.insert(k.clone(),v.clone()); }
                }
                return json_resp(200,out);
            }
            let gross = fare_for(km,&settings,tt);
            let discount = if km>5.0 { (gross as f64*pct as f64/100.0).round() as i64 } else {0};
            let mut out = json!({"km":num(km),"tripType":tt,"fare":gross-discount,
                "grossFare":gross,"discount":discount,"netFare":gross-discount,
                "dropEligible":drop_eligible,"dropMinKm":50});
            if let (Some(o),Some(c)) = (out.as_object_mut(),common.as_object()) {
                for (k,v) in c { o.insert(k.clone(),v.clone()); }
            }
            json_resp(200,out)
        }
        "/api/register-customer" => {
            if gs(b,"name").is_empty() || gs(b,"phone").is_empty() || gs(b,"password").is_empty() {
                return err_resp(400,"பெயர், கைபேசி எண், கடவுச்சொல் வேண்டும்","Name, phone and password required",lang);
            }
            let existing = find_idx(arr(&db,"customers"),"phone",&gs(b,"phone"));
            if let Some(i) = existing {
                if !gs(&arr(&db,"customers")[i],"passHash").is_empty() {
                    return err_resp(409,"இந்தக் கைபேசி எண் ஏற்கனவே பதிவு செய்யப்பட்டுள்ளது","Phone already registered",lang);
                }
            }
            let (id,name,phone) = match existing {
                Some(i) => {
                    let c = &mut arr_mut(&mut db,"customers")[i];
                    set(c,"name",json!(gs(b,"name")));
                    let h = hash_pass(&gs(b,"password")); set(c,"passHash",json!(h));
                    del(c,"restored");
                    (gs(c,"id"),gs(c,"name"),gs(c,"phone"))
                }
                None => {
                    let c = json!({"id":uid(),"name":gs(b,"name"),"phone":gs(b,"phone"),
                        "passHash":hash_pass(&gs(b,"password"))});
                    let (id,name,phone) = (gs(&c,"id"),gs(&c,"name"),gs(&c,"phone"));
                    arr_mut(&mut db,"customers").push(c);
                    (id,name,phone)
                }
            };
            app.save(&db);
            login_reply(app,req,"customer",&id,&name,&phone)
        }
        "/api/login-customer" | "/api/login-driver" => {
            let is_customer = p.ends_with("customer");
            let who = format!("{}:{}",if is_customer {"customer"} else {"driver"},gs(b,"phone"));
            if sec_blocked(&db,"login",&who) || sec_blocked(&db,"login",&format!("ip:{}",req.ip)) {
                return err_resp(429,"பல தவறான முயற்சிகள் — 30 நிமிடம் கழித்து முயலுங்கள்",
                    "Too many failed attempts — try again in 30 minutes",lang);
            }
            let list_key = if is_customer {"customers"} else {"drivers"};
            let user = arr(&db,list_key).iter().find(|x| gs(x,"phone")==gs(b,"phone")).cloned();
            let ok = user.as_ref().map(|u| check_pass(&gs(b,"password"),&gs(u,"passHash"))).unwrap_or(false);
            if !ok {
                login_failed(&mut db,&req.ip,&who,if is_customer {"Customer login"} else {"Driver login"});
                app.save(&db);
                return err_resp(401,"கைபேசி எண் அல்லது கடவுச்சொல் தவறு","Wrong phone/password",lang);
            }
            let user = user.unwrap();
            login_succeeded(&mut db,&who);
            if !is_customer && gs(&user,"status")!="approved" {
                app.save(&db);
                return if gs(&user,"status")=="pending" {
                    err_resp(403,"ஒப்புதலுக்காகக் காத்திருக்கிறது","Pending approval",lang)
                } else { err_resp(403,"தடுக்கப்பட்டுள்ளது","Blocked",lang) };
            }
            app.save(&db);
            login_reply(app,req,if is_customer {"customer"} else {"driver"},
                &gs(&user,"id"),&gs(&user,"name"),&gs(&user,"phone"))
        }
        "/api/login-admin" => {
            if sec_blocked(&db,"login","admin") || sec_blocked(&db,"login",&format!("ip:{}",req.ip)) {
                return err_resp(429,"பல தவறான முயற்சிகள் — 30 நிமிடம் கழித்து முயலுங்கள்",
                    "Too many failed attempts — try again in 30 minutes",lang);
            }
            if app.cfg.admin_password.is_empty() || gs(b,"password")!=app.cfg.admin_password {
                login_failed(&mut db,&req.ip,"admin","Admin login");
                app.save(&db);
                return err_resp(401,"நிர்வாகிக் கடவுச்சொல் தவறு","Wrong admin password",lang);
            }
            login_succeeded(&mut db,"admin");
            app.save(&db);
            login_reply(app,req,"admin","admin","","")
        }
        "/api/me" => {
            let Some(me) = me.clone() else {
                return err_resp(401,"முதலில் உள்நுழையுங்கள்","Login required",lang);
            };
            let user = match me.role.as_str() {
                "customer" => arr(&db,"customers").iter().find(|x| gs(x,"id")==me.id).cloned(),
                "driver" => arr(&db,"drivers").iter().find(|x| gs(x,"id")==me.id).cloned(),
                _ => None,
            };
            let name = user.as_ref().map(|u| gs(u,"name")).filter(|s| !s.is_empty()).unwrap_or(me.name.clone());
            let phone = user.as_ref().map(|u| gs(u,"phone")).filter(|s| !s.is_empty()).unwrap_or(me.phone.clone());
            let mut out = json!({"role":me.role,"id":me.id,"name":name,"phone":phone});
            if me.exp==0 || me.exp < now_ms()+SESSION_MS/2 {
                set(&mut out,"token",json!(new_session(&app.cfg,&me.role,&me.id,&name,&phone)));
            }
            json_resp(200,out)
        }
        "/api/logout" => {
            let roles: Vec<&str> = if ["customer","driver","admin"].contains(&gs(b,"role").as_str()) {
                vec![match gs(b,"role").as_str() {"customer"=>"customer","driver"=>"driver",_=>"admin"}]
            } else { vec!["customer","driver","admin"] };
            let mut r = json_resp(200,json!({"ok":true}));
            for role in roles {
                r.headers.push(("Set-Cookie".into(),
                    format!("yt_token_{}=; Path=/; Max-Age=0; SameSite=Lax",role)));
            }
            r
        }
        "/api/register-driver" => {
            if gs(b,"name").is_empty() || gs(b,"phone").is_empty()
                || gs(b,"password").is_empty() || gs(b,"vehicleNo").is_empty() {
                return err_resp(400,"பெயர், கைபேசி எண், கடவுச்சொல், வாகன எண் வேண்டும்",
                    "Name, phone, password and vehicle number required",lang);
            }
            let existing = find_idx(arr(&db,"drivers"),"phone",&gs(b,"phone"));
            if let Some(i) = existing {
                if !gs(&arr(&db,"drivers")[i],"passHash").is_empty() {
                    return err_resp(409,"இந்தக் கைபேசி எண் ஏற்கனவே பதிவு செய்யப்பட்டுள்ளது","Phone already registered",lang);
                }
            }
            let old = existing.map(|i| arr(&db,"drivers")[i].clone());
            let mut d = json!({"id":old.as_ref().map(|o| gs(o,"id")).filter(|s| !s.is_empty()).unwrap_or_else(uid),
                "name":gs(b,"name"),"phone":gs(b,"phone"),"passHash":hash_pass(&gs(b,"password")),
                "photo":gs(b,"photo"),"docs":b.get("docs").cloned().unwrap_or(json!({})),
                "vehicleNo":gs(b,"vehicleNo"),"carModel":gs(b,"carModel"),
                "carType":if gs(b,"carType").is_empty() {"Sedan".into()} else {gs(b,"carType")},
                "status":"pending","online":false,"lat":null,"lng":null,"locAt":0,
                "ratingSum":0,"ratingCount":0,
                "walletBalance":old.as_ref().map(|o| gn(o,"walletBalance")).unwrap_or(0.0),
                "walletHistory":old.as_ref().and_then(|o| o.get("walletHistory")).cloned().unwrap_or(json!([])),
                "onlineSince":null,
                "lastOnlineAt":old.as_ref().and_then(|o| o.get("lastOnlineAt")).cloned().unwrap_or(Value::Null),
                "lastOfflineAt":old.as_ref().and_then(|o| o.get("lastOfflineAt")).cloned().unwrap_or(Value::Null),
                "onlineByDay":old.as_ref().and_then(|o| o.get("onlineByDay")).cloned().unwrap_or(json!({})),
                "onlineSessionsByDay":old.as_ref().and_then(|o| o.get("onlineSessionsByDay")).cloned().unwrap_or(json!({})),
                "totalOnlineMs":old.as_ref().map(|o| gi(o,"totalOnlineMs")).unwrap_or(0),
                "onlineSessionCount":old.as_ref().map(|o| gi(o,"onlineSessionCount")).unwrap_or(0)});
            // AI doc check outside the lock would be nicer; verify is bounded (30s)
            // and registration is rare — keep it simple and correct.
            let ai = verify_driver_docs(&app.cfg,&d);
            let overall = gs(&ai,"overall");
            set(&mut d,"aiDocs",ai);
            match existing {
                Some(i) => { arr_mut(&mut db,"drivers")[i] = d; }
                None => arr_mut(&mut db,"drivers").push(d),
            }
            app.save(&db);
            json_resp(200,json!({"ok":true,"status":"pending","aiOverall":overall}))
        }
        "/api/book" => {
            if let Some(r) = need("customer",&me) { return r; }
            let me = me.clone().unwrap();
            let Some(cust) = arr(&db,"customers").iter().find(|c| gs(c,"id")==me.id).cloned() else {
                return err_resp(401,"முதலில் உள்நுழையுங்கள்","Login required",lang);
            };
            if gs(b,"pickup").is_empty() || gs(b,"drop").is_empty() {
                return err_resp(400,"ஏறும் இடமும் இறங்கும் இடமும் வேண்டும்","Pickup and drop required",lang);
            }
            if has(b,"tripType") && !["round","drop"].contains(&gs(b,"tripType").as_str()) {
                return err_resp(400,"பயண வகை சரியில்லை","Trip type must be round or drop",lang);
            }
            let tt = norm_trip_type(&gs(b,"tripType"));
            if tt=="drop" && !(gn(b,"estKm")>DROP_MIN_KM) {
                return err_resp(400,"ஒரு வழிப் பயணம் 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். 50 km-க்குள் சென்று திரும்பும் பயணத்தைத் தேர்ந்தெடுங்கள்.",
                    "Drop Taxi is only for trips over 50 km. Within 50 km, choose Round Trip.",lang);
            }
            let (plat,plng) = (b.get("pickupLat").and_then(|x| x.as_f64()),
                               b.get("pickupLng").and_then(|x| x.as_f64()));
            let (Some(plat),Some(plng)) = (plat,plng) else {
                return json_resp(400,json!({"error":req.e(
                    "ஏறும் இடத்தைப் பரிந்துரையில் இருந்து தேர்ந்தெடுங்கள் அல்லது இருப்பிடத்தை அனுமதிக்கவும்",
                    "Please select the pickup place from suggestions or allow location"),
                    "code":"pickup_location_required"}));
            };
            let near = eligible_drivers(&db,Some((plat,plng))).into_iter()
                .find(|(_,dist)| *dist<=MAX_BOOKING_RADIUS_KM);
            if near.is_none() {
                return json_resp(409,json!({"error":req.e("இந்த இடத்தில் வாகனம் இல்லை",
                    "Cab not available at this location"),"code":"driver_not_available"}));
            }
            let (pct,_,date) = todays_offer(&app.cfg);
            let est_km = gn(b,"estKm");
            let est_gross = if est_km!=0.0 { Some(fare_for(est_km,&settings,tt)) } else { None };
            let est_discount = match est_gross {
                Some(g) if est_km>5.0 => (g as f64*pct as f64/100.0).round() as i64, _ => 0 };
            let bk = json!({"id":uid(),"code":code10(),"customerId":gs(&cust,"id"),
                "name":gs(&cust,"name"),"phone":gs(&cust,"phone"),
                "pickup":gs(b,"pickup"),"drop":gs(b,"drop"),
                "pickupLat":plat,"pickupLng":plng,
                "dropLat":b.get("dropLat").cloned().unwrap_or(Value::Null),
                "dropLng":b.get("dropLng").cloned().unwrap_or(Value::Null),
                "tripType":tt,
                "estKm":if est_km!=0.0 {num(est_km)} else {Value::Null},
                "estFare":est_gross.map(|g| json!(g-est_discount)).unwrap_or(Value::Null),
                "estGrossFare":est_gross.map(|g| json!(g)).unwrap_or(Value::Null),
                "estDiscount":est_discount,"offerPct":pct,"offerDate":date,
                "when":gs(b,"when"),"status":"waiting","startPin":rand_pin(),
                "driverId":null,"offeredTo":[],"radiusStage":0,
                "emptyKm":null,"emptyCharge":null,"createdAt":now_ms(),"sos":[]});
            let bk_id = gs(&bk,"id");
            arr_mut(&mut db,"bookings").push(bk);
            dispatch(&mut db,&bk_id);
            app.save(&db);
            json_resp(200,json!({"booking":booking_view(app,&mut db,&bk_id,"customer")}))
        }
        "/api/lookup" => {
            if let Some(r) = need("customer",&me) { return r; }
            let me = me.clone().unwrap();
            let bk = arr(&db,"bookings").iter().find(|x| gs(x,"customerId")==me.id
                && gs(x,"phone")==gs(b,"phone")
                && gs(x,"code")==gs(b,"code").to_uppercase()).cloned();
            match bk {
                None => err_resp(404,"கிடைக்கவில்லை","Not found",lang),
                Some(bk) => json_resp(200,json!({"booking":booking_view(app,&mut db,&gs(&bk,"id"),"customer")})),
            }
        }
        "/api/my-bookings" => {
            if let Some(r) = need("customer",&me) { return r; }
            let me = me.clone().unwrap();
            let ids: Vec<String> = arr(&db,"bookings").iter()
                .filter(|x| gs(x,"customerId")==me.id).map(|x| gs(x,"id")).collect();
            let start = ids.len().saturating_sub(20);
            let views: Vec<Value> = ids[start..].iter().rev()
                .map(|id| booking_view(app,&mut db,id,"customer")).collect();
            json_resp(200,json!({"bookings":views}))
        }
        "/api/cancel-booking" => {
            if let Some(r) = need("customer",&me) { return r; }
            let me = me.clone().unwrap();
            let idx = arr(&db,"bookings").iter().position(|x| gs(x,"customerId")==me.id
                && gs(x,"id")==gs(b,"bookingId")
                && (gs(b,"code").is_empty() || gs(x,"code")==gs(b,"code").to_uppercase()));
            let Some(bi) = idx else {
                return err_resp(404,"முன்பதிவு கிடைக்கவில்லை","Booking not found",lang);
            };
            let status = gs(&arr(&db,"bookings")[bi],"status");
            if !["waiting","offered","accepted","reached","odo_saved"].contains(&status.as_str()) {
                return if status=="cancelled" {
                    err_resp(400,"முன்பதிவு ஏற்கனவே ரத்து செய்யப்பட்டது","Booking already cancelled",lang)
                } else {
                    err_resp(400,"பயணம் தொடங்கிவிட்டது — இப்போது ரத்து செய்ய முடியாது",
                        "Trip already started — cannot cancel now",lang)
                };
            }
            let bk_id = gs(&arr(&db,"bookings")[bi],"id");
            {
                let bk = &mut arr_mut(&mut db,"bookings")[bi];
                let cancelled_driver = if has(bk,"driverId") { bk.get("driverId").cloned() }
                    else { bk.get("offerDriverId").cloned() };
                set(bk,"cancelledDriverId",cancelled_driver.unwrap_or(Value::Null));
                set(bk,"status",json!("cancelled")); set(bk,"cancelledAt",json!(now_ms()));
                set(bk,"cancelledBy",json!("customer"));
                set(bk,"offerDriverId",Value::Null); set(bk,"offerExpires",Value::Null);
            }
            app.save(&db);
            json_resp(200,json!({"ok":true,"booking":booking_view(app,&mut db,&bk_id,"customer")}))
        }
        "/api/rate" => {
            if let Some(r) = need("customer",&me) { return r; }
            let me = me.clone().unwrap();
            let idx = arr(&db,"bookings").iter().position(|x| gs(x,"customerId")==me.id
                && gs(x,"id")==gs(b,"bookingId") && gs(x,"code")==gs(b,"code").to_uppercase());
            let Some(bi) = idx.filter(|&i| gs(&arr(&db,"bookings")[i],"status")=="completed") else {
                return err_resp(400,"பயணம் முடியவில்லை","Trip not completed",lang);
            };
            let stars = gn(b,"stars");
            let rating = if stars==0.0 {5.0} else {stars}.clamp(1.0,5.0);
            let driver_id = gs(&arr(&db,"bookings")[bi],"driverId");
            let already = gb(&arr(&db,"bookings")[bi],"rated");
            {
                let bk = &mut arr_mut(&mut db,"bookings")[bi];
                set(bk,"rating",num(rating));
                if !already { set(bk,"rated",json!(true)); }
            }
            if !already {
                if let Some(di) = find_idx(arr(&db,"drivers"),"id",&driver_id) {
                    let d = &mut arr_mut(&mut db,"drivers")[di];
                    let sum = gn(d,"ratingSum")+rating; set(d,"ratingSum",num(sum));
                    let cnt = gi(d,"ratingCount")+1; set(d,"ratingCount",json!(cnt));
                }
            }
            app.save(&db);
            json_resp(200,json!({"ok":true}))
        }
        "/api/sos" => {
            let Some(bi) = find_idx(arr(&db,"bookings"),"id",&gs(b,"bookingId")) else {
                return err_resp(404,"கிடைக்கவில்லை","Not found",lang);
            };
            arr_mut(&mut arr_mut(&mut db,"bookings")[bi],"sos").push(json!({
                "by":if gs(b,"by").is_empty() {"customer".into()} else {gs(b,"by")},
                "lat":b.get("lat").cloned().unwrap_or(Value::Null),
                "lng":b.get("lng").cloned().unwrap_or(Value::Null),"at":now_ms()}));
            app.save(&db);
            json_resp(200,json!({"ok":true,"sosPhone":gs(&settings,"sosPhone")}))
        }
        "/api/customer/razorpay-order" | "/api/customer/razorpay-verify" => {
            if let Some(r) = need("customer",&me) { return r; }
            let me = me.clone().unwrap();
            if !app.cfg.customer_pay_enabled() {
                return json_resp(503,json!({"error":req.e("ஆன்லைன் கட்டணம் இன்னும் இயக்கப்படவில்லை",
                    "Online payment not enabled yet"),"customerOnlinePayEnabled":false}));
            }
            if p.ends_with("razorpay-order") {
                let bk = arr(&db,"bookings").iter().find(|x| gs(x,"id")==gs(b,"bookingId")
                    && gs(x,"customerId")==me.id
                    && (gs(b,"code").is_empty() || gs(x,"code")==gs(b,"code").to_uppercase())).cloned();
                let Some(bk) = bk.filter(|x| gs(x,"status")=="completed"
                    && x.get("bill").map(|bill| gn(bill,"total")>0.0).unwrap_or(false)) else {
                    return err_resp(400,"பயணம் முடிந்த பிறகே செலுத்த முடியும்",
                        "Pay after the trip is completed",lang);
                };
                if bk.get("onlinePayment").map(|o| gs(o,"status")=="paid").unwrap_or(false) {
                    return err_resp(409,"ஏற்கனவே செலுத்தியாச்சு","Already paid",lang);
                }
                let drv = arr(&db,"drivers").iter().find(|d| gs(d,"id")==gs(&bk,"driverId")).cloned();
                if !driver_can_receive_online(drv.as_ref()) {
                    return err_resp(409,"இந்தப் பயணத்திற்கு ஆன்லைன் கட்டணம் இல்லை — பணமாகச் செலுத்துங்கள்",
                        "Online payment unavailable for this trip — please pay cash",lang);
                }
                let drv = drv.unwrap();
                let amount = bk.get("bill").map(|x| gn(x,"total").round() as i64).unwrap_or(0);
                let commission = bk.get("bill").map(|x| gn(x,"commission").round() as i64)
                    .unwrap_or(0).clamp(0,amount);
                let driver_amount = amount - commission;
                if let Some(fresh) = arr(&db,"payments").iter().find(|x|
                    gs(x,"bookingId")==gs(&bk,"id") && gs(x,"status")=="created"
                    && now_ms()-gi(x,"createdAt")<900_000).cloned() {
                    return json_resp(200,json!({"ok":true,"keyId":app.cfg.rzp_key_id,
                        "orderId":gs(&fresh,"orderId"),"amount":amount*100,"currency":"INR",
                        "name":"YT Cabs","description":"Trip payment","paymentId":gs(&fresh,"id")}));
                }
                let pay_id = uid();
                let transfers = if driver_amount>0 {
                    json!([{"account":drv.get("payout").map(|x| gs(x,"linkedAccountId")).unwrap_or_default(),
                        "amount":driver_amount*100,"currency":"INR",
                        "notes":{"bookingId":gs(&bk,"id"),"purpose":"YT Cabs trip payment"},
                        "linked_account_notes":["purpose"],"on_hold":false}])
                } else { json!([]) };
                // NOTE: outbound call while holding db lock (rare, bounded 20s).
                match razorpay_create_order(&app.cfg,amount,&format!("yt_trip_{}",pay_id),
                    json!({"bookingId":gs(&bk,"id"),"paymentId":pay_id,"purpose":"YT Cabs trip payment"}),
                    Some(transfers)) {
                    Some(order) => {
                        arr_mut(&mut db,"payments").push(json!({"id":pay_id,
                            "bookingId":gs(&bk,"id"),"customerId":me.id,"driverId":gs(&drv,"id"),
                            "amount":amount,"commission":commission,"driverAmount":driver_amount,
                            "gateway":"razorpay","status":"created","createdAt":now_ms(),
                            "orderId":gs(&order,"id")}));
                        app.save(&db);
                        json_resp(200,json!({"ok":true,"keyId":app.cfg.rzp_key_id,
                            "orderId":gs(&order,"id"),"amount":amount*100,"currency":"INR",
                            "name":"YT Cabs","description":"Trip payment","paymentId":pay_id}))
                    }
                    None => err_resp(502,"கட்டணம் தொடங்க முடியவில்லை — மீண்டும் முயலுங்கள் அல்லது பணமாகச் செலுத்துங்கள்",
                        "Could not start payment — retry or pay cash",lang),
                }
            } else {
                let pay = arr(&db,"payments").iter().find(|x| gs(x,"gateway")=="razorpay"
                    && gs(x,"orderId")==gs(b,"razorpay_order_id")
                    && gs(x,"customerId")==me.id).cloned();
                let Some(pay) = pay else {
                    return err_resp(404,"கட்டணம் கிடைக்கவில்லை","Payment not found",lang);
                };
                let data = format!("{}|{}",gs(&pay,"orderId"),gs(b,"razorpay_payment_id"));
                if !rzp_sig_ok(&app.cfg.rzp_key_secret,data.as_bytes(),&gs(b,"razorpay_signature")) {
                    return err_resp(400,"கட்டண உறுதி தோல்வி","Payment verification failed",lang);
                }
                settle_customer_payment(&mut db,&gs(&pay,"id"),&gs(b,"razorpay_payment_id"));
                app.save(&db);
                let status = arr(&db,"payments").iter().find(|x| gs(x,"id")==gs(&pay,"id"))
                    .map(|x| gs(x,"status")).unwrap_or_default();
                json_resp(200,json!({"ok":true,"status":status,
                    "booking":booking_view(app,&mut db,&gs(&pay,"bookingId"),"customer")}))
            }
        }
        _ if p.starts_with("/api/driver/") => handle_driver(app,req,&mut db,&me),
        _ if p.starts_with("/api/admin/") => handle_admin(app,req,&mut db,&me),
        _ => err_resp(404,"தெரியாத கோரிக்கை","Unknown request",lang),
    }
}

fn handle_driver(app: &App, req: &Req, db: &mut Value, me: &Option<Me>) -> Resp {
    let b = &req.body;
    let lang = req.lang();
    let Some(me) = me.clone().filter(|m| m.role=="driver") else {
        return err_resp(401,"முதலில் உள்நுழையுங்கள்","Login required",lang);
    };
    let Some(di) = find_idx(arr(db,"drivers"),"id",&me.id) else {
        return err_resp(401,"முதலில் உள்நுழையுங்கள்","Login required",lang);
    };
    let settings = db.get("settings").cloned().unwrap_or_else(default_settings);
    match req.path.as_str() {
        "/api/driver/location" => {
            // ONLINE only with live GPS (Node parity)
            let (lat,lng) = (b.get("lat").and_then(|v| v.as_f64()),
                             b.get("lng").and_then(|v| v.as_f64()));
            let (Some(lat),Some(lng)) = (lat,lng) else {
                return err_resp(400,"சரியான இருப்பிடம் வேண்டும்","Valid GPS location required",lang);
            };
            if lat.abs()>90.0 || lng.abs()>180.0 {
                return err_resp(400,"சரியான இருப்பிடம் வேண்டும்","Valid GPS location required",lang);
            }
            if sec_blocked(db,"driver",&me.id) {
                set_driver_online(&mut arr_mut(db,"drivers")[di],false);
                app.save(db);
                return json_resp(403,json!({"online":false,"blocked":true,
                    "error":req.e("பாதுகாப்புக் காரணத்தால் தடுக்கப்பட்டுள்ளது — நிர்வாகியைத் தொடர்பு கொள்ளுங்கள்",
                        "Blocked by AI Security — contact Admin")}));
            }
            let now = now_ms();
            let cur = arr(db,"drivers")[di].clone();
            if gb(&cur,"online") && has(&cur,"lat") && gi(&cur,"locAt")>0 && now>gi(&cur,"locAt") {
                let dist = haversine(gn(&cur,"lat"),gn(&cur,"lng"),lat,lng);
                let speed = dist/((now-gi(&cur,"locAt")) as f64/3_600_000.0);
                if dist>2.0 && speed>200.0 {
                    let mut strikes: Vec<i64> = arr(&cur,"gpsStrikes").iter()
                        .filter_map(|x| x.as_i64()).filter(|x| now-x<3_600_000).collect();
                    strikes.push(now);
                    let n = strikes.len();
                    set(&mut arr_mut(db,"drivers")[di],"gpsStrikes",json!(strikes));
                    sec_log(db,"fake_gps",if n>=3 {"high"} else {"medium"},&me.id,
                        &format!("Fake GPS suspected: {} ({}) moved {:.1} km at {} km/h (strike {}/3)",
                            gs(&cur,"name"),gs(&cur,"phone"),dist,speed.round() as i64,n));
                    if n>=3 {
                        sec_block(db,"driver",&me.id,0,
                            &format!("Fake GPS: {} ({})",gs(&cur,"name"),gs(&cur,"phone")));
                        set_driver_online(&mut arr_mut(db,"drivers")[di],false);
                        app.save(db);
                        return json_resp(403,json!({"online":false,"blocked":true,
                            "error":req.e("போலி GPS கண்டறியப்பட்டது — நிர்வாகியைத் தொடர்பு கொள்ளுங்கள்",
                                "Fake GPS detected — contact Admin")}));
                    }
                    app.save(db);
                    return json_resp(200,json!({"online":gb(&arr(db,"drivers")[di],"online"),
                        "blocked":driver_blocked(&arr(db,"drivers")[di]),"gpsWarning":true}));
                }
            }
            {
                let d = &mut arr_mut(db,"drivers")[di];
                set(d,"lat",json!(lat)); set(d,"lng",json!(lng)); set(d,"locAt",json!(now));
            }
            set_driver_online(&mut arr_mut(db,"drivers")[di],true);
            app.save(db);
            tick(db);
            json_resp(200,json!({"online":true,
                "blocked":driver_blocked(&arr(db,"drivers")[di])}))
        }
        "/api/driver/offline" => {
            set_driver_online(&mut arr_mut(db,"drivers")[di],false);
            app.save(db);
            json_resp(200,json!({"online":false}))
        }
        "/api/driver/state" => {
            let d = arr(db,"drivers")[di].clone();
            let mut me_view = pub_driver(&d);
            if let (Some(o),Some(st)) = (me_view.as_object_mut(),online_stats(&d).as_object()) {
                for (k,v) in st { o.insert(k.clone(),v.clone()); }
            }
            set(&mut me_view,"walletBalance",num(wallet_balance(&d)));
            set(&mut me_view,"profileUpdatedAt",
                d.get("profileUpdatedAt").cloned().unwrap_or(Value::Null));
            let mut docs_view = json!({});
            for k in ["licence","rc","permit","insurance","pollution"] {
                let doc = d.get("docs").and_then(|x| x.get(k));
                set(&mut docs_view,k,json!({
                    "expiry":doc.map(|x| gs(x,"expiry")).unwrap_or_default(),
                    "hasImg":doc.map(|x| !gs(x,"img").is_empty()).unwrap_or(false)}));
            }
            set(&mut me_view,"docs",docs_view);
            let ai_view = match d.get("aiDocs") {
                Some(ai) => {
                    let mut docs = json!({});
                    if let Some(m) = ai.get("docs").and_then(|x| x.as_object()) {
                        for (k,v) in m { set(&mut docs,k,json!({"verdict":gs(v,"verdict")})); }
                    }
                    json!({"overall":gs(ai,"overall"),
                        "checkedAt":ai.get("checkedAt").cloned().unwrap_or(Value::Null),
                        "docs":docs})
                }
                None => Value::Null,
            };
            set(&mut me_view,"aiDocs",ai_view);
            let offer_id = arr(db,"bookings").iter()
                .find(|x| gs(x,"status")=="offered" && gs(x,"offerDriverId")==me.id)
                .map(|x| gs(x,"id"));
            let active_id = arr(db,"bookings").iter()
                .find(|x| gs(x,"driverId")==me.id
                    && ["accepted","reached","odo_saved","started"].contains(&gs(x,"status").as_str()))
                .map(|x| gs(x,"id"));
            let mut done_ids: Vec<String> = arr(db,"bookings").iter()
                .filter(|x| gs(x,"driverId")==me.id && gs(x,"status")=="completed")
                .map(|x| gs(x,"id")).collect();
            done_ids = done_ids[done_ids.len().saturating_sub(200)..].to_vec();
            done_ids.reverse();
            let mut cancelled_ids: Vec<String> = arr(db,"bookings").iter()
                .filter(|x| gs(x,"status")=="cancelled"
                    && (gs(x,"driverId")==me.id || gs(x,"cancelledDriverId")==me.id))
                .map(|x| gs(x,"id")).collect();
            cancelled_ids = cancelled_ids[cancelled_ids.len().saturating_sub(200)..].to_vec();
            cancelled_ids.reverse();
            let strip = |app:&App,db:&mut Value,id:&str| {
                let mut v = booking_view(app,db,id,"driver");
                del(&mut v,"startPhoto"); del(&mut v,"endPhoto"); del(&mut v,"proofImg");
                v
            };
            let done: Vec<Value> = done_ids.iter().map(|id| strip(app,db,id)).collect();
            let cancelled: Vec<Value> = cancelled_ids.iter().map(|id| strip(app,db,id)).collect();
            let mut recharge_views: Vec<Value> = arr(db,"recharges").iter()
                .filter(|r| gs(r,"driverId")==me.id).map(|r| json!({
                    "id":gs(r,"id"),"amount":r.get("amount").cloned().unwrap_or(json!(0)),
                    "txnId":r.get("txnId").cloned().unwrap_or(Value::Null),
                    "status":gs(r,"status"),
                    "gateway":if gs(r,"gateway").is_empty() {"upi".into()} else {gs(r,"gateway")},
                    "createdAt":gi(r,"createdAt"),
                    "decidedAt":r.get("decidedAt").cloned().unwrap_or(Value::Null),
                    "aiVerdict":r.get("ai").map(|a| gs(a,"verdict")).filter(|s| !s.is_empty())
                        .map(|s| json!(s)).unwrap_or(Value::Null)})).collect();
            recharge_views = recharge_views[recharge_views.len().saturating_sub(100)..].to_vec();
            recharge_views.reverse();
            json_resp(200,json!({"me":me_view,
                "wallet":{"balance":num(wallet_balance(&d)),
                    "history":wallet_history_view(db,&d,200),"recharges":recharge_views},
                "razorpayEnabled":app.cfg.razorpay_enabled(),
                "customerOnlinePayEnabled":app.cfg.customer_pay_enabled(),
                "payout":payout_view(&d),
                "offer":offer_id.map(|id| booking_view(app,db,&id,"driver")).unwrap_or(Value::Null),
                "active":active_id.map(|id| booking_view(app,db,&id,"driver")).unwrap_or(Value::Null),
                "done":done,"cancelled":cancelled,"upiId":gs(&settings,"upiId")}))
        }
        "/api/driver/profile-update" => {
            match apply_driver_profile_update(app,db,&me.id,b,lang) {
                Err(r) => r,
                Ok((changed,_)) => {
                    if changed {
                        let snapshot = arr(db,"drivers")[di].clone();
                        let ai = verify_driver_docs(&app.cfg,&snapshot);
                        set(&mut arr_mut(db,"drivers")[di],"aiDocs",ai);
                    }
                    app.save(db);
                    let d = arr(db,"drivers")[di].clone();
                    let mut me_view = pub_driver(&d);
                    if let (Some(o),Some(st)) = (me_view.as_object_mut(),online_stats(&d).as_object()) {
                        for (k,v) in st { o.insert(k.clone(),v.clone()); }
                    }
                    json_resp(200,json!({"ok":true,"reverified":changed,
                        "aiOverall":d.get("aiDocs").map(|a| gs(a,"overall"))
                            .filter(|x| !x.is_empty()).map(|x| json!(x)).unwrap_or(Value::Null),
                        "me":me_view}))
                }
            }
        }
        "/api/driver/payout-account" => {
            if !app.cfg.customer_pay_enabled() {
                return json_resp(503,json!({"error":req.e("ஆன்லைன் கட்டணம் இன்னும் இயக்கப்படவில்லை",
                    "Online payment not enabled yet"),"customerOnlinePayEnabled":false}));
            }
            let name = gs(b,"beneficiaryName").trim().to_string();
            let acc: String = gs(b,"accountNumber").chars().filter(|c| !c.is_whitespace()).collect();
            let ifsc = gs(b,"ifsc").trim().to_uppercase();
            let email = gs(b,"email").trim().to_string();
            if name.chars().count()<4 {
                return err_resp(400,"வங்கிக் கணக்கில் உள்ள பெயரைச் சரியாகப் போடுங்கள்",
                    "Enter the exact name on the bank account",lang);
            }
            if !(5..=20).contains(&acc.len()) || !acc.chars().all(|c| c.is_ascii_digit()) {
                return err_resp(400,"வங்கிக் கணக்கு எண்ணைச் சரியாகப் போடுங்கள்",
                    "Enter a valid bank account number",lang);
            }
            if !(ifsc.len()==11 && ifsc[..4].chars().all(|c| c.is_ascii_alphabetic())
                 && ifsc.as_bytes()[4]==b'0'
                 && ifsc[5..].chars().all(|c| c.is_ascii_alphanumeric())) {
                return err_resp(400,"வங்கிக் குறியீட்டைச் சரியாகப் போடுங்கள்",
                    "Enter a valid IFSC code",lang);
            }
            if !email.is_empty() && !(email.contains('@') && email.rsplit('.').next()
                .map(|t| t.len()>=2).unwrap_or(false)) {
                return err_resp(400,"மின்னஞ்சலைச் சரியாகப் போடுங்கள்","Enter a valid email",lang);
            }
            if !gb(b,"tncAccepted") {
                return err_resp(400,"விதிகளை ஏற்றுக் குறியிடுங்கள்","Please accept the terms",lang);
            }
            let mut body = json!({"type":"route","tnc_accepted":true,
                "reference_id":format!("yt_driver_{}",me.id),
                "legal_business_name":name,"business_type":"individual",
                "phone":gs(&arr(db,"drivers")[di],"phone"),
                "notes":{"driverId":me.id,"purpose":"YT Cabs driver payout"},
                "settlement_accounts":[{"method":"bank_account","bank_account":{
                    "account_number":acc,"beneficiary_name":name,"ifsc_code":ifsc,
                    "routing_code_type":"ifsc","routing_code":ifsc,
                    "currency":"INR","is_default":true}}]});
            if !email.is_empty() { set(&mut body,"email",json!(email)); }
            let idem = format!("yt-driver-{}-{}-{}",me.id,&acc[acc.len()-4..],ifsc);
            match razorpay_api(&app.cfg,"/v2/accounts",&body,Some(&idem)) {
                Some(out) if !gs(&out,"id").is_empty() => {
                    set(&mut arr_mut(db,"drivers")[di],"payout",json!({
                        "linkedAccountId":gs(&out,"id"),
                        "status":if gs(&out,"status").is_empty() {"created".into()} else {gs(&out,"status")},
                        "bankLast4":&acc[acc.len()-4..],"ifsc":ifsc,
                        "beneficiaryName":name,"updatedAt":now_ms()}));
                    app.save(db);
                    json_resp(200,json!({"ok":true,"payout":payout_view(&arr(db,"drivers")[di])}))
                }
                _ => err_resp(502,"வங்கி விவரம் சேமிக்க முடியவில்லை — எண்ணையும் குறியீட்டையும் சரிபார்த்து மீண்டும் முயலுங்கள்",
                    "Could not save bank details — check account number and IFSC and retry",lang),
            }
        }
        "/api/driver/razorpay-order" => {
            if !app.cfg.razorpay_enabled() {
                return json_resp(503,json!({"error":req.e("ஆன்லைன் கட்டணம் இன்னும் இயக்கப்படவில்லை",
                    "Online payment not enabled yet"),"razorpayEnabled":false}));
            }
            let amount = gn(b,"amount").round() as i64;
            if !(1..=100_000).contains(&amount) {
                return err_resp(400,"₹1 முதல் ₹1,00,000 வரை நிரப்பலாம்",
                    "Recharge amount must be between ₹1 and ₹1,00,000",lang);
            }
            let rec_id = uid();
            match razorpay_create_order(&app.cfg,amount,&format!("yt_wallet_{}",rec_id),
                json!({"driverId":me.id,"rechargeId":rec_id,"purpose":"YT Cabs wallet recharge"}),None) {
                Some(order) => {
                    arr_mut(db,"recharges").push(json!({"id":rec_id,"driverId":me.id,
                        "amount":amount,"txnId":Value::Null,"screenshot":Value::Null,
                        "gateway":"razorpay","status":"created","createdAt":now_ms(),
                        "orderId":gs(&order,"id")}));
                    app.save(db);
                    json_resp(200,json!({"ok":true,"keyId":app.cfg.rzp_key_id,
                        "orderId":gs(&order,"id"),"amount":amount*100,"currency":"INR",
                        "name":"YT Cabs","description":"Wallet recharge","rechargeId":rec_id}))
                }
                None => err_resp(502,"கட்டணம் தொடங்க முடியவில்லை — மீண்டும் முயலுங்கள்",
                    "Could not start payment — please retry",lang),
            }
        }
        "/api/driver/razorpay-verify" => {
            if !app.cfg.razorpay_enabled() {
                return json_resp(503,json!({"error":req.e("ஆன்லைன் கட்டணம் இன்னும் இயக்கப்படவில்லை",
                    "Online payment not enabled yet"),"razorpayEnabled":false}));
            }
            let rec = arr(db,"recharges").iter().find(|x| gs(x,"gateway")=="razorpay"
                && gs(x,"orderId")==gs(b,"razorpay_order_id") && gs(x,"driverId")==me.id).cloned();
            let Some(rec) = rec else {
                return err_resp(404,"கட்டணம் கிடைக்கவில்லை","Payment not found",lang);
            };
            let data = format!("{}|{}",gs(&rec,"orderId"),gs(b,"razorpay_payment_id"));
            if !rzp_sig_ok(&app.cfg.rzp_key_secret,data.as_bytes(),&gs(b,"razorpay_signature")) {
                return err_resp(400,"கட்டண உறுதி தோல்வி","Payment verification failed",lang);
            }
            credit_razorpay_recharge(db,&gs(&rec,"id"),&gs(b,"razorpay_payment_id"));
            app.save(db);
            let status = arr(db,"recharges").iter().find(|x| gs(x,"id")==gs(&rec,"id"))
                .map(|x| gs(x,"status")).unwrap_or_default();
            json_resp(200,json!({"ok":true,"status":status,
                "balance":num(wallet_balance(&arr(db,"drivers")[di]))}))
        }
        "/api/driver/wallet-recharge" => {
            let amount = gn(b,"amount").round() as i64;
            if amount<=0 {
                return err_resp(400,"நிரப்பும் தொகை வேண்டும் (எவ்வளவு வேண்டுமானாலும்)",
                    "Recharge amount required (any amount)",lang);
            }
            if gs(b,"proofImg").is_empty() {
                return err_resp(400,"கட்டணப் படம் வேண்டும்","Payment screenshot proof required",lang);
            }
            if gs(b,"txnId").is_empty() {
                return err_resp(400,"பரிவர்த்தனை எண் வேண்டும்","UPI transaction ID required",lang);
            }
            if txn_already_used(db,&gs(b,"txnId"),"") {
                return err_resp(409,"இந்தப் பரிவர்த்தனை எண் ஏற்கனவே பயன்படுத்தப்பட்டது",
                    "Duplicate transaction id",lang);
            }
            let ai = verify_payment_screenshot(&app.cfg,&gs(&settings,"upiId"),
                amount as f64,&gs(b,"proofImg"),&gs(b,"txnId"),"driver wallet recharge");
            let ai_txn = ai.get("extracted").map(|e| gs(e,"txnId")).unwrap_or_default();
            if !ai_txn.is_empty() && ai_txn!=gs(b,"txnId") && txn_already_used(db,&ai_txn,"") {
                return err_resp(409,"இந்தப் பரிவர்த்தனை எண் ஏற்கனவே பயன்படுத்தப்பட்டது",
                    "Duplicate transaction id (AI check)",lang);
            }
            let rec_id = uid();
            let ai_amount = ai.get("extracted").map(|e| gn(e,"amount")).unwrap_or(0.0);
            let auto = gs(&ai,"verdict")=="correct" && ai_amount==amount as f64
                && (ai_txn.is_empty() || ai_txn==gs(b,"txnId"));
            let mut rec = json!({"id":rec_id,"driverId":me.id,"amount":amount,
                "proofImg":gs(b,"proofImg"),"txnId":gs(b,"txnId"),
                "status":if auto {"approved"} else {"pending"},
                "ai":ai.clone(),"createdAt":now_ms()});
            if auto { set(&mut rec,"autoApproved",json!(true));
                      set(&mut rec,"decidedAt",json!(now_ms())); }
            arr_mut(db,"recharges").push(rec);
            if auto {
                wallet_txn(&mut arr_mut(db,"drivers")[di],"recharge",amount as f64,
                    "Wallet recharge (AI auto-approved)",
                    json!({"rechargeId":rec_id,"txnId":gs(b,"txnId")}));
            }
            app.save(db);
            tick(db);
            json_resp(200,json!({"ok":true,
                "recharge":{"id":rec_id,"amount":amount,
                    "status":if auto {"approved"} else {"pending"},"autoApproved":auto},
                "aiVerdict":gs(&ai,"verdict"),
                "balance":num(wallet_balance(&arr(db,"drivers")[di]))}))
        }
        "/api/driver/accept" => {
            let Some(bi) = arr(db,"bookings").iter().position(|x| gs(x,"id")==gs(b,"bookingId")
                && gs(x,"offerDriverId")==me.id && gs(x,"status")=="offered") else {
                return err_resp(400,"இந்தப் பயண வாய்ப்பு முடிந்தது","Offer expired",lang);
            };
            if driver_blocked(&arr(db,"drivers")[di]) {
                return err_resp(403,"பணப்பை இருப்பு 0 — நிரப்புங்கள்",
                    "Wallet balance zero — please recharge",lang);
            }
            let bk_id = gs(&arr(db,"bookings")[bi],"id");
            assign_booking(db,&bk_id,&me.id);
            app.save(db);
            json_resp(200,json!({"booking":booking_view(app,db,&bk_id,"driver")}))
        }
        "/api/driver/reject" => {
            if let Some(bi) = arr(db,"bookings").iter().position(|x| gs(x,"id")==gs(b,"bookingId")
                && gs(x,"offerDriverId")==me.id) {
                let bk_id = gs(&arr(db,"bookings")[bi],"id");
                set(&mut arr_mut(db,"bookings")[bi],"offerDriverId",Value::Null);
                dispatch(db,&bk_id);
                app.save(db);
            }
            json_resp(200,json!({"ok":true}))
        }
        "/api/driver/reached" | "/api/driver/start-odo" | "/api/driver/start"
        | "/api/driver/end" | "/api/driver/commission-paid" => {
            let Some(bi) = find_idx(arr(db,"bookings"),"id",&gs(b,"bookingId")) else {
                return err_resp(404,"இந்த முன்பதிவு உங்களுடையது அல்ல","Booking not yours",lang);
            };
            let bk0 = arr(db,"bookings")[bi].clone();
            if gs(&bk0,"status")=="cancelled"
                && (gs(&bk0,"driverId")==me.id || gs(&bk0,"cancelledDriverId")==me.id) {
                return err_resp(400,"வாடிக்கையாளர் முன்பதிவை ரத்து செய்தார்",
                    "Booking cancelled by customer",lang);
            }
            if gs(&bk0,"driverId")!=me.id {
                return err_resp(404,"இந்த முன்பதிவு உங்களுடையது அல்ல","Booking not yours",lang);
            }
            let bk_id = gs(&bk0,"id");
            let status = gs(&bk0,"status");
            match req.path.as_str() {
                "/api/driver/reached" => {
                    if status!="accepted" {
                        return err_resp(400,"பயணம் ஏற்கப்படவில்லை","Trip not accepted",lang);
                    }
                    let bk = &mut arr_mut(db,"bookings")[bi];
                    set(bk,"status",json!("reached")); set(bk,"reachedAt",json!(now_ms()));
                    app.save(db);
                    json_resp(200,json!({"ok":true,"status":"reached"}))
                }
                "/api/driver/start-odo" => {
                    if !["reached","odo_saved"].contains(&status.as_str()) {
                        return err_resp(400,"முதலில் வாடிக்கையாளர் இடத்தை அடைந்ததும் \"வந்துவிட்டேன்\" அழுத்துங்கள்",
                            "Tap Reached at the customer location first",lang);
                    }
                    let typed = gn(b,"odo");
                    if !(typed>0.0) {
                        return err_resp(400,"தொடக்கத் தூரமானி km-ஐச் சரியாகப் போடுங்கள்",
                            "Enter the starting odometer km correctly",lang);
                    }
                    let ai = match odo_gate(app,db,&bk_id,"start",typed,&gs(b,"photo"),lang) {
                        Ok(ai) => ai, Err(r) => return r,
                    };
                    let Some(bi) = find_idx(arr(db,"bookings"),"id",&bk_id) else {
                        return err_resp(404,"கிடைக்கவில்லை","Not found",lang);
                    };
                    let bk = &mut arr_mut(db,"bookings")[bi];
                    set(bk,"status",json!("odo_saved")); set(bk,"startOdo",num(typed));
                    set(bk,"odoSavedAt",json!(now_ms())); set(bk,"startedAt",Value::Null);
                    if !gs(b,"photo").is_empty() { set(bk,"startPhoto",json!(gs(b,"photo"))); }
                    app.save(db);
                    json_resp(200,json!({"ok":true,"status":"odo_saved",
                        "startOdo":num(typed),"aiVerdict":gs(&ai,"verdict")}))
                }
                "/api/driver/start" => {
                    if status!="odo_saved" {
                        return err_resp(400,if status=="started"
                            {"பயணம் ஏற்கனவே தொடங்கிவிட்டது"} else {"பயணம் ஏற்கப்படவில்லை"},
                            if status=="started" {"Trip already started"} else {"Trip not accepted"},lang);
                    }
                    let odo = gn(&bk0,"startOdo");
                    if !(odo>0.0) {
                        return err_resp(400,"முதலில் தொடக்கத் தூரமானி km-ஐச் சேமியுங்கள்",
                            "Save the starting odometer km first",lang);
                    }
                    if gn(b,"odo")>0.0 && gn(b,"odo")!=odo {
                        return err_resp(400,"எண்ணை மாற்றினால் புது படத்துடன் மீண்டும் சேமியுங்கள் — AI சரிபார்க்கும்",
                            "If you change the reading, save again with a new photo — AI will verify it",lang);
                    }
                    if gs(&bk0,"startPin").is_empty() {
                        let pin = rand_pin();
                        set(&mut arr_mut(db,"bookings")[bi],"startPin",json!(pin));
                    }
                    let pin = gs(&arr(db,"bookings")[bi],"startPin");
                    if gs(b,"pin").trim()!=pin {
                        let bk = &mut arr_mut(db,"bookings")[bi];
                        let n = gi(bk,"pinAttempts")+1; set(bk,"pinAttempts",json!(n));
                        app.save(db);
                        return err_resp(400,"தொடக்கக் குறியீடு தவறு — வாடிக்கையாளரிடம் சரியான 4 இலக்கக் குறியீட்டைக் கேளுங்கள்",
                            "Wrong start code — ask the customer for the correct 4-digit code",lang);
                    }
                    let bk = &mut arr_mut(db,"bookings")[bi];
                    set(bk,"status",json!("started")); set(bk,"startOdo",num(odo));
                    set(bk,"startedAt",json!(now_ms()));
                    app.save(db);
                    json_resp(200,json!({"ok":true,"status":"started"}))
                }
                "/api/driver/end" => {
                    if status!="started" {
                        return err_resp(400,"பயணம் தொடங்கவில்லை","Trip not started",lang);
                    }
                    let typed = gn(b,"odo");
                    let km = typed - gn(&bk0,"startOdo");
                    if !(km>0.0) {
                        return err_resp(400,"முடிவு km தொடக்க km-ஐ விட அதிகமாக இருக்க வேண்டும்",
                            "Ending km must be more than starting km",lang);
                    }
                    if let Err(r) = odo_gate(app,db,&bk_id,"end",typed,&gs(b,"photo"),lang) {
                        return r;
                    }
                    let Some(bi) = find_idx(arr(db,"bookings"),"id",&bk_id) else {
                        return err_resp(404,"கிடைக்கவில்லை","Not found",lang);
                    };
                    let bk = arr(db,"bookings")[bi].clone();
                    let bill = bill_for(km,gn(b,"waitingHrs"),gn(b,"toll"),gn(b,"parking"),
                        &settings,&gs(&bk,"tripType"),gn(&bk,"emptyKm"),gn(&bk,"offerPct"));
                    let commission = gn(&bill,"commission");
                    {
                        let bk2 = &mut arr_mut(db,"bookings")[bi];
                        set(bk2,"endOdo",num(typed)); set(bk2,"bill",bill.clone());
                        set(bk2,"emptyKm",bill.get("emptyKm").cloned().unwrap_or(json!(0)));
                        set(bk2,"emptyCharge",bill.get("emptyCharge").cloned().unwrap_or(json!(0)));
                        set(bk2,"emptyChargeKm",bill.get("emptyChargeKm").cloned().unwrap_or(json!(0)));
                        set(bk2,"status",json!("completed"));
                        set(bk2,"completedAt",json!(now_ms()));
                        set(bk2,"paymentStatus",json!("unpaid"));
                        set(bk2,"paymentMethod",json!("cash"));
                        set(bk2,"onlinePayment",json!({"status":"unpaid","method":"cash"}));
                        if !gs(b,"photo").is_empty() { set(bk2,"endPhoto",json!(gs(b,"photo"))); }
                    }
                    if commission>0.0 {
                        wallet_txn(&mut arr_mut(db,"drivers")[di],"commission",-commission,
                            "Trip commission",
                            json!({"bookingId":bk_id,"pickup":gs(&bk,"pickup"),
                                "drop":gs(&bk,"drop"),"customerName":gs(&bk,"name"),
                                "km":bill.get("km").cloned().unwrap_or(Value::Null),
                                "fare":bill.get("total").cloned().unwrap_or(Value::Null),
                                "distanceFare":bill.get("distanceFare").cloned().unwrap_or(Value::Null),
                                "waitingCharge":bill.get("waitingCharge").cloned().unwrap_or(Value::Null),
                                "commissionBase":bill.get("commissionBase").cloned().unwrap_or(Value::Null),
                                "commissionPct":bill.get("commissionPct").cloned().unwrap_or(Value::Null),
                                "commission":num(commission),
                                "offerPct":bill.get("offerPct").cloned().unwrap_or(Value::Null),
                                "discount":bill.get("discount").cloned().unwrap_or(Value::Null)}));
                    }
                    let balance = wallet_balance(&arr(db,"drivers")[di]);
                    if let Some(bi) = find_idx(arr(db,"bookings"),"id",&bk_id) {
                        let bk2 = &mut arr_mut(db,"bookings")[bi];
                        set(bk2,"commissionPaid",json!(true));
                        set(bk2,"commissionVia",json!("wallet"));
                        set(bk2,"walletBalanceAfter",num(balance));
                    }
                    app.save(db);
                    json_resp(200,json!({"booking":booking_view(app,db,&bk_id,"driver"),
                        "walletBalance":num(balance)}))
                }
                _ => { // commission-paid (legacy proof route)
                    if gs(b,"proofImg").is_empty() {
                        return err_resp(400,"கட்டணப் படம் வேண்டும்","Screenshot proof required",lang);
                    }
                    if !gs(b,"txnId").is_empty() && txn_already_used(db,&gs(b,"txnId"),"") {
                        return err_resp(409,"இந்தப் பரிவர்த்தனை எண் ஏற்கனவே பயன்படுத்தப்பட்டது",
                            "Duplicate transaction id",lang);
                    }
                    let commission = bk0.get("bill").map(|x| gn(x,"commission")).unwrap_or(0.0);
                    let ai = verify_payment_screenshot(&app.cfg,&gs(&settings,"upiId"),
                        commission,&gs(b,"proofImg"),&gs(b,"txnId"),"trip commission");
                    let ai_txn = ai.get("extracted").map(|e| gs(e,"txnId")).unwrap_or_default();
                    if !ai_txn.is_empty() && arr(db,"bookings").iter().any(|x|
                        gs(x,"id")!=bk_id && (gs(x,"txnId")==ai_txn
                        || x.get("proofAi").and_then(|p| p.get("extracted"))
                            .map(|e| gs(e,"txnId")==ai_txn).unwrap_or(false))) {
                        return err_resp(409,"இந்தப் பரிவர்த்தனை எண் ஏற்கனவே பயன்படுத்தப்பட்டது",
                            "Duplicate transaction id (AI check)",lang);
                    }
                    let verdict = gs(&ai,"verdict");
                    if let Some(bi) = find_idx(arr(db,"bookings"),"id",&bk_id) {
                        let bk = &mut arr_mut(db,"bookings")[bi];
                        set(bk,"proofAi",ai);
                        set(bk,"proofImg",json!(gs(b,"proofImg")));
                        set(bk,"txnId",json!(if gs(b,"txnId").is_empty() {ai_txn} else {gs(b,"txnId")}));
                        set(bk,"commissionPaid",json!(true));
                        set(bk,"commissionPaidAt",json!(now_ms()));
                    }
                    app.save(db);
                    json_resp(200,json!({"ok":true,"aiVerdict":verdict}))
                }
            }
        }
        _ => err_resp(404,"தெரியாத கோரிக்கை","Unknown request",lang),
    }
}

fn handle_admin(app: &App, req: &Req, db: &mut Value, me: &Option<Me>) -> Resp {
    let b = &req.body;
    let lang = req.lang();
    if me.as_ref().map(|m| m.role.as_str())!=Some("admin") {
        return err_resp(401,"நிர்வாகி உள்நுழைவு வேண்டும்","Admin login required",lang);
    }
    match req.path.as_str() {
        "/api/admin/state" => {
            let today_start = ist_days(now_ms())*86_400_000-(5*3600_000+1800_000);
            let done_today: Vec<Value> = arr(db,"bookings").iter()
                .filter(|x| gs(x,"status")=="completed" && gi(x,"completedAt")>=today_start)
                .cloned().collect();
            let (pct,_,date) = todays_offer(&app.cfg);
            let drivers: Vec<Value> = arr(db,"drivers").iter()
                .map(|d| admin_driver(db,d)).collect();
            let bk_ids: Vec<String> = arr(db,"bookings").iter().map(|x| gs(x,"id")).collect();
            let start = bk_ids.len().saturating_sub(100);
            let bookings: Vec<Value> = bk_ids[start..].iter().rev()
                .map(|id| booking_view(app,db,id,"admin")).collect();
            let due_ids: Vec<String> = arr(db,"bookings").iter()
                .filter(|x| gs(x,"status")=="completed"
                    && x.get("bill").map(|b| gn(b,"commission")>0.0).unwrap_or(false)
                    && !gb(x,"commissionPaid")).map(|x| gs(x,"id")).collect();
            let commission_due: Vec<Value> = due_ids.iter()
                .map(|id| booking_view(app,db,id,"admin")).collect();
            let mut recharge_views: Vec<Value> = arr(db,"recharges").iter()
                .map(|r| recharge_view(db,r)).collect();
            recharge_views = recharge_views[recharge_views.len().saturating_sub(50)..].to_vec();
            recharge_views.reverse();
            let mut sos_list: Vec<Value> = Vec::new();
            for bk in arr(db,"bookings") {
                for entry in arr(bk,"sos") {
                    let mut v = entry.clone();
                    set(&mut v,"bookingId",json!(gs(bk,"id")));
                    set(&mut v,"phone",json!(gs(bk,"phone")));
                    set(&mut v,"pickup",json!(gs(bk,"pickup")));
                    sos_list.push(v);
                }
            }
            sos_list = sos_list[sos_list.len().saturating_sub(20)..].to_vec();
            sos_list.reverse();
            json_resp(200,json!({
                "settings":db.get("settings").cloned().unwrap_or_else(default_settings),
                "todayOffer":{"pct":pct,"date":date},
                "customers":arr(db,"customers").iter().map(|c| json!({
                    "id":gs(c,"id"),"name":gs(c,"name"),"phone":gs(c,"phone")})).collect::<Vec<_>>(),
                "drivers":drivers,"bookings":bookings,
                "today":{"trips":done_today.len(),
                    "revenue":num(done_today.iter()
                        .map(|x| x.get("bill").map(|b| gn(b,"total")).unwrap_or(0.0)).sum()),
                    "commission":num(done_today.iter()
                        .map(|x| x.get("bill").map(|b| gn(b,"commission")).unwrap_or(0.0)).sum())},
                "commissionDue":commission_due,
                "devices":device_stats(db),"security":security_stats(db),
                "recharges":recharge_views,"sos":sos_list}))
        }
        "/api/admin/security-unblock" => {
            let block_id = gs(b,"blockId");
            let before = db.get("security").map(|sec| arr(sec,"blocks").len()).unwrap_or(0);
            if let Some(sec) = db.get_mut("security") {
                let kept: Vec<Value> = arr(sec,"blocks").iter()
                    .filter(|x| gs(x,"id")!=block_id).cloned().collect();
                set(sec,"blocks",Value::Array(kept));
            }
            let after = db.get("security").map(|sec| arr(sec,"blocks").len()).unwrap_or(0);
            for i in 0..arr(db,"devices").len() {
                let key = gs(&arr(db,"devices")[i],"key");
                if !sec_blocked(db,"device",&key) {
                    set(&mut arr_mut(db,"devices")[i],"securityBlocked",json!(false));
                }
            }
            for i in 0..arr(db,"drivers").len() {
                let id = gs(&arr(db,"drivers")[i],"id");
                if !sec_blocked(db,"driver",&id) {
                    set(&mut arr_mut(db,"drivers")[i],"gpsStrikes",json!([]));
                }
            }
            sec_log(db,"admin_unblock","low",&block_id,"Admin unblocked");
            app.save(db);
            json_resp(200,json!({"ok":true,"removed":before-after}))
        }
        "/api/admin/driver-status" => {
            let Some(di) = find_idx(arr(db,"drivers"),"id",&gs(b,"driverId")) else {
                return err_resp(404,"ஓட்டுநர் கிடைக்கவில்லை","Driver not found",lang);
            };
            if !["approved","pending","blocked"].contains(&gs(b,"status").as_str()) {
                return err_resp(400,"நிலை சரியில்லை","Invalid status",lang);
            }
            let status = gs(b,"status");
            set(&mut arr_mut(db,"drivers")[di],"status",json!(status));
            if status!="approved" { set_driver_online(&mut arr_mut(db,"drivers")[di],false); }
            app.save(db);
            json_resp(200,json!({"ok":true}))
        }
        "/api/admin/add-driver" => {
            if gs(b,"name").is_empty() || gs(b,"phone").is_empty()
                || gs(b,"password").is_empty() || gs(b,"vehicleNo").is_empty() {
                return err_resp(400,"பெயர், கைபேசி எண், கடவுச்சொல், வாகன எண் வேண்டும்",
                    "Name, phone, password and vehicle number required",lang);
            }
            if arr(db,"drivers").iter().any(|d| last10(&gs(d,"phone"))==last10(&gs(b,"phone"))) {
                return err_resp(409,"இந்தக் கைபேசி எண் ஏற்கனவே பதிவு செய்யப்பட்டுள்ளது","Phone already registered",lang);
            }
            let mut d = json!({"id":uid(),"name":gs(b,"name"),"phone":gs(b,"phone"),
                "passHash":hash_pass(&gs(b,"password")),"photo":gs(b,"photo"),
                "docs":b.get("docs").cloned().unwrap_or(json!({})),
                "vehicleNo":gs(b,"vehicleNo"),"carModel":gs(b,"carModel"),
                "carType":if gs(b,"carType").is_empty() {"Sedan".into()} else {gs(b,"carType")},
                "status":"approved","online":false,"lat":null,"lng":null,"locAt":0,
                "ratingSum":0,"ratingCount":0,"walletBalance":0,"walletHistory":[],
                "onlineSince":null,"lastOnlineAt":null,"lastOfflineAt":null,
                "onlineByDay":{},"onlineSessionsByDay":{},"totalOnlineMs":0,"onlineSessionCount":0});
            let ai = verify_driver_docs(&app.cfg,&d);
            set(&mut d,"aiDocs",ai);
            let out = json!({"id":gs(&d,"id"),"name":gs(&d,"name"),"phone":gs(&d,"phone")});
            arr_mut(db,"drivers").push(d);
            app.save(db);
            json_resp(200,json!({"ok":true,"driver":out}))
        }
        "/api/admin/driver-profile-update" => {
            let driver_id = gs(b,"driverId");
            let Some(di) = find_idx(arr(db,"drivers"),"id",&driver_id) else {
                return err_resp(404,"ஓட்டுநர் கிடைக்கவில்லை — பக்கத்தைப் புதுப்பித்து மீண்டும் முயலுங்கள்",
                    "Driver not found — refresh the page and try again",lang);
            };
            if has(b,"status") && !["approved","blocked","pending"].contains(&gs(b,"status").as_str()) {
                return err_resp(400,"சரியான நிலை இல்லை","Invalid status (approved/blocked)",lang);
            }
            let wallet_adjust = if gs(b,"walletAdjust").is_empty() && !b.get("walletAdjust")
                .map(|v| v.is_number()).unwrap_or(false) { 0 }
                else { gn(b,"walletAdjust").round() as i64 };
            match apply_driver_profile_update(app,db,&driver_id,b,lang) {
                Err(r) => r,
                Ok((changed,_)) => {
                    if changed {
                        let snapshot = arr(db,"drivers")[di].clone();
                        let ai = verify_driver_docs(&app.cfg,&snapshot);
                        set(&mut arr_mut(db,"drivers")[di],"aiDocs",ai);
                    }
                    if has(b,"status") {
                        let status = gs(b,"status");
                        set(&mut arr_mut(db,"drivers")[di],"status",json!(status.clone()));
                        if status!="approved" {
                            set_driver_online(&mut arr_mut(db,"drivers")[di],false);
                        }
                    }
                    if wallet_adjust!=0 {
                        let note = { let n = gs(b,"walletNote");
                            if n.is_empty() {"Admin manual adjust".into()} else {n} };
                        wallet_txn(&mut arr_mut(db,"drivers")[di],"manual",
                            wallet_adjust as f64,&note,json!({}));
                    }
                    app.save(db);
                    tick(db);
                    let d = arr(db,"drivers")[di].clone();
                    json_resp(200,json!({"ok":true,"reverified":changed,
                        "aiOverall":d.get("aiDocs").map(|a| gs(a,"overall"))
                            .filter(|x| !x.is_empty()).map(|x| json!(x)).unwrap_or(Value::Null),
                        "driver":admin_driver(db,&d),
                        "walletBalance":num(wallet_balance(&d))}))
                }
            }
        }
        "/api/admin/wallet-recharge-decide" => {
            let Some(ri) = find_idx(arr(db,"recharges"),"id",&gs(b,"rechargeId")) else {
                return err_resp(404,"நிரப்பல் கிடைக்கவில்லை","Recharge not found",lang);
            };
            if gs(&arr(db,"recharges")[ri],"status")!="pending" {
                return err_resp(409,"ஏற்கனவே முடிவு செய்யப்பட்டது",
                    &format!("Already {}",gs(&arr(db,"recharges")[ri],"status")),lang);
            }
            let rec = arr(db,"recharges")[ri].clone();
            let Some(di) = find_idx(arr(db,"drivers"),"id",&gs(&rec,"driverId")) else {
                return err_resp(404,"ஓட்டுநர் கிடைக்கவில்லை","Driver not found",lang);
            };
            match gs(b,"decision").as_str() {
                "approved" => {
                    set(&mut arr_mut(db,"recharges")[ri],"status",json!("approved"));
                    wallet_txn(&mut arr_mut(db,"drivers")[di],"recharge",gn(&rec,"amount"),
                        "Wallet recharge approved",
                        json!({"rechargeId":gs(&rec,"id"),"txnId":gs(&rec,"txnId")}));
                }
                "rejected" => set(&mut arr_mut(db,"recharges")[ri],"status",json!("rejected")),
                _ => return err_resp(400,"முடிவு சரியில்லை",
                    "Decision must be approved or rejected",lang),
            }
            set(&mut arr_mut(db,"recharges")[ri],"decidedAt",json!(now_ms()));
            app.save(db);
            tick(db);
            json_resp(200,json!({"ok":true,
                "status":gs(&arr(db,"recharges")[ri],"status"),
                "walletBalance":num(wallet_balance(&arr(db,"drivers")[di]))}))
        }
        "/api/admin/wallet-adjust" => {
            let Some(di) = find_idx(arr(db,"drivers"),"id",&gs(b,"driverId")) else {
                return err_resp(404,"ஓட்டுநர் கிடைக்கவில்லை","Driver not found",lang);
            };
            let amount = gn(b,"amount").round() as i64;
            if amount==0 {
                return err_resp(400,"சரிசெய்யும் தொகை வேண்டும் (குறைக்க - போடுங்கள்)",
                    "Adjust amount required (use - for debit)",lang);
            }
            let note = { let n = gs(b,"note");
                if n.is_empty() {"Admin manual adjust".into()} else {n} };
            wallet_txn(&mut arr_mut(db,"drivers")[di],"manual",amount as f64,&note,json!({}));
            app.save(db);
            tick(db);
            json_resp(200,json!({"ok":true,
                "walletBalance":num(wallet_balance(&arr(db,"drivers")[di]))}))
        }
        "/api/admin/assign" => {
            let bk_id = gs(b,"bookingId");
            let Some(bi) = find_idx(arr(db,"bookings"),"id",&bk_id) else {
                return err_resp(404,"முன்பதிவு கிடைக்கவில்லை","Booking not found",lang);
            };
            if !["waiting","offered"].contains(&gs(&arr(db,"bookings")[bi],"status").as_str()) {
                return err_resp(400,"இந்த முன்பதிவில் ஓட்டுநரை அமர்த்த முடியாது",
                    &format!("Booking {} — cannot assign",gs(&arr(db,"bookings")[bi],"status")),lang);
            }
            let Some(di) = find_idx(arr(db,"drivers"),"id",&gs(b,"driverId")) else {
                return err_resp(400,"ஓட்டுநருக்கு ஒப்புதல் இல்லை","Driver not approved",lang);
            };
            if gs(&arr(db,"drivers")[di],"status")!="approved" {
                return err_resp(400,"ஓட்டுநருக்கு ஒப்புதல் இல்லை","Driver not approved",lang);
            }
            if driver_blocked(&arr(db,"drivers")[di]) {
                return err_resp(403,"ஓட்டுநர் பணப்பை இருப்பு 0 — நிரப்ப வேண்டும்",
                    "Driver wallet balance zero — recharge needed",lang);
            }
            assign_booking(db,&bk_id,&gs(b,"driverId"));
            app.save(db);
            json_resp(200,json!({"ok":true}))
        }
        "/api/admin/restart-dispatch" => {
            let bk_id = gs(b,"bookingId");
            let Some(bi) = find_idx(arr(db,"bookings"),"id",&bk_id) else {
                return err_resp(404,"முன்பதிவு கிடைக்கவில்லை — பக்கத்தைப் புதுப்பியுங்கள்",
                    "Booking not found — refresh the page",lang);
            };
            if !["waiting","offered"].contains(&gs(&arr(db,"bookings")[bi],"status").as_str()) {
                return err_resp(400,"இந்த முன்பதிவில் மீண்டும் தேட முடியாது",
                    &format!("Booking {} — cannot restart dispatch",
                        gs(&arr(db,"bookings")[bi],"status")),lang);
            }
            {
                let bk = &mut arr_mut(db,"bookings")[bi];
                set(bk,"offeredTo",json!([])); set(bk,"radiusStage",json!(0));
                set(bk,"offerDriverId",Value::Null);
            }
            dispatch(db,&bk_id);
            app.save(db);
            json_resp(200,json!({"ok":true}))
        }
        "/api/admin/delete-booking" => {
            let bk_id = gs(b,"bookingId");
            let Some(bi) = find_idx(arr(db,"bookings"),"id",&bk_id) else {
                return err_resp(404,"முன்பதிவு கிடைக்கவில்லை — பக்கத்தைப் புதுப்பியுங்கள்",
                    "Booking not found — refresh the page",lang);
            };
            let bk = arr(db,"bookings")[bi].clone();
            if gs(&bk,"status")=="started" {
                return err_resp(400,"பயணம் நடந்து கொண்டிருக்கிறது — முடிந்த பிறகு நீக்குங்கள்",
                    "Trip is in progress — delete after it ends",lang);
            }
            let mut refunded = 0.0;
            let mut refund_balance: Option<f64> = None;
            for di in 0..arr(db,"drivers").len() {
                let hist = arr(&arr(db,"drivers")[di],"walletHistory").clone();
                let deducted: f64 = hist.iter()
                    .filter(|h| gs(h,"type")=="commission" && gs(h,"bookingId")==bk_id)
                    .map(|h| gn(h,"amount").abs()).sum();
                let already: f64 = hist.iter()
                    .filter(|h| gs(h,"type")=="commission_refund" && gs(h,"bookingId")==bk_id)
                    .map(|h| gn(h,"amount").abs()).sum();
                let due = (deducted-already).max(0.0);
                if due>0.0 {
                    wallet_txn(&mut arr_mut(db,"drivers")[di],"commission_refund",due,
                        "Commission refund (booking deleted)",
                        json!({"bookingId":bk_id,"pickup":gs(&bk,"pickup"),
                            "drop":gs(&bk,"drop"),"customerName":gs(&bk,"name"),
                            "km":bk.get("bill").and_then(|x| x.get("km")).cloned().unwrap_or(Value::Null),
                            "fare":bk.get("bill").and_then(|x| x.get("total")).cloned().unwrap_or(Value::Null),
                            "commission":num(due)}));
                    refunded += due;
                    refund_balance = Some(wallet_balance(&arr(db,"drivers")[di]));
                }
            }
            let commission = bk.get("bill").map(|x| gn(x,"commission")).unwrap_or(0.0);
            if refunded==0.0 && gs(&bk,"commissionVia")=="wallet" && gb(&bk,"commissionPaid")
                && commission>0.0 {
                if let Some(di) = find_idx(arr(db,"drivers"),"id",&gs(&bk,"driverId")) {
                    let already = arr(&arr(db,"drivers")[di],"walletHistory").iter()
                        .any(|h| gs(h,"type")=="commission_refund" && gs(h,"bookingId")==bk_id);
                    if !already {
                        wallet_txn(&mut arr_mut(db,"drivers")[di],"commission_refund",commission,
                            "Commission refund (booking deleted)",
                            json!({"bookingId":bk_id,"pickup":gs(&bk,"pickup"),
                                "drop":gs(&bk,"drop"),"customerName":gs(&bk,"name"),
                                "km":bk.get("bill").and_then(|x| x.get("km")).cloned().unwrap_or(Value::Null),
                                "fare":bk.get("bill").and_then(|x| x.get("total")).cloned().unwrap_or(Value::Null),
                                "commission":num(commission)}));
                        refunded = commission;
                        refund_balance = Some(wallet_balance(&arr(db,"drivers")[di]));
                    }
                }
            }
            if gb(&bk,"rated") && gn(&bk,"rating")!=0.0 {
                if let Some(di) = find_idx(arr(db,"drivers"),"id",&gs(&bk,"driverId")) {
                    let d = &mut arr_mut(db,"drivers")[di];
                    let sum = (gn(d,"ratingSum")-gn(&bk,"rating")).max(0.0);
                    set(d,"ratingSum",num(sum));
                    let cnt = (gi(d,"ratingCount")-1).max(0);
                    set(d,"ratingCount",json!(cnt));
                }
            }
            if let Some(bi) = find_idx(arr(db,"bookings"),"id",&bk_id) {
                arr_mut(db,"bookings").remove(bi);
            }
            app.save(db);
            tick(db);
            json_resp(200,json!({"ok":true,"refunded":num(refunded),
                "walletBalance":refund_balance.map(num).unwrap_or(Value::Null)}))
        }
        "/api/admin/settings" => {
            let mut next = db.get("settings").cloned().unwrap_or_else(default_settings);
            for k in ["first5Fare","rateUpto30","rate31to50","rate51to130","rateAbove130",
                      "waitingPerHour","dropRate","emptyRate","emptyFreeKm","commissionPct"] {
                if has(b,k) {
                    let v = b.get(k).and_then(|x| x.as_f64());
                    match v {
                        Some(v) if v>=0.0 && (k!="commissionPct" || v<=100.0) =>
                            set(&mut next,k,num(v)),
                        _ => return err_resp(400,"சரியான எண்ணைக் கொடுங்கள்",
                            &format!("{}: enter a valid number{}",k,
                                if k=="commissionPct" {" (0-100)"} else {" (0 or more)"}),lang),
                    }
                }
            }
            for k in ["upiId","sosPhone","whatsappPhone"] {
                if has(b,k) { set(&mut next,k,json!(gs(b,k).trim())); }
            }
            let wa = last10(&gs(&next,"whatsappPhone"));
            set(&mut next,"whatsappPhone",json!(wa));
            set(db,"settings",next.clone());
            app.save(db);
            json_resp(200,json!({"settings":next}))
        }
        _ => err_resp(404,"தெரியாத கோரிக்கை","Unknown request",lang),
    }
}

// ---------- static files + server ----------
fn mime(path: &str) -> &'static str {
    let ext = path.rsplit('.').next().unwrap_or("");
    match ext {
        "html" => "text/html; charset=utf-8", "js" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8", "json" => "application/json",
        "png" => "image/png", "jpg"|"jpeg" => "image/jpeg", "svg" => "image/svg+xml",
        "ico" => "image/x-icon", "xml" => "application/xml", "txt" => "text/plain; charset=utf-8",
        "webmanifest" => "application/manifest+json",
        _ => "application/octet-stream",
    }
}
fn serve_static(app: &App, req: &Req) -> Resp {
    let mut path = req.path.clone();
    if path=="/" { path = "/index.html".into(); }
    if !path.contains('.') { path = format!("{}.html",path); }
    // safe join: no parent traversal, no absolute escape
    let rel = path.trim_start_matches('/');
    if rel.contains("..") || rel.contains('\\') {
        return Resp{status:400,body:b"Bad request".to_vec(),
            content_type:"text/plain".into(),headers:vec![]};
    }
    let full = app.cfg.public_dir.join(rel);
    match std::fs::read(&full) {
        Ok(bytes) => {
            let cache = if rel.ends_with(".html") { "no-cache" }
                else if rel.ends_with(".js") || rel.ends_with(".css") {
                    "public, max-age=604800, immutable"
                } else { "public, max-age=86400" };
            Resp{status:200,body:bytes,content_type:mime(rel).into(),
                headers:vec![("Cache-Control".into(),cache.into())]}
        }
        Err(_) => {
            // SPA fallback for non-asset paths
            if !rel.contains('.') || rel.ends_with(".html") {
                let index = app.cfg.public_dir.join("index.html");
                if let Ok(bytes) = std::fs::read(index) {
                    return Resp{status:200,body:bytes,
                        content_type:"text/html; charset=utf-8".into(),
                        headers:vec![("Cache-Control".into(),"no-cache".into())]};
                }
            }
            Resp{status:404,body:b"Not found".to_vec(),
                content_type:"text/plain".into(),headers:vec![]}
        }
    }
}
fn gzip_bytes(data: &[u8]) -> Option<Vec<u8>> {
    use std::io::Write;
    let mut enc = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::fast());
    enc.write_all(data).ok()?;
    enc.finish().ok()
}
fn handle(app: &App, req: &Req) -> Resp {
    if req.path.starts_with("/api/") {
        if req.method!="POST" && req.method!="GET" {
            return err_resp(405,"முறை அனுமதிக்கப்படவில்லை","Method not allowed",req.lang());
        }
        handle_api(app,req)
    } else if req.method=="GET" || req.method=="HEAD" {
        serve_static(app,req)
    } else {
        err_resp(405,"முறை அனுமதிக்கப்படவில்லை","Method not allowed",req.lang())
    }
}
fn main() {
    let cfg = Config::from_env();
    let data_file = data_file_path();
    let db = load_db(&data_file);
    let app = Arc::new(App{ cfg, data_file, db: Mutex::new(db),
        support_hits: Mutex::new(HashMap::new()),
        ad_cache: Mutex::new(HashMap::new()),
        geo_cache: Mutex::new(HashMap::new()) });
    // background dispatch tick every 5s (offer expiry / retries / online accrual)
    {
        let app2 = Arc::clone(&app);
        std::thread::spawn(move || loop {
            std::thread::sleep(Duration::from_secs(5));
            if let Ok(mut db) = app2.db.lock() {
                let before = db.to_string();
                tick(&mut db);
                if db.to_string()!=before { app2.save(&db); }
            }
        });
    }
    let server = tiny_http::Server::http(format!("0.0.0.0:{}",app.cfg.port))
        .expect("bind failed");
    println!("YT Cabs (Rust) listening on http://0.0.0.0:{}",app.cfg.port);
    let server = Arc::new(server);
    let mut threads = Vec::new();
    for _ in 0..8 {
        let server = Arc::clone(&server);
        let app = Arc::clone(&app);
        threads.push(std::thread::spawn(move || {
            for mut request in server.incoming_requests() {
                let method = request.method().as_str().to_string();
                let url = request.url().to_string();
                let (raw_path,raw_query) = match url.split_once('?') {
                    Some((p,q)) => (p.to_string(),q.to_string()),
                    None => (url.clone(),String::new()),
                };
                let path = percent_decode(&raw_path);
                let mut query = HashMap::new();
                for pair in raw_query.split('&') {
                    if let Some((k,v)) = pair.split_once('=') {
                        query.insert(percent_decode(k),percent_decode(v));
                    }
                }
                let mut headers: HashMap<String,String> = HashMap::new();
                for h in request.headers() {
                    headers.insert(h.field.as_str().to_string().to_ascii_lowercase(),
                        h.value.as_str().to_string());
                }
                let ip = headers.get("x-forwarded-for")
                    .and_then(|v| v.split(',').next().map(|s| s.trim().to_string()))
                    .or_else(|| request.remote_addr().map(|a| a.ip().to_string()))
                    .unwrap_or_else(|| "unknown".into());
                let mut raw = Vec::new();
                let mut limited = request.as_reader().take(MAX_BODY as u64+1);
                let _ = limited.read_to_end(&mut raw);
                let resp = if raw.len() > MAX_BODY {
                    json_resp(413,json!({"error":"Payload too large"}))
                } else {
                    let body: Value = if raw.is_empty() { json!({}) }
                        else { serde_json::from_slice(&raw).unwrap_or(json!({})) };
                    let req = Req{ method: method.clone(), path, query, headers: headers.clone(),
                        body, raw, ip };
                    handle(&app,&req)
                };
                let accept_gzip = headers.get("accept-encoding")
                    .map(|v| v.contains("gzip")).unwrap_or(false);
                let (body,encoding) = if accept_gzip && resp.body.len()>1024
                    && (resp.content_type.contains("text") || resp.content_type.contains("json")
                        || resp.content_type.contains("javascript") || resp.content_type.contains("xml")) {
                    match gzip_bytes(&resp.body) {
                        Some(gz) if gz.len()<resp.body.len() => (gz,Some("gzip")),
                        _ => (resp.body.clone(),None),
                    }
                } else { (resp.body.clone(),None) };
                let etag = format!("\"{}-{}\"",body.len(),
                    &hex(&Sha256::digest(&body))[..16]);
                let mut hdrs: Vec<tiny_http::Header> = Vec::new();
                let mut push = |k:&str,v:&str| {
                    if let Ok(h) = tiny_http::Header::from_bytes(k.as_bytes(),v.as_bytes()) {
                        hdrs.push(h);
                    }
                };
                push("Content-Type",&resp.content_type);
                push("ETag",&etag);
                if let Some(enc) = encoding { push("Content-Encoding",enc); }
                for (k,v) in &resp.headers { push(k,v); }
                let not_modified = method=="GET"
                    && headers.get("if-none-match").map(|v| v==&etag).unwrap_or(false);
                let (status,out_body) = if not_modified { (304,Vec::new()) }
                    else if method=="HEAD" { (resp.status,Vec::new()) }
                    else { (resp.status,body) };
                let mut response = tiny_http::Response::from_data(out_body)
                    .with_status_code(status);
                for h in hdrs { response = response.with_header(h); }
                let _ = request.respond(response);
            }
        }));
    }
    for t in threads { let _ = t.join(); }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn test_cfg() -> Config {
        Config{ port:0, admin_password:"x".into(), session_secret:"test-secret".into(),
            gemini_key:String::new(), gemini_model:"m".into(), gemini_text_model:"m".into(),
            gemini_base:String::new(), groq_key:String::new(), groq_model:"m".into(),
            groq_base:String::new(), rzp_key_id:String::new(), rzp_key_secret:String::new(),
            rzp_webhook_secret:String::new(), rzp_base:String::new(), route_enabled:false,
            test_offer_override:None, public_dir:PathBuf::from("public") }
    }
    #[test]
    fn fare_slabs() {
        let s = default_settings();
        assert_eq!(fare_for(5.0,&s,"round"),100);
        assert_eq!(fare_for(10.0,&s,"round"),300);
        assert_eq!(fare_for(30.0,&s,"round"),900);
        assert_eq!(fare_for(31.0,&s,"round"),620);
        assert_eq!(fare_for(50.0,&s,"round"),1000);
        assert_eq!(fare_for(51.0,&s,"round"),765);
        assert_eq!(fare_for(100.0,&s,"round"),1500);
        assert_eq!(fare_for(130.0,&s,"round"),1950);
        assert_eq!(fare_for(131.0,&s,"round"),1703);
        assert_eq!(fare_for(100.0,&s,"drop"),1400);
    }
    #[test]
    fn bill_discount_and_commission() {
        let s = default_settings();
        // 100 km round, 2% offer: fare 1500, discount 30, total 1470,
        // commission effective 3% (5-2) of 1500 = 45
        let bill = bill_for(100.0,0.0,0.0,0.0,&s,"round",0.0,2.0);
        assert_eq!(gi(&bill,"distanceFare"),1500);
        assert_eq!(gi(&bill,"discount"),30);
        assert_eq!(gi(&bill,"total"),1470);
        assert_eq!(gi(&bill,"commission"),45);
    }
    #[test]
    fn bill_first5_no_commission_no_discount() {
        let s = default_settings();
        let bill = bill_for(4.0,0.0,0.0,0.0,&s,"round",0.0,5.0);
        assert_eq!(gi(&bill,"distanceFare"),100);
        assert_eq!(gi(&bill,"discount"),0);
        assert_eq!(gi(&bill,"commission"),0);
        assert_eq!(gi(&bill,"total"),100);
    }
    #[test]
    fn bill_waiting_free_hour_only_round_over_50() {
        let s = default_settings();
        let bill = bill_for(60.0,1.5,0.0,0.0,&s,"round",0.0,0.0);
        assert_eq!(gi(&bill,"waitingCharge"),50); // 0.5h charged
        let bill2 = bill_for(60.0,1.5,0.0,0.0,&s,"drop",0.0,0.0);
        assert_eq!(gi(&bill2,"waitingCharge"),150); // no free waiting
        let bill3 = bill_for(40.0,1.5,0.0,0.0,&s,"round",0.0,0.0);
        assert_eq!(gi(&bill3,"waitingCharge"),150); // <=50: no free hour
    }
    #[test]
    fn empty_charge_rules() {
        let s = default_settings();
        assert_eq!(gi(&empty_charge_for(2.0,&s),"emptyCharge"),0);
        assert_eq!(gi(&empty_charge_for(1.0,&s),"emptyCharge"),0);
        assert_eq!(gi(&empty_charge_for(5.0,&s),"emptyCharge"),30);
        assert_eq!(gi(&empty_charge_for(12.5,&s),"emptyCharge"),105);
    }
    #[test]
    fn node_scrypt_compatibility() {
        // vector generated by the live Node implementation (scryptSync)
        let stored = "0123456789abcdef0123456789abcdef:eaa2e52a78d9081b3d4ff0dcddc7073cf4429a33fb058f8f909408e93b0565e7";
        assert!(check_pass("test1234",stored));
        assert!(!check_pass("wrong",stored));
        let h = hash_pass("hello");
        assert!(check_pass("hello",&h));
        assert!(!check_pass("hell0",&h));
    }
    #[test]
    fn session_token_roundtrip_and_tamper() {
        let cfg = test_cfg();
        let t = new_session(&cfg,"customer","abc","Name","9000000001");
        let me = parse_signed(&cfg,&t).expect("valid");
        assert_eq!(me.role,"customer");
        assert_eq!(me.id,"abc");
        assert!(parse_signed(&cfg,&format!("{}x",t)).is_none());
        let mut cfg2 = test_cfg(); cfg2.session_secret = "other".into();
        assert!(parse_signed(&cfg2,&t).is_none());
    }
    #[test]
    fn offer_cycle_and_ist_date() {
        // 2026-12-25 IST is a known 2% day; cycle 3,5,2,4,1
        let ms = 1798173000000; // 2026-12-25 IST daytime
        assert_eq!(ist_date_key(ms),"2026-12-25");
        assert_eq!(daily_offer(ms).0,2);
        assert_eq!(daily_offer(ms+86_400_000).0,4);
        assert_eq!(daily_offer(ms+2*86_400_000).0,1);
        assert_eq!(daily_offer(ms+3*86_400_000).0,3);
        assert_eq!(daily_offer(ms+4*86_400_000).0,5);
    }
    #[test]
    fn leak_check_blocks_phones_and_upi() {
        assert!(leak_check("call 9876543210 now"));
        assert!(!leak_check("call 7904802980 now"));
        assert!(leak_check("pay someone@oksbi"));
        assert!(!leak_check("fare is 1500 rupees"));
    }
    #[test]
    fn duplicate_txn_detection() {
        let db = json!({"settings":default_settings(),"customers":[],"drivers":[],
            "bookings":[{"id":"b1","txnId":"TXN123456"}],
            "recharges":[{"id":"r1","driverId":"d1","txnId":"ABC999888",
                "ai":{"extracted":{"txnId":"ZZZ111222"}}}]});
        assert!(txn_already_used(&db,"TXN123456",""));
        assert!(txn_already_used(&db,"ABC999888",""));
        assert!(txn_already_used(&db,"ZZZ111222",""));
        assert!(!txn_already_used(&db,"NEW123456",""));
        assert!(!txn_already_used(&db,"ABC999888","r1")); // except self
    }
    #[test]
    fn razorpay_signature() {
        assert!(rzp_sig_ok("key",b"The quick brown fox jumps over the lazy dog",
            "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8"));
        assert!(!rzp_sig_ok("key",b"data","deadbeef"));
    }
    #[test]
    fn dispatch_radii_and_eligibility() {
        let now = now_ms();
        let drv = |id:&str,lat:f64,wallet:i64| json!({"id":id,"name":id,"phone":"9000000001",
            "status":"approved","online":true,"lat":lat,"lng":78.0766,"locAt":now,
            "walletBalance":wallet,"walletHistory":[]});
        let mut db = json!({"settings":default_settings(),"customers":[],
            "drivers":[drv("near",10.97,500),drv("broke",10.961,0),drv("far",11.30,500)],
            "bookings":[{"id":"b1","status":"waiting","pickupLat":10.9601,"pickupLng":78.0766,
                "offeredTo":[],"driverId":null}],
            "recharges":[],"devices":[],"payments":[],
            "security":{"events":[],"blocks":[],"fails":{}},"sessions":[]});
        dispatch(&mut db,"b1");
        // nearest eligible with wallet>0 wins (broke driver skipped)
        assert_eq!(gs(&arr(&db,"bookings")[0],"offerDriverId"),"near");
        assert_eq!(gs(&arr(&db,"bookings")[0],"status"),"offered");
    }
    #[test]
    fn wallet_txn_balance_and_history() {
        let mut d = json!({"walletBalance":100,"walletHistory":[]});
        wallet_txn(&mut d,"commission",-45.0,"Trip commission",json!({"bookingId":"b1"}));
        assert_eq!(wallet_balance(&d),55.0);
        assert_eq!(gs(&arr(&d,"walletHistory")[0],"type"),"commission");
        assert_eq!(gi(&arr(&d,"walletHistory")[0],"balanceAfter"),55);
    }
}

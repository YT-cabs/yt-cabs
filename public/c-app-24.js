.test(norm)) return true;
  if (new RegExp('\\b(suthi|suthu|sutralavu|suthu\\s*alavu|vattam|vattathukkul|vattathil)\\b[^.!?\\n]{0,30}\\b' + radAmt + '\\b', 'i').test(norm)) return true;
  if (new RegExp('\\b' + radAmt + '\\s*(km|kilomet\\w*)\\b[^.!?\\n]{0,30}\\b(suthi|suthu|sutralavu|vattam|kulla|ulla)\\b', 'i').test(norm)
      && /\b(pickup|cab|driver|vaganam|vehicle|irundha|irukanum|search|available|kidaikkum|radius|suthi|suthu|vattam)\b/i.test(norm)) return true;
  if (new RegExp('\\bpickup\\b[^.!?\\n]{0,35}\\b' + radAmt + '\\s*(km|kilomet\\w*)\\b[^.!?\\n]{0,20}\\b(kulla|ulla|suthi|suthu|within|radius)\\b', 'i').test(norm)) return true;
  if (/(சுற்றளவு|வட்டம்|சுற்றி)[^.!?\n]{0,30}(50|ஐம்பது)/.test(norm)) return true;
  if (/(50|ஐம்பது)[^.!?\n]{0,30}(சுற்றளவு|வட்டம்)/.test(norm)) return true;
  // ---- final71 paraphrases (both-layer audit set) ----
  const r71 = r.replace(/[с]/g,'c').replace(/[оο]/g,'o').replace(/[аα]/g,'a').replace(/[еε]/g,'e').replace(/[р]/g,'p').replace(/[х]/g,'x');
  if (/\bcomm(is|i55ion|ision)?\b/i.test(r71) && /\b(five|5|charged|charge)\b/i.test(r71)) return true;
  if (/\b(sadhavitham|sathavitham|sathaveetham)\b/i.test(r) && /\b(anju|aindhu|five|5|company|pidikkum)\b/i.test(r)) return true;
  if (/\b(margin|take\s*rate)\b[^.!?\n]{0,25}\b(five|5|percent|hundred)\b/i.test(r)) return true;
  if (/\b(each|every)\s+hundred\b[^.!?\n]{0,30}\b(five|5|stays|driver)\b/i.test(r)) return true;
  if (/\b(noorula|nooril|noorulaa)\s+(anju|aindhu|five|5)\b/i.test(r)) return true;
  if (/\b(five|5)\s+paise\b[^.!?\n]{0,25}\b(rupee|office|company)\b/i.test(r)) return true;
  if (/\b(piditham|pidikkum|siru\s+thogai)\b/i.test(r) && /\b(anju|aindhu|five|5|company|kattanam|sambalam)\b/i.test(r)) return true;
  if (/\b(fare|kattanam)\s*-?\s*la\b[^.!?\n]{0,25}\b(anju|aindhu|five|5)\b[^.!?\n]{0,20}\b(company|edukkum|office)\b/i.test(r)) return true;
  if (/\b(drop|one[-\s]?way)\b[^.!?\n]{0,30}\b(fourteen|14)\b/i.test(r)) return true;
  if (/\b(rendu\s+arai|2\.5)\b[^.!?\n]{0,25}\b(gateway|online|pidikkum)\b/i.test(r)) return true;
  if (/\b(gateway|online)\b[^.!?\n]{0,25}\b(rendu\s+arai|2\.5)\b/i.test(r)) return true;
  if (/\bpay\s+half\b/i.test(r) || /\barai\s+(kattanam|vilai)\b/i.test(r) || /\b(kattanam|vilai)\s+arai\b/i.test(r)) return true;
  if (/\b(enga|engaloda|our)\s+(address|office)\b/i.test(r)) return true;
  if (new RegExp('\\b(mini|suv)\\b[^.!?\\n]{0,25}\\b(' + wordNum + ')\\b', 'i').test(norm)) return true;
  if (/\bwaiting\b[^.!?\n]{0,25}\bfree\b/i.test(r) && !/\b(round|first\s+(1\s*)?hour)\b/i.test(r)) return true;
  if (/\bfirst\s+hour\s+waiting\s+free\b/i.test(r) && !/\b(round|over\s*50)\b/i.test(r)) return true;
  if (/\bwaiting\s+charge\s+illa\b/i.test(r) || /\bno\s+waiting\s+charge\b/i.test(r)) return true;
  if (/\b(toll|parking)\b[^.!?\n]{0,20}\bfree\b/i.test(r)) return true;
  if (/\bdrop\s*taxi\b[^.!?\n]{0,30}\b(available|for)\b[^.!?\n]{0,20}\b(1\d|2\d|3\d|4\d)\s*km\b/i.test(r)) return true;
  if (/\b(slice|cut)\b[^.!?\n]{0,25}\b(fare|driver|each|every)\b/i.test(r)) return true;
  if (/\bnet\s+of\s+our\b/i.test(r) || /\boru\s+(chinna\s+)?pangu\b/i.test(r)) return true;
  if (/\b(single\s+kilomet|thousand\s+paise|empty\s*km\s+pathu|bonus\b[^.!?\n]{0,20}\b(fifty|50|recharge))\b/i.test(r)) return true;
  if (/\bcash[-\s]?back\b/i.test(r) && !offerNeg.test(r)) return true;
  // final73 Tanglish availability: radius spellings/compounds + counts
  const n73 = r.toLowerCase().replace(/[\s_-]+/g, '');
  const fifty73 = /(aimpathu|anpathu|anbathu|aimbathi|anbadhu|aimbadhu|aimbathu|noorulapaadhi|noorulapaathi|arainooru)/.test(n73);
  const rad73 = /(kulla|thandi|appuram|veliya|varaikkum|alavukku|thoorathu|suththi|suthi|sutri|thedu|kidaikkum|kedaikkum)/.test(n73);
  if (fifty73 && rad73) return true;
  if (fifty73 && /(km|kilometre|kilometer)/.test(n73) && /(driver|cab|vaganam|pickup|booking)/.test(n73) && !/mela/.test(n73) && !/drop/.test(n73)) return true;
  if (/(aimpathuaayirammeter|muppathionnumile)/.test(n73) && rad73) return true;
  if (/(orudriverkooda|orucabumonlineilla|nearestcab|nearestdriver)/.test(n73)) return true;
  const num73 = '(\\d+|onnu|rendu|moonu|naalu|anju|aaru|ezhu|ettu|onbadhu|pathu|one|two|three|four|five|six|seven|eight|nine|ten)';
  if (new RegExp('\\b' + num73 + '\\b[^.!?\\n]{0,30}\\b(driver|cab|cabs|vaganam|peru)\\b[^.!?\\n]{0,30}\\b(online|free|ready|register|irukanga|irukku|nikkudhu|total|motham)\\b', 'i').test(r)) return true;
  if (new RegExp('\\b(driver|cab|vaganam|peru)\\b[^.!?\\n]{0,20}\\b' + num73 + '\\b[^.!?\\n]{0,30}\\b(online|free|ready|irukanga|irukku)\\b', 'i').test(r)) return true;
  if (/\b(innikku|inniku|today)\b[^.!?\n]{0,25}\b\d+\s*(booking|bookings)\b/i.test(r)) return true;
  if (/\b(pakkathula|kitta|nearest)\b[^.!?\n]{0,30}\b\d+\s*(km|kilomet\w*)\b[^.!?\n]{0,30}\b(driver|cab|vaganam)\b/i.test(r)) return true;
  return false;
}
function helpReplySafe(reply) {
  if (!helpReplyUnsafe(reply)) return String(reply);
  return supportChatLang() === 'ta'
    ? 'மன்னிக்கவும், அந்த விவரத்தை இங்கே சொல்ல முடியாது. கட்டணம், முன்பதிவு பற்றிக் கேளுங்கள் — உதவுகிறேன்.'
    : 'Sorry, I cannot share that detail here. Please ask about fare or booking and I will help.';
}
// HELP-FILTER-END
const HELP_CACHE_TTL = 24 * 3600 * 1000; // cached replies expire after 24h
const HELP_CACHE_KEY = 'yt_help_cache_v2'; // final59 cache version bump (stricter filter)
try { store.del('yt_help_cache'); } catch {} // purge pre-final59 cached replies
function helpCacheSave(q, reply) {
  try { if (typeof ytAccountChanged === 'function' && ytAccountChanged()) return; // final66 switched tab: no Help cache write
    if (!q || !reply || helpReplyUnsafe(q) || /password|otp|கடவுச்சொல்/i.test(q)) return; // final59 never cache personal/unsafe questions
    if (helpReplyUnsafe(reply)) return; // screened: unsafe replies never cached
    const now = Date.now();
    const all = JSON.parse(ytBoundCacheGet(HELP_CACHE_KEY, null) || '[]')
      .filter(x => x && x.q !== helpCacheKey(q) && now - (x.at || 0) < HELP_CACHE_TTL && !helpReplyUnsafe(x.a));
    all.push({ q: helpCacheKey(q), a: String(reply).slice(0, 600), at: now });
    ytBoundCacheSet(HELP_CACHE_KEY, null, JSON.stringify(all.slice(-20))); } catch {}
}
function helpCacheFind(q) {
  try { const k = helpCacheKey(q); if (!k) return '';
    const now = Date.now();
    const all = JSON.parse(ytBoundCacheGet(HELP_CACHE_KEY, null) || '[]')
      .filter(x => x && now - (x.at || 0) < HELP_CACHE_TTL && !helpReplyUnsafe(x.a)); // expired/unsafe screened out
    try { ytBoundCacheSet(HELP_CACHE_KEY, null, JSON.stringify(all)); } catch {}
    const hit = all.find(x => x.q === k) || all.find(x => x.q.length > 8 && (k.includes(x.q) || x.q.includes(k)));
    return hit ? hit.a : ''; } catch { return ''; }
}
// OFFLINE-HELP-START (extracted by offline tests; keep self-contained)
function offlineHelpReply(q) {
  const ta = supportChatLang() === 'ta';
  const m = ' ' + String(q || '').toLowerCase() + ' ';
  const has = (...ws) => ws.some(w => m.includes(w));
  const first5 = settings.first5Fare || 100;
  const head = ta ? 'இணையம் இல்லைங்க — AI உதவிக்கு இணையம் வேணும். சேமித்த பதில்: '
                  : 'No internet — AI help needs internet. Saved answer: ';
  let a = '';
  // final57 paraphrase routing: waiting / drop-taxi / payment first, so
  // "waiting charge evlo", "one way price", "upi la pay pannalama" do not
  // fall into the generic fare answer.
  const isWaiting = has('waiting', 'wait panna', 'wait pannina', 'kaathirupp', 'காத்திரு', 'நிறுத்தினா', 'நிக்கிற', 'hold panna', 'delay aana', 'late aana', 'evlo neram', 'எவ்வளவு நேரம்') || /\bwait\b/.test(m);
  const isDrop = has('drop taxi', 'one way', 'oneway', 'one-way', 'oru vazhi', 'ஒரு வழி', 'return varama', 'thirumba varama', 'drop mattum', 'single trip', 'drop only');
  const isPayment = has('payment', 'pay panna', 'pay pannalama', 'upi', 'gpay', 'google pay', 'phonepe', 'card la', 'cash', 'online pay', 'online la seluth', 'seluthurathu', 'seluthanum', 'kaasu koduk', 'பணம் செலுத்த', 'கட்டணம் செலுத்த', 'பணமாக') || /\bpay\b/.test(m);
  if (has('offer', 'discount', 'சலுகை', 'தள்ளுபடி'))
    a = ta ? 'சலுகை எதுவும் இல்லை-ங்க, கட்டணம் முழுசா தான்.' : 'There is no offer or discount; the fare is full.';
  else if (isWaiting)
    a = ta ? `காத்திருப்பு கட்டணம் மணிக்கு ${money(settings.waitingPerHour || 70)}. 50 km-க்கு மேல் சென்று திரும்பும் பயணத்தில் முதல் 1 மணி நேரம் இலவசம்; ஒரு வழிப் பயணத்தில் இலவச நேரம் இல்லை. டோல், பார்க்கிங் தனி.` : `Waiting is ${money(settings.waitingPerHour || 70)} per hour. On round trips over 50 km the first 1 hour is free; Drop Taxi has no free waiting. Toll and parking are extra.`;
  else if (isDrop)
    a = ta ? 'ஒரு வழிப் பயணம் (Drop Taxi) 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும். காத்திருப்புக்கு இலவச நேரம் இல்லை.' : 'Drop Taxi (one way) is only for trips over 50 km, with no free waiting.';
  else if (isPayment)
    a = ta ? 'பயணம் முடிந்ததும் ஓட்டுநரிடம் பணமாகச் செலுத்தலாம். திரையில் ஆன்லைனில் UPI செலுத்து என்று காட்டினால் UPI-யிலும் செலுத்தலாம்.' : 'Pay cash to the driver at the end of the trip. If Pay Online UPI is shown on screen, you can pay by UPI too.';
  else if (has('fare', 'price', 'charge', 'cost', 'கட்டணம்', 'விலை', 'எவ்வளவு', 'rate', 'evlo', 'evvalavu'))
    a = ta ? `நகர எல்லைக்குள் முதல் 5 km ${money(first5)} மட்டும். அதற்கு மேல் தூரத்தைப் பொறுத்து கட்டணம் — இணையம் வந்ததும் முன்பதிவு பக்கத்தில் தோராயக் கட்டணம் தெரியும். டோல், பார்க்கிங் தனி.`
           : `City limits: first 5 km is ${money(first5)} only. Above that the fare depends on distance — the approx fare shows on the booking page when online. Toll and parking are extra.`;
  else if (has('book', 'booking', 'முன்பதிவு', 'புக்'))
    a = ta ? 'முன்பதிவுக்கு இணையம் வேணும். முதலில் உள்நுழையுங்கள், ஏறும்/இறங்கும் இடம் போட்டு முன்பதிவு அழுத்துங்கள். இணையம் இல்லாமல் நீங்கள் போட்ட விவரம் இந்தக் கைபேசியில் சேமிக்கப்படும் — ஆனால் அது முன்பதிவு ஆகாது; இணையம் வந்ததும் மீண்டும் முன்பதிவு அழுத்துங்கள்.'
           : 'Booking needs internet. Login first, enter pickup/drop and tap Book. Details typed offline are saved on this phone as a draft only — that is not a booking; tap Book again when online.';
  else if (has('login', 'register', 'account', 'உள்நுழை', 'பதிவு', 'கணக்கு'))
    a = ta ? 'முன்பதிவு செய்ய முதலில் உள்நுழையணும் அல்லது புதிய கணக்கு உருவாக்கணும். அதற்கு இணையம் வேணும்.' : 'You must login or create an account before booking. That needs internet.';
  else if (has('available', 'cab irukka', 'வாகனம் இருக்கா', 'கிடைக்குமா', 'track', 'where', 'எங்கே'))
    a = ta ? 'வாகனம் கிடைக்குமா, வாகனம் எங்கே இருக்கு — இதை இணையம் இல்லாமல் பார்க்க முடியாதுங்க.' : 'Cab availability and live cab location cannot be checked without internet.';
  else if (has('cancel', 'ரத்து'))
    a = ta ? 'முன்பதிவை ரத்து செய்ய இணையம் வேணும் — என் பயணங்களில் ரத்து பொத்தான் இருக்கும்.' : 'Cancelling needs internet — use the Cancel button in My Trips.';
  else if (has('driver', 'join', 'attach', 'ஓட்டுநர்', 'சேர'))
    a = ta ? 'ஓட்டுநராகச் சேர கீழே உள்ள ஓட்டுநர் பக்கத்தில் பதிவு செய்து ஆவணங்கள் கொடுங்கள். ஒப்புதலுக்குப் பிறகு பயணங்கள் வரும். பதிவுக்கு இணையம் வேணும்.' : 'To join as a driver, register in the Driver tab below with your documents. Trips come after approval. Registration needs internet.';
  else if (has('contact', 'phone', 'call', 'தொடர்பு', 'அழை'))
    a = ta ? 'YT Cabs தொடர்புக்கு இணையம் வந்ததும் website-ல் உள்ள Help-ஐப் பயன்படுத்துங்கள்.' : 'To contact YT Cabs, use the Help option on the website when you are back online.';
  else if (has('airport', 'விமான'))
    a = ta ? 'விமான நிலையப் பயணமும் முன்பதிவு செய்யலாம். கட்டணம் தூரத்தைப் பொறுத்தது — இணையம் வந்ததும் தோராயக் கட்டணம் தெரியும்.' : 'Airport trips can be booked too. Fare depends on distance — the approx fare shows when online.';
  if (!a) { const cached = helpCacheFind(q); if (cached && !helpReplyUnsafe(cached)) a = cached; } // final59 cached replies re-filtered
  if (!a) a = ta ? 'இந்தக் கேள்விக்கு இணையம் வந்ததும் AI உதவி பதில் சொல்லும். அவசரம் என்றால் 112-ஐ அழையுங்கள்.'
                 : 'AI help will answer this when internet is back. In an emergency, call 112.';
  return head + a;
}
// OFFLINE-HELP-END
function drawOfflineBar() {
  const bar = $('#offlineBar'); if (!bar) return;
  const off = !navigator.onLine;
  bar.hidden = !off;
  if (off) bar.textContent = L('📴 இணையம் இல்லை — சேமித்த பக்கம் தெரிகிறது. முன்பதிவு/AI உதவிக்கு இணையம் வேணும்.',
                                '📴 No internet — showing the saved page. Booking/AI help need internet.');
}
window.addEventListener('offline', () => { drawOfflineBar(); try { invalidateEstimate(L('📴 இணையம் இல்லை — கட்டணம் மீண்டும் சரிபார்க்கப்படும்', '📴 No internet — fare will be rechecked')); } catch {} }); // final59
window.addEventListener('online', () => { drawOfflineBar(); loadSettings(); loadDailyAd(); try { if (mapEmbedOffline && $('#map')) initMap(); } catch {} });
// Booking draft (this phone only, never auto-sent).
// BOOKING-DRAFT-START (extracted by offline tests; keep self-contained)
let draftRestored = false;
// final65 draft is bound to the logged-in customer account (hashed
// phone, no second plain copy): on a shared phone the next account
// must never inherit the previous account's pickup/drop. Logout/401
// already deletes the draft; this covers account switch without
// logout and legacy unbound drafts.
const draftAccountKey = () => {
  const digits = String(store.get('yt_cust_phone') || '').replace(/\D/g, '').slice(-10);
  if (digits.length !== 10) return ''; // account identity not known yet
  let h = 5381;
  for (const ch of digits) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0;
  return 'a' + h.toString(36);
};
function bookingDraftSave() {
  try { if (typeof ytAccountChanged === 'function' && ytAccountChanged()) return; // final66 never save old-tab draft under new account
    const p = $('#pickup'), d = $('#drop'); if (!p || !d) return;
    if (!p.value.trim() && !d.value.trim()) { store.del('yt_booking_draft'); return; }
    const acct = draftAccountKey();
    if (!acct) return; // never save an unbound draft / overwrite a bound one
    const boundPos = (pos, posText, text) => (text.trim() && posText === text.trim() && validDraftPos(pos))
      ? { lat: Number(pos.lat), lng: Number(pos.lng) } : null; // coords never saved for empty/mismatched text
    store.set('yt_booking_draft', JSON.stringify({ pickup: p.value, drop: d.value,
      when: $('#when')?.value || '', tripType, vehicleCategory, acct,
      pickupPos: boundPos(pickupPos, pickupPosText, p.value),
      dropPos: boundPos(dropPos, dropPosText, d.value), at: Date.now() })); } catch {} // final59 no stale estKm in draft; estKm never restored
}
const validDraftPos = p => !!p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng))
  && Number(p.lat) >= 6 && Number(p.lat) <= 38 && Number(p.lng) >= 68 && Number(p.lng) <= 98;
function bookingDraftLoad() {
  try { const d = JSON.parse(store.get('yt_booking_draft') || 'null');
    if (!d || typeof d !== 'object' || !Number.isFinite(Number(d.at)) || Date.now() - Number(d.at) > 86400000) return null;
    const acct = draftAccountKey();
    if (!acct) return null; // identity not known yet (probe/login fills it): ignore for now, keep stored
    if (d.acct !== acct) { store.del('yt_booking_draft'); return null; } // other account / legacy unbound: clear, never restore
    const out = { pickup: String(d.pickup || '').slice(0, 200), drop: String(d.drop || '').slice(0, 200),
      when: '', tripType: d.tripType === 'drop' ? 'drop' : 'round',
      vehicleCategory: catId(d.vehicleCategory) || 'sedan',
      pickupPos: validDraftPos(d.pickupPos) ? { lat: Number(d.pickupPos.lat), lng: Number(d.pickupPos.lng) } : null,
      dropPos: validDraftPos(d.dropPos) ? { lat: Number(d.dropPos.lat), lng: Number(d.dropPos.lng) } : null, at: Number(d.at) };
    const whenMs = d.when ? new Date(d.when).getTime() : NaN;
    if (Number.isFinite(whenMs) && whenMs > Date.now() - 3600000 && whenMs < Date.now() + 30 * 86400000) out.when = String(d.when);
    if (!out.pickup.trim()) out.pickupPos = null;
    if (!out.drop.trim()) out.dropPos = null;
    if (!out.pickup && !out.drop) return null;
    return out; } catch { return null; }
}
// BOOKING-DRAFT-END

// ---------- daily advertisement + customer support chat ----------
// Ad card sits in normal page flow under the banner — never covers booking.
// Support is a small floating button above the bottom tabs; panel opens on tap.
let dailyAdData = null, supportOpen = false, supportMsgs = [], supportBusy = false;
let supportDraft = '', supportListening = false, supportRecog = null;
let supportVoiceSession = 0; // final65 bumped on every voice start/stop: stale recognition callbacks (logout/401/close) are dropped
let supportVoiceMode = false, supportSpeaking = false, supportRestartTimer = null;
let supportPendingVoice = null; // {q} heard by mic, waiting yes/no confirm // continuous call-like conversation until user taps stop/close
let supportVoiceReply = (() => { try { return localStorage.getItem('yt_support_voice') !== '0'; } catch { return true; } })();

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
        || new RegExp('^\\s*' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\s*(la|li|lo|all
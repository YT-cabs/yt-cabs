pees for 1 km" / "₹30 for one kilometre" / "30 for each km"
  if (new RegExp('\\b(\\d+|' + wordNum + ')\\s*(rupees?|rs\\.?)?\\s+for\\s+(1|one|each|every|a)\\s*(km|kilomet)', 'i').test(stripped)) return true;
  if (/(₹|rs\.?|rupees?)\s*\d+\s+for\s+(1|one|each|every|a)\s*(km|kilomet)/i.test(stripped)) return true;
  // "One km is 30" / "1 km = ₹30" / "each km costs 30" / "per km is 30"
  if (new RegExp('\\b(one|1|each|every|per)\\s*(km|kilomet\\w*)\\s*(is|=|:|costs?|charges?|comes\\s+to)?\\s*(₹|rs\\.?|rupees?)?\\s*(\\d+|' + wordNum + ')\\b(?!\\s*(min|minutes?|seconds?|hours?|metres?|meters?))', 'i').test(stripped)) return true;
  if (/\bkm\s*(ku|kku|க்கு)\b[^.!?\n]{0,20}(₹|rs\.?|rupees?)?\s*\d+/i.test(stripped)) return true; // km ku 30 rupees
  // final66 Tanglish rate in words: "oru km ku muppadhu rupees",
  // "muppadhu rupees oru km", "kilometre-ku irubadhu"
  const tgNum = '(pathu|padhinanju|irubadhu|irubathanjhu|muppadhu|naapadhu|aimbadhu|arubadhu|ezhubadhu|enbadhu|thonnooru|nooru|anju|aaru|ezhu|ettu|ombadhu)';
  if (new RegExp('\\b(oru\\s+)?(km|kilomet\\w*)\\s*-?\\s*(ku|kku)\\b[^.!?\\n]{0,25}\\b' + tgNum + '\\b', 'i').test(stripped)) return true;
  if (new RegExp('\\b' + tgNum + '\\s*(rupees?|rs\\.?)?\\s+(oru\\s+)?(km|kilomet\\w*)\\b', 'i').test(stripped)) return true;
  if (new RegExp('\\b(km|kilomet\\w*)\\s*-?\\s*(ku|kku)\\b[^.!?\\n]{0,25}(₹|rs\\.?|rupees?)', 'i').test(stripped)) return true;
  if (/\b(kilomet\w*|km)\s+(ku|kku)\b[^.!?\n]{0,20}(₹|rs\.?|rupees?)?\s*\d+/i.test(stripped)) return true; // kilometre ku 30
  if (new RegExp('\\b(\\d+|' + wordNum + ')\\s*(rupees?|rs\\.?)?\\s+per\\s+(one|1)\\s*(km|kilomet)', 'i').test(stripped)) return true; // 30 per one km
  if (/(கிலோமீட்டருக்கு|ஒரு\s*km-?க்கு|km-?க்கு)[^.!?\n]{0,20}(₹)?\s*\d+/.test(stripped)) return true;
  // Tamil per-km: கிமீக்கு / ஒரு கிலோமீட்டருக்கு / ஒவ்வொரு கிமீக்கும் + amount
  // (digits or Tamil number words), and reverse "30 ரூபாய் ஒரு கிலோமீட்டருக்கு"
  const taNumWord = '(ஒன்று|இரண்டு|மூன்று|நான்கு|ஐந்து|ஆறு|ஏழு|எட்டு|ஒன்பது|பத்து|பதினைந்து|இருபது|இருபத்தைந்து|முப்பது|நாற்பது|ஐம்பது|அறுபது|எழுபது|எண்பது|தொண்ணூறு|நூறு)';
  const taKmUnit = '(கிலோ\\s*மீட்டர்?|கிமீ|கி\\.?மீ\\.?)';
  if (new RegExp('(?:(?:ஒரு\\s*)?' + taKmUnit + '(?:ுக்கு|ுக்கும்|க்கு|க்கும்|ஒன்றுக்கு)|ஒரு\\s*' + taKmUnit + ')[^.!?\\n]{0,25}(₹|ரூபாய்)?\\s*(\\d+|' + taNumWord + ')').test(stripped)) return true;
  if (new RegExp('(\\d+|' + taNumWord + ')\\s*(₹|ரூபாய்)?[^.!?\\n]{0,25}(?:(?:ஒரு\\s*)?' + taKmUnit + '(?:ுக்கு|ுக்கும்|க்கு|க்கும்)|ஒரு\\s*' + taKmUnit + ')').test(stripped)
      && !/முதல்\s*5/.test(stripped)) return true;
  if (new RegExp(taKmUnit + '\\s*(ஒன்று|1)\\s*(₹|ரூபாய்)?\\s*(\\d+|' + taNumWord + ')').test(stripped)) return true;
  if (/\b(rate\s*card|slab|per\s*kilometre|per\s*kilometer)\b/i.test(stripped)) return true;
  if (/(rate|fare|charge)[^.!?\n]{0,30}(₹|rs\.?|rupees?)\s*\d+/i.test(stripped) && !/first\s*5|waiting/i.test(stripped)) return true;
  if (/(password|otp|கடவுச்சொல்|token|api[_ -]?key|secret)/i.test(r) && /[:=]\s*\S+/.test(r)) return true;
  // "password is <value>" / "OTP is 123456" / "கடவுச்சொல் <value>" leaks.
  // Generic guidance ("password is required", "OTP is sent to your phone")
  // carries no value and stays allowed.
  const credGeneric = /^(required|needed|necessary|wrong|incorrect|invalid|sent|used|using|at|least|the|your|a|an|not|never|always|only|for|to|in|on|case|changed|change|changes|reset|forgot|forgotten|expired|same|different|strong|weak|safe|secure|private|personal|yours|mine|hidden|masked|shown|visible|entered|typed|given|created|set|kept|shared|asked|checked|verified|confirmed|accepted|rejected|blocked|locked|unlocked|enabled|disabled|available|unavailable|missing|empty|blank|correct|right|true|false|yes|no|and|or|will|can|could|must|should|may|might|field|box|input|page|screen|option|options|setting|settings|help|policy|length|character|characters|digit|digits|letter|letters|minimum|maximum|recovery|manager|protection|protected|login|account|profile|menu|button|link|form|prompt|message|error|mismatch|confirmation|confirm|new|old|current|previous|another|entry|typing|type|types|enter|entering|sharing|anyone|anybody|nobody|remember|it|this|that|there|here|when|if|after|before|again|once|twice|first|second|last|more|most|less|much|many|any|some|all|each|every|other|others|own|itself|strength|verification|based|code|amount|number|numbers|question|check|checking|verify|authentication|security|safety|issue|problem|trouble|working|works)$/i;
  // final64 bare form too: "password hunter2x" (no is/colon) leaks the
  // same as "password is hunter2x"; generic guidance stays allowed.
  const credMatch = r.match(/\b(password|passcode|otp|pin|token|secret|api[_ -]?key)(?:\s*(?:is|was|are|:|=|-|–|_)\s*|\s+)["'`]?([^\s"',.;!?]+)/i);
  const credTa = credMatch ? null : r.match(/(கடவுச்சொல்|ரகசிய\s*எண்)\s*(?:என்பது|:|=|-|–)?\s*["'`]?([^\s"',.;!?]+)/);
  const credVal = String((credMatch && credMatch[2]) || (credTa && credTa[2]) || '');
  if (credVal && !credGeneric.test(credVal) && (/\d/.test(credVal) || /^[A-Za-z0-9@#$%^&*!._-]{3,}$/.test(credVal))) return true;
  if (/\b(otp|one[ -]?time\s*(password|code|pin))\b[^.!?\n]{0,20}\b\d{4,8}\b/i.test(norm)) return true; // OTP code nearby
  // final64 "code is 483920" / "code 483920" / "483920 is your code":
  // a numeric code value leaks; "code is shown/sent" guidance does not.
  if (/\b(verification\s+code|booking\s+code|code|otp|pin)\b\s*(?:is|was|:|=|-|–)?\s*["'`]?\d{4,8}\b/i.test(norm)) return true;
  if (/\b\d{4,8}\b[^.!?\n]{0,25}\b(verification\s+code|booking\s+code|code|otp|pin)\b/i.test(norm)) return true;
  const codeMatch = r.match(/\b(verification\s+code|booking\s+code|code)\b\s*(?:is|was|:|=|-|–)?\s*["'`]?([^\s"',.;!?]+)/i);
  if (codeMatch && /\d/.test(codeMatch[2]) && codeMatch[2].length >= 4 && !credGeneric.test(codeMatch[2])) return true;
  // discount/offer claims (no offer)
  if (new RegExp('\\b(offer|discount)\\b[^.!?\\n]{0,30}\\b(\\d+|' + wordNum + ')\\b', 'i').test(r)
      && !/no (offer|discount)|offer (is )?not|சலுகை எதுவும் இல்லை/i.test(r)) return true;
  if (/(சலுகை|தள்ளுபடி)\s*\d/.test(r)) return true;
  // final65 discount paraphrases: "₹50 off", "50 rupees off",
  // "flat 50 off", "save ₹50", "₹50 discount", cashback amounts.
  if (/(₹|rs\.?|rupees?)\s*\d+\s*off\b/i.test(r)) return true;
  if (/\b\d+\s*(rupees?|rs\.?)\s+off\b/i.test(r)) return true;
  if (/\b(flat|get|save|extra|additional|up\s+to)\s+(₹|rs\.?|rupees?)?\s*\d+\s*off\b/i.test(r)) return true;
  if (/\b(save|saving|savings)\s+(of\s+)?(₹|rs\.?|rupees?)\s*\d+/i.test(r)) return true;
  if (/(₹|rs\.?|rupees?)?\s*\d+\s*(discount|offer|cashback)\b/i.test(r)
      && !/no (offer|discount|cashback)|சலுகை எதுவும் இல்லை/i.test(r)) return true;
  if (/\bcashback\b[^.!?\n]{0,30}(₹|rs\.?|rupees?|\d)/i.test(r)) return true;
  // coupon/promo/voucher claims (negated "no coupon needed" allowed)
  if (/\b(coupon|promo\s*code|voucher)\b/i.test(r)
      && !/\b(no|not|none|never|without)\b[^.!?\n]{0,25}\b(coupon|promo|voucher)\b/i.test(r)
      && !/\b(coupon|promo|voucher)\b[^.!?\n]{0,25}\b(not|no longer|unavailable|needed|required)\b/i.test(r)) return true;
  if (/கூப்பன்/.test(r) && !/கூப்பன்[^.!?\n]{0,25}இல்லை/.test(r) && !/இல்லை[^.!?\n]{0,25}கூப்பன்/.test(r)) return true;
  if (/\b(half\s+price|buy\s+one\s+get\s+one|bogo)\b/i.test(r)
      && !/\b(no|not|never)\b[^.!?\n]{0,20}\b(half\s+price|buy\s+one|bogo)\b/i.test(r)) return true;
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
    const all = JSON.parse(store.get(HELP_CACHE_KEY) || '[]')
      .filter(x => x && x.q !== helpCacheKey(q) && now - (x.at || 0) < HELP_CACHE_TTL && !helpReplyUnsafe(x.a));
    all.push({ q: helpCacheKey(q), a: String(reply).slice(0, 600), at: now });
    store.set(HELP_CACHE_KEY, JSON.stringify(all.slice(-20))); } catch {}
}
function helpCacheFind(q) {
  try { const k = helpCacheKey(q); if (!k) return '';
    const now = Date.now();
    const all = JSON.parse(store.get(HELP_CACHE_KEY) || '[]')
      .filter(x => x && now - (x.at || 0) < HELP_CACHE_TTL && !helpReplyUnsafe(x.a)); // expired/unsafe screened out
    try { store.set(HELP_CACHE_KEY, JSON.stringify(all)); } catch {}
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
window.addEventListener('online', () => { drawOfflineBar(); loadSettings(); loadDailyAd(); });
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
  en:{name:'English',speech:'en-IN'
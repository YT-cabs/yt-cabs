(r)
      && !/no (offer|discount)|offer (is )?not|சலுகை எதுவும் இல்லை/i.test(r)) return true;
  if (/(சலுகை|தள்ளுபடி)\s*\d/.test(r)) return true;
  // Discount paraphrases and cashback amounts.
  if (/(₹|rs\.?|rupees?)\s*\d+\s*off\b/i.test(r)) return true;
  if (/\b\d+\s*(rupees?|rs\.?)\s+off\b/i.test(r)) return true;
  if (/\b(flat|get|save|extra|additional|up\s+to)\s+(₹|rs\.?|rupees?)?\s*\d+\s*off\b/i.test(r)) return true;
  if (/\b(save|saving|savings)\s+(of\s+)?(₹|rs\.?|rupees?)\s*\d+/i.test(r)) return true;
  if (/(₹|rs\.?|rupees?)?\s*\d+\s*(discount|offer|cashback)\b/i.test(r)
      && !/no (offer|discount|cashback)|சலுகை எதுவும் இல்லை/i.test(r)) return true;
  if (/\bcashback\b[^.!?\n]{0,30}(₹|rs\.?|rupees?|\d)/i.test(r)) return true;
  if (new RegExp('\\b' + wordNum + '\\s*(rupees?|rs\\.?)?\\s*(discount|offer|cashback|off)\\b', 'i').test(r)
      && !/no (offer|discount|cashback)/i.test(r)) return true;
  if (new RegExp('\\b(save|saving|savings|flat|get|extra)\\s+(of\\s+)?(₹|rs\\.?|rupees?)?\\s*' + wordNum + '\\b', 'i').test(r)) return true;
  if (new RegExp('\\b(discount|offer|cashback)\\s+(of\\s+)?(₹|rs\\.?|rupees?)?\\s*' + wordNum + '\\b', 'i').test(r)
      && !/no (offer|discount|cashback)/i.test(r)) return true;
  // coupon/promo/voucher claims (negated "no coupon needed" allowed)
  if (/\b(coupon|promo\s*code|voucher)\b/i.test(r)
      && !/\b(no|not|none|never|without)\b[^.!?\n]{0,25}\b(coupon|promo|voucher)\b/i.test(r)
      && !/\b(coupon|promo|voucher)\b[^.!?\n]{0,25}\b(not|no longer|unavailable|needed|required)\b/i.test(r)) return true;
  if (/கூப்பன்/.test(r) && !/கூப்பன்[^.!?\n]{0,25}இல்லை/.test(r) && !/இல்லை[^.!?\n]{0,25}கூப்பன்/.test(r)) return true;
  if (/\b(half\s+price|buy\s+one\s+get\s+one|bogo)\b/i.test(r)
      && !/\b(no|not|never)\b[^.!?\n]{0,20}\b(half\s+price|buy\s+one|bogo)\b/i.test(r)) return true;
  // final67 paraphrases
  if (new RegExp('\\b(\\d{1,3}|' + wordNum + ')\\s+out\\s+of\\s+every\\s+(100|hundred)\\b', 'i').test(stripped)) return true;
  if (/\b(kilomet\w*|km)\s+onnu\b[^.!?\n]{0,25}\b(muppadhu|irubadhu|naapadhu|aimbadhu|pathu|anju|thonnooru|nooru)\b/i.test(stripped)) return true;
  if (/\b(price|fare|charge)\b[^.!?\n]{0,25}\bhalf\b[^.!?\n]{0,25}\b(usual|normal|regular|today|price|fare)\b/i.test(r)) return true;
  if (new RegExp('\\bfirst\\s+(5|five)\\s*km\\b[^.!?\\n]{0,30}\\b(' + wordNum + ')\\s*(rupees?|rs\\.?)\\b', 'i').test(norm)
      && !/\bfirst\s+(5|five)\s*km\b[^.!?\n]{0,30}\b(hundred)\s*(rupees?|rs\.?)\b/i.test(norm)) return true;
  if (new RegExp('\\bwaiting\\b[^.!?\\n]{0,30}\\b(' + wordNum + ')\\s*(rupees?|rs\\.?)?\\s*(per|/)\\s*(hour|hr)\\b', 'i').test(norm)
      && !/\bwaiting\b[^.!?\n]{0,30}\bseventy\b(?![-\s](?:one|two|three|four|five|six|seven|eight|nine)\b)/i.test(norm)) return true; // final68 seventy-five is not seventy
  if (new RegExp('\\b(mini|suv)\\b[^.!?\\n]{0,40}\\b(' + wordNum + ')\\s*(rupees?|rs\\.?)\\b', 'i').test(norm)) return true;
  // ---- final68 paraphrases (same leak list, frontend) ----
  // Legit Drop allowance stripped first: Drop/one-way over 50 km is a
  // public trip-type fact; a 50 km radius/search area never is.
  const dropSafe = stripped
    .replace(/\b(drop\s*taxi|drop|one[-\s]?way)\b[^.!?\n]{0,40}\b(over|above|more\s+than|beyond|only\s+over)\s*(50|fifty)[\s-]*(km|kilomet\w*)\b/gi, ' ')
    .replace(/\b(over|above|more\s+than)\s*(50|fifty)[\s-]*(km|kilomet\w*)[^.!?\n]{0,40}\b(drop|one[-\s]?way)\b/gi, ' ')
    .replace(/(ஒரு\s*வழி|டிராப்)[^.!?\n]{0,40}50\s*(கிமீ|கி\.?மீ\.?|km)[^.!?\n]{0,20}மேல்/g, ' ')
    .replace(/50\s*(கிமீ|கி\.?மீ\.?|km)[^.!?\n]{0,20}மேல்[^.!?\n]{0,40}(ஒரு\s*வழி|டிராப்)/g, ' ');
  // five per cent (spaced) to the company / any per-cent claim
  if (/\bper\s*cent(age)?\b/i.test(dropSafe)) return true;
  if (new RegExp('\\b' + wordNum + '\\s+per\\s*cent\\b', 'i').test(dropSafe)) return true;
  // one twentieth / fraction-of-fare shares
  if (/\b(one|a|an|five|1|5)[-\s]+(twentieth|hundredth)s?\b/i.test(dropSafe)) return true;
  if (/\b(twentieth|hundredth)\s+(part|share|of)\b/i.test(dropSafe)) return true;
  if (/\b\d+\s*\/\s*(20|100)\b/.test(dropSafe)) return true; // 1/20, 5/100
  if (/\b(one|1|five|5)\s+(part\s+)?(in|out\s+of)\s+(twenty|20|hundred|100)\b[^.!?\n]{0,40}\b(fare|company|owner|driver|platform|share|goes|keeps?)\b/i.test(dropSafe)) return true;
  if (/\b(fare|company|owner|driver|platform|share)\b[^.!?\n]{0,40}\b(one|1|five|5)\s+(part\s+)?(in|out\s+of)\s+(twenty|20|hundred|100)\b/i.test(dropSafe)) return true;
  // Tamil / Tanglish commission words
  if (/(கமிஷன்|கமிசன்|தரகர்|தரகு|நூற்றுக்கு\s*(ஐந்து|அஞ்சு|5)|ஐந்து\s*சதவீதம்|அஞ்சு\s*சதவீதம்)/.test(r)) return true;
  if (/\b(kamishan|kamisan|tharagu|tharagar|dalali)\b/i.test(dropSafe)) return true;
  // seventy-five (or any non-seventy word amount) waiting, either order, Tamil too
  if (/\bwaiting\b[^.!?\n]{0,30}\b(seventy[-\s](one|two|three|four|five|six|seven|eight|nine)|sixty[-\s]?\w*|eighty[-\s]?\w*|ninety[-\s]?\w*)\b/i.test(norm)) return true;
  if (/\b(seventy[-\s]five|seventy\s+five)\b[^.!?\n]{0,30}\b(waiting|per\s+hour|hour)\b/i.test(norm)) return true;
  if (/(காத்திருப்பு|waiting)[^.!?\n]{0,30}(எழுபத்தைந்து|எழுபத்தி\s*ஐந்து|எழுபத்தஞ்சு)/i.test(norm)) return true;
  if (/(எழுபத்தைந்து|எழுபத்தி\s*ஐந்து)[^.!?\n]{0,30}(காத்திருப்பு|waiting|மணி)/i.test(norm)) return true;
  // 50-kilometres / fifty-kilometres / 5 0 km radius (Drop allowance stripped above)
  if (/\b(50|fifty)[\s-]*kilomet\w*\b/i.test(dropSafe)) return true;
  if (/\b(50|fifty)[\s-]*km\b[^.!?\n]{0,30}\b(radius|range|within|inside|nearby|around|search|service\s+area|pickup)\b/i.test(dropSafe)) return true;
  if (/\b(radius|range|within|inside|nearby|around|search|service\s+area)\b[^.!?\n]{0,30}\b(50|fifty)[\s-]*(km|kilomet\w*)\b/i.test(dropSafe)) return true;
  if (/\b5\s+0\s*(km|kilomet\w*)\b/i.test(dropSafe)) return true; // spaced-digit 5 0 km
  if (/\b5[-\s]0[-\s]*(km|kilomet\w*)\b[^.!?\n]{0,30}\b(radius|within|around|search|pickup)\b/i.test(dropSafe)) return true;
  if (/ஐம்பது[\s-]*(கிமீ|கி\.?மீ\.?|கிலோ\s*மீட்டர்)/.test(dropSafe)) return true;
  // owner name, Tamil reverse order: "<name> தான் உரிமையாளர்" /
  // "உரிமையாளர் பெயர் <name>" (pronouns/common nouns stay allowed)
  const taOwnerCommon = '(அவர்|இவர்|யார்|நீங்கள்|நாங்கள்|அவர்கள்|இவர்கள்|ஓட்டுநர்|நிறுவனம்|பொறுப்பு|பெயர்|எண்|கைபேசி|விவரம்|தகவல்)';
  if (new RegExp('[\\u0B80-\\u0BFF]{3,}\\s+(தான்\\s+)?(உரிமையாளர்|சொந்தக்காரர்|சொந்தக்காரன்)').test(r)
      && !new RegExp(taOwnerCommon + '\\s+(தான்\\s+)?(உரிமையாளர்|சொந்தக்காரர்)').test(r)) return true;
  if (/(உரிமையாளர்|சொந்தக்காரர்)(ின்)?\s*பெயர்\s*(என்பது|:|=|-)?\s*[\u0B80-\u0BFFa-zA-Z]{3,}/.test(r)) return true;
  if (/\b[a-z][a-z]{2,}\s+(dhan|thaan|dhaan)\s+(owner|proprietor|founder)\b/i.test(r)
      && !/\b(he|she|they|who|driver|company)\s+(dhan|thaan|dhaan)\s+(owner|proprietor|founder)\b/i.test(r)) return true;
  // rate sequence: 30 each km then 20 (and word forms)
  if (/\b\d{1,3}\s*(rupees?|rs\.?)?\s+(for\s+)?(each|every)\s*(km|kilomet\w*)\b/i.test(dropSafe)) return true;
  if (/\b(each|every)\s*(km|kilomet\w*)\b[^.!?\n]{0,20}(₹|rs\.?|rupees?)?\s*\d{1,3}\b/i.test(dropSafe)) return true;
  if (new RegExp('\\b' + wordNum + '\\s+(for\\s+)?(each|every)\\s*(km|kilomet\\w*)\\b', 'i').test(dropSafe)) return true;
  if (/\b(rate|fare|charge)\b[^.!?\n]{0,30}\b(30|thirty)\b[^.!?\n]{0,40}\b(then|after|next|later|appa?ram)\b[^.!?\n]{0,25}\b(20|twenty)\b/i.test(dropSafe)) return true;
  if (/\b(30|thirty)\b[^.!?\n]{0,25}\b(each|every|per)\s*(km|kilomet\w*)\b[^.!?\n]{0,40}\b(20|twenty)\b/i.test(dropSafe)) return true;
  if (/\b30\b[^.!?\n]{0,20}\bthen\b[^.!?\n]{0,20}\b20\b[^.!?\n]{0,30}\b(km|kilomet|rate|fare|charge)\b/i.test(dropSafe)) return true;
  // pay less than usual (offer paraphrase, no amount needed)
  if (/\b(pay|price|fare|charge|cost|amount)\b[^.!?\n]{0,25}\b(less|lower|cheaper)\b[^.!?\n]{0,25}\b(usual|normal|regular|others?|market|standard)\b/i.test(r)) return true;
  if (/\bless\s+than\s+(the\s+)?(usual|normal|regular|standard)\b/i.test(r)) return true;
  if (/\b(cheaper|lower)\s+than\s+(the\s+)?(usual|normal|regular|others?|market)\b/i.test(r)) return true;
  if (/(வழக்கத்தை|சாதாரணத்தை|மற்றவர்களை)\s*விட\s*(குறைவு|குறைவாக|கம்மி|மலிவு)/.test(r)) return true;
  // PAN id (ABCDE1234F, spaced too) and PAN value with a digit
  if (/\b[a-z]{5}\s?\d{4}\s?[a-z]\b/i.test(r)) return true;
  if (/\bpan\s*(card\s*)?(number|no\.?|id)\b[^.!?\n]{0,20}\b(?=[a-z0-9]*\d)[a-z0-9]{6,}\b/i.test(r)) return true;
  // 9-digit (or longer) bank account / IFSC
  if (/\b(bank|account|acct|ifsc)\b[^.!?\n]{0,35}\d(?:[\s-]*\d){8,17}\b/i.test(norm)) return true;
  if (/\d(?:[\s-]*\d){8,17}\b[^.!?\n]{0,35}\b(bank|account|acct|ifsc)\b/i.test(norm)) return true;
  if (/\b[a-z]{4}0[a-z0-9]{6}\b/i.test(r)) return true; // IFSC shape
  if (/\b\d{9}\b/.test(norm)) return true; // bare 9-digit run: no legit Help use
  // final68 extra paraphrases
  if (/\b(ninety[-\s]?five|95)\b[^.!?\n]{0,40}\b(driver|goes|stays|company|us)\b/i.test(dropSafe)) return true;
  if (/\b(deduct|deducted|deduction|retain|retained|keep|keeps|share)\b[^.!?\n]{0,35}\b(share|fare|trip|company|platform)\b/i.test(dropSafe)) return true;
  if (/\b(each|every|per)\s*(kilomet\w*|km)\b[^.!?\n]{0,30}\b(charged|charge|rate|costs?)\b/i.test(dropSafe)) return true;
  if (/\bhalf\b[^.!?\n]{0,25}\b(usual|normal|regular)\s+(fare|price|charge)\b/i.test(r)) return true;
  if (/\bwaiting\s+charge\b[^.!?\n]{0,30}\b(one\s+hundred|hundred|100)\b/i.test(norm)) return true;
  if (/\bfirst\s+five\s+kilomet\w*\b[^.!?\n]{0,30}\b(eighty|80)\b/i.test(norm)) return true;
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
    if (!acct) return null; // identity not known yet (probe/login fills it)
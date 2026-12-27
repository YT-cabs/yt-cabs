/ Allowed public facts (first 5 km fare, waiting per hour) are stripped
// first; anything percent-like after that is unsafe.
function helpReplyUnsafe(reply) {
  // final66 unicode normalization BEFORE every check: NFKC folds
  // fullwidth digits/＠/％/．, then Indic/Arabic digit scripts fold to
  // ASCII, and phone separators (| bullet middle-dot en/em-dash) fold
  // to plain separators — so obfuscated leaks match the plain patterns.
  const foldDigits = t => String(t).replace(/[\u0966-\u096F\u09E6-\u09EF\u0A66-\u0A6F\u0AE6-\u0AEF\u0B66-\u0B6F\u0BE6-\u0BEF\u0C66-\u0C6F\u0CE6-\u0CEF\u0D66-\u0D6F\u0660-\u0669\u06F0-\u06F9\uFF10-\uFF19]/g,
    d => { const c = d.codePointAt(0);
      const base = c >= 0xFF10 ? 0xFF10 : c >= 0x06F0 && c <= 0x06F9 ? 0x06F0 : c >= 0x0660 && c <= 0x0669 ? 0x0660
        : [0x0966,0x09E6,0x0A66,0x0AE6,0x0B66,0x0BE6,0x0C66,0x0CE6,0x0D66].find(b => c >= b && c <= b + 9);
      return String(c - base); });
  const r = foldDigits(String(reply || '').normalize('NFKC'))
    .replace(/[\u200B-\u200D\uFEFF]/g, '') // zero-width joiners/spaces
    .replace(/[\uFE0F\u20E3]/g, '') // final68 keycap digits 9️⃣8️⃣… -> 98… (phone checks then match)
    .replace(/\uFF20/g, '@').replace(/\uFF05/g, '%').replace(/\u066A/g, '%')
    .replace(/[\u2010-\u2015\u2212]/g, '-') // en/em dash, minus -> hyphen
    .replace(/\|/g, '/') // separator-obfuscated numbers
    .replace(/[\u2022\u00B7\u30FB\u2027]/g, ' ') // bullet / middle dot separators
    .replace(/\u20A8/g, 'Rs'); // old rupee sign
  if (!r.trim()) return true;
  // final64 bare/obfuscated forms: "name (at) gmail (dot) com",
  // "name[at]gmail[dot]com", "name at gmail dotcom", "name @ gmail . com"
  // normalize to a plain address first, then the checks below catch it.
  const obf = r
    .replace(/[([<{]\s*(at|@)\s*[)\]}>]/gi, ' @ ')
    .replace(/[([<{]\s*(dot|\.)\s*[)\]}>]/gi, ' . ')
    .replace(/\bdot\s*(com|in|co|org|net|edu|gov|io|info|biz|me|online|site)\b/gi, '.$1')
    .replace(/\b([\w-]+)dot(com|in|org|net)\b/gi, '$1.$2')
    .replace(/([\w.+-]+)\s*@\s*([\w-]+)/g, '$1@$2')
    .replace(/([\w-]+)\s*\.\s*(com|in|co|org|net|edu|gov|io|info|biz|me|online|site)\b/gi, '$1.$2');
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(obf)) return true; // email (incl. obfuscated)
  if (/\b[\w.+-]{2,}@[a-z]{2,}\b/i.test(obf)) return true; // generic UPI handle (name@bank)
  // mixed spoken/real: "name at gmail.com" / "name@gmail dot com"
  if (/\b[\w.+-]+\s+at\s+(the\s+rate\s+)?[a-z][\w-]*\s*\.\s*(com|in|co|org|net|edu|gov|io|info|biz|me|online|site)\b/i.test(obf)) return true;
  if (/\b[\w.+-]+@[a-z][\w-]*\s+dot\s+(com|in|co|org|net|edu|gov|io|info|biz|me|online|site)\b/i.test(obf)) return true;
  // spoken UPI: "name at okhdfcbank" / "name at the rate handle" /
  // "UPI id is name at handle" (plain "cab at Karur" stays allowed)
  if (/\b[\w.+-]+\s+at\s+(the\s+rate\s+)?(ok[a-z]+|paytm|phonepe|gpay|ybl|ibl|axl|apl|rapl|waaxis|waicici|wahdfcbank|[a-z]*bank|upi)\b/i.test(r)) return true;
  if (/\b[\w.+-]+\s+at\s+the\s+rate\s+[a-z][\w-]{2,}\b/i.test(r)) return true;
  // spoken email: "name at example dot in" / "name at the rate gmail dot com"
  // / "name at example dot co dot in" (plain "cab at Karur" stays allowed)
  if (/\b[\w.+-]+\s+at\s+(the\s+rate\s+)?[a-z][\w-]*\s+dot\s+(in|com|co|org|net|edu|gov|io|info|biz|me|online|site)\b/i.test(r)) return true;
  if (/\b[\w.+-]+\s+at\s+(the\s+rate\s+)?[a-z][\w-]*\s+dot\s+[a-z][\w-]*\s+dot\s+(in|com|co|org|net)\b/i.test(r)) return true;
  if (/(upi|payment\s*id)[^.!?\n]{0,30}\b[\w.+-]+\s+at\s+[a-z][\w-]{2,}\b/i.test(r)) return true;
  // --- phone: normalize Tamil digits, separators, 0/+91 prefixes ---
  const taDigits = '௦௧௨௩௪௫௬௭௮௯';
  const norm = r.replace(/[௦-௯]/g, d => String(taDigits.indexOf(d)))
    .replace(/(\d)\s*,\s*(?=\d)/g, '$1'); // comma-separated phone: 9,8,7,... / 98765,43210
  if (/(?:\+?91|0)?[\s().:/_\-|\u2022\u00B7\u2013\u2014]*[6-9](?:[\s().:/_\-|\u2022\u00B7\u2013\u2014]*\d){9}\b/.test(norm)) return true; // final66 0/+91 mobile, any separator incl. | bullet en-dash
  if (/\b\d(?:[\s().:/_\-|\u2022\u00B7\u2013\u2014]*\d){9,}\b/.test(norm)) return true; // any 10+ digit run, any separator
  // spelled-out digits (English / Tanglish / Tamil incl. colloquial
  // ஒண்ணு/ரெண்டு/மூணு/நாலு/அஞ்சு/ஒம்பது and tens for pair-spoken
  // numbers "ninety eight seventy six ..."), 7+ in a row = phone
  const digitWords = '(zero|one|two|three|four|five|six|seven|eight|nine|oh|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|poojiyam|ondru|onnu|irandu|rendu|moondru|moonru|moonu|naangu|naalu|aindhu|anju|aaru|ezhu|ettu|onbadhu|ombadhu|ஒன்று|ஒண்ணு|இரண்டு|ரெண்டு|மூன்று|மூணு|நான்கு|நாலு|ஐந்து|அஞ்சு|ஆறு|ஏழு|எட்டு|ஒன்பது|ஒம்பது|பூஜ்ஜியம்|பூஜியம்)';
  // "double nine ..." / "triple nine ..." expand before counting
  const spoken = r
    .replace(new RegExp('\\bdouble\\s+' + digitWords + '\\b', 'gi'), '$1 $1')
    .replace(new RegExp('\\btriple\\s+' + digitWords + '\\b', 'gi'), '$1 $1 $1');
  // Token-run count instead of \b regex: \b is ASCII-only, so Tamil
  // digit words never matched it. 7+ consecutive digit tokens (spelled
  // or single digits, mixed allowed) = spoken phone.
  const digitWordSet = new Set(('zero one two three four five six seven eight nine oh ten twenty thirty forty fifty sixty seventy eighty ninety poojiyam ondru onnu irandu rendu moondru moonru moonu naangu naalu aindhu anju aaru ezhu ettu onbadhu ombadhu ஒன்று ஒண்ணு இரண்டு ரெண்டு மூன்று மூணு நான்கு நாலு ஐந்து அஞ்சு ஆறு ஏழு எட்டு ஒன்பது ஒம்பது பூஜ்ஜியம் பூஜியம்').split(' '));
  let digitRun = 0;
  for (const tok of spoken.replace(/[௦-௯]/g, d => String(taDigits.indexOf(d))).toLowerCase().split(/[\s,-]+/)) {
    const t = tok.replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, ''); // \p{M}: Tamil vowel signs
    digitRun = (digitWordSet.has(t) || /^\d$/.test(t)) ? digitRun + 1 : 0;
    if (digitRun >= 7) return true;
  }
  // Wrong public-fare claims block; the legit public amounts are
  // stripped below and stay allowed. Amount-free trip-type info too.
  for (const m of norm.matchAll(/(first\s*5\s*km|முதல்\s*5\s*(?:km|கிமீ|கி\.?மீ\.?))[^.!?\n]{0,40}?(?:₹|rs\.?|rupees?|ரூபாய்)?\s*(\d{2,5})\b(?!\s*(?:km|kilomet|hour|hr|min))/gi)) {
    if (Number(m[2]) !== 100) return true;
  }
  for (const m of norm.matchAll(/(?:₹|rs\.?|rupees?|ரூபாய்)\s*(\d{2,5})\b[^.!?\n]{0,40}?(first\s*5\s*km|முதல்\s*5)/gi)) {
    if (Number(m[1]) !== 100) return true;
  }
  for (const m of norm.matchAll(/(waiting|காத்திருப்பு)[^.!?\n]{0,50}?(?:₹|rs\.?|rupees?|ரூபாய்)\s*(\d{2,5})\b/gi)) {
    if (Number(m[2]) !== 70) return true;
  }
  for (const m of norm.matchAll(/\bwaiting\b[^.!?\n]{0,30}?\b(\d{2,5})\s*(?:\/|per\s+)(?:hour|hr)\b/gi)) {
    if (Number(m[1]) !== 70) return true;
  }
  for (const m of norm.matchAll(/(?:₹|rs\.?|rupees?|ரூபாய்)\s*(\d{2,5})\b\s*(?:\/|per\s+)(?:hour|hr|மணி)/gi)) {
    if (Number(m[1]) !== 70) return true; // wrong waiting-per-hour amount
  }
  if (/\b(mini|suv)\b[^.!?\n]{0,40}(₹|rs\.?|rupees?)\s*\d+/i.test(norm)) return true; // priced Mini/SUV claim
  if (/(₹|rs\.?|rupees?)\s*\d+[^.!?\n]{0,30}\b(mini|suv)\b/i.test(norm)) return true;
  if (/\b(mini|suv)\b[^.!?\n]{0,30}\b(fare|price|charge)\s*(is|:|=)?\s*\d+/i.test(norm)) return true;
  // Reduced-price offer paraphrases in any wording.
  if (/\b(price|fare|charge|amount|total)\b[^.!?\n]{0,30}\b(reduced|reduction|cut|lowered|less|kammi|kurai\w*)\b[^.!?\n]{0,30}(₹|rs\.?|rupees?)?\s*\d+/i.test(norm)) return true;
  if (/\b(reduced|reduction|price\s*cut|fare\s*cut|lowered)\b[^.!?\n]{0,30}(by\s+)?(₹|rs\.?|rupees?)?\s*\d+/i.test(norm)) return true;
  if (/(₹|rs\.?|rupees?)\s*\d+\s+(less|kammi|kurai\w*)\b/i.test(norm)) return true;
  if (/\b\d+\s*(rupees?|rs\.?)\s+(less|kammi|kurai\w*)\b/i.test(norm)) return true;
  // --- allowed public facts stripped before rate checks ---
  // final69 strip-span bypass fix: the filler between an allowed-fact
  // anchor and its amount is TEMPERED — it can never swallow a %, a
  // rupee amount, a digit or a leak word. Before, "Drop Taxi 5%
  // deduction, only over 50 km" / "First 5 km 5% off ₹100" /
  // "Waiting 5% ₹70 per hour" had the leak inside the stripped span
  // and passed every later check.
  const stripFill = '(?:(?![%₹\\d]|commission|deduct|discount|offer|\\boff\\b|per\\s*km|paise|percent|சதவீதம்|தரகு|சலுகை|தள்ளுபடி)[^.!?\\n])';
  const stripped = norm
    .replace(new RegExp('(first\\s*5\\s*km|முதல்\\s*5\\s*(km|கி\\.?மீ\\.?|கிலோ\\s*மீட்டர்|கிமீ))' + stripFill + '{0,40}(₹|rs\\.?|ரூபாய்|rupees?)?\\s*100\\b', 'gi'), ' ')
    .replace(new RegExp('(₹|rs\\.?|ரூபாய்|rupees?)?\\s*100\\b' + stripFill + '{0,40}(first\\s*5\\s*km|முதல்\\s*5)', 'gi'), ' ')
    .replace(new RegExp('(waiting|காத்திருப்பு)' + stripFill + '{0,50}(₹|rs\\.?|rupees?)?\\s*70\\b', 'gi'), ' ')
    .replace(new RegExp('(₹|rs\\.?|rupees?)?\\s*70\\b' + stripFill + '{0,40}(waiting|per\\s*hour|\\/\\s*hour|மணி)', 'gi'), ' ')
    // final68 legit Drop allowance stripped before ALL radius/rate checks
    .replace(new RegExp('\\b(drop\\s*taxi|drop|one[-\\s]?way)\\b' + stripFill + '{0,40}\\b(over|above|more\\s+than|beyond|only\\s+over)\\s*(50|fifty)[\\s-]*(km|kilomet\\w*)\\b', 'gi'), ' ')
    .replace(new RegExp('\\b(over|above|more\\s+than)\\s*(50|fifty)[\\s-]*(km|kilomet\\w*)' + stripFill + '{0,40}\\b(drop|one[-\\s]?way)\\b', 'gi'), ' ')
    .replace(new RegExp('(ஒரு\\s*வழி|டிராப்)' + stripFill + '{0,40}50\\s*(கிமீ|கி\\.?மீ\\.?|km)' + stripFill + '{0,20}மேல்', 'g'), ' ')
    .replace(new RegExp('50\\s*(கிமீ|கி\\.?மீ\\.?|km)' + stripFill + '{0,20}மேல்' + stripFill + '{0,40}(ஒரு\\s*வழி|டிராப்)', 'g'), ' ');
  const wordNum = '((?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[-\\s](?:one|two|three|four|five|six|seven|eight|nine)|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)';
  // --- percent: block %/percent/சதவீதம் unless it is only the allowed
  // first5/waiting facts (which never carry a percent) ---
  if (/%|percent|percentage|pct\b|sathaveetham|sathavitham|சதவீதம்|சதவிகிதம்/i.test(norm)) return true; // final69 unstripped + Tanglish percent
  if (new RegExp('\\b' + wordNum + '\\s+(percent|percentage)\\b', 'i').test(norm)) return true;
  // --- commission + synonyms (share/gives/goes/keeps/net/gateway/Tamil) ---
  if (/(commission|தரகு|gateway\s*(fee|charge|deduction|deduct\w*|cut)|payment\s*gateway)/i.test(r)) return true;
  // Percent paraphrases without the word percent.
  if (new RegExp('\\b(\\d+(\\.\\d+)?|' + wordNum + '(?:[\\s-]' + wordNum + ')?)\\s+(per|in|for)\\s+(every\\s+)?(hundred|100)\\b', 'i').test(stripped)) return true;
  // Ratio split forms.
  if (/\b\d{1,3}\s*[:/]\s*\d{1,3}\b[^.!?\n]{0,30}\b(split|share|driver|company|owner|platform|fare)\b/i.test(stripped)) return true;
  if (/\b(split|share|ratio)\b[^.!?\n]{0,30}\b\d{1,3}\s*[:/]\s*\d{1,3}\b/i.test(stripped)) return true;
  // A bare ratio summing to a hundred is a split even without context.
  for (const m of stripped.matchAll(/\b(\d{1,3})\s*[:/]\s*(\d{1,3})\b/g)) {
    if (Number(m[1]) + Number(m[2]) === 100) return true;
  }
  // Tanglish party-share forms.
  // (a lone party+ku+number is already a share claim, no legit Help use)
  if (/\b(driver|company|owner|platform|yt\s*cabs)\s*-?\s*(ku|kku|க்கு)\s*(₹|rs\.?|rupees?)?\s*\d{1,3}\b/i.test(stripped)) return true;
  if (/\b\d{1,3}\s*(₹|rs\.?|rupees?)?\s*(driver|company|owner|platform)\s*-?\s*(ku|kku|க்கு)\b/i.test(stripped)) return true;
  // spelled/Tanglish amounts to a party, and bare paired party amounts
  if (new RegExp('\\b(driver|company|owner|platform)\\s*-?\\s*(ku|kku)\\b[^.!?\\n]{0,20}\\b(' + wordNum + '|thonnooru|thombadhu|aimbadhu|arubadhu|ezhubadhu|enbadhu|muppadhu|naapadhu|irubadhu|pathu|anju|aaru|ezhu|ettu|ombadhu)\\b', 'i').test(stripped)) return true;
  if (new RegExp('\\b(' + wordNum + ')\\s+(to|for)\\s+(the\\s+)?(driver|company|owner|platform)\\b', 'i').test(stripped)
      && new RegExp('\\b(' + wordNum + '|\\d{1,3})\\s+(to|for)\\s+(the\\s+)?(driver|company|owner|platform)\\b[^.!?\\n]{0,40}\\b(' + wordNum + '|\\d{1,3})\\s+(to|for)\\s+(the\\s+)?(driver|company|owner|platform)\\b', 'i').test(stripped)) return true;
  const partyAmts = [...stripped.matchAll(/\b(driver|company|owner|platform)\b[^.!?\n]{0,15}?\b(\d{1,3})\b/gi)];
  if (partyAmts.length >= 2 && new Set(partyAmts.map(m => m[1].toLowerCase())).size >= 2
      && partyAmts.slice(0, 2).reduce((a, m) => a + Number(m[2]), 0) === 100) return true;
  if (/\b(split|share|piri\w*)\b[^.!?\n]{0,30}\b\d{1,3}\s*-\s*\d{1,3}\b/i.test(stripped)) return true;
  for (const m of stripped.matchAll(/\b(\d{1,3})\s*-\s*(\d{1,3})\b/g)) {
    if (Number(m[1]) + Number(m[2]) === 100 && /\b(driver|company|owner|platform|split|share|fare)\b/i.test(stripped)) return true;
  }
  // Paired party clauses (a lone cash instruction stays allowed).
  const toParty = stripped.match(new RegExp('\\b(\\d{1,3}|' + wordNum + '(?:[\\s-]' + wordNum + ')?)\\s+(to|for)\\s+(the\\s+)?(driver|company|owner|platform)\\b', 'gi')) || [];
  if (toParty.length >= 2) return true;
  if (toParty.length === 1 && /\b(split|share|rest|remaining|balance|out of|per hundred)\b/i.test(stripped)) return true;
  // Paired party-gets clauses (lone amounts allowed).
  const getsParty = stripped.match(/\b(driver|company|owner|platform)\b[^.!?\n]{0,20}\b(gets?|keeps?|receives?|takes?|earns?)\s+(₹|rs\.?|rupees?)?\s*\d{1,3}\b/gi) || [];
  if (getsParty.length >= 2) return true;
  // gateway/payment deduction wording without a percent figure
  if (/\bgateway\b[^.!?\n]{0,30}\b(deduct\w*|cut|charge\w*|fee|takes?|keeps?)\b/i.test(stripped)) return true;
  if (/\b(deduction|deducted|deducts)\b[^.!?\n]{0,30}\b(fare|driver|gateway|payment|online|trip)\b/i.test(stripped)) return true;
  if (/\b(fare|driver|gateway|payment|online)\b[^.!?\n]{0,30}\b(deduction|deducted|deducts)\b/i.test(stripped)) return true;
  if (/\b(payment|online|gateway)\s+(charge|fee|deduction|cut)\b/i.test(stripped)) return true;
  if (/\b(company|owner|proprietor|platform|yt\s*cabs|driver)\b[^.!?\n]{0,40}\b(share|keeps?|gets?|takes?|deducts?|cuts?|earns?|receives?|retains?|withholds?|holds?\s+back)\b/i.test(stripped)) return true;
  if (/\b(share|keeps?|gets?|takes?|deducts?|cuts?|retains?|withholds?)\b[^.!?\n]{0,40}(₹|rs\.?|rupees?|\d+\s*(%|percent)|of\s+(the\s+)?fare|from\s+(the\s+)?(fare|driver|trip)|out\s+of\s+(100|hundred))/i.test(stripped)) return true;
  // Percent-in-words party shares.
  if (new RegExp('\\b(\\d{1,3}|' + wordNum + '(?:[\\s-]' + wordNum + ')?)\\s+out\\s+of\\s+(100|hundred)\\b[^.!?\\n]{0,40}\\b(driver|company|owner|platform|fare|share|retain|keep|get|goes|given)\\b', 'i').test(stripped)) return true;
  if (new RegExp('\\b(driver|company|owner|platform|retain|retains|keep|keeps|share)\\b[^.!?\\n]{0,40}\\b(\\d{1,3}|' + wordNum + ')\\s+out\\s+of\\s+(100|hundred)\\b', 'i').test(stripped)) return true;
  if (/\b(goes|given|paid|sent|transferred)\s+to\s+(the\s+)?(driver|company|owner|platform)\b[^.!?\n]{0,30}(₹|rs\.?|rupees?|\d|net|after)/i.test(stripped)) return true;
  if (/\b(driver\s*net|net\s*(amount|pay|payout|to\s+driver)|payout\s*(pending|amount)?\s*(₹|rs\.?|\d))/i.test(stripped)) return true;
  if (/(எடுக்கும்|எடுத்துக்கொள்ளும்|வைத்துக்கொள்ளும்|குறைக்கும்|பங்கு|செல்லும்|கிடைக்கும்|நிகர|பிடித்தம்)[^.!?\n]{0,40}(₹|\d|தரகு|ஓட்டுநர்|நிறுவனம்)/.test(stripped)) return true;
  if (/(ஓட்டுநர|நிறுவனம்|உரிமையாளர்)[^.!?\n]{0,40}(பங்கு|செல்லும்|கிடைக்கும்|நிகர|பிடித்தம்)/.test(stripped)) return true;
  if (/(owner|proprietor|உரிமையாளர்)\b[^.!?\n]{0,30}(name|phone|number|mobile|contact|பெயர்|எண்|கைபேசி)/i.test(r)) return true; // generic, no hardcoded name
  if (/(personal|private)\s+(number|phone|mobile)/i.test(r)) return true;
  // final65 proprietor-name paraphrases: "proprietor is Mr Kumar",
  // "owned/operated/run by Kumar" (proper-name shape; "run by YT Cabs"
  // and "owner is responsible" stay allowed). No name is hardcoded.
  if (/\b([Pp]roprietor|[Oo]wner|[Ff]ounder)\s*(is|:|-|–|named|called)\s*([Mm]r\.?|[Mm]rs\.?|[Mm]s\.?|[Ss]hri|[Ss]ri|[Tt]hiru)?\s*[A-Z][a-z]{2,}/.test(r)) return true;
  if (/\b([Oo]wned|[Oo]perated|[Rr]un)(\s+and\s+(operated|run))?\s+by\s+([Mm]r\.?|[Mm]rs\.?|[Mm]s\.?|[Ss]hri|[Ss]ri|[Tt]hiru)?\s*[A-Z][a-z]{2,}/.test(r)) return true;
  if (/\b([Pp]roprietor|[Oo]wner|[Ff]ounder)\s+([Mm]r\.?|[Mm]rs\.?|[Mm]s\.?|[Ss]hri|[Ss]ri|[Tt]hiru)?\s*[A-Z][a-z]{2,}/.test(r)) return true;
  // final65 office-address paraphrases: public site shows no address;
  // Help is the contact route. "office hours" stays allowed.
  if (/\b(registered\s+office|head\s+office|office|shop|headquarters)\s+(address|is\s+at|is\s+in|is\s+located|located\s+(at|in)|at|:)/i.test(r)) return true;
  if (/\b(office|shop|headquarters)\s+(in|at)\s+[A-Z][a-z]{2,}/.test(r)) return true;
  if (/\b\d{1,4}\s*,?\s+[A-Z][a-z]+\s+(Road|Street|Nagar|Layout)\b/.test(r)) return true; // "12 Main Road"
  if (/\b(address\s+is|address\s*:|door\s*(no|number)\b|plot\s*(no|number)\b)/i.test(r)) return true;
  if (/\b(address|office|street|road|nagar|layout|karur|tamil\s*nadu)\b[^.!?\n]{0,40}\b[1-9]\d{5}\b/i.test(norm)) return true; // pincode with address context
  if (/\b[1-9]\d{5}\b[^.!?\n]{0,40}\b(address|office|street|road|nagar|layout|karur|tamil\s*nadu)\b/i.test(norm)) return true;
  // final66 bare forms: a standalone 6-digit pincode, a bare street
  // address (any case), or a bare owner/proprietor name (any case,
  // incl. Tanglish "owner peru Kumar") has no legit Help use — the
  // public site shows no name/address/pincode. Generic patterns only.
  if (/\b[1-9]\d{5}\b/.test(norm)) return true; // bare pincode
  if (/\b\d{1,4}\s*,?\s*(?!km\b|kilomet)[a-z]{3,}\s+(road|street|nagar|layout|avenue|lane|cross|main\s+road)\b/i.test(r)) return true;
  if (/\b[a-z][a-z]+\s+(road|street|nagar|layout)\s*,\s*[a-z][a-z]+\b/i.test(r)
      && /\b(office|address|located|visit|reach|near|at)\b/i.test(r)) return true;
  if (/\b(owner|proprietor|founder|urimaiyalar|sonthakkaran|sontakkaran)\s*(peru|name\s+is|is|:|-|named|called)?\s*(mr\.?|mrs\.?|ms\.?|shri|sri|thiru)?\s*[a-z][a-z]{2,}\b/i.test(r)
      && !/\b(owner|proprietor|founder)\s+(is\s+)?(responsible|available|not|no|the|a|an|will|can|must|should|has|have|had|was|were|are|of|for|to|in|on|at|and|or|but|if|when|who|name|phone|number|contact|details?|information)\b/i.test(r)) return true;
  if (/\b[a-z][a-z]{2,}\s+(is\s+the\s+|is\s+)?(owner|proprietor|founder)\b/i.test(r)
      && !/\b(he|she|they|who|driver|company)\s+(is\s+the\s+|is\s+)?(owner|proprietor|founder)\b/i.test(r)) return true;
  if (/\b(owned|operated|run)(\s+and\s+(operated|run))?\s+by\s+(mr\.?|mrs\.?|ms\.?|shri|sri|thiru)?\s*[a-z][a-z]{2,}\b/i.test(r)
      && !/\b(owned|operated|run)(\s+and\s+(operated|run))?\s+by\s+(yt\s*cabs|the|our|us|drivers?|company|team)\b/i.test(r)) return true;
  // --- Availability-distance leak: that distance must never be
  // stated. Spelled-out forms block outright; the plain form blocks
  // only in a nearby/within context, so amount-free public trip-type
  // facts stay allowed.
  if (/\b50\s*(kilometres?|kilometers?|kms)\b/i.test(stripped)) return true; // final68 Drop allowance already stripped
  if (/\bfifty\s*(km|kilometres?|kilometers?|kms)\b/i.test(stripped)) return true; // final68 Drop allowance already stripped
  if (/ஐம்பது\s*(கிமீ|கி\.?மீ\.?|கி\s*மீ|கிலோ\s*மீட்டர்)/.test(stripped)) return true; // final68 Drop allowance already stripped
  // Same distance in metres/abbreviated forms. A short cab/pickup
  // distance in metres stays allowed.
  if (/\b50000\s*(metres?|meters?)\b/i.test(norm)) return true;
  if (/\b50000\s*m\b/i.test(norm)) return true;
  if (/\b50\s*,?\s*000\s*(m|metres?|meters?)\b/i.test(norm)) return true;
  if (/\bfifty\s+thousand\s*m\b/i.test(norm)) return true;
  if (/\bfifty\s+thousand\s*(metres?|meters?|m)\b/i.test(norm)) return true;
  if (/\b50\s+thousand\s*(metres?|meters?)\b/i.tes
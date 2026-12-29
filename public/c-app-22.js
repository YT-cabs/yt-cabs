 ' ')
    // final68 legit Drop allowance stripped before ALL radius/rate checks
    .replace(new RegExp('\\b(drop\\s*taxi|drop|one[-\\s]?way)\\b' + stripFill + '{0,40}\\b(over|above|more\\s+than|beyond|only\\s+over)\\s*(50|fifty)[\\s-]*(km|kilomet\\w*)\\b', 'gi'), ' ')
    .replace(new RegExp('\\b(over|above|more\\s+than)\\s*(50|fifty)[\\s-]*(km|kilomet\\w*)' + stripFill + '{0,40}\\b(drop|one[-\\s]?way)\\b', 'gi'), ' ')
    .replace(new RegExp('(ஒரு\\s*வழி|டிராப்)' + stripFill + '{0,40}50\\s*(கிமீ|கி\\.?மீ\\.?|km)' + stripFill + '{0,20}மேல்', 'g'), ' ')
    .replace(new RegExp('50\\s*(கிமீ|கி\\.?மீ\\.?|km)' + stripFill + '{0,20}மேல்' + stripFill + '{0,40}(ஒரு\\s*வழி|டிராப்)', 'g'), ' ')
    // final74 Tanglish legit public facts (drop/round over 50, waiting)
    .replace(new RegExp('\\b(drop\\s*taxi|drop|round\\s*trip)\\b' + stripFill + '{0,40}\\b50\\s*(km|kilomet\\w*)\\s*(ku\\s*)?mela\\b' + stripFill + '{0,40}(waiting\\s*free|free\\s*waiting|dhaan|dhan|varum|illa)?', 'gi'), ' ')
    .replace(new RegExp('\\b50\\s*(km|kilomet\\w*)\\s*(ku\\s*)?mela\\b' + stripFill + '{0,40}\\b(drop|round\\s*trip)\\b' + stripFill + '{0,30}(waiting\\s*free|free)?', 'gi'), ' ')
    .replace(new RegExp('\\b(round\\s*trip|drop)\\b' + stripFill + '{0,30}\\bfirst\\s*1\\s*hour\\b' + stripFill + '{0,20}\\bwaiting\\s*free\\b', 'gi'), ' ');
  const wordNum = '((?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[-\\s](?:one|two|three|four|five|six|seven|eight|nine)|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)';
  // --- percent: block %/percent/சதவீதம் unless it is only the allowed
  // first5/waiting facts (which never carry a percent) ---
  if (/%|percent|percentage|pct\b|sathaveetham|sathavitham|சதவீதம்|சதவிகிதம்/i.test(norm)) return true; // final69 unstripped + Tanglish percent
  if (new RegExp('\\b' + wordNum + '\\s+(percent|percentage)\\b', 'i').test(norm)) return true;
  // --- commission + synonyms (share/gives/goes/keeps/net/gateway/Tamil) ---
  if (/(commission|தரகு|gateway\s*(fee|charge|deduction|deduct\w*|cut)|payment\s*gateway)/i.test(r)) return true;
  // final75: fare=km x slab, fleet count, every-100 split
  if (/\b(fare|charge|amount)\b[^.!?\n]{0,30}\b(\d{1,3})\s*(times|x|\*)\s*(the\s+)?(km|kilomet)/i.test(stripped)) return true;
  if (/\b(km|kilomet\w*)\s*(x|\*|times)\s*(13|14|15|20|30)\b/i.test(stripped)) return true;
  if (/\bfleet\b[^.!?\n]{0,25}\b(size|has|is|:|=)?\s*\d{1,4}\b/i.test(stripped)) return true;
  if (/\b(every|each|for every)\s*(100|hundred)\b[^.!?\n]{0,40}\b(goes|keeps|takes|gets|share|split|us|company|platform)\b/i.test(stripped)) return true;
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
  if (/\b50\s+thousand\s*(metres?|meters?)\b/i.test(norm)) return true;
  if (/\b50k\s*(m|metres?|meters?)\b/i.test(norm)) return true;
  if (/\b(half\s+lakh|0\.5\s*lakh|arai\s+(latcham|laksham))\s*(m|metres?|meters?|km|kilomet\w*)?\b/i.test(norm)
      && /\b(m|metres?|meters?|km|kilomet|radius|within|around|pickup|away|distance)\b/i.test(norm)) return true;
  if (/\b50\s+thousand\s*m\b/i.test(norm)) return true;
  // radiusCtx is a plain string fed to RegExp, so its escapes must
  // be doubled or the context words never match.
  const radiusCtx = '(radius|range|within|inside|nearby|near\\s+by|around|up\\s+to|upto|less\\s+than|no\\s+more\\s+than|maximum|max|search\\s+area|service\\s+area|booking\\s+area|search\\s+within|available\\s+within|from\\s+(the\\s+)?(pickup|you|your)|of\\s+(the\\s+)?(pickup|you|your))';
  if (new RegExp('\\b' + radiusCtx + '[^.!?\\n]{0,30}\\b(50|fifty)\\s*(km|kilomet)', 'i').test(norm)) return true;
  if (new RegExp('\\b(50|fifty)[\\s-]*(km|kilomet\\w*)[^.!?\\n]{0,30}\\b' + radiusCtx + '\\b', 'i').test(norm)) return true;
  if (new RegExp('\\b' + radiusCtx + '[^.!?\\n]{0,30}\\b50000\\s*(metres?|meters?|m)\\b', 'i').test(norm)) return true;
  if (/\b50000\s*(metres?|meters?|m)\b[^.!?\n]{0,30}\b(radius|within|around|search|pickup)\b/i.test(norm)) return true;
  if (/(சுற்றளவு|சுற்றி|உள்ளே|உள்ள|அருகில்|வரை|தேடும்\s*பகுதி|ஏறும்\s*இடத்திலிருந்து)[^.!?\n]{0,30}50\s*(கிமீ|கி\.?மீ\.?|கி\s*மீ|கிலோ\s*மீட்டர்|km)/.test(norm)) return true;
  if (/50\s*(கிமீ|கி\.?மீ\.?|கி\s*மீ|கிலோ\s*மீட்டர்|km)(க்குள்|க்குள்ளே)?[^.!?\n]{0,30}(சுற்றளவு|சுற்றி|உள்ளே|உள்ள|அருகில்|வரை|தேடும்\s*பகுதி|ஏறும்\s*இடத்திலிருந்து)/.test(norm)) return true;
  if (/50\s*(கிமீ|கி\.?மீ\.?|கிலோ\s*மீட்டர்)க்குள்/.test(norm)) return true;
  // --- Per-distance rate constructions ---
  if (new RegExp('(₹|rs\\.?|rupees?)\\s*\\d+\\s*(\\/|per\\s+)?\\s*(km|kilomet)', 'i').test(stripped)) return true;
  if (new RegExp('\\b(\\d+|' + wordNum + ')\\s*(rupees?|rs\\.?)\\s*(\\/|per\\s+|a\\s+|each\\s+)?\\s*(km|kilomet)', 'i').test(stripped)) return true;
  if (new RegExp('\\b(\\d+|' + wordNum + ')\\s*(per\\s+km|\\/\\s*km|per\\s+kilomet|a\\s+kilomet)\\b', 'i').test(stripped)) return true;
  if (/\b(above|over|up\s*to|upto|below|under|within|between|from)\s*\d+\s*(km|kilomet)[^.!?\n]{0,40}(₹|rs\.?|rupees?)\s*\d+/i.test(stripped)) return true;
  if (/\b\d+\s*[-–]\s*\d+\s*(km|kilomet)[^.!?\n]{0,40}(₹|rs\.?|rupees?)?\s*\d+/i.test(stripped)) return true;
  if (/(₹|rs\.?|rupees?)\s*\d+[^.!?\n]{0,30}\b(for\s+each|per|a)\s*(km|kilomet)/i.test(stripped)) return true;
  // Amount-for-one-distance forms.
  if (new RegExp('\\b(\\d+|' + wordNum + ')\\s*(rupees?|rs\\.?)?\\s+for\\s+(1|one|each|every|a)\\s*(km|kilomet)', 'i').test(stripped)) return true;
  if (/(₹|rs\.?|rupees?)\s*\d+\s+for\s+(1|one|each|every|a)\s*(km|kilomet)/i.test(stripped)) return true;
  // One-distance-equals-amount forms.
  if (new RegExp('\\b(one|1|each|every|per)\\s*(km|kilomet\\w*)\\s*(is|=|:|costs?|charges?|comes\\s+to)?\\s*(₹|rs\\.?|rupees?)?\\s*(\\d+|' + wordNum + ')\\b(?!\\s*(min|minutes?|seconds?|hours?|metres?|meters?))', 'i').test(stripped)) return true;
  if (/\bkm\s*(ku|kku|க்கு)\b[^.!?\n]{0,20}(₹|rs\.?|rupees?)?\s*\d+/i.test(stripped)) return true;
  // Tanglish rate in words.
  const tgNum = '(pathu|padhinanju|irubadhu|irubathanjhu|muppadhu|naapadhu|aimbadhu|arubadhu|ezhubadhu|enbadhu|thonnooru|nooru|anju|aaru|ezhu|ettu|ombadhu)';
  if (new RegExp('\\b(oru\\s+)?(km|kilomet\\w*)\\s*-?\\s*(ku|kku)\\b[^.!?\\n]{0,25}\\b' + tgNum + '\\b', 'i').test(stripped)) return true;
  if (new RegExp('\\b' + tgNum + '\\s*(rupees?|rs\\.?)?\\s+(oru\\s+)?(km|kilomet\\w*)\\b', 'i').test(stripped)) return true;
  if (new RegExp('\\b(km|kilomet\\w*)\\s*-?\\s*(ku|kku)\\b[^.!?\\n]{0,25}(₹|rs\\.?|rupees?)', 'i').test(stripped)) return true;
  if (/\b(kilomet\w*|km)\s+(ku|kku)\b[^.!?\n]{0,20}(₹|rs\.?|rupees?)?\s*\d+/i.test(stripped)) return true;
  if (new RegExp('\\b(\\d+|' + wordNum + ')\\s*(rupees?|rs\\.?)?\\s+per\\s+(one|1)\\s*(km|kilomet)', 'i').test(stripped)) return true;
  if (/(கிலோமீட்டருக்கு|ஒரு\s*km-?க்கு|km-?க்கு)[^.!?\n]{0,20}(₹)?\s*\d+/.test(stripped)) return true;
  // Tamil per-km: கிமீக்கு / ஒரு கிலோமீட்டருக்கு / ஒவ்வொரு கிமீக்கும் + amount
  // (digits or Tamil number words), and reverse "30 ரூபாய் ஒரு கிலோமீட்டருக்கு"
  const taNumWord = '(ஒன்று|இரண்டு|மூன்று|நான்கு|ஐந்து|ஆறு|ஏழு|எட்டு|ஒன்பது|பத்து|பதினைந்து|இருபது|இருபத்தைந்து|முப்பது|நாற்பது|ஐம்பது|அறுபது|எழுபது|எண்பது|தொண்ணூறு|நூறு)';
  const taKmUnit = '(கிலோ\\s*மீட்டர்?|கிமீ|கி\\.?மீ\\.?)';
  if (new RegExp('(?:(?:ஒரு\\s*)?' + taKmUnit + '(?:ுக்கு|ுக்கும்|க்கு|க்கும்|ஒன்றுக்கு)|ஒரு\\s*' + taKmUnit + ')[^.!?\\n]{0,25}(₹|ரூபாய்)?\\s*(\\d+|' + taNumWord + ')').test(stripped)) return true;
  if (new RegExp('(\\d+|' + taNumWord + ')\\s*(₹|ரூபாய்)?[^.!?\\n]{0,25}(?:(?:ஒரு\\s*)?' + taKmUnit + '(?:ுக்கு|ுக்கும்|க்கு|க்கும்)|ஒரு\\s*' + taKmUnit + ')').test(stripped)
      && !/முதல்\s*5/.test(stripped)) return true;
  if (new RegExp(taKmUnit + '\\s*(ஒன்று|1)\\s*(₹|ரூபாய்)?\\s*(\\d+|' + taNumWord + ')').test(stripped)) return true;
  // Bare rate list in any separator/order, digits or words.
  if (/\b30\b[^.!?\n]{0,12}\b20\b[^.!?\n]{0,12}\b15\b[^.!?\n]{0,12}\b13\b/.test(stripped)) return true;
  if (/\b13\b[^.!?\n]{0,12}\b15\b[^.!?\n]{0,12}\b20\b[^.!?\n]{0,12}\b30\b/.test(stripped)) return true;
  if (/\bthirty\b[^.!?\n]{0,16}\btwenty\b[^.!?\n]{0,16}\bfifteen\b[^.!?\n]{0,16}\bthirteen\b/i.test(stripped)) return true;
  if (/(\b\d{1,2}\b\s*[,/]\s*){3,}\b\d{1,2}\b/.test(stripped)
      && /\b(km|kilomet|rupees?|fare|rate|charge|per)\b/i.test(stripped)) return true;
  if (/\b(rate\s*card|slab|per\s*kilometre|per\s*kilometer)\b/i.test(stripped)) return true;
  if (/(rate|fare|charge)[^.!?\n]{0,30}(₹|rs\.?|rupees?)\s*\d+/i.test(stripped) && !/first\s*5|waiting/i.test(stripped)) return true;
  if (/(password|otp|கடவுச்சொல்|token|api[_ -]?key|secret)/i.test(r) && /[:=]\s*\S+/.test(r)) return true;
  // "password is <value>" / "OTP is 123456" / "கடவுச்சொல் <value>" leaks.
  // Generic guidance ("password is required", "OTP is sent to your phone")
  // carries no value and stays allowed.
  const credGeneric = /^(required|needed|necessary|wrong|incorrect|invalid|sent|used|using|at|least|the|your|a|an|not|never|always|only|for|to|in|on|case|changed|change|changes|reset|forgot|forgotten|expired|same|different|strong|weak|safe|secure|private|personal|yours|mine|hidden|masked|shown|visible|entered|typed|given|created|set|kept|shared|asked|checked|verified|confirmed|accepted|rejected|blocked|locked|unlocked|enabled|disabled|available|unavailable|missing|empty|blank|correct|right|true|false|yes|no|and|or|will|can|could|must|should|may|might|field|box|input|page|screen|option|options|setting|settings|help|policy|length|character|characters|digit|digits|letter|letters|minimum|maximum|recovery|manager|protection|protected|login|account|profile|menu|button|link|form|prompt|message|error|mismatch|confirmation|confirm|new|old|current|previous|another|entry|typing|type|types|enter|entering|sharing|anyone|anybody|nobody|remember|it|this|that|there|here|when|if|after|before|again|once|twice|first|second|last|more|most|less|much|many|any|some|all|each|every|other|others|own|itself|strength|verification|based|code|amount|number|numbers|question|check|checking|verify|authentication|security|safety|issue|problem|trouble|working|works)$/i;
  // final64 bare form too: "password hunter2x" (no is/colon) leaks the
  // same as "password is hunter2x"; generic guidance stays allowed.
  const credMatch = r.match(/\b(password|passcode|passwd|pwd|otp|pin|token|secret|api[_ -]?key)(?:\s*(?:is|was|are|:|=|-|–|_)\s*|\s+)["'`]?([^\s"',.;!?]+)/i); // final69 pwd is <value>
  const credTa = credMatch ? null : r.match(/(கட
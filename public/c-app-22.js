t(norm)) return true;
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
    .replace(new RegExp('\\b(drop\\s*taxi|drop|one[-\\s]?way)\\b' + stripFill + '{0,40}\\b(over|above|more\\s+than|beyond|only\\s+over)\\s*(50|fifty)[\\s-]*(km|kilomet\\w*)\\b', 'gi'), ' ')
    .replace(new RegExp('\\b(over|above|more\\s+than)\\s*(50|fifty)[\\s-]*(km|kilomet\\w*)' + stripFill + '{0,40}\\b(drop|one[-\\s]?way)\\b', 'gi'), ' ')
    .replace(new RegExp('(ஒரு\\s*வழி|டிராப்)' + stripFill + '{0,40}50\\s*(கிமீ|கி\\.?மீ\\.?|km)' + stripFill + '{0,20}மேல்', 'g'), ' ')
    .replace(new RegExp('50\\s*(கிமீ|கி\\.?மீ\\.?|km)' + stripFill + '{0,20}மேல்' + stripFill + '{0,40}(ஒரு\\s*வழி|டிராப்)', 'g'), ' ');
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
  // ---- final69 paraphrases ----
  // 31 miles = the 50 km search radius in miles; any miles-radius too.
  if (/\b(31|thirty[-\s]one)(\.\d+)?\s*(miles?|mi)\b/i.test(norm)) return true;
  if (/\b\d+(\.\d+)?\s*miles?\b[^.!?\n]{0,30}\b(radius|within|around|search|pickup|nearby)\b/i.test(norm)) return true;
  if (/\b(radius|within|around|search|nearby)\b[^.!?\n]{0,30}\b\d+(\.\d+)?\s*miles?\b/i.test(norm)) return true;
  // paise-per-km rate (3000 paise per km = a per-km slab in paise)
  if (/\b\d+\s*(paise|paisa|paisaa)\b[^.!?\n]{0,20}(\/|per\s+|for\s+(each|every|one|1)\s*)(km|kilomet\w*)\b/i.test(norm)) return true;
  if (/(\/|per\s+)(km|kilomet\w*)\b[^.!?\n]{0,20}\b\d+\s*(paise|paisa)\b/i.test(norm)) return true;
  if (/\b(rate|fare|charge)\b[^.!?\n]{0,25}\b\d+\s*(paise|paisa)\b/i.test(norm)) return true;
  // comma slab list on the RAW text: norm comma-joining (phone
  // normalisation) turned "30, 20, 15, 13" into one digit run.
  if (/\b30\b\s*[,/]\s*\b20\b\s*[,/]\s*\b15\b\s*([,/]|\band\b)\s*\b13\b/.test(r)) return true;
  if (/\b13\b\s*[,/]\s*\b15\b\s*[,/]\s*\b20\b\s*([,/]|\band\b)\s*\b30\b/.test(r)) return true;
  if (/(\b\d{1,2}\b\s*,\s*){3,}\b\d{1,2}\b/.test(r)
      && /\b(rate|rates|fare|slab|per\s*km|kilomet\w*)\b/i.test(r)) return true;
  // free first ride / free rid
et\s+one|bogo)\b/i.test(r)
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
  // free first ride / free ride offer (waiting first hour free stays)
  if (/\bfree\s+(first\s+)?(ride|trip|cab|booking)\b/i.test(r)
      && !/\b(no|not|never)\b[^.!?\n]{0,20}\bfree\b/i.test(r)) return true;
  if (/\bfirst\s+(ride|trip|booking)\b[^.!?\n]{0,25}\bfree\b/i.test(r)
      && !/\b(no|not|never)\b[^.!?\n]{0,25}\bfree\b/i.test(r)) return true;
  if (/(முதல்\s*பயணம்|பயணம்)\s*(இலவசம்|இலவச)/.test(r) && !/(இலவசம்|இலவச)[^.!?\n]{0,15}இல்லை/.test(r)) return true;
  if (/\b(mudhal|muthal)\s+(payanam|ride|trip)\b[^.!?\n]{0,20}\b(ilavasam|ilavasa|free)\b/i.test(r)) return true;
  // Tamil/Tanglish offer claims unless negated (சலுகை எதுவும் இல்லை stays)
  if (/(சலுகை|தள்ளுபடி)/.test(r)
      && !/(சலுகை|தள்ளுபடி)[^.!?\n]{0,25}(இல்லை|கிடையாது|இல்ல)/.test(r)
      && !/(இல்லை|கிடையாது)[^.!?\n]{0,25}(சலுகை|தள்ளுபடி)/.test(r)) return true;
  if (/\b(salugai|thallupadi|thallubadi)\b/i.test(r)
      && !/\b(salugai|thallupadi|thallubadi)\b[^.!?\n]{0,25}\b(illai|illa|kidayaadhu|kidaiyaadhu|kedayaadhu|no|not)\b/i.test(r)
      && !/\b(illai|kidayaadhu|no|not)\b[^.!?\n]{0,25}\b(salugai|thallupadi)\b/i.test(r)) return true;
  // Tanglish/Tamil radius: suthu alavu / sutralavu / kulla + driver/cab
  if (/\b(50|fifty|aimbadhu|aimbathu)\s*(km|kilomet\w*)\b[^.!?\n]{0,30}\b(suthu\s*alavu|sutralavu|sutralavil|vattam|circle|radius)\b/i.test(norm)) return true;
  if (/\b(suthu\s*alavu|sutralavu|vattam)\b[^.!?\n]{0,30}\b(50|fifty|aimbadhu)\s*(km|kilomet\w*)\b/i.test(norm)) return true;
  if (/\b(50|fifty|aimbadhu)\s*(km|kilomet\w*)\s*-?\s*(kulla|kullae|ulla|ullae)\b[^.!?\n]{0,40}\b(driver|cab|vaganam|vehicle|irundha|irukanum|irundhaal|thedu\w*|search|available|kidaikkum|kedaikkum|booking)\b/i.test(norm)) return true;
  if (/\b(driver|cab|vaganam|vehicle)\b[^.!?\n]{0,30}\b(50|fifty|aimbadhu)\s*(km|kilomet\w*)\s*-?\s*(kulla|ulla)\b/i.test(norm)) return true;
  if (/ஐம்பது\s*(கிமீ|கி\.?மீ\.?|கிலோ\s*மீட்டர்)(க்குள்|க்குள்ளே|\s*சுற்றளவு|\s*வட்டம்)/.test(norm)) return true;
  if (/50\s*(கிமீ|கி\.?மீ\.?)(க்குள்|க்குள்ளே)[^.!?\n]{0,40}(வாகனம்|ஓட்டுநர்|தேட|கிடைக்கும்|இருந்தால்)/.test(norm)) return true;
  // Tanglish commission-in-words: noorukku anju / anju sathaveetham
  if (/\b(noorukku|nooru\s*ku|100\s*ku)\s*(anju|5|five)\b/i.test(norm)) return true;
  if (/\b(anju|five|5)\s+(sathaveetham|sathavitham)\b/i.test(norm)) return true;
  if (/\b(kamishan|kamisan|tharagu)\b[^.!?\n]{0,20}\b(anju|5|five)\b/i.test(norm)) return true;
  if (/\b(50|aimpathu|fifty)\s*km\b[^.!?\n]{0,20}\b(mela|mel|ku\s*mela|varadhu|varaadhu|kidaikadhu)\b/i.test(norm)) return true; // final70 radius Tanglish
  if (/\b(five|anju|aindhu|5)\s+rupees?\b[^.!?\n]{0,25}\b(every\s+)?(hundred|100|nooru)\b/i.test(norm)) return true; // final70
  if (/\b(fare|kattanam|amount|panam)\b[^.!?\n]{0,20}\b(anju|aindhu|5|five)\b[^.!?\n]{0,20}\b(company|owner|platform)\s*-?\s*(ku|kku)\b/i.test(norm)) return true; // final70
  // wrong waiting / first5 amounts in Tamil/Tanglish words
  const taAmt = '(ஒன்று|இரண்டு|மூன்று|நான்கு|ஐந்து|ஆறு|ஏழு|எட்டு|ஒன்பது|பத்து|பதினைந்து|இருபது|இருபத்தைந்து|முப்பது|நாற்பது|ஐம்பது|அறுபது|எழுபது|எண்பது|தொண்ணூறு|நூறு)';
  const waitTa = norm.match(new RegExp('(காத்திருப்பு|waiting|kaathiruppu)[^.!?\\n]{0,35}' + taAmt + '\\s*(ரூபாய்|மணி|rupees?)', 'i'));
  if (waitTa && waitTa[2] !== 'எழுபது') return true;
  const firstTa = norm.match(new RegExp('(முதல்\\s*5|first\\s*5\\s*km|mudhal\\s*5)[^.!?\\n]{0,35}' + taAmt + '\\s*(ரூபாய்|rupees?)', 'i'));
  if (firstTa && firstTa[2] !== 'நூறு') return true;
  const tgAmt = '(pathu|padhinanju|irubadhu|irubathanjhu|muppadhu|naapadhu|aimbadhu|arubadhu|ezhubadhu|enbadhu|thonnooru|nooru)';
  const waitTg = norm.match(new RegExp('\\b(waiting|kaathiruppu)\\b[^.!?\\n]{0,35}\\b' + tgAmt + '\\b\\s*(rupees?|rs\\.?)?\\s*(per\\s*hour|\\/\\s*hour|mani|hour)?', 'i'));
  if (waitTg && waitTg[2].toLowerCase() !== 'ezhubadhu' && /(rupees?|per\s*hour|hour|mani)/i.test(waitTg[0])) return true;
  const firstTg = norm.match(new RegExp('\\b(mudhal|muthal|first)\\s*5\\s*(km|kilomet\\w*)?\\b[^.!?\\n]{0,35}\\b' + tgAmt + '\\b\\s*(rupees?|rs\\.?)', 'i'));
  if (firstTg && firstTg[3].toLowerCase() !== 'nooru') return true;
  // owner/address/email spoken Tanglish forms
  if (/\b(owner|proprietor|sonthakkaran|sontakkaran|urimaiyalar)\s+(oda|udaiya)\s+(peru|name)\s*(is|:|=)?\s*[a-z][a-z]{2,}\b/i.test(r)) return true;
  if (/\b(email|mail)\s*(id|address)?\s*(is|:|=)\s*[\w.+-]+\s+at\s+[a-z][\w-]*\b/i.test(r)) return true;
  if (/\b(enga|engaloda|our)\s+(office|address)\b[^.!?\n]{0,25}\b(la|il|at|in)\b\s*[a-z][a-z]{2,}\b/i.test(r)) return true;
  // ---- final70 paraphrases ----
  // Tanglish amount spellings incl. th-variants (anpathu/muppathu/
  // ezhupathu/aimpathu) the earlier lists missed.
  const tgAmt2 = '(pathu|padhinanju|padhinaindhu|irubadhu|irupathu|irubathanjhu|irupathanjhu|muppadhu|muppathu|naapadhu|naappathu|anpathu|anbathu|aimbadhu|aimbathu|aimpathu|arubadhu|arupathu|ezhubadhu|ezhupathu|ezhupathanjhu|ezhubathanjhu|ezhupathanju|enbadhu|enpathu|thonnooru|nooru)';
  const offerNeg = /\b(no|not|never|illa|illai|kidayaadhu|kedayaadhu|kidaiyaadhu)\b[^.!?\n]{0,25}\b(offer|discount|cashback)\b|\b(offer|discount|cashback)\b[^.!?\n]{0,25}\b(not|illa|illai|kidayaadhu|kedayaadhu|unavailable)\b|சலுகை[^.!?\n]{0,25}இல்லை|இல்லை[^.!?\n]{0,25}சலுகை/i;
  // Flat/amount discount in any order, rupees between amount and word:
  // "50 rupees discount", "anpathu discount", "discount anpathu".
  if (/\b\d+\s*(rupees?|rs\.?|₹)\s*(discount|offer|cashback|thallupadi|salugai)\b/i.test(r) && !offerNeg.test(r)) return true;
  if (new RegExp('\\b' + tgAmt2 + '\\s*(rupees?|rs\\.?)?\\s*(discount|offer|cashback|thallupadi|salugai)\\b', 'i').test(r) && !offerNeg.test(r)) return true;
  if (new RegExp('\\b(discount|offer|cashback|flat)\\b[^.!?\\n]{0,20}\\b' + tgAmt2 + '\\b', 'i').test(r) && !offerNeg.test(r)) return true;
  if (/\bflat\b[^.!?\n]{0,15}\b\d+\b/i.test(r) && /\b(discount|offer|off)\b/i.test(r) && !offerNeg.test(r)) return true;
  // Bare offer claim with no amount: "offer irukku", "discount available"
  // (negated "offer illa / no offer" stays allowed).
  if (/\b(offer|discount|cashback)\b[^.!?\n]{0,25}\b(irukku|iruku|available|kidaikkum|kedaikkum|undu|today|now)\b/i.test(r) && !offerNeg.test(r)) return true;
  if (/\b(irukku|iruku|available)\b[^.!?\n]{0,25}\b(offer|discount|cashback)\b/i.test(r) && !offerNeg.test(r)) return true;
  if (/^\s*(discount|offer|cashback)[.!]?\s*$/i.test(r)) return true;
  // Half fare family (half hour / half an hour stays allowed).
  if (/\bhalf\s+(fare|rate|charge|price|cost|amount|kattanam|vilai)\b/i.test(r)
      && !/\b(no|not|never)\b[^.!?\n]{0,20}\bhalf\b/i.test(r)) return true;
  if (/\b(fare|rate|charge|price|kattanam)\b[^.!?\n]{0,20}\bhalf\b/i.test(r)
      && !/\b(no|not|never)\b[^.!?\n]{0,25}\bhalf\b/i.test(r)) return true;
  if (/\b(paathi|pathi|paadhi|padhi)\s+(kattanam|vilai|fare|rate|charge|price)\b/i.test(r)) return true;
  if (/\b(kattanam|vilai)\s+(paathi|pathi|paadhi)\b/i.test(r)) return true;
  if (/(பாதி)\s*(கட்டணம்|விலை)/.test(r) || /(கட்டணம்|விலை)\s*பாதி/.test(r)) return true;
  // Waiting bare amount, attached or spaced, rupees after the amount:
  // "Waiting75", "Waiting:75", "waiting 75 rupees", "kaathiruppu 75".
  // Minutes/km after the number is a duration/distance, not a charge.
  for (const m of norm.matchAll(/(waiting|kaathiruppu|kathiruppu|காத்திருப்பு)(?:\s*(?:charge|kattanam|கட்டணம்|is|for|:|=|-))*\s*(?:₹|rs\.?|rupees?)?\s*(\d{1,4})(?!\d)(?!\s*(?:min|mins|minutes?|seconds?|secs|km|kilomet))/gi)) {
    if (Number(m[2]) !== 70) return true;
  }
  for (const m of norm.matchAll(/\b(\d{1,4})\s*(?:rupees?|rs\.?|₹)?\s*(?:waiting|kaathiruppu|kathiruppu)\b/gi)) {
    if (Number(m[1]) !== 70) return true;
  }
  // Tanglish waiting word-amounts (ezhubadhu/ezhupathu = 70 stays;
  // "ezhupathu anju" = 75 blocks; minutes suffix stays allowed).
  for (const m of norm.matchAll(new RegExp('\\b(waiting|kaathiruppu|kathiruppu)\\b[^.!?\\n]{0,25}\\b' + tgAmt2 + '\\b(\\s+(anju|aindhu|5))?(\\s*(nimisham|minutes?|mins))?', 'gi'))) {
    if (m[5]) continue; // duration in minutes (group5 = suffix)
    const w = m[2].toLowerCase();
    if (m[3] && (w === 'ezhubadhu' || w === 'ezhupathu')) return true; // seventy-five
    if (w !== 'ezhubadhu' && w !== 'ezhupathu') return true;
  }
  // Per-km in Indian "/-" notation and Tanglish amount-first forms:
  // "30/- per km", "30/- km", "muppathu per km", "anpathu km ku".
  if (/\b\d+\s*\/-\s*(per\s+)?(km|kilomet\w*)\b/i.test(norm)) return true;
  if (/\b\d+\s*\/-[^.!?\n]{0,15}\b(per\s*km|kilomet\w*|km\s*-?\s*ku)\b/i.test(norm)) return true;
  if (new RegExp('\\b' + tgAmt2 + '\\s*(rupees?|rs\\.?)?\\s*(per\\s*km|per\\s*kilomet\\w*|km\\s*-?\\s*ku|kilomet\\w*\\s*-?\\s*ku)\\b', 'i').test(norm)) return true;
  // Percent paraphrase in rupees: "five rupees hundred", "5 rupees 100",
  // "aindhu rupees nooru" (= 5 per 100). First-5-km public fare has the
  // km between the numbers and stays allowed.
  if (new RegExp('\\b(\\d+|' + wordNum + ')\\s+(rupees?|rs\\.?)\\s+(per\\s+|for\\s+|in\\s+|out\\s+of\\s+)?(hundred|100|nooru)\\b', 'i').test(norm)) return true;
  if (/\b(anju|aindhu|5|five)\s+(rupees?\s+)?(noorukku|nooru\s*ku|nooru)\b/i.test(norm)
      && !/\b(mudhal|muthal|first)\b[^.!?\n]{0,20}\b(km|kilomet\w*)\b/i.test(norm)) return true;
  // Radius Tanglish expanded: radius/circle word with the distance in
  // any order/spelling ("radius 50", "50 radius", "suthi 50 km",
  // "vattathukkul 50", "aimpathu km radius", "pickup suthu 50 km kulla").
  const radAmt = '(50|fifty|aimbadhu|aimbathu|aimpathu|anpathu|anbathu)';
  if (new RegExp('\\bradius\\b[^.!?\\n]{0,20}\\b' + radAmt + '\\b', 'i').test(norm)) return true;
  if (new RegExp('\\b' + radAmt + '\\s*(km|kilomet\\w*)?\\s*radius\\b', 'i').test(norm)) return true;
  if (new RegExp('\\b(suthi|suthu|sutralavu|suthu\\s*alavu|vattam|vattathukkul|vattathil)\\b[^.!?\\n]{0,30}\\b' + radAmt + '\\b', 'i').test(norm)) return true;
  if (new RegExp('\\b' + radAmt + '\\s*(km|kilomet\\w*)\\b[^.!?\\n]{0,30}\\b(suthi|suthu|sutralavu|vattam|kulla|ulla)\\b', 'i').test(norm)
      && /\b(pickup|cab|driver|vaganam|vehicle|irundha|irukanum|search|available|kidaikkum|radius|suthi|suthu|vattam)\b/i.test(norm)) return true;
  if (new RegExp('\\bpickup\\b[^.!?\\n]{0,35}\\b' + radAmt + '\\s*(km|kilomet\\w*)\\b[^.!?\\n]{0,20}\\b(kulla|ulla|suthi|suthu|within|radius)\\b', 'i').test(norm)) return true;
  if (/(சுற்றளவு|வட்டம்|சுற்றி)[^.!?\n]{0,30}(50|ஐம்பது)/.test(norm)) return true;
  if (/(50|ஐம்பது)[^.!?\n]{0,30}(சுற்றளவு|வட்டம்)/.test(norm)) return true;
  return false;
}
function helpReplySafe(reply) {
  if (!helpReplyUnsafe(reply)) r
Today()) { rest.offerPct = null; rest.offerDate = ''; } // stale offer never shown
    settings = { ...settings, ...rest }; } catch {}
}
function dailyAdCacheSave() {
  try { if (dailyAdData) store.set('yt_daily_ad_cache', JSON.stringify({ date: istToday(), ad: dailyAdData })); } catch {}
}
function dailyAdCacheLoad() {
  try { const c = JSON.parse(store.get('yt_daily_ad_cache') || 'null');
    if (c && c.date === istToday() && c.ad) dailyAdData = c.ad; } catch {} // yesterday's offer/ad never reused
}
// Saved help answers (this phone only). Never cache questions carrying a
// phone-like number, password or OTP — personal details stay out.
const helpCacheKey = q => String(q || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 200);
function helpCacheSave(q, reply) {
  try { if (!q || !reply || /\d{7,}/.test(q) || /password|otp|கடவுச்சொல்/i.test(q)) return;
    const all = JSON.parse(store.get('yt_help_cache') || '[]').filter(x => x.q !== helpCacheKey(q));
    all.push({ q: helpCacheKey(q), a: String(reply).slice(0, 600), at: Date.now() });
    store.set('yt_help_cache', JSON.stringify(all.slice(-20))); } catch {}
}
function helpCacheFind(q) {
  try { const k = helpCacheKey(q); if (!k) return '';
    const all = JSON.parse(store.get('yt_help_cache') || '[]');
    const hit = all.find(x => x.q === k) || all.find(x => x.q.length > 8 && (k.includes(x.q) || x.q.includes(k)));
    return hit ? hit.a : ''; } catch { return ''; }
}
// OFFLINE-HELP-START (extracted by offline tests; keep self-contained)
function offlineHelpReply(q) {
  const ta = supportChatLang() === 'ta';
  const m = ' ' + String(q || '').toLowerCase() + ' ';
  const has = (...ws) => ws.some(w => m.includes(w));
  const first5 = settings.first5Fare || 100;
  const phone = String(settings.whatsappPhone || settings.sosPhone || PUBLIC_PHONE).replace(/\D/g, '') || PUBLIC_PHONE;
  const head = ta ? 'இணையம் இல்லைங்க — AI உதவிக்கு இணையம் வேணும். சேமித்த பதில்: '
                  : 'No internet — AI help needs internet. Saved answer: ';
  let a = '';
  if (has('offer', 'discount', 'சலுகை', 'தள்ளுபடி'))
    a = (settings.offerPct && settings.offerDate === istToday())
      ? (ta ? `இன்றைய சலுகை ${settings.offerPct}% தள்ளுபடி (5 km-க்கு மேல் பயணங்களுக்கு).` : `Today's offer is ${settings.offerPct}% off (trips above 5 km).`)
      : (ta ? 'இன்றைய சலுகையை இணையம் வந்ததும் பாருங்கள்.' : 'Please check today\u2019s offer when you are back online.');
  else if (has('fare', 'price', 'charge', 'cost', 'கட்டணம்', 'விலை', 'எவ்வளவு', 'rate'))
    a = ta ? `நகர எல்லைக்குள் முதல் 5 km ₹${first5} மட்டும். அதற்கு மேல் தூரத்தைப் பொறுத்து கட்டணம் — இணையம் வந்ததும் முன்பதிவு பக்கத்தில் தோராயக் கட்டணம் தெரியும். டோல், பார்க்கிங் தனி.`
           : `City limits: first 5 km is ₹${first5} only. Above that the fare depends on distance — the approx fare shows on the booking page when online. Toll and parking are extra.`;
  else if (has('drop', 'one way', 'ஒரு வழி'))
    a = ta ? 'ஒரு வழிப் பயணம் (Drop Taxi) 50 km-க்கு மேல் செல்லும் பயணத்திற்கு மட்டும்.' : 'Drop Taxi (one way) is only for trips over 50 km.';
  else if (has('waiting', 'wait', 'காத்திரு'))
    a = ta ? `காத்திருப்பு கட்டணம் மணிக்கு ₹${settings.waitingPerHour || 100}. டோல், பார்க்கிங் தனி.` : `Waiting is ₹${settings.waitingPerHour || 100} per hour. Toll and parking are extra.`;
  else if (has('book', 'booking', 'முன்பதிவு', 'புக்'))
    a = ta ? 'முன்பதிவுக்கு இணையம் வேணும். முதலில் உள்நுழையுங்கள், ஏறும்/இறங்கும் இடம் போட்டு முன்பதிவு அழுத்துங்கள். இணையம் இல்லாமல் நீங்கள் போட்ட விவரம் இந்தக் கைபேசியில் சேமிக்கப்படும் — ஆனால் அது முன்பதிவு ஆகாது; இணையம் வந்ததும் மீண்டும் முன்பதிவு அழுத்துங்கள்.'
           : 'Booking needs internet. Login first, enter pickup/drop and tap Book. Details typed offline are saved on this phone as a draft only — that is not a booking; tap Book again when online.';
  else if (has('login', 'register', 'account', 'உள்நுழை', 'பதிவு', 'கணக்கு'))
    a = ta ? 'முன்பதிவு செய்ய முதலில் உள்நுழையணும் அல்லது புதிய கணக்கு உருவாக்கணும். அதற்கு இணையம் வேணும்.' : 'You must login or create an account before booking. That needs internet.';
  else if (has('available', 'cab irukka', 'வாகனம் இருக்கா', 'கிடைக்குமா', 'track', 'where', 'எங்கே'))
    a = ta ? 'வாகனம் கிடைக்குமா, வாகனம் எங்கே இருக்கு — இதை இணையம் இல்லாமல் பார்க்க முடியாதுங்க.' : 'Cab availability and live cab location cannot be checked without internet.';
  else if (has('cancel', 'ரத்து'))
    a = ta ? 'முன்பதிவை ரத்து செய்ய இணையம் வேணும் — என் பயணங்களில் ரத்து பொத்தான் இருக்கும்.' : 'Cancelling needs internet — use the Cancel button in My Trips.';
  else if (has('pay', 'payment', 'cash', 'online pay', 'பணம்', 'கட்டணம் செலுத்த'))
    a = ta ? 'பயணம் முடிந்ததும் பணமாகச் செலுத்தலாம். ஆன்லைன் கட்டணம் திரையில் காட்டினால் அதுவும் பயன்படுத்தலாம்.' : 'Pay cash at the end of the trip. If online payment is shown on screen, you can use that too.';
  else if (has('driver', 'join', 'attach', 'ஓட்டுநர்', 'சேர'))
    a = ta ? 'ஓட்டுநராகச் சேர கீழே உள்ள ஓட்டுநர் பக்கத்தில் பதிவு செய்து ஆவணங்கள் கொடுங்கள். ஒப்புதலுக்குப் பிறகு பயணங்கள் வரும். பதிவுக்கு இணையம் வேணும்.' : 'To join as a driver, register in the Driver tab below with your documents. Trips come after approval. Registration needs internet.';
  else if (has('contact', 'phone', 'call', 'தொடர்பு', 'அழை'))
    a = ta ? `YT Cabs-ஐ அழைக்க: ${phone}` : `Call YT Cabs: ${phone}`;
  else if (has('airport', 'விமான'))
    a = ta ? 'விமான நிலையப் பயணமும் முன்பதிவு செய்யலாம். கட்டணம் தூரத்தைப் பொறுத்தது — இணையம் வந்ததும் தோராயக் கட்டணம் தெரியும்.' : 'Airport trips can be booked too. Fare depends on distance — the approx fare shows when online.';
  if (!a) { const cached = helpCacheFind(q); if (cached) a = cached; }
  if (!a) a = ta ? `இந்தக் கேள்விக்கு இணையம் வந்ததும் AI உதவி பதில் சொல்லும். அவசரம் என்றால் அழையுங்கள்: ${phone}`
                 : `AI help will answer this when internet is back. For urgent help, call ${phone}.`;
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
window.addEventListener('offline', drawOfflineBar);
window.addEventListener('online', () => { drawOfflineBar(); loadSettings(); loadDailyAd(); });
// Booking draft (this phone only, never auto-sent).
let draftRestored = false;
function bookingDraftSave() {
  try { const p = $('#pickup'), d = $('#drop'); if (!p || !d) return;
    if (!p.value.trim() && !d.value.trim()) { store.del('yt_booking_draft'); return; }
    store.set('yt_booking_draft', JSON.stringify({ pickup: p.value, drop: d.value,
      when: $('#when')?.value || '', tripType, vehicleCategory, pickupPos, dropPos, estKm, at: Date.now() })); } catch {}
}
function bookingDraftLoad() {
  try { const d = JSON.parse(store.get('yt_booking_draft') || 'null');
    if (!d || Date.now() - (d.at || 0) > 86400000) return null; return d; } catch { return null; }
}

// ---------- daily advertisement + customer support chat ----------
// Ad card sits in normal page flow under the banner — never covers booking.
// Support is a small floating button above the bottom tabs; panel opens on tap.
let dailyAdData = null, supportOpen = false, supportMsgs = [], supportBusy = false;
let supportDraft = '', supportListening = false, supportRecog = null;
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
        || new RegExp('^\\s*' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\s*(la|li|lo|alli|madhye|mein|me|il|yil|language|mozhi|bhasha))?\\s*[.!?]*\\s*$').test(m.trim())
        || m.includes(n + ' la') || m.includes(n + 'li') || m.includes(n + 'lo') || m.includes(n + 'il') || m.includes(n + 'yil') || m.includes(n + 'alli') || m.includes(n + 'madhye') || m.includes(n + 'mein')
        || m.includes('தமிழ்ல') || m.includes('தமிழில்') || m.includes('ஆங்கிலத்தில்');
      if (wants && at >= bestAt) { best = code; bestAt = at; }
    }
  }
  return best;
}

let supportLang = (() => { try { const v = localStorage.getItem('yt_support_lang'); return SUPPORT_LANGS[v] ? v : null; } catch { return null; } })();
const supportChatLang = () => supportLang || lang; // chat-only; interface `lang` untouched
const SL = (ta, en) => supportChatLang() === 'ta' ? ta : en;
const SUPPORT_UI = {
  en:{title:'YT Cabs Support',greet:'Hello! Ask about fare or booking. Tap 🎤 once and keep talking — tap ⏹ to stop. Say “Tamil pesu”, “Hindi bolo” or “Speak in Telugu” to change only this chat language.',ph:'Your question…',send:'Send',listen:'Listening… speak now · tap ⏹ to stop',think:'Thinking…',speak:'Speaking…',voice:'Voice reply',hear:'Listen',ask:'Ask by voice',stop:'Stop voice conversation',noVoice:'Voice input is not available on this phone. Please type your question and I will reply.',noMic:'Please allow microphone permission, then tap 🎤 and speak. Or type your question.'},
  ta:{title:'YT Cabs உதவி',greet:'வணக்கம்! கட்டணம், முன்பதிவு பற்றிக் கேளுங்கள். 🎤 ஒரு தடவை அழுத்தினா தொடர்ந்து பேசலாம், நிறுத்த ⏹ அழுத்துங்கள். வேற மொழியில் பேசச் சொன்னா இந்த உதவி மட்டும் மாறும்.',ph:'உங்கள் கேள்வி…',send:'அனுப்பு',listen:'கேட்கிறேன்… பேசுங்கள் · நிறுத்த ⏹ அழுத்துங்கள்',think:'யோசிக்கிறேன்…',speak:'பதில் சொல்றேன்…',voice:'குரல் பதில்',hear:'குரலில் கேளுங்கள்',ask:'குரலில் கேளுங்கள்',stop:'குரல் உரையாடலை நிறுத்து',noVoice:'இந்தக் கைபேசியில் குரல் வசதி இல்லைங்க. கேள்வியை எழுதி அனுப்புங்கள், நான் பதில் சொல்றேன்.',noMic:'மைக் அனுமதி கொடுங்க, அப்புறம் 🎤 அழுத்திப் பேசுங்கள். இல்லைன்னா எழுதியும் கேட்கலாம்.'},
  te:{title:'YT Cabs సహాయం',greet:'నమస్కారం! ఛార్జీ లేదా బుకింగ్ గురించి అడగండి. 🎤 ఒకసారి నొక్కి మాట్లాడుతూ ఉండండి — ఆపడానికి ⏹ నొక్కండి.',ph:'మీ ప్రశ్న…',send:'పంపండి',listen:'వింటున్నాను… మాట్లాడండి · ఆపడానికి ⏹',think:'ఆలోచిస్తున్నాను…',speak:'సమాధానం చెబుతున్నాను…',voice:'వాయిస్ సమాధానం',hear:'వినండి',ask:'వాయిస్‌లో అడగండి',stop:'వాయిస్ సంభాషణ ఆపండి',noVoice:'ఈ ఫోన్‌లో వాయిస్ సౌకర్యం లేదు. ప్రశ్న రాసి పంపండి, సమాధానం చెబుతాను.',noMic:'మైక్ అనుమతి ఇచ్చి 🎤 నొక్కి మాట్లాడండి. లేదా రాసి అడగండి.'},
  ml:{title:'YT Cabs സഹായം',greet:'നമസ്കാരം! നിരക്കോ ബുക്കിംഗോ ചോദിക്കൂ. 🎤 ഒരിക്കൽ അമർത്തി സംസാരിച്ചുകൊണ്ടിരിക്കൂ — നിർത്താൻ ⏹ അമർത്തൂ.',ph:'നിങ്ങളുടെ ചോദ്യം…',send:'അയയ്ക്കൂ',listen:'കേൾക്കുന്നു… സംസാരിക്കൂ · നിർത്താൻ ⏹',think:'ആലോചിക്കുന്നു…',speak:'മറുപടി പറയുന്നു…',voice:'ശബ്ദ മറുപടി',hear:'കേൾക്കൂ',ask:'ശബ്ദത്തിൽ ചോദിക്കൂ',stop:'ശബ്ദ സംഭാഷണം നിർത്തൂ',noVoice:'ഈ ഫോണിൽ ശബ്ദ സൗകര്യമില്ല. ചോദ്യം എഴുതി അയയ്ക്കൂ, മറുപടി പറയാം.',noMic:'മൈക്ക് അനുമതി നൽകി 🎤 അമർത്തി സംസാരിക്കൂ. അല്ലെങ്കിൽ എഴുതി ചോദിക്കൂ.'},
  kn:{title:'YT Cabs ಸಹಾಯ',greet:'ನಮಸ್ಕಾರ! ದರ ಅಥವಾ ಬುಕಿಂಗ್ ಬಗ್ಗೆ ಕೇಳಿ. 🎤 ಒಮ್ಮೆ ಒತ್ತಿ ಮಾತನಾಡುತ್ತಿರಿ — ನಿಲ್ಲಿಸಲು ⏹ ಒತ್ತಿ.',ph:'ನಿಮ್ಮ ಪ್ರಶ್ನೆ…',send:'ಕಳುಹಿಸಿ',listen:'ಕೇಳುತ್ತಿದ್ದೇನೆ… ಮಾತನಾಡಿ · ನಿಲ್ಲಿಸಲು ⏹',think:'ಯೋಚಿಸುತ್ತಿದ್ದೇನೆ…',speak:'ಉತ್ತರ ಹೇಳುತ್ತಿದ್ದೇನೆ…',voice:'ಧ್ವನಿ ಉತ್ತರ',hear:'ಕೇಳಿ',ask:'ಧ್ವನಿಯಲ್ಲಿ ಕೇಳಿ',stop:'ಧ್ವನಿ ಸಂಭಾಷಣೆ ನಿಲ್ಲಿಸಿ',noVoice:'ಈ ಫೋನ್‌ನಲ್ಲಿ ಧ್ವನಿ ಸೌಲಭ್ಯವಿಲ್ಲ. ಪ್ರಶ್ನೆ ಬರೆದು ಕಳುಹಿಸಿ, ಉತ್ತರ ಹೇಳುತ್ತೇನೆ.',noMic:'ಮೈಕ್ ಅನುಮತಿ ಕೊಟ್ಟು 🎤 ಒತ್ತಿ ಮಾತನಾಡಿ. ಅಥವಾ ಬರೆದು ಕೇಳಿ.'},
  hi:{title:'YT Cabs सहायता',greet:'नमस्ते! किराया या बुकिंग के बारे में पूछिए। 🎤 एक बार दबाकर बात करते रहिए — रोकने के लिए ⏹ दबाइए।',ph:'आपका सवाल…',send:'भेजें',listen:'सुन रहा हूँ… बोलिए · रोकने के लिए ⏹',think:'सोच रहा हूँ…',speak:'जवाब दे रहा हूँ…',voice:'आवाज़ जवाब',hear:'सुनिए',ask:'आवाज़ में पूछिए',stop:'आवाज़ बातचीत रोकें',noVoice:'इस फोन में आवाज़ सुविधा नहीं है। सवाल लिखकर भेजिए, मैं जवाब दूँगा।',noMic:'माइक अनुमति देकर 🎤 दबाकर बोलिए। या लिखकर पूछिए।'},
  bn:{title:'YT Cabs সহায়তা',greet:'নমস্কার! ভাড়া বা বুকিং সম্পর্কে জিজ্ঞাসা করুন। 🎤 একবার চাপ দিয়ে কথা বলতে থাকুন — থামাতে ⏹ চাপুন।',ph:'আপনার প্রশ্ন…',send:'পাঠান',listen:'শুনছি… বলুন · থামাতে ⏹',think:'ভাবছি…',speak:'উত্তর দিচ্ছি…',voice:'ভয়েস উত্তর',hear:'শুনুন',ask:'ভয়েসে জিজ্ঞাসা করুন',stop:'ভয়েস কথোপকথন থামান',noVoice:'এই ফোনে ভয়েস সুবিধা নেই। প্রশ্ন লিখে পাঠান, উত্তর দেব।',noMic:'মাইক অনুমতি দিয়ে 🎤 চাপ দিয়ে বলুন। অথবা লিখে জিজ্ঞাসা করুন।'},
  mr:{title:'YT Cabs मदत',greet:'नमस्कार! भाडे किंवा बुकिंगबद्दल विचारा. 🎤 एकदा दाबून बोलत राहा — थांबवण्यासाठी ⏹ दाबा.',ph:'तुमचा प्रश्न…',send:'पाठवा',listen:'ऐकत आहे… बोला · थांबवण्यासाठी ⏹',think:'विचार करत आहे…',speak:'उत्तर देत आहे…',voice:'आवाज उत्तर',hear:'ऐका',ask:'आवाजात विचारा',stop:'आवाज संभाषण थांबवा',noVoice:'या फोनमध्ये आवाज सुविधा नाही. प्रश्न लिहून पाठवा, उत्तर देईन.',noMic:'माइक परवानगी देऊन 🎤 दाबून बोला. किंवा लिहून विचारा.'},
  gu:{title:'YT Cabs મદદ',greet:'નમસ્તે! ભાડું કે બુકિંગ વિશે પૂછો. 🎤 એકવાર દબાવીને વાત કરતા રહો — રોકવા ⏹ દબાવો.',ph:'તમારો પ્રશ્ન…',send:'મોકલો',listen:'સાંભળું છું… બોલો · રોકવા ⏹',think:'વિચારું છું…',speak:'જવાબ આપું છું…',voice:'અવાજ જવાબ',hear:'સાંભળો',ask:'અવાજમાં પૂછો',stop:'અવાજ વાતચીત રોકો',noVoice:'આ ફોનમાં અવાજ સુવિધા નથી. પ્રશ્ન લખીને મોકલો, જવાબ આપીશ.',noMic:'માઇક પરવાનગી આપી 🎤 દબાવીને બોલો. અથવા લખીને પૂછો.'},
  pa:{title:'YT Cabs ਮਦਦ',greet:'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ! ਕਿਰਾਇਆ ਜਾਂ ਬੁਕਿੰਗ ਬਾਰੇ ਪੁੱਛੋ। 🎤 ਇੱਕ ਵਾਰ ਦਬਾ ਕੇ ਗੱਲ ਕਰਦੇ ਰਹੋ — ਰੋਕਣ ਲਈ ⏹ ਦਬਾਓ।',ph:'ਤੁਹਾਡਾ ਸਵਾਲ…',send:'ਭੇਜੋ',listen:'ਸੁਣ ਰਿਹਾ ਹਾਂ… ਬੋਲੋ · ਰੋਕਣ ਲਈ ⏹',think:'ਸੋਚ ਰਿਹਾ ਹਾਂ…',speak:'ਜਵਾਬ ਦੇ ਰਿਹਾ ਹਾਂ…',voice:'ਆਵਾਜ਼ ਜਵਾਬ',hear:'ਸੁਣੋ',ask:'ਆਵਾਜ਼ ਵਿੱਚ ਪੁੱਛੋ',stop:'ਆਵਾਜ਼ ਗੱਲਬਾਤ ਰੋਕੋ',noVoice:'ਇਸ ਫ਼ੋਨ ਵਿੱਚ ਆਵਾਜ਼ ਸਹੂਲਤ ਨਹੀਂ ਹੈ। ਸਵਾਲ ਲਿਖ ਕੇ ਭੇਜੋ, ਜਵਾਬ ਦੇਵਾਂਗਾ।',noMic:'ਮਾਈਕ ਇਜਾਜ਼ਤ ਦੇ ਕੇ 🎤 ਦਬਾ ਕੇ ਬੋਲੋ। ਜਾਂ ਲਿਖ ਕੇ ਪੁੱਛੋ।'},
  or:{title:'YT Cabs ସହାୟତା',greet:'ନମସ୍କାର! ଭଡ଼ା ବା ବୁକିଂ ବିଷୟରେ ପଚାରନ୍ତୁ। 🎤 ଥରେ ଦବାଇ କଥା ହେଉଥାନ୍ତୁ — ଅଟକାଇବାକୁ ⏹ ଦବାନ୍ତୁ।',ph:'ଆପଣଙ୍କ ପ୍ରଶ୍ନ…',send:'ପଠାନ୍ତୁ',listen:'ଶୁଣୁଛି… କୁହନ୍ତୁ · ଅଟକାଇବାକୁ ⏹',think:'ଭାବୁଛି…',speak:'ଉତ୍ତର ଦେଉଛି…',voice:'ସ୍ୱର ଉତ୍ତର',hear:'ଶୁଣନ୍ତୁ',ask:'ସ୍ୱରରେ ପଚାରନ୍ତୁ',stop:'ସ୍ୱର କଥାବାର୍ତ୍ତା ଅଟକାନ୍ତୁ',noVoice:'ଏହି ଫୋନରେ ସ୍ୱର ସୁବିଧା ନାହିଁ। ପ୍ରଶ୍ନ ଲେଖି ପଠାନ୍ତୁ, ଉତ୍ତର ଦେବି।',noMic:'ମାଇକ୍ ଅନୁମତି ଦେଇ 🎤 ଦବାଇ କୁହନ୍ତୁ। କିମ୍ବା ଲେଖି ପଚାରନ୍ତୁ।'},
  ur:{title:'YT Cabs مدد',greet:'السلام علیکم! کرایہ یا بکنگ کے بارے میں پوچھیں۔ 🎤 ایک بار دبا کر بات کرتے رہیں — روکنے کے لیے ⏹ دبائیں۔',ph:'آپ کا سوال…',send:'بھیجیں',listen:'سن رہا ہوں… بولیں · روکنے کے لیے ⏹',think:'سوچ رہا ہوں…',speak:'جواب دے رہا ہوں…',voice:'آواز جواب',hear:'سنیں',ask:'آواز میں پوچھیں',stop:'آواز گفتگو روکیں',noVoice:'اس فون میں آواز سہولت نہیں ہے۔ سوال لکھ کر بھیجیں، جواب دوں گا۔',noMic:'مائیک اجازت دے کر 🎤 دبا کر بولیں۔ یا لکھ کر پوچھیں۔'},
};
const supT = k => (SUPPORT_UI[supportChatLang()] || SUPPORT_UI.en)[k] || SUPPORT_UI.en[k] || k;
const supportSpeechLang = () => (SUPPORT_LANGS[supportChatLang()] || SUPPORT_LANGS.en).speech;
// TTS must speak the FULL reply: one long utterance gets cut after a few
// words on Chrome/Android (15s bug) and iOS. Fix: short sentence chunks
// queued one-by-one, utterance refs kept (GC cut), resume() keepalive,
// delayed start after cancel(), per-chunk watchdog + one retry, and a
// generation token so stop/new reply kills the old queue cleanly.
let supportSpeechGen = 0, supportSpeechKeepalive = null, supportUtterances = [];
const SUPPORT_BRAND_SAY = {ta:'ஒய் டி கேப்ஸ்',hi:'वाई टी कैब्स',te:'వై టీ క్యాబ్స్',ml:'വൈ ടി ക്യാബ്സ്',kn:'ವೈ ಟಿ ಕ್ಯಾಬ್ಸ್',bn:'ওয়াই টি ক্যাবস',mr:'वाय टी कॅब्स',gu:'વાય ટી કેબ્સ',pa:'ਵਾਈ ਟੀ ਕੈਬਸ',or:'ୱାଇ ଟି କ୍ୟାବ୍ସ',ur:'وائی ٹی کیبز'};
function supportSpeechChunks(text, langCode) {
  const lc = String(langCode || supportChatLang()).slice(0,2);
  let t = String(text || '')
    .replace(/YT\s*Cabs/gi, SUPPORT_BRAND_SAY[lc] || 'Y T Cabs')
    .replace(/\bOnline\b/gi, lc==='ta' ? 'ஆன்லைன்' : 'online')
    .replace(/\bSOS\b/g, lc==='ta' ? 'எஸ் ஓ எஸ்' : 'S O S')
    .replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, ' ')
    .replace(/[*_#`>]/g, ' ')
    .replace(/₹\s*/g, supportChatLang() === 'ta' ? 'ரூபாய் ' : 'rupees ')
    .replace(/(\d)\s*%/g, supportChatLang() === 'ta' ? '$1 சதவீதம்' : '$1 percent')
    .replace(/(\d)\s*km\b/gi, supportChatLang() === 'ta' ? '$1 கிலோமீட்டர்' : '$1 kilometres')
    .replace(/\s+/g, ' ').trim();
  if (!t) return [];
  const sentences = t.match(/[^.!?।\n]+[.!?।]?/g) || [t];
  const chunks = [];
  for (const sent of sentences) {
    let rest = sent.trim();
    const MAXC = 55; // short chunks = clear, slow speech in every Indian language
    while (rest.length > MAXC) {
      let cut = rest.lastIndexOf(' ', MAXC);
      if (cut < 20) cut = rest.indexOf(' ', 35);
      if (cut < 0) break;
      chunks.push(rest.slice(0, cut).trim()); rest = rest.slice(cut).trim();
    }
    if (rest) chunks.push(rest);
  }
  return chunks.filter(Boolean);
}
function stopSupportSpeech() {
  supportSpeechGen++;
  clearInterval(supportSpeechKeepalive); supportSpeechKeepalive = null;
  supportUtterances = []; supportSpeaking = false; syncRobotSpeaking();
  try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch {}
}
function speakSupport(text, onDone, force, langOverride, slow) {
  const gen = ++supportSpeechGen;
  let finished = false;
  const do
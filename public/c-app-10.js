n localStorage.getItem('yt_support_voice') !== '0'; } catch { return true; } })();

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
function supportSpeechChunks(text) {
  let t = String(text || '')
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
    while (rest.length > 90) { // split long sentence at a word boundary
      let cut = rest.lastIndexOf(' ', 90);
      if (cut < 30) cut = rest.indexOf(' ', 60);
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
  supportUtterances = []; supportSpeaking = false;
  try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch {}
}
function speakSupport(text, onDone, force) {
  const gen = ++supportSpeechGen;
  let finished = false;
  const done = () => {
    if (finished || gen !== supportSpeechGen) return;
    finished = true; supportSpeaking = false;
    clearInterval(supportSpeechKeepalive); supportSpeechKeepalive = null;
    supportUtterances = [];
    if (onDone) onDone();
  };
  try {
    if ((!force && !supportVoiceReply) || !window.speechSynthesis || !text) { done(); return; }
    const chunks = supportSpeechChunks(text);
    if (!chunks.length) { done(); return; }
    const wasSpeaking = speechSynthesis.speaking || speechSynthesis.pending;
    if (wasSpeaking) speechSynthesis.cancel();
    supportSpeaking = true;
    // Chrome keepalive: long speech silently pauses; resume() revives it.
    clearInterval(supportSpeechKeepalive);
    supportSpeechKeepalive = setInterval(() => {
      if (gen !== supportSpeechGen) return;
      try { if (speechSynthesis.paused) speechSynthesis.resume(); } catch {}
    }, 4000);
    const langCode = /[\u0B80-\u0BFF]/.test(text) && supportChatLang() === 'ta' ? 'ta-IN' : supportSpeechLang();
    const pickVoice = () => {
      const voices = speechSynthesis.getVoices() || [];
      return voices.find(v => v.lang && v.lang.toLowerCase() === langCode.toLowerCase())
        || voices.find(v => v.lang && v.lang.toLowerCase().startsWith(langCode.slice(0, 2).toLowerCase())) || null;
    };
    let idx = 0, retried = false;
    const speakNext = () => {
      if (gen !== supportSpeechGen || finished) return;
      if (idx >= chunks.length) { done(); return; }
      const chunk = chunks[idx];
      const u = new SpeechSynthesisUtterance(chunk);
      supportUtterances.push(u); // keep ref: GC'd utterance = voice cut
      u.lang = langCode; u.rate = 0.92; u.pitch = 1;
      const v = pickVoice(); if (v) u.voice = v;
      let advanced = false;
      const advance = retry => {
        if (advanced || gen !== supportSpeechGen) return;
        advanced = true; clearTimeout(watchdog);
        if (retry && !retried) { retried = true; setTimeout(speakNext, 250); return; }
        retried = false; idx++; speakNext();
      };
      u.onend = () => advance(false);
      u.onerror = e => advance(e && e.error !== 'canceled' && e.error !== 'interrupted');
      // Watchdog only if onend never fires (generous: ~5 chars/sec + buffer).
      const watchdog = setTimeout(() => advance(false), 6000 + chunk.length * 260);
      try { speechSynthesis.speak(u); } catch { advance(true); }
    };
    // cancel() + immediate speak() cuts the first words on Chrome: delay.
    setTimeout(() => { if (gen === supportSpeechGen) speakNext(); }, wasSpeaking ? 180 : 30);
  } catch { done(); }
}
if (window.speechSynthesis) { try { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices(); } catch {} }
function stopSupportVoice() { // user stop / panel close: end the continuous conversation
  supportVoiceMode = false;
  clearTimeout(supportRestartTimer);
  try { if (supportRecog) supportRecog.stop(); } catch {}
  supportListening = false; supportRecog = null;
  stopSupportSpeech();
}
function restartSupportListening(delay = 350) {
  clearTimeout(supportRestartTimer);
  if (!supportVoiceMode || !supportOpen || supportBusy || supportSpeaking) return;
  supportRestartTimer = setTimeout(() => { if (supportVoiceMode && supportOpen && !supportBusy && !supportSpeaking && !supportListening) startSupportListening(); }, delay);
}
function waShareLink() {
  const ad = dailyAdData || {};
  const text = `🚕 YT Cabs · ${L('கரூர்', 'Karur')}\n${ad.emoji || '🚕'} ${ad.title || ''}\n${ad.text || ''}\n${L('முன்பதிவு செய்ய', 'Book here')}: https://yt-cabs-production.up.railway.app`;
  const num = String(settings.whatsappPhone || ad.whatsappPhone || '').replace(/\D/g, '');
  const full = num.length === 10 ? '91' + num : num;
  return 'https://wa.me/' + full + '?text=' + encodeURIComponent(text);
}
function drawDailyAd() {
  const box = $('#dailyAd'); if (!box) return;
  // Today's offer is for customers only — never on Driver/Admin views.
  if (!dailyAdData || view !== 'book') { box.hidden = true; return; }
  const ad = dailyAdData;
  box.hidden = false;
  box.innerHTML = `<div class="daily-ad"><div class="daily-ad-ico">${esc(ad.emoji || '🚕')}</div>
    <div class="grow"><div class="daily-ad-tag">${L('இன்றைய சலுகை', 'Today\u2019s offer')}${ad.offerPct ? ' · ' + ad.offerPct + '% ' + L('தள்ளுபடி', 'OFF') : ''}</div>
    <b>${esc(ad.title)}</b><p>${esc(ad.text)}</p></div>
    <a class="wa-btn" href="${waShareLink()}" target="_blank" rel="noopener">💬 ${L('வாட்ஸ்அப்பில் அனுப்பு', 'Send on WhatsApp')}</a></div>`;
}
async function loadDailyAd() {
  try { dailyAdData = await api('/api/daily-ad'); if (dailyAdData.whatsappPhone) settings.whatsappPhone = dailyAdData.whatsappPhone; dailyAdCacheSave(); }
  catch { if (!dailyAdData) dailyAdCacheLoad(); } // offline: today's saved ad only
  drawDailyAd();
}

async function sendSupport(qOverride, viaVoice) {
  const input = $('#supInput'); const q = String(qOverride ?? input?.value ?? '').trim();
  if (!q || supportBusy) { restartSupportListening(); return; }
  supportDraft = '';
  const switchTo = detectSupportLangSwitch(q); // chat-only switch, interface unchanged
  if (switchTo) { supportLang = switchTo; try { localStorage.setItem('yt_support_lang', switchTo); } catch {} }
  supportMsgs.push({ role: 'user', text: q }); supportBusy = true; drawSupport();
  const box = $('#supMsgs'); if (box) box.scrollTop = box.scrollHeight;
  let reply = '';
  if (!navigator.onLine) reply = offlineHelpReply(q); // saved answers/rules only — no fake offline AI
  else try {
    const r = await api('/api/support-chat', { body: { message: q, history: supportMsgs.slice(-7, -1), chatLang: supportChatLang() } });
    if (r.lang && SUPPORT_LANGS[r.lang]) { supportLang = r.lang; try { localStorage.setItem('yt_support_lang', r.lang); } catch {} }
    reply = r.reply || '';
    if (reply) helpCacheSave(q, reply);
  } catch (e) { reply = e.status === 0 ? offlineHelpReply(q) : e.message; }
  supportMsgs.push({ role: 'bot', text: reply });
  supportBusy = false; drawSupport();
  const b2 = $('#supMsgs'); if (b2) b2.scrollTop = b2.scrollHeight;
  if (viaVoice || supportVoiceMode) {
    // Mic stays off only while AI speaks (no echo), then auto-restarts — call-like, no re-tap.
    speakSupport(reply, () => restartSupportListening());
    if (supportOpen) drawSupport();
  } else { const i2 = $('#supInput'); if (i2) i2.focus(); }
}
function startSupportListening() {
  if (!supportVoiceMode || !supportOpen || supportListening || supportBusy || supportSpeaking) return;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    supportVoiceMode = false;
    supportMsgs.push({ role: 'bot', text: supT('noVoice') });
    drawSupport(); const i = $('#supInput'); if (i) i.focus(); return;
  }
  if (!supportSpeaking) stopSupportSpeech();
  const rec = new SR();
  supportRecog = rec;
  rec.lang = supportSpeechLang(); rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
  let finalText = '', fatal = false;
  rec.onresult = e => {
    let interim = '';
    for (const r of e.results) { if (r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript; }
    supportDraft = (finalText || interim).trim();
    const i = $('#supInput'); if (i) i.value = supportDraft;
  };
  rec.onerror = e => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
      fatal = true; supportVoiceMode = false;
      supportMsgs.push({ role: 'bot', text: supT('noMic') });
    }
    // no-speech / aborted / network: silent auto-restart in onend, conversation continues
  };
  rec.onend = () => {
    supportListening = false; if (supportRecog === rec) supportRecog = null;
    const q = finalText.trim();
    if (fatal || !supportVoiceMode || !supportOpen) { if (supportOpen) drawSupport(); return; }
    if (q) sendSupport(q, true);
    else { drawSupport(); restartSupportListening(600); } // silence: keep listening
  };
  try { rec.start(); supportListening = true; drawSupport(); }
  catch { supportListening = false; supportRecog = null; restartSupportListening(800); }
}
function drawSupport() {
  const root = $('#supportRoot'); if (!root) return;
  const msgs = supportMsgs.map((m, i) => `<div class="sup-msg ${m.role}">${esc(m.text)}${m.role === 'bot' ? ` <button class="sup-speak" data-sup-speak="${i}" ari
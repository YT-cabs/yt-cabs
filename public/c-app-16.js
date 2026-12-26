 ବୁକିଂ ବିଷୟରେ ପଚାରନ୍ତୁ। 🎤 ଥରେ ଦବାଇ କଥା ହେଉଥାନ୍ତୁ — ଅଟକାଇବାକୁ ⏹ ଦବାନ୍ତୁ।',ph:'ଆପଣଙ୍କ ପ୍ରଶ୍ନ…',send:'ପଠାନ୍ତୁ',listen:'ଶୁଣୁଛି… କୁହନ୍ତୁ · ଅଟକାଇବାକୁ ⏹',think:'ଭାବୁଛି…',speak:'ଉତ୍ତର ଦେଉଛି…',voice:'ସ୍ୱର ଉତ୍ତର',hear:'ଶୁଣନ୍ତୁ',ask:'ସ୍ୱରରେ ପଚାରନ୍ତୁ',stop:'ସ୍ୱର କଥାବାର୍ତ୍ତା ଅଟକାନ୍ତୁ',noVoice:'ଏହି ଫୋନରେ ସ୍ୱର ସୁବିଧା ନାହିଁ। ପ୍ରଶ୍ନ ଲେଖି ପଠାନ୍ତୁ, ଉତ୍ତର ଦେବି।',noMic:'ମାଇକ୍ ଅନୁମତି ଦେଇ 🎤 ଦବାଇ କୁହନ୍ତୁ। କିମ୍ବା ଲେଖି ପଚାରନ୍ତୁ।'},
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
  try { const n = ytNative(); if (n && n.stopSpeak) n.stopSpeak(); } catch {}
}
function speakSupport(text, onDone, force, langOverride, slow) {
  const gen = ++supportSpeechGen;
  let finished = false;
  const done = () => {
    if (finished || gen !== supportSpeechGen) return;
    finished = true; supportSpeaking = false; syncRobotSpeaking();
    clearInterval(supportSpeechKeepalive); supportSpeechKeepalive = null;
    supportUtterances = [];
    if (onDone) onDone();
  };
  try {
    if ((!force && !supportVoiceReply) || !text) { done(); return; }
    const nativeTts = ytNative();
    if (nativeTts && nativeTts.speak && !window.speechSynthesis) {
      const lang0 = langOverride ? (SUPPORT_LANGS[langOverride] || SUPPORT_LANGS.en).speech : supportSpeechLang();
      supportSpeaking = true; syncRobotSpeaking();
      window.__ytSpeakDone = () => { if (gen === supportSpeechGen) done(); };
      try { nativeTts.speak(String(text), lang0, slow ? 0.68 : 0.8); }
      catch { done(); return; }
      setTimeout(() => { if (gen === supportSpeechGen && !finished) done(); }, 8000 + String(text).length * 420);
      return;
    }
    if (!window.speechSynthesis) { done(); return; }
    const langCode0 = langOverride ? (SUPPORT_LANGS[langOverride] || SUPPORT_LANGS.en).speech : supportSpeechLang();
    const chunks = supportSpeechChunks(text, langCode0);
    if (!chunks.length) { done(); return; }
    const wasSpeaking = speechSynthesis.speaking || speechSynthesis.pending;
    if (wasSpeaking) speechSynthesis.cancel();
    supportSpeaking = true; syncRobotSpeaking();
    // Chrome keepalive: long speech silently pauses; resume() revives it.
    clearInterval(supportSpeechKeepalive);
    supportSpeechKeepalive = setInterval(() => {
      if (gen !== supportSpeechGen) return;
      try { if (speechSynthesis.paused) speechSynthesis.resume(); } catch {}
    }, 4000);
    const langCode = (/[\u0B80-\u0BFF]/.test(text) && supportChatLang() === 'ta' && !langOverride) ? 'ta-IN' : langCode0;
    const pickVoice = () => { // best clear voice for this language
      const voices = speechSynthesis.getVoices() || [];
      const score = v => { if (!v.lang) return -1; const l = v.lang.toLowerCase().replace('_','-');
        let n = l === langCode.toLowerCase() ? 100 : l.startsWith(langCode.slice(0,2).toLowerCase()) ? 60 : -1;
        if (n < 0) return -1;
        if (v.localService) n += 10;
        if (/google|microsoft|natural|neural|premium|enhanced/i.test(v.name||'')) n += 15;
        if (/compact|eloquence|espeak/i.test(v.name||'')) n -= 30;
        return n; };
      return voices.map(v=>[score(v),v]).filter(x=>x[0]>=0).sort((a,b)=>b[0]-a[0])[0]?.[1] || null;
    };
    let idx = 0, retried = false;
    const speakNext = () => {
      if (gen !== supportSpeechGen || finished) return;
      if (idx >= chunks.length) { done(); return; }
      const chunk = chunks[idx];
      const u = new SpeechSynthesisUtterance(chunk);
      supportUtterances.push(u); // keep ref: GC'd utterance = voice cut
      u.lang = langCode; u.rate = slow ? 0.68 : 0.8; u.pitch = 0.95; u.volume = 1; // slow + clear
      const v = pickVoice(); if (v) u.voice = v;
      let advanced = false;
      const advance = retry => {
        if (advanced || gen !== supportSpeechGen) return;
        advanced = true; clearTimeout(watchdog);
        if (retry && !retried) { retried = true; setTimeout(speakNext, 250); return; }
        retried = false; idx++; setTimeout(speakNext, 220); // pause between sentences
      };
      u.onend = () => advance(false);
      u.onerror = e => advance(e && e.error !== 'canceled' && e.error !== 'interrupted');
      // Watchdog only if onend never fires (generous: ~5 chars/sec + buffer).
      const watchdog = setTimeout(() => advance(false), 8000 + chunk.length * 380);
      try { speechSynthesis.speak(u); } catch { advance(true); }
    };
    // cancel() + immediate speak() cuts the first words on Chrome: delay.
    setTimeout(() => { if (gen === supportSpeechGen) speakNext(); }, wasSpeaking ? 180 : 30);
  } catch { done(); }
}
if (window.speechSynthesis) { try { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices(); } catch {} }
function stopSupportVoice() { // user stop / panel close: end the continuous conversation
  supportVoiceMode = false; supportPendingVoice = null;
  clearTimeout(supportRestartTimer);
  try { if (supportRecog) supportRecog.stop(); } catch {}
  try { const n = ytNative(); if (n && n.stopVoiceInput) n.stopVoiceInput(); } catch {}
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
  const num = PUBLIC_PHONE; // public business number only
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
  try { dailyAdData = await api('/api/daily-ad'); dailyAdCacheSave(); }
  catch { if (!dailyAdData) dailyAdCacheLoad(); } // offline: today's saved ad only
  drawDailyAd();
}


// Repeat-confirm (all Indian languages): robot repeats what it heard, user
// says yes/no (voice or button) before the question is sent. Prevents
// misheard Tamil/Hindi/etc. questions going to the AI wrong.
const SUPPORT_CONFIRM = {
  ta:{heard:q=>`நீங்கள் கேட்டது: ${q}. சரியா? ஆமாம், இல்லை என்று சொல்லுங்கள்.`,yes:'ஆமாம், சரி',no:'இல்லை, மறுபடி',again:'சரி, மறுபடி சொல்லுங்கள்.',yesWords:['ஆமாம்','ஆமா','சரி','yes','ok'],noWords:['இல்லை','இல்ல','தப்பு','no']},
  en:{heard:q=>`You asked: ${q}. Is that right? Say yes or no.`,yes:'Yes, correct',no:'No, repeat',again:'Okay, please say it again.',yesWords:['yes','correct','right','ok'],noWords:['no','wrong']},
  hi:{heard:q=>`आपने पूछा: ${q}. सही है? हाँ या नहीं बोलिए।`,yes:'हाँ, सही',no:'नहीं, फिर से',again:'ठीक है, फिर से बोलिए।',yesWords:['हाँ','हां','सही','yes'],noWords:['नहीं','गलत','no']},
  te:{heard:q=>`మీరు అడిగింది: ${q}. సరైనదేనా? అవును లేదా కాదు చెప్పండి.`,yes:'అవును, సరి',no:'కాదు, మళ్లీ',again:'సరే, మళ్లీ చెప్పండి.',yesWords:['అవును','సరి','yes'],noWords:['కాదు','తప్పు','no']},
  ml:{heard:q=>`നിങ്ങൾ ചോദിച്ചത്: ${q}. ശരിയാണോ? അതെ അല്ലെങ്കിൽ അല്ല എന്ന് പറയൂ.`,yes:'അതെ, ശരി',no:'അല്ല, വീണ്ടും',again:'ശരി, വീണ്ടും പറയൂ.',yesWords:['അതെ','ശരി','yes'],noWords:['അല്ല','തെറ്റ്','no']},
  kn:{heard:q=>`ನೀವು ಕೇಳಿದ್ದು: ${q}. ಸರಿಯೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಹೇಳಿ.`,yes:'ಹೌದು, ಸರಿ',no:'ಇಲ್ಲ, ಮತ್ತೆ',again:'ಸರಿ, ಮತ್ತೆ ಹೇಳಿ.',yesWords:['ಹೌದು','ಸರಿ','yes'],noWords:['ಇಲ್ಲ','ತಪ್ಪು','no']},
  bn:{heard:q=>`আপনি জিজ্ঞাসা করেছেন: ${q}. ঠিক আছে? হ্যাঁ বা না বলুন।`,yes:'হ্যাঁ, ঠিক',no:'না, আবার',again:'ঠিক আছে, আবার বলুন।',yesWords:['হ্যাঁ','ঠিক','yes'],noWords:['না','ভুল','no']},
  mr:{heard:q=>`तुम्ही विचारले: ${q}. बरोबर आहे का? हो किंवा नाही म्हणा.`,yes:'हो, बरोबर',no:'नाही, पुन्हा',again:'ठीक आहे, पुन्हा म्हणा.',yesWords:['हो','बरोबर','yes'],noWords:['नाही','चूक','no']},
  gu:{heard:q=>`તમે પૂછ્યું: ${q}. બરાબર છે? હા અથવા ના કહો.`,yes:'હા, બરાબર',no:'ના, ફરી',again:'બરાબર, ફરી કહો.',yesWords:['હા','બરાબર','yes'],noWords:['ના','ખોટું','no']},
  pa:{heard:q=>`ਤੁਸੀਂ ਪੁੱਛਿਆ: ${q}. ਠੀਕ ਹੈ? ਹਾਂ ਜਾਂ ਨਹੀਂ ਕਹੋ।`,yes:'ਹਾਂ, ਠੀਕ',no:'ਨਹੀਂ, ਫਿਰ',again:'ਠੀਕ ਹੈ, ਫਿਰ ਕਹੋ।',yesWords:['ਹਾਂ','ਠੀਕ','yes'],noWords:['ਨਹੀਂ','ਗਲਤ','no']},
  or:{heard:q=>`ଆପଣ ପଚାରିଲେ: ${q}. ଠିକ୍ ଅଛି? ହଁ କିମ୍ବା ନା କୁହନ୍ତୁ।`,yes:'ହଁ, ଠିକ୍',no:'ନା, ପୁଣି',again:'ଠିକ୍ ଅଛି, ପୁଣି କୁହନ୍ତୁ।',yesWords:['ହଁ','ଠିକ୍','yes'],noWords:['ନା','ଭୁଲ','no']},
  ur:{heard:q=>`آپ نے پوچھا: ${q}. ٹھیک ہے؟ ہاں یا نہیں کہیں۔`,yes:'ہاں، ٹھیک',no:'نہیں، پھر',again:'ٹھیک ہے، پھر کہیں۔',yesWords:['ہاں','ٹھیک','yes'],noWords:['نہیں','غلط','no']},
};
const supConfirm = () => SUPPORT_CONFIRM[supportChatLang()] || SUPPORT_CONFIRM.en;
function confirmVoiceQuestion(q) {
  supportPendingVoice = { q };
  drawSupport();
  speakSupport(supConfirm().heard(q), () => restartSupportListening(250));
}
function resolveVoiceConfirm(ok) {
  const pend = supportPendingVoice; supportPendingVoice = null;
  if (!pend) { drawSupport(); return; }
  if (ok) { drawSupport(); sendSupport(pend.q, true); }
  else { drawSupport(); speakSupport(supConfirm().again, () => restartSupportListening(250)); }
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
  const nativeMic = ytNative();
  if (!SR && nativeMic && nativeMic.startVoiceInput) {
    if (!supportSpeaking) stopSupportSpeech();
    supportListening = true; drawSupport();
    window.__ytVoiceResult = (text, err) => {
      supportListening = false;
      if (!supportVoiceMode || !supportOpen) { if (supportOpen) drawSupport(); return; }
      const q = String(text || '').trim();
      if (err === 'not-allowed') {
        supportVoiceMode = false;
        supportMsgs.push({ role: 'bot', text: supT('noMic') }); drawSupport(); return;
      }
      if (q) {
        supportDraft = q; const i = $('#supInput'); if (i) i.value = q;
        if (supportPendingVoice) {
          const low = q.toLowerCase(), c = supConfirm();
          if (c.noWords.some(w => low.includes(w))) resolveVoiceConfirm(false);
          else if (c.yesWords.some(w => low.includes(w))) resolveVoiceConfirm(true);
          else { supportPendingVoice = null; confirmVoiceQuestion(q); }
        } else if (/^(மறுபடி|மீண்டும்|repeat|again|फिर से|మళ్లీ|വീണ്ടും|ಮತ್ತೆ)/i.test(q)) {
          const last = [...supportMsgs].reverse().find(m => m.role === 'bot');
          if (last) speakSupport(last.text, () => restartSupportListening(), true, null, true); else restartSupportListening(400);
        } else confirmVoiceQuestion(q);
      } else { drawSupport(); restartSupportListening(600); }
    };
    try { nativeMic.startVoiceInput(supportSpeechLang()); }
    catch { supportListening = false; restartSupportListening(800); }
    return;
  }
  if (!SR) {
    supportVoiceMode = false;
    supportMsgs.push({ role: 'bot', text: supT('noVoice') });
    drawSupport(); const i = $('#supInput'); if (i) i.focus(); return;
  }
  if (!supportSpeaking) stopSupportSpeech();
  const rec = new SR();
  supportRecog = rec;
  rec.lang = supportSpeechLang(); rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 3;
  let finalText = '', fatal = false;
  rec.onresult = e => {
    let interim = '';
    for (const r of e.results) {
      // pick clearest alternative: confidence + native-script match for chat language
      let best = r[0], bestScore = -1;
      for (let ai = 0; ai < r.length; ai++) { const a = r[ai]; let sc = (a.confidence || 0.5);
        if (/[\u0900-\u0D7F\u0600-\u06FF]/.test(a.transcript || '')) sc += 0.15;
        if (sc > bestScore) { bestScore = sc; best = a; } }
      if (r.isFinal) finalText += best.transcript; else interim += best.transcript;
    }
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
    if (q) {
      if (supportPendingVoice) { // user answering yes/no to repeat-confirm
        const low = q.toLowerCase(), c = supConfirm();
        if (c.noWords.some(w => low.includes(w))) resolveVoiceConfirm(false);
        else if (c.yesWords.some(w => low.includes(w))) resolveVoiceConfirm(true);
        else { supportPendingVoice = null; confirmVoiceQuestion(q); } // said a new question instead
      } else if (/^(மறுபடி|மீண்டும்|repeat|again|फिर से|మళ్లీ|വീണ്ടും|ಮತ್ತೆ)/i.test(q)) {
        const last = [...supportMsgs].reverse().find(m => m.role === 'bot');
        if (last) speakSupport(last.text, () => restartSupportListening(), true, null, true); else restartSupportListening(400);
      } else confirmVoiceQuestion(q); // always repeat + confirm voice questions
    }
    else { drawSupport(); restartSupportListening(600); } // silence: keep listening
  };
  try { rec.start(); supportListening = true; drawSupport(); }
  catch { supportListening = false; supportRecog = null; restartSupportListening(800); }
}

// ---------- final30: animated AI robot (Help FAB + login welcome) ----------
function robotSvg(cls) {
  return `<svg class="yt-robot ${cls || ''}${supportSpeaking ? ' speaking' : ''}" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <line x1="32" y1="6" x2="32" y2="14" stroke="#111" stroke-width="3" stroke-linecap="round"/>
    <circle class="robot-antenna" cx="32" cy="5" r="4" fill="#f5c518" stroke="#111" stroke-width="2"/>
    <rect x="4" y="26" width="7" height="14" rx="3.5" fill="#111"/>
    <rect x="53" y="26" width="7" height="14" rx="3.5" fill="#111"/>
    <rect x="10" y="13" width="44" height="40" rx="13" fill="#f5c518" stroke="#111" stroke-width="3"/>
    <rect x="16" y="20" width="32" height="24" rx="9" fill="#111"/>
    <circle class="robot-eye" cx="25" cy="30" r="3.4" fill="#fff"/>
    <circle class="robot-eye" cx="39" cy="30" r="3.4" fill="#fff"/>
    <rect class="robot-mouth" x="26" y="38" width="12" height="3" rx="1.5" fill="#f5c518"/>
    <circle cx="20" cy="38" r="2.4" fill="#ff9d9d" opacity=".85"/>
    <circle cx="44" cy="38" r="2.4" fill="#ff9d9d" opacity=".85"/>
  </svg>`;
}
function syncRobotSpeaking() {
  document.querySelectorAll('.yt-robot').forEach(el => el.classList.toggle('speaking', !!supportSpeaking));
}
const speakName = n => String(n || '').replace(/[^\p{L}\p{M}\s.'-]/gu, ' ')
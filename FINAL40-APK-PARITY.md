# Final40 website↔APK parity (every website option works in APK)
User: website-ல work ஆகும் எல்லா option-ம் APK-லயும் work ஆகணும்.
Audit: Customer/Driver/Admin single-view WebView APKs vs website.
APK = live website UI, so most options already shared. Real WebView
gaps found and fixed:

1. Robot Help VOICE was dead in APK: Android WebView has no
   speechSynthesis and no SpeechRecognition.
   FIX: native bridge — TextToSpeech (lang, slow clear rate, done
   callback -> robot mouth/restart listening) + SpeechRecognizer
   (RECORD_AUDIO asked only on mic tap, result -> same repeat-confirm
   flow). stopSpeak/stopVoiceInput wired. onPermissionRequest grants
   mic only for own origin.
2. target=_blank / window.open dead in APK: WhatsApp share, Google
   Maps Navigate (pickup/drop), SOS location map, statement print.
   FIX: setSupportMultipleWindows + onCreateWindow routes popup URL
   through same allowlist (own host -> main view; https/tel/upi/
   mailto/whatsapp/sms/geo -> real app). Print uses native
   PrintManager via bridge printHtml.
3. Bill PNG + statement CSV download dead in APK (data:/blob: anchor
   downloads ignored by WebView).
   FIX: bridge saveFile(name,mime,base64) -> Downloads folder
   (MediaStore API29+, public dir below) + toast. Website unchanged.
4. Camera photo upload broken: file chooser camera intent had no
   EXTRA_OUTPUT, returned thumbnail with no Uri, field stayed empty.
   FIX: own CacheProvider (no AndroidX) content://<pkg>.files,
   full-size photo; chooser respects accept type + multiple select.
5. Back button exited app with Help/drawer open (SPA, no history).
   FIX: window.ytBack() closes Help/drawer/modal first; offer overlay
   never lost by back; only then history/exit.
6. Manifest queries added: sms/geo/mailto/whatsapp/wa.me/google.com/
   IMAGE_CAPTURE (Android 11+ intent visibility). RECORD_AUDIO added.
   shareText bridge available.

Already working, verified in code: login/register, booking, map/
search/GPS (final34), categories, offer/Accept modal (final38/39),
SOS tel/sms/wa.me/geo schemes, notifications menu, wallet UPI intent,
in-app update download+install, photo gallery upload, profile,
history, commission, admin panels, contact/privacy/terms (own-host
pages load in-app), keyboard adjustResize, date/select inputs,
JS alert/confirm (default WebChromeClient dialogs), vibration
(VIBRATE permission), single-view lock, security allowlist, privacy
(public-settings unchanged).
Honest limit: native TTS/mic quality depends on phone voice packs;
SpeechRecognizer needs Google speech service on device.

APK v4.0/code44 all three, same cert 9831554c…cff60c, app-version
4.0/44, cache final40 (style6+app18), rebuilt ytcabs-blood, no data.json.

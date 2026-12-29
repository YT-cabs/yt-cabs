# Final30 AI robot Help + login welcome (26 Dec 2026)
Base: final29 security package (audit hardening preserved).
- Help button: animated AI robot (bob, blink, antenna pulse) + உதவி/Help label, single-colour yellow/black.
- Tap robot: Help panel opens (robot in header too), robot speaks greeting TTS in chat language (Tamil/English full, other chat langs use their greeting), name included if logged in.
- Mouth animation + bob while speaking (all robot copies sync via supportSpeaking), stops when speech ends/stopped. Reduced-motion respected.
- Customer login/register success: robot welcome card + speaks "வணக்கம் <name>! YT Cabs-க்கு வரவேற்கிறோம். எங்கே போக வேண்டும்?" / English by interface language. Tap card dismisses + stops speech; auto-hide after speech.
- Driver login success: same robot welcome with driver name + online-ready line.
- Name sanitised for speech (letters only, max 2 words). No personal data sent anywhere; TTS is on-device speechSynthesis.
- APK v3.0/code34 driver+customer+admin, same signing cert, in-app update kept, app=3.0&v=final30. /api/app-version 3.0/34. Cache final30.
- Preserve: final29 security, single-view apps, online fix, zoom lock, vertical categories, fare/commission/offer rules.

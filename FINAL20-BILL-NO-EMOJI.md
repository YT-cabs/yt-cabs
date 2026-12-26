# Final20 — bill: no emoji / no empty boxes
- Ponnuvel: பயணம் தொடங்கிய/முடிந்த நேரம் முன்னாடி empty box வருது (🟢/🔴 emoji render ஆகல).
- Trip Start/End முன்னாடி canvas arc-ல வரைஞ்ச சின்ன green (#1da851) / red (#e03131) filled circles, text M+44.
- Whole bill audit: footer 🙏 நீக்கியாச்சு ("YT Cabs தேர்ந்தெடுத்ததற்கு நன்றி" மட்டும்), logo fallback 🚕 → drawn "YT" text.
- Bill canvas text() எல்லாத்துலயும் emoji/pictograph strip (noEmoji) — customer/driver பேர், pickup/drop இடத்துல emoji இருந்தாலும் box வராது. ₹ · − Tamil எல்லாம் அப்படியே.
- All final19 rules kept: single-language bill, logo top, small category car, no address/phone/email, normal BILL/பில், trip start/end + duration, footer thank-you only, no website link.
- Cache final20, chunks regenerated (5 style + 15 app), service worker yt-cabs-final20.

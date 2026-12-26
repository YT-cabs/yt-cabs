# Final18 — bill language strict + clean end

Ponnuvel (26 Dec 2026): bill Tamil-னா Tamil, English-னா English, two
language கலந்த மாதிரி வைக்காதே. Bill கீழே thank you / website link
தேவையில்லை.

- Bill follows website language strictly: Tamil mode all labels/title in
  Tamil only (பில், நம்பகமான பயணம் · கரூர், தொகை எழுத்தில் Tamil number
  words, பணம், நிமிடம், செடான்/மினி/எஸ்யூவி); English mode English only
  (BILL, Reliable Travel · Karur, amount in English words, Cash, min).
  Names/places/vehicle number/model as entered; brand YT Cabs, km, ₹,
  bill number unchanged.
- No bilingual "BILL / பில்", no mixed thank-you.
- Bill footer removed entirely: no thank-you line, no website link, no
  computer-generated note. Bill ends cleanly after total / amount in
  words / payment status (page height reduced 260px).
- Kept: logo top, small category car, no address/phone/email, normal
  bill (no Tax Invoice), date/time layout unchanged.
- Trip-end thank-you popup also single-language now.
- Cache final18, chunks regenerated (5 style + 15 app), SW yt-cabs-final18.
- Tests: full ./test.sh ALL BLOOD CHECKS PASSED (before footer removal;
  footer/title edits verified node --check + chunk regen + grep).
- Trip Start date/time, Trip End date/time (IST) and total duration shown
  clearly in Trip Details, selected language only.

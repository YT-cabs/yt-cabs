# Final32 Customer APK card (26 Dec 2026)
Base: final31 (SOS + robot/welcome + security preserved).
- Bug: Book page had NO Customer APK download card (only Driver/Admin cards existed) — user could not see it.
- Fix: customerApkCard() yellow-bordered card, WEBSITE Book page only:
  top (below map, above login/booking sheet) AND bottom (below login/booking sheet),
  logged-in and logged-out both. Inside any APK (ytAppMode) returns '' — never shows in app;
  in-app update banner handles updates there.
- Driver card stays Driver view website-only; Admin card Admin view website-only; labels updated v3.0 -> v3.2.
- APK v3.2/code36 driver+customer+admin, same signing cert, app=3.2&v=final32.
  /api/app-version 3.2/36. Cache final32, chunks style 6 + app 16.

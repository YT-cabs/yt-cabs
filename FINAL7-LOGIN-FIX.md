# final7 — login-open fix + Admin remove/block + driver APK download

Root causes found (phone: driver/customer login, booking not opening):
1. Chunk loader: 17 parallel fetches, Promise.all, no retry/timeout. One
   failed/stalled chunk on mobile data = app.js never runs = bottom tabs
   (bound inside app.js) do nothing, stuck on Loading.
2. Boot watchdog script had a syntax error (pre-existing) — never fired.
3. Service worker install used cache.addAll: one failed precache entry
   killed the whole update, phone stayed on old cache after rapid deploys.
4. Blood esc()/jstr() byte-sliced strings and CRASHED on Tamil text
   (Tamil name/pickup/search). Fixed run-based + \uXXXX decode.
5. Fixed bottom nav overlapped form fields while scrolling.

Fixes: per-chunk retry x3 + 12s timeout + max 4 parallel + fallback to
single app.js + visible retry; inline instant bottom tabs (tap works
before app.js loads, __ytView honoured on first render); resilient SW
install, final7 cache, update check, one-time reload on controllerchange;
150px bottom padding/scroll-padding/scroll-margin for fixed nav.

Admin: customer Block/Unblock/Remove and driver Remove (confirm x2,
active-trip 409 guard, sessions invalidated incl. v2 tokens, booking/
recharge history kept with name/phone/vehicle snapshot, driver wallet
balance recorded in Admin security log). Password-set fields kept;
admin password change now kills old customer sessions.

Driver APK: Driver tab (login + logged-in) download card ->
/downloads/yt-cabs-driver.apk (v2.3 code27, 3,285,856 bytes,
sha256 9b0007acc9d53f74a9e7d7c95a2ab81df0b2d5bf1b1aca5136b1c329d85284d3),
correct MIME + Content-Disposition, SW never caches .apk.
app-version now customer 2.3/26 driver 2.3/27 + apkUrl.

Preserved: final6 encryption-at-rest (key still Ponnuvel-set), WAF,
Mini/Sedan/SUV categories, offline PWA/draft, UI. No live data/secrets
in package. NOT deployed by builder — deploy with backup branch +
data preservation, then phone-test login/booking/tabs/APK download.

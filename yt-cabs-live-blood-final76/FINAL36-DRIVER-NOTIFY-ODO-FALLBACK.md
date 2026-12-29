# Final36 driver notification + GPS/phone-off odometer fallback (26 Dec 2026)
Base: final35 (cumulative). NOT deployed by builder.

## Root cause: booking done, driver got NO notification
1. APK was WebView-only. Page called YTCabsApp.setDriverOnline but NO
   JavascriptInterface was ever registered -> call silently did nothing.
2. No native notification/foreground service (POST_NOTIFICATIONS was
   declared but unused). Backgrounded/screen-off: WebView JS timers
   pause -> 1.5 s poll stops, GPS goes stale (>30 s = ineligible for
   dispatch), and the offer expired/escalated after only 20 s.
3. Poll only ran in driver view; ring only started in drawDriver(),
   which is skipped while a driver form is busy.

## Fix A — booking -> driver APK instant
- Native DriverService (driver APK only): foreground service while
  ONLINE (visible ongoing notification), polls /api/driver/poll every
  5 s, sends GPS ~every 10 s (stays eligible, GPS odometer keeps
  running backgrounded), wake lock while online.
- Offer: HIGH-importance channel, alarm sound, vibration pattern,
  full-screen intent, re-rings every 10 s until accept/reject/gone.
  Tap opens Driver app to the offer modal (Accept/Reject).
- Real JS bridge YTCabsApp.setDriverOnline(on, token) /
  notifyOffer(id) / getInstallId(). Token app-private, HTTPS only to
  yt-cabs.islive.here; service stops on OFFLINE/logout/401.
- Offer window 20 s -> 60 s before escalating to next driver.
- Web: poll runs whenever driver logged in (any view / driver APK /
  online), rings immediately on poll (before refresh), api no-store,
  visibility/focus/pageshow + native onResume trigger instant poll.
- Eligibility rules unchanged (approved/online/fresh GPS/wallet>0/
  category/50 km, radius never shown). No eligible driver = customer
  "Cab not available at this location" as before.
- Limit (honest): no Firebase push. If driver force-stops the app,
  turns OFFLINE, denies notification/location permission, or phone
  is off/no internet, no alert can arrive. Some OEM battery savers
  may still kill the service; driver should allow background/
  unrestricted battery for YT Cabs Driver. Full-screen intent on
  Android 14+ may be restricted; heads-up + sound + vibration remain.

## Fix B — GPS accuracy low / phone off
- GPS km remains primary final price.
- Optional car odometer start at trip start (manual, NO photo,
  skippable, never blocks start) + optional start/end at End Trip.
- Odometer km used ONLY when GPS unreliable/missing/too-low vs route
  (fare would fall back to map km) and reading sane vs map km;
  fareKmSource="odometer", flagged for Admin, bill shows
  "Car odometer: X km". GPS reliable -> odometer ignored for fare.
- Fare/commission/offer rules unchanged: customer-only offer, full
  commission from Admin box.

## Version
APK v3.6/code40 driver+customer+admin, same signing cert,
app=3.6&v=final36, /api/app-version 3.6/40, cache final36,
chunks style 6 + app 17. Driver-only extra permissions:
FOREGROUND_SERVICE, FOREGROUND_SERVICE_LOCATION, WAKE_LOCK,
USE_FULL_SCREEN_INTENT (stripped from customer/admin APKs).
Preserve: final35 one customer card bottom, location fix, clear
speech, SOS, robot, security, single-view, zoom lock, fare rules.

## Tests
./test.sh ALL BLOOD CHECKS PASSED incl. new final36 test:
book -> driver poll sees offer instantly, still offered at +30 s,
accept/reached/start with optional odo, phone-off (no GPS points)
end with odoEnd -> fareKmSource odometer, 19.0 km, fare 570,
commission 29; GPS-reliable trip ignores odometer (gps, 2.0 km, 100).
JS syntax OK. APK signing v2+v3 + zipalign OK.

## Phone confirm after deploy
Driver ONLINE -> lock screen/background app -> customer books ->
alarm sound + vibration + notification within seconds, tap opens
offer; accept works. OFFLINE -> service notification gone, no ring.
Trip with GPS off + odometer start/end -> bill odometer km.

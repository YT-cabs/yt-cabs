# Final37 public-settings security
Removed from unauthenticated /api/public-settings: commissionPct, upiId,
sosPhone, whatsappPhone, rateUpto30/31to50/51to130/Above130, dropRate,
emptyRate. Kept: first5Fare, waitingPerHour, dropMinKm, emptyFreeKm,
offerPct, odometerEnabled, categories(name/enabled/first5), turnstile site key.
Estimate: emptyRate removed (emptyCharge total kept).
New auth endpoints: GET /api/driver/wallet-info (approved driver/Admin only;
customer/unapproved/no token rejected), GET /api/sos-contact (logged-in
customer/driver/Admin). Driver state UPI blank until approved.
Client: SOS fetches sos-contact (112 instant), wallet fetches wallet-info
if needed, no sos/wa in settings cache, empty per-km rate not displayed,
maxBookingRadiusKm removed from client defaults.
Admin settings/state unchanged (full fields, admin token only).
Help prompt already forbids commission/rates/UPI/radius/names — verified.
APK v3.7/code41, cache final37.

## Alert + cancel + navigation
Root cause no-alert: old APK (no bridge/service) + update banner bottom/dismissible/once.
Now: web banner top/no-dismiss/recheck 60s+resume, native banner top+resume recheck,
notification permission requested at ONLINE tap, service diagnostic line in driver view.
Root cause cancel ringing: stopAlert only in drawDriver (skipped form-busy/other view),
poll no-offer never stopped web/native, channel alarm tone uncontrolled.
Now: poll ring=false explicit, stopAllAlert in poll+refresh+offline/logout,
native controllable looping Ringtone+vibrate repeat, cancelOffer bridge,
silent yt_offer2 channel, cancel on service destroy/offline/401.
Navigation: OSRM steps, arrow/banner/text only NO voice, snapped cab+heading,
follow toggle, remaining/ETA, off-route >60m re-route, geo: Maps backup,
driver->pickup on Accept, ->drop on Start, customer cab snapped to route.

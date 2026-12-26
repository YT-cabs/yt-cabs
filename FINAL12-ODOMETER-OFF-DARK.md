# YT Cabs final12 — odometer OFF + black-and-white dark mode (26 Dec 2026)

Ponnuvel 05:05 IST: "இப்போதைக்கு odometer ஏ off செய்துவிடு check பண்ண வேண்டாம்"
05:06-05:07 IST: interface turns black at night and some words are not
visible; bring EVERYTHING into black-and-white properly (not force-white).

## Odometer OFF by default
- New Admin setting `odometerEnabled`, default OFF (absent = off).
  Admin → Settings checkbox "Odometer check — currently OFF" re-enables.
- Driver flow with OFF: accept → Reached → customer 4-digit start code →
  Start Trip → End Trip → bill. No odometer photo, no typed reading,
  no AI odometer verification, nothing blocks start/end.
- Backend: start/end ignore odometer fields and never call Gemini odo
  vision while off; `/api/driver/start-odo` is a no-op success (old
  clients safe); `/api/odometer-check` returns verdict "disabled".
  Fare = existing map-distance rules (booking km unchanged).
- With ON: previous behaviour restored (start-odo saves, photo AI check).
- Old bookings with odometer data still display (Admin odo AI lines kept).
- Help AI / fare text now say final fare by trip distance, no odo step.
- Health + public-settings expose `odometerEnabled:false` by default.

## Black-and-white both modes
- System dark/light automatic kept. Light: white bg, black words.
  Dark: black bg (#0b0b0c), white words, yellow accent stays.
- Final12 CSS audit block overrides every light patch that leaked into
  dark (fare-bar, pills, offer/thanks cards, daily-ad/festival,
  blocked-note, nested cards, stats, drawer/menu rows, admin rows/tabs,
  Help panel/messages, place suggest, inputs/selects/placeholder,
  bottom nav, header, map popups/attribution, footer links) and sets
  explicit light-mode colours. Offline page dark added; contact/privacy/
  terms/refund already had dark rules.
- Cache bumped to final12 / service-worker yt-cabs-final12.

## Tests
- Blood suite 45/45 (new: odometer off default, trip with no odo fields
  completes with bill km 65.1, odo-check disabled, Admin on/off persists
  through encode/decode, ON restores start-odo).
- Local HTTP E2E: register/book/accept/reached/start(pin only)/end(no
  odo) → completed, bill total generated; health/settings
  odometerEnabled:false.
- Offline tests passed; node --check app.js ok; chunks regenerated
  (5 style + 12 app).

## Admin bookings detail/bill/edit (05:08 IST)
Broken: Admin booking rows were not tappable (no detail view at all),
completed trips could not be opened, and there was no booking edit
endpoint; bill button only sat on the list card.
Fixed: every Admin booking card is tappable (+ "View detail" button)
opening a full detail screen (customer, driver, pickup/drop, status,
distance, booked/completed/cancelled times, rating, fare breakup,
commission, driver net, old odometer AI lines). Completed detail has
working Bill download and Edit form (pickup/drop/km/waiting/toll/
parking) via new Admin-only POST /api/admin/booking-update: fare
recalculates, commission difference settles in driver wallet exactly
once per edit, delete still refunds remaining commission once.
`waitingMin` added to bill JSON so waiting hours edit is exact.

## Driver GPS from online moment (05:09 IST)
Broken: GPS watch only started on the Go ONLINE tap and never resumed
if the driver was already online (app reopen/tab return), so GPS went
stale past the 120s dispatch freshness window and the driver vanished
from map/dispatch until a booking; no immediate first fix.
Fixed: Go ONLINE (and any state showing online/active, and tab return)
starts GPS before any booking: immediate high-accuracy
getCurrentPosition fix sent at once, watchPosition continuous
(maximumAge 0), sends throttled to movement >=15m or 4s, 10s heartbeat
resend so stationary drivers stay fresh inside the 120s window.
Clear Tamil error + GPS status line if location permission is off.
Customer/Admin already refresh every 5s, so the marker moves live.

## Tests (updated)
- Blood suite 46/46 (new Admin booking-update test: ongoing edit,
  non-admin 401, completed toll edit +100 total with wallet unchanged,
  km-down commission refund once, repeat edit no double refund, delete
  refunds remainder).
- Local HTTP E2E: driver GPS online before booking (fresh locAt),
  Admin sees online driver lat/lng, customer booking dispatched to him
  immediately, GPS move updates, trip completes odometer-off, Admin
  edit toll/parking updates bill total.

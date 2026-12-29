# Final31 SOS improve (26 Dec 2026)
Base: final30 (robot Help/welcome + final29 security preserved).
- Tap SOS (customer or driver, active trip): modal opens IMMEDIATELY with big
  tel:112 Police/Emergency button. No password, no confirm, no GPS wait.
- Background: GPS (max ~4s, fallback last/pickup location) + POST /api/sos;
  modal status updates sent/failed (failed -> call 112 advice).
- If Admin phone set (Admin settings sosPhone/whatsappPhone): WhatsApp
  location share, SMS location share, Call Admin buttons in SOS modal.
  If not set, only 112 + Admin server alert (set SOS phone in Admin).
- Server records sosAt/sosBy/sosLat/sosLng on booking; Admin state SOS list
  carries by/at/lat/lng (location admin-view only).
- Admin: NEW SOS while Admin open = loud repeating ring + vibration +
  modal (who/phone/trip/time, location map, call) until OK tapped.
  Old SOS on first open does not blast.
- APK v3.1/code35 driver+customer+admin, same signing cert, sms: scheme
  allowed in WebView, in-app update kept, app=3.1&v=final31.
  /api/app-version 3.1/35. Cache final31.
- Test: ./test.sh ALL BLOOD CHECKS PASSED incl. new final31 SOS test
  (401 no-login, records by/at/lat/lng, admin state, encode/decode).

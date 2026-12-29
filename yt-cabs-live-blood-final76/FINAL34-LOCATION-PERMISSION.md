# Final34 location permission ON but APK showed OFF (26 Dec 2026)
Base: final33. User: location permission ON in Settings, APK still shows off.
Root cause: race + no retry. Page asked GPS while Android permission dialog
was pending / before returning from Settings, got PERMISSION_DENIED (code 1)
once, and nothing retried; native also used exact-string origin check with
retain=false and never handled onRequestPermissionsResult/onResume.
Native (APK v3.4/code38 driver+customer+admin, same cert, app=3.4&v=final34):
- GeolocationPermissions.clearAll() on start (drop stale denied decision
  stored by older APK).
- Origin parsed (https + exact host allowlist, port/slash safe).
- Grant+retain only own origin AND Android fine OR coarse (approximate)
  permission granted; other origins denied.
- If permission not yet granted, callback held + runtime permission asked;
  onRequestPermissionsResult resolves held callbacks.
- onResume (return from Settings with Location ON) resolves held callbacks
  and fires window 'yt-location-granted' so page retries GPS at once.
Web:
- Driver gpsError code1: quiet auto-retry 1.5/3/5/8/12s with "checking
  permission" message; only after retries fail shows "permission is off".
- 'yt-location-granted' + permissions.query onchange + visibilitychange
  reset error and restart watch. Success clears error/retry. stopWatch
  clears retry.
- Customer getLocation retries twice quietly on code1 before blocked alert.
Version: /api/app-version 3.4/38. Cache final34, chunks style 6 + app 17.
Preserve: final33 clear speech, final32 customer card, final31 SOS, final30
robot/welcome, final29 security, single-view, online, zoom lock, fare rules.
Phone confirm: permission ON -> ONLINE -> GPS visible, no "off"; deny ->
after retries off message; Settings ON -> return -> auto GPS.

# Final26 driver online fix
Root cause: startWatch() set driverOnlineIntent=true then called stopWatch(), which set it false; every GPS callback then returned before /api/driver/location, so Go ONLINE never reached server.
Fix: clear old watch/heartbeat without clearing intent; new POST /api/driver/online sets online immediately on tap (optimistic UI), GPS then updates location/freshness. Offline unchanged.
APK v2.6/code30 same signing key, zoom locked (viewport + WebView), map pinch via Leaflet touch-action none.
Categories vertical Mini/Sedan/SUV, minimal name+seater, fare right, unpriced = Price not available.
Mobile audit CSS: overflow-x hidden, 44px buttons, safe-area bottom nav already, dark/light preserved.

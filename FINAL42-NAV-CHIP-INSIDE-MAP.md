# Final42 navigation chip inside map, compact, km+ETA always
User: after Accept arrow/km not showing; banner too big; must be
INSIDE map, compact small chip at map top, map mostly visible.
Root causes: banner was app-level fixed (z960, top64) outside map;
no-GPS/OSRM-fail left "Finding route" with no km, fallback ETA
dur=0 -> 1 min; sheet redraw skip could leave banner stale;
customer had ETA text in card only, no remaining km chip.
Fix:
- Driver chip appended INSIDE #map (absolute top:8px, z1000 in
  map), re-attached after map re-render; body-fixed only if no map.
- Compact: 26px arrow, 2 short lines, km+ETA one line, small
  follow/Maps buttons. No voice guidance.
- Immediate straight-line km (x1.3) + ETA (~30km/h) on Accept and
  on Start (drop), before OSRM; no GPS yet -> server offerDistKm/
  etaMin (pickup) or trip km (drop). OSRM fail fallback dur set.
- Banner updates from refreshDriver even if sheet redraw skipped;
  GPS updates via navOnGps; off-route re-route unchanged.
- Customer compact chip inside map top: cab remaining km + ETA
  to pickup, to drop after Start; removed on completion/hide.
APK v4.2/code46, app-version 4.2/46, cache final42.
Test: nav-test.js simulation pickup+drop+customer+OSRM-fail
inside-map compact PASSED; ./test.sh full suite.

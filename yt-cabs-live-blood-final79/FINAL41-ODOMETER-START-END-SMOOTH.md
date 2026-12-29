# Final41 car odometer START + END smooth, never stuck
User: Trip End-ல odometer-ல மாட்டிக்குது; wants odometer field at
trip START and END working smoothly, skip if cannot enter.

Root causes:
1. odometerEnabled ON path blocked Reached/Start/End: required
   odo > start + photo + AI verify (server ext_resp gate) — trap.
2. Start button disabled BEFORE pin validation -> wrong/empty pin
   left button disabled forever (stuck).
3. Optional path silently ignored invalid/end<=start, no clear msg.

Fix:
- Prominent 🚗 odometer box at Reached: big numeric start field,
  💾 Save start reading (server persists, status unchanged, no
  photo), Skip clears. Start Trip sends start reading too.
- Started view: saved start shown big, start+end big numeric
  fields, live "Odometer distance: X km" preview, big Trip End +
  big Skip (End without odometer).
- Validation Tamil clear: both-or-none, invalid, end<=start ->
  error + focus + Skip always available. Empty = GPS km alone.
- Server: photo/AI gate removed; GPS km primary always (old
  odometerEnabled km override removed); odo km fallback only if
  GPS unreliable + valid sane reading. Invalid odo sent anyway
  never rejects End. start-odo always optional save.
- Bill + trip-complete modal: start → end = odo km when entered.
- Admin checkbox relabelled optional/never blocks.

APK v4.1/code45 all three, same cert 9831554c…cff60c,
app-version 4.1/45, cache final41 (style6+app18), rebuilt
ytcabs-blood, no data.json.
Test: ./test.sh ALL BLOOD CHECKS PASSED incl final41 simulation:
odometerEnabled ON + save start 45230 -> start -> end 45249 =
19.0km fallback bill fields; skip/empty end completes; invalid
end<start end completes, not odometer fare. JS syntax OK,
APK zipalign OK.

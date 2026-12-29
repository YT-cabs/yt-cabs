# final9 — invalid login fix (NOT deployed by builder)

Root causes (reproduced locally with Node-shaped live data):
1. Node/Rust account ids are hex strings; Blood jnum() turned them into
   0/truncated. Login returned a token with id 0, then /api/me said
   "login required" — user sees invalid login. First Blood write also
   persisted id:0 for everyone.
2. Restored shells (passHash:"") could neither login nor re-register
   (409 already registered) — dead end. Node/Rust allowed reclaim.
3. Driver status:"approved"/vehicleNo/lat/lng ignored -> approved:false,
   vehicle empty.
4. Generic "invalid login" hid which case it was.

Fixes: deterministic stable numeric id mapping for hex ids (same mapping
for customerId/driverId/bookingId, origId preserved, duplicate/id:0
repair from phone); restored customer/driver reclaim via register with
same phone (driver back to pending, wallet kept); driver
status/vehicleNo/lat/lng/locAt decoded + encoded; distinct Tamil/English
login errors (not registered / set password / wrong password); password
trim fallback, blood1 phone-format variants, Admin trim; frontend trims
login inputs. Cache final9 / yt-cabs-final9.

Tests: Blood 41/41 (new final9 test), offline tests passed, local E2E
with Node-shaped data: customer +91 login 200, /api/me 200, driver
approved:true wallet kept, restored reclaim then login 200, Admin 200,
wrong password 401 distinct message. No data/secrets in package.
Deploy with backup branch + /data preservation, then phone-test
customer/driver/Admin login. If his account was a restored shell, he
must tap Create new account once with same phone to set password.

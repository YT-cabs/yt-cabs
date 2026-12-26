# Final23 — offline driver off every map instantly

Ponnuvel 26 Dec 2026: "Drivers offline போனதுக்கப்புறம் mapல cab இருக்கிற மாதிரி காட்டுது."

Root causes fixed:
1. `/api/driver/location` unconditionally set online=true — in-flight GPS/
   heartbeat/visibility-resume after OFFLINE tap resurrected the driver.
   Now: new client sends `online:true` only with driver intent; legacy
   no-flag sends within 20 s after OFFLINE (offlineAt) are ignored.
2. Fresh window was 120 s — stale cab showed up to 2 min. Now 30 s
   everywhere (dispatch, availability, Help count, maps); 10 s heartbeat
   keeps genuinely online drivers fresh.
3. Admin map refreshed every ~6 s. Now light `GET /api/admin/map-drivers`
   (server excludes offline/stale) polled every 1.5 s; marker + popup +
   focus cleared on first poll after offline (<=2 s). Customer lookup
   also every 1.5 s in all active statuses.
4. Cached cab/drv/me markers restored on map re-render. Now only
   pickup/drop restore; cab markers only from fresh server poll.
5. Logout never told server. Now logout = OFFLINE first, then clear token.
6. Booking JSON driver lat/lng/locAt now null unless online + fresh <=30 s
   (drv_json_at), so customer/Admin/driver maps get no offline location.
7. Driver client: intent flag stops all GPS sends at OFFLINE tap, own
   marker removed immediately; 20 s grace so Go ONLINE first-fix race
   does not kill the watch.

Tests: Blood test "final23 offline driver off every map instantly"
(online->map, stale31s->off, heartbeat->on, offline->empty, race GPS
no-flag->still empty, customer lookup lat null, Go ONLINE->back).
Full ./test.sh ALL BLOOD CHECKS PASSED; watchdog + offline tests passed;
live local HTTP E2E verified same flow. Cache final23, chunks 5+16.

Package includes built `ytcabs-blood` binary (Dockerfile COPYs it) so the
server fix actually deploys; rsync without --delete must copy it to repo
root. Deploy after final22, preserving Railway /data. Verify: driver
OFFLINE -> Admin map cab gone within ~2 s, /api/admin/map-drivers empty,
customer cab marker gone.

# Final24 — Admin delete trip/bill gone everywhere

Ponnuvel 26 Dec 2026: Admin-ல trip/bill delete பண்ணதுக்கு அப்புறமும் அது இருக்கு.

Root causes: soft-delete (status=deleted) rows were still returned by
/api/my-bookings, /api/admin/state bookings+sos, /api/driver/state
bookings[], and /api/lookup; /api/bill returned 409; client downloadBill
generated the bill from cached data on any /api/bill failure; customer
poll swallowed lookup 404 so the active trip stayed on the map.

Fixes:
1. Server excludes deleted from my-bookings, admin bookings/sos,
   driver bookings[] (done/cancelled already excluded). Revenue/trips
   already ended-only.
2. /api/bill and /api/lookup return 404 for deleted (customer/driver/Admin).
3. No resurrection: admin assign/restart-dispatch/booking-update,
   driver accept/reached/start/end, SOS all 404 on deleted.
4. Commission wallet refund exactly once (unchanged); deduction+refund
   history entries remain for wallet truth but deleted-trip entries are
   stripped of pickup/drop/code/fare/km and bookingId=0, refund labeled
   "Commission refund (booking deleted)".
5. Client: purgeDeletedBooking() on Admin delete (immediate local
   removal + redraw), defensive deleted-filter on every state ingestion,
   downloadBill aborts on 404 with Tamil alert (offline fallback kept),
   lookup/poll 404 clears active trip + yt_track + cab marker.

Tests: Blood test "final24 admin delete trip gone everywhere refund
once" (trip end -> visible -> delete -> my-bookings/admin/driver empty,
revenue 0, bill+lookup 404 all roles, assign/restart/edit/accept 404,
second delete wallet unchanged 500). Full ./test.sh ALL BLOOD CHECKS
PASSED; watchdog + offline tests passed; live local HTTP E2E verified.
Cache final24, chunks 5+16. Package includes rebuilt ytcabs-blood
binary; deploy preserving Railway /data, rsync without --delete must
copy binary to repo root. Verify: Admin delete completed trip ->
Admin/customer/driver lists empty, bill download gone.

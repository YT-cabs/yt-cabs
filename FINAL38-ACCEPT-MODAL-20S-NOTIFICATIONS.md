# Final38 Accept modal + 20s rule + driver notifications
ROOT CAUSE Accept missing: driverFormBusy() treated prefilled profile
inputs (name/phone/vehicle) as "busy" forever, so refreshDriver never
redrew and the in-box offer modal/Accept never appeared, while native
notification rang. Fix: only changed-from-default values are busy, AND
Accept/Reject overlay now lives on <body> (z9999), rendered directly
from /api/driver/poll (full offer details) and driver state regardless
of sub-view/form/map/nav. Big Accept/Reject, pickup/drop/km/fare,
20s countdown. Notification tap: intent extra offerId + ?offer= deep
link -> ytOpenOffer opens modal. Closed offer: toast + ring stop.
20s RULE (user): offer window exactly 20s/driver (revert 60s),
escalate nearest->next eligible (50km max, radius never shown),
previous ring stops (poll ring=false), new driver rings. No next
driver -> booking auto-cancel cancelReason=noDriver, customer sees
"Cab not available — booking cancelled", driver ring stops.
Notifications: Driver menu 🔔 அறிவிப்புகள் + unread badge.
Server-persisted per driver (driver extra notifs, own only):
offer/accepted/cancelled/expired/completed/commission/wallet
approved/rejected/admin wallet message. IST time, unread/read,
tap marks read (badge down, Android notification closes via
cancelOffer bridge, ring stops), opens offer/active trip if still
active. Mark all read. GET /api/driver/notifications,
POST /api/driver/notifications/read {id}|{all:true}.
APK v3.8/code42, cache final38 (style6+app18 chunks).
Tests: ./test.sh ALL BLOOD CHECKS PASSED incl final38 20s escalation
A->B at 21s, exhaustion auto-cancel, notifications own-only/read-all.

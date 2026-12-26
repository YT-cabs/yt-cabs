# YT Cabs final14 — professional bill, commission, GPS odometer, commission history, driver photo

Built from final13 (live). Cache bumped to final14, chunks regenerated.
Not deployed by builder.

## 1. Professional bill
- A4-style canvas invoice (1240 wide, dynamic height so nothing overlaps),
  black/yellow/white single colour, TAX INVOICE / BILL, bill no
  YT-INV-<id>, date/time IST, booking ID, customer name/phone, driver,
  vehicle number/model/type, pickup and drop listed separately, booked/
  completed times, distance + GPS odometer km + waiting minutes, fare
  breakup table (trip fare, waiting with minutes — shown even when free,
  empty travel, toll, parking, daily-offer discount), grand total band,
  amount in words (Indian numbering), payment mode/status, Tamil+English
  thank-you, business address/phone/website footer.
- Customer copy never shows commission/driver net. Driver/Admin copy has
  a separated commission section. Owner personal name never appears.

## 2. Commission (the owner 26 Dec 2026 07:04 IST)
- Daily offer is customer-only: discount reduces customer payable only.
- Commission = full % set in Admin commission box (default 5%, one
  decimal, 0–50), on onboard fare + waiting only; toll/parking/empty
  excluded; first 5 km no commission/no offer. Wallet auto-deduct at
  trip end; zero/negative blocks new orders.
- Bugs fixed: Admin commission box was ignored by backend (hardcoded
  5% minus offer); driver wallet history never showed commission
  deductions. Sedan rate boxes + empty rate/free-km boxes were also
  decorative — now persist and apply (defaults unchanged). Booking
  snapshots commission % and rate card, so Admin edit/delete settles
  consistently exactly once.
- Verified amounts: fare ₹570 at 7% → ₹40 deducted; at 5% → ₹29.
  4 km + 1 h waiting + toll ₹50 + parking ₹20 → total ₹270, commission
  ₹0. 20 km + 1 h + toll ₹50 → base ₹700, commission ₹35. 100 km + 2 h
  waiting (first hour free) + toll ₹100 + parking ₹50 → base ₹1,600,
  commission ₹80.

## 3. GPS odometer + waiting accuracy engine (on-server)
- "AI accuracy check" runs only on our server; location is never sent
  to external AI providers.
- Accumulates from Trip Start (after customer code) to End Trip only.
  Filters: accuracy radius > 50 m rejected; teleport (implied speed
  > 45 m/s over > 100 m) rejected; stationary jitter within
  max(8 m, accuracy, cap 25 m) adds no distance and does not move the
  anchor; gaps > 300 s re-anchor without inventing distance/waiting.
- Stationary detection: continuous still stretch ≥ 300 s counts as
  waiting (full stretch); short signal stops never charge. Final
  waiting minutes = max(driver-entered, GPS-derived). Existing waiting
  rules unchanged (Admin ₹/hour, first hour free only > 50 km Round
  Trip, Drop no free waiting); commission on fare + waiting.
- Live GPS km + trip timer + waiting minutes shown to driver, customer
  and Admin during trip. Bill shows GPS km and waiting minutes.
- Fare km: reliable GPS (≥ 5 accepted points, ≥ 300 m) within 40% of
  map route km sets fare distance. Large deviation is flagged in Admin
  (AI accuracy check line) and fare falls back to map km — trip/bill
  never blocks. No GPS → map km. Manual odometer still off by default.

## 4. Admin Commission History + edit
- Root cause: Admin tab read per-driver walletHistory the backend never
  sent. Now Admin state carries commissionHistory derived/backfilled
  from existing bookings + recharges, so past entries (e.g. ₹570 fare /
  ₹6 deduction) show without migration.
- Every commission deduction, refund (edit/delete/online-pay), wallet
  recharge and Admin adjustment with date/time IST, driver, booking,
  pickup/drop, fare, commission base × box %, amount, wallet balance
  after (reconstructed per driver). Totals Today/Yesterday/All,
  date filter, driver-name search, clear Tamil/English empty state.
- Admin-only Edit on each commission entry: prompt + confirm showing
  wallet difference; wallet settles difference exactly once per edit
  (same amount = no-op); history shows Edited marker + original amount;
  audit entry in Admin security log; non-admin rejected (401).
  Verified: ₹29 → ₹6 refunds ₹23, ₹6 → ₹29 deducts ₹23 once.
- Admin wallet adjustments are now recorded in history (were invisible).

## 5. Pickup / drop markers separate
- Customer, driver and Admin trip views: 🟢 Pickup point and 🏁 Drop/end
  point markers with permanent Tamil/English labels, route line between
  them, 🚕 cab live marker distinct, pickup/drop addresses listed
  separately below the map (Admin booking detail too, map shown there).

## 6. Driver + vehicle photo
- Root cause: /api/driver/profile-update was not a WAF image route, so
  the 64 KB payload limit rejected photo saves ("request too large").
  Now image route (2 MB). Register/profile/Admin photo picker
  (camera/gallery), client compress/resize (1280 px JPEG), preview
  thumbnail on pick, clear Tamil error for wrong type / too large /
  unreadable — never silent. Server validates data:image + size.
- Vehicle photo added end-to-end (register, driver profile, Admin edit,
  customer trip card). Blank photo/docs on save keeps old photo and doc
  images (docs merge; previously blank doc images wiped saved docs).
  Old drivers without photo show initial placeholder.

## Tests
- Blood suite 52/52 (final run) + full test.sh (build, demo, HTTP health/estimate,
  concurrency) — ALL BLOOD CHECKS PASSED.
- New tests: commission box 7%/5% ₹570 case, 4/20/100 km audit,
  wallet/Admin history, commission edit ₹6↔₹29 once, delete refund
  once, zero-wallet block, Sedan rate box, GPS noisy/teleport/
  poor-accuracy/stationary waiting, deviation flag + map fallback,
  driver/vehicle photo persistence + wrong-type rejection.
- Local HTTP E2E (demo data): 19 km, fare ₹570 + waiting ₹100, offer
  4% −₹27, toll/parking ₹70 → total ₹713, commission 5% of ₹670 = ₹34,
  wallet ₹500 → ₹466, history entries correct, photos saved.
- Sample customer bill rendered from that booking and inspected:
  total matches, no commission/driver net, no owner name, waiting row
  present. (Emoji/Tamil render natively on phone; sample PNG font
  lacks emoji glyphs.)

## 7. Fast dispatch + alert sound (07:14 IST)
- Root cause of delay: dist_km_x10 returned centi-km (metres/10 instead
  of /100), so the hidden 50 km dispatch gate behaved like ~5 km and
  farther drivers were never assigned. Fixed.
- Booking assigns nearest eligible driver in the same request
  (approved, online, fresh GPS ≤120 s, wallet > 0, category match,
  not on trip, within 50 km; radius 2→5→10→50 km evaluated instantly,
  customer never sees the rule). No accept in 20 s → next driver;
  Reject escalates immediately (trip not cancelled); none left →
  searching/waiting, assigned when a driver comes online/sends GPS.
  Reassignment recalculates empty km/charge, total, commission, net.
- Driver lightweight poll every 1.5 s (full state only on change +
  ~6 s safety); customer poll 1.5 s while searching/offered.
- Alert: loud repeating WebAudio multi-tone + vibration until
  accept/reject/timeout; audio unlocked on Go ONLINE tap and any tap
  (silent buffer for iOS/WebView, resume-retry). Customer gets a short
  assigned chime + vibration. NO sound-test button (the owner 07:15).

## 8. Driver Trip History (07:16 IST)
- Today/Yesterday/This week/All, earnings summary (trips, km, fare,
  commission, net, cancelled), search pickup/drop/customer/code,
  status filter, newest first; each trip date/time IST, separate
  pickup/drop, km + GPS km, fare/waiting/toll/parking/offer,
  commission, net, rating. Tap → detail with route map markers,
  bill download. Statement CSV + print/PDF for selected period.
  Backfills from existing bookings, no migration.

## 9. Mini/Sedan/SUV fare cards (07:18 IST)
- Booking shows three cards with seats (4/4/6), fare for the entered
  distance incl. offer, availability/ETA when pickup known; selecting
  changes fare + booking category. /api/estimate returns categories[].
- Mini/SUV rates only from Admin settings the owner enters; not entered
  → card disabled, "Rate not set yet", fare null — never invented.
  Sedan rates unchanged. Test-only rates verified 19 km:
  Mini ₹475 / Sedan ₹570 / SUV ₹760 (test DB only, not live prices).

## 10. Admin Commission page redesign (07:20 IST)
- Commission menu is now its own detailed interface: prominent
  commission % box at top with Save (partial settings save, confirm
  dialog, live example fare ₹570 × % = deduction, Tamil explanation
  offer customer-only / first 5 km none / fare+waiting base),
  totals Today/Yesterday/This week/All + total recharge + wallet
  balances total, period chips, type chips
  (All/Commission/Refund/Recharge/Adjustment), date filter, search
  driver/trip/place, filtered total, per-driver summary cards
  (photo/initial, vehicle, commission, trips, recharge, wallet
  balance, no-orders pill; tap filters to that driver), history list
  with Edit, recharge requests with approve/reject, wallet balances
  with adjust, old commission due. Single-colour yellow/black/white
  glass, dark = black/white, light = white/black. Typing in the %
  box/search is protected from the 6 s Admin refresh redraw.

## 11. All sides consistent (07:19 IST)
- Customer: professional bill (no commission), pickup/drop markers,
  GPS km/waiting live, assigned chime, category fare cards.
- Driver: professional bill with commission section, full box-%
  commission, GPS odometer/waiting, pickup/drop markers, photo +
  vehicle photo, fast offer + alert sound, Trip History/statement.
- Admin: professional bill with commission section, commission page
  redesign + history edit, GPS/deviation in booking detail,
  pickup/drop/cab markers, driver photo edit, dispatch assign/restart.

## 12. Customer My Trips / profile / trip-end clean home (07:22 IST)
- Booking home stays clean: trip history is NOT open on the main page
  or in the menu. Menu shows options only — "🚖 My Trips / என்
  பயணங்கள்" and "👤 Edit profile" — tapping opens that panel inside
  the drawer (Back returns to options).
- My Trips: past trips with status, separate pickup/drop, date/time
  IST, code, km, total, rating, driver name (no phone); detail modal,
  bill download, Rebook (fills pickup/drop + fare). Active trip shows
  View Cab; completed/cancelled shows detail/bill/rebook only —
  NO View Cab, NO call button, NO driver phone anywhere customer-side
  after completion/cancellation. Driver history likewise hides
  customer phone after completion; call remains during active trip.
- Customer profile edit (new /api/customer/profile-update, own login
  only): name, photo (camera/gallery, compress, preview), email,
  saved places Home/Work (tap fills pickup), password change with
  current password (min 6). Phone cannot be changed by customer
  (409 — verification/Admin only; Admin customer edit unchanged).
  Persists in customer extra, survives encode/decode; /api/me returns
  profile. Blood test covers edit/persist/phone-reject/bad-email/
  password rules.
- After End Trip: customer sees thank-you + rating + bill once, then
  returns to clean booking home — completed trip no longer stays as
  active/"your cab" (yt_track cleared, cab marker removed); it lives
  only in My Trips. Cancel does the same. Driver end already returns
  to online home via state refresh (active cleared).

## 13. Offline drivers off the map (07:23 IST)
- Only online drivers with fresh GPS (≤120 s, same rule as dispatch)
  get a map marker. Admin map/drivers: offline or stale-GPS driver
  marker removed on the next refresh (≤6 s), focused driver going
  offline clears focus, leaving map tabs clears driver markers,
  tapping an offline/stale driver shows a notice instead of a marker.
- Customer active-trip cab marker likewise only while driver is
  online with fresh GPS; offline/stale removes the cab marker and
  shows a plain note. Completed/cancelled already removes it.

## 14. Car-shaped markers + point dots (07:25 IST)
- Driver markers are top-view SVG cars by category on customer,
  driver (own car) and Admin maps: Mini small hatchback (34×46),
  Sedan longer sedan (38×56), SUV bigger boxy SUV with roof rails
  (44×58); yellow/black/white, headlights up. Rotates to GPS heading
  when the phone provides it, otherwise to movement bearing (≥12 m).
  Tap popup labels category (+ vehicle no. customer/Admin).
- Pickup = green round point dot, Drop/destination = red round point
  dot with permanent Pickup/Drop labels. Flag icon removed everywhere
  (lists use 🔴 for drop).

## 15. APK v2.5
- public/downloads/yt-cabs-driver.apk and yt-cabs-customer.apk replaced
  with v2.5 (plain WebView, no Compose, version 2.5/code 29, same
  signing key; 26,102 bytes each). /api/app-version returns 2.5/29
  for both. Driver tab download card says v2.5.
- Local HTTP E2E after all changes: booking request 9 ms with driver
  already offered in the response, driver poll 9 ms showing the offer;
  accept→reached→customer code→start→end completed, 19 km fare ₹570,
  4% offer −₹23 customer-only, total ₹547, commission ₹29, wallet
  ₹500→₹471; customer profile edit saved, phone change rejected 409.

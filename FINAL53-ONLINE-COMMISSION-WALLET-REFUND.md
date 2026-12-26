# Final53 — online commission not double-charged (26 Dec 2026)

- Bug (the owner): drivers already keep money in wallet. Trip end deducts
  commission from wallet before customer pays; online split also took
  commission (fare - commission - 2.5% gateway = driver net, 7.5% total
  at 5% commission) — commission was taken twice.
- Fix: when customer online payment succeeds (verify or webhook), the
  trip-end wallet commission is refunded to the driver wallet exactly
  once (booking flag; duplicate verify/webhook/repair sweep cannot
  refund twice). Cash trip: commission stays wallet-deducted.
  Failed/abandoned online payment: wallet deduction stays.
- Example ₹1000, 5%: wallet ₹500 -> ₹450 at trip end -> back to ₹500 on
  online pay; driver net/payoutPending ₹925 (₹50 commission + ₹25
  gateway). First 5 km ₹100 online: net ₹97.50, wallet unchanged.
- Already-paid online trips from before final53 are repaired once by the
  Muse AI repair sweep on the next request.
- Admin/Driver show commissionVia online-split vs wallet; wallet +
  commission history show the online wallet-refund entry; Admin
  commission totals still count online-split commission as earned.
  Customer bill/booking unchanged (no commission/via shown).
- Commission edit / booking update / bill-check correction / delete
  after online payment never touch wallet again (payout sync only).
- Cache yt-cabs-final53, assets ?v=final53, app 4.9/code53 same APKs,
  waiting ₹70, round trip up+down, no offer, no public contact.

# Final52 — Razorpay fee from driver (26 Dec 2026, the owner approved)

- Customer online payment: driver net = fare − commission − Razorpay fee.
- Simple rule: gateway charge 2.5% flat from driver; total deduction =
  Admin commission % + 2.5% (5% commission -> 7.5% total). Actual Razorpay
  fee stored for Admin info; deduction rises only if actual fee exceeds 2.5%.
- Example ₹1000, commission 5% ₹50, gateway ₹25, driver net ₹925.
- First 5 km ₹100, no commission, gateway ₹2.50 from driver, net ₹97.50.
- Admin + Driver payout breakup: fare, commission, gateway fee, driver net,
  payoutPending (paise fields stored too). Customer bill unchanged.
- Route transfer amount (paise) = fare − commission − fee when Route enabled.
  Route NOT enabled in code/env. Without Route payoutPending = driver net.
- Commission wallet-deducted once only; no double commission.
- Cache yt-cabs-final52, app 4.9/code53, waiting ₹70, round trip up+down,
  no offer, no public contact.

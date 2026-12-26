# Final45 wallet recharge interface (from final44, NOT deployed)
Owner said website interface not created properly, especially recharge wallet.
Audit found: balance/recharge/history as 3 plain stacked cards, balance shrunk
by driver-section override, recharge mixed Razorpay + GPay/PhonePe/Paytm + QR
(broken-image when UPI not loaded) + screenshot + txn ID all at once, two
competing big buttons, no chip selected state, amount lost on redraw, alert-only
validation, no loading/disable state.
Fix: one clear path — yellow-glass balance hero with status pill, Step 1 amount
(chips 200/500/1000/2000 with selected state + big ₹ input, draft kept across
redraw), Step 2 Pay online primary (Razorpay), UPI+screenshot folded into
"Other way" details (open path when Razorpay off), QR hidden until UPI loaded,
inline message + focus on missing amount, buttons disable while processing,
recharge status rows. Single-colour yellow glass, dark-mode pair, 360px safe.
All views checked: focus-visible outlines, disabled state, img max-width added;
no fare/commission/offer/waiting ₹70/data/privacy/flow change. Contact details
stay removed publicly; Razorpay verify/webhook unchanged.
APK 4.5/code49 all three, same debug signing. Cache final45.
Patterns applied (public Rapido/Uber conventions, no copied assets): one
primary CTA per screen, balance/status hero with pill, numbered steps,
quick-amount chips, secondary method folded away, big tap targets (48-58px),
bottom-sheet style cards, inline validation instead of alert-only.
All-view arrangement audit (booking/driver/admin, Rapido/Uber pattern):
booking = map + route box + category + one Book CTA; driver = online toggle
hero, menu sections one-at-a-time with Back, wallet now hero>amount>pay>history;
admin = tabs, stat cards, lists. Clutter removed in wallet (secondary UPI
folded, one primary CTA, status pill, steps). No option removed.

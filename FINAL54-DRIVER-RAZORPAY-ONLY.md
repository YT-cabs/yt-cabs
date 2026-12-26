# Final54 — Driver wallet Razorpay only

Ponnuvel: driver wallet recharge now has Razorpay payment option; the old manual UPI option below it (UPI ID/QR/apps, screenshot, transaction ID submit) is not needed.

- Driver Wallet UI: amount + "Pay online & credit instantly" (Razorpay UPI/card) only. Manual UPI form/buttons/text removed.
- If Razorpay is disabled, driver sees "online payment not available, try again shortly" — no manual fallback.
- Help/offline support text: wallet recharge by online payment, credits automatically (no screenshot/txn).
- Driver payload/wallet-info no longer sends the UPI ID to drivers. Admin settings/records unchanged.
- Backend manual-recharge endpoint, Admin approval and old recharge history records kept intact (not driver-facing).
- Unchanged: customer payment, 7.5% online split (5% commission + 2.5% gateway), cash wallet commission, waiting ₹70, Round Trip up+down, no offer, no public contact.
- Cache yt-cabs-final54, assets ?v=final54, app 4.9/code53, same APKs.

## Dark/light system theme fix
What was wrong: many layered CSS generations conflicted — later white card/button/header rules leaked into dark mode and dark text could sit on dark surfaces; theme relied only on media queries scattered through the file.
Fix: final authoritative theme block (last in style.css) with light/dark variables and component overrides for header/nav/cards/sheets/inputs/buttons/pills/place suggestions/support/drawer/footer/map overlays/Leaflet controls; inline script sets data-theme from prefers-color-scheme and updates live on system change without reload; media-query fallback if JS off. Uber white/black/yellow kept.
Contrast checked: light ink/card 19.67, muted/card 7.21; dark ink/card 17.01, muted/card 10.1; yellow/black 11.58 — all ≥4.5.

## Map layer order fix
What was wrong: Esri labels were in Leaflet shadowPane (z500), above the route overlayPane (z400), so road/place labels drew over the yellow route line; nav line and route line shared one pane (redraw order decided which covered which); cab marker could cover pickup/drop; in-map chips sat at z1000, level with Leaflet controls.
Fix: satellite tilePane 200 < labelsPane 350 < route overlay 400 < navPane 450 < markers 600 (pickup/drop zIndexOffset 1000, cab/me 900) < tooltips 650 < popups 700; labels/nav panes pointer-events none so markers stay clickable; nav/customer chips z1100 inside map (customer chip click-through), still below header/nav 900-page stacking, support 1200, drawer 1500, modal 1600. Booking sheet (600) overlaps map bottom by design, below header/support/modal.

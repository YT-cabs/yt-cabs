# Final44 Razorpay fixes (from final43iface4, NOT deployed yet)
1. Wallet verify: frontend sends rechargeId; verify returns rechargeId+amount+balance.
2. Verify binding: driver/customer login required; recharge owner+stored order_id+gateway checked; customer payment booking-owner+stored order+amount==trip total checked. Signature still HMAC order|payment. Webhook unchanged (signed, idempotent).
3. Checkout amount: order responses amount/amountPaise in paise, amountRupees, currency INR, description; frontend uses amountPaise||amount, currency||INR.
4. Driver bank UI: driver state sends customerOnlinePayEnabled + payout{linked,bankLast4,ifsc}; bank-link accepts beneficiaryName (or name), email, enforces tncAccepted when sent; returns payout object; bank name/IFSC/email preserved across redraw (account number never preserved/stored, only last4+IFSC).
5. Customer pay-online: booking JSON onlinePayment{status,method,amount,onlinePayAvailable}; available only Razorpay+Route enabled, trip ended, driver bank linked, unpaid. Paid status from payments table.
APK 4.4/code48 all three, same debug signing (update continuity). Cache final44.
Rules/data unchanged: fare/commission/offer/waiting ₹70/wallet cash flow untouched. Razorpay still env-gated; customer split needs RAZORPAY_ROUTE_ENABLED + keys + webhook secret.

Contact-details removal (26 Dec 2026, owner instruction): address/phone/email removed from contact/privacy/terms/refund/offline pages, index JSON-LD, offline Help replies, daily-ad WhatsApp share link (generic share), and Help AI prompt (must not give them; direct to Help). Small Contact link/page kept with Help direction only. Authenticated SOS (/api/sos-contact) and bill rules unchanged.

# Final21 — Bill Check AI
- Ponnuvel: bill சரிபார்ப்பதற்கு ஒரு AI set பண்ணு.
- Server-side bill verification (own server, no external data sharing) runs
  before bill generation/download (/api/bill), at trip end, after Admin
  booking edit, and read-only for all ended bookings in Admin state.
- Checks: fare math vs rate rules, offer customer-only (never reduces
  commission), full Admin-box commission % (booking snapshot; Admin
  commission-edit respected), start/end time present + order, vehicle
  number, customer copy has no commission/driverNet/address/phone/email/
  personal name, template single-language + logo + small car + exact footer
  ("YT Cabs தேர்ந்தெடுத்ததற்கு நன்றி" / "Thank you for choosing YT Cabs").
- Customer bill payload now omits commission/driverNet server-side
  (driver/Admin copies keep them) — previously only hidden in UI.
- Safe money mismatch auto-corrects from booking data, wallet settled by
  difference exactly once, logged as bill_check_corrected in Admin
  security events; other issues logged once as bill_check_issue.
- Non-critical issues never block a customer bill.
- Admin Security tab: Bill Check AI card (checked/pass/notes/corrected +
  issue list). downloadBill calls /api/bill with template claim first and
  uses corrected values; failure never blocks download.
- Tests: final21 bill check ai pass correct privacy admin.

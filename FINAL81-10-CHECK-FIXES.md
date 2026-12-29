# Final81 — 10 production check fixes

1. Password reset (Admin-assisted): POST /api/password-reset-request
   {role, phone, newPassword} stores only a scrypt hash pending Admin
   verification; uniform response (no account enumeration), dummy hash
   timing, second request cannot overwrite pending, expires 7 days.
   Admin approves/rejects in Admin page (passwordResets list,
   /api/admin/password-reset-decide); approval activates hash + tokVer
   bump (old sessions dead), rejection wipes hash. No OTP, no SMS/email
   infra, nothing sent externally. Forgot-password buttons in customer
   and driver login.
3. Container non-root: entry chowns /data then setpriv drops to
   uid/gid 10001 before exec; server never runs as root.
7. Load test (local only): 200 health requests, 20 concurrent,
   200/200 ok, ~0.97s total.
9. CI gate: .github/workflows/ci.yml (added at deploy; unpack excludes
   .github) — JS syntax, chunk manifest, binary health/version/.env
   smoke on every push/PR. Free GitHub Actions.
10. Uptime alert: free scheduled check reports in Tamil if site down
    (Muse cron, outside package).

Owner action still pending (never in chat): DATA_ENCRYPTION_KEY
passphrase (20+ chars) and Turnstile keys in Railway; Razorpay Route
activation + real test payment external.

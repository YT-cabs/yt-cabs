# YT Cabs final69

Fixes final68 deep-check High1-5 + Medium. Cache yt-cabs-final69, app 4.9/code53, APKs unchanged.
- Recovery: salvaged DB persisted before originals moved; persist-fail keeps originals in place; zero-salvage fail-closed; fresh boot with rescue/corrupt files fail-closed (never empty serve).
- Help filter both sides: strip-span bypass closed (temperate strip, percent on unstripped), Tanglish/Tamil radius/commission, miles/paise units, free first ride, Tamil offer, wrong waiting/first5, comma slab list, pwd, owner/address/email spoken; legit fare/refusal passes.
- My Trips comment-swallowed deleted-filter + payConfirmingReconcile restored.
- Driver GPS heartbeat freshness (<30s fix only, stale marked offline).
- Phantom driverId:0 stays 0; tombstone cap no longer drops customer/driver/booking; salvage wallet reconciled.
- Login/payment/SW guards: buttons disabled pending, SW reload deferred mid-payment, payment-confirming account-bound, Go Online failure no GPS, End Trip double-submit, Admin cache no passwords, toasts cleared logout.
- Package: .dockerignore case-variant secret exclusions, test.sh non-mutating gate, stale SHA256SUMS always fatal, APK signer cert pinned, loader drift check.
- JSON exponent numbers honoured.
Rules: no offer, first5 Rs100 no commission incl waiting, waiting Rs70 pro-rata first-hour-free only Round>50, slabs 30/20/15/13, Drop Rs14>50, commission Admin% fare+waiting excl toll/parking/empty, gateway 2.5% fare+waiting, Rs1000@5% driver Rs925.

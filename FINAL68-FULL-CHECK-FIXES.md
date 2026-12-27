# YT Cabs final68

Fixes final67 deep-check High1-4 + Medium. Cache yt-cabs-final68, app 4.9/code53, APKs unchanged.
- Session-generation guard on every async handler (Go Online, End Trip, bill, payout, rating, Allow-Location, all audited awaits); account-bound/purged caches (recent places, help, driver, track).
- Map respects user zoom/pan (recenter to follow), nav banner clear of zoom control, maxNativeZoom 18, consecutive tile-error fallback, embed Leaflet retry + live re-point + Retry button.
- Scheduled booking: no driver-now gate, empty computed at dispatch/accept, reject returns to waiting pending.
- Admin text-only edit preserves money; money edit recomputes consistently.
- Sparse-GPS fraud combo caps unproven legs, toll held, Admin review flags.
- SOS/WhatsApp phone gated (Admin/approved/verified/active booking only).
- Help paraphrases both sides (per-cent, fraction, Tamil commission, wrong waiting/first5, radius, owner reverse, rate sequence, less-than-usual, ninety-five split, deduct share, half usual, keycap phone, PAN, 9-digit bank).
- Packaged minimal .dockerignore whitelist (!public/ re-inclusion) with Go filepath.Match validation in test.sh.
Rules: no offer, first5 Rs100 no commission incl waiting, waiting Rs70 pro-rata first-hour-free only Round>50, slabs 30/20/15/13, Drop Rs14>50, commission Admin% fare+waiting excl toll/parking/empty, gateway 2.5% fare+waiting, Rs1000@5% driver Rs925.

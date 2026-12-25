# YT Cabs — Blood live cutover (Ponnuvel approved 25 Dec 2026: "data copy பண்ணி வச்சு உள்ள live பண்ணிரு")

Package: Blood binary (`ytcabs-blood`, ~735 KB) + `public/` frontend (same as live,
incl. svelte.html/contact) + Dockerfile (curl for Gemini/Groq/maps/Razorpay HTTPS) +
railway.json (Docker builder, healthcheck `/api/health`).
Server: `ytcabs-blood serve ${PORT:-8080} ${DATA_FILE:-/data/data.json}`, PUBLIC_DIR=/app/public.
Env used (already on Railway service, do NOT print values): ADMIN_PASSWORD, SESSION_SECRET,
DATA_FILE=/data/data.json, GEMINI_API_KEY, GROQ_API_KEY. Razorpay vars absent = disabled (503),
health `razorpayEnabled:false, customerOnlinePayEnabled:false` — correct until approval/keys.

## BEFORE deploy — backup 2 copies + counts (mandatory)
On the existing Railway service yt-cabs (project noble-inspiration), same /data volume:
1. Copy 1 on volume: `cp /data/data.json /data/data.json.pre-blood-2026-12-25`
2. Copy 2 outside Railway: download/copy the same file out (e.g. Railway shell cat > local
   backup, or volume file download) to `yt-cabs-data-backup-pre-blood-2026-12-25.json`.
   Verify both copies same byte size + sha256 as /data/data.json.
3. Record counts BEFORE: customers, drivers, bookings, recharges (from Admin/data.json).
   Note: pre-Rust backup `/data/data.json.pre-rust-2026-12-25` (24,146 bytes) already exists.
4. Keep the current Rust deployment intact for rollback (do not delete it).

## Deploy
- Upload package contents to GitHub YT-cabs/yt-cabs root (Dockerfile, railway.json,
  ytcabs-blood binary, public/, ytcabs/ source, CUTOVER-BLOOD.md).
  KEEP server.js/package.json and Rust files (Cargo.toml/src) in repo for rollback.
- Clear any custom dashboard Start Command (it overrode Dockerfile in the Rust cutover).
- Deploy same Railway service + same /data volume. No new volume, no data wipe.

## Verify (all must pass, else rollback)
- `https://yt-cabs.islive.here/api/health` → `{"ok":true,"engine":"blood",...}` ai/groq true.
- `/`, `/svelte.html`, `/contact.html` → 200.
- Counts AFTER == counts BEFORE (customers/drivers/bookings/recharges).
- Customer + driver + Admin login works (scrypt + session v2 compatible).
- Estimate: first 5 km ₹100; 100 km with day offer correct (25 Dec 2% → ₹1,470).
- Booking gate: no eligible driver → only "Cab not available at this location".
- Help AI replies, no commission/50 km leak. Wallet balance unchanged.
- Watch health every second for a while (watch-http.sh); note any BUG.

## Rollback (if health/counts/login fail)
- Railway → service yt-cabs → Deployments → redeploy previous Rust deployment
  (same /data volume). If data was altered, restore from
  `/data/data.json.pre-blood-2026-12-25` first, then redeploy Rust.
- Verify health back to `engine:"rust"` and counts match BEFORE.

## Honest risks (told to Ponnuvel)
- Blood 0.0.23 pre-alpha, crypto/TLS unaudited; HTTPS via system curl (keys briefly in argv).
- API subset vs Rust: no bills PDF/device stats/security guard/scheduled bookings/profile
  edit; Admin data shapes differ. Unknown data.json fields are preserved.
- AI/Razorpay untested with real keys/photos/test payment; external AI call pauses loop 6–30 s.

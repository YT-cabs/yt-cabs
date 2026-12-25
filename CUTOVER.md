# YT Cabs LIVE cutover — Rust backend + Svelte (owner approved 25 Dec 2026)
Package: Rust backend, current frontend (with Leaflet map) at /, Svelte same-origin at /svelte.html (no CORS, API relative). Svelte NOT main index yet: map gap.
## Before deploy (browser, Railway project noble-inspiration / service yt-cabs)
1. BACKUP: Railway volume /data/data.json — download/copy 2 copies (one off Railway), record customers/drivers/bookings counts. Do NOT proceed without backup.
2. Check Variables NAMES only (never reveal values): ADMIN_PASSWORD must exist (Rust has no default; if missing Ponnuvel sets it himself), SESSION_SECRET (same = remembered logins survive), GEMINI_API_KEY, GROQ_API_KEY, DATA_FILE=/data/data.json. Razorpay vars stay absent/disabled.
3. Test service first if Railway plan allows a 2nd service: deploy this package with a COPY of backup data, verify /api/health engine=rust, /, /svelte.html, login, booking flow, counts match.
4. Live: upload package files to GitHub YT-cabs/yt-cabs root (Cargo.toml, Cargo.lock, src/main.rs, public/* incl svelte.html+assets, Dockerfile, railway.json, .dockerignore; keep APKs + server.js/package.json in repo for rollback — railway.json forces DOCKERFILE builder). Same /data volume attached. Deploy.
5. Verify https://yt-cabs.islive.here/api/health = engine rust, aiConfigured+groqConfigured true, persistentData true; / and /svelte.html 200; counts unchanged; phone test booking/driver/admin.
## Rollback
Redeploy previous Node deployment (Railway deployment history) on same /data volume; data format shared. Restore backup only if data damaged. Rust writes /data/data.json.pre-rust.bak on first start.
## Not included
Blood prototype (still building, separate). Razorpay stays disabled. Waiting charge live setting (70) preserved from data.json settings.

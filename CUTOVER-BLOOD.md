# YT Cabs — Blood live cutover (Ponnuvel approved 25 Dec 2026: "data copy பண்ணி வச்சு உள்ள live பண்ணிரு")

Package: Blood binary (`ytcabs-blood`, ~735 KB) + `public/` frontend (same as live,
incl. svelte.html/contact) + Dockerfile (curl for Gemini/Groq/OpenRouter/Cerebras/Mistral/HuggingFace/Cloudflare/Cohere/Together/Turnstile/maps/Razorpay HTTPS) +
railway.json (Docker builder, healthcheck `/api/health`).
Server: `ytcabs-blood serve ${PORT:-8080} ${DATA_FILE:-/data/data.json}`, PUBLIC_DIR=/app/public.
Env used (already on Railway service, do NOT print values): ADMIN_PASSWORD, SESSION_SECRET,
DATA_FILE=/data/data.json, GEMINI_API_KEY, GROQ_API_KEY. Optional text backups: OPENROUTER_API_KEY (default openrouter/free, override OPENROUTER_MODEL), CEREBRAS_API_KEY (default gpt-oss-120b, override CEREBRAS_MODEL), MISTRAL_API_KEY (final4; default mistral-small-latest, override MISTRAL_MODEL) and HF_TOKEN or HUGGINGFACE_API_KEY (final4; Hugging Face Inference Providers router, default openai/gpt-oss-120b:cheapest, override HF_MODEL/HUGGINGFACE_MODEL); absent keys = those providers disabled (no call made), CLOUDFLARE_API_TOKEN (or CF_API_TOKEN) + CLOUDFLARE_ACCOUNT_ID (or CF_ACCOUNT_ID), both required or Cloudflare stays disabled (final4; Workers AI OpenAI-compatible endpoint, default model @cf/meta/llama-3.3-70b-instruct-fp8-fast, override CLOUDFLARE_MODEL/CF_MODEL; free allocation 10,000 Neurons/day checked 25 Dec 2026, over cap on Workers Free requests fail and fall through); COHERE_API_KEY (final4; OpenAI-compatibility endpoint, default model command-a-03-2025, override COHERE_MODEL; WARNING Cohere trial keys are evaluation/non-commercial only, 1,000 calls/month checked 25 Dec 2026 — do NOT put a trial key on live YT Cabs, production needs a Cohere production key/plan with Ponnuvel's approval); TOGETHER_API_KEY (final4; default model meta-llama/Llama-3.3-70B-Instruct-Turbo-Free, override TOGETHER_MODEL; sources conflicted 25 Dec 2026 on free endpoint/trial credit vs prepaid-only — verify in account, never add credits without Ponnuvel's approval); fallback order Gemini -> Groq -> OpenRouter -> Cerebras -> Mistral -> HuggingFace -> Cloudflare -> Cohere -> Together for Help/daily-ad text only (vision stays Gemini). WARNING checked 25 Dec 2026: Mistral free mode may include no API usage and Hugging Face free accounts may have no inference credits, so a key alone may return 402/empty and simply fall through — do not add payment/credits without Ponnuvel's explicit approval. Razorpay vars absent = disabled (503),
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
- `https://yt-cabs.islive.here/api/health` → `{"ok":true,"engine":"blood",...}` ai true; groq/openRouter/cerebras/mistral/huggingFace/cloudflare/cohere/together/turnstile flags. Turnstile (final4, optional bot check on customer/driver/Admin login+register): set BOTH TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY (CF_ prefixed aliases also read) in Railway to enable; either absent = fully disabled and login works exactly as before, no widget shown. Site key is public (served via /api/public-settings only when enabled); secret stays server-side, verified via Cloudflare siteverify before the auth handler runs, fail-closed when enabled. Domain must be allowed in the Cloudflare Turnstile widget settings or verification will fail match which optional keys are set.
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

## final5 offline fallback (25 Dec 2026)
- PWA: public/sw.js precaches shell + versioned chunks (?v=final5, 5 style +
  12 app), network-first navigation with cached index/offline.html fallback,
  cache-first versioned chunks. /api/ is NEVER cached. Manifest has
  192/512 icons (public/icons/) so the site is installable.
- Offline help: fixed Tamil/English rules + saved answers on the phone only
  (questions with phone-like numbers/password/OTP are never cached). The 9 AI
  providers still need internet — no fake offline AI claim; replies say so.
- Cached customer-safe settings + today's daily ad only (stale offer/ad from
  a previous IST day is dropped; no rates/commission/UPI cached).
- Booking draft: pickup/drop/when/trip type/coords saved on the phone when
  typed or when Book fails with no internet, restored with a clear
  "not booked yet" note, cleared on real booking. NEVER auto-sent on
  reconnect: /api/book has no idempotency key (auto-retry could double-book)
  and fare/offer/cab availability change while offline. Customer taps Book
  again when online.
- Offline fare: only the known first-5-km ₹100 is shown; otherwise
  "internet needed to see the fare".
- Tests: node offline-test.js (OFFLINE TESTS PASSED), node --check app.js +
  sw.js, chunk byte-match, local temp-data server: /, /sw.js, /offline.html,
  /manifest.json, icons, c-app-11, health 200 with correct Content-Types;
  register-customer 200 (Turnstile absent = disabled). Blood toolchain not
  on this machine, so ./test.sh blood check/test/build not re-run for final5;
  backend binary/source unchanged from final4.

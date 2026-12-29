# YT Cabs final6 — encryption, in-app firewall, vehicle categories
Built 25 Dec 2026. NOT deployed by this build. No live data/keys touched.

## Honest limits (read first)
- True end-to-end encryption is IMPOSSIBLE for bookings/Admin/AI: the server
  must read pickup/drop/phone to assign a driver, show Admin, and call AI.
  What final6 does: encrypt in transit (HTTPS) + encrypt at rest (data file).
- Blood 0.0.23 crypto is pre-alpha/unaudited. Construction uses only the
  vector-tested SHA-256/HMAC/scrypt already in the codebase, independently
  decrypt-verified with Python. It protects a stolen volume/backup file.
  It does NOT protect against a compromised server/Railway account, because
  the key lives in Railway env next to the data.
- External Cloudflare firewall/WAF still needs the owner's own domain +
  Cloudflare account. It cannot protect the free islive.here subdomain.
  The in-app WAF below is the strongest layer possible on the subdomain;
  it cannot stop a volumetric DDoS that saturates Railway itself.

## In transit (website + apps)
- Website: HTTPS via Railway/IsLive (TLS at edge; container HTTP is private).
  Every response now sends HSTS (1 year), nosniff, X-Frame-Options
  SAMEORIGIN, Referrer-Policy same-origin, Permissions-Policy
  (geolocation/camera/microphone self only), API Cache-Control no-store.
  No CSP yet: map tiles + inline chunk loader need a tested policy first.
- Server -> AI/maps/Razorpay: HTTPS via curl with CA verification.
- Apps (customer+driver, native v2.3 + WebView wrapper): usesCleartextTraffic
  =false, network_security_config cleartext=false + system trust anchors only
  (user-installed CA cannot intercept), SITE_URL https://yt-cabs.islive.here/,
  WebView SSL error = cancel (never bypass), WebView host allowlist
  (yt-cabs.islive.here + railway fallback), geolocation only own origin,
  update download HTTPS-only incl. redirect hops (no downgrade).
- Certificate pinning: assessed, NOT added. Railway/IsLive certs rotate and
  the owner does not control the CA/key; a leaf/SPKI pin would break the apps
  on renewal. Revisit only with own domain + stable CA, with backup pin.

## At rest (data file)
- Set Railway variable DATA_ENCRYPTION_KEY (long random, 64 hex chars;
  the owner enters it himself, never in chat). Absent = final5 plaintext
  behaviour (atomic writes + .bak still apply).
- Whole data.json encrypted: scrypt KDF -> domain-separated HMAC subkeys ->
  HMAC-SHA256-CTR + encrypt-then-MAC tag, fresh /dev/urandom nonce per write,
  JSON envelope {"ytcabsEncrypted":1,...}. Covers names/phones/password
  hashes/bookings/GPS/wallet/bank last4+IFSC/session tokens/documents.
- Migration: plaintext file + key at startup -> one-time
  data.json.pre-encryption.bak (PLAINTEXT rollback copy, delete after phone
  verification), then encrypted file; rotating data.json.bak is encrypted.
- Writes: tmp -> read-back decrypt-verify -> mv to .bak -> mv into place,
  persisted BEFORE the HTTP response. Crash cannot half-write the file.
- Fail closed: encrypted file + missing/wrong key = refuse to serve, file
  untouched (never start empty over real data). .bak recovery attempted.
- Rollback: restore pre-encryption.bak as data.json + deploy final5, OR
  DATA_ENCRYPTION_KEY=... ./ytcabs-blood decrypt-file data.json plain.json
  (encrypt-file also available). Losing the key = data unrecoverable;
  keep a copy of the key outside Railway (e.g. password manager/paper).
- Health: dataEncryptionConfigured / dataEncryptedAtRest flags (no values).

## In-app WAF/firewall (before routing, in-memory, restart clears blocks)
No-customer-lockout design: generous CGNAT-safe limits, short scoped blocks.
- Login brute force: 10 fails/10min per IP+account -> 5min cooldown for that
  IP+account only (Admin 15min); correct login from another IP always works;
  success clears counters. 60 fails/10min per IP -> IP cooldown.
- Rate limits: API 600/min/IP, auth 120/10min/IP, register 30/hour/IP,
  AI/support 60/min/IP, search/route/estimate 240/min/IP, booking 60/10min
  per token, device-ping 180/min/IP.
- Probes/scanners: .env/.git/wp-admin/.php/../%2e paths and sqlmap/nikto/
  nmap/masscan/zgrab/hydra UAs -> 403. Methods: GET/POST only (405).
- Payload: auth/register/support 16KB, other API 64KB, photo routes 2MB.
- Injection patterns (narrow, text routes only): <script, javascript:,
  union select, drop table, ' or 1=1, ../ -> 403. Tamil text unaffected.
- Admin alerts: waf_* events + IP blocks in Admin Security panel (deduped
  10min, capped 200); unblock via Admin security-unblock {blockId, ip}.
- Turnstile bot check remains available when both keys + domain are set.
- X-Forwarded-For used only for rate limiting, never for authentication.

## Vehicle categories Mini / Sedan / SUV
- Sedan = current live card (first5 Rs.100, 30/20/15/13, drop 14, waiting
  Admin setting). Mini/SUV: separate Admin rate-card inputs (first5, slabs,
  drop, waiting) in Admin Settings; DISABLED until the owner enters a
  complete card (all > 0). No invented Mini/SUV prices.
- Customer sees only enabled categories in booking selector; estimate/book
  take vehicleCategory; dispatch matches driver carType category only
  (wrong category never assigned; no match = "Cab not available...").
- Offer % + 5% commission + waiting/empty/toll rules per category as Sedan.
  Booking snapshots the rate card; later Admin changes don't alter booked
  fares/bills. Public settings expose only category name/enabled/first5.

## Deploy checklist (parent/the owner, not done here)
1. The owner adds DATA_ENCRYPTION_KEY in Railway himself (64 hex random),
   keeps an offline copy. 2. Backup branch + data copy. 3. Deploy final6
   preserving backend/config/rollback. 4. Verify health flags true, login
   customer/driver/Admin on phone, booking, offline draft, category
   selector shows Sedan only until Mini/SUV rates entered. 5. Delete
   data.json.pre-encryption.bak on volume after verification. 6. Install
   native v2.3 APKs; AABs are for Play upload once developer account exists.

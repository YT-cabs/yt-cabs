# Final80 — Security audit + 12-stage firewall + 12 local AI Guards

Audit verdict: no hacking/backdoor code found. No hidden admin, no
eval/dynamic code, no obfuscated blobs, no unknown external URLs, no
hardcoded live secrets (env only; test fixtures only in tests), no SQL.
Legitimate external calls only: Razorpay, maps (OSM/Nominatim/Photon/
OSRM/ArcGIS/Google Maps frame), Leaflet CDN fallback (vendored first),
Turnstile (only when keys set), AI workers (Gemini/Groq/Mistral/
HuggingFace/Cloudflare + configured-only OpenRouter/Cerebras/Cohere/
Together). Secrets never in curl argv (0600 tmpfiles).

Pipeline order: Stage 1 -> AI 1 -> Stage 2 -> AI 2 -> ... ->
Stage 12 -> AI 12. Each stage blocks+logs independently
(defence-in-depth); each AI Guard is local smart scoring in our own
code — free, offline, no personal data to any external AI, not paid
external AIs.

Stages: 1 headers/CSP/HSTS/COOP, 2 method allowlist, 3 path/dotfile/
traversal, 4 payload size, 5 content-type JSON-only, 6 rate limit
per IP/route, 7 login brute-force lockout, 8 scanner/bot signatures,
9 injection patterns, 10 CORS/origin allowlist, 11 upload type/size/
magic-byte checks, 12 audit log + auto temporary IP block + Admin
Attack Alert banner.

Also: Turnstile captcha ready (activates only with owner keys in
Railway; without keys login works normally), DATA_ENCRYPTION_KEY
support verified (owner adds 20+ char passphrase himself in Railway,
never in chat; losing it = data unrecoverable), automatic backup =
5 rotating generations + daily snapshot, 7 days retained, heal-safe.

Known pending (owner action / known): encryption passphrase not set,
Turnstile keys not set, APK debug signing (release signing pending),
container runs root until /data ownership migration, Leaflet CDN
fallback has no SRI (vendored copy is primary), CSP allows
unsafe-inline for the inline loader.

Cloudflare free WAF/CDN needs own domain — not available on the
current Railway subdomain; in-app firewall above is the equivalent.

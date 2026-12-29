# final59 full-check fixes (deep check round)

Cache `yt-cabs-final59`, assets `?v=final59`, chunks 7 style / 21 app
with length+SHA-256 manifest. APKs unchanged this round (daily 9am
batch), hash-pinned in `test.sh`:

- customer `ba4236c70c8685500ce4017a9928f7e382ac9eac251ca4c675c360f3483070c0`
- driver   `27106b2d711981bbdb22f4d35e24de9221008c87ac0ff4d11ac1d9b86ecaed4c`
- admin    `427d304cbb02c681a4b5133dbc81077e0af0458ce84a09a9d7b0a95b80b91686`

Owner rule: tests every time, regression per fixed bug, no deferral
unless proven impossible. Lint baseline final59: **22 warning /
66 advice, 0 error** (`test.sh` caps at 22/66; `LINT_STRICT=1` makes
any finding fatal).

> ## ⚠️ DEPLOY WARNING — non-root `/data` chown (read before deploy)
>
> The image now runs as non-root `ytcabs` **uid/gid 10001**. The
> existing Railway `/data` volume was created by the old root image
> and may be **root-owned**: if uid 10001 cannot write
> `/data/data.json`, the server reports `"persistent":false`, the
> Docker HEALTHCHECK fails (it greps `"persistent":true` **and**
> `"version":"final59"`), and **data will not survive a restart**.
> Before calling the deploy done: verify health shows
> `persistent:true` under the new image; if not, chown the volume
> once (`chown -R 10001:10001 /data` via Railway shell, or the
> platform equivalent), restart, and re-verify `persistent:true`
> plus record counts before/after. Do not "fix" this by reverting
> to root.

Preserved rules: first5 ₹100, slabs 30/20/15/13 on all km, Drop
₹14/km >50 km, waiting ₹70/hour (first hour free >50 km), Round
up+down, no offer, no public contact/owner name, Admin% + 2.5%
online split (₹1,000 → ₹925 driver), wallet refund once,
Razorpay-only recharge UPI-first, Mini/SUV unpriced until the owner
enters rates, 50 km gate hidden, start code customer-only.

## Deep-check findings + fixes — backend

- **H1 data integrity:** strict whole-document JSON + top-level
  schema validation on load/install; partial/corrupt plaintext
  fails closed, never decodes into a half-DB.
- **H2 cost/DoS:** driver-document validation (image hashes) runs
  at write/approval; frequent paths use cached verdict + cached
  min-expiry only. Help-AI output filter blocks percent/commission
  synonyms, slab rates and phone leaks (incl. Tamil patterns).
- **H3/M6 privacy:** bookings/maps/lists/state payloads carry
  driver metadata only — no document images; full docs fetched on
  demand per driver (Admin). Every authenticated 401 fully cleans
  up the session.
- **H4 external budget:** budget counted in worst-case *seconds*
  of blocking external work per kind (text 3+2 s, vision 6+4 s),
  not call count.
- **H5 sessions:** weak session secret never validates v2 tokens;
  legacy rows stamped with expiry once (+30 d) and pruned; token
  payload carries no name/phone (M7); 90-day session aligned
  client/server.
- **H6 payments durability:** Razorpay intent row is durable
  *before* the gateway call; full-DB clone/rollback only where
  money is at stake.
- **H7 WAF:** expiry uses real time, never 0; expired entries
  always dropped.
- **H8 trip integrity:** GPS-vs-odometer deviation >20% flags an
  outlier; toll/parking above ₹300 needs a receipt flag; waiting
  capped by observed time.
- **M1 money exactness:** driver deduction is *exactly* Admin% +
  2.5%; any actual gateway fee above the flat 2.5% is company
  cost. Confirming ids + idempotency keys persist across reloads.
- **M2/M3/M4 orders:** pending orders with an order id expire
  after 24 h; a late payment on an expired order still credits; a
  paid order with no matching pending row is kept as a
  review/refund record, never dropped; gateway result must match
  the pending intent row.
- **M5 trust boundary:** unauthenticated reports live in an
  untrusted bucket; unauth ping never blanks a known device
  identity and never resurrects offline/unapproved drivers.
- **M8 claims:** a claim does not disable a live driver; claim
  expiry restores the pre-claim state.
- **M9/M15 account security:** any sensitive change bumps tokVer
  (other sessions die, fresh token issued); legacy password hashes
  upgrade to scrypt on login; Admin lockout counter on top of
  WAF IP+account limits; password salt keyed by boot entropy.
- **M10 post-payment:** commission edits after an online payment
  create a review record — paid commission is never silently
  rewritten. Indian-mobile validation/normalisation for Admin
  SOS/WhatsApp numbers, validated atomically before save.
- **M11 categories/fares:** a category is enabled only with
  first5 > 0 and every slab sane; unpriced Mini/SUV never expose
  `first5Fare:0`; Sedan always present/enabled as fallback; Drop
  finishing ≤50 km reprices as Round + flag.
- **M12 web security:** narrowed CSP; cookie-auth API calls
  require the custom header (CSRF guard); dead unauthenticated
  endpoint retired behind Admin auth; duplicate query keys —
  first value wins.
- **M13 health:** `/api/health` is O(1) and non-mutating (repair
  runs on Admin state, throttled to 30 s); health reports
  `version:"final59"` and `persistent` from the last persist.
- **M14** terms acceptance requires explicit `true` only.
- **Secrets out of argv:** provider keys / Basic auth / bank
  details no longer appear in curl argv — headers/body go via a
  0600 tmpfile config, unlinked after the call.
- **Misc:** saved places schema-validated (≤10 label/address);
  WebP uploads must carry the WEBP FourCC; notifications kept
  whole, newest first; Admin can rotate a start code
  (customer-only visibility preserved); AI chain continues on
  empty from every provider.

### Known boot-hang finding (gate added; parent confirms fix)

Boot entropy must not be read as "read `/dev/urandom` to EOF" —
that never returns and the server never listens. `test.sh` now has
a **serve-boot smoke**: single attempt, hard 10 s deadline,
`/api/health` must answer `version:"final59"` +
`persistent:true`, no retries to mask a hang. _Parent: confirm the
bounded-entropy fix is in the shipped binary and the smoke passes
(see Tests)._

## Deep-check findings + fixes — frontend / PWA

- **Loader integrity:** every chunk and the single-file fallback
  validated by byte length + SHA-256 *before* caching/executing;
  no unvalidated direct `app.js` fallback; timeout stays armed
  until the body is fully read; style-chunk failure is visible,
  never a silent unstyled page; no reload mid-payment/booking.
- **Service worker:** staging cache + atomic promote; invalid
  navigation responses rejected; manifest covers chunks, app.js,
  style.css, bug-ai.js, icons, policy pages, offline.html,
  manifest.json (index.html excluded — it embeds the manifest,
  its hash would be circular; SW structure-checks it instead).
- **Auth storage:** web is cookie-only (bearer discarded, probe
  `/api/me` even without a local flag); APK role wins over
  `?mode=`; `yt_app_mode` trusted only in APK context; shared
  per-role logout cleanup; 401 cleanup complete.
- **Stale-fare invalidation:** central clear on typing/place
  change/settings arrival; old fare never stays on screen; OSRM
  fallback distance labelled approximate.
- **Public surface:** public-settings whitelist enforced on
  receipt (no SOS/WhatsApp/offer/commission/rates); instant-home
  whitelist only; Help replies re-filtered, personal questions
  never cached; error messages filtered too.
- **Watchdog:** never auto-re-tap/re-submit after reload (double
  booking/payment risk); stale-code reload only on explicit
  version/chunk mismatch evidence; APK/geo/maps/external taps
  never repeated; tap scope excludes polling churn.
- **UI:** system dark/light theme followed live; fixed page zoom
  (map pinch-zoom still works); numeric coercion on every server
  number interpolated into HTML; Leaflet labels escaped;
  language whitelist ta|en; bill canvas measured from actual
  wrapped lines; Sedan first-5km price before any estimate;
  manual-UPI path removed entirely (Razorpay only).

## Package fixes (this round)

- `test.sh` is the full gate, env-isolated (`env -i`, mktemp
  HOME/TMPDIR/data, per-run generated admin password/session
  secret, never printed): SHA256SUMS pre-rebuild verify (below),
  blood check/test/lint (22/66 cap), build-to-temp then move,
  **secret/owner-name/owner-plate scan** (patterns assembled from
  char codes — no owner name/plate literal in the script; hits
  report file+label only; APKs excluded, pinned instead),
  **serve-boot smoke** (10 s, above), node --check incl.
  concatenated chunks + loader template, `make-chunks.py --check`,
  offline + watchdog + nav suites, **APK SHA-256 pins** (above),
  live server with health asserting `version:"final59"` +
  `persistent:true`, page/APK served-hash and concurrency checks.
- **SHA256SUMS:** verified *before* the rebuild, all entries
  except `ytcabs-blood` (which `test.sh` rebuilds; the binary's
  packaged hash is verified by `sha256sum -c SHA256SUMS` after the
  final build with no rebuild in between), and re-verified after
  the run to prove no packaged file changed. Absence is a note
  normally, **fatal with `PACKAGING=1`**.
- `Dockerfile`: non-root uid 10001, HEALTHCHECK greps
  `"persistent":true` and `"version":"final59"` (not just HTTP
  200), exec-form CMD (sh wrapper only expands `$PORT`/`$DATA_FILE`
  into argv, then `exec`s — server is PID 1).
- `.dockerignore`: every exclusion also has a `**/` variant
  (root-only patterns would let nested docs/tests/env files into
  the image). `.gitignore` covers local artefacts; deploy
  artefacts stay tracked.
- `make-chunks.py`: `--version` parameter (default final59),
  `--check` read-only verification, inputs validated in memory
  before any write, temp-file + `os.replace`, stale chunks deleted
  only after replacements land; manifest covers bug-ai/icons/
  policy/offline/manifest as well as chunks.
- Docs: owner personal name stripped from all `*.md`; no
  plate/phone/email in docs. `loader-template.js` re-synced from
  the live loader. `watchdog-test.js` gained noRepeatHref,
  sanitize and classify/label edge cases.

## SHA256SUMS + build-info (parent generates at packaging time)

After the final `make-chunks.py` + final binary build, from the
package root; regenerate after **any** later file change:

```sh
{ sha256sum ytcabs-blood Dockerfile railway.json make-chunks.py test.sh
  find public -type f | LC_ALL=C sort | xargs sha256sum
} > SHA256SUMS
PACKAGING=1 ./test.sh        # absence of SHA256SUMS is fatal here
sha256sum -c SHA256SUMS      # incl. binary; if the test rebuild
                             # changed the binary, regenerate sums
                             # + build-info and re-verify (no rebuild)
{
  echo "version: final59"
  echo "built: $(TZ=Asia/Kolkata date '+%Y-%m-%d %H:%M %Z')"
  echo "binary: $(wc -c < ytcabs-blood) bytes sha256=$(sha256sum ytcabs-blood | cut -d' ' -f1)"
  echo "chunks: style=$(ls public/c-style-*.css | wc -l) app=$(ls public/c-app-*.js | wc -l)"
  sha256sum public/downloads/*.apk
} > build-info.txt
cat build-info.txt
```

## Tests (_parent fills real counts before deploy_)

- blood test: 99/99 passed; blood check: ok
- blood lint: 22 warning / 66 advice / 0 error (baseline cap 22/66)
- offline-test.js: PASSED (86 final58 + 81 final59 + 60 deep regressions)
- watchdog-test.js: PASSED; nav-test.js: PASSED
- make-chunks.py --check --version final59: OK (7 style / 22 app chunks, shell 43, manifest 41)
- secret/name/plate scan: ok; serve-boot smoke (<10 s): ok, version final59, persistent:true
- APK pins verified: yes (served == file == pin); SHA256SUMS generated + sha256sum -c verified
- full `./test.sh`: ALL BLOOD CHECKS PASSED (lint 0 error, 8 warning, 66 advice)

## Deploy verification (_parent completes_)

- ⚠️ `/data` ownership: health `persistent:true` under uid 10001
  confirmed / chown done if needed (see warning at top): __
- backup record counts before/after: __
- health flags (version final59, persistent, razorpay, online
  pay): __
- page + APK served-hash checks, login/estimate sanity: __
- rollback point kept: __

## Deferred (only if proven impossible, with reason)

- CSP `unsafe-inline` (inline loader/onclick/chunk script) —
  documented interim; frame-ancestors via server header.
- No SRI hash on Leaflet (loaded from 3 CDNs; a single hash would
  break fallback).
- _Parent: anything else, with proof._

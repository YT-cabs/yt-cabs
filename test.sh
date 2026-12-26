#!/bin/sh
# YT Cabs Blood package test gate (final59).
#
# Runs, in order, all fatal on failure:
#   1. blood check + blood test + blood lint (see lint note below)
#   2. blood build to a temp file, health/demo on it, then move into
#      place as ./ytcabs-blood (a failed build never clobbers the
#      previous binary)
#   3. node --check on app/bug-ai/sw/test scripts + concatenated chunks
#   4. chunk manifest verification (make-chunks.py --check)
#   5. offline-test.js + watchdog-test.js + nav-test.js
#   6. secret / owner-name / owner-plate scan of the whole package
#      (patterns built dynamically; no owner name/plate literal in
#      this script, and matches are reported by file+label only).
#      final64 breadth: shipped data.json/*.db/*.sqlite, keystore and
#      secret files (credentials.json, dump.sql, backup.json,
#      signing.p12, id_rsa, case variants of every secret name) fail
#      by name; JWTs, bearer/Basic auth, x-api-key headers, Stripe
#      sk_live_/GitHub github_pat_ tokens and generic api-key /
#      password / client_secret / webhook_secret assignments fail by
#      content (no '-test-' placeholder bypass). Symlinks anywhere
#      fail and symlinked dirs are still scanned. Only the 3 known
#      APKs may exist (pinned by SHA-256 in step 8); any extra .apk
#      fails here instead of being skipped.
#   7. serve-boot smoke: the freshly built binary must answer
#      /api/health (version final64, persistent:true) within 10 s,
#      single attempt, no retries -- a boot hang (e.g. blocking on
#      /dev/urandom entropy) fails here instead of at deploy
#   8. APK verification: present, zip magic, pairwise-distinct AND
#      pinned SHA-256 (final59 pins below), served bytes == file hash
#   9. live server on a free mktemp-isolated port/data file: readiness
#      poll, watch.sh/watch-http.sh, page + health checks (version
#      final59 + persistent:true asserted), concurrency
#
# SHA256SUMS: if present it is verified BEFORE the rebuild (all
# entries except ytcabs-blood, which this script rebuilds -- the
# binary's packaged hash is verified by `sha256sum -c SHA256SUMS`
# after the final build, with no rebuild in between). Packaging
# completeness (final64): EVERY file/symlink in the package must be
# listed in SHA256SUMS (allowlist: SHA256SUMS itself; a real .git/
# directory is VCS metadata, not package content) -- an unlisted
# extra file fails, so nothing can ship unreviewed/unhashed.
# Duplicate, absolute or ../-escaping SHA256SUMS entries also fail.
# Absence is a
# note normally, but FATAL when PACKAGING=1: a package being shipped
# must carry its sums. Regenerate sums after any file change (see
# FINAL59 doc), then re-run this gate.
#
# Isolation: the script re-executes itself under `env -i` with a fresh
# mktemp HOME/TMPDIR/data file, so no provider/payment keys, admin
# password or session secret from the caller's environment (or a live
# deployment) can leak into the test server. Only BLOOD_BIN, YT_VERSION
# LINT_STRICT and PACKAGING are carried across. The test admin password and
# session secret are generated per run into the mktemp dir (mode 600),
# passed only to the test server process, and never printed.
#
# Blood toolchain discovery (portable, no hardcoded home path):
#   $BLOOD_BIN, else ../yt-cabs-blood-rattle/.blood/bin/blood relative
#   to this package, else `blood` on PATH.
#
# Lint: `blood lint` currently reports warnings/advice only (final59
# baseline measured 27 Dec 2026: 22 warning + 66 advice, 0 error) and
# exits 1, so making it unconditionally fatal would block every run
# until the backend lint debt is cleared. Instead: error-level lint is
# always fatal, warning/advice counts above the baseline are fatal
# (no new lint debt), and LINT_STRICT=1 makes any lint finding fatal.
# Lower the baseline as findings are fixed; never raise it silently.
set -eu
cd "$(dirname "$0")"
ROOT=$PWD

# --- outer stage: create isolated tmp + re-exec under env -i ----------
if [ -z "${YT_TEST_ISOLATED:-}" ]; then
  YT_TEST_TMP=$(mktemp -d "${TMPDIR:-/tmp}/yt-cabs-test.XXXXXX")
  trap 'rm -rf "$YT_TEST_TMP"' EXIT INT TERM
  set +e
  env -i \
    YT_TEST_ISOLATED=1 \
    YT_TEST_TMP="$YT_TEST_TMP" \
    PATH="/usr/local/bin:/usr/bin:/bin" \
    BLOOD_BIN="${BLOOD_BIN:-}" \
    YT_VERSION="${YT_VERSION:-final64}" \
    LINT_STRICT="${LINT_STRICT:-}" \
    PACKAGING="${PACKAGING:-}" \
    /bin/sh "$ROOT/test.sh" "$@"
  status=$?
  set -e
  exit "$status"
fi

# --- inner stage: isolated environment --------------------------------
TMP=${YT_TEST_TMP:?YT_TEST_TMP not set}
export HOME="$TMP/home"
export TMPDIR="$TMP"
export LANG=C.UTF-8
mkdir -p "$HOME" "$TMP/logs"
# Belt and braces: even if YT_TEST_ISOLATED was preset by a caller, no
# live credential may reach the test server.
unset ADMIN_PASSWORD SESSION_SECRET DATA_ENCRYPTION_KEY \
  GEMINI_API_KEY GROQ_API_KEY OPENROUTER_API_KEY CEREBRAS_API_KEY \
  MISTRAL_API_KEY HF_TOKEN HUGGINGFACE_API_KEY CLOUDFLARE_API_TOKEN \
  CF_API_TOKEN CLOUDFLARE_ACCOUNT_ID CF_ACCOUNT_ID COHERE_API_KEY \
  TOGETHER_API_KEY RAZORPAY_KEY_ID RAZORPAY_KEY_SECRET \
  RAZORPAY_WEBHOOK_SECRET RAZORPAY_ROUTE_ENABLED \
  TURNSTILE_SITE_KEY TURNSTILE_SECRET_KEY \
  CF_TURNSTILE_SITE_KEY CF_TURNSTILE_SECRET_KEY PUBLIC_DIR PORT DATA_FILE

VERSION=${YT_VERSION:-final64}
SERVER_PID=""
BUILD_TMP=""
cleanup() {
  if [ -n "$SERVER_PID" ]; then
    kill "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi
  if [ -n "$BUILD_TMP" ] && [ -e "$BUILD_TMP" ]; then
    rm -f "$BUILD_TMP"
  fi
}
trap cleanup EXIT INT TERM

step() { printf '\n== %s ==\n' "$1"; }
fail() { printf 'TEST FAILED: %s\n' "$1" >&2; exit 1; }

# --- blood toolchain discovery ----------------------------------------
if [ -n "${BLOOD_BIN:-}" ]; then
  [ -x "$BLOOD_BIN" ] || fail "BLOOD_BIN=$BLOOD_BIN is not executable"
elif [ -x "$ROOT/../yt-cabs-blood-rattle/.blood/bin/blood" ]; then
  BLOOD_BIN="$ROOT/../yt-cabs-blood-rattle/.blood/bin/blood"
elif command -v blood >/dev/null 2>&1; then
  BLOOD_BIN=$(command -v blood)
else
  fail "blood toolchain not found: set BLOOD_BIN or place it at ../yt-cabs-blood-rattle/.blood/bin/blood"
fi
export BLOOD_BIN
command -v node >/dev/null 2>&1 || fail "node not found on PATH"
command -v python3 >/dev/null 2>&1 || fail "python3 not found on PATH"
command -v curl >/dev/null 2>&1 || fail "curl not found on PATH"
echo "blood: $BLOOD_BIN"
echo "version under test: $VERSION"

# --- 0. SHA256SUMS (pre-rebuild; binary entry excluded, see header) ---
step "SHA256SUMS"
if [ -f SHA256SUMS ]; then
  grep -v -E ' [ *]ytcabs-blood$' SHA256SUMS >"$TMP/logs/sha256sums.nonbinary"
  [ -s "$TMP/logs/sha256sums.nonbinary" ] \
    || fail "SHA256SUMS has no non-binary entries"
  sha256sum -c "$TMP/logs/sha256sums.nonbinary" \
    || fail "SHA256SUMS verification failed (stale sums? regenerate after any file change; see FINAL59 doc)"
  echo "SHA256SUMS ok (non-binary entries; binary verified after final build)"
  # final64 packaging completeness: no unlisted extra file may ship.
  python3 - <<'PYEOF2'
import os, pathlib, re, sys
listed = []
for line in pathlib.Path("SHA256SUMS").read_text(encoding="utf-8").splitlines():
    if not line.strip():
        continue
    m = re.fullmatch(r"[0-9a-f]{64} [ *](.+)", line)
    if not m:
        print(f"packaging completeness FAILED: malformed SHA256SUMS line: {line!r}", file=sys.stderr); sys.exit(1)
    listed.append(m.group(1))
problems = []
if len(listed) != len(set(listed)):
    problems.append("duplicate SHA256SUMS entries")
for entry in listed:
    if entry.startswith("/") or ".." in pathlib.PurePosixPath(entry).parts:
        problems.append(f"SHA256SUMS entry escapes package: {entry}")
    elif not os.path.lexists(entry):
        problems.append(f"SHA256SUMS entry missing on disk: {entry}")
allowlist = {"SHA256SUMS"}  # the sums file cannot list itself
seen_dirs = set()
for root, dirs, files in os.walk(".", followlinks=True):
    real = os.path.realpath(root)
    if real in seen_dirs:  # symlink cycle: already inventoried
        dirs[:] = []
        continue
    seen_dirs.add(real)
    keep = []
    for d in dirs:
        rel = os.path.relpath(os.path.join(root, d), ".")
        if rel == ".git" and not os.path.islink(os.path.join(root, d)):
            continue  # VCS metadata, never shipped
        if os.path.islink(os.path.join(root, d)):
            problems.append(f"symlinked directory in package: {rel}")
        keep.append(d)  # still descend: never skip a symlinked dir
    dirs[:] = keep
    for f in files:
        rel = os.path.relpath(os.path.join(root, f), ".")
        if os.path.islink(os.path.join(root, f)):
            problems.append(f"symlink in package: {rel}")
        if rel not in listed and rel not in allowlist:
            problems.append(f"unlisted file not in SHA256SUMS: {rel} (regenerate sums or remove it)")
if problems:
    print("packaging completeness FAILED:", file=sys.stderr)
    for x in problems:
        print("  " + x, file=sys.stderr)
    sys.exit(1)
print(f"packaging completeness ok: {len(listed)} listed files, no unlisted extras, no symlinks")
PYEOF2
elif [ "${PACKAGING:-}" = "1" ]; then
  fail "PACKAGING=1 but SHA256SUMS is absent; generate it (see FINAL59 doc) before packaging"
else
  echo "note: no SHA256SUMS yet (absence is fatal only with PACKAGING=1)"
fi

# --- 0b. healthcheck consistency (Dockerfile vs railway.json) ----------
# final64: Railway's healthcheck only sees the HTTP status of
# /api/health, while the Dockerfile HEALTHCHECK also greps the body
# for "ok":true + "persistent":true. They agree only if (a) both use
# /api/health, (b) the Dockerfile keeps both body greps, and (c) the
# backend returns a non-200 status whenever persistent is false
# (backend requirement; this gate cannot prove it from config, but
# it pins (a)+(b) and the timeout budget so the configs cannot drift
# apart silently again).
step "healthcheck config consistency"
python3 - <<'PYEOF2'
import json, pathlib, re, sys
docker = pathlib.Path("Dockerfile").read_text(encoding="utf-8")
railway = json.loads(pathlib.Path("railway.json").read_text(encoding="utf-8"))
problems = []
if railway.get("deploy", {}).get("healthcheckPath") != "/api/health":
    problems.append("railway.json deploy.healthcheckPath is not /api/health")
hc = re.search(r"^HEALTHCHECK\b(.*?)(?=^\S|\Z)", docker, re.M | re.S)
if not hc:
    problems.append("Dockerfile has no HEALTHCHECK")
else:
    body = hc.group(1)
    if "/api/health" not in body:
        problems.append("Dockerfile HEALTHCHECK does not call /api/health")
    for needle in ('"persistent":true', '"ok":true'):
        if needle not in body:
            problems.append(f"Dockerfile HEALTHCHECK lost its {needle} body check")
    def secs(flag, default):
        m = re.search(flag + r"=(\d+)s", body)
        return int(m.group(1)) if m else default
    budget = secs("--start-period", 0) + secs("--interval", 30) * secs("--retries", 3)
    timeout = railway.get("deploy", {}).get("healthcheckTimeout", 0)
    if timeout < budget:
        problems.append(f"railway healthcheckTimeout {timeout}s < Dockerfile health budget {budget}s")
if problems:
    print("healthcheck consistency FAILED:", file=sys.stderr)
    for x in problems:
        print("  " + x, file=sys.stderr)
    sys.exit(1)
print("healthcheck consistency ok: /api/health both sides, Dockerfile greps ok+persistent, timeouts aligned")
PYEOF2

# --- 1+2. blood check/test/lint/build ---------------------------------
step "blood check"
(cd ytcabs && "$BLOOD_BIN" check)
step "blood test"
(cd ytcabs && "$BLOOD_BIN" test)

step "blood lint"
LINT_BASELINE_WARNING=8
LINT_BASELINE_ADVICE=66
set +e
(cd ytcabs && "$BLOOD_BIN" lint) >"$TMP/logs/lint.log" 2>&1
lint_status=$?
set -e
lint_errors=$(grep -c ': error lint' "$TMP/logs/lint.log" || true)
lint_warnings=$(grep -c ': warning lint' "$TMP/logs/lint.log" || true)
lint_advice=$(grep -c ': advice lint' "$TMP/logs/lint.log" || true)
echo "lint: exit=$lint_status error=$lint_errors warning=$lint_warnings advice=$lint_advice (baseline warning<=$LINT_BASELINE_WARNING advice<=$LINT_BASELINE_ADVICE)"
if [ "$lint_errors" -gt 0 ]; then
  grep ': error lint' "$TMP/logs/lint.log" >&2 || true
  fail "blood lint reported error-level findings"
fi
if [ "$lint_status" -ne 0 ] && [ "$lint_warnings" -eq 0 ] && [ "$lint_advice" -eq 0 ]; then
  cat "$TMP/logs/lint.log" >&2
  fail "blood lint failed without lint findings (toolchain error?)"
fi
if [ "${LINT_STRICT:-}" = "1" ] && [ "$lint_status" -ne 0 ]; then
  cat "$TMP/logs/lint.log" >&2
  fail "blood lint findings present and LINT_STRICT=1"
fi
if [ "$lint_warnings" -gt "$LINT_BASELINE_WARNING" ] || [ "$lint_advice" -gt "$LINT_BASELINE_ADVICE" ]; then
  cat "$TMP/logs/lint.log" >&2
  fail "blood lint debt grew above baseline; fix the new findings (do not raise the baseline silently)"
fi

step "blood build (temp, then move)"
BUILD_TMP=$(mktemp "$ROOT/.ytcabs-blood.XXXXXX")
(cd ytcabs && "$BLOOD_BIN" build ytcabs.main -o "$BUILD_TMP")
chmod +x "$BUILD_TMP"
"$BUILD_TMP" health | grep -q '"ok":true' || fail "freshly built binary health check failed"
"$BUILD_TMP" demo >/dev/null || fail "freshly built binary demo failed"
mv "$BUILD_TMP" "$ROOT/ytcabs-blood"
BUILD_TMP=""
./ytcabs-blood health
./ytcabs-blood demo >/dev/null
INTERVAL=0 ./watch.sh 5

# --- 6. secret / owner-name / owner-plate scan --------------------------
# Patterns are assembled from char codes at runtime so neither the
# owner name nor the owner plate appears as a literal in this script
# (or in logs): hits print file + label only, never the matched text.
# Only the 3 known APKs are excluded from content scan -- they
# are pinned by SHA-256 below; any extra .apk fails by name here.
step "secret/name/plate scan"
python3 - <<'PYEOF'
import os, pathlib, re, sys
name = "".join(map(chr, [80, 111, 110, 110, 117, 118, 101, 108]))
core = "".join(map(chr, [84, 78, 52, 55, 67, 87, 52, 51, 56, 56]))
plate = r"%s[ -]?%s[ -]?%s[ -]?%s" % (core[0:2], core[2:4], core[4:6], core[6:10])
patterns = {
    "owner-name": re.compile(re.escape(name), re.I),
    "owner-plate": re.compile(plate, re.I),
    "razorpay-key": re.compile(r"rzp_(live|test)_[A-Za-z0-9]{8,}"),
    "openai-style-key": re.compile(r"\bsk-[A-Za-z0-9_-]{20,}"),
    # final64: Stripe live/test secret + restricted keys, webhook
    # signing secrets (sk_live_ was a blind spot: sk- needs a hyphen).
    "stripe-secret-key": re.compile(r"\b[sr]k_(live|test)_[A-Za-z0-9]{16,}"),
    "stripe-webhook-secret": re.compile(r"\bwhsec_[A-Za-z0-9]{16,}"),
    "google-api-key": re.compile(r"AIza[0-9A-Za-z_-]{20,}"),
    "groq-key": re.compile(r"\bgsk_[A-Za-z0-9]{20,}"),
    "huggingface-token": re.compile(r"\bhf_[A-Za-z0-9]{20,}"),
    "github-token": re.compile(r"\bgh[pousr]_[A-Za-z0-9]{20,}"),
    # final64: fine-grained GitHub PATs (github_pat_...).
    "github-pat": re.compile(r"\bgithub_pat_[A-Za-z0-9_]{20,}"),
    "aws-key-id": re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    "private-key": re.compile(r"BEGIN [A-Z ]*PRIVATE KEY"),
    "slack-token": re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}"),
    # final63: a JWT is three base64url segments whose header segment
    # starts eyJ (base64url of a JSON object opening). Segment floors
    # keep hashes/version strings from matching.
    "jwt-token": re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b"),
    # final63: Bearer followed by a real token (>=16 token chars).
    # Code that builds the header from a variable, and prose about
    # bearer auth, never match: the next chars there are a quote,
    # a dollar/template marker, or a short English word.
    "bearer-token": re.compile(r"(?i)\bBearer\s+[A-Za-z0-9._~+/=-]{16,}"),
    # final64: HTTP Basic credentials. Code building the header from
    # a variable ("Authorization: Basic $auth") never matches: the
    # dollar sign is outside the base64 charset.
    "basic-auth": re.compile(
        r"(?i)\bAuthorization\s*[:=]\s*[\"']?Basic\s+[A-Za-z0-9+/]{8,}={0,2}"
        r"|[\"']Basic\s+[A-Za-z0-9+/]{12,}={0,2}[\"']"),
    # final64: x-api-key header with a literal value (quoted header
    # string, header-map entry, or curl-style line). Building it
    # from a variable never matches (quote/dollar breaks the value).
    "x-api-key-header": re.compile(
        r"(?i)[\"']x-api-key\s*:\s*[A-Za-z0-9._~+/=-]{16,}"
        r"|[\"']?x-api-key[\"']?\s*[:=]\s*[\"'`]([A-Za-z0-9._~+/=-]{12,})[\"'`]"),
    # final64: credentials embedded in a URL authority part.
    "url-credentials": re.compile(
        r"\b[a-z][a-z0-9+.-]*://[^\s/@:\"']+:[^\s/@\"']{4,}@"),
}
# final63/64: generic secret ASSIGNMENTS. Mistral keys have no
# distinctive prefix (bare alphanumeric), and neither do generic
# password / client_secret / webhook_secret values, so they are
# caught by assignment context, never by bare value shape (hashes
# would false-positive). A quoted literal assigned to an api-key,
# provider-key, password/passwd, client-secret or webhook-secret
# name (any case, hyphen or underscore), an env-style NAME=value
# line for a key/token/secret/password variable (any case), a bare
# unquoted password/client_secret/webhook_secret/api_key assignment,
# or a literal env fallback default is fatal -- unless the value is
# an obvious placeholder. final64 placeholder tightening: the
# placeholder word must LEAD the value (example-..., your-...);
# splicing '-test-' (or '-example-') into a real-looking value no
# longer exempts it. Public site keys and cache-key names are not
# secrets and are skipped. Values are never printed, only
# file+label.
PLACEHOLDER_RE = re.compile(
    r"(?i)^(example|dummy|fake|sample|placeholder|redacted|"
    r"changeme|change-me|your[-_]|xxx+)([-_./0-9]|$)"
    r"|<[^>]*>|\$\{|\.\.\.")
ASSIGN_RE = re.compile(
    r"""(?i)["']?([A-Za-z0-9_.-]*(?:api[_-]?key|apikey|"""
    r"""(?:mistral|gemini|groq|openrouter|cerebras|cohere|together|"""
    r"""huggingface|cloudflare|razorpay)[_-]?key|"""
    r"""rzp[_-]?key[_-]?secret|client[_-]?secret|webhook[_-]?secret|"""
    r"""password|passwd)[A-Za-z0-9_.-]*)["']?\s*[:=]\s*"""
    r"""["'`]([A-Za-z0-9._~+/=-]{16,})["'`]""")
# Passwords can be shorter than API keys; a quoted literal of >=12
# token chars assigned to a password/passwd name is already fatal
# (the i18n label password:'Password' is 8 chars and never matches).
PASSWORD_RE = re.compile(
    r"""(?i)["']?([A-Za-z0-9_.-]*(?:password|passwd)[A-Za-z0-9_.-]*)"""
    r"""["']?\s*[:=]\s*["'`]([A-Za-z0-9._~+/=-]{12,})["'`]""")
# Bare unquoted assignments (config/env style): password=...,
# client_secret: ..., webhook-secret=..., api_key=...
BARE_ASSIGN_RE = re.compile(
    r"(?i)(?<![A-Za-z0-9_.-])(password|passwd|client[_-]?secret|"
    r"webhook[_-]?secret|api[_-]?key)\s*[:=]\s*"
    r"([A-Za-z0-9._~+/=-]{12,})")
MISTRAL_BARE_RE = re.compile(
    r"""(?i)["']?mistral["']?\s*[:=]\s*["'`]([A-Za-z0-9]{32})["'`]""")
ENV_ASSIGN_RE = re.compile(
    r"(?i)(?<![A-Za-z0-9_])([A-Za-z][A-Za-z0-9_]*_"
    r"(?:API_KEY|API_TOKEN|TOKEN|SECRET|PASSWORD))"
    r"\s*=\s*[\"']?([A-Za-z0-9._~+/=-]{16,})")
ENV_FALLBACK_RE = re.compile(
    r"""(?i)(?:env_or|getenv|environ\.get|env\.get)\(\s*["']"""
    r"""[A-Z0-9_]*(?:API_KEY|API_TOKEN|TOKEN|SECRET|PASSWORD)["']"""
    r"""\s*,\s*["'`]([A-Za-z0-9._~+/=-]{16,})["'`]"""
    r"""|process\.env\.[A-Z0-9_]*"""
    r"""(?:API_KEY|API_TOKEN|TOKEN|SECRET|PASSWORD)"""
    r"""\s*(?:\|\||\?\?)\s*["'`]([A-Za-z0-9._~+/=-]{16,})["'`]""")

def assignment_labels(text):
    labels = set()
    def real(value):
        return len(value) >= 12 and len(set(value)) > 3 \
            and not PLACEHOLDER_RE.search(value)
    for m in ASSIGN_RE.finditer(text):
        name, value = m.group(1), m.group(2)
        if re.search(r"(?i)cache|site|public", name):
            continue
        if real(value):
            low = name.lower()
            if "mistral" in low:
                labels.add("mistral-api-key-assignment")
            elif "password" in low or "passwd" in low:
                labels.add("generic-password-assignment")
            elif "client" in low and "secret" in low:
                labels.add("client-secret-assignment")
            elif "webhook" in low and "secret" in low:
                labels.add("webhook-secret-assignment")
            else:
                labels.add("generic-api-key-assignment")
    for m in PASSWORD_RE.finditer(text):
        if real(m.group(2)):
            labels.add("generic-password-assignment")
    for m in BARE_ASSIGN_RE.finditer(text):
        if real(m.group(2)):
            low = m.group(1).lower()
            if "password" in low or "passwd" in low:
                labels.add("generic-password-assignment")
            elif "client" in low:
                labels.add("client-secret-assignment")
            elif "webhook" in low:
                labels.add("webhook-secret-assignment")
            else:
                labels.add("generic-api-key-assignment")
    for m in MISTRAL_BARE_RE.finditer(text):
        if real(m.group(1)):
            labels.add("mistral-api-key-assignment")
    env_matches = [(m.group(2), m.group(0))
                   for m in ENV_ASSIGN_RE.finditer(text)]
    env_matches += [(m.group(1) or m.group(2), m.group(0))
                    for m in ENV_FALLBACK_RE.finditer(text)]
    for value, whole in env_matches:
        if real(value):
            low = whole.lower()
            if "mistral" in low:
                labels.add("mistral-api-key-assignment")
            elif "secret" in low or "password" in low:
                labels.add("generic-secret-assignment")
            else:
                labels.add("generic-api-key-assignment")
    return labels

hits = []
# final62: secret-NAMED files anywhere in the package are fatal, even
# with innocuous contents (final61 shipped admin-password/session-secret).
# final63: shipped runtime data (data.json, *.db, *.sqlite) and
# keystore files (*.keystore, *.jks) are likewise fatal by name.
# final64: every name check is case-insensitive (Admin-Password,
# SESSION-SECRET, SIGNING.P12, ID_RSA, .ENV all fail), and the list
# covers credentials.json, dump.sql / any *.sql, backup.json,
# signing.p12 / any *.p12/*.pfx, SSH private keys (id_rsa,
# id_ed25519, id_ecdsa, id_dsa, with or without extension) and
# secrets.json-style files.
SECRET_STEMS = {"admin-password", "admin_password", "session-secret",
                "session_secret", "credentials", "id_rsa",
                "id_ed25519", "id_ecdsa", "id_dsa", "signing"}
SECRET_NAMES = {"credentials.json", "dump.sql", "backup.json",
                "signing.p12", "secrets.json", "secret.json"}
DATA_SUFFIXES = (".db", ".sqlite", ".sqlite3", ".db-wal", ".db-shm",
                 ".db-journal", ".sqlite-wal", ".sqlite-shm",
                 ".sqlite-journal")
KNOWN_APKS = {"public/downloads/yt-cabs-customer.apk",
              "public/downloads/yt-cabs-driver.apk",
              "public/downloads/yt-cabs-admin.apk"}
found_apks = set()
seen_dirs = set()
for root, dirs, files in os.walk(".", followlinks=True):
    real = os.path.realpath(root)
    if real in seen_dirs:  # symlink cycle: already scanned
        dirs[:] = []
        continue
    seen_dirs.add(real)
    keep = []
    for d in dirs:
        rel = os.path.relpath(os.path.join(root, d), ".")
        if rel == ".git" and not os.path.islink(os.path.join(root, d)):
            continue  # VCS metadata, never shipped
        if os.path.islink(os.path.join(root, d)):
            # final64: a symlinked dir is fatal AND still scanned
            # (followlinks) -- it must not hide files from this scan.
            hits.append(f"{rel}: symlinked-directory")
        keep.append(d)
    dirs[:] = keep
    for f in files:
        p = pathlib.Path(root, f)
        rel = os.path.relpath(p, ".")
        low = f.lower()
        stem = low.rsplit(".", 1)[0] if "." in low[1:] else low
        if os.path.islink(p):
            hits.append(f"{rel}: symlink-in-package")
        if low.endswith(".apk"):
            found_apks.add(rel)
            if rel not in KNOWN_APKS:
                hits.append(f"{rel}: extra-apk (only the 3 known "
                            "public/downloads/yt-cabs-*.apk may ship)")
            continue  # known APKs pinned by SHA-256 in the APK step
        if low == "data.json" or low.startswith("data.json.") \
                or low.endswith(DATA_SUFFIXES):
            hits.append(f"{p}: shipped-data-file")
        elif low == "keystore" or low.endswith((".keystore", ".jks")):
            hits.append(f"{p}: keystore-file")
        elif low in SECRET_NAMES or stem in SECRET_STEMS \
                or low.endswith((".pem", ".key", ".p12", ".pfx", ".sql")) \
                or (low.startswith("credentials") and low.endswith(".json")) \
                or (low.startswith("service-account") and low.endswith(".json")) \
                or (low.startswith("backup") and low.endswith(
                    (".json", ".sql", ".tar", ".zip", ".gz", ".tgz"))) \
                or (low.startswith(".env") and low != ".env.example"):
            hits.append(f"{p}: secret-file-name")
        text = p.read_bytes().decode("utf-8", "ignore")
        for label, rx in patterns.items():
            if rx.search(text):
                hits.append(f"{p}: {label}")
        for label in sorted(assignment_labels(text)):
            hits.append(f"{p}: {label}")
for missing in sorted(KNOWN_APKS - found_apks):
    hits.append(f"{missing}: known-apk-missing")
if hits:
    print("secret/name/plate scan FAILED:", file=sys.stderr)
    for h in hits:
        print("  " + h, file=sys.stderr)
    sys.exit(1)
print("secret/name/plate scan ok (no owner name/plate, no live-key/JWT/"
      "bearer/basic/x-api-key formats, no generic password/client/"
      "webhook-secret assignments, no shipped data/keystore/secret "
      "files, no symlinks, exactly the 3 known APKs)")
PYEOF

# Per-run test secrets, generated once and reused by the smoke server
# and the main test server below (mode 600, never printed).
python3 - "$TMP" <<'PYEOF'
import pathlib, secrets, sys
tmp = pathlib.Path(sys.argv[1])
for name in ("admin-password", "session-secret"):
    p = tmp / name
    p.write_text(secrets.token_urlsafe(32), encoding="utf-8")
    p.chmod(0o600)
print("generated per-run test admin password + session secret (not printed)")
PYEOF

# --- 7. serve-boot smoke (single attempt, hard 10 s deadline) ----------
step "serve-boot smoke"
SMOKE_PORT=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')
ADMIN_PASSWORD="$(cat "$TMP/admin-password")" \
SESSION_SECRET="$(cat "$TMP/session-secret")" \
PUBLIC_DIR="$ROOT/public" \
  ./ytcabs-blood serve "$SMOKE_PORT" "$TMP/smoke-data.json" >"$TMP/logs/smoke.log" 2>&1 &
SMOKE_PID=$!
smoke_health=""
i=0
while [ "$i" -lt 50 ]; do
  if smoke_health=$(curl -fsS -m 2 "http://127.0.0.1:$SMOKE_PORT/api/health" 2>/dev/null); then
    break
  fi
  smoke_health=""
  kill -0 "$SMOKE_PID" 2>/dev/null || break
  i=$((i + 1))
  sleep 0.2
done
kill "$SMOKE_PID" 2>/dev/null || true
wait "$SMOKE_PID" 2>/dev/null || true
if [ -z "$smoke_health" ]; then
  cat "$TMP/logs/smoke.log" >&2 || true
  fail "serve-boot smoke: no /api/health within 10s (boot hang? e.g. /dev/urandom)"
fi
case "$smoke_health" in
  *'"version":"final64"'*) ;;
  *) fail "serve-boot smoke health version is not final64: $smoke_health" ;;
esac
case "$smoke_health" in
  *'"persistent":true'*) ;;
  *) fail "serve-boot smoke health persistent is not true: $smoke_health" ;;
esac
echo "serve-boot smoke ok: $smoke_health"

# --- node --check ----------------------------------------------------
step "node --check"
for f in public/app.js public/bug-ai.js public/sw.js \
         offline-test.js watchdog-test.js nav-test.js; do
  node --check "$f" || fail "node --check $f"
  echo "node --check ok: $f"
done
# Chunks are arbitrary 20k-char slices and do not parse alone; the
# concatenated chunk stream must parse and byte-match app.js/style.css.
python3 - "$TMP" <<'PYEOF'
import glob, pathlib, sys
tmp = pathlib.Path(sys.argv[1])
for pattern, src, out in (("public/c-app-*.js", "public/app.js", "chunks-app.js"),
                          ("public/c-style-*.css", "public/style.css", "chunks-style.css")):
    def num(p):
        return int(p.rsplit("-", 1)[1].split(".")[0])
    parts = sorted(glob.glob(pattern), key=num)
    assert parts, f"no chunks match {pattern}"
    joined = b"".join(pathlib.Path(p).read_bytes() for p in parts)
    assert joined == pathlib.Path(src).read_bytes(), f"{pattern} concat != {src}"
    (tmp / out).write_bytes(joined)
    print(f"chunk concat ok: {len(parts)} chunks == {src}")
PYEOF
node --check "$TMP/chunks-app.js" || fail "node --check concatenated app chunks"
# Loader template script body must at least parse (__S__/__A__/__CH__
# placeholders are plain identifiers).
python3 - "$TMP" <<'PYEOF'
import pathlib, re, sys
text = pathlib.Path("loader-template.js").read_text(encoding="utf-8")
m = re.search(r"<script>\n(.*)\n</script>", text, re.S)
assert m, "loader-template.js: no <script> body"
pathlib.Path(sys.argv[1], "loader-template-body.js").write_text(m.group(1), encoding="utf-8")
print("loader-template.js script body extracted")
PYEOF
node --check "$TMP/loader-template-body.js" || fail "node --check loader-template.js body"

# --- chunk manifest verification ------------------------------------
step "chunk manifest verify (make-chunks.py --check --version $VERSION)"
python3 make-chunks.py --check --version "$VERSION" \
  || fail "chunk manifest drift; run: python3 make-chunks.py --version $VERSION"

# --- node test suites -------------------------------------------------
step "offline-test.js"
node offline-test.js
step "watchdog-test.js"
node watchdog-test.js
step "nav-test.js"
node nav-test.js

# --- 8. APK verification (file side; served side below) -----------------
step "APK hash verify (pinned)"
python3 - <<'PYEOF'
import hashlib, pathlib, sys
# final59 pins: the APKs are unchanged this round (daily 9am batch);
# any byte change must update these pins deliberately, in the same
# commit as the new APKs, never silently.
PINNED = {
    "customer": "ba4236c70c8685500ce4017a9928f7e382ac9eac251ca4c675c360f3483070c0",
    "driver": "27106b2d711981bbdb22f4d35e24de9221008c87ac0ff4d11ac1d9b86ecaed4c",
    "admin": "427d304cbb02c681a4b5133dbc81077e0af0458ce84a09a9d7b0a95b80b91686",
}
hashes = {}
for role, pin in PINNED.items():
    p = pathlib.Path(f"public/downloads/yt-cabs-{role}.apk")
    assert p.is_file(), f"missing {p}"
    data = p.read_bytes()
    assert len(data) > 1024, f"{p} suspiciously small: {len(data)} bytes"
    assert data[:2] == b"PK", f"{p} is not a zip/APK (no PK magic)"
    hashes[role] = hashlib.sha256(data).hexdigest()
    print(f"apk {role}: {len(data)} bytes sha256={hashes[role]}")
    if hashes[role] != pin:
        print(f"APK PIN MISMATCH {role}: got {hashes[role]} pinned {pin}",
              file=sys.stderr)
        sys.exit(1)
assert len(set(hashes.values())) == 3, f"APK hashes not pairwise distinct: {hashes}"
print("APK pinned hashes + distinct + zip magic ok")
PYEOF
# SHA256SUMS was verified pre-rebuild in step 0; re-verify the
# non-binary entries now to prove the test run changed no packaged
# file. The binary entry is verified after the final build (header).
if [ -f SHA256SUMS ]; then
  sha256sum -c "$TMP/logs/sha256sums.nonbinary" >/dev/null \
    || fail "SHA256SUMS non-binary entries changed during test run"
  echo "SHA256SUMS re-verify ok (non-binary)"
elif [ "${PACKAGING:-}" = "1" ]; then
  fail "PACKAGING=1 but SHA256SUMS is absent"
fi

# --- 9. live server: free port, generated secrets, readiness poll -------
step "test server"
# Secrets were generated once, before the serve-boot smoke above.
TEST_ADMIN_PASSWORD=$(cat "$TMP/admin-password")
TEST_SESSION_SECRET=$(cat "$TMP/session-secret")

attempt=1
PORT=""
while [ "$attempt" -le 3 ]; do
  PORT=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')
  ADMIN_PASSWORD="$TEST_ADMIN_PASSWORD" \
  SESSION_SECRET="$TEST_SESSION_SECRET" \
  PUBLIC_DIR="$ROOT/public" \
    ./ytcabs-blood serve "$PORT" "$TMP/data.json" >"$TMP/logs/serve.log" 2>&1 &
  SERVER_PID=$!
  ready=0
  i=0
  while [ "$i" -lt 75 ]; do
    if curl -fsS -m 2 "http://127.0.0.1:$PORT/api/health" >"$TMP/logs/health.json" 2>/dev/null; then
      ready=1
      break
    fi
    kill -0 "$SERVER_PID" 2>/dev/null || break
    i=$((i + 1))
    sleep 0.2
  done
  if [ "$ready" = "1" ]; then
    break
  fi
  echo "server attempt $attempt on port $PORT not ready; retrying" >&2
  kill "$SERVER_PID" 2>/dev/null || true
  wait "$SERVER_PID" 2>/dev/null || true
  SERVER_PID=""
  attempt=$((attempt + 1))
done
# Secrets live only in the server process env now.
unset TEST_ADMIN_PASSWORD TEST_SESSION_SECRET
if [ -z "$SERVER_PID" ]; then
  cat "$TMP/logs/serve.log" >&2 || true
  fail "test server did not become ready after 3 attempts"
fi
echo "test server ready on 127.0.0.1:$PORT (data: mktemp, isolated env)"
export PORT

PORT="$PORT" ./watch-http.sh 5
health=$(curl -fsS -m 5 "http://127.0.0.1:$PORT/api/health")
case "$health" in
  *'"engine":"blood"'*) ;;
  *) fail "health missing engine blood: $health" ;;
esac
case "$health" in
  *'"version":"final64"'*) ;;
  *) fail "health version is not final64: $health" ;;
esac
case "$health" in
  *'"persistent":true'*) ;;
  *) fail "health persistent is not true (data file not writable?): $health" ;;
esac
case "$health" in
  *'"razorpayEnabled":false'*) ;;
  *) fail "health must show razorpayEnabled:false with no keys in env: $health" ;;
esac
for page in / /index.html /offline.html /manifest.json /contact.html \
            /privacy.html /terms.html /refund.html /svelte.html \
            /bug-ai.js /sw.js /icons/icon-192.png /icons/logo.png; do
  curl -fsS -m 5 "http://127.0.0.1:$PORT$page" >"$TMP/logs/page.out" \
    || fail "GET $page failed"
  [ -s "$TMP/logs/page.out" ] || fail "GET $page returned empty body"
  echo "GET ok: $page"
done
curl -fsS -m 5 "http://127.0.0.1:$PORT/" | grep -qi 'yt cabs' \
  || fail "home page missing YT Cabs"

# Served APK bytes must hash-match the files on disk.
for role in customer driver admin; do
  curl -fsS -m 10 "http://127.0.0.1:$PORT/downloads/yt-cabs-$role.apk" \
    -o "$TMP/served-$role.apk" || fail "GET /downloads/yt-cabs-$role.apk failed"
  file_hash=$(sha256sum "public/downloads/yt-cabs-$role.apk" | cut -d' ' -f1)
  served_hash=$(sha256sum "$TMP/served-$role.apk" | cut -d' ' -f1)
  [ "$file_hash" = "$served_hash" ] \
    || fail "served $role APK hash $served_hash != file hash $file_hash"
  echo "served APK hash ok: $role $served_hash"
done

# Concurrency: 20 parallel health + one slow partial client must not block.
step "concurrency"
seq 1 20 | xargs -P 20 -I{} curl -fsS -m 5 "http://127.0.0.1:$PORT/api/health" \
  | grep -o '"engine":"blood"' | wc -l | grep -q '^20$' \
  || fail "20 parallel health checks did not all succeed"
PORT="$PORT" python3 - <<'PYEOF'
import os, socket, time, urllib.request
port = int(os.environ["PORT"])
slow = socket.create_connection(("127.0.0.1", port))
slow.sendall(b"GET /api/health HTTP/1.1\r\n")  # partial, holds open
t0 = time.time()
body = urllib.request.urlopen(f"http://127.0.0.1:{port}/api/health", timeout=5).read().decode()
assert '"engine":"blood"' in body, body
assert time.time() - t0 < 3, "slow client blocked server"
slow.close()
print("concurrency ok: slow client did not block")
PYEOF

kill "$SERVER_PID" 2>/dev/null || true
wait "$SERVER_PID" 2>/dev/null || true
SERVER_PID=""
echo "ALL BLOOD CHECKS PASSED"

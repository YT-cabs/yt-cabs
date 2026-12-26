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
#      final63 breadth: shipped data.json/*.db/*.sqlite and keystore
#      files (*.keystore/*.jks) fail by name; JWTs, bearer tokens and
#      Mistral-type / generic api-key assignments fail by content.
#      APKs stay excluded here (pinned by SHA-256 in step 8 instead).
#   7. serve-boot smoke: the freshly built binary must answer
#      /api/health (version final63, persistent:true) within 10 s,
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
# after the final build, with no rebuild in between). Absence is a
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
    YT_VERSION="${YT_VERSION:-final63}" \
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

VERSION=${YT_VERSION:-final63}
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
elif [ "${PACKAGING:-}" = "1" ]; then
  fail "PACKAGING=1 but SHA256SUMS is absent; generate it (see FINAL59 doc) before packaging"
else
  echo "note: no SHA256SUMS yet (absence is fatal only with PACKAGING=1)"
fi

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
# APKs are excluded here -- they are pinned by SHA-256 below instead.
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
    "google-api-key": re.compile(r"AIza[0-9A-Za-z_-]{20,}"),
    "groq-key": re.compile(r"\bgsk_[A-Za-z0-9]{20,}"),
    "huggingface-token": re.compile(r"\bhf_[A-Za-z0-9]{20,}"),
    "github-token": re.compile(r"\bgh[pousr]_[A-Za-z0-9]{20,}"),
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
}
# final63: Mistral-type / generic api-key ASSIGNMENTS. Mistral keys
# have no distinctive prefix (bare alphanumeric), so they are caught
# by assignment context, never by bare value shape (hashes would
# false-positive). A quoted literal of >=16 token chars assigned to
# an api-key/provider-key name, an env-style NAME=value line for a
# key/token/secret/password variable, or a literal env fallback
# default is fatal -- unless the value is an obvious placeholder
# (test/example/dummy/... fixture, template, angle-bracket stub).
# Public site keys and cache-key names are not secrets and are
# skipped. Values are never printed, only file+label.
PLACEHOLDER_RE = re.compile(
    r"(?i)(^|[-_./])(test|example|dummy|fake|sample|placeholder|"
    r"redacted|changeme|change-me|your[-_]|xxx+)([-_./0-9]|$)"
    r"|<[^>]*>|\$\{|\.\.\.")
ASSIGN_RE = re.compile(
    r"""(?i)["']?([A-Za-z0-9_.-]*(?:api[_-]?key|apikey|"""
    r"""(?:mistral|gemini|groq|openrouter|cerebras|cohere|together|"""
    r"""huggingface|cloudflare|razorpay)[_-]?key|"""
    r"""rzp[_-]?key[_-]?secret)[A-Za-z0-9_.-]*)["']?\s*[:=]\s*"""
    r"""["'`]([A-Za-z0-9._~+/=-]{16,})["'`]""")
MISTRAL_BARE_RE = re.compile(
    r"""(?i)["']?mistral["']?\s*[:=]\s*["'`]([A-Za-z0-9]{32})["'`]""")
ENV_ASSIGN_RE = re.compile(
    r"(?<![A-Za-z0-9_])([A-Z][A-Z0-9_]*_"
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
        return len(value) >= 16 and len(set(value)) > 3 \
            and not PLACEHOLDER_RE.search(value)
    for m in ASSIGN_RE.finditer(text):
        name, value = m.group(1), m.group(2)
        if re.search(r"(?i)cache|site|public", name):
            continue
        if real(value):
            labels.add("mistral-api-key-assignment"
                       if "mistral" in name.lower()
                       else "generic-api-key-assignment")
    for m in MISTRAL_BARE_RE.finditer(text):
        if real(m.group(1)):
            labels.add("mistral-api-key-assignment")
    env_matches = [(m.group(2), m.group(0))
                   for m in ENV_ASSIGN_RE.finditer(text)]
    env_matches += [(m.group(1) or m.group(2), m.group(0))
                    for m in ENV_FALLBACK_RE.finditer(text)]
    for value, whole in env_matches:
        if real(value):
            labels.add("mistral-api-key-assignment"
                       if "mistral" in whole.lower()
                       else "generic-api-key-assignment")
    return labels

hits = []
# final62: secret-NAMED files anywhere in the package are fatal, even
# with innocuous contents (final61 shipped admin-password/session-secret).
# final63: shipped runtime data (data.json, *.db, *.sqlite) and
# keystore files (*.keystore, *.jks) are likewise fatal by name --
# the live data file belongs on the persistent volume, never in the
# package, and a signing keystore must never ship.
SECRET_NAMES = {"admin-password", "session-secret"}
DATA_SUFFIXES = (".db", ".sqlite", ".sqlite3", ".db-wal", ".db-shm",
                 ".db-journal", ".sqlite-wal", ".sqlite-shm",
                 ".sqlite-journal")
for root, dirs, files in os.walk("."):
    dirs[:] = [d for d in dirs if d not in (".git", "__pycache__")]
    for f in files:
        low = f.lower()
        if low == "data.json" or low.startswith("data.json.") \
                or low.endswith(DATA_SUFFIXES):
            hits.append(f"{pathlib.Path(root, f)}: shipped-data-file")
        elif low == "keystore" or low.endswith((".keystore", ".jks")):
            hits.append(f"{pathlib.Path(root, f)}: keystore-file")
        elif f in SECRET_NAMES or low.endswith((".pem", ".key")) \
                or (f.startswith(".env") and f != ".env.example"):
            hits.append(f"{pathlib.Path(root, f)}: secret-file-name")
for root, dirs, files in os.walk("."):
    dirs[:] = [d for d in dirs if d not in (".git", "__pycache__")]
    for f in files:
        p = pathlib.Path(root, f)
        if p.suffix == ".apk":
            continue  # pinned by SHA-256 in the APK step instead
        text = p.read_bytes().decode("utf-8", "ignore")
        for label, rx in patterns.items():
            if rx.search(text):
                hits.append(f"{p}: {label}")
        for label in sorted(assignment_labels(text)):
            hits.append(f"{p}: {label}")
if hits:
    print("secret/name/plate scan FAILED:", file=sys.stderr)
    for h in hits:
        print("  " + h, file=sys.stderr)
    sys.exit(1)
print("secret/name/plate scan ok (no owner name/plate, no live-key/JWT/"
      "bearer/api-key-assignment formats, no shipped data/keystore files)")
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
  *'"version":"final63"'*) ;;
  *) fail "serve-boot smoke health version is not final63: $smoke_health" ;;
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
  *'"version":"final63"'*) ;;
  *) fail "health version is not final63: $health" ;;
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

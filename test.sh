#!/bin/sh
# YT Cabs Blood package test gate (final72).
#
# Runs, in order, all fatal on failure:
#   1. blood check + blood test + blood lint (see lint note below)
#   2. blood build to a temp file OUTSIDE the package, health/demo
#      on it, and its SHA-256 must equal the shipped ./ytcabs-blood
#      (final69: the gate is NON-MUTATING -- it never moves a fresh
#      build over the shipped binary or writes anywhere in the
#      package, so a run can never stale SHA256SUMS by itself; a
#      shipped binary that does not match a fresh build of the
#      packaged source is stale and fails)
#   3. node --check on app/bug-ai/sw/test scripts + concatenated chunks
#   4. chunk manifest verification (make-chunks.py --check)
#   5. offline-test.js + watchdog-test.js + nav-test.js
#   6. secret / owner-name / owner-plate scan of the whole package
#      (patterns built dynamically; no owner name/plate literal in
#      this script, and matches are reported by file+label only).
#      final66 breadth: shipped data files under any name shape
#      (data.json, prod-data.json, data2.json, mydata.json),
#      keystore, secret and user-export files (credentials.json,
#      secrets2.json, env.production, config.env.local, dump.sql,
#      backup.json, signing.p12, id_rsa, password.txt, users.json,
#      prod-secret.json, case variants of every secret name, in
#      public/ too) fail by name; only manifest.json/package.blood
#      and env example files are name-allowlisted. JWTs, bearer/
#      Basic auth, x-api-key headers, Stripe sk_live_/GitHub
#      github_pat_ tokens and generic passphrase/pwd/passwd/
#      api-key/client-secret/webhook-secret/token/secret/password
#      assignments fail by content, including symbol-bearing,
#      short high-entropy and long numeric values, bare
#      assignments, and UTF-16LE/BE-encoded copies. final67:
#      camelCase/concatenated names (sessionSecret, adminPassword,
#      razorpaySecret, dataEncryptionKey, cfg.sessionSecret),
#      literal || / ?? fallback defaults, and data/secret files
#      data.jsonl, users.tsv/xlsx, trips.json, service_account.json,
#      my_id_rsa (incl. public/) fail too. A placeholder
#      word spliced onto a real value does not exempt it: filler
#      words plus a non-trivial digit run are a real value.
#      No archive other than the 3 known APKs may ship: zip/tar/
#      gzip/bzip2/xz contents are listed and scanned, other
#      archive formats and disguised archives (by magic bytes)
#      fail unscannable/unexpected. Symlinks and any .git fail.
#      Only the 3 known APKs may exist (pinned by SHA-256 in
#      step 8); any extra .apk fails here instead of being skipped.
#      final69: case variants are pinned by self-test fixtures
#      (SECRET.txt, .ENV, MANIFEST.JSON ...; the name allowlist
#      is exact-case only) and tar/zip member modes + special
#      member types (device/fifo/link) fail by mode/type.
#   7. serve-boot smoke: the freshly built binary must answer
#      /api/health (version from build-info.txt, persistent:true)
#      within 10 s, single attempt, no retries -- a boot hang
#      (e.g. blocking on /dev/urandom entropy) fails here instead
#      of at deploy
#   8. APK verification: present, zip magic, pairwise-distinct,
#      pinned SHA-256, pinned signer-certificate SHA-256 (final69:
#      the current Android Debug signer, pinned as-is -- signing
#      itself is unchanged), zip-listing allowlist, and binary-manifest
#      package/versionName/versionCode matching in.ytcabs.<role>
#      and build-info.txt app=/code= (aapt badging must agree when
#      aapt is on PATH), served bytes == file hash
#   9. live server on a free mktemp-isolated port/data file: readiness
#      poll, watch.sh/watch-http.sh, page + health checks (version
#      build-info version + persistent:true asserted), concurrency
#
# SHA256SUMS is MANDATORY, always (final66: absence is fatal with
# or without PACKAGING=1; PACKAGING is still accepted for caller
# compatibility but no longer gates anything). It is verified
# BEFORE anything else, including the shipped ytcabs-blood entry:
# the packaged binary must exist, be executable, be non-empty,
# hash-match SHA256SUMS, embed the build-info version, and (when
# runnable) answer health. final69: stale sums are FATAL always --
# there is no warning path and no PACKAGING=1 distinction, because
# the gate no longer mutates the package (the fresh build goes to
# a temp file and must hash-match the shipped binary), so nothing
# in a run can legitimately stale the sums. At the END the whole
# packaging completeness check + full SHA256SUMS verification run
# again, proving the run changed no packaged file. Packaging
# completeness:
# EVERY file in the package
# must be listed in SHA256SUMS (allowlist: SHA256SUMS itself only;
# .git is NOT allowlisted -- its presence fails, package from a
# clean export) -- an unlisted extra file fails, so nothing can
# ship unreviewed/unhashed. Duplicate, absolute or ../-escaping
# entries, symlinks, special files, empty/unlisted directories
# and dangerous file modes (setuid/setgid/sticky, world-writable,
# exec bit outside the known executables, known executables
# losing their exec bit) also fail. Regenerate sums after any
# file change, then re-run this gate.
#
# Version: derived from build-info.txt version= (YT_VERSION may
# override for a transition run); never hardcoded here, so a
# version bump only touches build-info.txt, the backend health
# string, the chunk manifest and SHA256SUMS.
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
    YT_VERSION="${YT_VERSION:-}" \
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

VERSION=${YT_VERSION:-}
if [ -z "$VERSION" ]; then
  VERSION=$(sed -n 's/^version=//p' build-info.txt 2>/dev/null | head -n 1)
fi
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
case "$VERSION" in
  final[0-9]*) ;;
  *) fail "cannot derive version: set YT_VERSION or build-info.txt version=finalNN (got '$VERSION')" ;;
esac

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

# --- 0. SHA256SUMS + shipped binary (see header; non-mutating) -------
step "SHA256SUMS + packaging completeness/modes"
[ -f SHA256SUMS ] || fail "SHA256SUMS is absent; it is mandatory always (not only PACKAGING=1): generate it before running this gate"
if [ -f SHA256SUMS ]; then
  grep -v -E ' [ *]ytcabs-blood$' SHA256SUMS >"$TMP/logs/sha256sums.nonbinary"
  [ -s "$TMP/logs/sha256sums.nonbinary" ] \
    || fail "SHA256SUMS has no non-binary entries"
  # final69: verify EVERY entry, shipped binary included, and
  # stale sums are fatal with or without PACKAGING=1. The gate
  # never writes into the package, so no run can stale them.
  sha256sum -c SHA256SUMS \
    || fail "SHA256SUMS verification failed (stale sums? regenerate after any file change)"
  echo "SHA256SUMS ok (all entries incl. shipped ytcabs-blood)"
fi
packaging_check() {
  # $1 = pre|end. Both phases are identical and fully fatal
  # (final69: no warning path, PACKAGING no longer distinguishes):
  # pre proves the package as shipped, end proves the gate run
  # mutated nothing.
  python3 - "$1" "$VERSION" <<'PYEOF2'
import hashlib, os, pathlib, re, stat, subprocess, sys
phase, version = sys.argv[1], sys.argv[2]
# final66 packaging completeness + file modes + shipped binary.
# SHA256SUMS is
# mandatory (absence is fatal in the shell step before this runs,
# with or without PACKAGING=1) and must list EVERY file in the
# package: an unlisted extra, a .git directory/file at any depth,
# a symlink, a special file, an empty/unlisted directory, or a
# dangerous file mode all fail, so nothing ships unreviewed.
# Modes: setuid/setgid/sticky files, world-writable files/dirs,
# and executable bits outside the known executables fail; the
# known executables must stay executable. (Exact 644/660-style
# modes are not pinned: a git checkout and the packaged tree
# legitimately differ there, but exec/special/world-write bits
# are the shipment-relevant modes and are checked always.)
listed = []
listed_hash = {}
for line in pathlib.Path("SHA256SUMS").read_text(encoding="utf-8").splitlines():
    if not line.strip():
        continue
    m = re.fullmatch(r"([0-9a-f]{64}) [ *](.+)", line)
    if not m:
        print(f"packaging completeness FAILED: malformed SHA256SUMS line: {line!r}", file=sys.stderr)
        sys.exit(1)
    listed.append(m.group(2))
    listed_hash[m.group(2)] = m.group(1)
problems = []
if len(listed) != len(set(listed)):
    problems.append("duplicate SHA256SUMS entries")
if "SHA256SUMS" in listed:
    problems.append("SHA256SUMS lists itself")
if "ytcabs-blood" not in listed:
    problems.append("SHA256SUMS has no ytcabs-blood entry")
for entry in listed:
    if entry.startswith("/") or "\\" in entry \
            or ".." in pathlib.PurePosixPath(entry).parts:
        problems.append(f"SHA256SUMS entry escapes package: {entry}")
    elif not os.path.lexists(entry):
        problems.append(f"SHA256SUMS entry missing on disk: {entry}")
    elif os.path.islink(entry) or not os.path.isfile(entry):
        problems.append(f"SHA256SUMS entry is not a regular file: {entry}")
EXECUTABLES = {"test.sh", "watch.sh", "watch-http.sh",
               "make-chunks.py", "ytcabs-blood"}
allowlist = {"SHA256SUMS"}  # the sums file cannot list itself
listed_dirs = set()
for entry in listed:
    parent = pathlib.PurePosixPath(entry).parent
    while str(parent) != ".":
        listed_dirs.add(str(parent))
        parent = parent.parent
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
        if d == ".git":
            problems.append(f".git in package: {rel} "
                            "(package from a clean export without .git)")
            continue  # presence already fails; do not inventory it
        if os.path.islink(os.path.join(root, d)):
            problems.append(f"symlinked directory in package: {rel}")
        else:
            mode = os.lstat(os.path.join(root, d)).st_mode
            if mode & stat.S_ISUID:
                problems.append(f"setuid directory in package: {rel}")
            if mode & stat.S_ISVTX:
                problems.append(f"sticky directory in package: {rel}")
            if mode & stat.S_IWOTH:
                problems.append(f"world-writable directory in package: {rel}")
            if rel not in listed_dirs:
                problems.append(f"unlisted/empty directory in package: {rel}")
        keep.append(d)  # still descend: never skip a symlinked dir
    dirs[:] = keep
    for f in files:
        path = os.path.join(root, f)
        rel = os.path.relpath(path, ".")
        if f == ".git":
            problems.append(f".git in package: {rel} "
                            "(package from a clean export without .git)")
            continue
        st = os.lstat(path)
        if os.path.islink(path):
            problems.append(f"symlink in package: {rel}")
        elif not stat.S_ISREG(st.st_mode):
            problems.append(f"special file in package: {rel}")
        else:
            if st.st_mode & (stat.S_ISUID | stat.S_ISGID | stat.S_ISVTX):
                problems.append(f"setuid/setgid/sticky file in package: {rel}")
            if st.st_mode & stat.S_IWOTH:
                problems.append(f"world-writable file in package: {rel}")
            if rel in EXECUTABLES:
                if not st.st_mode & stat.S_IXUSR:
                    problems.append(f"known executable lost its exec bit: {rel}")
            elif st.st_mode & 0o111:
                problems.append(f"unexpected executable file in package: {rel}")
        if rel not in listed and rel not in allowlist:
            problems.append(f"unlisted file not in SHA256SUMS: {rel} "
                            "(regenerate sums or remove it)")
for rel in sorted(EXECUTABLES):
    if not os.path.isfile(rel):
        problems.append(f"known executable missing: {rel}")
# final67 packaging completeness: required files must exist AND be
# listed -- deleting a required file together with its SHA256SUMS
# line must not pass. build-info must be self-consistent
# (version/cache/app/code), entry names must be portable (no ./
# prefix, //, trailing space/dot, control chars, case collisions
# that break case-insensitive filesystems), and no listed file may
# be empty (a truncated chunk/APK/source is not a shipment).
REQUIRED_FILES = {"Dockerfile", ".dockerignore", ".gitignore",
                  "railway.json", "build-info.txt", "test.sh",
                  "offline-test.js", "watchdog-test.js", "nav-test.js",
                  "make-chunks.py", "loader-template.js", "watch.sh",
                  "watch-http.sh", "ytcabs-blood",
                  "ytcabs/package.blood", "ytcabs/main.blood",
                  "ytcabs/api.blood", "public/index.html",
                  "public/app.js", "public/style.css", "public/sw.js",
                  "public/bug-ai.js", "public/manifest.json",
                  "public/offline.html", "public/home.html",
                  "public/booking-new.css", "public/theme.css",
                  "public/design-new.css"}
for rel in sorted(REQUIRED_FILES):
    if not os.path.isfile(rel):
        problems.append(f"required file missing: {rel}")
    elif rel not in listed:
        problems.append(f"required file not in SHA256SUMS: {rel}")
seen_lower = {}
for entry in listed:
    low = entry.lower()
    if low in seen_lower and seen_lower[low] != entry:
        problems.append(f"case-colliding SHA256SUMS entries: "
                        f"{seen_lower[low]} vs {entry}")
    seen_lower[low] = entry
    if entry.startswith("./") or "//" in entry or entry.endswith("/") \
            or any(ord(c) < 32 or ord(c) == 127 for c in entry) \
            or any(part in ("", ".") or part != part.strip()
                   or part.endswith(".")
                   for part in entry.split("/")):
        problems.append(f"non-portable SHA256SUMS entry name: {entry!r}")
    elif os.path.isfile(entry) and os.path.getsize(entry) == 0:
        problems.append(f"empty file in package: {entry}")
try:
    info = dict(line.split("=", 1) for line in
                pathlib.Path("build-info.txt").read_text(
                    encoding="utf-8").splitlines() if "=" in line)
except Exception:
    info = {}
    problems.append("build-info.txt unreadable")
info_version = info.get("version", "")
if not re.fullmatch(r"final[0-9]+[a-z]?", info_version):
    problems.append(f"build-info.txt version= is not finalNN: {info_version!r}")
if info.get("cache") != f"yt-cabs-{info_version}":
    problems.append(f"build-info.txt cache={info.get('cache')!r} "
                    f"!= yt-cabs-{info_version}")
if not re.fullmatch(r"[0-9]+\.[0-9]+", info.get("app", "")):
    problems.append(f"build-info.txt app= malformed: {info.get('app')!r}")
if not re.fullmatch(r"[0-9]+", info.get("code", "")):
    problems.append(f"build-info.txt code= malformed: {info.get('code')!r}")
if info_version and info_version != version:
    # final69: fatal always (was a warning without PACKAGING=1).
    problems.append(f"build-info.txt version {info_version} != "
                    f"version under test {version}")
# final66: exactly the 3 known APKs, no other .apk at any depth
# or case, in both the pre check and the end recheck.
KNOWN_APKS = {"public/downloads/yt-cabs-customer.apk",
              "public/downloads/yt-cabs-driver.apk",
              "public/downloads/yt-cabs-admin.apk"}
found_apks = set()
for root, _dirs, files in os.walk(".", followlinks=False):
    for f in files:
        if f.lower().endswith(".apk"):
            found_apks.add(os.path.relpath(os.path.join(root, f), "."))
if found_apks != KNOWN_APKS:
    problems.append(f"APKs are not exactly the 3 known names: "
                    f"extra={sorted(found_apks - KNOWN_APKS)} "
                    f"missing={sorted(KNOWN_APKS - found_apks)}")
# final69: shipped binary itself -- exists, executable, non-empty,
# listed in SHA256SUMS, hash and embedded version verified, in
# BOTH phases. A hash differing from SHA256SUMS is stale sums and
# is fatal with or without PACKAGING=1 (the old warning path
# existed only because the gate used to rebuild over the shipped
# binary; it no longer mutates the package at all).
bin_path = pathlib.Path("ytcabs-blood")
if not bin_path.is_file() or bin_path.is_symlink():
    problems.append("ytcabs-blood missing or not a regular file")
else:
    data = bin_path.read_bytes()
    if not data:
        problems.append("ytcabs-blood is empty")
    if not os.access(bin_path, os.X_OK):
        problems.append("ytcabs-blood is not executable")
    digest = hashlib.sha256(data).hexdigest()
    want = listed_hash.get("ytcabs-blood")
    if want is None:
        problems.append("SHA256SUMS has no ytcabs-blood hash")
    elif digest != want:
        problems.append(f"ytcabs-blood sha256 {digest} != SHA256SUMS "
                        f"{want} (stale SHA256SUMS: regenerate after "
                        "the final build)")
    embedded = set(re.findall(rb'"version":"(final[0-9]+[a-z]?)"', data))
    embedded = {x.decode() for x in embedded}
    if version.encode() not in data and not embedded:
        problems.append(f"ytcabs-blood embeds no {version} version "
                        "string (stale shipped binary: rebuild, "
                        "replace it deliberately, regenerate sums)")
    elif embedded and embedded != {version}:
        problems.append(f"ytcabs-blood embedded version "
                        f"{sorted(embedded)} != build-info {version} "
                        "(stale shipped binary: rebuild, replace it "
                        "deliberately, regenerate sums)")
    # Runnable check: health must answer ok; a --version/health
    # string naming a different finalNN fails, in both phases.
    # A binary that cannot exec here (wrong arch) also fails:
    # the serve-boot smoke could not pass on this host either.
    for argv in (["./ytcabs-blood", "health"],
                 ["./ytcabs-blood", "--version"]):
        try:
            out = subprocess.run(argv, capture_output=True, text=True,
                                 timeout=10)
        except OSError as exc:
            problems.append(f"{' '.join(argv)} not runnable here: {exc}")
            break
        except subprocess.TimeoutExpired:
            problems.append(f"{' '.join(argv)} timed out")
            break
        text = out.stdout + out.stderr
        named = set(re.findall(r"final[0-9]+[a-z]?", text))
        if named and named != {version}:
            problems.append(f"{' '.join(argv)} names {sorted(named)} "
                            f"!= build-info {version}")
        if argv[1] == "health" and '"ok":true' not in text:
            problems.append("ytcabs-blood health does not answer ok:true")
if problems:
    print("packaging completeness FAILED:", file=sys.stderr)
    for x in problems:
        print("  " + x, file=sys.stderr)
    sys.exit(1)
print(f"packaging completeness ok ({phase}): {len(listed)} listed "
      "files, every entry present, no unlisted extras, exactly "
      "the 3 known APKs, ytcabs-blood present/executable/non-empty/"
      "listed, no .git, no symlinks/special files, file modes "
      "checked (exec only on known executables, no setuid/setgid/"
      "sticky/world-writable)")
PYEOF2
}
packaging_check pre

# --- 0b. Dockerfile + healthcheck consistency ---------------------------
# final64: Railway's healthcheck only sees the HTTP status of
# /api/health, while the Dockerfile HEALTHCHECK also greps the body
# for "ok":true + "persistent":true. They agree only if (a) both use
# /api/health, (b) the Dockerfile keeps both body greps, and (c) the
# backend returns a non-200 status whenever persistent is false
# (backend requirement; this gate cannot prove it from config).
# final67: this gate PARSES the Dockerfile instead of grepping it.
# Comment lines are stripped before any check, so a needle that
# only appears in a comment does not count; there must be exactly
# one FROM / CMD / HEALTHCHECK (a second HEALTHCHECK would win in
# Docker and silently replace the checked one); the healthcheck
# command must be an &&-chain of one curl -f capture plus grep -q
# body checks -- `|| true`, `; true`, backgrounding, echo/printf
# needles, a grep piped into anything, or a second curl all fail.
# Durations are parsed as full Go durations (1m30s, 500ms), never
# by prefix, and --retries must be a bare integer. COPY sources
# must exist, be runtime-only (ytcabs-blood + public/), and ADD /
# COPY . / --from are rejected. .gitignore/.dockerignore are
# simulated (last-match-wins, negation, **, dir patterns): secret
# fixture paths must be ignored by both, required shipped files
# must be ignored by neither, and tests/sources/docs must be
# excluded from the Docker context.
step "Dockerfile/healthcheck/ignore consistency"
python3 - <<'PYEOF2'
import json, os, pathlib, re, shlex, sys
problems = []
def fail(msg):
    problems.append(msg)

# --- parse Dockerfile logical lines (comments stripped first) ---
raw_lines = pathlib.Path("Dockerfile").read_text(encoding="utf-8").splitlines()
logical, buf = [], ""
for line in raw_lines:
    if line.lstrip().startswith("#"):
        continue  # comment (incl. parser directives): never counts
    stripped = line.rstrip()
    if stripped.endswith("\\"):
        buf += stripped[:-1] + " "
        continue
    buf += stripped
    if buf.strip():
        logical.append(buf.strip())
    buf = ""
if buf.strip():
    logical.append(buf.strip())
instructions = []
for line in logical:
    m = re.match(r"([A-Za-z]+)\s+(.*)$", line, re.S)
    if not m:
        fail(f"Dockerfile unparseable line: {line[:60]!r}")
        continue
    instructions.append((m.group(1).upper(), m.group(2).strip()))
by_kw = {}
for kw, rest in instructions:
    by_kw.setdefault(kw, []).append(rest)
for kw in ("FROM", "CMD", "HEALTHCHECK", "USER", "EXPOSE", "WORKDIR"):
    if len(by_kw.get(kw, [])) != 1:
        fail(f"Dockerfile must have exactly one {kw} "
             f"(found {len(by_kw.get(kw, []))})")
if by_kw.get("ADD"):
    fail("Dockerfile ADD is forbidden (URL fetch / archive extract); use COPY")
order = [kw for kw, _ in instructions]
if "HEALTHCHECK" in order and "FROM" in order \
        and order.index("HEALTHCHECK") < order.index("FROM"):
    fail("Dockerfile HEALTHCHECK before FROM")

# FROM: pinned, never latest / untagged.
if by_kw.get("FROM"):
    toks = [t for t in shlex.split(by_kw["FROM"][0])
            if not t.startswith("--")]
    image = toks[0] if toks else ""
    if "@sha256:" not in image:
        last = image.rsplit("/", 1)[-1]
        if ":" not in last or last.rsplit(":", 1)[-1] in ("", "latest"):
            fail(f"Dockerfile FROM image not pinned to a release tag: {image!r}")
# CMD: exec form naming the shipped binary.
if by_kw.get("CMD"):
    cmd = by_kw["CMD"][0]
    if not cmd.startswith("["):
        fail("Dockerfile CMD must be exec form [...]")
    else:
        try:
            argv = json.loads(cmd)
        except Exception:
            argv = []
            fail("Dockerfile CMD exec form is not valid JSON")
        if not any("ytcabs-blood" in str(a) for a in argv):
            fail("Dockerfile CMD does not run ytcabs-blood")
# ENV PORT vs EXPOSE agreement.
env_port = None
for rest in by_kw.get("ENV", []):
    for tok in shlex.split(rest):
        if tok.startswith("PORT="):
            env_port = tok.split("=", 1)[1]
exposed = set()
for rest in by_kw.get("EXPOSE", []):
    for tok in shlex.split(rest):
        exposed.add(tok.split("/")[0])
if env_port and env_port not in exposed:
    fail(f"Dockerfile ENV PORT={env_port} not in EXPOSE {sorted(exposed)}")
if not exposed:
    fail("Dockerfile exposes no port")
# COPY: runtime-only sources that exist; no glob/dot/from.
copy_sources = []
for rest in by_kw.get("COPY", []):
    toks = shlex.split(rest)
    flags = [t for t in toks if t.startswith("--")]
    args = [t for t in toks if not t.startswith("--")]
    for flag in flags:
        if flag.startswith("--from"):
            fail("Dockerfile COPY --from is forbidden (single-stage image)")
        elif not (flag.startswith("--chown=") or flag.startswith("--chmod=")):
            fail(f"Dockerfile COPY unknown flag: {flag}")
    if len(args) < 2:
        fail(f"Dockerfile COPY needs source(s) + dest: {rest!r}")
        continue
    sources, dest = args[:-1], args[-1]
    if not dest.startswith("/"):
        fail(f"Dockerfile COPY dest not absolute: {dest!r}")
    for src in sources:
        copy_sources.append(src)
        if src in (".", "./", "*", "**") or any(c in src for c in "*?["):
            fail(f"Dockerfile COPY source is a glob/dot (whole context "
                 f"would ship): {src!r}")
        elif src.startswith("/") or ".." in pathlib.PurePosixPath(src).parts:
            fail(f"Dockerfile COPY source escapes context: {src!r}")
        elif not (src == "ytcabs-blood" or src == "public"
                  or src.startswith("public/")):
            fail(f"Dockerfile COPY source is not runtime-only "
                 f"(ytcabs-blood + public/ only): {src!r}")
        elif not os.path.lexists(src):
            fail(f"Dockerfile COPY source missing on disk: {src!r}")
        if re.search(r"(?i)secret|password|credential|\.env|data\.json"
                     r"|id_rsa|\.pem$|\.key$", src):
            fail(f"Dockerfile COPY source looks secret/data: {src!r}")
for needed in ("ytcabs-blood", "public"):
    if needed not in copy_sources:
        fail(f"Dockerfile does not COPY {needed}")

# --- HEALTHCHECK: exactly one, strict flags, real command chain ---
budget = None
if len(by_kw.get("HEALTHCHECK", [])) == 1:
    hc = by_kw["HEALTHCHECK"][0]
    if hc.upper() == "NONE":
        fail("Dockerfile HEALTHCHECK NONE disables the healthcheck")
    m = re.match(r"((?:--[A-Za-z-]+=[^\s]+\s+)*)CMD\s+(.*)$", hc, re.S)
    if not m:
        fail("Dockerfile HEALTHCHECK must be: HEALTHCHECK --flags CMD <shell chain>")
    else:
        flag_text, cmd = m.group(1), m.group(2).strip()
        flags = {}
        for tok in flag_text.split():
            name, _, value = tok[2:].partition("=")
            if name in flags:
                fail(f"Dockerfile HEALTHCHECK duplicate flag --{name}")
            flags[name] = value
        for name in flags:
            if name not in ("interval", "timeout", "start-period", "retries"):
                fail(f"Dockerfile HEALTHCHECK unknown flag --{name}")
        for name in ("interval", "timeout", "start-period", "retries"):
            if name not in flags:
                fail(f"Dockerfile HEALTHCHECK missing explicit --{name} "
                     "(defaults must not drift silently)")
        def duration(name):
            # Full Go duration: 30s, 1m30s, 500ms, 1.5s. A bare
            # number, a prefix match (1m of 1m30s), or junk (30x)
            # all fail instead of silently using a default.
            value = flags.get(name, "")
            if not re.fullmatch(r"(\d+(?:\.\d+)?(?:ns|us|µs|ms|s|m|h))+", value):
                fail(f"Dockerfile HEALTHCHECK --{name}={value!r} is not "
                     "a full duration with unit (e.g. 30s, 1m30s)")
                return None
            total = 0.0
            for num, unit in re.findall(r"(\d+(?:\.\d+)?)(ns|us|µs|ms|s|m|h)", value):
                total += float(num) * {"ns": 1e-9, "us": 1e-6, "µs": 1e-6,
                                        "ms": 1e-3, "s": 1, "m": 60,
                                        "h": 3600}[unit]
            return total
        interval = duration("interval")
        timeout_s = duration("timeout")
        start = duration("start-period")
        retries = None
        if "retries" in flags:
            if not re.fullmatch(r"[0-9]+", flags["retries"]):
                fail(f"Dockerfile HEALTHCHECK --retries={flags['retries']!r} "
                     "is not a bare integer")
            else:
                retries = int(flags["retries"])
        if interval is not None and interval < 1:
            fail("Dockerfile HEALTHCHECK --interval < 1s")
        if timeout_s is not None and timeout_s < 1:
            fail("Dockerfile HEALTHCHECK --timeout < 1s")
        if retries is not None and retries < 1:
            fail("Dockerfile HEALTHCHECK --retries < 1")
        if None not in (interval, start, retries):
            budget = start + interval * retries
        # Command chain: no masking operators, no comment needles.
        if cmd.startswith("["):
            fail("Dockerfile HEALTHCHECK CMD must be shell form "
                 "(grep body checks need a shell pipeline)")
        for bad, why in (("||", "|| masks a failed check (e.g. || true)"),
                         (";", "; masks all but the last command"),
                         ("#", "# comments out the rest of the check"),
                         ("`", "backtick substitution in healthcheck"),
                         (">", "redirection in healthcheck"),
                         ("\n", "newline in healthcheck")):
            if bad in cmd:
                fail(f"Dockerfile HEALTHCHECK contains {bad!r}: {why}")
        if re.search(r"(?<!&)&(?!&)", cmd):
            fail("Dockerfile HEALTHCHECK backgrounds a command with &")
        if re.search(r"\bexit\s+0\b", cmd):
            fail("Dockerfile HEALTHCHECK contains exit 0")
        if cmd.count("$(") != 1 or not re.search(r"\$\(\s*curl\b", cmd):
            fail("Dockerfile HEALTHCHECK must capture exactly one "
                 "$(curl ...) and nothing else in $()")
        if len(re.findall(r"\bcurl\b", cmd)) != 1:
            fail("Dockerfile HEALTHCHECK must call curl exactly once")
        curl_m = re.search(r"\bcurl\b([^)]*)\)", cmd)
        curl_args = curl_m.group(1) if curl_m else ""
        flag_toks = [t for t in shlex.split(curl_args) if t.startswith("-")]
        if not any(t == "--fail" or (not t.startswith("--") and "f" in t[1:])
                   for t in flag_toks):
            fail("Dockerfile HEALTHCHECK curl lacks -f/--fail "
                 "(HTTP error status would pass)")
        if any(t in ("-k", "--insecure") for t in flag_toks):
            fail("Dockerfile HEALTHCHECK curl must not use -k/--insecure")
        if cmd.count("/api/health") != 1 or not re.search(
                r"https?://(127\.0\.0\.1|localhost)"
                r"(:\$\{PORT:-\d+\}|:\d+)?/api/health(?=[\"'\s]|$)", cmd):
            fail("Dockerfile HEALTHCHECK curl must call exactly "
                 "http://127.0.0.1:${PORT:-8080}/api/health")
        var_m = re.match(r"([A-Za-z_][A-Za-z0-9_]*)=\$\(\s*curl\b", cmd)
        if not var_m:
            fail("Dockerfile HEALTHCHECK must capture curl output: "
                 "h=$(curl -fsS .../api/health) && printf ... | grep -q ...")
        var = var_m.group(1) if var_m else "h"
        segments = [seg.strip() for seg in cmd.split("&&")]
        if len(segments) < 3:
            fail("Dockerfile HEALTHCHECK must be an && chain: curl "
                 "capture && ok grep && persistent grep")
        grep_needles = []
        for i, seg in enumerate(segments):
            parts = [part.strip() for part in seg.split("|")]
            for j, part in enumerate(parts):
                head = part.split(None, 1)[0] if part else ""
                if i == 0 and j == 0 and re.match(
                        r"[A-Za-z_][A-Za-z0-9_]*=\$\(\s*curl\b", part):
                    continue
                if head == "printf" and j < len(parts) - 1:
                    if not re.search(r"\$\{?" + re.escape(var) + r"\}?", part):
                        fail("Dockerfile HEALTHCHECK printf does not print "
                             f"the captured ${var} health body")
                    continue
                if head == "grep" and j == len(parts) - 1:
                    gm = re.fullmatch(
                        r"grep\s+(?:-[A-Za-z]+\s+)*-[A-Za-z]*q[A-Za-z]*\s+"
                        r"(['\"])(.*)\1", part)
                    if not gm:
                        fail(f"Dockerfile HEALTHCHECK grep segment is not "
                             f"exactly grep -q '<needle>': {part!r}")
                    else:
                        grep_needles.append(gm.group(2))
                    continue
                fail(f"Dockerfile HEALTHCHECK segment is not part of the "
                     f"curl/grep chain (echo/true/pipe-mask?): {seg!r}")
        for needle in ('"ok":true', '"persistent":true'):
            if grep_needles.count(needle) != 1:
                fail(f"Dockerfile HEALTHCHECK must grep -q {needle} exactly "
                     "once as a real &&-chained command (a comment/echo "
                     "mention does not count)")
            if cmd.count(needle) != 1:
                fail(f"Dockerfile HEALTHCHECK mentions {needle} outside "
                     "its grep check")

# --- railway.json agreement ---
try:
    railway = json.loads(pathlib.Path("railway.json").read_text(encoding="utf-8"))
except Exception as exc:
    railway = {}
    fail(f"railway.json unreadable: {exc}")
build_cfg = railway.get("build", {})
if build_cfg.get("builder") != "DOCKERFILE" \
        or build_cfg.get("dockerfilePath") != "Dockerfile":
    fail("railway.json build must be DOCKERFILE builder + Dockerfile path")
deploy = railway.get("deploy", {})
if deploy.get("healthcheckPath") != "/api/health":
    fail("railway.json deploy.healthcheckPath is not /api/health")
timeout = deploy.get("healthcheckTimeout")
if not isinstance(timeout, int) or isinstance(timeout, bool) or timeout < 1:
    fail(f"railway.json healthcheckTimeout is not a positive integer: {timeout!r}")
elif budget is not None and timeout < budget:
    fail(f"railway healthcheckTimeout {timeout}s < Dockerfile health "
         f"budget {budget:g}s (start-period + interval x retries)")
if deploy.get("restartPolicyType") != "ON_FAILURE":
    fail("railway.json restartPolicyType is not ON_FAILURE")
max_retries = deploy.get("restartPolicyMaxRetries")
if not isinstance(max_retries, int) or isinstance(max_retries, bool) \
        or max_retries < 1:
    fail("railway.json restartPolicyMaxRetries is not a positive integer")

# --- ignore-file simulation -------------------------------------------
def glob_regex(pat):
    out, i = "", 0
    while i < len(pat):
        c = pat[i]
        if pat.startswith("**/", i):
            out += "(?:.*/)?"; i += 3
        elif pat.startswith("/**", i) and i + 3 == len(pat):
            out += "(?:/.*)?"; i += 3
        elif pat.startswith("**", i):
            out += ".*"; i += 2
        elif c == "*":
            out += "[^/]*"; i += 1
        elif c == "?":
            out += "[^/]"; i += 1
        elif c == "[":
            j = pat.find("]", i + 1)
            if j < 0:
                out += re.escape(c); i += 1
            else:
                inner = pat[i + 1:j]
                if inner.startswith("!"):
                    inner = "^" + inner[1:]
                out += "[" + inner + "]"; i = j + 1
        else:
            out += re.escape(c); i += 1
    try:
        return re.compile("^" + out + "$")
    except re.error:
        # final69: an invalid class (e.g. [z-a]) must reach the Go
        # Match validator below as a clean failure, not crash the
        # simulation with a Python re traceback. Never matches.
        return re.compile(r"(?!x)x")

def load_ignore(name):
    rules = []
    for line in pathlib.Path(name).read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        neg = line.startswith("!")
        pat = line[1:] if neg else line
        dir_only = pat.endswith("/")
        core = pat.rstrip("/")
        anchored = core.startswith("/") or "/" in core
        core = core.lstrip("/")
        rules.append((neg, dir_only, anchored, glob_regex(core)))
    return rules

def is_ignored(rules, path, git):
    ignored = False
    prefixes = ["/".join(path.split("/")[:k])
                for k in range(1, len(path.split("/")) + 1)]
    for neg, dir_only, anchored, rx in rules:
        matched = False
        for idx, prefix in enumerate(prefixes):
            is_dir_prefix = idx < len(prefixes) - 1
            if dir_only and not is_dir_prefix and prefix != path:
                continue
            if anchored:
                hit = bool(rx.match(prefix))
            elif git:
                hit = bool(rx.match(prefix.rsplit("/", 1)[-1]))
            else:  # docker: no-slash pattern matches at context root
                hit = bool(rx.match(prefix)) and "/" not in prefix
            if hit:
                # A pattern matching a parent directory ignores the
                # whole subtree; matching the path itself counts too.
                matched = True
                break
        if matched:
            ignored = not neg
    return ignored

# final69: Go filepath.Match pattern validation for .dockerignore.
# Railway/Docker parse ignore patterns with Go Match semantics, NOT
# Python fnmatch: inside [...] a '-' must form a valid lo-hi range
# (lo <= hi, '-' never first/last), '^' negates, '\' escapes, and an
# unclosed/empty class or a dangling '\' is ErrBadPattern. The old
# blacklist shipped [-_] classes and broke the Railway build while
# the Python simulation above happily accepted them, so validate
# the syntax explicitly here. '**' path components are a Docker
# patternmatcher extension on top of Match and stay allowed.
def go_match_error(pat):
    if not pat:
        return "empty pattern"
    if "\x00" in pat:
        return "NUL in pattern"
    def class_char(j):
        # One class element char at j: '-' and ']' are only allowed
        # escaped; returns (char, next_index) or (None, j).
        if j >= len(pat):
            return None, j
        if pat[j] == "\\":
            if j + 1 >= len(pat):
                return None, j
            return pat[j + 1], j + 2
        if pat[j] in "-]":
            return None, j
        return pat[j], j + 1
    i, n = 0, len(pat)
    while i < n:
        c = pat[i]
        if c == "\\":
            if i + 1 >= n:
                return "dangling escape"
            i += 2
        elif c == "[":
            i += 1
            if i < n and pat[i] == "^":
                i += 1
            ranges = 0
            while True:
                if i >= n:
                    return "unclosed character class"
                if pat[i] == "]" and ranges:
                    i += 1
                    break
                lo, i = class_char(i)
                if lo is None:
                    return ("bad character class element (leading/"
                            "trailing '-' or empty class, e.g. [-_])")
                if i < n and pat[i] == "-":
                    hi, i = class_char(i + 1)
                    if hi is None:
                        return "bad character range (trailing '-' or missing hi)"
                    if ord(lo) > ord(hi):
                        return f"invalid character range {lo}-{hi} (lo > hi)"
                ranges += 1
        else:
            i += 1
    return None

docker_patterns = []
for _line in pathlib.Path(".dockerignore").read_text(
        encoding="utf-8").splitlines():
    _line = _line.strip()
    if _line and not _line.startswith("#"):
        docker_patterns.append(_line)
for pat in docker_patterns:
    err = go_match_error(pat[1:] if pat.startswith("!") else pat)
    if err:
        fail(f".dockerignore pattern {pat!r} is invalid under Go "
             f"filepath.Match semantics: {err} "
             "(Railway build would break)")
# Validator self-test: the exact shapes that broke Railway, plus
# other ErrBadPattern forms, must be rejected; valid classes and
# the shipped whitelist shapes must be accepted.
for bad_pat in ("[-_]", "[z-a]", "[a-]", "[-a]", "[]", "[^]",
                "[abc", "abc\\", "[\\]"):
    if go_match_error(bad_pat) is None:
        fail(f"go_match_error validator accepted bad pattern "
             f"{bad_pat!r} (validator regression)")
for good_pat in ("**", "public/**", "public/**/*.json", "[a-z]",
                 "[^a-z]", "[abc]", "[a-cx-z]", "ytcabs-blood",
                 "public/**/*[A-Z]*", "public/**/.*"):
    if go_match_error(good_pat) is not None:
        fail(f"go_match_error validator rejected valid pattern "
             f"{good_pat!r}: {go_match_error(good_pat)}")

# final69 whitelist shape: ignore everything first, then re-include
# ONLY Dockerfile + ytcabs-blood + public/ (plus the manifest, the
# three known APKs and vendor/leaflet/LICENSE restored after the
# public/ data/case-variant exclusions).
# Any other '!' re-inclusion, or a return to a huge blacklist,
# fails here instead of silently widening the build context.
if not docker_patterns or docker_patterns[0] not in ("**", "*"):
    fail(".dockerignore must start by ignoring everything "
         "(** or *) before the whitelist re-inclusions")
allowed_neg = {"!Dockerfile", "!ytcabs-blood", "!public/",
               "!public/**", "!public/manifest.json",
               "!public/vendor/leaflet/LICENSE",
               "!public/downloads/yt-cabs-customer.apk",
               "!public/downloads/yt-cabs-driver.apk",
               "!public/downloads/yt-cabs-admin.apk"}
neg_patterns = [p for p in docker_patterns if p.startswith("!")]
for needed in ("!Dockerfile", "!ytcabs-blood", "!public/",
               "!public/**"):
    if needed not in neg_patterns:
        fail(f".dockerignore whitelist is missing {needed}")
for pat in neg_patterns:
    if pat not in allowed_neg:
        fail(f".dockerignore re-includes non-whitelisted path: {pat}")
if len(docker_patterns) > 80:
    fail(f".dockerignore has {len(docker_patterns)} patterns; the "
         "final69 whitelist must stay minimal (<= 80), "
         "not grow back into a blacklist")
docker_rules = load_ignore(".dockerignore")
for path in ("Dockerfile", "ytcabs-blood", "public/index.html",
             "public/app.js", "public/sw.js", "public/manifest.json",
             "public/icons/logo.png",
             "public/vendor/leaflet/leaflet.js",
             "public/vendor/leaflet/LICENSE",
             "public/downloads/yt-cabs-customer.apk",
             "public/downloads/yt-cabs-driver.apk",
             "public/downloads/yt-cabs-admin.apk"):
    if is_ignored(docker_rules, path, git=False):
        fail(f".dockerignore whitelist excludes required "
             f"runtime file: {path}")
for path in ("data.json", ".env", "ytcabs/api.blood",
             "ytcabs/main.blood", "test.sh", "offline-test.js",
             "public/data.json", "public/uploads/photo.jpg",
             "public/app.db", "public/.env",
             "public/credentials.json", "public/session-secret",
             "public/users.json", "public/downloads/evil.apk",
             # final69 case variants: Docker matching is
             # case-sensitive, so every one of these leaked into
             # the image under the final68 lowercase-only patterns.
             "public/SECRET.txt", "public/Secret.JSON", "public/.ENV",
             "public/DATA.JSON", "public/Users.JSON", "public/ID_RSA",
             "public/key.PEM", "public/TOKEN.txt",
             "public/Admin-Password", "public/SERVICE_ACCOUNT.JSON",
             "public/dump.SQL", "public/signing.P12",
             "public/downloads/EVIL.APK", "public/MANIFEST.JSON",
             "public/SeCrEt.TXT", "public/.netrc", "public/.hidden",
             "public/passwd", "public/apikey.js", "public/kubeconfig",
             ".git/config", "README.md", "build-info.txt"):
    if not is_ignored(docker_rules, path, git=False):
        fail(f".dockerignore whitelist leaks non-runtime "
             f"or secret/data path: {path}")

git_rules = load_ignore(".gitignore")
docker_rules = load_ignore(".dockerignore")
SECRET_PATHS = ["data.json", "data.jsonl", "public/data.jsonl",
                "public/users.tsv", "users.xlsx", "public/users.xlsx",
                "trips.json", "public/trips.json", "service_account.json",
                "public/service_account.json", "my_id_rsa",
                "public/my_id_rsa", "public/id_rsa", "credentials.json",
                "public/credentials.json", ".env", "public/.env.production",
                "env.production", "backup.zip", "public/downloads/evil.apk",
                "password.txt", "public/password.txt", "secrets.json",
                "dump.sql", "signing.p12", ".envrc", "public/users.json",
                "prod-data.json", "public/session-secret",
                "public/admin-password", "users.json", "export.csv",
                "public/customers.json", "id_ed25519", "mykeystore",
                "bundle.tar.gz", "public/token.txt",
                # final69 case variants (both ignore files).
                "public/SECRET.txt", "public/Secret.JSON",
                "public/.ENV", "public/DATA.JSON", "public/Users.JSON",
                "public/ID_RSA", "public/key.PEM", "public/TOKEN.txt",
                "public/Admin-Password",
                "public/SERVICE_ACCOUNT.JSON", "public/dump.SQL",
                "public/signing.P12", "public/downloads/EVIL.APK",
                "public/.netrc", "public/passwd", "public/apikey.js",
                "public/kubeconfig"]
for path in SECRET_PATHS:
    if not is_ignored(git_rules, path, git=True):
        fail(f".gitignore does not ignore secret/data path: {path}")
    if not is_ignored(docker_rules, path, git=False):
        fail(f".dockerignore does not ignore secret/data path: {path}")
REQUIRED_PATHS = ["Dockerfile", "ytcabs-blood", "public/index.html",
                  "public/app.js", "public/sw.js", "public/manifest.json",
                  "public/downloads/yt-cabs-customer.apk",
                  "public/downloads/yt-cabs-driver.apk",
                  "public/downloads/yt-cabs-admin.apk",
                  "public/vendor/leaflet/leaflet.js",
                  "public/vendor/leaflet/LICENSE", "public/home.html",
                  "public/booking-new.css", "public/theme.css",
                  "public/design-new.css"]
for path in REQUIRED_PATHS:
    if is_ignored(docker_rules, path, git=False):
        fail(f".dockerignore ignores required runtime file: {path}")
    if is_ignored(git_rules, path, git=True):
        fail(f".gitignore ignores required shipped file: {path}")
for path in ["test.sh", "offline-test.js", "build-info.txt", "SHA256SUMS",
             "railway.json", ".gitignore", ".dockerignore",
             "ytcabs/api.blood", "make-chunks.py", "loader-template.js"]:
    if is_ignored(git_rules, path, git=True):
        fail(f".gitignore ignores required package file: {path}")
for path in ["test.sh", "offline-test.js", "ytcabs/api.blood",
             "README.md", "make-chunks.py", "build-info.txt", "SHA256SUMS"]:
    if not is_ignored(docker_rules, path, git=False):
        fail(f".dockerignore does not exclude non-runtime file: {path}")
# Packaging completeness vs ignore files: no SHA256SUMS-listed
# file may be git-ignored (it would silently drop out of the repo
# deploy), and no runtime file (binary, public/, Dockerfile) may
# be docker-ignored (it would silently drop out of the image).
if pathlib.Path("SHA256SUMS").is_file():
    for line in pathlib.Path("SHA256SUMS").read_text(
            encoding="utf-8").splitlines():
        m = re.fullmatch(r"[0-9a-f]{64} [ *](.+)", line)
        if not m:
            continue
        entry = m.group(1)
        if is_ignored(git_rules, entry, git=True):
            fail(f".gitignore ignores SHA256SUMS-listed file: {entry}")
        if (entry == "ytcabs-blood" or entry == "Dockerfile"
                or entry.startswith("public/")) \
                and is_ignored(docker_rules, entry, git=False):
            fail(f".dockerignore ignores runtime file: {entry}")

problems = list(dict.fromkeys(problems))
if problems:
    print("Dockerfile/healthcheck/ignore consistency FAILED:", file=sys.stderr)
    for x in problems:
        print("  " + x, file=sys.stderr)
    sys.exit(1)
print("Dockerfile/healthcheck/ignore consistency ok: one pinned FROM, "
      "runtime-only COPY, one parsed HEALTHCHECK (curl -f /api/health "
      "&& grep ok+persistent, no ||/;/comment needles, durations "
      "parsed), railway timeout covers budget, ignore files simulated "
      "(secret paths incl. case variants ignored, required files "
      "kept), final69 .dockerignore whitelist + Go filepath.Match "
      "pattern validation ok (no [-_] classes)")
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

step "blood build (temp outside package, hash-match shipped)"
# final69 NON-MUTATING gate: the fresh build goes to the mktemp
# dir, never into the package (the old gate mv-ed it over
# ./ytcabs-blood, staling SHA256SUMS on every run and hiding a
# stale shipped binary). The Blood build is deterministic, so
# the fresh binary must hash-match the shipped one exactly: a
# mismatch means the shipped binary is stale for the packaged
# source (or the toolchain drifted) -- rebuild, replace
# ./ytcabs-blood deliberately OUTSIDE this gate, regenerate
# SHA256SUMS, re-run. Nothing here writes into the package.
BUILD_TMP=$(mktemp "$TMP/ytcabs-blood-fresh.XXXXXX")
(cd ytcabs && "$BLOOD_BIN" build ytcabs.main -o "$BUILD_TMP")
chmod +x "$BUILD_TMP"
"$BUILD_TMP" health | grep -q '"ok":true' || fail "freshly built binary health check failed"
"$BUILD_TMP" demo >/dev/null || fail "freshly built binary demo failed"
fresh_hash=$(sha256sum "$BUILD_TMP" | cut -d' ' -f1)
shipped_hash=$(sha256sum ./ytcabs-blood | cut -d' ' -f1)
[ "$fresh_hash" = "$shipped_hash" ] \
  || fail "fresh build sha256 $fresh_hash != shipped ytcabs-blood $shipped_hash (stale shipped binary or toolchain drift: rebuild, replace ./ytcabs-blood deliberately outside the gate, regenerate SHA256SUMS)"
echo "fresh build hash-matches shipped ytcabs-blood: $shipped_hash"
rm -f "$BUILD_TMP"
BUILD_TMP=""
./ytcabs-blood health
./ytcabs-blood demo >/dev/null
INTERVAL=0 ./watch.sh 5

# --- 6. secret / owner-name / owner-plate scan --------------------------
# Patterns are assembled from char codes at runtime so neither the
# owner name nor the owner plate appears as a literal in this script
# (or in logs): hits print file + label only, never the matched text.
# Only the 3 known APKs are excluded from content scan -- they are
# pinned by SHA-256 + listing/manifest-checked below; any extra
# .apk, any other archive, and any .git fail by name here.
step "secret/name/plate scan"
python3 - <<'PYEOF'
import bz2, gzip, io, lzma, os, pathlib, re, sys, tarfile, zipfile
name = "".join(map(chr, [80, 111, 110, 110, 117, 118, 101, 108]))
core = "".join(map(chr, [84, 78, 52, 55, 67, 87, 52, 51, 56, 56]))
plate = r"%s[ -]?%s[ -]?%s[ -]?%s" % (core[0:2], core[2:4], core[4:6], core[6:10])
patterns = {
    "owner-name": re.compile(re.escape(name), re.I),
    "owner-plate": re.compile(plate, re.I),
    "razorpay-key": re.compile(r"rzp_(live|test)_[A-Za-z0-9]{8,}"),
    "openai-style-key": re.compile(r"\bsk-[A-Za-z0-9_-]{20,}"),
    "stripe-secret-key": re.compile(r"\b[sr]k_(live|test)_[A-Za-z0-9]{16,}"),
    "stripe-webhook-secret": re.compile(r"\bwhsec_[A-Za-z0-9]{16,}"),
    "google-api-key": re.compile(r"AIza[0-9A-Za-z_-]{20,}"),
    "groq-key": re.compile(r"\bgsk_[A-Za-z0-9]{20,}"),
    "huggingface-token": re.compile(r"\bhf_[A-Za-z0-9]{20,}"),
    "github-token": re.compile(r"\bgh[pousr]_[A-Za-z0-9]{20,}"),
    "github-pat": re.compile(r"\bgithub_pat_[A-Za-z0-9_]{20,}"),
    "aws-key-id": re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    "private-key": re.compile(r"BEGIN [A-Z ]*PRIVATE KEY"),
    "slack-token": re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}"),
    "jwt-token": re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b"),
    "bearer-token": re.compile(r"(?i)\bBearer\s+[A-Za-z0-9._~+/=-]{16,}"),
    "basic-auth": re.compile(
        r"(?i)\bAuthorization\s*[:=]\s*[\"']?Basic\s+[A-Za-z0-9+/]{8,}={0,2}"
        r"|[\"']Basic\s+[A-Za-z0-9+/]{12,}={0,2}[\"']"),
    "x-api-key-header": re.compile(
        r"(?i)[\"']x-api-key\s*:\s*[A-Za-z0-9._~+/=-]{16,}"
        r"|[\"']?x-api-key[\"']?\s*[:=]\s*[\"'`]([^\"'`\s]{12,})[\"'`]"),
    "url-credentials": re.compile(
        r"\b[a-z][a-z0-9+.-]*://[^\s/@:\"']+:[^\s/@\"']{4,}@"),
}
# final66: generic secret ASSIGNMENTS, broadened after the final65
# deep check found evasions. Covered now: passphrase/pwd/passwd/
# api-key/client-secret/webhook-secret/token/secret/password
# names, symbol-bearing values (quoted values may contain any
# printable except the quote itself, spaces included), short
# high-entropy quoted values, long numeric values (quoted or
# bare), bare unquoted values with symbols, env-style bare lines,
# environ[...] and setenv(...) literal assignments, := / =>
# separators, and UTF-16LE/BE-encoded copies (see scan_bytes).
# A value is exempt only when it is filler-only (see
# is_placeholder): filler words spliced onto a non-trivial digit
# run or a real-looking segment no longer exempt it. Values are
# never printed, only file+label.
FILLER = {
    "example", "examples", "dummy", "fake", "sample", "placeholder",
    "redacted", "changeme", "change", "me", "your", "yours", "my",
    "the", "a", "an", "api", "key", "keys", "secret", "secrets",
    "token", "tokens", "password", "passwd", "passphrase", "pwd",
    "session", "auth",
    "access", "refresh", "client", "webhook", "private", "public",
    "test", "testing", "tests", "dev", "development", "local",
    "demo", "default", "insert", "enter", "replace", "here",
    "value", "values", "xxx", "xxxx", "x", "abc", "abcd", "foo",
    "bar", "baz", "admin", "user", "username", "name", "id",
    "code", "credential", "credentials", "signing", "encryption",
    "account", "service", "provider", "razorpay", "mistral",
    "gemini", "groq", "openrouter", "cerebras", "cohere",
    "together", "huggingface", "cloudflare", "turnstile", "rzp",
    "yt", "cabs", "app", "strong", "weak", "random", "actual",
    "string", "only", "fixture",
    "generic", "assignment",
    "none", "null", "undefined", "empty", "missing",
    "unknown", "todo", "fixme", "keystore", "bearer", "basic",
}

def _trivial_digits(run):
    # A digit run is filler only when short, one repeated digit,
    # or a plain ascending/descending sequence. A long
    # non-trivial run is entropy, however many filler words are
    # spliced around it (final66: no test-word bypass).
    if len(run) <= 3 or len(set(run)) == 1:
        return True
    ds = [int(c) for c in run]
    return (all(ds[i + 1] == (ds[i] + 1) % 10
                for i in range(len(ds) - 1))
            or all(ds[i + 1] == (ds[i] - 1) % 10
                   for i in range(len(ds) - 1)))

def is_placeholder(value):
    v = value.strip()
    if not v:
        return True
    if re.fullmatch(r"\$\{[A-Za-z_][A-Za-z0-9_]*\}", v):
        return True
    if re.fullmatch(r"\$[A-Za-z_][A-Za-z0-9_]*", v):
        return True
    m = re.fullmatch(r"<([^<>]*)>", v)
    if m:
        return is_placeholder(m.group(1))
    if re.fullmatch(r"[.\-_*xX0-9 ]+", v):
        # Dots/x filler, but a long numeric value is a real
        # numeric secret, not a placeholder.
        return all(_trivial_digits(r) for r in re.findall(r"[0-9]+", v)) \
            and len(re.sub(r"[^0-9]", "", v)) < 8
    # Any symbol beyond separators means a real value (a symbol
    # password made of a filler word plus digits is still caught).
    if re.search(r"[^A-Za-z0-9\-_./ ]", v):
        return False
    if not all(_trivial_digits(r) for r in re.findall(r"[0-9]+", v)):
        return False
    words = re.findall(r"[A-Za-z]+", v)
    if words and all(w.lower() in FILLER or set(w.lower()) == {"x"}
                     for w in words):
        return True
    return False

def classes(value):
    n = 0
    if re.search(r"[a-z]", value):
        n += 1
    if re.search(r"[A-Z]", value):
        n += 1
    if re.search(r"[0-9]", value):
        n += 1
    if re.search(r"[^A-Za-z0-9]", value):
        n += 1
    return n

def is_real_value(value, kind, quoted=False):
    v = value.strip()
    if len(set(v)) <= 3 or is_placeholder(v):
        return False
    # Long numeric values are real secrets (numeric password /
    # token), quoted or bare; trivial sequences were already
    # exempted as placeholders above.
    if v.isdigit():
        return len(v) >= (6 if kind == "password" else 8)
    if kind == "password":
        if len(v) >= 12 or (len(v) >= 8 and classes(v) >= 3):
            return True
        # Short quoted password/passphrase/pwd literal with mixed
        # letters+digits (bare prose mentions keep the higher bar
        # so leak-filter examples in comments do not false-fire).
        return quoted and len(v) >= 9 and classes(v) >= 2 \
            and bool(re.search(r"[0-9]", v))
    # Token/secret/key literals never contain whitespace; prose in
    # docs or in the built binary mentioning a token is not a leak.
    if re.search(r"\s", v):
        return False
    if len(v) >= 12:
        return True
    # Short high-entropy quoted token/secret/key literal.
    return quoted and len(v) >= 8 and classes(v) >= 3

# final67: camelCase and concatenated names are secret names too
# (sessionSecret, adminPassword, razorpaySecret, dataEncryptionKey,
# geminiApiKey, accessToken, sessionsecret, adminpassword,
# dataencryptionkey, cfg.sessionSecret). The camel alternative is
# case-SENSITIVE ((?-i:...)) so secretary/tokenize/passwordless do
# not match: a capitalised Secret/Password/Token/Key component (or
# the whole concatenated word) must end the name, optionally with
# a Value/Key/Hash suffix or digits. Dot/hyphen before the name no
# longer exempts it (cfg.sessionSecret = ... is an assignment).
SECRET_NAME = (
    r"(?:(?:[A-Za-z0-9]+[_.\-])*(?:api[_.\-]?key|apikey|"
    r"access[_.\-]?key|secret[_.\-]?key|private[_.\-]?key|"
    r"encryption[_.\-]?key|signing[_.\-]?key|auth[_.\-]?key|"
    r"client[_.\-]?secret|webhook[_.\-]?secret|"
    r"(?:mistral|gemini|groq|openrouter|cerebras|cohere|together|"
    r"huggingface|cloudflare|razorpay|turnstile)[_.\-]?key|"
    r"passphrase|password|passwd|pwd|token|secret|"
    r"admin[_.\-]?pass)"
    r"|(?-i:[A-Za-z][A-Za-z0-9]*?(?:Secret|Password|Passphrase|"
    r"Passwd|Pwd|Token|ApiKey|AccessKey|PrivateKey|EncryptionKey|"
    r"SigningKey|AuthKey|EncKey|MacKey|AdminPassword|AdminPass)"
    r"(?:Value|Key|Hash)?)"
    r"|[A-Za-z0-9]*?(?:secret|password|passphrase|passwd|token|"
    r"apikey|accesskey|privatekey|encryptionkey|signingkey|"
    r"authkey|enckey|mackey|adminpassword))\d*")
ASSIGN_RE = re.compile(
    r"(?i)(?<![A-Za-z0-9_/])[\"']?(" + SECRET_NAME + r")[\"']?\s*(?::=|=>|[:=])\s*"
    r"(?:\"([^\"\n\x00-\x1f\x7f]{6,200})\"|'([^'\n]{6,200})'|`([^`\n\x00-\x1f\x7f]{6,200})`)")
BARE_ASSIGN_RE = re.compile(
    r"(?i)(?<![A-Za-z0-9_/])(" + SECRET_NAME + r")"
    r"\s*(?::=|=>|[:=])\s*([A-Za-z0-9!@#$%^*_~+./=\-]{8,})")
ENVIRON_RE = re.compile(
    r"(?i)\[\s*[\"']([A-Za-z0-9_.\-]*(?:token|secret|password|"
    r"passwd|passphrase|pwd|api[_.\-]?key|access[_.\-]?key|"
    r"private[_.\-]?key|encryption[_.\-]?key|signing[_.\-]?key|"
    r"auth[_.\-]?key))\d*[\"']\s*\]\s*=\s*"
    r"(?:\"([^\"\n\x00-\x1f\x7f]{6,200})\"|'([^'\n]{6,200})')")
SETENV_RE = re.compile(
    r"(?i)\b(?:setenv|putenv|define)\s*\(\s*[\"']"
    r"([A-Za-z0-9_.\-]*(?:token|secret|password|passwd|"
    r"passphrase|pwd|api[_.\-]?key|access[_.\-]?key|"
    r"private[_.\-]?key|encryption[_.\-]?key|signing[_.\-]?key|"
    r"auth[_.\-]?key))\d*[\"']\s*,\s*"
    r"(?:\"([^\"\n\x00-\x1f\x7f]{6,200})\"|'([^'\n]{6,200})')")
NUMERIC_ASSIGN_RE = re.compile(
    r"(?i)(?<![A-Za-z0-9_/])(" + SECRET_NAME + r")"
    r"[\"']?\s*(?::=|=>|[:=])\s*[\"']?([0-9]{6,})[\"']?")
# final67: literal fallback defaults -- sessionSecret || "real...",
# adminPassword ?? 'real...', dataEncryptionKey || `real...`.
FALLBACK_RE = re.compile(
    r"(?i)(?<![A-Za-z0-9_/])(" + SECRET_NAME + r")"
    r"\s*(?:\|\||\?\?)\s*"
    r"(?:\"([^\"\n]{6,200})\"|'([^'\n]{6,200})'|`([^`\n]{6,200})`)")
MISTRAL_BARE_RE = re.compile(
    r"""(?i)["']?mistral["']?\s*[:=]\s*["'`]([A-Za-z0-9]{32})["'`]""")
ENV_FALLBACK_RE = re.compile(
    r"""(?i)(?:env_or|getenv|environ\.get|env\.get)\(\s*["']"""
    r"""[A-Za-z0-9_.\-]*(?:api[_\-]?key|token|secret|password|"""
    r"""passphrase|passwd|pwd|encryption[_\-]?key|private[_\-]?key)"""
    r"""[A-Za-z0-9_.\-]*["']"""
    r"""\s*,\s*(?:"([^"\n]{8,200})"|'([^'\n]{8,200})')"""
    r"""|process\.env\.[A-Za-z0-9_]*"""
    r"""(?:api[_]?key|token|secret|password|passphrase|passwd|pwd|"""
    r"""encryption[_]?key|private[_]?key)[A-Za-z0-9_]*"""
    r"""\s*(?:\|\||\?\?)\s*(?:"([^"\n]{8,200})"|'([^'\n]{8,200})')""")

def kind_of(name_):
    low = name_.lower()
    if ("password" in low or "passwd" in low or "passphrase" in low
            or low.rstrip("0123456789").endswith("pwd")
            or "admin" in low):
        return "password"
    if "mistral" in low:
        return "mistral"
    if "token" in low:
        return "token"
    if "secret" in low:
        return "secret"
    return "key"

LABEL = {"password": "generic-password-assignment",
         "mistral": "mistral-api-key-assignment",
         "token": "generic-token-assignment",
         "secret": "generic-secret-assignment",
         "key": "generic-api-key-assignment"}

def _exempt_name(name_):
    # final67: public/site/cache/csrf keys are public by design,
    # but the exemption never covers a secret/password/private
    # name (publicSessionSecret, siteSecret still fail).
    return bool(re.search(r"(?i)cache|site|public|csrf|xsrf", name_)) \
        and not re.search(r"(?i)secret|password|passphrase|passwd|private",
                          name_)

def assignment_labels(text):
    labels = set()
    for rx in (ASSIGN_RE, ENVIRON_RE, SETENV_RE, FALLBACK_RE):
        for m in rx.finditer(text):
            name_ = m.group(1)
            value = next(g for g in m.groups()[1:] if g is not None)
            if _exempt_name(name_):
                continue
            kind = kind_of(name_)
            # A fallback default with whitespace is prose for
            # password names (password || "must be 8+ chars");
            # secret/token/key literals never contain whitespace
            # (is_real_value already enforces that for those).
            if rx is FALLBACK_RE and kind == "password" \
                    and re.search(r"\s", value):
                continue
            if is_real_value(value, kind, quoted=True):
                labels.add(LABEL[kind])
    for m in NUMERIC_ASSIGN_RE.finditer(text):
        name_, value = m.group(1), m.group(2)
        if _exempt_name(name_):
            continue
        kind = kind_of(name_)
        if is_real_value(value, kind, quoted=True):
            labels.add(LABEL[kind])
    for m in BARE_ASSIGN_RE.finditer(text):
        name_, value = m.group(1), m.group(2).rstrip(".")
        if _exempt_name(name_):
            continue
        # A bare value that is only letters/underscores/dots is a
        # variable or prose, not a literal secret; a literal bare
        # secret carries a digit or a symbol.
        if not re.search(r"[0-9!@#$%^*~+/=\-]", value):
            continue
        kind = kind_of(name_)
        if is_real_value(value, kind):
            labels.add(LABEL[kind])
    for m in MISTRAL_BARE_RE.finditer(text):
        if is_real_value(m.group(1), "key"):
            labels.add("mistral-api-key-assignment")
    for m in ENV_FALLBACK_RE.finditer(text):
        value = next(g for g in m.groups() if g is not None)
        if is_real_value(value, "secret"):
            labels.add("generic-secret-assignment")
    return labels

# Secret/data/archive file NAMES (case-insensitive, any depth,
# public/ included -- nothing under public/ is exempt by path).
# final66 closes the final65 evasions: data under any name shape
# (prod-data.json, data2.json, mydata.json), secret under any
# shape (secrets2.json, topsecret.json, secret.toml), env under
# any shape (env.production, config.env.local, prod.env),
# credentials/dump/backup with any suffix, id_rsa variants and
# keystores under any name. The ONLY name allowlist is
# manifest.json (PWA manifest), package.blood (Blood package
# descriptor) and env example/sample/template files; content
# scanning still applies to allowlisted names. No archive other
# than the 3 known APKs may ship at all, and archive contents
# and member modes are scanned before the gate fails (below).
SECRET_STEMS = {"admin-password", "admin_password", "session-secret",
                "session_secret", "credentials", "id_rsa",
                "id_ed25519", "id_ecdsa", "id_dsa", "signing"}
SECRET_NAMES = {"credentials.json", "dump.sql", "backup.json",
                "signing.p12", "secrets.json", "secret.json",
                "password.txt", "passwords.txt", "passwd.txt",
                "users.json", "user.json", "customers.json",
                "drivers.json", "accounts.json", "sessions.json",
                "tokens.json", "token.txt", "secret.txt",
                "secrets.txt", "auth.json", "htpasswd", ".htpasswd",
                "shadow", ".netrc", "_netrc", ".npmrc", ".pypirc",
                ".envrc", "envrc", ".pgpass", "pgpass", "kubeconfig",
                ".git-credentials", "git-credentials"}
DATA_STEMS = {"password", "passwords", "passwd", "secret",
              "secrets", "token", "tokens", "auth", "users",
              "user", "customers", "customer", "drivers", "driver",
              "accounts", "account", "sessions", "session",
              "bookings", "booking", "trips", "trip", "rides",
              "ride", "orders", "order", "records", "record",
              "payments", "payment", "recharges", "recharge",
              "wallet", "wallets", "export", "exports", "dump",
              "database", "db", "store", "backup", "backups", "data"}
# final67: jsonl/ndjson/tsv/spreadsheet/parquet/pickle exports are
# data files too (data.jsonl, users.tsv, users.xlsx, trips.json).
DATA_EXTS = {"", ".txt", ".json", ".jsonl", ".ndjson", ".csv",
             ".tsv", ".xlsx", ".xls", ".xlsm", ".xlsb", ".ods",
             ".parquet", ".avro", ".pkl", ".pickle", ".dat", ".bin",
             ".xml", ".yaml", ".yml", ".toml", ".env", ".ini",
             ".cfg", ".conf", ".properties", ".sql", ".bak",
             ".dump", ".dmp", ".log"}
SECRET_COMPONENTS = {"password", "passwords", "passwd",
                     "passphrase", "pwd", "secret", "secrets",
                     "credential", "credentials", "token",
                     "tokens", "keystore"}
# Components that fail under ANY extension except documentation
# (.md/.rst may discuss secrets; they may not be secret files).
SECRET_ANY_EXT = SECRET_COMPONENTS - {"token", "tokens"}
NAME_ALLOWLIST = {"manifest.json", "package.blood",
                  ".env.example", "env.example", "env.sample",
                  "env.template"}
DATA_SUFFIXES = (".db", ".sqlite", ".sqlite3", ".db-wal", ".db-shm",
                 ".db-journal", ".sqlite-wal", ".sqlite-shm",
                 ".sqlite-journal", ".mdb", ".accdb", ".realm",
                 ".jsonl", ".ndjson", ".tsv", ".xlsx", ".xls",
                 ".xlsm", ".xlsb", ".ods", ".parquet", ".avro",
                 ".pkl", ".pickle")
ARCHIVE_SUFFIXES = (".zip", ".tar", ".tgz", ".tar.gz", ".tar.bz2",
                    ".tar.xz", ".gz", ".bz2", ".xz", ".zst", ".7z",
                    ".rar", ".jar", ".war", ".ear", ".aab", ".apks",
                    ".xapk", ".deb", ".rpm", ".iso", ".dmg", ".cab",
                    ".lz4", ".sz", ".z", ".cpio", ".ar")
KNOWN_APKS = {"public/downloads/yt-cabs-customer.apk",
              "public/downloads/yt-cabs-driver.apk",
              "public/downloads/yt-cabs-admin.apk"}

def name_label(filename):
    # final69: the name allowlist is EXACT-CASE only. A case
    # variant (MANIFEST.JSON, .ENV.EXAMPLE) is not the legitimate
    # file -- it is a data/secret shape wearing its name, and the
    # .dockerignore uppercase exclusion keeps it out of the image
    # while this scan fails it in the package.
    if filename in NAME_ALLOWLIST:
        return None
    low = filename.lower()
    if low in NAME_ALLOWLIST:
        return "secret-file-name"  # case variant of an allowlisted name
    stem, dot, ext = low.rpartition(".")
    if not dot:
        stem, ext = low, ""
    else:
        ext = "." + ext
    # Components with trailing digits stripped: secrets2, data2,
    # token3 all reduce to their secret/data component. final67:
    # camelCase components split too (serviceAccount, userData,
    # myIdRsa), and the ordered component list is kept so adjacent
    # pairs (service+account, id+rsa) can be recognised under any
    # prefix (my_id_rsa, prod-service-account.json).
    raw_stem = filename.rpartition(".")[0] if dot else filename
    ordered = []
    for part in re.split(r"[-_.]", raw_stem):
        for piece in re.findall(r"[A-Z]+(?=[A-Z][a-z])|[A-Z]?[a-z]+"
                                r"|[A-Z]+|[0-9]+", part):
            ordered.append(re.sub(r"[0-9]+$", "", piece.lower()))
    ordered = [c for c in ordered if c]
    components = set(ordered)
    pairs = set(zip(ordered, ordered[1:]))
    if low.endswith(DATA_SUFFIXES) \
            or ("data" in components and ext in DATA_EXTS) \
            or (ext in DATA_EXTS
                and re.search(r"data[0-9]*$", stem)) \
            or (ext in DATA_EXTS and stem.startswith("data")):
        return "shipped-data-file"
    if "keystore" in stem or low.endswith((".keystore", ".jks")):
        return "keystore-file"
    if low.endswith(ARCHIVE_SUFFIXES):
        return "unexpected-archive"
    if low in SECRET_NAMES or stem in SECRET_STEMS \
            or low.endswith((".pem", ".key", ".p12", ".pfx", ".sql",
                              ".ppk", ".kdbx", ".bak", ".backup",
                              ".dump", ".dmp")) \
            or re.search(r"(?:^|[-_.])id[-_]?(rsa|ed25519|ecdsa|dsa)"
                         r"(?:[-_.0-9]|$)", low) \
            or pairs.intersection({("id", "rsa"), ("id", "ed25519"),
                                   ("id", "ecdsa"), ("id", "dsa")}) \
            or low.startswith(("credentials", "credential")) \
            or ("service", "account") in pairs \
            or "serviceaccount" in stem or "adminsdk" in stem \
            or (low.startswith(("service-account", "service_account"))
                and low.endswith(".json")) \
            or ("backup" in stem and ext in DATA_EXTS) \
            or ("dump" in stem and ext in DATA_EXTS) \
            or low == "env" or low.startswith("env.") \
            or ".env." in low or low.startswith(".env") \
            or low.endswith(".env") \
            or ("env" in components and ext in DATA_EXTS):
        return "secret-file-name"
    if ext not in (".md", ".rst") \
            and SECRET_ANY_EXT.intersection(components):
        return "secret-file-name"
    if ext in DATA_EXTS and (stem in DATA_STEMS
                             or DATA_STEMS.intersection(components)):
        return "secret-file-name"
    if ext in DATA_EXTS and SECRET_COMPONENTS.intersection(components):
        return "secret-file-name"
    # Substring shapes in data files: topsecret.json,
    # mytoken.yaml, secretkey.toml, prodbackup.csv.
    if ext in DATA_EXTS and any(
            s in stem for s in ("secret", "password", "passphrase",
                                "credential", "token")):
        return "secret-file-name"
    # final67: key/secret substring shapes under ANY extension
    # except documentation (apikey.js, private-key.txt,
    # encryptionkey.json, sessionsecret.cfg); .md/.rst may
    # discuss them, they may not be secret files.
    if ext not in (".md", ".rst") and any(
            s in stem for s in ("secret", "password", "passphrase",
                                "credential", "apikey", "api-key",
                                "privatekey", "private-key",
                                "accesskey", "encryptionkey",
                                "signingkey", "authkey", "kubeconfig")):
        return "secret-file-name"
    return None

# final69 case-variant self-test: name_label must catch every
# case shape of a secret/data name (it lowercases before matching,
# and the allowlist above is exact-case). A regression here fails
# the gate even on a clean package, instead of silently reopening
# the case-variant leak.
for _bad_name in ("SECRET.txt", "Secret.JSON", ".ENV", "DATA.JSON",
                  "Users.XLSX", "ID_RSA", "key.PEM", "MANIFEST.JSON",
                  ".ENV.EXAMPLE", "Admin-Password", "TOKEN.txt",
                  "SERVICE_ACCOUNT.JSON", "dump.SQL", "signing.P12",
                  "SeCrEt.TXT", "CREDENTIALS.json", "session-SECRET"):
    if name_label(_bad_name) is None:
        print(f"secret scan self-test FAILED: name_label({_bad_name!r})"
              " is None (case-variant leak)", file=sys.stderr)
        sys.exit(1)
for _ok_name in ("manifest.json", "package.blood", ".env.example",
                 "app.js", "index.html", "LICENSE", "leaflet.js",
                 "yt-cabs-customer.apk"):
    if name_label(_ok_name) is not None:
        print(f"secret scan self-test FAILED: name_label({_ok_name!r})"
              f" = {name_label(_ok_name)!r} (false positive)",
              file=sys.stderr)
        sys.exit(1)
# Assignment scan is case-insensitive on the NAME too (built by
# concatenation so this fixture is not itself a literal secret
# assignment in the shipped script).
_probe = "SESSION" + "_SECRET" + ' = "' + "Ab3dEf6hIjKlMnOp" + '"'
if not assignment_labels(_probe):
    print("secret scan self-test FAILED: uppercase secret "
          "assignment not caught", file=sys.stderr)
    sys.exit(1)
print("secret scan case-variant self-test ok")

def archive_kind(data):
    if data[:4] in (b"PK\x03\x04", b"PK\x05\x06", b"PK\x07\x08"):
        return "zip"
    if data[:2] == b"\x1f\x8b":
        return "gzip"
    if data[:3] == b"BZh":
        return "bzip2"
    if data[:6] == b"\xfd7zXZ\x00":
        return "xz"
    if data[:6] == b"7z\xbc\xaf\x27\x1c":
        return "7z"
    if data[:7] == b"Rar!\x1a\x07\x00" or data[:8] == b"Rar!\x1a\x07\x01\x00":
        return "rar"
    if data[:4] == b"\x28\xb5\x2f\xfd":
        return "zstd"
    if len(data) > 262 and data[257:262] == b"ustar":
        return "tar"
    return None

def scan_text(label_prefix, text, hits):
    for label, rx in patterns.items():
        if rx.search(text):
            hits.append(f"{label_prefix}: {label}")
    for label in sorted(assignment_labels(text)):
        hits.append(f"{label_prefix}: {label}")

def scan_bytes(label_prefix, data, hits):
    # final66: scan the UTF-8 text AND UTF-16LE/BE-decoded
    # copies, so a secret assignment encoded as UTF-16 (the
    # classic Windows-editor evasion) is still caught. Labels
    # are de-duplicated across decodings.
    labels = set()
    encodings = ("utf-8", "utf-16-le", "utf-16-be") \
        if b"\x00" in data else ("utf-8",)
    for enc in encodings:
        text = data.decode(enc, "ignore")
        for label, rx in patterns.items():
            if rx.search(text):
                labels.add(label)
        labels.update(assignment_labels(text))
    for label in sorted(labels):
        hits.append(f"{label_prefix}: {label}")

MAX_ARCHIVE_BYTES = 20 * 1024 * 1024
MAX_MEMBERS = 2000

def scan_archive(rel, data, hits, depth=0):
    # The archive itself is already a hit (unexpected-archive);
    # this scans listing + contents so a secret inside is named,
    # and fails closed on anything that cannot be scanned.
    kind = archive_kind(data)
    if kind is None and rel.lower().endswith(
            (".tar", ".tgz", ".tar.gz", ".tar.bz2", ".tar.xz")):
        kind = "tar"
    if len(data) > MAX_ARCHIVE_BYTES:
        hits.append(f"{rel}: archive-too-large-to-scan")
        return
    members = []  # (member name, bytes or None if unscannable)
    try:
        if kind == "zip":
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                infos = z.infolist()
                if len(infos) > MAX_MEMBERS or \
                        sum(i.file_size for i in infos) > MAX_ARCHIVE_BYTES:
                    hits.append(f"{rel}: archive-too-large-to-scan")
                    return
                for info in infos:
                    # final69 tar/zip member modes: setuid/setgid/
                    # sticky, world-writable, or an executable bit
                    # on anything but a known executable name all
                    # fail (a mode-0 zip entry carries no unix
                    # mode and is fine). Directory members are
                    # mode-checked too, not skipped.
                    zmode = (info.external_attr >> 16) & 0o7777
                    if zmode & 0o7000 or zmode & 0o002 or (
                            zmode & 0o111 and not info.is_dir()
                            and pathlib.PurePosixPath(
                                info.filename).name not in
                            ("test.sh", "watch.sh", "watch-http.sh",
                             "make-chunks.py", "ytcabs-blood")):
                        hits.append(f"{rel}!{info.filename}: "
                                    "archive-member-dangerous-mode "
                                    f"({oct(zmode)})")
                    if info.is_dir():
                        continue
                    if info.flag_bits & 0x1:
                        members.append((info.filename, None))
                    else:
                        members.append((info.filename, z.read(info)))
        elif kind == "tar" or (kind in ("gzip", "bzip2", "xz")
                               and rel.lower().endswith(
                                   (".tgz", ".tar.gz", ".tar.bz2",
                                    ".tar.xz"))):
            with tarfile.open(fileobj=io.BytesIO(data), mode="r:*") as t:
                infos = t.getmembers()
                if len(infos) > MAX_MEMBERS or \
                        sum(i.size for i in infos) > MAX_ARCHIVE_BYTES:
                    hits.append(f"{rel}: archive-too-large-to-scan")
                    return
                for info in infos:
                    # final69: same member-mode rule as zip above,
                    # for files AND directories; special members
                    # (device/fifo/symlink/hardlink) are
                    # unscannable and fail by type, never skipped.
                    if info.mode & 0o7000 or info.mode & 0o002 or (
                            info.mode & 0o111 and not info.isdir()
                            and pathlib.PurePosixPath(info.name).name
                            not in ("test.sh", "watch.sh",
                                    "watch-http.sh", "make-chunks.py",
                                    "ytcabs-blood")):
                        hits.append(f"{rel}!{info.name}: "
                                    "archive-member-dangerous-mode "
                                    f"({oct(info.mode & 0o7777)})")
                    if info.isdir():
                        continue
                    if not info.isfile():
                        hits.append(f"{rel}!{info.name}: "
                                    "archive-member-special-type")
                        members.append((info.name, None))
                        continue
                    f = t.extractfile(info)
                    members.append((info.name,
                                    f.read() if f is not None else None))
        elif kind in ("gzip", "bzip2", "xz"):
            raw = {"gzip": gzip.decompress, "bzip2": bz2.decompress,
                   "xz": lzma.decompress}[kind](data)
            if len(raw) > MAX_ARCHIVE_BYTES:
                hits.append(f"{rel}: archive-too-large-to-scan")
                return
            inner = re.sub(r"\.(gz|bz2|xz)$", "", pathlib.Path(rel).name,
                           flags=re.I)
            members.append((inner, raw))
        else:
            hits.append(f"{rel}: unscannable-archive ({kind or 'unknown format'})")
            return
    except Exception:
        hits.append(f"{rel}: unscannable-archive (corrupt or encrypted)")
        return
    for member, raw in members:
        prefix = f"{rel}!{member}"
        if member.startswith("/") or ".." in pathlib.PurePosixPath(member).parts:
            hits.append(f"{prefix}: archive-member-escapes-package")
        label = name_label(pathlib.PurePosixPath(member).name)
        if label:
            hits.append(f"{prefix}: {label}")
        if raw is None:
            hits.append(f"{prefix}: unscannable-archive-member")
            continue
        inner_kind = archive_kind(raw)
        if inner_kind is not None:
            hits.append(f"{prefix}: nested-archive")
            if depth < 2:
                scan_archive(prefix, raw, hits, depth + 1)
            continue
        scan_bytes(prefix, raw, hits)

hits = []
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
        if d == ".git":
            # final66: .git is NOT allowlisted. Its presence fails
            # the gate outright, so VCS objects can never ship
            # unreviewed; package from a clean export instead.
            hits.append(f"{rel}: git-directory-in-package "
                        "(package from a clean export without .git)")
            continue
        if os.path.islink(os.path.join(root, d)):
            hits.append(f"{rel}: symlinked-directory")
        keep.append(d)  # still descend: never skip a symlinked dir
    dirs[:] = keep
    for f in files:
        p = pathlib.Path(root, f)
        rel = os.path.relpath(p, ".")
        if f == ".git":
            hits.append(f"{rel}: git-file-in-package "
                        "(package from a clean export without .git)")
            continue
        if os.path.islink(p):
            hits.append(f"{rel}: symlink-in-package")
        if f.lower().endswith(".apk"):
            found_apks.add(rel)
            if rel not in KNOWN_APKS:
                hits.append(f"{rel}: extra-apk (only the 3 known "
                            "public/downloads/yt-cabs-*.apk may ship)")
            else:
                # Known APKs are hash-pinned + listing-checked in
                # the APK step; still name-scan their members here.
                try:
                    with zipfile.ZipFile(p) as z:
                        for info in z.infolist():
                            member = info.filename
                            label = name_label(
                                pathlib.PurePosixPath(member).name)
                            if label:
                                hits.append(f"{rel}!{member}: {label}")
                            zmode = (info.external_attr >> 16) & 0o7777
                            if zmode & 0o7000 or zmode & 0o002:
                                hits.append(
                                    f"{rel}!{member}: "
                                    "archive-member-dangerous-mode")
                except Exception:
                    hits.append(f"{rel}: unscannable-apk")
            continue
        label = name_label(f)
        if label:
            hits.append(f"{p}: {label}")
        data = p.read_bytes()
        if archive_kind(data) is not None or label == "unexpected-archive":
            if label != "unexpected-archive":
                hits.append(f"{p}: disguised-archive")
            scan_archive(rel, data, hits)
            continue
        scan_bytes(str(p), data, hits)
for missing in sorted(KNOWN_APKS - found_apks):
    hits.append(f"{missing}: known-apk-missing")
hits = list(dict.fromkeys(hits))
if hits:
    print("secret/name/plate scan FAILED:", file=sys.stderr)
    for h in hits:
        print("  " + h, file=sys.stderr)
    sys.exit(1)
print("secret/name/plate scan ok (no owner name/plate, no live-key/JWT/"
      "bearer/basic/x-api-key formats, no generic passphrase/pwd/"
      "token/secret/password assignments incl. camelCase/"
      "concatenated names, fallback defaults, symbol, short and "
      "numeric values and UTF-16 copies, no shipped data/keystore/"
      "secret/user-export files under any name shape incl. "
      "data.jsonl/users.tsv/trips/service_account/my_id_rsa, no "
      "archives other than the 3 known APKs, no dangerous "
      "archive-member modes, no .git, no symlinks)")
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
  *'"version":"'$VERSION'"'*) ;;
  *) fail "serve-boot smoke health version is not $VERSION: $smoke_health" ;;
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
# Loader template script body must parse (__S__/__A__/__CH__
# placeholders are plain identifiers) AND must not drift from the
# live loader inline in public/index.html (final69: the template
# still carried the removed unvalidated <script src=app.js>
# fallback). Comparison is byte-for-byte after normalising only
# the V/S/A/CH manifest line and finalNN version tokens; the
# template's own V= and bug-ai ?v= must equal $VERSION.
python3 - "$TMP" "$VERSION" <<'PYEOF'
import difflib, pathlib, re, sys
tmp, version = sys.argv[1], sys.argv[2]
tpl = pathlib.Path("loader-template.js").read_text(encoding="utf-8")
idx = pathlib.Path("public/index.html").read_text(encoding="utf-8")
def loader_body(text, where):
    bodies = [b for b in re.findall(r"<script>(.*?)</script>", text, re.S)
              if "chunk loader" in b]
    assert len(bodies) == 1, f"{where}: expected exactly one chunk-loader <script> body, found {len(bodies)}"
    return bodies[0]
def normalize(body):
    body = re.sub(r"var V='[^']*',S=(?:\d+|__S__),A=(?:\d+|__A__),"
                  r"CH=(?:\{[^;]*\}|__CH__);",
                  "var V='finalNN',S=__S__,A=__A__,CH=__CH__;", body)
    body = re.sub(r"final[0-9]+[a-z]?", "finalNN", body)
    return "\n".join(line.rstrip() for line in body.strip().splitlines())
tpl_body = loader_body(tpl, "loader-template.js")
idx_body = loader_body(idx, "public/index.html")
assert f"var V='{version}'" in tpl_body, \
    f"loader-template.js V= is not {version} (bump it with build-info)"
assert f"bug-ai.js?v={version}" in tpl, \
    f"loader-template.js header bug-ai ?v= is not {version}"
if normalize(tpl_body) != normalize(idx_body):
    print("loader-template.js DRIFT vs public/index.html live loader "
          "(normalised V/S/A/CH + finalNN only):", file=sys.stderr)
    for line in list(difflib.unified_diff(
            normalize(tpl_body).splitlines(),
            normalize(idx_body).splitlines(),
            "loader-template.js", "public/index.html", lineterm=""))[:40]:
        print(line, file=sys.stderr)
    sys.exit(1)
pathlib.Path(tmp, "loader-template-body.js").write_text(tpl_body, encoding="utf-8")
print("loader-template.js in sync with live loader (no drift), "
      f"V={version}")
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
step "APK verify (hash pin + signer cert pin + zip listing + manifest)"
python3 - <<'PYEOF'
import hashlib, pathlib, re, shutil, struct, subprocess, sys, zipfile
# final66 APK verification: hash pin + zip listing + manifest.
# No aapt/aapt2 is assumed: the binary AndroidManifest.xml (AXML)
# is parsed directly for package/versionCode/versionName, which
# must match in.ytcabs.<role> and build-info.txt app=/code=
# (derived dynamically, never hardcoded). If aapt2/aapt IS on
# PATH its badging output must agree too. The zip listing is
# allowlisted (manifest, dex, resources, res/, META-INF
# signature): an extra entry (assets payload, native lib, secret
# file), a duplicate entry, a traversal entry or an encrypted
# entry fails even before the hash pin is compared.
PINNED = {
    "customer": "ca6b1b03f3e4f106997ba20a930ce0c4615bb6282b89026b52bbd2e27e73124d",
    "driver": "a42cc407ec2be9d906afed379723c979cce80a8fe48f9c3c835806343b40f631",
    "admin": "c4b580468650a4ccb7e27195e9e05b02cbe559fe17bbc768fce47592f6fc1a8c",
}
# final69: signer certificate pinned as-is (SHA-256 fingerprint of
# the DER cert in META-INF/*.RSA; subject CN=Android Debug). The
# APK hash pin alone would let a re-signed APK ship if the pin were
# updated carelessly; the cert pin means the signer identity can
# only change deliberately, in the same commit as a new pin here.
# Signing itself is unchanged by this gate.
PINNED_SIGNER_CERT_SHA256 = (
    "9831554cee8d2260d4251e5b99e8deea8fe7e5aefb1eeddd0d4c817ea9cff60c")

def _der_children(data, start, end):
    # Yield (tag, tlv_start, content_start, content_end) per DER TLV.
    pos = start
    while pos < end:
        tlv_start = pos
        if pos + 2 > end:
            raise ValueError("truncated DER")
        tag = data[pos]; pos += 1
        if tag & 0x1F == 0x1F:
            raise ValueError("multi-byte DER tag unsupported")
        first_len = data[pos]; pos += 1
        if first_len & 0x80:
            nbytes = first_len & 0x7F
            if nbytes == 0 or nbytes > 4 or pos + nbytes > end:
                raise ValueError("bad DER length")
            length = int.from_bytes(data[pos:pos + nbytes], "big")
            pos += nbytes
        else:
            length = first_len
        if pos + length > end:
            raise ValueError("DER length overruns buffer")
        yield tag, tlv_start, pos, pos + length
        pos += length

def signer_certs(pkcs7_der):
    # PKCS#7 ContentInfo -> [0] -> SignedData -> certs [0] IMPLICIT.
    # Returns the DER bytes of each embedded certificate.
    top = list(_der_children(pkcs7_der, 0, len(pkcs7_der)))
    if len(top) != 1 or top[0][0] != 0x30:
        raise ValueError("signature block is not PKCS#7 ContentInfo")
    outer = list(_der_children(pkcs7_der, top[0][2], top[0][3]))
    explicit = [c for c in outer if c[0] == 0xA0]
    if len(explicit) != 1:
        raise ValueError("PKCS#7 has no [0] SignedData")
    signed = list(_der_children(pkcs7_der, explicit[0][2], explicit[0][3]))
    if len(signed) != 1 or signed[0][0] != 0x30:
        raise ValueError("PKCS#7 SignedData malformed")
    certs = []
    for tag, _ts, cs, ce in _der_children(pkcs7_der, signed[0][2], signed[0][3]):
        if tag == 0xA0:  # certificates [0] IMPLICIT SET OF cert
            for ctag, cts, _ccs, cce in _der_children(pkcs7_der, cs, ce):
                if ctag != 0x30:
                    raise ValueError("non-certificate in certs [0]")
                certs.append(pkcs7_der[cts:cce])
    return certs

ENTRY_OK = re.compile(
    r"^(AndroidManifest\.xml|resources\.arsc|classes\d*\.dex|"
    r"res/.+|META-INF/[^/]+\.(SF|RSA|DSA|EC|MF))$")

def axml_manifest(data):
    # Minimal AXML reader: string pool + start-element attributes.
    if len(data) < 8 or struct.unpack_from("<H", data, 0)[0] != 0x0003:
        raise ValueError("not binary AndroidManifest.xml (AXML)")
    strings = []
    pos = struct.unpack_from("<H", data, 2)[0]  # header size
    while pos + 8 <= len(data):
        ctype, hsize, csize = struct.unpack_from("<HHI", data, pos)
        if csize < 8 or pos + csize > len(data):
            raise ValueError("corrupt AXML chunk")
        if ctype == 0x0001:  # string pool
            count, _styles, flags, strings_start = struct.unpack_from(
                "<IIII", data, pos + 8)
            offsets = struct.unpack_from(f"<{count}I", data, pos + hsize)
            base = pos + strings_start
            for off in offsets:
                p = base + off
                if flags & 0x100:  # UTF-8 pool
                    n = data[p]
                    p += 2 if n & 0x80 else 1
                    n = data[p]
                    if n & 0x80:
                        n = ((n & 0x7f) << 8) | data[p + 1]
                        p += 2
                    else:
                        p += 1
                    strings.append(data[p:p + n].decode("utf-8", "replace"))
                else:  # UTF-16 pool
                    n = struct.unpack_from("<H", data, p)[0]
                    p += 2
                    if n & 0x8000:
                        n = ((n & 0x7fff) << 16) | struct.unpack_from(
                            "<H", data, p)[0]
                        p += 2
                    strings.append(
                        data[p:p + 2 * n].decode("utf-16-le", "replace"))
        elif ctype == 0x0102:  # start element
            _ns, name_idx = struct.unpack_from("<II", data, pos + 16)
            attr_start, attr_size, attr_count = struct.unpack_from(
                "<HHH", data, pos + 24)
            if strings[name_idx] == "manifest":
                attrs = {}
                for i in range(attr_count):
                    a = pos + 16 + attr_start + i * attr_size
                    _ans, aname, araw = struct.unpack_from("<III", data, a)
                    _vsize, _res0, vtype, vdata = struct.unpack_from(
                        "<HBBI", data, a + 12)
                    key = strings[aname]
                    if araw != 0xFFFFFFFF:
                        attrs[key] = strings[araw]
                    elif vtype == 0x03:  # string
                        attrs[key] = strings[vdata]
                    elif vtype in (0x10, 0x11):  # int / hex int
                        attrs[key] = vdata
                    elif vtype == 0x12:  # boolean
                        attrs[key] = bool(vdata)
                    else:
                        attrs[key] = vdata
                return attrs
        pos += csize
    raise ValueError("no manifest element in AXML")

build_info = {}
for line in pathlib.Path("build-info.txt").read_text(
        encoding="utf-8").splitlines():
    if "=" in line:
        k, v = line.split("=", 1)
        build_info[k.strip()] = v.strip()
want_name = build_info.get("app", "")
want_code = build_info.get("code", "")
if not want_name or not want_code.isdigit():
    print("APK check FAILED: build-info.txt lacks app=/code=",
          file=sys.stderr)
    sys.exit(1)
aapt = shutil.which("aapt2") or shutil.which("aapt")
hashes = {}
problems = []
for role, pin in PINNED.items():
    p = pathlib.Path(f"public/downloads/yt-cabs-{role}.apk")
    if not p.is_file():
        problems.append(f"missing {p}")
        continue
    data = p.read_bytes()
    if len(data) <= 1024 or data[:2] != b"PK":
        problems.append(f"{p} is not a zip/APK (size/PK magic)")
        continue
    hashes[role] = hashlib.sha256(data).hexdigest()
    print(f"apk {role}: {len(data)} bytes sha256={hashes[role]}")
    if hashes[role] != pin:
        problems.append(f"APK PIN MISMATCH {role}: got {hashes[role]} "
                        f"pinned {pin} (update pins deliberately with "
                        "the new APKs, never silently)")
    try:
        with zipfile.ZipFile(p) as z:
            infos = z.infolist()
            names = [i.filename for i in infos]
            if len(names) != len(set(names)):
                problems.append(f"{p}: duplicate zip entries")
            for info in infos:
                entry = info.filename
                if entry.startswith("/") or \
                        ".." in pathlib.PurePosixPath(entry).parts:
                    problems.append(f"{p}: traversal zip entry {entry}")
                elif not ENTRY_OK.match(entry):
                    problems.append(f"{p}: unexpected zip entry {entry}")
                if info.flag_bits & 0x1:
                    problems.append(f"{p}: encrypted zip entry {entry}")
                if info.compress_type not in (zipfile.ZIP_STORED,
                                              zipfile.ZIP_DEFLATED):
                    problems.append(f"{p}: odd compression on {entry}")
            for required in ("AndroidManifest.xml", "classes.dex",
                             "resources.arsc"):
                if required not in names:
                    problems.append(f"{p}: missing {required}")
            sig_blocks = [n for n in names if n.startswith("META-INF/")
                          and n.endswith((".RSA", ".DSA", ".EC"))]
            if not sig_blocks:
                problems.append(f"{p}: no META-INF signature entry")
            elif len(sig_blocks) != 1:
                problems.append(f"{p}: {len(sig_blocks)} signature "
                                f"blocks {sig_blocks}, expected exactly 1")
            else:
                # final69 signer cert pin (see PINNED_SIGNER_CERT_SHA256).
                certs = signer_certs(z.read(sig_blocks[0]))
                if len(certs) != 1:
                    problems.append(f"{p}: {len(certs)} signer certs, "
                                    "expected exactly 1")
                else:
                    cert_hash = hashlib.sha256(certs[0]).hexdigest()
                    print(f"apk {role}: signer cert sha256={cert_hash}")
                    if cert_hash != PINNED_SIGNER_CERT_SHA256:
                        problems.append(
                            f"APK SIGNER CERT PIN MISMATCH {role}: got "
                            f"{cert_hash} pinned "
                            f"{PINNED_SIGNER_CERT_SHA256} (signer "
                            "identity changed: update the pin "
                            "deliberately, never silently)")
            dex = z.read("classes.dex") if "classes.dex" in names else b""
            if not dex.startswith(b"dex\n"):
                problems.append(f"{p}: classes.dex has no dex magic")
            manifest = axml_manifest(z.read("AndroidManifest.xml")) \
                if "AndroidManifest.xml" in names else {}
    except Exception as exc:
        problems.append(f"{p}: unreadable APK/manifest: {exc}")
        continue
    package = manifest.get("package")
    vname = manifest.get("versionName")
    vcode = manifest.get("versionCode")
    print(f"apk {role}: package={package} versionName={vname} "
          f"versionCode={vcode} entries={len(names)}")
    if package != f"in.ytcabs.{role}":
        problems.append(f"{p}: package {package!r} != in.ytcabs.{role}")
    if str(vname) != want_name:
        problems.append(f"{p}: versionName {vname!r} != build-info "
                        f"app={want_name}")
    if vcode != int(want_code):
        problems.append(f"{p}: versionCode {vcode!r} != build-info "
                        f"code={want_code}")
    if aapt:
        out = subprocess.run([aapt, "dump", "badging", str(p)],
                             capture_output=True, text=True, timeout=30)
        m = re.search(r"package: name='([^']+)' versionCode='(\d+)' "
                      r"versionName='([^']+)'", out.stdout)
        if out.returncode != 0 or not m:
            problems.append(f"{p}: {aapt} dump badging failed/unparsed")
        elif (m.group(1), m.group(2), m.group(3)) != \
                (f"in.ytcabs.{role}", want_code, want_name):
            problems.append(f"{p}: aapt badging {m.groups()} disagrees "
                            "with manifest/build-info")
if len(set(hashes.values())) != len(hashes):
    problems.append(f"APK hashes not pairwise distinct: {hashes}")
if problems:
    print("APK verification FAILED:", file=sys.stderr)
    for x in problems:
        print("  " + x, file=sys.stderr)
    sys.exit(1)
print(f"APK verification ok: pinned hashes + pinned signer cert + "
      f"distinct + zip listing "
      f"allowlist + manifest package/version (app={want_name} "
      f"code={want_code} from build-info.txt"
      + (f", aapt badging agrees" if aapt else
         ", no aapt on PATH: AXML parsed directly") + ")")
PYEOF
# SHA256SUMS was verified in step 0 (binary included); re-verify
# EVERY entry now to prove the test run changed no packaged file
# (final69 non-mutating gate: binary included, no exceptions).
# Full packaging completeness is rechecked at the end (step 10).
if [ -f SHA256SUMS ]; then
  sha256sum -c SHA256SUMS >/dev/null \
    || fail "SHA256SUMS entries changed during test run (gate mutated the package?)"
  echo "SHA256SUMS re-verify ok (all entries incl. ytcabs-blood)"
else
  fail "SHA256SUMS is absent; it is mandatory always"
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
  *'"version":"'$VERSION'"'*) ;;
  *) fail "health version is not $VERSION: $health" ;;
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
            /bug-ai.js /sw.js /icons/icon-192.png /icons/logo.png \
            /home.html /booking-new.css /theme.css /design-new.css; do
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

# --- 10. end packaging recheck ---------------------------------------
# final69: prove completeness again and that the gate mutated
# nothing: every shipped file listed in SHA256SUMS, every entry
# present, no extra unlisted files, exactly the 3 known APKs,
# binary present/executable/non-empty/listed with the build-info
# version embedded, hash vs SHA256SUMS fatal always.
step "end packaging completeness recheck"
packaging_check end
echo "ALL BLOOD CHECKS PASSED"

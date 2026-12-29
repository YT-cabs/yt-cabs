#!/usr/bin/env python3
"""Split public/style.css + public/app.js into ~20k-char chunks and point
index.html at a small loader. Blood/Railway truncated large static files
live (bright4 finding); chunks keep every response small. Re-run after
editing style.css/app.js/index.html/bug-ai.js/policy pages/icons.

final59: version is a parameter (--version, default final59; e.g.
--version final62 for the next round, no code edit needed). The loader
retries each chunk, caps parallelism, falls back to single app.js, and
validates every chunk and single-file fallback by byte length + SHA-256
before caching/executing; the service worker validates the same manifest
before caching. The manifest (loader CH.f and SW CHUNK_MANIFEST) covers
not just chunks/app.js/style.css/logo but also /bug-ai.js, all icons
(/icons/icon-192.png, /icons/icon-512.png, /icons/logo.png), the policy
pages (/contact.html, /privacy.html, /terms.html, /refund.html),
/offline.html and /manifest.json, so a truncated/corrupt copy of any
precached shell file is rejected instead of cached. index.html itself is
deliberately NOT in the manifest: it embeds the loader manifest, so its
own hash would be circular (the SW still structure-checks it).

Safety: every input is read and validated in memory BEFORE anything on
disk is touched. New chunks/index/sw are written to temp files in
public/ and os.replace()d into place; stale chunk files are deleted
only after their replacements are in place. A validation failure
therefore never leaves public/ half-chunked.

--check: read-only verification of the on-disk chunks + index loader
line + sw SHELL/CHUNK_MANIFEST/cache name against freshly computed
values for --version. Exits 1 and lists every mismatch (e.g. running
--check with the final59 default against final58 chunks reports the
version/manifest drift). Writes nothing.
"""
import argparse
import hashlib
import json
import os
import pathlib
import re
import sys
import tempfile

DEFAULT_VERSION = "final80"
CHUNK_CHARS = 20000
ROOT = pathlib.Path(__file__).resolve().parent
PUB = ROOT / "public"

# Shell files whose [byteLength, sha256] go into BOTH manifests
# (loader CH.f and SW CHUNK_MANIFEST), keyed by URL pathname.
FILE_ENTRIES = (
    ("/app.js", "app.js"),
    ("/style.css", "style.css"),
    ("/bug-ai.js", "bug-ai.js"),
    ("/offline.html", "offline.html"),
    ("/manifest.json", "manifest.json"),
    ("/contact.html", "contact.html"),
    ("/privacy.html", "privacy.html"),
    ("/terms.html", "terms.html"),
    ("/refund.html", "refund.html"),
    ("/icons/icon-192.png", "icons/icon-192.png"),
    ("/icons/icon-512.png", "icons/icon-512.png"),
    ("/icons/logo.png", "icons/logo.png"),
    ("/vendor/leaflet/leaflet.js", "vendor/leaflet/leaflet.js"),
    ("/vendor/leaflet/leaflet.css", "vendor/leaflet/leaflet.css"),
    ("/vendor/leaflet/images/layers.png", "vendor/leaflet/images/layers.png"),
    ("/vendor/leaflet/images/layers-2x.png", "vendor/leaflet/images/layers-2x.png"),
    ("/vendor/leaflet/images/marker-icon.png", "vendor/leaflet/images/marker-icon.png"),
    ("/vendor/leaflet/images/marker-icon-2x.png", "vendor/leaflet/images/marker-icon-2x.png"),
    ("/vendor/leaflet/images/marker-shadow.png", "vendor/leaflet/images/marker-shadow.png"),
    ("/home.html", "home.html"),
    ("/booking-new.css", "booking-new.css"),
    ("/theme.css", "theme.css"),
    ("/design-new.css", "design-new.css"),
)

LOADER_RE = re.compile(r"var V='(final[0-9]+[a-z]*)',S=(\d+),A=(\d+),CH=(\{[^;]*\});")
SHELL_RE = re.compile(r"const SHELL = (\[.*?\]);", re.S)
SW_MANIFEST_RE = re.compile(r"const CHUNK_MANIFEST = (\{.*?\});", re.S)
PNG_MAGIC = b"\x89PNG\r\n\x1a\n"


class ChunkError(Exception):
    pass


def manifest_entry(data_bytes):
    # [byteLength, sha256] over raw file bytes. Loader/SW validate the
    # DECODED body, so gzip transport encoding matches these values.
    return [len(data_bytes), hashlib.sha256(data_bytes).hexdigest()]


def split_chunks(text):
    return [text[i:i + CHUNK_CHARS] for i in range(0, len(text), CHUNK_CHARS)]


def read_inputs():
    """Read + validate everything; raise ChunkError before any writes."""
    inputs = {}
    for name in ("style.css", "app.js", "index.html", "sw.js"):
        path = PUB / name
        if not path.is_file():
            raise ChunkError(f"missing public/{name}")
        inputs[name] = path.read_text(encoding="utf-8")
        if not inputs[name].strip():
            raise ChunkError(f"public/{name} is empty")
    if "}" not in inputs["style.css"]:
        raise ChunkError("public/style.css has no CSS rule close")
    if 'id="tabs"' not in inputs["index.html"] or "c-app-" not in inputs["index.html"]:
        raise ChunkError("public/index.html: loader shell markers (id=tabs/c-app-) not found")
    if len(LOADER_RE.findall(inputs["index.html"])) != 1:
        raise ChunkError("public/index.html: expected exactly one loader V/S/A/CH line")
    if "shellTypeOk" not in inputs["sw.js"]:
        raise ChunkError("public/sw.js: shellTypeOk validation not found")
    if len(SHELL_RE.findall(inputs["sw.js"])) != 1:
        raise ChunkError("public/sw.js: expected exactly one SHELL list")
    if len(SW_MANIFEST_RE.findall(inputs["sw.js"])) != 1:
        raise ChunkError("public/sw.js: expected exactly one CHUNK_MANIFEST")

    file_entries = {}
    for url, rel in FILE_ENTRIES:
        path = PUB / rel
        if not path.is_file():
            raise ChunkError(f"missing public/{rel} (manifest entry {url})")
        data = path.read_bytes()
        if not data:
            raise ChunkError(f"public/{rel} is empty")
        if rel.endswith(".png") and not data.startswith(PNG_MAGIC):
            raise ChunkError(f"public/{rel} is not a PNG")
        if rel.endswith(".html") and not data.rstrip().lower().endswith(b"</html>"):
            raise ChunkError(f"public/{rel} does not end with </html> (truncated?)")
        if rel.endswith(".json"):
            try:
                json.loads(data.decode("utf-8"))
            except (ValueError, UnicodeDecodeError) as exc:
                raise ChunkError(f"public/{rel} is not valid JSON: {exc}")
        file_entries[url] = manifest_entry(data)
    inputs["file_entries"] = file_entries
    return inputs


def build(version, inputs):
    """Compute chunk files + new index/sw text in memory (no writes)."""
    style_chunks = split_chunks(inputs["style.css"])
    app_chunks = split_chunks(inputs["app.js"])
    assert "".join(style_chunks) == inputs["style.css"]
    assert "".join(app_chunks) == inputs["app.js"]
    style_entries = [manifest_entry(c.encode("utf-8")) for c in style_chunks]
    app_entries = [manifest_entry(c.encode("utf-8")) for c in app_chunks]
    loader_manifest = {"s": style_entries, "a": app_entries, "f": inputs["file_entries"]}

    chunk_files = {}
    for n, c in enumerate(style_chunks):
        chunk_files[f"c-style-{n}.css"] = c.encode("utf-8")
    for n, c in enumerate(app_chunks):
        chunk_files[f"c-app-{n}.js"] = c.encode("utf-8")

    # Bump the previous version string (from the loader V=) everywhere in
    # index/sw comments + refs; historical finalNN mentions stay intact.
    old_version = LOADER_RE.search(inputs["index.html"]).group(1)

    index = inputs["index.html"]
    if old_version != version:
        index = index.replace(old_version, version)
    index, n_sub = LOADER_RE.subn(
        "var V='%s',S=%d,A=%d,CH=%s;" % (
            version, len(style_chunks), len(app_chunks),
            json.dumps(loader_manifest, separators=(",", ":"))),
        index)
    if n_sub != 1:
        raise ChunkError("loader CH manifest line not found in index.html")
    index = re.sub(r"\?v=final[0-9]+[a-z]*", "?v=" + version, index)
    if f"V='{version}'" not in index or 'id="tabs"' not in index:
        raise ChunkError("generated index.html failed sanity check")

    shell = ["/", "/index.html", "/offline.html", "/manifest.json",
             f"/bug-ai.js?v={version}",
             "/contact.html", "/privacy.html", "/terms.html", "/refund.html",
             "/icons/icon-192.png", "/icons/icon-512.png", "/icons/logo.png",
             f"/vendor/leaflet/leaflet.js?v={version}",
             f"/vendor/leaflet/leaflet.css?v={version}",
             "/vendor/leaflet/images/layers.png",
             "/vendor/leaflet/images/layers-2x.png",
             "/vendor/leaflet/images/marker-icon.png",
             "/vendor/leaflet/images/marker-icon-2x.png",
             "/vendor/leaflet/images/marker-shadow.png",
             "/home.html",
             f"/booking-new.css?v={version}",
             f"/theme.css?v={version}",
             f"/design-new.css?v={version}"]
    # final62: single app.js/style.css NOT precached (duplicates of the
    # chunks, ~623KB); manifest entries stay for loader fallback checks.
    shell += [f"/c-style-{i}.css?v={version}" for i in range(len(style_chunks))]
    shell += [f"/c-app-{i}.js?v={version}" for i in range(len(app_chunks))]

    sw_manifest = {}
    for i, e in enumerate(style_entries):
        sw_manifest[f"/c-style-{i}.css"] = e
    for i, e in enumerate(app_entries):
        sw_manifest[f"/c-app-{i}.js"] = e
    sw_manifest.update(inputs["file_entries"])

    sw = inputs["sw.js"]
    if old_version != version:
        sw = sw.replace(old_version, version)
    sw, n_shell = SHELL_RE.subn("const SHELL = " + json.dumps(shell) + ";", sw, count=1)
    if n_shell != 1:
        raise ChunkError("SHELL not found in sw.js")
    sw, n_man = SW_MANIFEST_RE.subn(
        "const CHUNK_MANIFEST = " + json.dumps(sw_manifest, separators=(",", ":")) + ";",
        sw, count=1)
    if n_man != 1:
        raise ChunkError("CHUNK_MANIFEST not found in sw.js")
    sw = re.sub(r"yt-cabs-final[0-9]+[a-z]*", "yt-cabs-" + version, sw)
    if f"yt-cabs-{version}" not in sw or "shellTypeOk" not in sw:
        raise ChunkError("generated sw.js failed sanity check")

    return {
        "old_version": old_version,
        "style_count": len(style_chunks),
        "app_count": len(app_chunks),
        "chunk_files": chunk_files,
        "loader_manifest": loader_manifest,
        "shell": shell,
        "sw_manifest": sw_manifest,
        "index": index,
        "sw": sw,
    }


def check(version, inputs, built):
    """Read-only: list every on-disk mismatch vs the computed build."""
    problems = []
    disk_version = LOADER_RE.search(inputs["index.html"]).group(1)
    if disk_version != version:
        problems.append(
            f"index.html loader V='{disk_version}' != --version {version}")
    on_disk = {p.name for p in PUB.glob("c-style-*.css")} | \
              {p.name for p in PUB.glob("c-app-*.js")}
    expected = set(built["chunk_files"])
    for name in sorted(expected - on_disk):
        problems.append(f"missing chunk public/{name}")
    for name in sorted(on_disk - expected):
        problems.append(f"stale extra chunk public/{name}")
    for name in sorted(expected & on_disk):
        if (PUB / name).read_bytes() != built["chunk_files"][name]:
            problems.append(f"chunk public/{name} bytes differ from app.js/style.css split")
    if inputs["index.html"] != built["index"]:
        problems.append("index.html loader line / ?v= refs differ from computed "
                        f"{version} manifest (run make-chunks.py to regenerate)")
    if inputs["sw.js"] != built["sw"]:
        problems.append("sw.js SHELL/CHUNK_MANIFEST/cache name differ from computed "
                        f"{version} values (run make-chunks.py to regenerate)")
    # Explicit manifest-coverage report, so drift is obvious in logs.
    try:
        disk_loader = json.loads(LOADER_RE.search(inputs["index.html"]).group(4))
        missing = sorted(set(built["loader_manifest"]["f"]) - set(disk_loader.get("f", {})))
        if missing:
            problems.append("index.html CH.f missing entries: " + ", ".join(missing))
    except (ValueError, AttributeError):
        problems.append("index.html CH manifest is not parseable JSON")
    try:
        disk_sw = json.loads(SW_MANIFEST_RE.search(inputs["sw.js"]).group(1))
        missing = sorted(set(built["sw_manifest"]) - set(disk_sw))
        if missing:
            problems.append("sw.js CHUNK_MANIFEST missing entries: " + ", ".join(missing))
        wrong = sorted(k for k in set(built["sw_manifest"]) & set(disk_sw)
                       if disk_sw[k] != built["sw_manifest"][k])
        if wrong:
            problems.append("sw.js CHUNK_MANIFEST stale hashes: " + ", ".join(wrong))
    except (ValueError, AttributeError):
        problems.append("sw.js CHUNK_MANIFEST is not parseable JSON")
    return problems


def write_atomically(built):
    """Temp-file + os.replace for every output; delete stale chunks last."""
    def replace_with(path, data_bytes):
        fd, tmp = tempfile.mkstemp(dir=str(PUB), prefix=".make-chunks-", suffix=".tmp")
        try:
            with os.fdopen(fd, "wb") as fh:
                fh.write(data_bytes)
            os.replace(tmp, path)
        except BaseException:
            try:
                os.unlink(tmp)
            except OSError:
                pass
            raise

    for name, data in sorted(built["chunk_files"].items()):
        replace_with(PUB / name, data)
    replace_with(PUB / "index.html", built["index"].encode("utf-8"))
    replace_with(PUB / "sw.js", built["sw"].encode("utf-8"))
    # Only now that replacements are live: drop stale chunk files.
    for pattern in ("c-style-*.css", "c-app-*.js"):
        for old in PUB.glob(pattern):
            if old.name not in built["chunk_files"]:
                old.unlink()


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--version", default=DEFAULT_VERSION,
                        help=f"cache/asset version (default {DEFAULT_VERSION})")
    parser.add_argument("--check", action="store_true",
                        help="verify on-disk chunks/manifests only; write nothing")
    args = parser.parse_args(argv)
    if not re.fullmatch(r"final[0-9]+[a-z]?", args.version):
        parser.error(f"--version must look like final59, got {args.version!r}")
    try:
        inputs = read_inputs()
        built = build(args.version, inputs)
    except ChunkError as exc:
        print(f"make-chunks: ERROR: {exc}", file=sys.stderr)
        return 1
    summary = (f"style chunks={built['style_count']} app chunks={built['app_count']} "
               f"sw shell={len(built['shell'])} manifest entries={len(built['sw_manifest'])} "
               f"version={args.version}")
    if args.check:
        problems = check(args.version, inputs, built)
        if problems:
            print(f"make-chunks --check FAILED ({summary}):")
            for problem in problems:
                print(f"  - {problem}")
            return 1
        print(f"make-chunks --check OK ({summary})")
        return 0
    write_atomically(built)
    # Post-write self-verification against what is now on disk.
    problems = check(args.version, read_inputs(), built)
    if problems:
        print("make-chunks: ERROR: post-write verification failed:", file=sys.stderr)
        for problem in problems:
            print(f"  - {problem}", file=sys.stderr)
        return 1
    print(summary)
    return 0


if __name__ == "__main__":
    sys.exit(main())

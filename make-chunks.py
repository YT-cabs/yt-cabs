#!/usr/bin/env python3
"""Split public/style.css + public/app.js into ~20k-char chunks and point
index.html at a small loader. Blood/Railway truncated large static files
live (bright4 finding); chunks keep every response small. Re-run after
editing style.css/app.js/index.html. final58 loader retries each chunk,
caps parallelism, falls back to single app.js, and validates every chunk
and single-file fallback by byte length + SHA-256 (manifest emitted here)
before caching/executing; SW validates the same manifest before caching."""
import pathlib, re, glob, os, json, hashlib
root = pathlib.Path(__file__).parent
pub = root / "public"
for old in glob.glob(str(pub / "c-style-*.css")) + glob.glob(str(pub / "c-app-*.js")):
    os.remove(old)

def manifest_entry(data_bytes):
    # [byteLength, sha256] over raw file bytes. Loader/SW validate the
    # DECODED body, so gzip transport encoding matches these values.
    return [len(data_bytes), hashlib.sha256(data_bytes).hexdigest()]

def split(src, prefix, ext):
    text = (pub / src).read_text(encoding="utf-8")
    chunks, i = [], 0
    while i < len(text):
        chunks.append(text[i:i+20000]); i += 20000
    entries = []
    for n, c in enumerate(chunks):
        (pub / f"{prefix}-{n}.{ext}").write_text(c, encoding="utf-8")
        entries.append(manifest_entry(c.encode("utf-8")))
    assert "".join(chunks) == text
    return len(chunks), entries

ns, style_entries = split("style.css", "c-style", "css")
na, app_entries = split("app.js", "c-app", "js")
file_entries = {}
for name, rel in (("/app.js", "app.js"), ("/style.css", "style.css"),
                  ("/icons/logo.png", "icons/logo.png")):
    file_entries[name] = manifest_entry((pub / rel).read_bytes())
loader_manifest = {"s": style_entries, "a": app_entries, "f": file_entries}

# final58: do NOT overwrite index loader / sw.js logic (validated shell,
# chunk fallback). Only update chunk counts, manifest + version refs.
f = pub / "index.html"; s = f.read_text(encoding="utf-8")
s, n_sub = re.subn(r"var V='final[0-9a-z]*',S=\d+,A=\d+,CH=\{[^;]*\};",
                   "var V='final58',S=%d,A=%d,CH=%s;" % (
                       ns, na, json.dumps(loader_manifest, separators=(",", ":"))), s)
assert n_sub == 1, "loader CH manifest line not found in index.html"
s = re.sub(r'\?v=final[0-9a-z]*', '?v=final58', s)
assert 'id="tabs"' in s and 'c-app-' in s and "V='final58'" in s
f.write_text(s, encoding="utf-8")

shell = ["/", "/index.html", "/offline.html", "/manifest.json", "/bug-ai.js?v=final58",
         "/contact.html", "/privacy.html", "/terms.html", "/refund.html",
         "/icons/icon-192.png", "/icons/icon-512.png", "/icons/logo.png",
         "/app.js?v=final58", "/style.css?v=final58"]
shell += [f"/c-style-{i}.css?v=final58" for i in range(ns)]
shell += [f"/c-app-{i}.js?v=final58" for i in range(na)]
sw_manifest = {}
for i, e in enumerate(style_entries):
    sw_manifest[f"/c-style-{i}.css"] = e
for i, e in enumerate(app_entries):
    sw_manifest[f"/c-app-{i}.js"] = e
sw_manifest.update(file_entries)

swf = pub / "sw.js"; sw = swf.read_text(encoding="utf-8")
sw, n_shell = re.subn(r"const SHELL = \[.*?\];",
                      "const SHELL = " + json.dumps(shell) + ";", sw, count=1, flags=re.S)
assert n_shell == 1, "SHELL not found in sw.js"
sw, n_man = re.subn(r"const CHUNK_MANIFEST = \{.*?\};",
                    "const CHUNK_MANIFEST = " + json.dumps(sw_manifest, separators=(",", ":")) + ";",
                    sw, count=1, flags=re.S)
assert n_man == 1, "CHUNK_MANIFEST not found in sw.js"
sw = re.sub(r"yt-cabs-final[0-9a-z]*", "yt-cabs-final58", sw)
sw = re.sub(r"\(final[0-9a-z]*\)", "(final58)", sw, count=1)
assert "yt-cabs-final58" in sw and "shellTypeOk" in sw
swf.write_text(sw, encoding="utf-8")
print(f"style chunks={ns} app chunks={na} sw shell={len(shell)} manifest entries={len(sw_manifest)}")

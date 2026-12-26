import json
#!/usr/bin/env python3
"""Split public/style.css + public/app.js into ~20k-char chunks and point
index.html at a small loader. Blood/Railway truncated large static files
live (bright4 finding); chunks keep every response small. Re-run after
editing style.css/app.js/index.html. final57 loader retries each chunk,
caps parallelism, falls back to single app.js."""
import pathlib, re, glob, os
root = pathlib.Path(__file__).parent
pub = root / "public"
for old in glob.glob(str(pub / "c-style-*.css")) + glob.glob(str(pub / "c-app-*.js")):
    os.remove(old)
def split(src, prefix, ext):
    text = (pub / src).read_text(encoding="utf-8")
    chunks, i = [], 0
    while i < len(text):
        chunks.append(text[i:i+20000]); i += 20000
    for n, c in enumerate(chunks):
        (pub / f"{prefix}-{n}.{ext}").write_text(c, encoding="utf-8")
    assert "".join(chunks) == text
    return len(chunks)
ns = split("style.css", "c-style", "css")
na = split("app.js", "c-app", "js")
# final57: do NOT overwrite index loader / sw.js logic (validated shell,
# chunk fallback). Only update chunk counts + version refs in place.
f = pub / "index.html"; s = f.read_text(encoding="utf-8")
s = re.sub(r"var V='final[0-9a-z]*',S=\d+,A=\d+;", f"var V='final57',S={ns},A={na};", s)
s = re.sub(r'\?v=final[0-9a-z]*', '?v=final57', s)
assert 'id="tabs"' in s and 'c-app-' in s and "V='final57'" in s
f.write_text(s, encoding="utf-8")
shell = ["/", "/index.html", "/offline.html", "/manifest.json", "/bug-ai.js?v=final57", "/contact.html", "/privacy.html", "/terms.html", "/refund.html",
         "/icons/icon-192.png", "/icons/icon-512.png"]
shell += [f"/c-style-{i}.css?v=final57" for i in range(ns)]
shell += [f"/c-app-{i}.js?v=final57" for i in range(na)]
swf = pub / "sw.js"; sw = swf.read_text(encoding="utf-8")
sw = re.sub(r"const SHELL = \[.*?\];", "const SHELL = " + json.dumps(shell) + ";", sw, count=1, flags=re.S)
sw = sw.replace("yt-cabs-final56", "yt-cabs-final57").replace("(final56)", "(final57)")
assert "yt-cabs-final57" in sw and "shellTypeOk" in sw
swf.write_text(sw, encoding="utf-8")
print(f"style chunks={ns} app chunks={na} sw shell={len(shell)}")

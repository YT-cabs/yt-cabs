import json
#!/usr/bin/env python3
"""Split public/style.css + public/app.js into ~20k-char chunks and point
index.html at a small loader. Blood/Railway truncated large static files
live (bright4 finding); chunks keep every response small. Re-run after
editing style.css/app.js/index.html. final55 loader retries each chunk,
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
loader = (root / "loader-template.js").read_text(encoding="utf-8")
loader = loader.replace("__S__", str(ns)).replace("__A__", str(na))
f = pub / "index.html"; s = f.read_text(encoding="utf-8")
s = re.sub(r'<link rel="stylesheet" href="style\.css\?v=[^"]+">', '', s)
if '<script src="app.js' in s:
    s = re.sub(r'<script src="app\.js\?v=[^"]+"></script>', lambda m: loader.strip(), s)
else:
    s = re.sub(r'<script>\n// chunk loader.*?</script>', lambda m: loader.strip(), s, flags=re.S)
s = re.sub(r'\?v=final[0-9a-z]*', '?v=final55', s)
assert 'sideBtn' not in s and 'id="tabs"' in s and 'c-app-' in s
f.write_text(s, encoding="utf-8")
print(f"style chunks={ns} app chunks={na}")

# PWA service worker: precache shell + versioned chunks; API/APK never cached.
# Install is resilient: one failed precache entry must not kill the update
# (that left phones stuck on the old cache). skipWaiting + clients.claim,
# index.html reloads once on controllerchange.
shell = ["/", "/index.html", "/offline.html", "/manifest.json", "/bug-ai.js?v=final55", "/contact.html",
         "/icons/icon-192.png", "/icons/icon-512.png"]
shell += [f"/c-style-{i}.css?v=final55" for i in range(ns)]
shell += [f"/c-app-{i}.js?v=final55" for i in range(na)]
sw = """// YT Cabs PWA cache (final55). Cached UI opens offline; booking, live
// tracking and AI help still need internet. /api/ is NEVER cached.
const CACHE = 'yt-cabs-final55';
const SHELL = %s;
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.endsWith('.apk')) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(r => {
      if (r.ok && (url.pathname === '/' || url.pathname === '/index.html') && (r.headers.get('content-type') || '').includes('text/html')) { const copy = r.clone(); caches.open(CACHE).then(c => c.put('/index.html', copy)); } return r;
    }).catch(() => caches.match('/index.html').then(m => m || caches.match('/offline.html'))));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => {
    const net = fetch(e.request).then(r => {
      if (r.ok && SHELL.includes(url.pathname + url.search)) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => hit);
    return hit || net;
  }));
});
""" % json.dumps(shell)
(pub / "sw.js").write_text(sw, encoding="utf-8")
print("sw.js shell entries:", len(shell))

#!/usr/bin/env python3
"""Split public/style.css + public/app.js into ~20k-char chunks and point
index.html at a small loader. Blood/Railway truncated large static files
live (bright4 finding); chunks keep every response small. Re-run after
editing style.css/app.js/index.html."""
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
loader = f"""<script>
// final chunk loader: large static files truncated live, load in parts
(function(){{var S={ns},A={na};
function get(u){{return fetch(u).then(function(r){{if(!r.ok)throw new Error(u);return r.text();}});}}
function all(p,n,e){{var ps=[];for(var i=0;i<n;i++)ps.push(get(p+i+'.'+e+'?v=final4'));return Promise.all(ps).then(function(x){{return x.join('');}});}}
all('c-style-',S,'css').then(function(css){{var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);}});
all('c-app-',A,'js').then(function(js){{var sc=document.createElement('script');sc.textContent=js;document.body.appendChild(sc);}});
}})();
</script>"""
f = pub / "index.html"; s = f.read_text(encoding="utf-8")
s = re.sub(r'<link rel="stylesheet" href="style\.css\?v=[^"]+">', '', s)
s = re.sub(r'<script src="app\.js\?v=[^"]+"></script>', loader, s)
s = re.sub(r'var S=\d+,A=\d+;', f'var S={ns},A={na};', s)
s = re.sub(r'\?v=final\d*', '?v=final4', s)
assert 'sideBtn' not in s and 'id="tabs"' in s and 'c-app-' in s
f.write_text(s, encoding="utf-8")
print(f"style chunks={ns} app chunks={na}")

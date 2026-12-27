// final59 loader template (reference only; the live loader is inline in
// public/index.html). Synced byte-for-byte from the live final58 loader
// logic, version bumped to final59: validated directAppJs() fallback,
// reloadForDirectAppJs() clean-reload fallback, visible styleFallback()
// banner, sessionStorage useDirect flag, window.__ytRetryUrl() retry.
// make-chunks.py emits only V/S/A/CH into index.html (CH.f now also
// covers /bug-ai.js, icons, policy pages, /offline.html, /manifest.json);
// it does NOT regenerate this template or the loader logic. If the live
// loader changes, re-sync this file from index.html in the same round.
// Preceded in index.html by: <script src="bug-ai.js?v=final66"></script>
<script>
// chunk loader (iface4): retry each chunk, cap parallelism (17 parallel
// fetches on a phone could stall/fail one chunk and the whole app never
// opened), fall back to the single app.js, and always show a real error.
(function(){
var V='final66',S=__S__,A=__A__,CH=__CH__; /* final59 chunk lengths+sha256, emitted by make-chunks.py */
function sha256Hex(buf){
  if(!(window.crypto&&crypto.subtle&&crypto.subtle.digest))return Promise.resolve(null); // length-only fallback
  return crypto.subtle.digest('SHA-256',buf).then(function(h){
    return Array.prototype.map.call(new Uint8Array(h),function(b){return ('0'+b.toString(16)).slice(-2);}).join('');
  }).catch(function(){return null;});
}
function validateBuf(u,buf,expect){
  // final59: expected [byteLength, sha256] from make-chunks manifest.
  // Decoded body is validated, so gzip transport never false-rejects.
  if(expect&&expect[0]!=null&&buf.byteLength!==expect[0])return Promise.reject(new Error(u+' length '+buf.byteLength+'/'+expect[0]));
  if(!expect||!expect[1])return Promise.resolve(buf);
  return sha256Hex(buf).then(function(hex){
    if(hex&&hex!==expect[1])throw new Error(u+' hash mismatch');
    return buf;
  });
}
function get(u,tries,expect){
  return new Promise(function(res,rej){
    var attempt=0;
    (function go(){
      attempt++;
      var ctl=('AbortController' in window)?new AbortController():null;
      // final59: timeout stays armed until the BODY is fully read +
      // validated (headers alone used to clear it; a stalled body hung).
      var to=setTimeout(function(){if(ctl)try{ctl.abort();}catch(e){}},12000);
      fetch(u+(attempt>1?'&r='+attempt:''),ctl?{signal:ctl.signal,credentials:'same-origin'}:{credentials:'same-origin'})
        .then(function(r){if(!r.ok)throw new Error(u+' '+r.status);var ct=(r.headers.get('content-type')||'').toLowerCase();if(/\.js(\?|$)/.test(u)&&ct.indexOf('javascript')<0&&ct.indexOf('ecmascript')<0)throw new Error(u+' bad type '+ct);if(/\.css(\?|$)/.test(u)&&ct.indexOf('text/css')<0)throw new Error(u+' bad type '+ct);
          var cl=r.headers.get('content-length'),enc=(r.headers.get('content-encoding')||'').toLowerCase();
          return r.arrayBuffer().then(function(buf){
            if(cl&&(!enc||enc==='identity')&&buf.byteLength!==Number(cl))throw new Error(u+' truncated '+buf.byteLength+'/'+cl);
            if(!buf.byteLength)throw new Error(u+' empty');
            return validateBuf(u,buf,expect);
          }).then(function(buf){return new TextDecoder().decode(buf);});})
        .then(function(t){clearTimeout(to);res(t);})
        .catch(function(e){clearTimeout(to);if(attempt<tries)setTimeout(go,400*attempt);else rej(e);});
    })();
  });
}
function all(p,n,e){
  var out=new Array(n),next=0,active=0;
  return new Promise(function(res,rej){
    function pump(){
      while(active<4&&next<n){
        (function(i){active++;
          get(p+i+'.'+e+'?v='+V,3,(p==='c-style-'?CH.s:CH.a)[i]).then(function(t){out[i]=t;active--;pump();},rej);
        })(next++);
      }
      if(next>=n&&active===0)res(out.join(''));
    }
    pump();
  });
}
function fail(){
  if(window.__ytRendered)return;
  var a=document.getElementById('app');
  if(a)a.innerHTML='<div class="card sheet-static"><h3 class="card-title">⚠️ YT Cabs</h3>'
    +'<p>பக்கம் வரவில்லை — இணையம் slow-ஆ இருக்கலாம்.<br>Page could not load — connection may be slow.</p>'
    +'<button class="big" onclick="location.replace(window.__ytRetryUrl())">மீண்டும் முயல் / Retry</button></div>';
}
function directAppJs(){
  // final59: single-file fallback is length/hash validated BEFORE execute
  get('app.js?v='+V+'&r='+Date.now(),2,CH.f['/app.js']).then(function(js){
    var sc=document.createElement('script');sc.textContent=js;document.body.appendChild(sc);
    setTimeout(function(){if(!window.__ytRendered)fail();},15000);
  }).catch(function(){
    var sc=document.createElement('script');sc.src='app.js?v='+V+'&r='+Date.now();
    sc.onerror=fail;document.body.appendChild(sc);
    setTimeout(function(){if(!window.__ytRendered)fail();},15000);
  });
}
function reloadForDirectAppJs(){
  // Chunk code already (partly) executed: loading app.js in this same page
  // would clash with its top-level const declarations. Reload ONCE with a
  // flag so the loader goes straight to app.js; app/mode are preserved.
  try{
    var rec=null;try{rec=JSON.parse(sessionStorage.getItem('yt_chunk_fallback')||'null');}catch(e){}
    if(rec&&rec.v===V&&Date.now()-Number(rec.at||0)<3600000&&Number(rec.count||0)>=1){fail();return;} /* final66 max 1 fallback reload/version/hour */
    sessionStorage.setItem('yt_chunk_fallback',JSON.stringify({v:V,at:Date.now(),count:1}));
  }catch(e){fail();return;}
  var q=new URLSearchParams(location.search),p=new URLSearchParams();
  ['app','mode'].forEach(function(k){if(q.get(k))p.set(k,q.get(k));});
  p.set('r',Date.now());
  location.replace(location.pathname+'?'+p.toString());
}
var useDirect=false;
try{var _rec=JSON.parse(sessionStorage.getItem('yt_chunk_fallback')||'null');useDirect=!!(_rec&&_rec.v===V&&Date.now()-Number(_rec.at||0)<3600000);}catch(e){} /* final66 marker kept: count persists, no reload loop */
// final59: style chunk failure must be VISIBLE, never a silent unstyled
// page. Fall back to the single style.css and show a banner (inline
// styles, so it is readable even with no stylesheet at all) until the
// fallback loads; if that fails too, banner stays with Retry.
function styleFallback(){
  if(document.getElementById('ytStyleFallback'))return;
  var bar=document.createElement('div');bar.id='ytStyleFallback';bar.setAttribute('role','status');
  bar.style.cssText='position:fixed;left:12px;right:12px;bottom:84px;z-index:99999;background:#111;color:#fff;border:2px solid #f5c518;border-radius:14px;padding:12px 14px;font:600 15px system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35)';
  bar.innerHTML='⚠️ வடிவமைப்பு வரவில்லை — மாற்று வழியில் முயல்கிறோம்… / Design could not load — trying another way… ';
  var btn=document.createElement('button');btn.type='button';btn.textContent='மீண்டும் முயல் / Retry';
  btn.style.cssText='background:#f5c518;color:#111;border:0;border-radius:10px;padding:8px 14px;font-weight:800;margin-left:8px';
  btn.onclick=function(){location.replace(window.__ytRetryUrl());};
  bar.appendChild(btn);document.body.appendChild(bar);
  get('style.css?v='+V+'&r='+Date.now(),2,CH.f['/style.css']).then(function(css){
    var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
    var b=document.getElementById('ytStyleFallback');if(b)b.remove();
  }).catch(function(){bar.firstChild.textContent='⚠️ வடிவமைப்பு வரவில்லை — இணையத்தைச் சரிபார்த்து மீண்டும் முயலுங்கள். / Design could not load — check connection and retry. ';});
}
all('c-style-',S,'css').then(function(css){
  if(!css||css.length<1000||css.indexOf('}')<0)throw new Error('style chunks incomplete');
  var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
}).catch(styleFallback);
if(useDirect){directAppJs();}
else all('c-app-',A,'js').then(function(js){
  var threw=false;
  var onErr=function(){threw=true;};
  window.addEventListener('error',onErr);
  try{
    var sc=document.createElement('script');sc.textContent=js;document.body.appendChild(sc);
  }catch(e){threw=true;}
  window.removeEventListener('error',onErr);
  if(window.__ytRendered)return;
  if(threw){reloadForDirectAppJs();return;}
  // Execution finished (or hung part-way) without rendering: give a short
  // grace for slow phones, then fall back to app.js via one clean reload.
  setTimeout(function(){if(!window.__ytRendered)reloadForDirectAppJs();},6000);
}).catch(function(){
  // chunks failed to fetch (stale SW cache / network): nothing executed
  // yet, so one direct app.js attempt in this page is safe.
  directAppJs();
});
})();
</script>

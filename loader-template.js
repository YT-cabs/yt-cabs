// final58 loader template (reference; live loader is inline in index.html, counts+manifest emitted by make-chunks.py)
<script>
// chunk loader (iface4): retry each chunk, cap parallelism (17 parallel
// fetches on a phone could stall/fail one chunk and the whole app never
// opened), fall back to the single app.js, and always show a real error.
(function(){
var V='final58',S=__S__,A=__A__,CH=__CH__; /* lengths+sha256 from make-chunks.py */
function sha256Hex(buf){
  if(!(window.crypto&&crypto.subtle&&crypto.subtle.digest))return Promise.resolve(null);
  return crypto.subtle.digest('SHA-256',buf).then(function(h){
    return Array.prototype.map.call(new Uint8Array(h),function(b){return ('0'+b.toString(16)).slice(-2);}).join('');
  }).catch(function(){return null;});
}
function validateBuf(u,buf,expect){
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
      var to=setTimeout(function(){if(ctl)try{ctl.abort();}catch(e){}},12000); // armed until body complete+validated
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
    +'<button class="big" onclick="location.replace(location.pathname+\'?r=\'+Date.now())">மீண்டும் முயல் / Retry</button></div>';
}
all('c-style-',S,'css').then(function(css){var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);}).catch(function(){});
all('c-app-',A,'js').then(function(js){
  var sc=document.createElement('script');sc.textContent=js;document.body.appendChild(sc);
}).catch(function(){
  // chunks failed (stale SW cache / network): one direct app.js attempt
  var sc=document.createElement('script');sc.src='app.js?v='+V+'&r='+Date.now();
  sc.onerror=fail;document.body.appendChild(sc);
  setTimeout(fail,15000);
});
})();
</script>

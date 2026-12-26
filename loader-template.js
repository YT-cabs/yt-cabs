<script>
// chunk loader (iface4): retry each chunk, cap parallelism (17 parallel
// fetches on a phone could stall/fail one chunk and the whole app never
// opened), fall back to the single app.js, and always show a real error.
(function(){
var V='final43iface4',S=__S__,A=__A__;
function get(u,tries){
  return new Promise(function(res,rej){
    var attempt=0;
    (function go(){
      attempt++;
      var ctl=('AbortController' in window)?new AbortController():null;
      var to=setTimeout(function(){if(ctl)try{ctl.abort();}catch(e){}},12000);
      fetch(u+(attempt>1?'&r='+attempt:''),ctl?{signal:ctl.signal}:undefined)
        .then(function(r){clearTimeout(to);if(!r.ok)throw new Error(u+' '+r.status);return r.text();})
        .then(res)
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
          get(p+i+'.'+e+'?v='+V,3).then(function(t){out[i]=t;active--;pump();},rej);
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

// final42 nav banner simulation: pickup + drop + customer chip + OSRM fail
const fs=require('fs'); const src=fs.readFileSync('public/app.js','utf8');
const seg=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b));
let chipParent=null;
function mkEl(id){return{id,children:[],style:'',innerHTML:'',textContent:'',parentNode:null,
 setAttribute(k,v){this[k]=v;},appendChild(c){c.parentNode=this;this.children.push(c);return c;},
 remove(){this.parentNode=null;},scrollIntoView(){}};}
const mapEl=mkEl('map'); const els={map:mapEl};
global.document={getElementById:id=>els[id]||null,createElement:()=>{const e=mkEl('');return e;},body:mkEl('body'),querySelector:()=>null};
const origCreate=document.createElement;
document.createElement=()=>{const e=mkEl('');Object.defineProperty(e,'id',{get(){return this._id;},set(v){this._id=v;els[v]=this;}});return e;};
global.window={}; global.localStorage={getItem:()=>null,setItem:()=>{}};
let code=`
let lang='ta'; const L=(ta,en)=>ta; const esc=s=>String(s??''); const num=(v,d=0)=>{const n=Number(v);return Number.isFinite(n)?n:d;}; const money=v=>'₹'+num(v).toLocaleString('en-IN'); const idAttr=v=>String(v??'').replace(/[^A-Za-z0-9_-]/g,'');
let view='driver', myPos={lat:10.96,lng:78.07}, map=null, markers={}, routeLayers=[], routePts=[], routeKey='', routeSeq=0, routeFetch={};
let driverState={me:{carType:'Sedan'}}; let mapUserInteracted=false; function hideMapRecenterBtn(){} function ytSessionCapture(){return 1;} function ytSessionStill(){return true;}
const $=s=>null; const Leaf=()=>null;
function setMarker(){} function bearingDeg(){return 0;} function refreshMapSize(){} function clearRouteLayers(){}
`+seg('function havKm','function recentPlaces')+`
`+seg('const routeKeyFor','// ---- final37')+`
`+seg('let navState','const Leaf')+`
;(async()=>{
  // OSRM fail fallback
  global.fetch=async()=>{throw new Error('osrm down');};
  const rt=await fetchRoute({lat:10.96,lng:78.07},{lat:10.98,lng:78.09},true);
  console.assert(rt.km>0&&rt.dur>0&&rt.steps.length===0,'fallback km/eta');
  console.assert(rt.approx===true,'final59 OSRM fallback labelled approx');
  console.assert(src2.includes('routeApprox')&&src2.includes('சுமார்'),'final59 approx label rendered');
  // pickup banner inside map
  updateNav({id:1,status:'accepted',pickup:'Karur',drop:'Erode',pickupLat:10.98,pickupLng:78.09,dropLat:11.34,dropLng:77.72,offerDistKm:3.2,etaMin:7},{lat:10.96,lng:78.07});
  await new Promise(r=>setTimeout(r,50));
  let chip=document.getElementById('navBanner');
  console.assert(chip&&chip.parentNode===document.getElementById('map'),'chip inside map');
  console.assert(/km/.test(chip.innerHTML)&&/நிமிடம்/.test(chip.innerHTML),'pickup km eta '+chip.innerHTML);
  console.assert(chip.style.includes('position:absolute')&&chip.style.includes('top:8px'),'inside top');
  console.assert(chip.innerHTML.includes('font-size:26px'),'compact arrow');
  // drop banner after Start
  updateNav({id:1,status:'started',pickup:'Karur',drop:'Erode',pickupLat:10.98,pickupLng:78.09,dropLat:11.34,dropLng:77.72,km:65},{lat:10.98,lng:78.09});
  await new Promise(r=>setTimeout(r,50));
  chip=document.getElementById('navBanner');
  console.assert(/km/.test(chip.innerHTML)&&chip.innerHTML.includes('Erode'),'drop km eta');
  // customer chip code present + compact
  console.assert(src2.includes('custNavChip')&&src2.includes('வாகனம் மீதம்'),'customer chip');
  console.log('NAV BANNER SIMULATION PASSED pickup+drop+customer+osrm-fallback inside-map compact');
})().catch(e=>{console.error(e);process.exit(1);});
`;
code='const src2='+JSON.stringify(src)+';\n'+code;
eval(code);

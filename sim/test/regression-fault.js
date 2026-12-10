/* P0 white screen (owner playtest 2026-12-10): sim/perf.js fault handling, stubbed scope (no browser).
   context loss -> visible notice (no reload yet), restore -> notice gone + shaders re-primed; no restore in 8 s -> reload offer;
   render watchdog -> notice only during play (title menu has a static backdrop) after 3 s without a render, gone when rendering resumes;
   uncaught errors / rejections recorded. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'../perf.js'),'utf8');let fail=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fail++};
let now=0;const raf=[],timers=[],winL={},cvL={};
const el=()=>{const e={style:{},hidden:false,attrs:{},_h:'',set innerHTML(v){this._h=v;this.kids={h3:{textContent:''},p:{textContent:''},button:/<button/.test(v)?{focus(){},onclick:null}:null}},get innerHTML(){return this._h},
 setAttribute(k,v){this.attrs[k]=v},querySelector(q){return this.kids[q]||null}};return e};
const body={kids:[],appendChild(e){this.kids.push(e)}};
const R3D={pr:1,setPixelRatio(p){this.pr=p},getPixelRatio(){return this.pr},shadowMap:{enabled:true,type:0,autoUpdate:true,needsUpdate:false},info:{render:{calls:0,triangles:0},programs:[]},
 domElement:{addEventListener(k,f){cvL[k]=f}},render(){},getViewport(t){return t},getScissor(t){return t},getScissorTest(){return false},setScissorTest(){},setViewport(){},setScissor(){}};
const GM={started:false,over:false};let primed=0;
const ctx={R3D,GM,scene:{traverse(){}},cam:{},THREE:{PCFSoftShadowMap:2,PCFShadowMap:1,Vector4:function(){return {}}},performance:{now:()=>now},console:{log(){},warn(){},error(){}},
 window:{devicePixelRatio:1,addEventListener(k,f){winL[k]=f}},location:{search:'',reload(){ctx.reloaded=1}},localStorage:{getItem(){return null},setItem(){}},navigator:{webdriver:false},
 document:{hidden:false,createElement:el,body},URLSearchParams,worldInit(){},requestAnimationFrame:f=>raf.push(f),setTimeout:(f,ms)=>timers.push({f,at:now+ms}),gmSave(){ctx.saved=1}};
vm.createContext(ctx);vm.runInContext(src+';this.F=PFAULT;this.P=PRIME;gfxPrime=function(t){this.__primed=(this.__primed||0)+1};',ctx);
const F=ctx.F;ctx.worldInit();
const tick=ms=>{now+=ms;const L=raf.splice(0);L.forEach(f=>f(now));for(const t of timers.slice())if(t.at<=now){timers.splice(timers.indexOf(t),1);t.f()}};
const ui=()=>F.ui&&!F.ui.hidden?F.ui:null;
/* title: no renders for 10 s -> no verdict */
for(let i=0;i<10;i++){R3D.render();tick(16)}for(let i=0;i<600;i++)tick(16);ok(!ui(),'title menu (static backdrop, no render) raises no notice');
/* play: rendering every frame -> nothing; then rendering stops 3+ s -> notice with reload */
GM.started=true;for(let i=0;i<120;i++){R3D.render();tick(16)}ok(!ui(),'normal play: no notice');
for(let i=0;i<200;i++)tick(16);ok(!!ui()&&!!ui().kids.button&&/angehalten/.test(ui().kids.h3.textContent),'3 s without a render during play -> notice with reload offer');
ui().kids.button.onclick();ok(ctx.saved===1&&ctx.reloaded===1,'reload saves progress first');
R3D.render();tick(16);ok(!ui(),'rendering resumes -> notice gone');
/* context loss */
let prevented=0;cvL.webglcontextlost({preventDefault(){prevented++}});ok(prevented===1&&!!ui()&&!ui().kids.button&&/wiederhergestellt/.test(ui().kids.h3.textContent),'context lost: preventDefault + notice without reload');
for(let i=0;i<300;i++)tick(16);ok(!!ui()&&/wiederhergestellt/.test(ui().kids.h3.textContent),'no watchdog verdict while the context is lost');
cvL.webglcontextrestored();tick(16);ok(!ui()&&ctx.__primed===1&&R3D.shadowMap.needsUpdate===true,'context restored: notice gone, shaders re-primed');
cvL.webglcontextlost({preventDefault(){}});for(let i=0;i<520;i++){tick(16)}ok(!!ui()&&!!ui().kids.button&&/nicht verf/.test(ui().kids.h3.textContent),'no restore in 8 s -> reload offer');
winL.error({error:new Error('boom')});winL.unhandledrejection({reason:new Error('late')});ok(F.errs.length===2&&F.errs[0].msg==='boom'&&F.errs[1].kind==='rejection','errors and rejections recorded');
/* browser order (found on a34a14f): R3D does not exist when perf.js loads; it exists at worldInit. A > 1 s hitch followed by normal rendering must
   never raise the notice (before the fix the hook was missing, the hitch armed the watchdog and 3 s later 'Darstellung angehalten' covered a live scene). */
{const raf2=[];let t2=0;const R2={pr:1,setPixelRatio(){},getPixelRatio(){return 1},shadowMap:{enabled:true,autoUpdate:true},info:{render:{},programs:[]},domElement:{addEventListener(){}},render(){},
  getViewport(x){return x},getScissor(x){return x},getScissorTest(){return false},setScissorTest(){},setViewport(){},setScissor(){}};
 const c2={GM:{started:true,over:false},scene:{traverse(){}},cam:{},THREE:{PCFSoftShadowMap:2,PCFShadowMap:1,Vector4:function(){return {}}},performance:{now:()=>t2},console:{log(){},warn(){},error(){}},
  window:{devicePixelRatio:1,addEventListener(){}},location:{search:'',reload(){}},localStorage:{getItem(){return null},setItem(){}},navigator:{webdriver:false},
  document:{hidden:false,createElement:el,body:{appendChild(){}}},URLSearchParams,worldInit(){},requestAnimationFrame:f=>raf2.push(f),setTimeout(){}};
 vm.createContext(c2);vm.runInContext(src+';this.F=PFAULT;',c2);c2.R3D=R2;c2.worldInit();
 const fr=(ms,render)=>{t2+=ms;if(render)c2.R3D.render();raf2.splice(0).forEach(f=>f(t2))};
 for(let i=0;i<60;i++)fr(16,true);ok(c2.F.hooked&&c2.F.renders>=60,'render hook installed at worldInit when R3D did not exist at load ('+c2.F.renders+' renders seen)');
 fr(1600,true);for(let i=0;i<400;i++)fr(16,true);ok(!(c2.F.ui&&!c2.F.ui.hidden),'a 1.6 s hitch followed by normal rendering raises no notice');
 for(let i=0;i<250;i++)fr(16,false);ok(!!(c2.F.ui&&!c2.F.ui.hidden),'rendering really stops during play -> notice');}
console.log(fail?'\nFAILED '+fail:'\nALL OK');process.exit(fail?1:0);

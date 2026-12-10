#!/usr/bin/env node
/* Per-location performance profile of the real game with the ?perf=1 diagnostics (sim/perfdiag.js).
   flock /home/bio-dev/bio-release/v51-browser.lock node tools/qa/perf-profile.js [outdir] [--smoke] [--lite] [--sec=10] [--hitch=1500] [--file=index.html]
   Real input: the start button, held movement keys (CDP key events). DIAGNOSTIC only (never gameplay evidence): the player is placed at each
   location by SIMDBG.teleport / PL.ry, and the NAV probe sets PL.ry to face a wall; everything measured afterwards runs through the normal game loop.
   On this VPS the browser renders with SwiftShader (no GPU, 1-4 FPS): the frame rate and the RENDER/GAP shares say nothing about a Mac. What is
   comparable is the CPU side (update ms, animation ms, per-function CPU profile, asset stalls, long tasks, main-thread task time).
   Output (raw, on disk): <outdir>/loc-<name>.json, boot.json, boot.cpuprofile (start button -> characters attached), walk-*.cpuprofile,
   walk-*.json, nav-probe.json, shots *.png, meta.json.  Aggregate with: node tools/qa/perf-aggregate.js <outdir> */
const fs=require('fs'),path=require('path');
const {open}=require('../../sim/test/e2e/harness');
const A=process.argv.slice(2),has=f=>A.includes(f),opt=(k,d)=>{const a=A.find(x=>x.startsWith(k+'='));return a?a.slice(k.length+1):d};
const SMOKE=has('--smoke'),LITE=has('--lite'),SEC=+opt('--sec',10),HITCH=+opt('--hitch',SMOKE?1500:250),FILE=opt('--file','index.html');
const stamp=new Date().toISOString().replace(/[:.]/g,'-').slice(0,19);
const out=path.resolve(A.find(a=>!a.startsWith('--'))||'/home/bio-dev/bio-release/v5.1/perf/'+stamp+(SMOKE?'-smoke':LITE?'-lite':''));
fs.mkdirSync(out,{recursive:true});
const wj=(n,o)=>fs.writeFileSync(path.join(out,n),JSON.stringify(o,null,1));
/* places: [name, x, z, floor, ry, pitch]. Look direction is (-sin ry, -cos ry). Coordinates from sim/field.js PLACES, sim/wb101-game.js WBG_POSES / WBG_STAND. */
const LOCS=[['garderobe-start',14.6,8.62,0,Math.PI,-.06],['corridor',4,6,0,Math.PI/2,-.04],['sala-controllo',7.7,11.4,0,0,-.04],['hall-center',-3,1,0,Math.PI/2,-.04],
 ['hall-wb101',-13.5,3.9,0,0,-.10],['weighing-booth',-13.5,1.2,0,0,-.10],['upper-floor-1','S0','',1,0,-.04],['upper-floor-2','S1','',2,0,-.04]];
(async()=>{const h=await open({out,file:FILE}),{js,wait,sleep,tap,key,shot,cdp}=h;const meta={file:FILE,smoke:SMOKE,lite:LITE,sec:SEC,hitchParam:HITCH,viewport:[960,540],started:stamp,steps:[]};
 const say=(...a)=>console.log(...a),step=(n,v)=>{meta.steps.push({n,v});say('step',n,v===undefined?'':JSON.stringify(v).slice(0,200))};
 const cards=async()=>{let ft=0,k=0;for(;k<10;k++){const c=await js(`(()=>{const c=document.querySelector('#card');if(!c||c.hidden)return null;const q=[...c.querySelectorAll('.lmq')].filter(b=>!b.classList.contains('on')&&!b.disabled),f=[...c.querySelectorAll('.cft button')];
   const b=q.length?q[0]:f.length?(c.querySelector('.lmq')?f[Math.min(f.length-1,${ft>1?1:0})]:f[f.length-1]):null;if(!b)return {none:1};const r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,foot:!q.length}})()`);
   if(!c)return k;if(c.none)await h.key('Escape');else{if(c.foot)ft++;await h.tapXY(c.x,c.y)}await sleep(600)}return k};
 const settle=async()=>{let n=0;for(let k=0;k<6;k++){await sleep(1000);n+=await cards();if(n&&k>1)break}return n};
 const metrics=async()=>{const r=await cdp('Performance.getMetrics');const o={};for(const m of r.metrics)o[m.name]=m.value;return o};
 const diff=(a,b)=>{const o={};for(const k of['Timestamp','TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration','V8CompileDuration'])if(a[k]!==undefined&&b[k]!==undefined)o[k]=+(b[k]-a[k]).toFixed(3);o.heapDeltaMB=+((b.JSHeapUsedSize-a.JSHeapUsedSize)/1048576).toFixed(1);o.heapMB=+(b.JSHeapUsedSize/1048576).toFixed(1);
  o.mainThreadBusy=o.Timestamp>0?+(o.TaskDuration/o.Timestamp).toFixed(2):null;return o};
 const prof=async(name,interval)=>{await cdp('Profiler.setSamplingInterval',{interval});await cdp('Profiler.start');return async()=>{const r=await cdp('Profiler.stop');fs.writeFileSync(path.join(out,name+'.cpuprofile'),JSON.stringify(r.profile));return name}};
 try{
  await h.viewport(960,540);
  if(LITE){const {LITE:L}=require('./probe');await cdp('Page.enable');await cdp('Page.addScriptToEvaluateOnNewDocument',{source:L})}
  await cdp('Profiler.enable');await cdp('Performance.enable');
  await h.load(true,'?perf=1&perfhitch='+HITCH);
  step('flag-on',await js('({log:typeof __perfLog,diag:typeof __perfDiag,overlay:!!document.getElementById("perfdiag"),text:(document.getElementById("perfdiag")||{}).textContent})'));
  await sleep(2500);await shot('title-perf1');
  /* ---- boot: start button until the characters have attached ---- */
  const stopBoot=await prof('boot',500);const m0=await metrics();const t0=Date.now();
  await tap('#gt-go');
  await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'start',180000);step('started-ms',Date.now()-t0);
  let attached=null;const ta=Date.now();
  for(let i=0;i<120&&!attached;i++){await cards();attached=await js('window.CSDBG?(()=>{const s=CSDBG.st("trainer");return s&&s.v2?{v2:1}:null})():null');if(!attached)await sleep(2000)}
  const m1=await metrics();step('chars-attached',{ok:!!attached,afterStartMs:Date.now()-t0,waitedMs:Date.now()-ta});
  await stopBoot();wj('boot.json',{attached:!!attached,ms:Date.now()-t0,metrics:diff(m0,m1),report:await js('__perfLog()')});
  await settle();await sleep(1500);await shot('play-perf1-start');
  if(SMOKE){step('smoke-report',await js('(()=>{const r=__perfLog();return {window:r.window2s,chars:r.characters,totals:r.totals,stalls:r.assetStalls.slice(-6),h:r.hitches.slice(-4)}})()'));
   step('overlay-text',await js('document.getElementById("perfdiag").textContent'));step('console-errors',h.errors.slice(0,5));wj('meta.json',meta);return}
  /* ---- locations ---- */
  const S=await js('(()=>({S:(typeof STAIRS=="undefined"?[]:STAIRS).map(s=>({f:s.f,sx:s.sx,za:s.za,zb:s.zb,dir:s.dir})),FLY:(typeof FLY=="undefined"?null:FLY)}))()');meta.stairs=S;
  for(const [name,x0,z0,fl,ry,pt] of LOCS){
   let x=x0,z=z0;if(x0==='S0'||x0==='S1'){const s=S.S[x0==='S0'?0:1];if(!s)continue;x=s.sx;z=s.zb+(s.zb>s.za?1:-1)*1.2}
   await js(`(()=>{SIMDBG.teleport({x:${x},z:${z},fl:${fl}},${ry});PL.pt=${pt};return 1})()`);const nc=await settle();await sleep(1500);
   const at=await js('({x:+PL.x.toFixed(2),z:+PL.z.toFixed(2),fl:PL.fl,y:+PL.y.toFixed(2),room:roomOf(PL)})');
   await js('__perfDiag.reset()');const a=await metrics();await sleep(SEC*1000);const b=await metrics();
   const rep=await js('__perfLog()'),w=await js(`__perfDiag.window(${SEC*1000+1000})`),sc=await js(`__perfDiag.scripts(${SEC*1000+1000}).slice(0,16)`);
   wj('loc-'+name+'.json',{name,requested:{x,z,fl,ry},at,cardsAnswered:nc,seconds:SEC,metrics:diff(a,b),window:w,scripts:sc,report:rep});await shot('loc-'+name);
   step('loc',{name,at,fps:+w.fps.toFixed(2),avgMs:+w.avg.toFixed(0),upd:+w.upd.toFixed(1),anim:+w.anim.toFixed(1),render:+w.render.toFixed(1),calls:w.calls,hitches:rep.totals.hitchesByClass})}
  /* ---- walking with a held key (real input) under the CPU profiler ---- */
  for(const [name,x,z,fl,ry] of [['corridor',14.6,6.4,0,Math.PI/2],['hall',-3,1,0,Math.PI/2]]){
   await js(`(()=>{SIMDBG.teleport({x:${x},z:${z},fl:${fl}},${ry});PL.pt=-.04;return 1})()`);await settle();await sleep(1000);
   await js('__perfDiag.reset()');const p0=await js('({x:PL.x,z:PL.z})');const stop=await prof('walk-'+name,250);const a=await metrics();
   await key('KeyW','down');await sleep(Math.max(6000,SEC*800));await key('KeyW','up');const b=await metrics();await stop();const p1=await js('({x:PL.x,z:PL.z})');
   wj('walk-'+name+'.json',{from:p0,to:p1,movedM:+Math.hypot(p1.x-p0.x,p1.z-p0.z).toFixed(2),metrics:diff(a,b),window:await js('__perfDiag.window(60000)'),scripts:await js('__perfDiag.scripts(60000).slice(0,16)'),report:await js('__perfLog()')});
   step('walk',{name,moved:+Math.hypot(p1.x-p0.x,p1.z-p0.z).toFixed(2)})}
  /* ---- NAV probe: face a wall, hold W (diagnostic placement; the key is real) ---- */
  await js(`(()=>{SIMDBG.teleport({x:14.6,z:8.62,fl:0},Math.PI);return 1})()`);await settle();
  const ang=await js(`(()=>{const o={x:PL.x,z:PL.z},fl=PL.fl;for(let k=0;k<32;k++){const a=k*Math.PI/16,q=collide(o.x-Math.sin(a)*.9,o.z-Math.cos(a)*.9,fl),q2=collide(o.x-Math.sin(a)*.5,o.z-Math.cos(a)*.5,fl);
     if(Math.hypot(q[0]-(o.x-Math.sin(a)*.9),q[1]-(o.z-Math.cos(a)*.9))>.3&&Math.hypot(q2[0]-(o.x-Math.sin(a)*.5),q2[1]-(o.z-Math.cos(a)*.5))>.05)return a}return null})()`);
  if(ang==null)step('nav-probe','NOT RUN: no blocked direction found');
  else{await js(`(PL.ry=${ang},__perfDiag.reset(),1)`);const p0=await js('({x:PL.x,z:PL.z})');await key('KeyW','down');await sleep(4000);const rep=await js('__perfLog()');await key('KeyW','up');const p1=await js('({x:PL.x,z:PL.z})');
   wj('nav-probe.json',{ang,from:p0,to:p1,nav:rep.hitches.filter(x=>x.cls==='NAV'),totals:rep.totals});step('nav-probe',{ang,moved:+Math.hypot(p1.x-p0.x,p1.z-p0.z).toFixed(2),navRecords:rep.hitches.filter(x=>x.cls==='NAV').length})}
  await shot('nav-probe-overlay');
  /* ---- the same game without the flag: no overlay ---- */
  await h.load(true,'');step('flag-off-title',await js('({log:typeof __perfLog,diag:typeof __perfDiag,overlay:!!document.getElementById("perfdiag")})'));
  await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'start (no flag)',180000);await settle();await sleep(1500);await shot('play-noflag');
  step('flag-off-play',await js('({log:typeof __perfLog,overlay:!!document.getElementById("perfdiag"),wrappedAdvance:String(advance).length<400&&String(advance).indexOf("ACC")<0})'));
  step('console-errors',h.errors.slice(0,8));wj('meta.json',meta);
 }catch(e){say('FAILED',e&&e.stack||e);meta.error=String(e&&e.stack||e);wj('meta.json',meta);process.exitCode=1}
 finally{await h.close()}
})();

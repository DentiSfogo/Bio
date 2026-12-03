/* Main-thread CPU profile of first-person play (BIO-03): where does a frame's JavaScript time go?
   Real input (CDP). Draw calls / triangles counted by wrapping the WebGL draw functions (tools/qa/probe.js PROBE).
   flock -w 600 /home/bio-dev/bio-team-handoff/heavy.lock node tools/qa/gfx-prof.js [tag] [file] [w] [h] [lite]
   -> visual-audit/gfx/<tag>-prof.json   (VPS SwiftShader: relative numbers only) */
const fs=require('fs'),path=require('path');
const {open,root}=require('../../sim/test/e2e/harness');const {PROBE,LITE}=require('./probe');
const TAG=process.argv[2]||'cur',FILE=process.argv[3]||'index.html',W=+process.argv[4]||1280,H=+process.argv[5]||720,LT=process.argv[6]==='lite';
const OUT=process.env.BIO_EVIDENCE||'/home/bio-dev/bio-team-handoff/graphics-evidence';fs.mkdirSync(OUT,{recursive:true});
(async()=>{const h=await open({out:OUT,file:FILE}),{js,wait,sleep,tap,key,cdp}=h;const R={tag:TAG,file:FILE,viewport:[W,H],lite:LT};
try{
 await h.viewport(W,H);await cdp('Page.enable');await cdp('Page.addScriptToEvaluateOnNewDocument',{source:PROBE});if(LT)await cdp('Page.addScriptToEvaluateOnNewDocument',{source:LITE});
 await h.load(true);await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'fp start',60000);await sleep(2000);
 if(await js('document.querySelector("#app").classList.contains("tab-on")')){await key('Escape');await sleep(600)}
 await cdp('Performance.enable');await cdp('Profiler.enable');await cdp('Profiler.setSamplingInterval',{interval:500});
 const seg=async(name,fn,ms)=>{const m0=(await cdp('Performance.getMetrics')).metrics.reduce((o,m)=>(o[m.name]=m.value,o),{});const g0=await js('({...window.__gl})');
  await cdp('Profiler.start');const t0=Date.now();await fn();await sleep(ms);const dur=Date.now()-t0;const {profile}=await cdp('Profiler.stop');
  const m1=(await cdp('Performance.getMetrics')).metrics.reduce((o,m)=>(o[m.name]=m.value,o),{});const g1=await js('({...window.__gl})');
  /* self time per function */
  const byId=new Map(profile.nodes.map(n=>[n.id,n])),self=new Map();const dts=profile.timeDeltas;let tot=0;
  for(let i=0;i<profile.samples.length;i++){const n=byId.get(profile.samples[i]),cf=n.callFrame,k=(cf.functionName||'(anon)')+(cf.url?' @'+(cf.lineNumber+1)+':'+(cf.columnNumber+1):' '+cf.url);const d=(dts[i]||0)/1000;tot+=d;self.set(k,(self.get(k)||0)+d)}
  const top=[...self].sort((a,b)=>b[1]-a[1]).slice(0,25).map(([k,v])=>[k,+v.toFixed(1)]);
  const df=g1.frames-g0.frames;
  R[name]={wallMs:dur,frames:df,fps:+(df/(dur/1000)).toFixed(2),drawCalls:df?Math.round((g1.calls-g0.calls)/df):0,tris:df?Math.round((g1.tris-g0.tris)/df):0,
   scriptMs:+((m1.ScriptDuration-m0.ScriptDuration)*1000).toFixed(0),taskMs:+((m1.TaskDuration-m0.TaskDuration)*1000).toFixed(0),layoutMs:+((m1.LayoutDuration-m0.LayoutDuration)*1000).toFixed(0),styleMs:+((m1.RecalcStyleDuration-m0.RecalcStyleDuration)*1000).toFixed(0),
   layouts:m1.LayoutCount-m0.LayoutCount,heapMB:+(m1.JSHeapUsedSize/1048576).toFixed(1),nodes:m1.Nodes,profMs:+tot.toFixed(0),top}};
 await seg('idle',async()=>{},8000);
 await seg('walk',async()=>{await key('KeyS','down')},8000);await key('KeyS','up');
 R.metrics=(await cdp('Performance.getMetrics')).metrics.filter(m=>/Heap|Nodes|Listeners|Documents/.test(m.name));
 R.errors=h.errors.slice(0,10);
}catch(e){R.fatal=String(e.stack||e).slice(0,600);console.error(e)}
fs.writeFileSync(path.join(OUT,TAG+'-prof.json'),JSON.stringify(R,null,1));console.log(JSON.stringify(R,null,1));await h.close();process.exit(R.fatal?1:0)})();

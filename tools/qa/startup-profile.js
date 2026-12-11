/* Startup lifecycle profile (owner P0 2026-12-11): cold (new browser) and warm (reload in the same browser) start of a build root or URL.
   Per start: navigation -> scripts parsed -> title (sim/boot.js __boot.times), the main-thread time split into script parse/compile,
   gmBoot (scene construction), the 10 s after the title (lazy loads, priming), top self-time functions per phase (Chromium CDP only),
   then a real click on "Einwaage WB-101" and the time until the first playable frame (GM.started, first-person view, 2 frames).
   BIO_BROWSER=webkit|chromium. Run under the v51 browser lock. SwiftShader: CPU-side timings only.
   Usage: node tools/qa/startup-profile.js <root-dir|url> <outdir> [--runs 2] */
const fs=require('fs'),path=require('path');const {launchBrowser}=require('./env.js'),{start}=require('./serve.js');
const SRC=process.argv[2],OUT=process.argv[3]||'/home/bio-dev/bio-release/v5.1/startup',B=process.env.BIO_BROWSER||'chromium';
const RUNS=process.argv.includes('--runs')?+process.argv[process.argv.indexOf('--runs')+1]:2;
(async()=>{fs.mkdirSync(OUT,{recursive:true});let srv=null,url=SRC;if(!/^https?:/.test(SRC)){srv=await start(path.resolve(SRC));url=srv.url}
 const R={browser:B,src:SRC,runs:[]};let br;
 try{br=await launchBrowser();const ctx=await br.newContext({viewport:{width:1280,height:720}});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e).slice(0,200)));
  for(let r=0;r<RUNS;r++){const kind=r===0?'cold':'warm';let cdp=null;
   if(B==='chromium'){cdp=await ctx.newCDPSession(pg);await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:1000});await cdp.send('Profiler.start')}
   const w0=Date.now();
   if(r===0)await pg.goto(url,{waitUntil:'commit',timeout:180000});else await pg.reload({waitUntil:'commit',timeout:180000});
   await pg.waitForFunction(()=>window.__boot&&(window.__boot.done||window.__boot.failed),null,{timeout:300000,polling:100});
   const titleWall=Date.now()-w0;await pg.waitForTimeout(10000);
   const o={kind,titleWallMs:titleWall,times:await pg.evaluate(()=>Object.assign({},window.__boot.times,{failed:window.__boot.failed})),
    nav:await pg.evaluate(()=>{const n=performance.getEntriesByType('navigation')[0];return n?{responseEnd:Math.round(n.responseEnd),domInteractive:Math.round(n.domInteractive),domContentLoaded:Math.round(n.domContentLoadedEventEnd),load:Math.round(n.loadEventEnd),transferKB:Math.round((n.transferSize||0)/1024),bodyKB:Math.round((n.encodedBodySize||0)/1024)}:null}),
    res:await pg.evaluate(()=>performance.getEntriesByType('resource').filter(e=>e.startTime<20000).map(e=>({n:e.name.replace(/^.*\/(assets\/)/,'$1').slice(0,60),start:Math.round(e.startTime),dur:Math.round(e.duration),kB:Math.round((e.transferSize||0)/1024)})).slice(0,40))};
   if(cdp){const {profile}=await cdp.send('Profiler.stop');fs.writeFileSync(path.join(OUT,B+'-'+kind+'.cpuprofile'),JSON.stringify(profile));
    const N=new Map(profile.nodes.map(n=>[n.id,n])),par=new Map();for(const n of profile.nodes)for(const c of n.children||[])par.set(c,n.id);
    const inBoot=new Map();const isBoot=id=>{if(inBoot.has(id))return inBoot.get(id);let x=id,v=false;while(x){if(N.get(x).callFrame.functionName==='gmBoot'){v=true;break}x=par.get(x)}inBoot.set(id,v);return v};
    let t=0,b0=null,b1=null;const ts=[];for(let i=0;i<profile.samples.length;i++){t+=(profile.timeDeltas[i]||0)/1000;ts.push(t);if(isBoot(profile.samples[i])){if(b0===null)b0=t;b1=t}}
    const ph={parse:new Map(),build:new Map(),after:new Map()},sum={parse:0,build:0,after:0,idle:0};
    for(let i=0;i<profile.samples.length;i++){const n=N.get(profile.samples[i]),fn=n.callFrame.functionName,d=(profile.timeDeltas[i+1]||0)/1000;
     if(fn==='(idle)'){sum.idle+=d;continue}const k=b0===null||ts[i]<b0?'parse':ts[i]<=b1?'build':'after';sum[k]+=d;const key=(fn||'(anon)')+':'+n.callFrame.lineNumber;ph[k].set(key,(ph[k].get(key)||0)+d)}
    o.cpu={buildSpanMs:b0===null?null:Math.round(b1-b0),sumMs:Object.fromEntries(Object.entries(sum).map(([k,v])=>[k,Math.round(v)])),top:Object.fromEntries(Object.entries(ph).map(([k,m])=>[k,[...m].sort((x,y)=>y[1]-x[1]).slice(0,12).map(([x,v])=>[x,Math.round(v)])]))};
await cdp.detach().catch(()=>{})}
   /* first playable: real click on the title button of the Academy activity */
   const p0=Date.now();try{await pg.click('#gt-wb',{timeout:60000});await pg.waitForFunction(()=>window.SIMDBG&&SIMDBG.GM.started&&document.querySelector('#app').dataset.view==='fp',null,{timeout:300000,polling:100});
    await pg.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));o.playableAfterClickMs=Date.now()-p0}catch(e){o.playableErr=String(e).slice(0,160)}
   o.pageErrors=errs.splice(0);R.runs.push(o);console.log(JSON.stringify({kind,titleWallMs:o.titleWallMs,times:o.times,nav:o.nav,cpu:o.cpu&&o.cpu.sumMs,playableAfterClickMs:o.playableAfterClickMs,err:o.playableErr,pageErrors:o.pageErrors.length}))}
 }catch(e){R.abort=String(e).slice(0,300);console.log('ABORT',R.abort)}finally{if(br)await br.close();if(srv)await srv.close()}
 fs.writeFileSync(path.join(OUT,B+'.json'),JSON.stringify(R,null,1));process.exit(R.abort?1:0)})();

#!/usr/bin/env node
/* Renderer bookkeeping per view, A/B in one build (sim/gfx.js): what the static-batch watcher costs per frame and how many
   members it looks at, with draw calls and triangles of the same frame.
     flock -w 600 /home/bio-dev/bio-release/v51-browser.lock timeout 300 node tools/qa/gfx-probe.js <outdir> <one variant>   (short smoke per variant)
   variants: name=query pairs, default  all=?mrgw=all,new=,merge0=?merge=0,cull0=?cull=0
   (?mrgw=all = every member in every frame, as before the change; merge=0 / cull=0 = controls without batching / culling)
   Views = the fixed QA poses of sim/wb101-game.js (WBG_POSES): Garderobe P2, corridor P1, hall P4, WB1 P5; the camera is placed
   there (teleport), so this is a MEASUREMENT of renderer cost, never gameplay evidence. Software renderer on this machine:
   JavaScript milliseconds and counts are valid, frame rate is not. Output: <outdir>/gfx-probe.json and one line per view. */
const fs=require('fs'),path=require('path'),{open}=require('../../sim/test/e2e/harness');
const out=path.resolve(process.argv[2]||'/tmp/gfx-probe'),VAR=(process.argv[3]||'all=?mrgw=all,new=,merge0=?merge=0,cull0=?cull=0').split(',').map(v=>{const i=v.indexOf('=');return [v.slice(0,i),v.slice(i+1)]});
const VIEWS={garderobe:[15.2,9.3,.92*Math.PI,-.10,0],corridor:[14.6,8.62,Math.PI,-.06,0],hall:[14.6,6.4,Math.PI/2,-.04,0],wb1:[-13.5,3.9,0,-.10,0]};
const WAIT=+(process.env.PROBE_WAIT||5000),file=path.join(out,'gfx-probe.json');   /* one variant per short run: results are merged into the file */
(async()=>{fs.mkdirSync(out,{recursive:true});const R=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{views:VIEWS,variants:{}};let ok=true;
 for(const [name,q] of VAR){const h=await open({out}),{js,wait,sleep,tap,key}=h,V=R.variants[name]={query:q,views:{}};
  try{await h.viewport(1280,720);await h.load(true,q);await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'start',120000);
   if(await js('document.querySelector("#app").classList.contains("tab-on")')){await key('Escape');await sleep(800)}
   for(const v of Object.keys(VIEWS)){const [x,z,ry,pt,fl]=VIEWS[v];await js(`(SIMDBG.teleport({x:${x},z:${z},fl:${fl}},${ry}),SIMDBG.PL.pt=${pt},1)`);
    if(!/merge=0/.test(q))await wait(async()=>{const m=await js('GDBG.mrg()');return m.batches>0},'batches',90000);await sleep(WAIT);await js('(GDBG.mrg().reset(),1)');await sleep(WAIT);
    const m=await js('GDBG.mrg()'),i=await js('window.KITDBG?KITDBG.info():null');V.views[v]={mrg:m,info:i};
    console.log(name.padEnd(5),v.padEnd(10),'watch '+String(m.watchMs).padEnd(7)+'ms/frame over '+String(m.watchN).padEnd(4)+'frames, looked at '+String(m.checked).padEnd(6)+'of '+String(m.live).padEnd(6)+'members in '+String(m.batches).padEnd(4)+'batches, left '+m.left+(i?', calls '+i.calls+', tris '+i.triangles:''))}
   V.errors=h.errors.slice(0,8);if(h.errors.length){ok=false;console.log('page errors',JSON.stringify(V.errors))}
  }catch(e){ok=false;console.log('ABORT',name,e.message)}await h.close()}
 fs.writeFileSync(file,JSON.stringify(R,null,1));console.log('done',out);process.exit(ok?0:1)})();

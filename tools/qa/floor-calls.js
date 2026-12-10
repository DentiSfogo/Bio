#!/usr/bin/env node
/* Draw calls per upper-floor view (owner playtest 2026-12-10: first floor 846 calls / 736k tris on the Mac at c8c71b2).
     flock -w 600 /home/bio-dev/bio-release/v51-browser.lock timeout 300 node tools/qa/floor-calls.js <outdir> [query]
   The camera is placed at fixed poses (teleport): a MEASUREMENT of renderer work (calls, triangles, top contributors by named group +
   material, unbatched reasons), never gameplay evidence. Software renderer here: counts are valid, frame rate is not.
   Output: <outdir>/floor-calls.json + one line per view. */
const fs=require('fs'),path=require('path'),{open}=require('../../sim/test/e2e/harness');
const out=path.resolve(process.argv[2]||'/tmp/floor-calls'),Q=process.argv[3]||'';
const VIEWS={f0_hall:[0,3.5,Math.PI/2,-.04,0],f1_west:[-13.5,0,-Math.PI/2,-.05,1],f1_mid:[0,0,-Math.PI/2,-.05,1],f1_east:[12,0,Math.PI/2,-.05,1],f1_stairs:[-16.1,3.8,Math.PI,-.1,1],f2_mid:[0,0,-Math.PI/2,-.05,2],f3_mid:[0,0,-Math.PI/2,-.05,3]};
(async()=>{fs.mkdirSync(out,{recursive:true});const R={query:Q,views:{}};let ok=true;const h=await open({out}),{js,wait,sleep,tap,key}=h;
 try{await h.viewport(1280,720);await h.load(true,Q);await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'start',120000);
  if(await js('document.querySelector("#app").classList.contains("tab-on")')){await key('Escape');await sleep(800)}
  for(const v of Object.keys(VIEWS)){const [x,z,ry,pt,fl]=VIEWS[v];await js(`(SIMDBG.teleport({x:${x},z:${z},fl:${fl}},${ry}),SIMDBG.PL.pt=${pt},1)`);await sleep(1500);
   /* the counters describe the LAST rendered frame: wait for 3 new frames after the pose (FAULTDBG.renders), a fixed sleep can read a stale frame at 1-2 FPS */
   const r0=await js('window.FAULTDBG?FAULTDBG.renders:0'),t0=Date.now();while(Date.now()-t0<45000&&await js('window.FAULTDBG?FAULTDBG.renders:0')<r0+3)await sleep(250);const frames=(await js('window.FAULTDBG?FAULTDBG.renders:0'))-r0,waitMs=Date.now()-t0;
   const r=await js('(()=>{const i=window.KITDBG?KITDBG.info():{};return {calls:i.calls,tris:i.triangles,programs:i.programs,top:GPROF.top(14),why:GPROF.why(),prime:window.PRIMEDBG?PRIMEDBG.log.slice(-3):null}})()').catch(e=>({err:String(e).slice(0,200)}));r.frames=frames;r.waitMs=waitMs;if(frames<3)ok=false;
   R.views[v]=r;console.log(v.padEnd(10),'frames',frames,'in',waitMs+'ms','calls',r.calls,'tris',r.tris,'| main-pass list',r.top&&r.top.total,'|',(r.top&&r.top.top||[]).slice(0,5).map(t=>t[0].slice(0,40)+' x'+t[1]).join(' ; '))}
  R.errors=h.errors.slice(0,8);if(h.errors.length){ok=false;console.log('page errors',JSON.stringify(R.errors))}
 }catch(e){ok=false;console.log('ABORT',e.message)}await h.close();fs.writeFileSync(path.join(out,'floor-calls.json'),JSON.stringify(R,null,1));console.log('done',out);process.exit(ok?0:1)})();

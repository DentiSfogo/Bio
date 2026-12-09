#!/usr/bin/env node
/* Alex character check (QA queue). Same camera for every build, so before/after are comparable.
   Needs the browser lock: flock /home/bio-dev/bio-release/v51-browser.lock node tools/qa/alex-capture.js [outdir] [mesh]
   mesh: "mpfb" (default build choice) or "tripo" (page opened with ?alex=tripo).
   Real input: KeyQ (Alex walks to the player). DIAGNOSTIC only, never evidence of gameplay success: SIMDBG.teleport (camera pose) and
   placing Alex at the door / booth for the composed shots; WBCDBG.rec (records ankle positions, no state change).
   Output: <outdir>/walk-N.png, door.png, booth.png, stand.png, and <outdir>/feet.json + summary line (foot slide cm per stance, ankle height above floor). */
const fs=require('fs'),path=require('path'),{open}=require('../../sim/test/e2e/harness');
const out=path.resolve(process.argv[2]||'/tmp/alex-capture'),mesh=process.argv[3]||'mpfb';
(async()=>{const h=await open({out}),{js,wait,sleep,tap}=h;let ok=true;const say=(...a)=>console.log(...a);
 try{await h.viewport(960,540);await h.load(true,'?alex='+mesh);await tap('#gt-go');
  await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'start',60000);await sleep(2500);
  const info=await js('({mesh:ALEXMESH_PLACEHOLDER})'.replace('ALEXMESH_PLACEHOLDER','(window.WBCDBG&&WBCDBG.mesh())||"?"')).catch(()=>null);say('mesh',mesh,info);
  const cam=(x,z,tx,tz)=>js(`SIMDBG.teleport({x:${x},z:${z},fl:0},Math.atan2(-(${tx}-${x}),-(${tz}-${z})))`);
  const place=(x,z,ry)=>js(`(()=>{const n=SIMDBG.NPC.trainer;n.path=[];n.x=${x};n.z=${z};n.ry=${ry};n.fl=0;n.y=0;return 1})()`);
  const st=()=>js(`(()=>{const n=SIMDBG.NPC.trainer,c=n.m.glb,w=c&&c.wbc;return {x:+n.x.toFixed(2),z:+n.z.toFixed(2),path:n.path.length,v:w&&+w.v.toFixed(2),speedM:w&&+w.speedM.toFixed(2),ts:c.A.walk&&+c.A.walk.timeScale.toFixed(2),wW:+c.A.walk.getEffectiveWeight().toFixed(2),wI:+c.A.idle.getEffectiveWeight().toFixed(2),clr:(()=>{const q=WBCDBG.collide(n.x,n.z,n.fl||0);return q?+Math.hypot(q[0]-n.x,q[1]-n.z).toFixed(3):null})()}})()`);
  /* 1. walking: fixed camera, real KeyQ */
  await js('WBCDBG.rec(true);1');await sleep(300);const s0=await js('(()=>{const n=SIMDBG.NPC.trainer;return {x:n.x,z:n.z}})()');
  await cam(s0.x+3.2,s0.z+1.2,s0.x,s0.z);await sleep(800);await h.shot('stand-before');
  await h.key('KeyQ');const rows=[];
  /* software WebGL runs at ~3 FPS and the game clock follows the frames: wait on state, not on seconds */
  await wait(async()=>(await st()).path>0,'Alex starts walking after KeyQ',120000);
  for(let i=0;i<60;i++){await sleep(500);const r=await st();rows.push(r);if(i===3||i===8)await h.shot('walk-'+i);if(r.path===0&&i>3)break}
  say('walk samples',JSON.stringify(rows.map(r=>[r.v,r.speedM,r.ts,r.wW,r.clr])));
  const rec=await js('WBCDBG.recData()');fs.writeFileSync(path.join(out,'feet.json'),JSON.stringify(rec));
  const minClr=Math.min(...rows.map(r=>r.clr==null?9:r.clr));say('clearance (distance collide() would push her)',minClr.toFixed(3),minClr<.02?'OK (no push)':'CHECK');
  /* 2. standing at the Garderobe door (14.6, 8.2) and 3. at the WB1 booth (-12.4,-0.5): composed shots */
  await place(14.6,7.4,Math.PI);await cam(14.6,4.6,14.6,7.4);await sleep(1500);await h.shot('door');
  await place(-12.3,-0.5,-Math.PI/2);await cam(-9.5,-0.5,-12.3,-0.5);await sleep(1500);await h.shot('booth');
  say('done',out);
 }catch(e){ok=false;say('ABORT',e.message)}await h.close();process.exit(ok?0:1)})();

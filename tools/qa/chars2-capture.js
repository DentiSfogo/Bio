#!/usr/bin/env node
/* Character system 2 check (sim/chars.js): Alex standing, walking across the view, coming to the player, speaking.
   Needs the browser lock:  flock /home/bio-dev/bio-release/v51-browser.lock node tools/qa/chars2-capture.js [outdir] [query] [x,z of a walk target]
   Real input: start button, KeyW held (the trainee walks away, Alex follows and takes her place in front of him).
   DIAGNOSTIC only, never evidence of gameplay success: the camera is placed by writing the trainee's position (SIMDBG.PL), WBIDBG.hold (nobody gives
   Alex orders during the composed shots), CSDBG.go (a walk order through the normal npcGo, so route, planner and locomotion are the real ones),
   CSDBG.csSpeech (a speech event with word timings, to see the mouth), CSDBG.aim (her arm indicates a point), CSDBG.rec (records the toes).
   Output: <outdir>/*.png, <outdir>/feet.json, and a summary: foot slide per stance (cm), toe height, arrival, errors. Exit 1 on a hard failure. */
const fs=require('fs'),path=require('path'),{open}=require('../../sim/test/e2e/harness');
const out=path.resolve(process.argv[2]||'/tmp/chars2-capture'),query=process.argv[3]||'';
/* the longest straight, walkable line from where she stands, with a walkable camera place beside its middle (so the camera is never inside a wall) */
const PICK=`(()=>{const s=CSDBG.st('trainer'),o={x:s.x,z:s.z},fl=s.fl||0;let best=null;for(const L of[8,7,6,5,4,3])for(let k=0;k<16;k++){const a=k*Math.PI/8,q={x:o.x+Math.sin(a)*L,z:o.z+Math.cos(a)*L};if(!CSDBG.navFree(q.x,q.z,fl)||!CSDBG.navClear(o,q,fl))continue;
    const m={x:(o.x+q.x)/2,z:(o.z+q.z)/2};for(const d of[4.4,3.6,2.9,2.3])for(const sg of[1,-1]){const c={x:m.x+Math.cos(a)*d*sg,z:m.z-Math.sin(a)*d*sg};if(CSDBG.navFree(c.x,c.z,fl)&&CSDBG.navClear(m,c,fl))return {q,c,L,d,o,m}}if(!best)best={q,c:null,L,o,m}}return best})()`;
(async()=>{const h=await open({out}),{js,wait,sleep,tap}=h;let ok=true;const say=(...a)=>console.log(...a),res={};
 try{await h.viewport(960,540);await h.load(true,query);await tap('#gt-go');
  await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'start',90000);
  /* blocking cards are answered like a person would (safety check: tick the points, then confirm; anything else: its last button) */
  const cards=async()=>{let ft=0,k=0;for(;k<10;k++){const c=await js(`(()=>{const c=document.querySelector('#card');if(!c||c.hidden)return null;const ko=c.querySelector('.lmq.ko'),q=ko?[]:[...c.querySelectorAll('.lmq')].filter(b=>!b.classList.contains('on')&&!b.disabled),f=[...c.querySelectorAll('.cft button')];
     const b=q.length?q[0]:f.length?(c.querySelector('.lmq')?f[Math.min(f.length-1,ko||${ft>1?1:0}?1:0)]:f[f.length-1]):null;if(!b)return {none:1};const r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,foot:!q.length}})()`);
    if(!c)return k;if(c.none)await h.key('Escape');else{if(c.foot)ft++;await h.tapXY(c.x,c.y)}await sleep(600)}return k};
  const settle=async()=>{let n=0;for(let k=0;k<6;k++){await sleep(1000);n+=await cards();if(n&&k>1)break}return n};
  const st=()=>js('window.CSDBG?CSDBG.st("trainer"):null');
  try{await wait(async()=>{const s=await st();return s&&s.v2},'system-2 Alex attached',240000)}catch(e){say('NOT ATTACHED',JSON.stringify(await st()),'errors',JSON.stringify(h.errors.slice(0,5)));throw e}
  await sleep(1500);let s=await st();say('attached',JSON.stringify(s));
  const info=await js(`(()=>{const c=CSDBG.char('trainer');let tris=0,meshes=0,bones=0,morphs=0;c.root.traverse(o=>{if(o.isMesh){meshes++;const g=o.geometry;tris+=(g.index?g.index.count:g.attributes.position.count)/3;if(o.morphTargetInfluences)morphs=Math.max(morphs,o.morphTargetInfluences.length)}if(o.isBone)bones++});
    return {tris,meshes,bones,morphs,hip:+c.K.hip.toFixed(3),eye:+c.K.eye.toFixed(3),rs:c.K.rs,clips:Object.keys(c.L.J.clips).length,pl:{x:+SIMDBG.PL.x.toFixed(2),z:+SIMDBG.PL.z.toFixed(2),fl:SIMDBG.PL.fl}}})()`);say('character',JSON.stringify(info));res.info=info;
  const cam=(x,z,tx,tz)=>js(`(()=>{const P=SIMDBG.PL;P.x=${x};P.z=${z};P.ry=Math.atan2(-((${tx})-(${x})),-((${tz})-(${z})));P.pt=0;P.vx=P.vz=0;return 1})()`);
  await js('WBIDBG.hold(true)');
  const idle=(why,ms)=>wait(async()=>{const r=await st();return r.mode==='idle'&&r.path===0},why,ms||240000);
  /* 1. standing: from the front (she is asked to face the camera by her own look-at), full body and face */
  const fx=s.x+Math.sin(s.vry)*2.7,fz=s.z+Math.cos(s.vry)*2.7;await cam(fx,fz,s.x,s.z);await sleep(4000);await h.shot('stand-front');
  await cam(s.x+Math.sin(s.vry)*1.05,s.z+Math.cos(s.vry)*1.05,s.x,s.z);await sleep(3000);await h.shot('face-1');await sleep(1500);await h.shot('face-2');
  /* 2. a speech event with word timings: mouth shapes (diagnostic trigger; the real lines come from the game's voice channel) */
  await js(`CSDBG.csSpeech({phase:'start',npc:'trainer',seconds:9,words:[{text:'Guten',start:.3,end:1.0},{text:'Morgen',start:1.1,end:2.0},{text:'willkommen',start:2.3,end:3.4},{text:'im',start:3.5,end:3.8},{text:'Wägeraum',start:3.9,end:5.2},{text:'Bitte',start:5.6,end:6.2},{text:'Schutzbrille',start:6.3,end:7.4},{text:'aufsetzen',start:7.5,end:8.6}]});1`);
  for(let i=0;i<5;i++){await sleep(900);await h.shot('talk-'+i)}await js(`CSDBG.csSpeech({phase:'end',npc:'trainer'});1`);
  /* 2b. indicating a point beside her (arm overlay), from the front and from the side */
  s=await st();{const lx=Math.cos(s.vry),lz=-Math.sin(s.vry),fx2=Math.sin(s.vry),fz2=Math.cos(s.vry),tx=s.x+lx*1.6+fx2*1.2,tz=s.z+lz*1.6+fz2*1.2;
   await cam(s.x+fx2*2.7,s.z+fz2*2.7,s.x,s.z);await js(`CSDBG.aim('trainer',${tx},1.1,${tz})`);await sleep(4000);await h.shot('aim-front');
   const sc=await js(`(()=>{const o={x:${s.x},z:${s.z}};for(const d of[2.7,2.2,1.8])for(const [ax,az] of[[${lx},${lz}],[${-lx},${-lz}],[${lx*.7+fx2*.7},${lz*.7+fz2*.7}],[${-lx*.7+fx2*.7},${-lz*.7+fz2*.7}]]){const q={x:o.x+ax*d,z:o.z+az*d};if(CSDBG.navFree(q.x,q.z,${s.fl||0})&&CSDBG.navClear(o,q,${s.fl||0}))return q}return null})()`);
   if(sc){await cam(sc.x,sc.z,s.x,s.z);await sleep(2500);await h.shot('aim-side')}await js(`CSDBG.aim('trainer',null)`);await sleep(1500)}
  /* 3. walking: the production aisle (the game's own re-spawn puts her beside the trainee), a straight line there and back, camera beside its middle */
  await js('WBIDBG.hold(false);SIMDBG.teleport({x:-1.5,z:3.85,fl:0},Math.PI/2);WBIDBG.hold(true)');say('cards answered',await settle());s=await st();const W=await js(PICK);say('walk line',JSON.stringify(W));
  if(!W){say('no straight walkable line from',s.x,s.z);ok=false}
  else{const T=[W.q.x,W.q.z],cs=W.c||{x:W.q.x+(W.q.x-W.o.x)/W.L*2.6,z:W.q.z+(W.q.z-W.o.z)/W.L*2.6};await cam(cs.x,cs.z,W.m.x,W.m.z);await sleep(2000);await h.shot('walk-before');
   await js('CSDBG.rec(true);1');const np=await js(`CSDBG.goNav('trainer',${T[0]},${T[1]},1.35)`),eta=W.L/1.35;say('walk order',JSON.stringify(T),'waypoints',np,'eta',eta.toFixed(2));const rows=[];let k=0;
   for(let i=0;i<90;i++){await sleep(350);const r=await st();rows.push([r.mode,r.ph,r.clip,r.w,r.ts]);if(i%2===0&&k<14)await h.shot('walk-'+String(k++).padStart(2,'0'));if(r.mode==='idle'&&r.path===0&&i>3)break}
   say('walk phases',JSON.stringify(rows.filter((r,i)=>!i||r[1]!==rows[i-1][1]||r[2]!==rows[i-1][2])));await sleep(2500);await h.shot('walk-end');
   const rec=await js('CSDBG.recData()');await js('CSDBG.rec(false);1');fs.writeFileSync(path.join(out,'feet.json'),JSON.stringify(rec));
   /* foot slide: horizontal travel of a toe while its clip says it is planted, per stance; toe height above the floor */
   const sl=[];let minY=9,maxYpl=0;for(const side of[0,1]){const o=6+side*4;let run=null;for(const f of rec){const pl=f[o+3]===1&&(f[4]==='move'||f[4]==='brake');minY=Math.min(minY,f[o+1]);if(pl){maxYpl=Math.max(maxYpl,f[o+1]);if(!run)run={x:f[o],z:f[o+2],d:0,n:0};run.d=Math.max(run.d,Math.hypot(f[o]-run.x,f[o+2]-run.z));run.n++}else if(run){if(run.n>=3)sl.push(run.d);run=null}}if(run&&run.n>=3)sl.push(run.d)}
   const mv=rec.filter(f=>f[4]==='move'),t0=mv.length?mv[0][0]:0,t1=mv.length?mv[mv.length-1][0]:0,last=rec[rec.length-1]||[];
   res.walk={len:W.L,frames:rec.length,stances:sl.length,slideMaxCm:sl.length?+(Math.max(...sl)*100).toFixed(1):null,slideMeanCm:sl.length?+(sl.reduce((a,b)=>a+b,0)/sl.length*100).toFixed(1):null,toeMinY:+minY.toFixed(3),toeMaxYPlanted:+maxYpl.toFixed(3),moveSeconds:+(t1-t0).toFixed(2),eta:+eta.toFixed(2),endErr:+Math.hypot(last[1]-T[0],last[2]-T[1]).toFixed(3)};
   say('walk',JSON.stringify(res.walk));
   /* and back, briskly, seen from the far end (she walks toward the camera) */
   await cam(W.o.x-(W.q.x-W.o.x)/W.L*2.4,W.o.z-(W.q.z-W.o.z)/W.L*2.4,W.q.x,W.q.z);await js(`CSDBG.goNav('trainer',${W.o.x},${W.o.z},1.85)`);
   for(let i=0;i<8;i++){await sleep(700);await h.shot('back-'+i);const r=await st();if(r.mode==='idle'&&r.path===0&&i>2)break}await idle('back at the start',120000).catch(e=>say('did not settle',e.message));await sleep(2000);await h.shot('back-end')}
  await settle();
  /* 4. real input: the trainee walks away (W held), Alex follows and takes her place in front of him, off his view axis */
  await js('WBIDBG.hold(false)');s=await st();await h.shot('follow-before');
  const kd=t=>h.cdp('Input.dispatchKeyEvent',{type:t,code:'KeyW',key:'w',windowsVirtualKeyCode:87,nativeVirtualKeyCode:87});
  const p0=await js('({x:SIMDBG.PL.x,z:SIMDBG.PL.z})');await kd('keyDown');
  await wait(async()=>{const p=await js('({x:SIMDBG.PL.x,z:SIMDBG.PL.z})');return Math.hypot(p.x-p0.x,p.z-p0.z)>5.5},'trainee walked 5.5 m',60000).catch(e=>say('trainee did not get far:',e.message));await kd('keyUp');
  const p1=await js('({x:SIMDBG.PL.x,z:SIMDBG.PL.z,ry:SIMDBG.PL.ry})');say('trainee moved',Math.hypot(p1.x-p0.x,p1.z-p0.z).toFixed(2),'m');
  const went=await wait(async()=>(await st()).path>0,'Alex starts to follow',60000).then(()=>true,()=>false);say('follow started',went);
  if(went){for(let i=0;i<5;i++){await sleep(1300);await h.shot('follow-'+i)}await idle('Alex arrives at the trainee').catch(e=>{say('did not settle',e.message)});await sleep(3500);await h.shot('follow-arrived');
   const r=await st(),a=Math.atan2(r.x-p1.x,r.z-p1.z),off=Math.abs(Math.atan2(Math.sin(a-(p1.ry+Math.PI)),Math.cos(a-(p1.ry+Math.PI))));
   res.follow={dist:+Math.hypot(r.x-p1.x,r.z-p1.z).toFixed(2),offViewAxisDeg:+(off*57.3).toFixed(0)};say('follow',JSON.stringify(res.follow))}
  s=await st();say('final',JSON.stringify(s));res.final=s;res.errors=h.errors.slice(0,8);if(s.terr||s.lerr||(s.err&&s.err.length)){ok=false;say('RUNTIME ERRORS',s.terr,s.lerr,JSON.stringify(s.err))}
  if(h.errors.length)say('page errors',JSON.stringify(h.errors.slice(0,8)));fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(res,null,1));say('done',out);
 }catch(e){ok=false;say('ABORT',e.message)}await h.close();process.exit(ok?0:1)})();

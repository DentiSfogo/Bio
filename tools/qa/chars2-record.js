#!/usr/bin/env node
/* Recordings of the character system 2 in the real game (sim/chars.js, sim/wb101-chars.js): MP4 per scene + a contact sheet.
   Needs the browser lock:  flock /home/bio-dev/bio-release/v51-browser.lock node tools/qa/chars2-record.js <outdir> [scenes] [fps]
   scenes (comma list; default walk,talk,follow; also turn = captured turns on the spot, mix = many state changes in a row): walk  = a walk order along the production aisle, seen from the front quarter and then from the side
                                     talk  = close-up while she speaks a line with word timings and indicates a point
                                     follow= the trainee walks away (W held, real key events), she follows and takes her place in front of him
   HOW IT IS RECORDED (diagnostic method, say so wherever the films are shown): the software renderer of this machine draws 1 to 4 frames a second,
   so the page clock is stepped by the tool: requestAnimationFrame callbacks are held back and run one by one with a virtual time of 1/fps per
   frame; every frame is the game's own update and render, then a screenshot. Nothing is composited or retimed afterwards. Not a performance
   measurement. Camera = the trainee's position written directly (SIMDBG.PL) or SIMDBG.teleport; WBIDBG.hold keeps the companion from
   giving her orders in the composed scenes; CSDBG.go is a walk order through the normal npcGo; CSDBG.csSpeech / CSDBG.aim trigger speech
   animation and the indicating arm. The follow scene uses the game's own companion logic and real key events only. */
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process'),{open}=require('../../sim/test/e2e/harness');
const out=path.resolve(process.argv[2]||'/tmp/chars2-record'),scenes=(process.argv[3]||'walk,talk,follow').split(','),FPS=+process.argv[4]||30;
const PICK=`(()=>{const s=CSDBG.st('trainer'),o={x:s.x,z:s.z},fl=s.fl||0;let best=null;for(const L of[8,7,6,5,4,3])for(let k=0;k<16;k++){const a=k*Math.PI/8,q={x:o.x+Math.sin(a)*L,z:o.z+Math.cos(a)*L};if(!CSDBG.navFree(q.x,q.z,fl)||!CSDBG.navClear(o,q,fl))continue;
    const m={x:(o.x+q.x)/2,z:(o.z+q.z)/2};for(const d of[4.4,3.6,2.9,2.3])for(const sg of[1,-1]){const c={x:m.x+Math.cos(a)*d*sg,z:m.z-Math.sin(a)*d*sg};if(CSDBG.navFree(c.x,c.z,fl)&&CSDBG.navClear(m,c,fl))return {q,c,L,d,o,m}}if(!best)best={q,c:null,L,o,m}}return best})()`;
const INIT=`(()=>{const q=[],raf=window.requestAnimationFrame.bind(window),pn=performance.now.bind(performance);let on=false,vt=0,dt=1000/30;
 window.requestAnimationFrame=cb=>{if(!on)return raf(cb);q.push(cb);return q.length};performance.now=()=>on?vt:pn();
 window.__rec={on(fps){if(on)return 1;dt=1000/(fps||30);vt=pn();on=true;return 1},off(){if(!on)return 1;on=false;for(const f of q.splice(0))raf(f);return 1},
  step(){vt+=dt;for(const f of q.splice(0)){try{f(vt)}catch(e){console.error(e)}}return q.length}}})()`;
(async()=>{const h=await open({out}),{js,wait,sleep,tap,cdp}=h;let ok=true;const say=(...a)=>console.log(...a),res={fps:FPS,scenes:{}};
 try{await cdp('Page.addScriptToEvaluateOnNewDocument',{source:INIT});await h.viewport(960,540);await h.load(true,'');await tap('#gt-go');
  await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'start',90000);
  /* blocking cards are answered like a person would (safety check: tick the points, then confirm; anything else: its last button) */
  const cards=async()=>{let ft=0,k=0;for(;k<10;k++){const c=await js(`(()=>{const c=document.querySelector('#card');if(!c||c.hidden)return null;const ko=c.querySelector('.lmq.ko'),q=ko?[]:[...c.querySelectorAll('.lmq')].filter(b=>!b.classList.contains('on')&&!b.disabled),f=[...c.querySelectorAll('.cft button')];
     const b=q.length?q[0]:f.length?(c.querySelector('.lmq')?f[Math.min(f.length-1,ko||${ft>1?1:0}?1:0)]:f[f.length-1]):null;if(!b)return {none:1};const r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,foot:!q.length}})()`);
    if(!c)return k;if(c.none)await h.key('Escape');else{if(c.foot)ft++;await h.tapXY(c.x,c.y)}await sleep(600)}if(k>=10)say(' card not closed:',await js('((document.querySelector("#card h2,#card h3,#card .ct")||{}).textContent||"?").slice(0,60)'));return k};
  const settle=async()=>{let n=0;for(let k=0;k<6;k++){await sleep(1000);n+=await cards();if(n&&k>1)break}return n};
  const st=()=>js('window.CSDBG?CSDBG.st("trainer"):null');await wait(async()=>{const s=await st();return s&&s.v2},'system-2 Alex attached',240000);await sleep(1500);
  const cam=(x,z,tx,tz,pt)=>js(`(()=>{const P=SIMDBG.PL;P.x=${x};P.z=${z};P.ry=Math.atan2(-((${tx})-(${x})),-((${tz})-(${z})));P.pt=${pt||0};P.vx=P.vz=0;return 1})()`);
  const shotFrame=async(dir,i)=>{await js('__rec.step()');const r=await cdp('Page.captureScreenshot',{format:'jpeg',quality:92,fromSurface:true});fs.writeFileSync(path.join(dir,'f'+String(i).padStart(5,'0')+'.jpg'),Buffer.from(r.data,'base64'))};
  /* one take: frames until `until(i)` says the action is over, plus a tail; `each(i)` may act between frames (camera, keys, events) */
  const take=async(name,max,o)=>{const dir=path.join(out,name);fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});await js('__rec.on('+FPS+')');if(o.start)await o.start();let i=0,end=-1;
   for(;i<max;i++){if(i%20===10&&await js('!document.querySelector("#card").hidden')){res.cardDuringTake=(res.cardDuringTake||0)+1;say(' card opened during',name,'frame',i);await cards()}if(o.each)await o.each(i);await shotFrame(dir,i);if(end<0&&o.until&&i>=(o.min||0)&&await o.until(i))end=i+Math.round(FPS*(o.tail==null?1.5:o.tail));if(end>=0&&i>=end)break}
   await js('__rec.off()');const mp4=path.join(out,name+'.mp4');execFileSync('ffmpeg',['-y','-loglevel','error','-framerate',String(FPS),'-i',path.join(dir,'f%05d.jpg'),'-c:v','libx264','-pix_fmt','yuv420p','-crf','19','-movflags','+faststart',mp4]);
   const n=Math.min(i+1,max),pick=[...Array(8)].map((_,k)=>path.join(dir,'f'+String(Math.min(n-1,Math.round(k*(n-1)/7))).padStart(5,'0')+'.jpg'));
   execFileSync('ffmpeg',['-y','-loglevel','error',...pick.flatMap(f=>['-i',f]),'-filter_complex',pick.map((_,k)=>`[${k}:v]scale=480:270[s${k}]`).join(';')+';'+pick.map((_,k)=>`[s${k}]`).join('')+'xstack=inputs=8:layout=0_0|480_0|960_0|1440_0|0_270|480_270|960_270|1440_270',path.join(out,name+'-sheet.jpg')]);
   res.scenes[name]={frames:n,seconds:+(n/FPS).toFixed(1),mp4:fs.statSync(mp4).size};say(name,JSON.stringify(res.scenes[name]));fs.rmSync(dir,{recursive:true,force:true});return n};
  const idleNow=async()=>{const r=await st();return r.mode==='idle'&&r.path===0};
  if(scenes.includes('walk')){/* the production aisle: the game's own re-spawn puts her beside the trainee, then she is sent 8 m down the aisle and back */
   await js('SIMDBG.teleport({x:-1.5,z:3.85,fl:0},Math.PI/2);WBIDBG.hold(true)');const nc=await settle();let s=await st();say('aisle start',JSON.stringify({x:s.x,z:s.z,vis:s.vis,cards:nc}));
   const W=await js(PICK);say('walk line',JSON.stringify(W));
   if(!W){say('walk: no straight walkable line');ok=false}
   else{const T=[W.q.x,W.q.z],ux=(W.q.x-W.o.x)/W.L,uz=(W.q.z-W.o.z)/W.L,eta=W.L/1.35;await js('CSDBG.rec(true);1');
    if(W.c)await cam(W.c.x,W.c.z,W.m.x,W.m.z);else await cam(T[0]+ux*2.6,T[1]+uz*2.6,W.o.x,W.o.z);
    await take(W.c?'walk-side':'walk-front',16*FPS,{start:()=>js(`CSDBG.goNav('trainer',${T[0]},${T[1]},1.35)`),until:idleNow,min:FPS});
    const rec=await js('CSDBG.recData()');await js('CSDBG.rec(false);1');fs.writeFileSync(path.join(out,'feet.json'),JSON.stringify(rec));
    const sl=[];for(const sd of[0,1]){const o=6+sd*4;let run=null;for(const f of rec){const pl=f[o+3]===1&&f[4]==='move';if(pl){if(!run)run={x:f[o],z:f[o+2],d:0,n:0};run.d=Math.max(run.d,Math.hypot(f[o]-run.x,f[o+2]-run.z));run.n++}else if(run){if(run.n>=3)sl.push(run.d);run=null}}if(run&&run.n>=3)sl.push(run.d)}
    const mv=rec.filter(f=>f[4]==='move'),last=rec[rec.length-1]||[];res.walk={len:W.L,stances:sl.length,slideMaxCm:sl.length?+(Math.max(...sl)*100).toFixed(1):null,slideMeanCm:sl.length?+(sl.reduce((a,b)=>a+b,0)/sl.length*100).toFixed(1):null,
     toeCm:(()=>{let lo=9,hi=-9;for(const f of rec)for(const k of[7,11]){lo=Math.min(lo,f[k]);hi=Math.max(hi,f[k])}return [+((lo-s.y)*100).toFixed(1),+((hi-s.y)*100).toFixed(1)]})(),moveSeconds:mv.length?+(mv[mv.length-1][0]-mv[0][0]).toFixed(2):0,eta:+eta.toFixed(2),endErr:+Math.hypot(last[1]-T[0],last[2]-T[1]).toFixed(3)};say('walk',JSON.stringify(res.walk));
    /* back again briskly, toward the camera */
    await cam(W.o.x-ux*2.4,W.o.z-uz*2.4,W.q.x,W.q.z);await take('walk-back',16*FPS,{start:()=>js(`CSDBG.goNav('trainer',${W.o.x},${W.o.z},1.85)`),until:idleNow,min:FPS})}}
  if(scenes.includes('talk')){await js('WBIDBG.hold(true);CSDBG.pclock(true)');let s=await st();const fx=Math.sin(s.vry),fz=Math.cos(s.vry),lx=Math.cos(s.vry),lz=-Math.sin(s.vry);
   await cam(s.x+fx*1.35+lx*.12,s.z+fz*1.35+lz*.12,s.x,s.z,-.02);
   const words=[['Guten',.3,.75],['Morgen',.8,1.4],['Ich',1.9,2.1],['bin',2.15,2.4],['Alex',2.45,3.0],['Hier',3.6,3.9],['an',3.95,4.1],['der',4.15,4.3],['Waage',4.35,4.95],['prüfen',5.2,5.7],['wir',5.75,5.95],['zuerst',6.0,6.5],['das',6.55,6.75],['Etikett',6.8,7.6]];
   await take('talk',Math.round(9.4*FPS),{start:()=>js(`CSDBG.csSpeech({phase:'start',npc:'trainer',seconds:8,words:${JSON.stringify(words.map(w=>({text:w[0],start:w[1],end:w[2]})))}});1`),
    each:async i=>{if(i===Math.round(3.5*FPS))await js(`CSDBG.aim('trainer',${s.x+lx*1.5+fx*1.3},1.05,${s.z+lz*1.5+fz*1.3})`);if(i===Math.round(5.6*FPS))await js(`CSDBG.aim('trainer',null)`);if(i===Math.round(8*FPS))await js(`CSDBG.csSpeech({phase:'end',npc:'trainer'});1`)}});
   /* the same from two steps back: whole figure, the arm */
   s=await st();await cam(s.x+fx*3.1+lx*.9,s.z+fz*3.1+lz*.9,s.x,s.z);
   await take('indicate',Math.round(5.5*FPS),{each:async i=>{if(i===Math.round(.6*FPS))await js(`CSDBG.aim('trainer',${s.x+lx*1.5+fx*1.3},1.05,${s.z+lz*1.5+fz*1.3});CSDBG.expr('trainer','friendly',4)`);if(i===Math.round(3.3*FPS))await js(`CSDBG.aim('trainer',null)`)}})}
  if(scenes.includes('turn')){/* standing: she is told to face another way five times (CSDBG.face = the heading the game would give her); captured turns on the spot */
   await js('WBIDBG.hold(true)');await sleep(300);let s=await st();const y0=s.vry,fx=Math.sin(y0),fz=Math.cos(y0),lx=Math.cos(y0),lz=-Math.sin(y0),c0=s.changes;
   await cam(s.x+fx*3.3+lx*.6,s.z+fz*3.3+lz*.6,s.x,s.z);const seq=[[.5,y0+1.571],[3.4,y0],[6.2,y0+3.1],[9.2,y0+1.05],[11.8,y0]],seen=[];
   await take('turn',Math.round(14.6*FPS),{each:async i=>{for(const [t,a] of seq)if(i===Math.round(t*FPS))await js(`CSDBG.face('trainer',${a})`);if(i%6===3){const r=await st();if(/^turn/.test(r.state)&&seen[seen.length-1]!==r.state)seen.push(r.state)}}});
   s=await st();res.turn={clips:seen,changes:s.changes-c0,endOffDeg:+(Math.atan2(Math.sin(s.vry-y0),Math.cos(s.vry-y0))*57.3).toFixed(1),state:s.state,errN:s.errN,recov:s.recov};say('turn',JSON.stringify(res.turn));await js(`CSDBG.face('trainer',null)`)}
  if(scenes.includes('mix')){/* many changes in a row: talk, walk order while she talks, back, a turn cut short by a walk order, indicate, talk again */
   await js('WBIDBG.hold(true)');await sleep(300);let s=await st();const W=await js(PICK),c0=s.changes;
   if(!W){say('mix: no straight walkable line');ok=false}
   else{const L=Math.min(3,W.L),ux=(W.q.x-W.o.x)/W.L,uz=(W.q.z-W.o.z)/W.L,q=[W.o.x+ux*L,W.o.z+uz*L],m=[W.o.x+ux*L/2,W.o.z+uz*L/2];
    if(W.c)await cam(W.c.x,W.c.z,m[0],m[1]);else await cam(q[0]+ux*3,q[1]+uz*3,W.o.x,W.o.z);const at=(i,t)=>i===Math.round(t*FPS),states={};
    await take('mix',Math.round(21*FPS),{each:async i=>{
      if(at(i,.4))await js(`CSDBG.csSpeech({phase:'start',npc:'trainer',seconds:4});1`);
      if(at(i,1.8))await js(`CSDBG.goNav('trainer',${q[0]},${q[1]},1.35)`);
      if(at(i,4.6))await js(`CSDBG.csSpeech({phase:'end',npc:'trainer'});1`);
      if(at(i,5.4))await js(`CSDBG.goNav('trainer',${W.o.x},${W.o.z},1.35)`);
      if(at(i,6.4))await js(`CSDBG.goNav('trainer',${q[0]},${q[1]},1.6)`);
      if(at(i,9.6))await js(`CSDBG.face('trainer',${Math.atan2(-ux,-uz)})`);
      if(at(i,10.2))await js(`CSDBG.goNav('trainer',${W.o.x},${W.o.z},1.35)`);
      if(at(i,13.6))await js(`CSDBG.face('trainer',${Math.atan2(W.c?W.c.x-W.o.x:ux,W.c?W.c.z-W.o.z:uz)})`);
      if(at(i,15.6))await js(`CSDBG.aim('trainer',${m[0]},1.05,${m[1]})`);
      if(at(i,17.2))await js(`CSDBG.csSpeech({phase:'start',npc:'trainer',seconds:2.5});1`);
      if(at(i,18.6))await js(`CSDBG.aim('trainer',null)`);
      if(i%5===2){const r=await st();states[r.state]=(states[r.state]||0)+1}}});
    s=await st();res.mix={changes:s.changes-c0,states,actions:s.actions,errN:s.errN,recov:s.recov,end:s.state};say('mix',JSON.stringify(res.mix));await js(`CSDBG.face('trainer',null);CSDBG.csSpeech({phase:'end',npc:'trainer'});1`)}}
  if(scenes.includes('follow')){/* the game's own companion, real keys: W held for a while, then the trainee stands and she comes round to his front */
   await js('WBIDBG.hold(false);SIMDBG.teleport({x:-1.5,z:3.85,fl:0},Math.PI/2)');await settle();
   const kd=t=>cdp('Input.dispatchKeyEvent',{type:t,code:'KeyW',key:'w',windowsVirtualKeyCode:87,nativeVirtualKeyCode:87});const p0=await js('({x:SIMDBG.PL.x,z:SIMDBG.PL.z})');let moved=false;
   await take('follow',18*FPS,{each:async i=>{if(i===Math.round(.8*FPS))await kd('keyDown');if(i===Math.round(3.0*FPS)){await kd('keyUp');moved=true}},until:async()=>moved&&await idleNow(),min:Math.round(4.2*FPS),tail:2.5});
   const p1=await js('({x:SIMDBG.PL.x,z:SIMDBG.PL.z,ry:SIMDBG.PL.ry})'),r=await st(),a=Math.atan2(r.x-p1.x,r.z-p1.z),off=Math.abs(Math.atan2(Math.sin(a-(p1.ry+Math.PI)),Math.cos(a-(p1.ry+Math.PI))));
   res.follow={traineeWalked:+Math.hypot(p1.x-p0.x,p1.z-p0.z).toFixed(2),dist:+Math.hypot(r.x-p1.x,r.z-p1.z).toFixed(2),offViewAxisDeg:+(off*57.3).toFixed(0),mode:r.mode};say('follow',JSON.stringify(res.follow))}
  const s=await st();res.final=s;res.errors=h.errors.slice(0,8);if(s.terr||s.lerr||(s.err&&s.err.length)){ok=false;say('RUNTIME ERRORS',s.terr,s.lerr,JSON.stringify(s.err))}
  if(h.errors.length)say('page errors',JSON.stringify(h.errors.slice(0,8)));fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(res,null,1));say('done',out);
 }catch(e){ok=false;say('ABORT',e.message)}await h.close();process.exit(ok?0:1)})();

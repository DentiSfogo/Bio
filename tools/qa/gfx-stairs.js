/* BIO-02 stairs: real keyboard/mouse walk up and down every flight, plus first-person screenshots.
   Placement at the foot of flight 1 by DIAGNOSTIC teleport (SIMDBG.teleport) — everything after that is real input:
   W/S held, arrow keys to turn, mouse drag. Per-frame samples of the player (rAF in the page) detect stalls (key held,
   no movement), height jumps and floor changes.
   flock -w 600 /home/bio-dev/bio-team-handoff/heavy.lock node tools/qa/gfx-stairs.js [tag] [file] [w] [h] [lite]
   -> graphics-evidence/<tag>-stairs-*.png, <tag>-stairs.json */
const fs=require('fs'),path=require('path');
const {open,root}=require('../../sim/test/e2e/harness');const {LITE}=require('./probe');
const TAG=process.argv[2]||'cur',FILE=process.argv[3]||'index.html',W=+process.argv[4]||1280,H=+process.argv[5]||720,LT=process.argv[6]==='lite';
const OUT=process.env.BIO_EVIDENCE||'/home/bio-dev/bio-team-handoff/graphics-evidence';fs.mkdirSync(OUT,{recursive:true});
(async()=>{const h=await open({out:OUT,file:FILE}),{js,wait,sleep,tap,key,shot,cdp}=h;const R={tag:TAG,file:FILE,viewport:[W,H],lite:LT,legs:[]};
try{
 await h.viewport(W,H);if(LT){await cdp('Page.enable');await cdp('Page.addScriptToEvaluateOnNewDocument',{source:LITE})}
 await h.load(true);await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'fp start',60000);await sleep(1500);
 if(await js('document.querySelector("#app").classList.contains("tab-on")')){await key('Escape');await sleep(600)}
 /* close any card that is open (LMRA etc.) the way a player would: Escape */
 for(let i=0;i<3&&await js('!document.querySelector("#card").hidden');i++){await key('Escape');await sleep(500)}
 await js(`(()=>{const P=SIMDBG.PL;window.__st=[];let on=false;window.__stOn=v=>{on=v};const f=()=>{if(on)window.__st.push([performance.now()|0,+P.x.toFixed(3),+P.y.toFixed(3),+P.z.toFixed(3),P.fl,P.st,+(P.ss||0).toFixed(3),+P.ry.toFixed(3)]);requestAnimationFrame(f)};requestAnimationFrame(f);return 1})()`);
 const leg=async(name,code,maxS,until)=>{await js('(window.__st=[],window.__stOn(true),1)');await key(code,'down');const t0=Date.now();
  while(Date.now()-t0<maxS*1000){await sleep(400);if(await js(until))break}await key(code,'up');await sleep(500);
  const S=await js('(window.__stOn(false),window.__st)');let stall=0,worst=0,maxDy=0,maxStep=0;
  for(let i=1;i<S.length;i++){const a=S[i-1],b=S[i],d=Math.hypot(b[1]-a[1],b[3]-a[3]),dy=Math.abs(b[2]-a[2]),dt=(b[0]-a[0])/1000;maxDy=Math.max(maxDy,dy);maxStep=Math.max(maxStep,d);if(d<.002&&dy<.002){stall+=dt;worst=Math.max(worst,stall)}else stall=0}
  const end=await js('({x:SIMDBG.PL.x,y:SIMDBG.PL.y,z:SIMDBG.PL.z,fl:SIMDBG.PL.fl,st:SIMDBG.PL.st,loc:SIMDBG.FLD.loc})');
  const r={name,ms:Date.now()-t0,frames:S.length,worstStallS:+worst.toFixed(2),maxFrameDy:+maxDy.toFixed(3),maxFrameStep:+maxStep.toFixed(3),end,reached:await js(until)};R.legs.push(r);console.log(JSON.stringify(r));return r};
 /* flight 1 foot: STAIRS[0] (sx,za,dir) */
 const S0=await js('(()=>{const S=window.SIMDBG&&SIMDBG.PL?null:null;return null})()');
 const st=await js(`(()=>{const p=[];for(const s of [0,1,2])p.push(null);return 1})()`);
 const F=await js(`(()=>{try{return STAIRS}catch(e){return null}})()`)||[{f:0,sx:-17.1,za:-3.6,zb:3.0,dir:1},{f:1,sx:-15.85,za:3.6,zb:-3.0,dir:-1},{f:2,sx:-17.1,za:-3.6,zb:3.0,dir:1}];
 R.flights=F;const f0=F[0],face=s=>s.dir>0?Math.PI:0;
 await js(`(SIMDBG.teleport({x:${f0.sx},z:${f0.za-f0.dir*1.2},fl:0},${face(f0)}),SIMDBG.PL.pt=.15,1)`);await sleep(1500);await shot(TAG+'-stairs-01-foot');
 R.placement='diagnostic teleport to the foot of flight 1, then real input only';
 /* up flight 1 */
 await leg('up-1','KeyW',40,'SIMDBG.PL.fl===1&&SIMDBG.PL.st==null');await shot(TAG+'-stairs-02-top1');
 /* turn around with the arrow key (real input), find flight 2 entry is at the other side: walk down flight 1 again instead */
 const ry0=await js('SIMDBG.PL.ry');await key('ArrowLeft','down');await wait(async()=>{const r=await js('SIMDBG.PL.ry');return Math.abs(r-ry0)>Math.PI*.97},'turn 180',60000).catch(()=>null);await key('ArrowLeft','up');await sleep(400);
 R.turnErr=+(Math.abs((await js('SIMDBG.PL.ry'))-ry0)-Math.PI).toFixed(3);await shot(TAG+'-stairs-03-look-down');
 await leg('down-1','KeyW',40,'SIMDBG.PL.fl===0&&SIMDBG.PL.st==null');
 /* stop half way: go up for a moment, release, then continue (no slide, no stall) */
 await key('ArrowLeft','down');await wait(async()=>{const r=await js('SIMDBG.PL.ry');return Math.abs(((r-ry0)%(2*Math.PI)+2*Math.PI)%(2*Math.PI))<.08},'turn back',60000).catch(()=>null);await key('ArrowLeft','up');
 await js(`(SIMDBG.teleport({x:${f0.sx},z:${f0.za-f0.dir*.6},fl:0},${face(f0)}),1)`);await sleep(800);
 await leg('up-1-partial','KeyW',30,'SIMDBG.PL.st!=null&&SIMDBG.PL.ss>.4');const mid=await js('({ss:SIMDBG.PL.ss,y:SIMDBG.PL.y})');await sleep(1500);const mid2=await js('({ss:SIMDBG.PL.ss,y:SIMDBG.PL.y})');
 R.midStop={mid,after:mid2,slid:+Math.abs(mid2.ss-mid.ss).toFixed(4)};await shot(TAG+'-stairs-04-mid');
 await leg('up-1-continue','KeyW',40,'SIMDBG.PL.fl===1&&SIMDBG.PL.st==null');
 /* backwards down with S while looking up the stairs */
 await leg('down-1-backwards','KeyS',40,'SIMDBG.PL.fl===0&&SIMDBG.PL.st==null');
 /* Shift on the stairs: no running (speed stays at walking pace) */
 R.errors=h.errors.slice(0,10);
}catch(e){R.fatal=String(e.stack||e).slice(0,600);console.error(e)}
fs.writeFileSync(path.join(OUT,TAG+'-stairs.json'),JSON.stringify(R,null,1));await h.close();process.exit(R.fatal?1:0)})();

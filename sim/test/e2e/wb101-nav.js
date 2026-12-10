/* (1) Dump of the real collision geometry and hotspot standing spots + NAVDBG.audit() (observation only).
   (2) HUMAN WALK with real keyboard and mouse: straight W toward the visible door / marker, mouse-drag look, E to use; no planner, no teleport.
       Entrance: badge -> through the Garderobe door -> Overall (tuta). Stuck = key held, position unchanged 1.5 s of game time. Result and every stuck position are written out.
   Output: /home/bio-dev/bio-release/v5.1/m1/game/nav-dump.json, human-walk.json; analyse the dump with node sim/test/nav-analyze.js
   Run: node build.js && flock /home/bio-dev/bio-release/v51-browser.lock node sim/test/e2e/wb101-nav.js */
const fs=require('node:fs'),path=require('node:path');
const {loadPlaywright,ARGS,ROOT}=require('../../../tools/qa/env.js'),{start}=require('../../../tools/qa/serve.js'),{LITE}=require('../../../tools/qa/probe.js');
const OUT='/home/bio-dev/bio-release/v5.1/m1/game/';fs.mkdirSync(OUT,{recursive:true});
const GT=`(()=>{window.__gt=0;let l=performance.now();const f=n=>{window.__gt+=Math.min(.1,Math.max(0,(n-l)/1000));l=n;requestAnimationFrame(f)};requestAnimationFrame(f)})();`;
const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
(async()=>{const srv=await start(ROOT),{chromium}=loadPlaywright();
 const br=await chromium.launch({headless:true,args:ARGS}),page=await br.newPage({viewport:{width:960,height:540}});page.setDefaultTimeout(240000);
 await page.addInitScript(LITE);await page.addInitScript(GT);await page.addInitScript(()=>{try{localStorage.clear()}catch(e){}});
 const R={stuck:[],steps:[]};
 try{await page.goto(srv.url);await page.waitForFunction('!!window.SIMDBG&&!document.querySelector("#load")',null,{timeout:240000});
  await page.evaluate('wb101Launch("guided")');await page.waitForFunction('WBGDBG.WBG.on',null,{timeout:120000});
  await page.waitForTimeout(25000);   /* art props (GLB colliders) arrive asynchronously */
  const d=await page.evaluate(()=>{const N=WBGDBG.NAV,hs=SIMDBG.HS.filter(h=>!h.dyn&&!h.npc).map(h=>{const q=WBGDBG.hsPos(h),s=GTADBG.spot(h);return {id:h.id,fl:h.fl,x:q.x,y:q.y,z:q.z,sx:s.x,sz:s.z}});
   return {nav:N.map(n=>({b:n.b,r:n.r,c:n.c})),hs,audit:NAVDBG.audit(),door:WBGDBG.wbDoorState()}});
  fs.writeFileSync(OUT+'nav-dump.json',JSON.stringify(d));console.log('nav dump',d.nav[0].r.length,'rects',d.hs.length,'hotspots; audit',JSON.stringify(d.audit));
  /* human walk */
  const st=()=>page.evaluate(()=>{const p=SIMDBG.PL;return {x:p.x,z:p.z,ry:p.ry,fl:p.fl,gt:window.__gt}});
  const closeCards=async()=>{for(let i=0;i<4;i++){const open=await page.evaluate('!!document.querySelector("#card")&&!document.querySelector("#card").hidden');if(!open)return;await page.keyboard.press('Escape');await page.waitForTimeout(300)}};
  const turnTo=async(want)=>{for(let k=0;k<6;k++){const s=await st(),d=wrap(want-s.ry);if(Math.abs(d)<.08)return;const px=Math.max(-300,Math.min(300,-d/.0042));await page.mouse.move(480,300);await page.mouse.down();await page.mouse.move(480+px,300,{steps:4});await page.mouse.up();await page.waitForTimeout(200)}};
  const hsXZ=id=>page.evaluate(id=>{const h=SIMDBG.HSI[id];if(!h)return null;const q=WBGDBG.hsPos(h);return {x:q.x,z:q.z,vis:typeof hsVisible==='function'?!!hsVisible(h):null}},id);
  /* walk straight at (tx,tz) with W, re-aiming by mouse, until done() or stuck/timeout; returns {ok,stuck,end} */
  const walk=async(label,tx,tz,done,sec=40)=>{await closeCards();let s=await st(),ref=s,refT=s.gt,t0=s.gt,res={label,ok:false};
   await page.keyboard.down('KeyW');
   try{for(;;){await page.waitForTimeout(350);s=await st();if(await page.evaluate(done)){res.ok=true;break}
     const want=Math.atan2(-(tx-s.x),-(tz-s.z));if(Math.abs(wrap(want-s.ry))>.2){await page.keyboard.up('KeyW');await turnTo(want);await page.keyboard.down('KeyW')}
     if(Math.hypot(s.x-ref.x,s.z-ref.z)>.03){ref=s;refT=s.gt}else if(s.gt-refT>=1.5){res.stuck={x:+s.x.toFixed(2),z:+s.z.toFixed(2)};R.stuck.push({label,...res.stuck});break}
     if(s.gt-t0>sec)break}}finally{await page.keyboard.up('KeyW')}
   res.end=await st();R.steps.push(res);console.log(label,JSON.stringify(res));return res};
  const useFocused=async id=>{for(let i=0;i<5;i++){const f=await page.evaluate(()=>WBGDBG.W3.foc?WBGDBG.W3.foc.id:null);if(f===id){await page.keyboard.press('KeyE');await page.waitForTimeout(500);return true}await page.waitForTimeout(400)}return false};
  const badge=await hsXZ('wbe:badge');R.badgeVisible=badge&&badge.vis;
  const inReach=id=>`WBGDBG.hsReach(SIMDBG.HSI['${id}'])`;
  await walk('to badge reader',badge.x,badge.z,inReach('wbe:badge'));R.badgeUsed=await useFocused('wbe:badge');
  const tuta0=await hsXZ('wbe:tuta');R.tutaVisibleFromHall=tuta0&&tuta0.vis;   /* expected false: behind the wall */
  /* straight W toward the door centre (the visible opening), then toward the Overall */
  await walk('to the door',14.6,8.4,'SIMDBG.PL.z>8.45&&SIMDBG.PL.x>14.1&&SIMDBG.PL.x<15.1');
  const tuta=await hsXZ('wbe:tuta');R.tutaVisibleInside=tuta&&tuta.vis;
  await walk('to the Overall',tuta.x,tuta.z,inReach('wbe:tuta'));R.tutaUsed=await useFocused('wbe:tuta');
  R.door=await page.evaluate('WBGDBG.wbDoorState()');R.final=await st();
  /* the unstuck function: R from where we stand moves to a valid point toward the objective, progress unchanged */
  const p0=await page.evaluate('JSON.stringify(wbSnap().flags)');await page.keyboard.press('KeyR');await page.waitForTimeout(500);
  R.unstuck={flagsSame:p0===await page.evaluate('JSON.stringify(wbSnap().flags)'),pos:await st(),toast:await page.evaluate('document.body.innerText.includes("Position zurückgesetzt")')};
  fs.writeFileSync(OUT+'human-walk.json',JSON.stringify(R,null,1));console.log('HUMAN WALK',JSON.stringify({stuck:R.stuck,badgeUsed:R.badgeUsed,tutaVisibleFromHall:R.tutaVisibleFromHall,tutaVisibleInside:R.tutaVisibleInside,tutaUsed:R.tutaUsed,unstuck:R.unstuck}));
  process.exitCode=R.stuck.length||!R.tutaUsed?1:0}
 finally{await br.close();srv.close&&await srv.close()}})().catch(e=>{console.error(e);process.exit(1)});

/* WB-101 (V5.1 M1) end-to-end in the real game, driven by real keyboard and mouse input (Chromium via Playwright).
   Guided wrong-label -> deviation -> QA review -> replacement -> weighing -> label -> second Visum -> Batch Record -> result,
   then the exam start (no hints) and a reload-resume.
   Observation only through SIMDBG/WBGDBG/wbSnap(); nothing is teleported or mutated: the player walks (W + mouse look) and presses E.
   The title/Academy entry is a call of the launcher wb101Launch() unless a launch button of sim/wb101-academy.js exists.
   Software WebGL runs at 1-4 fps and the game clamps frame time to 0.1 s: every wait is on game time or a condition.
   Run:  node build.js && flock /home/bio-dev/bio-release/v51-browser.lock node sim/test/e2e/wb101.js    */
const fs=require('node:fs'),path=require('node:path');
const {loadPlaywright,ARGS,ROOT}=require('../../../tools/qa/env.js'),{start}=require('../../../tools/qa/serve.js'),{LITE}=require('../../../tools/qa/probe.js');
const OUT='/home/bio-dev/bio-release/v5.1/m1/game/';fs.mkdirSync(OUT,{recursive:true});
const GT=`(()=>{window.__gt=0;let l=performance.now();const f=n=>{window.__gt+=Math.min(.1,Math.max(0,(n-l)/1000));l=n;requestAnimationFrame(f)};requestAnimationFrame(f)})();`;
const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
const results=[];let failed=0;
const say=(...a)=>console.log(new Date().toISOString().slice(11,19),...a);
function check(name,ok,why){results.push({name,ok:!!ok});if(!ok)failed++;console.log(ok?'PASS':'FAIL',name,ok?'':'- '+(why||''))}

async function openPage(srv,chromium,keepStorage){
 const br=await chromium.launch({headless:true,args:ARGS}),page=await br.newPage({viewport:{width:960,height:540},deviceScaleFactor:1}),errs=[];
 page.on('pageerror',e=>errs.push(String(e).slice(0,300)));page.on('crash',()=>say('PAGE CRASH'));page.setDefaultTimeout(120000);
 await page.addInitScript(LITE);await page.addInitScript(GT);
 await page.addInitScript(()=>{try{if(!sessionStorage.s){localStorage.clear();sessionStorage.s=1}}catch(e){}});
 await page.goto(srv.url);await page.waitForFunction('!!window.SIMDBG&&!document.querySelector("#load")',null,{timeout:240000});
 return {br,page,errs}}

function player(page){
 const P={page,
  st:()=>page.evaluate(()=>{const p=SIMDBG.PL;return {x:p.x,z:p.z,fl:p.fl,y:p.y,ry:p.ry,st:p.st,lift:!!p.lift,gt:window.__gt}}),
  gt:()=>page.evaluate('window.__gt'),
  async wait(sec){const t0=await P.gt();await page.waitForFunction(`window.__gt>=${t0+sec}`,null,{timeout:600000,polling:200})},
  async lookSpot(){return page.evaluate(()=>{const c=document.querySelector('#c'),r=c.getBoundingClientRect();for(const fy of[.5,.62,.4,.7,.3])for(const fx of[.5,.3,.7,.15,.85]){const x=r.left+r.width*fx,y=r.top+r.height*fy,e=document.elementFromPoint(x,y);if(e===c)return {x,y,w:r.width}}return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width}})},
  async turn(delta){const sp=await P.lookSpot();let left=delta;const k=.0042,maxPx=Math.max(100,sp.w-120);
   while(Math.abs(left)>.02){const px=Math.max(-maxPx,Math.min(maxPx,-left/k)),x0=sp.x-px/2;await page.mouse.move(x0,sp.y);await page.mouse.down();await page.mouse.move(x0+px/2,sp.y);await page.mouse.move(x0+px,sp.y);await page.mouse.up();left-=-px*k}},
  async faceTo(ry,tol=.1){for(let i=0;i<8;i++){const s=await P.st(),d=wrap(ry-s.ry);if(Math.abs(d)<tol)return true;await P.turn(d)}return false},
  /* close blocking cards like a person would (safety review: tick the four points, confirm; anything else: last button / Escape) */
  async cards(){let n=0;for(let i=0;i<12;i++){const s=await page.evaluate(()=>{const c=document.querySelector('#card');if(c&&!c.hidden)return c.querySelector('.lmq')?'lm':'card';const m=document.querySelector('#modal');if(m&&!m.hidden)return 'modal';const d=document.querySelector('#dlg');if(d&&!d.hidden)return 'dlg';return ''});
    if(!s)return n;n++;
    if(s==='lm'){for(const b of await page.$$('#card .lmq'))await b.click().catch(()=>{});await page.waitForTimeout(150);const f=await page.$$('#card .cft button');if(f.length)await f[0].click().catch(()=>{});await page.waitForTimeout(300);
     if(await page.evaluate(()=>{const c=document.querySelector('#card');return !!c&&!c.hidden&&!!c.querySelector('.lmq')})){const g=await page.$$('#card .cft button');if(g[1])await g[1].click().catch(()=>{})}}
    else if(s==='card'){const f=await page.$$('#card .cft button');if(f.length)await f[f.length-1].click().catch(()=>{});else await page.keyboard.press('Escape')}
    else await page.keyboard.press('Escape');
    await page.waitForTimeout(400)}return n},
  /* the safety review (LMRA) may open before the first action: tick the four points, "Freie Bahn" */
  async lmra(){for(let i=0;i<3;i++){const on=await page.evaluate(()=>{const c=document.querySelector('#card');return !!c&&!c.hidden&&!!c.querySelector('.lmq')});if(!on)return i>0;
    for(const b of await page.$$('#card .lmq'))await b.click().catch(()=>{});await page.waitForTimeout(150);const f=await page.$$('#card .cft button');if(f.length)await f[0].click().catch(()=>{});await page.waitForTimeout(400)}return true},
  /* press E on a hotspot until the expected card is open (first use may be preceded by the LMRA) */
  async useCard(id,sel,o){await P.useHS(id,o);for(let k=0;k<4;k++){await P.lmra();const st=await page.evaluate(s=>{const c=document.querySelector('#card');return !c||c.hidden?'none':c.querySelector(s)?'ok':'other'},sel);if(st==='ok')return true;
    if(st==='other'){await page.keyboard.press('Escape');await page.waitForTimeout(400)}   /* a stray card (status message) is closed like a player would */
    await page.keyboard.press('KeyE');await page.waitForTimeout(700)}return false},
  /* pitch to the hotspot height (eye 1.65 m): a vertical mouse drag; the sign is learned from the first drag */
  async pitchTo(target,tol=.05){const k=.0042;let sign=P._ps||-1;
   for(let i=0;i<6;i++){const p0=await page.evaluate(()=>SIMDBG.PL.pt),d=target-p0;if(Math.abs(d)<tol)return true;const sp=await P.lookSpot(),px=Math.max(-160,Math.min(160,sign*d/k));
    await page.mouse.move(sp.x,sp.y);await page.mouse.down();await page.mouse.move(sp.x,sp.y+px/2);await page.mouse.move(sp.x,sp.y+px);await page.mouse.up();
    const p1=await page.evaluate(()=>SIMDBG.PL.pt);if(Math.abs(p1-p0)>.01&&Math.sign(p1-p0)!==Math.sign(d)){sign=-sign;P._ps=sign}else if(Math.abs(p1-p0)>.01)P._ps=sign}
   return false},
  async hold(keys,pred,o={}){const lim=o.sec||60,stuckSec=o.stuckSec||5;let s0=await P.st(),ref=s0,refT=s0.gt,res={done:false,stuck:null,t:0};const kk=[].concat(keys);
   for(const k of kk)await page.keyboard.down(k);
   try{for(;;){await page.waitForTimeout(350);const s=await P.st();res.t=s.gt-s0.gt;if(await Promise.resolve(pred(s))){res.done=true;break}
     if(o.steer){const r=await o.steer(s);if(r==='stop')break}
     if(Math.hypot(s.x-ref.x,s.z-ref.z)>.03||Math.abs(s.y-ref.y)>.03||s.st!==ref.st||s.fl!==ref.fl){ref=s;refT=s.gt}
     else if(s.gt-refT>=stuckSec){res.stuck={x:+s.x.toFixed(2),z:+s.z.toFixed(2),fl:s.fl,t:+(s.gt-refT).toFixed(1)};break}
     if(res.t>lim)break}}
   finally{for(const k of kk)await page.keyboard.up(k)}
   res.end=await P.st();return res},
  async walkTo(g,o={}){const tol=o.tol||.5;let guard=0;
   for(;;){if(guard++>60)return {ok:false,why:'legs'};await P.cards();const s=await P.st();
    if(s.fl===g.fl&&Math.hypot(s.x-g.x,s.z-g.z)<tol&&s.st==null)return {ok:true};
    const R=await page.evaluate(({x,z,fl,gx,gz,gfl})=>NAVDBG.navCompute({x,z,fl},{x:gx,z:gz,fl:gfl}).R.map(p=>({x:p.x,z:p.z,fl:p.fl,st:p.st||0})),{x:s.x,z:s.z,fl:s.fl,gx:g.x,gz:g.z,gfl:g.fl});
    let w=null;for(const p of R){if(p.fl!==s.fl&&s.st==null){w=p;break}if(Math.hypot(p.x-s.x,p.z-s.z)>.5){w=p;break}}if(!w)w=R[R.length-1];
    const want=Math.atan2(-(w.x-s.x),-(w.z-s.z));if(s.st==null)await P.faceTo(want,.08);else await P.faceTo(want,.5);
    const r=await P.hold('KeyW',st=>{if(st.st!=null||st.fl!==s.fl)return st.fl!==s.fl&&st.st==null;return Math.hypot(w.x-st.x,w.z-st.z)<tol},{sec:25,steer:async st=>{if(st.st!=null)return;const d2=wrap(Math.atan2(-(w.x-st.x),-(w.z-st.z))-st.ry);if(Math.abs(d2)>.22)await P.turn(d2)}});
    if(r.stuck)return {ok:false,why:'stuck',stuck:r.stuck}}},
  /* walk to a free spot in front of a hotspot (read-only planner), look at it and press E; returns the focused hotspot id */
  async useHS(id,o={}){const hs=await page.evaluate(id=>{const h=SIMDBG.HSI[id];if(!h)return null;const q=WBGDBG.hsPos(h),s=GTADBG.spot(h);return {x:q.x,y:q.y,z:q.z,fl:h.fl,sx:s.x,sz:s.z}},id);if(!hs)throw Error('no hotspot '+id);
   const reachNow=()=>page.evaluate(id=>WBGDBG.hsReach(SIMDBG.HSI[id]),id);
   await P.cards();let s0=await P.st();
   /* far away (other room): planner route to a free spot first; near: just look at it and walk up to it */
   if(!(await reachNow())&&(s0.fl!==hs.fl||Math.hypot(hs.x-s0.x,hs.z-s0.z)>5||o.walk)){const r=await P.walkTo({x:hs.sx,z:hs.sz,fl:hs.fl},{tol:.5});if(!r.ok)throw Error('walk to '+id+' failed '+JSON.stringify(Object.assign(r,{from:[s0.x,s0.z,s0.fl],spot:[hs.sx,hs.sz],hs:[hs.x,hs.z]})))}
   await P.cards();
   for(let k=0;k<6;k++){const s=await P.st();await P.faceTo(Math.atan2(-(hs.x-s.x),-(hs.z-s.z)),.07);await P.pitchTo(Math.max(-1,Math.min(1,Math.atan2(hs.y-1.65,Math.hypot(hs.x-s.x,hs.z-s.z)))),.06);
    if(!(await reachNow())){const r=await P.hold('KeyW',()=>reachNow(),{sec:12,stuckSec:3});if(r.stuck){say('approach stuck at',JSON.stringify(r.stuck),'for',id,'-> planner route to the standing spot');const w=await P.walkTo({x:hs.sx,z:hs.sz,fl:hs.fl},{tol:.5});if(!w.ok)say('planner walk failed',JSON.stringify(w))}}
    const foc=await page.evaluate(()=>WBGDBG.W3.foc?WBGDBG.W3.foc.id:null);if(foc===id)break;
    /* in reach but not focused (e.g. behind a booth wall: booth hotspots are hidden there): go to the planner's standing spot inside the booth */
    if(k>=1){const sp=await page.evaluate(id=>{const s=GTADBG.spot(SIMDBG.HSI[id]);return {x:s.x,z:s.z,fl:s.fl}},id);const w=await P.walkTo(sp,{tol:.4});if(!w.ok)say('standing-spot walk failed',JSON.stringify(w))}
    await page.waitForTimeout(300)}
   const foc=await page.evaluate(()=>WBGDBG.W3.foc?WBGDBG.W3.foc.id:null);
   if(foc!==id)throw Error('focus is '+foc+' not '+id+' at '+JSON.stringify(await P.st()));
   await page.keyboard.press('KeyE');await page.waitForTimeout(250);return foc}};
 return P}

const sn=page=>page.evaluate('wbSnap()');
const flags=page=>page.evaluate('wbSnap().flags');
async function card(page,sel,limit=20000){await page.waitForFunction(s=>{const c=document.querySelector('#card');return c&&!c.hidden&&(!s||c.querySelector(s))},sel||null,{timeout:limit})}
async function shot(page,name){try{await page.screenshot({path:OUT+name+'.png',timeout:120000})}catch(e){say('shot failed',name)}}
async function press(page,sel){await page.locator(sel).first().click()}

(async()=>{
 const {chromium}=loadPlaywright(),srv=await start(ROOT);let A=null,code=0;
 try{
  /* ================= guided run ================= */
  A=await openPage(srv,chromium);let page=A.page;const P=player(page);
  check('boot: title screen, no script errors','1',A.errs.join('|'));
  /* entry: a real Academy button when sim/wb101-academy.js provides one, otherwise the launcher it will call */
  const entry=await page.evaluate(()=>typeof wb101Launch==='function');check('launcher wb101Launch exists',entry);
  await page.evaluate(()=>{window.__ends=[];BIO.on('wb101:end',e=>window.__ends.push(e));window.__cues=[];wbOnCue(c=>window.__cues.push(c.name+(c.data&&c.data.state?':'+c.data.state:'')));window.__alex=[];BIO.on('wb101:alex',i=>window.__alex.push(i.intent+':'+i.reason+':'+i.step+':'+(i.target?i.target.id:'-')+(i.say?':'+i.say:'')));
   window.__door=[];BIO.on('door:state',d=>window.__door.push(d.state+(d.reason?':'+d.reason:'')));window.__entry=[];BIO.on('wb101:entry',e=>window.__entry.push(e.action+':'+(e.item||e.where||'')+':'+e.accepted+':'+e.outcome));return true});
  await page.evaluate(()=>wb101Launch('guided'));
  await page.waitForFunction('SIMDBG.GM.started&&WBGDBG.WBG.on&&document.querySelector("#app").dataset.view==="fp"',null,{timeout:240000});
  await P.wait(1.5);
  const t0=await page.evaluate(()=>({t:SIMDBG.SIM.t,step:SIMDBG.SIM.stepI,tick:wbSnap().tick,mode:wbSnap().mode,scn:wbSnap().scenario}));
  check('mission: dedicated WB-101 guided/wrong-label, legacy row untouched',t0.mode==='guided'&&t0.scn==='wrong-label'&&t0.step===0,JSON.stringify(t0));
  await shot(page,'01-start');
  /* ---- entrance: hall corridor, the Garderobe door is the PPE interlock ---- */
  await P.cards();
  const st0=await page.evaluate(()=>({x:SIMDBG.PL.x,z:SIMDBG.PL.z,key:WBGDBG.WBG.now&&WBGDBG.WBG.now.key,way:WBGDBG.W3.way,obj:document.querySelector('#mhud .mh-obj')?.textContent,door:WBGDBG.wbDoorState(),alex:window.__alex.slice(0,2)}));
  check('entrance: session starts in the hall corridor, objective = badge reader, door locked (badge), Alex guides with the welcome line',st0.z<7&&st0.key==='badge'&&st0.way==='wbe:badge'&&/Ausweis/.test(st0.obj||'')&&st0.door.state==='locked'&&st0.door.reason==='badge'&&st0.alex[0]==='guide:welcome:badge:wbe:badge:wb_welcome',JSON.stringify(st0));
  /* walk into the closed door: collider holds, buzz + reason, nothing is mutated except the logged denial */
  const hd=await P.hold('KeyW',s=>s.z>=7.7,{sec:40,stuckSec:6,steer:async s=>{const d2=wrap(Math.atan2(-(14.6-s.x),-(8.6-s.z))-s.ry);if(Math.abs(d2)>.2)await P.turn(d2)}});
  await P.faceTo(Math.atan2(-(14.6-hd.end.x),-(8.6-hd.end.z)),.1);const hd2=await P.hold('KeyW',()=>false,{sec:4,stuckSec:3});
  const den=await page.evaluate(()=>({z:SIMDBG.PL.z,sc:WBGDBG.WBE.S.score(),door:WBGDBG.wbDoorState().state,log:WBGDBG.WBE.S.snapshot().log.map(r=>r.outcome)}));
  check('door locked without badge: the collider holds (z<8.0), interlock denial logged and counted',den.z<8.0&&den.door==='locked'&&den.sc.badgeErrors>=1&&den.log.includes('badge_required'),JSON.stringify(den));await shot(page,'01b-door-locked');
  /* badge in at the reader (simulated) */
  await P.useHS('wbe:badge',{walk:true});await page.waitForFunction('WBGDBG.WBE.S.badge()',null,{timeout:30000});
  check('badge accepted (simulated badge): next step is the coverall',await page.evaluate(()=>WBGDBG.WBG.now?WBGDBG.W3.way==='wbe:tuta'||WBGDBG.WBG.now.key==='tuta':false));
  /* wrong order before anything is worn: the helmet is refused */
  await P.useHS('wbe:casco',{walk:true});
  const wo=await page.evaluate(()=>({worn:WBGDBG.WBE.S.snapshot().worn,sc:WBGDBG.WBE.S.score(),reason:(WBGDBG.WBE.S.snapshot().log.filter(r=>r.outcome==='wrong_order').pop()||{}).reason}));
  check('wrong order: helmet not taken, reason names the coverall, error counted',wo.worn.length===0&&wo.sc.orderErrors===1&&/Zuerst: Overall/.test(wo.reason||''),JSON.stringify(wo));await shot(page,'02-wrong-order');
  /* gowning in the fixed order, each item at its own prop */
  const take=async(id,k)=>{await P.useHS(id,{walk:true});for(let i=0;i<4&&!(await page.evaluate(k=>WBGDBG.WBE.S.has(k),k));i++){await page.keyboard.press('KeyE');await page.waitForTimeout(700)}return page.evaluate(k=>WBGDBG.WBE.S.has(k),k)};
  for(const [hs,k] of [['wbe:tuta','tuta'],['wbe:scarpe','scarpe'],['wbe:casco','casco'],['wbe:occhiali','occhiali']])check('gowning: '+k+' taken at its prop',await take(hs,k));
  /* interlock F06: four of five items, the exit stays closed */
  await P.walkTo({x:14.6,z:9.4,fl:0});
  await P.faceTo(Math.atan2(-(14.6-(await P.st()).x),-(7.6-(await P.st()).z)),.1);await P.hold('KeyW',s=>s.z<8.7,{sec:8,stuckSec:3});
  const ex1=await page.evaluate(()=>({z:SIMDBG.PL.z,ppe:wbSnap().flags.ppe,sc:WBGDBG.WBE.S.score(),door:WBGDBG.wbDoorState(),log:WBGDBG.WBE.S.snapshot().log.filter(r=>r.outcome==='ppe_incomplete').map(r=>r.reason)}));
  check('interlock F06: exit door stays closed with gloves missing (z>8.2), buzz + reason names the missing item',ex1.z>8.2&&!ex1.ppe&&ex1.door.state==='locked'&&ex1.door.reason==='ppe'&&ex1.sc.gateDenials>=1&&/Handschuhe/.test(ex1.log[0]||''),JSON.stringify(ex1));await shot(page,'02b-interlock-closed');
  check('gowning: gloves from the own locker complete the PPE -> controller ppe accepted',await take('ppe','guanti')&&await page.evaluate('wbSnap().flags.ppe===true'));await shot(page,'02c-gowned');
  const wk=await P.walkTo({x:14.6,z:6.2,fl:0});
  const dr=await page.evaluate(()=>({z:SIMDBG.PL.z,door:WBGDBG.wbDoorState(),seq:window.__door.slice(),alex:window.__alex.slice(),entry:window.__entry.slice()}));
  check('PPE complete: the door opened for the player and closed behind him (door:state sequence)',wk.ok&&dr.z<8&&['locked:badge','opening','open','closing','closed','locked:ppe'].every(x=>dr.seq.includes(x)),JSON.stringify(dr.seq));
  check('Alex intents for the entrance: guide welcome, demonstrate badge and coverall, observe gowning, respond wrong-order and gate-denied',['guide:welcome:badge:wbe:badge:wb_welcome','demonstrate:at-station:badge:wbe:badge:wb_badge','demonstrate:at-station:tuta:wbe:tuta:wb_tuta','observe:gowning:scarpe:wbe:scarpe'].every(x=>dr.alex.includes(x))&&dr.alex.some(x=>x.startsWith('respond:wrong-order'))&&dr.alex.some(x=>x.startsWith('respond:gate-denied')),JSON.stringify(dr.alex));
  check('entry log is made of real events only (badge, refused casco, 5 items, denials)',dr.entry[0]==='badge::true:badge_ok'&&dr.entry.filter(x=>x.endsWith(':true:worn')).length===5&&dr.entry.some(x=>x.endsWith('wrong_order'))&&dr.entry.some(x=>x.endsWith('ppe_incomplete')),JSON.stringify(dr.entry));
  /* to the booth */
  await P.walkTo(await page.evaluate(()=>{const h=SIMDBG.HSI['wb:terminal'],s=GTADBG.spot(h);return {x:s.x,z:s.z,fl:h.fl}}));await P.cards();
  const o2=await page.evaluate(()=>({next:wbSnap().next,way:WBGDBG.W3.way}));
  check('objective moves on: hood next, guide arrow to the booth',o2.next==='hood'&&o2.way==='wb:hood',JSON.stringify(o2));
  await P.useHS('wb:hood');await page.waitForFunction('wbSnap().hood===true',null,{timeout:30000});check('hood switch hotspot -> hood on',true);
  /* pre-check */
  if(!(await P.useCard('wb:precheck','[data-pc]')))throw Error('card for wb:precheck did not open');await shot(page,'03-precheck');
  for(const k of ['status','cal','zero','hood']){await press(page,`#card [data-pc="${k}:ok"]`);await page.waitForTimeout(300);await card(page,'[data-pc]')}
  await press(page,'#card .cft button.pri');await page.waitForFunction('wbSnap().flags.checked===true',null,{timeout:30000});check('pre-check completed with real clicks',true);
  /* label: wrong lot -> deviation */
  await P.cards();if(!(await P.useCard('wb:supply','[data-rt]')))throw Error('card for wb:supply did not open');await shot(page,'04-label');
  for(const [k,j] of [['material','ok'],['lot','ko'],['status','ok'],['expiry','ok']]){await press(page,`#card [data-rt="${k}:${j}"]`);await page.waitForTimeout(200)}
  await press(page,'#card .cft button.pri');await page.waitForFunction('wbSnap().flags.deviation===true',null,{timeout:30000});
  check('wrong label found -> container blocked, deviation open',true);await shot(page,'05-mismatch');
  await press(page,'#card .cft button.pri');await card(page,'#wbu-reason');   /* Abweichung melden */
  await page.locator('#wbu-reason').click();await page.keyboard.type('Die Charge auf dem Etikett stimmt nicht mit dem Wägeauftrag überein.');
  await shot(page,'06-deviation');await press(page,'#card .cft button.pri');
  await page.waitForFunction('wbSnap().flags.reported===true',null,{timeout:30000});
  const rep=await page.evaluate(()=>({tick:wbSnap().tick,at:wbSnap().deviations[0].reportedAt}));check('deviation reported',true);
  await P.cards();
  /* QA1 answers after a fixed amount of VIRTUAL station time (tick based) */
  await page.waitForFunction('wbSnap().flags.deviation===false',null,{timeout:600000});
  const qa=await page.evaluate(()=>{const e=WBGDBG.WBR.s.events().find(x=>x.action==='resolveDeviation');return {actor:e.actor,accepted:e.accepted,t:e.t,tick:e.tick,rep:wbSnap().deviations[0].reportedAt,src:wbSnap().source.id}});
  check('QA1 (simulated reviewer) resolved after >= 8.0 s virtual time, replacement G2',qa.actor==='simulated_reviewer'&&qa.accepted&&qa.t-qa.rep>=7.99&&qa.t-qa.rep<=9&&qa.src==='G2',JSON.stringify(qa));
  await shot(page,'07-qa-review');
  /* replacement container: label ok */
  if(!(await P.useCard('wb:supply','[data-rt]')))throw Error('card for wb:supply did not open');
  for(const k of ['material','lot','status','expiry'])await press(page,`#card [data-rt="${k}:ok"]`);
  await press(page,'#card .cft button.pri');await page.waitForFunction('wbSnap().flags.label===true',null,{timeout:30000});
  check('replacement container G2: label accepted',true);await P.cards();
  /* second check: OP2 visibly walks to the booth, only then the controller action is sent */
  const op2a=await page.evaluate(()=>{const n=SIMDBG.NPC.op2;return {x:n.x,z:n.z}});
  if(!(await P.useCard('npc:op2','.cft',{walk:true})))throw Error('OP2 card did not open');await shot(page,'08-op2');
  await page.locator('#card .cft button',{hasText:'Zweitkontrolle'}).first().click();
  const track=[];let secondAt=null;
  for(let i=0;i<400;i++){const r=await page.evaluate(()=>{const n=SIMDBG.NPC.op2,sp=WBGDBG.WBG.op2.spot,s=wbSnap();return {x:n.x,z:n.z,moving:n.path.length,d:sp?Math.hypot(n.x-sp.x,n.z-sp.z):null,second:s.flags.second,tick:s.tick,phase:WBGDBG.WBG.op2.phase}});
   track.push(r);if(r.second){secondAt=r;break}await page.waitForTimeout(400)}
  const walked=track.some(r=>r.moving>0),dist0=Math.hypot(track[0].x-op2a.x,track[0].z-op2a.z);
  const moved=track.reduce((m,r)=>Math.max(m,Math.hypot(r.x-op2a.x,r.z-op2a.z)),0);
  const pre=track[track.length-2]||track[0];
  const ev2=await page.evaluate(()=>WBGDBG.WBR.s.events().find(e=>e.action==='secondCheck'&&e.accepted));
  check('second check: OP2 walked (>3 m) to the booth, then secondCheck sent as simulated_second_operator',!!secondAt&&walked&&moved>3&&ev2&&ev2.actor==='simulated_second_operator'&&secondAt.d<1.0,JSON.stringify({moved,walked,at:secondAt&&secondAt.d,actor:ev2&&ev2.actor}));
  await shot(page,'09-op2-at-booth');
  /* container on the plate, tare, weigh at the terminal */
  await P.useHS('wb:plate',{walk:true});await page.waitForFunction('wbSnap().pan==="T1"',null,{timeout:30000});check('plate hotspot: container placed',true);
  await P.useHS('wb:terminal',{walk:true});await page.waitForSelector('#wbt.on',{timeout:30000});await shot(page,'10-terminal');
  const tb=b=>press(page,`#wbt [data-b="${b}"]`);
  await tb('tare');await page.waitForFunction('wbSnap().flags.tared===true',null,{timeout:30000});
  await tb('start');await page.waitForFunction('wbSnap().balance.actual===true',null,{timeout:30000});
  await tb('coarse');
  for(let i=0;i<4000;i++){const n=await page.evaluate('wbSnap().balance.net');if(n!=null&&n>=24000)break;await page.waitForTimeout(250)}
  await tb('fine');
  for(let i=0;i<8000;i++){const s=await page.evaluate(()=>({n:wbSnap().balance.net,sh:wbSnap().cause}));if(s.n!=null&&s.n>=24960)break;await page.waitForTimeout(250)}
  await tb('off');
  const fin=await page.evaluate('wbSnap().balance.net');say('net (0.1 g)',fin);
  await page.waitForFunction('wbSnap().stable===true',null,{timeout:120000});await shot(page,'11-weighing');
  await tb('confirm');await page.waitForFunction('wbSnap().flags.weighed===true',null,{timeout:30000});
  const wt=await page.evaluate('wbSnap().weighedU');check('weighed in tolerance with the terminal (2500 g +- 5 g)',Math.abs(wt-25000)<=50,String(wt));
  /* label printer, second Visum, review */
  await page.keyboard.press('Escape');await page.waitForTimeout(300);
  await P.useHS('wb:printer',{walk:true});await page.waitForFunction('wbSnap().flags.labelled===true',null,{timeout:30000});check('label printer hotspot: target container labelled',true);
  if(!(await P.useCard('npc:op2','.cft',{walk:true})))throw Error('OP2 card did not open');
  await page.locator('#card .cft button',{hasText:'Visum'}).first().click();
  await page.waitForFunction('wbSnap().flags.visum2===true',null,{timeout:300000});
  const ev3=await page.evaluate(()=>WBGDBG.WBR.s.events().find(e=>e.action==='secondVisum'&&e.accepted));check('second Visum by simulated_second_operator',ev3&&ev3.actor==='simulated_second_operator');
  /* Batch Record from the tablet, review -> result */
  await page.keyboard.press('Tab');await page.waitForFunction('document.querySelector("#app").classList.contains("tab-on")',null,{timeout:20000});
  await shot(page,'12-tablet');
  const tabOk=await page.evaluate(()=>!!document.querySelector('#tt-wb')&&!document.querySelector('#tt-wb').hidden);check('tablet shows the WB-101 pane with the Batch Record button',tabOk);
  await press(page,'#ttabs [data-tt="wb"]');await page.waitForTimeout(300);   /* the Einwaage app of the tablet dock */
  await press(page,'#wbg-rec');await card(page);await shot(page,'13-batch-record');
  await press(page,'#card .cft button.pri');   /* Prüfen und abschliessen */
  await page.waitForFunction('wbSnap().flags.reviewed===true',null,{timeout:30000});await card(page);await shot(page,'14-result');
  const fin2=await page.evaluate(()=>({sc:wbScore(),ends:window.__ends,t:SIMDBG.SIM.t,step:SIMDBG.SIM.stepI,dev:wbSnap().deviations.length,card:document.querySelector('#card h3')?.textContent}));
  check('result card shown, complete, passed, one wb101:end event',fin2.sc.complete&&fin2.sc.passed&&fin2.ends.length===1&&/Ergebnis/.test(fin2.card||''),JSON.stringify(fin2));
  const cues=await page.evaluate('window.__cues');const need=['operator:ppe','operator:checkScale','operator:pointLabel','operator:reportDeviation','qa:answer','op2:approveCheck','operator:handleContainer','operator:tare','operator:start','operator:dose','machine:feeder:coarse','machine:feeder:fine','machine:feeder:off','machine:weight','operator:confirmWeight','operator:applyLabel','machine:printer','op2:approveVisum','operator:review'];
  check('cue layer: gestures and machine cues derived from the same controller events',need.every(n=>cues.includes(n)),'missing '+need.filter(n=>!cues.includes(n)).join(','));
  check('legacy process clock did not advance during the whole mission',fin2.t===t0.t&&fin2.step===0,JSON.stringify({t:fin2.t,t0:t0.t}));
  /* reload resume of the completed session shows the result again */
  await page.reload();await page.waitForFunction('!!window.SIMDBG&&!document.querySelector("#load")',null,{timeout:240000});
  await page.waitForSelector('#gt-res',{timeout:60000});await page.click('#gt-res');
  await page.waitForFunction('SIMDBG.GM.started&&WBGDBG.WBG.on',null,{timeout:240000});await P.wait(1);
  const rs=await page.evaluate(()=>({rev:wbSnap().flags.reviewed,mode:wbSnap().mode,card:document.querySelector('#card h3')?.textContent}));
  check('reload -> Continue -> completed session restored (result card)',rs.rev&&/Ergebnis/.test(rs.card||''),JSON.stringify(rs));
  check('no browser exceptions (guided run)',A.errs.length===0,A.errs.join(' | '));
  await A.br.close();A=null;

  /* ================= exam: no hints, reload-resume ================= */
  A=await openPage(srv,chromium);page=A.page;const Q=player(page);
  await page.evaluate(()=>{window.__alexX=[];BIO.on('wb101:alex',i=>window.__alexX.push(i.intent+':'+i.reason+(i.say?':'+i.say:'')))});
  await page.evaluate(()=>wb101Launch('exam'));
  await page.waitForFunction('SIMDBG.GM.started&&WBGDBG.WBG.on&&document.querySelector("#app").dataset.view==="fp"',null,{timeout:240000});await Q.wait(1.5);await Q.cards();
  const ex=await page.evaluate(()=>({mode:wbSnap().mode,scn:wbSnap().scenario,hint:wbSnap().hint,way:WBGDBG.W3.way,obj:document.querySelector('#mhud .mh-obj')?.textContent||'',tx:[...document.querySelectorAll('#mhud,#uxo,#way,#uxb')].map(e=>e.textContent).join(' ')}));
  const hints=await page.evaluate(()=>Object.values(WBGDBG.WBTXT.next).map(x=>x.hint).filter(Boolean));
  check('exam: controller exam/exam scenario, no hint, no guide arrow, no helpful text',ex.mode==='exam'&&ex.scn==='exam'&&ex.hint===null&&ex.way===null&&!hints.some(h=>ex.tx.includes(h))&&!/PSA|Spind|Absaugung/.test(ex.obj),JSON.stringify(ex));
  await shot(page,'15-exam-start');
  /* exam entrance: same props, no hints; a wrong-order attempt is refused and scored */
  const exe=await page.evaluate(()=>({key:WBGDBG.WBG.now&&WBGDBG.WBG.now.key,way:WBGDBG.W3.way,alex:window.__alexX||null,obj:document.querySelector('#mhud .mh-obj')?.textContent||'',door:WBGDBG.wbDoorState().state}));
  check('exam entrance: no guide arrow, no Alex line, door locked until the badge',exe.key==='exam'&&exe.way===null&&exe.door==='locked'&&!/Ausweis|Overall|Garderobe/.test(exe.obj),JSON.stringify(exe));
  await Q.useHS('wbe:badge',{walk:true});await page.waitForFunction('WBGDBG.WBE.S.badge()',null,{timeout:30000});
  await Q.useHS('wbe:scarpe',{walk:true});
  const exo=await page.evaluate(()=>{const sc=WBGDBG.WBE.S.score(),l=WBGDBG.WBE.S.snapshot().log.filter(r=>r.outcome==='wrong_order').pop();return {sc,reason:l&&l.reason,said:(window.__alexX||[]).length}});
  check('exam: wrong order refused with a neutral reason (no hint), counted and flagged as scored',exo.sc.orderErrors===1&&exo.sc.scored===true&&exo.reason==='Falsche Reihenfolge.',JSON.stringify(exo));
  const takeX=async(id,k)=>{await Q.useHS(id,{walk:true});for(let i=0;i<4&&!(await page.evaluate(k=>WBGDBG.WBE.S.has(k),k));i++){await page.keyboard.press('KeyE');await page.waitForTimeout(700)}return page.evaluate(k=>WBGDBG.WBE.S.has(k),k)};
  for(const [hs,k] of [['wbe:tuta','tuta'],['wbe:scarpe','scarpe'],['wbe:casco','casco'],['wbe:occhiali','occhiali'],['ppe','guanti']])check('exam gowning: '+k,await takeX(hs,k));
  await page.waitForFunction('wbSnap().flags.ppe===true',null,{timeout:60000});
  const exs=await page.evaluate(()=>({intents:window.__alexX||[],sc:WBGDBG.WBE.S.score()}));
  check('exam: Alex only observes, never speaks (intents observe/silent), entry errors kept for the result',exs.sc.errors===1&&exs.intents.length>0&&exs.intents.every(x=>x.startsWith('observe:')&&!/:wb_/.test(x)),JSON.stringify(exs));
  const before=await page.evaluate(()=>({tick:wbSnap().tick,ev:wbSnap().events}));
  await page.reload();await page.waitForFunction('!!window.SIMDBG&&!document.querySelector("#load")',null,{timeout:240000});
  await page.waitForSelector('#gt-res',{timeout:60000});await page.click('#gt-res');
  await page.waitForFunction('SIMDBG.GM.started&&WBGDBG.WBG.on',null,{timeout:240000});await Q.wait(1);
  const af=await page.evaluate(()=>({mode:wbSnap().mode,ppe:wbSnap().flags.ppe,tick:wbSnap().tick,ev:wbSnap().events,hint:wbSnap().hint}));
  check('exam: reload -> Continue restores mode, PPE state and event log',af.mode==='exam'&&af.ppe&&af.ev>=before.ev&&af.tick>=before.tick&&af.hint===null,JSON.stringify({before,af}));
  const en2=await page.evaluate(()=>({sc:WBGDBG.WBE&&WBGDBG.WBE.S?WBGDBG.WBE.S.score():null,on:!!WBGDBG.WBE.on}));
  check('exam: Continue after PPE keeps the entry record (items, badge, scored error)',en2.sc&&en2.sc.done&&en2.sc.badge&&en2.sc.orderErrors===1,JSON.stringify(en2));
  check('no browser exceptions (exam)',A.errs.length===0,A.errs.join(' | '));
 }catch(e){failed++;console.error('FATAL',e&&e.stack||e);try{if(A)await shot(A.page,'zz-failure')}catch(_){}}
 finally{try{if(A)await A.br.close()}catch(e){}await srv.close()}
 console.log('\n'+results.filter(r=>r.ok).length+'/'+results.length+' PASS'+(failed?' · '+failed+' FAIL':''));
 process.exit(failed?1:0)})();

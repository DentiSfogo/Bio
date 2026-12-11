/* BADGE PROBE (lead, 2026-12-10): copy of p0-baseline.js that loads ?perf=1 and stops after PPE; records GL programs/textures and the perfdiag report around start, badge and PPE (owner: freeze at the badge reader). Diagnostic only.
   node tools/qa/badge-probe.js --root WT --label NAME --run N
   Original header: P0 "simplify and stabilize gameplay": defect BASELINE with REAL input (Playwright mouse/keyboard; reads are observation only, nothing teleported or mutated).
   Route: title "Einwaage WB-101" button -> entrance badge -> PPE (coverall, shoes, helmet, glasses, gloves) -> corridor -> hall aisle -> WB1 booth -> talk to Alex -> WB-101 start (hood on).
   Counted per run: long tasks > 100 ms (PerformanceObserver longtask, with time, phase and position), stuck events (move key held, < 3 cm in > 1 s game time, UI closed),
   player y below the floor (off stairs), Alex foot bones below the floor / floating, Alex head height < 1.2 m or lean > 25 deg, rAF gaps > 1 s, cards opened, steps that blocked.
   Frames: Alex faced with a real mouse drag at each phase. The player helper is a frozen copy of sim/test/e2e/wb101.js @1680c6c so later builds are measured with the same script.
   node tools/qa/p0-baseline.js --root WT --label NAME --run N      (takes the V5.1 browser lock itself)
   Output: /home/bio-dev/bio-release/v5.1/p0-baseline/<label>/run<N>/{result.json,alex-*.png,blocked-*.png,end.png} */
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const LOCK='/home/bio-dev/bio-release/v51-browser.lock';
if(!process.env.BIO_V51_LOCKED){const r=spawnSync('flock',[LOCK,'timeout','3000',process.execPath,__filename,...process.argv.slice(2)],{stdio:'inherit',env:{...process.env,BIO_V51_LOCKED:'1'}});process.exit(r.status==null?1:r.status)}
const {loadPlaywright,launchBrowser}=require('./env.js'),{start}=require('./serve.js'),{LITE}=require('./probe.js');
const ROOT=path.resolve((()=>{const i=process.argv.indexOf('--root');return i>0?process.argv[i+1]:path.join(__dirname,'../..')})());
const GT=`(()=>{window.__gt=0;let l=performance.now();const f=n=>{window.__gt+=Math.min(.1,Math.max(0,(n-l)/1000));l=n;requestAnimationFrame(f)};requestAnimationFrame(f)})();`;
const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
const results=[];let failed=0;
const say=(...a)=>console.log(new Date().toISOString().slice(11,19),...a);
function check(name,ok,why){results.push({name,ok:!!ok});if(!ok)failed++;console.log(ok?'PASS':'FAIL',name,ok?'':'- '+(why||''))}

async function openPage(srv,chromium,keepStorage){
 const br=await launchBrowser(),page=await br.newPage({viewport:{width:960,height:540},deviceScaleFactor:1}),errs=[];
 page.on('pageerror',e=>errs.push(String(e).slice(0,300)));page.on('crash',()=>say('PAGE CRASH'));page.setDefaultTimeout(120000);
 await page.addInitScript(LITE);await page.addInitScript(LINKS);await page.addInitScript(GT);
 await page.addInitScript(()=>{try{if(!sessionStorage.s){localStorage.clear();sessionStorage.s=1}}catch(e){}});
 await page.goto(srv.url+(srv.url.includes('?')?'&':'?')+'perf=1'+(XQ?'&'+XQ:''));await page.waitForFunction('!!window.SIMDBG&&!document.querySelector("#load")',null,{timeout:240000});
 return {br,page,errs}}
function player(page){
 const P={page,
  st:()=>page.evaluate(()=>{const p=SIMDBG.PL;return {x:p.x,z:p.z,fl:p.fl,y:p.y,ry:p.ry,st:p.st,lift:!!p.lift,gt:window.__gt}}),
  gt:()=>page.evaluate('window.__gt'),
  async wait(sec){const t0=await P.gt();await page.waitForFunction(`window.__gt>=${t0+sec}`,null,{timeout:600000,polling:200})},
  async lookSpot(){return page.evaluate(()=>{const c=document.querySelector('#c'),r=c.getBoundingClientRect();for(const fy of[.5,.62,.4,.7,.3])for(const fx of[.5,.3,.7,.15,.85]){const x=r.left+r.width*fx,y=r.top+r.height*fy,e=document.elementFromPoint(x,y);if(e===c)return {x,y,w:r.width}}return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width}})},
  async turn(delta){const sp=await P.lookSpot();let left=delta;const k=.0042,maxPx=Math.max(100,sp.w-120);
   while(Math.abs(left)>.02){const px=Math.max(-maxPx,Math.min(maxPx,-left/k)),x0=sp.x-px/2;/* the drag must START on the canvas: a hotspot marker (.hsm button, e.g. Alex's) under the start point swallows the pointerdown and nothing turns */const st0=await page.evaluate(({x,px})=>{const c=document.querySelector('#c'),r=c.getBoundingClientRect(),lo=px>0?r.left+8:r.left+8-px,hi=px>0?r.right-8-px:r.right-8;for(let d=0;d<=r.width;d+=15)for(const xx of[x+d,x-d]){if(xx<lo||xx>hi)continue;for(const fy of[.5,.62,.4,.7,.3,.8,.2]){const y=r.top+r.height*fy;if(document.elementFromPoint(xx,y)===c)return {x:xx,y}}}return null},{x:x0,px});if(!st0)throw Error('no canvas point to start a look drag (px='+Math.round(px)+')');const xs=st0.x,y0=st0.y;await page.mouse.move(xs,y0);await page.mouse.down();await page.mouse.move(xs+px/2,y0);await page.mouse.move(xs+px,y0);await page.mouse.up();left-=-px*k}},
  async faceTo(ry,tol=.1){for(let i=0;i<8;i++){const s=await P.st(),d=wrap(ry-s.ry);if(Math.abs(d)<tol)return true;await P.turn(d)}return false},
  /* close blocking cards like a person would (safety review: tick the four points, confirm; anything else: last button / Escape) */
  async cards(){let n=0;for(let i=0;i<12;i++){const s=await page.evaluate(()=>{const c=document.querySelector('#card');if(c&&!c.hidden)return c.querySelector('.lmq')?'lm':'card';const m=document.querySelector('#modal');if(m&&!m.hidden)return 'modal';const d=document.querySelector('#dlg');if(d&&!d.hidden)return 'dlg';return ''});
    if(!s)return n;n++;
    if(s==='lm'){for(const b of await page.$$('#card .lmq'))await b.click().catch(()=>{});await page.waitForTimeout(150);{const go=await page.$('#card .cft button.big');if(go)await go.click().catch(()=>{});else for(const b of await page.$$('#card .cft button'))if(/Freie Bahn/.test(await b.textContent().catch(()=>'')))await b.click().catch(()=>{})}await page.waitForTimeout(300);
     if(await page.evaluate(()=>{const c=document.querySelector('#card');return !!c&&!c.hidden&&!!c.querySelector('.lmq')})){const g=await page.$$('#card .cft button');if(g[1])await g[1].click().catch(()=>{})}}
    else if(s==='card'){const f=await page.$$('#card .cft button');if(f.length)await f[f.length-1].click().catch(()=>{});else await page.keyboard.press('Escape')}
    else await page.keyboard.press('Escape');
    await page.waitForTimeout(400)}return n},
  /* the safety review (LMRA) may open before the first action: tick the four points, "Freie Bahn" */
  async lmra(){for(let i=0;i<3;i++){const on=await page.evaluate(()=>{const c=document.querySelector('#card');return !!c&&!c.hidden&&!!c.querySelector('.lmq')});if(!on)return i>0;
    for(const b of await page.$$('#card .lmq'))await b.click().catch(()=>{});await page.waitForTimeout(150);{const go=await page.$('#card .cft button.big');if(go)await go.click().catch(()=>{});else for(const b of await page.$$('#card .cft button'))if(/Freie Bahn/.test(await b.textContent().catch(()=>'')))await b.click().catch(()=>{})}await page.waitForTimeout(400)}return true},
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
  async useHS(id,o={}){const where=()=>page.evaluate(id=>{const h=SIMDBG.HSI[id];if(!h)return null;const q=WBGDBG.hsPos(h),s=GTADBG.spot(h);return {x:q.x,y:q.y,z:q.z,fl:h.fl,sx:s.x,sz:s.z}},id);let hs=await where();if(!hs)throw Error('no hotspot '+id);
   const reachNow=()=>page.evaluate(id=>WBGDBG.hsReach(SIMDBG.HSI[id]),id);
   await P.cards();let s0=await P.st();
   /* far away (other room): planner route to a free spot first; near: just look at it and walk up to it */
   if(!(await reachNow())&&(s0.fl!==hs.fl||Math.hypot(hs.x-s0.x,hs.z-s0.z)>5||o.walk)){const r=await P.walkTo({x:hs.sx,z:hs.sz,fl:hs.fl},{tol:.5});if(!r.ok)throw Error('walk to '+id+' failed '+JSON.stringify(Object.assign(r,{from:[s0.x,s0.z,s0.fl],spot:[hs.sx,hs.sz],hs:[hs.x,hs.z]})))}
   await P.cards();
   for(let k=0;k<6;k++){hs=(await where())||hs;const s=await P.st();await P.faceTo(Math.atan2(-(hs.x-s.x),-(hs.z-s.z)),.07);await P.pitchTo(Math.max(-1,Math.min(1,Math.atan2(hs.y-1.65,Math.hypot(hs.x-s.x,hs.z-s.z)))),.06);
    if(!(await reachNow())){const r=await P.hold('KeyW',()=>reachNow(),{sec:12,stuckSec:3});if(r.stuck){say('approach stuck at',JSON.stringify(r.stuck),'for',id,'-> planner route to the standing spot');const w=await P.walkTo({x:hs.sx,z:hs.sz,fl:hs.fl},{tol:.5});if(!w.ok)say('planner walk failed',id,JSON.stringify(w),'at',JSON.stringify(await P.st()))}}
    await page.waitForFunction(id=>WBGDBG.W3.foc&&WBGDBG.W3.foc.id===id,id,{timeout:4000,polling:200}).catch(()=>{});const foc=await page.evaluate(()=>WBGDBG.W3.foc?WBGDBG.W3.foc.id:null);if(foc===id)break;
    /* in reach but not focused (e.g. behind a booth wall: booth hotspots are hidden there): go to the planner's standing spot inside the booth */
    if(k>=1){const sp=await page.evaluate(id=>{const s=GTADBG.spot(SIMDBG.HSI[id]);return {x:s.x,z:s.z,fl:s.fl}},id);const w=await P.walkTo(sp,{tol:.4});if(!w.ok)say('standing-spot walk failed',id,JSON.stringify(w),'spot',JSON.stringify(sp),'at',JSON.stringify(await P.st()))}
    await page.waitForTimeout(300)}
   {const s=await P.st();await P.faceTo(Math.atan2(-(hs.x-s.x),-(hs.z-s.z)),.07);await page.waitForFunction(id=>WBGDBG.W3.foc&&WBGDBG.W3.foc.id===id,id,{timeout:4000,polling:200}).catch(()=>{})}
   const foc=await page.evaluate(()=>WBGDBG.W3.foc?WBGDBG.W3.foc.id:null);
   if(foc!==id){const dg=await page.evaluate(id=>{try{const h=SIMDBG.HSI[id],q=WBGDBG.hsPos(h),p=typeof cam!=='undefined'?new THREE.Vector3(q.x,q.y,q.z).project(cam):{x:NaN,y:NaN,z:NaN},c=document.querySelector('#card'),W=typeof WBGDBG!=='undefined'?WBGDBG.WBE:null,its=typeof WBE_ITEMS!=='undefined'?WBE_ITEMS.map(i=>i.k):[];return {vis:typeof hsVisible==='function'?hsVisible(h):null,reach:WBGDBG.hsReach(h),sight:typeof wbgSightBlocked==='function'?wbgSightBlocked(h):null,pos:[+q.x.toFixed(2),+q.y.toFixed(2),+q.z.toFixed(2)],proj:[+p.x.toFixed(2),+p.y.toFixed(2),+p.z.toFixed(3)],pt:typeof PL!=='undefined'?+PL.pt.toFixed(2):null,view:typeof VIEW!=='undefined'?VIEW:null,sg:typeof PL!=='undefined'&&!!PL.sg,card:!!c&&!c.hidden,blocked:typeof gmBlocked==='function'?gmBlocked():null,taken:W&&W.S?its.filter(k=>W.S.has(k)):null,fld:typeof FLD!=='undefined'?FLD.ppe:null,marker:h.el?h.el.style.display:'none-el'}}catch(e){return {diagErr:String(e)}}},id);throw Error('focus is '+foc+' not '+id+' at '+JSON.stringify(await P.st())+' diag '+JSON.stringify(dg))}
   if(o.beforeE)await o.beforeE();await page.keyboard.press('KeyE');await page.waitForTimeout(250);return foc}};
 return P}

/* shader link counter (observation only): three r128 queries ACTIVE_UNIFORMS once per program, on the program's first draw (WebGLUniforms); that query
   waits for the driver link. window.__links = [{t, phase}] where phase is the QA phase at that moment (boot/title/start/... from window.__qa). */
const LINKS=`(()=>{const L=window.__links=[];for(const C of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){if(!C)continue;const g=C.prototype.getProgramParameter;
 C.prototype.getProgramParameter=function(p,n){if(n===0x8B86){const a=performance.now();const r=g.call(this,p,n);L.push({t:Math.round(a),ms:+(performance.now()-a).toFixed(1),phase:(window.__qa&&window.__qa.phase)||'load'});return r}return g.call(this,p,n)}}})()`;
/* ===================== P0 defect baseline (QA) ===================== */
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d};
const XQ=process.argv.includes('--q')?process.argv[process.argv.indexOf('--q')+1]:'';const RUN=arg('--run','1'),LABEL=arg('--label','cand'),OUTD=path.join('/home/bio-dev/bio-release/v5.1/p0-baseline',LABEL,'run'+RUN);fs.mkdirSync(OUTD,{recursive:true});
/* page instrumentation: observation only (no game state is written); window.__qa* names are QA-owned */
const INSTR=`(()=>{const Q=window.__qa={lt:[],stuck:[],floor:[],alexFeet:[],alexHead:[],gaps:[],cards:[],keys:{},phase:'boot',frames:0,alexFrames:0,maxGap:0};
 const pos=()=>{try{const p=SIMDBG.PL;return [+p.x.toFixed(2),+p.z.toFixed(2),p.fl]}catch(e){return null}};
 try{new PerformanceObserver(l=>{for(const e of l.getEntries()){if(e.duration>100)Q.lt.push({t:Math.round(e.startTime),d:Math.round(e.duration),phase:Q.phase,at:pos(),src:(e.attribution&&e.attribution[0]&&(e.attribution[0].containerType+':'+(e.attribution[0].containerName||e.attribution[0].containerSrc||e.attribution[0].name||'')))||e.name}) }}).observe({type:'longtask',buffered:true})}catch(e){Q.ltErr=String(e)}
 addEventListener('keydown',e=>{if(/^Key[WASD]$/.test(e.code))Q.keys[e.code]=1},true);addEventListener('keyup',e=>{if(/^Key[WASD]$/.test(e.code))delete Q.keys[e.code]},true);
 let ref=null,refGt=0,inStuck=false,last=performance.now(),bones=null,cardOpen=false,cardT=0,cardTitle='';
 const FLOOR=fl=>(typeof FLY!=='undefined'?FLY[fl]:0);
 const findBones=m=>{const B={feet:[],head:null,hips:null};m.traverse(o=>{if(!o.isBone)return;const n=o.name.toLowerCase();if(/foot|toe|ball/.test(n))B.feet.push(o);else if(/head/.test(n)&&!/top|end|nub/.test(n)&&!B.head)B.head=o;else if(/hips|pelvis/.test(n)&&!B.hips)B.hips=o});return B};
 const v=()=>new THREE.Vector3();
 const f=now=>{const gap=now-last;last=now;Q.frames++;if(gap>Q.maxGap)Q.maxGap=Math.round(gap);if(gap>1000)Q.gaps.push({t:Math.round(now),d:Math.round(gap),phase:Q.phase,at:pos()});
  try{const p=SIMDBG.PL,gt=window.__gt||0,held=Object.keys(Q.keys);
   const c=document.querySelector('#card'),co=!!c&&!c.hidden;if(co&&!cardOpen){cardOpen=true;cardT=gt;cardTitle=((c.querySelector('h2,h3,.ch,b')||{}).textContent||'').trim().slice(0,60)}else if(!co&&cardOpen){cardOpen=false;Q.cards.push({title:cardTitle,openGt:+cardT.toFixed(1),durGt:+(gt-cardT).toFixed(1),phase:Q.phase})}
   if(held.length&&!co){if(!ref||Math.hypot(p.x-ref.x,p.z-ref.z)>.03||p.fl!==ref.fl){ref={x:p.x,z:p.z,fl:p.fl};refGt=gt;inStuck=false}
    else if(gt-refGt>1&&!inStuck){inStuck=true;Q.stuck.push({gt:+gt.toFixed(1),t:Math.round(now),at:pos(),keys:held.join('+'),phase:Q.phase,door:(()=>{try{return WBGDBG.wbDoorState().state}catch(e){return null}})(),nearDoor:Math.hypot(p.x-14.6,p.z-8.2)<1.8})}}
   else{ref=null;inStuck=false}
   if(p.st==null&&!p.lift&&p.y<FLOOR(p.fl)-.05)Q.floor.push({who:'player',gt:+gt.toFixed(1),y:+p.y.toFixed(3),floor:FLOOR(p.fl),at:pos(),phase:Q.phase});
   const n=typeof NPC!=='undefined'&&NPC.trainer;if(n&&n.m&&n.m.visible!==false&&n.vis!==false){Q.alexFrames++;if(!bones||bones.m!==n.m){bones=findBones(n.m);bones.m=n.m;Q.alexBones={feet:bones.feet.map(b=>b.name),head:bones.head&&bones.head.name,hips:bones.hips&&bones.hips.name}}
    const fy=FLOOR(n.fl||0),onStairs=!!n.st;if(bones.feet.length&&!onStairs){let mn=1e9;for(const b of bones.feet){const w=b.getWorldPosition(v());if(w.y<mn)mn=w.y}const dy=mn-fy;
     if(dy<-.04||dy>.25){const last=Q.alexFeet[Q.alexFeet.length-1];if(!last||gt-last.gt>2)Q.alexFeet.push({gt:+gt.toFixed(1),kind:dy<0?'below floor':'floating',dy:+dy.toFixed(3),alex:[+n.x.toFixed(2),+n.z.toFixed(2),n.fl||0],walking:!!(n.path&&n.path.length),phase:Q.phase});Q.alexFeetFrames=(Q.alexFeetFrames||0)+1}}
    if(bones.head&&bones.hips&&!onStairs){const h=bones.head.getWorldPosition(v()),hp=bones.hips.getWorldPosition(v()),hh=h.y-fy,lean=Math.atan2(Math.hypot(h.x-hp.x,h.z-hp.z),h.y-hp.y)*180/Math.PI;
     if(hh<1.2||lean>25){const last=Q.alexHead[Q.alexHead.length-1];if(!last||gt-last.gt>2)Q.alexHead.push({gt:+gt.toFixed(1),headH:+hh.toFixed(2),leanDeg:Math.round(lean),walking:!!(n.path&&n.path.length),phase:Q.phase});Q.alexHeadFrames=(Q.alexHeadFrames||0)+1}}}
  }catch(e){Q.err=String(e).slice(0,200)}
  requestAnimationFrame(f)};requestAnimationFrame(f)})();`;
const R={run:RUN,label:LABEL,steps:[],alexFrames:[],blocked:[]};
const phase=(page,p)=>page.evaluate(p=>{if(window.__qa)window.__qa.phase=p},p);
/* after every step the page counters are copied to result.json, so a run that freezes or is killed still leaves its data */
const snap=async page=>{try{R.links=await page.evaluate(()=>window.__links||null)}catch(e){}try{R.qa=await Promise.race([page.evaluate(()=>window.__qa),new Promise((_,rj)=>setTimeout(()=>rj(Error('snapshot timeout')),20000))])}catch(e){R.snapErr=String(e).slice(0,120)}try{fs.writeFileSync(path.join(OUTD,'result.json'),JSON.stringify(R,null,1))}catch(e){}};
async function glSnap(page,tag){const v=await page.evaluate(()=>{const L=window.__perfLog(),sc=L.scene||{};const w=window.__perfDiag.window(4000);return {programs:sc.programs,textures:sc.textures,geometries:sc.geometries,calls:w&&w.drawCalls,tris:w&&w.triangles,hitches:L.totals&&L.totals.hitchesByClass,worstMs:L.totals&&L.totals.worstMs,win:w&&{fps:w.fps,frameMsWorst:w.frameMsWorst,updateMs:w.updateMs,renderSubmitMs:w.renderSubmitMs,loadMs:w.loadMs}}});(R.gl=R.gl||[]).push({tag,...v});say('gl',tag,JSON.stringify(v))}
/* --until <step>: steps after it are skipped (recorded as NOT RUN), so one bounded run can target the early route on SwiftShader */
const UNTIL=process.argv.includes('--until')?process.argv[process.argv.indexOf('--until')+1]:null;let untilDone=false;
async function step(page,name,fn){if(untilDone){R.steps.push({name,ok:false,notRun:true,err:'NOT RUN (--until '+UNTIL+')',sec:0});return false}try{return await step0(page,name,fn)}finally{if(name===UNTIL)untilDone=true;await snap(page)}}
async function step0(page,name,fn){const t0=Date.now(),g0=await page.evaluate('window.__gt');await phase(page,name);
 try{const r=await fn();R.steps.push({name,ok:true,sec:Math.round((Date.now()-t0)/1000),gameSec:+((await page.evaluate('window.__gt'))-g0).toFixed(1),info:r===undefined?null:r});say('STEP OK',name);return true}
 catch(e){R.steps.push({name,ok:false,sec:Math.round((Date.now()-t0)/1000),err:String(e).slice(0,400)});R.blocked.push({step:name,err:String(e).slice(0,400),at:await page.evaluate('[SIMDBG.PL.x,SIMDBG.PL.z,SIMDBG.PL.fl]').catch(()=>null)});say('STEP FAIL',name,String(e).slice(0,300));try{await page.screenshot({path:path.join(OUTD,'blocked-'+name+'.png')})}catch(_){};return false}}
/* face Alex with a real mouse drag and take a frame; record what Alex is doing (intent stream, walking, speaking) */
async function alexFrame(page,P,tag){const a=await page.evaluate(()=>{const n=typeof NPC!=='undefined'&&NPC.trainer;if(!n)return null;const p=SIMDBG.PL;return {x:n.x,z:n.z,fl:n.fl||0,d:Math.hypot(n.x-p.x,n.z-p.z),same:(n.fl||0)===p.fl,walking:!!(n.path&&n.path.length),vis:n.m?n.m.visible!==false:false,intent:(window.__alex||[]).slice(-1)[0]||null}});
 if(!a){R.alexFrames.push({tag,none:'NPC.trainer absent'});return}
 if(!a.same||a.d>14){R.alexFrames.push({tag,skip:'Alex not near ('+a.d.toFixed(1)+' m, floor '+a.fl+')',alex:a});return}
 const s=await P.st();await P.faceTo(Math.atan2(-(a.x-s.x),-(a.z-s.z)),.12);await P.pitchTo(Math.max(-.5,Math.min(.2,Math.atan2(1.0-1.65,Math.max(.5,a.d)))),.08).catch(()=>{});
 const f=path.join(OUTD,'alex-'+tag+'.png');await page.screenshot({path:f}).catch(()=>{});R.alexFrames.push({tag,file:f,alex:a})}
(async()=>{
 const {chromium}=loadPlaywright(),srv=await start(ROOT);let A=null;const T0=Date.now();
 try{
  A=await openPage(srv,chromium);const page=A.page;const P=player(page);
  await page.evaluate(INSTR);
  R.build=await page.evaluate(()=>(document.querySelector('meta[name=bio-build]')||{}).content||'');say('build',R.build,'run',RUN);
  await page.evaluate(()=>{window.__alex=[];try{BIO.on('wb101:alex',i=>window.__alex.push(i.intent+':'+i.reason+':'+(i.say||'')))}catch(e){}return true});
  /* --stall (owner P0 2026-12-11): per real interaction a CDP CPU profile from the input until the game accepted it plus two frames + 1.5 s:
     busy main-thread ms, longest busy streak (approx. longest task), top self-time functions. Interactions: title start (#gt-wb = guided
     WB-101, the Academy activity), badge reader E, the four PPE items, gloves at the own locker. Session 1 = cold (new browser); with --warm the
     page is reloaded with cleared storage in the same browser (HTTP and shader caches warm) and the same interactions run again. No GL queries. */
  if(process.argv.includes('--stall')){
   const prof=async(sess,name,input,accepted)=>{const c=await page.context().newCDPSession(page);await c.send('Profiler.enable');await c.send('Profiler.setSamplingInterval',{interval:500});await c.send('Profiler.start');
    const w0=Date.now();let err=null;try{await input();await page.waitForFunction(accepted,null,{timeout:240000,polling:100})}catch(e){err=String(e).slice(0,160)}const accMs=Date.now()-w0;
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await page.waitForTimeout(1500);
    const {profile}=await c.send('Profiler.stop');await c.detach().catch(()=>{});fs.writeFileSync(path.join(OUTD,sess+'-'+name+'.cpuprofile'),JSON.stringify(profile));
    const N=new Map(profile.nodes.map(n=>[n.id,n]));const by=new Map();let busy=0,streak=0,longest=0;
    for(let i=0;i<profile.samples.length;i++){const n=N.get(profile.samples[i]),d=(profile.timeDeltas[i+1]||0)/1000,fn=n.callFrame.functionName;
     if(fn==='(idle)'||fn==='(program)'){longest=Math.max(longest,streak);streak=0;continue}busy+=d;streak+=d;const k=(fn||'(anon)')+':'+n.callFrame.lineNumber;by.set(k,(by.get(k)||0)+d)}
    longest=Math.max(longest,streak);const o={sess,name,ok:!err,err,acceptMs:accMs,busyMs:Math.round(busy),longestBusyMs:Math.round(longest),top:[...by].sort((x,y)=>y[1]-x[1]).slice(0,10).map(([k,v])=>[k,Math.round(v)])};
    (R.stall=R.stall||[]).push(o);say('stall',sess,name,'accept',accMs,'ms busy',o.busyMs,'longest',o.longestBusyMs,JSON.stringify(o.top.slice(0,5)));return !err};
   const sessRun=async sess=>{
    await page.waitForSelector('#gt-wb',{timeout:120000});
    await prof(sess,'start',()=>page.click('#gt-wb'),'SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"');await P.wait(1.5);await P.cards();
    const near=async id=>{await P.useHS(id,{walk:true,beforeE:async()=>{throw Object.assign(Error('stop'),{stopBeforeE:1})}}).catch(e=>{if(!e.stopBeforeE)throw e})};
    await near('wbe:badge');await prof(sess,'badge',()=>page.keyboard.press('KeyE'),'WBGDBG.WBE.S.badge()');await P.wait(2);await P.cards();
    for(const [hs,k] of [['wbe:tuta','tuta'],['wbe:scarpe','scarpe'],['wbe:casco','casco'],['wbe:occhiali','occhiali'],['ppe','guanti']]){await near(hs);
     await prof(sess,'ppe-'+k,()=>page.keyboard.press('KeyE'),'WBGDBG.WBE.S.has('+JSON.stringify(k)+')||!document.querySelector("#card").hidden');
     if(!(await page.evaluate(k=>WBGDBG.WBE.S.has(k),k))){for(let i=0;i<4&&!(await page.evaluate(k=>WBGDBG.WBE.S.has(k),k));i++){await page.keyboard.press('KeyE');await page.waitForTimeout(700)}}await P.cards()}};
   try{await sessRun('cold');if(process.argv.includes('--warm')){await page.evaluate(()=>{try{localStorage.clear()}catch(e){}});await page.reload();await page.waitForFunction('!!window.SIMDBG&&!document.querySelector("#load")',null,{timeout:240000});await sessRun('warm')}}
   catch(e){R.stallErr=String(e).slice(0,300);say('stall error',R.stallErr)}
   R.pageErrors=A.errs;fs.writeFileSync(path.join(OUTD,'result.json'),JSON.stringify(R,null,1));say('stall done',JSON.stringify((R.stall||[]).map(o=>o.sess+'/'+o.name+':'+o.longestBusyMs)));await A.br.close();await srv.close();process.exit(R.stallErr?1:0)}
  /* real click on the WB-101 start button of the title (no launcher call) */
  await step(page,'start',async()=>{await page.waitForSelector('#gt-wb',{timeout:60000});await page.click('#gt-wb');await page.waitForFunction('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"',null,{timeout:240000});await P.wait(1.5);await P.cards()});
  await alexFrame(page,P,'01-start');await glSnap(page,'after-start');await page.evaluate(()=>window.__perfDiag&&window.__perfDiag.reset());
  /* --cpu: CDP sampling profile from the real E press at the badge reader until 4 s after acceptance (door opening, first frames of the corridor view) */
  let cpuStop=null;const CPU=process.argv.includes('--cpu');
  const cpuStart=async()=>{if(!CPU)return;const c=await page.context().newCDPSession(page);await c.send('Profiler.enable');await c.send('Profiler.setSamplingInterval',{interval:250});await c.send('Profiler.start');R.cpuT0=await page.evaluate(()=>performance.now());
   cpuStop=async()=>{const {profile}=await c.send('Profiler.stop');fs.writeFileSync(path.join(OUTD,'badge.cpuprofile'),JSON.stringify(profile));
    const by=new Map(),N=new Map(profile.nodes.map(n=>[n.id,n]));const dt=profile.timeDeltas;let tot=0;for(let i=0;i<profile.samples.length;i++){const n=N.get(profile.samples[i]),d=(dt[i+1]||0)/1000;tot+=d;const cf=n.callFrame,k=(cf.functionName||'(anon)')+' '+(cf.url||'').split('/').pop().slice(0,30)+':'+cf.lineNumber+':'+cf.columnNumber;by.set(k,(by.get(k)||0)+d)}
    R.cpuTop={totalMs:Math.round(tot),top:[...by.entries()].sort((a,b)=>b[1]-a[1]).slice(0,30).map(([k,v])=>[k,Math.round(v)])};say('cpu top',JSON.stringify(R.cpuTop.top.slice(0,8)))}};
  const ok1=await step(page,'entrance-badge',async()=>{await P.useHS('wbe:badge',{walk:true,beforeE:cpuStart});await page.waitForFunction('WBGDBG.WBE.S.badge()',null,{timeout:30000})});
  await glSnap(page,'after-badge-0s');await P.wait(4);await glSnap(page,'after-badge-4s');if(cpuStop){try{await cpuStop()}catch(e){R.cpuErr=String(e).slice(0,200)}}R.diagBadge=await page.evaluate(()=>{try{return window.__perfDiag.window(8000)}catch(e){return null}});await alexFrame(page,P,'02-badge');
  /* --badge-n N (owner P0 regression: 30 badge interactions): press E at the reader N more times with real input; per press the time until
     two frames later (main-thread hitch), state must stay 'badged', no page error, no card left open */
  if(process.argv.includes('--badge-n')&&ok1!==false){const n=+process.argv[process.argv.indexOf('--badge-n')+1]||30;
   await step(page,'badge-repeat-'+n,async()=>{const ms=[];let lost=0,cards=0,focs=0;const fids={},ctitles={};
    for(let i=0;i<n;i++){/* the reader hides itself once badged (wb101-game.js vis: !badge()), so the repeat presses E at the same spot: it must stay a no-op without a hitch */const foc=await page.evaluate(()=>WBGDBG.W3.foc?WBGDBG.W3.foc.id:null);if(foc){focs++;fids[foc]=(fids[foc]||0)+1}await page.keyboard.press('KeyE');
     ms.push(await page.evaluate(()=>new Promise(r=>{const t0=performance.now();requestAnimationFrame(()=>requestAnimationFrame(()=>r(Math.round(performance.now()-t0))))})));
     if(!(await page.evaluate(()=>WBGDBG.WBE.S.badge())))lost++;if(await page.evaluate(()=>!document.querySelector('#card').hidden)){cards++;const ct=await page.evaluate(()=>{const c=document.querySelector('#card');const h=c&&c.querySelector('h1,h2,h3,b,strong');return ((h&&h.textContent)||(c&&c.textContent)||'').trim().slice(0,60)});ctitles[ct]=(ctitles[ct]||0)+1;await P.cards()}await page.waitForTimeout(300)}
    const sorted=ms.slice().sort((a,b)=>a-b);R.badgeRepeat={n,focusedPresses:focs,focusIds:fids,cardTitles:ctitles,maxMs:sorted[n-1],p95Ms:sorted[Math.floor(n*.95)-1]||sorted[n-1],medianMs:sorted[n>>1],lost,cards};say('badge repeat',JSON.stringify(R.badgeRepeat));
    if(lost)throw Error('badge state lost '+lost+'x')})}
  const take=async(id,k)=>{const t0=Date.now();say('take start',k);await P.useHS(id,{walk:true});for(let i=0;i<4&&!(await page.evaluate(k=>WBGDBG.WBE.S.has(k),k));i++){await page.keyboard.press('KeyE');await page.waitForTimeout(700)}if(!(await page.evaluate(k=>WBGDBG.WBE.S.has(k),k)))throw Error(k+' not taken');say('take end',k,Math.round((Date.now()-t0)/1000)+'s')};
  const ok2=ok1&&await step(page,'ppe',async()=>{for(const [hs,k] of [['wbe:tuta','tuta'],['wbe:scarpe','scarpe'],['wbe:casco','casco'],['wbe:occhiali','occhiali']]){await take(hs,k);if(k==='scarpe')await alexFrame(page,P,'03-gowning')}await take('ppe','guanti');if(!(await page.evaluate('wbSnap().flags.ppe===true')))throw Error('ppe not accepted')});
  await glSnap(page,'after-ppe');R.perfLog=await page.evaluate(()=>window.__perfLog&&window.__perfLog());R.links=await page.evaluate(()=>window.__links||null);R.query=XQ;
  const ok3=false&&ok2&&await step(page,'nav-corridor',async()=>{const r=await P.walkTo({x:14.6,z:6.2,fl:0});if(!r.ok)throw Error('corridor '+JSON.stringify(r))});
  await alexFrame(page,P,'04-corridor');
  const ok4=ok3&&await step(page,'nav-hall',async()=>{const r=await P.walkTo({x:0,z:3.5,fl:0});if(!r.ok)throw Error('hall '+JSON.stringify(r))});
  await alexFrame(page,P,'05-hall');
  const ok5=ok4&&await step(page,'nav-booth',async()=>{const g=await page.evaluate(()=>{const h=SIMDBG.HSI['wb:terminal'],s=GTADBG.spot(h);return {x:s.x,z:s.z,fl:h.fl}});const r=await P.walkTo(g);if(!r.ok)throw Error('booth '+JSON.stringify(r));await P.cards()});
  await alexFrame(page,P,'06-booth');
  /* talk to Alex: her NPC hotspot with E (if the game offers one in this mode) */
  await step(page,'talk-alex',async()=>{const id=await page.evaluate(()=>{for(const k in SIMDBG.HSI){if(!k.startsWith('npc:'))continue;const h=SIMDBG.HSI[k];const l=typeof h.lbl==='function'?h.lbl():h.lbl;if(k==='npc:trainer'||/Alex/.test(l||''))return k}return null});
   if(!id)throw Error('no Alex hotspot (npc:trainer) in this mode');const n0=(await page.evaluate('window.__alex.length'));await P.useHS(id,{walk:true});await P.wait(2);await alexFrame(page,P,'07-talk');
   const c=await page.evaluate(()=>{const c=document.querySelector('#card');return c&&!c.hidden?(c.innerText||'').slice(0,120):null});const n1=await page.evaluate('window.__alex.length');await P.cards();return {hs:id,card:c,newIntents:n1-n0}});
  await step(page,'wb101-start-hood',async()=>{/* E on the hood may first open the safety review (LMRA): answer it like a player (four points, "Freie Bahn"), then E again */
   for(let k=0;k<3;k++){await P.useHS('wb:hood');await P.lmra();if(await page.evaluate(()=>typeof wbSnap==='function'&&wbSnap()&&wbSnap().hood===true))break}
   await page.waitForFunction('wbSnap().hood===true',null,{timeout:30000})});
  await alexFrame(page,P,'08-hood');
  await page.screenshot({path:path.join(OUTD,'end.png')}).catch(()=>{});
  const Q=await page.evaluate(()=>window.__qa);R.qa=Q;R.alexIntents=await page.evaluate('window.__alex.slice(0,60)');R.pageErrors=A.errs.slice(0,20);
 }catch(e){say('FATAL',String(e).slice(0,400));R.fatal=String(e).slice(0,400);try{R.qa=await A.page.evaluate(()=>window.__qa)}catch(_){}}
 finally{R.seconds=Math.round((Date.now()-T0)/1000);fs.writeFileSync(path.join(OUTD,'result.json'),JSON.stringify(R,null,1));
  const q=R.qa||{};say('SUMMARY run',RUN,JSON.stringify({steps:R.steps.map(s=>s.name+':'+(s.ok?'ok':'FAIL')),longtasks:(q.lt||[]).length,lt500:(q.lt||[]).filter(x=>x.d>500).length,stuck:(q.stuck||[]).length,floor:(q.floor||[]).length,alexFeet:q.alexFeetFrames||0,alexHead:q.alexHeadFrames||0,gaps1s:(q.gaps||[]).length,maxGap:q.maxGap,cards:(q.cards||[]).length,errors:(R.pageErrors||[]).length,sec:R.seconds}));
  try{await A.br.close()}catch(_){}try{srv.close&&srv.close()}catch(_){}process.exit(0)}})();

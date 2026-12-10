/* UX capture (promoted from the Experience M1 script, lead 2026-12-10; --out DIR, default bio-release/v5.1/ux-review/<label>): same real-input route on two builds (before = clean f25c730, after = + experience files), same viewport and order.
   node exp-capture.js --root <worktree> --file before.html|index.html --label before|after [--part a|b|ab]
   Part A (gameplay from the title): title -> "Einwaage WB-101" (click) -> first card -> close with its button -> Menü (click) -> tablet (Tab key)
     -> Home, Aufgaben, Batch Record, Anlagen, Alarme (clicks) -> 1280x800 + 1920x1080 tablet and menu card.
   Part B (LOOK placement only, not gameplay): ?pose=P6&hud=1 puts the camera at the WB-101 station with the HUD on; from there every card is opened
     with real input (mouse-look drags, W, E, clicks): Vorkontrolle, Etikettenprüfung, Reto (OP2), terminal, tablet in session, Batch Record card.
   Observation only through SIMDBG/WBGDBG/wbSnap; nothing is mutated. Output /home/bio-dev/bio-release/v5.1/experience/m1/<label>/ */
const fs=require('node:fs'),path=require('node:path');
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d};
const ROOT=path.resolve(arg('--root','.')),FILE=arg('--file','index.html'),LABEL=arg('--label','after'),PART=arg('--part','ab');
const {loadPlaywright,ARGS}=require(path.join(ROOT,'tools/qa/env.js')),{start}=require(path.join(ROOT,'tools/qa/serve.js')),{LITE}=require(path.join(ROOT,'tools/qa/probe.js'));
const OUT=arg('--out','/home/bio-dev/bio-release/v5.1/ux-review/'+LABEL)+'/';fs.mkdirSync(OUT,{recursive:true});
const GT=`(()=>{window.__gt=0;let l=performance.now();const f=n=>{window.__gt+=Math.min(.1,Math.max(0,(n-l)/1000));l=n;requestAnimationFrame(f)};requestAnimationFrame(f)})();`;
const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
const T0=Date.now(),say=(...a)=>console.log(((Date.now()-T0)/1000).toFixed(0).padStart(5)+'s',...a);
const R={label:LABEL,file:FILE,shots:[],notes:[],errors:[]};
let n=0;
async function shot(page,nm){await page.waitForTimeout(700);const f=path.join(OUT,String(++n).padStart(2,'0')+'-'+nm+'.png');await page.screenshot({path:f});R.shots.push(f);say('shot',path.basename(f));return f}
function player(page){
 const P={page,
  st:()=>page.evaluate(()=>{const p=SIMDBG.PL;return {x:p.x,z:p.z,fl:p.fl,y:p.y,ry:p.ry,st:p.st,gt:window.__gt}}),
  async lookSpot(){return page.evaluate(()=>{const c=document.querySelector('#c'),r=c.getBoundingClientRect();for(const fy of[.5,.62,.4,.7,.3])for(const fx of[.5,.3,.7,.15,.85]){const x=r.left+r.width*fx,y=r.top+r.height*fy,e=document.elementFromPoint(x,y);if(e===c||(e&&e.id==='c'))return {x,y,w:r.width}}return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width}})},
  async turn(delta){const sp=await P.lookSpot();let left=delta;const k=.0042,maxPx=Math.max(100,sp.w-120);
   while(Math.abs(left)>.02){const px=Math.max(-maxPx,Math.min(maxPx,-left/k)),x0=sp.x-px/2;await page.mouse.move(x0,sp.y);await page.mouse.down();await page.mouse.move(x0+px/2,sp.y);await page.mouse.move(x0+px,sp.y);await page.mouse.up();left-=-px*k}},
  async faceTo(ry,tol=.1){for(let i=0;i<8;i++){const s=await P.st(),d=wrap(ry-s.ry);if(Math.abs(d)<tol)return true;await P.turn(d)}return false},
  async pitchTo(target,tol=.05){const k=.0042;let sign=P._ps||-1;
   for(let i=0;i<6;i++){const p0=await page.evaluate(()=>SIMDBG.PL.pt),d=target-p0;if(Math.abs(d)<tol)return true;const sp=await P.lookSpot(),px=Math.max(-160,Math.min(160,sign*d/k));
    await page.mouse.move(sp.x,sp.y);await page.mouse.down();await page.mouse.move(sp.x,sp.y+px/2);await page.mouse.move(sp.x,sp.y+px);await page.mouse.up();
    const p1=await page.evaluate(()=>SIMDBG.PL.pt);if(Math.abs(p1-p0)>.01&&Math.sign(p1-p0)!==Math.sign(d)){sign=-sign;P._ps=sign}else if(Math.abs(p1-p0)>.01)P._ps=sign}return false},
  async hold(keys,pred,o={}){const lim=o.sec||60,stuckSec=o.stuckSec||5;let s0=await P.st(),ref=s0,refT=s0.gt,res={done:false,stuck:null};const kk=[].concat(keys);
   for(const k of kk)await page.keyboard.down(k);
   try{for(;;){await page.waitForTimeout(350);const s=await P.st();if(await Promise.resolve(pred(s))){res.done=true;break}
     if(o.steer){const r=await o.steer(s);if(r==='stop')break}
     if(Math.hypot(s.x-ref.x,s.z-ref.z)>.03||s.st!==ref.st||s.fl!==ref.fl){ref=s;refT=s.gt}else if(s.gt-refT>=stuckSec){res.stuck={x:s.x,z:s.z};break}
     if(s.gt-s0.gt>lim)break}}
   finally{for(const k of kk)await page.keyboard.up(k)}return res},
  async walkTo(g,o={}){const tol=o.tol||.5;let guard=0;
   for(;;){if(guard++>40)return {ok:false,why:'legs'};const s=await P.st();if(s.fl===g.fl&&Math.hypot(s.x-g.x,s.z-g.z)<tol&&s.st==null)return {ok:true};
    const Rt=await page.evaluate(({x,z,fl,gx,gz,gfl})=>NAVDBG.navCompute({x,z,fl},{x:gx,z:gz,fl:gfl}).R.map(p=>({x:p.x,z:p.z,fl:p.fl,st:p.st||0})),{x:s.x,z:s.z,fl:s.fl,gx:g.x,gz:g.z,gfl:g.fl});
    let w=null;for(const p of Rt){if(Math.hypot(p.x-s.x,p.z-s.z)>.5){w=p;break}}if(!w)w=Rt[Rt.length-1];if(!w)return {ok:false,why:'route'};
    await P.faceTo(Math.atan2(-(w.x-s.x),-(w.z-s.z)),.08);
    const r=await P.hold('KeyW',st=>Math.hypot(w.x-st.x,w.z-st.z)<tol,{sec:25,steer:async st=>{const d2=wrap(Math.atan2(-(w.x-st.x),-(w.z-st.z))-st.ry);if(Math.abs(d2)>.35)return 'stop'}});
    if(r.stuck)return {ok:false,why:'stuck'}}},
  async useHS(id){const hs=await page.evaluate(id=>{const h=SIMDBG.HSI[id];if(!h)return null;const q=WBGDBG.hsPos(h),s=GTADBG.spot(h);return {x:q.x,y:q.y,z:q.z,fl:h.fl,sx:s.x,sz:s.z}},id);if(!hs)throw Error('no hotspot '+id);
   const reach=()=>page.evaluate(id=>WBGDBG.hsReach(SIMDBG.HSI[id]),id);
   if(!(await reach())){const r=await P.walkTo({x:hs.sx,z:hs.sz,fl:hs.fl},{tol:.5});if(!r.ok)say('walk',id,JSON.stringify(r))}
   for(let k=0;k<5;k++){const s=await P.st();await P.faceTo(Math.atan2(-(hs.x-s.x),-(hs.z-s.z)),.07);await P.pitchTo(Math.max(-1,Math.min(1,Math.atan2(hs.y-1.65,Math.hypot(hs.x-s.x,hs.z-s.z)))),.06);
    if((await page.evaluate(()=>WBGDBG.W3.foc?WBGDBG.W3.foc.id:null))===id)break;
    if(!(await reach()))await P.hold('KeyW',()=>reach(),{sec:8,stuckSec:3});else{const sp=await page.evaluate(id=>{const s=GTADBG.spot(SIMDBG.HSI[id]);return {x:s.x,z:s.z,fl:s.fl}},id);await P.walkTo(sp,{tol:.4})}}
   const foc=await page.evaluate(()=>WBGDBG.W3.foc?WBGDBG.W3.foc.id:null);if(foc!==id){say('focus',foc,'not',id);return false}
   await page.keyboard.press('KeyE');await page.waitForTimeout(900);return true}};
 return P}
const cardOpen=page=>page.evaluate(()=>{const c=document.querySelector('#card');return !!c&&!c.hidden});
const cardTitle=page=>page.evaluate(()=>{const h=document.querySelector('#card:not([hidden]) h3');return h?h.textContent:''});
async function closeCard(page){for(let i=0;i<4&&await cardOpen(page);i++){const b=await page.$('#card #cx');if(b&&await b.isVisible())await b.click().catch(()=>{});else await page.keyboard.press('Escape');await page.waitForTimeout(700)}}
async function lmra(page){const on=await page.evaluate(()=>{const c=document.querySelector('#card');return !!c&&!c.hidden&&!!c.querySelector('.lmq')});if(!on)return false;
 await shot(page,'card-lmra');for(const b of await page.$$('#card .lmq'))await b.click().catch(()=>{});await page.waitForTimeout(200);const f=await page.$$('#card .cft button');if(f.length)await f[0].click().catch(()=>{});await page.waitForTimeout(700);return true}
async function geo(page,nm){const g=await page.evaluate(()=>{const q=s=>{const e=document.querySelector(s);if(!e||e.hidden)return null;const st=getComputedStyle(e);if(st.display==='none'||st.visibility==='hidden')return null;const r=e.getBoundingClientRect();return r.width>2?[Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)]:null};
  return {vw:innerWidth,vh:innerHeight,card:q('#card .cbox'),brw:q('#brw'),top:q('#top'),dock:q('#dock'),mhud:q('#mhud'),ttabs:q('#ttabs'),ttabsDisplay:(document.querySelector('#ttabs')?getComputedStyle(document.querySelector('#ttabs')).display:null),
   labels:[...document.querySelectorAll('#ttabs button[data-tt]')].map(b=>{const l=b.querySelector('.tos-lbl')||b;const r=l.getBoundingClientRect();return {k:b.dataset.tt,w:Math.round(r.width),sw:l.scrollWidth,vis:r.width>0&&getComputedStyle(l).display!=='none'}})}});
 R.notes.push({at:nm,geo:g});return g}
(async()=>{
 const pw=loadPlaywright(),srv=await start(ROOT),br=await pw.chromium.launch({headless:true,args:ARGS});
 const page=await br.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});page.setDefaultTimeout(120000);
 page.on('pageerror',e=>R.errors.push(String(e).slice(0,240)));
 await page.addInitScript(LITE);await page.addInitScript(GT);await page.addInitScript(()=>{try{if(!sessionStorage.s){localStorage.clear();sessionStorage.s=1}}catch(e){}});
 const url=srv.url.replace('/index.html','/'+FILE);const P=player(page);
 try{
  if(PART.includes('a')){
   await page.goto(url);await page.waitForFunction('!!window.SIMDBG&&!document.querySelector("#load")&&!!document.querySelector("#gt-wb")',null,{timeout:240000});
   R.build=await page.evaluate(()=>(document.querySelector('meta[name=bio-build]')||{}).content||'');say('build',R.build);
   await shot(page,'title');
   await page.click('#gt-wb');
   await page.waitForFunction('(()=>{const c=document.querySelector("#card");return (c&&!c.hidden)||(SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp")})()',null,{timeout:240000});
   await page.waitForTimeout(1500);
   if(await cardOpen(page)){R.notes.push({first:await cardTitle(page)});await shot(page,'card-first');await geo(page,'card-first');
    const b=await page.$('#card .cft .bio-pri,#card .cft .big,#card .cft .pri,#card .cft button:last-child');if(b)await b.click();await page.waitForTimeout(900);await closeCard(page)}
   await page.waitForFunction('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"&&document.querySelector("#card").hidden',null,{timeout:120000});
   await page.waitForTimeout(1500);await shot(page,'fp-hud');
   await page.click('#menubtn');await page.waitForTimeout(900);if(await cardOpen(page)){await shot(page,'card-menu');await geo(page,'card-menu')}await closeCard(page);
   await page.keyboard.press('Tab');await page.waitForFunction('document.querySelector("#app").classList.contains("tab-on")',null,{timeout:30000});await page.waitForTimeout(1500);
   await shot(page,'tablet-home');await geo(page,'tablet-home');
   for(const k of ['task','br','eqp','alm']){const sel=(await page.$('#ttabs button[data-tt="'+k+'"]'))?'#ttabs button[data-tt="'+k+'"]':'#tos-grid [data-app="'+k+'"]';
    if(!(await page.$(sel))){R.notes.push({missing:k});continue}
    if(!(await page.locator(sel).first().isVisible())){const hb=await page.$('#tos-home-btn');if(hb){await hb.click();await page.waitForTimeout(800)}}
    await page.locator(sel).first().click();await page.waitForTimeout(1300);await shot(page,'app-'+k);if(k==='task')await geo(page,'app-task')}
   const hb=await page.$('#tos-home-btn');if(hb){await hb.click();await page.waitForTimeout(900)}
   for(const [w,h] of [[1280,800],[1920,1080]]){await page.setViewportSize({width:w,height:h});await page.waitForTimeout(1800);await shot(page,'tablet-home-'+w);await geo(page,'tablet-home-'+w);
    const t=await page.$('#ttabs button[data-tt="task"]');if(t){await t.click();await page.waitForTimeout(1200);await shot(page,'app-task-'+w);await geo(page,'app-task-'+w)}
    if(hb){await hb.click();await page.waitForTimeout(800)}}
   const cl=await page.$('#tos-close');if(cl)await cl.click();else await page.keyboard.press('Tab');await page.waitForTimeout(1000);
   for(const [w,h] of [[1920,1080],[1280,800]]){await page.setViewportSize({width:w,height:h});await page.waitForTimeout(1500);await page.click('#menubtn');await page.waitForTimeout(1000);
    if(await cardOpen(page)){await shot(page,'card-menu-'+w);await geo(page,'card-menu-'+w)}await closeCard(page)}
   await page.setViewportSize({width:960,height:540});await page.waitForTimeout(800)}
  if(PART.includes('b')){
   await page.goto(url+'?pose=P6&hud=1');await page.waitForFunction('window.__pose&&window.__pose.ready',null,{timeout:300000});await page.waitForTimeout(2000);
   await closeCard(page);await shot(page,'wb1-station');
   for(const [id,nm] of [['wb:precheck','card-precheck'],['wb:supply','card-label'],['npc:op2','card-op2']]){
    try{const ok=await P.useHS(id);for(let i=0;i<3&&ok;i++){if(await lmra(page)){await page.keyboard.press('KeyE');await page.waitForTimeout(900);continue}break}
     if(await cardOpen(page)){R.notes.push({[nm]:await cardTitle(page)});await shot(page,nm);await geo(page,nm);
      if(nm==='card-precheck'){const b=await page.$('#card [data-pc="status:ok"]');if(b){await b.click();await page.waitForTimeout(900);await shot(page,'card-precheck-judged')}}
      await closeCard(page)}else R.notes.push({[nm]:'no card'})}catch(e){R.notes.push({[nm]:'error '+String(e.message).slice(0,160)})}}
   try{if(await P.useHS('wb:terminal')){await page.waitForTimeout(1200);await shot(page,'terminal-dock');await page.keyboard.press('Escape');await page.waitForTimeout(800)}}catch(e){R.notes.push({terminal:String(e.message).slice(0,160)})}
   await closeCard(page);
   await page.keyboard.press('Tab');await page.waitForFunction('document.querySelector("#app").classList.contains("tab-on")',null,{timeout:30000});await page.waitForTimeout(1500);await shot(page,'tablet-home-wb');
   const wb=await page.$('#ttabs button[data-tt="wb"]');if(wb){await wb.click();await page.waitForTimeout(1200);await shot(page,'app-wb');
    const rec=await page.$('#wbg-rec');if(rec&&await rec.isVisible()){await rec.click();await page.waitForTimeout(1200);if(await cardOpen(page)){await shot(page,'card-batch-record');await geo(page,'card-batch-record')}await closeCard(page)}}
   for(const k of ['eqp','trd']){const s='#ttabs button[data-tt="'+k+'"]',s2='#tos-grid [data-app="'+k+'"]';const tb=await page.$('#app.tab-on');if(!tb){await page.keyboard.press('Tab');await page.waitForTimeout(1200)}
    let el=await page.$(s);if(!el||!(await el.isVisible())){const hb=await page.$('#tos-home-btn');if(hb){await hb.click();await page.waitForTimeout(800)}el=await page.$(s)||await page.$(s2)}
    if(el&&await el.isVisible()){await el.click();await page.waitForTimeout(1300);await shot(page,'app-'+k+'-wb')}}}
 }catch(e){R.fatal=String(e.stack||e).slice(0,500);say('FATAL',R.fatal);try{await shot(page,'fatal')}catch(_){}}
 R.seconds=Math.round((Date.now()-T0)/1000);fs.writeFileSync(path.join(OUT,'result.json'),JSON.stringify(R,null,1));say('done',R.seconds+'s errors',R.errors.length);
 await br.close();await srv.close();process.exit(R.fatal?1:0)})();

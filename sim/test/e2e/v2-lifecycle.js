/* V2 BIO-12 (+ BIO-09 evidence) lifecycle, real CDP input only (Input.dispatch*), Chrome headless.
   node sim/test/e2e/v2-lifecycle.js [outdir]
   Route R1 start → Menü → "Schicht beenden" (#m4) → report → "Neue Schicht" (#rnew) → reload → start again.
   Checks the bus lifecycle events, that restart is clean (no stale report/objective, no held keys) and records what the
   report shows for an early exit with zero evidence (BIO-09 is asserted by Academy's v2-score.js; here only recorded). */
const {open}=require('./harness.js'),path=require('path');
const OUT=process.argv[2]||path.join('/home/bio-dev/bio-team-handoff/integration-evidence','v2-lifecycle');
(async()=>{const h=await open({out:OUT});const {js,wait,sleep,viewport,tap,key,shot,check,load,errors}=h;let rep={};
 try{await viewport(1280,720);await load(true);await shot('01-title-1280');
  const TITLE='({modalHidden:document.querySelector("#modal").hidden,rep:!!document.querySelector("#modal .mbox.rep"),go:!!document.querySelector("#gt-go")})';rep.freshTitle=await js(TITLE);
  await check('bus present in build','typeof BIO==="object"&&typeof BIO.emit==="function"');
  await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started'),'mission started',180000);
  await check('run:start emitted once with m1 guided','(()=>{const e=BIO.log.filter(x=>x.id==="run:start");return e.length===1&&e[0].p.mid==="m1"&&e[0].p.lvl===0&&e[0].p.mode==="guided"})()');
  await sleep(1500);await shot('02-start-1280');
  /* early exit through the visible menu */
  await wait(()=>js('(()=>{const b=document.querySelector("#menubtn");return b&&b.getBoundingClientRect().width>0})()'),'menu button visible',60000);
  await tap('#menubtn');await wait(()=>js('!!document.querySelector("#m4")'),'menu open',30000);await shot('03-menu-1280');
  await tap('#m4');await wait(()=>js('SIMDBG.GM.over&&!document.querySelector("#modal").hidden'),'report open',60000);await sleep(800);
  await check('run:end early_exit, 0 rows done of 9','(()=>{const e=BIO.log.filter(x=>x.id==="run:end");return e.length===1&&e[0].p.reason==="early_exit"&&e[0].p.rowsDone===0&&e[0].p.rowsTotal===9})()');
  Object.assign(rep,await js('(()=>{const m=document.querySelector("#modal .mbox");const sc=[...document.querySelectorAll("#modal .sc")].map(e=>e.innerText.replace(/\\s+/g," ").trim());const r=m.getBoundingClientRect();return {scores:sc,boxH:Math.round(r.height),scrollH:m.scrollHeight,vh:innerHeight,txt:m.innerText.slice(0,600)}})()'));
  await shot('04-report-early-exit-1280');
  await viewport(1440,900);await sleep(600);await shot('05-report-early-exit-1440');await viewport(1280,720);
  /* path A: "Menu" (#rnew) → title screen. A player scrolls the report with the mouse wheel until the button is visible (BIO-10 records that this is needed) */
  const scrollTo=async sel=>{let n=0;for(;n<30;n++){const q=await h.at(sel);if(q&&!q.off&&q.hit)break;await h.cdp('Input.dispatchMouseEvent',{type:'mouseWheel',x:640,y:400,deltaX:0,deltaY:240});await sleep(250)}return n};
  rep.wheelsToMenu=await scrollTo('#rnew');rep.menuLabel=await js('document.querySelector("#rnew").innerText');rep.replayLabel=await js('(document.querySelector("#gt-next")||{}).innerText||null');
  await shot('05b-report-scrolled-to-buttons-1280');
  await tap('#rnew');await sleep(1500);
  await wait(()=>js('!!window.SIMDBG&&!!document.querySelector("#gt-go")&&!document.querySelector("#load")'),'title after Menu',180000);await sleep(1000);
  rep.afterMenu=await js('({started:SIMDBG.GM.started,over:SIMDBG.GM.over,modalHidden:document.querySelector("#modal").hidden,stepI:SIMDBG.SIM.stepI,save:!!localStorage.getItem("pharma-sim-v3")})');
  rep.afterMenuTitle=await js(TITLE);
  await check('after Menu: same title state as a fresh load, no mission, no report',async()=>{const t=rep.afterMenuTitle,f=rep.freshTitle,a=rep.afterMenu;return !a.started&&!a.over&&!a.save&&!t.rep&&t.go&&t.modalHidden===f.modalHidden});
  await shot('05c-title-after-menu-1280');
  await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started'),'second start',180000);await sleep(1500);
  await check('second run fresh: row A1, no done rows, not over','(()=>{const G=SIMDBG.GM;return !G.over&&SIMDBG.SIM.stepI===0&&!SIMDBG.ST.some(s=>s.done)})()');
  await check('no held movement keys after restart','!!window.BIODBG&&typeof BIODBG.KEYS==="object"&&Object.keys(BIODBG.KEYS).filter(k=>BIODBG.KEYS[k]).length===0');
  /* W held while the tablet opens, released while it is open: player must stop after closing it */
  await key('KeyW','down');await sleep(700);await key('Tab');await sleep(600);await key('KeyW','up');await sleep(300);await key('Tab');await sleep(800);
  const p1=await js('JSON.stringify([SIMDBG.PL.x,SIMDBG.PL.z])');await sleep(2500);const p2=await js('JSON.stringify([SIMDBG.PL.x,SIMDBG.PL.z])');
  await check('no stuck movement after W released during tablet',()=>{const a=JSON.parse(p1),b=JSON.parse(p2);return Math.hypot(a[0]-b[0],a[1]-b[1])<0.05});
  await shot('06-second-run-1280');
  /* path B: replay button (#gt-next "Mission wiederholen") from a second early exit */
  await tap('#menubtn');await wait(()=>js('!!document.querySelector("#m4")'),'menu open 2',30000);await tap('#m4');
  await wait(()=>js('SIMDBG.GM.over&&!document.querySelector("#modal").hidden'),'report 2',60000);await sleep(800);
  rep.wheelsToReplay=await scrollTo('#gt-next');await tap('#gt-next');await sleep(1500);
  await wait(()=>js('!!window.SIMDBG&&!document.querySelector("#load")&&SIMDBG.GM.started'),'replay auto-start',240000);await sleep(2000);
  rep.afterReplay=await js('({mid:SIMDBG.GM.mis&&SIMDBG.GM.mis.id,over:SIMDBG.GM.over,stepI:SIMDBG.SIM.stepI,done:SIMDBG.ST.filter(s=>s.done).length,modalHidden:document.querySelector("#modal").hidden,starts:BIO.log.filter(x=>x.id==="run:start").length})');
  await check('replay: same mission m1, fresh, report closed, one run:start in this page','(()=>{const G=SIMDBG.GM;return G.mis.id==="m1"&&!G.over&&SIMDBG.SIM.stepI===0&&!SIMDBG.ST.some(s=>s.done)&&document.querySelector("#modal").hidden===true&&BIO.log.filter(x=>x.id==="run:start").length===1})()');
  await shot('07-replay-1280');
  await check('no page errors',()=>errors.length===0);
 }catch(e){console.log('FAIL exception',String(e.message||e).slice(0,300));h.failed.push('exception');try{await shot('99-failure')}catch(x){}}
 finally{console.log('REPORT',JSON.stringify(rep));console.log('ERRORS',JSON.stringify(errors.slice(0,5)));console.log(h.failed.length?'FAILED '+h.failed.length+': '+h.failed.join(' | '):'ALL PASS ('+h.passed.length+')');await h.close();process.exit(h.failed.length?1:0)}})();

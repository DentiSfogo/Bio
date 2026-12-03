/* E2E (Chromium, echte Klicks): Alex führt Modul 1 vor.  node sim/test/e2e/demo.js
   Training öffnen → «Alex führt vor» klicken → Alex läuft zu den Bedienpunkten, spricht (Untertitel) und markiert sie.
   Gelesen wird nur Zustand (NPC-Position, Untertitel); nichts wird erzwungen. */
const {loadPlaywright,ARGS,ROOT}=require('../../../tools/qa/env.js'),{start}=require('../../../tools/qa/serve.js'),{LITE}=require('../../../tools/qa/probe.js');
const out=process.env.BIO_SHOTS||'/home/bio-dev/bio-release/screenshots';let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{const {chromium}=loadPlaywright(),s=await start(ROOT),b=await chromium.launch({headless:true,args:ARGS}),p=await b.newPage({viewport:{width:800,height:500}});const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
 try{await p.addInitScript(LITE);await p.addInitScript(()=>{try{if(!sessionStorage.s){localStorage.clear();localStorage.setItem('bio-user-v1','DEMO');sessionStorage.s=1}}catch(e){}});await p.goto(s.url);await p.waitForFunction('!!window.SIMDBG&&!document.querySelector("#load")',null,{timeout:180000});
  await p.click('#pg-open');await p.waitForSelector('.pg-mod');
  await p.click('.pg-mod:first-of-type [data-pgs="m1|0|demo"]');
  await p.waitForFunction('SIMDBG.GM.started&&SIMDBG.GM.pg&&SIMDBG.GM.pg.demo',null,{timeout:120000});ok(true,'Lauf mit Vorführung gestartet');
  const seen=new Set();let moved=false,x0=null,shot=false,started=false;
  for(let i=0;i<200;i++){await p.waitForTimeout(2000);
   const st=await p.evaluate(()=>({sub:(document.querySelector('#uxb.on span')||{}).innerText||null,tx:SIMDBG.NPC.trainer.x,tz:SIMDBG.NPC.trainer.z,run:!!UXDBG.UXD.run}));
   if(st.run)started=true;if(x0==null)x0=[st.tx,st.tz];if(Math.hypot(st.tx-x0[0],st.tz-x0[1])>2)moved=true;if(st.sub)seen.add(st.sub.slice(0,40));
   if(st.sub&&!shot){shot=true;await p.screenshot({path:out+'/demo-01-alex.png',timeout:120000}).catch(()=>{})}
   if(started&&!st.run)break}
  ok(started,'Vorführung lief an');ok(moved,'Alex hat sich zu den Geräten bewegt');ok(seen.size>=2,'Alex hat mehrere Erklärungen gesprochen (Untertitel): '+seen.size);
  ok(errs.length===0,'keine Seitenfehler '+JSON.stringify(errs));
 }catch(e){console.log('FAIL exception',String(e).slice(0,300));bad++}finally{await b.close();await s.close()}
 console.log(bad?'FEHLER '+bad:'TUTTO OK');process.exit(bad?1:0)})();

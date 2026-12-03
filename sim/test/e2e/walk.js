/* E2E (Chromium): begleiteter Weg über zwei Treppen zu HY1 (Ebene 2).  node sim/test/e2e/walk.js
   Ablauf mit echten Klicks: Start, Spind öffnen, Basis-PSA anziehen, LMRA beantworten. Gewählt per Debug-API wird NUR das Ziel
   der Taste-Q-Funktion (Diagnose); die Bewegung selbst (Wege, Türen, Treppen) ist der echte Spielcode.
   Prüft: Ziel erreicht, Ebene 2, keine Seitenfehler, nie länger als 30 s ohne Bewegung. */
const {loadPlaywright,ARGS,ROOT}=require('../../../tools/qa/env.js'),{start}=require('../../../tools/qa/serve.js'),{LITE}=require('../../../tools/qa/probe.js');
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{const {chromium}=loadPlaywright(),s=await start(ROOT),b=await chromium.launch({headless:true,args:ARGS}),p=await b.newPage({viewport:{width:640,height:400}});const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
 try{await p.addInitScript(LITE);await p.addInitScript(()=>{try{if(!sessionStorage.s){localStorage.clear();localStorage.setItem('bio-user-v1','DEMO');sessionStorage.s=1}}catch(e){}});await p.goto(s.url);await p.waitForFunction('!!window.SIMDBG&&!document.querySelector("#load")',null,{timeout:180000});
  await p.click('#gt-go');await p.waitForFunction('SIMDBG.GM.started',null,{timeout:120000});await p.waitForTimeout(3000);
  await p.evaluate(()=>SIMDBG.gmUse('ppe'));await p.waitForTimeout(800);
  const fb=await p.$$('#card .cft button');await fb[0].click();await p.waitForTimeout(600);const fb2=await p.$$('#card .cft button');await fb2[fb2.length-1].click();await p.waitForTimeout(800);
  ok(await p.evaluate(()=>SIMDBG.PL.fl===0),'Start auf Ebene 0');
  await p.evaluate(()=>{UXDBG.uxWalkTo(SIMDBG.HSI['tag:HY1'],false)});
  let last='',stuck=0,cards=0;
  for(let i=0;i<400;i++){await p.waitForTimeout(2000);
   const card=await p.evaluate(()=>{const c=document.querySelector('#card');return c&&!c.hidden});
   if(card){cards++;for(const bt of await p.$$('#card .cbd button'))await bt.click().catch(()=>{});const f=await p.$$('#card .cft button');if(f.length)await f[0].click().catch(()=>{});await p.waitForTimeout(800);stuck=0;continue}
   const r=await p.evaluate(()=>JSON.stringify({x:SIMDBG.PL.x,z:SIMDBG.PL.z,fl:SIMDBG.PL.fl,w:!!UXDBG.UX.walk}));
   stuck=r===last?stuck+1:0;last=r;if(!JSON.parse(r).w||stuck>15)break}
  const e=await p.evaluate(()=>{const h=SIMDBG.HSI['tag:HY1'],P=SIMDBG.PL;return {reach:Math.hypot(h.x-P.x,h.z-P.z)<2.5&&h.fl===P.fl,fl:P.fl}});
  ok(stuck<=15,'nie festgesteckt');ok(e.fl===2,'Ebene 2 erreicht');ok(e.reach,'Ziel in Reichweite');ok(cards>=1,'LMRA beim Betreten der Produktion erschienen und beantwortet');ok(errs.length===0,'keine Seitenfehler '+JSON.stringify(errs));
 }catch(e){console.log('FAIL exception',String(e).slice(0,300));bad++;try{await p.screenshot({path:'/home/bio-dev/bio-release/reports/walk-failure.png',timeout:60000})}catch(x){}}finally{await b.close();await s.close()}
 console.log(bad?'FEHLER '+bad:'TUTTO OK');process.exit(bad?1:0)})();

/* E2E (Chromium, echte Klicks): Abweichungstraining.  node sim/test/e2e/deviation.js
   Trainer öffnet «Mein Training» → «Abweichungstraining» → Szenario «Zentrifugentuch beschädigt» → Lauf startet in Mission m3,
   nur die gewählte Anomalie ist aktiv, kein Trainingsergebnis wird gespeichert. Zustand wird nur gelesen. */
const {loadPlaywright,ARGS,ROOT}=require('../../../tools/qa/env.js'),{start}=require('../../../tools/qa/serve.js'),{LITE}=require('../../../tools/qa/probe.js');
const out=process.env.BIO_SHOTS||'/home/bio-dev/bio-release/screenshots';let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{const {chromium}=loadPlaywright(),s=await start(ROOT),b=await chromium.launch({headless:true,args:ARGS}),p=await b.newPage({viewport:{width:900,height:600}});const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));p.on('dialog',d=>d.accept('2026'));
 try{await p.addInitScript(LITE);await p.addInitScript(()=>{try{if(!sessionStorage.s){localStorage.clear();localStorage.setItem('bio-user-v1','DEMO');sessionStorage.s=1}}catch(e){}});await p.goto(s.url);await p.waitForFunction('!!window.SIMDBG&&!document.querySelector("#load")',null,{timeout:180000});
  await p.click('#pg-open');await p.waitForSelector('.pg-mod');
  ok(await p.evaluate(()=>![...document.querySelectorAll('#card button')].some(b=>b.textContent.trim()==='Abweichungstraining'&&!b.disabled)),'Operator ohne Anlagenfreigabe: kein Abweichungstraining');
  await p.selectOption('#pg-user','TR1');await p.waitForSelector('.pg-tabs',{timeout:30000});
  await p.click('.pg-tabs [data-pt="play"]');await p.waitForSelector('#dvt-staff',{timeout:30000});
  await p.click('#dvt-staff');await p.waitForSelector('#card [data-dvt="cloth"]');
  await p.screenshot({path:out+'/deviation-01-picker.png',timeout:120000});
  await p.click('#card [data-dvt="cloth"]');
  await p.waitForFunction('SIMDBG.GM.started&&SIMDBG.GM.mis&&SIMDBG.GM.mis.id==="m3"',null,{timeout:180000});ok(true,'Szenario-Lauf in Mission m3 gestartet');
  const an=await p.evaluate(()=>Object.keys(SIMDBG.FLD.anom));ok(an.length===1&&an[0]==='cloth','nur die gewählte Anomalie aktiv: '+JSON.stringify(an));
  ok(await p.evaluate(()=>SIMDBG.GM.pg&&SIMDBG.GM.pg.dev==='cloth'),'Lauf als Abweichungstraining markiert');
  await p.waitForTimeout(3000);await p.screenshot({path:out+'/deviation-02-run.png',timeout:120000});
  const hand=await p.$('#card:not([hidden]) .cft button');if(hand){await hand.click();await p.waitForTimeout(1000)}
  await p.click('#menubtn');await p.waitForSelector('#card:not([hidden])');
  const endBtn=await p.$('#m4');if(endBtn){await endBtn.click();await p.waitForTimeout(1500);const conf=await p.$('#card .cft button.ko, #dlg #dok');if(conf)await conf.click().catch(()=>{})}
  await p.waitForFunction('SIMDBG.GM.over',null,{timeout:120000}).catch(()=>{});
  const rep=await p.evaluate(()=>(document.querySelector('#modal')||{innerText:''}).innerText);
  ok(/Abweichungstraining: Zentrifugentuch beschädigt/.test(rep)&&/Erwartete Reaktion/.test(rep),'Auswertung zeigt Lernziel und erwartete Reaktion');
  const recAfter=await p.evaluate(()=>JSON.parse(localStorage.getItem('bio-progress-v1')||'{}'));ok(!Object.values(recAfter.rec||{}).some(r=>Object.keys(r.mod||{}).length),'kein Trainingsergebnis gespeichert');
  await p.screenshot({path:out+'/deviation-03-report.png',timeout:120000});
  ok(errs.length===0,'keine Seitenfehler '+JSON.stringify(errs));
 }catch(e){console.log('FAIL exception',String(e).slice(0,300));bad++;try{await p.screenshot({path:out+'/deviation-failure.png',timeout:60000})}catch(x){}}finally{await b.close();await s.close()}
 console.log(bad?'FEHLER '+bad:'TUTTO OK');process.exit(bad?1:0)})();

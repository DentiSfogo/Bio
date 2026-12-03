/* E2E (Chromium): Anlagen-Panel mit echten Eingaben.   flock /home/bio-dev/bio-release/browser.lock node sim/test/e2e/plant.js
   Ablauf wie ein Mensch: Spind mit E öffnen, PSA per Klick, zu WB1 gehen (W + Maus, Wegpunkte des Spielplaners nur gelesen),
   Statusschild anschauen und E drücken → Anlagen-Panel; jeden Prüfpunkt mit «Prüfen» öffnen und «Konform» klicken; Visum
   (simuliert) klicken; warten, bis die Zweitkontrolle einer anderen Person eintrifft (ohne crew.js: Ersatz-Kollege in
   sim/plant.js, prüft jeden Punkt); «Inbetriebnahme für Charge SIM-0001» klicken. Die Debug-API wird nur GELESEN.
   Screenshots: /home/bio-dev/bio-release/screenshots/plant-*.png */
const {boot}=require('./play.js');
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
const ID=process.env.PLANT_EQ||'WB1';
(async()=>{const P=await boot({w:900,h:600}),pg=P.page,say=P.say;const shots=[];const shot=async n=>{try{shots.push(await P.shot('plant-'+n))}catch(e){say('shot failed',n)}};
 const view=()=>pg.evaluate(id=>{const v=PLANTDBG.eqView(id);return {st:v.status,open:v.items.filter(i=>i.st==='open').length,n:v.items.length,rec:v.record&&{by:v.record.by,status:v.record.status,sup:v.record.sup},ver:v.verification&&{by:v.verification.by,res:v.verification.result,ins:v.verification.inspected.length},tag:SIMDBG.FLD.tag[id]}},ID);
 const faceHs=async hid=>{const a=await pg.evaluate(h=>{const q=SIMDBG.HSI[h],p=SIMDBG.PL;return Math.atan2(-(q.x-p.x),-(q.z-p.z))},hid);await P.faceTo(a,.08)};
 const panelOpen=()=>pg.evaluate(()=>{const c=document.querySelector('#card');return !!c&&!c.hidden&&!!c.querySelector('.cbox.pu')});
 try{await P.cards();
  /* 1 · PSA am Spind: hinschauen, E, «Alle Basis-PSA anziehen», «Fertig» */
  await faceHs('ppe');await pg.keyboard.press('KeyE');await pg.waitForFunction('!document.querySelector("#card").hidden',null,{timeout:120000});
  const pb=await pg.$$('#card .cft button');await pb[0].click();await pg.waitForTimeout(400);const pb2=await pg.$$('#card .cft button');await pb2[pb2.length-1].click();
  ok(await pg.evaluate(()=>['tuta','scarpe','casco','occhiali'].every(k=>SIMDBG.FLD.ppe[k])),'Basis-PSA per Klick angezogen');
  /* 2 · zu WB1 gehen */
  const sp=await pg.evaluate(id=>{const h=SIMDBG.HSI['tag:'+id];const s=hsSpot(h);return {x:s.x,z:s.z,fl:s.fl}},ID);say('Ziel',JSON.stringify(sp));
  const w=await P.walkTo(sp,{tol:.6,legSec:40});ok(w.ok,'zu Fuss zum Statusschild von '+ID+' ('+(w.why||'ok')+')');await P.cards();
  /* 3 · Statusschild anschauen, E → Anlagen-Panel */
  await faceHs('tag:'+ID);await P.wait(.5);const foc=await pg.evaluate(()=>SIMDBG&&window.W3?null:null);
  await pg.keyboard.press('KeyE');try{await pg.waitForFunction(()=>{const c=document.querySelector('#card');return !!c&&!c.hidden&&!!c.querySelector('.cbox.pu')},null,{timeout:60000})}catch(e){}
  ok(await panelOpen(),'E am Statusschild öffnet das Anlagen-Panel');await shot('1-open');
  const v0=await view();ok(v0.open===v0.n&&v0.st==='unknown','Panel: alle '+v0.n+' Prüfpunkte offen, Status offen');
  ok(await pg.evaluate(()=>/PO-4471/.test(document.querySelector('#card .pu-why').textContent)&&!!document.querySelector('#pu-com')&&document.querySelector('#pu-com').disabled),'Panel zeigt den Zweck für PO-4471 und eine gesperrte Inbetriebnahme mit Grund');
  /* 4 · jeden Punkt prüfen: «Prüfen», Evidenz ansehen, «Konform» */
  for(let i=0;i<20;i++){const b=await pg.$('#card [data-pk]');if(!b)break;await b.click();await pg.waitForSelector('#pu-ok',{timeout:30000});if(i===0)await shot('2-evidence');await pg.click('#pu-ok');await pg.waitForTimeout(250)}
  const v1=await view();ok(v1.open===0&&v1.st==='in-check','alle Punkte in einem Besuch geprüft ('+v1.n+')');
  /* 5 · Visum (simuliert): durchgeführt */
  await pg.click('#pu-sign');await pg.waitForTimeout(400);const v2=await view();await shot('3-signed');
  ok(v2.rec&&v2.rec.status==='awaiting-v2'&&v2.st==='checked','Visum gesetzt: wartet auf Zweitkontrolle ('+JSON.stringify(v2.rec)+')');
  ok(await pg.evaluate(()=>document.querySelector('#pu-com').disabled&&/Zweitkontrolle/.test(document.querySelector('#card .pu-com').textContent)),'Inbetriebnahme gesperrt: Grund «Zweitkontrolle» sichtbar');
  /* 6 · Zweitkontrolle durch eine andere Person abwarten (Spielzeit) */
  const t0=await P.gt();await pg.waitForFunction(id=>PLANTDBG.eqView(id).status==='ready',ID,{timeout:900000,polling:500});const v3=await view();
  say('Zweitkontrolle nach',((await P.gt())-t0).toFixed(1),'s Spielzeit');
  ok(v3.ver&&v3.ver.by!==v3.rec.by&&v3.ver.res==='confirmed'&&v3.ver.ins===v3.n,'Zweitkontrolle von '+(v3.ver&&v3.ver.by)+' nach Ansicht aller '+v3.n+' Punkte bestätigt');
  await pg.waitForFunction(()=>{const b=document.querySelector('#pu-com');return b&&!b.disabled},null,{timeout:60000}).catch(()=>{});await shot('4-ready');
  /* 7 · Inbetriebnahme */
  await pg.click('#pu-com');await pg.waitForTimeout(500);const v4=await view();await shot('5-in-use');
  ok(v4.st==='in-use'&&v4.tag==='U','Inbetriebnahme: Status IN GEBRAUCH, Statusschild umgestellt');
  ok(await pg.evaluate(()=>/IN GEBRAUCH/.test(document.querySelector('#card .cbd').textContent)||/In Gebrauch/.test(document.querySelector('#card .cbd').textContent)),'Panel zeigt «In Gebrauch»');
  ok(await pg.evaluate(()=>!/[àèìòù]|Controlla|Conforme\b/.test(document.querySelector('#card').textContent)),'Panel ohne italienischen Text');
  ok(P.errs.length===0,'keine Seitenfehler '+JSON.stringify(P.errs));
 }catch(e){console.log('FAIL exception',String(e).slice(0,400));bad++;await shot('failure')}finally{await P.close()}
 console.log('screenshots:',shots.join(' '));console.log(bad?'FEHLER '+bad:'TUTTO OK');process.exit(bad?1:0)})();

/* E2E (Chromium, echte Eingaben): Kolleginnen und Kollegen im Betrieb.   flock /home/bio-dev/bio-release/browser.lock node sim/test/e2e/crew.js
   Ablauf wie ein Mensch: geführte Produktion starten, PSA am Spind (E + Klick), zu Fuss zu HY1 (Stock 2, W + Maus entlang der
   Wegpunkte des Spielplaners, nur gelesen), Statusschild → Anlagen-Panel, jeden Punkt «Prüfen» → «Konform», Visum klicken.
   Dann beobachten (nur lesen): eine Kollegin/ein Kollege kommt zur Zweitkontrolle von HY1; danach bereiten zwei Kollegen R1–R3 vor;
   die Funkanfrage «… vorbereitet. Kannst du … das zweite Visum setzen?» erscheint und wird mit einem echten Klick auf «Jetzt» angenommen.
   Zeitraffer nur über die Geschwindigkeitstasten des Spiels (echter Klick). Debug-API (SIMDBG/CREWDBG/PLANTDBG) wird nur GELESEN.
   Screenshots: /home/bio-dev/bio-release/screenshots/crew-*.png */
const {boot}=require('./play.js');
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{const P=await boot({w:900,h:600}),pg=P.page,say=P.say;const shots=[];const shot=async n=>{try{shots.push(await P.shot('crew-'+n))}catch(e){say('shot failed',n)}};
 const faceTo=async(x,z)=>{const a=await pg.evaluate(([x,z])=>{const p=SIMDBG.PL;return Math.atan2(-(x-p.x),-(z-p.z))},[x,z]);await P.faceTo(a,.08)};
 const faceHs=async hid=>{const q=await pg.evaluate(h=>{const q=SIMDBG.HSI[h];return [q.x,q.z]},hid);await faceTo(q[0],q[1])};
 const crew=()=>pg.evaluate(()=>{const S=CREWDBG.crewS();if(!S)return null;return {ops:Object.values(S.ops).map(o=>({id:o.id,st:o.st,mv:o.mv,task:o.task,x:+o.x.toFixed(2),z:+o.z.toFixed(2),fl:o.fl,cur:o.cur&&o.cur.at})),msgs:S.msgs.map(m=>({id:m.id,from:m.from,kind:m.kind,st:m.st,de:m.de,ref:m.ref}))}});
 const npcPos=()=>pg.evaluate(()=>Object.fromEntries(['op2','op3','op4','sl'].filter(k=>SIMDBG.NPC[k]).map(k=>[k,{x:SIMDBG.NPC[k].x,z:SIMDBG.NPC[k].z,fl:SIMDBG.NPC[k].fl}])));
 const speed=async v=>{const b=await pg.$('#spd button[data-sp="'+v+'"]');if(b&&await b.isVisible()){await b.click();return true}return false};
 try{await P.cards();
  ok(await pg.evaluate(()=>!!window.CREWDBG&&!!CREWDBG.crewS()&&['op2','op3','op4','sl'].every(k=>!!SIMDBG.NPC[k])),'Schicht gestartet: vier Kolleginnen/Kollegen im Betrieb (OP2, OP3, OP4, SL1)');
  const p0=await npcPos();
  /* 1 · PSA am Spind */
  await faceHs('ppe');await pg.keyboard.press('KeyE');await pg.waitForFunction('!document.querySelector("#card").hidden',null,{timeout:120000});
  const pb=await pg.$$('#card .cft button');await pb[0].click();await pg.waitForTimeout(400);const pb2=await pg.$$('#card .cft button');await pb2[pb2.length-1].click();
  ok(await pg.evaluate(()=>['tuta','scarpe','casco','occhiali'].every(k=>SIMDBG.FLD.ppe[k])),'Basis-PSA per Klick angezogen');
  /* 2 · zu Fuss zu HY1 (Stock 2) */
  const sp=await pg.evaluate(()=>{const s=hsSpot(SIMDBG.HSI['tag:HY1']);return {x:s.x,z:s.z,fl:s.fl}});say('Ziel',JSON.stringify(sp));
  const w=await P.walkTo(sp,{tol:.6,legSec:40});ok(w.ok,'zu Fuss zum Statusschild von HY1 ('+(w.why||'ok')+')');await P.cards();
  /* 3 · Panel, alle Punkte in einem Besuch, Visum */
  await faceHs('tag:HY1');await P.wait(.5);await pg.keyboard.press('KeyE');
  await pg.waitForFunction(()=>{const c=document.querySelector('#card');return !!c&&!c.hidden&&!!c.querySelector('.cbox.pu')},null,{timeout:60000}).catch(()=>{});
  for(let i=0;i<30;i++){const b=await pg.$('#card [data-pk]');if(!b)break;await b.click();await pg.waitForSelector('#pu-ok',{timeout:30000});await pg.click('#pu-ok');await pg.waitForTimeout(250)}
  await pg.click('#pu-sign');await pg.waitForTimeout(500);
  const rec=await pg.evaluate(()=>{const v=PLANTDBG.eqView('HY1');return v.record&&{id:v.record.id,st:v.record.status}});ok(rec&&rec.st==='awaiting-v2','HY1: Visum gesetzt, wartet auf die Zweitkontrolle ('+JSON.stringify(rec)+')');
  await shot('1-hy1-signed');await pg.keyboard.press('Escape');await P.cards();
  /* 4 · eine Kollegin/ein Kollege kommt zur Zweitkontrolle (Spielzeit, nur beobachten) */
  let ver=null,seenWalk=false,seenWork=null;
  for(let i=0;i<1500&&!ver;i++){await pg.waitForTimeout(600);const c=await crew();const o=c&&c.ops.find(q=>q.st==='task');if(o&&o.mv)seenWalk=true;if(o&&!o.mv&&o.cur==='HY1'&&!seenWork){seenWork=o.id;await faceTo(o.x,o.z);await shot('2-colleague-verifies-hy1')}
   ver=await pg.evaluate(id=>{const r=PLANTDBG.eqView('HY1');return r.record&&r.record.status==='verified'?r.verification&&{by:r.verification.by,ins:r.verification.inspected.length}:null},rec&&rec.id)}
  ok(seenWalk&&!!seenWork,'eine Person ist zu HY1 gegangen und hat dort geprüft ('+seenWork+')');
  ok(ver&&ver.by!=='OP1'&&ver.ins>=10,'Zweitkontrolle von '+(ver&&ver.by)+' nach Ansicht aller Punkte ('+(ver&&ver.ins)+')');
  /* 5 · zwei Kollegen bereiten R1–R3 vor; Zeitraffer über die Geschwindigkeitstaste */
  await speed(5);let working=new Set(),moved=new Set(),req=null,shot3=false;
  for(let i=0;i<3000&&!req;i++){await pg.waitForTimeout(600);await P.cards();const c=await crew(),pos=await npcPos();if(!c)continue;
   for(const k in pos){const a=p0[k],b=pos[k];if(a&&(Math.hypot(a.x-b.x,a.z-b.z)>3||a.fl!==b.fl))moved.add(k)}
   for(const o of c.ops)if(o.st==='task'&&!o.mv&&['R1','R2','R3'].includes(o.cur))working.add(o.id+'@'+o.cur);
   if(!shot3&&new Set([...working].map(s=>s.split('@')[0])).size>=2){shot3=true;const o=c.ops.find(q=>q.st==='task'&&!q.mv&&['R1','R2','R3'].includes(q.cur));if(o){await faceTo(o.x,o.z);await shot('3-two-colleagues-prepare')}}
   req=await pg.evaluate(()=>{const b=document.querySelector('#crewr.on [data-cr="now"],#crewq:not([hidden]) [data-cr="now"]');if(!b)return null;const m=CREWDBG.crewS().msgs.find(x=>x.id===b.dataset.crid);return m&&m.kind==='verify'?{id:m.id,de:m.de,recs:m.ref.recs}:null})}
  const who=new Set([...working].map(s=>s.split('@')[0]));
  ok(who.size>=2,'mindestens zwei Kollegen arbeiten gleichzeitig an Rührkesseln: '+[...working].join(', '));
  ok(moved.size>=2,'Figuren haben sich durch das Werk bewegt: '+[...moved].join(', '));
  ok(!!req&&/vorbereitet\. Kannst du die Parameter kontrollieren und das zweite Visum setzen\?/.test(req.de),'Funkanfrage erhalten: «'+(req&&req.de)+'» ('+(req&&req.recs.join(' '))+')');
  await shot('4-request');
  /* 6 · Anfrage mit echtem Klick annehmen */
  if(req){const b=await pg.$('#crewr.on [data-cr="now"][data-crid="'+req.id+'"]')||await pg.$('#crewq [data-cr="now"][data-crid="'+req.id+'"]');await b.click();await pg.waitForTimeout(500);
   const st=await pg.evaluate(id=>{const m=CREWDBG.crewS().msgs.find(x=>x.id===id);return {st:m.st,todo:typeof gmTodoHS==='function'?Object.keys(gmTodoHS()).filter(k=>/^tag:R\d/.test(k)):[]}},req.id);
   ok(st.st==='accepted'&&st.todo.length>=1,'«Jetzt» angenommen: Anlagen als Aufgabe markiert ('+st.todo.join(', ')+')');await shot('5-accepted')}
  ok(await pg.evaluate(()=>!/[àèìòù]/.test((document.querySelector('#crewr')||{}).textContent||'')),'Funk ohne italienischen Text');
  ok(P.errs.length===0,'keine Seitenfehler '+JSON.stringify(P.errs));
 }catch(e){console.log('FAIL exception',String(e).slice(0,400));bad++;await shot('failure')}finally{await P.close()}
 console.log('screenshots:',shots.join(' '));console.log(bad?'FEHLER '+bad:'TUTTO OK');process.exit(bad?1:0)})();

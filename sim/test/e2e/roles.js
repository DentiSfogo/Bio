/* E2E (Chromium, echte Klicks): Rollen und Freischaltung.  node sim/test/e2e/roles.js
   Nur Zustand "Benutzer wählen" wird über localStorage vorbereitet; alle Aktionen sind echte Mausklicks. */
const {loadPlaywright,ARGS,ROOT}=require('../../../tools/qa/env.js'),{start}=require('../../../tools/qa/serve.js'),{LITE}=require('../../../tools/qa/probe.js');
const out=process.env.BIO_SHOTS||'/home/bio-dev/bio-release/screenshots';let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{const {chromium}=loadPlaywright(),s=await start(ROOT),b=await chromium.launch({headless:true,args:ARGS}),p=await b.newPage({viewport:{width:1000,height:700}});const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));p.on('dialog',d=>d.accept('2026'));
 try{await p.addInitScript(LITE);await p.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){localStorage.clear();localStorage.setItem('bio-user-v1','OP1');sessionStorage.setItem('seeded','1')}}catch(e){}});await p.goto(s.url);await p.waitForFunction('!!window.SIMDBG&&!document.querySelector("#load")',null,{timeout:180000});
  const txt=()=>p.evaluate(()=>(document.querySelector('#card')||{innerText:''}).innerText);
  await p.click('#gt-go',{timeout:60000});await p.waitForSelector('#card:not([hidden]) .pg-why',{timeout:30000});
  let t=await txt();ok(/Noch nicht freigeschaltet/.test(t)&&/Grundausbildung nicht bestätigt/.test(t),'frischer Operator: Start verweigert mit Begründung');
  ok(await p.evaluate(()=>!SIMDBG.GM.started),'Spiel nicht gestartet');await p.screenshot({path:out+'/roles-01-denied.png',timeout:120000});
  await p.click('#card button:has-text("Mein Training öffnen")');await p.waitForSelector('.pg-mod');
  ok(await p.evaluate(()=>[...document.querySelectorAll('.pg-act button')].filter(b=>/Geführte Übung/.test(b.innerText)).every(b=>b.disabled)),'alle Startknöpfe gesperrt');
  await p.screenshot({path:out+'/roles-02-operator-locked.png',timeout:120000});
  /* Trainer wechseln, bestätigen */
  await p.selectOption('#pg-user','TR1');await p.waitForSelector('.pg-tabs',{timeout:30000});
  const n=await p.locator('[data-pgc]').count();ok(n>0,'Trainer sieht Bestätigungsknöpfe ('+n+')');
  for(let i=0;i<40;i++){const l=p.locator('article:has-text("Neuer Operator") [data-pgc]').first();if(!(await l.count()))break;await l.click();await p.waitForTimeout(250)}
  await p.screenshot({path:out+'/roles-03-instructor.png',timeout:120000});
  await p.selectOption('#pg-user','OP1');await p.waitForFunction("document.querySelector('.pg-role')&&document.querySelector('.pg-role').innerText==='Operator'&&document.querySelector('.pg-steps')");
  const st=await p.evaluate(()=>[...document.querySelectorAll('.pg-mod header .pg-chip')].map(e=>e.innerText));
  ok(st[0]==='Freigeschaltet'&&st[1]==='Gesperrt'&&st[2]==='Gesperrt','nach Bestätigung: Modul 1 frei, Folgemodule gesperrt ('+st.join(', ')+')');
  ok(await p.evaluate(()=>{const b=[...document.querySelectorAll('.pg-act button')].find(b=>/Geführte Übung/.test(b.innerText));return !b.disabled}),'Geführte Übung startbar');
  const exam=await p.evaluate(()=>[...document.querySelectorAll('.pg-mod')][0].querySelector('.pg-act .pg-ko').disabled);ok(exam,'Prüfung für Modul 1 noch gesperrt');
  await p.screenshot({path:out+'/roles-04-operator-unlocked.png',timeout:120000});
  await p.click('.pg-mod:first-of-type .pg-act .pg-pri');await p.waitForFunction('SIMDBG.GM.started&&SIMDBG.GM.pg&&!SIMDBG.GM.pg.preview',null,{timeout:120000});ok(true,'Operator-Lauf gestartet (kein Vorschau-Lauf)');
  /* Neuladen: Fortschritt bleibt */
  await p.reload();await p.waitForFunction('!!window.SIMDBG&&!document.querySelector("#load")',null,{timeout:180000});
  await p.click('#pg-open');await p.waitForSelector('.pg-mod');const st2=await p.evaluate(()=>[...document.querySelectorAll('.pg-mod header .pg-chip')][0].innerText);ok(st2==='Freigeschaltet','Freischaltung überlebt Neuladen');
  ok(errs.length===0,'keine Seitenfehler '+JSON.stringify(errs))
 }catch(e){console.log('FAIL exception',String(e).slice(0,300));bad++}finally{await b.close();await s.close()}
 console.log(bad?'FEHLER '+bad:'TUTTO OK');process.exit(bad?1:0)})();

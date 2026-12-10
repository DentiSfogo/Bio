/* E2E (Chromium): die LMRA-Karte geht nie verloren.   node sim/test/e2e/lmra.js
   Echte Eingaben: mit W/A/S/D und Maus in den Betrieb gehen (die Karte öffnet sich NICHT von selbst), E am LMRA-Pfosten öffnet sie,
   Escape schliesst sie ohne Antwort (sie kommt nicht von selbst zurück), erst die vier Punkte und «Stopp, ich frage» beantworten sie.
   (Seit dem Owner-P0 vom 2026-12-10; vorher öffnete sich die Karte beim Betreten und alle 15 s erneut.)
   Die Debug-API wird nur gelesen (CORPDBG.CP: Zähler und letzte Schliess-Spur). */
const {boot}=require('./play.js');
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{const P=await boot();
 try{
  const cardUp=()=>P.page.evaluate(()=>{const c=document.querySelector('#card');return !!c&&!c.hidden&&!!c.querySelector('.lm')});
  const waitCard=(m,ms)=>P.page.waitForFunction(()=>{const c=document.querySelector('#card');return !!c&&!c.hidden&&!!c.querySelector('.lm')},null,{timeout:ms||240000}).then(()=>true,()=>false);
  /* der Auftritt: aus der Garderobe zum Gang und in den Betrieb, nur mit Tasten und Maus. Die Karte öffnet sich NICHT von selbst (Owner-P0 2026-12-10) */
  const w=await P.walkTo({x:14.6,z:3.85,fl:0},{tol:.6}).catch(e=>({ok:false,why:String(e).slice(0,100)}));
  ok(w.ok!==false,'im Betrieb angekommen '+JSON.stringify(w));
  ok(await P.page.evaluate(()=>SIMDBG.roomOf(SIMDBG.PL)==='prod'&&(!CORPDBG.CP.lmra||CORPDBG.CP.lmraPend)),'im Betrieb, Prüfung offen');
  await P.wait(25);                                                  /* Spielzeit: früher kam die Karte nach 15 s wieder */
  ok(!(await cardUp()),'die LMRA-Karte öffnet sich nicht von selbst (25 s Spielzeit im Betrieb)');
  ok((await P.page.evaluate(()=>window.CORPDBG.CP.lmraBack))===0,'kein Wiederkehr-Zähler');
  /* E am Pfosten */
  const sp=await P.page.evaluate(()=>{const h=SIMDBG.HSI['lmra:door'],s=GTADBG.spot(h);return {x:s.x,z:s.z,fl:h.fl,hx:h.x,hz:h.z}});
  await P.walkTo({x:sp.x,z:sp.z,fl:sp.fl},{tol:.5});const s1=await P.st();await P.faceTo(Math.atan2(-(sp.hx-s1.x),-(sp.hz-s1.z)),.07);
  for(let k=0;k<4&&!(await cardUp());k++){await P.page.keyboard.press('KeyE');await P.page.waitForTimeout(500)}
  ok(await cardUp(),'E am Pfosten öffnet die LMRA-Karte');
  /* 1. Escape ohne Antwort: bleibt zu, bis der Spieler es selbst wieder tut */
  await P.page.keyboard.press('Escape');await P.page.waitForTimeout(400);
  ok(!(await cardUp()),'Escape schliesst die Karte');
  await P.wait(20);ok(!(await cardUp()),'unbeantwortet kommt die Karte nicht von selbst zurück (20 s Spielzeit)');
  /* 2. nochmals am Pfosten, beantworten: vier Punkte antippen, «Stopp, ich frage» (ohne PSA ist «Freie Bahn» gesperrt) */
  for(let k=0;k<4&&!(await cardUp());k++){await P.page.keyboard.press('KeyE');await P.page.waitForTimeout(500)}
  ok(await cardUp(),'E am Pfosten öffnet die Karte erneut');
  for(const b of await P.page.$$('#card .lmq'))await b.click();
  await P.page.click('#card [data-cb="1"]');await P.page.waitForTimeout(500);
  ok(!(await cardUp()),'beantwortet: die Karte schliesst');
  await P.wait(15);
  ok(!(await cardUp())&&!(await P.page.evaluate(()=>window.CORPDBG.CP.lmraPend)),'beantwortet: die Karte kommt nicht mehr zurück');
  ok(P.errs.length===0,'keine Seitenfehler '+JSON.stringify(P.errs));
 }catch(e){console.log('FAIL exception',String(e).slice(0,400));bad++;try{await P.shot('lmra-failure')}catch(x){}}
 finally{await P.close()}
 console.log(bad?'FEHLER '+bad:'TUTTO OK');process.exit(bad?1:0)})();

/* E2E (Chromium): die LMRA-Karte geht nie verloren.   node sim/test/e2e/lmra.js
   Echte Eingaben: mit W/A/S/D und Maus in den Betrieb gehen (Karte erscheint), mit Escape und mit dem × schliessen
   (ohne Antwort), die Karte muss von selbst zurückkommen; erst nach den vier Punkten und «Freie Bahn» bleibt sie weg.
   Die Debug-API wird nur gelesen (CORPDBG.CP: Zähler und letzte Schliess-Spur). */
const {boot}=require('./play.js');
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{const P=await boot();
 try{
  const cardUp=()=>P.page.evaluate(()=>{const c=document.querySelector('#card');return !!c&&!c.hidden&&!!c.querySelector('.lm')});
  const waitCard=(m,ms)=>P.page.waitForFunction(()=>{const c=document.querySelector('#card');return !!c&&!c.hidden&&!!c.querySelector('.lm')},null,{timeout:ms||240000}).then(()=>true,()=>false);
  /* der Auftritt: aus der Garderobe zum Gang und in den Betrieb, nur mit Tasten und Maus */
  await P.page.evaluate(()=>{window.CORPDBG.CP.lmraWait=4000});            /* nur die Wartezeit der Wiederkehr kürzen: Wanduhr */
  const w=await P.walkTo({x:14.6,z:3.85,fl:0},{tol:.6}).catch(e=>({ok:false,why:String(e).slice(0,100)}));
  ok(await waitCard(),'beim Betreten des Betriebs erscheint die LMRA-Karte ('+JSON.stringify(w)+')');
  /* 1. Escape ohne Antwort */
  await P.page.keyboard.press('Escape');await P.page.waitForTimeout(400);
  ok(!(await cardUp()),'Escape schliesst die Karte');
  ok(await waitCard(null,120000),'unbeantwortet kommt die LMRA-Karte nach Escape von selbst zurück');
  /* 2. × ohne Antwort */
  await P.page.click('#cx');await P.page.waitForTimeout(400);
  ok(!(await cardUp()),'× schliesst die Karte');
  ok(await waitCard(null,120000),'unbeantwortet kommt die LMRA-Karte nach × von selbst zurück');
  const back=await P.page.evaluate(()=>window.CORPDBG.CP.lmraBack);ok(back>=2,'Zähler der Wiederkehr: '+back);
  /* 3. beantworten: vier Punkte antippen, «Freie Bahn» */
  for(const b of await P.page.$$('#card .lmq'))await b.click();
  await P.page.click('#card [data-cb="1"]');await P.page.waitForTimeout(500);   /* «Stopp, ich frage»: ohne PSA ist «Freie Bahn» gesperrt */
  ok(!(await cardUp()),'beantwortet: die Karte schliesst');
  await P.page.waitForTimeout(12000);
  ok(!(await cardUp())&&!(await P.page.evaluate(()=>window.CORPDBG.CP.lmraPend)),'beantwortet: die Karte kommt nicht mehr zurück');
  ok(P.errs.length===0,'keine Seitenfehler '+JSON.stringify(P.errs));
 }catch(e){console.log('FAIL exception',String(e).slice(0,400));bad++;try{await P.shot('lmra-failure')}catch(x){}}
 finally{await P.close()}
 console.log(bad?'FEHLER '+bad:'TUTTO OK');process.exit(bad?1:0)})();

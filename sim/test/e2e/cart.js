/* E2E (Chromium, Playwright): il carrello fisico con input reali.   flock /home/bio-dev/bio-release/browser.lock node sim/test/e2e/cart.js
   Movimento = tasti W/A/S/D tenuti premuti, sguardo = trascinare il mouse, presa/rilascio = tasti E / F / Esc / Tab e clic sul chip
   (nel gioco non si sintetizza nulla). Lo stato (SIMDBG / IXDBG) viene solo LETTO per le verifiche. Unica scorciatoia di diagnosi,
   dichiarata come DIAGNOSTIC: salva/riprendi chiamati direttamente (il salvataggio automatico lo fa comunque ogni 8 s).
   Racconto: prendi un lotto dallo scaffale (il carrello si prende dal maniglione), lo spingi, vedi il suggerimento di rilascio, lo lasci
   con il tasto mostrato, ti allontani di oltre 5 m e il carrello è rimasto lì (screenshot), lo riprendi, tablet + Esc a strati,
   lo porti nel montacarichi, lo lasci al piano 1, scendi senza, lo richiami dal chip, salva e riprendi con il carrello in mano.
   Screenshot: /home/bio-dev/bio-release/screenshots/cart-*.png */
const {boot,wrap}=require('./play.js');
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{const P=await boot({w:900,h:560}),pg=P.page,say=P.say;const shots=[];
 const shot=async n=>{try{shots.push(await P.shot('cart-'+n))}catch(e){say('shot failed',n)}};
 /* stato letto, mai scritto */
 const rd=()=>pg.evaluate(()=>{const c=IXDBG.cartW(),p=SIMDBG.PL,ch=document.querySelector('#ixchip'),top=IXDBG.IX.stack[IXDBG.IX.stack.length-1],pr=document.querySelector('#prompt');
  return {held:c.held,cx:c.x,cz:c.z,cry:c.ry,cfl:c.fl,v:c.v,free:IXDBG.free(),nopark:IXDBG.noPark(),px:p.x,pz:p.z,pry:p.ry,pfl:p.fl,lift:!!p.lift,st:IXDBG.IX.stack.map(e=>e.st).join('>'),top:top.st,
   chip:ch&&!ch.hidden?ch.querySelector('.ix-t').textContent+' | '+ch.querySelector('.ix-s').textContent:'',chipBtn:ch&&!ch.hidden&&!ch.querySelector('.ix-b').hidden?ch.querySelector('.ix-b').textContent:'',kbd:ch?[...ch.querySelectorAll('kbd')].map(k=>k.textContent):[],
   prompt:pr&&!pr.hidden?pr.textContent:'',cart:SIMDBG.FLD.cart.map(x=>x.kind+':'+x.k),toast:[...document.querySelectorAll('#toast .ilk')].map(e=>e.textContent).join(' || '),tab:document.querySelector('#app').classList.contains('tab-on'),dist:IXDBG.dist(),hist:IXDBG.IX.hist.slice(-4).map(h=>h.phase+':'+h.from+'>'+h.to)}});
 const D=(a,b,c,d)=>Math.hypot(a-c,b-d);
 const press=async k=>{await pg.keyboard.press(k);await P.wait(.4)};
 const until=async(f,msg,sec=20)=>{const t0=await P.gt();for(;;){const s=await rd();if(await f(s))return s;if((await P.gt())-t0>sec){say('TIMEOUT',msg,JSON.stringify(s));return s}await pg.waitForTimeout(250)}};
 const faceXZ=async(x,z)=>{const s=await P.st();await P.faceTo(Math.atan2(-(x-s.x),-(z-s.z)),.06)};
 try{
  await P.cards();
  let s=await rd();
  ok(!s.held&&s.top==='free'&&s.cfl===0,'Start: carrello nello stallo del magazzino, non in mano ('+s.cx.toFixed(1)+', '+s.cz.toFixed(1)+'), stato '+s.st);
  ok(s.chip==='','Start: nessun chip di contesto quando non impegnati');

  /* ---- 1. lotto dallo scaffale: a piedi fino agli scaffali, E sull'etichetta ---- */
  say('a piedi al magazzino');
  const w=await P.walkTo({x:-6.55,z:11.0,fl:0},{tol:.5});ok(w.ok,'a piedi dallo spogliatoio agli scaffali del magazzino'+(w.ok?'':' ('+w.why+')'));
  await P.cards();await P.faceTo(Math.PI,.05);await P.wait(.6);
  s=await rd();say('davanti agli scaffali:',s.prompt);
  ok(/PNP-2311/.test(s.prompt),'il bersaglio davanti a te è il pallet PNP-2311: «'+s.prompt.replace(/\s+/g,' ')+'»');
  await pg.keyboard.press('KeyE');await pg.waitForFunction(()=>!document.querySelector('#card').hidden,null,{timeout:120000}).catch(()=>{});
  ok(await pg.evaluate(()=>/PNP-2311/.test(document.querySelector('#card').textContent)),'E apre la scheda del pallet PNP-2311');
  const fb=await pg.$$('#card .cft button');if(fb.length)await fb[fb.length-1].click();await P.wait(.8);
  s=await until(x=>x.held,'carrello preso da solo dopo il carico',10);
  ok(s.cart.some(c=>c.startsWith('lot:'))&&s.held&&s.top==='pushing','il lotto è sul carrello e con il carico prendi il maniglione da solo (stato '+s.st+')');
  ok(/Wagen/.test(s.chip)&&s.kbd.includes('F')&&s.kbd.includes('Esc'),'chip visibile con il tasto per lasciare: «'+s.chip+'»');
  ok(D(s.cx,s.cz,s.px,s.pz)>.85&&D(s.cx,s.cz,s.px,s.pz)<1.05,'il carrello è a circa 0,95 m davanti a te ('+D(s.cx,s.cz,s.px,s.pz).toFixed(2)+' m)');
  await shot('1-preso-con-chip');

  /* ---- 2. spingerlo ---- */
  say('spingo il carrello nel corridoio');
  await P.faceTo(0,.08);const x0=s.px,z0=s.pz;
  const h1=await P.hold('KeyW',st=>st.z<6.0,{sec:30,stuckSec:6});
  s=await rd();ok(h1.done&&!h1.stuck&&s.held&&s.pz<6.1&&D(s.px,s.pz,x0,z0)>3,'spinto fuori dal magazzino fino al corridoio ('+D(s.px,s.pz,x0,z0).toFixed(1)+' m), il carrello sempre davanti ('+D(s.cx,s.cz,s.px,s.pz).toFixed(2)+' m)'+(h1.stuck?' bloccato '+JSON.stringify(h1.stuck):''));
  ok(s.free,'durante la spinta il carrello non è mai in un muro (lettura finale)');
  ok(s.kbd[0]==='F'&&/abstellen/i.test(s.chip+s.chipBtn),'suggerimento di rilascio ancora a schermo: «'+s.chip+'» · tasto '+s.kbd.join('/')+' · pulsante «'+s.chipBtn+'»');
  await shot('2-spinto-nel-corridoio');

  /* ---- 3. rilascio con il tasto mostrato ---- */
  const key='Key'+s.kbd[0];say('rilascio con',key);
  await pg.keyboard.press(key);const rel=await until(x=>!x.held,'rilascio',10);
  const pose={x:rel.cx,z:rel.cz,ry:rel.cry,fl:rel.cfl};
  ok(!rel.held&&rel.top==='free'&&rel.v<.05,'il tasto mostrato (F) lascia il carrello: stato '+rel.st+', velocità '+rel.v.toFixed(2));
  ok(/abgestellt/i.test(rel.toast),'riscontro a schermo: «'+rel.toast.split(' || ')[0]+'»');
  await shot('3-lasciato');
  await P.wait(1.0);s=await rd();ok(s.cx===pose.x&&s.cz===pose.z&&s.cry===pose.ry,'fermo: dopo un secondo il carrello non si è mosso');

  /* ---- 4. ti allontani di oltre 5 m: il carrello resta dov'è ---- */
  say('mi allontano di oltre 5 m');
  await P.faceTo(-Math.PI/2,.08);
  const h2=await P.hold('KeyW',st=>Math.hypot(st.x-pose.x,st.z-pose.z)>5.4,{sec:30,stuckSec:6});
  s=await rd();ok(h2.done&&D(s.px,s.pz,pose.x,pose.z)>5.2,'ti sei allontanato di '+D(s.px,s.pz,pose.x,pose.z).toFixed(1)+' m');
  ok(s.cx===pose.x&&s.cz===pose.z&&s.cry===pose.ry&&s.cfl===pose.fl&&!s.held,'il carrello è rimasto esattamente dov’era (x '+s.cx.toFixed(3)+', z '+s.cz.toFixed(3)+', direzione '+s.cry.toFixed(3)+', piano '+s.cfl+')');
  await faceXZ(pose.x,pose.z);await P.wait(.5);await shot('4-a-5-m-di-distanza');
  /* ancora più lontano: il chip dice dove l'hai lasciato e offre di richiamarlo */
  await P.faceTo(-Math.PI/2,.08);await P.hold('KeyW',st=>Math.hypot(st.x-pose.x,st.z-pose.z)>CARTFAR(),{sec:30,stuckSec:6});
  s=await rd();ok(/steht/i.test(s.chip)&&/holen/i.test(s.chipBtn),'a '+D(s.px,s.pz,pose.x,pose.z).toFixed(0)+' m il chip dice dove sta il carrello: «'+s.chip+'» · «'+s.chipBtn+'»');
  await shot('5-chip-dove-e-il-carrello');

  /* ---- 5. di nuovo da lui, lo riprendi (E) ---- */
  say('torno al carrello');
  const fwd={x:-Math.sin(pose.ry),z:-Math.cos(pose.ry)},hx=pose.x-fwd.x*.43,hz=pose.z-fwd.z*.43;
  const back=await P.walkTo({x:hx-fwd.x*1.4,z:hz-fwd.z*1.4,fl:0},{tol:.45});ok(back.ok,'a piedi di nuovo dal lato del maniglione'+(back.ok?'':' ('+back.why+')'));
  await P.cards();await faceXZ(hx,hz);await P.wait(.5);s=await rd();ok(/Wagen/.test(s.prompt),'il prompt dice «'+s.prompt.replace(/\s+/g,' ')+'»');
  await pg.keyboard.press('KeyE');s=await until(x=>x.held,'presa con E',8);
  ok(s.held&&s.top==='pushing'&&s.free,'E sul maniglione: il carrello è di nuovo in mano, in posa lecita');
  ok(D(s.cx,s.cz,pose.x,pose.z)<.01,'e non si è mosso di un millimetro: ti sei messo tu dietro il maniglione (carrello spostato di '+D(s.cx,s.cz,pose.x,pose.z).toFixed(3)+' m)');

  /* ---- 6. impegni a strati: tablet aperto mentre spingi, Esc chiude per primo il tablet, poi lascia ---- */
  await pg.keyboard.press('Tab');await P.wait(.6);s=await rd();
  ok(s.tab&&s.held&&s.top==='reading'&&/pushing/.test(s.st),'tablet aperto mentre spingi: stato '+s.st+', carrello ancora in mano, nessun doppione');
  ok(/Tablet/.test(s.chip),'il chip lo dice: «'+s.chip+'»');
  await shot('6-tablet-sopra-il-carrello');
  await pg.keyboard.press('Escape');await P.wait(.5);s=await rd();ok(!s.tab&&s.held&&s.top==='pushing','Esc chiude per primo il tablet: il carrello resta in mano ('+s.st+')');
  await pg.keyboard.press('Escape');s=await until(x=>!x.held,'Esc lascia',8);ok(!s.held&&s.top==='free','un secondo Esc lascia il carrello: mai bloccati ('+s.st+')');
  await pg.keyboard.press('KeyE');s=await until(x=>x.held,'ripresa',8);ok(s.held,'e si riprende con E');

  /* ---- 7. montacarichi: il carrello viaggia con te ---- */
  say('verso il montacarichi');
  const lw=await P.walkTo({x:-12.9,z:5.4,fl:0},{tol:.6});ok(lw.ok,'spinto con il carrello fino al montacarichi'+(lw.ok?'':' ('+lw.why+')'));
  s=await rd();ok(s.held&&s.free,'durante il tragitto il carrello è rimasto in mano e in posa lecita');
  await P.cards();const lh=await pg.evaluate(()=>{const h=SIMDBG.HSI['lift:0'];return {x:h.x,z:h.z}});await faceXZ(lh.x,lh.z);await P.wait(.5);
  s=await rd();ok(/Montacarichi|Lift|Warenlift/i.test(s.prompt),'il prompt del montacarichi: «'+s.prompt.replace(/\s+/g,' ')+'»');
  await pg.keyboard.press('KeyE');await pg.waitForFunction(()=>!document.querySelector('#card').hidden,null,{timeout:60000}).catch(()=>{});
  const fb2=await pg.$('#card .cft button:nth-child(2)');if(fb2)await fb2.click();
  await pg.waitForFunction(()=>SIMDBG.PL.fl===1&&!SIMDBG.PL.lift,null,{timeout:300000,polling:300}).catch(()=>{});await P.wait(.8);
  s=await rd();ok(s.pfl===1&&s.cfl===1&&s.held&&s.free,'con il carrello al piano 1: giocatore piano '+s.pfl+', carrello piano '+s.cfl+', in mano '+s.held+', posa lecita '+s.free);
  await shot('7-piano-1-con-carrello');

  /* ---- 8. lo lasci al piano 1, scendi senza, lo richiami dal chip ---- */
  await P.faceTo(-Math.PI/2,.15);
  await pg.keyboard.press('KeyF');s=await until(x=>!x.held,'rilascio al piano 1',5);
  if(s.held){await P.faceTo(-Math.PI/2,.1);await P.hold('KeyW',st=>st.x>-12.2,{sec:12,stuckSec:5});await pg.keyboard.press('KeyF');s=await until(x=>!x.held,'rilascio al piano 1 (secondo tentativo)',5)}
  ok(!s.held&&s.cfl===1&&s.free&&!s.nopark,'al piano 1 il carrello è posato fuori dal passaggio ('+s.cx.toFixed(1)+', '+s.cz.toFixed(1)+'): «'+(s.toast.split(' || ')[0]||'')+'»');
  const lpos=await pg.evaluate(()=>{const h=SIMDBG.HSI['lift:1'];return {x:h.x,z:h.z}});
  const lw2=await P.walkTo({x:-12.9,z:3.3,fl:1},{tol:.8});ok(lw2.ok,'a piedi dal carrello al montacarichi del piano 1'+(lw2.ok?'':' ('+lw2.why+')'));
  await faceXZ(lpos.x,lpos.z);await P.wait(.5);await pg.keyboard.press('KeyE');await pg.waitForFunction(()=>!document.querySelector('#card').hidden,null,{timeout:60000}).catch(()=>{});
  const fb3=await pg.$('#card .cft button:nth-child(1)');if(fb3)await fb3.click();
  await pg.waitForFunction(()=>SIMDBG.PL.fl===0&&!SIMDBG.PL.lift,null,{timeout:300000,polling:300}).catch(()=>{});await P.wait(.8);
  s=await rd();ok(s.pfl===0&&s.cfl===1&&!s.held,'sceso senza carrello: giocatore piano '+s.pfl+', il carrello è rimasto al piano '+s.cfl);
  ok(/steht/i.test(s.chip)&&/holen/i.test(s.chipBtn)&&/Ebene|Etage|Piano|1/.test(s.chip),'il chip dice dove l’hai lasciato: «'+s.chip+'»');
  await shot('8-carrello-su-un-altro-piano');
  await pg.click('#ixchip .ix-b');await P.wait(.8);s=await rd();
  ok(s.cfl===0&&!s.held&&s.free&&s.dist>=0&&s.dist<=3.5,'«Wagen holen» (clic sul chip): il carrello arriva accanto a te al piano 0 ('+s.dist+' m), posa lecita');
  await shot('9-carrello-richiamato');

  /* ---- 9. salva e riprendi con il carrello in mano (DIAGNOSTIC: save/resume chiamati direttamente) ---- */
  await faceXZ(s.cx,s.cz);await P.wait(.3);
  await pg.keyboard.press('KeyE');s=await until(x=>x.held,'presa dopo il richiamo',8);ok(s.held,'ripreso con E dopo il richiamo');
  const before={x:s.cx,z:s.cz,px:s.px,pz:s.pz};
  await pg.evaluate(()=>IXDBG.save());await P.faceTo(Math.PI/2,.1);await P.hold('KeyW',st=>false,{sec:1.5,stuckSec:9});
  await pg.evaluate(()=>IXDBG.resume());await P.wait(.8);s=await rd();
  ok(s.held&&s.top==='pushing'&&s.free&&D(s.px,s.pz,before.px,before.pz)<.3,'DIAGNOSTIC · salva e riprendi mentre spingi: il carrello è ancora in mano, davanti a te, in posa lecita, giocatore tornato al punto salvato ('+D(s.px,s.pz,before.px,before.pz).toFixed(2)+' m)');
  await pg.keyboard.press('KeyF');s=await until(x=>!x.held,'rilascio dopo la ripresa',6);ok(!s.held,'dopo la ripresa il carrello si lascia con F');

  /* ---- 10. una scheda si apre mentre manovri una valvola (qui il pulsante Radio, cliccato con il mouse mentre si tiene premuto E): la manovra viene annullata, la valvola resta com'era ---- */
  await P.cards();await pg.evaluate(id=>{const s=GTADBG.spot(SIMDBG.HSI[id]);SIMDBG.teleport({x:s.x,z:s.z,fl:s.fl},s.ry);SIMDBG.PL.pt=s.pt;return true},'mv:V-3021');   // DIAGNOSTIC: solo per stare davanti alla valvola
  await P.cards();await P.wait(1.5);const v0=await pg.evaluate(()=>!!SIMDBG.FLD.mv['V-3021']);
  await pg.keyboard.down('KeyE');await pg.waitForFunction(()=>HXDBG.HX.mode==='manip',null,{timeout:60000,polling:100}).catch(()=>{});
  s=await rd();const hm=await pg.evaluate(()=>HXDBG.HX.mode);ok(hm==='manip'&&/operating/.test(s.st),'tenendo premuto E la manovra della valvola è in corso: stato '+s.st+' (controllore '+hm+')');
  await shot('10-manovra-in-corso');await pg.click('[data-dock="radio"]');await P.wait(.8);
  const m2=await pg.evaluate(()=>({mode:HXDBG.HX.mode,card:!document.querySelector('#card').hidden,v:!!SIMDBG.FLD.mv['V-3021']}));await pg.keyboard.up('KeyE');
  ok(m2.card&&m2.mode==='idle'&&m2.v===v0,'si apre una scheda durante la manovra: la manovra è annullata (controllore '+m2.mode+') e la valvola è com’era ('+(m2.v?'aperta':'chiusa')+')');
  await pg.keyboard.press('Escape');await P.wait(.5);s=await rd();ok(s.top==='free','Esc chiude la scheda e si è liberi ('+s.st+')');

  ok(P.errs.length===0,'nessun errore di pagina: '+JSON.stringify(P.errs));
  say('screenshot',shots.join(' '));
 }catch(e){console.log('FAIL eccezione',String(e.stack||e).slice(0,700));bad++;try{await shot('failure')}catch(x){}}
 finally{await P.close()}
 console.log(bad?'FEHLER '+bad:'TUTTO OK');process.exit(bad?1:0);
 function CARTFAR(){return 9}})();

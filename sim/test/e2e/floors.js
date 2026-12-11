/* E2E (Chromium): Treppen, Lastenaufzug, Türen und Ecken mit echten Eingaben.   node sim/test/e2e/floors.js
   Bewegung = gehaltene W/A/S/D-Tasten, Blick = Maus ziehen (Playwright-Tastatur und -Maus; im Spiel wird nichts synthetisiert).
   Die Debug-API wird gelesen (Position) und nur benutzt, um sich VOR ein Testobjekt zu stellen (teleport, wie in p0.js);
   jede geprüfte Bewegung selbst läuft über echte Eingaben. Gefordert: jede der 3 Treppen in beiden Richtungen, der
   Lastenaufzug mit schwerem Wagen (echte Karten), jede Tür und mehrere Ecken im Erdgeschoss, und nie länger als
   5 Sekunden Spielzeit ohne Positionsänderung bei gehaltener Taste, wo Platz zum Gehen ist.
   FLOORS_ONLY=stairs|lift|rooms|cycles wählt einen Teil. FLOORS_CYCLES=n (Standard 20): Treppe 1 n-mal hoch und wieder runter (Owner-Regression P0).  Screenshots: /home/bio-dev/bio-release/screenshots/floors-*.png */
const {boot,wrap}=require('./play.js');
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
const ONLY=process.env.FLOORS_ONLY||'',want=k=>!ONLY||ONLY===k;
/* Geometrie der drei Treppen (wie buildNav in world.js) */
const ST=[0,1,2].map(f=>{const dir=f%2?-1:1;return {f,dir,sx:-17.1+(f%2?1.25:0),za:-3.6*dir,zb:3.0*dir}});
const headingFor=dz=>dz>0?Math.PI:0;                    /* Blickrichtung ry für Gehen in +z (π) oder -z (0) */
(async()=>{const P=await boot({w:640,h:400}),pg=P.page,say=P.say;let shots=0;
 const stand=(x,z,fl)=>pg.evaluate(({x,z,fl})=>SIMDBG.teleport({x,z,fl}),{x,z,fl});
 const shot=async n=>{try{await P.shot('floors-'+n);shots++}catch(e){say('shot failed',n)}};
 const fmt=r=>r.stuck?' · FERTIG? nein, '+r.stuck.t+' s ohne Bewegung bei '+r.stuck.x+','+r.stuck.z+' Ebene '+r.stuck.fl:'';
 /* eine Treppenflucht klettern: Ebene f → f+1 (up) oder f+1 → f (dn), nur mit W */
 async function flight(S,up){const from=up?S.f:S.f+1,to=up?S.f+1:S.f,dz=up?S.dir:-S.dir;let mid=false;
  await P.faceTo(headingFor(dz),.12);
  const r=await P.hold('KeyW',async s=>{if(s.st!=null&&!mid&&s.ss>.4&&s.ss<.7){mid=true;await shot('stair'+(S.f+1)+'-'+(up?'up':'down')+'-mid')}return s.fl===to&&s.st==null},{sec:45,stuckSec:5});
  const e=r.end;ok(r.done&&e.fl===to,'Treppe '+(S.f+1)+' '+(up?'hoch':'runter')+': Ebene '+from+' → '+e.fl+' in '+r.t.toFixed(1)+' s Spielzeit'+fmt(r));
  ok(!r.stuck,'Treppe '+(S.f+1)+' '+(up?'hoch':'runter')+': nie länger als 5 s ohne Bewegung');
  if(r.done)await shot('stair'+(S.f+1)+'-'+(up?'top-landing':'bottom-landing'));return r}
 try{
  await P.cards();
  /* ------------------------------------------------------------------ Treppen: hoch 0→3, dann runter 3→0 */
  if(want('stairs')){
   say('Treppen hoch');
   const S0=ST[0];await stand(S0.sx,S0.za-S0.dir*.4,0);await P.cards();await shot('stair1-bottom-before');
   for(const S of ST){
    if(S.f>0){const w=await P.walkTo({x:S.sx,z:S.za-S.dir*.4,fl:S.f},{tol:.3});ok(w.ok,'Podest '+S.f+': von der Landung zum Einstieg der nächsten Treppe gelaufen'+(w.ok?'':' ('+w.why+')'))}
    await flight(S,true)}
   say('Treppen runter');
   for(const S of ST.slice().reverse()){
    const top={x:S.sx,z:S.zb+S.dir*.5,fl:S.f+1},cur=await P.st();
    if(!(cur.fl===top.fl&&Math.hypot(cur.x-top.x,cur.z-top.z)<.6)){const w=await P.walkTo(top,{tol:.3});ok(w.ok,'Podest '+(S.f+1)+': zum Einstieg der Treppe nach unten gelaufen'+(w.ok?'':' ('+w.why+')'))}
    await flight(S,false)}
  }
  /* ------------------------------------------------------------------ P0 Owner-Regression: n Zyklen Treppe 1 (EG ↔ 1. OG), nur mit FLOORS_ONLY=cycles */
  if(ONLY==='cycles'){const n=+(process.env.FLOORS_CYCLES||20),S=ST[0];let okN=0,worst=0,stuck=0;
   await stand(S.sx,S.za-S.dir*.4,0);await P.cards();
   for(let i=0;i<n;i++){const u=await flight(S,true);const top={x:S.sx,z:S.zb+S.dir*.5,fl:1},cur=await P.st();
    if(!(cur.fl===1&&Math.hypot(cur.x-top.x,cur.z-top.z)<.6)){const w=await P.walkTo(top,{tol:.3});if(!w.ok)say('cycle',i+1,'walk to top failed',w.why)}
    const d=await flight(S,false);const c=u.done&&d.done&&!u.stuck&&!d.stuck;if(c)okN++;if(u.stuck||d.stuck)stuck++;worst=Math.max(worst,u.t||0,d.t||0);
    say('cycle',i+1,'/',n,c?'ok':'FAIL','up',(u.t||0).toFixed(1)+'s','down',(d.t||0).toFixed(1)+'s');
    const b=await P.st();if(!(b.fl===0&&Math.hypot(b.x-S.sx,b.z-(S.za-S.dir*.4))<.8)){const w=await P.walkTo({x:S.sx,z:S.za-S.dir*.4,fl:0},{tol:.3});if(!w.ok)say('cycle',i+1,'walk back failed',w.why)}}
   ok(okN===n,'Treppe 1: '+okN+' / '+n+' Zyklen hoch+runter vollständig, '+stuck+' mit Stillstand > 5 s, längste Strecke '+worst.toFixed(1)+' s Spielzeit')}
  /* ------------------------------------------------------------------ Lastenaufzug mit schwerem Wagen */
  if(want('lift')){
   say('Lastenaufzug');
   const spot=id=>pg.evaluate(id=>{const s=GTADBG.spot(SIMDBG.HSI[id]);SIMDBG.teleport({x:s.x,z:s.z,fl:s.fl},s.ry);SIMDBG.PL.pt=s.pt;return s},id);
   await P.cards();await spot('lot:PNP-2311');await P.wait(1.5);
   await pg.keyboard.press('KeyE');await pg.waitForFunction(()=>!document.querySelector('#card').hidden,null,{timeout:120000}).catch(()=>{});
   const f=await pg.$$('#card .cft button');if(f.length)await f[f.length-1].click();await P.wait(.5);
   const heavy=await pg.evaluate(()=>SIMDBG.FLD.cart.some(c=>c.kind==='lot'));ok(heavy,'Wagen beladen: ein Lot liegt auf dem Wagen (echte Karte, echter Klick)');
   /* mit dem Wagen kommt man die Treppe nicht hoch: W vor die Treppe halten, Ebene bleibt */
   const S=ST[0];await stand(S.sx,S.za-S.dir*.4,0);await P.faceTo(headingFor(S.dir),.12);
   const r=await P.hold('KeyW',s=>s.fl!==0||s.st!=null,{sec:6,stuckSec:60,cards:true});
   ok((await P.st()).fl===0&&(await P.st()).st==null,'schwerer Wagen: die Treppe lässt sich nicht betreten (Ebene bleibt 0)');
   for(const target of[2,3,1,0]){
    await spot('lift:'+(await P.st()).fl);await P.wait(1);
    await pg.keyboard.press('KeyE');await pg.waitForFunction(()=>!document.querySelector('#card').hidden,null,{timeout:120000}).catch(()=>{});
    const b=await pg.$('#card .cft button:nth-child('+(target+1)+')');if(b)await b.click();
    await pg.waitForFunction(t=>SIMDBG.PL.fl===t&&!SIMDBG.PL.lift,target,{timeout:600000}).catch(()=>{});
    const s1=await P.st();ok(s1.fl===target&&!s1.lift,'Aufzug mit Wagen auf Ebene '+target+' gefahren (jetzt '+s1.fl+')');
    if(target===3||target===2)await shot('lift-arrival-'+target);
    /* aus der Kabine heraus: geradeaus gehen, nicht stecken bleiben */
    await P.faceTo(0,.15);const w=await P.hold('KeyW',st=>Math.hypot(st.x-s1.x,st.z-s1.z)>1.5,{sec:12,stuckSec:5});
    ok(w.done&&!w.stuck,'aus dem Aufzug auf Ebene '+target+' hinausgehen'+fmt(w))}
  }
  /* ------------------------------------------------------------------ Erdgeschoss: Türen und Ecken */
  if(want('rooms')){
   say('Räume');
   /* name: Start vor der Tür · Ziel in der Raummitte (Blick in +z=π / -z=0) · zwei Ecken · Ausgang */
   const R=[
    {n:'Labor',s:{x:0,z:6.2},dz:1,mid:{x:0,z:9.6},cor:[{x:2.6,z:12.0},{x:-2.0,z:8.0}],out:{x:0,z:6.4}},
    {n:'Garderobe',s:{x:14.6,z:6.9},dz:1,mid:{x:15.2,z:10.4},cor:[{x:16.9,z:12.1},{x:13.5,z:8.6}],out:{x:14.6,z:6.9}},
    {n:'Magazin',s:{x:-6.5,z:6.6},dz:1,mid:{x:-8,z:10.4},cor:[{x:-13.8,z:13.7},{x:-2.9,z:8.0}],out:{x:-6.5,z:6.6}},
    {n:'Leitwarte',s:{x:7.6,z:13.9},dz:-1,mid:{x:7.6,z:11.6},cor:[{x:4.8,z:12.0},{x:10.8,z:12.0}],out:{x:7.6,z:13.6}}];
   for(const r of R){
    await stand(r.s.x,r.s.z,0);await P.cards();
    await P.faceTo(headingFor(r.dz),.12);
    const a=await P.hold('KeyW',s=>Math.hypot(s.x-r.mid.x,s.z-r.mid.z)<.8,{sec:25,stuckSec:5,steer:async s=>{const d=wrap(Math.atan2(-(r.mid.x-s.x),-(r.mid.z-s.z))-s.ry);if(Math.abs(d)>.25)await P.turn(d)}});
    ok(a.done&&!a.stuck,r.n+': Tür/Eingang zu Fuss durchquert, Ziel '+r.mid.x+','+r.mid.z+' erreicht in '+a.t.toFixed(1)+' s'+fmt(a));
    for(const c of r.cor){
     const s0=await P.st();await P.faceTo(Math.atan2(-(c.x-s0.x),-(c.z-s0.z)),.12);
     await P.hold('KeyW',s=>Math.hypot(s.x-c.x,s.z-c.z)<.5,{sec:14,stuckSec:2.5});            /* gegen die Ecke laufen: hier darf Stillstand sein */
     const s1=await P.st();await P.faceTo(Math.atan2(-(r.mid.x-s1.x),-(r.mid.z-s1.z)),.12);
     const b=await P.hold('KeyW',s=>Math.hypot(s.x-s1.x,s.z-s1.z)>1.2,{sec:14,stuckSec:5});
     ok(b.done&&!b.stuck,r.n+': in Ecke '+c.x+','+c.z+' gelaufen und wieder heraus in '+b.t.toFixed(1)+' s'+fmt(b))}
    const s2=await P.st();await P.faceTo(Math.atan2(-(r.out.x-s2.x),-(r.out.z-s2.z)),.12);
    const o=await P.hold('KeyW',s=>Math.hypot(s.x-r.out.x,s.z-r.out.z)<.9,{sec:30,stuckSec:5,steer:async s=>{const d=wrap(Math.atan2(-(r.out.x-s.x),-(r.out.z-s.z))-s.ry);if(Math.abs(d)>.25)await P.turn(d)}});
    ok(o.done&&!o.stuck,r.n+': wieder hinaus durch die Tür in '+o.t.toFixed(1)+' s'+fmt(o))}
  }
  ok(P.errs.length===0,'keine Seitenfehler '+JSON.stringify(P.errs));
  ok(P.stuck.length===0,'keine Stillstände im Lauf: '+JSON.stringify(P.stuck));
 }catch(e){console.log('FAIL exception',String(e.stack||e).slice(0,600));bad++;try{await P.shot('floors-failure')}catch(x){}}
 finally{await P.close()}
 console.log(bad?'FEHLER '+bad:'TUTTO OK');process.exit(bad?1:0)})();

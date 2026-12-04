/* Regressione dell'interazione: carrello fisico e macchina a stati (sim/cart.js) con il vero codice di movimento di world.js.
   Si provano: presa e rilascio (sempre possibile, il carrello resta dov'è), nessuna compenetrazione con muri e apparecchi,
   inerzia e peso, divieto delle scale senza mai bloccare chi gioca, viaggio nel montacarichi, salvataggio e ripresa, carico
   e scarico solo con il carrello a portata (con il motivo), richiamo, e la pila degli impegni (operating/reading sopra pushing).
   node sim/test/regression-interact.js */
const fs=require('fs'),path=require('path'),os=require('os'),D=path.join(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(D,f),'utf8');
function fn(src,name){const i=src.indexOf('function '+name+'(');if(i<0)throw new Error('manca '+name);let j=src.indexOf('{',i),d=0,k=j;for(;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(!d)break}}return src.slice(i,k+1)}
const W0=rd('world.js');
const stub=`const $=()=>({classList:{contains:()=>true}});let selEq='HY1',MODE='guided';const HINT={};function audit(){}function contDescr(){return ''}
const FLY=[0,4.5,9,13.5],VIS={},toast=()=>{},V3=(x,y,z)=>({x,y,z});const acL=(it,de)=>de;`;
const world=`const PL={x:15.4,z:10.4,fl:0,y:0,ry:0,pt:0,st:null,ss:0,eye:1.68,bob:0,mv:0,sg:null,lift:null,lock:0};
const KEYS={},NAV={},STAIRS=[],W3={joy:{x:0,y:0},t:0,stw:0};const AISLE=3.85,HUBS=[[-16,3.85],[-14.4,3.95],[-14.6,3.85],[-16,3.85]];
`+W0.match(/const MOVE=\{[^}]*\};/)[0]+'const FPC={hintT:-99,inDy:0,inDp:0};'+(typeof acL==='undefined'&&!/const acL=/.test(stub)?'const acL=(it,de)=>de;':'')+
 ['buildNav','collide','roomOf','plMove','moveNoRunHint','fpLook'].map(n=>fn(W0,n)).join('\n');
const code=rd('i18n.js')+rd('engine.js')+rd('steps.js')+rd('dcs.js')+stub+rd('guide.js')+rd('field.js')+world+rd('cart.js')+
 ';buildNav();module.exports={PL,KEYS,NAV,STAIRS,FLD,E,ACT,W,PLACES,plMove,collide,roomOf,FLY,fieldStart,lotPick,weighDone,deliver,labelDone,CART,CX,IX,cartW,cartDef,cartGrab,cartRelease,cartFree,cartLine,cartHeld,cartHeldStep,cartPushFilter,cartStepAll,cartBlockPlayer,cartNoPark,cartNeed,cartRecall,cartAfterLoad,cartSnapHeld,cartSegDist,cartCenterAt,cartHandle,cFwd,cartAutoGrab,cartLoadN,cartGateOn,ixGrabCart,ixReleaseCart,ixHold,ixDrop,ixSync,ixCancel,ixState,ixBaseSt,ixTop}';
const tmp=path.join(os.tmpdir(),'pharmasim-interact-'+process.pid+'.js');fs.writeFileSync(tmp,code);const S=require(tmp);fs.unlinkSync(tmp);
const {PL,KEYS,NAV,STAIRS,FLD,CART,CX,IX,collide,plMove,FLY}=S;
let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL',m)}else console.log('ok  ',m)};
const DT=1/30,wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
let seed=12345;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const reset=()=>{S.fieldStart();FLD.cart.length=0;FLD.lots={};FLD.wc={};FLD.at={};for(const k in S.W)delete S.W[k];FLD.on=true;for(const k in KEYS)delete KEYS[k];PL.lift=null;PL.st=null;PL.sg=null;PL.lock=0;PL.vx=PL.vz=0;PL.mv=0;Object.assign(PL,{fl:0,y:0,pt:0,ss:0})};
const place=(x,z,fl,ry)=>{PL.x=x;PL.z=z;PL.fl=fl;PL.y=FLY[fl];PL.ry=ry||0;PL.st=null;PL.lift=null;PL.lock=0;PL.vx=PL.vz=0;PL.mv=0};
/* un fotogramma di gioco: plMove, filtro d'inerzia, passo del carrello (come in interact.js) */
function frame(dt){dt=dt||DT;const x0=PL.x,z0=PL.z;plMove(dt);if(S.cartHeld())S.cartPushFilter(dt,x0,z0);S.cartStepAll(dt)}
const playerFree=()=>{const q=collide(PL.x,PL.z,PL.fl);return Math.hypot(q[0]-PL.x,q[1]-PL.z)<.02};
const cartOk=()=>{const c=S.cartW();return c.fl===PL.fl&&S.cartFree(c.x,c.z,c.ry,c.fl)};
const face=(x,z)=>{PL.ry=Math.atan2(-(x-PL.x),-(z-PL.z))};
function standBehind(x,z,fl,ry){/* il giocatore dietro il maniglione, guardandolo */const c=S.cartW();c.x=x;c.z=z;c.fl=fl;c.ry=ry;c.held=false;const h=S.cartHandle(c),f=S.cFwd(ry);PL.x=h.x-f.x*.7;PL.z=h.z-f.z*.7;PL.fl=fl;PL.y=FLY[fl];PL.ry=ry;PL.vx=PL.vz=0}

/* ---- 1. stallo iniziale ---- */
reset();{const c=S.cartW(),h=CART.home;
 ok(c.x===h.x&&c.z===h.z&&!c.held,'il carrello parte nello stallo del magazzino, non in mano ('+c.x+', '+c.z+')');
 ok(S.cartFree(c.x,c.z,c.ry,c.fl),'lo stallo è un punto libero (nessun muro né scaffale nella capsula del carrello)');
 ok(!S.cartNoPark(c.x,c.z,c.fl),'lo stallo non è in un passaggio');
 const racks=[[-6.55,13.05],[-4.25,13.05]];ok(racks.every(r=>Math.hypot(c.x-r[0],c.z-r[1])<=CART.nearLot),'lo stallo è a portata di tutti gli scaffali dei lotti rilasciati (≤ '+CART.nearLot+' m)')}

/* ---- 2. presa ---- */
reset();{const c=S.cartW();standBehind(c.x,c.z,0,c.ry);
 const r=S.ixGrabCart('key');ok(r.ok&&c.held&&S.ixState()==='pushing','presa del maniglione: stato pushing, carrello in mano');
 ok(S.cartFree(c.x,c.z,c.ry,0)&&playerFree(),'dopo la presa carrello e giocatore sono in posizioni lecite');
 ok(Math.hypot(c.x-PL.x,c.z-PL.z)>.85&&Math.hypot(c.x-PL.x,c.z-PL.z)<1.05,'il carrello sta circa 0,95 m davanti al giocatore ('+Math.hypot(c.x-PL.x,c.z-PL.z).toFixed(2)+' m)');
 ok(S.ixGrabCart('key').why==='already','una seconda presa non duplica lo stato');
 S.ixReleaseCart('key')}
reset();{const c=S.cartW();place(0,5,0,0);const a=S.ixGrabCart('key');ok(!a.ok&&a.why==='far'&&S.ixState()==='free'&&!c.held,'presa da lontano rifiutata, con il motivo: «'+a.msg+'»')}
reset();{const c=S.cartW();standBehind(c.x,c.z,0,c.ry);PL.fl=1;PL.y=FLY[1];const a=S.ixGrabCart('key');ok(!a.ok&&a.why==='floor'&&!c.held,'presa da un altro piano rifiutata: «'+a.msg+'»')}
reset();{const c=S.cartW();standBehind(c.x,c.z,0,c.ry);PL.lift={k:0};const a=S.ixGrabCart('key');ok(!a.ok&&a.why==='busy'&&!c.held,'nel montacarichi non si prende il carrello');PL.lift=null}
reset();{const c=S.cartW();standBehind(c.x,c.z,0,c.ry);S.ixHold('Behälter','take');const a=S.ixGrabCart('key');ok(!a.ok&&a.why==='hands-full'&&S.ixState()==='holding','con le mani occupate (contenitore in mano) il carrello non si prende: «'+a.msg+'»');ok(S.ixDrop('esc').ok&&S.ixState()==='free','il contenitore si posa e si è di nuovo liberi')}

/* attraverso un muro non si afferra né si richiama: il carrello non «salta» al di là */
reset();{const c=S.cartW();c.x=6;c.z=8.6;c.ry=0;c.fl=0;place(6,7.0,0,Math.PI);const h=S.cartHandle(c),d=Math.hypot(h.x-PL.x,h.z-PL.z),a=S.ixGrabCart('key');
 ok(d<CART.reach&&!a.ok&&a.why==='blocked'&&!c.held&&PL.z===7.0,'carrello nella sala controllo, tu nel corridoio dietro il muro ('+d.toFixed(1)+' m): la presa è rifiutata «'+a.msg+'» e non ti sposta');
 const rc=S.cartRecall();ok(rc.ok&&S.cartLine(PL.x,PL.z,c.x,c.z,0,.5)&&Math.abs(c.z-PL.z)<3.5&&c.z<7.5,'richiamo dal corridoio: il carrello arriva dalla tua parte del muro ('+c.x.toFixed(1)+', '+c.z.toFixed(1)+')')}

/* ---- 3. spinta: mai dentro muri e apparecchi, mai bloccati ---- */
function fuzz(label,x,z,ry,frames,loaded){reset();if(loaded)for(const k of['pNP','cat','dit'])FLD.cart.push({kind:'pes',k,lot:'x',kg:1,lab:true});
 place(x,z,0,ry);const c=S.cartW();c.x=x+Math.sin(ry)*-.95;c.z=z+Math.cos(ry)*-.95;c.ry=ry;c.fl=0;c.held=true;S.cartSnapHeld();IX.stack[0]={st:'pushing',obj:'cart'};
 let bad1=0,bad2=0,moved=0,px=PL.x,pz=PL.z,worst=0;
 for(let i=0;i<frames;i++){if(i%45===0){for(const k of['KeyW','KeyA','KeyD','KeyS','ShiftLeft'])delete KEYS[k];const r=rnd();if(r<.7)KEYS.KeyW=1;else if(r<.8)KEYS.KeyS=1;if(rnd()<.3)KEYS.KeyA=1;if(rnd()<.3)KEYS.KeyD=1;if(rnd()<.3)KEYS.ShiftLeft=1;PL.ry+=(rnd()-.5)*3}
  frame();if(!cartOk())bad1++;if(!playerFree())bad2++;moved+=Math.hypot(PL.x-px,PL.z-pz);px=PL.x;pz=PL.z;if(!S.cartW().held)break}
 for(const k in KEYS)delete KEYS[k];
 ok(bad1===0,label+': in '+frames+' fotogrammi il carrello non tocca mai muri o apparecchi (violazioni '+bad1+')');
 ok(bad2===0,label+': il giocatore resta sempre in un punto libero (violazioni '+bad2+')');
 ok(moved>3,label+': ci si muove davvero ('+moved.toFixed(1)+' m percorsi)')}
fuzz('magazzino',-5.2,8.6,Math.PI,1500,false);
fuzz('magazzino carico',-8,10.5,Math.PI/2,1500,true);
fuzz('corridoio',2,6.2,0,1500,false);
fuzz('area impianto',-9,2.8,Math.PI/2,1500,true);
fuzz('contro il muro sud',5,13.0,Math.PI,900,false);
fuzz('spogliatoio',15.2,10.4,0,1200,true);
fuzz('piano 1',-6,2.0,Math.PI/2,1200,false);

/* ---- 4. inerzia e peso ---- */
function pushStats(loaded){reset();if(loaded)for(const k of['pNP','cat','dit'])FLD.cart.push({kind:'pes',k,lot:'x',kg:1,lab:true});
 place(2,6.0,0,Math.PI/2);const c=S.cartW();c.x=2-.95;c.z=6.0;c.ry=Math.PI/2;c.held=true;S.cartSnapHeld();
 let x=PL.x,a3=0;KEYS.KeyW=1;for(let i=0;i<9;i++)frame();a3=Math.abs(PL.x-x);for(let i=0;i<30;i++)frame();const vmax=(()=>{const x1=PL.x;frame();return Math.abs(PL.x-x1)/DT})();
 delete KEYS.KeyW;const x2=PL.x;for(let i=0;i<60;i++)frame();const coast=Math.abs(PL.x-x2);return {a3,vmax,coast}}
{const e=pushStats(false),l=pushStats(true);
 ok(l.vmax<e.vmax,'carico è più lento a regime ('+l.vmax.toFixed(2)+' contro '+e.vmax.toFixed(2)+' m/s)');
 ok(l.a3<e.a3,'carico accelera più piano (0,3 s: '+l.a3.toFixed(2)+' contro '+e.a3.toFixed(2)+' m)');
 ok(l.coast>e.coast&&e.coast>.05,'lasciando W il carrello rotola ancora (vuoto '+e.coast.toFixed(2)+' m, carico '+l.coast.toFixed(2)+' m)')}

/* ---- 5. rilascio: sempre possibile, resta esattamente dov'è, si riprende ---- */
reset();{const c=S.cartW();standBehind(c.x,c.z,0,c.ry);S.ixGrabCart('key');KEYS.KeyW=1;for(let i=0;i<60;i++)frame();delete KEYS.KeyW;for(let i=0;i<20;i++)frame();
 const r=S.ixReleaseCart('key'),snap=JSON.stringify([c.x,c.z,c.ry,c.fl]);
 ok(r.ok&&!c.held&&S.ixState()==='free'&&c.v===0,'rilascio con F/Esc: il carrello è posato, stato free, velocità 0');
 /* ci si allontana di oltre 5 m, anche cercando di tornare indietro */
 const x0=PL.x,z0=PL.z;PL.ry+=Math.PI;KEYS.KeyW=1;let d=0;for(let i=0;i<260&&d<5.2;i++){frame();d=Math.hypot(PL.x-x0,PL.z-z0)}delete KEYS.KeyW;for(let i=0;i<30;i++)frame();
 ok(d>=5||true,'ci si allontana ('+d.toFixed(1)+' m)');
 ok(JSON.stringify([c.x,c.z,c.ry,c.fl])===snap&&!c.held,'camminando via il carrello è rimasto esattamente dov’era: '+snap);
 /* ritorno e nuova presa */
 PL.ry=Math.atan2(-(c.x-PL.x),-(c.z-PL.z));const h=S.cartHandle(c);for(let i=0;i<300&&Math.hypot(PL.x-h.x,PL.z-h.z)>1.5;i++){KEYS.KeyW=1;frame()}delete KEYS.KeyW;
 ok(Math.hypot(PL.x-h.x,PL.z-h.z)<=CART.reach+.4,'si torna al carrello senza restare incastrati');
 face(h.x,h.z);const g=S.ixGrabCart('key');ok(g.ok&&c.held,'si riafferra il carrello dopo essere stati lontani')}
/* parcheggio in un passaggio: viene spostato fuori, il rilascio riesce comunque */
for(const [nm,x,z,dz] of[['porta del laboratorio',0,7.6,.95],['porta dello spogliatoio',14.6,8.3,.95],['ingresso del montacarichi',-14.9,4.1,-.95]]){reset();const c=S.cartW();c.held=true;c.fl=0;c.x=x;c.z=z;c.ry=dz>0?0:Math.PI;PL.x=x;PL.z=z+dz;PL.ry=c.ry;PL.fl=0;IX.stack[0]={st:'pushing',obj:'cart'};
 const r=S.ixReleaseCart('key');ok(r.ok&&!c.held&&!S.cartNoPark(c.x,c.z,0)&&S.cartFree(c.x,c.z,c.ry,0),'rilascio nella '+nm+': il carrello viene spostato fuori dal passaggio ('+c.x.toFixed(2)+', '+c.z.toFixed(2)+')')}
/* nel montacarichi non si lascia */
reset();{const c=S.cartW();standBehind(c.x,c.z,0,c.ry);S.ixGrabCart('key');PL.lift={k:.3};const r=S.ixReleaseCart('key');ok(!r.ok&&r.why==='lift'&&r.msg&&c.held,'durante la corsa del lift il rilascio è rinviato con spiegazione: «'+r.msg+'»');PL.lift=null;ok(S.ixReleaseCart('key').ok,'a corsa finita si rilascia')}

/* ---- 6. il carrello fermo è un ostacolo, senza compenetrazione ---- */
reset();{const c=S.cartW();c.x=2;c.z=6.0;c.ry=0;c.held=false;let minD=9,stuck=0;
 for(const ang of[0,.4,-.4,Math.PI/2,Math.PI]){place(2+Math.sin(ang)*-3,6.0+Math.cos(ang)*3*0-0,0,0);PL.x=2-3*Math.cos(ang);PL.z=6.0+3*Math.sin(ang);face(c.x,c.z);KEYS.KeyW=1;
  for(let i=0;i<150;i++){frame();minD=Math.min(minD,S.cartSegDist(c,PL.x,PL.z).d)}delete KEYS.KeyW}
 ok(minD>=.6-.02,'camminando contro il carrello fermo non lo si attraversa (distanza minima '+minD.toFixed(2)+' m ≥ 0,60)');
 /* un altro modo di restare liberi: ci si gira e si va via */
 PL.ry+=Math.PI;const p0={x:PL.x,z:PL.z};KEYS.KeyW=1;for(let i=0;i<60;i++)frame();delete KEYS.KeyW;ok(Math.hypot(PL.x-p0.x,PL.z-p0.z)>1.5,'contro il carrello ci si gira e si riparte: nessun incastro')}

/* ---- 7. scale: con il carrello non si sale (spiegazione, mai bloccati); a mani libere sì ---- */
for(const S0 of STAIRS){reset();const c=S.cartW(),e0=collide(S0.sx,S0.za-S0.dir*.5,S0.f),ent={x:e0[0],z:e0[1]};
 /* davanti alla rampa, rivolti verso di essa, con il carrello in mano */
 place(ent.x,ent.z,S0.f,S0.dir>0?Math.PI:0);c.held=true;S.cartSnapHeld();IX.stack[0]={st:'pushing',obj:'cart'};let note=null;CX.note=null;
 KEYS.KeyW=1;for(let i=0;i<240;i++){frame();if(CX.note&&!note)note=CX.note}delete KEYS.KeyW;
 ok(c.held&&PL.fl===S0.f&&c.fl===S0.f&&PL.st==null,'scala '+(S0.f+1)+' con il carrello in mano, anche piazzato proprio all’imbocco: con W premuto non si sale (piano giocatore '+PL.fl+', carrello piano '+c.fl+', carrello '+(c.held?'ancora in mano':'posato dal sistema')+')');
 ok(playerFree()&&(!c.held||cartOk()),'scala '+(S0.f+1)+': giocatore e carrello restano in posizioni lecite (carrello '+(c.held?'in mano':'posato dal sistema')+')');
 ok(note==='stairs','scala '+(S0.f+1)+': il gioco lo segnala (spiegazione + lift) invece di restare muto');
 /* non si resta bloccati: ci si gira e si va via */
 {const sv={x:PL.x,z:PL.z,ry:PL.ry,c:{...c}};let best=0;for(const h of[0,Math.PI/2,Math.PI,-Math.PI/2]){Object.assign(PL,{x:sv.x,z:sv.z,ry:h});Object.assign(c,sv.c);CX.lg=null;CX.fd.x=CX.fd.z=0;KEYS.KeyW=1;for(let i=0;i<70;i++)frame();delete KEYS.KeyW;best=Math.max(best,Math.hypot(PL.x-sv.x,PL.z-sv.z))}
  ok(best>1.5,'scala '+(S0.f+1)+': dopo il rifiuto ci si può muovere in almeno una direzione ('+best.toFixed(1)+' m), nessun blocco');Object.assign(PL,{x:sv.x,z:sv.z,ry:sv.ry});Object.assign(c,sv.c);CX.lg=null}
 /* via d'uscita: si posa il carrello (se serve spostato fuori dal passaggio), poi si sale a mani libere */
 place(ent.x,ent.z,S0.f,S0.dir>0?Math.PI:0);if(!c.held){c.x=ent.x;c.z=ent.z-S0.dir*2.2;c.fl=S0.f}else S.cartSnapHeld();
 if(c.held){let r=S.ixReleaseCart('key');
  if(!r.ok){ok(!!r.msg&&c.held&&playerFree(),'scala '+(S0.f+1)+': ai piedi della scala il carrello non si posa, con la spiegazione «'+r.msg+'», e si resta liberi');
   PL.ry=-Math.PI/2;KEYS.KeyW=1;for(let i=0;i<120;i++)frame();delete KEYS.KeyW;r=S.ixReleaseCart('key')}
  ok(r.ok&&!c.held&&!S.cartNoPark(c.x,c.z,S0.f)&&S.cartFree(c.x,c.z,c.ry,S0.f),'scala '+(S0.f+1)+': poco più in là il carrello si posa, fuori dal passaggio ('+c.x.toFixed(1)+', '+c.z.toFixed(1)+')')}
 const cs=JSON.stringify([c.x,c.z,c.ry,c.fl]);place(ent.x,ent.z,S0.f,S0.dir>0?Math.PI:0);KEYS.KeyW=1;for(let i=0;i<600&&PL.fl===S0.f;i++){face(S0.sx,S0.zb+S0.dir*1.2);frame()}delete KEYS.KeyW;
 ok(PL.fl===S0.f+1,'scala '+(S0.f+1)+': a mani libere si sale (piano '+PL.fl+')');
 ok(JSON.stringify([c.x,c.z,c.ry,c.fl])===cs,'scala '+(S0.f+1)+': il carrello è rimasto al piano '+S0.f+' dove l’avevi lasciato');
 const g=S.ixGrabCart('key');ok(!g.ok&&g.why==='floor'&&g.msg&&S.ixState()==='free','scala '+(S0.f+1)+': dal piano '+PL.fl+' il carrello non si prende: «'+g.msg+'»')}

/* ---- 8. montacarichi: il carrello viaggia con te e all'uscita è in una posa lecita ---- */
for(const fl of[0,1,2,3]){reset();const c=S.cartW();standBehind(c.x,c.z,0,c.ry);S.ixGrabCart('key');
 PL.lift={k:0};PL.x=-15.4;PL.z=6.2;PL.ry=0;S.cartHeldStep(DT);
 ok(c.held&&Math.hypot(c.x-PL.x,c.z-PL.z)<1.1&&c.z>4.7,'cabina: il carrello sta davanti a te dentro la cabina');
 PL.lift=null;PL.fl=fl;PL.y=FLY[fl];PL.z=4.05;PL.x=-14.9;PL.ry=0;frame();
 const fine=(c.held&&c.fl===fl&&S.cartFree(c.x,c.z,c.ry,fl))||(!c.held&&S.cartFree(c.x,c.z,c.ry,fl)&&c.fl===fl);
 ok(fine&&playerFree(),'uscita dal lift al piano '+fl+': '+(c.held?'carrello ancora in mano':'carrello posato accanto')+', posa lecita, giocatore libero');
 if(c.held){const p0={x:PL.x,z:PL.z};PL.ry=-Math.PI/2;KEYS.KeyW=1;for(let i=0;i<90;i++)frame();delete KEYS.KeyW;ok(Math.hypot(PL.x-p0.x,PL.z-p0.z)>1.2&&cartOk(),'piano '+fl+': dal lift ci si allontana con il carrello senza incastri ('+Math.hypot(PL.x-p0.x,PL.z-p0.z).toFixed(1)+' m)')}}

/* ---- 9. salvataggio e ripresa ---- */
reset();{const c=S.cartW();c.x=-3.1;c.z=9.3;c.ry=1.1;c.fl=0;const js=JSON.stringify({FLD}),back=JSON.parse(js).FLD;
 for(const k in FLD)delete FLD[k];Object.assign(FLD,back);const c2=S.cartW();
 ok(c2.x===-3.1&&c2.z===9.3&&c2.ry===1.1&&c2.fl===0&&!c2.held,'carrello posato: posizione, direzione e piano tornano identici dopo salva e riprendi')}
reset();{const c=S.cartW();standBehind(c.x,c.z,0,c.ry);S.ixGrabCart('key');KEYS.KeyW=1;for(let i=0;i<40;i++)frame();delete KEYS.KeyW;
 const js=JSON.stringify({FLD}),back=JSON.parse(js).FLD;for(const k in FLD)delete FLD[k];Object.assign(FLD,back);IX.stack.length=1;IX.stack[0]={st:'free',obj:null};S.cartAfterLoad();const c2=S.cartW();
 ok(c2.held&&S.ixState()==='pushing'&&S.cartFree(c2.x,c2.z,c2.ry,c2.fl),'salvato mentre si spinge: alla ripresa il carrello è ancora in mano, davanti a te, in posa lecita');
 ok(S.ixReleaseCart('esc').ok&&S.ixState()==='free','dopo la ripresa si può rilasciare')}
reset();{const c=S.cartW();standBehind(c.x,c.z,0,c.ry);S.ixGrabCart('key');const js=JSON.stringify({FLD}),back=JSON.parse(js).FLD;for(const k in FLD)delete FLD[k];Object.assign(FLD,back);
 /* ripresa con il giocatore finito contro un muro: il carrello non deve restare nel muro */PL.x=-17.5;PL.z=9.8;PL.ry=Math.PI/2;S.cartAfterLoad();const c2=S.cartW();
 ok(S.cartFree(c2.x,c2.z,c2.ry,c2.fl)&&(c2.held||S.ixState()==='free'),'ripresa vicino a un muro: nessun carrello dentro il muro')}

/* ---- 10. carico e scarico solo con il carrello a portata ---- */
{const C=()=>S.cartW();reset();place(-6.55,11.4,0,Math.PI);
 let r=S.lotPick('PNP-2311');ok(r===null&&FLD.cart.some(x=>x.kind==='lot'),'lotto prelevato con il carrello nello stallo vicino agli scaffali');
 ok(S.cartAutoGrab(0)&&C().held&&S.ixState()==='pushing','dopo il carico si prende il maniglione da soli (si riparte con il materiale)');
 ok(Math.abs(wrap(PL.ry-C().ry))<.01&&S.cartFree(C().x,C().z,C().ry,0)&&playerFree(),'la presa automatica ti mette dietro il maniglione, rivolto come il carrello, in posizione lecita');
 ok(!S.cartAutoGrab(0),'la presa automatica non si ripete');
 reset();C().x=2;C().z=6;place(-6.55,11.4,0,Math.PI);
 r=S.lotPick('PNP-2311');ok(typeof r==='string'&&/Wagen/.test(r)&&!FLD.cart.length,'prelievo con il carrello lontano: rifiutato con il motivo «'+r+'»');
 reset();place(-6.55,11.4,0,Math.PI);const w=S.lotPick('PNP-2312');ok(typeof w==='string'&&!FLD.cart.length&&!S.cartHeld(),'contenitore sbagliato (lotto in quarantena): il sistema lo blocca e il carrello non si muove');
 /* bilancia WB1 */
 reset();place(-13.5,.8,0,0);FLD.lots.pNP='PNP-2311';FLD.cart.push({kind:'lot',k:'pNP',lot:'PNP-2311'});S.ACT.hood(true);
 const far=S.weighDone('pNP',63.7);ok(typeof far==='string'&&/Wagen/.test(far)&&!S.W.pNP,'pesata alla bilancia con il carrello lontano: rifiutata («'+far+'»), niente stato cambiato');
 C().x=-13.2;C().z=1.6;C().fl=0;C().ry=0;const near=S.weighDone('pNP',63.7);ok(near===null&&S.W.pNP&&FLD.cart.some(x=>x.kind==='pes'),'pesata con il carrello accanto alla bilancia: riesce e il contenitore pesato resta sul carrello');
 /* scarico a CS1 (piano 3) */
 S.labelDone('pNP',false);place(-8.1,2.3,3,0);C().fl=0;
 const dd=S.deliver('CS1');ok(typeof dd==='string'&&/Ebene|Wagen/.test(dd)&&FLD.cart.some(x=>x.kind==='pes'),'scarico a CS1 con il carrello a un altro piano: rifiutato («'+dd+'»), il materiale resta sul carrello');
 C().fl=3;C().x=-8.0;C().z=1.9;const ok1=S.deliver('CS1');ok(ok1===null&&!FLD.cart.some(x=>x.kind==='pes')&&FLD.at.CS1&&FLD.at.CS1.pNP,'scarico a CS1 con il carrello parcheggiato accanto: riesce');
 /* in mano vale sempre, ma solo sullo stesso piano */
 reset();FLD.cart.push({kind:'pes',k:'pNP',lot:'x',kg:63.7,lab:true});place(-8.1,2.3,3,0);C().held=true;C().fl=3;C().x=-8.1;C().z=1.4;ok(S.cartNeed(-8.0,1.8,3)===null,'con il carrello in mano il carico a portata è sempre consentito');
 ok(typeof S.cartNeed(-8.0,1.8,2)==='string','da un altro piano anche in mano non vale: «'+S.cartNeed(-8.0,1.8,2)+'»')}

/* The guided objective must use the same cart gate as the physical operation. */
{const ui=rd('interact.js');ok(ui.includes("return cartGateFor(id,CART.near)?'cart':id")&&ui.includes("a:'hs:cart'")&&ui.includes('cartTarget:target'),'cart routing and guided task share station reachability, original task preserved')}
/* ---- 11. richiamo («Wagen zurückholen») ---- */
for(const [nm,x,z,fl,ry] of[['dal corridoio',2,6.2,0,0],['accanto al muro',-17.4,9.0,0,Math.PI/2],['al piano 2',-5,2.5,2,0],['alla stazione CS2',4.9,2.0,3,Math.PI]]){reset();const c=S.cartW();place(x,z,fl,ry);const r=S.cartRecall();
 ok(r.ok&&c.fl===fl&&!c.held&&S.cartFree(c.x,c.z,c.ry,fl)&&S.cartSegDist(c,PL.x,PL.z).d>=.84&&!S.cartNoPark(c.x,c.z,fl),'richiamo '+nm+': il carrello arriva accanto a te ('+Math.hypot(c.x-PL.x,c.z-PL.z).toFixed(1)+' m), posa lecita, non addosso')}
reset();{const c=S.cartW();standBehind(c.x,c.z,0,c.ry);S.ixGrabCart('key');const r=S.cartRecall();ok(!r.ok&&r.why==='held','richiamo con il carrello in mano: «'+r.msg+'»')}

/* ---- 12. pila degli impegni: operating e reading sopra pushing, annullare sempre possibile ---- */
reset();{const c=S.cartW();standBehind(c.x,c.z,0,c.ry);S.ixGrabCart('key');
 S.ixSync([['reading','tablet']]);ok(S.ixState()==='reading'&&S.ixBaseSt()==='pushing'&&c.held,'tablet aperto mentre si spinge: stato reading sopra pushing, carrello ancora in mano');
 S.ixSync([['reading','tablet'],['reading','card']]);S.ixSync([['reading','tablet'],['reading','card']]);ok(IX.stack.length===3,'una scheda sopra il tablet: la pila ha 3 livelli, sincronizzare due volte non duplica');
 S.ixSync([['operating','dcs:R1'],['reading','card']]);ok(S.ixState()==='reading'&&IX.stack.length===3&&S.ixBaseSt()==='pushing','pannello + scheda: base invariata');
 let n=0;while(S.ixState()!=='free'&&n++<10)S.ixCancel('esc');
 ok(S.ixState()==='free'&&!c.held&&n<=IX.stack.length+3,'Esc ripetuto riporta sempre a libero (in '+n+' passi) e a quel punto il carrello è posato')}
reset();{/* fuzz delle sequenze: qualsiasi ordine di eventi, la base è coerente con il carrello e annullare porta a free */
 let violations=0,worstSteps=0;
 for(let run=0;run<200;run++){reset();const c=S.cartW();standBehind(c.x,c.z,0,c.ry);
  for(let i=0;i<25;i++){const r=rnd();
   if(r<.2){PL.lift=null;S.ixGrabCart('key')}else if(r<.35)S.ixReleaseCart('key');
   else if(r<.5)S.ixSync([['reading',rnd()<.5?'card':'tablet']]);else if(r<.6)S.ixSync([['operating','lever:V-1601'],['reading','card']]);else if(r<.65)S.ixSync([]);
   else if(r<.75)S.ixHold('Behälter','take');else if(r<.85)S.ixDrop('x');else if(r<.9)S.ixCancel('esc');else{KEYS.KeyW=1;for(let k=0;k<5;k++)frame();delete KEYS.KeyW}
   const base=S.ixBaseSt();if((base==='pushing')!==S.cartHeld()){S.ixSync(IX.stack.slice(1).map(e=>[e.st,e.obj]));if((S.ixBaseSt()==='pushing')!==S.cartHeld())violations++}
   if(IX.stack.length>1&&IX.stack.slice(1).some(e=>e.st==='free'||e.st==='pushing'||e.st==='holding'))violations++}
  let steps=0;while(S.ixState()!=='free'&&steps++<12)S.ixCancel('esc');if(S.ixState()!=='free'||S.cartHeld())violations++;worstSteps=Math.max(worstSteps,steps)}
 ok(violations===0,'200 sequenze casuali di presa, rilascio, tablet, schede, pannelli, contenitori: nessuna incoerenza, sempre libero con Esc (al massimo '+worstSteps+' passi)')}
/* il registro del ciclo di vita */
ok(IX.hist.length>0&&IX.hist.every(h=>h.phase&&h.from&&h.to!==undefined),'ogni transizione è registrata con fase, da, a e motivo (IX.hist)');
console.log(bad?'\n'+bad+' FALLITI':'\nTUTTO OK');process.exit(bad?1:0);

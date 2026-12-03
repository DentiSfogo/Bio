/* ================= IL CARRELLO COME OGGETTO DEL MONDO + MACCHINA A STATI DELL'INTERAZIONE =================
   Logica pura (niente DOM, niente 3D): si prova in Node (sim/test/regression-interact.js).
   Prima il carrello non esisteva: veniva disegnato 0,95 m davanti alla telecamera finché c'era del materiale
   e non si poteva più lasciare. Ora è un'entità del mondo, salvata con la partita (FLD.cartw):
        { x, z, fl, ry, held, v, wr }     posizione, piano, direzione (il maniglione sta sul lato +z locale),
                                           in mano, velocità, rotazione delle ruote
   · si afferra dal maniglione (guardi + E), si spinge con inerzia (più pesante se carico), la direzione segue lo sguardo
     con ritardo, non entra nei muri né negli apparecchi (stessi dati di collisione di collide()),
   · si posa dove si vuole se il punto è lecito (non in porte, lift, scale) e resta esattamente lì,
   · nel montacarichi viaggia con te, sulle scale no (spiegazione + proposta del lift, mai bloccati),
   · carico e scarico (lotto dal pallet, WB1, CS1/CS2/R3, grezzo di Z1) solo con il carrello a portata,
   · se lo si perde: «Wagen zurückholen» lo porta accanto a te.
   La macchina a stati IX dice a ogni istante con che cosa sei impegnato: free | holding(oggetto) | pushing(carrello) |
   operating(apparecchio) | reading(documento). La base (free/holding/pushing) resta sotto, operating e reading si
   impilano sopra: aprire tablet o schede mentre spingi non perde e non duplica niente, e annullare è sempre possibile.
   Ciclo di vita: Discover → Approach → Engage → Manipulate → Complete/Cancel → Release → Recover (registrato in IX.hist). */
const CART={W:.6,L:.9,hOff:.43,arm:.52,AX:[-.15,0,.15],R:.3,wheelR:.07,
 home:{x:-5.2,z:10.0,fl:0,ry:0},   // stallo iniziale: magazzino, davanti agli scaffali dei lotti rilasciati
 reach:2.6,nearLot:4.0,near:3.6,far:8,
 spd:{empty:.8,full:.58},tau:{empty:.12,full:.3}};
const cartWrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
const cFwd=ry=>({x:-Math.sin(ry),z:-Math.cos(ry)});      // «avanti» del carrello e del giocatore (stessa convenzione di plMove)
const CX={from:null,pfrom:null,pto:null,pt:null,e:1,lg:null,fd:{x:0,z:0},note:null,stairs:0};  // transitori (non salvati): presa in corso, ultima posa valida, inerzia
function cartDef(){const h=CART.home;return {x:h.x,z:h.z,fl:h.fl,ry:h.ry,held:false,v:0,wr:0}}
function cartW(){const c=FLD.cartw;if(!c||typeof c.x!=='number'||typeof c.z!=='number'||!(c.fl>=0&&c.fl<=3)||typeof c.ry!=='number')FLD.cartw=cartDef();return FLD.cartw}
const cartLoadN=()=>FLD.cart.filter(c=>c.kind==='lot'||c.kind==='pes'||c.kind==='crude'||c.kind==='drumcat').length;
const cartLoadK=()=>Math.min(1,cartLoadN()/3);
const cartSpeedK=()=>CART.spd.empty+(CART.spd.full-CART.spd.empty)*cartLoadK();
const cartTau=()=>CART.tau.empty+(CART.tau.full-CART.tau.empty)*cartLoadK();
/* geometria: il maniglione è a 0,52 m davanti al giocatore, il centro del carrello 0,43 m oltre il maniglione */
function cartCenterAt(px,pz,pry,cry){const f=cFwd(pry),c=cFwd(cry);return {x:px+f.x*CART.arm+c.x*CART.hOff,z:pz+f.z*CART.arm+c.z*CART.hOff}}
function cartSamples(x,z,ry){const c=cFwd(ry);return CART.AX.map(s=>({x:x+c.x*s,z:z+c.z*s}))}
function cartHandle(c){const a=cFwd(c.ry);return {x:c.x-a.x*CART.hOff,z:c.z-a.z*CART.hOff}}
/* il carrello è una capsula (asse 0,3 m, raggio 0,3 m): libero se nessun campione tocca muri o apparecchi */
function cartFree(x,z,ry,fl){for(const s of cartSamples(x,z,ry)){const q=collide(s.x,s.z,fl);if(Math.hypot(q[0]-s.x,q[1]-s.z)>.012)return false}return true}
function cartSegDist(c,px,pz){const a=cFwd(c.ry),h=CART.AX[2],ax=c.x-a.x*h,az=c.z-a.z*h,bx=c.x+a.x*h,bz=c.z+a.z*h,vx=bx-ax,vz=bz-az,l=vx*vx+vz*vz,k=l?clamp(((px-ax)*vx+(pz-az)*vz)/l,0,1):0,qx=ax+vx*k,qz=az+vz*k;return {d:Math.hypot(px-qx,pz-qz),qx,qz}}
/* dove non si posa: porte, ingresso del montacarichi, piedi delle scale (vie di passaggio e di fuga) */
function cartNoPark(x,z,fl){const Z=[];if(fl===0){Z.push([0,7.6,1.5],[14.6,8.2,1.5])}Z.push([-14.9,4.15,1.7]);
 if(typeof STAIRS!=='undefined')for(const S of STAIRS){if(S.f===fl)Z.push([S.sx,S.za-S.dir*.6,1.5]);if(S.f+1===fl)Z.push([S.sx,S.zb+S.dir*.6,1.5])}
 for(const q of Z)if(Math.hypot(x-q[0],z-q[1])<q[2])return xL('Qui non si lascia il carrello: porte, montacarichi e scale restano libere.','Hier nicht abstellen: Türen, Lift und Treppen bleiben frei.');return null}
/* il tratto a→b è libero per chi cammina (nessun muro in mezzo)? gli ultimi «tail» metri vicino a b non contano */
function cartLine(ax,az,bx,bz,fl,tail){const d=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.ceil(d/.15));for(let i=0;i<=n;i++){const k=i/n;if(d*(1-k)<(tail||0))break;if(d*k<.35)continue;const x=ax+(bx-ax)*k,z=az+(bz-az)*k,q=collide(x,z,fl);if(Math.hypot(q[0]-x,q[1]-z)>.03)return false}return true}
/* posa lecita più vicina a (x,z): prova più direzioni; null se non c'è */
function cartFit(x,z,ry,fl,o){o=o||{};const hs=[ry,ry+Math.PI/2,ry-Math.PI/2,ry+Math.PI];
 for(let r=0;r<=(o.rmax||2.5);r+=.25){const n=r?16:1;for(let k=0;k<n;k++){const a=k*2*Math.PI/n,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
  for(const h of hs){if(!cartFree(px,pz,h,fl))continue;if(o.noPark&&cartNoPark(px,pz,fl))continue;
   if(o.avoid&&cartSegDist({x:px,z:pz,ry:h},o.avoid.x,o.avoid.z).d<(o.avoid.r||.8))continue;
   if(o.from&&!cartLine(o.from.x,o.from.z,px,pz,fl,.5))continue;return {x:px,z:pz,ry:h}}}}return null}

/* il carrello in mano batte contro la rampa di una scala? (le scale sono ostacoli: il rifiuto con spiegazione parte da qui) */
function cartAtStairs(x,z,fl){if(typeof STAIRS==='undefined')return false;for(const S of STAIRS){if(S.f!==fl&&S.f+1!==fl)continue;const z0=Math.min(S.za,S.zb),z1=Math.max(S.za,S.zb);if(x>S.sx-1.3&&x<S.sx+1.3&&z>z0-1.3&&z<z1+1.3)return true}return false}
/* il punto libero più vicino dove puoi stare con il carrello in mano senza toccare la scala (raggio fino a 3 m, senza muri in mezzo) */
function cartFitPlayer(ry,fl){for(let r=.25;r<=3;r+=.25)for(let k=0;k<16;k++){const a=k*Math.PI/8,x=PL.x+Math.cos(a)*r,z=PL.z+Math.sin(a)*r,c2=collide(x,z,fl);if(Math.hypot(c2[0]-x,c2[1]-z)>.012||cartAtStairs(x,z,fl))continue;
 if(!cartLine(PL.x,PL.z,x,z,fl,0))continue;for(const h of[ry,PL.ry]){const q=cartCenterAt(x,z,PL.ry,h);if(cartFree(q.x,q.z,h,fl))return {x,z,ry:h}}}return null}
/* ---------- in mano: un passo per fotogramma ---------- */
function cartSnapHeld(){const c=cartW(),q=cartCenterAt(PL.x,PL.z,PL.ry,c.ry);c.fl=PL.fl;c.x=q.x;c.z=q.z;CX.lg=null;CX.e=1;CX.from=null}
function cartHeldStep(dt){const c=cartW(),fl=PL.fl;c.fl=fl;
 if(PL.lift){/* in cabina il carrello sta davanti a te, senza collisioni */const q=cartCenterAt(PL.x,PL.z,PL.ry,PL.ry);c.x=q.x;c.z=q.z;c.ry=PL.ry;c.v=0;CX.lg=null;CX.e=1;return}
 const lk=cartLoadK(),mx=(2.6-1.1*lk)*Math.max(dt,0);let ry=c.ry+clamp(cartWrap(PL.ry-c.ry)*Math.min(1,dt*(6-2.5*lk)),-mx,mx);
 let q=cartCenterAt(PL.x,PL.z,PL.ry,ry);if(!cartFree(q.x,q.z,ry,fl)){ry=c.ry;q=cartCenterAt(PL.x,PL.z,PL.ry,ry)}   // una rotazione che entra in un muro si rifiuta
 /* il carrello non entra nei muri: se tocca, chi lo spinge viene riportato indietro (si scivola lungo il muro) */
 for(let it=0;it<5;it++){let wm=0,wx=0,wz=0;for(const s of cartSamples(q.x,q.z,ry)){const k=collide(s.x,s.z,fl),dx=k[0]-s.x,dz=k[1]-s.z,m=Math.hypot(dx,dz);if(m>wm){wm=m;wx=dx;wz=dz}}
  if(wm<.004)break;if(cartAtStairs(q.x,q.z,fl))CX.sHit=true;PL.x+=wx;PL.z+=wz;const k=collide(PL.x,PL.z,fl);PL.x=k[0];PL.z=k[1];q=cartCenterAt(PL.x,PL.z,PL.ry,ry)}
 if(!cartFree(q.x,q.z,ry,fl)){const lg=CX.lg;
  if(lg&&Math.hypot(lg.px-PL.x,lg.pz-PL.z)<1.2&&cartFree(lg.cx,lg.cz,lg.cry,fl)){PL.x=lg.px;PL.z=lg.pz;PL.vx=PL.vz=0;q={x:lg.cx,z:lg.cz};ry=lg.cry}
  else{/* ai piedi di una scala il giocatore viene riportato indietro (con il carrello non si sale); altrove il carrello viene posato accanto, così ciò che serve resta a portata */
   const pp=(cartAtStairs(PL.x,PL.z,fl)||cartAtStairs(q.x,q.z,fl))?cartFitPlayer(ry,fl):null;
   if(pp){PL.x=pp.x;PL.z=pp.z;PL.vx=PL.vz=0;ry=pp.ry;q=cartCenterAt(PL.x,PL.z,PL.ry,ry);CX.note='stairs'}
   else{const p=cartFit(q.x,q.z,ry,fl,{noPark:true,from:{x:PL.x,z:PL.z},avoid:{x:PL.x,z:PL.z,r:.8}});if(p){c.x=p.x;c.z=p.z;c.ry=p.ry}CX.note='rescue';cartDrop('rescue');return}}}
 const f=cFwd(ry),s=(q.x-c.x)*f.x+(q.z-c.z)*f.z,dd=Math.hypot(q.x-c.x,q.z-c.z);
 if(dt>0){c.v+=((dd/dt)-c.v)*Math.min(1,dt*8);c.wr+=s/CART.wheelR}
 if(CX.sHit){CX.stairs++;if(CX.stairs===10&&PL.mv>.15)CX.note='stairs'}else CX.stairs=0;CX.sHit=false;
 c.x=q.x;c.z=q.z;c.ry=ry;CX.lg={px:PL.x,pz:PL.z,cx:q.x,cz:q.z,cry:ry};
 if(CX.e<1){CX.e=Math.min(1,CX.e+dt/.3)}}
/* il carrello fermo è un ostacolo per chi cammina (capsula di raggio 0,3 + giocatore 0,3) */
function cartBlockPlayer(){const c=cartW();if(c.held||c.fl!==PL.fl||PL.lift||PL.st!=null)return;
 const s=cartSegDist(c,PL.x,PL.z),m=CART.R+.3;if(s.d>=m)return;let nx=PL.x-s.qx,nz=PL.z-s.qz;const l=Math.hypot(nx,nz);
 if(l<1e-4){const a=cFwd(c.ry);nx=-a.z;nz=a.x}else{nx/=l;nz/=l}
 PL.x=s.qx+nx*m;PL.z=s.qz+nz*m;const k=collide(PL.x,PL.z,PL.fl);PL.x=k[0];PL.z=k[1]}
/* il carrello lasciato non ruota né scivola: fermo dove sta */
function cartDrop(why){const c=cartW();c.held=false;c.v=0;CX.e=1;CX.from=null;CX.lg=null;CX.fd.x=CX.fd.z=0;ixBaseSet('free',null,why||'drop','release');return true}

/* ---------- regole: presa, rilascio, portata, richiamo ---------- */
function cartGrab(why){const c=cartW();if(c.held)return {ok:false,why:'held'};
 if(PL.lift||PL.st!=null||PL.sg)return {ok:false,why:'busy',msg:xL('Adesso no.','Jetzt nicht.')};
 if(c.fl!==PL.fl)return {ok:false,why:'floor',msg:xL('Il carrello è a un altro piano.','Der Wagen steht auf einer anderen Ebene.')};
 const h=cartHandle(c);if(why!=='auto'&&Math.hypot(h.x-PL.x,h.z-PL.z)>CART.reach)return {ok:false,why:'far',msg:xL('Avvicinati al maniglione del carrello.','Geh näher an den Griff des Wagens.')};
 /* la presa: ti metti dietro il maniglione, rivolto come il carrello (il carrello non si muove). Se il punto è occupato
    (muro, scaffale) il carrello viene portato davanti a te dove sei, se c'è spazio */
 if(!cartLine(PL.x,PL.z,h.x,h.z,PL.fl,.5))return {ok:false,why:'blocked',msg:xL('Non ci arrivi: c’è un ostacolo in mezzo.','Da kommst du nicht hin: ein Hindernis ist im Weg.')};
 const st=cartStance(c),k=collide(st.x,st.z,PL.fl);
 if(Math.hypot(k[0]-st.x,k[1]-st.z)<.012&&cartFree(c.x,c.z,c.ry,PL.fl)){CX.pfrom={x:PL.x,z:PL.z,ry:PL.ry};CX.pto={x:st.x,z:st.z,ry:st.ry};CX.pt=null;CX.from=null;CX.e=1;PL.x=st.x;PL.z=st.z;PL.ry=st.ry;PL.vx=PL.vz=0;PL.lock=.3}
 else{let ry=c.ry;{const f=cFwd(PL.ry),a=cFwd(ry);if(a.x*f.x+a.z*f.z<.2)ry=PL.ry}let q=cartCenterAt(PL.x,PL.z,PL.ry,ry);
  if(!cartFree(q.x,q.z,ry,PL.fl)){ry=PL.ry;q=cartCenterAt(PL.x,PL.z,PL.ry,ry);if(!cartFree(q.x,q.z,ry,PL.fl))return {ok:false,why:'space',msg:xL('Non c’è spazio: mettiti dietro il maniglione, lontano dal muro.','Kein Platz: stell dich hinter den Griff, weg von der Wand.')}}
  CX.from={x:c.x,z:c.z,ry:c.ry};CX.pfrom=null;CX.e=0;c.x=q.x;c.z=q.z;c.ry=ry}
 CX.lg=null;CX.fd.x=CX.fd.z=0;c.fl=PL.fl;c.held=true;c.v=0;return {ok:true}}
function cartStance(c){const a=cFwd(c.ry),h=cartHandle(c);return {x:h.x-a.x*CART.arm,z:h.z-a.z*CART.arm,ry:c.ry}}
function cartRelease(why){const c=cartW();if(!c.held)return {ok:false,why:'free'};
 if(PL.lift)return {ok:false,why:'lift',msg:xL('Nel montacarichi non si lascia il carrello: aspetta l’arrivo.','Im Lift kann der Wagen nicht abgestellt werden: warte bis zur Ankunft.')};
 let moved=false;const np=cartNoPark(c.x,c.z,c.fl);
 if(np){const p=cartFit(c.x,c.z,c.ry,c.fl,{noPark:true,from:{x:PL.x,z:PL.z},avoid:{x:PL.x,z:PL.z,r:.8}});if(!p)return {ok:false,why:'nopark',msg:np};c.x=p.x;c.z=p.z;c.ry=p.ry;moved=true}
 c.held=false;c.v=0;CX.e=1;CX.from=null;CX.lg=null;CX.fd.x=CX.fd.z=0;return {ok:true,moved,msg:moved?xL('Spostato fuori dal passaggio.','Aus dem Durchgang gerückt.'):null}}
/* il carrello è a portata di (x,z,fl) per caricare o scaricare? null = sì, altrimenti il motivo per esteso */
function cartNeed(x,z,fl,r){const c=cartW();if(c.held&&c.fl===fl&&!PL.lift)return null;
 if(c.fl!==fl)return xL('Il carrello è a un altro piano: riportalo con il montacarichi o richiamalo.','Der Wagen steht auf einer anderen Ebene: fahr ihn mit dem Lift her oder hol ihn zurück.');
 const d=Math.hypot(c.x-x,c.z-z);if(d>(r||CART.near))return xL('Il carrello è troppo lontano ('+Math.round(d)+' m): portalo qui o richiamalo.','Der Wagen steht zu weit weg ('+Math.round(d)+' m): fahr ihn hierher oder hol ihn zurück.');return null}
/* richiamo: il carrello arriva accanto a te (maniglione verso di te), mai addosso, mai in un passaggio */
function cartRecall(){const c=cartW();if(c.held)return {ok:false,why:'held',msg:xL('Hai già il carrello.','Du hast den Wagen schon.')};
 if(PL.lift||PL.st!=null||PL.sg)return {ok:false,why:'busy',msg:xL('Adesso no.','Jetzt nicht.')};
 const f=cFwd(PL.ry),o={noPark:true,from:{x:PL.x,z:PL.z},avoid:{x:PL.x,z:PL.z,r:.85}};let p=cartFit(PL.x+f.x*1.5,PL.z+f.z*1.5,PL.ry,PL.fl,o);if(!p)p=cartFit(PL.x,PL.z,PL.ry,PL.fl,Object.assign({rmax:4},o));
 if(!p)return {ok:false,why:'space',msg:xL('Qui non c’è posto: spostati in un punto libero.','Hier ist kein Platz: stell dich an einen freien Ort.')};
 c.x=p.x;c.z=p.z;c.ry=p.ry;c.fl=PL.fl;c.v=0;CX.lg=null;return {ok:true}}
/* dopo un salvataggio letto o un checkpoint: se era in mano si rimette davanti a te */
function cartAfterLoad(){const c=cartW();CX.e=1;CX.from=null;CX.lg=null;CX.fd.x=CX.fd.z=0;c.v=0;
 if(c.held){cartSnapHeld();if(!cartFree(c.x,c.z,c.ry,c.fl)){const p=cartFit(c.x,c.z,c.ry,c.fl,{noPark:true,from:{x:PL.x,z:PL.z},avoid:{x:PL.x,z:PL.z,r:.8}});if(p){c.x=p.x;c.z=p.z;c.ry=p.ry}c.held=false}}
 IX.stack.length=1;IX.stack[0]={st:c.held?'pushing':'free',obj:c.held?'cart':null}}

/* un fotogramma del carrello, dopo ogni movimento del giocatore (interact.js e i test usano la stessa funzione) */
function cartStepAll(dt){if(cartHeld())cartHeldStep(dt);else cartBlockPlayer()}
/* inerzia e peso: dopo plMove, con il carrello in mano, lo spostamento passa in un filtro (più lento da carico, rotola ancora un poco) */
function cartPushFilter(dt,x0,z0){const f=CX.fd;if(PL.lift||PL.st!=null||!(dt>0)||!cartHeld()){f.x=f.z=0;return}
 const k=cartSpeedK()/CART.spd.empty,a=1-Math.exp(-dt/cartTau());f.x+=((PL.x-x0)*k-f.x)*a;f.z+=((PL.z-z0)*k-f.z)*a;
 const sp=Math.hypot(f.x,f.z)/dt;if(sp<.04){f.x=f.z=0}
 const q=collide(x0+f.x,z0+f.z,PL.fl);PL.x=q[0];PL.z=q[1];if(sp>PL.mv)PL.mv=sp}
/* carico: appena un contenitore è sul carrello fermo accanto a te, prendi il maniglione (si riparte con il carico, come prima) */
function cartAutoGrab(prevN){if(cartHeld()||cartLoadN()<=prevN||!cartGateOn())return false;const c=cartW();
 if(c.fl!==PL.fl||Math.hypot(c.x-PL.x,c.z-PL.z)>CART.near+.4||IX.stack.length>1||IX.stack[0].st!=='free')return false;
 const r=ixGrabCart('auto');if(r.ok){CX.note='autograb';return true}return false}
/* ---------- porte di accesso: caricare e scaricare solo con il carrello a portata (solo durante il turno, non nelle prove automatiche) ---------- */
const cartGateOn=()=>!!FLD.on&&typeof PL!=='undefined'&&(typeof GM==='undefined'||!GM||GM.started!==false);
function cartStation(id){const h=typeof HSI!=='undefined'?HSI[id]:null;if(h&&typeof hsPos==='function'){const p=hsPos(h);return {x:p.x,z:p.z,fl:h.fl}}
 const k=id.indexOf(':')>0?id.split(':')[1]:id,p=k==='bal'?PLACES.WB1:id.startsWith('lot:')?PLACES.mag:id==='seed'?PLACES.R3:PLACES[k];return p?{x:p.x,z:p.z,fl:p.fl}:null}
function cartGateFor(id,r){if(!cartGateOn())return null;const p=cartStation(id);if(!p)return null;return cartNeed(p.x,p.z,p.fl,r)}
{const lp=lotPick,wd=weighDone,dl=deliver;
 lotPick=function(code){if(cartGateOn()){const r=lotScan(code);if(r.ok&&r.m.k!=='Ac2O'&&!W[r.m.k]&&FLD.lots[r.m.k]!==code){const why=cartGateFor('lot:'+code,CART.nearLot);if(why)return why}}return lp(code)};
 weighDone=function(k,kg){if(k!=='Ac2O'){const why=cartGateFor('bal',CART.near);if(why)return why}return wd(k,kg)};
 deliver=function(st){if(FLD.cart.some(c=>(c.kind==='pes'||c.kind==='crude')&&DEST[c.k]===st)){const why=cartGateFor(st==='R3'?'seed':'cs:'+st,CART.near);if(why)return why}return dl(st)}}

/* ================= macchina a stati =================
   IX.stack[0] è la base (free | holding | pushing); sopra stanno gli impegni temporanei (operating | reading). */
const IX={stack:[{st:'free',obj:null}],hist:[],n:0};
const ixTop=()=>IX.stack[IX.stack.length-1];
const ixState=()=>ixTop().st;
const ixBaseSt=()=>IX.stack[0].st;
function ixLog(phase,from,to,why){IX.hist.push({n:++IX.n,t:typeof SIM!=='undefined'&&SIM?SIM.t:0,phase,from,to,why:why||''});if(IX.hist.length>80)IX.hist.shift()}
const ixName=e=>e.st+(e.obj?'('+e.obj+')':'');
function ixBaseSet(st,obj,why,phase){const b=IX.stack[0];if(b.st===st&&b.obj===(obj||null))return;ixLog(phase||'engage',ixName(b),st+(obj?'('+obj+')':''),why);IX.stack[0]={st,obj:obj||null}}
/* presa del carrello */
function ixGrabCart(why){const b=IX.stack[0];
 if(b.st==='pushing')return {ok:false,why:'already'};
 if(b.st==='holding')return {ok:false,why:'hands-full',msg:xL('Hai le mani occupate: prima posa quello che tieni.','Deine Hände sind voll: leg zuerst ab, was du hältst.')};
 if(IX.stack.length>1&&ixTop().st==='operating')return {ok:false,why:'busy',msg:xL('Finisci prima quello che stai facendo.','Beende zuerst, was du gerade tust.')};
 const r=cartGrab(why);if(r.ok)ixBaseSet('pushing','cart',why||'grab','engage');return r}
/* rilascio: sempre possibile; se il punto non è lecito il carrello viene spostato fuori dal passaggio */
function ixReleaseCart(why){const b=IX.stack[0];if(b.st!=='pushing'&&!cartHeld())return {ok:false,why:'free'};
 const r=cartRelease(why);if(r.ok)ixBaseSet('free',null,why||'release','release');return r}
/* oggetto in mano (contenitore dal pallet): stesso schema */
function ixHold(item,why){const b=IX.stack[0];if(b.st!=='free')return {ok:false,why:b.st==='pushing'?'pushing':'hands-full'};ixBaseSet('holding',item,why||'take','engage');return {ok:true}}
function ixDrop(why){const b=IX.stack[0];if(b.st!=='holding')return {ok:false,why:'free'};ixBaseSet('free',null,why||'drop','release');return {ok:true}}
/* impegni temporanei: l'interfaccia dice quali sono aperti, la pila si adegua (niente doppioni, niente perdite) */
function ixSync(over){over=over||[];const c=cartW();
 if(c.held&&IX.stack[0].st==='free')ixBaseSet('pushing','cart','resync','recover');else if(!c.held&&IX.stack[0].st==='pushing')ixBaseSet('free',null,'resync','recover');
 const want=over.map(o=>o[0]+'('+o[1]+')'),have=IX.stack.slice(1).map(ixName);
 if(want.join('|')===have.join('|'))return;
 for(const o of over){const n=o[0]+'('+o[1]+')';if(!have.includes(n))ixLog('manipulate','top:'+ixName(ixTop()),n,'overlay')}
 for(const h of have)if(!want.includes(h))ixLog('complete',h,'closed','overlay');
 IX.stack.length=1;for(const o of over)IX.stack.push({st:o[0],obj:o[1]})}
/* annullare: dall'alto verso il basso; ogni chiamata toglie qualcosa, dopo al massimo stack.length chiamate sei libero */
function ixCancel(why){if(IX.stack.length>1){const e=IX.stack.pop();ixLog('cancel',ixName(e),ixName(ixTop()),why);return {ok:true,popped:e.st,obj:e.obj}}
 const b=IX.stack[0];if(b.st==='pushing'){const r=ixReleaseCart(why||'cancel');return Object.assign({popped:'pushing'},r)}
 if(b.st==='holding'){const r=ixDrop(why||'cancel');return Object.assign({popped:'holding'},r)}return {ok:false,why:'free'}}
/* azioni a portata del carrello per lotti, bilancia e stazioni: usate dai controlli di interact.js */
function cartLoadGate(x,z,fl,r){return cartNeed(x,z,fl,r)}
/* nuovo turno: il carrello torna nello stallo del magazzino e l'interazione riparte da libero */
{const fs0=fieldStart;fieldStart=function(){fs0();FLD.cartw=cartDef();CX.from=null;CX.e=1;CX.lg=null;CX.fd.x=CX.fd.z=0;CX.note=null;IX.stack.length=1;IX.stack[0]={st:'free',obj:null};IX.hist.length=0}}

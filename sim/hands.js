/* ================= LE MANI: UN SOLO CONTROLLER PER AFFERRARE, TRASCINARE, POSARE, ANNULLARE =================
   Tutto ciò che in reparto si manovra a mano passa di qui, con mouse, dito o tastiera:
     · leva di una valvola a sfera      → la afferri e la porti di un quarto di giro (trascini lungo l'arco)
     · pinza di terra                   → la stacchi dal gancio, la porti sul morsetto dell'apparecchio e la lasci lì
     · contenitore di materia prima     → lo prendi dal pallet, lo porti (cammini con il carico in mano) e lo posi sul carrello
   Regole comuni:
     · mentre tieni qualcosa la visuale non ruota e non cammini (tranne quando porti un carico);
     · un rilascio fuori bersaglio, Esc, la perdita del focus o un tocco annullato riportano l'oggetto dov'era:
       lo stato dell'impianto cambia SOLO a manovra completata, e sempre con le stesse funzioni di prima
       (mvSet, gndSet, lotPick), così registro, batch record e interblocchi restano gli stessi;
     · alla tastiera: guardi l'oggetto e tieni premuto E; se lasci prima, non succede niente.
   Le braccia sono quelle del personaggio operatore (stesso modello dei colleghi, con i tuoi guanti), mosse con
   una cinematica inversa a due ossa verso il punto di presa. */
const HX={mode:'idle',own:false,pass:null,t0:0,m:null,via:'',ptr:null,p:0,x0:0,y0:0,px:0,py:0,st:null,sk:0,hand:0,eye:1.68,just:0,tk:0,ui:null,car:null,T:null,hint:0};
const HXM={},HXA={ok:false,sig:'',g:null,root:null,B:{},rest:{},L:[],cax:[1,0,0,1]};
const HXV={a:null,b:null,c:null,d:null,q:null,q2:null,q3:null,ray:null,m:null};
/* ritorno dopo un annullamento (vedi hxBack) */
const HXB={m:null,t0:0,a:null,b:null,a0:0,a1:0,T:.25};
function hxInit(){if(typeof THREE==='undefined')return;HXV.a=V3(0,0,0);HXV.b=V3(0,0,0);HXV.c=V3(0,0,0);HXV.d=V3(0,0,0);HXV.q=new THREE.Quaternion();HXV.q2=new THREE.Quaternion();HXV.q3=new THREE.Quaternion();HXV.ray=new THREE.Raycaster();HX.T=V3(0,0,0);
 for(const k in W3.mv)if(HSI['mv:'+k])HXM['mv:'+k]={id:'mv:'+k,kind:'lever',k,v:W3.mv[k]};
 for(const k in W3.gnd)if(HSI['gnd:'+k])HXM['gnd:'+k]={id:'gnd:'+k,kind:'clamp',k,g:W3.gnd[k]};
 const u=document.createElement('div');u.id='hx';u.hidden=true;u.innerHTML='<svg class="hx-ln"><path/></svg><div class="hx-ring"></div><div class="hx-to"><i></i><span></span></div><div class="hx-drop"><i></i><span></span></div><div class="hx-tip"></div>';($('#stage')||document.body).appendChild(u);HX.ui=u;
 /* il puntatore aggiorna la manovra subito, all'evento: non aspetta il prossimo fotogramma (a pochi fps può tardare un secondo) */
 addEventListener('pointermove',e=>{if(HX.mode==='manip'&&e.pointerId===HX.ptr){HX.px=e.clientX;HX.py=e.clientY;e.preventDefault();if(HX.via==='ptr')try{hxEval(0)}catch(x){}}},{passive:false});
 const end=e=>{if(HX.mode==='manip'&&(HX.via==='ptr'||HX.via==='hold')&&e.pointerId===HX.ptr)hxEnd()};addEventListener('pointerup',end);
 addEventListener('pointercancel',e=>{if(HX.mode==='manip'&&e.pointerId===HX.ptr)hxCancel('cancel')});
 addEventListener('blur',()=>hxCancel('blur'));document.addEventListener('visibilitychange',()=>{if(document.hidden)hxCancel('hidden')});
 /* HX.own: questa pressione l'hanno presa le mani (avvicinamento, leva, pinza). Si azzera a ogni nuova pressione (fase di cattura,
    prima di tutti gli altri ascoltatori) e dopo il clic che la chiude */
 addEventListener('pointerdown',()=>{HX.own=false},true);addEventListener('click',()=>{HX.own=false});
 const pr=$('#prompt');if(pr)pr.addEventListener('pointerdown',e=>{const f=W3.foc&&HXM[W3.foc.id];if(!f||HX.mode!=='idle')return;e.preventDefault();hxBegin(f,'hold',e)});}
function hxSnd(k){try{if(typeof aPlay==='function'&&aPlay(k))return;if(typeof sfx==='function')sfx(k==='valve'?'valve':'click')}catch(e){}}
/* punto di presa nel mondo */
function hxGrab(m,out){if(HXB.m===m)hxBackStep();out=out||V3(0,0,0);if(m.kind==='lever'){m.v.lv.updateWorldMatrix(true,false);return out.set(.26,0,0).applyMatrix4(m.v.lv.matrixWorld)}if(m.kind==='clamp')return out.copy(m.g.cl.position);return out.copy(m.pos)}
function hxScr(v){const w=R3D.domElement.clientWidth,h=R3D.domElement.clientHeight,r=R3D.domElement.getBoundingClientRect(),p=HXV.d.copy(v).project(cam);return {x:r.left+(p.x+1)/2*w,y:r.top+(1-p.y)/2*h,z:p.z}}
function hxNear(m){const p=hxGrab(m,HXV.a);return Math.hypot(p.x-PL.x,p.z-PL.z)<2.6&&Math.abs(p.y-PL.y-1.2)<2.6&&hsVisible(HSI[m.id])}
function hxPick(x,y,touch){let best=null,bd=touch?54:40;for(const id in HXM){const m=HXM[id];if(!hxNear(m))continue;const s=hxScr(hxGrab(m,HXV.a));if(s.z>1)continue;const d=Math.hypot(s.x-x,s.y-y);if(d<bd){bd=d;best=m}}return best}
function hxFree(){return HX.mode==='idle'&&VIEW==='fp'&&GM.started&&!GM.over&&!gmBlocked()&&!PL.sg&&!PL.lift&&PL.st==null&&!$('#app').classList.contains('dcs-on')}
/* ---- ingressi: tela, segnaposto, tastiera, pulsante d'azione ---- */
function hxDown(e,id){if(HX.mode!=='idle')return HX.own=VIEW==='fp';/* un secondo dito non gira la visuale mentre tieni qualcosa */if(!hxFree())return false;const m=id?HXM[id]:hxPick(e.clientX,e.clientY,e.pointerType==='touch');if(!m||!hxNear(m))return false;return HX.own=!!hxBegin(m,'ptr',e)}
function hxMarker(h,el){if(!HXM[h.id])return;el.classList.add('man');el.style.touchAction='none';el.addEventListener('pointerdown',e=>{if(hxDown(e,h.id)){e.preventDefault();e.stopPropagation()}})}
function hxKey(e){if(HX.mode==='manip'){if(e.code==='Escape'){hxCancel('esc');e.preventDefault()}else if(/^(KeyE|Enter|Space|Tab)$/.test(e.code))e.preventDefault();return true}
 /* E agisce su ciò che hai davanti adesso, non su ciò che era a fuoco nell'ultimo fotogramma disegnato: a pochi fps, dopo una
    girata o uno spostamento, quel fuoco può essere vecchio di un secondo (e far manovrare la valvola sbagliata) */
 if(/^(KeyE|Enter|Space)$/.test(e.code)&&!e.repeat&&typeof hsTick==='function')try{hsTick()}catch(x){}
 if(HX.car){if(e.code==='Escape'){hxCarryCancel();e.preventDefault();return true}return false}
 if((e.code==='KeyE'||e.code==='Enter'||e.code==='Space')&&!e.repeat&&hxFree()){const f=W3.foc&&HXM[W3.foc.id];if(f){e.preventDefault();hxBegin(f,'key',null);return true}}return false}
function hxKeyUp(e){if(HX.mode==='manip'&&HX.via==='key'&&/^(KeyE|Enter|Space)$/.test(e.code))hxEnd()}
/* un tocco senza trascinare: non commuta, mostra come si fa */
function hxHint(id,quiet){const m=HXM[id];if(!m||HX.pass===id)return false;if(performance.now()-HX.just<700)return true;if(HX.mode==='idle'&&(quiet||HX.hint<performance.now())){HX.hint=performance.now()+2600;toast(m.kind==='lever'?acL('Afferra la leva e trascinala (o tieni premuto E)','Hebel greifen und ziehen (oder E gedrückt halten)'):acL('Prendi la pinza e portala sul morsetto (o tieni premuto E)','Zange nehmen und an die Erdungslasche bringen (oder E gedrückt halten)'));if(!quiet&&typeof sfx==='function')sfx('deny')}return true}
/* ---- inizio, fine, annullamento ---- */
/* prima di mettere le mani: gli stessi prerequisiti di ogni altro uso (DPI della SiFo, SiFo letta la prima volta) */
function hxGate(id){try{const need=typeof sifoNeedFor==='function'?sifoNeedFor(id):[],miss=need.filter(st=>!ppeHas(st));if(miss.length||(typeof SIFOAT!=='undefined'&&SIFOAT[id]&&!SAF['seen:'+id]&&MODE!=='exam')){gmUse(id);return false}}catch(e){}return true}
/* dove mettersi: a un braccio di distanza, guardando il punto di presa (accovacciati se è in basso) */
/* leva: si guarda il centro della corsa e ci si mette abbastanza lontano da vederla tutta (anche su un telefono in verticale,
   dove a 0,62 m l'impugnatura, una volta girata, finirebbe fuori dallo schermo e non si potrebbe più riprendere) */
function hxStance(m){const G=hxGrab(m,V3(0,0,0));let want=m.kind==='clamp'?.72:.62;if(m.kind==='clamp'){const on=!!FLD.gnd[m.k];G.lerp(on?m.g.home:m.g.to,.5)}
 else if(m.kind==='lever'){const v=m.v,P=v.lv.parent;P.updateWorldMatrix(true,false);const a1=(v.dir==='v'?Math.PI/2:0)+(mvOpen(m.k)?Math.PI/2:0),A=V3(.26*Math.cos(v.a),.26*Math.sin(v.a),.15).applyMatrix4(P.matrixWorld),B=V3(.26*Math.cos(a1),.26*Math.sin(a1),.15).applyMatrix4(P.matrixWorld),half=A.distanceTo(B)/2,t=Math.tan(cam.fov*Math.PI/360)*Math.min(1,cam.aspect||1);
  G.addScaledVector(B.sub(A),.5);want=clamp(half/(.75*t),want,1)}
 let dx=PL.x-G.x,dz=PL.z-G.z,d=Math.hypot(dx,dz);if(d<.05){dx=Math.sin(PL.ry);dz=Math.cos(PL.ry);d=1}const c=collide(G.x+dx/d*want,G.z+dz/d*want,PL.fl),S={x0:PL.x,z0:PL.z,x1:c[0],z1:c[1],ry0:PL.ry,pt0:PL.pt,e0:PL.eye,e1:clamp(G.y-PL.y+.28,.98,1.68),G,k:0,t0:performance.now()};
 let dr=Math.atan2(-(G.x-c[0]),-(G.z-c[1]))-PL.ry;while(dr>Math.PI)dr-=2*Math.PI;while(dr<-Math.PI)dr+=2*Math.PI;S.ry1=PL.ry+dr;return S}
/* la mano ci arriva da qui senza muovere i piedi? (spalla destra → presa, e per la pinza anche → bersaglio) */
function hxInReach(m){const N=HX.near;if(N&&N.id===m.id&&Math.hypot(PL.x-N.x,PL.z-N.z)<.3)return true;/* sei già nel punto migliore davanti all'oggetto */cam.updateMatrixWorld(true);const sh=hxCam(.19,-.31,.13),R=1.12,g=hxGrab(m,HXV.a);if(sh.distanceTo(g)>R)return false;if(m.kind==='clamp'){const on=!!FLD.gnd[m.k];if(sh.distanceTo(on?m.g.home:m.g.to)>R+.1)return false}return true}
function hxBegin(m,via,e){if(!hxFree())return false;if(!hxGate(m.id))return true;if(HXB.m)hxBackStep(true);HX.t0=performance.now();HX.m=m;HX.via=via;HX.p=0;HX.tk=0;HX.sk=0;HX.ptr=e?e.pointerId:null;HX.x0=HX.px=e?e.clientX:0;HX.y0=HX.py=e?e.clientY:0;const S=HX.st=hxStance(m);
 /* con il puntatore la visuale non si muove MAI mentre trascini: se sei lontano, il primo tocco ti porta davanti all'oggetto e basta */
 if(via==='ptr'){if(!hxInReach(m)){HX.mode='approach';return true}S.k=1}
 HX.mode='manip';
 if(m.kind==='lever'){const v=m.v,on=mvOpen(m.k);v.hold=true;m.a0=(v.dir==='v'?Math.PI/2:0)+(on?0:Math.PI/2);m.a1=(v.dir==='v'?Math.PI/2:0)+(on?Math.PI/2:0);m.to=!on}
 else if(m.kind==='clamp'){const g=m.g,on=!!FLD.gnd[m.k];g.hold=true;m.from=(on?g.to:g.home).clone();m.dst=(on?g.home:g.to).clone();m.to=!on;m.len=Math.max(g.a.distanceTo(g.to),g.a.distanceTo(g.home))*1.12+.05;m.ok=false}
 if(e&&e.target&&e.target.setPointerCapture)try{e.target.setPointerCapture(e.pointerId)}catch(x){}
 hxArm();HX.ui.hidden=false;HX.ui.className=m.kind+(via==='ptr'?'':' auto');
 /* bersaglio, anello e leva al loro posto già adesso: chi guarda lo schermo non deve aspettare il prossimo fotogramma */
 try{hxEval(0)}catch(x){}
 hxSnd('glove');return true}
/* tempi della manovra in tempo reale, non in fotogrammi: il passo del gioco è limitato a 0,1 s, quindi a 2 fps
   un avvicinamento o un «tieni premuto» durerebbero cinque volte di più (e il rilascio deciderebbe su un fotogramma vecchio) */
const HXT={walk:.32,step:.24,hold:1.05};
function hxMove(S,T){S.k=Math.min(1,(performance.now()-S.t0)/(T*1000));const e=S.k*S.k*(3-2*S.k);PL.x=S.x0+(S.x1-S.x0)*e;PL.z=S.z0+(S.z1-S.z0)*e;PL.ry=S.ry0+(S.ry1-S.ry0)*e;PL.eye=S.e0+(S.e1-S.e0)*e;const want=clamp(Math.atan2(S.G.y-(PL.y+PL.eye),Math.max(.35,Math.hypot(S.G.x-PL.x,S.G.z-PL.z))),-1,.9);PL.pt=S.pt0+(want-S.pt0)*e;if(VIEW==='fp'){cam.position.set(PL.x,PL.y+PL.eye,PL.z);cam.rotation.set(PL.pt,PL.ry,0)}}
function hxRelease(){const m=HX.m;if(m){if(m.v)m.v.hold=false;if(m.g)m.g.hold=false;if(HX.st)HX.near={id:m.id,eye:HX.st.k>=1&&HX.mode==='manip'&&HX.via!=='ptr'||HX.mode==='approach'?HX.st.e1:PL.eye,x:PL.x,z:PL.z}}HX.mode='idle';HX.m=null;HX.ptr=null;HX.just=performance.now();if(HX.ui)HX.ui.hidden=true}
function hxCommit(){const m=HX.m;if(!m)return;if(m.kind==='lever'){m.v.a=m.a1;m.v.lv.rotation.z=m.a1}else if(m.kind==='clamp')m.g.cl.position.copy(m.dst);
 /* lo stato cambia passando dalla stessa catena di ogni altra azione (SiFo, registro, audit trail, suono) */
 HX.pass=m.id;try{gmUse(m.id)}finally{HX.pass=null}
 try{if(navigator.vibrate)navigator.vibrate(18)}catch(e){}hxRelease()}
function hxEnd(){if(HX.mode!=='manip')return;const m=HX.m;/* si decide sul punto dove hai lasciato (o su quanto hai tenuto premuto), non sull'ultimo fotogramma disegnato */try{if(HX.st.k<1&&HX.via!=='ptr')hxMove(HX.st,HXT.step);hxEval(0)}catch(e){}if(HX.mode!=='manip')return;if(m.kind==='lever'?HX.p>=.86:m.ok)hxCommit();else hxCancel('release')}
function hxCancel(why){if(HX.mode==='approach'){if(why==='release'||why==='cancel')return false;hxRelease();return true}if(HX.mode!=='manip')return false;const m=HX.m,quick=why==='release'&&HX.p<.12&&performance.now()-HX.t0<420;hxRelease();hxBack(m);
 if(quick){HX.just=0;hxHint(m.id);HX.just=performance.now()}else hxSnd('tick');return true}
/* leva e pinza tornano al loro stato vero in un tempo fisso, non un tanto per fotogramma: con la sincronizzazione del mondo
   (passo limitato a 0,1 s) a 1 fps la pinza resterebbe a mezz'aria per secondi, e chi la riprende la cercherebbe dove non è più.
   La posizione si calcola anche fuori dal ciclo (presa, puntatore), quindi è sempre quella del momento. */
function hxBack(m){HXB.m=m;HXB.t0=performance.now();if(m.kind==='lever'){const v=m.v;HXB.a0=v.a;HXB.a1=(v.dir==='v'?Math.PI/2:0)+(mvOpen(m.k)?0:Math.PI/2);v.hold=true}
 else if(m.kind==='clamp'){const g=m.g;HXB.a=(HXB.a||V3(0,0,0)).copy(g.cl.position);HXB.b=FLD.gnd[m.k]?g.to:g.home;g.hold=true}else HXB.m=null}
function hxBackStep(end){const m=HXB.m;if(!m)return;const k=end?1:Math.min(1,(performance.now()-HXB.t0)/(HXB.T*1000)),e=k*k*(3-2*k);
 if(m.kind==='lever'){const v=m.v;v.a=HXB.a0+(HXB.a1-HXB.a0)*e;v.lv.rotation.z=v.a;if(k>=1)v.hold=false}
 else{const g=m.g;g.cl.position.copy(HXB.a).lerp(HXB.b,e);g.ln.geometry.setFromPoints([g.a,g.cl.position]);g.ln.geometry.attributes.position.needsUpdate=true;if(k>=1)g.hold=false}
 if(k>=1)HXB.m=null}
/* ---- ogni fotogramma ---- */
function hxTick(dt){if(!HX.ui)return;if(HXB.m)hxBackStep();if(HX.mode==='manip'||HX.car)HX.hand+=(1-HX.hand)*Math.min(1,dt*9);
 if(HX.mode==='approach'){const S=HX.st,m=HX.m;PL.lock=.2;PL.mv=0;hxMove(S,HXT.walk);if(S.k>=1){hxRelease();HX.just=0;hxHint(m.id,1);HX.just=performance.now()}return}
 /* rialzarsi (o richinarsi) dopo una manovra: col tempo reale del fotogramma (W3.rdt), non col passo del gioco limitato a 0,1 s,
    e la telecamera di questo fotogramma si sposta subito: a 1 fps la vista non continua a salire per secondi sotto il dito di chi mira */
 if(HX.mode!=='manip'){const N=HX.near,eye=N&&Math.hypot(PL.x-N.x,PL.z-N.z)<.3?N.eye:1.68,rdt=W3.rdt||dt;if(N&&eye===1.68)HX.near=null;if(Math.abs(PL.eye-eye)>.002){const e0=PL.eye;PL.eye+=(eye-PL.eye)*Math.min(1,rdt*5);if(Math.abs(PL.eye-eye)<=.002)PL.eye=eye;if(VIEW==='fp'&&!PL.sg)cam.position.y+=PL.eye-e0}
  HX.chk=(HX.chk||0)+dt;if(HX.chk>.4){HX.chk=0;if(typeof CHR!=='undefined'&&CHR.ok&&(!HXA.ok||HXA.sig!==chrSig()))hxArm()}
  if(HX.car){hxCarryTick(dt);return}
  /* carrello: due mani sul maniglione · gesti a tempo (campione, lettura, cappa): la mano va sul punto di lavoro */
  let T=null,T2=null,want=0;const P=W3.props;
  if(typeof cartHeavy==='function'&&cartHeavy()&&P&&P.cart&&P.cart.visible){P.cart.updateMatrixWorld(true);T=HX.T.set(-.2,1.0,.43).applyMatrix4(P.cart.matrixWorld);T2=HXV.c.set(.2,1.0,.43).applyMatrix4(P.cart.matrixWorld);want=1}
  else{const j=typeof FXS!=='undefined'?FXS.job:null,h=j?HSI[j.id]:W3.foc,a=j?1:typeof FXS!=='undefined'?Math.sin(Math.min(1,FXS.act)*Math.PI):0;if(h&&a>.02){const q=hsPos(h);T=HX.T.set(q.x,q.y,q.z);if(j)T.y+=Math.sin(W3.t*9)*.012;want=a}}
  HX.hand+=(want-HX.hand)*Math.min(1,dt*9);hxArmPose(dt,T,T2);return}
 const S=HX.st;PL.lock=.2;PL.mv=0;if(S.k<1)hxMove(S,HXT.step);
 hxEval(dt);if(HX.mode==='manip')hxArmPose(dt,HX.T)}
/* avanzamento della manovra dal puntatore (o dal tempo, se tieni premuto): usata a ogni fotogramma e al rilascio */
function hxEval(dt){const m=HX.m,S=HX.st;
 const ready=S.k>=1;HX.ui.classList.toggle('pre',!ready);
 /* tenendo premuto, l'avanzamento è il tempo trascorso da quando sei in posizione (passo di HXT.step), non la somma dei fotogrammi */
 const ui=HX.ui,auto=HX.via!=='ptr';if(auto&&ready)HX.sk=clamp((performance.now()-S.t0-HXT.step*1000)/(HXT.hold*1000),0,1);
 if(m.kind==='lever'){const v=m.v,P=v.lv.parent;P.updateWorldMatrix(true,false);const A=hxScr(HXV.a.set(.26*Math.cos(m.a0),.26*Math.sin(m.a0),.15).applyMatrix4(P.matrixWorld)),B=hxScr(HXV.b.set(.26*Math.cos(m.a1),.26*Math.sin(m.a1),.15).applyMatrix4(P.matrixWorld));
  let ux=B.x-A.x,uy=B.y-A.y,L=Math.hypot(ux,uy);if(L<24){ux=0;uy=m.to?-1:1;L=1}ux/=L;uy/=L;const trav=clamp(L,96,210);
  HX.p=auto?HX.sk:ready?clamp(((HX.px-HX.x0)*ux+(HX.py-HX.y0)*uy)/trav,0,1):0;const p=HX.p,e=p*p*(3-2*p);v.a=m.a0+(m.a1-m.a0)*e;v.lv.rotation.z=v.a;
  const tk=Math.floor(p*4);if(tk!==HX.tk){HX.tk=tk;hxSnd('tick')}
  const tip=hxGrab(m,HX.T),ts=hxScr(tip),ox=auto?ts.x:HX.x0,oy=auto?ts.y:HX.y0,tx=auto?B.x:ox+ux*trav,ty=auto?B.y:oy+uy*trav;hxUI(ts,{x:tx,y:ty},null,p,p>=.86,m.to?acL('APRI','AUF'):acL('CHIUDI','ZU'),{x:ox,y:oy});
  if(auto&&p>=1){hxCommit();return}}
 else if(m.kind==='clamp'){const g=m.g;let P;
  if(auto){const e=HX.sk*HX.sk*(3-2*HX.sk);P=HXV.b.copy(m.from).lerp(m.dst,e);P.y+=Math.sin(e*Math.PI)*.08;HX.p=HX.sk}
  else{/* il punto del raggio del puntatore più vicino al tratto gancio→morsetto, entro la lunghezza del cavo */
   const r=R3D.domElement.getBoundingClientRect();HXV.ray.setFromCamera({x:(HX.px-r.left)/r.width*2-1,y:-((HX.py-r.top)/r.height*2-1)},cam);const O=HXV.ray.ray.origin,D=HXV.ray.ray.direction,U=HXV.c.copy(m.dst).sub(m.from),w0=HXV.a.copy(O).sub(m.from),a=D.dot(D),b=D.dot(U),c2=U.dot(U),d0=D.dot(w0),e0=U.dot(w0),den=a*c2-b*b;let sc=den>1e-6?(b*e0-c2*d0)/den:O.distanceTo(m.from);sc=clamp(sc,.25,3.2);P=HXV.b.copy(D).multiplyScalar(sc).add(O);
   const fromA=HXV.a.copy(P).sub(g.a),l=fromA.length();if(l>m.len)P.copy(g.a).add(fromA.multiplyScalar(m.len/l));P.y=Math.max(P.y,FLY[PL.fl]+.08);HX.p=clamp(1-P.distanceTo(m.dst)/Math.max(.05,m.from.distanceTo(m.dst)),0,1)}
  g.cl.position.copy(P);g.ln.geometry.setFromPoints([g.a,g.cl.position]);g.ln.geometry.attributes.position.needsUpdate=true;HX.T.copy(P);
  const ds=hxScr(m.dst),cs=hxScr(P);m.ok=P.distanceTo(m.dst)<.16||(!auto&&Math.hypot(ds.x-HX.px,ds.y-HX.py)<46);
  hxUI(cs,null,ds,HX.p,m.ok,m.to?acL('MORSETTO DI TERRA','ERDUNGSLASCHE'):acL('GANCIO','HAKEN'),null);if(auto&&HX.sk>=1){m.ok=true;hxCommit();return}}}
function hxUI(g,to,drop,p,ok,lbl,o){const u=HX.ui,r=($('#stage')||document.body).getBoundingClientRect(),S=(e,q)=>{e.style.transform=`translate(${q.x-r.left}px,${q.y-r.top}px)`},ring=u.children[1],t2=u.children[2],dp=u.children[3],tip=u.children[4],ln=u.firstChild.firstChild;
 S(ring,g);ring.style.setProperty('--p',p);u.classList.toggle('ok',!!ok);
 if(to){t2.style.display='';S(t2,to);t2.lastChild.textContent=lbl;dp.style.display='none';ln.setAttribute('d',`M${o.x-r.left} ${o.y-r.top}L${to.x-r.left} ${to.y-r.top}`)}
 else{t2.style.display='none';dp.style.display='';S(dp,drop);dp.lastChild.textContent=lbl;ln.setAttribute('d',`M${g.x-r.left} ${g.y-r.top}L${drop.x-r.left} ${drop.y-r.top}`)}
 const tx=HX.via==='ptr'?(ok?acL('Lascia per confermare','Loslassen zum Bestätigen'):acL('Lascia qui = annulla · Esc','Hier loslassen = abbrechen · Esc')):acL('Continua a tenere premuto · lascia = annulla','Weiter gedrückt halten · loslassen = abbrechen');if(tip.textContent!==tx)tip.textContent=tx}

/* ---------- braccia in prima persona: il modello dell'operatore, solo braccia, cinematica inversa a due ossa ---------- */
function hxArm(){if(typeof CHR==='undefined'||!CHR.ok||!THREE.SkeletonUtils)return;const sig=typeof chrSig==='function'?chrSig():'';if(HXA.ok&&HXA.sig===sig)return;
 try{if(HXA.g)scene.remove(HXA.g);HXA.L=[];const Ls=[],o=Object.assign({},chrMe(),{helm:null,glasses:false,mask:null,visor:false,apron:false,det:false,badge:null,clip:0}),c=chrMake(o),g=new THREE.Group(),B={},RE=/^(upperarm|lowerarm|hand|index|middle|ring|pinky|thumb)/;
  c.root.traverse(n=>{if(n.isBone)B[n.name]=n});
  c.root.traverse(n=>{if(n.isMesh&&!n.isSkinnedMesh){n.visible=false;return}if(!n.isSkinnedMesh)return;const nm=n.material.name;if(nm!=='Skin'&&nm!=='Suit'){n.visible=false;return}
   const geo=n.geometry.clone(),gl=n.geometry.clone(),keep=new Uint8Array(geo.attributes.position.count);chrDom(n,(i,b)=>{keep[i]=RE.test(b)?(/_l$/.test(b)?2:1):0});const ix=geo.index.array,oR=[],oL=[];for(let i=0;i<ix.length;i+=3){const a=keep[ix[i]],b=keep[ix[i+1]],c=keep[ix[i+2]];if(a&&a===b&&b===c)(a===1?oR:oL).push(ix[i],ix[i+1],ix[i+2])}geo.setIndex(oR);gl.setIndex(oL);n.geometry=geo;n.castShadow=false;n.receiveShadow=false;n.frustumCulled=false;n.renderOrder=3;const L=n.clone();L.geometry=gl;L.frustumCulled=false;Ls.push([n,L])});
  for(const [n,L] of Ls){n.parent.add(L);L.bind(n.skeleton,n.bindMatrix);HXA.L.push(L)}
  g.add(c.root);g.visible=false;scene.add(g);HXA.g=g;HXA.root=c.root;HXA.B=B;HXA.rest={};for(const k in B)HXA.rest[k]=B[k].quaternion.clone();HXA.sig=sig;HXA.ok=!!(B.upperarm_r&&B.lowerarm_r&&B.hand_r)}catch(e){HXA.ok=false;console.warn('hands',e)}}
function hxBone(b,from,to){/* ruota l'osso nel mondo in modo che la direzione «from» diventi «to» */
 const q=HXV.q.setFromUnitVectors(from,to),w=b.getWorldQuaternion(HXV.q2),p=b.parent.getWorldQuaternion(HXV.q3);b.quaternion.copy(p.invert().multiply(q.multiply(w)))}
function hxSolve(s,T,curl){const B=HXA.B,U=B['upperarm_'+s],L=B['lowerarm_'+s],H=B['hand_'+s];if(!U||!L||!H)return;const sg=s==='r'?1:-1;
 const S=U.getWorldPosition(V3(0,0,0)),E=L.getWorldPosition(V3(0,0,0)),W=H.getWorldPosition(V3(0,0,0)),a=E.distanceTo(S),b=W.distanceTo(E),dir=V3(T.x-S.x,T.y-S.y,T.z-S.z),d0=Math.max(.02,dir.length()-.075*curl);dir.normalize();const d=clamp(d0,Math.abs(a-b)+.01,a+b-.004);
 /* gomito verso il basso e un po' in fuori */
 const rx=Math.cos(PL.ry),rz=-Math.sin(PL.ry),pole=V3(rx*.55*sg,-1,rz*.55*sg);pole.addScaledVector(dir,-pole.dot(dir)).normalize();const ca=clamp((a*a+d*d-b*b)/(2*a*d),-1,1),sa=Math.sqrt(1-ca*ca);
 const E2=V3(S.x,S.y,S.z).addScaledVector(dir,a*ca).addScaledVector(pole,a*sa),T2=V3(S.x,S.y,S.z).addScaledVector(dir,d);
 hxBone(U,E.sub(S).normalize(),V3(E2.x-S.x,E2.y-S.y,E2.z-S.z).normalize());HXA.root.updateMatrixWorld(true);
 const E3=L.getWorldPosition(V3(0,0,0)),W3b=H.getWorldPosition(V3(0,0,0));hxBone(L,W3b.sub(E3).normalize(),T2.sub(E3).normalize());
 /* polso: il palmo guarda la presa (verso il basso e un po' in avanti), poi le dita si chiudono verso il palmo */
 const hp=H.getWorldPosition(V3(0,0,0)),M1=B['middle_01_'+s],T1=B['thumb_01_'+s];if(!M1||!T1||curl<.02)return;
 const f=M1.getWorldPosition(V3(0,0,0)).sub(hp).normalize(),t=T1.getWorldPosition(V3(0,0,0)).sub(hp).normalize(),n0=s==='r'?V3(0,0,0).crossVectors(t,f):V3(0,0,0).crossVectors(f,t);n0.addScaledVector(f,-n0.dot(f)).normalize();
 const N=V3(-Math.sin(PL.ry)*.35,-1,-Math.cos(PL.ry)*.35);N.addScaledVector(f,-N.dot(f));if(N.lengthSq()>1e-4){N.normalize();let ang=Math.acos(clamp(n0.dot(N),-1,1));if(V3(0,0,0).crossVectors(n0,N).dot(f)<0)ang=-ang;hxTurn(L,f,ang*curl);HXA.root.updateMatrixWorld(true);n0.copy(N)}
 for(let i=1;i<=3;i++){for(const fn of['index','middle','ring','pinky']){const fb=B[fn+'_0'+i+'_'+s],nx=B[fn+'_0'+Math.min(3,i+1)+'_'+s];if(!fb)continue;if(i===1||!fb.userData.ax){const a0=fb.getWorldPosition(V3(0,0,0)),a1=(i<3&&nx?nx:fb).getWorldPosition(V3(0,0,0));const fd=i<3?a1.sub(a0).normalize():f;fb.userData.ax=V3(0,0,0).crossVectors(fd,n0).normalize()}hxTurn(fb,i===1?fb.userData.ax:B[fn+'_01_'+s].userData.ax,curl*(i===1?.62:.85))}HXA.root.updateMatrixWorld(true)}
 const th=B['thumb_02_'+s];if(th){const a0=th.getWorldPosition(V3(0,0,0)),td=a0.sub(hp).normalize();hxTurn(th,V3(0,0,0).crossVectors(td,n0).normalize(),curl*.45);HXA.root.updateMatrixWorld(true)}}
function hxTurn(b,axis,ang){/* ruota l'osso attorno a un asse del mondo */const q=HXV.q.setFromAxisAngle(axis,ang),w=b.getWorldQuaternion(HXV.q2),p=b.parent.getWorldQuaternion(HXV.q3);b.quaternion.copy(p.invert().multiply(q.multiply(w)))}
function hxCam(x,y,z){return V3(x,y,z).applyMatrix4(cam.matrixWorld)}
function hxArmPose(dt,T,T2){if(!HXA.ok||!HXA.g)return;const g=HXA.g,B=HXA.B,show=VIEW==='fp'&&!PL.sg&&GM.started&&!GM.over&&HX.hand>.02;g.visible=show;if(!show)return;
 for(const k in HXA.rest)B[k].quaternion.copy(HXA.rest[k]);for(const L of HXA.L)L.visible=!!T2;
 /* le spalle stanno sotto e dietro la telecamera (come in ogni visuale in prima persona): in campo entrano solo braccio e mano */
 cam.updateMatrixWorld(true);g.rotation.y=PL.ry+Math.PI;g.position.set(0,0,0);g.updateMatrixWorld(true);
 const sh=B.upperarm_r.getWorldPosition(V3(0,0,0)),sl=B.upperarm_l?B.upperarm_l.getWorldPosition(V3(0,0,0)):sh,mid=V3((sh.x+sl.x)/2,(sh.y+sl.y)/2,(sh.z+sl.z)/2),want=hxCam(0,-.31,.13),tgt=T||HX.T;
 if(tgt){/* se la presa è lontana ci si sporge, ma mai tanto da far entrare la spalla nell'inquadratura */const rs=hxCam(.19,-.31,.13),v=V3(tgt.x-rs.x,tgt.y-rs.y,tgt.z-rs.z),l=v.length(),reach=.5;if(l>reach){let L=Math.min(.7,l-reach);v.multiplyScalar(1/l);const inv=HXV.m||(HXV.m=new THREE.Matrix4()),th=Math.tan(cam.fov*Math.PI/360);inv.copy(cam.matrixWorld).invert();for(;L>0;L-=.04){const c=HXV.d.copy(rs).addScaledVector(v,L).applyMatrix4(inv);if(c.z>-.04||-c.y>(-c.z)*th+.1)break}if(L>0)want.addScaledVector(v,L)}}
 g.position.set(want.x-mid.x,want.y-mid.y,want.z-mid.z);g.updateMatrixWorld(true);
 const k=HX.hand;if(tgt)hxSolve('r',hxCam(.2,-.5,-.24).lerp(tgt,k),k);if(T2&&B.upperarm_l)hxSolve('l',hxCam(-.2,-.5,-.24).lerp(T2,k),k)}

/* ---------- trasporto: contenitore in mano dal pallet al carrello ---------- */
function hxCarryTick(dt){/* definito sotto, quando c'è un carico in mano */if(typeof hxCarryStep==='function')hxCarryStep(dt)}
function hxCarryCancel(){if(typeof hxCarryDrop==='function')hxCarryDrop(false)}

{const i0=worldInit,p0=worldPre;worldInit=function(){i0();try{hxInit()}catch(e){console.error('hands',e)}};worldPre=function(dt){p0(dt);if(!W3.ok)return;try{hxTick(dt||0)}catch(e){console.error('hands',e);hxRelease()}}}
/* le mani a sfere e cilindri della prima versione lasciano il posto alle braccia del personaggio */
if(typeof handsTick==='function'){const h0=handsTick;handsTick=function(dt){if(!HXA.ok){h0(dt);return}if(FXS.hands)FXS.hands.g.visible=false;FXS.act=Math.max(0,FXS.act-dt*2.6)}}
if(typeof JOBT!=='undefined'){delete JOBT.mv;delete JOBT.gnd}
{const v0=gmVerb;gmVerb=function(id){const s=v0(id);return HXM[id]?s+' · '+acL('tieni premuto','gedrückt halten'):s}}
/* un clic che le mani hanno preso (il tocco sulla valvola che ti porta davanti, una leva, una pinza) non cattura anche il mouse:
   il suggerimento dice «afferra e trascina», e col mouse catturato trascinare girerebbe la visuale e il tasto farebbe da E.
   Un clic nella vista libera cattura il mouse come prima (world.js, fpcInit). */
if(typeof fpcCanLock==='function'){const c0=fpcCanLock;fpcCanLock=function(){return !HX.own&&c0()}}
window.HXDBG={HX,MAN:HXM,HXA,xy:id=>{const m=HXM[id];if(!m)return null;const s=hxScr(hxGrab(m,V3(0,0,0)));return {x:s.x,y:s.y}}};

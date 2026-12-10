/* ================= GUIDA DEL GIOCATORE: OBIETTIVO, COLLEGA, TABLET =================
   Strato di usabilità sopra il gioco esistente: cosa fare, dove, come e perché, in ogni momento.
   Non cambia il processo, i controlli GMP né gli interblocchi: rende leggibile quello che il gioco già chiede.
   · riquadro dell'obiettivo: l'istruzione intera (verbo, oggetto, luogo) e il tasto da premere, al posto della
     pillola che tagliava il testo ai due punti («HY1 · Piano 2» senza dire cosa fare);
   · «ti accompagno»: si cammina lungo il percorso vero (porte, corridoi, scale) invece della dissolvenza;
   · verifica a 4 occhi: si chiama il collega una volta; quando arriva controlla e firma da solo;
   · tablet: scheda «Ordine» (prima era raggiungibile solo dal tasto «Mostrami»), si apre sulla riga in corso,
     Esc lo chiude, Tab funziona anche dopo un clic su un tasto;
   · all'ingresso si guarda l'obiettivo in modo deterministico (prima dipendeva da un timer);
   · un secondo uso che annullerebbe un'operazione richiesta (valvola, pinza di terra) chiede conferma. */
const UX={o:null,sig:'',face:0,walk:null,turn:null,ver:null,step:null,auto:0,q:[],say:null,sayT:0,allPh:false,idle:0,idleKey:'',lastPos:null,hinted:{}};
const uxTouch=()=>matchMedia('(pointer:coarse)').matches;
const uxEl=(tag,id,par)=>{let e=document.getElementById(id);if(!e){e=document.createElement(tag);e.id=id;(par||$('#stage')).appendChild(e)}return e};
const uxWrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
const UXIC={go:'<path d="M12 3l6 16-6-4-6 4z"/>',tab:'<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M9 8h6M9 12h6M9 16h3"/>',wait:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',npc:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1-4 4-6 7-6s6 2 7 6"/>',hmi:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',ok:'<path d="M5 12l5 5 9-10"/>'};

/* ---------- l'obiettivo: che cosa chiede adesso la riga in corso ---------- */
function uxObjective(){
 if(!GM.started||GM.over)return null;const s=ST[SIM.stepI];
 if(!s)return {k:'ok',ic:'ok',title:acL('Tutte le righe della missione sono firmate','Alle Schritte der Mission sind visiert'),sub:acL('Il rapporto di fine turno si apre da solo','Der Schichtbericht öffnet sich von selbst')};
 if(!guided()){const h=W3.way?HSI[W3.way]:null;if(h)return {k:'go',ic:'go',h,title:h.lbl()};
  return {k:'row',ic:'tab',tab:1,title:s.id+' · '+t(s.op),sub:MODE==='exam'?acL('Esame: lavori senza aiuto','Prüfung: du arbeitest ohne Hilfe'):acL('Serve una mano? Tablet → “Mostra i passaggi”','Hilfe nötig? Tablet → „Schritte anzeigen“')}}
 if(typeof gmWayPpe!=='undefined'&&gmWayPpe&&gmWayPpe.some(k=>!ppeHas(k))&&HSI.ppe)return {k:'go',ic:'go',h:HSI.ppe,title:gmWayPpe.filter(k=>!ppeHas(k)).map(ppeTaskText).join(' · ')};
 const g=guideState(s),q=g.cur>=0?g.L[g.cur]:null;if(!q)return {k:'row',ic:'tab',tab:1,title:s.id+' · '+t(s.op)};
 const a=q.a||'',full=L2(q.it,q.de),dcs=$('#app').classList.contains('dcs-on');
 if(s.id==='A2'&&a.startsWith('hs:tag:')&&typeof plGuideWaiting==='function'&&plGuideWaiting(a.slice(7))){const id=a.slice(7),n=plantNext(id),v=eqView(id),w=typeof puWaitState==='function'?puWaitState(id,n,v.record,v):null;
  const detail=w?(w.paused?acL('Simulazione in pausa','Simulation pausiert'):w.safety?acL('Attendi la messa in sicurezza','Behebung / LOTO abwarten'):w.who+' · '+(w.stage==='queue'?acL('Richiesta in coda','Anfrage in Warteschlange'):w.stage==='travel'?acL('In arrivo','Unterwegs'):acL('Controlla sul posto','Prüft vor Ort'))+' · '+w.count+'/'+w.total):full;
  return {k:'wait',ic:w?'npc':'wait',title:w?id+' · '+acL('Seconda verifica','Zweitkontrolle'):id+' · '+acL('In attesa','Wartet'),sub:detail,pct:w&&w.total?w.count/w.total:undefined,fn:()=>plantPanel(id,'tab')}}
 if(a==='sgV'){const o=FLD.op2,d=npcDist('op2');
  if(o.for===s.id&&o.st==='coming')return {k:'wait',ic:'npc',title:acL('OP2 sta arrivando per la verifica a 4 occhi','OP2 kommt zur 4-Augen-Kontrolle'),sub:(d<1e8?Math.max(1,Math.round(d))+' m · ':'')+acL('quando è da te controlla la riga e firma','bei dir angekommen prüft er den Schritt und visiert')};
  return {k:'act',ic:'npc',fn:uxVerify,title:acL('Chiama il collega OP2 per la verifica a 4 occhi','Kollegen OP2 zur 4-Augen-Kontrolle rufen'),sub:acL('Viene da te, controlla e firma con le sue credenziali','Er kommt zu dir, prüft und visiert mit seinen Zugangsdaten')}}
 if(a==='sgO'){const fb=typeof fieldBlock==='function'?fieldBlock(s):null;return {k:'tab',ic:'tab',tab:1,focus:'#sgO',title:acL('Firma la riga '+s.id+' sul tablet','Schritt '+s.id+' auf dem Tablet visieren'),sub:fb||acL('Tablet → “Firma operatore”','Tablet → „Visum Operator“')}}
 if(a==='ent')return {k:'tab',ic:'tab',tab:1,focus:'#entv',title:full};
 if(a==='hs:tab:doc')return {k:'tab',ic:'tab',tab:1,tt:'ord',title:acL('Controlla i documenti del lotto','Chargendokumente prüfen'),sub:acL('Tablet → scheda “Ordine”: confronta ordine e batch record','Tablet → Reiter „Auftrag“: Auftrag und Batch Record vergleichen')};
 if(a.startsWith('hs:')){const h=HSI[a.slice(3)];if(h)return {k:'go',ic:'go',h,title:full}}
 if(q.eq&&a&&a!=='smp'){if(dcs&&canOperate(q.eq))return {k:'hmi',ic:'hmi',q,title:full,sub:acL('Nel pannello aperto: il comando lampeggia','Im offenen Panel: der Befehl blinkt')};
  const h=HSI[PANELS.includes(q.eq)?'pan:'+q.eq:q.eq==='D1'?'pan:R1':'dcs']||HSI.dcs;if(h)return {k:'go',ic:'go',h,title:full}}
 if(s.chk&&!s.ck.every(Boolean))return {k:'tab',ic:'tab',tab:1,focus:'#step .chk',title:acL('Completa l’elenco di controllo della riga','Checkliste des Schritts vervollständigen'),sub:acL('Tablet: spunta le voci rimaste (N/A solo con motivo)','Tablet: übrige Punkte abhaken (N/A nur mit Begründung)')};
 if(s.hold&&s.ht<s.hold.min){const miss=(s.req||[]).find(r=>!r[1]());return {k:'wait',ic:'wait',tab:1,pct:s.ht/s.hold.min,title:t(s.hold.lbl),sub:miss?acL('Manca: ','Fehlt: ')+t(miss[0]):fx(s.ht,0)+' / '+s.hold.min+' min · '+acL('il tempo scorre da solo','die Zeit läuft von selbst')}}
 if(s.ipc&&!(s.ipcS&&s.ipcS.res&&s.ipcS.res.ok)){const r=s.ipcS&&s.ipcS.res;return {k:'wait',ic:'wait',tab:1,tt:'smp',title:r?acL('Risultato non conforme: il processo continua, poi ripeti il campione','Resultat nicht konform: Prozess läuft weiter, dann Probe wiederholen'):acL('Il laboratorio sta analizzando il campione','Das Labor analysiert die Probe'),sub:acL('Tablet → scheda “Campioni”','Tablet → Reiter „Proben“')}}
 return {k:'row',ic:'tab',tab:1,title:full}}

/* ---------- riquadro dell'obiettivo ---------- */
function uxRender(){const el=uxEl('button','uxo'),o=UX.o,on=!!o&&VIEW==='fp'&&!PL.sg&&$('#modal').hidden;el.hidden=!on;if(!on){UX.sig='';return}
 const tabOn=$('#app').classList.contains('tab-on');let sub=o.sub||'',key='',go='',ang=null;
 if(o.k==='go'&&o.h){const h=o.h,q=hsPos(h),dx=q.x-PL.x,dz=q.z-PL.z,d=Math.hypot(dx,dz),df=h.fl-PL.fl,reach=hsReach(h);
  const where=h.lbl()+' · '+(df?(df>0?'▲ ':'▼ ')+t(FLOORN[h.fl]):Math.max(1,Math.round(d))+' m');
  if(UX.walk){sub=where+' · '+acL('ti accompagno','ich begleite dich');key='Esc';go=acL('Fermati','Stopp')}
  else if(reach&&W3.foc===h){sub=where;key=uxTouch()?'':'E';go=gmVerb(h.id)}
  else if(reach)sub=where+' · '+acL('guarda il cerchio giallo','schau zum gelben Kreis');
  else{sub=where;key=uxTouch()?'':'Q';go=MODE==='exam'?'':acL('Portami lì','Bring mich hin')}
  ang=Math.atan2(dx,-dz)+PL.ry;
  if(df!==0){const lf=cartHeavy()?HSI['lift:'+PL.fl]:null;if(lf)ang=Math.atan2(lf.x-PL.x,-(lf.z-PL.z))+PL.ry;else{const S=STAIRS[df>0?PL.fl:PL.fl-1];if(S){const z=df>0?S.za-S.dir*.5:S.zb+S.dir*.5;ang=Math.atan2(S.sx-PL.x,-(z-PL.z))+PL.ry}}}}
 else if(o.k==='wait'&&o.fn){key=uxTouch()?'':'Q';go=acL('Dettagli','Details')}
 else if(o.k==='act'){key=uxTouch()?'':'Q';go=acL('Chiama','Rufen')}
 else if(o.k==='hmi'){key=uxTouch()?'':'Q';go=acL('Mostrami','Zeig mir')}
 else if(o.tab&&!tabOn){key=uxTouch()?'':'Tab';go='Tablet'}
 const sig=[o.k,o.title,sub,key,go,o.pct!=null?Math.round(o.pct*40):'',LANG].join('|');
 if(sig!==UX.sig){UX.sig=sig;el.className='k-'+o.k;el.setAttribute('aria-label',o.title+(sub?' · '+sub:''));
  el.innerHTML=`<i class="ic"><svg viewBox="0 0 24 24">${UXIC[o.ic]||UXIC.go}</svg></i><span class="tx"><b>${esc(o.title)}</b>${sub?`<small>${esc(sub)}</small>`:''}${o.pct!=null?`<u><s style="width:${Math.round(clamp(o.pct,0,1)*100)}%"></s></u>`:''}</span>${key||go?`<span class="do">${key?`<kbd>${key}</kbd>`:''}${go?`<em>${esc(go)}</em>`:''}</span>`:''}`}
 const sv=el.querySelector('.ic svg');if(sv)sv.style.transform=ang!=null?`rotate(${ang}rad)`:''}
function uxDo(){const o=UX.o;if(!o||gmBlocked()||VIEW!=='fp')return;if(UX.walk){uxWalkStop();return}
 if(o.k==='go'&&o.h){if(hsReach(o.h)){UX.auto=0;gmUse(o.h.id)}else uxWalkTo(o.h,false);return}
 if(o.fn){o.fn();return}if(o.k==='hmi'){if(o.q)showMe(o.q);return}if(o.tab)uxTablet(o)}
/* Only explicit navigation may select a tablet tab. Deferred focus is scoped to the visible panel. */
function uxFocusTablet(k,selector,flash=false){requestAnimationFrame(()=>{
 if(!GM.started||GM.over||GM.tt!==k||!$('#app').classList.contains('tab-on'))return;
 const panel=$('#tt-'+k),el=$(selector);if(!panel||panel.hidden||!el||!panel.contains(el))return;
 try{el.scrollIntoView({block:flash?'center':'start'})}catch(e){}if(flash){el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),2600)}})}
function uxTablet(o){const k=(o&&o.tt)||'br',focus=o&&o.focus;gmTablet(true);ttab(k);if(focus||k==='br')uxFocusTablet(k,focus||'#step',!!focus)}

/* ---------- ogni quarto di secondo: obiettivo, scia, sguardo, collega ---------- */
function uxTick(){const app=$('#app');app.classList.toggle('ux-g',GM.started&&!GM.over&&guided());UX.o=uxObjective();const o=UX.o;
 if(GM.started&&!GM.over&&guided())wayTo(o&&o.k==='go'&&o.h?o.h.id:null);
 if(UX.face)uxFace();
 if(GM.started&&!GM.over){const s=ST[SIM.stepI],id=s?s.id:'-';if(UX.step!==id){const first=UX.step==null;UX.step=id;if(!first&&s&&guided())uxStepIntro(s);if(!first&&s&&app.classList.contains('tab-on')&&GM.tt==='br')uxFocusTablet('br','#step')}uxIdle(o)}else UX.step=null}
function uxStepIntro(s){const w=typeof WHY!=='undefined'?WHY[s.id]:null;uxSay(s.id+' · '+t(s.op)+(w?'. '+w[0]:''),s.id+' · '+(LANG==='de'?t(s.op):s.op)+(w?'. '+w[1]:''))}
/* fermo da un po' davanti allo stesso obiettivo: il collega ricorda come proseguire (una volta per obiettivo) */
function uxIdle(o){if(!o||!guided()||gmBlocked()||UX.walk||o.k==='wait'){UX.idle=0;return}const key=o.k+'|'+o.title,p=UX.lastPos,moved=!p||Math.hypot(PL.x-p.x,PL.z-p.z)>.4||Math.abs(uxWrap(PL.ry-p.ry))>.5;
 if(key!==UX.idleKey||moved||$('#app').classList.contains('tab-on')){UX.idleKey=key;UX.idle=0;UX.lastPos={x:PL.x,z:PL.z,ry:PL.ry};return}
 UX.idle+=.25;if(UX.idle>24&&!UX.hinted[key]){UX.hinted[key]=1;
  if(o.k==='go'&&o.h&&!hsReach(o.h))uxSay(uxTouch()?'Tocca il riquadro in alto: ti accompagno io fino a lì.':'Premi Q oppure clicca il riquadro in alto: ti accompagno io fino a lì.',uxTouch()?'Tippe oben auf die Anzeige: ich begleite dich dorthin.':'Drücke Q oder klicke oben auf die Anzeige: ich begleite dich dorthin.');
  else if(o.k==='go')uxSay(uxTouch()?'Ci sei: tocca il cerchio giallo per usarlo.':'Ci sei: guarda il cerchio giallo e premi E.',uxTouch()?'Du bist da: tippe auf den gelben Kreis.':'Du bist da: schau zum gelben Kreis und drücke E.');
  else if(o.tab)uxSay(uxTouch()?'Il prossimo passo è sul tablet: tocca il riquadro in alto.':'Il prossimo passo è sul tablet: premi Tab.',uxTouch()?'Der nächste Schritt ist auf dem Tablet: tippe oben auf die Anzeige.':'Der nächste Schritt ist auf dem Tablet: drücke Tab.');
  else if(o.k==='act')uxSay(uxTouch()?'Tocca il riquadro in alto per chiamare il collega.':'Premi Q per chiamare il collega.',uxTouch()?'Tippe oben auf die Anzeige, um den Kollegen zu rufen.':'Drücke Q, um den Kollegen zu rufen.')}}

/* ---------- all'ingresso si guarda l'obiettivo (o il primo tratto del percorso) ---------- */
function uxFace(){const o=UX.o;if(VIEW!=='fp')return;UX.face=0;if(!o||!o.h)return;const q=hsPos(o.h);let tx=null,tz=null,ty=null;
 const sameRoom=o.h.fl===PL.fl&&(PL.fl>0||roomOf(PL)===roomOf({x:q.x,z:q.z,fl:0}));
 if(sameRoom&&Math.hypot(q.x-PL.x,q.z-PL.z)<9){tx=q.x;tz=q.z;ty=q.y}
 else{try{const p=route({x:PL.x,z:PL.z,fl:PL.fl},{x:q.x,z:q.z,fl:o.h.fl}).find(p=>Math.hypot(p.x-PL.x,p.z-PL.z)>.9);if(p){tx=p.x;tz=p.z}}catch(e){}}
 if(tx==null)return;const dx=tx-PL.x,dz=tz-PL.z,d=Math.hypot(dx,dz);if(d<.3)return;PL.ry=Math.atan2(-dx,-dz);PL.pt=ty!=null?clamp(Math.atan2(ty-(FLY[PL.fl]+PL.eye),Math.max(.8,d)),-.3,.14):0}

/* ---------- «ti accompagno»: cammino lungo il percorso vero, interrompibile ---------- */
function uxWalkTo(h,use){if(MODE==='exam'){toast(t('In esame ci vai a piedi'));return false}if(PL.lift||PL.sg||PL.st!=null||(typeof FXS!=='undefined'&&FXS.job))return false;
 let tg=h;if(h.fl!==PL.fl&&cartHeavy()){const l=HSI['lift:'+PL.fl];if(l){tg=l;use=true}}
 const sp=hsSpot(tg),me={x:PL.x,z:PL.z,fl:PL.fl},d=Math.hypot(sp.x-PL.x,sp.z-PL.z);let R=null;
 const near=sp.fl===PL.fl&&(d<4.5||(PL.fl===0&&roomOf(me)===roomOf(sp)&&roomOf(me)!=='prod'));
 if(near)R=[{x:sp.x,z:sp.z,fl:sp.fl,y:FLY[sp.fl]}];else try{R=route(me,{x:sp.x,z:sp.z,fl:sp.fl})}catch(e){R=null}
 if(!R||!R.length){uxJump(tg,sp,use);return true}
 UX.walk={h:tg,sp,R,i:0,use,near,d:0,sd:0,best:1e9,stall:0};UX.turn=null;uxSkip(true);UX.sig='';return true}
function uxWalkStop(){const w=UX.walk;if(!w)return;UX.walk=null;uxSkip(false);UX.sig='';
 /* fermato a metà scala: si prosegue con le scale normali del gioco */
 const p=w.R[w.i];if(p&&p.st){const up=p.y>PL.y,S=STAIRS[up?p.fl-1:p.fl];if(S){PL.st=S.f;PL.fl=S.f;PL.ss=clamp((PL.z-S.za)/(S.zb-S.za),.02,.98)}}else PL.y=FLY[PL.fl]}
function uxJump(h,sp,use){uxSkip(false);UX.walk=null;$('#fade').classList.add('on');setTimeout(()=>{teleport({x:sp.x,z:sp.z,fl:sp.fl},sp.ry);PL.pt=sp.pt;advance(1);$('#fade').classList.remove('on');UX.sig='';if(use)setTimeout(()=>{if(hsReach(h)){UX.auto=performance.now();gmUse(h.id)}},160)},240)}
function uxSkip(on){const b=uxEl('button','uxskip');b.hidden=!on;if(on){b.textContent=acL('Salta il tragitto','Weg überspringen')+' ➜';b.onclick=()=>{const w=UX.walk;if(w)uxJump(w.h,w.sp,w.use)}}}
function uxWalkTick(dt){const w=UX.walk;if(!w||gmBlocked())return;
 if(KEYS.KeyW||KEYS.KeyA||KEYS.KeyS||KEYS.KeyD||KEYS.ArrowUp||KEYS.ArrowDown||KEYS.ArrowLeft||KEYS.ArrowRight||Math.hypot(W3.joy.x,W3.joy.y)>.25){uxWalkStop();return}
 const V=typeof crewDemoFast==='function'&&crewDemoFast()?5.2:3.2;let step=V*dt;
 while(step>0&&w.i<w.R.length){const p=w.R[w.i],dx=p.x-PL.x,dz=p.z-PL.z,dy=p.y-PL.y,d=Math.hypot(dx,dz,dy);
  if(d<=step){PL.x=p.x;PL.z=p.z;PL.y=p.y;PL.fl=p.fl;step-=d;w.i++;w.best=1e9;w.stall=0}
  else{PL.x+=dx/d*step;PL.z+=dz/d*step;PL.y+=dy/d*step;if(p.st)PL.fl=dy>0?p.fl-1:p.fl;
   if(w.near){const c=collide(PL.x,PL.z,PL.fl);PL.x=c[0];PL.z=c[1]}
   if(Math.hypot(dx,dz)>.05)PL.ry+=uxWrap(Math.atan2(-dx,-dz)-PL.ry)*Math.min(1,dt*7);PL.pt+=((p.st?(dy>0?.2:-.3):0)-PL.pt)*Math.min(1,dt*5);
   const left=Math.hypot(p.x-PL.x,p.z-PL.z,p.y-PL.y);if(left<w.best-.01){w.best=left;w.stall=0}else w.stall+=dt;step=0}}
 w.d+=V*dt;PL.bob+=dt*9.5;if(w.d-w.sd>.78){w.sd=w.d;const p=w.R[Math.min(w.i,w.R.length-1)];if(typeof sfx==='function')sfx(PL.fl>0||(p&&p.st)?'stepm':'step')}
 if(w.stall>1.4){uxJump(w.h,w.sp,w.use);return}                                  /* mai bloccati: si arriva comunque */
 if(w.i>=w.R.length){UX.walk=null;uxSkip(false);UX.sig='';PL.y=FLY[PL.fl];UX.turn={ry:w.sp.ry,pt:w.sp.pt,t:0,h:w.h,use:w.use}}}
function uxTurnTick(dt){const u=UX.turn;if(!u)return;u.t+=dt;const k=Math.min(1,dt*9);PL.ry+=uxWrap(u.ry-PL.ry)*k;PL.pt+=(u.pt-PL.pt)*k;
 if(u.t>.42||Math.abs(uxWrap(u.ry-PL.ry))<.03){PL.ry=u.ry;PL.pt=u.pt;UX.turn=null;if(u.use&&hsReach(u.h)&&!gmBlocked()){UX.auto=performance.now();gmUse(u.h.id)}}}

/* ---------- verifica a 4 occhi: una chiamata, poi il collega fa il suo ---------- */
function uxVerSign(s){esign({mean:'Verificato',ref:s.id,user:F.sig.ver,verOf:s.opBy,done:u=>{s.verBy=u;sign('ver');updateUI();saveNow()}})}
function uxVerify(){const s=ST[SIM.stepI];if(!s||!s.ver||s.done)return;if(!s.op1){toast(acL('Prima firma tu la riga: il collega verifica dopo','Zuerst visierst du den Schritt: der Kollege prüft danach'));return}UX.ver=s.id;if(gmVerify(s)){UX.ver=null;uxVerSign(s)}}

/* ---------- il collega che affianca: sottotitolo e, se il dispositivo ha una voce, parlato ---------- */
function uxSay(it,de,o){o=o||{};const tx=acL(it,de);if(!tx||!GM.started||GM.over)return;if(UX.q.length>2)UX.q.length=2;UX.q.push({tx,ms:o.ms||clamp(2400+tx.length*52,3600,11000),voice:o.voice!==false});if(!UX.say)uxSayNext()}
function uxSayNext(){const l=UX.q.shift(),el=uxEl('div','uxb');el.setAttribute('role','status');if(!l){UX.say=null;el.classList.remove('on');return}UX.say=l;
 if(typeof mhNote==='function')mhNote('trainer',l.tx);
 el.innerHTML=`<i>A</i><div><small>Alex · ${acL('ti affianca','begleitet dich')}</small><span>${esc(l.tx)}</span></div>`;el.classList.add('on');
 if(l.voice&&typeof cpSpeak==='function'){try{cpSpeak(l.tx,1.02)}catch(e){}}clearTimeout(UX.sayT);UX.sayT=setTimeout(uxSayNext,l.ms)}

/* ---------- tablet: scheda «Ordine», si apre sulla riga in corso, le altre operazioni a richiesta ---------- */
function uxOrd(){const el=$('#tt-ord');if(!el)return;const j=FLD.judged.doc,dn=j!=null;
 el.innerHTML=`<div class="ux-ord"><h3>${acL('Ordine di produzione','Produktionsauftrag')}</h3><p>${acL('Prima di iniziare si confrontano ordine, numero di lotto e versione del batch record: si lavora solo con documenti in vigore.','Vor dem Start werden Auftrag, Chargennummer und Version des Batch Records verglichen: gearbeitet wird nur mit gültigen Dokumenten.')}</p>
  <button class="b big ${dn?'':'acc'}" id="ux-doc">${dn?acL('Rivedi il confronto','Vergleich ansehen'):acL('Confronta ordine e batch record','Auftrag und Batch Record vergleichen')}</button>
  ${dn?`<p class="okt">✓ ${acL('Controllo registrato','Kontrolle erfasst')}: ${t(j==='ok'?'Conforme':'Non conforme')}</p>`:''}</div>`;$('#ux-doc').onclick=()=>gmDoc()}
function uxPhases(){const ul=$('#phases');if(!ul||ul.querySelector('.ux-more'))return;ul.classList.toggle('all',UX.allPh);const li=document.createElement('li');li.className='ux-more';li.innerHTML=`<button type="button">${UX.allPh?acL('Solo l’operazione in corso','Nur die laufende Operation'):acL('Tutte le operazioni del lotto','Alle Operationen der Charge')} ${UX.allPh?'▴':'▾'}</button>`;li.firstChild.onclick=()=>{UX.allPh=!UX.allPh;li.remove();uxPhases()};ul.appendChild(li)}

/* ---------- agganci al gioco esistente ---------- */
{/* tablet: quinta scheda */
 const tb=$('#ttabs'),bt=document.createElement('button');bt.dataset.tt='ord';bt.textContent=acL('Ordine','Auftrag');bt.onclick=()=>ttab('ord');tb.insertBefore(bt,tb.firstChild.nextSibling||null);
 const pn=document.createElement('div');pn.className='tpan';pn.id='tt-ord';pn.hidden=true;$('#tt-br').parentNode.insertBefore(pn,$('#tt-dev'));
 const tt0=ttab;ttab=function(k){if(k!=='ord'){$('#tt-ord').hidden=true;tt0(k);return}GM.tt='ord';$$('#ttabs button').forEach(b=>b.classList.toggle('on',b.dataset.tt==='ord'));for(const q of['br','dev','smp','man'])$('#tt-'+q).hidden=true;$('#tt-ord').hidden=false;uxOrd()};
 const sl0=setLang;setLang=function(l){sl0(l);bt.textContent=acL('Ordine','Auftrag');UX.sig='';if(GM.tt==='ord')uxOrd()};
 const rb0=renderBR;renderBR=function(){rb0();try{uxPhases()}catch(e){}};
 const gt0=gmTablet;gmTablet=function(on){const a=$('#app'),was=a.classList.contains('tab-on');gt0(on);if(!was&&a.classList.contains('tab-on')&&GM.started&&GM.tt==='br')uxFocusTablet('br','#step');UX.sig=''};
 /* Esc: prima schede e pannelli (come prima), poi il tragitto, poi il tablet */
 const e0=gmEsc;gmEsc=function(){const a=$('#app');if(gmBlocked()||PL.sg||a.classList.contains('dcs-on')){e0();return}if(UX.walk){uxWalkStop();return}if(a.classList.contains('tab-on')){gmTablet(false);return}e0()};
 /* un clic col puntatore non deve lasciare il fuoco sul tasto: altrimenti Tab e Spazio non arrivano più al gioco */
 addEventListener('click',e=>{const b=e.target&&e.target.closest?e.target.closest('button'):null;if(b&&e.detail>0&&document.activeElement===b)b.blur()},true);
 addEventListener('keydown',e=>{const tg=e.target;if(tg&&/INPUT|TEXTAREA|SELECT/.test(tg.tagName))return;if(e.code==='KeyQ'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&GM.started&&!GM.over){e.preventDefault();uxDo()}});
 /* trackpad: due dita per guardarsi intorno (la scena segue le dita); la rotella del mouse a scatti si ignora */
 $('#c').addEventListener('wheel',e=>{if(VIEW!=='fp'||PL.sg||gmBlocked()||e.deltaMode!==0||e.ctrlKey)return;if(e.deltaX===0&&Math.abs(e.deltaY)>=50&&Number.isInteger(e.deltaY))return;if(UX.walk)uxWalkStop();if(typeof fpLook==='function')fpLook(-e.deltaX*.0032,-e.deltaY*.0028);else{PL.ry-=e.deltaX*.0032;PL.pt=clamp(PL.pt-e.deltaY*.0028,-1.25,1.25)}},{passive:true});
 uxEl('button','uxo').onclick=()=>uxDo();
 /* verifica: chiunque la chieda (tablet o riquadro), all'arrivo del collega si conclude da sola */
 const gv0=gmVerify;gmVerify=function(s){const r=gv0(s);if(!r&&FLD.op2.st==='coming'&&FLD.op2.for===s.id)UX.ver=s.id;return r};
 const oo0=onOp2;onOp2=function(){oo0();const id=UX.ver;if(!id)return;setTimeout(()=>{const s=ST[SIM.stepI];if(!s||s.id!==id||s.done||!s.op1||gmBlocked())return;UX.ver=null;if(gmVerify(s)){uxVerSign(s);if(typeof pop==='function')pop(acL('OP2 ha verificato e firmato','OP2 hat geprüft und visiert'))}},700)};
 /* segnaposto lontano o pillola: si cammina invece di sparire e riapparire */
 const hg0=hsGo;hsGo=function(h){if(window.HXDBG&&HXDBG.MAN&&HXDBG.MAN[h.id])return hg0(h);/* valvole e pinze: la mano li manipola (sim/hands.js) */if(MODE==='exam'||PL.lift||PL.sg)return false;return uxWalkTo(h,true)};
 gmGoWay=function(){const h=W3.way?HSI[W3.way]:null;if(h)uxWalkTo(h,false)};
 /* un secondo uso che annullerebbe ciò che la riga chiede (valvola, pinza): mai per sbaglio */
 /* (rimosso: la conferma prima di annullare valvola/pinza è gestita dalla manipolazione in sim/hands.js) */
 /* ogni quarto di secondo, dopo il calcolo del gioco; ogni fotogramma per freccia, cammino e sguardo */
 const gw0=gmGuideWay;gmGuideWay=function(){gw0();try{uxTick()}catch(e){console.error('ux',e)}};
 const pre0=worldPre;worldPre=function(dt){if(W3.ok&&VIEW==='fp'){try{uxWalkTick(Math.max(dt,Math.min(.25,W3.rdt||dt)));uxTurnTick(dt)}catch(e){console.error('ux walk',e);UX.walk=null}}pre0(dt);if(UX.walk&&cam)cam.position.y+=Math.sin(PL.bob)*.02};
 const post0=worldPost;worldPost=function(dt){post0(dt);try{uxRender()}catch(e){}};
 /* ingresso: subito l'obiettivo e lo sguardo giusto, poi il benvenuto */
 const ga0=gtaAfter;gtaAfter=function(fresh){ga0(fresh);UX.step=null;UX.walk=null;UX.turn=null;UX.q.length=0;UX.hinted={};try{UX.o=uxObjective();UX.face=1;uxFace()}catch(e){}UX.face=1;
  if(fresh&&guided())setTimeout(()=>uxSay(uxTouch()?'Ciao, sono Alex: oggi ti affianco io. In alto vedi sempre cosa fare: toccalo e ti ci porto.':'Ciao, sono Alex: oggi ti affianco io. In alto vedi sempre cosa fare: con Q ti ci porto, con E usi quello che hai davanti.',uxTouch()?'Hallo, ich bin Alex und begleite dich heute. Oben siehst du immer, was zu tun ist: tippe darauf, und ich bringe dich hin.':'Hallo, ich bin Alex und begleite dich heute. Oben siehst du immer, was zu tun ist: mit Q bringe ich dich hin, mit E benutzt du, was vor dir ist.'),900)};
 /* comandi a schermo all'ingresso: aggiunti Q e le due dita */
 gtaHint=function(){let h=$('#gt-hint');if(!h){h=document.createElement('div');h.id='gt-hint';$('#stage').appendChild(h)}
  h.innerHTML=gtaTouch()?`<span><i class="j"></i>${acL('cammina','gehen')}</span><span><i class="d"></i>${acL('trascina per guardare','ziehen: umsehen')}</span><span><i class="u"></i>${acL('tocca i cerchi per usare','Kreise antippen: benutzen')}</span>`
   :`<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>${acL('cammina','gehen')}</span><span><kbd>←</kbd><kbd>→</kbd>${acL('gira · oppure trascina o scorri con due dita','drehen · oder ziehen bzw. mit zwei Fingern wischen')}</span><span><kbd class="y">E</kbd>${acL('usa','benutzen')}</span><span><kbd class="y">Q</kbd>${acL('portami all’obiettivo','zum Ziel bringen')}</span><span><kbd>Tab</kbd>Tablet</span><span><kbd>M</kbd>${acL('impianto','Anlage')}</span>`;
  h.classList.add('on');clearTimeout(GTA.ht);GTA.ht=setTimeout(()=>h.classList.remove('on'),9000)}}
window.UXDBG={UX,uxObjective,uxWalkTo,uxDo};

/* ================= TABLET INDUSTRIALE: CORNICE, BARRA DI STATO, «CLICCA QUI» =================
   Il tablet è un oggetto riconoscibile: cornice con paraurti, fotocamera e marcatura di simulazione (nessuna certificazione del dispositivo), barra di stato con ora e operatore, intestazione dell'applicazione.
   Riposto, spunta dal bordo in basso a sinistra: si vede sempre dov'è. */
{const br=$('#brw'),scr=br.querySelector('.scr');
 if(typeof ASSET!=='undefined'&&typeof ASSET.bio_tablet_frame==='string'&&ASSET.bio_tablet_frame.startsWith('data:image/webp;base64,')){br.style.setProperty('--bio-tablet-frame','url("'+ASSET.bio_tablet_frame+'")');br.classList.add('bio-skin')}
 for(const c of['ux-cam','ux-led','ux-bump t','ux-bump b']){const i=document.createElement('i');i.className=c;br.appendChild(i)}
 const mk=document.createElement('b');mk.className='ux-mark';const revision=(document.querySelector('meta[name="bio-build"]')?.content||'local').split(' ')[0];mk.textContent='BIO · '+revision;mk.title='BIO build '+revision;br.appendChild(mk);
 const sb=document.createElement('div');sb.id='ux-sb';scr.insertBefore(sb,scr.firstChild);const ab=document.createElement('div');ab.id='ux-ab';scr.insertBefore(ab,sb.nextSibling);
 const nv=document.createElement('div');nv.id='ux-nav';nv.innerHTML='<button type="button" id="ux-put"></button>';br.appendChild(nv);$('#ux-put').onclick=()=>gmTablet(false);
 const pk=uxEl('button','uxtab');pk.hidden=true;pk.onclick=()=>gmTablet(true)}
function uxTabletStatus(){
 const sb=$('#ux-sb'),put=$('#ux-put');if(!sb||!put)return;
 // Initialize on explicit UI events, not on process/guide ticks. Keep the nodes stable.
 if(!sb.querySelector('[data-ux-clock]'))sb.innerHTML='<b class="bio-tablet-brand">BIO</b><span class="bio-sim-mark" data-ux-sim></span><span class="sp"></span><span data-ux-mode></span><span data-ux-operator></span><b data-ux-clock></b>';
 const write=(node,value)=>{value=String(value??'');if(node&&node.textContent!==value)node.textContent=value};
 const on=GM.started&&!GM.over;
 write(sb.querySelector('[data-ux-sim]'),acL('SIMULAZIONE','SIMULATION'));
 write(sb.querySelector('[data-ux-mode]'),on?(typeof mhModeLabel==='function'?mhModeLabel():MODE):'');
 write(sb.querySelector('[data-ux-operator]'),on?(F.login||F.sig?.op||''):'');
 write(sb.querySelector('[data-ux-clock]'),$('#clk')?.textContent||'—');
 if(put.dataset.lang!==LANG||!put.textContent.trim()){put.innerHTML=`${acL('Riponi il tablet','Tablet wegstecken')} <kbd>Esc</kbd>`;put.dataset.lang=LANG}
}
function uxChrome(){uxTabletStatus();const s=ST[SIM.stepI],on=GM.started&&!GM.over,pk=$('#uxtab');if(!pk)return;pk.hidden=!on;if(!on){UX.chromeSig='';return}
 const sig=[LANG,s?s.id:'',uxTouch()].join('|');if(sig===UX.chromeSig)return;
 if(typeof tosHead!=='function')$('#ux-ab').innerHTML=`<i>eBR</i><div><b>${acL('Batch record elettronico','Elektronischer Batch Record')}</b><small>MBR-SIM-APAP-001 · ${acL('Lotto','Charge')} SIM-0001</small></div>`;
 pk.innerHTML=`<span><div>Tablet<small>${s?esc(s.id)+' · ':''}Batch Record</small></div>${uxTouch()?'':'<kbd>Tab</kbd>'}</span>`;pk.setAttribute('aria-label',acL('Apri il tablet','Tablet öffnen'));UX.chromeSig=sig}
/* quale comando evidenziare adesso */
function uxSpotTarget(){const o=UX.o;if(!o||!GM.started||GM.over||!guided()||VIEW!=='fp')return null;const tabOn=$('#app').classList.contains('tab-on'),here=acL('Clicca qui','Hier klicken');
 if(!$('#card').hidden){if($('#card .ppe-locker')){const need=$('#card [data-ppe-needed="true"]');if(need)return {el:need,tx:acL('Indossa questo DPI','Diese PSA anziehen')};const done=$('#card [data-cb="1"]');if(done&&!done.disabled&&$('#card .locker-task.ready'))return {el:done,tx:acL('Continua con il prossimo passo','Weiter zum nächsten Schritt')}}return null}
 if(gmBlocked())return null;
 if(o.tab){if(!tabOn){const d=document.querySelector('[data-dock="tablet"]');return {el:d&&d.offsetParent?d:$('#tabbtn'),tx:acL('Apri il tablet','Tablet öffnen')}}
  const want=o.tt||'br';if(GM.tt!==want)return {el:$('#ttabs [data-tt="'+want+'"]'),tx:acL('Apri questa scheda','Diesen Reiter öffnen')};
  if(want==='ord')return {el:$('#ux-doc'),tx:here};
  if(o.focus){let el=$(o.focus);if(o.focus==='#step .chk'){const c=[...$$('#step .chk input')].find(x=>!x.checked&&!x.disabled);el=c?c.closest('li'):el}return el&&!el.disabled?{el,tx:here}:null}}
 return null}
function uxSpot(){const cm=uxEl('div','uxcm',document.body),cl=uxEl('div','uxcl',document.body),tg=UX.spot,el=tg&&tg.el;let r=el&&el.isConnected?el.getBoundingClientRect():null;if(r&&(r.width<4||r.height<4))r=null;
 if(r){const sc=el.closest('.tpan,.cbd,.sbody');if(sc){const c=sc.getBoundingClientRect();if(r.bottom<c.top+6||r.top>c.bottom-6){if(UX.spotEl!==el){UX.spotEl=el;try{el.scrollIntoView({block:'center'})}catch(e){}}r=null}}}
 if(!r){cm.hidden=cl.hidden=true;if(!el)UX.spotEl=null;return}UX.spotEl=el;cm.hidden=cl.hidden=false;const p=5;cm.style.left=(r.left-p)+'px';cm.style.top=(r.top-p)+'px';cm.style.width=(r.width+p*2)+'px';cm.style.height=(r.height+p*2)+'px';
 if(cl.textContent!==tg.tx)cl.textContent=tg.tx;const below=r.bottom+46<innerHeight;cl.classList.toggle('up',!below);cl.style.left=clamp(r.left+6,8,innerWidth-190)+'px';cl.style.top=(below?r.bottom+13:r.top-42)+'px'}
{const tk0=uxTick;uxTick=function(){tk0();try{uxChrome();UX.spot=uxSpotTarget();const pk=$('#uxtab');if(pk)pk.classList.toggle('pulse',!!(UX.o&&UX.o.tab&&guided()))}catch(e){console.error('ux chrome',e)}};
 const rn0=uxRender;uxRender=function(){rn0();try{uxSpot()}catch(e){}}}

/* ================= LINGUA: TEDESCO PREDEFINITO =================
   La dimostrazione è in tedesco: all'avvio l'interfaccia parte in tedesco, la scelta resta salvata sul dispositivo. */
{const K='pharma-lang-v1',sl1=setLang;setLang=function(l){sl1(l);try{localStorage.setItem(K,l)}catch(e){}};
 let l0='de';try{const s=localStorage.getItem(K);if(s==='it'||s==='de')l0=s}catch(e){}LANG=l0;document.documentElement.lang=l0;
 const gb0=gmBoot;gmBoot=function(){gb0();try{sl1(LANG)}catch(e){console.error('lang',e)}}}

/* ================= TEDESCO: verbi di interazione ================= */
{const V={'Leggi il cartellino':'Statusschild lesen','Apri il pannello locale':'Vor-Ort-Panel öffnen','Siediti alla stazione DCS':'An der DCS-Station Platz nehmen','Leggi l’etichetta':'Etikett lesen','Chiama il montacarichi':'Lastenaufzug rufen','Parla':'Sprechen','Apri l’armadietto':'Spind öffnen','Usa la bilancia':'Waage benutzen','Consegna i campioni':'Proben abgeben','Apri la valvola':'Ventil öffnen','Chiudi la valvola':'Ventil schliessen','Collega la pinza di terra':'Erdungsklemme anschliessen','Scollega la pinza di terra':'Erdungsklemme lösen','Guarda dal vetro spia':'Durch das Schauglas schauen','Preleva il campione':'Probe entnehmen','Accendi l’aspirazione':'Absaugung einschalten','Spegni l’aspirazione':'Absaugung ausschalten','Usa la stazione di carico':'Beschickungsstation benutzen','Usa':'Benutzen'};
 for(const k in V)if(DE[k]==null)DE[k]=V[k]}
{const o=$('#uxo');if(o)o.remove();const st=document.createElement('style');st.textContent='#uxo{display:none!important}';document.head.appendChild(st);const ru=uxRender;uxRender=function(){try{const e=document.getElementById('uxo');if(e)e.remove()}catch(x){}try{uxSpot()}catch(x){}}}

/* ================= VORFÜHRUNG DURCH ALEX =================
   Alex geht zu den Bedienpunkten des Moduls, dreht sich dem Gerät zu, erklärt auf Deutsch (Untertitel und, wenn das
   Gerät eine Stimme hat, gesprochen) und markiert den Punkt. Die Vorführung ist von der Simulation getrennt:
   sie verändert keinen Prozesszustand, damit der Lauf des Lernenden unberührt bleibt. */
const UXD={run:null,steps:{
 m1:[['ppe','Hier ist dein Spind. Zuerst ziehst du die Basis-PSA an: Overall, Sicherheitsschuhe, Helm und Schutzbrille. Ohne PSA geht in der Produktion nichts.'],['bal','Das ist die Waage der Wägekabine. Du tarierst, dosierst bis zur Sollmenge und bestätigst. Danach wird das Gebinde sofort etikettiert.'],['lab','Hier gibst du Proben ab. Jede Probe muss beschriftet sein, sonst nimmt das Labor sie nicht an.']],
 m2:[['tag:HY1','Das ist das Statusschild des Hydrierreaktors HY1. Vor jeder Benutzung prüfst du Reinigungsstatus und Gültigkeit.'],['sg:HY1','Durch das Schauglas siehst du, was im Reaktor wirklich passiert. Was du siehst, trägst du später im Chargenprotokoll ein.'],['pan:HY1','Am lokalen Panel bedienst du den Reaktor. Wasserstoff nur nach bestandener Dichtheitsprüfung.']],
 m3:[['tag:R1','Reaktor R1: Statusschild lesen, dann erst dosieren.'],['mv:V-1501','Das ist das Handventil V-1501 für die Dosierung. Ist es zu, fliesst nichts, auch wenn die Steuerung dosieren will.'],['insp:Z1','An der Zentrifuge Z1 prüfst du Tuch und Deckel, bevor du startest.']],
 m4:[['tag:R2','Reaktor R2 für die Rekristallisation: zuerst das Statusschild.'],['insp:F1','Am Heissfilter F1 prüfst du die Kerzen.'],['seed','Hier an R3 gibst du die Impfkristalle zu, im richtigen Temperaturfenster.']],
 m5:[['insp:N1','Nutsche N1: Filterboden und Austragstür kontrollieren.'],['mv:V-2101','Ventil V-2101 öffnest du, bevor du die Suspension auf die Nutsche gibst.'],['insp:S1','Das Sieb S1 kontrollierst du vor und nach der Benutzung.']]}};
function uxAlexActive(){return GM.started&&!GM.over&&guided()&&!!NPC.trainer}
function uxAlexDist(a,b){return Math.hypot(a.x-b.x,a.z-b.z)}
function uxAlexNear(a,b,limit=2.8){return a.fl===b.fl&&uxAlexDist(a,b)<=limit&&navClear(a,b,b.fl)}
function uxAlexHalt(n){n.path=[];n.to=null;n.cb=null;n.face=null;if(n.m){n.m.LL.rotation.x=n.m.LR.rotation.x=n.m.AR.rotation.x=0;if(!n.clip)n.m.AL.rotation.x=0}}
/* Where the trainer stands by the trainee: in front of him, about 36 degrees off his view axis (inside the picture, out of his walk path), on his left first
   (the right side of the screen carries the tablet buttons and her subtitle), then further round to the side, behind him last, dead ahead never.
   Just under 2 m shows the whole figure; closer only when there is no room. The order is the preference (PL.ry + pi = his view, -k = his left). */
function uxAlexStances(n){const p=PL,out=[];let i=0;for(const k of[-6.4,6.4,-5.6,5.6,-4.5,4.5,-7.2,7.2,-3.4,3.4,-2,2,-1,1,0])for(const radius of[1.95,2.5,1.5]){const a=p.ry+k*Math.PI/8,q={x:p.x+Math.sin(a)*radius,z:p.z+Math.cos(a)*radius,fl:p.fl,c:i++*.12};if(navFree(q.x,q.z,q.fl)&&navClear(p,q,q.fl))out.push(q)}return n?out.sort((a,b)=>uxAlexDist(n,a)+a.c-uxAlexDist(n,b)-b.c):out}
function uxAlexReset(){if(!uxAlexActive())return false;const n=NPC.trainer,q=uxAlexStances(null)[0];uxAlexHalt(n);if(!q)return false;Object.assign(n,{x:q.x,z:q.z,fl:q.fl,y:FLY[q.fl],ry:Math.atan2(PL.x-q.x,PL.z-q.z),turn:false,vis:true});return true}
function uxAlexTick(){const n=NPC.trainer;if(!n)return;if(!uxAlexActive()){if(n.path.length)uxAlexHalt(n);return}n.vis=true;
 // Never replan while a ramp or its landing is being traversed.
 if(n.path.length&&(n.path[0].st||Math.abs(n.y-FLY[n.fl])>.06||!navFree(n.x,n.z,n.fl)))return;
 if(gmBlocked()||VIEW!=='fp'||PL.st!=null||PL.lift||PL.sg){if(n.path.length)uxAlexHalt(n);return}
 if(uxAlexNear(n,PL)){if(n.path.length)uxAlexHalt(n);return}
 if(n.path.length&&n.to&&uxAlexNear(n.to,PL,3.0))return;
 uxAlexHalt(n);const from={x:n.x,z:n.z,fl:n.fl};for(const q of uxAlexStances(n).slice(0,5)){const r=navCompute(from,q);if(!navRouteValid(r))continue;n.path=r.R.slice(1);n.to=q;n.v=2.95;return}
 // No unvalidated straight-line fallback: keep still until a safe path exists.
}
function uxDemoStop(){clearTimeout(UXD.pending);UXD.pending=null;UXD.run=null;const b=document.getElementById('uxdskip');if(b)b.hidden=true;wayTo(UX.o&&UX.o.k==='go'&&UX.o.h?UX.o.h.id:null)}
function uxDemoNext(r){r.i++;if(r.i>=r.list.length){uxDemoStop();uxSay('Ora tocca a te. Rimango vicino e ti aiuto.','Jetzt bist du dran. Ich bleibe in der Nähe und helfe dir.');return}r.h=HSI[r.list[r.i][0]];r.phase='walk';wayTo(r.h.id)}
function uxDemoStart(mid){const list=(UXD.steps[mid]||[]).filter(s=>HSI[s[0]]);if(!list.length||!uxAlexActive()||GM.mis.id!==mid)return false;uxDemoStop();const b=uxEl('button','uxdskip');b.hidden=false;b.textContent=acL('Salta dimostrazione','Vorführung überspringen')+' ➜';b.onclick=uxDemoStop;const r=UXD.run={mid,i:-1,list,phase:'idle',h:null};uxDemoNext(r);return true}
function uxDemoTick(){const r=UXD.run;if(!r)return;if(!uxAlexActive()||GM.mis.id!==r.mid){uxDemoStop();return}if(gmBlocked()||VIEW!=='fp'||PL.st!=null||PL.lift||PL.sg)return;wayTo(r.h.id);const n=NPC.trainer;
 if(r.phase==='walk'){if(PL.fl!==r.h.fl||!hsReach(r.h)||!uxAlexNear(n,PL,3)||n.path.length||UX.say||UX.q.length)return;const q=hsPos(r.h);n.ry=Math.atan2(q.x-n.x,q.z-n.z);r.phase='say';uxSay(r.list[r.i][1],r.list[r.i][1],{ms:7000});return}
 if(r.phase==='say'&&!UX.say&&!UX.q.length)uxDemoNext(r);
}
{const at0=teleport;teleport=function(p,ry){at0(p,ry);if(uxAlexActive())uxAlexReset()}}
{const cs0=uxTick;uxTick=function(){cs0();uxAlexTick();uxDemoTick()}}
{const gw0=gmWayText;gmWayText=function(){return UXD.run&&UXD.run.h?acL('Dimostrazione · ','Vorführung · ')+UXD.run.h.lbl():gw0()}}
{const ga1=gtaAfter;gtaAfter=function(fresh){ga1(fresh);uxDemoStop();if(uxAlexActive())uxAlexReset();if(fresh&&guided()&&GM.pg&&GM.pg.demo){const mid=GM.mis.id;UXD.pending=setTimeout(()=>{UXD.pending=null;if(uxAlexActive()&&GM.mis.id===mid&&GM.pg&&GM.pg.demo)uxDemoStart(mid)},typeof crewDemoFast==='function'&&crewDemoFast()?350:2500)}}}
window.UXDBG.UXD=UXD;

/* ================= KENNZEICHNUNG: ENTWICKLUNGSVORSCHAU, BUILD ================= */
{const m=document.querySelector('meta[name="bio-build"]'),id=m?m.content:'lokal';window.BIO_BUILD=id;
 const put=()=>{const f=document.querySelector('#modal .gt-foot');if(f&&!f.querySelector('.bio-build')){const s=document.createElement('span');s.className='bio-build';s.textContent=' · Entwicklungsvorschau · Trainings-Prototyp, keine betriebliche Qualifikation · Build '+id;f.appendChild(s)}};
 new MutationObserver(put).observe($('#modal'),{childList:true,subtree:true});put()}

/* Eine Stimme zur Zeit: Funksprüche der Kollegen warten, bis Alex ausgeredet hat (keine überlappenden Untertitel) */
{const ss0=sprShow;sprShow=function(l){if(UX.say){setTimeout(()=>sprShow(l),1200);return}return ss0(l)};
 const say0=uxSayNext;uxSayNext=function(){const b=document.getElementById('spr');if(b&&b.classList.contains('on')&&UX.q.length&&!UX.say){setTimeout(uxSayNext,1200);return}return say0()}}

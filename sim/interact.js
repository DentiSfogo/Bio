/* ================= INTERAZIONE: carrello fisico, chip di contesto, rilascio sempre possibile =================
   La logica (stato, presa, rilascio, collisioni, portata) sta in sim/cart.js e si prova in Node. Qui c'è ciò che si vede e si tocca:
     · il modello del carrello come oggetto del mondo (gruppo «cart» con nodi nominati, vedi sotto), ruote che girano
     · il punto interattivo del maniglione («Wagen greifen», E) e il richiamo vicino allo spogliatoio («Wagenruf»)
     · il chip di contesto sempre a schermo: cosa hai in mano o stai usando e il tasto esatto per lasciarlo
     · i comandi: F = carrello/oggetto abstellen (e, a mani libere vicino al maniglione, greifen) · Esc = lascia/annulla
       (prima chiude schede e tablet, poi lascia) · E senza altro bersaglio = abstellen · tocco: pulsante nel chip
     · gli impegni sopra il carrello (tablet, schede, pannelli) si impilano senza perdere nulla; manovre a mano e schede
       non convivono (una scheda che si apre annulla la manovra)
   Contratto per il modello 3D (art): il gruppo W3.props.cart ha i figli «cart_deck», «cart_handle» (con la barra a y=1,0 / z=+0,43,
   dove stanno le mani), «cart_wheel_FL|FR|RL|RR» (pivot al centro della ruota, asse X) e «cart_load» (vuoto, riceve i contenitori).
   Per sostituire il modello procedurale con un GLB con gli stessi nomi basta cartAdopt(root). */
const IXU={chip:null,sig:'',prevN:-1,noteT:{},hs:null,call:null,liftHint:0,lastMsg:''};
const ixTouch=()=>typeof gtaTouch==='function'?gtaTouch():matchMedia('(pointer:coarse)').matches;
const ixK=(k)=>'<kbd>'+k+'</kbd>';
function ixSnd(kind){try{const c=cartW(),pos={x:c.x,z:c.z,fl:c.fl};if(typeof sndPlay==='function'&&typeof SND!=='undefined'&&SND.ok){if(sndPlay(kind==='grab'?'clamp':'drum_set',{v:kind==='grab'?.5:.42,rate:kind==='grab'?.9:1.15,pos}))return}if(typeof sfx==='function')sfx(kind==='grab'?'click':'deny')}catch(e){}}
function ixToast(key,txt,gap){const n=W3.t||0;if(IXU.noteT[key]&&n-IXU.noteT[key]<(gap||4))return;IXU.noteT[key]=n;toast(txt)}

/* ---------- il modello: procedurale, con i nomi del contratto ---------- */
function cartBuildModel(){const P=W3.props;if(P.cart&&P.cart.parent)P.cart.parent.remove(P.cart);
 const GRY=sm(0x56636e,{metalness:.35,roughness:.55}),BLK=sm(0x1c2024,{roughness:.6}),STE=sm(0xc9d0d6,{metalness:1,roughness:.3}),YEL=sm(0xf2c200,{roughness:.45});
 const g=new THREE.Group();g.name='cart';scene.add(g);
 const nm=(o,n)=>{o.name=n;return o};
 nm(bx(.6,.05,.9,GRY,0,.2,0,g),'cart_deck');nm(bx(.56,.025,.84,GRY,0,.11,0,g),'cart_shelf');
 for(const s of[-1,1])bx(.02,.07,.88,YEL,s*.29,.255,0,g);bx(.6,.07,.02,YEL,0,.255,-.44,g);
 const hg=nm(new THREE.Group(),'cart_handle');g.add(hg);for(const a of[-.27,.27])bx(.03,.8,.03,GRY,a,.6,.43,hg);bx(.57,.035,.035,STE,0,1.0,.43,hg);bx(.5,.05,.02,YEL,0,.88,.43,hg);
 const wh=[];for(const [n,a,b] of[['FL',-.25,-.38],['FR',.25,-.38],['RL',-.25,.38],['RR',.25,.38]]){const w=nm(new THREE.Group(),'cart_wheel_'+n);w.position.set(a,.07,b);g.add(w);cy(.07,.07,.05,BLK,0,0,0,w,14).rotation.z=Math.PI/2;cy(.03,.03,.06,STE,0,0,0,w,8).rotation.z=Math.PI/2;wh.push(w)}
 const ld=nm(new THREE.Group(),'cart_load');g.add(ld);
 P.cart=g;P.cartLoad=ld;P.cartParts={handle:hg,wheels:wh,load:ld};P.cartSig=null;g.visible=false}
/* un modello GLB con i nomi del contratto prende il posto di quello procedurale */
function cartAdopt(root){const P=W3.props;if(!root)return false;const find=n=>{let r=null;root.traverse(o=>{if(o.name===n)r=o});return r},wh=['FL','FR','RL','RR'].map(n=>find('cart_wheel_'+n)).filter(Boolean),ld=find('cart_load');
 if(!ld)return false;if(P.cart&&P.cart.parent)P.cart.parent.remove(P.cart);scene.add(root);P.cart=root;P.cartLoad=ld;P.cartParts={handle:find('cart_handle'),wheels:wh,load:ld};P.cartSig=null;return true}
function cartLoadView(){const P=W3.props,sig=FLD.cart.map(c=>c.kind+c.k+(c.lab?1:0)).join('|');if(sig===P.cartSig)return;P.cartSig=sig;
 while(P.cartLoad.children.length)P.cartLoad.remove(P.cartLoad.children[0]);
 FLD.cart.filter(c=>c.kind!=='smp').forEach((c,i)=>{const col=c.kind==='crude'?0xf2f2ee:c.k==='cat'||c.k==='carb'?0x2b2b2b:c.kind==='lot'?0xe8e2cf:0x2d6fb4;
  const b=c.kind==='pes'?cy(.11,.11,.24,sm(col,{roughness:.5}),-.17+(i%3)*.17,.35,-.25+Math.floor(i/3)*.24,P.cartLoad,14):bx(.42,.16,.3,sm(col,{roughness:.9}),0,.31+i*.17,-.05,P.cartLoad);
  if(c.kind==='pes'&&c.lab)bx(.1,.08,.005,sm(0xffffff),-.17+(i%3)*.17,.37,-.14+Math.floor(i/3)*.24,P.cartLoad)})}

/* dove sta il carrello, a parole */
function cartWhere(){const c=cartW(),r=roomOf({x:c.x,z:c.z,fl:c.fl}),nm=r==='prod'?FLOORN[c.fl]:LOCN[r];return t(nm)}
function cartDist(){const c=cartW();return c.fl===PL.fl?Math.round(Math.hypot(c.x-PL.x,c.z-PL.z)):-1}
/* ---------- impegni aperti sopra la base (tablet, schede, pannelli, manovre) ---------- */
function ixOverlays(){const o=[],app=$('#app');
 if(typeof HX!=='undefined'&&(HX.mode==='manip'||HX.mode==='approach')&&HX.m)o.push(['operating',HX.m.id]);
 if(PL.sg)o.push(['operating','sg:'+PL.sg.id]);
 if(app.classList.contains('dcs-on'))o.push(['operating','dcs:'+selEq]);
 if(typeof FXS!=='undefined'&&FXS.job)o.push(['operating',FXS.job.id]);
 if(app.classList.contains('tab-on'))o.push(['reading','tablet']);
 if(gmBlocked())o.push(['reading','card']);return o}
const ixOverlayN=()=>ixOverlays().length;

/* ---------- presa e rilascio con tutti i riscontri ---------- */
function ixGrab(why){const r=ixGrabCart(why);if(r.ok){ixSnd('grab');ixToast('grab',ixTouch()?xL('Hai il carrello: usa «Abstellen» per lasciarlo.','Du hast den Wagen: «Abstellen» lässt ihn los.'):xL('Hai il carrello: F o Esc lo lascia dov’è.','Du hast den Wagen: F oder Esc stellt ihn ab.'),1)}else if(r.msg)toast(r.msg);return r}
function ixRelease(why){const r=ixReleaseCart(why);if(r.ok){ixSnd('park');try{log('info',xL('Carrello lasciato: ','Wagen abgestellt: ')+cartWhere())}catch(e){}
  toast(xL('Carrello lasciato: ','Wagen abgestellt: ')+cartWhere()+(r.msg?' · '+r.msg:''));IXU.sig=''}else if(r.msg)toast(r.msg);return r}
function ixUseCart(){const c=cartW();if(cartHeld()){ixRelease('use');return}const r=ixGrab('use');if(!r.ok&&!r.msg)toast(xL('Adesso no.','Jetzt nicht.'))}
/* la guida porta al carrello quando il materiale che serve è sul carrello ma il carrello non è con te */
function ixWayRedirect(id){if(!id||id==='cart'||!GM.started||cartHeld()||!cartLoaded())return id;const k=id.split(':')[0];if(!/^(cs|seed|bal|bag)$/.test(k))return id;
 const st=id==='seed'?'R3':id.startsWith('cs:')?id.slice(3):null;
 if(st&&!FLD.cart.some(c=>(c.kind==='pes'||c.kind==='crude')&&DEST[c.k]===st))return id;if(k==='bal'&&!FLD.cart.some(c=>c.kind==='lot'))return id;if(k==='bag')return id;
 return cartGateFor(id,CART.near)?'cart':id}

/* ---------- il chip di contesto ---------- */
function ixChipInit(){const st=$('#stage');if(!st||IXU.chip)return;const el=document.createElement('div');el.id='ixchip';el.hidden=true;el.setAttribute('role','status');el.setAttribute('aria-live','polite');
 el.innerHTML='<i class="ix-ic"><svg viewBox="0 0 24 24"></svg></i><div class="ix-m"><b class="ix-t"></b><span class="ix-s"></span></div><button class="ix-b" type="button"></button>';st.appendChild(el);IXU.chip=el;
 el.querySelector('.ix-b').addEventListener('click',e=>{e.preventDefault();e.stopPropagation();const f=IXU.act;if(f)f()});
 const css=document.createElement('style');css.textContent=`#ixchip{position:absolute;left:50%;bottom:calc(168px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:6;display:flex;align-items:center;gap:10px;max-width:min(94vw,640px);padding:8px 10px 8px 12px;border-radius:14px;background:#10161ceb;color:#fff;border:1px solid #ffffff2e;border-left:5px solid var(--acc,#f2c200);box-shadow:0 8px 24px #0007;font-family:Archivo,system-ui,sans-serif;pointer-events:auto}
#ixchip[hidden]{display:none}#ixchip .ix-ic{flex:none;width:30px;height:30px;border-radius:8px;background:var(--acc,#f2c200);color:#171b1f;display:grid;place-items:center}#ixchip .ix-ic svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#ixchip .ix-m{min-width:0}#ixchip .ix-t{display:block;font-weight:800;font-size:14.5px;line-height:1.2}#ixchip .ix-s{display:block;font-size:12.5px;line-height:1.35;color:#c9d3da;margin-top:1px}
#ixchip kbd{display:inline-block;min-width:20px;padding:0 5px;margin:0 1px;border-radius:5px;background:var(--acc,#f2c200);color:#171b1f;font:800 11.5px/18px Archivo,system-ui,sans-serif;text-align:center}
#ixchip .ix-b{flex:none;min-height:36px;padding:6px 14px;border-radius:999px;border:0;background:#fff;color:#171b1f;font:800 13px Archivo,system-ui,sans-serif;cursor:pointer}#ixchip .ix-b[hidden]{display:none}#ixchip .ix-b:focus-visible{outline:3px solid var(--acc,#f2c200);outline-offset:2px}
#ixchip.warn{border-left-color:#ff8a3a}#ixchip.pa .ix-t{animation:ixp 1.1s ease-in-out 2}@keyframes ixp{50%{color:var(--acc,#f2c200)}}
@media (max-width:700px){#ixchip{bottom:calc(228px + env(safe-area-inset-bottom,0px));max-width:calc(100vw - 20px)}}@media (prefers-reduced-motion:reduce){#ixchip.pa .ix-t{animation:none}}`;document.head.appendChild(css)}
const IXICON={cart:'<path d="M3 5h3l2 11h10l2-8H7"/><circle cx="9" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>',hand:'<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0V16a5 5 0 0 1-5 5h-1a5 5 0 0 1-4-2l-3-4.5a1.5 1.5 0 0 1 2.3-1.8L9 15"/>',lever:'<circle cx="12" cy="12" r="3"/><path d="M12 9V3M5 20l4-6M19 20l-4-6"/>',doc:'<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M9 8h6M9 12h6M9 16h3"/>'};
function ixChipState(){const touch=ixTouch(),b=IX.stack[0],top=IX.stack[IX.stack.length-1],K=k=>touch?'':ixK(k),c=cartW(),n=cartLoadN(),
  load=n?n+' '+xL('contenitori','Behälter'):xL('vuoto','leer');
 const bt=xL('Carrello materiali','Materialwagen');
 if(top.st==='operating'){const id=top.obj||'',nm=/^mv:/.test(id)?xL('Valvola ','Ventil ')+id.slice(3):/^gnd:/.test(id)?xL('Pinza di terra ','Erdungszange ')+id.slice(4):/^sg:/.test(id)?xL('Vetro spia ','Schauglas ')+id.slice(3):/^dcs:/.test(id)?xL('Pannello / DCS ','Panel / DCS ')+id.slice(4):xL('Azione in corso','Aktion läuft');
  const tail=b.st==='pushing'?' · '+xL('il carrello resta con te','der Wagen bleibt bei dir'):'';
  return {ic:'lever',t:nm,s:(touch?xL('Chiudi o annulla dal pulsante','Mit der Taste schliessen oder abbrechen'):K('Esc')+' '+xL('annulla / chiudi','abbrechen / schliessen'))+tail,b:/^(mv|gnd):/.test(id)?null:xL('Chiudi','Schliessen'),act:()=>{gmEsc()},key:'op'+id}}
 if(top.st==='reading'){const tab=top.obj==='tablet',tail=b.st==='pushing'?' · '+xL('il carrello resta con te','der Wagen bleibt bei dir'):'';
  return {ic:'doc',t:tab?xL('Tablet aperto','Tablet offen'):xL('Finestra aperta','Fenster offen'),s:(touch?'':K('Esc')+' '+xL('chiudi','schliessen'))+tail,b:xL('Chiudi','Schliessen'),act:()=>{gmEsc()},key:'rd'+top.obj+b.st}}
 if(b.st==='pushing')return {ic:'cart',t:bt+' · '+load,s:touch?xL('Tocca «Abstellen»: il carrello resta dov’è','«Abstellen» antippen: der Wagen bleibt stehen')+(IXU.liftHint>(W3.t||0)?' · '+ixLiftText():''):K('F')+' '+xL('lascia il carrello','Wagen abstellen')+' · '+K('Esc')+' '+xL('lascia','loslassen')+' — '+xL('resta dov’è','bleibt stehen')+(IXU.liftHint>(W3.t||0)?' · '+ixLiftText():''),b:xL('Lascia','Abstellen'),act:()=>ixRelease('chip'),key:'push'+n+(IXU.liftHint>(W3.t||0)?1:0)+(touch?1:0),warn:IXU.liftHint>(W3.t||0)}
 if(b.st==='holding')return {ic:'hand',t:xL('In mano: ','In der Hand: ')+(b.obj||''),s:K('F')+' '+xL('posa','ablegen')+' · '+K('Esc')+' '+xL('rimetti a posto','zurücklegen'),b:xL('Posa','Ablegen'),act:()=>{if(typeof hxCarryCancel==='function')hxCarryCancel()},key:'hold'+b.obj}
 /* a mani libere: solo se il carrello con il materiale non è a portata, si vede dov'è e si può richiamare */
 if(cartLoaded()&&!cartHeld()&&GM.started){const d=cartDist();if(d<0||d>CART.far)return {ic:'cart',t:bt+' · '+load+' — '+xL('è ','steht: ')+cartWhere(),s:(d<0?xL('altro piano','andere Ebene'):d+' m')+' · '+xL('lo richiami o lo vai a prendere','hol ihn zurück oder fahr hin'),b:xL('Carrello qui','Wagen holen'),act:()=>ixRecall(),key:'far'+cartWhere()+d}}
 return null}
function ixLiftText(){const l=HSI['lift:'+PL.fl];if(!l)return '';return xL('Lift: ','Lift: ')+Math.round(Math.hypot(l.x-PL.x,l.z-PL.z))+' m'}
function ixRecall(){const r=cartRecall();if(r.ok){ixSnd('park');try{log('info',xL('Logistica: carrello riportato da te','Logistik: Wagen zu dir gebracht')+' · '+cartWhere())}catch(e){}toast(xL('La logistica ha portato il carrello accanto a te.','Die Logistik hat den Wagen neben dich gestellt.'))}else if(r.msg)toast(r.msg);IXU.sig='';return r}
function ixChipTick(){const el=IXU.chip;if(!el)return;const on=GM.started&&!GM.over&&$('#modal').hidden&&!PL.sg,s=on?ixChipState():null;
 if(!s){if(!el.hidden){el.hidden=true;IXU.sig=''}return}
 const sig=s.key+LANG+(s.warn?1:0)+(ixTouch()?1:0);
 if(sig!==IXU.sig){IXU.sig=sig;IXU.act=s.act;el.hidden=false;el.classList.toggle('warn',!!s.warn);el.querySelector('.ix-ic svg').innerHTML=IXICON[s.ic]||IXICON.hand;el.querySelector('.ix-t').textContent=s.t;el.querySelector('.ix-s').innerHTML=s.s;const b=el.querySelector('.ix-b');b.hidden=!s.b;b.textContent=s.b||'';el.classList.remove('pa');void el.offsetWidth;el.classList.add('pa')}
 else{IXU.act=s.act;el.hidden=false}}

/* ---------- ogni fotogramma (dentro worldSync, dopo ogni movimento del giocatore) ---------- */
function cartSync(dt){const P=W3.props;if(!P||!W3.ok)return;if(!P.cartParts)cartBuildModel();const c=cartW();dt=dt||0;
 if(gmBlocked()){CX.fd.x=CX.fd.z=0}
 /* dopo la presa ti metti dietro il maniglione con un breve movimento; il carrello nel frattempo sta fermo */
 let still=false;if(CX.pfrom&&CX.pto){if(CX.pt==null)CX.pt=0;CX.pt=Math.min(1,CX.pt+dt/.22);const e=CX.pt*CX.pt*(3-2*CX.pt),F=CX.pfrom,T=CX.pto;
  PL.x=F.x+(T.x-F.x)*e;PL.z=F.z+(T.z-F.z)*e;PL.ry=F.ry+cartWrap(T.ry-F.ry)*e;PL.lock=.2;PL.mv=0;still=CX.pt<1;if(!still){CX.pfrom=null;CX.pt=null;PL.x=T.x;PL.z=T.z;PL.ry=T.ry}}
 if(!still){const held0=c.held;cartStepAll(dt);if(held0&&!c.held&&CX.note==='rescue'){/* il passo l'ha posato: lo comunica la nota sotto */}}
 /* il watcher del carico: un contenitore nuovo sul carrello fermo accanto a te → maniglione in mano */
 const n=cartLoadN();if(IXU.prevN<0)IXU.prevN=n;if(n>IXU.prevN){cartAutoGrab(IXU.prevN)}IXU.prevN=n;
 /* manovre a mano e schede non convivono: una scheda che si apre annulla la manovra */
 if(typeof HX!=='undefined'&&HX.mode!=='idle'&&gmBlocked())hxCancel('ui');
 try{ixSync(ixOverlays())}catch(e){console.error('ix',e)}
 /* note dalla logica pura → parole */
 if(CX.note){const k=CX.note;CX.note=null;
  if(k==='autograb'){ixSnd('grab');ixToast('grab',ixTouch()?xL('Hai preso il maniglione: «Abstellen» lascia il carrello.','Du hast den Wagen am Griff: «Abstellen» lässt ihn los.'):xL('Hai preso il maniglione: F o Esc lascia il carrello dov’è.','Du hast den Wagen am Griff: F oder Esc stellt ihn ab.'),1)}
  else if(k==='stairs'){IXU.liftHint=(W3.t||0)+9;IXU.sig='';ixToast('stairs',cartStairsHint(),5)}
  else if(k==='rescue'){IXU.sig='';ixToast('rescue',xL('Qui non c’è spazio per proseguire: il carrello è stato lasciato. Lo riprendi dal maniglione.','Hier ist kein Platz zum Weiterschieben: der Wagen wurde abgestellt. Du nimmst ihn wieder am Griff.'),3)}}
 /* modello */
 let vx=c.x,vz=c.z,vr=c.ry;if(CX.from&&CX.e<1){const k=CX.e*CX.e*(3-2*CX.e);vx=CX.from.x+(c.x-CX.from.x)*k;vz=CX.from.z+(c.z-CX.from.z)*k;vr=CX.from.ry+cartWrap(c.ry-CX.from.ry)*k}
 const g=P.cart;g.position.set(vx,(c.held&&PL.lift)?PL.y:FLY[c.fl],vz);g.rotation.y=vr;g.visible=!PL.sg;
 for(const w of P.cartParts.wheels)w.rotation.x=-c.wr;
 cartLoadView();
 /* punto interattivo del maniglione */
 const h=IXU.hs;if(h){const hp=cartHandle(c);h.fl=c.fl;h.x=hp.x;h.z=hp.z;h.y=FLY[c.fl]+1.0}
 /* la guida: se punta al carrello e non serve più, si rimette sulla riga */
 if(W3.way==='cart'&&cartHeld())gmCurQ=undefined;
 ixChipTick()}
/* il testo del rifiuto delle scale: spiega e propone il lift */
function cartStairsHint(){return xL('Con il carrello non si usano le scale: prendi il montacarichi (Lift) oppure lascia il carrello con F.','Mit dem Wagen geht es nicht über die Treppe: nimm den Lift (Montacarichi) oder stell den Wagen mit F ab.')}

/* ---------- ganci nei moduli esistenti (tutti locali, nessuno cambia lo stato dell'impianto) ---------- */
/* movimento: inerzia e peso del carrello */
{const pm0=plMove;plMove=function(dt){const x0=PL.x,z0=PL.z;pm0(dt);try{if(cartHeld())cartPushFilter(dt,x0,z0)}catch(e){console.error('cart',e)}}}
/* un salto della posizione (guida, ripresa, ritorno a un punto libero) non lascia in giro l'inerzia */
{const tp0=teleport;teleport=function(p,ry){tp0(p,ry);CX.fd.x=CX.fd.z=0;CX.lg=null;CX.pfrom=null;CX.pt=null}}
/* montacarichi: con il carrello in mano si sta in cabina insieme */
{const lr0=liftRide;liftRide=function(fl){const had=cartHeld()&&!PL.lift&&fl!==PL.fl;lr0(fl);if(had&&PL.lift){PL.x=-15.4;PL.z=6.2;PL.ry=0}}}
/* una manovra a mano (leva, pinza) richiede le mani: il carrello si posa prima, con avviso */
{const hb0=hxBegin;hxBegin=function(m,via,e){if(IX.stack[0].st==='pushing'){const r=ixRelease('operate');if(!r.ok)return true}return hb0(m,via,e)}}
/* E senza altro bersaglio: con il carrello in mano lo posa */
{const hu0=hsUse;hsUse=function(){if(!PL.sg&&!W3.foc&&VIEW==='fp'&&IX.stack[0].st==='pushing'&&IX.stack.length===1&&GM.started&&!GM.over){ixRelease('use');return}hu0()}}
/* Esc: prima chiude quello che è aperto (come prima), poi lascia il carrello: mai bloccati */
{const ge0=gmEsc;gmEsc=function(){const was=ixOverlayN();ge0();if(was===0&&GM.started&&!GM.over&&IX.stack[0].st==='pushing'&&ixOverlayN()===0)ixRelease('esc')}}
/* le schede chiuse con Esc o dal tasto ora eseguono sempre il loro onClose (prima una scheda di pesata chiusa con Esc lasciava correre il dosaggio) */
{let pend=null;const c0=card,cc0=closeCard;const run=()=>{const f=pend;pend=null;if(typeof f==='function')try{f()}catch(e){}};
 card=function(o){if(typeof cardSame!=='function'||!cardSame(o))run();pend=o&&o.onClose||null;return c0(o)};closeCard=function(){cc0();run()}}
/* testi e simboli del carrello nel resto dell'interfaccia */
{const gv0=gmVerb;gmVerb=function(id){if(id==='cart')return cartHeld()?xL('Lascia il carrello','Wagen abstellen'):xL('Prendi il carrello','Wagen greifen');if(id==='cartcall')return xL('Richiama il carrello','Wagen zurückholen');return gv0(id)}}
ICON.cart=IXICON.cart;
/* uso dei punti: carrello, richiamo e i controlli di portata prima di aprire schede inutili */
{const gu0=gmUse;gmUse=function(id){const k=id.split(':')[0];
  if(id==='cart'){if(typeof sfx==='function')sfx('click');return ixUseCart()}
  if(id==='cartcall'){if(typeof sfx==='function')sfx('click');return cardCartCall()}
  if(k==='bag'&&id==='bag:Z1'&&FLD.flags.bagZ1&&F.crude&&!cartHas('crude')&&cartGateOn()){const why=cartGateFor(id,CART.near);if(why){toast(why);return}}
  if(k==='cs'||id==='seed'){const st=id==='seed'?'R3':id.slice(3);if(FLD.cart.some(c=>(c.kind==='pes'||c.kind==='crude')&&DEST[c.k]===st)&&cartGateOn()){const why=cartGateFor(id,CART.near);if(why)toast(why)}}
  return gu0(id)}}
/* pesata: il carrello con il lotto deve essere alla bilancia, altrimenti si scopre alla fine */
{const cw0=cardWeigh;cardWeigh=function(k){if(k!=='Ac2O'&&cartGateOn()){const why=cartGateFor('bal',CART.near);if(why){if(guided())cardBal();else toast(why);return}}return cw0(k)}}
/* riscontro sonoro del carico e dello scarico (il contenitore posato sul carrello, il materiale scaricato alla stazione) */
{const lp1=lotPick,dl1=deliver;lotPick=function(code){const r=lp1(code);try{if(r===null&&cartGateOn()){const m=lotStr(code)[0];if(m&&m.k!=='Ac2O')ixSnd('park')}}catch(e){}return r};deliver=function(st){const r=dl1(st);if(r===null&&cartGateOn())ixSnd('park');return r}}
/* scheda del carrello: dove sta, cosa c'è sopra, e le tre azioni (afferra, lascia, richiama) */
/* Decorative item art never supplies material identity, label validity or quantity. */
function bioItemArt(key,cl='bio-item-art'){const a=typeof ASSET!=='undefined'&&ASSET['bio_item_'+key];return typeof a==='string'&&a.startsWith('data:image/webp;base64,')?`<img class="${cl}" src="${a}" alt="" aria-hidden="true" decoding="async">`:''}
function cardCart(){const c=cartW(),items=[...FLD.cart.map(q=>{const m=MATS.find(m=>m.k===q.k),name=q.k==='crude'?t('Grezzo umido'):m?t(m.n):q.k;const lab=q.kind==='lot'?'raw':q.bad?'bad':q.lab?'ok':'missing';const detail=q.kind==='lot'?t('da pesare')+' · '+q.lot:fx(q.kg,2)+' kg';const label=lab==='raw'?xL('Da pesare','Einwaage offen'):lab==='bad'?xL('Etichetta errata','Etikett falsch'):lab==='ok'?t('etichettato'):t('SENZA ETICHETTA');return {name,detail,label,lab,art:'container'}}),...FLD.smp.filter(x=>x.st==='cart').map(x=>({name:t('Campione')+' '+x.step,detail:xL('Campione di processo','Prozessprobe'),label:t(x.lab?'etichettato':'SENZA ETICHETTA'),lab:x.lab?'ok':'missing',art:'sample'}))];
 const rows=items.map(q=>`<li>${bioItemArt(q.art)}<div><b>${esc(q.name)}</b><small>${esc(q.detail)}</small><span class="bio-item-state ${q.lab}">${esc(q.label)}</span></div></li>`).join('');
 const d=cartDist(),where=cartHeld()?xL('Lo spingi tu.','Du schiebst ihn gerade.'):xL('Il carrello è: ','Der Wagen steht: ')+cartWhere()+(d>=0?' · '+d+' m':' · '+xL('altro piano','andere Ebene'));
 const btns=[];if(cartHeld())btns.push({l:xL('Lascia il carrello (F)','Wagen abstellen (F)'),c:'pri',fn:()=>{const r=ixRelease('card');return r.ok?null:(r.msg||'')}});
 else{const hp=cartHandle(c);if(c.fl===PL.fl&&Math.hypot(hp.x-PL.x,hp.z-PL.z)<=CART.reach)btns.push({l:xL('Prendi il maniglione','Wagen greifen'),c:'pri',fn:()=>{const r=ixGrab('card');return r.ok?null:(r.msg||'')}});btns.push({l:xL('Richiama il carrello','Wagen zurückholen'),fn:()=>{const r=ixRecall();return r.ok?null:(r.msg||'')}})}
 btns.push({l:'Chiudi',c:'big'});card({title:t('Carrello'),sub:where,wide:1,body:`<section class="bio-cart-summary">${items.length?bioItemArt('cart','bio-cart-art'):''}<div><small>${xL('Inventario attuale','Aktueller Bestand')}</small><strong>${items.length} ${xL('posizioni','Positionen')}</strong><p>${esc(where)}</p></div></section>${rows?`<ul class="bio-inventory">${rows}</ul>`:`<p class="bio-inventory-empty">${t('Vuoto.')}</p>`}`,btns});const box=$('#card .cbox');if(box)box.classList.add('bio-cart-console')}
function cardCartCall(){const d=cartDist(),c=cartW();card({title:xL('Richiamo carrello','Wagenruf'),sub:xL('La logistica porta il carrello da te','Die Logistik bringt den Wagen zu dir'),body:`<p class="qs">${esc(cartHeld()?xL('Hai già il carrello.','Du hast den Wagen schon.'):xL('Il carrello è: ','Der Wagen steht: ')+cartWhere()+(d>=0?' · '+d+' m':' · '+xL('altro piano','andere Ebene')))}</p><p class="qs">${esc(xL('Il materiale sul carrello resta com’è. Serve solo se non lo ritrovi o è su un altro piano.','Das Material auf dem Wagen bleibt, wie es ist. Nur nötig, wenn du ihn nicht findest oder er auf einer anderen Ebene steht.'))}</p>`,
  btns:[...(cartHeld()?[]:[{l:xL('Porta qui il carrello','Wagen hierher bringen'),c:'pri',fn:()=>{const r=ixRecall();return r.ok?null:(r.msg||'')}}]),{l:'Chiudi',c:'big'}]})}
/* salvataggio ripreso e checkpoint: il carrello torna come era, e se era in mano è davanti a te in una posa lecita */
{const gr0=gmResume;gmResume=function(){const r=gr0.apply(this,arguments);try{cartAfterLoad();IXU.prevN=cartLoadN();IXU.sig=''}catch(e){console.error('cart',e)}return r}}
/* inizio di una missione che parte a metà con materiale sul carrello: il carrello aspetta fuori dalla porta dello spogliatoio */
{const gs0=gmStart;gmStart=function(){const r=gs0.apply(this,arguments);try{if(r!==false){const c=cartW();c.held=false;if(cartLoaded()){const p=cartFit(14.6,6.0,Math.PI,0,{noPark:true,rmax:3});if(p){c.x=p.x;c.z=p.z;c.ry=p.ry;c.fl=0}}IXU.prevN=cartLoadN();IXU.sig='';CX.note=null}}catch(e){console.error('cart',e)}return r}}
/* minimappa: dove hai lasciato il carrello */
{const md0=miniDraw;miniDraw=function(){md0();try{const cv=$('#mini');if(!cv||cv.offsetParent===null)return;const c=cartW();if(c.fl!==PL.fl)return;const x=cv.getContext('2d'),S=12.4,X=18.6*S+c.x*S,Z=5.2*S+c.z*S;x.save();x.translate(X,Z);x.rotate(-c.ry);x.fillStyle=cartHeld()?'#f2c200':'#ffd23a';x.strokeStyle='#171b1f';x.lineWidth=2;x.beginPath();x.rect(-5,-8,10,16);x.fill();x.stroke();x.fillStyle='#171b1f';x.fillRect(-5,5,10,3);x.restore()}catch(e){}}}
/* inventario dei punti: il maniglione e il richiamo */
{const wi0=worldInit;worldInit=function(){wi0();try{
  IXU.hs={id:'cart',fl:0,x:0,y:1,z:0,ic:'cart',lbl:()=>xL('Carrello materiali','Materialwagen'),vis:()=>!cartHeld()&&!PL.lift&&!PL.sg&&GM.started&&!GM.over};HS.push(IXU.hs);HSI.cart=IXU.hs;
  /* richiamo del carrello: colonnina gialla nel corridoio davanti allo spogliatoio */
  {const g=new THREE.Group();scene.add(g);const YEL=sm(0xf2c200,{roughness:.45}),GRY=sm(0x56636e,{metalness:.35,roughness:.55});bx(.06,1.2,.06,GRY,16.4,.6,6.5,g);bx(.34,.26,.1,YEL,16.4,1.3,6.5,g);plane(signTex(xL('RICHIAMO CARRELLO','WAGENRUF'),'#16191c','#f2c200',512,96),.5,.1,16.4,1.52,6.45,Math.PI,g);NAV[0].c.push([16.4,6.5,.16]);
   IXU.call={id:'cartcall',fl:0,x:16.4,y:1.3,z:6.5,ic:'cart',lbl:()=>xL('Richiamo carrello','Wagenruf'),vis:()=>GM.started&&!GM.over};HS.push(IXU.call);HSI.cartcall=IXU.call}
  cartBuildModel();ixChipInit()}catch(e){console.error('interact',e)}}}
/* LMRA door post (owner P0 2026-12-10, logic in corp.js: cpLmraOwed, cpLmraObjective, CP_POST): geometry + hotspot lmra:door live here with the other posts */
{const wi0=worldInit;worldInit=function(){wi0();try{
  const g=new THREE.Group();scene.add(g);const YEL=sm(0xf2c200,{roughness:.45}),GRY=sm(0x56636e,{metalness:.35,roughness:.55});
  bx(.06,1.2,.06,GRY,CP_POST.x,.6,CP_POST.z,g);bx(.34,.26,.1,YEL,CP_POST.x,1.3,CP_POST.z,g);plane(signTex('LMRA','#16191c','#f2c200',512,96),.5,.1,CP_POST.x,1.52,CP_POST.z-.05,Math.PI,g);NAV[0].c.push([CP_POST.x,CP_POST.z,.16]);
  const h={id:'lmra:door',fl:0,x:CP_POST.x,y:1.3,z:CP_POST.z,ic:'eye',lbl:()=>acL('Fai la LMRA','LMRA durchführen'),vis:()=>cpLmraOwed()&&!PL.lift&&!PL.sg};HS.push(h);HSI['lmra:door']=h}
  catch(e){console.error('corp lmra post',e)}}}
/* LMRA (owner P0): the objective points to the door post while the entry review is owed in production (the card no longer opens by itself, see corp.js) */
{const ob0=uxObjective;uxObjective=function(){const o=typeof cpLmraObjective==='function'?cpLmraObjective():null;return o||ob0.apply(this,arguments)}}
/* la guida: con il materiale sul carrello e il carrello lontano il percorso porta al carrello */
{const wt0=wayTo;wayTo=function(id){return wt0(ixWayRedirect(id))}}
/* One source of truth for the current task, its world target and the tablet. */
{const gsCart=guideState;guideState=function(s){const g=gsCart(s);if(!s||g.cur<0||!guided()||MODE==='exam'||typeof HSI==='undefined'||!HSI.cart)return g;const q=g.L[g.cur],a=q&&q.a||'';if(!a.startsWith('hs:'))return g;const target=a.slice(3);if(target==='cart'||ixWayRedirect(target)!=='cart')return g;const L=g.L.slice(),d=cartDist(),where=cartWhere()+(d>=0?' · '+d+' m':'');L[g.cur]=Object.assign({},q,{a:'hs:cart',it:'Recupera il carrello materiali · '+where+'. Poi torna alla postazione.',de:'Materialwagen holen · '+where+'. Danach zur Arbeitsstation zurück.',cartTarget:target});return {L,cur:g.cur}}}
function ixGuideToCart(){closeCard();gmTablet(false);wayTo('cart');if(!HSI.cart)return false;const h=HSI.cart;if(hsReach(h)){toast(xL('Prendi il maniglione con F o E.','Wagen am Griff mit F oder E greifen.'));return true}return typeof uxWalkTo==='function'&&uxWalkTo(h,false)}

/* tasto F: greifen / abstellen (stesso tasto, stesso gesto); mai con una scheda aperta o in un campo di testo */
addEventListener('keydown',e=>{if(e.code!=='KeyF'||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;const tg=e.target;if(tg&&/INPUT|TEXTAREA|SELECT/.test(tg.tagName))return;if(!GM.started||GM.over||gmBlocked()||VIEW!=='fp')return;
 const b=IX.stack[0].st;if(b==='pushing'&&IX.stack.length===1){e.preventDefault();ixRelease('key')}else if(b==='holding'){e.preventDefault();if(typeof hxCarryCancel==='function')hxCarryCancel()}
 else if(b==='free'&&IX.stack.length===1&&hsReach(IXU.hs)&&IXU.hs.vis()){e.preventDefault();ixGrab('key')}});
/* sola lettura per i test del browser (le prove con input reali leggono posizioni e stato da qui); save/resume solo per la diagnosi etichettata DIAGNOSTIC */
window.IXDBG={IX,CX,CART,cartW,ixRelease,ixGrab,ixRecall,ixState,ixChipState,where:()=>cartWhere(),sync:()=>ixSync(ixOverlays()),cartAdopt,free:()=>{const c=cartW();return cartFree(c.x,c.z,c.ry,c.fl)},noPark:()=>{const c=cartW();return cartNoPark(c.x,c.z,c.fl)},save:()=>gmSave(),resume:()=>gmResume(),dist:()=>cartDist()};

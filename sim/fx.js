/* ================= GIOCABILITÀ =================
   Mani in prima persona, gesti con durata (valvole, pinze, campioni), cabina di pesata e postazioni arredate,
   emergenza idrogeno con arresto di emergenza, riunione di chiusura dell'ispezione,
   rapporto di deviazione a passi e telefono con le persone da chiamare. */
const FXS={hands:null,act:0,job:null,gas:0,gasT:0,stay:0,ring:null};
/* ---------- mani e avambracci davanti alla telecamera ---------- */
function handsBuild(){if(!cam.parent)scene.add(cam);const g=new THREE.Group();cam.add(g);const sl=sm(0x2f5d8a,{roughness:.85}),gv=sm(0x3c6fb0,{roughness:.55}),H={g,sl,gv,p:[]};const nc=m=>{m.castShadow=false;m.receiveShadow=false;return m};
 for(const s of[-1,1]){const a=new THREE.Group();g.add(a);nc(mk(new THREE.CylinderGeometry(.03,.038,.3,14),sl,0,-.03,0,a));nc(mk(new THREE.CylinderGeometry(.034,.034,.025,14),gv,0,.125,0,a));
  const palm=nc(mk(new THREE.SphereGeometry(.036,14,10),gv,0,.17,0,a));palm.scale.set(1,1.25,.55);const fin=nc(mk(new THREE.SphereGeometry(.03,12,8),gv,0,.215,0,a));fin.scale.set(1.05,1.25,.42);
  const th=nc(mk(new THREE.SphereGeometry(.014,8,6),gv,-s*.036,.165,.008,a));th.scale.set(1,2.2,1);th.rotation.z=s*.6;H.p.push(a)}
 FXS.hands=H}
function handsTick(dt){const H=FXS.hands;if(!H)return;const on=VIEW==='fp'&&GM.started&&!GM.over&&!PL.sg;H.g.visible=on;if(!on)return;const P=FLD.ppe;
 H.sl.color.setHex(P.mono?0xf4f6f8:P.tuta?0x2f5d8a:0x8c7a66);H.gv.color.setHex(P.gchim?0x1c6b2a:P.guanti2?0x7a3fb0:P.guanti?0x3c6fb0:0xd9b59a);
 FXS.act=Math.max(0,FXS.act-dt*2.6);const k=Math.sin(Math.min(1,FXS.act)*Math.PI),cart=cartHeavy(),sw=Math.sin(PL.bob)*Math.min(1,PL.mv/2),busy=FXS.job?1:0;
 H.p.forEach((a,i)=>{const s=i?1:-1,right=i===1,up=right?Math.max(k,busy):0;
  if(cart){a.position.set(s*.21,-.4,-.62);a.rotation.set(.9,0,0);a.visible=true;return}
  a.visible=right?(up>.02||PL.mv>.3):PL.mv>.3;a.position.set(s*.3,-.47+up*.2+sw*s*.02,-.5-up*.14+sw*s*.05);a.rotation.set(1.05-up*.55,-s*.2,right&&busy?Math.sin(W3.t*8)*.6:0)})}
/* ---------- gesti con durata: l'azione richiede il suo tempo, con le mani che lavorano ---------- */
const JOBT={mv:1.0,gnd:.9,smp:1.6,mess:1.2,hood:.4,vp:.9};
function jobStart(id,dur,fn){if(FXS.job)return;FXS.job={id,t:0,dur,fn};PL.lock=dur;if(typeof sfx==='function')sfx(id.startsWith('mv')?'valve':'click');const p=$('#prompt');p.hidden=false;p.dataset.s='';p.innerHTML=`<kbd>…</kbd><span>${esc(gmVerb(id))}<i class="jbar"><b></b></i></span>`}
function jobTick(dt){const j=FXS.job;if(!j)return;j.t+=dt;const b=document.querySelector('#prompt .jbar b');if(b)b.style.width=Math.min(100,j.t/j.dur*100)+'%';const h=HSI[j.id];if(h&&!hsReach(h)){FXS.job=null;PL.lock=0;$('#prompt').dataset.s='';return}
 if(j.t>=j.dur){FXS.job=null;$('#prompt').dataset.s='';j.fn();FXS.act=1}}
/* ---------- arredo: cabina di pesata, laboratorio, emergenza ---------- */
function propsBuild(){const SS=sm(0xc9d0d6,{metalness:1,roughness:.3}),WH=sm(0xf4f6f7,{roughness:.4}),DK=sm(0x1c2024,{roughness:.6}),YEL=sm(0xf2c200,{roughness:.45}),RED=sm(0xc4372b,{roughness:.4}),GRY=sm(0x56636e,{metalness:.35,roughness:.55});
 // cabina di pesata WB1: parete di ripresa forata, banco con bilancia di precisione, terminale, stampante, bilancia a pavimento con colonna
 {const x=E.WB1.x,z=E.WB1.z,g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
  const pf=cvT(128,128,(c,w,h)=>{c.fillStyle='#d9dee2';c.fillRect(0,0,w,h);c.fillStyle='#6f7a83';for(let i=0;i<8;i++)for(let j=0;j<8;j++){c.beginPath();c.arc(8+i*16,8+j*16,3.4,0,7);c.fill()}});pf.wrapS=pf.wrapT=THREE.RepeatWrapping;pf.repeat.set(9,3);
  mk(new THREE.PlaneGeometry(2.7,.9),new THREE.MeshStandardMaterial({map:pf,roughness:.6}),0,.5,-1.2,g).castShadow=false;
  bx(1.1,.05,.6,SS,-.78,.9,-.86,g);for(const a of[-1.28,-.28])for(const b of[-1.1,-.62])bx(.04,.9,.04,SS,a,.45,b,g);
  bx(.3,.06,.34,WH,-.95,.955,-.86,g);bx(.22,.012,.22,SS,-.95,.992,-.86,g);for(const a of[-.11,.11])bx(.004,.26,.26,new THREE.MeshPhysicalMaterial({color:0xdfefff,transparent:true,opacity:.25,roughness:.05}),-.95+a,1.12,-.86,g);bx(.22,.26,.004,new THREE.MeshPhysicalMaterial({color:0xdfefff,transparent:true,opacity:.25,roughness:.05}),-.95,1.12,-.97,g);
  bx(.2,.14,.2,sm(0x3a434b),-.45,.99,-.9,g);bx(.1,.02,.06,WH,-.45,1.065,-.82,g);  // stampante di etichette
  bx(.07,1.25,.07,SS,.72,.7,-.72,g);const t1=bx(.34,.24,.05,DK,.72,1.38,-.7,g);t1.rotation.x=-.2;FXS.wscr=plane(cvT(256,160,c=>{c.fillStyle='#0d1a14';c.fillRect(0,0,256,160)}),.3,.2,.72,1.38,-.672,0,g);FXS.wscr.rotation.x=-.2;
  bx(.9,.03,.9,sm(0x8d969c,{metalness:.8,roughness:.4}),.45,.1,-.15,g);for(const a of[.02,.88])bx(.02,.06,.9,YEL,a,.14,-.15,g);
  cy(.28,.28,.5,sm(0x4a5560,{roughness:.6}),1.05,.25,.9,g,18);cy(.29,.29,.03,DK,1.05,.51,.9,g,18);  // contenitore rifiuti
  bx(.5,.06,.2,sm(0xe6eaee),0,2.45,-1.0,g)}
 // laboratorio: bilancia, HPLC, portacampioni sul banco di accettazione
 {bx(.5,.36,.45,WH,-.9,1.13,11.6);bx(.5,.18,.45,sm(0xd9dee2),-.9,1.4,11.6);bx(.3,.2,.02,sm(0x0d2a3a,{emissive:0x1d6fa0,emissiveIntensity:.5}),-.9,1.14,11.37);
  bx(.4,.03,.2,sm(0x2f5d8a),.3,.96,11.85);for(let i=0;i<5;i++)cy(.022,.022,.1,sm(0x8a4b12,{transparent:true,opacity:.8}),.14+i*.08,1.02,11.85,null,8)}
 // spogliatoio: DPI appesi, panca, specchio
 {const SG=W3.props.spogLegacy||scene;for(let i=0;i<5;i++){mk(new THREE.SphereGeometry(.13,14,8,0,Math.PI*2,0,Math.PI/2),sm(i%2?0xf2c200:0xffffff,{roughness:.35}),13.75+i*.36,1.95,11.95,SG)}
  for(let i=0;i<4;i++){bx(.34,.9,.06,sm(i%2?0x2f5d8a:0xf4f6f8,{roughness:.9}),13.45,1.25,8.9+i*.5,SG).rotation.y=Math.PI/2}
  bx(.02,1.5,.8,new THREE.MeshPhysicalMaterial({color:0xcfe0ee,metalness:.9,roughness:.05}),17.13,1.3,10.2)}
 // pulsanti di arresto di emergenza e rilevatore fisso alla zona HY1
 FXS.estop={};for(const [id,x,y,z,fl] of[['HY1',E.HY1.x+1.75,FLY[2]+1.3,2.0,2]]){bx(.06,1.3,.06,GRY,x,FLY[fl]+.65,z);bx(.2,.2,.1,YEL,x,y,z);const b=cy(.06,.06,.05,RED,x,y,z+.07,null,16);b.rotation.x=Math.PI/2;plane(signTex(t('ARRESTO DI EMERGENZA'),'#c4372b','#fff',512,96),.4,.075,x,y+.2,z+.02,0);FXS.estop[id]=b;
  const h={id:'estop:'+id,fl,x,y,z:z+.1,ic:'sw',lbl:()=>t('Arresto di emergenza')};HS.push(h);HSI[h.id]=h}
 {const x=E.HY1.x-1.7,y=FLY[2]+2.3,z=-1.9;bx(.14,.2,.08,YEL,x,y,z);FXS.gasL=mk(new THREE.SphereGeometry(.05,10,8),sm(0x1f8a4c,{emissive:0x0a4020}),x,y+.16,z);plane(signTex('AT-1020 · H₂','#16191c','#fff',256,72),.24,.07,x,y-.17,z+.05,0)}
 // doccia e lavaocchi: punto usabile
 {const h={id:'shower',fl:0,x:-10.5,y:1.4,z:4.25,ic:'sw',lbl:()=>t('Doccia di emergenza e lavaocchi'),vis:()=>!!FLD.flags.splash};HS.push(h);HSI[h.id]=h}}
function wscrTick(){if(!FXS.wscr||Math.hypot(PL.x-E.WB1.x,PL.z-E.WB1.z)>6||PL.fl)return;const k=Object.keys(W).filter(q=>q!=='Ac2O').pop(),v=k?W[k].kg:0,sig=k+v+E.WB1.hood;if(FXS.wsig===sig)return;FXS.wsig=sig;const m=FXS.wscr.material;if(m.map)m.map.dispose();
 m.map=cvT(256,160,c=>{c.fillStyle='#0d1a14';c.fillRect(0,0,256,160);c.fillStyle='#8fb7a0';c.font='600 18px Arial';c.fillText('WI-0508',14,28);c.fillStyle=E.WB1.hood?'#52c583':'#e08a00';c.fillText(E.WB1.hood?'FLOW OK':'FLOW AUS',150,28);c.fillStyle='#d7ffe3';c.font='700 58px Arial';c.textAlign='right';c.fillText(v.toFixed(2).replace('.',','),214,104);c.font='600 22px Arial';c.fillText('kg',244,104)});m.needsUpdate=true}
/* ---------- emergenza: perdita di idrogeno nella zona HY1 (soglie del modello: allarme 20 % LEL, arresto 40 %) ---------- */
DVM.h2={n:_('Allarme idrogeno nella zona HY1'),cls:'cri',who:'emer',imm:[_('Arresto di emergenza, mi allontano dalla zona senza toccare interruttori e chiamo il numero di emergenza'),_('Resto vicino al reattore per cercare la perdita'),_('Confermo l’allarme e continuo l’idrogenazione')],
 cause:[_('Perdita da una flangia o da una tenuta in pressione'),_('Errore di pesata'),_('Tela danneggiata')],capa:[_('Sostituzione della guarnizione, nuova prova di tenuta e verifica periodica dei rilevatori'),_('Alzare la soglia dell’allarme'),_('Nessuna azione')],
 why:_('Idrogeno in aria vicino al limite inferiore di infiammabilità: basta una scintilla minima. Si toglie l’alimentazione, ci si allontana, si chiama l’emergenza; si rientra solo dopo il via libera e si ripete la prova di tenuta.')};
DVKEY.unshift([/idrogeno .* LEL|AT-1020/,'h2']);
function gasTick(dt){if(!FLD.on)return;const lk=FLD.anom.h2leak&&!(FLD.fix.h2leak&&FLD.fix.h2leak.st==='done');
 if(!FLD.anom.h2leak&&EVS.plan.includes('h2leak')&&!EVS.fired.h2leak&&E.HY1.h2On&&E.HY1.h2Nm3>6){EVS.fired.h2leak=SIM.t;FLD.anom.h2leak=1}
 const src=lk&&(E.HY1.h2On||E.HY1.P>.5&&E.HY1.H2>20);FXS.gas=clamp(FXS.gas+(src?7*dt:-4*dt),0,70);FLD.flags.h2gas=FXS.gas;
 if(FXS.gas>=20&&!FLD.flags.h2alm){FLD.flags.h2alm=SIM.t;log('alarm',t(_('AT-1020: idrogeno 20 % LEL nella zona HY1, allarme gas')));if(typeof shiftRadio==='function')shiftRadio('Leitstand','Allarme gas a HY1: arresto di emergenza, fuori dalla zona, niente interruttori. Chiama l’emergenza.','Gasalarm bei HY1: Not-Aus, raus aus der Zone, keine Schalter. Notruf wählen.','attention')}
 if(FXS.gas>=40&&E.HY1.h2On){ACT.h2(false);ACT.vent('HY1');log('alarm',t(_('AT-1020: idrogeno 40 % LEL, arresto automatico: idrogeno chiuso e reattore sfiatato')))}
 if(FLD.flags.h2alm&&FXS.gas<5&&!lk&&!FLD.flags.h2clr){FLD.flags.h2clr=1;F.leak=null;log('info',t(_('Zona HY1 di nuovo agibile: prima di riaprire l’idrogeno va ripetuta la prova di tenuta')))}}
function estop(id){if(typeof sfx==='function')sfx('deny');FLD.flags.estop=SIM.t;if(E.HY1.h2On)ACT.h2(false);ACT.vent('HY1');if(E.HY1.agit)ACT.agit('HY1',false);log('info',t(_('HY1: arresto di emergenza premuto, idrogeno chiuso, reattore sfiatato')));audit(F.sig.op,'Arresto di emergenza',id);
 if(!(FXS.gas>=10)&&!FLD.flags.h2alm){dvOpen('proc',t(_('HY1: arresto di emergenza premuto senza un’emergenza in corso')))}}
/* ---------- riunione di chiusura dell'ispezione ---------- */
function cardClose(){const fs=ISP.find.filter(f=>!f.shown);fs.forEach(f=>f.shown=1);const n=k=>ISP.find.filter(f=>f.c===k).length,who=typeof shiftName==='function'?shiftName():t('Ispezione');
 card({title:t('Riunione di chiusura'),sub:who,wide:1,body:`<div class="clz"><div class="k cri"><b>${n('cri')}</b>${t('critiche')}</div><div class="k maj"><b>${n('maj')}</b>${t('maggiori')}</div><div class="k oth"><b>${n('oth')}</b>${t('altre')}</div></div>`+
  (ISP.find.length?`<div class="fnd">${ISP.find.map(f=>`<div class="${f.c}"><span class="badge ${f.c==='oth'?'min':f.c}">${t(f.c==='cri'?'critica':f.c==='maj'?'maggiore':'altra')}</span><p>${esc(t(f.txt))}</p><small>${esc(t(f.ref||''))}</small></div>`).join('')}</div>`:`<div class="note g">${t('Nessuna osservazione: reparto e documentazione in ordine.')}</div>`)+`<p class="qs">${t('Le osservazioni vanno nel rapporto scritto. L’azienda risponde con un piano di azioni correttive, di norma entro quattro settimane.')}</p>`,btns:[{l:'Ho capito',c:'big'}]})}
/* ---------- rapporto di deviazione a passi ---------- */
cardDev=function(d){const m=DVM[d.key],a=Object.assign({},d.f),done=d.st!=='aperta';let st=done?4:0;
 const Q=[['imm',_('Cosa fai subito?'),m.imm],['cls',_('Come la classifichi?'),[['min',_('Minore'),_('nessun effetto su qualità e sicurezza del prodotto')],['maj',_('Maggiore'),_('può toccare la qualità del prodotto o il sistema GMP')],['cri',_('Critica'),_('rischio per il paziente o per la sicurezza')]]],['cause',_('Causa più probabile'),m.cause],['capa',_('Cosa si fa perché non si ripeta'),m.capa]];
 const ord=k=>d['o'+k]||(d['o'+k]=[0,1,2].sort(()=>Math.random()-.5));
 const body=()=>{const dots=`<div class="wz">${Q.map((q,i)=>`<i class="${i<st||done?'d':i===st?'c':''}"></i>`).join('')}</div><div class="note i"><b>${esc(d.msg)}</b><br>${dts(d.t)} · ${t('Lotto')} SIM-0001</div>`;
  if(st>=4)return dots+Q.map(([k,ql,arr])=>{const ok=k==='cls'?a.cls===m.cls:a[k]===0,txt=k==='cls'?t((arr.find(x=>x[0]===a.cls)||arr[0])[1]):t(arr[a[k]]),right=k==='cls'?t(arr.find(x=>x[0]===m.cls)[1]):t(arr[0]);return `<div class="wzr ${MODE==='exam'?'':ok?'ok':'ko'}"><small>${esc(t(ql))}</small><b>${esc(txt)}</b>${MODE!=='exam'&&!ok?`<em>${t('QA')}: ${esc(right)}</em>`:''}</div>`}).join('')+(MODE!=='exam'&&d.pts!=null?`<div class="note g"><b>${t('Valutazione di QA')} · ${d.pts} / 100</b><br>${esc(t(m.why))}${d.res.call?'':'<br>'+t('Non risulta una telefonata a chi doveva saperlo. ')}${d.res.fast?'':'<br>'+t('Documentata oltre un’ora dopo il fatto.')}</div>`:'');
  const [k,ql,arr]=Q[st];return dots+`<div class="qh" style="font-size:18px">${esc(t(ql))}</div><div class="opts big">`+(k==='cls'?arr.map(([v,l,s])=>`<button class="opt cls-${v}" data-fv="${v}"><span><b>${esc(t(l))}</b><br><small>${esc(t(s))}</small></span></button>`).join(''):ord(k).map(i=>`<button class="opt" data-fv="${i}"><span>${esc(t(arr[i]))}</span></button>`).join(''))+'</div>'};
 const bind=()=>$$('#card [data-fv]').forEach(b=>b.onclick=()=>{const k=Q[st][0];a[k]=k==='cls'?b.dataset.fv:+b.dataset.fv;st++;if(st>=4){dvSubmit(d,a);$('#tt-dev').dataset.s='';if(typeof sfx==='function')sfx('ok')}$('#card .cbd').innerHTML=body();bind()});
 card({title:`DEV-${String(d.n).padStart(3,'0')} · ${t(m.n)}`,sub:t('Rapporto di deviazione'),wide:1,body:body(),after:bind,btns:[{l:'Chiudi',c:'big'}]})};
/* ---------- telefono: persone, non un elenco ---------- */
const WHOIC={capo:'👷',qa:'QA',mecc:'🔧',ei:'⚡',log:'📦',lab:'⚗',serv:'N₂',emer:'SOS'};
{const ph0=gmPhone;gmPhone=function(){ph0();const st=document.createElement('style');st.textContent='';$$('#card [data-pw]').forEach(b=>{const k=b.dataset.pw;b.classList.add('who');b.innerHTML=`<i class="${k==='emer'?'sos':''}">${WHOIC[k]||'☎'}</i><span>${b.textContent}</span>`})};
 const use0=gmUse,verb0=gmVerb,ev0=eventTick,fix0=onFix,isp0=onIsp,hud0=hudTick,init0=worldInit,setup0=evSetup,pre0=worldPre;
 worldInit=function(){init0();handsBuild();propsBuild()};
 worldPre=function(dt){pre0(dt);handsTick(dt);jobTick(dt)};
 gmVerb=function(id){if(id.startsWith('estop:'))return t('Premi l’arresto di emergenza');if(id==='shower')return t('Usa la doccia di emergenza');return verb0(id)};
 gmUse=function(id){const k=id.split(':')[0];if(k==='estop'){estop(id.slice(6));FXS.act=1;return}if(id==='shower'){FLD.flags.splash=0;toast(t('Acqua corrente per almeno 15 minuti, poi infermeria'));return}
  if(FXS.job)return;if(JOBT[k]&&!$('#card').hidden===false){const need=sifoNeedFor(id).filter(s=>!ppeHas(s));if(need.length){use0(id);return}if(k==='smp'){FXS.act=1;use0(id);return}jobStart(id,JOBT[k],()=>use0(id));return}
  FXS.act=1;use0(id)};
 eventTick=function(dt){ev0(dt);gasTick(dt)};
 evSetup=function(lvl,seed){setup0(lvl,seed);if(lvl>=1&&rnd()<(lvl>=2?.6:.35))EVS.plan.push('h2leak')};
 onFix=function(k,r){fix0(k,r);if(k==='h2leak'){FXS.gas=Math.min(FXS.gas,4)}};
 onIsp=function(ev,x){isp0(ev,x);if(ev==='leave'&&!gmBlocked())cardClose();else if(ev==='leave')FXS.closeLater=1;if(ev==='find'&&NPC.isp){FXS.note=1.6}};
 hudTick=function(){hud0();wscrTick();if(FXS.closeLater&&!gmBlocked()){FXS.closeLater=0;cardClose()}
  // rilevatori: fisso e portatile
  const g=FXS.gas,al=g>=20;if(FXS.gasL){FXS.gasL.material.color.setHex(al?0xc4372b:0x1f8a4c);FXS.gasL.material.emissive.setHex(al&&Math.floor(W3.t*4)%2?0xff2a00:al?0x400000:0x0a4020)}
  const near=PL.fl===2&&Math.hypot(PL.x-E.HY1.x,PL.z)<7,gd=document.querySelector('#gearv .gd');if(gd&&FLD.ppe.gasdet){const v=near?g:0;gd.textContent='O₂ 20,9 %  ·  H₂ '+Math.round(v)+' % LEL';gd.classList.toggle('al',v>=10);if(v>=10&&typeof sfx==='function'&&Math.floor(W3.t*2)%2)sfx('alarm')}
  if(al&&near&&GM.started){FXS.stay+=.25;if(FXS.stay>12&&!FLD.flags.h2stay){FLD.flags.h2stay=1;viol('saf',_('Rimasto nella zona HY1 durante l’allarme idrogeno'),3)}}else FXS.stay=0;
  if(al&&!FLD.flags.h2req){FLD.flags.h2req=1;FLD.flags['req:h2leak']=1}}}
/* ---------- riscontro positivo: ogni operazione riuscita si vede e si sente ---------- */
function pop(txt){const p=$('#pop');if(!p)return;p.lastChild.textContent=txt;p.classList.remove('on');void p.offsetWidth;p.classList.add('on');if(typeof sfx==='function')sfx('ok')}
{const hud1=hudTick;let lastS=-1,lastN=0;hudTick=function(){hud1();const s=ST[SIM.stepI];if(!s||!FLD.on)return;const L=fieldTasks(s),n=L.filter(q=>q.ok()).length;
 if(SIM.stepI!==lastS){if(lastS>=0&&SIM.stepI>lastS&&ST[lastS])pop(ST[lastS].id+' · '+t('riga firmata'));lastS=SIM.stepI;lastN=n;return}
 if(n>lastN&&MODE!=='exam'){const q=L.filter(x=>x.ok())[n-1];pop(n+' / '+L.length)}lastN=n}}

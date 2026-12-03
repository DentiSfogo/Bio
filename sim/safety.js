/* ================= SICUREZZA SUL POSTO =================
   SiFo (Sicherheitsvorschrift) appesa accanto a ogni apparecchio e aperta prima di ogni attività,
   vestizione visibile sull'operatore, LOTO e permesso di lavoro prima di aprire un apparecchio,
   etichette che si possono sbagliare, rilevatore portatile, ispettore che ti arriva alle spalle,
   colleghi che ti avvisano per radio. */
const SAF={sn:{},sneak:null,snT:0,tipT:0,posT:0,lastStep:-1,detT:0};
/* cosa dice la SiFo di ogni postazione: attività, DPI richiesti (insiemi di PPERQ), pericoli, regole */
const SIFO={
 giro:{n:_('Giro in reparto'),sets:['base'],haz:[_('Zona con atmosfere esplosive (EX); la classificazione della zona è un’ipotesi didattica'),_('Carichi sospesi e pavimenti grigliati')],rules:[_('Niente telefoni privati né fiamme'),_('Tieni libere vie di fuga, docce ed estintori')]},
 WB1:{n:_('Pesata di polveri tossiche'),sets:['base','polveri'],haz:[_('p-Nitrofenolo: nocivo se ingerito, a contatto con la pelle e se inalato'),_('Polvere: non sollevarla, lavora sotto aspirazione')],rules:[_('Aspirazione accesa prima di aprire i contenitori'),_('Versamenti: mai scopa né aria compressa, solo aspiratore idoneo o metodo a umido')]},
 fusti:{n:_('Travaso di anidride acetica'),sets:['base','corrosivi'],haz:[_('Anidride acetica: provoca gravi ustioni, vapori irritanti'),_('Liquido infiammabile, punto di infiammabilità 49 °C')],rules:[_('Pinza di terra sul fusto prima di aprire'),_('Doccia di emergenza a pochi passi: in caso di contatto, acqua per almeno 15 minuti')]},
 HY1:{n:_('Idrogenazione'),sets:['base','det'],haz:[_('Idrogeno: estremamente infiammabile, 4–75 % in aria; gruppo di gas IIC, classe di temperatura T1'),_('Recipiente in pressione'),_('Catalizzatore Pd/C: può incendiarsi se secca')],rules:[_('Rilevatore portatile acceso quando c’è idrogeno'),_('Allarme gas: non toccare interruttori, allontanati e chiama il numero di emergenza'),_('Catalizzatore sempre bagnato; per maneggiarlo guanti, visiera e indumenti ignifughi; anche esausto resta bagnato')]},
 CS1:{n:_('Carico di polveri e catalizzatore'),sets:['base','polveri'],haz:[_('Polvere tossica'),_('Elettricità statica: innesco di polveri e vapori')],rules:[_('Pinza di terra prima di agganciare il contenitore'),_('Catalizzatore: guanti, visiera e indumenti ignifughi; non deve mai seccare, nemmeno quello esausto')]},
 CS2:{n:_('Carico di polveri'),sets:['base','polveri'],haz:[_('Polveri: carbone attivo, ditionito, grezzo'),_('Elettricità statica')],rules:[_('Pinza di terra prima di agganciare il contenitore'),_('Carbone a piccole porzioni: rischio di schiuma')]},
 R1:{n:_('Acetilazione e campionamento'),sets:['base'],smp:['corrosivi'],haz:[_('Anidride acetica e acido acetico caldi: corrosivi'),_('Reazione che sviluppa calore')],rules:[_('Per il campione: visiera, guanti chimici e grembiule'),_('Se sale la temperatura si ferma il dosaggio, non l’agitatore')]},
 D1:{n:_('Dosaggio di anidride acetica'),sets:['base','corrosivi'],haz:[_('Anidride acetica: corrosiva e infiammabile')],rules:[_('Odore pungente vicino a D1 = possibile perdita: allontanati e segnala')]},
 R2:{n:_('Ridissoluzione a caldo'),sets:['base'],haz:[_('Superfici e soluzione a 95 °C'),_('Recipiente sotto azoto: non sporgersi dal boccaporto')],rules:[_('Guanti per ogni contatto con il prodotto')]},
 R3:{n:_('Cristallizzazione'),sets:['base'],haz:[_('Soluzione calda'),_('Recipiente sotto azoto')],rules:[_('Seme: guanti e contenitore chiuso fino al carico')]},
 F0:{n:_('Filtrazione del catalizzatore'),sets:['base','mani'],haz:[_('Catalizzatore usato: può incendiarsi se secca all’aria'),_('Filtro caldo')],rules:[_('Mai aprire il filtro senza averlo bonificato con azoto'),_('Catalizzatore esausto sempre sott’acqua')]},
 F1:{n:_('Filtrazione a caldo'),sets:['base','mani'],haz:[_('Filtro e linee oltre 90 °C')],rules:[_('Apertura solo con permesso di lavoro e LOTO')]},
 Z1:{n:_('Centrifuga'),sets:['base','mani'],haz:[_('Organi in rotazione'),_('Atmosfera di azoto all’interno: pericolo di asfissia')],rules:[_('Coperchio chiuso e bloccato finché il cesto gira'),_('Apertura solo con permesso di lavoro e LOTO')]},
 N1:{n:_('Filtro Nutsche'),sets:['base','mani'],haz:[_('Recipiente in pressione di azoto'),_('Agitatore in movimento')],rules:[_('Apertura solo con permesso di lavoro e LOTO')]},
 T1:{n:_('Essiccamento sotto vuoto'),sets:['base','mani'],haz:[_('Superfici calde'),_('Recipiente sotto vuoto')],rules:[_('Rompere il vuoto solo con azoto')]},
 S1:{n:_('Setacciatura e fusti'),sets:['base','polveri'],haz:[_('Polvere di prodotto: può formare atmosfere esplosive'),_('Elettricità statica')],rules:[_('Fusti collegati a terra prima di scaricare')]}};
const SIFOAT={bal:'WB1',drum:'fusti','cs:CS1':'CS1','cs:CS2':'CS2',seed:'R3',drums:'S1','cat:F0':'F0','smp:R1':'R1','mv:V-1501':'D1'};
/* attività → insiemi di DPI davvero richiesti per iniziarla */
function sifoNeedFor(id){if(id==='bal'||id==='drums'||id==='cs:CS2')return ['base','polveri'];if(id==='drum'||id==='smp:R1'||id==='mv:V-1501')return ['base','corrosivi'];
 if(id==='cs:CS1'){const s=ST[SIM.stepI];return s&&s.id==='IDR4'?['base','mani']:['base','polveri']}if(id==='seed'||id==='cat:F0'||id.startsWith('smp:')||id.startsWith('insp:'))return ['base','mani'];
 if(/^(mv|gnd|tag|pan|sg|cal|saf|vp|bag):/.test(id)||id==='vp')return ['base'];return []}
/* pittogrammi d'obbligo disegnati su canvas (cerchio blu, figura bianca) */
function sifoGlyph(x,k,cx,cy,r){x.save();x.translate(cx,cy);x.fillStyle='#1d5fb0';x.beginPath();x.arc(0,0,r,0,7);x.fill();x.fillStyle='#fff';x.strokeStyle='#fff';x.lineWidth=r*.13;x.lineCap='round';x.lineJoin='round';const s=r/50;x.scale(s,s);
 if(k==='casco'){x.beginPath();x.arc(0,6,26,Math.PI,0);x.fill();x.fillRect(-32,6,64,7)}
 else if(k==='occhiali'){x.lineWidth=6;x.strokeRect(-30,-10,26,20);x.strokeRect(4,-10,26,20);x.beginPath();x.moveTo(-4,0);x.lineTo(4,0);x.stroke()}
 else if(k==='scarpe'){x.beginPath();x.moveTo(-28,16);x.lineTo(30,16);x.lineTo(30,6);x.quadraticCurveTo(10,2,0,-18);x.lineTo(-18,-18);x.lineTo(-18,4);x.lineTo(-28,4);x.closePath();x.fill()}
 else if(k==='tuta'||k==='mono'){x.beginPath();x.arc(0,-24,9,0,7);x.fill();x.beginPath();x.moveTo(-22,-10);x.lineTo(22,-10);x.lineTo(16,8);x.lineTo(12,32);x.lineTo(3,32);x.lineTo(0,12);x.lineTo(-3,32);x.lineTo(-12,32);x.lineTo(-16,8);x.closePath();x.fill()}
 else if(k==='guanti'||k==='guanti2'||k==='gchim'){x.beginPath();x.moveTo(-14,30);x.lineTo(-14,0);x.lineTo(-24,-10);x.lineTo(-18,-16);x.lineTo(-8,-6);x.lineTo(-8,-28);x.lineTo(0,-28);x.lineTo(0,-8);x.lineTo(2,-30);x.lineTo(10,-30);x.lineTo(10,-8);x.lineTo(13,-24);x.lineTo(20,-22);x.lineTo(18,8);x.lineTo(14,30);x.closePath();x.fill()}
 else if(k==='resp'||k==='papr'){x.beginPath();x.arc(0,-8,22,Math.PI,0);x.lineTo(22,4);x.lineTo(-22,4);x.closePath();x.fill();x.fillStyle='#1d5fb0';x.fillRect(-14,-10,28,7);x.fillStyle='#fff';x.beginPath();x.moveTo(-16,8);x.lineTo(16,8);x.lineTo(10,30);x.lineTo(-10,30);x.closePath();x.fill()}
 else if(k==='visiera'){x.beginPath();x.arc(0,-18,20,Math.PI,0);x.fill();x.lineWidth=5;x.beginPath();x.moveTo(-22,-14);x.lineTo(-18,26);x.quadraticCurveTo(0,34,18,26);x.lineTo(22,-14);x.stroke()}
 else if(k==='grembiule'){x.beginPath();x.moveTo(-12,-28);x.lineTo(12,-28);x.lineTo(14,-8);x.lineTo(24,0);x.lineTo(20,32);x.lineTo(-20,32);x.lineTo(-24,0);x.lineTo(-14,-8);x.closePath();x.fill()}
 else if(k==='gasdet'){x.fillRect(-14,-24,28,48);x.fillStyle='#1d5fb0';x.fillRect(-9,-18,18,14);x.fillStyle='#fff';x.font='700 15px Arial';x.textAlign='center';x.fillText('O₂',0,22-8)}
 x.restore()}
const sifoItems=sets=>{const o=[];sets.forEach(st=>PPERQ[st].forEach(r=>{const k=Array.isArray(r)?r[0]:r;if(!o.includes(k))o.push(k)}));return o};
function sifoTex(id){const S=SIFO[id],it=sifoItems(S.sets);return cvT(512,680,(x,w,h)=>{x.fillStyle='#fff';x.fillRect(0,0,w,h);x.fillStyle='#1d5fb0';x.fillRect(0,0,w,92);x.strokeStyle='#16191c';x.lineWidth=8;x.strokeRect(4,4,w-8,h-8);
  x.fillStyle='#fff';x.textBaseline='middle';x.save();x.translate(22,34);txtFit(x,'SiFo · '+(id==='giro'?t('Reparto'):id==='fusti'?t('Fusti'):id),w-44,46,800);x.restore();x.save();x.translate(22,72);txtFit(x,t(S.n),w-44,24,600);x.restore();
  const n=it.length,r=n>4?44:52,gap=(w-40)/Math.min(n,4);it.forEach((k,i)=>sifoGlyph(x,k,20+gap*(i%4)+gap/2,160+Math.floor(i/4)*104,r));const y0=n>4?330:270;
  x.fillStyle='#16191c';S.haz.slice(0,3).forEach((l,i)=>{const y=y0+i*74;x.fillStyle='#f2c200';x.beginPath();x.moveTo(50,y-26);x.lineTo(82,y+26);x.lineTo(18,y+26);x.closePath();x.fill();x.strokeStyle='#16191c';x.lineWidth=4;x.stroke();x.fillStyle='#16191c';x.font='800 34px Arial';x.textAlign='center';x.fillText('!',50,y+8);x.textAlign='left';
   const words=t(l).split(' ');let ln='',yy=y-12;x.font='600 23px Archivo, Arial, sans-serif';for(const wd of words){if(x.measureText(ln+wd).width>w-124){x.fillText(ln,98,yy);ln='';yy+=27}ln+=wd+' '}x.fillText(ln,98,yy)});
  x.fillStyle='#5b6670';x.font='500 19px Archivo, Arial, sans-serif';x.textAlign='left';x.fillText(t('Sicherheitsvorschrift · rev. 03 · didattica'),22,h-26)})}
function sifoBuild(){SAF.signs={};const put=(id,x,y,z,fl)=>{const p=plane(sifoTex(id),.62,.823,x,y,z,0);bx(.66,.86,.02,sm(0x56636e,{metalness:.4}),x,y,z-.012);SAF.signs[id]={p,x,y,z,fl};const h={id:'sifo:'+id,fl,x,y,z:z+.03,ic:'ppe',lbl:()=>'SiFo'};HS.push(h);HSI[h.id]=h};
 for(const id in SIFO){if(ENV.tags[id]){const g=ENV.tags[id].pos;put(id,g.x+.68,g.y-.12,g.z,E[id].fl)}}
 put('fusti',-10.1,FLY[0]+1.55,1.55,0);for(const k of['CS1','CS2']){const s=VIS[k];if(s)put(k,s.x+.95,FLY[3]+1.55,s.z+.62,3)}put('giro',13.63,1.75,8.285,0);SAF.lang=LANG}
function sifoRelang(){if(!SAF.signs||SAF.lang===LANG)return;SAF.lang=LANG;for(const id in SAF.signs){const m=SAF.signs[id].p.material;if(m.map)m.map.dispose();m.map=sifoTex(id);m.needsUpdate=true}}
/* la scheda: cosa serve, cosa hai addosso, cosa manca */
function cardSifo(id,need,after){const S=SIFO[id]||SIFO.giro,sets=need||S.sets.concat(S.smp||[]),it=sifoItems(sets),missing=sets.filter(st=>!ppeHas(st));
 card({title:'SiFo · '+t(S.n),sub:t('Prescrizione di sicurezza della postazione'),wide:1,body:`<div class="ppeg">${it.map(k=>{const p=PPE.find(q=>q.k===k),alt=PPERQ.polveri.find(r=>Array.isArray(r)&&r.includes(k)),on=alt?alt.some(q=>FLD.ppe[q]):FLD.ppe[k];return `<div class="ppei ${on?'on':''}" style="cursor:default"><span class="pic"><svg viewBox="0 0 24 24">${PIC[p.ic]||ICON.ppe}</svg></span><span><b>${esc(t(p.n))}${alt?' / '+esc(t(PPE.find(q=>q.k===alt[1]).n)):''}</b><small>${on?t('indossato'):t('MANCA')} · ${p.s}</small></span></div>`}).join('')}</div>
  <div class="qh">${t('Pericoli')}</div><ul>${S.haz.map(l=>`<li>${esc(t(l))}</li>`).join('')}</ul><div class="qh">${t('Regole della postazione')}</div><ul>${S.rules.map(l=>`<li>${esc(t(l))}</li>`).join('')}</ul>${missing.length?`<div class="note k">${t('Così non puoi iniziare')}: ${missing.map(st=>ppeNeed(st)).join(' · ')}.</div>`:`<div class="note g">${t('Vestizione corretta per questa attività.')}</div>`}`,
  btns:missing.length?[{l:'Chiudi'},{l:'Portami allo spogliatoio',c:'big',fn:()=>{wayTo('ppe');if(MODE!=='exam')gmGoWay()}}]:[{l:after?'Inizia l’attività':'Chiudi',c:'big',fn:()=>{if(after)setTimeout(after,40)}}]})}
/* armadietto: tutti i DPI, per tipo di attività */
cardPPE=function(){const G=[['base',_('Sempre, in reparto')],['mani',_('Per toccare prodotto, campioni, catalizzatore')],['det',_('Dove c’è idrogeno e per misurare l’atmosfera')],['polveri',_('Polveri tossiche: pesata, carichi, fusti')],['corrosivi',_('Liquidi corrosivi: anidride acetica, campioni caldi')]];
 const draw=()=>G.map(([s,d])=>`<div class="qh">${t(PPESET[s])} <span class="badge ${ppeHas(s)?'ok':''}">${t(ppeHas(s)?'completo':'incompleto')}</span></div><p class="qs">${t(d)}</p><div class="ppeg">`+PPE.filter(p=>p.set===s).map(p=>`<button class="ppei ${FLD.ppe[p.k]?'on':''}" data-p="${p.k}"><span class="pic"><svg viewBox="0 0 24 24">${PIC[p.ic]||ICON.ppe}</svg></span><span><b>${esc(t(p.n))}</b><small>${p.s}</small></span></button>`).join('')+'</div>').join('');
 const bind=()=>$$('#card [data-p]').forEach(b=>b.onclick=()=>{const k=b.dataset.p;FLD.ppe[k]=!FLD.ppe[k];if(k==='resp'&&FLD.ppe.resp)FLD.ppe.papr=false;if(k==='papr'&&FLD.ppe.papr)FLD.ppe.resp=false;$('#card .cbd').innerHTML=draw();bind();avatarGear()});
 card({title:t('Armadietto DPI'),sub:t('Spogliatoio · vestiti secondo la SiFo dell’attività che vai a fare'),wide:1,body:draw(),after:bind,btns:[{l:'Indossa i DPI di base',fn:()=>{PPERQ.base.forEach(k=>FLD.ppe[k]=true);$('#card .cbd').innerHTML=draw();bind();avatarGear()},keep:1},{l:'Fatto',c:'big'}]})};
/* l'operatore in 3D mostra la vestizione */
function avatarGear(){const me=W3.me;if(!me)return;if(!me.gear){const g=me.g,G={};me.g.traverse(o=>{if(o.isMesh&&o.geometry.parameters&&o.geometry.parameters.width===.44)G.suit=o.material});G.col=G.suit.color.getHex();
  G.mask=bx(.16,.11,.08,sm(0xf2f2f2,{roughness:.8}),0,1.555,.1,g);G.hood=mk(new THREE.SphereGeometry(.15,14,10),sm(0xe8eef2,{transparent:true,opacity:.85}),0,1.6,0,g);G.visor=bx(.24,.24,.01,new THREE.MeshPhysicalMaterial({color:0xcfe6ff,transparent:true,opacity:.45,roughness:.05}),0,1.58,.14,g);
  G.apron=bx(.4,.7,.02,sm(0x2f6b3a,{roughness:.6}),0,1.0,.135,g);G.det=bx(.07,.11,.04,sm(0xf2c200),.14,1.28,.14,g);G.gl=[];for(const a of[me.AL,me.AR])a.traverse(o=>{if(o.isMesh&&o.geometry.type==='SphereGeometry')G.gl.push(o)});me.gear=G}
 const G=me.gear,P=FLD.ppe;G.suit.color.setHex(P.mono?0xf4f6f8:G.col);G.mask.visible=!!P.resp;G.hood.visible=!!P.papr;G.visor.visible=!!P.visiera;G.apron.visible=!!P.grembiule;G.det.visible=!!P.gasdet;
 G.gl.forEach(o=>{o.visible=!!(P.guanti||P.guanti2||P.gchim);o.material.color.setHex(P.gchim?0x1c6b2a:P.guanti2?0x7a3fb0:0x3c6fb0)})}
/* etichetta del contenitore pesato: tre etichette pronte, una sola è giusta */
cardLabel=function(k){const m=MATS.find(x=>x.k===k),w=W[k],lot=FLD.lots[k],other=MATS.find(x=>x.k!==k&&x.k!=='Ac2O'&&x.t<10===m.t<10)||MATS[0],wl=m.lots.find(l=>l.split(' ·')[0]!==lot);const wrongLot=wl?wl.split(' ·')[0]:lot.replace(/(\d)$/,d=>(+d+1)%10);
 const O=[{ok:1,n:m.n,lot,kg:w.kg},{n:m.n,lot:wrongLot,kg:w.kg},{n:other.n,lot,kg:w.kg}].sort(()=>Math.random()-.5);let sel=-1;
 const lab=(o,i)=>`<button class="opt ${sel===i?'sel':''}" data-lb="${i}" style="display:block"><div class="lotlab U" style="max-width:none"><div class="band" style="font-size:17px;padding:5px 12px">${t('PESATO')}</div><div class="bd" style="font-size:13px"><b>${esc(t(o.n))}</b><br>${t('Lotto')} ${o.lot} · ${fx(o.kg,2)} kg<br>${t('Per il lotto')} SIM-0001 · ${dts(SIM.t)} · ${esc(F.sig.op)}</div></div></button>`;
 const body=()=>`<p class="qs">${t('La stampante ha in coda tre etichette. Leggile e attacca quella di questo contenitore')}: <b>${esc(t(m.n))}</b>, ${t('lotto')} <b>${lot}</b>.</p><div class="opts" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr))">${O.map(lab).join('')}</div>${k==='cat'?`<div class="note w">${t('Catalizzatore Pd/C: resta bagnato, contenitore chiuso subito.')}</div>`:''}`;
 const bind=()=>$$('#card [data-lb]').forEach(b=>b.onclick=()=>{sel=+b.dataset.lb;$('#card .cbd').innerHTML=body();bind()});
 card({title:t('Etichetta del contenitore pesato'),sub:t(m.n),wide:1,body:body(),after:bind,btns:[{l:'Più tardi'},{l:'Attacca questa etichetta',c:'big',fn:()=>{if(sel<0)return t('Scegli un’etichetta');labelDone(k,!O[sel].ok);setTimeout(cardBal,50)}}]})};
/* etichetta del campione: punto di prelievo e riga giusti */
cardSmpLab=function(i){const x=FLD.smp[i],pts=['HY1','R1','Z1','T1','S1'],wp=pts.find(p=>p!==x.eq),ws=ST.find(s=>s.ipc&&s.id!==x.step)||ST[0];
 const O=[{ok:1,eq:x.eq,st:x.step},{eq:wp,st:x.step},{eq:x.eq,st:ws.id}].sort(()=>Math.random()-.5);let sel=-1;
 const body=()=>`<p class="qs">${t('Il campione si etichetta subito, al punto di prelievo. Scegli l’etichetta giusta')}: ${t('riga')} <b>${x.step}</b>, ${t('prelevato da')} <b>${x.eq}</b>.</p><div class="opts" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr))">${O.map((o,j)=>`<button class="opt ${sel===j?'sel':''}" data-lb="${j}" style="display:block"><div class="lotlab U" style="max-width:none"><div class="band" style="font-size:17px;padding:5px 12px">${t('CAMPIONE')}</div><div class="bd" style="font-size:13px"><b>Paracetamolo · SIM-0001</b><br>${t('Riga')} ${o.st} · ${t('punto')} ${o.eq}<br>${dts(x.t)} · ${esc(F.sig.op)}</div></div></button>`).join('')}</div>`;
 const bind=()=>$$('#card [data-lb]').forEach(b=>b.onclick=()=>{sel=+b.dataset.lb;$('#card .cbd').innerHTML=body();bind()});
 card({title:t('Campione prelevato'),sub:x.step+' · '+t(x.n),wide:1,body:body(),after:bind,btns:[{l:'Lo etichetto dopo'},{l:'Attacca questa etichetta',c:'big',fn:()=>{if(sel<0)return t('Scegli un’etichetta');smpLabel(i,!O[sel].ok);wayTo('lab')}}]})};
/* LOTO e permesso di lavoro: i passi vanno fatti nell'ordine giusto */
/* ordine di 29 CFR 1910.147(d): preparazione e arresto, sezionamento, lucchetti, energia residua, verifica; poi prova del gas e permesso */
const LOTOS=[[_('Ferma l’apparecchio con la procedura normale di arresto e avvisa chi lavora nell’area'),_('Prima si arresta in modo ordinato e si sa quali energie ci sono: così non si creano pericoli nuovi.')],
 [_('Seziona tutte le energie: interruttore del motore, azoto, fluido termico'),_('Ogni fonte di energia va isolata al suo organo di sezionamento.')],
 [_('Ogni persona che lavora applica il proprio lucchetto e il proprio cartellino (cassetta di gruppo)'),_('Un lucchetto per persona: la chiave resta a chi lavora e ognuno toglie il suo.')],
 [_('Scarica l’energia residua: sfiata e drena, poi verifica 0 bar sul manometro'),_('Dopo il lucchetto si eliminano pressione, temperatura e prodotto rimasti nelle linee: i sezionamenti da soli non li tolgono.')],
 [_('Prova di avviamento: premi marcia e verifica che non parta'),_('La prova di energia zero dimostra che il sezionamento è quello giusto.')],
 [_('Misura l’atmosfera con il rilevatore: ossigeno 19,5–23,5 %, infiammabili sotto il 10 % del limite inferiore, gas tossico pertinente'),_('Un apparecchio inertizzato contiene azoto: prima di aprirlo si misura.')],
 [_('Firma il permesso di lavoro insieme alla manutenzione'),_('Il permesso mette per iscritto chi fa cosa, dove e con quali precauzioni.')]];
const LOTOX={HY1:_('H₂ e linee di processo: doppio blocco e sfiato o flangia cieca')};
const lotoText=(eq,i)=>t(LOTOS[i][0])+(i===1&&LOTOX[eq]?' · '+t(LOTOX[eq]):'');
function lotoPending(eq){return Object.keys(FLD.fix).find(k=>FLD.fix[k]&&FLD.fix[k].st==='loto'&&FLD.fix[k].eq===eq)}
function cardLoto(eq){FLD.lock=FLD.lock||{};const key=lotoPending(eq);
 if(!key){if(FLD.lock[eq]){const busy=Object.values(FLD.fix).some(f=>f&&f.eq===eq&&f.st==='wait');card({title:'LOTO · '+eq,sub:t('Il tuo lucchetto è sul sezionamento'),body:`<p>${t(busy?'La manutenzione sta ancora lavorando: il lucchetto resta dov’è.':'Lavoro finito e apparecchio richiuso. Togli lucchetto e cartellino solo dopo aver controllato che nessuno sia più al lavoro.')}</p>`,btns:busy?[{l:'Chiudi',c:'big'}]:[{l:'Chiudi'},{l:'Togli lucchetto e cartellino',c:'big',fn:()=>{FLD.lock[eq]=false;log('info',tf(_('{0}: LOTO rimosso, apparecchio di nuovo disponibile'),eq));audit(F.sig.op,'LOTO rimosso',eq)}}]})}return}
 let done=0,err=0;const ord=LOTOS.map((x,i)=>i).sort(()=>Math.random()-.5);
 const body=()=>`<p class="qs">${t('La manutenzione deve aprire l’apparecchio. Tocca i passi nell’ordine in cui si fanno.')}</p><div class="opts">${ord.map(i=>`<button class="opt ${i<done?'right':''}" data-lo="${i}" ${i<done?'disabled':''}><u></u><span>${i<done?(i+1)+' · ':''}${esc(lotoText(eq,i))}</span></button>`).join('')}</div><div id="lotom"></div>`;
 const bind=()=>$$('#card [data-lo]').forEach(b=>b.onclick=()=>{const i=+b.dataset.lo;if(i===5&&done===5&&!FLD.ppe.gasdet){$('#lotom').innerHTML=`<div class="note k">${t('Non hai con te il rilevatore portatile: prendilo nell’armadietto DPI.')}</div>`;return}
   if(i===done){done++;if(typeof sfx==='function')sfx(i===2?'valve':'click');$('#card .cbd').innerHTML=body();bind();if(done===LOTOS.length){FLD.lock[eq]=true;FLD.fix[key].st='wait';if(err)viol('loto',_('Sequenza LOTO sbagliata'),err);log('info',tf(_('{0}: LOTO applicato e permesso di lavoro firmato, la manutenzione inizia'),eq));audit(F.sig.op,'LOTO e permesso di lavoro',eq,err?err+' errori di sequenza':'sequenza corretta');$('#lotom').innerHTML=`<div class="note g">${t('Apparecchio in sicurezza. La manutenzione inizia: il tuo lucchetto resta finché non hanno finito.')}</div>`}}
   else{err++;$('#lotom').innerHTML=`<div class="note k">${t('Non ancora')}: ${esc(t(LOTOS[done][1]))}</div>`;if(typeof sfx==='function')sfx('deny')}});
 card({title:'LOTO · '+eq,sub:t('Lockout/Tagout e permesso di lavoro'),wide:1,body:body(),after:bind,btns:[{l:'Chiudi',c:'big'}]})}
/* lucchetto ancora attaccato dopo la riparazione: tocca a chi l'ha messo toglierlo, e finché c'è l'apparecchio non si comanda.
   Vale come un compito normale: punto giallo sul sezionatore, voce in guida e nel riquadro «Adesso», avviso radio. */
function lotoRemovable(){if(!FLD.lock)return null;for(const eq in FLD.lock){if(!FLD.lock[eq])continue;const busy=Object.values(FLD.fix).some(f=>f&&f.eq===eq&&(f.st==='wait'||f.st==='loto'));if(!busy)return eq}return null}
function lotoBuild(){for(const eq of['Z1','F1','N1','HY1']){const p=panPos(eq),x=p.x+.55,y=FLY[p.fl]+1.25,z=p.z;bx(.05,1.3,.05,sm(0x56636e),x,FLY[p.fl]+.65,z);bx(.22,.3,.12,sm(0x3a434b,{metalness:.3}),x,y,z);const hd=cy(.05,.05,.04,sm(0xb32020),x,y+.02,z+.07,null,12);hd.rotation.x=Math.PI/2;
  const lk=bx(.06,.08,.03,sm(0xc4372b),x+.02,y-.12,z+.08);const tg=plane(signTex(t('NON AZIONARE'),'#c4372b','#fff',256,96),.16,.06,x+.02,y-.22,z+.085,0);(SAF.locks=SAF.locks||{})[eq]=[lk,tg];
  const h={id:'loto:'+eq,fl:p.fl,x,y,z:z+.1,ic:'sw',lbl:()=>t('Sezionatore')+' '+eq,vis:()=>!!lotoPending(eq)||!!(FLD.lock&&FLD.lock[eq])};HS.push(h);HSI[h.id]=h}}
/* agganci alle funzioni esistenti */
{const use0=gmUse,verb0=gmVerb,gate0=fldGate,init0=worldInit,hud0=hudTick,isp0=onIsp,todo0=gmTodoHS;
 worldInit=function(){init0();sifoBuild();lotoBuild();avatarGear()};
 gmVerb=function(id){if(id.startsWith('sifo:'))return t('Leggi la SiFo');if(id.startsWith('loto:'))return t(lotoPending(id.slice(5))?'Applica LOTO':'Togli il tuo lucchetto');return verb0(id)};
 gmUse=function(id){if(id.startsWith('sifo:')){cardSifo(id.slice(5));return}if(id.startsWith('loto:')){cardLoto(id.slice(5));return}
  const need=sifoNeedFor(id),miss=need.filter(st=>!ppeHas(st));
  if(miss.length&&id!=='ppe'){const at=SIFOAT[id]||(id.includes(':')&&SIFO[id.split(':')[1]]?id.split(':')[1]:'giro');if(MODE==='exam')viol('ppe',_('Attività iniziata senza la vestizione prevista dalla SiFo'),2);if(typeof sfx==='function')sfx('deny');cardSifo(at,need);return}
  if(SIFOAT[id]&&!SAF['seen:'+id]&&MODE!=='exam'){SAF['seen:'+id]=1;cardSifo(SIFOAT[id],need,()=>use0(id));return}
  use0(id);if(id==='ppe')avatarGear()};
 fldGate=function(name,a){const g=gate0(name,a);if(g)return g;if(FLD.lock&&FLD.lock[selEq])return t(_('apparecchio sotto LOTO: prima finiscono i lavori, poi togli il tuo lucchetto'));if(name==='agit'&&a[0]==='R1'&&FLD.flags.agitTrip)return t(_('protezione del motore intervenuta: chiama E&I'));return null};
 gmTodoHS=function(){const o=todo0();const lr=lotoRemovable();if(lr&&MODE!=='exam')o['loto:'+lr]=1;if(MODE!=='exam')for(const eq of['Z1','F1','N1','HY1'])if(lotoPending(eq))o['loto:'+eq]=1;return o};
 hudTick=function(){hud0();safetyTick(.25)};
 {const g0=guideState;guideState=function(s){const g=g0(s),eq=lotoRemovable();if(!eq||!g||!FLD.on||MODE==='exam')return g;
  const q={it:'Manutenzione finita su '+eq+': togli il tuo lucchetto e il cartellino dal sezionatore',de:'Instandhaltung an '+eq+' fertig: dein Schloss und das Schild am Trennschalter entfernen',a:'hs:loto:'+eq,eq,ok:()=>lotoRemovable()!==eq},L=g.L.concat([q]),i=L.length-1;s.gdn=s.gdn||[];s.gdn[i]=false;return {L,cur:g.cur<0?i:g.cur}}}
 {const f0=onFix;onFix=function(k,r){f0(k,r);const e=FLD.fix[k]&&FLD.fix[k].eq;if(e&&FLD.lock&&FLD.lock[e]){toast(acL('Lavoro finito su '+e+': togli il tuo lucchetto dal sezionatore','Arbeit an '+e+' fertig: dein Schloss am Trennschalter entfernen'));if(typeof shiftRadio==='function')shiftRadio('OP2','Lavoro finito su '+e+'. Puoi togliere il lucchetto.','Arbeit an '+e+' fertig. Du kannst dein Schloss entfernen.','attention')}}}
 onIsp=function(ev,x){isp0(ev,x);if(ev==='arrive'){SAF.posT=30;if(Math.random()<(MODE==='guided'?1:MODE==='auto'?.8:.4))setTimeout(()=>tipIsp(true),2500+Math.random()*3000)}}}
/* i colleghi sanno cosa stai facendo e ti avvisano per radio */
function tipIsp(first){if(typeof shiftRadio!=='function'||!NPC.isp||!NPC.isp.vis)return;const who=typeof shiftName==='function'?shiftName():'Ispezione',fl=NPC.isp.fl,s=ST[SIM.stepI],L=[],D=[];
 if(first){L.push(`Occhio: ${who} in giro, adesso è al ${FLOORN[fl].toLowerCase()}.`);D.push(`Achtung: ${who} unterwegs, jetzt im ${['Erdgeschoss','1. Stock','2. Stock','3. Stock'][fl]}.`)}else{L.push(`Si è spostato al ${FLOORN[fl].toLowerCase()}${fl===PL.fl?': è sul tuo piano':''}.`);D.push(`Er ist jetzt im ${['Erdgeschoss','1. Stock','2. Stock','3. Stock'][fl]}${fl===PL.fl?': auf deinem Stockwerk':''}.`)}
 if(s&&first){L.push(`Tu sei sulla ${s.id}: tieni il batch record aggiornato alla riga.`);D.push(`Du bist bei ${s.id}: halte den Batch Record auf dem Stand der Zeile.`)}
 const mess=messOpen();if(inProd(FLD.pos)&&!ppeHas('base')){L.push('Sei in reparto senza DPI: sistemati prima che ti veda.');D.push('Du bist ohne PSA im Betrieb: bring das in Ordnung, bevor er dich sieht.')}
 else if(dvOpenN()){L.push('Hai una deviazione ancora da documentare: te la chiederà.');D.push('Du hast eine Abweichung noch nicht dokumentiert: er wird danach fragen.')}
 else if(Object.keys(FLD.wc).some(k=>!FLD.wc[k].lab&&CHD[k]==null)){L.push('C’è un contenitore pesato senza etichetta.');D.push('Ein eingewogener Behälter ist ohne Etikette.')}
 else if(mess.length){const m=mess[0];L.push(`Al ${FLOORN[m.fl].toLowerCase()} c’è ancora questo: ${MESS[m.type].n.toLowerCase()}.`);D.push(`Im ${['Erdgeschoss','1. Stock','2. Stock','3. Stock'][m.fl]} liegt noch etwas herum, das nicht dorthin gehört.`)}
 else if(FLD.smp.some(x=>x.st==='cart')){L.push('Hai ancora un campione con te: portalo al laboratorio.');D.push('Du hast noch eine Probe bei dir: bring sie ins Labor.')}
 else if(first){L.push('Da te mi sembra tutto in ordine. Rispondi solo a quello che ti chiede.');D.push('Bei dir sieht alles ordentlich aus. Antworte nur auf das, was er fragt.')}
 shiftRadio('OP2',L.join(' '),D.join(' '),'attention')}
function tipWork(){if(typeof shiftRadio!=='function'||MODE==='exam')return;const s=ST[SIM.stepI];if(!s)return;let it=null,de=null;
 if(s.hold&&s.hold.min>=30){it=`Sulla ${s.id} hai ${s.hold.min} minuti di attesa: buon momento per un giro e per sistemare quello che è rimasto in sospeso.`;de=`Bei ${s.id} hast du ${s.hold.min} Minuten Wartezeit: guter Moment für einen Rundgang und für Offenes.`}
 else if(s.ipc){it=`Per la ${s.id} serve il campione: etichettalo al punto di prelievo, il laboratorio senza etichetta non lo prende.`;de=`Für ${s.id} braucht es die Probe: am Probenahmepunkt etikettieren, ohne Etikette nimmt das Labor sie nicht an.`}
 else if(s.id==='IDR7'){it='Prima dell’idrogeno: rilevatore portatile addosso e valvola del pacco bombole aperta. Io resto in ascolto.';de='Vor dem Wasserstoff: tragbares Gaswarngerät an und Ventil am Flaschenbündel offen. Ich bleibe auf Empfang.'}
 else if(s.id==='C2'){it='Dosaggio dell’anidride: tieni d’occhio TIC-1101. Se sale e non scende, fermi il dosaggio, non l’agitatore.';de='Anhydrid-Dosierung: TIC-1101 im Auge behalten. Steigt sie und fällt nicht, Dosierung stoppen, nicht das Rührwerk.'}
 else if(dvOpenN()){it='Ti ricordo che hai una deviazione aperta sul tablet.';de='Zur Erinnerung: auf dem Tablet ist noch eine Abweichung offen.'}
 if(it)shiftRadio('OP2',it,de)}
/* stonatura breve quando ti accorgi di avere qualcuno alle spalle */
function sting(){if(typeof tone!=='function')return;tone(92,.9,'sawtooth',.16,58);tone(740,.5,'sine',.09,520);tone(1480,.22,'square',.05,null,.02)}
function safetyTick(dt){if(!GM.started||GM.over||!FLD.on)return;sifoRelang();avatarGear();
 if(SAF.locks)for(const eq in SAF.locks)SAF.locks[eq].forEach(m=>m.visible=!!(FLD.lock&&FLD.lock[eq]));
 // rilevatore portatile nella zona dell'idrogeno
 if(E.HY1.h2On&&PL.fl===2&&Math.hypot(PL.x-E.HY1.x,PL.z)<5&&!FLD.ppe.gasdet){SAF.detT+=dt;if(SAF.detT>3&&!SAF.detV){SAF.detV=1;viol('ppe',_('Nella zona dell’idrogeno senza rilevatore portatile'),2);if(typeof shiftRadio==='function')shiftRadio('Leitstand','Sei vicino a HY1 con l’idrogeno aperto e senza rilevatore portatile.','Du bist bei HY1 mit offenem Wasserstoff und ohne tragbares Gaswarngerät.','attention')}}else{SAF.detT=0;if(!E.HY1.h2On)SAF.detV=0}
 // segnali indiretti: odori
 if(FAULT.seal&&PL.fl===2&&Math.hypot(PL.x-E.R1.x,PL.z)<4&&!SAF.smell1){SAF.smell1=1;toast(t('Vicino alla tenuta di R1 c’è una traccia di liquido e un odore pungente di acido acetico'))}
 if(E.D1.dosing&&PL.fl===3&&Math.hypot(PL.x-E.D1.x,PL.z-E.D1.z)<3&&!ppeHas('corrosivi')&&!SAF.smell2){SAF.smell2=1;toast(t('Senti l’odore pungente dell’anidride acetica vicino a D1: senza visiera non ci stai'))}
 // colleghi
 if(SIM.stepI!==SAF.lastStep){SAF.lastStep=SIM.stepI;if(Math.random()<.45)setTimeout(tipWork,3000)}
 const n=NPC.isp;if(!n)return;if(n.vis&&(ISP.st==='go'||ISP.st==='look')){SAF.posT-=dt;if(SAF.posT<=0){SAF.posT=40+Math.random()*30;if(MODE!=='exam'||Math.random()<.4)tipIsp(false)}}
 // l'ispettore che ti arriva alle spalle
 const vid=(typeof SHIFT!=='undefined'?SHIFT.visits.length:ISP.n)||1,d=npcDist('isp');
 if(!SAF.sneak&&n.vis&&ISP.st==='look'&&!SAF.sn[vid]&&n.fl===PL.fl&&PL.st==null&&d>3&&d<16&&!gmBlocked()&&Math.random()<dt*.35){SAF.sn[vid]=1;SAF.sneak='go';SAF.snT=45;ISP.st='sneak';sneakGo()}
 if(SAF.sneak){SAF.snT-=dt;const fx=-Math.sin(PL.ry),fz=-Math.cos(PL.ry),dx=n.x-PL.x,dz=n.z-PL.z,dd=Math.hypot(dx,dz)||1,ang=Math.acos(clamp((dx*fx+dz*fz)/dd,-1,1));
  if(SAF.sneak==='wait'&&dd>3.2&&n.fl===PL.fl&&!n.path.length){SAF.sneak='go';sneakGo()}
  if(n.fl===PL.fl&&dd<3.4&&ang<.6&&!n.path.length&&!gmBlocked()){SAF.sneak=null;sting();toast(t('Ti giri: l’ispettore è a un passo da te e ti sta guardando lavorare'));sneakEnd(true)}
  else if(SAF.snT<=0||n.fl!==PL.fl&&SAF.sneak==='wait'){SAF.sneak=null;sneakEnd(false)}}}
function sneakGo(){const bx0=PL.x+Math.sin(PL.ry)*1.5,bz0=PL.z+Math.cos(PL.ry)*1.5,q=collide(bx0,bz0,PL.fl);npcGo('isp',{x:q[0],z:q[1],fl:PL.fl},0,()=>{if(SAF.sneak)SAF.sneak='wait'});NPC.isp.v=Math.max(NPC.isp.v,2.2)}
function sneakEnd(seen){const s=ST[SIM.stepI];ISP.at=s&&PLACES[s.eq]?s.eq:'sala';ISP.st='look';ISP.wait=seen?2.5:1;ISP.moving=false}

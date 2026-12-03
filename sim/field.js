/* ================= CAMPO: ciò che l'operatore fa di persona =================
   Logica pura (niente DOM, niente 3D): si può provare in Node.
   FLD è lo stato fisico: DPI indossati, carrello, valvole manuali, pinze di terra,
   cartellini di stato, campioni, controlli fatti sul posto. Il motore di processo
   (engine.js) resta invariato: qui si decide solo se un'azione è fisicamente possibile. */
const xL=(i,d)=>typeof acL==='function'?acL(i,d):i;   // testo IT/DE per le stringhe nuove
const _=s=>s;                                   // segna le stringhe da tradurre (vedi i18n.js)
const tf=(s,...a)=>t(s).replace(/\{(\d)\}/g,(m,i)=>a[+i]);
const FLD={on:false,ppe:{},cart:[],gnd:{},mv:{},tag:{},tagInfo:{},logb:{},seen:{},judged:{},at:{},lots:{},wc:{},smp:[],mess:[],calls:[],viol:[],anom:{},fix:{},flags:{},obs:{},csOpen:{},lost:0,
 op2:{st:'idle',eta:0,for:null},remote:false,loc:'spog',fl:0};

/* ---------- luoghi (per telefonate, colleghi, ispettore, mappa) ---------- */
const FRONT={reac:v=>v.R+1.35,filt:()=>1.5,cent:()=>1.9,nut:()=>2.1,dry:()=>2.2,pack:()=>1.7,dose:()=>1.4,tank:()=>1.8,wb:()=>2.3};
const PLACES={spog:{x:15.4,z:10.4,fl:0,n:_('Spogliatoio')},sala:{x:7.7,z:11.4,fl:0,n:_('Sala controllo')},lab:{x:.3,z:10.6,fl:0,n:_('Laboratorio IPC')},mag:{x:-5.4,z:13.9,fl:0,n:_('Magazzino materie prime')},
 quar:{x:-11.7,z:13.9,fl:0,n:_('Gabbia quarantena')},fusti:{x:-11.3,z:2.9,fl:0,n:_('Stazione fusti')},h2:{x:15.0,z:-1.9,fl:0,n:_('Pacco bombole idrogeno')},vp:{x:10.3,z:-1.3,fl:0,n:_('Gruppo vuoto VP1')},
 CS1:{x:-8.1,z:1.2,fl:3,n:_('Stazione di carico CS1')},CS2:{x:4.9,z:1.2,fl:3,n:_('Stazione di carico CS2')}};
for(const id in E){const v=E[id];PLACES[id]={x:v.x,z:(v.z||0)+(FRONT[v.type]||(()=>1.6))(v),fl:v.fl,n:v.name}}
/* un'anomalia è ancora presente finché la riparazione non è finita */
const anomOn=k=>!!FLD.anom[k]&&!(FLD.fix[k]&&FLD.fix[k].st==='done');
const FLOORN=[_('Piano terra'),_('Piano 1'),_('Piano 2'),_('Piano 3')];

/* ---------- DPI ---------- */
const PPE=[{k:'tuta',n:_('Tuta da lavoro antistatica'),s:'EN 1149-5',set:'base',ic:'suit'},{k:'scarpe',n:_('Scarpe di sicurezza antistatiche'),s:'EN ISO 20345',set:'base',ic:'shoe'},
 {k:'casco',n:_('Casco'),s:'EN 397',set:'base',ic:'helm'},{k:'occhiali',n:_('Occhiali di protezione'),s:'EN 166',set:'base',ic:'gogg'},
 {k:'guanti',n:_('Guanti di protezione'),s:'EN ISO 374',set:'mani',ic:'glov'},{k:'gasdet',n:_('Rilevatore portatile O₂ / H₂'),s:'EN 60079-29-1',set:'det',ic:'det'},
 {k:'mono',n:_('Tuta monouso'),s:'EN 13982-1 · tipo 5',set:'polveri',ic:'suit'},{k:'resp',n:_('Semimaschera filtrante FFP3'),s:'EN 149',set:'polveri',ic:'mask'},{k:'papr',n:_('Elettroventilatore con cappuccio'),s:'EN 12941',set:'polveri',ic:'mask'},{k:'guanti2',n:_('Doppi guanti'),s:'EN ISO 374',set:'polveri',ic:'glov'},
 {k:'visiera',n:_('Visiera'),s:'EN 166',set:'corrosivi',ic:'visor'},{k:'gchim',n:_('Guanti chimici a manichetta'),s:'EN ISO 374',set:'corrosivi',ic:'glov2'},{k:'grembiule',n:_('Grembiule antiacido'),s:'EN 14605',set:'corrosivi',ic:'apron'}];
/* cosa serve per ogni tipo di attività: una voce tra parentesi quadre = basta uno dei due */
const PPERQ={base:['tuta','scarpe','casco','occhiali'],polveri:['mono',['resp','papr'],'guanti2','occhiali'],corrosivi:['visiera','gchim','grembiule'],mani:[['guanti','guanti2','gchim']],det:['gasdet']};
const PPEN=k=>t((PPE.find(p=>p.k===k)||{n:k}).n);
const PPESET={base:_('DPI di base'),polveri:_('DPI per polveri tossiche'),corrosivi:_('DPI per liquidi corrosivi'),mani:_('Guanti'),det:_('Rilevatore portatile')};
const ppeHas=set=>PPERQ[set].every(r=>Array.isArray(r)?r.some(k=>FLD.ppe[k]):FLD.ppe[r]);
const ppeMiss=set=>PPERQ[set].filter(r=>Array.isArray(r)?!r.some(k=>FLD.ppe[k]):!FLD.ppe[r]).map(r=>Array.isArray(r)?r.map(PPEN).join(' '+t('oppure')+' '):PPEN(r));
const ppeNeed=set=>ppeHas(set)?null:tf(_('mancano i {0}: {1}'),t(PPESET[set]),ppeMiss(set).join(', '));
/* zona in cui servono i DPI di base: tutto tranne spogliatoio, sala controllo, laboratorio, corridoio pedonale */
function inProd(p){p=p||FLD.pos;if(!p)return false;if(p.fl>0)return true;return p.z<4.9}

/* ---------- violazioni e punteggio ---------- */
function viol(k,msg,w){FLD.viol.push({t:SIM.t,k,msg,w:w||1});if(typeof onViol==='function')onViol(k,msg)}
const violN=k=>FLD.viol.filter(v=>v.k===k).length;

/* ---------- valvole manuali ---------- */
const MV={'V-9001':{n:_('Intercetto idrogeno al pacco bombole'),fl:0},'V-1501':{n:_('Uscita D1 verso R1'),fl:3},
 'V-1601':{n:_('Ingresso F0 da HY1'),fl:1},'V-1602':{n:_('Uscita F0 verso R1'),fl:1},'V-1603':{n:_('Drenaggio F0'),fl:1,drain:'HY1'},
 'V-2001':{n:_('Alimentazione Z1 da R1'),fl:1},'V-2003':{n:_('Filtrato Z1 verso ML1'),fl:1},
 'V-1701':{n:_('Ingresso F1 da R2'),fl:1},'V-1702':{n:_('Uscita F1 verso R3'),fl:1},'V-1703':{n:_('Drenaggio F1'),fl:1,drain:'R2'},
 'V-2101':{n:_('Alimentazione N1 da R3'),fl:1},'V-3021':{n:_('Salamoia al condensatore di T1'),fl:0}};
const LINEUP={HY1:{open:['V-1601','V-1602'],shut:['V-1603']},R1:{open:['V-2001','V-2003'],shut:[]},R2:{open:['V-1701','V-1702'],shut:['V-1703']},R3:{open:['V-2101'],shut:[]}};
const mvOpen=k=>!!FLD.mv[k];
function mvSet(k,on){FLD.mv[k]=!!on;log('info',tf(_('{0}: valvola manuale {1}'),k,on?t('aperta'):t('chiusa')));if(typeof audit==='function')audit(F.sig.op,'Valvola manuale',k,on?'aperta':'chiusa')}
const lineOK=id=>!LINEUP[id]||(LINEUP[id].open.every(mvOpen)&&LINEUP[id].shut.every(k=>!mvOpen(k)));
/* chiamate dal motore (engine.js) durante i trasferimenti */
function fieldRouteFlow(id){if(!FLD.on||!LINEUP[id])return 1;const L=LINEUP[id];if(!L.open.every(mvOpen)){once('lu'+id+Math.floor(SIM.t/20),'warn',tf(_('{0}: valvola di fondo aperta ma il livello non scende: controllare sul posto le valvole manuali del percorso'),id));return 0}return 1}
function fieldTransfer(id,part){if(!FLD.on||!LINEUP[id])return;const d=LINEUP[id].shut.find(mvOpen);if(!d)return;let l=0;for(const k in part){const q=part[k]*.06;part[k]-=q;if(k!=='col')l+=q}FLD.lost+=l;
 once('drain'+d,'dev',tf(_('{0}: valvola di drenaggio {1} aperta durante il trasferimento: prodotto perso verso lo scarico'),id,d))}

/* ---------- pinze di terra ---------- */
const GND={DRUM:_('Fusto di anidride acetica e linea verso D1'),CS1:_('Stazione di carico CS1'),CS2:_('Stazione di carico CS2'),Z1:_('Contenitore del grezzo sotto lo scarico di Z1'),S1:_('Fusti del prodotto sotto il setaccio S1')};
function gndSet(k,on){FLD.gnd[k]=!!on;log('info',tf(_('{0}: pinza di terra {1}'),k==='DRUM'?t('Stazione fusti'):k,on?t('collegata'):t('scollegata')))}

/* ---------- lotti, carrello, pesata ---------- */
const lotStr=code=>{for(const m of MATS){const l=m.lots.find(x=>x.split(' ·')[0]===code);if(l)return [m,l]}return [null,null]};
const TODAY='02.12.2026';
const dnum=s=>{const p=String(s||'').split('.');return p.length===3?+p[2]*372+ +p[1]*31+ +p[0]:p.length===2?+p[1]*372+ +p[0]*31+31:0};
/* dove sta fisicamente ogni pallet: R = scaffale rilasciati, Q = gabbia, X = area respinti. L'evento “lotMis” sposta un pallet in quarantena tra i rilasciati */
function lotZone(code){if(FLD.anom.lotMis===code)return 'R';const li=LOTINFO[code]||{st:'R'};return li.st==='R'?'R':li.st==='X'?'X':'Q'}
function lotScan(code){const [m]=lotStr(code),li=LOTINFO[code]||{st:'R'};FLD.seen['lot:'+code]=SIM.t;
 if(!m)return {ok:false,msg:_('codice sconosciuto')};
 if(li.st!=='R')return {ok:false,st:li.st,m,msg:tf(_('{0} · stato {1}: prelievo bloccato dal sistema'),code,t(LOTST[li.st]))};
 return {ok:true,st:'R',m}}
function lotPick(code){const r=lotScan(code);if(!r.ok){log('ilk',t('Permissivo non soddisfatto: ')+r.msg);return r.msg}const k=r.m.k;if(W[k])return t(_('materiale già pesato'));
 if(FLD.lots[k]===code)return null;FLD.lots[k]=code;FLD.cart=FLD.cart.filter(c=>!(c.kind==='lot'&&c.k===k));
 if(k==='Ac2O'){FLD.flags.drumAt=true;log('info',tf(_('Magazzino: fusto {0} portato dal carrellista alla stazione fusti'),code))}else{FLD.cart.push({kind:'lot',k,lot:code});log('info',tf(_('Magazzino: {0}, lotto {1} sul carrello'),t(r.m.n),code))}
 if(typeof audit==='function')audit(F.sig.op,'Prelievo materiale',code,r.m.n);return null}
/* pesata conclusa alla bilancia: kg è il valore fermo sul display */
function weighDone(k,kg){const code=FLD.lots[k];if(!code)return t(_('porta prima il materiale alla bilancia'));const [m,l]=lotStr(code);const r=ACT.weigh(k,kg,l);if(r)return r;
 if(anomOn('cal:WB1')&&k!=='Ac2O')FLD.flags.badBal=(FLD.flags.badBal||0)+1;
 if(k!=='Ac2O'){FLD.wc[k]={lab:false,kg:W[k].kg,lot:code};FLD.cart=FLD.cart.filter(c=>!(c.kind==='lot'&&c.k===k));FLD.cart.push({kind:'pes',k,lot:code,kg:W[k].kg,lab:false})}return null}
/* etichetta applicata ma sbagliata: alla bilancia si può rifare (la correzione resta nell'audit, l'errore resta contato) */
function labelFixable(k){const c=FLD.cart.find(x=>x.kind==='pes'&&x.k===k);if(c&&c.bad)return true;if(FLD.wc[k]&&FLD.wc[k].bad)return true;for(const st in FLD.at)if(FLD.at[st][k]&&FLD.at[st][k].bad)return true;return false}
function labelDone(k,bad){const fix=!bad&&labelFixable(k);if(fix&&typeof audit==='function')audit(F.sig.op,xL('Correzione etichetta','Etikettenkorrektur'),k,xL('etichetta errata sostituita con quella corretta','falsches Etikett durch das richtige ersetzt')+' · '+t(MATS.find(m=>m.k===k).n));const c=FLD.cart.find(x=>x.kind==='pes'&&x.k===k);if(c){c.lab=true;c.bad=!!bad}if(FLD.wc[k]){FLD.wc[k].lab=true;FLD.wc[k].bad=!!bad}for(const st in FLD.at)if(FLD.at[st][k]){FLD.at[st][k].lab=true;FLD.at[st][k].bad=!!bad}if(bad)FLD.flags.badLabel=(FLD.flags.badLabel||0)+1;log('info',tf(_('WB1: etichetta applicata al contenitore di {0}'),t(MATS.find(m=>m.k===k).n)))}
const DEST={pNP:'CS1',cat:'CS1',dit:'CS2',carb:'CS2',crude:'CS2',seed:'R3'};
const cartHas=(kind,k)=>FLD.cart.find(c=>c.kind===kind&&(k==null||c.k===k));
/* Il carrello è un oggetto del mondo (sim/cart.js, FLD.cartw). «cartHeavy» = lo stai spingendo adesso, vuoto o carico: è ciò che
   vogliono sapere movimento, scale, mani, suoni e guida (restano com'erano scritti). Il carico è un'altra cosa: cartLoaded(). */
const cartLoaded=()=>FLD.cart.some(c=>c.kind==='lot'||c.kind==='pes'||c.kind==='crude'||c.kind==='drumcat');
const cartHeld=()=>!!(FLD.cartw&&FLD.cartw.held);
const cartHeavy=cartHeld;
/* consegna alla stazione di carico tutto ciò che sul carrello è destinato lì */
function deliver(st){const mine=FLD.cart.filter(c=>(c.kind==='pes'||c.kind==='crude')&&DEST[c.k]===st);if(!mine.length)return t(_('sul carrello non c’è materiale per questa stazione'));
 FLD.at[st]=FLD.at[st]||{};mine.forEach(c=>{FLD.at[st][c.k]={lab:c.lab,bad:c.bad,lot:c.lot,kg:c.kg}});FLD.cart=FLD.cart.filter(c=>!mine.includes(c));
 log('info',tf(_('{0}: consegnati {1}'),st,mine.map(c=>t(c.k==='crude'?'Grezzo umido':MATS.find(m=>m.k===c.k).n)).join(', ')));return null}
const atSt=(st,k)=>FLD.at[st]&&FLD.at[st][k];

/* ---------- carichi di solidi: si fanno alla stazione, non dal DCS ---------- */
function chargeGate(cid){const c=CH.find(x=>x.id===cid);if(!c||c.water)return null;const st=DEST[cid==='crude'?'crude':c.w||cid];const a=atSt(st,cid==='crude'?'crude':c.w);
 if(!a)return tf(_('porta prima il materiale a {0}'),st);if(!a.lab)return t(_('contenitore senza etichetta: identità non verificabile, non si carica'));if(a.bad)return t(_('l’etichetta non corrisponde al materiale pesato: non si carica. Torna alla bilancia, correggi l’etichetta e segnalalo'));
 if(st!=='R3'&&!FLD.gnd[st])return t(_('collega prima la pinza di terra'));const need=cid==='cat'?ppeNeed('mani'):ppeNeed('polveri');if(need)return need;return null}
function chargeAt(cid){const g=chargeGate(cid);if(g){log('ilk',t('Permissivo non soddisfatto: ')+g);return g}const r=ACT.charge(cid);if(r)return r;const st=DEST[cid==='crude'?'crude':(CH.find(x=>x.id===cid).w||cid)];if(st!=='R3')FLD.csOpen[st]=true;return null}
function csClose(st){FLD.csOpen[st]=false;log('info',tf(_('{0}: valvola di carico chiusa e bloccata'),st))}
function fldLeak(){return FLD.on&&(FLD.csOpen.CS1||anomOn('gasket'))}

/* ---------- porta da cui si comanda: pannello locale o sala controllo ---------- */
const PANELS=['HY1','R1','R2','R3','F0','F1','Z1','N1','T1'];
function canOperate(eq){if(!FLD.on||FLD.remote)return true;if(FLD.loc==='sala')return true;return FLD.panel===eq||(eq==='D1'&&FLD.panel==='R1')}
/* azioni che nel campo hanno un prerequisito fisico; restituisce il motivo oppure null */
function fldGate(name,a,toggleOn){if(!FLD.on)return null;
 if(name==='weigh')return t(_('la pesata si fa alla bilancia della cabina WB1'));
 if(name==='hood')return null;
 if(name==='charge'){const c=CH.find(x=>x.id===a[0]);if(c&&!c.water)return t(_('i solidi si caricano sul posto, alla stazione di carico'));return null}
 if(name==='h2'&&!E.HY1.h2On){if(!mvOpen('V-9001'))return t(_('la valvola manuale del pacco bombole V-9001 è chiusa (piano terra)'));if(anomOn('saf:h2det'))return t(_('rilevatore di idrogeno in guasto: niente idrogeno finché non è riparato'))}
 if(name==='dose'&&!E.D1.dosing&&!mvOpen('V-1501'))return t(_('la valvola manuale V-1501 all’uscita di D1 è chiusa (piano 3)'));
 if(name==='peel'){if(!FLD.flags.bagZ1)return t(_('metti prima il contenitore sotto lo scarico di Z1'));if(!FLD.gnd.Z1)return t(_('collega prima la pinza di terra al contenitore'))}
 if(name==='vready'||name==='drums'||name==='qc')return t(_('questa operazione si fa sul posto'));
 if(name==='valve'&&a[0]==='T1'&&!E.T1.valve){if(!FLD.gnd.S1)return t(_('collega prima a terra i fusti sotto il setaccio'));if(FLD.judged['sieve:pre']==null)return t(_('controlla prima l’integrità del setaccio'))}
 return null}

/* ---------- campioni: prelievo, etichetta, consegna al laboratorio ---------- */
const SMPAT={IDR9:'HY1',C4:'R1',D8:'Z1',I5:'T1',J3:'S1'};
function smpTake(){const s=ST[SIM.stepI];if(!s)return t(_('nessuna riga in corso'));const isQC=s.id==='J3';if(!s.ipc&&!isQC)return t(_('questa riga non chiede un campione'));
 if(FLD.smp.some(x=>x.step===s.id&&x.st!=='done'))return t(_('un campione di questa riga è già in corso'));
 if(isQC){if(!F.drums)return t(_('pesare ed etichettare prima i fusti'))}else if(s.ipcS&&!s.ipcS.res)return t(_('campione già in laboratorio'));
 const hot=(s.id==='C4');const need=ppeNeed(hot?'corrosivi':'mani');if(need){viol('ppe',_('Campionamento senza i DPI richiesti'),2);return need}
 if(s.id==='IDR9'&&!E.HY1.h2On&&E.HY1.H2>1){}
 FLD.smp.push({step:s.id,n:isQC?_('Campione QC del prodotto finito'):s.ipc.n,snap:isQC?null:s.ipc.f(),t:SIM.t,lab:false,st:'cart',eq:SMPAT[s.id]});
 log('info',tf(_('{0}: campione prelevato ({1})'),s.id,t(isQC?'Campione QC del prodotto finito':s.ipc.n)));return null}
function smpLabel(i,bad){const x=FLD.smp[i];if(x){x.lab=true;x.bad=!!bad;log('info',tf(_('{0}: campione etichettato'),x.step))}}
function smpDeliver(){const mine=FLD.smp.filter(x=>x.st==='cart');if(!mine.length)return t(_('non hai campioni da consegnare'));const out=[];
 mine.forEach(x=>{if(x.lab&&x.bad){x.st='done';x.rej=true;out.push(tf(_('{0}: l’etichetta non corrisponde alla richiesta di analisi, il laboratorio non lo accetta. Va ripetuto'),x.step));log('dev',tf(_('{0}: campione consegnato con etichetta sbagliata: non identificabile, scartato dal laboratorio'),x.step));return}if(!x.lab){x.st='done';x.rej=true;out.push(tf(_('{0}: campione senza etichetta, il laboratorio non lo accetta. Va ripetuto'),x.step));log('dev',tf(_('{0}: campione consegnato senza etichetta: non identificabile, scartato dal laboratorio'),x.step));return}
  x.st='lab';x.tLab=SIM.t;const s=ST.find(q=>q.id===x.step);
  if(x.step==='J3'){x.left=30;out.push(t(_('Campione QC accettato: risultato tra 30 min')))}
  else{s.ipcS={left:s.ipc.d,res:null,snap:x.snap};out.push(tf(_('{0}: campione accettato, risultato tra {1} min'),x.step,s.ipc.d));log('info',tf(_('{0}: campione in laboratorio ({1}), risultato tra {2} min'),x.step,t(s.ipc.n),s.ipc.d))}});
 return out.join('\n')}
function smpTick(dt){for(const x of FLD.smp){if(x.st!=='lab')continue;if(x.step==='J3'){x.left-=dt;if(x.left<=0){x.st='done';ACT.qc()}}else{const s=ST.find(q=>q.id===x.step);if(s&&s.ipcS&&s.ipcS.res){x.st='done';x.res=s.ipcS.res}}}}
const smpOpen=()=>FLD.smp.filter(x=>x.st!=='done');

/* ---------- cartellini di stato e logbook ---------- */
const LCEQ=['HY1','F0','R1','Z1','R2','F1','R3','N1','T1','S1'];
function tagInit(){for(const id in E){FLD.tag[id]='P';FLD.tagInfo[id]={clean:'01.12.2026',valid:'08.12.2026',by:'OP3'};FLD.logb[id]=[{t:-1440,txt:_('Pulizia secondo SOP, controllo visivo: pulito'),by:'OP3'}]}}
function tagTruth(id){const i=FLD.tagInfo[id]||{};if(FLD.tag[id]==='D')return {ok:false,why:_('apparecchio non pulito (cartellino DA PULIRE)')};if(dnum(i.valid)<dnum(TODAY))return {ok:false,why:_('validità della pulizia scaduta')};
 if(FLD.anom.leftover===id&&!FLD.fix.leftover)return {ok:false,why:_('residuo del lotto precedente nell’area')};return {ok:true}}
function tagSet(id,st,note){FLD.tag[id]=st;(FLD.logb[id]=FLD.logb[id]||[]).push({t:SIM.t,txt:note||(st==='U'?_('Inizio uso: Paracetamolo, lotto SIM-0001'):st==='D'?_('Fine uso: lotto SIM-0001, da pulire'):_('Pulito')),by:F.sig.op});
 if(typeof audit==='function')audit(F.sig.op,'Cartellino di stato',id,st==='U'?'IN USO':st==='D'?'DA PULIRE':'PULITO')}

/* ---------- controlli sul posto con giudizio dell'operatore ---------- */
/* ogni controllo: fatti che si vedono (facts) e la verità (ok). L'operatore dichiara conforme / non conforme */
const CALPT={WB1:[_('Bilancia della cabina WB1'),'WI-0508'],R1:[_('Sonda di temperatura di R1'),'TIC-1101'],HY1:[_('Analizzatori di O₂ e H₂ di HY1'),'AI-1004 / AI-1005'],N1:[_('Trasmettitore di pressione di N1'),'PIC-2103']};
const INSP={
 doc:{n:_('Ordine di produzione e documenti del lotto'),ok:()=>!(anomOn('docVer')),
  facts:()=>[[_('Ordine di produzione'),'PO-4471 · Paracetamolo'],[_('Lotto sull’ordine'),'SIM-0001'],[_('Lotto sul batch record'),'SIM-0001'],[_('Batch record master richiesto dall’ordine'),'MBR-SIM-APAP-001 '+t('versione')+' '+(anomOn('docVer')?'2.0':'1.0'),anomOn('docVer')],[_('Batch record stampato'),'MBR-SIM-APAP-001 '+t('versione')+' 1.0'],[_('Pagine del batch record'),t('complete, numerate, senza pagine mancanti')]]},
 util:{n:_('Servizi di reparto'),ok:()=>!(anomOn('util')),
  facts:()=>{const a=anomOn('util')?FLD.anom.util:null;return [[_('Azoto di rete'),(a==='n2'?'3,1':'6,2')+' barg · min 5,0',a==='n2'],[_('Idrogeno, pacco bombole'),'182 bar · min 60'],[_('Acqua purificata, conducibilità a 25 °C'),(a==='pw'?'6,4':'0,9')+' µS/cm · max 5,1',a==='pw'],[_('Acqua purificata, TOC'),'82 ppb · max 500'],[_('Fluido termico, mandata'),'disponibile'],[_('Salamoia'),'−12 °C · '+t('disponibile')],[_('Vuoto di rete'),t('disponibile')]]}},
 'saf:HY1':{n:_('Dispositivi di sicurezza della zona HY1'),ok:()=>!(anomOn('saf:h2det'))&&!(anomOn('saf:seal')),
  facts:()=>[[_('Disco di rottura PSE-1010'),t('integro, indicatore di rottura non intervenuto')],[_('Valvola di sicurezza PSV-1011'),t('piombata, intercetto bloccato aperto')],[_('Rilevatori di idrogeno della zona'),anomOn('saf:h2det')?t('AT-1020 in guasto (LED giallo)'):t('in servizio (LED verde), prova con gas del 24.11.2026'),!!(anomOn('saf:h2det'))],[_('Messa a terra di HY1 e F0'),t('cavi collegati, morsetti serrati')],[_('Thermosiphon dell’agitatore, livello'),(anomOn('saf:seal')?'22':'70')+' % · min 40',!!(anomOn('saf:seal'))],[_('Thermosiphon, pressione'),'7,0 barg · '+t('sopra la pressione di processo')]]},
 'cloth:Z1':{n:_('Centrifuga Z1: tela e coperchio'),ok:()=>!(anomOn('cloth')),
  facts:()=>[[_('Tela filtrante'),anomOn('cloth')?t('uno strappo di circa 3 cm vicino alla cucitura'):t('integra, senza fori né pieghe'),!!(anomOn('cloth'))],[_('Fissaggio della tela'),t('anelli di tenuta in sede')],[_('Coperchio'),t('chiuso, interblocco attivo')]]},
 'cart:F1':{n:_('Filtro F1: cartucce'),ok:()=>!(anomOn('cartridge')),
  facts:()=>[[_('Cartucce'),'7 × 5 µm · '+t('montate')],[_('Guarnizioni delle cartucce'),anomOn('cartridge')?t('una guarnizione fuori sede: possibile by-pass'):t('in sede'),!!(anomOn('cartridge'))],[_('Corpo del filtro'),t('chiuso, morsetti serrati')]]},
 'plate:N1':{n:_('Nutsche N1: fondo filtrante e porta'),ok:()=>!(anomOn('plate')),
  facts:()=>[[_('Tela del fondo filtrante'),anomOn('plate')?t('bordo della tela sollevato per circa 10 cm'):t('integra e tesa'),!!(anomOn('plate'))],[_('Guarnizione della porta di scarico'),t('pulita, senza tagli')],[_('Porta di scarico'),t('chiusa')]]},
 'sieve:pre':{n:_('Setaccio S1 prima dell’uso'),ok:()=>true,facts:()=>[[_('Rete del setaccio'),t('integra, nessun filo rotto')],[_('Telaio e guarnizione'),t('in ordine')]]},
 'sieve:post':{n:_('Setaccio S1 dopo l’uso'),ok:()=>!(anomOn('sieve')),
  facts:()=>[[_('Rete del setaccio'),anomOn('sieve')?t('un filo della rete è spezzato, ne manca un pezzo di circa 4 mm'):t('integra, nessun filo rotto'),!!(anomOn('sieve'))],[_('Telaio e guarnizione'),t('in ordine')]]}};
for(const k in CALPT)INSP['cal:'+k]={n:CALPT[k][0],cal:k,ok:()=>!(anomOn('cal:'+k)),facts:()=>[[_('Strumento'),CALPT[k][1]],[_('Bollino di taratura'),t('valido fino')+' '+(anomOn('cal:'+k)?'30.11.2026':'31.03.2027'),!!(anomOn('cal:'+k))],[_('Data di oggi'),TODAY]]};
function judge(id,v){FLD.seen[id]=SIM.t;FLD.judged[id]=v;const I=INSP[id],truth=I?I.ok():true;if(typeof audit==='function')audit(F.sig.op,'Controllo sul posto',id,v==='ok'?'conforme':'non conforme');
 if(v==='ok'&&!truth){FLD.flags['miss:'+id]=SIM.t}                        // non ha visto il problema: resta latente
 if(v==='ko'&&truth){FLD.flags['false:'+id]=SIM.t}                        // falso allarme
 return truth}
const judgedOK=id=>FLD.judged[id]==='ok';

/* ---------- osservazioni dal vetro spia ---------- */
const LOOKS={vuoto:_('Vuoto'),acqua:_('Liquido limpido e incolore'),gialloL:_('Liquido limpido giallo'),gialloS:_('Sospensione gialla'),nero:_('Sospensione nera'),bianco:_('Sospensione bianca di cristalli'),bruno:_('Liquido brunastro'),nerop:_('Liquido con particelle nere'),opal:_('Liquido opalescente, primi cristalli'),polvU:_('Polvere umida'),polvS:_('Polvere secca che scorre'),cake:_('Cake bianco umido')};
function lookOf(id){const v=E[id];if(!v)return 'vuoto';const m=v.m,M=tot(m);if(M<0.5)return 'vuoto';if(v.type==='dry')return quality(m).lod>3?'polvU':'polvS';if(v.type==='nut'||v.type==='cent')return 'cake';
 const T=v.Ti??v.T??20,so=solidsOf(m,T,v.nuc)||{},sol=(so.APAP||0)+(so.pAP||0),blk=(m.cat||0)+(m.carb||0),pnpS=(m.pNP||0)*clamp((68-T)/45,0,1),q=x=>x/M;
 if(blk>0.2)return 'nero';if(blk>0.004)return 'nerop';if(pnpS>1)return 'gialloS';if(sol>1)return (v.seeded&&sol<6)?'opal':'bianco';if(sol>0.05&&v.seeded)return 'opal';if(q(m.pNP||0)>0.004)return 'gialloL';if(q(m.col||0)>0.0004)return 'bruno';return 'acqua'}
const OBS={IDR3:{eq:'HY1',q:_('Guarda dal vetro spia di HY1: com’è il contenuto?'),opts:['gialloS','gialloL','acqua','nero'],need:()=>CHD.pNP>0},
 E5:{eq:'R2',q:_('Guarda dal vetro spia di R2: la soluzione è limpida?'),opts:['acqua','bianco','bruno','nero'],need:()=>E.R2.Ti>=94},
 G1:{eq:'R3',q:_('Guarda dal vetro spia di R3: com’è la soluzione filtrata?'),opts:['acqua','nerop','bruno','bianco'],need:()=>tot(E.R3.m)>100},
 G2:{eq:'R3',q:_('Dopo la semina guarda dal vetro spia di R3: cosa vedi?'),opts:['opal','acqua','bianco','nerop'],need:()=>CHD.seed>0}};
function obsSet(stepId,key){const o=OBS[stepId];if(!o)return;const truth=lookOf(o.eq);FLD.obs[stepId]={v:key,truth,t:SIM.t,ok:key===truth};if(typeof audit==='function')audit(F.sig.op,'Osservazione registrata',stepId,t(LOOKS[key]));return key===truth}

/* ---------- disordine da tenere sotto controllo (lo vede l'ispettore) ---------- */
const MESS={sacco:{n:_('Sacco vuoto lasciato a terra'),fix:_('Butta il sacco nel contenitore dei rifiuti'),why:_('Materiale e imballi lasciati in giro: rischio di contaminazione e di scambio')},
 tubo:{n:_('Tubo flessibile sul passaggio'),fix:_('Riavvolgi il tubo sul supporto'),why:_('Pericolo di inciampo sulla via di passaggio')},
 pozza:{n:_('Pozza d’acqua sul pavimento'),fix:_('Asciuga e segnala la perdita'),why:_('Pericolo di scivolamento; una perdita non segnalata')},
 etich:{n:_('Etichetta di un altro lotto a terra'),fix:_('Raccogli, annulla e consegna l’etichetta'),why:_('Un’etichetta vagante può finire sul contenitore sbagliato (mix-up)')},
 estint:{n:_('Pallet davanti all’estintore'),fix:_('Sposta il pallet: l’estintore deve restare libero'),why:_('Mezzi antincendio e vie di fuga devono restare sempre accessibili')},
 fusto:{n:_('Fusto aperto senza coperchio'),fix:_('Chiudi il fusto con il suo coperchio'),why:_('Un contenitore aperto è esposto a contaminazione')}};
let messN=0;function messAdd(type,x,z,fl,extra){const m=Object.assign({id:++messN,type,x,z,fl,t:SIM.t,fixed:false},extra||{});FLD.mess.push(m);return m}
function messFix(id){const m=FLD.mess.find(q=>q.id===id);if(!m||m.fixed)return;m.fixed=SIM.t;log('info',tf(_('Ordine in reparto: {0} → sistemato'),t(MESS[m.type].n)));
 if(m.type==='etich'&&FLD.anom.leftover&&m.left){FLD.flags.leftFound=SIM.t}}
const messOpen=()=>FLD.mess.filter(m=>!m.fixed);

/* ---------- telefono: chi si chiama per cosa ---------- */
const WHO={capo:_('Capoturno'),qa:_('QA di reparto'),mecc:_('Manutenzione meccanica'),ei:_('Strumentazione ed elettrico (E&I)'),log:_('Logistica e magazzino'),lab:_('Laboratorio'),serv:_('Servizi e utilities'),emer:_('Numero di emergenza interno')};
/* richieste aperte: nascono dalle anomalie trovate; la persona giusta le risolve dopo un certo tempo */
const REQ={docVer:{who:'qa',min:20,n:_('Batch record nella versione sbagliata'),done:_('QA ha emesso il batch record nella versione in vigore')},
 'cal:WB1':{who:'ei',min:25,n:_('Bilancia WB1 con taratura scaduta'),done:_('E&I ha ritarato la bilancia e messo il nuovo bollino')},'cal:R1':{who:'ei',min:25,n:_('Sonda TIC-1101 con taratura scaduta'),done:_('E&I ha ritarato la sonda e messo il nuovo bollino')},
 'cal:HY1':{who:'ei',min:25,n:_('Analizzatori di HY1 con taratura scaduta'),done:_('E&I ha ritarato gli analizzatori e messo il nuovo bollino')},'cal:N1':{who:'ei',min:25,n:_('Trasmettitore PIC-2103 con taratura scaduta'),done:_('E&I ha ritarato il trasmettitore e messo il nuovo bollino')},
 util:{who:'serv',min:30,n:_('Servizio fuori limite'),done:_('Il servizio è tornato nei limiti')},'saf:h2det':{who:'ei',min:30,n:_('Rilevatore di idrogeno AT-1020 in guasto'),done:_('E&I ha sostituito il sensore e fatto la prova con gas')},
 'saf:seal':{who:'mecc',min:30,n:_('Livello del thermosiphon basso'),done:_('La manutenzione ha rabboccato il liquido di sbarramento e controllato la tenuta')},
 tagExp:{who:'capo',min:40,n:_('Pulizia scaduta su un apparecchio'),done:_('Risciacquo e nuovo controllo eseguiti: cartellino PULITO rinnovato')},tagDirty:{who:'capo',min:60,n:_('Apparecchio non pulito'),done:_('Pulizia eseguita e verificata: cartellino PULITO')},
 leftover:{who:'qa',min:5,n:_('Residuo del lotto precedente trovato in line clearance'),done:_('QA ha preso in carico il materiale trovato')},lotMis:{who:'log',min:10,n:_('Pallet in quarantena tra i rilasciati'),done:_('La logistica ha riportato il pallet nella gabbia di quarantena')},
 cloth:{who:'mecc',min:30,n:_('Tela di Z1 danneggiata'),done:_('La manutenzione ha montato una tela nuova')},cartridge:{who:'mecc',min:20,n:_('Guarnizione di una cartuccia di F1 fuori sede'),done:_('La manutenzione ha rimontato la cartuccia con una guarnizione nuova')},
 plate:{who:'mecc',min:30,n:_('Tela del fondo di N1 sollevata'),done:_('La manutenzione ha fissato di nuovo la tela del fondo')},gasket:{who:'mecc',min:20,n:_('Perdita alla flangia di carico di HY1'),done:_('La manutenzione ha sostituito la guarnizione della flangia')},
 coolR1:{who:'mecc',min:15,n:_('Raffreddamento della camicia di R1'),done:_('La manutenzione ha ripristinato il raffreddamento di R1')},coolR3:{who:'mecc',min:15,n:_('Raffreddamento della camicia di R3'),done:_('La manutenzione ha ripristinato il raffreddamento di R3')},
 seal:{who:'mecc',min:25,n:_('Tenuta meccanica di R1'),done:_('La manutenzione ha rabboccato il thermosiphon e serrato la tenuta')},o2z1:{who:'mecc',min:15,n:_('Ossigeno alto in Z1'),done:_('La manutenzione ha sostituito la guarnizione del coperchio di Z1')},
 brine:{who:'serv',min:10,n:_('Condensatore di T1 caldo'),done:_('Servizi: la salamoia è disponibile, controllare la valvola manuale V-3021')},sieve:{who:'qa',min:10,n:_('Rete del setaccio rotta dopo l’uso'),done:_('QA ha bloccato i fusti: stato IN ATTESA DI INDAGINE')},
 h2leak:{who:'emer',min:20,n:_('Allarme idrogeno nella zona HY1'),done:_('La squadra ha trovato e serrato la flangia che perdeva: zona di nuovo agibile')},cat:{who:'capo',min:1,n:_('Idrogenazione lenta'),done:_('Capoturno informato: proseguire sotto idrogeno e ripetere l’IPC')},
 agitR1:{who:'ei',min:10,n:_('Agitatore di R1 fermo'),done:_('E&I ha riarmato la protezione del motore: l’agitatore si può riavviare')},f1leak:{who:'mecc',min:20,n:_('Particelle nere nel filtrato di F1'),done:_('La manutenzione ha sostituito la cartuccia difettosa')}};
const LOTOEQ={cloth:'Z1',o2z1:'Z1',cartridge:'F1',f1leak:'F1',plate:'N1',gasket:'HY1'};
const openReq=()=>Object.keys(FLD.fix).filter(k=>FLD.fix[k]&&FLD.fix[k].st==='wait');
/* telefonata: who = contatto, key = richiesta (una anomalia nota all'operatore) */
function callFor(who,key){const r=REQ[key.split('@')[0]]||REQ[key];FLD.calls.push({t:SIM.t,who,key});if(typeof audit==='function')audit(F.sig.op,'Telefonata',t(WHO[who]),r?t(r.n):key);
 if(!r)return {ok:false,msg:t(_('Non ho capito di cosa si tratta.'))};if(r.who!==who)return {ok:false,msg:tf(_('Non è roba nostra: per questo chiama {0}.'),t(WHO[r.who]))};
 if(FLD.fix[key])return {ok:true,msg:t(_('Lo sappiamo già, ci stiamo lavorando.'))};const lo=LOTOEQ[key.split('@')[0]];FLD.fix[key]={st:lo&&FLD.loto!==false?'loto':'wait',left:r.min,t:SIM.t,eq:lo};if(lo&&FLD.loto!==false)return {ok:true,msg:tf(_('Arriviamo. Intanto metti in sicurezza {0}: lucchetto e cartellino personali, prova di energia zero, misura dell’atmosfera. Senza permesso di lavoro firmato non apriamo niente.'),lo)};return {ok:true,msg:tf(_('Ricevuto. Tempo previsto: circa {0} min.'),r.min)}}
function fixTick(dt){for(const k in FLD.fix){const f=FLD.fix[k];if(!f||f.st!=='wait')continue;f.left-=dt;if(f.left<=0){f.st='done';const r=REQ[k.split('@')[0]]||REQ[k];fixApply(k);log('info',t(WHO[r.who])+': '+t(r.done));if(typeof onFix==='function')onFix(k,r)}}}
function fixApply(k){const base=k.split('@')[0],arg=k.split('@')[1];
 if(base==='tagExp'||base==='tagDirty'){FLD.tag[arg]='P';FLD.tagInfo[arg]={clean:TODAY,valid:'09.12.2026',by:'OP2'};delete FLD.judged['tag:'+arg];tagSet(arg,'P',_('Pulizia ripetuta e verificata'))}
 if(base.startsWith('cal:')||['docVer','util','saf:h2det','saf:seal','cloth','cartridge','plate'].includes(base)){delete FLD.judged[base==='docVer'?'doc':base==='cloth'?'cloth:Z1':base==='cartridge'?'cart:F1':base==='plate'?'plate:N1':base.startsWith('saf:')?'saf:HY1':base]}
 if(base==='cloth')FAULT.cloth=false;if(base==='coolR1')FAULT.coolR1=false;if(base==='coolR3')FAULT.coolR3=false;if(base==='seal'){FAULT.seal=false;E.R1.sealL=70}if(base==='o2z1')FAULT.o2z1=false;if(base==='saf:seal')E.R1.sealL=70;
 if(base==='lotMis')delete FLD.anom.lotMis;if(base==='agitR1')FLD.flags.agitTrip=false;if(base==='f1leak')FLD.flags.f1leak=false}

/* ---------- collega per la verifica a 4 occhi ---------- */
/* cosa guarda il verificatore prima di firmare: se una cosa visibile non va, non firma */
const VCHK={A1:()=>judgedOK('doc')?null:_('prima fammi vedere l’ordine di produzione confrontato con il batch record'),
 A2:()=>LCEQ.every(id=>FLD.tag[id]==='U')?null:_('non tutti gli apparecchi hanno il cartellino IN USO: la line clearance non è finita'),
 A5:()=>judgedOK('saf:HY1')?null:_('i dispositivi di sicurezza di HY1 non risultano controllati'),
 B1:()=>MATS.every(m=>FLD.lots[m.k]||W[m.k])?null:_('non tutti i materiali sono stati verificati e prelevati'),
 B3:()=>!(FLD.wc.pNP&&FLD.wc.pNP.lab)?_('il contenitore del p-nitrofenolo non ha l’etichetta'):FLD.wc.pNP.bad?_('l’etichetta del p-nitrofenolo non corrisponde a quello che hai pesato: guarda lotto e materiale'):null,
 B4:()=>!['cat','carb','dit','seed'].every(k=>FLD.wc[k]&&FLD.wc[k].lab)?_('manca l’etichetta su almeno un contenitore pesato'):['cat','carb','dit','seed'].some(k=>FLD.wc[k].bad)?_('un’etichetta non corrisponde al contenuto: ricontrolla lotto e materiale'):null,
 IDR3:()=>FLD.obs.IDR3?null:_('nel batch record manca l’osservazione dal vetro spia'),
 J2:()=>F.drums?null:_('i fusti non sono ancora etichettati')};
function op2Call(stepId){if(FLD.op2.for===stepId&&(FLD.op2.st==='coming'||FLD.op2.st==='here'))return;FLD.op2={st:'coming',eta:typeof op2Eta==='function'?op2Eta():20,for:stepId};log('info',t(_('Collega OP2 chiamato per la verifica a 4 occhi')))}
function op2Check(stepId){const f=VCHK[stepId];const r=f?f():null;return r?t(r):null}
function op2Tick(rdt){const o=FLD.op2;if(o.st==='coming'){o.eta-=rdt;if(o.eta<=0){o.st='here';o.stay=90;if(typeof onOp2==='function')onOp2()}}else if(o.st==='here'){const s=ST[SIM.stepI];if(!s||s.id!==o.for){o.stay-=rdt;if(o.stay<=0)o.st='idle'}}}

/* ---------- controllo continuo: cose che succedono se si lavora male ---------- */
function fieldTick(dt,rdt){if(!FLD.on)return;smpTick(dt);fixTick(dt);op2Tick(rdt||0);
 // DPI di base in reparto
 if(FLD.pos&&inProd(FLD.pos)&&!ppeHas('base')){FLD.flags.noPpe=(FLD.flags.noPpe||0)+(rdt||0);if(FLD.flags.noPpe>4&&!FLD.flags.noPpeV){FLD.flags.noPpeV=1;viol('ppe',_('In reparto senza i DPI di base'),2);log('warn',t(_('Sei in reparto senza i DPI di base: torna allo spogliatoio')))}}else{FLD.flags.noPpe=0;FLD.flags.noPpeV=0}
 // idrogeno aperto con la valvola manuale chiusa: la pressione non si mantiene
 if(E.HY1.h2On&&!mvOpen('V-9001')){ACT.h2(false);log('warn',t(_('HY1: pressione di idrogeno in calo, la valvola manuale V-9001 è stata chiusa')))}
 // dosaggio con la valvola manuale chiusa
 if(E.D1.dosing&&!mvOpen('V-1501')){E.D1.dosing=false;log('warn',t(_('D1: portata di dosaggio a zero, la valvola manuale V-1501 è chiusa')))}
 // campioni dimenticati
 for(const x of FLD.smp){if(x.st==='cart'&&SIM.t-x.t>45&&!x.late){x.late=true;log('warn',tf(_('{0}: il campione è ancora con te da 45 min: portalo al laboratorio'),x.step))}}}

/* ---------- prodotto perso: righe che non si possono più completare ---------- */
/* Le tre righe che chiedono una massa minima (H3 solidi > 10 kg, J1 massa nel setaccio > 10 kg, IDR12 pAP in R1 >= 45 kg)
   diventano impossibili se il prodotto è finito nello scarico: nessuna azione del giocatore può riportarlo.
   Si dichiara solo quando in tutto l’impianto non ne resta abbastanza e nessun travaso è in corso. */
function fieldDoom(s){if(!FLD.on||!s||s.done||SIM.ended||feeds.length)return null;
 const m=id=>E[id]&&E[id].m?E[id].m:{},sol=id=>E[id]?sumO(solidsOf(m(id),E[id].T)):0;
 if(s.id==='H3'){const have=sol('N1')+sol('R3');if(have<=10)return {need:10,have,u:'kg',what:xL('di solidi in N1','Feststoff in N1')}}
 if(s.id==='J1'){const have=tot(m('T1'))+tot(m('S1'));if(have<=10)return {need:10,have,u:'kg',what:xL('di prodotto tra T1 e S1','Produkt in T1 und S1')}}
 if(s.id==='IDR12'){const have=(m('HY1').pAP||0)+(m('F0').pAP||0)+(m('R1').pAP||0);if(have<45)return {need:45,have,u:'kg',what:xL('di p-Amminofenolo','p-Aminophenol')}}
 return null}
/* registra la deviazione e chiude il lotto nel rapporto normale (le righe rimaste restano non completate) */
function fieldDoomClose(s,d){if(!d||SIM.ended)return false;FLD.flags.doomed=s.id;
 const dev=dvOpen('drain',xL('Prodotto perso: la riga '+s.id+' non è più completabile ('+d.have.toFixed(1)+' kg '+d.what+', servono '+d.need+')','Produkt verloren: Zeile '+s.id+' ist nicht mehr abschliessbar ('+d.have.toFixed(1)+' kg '+d.what+', nötig '+d.need+')'),'lotto');
 if(typeof audit==='function')audit(F.sig.op,xL('Lotto chiuso per perdita di prodotto','Charge wegen Produktverlust geschlossen'),s.id,d.have.toFixed(1)+'/'+d.need+' kg');
 log('warn',xL(`Lotto chiuso: prodotto perso, riga ${s.id} non completabile`,`Charge geschlossen: Produkt verloren, Zeile ${s.id} nicht abschliessbar`));SIM.ended=true;SIM.ffw=false;return true}

/* ---------- compiti sul campo per ogni riga del batch record ---------- */
const FT=(it,ok,hs,chk)=>({it,ok,hs,chk,fld:1});
/* prerequisiti di sicurezza reversibili (DPI, messa a terra, posizione di una valvola): si ricontrollano sempre */
const FTL=(it,ok,hs,chk)=>({it,ok,hs,chk,fld:1,live:1});
const ftPPE=set=>FTL(set==='base'?_('Indossa i DPI di base nello spogliatoio'):set==='polveri'?_('Indossa la semimaschera FFP3 (armadietto DPI nello spogliatoio)'):_('Indossa visiera, guanti chimici e grembiule (armadietto DPI nello spogliatoio)'),()=>ppeHas(set),'ppe');
const ftMV=(k,on,where)=>FTL(on?tf(_('Apri la valvola manuale {0} · {1}'),k,t(MV[k].n)):tf(_('Controlla che {0} sia chiusa · {1}'),k,t(MV[k].n)),()=>mvOpen(k)===on,'mv:'+k);
const ftGnd=k=>FTL(tf(_('Collega la pinza di terra · {0}'),t(GND[k])),()=>!!FLD.gnd[k],'gnd:'+k);
const ftObs=id=>FT(OBS[id].q,()=>!!FLD.obs[id],'sg:'+OBS[id].eq);
const ftSmp=id=>[FT(tf(_('Preleva il campione al punto di prelievo di {0} ed etichettalo'),SMPAT[id]),()=>FLD.smp.some(x=>x.step===id&&x.lab&&!x.rej)||id==='J3'&&!!F.qc,'smp:'+SMPAT[id]),FT(_('Porta il campione al laboratorio IPC (piano terra)'),()=>FLD.smp.some(x=>x.step===id&&(x.st==='lab'||x.st==='done')&&!x.rej)||id==='J3'&&!!F.qc,'lab')];
const FTASK={
 A1:{pre:[ftPPE('base'),FT(_('Sul tablet apri “Ordine” e confronta prodotto, lotto e versione del batch record'),()=>FLD.judged.doc!=null,'tab:doc',[0,1,2])]},
 A2:{pre:LCEQ.map(id=>FT(tf(_('{0} · {1}: controlla cartellino e area, poi metti IN USO'),id,t(FLOORN[E[id].fl])),()=>FLD.tag[id]==='U','tag:'+id)),auto:[0,1,2]},
 A3:{pre:Object.keys(CALPT).map((k,i)=>FT(tf(_('Bollino di taratura · {0}'),t(CALPT[k][0])),()=>FLD.judged['cal:'+k]!=null,'cal:'+k,[i]))},
 A4:{pre:[FT(_('In sala controllo apri la pagina “Servizi” e controlla i valori'),()=>FLD.judged.util!=null,'util',[0,1,2,3,4])]},
 A5:{pre:[FT(_('A HY1 (piano 2) controlla dischi di rottura, valvola di sicurezza, rilevatori di idrogeno, messa a terra e thermosiphon'),()=>FLD.judged['saf:HY1']!=null,'saf:HY1',[0,1,2,3])]},
 B1:{pre:MATS.map(m=>FT(tf(_('Magazzino: leggi l’etichetta e preleva · {0}'),t(m.n)),()=>!!FLD.lots[m.k]||!!W[m.k],'lot:'+m.lots.find(l=>(LOTINFO[l.split(' ·')[0]]||{}).st==='R').split(' ·')[0])),auto:[0,1]},
 B2:{pre:[FT(_('In cabina WB1 accendi l’aspirazione e controlla l’indicatore di flusso'),()=>E.WB1.hood,'hood')],skipGD:1},
 B3:{pre:[ftPPE('polveri'),FT(_('Alla bilancia di WB1 pesa il p-nitrofenolo: tara, dosa fino a 63,7 kg, conferma'),()=>!!W.pNP,'bal'),FT(_('Stampa e applica l’etichetta al contenitore'),()=>!!(FLD.wc.pNP&&FLD.wc.pNP.lab),'bal')],skipGD:1},
 B4:{pre:['cat','carb','dit','seed'].map(k=>FT(tf(_('Pesa ed etichetta · {0}'),t(MATS.find(m=>m.k===k).n)),()=>!!(FLD.wc[k]&&FLD.wc[k].lab),'bal')),skipGD:1},
 B5:{pre:[ftPPE('corrosivi'),Object.assign(ftGnd('DRUM'),{chk:[0]}),FT(_('Alla stazione fusti trasferisci l’anidride acetica in D1 fino a 51,5 kg'),()=>!!W.Ac2O,'drum')],skipGD:1},
 B6:{pre:[FT(_('Porta p-nitrofenolo e catalizzatore a CS1 (piano 3, con il montacarichi)'),()=>!!(atSt('CS1','pNP')&&atSt('CS1','cat')),'cs:CS1'),FT(_('Porta ditionito e carbone a CS2 (piano 3)'),()=>!!(atSt('CS2','dit')&&atSt('CS2','carb')),'cs:CS2'),FT(_('Porta il seme al bocchello di carico di R3 (piano 2)'),()=>!!atSt('R3','seed'),'seed')],auto:[0],skipGD:1},
 IDR3:{pre:[ftPPE('polveri'),ftGnd('CS1'),FT(_('A CS1 aggancia il contenitore del p-nitrofenolo e avvia il carico'),()=>CHD.pNP!=null||feeds.some(f=>f.c&&f.c.id==='pNP'),'cs:CS1')],post:[ftObs('IDR3')],skipGD:1},
 IDR4:{pre:[ftGnd('CS1'),FT(_('A CS1 carica il catalizzatore come slurry e risciacqua il contenitore nel reattore'),()=>CHD.cat!=null&&!!FLD.flags.rinseCat,'cs:CS1',[0])],skipGD:1},
 IDR5:{pre:[FT(_('Chiudi e blocca la valvola di carico di CS1'),()=>!FLD.csOpen.CS1,'cs:CS1')]},
 IDR7:{pre:[ftMV('V-9001',true)]},
 IDR9:{pre:ftSmp('IDR9')},
 IDR10:{post:[FT(tf(_('Chiudi la valvola manuale {0} · {1}'),'V-9001',t(MV['V-9001'].n)),()=>!mvOpen('V-9001'),'mv:V-9001')]},
 IDR11:{post:[ftMV('V-1601',true),ftMV('V-1602',true),ftMV('V-1603',false)]},
 C2:{pre:[ftMV('V-1501',true)]},
 C4:{pre:[ftPPE('corrosivi'),...ftSmp('C4')]},
 D1:{pre:[FT(_('A Z1 (piano 1) controlla tela e coperchio'),()=>FLD.judged['cloth:Z1']!=null,'insp:Z1',[0,1]),Object.assign(ftMV('V-2003',true),{chk:[2]})]},
 D3:{pre:[ftMV('V-2001',true)]},
 D7:{pre:[FT(_('Metti il contenitore sotto lo scarico di Z1'),()=>!!FLD.flags.bagZ1,'bag:Z1'),ftGnd('Z1')],post:[FT(_('Carica il grezzo scaricato sul carrello'),()=>!!cartHas('crude')||!!atSt('CS2','crude')||CHD.crude!=null,'bag:Z1')]},
 D8:{pre:ftSmp('D8')},
 E3:{pre:[ftPPE('polveri'),ftGnd('CS2'),FT(_('A CS2 carica il sodio ditionito'),()=>CHD.dit!=null||feeds.some(f=>f.c&&f.c.id==='dit'),'cs:CS2')],skipGD:1},
 E4:{pre:[FT(_('Porta il grezzo a CS2 (piano 3, con il montacarichi) e avvia il carico'),()=>CHD.crude!=null||feeds.some(f=>f.c&&f.c.id==='crude'),'cs:CS2')],skipGD:1},
 E5:{post:[ftObs('E5')]},
 E6:{post:[FT(_('A CS2 carica il carbone attivo a piccole porzioni'),()=>CHD.carb!=null||feeds.some(f=>f.c&&f.c.id==='carb'),'cs:CS2')],cutGD:2},
 F2:{pre:[FT(_('A F1 (piano 1) controlla le cartucce'),()=>FLD.judged['cart:F1']!=null,'insp:F1',[0]),ftMV('V-1701',true),ftMV('V-1702',true),Object.assign(ftMV('V-1703',false),{chk:[1]})]},
 G1:{post:[ftObs('G1')]},
 G2:{post:[FT(_('Al bocchello di R3 (piano 2) aggiungi il seme'),()=>CHD.seed!=null&&CHD.seed!==false||feeds.some(f=>f.c&&f.c.id==='seed'),'seed'),ftObs('G2')],cutGD:2},
 H1:{pre:[FT(_('A N1 (piano 1) controlla fondo filtrante e porta di scarico'),()=>FLD.judged['plate:N1']!=null,'insp:N1',[0,1])]},
 H2:{pre:[ftMV('V-2101',true)]},
 I2:{pre:[ftMV('V-3021',true),FT(_('Al gruppo vuoto VP1 avvia flussaggio di azoto e condensatore'),()=>E.T1.vacReady,'vp')],dropGD:['vready']},
 I5:{pre:ftSmp('I5')},
 J1:{pre:[FT(_('Controlla il setaccio S1 prima dell’uso'),()=>FLD.judged['sieve:pre']!=null,'insp:S1'),ftGnd('S1')],post:[FT(_('Controlla di nuovo il setaccio S1 dopo l’uso'),()=>FLD.judged['sieve:post']!=null,'insp:S1',[0])]},
 J2:{pre:[FT(_('A S1 pesa ed etichetta ogni fusto: stato QUARANTENA'),()=>!!F.drums,'drums')],skipGD:1},
 J3:{pre:ftSmp('J3'),skipGD:1},
 J5:{pre:[FT(_('Metti DA PULIRE su tutti gli apparecchi usati'),()=>LCEQ.every(id=>FLD.tag[id]==='D'),'tag:R1',[0]),FT(_('A F0 scarica il catalizzatore esausto, bagnato, nel fusto per il recupero'),()=>!!FLD.flags.catOut,'cat:F0',[1])]}};
/* la riga è completa anche sul campo? (usato dalla firma) */
function fieldTasks(s){const f=FTASK[s.id];if(!f)return [];return [...(f.pre||[]),...(f.post||[])]}
function fieldBlock(s){if(!FLD.on)return null;const miss=fieldTasks(s).find(q=>!q.ok());if(miss)return t(_('manca un’operazione sul posto: '))+t(miss.it);return null}
/* spunte: si spuntano da sole quando il controllo è stato fatto davvero; una spunta messa a mano senza controllo resta segnata */
function fieldChecks(s){if(!FLD.on)return;const f=FTASK[s.id];if(!f||!s.chk)return;s.auto=s.auto||[];
 const done=i=>{if(s.ck[i]!==true&&s.ck[i]!=='NA'){s.ck[i]=true;s.auto[i]=true}};
 if(f.auto&&(f.pre||[]).every(q=>q.ok()))f.auto.forEach(done);
 fieldTasks(s).forEach(q=>{if(q.chk&&q.ok())q.chk.forEach(done)})}
/* spunte messe senza evidenza del controllo (le trova l'ispettore o QA) */
function fieldSeal(s){s.fk=fakeNow(s)}
function fakeTicks(){const out=[];for(const s of ST){if(s.done){(s.fk||[]).forEach(x=>out.push(x));continue}fakeNow(s).forEach(x=>out.push(x))}return out}
function fakeNow(s){const out=[];{const f=FTASK[s.id];if(!FLD.on||!f||!s.chk)return out;const need={};fieldTasks(s).forEach(q=>{if(q.chk)q.chk.forEach(i=>{(need[i]=need[i]||[]).push(q)})});if(f.auto)f.auto.forEach(i=>{need[i]=(f.pre||[])});
  for(const i in need){if(s.ck[i]===true&&!(s.auto&&s.auto[i])&&!need[i].every(q=>q.ok()))out.push({id:s.id,i:+i,txt:s.chk[i]})}}return out}

/* ---------- avvio del campo ---------- */
function fieldStart(){FLD.on=true;tagInit();for(const k in MV)FLD.mv[k]=false;FLD.mv['V-3021']=true;FLD.pos={x:PLACES.spog.x,z:PLACES.spog.z,fl:0}}

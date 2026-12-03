/* Regressione delle correzioni della revisione scientifica (processo, GMP, automazione).
   node sim/test/regression-science.js */
const fs=require('fs'),path=require('path'),os=require('os'),D=path.join(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const stub=`const $=()=>({classList:{contains:()=>true}});let selEq='HY1',MODE='guided';const HINT={};function audit(u,a,r,d){F.audit.push({t:SIM.t,user:u,act:a,ref:r,det:d||''})}function contDescr(){return ''}`;
const code=rd('i18n.js')+rd('i18n2.js')+rd('engine.js')+rd('steps.js')+rd('dcs.js')+stub+rd('guide.js')+rd('field.js')+rd('events.js')+rd('inspector.js')+rd('manual.js')+
 ';module.exports={E,ACT,ST,SIM,F,W,CHD,LOG,AP,ALM,MAN,WHY,CONC,LIM,TRIPDEF,HORN,advance,sigAuth,esignAudit,hsh,DE,QSPEC,quality,tot,feeds,fpState,fpChange,hornSilence,ackP,rbe,YTH,LOTST,MATS,unitState,unitPhases,phaseCmd,startBusy,tripOf,pUnack,trMsg}';
const tmp=path.join(os.tmpdir(),'pharmasim-science-'+process.pid+'.js');fs.writeFileSync(tmp,code);const S=require(tmp);fs.unlinkSync(tmp);
let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL',m)}else console.log('ok  ',m)};
const {F,E,ACT,AP,LOG,SIM,advance}=S;

/* --- 1. solubilità: il testo del passo E2 dice 250 g/kg, estrapolato --- */
{const w=S.WHY.E2;ok(/250 g/.test(w[0])&&/250 g/.test(w[1])&&!/45 g/.test(w[0]+w[1]),'E2: la solubilità a 95 °C è circa 250 g/kg (non 45)');ok(/estrapolat/.test(w[0])&&/extrapoliert/.test(w[1]),'E2: dichiarato valore estrapolato del modello')}

/* --- 2. firma elettronica: il codice serve a ogni firma, seconda persona con credenziali proprie --- */
{ok(S.sigAuth('OP1','',  'A1')==='Codice di almeno 4 caratteri.','firma senza codice rifiutata');
 ok(S.sigAuth('OP1','1234','A1')===null,'primo accesso: la sigla si registra con un codice valido (nessun codice precedente)');F.pw.OP1=S.hsh('OP1'+'1234');
 const n0=F.audit.length,pf=F.stats.pwFail;ok(S.sigAuth('OP1','9999','A2')==='Codice errato.'&&F.stats.pwFail===pf+1&&F.audit.length===n0+1&&/rifiutata/.test(F.audit[F.audit.length-1].act),'codice errato: rifiutato e registrato nell’audit trail');
 ok(S.sigAuth('OP1','1234','A2')===null,'codice giusto: la firma successiva passa solo con il codice');ok(S.sigAuth('','1234','A2')==='Inserire la sigla.','sigla mancante rifiutata');
 S.esignAudit('OP2','Verificato','B3','',true);const a=F.audit[F.audit.length-1];ok(a.user==='OP2'&&/Verificato/.test(a.act)&&/firma con credenziali proprie/.test(a.det),'verifica: voce di audit esplicita “OP2 · firma con credenziali proprie”');
 S.esignAudit('OP1','Eseguito','B3','',false);ok(!/credenziali proprie/.test(F.audit[F.audit.length-1].det),'firma dell’operatore: nessuna dicitura del collega');
 const ui=rd('ui.js');ok(/FLD\.on\?'':`<button class="lnk" id="chver">/.test(ui),'in modalità campo il link “cambia” del verificatore è nascosto');
 ok(!/if\(u0&&!o\.extra\)/.test(ui)&&/sigAuth\(u,p,o\.ref\)/.test(ui),'ogni firma dell’operatore passa dalla verifica del codice (nessuna scorciatoia a un clic)');
 ok(S.MAN[0].b.some(b=>/identità/.test(b[1])&&/semplificat/.test(b[1])),'manuale: iscrizione degli account semplificata')}

/* --- 3. LOTO: ordine di 29 CFR 1910.147(d) --- */
{const src=rd('safety.js'),m=src.match(/const LOTOS=\[\[[\s\S]*?\]\];\nconst LOTOX=\{[^\n]*\};/);ok(!!m,'LOTOS trovato');
 const {LOTOS,LOTOX}=new Function('_','t',m[0]+';return {LOTOS,LOTOX}')(x=>x,x=>x);const T=LOTOS.map(x=>x[0]);const at=re=>T.findIndex(x=>re.test(x));
 const o=[/arresto/,/Seziona/,/proprio lucchetto/,/energia residua/,/Prova di avviamento/,/atmosfera/,/permesso/].map(at);
 ok(o.every((v,i)=>v===i),'LOTO: arresto, sezionamento, lucchetti personali, energia residua, prova di avviamento, gas, permesso (ordine '+o.join(',')+')');
 ok(/0 bar/.test(T[3])&&/sfiata/.test(T[3]),'LOTO: passo distinto per scaricare l’energia residua e verificare 0 bar');ok(/Ogni persona/.test(T[2])&&/cassetta di gruppo/.test(T[2]),'LOTO: ogni persona applica il proprio lucchetto (cassetta di gruppo)');
 ok(/19,5–23,5/.test(T[5])&&/10 %/.test(T[5])&&/gas tossico/.test(T[5]),'LOTO: test atmosfera O₂ 19,5–23,5 %, infiammabili < 10 % LFL, gas tossico');
 ok(/H₂/.test(LOTOX.HY1)&&/flangia cieca/.test(LOTOX.HY1),'LOTO: per HY1 H₂ e linee di processo, doppio blocco e sfiato o flangia cieca');
 ok(/i===5&&done===5&&!FLD\.ppe\.gasdet/.test(src),'LOTO: il rilevatore portatile resta richiesto prima della misura');
 ok(['H₂ e linee di processo: doppio blocco e sfiato o flangia cieca',...T].every(x=>S.DE[x]),'LOTO: tutti i passi hanno la traduzione tedesca')}

/* ====================== GRUPPO 2: credibilità dell'automazione ====================== */
const lastMsg=()=>LOG[0].msg,lastType=()=>LOG[0].type;
/* --- 5. tre classi di messaggio --- */
{ACT.rpm('HY1',5);ok(/^Valore non valido: /.test(lastMsg()),'rpm fuori campo: «Valore non valido:»');
 ACT.agit('R2',true);ok(/^Permissivo non soddisfatto: /.test(lastMsg()),'agitatore con livello basso: «Permissivo non soddisfatto:»');
 ACT.weigh('pNP',63.7,'PNP-2311 · rilasciato');ok(/^Permissivo non soddisfatto: /.test(lastMsg()),'pesata senza aspirazione: permissivo');
 ACT.weigh('pNP','abc','PNP-2311 · rilasciato');ACT.hood(true);ACT.weigh('pNP','','PNP-2311 · rilasciato');ok(/^Valore non valido: /.test(lastMsg()),'quantità mancante: valore non valido');
 ok(!/\bilk\(/.test(rd('steps.js').replace(/const ilk/,'')),'steps.js: nessun call site usa più «Interblocco» per validazioni o permissivi');
 ok(/log\('ilk',t\('Permissivo non soddisfatto: '\)\+/.test(rd('field.js'))&&!/t\('Interblocco: '\)/.test(rd('field.js')+rd('ui.js')),'field.js e ui.js: i blocchi di avvio sono permissivi');
 ok(S.DE['Permissivo non soddisfatto: ']&&S.DE['Valore non valido: ']&&S.DE['Interblocco: '],'prefissi tradotti in tedesco')}
/* --- 4. allarmi prima degli interblocchi, interblocchi con memoria --- */
{const a=(e,k,typ)=>AP.find(x=>x.e===e&&x.k===k&&x.typ===typ&&x.d.indexOf('molto alta con idrogeno')<0||0);
 const r1H=AP.find(x=>x.e==='R1'&&x.k==='Ti'&&x.typ==='H'),hyH=AP.find(x=>x.e==='HY1'&&x.k==='Ti'&&x.typ==='H'),hyHH=AP.find(x=>x.e==='HY1'&&x.k==='Ti'&&x.typ==='HH'&&x.cond);
 ok(r1H.lim<S.LIM.r1Trip&&S.LIM.r1Trip===70,'R1: allarme H a '+r1H.lim+' °C, sotto l’interblocco a 70 °C');
 ok(hyH.lim<hyHH.lim&&hyHH.lim<S.LIM.hy1Trip&&S.LIM.hy1Trip===95,'HY1: allarme H '+hyH.lim+' °C e HH '+hyHH.lim+' °C, sotto l’interblocco a 95 °C');
 ok(AP.every(x=>!/glass-lined/.test(x.d)),'nessun allarme cita «limite glass-lined» a 98 °C');
 /* R1 durante il dosaggio: sale a 67 °C, allarme sì, interblocco no */
 Object.assign(E.R1,{agit:true,rpm:120,m:{H2O:800},O2:0.5,Ti:67,Tj:67,TiSet:67,TiT:67,tmode:'AUTO'});E.D1.m.Ac2O=50;E.D1.dosing=true;E.D1.rate=0.85;
 advance(1.5);ok(r1H.st==='UNACK'&&!S.F.trip.dose&&E.D1.dosing,'R1 a 67 °C: suona l’allarme alto, il dosaggio non è ancora fermato');ok(S.HORN.on,'sirena attiva con un allarme nuovo');
 ok(S.hornSilence()===true&&!S.HORN.on&&r1H.st==='UNACK','«Tacita» spegne la sirena ma non conferma l’allarme');
 E.R1.Ti=72;advance(0.4);ok(F.trip.dose&&!E.D1.dosing&&lastType()==='trip'&&/^Interblocco: /.test(lastMsg()),'a 72 °C l’interblocco ferma il dosaggio ed è un evento di classe «trip», non un allarme');
 ok(!LOG.slice(0,3).some(l=>l.type==='palm'&&/interblocco/i.test(l.msg)),'il trip non è registrato come allarme di processo');
 E.R1.Ti=50;E.R1.Tj=50;E.R1.TiSet=50;advance(0.4);const r=ACT.dose(true,0.85);ok(/^interblocco scattato|R1: interblocco scattato/.test(r||'')&&!E.D1.dosing,'temperatura rientrata: il dosaggio NON riparte da solo (trip con memoria)');
 E.R1.Ti=67;ok(/reset non possibile/.test(ACT.tripReset('dose')||'')&&F.trip.dose,'reset rifiutato finché Ti è sopra il limite di allarme');
 E.R1.Ti=55;ok(ACT.tripReset('dose')==null&&!F.trip.dose,'reset accettato a causa eliminata');E.R1.Ti=55;E.R1.O2=0.5;ok(ACT.dose(true,0.85)==null&&E.D1.dosing,'dopo il reset il dosaggio riparte');E.D1.dosing=false;
 /* perdita di agitazione: stesso comportamento */
 E.D1.dosing=true;E.R1.agit=false;advance(0.4);ok(F.trip.agit&&!E.D1.dosing&&lastType()==='trip','agitatore spento durante il dosaggio: trip con memoria');E.R1.agit=true;E.R1.rpm=120;ok(/interblocco scattato/.test(ACT.dose(true,0.85)||''),'agitatore ripartito ma trip non resettato: il dosaggio non parte');ok(ACT.tripReset('agit')==null,'reset dopo aver ripristinato l’agitatore');
 /* HY1: idrogeno */
 Object.assign(E.HY1,{h2On:true,Ti:96,Tj:96,P:5,h2Set:5});advance(0.4);ok(F.trip.h2&&!E.HY1.h2On&&lastType()==='trip','HY1 a 96 °C: idrogeno chiuso da interblocco con memoria');
 E.HY1.Ti=70;E.HY1.Tj=70;ok(/interblocco scattato/.test(ACT.h2(true,5)||'')&&!E.HY1.h2On,'HY1 rientrato: l’idrogeno non si riapre senza reset');ok(ACT.tripReset('h2')==null&&!F.trip.h2,'reset dell’idrogeno a causa eliminata');
 ok(S.tripOf('R1').length===0&&S.tripOf('HY1').length===0,'nessun trip residuo');
 ok(/else audit\(F\.sig\.op,'Reset interblocco'/.test(rd('ui.js'))||/'Reset interblocco',tag/.test(rd('ui.js')),'il reset dal faceplate è nell’audit trail');
 ok(/guida|reset dal faceplate/.test(rd('guide.js'))&&/reset dopo aver eliminato|elimina la causa e solo dopo si fa il reset/.test(rd('guide.js')),'guida: reset dopo aver eliminato la causa')}
/* --- 6. gestione degli allarmi --- */
{const n=AP.length,c=p=>AP.filter(x=>x.pri===p).length;ok(c(1)/n<=0.12&&c(2)/n<=0.25&&c(3)/n>=0.65,`priorità: ${c(1)} alte, ${c(2)} medie, ${c(3)} basse su ${n} (linea guida ISA-18.2/EEMUA 191: circa 5/15/80 %)`);
 ok(/linea guida/.test(rd('dcs.js'))&&/EEMUA 191/.test(rd('dcs.js')),'il commento in dcs.js dichiara che la ripartizione è una linea guida');
 ok(AP.every(x=>x.pri>=1&&x.pri<=3),'priorità valide');
 const ui=rd('ui.js');ok(/id="hornS"/.test(ui)&&/id="ackP"/.test(ui)&&/Messaggi ed eventi/.test(ui)&&/Conferma messaggi/.test(ui),'pagina allarmi: Tacita separata da Conferma; lista «Messaggi ed eventi» con propria conferma');
 ok(!/Conferma tutti/.test(ui.slice(ui.indexOf('function renderLog'),ui.indexOf('function ackA'))),'nessun «conferma tutti» che mischia allarmi ed eventi');
 ok(/Tag, limiti e tempi sono ipotesi didattiche/.test(ui),'DCS: riga «ipotesi didattiche»')}
/* --- 7. audit trail del faceplate: solo comandi accettati, con valore prima → dopo --- */
{Object.assign(E.R1,{TiSet:70,tmode:'AUTO',ramp:0});const b=S.fpState('R1','Ti');const rej=ACT.tset('R1',500);ok(typeof rej==='string','setpoint fuori campo rifiutato (non va nell’audit)');
 const b2=S.fpState('R1','Ti');ACT.tset('R1',83,0);ok(S.fpChange(b2,S.fpState('R1','Ti'))==='AUTO SP 70 → 83 °C'||S.fpChange(b2,S.fpState('R1','Ti'))==='SP 70 → 83 °C','audit: «'+S.fpChange(b2,S.fpState('R1','Ti'))+'»');
 ACT.agit('R1',true);const c0=S.fpState('R1','rpm');ACT.rpm('R1',90);ok(/SP 150 → 90 rpm|SP 100 → 90 rpm|SP \d+ → 90 rpm/.test(S.fpChange(c0,S.fpState('R1','rpm'))),'audit rpm: '+S.fpChange(c0,S.fpState('R1','rpm')));
 ok(/else audit\(F\.sig\.op,'Comando da faceplate',tag,fpChange\(/.test(rd('ui.js')),'ui: solo i comandi accettati scrivono nell’audit, con il dettaglio vecchio → nuovo')}
/* --- 8. ISA-88 --- */
{const ui=rd('ui.js');ok(/L2\('Operazione','Operation'\)\} \$\{ph\.id\}/.test(ui)&&!/t\('Fase'\)\} \$\{ph\.id\}/.test(ui),'le sezioni A…J del batch record sono «Operazione / Operation»');
 ok(/fasi di apparecchio \(semplificate\)/.test(ui)&&!/t\('fasi di ricetta'\)/.test(ui),'pannello HMI: «fasi di apparecchio (semplificate)»');
 E.R3.busy=null;S.startBusy(E.R3,'inert',15);ok(S.unitState('R3')==='RUNNING','fase in corso');S.phaseCmd('R3','busy',null,'abort');ok(S.unitState('R3')==='ABORTED'&&S.unitPhases('R3')[0].st==='ABORTED','fase abortita: stato esplicito ABORTED, non IDLE');
 S.phaseCmd('R3','abt',null,'reset');ok(S.unitState('R3')==='IDLE','dopo il Reset l’unità torna in IDLE')}
/* --- 10. bumpless MAN → AUTO --- */
{Object.assign(E.R2,{m:{H2O:800},Ti:40,Tj:40,TiSet:null,TiT:null,agit:true,rpm:80,O2:0.5});ACT.tman('R2',60);advance(6);const op0=E.R2.OP;ok(Math.abs(op0-60)<0.5,'MAN: OP 60 %');
 ACT.tset('R2',45,10);advance(0.2);ok(Math.abs(E.R2.OP-op0)<4,`MAN→AUTO senza scalino: OP ${op0.toFixed(1)} → ${E.R2.OP.toFixed(1)} %`);
 ok(/wasMan/.test(rd('steps.js')),'trasferimento dall’uscita manuale nel codice del setpoint')}
/* --- 11. tag del rilevatore di idrogeno --- */
{const all=['field.js','fx.js','i18n.js','i18n2.js','events.js','guide.js','manual.js'].map(rd).join('');ok(!/GA-1020/.test(all)&&/AT-1020/.test(all),'rilevatore H₂: tag ISA-5.1 AT-1020 ovunque')}

/* ====================== GRUPPO 3: GMP e testo chimico ====================== */
{const insp=rd('inspector.js'),ev=rd('events.js');
 ok(/'ICH Q7 8\.11'/.test(insp)&&!/ICH Q7 8\.12/.test(insp),'contenitore pesato senza etichetta: ICH Q7 8.11 (non 8.12)');
 ok(/valida \(ICH Q7, 5\.35\)/.test(ev)&&/\(ICH Q7, 5\.34\)/.test(ev),'strumento fuori taratura: 5.34 per l’uso, 5.35 per l’indagine sui lotti');
 ok(/senza decisione QA \(ICH Q7, 14\.2\)/.test(ev)&&!/non si rimette dentro/.test(ev),'materiale uscito dal processo: non assoluto, decisione QA (14.2); la resa resta 8.14');
 ok(Object.keys(S.DE).some(k=>/14\.2\)\.$/.test(k)&&/Resa fuori/.test(k)),'testo corretto con la traduzione tedesca');
 /* resa teorica */
 ok(Math.abs(S.YTH-63.7/139.11*151.16)<1e-9&&S.YTH.toFixed(2)==='69.22','resa teorica 69,22 kg (63,7/139,11·151,16)');
 ok(!/69\.26|69,26/.test(['steps.js','ui.js','guide.js','manual.js','engine.js'].map(rd).join('')),'nessun 69,26 nei moduli');
 /* specifica: titolo con limite superiore, 4-nitrofenolo, impurezze totali */
 const q0={col:0,assay:99.8,pap:10,diac:0.01,lod:0.2,ash:0.01,pnp:0.001,kg:60},row=(q,n)=>S.QSPEC(q).find(r=>r[0].indexOf(n)===0);
 ok(S.QSPEC(q0).every(r=>r[3]),'prodotto buono: specifica conforme');
 ok(row({...q0,assay:101.4},'Titolo')[3]===false&&/101,0/.test(row(q0,'Titolo')[2]),'titolo sopra 101,0 %: non conforme');
 ok(row({...q0,pnp:0.08},'4-Nitrofenolo')[3]===false&&/0,05/.test(row(q0,'4-Nitrofenolo')[2]),'4-nitrofenolo oltre 0,05 %: non conforme');
 ok(row({...q0,diac:0.05,pnp:0.05,pap:1200},'Impurezze totali')[3]===false&&/0,2/.test(row(q0,'Impurezze totali')[2]),'impurezze totali oltre 0,2 %: non conformi anche se ciascuna è sotto il suo limite');
 const man=S.MAN.map(m=>m.b.map(b=>JSON.stringify(b[1])).join(' ')).join(' ');
 ok(/11ª edizione/.test(man)&&/Fa fede l’edizione in vigore/.test(man)&&/0,2 %/.test(man),'manuale: 11ª edizione, limiti totali, si controlla l’edizione in vigore');
 ok(/ICH Q3D/.test(man)&&/fuori dall’ambito del modello/.test(man),'palladio residuo (ICH Q3D) dichiarato fuori ambito');
 ok(/numeri dei tag/.test(man)&&/340 kg/.test(man)&&/finestra di resa del 70–88 %/.test(man)&&/LMRA/.test(man)&&/thermosiphon/.test(man),'manuale: elenco delle ipotesi esteso (tag, limiti, 340 kg, LMRA, thermosiphon, finestra di resa)');
 ok(/IIC/.test(man)&&/T1/.test(man)&&/IIC, classe di temperatura T1/.test(rd('safety.js')),'idrogeno: gruppo IIC e classe T1 nel manuale e nella SiFo');
 ok(/classificazione della zona è un’ipotesi didattica/.test(rd('safety.js')),'zona EX etichettata come ipotesi');
 /* ritest, non scadenza */
 ok(S.LOTST.S==='RITEST SUPERATO'&&!/SCADUTO/.test(rd('steps.js')),'stato lotto: «RITEST SUPERATO»');
 ok(/Pd\/C|catalizzatore/i.test(rd('safety.js'))&&/visiera e indumenti ignifughi/.test(rd('safety.js'))&&/nemmeno quello esausto/.test(rd('safety.js')),'Pd/C: guanti, visiera, indumenti ignifughi, anche esausto bagnato');
 const g=rd('guide.js');ok(!/si toglie l’azoto prima di dare idrogeno/.test(g)&&/pressione dell’azoto/.test(g),'guida IDR6: si abbassa la pressione dell’azoto');
 ok(/prima suona l’allarme di temperatura alta/.test(g)&&/Il mantenimento è accettabile perché/.test(g),'guida: allarme prima dell’interblocco; motivo del mantenimento a 85 °C');
 ok(/p-amminofenolo residuo si ossida/.test(g)&&!/Nella centrifuga ci sono parti in movimento e vapori/.test(g),'inertizzazione di Z1/N1/T1: ossidazione e polvere, non vapori infiammabili');
 /* correzione di un valore critico */
 F.rec.TST={ent:{l:'Ti',v:80,m:80,tol:1,ok:true,u:'°C'}};F.corr.TST=[{old:92,nv:80,why:'Errore di trascrizione',user:'OP1',t:1}];
 const x=S.rbe();ok(x.exc.some(([id])=>id==='TST')&&x.pend.includes('TST')&&x.corr>=1,'valore originale fuori tolleranza corretto dopo: resta eccezione e correzione in attesa di revisione');
 F.rec.TST2={ent:{l:'Ti',v:80,m:80,tol:1,ok:true,u:'°C'}};F.corr.TST2=[{old:80.5,nv:80,why:'x',user:'OP1',t:1}];const x2=S.rbe();ok(!x2.exc.some(([id])=>id==='TST2')&&x2.pend.includes('TST2'),'correzione di un valore già in tolleranza: nessuna eccezione, ma resta da rivedere');
 ok(/correzione in attesa di revisione/.test(rd('ui.js')),'il documento mostra «correzione in attesa di revisione»');
 delete F.rec.TST;delete F.rec.TST2;delete F.corr.TST;delete F.corr.TST2}

console.log(bad?'\nFALLITI: '+bad:'\nTUTTO OK');process.exit(bad?1:0);

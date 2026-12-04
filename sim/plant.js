/* ================= ANLAGEN: Ausrüstungsliste, Prüfvorlagen, Aufgaben, Vier-Augen, Bereitschaft =================
   Reine Logik (kein DOM, kein 3D), in Node prüfbar: sim/test/regression-plant.js. Vertrag: docs/ARCH_PRODUCTION.md §2–§5.
   Die Wahrheit jedes Prüfpunkts kommt aus der Welt (sim/field.js) und wird hier NICHT dupliziert:
     Statusschild FLD.tag / FLD.tagInfo, Kalibrierplaketten INSP['cal:*'], Sicherheitseinrichtungen INSP['saf:HY1'],
     Anomalien anomOn(), Reparaturen und Instandhaltung FLD.fix, Rückstände der Vorcharge FLD.anom.leftover / FLD.mess.
   Zustand: FLD.plant (reine Daten) → wird mit dem bestehenden Spielstand (gmSave/gmResume, Checkpoint) gespeichert.
   Simulationsannahmen (docs/ARCH_PRODUCTION.md §3, docs/SOURCES.md):
   · «Visum» = simulierte Signatur (Kürzel + Zeit); keine elektronische Unterschrift nach 21 CFR Part 11 / EU GMP Annex 11.
   · Alle Vorlagen der Phase A verlangen eine Zweitkontrolle (Vier-Augen). Annahme der Simulation, angelehnt an ICH Q7 6.52
     (kritische Schritte von einer zweiten Person geprüft) und 8.13 (andere kritische Tätigkeiten); strenger als Q7 für reine
     Identifikations-/Bereichsvorlagen (S1, T1, Z1, F0/F1), eine Fachperson kann das reduzieren (docs/SOURCES.md §7 PL-4).
   · Spieler-Qualifikation (PL-2): bestanden im Academy-Modul m1 (scn.qualified) → eigenständiges Visum; sonst arbeitet der Spieler
     «unter Aufsicht (Training)» der Schichtleiterin SL1: Aufzeichnungen und Zweitkontrollen tragen sup:'SL1' und den Vermerk.
     So bleibt die geführte Demo spielbar, ohne dass ein Lernender als qualifiziert gilt.
   · Personen, Anlage und Ausrüstungsliste sind erfunden (Trainings-Prototyp, keine Betriebsdaten).
   · Ohne sim/crew.js übernimmt ein vereinfachter Ersatz-Kollege (plFallback) Aufgaben von Kollegen: er prüft die
     Evidenz wahrheitsgemäss, ohne sich im 3D zu bewegen. crew.js schaltet ihn mit plantCrew(true) ab. */

/* ---------- Personen (erfunden) ---------- */
const OPS={
 OP2:{id:'OP2',name:'Reto Ammann',initials:'RA',role:'operator',quals:['prep-reac','prep-sep','prep-wb','verify']},
 OP3:{id:'OP3',name:'Sandra Keller',initials:'SK',role:'operator',quals:['prep-reac','prep-hydro','prep-sep','prep-wb','verify']},
 OP4:{id:'OP4',name:'Luca Brunner',initials:'LB',role:'operator',quals:['prep-sep','prep-wb','verify']},
 SL1:{id:'SL1',name:'Monika Frei',initials:'MF',role:'shift-lead',quals:['prep-reac','prep-hydro','prep-sep','prep-wb','verify']},
 QA1:{id:'QA1',name:'Daniel Huber',initials:'DH',role:'qa',quals:['verify']},
 OP5:{id:'OP5',name:'Nadia Steiner',initials:'NS',role:'operator',quals:['prep-reac','prep-hydro','prep-sep','prep-wb','verify'],shift:'prev'}};  /* Vorschicht: Zweitkontrolle der Übergabe */
const PL_ALLQ=['prep-reac','prep-hydro','prep-sep','prep-wb','verify'];
const plantMe=()=>(typeof F!=='undefined'&&F.sig&&F.sig.op)||'OP1';
/* der Spieler ist ein Operator wie die anderen (F.sig.op); Unbekannte (z. B. Vorschicht OP5) sind Operatoren ohne Profil */
function opInfo(id){if(OPS[id])return OPS[id];const me=id===plantMe();return {id,name:id,initials:id,role:'operator',quals:me?PL_ALLQ:[],player:me}}   /* unbekannte Kürzel: keine Qualifikation (PL-1) */
const plSup=op=>{const P=FLD.plant;return op===plantMe()&&P&&P.scn&&!P.scn.qualified?'SL1':null};
const plSupTxt=op=>plSup(op)?' · '+xL('sotto supervisione (training)','unter Aufsicht (Training)')+' '+opName('SL1'):'';
const opName=id=>opInfo(id).name;
const opQual=(id,q)=>opInfo(id).quals.includes(q);

/* ---------- Datum: Szenario beginnt am 02.12.2026 06:00, Simulationszeit in Minuten ---------- */
const PL_DAY0=new Date(2026,11,2,6,0).getTime();
function plDay(){const P=FLD.plant,d=new Date(((P&&P.scn&&P.scn.d0)||PL_DAY0)+((typeof SIM!=='undefined'&&SIM.t)||0)*60000),p=x=>String(x).padStart(2,'0');return p(d.getDate())+'.'+p(d.getMonth()+1)+'.'+d.getFullYear()}
const plNow=()=>(typeof SIM!=='undefined'&&SIM.t)||0;

/* ---------- Prüfpunkte: Evidenz (was man sieht) und Wahrheit, beide aus der Welt ---------- */
const plT=s=>typeof t==='function'?t(s):s;
const plInsp=(key,rows)=>{const I=INSP[key];if(!I)return [];const f=I.facts();return (rows?rows.map(i=>f[i]):f).filter(Boolean).map(r=>[plT(r[0]),r[1],!!r[2]])};
const plMaint=id=>Object.keys(FLD.fix||{}).filter(k=>FLD.fix[k]&&FLD.fix[k].eq===id).map(k=>k+':'+FLD.fix[k].st).join(',');
const plExpired=id=>dnum((FLD.tagInfo[id]||{}).valid)<dnum(plDay());
const plLeft=id=>FLD.anom.leftover===id&&((FLD.mess||[]).some(m=>m.left&&!m.fixed)||!FLD.fix.leftover);
const NUM={HY1:'10',R1:'11',R2:'12',R3:'13'};
const I_={ // Bausteine der Vorlagen
 ident:{k:'ident',n:()=>xL('Identificazione: targhetta e numero dell’apparecchio','Identifikation: Typenschild und Anlagennummer'),hs:id=>'tag:'+id,
  ev:id=>[[xL('Apparecchio','Anlage'),id+' · '+plT(E[id].name)],[xL('Elenco dell’attrezzatura PO-4471','Ausrüstungsliste PO-4471'),id+' · '+xL('presente','aufgeführt')],[xL('Piano','Stock'),plT(FLOORN[E[id].fl])]],
  truth:()=>({ok:true}),sig:id=>'i'},
 clean:{k:'clean',n:()=>xL('Stato di pulizia e validità (cartellino)','Reinigungsstatus und Gültigkeit (Statusschild)'),hs:id=>'tag:'+id,jk:id=>'tag:'+id,
  rk:id=>(FLD.tag[id]==='D'?'tagDirty@':'tagExp@')+id,dk:()=>'tag',
  ev:id=>{const ti=FLD.tagInfo[id]||{},st=FLD.tag[id];return [[xL('Cartellino','Statusschild'),st==='P'?xL('PULITO','GEREINIGT'):st==='U'?xL('IN USO','IN GEBRAUCH'):xL('DA PULIRE','ZU REINIGEN'),st==='D'],
   [xL('Pulito il','Gereinigt am'),(ti.clean||'–')+' · '+(ti.by||'')],[xL('Valido fino al','Gültig bis'),ti.valid||'–',plExpired(id)],[xL('Oggi','Heute'),plDay()]]},
  truth:id=>FLD.tag[id]==='D'?{ok:false,why:xL('apparecchio da pulire','Anlage ist zu reinigen')}:plExpired(id)?{ok:false,why:xL('validità della pulizia scaduta','Reinigungsgültigkeit abgelaufen')}:{ok:true},
  sig:id=>{const ti=FLD.tagInfo[id]||{};return [ti.clean,ti.valid,FLD.tag[id]==='D'?'D':'',plExpired(id)?'E':''].join('|')},
  chg:id=>FLD.tag[id]==='D'?xL('cartellino DA PULIRE','Statusschild ZU REINIGEN'):plExpired(id)?xL('validità scaduta','Gültigkeit abgelaufen'):xL('pulizia rinnovata','Reinigung erneuert')},
 area:{k:'area',n:()=>xL('Line clearance: niente materiale, etichette o documenti del lotto precedente','Line Clearance: kein Material, keine Etiketten oder Dokumente der Vorcharge'),hs:id=>'tag:'+id,
  rk:()=>'leftover',dk:()=>'leftover',
  ev:id=>{const lo=plLeft(id);return [[xL('Pavimento e area intorno','Boden und Umgebung'),lo?xL('un’etichetta di un altro lotto a terra','eine Etikette einer anderen Charge am Boden'):xL('pulito, niente del lotto precedente','sauber, nichts von der Vorcharge'),lo],
   [xL('Superfici esterne','Aussenflächen'),xL('pulite','sauber')],[xL('Documenti e cartellini','Dokumente und Schilder'),xL('solo per il lotto SIM-0001','nur für Charge SIM-0001')]]},
  truth:id=>plLeft(id)?{ok:false,why:xL('residuo del lotto precedente nell’area','Rückstand der Vorcharge im Bereich')}:{ok:true},sig:id=>plLeft(id)?'L':'-'},
 tcal:{k:'tcal',cal:1,n:()=>xL('Stato di taratura della sonda di temperatura (bollino)','Kalibrierstatus des Temperaturfühlers prüfen (Plakette)'),hs:id=>id==='R1'?'cal:R1':'tag:'+id,jk:id=>id==='R1'?'cal:R1':null,rk:id=>id==='R1'?'cal:R1':null,dk:()=>'cal',
  ev:id=>id==='R1'?plInsp('cal:R1'):[[xL('Strumento','Instrument'),'TIC-'+NUM[id]+'01'],[xL('Bollino di taratura','Kalibrierplakette'),xL('valido fino','gültig bis')+' 31.03.2027'],[xL('Oggi','Heute'),plDay()]],
  truth:id=>id==='R1'&&!INSP['cal:R1'].ok()?{ok:false,why:xL('taratura scaduta','Kalibrierung abgelaufen')}:{ok:true},sig:id=>id==='R1'?(anomOn('cal:R1')?'X':'-'):'-'},
 psv:{k:'psv',n:()=>xL('Disco di rottura e valvola di sicurezza','Berstscheibe und Sicherheitsventil'),hs:id=>id==='HY1'?'saf:HY1':'tag:'+id,jk:id=>id==='HY1'?'saf:HY1':null,
  ev:id=>id==='HY1'?plInsp('saf:HY1',[0,1]):[[xL('Disco di rottura','Berstscheibe')+' PSE-'+NUM[id]+'10',xL('integro, indicatore non intervenuto','intakt, Berstindikator nicht angesprochen')],[xL('Valvola di sicurezza','Sicherheitsventil')+' PSV-'+NUM[id]+'11',xL('piombata, intercetto bloccato aperto','plombiert, Absperrung offen verriegelt')]],
  truth:()=>({ok:true}),sig:()=>'-'},
 gnd:{k:'gnd',n:()=>xL('Messa a terra dell’apparecchio','Erdung der Anlage'),hs:id=>id==='HY1'?'saf:HY1':'tag:'+id,jk:id=>id==='HY1'?'saf:HY1':null,
  ev:id=>id==='HY1'?plInsp('saf:HY1',[3]):[[xL('Messa a terra di','Erdung von')+' '+id,xL('cavi collegati, morsetti serrati','Kabel angeschlossen, Klemmen fest')]],truth:()=>({ok:true}),sig:()=>'-'},
 seal:{k:'seal',n:()=>xL('Tenuta dell’agitatore: livello e pressione del thermosiphon','Gleitringdichtung des Rührwerks: Thermosiphon Füllstand und Druck'),hs:id=>id==='HY1'?'saf:HY1':'tag:'+id,jk:id=>id==='HY1'?'saf:HY1':null,rk:id=>id==='HY1'?'saf:seal':'seal',dk:()=>'saf',
  ev:id=>id==='HY1'?plInsp('saf:HY1',[4,5]):[[xL('Thermosiphon, livello','Thermosiphon, Füllstand'),Math.round(E[id].sealL??70)+' % · min 40',(E[id].sealL??70)<40],[xL('Thermosiphon, pressione','Thermosiphon, Druck'),'7,0 barg · '+xL('sopra la pressione di processo','über dem Prozessdruck')]],
  truth:id=>(id==='HY1'?anomOn('saf:seal'):(E[id].sealL??70)<40)?{ok:false,why:xL('livello del thermosiphon basso','Thermosiphon-Füllstand tief')}:{ok:true},
  sig:id=>id==='HY1'?(anomOn('saf:seal')?'X':'-'):((E[id].sealL??70)<40?'X':'-')},
 h2det:{k:'h2det',n:()=>xL('Rilevatori di idrogeno della zona HY1','Wasserstoffmelder der Zone HY1'),hs:()=>'saf:HY1',jk:()=>'saf:HY1',rk:()=>'saf:h2det',dk:()=>'saf',
  ev:()=>plInsp('saf:HY1',[2]),truth:()=>anomOn('saf:h2det')?{ok:false,why:xL('rilevatore AT-1020 in guasto','Melder AT-1020 gestört')}:{ok:true},sig:()=>anomOn('saf:h2det')?'X':'-'},
 ancal:{k:'ancal',cal:1,n:()=>xL('Stato di taratura degli analizzatori O₂ / H₂ (bollino)','Kalibrierstatus der O₂-/H₂-Analysatoren prüfen (Plakette)'),hs:()=>'cal:HY1',jk:()=>'cal:HY1',rk:()=>'cal:HY1',dk:()=>'cal',
  ev:()=>plInsp('cal:HY1'),truth:()=>INSP['cal:HY1'].ok()?{ok:true}:{ok:false,why:xL('taratura scaduta','Kalibrierung abgelaufen')},sig:()=>anomOn('cal:HY1')?'X':'-'},
 n2:{k:'n2',n:()=>xL('Azoto per l’inertizzazione disponibile','Stickstoff für die Inertisierung verfügbar'),hs:()=>'tag:HY1',rk:()=>'util',dk:()=>'util',
  ev:()=>{const a=anomOn('util')&&FLD.anom.util==='n2';return [[xL('Azoto di rete al reattore','Netzstickstoff am Reaktor'),(a?'3,1':'6,2')+' barg · min 5,0',a],[xL('Valvola di intercetto azoto','Stickstoff-Absperrventil'),xL('aperta, piombata','offen, plombiert')]]},
  truth:()=>anomOn('util')&&FLD.anom.util==='n2'?{ok:false,why:xL('azoto sotto il minimo','Stickstoff unter Minimum')}:{ok:true},sig:()=>anomOn('util')&&FLD.anom.util==='n2'?'X':'-'},
 balcal:{k:'balcal',cal:1,n:()=>xL('Stato di taratura della bilancia WI-0508 (bollino)','Kalibrierstatus der Waage WI-0508 prüfen (Plakette)'),hs:()=>'cal:WB1',jk:()=>'cal:WB1',rk:()=>'cal:WB1',dk:()=>'cal',
  ev:()=>plInsp('cal:WB1'),truth:()=>INSP['cal:WB1'].ok()?{ok:true}:{ok:false,why:xL('taratura scaduta','Kalibrierung abgelaufen')},sig:()=>anomOn('cal:WB1')?'X':'-'},
 pcal:{k:'pcal',cal:1,n:()=>xL('Stato di taratura del trasmettitore PIC-2103 (bollino)','Kalibrierstatus des Drucktransmitters PIC-2103 prüfen (Plakette)'),hs:()=>'cal:N1',jk:()=>'cal:N1',rk:()=>'cal:N1',dk:()=>'cal',
  ev:()=>plInsp('cal:N1'),truth:()=>INSP['cal:N1'].ok()?{ok:true}:{ok:false,why:xL('taratura scaduta','Kalibrierung abgelaufen')},sig:()=>anomOn('cal:N1')?'X':'-'},
 lccal:{k:'lccal',cal:1,n:()=>xL('Stato di taratura delle celle di carico WI-1508 (bollino)','Kalibrierstatus der Wägezellen WI-1508 prüfen (Plakette)'),hs:()=>'tag:D1',
  ev:()=>[[xL('Strumento','Instrument'),'WI-1508 · D1'],[xL('Bollino di taratura','Kalibrierplakette'),xL('valido fino','gültig bis')+' 31.03.2027'],[xL('Oggi','Heute'),plDay()]],truth:()=>({ok:true}),sig:()=>'-'}};
/* Vorlagen: eine Vorlage = ein Verfahren. v2 = Zweitkontrolle nötig; qual = Qualifikation; assess = Pflicht-Prüfungsinhalt (nie delegiert) */
const TPL={
 'reac-std':{id:'reac-std',n:()=>xL('Preparazione del reattore agitato','Vorbereitung Rührkessel'),v2:true,qual:'prep-reac',items:['ident','clean','area','tcal','psv','gnd','seal']},
 hydro:{id:'hydro',n:()=>xL('Idrogenazione: sicurezza H₂ e inertizzazione','Hydrierung: H₂-Sicherheit und Inertisierung'),v2:true,qual:'prep-hydro',assess:true,items:['h2det','ancal','n2']},
 'filt-std':{id:'filt-std',n:()=>xL('Preparazione del filtro','Vorbereitung Filter'),v2:true,qual:'prep-sep',items:['ident','clean','area']},
 'cent-std':{id:'cent-std',n:()=>xL('Preparazione della centrifuga','Vorbereitung Zentrifuge'),v2:true,qual:'prep-sep',items:['ident','clean','area']},
 'nut-std':{id:'nut-std',n:()=>xL('Preparazione della nutsche','Vorbereitung Nutsche'),v2:true,qual:'prep-sep',items:['ident','clean','area','pcal']},
 'dry-std':{id:'dry-std',n:()=>xL('Preparazione dell’essiccatore','Vorbereitung Trockner'),v2:true,qual:'prep-sep',items:['ident','clean','area']},
 'sieve-std':{id:'sieve-std',n:()=>xL('Preparazione del setaccio','Vorbereitung Sieb'),v2:true,qual:'prep-sep',items:['ident','clean','area']},
 'wb-std':{id:'wb-std',n:()=>xL('Preparazione della cabina di pesata','Vorbereitung Wägekabine'),v2:true,qual:'prep-wb',items:['ident','clean','area','balcal']},
 'dose-std':{id:'dose-std',n:()=>xL('Preparazione del serbatoio di dosaggio','Vorbereitung Dosierbehälter'),v2:true,qual:'prep-wb',items:['ident','clean','area','lccal']}};
for(const id in TPL){const T=TPL[id];T.applies=eq=>!!EQ[eq]&&EQ[eq].templates.includes(id);T.it=T.items.map(k=>I_[k])}
/* Ausrüstungsliste des Auftrags PO-4471 (didaktisch). par = Parametersatz je Vorlage: Äquivalenz = gleiche Klasse,
   gleiche Vorlage UND gleicher Parametersatz. Optisch gleich ≠ äquivalent: es zählt nur, was hier steht. */
const PEQ={
 WB1:{cls:'wb',tpl:['wb-std'],why:()=>xL('Pesata delle materie prime (fase B)','Einwaage der Rohstoffe (Phase B)')},
 S1:{cls:'sieve',tpl:['sieve-std'],why:()=>xL('Setacciatura e confezionamento (fase J)','Sieben und Abfüllen (Phase J)')},
 T1:{cls:'dry',tpl:['dry-std'],why:()=>xL('Essiccamento sotto vuoto (fase I)','Vakuumtrocknung (Phase I)')},
 F0:{cls:'filt',tpl:['filt-std'],par:{'filt-std':'F0·85°C·candele'},why:()=>xL('Filtrazione del catalizzatore dopo l’idrogenazione (fase IDR)','Katalysatorfiltration nach der Hydrierung (Phase IDR)')},
 Z1:{cls:'cent',tpl:['cent-std'],why:()=>xL('Separazione del grezzo (fase D)','Abtrennung des Rohprodukts (Phase D)')},
 F1:{cls:'filt',tpl:['filt-std'],par:{'filt-std':'F1·90°C·cartucce'},why:()=>xL('Filtrazione a caldo del carbone (fase F)','Heissfiltration der Aktivkohle (Phase F)')},
 N1:{cls:'nut',tpl:['nut-std'],why:()=>xL('Filtrazione e lavaggio (fase H)','Filtration und Wäsche (Phase H)')},
 HY1:{cls:'reac',tpl:['reac-std','hydro'],why:()=>xL('Idrogenazione del p-nitrofenolo (fase IDR)','Hydrierung von p-Nitrophenol (Phase IDR)')},
 R1:{cls:'reac',tpl:['reac-std'],why:()=>xL('Acetilazione con anidride acetica (fase C)','Acetylierung mit Essigsäureanhydrid (Phase C)')},
 R2:{cls:'reac',tpl:['reac-std'],why:()=>xL('Ridissoluzione e decolorazione (fase E)','Umlösen und Entfärben (Phase E)')},
 R3:{cls:'reac',tpl:['reac-std'],why:()=>xL('Cristallizzazione finale (fase G)','Endkristallisation (Phase G)')},
 D1:{cls:'dose',tpl:['dose-std'],why:()=>xL('Dosaggio dell’anidride acetica in R1 (fase C)','Dosierung von Essigsäureanhydrid in R1 (Phase C)')}};
const EQ={};for(const id in PEQ){const v=E[id],p=PEQ[id];EQ[id]={id,type:v.type,cls:p.cls,name:v.name,fl:v.fl,x:v.x,area:'prod',templates:p.tpl.slice(),why:p.why,par:p.par||{},
 instruments:[...(CALPT[id]?[{tag:CALPT[id][1],name:CALPT[id][0]}]:[]),...(NUM[id]?[{tag:'TIC-'+NUM[id]+'01',name:'Ti'}]:[])]}}
/* Reihenfolge der Begehung: Stock für Stock (aufsteigend, ab Garderobe im Erdgeschoss), im Stock entlang des Gangs */
const PLROUTE=Object.keys(EQ).sort((a,b)=>EQ[a].fl-EQ[b].fl||EQ[a].x-EQ[b].x);
const plEquiv=(a,b,tp)=>a!==b&&!!EQ[a]&&!!EQ[b]&&EQ[a].cls===EQ[b].cls&&EQ[a].templates.includes(tp)&&EQ[b].templates.includes(tp)&&(EQ[a].par[tp]||'std')===(EQ[b].par[tp]||'std');
const plItems=id=>{const out=[];for(const tp of EQ[id].templates)for(const it of TPL[tp].it)out.push({tpl:tp,key:tp+'.'+it.k,it});return out};
const plKey=(id,k)=>{const L=plItems(id);const x=L.find(q=>q.key===k)||L.find(q=>q.it.k===k);return x||null};
const plV2=id=>EQ[id].templates.some(tp=>TPL[tp].v2);

/* ---------- Ereignisse (crew.js hört zu; plant.js kennt crew.js nicht) ---------- */
const PLL={};
function plantOn(evt,fn){(PLL[evt]=PLL[evt]||[]).push(fn);return ()=>{PLL[evt]=(PLL[evt]||[]).filter(f=>f!==fn)}}
function plEmit(evt,d){const P=FLD.plant;if(P){P.evn=(P.evn||0)+1;(P.evlog=P.evlog||[]).push({e:evt,t:plNow(),eq:d&&d.eq,rec:d&&d.rec});if(P.evlog.length>200)P.evlog.shift()}
 for(const fn of(PLL[evt]||[]).slice())try{fn(d)}catch(e){if(typeof console!=='undefined')console.error('plant '+evt,e)}}
const plAudit=(op,act,ref,det)=>{if(typeof audit==='function')audit(op,act,ref,det||'')};

/* ---------- Zustand ---------- */
const plP=()=>FLD.plant;
const plOn=()=>!!(FLD.plant&&FLD.plant.on);
const plRec=rid=>plP().rec.find(r=>r.id===rid)||null;
const plTask=tid=>plP().task.find(x=>x.id===tid)||null;
function plNewTask(kind,eq,tpl,o){const P=plP(),x=Object.assign({id:'T-'+String(++P.n.task).padStart(3,'0'),kind,eq,tpl,assignee:null,reservedBy:null,state:'open',deps:[],prio:0,t:plNow()},o||{});P.task.push(x);return x}
const plOpenTasks=(eq,kind)=>plP().task.filter(x=>x.eq===eq&&(!kind||x.kind===kind)&&!['done','cancelled'].includes(x.state));
function plantInit(scn){scn=scn||{};const mode=scn.mode||(typeof MODE!=='undefined'?MODE:'guided');
 FLD.plant={v:1,on:true,crew:!!scn.crew,scn:{mode,qualified:!!scn.qualified,learn:scn.learn!==false,assess:scn.assess||(mode==='exam'?Object.keys(TPL):['hydro']),d0:scn.d0||PL_DAY0,fbVer:scn.fbVer??1.5,fbPrep:scn.fbPrep??6},
  eqs:{},rec:[],ver:[],task:[],insp:{},demo:{},fb:{},n:{rec:0,ver:0,task:0},
  st:{selfBlocked:0,blindBlocked:0,falseKo:0,vConfirmOk:0,vConfirmMiss:0,vRejectOk:0,vRejectFalse:0,npcPrep:0,npcVer:0,playerVer:0},evlog:[],evn:0};
 for(const id of PLROUTE)FLD.plant.eqs[id]={items:{},rec:null,lastRej:null,restr:[],com:null};
 PLROUTE.forEach((id,i)=>plNewTask('prep',id,EQ[id].templates[0],{prio:i}));plAssign();return FLD.plant}
function plantSave(){return FLD.plant?JSON.parse(JSON.stringify(FLD.plant)):null}
function plantLoad(o){FLD.plant=o?JSON.parse(JSON.stringify(o)):null;return !!FLD.plant}
function plantCrew(on){if(FLD.plant)FLD.plant.crew=!!on}

/* ---------- Kompetenz und Verteilung (datengetrieben, nicht 50/50) ---------- */
const plDemo=(op,tp)=>!!(plP().demo[op]&&plP().demo[op][tp]);
function plNpcFor(quals,except){const P=plP(),load=id=>P.task.filter(x=>x.assignee===id&&!['done','cancelled'].includes(x.state)).length;
 const rk=id=>OPS[id].role==='operator'?0:1,c=Object.keys(OPS).filter(id=>OPS[id].role!=='qa'&&quals.every(q=>OPS[id].quals.includes(q))&&!(except||[]).includes(id));
 c.sort((a,b)=>rk(a)-rk(b)||load(a)-load(b)||(a<b?-1:1));return c[0]||null}
function plAssign(){const P=plP(),me=plantMe();let ch=0;
 for(const x of P.task){if(x.kind!=='prep'||x.state!=='open'||x.assignee)continue;const tps=EQ[x.eq].templates,quals=tps.map(tp=>TPL[tp].qual);
  if(tps.some(tp=>P.scn.assess.includes(tp))){x.assignee=me;x.why='assess';ch++;continue}
  if(!P.scn.learn||tps.every(tp=>plDemo(me,tp))){const n=plNpcFor(quals);x.assignee=n||me;x.why=n?'delegated':'no-npc';x.deps=[];ch++;if(n)plEmit('assigned',{task:x.id,eq:x.eq,op:n});continue}
  const first=P.task.find(y=>y!==x&&y.kind==='prep'&&y.state!=='cancelled'&&y.assignee===me&&y.prio<x.prio&&tps.some(tp=>plEquiv(y.eq,x.eq,tp)&&!plDemo(me,tp)));
  if(first){x.deps=[first.id];x.why='after-demo'}else{x.assignee=me;x.why='first';ch++}}
 return ch}

/* ---------- Zustand eines Prüfpunkts; geänderte Welt öffnet ihn wieder (Ablauf, Statuswechsel, Reparatur, Instandhaltung) ---------- */
/* PL-3: in Gebrauch oder ZU REINIGEN wird nichts neu geprüft: die Reinigungsgültigkeit gilt bis zum Beginn der Verwendung,
   nach der Verwendung braucht die Anlage eine Reinigung, keine Wiederholungsprüfung (die Prüfung erfolgt vor der nächsten Charge). */
function plRefresh(id){const P=plP(),e=P&&P.eqs[id];if(!e)return [];if(FLD.tag[id]==='D'||(e.com&&FLD.tag[id]==='U'))return [];const re=[],mt=plMaint(id);
 for(const q of plItems(id)){const s=e.items[q.key];if(!s||s.st==='open')continue;const sg=q.it.sig(id)+'#'+mt;if(sg===s.sig)continue;
  const why=q.it.chg?q.it.chg(id):mt!==(s.sig.split('#')[1]||'')?xL('dopo la manutenzione','nach Instandhaltung'):xL('stato cambiato','Zustand geändert');
  e.items[q.key]={st:'open',t:plNow(),why,prev:{st:s.st,by:s.by,t:s.t}};re.push({k:q.key,why})}
 if(!re.length)return re;
 const r=e.rec?plRec(e.rec):null;if(r&&r.status==='awaiting-v2'){r.status='superseded';r.why=xL('controllo da ripetere','Prüfung zu wiederholen')}
 for(const x of plOpenTasks(id))if(x.kind==='verify'||x.kind==='commission'||x.kind==='correct')x.state='cancelled';
 if(e.rec){e.prevRec=e.rec;e.rec=null}if(FLD.tag[id]!=='U')e.com=null;
 if(!plOpenTasks(id,'prep').length){const by=r?r.by:plantMe();plNewTask('prep',id,EQ[id].templates[0],{prio:PLROUTE.indexOf(id),assignee:by,why:'repeat'})}
 plAudit('SYS',xL('Controllo da ripetere','Prüfung zu wiederholen'),id,re.map(x=>x.k.split('.')[1]+': '+x.why).join('; '));
 plEmit('expired',{eq:id,items:re});return re}
const plSt=(id,key)=>(plP().eqs[id].items[key])||{st:'open'};

/* ---------- Sicht für Panel, HUD und Kollegen ---------- */
function plBlockers(id){const P=plP(),e=P.eqs[id],L=plItems(id),out=[];
 if(FLD.tag[id]==='D')out.push(xL('Cartellino DA PULIRE','Statusschild ZU REINIGEN'));
 const open=L.filter(q=>plSt(id,q.key).st==='open'),ko=L.filter(q=>plSt(id,q.key).st==='ko');
 if(ko.length)out.push(xL('Non conforme: ','Nicht konform: ')+ko.map(q=>q.it.n()).join(', ')+xL(' · attendere la riparazione, poi ricontrollare',' · Behebung abwarten, dann neu prüfen'));
 if(open.length)out.push(xL('Ancora '+open.length+' punti di controllo aperti','Noch '+open.length+' Prüfpunkte offen'));
 const r=e.rec?plRec(e.rec):null;
 if(!open.length&&!ko.length&&!r)out.push(xL('Manca il primo visto (eseguito)','Erstes Visum (Durchgeführt) fehlt'));
 if(r&&r.status==='rejected')out.push(xL('Seconda verifica respinta: correzione di ','Zweitkontrolle abgelehnt: Korrektur durch ')+opName(r.by));
 if(r&&r.status==='awaiting-v2')out.push(xL('Seconda verifica (4 occhi) in sospeso','Zweitkontrolle (Vier-Augen) ausstehend'));
 for(const z of e.restr)out.push(z.why);
 if(e.com&&FLD.tag[id]==='U')out.push(xL('Già in uso','Bereits in Gebrauch'));
 return out}
function plStatus(id){const e=plP().eqs[id],L=plItems(id),r=e.rec?plRec(e.rec):null,st=k=>plSt(id,k).st;
 if(FLD.tag[id]==='D')return 'to-clean';if(e.com&&FLD.tag[id]==='U')return 'in-use';
 if(L.some(q=>st(q.key)==='ko')||e.restr.length)return 'blocked';if(r&&r.status==='rejected')return 'rejected';
 if(r&&r.status==='verified')return plBlockers(id).length?'verified':'ready';if(r&&r.status==='awaiting-v2')return 'checked';
 return L.some(q=>st(q.key)!=='open')?'in-check':'unknown'}
const plantReady=id=>plOn()&&!!EQ[id]&&(plRefresh(id),plStatus(id)==='ready');
const plantInUse=id=>plOn()&&!!EQ[id]&&(plRefresh(id),plStatus(id)==='in-use');
function eqView(id){if(!plOn()||!EQ[id])return null;plRefresh(id);const P=plP(),e=P.eqs[id],r=e.rec?plRec(e.rec):null,status=plStatus(id),blockers=plBlockers(id);
 const items=plItems(id).map(q=>{const s=plSt(id,q.key);return {key:q.key,k:q.it.k,tpl:q.tpl,name:q.it.n(),cal:!!q.it.cal,hs:q.it.hs(id),st:s.st,by:s.by||null,t:s.t??null,why:s.why||null,facts:q.it.ev(id)}});
 const ver=r?P.ver.filter(v=>v.rec===r.id):[];
 return {eq:EQ[id],id,status,why:[EQ[id].why()],items,record:r,verification:ver[ver.length-1]||null,records:P.rec.filter(x=>x.eq===id),
  tasks:P.task.filter(x=>x.eq===id),canCommission:status==='ready',blockers:status==='ready'?[]:blockers,v2:plV2(id),com:e.com,inspected:r&&P.insp[r.id]?P.insp[r.id]:{}}}

/* ---------- Prüfen: ein Punkt, eine Person ---------- */
function eqCheck(id,k,opId,value){if(!plOn())return {ok:false,msg:'plant off'};if(!EQ[id])return {ok:false,msg:xL('Apparecchio sconosciuto','Unbekannte Anlage')};
 plRefresh(id);const P=plP(),e=P.eqs[id],q=plKey(id,k);if(!q)return {ok:false,msg:xL('Punto non previsto per ','Prüfpunkt nicht vorgesehen für ')+id};
 const T=TPL[q.tpl],me=plantMe(),player=opId===me;value=value&&value.v?value.v:value;
 if(!opQual(opId,T.qual))return {ok:false,msg:opName(opId)+': '+xL('non qualificato per ','nicht qualifiziert für ')+T.n()};
 const r=e.rec?plRec(e.rec):null;if(r&&(r.status==='awaiting-v2'||r.status==='verified'))return {ok:false,msg:xL('Registrazione già firmata: si modifica solo dopo una nuova apertura','Aufzeichnung bereits visiert: Änderung erst nach Wiedereröffnung')};
 const cur=plSt(id,q.key);if(cur.st!=='open')return {ok:false,repeat:true,msg:xL('Già controllato e ancora valido: non si ripete','Bereits gültig geprüft: keine Wiederholung nötig')};
 const busy=plOpenTasks(id,'prep').find(x=>x.reservedBy&&x.reservedBy!==opId)||plOpenTasks(id,'correct').find(x=>x.assignee&&x.assignee!==opId);
 if(busy)return {ok:false,msg:id+': '+xL('lo sta controllando ','wird gerade geprüft von ')+opName(busy.reservedBy||busy.assignee)};
 if(!['ok','ko'].includes(value))return {ok:false,msg:xL('Scegli conforme o non conforme','Konform oder nicht konform wählen')};
 const tr=q.it.truth(id),jk=q.it.jk?q.it.jk(id):null,fk=jk||('eq:'+id+':'+q.it.k);
 if(FLD.seen)FLD.seen[q.it.hs(id)]=plNow();
 if(value==='ko'&&tr.ok){if(player){FLD.flags['false:'+fk]=plNow();P.st.falseKo++}plAudit(opId,xL('Controllo apparecchio','Anlagenprüfung'),id,q.it.n()+': '+xL('non conforme (falso allarme)','nicht konform (Fehlalarm)'));
  return {ok:false,falseAlarm:true,msg:xL('Tutto in ordine qui: guarda di nuovo i valori','Hier ist alles in Ordnung: schau dir die Werte nochmals an')}}
 if(value==='ok'&&!tr.ok&&player)FLD.flags['miss:'+fk]=plNow();      // nicht gesehen: bleibt latent und wird bewertet
 e.items[q.key]={st:value,by:opId,t:plNow(),sig:q.it.sig(id)+'#'+plMaint(id),facts:q.it.ev(id).map(f=>[f[0],f[1]])};
 const pt=plOpenTasks(id,'prep')[0];if(pt){if(!pt.assignee||pt.assignee!==opId&&pt.state==='open'){pt.assignee=opId;pt.deps=[]}pt.reservedBy=opId;pt.state='active'}
 if(jk){const same=plItems(id).filter(x=>x.it.jk&&x.it.jk(id)===jk);if(same.every(x=>plSt(id,x.key).st!=='open'))FLD.judged[jk]=same.every(x=>plSt(id,x.key).st==='ok')?'ok':'ko'}
 let msg=xL('Registrato','Erfasst');
 if(value==='ko'&&q.it.cal&&!e.restr.some(z=>z.k==='impact'&&z.key===q.key))e.restr.push({k:'impact',key:q.key,by:opId,t:plNow(),why:xL('Valutazione dell’impatto dall’ultima taratura valida in sospeso (ICH Q7 5.35)','Bewertung der Auswirkung seit der letzten gültigen Kalibrierung offen (ICH Q7 5.35)')});
 if(value==='ko'){const rk=q.it.rk?q.it.rk(id):null,dk=q.it.dk?q.it.dk(id):'insp';if(typeof dvOpen==='function')dvOpen(dk,id+': '+(tr.why||q.it.n()));if(rk)FLD.flags['req:'+rk]=1;
  msg=xL('Non conforme: apparecchio bloccato. Segnala (deviazione) e chiama chi ripara: dopo la riparazione si ricontrolla','Nicht konform: Anlage gesperrt. Abweichung melden und die zuständige Stelle rufen: nach der Behebung wird neu geprüft');plEmit('blocked',{eq:id,k:q.key,by:opId})}
 plAudit(opId,xL('Controllo apparecchio','Anlagenprüfung'),id,q.it.n()+': '+(value==='ok'?xL('conforme','konform'):xL('non conforme','nicht konform')));
 return {ok:true,msg}}

/* ---------- PL-6: abgelaufene Kalibrierung → nicht nur nachkalibrieren, sondern die Verwendung seit der letzten gültigen
   Kalibrierung bewerten (ICH Q7 5.35). Die Frage blockiert die Anlage, bis sie richtig beantwortet ist. ---------- */
const PL_IMPACT=[['Individuare le misure fatte dall’ultima taratura valida e farle valutare da QA nella deviazione (anche lotti precedenti)','Messungen seit der letzten gültigen Kalibrierung ermitteln und in der Abweichung durch QA bewerten lassen (auch frühere Chargen)'],
 ['Basta la nuova taratura: dopo è tutto a posto','Die neue Kalibrierung genügt: danach ist alles erledigt'],
 ['Scrivere a mano una nuova data sul bollino','Ein neues Datum von Hand auf die Plakette schreiben']];
function eqImpact(id,opId,choice){if(!plOn()||!EQ[id])return {ok:false,msg:'?'};const P=plP(),e=P.eqs[id],z=e.restr.find(x=>x.k==='impact');if(!z)return {ok:false,msg:xL('Nessuna valutazione in sospeso','Keine Bewertung offen')};
 if(choice!==0){P.st.impactWrong=(P.st.impactWrong||0)+1;if(opId===plantMe())FLD.flags['impact:'+id]=plNow();plAudit(opId,xL('Valutazione dell’impatto','Auswirkungsbewertung'),id,xL('risposta non sufficiente','Antwort ungenügend'));
  return {ok:false,msg:xL('Non basta: uno strumento fuori taratura può aver dato valori sbagliati da quando è scaduto','Das genügt nicht: ein Instrument ausserhalb der Kalibrierung kann seit dem Ablauf falsche Werte geliefert haben')}}
 e.restr=e.restr.filter(x=>x!==z);(P.impact=P.impact||[]).push({eq:id,key:z.key,by:opId,t:plNow()});
 if(typeof dvOpen==='function')dvOpen('cal',id+': '+xL('valutazione dell’impatto delle misure dall’ultima taratura valida','Auswirkungsbewertung der Messungen seit der letzten gültigen Kalibrierung'));
 plAudit(opId,xL('Valutazione dell’impatto','Auswirkungsbewertung'),id,xL('misure dall’ultima taratura valida a QA','Messungen seit letzter gültiger Kalibrierung an QA')+plSupTxt(opId));return {ok:true,msg:xL('Valutazione avviata con QA','Bewertung mit QA eingeleitet')}}

/* ---------- erstes Visum (Durchgeführt) ---------- */
function eqSign1(id,opId){if(!plOn()||!EQ[id])return {ok:false,msg:xL('Apparecchio sconosciuto','Unbekannte Anlage')};plRefresh(id);const P=plP(),e=P.eqs[id],L=plItems(id);
 const open=L.filter(q=>plSt(id,q.key).st==='open');if(open.length)return {ok:false,msg:xL('Ancora aperti: ','Noch offen: ')+open.map(q=>q.it.n()).join(', ')};
 const ko=L.filter(q=>plSt(id,q.key).st==='ko');if(ko.length)return {ok:false,msg:xL('Punti non conformi: prima la riparazione, poi un nuovo controllo','Nicht konforme Punkte: zuerst Behebung, dann neue Prüfung')};
 const cur=e.rec?plRec(e.rec):null;if(cur&&['awaiting-v2','verified'].includes(cur.status))return {ok:false,msg:xL('Già firmato','Bereits visiert')};
 const other=L.filter(q=>plSt(id,q.key).by!==opId);
 if(other.length&&!(cur&&cur.status==='rejected'&&cur.by===opId))return {ok:false,msg:xL('Visto solo per i controlli fatti da te: ','Visum nur für eigene Prüfungen: ')+other.map(q=>q.it.n()+' ('+opName(plSt(id,q.key).by)+')').join(', ')};
 const v2=plV2(id),rid='REC-'+String(++P.n.rec).padStart(3,'0');
 const values={};for(const q of L){const s=plSt(id,q.key);values[q.key]={recorded:s.st,by:s.by,t:s.t,facts:s.facts||[]}}
 const rec={id:rid,eq:id,tpl:EQ[id].templates[0],tpls:EQ[id].templates.slice(),by:opId,t:plNow(),values,sig1:{by:opId,t:plNow()},status:v2?'awaiting-v2':'verified',corrects:null,v2,sup:plSup(opId)};
 const prev=cur&&cur.status==='rejected'?cur:(e.lastRej?plRec(e.lastRej):null);if(prev&&prev.status==='rejected'){rec.corrects=prev.id;prev.status='superseded';prev.by2=rec.id}
 P.rec.push(rec);e.rec=rid;e.lastRej=null;
 for(const x of[...plOpenTasks(id,'prep'),...plOpenTasks(id,'correct')]){x.state='done';x.doneBy=opId;x.tDone=plNow()}
 plAudit(opId,xL('Visto (simulato): eseguito','Visum (simuliert): durchgeführt'),id,rid+(rec.corrects?' · '+xL('corregge','korrigiert')+' '+rec.corrects:'')+' · '+xL('firma simulata','simulierte Signatur')+plSupTxt(opId));
 plEmit('record',{eq:id,rec:rid,by:opId});
 if(v2){const me=plantMe(),vt=plNewTask('verify',id,rec.tpl,{rec:rid,prio:PLROUTE.indexOf(id),assignee:opId!==me&&P.scn.learn?me:null});plEmit('verify-request',{eq:id,rec:rid,by:opId,task:vt.id,assignee:vt.assignee})}
 else plAfterOk(id,rec);
 return {ok:true,recId:rid,msg:v2?xL('Visto registrato: ora serve la seconda verifica (4 occhi)','Visum erfasst: jetzt braucht es die Zweitkontrolle (Vier-Augen)'):xL('Visto registrato','Visum erfasst')}}

/* ---------- Zweitkontrolle: Evidenz ansehen, dann bestätigen oder ablehnen ---------- */
function eqInspect(rid,k,opId){const r=plRec(rid);if(!r)return {ok:false,msg:xL('Registrazione sconosciuta','Unbekannte Aufzeichnung')};if(r.status!=='awaiting-v2')return {ok:false,msg:xL('Nessuna verifica in sospeso','Keine Zweitkontrolle ausstehend')};
 if(opId===r.by)return {ok:false,msg:xL('Non si verifica la propria registrazione','Die eigene Aufzeichnung prüft man nicht selbst')};
 const q=plKey(r.eq,k);if(!q||!r.values[q.key])return {ok:false,msg:xL('Punto sconosciuto','Unbekannter Prüfpunkt')};
 const P=plP(),I=(P.insp[rid]=P.insp[rid]||{}),m=(I[opId]=I[opId]||{});const obs=q.it.ev(r.eq).map(f=>[f[0],f[1],!!f[2]]),tr=q.it.truth(r.eq);
 m[q.key]={t:plNow(),obs,ok:tr.ok,why:tr.why||null};if(FLD.seen)FLD.seen[q.it.hs(r.eq)]=plNow();
 const vt=plOpenTasks(r.eq,'verify').find(x=>x.rec===rid);if(vt&&vt.state==='open'&&(!vt.assignee||vt.assignee===opId)){vt.assignee=vt.assignee||opId;vt.reservedBy=opId;vt.state='active'}
 return {ok:true,observed:obs,recorded:r.values[q.key].recorded}}
const plMissing=(r,opId)=>{const m=(plP().insp[r.id]||{})[opId]||{};return Object.keys(r.values).filter(k=>!m[k])};
function eqVerify(rid,opId,result,disc){const r=plRec(rid),P=plP();if(!r)return {ok:false,msg:xL('Registrazione sconosciuta','Unbekannte Aufzeichnung')};
 if(r.status!=='awaiting-v2')return {ok:false,msg:xL('Nessuna verifica in sospeso','Keine Zweitkontrolle ausstehend')};
 if(opId===r.by){P.st.selfBlocked++;plAudit(opId,xL('Autocontrollo come seconda verifica respinto','Selbstkontrolle als Zweitkontrolle abgelehnt'),r.eq,rid);return {ok:false,self:true,msg:xL('Registrazione propria: serve la seconda verifica di un’altra persona','Eigene Aufzeichnung: Zweitkontrolle durch eine andere Person nötig')}}
 if(!opQual(opId,'verify'))return {ok:false,msg:opName(opId)+': '+xL('non qualificato per la verifica','nicht für die Zweitkontrolle qualifiziert')};
 const miss=plMissing(r,opId);if(miss.length){P.st.blindBlocked++;plAudit(opId,xL('Visto alla cieca rifiutato','Blindes Visum verweigert'),r.eq,rid);
  return {ok:false,blind:true,missing:miss,msg:xL('Niente visto alla cieca: guarda prima ','Kein blindes Visum: zuerst ansehen: ')+miss.map(k=>plKey(r.eq,k).it.n()).join(', ')}}
 if(!['confirmed','rejected'].includes(result))return {ok:false,msg:xL('Conferma o respingi','Bestätigen oder ablehnen')};
 const I=P.insp[rid][opId],D=[];
 if(result==='rejected'){for(const d of disc||[]){const q=plKey(r.eq,d.k);if(!q||!r.values[q.key])continue;const o=I[q.key];D.push({k:q.key,recorded:r.values[q.key].recorded,observed:o.ok?'ok':'ko',obs:o.obs.filter(f=>f[2]).map(f=>f[0]+': '+f[1]).join('; '),note:String(d.note||'').trim()})}
  if(!D.length)return {ok:false,msg:xL('Indica almeno un punto con la discrepanza','Mindestens einen Punkt mit Abweichung angeben')};if(D.some(d=>d.note.length<3))return {ok:false,msg:xL('Descrivi la discrepanza','Abweichung beschreiben')}}
 const bad=Object.keys(r.values).filter(k=>r.values[k].recorded==='ok'&&I[k]&&!I[k].ok),me=plantMe();
 if(result==='confirmed'){if(bad.length){P.st.vConfirmMiss++;if(opId===me)FLD.flags['vmiss:'+rid]=plNow()}else P.st.vConfirmOk++}
 else{if(D.some(d=>bad.includes(d.k)))P.st.vRejectOk++;else{P.st.vRejectFalse++;if(opId===me)FLD.flags['vfalse:'+rid]=plNow()}}
 if(opId===me)P.st.playerVer++;
 const vid='VER-'+String(++P.n.ver).padStart(3,'0'),V={id:vid,rec:rid,by:opId,t:plNow(),inspected:Object.keys(I),result,discrepancies:D,sig2:{by:opId,t:plNow()},sup:plSup(opId)};P.ver.push(V);
 for(const x of plOpenTasks(r.eq,'verify'))if(x.rec===rid){x.state='done';x.doneBy=opId;x.tDone=plNow()}
 plAudit(opId,result==='confirmed'?xL('Visto (simulato): verificato','Visum (simuliert): geprüft'):xL('Seconda verifica respinta','Zweitkontrolle abgelehnt'),r.eq,rid+' · '+vid+(D.length?' · '+D.map(d=>d.k.split('.')[1]+': '+d.note).join('; '):'')+' · '+xL('firma simulata','simulierte Signatur'));
 if(result==='confirmed'){r.status='verified';r.ver=vid;P.demo[r.by]=P.demo[r.by]||{};for(const tp of r.tpls)P.demo[r.by][tp]=true;
  plEmit('verified',{eq:r.eq,rec:rid,ver:vid,by:opId});plAssign();plAfterOk(r.eq,r);return {ok:true,verId:vid,msg:xL('Verifica confermata','Zweitkontrolle bestätigt')}}
 r.status='rejected';r.ver=vid;const e=P.eqs[r.eq];e.lastRej=rid;
 for(const d of D)e.items[d.k]={st:'open',t:plNow(),why:xL('respinto in verifica: ','in der Zweitkontrolle abgelehnt: ')+d.note,prev:{st:r.values[d.k].recorded,by:r.values[d.k].by,t:r.values[d.k].t}};
 plNewTask('correct',r.eq,r.tpl,{rec:rid,assignee:r.by,prio:PLROUTE.indexOf(r.eq)});
 plEmit('rejected',{eq:r.eq,rec:rid,ver:vid,by:opId,disc:D});plEmit('blocked',{eq:r.eq,rec:rid});
 return {ok:true,verId:vid,msg:xL('Respinta: apparecchio bloccato finché '+opName(r.by)+' corregge','Abgelehnt: Anlage gesperrt, bis '+opName(r.by)+' korrigiert')}}
function plAfterOk(id,r){if(plStatus(id)!=='ready')return;if(!plOpenTasks(id,'commission').length)plNewTask('commission',id,r.tpl,{assignee:plantMe(),prio:PLROUTE.indexOf(id)});plEmit('ready',{eq:id,rec:r.id})}

/* ---------- Inbetriebnahme (Begriff des Kunden: «Inbetriebnahme für Charge SIM-0001»): Statusschild → IN GEBRAUCH, nur wenn bereit ---------- */
function eqCommission(id,opId){if(!plOn()||!EQ[id])return {ok:false,msg:xL('Apparecchio sconosciuto','Unbekannte Anlage')};plRefresh(id);const st=plStatus(id);
 if(st!=='ready'){const b=plBlockers(id);return {ok:false,msg:xL('Messa in uso non possibile: ','Inbetriebnahme nicht möglich: ')+(b[0]||st)}}
 const e=plP().eqs[id];e.com={by:opId,t:plNow(),rec:e.rec};
 if(typeof tagSet==='function'&&typeof F!=='undefined'&&F.sig){const o=F.sig.op;F.sig.op=opId;try{tagSet(id,'U')}finally{F.sig.op=o}}else FLD.tag[id]='U';
 for(const x of plOpenTasks(id,'commission')){x.state='done';x.doneBy=opId;x.tDone=plNow()}
 plAudit(opId,xL('Messa in uso per il lotto SIM-0001','Inbetriebnahme für Charge SIM-0001'),id,(e.rec||'')+' · '+xL('cartellino IN USO','Statusschild IN GEBRAUCH'));plEmit('commissioned',{eq:id,by:opId});
 return {ok:true,msg:id+': '+xL('in uso','in Gebrauch')}}

/* ---------- Aufgabenbrett ---------- */
function taskBoard(f){const L=plOn()?plP().task:[];if(!f)return L.slice();if(typeof f==='function')return L.filter(f);return L.filter(x=>Object.keys(f).every(k=>Array.isArray(f[k])?f[k].includes(x[k]):x[k]===f[k]))}
const plDepsOk=x=>x.deps.every(d=>{const y=plTask(d);if(!y)return true;const r=plP().rec.find(q=>q.eq===y.eq&&q.status==='verified');return y.state==='done'&&!!r})
function taskReserve(tid,opId){const x=plTask(tid);if(!x)return {ok:false,msg:'?'};if(!['open','reserved'].includes(x.state))return {ok:false,msg:xL('Compito non disponibile','Aufgabe nicht verfügbar')};
 if(x.reservedBy&&x.reservedBy!==opId)return {ok:false,msg:xL('Già preso da ','Bereits übernommen von ')+opName(x.reservedBy)};if(x.assignee&&x.assignee!==opId)return {ok:false,msg:xL('Assegnato a ','Zugeteilt an ')+opName(x.assignee)};
 const need=x.kind==='verify'?'verify':TPL[x.tpl].qual;if(!opQual(opId,need))return {ok:false,msg:opName(opId)+': '+xL('non qualificato','nicht qualifiziert')};
 if(x.kind==='verify'){const r=plRec(x.rec);if(r&&r.by===opId)return {ok:false,msg:xL('Non si verifica la propria registrazione','Die eigene Aufzeichnung prüft man nicht selbst')}}
 if(!plDepsOk(x))return {ok:false,msg:xL('Prima serve la competenza dimostrata','Zuerst ist die nachgewiesene Kompetenz nötig')};
 x.reservedBy=opId;x.assignee=x.assignee||opId;x.state='reserved';x.tRes=plNow();return {ok:true}}
function taskRelease(tid,opId){const x=plTask(tid);if(!x||x.reservedBy!==opId)return {ok:false};x.reservedBy=null;if(x.state==='reserved'||x.state==='active')x.state='open';return {ok:true}}
function taskDone(tid,opId){const x=plTask(tid);if(!x)return {ok:false};if(x.state==='done')return {ok:true};
 const r=x.rec?plRec(x.rec):null,done=x.kind==='prep'?!!plP().eqs[x.eq].rec:x.kind==='verify'?!!r&&r.status!=='awaiting-v2':x.kind==='commission'?!!plP().eqs[x.eq].com:x.kind==='correct'?!!r&&r.status==='superseded':true;
 if(!done)return {ok:false,msg:xL('Il lavoro non risulta fatto','Die Arbeit ist nicht erledigt')};x.state='done';x.doneBy=opId;x.tDone=plNow();return {ok:true}}

/* ---------- was der Spieler an einer Anlage jetzt tun kann (Führung, Panel) ---------- */
function plantNext(id,opId){if(!plOn()||!EQ[id])return null;opId=opId||plantMe();plRefresh(id);const P=plP(),e=P.eqs[id],st=plStatus(id),r=e.rec?plRec(e.rec):null;
 if(st==='in-use')return {act:'done'};if(st==='to-clean')return {act:'blocked',why:plBlockers(id)[0]};
 if(st==='ready')return {act:'commission'};
 if(r&&r.status==='awaiting-v2'){if(r.by===opId){const vt=plOpenTasks(id,'verify').find(x=>x.rec===r.id);return {act:'wait',who:vt&&(vt.reservedBy||vt.assignee)||null,why:'v2'}}
  const vt=plOpenTasks(id,'verify').find(x=>x.rec===r.id);if(vt&&vt.reservedBy&&vt.reservedBy!==opId)return {act:'wait',who:vt.reservedBy,why:'v2-other'};return {act:'verify',rec:r.id,who:r.by}}
 const ko=plItems(id).some(q=>plSt(id,q.key).st==='ko');if(!ko&&e.restr.length&&e.restr.every(z=>z.k==='impact'))return {act:'impact',why:e.restr[0].why};if(ko||e.restr.length)return {act:'blocked',why:plBlockers(id)[0]};
 if(r&&r.status==='rejected'){if(r.by===opId)return {act:'correct',rec:r.id};return {act:'wait',who:r.by,why:'correct'}}
 const pt=plOpenTasks(id,'prep')[0];if(pt){if(pt.assignee&&pt.assignee!==opId)return {act:'wait',who:pt.assignee,why:'prep'};if(!pt.assignee&&pt.deps.length)return {act:'wait',who:null,why:'after-demo',dep:plTask(pt.deps[0])&&plTask(pt.deps[0]).eq}}
 if(plItems(id).every(q=>plSt(id,q.key).st==='ok'))return {act:'sign'};return {act:'prep'}}

/* ---------- Takt: Ablauf prüfen, Ersatz-Kollegen (nur ohne crew.js) ---------- */
function plantTick(dt){if(!plOn())return;for(const id of PLROUTE)plRefresh(id);const P=plP();if(P.crew)return;plFallback()}
function plFallback(){const P=plP(),now=plNow(),me=plantMe(),fb=P.fb;
 for(const x of P.task){if(['done','cancelled'].includes(x.state))continue;const k=x.id;
  if(x.kind==='prep'&&x.assignee&&x.assignee!==me&&OPS[x.assignee]){fb[k]=fb[k]??now;if(now-fb[k]<P.scn.fbPrep)continue;const op=x.assignee;let bad=false;
   for(const q of plItems(x.eq)){if(plSt(x.eq,q.key).st!=='open')continue;const tr=q.it.truth(x.eq);const r=eqCheck(x.eq,q.key,op,tr.ok?'ok':'ko');if(!tr.ok)bad=true;if(!r.ok&&!r.repeat){bad=true;break}}
   if(P.eqs[x.eq].restr.some(z=>z.k==='impact'))eqImpact(x.eq,op,0);
   if(!bad&&eqSign1(x.eq,op).ok)P.st.npcPrep++;else fb[k]=now+30}
  else if(x.kind==='verify'&&!x.assignee&&!x.reservedBy){fb[k]=fb[k]??now;if(now-fb[k]<P.scn.fbVer)continue;const r=plRec(x.rec);if(!r)continue;
   const op=plNpcFor(['verify'],[r.by]);if(!op)continue;taskReserve(x.id,op);for(const kk of Object.keys(r.values))eqInspect(r.id,kk,op);
   const I=P.insp[r.id][op],D=Object.keys(r.values).filter(kk=>r.values[kk].recorded==='ok'&&!I[kk].ok).map(kk=>({k:kk,note:I[kk].why||xL('diverso da quanto registrato','anders als erfasst')}));
   eqVerify(r.id,op,D.length?'rejected':'confirmed',D);P.st.npcVer++}
  else if(x.kind==='correct'&&x.assignee&&x.assignee!==me&&OPS[x.assignee]){fb[k]=fb[k]??now;if(now-fb[k]<P.scn.fbVer)continue;const op=x.assignee;
   for(const q of plItems(x.eq))if(plSt(x.eq,q.key).st==='open'){const tr=q.it.truth(x.eq);eqCheck(x.eq,q.key,op,tr.ok?'ok':'ko')}eqSign1(x.eq,op)}}}

/* ---------- Vorschicht: Anlagen schon geprüft, verifiziert und in Gebrauch (Missionen, die nach A2 beginnen) ---------- */
/* ids (optional): only these units, each prepared by a qualified colleague (plNpcFor) and verified by a different person
   (owner 2026-12-03: colleagues certify part of the plant before the shift, the learner prepares a few units himself) */
function plantPrevShift(by0,ver0,ids){if(!plOn())return;const P=plP();const list=ids||PLROUTE;
 for(const id of list){if(!P.eqs[id])continue;const quals=EQ[id].templates.map(tp=>TPL[tp].qual),by=by0||plNpcFor(quals)||'OP4',ver=ver0&&ver0!==by?ver0:(by==='OP5'?'SL1':'OP5');const e=P.eqs[id],values={};for(const q of plItems(id)){e.items[q.key]={st:'ok',by,t:0,sig:q.it.sig(id)+'#'+plMaint(id),facts:[]};values[q.key]={recorded:'ok',by,t:0,facts:[]}}
  const rid='REC-'+String(++P.n.rec).padStart(3,'0'),vid='VER-'+String(++P.n.ver).padStart(3,'0');
  P.rec.push({id:rid,eq:id,tpl:EQ[id].templates[0],tpls:EQ[id].templates.slice(),by,t:0,values,sig1:{by,t:0},status:'verified',corrects:null,v2:plV2(id),ver:vid});
  P.ver.push({id:vid,rec:rid,by:ver,t:0,inspected:Object.keys(values),result:'confirmed',discrepancies:[],sig2:{by:ver,t:0}});e.rec=rid;e.com={by,t:0,rec:rid};FLD.tag[id]='U';
  for(const x of P.task)if(x.eq===id&&!['done','cancelled'].includes(x.state)){x.state='done';x.doneBy=by}}}
/* units the learner prepares himself in guided / practice missions: the weighing booth (first step of the route), one stirred
   reactor (the reactor template) and the hydrogenation (assessed content, never delegated). Everything else is certified by
   colleagues before the shift; R2 / R3 are prepared live by colleagues once the learner has shown the reactor template on R1
   (plAssign 'after-demo', sim/crew.js). The exam keeps full responsibility for the whole plant (scn.assess = all templates). */
const PL_OWN=['WB1','R1','HY1'],PL_LIVE=['R2','R3'];
const plantPreCert=()=>{if(!plOn()||plP().scn.mode==='exam')return [];const clean=id=>plItems(id).every(q=>{try{return q.it.truth(id).ok}catch(e){return false}}),ids=PLROUTE.filter(id=>!PL_OWN.includes(id)&&!PL_LIVE.includes(id)&&clean(id));   /* a unit with a scenario defect stays with the learner: nobody certifies what is wrong */plantPrevShift(null,null,ids);plAssign();return ids};

/* ---------- Ausrüstungsliste im Batch Record (Zeile A2) ---------- */
function plantRow(){return PLROUTE.map(id=>{const P=plP(),e=P&&P.eqs[id],r=e&&e.rec?plRec(e.rec):null,vr=r&&r.ver?P.ver.find(v=>v.id===r.ver):null;
 return {id,fl:EQ[id].fl,status:plOn()?plStatus(id):'unknown',done:r?{by:r.by,t:r.sig1.t,rec:r.id}:null,ver:vr&&r.status!=='rejected'?{by:vr.by,t:vr.t,res:vr.result}:r&&r.status==='rejected'&&vr?{by:vr.by,t:vr.t,res:'rejected'}:null,com:e?e.com:null}})}
const plantAllInUse=()=>plOn()&&PLROUTE.every(id=>plantInUse(id));

/* ---------- Führung: eine Zeile «Ausrüstungsliste» statt Kategorien (Line Clearance, Kalibrierung, Sicherheit) ---------- */
function plGuideText(id){const n=plantNext(id)||{},fl=plT(FLOORN[EQ[id].fl]),w=n.who?opName(n.who):xL('un collega','ein Kollege');
 const A={prep:['controlla l’apparecchio: tutti i punti in una sola visita','Anlage prüfen: alle Prüfpunkte in einem Besuch'],sign:['metti il visto simulato (eseguito)','Visum (simuliert) setzen: durchgeführt'],
  verify:['seconda verifica della registrazione di '+w,'Zweitkontrolle der Aufzeichnung von '+w],correct:['correzione: ricontrolla i punti respinti','Korrektur: abgelehnte Punkte neu prüfen'],
  commission:['messa in uso per il lotto SIM-0001 (cartellino IN USO)','Inbetriebnahme für Charge SIM-0001 (Statusschild IN GEBRAUCH)'],done:['in uso','in Gebrauch'],impact:['valuta l’impatto dello strumento scaduto','Auswirkung des abgelaufenen Instruments bewerten'],blocked:(()=>{const r=plRecovery(id);return r.need.length?['richiedi l’intervento dal pannello','Behebung über das Anlagen-Panel anfordern']:r.pending?['compila la deviazione e invia a QA','Abweichung ausfüllen und an QA senden']:r.waiting.length?['intervento richiesto: attendi la notifica','Behebung angefordert: Abschlussmeldung abwarten']:['bloccato: '+(n.why||''),'gesperrt: '+(n.why||'')]})(),
  wait:n.why==='v2'||n.why==='v2-other'?['seconda verifica di '+w+' in corso','Zweitkontrolle durch '+w+' läuft']:n.why==='after-demo'?['lo controllano i colleghi dopo la tua dimostrazione a '+n.dep,'prüfen Kollegen nach deinem Nachweis an '+n.dep]:n.why==='correct'?['correzione di '+w+' in corso','Korrektur durch '+w+' läuft']:['lo controlla '+w,w+' prüft die Anlage']};
 const a=A[n.act]||A.prep;return id+' · '+fl+': '+xL(a[0],a[1])}
/* Derive recovery from recorded requests and deviations, not from transient toasts. */
function plRecovery(id){const flags=FLD.flags||{},fix=FLD.fix||{},keys=new Set(Object.keys(flags).filter(k=>k.startsWith('req:')&&k.endsWith('@'+id)).map(k=>k.slice(4)));
 for(const q of plItems(id))if(plSt(id,q.key).st==='ko'&&q.it.rk){const k=q.it.rk(id);if(k&&flags['req:'+k])keys.add(k)}
 const all=[...keys],need=all.filter(k=>!fix[k]),waiting=all.filter(k=>fix[k]&&fix[k].st!=='done'),devs=typeof DV!=='undefined'?DV.filter(d=>String(d.msg).startsWith(id+':')):[],pending=devs.find(d=>d.st==='aperta');
 return {need,waiting,pending,documented:devs.length>0&&!pending}}
const plActionable=id=>{const n=plantNext(id);if(!n)return false;if(n.act==='blocked'){const r=plRecovery(id);return !!(r.need.length||r.pending||!r.waiting.length)}return ['prep','sign','verify','correct','commission','impact'].includes(n.act)};
/* Waiting is not a physical task. Both HUD and waypoint use this predicate. */
function plGuideWaiting(id){const n=plantNext(id);return !!n&&(n.act==='wait'||n.act==='blocked'&&!plActionable(id))}
{const s=ST.find(x=>x.id==='A2');if(s){s.req=PLROUTE.map(id=>{const it=id+': pronto e in uso',de=id+': bereit und in Gebrauch';if(typeof DE!=='undefined'&&DE[it]==null)DE[it]=de;return [it,()=>!FLD.on||!plOn()||plantInUse(id)]})}}
FTASK.A2={pre:PLROUTE.map(id=>({get it(){return plOn()?plGuideText(id):id},ok:()=>!plOn()||plantInUse(id),hs:'tag:'+id,fld:1}))};
/* ---------- Route (Wunsch des Owners, P0): alles, was im aktuellen Stock nötig ist, zuerst erledigen; kein Auf und Ab.
   · Unter den nächsten unabhängigen Vor-Ort-Aufgaben einer Zeile (Folge von «fld»-Punkten, nicht die Sicherheitspunkte «live»,
     nicht Prozessschritte) zuerst die im aktuellen Stock, dort die nächstgelegene; dann der nächste Stock.
   · A2 (Ausrüstungsliste): nur Anlagen, an denen man JETZT etwas tun kann. Wartet die eigene Aufzeichnung auf die Zweitkontrolle
     oder prüfen Kollegen gerade eine Anlage IN DIESEM Stock, bleibt man im Stock (warten statt hoch und wieder runter).
   · Ein Stockwechsel bekommt einen Grund in der Anzeige (guideState unten). ---------- */
const plHsOf=q=>{const a=q&&q.a||'';if(!a.startsWith('hs:')||a.startsWith('hs:tab:'))return null;return typeof HSI!=='undefined'&&HSI?HSI[a.slice(3)]||null:null};
const plPlFl=()=>typeof PL!=='undefined'&&PL&&PL.fl!=null?PL.fl:0;
const plDist=h=>{if(!h)return 1e6;const fl=plPlFl();let d=Math.abs((h.fl||0)-fl)*1000;if(h.fl===fl&&h.x!=null&&PL.x!=null){const q=typeof hsPos==='function'?hsPos(h):h;d+=Math.hypot(q.x-PL.x,q.z-PL.z)}return d};
{const gfp=guideFloorPick;guideFloorPick=function(s,L,cur){if(!s||cur<0||typeof HSI==='undefined')return gfp(s,L,cur);
  if(s.id==='A2'&&plOn()){const fl=plPlFl(),me=plantMe(),idx=id=>L.findIndex((q,i)=>!s.gdn[i]&&q.a==='hs:tag:'+id);
   for(const id of PLROUTE){const n=plantNext(id,me);if(n&&n.act==='wait'&&n.why==='v2'&&idx(id)>=0)return idx(id)}
   const focus=FLD.crew&&FLD.crew.focus;if(focus&&Array.isArray(focus.eqs)){for(const id of focus.eqs){if(EQ[id]&&idx(id)>=0&&plActionable(id))return idx(id)}}
   let best=-1,bd=1e12,stay=-1;
   L.forEach((q,i)=>{if(s.gdn[i]||!q.a||!q.a.startsWith('hs:tag:'))return;const id=q.a.slice(7);if(!EQ[id])return;
    if(!plActionable(id)){if(EQ[id].fl===fl&&stay<0){const n=plantNext(id,me);if(n&&n.act==='wait')stay=i}return}
    const d=plDist(plHsOf(q)||{fl:EQ[id].fl});if(d<bd){bd=d;best=i}});
   if(best>=0&&plDist(plHsOf(L[best])||{fl:EQ[L[best].a.slice(7)].fl})<1000)return best;   // etwas zu tun im aktuellen Stock
   if(stay>=0)return stay;return best>=0?best:cur}
  const free=q=>q&&q.fld&&!q.live;if(!free(L[cur]))return cur;let best=cur,bd=plDist(plHsOf(L[cur]));
  for(let i=cur+1;i<L.length&&free(L[i]);i++){if(s.gdn[i])continue;const d=plDist(plHsOf(L[i]));if(d<bd){bd=d;best=i}}
  return best}}
/* Grund eines Stockwechsels: erscheint vor dem Ziel («Weiter im 3. OG: CS1 und CS2 warten auf das gewogene Material») */
const PL_FLWHY={B1:['le materie prime sono in magazzino','die Rohstoffe liegen im Lager'],B3:['si pesa nella cabina WB1','gewogen wird in der Wägekabine WB1'],B5:['il fusto è alla stazione fusti','das Fass steht an der Fassstation'],
 B6:['CS1 e CS2 aspettano il materiale pesato','CS1 und CS2 warten auf das gewogene Material'],A2:['qui non resta niente dell’elenco attrezzatura','hier ist auf der Ausrüstungsliste nichts mehr offen'],
 IDR3:['CS1 aspetta il carico','CS1 wartet auf die Beschickung'],E3:['CS2 aspetta il carico','CS2 wartet auf die Beschickung'],J5:['gli apparecchi usati vanno messi DA PULIRE','die benutzten Anlagen sind auf ZU REINIGEN zu setzen']};
function plFloorWhy(s,q){if(s.id==='A2'&&q?.a?.startsWith('hs:tag:')&&plGuideWaiting(q.a.slice(7)))return null;const h=plHsOf(q),fl=plPlFl();if(!h||h.fl===fl)return null;const w=PL_FLWHY[s.id]||['qui non resta niente da fare per questa riga','hier ist für diese Zeile nichts mehr zu tun'];
 const fn=f=>plT(FLOORN[f]);return [`Avanti al ${fn(h.fl)}: ${w[0]}`,`Weiter im ${fn(h.fl)}: ${w[1]}`]}
{const gs0=guideState;guideState=function(s){const g=gs0(s);if(g.cur<0)return g;const q=g.L[g.cur],w=plFloorWhy(s,q);if(!w)return g;
  const it=q.it,de=q.de,o=Object.assign(Object.create(Object.getPrototypeOf(q)),q,{it:w[0]+' · '+it,de:w[1]+' · '+de,floorWhy:w});const L=g.L.slice();L[g.cur]=o;return {L,cur:g.cur}}}
/* Batch-Record-Dokument: Zeile A2 zeigt je Anlage Durchgeführt / Geprüft (Kürzel), nicht Messwerte von R1 */
{const rv0=recVals;recVals=function(s){if(s&&s.id==='A2'&&plOn())return plantRow().map(r=>[r.id,(r.done?opInfo(r.done.by).initials:'–')+' / '+(r.ver?(r.ver.res==='rejected'?'✗':'')+opInfo(r.ver.by).initials:'–')]);return rv0(s)}}
/* Anschluss an das Feld: Start, Takt */
{const fs0=fieldStart;fieldStart=function(){fs0();plantInit({mode:typeof MODE!=='undefined'?MODE:'guided',qualified:typeof plantQualified==='function'&&!!plantQualified()})}}
{const ft0=fieldTick;fieldTick=function(dt,rdt){ft0(dt,rdt);if(FLD.on)plantTick(dt)}}

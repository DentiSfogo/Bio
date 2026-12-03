/* ================= CREW: Kolleginnen und Kollegen im Betrieb (sim/crew.js) =================
   Simulierte Personen mit Rolle, Qualifikation, Ort, Auftrag und Verfügbarkeit. Alles hier ist eine Trainings-Simulation:
   fiktive Namen, simulierte Visa (Initialen + Zeit), keine Part-11/Annex-11-Signaturen, keine betrieblichen Daten.
   Prinzip: deterministische Zustandsmaschine pro Person, gemeinsame Aufgabentafel mit Reservierung.
   - Eine Aufgabe hat höchstens eine Person; ohne Qualifikation keine Zuteilung; an einer Anlage arbeitet nur eine Person.
   - Arbeit verändert den Zustand erst, wenn die Person vor Ort ist und die Arbeitszeit (Simulationsminuten) abgelaufen ist.
   - Vier-Augen: wer prüft, hat die Arbeit nicht selbst gemacht; geprüft wird Erfasstes gegen das, was an der Anlage zu sehen ist.
   - Kolleginnen und Kollegen umgehen nie Sicherheit oder Qualität: ein Befund wird gemeldet, nicht überschrieben.
   Anlagen-API (§5 docs/ARCH_PRODUCTION.md): ist sim/plant.js geladen (eqView/eqCheck/taskBoard …), wird sie benutzt;
   sonst arbeitet ein kleiner Ersatz (Shim, unten) mit den Rührkesseln HY1, R1, R2, R3.
   Zustand: FLD.crew (wird mit dem Spielstand gespeichert und geladen). */

const CREW_P='P';      // der Spieler im Dienstplan; seine Sigle ist F.sig.op
const CREW_OPS={
 NK:{id:'NK',name:'Nina Keller',initials:'NK',role:'operator',quals:['prep-reac','prep-hydro','verify','br-verify'],npc:'op2',home:{x:-9.2,z:7.2,fl:0},off:-.75},
 LB:{id:'LB',name:'Luca Brunner',initials:'LB',role:'operator',quals:['prep-reac','verify','br-verify'],npc:'op3',home:{x:12.4,z:6.6,fl:0},off:.75,
  suit:0x2b5d46,wear:{top:0x2b5d46,helm:0xf2c200,glasses:1,gloves:0x4a5560,det:1,badge:0x2f5d8a,skin:0xe8c9b0,hair:0x3b2a1e,h:1.0}},
 TG:{id:'TG',name:'Thomas Graf',initials:'TG',role:'shift-lead',quals:['verify','br-verify','commission','escalation'],npc:'sl',home:{x:6.6,z:10.9,fl:0},off:1.5,
  suit:0x39424d,wear:{top:0x39424d,helm:0xffffff,glasses:1,gloves:0x4a5560,det:1,badge:0xc4372b,skin:0xf0d6c2,hair:0x8a8a86,h:1.01}}};
const CREW_IDS=['NK','LB','TG'];
const crewRole=r=>r==='shift-lead'?xL('Capoturno','Schichtleiter'):r==='qa'?'QA':xL('Operatore','Operator/in');

/* ---------- Prüfvorlagen der Rührkessel (Shim; sim/plant.js ersetzt sie durch TPL) ----------
   Gleichwertigkeit steht in Daten: HY1 hat zusätzlich «hydro» und ist darum nicht gleichwertig. Werte sind simuliert. */
const CREW_TPL={'reac-std':{qual:'prep-reac',v2:true,items:[{k:'ident',min:1.5},{k:'clean',min:2},{k:'cal',min:2},{k:'psv',min:2.5},{k:'gnd',min:1.5},{k:'seal',min:2}]},
 hydro:{qual:'prep-hydro',v2:true,items:[{k:'h2det',min:2.5},{k:'inert',min:2}]}};
const CREW_EQT={HY1:['reac-std','hydro'],R1:['reac-std'],R2:['reac-std'],R3:['reac-std']};
const CREW_INS={HY1:'TIC-1001',R1:'TIC-1101',R2:'TIC-1201',R3:'TIC-1301'};
function crewItemName(k){switch(k){case 'ident':return xL('Identificazione dell’apparecchio','Identifikation der Anlage');case 'clean':return xL('Stato di pulizia e validità','Reinigungsstatus und Gültigkeit');
 case 'cal':return xL('Taratura della sonda di temperatura','Kalibrierung Temperaturfühler');case 'psv':return xL('Disco di rottura e valvola di sicurezza','Berstscheibe und Sicherheitsventil');
 case 'gnd':return xL('Messa a terra','Erdung');case 'seal':return xL('Tenuta dell’agitatore (thermosiphon)','Rührwerksdichtung (Thermosiphon)');
 case 'h2det':return xL('Rilevatori di idrogeno','Wasserstoff-Detektoren');case 'inert':return xL('Pronto per l’inertizzazione','Inertisierung bereit')}return k}
/* geplanter Fehler einer Kollegin / eines Kollegen (einer pro Schicht): wird beim ersten Erfassen dieses Punktes gemacht */
const CREW_ERRS=[{id:'E1',eq:'R3',k:'cal',kind:'wrongId'},{id:'E2',eq:'R2',k:'clean',kind:'wrongValue'}];
/* Verfügbarkeit: Ereignisse, nicht Uhrzeit (deterministisch): weggerufen nach dem 3. erfassten Punkt an R3; Znüni um 09:00 */
const CREW_AV=[{op:'LB',on:{eq:'R3',items:3},dur:20,why:'away'},{op:'NK',on:{clock:540},dur:15,why:'pause'}];

/* ---------- Beobachtung an der Anlage: kanonischer, sprachneutraler Wert ---------- */
function crewObserve(eq,k){
 if(crewPlant()&&typeof eqObserve==='function'){try{const v=eqObserve(eq,k);if(v!=null)return String(v)}catch(e){}}
 const i=(FLD.tagInfo||{})[eq]||{},an=x=>typeof anomOn==='function'&&anomOn(x);
 switch(k){case 'ident':return eq;case 'clean':return ((FLD.tag||{})[eq]||'P')+'|'+(i.valid||'');case 'cal':return (CREW_INS[eq]||'TIC')+'|'+(an('cal:'+eq)?'30.11.2026':'31.03.2027');
  case 'psv':return eq==='HY1'&&an('saf:psv')?'ko':'ok';case 'gnd':return 'ok';
  case 'seal':return String(eq==='R1'&&E.R1&&E.R1.sealL!=null?Math.round(E.R1.sealL):eq==='HY1'&&an('saf:seal')?22:70);
  case 'h2det':return an('saf:h2det')?'fault':'ok';case 'inert':return an('util')&&FLD.anom.util==='n2'?'3,1':'6,2'}
 return ''}
/* sieht der Wert für sich genommen konform aus? (so entscheidet die Person, ob sie «ok» erfasst) */
function crewValOk(k,c){c=String(c==null?'':c);const p=c.split('|');switch(k){
 case 'clean':return p[0]!=='D'&&dnum(p[1])>=dnum(TODAY);case 'cal':return dnum(p[1])>=dnum(TODAY);case 'seal':return +c>=40;
 case 'inert':return parseFloat(c.replace(',','.'))>=5;case 'ident':return c.length>0;case 'h2det':return c==='ok'}return c==='ok'}
function crewValTxt(k,c){c=String(c==null?'—':c);const p=c.split('|');switch(k){
 case 'ident':return p[0]+((typeof E!=='undefined'&&E[p[0]])?' · '+t(E[p[0]].name):'');
 case 'clean':return (p[0]==='D'?xL('DA PULIRE','ZU REINIGEN'):p[0]==='U'?xL('IN USO','IN GEBRAUCH'):xL('PULITO','SAUBER'))+' · '+xL('valido fino','gültig bis')+' '+(p[1]||'—');
 case 'cal':return p[0]+' · '+xL('bollino valido fino','Kalibrierung gültig bis')+' '+(p[1]||'—');
 case 'psv':return c==='ok'?xL('disco integro, valvola piombata','Berstscheibe intakt, PSV plombiert'):xL('disco di rottura intervenuto','Berstscheibe angesprochen');
 case 'gnd':return xL('cavo collegato, morsetto serrato','Kabel verbunden, Klemme fest');
 case 'seal':return 'Thermosiphon '+c+' % · min. 40 %';
 case 'h2det':return c==='ok'?xL('rilevatori H₂ in servizio','H₂-Detektoren in Betrieb'):xL('AT-1020 in guasto','AT-1020 in Störung');
 case 'inert':return xL('azoto di rete','Stickstoff')+' '+c+' barg · min. 5,0'}return c}
/* der geplante Fehler: falsche Geräte-ID (Messstelle der Nachbaranlage), falscher Wert (Datum verschoben) */
function crewCorrupt(c,kind){c=String(c);
 if(kind==='wrongId'){const m=c.match(/([A-Z]+-)(\d)(\d)(\d+)/);if(m)return c.replace(m[0],m[1]+m[2]+((+m[3]+9)%10)+m[4])}
 if(/\d{2}\.\d{2}\.\d{4}/.test(c))return c.replace(/(\d{2})(\.\d{2}\.\d{4})/,(x,d,r)=>String(((+d+9)%28)+1).padStart(2,'0')+r);
 if(/^\d+$/.test(c))return String(+c+15);return c+'*'}

/* ---------- Zustand ---------- */
const CREW_RT={bound:null,hooked:false,ui:null,uiT:0,hs:{},on:{}};
function crewFresh(o){o=o||{};const ops={};for(const id of CREW_IDS){const h=CREW_OPS[id].home;ops[id]={id,st:'idle',mv:0,x:h.x,z:h.z,fl:h.fl,task:null,left:0,eta:0,until:null,why:null,items:{},pre:null,dest:null,arr:0}}
 return {v:1,t0:SIM.t,ops,tasks:[],msgs:[],n:0,sh:{eqs:{},rec:[],ver:[],insp:{}},v2wait:[],err:o.err===null?null:Object.assign({applied:false},CREW_ERRS.find(e=>e.id===(o.err||'E1'))||CREW_ERRS[0]),
  av:CREW_AV.map(a=>Object.assign({done:false},a)),score:{col:0,rows:0,rowsRej:0,v2:0,v2ok:0,caught:0,missed:0,falseRej:0,blind:0,later:0,esc:0,blockMin:0,blockAt:{}},log:[],scen:o.scen||null}}
const crewS=()=>FLD.crew;
const crewNow=()=>SIM.t;
const crewOn=()=>!!FLD.on&&!!FLD.crew;
const crewOp=id=>FLD.crew.ops[id];
function crewName(id){if(id===CREW_P)return (typeof GM!=='undefined'&&GM.name)||F.sig.op||'OP1';const o=CREW_OPS[id];return o?o.name+' ('+o.initials+')':String(id)}
const crewInit=id=>id===CREW_P?(F.sig.op||'OP1'):(CREW_OPS[id]||{initials:id}).initials;
function crewNote(txt){const S=crewS();S.log.push({t:crewNow(),txt});if(S.log.length>80)S.log.shift()}

/* ---------- Anlagen-API: sim/plant.js wenn vorhanden, sonst Shim ---------- */
function crewPlant(){return typeof eqView==='function'&&typeof eqCheck==='function'&&typeof taskBoard==='function'&&typeof taskReserve==='function'}
const crewPid=id=>id===CREW_P?(F.sig.op||'OP1'):id;              // Personen-ID gegenüber plant.js
const crewFromPid=pid=>pid===(F.sig.op||'OP1')||pid==='P'?CREW_P:pid;
const cpView=eq=>crewPlant()?eqView(eq):crewShView(eq);
const cpCheck=(eq,k,op,v)=>crewPlant()?eqCheck(eq,k,crewPid(op),v):crewShCheck(eq,k,op,v);
const cpSign1=(eq,op)=>crewPlant()?eqSign1(eq,crewPid(op)):crewShSign1(eq,op);
const cpInspect=(rec,k,op)=>crewPlant()?eqInspect(rec,k,crewPid(op)):crewShInspect(rec,k,op);
const cpVerify=(rec,op,res,disc)=>crewPlant()?eqVerify(rec,crewPid(op),res,disc||[]):crewShVerify(rec,op,res,disc||[]);
const cpCommission=(eq,op)=>crewPlant()&&typeof eqCommission==='function'?eqCommission(eq,crewPid(op)):crewShCommission(eq,op);
function cpRec(id){if(crewPlant()){try{const r=(typeof REC!=='undefined'?REC:[]).find(x=>x.id===id);if(r)return r}catch(e){}}return crewS().sh.rec.find(r=>r.id===id)||null}
function cpItems(eq){const v=cpView(eq);return (v&&v.items)||[]}

/* ---------- Shim (nur ohne sim/plant.js): Anlagenzustand, Datensätze, Visa ---------- */
function crewShEq(eq){const S=crewS().sh;if(!S.eqs[eq]){const items={};for(const tp of CREW_EQT[eq]||[])for(const it of CREW_TPL[tp].items)items[it.k]={st:'open',by:null,t:null,value:null,tpl:tp};S.eqs[eq]={status:'unknown',items,rec:null,ver:null}}return S.eqs[eq]}
function crewShView(eq){const q=crewShEq(eq),rec=q.rec?crewS().sh.rec.find(r=>r.id===q.rec):null;
 return {eq:{id:eq,name:typeof E!=='undefined'&&E[eq]?E[eq].name:eq,fl:typeof E!=='undefined'&&E[eq]?E[eq].fl:2},status:q.status,why:[],items:Object.keys(q.items).map(k=>Object.assign({k,name:crewItemName(k)},q.items[k])),
  record:rec,verification:q.ver?crewS().sh.ver.find(v=>v.id===q.ver):null,tasks:crewS().tasks.filter(x=>x.eq===eq&&x.state!=='done'&&x.state!=='cancelled'),canCommission:q.status==='verified',blockers:[]}}
function crewShCheck(eq,k,op,value){const q=crewShEq(eq),it=q.items[k];if(!it)return {ok:false,msg:'item'};if(q.status==='in-use')return {ok:false,msg:xL('apparecchio già in uso','Anlage bereits in Gebrauch')};
 it.st=crewValOk(k,value)?'ok':'ko';it.by=op;it.t=crewNow();it.value=String(value);if(q.status==='unknown'||q.status==='verified'||q.status==='rejected'||q.status==='blocked')q.status='in-check';return {ok:true}}
function crewShSign1(eq,op){const S=crewS().sh,q=crewShEq(eq),its=Object.keys(q.items).map(k=>[k,q.items[k]]);
 if(its.some(([k,i])=>i.st==='open'))return {ok:false,msg:xL('punti ancora aperti','noch offene Prüfpunkte')};if(its.some(([k,i])=>i.st==='ko'))return {ok:false,msg:xL('un punto non è conforme: va segnalato, non firmato','ein Punkt ist nicht konform: melden, nicht visieren')};
 const old=q.rec?S.rec.find(r=>r.id===q.rec):null,id='REC-'+(++crewS().n),values={};for(const [k,i] of its)values[k]={recorded:i.value,by:i.by,t:i.t};
 const rec={id,eq,tpl:(CREW_EQT[eq]||[]).slice(),by:op,t:crewNow(),values,sig1:{by:op,t:crewNow()},status:'awaiting-v2',corrects:old&&old.status!=='verified'?old.id:null};
 if(old&&old.status!=='verified')old.status='superseded';S.rec.push(rec);q.rec=id;q.status='checked';
 const tk=crewTaskAdd({kind:'verify',eq,rec:id,qual:'verify',prio:5});crewEmit('verify-request',{rec,task:tk});return {ok:true,recId:id}}
function crewShInspect(recId,k,op){const S=crewS().sh,key=recId+'|'+op;(S.insp[key]=S.insp[key]||{})[k]=crewNow();return {ok:true}}
const crewPerf=rec=>{const s=new Set([rec.sig1&&rec.sig1.by]);for(const k in rec.values||{})if(rec.values[k].by)s.add(rec.values[k].by);return [...s].filter(Boolean)};
function crewShVerify(recId,op,result,disc){const S=crewS().sh,rec=S.rec.find(r=>r.id===recId);if(!rec)return {ok:false,msg:'rec'};
 if(rec.status!=='awaiting-v2')return {ok:false,msg:xL('il record non attende verifica','Datensatz wartet nicht auf Prüfung')};
 if(crewPerf(rec).includes(op))return {ok:false,msg:xL('nessuna auto-approvazione: verifica una persona diversa','Keine Selbstprüfung: eine andere Person prüft')};
 const seen=S.insp[recId+'|'+op]||{},miss=Object.keys(rec.values).filter(k=>!seen[k]);if(miss.length)return {ok:false,blind:true,msg:xL('prima guarda tutti i punti','Zuerst alle Punkte ansehen')};
 const ver={id:'VER-'+(++crewS().n),rec:recId,by:op,t:crewNow(),inspected:Object.keys(seen),result,discrepancies:disc||[],sig2:result==='confirmed'?{by:op,t:crewNow()}:null};S.ver.push(ver);
 const q=crewShEq(rec.eq);q.ver=ver.id;
 if(result==='confirmed'){rec.status='verified';q.status='verified';crewEmit('verified',{rec,ver})}
 else{rec.status='rejected';q.status='rejected';const ks=(disc||[]).map(d=>d.k);for(const k of ks)if(q.items[k])q.items[k].st='open';
  crewTaskAdd({kind:'correct',eq:rec.eq,rec:recId,qual:crewEqQual(rec.eq),prio:6,assignee:crewCorrector(rec,ks),items:ks});crewEmit('rejected',{rec,ver})}
 return {ok:true,verId:ver.id}}
function crewShCommission(eq,op){const q=crewShEq(eq);if(q.status!=='verified')return {ok:false,msg:xL('la verifica non è conclusa','Prüfung nicht abgeschlossen')};
 if(typeof tagTruth==='function'&&!tagTruth(eq).ok)return {ok:false,msg:t(tagTruth(eq).why)};
 FLD.tag[eq]='U';(FLD.logb[eq]=FLD.logb[eq]||[]).push({t:crewNow(),txt:xL('Inizio uso: Paracetamolo, lotto SIM-0001','Beginn Gebrauch: Paracetamol, Charge SIM-0001'),by:crewInit(op)});
 if(typeof audit==='function')audit(crewInit(op),'Cartellino di stato',eq,'IN USO');q.status='in-use';crewEmit('commissioned',{eq});return {ok:true}}
function crewShBlock(eq,recId,by,disc){const S=crewS().sh,q=crewShEq(eq),rec=S.rec.find(r=>r.id===recId);if(!rec)return;
 S.ver.push({id:'VER-'+(++crewS().n),rec:recId,by,t:crewNow(),inspected:Object.keys(rec.values),result:'rejected',discrepancies:disc,sig2:null,audit:true});
 rec.status='rejected';q.status='blocked';for(const d of disc)if(q.items[d.k])q.items[d.k].st='open';
 crewTaskAdd({kind:'correct',eq,rec:recId,qual:crewEqQual(eq),prio:6,assignee:crewCorrector(rec,disc.map(d=>d.k)),items:disc.map(d=>d.k)});crewEmit('blocked',{eq,rec})}
const crewEqQual=eq=>(CREW_EQT[eq]||['reac-std']).map(tp=>CREW_TPL[tp].qual);
function crewCorrector(rec,ks){/* wer den falschen Punkt erfasst hat, korrigiert ihn (wenn verfügbar), sonst wer visiert hat */
 const by=ks.map(k=>rec.values[k]&&rec.values[k].by).find(Boolean)||rec.sig1.by;return by===CREW_P?CREW_P:by}

/* ---------- Ereignisse (plantOn bei sim/plant.js) ---------- */
function crewEmit(ev,x){try{crewOnEvent(ev,x)}catch(e){if(typeof console!=='undefined')console.error('crew',ev,e)}}
function crewOnEvent(ev,x){const S=crewS();if(!S)return;
 if(ev==='verify-request'){const rec=x.rec,perf=crewPerf(rec).map(crewFromPid);
  if(perf.includes(CREW_P)){/* Datensatz des Spielers: eine Kollegin, ein Kollege prüft (Aufgabe ohne Zuweisung, Planer wählt) */return}
  /* Datensatz einer Kollegin / eines Kollegen: der Spieler prüft (Lernziel), gebündelt gemeldet */
  {const tk=x.task&&typeof x.task==='object'?x.task:crewTask(x.task||'');if(tk)crewAssign(tk,CREW_P)}if(!S.v2wait.includes(rec.id))S.v2wait.push(rec.id);S.v2since=S.v2since==null?crewNow():S.v2since}
 else if(ev==='rejected'||ev==='blocked'){const rec=x.rec,perf=crewPerf(rec).map(crewFromPid);
  if(perf.includes(CREW_P)&&ev==='rejected'){const v=x.ver||{},d=(v.discrepancies||[])[0],by=crewFromPid(v.by);
   crewSay(by,'Su '+rec.eq+' un parametro non torna'+(d?': '+crewItemName(d.k)+' registrato «'+crewValTxt(d.k,d.recorded)+'», sul posto «'+crewValTxt(d.k,d.observed)+'»':'')+'. Puoi guardarlo tu?',
    'Bei '+rec.eq+' stimmt ein Parameter nicht'+(d?': '+crewItemName(d.k)+' erfasst «'+crewValTxt(d.k,d.recorded)+'», vor Ort «'+crewValTxt(d.k,d.observed)+'»':'')+'. Kannst du dir das anschauen?','look',{recs:[rec.id],eq:rec.eq})}}
 else if(ev==='verified'){const rec=x.rec,perf=crewPerf(rec).map(crewFromPid);
  /* Inbetriebnahme durch die Schichtleitung, mit Stichprobe des Datensatzes (simuliert die Freigabe vor Gebrauch) */
  if(!perf.includes(CREW_P))crewTaskAdd({kind:'commission',eq:rec.eq,rec:rec.id,qual:'commission',prio:4,assignee:'TG'})}}

/* ---------- Aufgabentafel (lokal; mit sim/plant.js kommen Vorbereitung/Prüfung/Korrektur von dort) ---------- */
function crewTaskAdd(o){const S=crewS(),tk=Object.assign({id:'CT-'+(++S.n),assignee:null,reservedBy:null,state:'open',prio:1,t:crewNow(),local:1},o);S.tasks.push(tk);return tk}
function crewTasks(){const L=crewS().tasks.slice();if(crewPlant()){try{for(const x of taskBoard({})||[])if(!L.some(y=>y.id===x.id))L.push(x)}catch(e){}}return L}
const crewTask=id=>crewTasks().find(x=>x.id===id)||null;
function crewQualOk(opId,tk){if(opId===CREW_P)return true;const q=[].concat(crewTaskQual(tk)).filter(Boolean),Q=(CREW_OPS[opId]||{}).quals||[];return q.every(x=>Q.includes(x))}
function crewTaskQual(tk){if(tk.qual)return tk.qual;if(tk.kind==='verify')return 'verify';if(tk.kind==='verify-row')return 'br-verify';if(tk.kind==='commission')return 'commission';
 try{if(typeof TPL!=='undefined'&&TPL[tk.tpl]&&TPL[tk.tpl].qual)return TPL[tk.tpl].qual}catch(e){}return crewEqQual(tk.eq)}
const CREW_EXCL={prep:1,correct:1,verify:1,commission:1};
/* Konflikt: an derselben Anlage ist schon eine andere Person mit einer exklusiven Aufgabe dran */
function crewConflict(tk,opId){if(!CREW_EXCL[tk.kind]||!tk.eq)return false;return crewTasks().some(x=>x.id!==tk.id&&x.eq===tk.eq&&CREW_EXCL[x.kind]&&(x.state==='reserved'||x.state==='active')&&x.reservedBy&&x.reservedBy!==opId)}
function crewReserve(id,opId){const tk=crewTasks().find(x=>x.id===id);if(!tk)return {ok:false,msg:'task'};
 if(tk.state!=='open')return {ok:false,msg:xL('già riservato','bereits reserviert')};if(tk.assignee&&tk.assignee!==opId)return {ok:false,msg:xL('assegnato ad altri','anderer Person zugeteilt')};
 if(!crewQualOk(opId,tk))return {ok:false,msg:xL('qualifica mancante','Qualifikation fehlt')};if(crewConflict(tk,opId))return {ok:false,msg:xL('apparecchio occupato','Anlage belegt')};
 if(tk.kind==='verify'){const rec=cpRec(tk.rec);if(rec&&crewPerf(rec).map(crewFromPid).includes(opId))return {ok:false,msg:xL('nessuna auto-approvazione','Keine Selbstprüfung')}}
 if(tk.kind==='verify-row'&&String(tk.excl||'').toUpperCase()===crewInit(opId).toUpperCase())return {ok:false,msg:xL('nessuna auto-approvazione','Keine Selbstprüfung')};
 if(!tk.local&&crewPlant()){const r=taskReserve(tk.id,crewPid(opId));if(r&&r.ok===false)return r}
 tk.state='reserved';tk.reservedBy=opId;return {ok:true}}
function crewRelease(tk,opId){if(!tk)return;if(!tk.local&&crewPlant()){try{taskRelease(tk.id,crewPid(opId))}catch(e){}}if(tk.local&&(tk.state==='reserved'||tk.state==='active')){tk.state='open';tk.reservedBy=null}}
function crewDoneTask(tk,opId){if(!tk)return;if(!tk.local&&crewPlant()){try{taskDone(tk.id,crewPid(opId))}catch(e){}}if(tk.local){tk.state='done';tk.by=opId;tk.tDone=crewNow()}}
function crewAssign(tk,opId){if(!tk)return;tk.assignee=opId;if(tk.local&&tk.reservedBy&&tk.reservedBy!==opId){tk.state='open';tk.reservedBy=null}}

/* ---------- Verteilung nach Kompetenz (nicht 50/50) ----------
   Der Spieler macht die erste(n) Instanz(en) jeder Vorlage, die er noch nicht gezeigt hat (learnN Instanzen der Standardvorlage);
   gleichwertige weitere Instanzen gehen an qualifizierte Kolleginnen und Kollegen. */
function crewDistribute(eqs,demo,learnN){demo=demo||{};learnN=learnN==null?2:learnN;const player=[],crew=[],cnt={};
 for(const eq of eqs){const tps=CREW_EQT[eq]||[];const need=tps.some(tp=>!demo[tp]&&(cnt[tp]||0)<(tp==='reac-std'?learnN:1));
  if(need){player.push(eq);for(const tp of tps)cnt[tp]=(cnt[tp]||0)+1}else crew.push(eq)}
 return {player,crew}}

/* ---------- Szenario ---------- */
function crewStart(o){o=o||{};FLD.crew=crewFresh(o);const S=FLD.crew;
 try{if(typeof OPS==='object'&&OPS)for(const id of CREW_IDS)if(!OPS[id])OPS[id]=Object.assign({player:false},CREW_OPS[id])}catch(e){}
 if(crewPlant()&&typeof plantOn==='function'&&!CREW_RT.on.sub){CREW_RT.on.sub=1;for(const ev of['verify-request','verified','rejected','blocked','commissioned'])try{plantOn(ev,x=>crewEmit(ev,x))}catch(e){}}
 /* Vorbereitung der Rührkessel nur, wenn die Schicht in Phase A beginnt (sonst hat die Vorschicht vorbereitet) */
 const phA=o.prep!=null?o.prep:(typeof ST!=='undefined'&&ST[SIM.stepI]&&ST[SIM.stepI].ph==='A');
 if(phA){const d=crewDistribute(['HY1','R1','R2','R3'],o.demo||{},o.learnN);S.scen={player:d.player,crew:d.crew};
  if(!crewPlant())for(const eq of d.crew)crewTaskAdd({kind:'prep',eq,qual:crewEqQual(eq),prio:3})
  else{try{for(const tk of taskBoard({})||[])if(tk.kind==='prep'&&d.player.includes(tk.eq))taskReserve(tk.id,crewPid(CREW_P))}catch(e){}}}
 crewNote('start');return S}

/* ---------- Bewegung ---------- */
function crewNpc(o){const id=CREW_OPS[o.id].npc;return typeof NPC!=='undefined'&&NPC[id]?NPC[id]:null}
function crewPlace(eq,opId){const p=PLACES[eq]||(typeof PLACES!=='undefined'&&PLACES.sala),off=(CREW_OPS[opId]||{}).off||0;return {x:p.x+off,z:p.z,fl:p.fl}}
function crewGo(o,to){o.dest={x:to.x,z:to.z,fl:to.fl};o.mv=1;o.arr=0;const n=crewNpc(o);
 if(n&&typeof npcGo==='function'){n.look=false;npcGo(n.id,o.dest,0,()=>{o.arr=1});o.eta=null}
 else o.eta=(Math.abs(to.x-o.x)+Math.abs(to.z-o.z)+Math.abs(to.fl-o.fl)*22)/1.45}
function crewMoveTick(o,rdt){if(!o.mv)return;const n=crewNpc(o);
 if(n&&o.eta==null){o.x=n.x;o.z=n.z;o.fl=n.fl;if(o.arr||!n.path.length){o.mv=0;o.arr=0;o.ja=1;o.x=n.x;o.z=n.z;o.fl=n.fl}return}
 if(o.eta==null)o.eta=0;o.eta-=rdt;if(o.eta<=0){o.mv=0;o.ja=1;o.x=o.dest.x;o.z=o.dest.z;o.fl=o.dest.fl}}
const crewAt=(o,p)=>!o.mv&&Math.abs(o.x-p.x)<.6&&Math.abs(o.z-p.z)<.6&&o.fl===p.fl;

/* ---------- Sicherheit: nie an einer gesperrten / gefährdeten Anlage arbeiten ---------- */
function crewSafe(eq){if(!eq)return true;if(FLD.lock&&FLD.lock[eq])return false;
 for(const k in FLD.fix||{}){const f=FLD.fix[k];if(f&&f.eq===eq&&(f.st==='loto'||f.st==='wait'))return false}
 if(eq==='HY1'&&FLD.fix&&FLD.fix.h2leak&&FLD.fix.h2leak.st!=='done')return false;return true}

/* ---------- Planer: freie Personen nehmen die wichtigste passende Aufgabe ---------- */
const crewAvail=o=>o.st==='idle';
function crewCands(opId){const now=crewNow();return crewTasks().filter(tk=>tk.state==='open'&&(!tk.assignee||tk.assignee===opId)&&tk.assignee!==CREW_P&&crewSafe(tk.eq)&&
  /* die Schichtleitung springt bei Prüfungen nur ein, wenn sie zugeteilt ist oder niemand sonst seit 4 min übernimmt */
  (opId!=='TG'||tk.assignee==='TG'||((tk.kind==='verify'||tk.kind==='verify-row')&&now-tk.t>=4))&&
  (opId==='TG'||tk.kind!=='commission')&&crewQualOk(opId,tk)&&!crewConflict(tk,opId)&&
  !(tk.kind==='verify'&&(()=>{const r=cpRec(tk.rec);return r&&crewPerf(r).map(crewFromPid).includes(opId)})())&&
  !(tk.kind==='verify-row'&&String(tk.excl||'').toUpperCase()===crewInit(opId).toUpperCase()))
 .sort((a,b)=>(b.assignee===opId)-(a.assignee===opId)||(b.prio||0)-(a.prio||0)||a.t-b.t||(a.id<b.id?-1:1))}
function crewSchedule(){const S=crewS();
 for(const id of CREW_IDS){const o=S.ops[id];if(!crewAvail(o))continue;const c=crewCands(id)[0];if(!c)continue;if(crewReserve(c.id,id).ok)crewBegin(o,c)}
 /* dringende Prüfungen: arbeitet jede qualifizierte Person, unterbricht eine nach dem laufenden Punkt */
 for(const tk of crewTasks().filter(x=>x.state==='open'&&(x.prio||0)>=8&&!x.assignee)){if(CREW_IDS.some(id=>S.ops[id].pre===tk.id))continue;
  const w=CREW_IDS.map(id=>S.ops[id]).find(o=>o.id!=='TG'&&o.st==='task'&&!o.pre&&crewQualOk(o.id,tk)&&(crewTask(o.task)||{prio:0}).prio<8&&!(tk.kind==='verify-row'&&String(tk.excl||'').toUpperCase()===crewInit(o.id).toUpperCase()));if(w)w.pre=tk.id}}

/* ---------- Ausführung ---------- */
function crewBegin(o,tk){o.st='task';o.task=tk.id;o.unit=0;o.left=0;o.pre=null;if(tk.local)tk.state='active';const S=crewS();
 if(tk.kind==='prep'&&tk.prevBy&&tk.prevBy!==o.id)crewSay(o.id,'Prendo io '+tk.eq+' da '+CREW_OPS[tk.prevBy].name.split(' ')[0]+'.','Ich übernehme '+tk.eq+' von '+CREW_OPS[tk.prevBy].name.split(' ')[0]+'.','info',{task:tk.id,eq:tk.eq});
 if(tk.kind==='verify-row'){const s=ST.find(x=>x.id===tk.step),pl=crewRowWhere(tk);crewSay(o.id,'Faccio io la seconda verifica di '+tk.step+(pl?' '+pl.it:'')+'.','Ich übernehme die Zweitkontrolle von '+tk.step+(pl?' '+pl.de:'')+'.','info',{task:tk.id,step:tk.step})}
 if(tk.kind==='verify'){const rec=cpRec(tk.rec);if(rec&&crewPerf(rec).map(crewFromPid).includes(CREW_P))crewSay(o.id,'Faccio io la seconda verifica su '+tk.eq+'.','Ich übernehme die Zweitkontrolle bei '+tk.eq+'.','info',{task:tk.id,recs:[tk.rec],eq:tk.eq})}
 crewNext(o,tk)}
/* Wo die nächste Einheit stattfindet; null = fertig */
function crewRowStops(tk){const s=ST.find(x=>x.id===tk.step)||{};const m={A1:['@P'],J4:['@P'],J6:['@P'],B1:['mag'],B3:['WB1'],B4:['WB1'],B5:['fusti'],A2:['R1','Z1','T1'],IDR3:['CS1'],IDR4:['CS1'],E3:['CS2'],E4:['CS2'],E6:['CS2']};
 return (m[tk.step]||[s.eq]).filter(x=>x==='@P'||PLACES[x])}
function crewRowWhere(tk){const st=crewRowStops(tk)[0];if(!st||st==='@P')return null;return {it:'a '+st,de:'bei '+st}}
function crewUnits(o,tk){
 if(tk.kind==='prep'||tk.kind==='correct'){const its=cpItems(tk.eq),open=its.filter(i=>i.st==='open');
  return open.map(i=>({at:tk.eq,k:i.k,min:crewItemMin(i.k)}))}
 if(tk.kind==='verify'){const rec=cpRec(tk.rec);if(!rec)return [];const seen=(crewS().sh.insp[tk.rec+'|'+o.id])||{};return Object.keys(rec.values||{}).filter(k=>!seen[k]).map(k=>({at:tk.eq,k,min:1}))}
 if(tk.kind==='verify-row'){const st=crewRowStops(tk);return st.slice(o.unit||0).map(a=>({at:a,min:2}))}
 if(tk.kind==='commission')return o.unit?[]:[{at:tk.eq,min:3}];return []}
const crewItemMin=k=>{for(const tp in CREW_TPL){const it=CREW_TPL[tp].items.find(i=>i.k===k);if(it)return it.min}return 2};
function crewNext(o,tk){const u=crewUnits(o,tk)[0];if(!u){crewFinish(o,tk);return}
 const p=u.at==='@P'?{x:(typeof PL!=='undefined'?PL.x:0)+.9,z:(typeof PL!=='undefined'?PL.z:0)+.6,fl:typeof PL!=='undefined'?PL.fl:0}:crewPlace(u.at,o.id);
 o.cur=u;o.left=u.min;if(!crewAt(o,p))crewGo(o,p)}
function crewTaskTick(o,dt){const tk=crewTask(o.task);if(!tk||tk.state==='cancelled'||tk.state==='done'){o.st='idle';o.task=null;return}
 if(o.mv||dt<=0)return;if(o.ja){o.ja=0;return}/* Arbeit beginnt erst nach der Ankunft */
 if(!crewSafe(tk.eq)){/* Anlage gesperrt (LOTO, H₂-Alarm): Arbeit unterbrechen, Aufgabe zurückgeben */crewRelease(tk,o.id);crewSay(o.id,tk.eq+' è bloccato per sicurezza: mi fermo e aspetto.',tk.eq+' ist aus Sicherheitsgründen gesperrt: ich unterbreche und warte.','info',{task:tk.id,eq:tk.eq});o.st='idle';o.task=null;return}
 o.left-=dt;if(o.left>0)return;crewUnit(o,tk);if(o.st!=='task')return;
 if(o.pre){const p=crewTask(o.pre);o.pre=null;if(p&&p.state==='open'&&crewQualOk(o.id,p)){crewRelease(tk,o.id);if(tk.local)tk.prevBy=o.id;o.st='idle';o.task=null;if(crewReserve(p.id,o.id).ok){crewBegin(o,p);return}}}
 if(o.st==='task')crewNext(o,crewTask(o.task))}
/* eine Arbeitseinheit ist abgeschlossen: jetzt (erst jetzt) ändert sich der Zustand */
function crewUnit(o,tk){const S=crewS(),u=o.cur||{};
 if(tk.kind==='prep'||tk.kind==='correct'){const obs=crewObserve(tk.eq,u.k);let val=obs;const er=S.err;
  if(tk.kind==='prep'&&er&&!er.applied&&er.eq===tk.eq&&er.k===u.k){val=crewCorrupt(obs,er.kind);er.applied=true;er.by=o.id;er.obs=obs;er.val=val}
  cpCheck(tk.eq,u.k,o.id,val);o.items[tk.eq]=(o.items[tk.eq]||0)+1;
  if(!crewValOk(u.k,obs)){/* Befund: melden statt überschreiben; Aufgabe wartet, bis die Ursache behoben ist */
   tk.state='blocked';tk.reservedBy=null;tk.blockK=u.k;o.st='idle';o.task=null;S.score.col++;
   crewSay(o.id,'Su '+tk.eq+' un parametro non va: '+crewItemName(u.k)+' «'+crewValTxt(u.k,obs)+'». Puoi guardarlo tu?','Bei '+tk.eq+' stimmt ein Parameter nicht: '+crewItemName(u.k)+' «'+crewValTxt(u.k,obs)+'». Kannst du dir das anschauen?','look',{task:tk.id,eq:tk.eq});return}
  crewAvailCheck(o);return}
 if(tk.kind==='verify'){cpInspect(tk.rec,u.k,o.id);return}
 if(tk.kind==='verify-row'){o.unit=(o.unit||0)+1;return}
 if(tk.kind==='commission'){o.unit=1;return}}
function crewFinish(o,tk){const S=crewS();o.st='idle';o.task=null;o.cur=null;
 if(tk.kind==='prep'||tk.kind==='correct'){const r=cpSign1(tk.eq,o.id);crewDoneTask(tk,o.id);S.score.col++;
  if(!r||!r.ok){crewSay(o.id,tk.eq+': non posso firmare ('+(r&&r.msg||'?')+').',tk.eq+': ich kann nicht visieren ('+(r&&r.msg||'?')+').','info',{task:tk.id,eq:tk.eq});return}
  if(tk.kind==='correct')crewSay(o.id,'Ho corretto '+tk.eq+' e registrato di nuovo. Puoi ricontrollare e mettere il secondo visto?','Ich habe '+tk.eq+' korrigiert und neu erfasst. Kannst du nochmals kontrollieren und das zweite Visum setzen?','verify',{task:tk.id,recs:[r.recId],eq:tk.eq});
  else crewNote(tk.eq+' sig1 '+r.recId);if(tk.kind==='correct'){const w=S.v2wait.indexOf(r.recId);if(w>=0)S.v2wait.splice(w,1);if(!S.v2wait.length)S.v2since=null}return}
 if(tk.kind==='verify'){const rec=cpRec(tk.rec);if(!rec){crewDoneTask(tk,o.id);return}const disc=[];
  for(const k in rec.values){const rv=rec.values[k].recorded,ob=crewObserve(rec.eq,k);if(String(rv)!==String(ob))disc.push({k,recorded:rv,observed:ob,note:xL('valore diverso da quello sul posto','Wert weicht vom Befund vor Ort ab')})}
  const r=cpVerify(tk.rec,o.id,disc.length?'rejected':'confirmed',disc);crewDoneTask(tk,o.id);S.score.col++;
  if(r&&r.ok&&!disc.length)crewSay(o.id,'Ho verificato '+rec.eq+': tutto corrisponde, secondo visto messo.','Ich habe '+rec.eq+' geprüft: alles stimmt, zweites Visum gesetzt.','info',{task:tk.id,recs:[rec.id],eq:rec.eq});return}
 if(tk.kind==='verify-row'){crewRowDone(o,tk);return}
 if(tk.kind==='commission'){const rec=cpRec(tk.rec),disc=[];if(rec)for(const k in rec.values){const rv=rec.values[k].recorded,ob=crewObserve(rec.eq,k);if(String(rv)!==String(ob))disc.push({k,recorded:rv,observed:ob,note:xL('trovato dal capoturno','vom Schichtleiter gefunden')})}
  crewDoneTask(tk,o.id);
  if(disc.length){/* übersehener Fehler: Anlage gesperrt, Korrektur, erneute Prüfung, Verzögerung wird gezählt */
   if(!crewPlant())crewShBlock(tk.eq,rec.id,o.id,disc);S.score.blockAt[tk.eq]=crewNow();const d=disc[0];
   crewSay('TG','Su '+tk.eq+' il record non corrisponde: '+crewItemName(d.k)+' registrato «'+crewValTxt(d.k,d.recorded)+'», sul posto «'+crewValTxt(d.k,d.observed)+'». '+tk.eq+' resta bloccato finché non è corretto e riverificato.',
    'Bei '+tk.eq+' stimmt der Datensatz nicht: '+crewItemName(d.k)+' erfasst «'+crewValTxt(d.k,d.recorded)+'», vor Ort «'+crewValTxt(d.k,d.observed)+'». '+tk.eq+' bleibt gesperrt, bis korrigiert und neu geprüft ist.','info',{task:tk.id,recs:[rec.id],eq:tk.eq},'attention');return}
  const r=cpCommission(tk.eq,o.id);if(S.score.blockAt[tk.eq]!=null){S.score.blockMin+=crewNow()-S.score.blockAt[tk.eq];delete S.score.blockAt[tk.eq]}
  if(r&&r.ok)crewSay('TG',tk.eq+' è pronto e in uso.',tk.eq+' ist bereit und in Gebrauch genommen.','info',{task:tk.id,eq:tk.eq});return}}

/* ---------- Verfügbarkeit: Pause, weggerufen; Aufgabe wird zurückgegeben und neu verteilt ---------- */
function crewClock(){return 360+crewNow()-crewS().t0}
function crewAvailCheck(o){const S=crewS();for(const a of S.av){if(a.done||a.op!==o.id||!a.on.eq)continue;if((o.items[a.on.eq]||0)>=a.on.items){a.done=true;crewAway(o,a)}}}
function crewAway(o,a){const S=crewS(),tk=crewTask(o.task);
 if(tk){crewRelease(tk,o.id);if(tk.local)tk.prevBy=o.id}o.task=null;o.cur=null;o.st=a.why==='pause'?'pause':'away';o.until=crewNow()+a.dur;o.why=a.why;
 if(a.why==='away')crewSay(o.id,'Devo andare un attimo in magazzino, la logistica mi chiama.'+(tk?' '+tk.eq+' è a metà: chi è libero può continuare.':''),'Ich muss kurz ins Lager, die Logistik braucht mich.'+(tk?' '+tk.eq+' ist halb geprüft: wer frei ist, kann übernehmen.':''),'info',{task:tk&&tk.id,eq:tk&&tk.eq});
 else crewSay(o.id,'Faccio la pausa di un quarto d’ora.','Ich mache eine Viertelstunde Pause.','info',{});
 crewGo(o,a.why==='pause'?{x:PLACES.spog.x-1,z:PLACES.spog.z-.6,fl:0}:{x:PLACES.mag.x,z:PLACES.mag.z-.4,fl:0})}
function crewAvailTick(){const S=crewS(),c=crewClock();
 for(const a of S.av){if(a.done||!a.on.clock||c<a.on.clock)continue;const o=S.ops[a.op];if(o.st!=='idle')continue;/* Pause erst nach der laufenden Aufgabe */a.done=true;crewAway(o,a)}
 for(const id of CREW_IDS){const o=S.ops[id];if((o.st==='away'||o.st==='pause')&&crewNow()>=o.until){o.st='idle';o.until=null;o.why=null;crewSay(o.id,'Sono di nuovo qui.','Ich bin wieder zurück.','info',{})}}}

/* ---------- Zweitkontrolle von Batch-Record-Zeilen durch Kolleginnen/Kollegen (ersetzt die automatische OP2-Signatur) ---------- */
const crewDE=k=>(typeof DE!=='undefined'&&DE[k]!=null)?DE[k]:k;
const CREW_RCHK={A1:()=>INSP.doc&&!INSP.doc.ok()&&FLD.judged.doc==='ok'?['l’ordine chiede una versione del batch record diversa da quella stampata','Der Auftrag verlangt eine andere Version des Batch Records als die gedruckte']:null,
 A2:()=>{const b=LCEQ.find(id=>FLD.tag[id]==='U'&&!tagTruth(id).ok);return b?[b+': '+tagTruth(b).why,b+': '+crewDE(tagTruth(b).why)]:null},
 A3:()=>{const b=Object.keys(CALPT).find(k=>FLD.judged['cal:'+k]==='ok'&&!INSP['cal:'+k].ok());return b?[CALPT[b][1]+': bollino scaduto ma registrato conforme',CALPT[b][1]+': Kalibrierung abgelaufen, aber als konform erfasst']:null},
 A5:()=>FLD.judged['saf:HY1']==='ok'&&!INSP['saf:HY1'].ok()?['un dispositivo di sicurezza di HY1 non è in servizio, ma è registrato conforme','Eine Sicherheitseinrichtung von HY1 ist nicht in Betrieb, aber als konform erfasst']:null};
function crewRowCheck(s){/* zuerst, was im Record fehlt (VCHK), dann der Vergleich mit dem, was vor Ort zu sehen ist */
 const v=typeof VCHK!=='undefined'&&VCHK[s.id]?VCHK[s.id]():null;if(v)return [v,crewDE(v)];const x=CREW_RCHK[s.id];return x?x():null}
function crewVerifyRow(s){if(!crewOn()||!s||!s.ver||s.done)return false;
 if(!s.op1){toast(xL('Prima firma tu la riga: il collega verifica dopo','Zuerst visierst du den Schritt: geprüft wird danach'));return false}
 const S=crewS(),cur=S.tasks.find(x=>x.kind==='verify-row'&&x.step===s.id&&x.state!=='done'&&x.state!=='cancelled');
 if(cur){const o=cur.reservedBy?S.ops[cur.reservedBy]:null;toast(o?(o.mv?xL(crewName(o.id)+' sta arrivando per la verifica',crewName(o.id)+' ist unterwegs zur Prüfung'):xL(crewName(o.id)+' sta verificando',crewName(o.id)+' prüft gerade')):xL('Verifica richiesta: la prossima persona libera la prende','Prüfung angefragt: die nächste freie Person übernimmt'));return false}
 crewTaskAdd({kind:'verify-row',step:s.id,eq:s.eq,qual:'br-verify',prio:9,excl:s.opBy||F.sig.op});
 if(typeof log==='function')log('info',xL('Seconda verifica richiesta per ','Zweitkontrolle angefragt für ')+s.id);crewSchedule();return false}
function crewRowDone(o,tk){const S=crewS(),s=ST[SIM.stepI];crewDoneTask(tk,o.id);S.score.col++;
 if(!s||s.id!==tk.step||s.done||!s.op1){crewNote('row '+tk.step+' obsolete');return}
 const why=crewRowCheck(s);
 if(why){tk.result='rejected';tk.why=why;S.score.rowsRej++;if(typeof audit==='function')audit(crewInit(o.id),'Verifica rifiutata',s.id,why[0]);
  crewSay(o.id,tk.step+': così non posso firmare: '+why[0]+'. Dimmi quando è corretto.',tk.step+': so kann ich nicht visieren: '+why[1]+'. Sag mir Bescheid, wenn es korrigiert ist.','info',{task:tk.id,step:tk.step},'attention');return}
 const u=crewInit(o.id);s.verBy=u;const r=sign('ver');
 if(!s.done){s.verBy=null;const w=typeof r==='string'?r:'?';tk.result='rejected';tk.why=[w,crewDE(w)];S.score.rowsRej++;crewSay(o.id,tk.step+': '+w,tk.step+': '+crewDE(w),'info',{task:tk.id,step:tk.step},'attention');return}
 if(typeof esignAudit==='function')esignAudit(u,'Verificato',s.id,xL('verifica sul posto','Prüfung vor Ort'),true);
 tk.result='signed';S.score.rows++;crewSay(o.id,tk.step+' controllato, secondo visto messo.',tk.step+' geprüft, Visum gesetzt.','info',{task:tk.id,step:tk.step});
 if(typeof updateUI==='function')try{updateUI()}catch(e){}if(typeof saveNow==='function')try{saveNow()}catch(e){}}
/* Ziel im Aufgabenfeld, solange eine Zeile auf die Zweitkontrolle wartet */
function crewRowObjective(s){if(!crewOn()||!s||!s.ver||!s.op1||s.done)return null;const S=crewS();
 const tk=S.tasks.filter(x=>x.kind==='verify-row'&&x.step===s.id).pop(),act=tk&&tk.state!=='done'&&tk.state!=='cancelled';
 if(!act){const rej=tk&&tk.result==='rejected';return {k:'act',ic:'npc',fn:typeof uxVerify==='function'?uxVerify:()=>crewVerifyRow(s),title:rej?xL('Correggi e richiama la seconda verifica','Korrigieren und Zweitkontrolle erneut anfragen'):xL('Chiedi la seconda verifica a un collega','Zweitkontrolle bei einer Kollegin, einem Kollegen anfragen'),
  sub:rej?(acL(tk.why[0],tk.why[1])):xL('Una persona qualificata va sul posto, controlla e mette il suo visto','Eine qualifizierte Person prüft vor Ort und setzt ihr Visum')}}
 const o=tk.reservedBy?S.ops[tk.reservedBy]:null;
 if(!o)return {k:'wait',ic:'npc',title:xL('Seconda verifica richiesta','Zweitkontrolle angefragt'),sub:xL('Tutti occupati: la prossima persona libera la prende','Alle beschäftigt: die nächste freie Person übernimmt')};
 const nm=crewName(o.id);if(o.mv){const n=crewNpc(o),d=n?Math.round(Math.hypot(n.x-o.dest.x,n.z-o.dest.z)+Math.abs(n.fl-o.dest.fl)*12):null;return {k:'wait',ic:'npc',title:xL(nm+' viene per la verifica di '+s.id,nm+' kommt zur Prüfung von '+s.id),sub:(d!=null?d+' m · ':'')+xL('controlla sul posto, poi firma o ti dice cosa non va','prüft vor Ort, dann visiert sie/er oder sagt dir, was nicht stimmt')}}
 return {k:'wait',ic:'npc',title:xL(nm+' sta verificando '+s.id,nm+' prüft '+s.id),sub:xL('ancora circa ','noch etwa ')+Math.max(1,Math.ceil(o.left))+' min'}}

/* ---------- Funk: eine Meldung zur Zeit, Anfragen mit «Jetzt» / «Später» ---------- */
function crewSay(from,it,de,kind,ref,level){const S=crewS();const m={id:'M-'+(++S.n),t:crewNow(),from,it,de,kind:kind||'info',ref:ref||{},st:'new',n:0};S.msgs.push(m);if(S.msgs.length>80)S.msgs.splice(0,S.msgs.length-80);
 if(typeof shiftRadio==='function'&&typeof GM!=='undefined'&&GM.started&&!GM.over)try{shiftRadio(crewName(from),it,de,level||(m.kind==='info'?'info':'attention'))}catch(e){}return m}
const crewReq=m=>m.kind==='verify'||m.kind==='look';
function crewAnswer(id,a){const S=crewS(),m=S.msgs.find(x=>x.id===id);if(!m||!crewReq(m))return false;
 if(a==='now'){m.st='accepted';m.tAcc=crewNow();if(typeof toast==='function')toast(m.kind==='verify'?xL('Seconda verifica: vai all’apparecchio e apri il cartellino di stato','Zweitkontrolle: geh zur Anlage und öffne das Statusschild')+' ('+crewMsgEqs(m).join(', ')+')':xL('Vai a vedere: ','Schau es dir an: ')+crewMsgEqs(m).join(', '));return true}
 m.st='later';m.n++;m.due=crewNow()+12;S.score.later++;if(m.n>=3)crewEscalate(m);return true}
const crewMsgEqs=m=>m.ref.eqs||(m.ref.eq?[m.ref.eq]:(m.ref.recs||[]).map(r=>(cpRec(r)||{}).eq).filter(Boolean));
function crewEscalate(m){const S=crewS();m.st='done';S.score.esc++;
 if(m.kind==='verify'){const open=crewTasks().filter(x=>x.kind==='verify'&&(m.ref.recs||[]).includes(x.rec)&&x.state==='open'&&x.assignee===CREW_P);for(const x of open)crewAssign(x,'TG');
  if(open.length)crewSay('TG','La seconda verifica di '+crewMsgEqs(m).join(' e ')+' aspetta da troppo: la faccio io.','Die Zweitkontrolle von '+crewMsgEqs(m).join(' und ')+' wartet zu lange: ich übernehme sie.','info',{recs:m.ref.recs,tasks:open.map(x=>x.id)})}
 else crewSay('TG','Ho visto la segnalazione su '+crewMsgEqs(m).join(', ')+': la seguo io con il reparto.','Ich habe die Meldung zu '+crewMsgEqs(m).join(', ')+' gesehen: ich kümmere mich mit dem Betrieb darum.','info',{eq:m.ref.eq})}
function crewMsgTick(){const S=crewS(),now=crewNow();
 /* gebündelte Anfrage: wenn keine Kollegin, kein Kollege mehr an einer Vorbereitung ist (oder nach 4 min) */
 if(S.v2wait.length){const busy=crewTasks().some(x=>(x.kind==='prep'||x.kind==='correct')&&x.assignee!==CREW_P&&(x.state==='active'||x.state==='reserved'||x.state==='open'));
  if(!busy||now-S.v2since>=15){const recs=S.v2wait.splice(0),eqs=recs.map(r=>(cpRec(r)||{}).eq).filter(Boolean),last=cpRec(recs[recs.length-1]),from=last?crewFromPid(last.sig1.by):'NK';S.v2since=null;
   const tasks=crewTasks().filter(x=>x.kind==='verify'&&recs.includes(x.rec)).map(x=>x.id),L=eqs.length>1?eqs.slice(0,-1).join(', ')+(eqs.length>1?' e ':'')+eqs[eqs.length-1]:eqs[0],Ld=eqs.length>1?eqs.slice(0,-1).join(', ')+' und '+eqs[eqs.length-1]:eqs[0];
   crewSay(from,(eqs.length>1?'Gli apparecchi ':'L’apparecchio ')+L+(eqs.length>1?' sono pronti':' è pronto')+'. Puoi controllare i parametri e mettere il secondo visto?','Die '+Ld+(eqs.length>1?' sind vorbereitet':' ist vorbereitet')+'. Kannst du die Parameter kontrollieren und das zweite Visum setzen?','verify',{recs,tasks,eqs})}}
 for(const m of S.msgs){if(!crewReq(m))continue;
  if(m.kind==='verify'&&m.st!=='done'&&(m.ref.recs||[]).every(r=>{const x=cpRec(r);return !x||x.status!=='awaiting-v2'})){m.st='done';continue}
  if(m.st==='open'&&now-m.tShow>=20){m.st='later';m.n++;m.due=now+12;if(m.n>=3)crewEscalate(m)}
  else if(m.st==='later'&&now>=m.due){m.st='new';m.remind=1}
  else if(m.st==='accepted'&&now-m.tAcc>=30){m.st='new';m.remind=1}}}

/* ---------- Prüfung durch den Spieler (Datensätze der Kolleginnen/Kollegen) ---------- */
const crewPlayerTasks=()=>crewTasks().filter(x=>x.kind==='verify'&&x.assignee===CREW_P&&(x.state==='open'||x.state==='reserved'));
function crewPlayerInspect(recId,k){const rec=cpRec(recId);if(!rec)return null;cpInspect(recId,k,CREW_P);return crewObserve(rec.eq,k)}
function crewPlayerVerify(recId,result,marks){const S=crewS(),rec=cpRec(recId);if(!rec)return {ok:false,msg:'rec'};
 const truth=Object.keys(rec.values).filter(k=>String(rec.values[k].recorded)!==String(crewObserve(rec.eq,k)));
 const disc=(marks||[]).map(k=>({k,recorded:rec.values[k].recorded,observed:crewObserve(rec.eq,k),note:xL('valore diverso da quello sul posto','Wert weicht vom Befund vor Ort ab')}));
 if(result==='rejected'&&!disc.length)return {ok:false,msg:xL('Segna quale punto non corrisponde','Markiere, welcher Punkt nicht stimmt')};
 const r=cpVerify(recId,CREW_P,result,disc);if(!r||!r.ok){if(r&&r.blind)S.score.blind++;return r||{ok:false}}
 S.score.v2++;if(result==='confirmed'){if(truth.length)S.score.missed++;else S.score.v2ok++}else{if(marks.some(k=>truth.includes(k)))S.score.caught++;else S.score.falseRej++}
 const tk=crewTasks().find(x=>x.kind==='verify'&&x.rec===recId&&x.state!=='done');if(tk)crewDoneTask(tk,CREW_P);
 const by=crewFromPid(rec.sig1.by);if(result==='rejected')crewSay(by,'Grazie, guardo subito '+rec.eq+' e correggo.','Danke, ich schaue mir '+rec.eq+' gleich an und korrigiere.','info',{recs:[recId],eq:rec.eq});
 return r}

/* ---------- Takt ---------- */
function crewTick(dt,rdt){if(!FLD.on)return;if(!FLD.crew){if(typeof GM!=='undefined'&&GM.started)crewStart();else return}
 const S=crewS();if(CREW_RT.bound!==S)crewBind();
 if(typeof window!=='undefined'&&!CREW_RT.hooked)crewHook();
 for(const id of CREW_IDS){const o=S.ops[id];crewMoveTick(o,rdt||0)}
 if(dt>0){for(const id of CREW_IDS){const o=S.ops[id];if(o.st==='task')crewTaskTick(o,dt)}
  /* blockierte Vorbereitungen: wenn die Ursache behoben ist, wieder freigeben */
  for(const tk of S.tasks)if(tk.state==='blocked'&&tk.blockK&&crewValOk(tk.blockK,crewObserve(tk.eq,tk.blockK))){tk.state='open';const q=crewPlant()?null:crewShEq(tk.eq);if(q&&q.items[tk.blockK])q.items[tk.blockK].st='open'}
  crewAvailTick();crewSchedule();crewMsgTick()}
 if(rdt>0&&typeof document!=='undefined')try{crewUi(rdt)}catch(e){console.error('crew ui',e)}}
/* nach dem Laden eines Spielstands: Figuren an ihre gespeicherten Orte, Wege neu ansetzen */
function crewBind(){const S=crewS();CREW_RT.bound=S;for(const id of CREW_IDS){const o=S.ops[id],n=crewNpc(o);if(!n)continue;n.x=o.x;n.z=o.z;n.fl=o.fl;n.y=FLY[o.fl];n.path=[];if(o.mv&&o.dest){o.mv=0;crewGo(o,o.dest)}}}

/* ================= Browser: Figuren, Haltung, Funk-Anzeige, Karten, Bericht ================= */
function crewHook(){if(CREW_RT.hooked||typeof W3==='undefined'||!W3.ok)return;CREW_RT.hooked=true;
 /* weitere Figuren (NK benutzt die bestehende OP2-Figur) */
 for(const id of CREW_IDS){const c=CREW_OPS[id];if(NPC[c.npc])continue;const h=crewS().ops[id];const n=npcAdd(c.npc,{suit:c.suit||0x2f5d8a,helm:(c.wear||{}).helm!=null?c.wear.helm:0xf2c200},{x:h.x,z:h.z,fl:h.fl,ry:0});n.look=true;
  if(typeof CHW!=='undefined'&&c.wear)CHW[c.npc]=c.wear;if(typeof CHR!=='undefined'&&CHR.ok&&typeof chrSwap==='function')try{n.m.glb=chrSwap(n.m.g,c.wear||CHW.op2)}catch(e){}}
 crewBind();
 const st=document.createElement('style');st.textContent=`#crewr{position:absolute;left:14px;bottom:132px;z-index:7;display:none;gap:10px;align-items:flex-start;max-width:min(440px,calc(100% - 28px));background:rgba(22,27,31,.95);color:#fff;border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:10px 12px 10px 10px;box-shadow:0 10px 30px rgba(0,0,0,.35);font-family:Archivo,system-ui,sans-serif}
#crewr.on{display:flex}#crewr i{flex:none;width:34px;height:34px;border-radius:50%;background:#63b3ff;color:#10161b;display:grid;place-items:center;font:800 13px Archivo,system-ui,sans-serif;font-style:normal}
#crewr small{display:block;font:600 11px Archivo,system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#9fb0bb;margin-bottom:2px}#crewr b{display:block;font:600 14.5px/1.35 Archivo,system-ui,sans-serif}
#crewr em{display:block;font:400 11px Archivo,system-ui,sans-serif;color:#8fa1ad;margin-top:4px;font-style:normal}#crewr .cr-b{display:flex;gap:8px;margin-top:8px}#crewr button{min-height:34px;padding:6px 14px;border-radius:9px;border:1px solid #5d6b75;background:#26313a;color:#fff;font:700 13px Archivo,system-ui,sans-serif;cursor:pointer}
#crewr button.acc,#crewq button.acc{background:#f2c200;border-color:#f2c200;color:#16191c}
#crewq{position:absolute;right:14px;top:186px;z-index:6;display:flex;flex-direction:column;gap:6px;max-width:min(350px,calc(100vw - 30px))}#crewq[hidden]{display:none}
#crewq .crq{background:#14252aee;color:#e8f1ef;border:1px solid #edba55;border-radius:8px;padding:8px 10px;font:13px/1.35 Archivo,system-ui,sans-serif;box-shadow:0 8px 25px #0004}#crewq .crq>b{margin-right:6px;color:#edba55}
#crewq .cr-b{display:flex;gap:8px;margin-top:6px}#crewq button{min-height:32px;padding:5px 12px;border-radius:8px;border:1px solid #5d6b75;background:#26313a;color:#fff;font:700 12.5px Archivo,system-ui,sans-serif;cursor:pointer}
.crv td,.crv th{padding:6px 8px;border-bottom:1px solid #e1e6ea;text-align:left;vertical-align:top;font-size:13px}.crv th{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#56636e}.crv .obs{color:#1f6a50;font-weight:600}.crv button{min-height:32px}.crv .ko{color:#c4372b;font-weight:700}
@media(max-width:600px){#crewr{left:8px;right:8px;bottom:206px;max-width:none}#crewq{right:8px;top:176px;max-width:215px}}`;document.head.appendChild(st);
 const box=document.createElement('div');box.id='crewr';box.setAttribute('role','status');($('#stage')||document.body).appendChild(box);const qq=document.createElement('div');qq.id='crewq';qq.hidden=true;($('#stage')||document.body).appendChild(qq);
 /* alte OP2-Automatik aus: die Zweitkontrolle macht eine Person vor Ort (crewVerifyRow) */
 const gv0=gmVerify;gmVerify=function(s){if(crewOn())return crewVerifyRow(s);return gv0(s)};
 if(typeof uxObjective==='function'){const uo0=uxObjective;uxObjective=function(){const s=ST[SIM.stepI];if(crewOn()&&s&&s.ver&&s.op1&&!s.done&&typeof guided==='function'&&guided()){const g=guideState(s),q=g&&g.cur>=0?g.L[g.cur]:null;if(q&&q.a==='sgV'){const r=crewRowObjective(s);if(r)return r}}return uo0()}}
 const gu0=gmUse;gmUse=function(id){const k=id.split(':')[0],a=id.slice(k.length+1);
  if(crewOn()&&k==='npc'){const op=CREW_IDS.find(x=>CREW_OPS[x].npc===a);if(op){if(typeof sfx==='function')sfx('click');return crewCardOp(op)}}
  if(crewOn()&&k==='tag'){const tk=crewPlayerTasks().find(x=>x.eq===a);if(tk){if(typeof sfx==='function')sfx('click');return crewVerifyCard(tk.rec)}}return gu0(id)};
 if(typeof gmTodoHS==='function'){const td0=gmTodoHS;gmTodoHS=function(){const r=Object.assign({},td0());if(crewOn())for(const m of crewS().msgs)if(m.st==='accepted')for(const eq of crewMsgEqs(m)){if(m.kind!=='verify'||crewPlayerTasks().some(x=>x.eq===eq))r['tag:'+eq]=1}return r}}
 if(typeof shiftReport==='function'){const sr0=shiftReport;shiftReport=function(){return sr0()+(crewOn()?crewReport():'')}}
 /* eine Stimme zur Zeit: Alex und die Funksprüche warten, solange eine Crew-Meldung spricht */
 if(typeof uxSayNext==='function'){const un0=uxSayNext;uxSayNext=function(){if(CREW_RT.ui&&UX.q.length&&!UX.say){setTimeout(uxSayNext,1200);return}return un0()}}
 if(typeof sprShow==='function'){const ss0=sprShow;sprShow=function(l){if(CREW_RT.ui){setTimeout(()=>sprShow(l),1500);return}return ss0(l)}}
 const pre0=worldPre;worldPre=function(dt){pre0(dt);try{crewPose()}catch(e){}}}
/* sichtbare Arbeit: zur Anlage gedreht, über das Klemmbrett gebeugt, Kopf nickt mit dem Lesen */
function crewPose(){if(!crewOn())return;const S=crewS(),T=performance.now()/1000;
 for(const id of CREW_IDS){const o=S.ops[id],n=crewNpc(o);if(!n)continue;const work=o.st==='task'&&!o.mv&&!n.path.length&&o.cur;const c=n.m.glb;
  const hs=HSI['npc:'+n.id];if(hs&&!hs.crew){hs.crew=1;hs.lbl=()=>crewLabel(id)}
  if(work){n.look=false;const at=o.cur.at==='@P'?PL:(E[o.cur.at]?{x:E[o.cur.at].x,z:E[o.cur.at].z||0}:PLACES[o.cur.at]);if(at){let tr=Math.atan2(at.x-n.x,at.z-n.z),dr=tr-n.ry;while(dr>Math.PI)dr-=6.283;while(dr<-Math.PI)dr+=6.283;n.ry+=dr*.15;n.m.g.rotation.y=n.ry}
   const lean=.1+Math.sin(T*1.7+id.length)*.045;if(c&&c.root){c.root.rotation.x=lean}else{n.m.AR.rotation.x=-1.0+Math.sin(T*2.3)*.25;n.m.g.rotation.x=lean*.5}}
  else{if(c&&c.root)c.root.rotation.x*=.85;else n.m.g.rotation.x=0;if(o.st==='idle'&&!o.mv)n.look=true}}}
function crewLabel(id){const o=crewS().ops[id],c=CREW_OPS[id],tk=o.task?crewTask(o.task):null;
 const what=o.st==='away'?xL('chiamato altrove','weggerufen'):o.st==='pause'?xL('in pausa','in Pause'):!tk?xL('libero','frei'):tk.kind==='prep'?xL('prepara ','bereitet vor: ')+tk.eq:tk.kind==='correct'?xL('corregge ','korrigiert ')+tk.eq:tk.kind==='verify'?xL('verifica ','prüft ')+tk.eq:tk.kind==='verify-row'?xL('verifica ','prüft ')+tk.step:xL('mette in uso ','nimmt in Betrieb: ')+tk.eq;
 return c.name+' ('+c.initials+') · '+what}
function crewUi(rdt){const el=$('#crewr');if(!el)return;const S=crewS(),cur=CREW_RT.ui,busy=typeof GM!=='undefined'&&(GM.over||!GM.started);
 crewQueue();
 if(cur){cur.left-=rdt;const m=S.msgs.find(x=>x.id===cur.id);
  if(!m||cur.left<=0||m.st==='done'||m.st==='accepted'||m.st==='later'){el.classList.remove('on');CREW_RT.ui=null;if(m&&m.st==='shown')m.st='done'}return}
 if(busy)return;const m=S.msgs.find(x=>x.st==='new');if(!m)return;
 /* eine Stimme zur Zeit: nicht über Alex oder einen Funkspruch der Kollegen */
 const spr=document.getElementById('spr');if((typeof UX!=='undefined'&&UX.say)||(spr&&spr.classList.contains('on')))return;
 const req=crewReq(m),txt=acL(m.it,m.de),c=CREW_OPS[m.from];m.st=req?'open':'shown';m.tShow=crewNow();
 el.innerHTML=crewMsgHTML(m,c,txt,req);el.classList.add('on');CREW_RT.ui={id:m.id,voice:true,left:clamp(3+txt.length*.06,5,11)};crewBindBtns(el)}
function crewMsgHTML(m,c,txt,req){const refs=[...(m.ref.recs||[]),...(m.ref.tasks||(m.ref.task?[m.ref.task]:[]))].filter(Boolean);
 return `<i>${esc(c?c.initials:'?')}</i><div><small>${esc(c?c.name:crewName(m.from))} · ${esc(xL('radio di reparto','Betriebsfunk'))}${m.remind?' · '+esc(xL('promemoria','Erinnerung')):''}</small><b>${esc(txt)}</b>${refs.length?`<em>${esc(refs.join(' · '))}</em>`:''}${req?`<div class="cr-b"><button class="acc" data-cr="now" data-crid="${m.id}">${esc(xL('Adesso','Jetzt'))}</button><button data-cr="later" data-crid="${m.id}">${esc(xL('Più tardi','Später'))}</button></div>`:''}</div>`}
function crewBindBtns(root){for(const b of root.querySelectorAll('[data-cr]'))b.onclick=e=>{e.stopPropagation();crewAnswer(b.dataset.crid,b.dataset.cr);if(CREW_RT.ui&&CREW_RT.ui.id===b.dataset.crid){$('#crewr').classList.remove('on');CREW_RT.ui=null}crewQueue(true)}}
/* offene Anfragen (nach dem Funkspruch): kleine Liste unter dem Funk-Knopf, nie blockierend */
function crewQueue(force){const q=$('#crewq');if(!q)return;const S=crewS(),cur=CREW_RT.ui,L=S.msgs.filter(m=>m.st==='open'&&(!cur||cur.id!==m.id));
 const sig=L.map(m=>m.id).join(',')+LANG;if(!force&&q.dataset.s===sig)return;q.dataset.s=sig;q.hidden=!L.length;
 q.innerHTML=L.slice(-2).map(m=>{const c=CREW_OPS[m.from];return `<div class="crq"><b>${esc(c?c.initials:'?')}</b><span>${esc(acL(m.it,m.de))}</span><div class="cr-b"><button class="acc" data-cr="now" data-crid="${m.id}">${esc(xL('Adesso','Jetzt'))}</button><button data-cr="later" data-crid="${m.id}">${esc(xL('Più tardi','Später'))}</button></div></div>`}).join('');crewBindBtns(q)}
function crewCardOp(id){const o=crewS().ops[id],c=CREW_OPS[id],mine=crewS().msgs.filter(m=>crewReq(m)&&m.st!=='done'&&m.from===id);
 card({title:c.name+' ('+c.initials+')',sub:crewRole(c.role)+' · '+xL('qualifiche','Qualifikationen')+': '+c.quals.join(', '),
  body:`<div class="insq"><div class="who">${esc(c.initials)}</div><div class="bubble">${esc(crewLabel(id))}</div></div>`+(mine.length?`<div class="opts">${mine.map(m=>`<button class="opt" data-crm="${m.id}"><span>${esc(acL(m.it,m.de))}</span></button>`).join('')}</div>`:'')+`<p class="qs">${esc(xL('Persone e firme simulate (iniziali e ora), non firme elettroniche convalidate.','Simulierte Personen und Visa (Initialen und Zeit), keine validierten elektronischen Signaturen.'))}</p>`,
  after:()=>$$('#card [data-crm]').forEach(b=>b.onclick=()=>{crewAnswer(b.dataset.crm,'now');closeCard()}),btns:[{l:'OK',c:'big'}]})}
/* Zweitkontrolle durch den Spieler: erfasst gegen vor Ort, jeder Punkt muss angesehen sein (kein blindes Visum) */
function crewVerifyCard(recId){const rec=cpRec(recId);if(!rec)return;const sel={},S=crewS();
 const seen=()=>crewPlant()?{}:(S.sh.insp[recId+'|'+CREW_P]||{});
 const draw=()=>{const sn=seen();return `<p class="qs">${esc(xL('Confronta ogni valore registrato con ciò che vedi sull’apparecchio. Conferma solo dopo aver guardato tutti i punti.','Vergleiche jeden erfassten Wert mit dem, was du an der Anlage siehst. Bestätige erst, wenn du alle Punkte angesehen hast.'))}</p>
  <table class="crv"><tr><th>${esc(xL('Punto','Prüfpunkt'))}</th><th>${esc(xL('Registrato','Erfasst'))}</th><th>${esc(xL('Sul posto','Vor Ort'))}</th><th>${esc(xL('Non corrisponde','Stimmt nicht'))}</th></tr>
  ${Object.keys(rec.values).map(k=>{const v=rec.values[k];return `<tr><td>${esc(crewItemName(k))}</td><td>${esc(crewValTxt(k,v.recorded))}<br><small>${esc(crewInit(crewFromPid(v.by)))}</small></td><td>${sn[k]!=null?`<span class="obs">${esc(crewValTxt(k,crewObserve(rec.eq,k)))}</span>`:`<button class="b" data-cri="${k}">${esc(xL('Guarda','Ansehen'))}</button>`}</td><td><input type="checkbox" data-crk="${k}" ${sel[k]?'checked':''} aria-label="${esc(crewItemName(k))}"></td></tr>`}).join('')}</table>`};
 const bind=()=>{$$('#card [data-cri]').forEach(b=>b.onclick=()=>{crewPlayerInspect(recId,b.dataset.cri);$('#card .cbd').innerHTML=draw();bind()});$$('#card [data-crk]').forEach(b=>b.onchange=()=>{sel[b.dataset.crk]=b.checked})};
 const marks=()=>Object.keys(sel).filter(k=>sel[k]);
 card({title:xL('Seconda verifica','Zweitkontrolle')+' · '+rec.eq,sub:rec.id+' · '+xL('eseguito da ','durchgeführt von ')+crewPerf(rec).map(p=>crewName(crewFromPid(p))).join(', ')+' · '+xL('visto simulato','simuliertes Visum'),wide:1,body:draw(),after:bind,
  btns:[{l:acL('Più tardi','Später')},{l:acL('Leggi il cartellino','Statusschild lesen'),fn:()=>{setTimeout(()=>cardTag(rec.eq),30)}},
   {l:acL('Respingi','Ablehnen'),c:'ko',fn:()=>{const r=crewPlayerVerify(recId,'rejected',marks());if(!r.ok)return r.msg;toast(xL('Respinto: il collega corregge','Abgelehnt: wird korrigiert'))}},
   {l:acL('Conferma e metti il visto','Bestätigen und visieren'),c:'big',fn:()=>{if(marks().length)return xL('Hai segnato un punto che non corrisponde: respingi','Du hast einen Punkt als falsch markiert: ablehnen');const r=crewPlayerVerify(recId,'confirmed',[]);if(!r.ok)return r.msg;if(typeof pop==='function')pop(xL('Secondo visto messo su ','Zweites Visum gesetzt: ')+rec.eq)}}]})}
function crewReport(){const s=crewS().score,ops=CREW_IDS.map(id=>crewS().tasks.filter(x=>x.by===id&&x.state==='done').length);
 return '<h4>'+esc(xL('Lavoro di squadra','Zusammenarbeit im Team'))+'</h4><p>'+esc(xL('Attività svolte dai colleghi','Aufgaben der Kolleginnen und Kollegen'))+': '+CREW_IDS.map((id,i)=>CREW_OPS[id].initials+' '+ops[i]).join(' · ')+
  ' · '+esc(xL('righe verificate dai colleghi','Zeilen von Kollegen geprüft'))+': '+s.rows+' ('+esc(xL('respinte','abgelehnt'))+' '+s.rowsRej+')</p><p>'+esc(xL('Tue seconde verifiche','Deine Zweitkontrollen'))+': '+s.v2+' · '+esc(xL('corrette','richtig bestätigt'))+' '+s.v2ok+' · '+esc(xL('errori trovati','Fehler gefunden'))+' '+s.caught+' · '+esc(xL('errori sfuggiti','Fehler übersehen'))+' '+s.missed+' · '+esc(xL('rifiuti senza motivo','Ablehnungen ohne Grund'))+' '+s.falseRej+' · '+esc(xL('tentativi di visto senza guardare','Visum-Versuche ohne Ansehen'))+' '+s.blind+'</p><p>'+esc(xL('Rinvii','Verschoben'))+': '+s.later+' · '+esc(xL('Escalation al capoturno','Eskalationen an Schichtleitung'))+': '+s.esc+' · '+esc(xL('Apparecchi bloccati per errori sfuggiti','Anlagen gesperrt wegen übersehener Fehler'))+': '+Math.round(s.blockMin)+' min</p>'}

/* ---------- Anschluss: startet mit dem Feld, läuft mit dem Feld ---------- */
{const fs0=fieldStart;fieldStart=function(){fs0();FLD.crew=null;CREW_RT.bound=null}
 const ft0=fieldTick;fieldTick=function(dt,rdt){ft0(dt,rdt);try{crewTick(dt||0,rdt||0)}catch(e){if(typeof console!=='undefined')console.error('crew',e)}}}
if(typeof window!=='undefined')window.CREWDBG={CREW_OPS,crewS:()=>FLD.crew,crewTasks,crewObserve,cpRec};
if(typeof module!=='undefined'&&typeof window==='undefined')module.exports={CREW_OPS,CREW_TPL,CREW_EQT,CREW_ERRS,crewStart,crewTick,crewDistribute,crewReserve,crewRelease,crewTasks,crewTask,crewTaskAdd,crewObserve,crewValOk,crewCorrupt,crewShView,crewShCheck,crewShSign1,crewShInspect,crewShVerify,crewVerifyRow,crewPlayerVerify,crewPlayerInspect,crewAnswer,crewSchedule,crewRowCheck,crewPerf,cpRec};

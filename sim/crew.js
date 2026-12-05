/* ================= CREW: Kolleginnen und Kollegen im Betrieb (sim/crew.js) =================
   Simulierte Personen (OPS aus sim/plant.js) mit Rolle, Qualifikation, Ort, Auftrag und Verfügbarkeit.
   Trainings-Simulation: erfundene Namen, simuliertes Visum (Kürzel + Zeit), keine elektronische Unterschrift,
   keine Freigabe (Freigabe = QA). Keine Betriebsdaten.
   Prinzip: deterministische Zustandsmaschine pro Person auf der gemeinsamen Aufgabentafel von sim/plant.js
   (taskBoard / taskReserve / taskRelease / taskDone). Reservierung verhindert Doppelarbeit, Qualifikation wird geprüft,
   an einer Anlage arbeitet nur eine Person. Der Zustand ändert sich erst, wenn die Person vor Ort ist und die
   Arbeitszeit (Simulationsminuten) abgelaufen ist (eqCheck, eqSign1, eqInspect, eqVerify).
   Kolleginnen und Kollegen urteilen wahrheitsgemäss nach dem, was an der Anlage zu sehen ist (Evidenz in eqView).
   EINE dokumentierte Ausnahme (Szenario, CREW_ERR): an einer Anlage ist die Reinigungsgültigkeit abgelaufen und die
   Person, die sie vorbereitet, übersieht es. Die Zweitkontrolle des Spielers soll es finden; wird es übersehen,
   findet es die Schichtleitung bei der Stichprobe: Anlage gesperrt, Korrektur, neue Prüfung, Verzögerung.
   Auch das Visum einer Kollegin, eines Kollegen ist keine Garantie: deshalb gibt es die Zweitkontrolle.
   Zweitkontrolle von Batch-Record-Zeilen (ver:1): eine Kollegin/ein Kollege geht hin, prüft, visiert oder lehnt mit Grund ab
   (ersetzt die frühere automatische OP2-Signatur). Zustand: FLD.crew (mit dem Spielstand gespeichert). */

/* Aussehen und Standort (die Identität und Qualifikation steht in OPS, sim/plant.js) */
const CREW_LOOK={OP2:{npc:'op2',home:{x:-9.2,z:7.2,fl:0},off:-.75},
 OP3:{npc:'op3',home:{x:12.4,z:6.6,fl:0},off:.75,suit:0x2b5d46,wear:{top:0x2b5d46,helm:0xf2c200,glasses:1,gloves:0x4a5560,det:1,badge:0x2f5d8a,skin:0xe8c9b0,hair:0x3b2a1e,h:.97}},
 OP4:{npc:'op4',home:{x:-4.6,z:6.8,fl:0},off:1.4,suit:0x24507f,wear:{top:0x24507f,helm:0xf2c200,glasses:1,gloves:0x4a5560,det:1,badge:0x2f5d8a,skin:0xd9b99f,hair:0x2a2420,h:1.03}},
 SL1:{npc:'sl',home:{x:6.6,z:10.9,fl:0},off:-1.5,suit:0x39424d,wear:{top:0x39424d,helm:0xffffff,glasses:1,gloves:0x4a5560,det:1,badge:0xc4372b,skin:0xf0d6c2,hair:0x8a8a86,h:.99}}};
const crewIds=()=>typeof OPS==='object'?Object.keys(CREW_LOOK).filter(id=>OPS[id]):[];
const crewMe=()=>(typeof F!=='undefined'&&F.sig&&F.sig.op)||'OP1';
const crewIsMe=id=>id===crewMe();
function crewName(id){const o=typeof OPS==='object'&&OPS[id];if(o)return o.name+' ('+o.initials+')';return crewIsMe(id)?((typeof GM!=='undefined'&&GM.name)||id):String(id)}
const crewIni=id=>{const o=typeof OPS==='object'&&OPS[id];return o?o.initials:id};
const crewFirst=id=>{const o=typeof OPS==='object'&&OPS[id];return o?o.name.split(' ')[0]:id};
const crewQ=(id,q)=>{const o=typeof OPS==='object'&&OPS[id];return !!o&&o.quals.includes(q)};
const crewRole=r=>r==='shift-lead'?xL('Capoturno','Schichtleiterin'):r==='qa'?'QA':xL('Operatore','Operator/in');
/* Accelerate only guided development previews. Normal practice/exams retain process time. */
function crewDemoFast(){return typeof GM!=='undefined'&&GM.started&&!GM.over&&typeof MODE!=='undefined'&&MODE==='guided'&&GM.demoFast!==false}
function crewWorkDelta(dt,rdt){return crewDemoFast()?(SIM.paused?0:Math.min(.25,Math.max(0,rdt||0))*3):dt}
function crewAbsenceSeconds(minutes){return crewDemoFast()?3:minutes*60}
/* Arbeitszeit je Prüfpunkt (Simulationsminuten; Annahme für das Training) */
const CREW_MIN={ident:1,clean:1.5,area:1.5,tcal:1.5,psv:2,gnd:1,seal:1.5,h2det:2,ancal:1.5,n2:1,balcal:1.5,pcal:1.5,lccal:1.5};
/* das eine geplante Versehen (Szenario): Anlage, Prüfpunkt, Weltzustand, der den Mangel erzeugt */
const CREW_ERR={id:'E1',eq:'R3',k:'clean',setup:()=>{if(FLD.tagInfo&&FLD.tagInfo.R3)FLD.tagInfo.R3.valid='30.11.2026'}};
/* Verfügbarkeit: an Ereignisse gebunden (deterministisch). OP2 wird nach dem 3. Prüfpunkt weggerufen; OP3 macht um 09:00 Znüni */
const CREW_AV=[{op:'OP2',on:{items:3},dur:20,why:'away'},{op:'OP3',on:{clock:540},dur:15,why:'pause'}];

/* ---------- Zustand ---------- */
const CREW_RT={bound:null,hooked:false,ui:null,sub:false};
function crewFresh(o){o=o||{};const ops={};for(const id of crewIds()){const h=CREW_LOOK[id].home;ops[id]={id,st:'idle',mv:0,x:h.x,z:h.z,fl:h.fl,task:null,left:0,eta:0,until:null,why:null,n:0,pre:null,dest:null,arr:0,cur:null}}
 return {v:2,t0:SIM.t,ops,loc:[],msgs:[],n:0,v2wait:[],v2since:null,err:o.err===null?null:{id:CREW_ERR.id,eq:CREW_ERR.eq,k:CREW_ERR.k,applied:false},
  av:CREW_AV.map(a=>Object.assign({done:false},a)),score:{rows:0,rowsRej:0,later:0,esc:0,blockMin:0,blockAt:{},caught:0,missed:0},log:[]}}
const crewS=()=>FLD.crew;
const crewNow=()=>SIM.t;
const crewPlant=()=>typeof eqView==='function'&&typeof taskBoard==='function'&&!!FLD.plant&&!!FLD.plant.on;
const crewOn=()=>!!FLD.on&&!!FLD.crew;

/* ---------- Aufgaben: Tafel von plant.js plus lokale (Zeilenprüfung, Stichprobe) ---------- */
function crewLocAdd(o){const S=crewS(),tk=Object.assign({id:'CT-'+(++S.n),assignee:null,reservedBy:null,state:'open',prio:1,t:crewNow(),local:1},o);S.loc.push(tk);return tk}
function crewTasks(){const L=crewS().loc.slice();if(crewPlant())for(const x of taskBoard())L.push(x);return L}
const crewTask=id=>crewTasks().find(x=>x.id===id)||null;
const crewKey=k=>String(k).split('.').pop();
function crewRec(id){return crewPlant()?(FLD.plant.rec.find(r=>r.id===id)||null):null}
function crewReserve(tk,op){if(tk.local){if(tk.state!=='open')return {ok:false};if(tk.assignee&&tk.assignee!==op)return {ok:false};tk.state='reserved';tk.reservedBy=op;return {ok:true}}
 return taskReserve(tk.id,op)}
function crewRelease(tk,op){if(!tk)return;if(tk.local){if(tk.state==='reserved'||tk.state==='active'){tk.state='open';tk.reservedBy=null}return}try{taskRelease(tk.id,op)}catch(e){}}
function crewDone(tk,op){if(!tk)return;if(tk.local){tk.state='done';tk.by=op;tk.tDone=crewNow();return}try{taskDone(tk.id,op)}catch(e){}}
/* Neuverteilung einer noch nicht begonnenen Aufgabe (API-Wunsch an plant.js: taskReassign; bis dahin nur die Zuweisung umschreiben) */
function crewReassign(tk,to){if(!tk||tk.state!=='open'||tk.reservedBy)return false;if(tk.local){tk.assignee=to;return true}
 if(typeof taskReassign==='function'){const r=taskReassign(tk.id,to);return !!(r&&r.ok)}tk.assignee=to;return true}
/* an einer Anlage arbeitet nur eine Person mit einer exklusiven Aufgabe */
function crewConflict(tk,op){if(!tk.eq||tk.kind==='verify-row')return false;return crewTasks().some(x=>x!==tk&&x.eq===tk.eq&&x.kind!=='verify-row'&&(x.state==='reserved'||x.state==='active')&&x.reservedBy&&x.reservedBy!==op)}
const crewTaskQual=tk=>tk.kind==='prep'||tk.kind==='correct'?(typeof TPL!=='undefined'&&TPL[tk.tpl]?TPL[tk.tpl].qual:'?'):tk.kind==='audit'?'shift-lead':'verify';
function crewCan(op,tk){const q=crewTaskQual(tk);if(q==='shift-lead')return !!OPS[op]&&OPS[op].role==='shift-lead';if(!crewQ(op,q))return false;
 if((tk.kind==='prep'||tk.kind==='correct')&&typeof EQ!=='undefined'&&EQ[tk.eq]&&!EQ[tk.eq].templates.every(tp=>crewQ(op,TPL[tp].qual)))return false;
 if(tk.kind==='verify'){const r=crewRec(tk.rec);if(r&&r.by===op)return false}
 if(tk.kind==='verify-row'&&String(tk.excl||'').toUpperCase()===op.toUpperCase())return false;return true}

/* ---------- Szenario ---------- */
function crewStart(o){o=o||{};FLD.crew=crewFresh(o);const S=FLD.crew;
 if(typeof plantCrew==='function')plantCrew(true);   /* der Ersatz-Kollege von plant.js schweigt: hier arbeiten Personen */
 crewSub();
 const phA=o.prep!=null?o.prep:(typeof ST!=='undefined'&&ST[SIM.stepI]&&ST[SIM.stepI].ph==='A');
 if(!phA||!crewPlant())S.err=null;else if(S.err)CREW_ERR.setup();   /* der Mangel existiert in der Welt, nicht nur im Datensatz */
 crewNote('start');return S}
/* Ereignisse von plant.js abonnieren (einmal; auch nach dem Laden eines Spielstands) */
function crewSub(){if(typeof plantOn!=='function'||CREW_RT.sub)return;CREW_RT.sub=true;for(const ev of['verify-request','verified','rejected','assigned'])plantOn(ev,x=>{try{crewOnEvent(ev,x)}catch(e){if(typeof console!=='undefined')console.error('crew',ev,e)}})}
function crewNote(txt){const S=crewS();S.log.push({t:crewNow(),txt});if(S.log.length>80)S.log.shift()}

/* ---------- Ereignisse von plant.js ---------- */
function crewOnEvent(ev,x){const S=crewS();if(!S||!FLD.on)return;
 if(ev==='verify-request'){if(x.assignee&&crewIsMe(x.assignee)&&!crewIsMe(x.by)){if(!S.v2wait.includes(x.rec))S.v2wait.push(x.rec);if(S.v2since==null)S.v2since=crewNow()}return}
 if(ev==='rejected'){const r=crewRec(x.rec);if(!r)return;const d=(x.disc||[])[0];
  if(crewIsMe(r.by)&&OPS[x.by]){crewSay(x.by,'Su '+r.eq+' un parametro non torna'+(d?': '+crewItemName(r.eq,d.k)+(d.obs?' ('+d.obs+')':''):'')+'. Puoi guardarlo tu?',
    'Bei '+r.eq+' stimmt ein Parameter nicht'+(d?': '+crewItemName(r.eq,d.k)+(d.obs?' ('+d.obs+')':''):'')+'. Kannst du dir das anschauen?','look',{recs:[r.id],eq:r.eq})}
  else if(OPS[r.by]&&crewIsMe(x.by)){const er=S.err;if(er&&er.rec===r.id&&(x.disc||[]).some(q=>crewKey(q.k)===er.k))S.score.caught++;
   crewSay(r.by,'Grazie, guardo subito '+r.eq+' e correggo con una nuova registrazione.','Danke, ich schaue mir '+r.eq+' gleich an und korrigiere mit einer neuen Aufzeichnung.','info',{recs:[r.id],eq:r.eq})}return}
 if(ev==='verified'){const r=crewRec(x.rec);if(!r)return;const er=S.err;
  /* Stichprobe der Schichtleitung an dem Datensatz mit dem geplanten Versehen, wenn der Spieler ihn bestätigt hat */
  if(er&&er.rec===r.id&&crewIsMe(x.by)){S.score.missed++;crewLocAdd({kind:'audit',eq:r.eq,rec:r.id,prio:6,assignee:'SL1'})}return}
 if(ev==='assigned'){crewNote('assigned '+x.task+' '+x.op);return}}

/* ---------- Bewegung ---------- */
function crewNpc(o){const id=CREW_LOOK[o.id].npc;return typeof NPC!=='undefined'&&NPC[id]?NPC[id]:null}
function crewPlace(eq,op){const p=PLACES[eq]||PLACES.sala,off=(CREW_LOOK[op]||{}).off||0;return {x:p.x+off,z:p.z,fl:p.fl}}
function crewTravelSpeed(distance,urgent){
 const base=crewDemoFast()?1.8:1.35;
 return crewDemoFast()&&urgent&&Number.isFinite(distance)?Math.max(base,Math.min(10,distance/4.5)):base;
}
function crewSetTravelSpeed(o,n){
 if(!n.crewTrip)return;
 const urgent=[o.task,o.pre].some(id=>{const k=id&&crewTask(id)?.kind;return k==='verify'||k==='verify-row'});
 n.v=crewTravelSpeed(n.crewTrip.distance,urgent);
}
function crewGo(o,to){o.dest={x:to.x,z:to.z,fl:to.fl};o.mv=1;o.arr=0;const n=crewNpc(o);
 if(n&&typeof npcGo==='function'){n.look=false;const seconds=npcGo(n.id,o.dest,0,()=>{o.arr=1});n.crewTrip={distance:seconds*n.v};crewSetTravelSpeed(o,n);o.eta=null}
 else o.eta=(Math.abs(to.x-o.x)+Math.abs(to.z-o.z)+Math.abs(to.fl-o.fl)*22)/1.9;if(crewDemoFast()&&o.eta!=null)o.eta=Math.min(o.eta,3.2)}
function crewMoveTick(o,rdt){if(!o.mv)return;const n=crewNpc(o);
 if(n&&o.eta==null){crewSetTravelSpeed(o,n);o.x=n.x;o.z=n.z;o.fl=n.fl;if(o.arr||!n.path.length){o.mv=0;o.arr=0;o.ja=1;delete n.crewTrip}return}
 if(o.eta==null)o.eta=0;o.eta-=rdt;if(o.eta<=0){o.mv=0;o.ja=1;o.x=o.dest.x;o.z=o.dest.z;o.fl=o.dest.fl}}
const crewAt=(o,p)=>!o.mv&&Math.abs(o.x-p.x)<.6&&Math.abs(o.z-p.z)<.6&&o.fl===p.fl;
/* Sicherheit: nie an einer Anlage unter LOTO, in Instandhaltung oder in einer Alarmzone */
function crewSafe(eq){if(!eq)return true;if(FLD.lock&&FLD.lock[eq])return false;
 for(const k in FLD.fix||{}){const f=FLD.fix[k];if(f&&f.eq===eq&&(f.st==='loto'||f.st==='wait'))return false}
 if(eq==='HY1'&&FLD.fix&&FLD.fix.h2leak&&FLD.fix.h2leak.st!=='done')return false;return true}

/* ---------- Planer ---------- */
const crewLoad=id=>crewTasks().filter(x=>x.assignee===id&&!['done','cancelled'].includes(x.state)).length;
/* Anlage mit Befund (ko): wartet auf die Behebung; plant.js öffnet den Punkt wieder, wenn sich die Welt ändert */
const crewKo=eq=>{const v=eqView(eq);return !!v&&v.items.some(i=>i.st==='ko')};
const crewDepsOk=tk=>typeof plDepsOk==='function'?plDepsOk(tk):true;
function crewCands(op){const now=crewNow();return crewTasks().filter(tk=>tk.state==='open'&&(!tk.assignee||tk.assignee===op)&&
  ['prep','correct','verify','verify-row','audit'].includes(tk.kind)&&(tk.kind!=='prep'&&tk.kind!=='correct'||tk.assignee===op&&!crewKo(tk.eq))&&crewSafe(tk.eq)&&
  /* die Schichtleitung prüft nur, wenn zugeteilt oder wenn seit 4 min niemand übernimmt */
  (op!=='SL1'||tk.assignee==='SL1'||now-(tk.t||0)>=4)&&crewCan(op,tk)&&!crewConflict(tk,op)&&(tk.local||!tk.deps||!tk.deps.length||crewDepsOk(tk)))
 .sort((a,b)=>Number(crewPlayerVerify(b))-Number(crewPlayerVerify(a))||((b.prio||0)>=8)-((a.prio||0)>=8)||(b.assignee===op)-(a.assignee===op)||(a.kind==='verify'?0:1)-(b.kind==='verify'?0:1)||(a.prio||0)-(b.prio||0)||(a.t||0)-(b.t||0)||(a.id<b.id?-1:1))}
/* Aufgaben für Personen, die nicht in dieser Schicht sind (z. B. OP5 der Vorschicht): an eine anwesende qualifizierte Person */
function crewOrphans(){const here=crewIds();for(const x of crewTasks()){if(x.local||!(x.kind==='prep'||x.kind==='correct')||x.state!=='open'||!x.assignee||crewIsMe(x.assignee)||here.includes(x.assignee))continue;
 const to=here.filter(id=>id!=='SL1'&&crewFree(id)&&crewCan(id,x)).sort((p,q)=>crewLoad(p)-crewLoad(q)||(p<q?-1:1))[0];if(to&&crewReassign(x,to))crewNote('orphan '+x.id+' '+x.eq+' -> '+to)}}
/* Recover an interrupted or missing assignment without touching either signature. */
const crewPlayerVerify=tk=>tk.kind==='verify'&&crewRec(tk.rec)?.status==='awaiting-v2'&&crewIsMe(crewRec(tk.rec).by);
function crewRecoverVerify(r){if(!crewPlant()||!r||r.status!=='awaiting-v2'||!crewIsMe(r.by)||FLD.plant.eqs[r.eq]?.rec!==r.id)return null;
 const S=crewS();let tk=plOpenTasks(r.eq,'verify').find(x=>x.rec===r.id);
 if(!tk){tk=plNewTask('verify',r.eq,r.tpl,{rec:r.id,prio:PLROUTE.indexOf(r.eq)});crewNote('restored verify '+r.id)}
 const owner=tk.reservedBy,worker=owner&&S.ops[owner];
 if(owner&&(!worker||worker.st!=='task'||worker.task!==tk.id||!crewCan(owner,tk))){crewRelease(tk,owner);crewNote('released stale verify '+r.id)}
 if(!tk.reservedBy&&['reserved','active'].includes(tk.state))tk.state='open';
 if(tk.state==='open'&&tk.assignee&&(!S.ops[tk.assignee]||!crewCan(tk.assignee,tk)||!crewFree(tk.assignee)))crewReassign(tk,null);
 return tk}
function crewRequestVerify(id){const r=eqView(id)?.record;if(!crewOn()||!crewRecoverVerify(r))return {ok:false,msg:xL('Nessuna seconda verifica propria in sospeso','Keine eigene Zweitkontrolle ausstehend')};
 if(!SIM.paused)crewSchedule();return {ok:true,msg:SIM.paused?xL('Richiesta registrata. Riprendi il tempo.','Anfrage erfasst. Zeit fortsetzen.'):!crewSafe(id)?xL('Richiesta registrata. Attendi la messa in sicurezza.','Anfrage erfasst. Sicherheitsfreigabe abwarten.'):xL('Richiesta registrata: verifica indipendente del collega.','Anfrage erfasst: unabhängige Zweitkontrolle durch Kollegen.')}}
/* Reconcile NPC reservations from interrupted jobs/saves, including row checks. Never release a player's reservation. */
function crewRecoverReservations(){const S=crewS();for(const tk of crewTasks()){const by=tk.reservedBy;if(!by||crewIsMe(by)||!['open','reserved','active'].includes(tk.state))continue;const o=S.ops[by];if(o&&o.st==='task'&&o.task===tk.id&&crewCan(by,tk))continue;crewRelease(tk,by);if(tk.reservedBy===by)tk.reservedBy=null;if(tk.state==='reserved'||tk.state==='active')tk.state='open';crewNote('released orphan '+tk.id)}}
function crewSchedule(){const S=crewS();crewRecoverReservations();if(crewPlant())for(const r of FLD.plant.rec)if(r.status==='awaiting-v2'&&crewIsMe(r.by))crewRecoverVerify(r);crewOrphans();
 /* wer am wenigsten zugeteilt hat und am wenigsten vorbereiten kann, nimmt zuerst (Prüfende entlasten die Vorbereitenden) */
 const ids=crewIds().slice().sort((a,b)=>crewLoad(a)-crewLoad(b)||OPS[a].quals.length-OPS[b].quals.length||(a<b?-1:1));
 for(const id of ids){const o=S.ops[id];if(!o||o.st!=='idle'||o.mv)continue;for(const c of crewCands(id)){const r=crewReserve(c,id);if(r&&r.ok!==false){crewBegin(o,c);break}}}
 /* dringende Zeilenprüfung: arbeiten alle, unterbricht eine Person nach dem laufenden Punkt */
 for(const tk of crewTasks().filter(x=>x.state==='open'&&(x.local&&x.prio>=8||crewPlayerVerify(x))&&crewSafe(x.eq))){if(ids.some(id=>S.ops[id].pre===tk.id))continue;
  const w=ids.map(id=>S.ops[id]).find(o=>{const cur=crewTask(o.task);return o.id!=='SL1'&&o.st==='task'&&!o.pre&&(!tk.assignee||tk.assignee===o.id)&&crewCan(o.id,tk)&&!crewConflict(tk,o.id)&&cur&&!crewPlayerVerify(cur)&&(crewPlayerVerify(tk)?['prep','correct'].includes(cur.kind):(cur.prio||0)<8)});if(w)w.pre=tk.id}}

/* ---------- Ausführung: eine Einheit = ein Prüfpunkt / eine Evidenz / ein Prüfort ---------- */
function crewBegin(o,tk){o.st='task';o.task=tk.id;o.unit=0;o.left=0;o.pre=null;o.cur=null;if(tk.local)tk.state='active';
 if(tk.kind==='prep'&&tk.from&&tk.from!==o.id){crewSay(o.id,'Prendo io '+tk.eq+' da '+crewFirst(tk.from)+'.','Ich übernehme '+tk.eq+' von '+crewFirst(tk.from)+'.','info',{task:tk.id,eq:tk.eq});tk.from=null}
 if(tk.kind==='verify-row'){const w=crewRowStops(tk)[0];crewSay(o.id,'Faccio io la seconda verifica di '+tk.step+(w&&w!=='@P'?' a '+w:'')+'.','Ich übernehme die Zweitkontrolle von '+tk.step+(w&&w!=='@P'?' bei '+w:'')+'.','info',{task:tk.id,step:tk.step})}
 if(tk.kind==='verify'){const r=crewRec(tk.rec);if(r&&crewIsMe(r.by))crewSay(o.id,'Faccio io la seconda verifica su '+tk.eq+'.','Ich übernehme die Zweitkontrolle bei '+tk.eq+'.','info',{task:tk.id,recs:[tk.rec],eq:tk.eq})}
 crewNext(o,tk)}
function crewRowStops(tk){const m={A1:['@P'],J4:['@P'],J6:['@P'],B1:['mag'],B3:['WB1'],B4:['WB1'],B5:['fusti'],IDR3:['CS1'],IDR4:['CS1'],E3:['CS2'],E4:['CS2'],E6:['CS2']};const s=ST.find(x=>x.id===tk.step)||{};
 return (m[tk.step]||[s.eq]).filter(x=>x==='@P'||PLACES[x])}
function crewUnits(o,tk){
 if(tk.kind==='prep'||tk.kind==='correct'){const v=eqView(tk.eq);return v?v.items.filter(i=>i.st==='open').map(i=>({at:tk.eq,k:i.key,min:CREW_MIN[i.k]||1.5})):[]}
 if(tk.kind==='verify'){const r=crewRec(tk.rec);if(!r||r.status!=='awaiting-v2')return [];const seen=((FLD.plant.insp[r.id]||{})[o.id])||{};return Object.keys(r.values).filter(k=>!seen[k]).map(k=>({at:tk.eq,k,min:CREW_VMIN.item}))}
 if(tk.kind==='verify-row')return crewRowStops(tk).slice(o.unit||0).map(a=>({at:a,min:CREW_VMIN.row}));
 if(tk.kind==='audit')return o.unit?[]:[{at:tk.eq,min:3}];return []}
/* second check: minutes of simulated time per inspected item / per batch-record stop (owner 2026-12-03: the colleague who comes to
   verify took too long; 1 → 0,6 and 2 → 1,2 min, still one look at every item, nothing skipped) */
const CREW_VMIN={item:.6,row:1.2};
function crewNext(o,tk){const u=crewUnits(o,tk)[0];if(!u){crewFinish(o,tk);return}
 const p=u.at==='@P'?{x:(typeof PL!=='undefined'?PL.x:0)+.9,z:(typeof PL!=='undefined'?PL.z:0)+.6,fl:typeof PL!=='undefined'?PL.fl:0}:crewPlace(u.at,o.id);
 o.cur=u;o.left=u.min;if(!crewAt(o,p))crewGo(o,p)}
function crewTaskTick(o,dt){const tk=crewTask(o.task);if(!tk||tk.state==='cancelled'||tk.state==='done'||tk.reservedBy!==o.id){o.st='idle';o.task=null;o.cur=null;return}
 if(o.mv||dt<=0)return;if(o.ja){o.ja=0;return}   /* die Arbeit beginnt erst nach der Ankunft */
 if(!crewSafe(tk.eq)){crewRelease(tk,o.id);crewSay(o.id,tk.eq+' è bloccato per sicurezza: mi fermo e aspetto.',tk.eq+' ist aus Sicherheitsgründen gesperrt: ich unterbreche und warte.','info',{task:tk.id,eq:tk.eq});o.st='idle';o.task=null;o.cur=null;return}
 o.left-=dt;if(o.left>0)return;crewUnit(o,tk);if(o.st!=='task')return;
 if(o.pre){const p=crewTask(o.pre);o.pre=null;if(p&&p.state==='open'&&(!p.assignee||p.assignee===o.id)&&crewSafe(p.eq)&&crewCan(o.id,p)&&!crewConflict(p,o.id)&&(p.local||!p.deps||!p.deps.length||crewDepsOk(p))){crewRelease(tk,o.id);o.st='idle';o.task=null;o.cur=null;const r=crewReserve(p,o.id);if(r&&r.ok!==false){crewBegin(o,p);return}}}
 if(o.st==='task')crewNext(o,crewTask(o.task))}
/* eine Einheit ist fertig: jetzt (erst jetzt) ändert sich der Anlagenzustand */
function crewUnit(o,tk){const S=crewS(),u=o.cur||{};
 if(tk.kind==='prep'||tk.kind==='correct'){const v=eqView(tk.eq),it=v&&v.items.find(i=>i.key===u.k);if(!it||it.st!=='open')return;
  const bad=(it.facts||[]).filter(f=>f[2]),er=S.err;let val=bad.length?'ko':'ok';
  if(bad.length&&tk.kind==='prep'&&er&&!er.applied&&er.eq===tk.eq&&er.k===it.k){val='ok';er.applied=true;er.by=o.id}   /* das dokumentierte Versehen */
  const r=eqCheck(tk.eq,u.k,o.id,val);o.n++;
  if(r&&r.ok&&val==='ko'){/* Befund: melden statt überschreiben; die Aufgabe wartet auf die Behebung */
   crewRelease(tk,o.id);o.st='idle';o.task=null;o.cur=null;
   crewSay(o.id,'Su '+tk.eq+' un parametro non va: '+it.name+' ('+bad.map(f=>f[0]+': '+f[1]).join('; ')+'). Puoi guardarlo tu?','Bei '+tk.eq+' stimmt ein Parameter nicht: '+it.name+' ('+bad.map(f=>f[0]+': '+f[1]).join('; ')+'). Kannst du dir das anschauen?','look',{task:tk.id,eq:tk.eq});return}
  if(r&&!r.ok&&!r.repeat){crewRelease(tk,o.id);o.st='idle';o.task=null;o.cur=null;crewNote('check refused '+tk.eq+' '+r.msg);return}
  crewAvailCheck(o);return}
 if(tk.kind==='verify'){eqInspect(tk.rec,u.k,o.id);return}
 o.unit=(o.unit||0)+1}
function crewFinish(o,tk){const S=crewS();o.st='idle';o.task=null;o.cur=null;
 if(tk.kind==='prep'||tk.kind==='correct'){const r=eqSign1(tk.eq,o.id);if(!r||!r.ok){crewRelease(tk,o.id);crewNote('sign1 refused '+tk.eq+' '+(r&&r.msg));return}
  const rec=crewRec(r.recId);if(S.err&&S.err.applied&&!S.err.rec&&S.err.eq===tk.eq)S.err.rec=r.recId;
  if(rec&&rec.corrects){const i=S.v2wait.indexOf(r.recId);if(i>=0)S.v2wait.splice(i,1);if(!S.v2wait.length)S.v2since=null;
   crewSay(o.id,'Ho corretto '+tk.eq+' ('+r.recId+' sostituisce '+rec.corrects+'). Puoi ricontrollare e mettere il secondo visto?','Ich habe '+tk.eq+' korrigiert ('+r.recId+' ersetzt '+rec.corrects+'). Kannst du nochmals kontrollieren und das zweite Visum setzen?','verify',{recs:[r.recId],eq:tk.eq})}
  return}
 if(tk.kind==='verify'){const r=crewRec(tk.rec);if(!r||r.status!=='awaiting-v2')return;const I=(FLD.plant.insp[r.id]||{})[o.id]||{};
  const disc=Object.keys(r.values).filter(k=>r.values[k].recorded==='ok'&&I[k]&&!I[k].ok).map(k=>({k,note:(I[k].why||xL('diverso da quanto registrato','anders als erfasst'))+' · '+I[k].obs.filter(f=>f[2]).map(f=>f[0]+': '+f[1]).join('; ')}));
  const res=eqVerify(r.id,o.id,disc.length?'rejected':'confirmed',disc);
  if(!res||!res.ok){crewRelease(tk,o.id);crewNote('verify refused '+r.id+' '+(res&&res.msg));return}
  if(res&&res.ok&&!disc.length)crewSay(o.id,'Ho controllato '+r.eq+' ('+r.id+'): tutto corrisponde, secondo visto messo.','Ich habe '+r.eq+' kontrolliert ('+r.id+'): alles stimmt überein, zweites Visum gesetzt.','info',{recs:[r.id],eq:r.eq});return}
 if(tk.kind==='verify-row'){crewRowDone(o,tk);return}
 if(tk.kind==='audit'){crewDone(tk,o.id);const v=eqView(tk.eq),r=crewRec(tk.rec);if(!v||!r)return;
  const bad=v.items.filter(i=>r.values[i.key]&&r.values[i.key].recorded==='ok'&&(i.facts||[]).some(f=>f[2]));if(!bad.length)return;
  const b=bad[0],why=b.name+': '+b.facts.filter(f=>f[2]).map(f=>f[0]+' '+f[1]).join('; ');crewBlock(tk.eq,r,o.id,bad,why);S.score.blockAt[tk.eq]=crewNow();
  crewSay(o.id,'Su '+tk.eq+' la registrazione '+r.id+' non corrisponde: '+why+'. '+tk.eq+' resta bloccato finché non è corretto e riverificato.','Bei '+tk.eq+' stimmt die Aufzeichnung '+r.id+' nicht: '+why+'. '+tk.eq+' bleibt gesperrt, bis korrigiert und neu geprüft ist.','info',{task:tk.id,recs:[r.id],eq:tk.eq},'attention')}}
/* Sperre nach übersehenem Fehler. API-Wunsch an plant.js: eqReopen(recId, opId, disc). Bis dahin dieselben Schritte wie eqVerify→rejected
   (Datensatz abgelehnt, Punkte offen, Korrekturauftrag an die ausführende Person, Inbetriebnahme zurückgenommen), append-only. */
function crewBlock(eq,r,by,bad,why){if(typeof eqReopen==='function'){eqReopen(r.id,by,bad.map(i=>({k:i.key,note:why})));return}
 const P=FLD.plant,e=P.eqs[eq];r.status='rejected';e.lastRej=r.id;
 for(const i of bad)e.items[i.key]={st:'open',t:crewNow(),why:xL('trovato nella verifica a campione: ','bei der Stichprobe gefunden: ')+why,prev:{st:'ok',by:r.values[i.key].by,t:r.values[i.key].t}};
 if(e.com){e.com=null;if(FLD.tag[eq]==='U'&&typeof tagSet==='function'){const s0=F.sig.op;F.sig.op=by;try{tagSet(eq,'P',xL('Bloccato: registrazione da correggere','Gesperrt: Aufzeichnung zu korrigieren'))}finally{F.sig.op=s0}}}
 for(const x of P.task)if(x.eq===eq&&(x.kind==='commission'||x.kind==='verify')&&!['done','cancelled'].includes(x.state))x.state='cancelled';
 if(typeof plNewTask==='function')plNewTask('correct',eq,r.tpl,{rec:r.id,assignee:r.by,prio:(typeof PLROUTE!=='undefined'?PLROUTE.indexOf(eq):0)});
 if(typeof plAudit==='function')plAudit(by,xL('Verifica a campione: registrazione respinta','Stichprobe: Aufzeichnung abgelehnt'),eq,r.id+' · '+why)}

/* ---------- Verfügbarkeit: Pause, weggerufen; nicht begonnene Aufgaben werden neu verteilt ---------- */
const crewClock=()=>360+crewNow()-crewS().t0;
const crewFree=id=>{const o=crewS().ops[id];return !!o&&o.st!=='away'&&o.st!=='pause'};
function crewAvailCheck(o){for(const a of crewS().av)if(!a.done&&a.op===o.id&&a.on.items&&o.n>=a.on.items){a.done=true;crewAway(o,a)}}
function crewAway(o,a){const tk=crewTask(o.task);if(tk)crewRelease(tk,o.id);o.task=null;o.cur=null;o.st=a.why==='pause'?'pause':'away';o.until=crewNow()+a.dur;o.fastAway=crewAbsenceSeconds(a.dur);o.why=a.why;
 /* was noch nicht begonnen ist, übernimmt eine andere qualifizierte Person; Begonnenes bleibt (Visum nur für eigene Prüfungen) */
 const moved=[];for(const x of crewTasks())if(x.kind==='prep'&&x.assignee===o.id&&x.state==='open'&&!(eqView(x.eq)||{items:[]}).items.some(i=>i.by===o.id)){
  const to=crewIds().filter(id=>id!==o.id&&id!=='SL1'&&crewFree(id)&&crewCan(id,x)).sort((p,q)=>crewLoad(p)-crewLoad(q))[0];if(to&&crewReassign(x,to)){x.from=o.id;moved.push(x)}}
 const mine=tk&&tk.kind==='prep'?tk.eq:null;
 if(a.why==='away')crewSay(o.id,'Devo andare un attimo in magazzino, mi chiama la logistica.'+(mine?' '+mine+' lo finisco quando torno.':'')+(moved.length?' '+moved.map(x=>x.eq).join(', ')+': '+moved.map(x=>crewFirst(x.assignee)).join(', ')+', puoi prenderlo tu?':''),
  'Ich muss kurz ins Lager, die Logistik braucht mich.'+(mine?' '+mine+' mache ich fertig, wenn ich zurück bin.':'')+(moved.length?' '+moved.map(x=>x.eq).join(', ')+': '+moved.map(x=>crewFirst(x.assignee)).join(', ')+', kannst du übernehmen?':''),'info',{task:tk?tk.id:undefined,tasks:moved.map(x=>x.id),eq:mine||undefined});
 else crewSay(o.id,'Faccio un quarto d’ora di pausa.','Ich mache eine Viertelstunde Pause.','info',{task:tk?tk.id:undefined});
 crewGo(o,a.why==='pause'?{x:PLACES.spog.x-1,z:PLACES.spog.z-.6,fl:0}:{x:PLACES.mag.x,z:PLACES.mag.z-.4,fl:0})}
function crewAvailTick(){const S=crewS(),c=crewClock();
 for(const a of S.av){if(a.done||!a.on.clock||c<a.on.clock)continue;const o=S.ops[a.op];if(!o||o.st!=='idle')continue;a.done=true;crewAway(o,a)}   /* Pause erst nach der laufenden Aufgabe */
 for(const id of crewIds()){const o=S.ops[id];if((o.st==='away'||o.st==='pause')&&crewNow()>=o.until&&!o.mv){o.st='idle';o.until=null;o.why=null;crewSay(o.id,'Sono di nuovo qui.','Ich bin wieder zurück.','info',{})}}}

/* ---------- Zweitkontrolle von Batch-Record-Zeilen ---------- */
const crewDE=k=>(typeof DE!=='undefined'&&DE[k]!=null)?DE[k]:k;
function crewRowCheck(s){/* zuerst, was im Record fehlt (VCHK), dann der Abgleich mit dem, was vor Ort zu sehen ist */
 const v=typeof VCHK!=='undefined'&&VCHK[s.id]?VCHK[s.id]():null;if(v)return [v,crewDE(v)];
 if(s.id==='A1'&&INSP.doc&&!INSP.doc.ok()&&FLD.judged.doc==='ok')return ['l’ordine chiede una versione del batch record diversa da quella stampata','Der Auftrag verlangt eine andere Version des Batch Records als die gedruckte'];return null}
function crewVerifyRow(s){if(!crewOn()||!s||!s.ver||s.done)return false;
 if(!s.op1){toast(xL('Prima firma tu la riga: il collega verifica dopo','Zuerst visierst du den Schritt: geprüft wird danach'));return false}
 const S=crewS(),cur=S.loc.find(x=>x.kind==='verify-row'&&x.step===s.id&&!['done','cancelled'].includes(x.state));
 if(cur){if(!SIM.paused)crewSchedule();const o=cur.reservedBy?S.ops[cur.reservedBy]:null;toast(o?(o.mv?xL(crewName(o.id)+' sta arrivando per la verifica',crewName(o.id)+' ist unterwegs zur Zweitkontrolle'):xL(crewName(o.id)+' sta verificando',crewName(o.id)+' prüft gerade')):xL('Verifica richiesta: la prossima persona libera la prende','Zweitkontrolle angefragt: die nächste freie Person übernimmt'));return false}
 crewLocAdd({kind:'verify-row',step:s.id,eq:s.eq,prio:9,excl:s.opBy||crewMe()});if(typeof log==='function')log('info',xL('Seconda verifica richiesta per ','Zweitkontrolle angefragt für ')+s.id);crewSchedule();return false}
function crewRowDone(o,tk){const S=crewS(),s=ST[SIM.stepI];crewDone(tk,o.id);
 if(!s||s.id!==tk.step||s.done||!s.op1){crewNote('row '+tk.step+' obsolete');return}
 const why=crewRowCheck(s);
 if(why){tk.result='rejected';tk.why=why;S.score.rowsRej++;if(typeof audit==='function')audit(o.id,xL('Seconda verifica respinta','Zweitkontrolle abgelehnt'),s.id,why[1]);
  crewSay(o.id,tk.step+': così non posso mettere il visto: '+why[0]+'. Dimmi quando è corretto.',tk.step+': so kann ich nicht visieren: '+why[1]+'. Sag mir Bescheid, wenn es korrigiert ist.','info',{task:tk.id,step:tk.step},'attention');return}
 s.verBy=o.id;const r=sign('ver');
 if(!s.done){s.verBy=null;const w=typeof r==='string'?r:'?';tk.result='rejected';tk.why=[w,crewDE(w)];S.score.rowsRej++;crewSay(o.id,tk.step+': '+w,tk.step+': '+crewDE(w),'info',{task:tk.id,step:tk.step},'attention');return}
 if(typeof esignAudit==='function')esignAudit(o.id,'Verificato',s.id,xL('seconda verifica sul posto · visto simulato','Zweitkontrolle vor Ort · simuliertes Visum'),true);
 tk.result='signed';S.score.rows++;crewSay(o.id,tk.step+' controllato, secondo visto messo.',tk.step+' kontrolliert, zweites Visum gesetzt.','info',{task:tk.id,step:tk.step});
 if(typeof updateUI==='function')try{updateUI()}catch(e){}if(typeof saveNow==='function')try{saveNow()}catch(e){}}
function crewRowObjective(s){if(!crewOn()||!s||!s.ver||!s.op1||s.done)return null;const S=crewS();
 const tk=S.loc.filter(x=>x.kind==='verify-row'&&x.step===s.id).pop(),act=tk&&!['done','cancelled'].includes(tk.state);
 if(!act){const rej=tk&&tk.result==='rejected';return {k:'act',ic:'npc',fn:typeof uxVerify==='function'?uxVerify:()=>crewVerifyRow(s),title:rej?xL('Correggi e richiedi di nuovo la seconda verifica','Korrigieren und Zweitkontrolle erneut anfragen'):xL('Chiedi la seconda verifica a un collega','Zweitkontrolle bei einer Kollegin, einem Kollegen anfragen'),
  sub:rej?acL(tk.why[0],tk.why[1]):xL('Una persona qualificata va sul posto, controlla e mette il suo visto','Eine qualifizierte Person prüft vor Ort und setzt ihr Visum')}}
 const o=tk.reservedBy?S.ops[tk.reservedBy]:null;
 if(!o)return {k:'wait',ic:'npc',title:xL('Seconda verifica richiesta','Zweitkontrolle angefragt'),sub:xL('Tutti occupati: la prossima persona libera la prende','Alle beschäftigt: die nächste freie Person übernimmt')};
 const nm=crewName(o.id);if(o.mv){const n=crewNpc(o),d=n&&o.dest?Math.round(Math.hypot(n.x-o.dest.x,n.z-o.dest.z)+Math.abs(n.fl-o.dest.fl)*12):null;return {k:'wait',ic:'npc',title:xL(nm+' viene per la verifica di '+s.id,nm+' kommt zur Zweitkontrolle von '+s.id),sub:(d!=null?d+' m · ':'')+xL('controlla sul posto, poi mette il visto o ti dice cosa non va','prüft vor Ort, dann Visum oder Hinweis, was nicht stimmt')}}
 return {k:'wait',ic:'npc',title:xL(nm+' sta verificando '+s.id,nm+' prüft '+s.id),sub:crewDemoFast()?xL('Verifica in corso · tempo compresso','Prüfung läuft · Zeitraffer'):xL('ancora circa ','noch etwa ')+Math.max(1,Math.ceil(o.left))+' min'}}

/* ---------- Funk: eine Meldung zur Zeit, Anfragen mit «Jetzt» / «Später» ---------- */
function crewSay(from,it,de,kind,ref,level){const S=crewS();const m={id:'M-'+(++S.n),t:crewNow(),from,it,de,kind:kind||'info',ref:ref||{},st:'new',n:0};S.msgs.push(m);if(S.msgs.length>80)S.msgs.splice(0,S.msgs.length-80);
 if(typeof shiftRadio==='function'&&typeof GM!=='undefined'&&GM.started&&!GM.over)try{shiftRadio(crewName(from),it,de,level||(m.kind==='info'?'info':'attention'))}catch(e){}return m}
const crewReq=m=>m.kind==='verify'||m.kind==='look';
const crewMsgEqs=m=>m.ref.eqs||(m.ref.eq?[m.ref.eq]:(m.ref.recs||[]).map(r=>(crewRec(r)||{}).eq).filter(Boolean));
const crewMyVerify=()=>crewPlant()?taskBoard().filter(x=>x.kind==='verify'&&crewIsMe(x.assignee||'')&&['open','reserved','active'].includes(x.state)):[];
function crewAnswer(id,a){const S=crewS(),m=S.msgs.find(x=>x.id===id);if(!m||!crewReq(m)||m.st==='done')return false;
 if(a==='now'){m.st='accepted';m.tAcc=crewNow();if(typeof MODE!=='undefined'&&MODE==='guided'){S.focus={eqs:crewMsgEqs(m),id:m.id};if(typeof gmSave==='function')gmSave();}if(typeof toast==='function')toast(m.kind==='verify'?xL('Seconda verifica: vai all’apparecchio e apri il cartellino di stato','Zweitkontrolle: geh zur Anlage und öffne das Statusschild')+' ('+crewMsgEqs(m).join(', ')+')':xL('Vai a vedere: ','Schau es dir an: ')+crewMsgEqs(m).join(', '));return true}
 m.st='later';m.n++;m.due=crewNow()+12;S.score.later++;if(m.n>=3)crewEscalate(m);return true}
function crewEscalate(m){const S=crewS();m.st='done';S.score.esc++;
 if(m.kind==='verify'){const open=crewMyVerify().filter(x=>(m.ref.recs||[]).includes(x.rec)&&x.state==='open'&&!x.reservedBy),moved=open.filter(x=>crewReassign(x,'SL1'));
  if(moved.length)crewSay('SL1','La seconda verifica di '+crewMsgEqs(m).join(' e ')+' aspetta da troppo: la faccio io.','Die Zweitkontrolle von '+crewMsgEqs(m).join(' und ')+' wartet zu lange: ich übernehme sie.','info',{recs:m.ref.recs,tasks:moved.map(x=>x.id)})}
 else crewSay('SL1','Ho visto la segnalazione su '+crewMsgEqs(m).join(', ')+': la seguo io con il reparto.','Ich habe die Meldung zu '+crewMsgEqs(m).join(', ')+' gesehen: ich kümmere mich mit dem Betrieb darum.','info',{eq:m.ref.eq,task:m.ref.task})}
function crewMsgTick(){const S=crewS(),now=crewNow();
 /* gebündelte Anfrage, sobald keine Kollegin, kein Kollege mehr an einer Vorbereitung ist (höchstens 15 min warten) */
 if(S.v2wait.length){const busy=crewTasks().some(x=>(x.kind==='prep'||x.kind==='correct')&&OPS[x.assignee||'']&&['open','reserved','active'].includes(x.state));
  if(!busy||now-S.v2since>=15){const recs=S.v2wait.splice(0).filter(r=>{const x=crewRec(r);return x&&x.status==='awaiting-v2'});S.v2since=null;
   if(recs.length){const eqs=recs.map(r=>crewRec(r).eq),last=crewRec(recs[recs.length-1]),tasks=crewMyVerify().filter(x=>recs.includes(x.rec)).map(x=>x.id);
    const Li=eqs.length>1?eqs.slice(0,-1).join(', ')+' e '+eqs[eqs.length-1]:eqs[0],Ld=eqs.length>1?eqs.slice(0,-1).join(', ')+' und '+eqs[eqs.length-1]:eqs[0];
    crewSay(last.by,(eqs.length>1?'Gli apparecchi '+Li+' sono pronti':'L’apparecchio '+Li+' è pronto')+'. Puoi controllare i parametri e mettere il secondo visto?','Die '+Ld+(eqs.length>1?' sind':' ist')+' vorbereitet. Kannst du die Parameter kontrollieren und das zweite Visum setzen?','verify',{recs,tasks,eqs})}}}
 for(const m of S.msgs){if(!crewReq(m)||m.st==='done')continue;
  if(m.kind==='verify'&&(m.ref.recs||[]).every(r=>{const x=crewRec(r);return !x||x.status!=='awaiting-v2'})){m.st='done';continue}
  if(m.st==='open'&&now-m.tShow>=20){m.st='later';m.n++;m.due=now+12;if(m.n>=3)crewEscalate(m)}
  else if(m.st==='later'&&now>=m.due){m.st='new';m.remind=1}
  else if(m.st==='accepted'&&m.kind==='look'&&m.ref.task&&(()=>{const tk=crewTask(m.ref.task);return !tk||['done','cancelled'].includes(tk.state)})()){m.st='done'}
  else if(m.st==='accepted'&&now-m.tAcc>=30&&!(typeof MODE!=='undefined'&&MODE==='guided')){m.st='new';m.remind=1}}}

/* ---------- Takt ---------- */
function crewTick(dt,rdt){if(!FLD.on)return;if(!FLD.crew){if(typeof GM!=='undefined'&&GM.started)crewStart();else return}
 const S=crewS();if(CREW_RT.bound!==S)crewBind();if(typeof window!=='undefined'&&!CREW_RT.hooked)crewHook();
 for(const id of crewIds())crewMoveTick(S.ops[id],rdt||0);
 const work=crewWorkDelta(dt,rdt);
 if(work>0){for(const id of crewIds()){const o=S.ops[id];if(o.st==='task')crewTaskTick(o,work)}}
 if(crewDemoFast()&&rdt>0&&!SIM.paused){for(const id of crewIds()){const o=S.ops[id];if(o.st==='away'||o.st==='pause'){o.fastAway=Math.max(0,(o.fastAway??3)-Math.min(.25,rdt));if(!o.fastAway)o.until=Math.min(o.until,crewNow())}}}
 if(dt>0||work>0){
  for(const eq in S.score.blockAt)if(crewPlant()&&FLD.tag[eq]==='U'&&FLD.plant.eqs[eq]&&FLD.plant.eqs[eq].com){S.score.blockMin+=crewNow()-S.score.blockAt[eq];delete S.score.blockAt[eq]}
  crewAvailTick();crewSchedule();crewMsgTick()}
 if(rdt>0&&typeof document!=='undefined')try{crewUi(rdt)}catch(e){console.error('crew ui',e)}}
/* nach dem Laden eines Spielstands: Figuren an ihre gespeicherten Orte, Wege neu ansetzen */
function crewBind(){const S=crewS();CREW_RT.bound=S;if(typeof plantCrew==='function')plantCrew(true);crewSub();
 for(const id of crewIds()){const o=S.ops[id],n=o&&crewNpc(o);if(!n)continue;n.x=o.x;n.z=o.z;n.fl=o.fl;n.y=FLY[o.fl];n.path=[];if(o.mv&&o.dest){o.mv=0;crewGo(o,o.dest)}}}
function crewItemName(eq,k){const v=crewPlant()?eqView(eq):null,it=v&&v.items.find(i=>i.key===k||i.k===crewKey(k));return it?it.name:crewKey(k)}

/* ================= Browser: Figuren, Haltung, Funk, Karten, Bericht ================= */
function crewHook(){if(CREW_RT.hooked||typeof W3==='undefined'||!W3.ok)return;CREW_RT.hooked=true;
 for(const id of crewIds()){const c=CREW_LOOK[id];if(NPC[c.npc])continue;const h=crewS().ops[id];const n=npcAdd(c.npc,{suit:c.suit||0x2f5d8a,helm:(c.wear||{}).helm!=null?c.wear.helm:0xf2c200},{x:h.x,z:h.z,fl:h.fl,ry:0});n.look=true;
  if(typeof CHW!=='undefined'&&c.wear)CHW[c.npc]=c.wear;if(typeof CHR!=='undefined'&&CHR.ok&&typeof chrSwap==='function')try{n.m.glb=chrSwap(n.m.g,c.wear||CHW.op2)}catch(e){}}
 crewBind();
 const st=document.createElement('style');st.textContent=`#crewr{position:absolute;left:14px;bottom:132px;z-index:7;display:none;gap:10px;align-items:flex-start;max-width:min(440px,calc(100% - 28px));background:rgba(22,27,31,.95);color:#fff;border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:10px 12px 10px 10px;box-shadow:0 10px 30px rgba(0,0,0,.35);font-family:Archivo,system-ui,sans-serif}
#crewr.on{display:flex}#crewr i{flex:none;width:34px;height:34px;border-radius:50%;background:#63b3ff;color:#10161b;display:grid;place-items:center;font:800 13px Archivo,system-ui,sans-serif;font-style:normal}
#crewr small{display:block;font:600 11px Archivo,system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#9fb0bb;margin-bottom:2px}#crewr b{display:block;font:600 14.5px/1.35 Archivo,system-ui,sans-serif}
#crewr em{display:block;font:400 11px Archivo,system-ui,sans-serif;color:#8fa1ad;margin-top:4px;font-style:normal}#crewr .cr-b,#crewq .cr-b{display:flex;gap:8px;margin-top:8px}
#crewr button,#crewq button{min-height:34px;padding:6px 14px;border-radius:9px;border:1px solid #5d6b75;background:#26313a;color:#fff;font:700 13px Archivo,system-ui,sans-serif;cursor:pointer}#crewr button.acc,#crewq button.acc{background:#f2c200;border-color:#f2c200;color:#16191c}
#crewq{position:absolute;right:14px;top:186px;z-index:6;display:flex;flex-direction:column;gap:6px;max-width:min(350px,calc(100vw - 30px))}#crewq[hidden]{display:none}
#crewq .crq{background:#14252aee;color:#e8f1ef;border:1px solid #edba55;border-radius:8px;padding:8px 10px;font:13px/1.35 Archivo,system-ui,sans-serif;box-shadow:0 8px 25px #0004}#crewq .crq>b{margin-right:6px;color:#edba55}
.crv td,.crv th{padding:6px 8px;border-bottom:1px solid #e1e6ea;text-align:left;vertical-align:top;font-size:13px}.crv th{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#56636e}.crv .ko{color:#c4372b;font-weight:700}
@media(max-width:600px){#crewr{left:8px;right:8px;bottom:206px;max-width:none}#crewq{right:8px;top:176px;max-width:215px}}`;document.head.appendChild(st);
 for(const id of['crewr','crewq']){const b=document.createElement('div');b.id=id;if(id==='crewr')b.setAttribute('role','status');else b.hidden=true;($('#stage')||document.body).appendChild(b)}
 /* Zweitkontrolle einer Zeile: sim/plantui.js leitet gmVerify(s) an crewVerifyRow(s) weiter (false = Kollege kommt, visiert selbst) */
 if(typeof uxObjective==='function'){const uo0=uxObjective;uxObjective=function(){const s=ST[SIM.stepI];if(crewOn()&&s&&s.ver&&s.op1&&!s.done&&typeof guided==='function'&&guided()){const g=guideState(s),q=g&&g.cur>=0?g.L[g.cur]:null;if(q&&q.a==='sgV'){const r=crewRowObjective(s);if(r)return r}}return uo0()}}
 const gu0=gmUse;gmUse=function(id){const k=id.split(':')[0],a=id.slice(k.length+1);
  if(crewOn()&&k==='npc'){const op=crewIds().find(x=>CREW_LOOK[x].npc===a);if(op){if(typeof sfx==='function')sfx('click');return crewCardOp(op)}}
  /* Zweitkontrolle eines Kollegen-Datensatzes: das Anlagen-Panel von plant.js, wenn vorhanden, sonst die Karte hier */
  if(crewOn()&&k==='tag'&&typeof plantPanel!=='function'){const tk=crewMyVerify().find(x=>x.eq===a);if(tk){if(typeof sfx==='function')sfx('click');return crewVerifyCard(tk.rec)}}return gu0(id)};
 if(typeof gmTodoHS==='function'){const td0=gmTodoHS;gmTodoHS=function(){const r=Object.assign({},td0());if(crewOn())for(const m of crewS().msgs)if(m.st==='accepted')for(const eq of crewMsgEqs(m))r['tag:'+eq]=1;return r}}
 if(typeof shiftReport==='function'){const sr0=shiftReport;shiftReport=function(){return sr0()+(crewOn()?crewReport():'')}}
 /* eine Stimme zur Zeit: Alex und die Funksprüche warten, solange eine Crew-Meldung spricht */
 if(typeof uxSayNext==='function'){const un0=uxSayNext;uxSayNext=function(){if(CREW_RT.ui&&UX.q.length&&!UX.say){setTimeout(uxSayNext,1200);return}return un0()}}
 if(typeof sprShow==='function'){const ss0=sprShow;sprShow=function(l){if(CREW_RT.ui){setTimeout(()=>sprShow(l),1500);return}return ss0(l)}}
 const pre0=worldPre;worldPre=function(dt){pre0(dt);try{crewPose()}catch(e){}}}
/* sichtbare Arbeit: zur Anlage gedreht, über das Klemmbrett gebeugt, Kopf nickt mit dem Lesen */
function crewPose(){if(!crewOn())return;const S=crewS(),T=performance.now()/1000;
 for(const id of crewIds()){const o=S.ops[id],n=crewNpc(o);if(!n)continue;const work=o.st==='task'&&!o.mv&&!n.path.length&&o.cur;const c=n.m.glb;
  const hs=HSI['npc:'+n.id];if(hs&&!hs.crew){hs.crew=1;hs.lbl=()=>crewLabel(id)}
  if(work){n.look=false;const at=o.cur.at==='@P'?PL:(E[o.cur.at]?{x:E[o.cur.at].x,z:E[o.cur.at].z||0}:PLACES[o.cur.at]);if(at){let dr=Math.atan2(at.x-n.x,at.z-n.z)-n.ry;while(dr>Math.PI)dr-=6.283;while(dr<-Math.PI)dr+=6.283;n.ry+=dr*(1-Math.exp(-(typeof W3!=='undefined'&&W3.rdt||.016)*9));n.m.g.rotation.y=n.ry}
   const lean=.1+Math.sin(T*1.7+id.length)*.045;if(c&&c.root){c.root.rotation.x=0;c.work=1}else{n.m.AR.rotation.x=-1.0+Math.sin(T*2.3)*.25;n.m.g.rotation.x=lean*.5}}
  else{if(c&&c.root){c.root.rotation.x=0;c.work=0}else n.m.g.rotation.x=0;if(o.st==='idle'&&!o.mv)n.look=true}}}
function crewLabel(id){const o=crewS().ops[id],tk=o.task?crewTask(o.task):null;
 const what=o.st==='away'?xL('chiamato altrove','weggerufen'):o.st==='pause'?xL('in pausa','in Pause'):!tk?xL('libero','frei'):tk.kind==='prep'?xL('prepara ','bereitet vor: ')+tk.eq:tk.kind==='correct'?xL('corregge ','korrigiert ')+tk.eq:tk.kind==='verify'?xL('seconda verifica ','Zweitkontrolle ')+tk.eq:tk.kind==='verify-row'?xL('seconda verifica ','Zweitkontrolle ')+tk.step:xL('verifica a campione ','Stichprobe ')+tk.eq;
 return crewName(id)+' · '+what}
function crewPaceUI(){const bar=$('#clkw');if(!bar)return;let b=$('#demo-pace');if(!b){b=document.createElement('button');b.id='demo-pace';b.type='button';b.onclick=()=>{if(MODE!=='guided')return;GM.demoFast=!crewDemoFast();crewPaceUI()};bar.appendChild(b)}b.hidden=MODE!=='guided'||!GM.started||GM.over;const fast=crewDemoFast();b.textContent=acL(fast?'Demo rapida':'Tempo normale',fast?'Tempo: Schnell':'Tempo: Normal');b.title=acL('Comprime le attese simulate dei colleghi, non i controlli.','Tempo wechseln: normales Gehen oder schnellere Demo. Prüfschritte bleiben unverändert.');b.setAttribute('aria-pressed',String(fast))}
function crewUi(rdt){crewPaceUI();const el=$('#crewr');if(!el)return;const S=crewS(),cur=CREW_RT.ui,busy=typeof GM!=='undefined'&&(GM.over||!GM.started);
 crewQueue();
 if(cur){cur.left-=rdt;const m=S.msgs.find(x=>x.id===cur.id);if(!m||cur.left<=0||['done','accepted','later'].includes(m.st)){el.classList.remove('on');CREW_RT.ui=null;if(m&&m.st==='shown')m.st='done';crewQueue(true)}return}
 if(busy)return;const m=S.msgs.find(x=>x.st==='new');if(!m)return;
 /* eine Stimme zur Zeit: nicht über Alex oder einen Funkspruch der Kollegen */
 const spr=document.getElementById('spr');if((typeof UX!=='undefined'&&UX.say)||(spr&&spr.classList.contains('on')))return;
 const req=crewReq(m),txt=acL(m.it,m.de);m.st=req?'open':'shown';m.tShow=crewNow();
 if(typeof mhNote==='function')mhNote('crew',crewName(m.from)+' · '+txt);
 el.innerHTML=crewMsgHTML(m,txt,req);el.classList.add('on');CREW_RT.ui={id:m.id,left:clamp(3+txt.length*.06,5,11)};crewBindBtns(el)
 /* Stimme: aufgenommene Stimmen je Person (sim/vo.js, voSay(opId, deutscher Text, Art)); ohne vo.js nur Funkton und Untertitel */
 if(typeof voSay==='function')try{voSay(m.from,m.de,'radio')}catch(e){}}
function crewMsgHTML(m,txt,req){const refs=[...(m.ref.recs||[]),...(m.ref.tasks||[]),...(m.ref.task?[m.ref.task]:[])].filter(Boolean);
 return `<i>${esc(crewIni(m.from))}</i><div><small>${esc(crewName(m.from))} · ${esc(xL('radio di reparto','Betriebsfunk'))}${m.remind?' · '+esc(xL('promemoria','Erinnerung')):''}</small><b>${esc(txt)}</b>${refs.length?`<em>${esc(refs.join(' · '))}</em>`:''}${req?crewBtns(m):''}</div>`}
const crewBtns=m=>`<div class="cr-b"><button class="acc" data-cr="now" data-crid="${m.id}">${esc(xL('Adesso','Jetzt'))}</button><button data-cr="later" data-crid="${m.id}">${esc(xL('Più tardi','Später'))}</button></div>`;
function crewBindBtns(root){for(const b of root.querySelectorAll('[data-cr]'))b.onclick=e=>{e.stopPropagation();crewAnswer(b.dataset.crid,b.dataset.cr);if(CREW_RT.ui&&CREW_RT.ui.id===b.dataset.crid){$('#crewr').classList.remove('on');CREW_RT.ui=null}crewQueue(true)}}
/* offene Anfragen nach dem Funkspruch: kleine Liste unter dem Funk-Knopf, nie blockierend */
function crewQueue(force){const q=$('#crewq');if(!q)return;const S=crewS(),cur=CREW_RT.ui,L=S.msgs.filter(m=>m.st==='open'&&(!cur||cur.id!==m.id));
 const sig=L.map(m=>m.id).join(',')+LANG;if(!force&&q.dataset.s===sig)return;q.dataset.s=sig;q.hidden=!L.length;
 q.innerHTML=L.slice(-2).map(m=>`<div class="crq"><b>${esc(crewIni(m.from))}</b><span>${esc(acL(m.it,m.de))}</span>${crewBtns(m)}</div>`).join('');crewBindBtns(q)}
function crewCardOp(id){const o=OPS[id],mine=crewS().msgs.filter(m=>crewReq(m)&&m.st!=='done'&&m.from===id);
 card({title:crewName(id),sub:crewRole(o.role)+' · '+xL('qualifiche','Qualifikationen')+': '+o.quals.join(', '),
  body:`<div class="insq"><div class="who">${esc(o.initials)}</div><div class="bubble">${esc(crewLabel(id))}</div></div>`+(mine.length?`<div class="opts">${mine.map(m=>`<button class="opt" data-crm="${m.id}"><span>${esc(acL(m.it,m.de))}</span></button>`).join('')}</div>`:'')+`<p class="qs">${esc(xL('Persone simulate, visto simulato (sigla e ora). Anche il visto di un collega non è una garanzia: per questo c’è la seconda verifica.','Simulierte Personen, simuliertes Visum (Kürzel und Zeit). Auch das Visum einer Kollegin, eines Kollegen ist keine Garantie: dafür gibt es die Zweitkontrolle.'))}</p>`,
  after:()=>$$('#card [data-crm]').forEach(b=>b.onclick=()=>{crewAnswer(b.dataset.crm,'now');closeCard()}),btns:[{l:'OK',c:'big'}]})}
/* Zweitkontrolle durch den Spieler (Ersatz, bis das Anlagen-Panel von plant.js da ist): erfasst gegen vor Ort, alles ansehen */
function crewVerifyCard(rid){const r=crewRec(rid);if(!r)return;const me=crewMe(),sel={};
 const seen=()=>((FLD.plant.insp[rid]||{})[me])||{};
 const draw=()=>{const sn=seen();return `<p class="qs">${esc(xL('Confronta ogni punto registrato con ciò che vedi sull’apparecchio. Conferma solo dopo aver guardato tutto.','Vergleiche jeden erfassten Punkt mit dem, was du an der Anlage siehst. Bestätige erst, wenn du alles angesehen hast.'))}</p>
  <table class="crv"><tr><th>${esc(xL('Punto','Prüfpunkt'))}</th><th>${esc(xL('Registrato','Erfasst'))}</th><th>${esc(xL('Sul posto','Vor Ort'))}</th><th>${esc(xL('Non corrisponde','Stimmt nicht'))}</th></tr>
  ${Object.keys(r.values).map(k=>{const v=r.values[k],o=sn[k];return `<tr><td>${esc(crewItemName(r.eq,k))}</td><td>${esc(v.recorded==='ok'?xL('conforme','konform'):xL('non conforme','nicht konform'))}<br><small>${esc(crewIni(v.by))}</small></td><td>${o?o.obs.map(f=>`<div class="${f[2]?'ko':''}">${esc(f[0])}: ${esc(f[1])}</div>`).join(''):`<button class="b" data-cri="${k}">${esc(xL('Guarda','Ansehen'))}</button>`}</td><td><input type="checkbox" data-crk="${k}" ${sel[k]?'checked':''} aria-label="${esc(crewItemName(r.eq,k))}"></td></tr>`}).join('')}</table>`};
 const bind=()=>{$$('#card [data-cri]').forEach(b=>b.onclick=()=>{eqInspect(rid,b.dataset.cri,me);$('#card .cbd').innerHTML=draw();bind()});$$('#card [data-crk]').forEach(b=>b.onchange=()=>{sel[b.dataset.crk]=b.checked})};
 const marks=()=>Object.keys(sel).filter(k=>sel[k]);
 card({title:xL('Seconda verifica','Zweitkontrolle')+' · '+r.eq,sub:r.id+' · '+xL('eseguito da ','durchgeführt von ')+crewName(r.by)+' · '+xL('visto simulato','simuliertes Visum'),wide:1,body:draw(),after:bind,
  btns:[{l:acL('Più tardi','Später')},{l:acL('Leggi il cartellino','Statusschild lesen'),fn:()=>{setTimeout(()=>cardTag(r.eq),30)}},
   {l:acL('Respingi','Ablehnen'),c:'ko',fn:()=>{const mk=marks();if(!mk.length)return xL('Segna quale punto non corrisponde','Markiere, welcher Punkt nicht stimmt');const sn=seen();
    const res=eqVerify(rid,me,'rejected',mk.map(k=>({k,note:(sn[k]&&sn[k].obs.filter(f=>f[2]).map(f=>f[0]+': '+f[1]).join('; '))||xL('diverso da quanto registrato','anders als erfasst')})));if(!res.ok)return res.msg;toast(res.msg)}},
   {l:acL('Conferma e metti il visto','Bestätigen und visieren'),c:'big',fn:()=>{if(marks().length)return xL('Hai segnato un punto che non corrisponde: respingi','Du hast einen Punkt als falsch markiert: ablehnen');const res=eqVerify(rid,me,'confirmed',[]);if(!res.ok)return res.msg;if(typeof pop==='function')pop(xL('Secondo visto messo su ','Zweites Visum gesetzt: ')+r.eq)}}]})}
function crewReport(){const s=crewS().score,P=FLD.plant,st=P?P.st:{},by=id=>P?P.rec.filter(r=>r.by===id).length+P.ver.filter(v=>v.by===id).length:0;
 return '<h4>'+esc(xL('Lavoro di squadra','Zusammenarbeit im Team'))+'</h4><p>'+esc(xL('Registrazioni e verifiche dei colleghi','Aufzeichnungen und Zweitkontrollen der Kolleginnen und Kollegen'))+': '+crewIds().map(id=>crewIni(id)+' '+by(id)).join(' · ')+
  ' · '+esc(xL('righe verificate dai colleghi','Zeilen von Kollegen geprüft'))+': '+s.rows+' ('+esc(xL('respinte','abgelehnt'))+' '+s.rowsRej+')</p><p>'+esc(xL('Tue seconde verifiche','Deine Zweitkontrollen'))+': '+(st.playerVer||0)+' · '+esc(xL('confermate a ragione','zu Recht bestätigt'))+' '+(st.vConfirmOk||0)+' · '+esc(xL('errore del collega trovato','Kollegenfehler gefunden'))+' '+s.caught+' · '+esc(xL('errore sfuggito','Fehler übersehen'))+' '+s.missed+' · '+esc(xL('tentativi di visto senza guardare','Visum-Versuche ohne Ansehen'))+' '+(st.blindBlocked||0)+'</p><p>'+esc(xL('Rinvii','Verschoben'))+': '+s.later+' · '+esc(xL('Escalation al capoturno','Eskalationen an die Schichtleitung'))+': '+s.esc+' · '+esc(xL('Apparecchi bloccati per errori sfuggiti','Anlagen gesperrt wegen übersehener Fehler'))+': '+Math.round(s.blockMin+Object.values(s.blockAt).reduce((a,t0)=>a+crewNow()-t0,0))+' min</p>'}

/* ---------- Anschluss: startet mit dem Feld, läuft mit dem Feld (nach plant.js) ---------- */
{const fs0=fieldStart;fieldStart=function(){fs0();FLD.crew=null;CREW_RT.bound=null}
 const ft0=fieldTick;fieldTick=function(dt,rdt){ft0(dt,rdt);try{crewTick(dt||0,rdt||0)}catch(e){if(typeof console!=='undefined')console.error('crew',e)}}}
if(typeof window!=='undefined')window.CREWDBG={CREW_LOOK,crewS:()=>FLD.crew,crewTasks,crewRec};

/* Regressione della squadra (sim/crew.js) sopra la vera tavola dei compiti di sim/plant.js:
   persone simulate, prenotazione, lavoro con durata, assenze e passaggi, errore pianificato del collega,
   seconda verifica fatta dai colleghi (righe del batch record e registrazioni degli apparecchi), salvataggio.
   Codice vero di engine/steps/field/plant/crew, tempo di simulazione a passi; nessun browser.
   node sim/test/regression-crew.js */
const fs=require('fs'),path=require('path'),os=require('os'),D=path.join(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const stub=`const $=()=>({classList:{contains:()=>true}});let selEq='HY1',MODE='guided';const HINT={};function audit(u,a,r,d){F.audit.push({t:SIM.t,user:u,act:a,ref:r,det:d||''})}function contDescr(){return ''}var PL={x:0,z:0,fl:0},HSI={};
const acL=(it,de)=>LANG==='de'?de:it;const TOASTS=[];const toast=m=>{TOASTS.push(String(m))};function dvOpen(k,m){(FLD.dv=FLD.dv||[]).push({k,m})}`;
const code=rd('i18n.js')+'LANG="de";'+rd('engine.js')+rd('steps.js')+rd('dcs.js')+stub+rd('guide.js')+rd('field.js')+rd('plant.js')+rd('crew.js')+
 ';const X={};"E,ST,SIM,F,FLD,INSP,PLACES,OPS,EQ,judge,sign,stepReady,fieldStart,fieldTick,callFor,fixTick,eqView,eqCheck,eqSign1,eqInspect,eqVerify,eqCommission,taskBoard,taskReserve,crewStart,crewTick,crewTasks,crewTask,crewRec,crewVerifyRow,crewAnswer,crewIds".split(",").forEach(n=>{X[n]=eval(n)});module.exports=X';
const tmp=path.join(os.tmpdir(),'pharmasim-crew-'+process.pid+'.js');
function load(){fs.writeFileSync(tmp,code);delete require.cache[tmp];const S=require(tmp);fs.unlinkSync(tmp);S.fieldStart();return S}
let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL',m)}else console.log('ok  ',m)};
const DT=.2,RDT=1.2;
/* un passo: il tempo di processo avanza (minuti) e, come nel gioco, anche il tempo reale per chi cammina */
function tick(S,n,each){for(let i=0;i<n;i++){S.SIM.t+=DT;S.crewTick(DT,RDT);if(each)each()}}
const until=(S,pred,max,each)=>{for(let i=0;i<(max||4000);i++){if(pred())return true;tick(S,1,each)}return pred()};
const C=S=>S.FLD.crew,P=S=>S.FLD.plant,op=(S,id)=>C(S).ops[id];
const tasks=(S,kind,eq)=>S.taskBoard().filter(x=>x.kind===kind&&(!eq||x.eq===eq));
const recs=(S,eq)=>P(S).rec.filter(r=>r.eq===eq);
const looks=it=>(it.facts||[]).some(f=>f[2])?'ko':'ok';
/* il giocatore prepara un apparecchio come farebbe nel pannello: guarda e giudica ogni punto, poi il primo visto */
function playerPrep(S,eq){for(const it of S.eqView(eq).items)if(it.st==='open')S.eqCheck(eq,it.key,'OP1',looks(it));return S.eqSign1(eq,'OP1')}
function playerInspectAll(S,rid){const r=S.crewRec(rid);for(const k of Object.keys(r.values))S.eqInspect(rid,k,'OP1')}
/* invarianti a ogni passo: un compito una persona; un apparecchio una persona; nessun lavoro senza qualifica */
function invariants(S){const ops=S.crewIds().map(id=>op(S,id)).filter(o=>o.st==='task'),ids=ops.map(o=>o.task);
 if(new Set(ids).size!==ids.length)return 'stesso compito a due persone';
 const ex=ops.map(o=>S.crewTask(o.task)).filter(x=>x&&x.kind!=='verify-row').map(x=>x.eq);if(new Set(ex).size!==ex.length)return 'due persone sullo stesso apparecchio';
 for(const o of ops){const x=S.crewTask(o.task);if(x&&!x.local&&x.reservedBy!==o.id)return 'compito eseguito senza prenotazione: '+x.id}
 for(const id of['R1','R2','R3'])for(const it of S.eqView(id).items)if(it.by&&it.by!=='OP1'&&!S.OPS[it.by].quals.includes('prep-reac'))return 'punto registrato senza qualifica da '+it.by;
 return null}
/* fino alla richiesta raggruppata del secondo visto */
function toRequests(S,watch){playerPrep(S,'HY1');let v=null;until(S,()=>C(S).msgs.some(m=>m.kind==='verify'&&m.ref.recs.length>=2),6000,()=>{v=v||invariants(S);if(watch)watch()});return v}

/* 1. lavoro dei colleghi: verifica del record del giocatore con durata, poi distribuzione per competenza */
{const S=load();S.crewStart();const r=playerPrep(S,'HY1');ok(r.ok,'il giocatore prepara HY1 (prima istanza, idrogenazione: '+r.recId+')');
 const vt=tasks(S,'verify','HY1')[0];ok(vt&&!vt.assignee,'seconda verifica di HY1 sulla tavola, non ancora assegnata ('+(vt&&vt.id)+')');
 ok(tasks(S,'prep','R2')[0].assignee==null,'R1–R3 aspettano la dimostrazione del giocatore (nessun collega prima)');
 let tArr=null;until(S,()=>S.crewRec(r.recId).status!=='awaiting-v2',3000,()=>{const o=Object.values(C(S).ops).find(o=>o.task===vt.id);if(o&&!o.mv&&o.cur&&tArr==null)tArr=S.SIM.t});
 const rec=S.crewRec(r.recId),ver=P(S).ver.find(v=>v.rec===r.recId);
 ok(rec.status==='verified'&&ver.by!=='OP1'&&S.OPS[ver.by].quals.includes('verify'),'HY1 verificato da '+ver.by+' (qualificato, non è l’esecutore)');
 ok(tArr!=null&&ver.t-tArr>=Object.keys(rec.values).length*.6-1e-6 /* one look per item, 0,6 min each (crew.js CREW_VMIN, owner 2026-12-03) */,'il verificatore ha guardato ogni punto sul posto prima di firmare ('+(ver.t-tArr).toFixed(1)+' min per '+Object.keys(rec.values).length+' punti)');
 ok(Math.abs(op(S,ver.by).x-S.PLACES.HY1.x)<2&&op(S,ver.by).fl===2,'il verificatore è andato a HY1 (piano 2)');
 const as=['R1','R2','R3'].map(id=>tasks(S,'prep',id)[0].assignee);ok(as.every(a=>['OP2','OP3'].includes(a)),'dopo la verifica R1–R3 vanno ai colleghi qualificati: '+as.join(','));
 ok(!S.taskReserve(tasks(S,'prep','R1')[0].id,'OP4').ok,'OP4 non ha la qualifica reattori: non può prendere R1')}

/* 2. scenario completo: prenotazione, durata, assenza e passaggio, errore del collega, richiesta raggruppata */
{const S=load();S.crewStart();let first=null,early=false;
 const v=toRequests(S,()=>{for(const id of['R1','R2','R3']){const o=Object.values(C(S).ops).find(q=>{const x=S.crewTask(q.task);return x&&x.kind==='prep'&&x.eq===id&&!q.mv&&q.cur});
   if(o&&!first)first={id,k:o.cur.k,t:S.SIM.t,op:o.id};if(first&&first.id===id&&S.SIM.t-first.t<(1-1e-6)&&S.eqView(id).items.find(i=>i.key===first.k).st!=='open')early=true}});
 ok(!v,'invarianti rispettate a ogni passo (prenotazione, un apparecchio una persona, qualifica)'+(v?': '+v:''));
 ok(!!first&&!early,'il primo punto ('+(first&&first.id+' '+first.k)+') è registrato solo dopo la sua durata di lavoro sul posto');
 const away=C(S).msgs.find(m=>m.from==='OP2'&&/Lager/.test(m.de));ok(!!away,'OP2 chiamato altrove lo dice via radio: «'+(away&&away.de)+'»');
 const moved=away&&away.ref.tasks||[];ok(moved.length>=1&&moved.every(id=>S.taskBoard().some(x=>x.id===id)),'i compiti non iniziati di OP2 passano ad altri ('+moved.join(',')+')');
 ok(C(S).msgs.some(m=>/übernehme R\d von Reto/.test(m.de)),'«Ich übernehme … von Reto.»');
 const m=C(S).msgs.find(x=>x.kind==='verify'&&x.ref.recs.length>=2);
 ok(!!m&&/^Die R\d(, R\d)* und R\d sind vorbereitet\. Kannst du die Parameter kontrollieren und das zweite Visum setzen\?$/.test(m.de),'richiesta raggruppata: «'+(m&&m.de)+'»');
 ok(m&&m.ref.recs.every(id=>!!S.crewRec(id))&&m.ref.tasks.length===m.ref.recs.length&&m.ref.tasks.every(id=>S.taskBoard().some(x=>x.id===id&&x.kind==='verify'&&x.assignee==='OP1')),'il messaggio cita record e compiti reali: '+(m&&[...m.ref.recs,...m.ref.tasks].join(' ')));
 const r3=recs(S,'R3').filter(x=>x.status==='awaiting-v2').pop(),cl=S.eqView('R3').items.find(i=>i.k==='clean');
 ok(r3&&r3.values['reac-std.clean'].recorded==='ok'&&cl.facts.some(f=>f[2]),'errore pianificato rilevabile: R3 «pulizia conforme» ma il cartellino dice '+cl.facts.filter(f=>f[2]).map(f=>f[1]).join(' '));
 ok(['R1','R2','R3'].every(id=>S.FLD.tag[id]!=='U'),'senza secondo visto nessun reattore va in uso');
 /* il giocatore: niente visto alla cieca, trova l'errore, il collega corregge con un nuovo record */
 const blind=S.eqVerify(r3.id,'OP1','confirmed',[]);ok(!blind.ok&&blind.blind,'conferma senza aver guardato: rifiutata');
 playerInspectAll(S,r3.id);const rj=S.eqVerify(r3.id,'OP1','rejected',[{k:'reac-std.clean',note:'Gültigkeit abgelaufen (30.11.2026)'}]);
 ok(rj.ok&&C(S).score.caught===1,'il giocatore respinge R3 indicando la pulizia: errore del collega trovato');
 ok(C(S).msgs.some(x=>x.from===r3.by&&/korrigiere mit einer neuen Aufzeichnung/.test(x.de)),'il collega risponde e corregge');
 until(S,()=>C(S).msgs.some(x=>x.kind==='look'&&x.ref.eq==='R3'),2000);
 ok(C(S).msgs.some(x=>x.kind==='look'&&/Bei R3 stimmt ein Parameter nicht/.test(x.de)),'rivedendo, il collega giudica correttamente: «Bei R3 stimmt ein Parameter nicht … Kannst du dir das anschauen?»');
 ok(['blocked','rejected'].includes(S.eqView('R3').status)&&!S.eqView('R3').canCommission,'R3 bloccato finché la pulizia non è rinnovata ('+S.eqView('R3').status+')');
 S.callFor('capo','tagExp@R3');S.fixTick(41);   /* il giocatore chiama il capoturno; la pulizia viene rinnovata (40 min) */
 until(S,()=>recs(S,'R3').some(x=>x.corrects===r3.id),3000);const r3b=recs(S,'R3').find(x=>x.corrects===r3.id);
 ok(!!r3b&&r3.status==='superseded','nuovo record '+(r3b&&r3b.id)+' che sostituisce '+r3.id+' (append-only)');
 let r3ok=false;const play=()=>{for(const id of['R1','R2','R3']){for(const x of recs(S,id).filter(q=>q.status==='awaiting-v2'&&q.by!=='OP1')){playerInspectAll(S,x.id);const rr=S.eqVerify(x.id,'OP1','confirmed',[]);if(id==='R3'&&rr.ok&&x.corrects)r3ok=true}if(S.eqView(id).canCommission)S.eqCommission(id,'OP1')}};
 until(S,()=>{play();return ['R1','R2','R3'].every(id=>S.FLD.tag[id]==='U')},4000);
 ok(r3ok,'secondo visto sul record corretto di R3');ok(['R1','R2','R3'].every(id=>S.FLD.tag[id]==='U'),'R1, R2, R3 in uso dopo le seconde verifiche (R1 finito da Reto al ritorno)')}

/* 3. errore sfuggito: la capoturno lo trova con la verifica a campione: blocco, correzione, ritardo */
{const S=load();S.crewStart();toRequests(S);const r3=recs(S,'R3').filter(x=>x.status==='awaiting-v2').pop();playerInspectAll(S,r3.id);S.eqVerify(r3.id,'OP1','confirmed',[]);
 ok(C(S).score.missed===1&&C(S).loc.some(x=>x.kind==='audit'&&x.eq==='R3'&&x.assignee==='SL1'),'conferma con l’errore: contato come sfuggito, verifica a campione per SL1');
 S.eqCommission('R3','OP1');ok(S.FLD.tag.R3==='U','il giocatore mette R3 in uso');
 until(S,()=>r3.status==='rejected',3000);ok(r3.status==='rejected'&&S.FLD.tag.R3!=='U'&&S.eqView('R3').status!=='in-use','SL1 trova l’errore: record respinto, R3 non più in uso');
 ok(C(S).msgs.some(m=>m.from==='SL1'&&/bleibt gesperrt/.test(m.de)&&m.ref.recs[0]===r3.id),'SL1 lo comunica citando '+r3.id);
 ok(tasks(S,'correct','R3').some(x=>x.assignee===r3.by&&x.state!=='done'),'correzione affidata a chi ha registrato ('+r3.by+')');
 tick(S,50);ok(C(S).score.blockAt.R3!=null,'il blocco conta il ritardo nel rapporto')}

/* 4. «più tardi» tre volte: la capoturno prende la verifica (mai bloccati) */
{const S=load();S.crewStart({err:null});toRequests(S);const m=C(S).msgs.find(x=>x.kind==='verify'&&x.ref.recs.length>=2);
 S.crewAnswer(m.id,'later');S.crewAnswer(m.id,'later');ok(m.ref.tasks.every(id=>S.crewTask(id).assignee==='OP1'),'due rinvii: la verifica resta al giocatore');
 S.crewAnswer(m.id,'later');ok(m.ref.tasks.every(id=>S.crewTask(id).assignee==='SL1')&&C(S).score.esc===1,'terzo rinvio: escalation, la verifica passa alla capoturno SL1');
 until(S,()=>m.ref.recs.every(id=>S.crewRec(id).status!=='awaiting-v2'),3000);ok(m.ref.recs.every(id=>S.crewRec(id).status==='verified'&&P(S).ver.some(v=>v.rec===id&&v.by==='SL1')),'SL1 verifica (giudizio veritiero, nessun errore pianificato)')}

/* 5. un collega verifica una riga del batch record: respinge la riga sbagliata, firma quella giusta */
{const S=load();S.crewStart({err:null,prep:false});const s=S.ST[S.SIM.stepI];ok(s.id==='A1'&&s.ver,'riga A1 con seconda verifica');
 for(const k of['tuta','scarpe','casco','occhiali'])S.FLD.ppe[k]=true;S.FLD.anom.docVer=1;S.judge('doc','ok');s.ck=s.ck.map(()=>true);
 ok(S.stepReady(s),'A1 pronta: il giocatore ha registrato «conforme» (ma la versione è sbagliata)');S.sign('op');s.opBy='OP1';
 S.crewVerifyRow(s);const t1=C(S).loc.find(x=>x.kind==='verify-row'&&x.step==='A1');ok(!!t1,'richiesta di seconda verifica sulla tavola ('+(t1&&t1.id)+')');
 tick(S,3);ok(!s.done,'nessun visto immediato: il collega deve venire');
 until(S,()=>t1.state==='done',3000);ok(t1.result==='rejected'&&!s.done,'il collega respinge: la versione del batch record non è quella dell’ordine');
 ok(C(S).msgs.some(m=>m.ref.task===t1.id&&/^A1: so kann ich nicht visieren/.test(m.de)),'motivo via radio, riferito al compito');
 delete S.FLD.anom.docVer;S.crewVerifyRow(s);const t2=C(S).loc.filter(x=>x.kind==='verify-row').pop();until(S,()=>t2.state==='done',3000);
 ok(s.done&&S.OPS[s.verBy]&&s.verBy!==s.opBy,'evidenza corretta: '+s.verBy+' mette il secondo visto');
 ok(S.F.audit.some(a=>a.user===s.verBy&&/Verificato/.test(a.act)&&a.ref==='A1'),'audit trail con il verificatore')}

/* 6. sicurezza: niente lavoro su un apparecchio sotto LOTO */
{const S=load();S.crewStart({err:null});playerPrep(S,'HY1');until(S,()=>tasks(S,'prep','R2')[0].assignee,3000);S.FLD.lock={R2:1};tick(S,600);
 ok(S.eqView('R2').items.every(i=>i.st==='open'),'R2 sotto LOTO: nessun punto registrato');ok(S.eqView('R1').items.some(i=>i.st!=='open'),'sugli altri si lavora')}

/* 7. salvataggio e ripresa a metà compito: stesso risultato */
{const sig=S=>JSON.stringify({rec:P(S).rec.map(r=>[r.id,r.eq,r.by,r.status,Object.entries(r.values).map(([k,v])=>k+v.recorded+v.by)]),ver:P(S).ver.map(v=>[v.id,v.by,v.result]),task:S.taskBoard().map(x=>[x.id,x.state,x.assignee]),ops:Object.values(C(S).ops).map(o=>[o.st,o.task,o.x.toFixed(2),o.fl]),msgs:C(S).msgs.length});
 const N=900,A=load();A.crewStart();playerPrep(A,'HY1');tick(A,N);const ref=sig(A);
 const B=load();B.crewStart();playerPrep(B,'HY1');let n=0;while(n<N&&!Object.values(C(B).ops).some(o=>o.st==='task'&&!o.mv&&o.cur&&B.taskBoard().some(x=>x.id===o.task&&x.kind==='prep')&&o.n>=1)){tick(B,1);n++}
 const mid=n<N,snap=JSON.stringify({FLD:B.FLD,t:B.SIM.t,F:B.F});
 const B2=load();const d=JSON.parse(snap);for(const k in B2.FLD)delete B2.FLD[k];Object.assign(B2.FLD,d.FLD);B2.SIM.t=d.t;Object.assign(B2.F,d.F);tick(B2,N-n);
 ok(mid,'salvataggio fatto mentre un collega prepara un reattore (passo '+n+')');ok(sig(B2)===ref,'ripresa dal salvataggio: stesso stato finale della partita senza interruzione')}

/* 8. tutti i messaggi radio citano compiti, record o righe reali; testo tedesco senza ß */
{const S=load();S.crewStart();toRequests(S);tick(S,300);const tids=new Set([...S.taskBoard().map(x=>x.id),...C(S).loc.map(x=>x.id)]);
 const badRef=C(S).msgs.filter(m=>(m.ref.recs||[]).some(r=>!S.crewRec(r))||(m.ref.tasks||[]).some(x=>!tids.has(x))||(m.ref.task&&!tids.has(m.ref.task))||(m.ref.step&&!S.ST.some(s=>s.id===m.ref.step)));
 const noRef=C(S).msgs.filter(m=>!m.ref.recs&&!m.ref.tasks&&!m.ref.task&&!m.ref.step&&!m.ref.eq&&!/zurück|Pause/.test(m.de));
 ok(C(S).msgs.length>=6&&badRef.length===0&&noRef.length===0,C(S).msgs.length+' messaggi, riferimenti validi'+(badRef.length+noRef.length?': '+[...badRef,...noRef].map(m=>m.de).join(' | '):''));
 ok(C(S).msgs.every(m=>m.de&&!/ß|[àèìòù]|Freigabe|elektronische Unterschrift/.test(m.de)),'tedesco svizzero: niente ß, niente «Freigabe» / «elektronische Unterschrift»')}

/* 9. Recovery of player-owned HY1 second checks, including older saved games. */
for(const fault of ['stale-reservation','missing-task','safety-lock']){
 const S=load();S.crewStart({err:null});const r=playerPrep(S,'HY1');const rid=r.recId;
 ok(r.ok,'HY1 recovery fixture '+fault);
 const vt=tasks(S,'verify','HY1').find(t=>t.rec===rid);
 if(fault==='stale-reservation'){ok(S.taskReserve(vt.id,'OP2').ok&&op(S,'OP2').task!==vt.id,'reproduce orphan reservation')}
 if(fault==='missing-task')P(S).task=P(S).task.filter(t=>t.id!==vt.id);
 if(fault==='safety-lock'){S.FLD.lock={HY1:1};ok(!S.eqVerify(rid,'OP1','confirmed',[]).ok,'own signature cannot verify');tick(S,100);ok(S.crewRec(rid).status==='awaiting-v2'&&Object.keys(S.eqView('HY1').inspected).length===0,'locked HY1 cannot be verified');delete S.FLD.lock.HY1}
 const finished=until(S,()=>S.crewRec(rid).status==='verified',3000);
 const v=S.eqView('HY1'),ver=v.verification;
 ok(finished&&ver&&ver.by!=='OP1'&&S.OPS[ver.by].quals.includes('verify')&&Object.keys(v.inspected[ver.by]||{}).length===10&&P(S).ver.filter(x=>x.rec===rid).length===1,'recovery '+fault+': all 10 evidence checks and one independent second signature')
}
/* Interrupted row requests must remain actionable and never generate a self signature. */
{const S=load();S.crewStart({err:null});const s=S.ST.find(x=>x.id==='A1');s.op1={by:'OP1'};s.ver=true;s.done=false;
 C(S).loc.push({id:'CT-CANCELLED',kind:'verify-row',step:s.id,state:'cancelled',prio:9,local:1});
 S.crewVerifyRow(s);ok(C(S).loc.some(t=>t.step===s.id&&!['cancelled','done'].includes(t.state)),'cancelled row check can be requested again');
 const t=C(S).loc.find(t=>t.step===s.id&&!['cancelled','done'].includes(t.state));ok(!!t,'one live replacement request exists')}
console.log(bad?'\nFALLITI: '+bad:'\nTUTTO OK');process.exit(bad?1:0);

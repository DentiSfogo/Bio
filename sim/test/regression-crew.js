/* Regressione della squadra (sim/crew.js): persone simulate, tavola dei compiti, verifica a 4 occhi fatta da colleghi.
   Codice vero di engine/steps/field/crew, tempo di simulazione avanzato a passi; nessun browser.
   node sim/test/regression-crew.js */
const fs=require('fs'),path=require('path'),os=require('os'),D=path.join(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const stub=`const $=()=>({classList:{contains:()=>true}});let selEq='HY1',MODE='guided';const HINT={};function audit(u,a,r,d){F.audit.push({t:SIM.t,user:u,act:a,ref:r,det:d||''})}function contDescr(){return ''}var PL={x:0,z:0,fl:0},HSI={};
const acL=(it,de)=>LANG==='de'?de:it;const toast=m=>{TOASTS.push(String(m))};const TOASTS=[];`;
const code=rd('i18n.js')+'LANG="de";'+rd('engine.js')+rd('steps.js')+rd('dcs.js')+stub+rd('guide.js')+rd('field.js')+rd('crew.js')+
 ';const X={};"E,ST,SIM,F,FLD,INSP,PLACES,LCEQ,judge,sign,stepReady,fieldStart,fieldTasks,fieldTick,tagTruth,TOASTS,CREW_OPS,CREW_ERRS,crewStart,crewTick,crewDistribute,crewReserve,crewRelease,crewTasks,crewTask,crewTaskAdd,crewObserve,crewValOk,crewShView,crewShCheck,crewShSign1,crewVerifyRow,crewPlayerVerify,crewPlayerInspect,crewAnswer,crewPerf,cpRec".split(",").forEach(n=>{X[n]=eval(n)});module.exports=X';
const tmp=path.join(os.tmpdir(),'pharmasim-crew-'+process.pid+'.js');
function load(){fs.writeFileSync(tmp,code);delete require.cache[tmp];const S=require(tmp);fs.unlinkSync(tmp);S.fieldStart();return S}
let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL',m)}else console.log('ok  ',m)};
const DT=.2,RDT=1.2;
/* un passo: il tempo di processo avanza (minuti) e, come nel gioco, anche il tempo reale per chi cammina */
function tick(S,n,each){for(let i=0;i<n;i++){S.SIM.t+=DT;S.crewTick(DT,RDT);if(each&&each(i)===true)return i}return n}
const until=(S,pred,max,each)=>{for(let i=0;i<(max||4000);i++){if(pred())return true;tick(S,1,each)}return pred()};
const C=S=>S.FLD.crew,op=(S,id)=>C(S).ops[id],task=(S,kind,eq)=>C(S).tasks.filter(x=>x.kind===kind&&(!eq||x.eq===eq||x.step===eq)),recOf=(S,eq)=>C(S).sh.rec.filter(r=>r.eq===eq);
/* invarianti controllate a ogni passo: un compito ha al massimo una persona; sullo stesso apparecchio una sola persona lavora */
function invariants(S){const ops=Object.values(C(S).ops).filter(o=>o.st==='task'),ts=ops.map(o=>S.crewTask(o.task));
 const ids=ops.map(o=>o.task);if(new Set(ids).size!==ids.length)return 'stesso compito a due persone';
 const ex=ts.filter(x=>x&&['prep','correct','verify','commission'].includes(x.kind)).map(x=>x.eq);if(new Set(ex).size!==ex.length)return 'due persone sullo stesso apparecchio';
 for(const o of ops){const x=S.crewTask(o.task);if(x&&x.reservedBy!==o.id)return 'compito senza prenotazione di chi lo esegue';if(x&&!['TG'].includes(o.id)&&x.kind==='commission')return 'messa in uso senza qualifica'}
 return null}

/* 1. distribuzione per competenza, non 50/50 */
{const S=load();const a=S.crewDistribute(['HY1','R1','R2','R3'],{}),b=S.crewDistribute(['HY1','R1','R2','R3'],{'reac-std':1,hydro:1}),c=S.crewDistribute(['HY1','R1','R2','R3'],{'reac-std':1});
 ok(a.player.join()==='HY1,R1'&&a.crew.join()==='R2,R3','prima volta: il giocatore prepara HY1 e R1, i colleghi R2 e R3');
 ok(b.player.length===0&&b.crew.length===4,'modelli già dimostrati: tutti e quattro ai colleghi');
 ok(c.player.join()==='HY1','solo l’idrogenazione da imparare: al giocatore resta HY1')}

/* 2. qualifiche e prenotazione */
{const S=load();S.crewStart({err:null});const h=S.crewTaskAdd({kind:'prep',eq:'HY1',qual:['prep-reac','prep-hydro'],prio:3});
 ok(!S.crewReserve(h.id,'LB').ok,'LB non ha la qualifica idrogenazione: HY1 non gli viene assegnato');
 ok(!S.crewReserve(h.id,'TG').ok,'il capoturno non prepara reattori (qualifica mancante)');
 ok(S.crewReserve(h.id,'NK').ok,'NK è qualificata: prenota HY1');
 ok(!S.crewReserve(h.id,'NK').ok&&!S.crewReserve(h.id,'LB').ok,'un compito prenotato non si prenota due volte');
 const r2=task(S,'prep','R2')[0];ok(S.crewReserve(r2.id,'LB').ok,'LB prenota R2');
 const dup=S.crewTaskAdd({kind:'verify',eq:'R2',qual:'verify',prio:5});ok(!S.crewReserve(dup.id,'NK').ok,'sullo stesso apparecchio non lavorano due persone insieme');
 S.crewRelease(r2,'LB');ok(r2.state==='open'&&r2.reservedBy==null,'rilascio: il compito torna libero');
 /* con NK assente, HY1 resta aperto: nessuna assegnazione senza qualifica */
 S.crewRelease(h,'NK');C(S).ops.NK.st='away';C(S).ops.NK.until=1e9;for(const x of C(S).tasks)if(x.kind==='prep'&&x.eq!=='HY1')x.state='cancelled';
 tick(S,300);ok(h.state==='open'&&h.reservedBy==null,'senza persone qualificate HY1 resta aperto (LB e TG non lo prendono)')}

/* 3. scenario completo: lavoro dopo la durata, assenza e passaggio, errore del collega, richiesta del secondo visto */
{const S=load();S.crewStart({err:'E1'});let viol=null,firstWork=null,itemEarly=false;
 ok(task(S,'prep').map(x=>x.eq).join()==='R2,R3','compiti di preparazione per R2 e R3');
 until(S,()=>op(S,'NK').st==='task'&&!op(S,'NK').mv&&op(S,'NK').cur,2000,()=>{viol=viol||invariants(S)});
 const v0=S.crewShView('R2');ok(op(S,'NK').cur&&v0.items.every(i=>i.st==='open'),'NK è arrivata a R2: nessun punto è registrato prima del lavoro');
 const tStart=S.SIM.t;tick(S,5);ok(S.crewShView('R2').items.every(i=>i.st==='open'),'dopo 1,0 min di lavoro il primo punto (1,5 min) non è ancora registrato');
 until(S,()=>S.crewShView('R2').items[0].st!=='open',50);const it0=S.crewShView('R2').items[0];
 ok(it0.st==='ok'&&it0.by==='NK'&&S.SIM.t-tStart>=1.5-1e-9,'il punto è registrato da NK solo dopo la sua durata ('+(S.SIM.t-tStart).toFixed(1)+' min)');
 until(S,()=>op(S,'LB').st==='away',3000,()=>{viol=viol||invariants(S)});
 const r3=task(S,'prep','R3')[0],v3=S.crewShView('R3');
 ok(op(S,'LB').st==='away'&&r3.state==='open'&&r3.prevBy==='LB','LB chiamato altrove: R3 rilasciato a metà');
 ok(v3.items.filter(i=>i.st!=='open').length===3&&v3.items.filter(i=>i.by==='LB').length===3,'i tre punti fatti da LB restano registrati a suo nome');
 ok(C(S).msgs.some(m=>m.from==='LB'&&/Lager/.test(m.de)&&m.ref.task===r3.id),'LB lo dice via radio (riferimento al compito '+r3.id+')');
 until(S,()=>r3.reservedBy==='NK'||r3.state==='done',3000,()=>{viol=viol||invariants(S)});
 ok(r3.reservedBy==='NK'||r3.by==='NK','NK prende R3 da LB (riassegnazione)');
 ok(C(S).msgs.some(m=>m.from==='NK'&&/übernehme R3 von Luca/.test(m.de)),'«Ich übernehme R3 von Luca.»');
 until(S,()=>C(S).msgs.some(m=>m.kind==='verify'),4000,()=>{viol=viol||invariants(S)});
 const m=C(S).msgs.find(x=>x.kind==='verify');
 ok(!!m&&/Die R2 und R3 sind vorbereitet\. Kannst du die Parameter kontrollieren und das zweite Visum setzen\?/.test(m.de),'richiesta raggruppata: «'+(m&&m.de)+'»');
 const recIds=C(S).sh.rec.map(r=>r.id),taskIds=C(S).tasks.map(x=>x.id);
 ok(m&&m.ref.recs.length===2&&m.ref.recs.every(r=>recIds.includes(r))&&m.ref.tasks.length===2&&m.ref.tasks.every(x=>taskIds.includes(x)),'il messaggio cita record e compiti reali: '+(m&&[...m.ref.recs,...m.ref.tasks].join(' ')));
 ok(!viol,'invarianti di prenotazione rispettate a ogni passo'+(viol?': '+viol:''));
 const R3=recOf(S,'R3').pop(),R2=recOf(S,'R2').pop();
 ok(R3.values.cal.recorded!==S.crewObserve('R3','cal')&&R3.values.cal.by==='LB','errore del collega rilevabile: R3 taratura registrata '+R3.values.cal.recorded+', sul posto '+S.crewObserve('R3','cal'));
 ok(S.crewPerf(R3).includes('LB')&&S.crewPerf(R3).includes('NK'),'record R3 con due esecutori (LB e NK)');
 ok(S.FLD.tag.R2!=='U'&&S.FLD.tag.R3!=='U','senza secondo visto nessun apparecchio va in uso');
 /* il giocatore verifica: niente visto alla cieca, l'errore si trova, si corregge, si riverifica */
 const blind=S.crewPlayerVerify(R3.id,'confirmed',[]);ok(!blind.ok&&C(S).score.blind===1,'conferma senza aver guardato: rifiutata e contata');
 for(const k of Object.keys(R3.values))S.crewPlayerInspect(R3.id,k);for(const k of Object.keys(R2.values))S.crewPlayerInspect(R2.id,k);
 ok(S.crewPlayerVerify(R3.id,'rejected',['cal']).ok&&C(S).score.caught===1,'il giocatore respinge R3 indicando la taratura: errore trovato');
 ok(S.crewPlayerVerify(R2.id,'confirmed',[]).ok&&C(S).score.v2ok===1,'R2 confermato (valori giusti)');
 const corr=task(S,'correct','R3')[0];ok(!!corr&&corr.assignee==='LB'&&corr.items.join()==='cal','correzione a chi ha registrato il punto sbagliato (LB)');
 ok(S.crewShView('R3').status==='rejected','R3 respinto: non pronto');
 until(S,()=>S.FLD.tag.R2==='U',3000);ok(S.FLD.tag.R2==='U'&&S.FLD.logb.R2.slice(-1)[0].by==='TG','R2: il capoturno lo mette in uso (cartellino IN USO, firma TG)');
 until(S,()=>recOf(S,'R3').length===2,4000);const R3b=recOf(S,'R3').pop();
 ok(R3b&&R3b.corrects===R3.id&&R3b.values.cal.recorded===S.crewObserve('R3','cal')&&R3.status==='superseded','LB corregge: nuovo record che sostituisce '+R3.id);
 ok(C(S).msgs.some(x=>x.kind==='verify'&&x.ref.recs&&x.ref.recs[0]===R3b.id&&/korrigiert/.test(x.de)),'LB chiede di nuovo il secondo visto per il record corretto');
 for(const k of Object.keys(R3b.values))S.crewPlayerInspect(R3b.id,k);ok(S.crewPlayerVerify(R3b.id,'confirmed',[]).ok,'secondo visto sul record corretto');
 until(S,()=>S.FLD.tag.R3==='U',3000);ok(S.FLD.tag.R3==='U','R3 in uso dopo correzione e riverifica')}

/* 4. errore sfuggito: conseguenze (blocco, correzione, ritardo) */
{const S=load();S.crewStart({err:'E2'});until(S,()=>C(S).msgs.some(m=>m.kind==='verify'),5000);
 const R2=recOf(S,'R2').pop();ok(R2.values.clean.recorded!==S.crewObserve('R2','clean'),'E2: validità della pulizia di R2 trascritta male');
 for(const k of Object.keys(R2.values))S.crewPlayerInspect(R2.id,k);S.crewPlayerVerify(R2.id,'confirmed',[]);ok(C(S).score.missed===1,'il giocatore conferma senza vedere l’errore: contato come sfuggito');
 until(S,()=>S.crewShView('R2').status==='blocked',3000);ok(S.crewShView('R2').status==='blocked'&&S.FLD.tag.R2!=='U','il capoturno trova l’errore prima della messa in uso: R2 bloccato');
 ok(C(S).msgs.some(m=>m.from==='TG'&&/gesperrt/.test(m.de)),'TG lo comunica: «… bleibt gesperrt …»');
 until(S,()=>recOf(S,'R2').length===2,4000);const b=recOf(S,'R2').pop();for(const k of Object.keys(b.values))S.crewPlayerInspect(b.id,k);S.crewPlayerVerify(b.id,'confirmed',[]);
 until(S,()=>S.FLD.tag.R2==='U',3000);ok(S.FLD.tag.R2==='U'&&C(S).score.blockMin>0,'dopo correzione e riverifica R2 va in uso; ritardo registrato: '+C(S).score.blockMin.toFixed(1)+' min')}

/* 5. «più tardi» tre volte: il capoturno prende la verifica (mai bloccati) */
{const S=load();S.crewStart({err:null});until(S,()=>C(S).msgs.some(m=>m.kind==='verify'),5000);const m=C(S).msgs.find(x=>x.kind==='verify');
 S.crewAnswer(m.id,'later');S.crewAnswer(m.id,'later');ok(C(S).tasks.filter(x=>x.kind==='verify').every(x=>x.assignee==='P'),'due rinvii: la verifica resta al giocatore');
 S.crewAnswer(m.id,'later');ok(C(S).tasks.filter(x=>x.kind==='verify').every(x=>x.assignee==='TG')&&C(S).score.esc===1,'terzo rinvio: escalation, la verifica passa a TG');
 until(S,()=>S.FLD.tag.R2==='U'&&S.FLD.tag.R3==='U',6000);ok(C(S).sh.ver.filter(v=>v.by==='TG'&&v.result==='confirmed').length===2&&S.FLD.tag.R3==='U','TG verifica (non è esecutore) e gli apparecchi vanno in uso')}

/* 6. un collega verifica la riga del giocatore: respinge una riga sbagliata, firma quella giusta */
{const S=load();S.crewStart({err:null,prep:false});const i=S.ST.findIndex(s=>s.id==='A5'),s=S.ST[i];S.SIM.stepI=i;
 S.FLD.anom['saf:h2det']=1;S.judge('saf:HY1','ok');s.ck=s.ck.map(()=>true);ok(S.stepReady(s),'A5 pronta (il giocatore ha registrato «conforme»)');
 S.sign('op');s.opBy='OP1';ok(s.op1&&!s.done,'A5 firmata dal giocatore, manca la verifica');
 S.crewVerifyRow(s);const t1=task(S,'verify-row','A5')[0];ok(!!t1&&t1.excl==='OP1','richiesta di verifica sulla tavola ('+(t1&&t1.id)+')');
 tick(S,3);ok(!s.done,'nessuna firma immediata: il collega deve prima andare sul posto');
 until(S,()=>t1.state==='done',3000);ok(t1.result==='rejected'&&!s.done,'il collega respinge: il rilevatore H₂ non è in servizio ma è registrato conforme');
 ok(C(S).msgs.some(m=>m.ref.task===t1.id&&/A5: so kann ich nicht visieren/.test(m.de)),'messaggio con il motivo, riferito al compito');
 delete S.FLD.anom['saf:h2det'];S.crewVerifyRow(s);const t2=task(S,'verify-row','A5').pop();
 until(S,()=>t2.state==='done',3000);ok(s.done&&['NK','LB'].includes(s.verBy)&&s.verBy!==s.opBy,'evidenza corretta: '+s.verBy+' firma la verifica (diverso dall’esecutore)');
 ok(S.F.audit.some(a=>a.user===s.verBy&&/Verificato/.test(a.act)&&a.ref==='A5'),'audit trail: firma del verificatore');
 const n=C(S).ops[s.verBy];ok(Math.abs(n.x-S.PLACES.HY1.x)<2&&n.fl===2,'il verificatore è andato a HY1 (piano 2)')}

/* 7. un collega verifica il record di un apparecchio del giocatore e trova il valore sbagliato */
{const S=load();S.crewStart({err:null,prep:false});for(const it of S.crewShView('R1').items){const v=it.k==='seal'?'85':S.crewObserve('R1',it.k);S.crewShCheck('R1',it.k,'P',v)}
 const r=S.crewShSign1('R1','P');ok(r.ok,'il giocatore firma la preparazione di R1 ('+r.recId+')');
 const vt=task(S,'verify','R1')[0];until(S,()=>vt.state==='done',3000);
 const ver=C(S).sh.ver.find(v=>v.rec===r.recId);ok(ver&&ver.result==='rejected'&&ver.discrepancies.some(d=>d.k==='seal')&&ver.by!=='P','il collega ('+(ver&&ver.by)+') respinge: tenuta registrata 85 %, sul posto '+S.crewObserve('R1','seal')+' %');
 ok(C(S).msgs.some(m=>m.kind==='look'&&m.ref.recs[0]===r.recId&&/Bei R1 stimmt ein Parameter nicht/.test(m.de)),'«Bei R1 stimmt ein Parameter nicht … Kannst du dir das anschauen?»');
 ok(task(S,'correct','R1')[0].assignee==='P','la correzione torna al giocatore')}

/* 8. sicurezza: niente lavoro su un apparecchio sotto LOTO */
{const S=load();S.FLD.lock={R2:1};S.crewStart({err:null});tick(S,400);ok(S.crewShView('R2').items.every(i=>i.st==='open')&&task(S,'prep','R2')[0].state==='open','R2 sotto LOTO: nessuno ci lavora')}

const S_items=S=>S.crewShView('R3').items.filter(i=>i.st!=='open').length;
/* 9. salvataggio e ripresa a metà compito: stesso risultato */
{const sig=S=>JSON.stringify({rec:C(S).sh.rec.map(r=>[r.id,r.eq,r.sig1.by,r.status,Object.entries(r.values).map(([k,v])=>k+v.recorded+v.by)]),tasks:C(S).tasks.map(x=>[x.id,x.state,x.by||x.reservedBy]),ops:Object.values(C(S).ops).map(o=>[o.st,o.task,o.x.toFixed(2),o.fl])});
 const A=load();A.crewStart({err:'E1'});tick(A,700);const ref=sig(A);
 const B=load();B.crewStart({err:'E1'});let n=0;while(n<700&&!(op(B,'LB').st==='task'&&!op(B,'LB').mv&&op(B,'LB').left<1&&S_items(B)>=1)){tick(B,1);n++}
 const mid=op(B,'LB').st==='task'&&!op(B,'LB').mv&&S_items(B)>0;const snap=JSON.stringify({FLD:B.FLD,t:B.SIM.t});
 const B2=load();const d=JSON.parse(snap);for(const k in B2.FLD)delete B2.FLD[k];Object.assign(B2.FLD,d.FLD);B2.SIM.t=d.t;tick(B2,700-n);
 ok(mid,'salvataggio fatto mentre LB sta lavorando a R3 (passo '+n+')');ok(sig(B2)===ref,'ripresa dal salvataggio: stesso stato finale della partita senza interruzione')}

/* 10. tutti i messaggi radio citano compiti, record o righe reali */
{const S=load();S.crewStart({err:'E1'});tick(S,900);const recs=C(S).sh.rec.map(r=>r.id),tasks=C(S).tasks.map(x=>x.id),steps=S.ST.map(s=>s.id);
 const badRef=C(S).msgs.filter(m=>(m.ref.recs||[]).some(r=>!recs.includes(r))||(m.ref.tasks||[]).some(x=>!tasks.includes(x))||(m.ref.task&&!tasks.includes(m.ref.task))||(m.ref.step&&!steps.includes(m.ref.step)));
 ok(C(S).msgs.length>=4&&badRef.length===0,C(S).msgs.length+' messaggi, tutti con riferimenti validi');
 ok(C(S).msgs.every(m=>m.de&&!/[àèìòù]/.test(m.de)),'testo tedesco presente in ogni messaggio')}

console.log(bad?'\nFALLITI: '+bad:'\nTUTTO OK');process.exit(bad?1:0);

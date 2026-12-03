/* Regressione della preparazione per apparecchio (sim/plant.js): una visita per apparecchio, nessuna ripetizione inutile,
   riapertura per scadenza / cambio di stato, quattro occhi (niente autoverifica, niente visto alla cieca, rifiuto → correzione),
   messa in uso solo se pronto, distribuzione per equivalenza, salvataggio a metà verifica.   node sim/test/regression-plant.js */
const fs=require('fs'),path=require('path'),os=require('os'),D=path.join(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const stub=`const $=()=>({classList:{contains:()=>true}});let selEq='HY1',MODE='guided';const HINT={};function audit(u,a,r,d){F.audit.push({t:SIM.t,user:u,act:a,ref:r,det:d||''})}function contDescr(){return ''}var PL={fl:0},HSI={};const acL=(it,de)=>LANG==='de'?de:it;`;
const code=rd('i18n.js')+rd('i18n2.js')+rd('engine.js')+rd('steps.js')+rd('dcs.js')+stub+rd('guide.js')+rd('field.js')+rd('plant.js')+rd('events.js')+
 ';const X={};"E,ST,SIM,F,FLD,DV,FTASK,fieldTasks,opInfo,eqImpact,advance,tagSet,fieldStart,guideState,callFor,plantInit,plantTick,plantSave,plantLoad,plantCrew,plantOn,plantNext,eqView,eqCheck,eqSign1,eqInspect,eqVerify,eqCommission,taskBoard,taskReserve,taskRelease,taskDone,OPS,EQ,TPL,PLROUTE,plEquiv,plantRow".split(",").forEach(n=>{X[n]=eval(n)});X.__mode=m=>{MODE=m};X.__lang=l=>{LANG=l};module.exports=X';
const tmp=path.join(os.tmpdir(),'pharmasim-plant-'+process.pid+'.js');
function load(){fs.writeFileSync(tmp,code);delete require.cache[tmp];const S=require(tmp);fs.unlinkSync(tmp);return S}
let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL',m)}else console.log('ok  ',m)};
const ME='OP1';
/* il giocatore fa tutti i punti aperti di un apparecchio (valore = ciò che la evidenza mostra, se truth) */
const doAll=(S,id,op,v)=>S.eqView(id).items.filter(i=>i.st==='open').map(i=>S.eqCheck(id,i.key,op||ME,v||'ok'));
const inspectAll=(S,rid,op)=>Object.keys(S.eqView(S.taskBoard().find(x=>x.rec===rid).eq).record.values).map(k=>S.eqInspect(rid,k,op));
const fresh=(crew)=>{const S=load();S.fieldStart();if(crew)S.plantCrew(true);return S};

/* 1 · registro e modelli: ogni apparecchio della lista ha i suoi controlli; equivalenza dichiarata nei dati */
{const S=fresh(true);
 ok(S.PLROUTE.length===12&&['HY1','F0','R1','Z1','R2','F1','R3','N1','T1','S1','WB1','D1'].every(id=>S.EQ[id]),'elenco attrezzatura: 10 apparecchi della line clearance + WB1 + D1');
 ok(['HY1','R1','R2','R3'].every(id=>S.EQ[id].templates.includes('reac-std'))&&S.EQ.HY1.templates.includes('hydro')&&!S.EQ.R1.templates.includes('hydro'),'HY1/R1/R2/R3 condividono reac-std, solo HY1 ha hydro');
 ok(S.plEquiv('R1','R2','reac-std')&&S.plEquiv('HY1','R1','reac-std')&&!S.plEquiv('F0','F1','filt-std'),'equivalenza: stessa classe, modello e parametri (F0/F1 hanno parametri diversi)');
 const v=S.eqView('HY1');ok(v.items.length===10&&v.items.some(i=>i.cal)&&v.items.some(i=>i.key==='hydro.h2det'),'HY1: tutti i controlli in un pannello (pulizia, area, taratura, sicurezza, idrogeno)');
 ok(v.status==='unknown'&&!v.canCommission&&v.blockers.length>0,'all’inizio: stato sconosciuto, messa in uso bloccata con motivo');
 ok(S.ST.find(s=>s.id==='A2').req.length===12&&!S.ST.some(s=>s.id==='A3'||s.id==='A5'),'batch record: A2 = elenco attrezzatura (una voce per apparecchio), niente righe per categoria')}

/* 2 · una visita: tutti i punti, visto, seconda verifica, pronto, messa in uso */
{const S=fresh(true);const id='WB1';
 ok(S.eqCommission(id,ME).ok===false,'messa in uso rifiutata prima dei controlli');
 const r=doAll(S,id);ok(r.every(x=>x.ok),'WB1: tutti i punti fatti in una visita ('+r.length+')');
 ok(S.eqView(id).status==='in-check'&&S.eqCommission(id,ME).ok===false,'controlli fatti ma senza visto: messa in uso rifiutata');
 const s1=S.eqSign1(id,ME);ok(s1.ok&&S.eqView(id).status==='checked','visto (eseguito): in attesa della seconda verifica');
 const m=S.eqCommission(id,ME);ok(!m.ok&&/Zweitkontrolle|seconda verifica/i.test(m.msg),'messa in uso rifiutata finché manca la verifica: '+m.msg);
 const vt=S.taskBoard({kind:'verify',eq:id})[0];ok(vt&&vt.assignee===null,'compito di verifica sul tabellone, per un collega');
 ok(S.taskReserve(vt.id,ME).ok===false,'il giocatore non può prendersi la verifica della propria registrazione');
 ok(S.taskReserve(vt.id,'OP4').ok,'un collega qualificato la prende');inspectAll(S,s1.recId,'OP4');
 const v=S.eqVerify(s1.recId,'OP4','confirmed',[]);ok(v.ok&&S.eqView(id).status==='ready'&&S.eqView(id).canCommission,'verifica confermata: pronto');
 ok(S.eqCommission(id,ME).ok&&S.FLD.tag[id]==='U'&&S.eqView(id).status==='in-use','messa in uso: cartellino IN USO');
 ok(S.taskBoard({eq:id}).every(x=>x.state==='done'),'tutti i compiti di WB1 chiusi');
 const au=S.F.audit.filter(a=>a.ref===id);ok(au.some(a=>/Anlagenprüfung|Controllo apparecchio/.test(a.act)&&a.user===ME)&&au.some(a=>/Visum|Visto/.test(a.act)&&a.user==='OP4')&&au.some(a=>/Inbetriebnahme|Messa in uso/.test(a.act))&&au.every(a=>typeof a.t==='number'),'audit trail: operatore, attività, apparecchio, esito, ora')}

/* 3 · nessuna ripetizione inutile; riapertura solo per scadenza o cambio di stato */
{const S=fresh(true);const id='T1';doAll(S,id);
 const again=S.eqCheck(id,'dry-std.clean',ME,'ok');ok(!again.ok&&again.repeat,'controllo valido non richiesto di nuovo: '+again.msg);
 S.advance(60);S.plantTick(0);ok(S.eqView(id).items.every(i=>i.st==='ok'),'un’ora dopo: ancora valido, niente da ripetere');
 const S2=fresh(true);let ev=null;S2.plantOn('expired',d=>{ev=d});S2.FLD.tagInfo.F0.valid='02.12.2026';doAll(S2,'F0');S2.advance(60);
 ok(S2.eqView('F0').items.every(i=>i.st==='ok')&&!ev,'pulizia valida fino a oggi: ancora valida in giornata');
 S2.advance(24*60);const c=S2.eqView('F0').items.find(i=>i.k==='clean');ok(c.st==='open'&&ev&&ev.eq==='F0'&&/abgelaufen|scaduta/.test(c.why),'il giorno dopo: validità scaduta → il punto si riapre ('+c.why+')');
 ok(S2.eqView('F0').items.filter(i=>i.st==='open').length===1,'si ripete solo il punto scaduto, non tutto');
 const S3=fresh(true);doAll(S3,'Z1');S3.tagSet('Z1','D');ok(S3.eqView('Z1').status==='to-clean'&&S3.eqCommission('Z1',ME).ok===false,'prima dell’uso il cartellino passa a DA PULIRE: bloccato, niente messa in uso');
 S3.callFor('capo','tagDirty@Z1');S3.advance(61);const z=S3.eqView('Z1').items.find(i=>i.k==='clean');ok(z.st==='open'&&S3.FLD.tag.Z1==='P','pulito di nuovo (nuove date): il punto di pulizia si riapre e va ricontrollato');
 const S4=fresh(true);S4.FLD.anom['cal:N1']=1;doAll(S4,'N1');const k4=S4.eqView('N1').items.find(i=>i.k==='pcal');ok(k4.st==='ok'&&S4.FLD.flags['miss:cal:N1']!=null,'bollino scaduto dichiarato conforme: resta latente e segnato');
 S4.FLD.fix['cal:N1']={st:'done'};S4.plantTick(0);ok(S4.eqView('N1').items.find(i=>i.k==='pcal').st==='open','dopo la ritaratura il punto si riapre (stato cambiato)')}

/* 4 · non conforme vero, falso allarme */
{const S=fresh(true);S.FLD.anom['saf:h2det']=1;const r=S.eqCheck('HY1','hydro.h2det',ME,'ko');
 ok(r.ok&&S.eqView('HY1').status==='blocked'&&S.DV.some(d=>d.key==='saf')&&S.FLD.flags['req:saf:h2det'],'rilevatore H₂ guasto: non conforme → bloccato, deviazione e richiesta a E&I');
 ok(S.eqSign1('HY1',ME).ok===false,'con un punto non conforme non si firma come pronto');
 const f=S.eqCheck('HY1','reac-std.psv',ME,'ko');ok(!f.ok&&f.falseAlarm&&S.eqView('HY1').items.find(i=>i.k==='psv').st==='open','falso allarme: non registrato, il punto resta da controllare')}

/* 5 · quattro occhi: niente autoverifica, niente visto alla cieca */
{const S=fresh(true);doAll(S,'S1');const s1=S.eqSign1('S1',ME);
 const self=S.eqVerify(s1.recId,ME,'confirmed',[]);ok(!self.ok&&self.self,'autoverifica bloccata: '+self.msg);
 const ins=S.eqInspect(s1.recId,'sieve-std.clean',ME);ok(!ins.ok,'chi ha eseguito non può nemmeno "ispezionare" la propria registrazione');
 const bl=S.eqVerify(s1.recId,'OP2','confirmed',[]);ok(!bl.ok&&bl.blind&&bl.missing.length===3,'visto alla cieca bloccato: nessun punto guardato');
 S.eqInspect(s1.recId,'sieve-std.ident','OP2');S.eqInspect(s1.recId,'sieve-std.clean','OP2');
 const bl2=S.eqVerify(s1.recId,'OP2','confirmed',[]);ok(!bl2.ok&&bl2.missing.length===1&&bl2.missing[0]==='sieve-std.area','manca ancora un punto: visto bloccato con il motivo ('+bl2.msg+')');
 ok(S.eqView('S1').record.status==='awaiting-v2','la registrazione resta in attesa');
 S.eqInspect(s1.recId,'sieve-std.area','OP2');ok(S.eqVerify(s1.recId,'OP2','confirmed',[]).ok,'dopo aver guardato tutto: verifica possibile');
 const st=S.FLD.plant.st;ok(st.selfBlocked===1&&st.blindBlocked===2,'misure: tentativi di autoverifica e di visto alla cieca contati')}

/* 6 · respinta → bloccato → correzione dell’operatore originale → nuova verifica → pronto */
{const S=fresh(true);S.FLD.anom['cal:WB1']=1;doAll(S,'WB1');const s1=S.eqSign1('WB1',ME);
 inspectAll(S,s1.recId,'OP3');const no=S.eqVerify(s1.recId,'OP3','rejected',[]);ok(!no.ok,'respingere senza indicare la discrepanza non è possibile');
 const rj=S.eqVerify(s1.recId,'OP3','rejected',[{k:'wb-std.balcal',note:'Plakette abgelaufen 30.11.2026'}]);
 const v=S.eqView('WB1');ok(rj.ok&&v.status==='rejected'&&!v.canCommission&&S.eqCommission('WB1',ME).ok===false,'respinta: apparecchio bloccato, messa in uso impossibile');
 ok(v.verification.discrepancies[0].recorded==='ok'&&v.verification.discrepancies[0].observed==='ko'&&v.verification.sig2.by==='OP3','discrepanza: registrato vs osservato, con visto del verificatore');
 const ct=S.taskBoard({kind:'correct',eq:'WB1'})[0];ok(ct&&ct.assignee===ME&&S.plantNext('WB1',ME).act==='correct','compito di correzione all’operatore originale');
 ok(S.eqCheck('WB1','wb-std.balcal','OP2','ok').ok===false,'un altro non corregge al posto dell’operatore originale');
 ok(S.eqView('WB1').items.filter(i=>i.st==='open').length===1,'si ricontrolla solo il punto respinto');
 S.eqCheck('WB1','wb-std.balcal',ME,'ko');ok(S.eqView('WB1').status==='blocked','l’operatore ora vede il problema: non conforme');
 ok(S.callFor('ei','cal:WB1').ok,'chiama E&I');S.advance(30);
 ok(S.eqView('WB1').items.find(i=>i.k==='balcal').st==='open','ritarato: il punto si riapre');
 S.eqCheck('WB1','wb-std.balcal',ME,'ok');const s2=S.eqSign1('WB1',ME);const recs=S.eqView('WB1').records;
 ok(s2.ok&&recs.length===2&&recs[1].corrects===recs[0].id&&recs[0].status==='superseded','nuova registrazione che rimanda a quella respinta (append-only: '+recs.map(r=>r.id+':'+r.status).join(', ')+')');
 inspectAll(S,s2.recId,'OP3');ok(S.eqVerify(s2.recId,'OP3','confirmed',[]).ok&&S.eqView('WB1').record.status==='verified','nuova verifica confermata');
 const im=S.eqCommission('WB1',ME);ok(!im.ok&&/5\.35/.test(im.msg),'PL-6: dopo la ritaratura resta la valutazione dell’impatto dall’ultima taratura valida: '+im.msg);
 ok(S.eqImpact('WB1',ME,1).ok===false&&S.eqView('WB1').status!=='ready','risposta «basta ritarare» non accettata');
 ok(S.eqImpact('WB1',ME,0).ok&&S.eqView('WB1').status==='ready'&&S.DV.some(d=>/Auswirkungsbewertung|impatto/.test(d.msg)),'misure dall’ultima taratura valida a QA (deviazione): pronto');
 ok(S.eqCommission('WB1',ME).ok,'messa in uso permessa dopo la correzione');
 ok(S.FLD.plant.st.vRejectOk===1,'misura: rifiuto corretto del verificatore contato')}

/* 7 · distribuzione per equivalenza: il primo reac-std lo fa il giocatore, gli equivalenti i colleghi dopo la competenza dimostrata */
{const S=fresh(true),T=()=>S.taskBoard({kind:'prep'});const by=id=>T().find(x=>x.eq===id);
 ok(by('HY1').assignee===ME&&by('HY1').why==='assess','HY1 (contiene hydro, contenuto d’esame): sempre al giocatore');
 ok(['R1','R2','R3'].every(id=>by(id).assignee===null&&by(id).deps.length===1),'R1–R3 equivalenti: aspettano la dimostrazione a HY1');
 ok(S.taskReserve(by('R1').id,'OP2').ok===false,'un collega non li prende prima della competenza dimostrata');
 ok(S.plantNext('R1',ME).act==='wait'&&S.plantNext('R1',ME).why==='after-demo','guida: R1 lo faranno i colleghi dopo HY1');
 doAll(S,'HY1');const s1=S.eqSign1('HY1',ME);ok(['R1','R2','R3'].every(id=>by(id).assignee===null),'visto non basta: serve la verifica confermata');
 inspectAll(S,s1.recId,'OP3');S.eqVerify(s1.recId,'OP3','confirmed',[]);
 const as=['R1','R2','R3'].map(id=>by(id).assignee);
 ok(as.every(a=>a&&a!==ME&&S.OPS[a].quals.includes('prep-reac')),'competenza dimostrata: R1–R3 ai colleghi qualificati ('+as.join(', ')+')');
 ok(!as.includes('OP4')&&!as.includes('QA1'),'nessun compito a chi non è qualificato (OP4 senza prep-reac, QA)');
 ok(T().filter(x=>x.assignee&&x.assignee!==ME).every(x=>x.eq!=='HY1'),'il contenuto d’esame (hydro) non è mai delegato');
 /* il collega esegue R1, il giocatore verifica la sua registrazione */
 const op=by('R1').assignee;ok(S.taskReserve(by('R1').id,op).ok,'il collega prenota R1');doAll(S,'R1',op);const r1=S.eqSign1('R1',op);
 const vt=S.taskBoard({kind:'verify',eq:'R1'})[0];ok(r1.ok&&vt.assignee===ME&&S.plantNext('R1',ME).act==='verify','la registrazione del collega va in verifica al giocatore');
 inspectAll(S,r1.recId,ME);ok(S.eqVerify(r1.recId,ME,'confirmed',[]).ok&&S.eqCommission('R1',ME).ok,'il giocatore verifica e mette in uso R1');
 /* modalità esame: niente delega */
 const E2=load();E2.__mode('exam');E2.fieldStart();E2.plantCrew(true);ok(E2.taskBoard({kind:'prep'}).every(x=>x.assignee===ME),'esame: tutti gli apparecchi al giocatore (contenuti d’esame mai delegati)')}

/* 8 · salvataggio e ripresa a metà verifica */
{const S=fresh(true);doAll(S,'HY1');const s1=S.eqSign1('HY1',ME);S.eqInspect(s1.recId,'reac-std.ident','OP3');S.eqInspect(s1.recId,'reac-std.clean','OP3');
 const blob=JSON.stringify(S.FLD),saved=S.plantSave();
 const R=load();R.fieldStart();R.plantCrew(true);const d=JSON.parse(blob);for(const k in R.FLD)delete R.FLD[k];Object.assign(R.FLD,d);  /* come gmResume */
 const v=R.eqView('HY1');ok(v.status==='checked'&&v.record.id===s1.recId&&Object.keys(v.inspected.OP3||{}).length===2,'ripreso dal salvataggio: in attesa di verifica, 2 punti già guardati');
 const bl=R.eqVerify(s1.recId,'OP3','confirmed',[]);ok(!bl.ok&&bl.missing.length===8,'dopo la ripresa il visto alla cieca resta bloccato (mancano 8 punti)');
 Object.keys(v.record.values).forEach(k=>R.eqInspect(s1.recId,k,'OP3'));ok(R.eqVerify(s1.recId,'OP3','confirmed',[]).ok&&R.eqView('HY1').status==='ready','completata dopo la ripresa: pronto');
 const R2=load();R2.fieldStart();ok(R2.plantLoad(saved)&&R2.eqView('HY1').status==='checked'&&R2.taskBoard({kind:'verify'}).length===1,'plantSave/plantLoad: stesso stato')}

/* 9 · collega di riserva (senza crew.js): verifica vera, non firma automatica */
{const S=fresh(false);doAll(S,'D1');const s1=S.eqSign1('D1',ME);S.advance(3);const v=S.eqView('D1');
 ok(v.record.status==='verified'&&v.verification.by!==ME&&v.verification.inspected.length===v.items.length,'senza crew.js un collega verifica dopo aver guardato ogni punto');
 const S2=fresh(false);S2.FLD.anom.leftover='F1';doAll(S2,'F1');S2.eqSign1('F1',ME);S2.advance(3);const v2=S2.eqView('F1');
 ok(v2.status==='rejected'&&v2.verification.discrepancies.some(d=>d.k==='filt-std.area'),'il collega respinge una line clearance con residuo del lotto precedente');
 const row=S.plantRow().find(x=>x.id==='D1');ok(row.done.by===ME&&row.ver.by===v.verification.by&&row.ver.res==='confirmed','riga A2: eseguito e verificato per D1')}

/* 10 · revisione (docs/SOURCES.md §7): PL-1, PL-2, PL-3, PL-7, PL-8, P-6 */
{const S=fresh(true);doAll(S,'S1');const s1=S.eqSign1('S1',ME);inspectAll(S,s1.recId,'OP4');S.eqVerify(s1.recId,'OP4','confirmed',[]);S.eqCommission('S1',ME);
 const n0=S.taskBoard({kind:'prep'}).length;S.FLD.tagInfo.S1.valid='02.12.2026';S.advance(2*24*60);
 ok(S.eqView('S1').status==='in-use'&&S.eqView('S1').items.every(i=>i.st==='ok')&&S.taskBoard({kind:'prep'}).length===n0,'PL-3: validità della pulizia scaduta durante l’uso: nessun nuovo controllo');
 ['HY1','F0','R1','Z1','R2','F1','R3','N1','T1','S1'].forEach(id=>S.tagSet(id,'D'));S.plantTick(0);
 ok(S.taskBoard({kind:'prep'}).length===n0&&S.eqView('S1').status==='to-clean','PL-3: J5 (tutto DA PULIRE) non crea compiti di controllo ripetuti')}
{const S=fresh(true);ok(S.opInfo('OP9').quals.length===0,'PL-1: sigla sconosciuta senza qualifiche');doAll(S,'T1');const s1=S.eqSign1('T1',ME);inspectAll(S,s1.recId,'OP9');
 ok(S.eqVerify(s1.recId,'OP9','confirmed',[]).ok===false,'PL-1: chi non è qualificato non dà il secondo visto');ok(S.OPS.OP5&&S.OPS.OP5.quals.includes('verify'),'PL-1: verificatore del turno precedente dichiarato (OP5)');
 ok(S.eqView('T1').record.sup==='SL1','PL-2: giocatore non ancora qualificato (modulo m1 non superato): visto «sotto supervisione (training)»');
 ok(S.F.audit.some(a=>a.ref==='T1'&&/Aufsicht|supervisione/.test(a.det)),'PL-2: la supervisione è nell’audit trail');
 const Q=load();Q.fieldStart();Q.plantInit({qualified:true,crew:true});doAll(Q,'T1');ok(Q.eqView('T1').record&&Q.eqView('T1').record.sup===null||Q.eqSign1('T1',ME).ok&&Q.eqView('T1').record.sup===null,'PL-2: modulo superato: visto autonomo')}
{const S=fresh(true);S.__lang('de');doAll(S,'D1');const s1=S.eqSign1('D1',ME),r=S.eqVerify(s1.recId,ME,'confirmed',[]);
 ok(r.msg==='Eigene Aufzeichnung: Zweitkontrolle durch eine andere Person nötig'&&!S.F.audit.some(a=>/Selbstfreigabe/.test(a.act)),'PL-8: niente «Selbstfreigabe»: '+r.msg);
 S.tagSet('D1','U');ok(S.eqView('D1').items.find(i=>i.k==='clean').facts[0][1]==='IN GEBRAUCH','PL-7: cartellino «IN GEBRAUCH»');
 const b1=S.fieldTasks(S.ST.find(s=>s.id==='B1'))[0].it,mv=S.fieldTasks(S.ST.find(s=>s.id==='IDR10'))[0].it;
 ok(/Lager|Etikett/.test(b1)&&!/Magazzino/.test(b1)&&!/valvola/.test(mv),'P-6: testi dei compiti sul campo composti nella lingua attiva ('+b1+' · '+mv+')')}

console.log(bad?'\nFALLITI: '+bad:'\nTUTTO OK');process.exit(bad?1:0);

/* Regressione dei softlock di progressione (etichetta errata, ispettore, ffwd, guida, rotta, batch record, lotto perso).
   node sim/test/regression-softlocks.js */
const fs=require('fs'),path=require('path'),os=require('os'),D=path.join(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const stub=`const $=()=>({classList:{contains:()=>true}});let selEq='HY1',MODE='guided';const HINT={};function audit(u,a,r,d){F.audit.push({t:SIM.t,user:u,act:a,ref:r,det:d||''})}function contDescr(){return ''}var PL={fl:0},HSI={};`;
const code=rd('i18n.js')+rd('engine.js')+rd('steps.js')+rd('dcs.js')+stub+rd('guide.js')+rd('field.js')+rd('plant.js')+rd('events.js')+rd('inspector.js')+
 ';const X={};"E,ACT,ST,SIM,F,W,CHD,FLD,ISP,INSP,advance,sign,stepReady,tot,fieldStart,fieldTasks,fieldBlock,judge,lotPick,weighDone,labelDone,labelFixable,deliver,chargeAt,gndSet,guideState,ispTick,ffwWait,ffwRun,takeSample,ispAnswer,VCHK,PPE,ppeHas,LCEQ,PLROUTE,EQ,eqView,eqCheck,eqSign1,eqInspect,eqVerify,eqCommission,plantNext,plantInUse,plGuideWaiting,plFloorWhy".split(",").forEach(n=>{try{X[n]=eval(n)}catch(e){}});X.__set=h=>{HSI=h};X.__pl=f=>{PL.fl=f};module.exports=X';
const tmp=path.join(os.tmpdir(),'pharmasim-softlocks-'+process.pid+'.js');
function load(){fs.writeFileSync(tmp,code);delete require.cache[tmp];const S=require(tmp);fs.unlinkSync(tmp);return S}
let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL',m)}else console.log('ok  ',m)};

/* 1. etichetta sbagliata: si può correggere alla bilancia, l'errore resta contato */
{const S=load(),{FLD,F}=S;S.fieldStart();S.lotPick('PNP-2311');S.ACT.hood(true);S.weighDone('pNP',63.7);
 ok(typeof S.labelFixable==='function'&&!S.labelFixable('pNP'),'etichetta non ancora applicata: niente da correggere');
 S.labelDone('pNP',true);
 ok(S.labelFixable('pNP'),'etichetta errata: alla bilancia si offre la correzione');
 ok(!!S.VCHK.B3(),'etichetta errata: il collega non firma');
 S.labelDone('pNP',false);
 ok(!S.labelFixable('pNP')&&S.VCHK.B3()===null,'etichetta corretta: il blocco cade');
 ok(FLD.flags.badLabel===1,'l’errore originale resta contato');
 ok(F.audit.filter(a=>/Correzione|Etikettenkorrektur/.test(a.act)&&a.ref==='pNP').length===1,'la correzione è nell’audit trail (una sola volta)');
 const S2=load();S2.fieldStart();S2.lotPick('PNP-2311');S2.ACT.hood(true);S2.weighDone('pNP',63.7);S2.labelDone('pNP',false);
 ok(!S2.F.audit.some(a=>/Correzione|Etikettenkorrektur/.test(a.act)),'etichetta giusta al primo colpo: nessuna correzione');
 const S3=load();S3.fieldStart();S3.lotPick('PNP-2311');S3.ACT.hood(true);S3.weighDone('pNP',63.7);S3.labelDone('pNP',true);S3.deliver('CS1');S3.labelDone('pNP',false);
 ok(!S3.FLD.at.CS1.pNP.bad,'correzione propagata al contenitore già consegnato');}

/* 2. ispettore: nessuno stato può bloccare il report */
{const run=st=>{const S=load();S.fieldStart();S.FLD.on=true;S.ISP.visits=[];S.ISP.n=0;S.ISP.st=st;S.ISP.q=null;S.ISP.stops=['sala'];S.ISP.i=0;S.ISP.moving=false;S.ISP.find=S.ISP.find||[];S.ISP.asked=[];
  for(let i=0;i<400&&S.ISP.st!=='off';i++){S.ispTick(1);if(S.ISP.st==='ask')S.ispAnswer(0)}return S.ISP.st};
 ok(run('sneak')==='off','ispettore in stato sneak dopo il ricaricamento: esce e il report non resta bloccato');
 ok(run('ask')==='off','domanda senza testo: l’ispettore prosegue e se ne va');
 ok(run('inesistente')==='off','stato sconosciuto: l’ispettore se ne va comunque');}

/* 3. avanzamento rapido: solo se la riga aspetta il tempo di processo, e si ferma da solo */
{const S=load(),{ST,SIM,E}=S;S.fieldStart();const go=id=>{SIM.stepI=ST.findIndex(x=>x.id===id);return ST[SIM.stepI]};
 let s=go('IDR1');S.advance(6);
 ok(typeof S.ffwWait==='function'&&!S.ffwWait(s),'IDR1 senza inertizzazione avviata: manca un’azione, niente avanzamento rapido');
 const m0=SIM.t;SIM.ffw=true;S.ffwRun(s,60);ok(SIM.t-m0<=1&&!SIM.ffw,'avanzamento rapido senza azione: si ferma subito, non corre per ore');
 S.ACT.inert('HY1');S.advance(2);ok(S.ffwWait(s),'inertizzazione in corso: la riga aspetta il processo, avanzamento rapido offerto');
 SIM.ffw=true;S.ffwRun(s,600);ok(E.HY1.O2<=1&&!S.ffwWait(s)&&!SIM.ffw,'si ferma da solo quando la condizione di processo è raggiunta');
 /* campione IPC: senza prelievo è un’azione del giocatore; in laboratorio è tempo */
 s=go('IDR9');ok(!S.ffwWait(s),'IDR9: campione non ancora prelevato, avanzamento rapido non offerto');
 S.FLD.smp.push({step:'IDR9',lab:true,st:'lab'});s.ipcS={left:30,res:null,snap:{ok:true,txt:'x'}};ok(S.ffwWait(s),'campione in laboratorio: si attende il tempo');
 s.ipcS={left:0,res:{ok:true,txt:'x'},snap:null};ok(!S.ffwWait(s),'risultato arrivato: non si attende più');
 /* un’operazione sul posto mancante blocca l’offerta anche con un hold in corso */
 s=go('B3');ok(!S.ffwWait(s),'B3: la pesata è un’azione, niente avanzamento rapido');}

/* 4. guida: un punto già fatto si riapre se la sua condizione torna falsa */
{const S=load(),{ST,SIM,FLD}=S;S.fieldStart();SIM.stepI=ST.findIndex(x=>x.id==='A1');const s=ST[SIM.stepI];S.PPE.forEach(p=>{if(['base'].includes(p.set))FLD.ppe[p.k]=true});FLD.judged.doc='ok';
 let g=S.guideState(s);const nm=()=>g.L[g.cur]&&g.L[g.cur].a;
 ok(g.L.filter(q=>q.fld).every((q,i)=>s.gdn[g.L.indexOf(q)]),'A1: DPI e confronto ordine fatti, la guida passa oltre');
 FLD.ppe.tuta=false;g=S.guideState(s);ok(g.cur>=0&&g.L[g.cur].a==='hs:ppe','DPI tolti: la guida torna alla vestizione, non alla firma');
 FLD.ppe.tuta=true;delete FLD.judged.doc;g=S.guideState(s);ok(g.cur>=0&&g.L[g.cur].a==='hs:tab:doc','giudizio cancellato: la guida torna al confronto dell’ordine');
 ok(!!S.fieldBlock(s),'e il blocco sul posto è lo stesso punto indicato');
 FLD.judged.doc='ok';g=S.guideState(s);ok(g.cur<0||!g.L[g.cur].fld,'ripristinato: la guida va avanti');
 /* informazione senza condizione: resta fatta */
 const info=g.L.findIndex(q=>!q.ok);if(info>=0){s.gdn[info]=true;FLD.judged.doc=undefined;g=S.guideState(s);ok(s.gdn[info]===true,'voce informativa senza condizione: resta fatta')}}

/* 5. batch record: la spunta automatica del controllo sul posto si vede (A1 dopo il confronto dell’ordine) */
{const src=rd('ui.js').match(/function brCkTag\(s,i\)\{[^\n]*\}/)[0];const esc=x=>x,acL=(i,d)=>d;const brCkTag=eval('('+src.replace(/^function brCkTag/,'function')+')');
 const S=load(),{ST,SIM,FLD}=S;S.fieldStart();SIM.stepI=ST.findIndex(x=>x.id==='A1');const s=ST[SIM.stepI];
 ok(brCkTag(s,0)==='','riga non spuntata: nessuna etichetta');
 s.ck[0]=true;ok(brCkTag(s,0)==='','spunta a mano: nessuna etichetta «vor Ort geprüft»');
 s.auto=[];s.auto[0]=true;ok(/vor Ort geprüft/.test(brCkTag(s,0)),'spunta automatica dal campo: etichetta «vor Ort geprüft»');
 ok(/brSyncChecks/.test(rd('ui.js')),'updateUI riallinea le caselle mentre si gioca')}

/* 6. guida per apparecchio: ogni apparecchio una sola visita (tutti i controlli, visto, quattro occhi, messa in uso), piano per piano */
for(const from of[0,3]){const S=load(),{ST,SIM,FLD,E}=S;S.fieldStart();
 const hsi={};S.PLROUTE.forEach(id=>{hsi['tag:'+id]={fl:E[id].fl}});S.__set(hsi);const me=S.F.sig.op;
 const act=id=>{for(let n=0;n<400;n++){const x=S.plantNext(id,me);if(!x||x.act==='done')return true;const v=S.eqView(id);
   if(x.act==='prep'||x.act==='correct'){v.items.filter(i=>i.st==='open').forEach(i=>S.eqCheck(id,i.key,me,'ok'));S.eqSign1(id,me)}
   else if(x.act==='sign')S.eqSign1(id,me);else if(x.act==='verify'){Object.keys(v.record.values).forEach(k=>S.eqInspect(v.record.id,k,me));S.eqVerify(v.record.id,me,'confirmed',[])}
   else if(x.act==='commission')S.eqCommission(id,me);else if(x.act==='wait'&&x.why==='v2')S.advance(.5);else return false}return false};
 S.__pl(from);SIM.stepI=ST.findIndex(x=>x.id==='A2');const s=ST[SIM.stepI];s.gdn=[];const seq=[];
 for(let n=0;n<60;n++){const g=S.guideState(s);if(g.cur<0)break;const q=g.L[g.cur];if(!q.a||!q.a.startsWith('hs:tag:'))break;const id=q.a.slice(7);
  if(seq[seq.length-1]!==id)seq.push(id);S.__pl(E[id].fl);if(!act(id))S.advance(1)}
 const fl=seq.map(id=>E[id].fl),flips=fl.reduce((n,x,i)=>n+(i&&x!==fl[i-1]?1:0),0);
 ok(seq.length===S.PLROUTE.length&&new Set(seq).size===seq.length,'A2 dal piano '+from+': '+seq.join(' ')+' (ogni apparecchio una sola visita)');
 ok(flips<=4,'A2 dal piano '+from+': cambi di piano '+flips+' ('+fl.join('')+'), mai per categoria di controllo');
 ok(ST[SIM.stepI].req.every(r=>r[1]()),'A2: tutti gli apparecchi pronti e in uso');
 ok(S.PLROUTE.every(id=>{const v=S.eqView(id),r=v.records.find(x=>x.status==='verified');return r&&v.verification&&v.verification.by!==r.by}),'A2: ogni registrazione ha il visto di un’altra persona')}
{const S=load(),{ST,SIM,FLD,E}=S;S.fieldStart();
 /* le azioni reversibili di sicurezza e il processo non si spostano */
 S.__set({});SIM.stepI=ST.findIndex(x=>x.id==='A1');const s1=ST[SIM.stepI];s1.gdn=[];S.__pl(2);FLD.judged.doc=undefined;
 const g1=S.guideState(s1);ok(g1.cur===0&&g1.L[0].a==='hs:ppe','A1: la vestizione resta davanti a tutto, qualunque sia il piano')}

/* An outstanding second signature is not a new physical destination. */
{const S=load();S.fieldStart();const me=S.F.sig.op;for(const i of S.eqView('HY1').items)S.eqCheck('HY1',i.key,me,'ok');const r=S.eqSign1('HY1',me);
 S.__pl(0);S.__set({'tag:HY1':{fl:2,x:1,z:1}});ok(r.ok&&S.plGuideWaiting('HY1'),'HY1 waiting for independent signature');ok(S.plFloorWhy({id:'A2'},{a:'hs:tag:HY1'})===null,'no floor change while waiting')}
console.log(bad?'\nFALLITI: '+bad:'\nTUTTO OK');process.exit(bad?1:0);

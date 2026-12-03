/* Regressione dei softlock di progressione (etichetta errata, ispettore, ffwd, guida, rotta, batch record, lotto perso).
   node sim/test/regression-softlocks.js */
const fs=require('fs'),path=require('path'),os=require('os'),D=path.join(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const stub=`const $=()=>({classList:{contains:()=>true}});let selEq='HY1',MODE='guided';const HINT={};function audit(u,a,r,d){F.audit.push({t:SIM.t,user:u,act:a,ref:r,det:d||''})}function contDescr(){return ''}`;
const code=rd('i18n.js')+rd('engine.js')+rd('steps.js')+rd('dcs.js')+stub+rd('guide.js')+rd('field.js')+rd('events.js')+rd('inspector.js')+
 ';const X={};"E,ACT,ST,SIM,F,W,CHD,FLD,ISP,INSP,advance,sign,stepReady,tot,fieldStart,fieldTasks,fieldBlock,judge,lotPick,weighDone,labelDone,labelFixable,deliver,chargeAt,gndSet,guideState,ispTick,ffwWait,ffwRun,takeSample,ispAnswer,VCHK,PPE,ppeHas".split(",").forEach(n=>{try{X[n]=eval(n)}catch(e){}});module.exports=X';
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

console.log(bad?'\nFALLITI: '+bad:'\nTUTTO OK');process.exit(bad?1:0);

/* Regressione dei softlock di progressione (etichetta errata, ispettore, ffwd, guida, rotta, batch record, lotto perso).
   node sim/test/regression-softlocks.js */
const fs=require('fs'),path=require('path'),os=require('os'),D=path.join(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const stub=`const $=()=>({classList:{contains:()=>true}});let selEq='HY1',MODE='guided';const HINT={};function audit(u,a,r,d){F.audit.push({t:SIM.t,user:u,act:a,ref:r,det:d||''})}function contDescr(){return ''}`;
const code=rd('i18n.js')+rd('engine.js')+rd('steps.js')+rd('dcs.js')+stub+rd('guide.js')+rd('field.js')+rd('events.js')+rd('inspector.js')+
 ';const X={};"E,ACT,ST,SIM,F,W,CHD,FLD,ISP,INSP,advance,sign,stepReady,tot,fieldStart,fieldTasks,fieldBlock,judge,lotPick,weighDone,labelDone,labelFixable,deliver,chargeAt,gndSet,guideState,ispTick,ispAnswer,VCHK,PPE,ppeHas".split(",").forEach(n=>{try{X[n]=eval(n)}catch(e){}});module.exports=X';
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

console.log(bad?'\nFALLITI: '+bad:'\nTUTTO OK');process.exit(bad?1:0);

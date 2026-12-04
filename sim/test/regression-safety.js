/* Regressione della logica di sicurezza sul campo: insiemi di DPI per attività, etichette sbagliate, LOTO.
   node sim/test/regression-safety.js */
const fs=require('fs'),path=require('path'),os=require('os'),D=path.join(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const stub=`const $=()=>({classList:{contains:()=>true}});let selEq='HY1',MODE='guided';const HINT={};function audit(){}function contDescr(){return ''}`;
const code=rd('i18n.js')+rd('engine.js')+rd('steps.js')+rd('dcs.js')+stub+rd('guide.js')+rd('field.js')+rd('events.js')+
 ';module.exports={FLD,ACT,W,PPE,PPERQ,ppeHas,ppeNeed,ppeMissingKeys,ppeTaskText,ftPPE,fieldStart,lotPick,weighDone,labelDone,deliver,chargeAt,gndSet,callFor,advance,smpLabel,smpDeliver,VCHK,LOTOEQ,INSP,judge,F}';
const tmp=path.join(os.tmpdir(),'pharmasim-safety-'+process.pid+'.js');fs.writeFileSync(tmp,code);const S=require(tmp);fs.unlinkSync(tmp);
let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL',m)}else console.log('ok  ',m)};
const {FLD,ACT}=S;S.fieldStart();
ok(!S.ppeHas('base'),'senza vestizione non hai i DPI di base');
['tuta','scarpe','casco','occhiali'].forEach(k=>FLD.ppe[k]=true);ok(S.ppeHas('base'),'giro in reparto: tuta, scarpe, casco, occhiali');
ok(!S.ppeHas('polveri')&&/Tuta monouso/.test(S.ppeNeed('polveri')),'pesata di polveri tossiche: i DPI di base non bastano');
FLD.ppe.resp=true;ok(!S.ppeHas('polveri')&&S.ppeMissingKeys(['polveri']).sort().join(',')==='guanti2,mono','FFP3 alone is insufficient; remaining items highlighted');
ok(S.ftPPE('polveri').ppeSet==='polveri'&&!S.ftPPE('polveri').ok(),'guide uses the complete PPE rule');
['mono','guanti2','resp'].forEach(k=>FLD.ppe[k]=true);ok(S.ppeMissingKeys(['polveri']).length===0&&S.ftPPE('polveri').ok(),'all required PPE advances the guide');ok(S.ppeHas('polveri'),'tuta monouso, doppi guanti e FFP3: polveri ok');
FLD.ppe.resp=false;FLD.ppe.papr=true;ok(S.ppeHas('polveri'),'l’elettroventilatore vale al posto della FFP3');
ok(!S.ppeHas('corrosivi'),'anidride acetica: servono visiera, guanti chimici e grembiule');
ok(S.ppeHas('mani'),'i doppi guanti valgono come guanti');ok(!S.ppeHas('det'),'il rilevatore portatile è un DPI a parte');
/* etichetta sbagliata: il collega non firma e il carico è bloccato */
S.lotPick('PNP-2311');ACT.hood(true);ok(S.weighDone('pNP',63.7)===null,'pesata registrata');S.labelDone('pNP',true);
ok(/non corrisponde/.test(S.VCHK.B3()||''),'etichetta con lotto sbagliato: il verificatore non firma');
S.deliver('CS1');S.gndSet('CS1',true);ok(/non corrisponde/.test(S.chargeAt('pNP')||''),'etichetta sbagliata: il carico non parte');
S.labelDone('pNP',false);ok(S.VCHK.B3()===null,'etichetta corretta: verifica possibile');
/* LOTO: la manutenzione non apre finché l'operatore non ha messo in sicurezza */
FLD.anom.cloth=1;S.judge('cloth:Z1','ko');const r=S.callFor('mecc','cloth');ok(r.ok&&FLD.fix.cloth.st==='loto'&&FLD.fix.cloth.eq==='Z1','tela di Z1: la manutenzione aspetta il LOTO');
S.advance(60);ok(!S.INSP['cloth:Z1'].ok(),'senza LOTO il lavoro non parte: dopo un’ora la tela è ancora rotta');
FLD.fix.cloth.st='wait';S.advance(35);ok(S.INSP['cloth:Z1'].ok(),'dopo il LOTO la riparazione viene eseguita');
ok(S.callFor('ei','cal:WB1').ok&&FLD.fix['cal:WB1'].st==='wait','una ritaratura non richiede LOTO');
/* dopo la riparazione il lucchetto resta: diventa un compito normale (punto giallo, voce in guida) */
{const src=rd('safety.js').match(/function lotoRemovable\(\)\{[^\n]*\}/)[0];const lotoRemovable=eval('('+src.replace(/^function lotoRemovable/,'function')+')');
 FLD.lock={};ok(lotoRemovable()===null,'nessun lucchetto: niente da togliere');
 FLD.lock.Z1=true;FLD.fix.cloth.st='wait';ok(lotoRemovable()===null,'la manutenzione lavora ancora: il lucchetto resta dov’è');
 S.advance(60);ok(FLD.fix.cloth.st==='done'&&lotoRemovable()==='Z1','riparazione finita: togliere il lucchetto di Z1 è un compito aperto');
 FLD.lock.Z1=false;ok(lotoRemovable()===null,'lucchetto tolto: compito chiuso');
 ok(/o\['loto:'\+lr\]=1/.test(rd('safety.js'))&&/a:'hs:loto:'\+eq/.test(rd('safety.js')),'il compito compare tra i punti gialli e nella guida')}
console.log(bad?'\nFALLITI: '+bad:'\nTUTTO OK');process.exit(bad?1:0);

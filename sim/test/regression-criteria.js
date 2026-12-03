/* Regression of the acceptance-criteria teaching layer (sim/criteria.js).   node sim/test/regression-criteria.js
   (on-site check cards cardInsp / INSP are covered by sim/teach.js and sim/test/regression-teach.js, Academy)
   1 every decision of the plant panel (all template items) and the status tag has a lesson with all
     five parts (what, why, criterion, how to read, what if nonconforming) and two worked examples (one conform, one not);
   2 criteria are never invented: every numeric limit the simulation evaluates (evidence "· min X" / "· max X", with and without
     the anomaly) appears in the criterion text of that check, and every criterion carries a source class (sim / ref + reference);
   3 assistance fades: guided = full lesson, gauge with acceptance zone, decision locked until both examples are right;
     practice = criterion + neutral gauge, reasons under «Hilfe», no lock; exam = only «Was prüfe ich?», no criterion, gauge or example;
   4 German screens contain no Italian and no «ß». */
const fs=require('fs'),path=require('path'),os=require('os'),D=path.join(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const stub=`const $=()=>({classList:{contains:()=>true}});let selEq='HY1',MODE='guided';const HINT={};function audit(){}function contDescr(){return ''}var PL={fl:0},HSI={};const acL=(it,de)=>LANG==='de'?de:it;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));`;
const code=rd('i18n.js')+rd('i18n2.js')+rd('engine.js')+rd('steps.js')+rd('dcs.js')+stub+rd('guide.js')+rd('field.js')+rd('plant.js')+rd('events.js')+rd('criteria.js').replace(/if\(typeof module!=='undefined'\)module\.exports=[^\n]*/,'')+
 ';const X={};"FLD,INSP,TPL,I_,PLROUTE,fieldStart,plantInit,CR,crKind,crBlock,crLocked,crGauges,crSt,t".split(",").forEach(n=>{X[n]=eval(n)});X.__mode=m=>{MODE=m};X.__lang=l=>{LANG=l};module.exports=X';
const tmp=path.join(os.tmpdir(),'bio-criteria-'+process.pid+'.js');fs.writeFileSync(tmp,code);const S=require(tmp);fs.unlinkSync(tmp);
let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL',m)}else console.log('ok  ',m)};
S.fieldStart();S.__lang('de');
const both=(p)=>Array.isArray(p)&&p.length===2&&p[0]&&p[1];
/* 1 coverage */
const itemKeys=[...new Set(Object.values(S.TPL).flatMap(T=>T.items))],inspKeys=Object.keys(S.INSP);
const miss=[];for(const k of itemKeys)if(!S.CR[S.crKind(k)])miss.push('item '+k);if(!S.CR.tag)miss.push('tag');
ok(!miss.length,'every plant-panel check has a lesson ('+itemKeys.length+' template items) and the status tag too '+miss.join(','));
const parts=[];for(const [k,C] of Object.entries(S.CR)){if(!both(C.what)||!both(C.why)||!both(C.read)||!both(C.bad))parts.push(k+':text');if(!C.crit||!C.crit.length||C.crit.some(c=>!c.it||!c.de))parts.push(k+':crit');
 if(!C.ex||C.ex.length<2||!C.ex.some(e=>e[2])||!C.ex.some(e=>!e[2]))parts.push(k+':examples')}
ok(!parts.length,'each lesson: what / why / criterion / how to read / if nonconforming + one conform and one nonconforming example '+parts.join(','));
const src=[];for(const [k,C] of Object.entries(S.CR))for(const c of C.crit){if(!['sim','ref'].includes(c.src))src.push(k);if(c.src==='ref'&&!c.ref)src.push(k+':ref-name')}
ok(!src.length,'every criterion is labelled Simulator-Annahme or a named public reference '+src.join(','));
/* 2 limits come from the simulation itself: evidence with the anomaly off and on */
const ANOM={util:['n2','pw'],'saf:HY1':['saf:seal'],seal:['saf:seal']};
const facts=[];const grab=(kind,F)=>F.forEach(f=>{const m=String(f[1]).match(/·\s*(min|max)\s*([\d.,]+)/);if(m)facts.push([kind,m[1],m[2],f[0]])});
for(const k of itemKeys){const it=S.I_[k];for(const id of S.PLROUTE){try{grab(S.crKind(k),it.ev(id))}catch(e){}}}
S.FLD.anom.util='n2';grab('n2',S.I_.n2.ev('HY1'));delete S.FLD.anom.util;S.FLD.anom['saf:seal']=1;grab('seal',S.I_.seal.ev('HY1'));grab('seal',S.I_.seal.ev('R1'));delete S.FLD.anom['saf:seal'];
const sym={min:'≥',max:'≤'},lim=[];for(const [kind,mm,v] of facts){const C=S.CR[kind],txt=C.crit.map(c=>c.de).join(' | ');if(!txt.includes(sym[mm]+' '+v))lim.push(kind+' '+mm+' '+v)}
ok(facts.length>=3&&!lim.length,'every numeric limit shown in the evidence ('+facts.length+' rows) is stated in the criterion of that check '+[...new Set(lim)].join(','));
/* 3 assistance fades */
const F=[['Netzstickstoff','6,2 barg · min 5,0'],['Kalibrierplakette','gültig bis 31.03.2027'],['Heute','02.12.2026']];
S.__mode('guided');const g=S.crBlock('n2',F);
ok(/Was prüfe ich\?/.test(g)&&/Warum ist das wichtig\?/.test(g)&&/Annahmekriterium/.test(g)&&/So liest du den Wert/.test(g)&&/Wenn nicht konform/.test(g),'guided: all five teaching parts are shown');
ok(/cr-okz/.test(g)&&(g.match(/<figure class="cr-g">/g)||[]).length===2,'guided: numeric and date gauge built from the real evidence, with acceptance zone');
ok(/Simulator-Annahme/.test(g)&&/validierte SOP/.test(g),'guided: limits labelled as simulator assumptions, site SOP governs');
ok(S.crLocked('n2'),'guided: decision locked before the worked examples');
const st=S.crSt('n2');st.ex[0]=1;ok(S.crLocked('n2'),'guided: still locked with one example');st.ex[1]=1;ok(!S.crLocked('n2'),'guided: unlocked after both examples are classified correctly');
ok(!/data-crx/.test(S.crBlock('n2',F)),'guided: solved examples show the explanation, not the buttons');
S.__mode('auto');S.FLD.learn={};const a=S.crBlock('n2',F);
ok(!S.crLocked('n2')&&/Annahmekriterium/.test(a)&&/<details class="cr-help">/.test(a)&&!/cr-okz/.test(a)&&/cr-g/.test(a),'practice: criterion and neutral gauge, reasons under «Hilfe», never locked');
S.crSt('n2').n=2;const a2=S.crBlock('n2',F);ok(/<details class="cr-help">[\s\S]*Annahmekriterium/.test(a2)&&!/^[\s\S]*Annahmekriterium[\s\S]*<details/.test(a2),'practice: after two own decisions the criterion is folded too');
S.__mode('exam');const x=S.crBlock('n2',F);
ok(/Was prüfe ich\?/.test(x)&&!/Annahmekriterium|cr-g|data-crx|Warum|cr-okz|5,0/.test(x)&&!S.crLocked('n2'),'exam: only the task, no criterion, gauge, example, reason or limit');
/* 4 language */
S.__mode('guided');S.FLD.learn={};const all=Object.keys(S.CR).map(k=>S.crBlock(k,F)).join('\n').replace(/<[^>]+>/g,' ');
const IT=/\b(il|della|delle|che|non conforme|Conforme|esempio|controllo|valore|limite|perché)\b/i;const hit=all.match(IT);
ok(!hit,'German screens contain no Italian'+(hit?' ('+hit[0]+')':''));ok(!/ß/.test(all),'German screens use ss, never ß');
S.__lang('it');const it=S.crBlock('n2',F);ok(/Cosa controllo\?/.test(it)&&/Criterio di accettazione/.test(it),'Italian strings exist for the IT build');
console.log(bad?'\nCRITERIA FAIL '+bad:'\nCRITERIA PASS');process.exit(bad?1:0);

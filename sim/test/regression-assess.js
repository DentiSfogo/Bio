/* BIO-09: the shift assessment never turns missing evidence into a score or a strength. */
const assert=require('node:assert/strict');const {AS_RULES,asEvaluate}=require('../assess.js');const {DB_OUT,DB_ST,DB_ART,dbStrengthArt}=require('../debrief.js');
assert.deepEqual(Object.keys(DB_ART).sort(),['anomFound','devGood','lines','ppe','rowsClean','safetySteps']);
assert.equal(dbStrengthArt('ppe'),'','asset-free fallback');
assert.equal(dbStrengthArt('unknown'),'','unknown achievements have no image');
const base={lvl:0,complete:false,rowsTotal:9,rowsSigned:0,rowsClean:0,checks:0,subsDone:0,subsTotal:0,safetySteps:0,viol:[],ilk:0,gdpExc:0,fake:0,missed:0,devOpen:0,devBad:0,devCritOpen:false,devGood:0,anomFound:0,quality:null,inspection:null,ppeBeforeProd:false};
const ev=o=>asEvaluate({...base,...o});let n=0;const ok=(c,m)=>{assert.ok(c,m);n++};
/* 1 fresh start, exit at 0:06 with nothing done (owner screenshot 01 without the violation) */
let A=ev({});ok(A.outcome==='not_assessed','no evidence -> not assessed');ok(A.dims.safety.st==='not_assessed'&&A.dims.gmp.st==='not_assessed','no evidence: safety and GMP not assessed');
ok(A.strengths.length===0,'no strength from absence of errors');ok(A.coverage.pct===0&&A.coverage.total===9,'coverage 0 of 9');ok(!JSON.stringify(A).includes('100'),'no 100 anywhere in an empty assessment');
/* 2 early exit after walking into production without PPE (owner screenshot 01) */
A=ev({viol:[{k:'ppe',msg:'In reparto senza i DPI di base',w:2}]});ok(A.outcome==='incomplete','violation without finished work -> incomplete, not passed');
ok(A.dims.safety.st==='issues'&&A.dims.safety.viol===1,'single violation counted');ok(A.dims.gmp.st==='not_assessed','GMP still not assessed: nothing signed');ok(A.strengths.length===0,'no GMP strength');
ok(A.issues.some(i=>i.k==='viol'),'violation listed as an issue');
/* 3 partial: PPE + one row done correctly */
A=ev({rowsSigned:1,rowsClean:1,safetySteps:1,subsDone:3,ppeBeforeProd:true});ok(A.outcome==='incomplete','partial -> incomplete');
ok(A.dims.safety.st==='insufficient','1 safety step < threshold -> insufficient');ok(A.dims.gmp.st==='insufficient','1 row < threshold -> insufficient');
ok(A.strengths.some(s=>s.k==='ppe')&&!A.strengths.some(s=>s.k==='rowsClean'),'PPE strength observed, row strength needs enough rows');ok(A.coverage.pct===11,'1 of 9 = 11 %');
/* 4 wrong action: ticked without checking */
A=ev({rowsSigned:3,rowsClean:2,safetySteps:3,fake:1});ok(A.dims.gmp.st==='issues','fake tick -> GMP issues');ok(A.issues.some(i=>i.k==='fake'),'fake tick listed');ok(!A.strengths.some(s=>s.k==='rowsClean'),'no clean-row strength with a fake tick');
/* 5 corrected mistake: the engine removes the fake tick when the check is really done -> clean again */
A=ev({rowsSigned:3,rowsClean:3,safetySteps:3,fake:0});ok(A.dims.gmp.st==='ok'&&A.outcome==='incomplete','corrected and partial');
/* 6 complete, guided, clean, enough evidence */
A=ev({complete:true,rowsSigned:9,rowsClean:9,safetySteps:4,ppeBeforeProd:true});ok(A.outcome==='passed','complete with evidence -> passed');ok(A.dims.competency.st==='guided','guided mode never demonstrates competence');
/* 7 complete, independent, clean */
A=ev({lvl:1,complete:true,rowsSigned:9,rowsClean:9,safetySteps:4});ok(A.dims.competency.st==='demonstrated','independent clean complete demonstrates (simulator)');
/* 8 complete but too little safety evidence -> completed, not passed */
A=ev({lvl:1,complete:true,rowsSigned:9,rowsClean:9,safetySteps:1});ok(A.outcome==='completed'&&A.dims.competency.st==='not_demonstrated','thin evidence -> completed, competence not shown');
/* 9 complete with a critical violation -> failed */
A=ev({lvl:2,complete:true,rowsSigned:9,rowsClean:9,safetySteps:4,viol:[{k:'saf',msg:'x',w:3}]});ok(A.outcome==='failed'&&A.dims.safety.st==='critical','critical violation fails');
/* 10 complete with minor GDP exception -> needs work */
A=ev({lvl:1,complete:true,rowsSigned:9,rowsClean:8,safetySteps:3,gdpExc:1});ok(A.outcome==='needs_work','GDP exception -> needs work');
/* 11 QC out of spec -> failed */
A=ev({lvl:1,complete:true,rowsSigned:9,rowsClean:9,safetySteps:3,quality:false});ok(A.outcome==='failed','QC fail -> failed');
/* labels exist for every outcome and status; thresholds are documented constants */
for(const o of ['not_assessed','incomplete','failed','needs_work','completed','passed'])ok(typeof DB_OUT[o]==='function','outcome text '+o);
for(const s of ['not_assessed','insufficient','ok','issues','critical','complete','partial','none','guided','demonstrated','not_demonstrated'])ok(DB_ST[s]&&typeof DB_ST[s][1]==='function','status text '+s);
ok(AS_RULES.minSafetySteps>=3&&AS_RULES.minRows>=3,'thresholds above one observation');
console.log('Assessment: no evidence, early exit, partial, wrong/corrected action, complete, guided vs independent, critical: PASS ('+n+' checks)');

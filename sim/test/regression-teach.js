/* V3: conformity checks teach the comparison (sim/teach.js) and line-level evidence feeds the assessment. */
const assert=require('node:assert/strict');global.acL=(it,de)=>de;global.LANG='de';
const {tqParse,tqKey,TQX}=require('../teach.js');const {asEvaluate}=require('../assess.js');let n=0;const ok=(c,m)=>{assert.ok(c,m);n++};
let p=tqParse('6,2 barg · min 5,0');ok(p&&p.v===6.2&&p.lim===5&&p.kind==='min'&&p.u==='barg','min limit parsed');
p=tqParse('0,9 µS/cm · max 5,1');ok(p&&p.kind==='max'&&p.v===0.9&&p.lim===5.1,'max limit parsed');
p=tqParse('182 bar · min 60');ok(p&&p.v===182&&p.lim===60,'integer values parsed');
ok(tqParse('−12 °C · disponibile')===null,'no limit -> no gauge');ok(tqParse('integra, senza fori')===null,'text fact -> no gauge');
for(const id of ['doc','util','saf:HY1','cloth:Z1','cart:F1','plate:N1','sieve:pre','sieve:post','cal:TT1'])ok(tqKey(id)&&TQX[tqKey(id)].rule,'lesson with criterion for '+id);
for(const k in TQX)for(const f of ['what','where','why','rule'])ok(TQX[k][f]&&!/ß/.test(TQX[k][f]),'Swiss German '+k+'.'+f);
const base={lvl:1,complete:false,rowsTotal:9,rowsSigned:1,rowsClean:1,safetySteps:1,viol:[]};
let A=asEvaluate({...base,tqN:7,tqRight:7});ok(A.strengths.some(s=>s.k==='lines'&&s.n===7),'line reasoning is a strength with enough evidence');
A=asEvaluate({...base,tqN:2,tqRight:2});ok(!A.strengths.some(s=>s.k==='lines'),'two lines are not enough evidence');
A=asEvaluate({...base,tqN:7,tqRight:4});ok(!A.strengths.some(s=>s.k==='lines')&&A.issues.some(i=>i.k==='lines'&&i.n===3),'wrong lines listed in practice');
A=asEvaluate({...base,lvl:0,tqN:7,tqRight:4});ok(!A.issues.some(i=>i.k==='lines'),'guided mistakes are learning, not issues');
console.log('Teaching checks: limits parsed, every check has what/where/why/criterion, line evidence in assessment: PASS ('+n+' checks)');

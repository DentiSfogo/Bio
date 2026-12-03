/* ---------- Evidence-based shift assessment (BIO-09) ----------
   The debrief rates a dimension only when the simulation recorded enough observed actions for it.
   - Absence of a recorded violation is NOT a score: with too little evidence a dimension is "not assessed".
   - No 0–100 scores. Counts are shown with their denominator (e.g. "3 of 9 rows").
   - Thresholds are illustrative training assumptions of this prototype (docs/ASSESSMENT.md), not validated
     acceptance criteria and not a workplace qualification.
   asEvaluate() is pure (no DOM, no game globals) so it is unit-tested in Node (sim/test/regression-assess.js).
   asCollect() reads the live simulation state and is only called in the browser. */
const AS_RULES={
 minSafetySteps:3,   /* observed safety actions (PPE, grounding, valve line-up…) needed before safety behaviour is rated */
 minRows:3,          /* batch-record rows signed by the player needed before documentation is rated */
 critWeight:3        /* a single violation of this weight (or more) is critical */
};
const asPlural=(n,one,many)=>n===1?one:many;
function asEvaluate(I){
 const R=AS_RULES,lvl=I.lvl|0,viol=I.viol||[],total=Math.max(0,I.rowsTotal|0),signed=Math.max(0,I.rowsSigned|0);
 const pct=total?Math.round(signed/total*100):0;
 const completion={st:I.complete?'complete':signed>0?'partial':'none',done:signed,total,pct};
 /* safety behaviour: observed violations always count; "ok" needs enough observed safety actions */
 const crit=viol.filter(v=>(v.w||1)>=R.critWeight).length,ilk=I.ilk|0;
 const safety={obs:I.safetySteps|0,viol:viol.length,crit,ilk,items:viol.map(v=>({k:v.k,msg:v.msg,w:v.w||1}))};
 safety.st=crit?'critical':viol.length?'issues':safety.obs>=R.minSafetySteps?'ok':safety.obs>0?'insufficient':'not_assessed';
 /* GMP and documentation: rated on signed rows and the checks behind them */
 const gi={exc:I.gdpExc|0,fake:I.fake|0,missed:I.missed|0,open:I.devOpen|0,bad:I.devBad|0};
 const gIssues=gi.exc+gi.fake+gi.missed+gi.open+gi.bad;
 const gmp={rows:signed,clean:Math.max(0,Math.min(signed,I.rowsClean==null?signed:I.rowsClean|0)),checks:I.checks|0,issues:gi,n:gIssues};
 gmp.st=gIssues&&(gi.fake||gi.open||gi.missed)&&I.devCritOpen?'critical':gIssues?'issues':signed>=R.minRows?'ok':signed>0||gmp.checks>0?'insufficient':'not_assessed';
 const quality={st:I.quality==null?'not_assessed':I.quality?'ok':'issues'};
 const inspection={st:!I.inspection?'not_assessed':I.inspection.crit?'issues':'ok',n:I.inspection?I.inspection.n|0:0};
 const anyEvidence=signed>0||safety.obs>0||viol.length>0||gmp.checks>0||(I.subsDone|0)>0;
 const issuesN=viol.length+gIssues+(quality.st==='issues'?1:0)+(inspection.st==='issues'?1:0);
 const critical=crit>0||!!I.devCritOpen||quality.st==='issues';
 let outcome;
 if(!anyEvidence)outcome='not_assessed';
 else if(!I.complete)outcome='incomplete';
 else if(critical)outcome='failed';
 else if(issuesN)outcome='needs_work';
 else if(safety.st!=='ok'||gmp.st!=='ok')outcome='completed';   /* complete, nothing wrong seen, but evidence below rating threshold */
 else outcome='passed';
 /* competency: only independent practice or exam can show it; guided mode helps, so it never "demonstrates" */
 const competency={st:lvl===0?(I.complete?'guided':'not_assessed'):outcome==='passed'?'demonstrated':I.complete?'not_demonstrated':'not_assessed',lvl};
 /* strengths: only positive, observed evidence, never the absence of a problem */
 const strengths=[],issues0=[];
 if(I.ppeBeforeProd)strengths.push({k:'ppe'});
 if(safety.st==='ok')strengths.push({k:'safetySteps',n:safety.obs});
 if(gmp.rows>=R.minRows&&gmp.clean===gmp.rows&&!gIssues)strengths.push({k:'rowsClean',n:gmp.rows});
 if((I.anomFound|0)>0)strengths.push({k:'anomFound',n:I.anomFound|0});
 if((I.devGood|0)>0)strengths.push({k:'devGood',n:I.devGood|0});
 /* line-by-line conformity reasoning (sim/teach.js): strength only with enough lines and ≥ 80 % right */
 const tqN=I.tqN|0,tqR=I.tqRight|0;if(tqN>=R.minSafetySteps&&tqR/tqN>=.8)strengths.push({k:'lines',n:tqR,tot:tqN});
 if(tqN&&tqR<tqN&&lvl>0)issues0.push({k:'lines',sev:'min',n:tqN-tqR,tot:tqN});
 const issues=issues0;
 viol.forEach(v=>issues.push({k:'viol',sev:(v.w||1)>=R.critWeight?'cri':'maj',msg:v.msg,vk:v.k}));
 if(gi.fake)issues.push({k:'fake',sev:'maj',n:gi.fake});
 if(gi.exc)issues.push({k:'gdp',sev:'min',n:gi.exc});
 if(gi.missed)issues.push({k:'missed',sev:'maj',n:gi.missed});
 if(gi.open)issues.push({k:'devOpen',sev:I.devCritOpen?'cri':'maj',n:gi.open});
 if(gi.bad)issues.push({k:'devBad',sev:'min',n:gi.bad});
 if(quality.st==='issues')issues.push({k:'quality',sev:'cri'});
 if(inspection.st==='issues')issues.push({k:'inspection',sev:'maj',n:inspection.n});
 if(!I.complete&&anyEvidence)issues.push({k:'incomplete',sev:'info',n:total-signed});
 return {outcome,coverage:completion,dims:{completion,safety,gmp,quality,inspection,competency},strengths,issues,
  next:I.next||null,procMin:I.procMin|0,lvl,rules:R}}

/* reads the live game state (browser only) */
function asCollect(o){o=o||{};
 const i0=Math.max(0,ST.findIndex(s=>s.id===GM.mis.from)),end=GM.end,rows=ST.slice(i0,end);
 const signedRows=rows.filter(s=>s.done||s.op1),excIds=new Set((o.exc||[]).map(e=>e.id||e.step||e[0]));
 let safetySteps=0,subsDone=0,subsTotal=0,checks=0;
 rows.forEach((s,k)=>{if(i0+k>SIM.stepI)return;let L=[];try{L=guideOf(s)}catch(e){}
  L.forEach((q,i)=>{if(!q.ok)return;subsTotal++;if(s.gdn&&s.gdn[i]){subsDone++;if(q.live)safetySteps++}});
  if(Array.isArray(s.ck))checks+=s.ck.filter(Boolean).length});
 const devCritOpen=DV.some(d=>DVM[d.key]&&DVM[d.key].cls==='cri'&&d.st==='aperta');
 const devGood=DV.filter(d=>d.st!=='aperta'&&(d.pts||0)>=80).length;
 const anomFound=Object.keys(FLD.anom||{}).filter(k=>FLD.fix&&FLD.fix[k]).length;
 let next=null;try{const s=ST[SIM.stepI];if(s&&!o.complete){const g=guideState(s),q=g.cur>=0?g.L[g.cur]:null;next={row:s.id,op:t(s.op),sub:q?(LANG==='de'?q.de:q.it):null}}}catch(e){}
 return {lvl:GM.lvl,complete:!!o.complete,rowsTotal:rows.length,rowsSigned:signedRows.length,
  rowsClean:signedRows.filter(s=>!excIds.has(s.id)&&!(s.fk&&s.fk.length)).length,checks,subsDone,subsTotal,safetySteps,
  viol:FLD.viol.slice(),ilk:o.ilkN|0,gdpExc:(o.exc||[]).length,fake:(o.fk||[]).length,missed:o.miss|0,
  devOpen:typeof dvOpenN==='function'?dvOpenN():0,devBad:o.badDeviation|0,devCritOpen,devGood,anomFound,
  quality:o.quality==null?null:!!o.quality,inspection:o.isp==null?null:{n:ISP.find.length,crit:ISP.find.filter(f=>f.c==='cri'||f.c==='maj').length},
  tqN:Object.values(FLD.tq||{}).reduce((a,x)=>a+x.n,0),tqRight:Object.values(FLD.tq||{}).reduce((a,x)=>a+x.right,0),
  ppeBeforeProd:FLD.flags.enteredProd==='ppe'&&!FLD.flags.noPpeV,procMin:Math.round(SIM.t-GM.t0),next}}
/* first entry into the production area: was the basic PPE already on? (positive evidence for the debrief) */
if(typeof fieldTick==='function'){const ft0=fieldTick;fieldTick=function(a,dt){const r=ft0(a,dt);try{if(FLD.on&&!FLD.flags.enteredProd&&FLD.pos&&inProd(FLD.pos))FLD.flags.enteredProd=ppeHas('base')?'ppe':'noppe'}catch(e){}return r}}
if(typeof module!=='undefined')module.exports={AS_RULES,asEvaluate,asPlural};

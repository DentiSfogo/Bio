/* ================= WB-101 EINWAAGE & VORPORTIONIERUNG: CONTROLLER (V5.1, M1) =================
   Pure model without DOM (Node-testable: sim/test/regression-wb101.js). It is the ONE authoritative state of the weighing
   station: load cell, tare, signal quality, alarm, feed actuator (requested vs actual), procedure, event stream, Batch Record
   and score. Cards, HMI terminal, 3D scale, sounds, Alex and the tablet only read snapshot() and send apply() commands.

   Time advances only through step(n): n fixed steps of cfg.stepSeconds of VIRTUAL time. No wall clock, no random values.
   All quantities are SYNTHETIC training values (integer tenths of a gram, "u"); this is not a weighing SOP, not a real
   tolerance, not a validated process. People other than the operator are SIMULATED identities; a Visum here is a training
   record, not an electronic signature.

   Behaviour follows the recovered V23 oracle (kit legacy-reference/weighing.hpp + hmi_reference.py), with the stronger rule:
   permissions fail closed immediately, acknowledging an alarm does not clear its cause, nothing restarts by itself,
   rejected commands are recorded with reason and criticality. */
const WB101_VERSION=1;
const WB101_CFG={id:'WB-101',cfgVersion:'1.0.0',sop:'SOP-SIM-WB-101 · Version 1 (synthetisch)',
 stepSeconds:0.1,          /* virtual seconds per fixed step */
 maxCatchUp:20,            /* at most this many steps per advanceSeconds() call; the rest is dropped, never silently replayed */
 capacityU:60000,          /* 6000.0 g: above this the load cell reports quality «bad» (overload) */
 coarseU:150,fineU:8,      /* feed per step: 150 g/s and 8 g/s */
 removeU:20,               /* one «Entnehmen» action takes 2.0 g out of the container */
 stableSteps:8,            /* reading counts as stable after 0.8 s without change */
 trendEvery:10,trendMax:180,/* trend ring: one sample per virtual second, three minutes */
 historyMax:120,eventMax:20000,
 order:{id:'WA-SIM-0001',batch:'SIM-0001',material:'RM-A',materialName:'Rohstoff A (synthetisch)',lot:'SIM-A-2401',
  targetU:25000,tolU:50},  /* 2500.0 g ± 5.0 g, synthetic */
 precheck:['status','cal','zero','hood'],
 /* synthetic booth training values (no real plant setpoints): face velocity and differential pressure limits, light, equipment record */
 booth:{airflow:{nominal:0.50,open:0.34,lo:0.40,hi:0.60,min:0,max:1.0},dp:{nominal:-25,open:-12,lo:-40,hi:-15,min:-60,max:0},lightLx:500,lightLo:300,
  equipment:{calDue:'2027-03-09',calDueNote:'synthetisch'}},
 identity:['material','lot','status','expiry'],
 today:'2026-12-09',
 people:{operator:'Operator (Lernende Person)',second:'Reto Ammann · simulierter Zweit-Operator',reviewer:'Daniel Huber · simulierte QA-Prüfung'}};
/* Scenarios are data. `wrong` names the label field of the first container that does not match the weighing order. */
const WB101_SCN={
 normal:{id:'normal',wrong:null,fault:null},
 'wrong-label':{id:'wrong-label',wrong:'lot',fault:null},
 'sensor-fault':{id:'sensor-fault',wrong:null,fault:{cause:'draft',atNetU:9000}},
 exam:{id:'exam',wrong:'lot',fault:{cause:'draft',atNetU:9000}}};
const WB101_ACTORS={operator:1,simulated_second_operator:1,simulated_reviewer:1,simulation:1};
const WB101_MILESTONES=['ppe','equipment','label','secondCheck','tare','confirmWeight','applyLabel','secondVisum','review'];

/* ---------- balance: exact port of the oracle's Weighing class ---------- */
function wb101Balance(targetU,historyMax){
 if(!Number.isSafeInteger(targetU)||targetU<=0||targetU>1e9)throw new RangeError('target');
 const B={gross:0,tare:0,target:targetU,ready:false,label:false,requested:false,actual:false,alarm:false,ack:false,quality:'good',tick:0,history:[]};
 const stop=()=>{B.requested=B.actual=false};
 const net=()=>B.quality==='good'?B.gross-B.tare:null;
 return {
  permissions(ready,label){B.ready=!!ready;B.label=!!label;if(!B.ready||!B.label)stop()},
  command(c){
   switch(c){
    case 'start':if(!B.ready||!B.label||B.quality!=='good'||B.alarm)return false;B.requested=B.actual=true;return true;
    case 'stop':stop();return true;
    case 'tare':if(B.actual||B.quality!=='good')return false;B.tare=B.gross;return true;
    case 'ack':if(!B.alarm)return false;B.ack=true;return true}
   throw new TypeError('command')},
  /* one load-cell sample; returns 'raised' | 'cleared' | null for the alarm edge */
  sample(gross,q='good'){
   if(!Number.isSafeInteger(gross)||gross<0||gross>1e9||!['good','bad','stale'].includes(q))throw new RangeError('sample');
   B.tick++;B.quality=q;if(q==='good')B.gross=gross;
   const cause=q!=='good',was=B.alarm;if(!B.alarm||!cause)B.ack=false;B.alarm=cause;
   if(B.alarm||!B.ready||!B.label)stop();
   B.history.push({tick:B.tick,net:net(),quality:q});if(B.history.length>(historyMax||120))B.history.shift();
   return cause&&!was?'raised':!cause&&was?'cleared':null},
  view(){const good=B.quality==='good';return {gross:good?B.gross:null,net:net(),tare:B.tare,target:B.target,quality:B.quality,
   requested:B.requested,actual:B.actual,alarm:B.alarm,acknowledged:B.ack,tick:B.tick}},
  history(){return B.history.map(h=>({...h}))},
  save(){return JSON.parse(JSON.stringify(B))},
  load(o){for(const k of Object.keys(B))if(k in o)B[k]=k==='history'?o.history.map(h=>({...h})):o[k]}}}

/* ---------- session: procedure + physical station state ---------- */
function wb101Create(opts){
 opts=opts||{};
 const mode=opts.mode||'guided';if(mode!=='guided'&&mode!=='exam')throw new RangeError('mode');
 const cfg=Object.assign({},WB101_CFG,opts.cfg||{});cfg.order=Object.assign({},WB101_CFG.order,(opts.cfg||{}).order||{});
 const scn=typeof opts.scenario==='string'?WB101_SCN[opts.scenario]:opts.scenario||WB101_SCN.normal;if(!scn)throw new RangeError('scenario');
 const O=cfg.order,bal=wb101Balance(O.targetU,cfg.historyMax);
 const goodLabel=()=>({material:O.material,lot:O.lot,status:'FREIGEGEBEN',expiry:'2027-06'});
 const badLabel=f=>{const l=goodLabel();if(f==='lot')l.lot='SIM-A-2399';else if(f==='material')l.material='RM-B';else if(f==='status')l.status='QUARANTÄNE';else if(f==='expiry')l.expiry='2026-10';return l};
 /* S is everything that must survive save/load. Nothing outside S and the balance carries state. */
 const S={v:WB101_VERSION,cfgVersion:cfg.cfgVersion,mode,scenario:scn.id,tick:0,paused:false,dropped:0,seq:0,
  ppe:false,checked:false,label:false,deviation:false,reported:false,second:false,tared:false,weighed:false,labelled:false,visum2:false,reviewed:false,
  pre:{},                    /* pre-check judgements, each item once: {status:'ok'|'ko',…} */
  hood:false,shield:true,    /* extraction on; draft shield closed */
  booth:{status:true,cal:true,zero:true},  /* synthetic truth of the pre-check items (hood comes from S.hood) */
  cause:null,faultFired:false,
  feedReq:'off',feedAct:'off',
  pan:null,                  /* id of the container standing on the load plate */
  source:'G1',               /* id of the supply container the material is taken from */
  cont:{G1:{id:'G1',kind:'supply',label:scn.wrong?badLabel(scn.wrong):goodLabel(),viewed:false,blocked:false},
        T1:{id:'T1',kind:'target',tareU:2124,fillU:0,labelApplied:null}},
  stable:0,lastGross:0,weighedU:null,
  dev:[],                    /* deviations: {id,field,reason,reportedAt,reviewedAt,reviewer,correction,capa,status} */
  events:[],trend:[],inputs:[]};
 const secs=()=>Math.round(S.tick*cfg.stepSeconds*10)/10;
 const sync=()=>bal.permissions(S.ppe&&S.checked&&S.second&&S.tared&&!S.deviation&&!S.weighed&&!S.reviewed,S.label);
 const truthWrong=()=>{const l=S.cont[S.source].label,g=goodLabel();return cfg.identity.filter(f=>l[f]!==g[f])};
 function record(i,ok,outcome,critical,extra){
  const e=Object.assign({seq:++S.seq,tick:S.tick,t:secs(),action:i.action,actor:i.actor||'operator',origin:i.origin||'world',
   accepted:!!ok,critical:!!critical,outcome},extra||{});
  S.events.push(e);if(S.events.length>cfg.eventMax)S.events.shift();sync();return e}
 const sysEvent=(action,outcome,extra)=>record({action,actor:'simulation',origin:'world'},true,outcome,false,extra);
 const resetAfter=lvl=>{ /* oracle: losing an earlier prerequisite invalidates everything that was built on it */
  if(lvl<=1)S.checked=false;if(lvl<=2){S.label=false}S.second=false;S.tared=false;S.weighed=false;S.labelled=false;S.visum2=false;S.weighedU=null;S.feedReq='off'};

 function apply(i){
  if(!i||typeof i.action!=='string')throw new TypeError('input');
  const actor=i.actor||'operator',origin=i.origin||'world';
  if(origin!=='world'&&origin!=='hmi')throw new RangeError('origin');
  if(!WB101_ACTORS[actor])throw new RangeError('actor');
  i={...i,actor,origin};S.inputs.push({tick:S.tick,...i});if(S.inputs.length>cfg.eventMax)S.inputs.shift();
  const op=actor==='operator',R=(ok,outcome,critical,extra)=>record(i,ok,outcome,critical,extra);
  if(S.reviewed)return R(false,'session_closed');
  switch(i.action){
   /* ---- procedure ---- */
   case 'ppe':{if(!op)return R(false,'role');
    S.ppe=i.value===1;if(!S.ppe){S.pre={};resetAfter(1)}
    return R(S.ppe,S.ppe?'accepted':'ppe_invalid')}
   case 'hood':{if(!op)return R(false,'role');S.hood=i.value===1;
    if(!S.hood&&S.checked){S.checked=false;resetAfter(2);return R(true,'hood_off_precheck_void')}
    return R(true,S.hood?'hood_on':'hood_off')}
   case 'precheck':{ /* one judgement per item; the pre-check as a whole happens once */
    if(!op||!S.ppe)return R(false,'ppe_required');
    if(S.checked)return R(false,'precheck_already_done');
    if(!cfg.precheck.includes(i.item)||(i.judged!=='ok'&&i.judged!=='ko'))return R(false,'precheck_invalid');
    const truth=i.item==='hood'?S.hood:!!S.booth[i.item],right=(i.judged==='ok')===truth;
    if(!right)return R(false,truth?'precheck_false_finding':'precheck_missed_defect',!truth,{item:i.item});
    S.pre[i.item]=i.judged;return R(true,'precheck_item',false,{item:i.item,judged:i.judged})}
   case 'equipment':{
    if(!op||!S.ppe)return R(false,'ppe_required');
    if(S.checked)return R(false,'precheck_already_done');
    const all=cfg.precheck.every(k=>S.pre[k]==='ok');
    S.checked=all;if(!all)resetAfter(2);
    return R(all,all?'accepted':'equipment_invalid')}
   case 'viewLabel':{if(!op)return R(false,'role');const c=S.cont[S.source];c.viewed=true;return R(true,'label_viewed',false,{container:c.id})}
   case 'label':{
    if(!op||!S.checked||!S.ppe||S.deviation)return R(false,'label_interlock');
    const c=S.cont[S.source];if(!c.viewed)return R(false,'label_not_inspected');
    const wrong=truthWrong(),r=i.ratings||{},claimed=cfg.identity.filter(f=>r[f]==='ko');
    S.second=S.tared=S.weighed=false;
    if(!wrong.length&&!claimed.length){S.label=true;return R(true,'accepted',false,{container:c.id})}
    if(!wrong.length){S.label=false;return R(false,'false_mismatch',false,{claimed})}
    /* the label really is wrong: it never passes, whatever the operator decided */
    S.label=false;S.deviation=true;S.reported=false;c.blocked=true;
    const found=wrong.filter(f=>claimed.includes(f)),missed=wrong.filter(f=>!claimed.includes(f)),extra={container:c.id,found,missed,claimed};
    if(!found.length)return R(false,'label_mismatch_missed',true,extra);
    return R(false,'label_mismatch_detected',false,extra)}
   case 'reportDeviation':{
    if(!op||!S.deviation||S.reported)return R(false,'no_unreported_deviation');
    const reason=String(i.reason||'').trim();if(!reason)return R(false,'deviation_reason_required');
    S.reported=true;const id='ABW-SIM-'+String(S.dev.length+1).padStart(4,'0');
    S.dev.push({id,container:S.source,fields:truthWrong(),reason,reportedAt:secs(),reportedBy:'operator',status:'gemeldet',reviewedAt:null,reviewer:null,correction:null,capa:null});
    return R(true,'accepted',false,{deviation:id})}
   case 'resolveDeviation':{
    if(actor!=='simulated_reviewer'||!S.deviation||!S.reported)return R(false,'review_required');
    const d=S.dev[S.dev.length-1];d.status='geprüft (simuliert)';d.reviewedAt=secs();d.reviewer='simulated_reviewer';
    d.correction='Gebinde '+S.source+' gesperrt und ausgeschleust; Ersatzgebinde G2 mit korrektem Etikett bereitgestellt';
    d.capa='Korrektur: Ersatzgebinde · Vorbeugung: Etikettenkontrolle bei Bereitstellung nachschulen (simuliert)';
    S.cont.G2={id:'G2',kind:'supply',label:goodLabel(),viewed:false,blocked:false};S.source='G2';
    S.deviation=S.reported=false;S.label=false;resetAfter(3);
    return R(true,'synthetic_review_only',false,{deviation:d.id,replacement:'G2'})}
   case 'secondCheck':{
    if(actor!=='simulated_second_operator'||!S.ppe||!S.checked||!S.label||S.deviation)return R(false,'independent_second_check_required',op);
    S.second=true;return R(true,'simulated_second_check')}
   case 'tare':{
    if(!op||!S.second||!S.label||S.deviation||S.weighed||S.pan!=='T1'||S.cont.T1.fillU!==0||!bal.command('tare'))return R(false,'tare_interlock');
    S.tared=true;return R(true,'accepted',false,{tareU:bal.view().tare})}
   case 'start':{if(!op){return R(false,'role')}sync();if(!bal.command('start'))return R(false,'start_interlock');return R(true,'accepted')}
   case 'stop':{if(!op)return R(false,'role');S.feedReq='off';bal.command('stop');return R(true,'accepted')}
   case 'ack':{if(!op||!bal.command('ack'))return R(false,'no_active_alarm');return R(true,'accepted')}
   case 'confirmWeight':{
    const v=bal.view(),out=v.net!=null&&Math.abs(v.net-v.target)>O.tolU;
    /* critical only when the operator tries to accept a weight outside tolerance; an early press is just refused */
    if(!op||!v.actual||v.net==null||out||S.stable<cfg.stableSteps||S.deviation||!S.second||!S.tared)return R(false,out?'weight_out_of_tolerance':S.stable<cfg.stableSteps&&v.actual?'weight_not_stable':'weight_interlock',op&&v.actual&&out,{netU:v.net});
    S.feedReq='off';bal.command('stop');S.weighed=true;S.weighedU=v.net;return R(true,'accepted',false,{netU:v.net})}
   case 'applyLabel':{
    if(!op||!S.weighed||S.labelled)return R(false,'label_print_interlock');
    S.labelled=true;S.cont.T1.labelApplied={material:O.material,lot:O.lot,netU:S.weighedU,batch:O.batch,order:O.id,at:secs(),by:'operator'};
    return R(true,'accepted',false,{netU:S.weighedU})}
   case 'secondVisum':{
    if(actor!=='simulated_second_operator'||!S.weighed||!S.labelled||S.deviation)return R(false,'second_visum_interlock',op);
    const l=S.cont.T1.labelApplied,same=l&&l.netU===S.weighedU&&l.lot===O.lot&&l.material===O.material;
    if(!same)return R(false,'second_visum_rejected');
    S.visum2=true;return R(true,'simulated_second_visum',false,{netU:S.weighedU})}
   case 'review':{
    if(!op||!S.weighed||!S.labelled||!S.visum2||S.deviation||bal.view().alarm)return R(false,'review_interlock');
    S.reviewed=true;return R(true,'accepted')}
   /* ---- hands on the station (world or HMI give the same result) ---- */
   case 'placeContainer':{if(!op)return R(false,'role');if(S.pan)return R(false,'pan_occupied');if(bal.view().actual)return R(false,'running');
    S.pan='T1';return R(true,'container_on_pan')}
   case 'removeContainer':{if(!op)return R(false,'role');if(!S.pan)return R(false,'pan_empty');if(bal.view().actual)return R(false,'running');
    S.pan=null;if(!S.weighed)S.tared=false;return R(true,'container_removed')}
   case 'dose':{
    if(!op)return R(false,'role');
    if(i.rate==='off'){S.feedReq='off';return R(true,'feed_off')}
    if(i.rate!=='coarse'&&i.rate!=='fine')return R(false,'dose_invalid');
    if(!bal.view().actual||S.pan!=='T1'||S.cont[S.source].blocked)return R(false,'dose_interlock');
    S.feedReq=i.rate;return R(true,'feed_'+i.rate)}
   case 'remove':{
    if(!op)return R(false,'role');
    if(!bal.view().actual||S.feedAct!=='off'||S.pan!=='T1')return R(false,'remove_interlock');
    const c=S.cont.T1,take=Math.min(cfg.removeU,c.fillU);c.fillU-=take;return R(true,'removed',false,{u:take})}
   case 'shield':{if(!op)return R(false,'role');S.shield=i.value===1;
    if(S.shield&&S.cause==='draft'){S.cause=null;return R(true,'shield_closed_cause_cleared')}
    if(!S.shield){S.cause='draft';return R(true,'shield_open')}
    return R(true,'shield_closed')}
   /* ---- controlled test/scenario interface: never offered to the player ---- */
   case 'fault':{if(actor!=='simulation')return R(false,'sensor_read_only');
    if(i.cause==='draft'){S.shield=false;S.cause='draft'}else if(i.cause==='signal')S.cause='signal';else if(i.cause===null||i.cause==='clear')S.cause=null;else return R(false,'fault_invalid');
    return R(true,'fault_'+(S.cause||'cleared'))}
   case 'boothTruth':{if(actor!=='simulation')return R(false,'sensor_read_only');
    if(!(i.item in S.booth))return R(false,'precheck_invalid');S.booth[i.item]=!!i.value;return R(true,'booth_truth',false,{item:i.item,value:!!i.value})}}
  throw new RangeError('action')}

 function step(n){
  if(n===undefined)n=1;if(!Number.isSafeInteger(n)||n<0||n>100000)throw new RangeError('steps');
  if(S.paused)return 0;
  for(let k=0;k<n;k++){
   S.tick++;
   /* scenario fault: a deterministic event tied to the process quantity, not to elapsed time */
   if(scn.fault&&!S.faultFired&&S.cont.T1.fillU>=scn.fault.atNetU&&bal.view().actual){
    S.faultFired=true;if(scn.fault.cause==='draft'){S.shield=false;S.cause='draft'}else S.cause='signal';
    sysEvent('fault','fault_'+S.cause,{scripted:true})}
   /* feed actuator: actual follows the request only while the balance is actually weighing */
   const run=bal.view().actual;if(!run)S.feedReq='off';
   S.feedAct=run&&S.pan==='T1'?S.feedReq:'off';
   if(S.feedAct!=='off'){const c=S.cont.T1;c.fillU=Math.min(cfg.capacityU*2,c.fillU+(S.feedAct==='coarse'?cfg.coarseU:cfg.fineU))}
   /* load cell */
   const gross=S.pan?S.cont.T1.tareU+S.cont.T1.fillU:0;
   const q=S.cause==='signal'?'stale':S.cause==='draft'||gross>cfg.capacityU?'bad':'good';
   const edge=bal.sample(Math.min(gross,1e9),q);
   if(edge==='raised'){S.feedReq='off';S.feedAct='off';sysEvent('sensor_alarm','active',{quality:q})}
   else if(edge==='cleared')sysEvent('sensor_alarm','cleared');
   if(q==='good'&&gross===S.lastGross)S.stable++;else S.stable=0;S.lastGross=gross;
   if(S.tick%cfg.trendEvery===0){const v=bal.view();S.trend.push({t:secs(),net:v.net,quality:v.quality});if(S.trend.length>cfg.trendMax)S.trend.shift()}}
  return n}
 /* frame-loop adapter: turns elapsed VIRTUAL seconds into whole steps, with bounded catch-up */
 let acc=0;
 function advanceSeconds(dt){
  if(!(dt>0)||S.paused)return 0;acc+=dt;let n=Math.floor(acc/cfg.stepSeconds+1e-9);acc-=n*cfg.stepSeconds;
  if(n>cfg.maxCatchUp){S.dropped+=n-cfg.maxCatchUp;n=cfg.maxCatchUp;acc=0}
  return step(n)}

 const done=a=>S.events.some(e=>e.action===a&&e.accepted);
 function score(){
  let critical=0,rejected=0;for(const e of S.events){if(e.critical)critical++;if(!e.accepted&&e.actor==='operator')rejected++}
  const m=WB101_MILESTONES.filter(done).length;
  const lab=S.events.filter(e=>e.action==='label'),found=lab.reduce((a,e)=>a+(e.found?e.found.length:0),0),missed=lab.reduce((a,e)=>a+(e.missed?e.missed.length:0),0),falseF=lab.filter(e=>e.outcome==='false_mismatch').length;
  return {percent:Math.floor(m*100/WB101_MILESTONES.length),milestones:m,of:WB101_MILESTONES.length,critical,rejected,found,missed,falseFindings:falseF,
   deviations:S.dev.length,alarms:S.events.filter(e=>e.action==='sensor_alarm'&&e.outcome==='active').length,complete:S.reviewed,passed:S.reviewed&&critical===0}}
 /* next expected action; exam mode gives no hint (rejection reasons stay visible) */
 function next(){
  const v=bal.view();
  if(S.reviewed)return 'done';
  if(S.deviation)return S.reported?'awaitReview':'reportDeviation';
  if(v.alarm)return S.cause?(v.acknowledged?'clearCause':'ack'):'ack';
  if(!S.ppe)return 'ppe';
  if(!S.checked)return cfg.precheck.every(k=>S.pre[k]==='ok')?'equipment':(!S.hood?'hood':'precheck');
  if(!S.label)return S.cont[S.source].viewed?'label':'viewLabel';
  if(!S.second)return 'secondCheck';
  if(!S.weighed){if(S.pan!=='T1')return 'placeContainer';if(!S.tared)return 'tare';if(!v.actual)return 'start';
   if(v.net==null)return 'ack';const d=v.net-v.target;if(Math.abs(d)<=O.tolU)return S.feedAct!=='off'||S.stable<cfg.stableSteps?'settle':'confirmWeight';return d<0?'dose':'remove'}
  if(!S.labelled)return 'applyLabel';
  if(!S.visum2)return 'secondVisum';
  return 'review'}
 function hint(){return mode==='exam'?null:next()}

 /* stable tags for HMI/3D/tablet: id, unit, precision, range, sample time, quality, source */
 function tags(){
  const v=bal.view(),t=secs(),q=v.quality,g=x=>x==null?null:x/10;
  return [
   {id:'WB-101.WI-101.GROSS',label:'Brutto',value:g(v.gross),unit:'g',precision:1,min:0,max:cfg.capacityU/10,t,quality:q,source:'WB-101'},
   {id:'WB-101.WI-101.NET',label:'Netto',value:g(v.net),unit:'g',precision:1,min:-cfg.capacityU/10,max:cfg.capacityU/10,t,quality:q,source:'WB-101'},
   {id:'WB-101.WI-101.TARE',label:'Tara',value:g(v.tare),unit:'g',precision:1,min:0,max:cfg.capacityU/10,t,quality:'good',source:'WB-101'},
   {id:'WB-101.WI-101.SP',label:'Soll',value:g(v.target),unit:'g',precision:1,min:0,max:cfg.capacityU/10,t,quality:'good',source:O.id},
   {id:'WB-101.WI-101.TOL',label:'Toleranz ±',value:g(O.tolU),unit:'g',precision:1,min:0,max:cfg.capacityU/10,t,quality:'good',source:O.id},
   /* booth tags: derived from hood and shield only (hood off -> 0; hood on + shield closed -> nominal; shield open -> below the low limit). Synthetic training limits. */
   {id:'WB-101.BOOTH.AIRFLOW',label:'Luftstrom',value:S.hood?(S.shield?cfg.booth.airflow.nominal:cfg.booth.airflow.open):0,unit:'m/s',precision:2,min:cfg.booth.airflow.min,max:cfg.booth.airflow.max,lo:cfg.booth.airflow.lo,hi:cfg.booth.airflow.hi,t,quality:'good',source:'WB-101',synthetic:true},
   {id:'WB-101.BOOTH.DP',label:'Differenzdruck',value:S.hood?(S.shield?cfg.booth.dp.nominal:cfg.booth.dp.open):0,unit:'Pa',precision:0,min:cfg.booth.dp.min,max:cfg.booth.dp.max,lo:cfg.booth.dp.lo,hi:cfg.booth.dp.hi,t,quality:'good',source:'WB-101',synthetic:true},
   {id:'WB-101.BOOTH.LIGHT',label:'Kabinenlicht',value:cfg.booth.lightLx,unit:'lx',precision:0,min:0,max:1000,lo:cfg.booth.lightLo,t,quality:'good',source:'WB-101',synthetic:true}]}

 function snapshot(){
  const v=bal.view(),c=S.cont[S.source];
  return {v:S.v,mode,scenario:S.scenario,tick:S.tick,seconds:secs(),paused:S.paused,dropped:S.dropped,
   balance:v,stable:v.net!=null&&S.stable>=cfg.stableSteps,inTolerance:v.net!=null&&Math.abs(v.net-v.target)<=O.tolU,
   deltaU:v.net==null?null:v.net-v.target,progress:v.net==null?null:Math.max(0,Math.min(1,v.net/v.target)),
   feed:{requested:S.feedReq,actual:S.feedAct},hood:S.hood,shield:S.shield,cause:S.cause,
   flags:{ppe:S.ppe,checked:S.checked,label:S.label,deviation:S.deviation,reported:S.reported,second:S.second,tared:S.tared,weighed:S.weighed,labelled:S.labelled,visum2:S.visum2,reviewed:S.reviewed},
   pre:{...S.pre},pan:S.pan,source:{id:c.id,label:{...c.label},viewed:c.viewed,blocked:c.blocked},
   target:{id:'T1',tareU:S.cont.T1.tareU,fillU:S.cont.T1.fillU,labelApplied:S.cont.T1.labelApplied?{...S.cont.T1.labelApplied}:null},
   equipment:{calDue:cfg.booth.equipment.calDue,calDueNote:cfg.booth.equipment.calDueNote,zeroAt:(S.events.find(e=>e.action==='precheck'&&e.item==='zero'&&e.accepted)||{}).t??null,zeroJudged:S.pre.zero||null},
   order:{...O},weighedU:S.weighedU,deviations:S.dev.map(d=>({...d})),next:next(),hint:hint(),
   events:S.events.length,lastEvent:S.events.length?{...S.events[S.events.length-1]}:null}}

 /* Batch Record derived from the event stream: nothing is typed in, nothing is invented */
 function batchRecord(){
  const first=(a,ok=true)=>S.events.find(e=>e.action===a&&e.accepted===ok),last=a=>[...S.events].reverse().find(e=>e.action===a&&e.accepted);
  const line=(id,text,ev,val,by2)=>({id,text,done:!!ev,at:ev?ev.t:null,by:ev?ev.actor:null,value:val||null,visum2:by2?{by:by2.actor,at:by2.t}:null});
  const w=last('confirmWeight'),g=x=>(x/10).toFixed(1).replace('.',',')+' g';
  const lines=[
   line('W1','PSA angelegt, Zutritt Wägekabine',last('ppe')),
   line('W2','Vorkontrolle WB-101: Status, Kalibrierung, Nullpunkt, Absaugung',last('equipment'),cfg.precheck.map(k=>k+': '+(S.pre[k]||'–')).join(' · ')),
   line('W3','Identität Gebinde gegen Wägeauftrag',last('label'),last('label')?'Gebinde '+last('label').container+' · '+O.material+' · Charge '+O.lot:null,last('secondCheck')),
   line('W4','Tara Zielgebinde',last('tare'),last('tare')?g(last('tare').tareU):null),
   line('W5','Einwaage netto (Soll '+g(O.targetU)+' ± '+g(O.tolU)+')',w,w?g(w.netU):null,last('secondVisum')),
   line('W6','Zielgebinde etikettiert',last('applyLabel'),last('applyLabel')?O.material+' · '+O.lot+' · '+g(last('applyLabel').netU):null),
   line('W7','Batch Record geprüft und abgeschlossen',last('review'))];
  const exceptions=S.events.filter(e=>(!e.accepted&&e.actor==='operator')||e.action==='sensor_alarm'||e.action==='fault').map(e=>({seq:e.seq,at:e.t,action:e.action,outcome:e.outcome,critical:e.critical}));
  return {title:'Batch Record Einwaage (synthetisch, Trainingsdatensatz)',sop:cfg.sop,equipment:cfg.id,balance:'WI-101',order:O.id,batch:O.batch,
   material:O.material,materialName:O.materialName,lot:O.lot,lines,exceptions,deviations:S.dev.map(d=>({...d})),
   closed:S.reviewed,note:'Simulierte Identitäten und Visa. Kein elektronischer Datensatz im Sinne einer Qualifizierung.'}}

 function save(){return JSON.parse(JSON.stringify({v:WB101_VERSION,cfgVersion:cfg.cfgVersion,S,bal:bal.save()}))}
 return {cfg,scenario:scn,apply,step,advanceSeconds,snapshot,tags,score,hint,next,batchRecord,save,
  pause(p){S.paused=!!p;if(S.paused)acc=0;return S.paused},
  events(){return S.events.map(e=>({...e}))},
  eventsSince(q){const out=[];for(let i=S.events.length-1;i>=0&&S.events[i].seq>q;i--)out.unshift({...S.events[i]});return out},inputs(){return S.inputs.map(e=>({...e}))},trend(){return S.trend.map(e=>({...e}))},
  history(){return bal.history()},view(){return bal.view()},
  /* load() accepts only a snapshot of the same model and config version; anything else is refused, never half-applied */
  _load(o){const keep=JSON.parse(JSON.stringify(o.S));for(const k of Object.keys(S))delete S[k];Object.assign(S,keep);bal.load(o.bal);acc=0;sync()}}}

function wb101Valid(o){
 try{return !!o&&o.v===WB101_VERSION&&o.cfgVersion===WB101_CFG.cfgVersion&&!!o.S&&!!o.bal&&o.S.v===WB101_VERSION&&
  (o.S.mode==='guided'||o.S.mode==='exam')&&!!WB101_SCN[o.S.scenario]&&Number.isSafeInteger(o.S.tick)&&Array.isArray(o.S.events)&&
  Array.isArray(o.S.inputs)&&!!o.S.cont&&!!o.S.cont.T1&&Number.isSafeInteger(o.bal.gross)&&Number.isSafeInteger(o.bal.tare)}catch(e){return false}}
/* returns a restored session, or null when the save is corrupt or from another version (caller starts fresh and says so) */
function wb101Load(o){if(!wb101Valid(o))return null;try{const s=wb101Create({mode:o.S.mode,scenario:o.S.scenario});s._load(o);return s}catch(e){return null}}
/* deterministic replay: the same inputs at the same ticks give the same events and the same state */
function wb101Replay(opts,inputs){const s=wb101Create(opts);for(const i of inputs){const {tick,...cmd}=i;if(tick>s.snapshot().tick)s.step(tick-s.snapshot().tick);s.apply(cmd)}return s}

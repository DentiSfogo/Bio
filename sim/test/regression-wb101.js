/* WB-101 controller regression (V5.1 M1). Ports the V23 oracle (kit legacy-reference: weighing.hpp, hmi_reference.py,
   test_weighing.cpp) and adds the V5.1 rules: single pre-check, label mismatch -> deviation -> simulated review -> retry,
   distinct simulated second person, fail-closed permissions, alarm ack without clearing the cause, no auto-restart,
   pause, bounded catch-up, save/resume, corrupt save refused, deterministic replay, exam without hints, event-derived
   Batch Record and score.                                                    node sim/test/regression-wb101.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict'),cp=require('child_process');
const D=path.join(__dirname,'..');
function load(){const ctx={console};vm.createContext(ctx);
 vm.runInContext(fs.readFileSync(path.join(D,'wb101.js'),'utf8')+';this.X={wb101Create,wb101Balance,wb101Load,wb101Valid,wb101Replay,WB101_CFG,WB101_SCN};',ctx);return ctx.X}
const X=load();let n=0;const ok=(name,fn)=>{fn();n++;console.log('  ok  '+name)};
const RATE_OK={material:'ok',lot:'ok',status:'ok',expiry:'ok'};

/* drive a session to a given point with the same inputs a player gives */
function prep(s,{to='weigh'}={}){
 const A=o=>s.apply(o);
 A({action:'ppe',value:1});A({action:'hood',value:1});for(const k of['status','cal','zero','hood'])A({action:'precheck',item:k,judged:'ok'});A({action:'equipment'});
 if(to==='precheck')return;
 A({action:'viewLabel'});return A({action:'label',ratings:RATE_OK})}
function toTolerance(s){
 const A=o=>s.apply(o);let g=0;
 A({action:'secondCheck',actor:'simulated_second_operator'});A({action:'placeContainer'});s.step(10);A({action:'tare'});A({action:'start'});A({action:'dose',rate:'coarse'});
 while(s.snapshot().deltaU!==null&&s.snapshot().deltaU<-1200&&g++<5000)s.step(1);
 A({action:'dose',rate:'fine'});while(s.snapshot().deltaU!==null&&s.snapshot().deltaU<-20&&g++<9000)s.step(1);
 A({action:'dose',rate:'off'});s.step(10)}
function finish(s){const A=o=>s.apply(o);return [A({action:'confirmWeight'}),A({action:'applyLabel'}),A({action:'secondVisum',actor:'simulated_second_operator'}),A({action:'review'})]}

console.log('WB-101 controller');

ok('oracle parity: same view sequence as hmi_reference.py / weighing.hpp',()=>{
 const want=['200,200,1000,good,0,0,0,0,1','200,0,1000,good,0,0,0,0,1','200,0,1000,good,1,1,0,0,1','1200,1000,1000,good,1,1,0,0,2',
  'null,null,1000,stale,0,0,1,0,3','null,null,1000,stale,0,0,1,1,3','1200,1000,1000,good,0,0,0,0,4'];
 const w=X.wb101Balance(1000);w.permissions(true,true);const got=[];
 const em=()=>{const v=w.view();got.push([v.gross,v.net,v.target,v.quality,+v.requested,+v.actual,+v.alarm,+v.acknowledged,v.tick].map(x=>x===null?'null':String(x)).join(','))};
 w.sample(200);em();w.command('tare');em();w.command('start');em();w.sample(1200);em();w.sample(0,'stale');em();w.command('ack');em();w.sample(1200);em();
 assert.deepEqual(got,want);
 /* live oracle when the kit is on this machine (not in CI) */
 const K='/home/bio-dev/bio-kit-v5.1/BIO-Web-Product/legacy-reference';
 if(fs.existsSync(path.join(K,'parity_reference.py'))){const o=cp.execFileSync('python3',['-I','-B',path.join(K,'parity_reference.py'),K],{encoding:'utf8'}).trim().split('\n');assert.deepEqual(got,o,'live oracle')}});

ok('balance validates inputs and fails closed',()=>{
 assert.throws(()=>X.wb101Balance(0));assert.throws(()=>X.wb101Balance(1.5));
 const w=X.wb101Balance(1000);assert.equal(w.command('start'),false,'no permission, no start');
 w.permissions(true,true);w.sample(100);assert.equal(w.command('start'),true);w.permissions(true,false);
 assert.equal(w.view().actual,false,'label permission lost -> stopped at once');
 assert.throws(()=>w.sample(-1));assert.throws(()=>w.sample(1,'weird'));assert.throws(()=>w.command('boom'))});

ok('happy path guided: every milestone, Batch Record from events, 100 % without critical errors',()=>{
 const s=X.wb101Create({mode:'guided',scenario:'normal'});prep(s);toTolerance(s);
 assert.equal(s.snapshot().inTolerance,true);assert.equal(s.snapshot().stable,true);
 for(const e of finish(s))assert.equal(e.accepted,true,e.action+' '+e.outcome);
 const sc=s.score();assert.equal(sc.percent,100);assert.equal(sc.critical,0);assert.equal(sc.passed,true);
 const br=s.batchRecord();assert.equal(br.closed,true);assert.ok(br.lines.every(l=>l.done),'all lines signed');
 const w5=br.lines.find(l=>l.id==='W5');assert.match(w5.value,/^\d{4},\d g$/);assert.equal(w5.visum2.by,'simulated_second_operator');
 assert.ok(Math.abs(s.snapshot().weighedU-25000)<=50,'weighed quantity is the measured one, within tolerance');
 assert.equal(s.apply({action:'tare'}).outcome,'session_closed','closed record accepts nothing')});

ok('single pre-check; missed defect is critical; hood off voids it',()=>{
 const s=X.wb101Create();s.apply({action:'ppe',value:1});
 const miss=s.apply({action:'precheck',item:'hood',judged:'ok'});assert.equal(miss.outcome,'precheck_missed_defect');assert.equal(miss.critical,true);
 s.apply({action:'hood',value:1});prep(s,{to:'precheck'});assert.equal(s.snapshot().flags.checked,true);
 assert.equal(s.apply({action:'equipment'}).outcome,'precheck_already_done');
 assert.equal(s.apply({action:'hood',value:0}).outcome,'hood_off_precheck_void');assert.equal(s.snapshot().flags.checked,false);
 const f=X.wb101Create();f.apply({action:'ppe',value:1});f.apply({action:'boothTruth',item:'cal',value:0,actor:'simulation'});
 assert.equal(f.apply({action:'precheck',item:'cal',judged:'ok'}).critical,true,'expired calibration judged OK');
 assert.equal(f.apply({action:'precheck',item:'cal',judged:'ko'}).accepted,true);f.apply({action:'hood',value:1});
 for(const k of['status','zero','hood'])f.apply({action:'precheck',item:k,judged:'ok'});assert.equal(f.apply({action:'equipment'}).accepted,false,'defect blocks the station');
 assert.equal(f.apply({action:'boothTruth',item:'cal',value:1}).outcome,'sensor_read_only','player cannot change the truth')});

ok('wrong label: detected -> blocked -> deviation -> simulated review -> replacement -> completed',()=>{
 const s=X.wb101Create({scenario:'wrong-label'});prep(s,{to:'precheck'});s.apply({action:'viewLabel'});
 const e=s.apply({action:'label',ratings:{material:'ok',lot:'ko',status:'ok',expiry:'ok'}});
 assert.equal(e.outcome,'label_mismatch_detected');assert.equal(e.critical,false);assert.deepEqual([...e.found],['lot']);
 const sn=s.snapshot();assert.equal(sn.flags.deviation,true);assert.equal(sn.source.blocked,true);assert.equal(sn.next,'reportDeviation');
 assert.equal(s.apply({action:'start'}).accepted,false);assert.equal(s.apply({action:'secondCheck',actor:'simulated_second_operator'}).accepted,false);
 assert.equal(s.apply({action:'reportDeviation',reason:'  '}).outcome,'deviation_reason_required');
 assert.equal(s.apply({action:'reportDeviation',reason:'Charge auf Etikett stimmt nicht mit Wägeauftrag überein'}).accepted,true);
 assert.equal(s.apply({action:'resolveDeviation'}).outcome,'review_required','operator cannot close own deviation');
 const r=s.apply({action:'resolveDeviation',actor:'simulated_reviewer'});assert.equal(r.outcome,'synthetic_review_only');assert.equal(r.replacement,'G2');
 assert.equal(s.snapshot().source.id,'G2');assert.equal(s.snapshot().flags.label,false,'replacement must be inspected again');
 s.apply({action:'viewLabel'});assert.equal(s.apply({action:'label',ratings:RATE_OK}).accepted,true);
 toTolerance(s);for(const x of finish(s))assert.equal(x.accepted,true,x.action+' '+x.outcome);
 const sc=s.score();assert.equal(sc.passed,true);assert.equal(sc.deviations,1);assert.equal(sc.found,1);
 const d=s.batchRecord().deviations[0];assert.equal(d.reviewer,'simulated_reviewer');assert.ok(d.capa&&d.correction)});

ok('wrong label accepted as OK is critical and never passes',()=>{
 const s=X.wb101Create({scenario:'wrong-label'});const e=prep(s);
 assert.equal(e.outcome,'label_mismatch_missed');assert.equal(e.critical,true);assert.equal(s.snapshot().flags.label,false);
 assert.equal(s.snapshot().flags.deviation,true,'system still blocks the container');
 s.apply({action:'reportDeviation',reason:'Etikett nachgeprüft'});s.apply({action:'resolveDeviation',actor:'simulated_reviewer'});
 s.apply({action:'viewLabel'});s.apply({action:'label',ratings:RATE_OK});toTolerance(s);finish(s);
 const sc=s.score();assert.equal(sc.complete,true);assert.equal(sc.passed,false,'critical error cannot be offset');assert.equal(sc.missed,1)});

ok('false mismatch claim is refused, not critical, and the label stays unverified',()=>{
 const s=X.wb101Create();prep(s,{to:'precheck'});s.apply({action:'viewLabel'});
 const e=s.apply({action:'label',ratings:{material:'ok',lot:'ko',status:'ok',expiry:'ok'}});
 assert.equal(e.outcome,'false_mismatch');assert.equal(e.critical,false);assert.equal(s.snapshot().flags.label,false);assert.equal(s.snapshot().flags.deviation,false)});

ok('label must be looked at before it can be judged',()=>{
 const s=X.wb101Create();prep(s,{to:'precheck'});assert.equal(s.apply({action:'label',ratings:RATE_OK}).outcome,'label_not_inspected')});

ok('second person: operator self-check is a critical error; only the simulated second operator signs',()=>{
 const s=X.wb101Create();prep(s);const e=s.apply({action:'secondCheck'});assert.equal(e.accepted,false);assert.equal(e.critical,true);
 assert.equal(s.apply({action:'secondCheck',actor:'simulated_second_operator'}).accepted,true);
 assert.throws(()=>s.apply({action:'secondCheck',actor:'admin'}),/actor/)});

ok('interlocks: no tare/start/dose/confirm out of order; out-of-tolerance acceptance is critical',()=>{
 const s=X.wb101Create();prep(s);s.apply({action:'secondCheck',actor:'simulated_second_operator'});
 assert.equal(s.apply({action:'tare'}).outcome,'tare_interlock','no container on the plate');
 s.apply({action:'placeContainer'});s.step(10);assert.equal(s.apply({action:'start'}).outcome,'start_interlock','not tared');
 assert.equal(s.apply({action:'dose',rate:'coarse'}).outcome,'dose_interlock');
 s.apply({action:'tare'});s.apply({action:'start'});s.apply({action:'dose',rate:'coarse'});s.step(50);s.apply({action:'dose',rate:'off'});s.step(10);
 const c=s.apply({action:'confirmWeight'});assert.equal(c.outcome,'weight_out_of_tolerance');assert.equal(c.critical,true);
 const early=X.wb101Create();prep(early);assert.equal(early.apply({action:'confirmWeight'}).critical,false,'press before weighing is only refused');
 assert.equal(s.apply({action:'removeContainer'}).outcome,'running','cannot pull the container while weighing')});

ok('overshoot is corrected by taking material out, then accepted',()=>{
 const s=X.wb101Create();prep(s);s.apply({action:'secondCheck',actor:'simulated_second_operator'});s.apply({action:'placeContainer'});s.step(10);s.apply({action:'tare'});s.apply({action:'start'});
 s.apply({action:'dose',rate:'coarse'});while(s.snapshot().deltaU<200)s.step(1);s.apply({action:'dose',rate:'off'});s.step(10);
 assert.equal(s.snapshot().next,'remove');let g=0;while(s.snapshot().deltaU>40&&g++<200){assert.equal(s.apply({action:'remove'}).accepted,true);s.step(1)}
 s.step(10);assert.equal(s.apply({action:'confirmWeight'}).accepted,true)});

ok('sensor fault: alarm stops feed, ack keeps it until the cause is gone, no auto-restart',()=>{
 const s=X.wb101Create({scenario:'sensor-fault'});prep(s);s.apply({action:'secondCheck',actor:'simulated_second_operator'});s.apply({action:'placeContainer'});s.step(10);s.apply({action:'tare'});s.apply({action:'start'});s.apply({action:'dose',rate:'coarse'});
 let g=0;while(!s.snapshot().balance.alarm&&g++<2000)s.step(1);
 const a=s.snapshot();assert.equal(a.balance.quality,'bad');assert.equal(a.balance.net,null,'no last-good value shown');assert.equal(a.balance.actual,false);assert.equal(a.feed.actual,'off');
 const fill=a.target.fillU;s.step(20);assert.equal(s.snapshot().target.fillU,fill,'nothing doses during the alarm');
 assert.equal(s.apply({action:'confirmWeight'}).accepted,false);assert.equal(s.apply({action:'ack'}).accepted,true);s.step(5);
 assert.equal(s.snapshot().balance.alarm,true,'ack does not clear the cause');assert.equal(s.snapshot().balance.acknowledged,true);
 assert.equal(s.apply({action:'shield',value:1}).outcome,'shield_closed_cause_cleared');s.step(1);
 const b=s.snapshot();assert.equal(b.balance.alarm,false);assert.equal(b.balance.actual,false,'no automatic restart');assert.equal(b.next,'start');
 s.apply({action:'start'});s.apply({action:'dose',rate:'fine'});while(s.snapshot().deltaU<-20)s.step(1);s.apply({action:'dose',rate:'off'});s.step(10);
 for(const e of finish(s))assert.equal(e.accepted,true,e.action);
 assert.equal(s.score().alarms,1);assert.ok(s.batchRecord().exceptions.some(x=>x.action==='sensor_alarm'));
 assert.equal(s.apply({action:'fault',cause:'signal'}).outcome,'session_closed')});

ok('sensor values are read-only for the player',()=>{
 const s=X.wb101Create();assert.equal(s.apply({action:'fault',cause:'signal'}).outcome,'sensor_read_only');
 assert.equal(s.apply({action:'fault',cause:'signal',actor:'simulation'}).accepted,true);s.step(1);assert.equal(s.snapshot().balance.quality,'stale')});

ok('PPE removed mid-weighing stops the balance at once and invalidates the chain',()=>{
 const s=X.wb101Create();prep(s);s.apply({action:'secondCheck',actor:'simulated_second_operator'});s.apply({action:'placeContainer'});s.step(10);s.apply({action:'tare'});s.apply({action:'start'});s.apply({action:'dose',rate:'coarse'});s.step(5);
 s.apply({action:'ppe',value:0});const v=s.snapshot();assert.equal(v.balance.actual,false);assert.equal(v.flags.checked,false);assert.equal(v.flags.label,false);
 const f=v.target.fillU;s.step(10);assert.equal(s.snapshot().target.fillU,f)});

ok('pause freezes time; catch-up is bounded and counted',()=>{
 const s=X.wb101Create();s.pause(true);assert.equal(s.step(10),0);assert.equal(s.advanceSeconds(1),0);assert.equal(s.snapshot().tick,0);
 s.pause(false);assert.equal(s.advanceSeconds(0.1),1);assert.equal(s.advanceSeconds(10),20);assert.equal(s.snapshot().dropped,80);assert.equal(s.snapshot().tick,21)});

ok('exam: same runtime, no hint, rejection reasons stay',()=>{
 const g=X.wb101Create({mode:'guided',scenario:'exam'}),e=X.wb101Create({mode:'exam',scenario:'exam'});
 assert.equal(g.hint(),'ppe');assert.equal(e.hint(),null);assert.equal(e.next(),'ppe');assert.equal(e.snapshot().hint,null);
 assert.equal(e.apply({action:'start'}).outcome,'start_interlock');assert.throws(()=>X.wb101Create({mode:'cheat'}))});

ok('save/resume mid-run continues exactly like an uninterrupted run; corrupt save refused',()=>{
 const a=X.wb101Create({scenario:'sensor-fault'});prep(a);a.apply({action:'secondCheck',actor:'simulated_second_operator'});a.apply({action:'placeContainer'});a.step(10);a.apply({action:'tare'});a.apply({action:'start'});a.apply({action:'dose',rate:'coarse'});a.step(30);
 const saved=JSON.parse(JSON.stringify(a.save()));const b=X.wb101Load(saved);assert.ok(b);
 for(const s of[a,b]){s.step(70);s.apply({action:'ack'});s.apply({action:'shield',value:1});s.step(3)}
 assert.deepEqual(b.snapshot(),a.snapshot());assert.deepEqual(b.events(),a.events());
 assert.equal(X.wb101Load({...saved,v:99}),null);assert.equal(X.wb101Load({...saved,cfgVersion:'0.9'}),null);
 assert.equal(X.wb101Load({S:{}}),null);assert.equal(X.wb101Load(null),null);
 const bad=JSON.parse(JSON.stringify(saved));bad.bal.gross='x';assert.equal(X.wb101Load(bad),null)});

ok('deterministic replay from recorded inputs',()=>{
 const a=X.wb101Create({scenario:'exam',mode:'exam'});prep(a,{to:'precheck'});a.apply({action:'viewLabel'});a.apply({action:'label',ratings:{material:'ok',lot:'ko',status:'ok',expiry:'ok'}});
 a.step(7);a.apply({action:'reportDeviation',reason:'Charge falsch'});a.apply({action:'resolveDeviation',actor:'simulated_reviewer'});a.step(3);
 const r=X.wb101Replay({scenario:'exam',mode:'exam'},a.inputs());r.step(a.snapshot().tick-r.snapshot().tick);assert.deepEqual(r.events(),a.events());assert.deepEqual(r.snapshot(),a.snapshot())});

ok('tags: stable ids, units, precision, quality propagation',()=>{
 const s=X.wb101Create();let t=s.tags();assert.deepEqual([...t.map(x=>x.id)],['WB-101.WI-101.GROSS','WB-101.WI-101.NET','WB-101.WI-101.TARE','WB-101.WI-101.SP','WB-101.WI-101.TOL','WB-101.BOOTH.AIRFLOW','WB-101.BOOTH.DP','WB-101.BOOTH.LIGHT']);
 const W=t.filter(x=>x.id.startsWith('WB-101.WI-101.'));assert.ok(W.every(x=>x.unit==='g'&&x.precision===1&&typeof x.t==='number'));assert.equal(t[3].value,2500);
 s.apply({action:'fault',cause:'signal',actor:'simulation'});s.step(1);t=s.tags();assert.equal(t[1].quality,'stale');assert.equal(t[1].value,null)});
ok('booth tags: derived from hood and shield only, synthetic limits labelled synthetic (contract extension)',()=>{
 const s=X.wb101Create(),B=()=>Object.fromEntries(s.tags().filter(x=>/BOOTH/.test(x.id)).map(x=>[x.id.split('.').pop(),x]));
 let b=B();assert.equal(b.AIRFLOW.value,0);assert.equal(b.DP.value,0);assert.equal(b.AIRFLOW.unit,'m/s');assert.equal(b.DP.unit,'Pa');assert.equal(b.LIGHT.unit,'lx');
 assert.ok(['AIRFLOW','DP','LIGHT'].every(k=>b[k].synthetic===true&&b[k].quality==='good'));
 s.apply({action:'hood',value:1});b=B();assert.equal(b.AIRFLOW.value,0.5);assert.equal(b.DP.value,-25);assert.ok(b.AIRFLOW.value>=b.AIRFLOW.lo&&b.AIRFLOW.value<=b.AIRFLOW.hi);assert.ok(b.DP.value>=b.DP.lo&&b.DP.value<=b.DP.hi);
 s.apply({action:'shield',value:0});b=B();assert.ok(b.AIRFLOW.value>0&&b.AIRFLOW.value<b.AIRFLOW.lo,'shield open: airflow below the low limit');assert.ok(b.DP.value>b.DP.hi,'shield open: pressure outside the limits');assert.equal(s.snapshot().cause,'draft');
 s.apply({action:'shield',value:1});b=B();assert.equal(b.AIRFLOW.value,0.5);s.apply({action:'hood',value:0});b=B();assert.equal(b.AIRFLOW.value,0);
 const before=JSON.stringify(B());s.step(50);assert.equal(JSON.stringify(B()).replace(/"t":[\d.]+/g,''),before.replace(/"t":[\d.]+/g,''),'no drift without a state change (no random, no clock)')});
ok('equipment record: calibration due is a fixed synthetic date; last zero is the sim time of the accepted Nullpunkt check',()=>{
 const s=X.wb101Create();let e=s.snapshot().equipment;assert.equal(e.calDue,'2027-03-09');assert.equal(e.calDueNote,'synthetisch');assert.equal(e.zeroAt,null);assert.equal(e.zeroJudged,null);
 s.apply({action:'ppe',value:1});s.apply({action:'hood',value:1});s.step(25);s.apply({action:'precheck',item:'zero',judged:'ok'});e=s.snapshot().equipment;assert.equal(e.zeroJudged,'ok');assert.ok(e.zeroAt>=2.5&&e.zeroAt<=3,'sim time of the check: '+e.zeroAt)});

ok('no wall clock or random source in the controller',()=>{
 const src=fs.readFileSync(path.join(D,'wb101.js'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
 for(const bad of['Math.random','Date.now','new Date','performance.now','setTimeout','setInterval'])assert.ok(!src.includes(bad),bad)});

ok('runtime: frame gating, pause, view hook, bus events, resume refuses corrupt saves',()=>{
 const store={};const bus=[];const ctx={console,SIM:{paused:false,ended:false},BIO:{emit:(n,p)=>bus.push(n)},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(D,'wb101.js'),'utf8')+fs.readFileSync(path.join(D,'wb101-run.js'),'utf8')+';this.R={wbStart,wbCmd,wbFrame,wbSnap,wbOnFrame,wbResume,wbEnd,wbSave,WBR};',ctx);
 const R=ctx.R;let views=0;R.wbOnFrame(()=>views++);R.wbStart('guided','normal');R.wbCmd({action:'ppe',value:1});
 R.wbFrame(0.1);R.wbFrame(0.1);assert.equal(R.wbSnap().tick,2);ctx.SIM.paused=true;R.wbFrame(0.1);assert.equal(R.wbSnap().tick,2,'game pause freezes the station');ctx.SIM.paused=false;
 assert.ok(views>=3);assert.ok(bus.includes('wb101:start')&&bus.includes('wb101:event'));
 for(let i=0;i<60;i++)R.wbFrame(0.1);assert.ok(JSON.parse(store['bio-wb101-v1']).S.tick>=50,'autosave by virtual steps');R.wbFrame(0.1);R.wbSave();
 const tick=R.wbSnap().tick;R.WBR.s=null;assert.equal(R.wbResume().ok,true);assert.equal(R.wbSnap().tick,tick);
 store['bio-wb101-v1']='{"v":1,"S":{}}';assert.deepEqual({...R.wbResume()},{ok:false,reason:'invalid'});assert.equal(store['bio-wb101-v1'],undefined,'corrupt save removed');
 R.wbStart('exam','exam');R.wbEnd();assert.ok(bus.includes('wb101:end'))});

console.log(`WB-101: ${n} checks passed`);

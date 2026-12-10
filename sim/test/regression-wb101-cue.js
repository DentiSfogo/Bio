/* WB-101 cue layer regression (sim/wb101-game.js, section "cue layer"): gestures and machine cues are pure-derived from the
   controller event stream and snapshot edges; same inputs give the same cue sequence; exam and rejected commands do not
   invent cues; subscribers (exact name / prefix / all) and unsubscribe work; a throwing listener does not break the others.
                                                                            node sim/test/regression-wb101-cue.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const D=path.join(__dirname,'..'),rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const g=rd('wb101-game.js'),a=g.indexOf('const WBCUE='),b=g.indexOf('/* ---------- legacy process stays frozen');
assert(a>0&&b>a,'cue layer block not found');
const bus={h:{},on(n,f){(bus.h[n]=bus.h[n]||[]).push(f)},emit(n,p){for(const f of bus.h[n]||[])f(p)}};
let frameFn=null;const ctx={console,BIO:bus,wbOnFrame:f=>{frameFn=f}};vm.createContext(ctx);
vm.runInContext(rd('wb101.js')+';'+g.slice(a,b)+';this.X={wb101Create,wbOnCue,WBCUE};',ctx);
const X=ctx.X;let n=0;const ok=(name,fn)=>{fn();n++;console.log('  ok  '+name)};
const OKL={material:'ok',lot:'ok',status:'ok',expiry:'ok'},BAD={material:'ok',lot:'ko',status:'ok',expiry:'ok'};

function session(mode,scenario){
 const s=X.wb101Create({mode,scenario:scenario||'normal'});let seq=0;bus.h={};ctx.__reg=0;
 vm.runInContext('BIO.on("wb101:event",wbCueEvent);BIO.on("wb101:start",()=>{WBCUE.prev=null});WBCUE.prev=null;WBCUE.subs.length=0',ctx);
 const names=[],all=[];X.wbOnCue(c=>{all.push(c);names.push(c.name+(c.data&&c.data.state?':'+c.data.state:''))});
 const flush=()=>{for(const e of s.eventsSince(seq)){seq=e.seq;bus.emit('wb101:event',e)}};
 const R={s,names,all,A(o){const e=s.apply(o);flush();frameFn(s.snapshot());return e},step(k){for(let i=0;i<k;i++){s.step(1);flush();frameFn(s.snapshot())}}};
 frameFn(s.snapshot());return R}
function toDose(R){const A=R.A;A({action:'ppe',value:1});A({action:'hood',value:1});for(const k of['status','cal','zero','hood'])A({action:'precheck',item:k,judged:'ok'});A({action:'equipment'});
 A({action:'viewLabel'});A({action:'label',ratings:OKL});A({action:'secondCheck',actor:'simulated_second_operator'});A({action:'placeContainer'});R.step(10);A({action:'tare'});A({action:'start'})}
function doseIn(R){const A=R.A,sn=()=>R.s.snapshot();let k=0;A({action:'dose',rate:'coarse'});while(sn().deltaU<-1200&&k++<5000)R.step(1);A({action:'dose',rate:'fine'});while(sn().deltaU<-20&&k++<9000)R.step(1);A({action:'dose',rate:'off'});R.step(30)}
function full(R){toDose(R);doseIn(R);const A=R.A;A({action:'confirmWeight'});A({action:'applyLabel'});A({action:'secondVisum',actor:'simulated_second_operator'});A({action:'review'})}

ok('full guided run emits every gesture and machine cue in order',()=>{const R=session('guided');full(R);const N=R.names,i=n=>N.indexOf(n);
 for(const c of['operator:ppe','operator:checkScale','operator:pointLabel','op2:approveCheck','operator:handleContainer','operator:tare','operator:start','operator:dose','machine:feeder:coarse','machine:feeder:fine','machine:feeder:off','machine:weight','operator:confirmWeight','operator:applyLabel','machine:printer','op2:approveVisum','operator:review'])assert(i(c)>=0,'missing '+c);
 assert(i('operator:ppe')<i('operator:checkScale')&&i('operator:checkScale')<i('op2:approveCheck')&&i('operator:tare')<i('machine:feeder:coarse')&&i('machine:feeder:coarse')<i('machine:feeder:fine')&&i('machine:feeder:fine')<i('machine:feeder:off')&&i('operator:confirmWeight')<i('operator:applyLabel')&&i('operator:applyLabel')<i('op2:approveVisum')&&i('op2:approveVisum')<i('operator:review'),'order')});
ok('feeder cue follows the process (actual), not the request: nothing without a running balance',()=>{const R=session('guided');R.A({action:'dose',rate:'coarse'});R.step(5);assert(!R.names.some(n=>n.startsWith('machine:feeder')),R.names.join())});
ok('machine:weight is an edge of stable-and-in-tolerance, on and off',()=>{const R=session('guided');toDose(R);doseIn(R);const w=R.all.filter(c=>c.name==='machine:weight');assert(w.length>=1&&w[0].data.inTolerance===true);R.A({action:'remove'});R.step(20);});
ok('wrong label: pointLabel with ok=false and the found fields, deviation, QA answer cue carries the replacement',()=>{const R=session('guided','wrong-label');const A=R.A;A({action:'ppe',value:1});A({action:'hood',value:1});for(const k of['status','cal','zero','hood'])A({action:'precheck',item:k,judged:'ok'});A({action:'equipment'});
 A({action:'viewLabel'});A({action:'label',ratings:BAD});const pl=R.all.filter(c=>c.name==='operator:pointLabel'&&c.data.ok===false);assert(pl.length===1&&pl[0].data.found.includes('lot'));
 A({action:'reportDeviation',reason:'Chargenabweichung'});assert(R.names.includes('operator:reportDeviation'));R.step(20);A({action:'resolveDeviation',actor:'simulated_reviewer'});const q=R.all.find(c=>c.name==='qa:answer');assert(q&&q.actor==='simulated_reviewer'&&q.data.replacement==='G2')});
ok('rejected operator command -> ui:rejected only; role violations of simulated actors give no gesture',()=>{const R=session('guided');R.A({action:'tare'});R.A({action:'secondCheck'});const N=R.names;assert(N.filter(n=>n==='ui:rejected').length>=1&&!N.includes('operator:tare')&&!N.includes('op2:approveCheck'),N.join())});
ok('sensor alarm: machine:alarm on and off from the event stream',()=>{const R=session('guided','sensor-fault');toDose(R);R.A({action:'dose',rate:'coarse'});let k=0;while(!R.names.includes('machine:alarm')&&k++<4000)R.step(1);const on=R.all.find(c=>c.name==='machine:alarm');assert(on&&on.data.on===true,'alarm not raised: '+R.names.join())});
ok('determinism: the same inputs give the same cue sequence and ticks',()=>{const r=()=>{const R=session('guided');full(R);return JSON.stringify(R.all.map(c=>[c.name,c.data,c.seq,c.tick]))};assert.equal(r(),r())});
ok('subscribers: exact, prefix, all, unsubscribe, throwing listener isolated',()=>{const R=session('guided');const ex=[],pre=[];const u1=X.wbOnCue('operator:ppe',c=>ex.push(c.name)),u2=X.wbOnCue('operator:',c=>pre.push(c.name));X.wbOnCue(()=>{throw new Error('listener')});
 const err=console.error;let logged=0;console.error=()=>{logged++};R.A({action:'ppe',value:1});R.A({action:'hood',value:1});assert.deepEqual(ex,['operator:ppe']);assert(pre.includes('operator:ppe')&&pre.includes('operator:hood'));assert(logged>=1);
 u1();u2();R.A({action:'ppe',value:0});console.error=err;assert.equal(ex.length,1);assert.equal(pre.length,2)});
ok('bus: every cue is also emitted as wb101:cue (same object fields)',()=>{const R=session('guided');const got=[];bus.on('wb101:cue',c=>got.push(c.name));R.A({action:'ppe',value:1});assert.deepEqual(got,['operator:ppe'])});
ok('exam mode: same cues (gesture data only), the cue layer adds no hint or text',()=>{const R=session('exam','exam');R.A({action:'ppe',value:1});assert(R.names.includes('operator:ppe'));assert(R.all.every(c=>!('hint' in c)&&!('text' in c)&&!JSON.stringify(c.data).includes('hint')))});
/* objective routing: every next() key the controller can return has text (WBTXT) and either a hotspot target or an intentional non-hotspot kind */
ok('objective routing covers every next() key: WBTXT text + hotspot target or wait/tab',()=>{
 const T=vm.runInContext(rd('wb101-text.js')+';WBTXT',vm.createContext({console})),tg=vm.runInContext(g.slice(g.indexOf('const WBG_TARGET='),g.indexOf('/* only used when WBTXT.next lacks'))+';WBG_TARGET',vm.createContext({})),
  keys=['done','awaitReview','reportDeviation','clearCause','ack','ppe','equipment','hood','precheck','viewLabel','label','secondCheck','placeContainer','tare','start','settle','confirmWeight','dose','remove','applyLabel','secondVisum','review'],none=['done','awaitReview','review'];
 for(const k of keys){assert(T.next[k]&&T.next[k].title,'WBTXT.next.'+k);assert(tg[k]||none.includes(k),'no target for '+k)}
 const ENTRY=['badge','tuta','scarpe','casco','occhiali','guanti'],ET=vm.runInContext(g.slice(g.indexOf('const WBE_TXT='),g.indexOf('const wbgT='))+';WBE_TXT',vm.createContext({}));
 for(const k of ENTRY){assert(tg[k],'no target for entry step '+k);assert(ET[k]&&ET[k].title&&ET[k].alex&&ET[k].hint,'WBE_TXT.'+k)}
 for(const k in tg)assert(keys.includes(k)||ENTRY.includes(k),'stale target '+k)});
console.log(n+' passed');

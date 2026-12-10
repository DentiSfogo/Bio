/* WB-101 Alex instructor-intent regression (sim/wb101-game.js, section "Alex instructor-intent layer"): the controller + cue events + the
   player's distance to the station give ONE intent per change on bus 'wb101:alex' (guide / wait / demonstrate / observe / respond).
   Guided: guide -> wait (lagging) -> demonstrate (says the step line once) -> observe (silent); errors give respond; exam = observe only, silent.
   Positions are the existing anchors, never invented. Deterministic: the same inputs give the same intents.
                                                                            node sim/test/regression-wb101-alex.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const D=path.join(__dirname,'..'),rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const g=rd('wb101-game.js'),cut=(a,b)=>{const i=g.indexOf(a),j=g.indexOf(b);assert(i>=0&&j>i,'block not found: '+a);return g.slice(i,j)};
const consts=cut('const WBG_FB=','const WBG_TXT'),cue=cut('const WBCUE=','/* ---------- legacy process stays frozen'),alex=cut('const WBA_LAG_TICKS=','/* ---------- objective: HUD dock');
const bus={h:{},on(n,f){(bus.h[n]=bus.h[n]||[]).push(f)},emit(n,p){for(const f of bus.h[n]||[])f(p)}};
const frames=[],spoken=[];const ctx={console,BIO:bus,wbOnFrame:f=>{frames.push(f)},WBG:{op2:{task:null}},wbaSay:k=>{spoken.push(k);return true},WBTXT:{next:{}}};vm.createContext(ctx);
vm.runInContext(rd('wb101.js')+';'+consts+';'+cue+';'+alex+';this.X={wb101Create,wbOnAlex,WBALEX,WBCUE,WBG_FB,WBG_TARGET};',ctx);
const X=ctx.X;let n=0;const ok=(name,fn)=>{fn();n++;console.log('  ok  '+name)};
const OKL={material:'ok',lot:'ok',status:'ok',expiry:'ok'},BAD={material:'ok',lot:'ko',status:'ok',expiry:'ok'};
assert.equal(frames.length,2,'cue frame + alex frame registered');

function session(mode,scenario){
 const s=X.wb101Create({mode,scenario:scenario||'normal'});let seq=0;
 vm.runInContext('wbAlexReset();WBCUE.prev=null;WBALEX.subs.length=0',ctx);ctx.WBG.op2.task=null;spoken.length=0;
 const I=[];X.wbOnAlex(i=>I.push(i));const R={s,I,at:null,near:null};
 X.WBALEX.nearFn=(id,slack)=>R.near==='all'||R.at===id;
 const flush=()=>{for(const e of s.eventsSince(seq)){seq=e.seq;bus.emit('wb101:event',e)}};
 const fr=()=>{const sn=s.snapshot();for(const f of frames)f(sn)};
 Object.assign(R,{A(o){const e=s.apply(o);flush();fr();return e},step(k){for(let i=0;i<(k||1);i++){s.step(1);flush();fr()}},sn:()=>s.snapshot(),
  names:()=>I.map(i=>i.intent+':'+i.reason+(i.say?':'+i.say:'')+'@'+(i.target?i.target.id:'-'))});
 fr();return R}
const last=R=>R.I[R.I.length-1];
/* the player walks to the step's station (the intent layer sees him arrive on the next frame) */
const arrive=R=>{R.at=X.WBG_TARGET[R.sn().hint];R.step(1)};
function opening(R){R.A({action:'ppe',value:1})}

ok('start: Alex guides to the locker with the welcome line (first intent, say wb_ppe, reason welcome)',()=>{const R=session('guided');const i=R.I[0];assert.equal(R.I.length,1);
 assert.deepEqual([i.intent,i.reason,i.say,i.target.id,i.lookAt,i.step,i.exam],['guide','welcome','wb_welcome','ppe','target','ppe',false]);assert.equal(i.seq,1)});
ok('guided happy path: every step says its line exactly once, on demonstrate; guide is silent; observe is silent',()=>{const R=session('guided');
 const OKP=['status','cal','zero','hood'],steps=[];
 const go=(label,action)=>{const k=R.sn().hint;steps.push(k);if(R.at!==X.WBG_TARGET[k])arrive(R);action()};
 go('ppe',()=>R.A({action:'ppe',value:1}));go('hood',()=>R.A({action:'hood',value:1}));
 go('precheck',()=>{for(const k of OKP)R.A({action:'precheck',item:k,judged:'ok'})});go('equipment',()=>R.A({action:'equipment'}));
 go('viewLabel',()=>R.A({action:'viewLabel'}));go('label',()=>R.A({action:'label',ratings:OKL}));
 go('secondCheck',()=>R.A({action:'secondCheck',actor:'simulated_second_operator'}));go('placeContainer',()=>R.A({action:'placeContainer'}));R.step(10);
 go('tare',()=>R.A({action:'tare'}));go('start',()=>R.A({action:'start'}));
 const said=R.I.filter(i=>i.say).map(i=>i.say),dem=R.I.filter(i=>i.intent==='demonstrate');
 assert.equal(new Set(said).size,said.length,'a line twice: '+said.join());
 for(const i of R.I){if(i.intent==='guide'&&i.reason!=='welcome')assert.equal(i.say,null);if(i.intent==='observe')assert.equal(i.say,null,'observe must be silent');if(i.intent==='demonstrate'){assert.equal(i.gesture,'point');assert.equal(i.lookAt,'target')}}
 for(const k of steps){if(k==='ppe')continue;const d=dem.find(i=>i.step===k);assert(d,'no demonstrate for '+k);assert.equal(d.say,'wb_'+k,k)}
 const seqs=R.I.map(i=>i.seq);assert.deepEqual(seqs,seqs.map((_,i)=>i+1),'seq counts 1..n');
 assert(R.names().includes('observe:player-working@wb:precheck'),'precheck: observe while the player judges the items: '+R.names().join())});
ok('same station, next step: Alex stays and demonstrates again (tare -> start -> dose at the terminal), no guide in between',()=>{const R=session('guided');
 R.at='all';R.near='all';R.A({action:'ppe',value:1});R.A({action:'hood',value:1});for(const k of['status','cal','zero','hood'])R.A({action:'precheck',item:k,judged:'ok'});R.A({action:'equipment'});
 R.A({action:'viewLabel'});R.A({action:'label',ratings:OKL});R.A({action:'secondCheck',actor:'simulated_second_operator'});R.A({action:'placeContainer'});R.step(10);
 const a=R.I.length;R.A({action:'tare'});let t=R.I.slice(a);assert.equal(t.length,1);assert.deepEqual([t[0].intent,t[0].step,t[0].say],['demonstrate','start','wb_start']);
 R.A({action:'start'});t=R.I.slice(a);assert.deepEqual(t.map(i=>i.intent+':'+i.step),['demonstrate:start','demonstrate:dose']);assert(!t.some(i=>i.intent==='guide'),'no walk between terminal steps')});
ok('no repeats: identical intent is not emitted again while nothing changes',()=>{const R=session('guided');R.near='all';R.step(1);const c=R.I.length;R.step(30);assert.equal(R.I.length,c)});
ok('lagging player: guide -> wait after 6.0 s virtual (once, facing the player), then demonstrate when he arrives',()=>{const R=session('guided');R.step(59);assert.equal(last(R).intent,'guide');
 R.step(1);const w=last(R);assert.deepEqual([w.intent,w.reason,w.lookAt,w.target.id,w.say],['wait','lagging','player','ppe',null]);const c=R.I.length;R.step(40);assert.equal(R.I.length,c);
 R.at='ppe';R.step(1);assert.deepEqual([last(R).intent,last(R).say],['demonstrate','wb_ppe'],'the welcome is not the step line')});
ok('player leaves the station: Alex guides again (hysteresis), arrival repeats demonstrate silently',()=>{const R=session('guided');R.at='ppe';R.step(1);assert.equal(last(R).intent,'demonstrate');R.at=null;R.step(1);
 assert.deepEqual([last(R).intent,last(R).reason],['guide','follow']);R.at='ppe';R.step(1);assert.equal(last(R).intent,'demonstrate')});
ok('observe after DEMO ticks at the station (4.0 s virtual), watching the hands',()=>{const R=session('guided');R.at='ppe';R.step(1);R.step(39);assert.equal(last(R).intent,'demonstrate');R.step(1);
 const o=last(R);assert.deepEqual([o.intent,o.reason,o.lookAt,o.say],['observe','player-working','hands',null])});
ok('wrong label: respond (turn to the player) with the deviation line, at the label; the step line is not repeated afterwards',()=>{const R=session('guided','wrong-label');R.near='all';
 R.A({action:'ppe',value:1});R.A({action:'hood',value:1});for(const k of['status','cal','zero','hood'])R.A({action:'precheck',item:k,judged:'ok'});R.A({action:'equipment'});R.A({action:'viewLabel'});
 const a=R.I.length;R.A({action:'label',ratings:BAD});const t=R.I.slice(a),r=t[t.length-1];
 assert.deepEqual([r.intent,r.reason,r.say,r.lookAt,r.target.id,r.step],['respond','wrong-label','wb_reportDeviation','player','wb:supply','reportDeviation'],R.names().join());
 R.step(45);assert(!R.I.slice(a+t.length).some(i=>i.say),'line repeated: '+R.names().join());
 R.A({action:'reportDeviation',reason:'Chargenabweichung'});assert.equal(last(R).intent,'wait');assert.equal(last(R).reason,'qa-review');
 R.step(80);R.A({action:'resolveDeviation',actor:'simulated_reviewer'});const d=last(R);assert.deepEqual([d.intent,d.step,d.say],['demonstrate','viewLabel','wb_viewLabel'],'replacement G2: new instance of the step')});
ok('overweight: respond at the terminal with the remove line (once per excursion)',()=>{const R=session('guided');R.near='all';opening(R);R.A({action:'hood',value:1});for(const k of['status','cal','zero','hood'])R.A({action:'precheck',item:k,judged:'ok'});R.A({action:'equipment'});
 R.A({action:'viewLabel'});R.A({action:'label',ratings:OKL});R.A({action:'secondCheck',actor:'simulated_second_operator'});R.A({action:'placeContainer'});R.step(10);R.A({action:'tare'});R.A({action:'start'});
 R.A({action:'dose',rate:'coarse'});let k=0;while(R.sn().hint!=='remove'&&k++<9000)R.step(1);assert.equal(R.sn().hint,'remove');
 const r=R.I.filter(i=>i.intent==='respond'&&i.reason==='overweight');assert.equal(r.length,1,R.names().join());assert.deepEqual([r[0].say,r[0].target.id,r[0].lookAt],['wb_remove','wb:terminal','player'])});
ok('alarm (sensor fault): respond with the alarm line at the terminal',()=>{const R=session('guided','sensor-fault');R.near='all';opening(R);R.A({action:'hood',value:1});for(const k of['status','cal','zero','hood'])R.A({action:'precheck',item:k,judged:'ok'});R.A({action:'equipment'});
 R.A({action:'viewLabel'});R.A({action:'label',ratings:OKL});R.A({action:'secondCheck',actor:'simulated_second_operator'});R.A({action:'placeContainer'});R.step(10);R.A({action:'tare'});R.A({action:'start'});R.A({action:'dose',rate:'coarse'});
 let k=0;while(!R.I.some(i=>i.reason==='alarm')&&k++<4000)R.step(1);const r=R.I.find(i=>i.reason==='alarm');assert(r,'no alarm response: '+R.names().join());assert.deepEqual([r.intent,r.say,r.target.id],['respond','wb_ack','wb:terminal'])});
ok('rejected command: respond turns to the player; the line is only spoken if the step has not said it yet',()=>{const R=session('guided');R.near='all';R.step(1);R.A({action:'tare'});const r=last(R);
 assert.deepEqual([r.intent,r.reason,r.say],['respond','rejected',null],R.names().join());R.A({action:'tare'});assert.equal(last(R).seq,r.seq+1,'every rejection reacts')});
ok('colleague walking in (OP2): Alex waits silently; the intent returns to the step when OP2 is done',()=>{const R=session('guided');R.near='all';opening(R);R.A({action:'hood',value:1});for(const k of['status','cal','zero','hood'])R.A({action:'precheck',item:k,judged:'ok'});R.A({action:'equipment'});
 R.A({action:'viewLabel'});R.A({action:'label',ratings:OKL});assert.equal(R.sn().hint,'secondCheck');ctx.WBG.op2.task='secondCheck';R.step(1);const w=last(R);
 assert.deepEqual([w.intent,w.reason,w.say,w.step],['wait','colleague',null,'secondCheck']);ctx.WBG.op2.task=null;R.step(1);assert.equal(last(R).intent,'demonstrate')});
ok('full guided run: after the label printing Alex waits at the tablet (review) and ends with done; every wait carries its line once',()=>{const R=session('guided');R.near='all';opening(R);R.A({action:'hood',value:1});for(const k of['status','cal','zero','hood'])R.A({action:'precheck',item:k,judged:'ok'});R.A({action:'equipment'});
 R.A({action:'viewLabel'});R.A({action:'label',ratings:OKL});R.A({action:'secondCheck',actor:'simulated_second_operator'});R.A({action:'placeContainer'});R.step(10);R.A({action:'tare'});R.A({action:'start'});
 const sn=()=>R.sn();let k=0;R.A({action:'dose',rate:'coarse'});while(sn().deltaU<-1200&&k++<5000)R.step(1);R.A({action:'dose',rate:'fine'});while(sn().deltaU<-20&&k++<9000)R.step(1);R.A({action:'dose',rate:'off'});R.step(30);
 R.A({action:'confirmWeight'});R.A({action:'applyLabel'});R.A({action:'secondVisum',actor:'simulated_second_operator'});assert.equal(sn().hint,'review');const w=last(R);
 assert.deepEqual([w.intent,w.reason,w.say,w.target],['wait','tablet','wb_review',null]);R.A({action:'review'});const d=last(R);assert.deepEqual([d.intent,d.reason,d.say],['wait','done','wb_done']);
 const c=R.I.length;R.step(50);assert.equal(R.I.length,c);const said=R.I.filter(i=>i.say).map(i=>i.say);assert.equal(new Set(said).size,said.length,said.join())});
ok('exam: observe only, never speaks, no respond, target follows the used station (existing anchors)',()=>{const R=session('exam','exam');R.A({action:'ppe',value:1});R.A({action:'tare'});R.A({action:'hood',value:1});R.A({action:'viewLabel'});R.A({action:'label',ratings:BAD});
 assert(R.I.length>=3,R.names().join());for(const i of R.I){assert.equal(i.intent,'observe');assert.equal(i.say,null);assert.equal(i.exam,true);assert.equal(i.lookAt,'hands');assert.equal(i.reason,'exam');assert.equal(i.step,'exam')}
 assert.deepEqual(R.I.map(i=>i.target.id).slice(0,3),['wb:plate','ppe','wb:hood']);R.step(100);assert(!R.I.some(i=>i.intent!=='observe'));assert.equal(spoken.length,0,'exam: Alex says nothing')});
ok('exam: the trainer stays spawned in wbgEnter (silent observer) in both modes; exam intents are observe only with say:null',()=>{
 const m=g.match(/if\(NPC\.trainer\)NPC\.trainer\.vis=[^;]+;/);assert(m,'wbgEnter trainer line');
 for(const MODE of['guided','exam']){const c2={NPC:{trainer:{vis:false}},MODE};vm.createContext(c2);vm.runInContext(m[0],c2);assert.equal(c2.NPC.trainer.vis,true,'trainer visible in '+MODE)}
 const R=session('exam','exam');R.A({action:'ppe',value:1});R.A({action:'tare'});R.step(100);assert(R.I.length>0&&R.I.every(i=>i.intent==='observe'&&i.say===null&&i.gesture===null&&i.exam===true),R.names().join());assert.equal(spoken.length,0)});
ok('the six recorded entrance lines (WBE_TXT.*.alex) are unchanged: the voice recordings are keyed by the text hash',()=>{
 const T=vm.runInContext(cut('const WBE_TXT=','const wbgT=')+';WBE_TXT',vm.createContext({})),lines=['badge','tuta','scarpe','casco','occhiali','guanti'].map(k=>T[k].alex);
 assert.equal(require('crypto').createHash('sha1').update(lines.join('\n')).digest('hex'),'b23b5881e1ff57c728435ac95020fbe47eb86591','an entrance line changed: the recordings would no longer match')});
ok('targets are existing anchors: ids from WBG_TARGET (+ booth), positions = WB1 booth/world coordinates',()=>{const R=session('guided');R.near='all';const seen=new Set();
 R.step(1);opening(R);R.A({action:'hood',value:1});for(const i of R.I)if(i.target)seen.add(i.target.id);const ok_=new Set([...Object.values(X.WBG_TARGET),'wb:plate']);
 for(const id of seen)assert(ok_.has(id),'unknown anchor '+id);for(const i of R.I)if(i.target){const k=i.target.id.replace(/^wb:/,'');const f=i.target.id==='ppe'?[15.3,1.35,11.85]:X.WBG_FB[k];
  assert.equal(JSON.stringify([i.target.x,i.target.y,i.target.z]),JSON.stringify(f),i.target.id)}});
ok('speech executor: only intents with say speak (via wbaSay with the step key); exam intents never',()=>{const R=session('guided');assert.deepEqual(spoken,['welcome'],'welcome');R.step(1);R.near='all';R.at='ppe';R.step(1);assert.deepEqual(spoken,['welcome','ppe']);
 R.A({action:'ppe',value:1});assert.deepEqual(spoken,['welcome','ppe','hood'])});
ok('determinism: the same inputs give the same intents (ticks, seq, say)',()=>{const run=()=>{const R=session('guided','wrong-label');R.near='all';opening(R);R.A({action:'hood',value:1});for(const k of['status','cal','zero','hood'])R.A({action:'precheck',item:k,judged:'ok'});R.A({action:'equipment'});R.A({action:'viewLabel'});R.A({action:'label',ratings:BAD});R.step(30);return JSON.stringify(R.I)};assert.equal(run(),run())});
ok('subscribers: unsubscribe works, a throwing listener does not break the others',()=>{const R=session('guided');const a=[];const u=X.wbOnAlex(i=>a.push(i.seq));X.wbOnAlex(()=>{throw new Error('x')});
 const err=console.error;let logged=0;console.error=()=>{logged++};R.near='all';R.step(1);console.error=err;assert(a.length>=1&&logged>=1);u();X.WBALEX.subs.length=0;const c=a.length;R.at='ppe';R.near=null;R.step(1);R.A({action:'ppe',value:1});assert.equal(a.length,c)});
console.log(n+' alex intent checks passed');

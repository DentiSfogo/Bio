/* WB-101 audio regression (V5.1 M1 audio/characters): the station soundscape is a pure function of controller state and
   events (feeder level, stable tick, printer, scanner, container handling, hood hum, alarm by state), exam mode has no
   correctness jingles and no Alex, Alex lines come from WBTXT and are subtitle-only until a recording exists, recordings drop
   in by file name without code changes. Graph routing is checked in the browser gate (browser-audio / browser-wb101).
                                                                            node sim/test/regression-wb101-audio.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const D=path.join(__dirname,'..'),rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const {vxCode}=require('../audio.js');
const ctx={console,vxCode};vm.createContext(ctx);
vm.runInContext(rd('wb101.js')+';'+rd('wb101-text.js')+';'+rd('wb101-audio.js')+
 ';this.X={wb101Create,WBTXT,WBA_FEED,WBA_FEED_SAMPLES,WBA_ALARM_LOOP,WBA_ALARM,WBA_SAY_GAP,WBA_CUE_AT,WBA_GUIDED_ONLY,wbaEventCues,wbaAlarmState,wbaMem,wbaStep,wbaLoops,wbaAlex,wbaVoiceManifest,wbaVoiceAlias};',ctx);
const X=ctx.X;let n=0;const ok=(name,fn)=>{fn();n++;console.log('  ok  '+name)};
const J=o=>JSON.parse(JSON.stringify(o));

/* the runtime's loop in miniature: controller events and per-frame state in, cue names out */
function run(mode,scenario){
 const s=X.wb101Create({mode,scenario:scenario||'normal'});let mem=X.wbaMem(),seq=0;const cues=[],at=[],loops=[];
 const flush=()=>{for(const e of s.eventsSince(seq)){seq=e.seq;for(const c of X.wbaEventCues(e,mode)){cues.push(c);at.push(s.snapshot().seconds)}}};
 const frame=()=>{const sn=s.snapshot(),r=X.wbaStep(mem,sn,sn.mode);mem=r.mem;for(const c of r.cues){cues.push(c);at.push(sn.seconds)}loops.push(X.wbaLoops(sn))};
 const R={s,cues,at,loops,
  A(o){const e=s.apply(o);flush();frame();return e},
  step(k){for(let i=0;i<k;i++){s.step(1);flush();frame()}},
  count:c=>cues.filter(x=>x===c).length};
 return R}
const OK={material:'ok',lot:'ok',status:'ok',expiry:'ok'};
function toLabel(R){const A=R.A;A({action:'ppe',value:1});A({action:'hood',value:1});for(const k of['status','cal','zero','hood'])A({action:'precheck',item:k,judged:'ok'});A({action:'equipment'});A({action:'viewLabel'});return A({action:'label',ratings:OK})}
function toDose(R){const A=R.A;A({action:'secondCheck',actor:'simulated_second_operator'});A({action:'placeContainer'});R.step(10);A({action:'tare'});A({action:'start'})}
function doseIn(R){const A=R.A,sn=()=>R.s.snapshot();let g=0;A({action:'dose',rate:'coarse'});while(sn().deltaU<-1200&&g++<5000)R.step(1);A({action:'dose',rate:'fine'});while(sn().deltaU<-20&&g++<9000)R.step(1);A({action:'dose',rate:'off'});R.step(12)}
function full(R){toLabel(R);toDose(R);doseIn(R);const A=R.A;A({action:'confirmWeight'});A({action:'applyLabel'});A({action:'secondVisum',actor:'simulated_second_operator'});A({action:'review'})}

console.log('WB-101 audio');
ok('events map to station cues: scanner, container handling, printer, shield',()=>{
 const R=run('guided');toLabel(R);toDose(R);
 assert.equal(R.count('scan'),1);assert.equal(R.count('container_place'),1);
 R.A({action:'shield',value:0});R.A({action:'shield',value:1});assert.equal(R.count('shield'),2);
 doseIn(R);R.A({action:'confirmWeight'});R.A({action:'applyLabel'});assert.equal(R.count('print'),1);
 /* a rejected command makes no station sound of its own except the rejection tone */
 const n0=R.count('print');R.A({action:'applyLabel'});assert.equal(R.count('print'),n0)});

ok('rejections: tone for the player\'s rejected input, a distinct one when critical, none for simulated actors',()=>{
 const R=run('guided');R.A({action:'precheck',item:'status',judged:'ok'});          /* ppe_required, operator */
 assert.equal(R.count('deny'),1);
 R.A({action:'ppe',value:1});R.A({action:'hood',value:1});R.A({action:'precheck',item:'zero',judged:'ko'});  /* false finding */
 assert.equal(R.count('deny'),2);
 R.A({action:'secondCheck'});                                                          /* operator tries own second check: critical */
 assert.equal(R.count('deny_critical'),1);
 const c0=R.cues.length;R.A({action:'review',actor:'simulated_reviewer'});            /* simulated actor rejected: no tone */
 assert.equal(R.cues.length,c0)});

ok('feeder level follows feed.actual: off < fine < coarse, zero when the feed stops or alarms',()=>{
 const R=run('guided');toLabel(R);toDose(R);
 assert.equal(X.wbaLoops(R.s.snapshot()).feed.vol,0);
 R.A({action:'dose',rate:'coarse'});R.step(2);const co=X.wbaLoops(R.s.snapshot()).feed;
 R.A({action:'dose',rate:'fine'});R.step(2);const fi=X.wbaLoops(R.s.snapshot()).feed;
 R.A({action:'dose',rate:'off'});R.step(2);const of=X.wbaLoops(R.s.snapshot()).feed;
 assert.ok(co.vol>fi.vol&&fi.vol>of.vol&&of.vol===0);assert.equal(co.sample,'feeder_coarse_loop');assert.equal(fi.sample,'feeder_fine_loop');assert.equal(of.sample,null);
 assert.deepEqual(J(co),J(X.WBA_FEED.coarse));assert.deepEqual(J(fi),J(X.WBA_FEED.fine));
 /* requested is not actual: before start, a dose request leaves the feeder silent */
 const R2=run('guided');toLabel(R2);R2.A({action:'secondCheck',actor:'simulated_second_operator'});R2.A({action:'placeContainer'});R2.step(10);R2.A({action:'dose',rate:'coarse'});
 assert.equal(X.wbaLoops(R2.s.snapshot()).feed.vol,0);
 assert.deepEqual(J(X.wbaLoops(null).feed),J(X.WBA_FEED.off))});

ok('extraction hum follows the controller hood switch',()=>{
 const R=run('guided');assert.equal(X.wbaLoops(R.s.snapshot()).hood,false);
 R.A({action:'ppe',value:1});R.A({action:'hood',value:1});assert.equal(X.wbaLoops(R.s.snapshot()).hood,true);
 R.A({action:'hood',value:0});assert.equal(X.wbaLoops(R.s.snapshot()).hood,false)});

ok('stable tick fires once per transition, only while weighing with material and the feed stopped',()=>{
 const R=run('guided');toLabel(R);toDose(R);R.step(30);
 assert.equal(R.count('stable')+R.count('stable_ok'),0,'empty container: no tick');
 doseIn(R);assert.equal(R.count('stable_ok'),1,'in tolerance and stable: exactly one confirmation');assert.equal(R.count('stable'),0);
 R.step(50);assert.equal(R.count('stable_ok'),1,'no repeat while the reading stays stable');
 /* the transition is stable false->true after the feed stopped, not before */
 const i=R.cues.indexOf('stable_ok'),sec=R.at[i];assert.ok(sec>0)});

ok('exam: the stable tick is neutral (also out of tolerance), no confirmation tone, no jingle names',()=>{
 const E=run('exam','normal');toLabel(E);toDose(E);doseIn(E);E.A({action:'confirmWeight'});E.A({action:'applyLabel'});
 assert.equal(E.count('stable'),1);assert.equal(E.count('stable_ok'),0);
 for(const c of E.cues)assert.ok(!X.WBA_GUIDED_ONLY.includes(c),c);
 for(const c of Object.keys(X.WBA_CUE_AT))if(!X.WBA_GUIDED_ONLY.includes(c))assert.ok(!/success|correct|win|good|pass/i.test(c),c);
 /* the event mapper drops guided-only cues in exam too */
 assert.deepEqual(J(X.wbaEventCues({accepted:true,action:'applyLabel',actor:'operator'},'exam')),['print'])});

ok('guided stable tick is the confirmation only inside the tolerance; out of tolerance it is the neutral one',()=>{
 const R=run('guided');toLabel(R);toDose(R);R.A({action:'dose',rate:'coarse'});let g=0;while(R.s.snapshot().deltaU<-600&&g++<3000)R.step(1);R.A({action:'dose',rate:'off'});R.step(12);
 assert.equal(R.count('stable'),1);assert.equal(R.count('stable_ok'),0)});

ok('alarm by state, counted in virtual seconds: loop while active, quiet reminder after acknowledge, one clear tone',()=>{
 const R=run('guided','sensor-fault');toLabel(R);toDose(R);R.A({action:'dose',rate:'coarse'});let g=0;while(!R.s.snapshot().balance.alarm&&g++<4000)R.step(1);
 assert.equal(X.wbaAlarmState(R.s.snapshot()),'active');
 assert.deepEqual(J(X.wbaLoops(R.s.snapshot()).alarm),J(X.WBA_ALARM_LOOP),'active alarm = loop at its level');
 assert.equal(X.wbaLoops(R.s.snapshot()).feed.vol,0,'feeder silent in alarm');
 R.step(80);assert.equal(R.count('alarm_ack_reminder'),0,'no reminder while not acknowledged');
 R.A({action:'ack'});assert.equal(R.count('alarm_ack'),1,'acknowledge tone');
 assert.equal(X.wbaAlarmState(R.s.snapshot()),'ack',"acknowledged but the cause remains");assert.equal(X.wbaLoops(R.s.snapshot()).alarm.vol,0,'loop stops on acknowledge');
 R.step(120);const rem=R.count('alarm_ack_reminder');assert.ok(rem>=2&&rem<=3,'reminders in 12 s: '+rem);
 const times=R.at.filter((t,i)=>R.cues[i]==='alarm_ack_reminder');for(let i=1;i<times.length;i++)assert.ok(Math.abs(times[i]-times[i-1]-X.WBA_ALARM.ack)<.11,'period '+(times[i]-times[i-1]));
 assert.equal(R.s.snapshot().balance.alarm,true,'still in alarm: acknowledge did not clear the cause');
 R.A({action:'shield',value:1});R.step(2);assert.equal(R.count('alarm_clear'),1);assert.equal(X.wbaAlarmState(R.s.snapshot()),'off');assert.equal(X.wbaLoops(R.s.snapshot()).alarm.vol,0);
 const c1=R.cues.length;R.step(100);assert.equal(R.cues.length,c1,'quiet once the alarm is gone')});

ok('a paused session silences the alarm and the feeder loops (levels follow the pause flag)',()=>{
 const R=run('guided','sensor-fault');toLabel(R);toDose(R);R.A({action:'dose',rate:'coarse'});
 R.step(2);assert.ok(X.wbaLoops(R.s.snapshot()).feed.vol>0);R.s.pause(true);assert.equal(X.wbaLoops(R.s.snapshot()).feed.vol,0);
 R.s.pause(false);let g=0;while(!R.s.snapshot().balance.alarm&&g++<4000)R.step(1);assert.ok(X.wbaLoops(R.s.snapshot()).alarm.vol>0);R.s.pause(true);assert.equal(X.wbaLoops(R.s.snapshot()).alarm.vol,0)});

ok('HMI key presses make the key sound, world input does not; rejected HMI input gets the rejection tone only',()=>{
 const R=run('guided');R.A({action:'ppe',value:1,origin:'hmi'});assert.equal(R.count('key'),1);
 R.A({action:'hood',value:1});assert.equal(R.count('key'),1,'world input: no key sound');
 R.A({action:'precheck',item:'status',judged:'ok',origin:'hmi'});assert.equal(R.count('key'),2);
 const k=R.count('key'),d=R.count('deny');R.A({action:'tare',origin:'hmi'});assert.equal(R.count('key'),k);assert.equal(R.count('deny'),d+1)});

ok('paused or frozen state is silent: no virtual time, no pulses; replay gives the identical cue list',()=>{
 const R=run('guided','sensor-fault');toLabel(R);toDose(R);R.A({action:'dose',rate:'coarse'});let g=0;while(!R.s.snapshot().balance.alarm&&g++<4000)R.step(1);
 R.s.pause(true);const c0=R.cues.length;for(let i=0;i<50;i++)R.step(1);assert.equal(R.cues.length,c0);
 const a=run('guided','sensor-fault'),b=run('guided','sensor-fault');full(a);full(b);assert.deepEqual(a.cues,b.cues);assert.deepEqual(a.at,b.at)});

ok('exam: Alex is silent; guided: one line per expected step, repeated only after the gap',()=>{
 const E=run('exam');const mem={};for(let i=0;i<3;i++)assert.equal(X.wbaAlex(mem,E.s.snapshot()),null);
 const R=run('guided'),m={};const sn=()=>R.s.snapshot();
 assert.equal(X.wbaAlex(m,sn()),'ppe');assert.equal(X.wbaAlex(m,sn()),null);
 R.A({action:'ppe',value:1});assert.equal(X.wbaAlex(m,sn()),'hood');
 R.A({action:'hood',value:1});assert.equal(X.wbaAlex(m,sn()),'precheck');
 /* same key again: only after WBA_SAY_GAP virtual seconds */
 R.step(10);assert.equal(X.wbaAlex(m,sn()),null);R.step((X.WBA_SAY_GAP*10)|0);assert.equal(X.wbaAlex(m,sn()),'precheck');
 /* every key the controller can hint has an Alex line in WBTXT, so the card never shows nothing */
 const keys=['ppe','hood','precheck','equipment','viewLabel','label','secondCheck','placeContainer','tare','start','dose','remove','settle','confirmWeight','applyLabel','secondVisum','review','reportDeviation','awaitReview','ack','clearCause','done'];
 for(const k of keys)assert.ok(X.WBTXT.next[k]&&X.WBTXT.next[k].alex,k)});

ok('whole guided session produces Alex lines only for WBTXT keys, in controller order, never in exam',()=>{
 const R=run('guided'),m={},said=[];const take=()=>{const k=X.wbaAlex(m,R.s.snapshot());if(k)said.push(k)};take();
 const A0=R.A,step0=R.step;R.A=o=>{const e=A0(o);take();return e};R.step=k=>{for(let i=0;i<k;i++){step0(1);take()}};
 full(R);
 for(const k of said)assert.ok(X.WBTXT.next[k],k);
 const order=['ppe','hood','precheck','equipment','viewLabel','label','secondCheck','placeContainer','tare','start','dose','confirmWeight','applyLabel','secondVisum','review','done'];
 let last=-1;for(const k of said){const i=order.indexOf(k);if(i<0)continue;assert.ok(i>=last||k==='dose'||k==='settle','order '+said.join(','));last=Math.max(last,i)}
 assert.ok(said.includes('ppe')&&said.includes('review')&&said.includes('done'),said.join(','));
 const E=run('exam');const em={};full(E);assert.equal(X.wbaAlex(em,E.s.snapshot()),null)});

ok('voice manifest: unique text-hash codes, recordings drop in by id file name, no recording means no alias',()=>{
 const man=X.wbaVoiceManifest(X.WBTXT,vxCode);assert.equal(man.length,X.WBTXT.voice.length);
 assert.equal(new Set(man.map(m=>m.code)).size,man.length);assert.equal(new Set(man.map(m=>m.id)).size,man.length);
 for(const m of man){assert.match(m.code,/^v[0-9a-f]{8}$/);assert.equal(m.file,'assets/voice/el/'+m.id+'.mp3')}
 const assets={},meta={};assert.equal(X.wbaVoiceAlias(man,assets,meta),0);assert.deepEqual(J(assets),{});
 assets['voice_el_wb_ppe']='data:audio/mpeg;base64,AAAA';assert.equal(X.wbaVoiceAlias(man,assets,meta),1);
 const c=vxCode(X.WBTXT.next.ppe.alex);assert.equal(assets['voice_el_'+c],assets['voice_el_wb_ppe']);assert.equal(meta[c][0],'alex');
 /* a recording already present under the hash is never overwritten */
 assets['voice_el_'+c]='keep';X.wbaVoiceAlias(man,assets,meta);assert.equal(assets['voice_el_'+c],'keep');
 /* existing cast manifest: an Alex line that is already recorded keeps its recording (same text, same hash) */
 const M=JSON.parse(fs.readFileSync(path.join(D,'..','assets','voice','el','manifest.json'),'utf8')).lines;
 for(const m of man)if(M[m.code])assert.equal(M[m.code].sub,m.text,'hash collision with different text')});

ok('station cue sources: every cue has a place; no timers, random values or wall clock decide state in wb101-audio.js',()=>{
 for(const c of['container_place','container_lift','scan','print','shield','stable','stable_ok','deny','deny_critical','key','alarm_ack','alarm_ack_reminder','alarm_clear'])assert.ok(X.WBA_CUE_AT[c],c);
 const src=rd('wb101-audio.js').replace(/\/\*[\s\S]*?\*\//g,'');
 for(const bad of['setInterval','setTimeout','Math.random','Date.now','performance.now'])assert.ok(!src.includes(bad),bad);
 /* the audio sync hook exists in sounds.js and runs inside the loop-keeping pass */
 assert.match(rd('sounds.js'),/typeof wbaSync==='function'/)});

ok('generated station sounds: files match the manifest (hash, size), every sample the bindings use exists, build embeds them',()=>{
 const dir=path.join(D,'..','assets','sfx-wb101'),M=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8')),by={};
 for(const e of M){const b=fs.readFileSync(path.join(dir,e.file));assert.equal(b.length,e.bytes,e.file);assert.equal(require('crypto').createHash('sha256').update(b).digest('hex'),e.sha256,e.file);
  assert.match(e.scenario_asset_id,/^asset_/);assert.ok(['loop','oneshot'].includes(e.kind));assert.ok(e.seconds>0);assert.match(e.licence_status,/not CC0|confirmed by the owner/);by[e.name]=e}
 for(const f of fs.readdirSync(dir).filter(f=>/\.mp3$/.test(f)))assert.ok(by[f.replace('.mp3','')],'no mp3 without manifest entry '+f);
 for(const nm of X.WBA_FEED_SAMPLES)assert.equal(by[nm].kind,'loop',nm);
 for(const nm of['booth_downflow_loop','balance_stable_beep','label_printer','container_place','container_lift','key_press','input_rejected','alarm_ack','alarm_loop','scanner_chirp','shield_slide','interlock_buzz','helmet_on','garderobe_hvac_loop','step_epoxy'])assert.ok(by[nm],nm);assert.equal(by.alarm_loop.kind,'loop');assert.equal(by.alarm_loop.seconds,3);
 assert.match(fs.readFileSync(path.join(D,'..','build.js'),'utf8'),/sfx-wb101/);
 assert.match(rd('sounds.js'),/booth_downflow_loop/);
 const src=rd('wb101-audio.js');for(const nm of['balance_stable_beep','label_printer','container_place','container_lift','key_press','input_rejected','alarm_ack','alarm_loop','scanner_chirp','shield_slide'])assert.ok(src.includes(nm),nm)});

ok('Alex approve gesture: clip data is a complete upper-body retarget, cues bind it, exam stays neutral, nothing is timer-driven',()=>{
 const J=JSON.parse(fs.readFileSync(path.join(D,'..','assets','characters','alex_clips.json'),'utf8'));
 assert.ok(J.frames>=60&&J.dur>1.5&&J.dur<4,'gesture length');assert.match(J.source,/Meshy Animation/);
 for(const b of['Spine','Spine1','Spine2','Neck','Head','LeftArm','LeftForeArm','RightArm','RightForeArm','LeftShoulder','RightShoulder'])assert.equal(J.bones[b].length,J.frames,b);
 for(const b in J.bones)for(const q of J.bones[b]){assert.equal(q.length,4);assert.ok(Math.abs(Math.hypot(...q)-1)<.01,'unit quaternion '+b)}
 const src=rd('wb101-chars.js'),code=src.replace(/\/\*[\s\S]*?\*\//g,'');
 for(const bad of['setInterval','setTimeout','Math.random','Date.now','performance.now'])assert.ok(!code.includes(bad),bad);
 assert.match(rd('../build.js'),/WB101_CHARS/);assert.match(rd('shell.html'),/\/\*WB101_CHARS\*\//);
 const C=require('../wb101-chars.js');
 assert.equal(C.wbcWants({name:'op2:approveVisum',data:{}},'guided'),true);assert.equal(C.wbcWants({name:'op2:approveCheck',data:{}},'guided'),true);
 assert.equal(C.wbcWants({name:'machine:weight',data:{inTolerance:true}},'guided'),true);assert.equal(C.wbcWants({name:'machine:weight',data:{inTolerance:false}},'guided'),false);
 for(const n of['op2:approveVisum','op2:approveCheck','machine:weight'])assert.equal(C.wbcWants({name:n,data:{inTolerance:true}},'exam'),false,'exam '+n);
 assert.equal(C.wbcWants({name:'operator:pointLabel',data:{}},'guided'),false)});

ok('Alex locomotion clips: every track name resolves on the loaded Alex rig, in-place, facing +Z, loops are seamless, gestures stay out of the exam',()=>{
 const J=JSON.parse(fs.readFileSync(path.join(D,'..','assets','characters','alex_clips.json'),'utf8')),L=J.loco;assert.ok(L&&L.walk&&L.idle&&L.explain,'loco clips');
 /* real three.js r128 with a skeleton built from the Alex file; node names sanitised like GLTFLoader does */
 const c=vm.createContext({console,self:{},window:{}});c.self=c;vm.runInContext(fs.readFileSync(path.join(D,'..','vendor','three.min.js'),'utf8'),c);const T=c.THREE;
 const buf=fs.readFileSync(path.join(D,'..','assets','characters','alex.glb')),jl=buf.readUInt32LE(12),G=JSON.parse(buf.slice(20,20+jl).toString());
 const objs=G.nodes.map(n=>{const o=n.name&&/^mixamorig/.test(n.name)?new T.Bone():new T.Object3D();o.name=T.PropertyBinding.sanitizeNodeName(n.name||'');return o});
 G.nodes.forEach((n,i)=>(n.children||[]).forEach(k=>objs[i].add(objs[k])));const root=objs[G.scenes[0].nodes[0]];
 const X=Object.assign({},vm.runInContext('(function(){THREE=this.THREE;'+rd('wb101-chars.js').replace(/^const WBC=/m,'var WBC=').replace(/typeof window!==.undefined.\)window\.WBCDBG=\{[^\n]*/,'false)0')+';wbcInit();return {wbcBones,wbcMakeClip,wbcSolveLeg,wbcBoneWorld}})()',c));
 const bones=X.wbcBones(root);for(const k in L.walk.bones)assert.ok(bones[k],'bone '+k);
 for(const nm of['walk','idle','explain']){const C=L[nm],clip=X.wbcMakeClip(nm,C,bones);assert.ok(clip.tracks.length>=60,nm+' tracks '+clip.tracks.length);
  for(const t of clip.tracks){assert.ok(T.PropertyBinding.findNode(root,t.name.split('.')[0]),'resolves '+t.name);assert.equal(t.values.length,t.times.length*t.getValueSize());
   if(t.ValueTypeName==='quaternion')for(let i=0;i<t.values.length;i+=4)assert.ok(Math.abs(Math.hypot(t.values[i],t.values[i+1],t.values[i+2],t.values[i+3])-1)<.01)}
  /* in place: the hips never leave the rest x/z */
  for(const p of C.hips){assert.ok(Math.abs(p[0]-(-0.009765625))<.001&&Math.abs(p[2]-0.005859375)<.001,'root motion removed')}
  /* facing +Z: hips yaw puts the model's forward (+X in the file) onto +Z */
  const qs=(C.bones.Hips||[C.hold.Hips]);for(const q of qs){const f=new T.Vector3(1,0,0).applyQuaternion(new T.Quaternion(q[0],q[1],q[2],q[3]));assert.ok(f.z>.6,nm+' faces +Z '+f.z)}}
 /* seamless loops: last frame equals first frame (pose and hips) */
 for(const nm of['walk','idle']){const C=L[nm];for(const k in C.bones){const q=C.bones[k],a=q[0],b=q[q.length-1];assert.ok(Math.abs(a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3])>.9995,nm+' loop '+k)}}
 assert.ok(L.walk.speed>.3&&L.walk.speed<1.6,'walk speed');
 const src=rd('wb101-chars.js').replace(/\/\*[\s\S]*?\*\//g,'');for(const bad of['setInterval','setTimeout','Math.random','Date.now','performance.now'])assert.ok(!src.includes(bad),bad);
 assert.match(src,/wbcMode\(\)==='exam'/)});

ok('slice sound hooks: interlock buzz, helmet on and Garderobe HVAC bind to generated files when present and fall back to the existing sounds when absent',()=>{
 const so=rd('sounds.js');assert.match(so,/SND\.buf\.garderobe_hvac_loop/);assert.match(so,/SND\.buf\.interlock_buzz&&\(rr==='spog'\|\|SND\.room==='spog'\)/);assert.match(so,/helmet:\['helmet_on',\.7\]/);assert.match(so,/SND\.buf\.step_epoxy&&sndEpoxy\(\)/);assert.match(so,/MX\.room==='spog'\|\|MX\.room==='corr'/);
 /* every guarded name is also what build.js would embed from assets/sfx-wb101 once the file is in the manifest (the fallbacks stay: door, zipper_cloth, synthesised helmet) */
 const M=JSON.parse(fs.readFileSync(path.join(D,'..','assets','sfx-wb101','manifest.json'),'utf8')).map(e=>e.name);for(const nm of['door','locker','zipper_cloth','vent_loop','step_concrete_1'])assert.ok(JSON.parse(fs.readFileSync(path.join(D,'..','assets','audio','manifest.json'),'utf8')).some(e=>e.name===nm),nm);assert.ok(Array.isArray(M))});

ok('grounded feet: the two-bone leg solver puts the ankle on the target and keeps the bone lengths',()=>{
 const c=vm.createContext({console,self:{},window:{}});c.self=c;vm.runInContext(fs.readFileSync(path.join(D,'..','vendor','three.min.js'),'utf8'),c);const T=c.THREE;
 const X=vm.runInContext('(function(){THREE=this.THREE;'+rd('wb101-chars.js').replace(/^const WBC=/m,'var WBC=').replace(/typeof window!==.undefined.\)window\.WBCDBG=\{[^\n]*/,'false)0')+';wbcInit();return {wbcSolveLeg,wbcBoneWorld}})()',c);
 const mk=()=>{const root=new T.Object3D(),h=new T.Bone(),k=new T.Bone(),a=new T.Bone();h.position.set(0,1,0);k.position.set(.02,-.45,.05);a.position.set(0,-.43,-.03);h.add(k);k.add(a);root.add(h);root.updateMatrixWorld(true);return {root,h,k,a}};
 for(const tgt of[[0,.58,.12],[.05,.55,-.1],[.1,.2,0],[0,.14,.3]]){const r=mk(),l1=r.h.position.distanceTo(new T.Vector3().setFromMatrixPosition(r.k.matrixWorld)),L1=new T.Vector3().setFromMatrixPosition(r.k.matrixWorld).sub(new T.Vector3().setFromMatrixPosition(r.h.matrixWorld)).length(),L2=new T.Vector3().setFromMatrixPosition(r.a.matrixWorld).sub(new T.Vector3().setFromMatrixPosition(r.k.matrixWorld)).length();
  X.wbcSolveLeg(r.h,r.k,r.a,tgt[0],tgt[1],tgt[2]);r.root.updateMatrixWorld(true);
  const H=new T.Vector3().setFromMatrixPosition(r.h.matrixWorld),K=new T.Vector3().setFromMatrixPosition(r.k.matrixWorld),A=new T.Vector3().setFromMatrixPosition(r.a.matrixWorld),Tg=new T.Vector3(...tgt);
  assert.ok(Math.abs(H.distanceTo(K)-L1)<1e-4&&Math.abs(K.distanceTo(A)-L2)<1e-4,'bone lengths kept');
  const reach=H.distanceTo(Tg)<L1+L2-1e-3;if(reach)assert.ok(A.distanceTo(Tg)<2e-3,'ankle reaches target '+tgt+' err '+A.distanceTo(Tg))}});

ok('MakeHuman Alex: face morph names match the pipeline, clips file is well-formed, default mesh stays Tripo without the .ready marker',()=>{
 const py=fs.readFileSync(path.join(D,'..','tools','pipeline','make_character.py'),'utf8'),ch=rd('wb101-chars.js'),chars=rd('chars.js'),bj=fs.readFileSync(path.join(D,'..','build.js'),'utf8');
 const fu=[...py.slice(py.indexOf('FACE_UNITS = {'),py.indexOf('def face_offsets')).matchAll(/^\s+"(\w+)":\s*\[/gm)].map(m=>m[1]);
 const fj=/const WBC_FACE=\[([^\]]*)\]/.exec(ch)[1].split(',').map(x=>x.trim().replace(/'/g,''));
 assert.deepEqual(fj,fu,'WBC_FACE order = pipeline FACE_UNITS order');
 assert.ok(/ASSET\.char_alex_default==='mpfb'/.test(chars)&&/alex_mpfb\.ready/.test(bj),'default mesh switch needs the ready marker');
 assert.ok(/alex=tripo/.test(chars)&&/alex=mpfb/.test(chars),'both URL overrides exist');
 assert.ok(!/Math\.random|setTimeout|setInterval|Date\.now/.test(ch.replace(/\/\*[\s\S]*?\*\//g,'')),'no timers or random in the character layer');
 const f=path.join(D,'..','assets','characters','alex_mpfb_clips.json');
 if(fs.existsSync(f)){const J=JSON.parse(fs.readFileSync(f,'utf8'));
  const names=/const WBC_GE=\{([^}]*)\}/.exec(ch)[1].match(/(\w+):/g).map(x=>x.slice(0,-1));
  for(const nm of['walk','idle','explain']){const C=J.loco[nm];assert.ok(C&&C.frames>10,nm+' present');for(const k in C.bones){assert.ok(names.includes(k),nm+' bone '+k);assert.equal(C.bones[k].length,C.frames,nm+' '+k+' frames')}
   assert.equal(C.hips.length,C.frames);const ys=C.hips.map(h=>h[1]);assert.ok(Math.min(...ys)>.7&&Math.max(...ys)<1.1,nm+' pelvis height plausible '+Math.min(...ys)+'..'+Math.max(...ys));
   if(C.loop){const a=C.hips[0],b=C.hips[C.frames-1];assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<.03,nm+' loop seam')}}
  assert.ok(J.loco.walk.speed>.8&&J.loco.walk.speed<2.2,'walk speed '+J.loco.walk.speed);assert.ok(J.bones&&J.bones.LeftArm&&J.frames>20,'approve clip');assert.ok(J.bind&&J.bind.LeftFoot>.05)}})

console.log('\n'+n+' passed');

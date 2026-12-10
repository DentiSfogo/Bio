/* Character system 2, default animation (owner P0 2026-12-10 "simplify and stabilize"), without a browser:
   the real three r128 mixer, the real skeleton of assets/characters/rbx-alex.glb, the real clip library (clips-f) and the game's own
   mover (npcTick, taken from sim/world.js) drive one trainer through scripted gameplay.
   - nothing is uncached; every action is made once and kept for the character's lifetime;
   - hundreds of idle / walk / talk / listen changes, changes of mind in every frame, a 10-minute session with uneven frame times:
     no exception, one crossfade at a time, the weights add up to 1, bindings stay complete, every bone stays finite;
   - floor contact (no foot below the floor, a foot on the floor), upright body, head within its limits, in every frame;
   - walk is shown exactly while she moves, at the speed she really moves, never faster than a brisk walk;
   - start and stop: what is shown eases into the walk and onto the mover's spot, foot slide under 5 cm, never ahead of the mover;
   - turn on the spot: one captured turn for a heading change over 40 deg, planted feet stay, the body never turns back;
   - point: one gesture per request, to the side the thing is on (authored on the idle take: arm out at chest height, index finger);
   - face and eyes: no morph target and no eye bone is driven by default; the optional eye tracking does not add up from frame to frame;
   - proportions: no bone is moved or scaled, only the pelvis travels;
   - recovery from an invalid position (not finite, below the floor, outside the walkable area, stuck on the way);
   - the trainer steps out of the trainee's way and is not sent back into it;
   - an exception in one character does not stop another one; the layered path (?cs=plan) runs without the r128 binding loss.
                                                                                   node sim/test/regression-chars2-stable.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const D=path.join(__dirname,'..','..'),rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const src=rd('sim/chars.js'),a=src.indexOf('/* ================= CHARACTER SYSTEM 2'),b=src.lastIndexOf('{const wi=worldInit');assert.ok(a>0&&b>a,'system 2 section found');
const wsrc=rd('sim/world.js'),mover=(()=>{const i=wsrc.indexOf('function npcTick(dt){');assert.ok(i>0,'the mover is in sim/world.js');let d=0,j=wsrc.indexOf('{',i);for(;j<wsrc.length;j++){if(wsrc[j]==='{')d++;else if(wsrc[j]==='}'&&!--d)break}return wsrc.slice(i,j+1)})();
const clock={ms:0},warns=[];
const c=vm.createContext({console:{log(){},warn(...x){warns.push(x.map(String).join(' '))}},self:{},window:{},performance:{now:()=>clock.ms}});c.self=c;
vm.runInContext(rd('vendor/three.min.js'),c);vm.runInContext(rd('vendor/SkeletonUtils.js'),c);
vm.runInContext('var clamp=(v,a,b)=>Math.max(a,Math.min(b,v));var T={free:()=>true,clear:()=>true};var navFree=(x,z,fl)=>T.free(x,z,fl),navClear=(p,q,fl)=>T.clear(p,q,fl);'+
 'var NPC={},PL={x:30,y:0,z:30,fl:0,ry:0,vx:0,vz:0},FLY=[0,4.5,9,13.5],cam={position:new THREE.Vector3(0,1.6,0)};'+mover+';'+src.slice(a,b)+
 ';{const nt=npcTick;npcTick=function(dt){csNpcTick(nt,dt)}};this.X={THREE,CS,T,NPC,PL,cam,CS_STATES,CS_VMAX,csFlags,csLibMake,csPrepare,csAttach,csTick,csSpeech,csWrap,tick:dt=>npcTick(dt)};',c);
const X=c.X,THREE=X.THREE,CS=X.CS,NPC=X.NPC,PL=X.PL,T=X.T;let nOk=0;const bad=[];
const ok=(name,fn)=>{try{const r=fn();nOk++;console.log('  ok  '+name+(r?'  ['+r+']':''))}catch(e){bad.push(name);console.log('  FAIL '+name+'\n       '+String(e&&e.message||e).split('\n')[0])}};
assert.ok(src.includes('npcTick=function(dt){csNpcTick(nt,dt)}'),'the game wraps its mover with csNpcTick, as this test does');

/* the real skeleton (JSON chunk of the GLB: nodes, hierarchy, rest pose) and the real clips */
const CD=path.join(D,'assets','characters'),buf=fs.readFileSync(path.join(CD,'rbx-alex.glb')),G=JSON.parse(buf.slice(20,20+buf.readUInt32LE(12)).toString());
const joints=new Set(G.skins.flatMap(s=>s.joints)),objs=G.nodes.map((n,i)=>{const o=joints.has(i)?new THREE.Bone():new THREE.Object3D();o.name=THREE.PropertyBinding.sanitizeNodeName(n.name||'');
 if(n.translation)o.position.fromArray(n.translation);if(n.rotation)o.quaternion.fromArray(n.rotation);if(n.scale)o.scale.fromArray(n.scale);return o});
G.nodes.forEach((n,i)=>(n.children||[]).forEach(k=>objs[i].add(objs[k])));const scene=new THREE.Group();for(const i of G.scenes[G.scene||0].nodes)scene.add(objs[i]);
/* the two parts of the face as the loader makes them (skin first, lashes and hair cards second), with the model's vertex counts and target names */
const FM=G.meshes.find(m=>m.extras&&m.extras.targetNames),TN=FM.extras.targetNames,SK=new THREE.Skeleton(objs.filter(o=>o.isBone)),faceNode=objs[G.nodes.findIndex(n=>n.mesh===G.meshes.indexOf(FM))];
for(const p of FM.primitives){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(G.accessors[p.attributes.POSITION].count*3),3));
 const m=new THREE.SkinnedMesh(g,new THREE.MeshBasicMaterial());m.morphTargetDictionary={};TN.forEach((t,i)=>{m.morphTargetDictionary[t]=i});m.morphTargetInfluences=TN.map(()=>0);faceNode.add(m);m.bind(SK)}
const J=JSON.parse(rd('assets/characters/clips-f.json')),bb=fs.readFileSync(path.join(CD,'clips-f.bin'));X.csLibMake('f',J,bb.buffer.slice(bb.byteOffset,bb.byteOffset+bb.byteLength));
CS.src.alex=X.csPrepare('alex',scene);

const limb=()=>({rotation:{x:0}});
const mkNpc=(id,x,z)=>{const n={id,x,y:0,z,fl:0,ry:0,v:1.35,path:[],to:null,cb:null,face:null,look:true,turn:false,vis:true,ph:0,clip:null,m:{g:new THREE.Group(),LL:limb(),LR:limb(),AR:limb(),AL:limb(),glb:null}};NPC[id]=n;return n};
const halt=n=>{n.path=[];n.to=null;n.cb=null;n.face=null};
const go=(n,pts,v,cb,face)=>{n.path=pts.map(p=>({x:p[0],y:n.y,z:p[1],fl:n.fl}));n.to=n.path[n.path.length-1];n.v=v;n.cb=cb||null;n.face=face==null?null:face};
let seed=20261210;const rnd=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296,pick=L=>L[Math.floor(rnd()*L.length)];
const n=mkNpc('trainer',0,0),ch=X.csAttach(n,CS.cast.trainer);assert.ok(ch&&ch.v2&&ch.an,'the trainer has a system-2 character with the default animation');
const B=ch.B,v3=new THREE.Vector3(),q4=new THREE.Quaternion(),wy=o=>v3.setFromMatrixPosition(o.matrixWorld).y;
n.m.g.updateMatrixWorld(true);                                                       /* bind pose, before the first frame */
const rest={LFoot:wy(B.LFoot),RFoot:wy(B.RFoot),LToe0:wy(B.LToe0),RToe0:wy(B.RToe0),LHand:wy(B.LHand),RHand:wy(B.RHand)},restQ={};
for(const k of['Pelvis','Spine2','Head'])restQ[k]=B[k].getWorldQuaternion(new THREE.Quaternion()).invert();
const rel=k=>B[k].getWorldQuaternion(q4).multiply(restQ[k]),tilt=k=>{rel(k);v3.set(0,1,0).applyQuaternion(q4);return Math.acos(Math.max(-1,Math.min(1,v3.y)))*57.2958};
const yaw=k=>{rel(k);v3.set(0,0,1).applyQuaternion(q4);return Math.atan2(v3.x,v3.z)};
const ACT=Object.assign({},ch.an.act),STATES=Object.keys(X.CS_STATES),bones=Object.values(B),restP=bones.map(o=>o.position.clone()),restS=bones.map(o=>o.scale.clone()),eyeQ={L:B.LEye.quaternion.clone(),R:B.REye.quaternion.clone()};
const faces=[];ch.root.traverse(o=>{if(o.isSkinnedMesh&&o.morphTargetDictionary)faces.push(o)});
const frame=dt=>{clock.ms+=dt*1000;X.tick(dt);X.csTick(dt);n.m.g.updateMatrixWorld(true)};
/* what must hold in every frame, whatever the game does */
const M={fr:0,low:[9,-9],lowAt:'',lowStand:-9,pel:0,spn:0,head:0,hyaw:0,two:0,ms:0};
const check=()=>{const A=ch.an,mx=ch.mixer;M.fr++;let sum=0,act=0;for(const st of STATES){const w=mx._isActiveAction(A.act[st])?A.act[st].getEffectiveWeight():0;   /* an action that was never played is not evaluated */
  assert.ok(w>=0&&w<=1+1e-9,'weight of '+st+' = '+w);sum+=w;if(w>1e-6)act++}
 assert.ok(Math.abs(sum-1)<1e-6,'weights add up to 1 (sum '+sum.toFixed(6)+', state '+A.cur+', frame '+M.fr+')');/* two actions blend, never more; the one exception is a walk order that cuts into a running crossfade (she must not stand while the mover moves):
    then three for at most one crossfade (0.25 s), and only while she walks */
 if(act>2){assert.ok(act===3&&/^walk/.test(A.cur),'at most two actions blend, three only when a walk order cut into a crossfade ('+act+', state '+A.cur+')');M.three3=(M.three3||0)+1;M.threeN=(M.threeN||0)+1;assert.ok(M.three3<=62,'three actions blend for one crossfade at most (0.25 s; '+M.three3+' frames in a row)')}else M.three3=0;
 if(act===2)M.two++;
 assert.ok(mx._bindings.length>=mx._nActiveBindings,'bindings complete ('+mx._bindings.length+' of '+mx._nActiveBindings+' active)');
 assert.equal(mx._actions.length,STATES.length,'no action was added or removed');
 for(let i=0;i<bones.length;i++){const o=bones[i],q=o.quaternion;assert.ok(Number.isFinite(q.x+q.y+q.z+q.w+o.position.x+o.position.y+o.position.z),'bone '+o.name+' finite');assert.ok(Math.abs(q.x*q.x+q.y*q.y+q.z*q.z+q.w*q.w-1)<1e-3,'bone '+o.name+' rotation normalised');
  if(o.name!=='Pelvis')assert.ok(o.position.distanceTo(restP[i])<1e-6,'bone '+o.name+' keeps its place in the skeleton (proportions)');assert.ok(o.scale.distanceTo(restS[i])<1e-9,'bone '+o.name+' is not scaled')}
 if(!CS.f.eyes)assert.ok(B.LEye.quaternion.angleTo(eyeQ.L)<1e-6&&B.REye.quaternion.angleTo(eyeQ.R)<1e-6,'the eyes rest in the head');
 if(!CS.f.face)for(const f of faces)for(let i=0;i<f.morphTargetInfluences.length;i++)assert.equal(f.morphTargetInfluences[i],0,'no face morph target is driven ('+TN[i]+')');
 const low=Math.min(wy(B.LFoot)-rest.LFoot,wy(B.RFoot)-rest.RFoot,wy(B.LToe0)-rest.LToe0,wy(B.RToe0)-rest.RToe0)-n.y;const at=()=>STATES.filter(st=>mx._isActiveAction(A.act[st])&&A.act[st].getEffectiveWeight()>1e-6).map(st=>st+':'+A.act[st].getEffectiveWeight().toFixed(2)+'@'+A.act[st].time.toFixed(2)).join('+');
 if(low<M.low[0]){M.low[0]=low;M.lowAt=at()}if(low>M.low[1]){M.low[1]=low;M.highAt=at()}
 if((A.cur==='idle'||A.cur==='talk'||A.cur==='listen')&&act===1&&Math.abs(low)>M.lowStand){M.lowStand=Math.abs(low);M.standAt=at()}
 M.pel=Math.max(M.pel,tilt('Pelvis'));M.spn=Math.max(M.spn,tilt('Spine2'));M.head=Math.max(M.head,tilt('Head'));{const hy=Math.abs(X.csWrap(yaw('Head')-ch.vry)),on=c0=>STATES.some(st=>st.slice(0,2)===c0&&mx._isActiveAction(A.act[st])&&A.act[st].getEffectiveWeight()>1e-6);if(on('po'))M.hyawPt=Math.max(M.hyawPt||0,hy);else if(on('tu'))M.hyawTn=Math.max(M.hyawTn||0,hy);else M.hyaw=Math.max(M.hyaw,hy)}
 assert.ok(!CS.terr&&!CS.lerr&&!ch.errN,'no exception in the tick ('+(CS.terr||CS.lerr||'')+')')};
const run=(sec,dt,each)=>{for(let t=0;t<sec-1e-9;t+=dt){if(each)each(t);frame(dt);check()}};
const sameActions=()=>{for(const st of STATES)assert.equal(ch.an.act[st],ACT[st],'the action of '+st+' is the one made at the start')};

ok('nothing is uncached (three r128 loses the shared bindings of the other actions)',()=>{
 const code=src.replace(/\/\*[\s\S]*?\*\//g,'');assert.ok(!/uncache(Action|Clip|Root)\s*\(/.test(code),'no uncacheAction / uncacheClip / uncacheRoot call in sim/chars.js');
 /* the trap itself, on a bare mixer: two actions on one bone, one of them uncached */
 const o=new THREE.Object3D(),bn=new THREE.Bone();bn.name='b';o.add(bn);const mx=new THREE.AnimationMixer(o),mk=nm=>new THREE.AnimationClip(nm,1,[new THREE.QuaternionKeyframeTrack('b.quaternion',[0,1],[0,0,0,1,0,0,0,1])]);
 const a1=mx.clipAction(mk('a')),a2=mx.clipAction(mk('b'));a1.play();a2.play();mx.update(.1);a2.stop();mx.uncacheAction(a2.getClip());let lost=mx._bindings.length<mx._nActiveBindings;try{mx.update(.1)}catch(e){lost=true}
 return 'three r'+THREE.REVISION+(lost?': the trap is there':': the trap is gone in this three version')});

ok('default: the small set; planner, leg IK, arm aim, gesture clips, eye tracking and face morphs only with ?cs=',()=>{
 const OFF={plan:false,ik:false,aim:false,gest:false,eyes:false,face:false};assert.deepEqual(Object.assign({},CS.f),OFF);
 X.csFlags('?perf=1&cs=full');assert.ok(CS.f.plan&&CS.f.ik&&CS.f.aim&&CS.f.gest&&CS.f.eyes&&CS.f.face);X.csFlags('?cs=ik');assert.ok(CS.f.plan&&CS.f.ik&&!CS.f.aim&&!CS.f.gest&&!CS.f.face,'IK needs the planner');
 X.csFlags('?cs=face,eyes');assert.ok(CS.f.face&&CS.f.eyes&&!CS.f.plan,'face and eyes work with the default animation');
 X.csFlags('?cs=plan');assert.ok(CS.f.plan&&!CS.f.ik);X.csFlags('?cs=none');assert.deepEqual(Object.assign({},CS.f),OFF);X.csFlags('?x=1');assert.ok(!CS.f.plan,'no flag: nothing changes')});

ok('one action per state, made with the character; a subtle idle',()=>{assert.equal(X.CS_STATES.idle[0],'idle_breathe');assert.deepEqual(STATES,['idle','walk_slow','walk','walk_fast','talk','listen','point_l','point_r','turn_l60','turn_l90','turn_l120','turn_l180','turn_r60','turn_r90','turn_r120','turn_r180']);
 assert.equal(ch.mixer._actions.length,STATES.length);for(const st of STATES)assert.ok(ACT[st],st);assert.equal(ch.an.cur,'idle');run(.5,1/60);
 for(const st of STATES){const id=X.CS_STATES[st][0];assert.ok(!/docs_idle|idle_3|idle_look|idle_wait|talk_3|talk_left|talk_right|listen_2|jog/.test(id),id+' is not in the default set')}});

ok('walk is shown exactly while she moves, at her real speed; a run order becomes a brisk walk',()=>{const out=[];
 for(const v of[.8,1.35,1.6,2.95]){halt(n);n.x=0;n.z=0;n.ry=0;run(.6,1/60);let arrived=0;go(n,[[0,7]],v,()=>arrived++);let seen=null,maxV=0,ts=0,lastZ=n.z;
  run(7/Math.min(v,X.CS_VMAX)-.4,1/60,t=>{if(t>.7){const st=ch.an.cur;assert.ok(/^walk/.test(st),'state '+st+' while walking at '+v);seen=st;ts=ch.an.act[st].getEffectiveTimeScale()}maxV=Math.max(maxV,(n.z-lastZ)*60);lastZ=n.z});
  const ve=Math.min(v,X.CS_VMAX),sp=J.clips[seen].speed*ch.K.rs*ch.s;assert.ok(maxV<=X.CS_VMAX+1e-6,'never faster than '+X.CS_VMAX+' m/s ('+maxV.toFixed(2)+')');
  assert.ok(Math.abs(ts*sp-ve)<.05*ve,'cycle speed '+(ts*sp).toFixed(2)+' m/s = her speed '+ve.toFixed(2)+' m/s');assert.ok(ts>=.6&&ts<=1.3,'cycle rate '+ts.toFixed(2)+' inside 0.6..1.3');
  run(1,1/60);assert.equal(arrived,1,'arrival callback once');assert.ok(Math.abs(n.z-7)<1e-9&&Math.abs(n.x)<1e-9,'on the last waypoint');assert.equal(ch.an.cur,'idle','idle after arrival');out.push(v+'->'+seen+' x'+ts.toFixed(2))}
 return out.join(', ')});

ok('as recorded in the real game (take p1): a walk order right after a change of state starts the walk at once; she turns on the spot only once she stands; also at 12 frames a second',()=>{const out=[],mx=ch.mixer,rp=new THREE.Vector3();
 for(const dt of[1/60,1/12]){halt(n);n.x=0;n.z=0;n.ry=0;ch.sm=null;ch.pose=null;run(1.5,1/60);
  ch.pose='listen';run(2*dt,dt);assert.ok(ch.an.fade>0,'a crossfade is running when the order comes');ch.pose=null;go(n,[[0,4]],1.35,null,2.1);
  let prev=null,slide=0,first=null,glide=0,early=0,turned=false,py=ch.vry,t0=-1;
  run(4/1.35+4.5,dt,t=>{const A=ch.an,S=ch.sm;rp.setFromMatrixPosition(ch.root.matrixWorld);const z=rp.z,walking=/^walk/.test(A.cur),turning=/^turn/.test(A.cur);
   if(t>0&&first==null&&n.path.length)first=A.cur;
   if(prev!=null&&t<1.2){const vb=(z-prev)/dt;let vs=0;for(const g of['walk_slow','walk','walk_fast']){const a=A.act[g];if(mx._isActiveAction(a))vs+=a.getEffectiveWeight()*a.getEffectiveTimeScale()*J.clips[g].speed*ch.K.rs*ch.s}slide+=Math.abs(vb-vs)*dt;if(process.env.DBG&&dt>.05)console.log(t.toFixed(2),A.cur,'vb',vb.toFixed(2),'vs',vs.toFixed(2),'Sv',S?S.v.toFixed(2):'-','w',A.act.walk.getEffectiveWeight().toFixed(2),'ts',A.act.walk.getEffectiveTimeScale().toFixed(2),'nz',n.z.toFixed(2),'z',z.toFixed(2))}
   if(turning){turned=true;if(S&&S.v>=.05)early++}
   else if(!n.path.length&&!walking&&Math.abs(X.csWrap?X.csWrap(n.ry-py):n.ry-py)>.7)glide=Math.max(glide,Math.abs(ch.vry-py));   /* a large change of heading is pending and no turn plays: the body must not rotate */
   py=ch.vry;prev=z});
  assert.ok(/^walk/.test(first),'walking from the first frame of the order, not after the running crossfade ('+first+')');
  assert.ok(slide<.03,'foot slide while starting '+(slide*100).toFixed(1)+' cm at '+Math.round(1/dt)+' fps');
  assert.ok(turned,'she turns on the spot to the heading asked for on arrival');assert.equal(early,0,'the turn starts only once she stands ('+early+' frames of a turn while still moving)');
  assert.ok(glide<.02,'no gliding rotation while the turn waits ('+(glide*57.3).toFixed(1)+' deg in one frame)');
  assert.ok(Math.abs(Math.atan2(Math.sin(ch.vry-2.1),Math.cos(ch.vry-2.1)))<.05,'ends on the heading asked for ('+ch.vry.toFixed(2)+')');assert.equal(ch.an.cur,'idle');
  out.push(Math.round(1/dt)+' fps: start slide '+(slide*100).toFixed(1)+' cm')}
 return out.join('; ')});
/* Real-browser take p2 (2026-12-10): she glided for 0.8 s in a frozen standing pose before the stride began. Cause: three's fade
   bookkeeping. A walk order in the one frame in which the mixer had just switched the fading walk action off found it disabled;
   its weight stayed 0 and so did everybody else's. Not found before because it needs uneven frame times. This sweep gives the
   order at EVERY frame offset after every kind of change, at even and uneven frame times. */
ok('a walk order at any moment of any change of state: the blend adds up to 1 in every frame and the stride is fully there one crossfade later',()=>{
 const sum=()=>{const M=ch.mixer;let s=0;for(let q=0;q<M._nActiveActions;q++)s+=M._actions[q].getEffectiveWeight();return s},end=()=>X.csSpeech({npc:'trainer',phase:'end'});
 const before={stop:()=>{go(n,[[n.x,n.z+2]],1.35);let g=0;while(n.path.length&&g++<600)frame(1/30)},turn:()=>{n.ry=2.2},talk:()=>X.csSpeech({npc:'trainer',phase:'start',seconds:2}),
  quiet:()=>{X.csSpeech({npc:'trainer',phase:'start',seconds:2});run(.6,1/60);end()},point:()=>{ch.aim={x:n.x+2,y:1.1,z:n.z+1}}};
 const DT=[[1/60],[1/12],[.1,.02],[.1,.1,.017],[.033,.1,.008]];let cases=0,late=0,off=0,worst='';
 for(const name in before)for(const dts of DT)for(let k=0;k<=32;k++){halt(n);n.x=0;n.z=0;n.ry=0;ch.aim=null;end();ch.sm=null;run(1.2,1/60);
  before[name]();let i=k%dts.length;const dt=()=>dts[i++%dts.length],at=name+' +'+k+' frames at '+dts.map(d=>Math.round(d*1000)).join('/')+' ms';
  for(let f=0;f<k;f++){frame(dt());const e=Math.abs(sum()-1);if(e>off){off=e;worst=at+' (before the order)'}}
  go(n,[[n.x+1,n.z+7]],1.35);let t=0,full=-1;for(let f=0;f<30;f++){const d=dt();frame(d);t+=d;const A=ch.an,e=Math.abs(sum()-1);if(e>off){off=e;worst=at+', frame '+f+' after the order'}
   if(full<0&&A.cur.charCodeAt(0)===119&&A.act[A.cur].enabled&&A.act[A.cur].getEffectiveWeight()>.999)full=t-d}
  if(full<0||full>.25+.001){late++;if(!worst)worst=at+': stride at full weight after '+(full<0?'never':full.toFixed(2)+' s')}cases++}
 ch.aim=null;end();halt(n);
 assert.ok(off<.01,'the weights of the playing actions add up to 1 (off by '+off.toFixed(2)+' in: '+worst+')');assert.equal(late,0,late+' of '+cases+' orders: the stride is not at full weight 0.25 s later ('+worst+')');
 assert.equal(ch.errN||0,0,'no exception');return cases+' orders, weights off by at most '+off.toFixed(4)});

ok('start and stop: the body eases into the walk and onto the spot, the feet do not slide while the poses blend',()=>{const out=[],mx=ch.mixer,rp=new THREE.Vector3();
 for(const v of[.8,1.35,1.6]){halt(n);n.x=0;n.z=0;n.ry=0;run(1,1/60);let arrived=0,prev=null,slide=[0,0],vmax=0,acc=0,pv=0,lag=0;go(n,[[0,6]],v,()=>arrived++);
  run(6/v+1.6,1/60,t=>{});   /* dry run for the duration, then measured */
  halt(n);n.x=0;n.z=0;n.ry=0;ch.sm=null;run(1,1/60);arrived=0;go(n,[[0,6]],v,()=>arrived++);const T=6/v;
  run(T+1.6,1/60,t=>{rp.setFromMatrixPosition(ch.root.matrixWorld);const z=rp.z;if(prev!=null){const vb=(z-prev)*60;let vs=0;for(const g of['walk_slow','walk','walk_fast']){const a=ch.an.act[g];if(mx._isActiveAction(a))vs+=a.getEffectiveWeight()*a.getEffectiveTimeScale()*J.clips[g].speed*ch.K.rs*ch.s}
    const k=t<T/2?0:1;slide[k]+=Math.abs(vb-vs)/60;vmax=Math.max(vmax,vb);acc=Math.max(acc,Math.abs(vb-pv)*60);pv=vb;lag=Math.max(lag,n.z-z);assert.ok(vb>-1e-6,'never backwards')}prev=z});
  rp.setFromMatrixPosition(ch.root.matrixWorld);assert.equal(arrived,1);assert.ok(Math.abs(rp.z-6)<.005&&Math.abs(rp.x)<.005,'what is shown ends on the mover\'s spot ('+(rp.z-6).toFixed(3)+' m)');assert.equal(ch.an.cur,'idle');
  assert.ok(vmax<=v*1.02,'shown speed never above the mover\'s ('+vmax.toFixed(2)+' of '+v+')');assert.ok(acc<v/.15*1.3,'no jump of speed ('+acc.toFixed(1)+' m/s2)');assert.ok(lag<v*.15+.03,'never more than a step behind the mover ('+lag.toFixed(2)+' m)');
  assert.ok(slide[0]<.05&&slide[1]<.05,'foot slide while starting '+(slide[0]*100).toFixed(1)+' cm, while stopping '+(slide[1]*100).toFixed(1)+' cm at '+v+' m/s');out.push(v+': '+(slide[0]*100).toFixed(1)+'/'+(slide[1]*100).toFixed(1)+' cm, lag '+(lag*100).toFixed(0)+' cm')}
 return out.join('; ')});

ok('600 changes between idle, walk, talk and listen: one crossfade at a time, weights add up to 1',()=>{const n0=ch.an.n;halt(n);n.x=0;n.z=0;
 for(let i=0;i<600;i++){const r=rnd();
  if(r<.4)go(n,[[rnd()*10-5,rnd()*10-5],[rnd()*10-5,rnd()*10-5]],pick([.8,1.35,1.6,2.95]),null,rnd()<.5?rnd()*6-3:null);
  else if(r<.55)halt(n);
  else if(r<.75)X.csSpeech({npc:'trainer',phase:'start',seconds:.5+rnd()*5});
  else if(r<.85)X.csSpeech({npc:'trainer',phase:'end'});
  else ch.pose=ch.pose?null:'listen';
  run(.05+rnd()*1.4,1/60)}
 X.csSpeech({npc:'trainer',phase:'end'});ch.pose=null;halt(n);run(1,1/60);assert.equal(ch.an.cur,'idle');assert.ok(Math.abs(ACT.idle.getEffectiveWeight()-1)<1e-9,'idle alone at the end');sameActions();
 const k=ch.an.n-n0;assert.ok(k>120,'the script really changed state ('+k+' crossfades)');return k+' crossfades'});

ok('a change of mind in every frame (interrupted animations): no pop, no stuck blend',()=>{halt(n);n.x=0;n.z=0;const n0=ch.an.n,t0=M.fr;
 run(30,1/60,t=>{const k=Math.floor(t*60)%4;if(k===0)go(n,[[n.x+3,n.z]],1.35);else if(k===1)halt(n);else if(k===2)X.csSpeech({npc:'trainer',phase:'start',seconds:2});else X.csSpeech({npc:'trainer',phase:'end'})});
 run(20,1/60,t=>{const k=Math.floor(t*20)%3;if(k===0)go(n,[[n.x,n.z+3]],1.6);else if(k===1){halt(n);X.csSpeech({npc:'trainer',phase:'start',seconds:2})}else X.csSpeech({npc:'trainer',phase:'end'})});
 const k=ch.an.n-n0;assert.ok(k<=50/.25+2,'never more than one crossfade per 0.25 s ('+k+' in 50 s)');assert.ok(k>40,'crossfades happened ('+k+')');
 halt(n);X.csSpeech({npc:'trainer',phase:'end'});run(.6,1/60);assert.equal(ch.an.cur,'idle','settles within 0.6 s');assert.ok(Math.abs(ACT.idle.getEffectiveWeight()-1)<1e-9);sameActions();return k+' crossfades in '+(M.fr-t0)+' frames'});

ok('head: turns to the trainee within its limit, rests while she walks',()=>{halt(n);n.x=0;n.z=0;n.ry=0;n.look=false;ch.look='player';PL.vx=PL.vz=0;const out=[];
 for(const [x,z] of[[0,2.5],[2,2],[2.5,0],[-2.5,.3],[1.5,-2],[0,-2.5]]){PL.x=x;PL.z=z;X.cam.position.set(x,1.6,z);run(3,1/60);const hy=X.csWrap(yaw('Head')-ch.vry),want=Math.atan2(x,z);
  assert.ok(Math.abs(hy)<=.68,'head '+(hy*57.3).toFixed(0)+' deg from the body, limit 34 (+ what the clip itself does)');if(Math.abs(want)>2.2)assert.ok(Math.abs(hy)<.1,'a trainee behind her: the head rests ('+(hy*57.3).toFixed(0)+' deg), the body turns');
  if(Math.abs(want)<.5)assert.ok(Math.abs(hy-want)<.12,'looks at a trainee in front of her ('+(hy*57.3).toFixed(0)+' for '+(want*57.3).toFixed(0)+' deg)');
  else if(Math.abs(want)<2)assert.ok(hy*want>0&&Math.abs(hy)>.3,'turns the head to his side ('+(hy*57.3).toFixed(0)+' for '+(want*57.3).toFixed(0)+' deg)');
  out.push((want*57.3).toFixed(0)+':'+(hy*57.3).toFixed(0))}
 PL.x=3;PL.z=3;X.cam.position.set(3,1.6,3);go(n,[[0,8]],1.35);let mx=0;run(5,1/60,t=>{if(t>1.2)mx=Math.max(mx,Math.abs(ch.gz.y))});assert.ok(mx<.02,'no head turn added while walking ('+mx.toFixed(3)+' rad)');
 halt(n);ch.look=null;n.look=true;PL.x=30;PL.z=30;run(1,1/60);return 'target:head deg '+out.join(' ')});

ok('turn on the spot: a captured turn for a heading change over 40 deg, the body turns as far as the feet step; a small change needs no step',()=>{
 const out=[],toe={L:B.LToe0,R:B.RToe0},ank={L:B.LFoot,R:B.RFoot},wp=o=>v3.setFromMatrixPosition(o.matrixWorld).clone();halt(n);n.look=false;ch.look=null;PL.x=30;PL.z=30;PL.vx=PL.vz=0;
 const still=()=>{halt(n);n.x=0;n.z=0;n.ry=0;n.turn=false;ch.vry=0;ch.sm.tn=null;ch.sm.tnT=0;run(.8,1/60);assert.equal(ch.an.cur,'idle')};
 for(const [deg,exp] of[[60,'turn_l60'],[-60,'turn_r60'],[90,'turn_l90'],[-90,'turn_r90'],[120,'turn_l120'],[-120,'turn_r120'],[179,'turn_l180'],[-179,'turn_r180'],[48,'turn_l60'],[-100,'turn_r90'],[140,'turn_l120']]){still();
  const tg=deg/57.2958,C=J.clips[exp];n.ry=tg;let seen=null,done=-1,last=0,back=0,rate=0,slide=0;const pl={L:null,R:null},cur={L:[0,0],R:[0,0]},end=sd=>{if(pl[sd]){slide=Math.max(slide,Math.min(cur[sd][0],cur[sd][1]));pl[sd]=null;cur[sd]=[0,0]}};
  run(4.5,1/60,t=>{const A=ch.an,st=A.cur,v=X.csWrap(ch.vry);if(/^turn/.test(st)){seen=seen||st;assert.equal(st,seen,'one turn clip per turn')}
   const d=X.csWrap(v-last);if(d*Math.sign(tg)<-1e-9)back=Math.max(back,Math.abs(d));rate=Math.max(rate,Math.abs(d)*60);last=v;
   if(done<0&&seen&&st==='idle'&&A.fade<=0)done=t;
   if(st===seen&&A.fade<=0){const fr=A.act[st].time*C.fps;for(const sd of['L','R']){const on=C.fc[sd].some(([a,b])=>fr>=a+2&&fr<=b-2);if(on){const p=wp(toe[sd]),q=wp(ank[sd]);if(pl[sd]){cur[sd][0]=Math.max(cur[sd][0],Math.hypot(p.x-pl[sd][0].x,p.z-pl[sd][0].z));cur[sd][1]=Math.max(cur[sd][1],Math.hypot(q.x-pl[sd][1].x,q.z-pl[sd][1].z))}else pl[sd]=[p,q]}else end(sd)}}else{end('L');end('R')}});end('L');end('R');
  assert.equal(seen,exp,deg+' deg is shown by '+exp+' (seen '+seen+')');assert.ok(back<1e-6,'the body never turns back during the turn ('+back.toFixed(4)+' rad)');assert.ok(rate<5.5,'turn rate '+rate.toFixed(1)+' rad/s is a person\'s');
  assert.ok(done>0&&done<3.6,'the turn ends and she stands again ('+done.toFixed(2)+' s)');assert.ok(Math.abs(X.csWrap(ch.vry-tg))<.02,'she faces where the game wants ('+(X.csWrap(ch.vry-tg)*57.3).toFixed(1)+' deg off)');
  const exact=Math.abs(Math.abs(deg)-Math.abs(C.yaw))<3;assert.ok(slide<(exact?.055:.07),'a planted foot stays where it is: '+(slide*100).toFixed(1)+' cm at '+deg+' deg');out.push(deg+':'+done.toFixed(1)+'s/'+(slide*100).toFixed(0)+'cm')}
 /* a small change: no step, followed within half a second */
 still();n.ry=.5;let tn=false;run(.5,1/60,()=>{if(/^turn/.test(ch.an.cur)||ch.sm.tn)tn=true});assert.ok(!tn,'29 deg: no turn clip');assert.ok(Math.abs(ch.vry-.5)<.01,'29 deg followed in half a second');
 /* a walk order ends the turn at once; she arrives and stands */
 still();n.ry=2.1;run(.6,1/60);assert.ok(/^turn/.test(ch.an.cur),'turning');let arr=0;go(n,[[0,3]],1.35,()=>arr++);run(.5,1/60);assert.ok(/^walk/.test(ch.an.cur)&&!ch.sm.tn,'walking, the turn is over');run(3,1/60);assert.equal(arr,1);assert.equal(ch.an.cur,'idle');
 /* the trainee stands far to her side: the mover eases her heading to him, she shows one captured turn and ends facing him */
 still();n.look=true;PL.x=3;PL.z=-.6;X.cam.position.set(3,1.6,-.6);let k=0,pv=null;run(5,1/60,()=>{const st=ch.an.cur;if(/^turn/.test(st)&&st!==pv)k++;pv=st});const off=X.csWrap(Math.atan2(PL.x,PL.z)-ch.vry);
 assert.equal(k,1,'one turn ('+k+')');assert.ok(Math.abs(off)<.36,'faces the trainee within the mover\'s 0.3 rad ('+(off*57.3).toFixed(0)+' deg off)');assert.equal(ch.an.cur,'idle');
 n.look=true;PL.x=30;PL.z=30;sameActions();return out.join(' ')});

ok('point: one gesture per request, to the side the thing is on, arm out at chest height with the index finger (not a wave); a walk order interrupts it',()=>{halt(n);n.x=0;n.z=0;n.ry=0;PL.x=30;PL.z=30;run(1.5,1/60);
 const idleY={LHand:wy(B.LHand),RHand:wy(B.RHand)},hand=k=>wy(B[k])-idleY[k];   /* rise from where the hand hangs in idle */
 ch.aim={x:2,y:1.1,z:1};let up=0;run(1.2,1/60,()=>{up=Math.max(up,hand('LHand'))});assert.equal(ch.an.cur,'point_l','target on her left: left hand');assert.ok(up>.3,'the left hand rises from where it hung ('+up.toFixed(2)+' m)');
 {const P=k=>new THREE.Vector3().setFromMatrixPosition(B[k].matrixWorld),h=P('LHand'),u=P('LUpperArm'),hd=P('Head'),reach=Math.hypot(h.x-u.x,h.z-u.z),bear=Math.atan2(h.x-u.x,h.z-u.z);
  assert.ok(h.y<u.y+.03&&h.y>u.y-.25,'the hand is at chest to shoulder height, never above the shoulder (hand '+h.y.toFixed(2)+' m, shoulder '+u.y.toFixed(2)+' m, head '+hd.y.toFixed(2)+' m)');assert.ok(reach>.42,'the arm is extended ('+reach.toFixed(2)+' m from the shoulder)');
  assert.ok(bear>.5&&bear<1.3,'the arm goes out to her left and forward ('+(bear*57.3).toFixed(0)+' deg)');
  const bend=k=>2*Math.acos(Math.min(1,Math.abs(B[k].quaternion.w)));assert.ok(bend('LFinger11')<.4&&bend('LFinger21')>.9&&bend('LFinger31')>.9,'index finger out, the others closed (index '+(bend('LFinger11')*57.3).toFixed(0)+' deg, middle '+(bend('LFinger21')*57.3).toFixed(0)+' deg)');
  run(.4,1/60);const h2=P('LHand');assert.ok(h2.distanceTo(h)<.02,'the gesture is held still ('+(h2.distanceTo(h)*100).toFixed(1)+' cm in 0.4 s)');up=Math.max(up,hand('LHand'))}
 run(4.5,1/60);assert.equal(ch.an.cur,'idle','back to idle when the gesture has played');const n1=ch.an.n;run(6,1/60);assert.equal(ch.an.n,n1,'the same request is not gestured twice');
 ch.aim=null;run(.2,1/60);ch.aim={x:-2,y:1.1,z:1};let upR=0;run(1.6,1/60,()=>{upR=Math.max(upR,hand('RHand'))});assert.equal(ch.an.cur,'point_r','target on her right: right hand');assert.ok(upR>.3,'the right hand rises from where it hung ('+upR.toFixed(2)+' m)');
 go(n,[[0,4]],1.35);run(.6,1/60);assert.ok(/^walk/.test(ch.an.cur),'a walk order interrupts the gesture ('+ch.an.cur+')');run(4,1/60);ch.aim=null;run(4,1/60);
 ch.aim={x:n.x+.2,y:1.1,z:n.z+3};const n2=ch.an.n;run(2,1/60);assert.equal(ch.an.n,n2,'a thing straight ahead is not gestured at with a side gesture');ch.aim=null;run(.3,1/60);return 'hand up L '+up.toFixed(2)+' m, R '+upR.toFixed(2)+' m'});

ok('recovery: not finite, below the floor, outside the walkable area, stuck on the way',()=>{halt(n);n.x=1;n.z=1;n.y=0;PL.x=30;PL.z=30;run(.5,1/60);const r0=CS.rc.n;
 n.x=NaN;frame(1/60);assert.ok(Number.isFinite(n.x)&&Math.abs(n.x-1)<1e-6,'a position that is not a number: back on the last valid place');assert.equal(CS.rc.n,r0+1);assert.equal(CS.rc.last.why,'no valid position');run(.3,1/60);
 n.y=-3;frame(1/60);assert.equal(n.y,0,'below the floor: on the floor');assert.equal(CS.rc.last.why,'below the floor');run(.3,1/60);
 T.free=(x,z)=>Math.hypot(x-1,z-1)>.8;run(1.9,1/60);assert.equal(CS.rc.n,r0+2,'not before 2 s');run(.3,1/60);assert.equal(CS.rc.n,r0+3);assert.equal(CS.rc.last.why,'outside the walkable area');
 const d=Math.hypot(n.x-1,n.z-1);assert.ok(d>.8&&d<1.26,'the nearest place she can stand on ('+d.toFixed(2)+' m away)');assert.ok(T.free(n.x,n.z));
 n.x=1;n.z=1;run(3,1/60);assert.equal(CS.rc.n,r0+3,'a place she is put on again is meant (staged): left alone');assert.ok(Math.abs(n.x-1)<1e-9);T.free=()=>true;
 let cb=0;go(n,[[1,5],[4,5]],0,()=>cb++);run(1.9,1/60);assert.equal(CS.rc.n,r0+3);assert.equal(cb,0);run(.3,1/60);assert.equal(CS.rc.n,r0+4);assert.equal(CS.rc.last.why,'stuck on the way');
 assert.ok(Math.abs(n.x-4)<1e-9&&Math.abs(n.z-5)<1e-9,'at the end of the route');assert.equal(cb,1,'the arrival callback runs once: the game never waits for her');assert.equal(n.path.length,0);
 run(3,1/60);assert.equal(CS.rc.n,r0+4,'no further recovery');assert.equal(ch.an.cur,'idle');CS.rc.n=r0;return '4 cases'});

ok('the trainer steps out of the trainee\'s way, faces him again and is not in his line',()=>{const y0=CS.yn;halt(n);n.x=0;n.z=0;n.ry=Math.PI;PL.x=0;PL.z=-6;PL.vx=0;PL.vz=0;run(1.6,1/60);
 /* he walks straight at her at 3 m/s and through the place she stood on */
 let walked=false,minD=9;run(4,1/60,()=>{if(PL.z<6){PL.vz=3;PL.z+=3/60}else PL.vz=0;if(/^walk/.test(ch.an.cur))walked=true;minD=Math.min(minD,Math.hypot(PL.x-n.x,PL.z-n.z))});
 assert.equal(CS.yn,y0+1,'one step aside');assert.ok(Math.abs(n.x)>.95,'she is '+Math.abs(n.x).toFixed(2)+' m off his line');assert.ok(minD>.75,'never closer than '+minD.toFixed(2)+' m while he passes');
 assert.ok(walked,'the step is shown as walking');assert.equal(ch.an.cur,'idle');assert.equal(n.path.length,0,'no walk order was used');
 assert.ok(Math.abs(X.csWrap(Math.atan2(PL.x-n.x,PL.z-n.z)-n.ry))<.5,'she faces him again');
 /* he stands inside her */
 halt(n);n.x=2;n.z=2;PL.x=2.1;PL.z=2;PL.vx=PL.vz=0;run(2.5,1/60);assert.equal(CS.yn,y0+2);assert.ok(Math.hypot(n.x-PL.x,n.z-PL.z)>1.05,'away from him ('+Math.hypot(n.x-PL.x,n.z-PL.z).toFixed(2)+' m)');
 /* standing near her, or walking past, is no reason */
 halt(n);n.x=0;n.z=0;PL.x=0;PL.z=-1.5;run(3,1/60);PL.x=1.5;PL.z=-6;run(4,1/60,()=>{if(PL.z<6){PL.vz=3;PL.z+=3/60}else PL.vz=0});assert.equal(CS.yn,y0+2,'no step when he stands 1.5 m away or passes 1.5 m beside her');
 /* a wall on the nearer side: the other side; no free place at all: she stays, without an error */
 halt(n);n.x=.2;n.z=0;PL.x=0;PL.z=-6;PL.vx=0;run(1.5,1/60);T.free=(x)=>x<.6;run(4,1/60,()=>{if(PL.z<6){PL.vz=3;PL.z+=3/60}else PL.vz=0});assert.equal(CS.yn,y0+3);assert.ok(n.x<-.9,'the free side ('+n.x.toFixed(2)+')');
 halt(n);n.x=0;n.z=0;PL.z=-6;run(1.5,1/60);T.free=(x,z)=>Math.hypot(x,z)<.05;const r0=CS.rc.n;run(1.2,1/60,()=>{if(PL.z<-0.8){PL.vz=3;PL.z+=3/60}else PL.vz=0});assert.equal(CS.yn,y0+3,'nowhere to go: she stays');assert.equal(CS.rc.n,r0);
 T.free=()=>true;PL.vx=PL.vz=0;PL.x=30;PL.z=30;run(1.5,1/60);return 'closest '+minD.toFixed(2)+' m'});

ok('10 minutes of gameplay with uneven frame times: actions kept, nothing recovered, feet on the floor, body upright',()=>{halt(n);n.x=0;n.z=0;n.ry=0;n.y=0;PL.x=3;PL.z=3;const f0=M.fr,r0=CS.rc.n,keys=Object.keys(ch.L.clips).length;
 Object.assign(M,{low:[9,-9],lowStand:-9,pel:0,spn:0,head:0,hyaw:0,hyawPt:0,hyawTn:0,ms:0});let t=0,next=0,cbs=0,pt=[3,3];const DT=[1/60,1/60,1/60,1/60,1/60,1/60,1/30,1/30,1/144,1/20,.1,.3,0];
 while(t<600){if(t>=next){next=t+.2+rnd()*5;const r=rnd();
   if(r<.4){const k=1+Math.floor(rnd()*3),pts=[];for(let i=0;i<k;i++)pts.push([rnd()*14-7,rnd()*14-7]);go(n,pts,pick([.8,1.35,1.6,2.95]),()=>cbs++,rnd()<.5?rnd()*6-3:null)}
   else if(r<.5)halt(n);
   else if(r<.68)X.csSpeech({npc:'trainer',phase:'start',seconds:1+rnd()*6});
   else if(r<.73)X.csSpeech({npc:'trainer',phase:'end'});
   else if(r<.82)ch.pose=ch.pose?null:'listen';
   else if(r<.92)ch.aim=ch.aim?null:{x:n.x+rnd()*5-2.5,y:1.1,z:n.z+rnd()*5-2.5};
   else if(r<.96){halt(n);n.x=rnd()*10-5;n.z=rnd()*10-5;n.ry=rnd()*6-3}               /* put somewhere else (scene change) */
   else{n.look=!n.look;ch.look=ch.look?null:'player'}
   pt=[rnd()*14-7,rnd()*14-7]}
  const dt=rnd()<.9?1/60:pick(DT);                                                    /* the trainee walks about as well, sometimes at her */
  const dx=pt[0]-PL.x,dz=pt[1]-PL.z,d=Math.hypot(dx,dz);if(d>.1){PL.vx=dx/d*3;PL.vz=dz/d*3;PL.x+=PL.vx*dt;PL.z+=PL.vz*dt}else PL.vx=PL.vz=0;X.cam.position.set(PL.x,1.6,PL.z);
  const h=process.hrtime.bigint();frame(dt);M.ms+=Number(process.hrtime.bigint()-h)/1e6;check();t+=dt}
 sameActions();assert.equal(Object.keys(ch.L.clips).length,keys,'no clip was built while playing');assert.equal(CS.rc.n,r0,'no recovery was needed');assert.equal(CS.inst.length,1,'one character, made once');assert.equal(ch.face,faces[0],'the skin part of the face is the driven one');assert.equal(faces[1].morphTargetInfluences,faces[0].morphTargetInfluences,'the lash part shares its influences');
 assert.ok(M.low[0]>-.02,'no foot below the floor (lowest '+(M.low[0]*100).toFixed(1)+' cm in '+M.lowAt+')');assert.ok(M.low[1]<.035,'a foot is on the floor in every frame (highest '+(M.low[1]*100).toFixed(1)+' cm in '+M.highAt+')');
 assert.ok(M.lowStand<.02,'standing: on the floor within 2 cm ('+(M.lowStand*100).toFixed(1)+' cm in '+M.standAt+')');
 assert.ok(M.pel<16,'pelvis upright (max '+M.pel.toFixed(0)+' deg)');assert.ok(M.spn<30,'spine upright (max '+M.spn.toFixed(0)+' deg)');assert.ok(M.head<40,'head upright (max '+M.head.toFixed(0)+' deg)');
 assert.ok(M.hyaw<.95,'idle, walk, talk, listen: head within 54 deg of the body ('+(M.hyaw*57.3).toFixed(0)+' deg)');assert.ok((M.hyawTn||0)<1.3,'turning on the spot: the head leads the body as captured, never over 75 deg ('+((M.hyawTn||0)*57.3).toFixed(0)+' deg)');assert.ok(M.hyawPt<.95,'pointing: head and upper body turn to the thing, never further than a person can ('+(M.hyawPt*57.3).toFixed(0)+' deg from the feet)');assert.ok(cbs>20,'walks arrived ('+cbs+')');
 const fr=M.fr-f0;return fr+' frames, '+(ch.an.n)+' crossfades, '+CS.yn+' steps aside, lowest foot '+(M.low[0]*100).toFixed(1)+'..'+(M.low[1]*100).toFixed(1)+' cm, tilt pelvis/spine/head '+M.pel.toFixed(0)+'/'+M.spn.toFixed(0)+'/'+M.head.toFixed(0)+' deg, head yaw '+(M.hyaw*57.3).toFixed(0)+' deg (pointing '+(M.hyawPt*57.3).toFixed(0)+', turning '+(M.hyawTn*57.3).toFixed(0)+'), '+(M.ms/fr).toFixed(3)+' ms per frame (logic + animation, this machine)'});

ok('optional ?cs=eyes: the eye turn is bounded and does not add up; ?cs=face: the skin part is driven; off again: at rest',()=>{halt(n);n.x=0;n.z=0;n.ry=0;ch.look='player';PL.vx=PL.vz=0;X.csFlags('?cs=eyes,face');
 let mx=0,vis=0,t=0;for(let i=0;i<3600;i++){t+=1/60;PL.x=Math.sin(t*.7)*2.5;PL.z=2+Math.cos(t*.4);X.cam.position.set(PL.x,1.3+Math.sin(t)*.5,PL.z);
  if(i%300===0)X.csSpeech({npc:'trainer',phase:'start',seconds:3,words:[{text:'Waage',start:.2,end:.8},{text:'pruefen',start:.9,end:1.6},{text:'Material',start:1.7,end:2.6}]});
  frame(1/60);mx=Math.max(mx,B.LEye.quaternion.angleTo(eyeQ.L),B.REye.quaternion.angleTo(eyeQ.R));for(const k of['v_aa','v_E','v_PP','v_I'])vis=Math.max(vis,faces[0].morphTargetInfluences[ch.md[k]])}
 assert.ok(mx>.05,'the eyes move ('+mx.toFixed(2)+' rad)');assert.ok(mx<.68,'never further than '+mx.toFixed(2)+' rad from rest in 60 s (no accumulation)');assert.ok(vis>.3,'visemes reach the skin part ('+vis.toFixed(2)+')');
 X.csFlags('?cs=none');X.csSpeech({npc:'trainer',phase:'end'});run(.3,1/60);ch.look=null;PL.x=30;PL.z=30;run(.5,1/60);return 'eye turn max '+mx.toFixed(2)+' rad'});

ok('while she explains she stands: she steps round to the trainee once, then no step and no body turn until she has finished or he goes behind her',()=>{
 halt(n);n.x=0;n.z=0;n.ry=0;n.turn=false;n.look=false;ch.look=null;ch.aim=null;ch.pose=null;ch.vry=0;ch.sm=null;PL.x=30;PL.z=30;PL.vx=PL.vz=0;run(1,1/60);
 let turns=0,last='';const each=()=>{const s=ch.an.cur;if(/^turn/.test(s)&&s!==last)turns++;last=s},off=a=>Math.abs(X.csWrap(ch.vry-a));
 X.csSpeech({npc:'trainer',phase:'start',seconds:60});n.ry=1.4;run(3,1/60,each);assert.equal(turns,1,'speech begins while she looks elsewhere: one turn to him');assert.ok(off(1.4)<.05,'she faces him');
 const y0=ch.vry;n.ry=.2;run(2.5,1/60,each);assert.equal(turns,1,'he moves 69 deg to the side: no step');assert.ok(off(y0)<1e-6,'and no body turn ('+off(y0).toFixed(3)+' rad)');assert.equal(ch.an.cur,'talk');
 n.ry=1.75;run(1.5,1/60,each);assert.ok(off(y0)<1e-6&&turns===1,'a small change (20 deg) is not followed either while she explains');
 n.ry=-1.3;run(3,1/60,each);assert.equal(turns,2,'he goes behind her (155 deg): she steps round');assert.ok(off(-1.3)<.05);
 n.ry=-.2;run(2,1/60,each);assert.equal(turns,2);X.csSpeech({npc:'trainer',phase:'end'});run(3,1/60,each);assert.equal(turns,3,'she has finished: now she turns to him');assert.ok(off(-.2)<.05);
 n.ry=0;run(2,1/60);return turns+' turns in 17 s, none while explaining to a trainee who is in front or beside her'});

ok('an animation that is not valid: she stands in idle from that frame on, goes on without it, nobody else is affected',()=>{halt(n);X.csSpeech({npc:'trainer',phase:'end'});
 const n3=mkNpc('third',-4,4),c3=X.csAttach(n3,{ch:'alex'});assert.ok(c3&&c3.an&&c3.an.act.talk);run(.5,1/60);const w0=warns.length,nAct=Object.keys(c3.an.act).length;
 const tr=c3.an.act.talk.getClip().tracks.find(t=>/Spine|Pelvis|Hips|Thigh/.test(t.name)&&/quaternion/.test(t.name)),keep=tr.values.slice();tr.values.fill(NaN);
 try{X.csSpeech({npc:'third',phase:'start',seconds:30});run(1,1/60);}finally{tr.values.set(keep)}
 assert.equal(c3.an.cur,'idle','she is in idle');assert.ok(!c3.an.act.talk&&(c3.bad||[]).includes('talk'),'the state is dropped for her ('+(c3.bad||[]).join()+')');assert.ok(!c3.off&&!c3.errN,'no mixer rebuild needed');
 const fin=o=>o.matrixWorld.elements.every(Number.isFinite);assert.ok(fin(c3.B.LToe0)&&fin(c3.B.Head),'her pose is finite');assert.ok(warns.length>w0,'it is logged');
 let sum=0;for(let q=0;q<c3.mixer._nActiveActions;q++)sum+=c3.mixer._actions[q].getEffectiveWeight();assert.ok(Math.abs(sum-1)<1e-6,'weights add up to 1');
 go(n3,[[-4,7]],1.35);run(4,1/60);assert.ok(Math.hypot(n3.x+4,n3.z-7)<.05&&c3.an.cur==='idle','she still walks and arrives');assert.equal(c3.an.want,'idle','speaking: stands (no talk clip)');
 assert.ok(ch.an.act.talk&&!ch.bad&&!ch.errN,'the trainer keeps the state');X.csSpeech({npc:'third',phase:'end'});delete X.NPC.third;return 'dropped: '+c3.bad.join()+' of '+nAct+' states'});

ok('an exception while animating one character: she recovers, nobody else is affected',()=>{halt(n);X.csSpeech({npc:'trainer',phase:'end'});ch.aim=null;ch.pose=null;PL.x=30;PL.z=30;PL.vx=PL.vz=0;
 const n2=mkNpc('second',4,4),c2=X.csAttach(n2,{ch:'alex'});assert.ok(c2&&c2.an&&c2!==ch);run(.5,1/60);const w0=warns.length;
 const mx0=c2.mixer;let thrown=0;c2.mixer.update=function(){thrown++;throw new Error('test fault')};frame(1/60);assert.equal(thrown,1);assert.equal(c2.errN,1);assert.ok(c2.an&&c2.an.cur==='idle'&&c2.mixer!==mx0&&!c2.off,'her animation was set up again');
 assert.ok(warns.length>w0,'the fault is logged');assert.ok(!ch.errN&&!ch.off,'the trainer is not affected');go(n,[[0,3]],1.35);go(n2,[[4,8]],1.35);
 for(let i=0;i<180;i++){frame(1/60)}assert.ok(Math.abs(n2.z-8)<1e-9&&Math.abs(n.z-3)<1e-9,'both walk on');assert.equal(c2.errN,1);
 for(let k=0;k<3;k++){c2.mixer.update=function(){throw new Error('test fault')};frame(1/60)}assert.ok(c2.off,'after the fourth fault she is left alone');for(let i=0;i<30;i++)frame(1/60);assert.ok(!ch.errN&&ch.an.cur==='idle');
 CS.terr=null;delete NPC.second;run(.5,1/60)});

ok('?cs=full (planner, layers, IK, aim, gestures): 3 minutes without the binding loss that froze the pose',()=>{delete NPC.trainer;X.csFlags('?cs=full');CS.terr=null;CS.lerr=null;
 const m=mkNpc('trainer',0,0),cf=X.csAttach(m,CS.cast.trainer);assert.ok(cf&&cf.v2&&!cf.an&&cf.base,'layered character');let t=0,next=0,fr=0;PL.x=3;PL.z=3;
 while(t<180){if(t>=next){next=t+.3+rnd()*4;const r=rnd();
   if(r<.45)go(m,[[rnd()*12-6,rnd()*12-6],[rnd()*12-6,rnd()*12-6]],pick([1.35,1.8,2.95]),null,rnd()<.5?rnd()*6-3:null);else if(r<.55)halt(m);
   else if(r<.75)X.csSpeech({npc:'trainer',phase:'start',seconds:1+rnd()*5});else if(r<.8)X.csSpeech({npc:'trainer',phase:'end'});
   else if(r<.9)cf.aim=cf.aim?null:{x:m.x+2,y:1.1,z:m.z+1};else cf.pose=cf.pose?null:'listen'}
  clock.ms+=1000/60;X.tick(1/60);X.csTick(1/60);t+=1/60;fr++;const mx=cf.mixer;
  assert.ok(!CS.terr&&!CS.lerr&&!cf.errN,'no exception ('+(CS.terr||CS.lerr||'')+')');assert.ok(mx._bindings.length>=mx._nActiveBindings,'bindings complete after '+fr+' frames ('+mx._bindings.length+' of '+mx._nActiveBindings+')');
  const q=cf.B.Pelvis.quaternion;assert.ok(Number.isFinite(q.x+q.y+q.z+q.w+m.x+m.z))}
 X.csFlags('?cs=none');return fr+' frames'});

if(bad.length){console.log('regression-chars2-stable: '+bad.length+' FAILED, '+nOk+' ok');process.exit(1)}
console.log('regression-chars2-stable: '+nOk+' checks OK');

/* WB-101 character animation layer (view only).
   Alex (and the shift lead Monika, dressed on the same female rig) move with the Scenario Uthana 3.0 locomotion clips (assets/characters/alex_clips.json, 'loco':
   walk cycle, relaxed idle with weight shift, explaining gesture) and the Meshy 'approve' gesture. The clips never decide anything:
   - idle <-> walk crossfade weight and walk playback rate come from the character's ACTUAL ground speed (distance moved per frame in the game state, no timers),
     so the stride matches the speed and the blend follows the movement, including stops and teleports;
   - 'explain' starts on the rising edge of Alex's speaking state (chrSpeaking: voice/Alex-card events), 'approve' on Gameplay's cue layer (wbOnCue), both guided mode only
     (the exam stays neutral: no gesture that could signal "correct").
   Presentation-only timing: the mixer advances clips with the frame time, like every other character clip.
   Root motion is removed (in-place); the clips were retargeted/normalised offline to the game's +Z facing (see assets/characters/alex_clips.json). */
const WBC={json:null,clips:null,inst:[],playing:null,fire:0,last:null,log:[]};
const WBC_FADE_IN=.25,WBC_FADE_OUT=.35;
function wbcWants(q,mode){if(mode==='exam')return false;
 if(q.name==='op2:approveCheck'||q.name==='op2:approveVisum')return true;
 if(q.name==='machine:weight'&&q.data&&q.data.inTolerance===true)return true;return false}
function wbcJson(ge){const k=ge?'ge':'mx';if(WBC.json&&WBC.json[k])return WBC.json[k];try{const a=typeof ASSET!=='undefined'&&(ge?ASSET.char_alex_mpfb_clips:ASSET.char_alex_clips);if(a){(WBC.json||(WBC.json={}))[k]=JSON.parse(a)}}catch(e){console.warn('wbc json',e)}return WBC.json&&WBC.json[k]||null}
/* bone lookup on a loaded rig: "mixamorig:Hips" in the file, sanitised by the loader; keyed by the short name */
const WBC_GE={Hips:'pelvis',Spine:'spine_01',Spine1:'spine_02',Spine2:'spine_03',Neck:'neck_01',Head:'head',LeftShoulder:'clavicle_l',LeftArm:'upperarm_l',LeftForeArm:'lowerarm_l',LeftHand:'hand_l',
 LeftUpLeg:'thigh_l',LeftLeg:'calf_l',LeftFoot:'foot_l',LeftToeBase:'ball_l',RightShoulder:'clavicle_r',RightArm:'upperarm_r',RightForeArm:'lowerarm_r',RightHand:'hand_r',RightUpLeg:'thigh_r',RightLeg:'calf_r',RightFoot:'foot_r',RightToeBase:'ball_r'};
/* two rig families, one logical bone vocabulary (Mixamo names): the Tripo/Mixamo rig and the MakeHuman "game engine" rig of the CC0 candidate (clips retargeted offline per rig) */
function wbcBones(root){const b={},by={};root.traverse(n=>{if(n.isBone){by[n.name]=n;const m=/^mixamorig:?(.+)$/.exec(n.name);if(m)b[m[1]]=n}});
 if(!b.Hips&&by.pelvis){for(const k in WBC_GE)if(by[WBC_GE[k]])b[k]=by[WBC_GE[k]];Object.defineProperty(b,'_ge',{value:1})}return b}
/* one clip from the JSON description (quaternion tracks for moving bones, constants for held ones, hips height bob) */
function wbcMakeClip(name,C,bones){const tr=[],dt=1/30,ts=[];for(let i=0;i<C.frames;i++)ts.push(i*dt);
 for(const k in C.bones){const b=bones[k];if(b)tr.push(new THREE.QuaternionKeyframeTrack(b.name+'.quaternion',ts,[].concat.apply([],C.bones[k])))}
 for(const k in C.hold){const b=bones[k];if(b)tr.push(new THREE.QuaternionKeyframeTrack(b.name+'.quaternion',[0,C.dur],C.hold[k].concat(C.hold[k])))}
 if(bones.Hips&&C.hips)tr.push(new THREE.VectorKeyframeTrack(bones.Hips.name+'.position',ts,[].concat.apply([],C.hips)));
 return new THREE.AnimationClip(name,C.dur,tr)}
/* upper-body approve clip + lower body held at the first pose of the idle clip */
function wbcApproveClip(bones,idle){const J=wbcJson(!!bones._ge);if(!J||!J.bones)return null;const tr=[],dt=1/(J.fps||30),ts=[],used={};for(let i=0;i<J.frames;i++)ts.push(i*dt);
 for(const k in J.bones){const b=bones[k];if(!b)continue;used[b.name]=1;tr.push(new THREE.QuaternionKeyframeTrack(b.name+'.quaternion',ts,[].concat.apply([],J.bones[k])))}
 if(idle)for(const t of idle.tracks){const nm=t.name.split('.')[0];if(used[nm])continue;const n=t.getValueSize(),v=Array.from(t.values.slice(0,n));
  const C=t.ValueTypeName==='quaternion'?THREE.QuaternionKeyframeTrack:THREE.VectorKeyframeTrack;tr.push(new C(t.name,[0,J.dur],v.concat(v)))}
 return tr.length?new THREE.AnimationClip('wb_approve',J.dur,tr):null}
/* ---- grounded feet: foot lock + analytic two-bone leg IK + floor clamp (view only; the floor is flat at the NPC's floor height) ----
   After the mixer has posed the rig: a foot in contact with the floor keeps its world x/z (no sliding while the body moves over it) and never sinks below the
   ankle height of the bind pose; the leg is solved with the classic two-bone law of cosines (knee keeps its bend direction). The lock point eases toward the animated
   foot when it drifts, so there are no pops; the lock weight ramps with contact, so lifting a foot is the clip's own motion. */
let _wv=null,_wq=null;function wbcInit(){if(!_wv){_wv=[0,1,2,3,4,5].map(()=>new THREE.Vector3());_wq=[0,1,2].map(()=>new THREE.Quaternion())}}
function wbcBoneWorld(b,v){b.updateWorldMatrix(true,false);return v.setFromMatrixPosition(b.matrixWorld)}
function wbcRotateWorld(b,dq){b.updateWorldMatrix(true,false);const qw=_wq[0],qp=_wq[1];b.getWorldQuaternion(qw);if(b.parent)b.parent.getWorldQuaternion(qp);else qp.identity();
 qw.premultiply(dq);b.quaternion.copy(qp.invert().multiply(qw));b.updateMatrixWorld(true)}
function wbcSolveLeg(up,leg,foot,tx,ty,tz){const H=wbcBoneWorld(up,_wv[0]),K=wbcBoneWorld(leg,_wv[1]),A=wbcBoneWorld(foot,_wv[2]),T=_wv[3].set(tx,ty,tz);
 const l1=H.distanceTo(K),l2=K.distanceTo(A);let d=H.distanceTo(T);if(d<1e-5)return;const dir=_wv[4].copy(T).sub(H).divideScalar(d);d=Math.min(l1+l2-1e-4,Math.max(Math.abs(l1-l2)+1e-4,d));
 const a=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-a*a));
 const pole=_wv[5].copy(K).sub(H);pole.addScaledVector(dir,-pole.dot(dir));if(pole.lengthSq()<1e-10)return;pole.normalize();
 const Kn=new THREE.Vector3().copy(H).addScaledVector(dir,a).addScaledVector(pole,h);
 const q1=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3().copy(K).sub(H).normalize(),new THREE.Vector3().copy(Kn).sub(H).normalize());wbcRotateWorld(up,q1);
 const A2=wbcBoneWorld(foot,new THREE.Vector3()),K2=wbcBoneWorld(leg,new THREE.Vector3());
 const Tn=new THREE.Vector3().copy(H).addScaledVector(dir,d);
 const q2=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3().copy(A2).sub(K2).normalize(),new THREE.Vector3().copy(Tn).sub(K2).normalize());wbcRotateWorld(leg,q2)}
function wbcFootIK(c,w,dt){wbcInit();const root=c.root,g=root.parent;if(!g||!g.visible)return;root.updateMatrixWorld(true);const S=root.getWorldScale(_wv[0]).x,fy=g.getWorldPosition(_wv[1]).y;
 for(const side of['Left','Right']){const up=w.bones[side+'UpLeg'],lg=w.bones[side+'Leg'],ft=w.bones[side+'Foot'];if(!up||!lg||!ft)continue;
  const st=w.ik[side],rest=w.restA[side]*S,A=wbcBoneWorld(ft,new THREE.Vector3()),hA=A.y-fy-rest,raw={x:A.x,y:A.y,z:A.z,h:hA};
  const contact=hA<.03*S/1.6;
  if(contact){if(!st.on){st.on=true;st.p.set(A.x,0,A.z)}else{const ex=A.x-st.p.x,ez=A.z-st.p.z;if(Math.hypot(ex,ez)>.04){const k=Math.min(1,dt*10);st.p.x+=ex*k;st.p.z+=ez*k}}}else st.on=false;
  st.w+=((contact?1:0)-st.w)*Math.min(1,dt*18);
  const tx=A.x+(st.p.x-A.x)*st.w,tz=A.z+(st.p.z-A.z)*st.w,ty=Math.max(A.y,fy+rest);
  if(Math.hypot(tx-A.x,tz-A.z)>1e-4||ty-A.y>1e-4)wbcSolveLeg(up,lg,ft,tx,ty,tz);
  if(WBC.rec){const A2=wbcBoneWorld(ft,new THREE.Vector3());const n=wbcNpcOf(c);(st.rec||(st.rec=[])).length=0;WBC.rec.push({s:side[0],t:WBC.recT,x0:raw.x,z0:raw.z,y0:raw.y,x1:A2.x,z1:A2.z,y1:A2.y,h0:raw.h,h1:A2.y-fy-rest,on:contact?1:0,nx:n?n.x:0,nz:n?n.z:0,fy,S})}}}
/* Alex-rig characters: the trainer (NPC 'trainer') and the shift lead (NPC 'sl') */
function wbcNpcOf(c){if(typeof NPC==='undefined')return null;for(const id in NPC)if(NPC[id].m&&NPC[id].m.glb===c)return NPC[id];return null}
function wbcPrep(c){if(!c||!c.alex||!c.mixer||c.wbc)return c&&c.wbc;const bones=wbcBones(c.root);if(!bones.Hips)return null;const J=wbcJson(!!bones._ge);if(!J||!J.loco)return null;
 const L=J.loco,mk=(n)=>wbcMakeClip('wb_'+n,L[n],bones),clips={idle:mk('idle'),walk:mk('walk'),explain:mk('explain')};
 /* replace the Tripo idle/walk actions by the Uthana ones (same slots, so chars.js keeps its references) */
 for(const k of['idle','walk']){const o=c.A&&c.A[k];if(o){o.stop();o.enabled=false}}
 const A=c.A||(c.A={});A.idle=c.mixer.clipAction(clips.idle);A.walk=c.mixer.clipAction(clips.walk);for(const k of['idle','walk']){A[k].setLoop(THREE.LoopRepeat,Infinity);A[k].enabled=true;A[k].play()}
 A.idle.setEffectiveWeight(1);A.walk.setEffectiveWeight(0);
 const mkOnce=(clip,name)=>{const a=c.mixer.clipAction(clip);a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=false;a.enabled=true;a.setEffectiveWeight(0);a.paused=true;a.play();return a};
 const G={approve:null,explain:null};
 const ap=wbcApproveClip(bones,clips.idle);if(ap)G.approve={clip:ap,act:mkOnce(ap)};G.explain={clip:clips.explain,act:mkOnce(clips.explain)};
 const jb=(J.bind||{}),w={bones,clips,G,v:0,px:null,pz:null,spk:false,rate:1,ik:{Left:{on:false,p:new THREE.Vector3(),w:0},Right:{on:false,p:new THREE.Vector3(),w:0}},restA:{Left:jb.LeftFoot||.072,Right:jb.RightFoot||.068},speedM:(L.walk.speed||.83)*(typeof ALEX!=='undefined'?ALEX.scale:1.6)};c.wbc=w;
 const upd=c.mixer.update.bind(c.mixer);
 c.mixer.update=function(dt){const n=wbcNpcOf(c);
  /* actual ground speed from the game state (position change per frame); teleports (large jumps) count as standing */
  if(n&&dt>0){if(w.px!=null){const d=Math.hypot(n.x-w.px,n.z-w.pz),v=d>3?0:d/dt;w.v+=(v-w.v)*Math.min(1,dt*9)}w.px=n.x;w.pz=n.z}
  const mv=Math.max(0,Math.min(1,(w.v-.08)/.45));c.w=mv;A.walk.setEffectiveWeight(mv);A.idle.setEffectiveWeight(1-mv);A.walk.timeScale=Math.max(.6,Math.min(1.6,w.v/w.speedM));
  /* gestures: envelope in/out, idle makes way, never while walking */
  const p=WBC.playing;let env=0;
  if(p&&p.c===c){const a=p.g.act,t=a.time,d=p.g.clip.duration;env=Math.min(1,t/WBC_FADE_IN,Math.max(0,(d-t)/WBC_FADE_OUT));env=Math.max(0,env)*(1-mv);
   a.setEffectiveWeight(env);if(env>0){A.idle.setEffectiveWeight(A.idle.getEffectiveWeight()*(1-env));A.walk.setEffectiveWeight(A.walk.getEffectiveWeight()*(1-env))}
   if(t>=d-1e-3){a.paused=true;a.setEffectiveWeight(0);WBC.playing=null}}
  for(const k in G)if(G[k]&&!(p&&p.c===c&&p.g===G[k])&&G[k].act.getEffectiveWeight()!==0)G[k].act.setEffectiveWeight(0);
  /* explain on the rising edge of Alex's speaking state (guided mode only) */
  if(c.alexSL!==1&&typeof chrSpeaking==='function'){let s=false;try{s=!!chrSpeaking('trainer')}catch(e){}if(s&&!w.spk)wbcGesture('explain',c,'speech');w.spk=s}
  const r=upd(dt);WBC.recT=(WBC.recT||0)+dt;try{wbcFootIK(c,w,dt)}catch(e){if(!WBC.ikErr){WBC.ikErr=1;console.warn('wbc ik',e)}}return r};
 WBC.inst.push(c);return w}
function wbcMode(){const sn=typeof wbSnap==='function'?wbSnap():null;if(sn)return sn.mode;return typeof MODE!=='undefined'?MODE:'guided'}
function wbcGesture(kind,c,why){if(wbcMode()==='exam')return false;if(!c)return false;const w=wbcPrep(c);if(!w||!w.G[kind]||WBC.playing||c.w>.3)return false;
 const g=w.G[kind],a=g.act;a.reset();a.paused=false;a.time=0;a.setEffectiveWeight(0);a.play();WBC.playing={c,g,kind};WBC.fire++;WBC.last=kind+':'+(why||'');WBC.log.push(WBC.last);if(WBC.log.length>20)WBC.log.shift();return true}
function wbcAlex(){const n=typeof NPC!=='undefined'&&NPC.trainer,c=n&&n.m&&n.m.glb;return c&&c.alex&&c.mixer?c:null}
function wbcApprove(why){return wbcGesture('approve',wbcAlex(),why||'approve')}
function wbcEnsure(){const c=wbcAlex();if(!c)return null;wbcPrep(c);const n=typeof NPC!=='undefined'&&NPC.sl,s=n&&n.m&&n.m.glb;if(s&&s.alex)wbcPrep(s);return c}
/* Shift lead "Monika Frei" (NPC 'sl', simulated person) is a woman: the MakeHuman operator body is male, so she is dressed on the female Alex rig instead
   (stand-in until a dedicated female character exists; no PPE mounts on this rig, she works in the control room). Visual only. */
function wbcMonika(){if(typeof ALEX==='undefined'||!ALEX.src||typeof NPC==='undefined'||typeof alexMake!=='function')return false;const n=NPC.sl;if(!n||!n.m||!n.m.g)return false;
 const old=n.m.glb;if(old&&old.alex)return true;const c=alexMake();c.alexSL=1;c.root.scale.multiplyScalar(.98);
 c.root.traverse(o=>{if(o.isMesh&&o.material){o.material=o.material.clone();if(o.material.color)o.material.color.setHex(0xc9d2de)}});
 if(old&&old.root){n.m.g.remove(old.root);const i=CHR.mix.indexOf(old);if(i>=0)CHR.mix.splice(i,1)}else n.m.g.children.slice().forEach(k=>{k.visible=false});
 n.m.g.add(c.root);CHR.mix.push(c);n.m.glb=c;return true}
if(typeof alexApply==='function'){const a0=alexApply;alexApply=function(){a0();try{wbcMonika();wbcEnsure()}catch(e){console.warn('wbc',e)}}}
if(typeof wbOnCue==='function')wbOnCue(q=>{const sn=typeof wbSnap==='function'?wbSnap():null;if(!sn)return;if(wbcWants(q,sn.mode))wbcApprove(q.name)});
if(typeof wbOnFrame==='function')wbOnFrame(()=>{try{wbcEnsure()}catch(e){console.warn('wbc',e)}});
if(typeof BIO!=='undefined'&&BIO.on)BIO.on('wb101:start',()=>{const p=WBC.playing;if(p){p.g.act.paused=true;p.g.act.setEffectiveWeight(0);WBC.playing=null}});
if(typeof window!=='undefined')window.WBCDBG={WBC,mesh:()=>typeof ALEX!=='undefined'?ALEX.mesh:null,collide:(x,z,fl)=>typeof collide==='function'?collide(x,z,fl):null,rec:on=>{WBC.rec=on?[]:null;WBC.recT=0},recData:()=>WBC.rec,approve:wbcApprove,explain:()=>wbcGesture('explain',wbcAlex(),'debug'),ensure:wbcEnsure,wants:wbcWants};
if(typeof module!=='undefined'&&module.exports)module.exports={wbcWants};

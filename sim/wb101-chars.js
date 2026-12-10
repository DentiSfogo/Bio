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
  if(WBC.rec){const A2=wbcBoneWorld(ft,new THREE.Vector3());const n=wbcNpcOf(c);(st.rec||(st.rec=[])).length=0;WBC.rec.push({id:n?n.id:'?',s:side[0],t:WBC.recT,x0:raw.x,z0:raw.z,y0:raw.y,x1:A2.x,z1:A2.z,y1:A2.y,h0:raw.h,h1:A2.y-fy-rest,on:contact?1:0,nx:n?n.x:0,nz:n?n.z:0,fy,S})}}}

/* ---- MakeHuman Alex: PPE props and face (view only) ----
   The CC0 pack has no helmet, glasses or reflective tape, so they are built here from primitives and attached to the bones of each instance, placed from
   measurements of the actual suit/head mesh (alex_mpfb_clips.json "ppe", written by the offline pipeline). Helmet blue, tape grey-silver, glasses clear. */
function wbcRestFrame(root,bone){root.updateMatrixWorld(true);const sk=[];root.traverse(o=>{if(o.isSkinnedMesh)sk.push(o)});sk.forEach(m=>m.skeleton.pose());root.updateMatrixWorld(true);
 return new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(bone.matrixWorld)}      /* bone rest frame in model units */
function wbcAttach(root,bone,build){const M=wbcRestFrame(root,bone),g=new THREE.Group();g.matrixAutoUpdate=false;g.matrix.copy(M).invert();g.name='wbc_ppe';build(g);bone.add(g);return g}
function wbcDress(c,bones,P){if(!P||c.wbcDressed)return;c.wbcDressed=1;const root=c.root;
 const blue=new THREE.MeshStandardMaterial({color:0x2556d6,roughness:.34,metalness:.02}),tape=new THREE.MeshStandardMaterial({color:0xcfd5da,roughness:.42,metalness:.5,emissive:0x2a2d30,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,side:THREE.DoubleSide}),
  clear=new THREE.MeshStandardMaterial({color:0xe6f0ff,roughness:.05,metalness:.1,transparent:true,opacity:.22,depthWrite:false}),dark=new THREE.MeshStandardMaterial({color:0x1d2630,roughness:.5});
 const H=P.head;if(H&&bones.Head){const cx=(H.x[0]+H.x[1])/2,top=H.y[1],hw=(H.x[1]-H.x[0])/2,zc=(H.z[0]*.55+H.z[1]*.45)*.9;
  wbcAttach(root,bones.Head,g=>{
   const dome=new THREE.Mesh(new THREE.SphereGeometry(1,28,14,0,Math.PI*2,0,Math.PI/2),blue);dome.scale.set(hw*1.32,.1,hw*1.5);dome.position.set(cx,top-.075,zc);dome.rotation.x=-.06;dome.castShadow=true;g.add(dome);
   const rim=new THREE.Mesh(new THREE.CylinderGeometry(1,1,.012,28,1,true),blue);rim.scale.set(hw*1.34,1,hw*1.52);rim.position.set(cx,top-.077,zc);g.add(rim);
   const peak=new THREE.Mesh(new THREE.CylinderGeometry(1,1,.008,20,1,false,-Math.PI/2.4,Math.PI/1.2),blue);peak.scale.set(hw*1.25,1,hw*1.75);peak.position.set(cx,top-.081,zc+hw*.62);g.add(peak);
   const ridge=new THREE.Mesh(new THREE.BoxGeometry(.016,.012,hw*2.6),blue);ridge.position.set(cx,top+.027,zc);g.add(ridge);
   const ex=H.eyeX||.046,ey=H.eyeY||(top-.11),ez=(H.eyeZ||.13)+.016;           /* clear safety glasses */
   for(const sx of[-1,1]){const lens=new THREE.Mesh(new THREE.CylinderGeometry(1,1,.003,20),clear);lens.scale.set(.026,1,.019);lens.rotation.x=Math.PI/2;lens.position.set(sx*ex,ey,ez);g.add(lens);
    const arm=new THREE.Mesh(new THREE.BoxGeometry(.003,.004,ez+.02),dark);arm.position.set(sx*(hw*.98),ey+.004,ez/2-.01);g.add(arm);
    const fr=new THREE.Mesh(new THREE.TorusGeometry(.0235,.0016,6,20),dark);fr.scale.set(1,.74,1);fr.position.set(sx*ex,ey,ez);g.add(fr)}
   const br=new THREE.Mesh(new THREE.BoxGeometry(ex*.9,.003,.004),dark);br.position.set(0,ey+.006,ez);g.add(br)})}
 for(const B of P.bands||[]){if(!B.bone||!bones[wbcLogical(B.bone)])continue;const bone=bones[wbcLogical(B.bone)];
  wbcAttach(root,bone,g=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(1,1,B.h*2,28,1,true),tape);
   /* cylinder axis +Y -> bone axis; cross-section ellipse radii along u and v */
   const ax=new THREE.Vector3(...B.ax),u=new THREE.Vector3(...B.u),v=new THREE.Vector3(...B.v);const R=new THREE.Matrix4().makeBasis(u,ax,v);
   const S=new THREE.Matrix4().makeScale(B.ru,1,B.rv);m.matrixAutoUpdate=false;m.matrix.copy(new THREE.Matrix4().makeTranslation(B.c[0]+u.x*B.cu+v.x*B.cv,B.c[1]+u.y*B.cu+v.y*B.cv,B.c[2]+u.z*B.cu+v.z*B.cv)).multiply(R).multiply(S);g.add(m)})}}
function wbcLogical(ge){for(const k in WBC_GE)if(WBC_GE[k]===ge)return k;return ge}
/* face: blink / jaw / expression morph targets (names from the offline pipeline). Frame-time driven; the speaking STATE comes from chrSpeaking, nothing is decided here. */
const WBC_FACE=['blink','jawOpen','smile','frown','browUp','browDown','oo','mm','ee'];
function wbcFace(c){let m=null;c.root.traverse(o=>{if(o.isMesh&&o.morphTargetInfluences&&o.morphTargetInfluences.length&&!m)m=o});if(!m)return null;
 if(!m.morphTargetDictionary){m.morphTargetDictionary={};WBC_FACE.forEach((k,i)=>{if(i<m.morphTargetInfluences.length)m.morphTargetDictionary[k]=i})}
 return {m,d:m.morphTargetDictionary,t:0,jaw:0,sm:0,expr:'neutral',cur:{}}}
/* voice level tap: the voice bus (MX.voice) feeds an analyser; jaw and viseme weights follow the REAL playing audio (level + low/high band energy).
   Without playing audio (subtitle-only lines) the mouth uses a slow syllable oscillation from frame time instead. */
function wbcVoice(){try{const ctx=typeof SFX!=='undefined'&&SFX.ctx,bus=typeof MX!=='undefined'&&MX.voice;if(!ctx||!bus||!(typeof VX!=='undefined'&&VX.cur))return null;
 if(!WBC.an||WBC.anCtx!==ctx){WBC.an=ctx.createAnalyser();WBC.an.fftSize=512;WBC.an.smoothingTimeConstant=.4;bus.connect(WBC.an);WBC.anCtx=ctx;WBC.td=new Uint8Array(WBC.an.fftSize);WBC.fd=new Uint8Array(WBC.an.frequencyBinCount)}
 WBC.an.getByteTimeDomainData(WBC.td);let e=0;for(let i=0;i<WBC.td.length;i++){const v=(WBC.td[i]-128)/128;e+=v*v}const rms=Math.sqrt(e/WBC.td.length);
 WBC.an.getByteFrequencyData(WBC.fd);const hz=ctx.sampleRate/WBC.an.fftSize,band=(a,b)=>{let s=0,n=0;for(let i=Math.floor(a/hz);i<Math.min(WBC.fd.length,Math.ceil(b/hz));i++){s+=WBC.fd[i];n++}return n?s/n/255:0};
 return {level:Math.min(1,rms*5),lo:band(100,600),mid:band(600,2000),hi:band(2000,6000)}}catch(e){return null}}
const WBC_EXPR={neutral:{},friendly:{smile:.55,browUp:.2},serious:{browDown:.25,mm:.12},concerned:{frown:.5,browUp:.3,browDown:.1},surprised:{browUp:.8,jawOpen:.3}};
function wbcFaceTick(c,w,dt,speaking,gest){const f=w.face;if(!f)return;f.t+=dt;const t=f.t;
 const per=3.3+.9*Math.sin(t*.37),ph=t%per,blink=ph<.17?Math.sin(Math.PI*ph/.17):0;
 const vo=speaking?wbcVoice():null;const sy=vo?Math.min(1,vo.level*1.3):speaking?Math.abs(Math.sin(t*Math.PI*4.6))*(.6+.4*Math.sin(t*1.9)):0;f.jaw+=(sy-f.jaw)*Math.min(1,dt*16);
 const ex=Object.assign({},WBC_EXPR[f.expr]||{});if(gest==='approve'){ex.smile=Math.max(ex.smile||0,.7)}if(speaking){ex.smile=Math.max(ex.smile||0,.25);ex.browUp=Math.max(ex.browUp||0,.12)}
 const tgt={blink,jawOpen:f.jaw*.5,oo:vo?Math.min(.5,vo.lo*Math.max(0,1.2-vo.hi*3)*.7):speaking?Math.max(0,Math.sin(t*Math.PI*2.3))*.35*f.jaw:0,mm:vo?(vo.level<.12?.25*(1-vo.level/.12):0):speaking?Math.max(0,Math.sin(t*Math.PI*1.7+2))*.3*(1-f.jaw):0,ee:vo?Math.min(.5,vo.hi*1.6):speaking?Math.max(0,Math.sin(t*Math.PI*2.9+1))*.3*f.jaw:0};
 for(const k in ex)tgt[k]=(tgt[k]||0)+ex[k];
 for(const k of WBC_FACE){const i=f.d[k];if(i==null)continue;const v=Math.min(1,tgt[k]||0),cur=f.cur[k]||0,nv=cur+(v-cur)*Math.min(1,dt*(k==='blink'?40:12));f.cur[k]=nv;f.m.morphTargetInfluences[i]=nv}}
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
  const r=upd(dt);WBC.recT=(WBC.recT||0)+dt;try{let sp=false;if(typeof chrSpeaking==='function'&&c.alexSL!==1)sp=!!chrSpeaking('trainer');wbcFaceTick(c,w,dt,sp,WBC.playing&&WBC.playing.c===c?WBC.playing.kind:'')}catch(e){if(!WBC.faceErr){WBC.faceErr=1;console.warn('wbc face',e)}}try{wbcFootIK(c,w,dt)}catch(e){if(!WBC.ikErr){WBC.ikErr=1;console.warn('wbc ik',e)}}return r};
 w.face=bones._ge?wbcFace(c):null;if(bones._ge&&c.alexSL!==1)wbcDress(c,bones,J.ppe);
 WBC.inst.push(c);return w}
function wbcMode(){const sn=typeof wbSnap==='function'?wbSnap():null;if(sn)return sn.mode;return typeof MODE!=='undefined'?MODE:'guided'}
function wbcGesture(kind,c,why){if(wbcMode()==='exam')return false;if(!c)return false;const w=wbcPrep(c);if(!w||!w.G[kind]||WBC.playing||c.w>.3)return false;
 const g=w.G[kind],a=g.act;a.reset();a.paused=false;a.time=0;a.setEffectiveWeight(0);a.play();WBC.playing={c,g,kind};WBC.fire++;WBC.last=kind+':'+(why||'');WBC.log.push(WBC.last);if(WBC.log.length>20)WBC.log.shift();return true}
function wbcAlex(){const n=typeof NPC!=='undefined'&&NPC.trainer,c=n&&n.m&&n.m.glb;return c&&c.alex&&c.mixer?c:null}
function wbcApprove(why){const c=wbiChar();
 if(c){if(wbcMode()==='exam')return false;const ok=csGesture(c,'nod',{fade:.25});if(ok){csExpr(c,'friendly',2.6);WBC.fire++;WBC.last='approve:'+(why||'');WBC.log.push(WBC.last);if(WBC.log.length>20)WBC.log.shift()}return ok}
 return wbcGesture('approve',wbcAlex(),why||'approve')}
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
if(typeof window!=='undefined')window.WBCDBG={WBC,expr:(n)=>{const c=wbcAlex(),w=c&&c.wbc;if(w&&w.face)w.face.expr=n;return !!(w&&w.face)},mesh:()=>typeof ALEX!=='undefined'?ALEX.mesh:null,collide:(x,z,fl)=>typeof collide==='function'?collide(x,z,fl):null,rec:on=>{WBC.rec=on?[]:null;WBC.recT=0},recData:()=>WBC.rec,approve:wbcApprove,explain:()=>wbcGesture('explain',wbcAlex(),'debug'),ensure:wbcEnsure,wants:wbcWants};
/* ================= INSTRUCTOR BEHAVIOUR for the character system 2 (sim/chars.js) =================
   Consumes the game's instructor intents (wbOnAlex: guide | wait | demonstrate | observe | respond, sim/wb101-game.js) and turns them into where Alex
   stands, where she looks and what her hands and face do. The game says WHAT and WHY, this layer decides HOW:
     guide        walks ahead to a place beside the station (never on the trainee's line to it), turns to the trainee, indicates the station once
     wait         stays there with eye contact; indicates the station again when the trainee lags
     demonstrate  stands between station and trainee, indicates the anchor once when the line starts, eye contact in between
     observe      watches the trainee's hands, glances at his face now and then, nods at a correct action (wbcApprove)
     respond      stops, turns to the trainee, concerned face, a short "no" for a wrong action; indicates the station for an alarm
   While the trainee reads the tablet or a card or works a panel she stands still: no gesture, no turn (owner P0 2026-12-10).
   Without a station (tablet, QA review, colleague, done), on another floor and outside a WB-101 run the companion of sim/ux.js keeps her near the
   trainee. No timers: the clock is the character clock CS.t (advanced by the game loop). She never runs (speed policy in sim/chars.js).        */
const WBI={i:null,t0:0,spot:null,chk:0,ind:0,indU:0,gq:null,held:false,look0:null,hands:{x:0,y:0,z:0},tp:{x:0,y:0,z:0},err:null,log:[]};
function wbiChar(){const n=typeof NPC!=='undefined'&&NPC.trainer,c=n&&n.m&&n.m.glb;return c&&c.v2?c:null}
function wbiWrap(a){while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a}
function wbiAng(a,b){return Math.atan2(b.x-a.x,b.z-a.z)}
/* the trainee's place at a station: where he stands when he is there, else the station's interaction stance */
function wbiTrainee(tg){const d=Math.hypot(PL.x-tg.x,PL.z-tg.z);if(PL.fl===tg.fl&&d<3.4&&d>.5)return {x:PL.x,z:PL.z,fl:tg.fl};
 const h=typeof HSI!=='undefined'?HSI[tg.id]:null;let p=null;try{p=h&&typeof hsSpot==='function'?hsSpot(h):null}catch(e){}
 if(p&&Math.hypot(p.x-tg.x,p.z-tg.z)>.5)return {x:p.x,z:p.z,fl:tg.fl};const a=wbiAng(tg,PL);return {x:tg.x+Math.sin(a)*1.5,z:tg.z+Math.cos(a)*1.5,fl:tg.fl}}
/* the instructor's place: beside the trainee's place, about 60 degrees round the station, with a free view of him and at arm's length plus a step */
function wbiSpot(n,tg){const P=wbiTrainee(tg),f=Math.atan2(P.x-tg.x,P.z-tg.z),d0=Math.max(1.05,Math.min(1.9,Math.hypot(P.x-tg.x,P.z-tg.z)));let best=null,bs=1e9;
 for(const th of[1.05,-1.05,1.35,-1.35,.75,-.75,1.65,-1.65])for(const r of[d0,d0+.35,d0-.25,d0+.7]){const a=f+th,q={x:tg.x+Math.sin(a)*r,z:tg.z+Math.cos(a)*r,fl:tg.fl},dp=Math.hypot(q.x-P.x,q.z-P.z);
  if(dp<1.0||dp>2.7||!navFree(q.x,q.z,q.fl)||!navClear(q,P,q.fl))continue;
  const sc=Math.abs(Math.abs(th)-1.05)*.7+Math.abs(dp-1.45)*.9+Math.hypot(q.x-n.x,q.z-n.z)*.1+(Math.hypot(q.x-PL.x,q.z-PL.z)<.95?3:0);if(sc<bs){bs=sc;best=q}}
 return best}
function wbiGo(n,q){const r=navCompute({x:n.x,z:n.z,fl:n.fl},q);if(!navRouteValid(r))return false;n.path=r.R.slice(1);n.to=q;n.v=1.6;n.cb=null;n.face=null;return true}   /* a brisk walk, never a run */
/* she stepped out of the trainee's way (sim/chars.js csYield): that is her place now, no walking back into his line */
function wbiYielded(n,q){if(typeof NPC==='undefined'||n!==NPC.trainer||!WBI.held)return;WBI.spot={x:q.x,z:q.z,fl:n.fl};WBI.chk=CS.t+2.5}
function wbiRelease(c,n){if(!WBI.held)return;WBI.held=false;n.look=WBI.look0;c.aim=null;c.pose=null;c.look=null}
function wbiTick(){const c=wbiChar(),i=WBI.i;if(!c)return false;const n=NPC.trainer,tg=i&&i.target;
 if(!i||!tg||tg.x==null||!GM.started||GM.over||!n.vis||typeof wbSnap!=='function'||!wbSnap()||tg.fl!==n.fl||tg.fl!==PL.fl||typeof navCompute!=='function'){wbiRelease(c,n);c.look=i&&GM.started&&!GM.over?'player':null;return false}
 if(!WBI.held){WBI.held=true;WBI.look0=n.look;n.look=false}
 const t=CS.t,u=t-WBI.t0,k=i.intent,busy=gmBlocked()||VIEW!=='fp'||PL.st!=null||PL.lift||PL.sg,dpl=Math.hypot(PL.x-n.x,PL.z-n.z),H=WBI.hands,T=WBI.tp;
 H.x=PL.x-Math.sin(PL.ry)*.42;H.z=PL.z-Math.cos(PL.ry)*.42;H.y=PL.y+1.02;T.x=tg.x;T.z=tg.z;T.y=tg.y==null?n.y+1.1:tg.y;
 if(k==='respond'&&n.path.length){n.path=[];n.to=null;n.cb=null;n.face=null}
 const moving=n.path.length>0||c.lo.mode!=='idle'||!!(c.gd&&c.gd.ys);
 /* her place: chosen when the station changes, checked again about once a second (the trainee may have walked into her or out of sight) */
 if(!busy&&k!=='respond'&&t>=WBI.chk){WBI.chk=t+1.1;const S=WBI.spot,at=k==='demonstrate'||k==='observe';
  if(!S||(!moving&&(Math.hypot(S.x-PL.x,S.z-PL.z)<.9||dpl<.8||(at&&(dpl>3.2||!navClear(n,PL,n.fl)))))){const q=wbiSpot(n,tg);if(q)WBI.spot=q}
  const q=WBI.spot;if(q&&!moving&&Math.hypot(q.x-n.x,q.z-n.z)>.7)wbiGo(n,q)}
 if(moving){c.aim=null;c.look=null;c.pose=null;WBI.indU=0;return true}   /* a gesture cut short by a step is not started again */
 if(busy){c.aim=null;c.pose=null;c.look='player';return true}   /* the trainee reads the tablet, a card or works a panel: she stands still, no gesture, no turn of the body */
 const dT=wbiAng(n,tg),dP=wbiAng(n,PL);let want=null,look='player',aim=false,pose=null;
 if(k==='guide'||k==='wait'){want=dpl<14?dP:null;
  if(dpl<12&&dpl>2.2&&u>.4&&WBI.ind<(k==='wait'?2:1)&&t>WBI.indU+3){WBI.ind++;WBI.indU=t+1.9}aim=t<WBI.indU}                    /* "over here" */
 else if(k==='demonstrate'){want=dT+wbiWrap(dP-dT)*.42;const ph=u%9;if(WBI.ind<1&&u>.4){WBI.ind++;WBI.indU=t+2.6}aim=t<WBI.indU;look=ph<2.2||(ph>5.2&&ph<6.6)?T:'player'}
 else if(k==='observe'){const dH=wbiAng(n,H);want=dH+wbiWrap(dT-dH)*.3;const ph=(u+2)%8.5;look=c.spk?(ph<5.5?'player':T):(ph<1.3&&!i.exam?'player':H);pose='listen'}
 else if(k==='respond'){want=dP;aim=u>1.6&&u<4.4&&/alarm|overweight/.test(i.reason)}
 if(want!=null&&Math.abs(wbiWrap(want-n.ry))>.3)n.ry=want;
 const g=WBI.gq;if(g){if(t>g.until)WBI.gq=null;else if(Math.abs(wbiWrap(n.ry-c.vry))<.35&&(!g.far||(dpl<12&&dpl>1.5))&&csGesture(c,g.id,{fade:.25}))WBI.gq=null}
 c.aim=aim&&!c.gest?T:null;c.look=look;c.pose=pose;return true}
function wbiIntent(i){const c=wbiChar(),p=WBI.i;WBI.i=i;WBI.t0=typeof CS!=='undefined'?CS.t:0;WBI.ind=0;WBI.indU=0;WBI.chk=0;WBI.gq=null;
 if(!p||!p.target||!i.target||p.target.id!==i.target.id)WBI.spot=null;
 WBI.log.push(i.seq+':'+i.intent+':'+(i.target?i.target.id:'-')+':'+i.reason);if(WBI.log.length>40)WBI.log.shift();if(!c)return;
 if(i.intent==='respond'){const calm=/alarm|overweight/.test(i.reason);csExpr(c,calm?'serious':'concerned',4.5);if(!calm)WBI.gq={id:'deny',until:WBI.t0+4}}
 else if(i.reason==='welcome'){csExpr(c,'friendly',5);WBI.gq={id:'wave',until:WBI.t0+9,far:1}}
 else if(i.intent==='demonstrate')csExpr(c,'soft',6)}
function wbiStop(){const c=wbiChar();WBI.i=null;WBI.spot=null;WBI.gq=null;if(c&&typeof NPC!=='undefined'&&NPC.trainer)wbiRelease(c,NPC.trainer)}
if(typeof wbOnAlex==='function')wbOnAlex(wbiIntent);
if(typeof BIO!=='undefined'&&BIO.on){BIO.on('wb101:start',wbiStop);BIO.on('wb101:end',wbiStop)}
if(typeof uxAlexTick==='function'){const u0=uxAlexTick;uxAlexTick=function(){if(WBI.hold)return;/* QA: nobody gives her orders (tools/qa/chars2-*.js) */let own=false;try{own=wbiTick()}catch(e){if(!WBI.err){WBI.err=String(e&&e.stack||e);console.warn('wbi',e)}}if(!own)u0()}}
if(typeof window!=='undefined')window.WBIDBG={hold:on=>{WBI.hold=!!on;return WBI.hold},WBI,wbiSpot,wbiTrainee,wbiIntent,st:()=>({i:WBI.i&&{intent:WBI.i.intent,target:WBI.i.target&&WBI.i.target.id,reason:WBI.i.reason,seq:WBI.i.seq},held:WBI.held,spot:WBI.spot&&{x:+WBI.spot.x.toFixed(2),z:+WBI.spot.z.toFixed(2)},err:WBI.err,log:WBI.log.slice(-8)})};
if(typeof module!=='undefined'&&module.exports)module.exports={wbcWants};

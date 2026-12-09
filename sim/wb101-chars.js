/* WB-101 character animation layer (view only).
   Alex's "approve" gesture (assets/characters/alex_clips.json: Scenario Meshy Animation 'Agree_Gesture', segment retargeted to the Alex rig, upper body only)
   is played on cues from Gameplay's cue API (wbOnCue). The clip never decides anything: it is started by a cue produced from controller events/snapshots,
   and only in guided mode (the exam stays neutral: no approval gesture that could signal "correct").
   Presentation-only timing: the mixer advances the clip with the frame time, like Alex's idle and walk clips.
   Lower body and hips are held at Alex's idle pose while the gesture is active so the idle breathing blends out cleanly. */
const WBC={clip:null,act:null,inst:null,playing:false,fire:0,last:null,log:[],json:null};
const WBC_FADE_IN=.25,WBC_FADE_OUT=.35;
/* cue names that mean "approval" for Alex; weight cue only when the controller reports stable and in tolerance */
function wbcWants(q,mode){if(mode==='exam')return false;
 if(q.name==='op2:approveCheck'||q.name==='op2:approveVisum')return true;
 if(q.name==='machine:weight'&&q.data&&q.data.inTolerance===true)return true;return false}
function wbcJson(){if(WBC.json)return WBC.json;try{if(typeof ASSET!=='undefined'&&ASSET.char_alex_clips)WBC.json=JSON.parse(ASSET.char_alex_clips)}catch(e){console.warn('wbc json',e)}return WBC.json}
function wbcBuildClip(root,idle){const J=wbcJson();if(!J)return null;const bones={};root.traverse(n=>{if(n.isBone){const m=/^mixamorig:?(.+)$/.exec(n.name);if(m)bones[m[1]]=n}});
 const tracks=[],dt=1/(J.fps||30),times=[];for(let i=0;i<J.frames;i++)times.push(i*dt);const used={};
 for(const k in J.bones){const b=bones[k];if(!b)continue;used[b.name]=1;tracks.push(new THREE.QuaternionKeyframeTrack(b.name+'.quaternion',times,[].concat.apply([],J.bones[k])))}
 /* every other bone the idle clip drives is held at its first idle pose */
 if(idle)for(const tr of idle.tracks){const nm=tr.name.split('.')[0];if(used[nm])continue;const n=tr.getValueSize();const v=Array.from(tr.values.slice(0,n));
  const C=tr.ValueTypeName==='quaternion'?THREE.QuaternionKeyframeTrack:THREE.VectorKeyframeTrack;tracks.push(new C(tr.name,[0,J.dur],v.concat(v)))}
 return tracks.length?new THREE.AnimationClip('wb_approve',J.dur,tracks):null}
/* Alex instance (chars.js alexMake result on the trainer NPC) */
function wbcAlex(){const n=typeof NPC!=='undefined'&&NPC.trainer,c=n&&n.m&&n.m.glb;return c&&c.alex&&c.mixer?c:null}
function wbcEnsure(){const c=wbcAlex();if(!c)return null;if(WBC.inst===c&&WBC.act)return c;
 const clip=wbcBuildClip(c.root,typeof ALEX!=='undefined'?ALEX.clips.idle:null);if(!clip)return null;
 const a=c.mixer.clipAction(clip);a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=false;a.enabled=true;a.setEffectiveWeight(0);a.paused=true;a.play();
 const upd=c.mixer.update.bind(c.mixer);
 c.mixer.update=function(dt){
  if(WBC.playing&&WBC.act===a){const t=a.time,d=clip.duration;let env=Math.min(1,t/WBC_FADE_IN,Math.max(0,(d-t)/WBC_FADE_OUT));env=Math.max(0,env)*(1-Math.min(1,c.w||0));
   a.setEffectiveWeight(env);if(c.A&&c.A.idle)c.A.idle.setEffectiveWeight(c.A.idle.getEffectiveWeight()*(1-env));
   if(t>=d-1e-3){WBC.playing=false;a.paused=true;a.setEffectiveWeight(0)}}
  else if(a.getEffectiveWeight()!==0)a.setEffectiveWeight(0);
  return upd(dt)};
 WBC.inst=c;WBC.act=a;WBC.clip=clip;return c}
function wbcApprove(why){const c=wbcEnsure();if(!c)return false;if(WBC.playing||(c.w||0)>.3)return false;
 const a=WBC.act;a.reset();a.paused=false;a.time=0;a.setEffectiveWeight(0);a.play();WBC.playing=true;WBC.fire++;WBC.last=why||'';WBC.log.push(WBC.last);if(WBC.log.length>20)WBC.log.shift();return true}

/* Shift lead "Monika Frei" (NPC 'sl', simulated person) is a woman: the MakeHuman operator body is male, so she is dressed on the female Alex rig instead
   (stand-in until a dedicated female character exists; no PPE mounts on this rig, she works in the control room). Visual only. */
function wbcMonika(){if(typeof ALEX==='undefined'||!ALEX.src||typeof NPC==='undefined'||typeof alexMake!=='function')return false;const n=NPC.sl;if(!n||!n.m||!n.m.g)return false;
 const old=n.m.glb;if(old&&old.alex)return true;const c=alexMake();c.alexSL=1;c.root.scale.multiplyScalar(.98);
 c.root.traverse(o=>{if(o.isMesh&&o.material){o.material=o.material.clone();if(o.material.color)o.material.color.setHex(0xc9d2de)}});
 if(old&&old.root){n.m.g.remove(old.root);const i=CHR.mix.indexOf(old);if(i>=0)CHR.mix.splice(i,1)}else n.m.g.children.slice().forEach(k=>{k.visible=false});
 n.m.g.add(c.root);CHR.mix.push(c);n.m.glb=c;return true}
if(typeof alexApply==='function'){const a0=alexApply;alexApply=function(){a0();try{wbcMonika()}catch(e){console.warn('monika',e)}}}
if(typeof wbOnCue==='function')wbOnCue(q=>{const sn=typeof wbSnap==='function'?wbSnap():null;if(!sn)return;if(wbcWants(q,sn.mode))wbcApprove(q.name)});
if(typeof wbOnFrame==='function')wbOnFrame(()=>{try{wbcEnsure()}catch(e){console.warn('wbc',e)}});
if(typeof BIO!=='undefined'&&BIO.on)BIO.on('wb101:start',()=>{WBC.playing=false;if(WBC.act){WBC.act.paused=true;WBC.act.setEffectiveWeight(0)}});
if(typeof window!=='undefined')window.WBCDBG={WBC,approve:wbcApprove,ensure:wbcEnsure,wants:wbcWants};
if(typeof module!=='undefined'&&module.exports)module.exports={wbcWants};

/* Audio gate: after a real user gesture the recorded sounds are decoded and signal actually reaches the output bus.
   Measured with an AnalyserNode on the master gain (headless Chrome is muted at the device, not in the graph).
   It proves signal presence and state-driven triggering; it cannot prove what a person hears on a given phone. */
const {open}=require('./harness');
const {hoodSample,hoodSilent}=require('./audio-state');
(async()=>{const h=await open(),{js,wait,sleep,tap,tapXY,down,drag,up,key,check,lerp}=h;let code=0;
try{await h.viewport(1280,800);await h.load(true);
 await check('no audio context is created before a user gesture','!SNDDBG.SFX.ctx');
 await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'start',30000);
 await check('audio context runs after the first real click',async()=>{await wait(()=>js('!!(SNDDBG.SFX.ctx&&SNDDBG.SFX.ctx.state==="running")'),'ctx running',8000);return true});
 await check('recorded sounds decoded (all files in the build)',async()=>{await wait(()=>js('SNDDBG.SND.ok'),'decode',15000);const r=await js('({n:SNDDBG.SND.n,tot:SNDDBG.SND.tot,err:SNDDBG.SND.err})');console.log('   decoded',JSON.stringify(r));return r.n===r.tot&&r.tot>=20&&r.err===0});
 /* meter on the master bus */
 await js('(()=>{const c=SNDDBG.SFX.ctx,a=c.createAnalyser();a.fftSize=2048;SNDDBG.SFX.g.connect(a);window.__an=a;window.__pk=()=>{const d=new Float32Array(a.fftSize);a.getFloatTimeDomainData(d);let p=0,s=0;for(const v of d){p=Math.max(p,Math.abs(v));s+=v*v}return {peak:p,rms:Math.sqrt(s/d.length)}};return true})()');
 const meter=async ms=>{let peak=0,rms=0;const t=Date.now();while(Date.now()-t<ms){const r=await js('__pk()');peak=Math.max(peak,r.peak);rms=Math.max(rms,r.rms);await sleep(60)}return {peak,rms}};
 await check('ventilation loop is audible in the graph while standing still',async()=>{await wait(()=>js('!!SNDDBG.SND.loops.vent&&SNDDBG.SND.loops.vent.g.gain.value>.003'),'recorded ventilation is running',15000);const m=await meter(1500);console.log('   idle',JSON.stringify(m));return m.rms>0.002});
 /* software rendering in CI runs at a few frames per second, so walk until the steps are heard instead of for a fixed time */
 await check('walking with the keyboard plays recorded footsteps',async()=>{const cnt=()=>js('Object.keys(SNDDBG.SND.played).filter(k=>k.startsWith("step_")).reduce((a,k)=>a+SNDDBG.SND.played[k],0)');const n0=await cnt();let peak=0,n=0;for(const k of['KeyS','KeyW','KeyS','KeyW']){await key(k,'down');const m=await meter(5000);peak=Math.max(peak,m.peak);await key(k,'up');n=(await cnt())-n0;if(n>=2)break}console.log('   steps',n,'peak',peak.toFixed(4));return n>=2&&peak>0.02});
 await check('sound toggle silences the master bus and brings it back',async()=>{await js('SNDDBG.toggle();true');await sleep(700);const off=await meter(700);await js('SNDDBG.toggle();true');await sleep(900);const on=await meter(1200);console.log('   off',off.rms.toFixed(5),'on',on.rms.toFixed(5));return off.rms<0.0008&&on.rms>0.002});
 await check('recovery: a suspended context resumes on the next gesture',async()=>{await js('SNDDBG.SFX.ctx.suspend()');await sleep(300);const s0=await js('SNDDBG.SFX.ctx.state');await tapXY(640,400);await sleep(900);const s1=await js('SNDDBG.SFX.ctx.state');return s0==='suspended'&&s1==='running'});
 /* ---- spatial mix, voices, cart, panel. Graph inspection and analyser levels only: this proves signal routing and state, not how it sounds. ---- */
 await check('synthetic voice lines are embedded and found by the hash of the German text',()=>js('(()=>{const V=VXDBG;return V.vxHave("start_1")&&V.vxKind("start_1")==="radio"&&V.vxHave(V.vxCode("Stimmtest. Eins, zwei, drei."))&&V.vxKind(V.vxCode("Stimmtest. Eins, zwei, drei."))==="alex"&&V.vxCode("B3 · Hallo")===V.vxCode("Hallo")})()'));
 await check('Alex welcome line (real game start, guided) is spoken with the built-in voice, not the device voice',async()=>{await wait(()=>js('VXDBG.VX.log&&VXDBG.VX.log.some(l=>l.kind==="alex")||document.querySelector("#uxb.on")==null&&false'),'alex voice',20000);const l=await js('VXDBG.VX.log.filter(l=>l.kind==="alex").map(l=>l.code)');console.log('   alex voice clips played',JSON.stringify(l));return l.length>=1});
 await check('listener and zone follow the player (walking with the keyboard)',async()=>{const a=await js('(()=>{const s=SNDDBG.snapshot(),p=SIMDBG.PL;return {s:s.listener,p:{x:p.x,z:p.z},zone:s.zone}})()');for(const k of ['KeyW','KeyS','KeyA','KeyD']){await key(k,'down');try{await wait(()=>js('Math.hypot(SIMDBG.PL.x-'+a.p.x+',SIMDBG.PL.z-'+a.p.z+')>.35'),'actual movement '+k,4500);break}catch(e){}finally{await key(k,'up')}}await wait(()=>js('(()=>{const s=SNDDBG.snapshot().listener,p=SIMDBG.PL;return s&&Math.hypot(s.x-p.x,s.z-p.z)<.15})()'),'listener catches up to actual position',8000);const b=await js('(()=>{const s=SNDDBG.snapshot(),p=SIMDBG.PL;return {s:s.listener,p:{x:p.x,z:p.z},zone:s.zone}})()');console.log('   start',JSON.stringify(a),'after',JSON.stringify(b));return a.s&&b.s&&Math.abs(b.s.x-b.p.x)<.6&&Math.abs(b.s.z-b.p.z)<.6&&Math.hypot(b.s.x-a.s.x,b.s.z-a.s.z)>.2});
 /* Complete genuine entry safety controls before diagnostic teleports, so a pending LMRA cannot cover the menu. */
 await js('cardPPE();true');await tap('#card [data-cb="0"]');await tap('#card [data-cb="1"]');
 await wait(()=>js('SIMDBG.ppeHas("base")&&document.querySelector("#card").hidden'),'base PPE and closed locker',10000);
 await js('SIMDBG.teleport({x:-6,z:2,fl:0},0);true');
 await wait(()=>js('!!document.querySelector("#card .lm")&&!document.querySelector("#card").hidden'),'entry safety review',20000);
 for(const k of ['task','ppe','exit','chg'])await tap('#card [data-lm="'+k+'"]');
 await tap('#card [data-cb="0"]');await wait(()=>js('!CORPDBG.CP.lmraPend&&document.querySelector("#card").hidden'),'entry safety completed',10000);
 /* DIAGNOSTIC from here: the player is placed with the game's own teleport() and a machine state is set, to put sources at known distances. */
 await check('DIAGNOSTIC: running unit is a positional source; level falls with distance and through walls; stops when the unit stops',async()=>{
  const snapshot=()=>js('SNDDBG.snapshot()');
  // A teleport changes the world immediately, not the audio thread. Poll the actual
  // measured AudioParams rather than treating a fixed wall-clock delay as settlement.
  const settled=async(room,previous)=>wait(async()=>{const s=await snapshot();return hoodSample(s,room,previous)?s:null},'WB1 actual spatial graph settled in '+room,20000).catch(async e=>{console.log('   spatial timeout',room,JSON.stringify(await snapshot()));throw e});
  let near,mid,off;
  await js('(()=>{const E=SIMDBG.E;E.WB1.hood=true;SIMDBG.teleport({x:E.WB1.x+3,z:E.WB1.z+1.5,fl:0},0);return true})()');
  try{
   near=await settled('prod');const L1=near.loops['f:WB1'];
   console.log('   near',JSON.stringify({d:L1.dist,wall:L1.wall,lp:L1.lp,panner:L1.panner,zone:near.zone,gain:L1.gain}));
   await js('(()=>{const E=SIMDBG.E;SIMDBG.teleport({x:E.WB1.x+3,z:E.WB1.z+6.8,fl:0},0);return true})()');
   mid=await settled('corr',near);const L2=mid.loops['f:WB1'];
   console.log('   corridor',JSON.stringify({d:L2.dist,wall:L2.wall,lp:L2.lp,zone:mid.zone,gain:L2.gain}));
  }finally{await js('(()=>{SIMDBG.E.WB1.hood=false;return true})()')}
  off=await wait(async()=>{const s=await snapshot();return hoodSilent(s)?s:null},'WB1 hood actually silent',20000).catch(async e=>{console.log('   hood stop timeout',JSON.stringify(await snapshot()));throw e});
  console.log('   hood off',JSON.stringify(off.loops['f:WB1']||'loop released'));
  return hoodSample(near,'prod')&&hoodSample(mid,'corr',near)&&hoodSilent(off)});
 await check('DIAGNOSTIC: ambience zones differ: hall louder than control room; control room muffled',async()=>{
  await js('SIMDBG.teleport({x:-6,z:2,fl:0},0);true');
  const hall=await wait(()=>js('(()=>{const s=SNDDBG.snapshot();return s.zone==="prod"&&s.loops.vent?.gain>.30?s:null})()'),'production ambience settled',20000);
  await js('SIMDBG.teleport({x:7.5,z:10,fl:0},0);true');
  const sala=await wait(()=>js('(()=>{const s=SNDDBG.snapshot();return s.zone==="sala"&&s.loops.vent?.gain<.10&&s.loops.room?.lp<4000?s:null})()'),'control room gain and low-pass settled',20000).catch(async e=>{console.log('   room timeout snapshot',JSON.stringify(await js('SNDDBG.snapshot()')));throw e});
  const hv=hall.loops.vent.gain,sv=(sala.loops.vent||{gain:0}).gain,sr=sala.loops.room;console.log('   hall',hall.zone,'vent',+hv.toFixed(3),'| control room',sala.zone,'vent',+sv.toFixed(3),'room-tone lp',sr&&Math.round(sr.lp));return hall.zone==='prod'&&sala.zone==='sala'&&hv>sv*3&&sr&&sr.lp<4000});
 await check('cart loop: volume and pitch follow sndCart(speed); silent when no longer called',async()=>{
  const sample=()=>js('(()=>{const l=SNDDBG.SND.loops.cart;return l?{g:l.g.gain.value,r:l.s.playbackRate.value}:null})()');
  let fast,slow;
  await js('(()=>{window.__sp=2;SNDDBG.sndCart(window.__sp);window.__cv=setInterval(()=>SNDDBG.sndCart(window.__sp),100);return true})()');
  try{
   fast=await wait(async()=>{const s=await sample();return s&&s.g>.40&&s.r>1.10?s:null},'cart at 2 m/s settled',20000);
   await js('window.__sp=.6;SNDDBG.sndCart(window.__sp);true');
   slow=await wait(async()=>{const s=await sample();return s&&s.g>0.10&&s.g<.30&&s.r>.85&&s.r<1.0?s:null},'cart at 0.6 m/s settled',20000);
  }catch(e){console.log('   cart timeout snapshot',JSON.stringify(await sample()));throw e}
  finally{await js('(()=>{clearInterval(window.__cv);return true})()')}
  const stopped=await wait(async()=>{const s=await sample();return !s||s.g<.02?{g:s?.g||0}:null},'cart becomes silent after input stops',20000),gone=stopped.g;
  console.log('   2.0 m/s',JSON.stringify(fast),'0.6 m/s',JSON.stringify(slow),'after stop',gone);return fast.g>slow.g&&fast.r>slow.r&&fast.g>.2&&gone<.02});
 await check('DIAGNOSTIC: colleague radio line: band-passed voice, squelch, effects duck while it plays, then recover',async()=>{
  await js('SIMDBG.teleport({x:-6,z:2,fl:0},0);true');await sleep(1200);const pl0=await js('SNDDBG.SND.played.radio_squelch||0');
  await js('VXDBG.vxPlay({code:"isp_fail_2",kind:"radio"});true');await wait(()=>js('!!VXDBG.VX.cur&&VXDBG.VX.cur.kind==="radio"'),'radio voice',8000);await sleep(900);
  const duck=await js('SNDDBG.MX.duck');const m=await meter(900);console.log('   while speaking: duck',duck,JSON.stringify(m));
  await wait(()=>js('!VXDBG.VX.cur'),'radio line end',15000);await sleep(1500);const after=await js('({duck:SNDDBG.MX.duck,sq:SNDDBG.SND.played.radio_squelch||0})');console.log('   after',JSON.stringify(after),'squelch before',pl0);
  return duck===true&&m.rms>.002&&after.duck===false&&after.sq>pl0});
 await check('Audio panel (menu): effects/ambience/voice sliders and reduced intensity, saved in localStorage',async()=>{await tap('#menubtn');await tap('#m5');await wait(()=>js('!!document.querySelector("#mx-sfx")&&!!document.querySelector("#mx-red")'),'mixer controls',8000);await tap('#mx-red');await sleep(300);
  const r=await js('(()=>{let s=null;try{s=JSON.parse(localStorage.getItem("bio-mix-v1"))}catch(e){}return {red:SNDDBG.MX.s.reduced,saved:s,sliders:["sfx","amb","voice"].map(k=>!!document.querySelector("#mx-"+k))}})()');console.log('   ',JSON.stringify(r));return r.red===true&&r.saved&&r.saved.reduced===true&&r.sliders.every(Boolean)});
 await check('no browser errors, no external requests',()=>{if(h.errors.length)console.log('   errors',h.errors.slice(0,3).join(' | ').slice(0,400));return h.errors.length===0&&h.external.length===0});
}catch(e){console.log('ABORT',String(e.message||e).split('\n')[0]);code=1}
finally{console.log(`\nAudio gate: ${h.passed.length} passed, ${h.failed.length} failed`);await h.close();process.exitCode=code||(h.failed.length?1:0)}})();

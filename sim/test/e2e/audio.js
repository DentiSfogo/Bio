/* Audio gate: after a real user gesture the recorded sounds are decoded and signal actually reaches the output bus.
   Measured with an AnalyserNode on the master gain (headless Chrome is muted at the device, not in the graph).
   It proves signal presence and state-driven triggering; it cannot prove what a person hears on a given phone. */
const {open}=require('./harness');
(async()=>{const h=await open(),{js,wait,sleep,tap,tapXY,down,drag,up,key,check,lerp}=h;let code=0;
try{await h.viewport(1280,800);await h.load(true);
 await check('no audio context is created before a user gesture','!SNDDBG.SFX.ctx');
 await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'start',30000);
 await check('audio context runs after the first real click',async()=>{await wait(()=>js('!!(SNDDBG.SFX.ctx&&SNDDBG.SFX.ctx.state==="running")'),'ctx running',8000);return true});
 await check('recorded sounds decoded (all files in the build)',async()=>{await wait(()=>js('SNDDBG.SND.ok'),'decode',15000);const r=await js('({n:SNDDBG.SND.n,tot:SNDDBG.SND.tot,err:SNDDBG.SND.err})');console.log('   decoded',JSON.stringify(r));return r.n===r.tot&&r.tot>=20&&r.err===0});
 /* meter on the master bus */
 await js('(()=>{const c=SNDDBG.SFX.ctx,a=c.createAnalyser();a.fftSize=2048;SNDDBG.SFX.g.connect(a);window.__an=a;window.__pk=()=>{const d=new Float32Array(a.fftSize);a.getFloatTimeDomainData(d);let p=0,s=0;for(const v of d){p=Math.max(p,Math.abs(v));s+=v*v}return {peak:p,rms:Math.sqrt(s/d.length)}};return true})()');
 const meter=async ms=>{let peak=0,rms=0;const t=Date.now();while(Date.now()-t<ms){const r=await js('__pk()');peak=Math.max(peak,r.peak);rms=Math.max(rms,r.rms);await sleep(60)}return {peak,rms}};
 await check('ventilation loop is audible in the graph while standing still',async()=>{await sleep(1500);const m=await meter(1500);console.log('   idle',JSON.stringify(m));return m.rms>0.002&&await js('!!SNDDBG.SND.loops.vent')});
 /* software rendering in CI runs at a few frames per second, so walk until the steps are heard instead of for a fixed time */
 await check('walking with the keyboard plays recorded footsteps',async()=>{const cnt=()=>js('Object.keys(SNDDBG.SND.played).filter(k=>k.startsWith("step_")).reduce((a,k)=>a+SNDDBG.SND.played[k],0)');const n0=await cnt();let peak=0,n=0;for(const k of['KeyS','KeyW','KeyS','KeyW']){await key(k,'down');const m=await meter(5000);peak=Math.max(peak,m.peak);await key(k,'up');n=(await cnt())-n0;if(n>=2)break}console.log('   steps',n,'peak',peak.toFixed(4));return n>=2&&peak>0.02});
 await check('sound toggle silences the master bus and brings it back',async()=>{await js('SNDDBG.toggle();true');await sleep(700);const off=await meter(700);await js('SNDDBG.toggle();true');await sleep(900);const on=await meter(1200);console.log('   off',off.rms.toFixed(5),'on',on.rms.toFixed(5));return off.rms<0.0008&&on.rms>0.002});
 await check('recovery: a suspended context resumes on the next gesture',async()=>{await js('SNDDBG.SFX.ctx.suspend()');await sleep(300);const s0=await js('SNDDBG.SFX.ctx.state');await tapXY(640,400);await sleep(900);const s1=await js('SNDDBG.SFX.ctx.state');return s0==='suspended'&&s1==='running'});
 await check('no browser errors, no external requests',()=>{if(h.errors.length)console.log('   errors',h.errors.slice(0,3).join(' | ').slice(0,400));return h.errors.length===0&&h.external.length===0});
}catch(e){console.log('ABORT',String(e.message||e).split('\n')[0]);code=1}
finally{console.log(`\nAudio gate: ${h.passed.length} passed, ${h.failed.length} failed`);await h.close();process.exitCode=code||(h.failed.length?1:0)}})();

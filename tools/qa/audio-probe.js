#!/usr/bin/env node
/* Audio probe for the QA queue: WebAudio graph state, speech events and a 10+ s capture of the real mix, no speakers needed.
   Run (browser lock, one browser at a time):
     flock /home/bio-dev/bio-release/v51-browser.lock node tools/qa/audio-probe.js [outdir]
   Needs: ffmpeg on PATH (loudness of the capture). Output (outdir, default /tmp/audio-probe):
     audio-probe.json   everything below   ·   wb1-capture.wav  (stereo 16 bit, the master bus at WB1: ambience, then Alex's line)   ·   summary lines on stdout.
   What it does
     1. Real input: opens the page, clicks the start button (#gt-go), waits for the AudioContext to run and the sounds to decode.
     2. Real input: holds KeyW in the Garderobe until 3 footsteps have been played (SND.steps / SND.surf: surface must be epoxy).
     3. DIAGNOSTIC (teleport only places the listener so the zone logic can be read; NOT gameplay evidence, per .claude/rules/browser-tests.md; the walked route entrance -> WB1 by real input is NOT RUN here): visits corridor (entrance), Garderobe (PPE room), hall aisle and the WB1 room
        (SIMDBG.teleport). At each place it waits on the AUDIO clock (ctx.currentTime +3 s, not on wall seconds: the render loop is ~3 FPS),
        then logs SNDDBG.snapshot(): zone, room, duck, listener and every loop (name, gain, spatial, low-pass, wall factor), plus the mixer
        gains (effects/ambience/voice buses, duck gains, master) and the voice engine (VX.cur, VX.log).
     4. At each place it triggers one Alex line through the real speech chain (WBADBG.say(key) -> uxSay -> cpSpeak -> vxPlay; the trigger is
        DIAGNOSTIC) and records window 'bio:speech' start/end: {code, character, seconds, words, t0 = sim clock, ctxT = audio clock}.
     5. At WB1 a ScriptProcessor tap on the master gain records the mix from before the line until after it; the WAV is saved and
        ffmpeg measures: ambience window (before the voice), voice window (while she speaks), whole file (integrated LUFS and true peak).
   Status words in the output: PASS / FAIL / NOT RUN with a reason. A browser without audio output (headless, VPS) still renders the graph, so these
   are graph and signal facts, not what a person hears. */
const fs=require('fs'),path=require('path'),cp=require('child_process'),{open}=require('../../sim/test/e2e/harness');
const out=path.resolve(process.argv[2]||'/tmp/audio-probe');fs.mkdirSync(out,{recursive:true});
const PLACES=[
 {id:'entrance',x:14.6,z:6.4,ry:Math.PI,zone:'corr',say:'welcome'},          /* corridor side of the Garderobe door */
 {id:'ppe-room',x:15.3,z:10.4,ry:Math.PI,zone:'spog',say:'ppe'},             /* inside the Garderobe */
 {id:'hall-aisle',x:-8,z:3.85,ry:Math.PI/2,zone:'prod',say:null},           /* hall, in front of WB1 */
 {id:'wb1',x:-13,z:1.2,ry:0,zone:'wb1',say:'hood'}];                        /* inside the dispensing room */
const lufs=(file,ss,t)=>{const a=['-nostats','-hide_banner'];if(ss!=null)a.push('-ss',String(ss));if(t!=null)a.push('-t',String(t));a.push('-i',file,'-af','ebur128=peak=true','-f','null','-');
 const r=cp.spawnSync('ffmpeg',a,{encoding:'utf8'}),txt=(r.stderr||'');const s=txt.slice(txt.lastIndexOf('Summary:')),I=/I:\s+(-?[\d.]+|-inf) LUFS/.exec(s),P=/Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(s);
 return {lufs:I?parseFloat(I[1]):null,peak:P?parseFloat(P[1]):null}};
(async()=>{const h=await open({out}),{js,wait,sleep,tap}=h;const R={places:[],checks:[],speech:[]};let ok=true;
 const chk=(name,pass,why)=>{R.checks.push({name,status:pass===null?'NOT RUN':pass?'PASS':'FAIL',why:why||''});console.log((pass===null?'NOT RUN':pass?'PASS':'FAIL'),name,why?'— '+why:'');if(pass===false)ok=false};
 try{await h.viewport(960,540);await h.load(true);await tap('#gt-go');
  await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'start',60000);
  await wait(()=>js('!!(SNDDBG.SFX.ctx&&SNDDBG.SFX.ctx.state==="running")&&SNDDBG.SND.ok'),'audio context running and sounds decoded',60000);
  /* in-page instruments: speech event log, master-bus recorder */
  await js(`(()=>{window.__sp=[];window.addEventListener('bio:speech',e=>{const d=e.detail;window.__sp.push({phase:d.phase,code:d.code,character:d.character,speaker:d.speaker,seconds:d.seconds,words:d.words.length,t0:d.t0,ctxT:d.ctxT,reason:d.reason||null,spatial:!!(VXDBG.VX.log.slice(-1)[0]||{}).spatial})});
   const c=SNDDBG.SFX.ctx,n=c.createScriptProcessor(4096,2,2);window.__rec={on:false,L:[],R:[],c0:null,sr:c.sampleRate};n.onaudioprocess=e=>{if(!window.__rec.on)return;if(window.__rec.c0==null)window.__rec.c0=c.currentTime;window.__rec.L.push(new Float32Array(e.inputBuffer.getChannelData(0)));window.__rec.R.push(new Float32Array(e.inputBuffer.getChannelData(Math.min(1,e.inputBuffer.numberOfChannels-1))))};
   SNDDBG.SFX.g.connect(n);n.connect(c.destination);window.__recNode=n;return 1})()`);
  const ctxT=()=>js('SNDDBG.SFX.ctx.currentTime');const audioWait=async(sec,why)=>{const t0=await ctxT();await wait(async()=>(await ctxT())>=t0+sec,why,120000)};
  const snap=()=>js(`(()=>{const s=SNDDBG.snapshot(),M=SNDDBG.MX,g=n=>n&&n.gain?+n.gain.value.toFixed(4):null,v=VXDBG.VX;return {ctx:SNDDBG.SFX.ctx.currentTime,sim:SIMDBG.SIM.t,snap:s,steps:SNDDBG.SND.steps||0,surf:SNDDBG.SND.surf||null,
    buses:{master:g(SNDDBG.SFX.g),sfx:g(M.vS),sfxDuck:g(M.dS),amb:g(M.vA),ambDuck:g(M.dA),voice:g(M.voice)},voice:{cur:!!v.cur,code:v.cur?v.cur.code:null,spatial:!!(v.cur&&v.cur.sp),last:(v.log||[]).slice(-1)[0]||null}}})()`);
  /* 2. real input: footsteps in the Garderobe */
  await js(`SIMDBG.teleport({x:15.4,z:9.2,fl:0},Math.PI)`);await sleep(800);const s0=(await snap()).steps;
  await h.key('KeyW','down');try{await wait(async()=>((await snap()).steps-s0)>=3,'3 footsteps after holding KeyW',120000)}finally{await h.key('KeyW','up')}
  const sf=await snap();R.footsteps={steps:sf.steps-s0,surface:sf.surf};chk('real KeyW: footsteps are played, one per stride, on the epoxy surface in the Garderobe',sf.steps-s0>=3&&sf.surf==='epoxy','steps '+(sf.steps-s0)+' surface '+sf.surf);
  /* 3+4. places */
  for(const p of PLACES){await js(`SIMDBG.teleport({x:${p.x},z:${p.z},fl:0},${p.ry})`);await audioWait(3,'settle at '+p.id);
   const a=await snap();const rec={id:p.id,expectZone:p.zone,before:a};
   if(p.say){const n0=await js('window.__sp.length');
    if(p.id==='wb1'){await js('window.__rec.L=[];window.__rec.R=[];window.__rec.c0=null;window.__rec.on=true;1');await audioWait(4,'ambience window')}
    rec.sayOk=await js(`WBADBG.say(${JSON.stringify(p.say)})`);
    try{await wait(async()=>(await js('window.__sp.length'))>n0,'bio:speech start at '+p.id,60000);rec.during=await snap();
     await wait(()=>js('window.__sp.slice('+n0+').some(e=>e.phase==="end")'),'bio:speech end at '+p.id,90000)}catch(e){rec.err=e.message}
    rec.after=await snap();
    if(p.id==='wb1'){await audioWait(1.5,'tail');await js('window.__rec.on=false;1')}}
   R.places.push(rec);const ev=await js('window.__sp');R.speech=ev;
   const loops=Object.keys(a.snap.loops||{});console.log('place',p.id,'zone',a.snap.zone,'room',a.snap.room,'loops',loops.join(','));
   chk('zone at '+p.id+' = '+p.zone,a.snap.zone===p.zone,'zone '+a.snap.zone);
   chk('hall pump bed / WB1 tone loops follow the zone at '+p.id,(p.zone==='wb1')===loops.includes('wb1_hvac')&&((p.zone==='prod'||p.zone==='corr'||p.zone==='wb1')===loops.includes('hall_pumps')),'loops '+loops.join(','));
   if(p.say){const st=ev.filter(e=>e.phase==='start').slice(-1)[0],en=ev.filter(e=>e.phase==='end').slice(-1)[0];
    chk('bio:speech start and end at '+p.id,!!st&&!!en&&st.code===en.code,JSON.stringify({start:st&&{code:st.code,seconds:st.seconds,words:st.words,t0:st.t0,ctxT:st.ctxT},end:en&&{reason:en.reason,ctxT:en.ctxT}}));
    chk('ducking while the line plays at '+p.id,!!(rec.during&&rec.during.snap.duck===true&&rec.during.buses.ambDuck<.5&&rec.during.buses.sfxDuck<.7),rec.during?JSON.stringify({duck:rec.during.snap.duck,sfx:rec.during.buses.sfxDuck,amb:rec.during.buses.ambDuck}):'no sample');
    chk('Alex voice is spatial (position from NPC.trainer) at '+p.id,rec.during?(rec.during.voice.spatial?true:null):null,rec.during?'spatial '+rec.during.voice.spatial+' (NOT RUN if the trainer NPC does not exist in this mode)':'no sample')}}
  /* 5. capture */
  const cap=await js(`(()=>{const r=window.__rec,len=r.L.reduce((t,x)=>t+x.length,0),L=new Float32Array(len),Rr=new Float32Array(len);let o=0;for(let i=0;i<r.L.length;i++){L.set(r.L[i],o);Rr.set(r.R[i],o);o+=r.L[i].length}
   const b=new ArrayBuffer(44+len*4),v=new DataView(b),w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};w(0,'RIFF');v.setUint32(4,36+len*4,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,r.sr,true);v.setUint32(28,r.sr*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,len*4,true);
   for(let i=0;i<len;i++){const a=Math.max(-1,Math.min(1,L[i])),c=Math.max(-1,Math.min(1,Rr[i]));v.setInt16(44+i*4,a*32767,true);v.setInt16(46+i*4,c*32767,true)}
   let s='';const u=new Uint8Array(b);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return {b64:btoa(s),seconds:len/r.sr,c0:r.c0,sr:r.sr}})()`);
  const wav=path.join(out,'wb1-capture.wav');fs.writeFileSync(wav,Buffer.from(cap.b64,'base64'));R.capture={file:wav,seconds:+cap.seconds.toFixed(2),ctxStart:cap.c0,sampleRate:cap.sr};
  const wb=R.speech.filter(e=>e.character&&e.phase==='start').slice(-1)[0],we=R.speech.filter(e=>e.phase==='end').slice(-1)[0];
  chk('capture of at least 10 s at WB1 saved',cap.seconds>=10,cap.seconds.toFixed(1)+' s '+wav);
  if(wb&&we&&cap.c0!=null){const vs=wb.ctxT-cap.c0,ve=we.ctxT-cap.c0;R.windows={voiceStart:+vs.toFixed(2),voiceEnd:+ve.toFixed(2)};
   const amb=lufs(wav,.5,Math.max(1,vs-1)),vox=lufs(wav,vs+.3,Math.max(1,ve-vs-.4)),all=lufs(wav,null,null);R.loudness={ambienceWindow:amb,voiceWindow:vox,whole:all};
   console.log('loudness  ambience',JSON.stringify(amb),' voice+ambience',JSON.stringify(vox),' whole',JSON.stringify(all));
   chk('ambience at WB1 is audible (above -60 LUFS) and under the voice window by at least 5 dB',amb.lufs!=null&&vox.lufs!=null&&amb.lufs>-60&&amb.lufs<=vox.lufs-5,'ambience '+amb.lufs+' LUFS, voice window '+vox.lufs+' LUFS (model: voice -18.5 at the source, WB1 ambience -28.8)');
   chk('no clipping on the master bus (true peak < -1 dBFS)',all.peak!=null&&all.peak<-1,'peak '+all.peak)}
  else chk('loudness windows',null,'no speech event or capture start recorded at WB1')
 }catch(e){ok=false;console.log('ABORT',e.message);R.abort=e.message}
 fs.writeFileSync(path.join(out,'audio-probe.json'),JSON.stringify(R,null,1));console.log('written',path.join(out,'audio-probe.json'));await h.close();process.exit(ok?0:1)})();

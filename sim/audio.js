/* Procedural industrial sound design. NOT field recordings or a calibrated acoustic model. */
const SFX={on:true,ctx:null,g:null,ambient:null,voices:{},last:{},lastSync:0,volume:.5};
const sfxClamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function sfxMachine(v){const r=sfxClamp(Number(v.rpm)||0,0,1600),flow=Math.max(0,Number(v.flow)||0);
 if(v.type==='reac')return {drive:v.agit?r/300:0,hiss:v.h2On||v.busy?.kind==='inert'?.18:0,flow:flow>0?.3:0,freq:35+r*.12};
 if(v.type==='cent')return {drive:r/1200,hiss:v.busy?.kind==='inert'?.15:0,flow:0,freq:32+r*.16};
 if(v.type==='nut')return {drive:v.rot?.35:0,hiss:v.blow?.6:0,flow:v.fv?.12:0,freq:48};
 if(v.type==='dry')return {drive:v.screw?.28:0,hiss:0,flow:v.vac&&v.vacReady?.65:0,freq:54};
 if(v.type==='dose')return {drive:v.dosing&&!v.held?.22:0,hiss:0,flow:v.dosing&&!v.held?.18:0,freq:65};
 if(v.type==='wb')return {drive:v.hood?.18:0,hiss:0,flow:v.hood?.16:0,freq:55};
 return {drive:0,hiss:0,flow:0,freq:40}}
function sfxBuffer(seconds){const c=SFX.ctx,b=c.createBuffer(1,Math.ceil(c.sampleRate*seconds),c.sampleRate),d=b.getChannelData(0);let state=0;for(let i=0;i<d.length;i++){state=state*.87+(Math.random()*2-1)*.13;d[i]=state*2}return b}
function sfxLoop(fq,q,out){const c=SFX.ctx,n=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();n.buffer=SFX.buffer;n.loop=true;f.type='bandpass';f.frequency.value=fq;f.Q.value=q;g.gain.value=0;n.connect(f);f.connect(g);g.connect(out);n.start();return {n,f,g}}
function sfxInit(){if(SFX.ctx){if(SFX.on&&SFX.ctx.state==='suspended')SFX.ctx.resume().catch(()=>{});return}try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const c=SFX.ctx=new C();SFX.failed=false;SFX.g=c.createGain();SFX.g.gain.value=SFX.on?SFX.volume:0;
 const lim=c.createDynamicsCompressor();lim.threshold.value=-20;lim.ratio.value=5;SFX.g.connect(lim);lim.connect(c.destination);SFX.buffer=sfxBuffer(4);SFX.ambient=sfxLoop(360,.65,SFX.g);
 if(c.state==='suspended')c.resume().catch(()=>{});document.addEventListener('visibilitychange',()=>{if(document.hidden)c.suspend().catch(()=>{});else if(SFX.on)c.resume().catch(()=>{})});
 }catch(e){SFX.ctx=null;SFX.on=false;SFX.failed=true}}
function sfxToggle(){SFX.on=!SFX.on;if(SFX.on)sfxInit();if(SFX.g)SFX.g.gain.setTargetAtTime(SFX.on?SFX.volume:0,SFX.ctx.currentTime,.08)}
function sfxVoice(id){if(SFX.voices[id])return SFX.voices[id];const c=SFX.ctx,g=c.createGain(),pan=typeof c.createStereoPanner==='function'?c.createStereoPanner():c.createGain();g.gain.value=0;g.connect(pan);pan.connect(SFX.g);const o=c.createOscillator(),m=c.createGain(),h=c.createOscillator(),hm=c.createGain();
 o.type='triangle';h.type='sine';m.gain.value=0;hm.gain.value=0;o.connect(m);h.connect(hm);m.connect(g);hm.connect(g);o.start();h.start();
 return SFX.voices[id]={g,pan,o,m,h,hm,air:sfxLoop(1100,.65,g),motor:sfxLoop(190,1.2,g)}}
function sfxSync(){const c=SFX.ctx;if(!c||!SFX.on||c.state!=='running')return;const now=c.currentTime;if(now-SFX.lastSync<.12)return;SFX.lastSync=now;
 const active=GM.started&&!GM.over,room=FLD.loc||'spog';const amb=room==='prod'?.12:room==='sala'?.035:.055;
 SFX.ambient.g.gain.setTargetAtTime(active?amb:0,now,.4);
 for(const id of Object.keys(E)){const v=E[id],a=sfxMachine(v),level=a.drive+a.hiss+a.flow;if(!level&&!SFX.voices[id])continue;const w=sfxVoice(id),dx=v.x-PL.x,dz=(v.z||0)-PL.z,dy=(v.fl-PL.fl)*4.5,dist=Math.hypot(dx,dz,dy),atten=(room==='prod'?1:.2)*(v.fl===PL.fl?1:.12)/(1+dist*.17+dist*dist*.016);
 w.g.gain.setTargetAtTime(active?atten:0,now,.25);if(w.pan.pan)w.pan.pan.setTargetAtTime(sfxClamp((dx*Math.cos(PL.ry)-dz*Math.sin(PL.ry))/Math.max(2,dist),-1,1),now,.18);
 w.o.frequency.setTargetAtTime(a.freq,now,.25);w.h.frequency.setTargetAtTime(a.freq*2.03,now,.25);w.m.gain.setTargetAtTime(sfxClamp(a.drive,0,1)*.11,now,.25);w.hm.gain.setTargetAtTime(sfxClamp(a.drive,0,1)*.025,now,.25);w.motor.g.gain.setTargetAtTime(sfxClamp(a.drive,0,1)*.12,now,.25);w.air.g.gain.setTargetAtTime((a.hiss+a.flow)*.16,now,.18)
 }}
function tone(f,d,type,v,slide,delay){const c=SFX.ctx;if(!c||!SFX.on||c.state!=='running')return;const at=c.currentTime+(delay||0),o=c.createOscillator(),g=c.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,at);if(slide)o.frequency.exponentialRampToValueAtTime(slide,at+d);g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(v||.08,at+.009);g.gain.exponentialRampToValueAtTime(.0001,at+d);o.connect(g);g.connect(SFX.g);o.start(at);o.stop(at+d+.02);o.onended=()=>{o.disconnect();g.disconnect()}}
function noise(d,fq,v,q){const c=SFX.ctx;if(!c||!SFX.on||c.state!=='running')return;const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(),now=c.currentTime;s.buffer=SFX.buffer;f.type='bandpass';f.frequency.value=fq;f.Q.value=q||1;g.gain.setValueAtTime(.0001,now);g.gain.linearRampToValueAtTime(v,now+.009);g.gain.exponentialRampToValueAtTime(.0001,now+d);s.connect(f);f.connect(g);g.connect(SFX.g);s.start(now,Math.random()*2,d);s.onended=()=>{s.disconnect();f.disconnect();g.disconnect()}}
function sfx(k){if(!SFX.ctx||!SFX.on)return;const now=performance.now();if(SFX.last[k]&&now-SFX.last[k]<(k==='alarm'?1400:65))return;SFX.last[k]=now;
 if(k==='step'){noise(.12,170,.16,1);noise(.07,900,.06,1.5)}else if(k==='stepm'){noise(.09,1300,.12,3);tone(220,.11,'triangle',.025,155)}
 else if(k==='click')noise(.035,2400,.06,3);else if(k==='valve'){noise(.29,800,.12,1.4);tone(95,.10,'triangle',.04,65)}
 else if(k==='ok')noise(.035,1500,.04,1.8);else if(k==='deny')tone(230,.18,'triangle',.07,160);
 else if(k==='alarm'){tone(780,.18,'triangle',.13);tone(780,.18,'triangle',.13,null,.34);tone(780,.18,'triangle',.13,null,.68)}
 else if(k==='dev')tone(430,.22,'sine',.07);else if(k==='radio'){noise(.15,2100,.09,2);noise(.06,3200,.04,3)}
 else if(k==='lift'){tone(48,1.5,'triangle',.10,62);noise(1.4,160,.06,.8)}}
/* ================= MIXER: pure logic (no Web Audio here, so it can be tested in Node) =================
   The Web Audio graph that uses these functions is in sounds.js (spatial sources, ambience zones, ducking, sliders)
   and voices.js (voice lines). Everything below is an approximation chosen to sound plausible; it is NOT an acoustic
   simulation of any real building and has not been calibrated against measurements. */
const MXD={ref:2,roll:1.15,floor:4.5};
/* distance gain: identical to the Web Audio PannerNode 'inverse' model that the sources use */
const mxDist=(d,ref=MXD.ref,roll=MXD.roll)=>{d=Math.max(Number(d)||0,ref);return ref/(ref+roll*(d-ref))};
const mxDist3=(a,b)=>Math.hypot(a.x-b.x,((a.fl||0)-(b.fl||0))*MXD.floor,(a.z||0)-(b.z||0));
/* ambience per area: v = ventilation level in the hall tone, r = room tone, lp = low-pass of the room tone (Hz).
   The control room (sala) is the quietest, the production hall the loudest; upper floors count as the hall. */
const MXZ={prod:{v:.34,r:0,lp:16000},corr:{v:.12,r:.07,lp:5200},sala:{v:.02,r:.05,lp:2400},spog:{v:.03,r:.08,lp:3800},lab:{v:.04,r:.10,lp:4200},mag:{v:.06,r:.07,lp:4200}};
const mxZone=(room,fl)=>MXZ[fl>0?'prod':room]||MXZ.corr;
/* walls and floors between a source and the listener: gain factor and low-pass cut-off (Hz) */
function mxOcc(sRoom,sFl,lRoom,lFl){const fl=Math.abs((sFl||0)-(lFl||0));let g=1,lp=18000;
 if(fl){g*=Math.pow(.2,fl);lp=Math.min(lp,fl>1?420:650)}
 const sr=sFl>0?'prod':sRoom,lr=lFl>0?'prod':lRoom;
 if(sr!==lr){const hall=sr==='prod'||lr==='prod',open=hall&&(sr==='corr'||lr==='corr');g*=open?.55:hall?.32:.4;lp=Math.min(lp,open?2600:1500)}
 return {g,lp}}
/* footstep surfaces (sounds.js sfx hook): one existing take set per surface, the cadence comes from the player's stride (world.js bob phase, ux.js guide walk).
   epoxy = Garderobe, corridor, WB1 (assets/sfx-wb101/step_epoxy); grating = upper floors and stairs (step_metal); tile = control room and lab (stand-in: the concrete takes,
   pitched up 2 semitones and a little lighter, there is no tile recording); concrete = the rest (hall, store). v = gain, rate = playback rate factor. */
const MXSTEP={epoxy:{s:'step_epoxy',pick:0,v:.85,rate:1},grating:{s:'step_metal',pick:4,v:.52,rate:1},tile:{s:'step_concrete',pick:4,v:.55,rate:1.12},concrete:{s:'step_concrete',pick:4,v:.62,rate:1}};
function mxSurface(room,fl,stairs,epoxy){if(fl>0||stairs)return 'grating';if(epoxy)return 'epoxy';if(room==='lab'||room==='sala')return 'tile';return 'concrete'}
/* doors that exist as openings: sound sources sit at the opening, not at the player. The Garderobe leaf is held open against the corridor wall, the material-lock door of
   WB1 is fixed decoration in the Marble shell and WB1 itself is an open bay (no leaf): nothing moves, so only the Garderobe threshold is played automatically. */
const MXDOORS={spog:{x:14.6,z:8.2,fl:0,n:'Garderobe door'},lock:{x:-15.65,z:-1.0,fl:0,n:'material-lock door WB1'}};
/* door state events (contract for World/Gameplay): BIO.emit('door:state',{id:'spog'|'lock', state:'opening'|'closing'|'refused'|'open'|'closed'}).
   Only the transitions make a sound: opening -> open, closing -> close, refused (interlock denies the open request, PPE incomplete) -> interlock buzz at the door. */
function mxDoorCue(e){if(!e||!MXDOORS[e.id])return null;return e.state==='opening'?'open':e.state==='closing'?'close':e.state==='refused'?'refuse':null}
/* voice over everything else: duck effects and ambience while a voice line plays */
const mxDuck=(on,reduced)=>on?{sfx:reduced?.45:.6,amb:reduced?.3:.42}:{sfx:1,amb:1};
/* user mix: sliders 0..1.5 and the reduced-intensity switch (lower peaks, calmer machinery) */
const MXS0={sfx:1,amb:1,voice:1,reduced:false};
function mxClean(o){const r=Object.assign({},MXS0);if(o&&typeof o==='object'){for(const k of['sfx','amb','voice']){const v=Number(o[k]);if(isFinite(v))r[k]=Math.max(0,Math.min(1.5,v))}r.reduced=o.reduced===true}return r}
const mxPack=s=>JSON.stringify(mxClean(s));
const mxUnpack=str=>{try{return mxClean(JSON.parse(str))}catch(e){return mxClean(null)}};
const mxScale=s=>({sfx:s.sfx*(s.reduced?.7:1),amb:s.amb*(s.reduced?.5:1),voice:s.voice,alarm:s.reduced?.55:1,step:s.reduced?.75:1});
/* voice lines: a recording is found by a hash of the German text about to be spoken (codes of colleague lines are their own) */
const vxNorm=s=>String(s==null?'':s).replace(/\s+/g,' ').trim();
const vxStrip=s=>vxNorm(s).replace(/^[A-Z]{1,4}\d+ · /,'');
function vxCode(text){const s=vxStrip(text);let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return 'v'+(h>>>0).toString(16).padStart(8,'0')}
/* user upload (blob URL) beats the built-in clip; null if there is none */
/* order: 1. user upload (rec)  2. ElevenLabs/studio files assets/voice/el/<code>.mp3 (ASSET.voice_el_<code>)  3. built-in Piper file assets/voice/<code>.mp3 (ASSET.voice_<code>)
   (4. device speechSynthesis is the caller's fallback when this returns null) */
const vxLookup=(code,rec,assets)=>(rec&&rec[code])||(assets&&(assets['voice_el_'+code]||assets['voice_'+code]))||null;
if(typeof module!=='undefined')module.exports={MXSTEP,mxSurface,MXDOORS,mxDoorCue,sfxMachine,sfxClamp,MXD,mxDist,mxDist3,MXZ,mxZone,mxOcc,mxDuck,MXS0,mxClean,mxPack,mxUnpack,mxScale,vxNorm,vxStrip,vxCode,vxLookup};

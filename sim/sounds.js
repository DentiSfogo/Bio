/* ================= SOUND: recorded effects, spatial mix, ambience zones, voice bus =================
   Recorded sounds (CC0; provenance and licence of every file in assets/audio/manifest.json and LICENSES.md) replace the
   synthesised ones wherever a suitable recording exists. If a file is missing or the browser cannot decode it, the old
   synthesised sound stays: the game is never silent because of that.

   What this file does
   - Bus layout:  effects -> duck -> effects volume -+
                  ambience -> duck -> ambience volume +-> master (SFX.g) -> limiter -> output
                  voices (voices.js) -> voice volume -+
   - Equipment is a positional source (PannerNode, inverse distance, HRTF on desktop / equal-power on touch devices).
     Walls and floors are approximated by mxOcc() in audio.js: gain factor + low-pass per source, smoothed over time.
     This is an approximation for training feel, not an acoustic simulation, and nothing here is calibrated.
   - Machinery is only heard while the engine state says it runs (agitator rpm, centrifuge speed, transfer flow, vacuum, hood).
   - Ambience zones (hall / corridor / control room / changing room / lab / store) cross-fade; the control room is the quietest.
   - Voices duck effects and ambience. Sliders for effects / ambience / voices and the reduced-intensity switch are in the
     Audio panel (menu) and persist in localStorage 'bio-mix-v1'; the master slider is the existing volume of that panel.
   - Declared stand-ins (e.g. agitator = kitchen mixer, centrifuge = industrial fan) are listed in assets/audio/LICENSES.md.
     Nothing here is a recording of real Lonza equipment.

   PUBLIC for other modules (documented contract):
     sndCart(speed,pos)   call every frame while a cart is rolling. speed in m/s (0 = standing); pos optional {x,z,fl}
                          (default: at the player's hands). The loop's volume and pitch follow the speed; if the call stops
                          for 0.4 s the cart falls silent. Without any call the old rule (heavy cart + player moving) applies. */
const SND={buf:{},meta:{},n:0,tot:0,ok:false,busy:false,loops:{},played:{},bus:null,room:'',last:0,err:0};
function mxLoad(){try{return mxUnpack(localStorage.getItem('bio-mix-v1'))}catch(e){return mxClean(null)}}
const MX={s:mxLoad(),sfx:null,amb:null,voice:null,dS:null,dA:null,vS:null,vA:null,vV:null,duck:false,zone:'',cartV:0,cartPos:null,cartAt:0,last:{x:0,z:0,fl:0,ry:0},nan:0};
function mxSave(){try{localStorage.setItem('bio-mix-v1',mxPack(MX.s))}catch(e){}}
/* buses, created once with the AudioContext */
function mxInit(){const c=SFX.ctx;if(!c||MX.sfx||!SFX.g)return;const G=()=>c.createGain();
 MX.sfx=G();MX.dS=G();MX.vS=G();MX.amb=G();MX.dA=G();MX.vA=G();MX.voice=G();
 MX.sfx.connect(MX.vS);MX.vS.connect(MX.dS);MX.dS.connect(SFX.g);
 MX.amb.connect(MX.vA);MX.vA.connect(MX.dA);MX.dA.connect(SFX.g);MX.voice.connect(SFX.g);mxApply(true)}
function mxApply(now){const c=SFX.ctx;if(!c||!MX.sfx)return;const sc=mxScale(MX.s),t=c.currentTime,set=(g,v)=>now?(g.gain.value=v):g.gain.setTargetAtTime(v,t,.08);
 set(MX.vS,sc.sfx);set(MX.vA,sc.amb);set(MX.voice,sc.voice)}
function mxDuckSet(on){const c=SFX.ctx;if(!c||!MX.sfx||MX.duck===on)return;MX.duck=on;const d=mxDuck(on,MX.s.reduced),t=c.currentTime,tc=on?.06:.5;MX.dS.gain.setTargetAtTime(d.sfx,t,tc);MX.dA.gain.setTargetAtTime(d.amb,t,tc)}
function mxSet(k,v){MX.s=mxClean(Object.assign({},MX.s,{[k]:v}));mxSave();mxApply()}
/* listener = the player's head */
function mxListener(c,now){const L=c.listener,x=PL.x,z=PL.z,y=(typeof PL.y==='number'?PL.y:PL.fl*MXD.floor)+(PL.eye||1.68),fx=-Math.sin(PL.ry),fz=-Math.cos(PL.ry);
 if(![x,y,z,fx,fz].every(isFinite)){MX.nan++;return}
 if(L.positionX){const s=(p,v)=>p.setTargetAtTime(v,now,.05);s(L.positionX,x);s(L.positionY,y);s(L.positionZ,z);s(L.forwardX,fx);s(L.forwardY,0);s(L.forwardZ,fz);s(L.upX,0);s(L.upY,1);s(L.upZ,0)}
 else{try{L.setPosition(x,y,z);L.setOrientation(fx,0,fz,0,1,0)}catch(e){}}}
const mxRoomOf=p=>p.fl>0?'prod':roomOf({x:p.x,z:p.z||0,fl:p.fl||0});
/* a source at a place in the plant: low-pass (walls) -> gain (walls) -> panner (distance, direction) -> bus */
function mxSpatial(c,pos,bus){const lp=c.createBiquadFilter(),og=c.createGain(),pn=c.createPanner();lp.type='lowpass';lp.frequency.value=18000;lp.Q.value=.5;
 pn.panningModel=(!matchMedia('(pointer:coarse)').matches&&!MX.s.reduced)?'HRTF':'equalpower';pn.distanceModel='inverse';pn.refDistance=MXD.ref;pn.rolloffFactor=MXD.roll;pn.maxDistance=1e4;pn.coneInnerAngle=360;
 const y=(pos.fl||0)*MXD.floor+1.2;if(pn.positionX){pn.positionX.value=pos.x;pn.positionY.value=y;pn.positionZ.value=pos.z||0}else pn.setPosition(pos.x,y,pos.z||0);
 lp.connect(og);og.connect(pn);pn.connect(bus);return {in:lp,lp,og,pn,pos}}
/* walls and floors between this source and the player, smoothed (so crossing a door fades instead of jumping) */
function mxOccApply(S,c,now,tc){const o=mxOcc(mxRoomOf(S.pos),S.pos.fl||0,MX.room,PL.fl);S.lp.frequency.setTargetAtTime(o.lp,now,tc||.25);S.og.gain.setTargetAtTime(o.g,now,tc||.25);return o}
/* expected loudness of a source (distance and walls), used to skip inaudible sources */
const mxAudible=pos=>{const o=mxOcc(mxRoomOf(pos),pos.fl||0,MX.room,PL.fl);return mxDist(mxDist3(pos,{x:PL.x,z:PL.z,fl:PL.fl}))*o.g};

function sndInit(){if(SND.busy||SND.ok)return;const c=SFX.ctx;if(!c)return;mxInit();let meta={};try{meta=JSON.parse(ASSET.snd_meta||'{}')}catch(e){}SND.meta=meta;const names=Object.keys(meta).filter(k=>ASSET['snd_'+k]);SND.tot=names.length;if(!names.length)return;SND.busy=true;
 SND.bus=MX.sfx||c.createGain();if(!MX.sfx)SND.bus.connect(SFX.g);
 for(const k of names){try{const b64=ASSET['snd_'+k].split(',')[1],bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
   const done=buf=>{SND.buf[k]=buf;if(++SND.n+SND.err>=SND.tot)SND.ok=SND.n>0},fail=()=>{SND.err++;if(SND.n+SND.err>=SND.tot)SND.ok=SND.n>0};const p=c.decodeAudioData(u.buffer,done,fail);if(p&&p.catch)p.catch(()=>{})}catch(e){SND.err++}}}
const sndPick=(base,n)=>{const last=SND.pick||(SND.pick={});let i;do{i=1+Math.floor(Math.random()*n)}while(n>1&&last[base]===i);last[base]=i;return base+'_'+i};
/* one-shot; o.pos = place in the plant (spatial, walls, distance), o.bus = 'amb' for ambience, o.v volume, o.rate pitch */
function sndPlay(name,o){o=o||{};const c=SFX.ctx,b=SND.buf[name];if(!c||!b||!SFX.on||c.state!=='running')return false;mxInit();
 let aud=1;if(o.pos){aud=mxAudible(o.pos);if(aud*(o.v==null?1:o.v)<.004)return true}
 const s=c.createBufferSource(),g=c.createGain(),bus=o.bus==='amb'?MX.amb:(SND.bus||MX.sfx);s.buffer=b;s.playbackRate.value=o.rate||1;g.gain.value=(o.v==null?1:o.v);
 let sp=null;if(o.pos){sp=mxSpatial(c,o.pos,bus);g.connect(sp.in);mxOccApply(sp,c,c.currentTime,.001)}else g.connect(bus);
 s.connect(g);const m=SND.meta[name],off=m&&b.duration>m[1]+.015?.02506:0;s.start(c.currentTime+(o.delay||0),off);
 s.onended=()=>{try{s.disconnect();g.disconnect();if(sp){sp.lp.disconnect();sp.og.disconnect();sp.pn.disconnect()}}catch(e){}};SND.played[name]=(SND.played[name]||0)+1;SND.last=performance.now();return true}
/* loop kept alive for as long as it is needed: volume follows state, pitch follows rpm; pos = spatial, o.bus 'amb'|'sfx', o.lp = low-pass Hz */
function sndLoop(key,name,vol,rate,pos,o){o=o||{};const c=SFX.ctx,b=SND.buf[name];if(!c||!b)return;let L=SND.loops[key];const now=c.currentTime,aud=pos?mxAudible(pos):1,v=vol*aud;
 if(!L){if(v<.003)return;mxInit();const s=c.createBufferSource(),g=c.createGain(),bus=o.bus==='sfx'?(SND.bus||MX.sfx):MX.amb;s.buffer=b;s.loop=true;const m=SND.meta[name],off=m&&b.duration>m[1]+.015?.02506:0;if(m){s.loopStart=off;s.loopEnd=off+m[1]}g.gain.value=0;s.connect(g);
  let sp=null,lp=null;if(pos){sp=mxSpatial(c,pos,bus);g.connect(sp.in)}else{lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=o.lp||18000;g.connect(lp);lp.connect(bus)}
  s.start(now,off+Math.random()*(m?m[1]*.8:0));L=SND.loops[key]={s,g,sp,lp,name,q:0,pos:pos||null};SND.played[name]=(SND.played[name]||0)+1}
 L.g.gain.setTargetAtTime(vol,now,.22);L.s.playbackRate.setTargetAtTime(rate||1,now,.3);
 if(L.sp)mxOccApply(L.sp,c,now,.25);else if(L.lp&&o.lp)L.lp.frequency.setTargetAtTime(o.lp,now,.6);
 L.q=v<.003?L.q+1:0;L.live=1;if(L.q>25)sndKill(key)}
function sndKill(key){const L=SND.loops[key];if(!L)return;try{L.s.stop();L.s.disconnect();L.g.disconnect();if(L.lp)L.lp.disconnect();if(L.sp){L.sp.lp.disconnect();L.sp.og.disconnect();L.sp.pn.disconnect()}}catch(e){}delete SND.loops[key]}
/* door leaf moved by the game (World/Gameplay call this when a leaf really opens or closes): sndDoor('spog'|'lock','open'|'close'); sound at the door's position (MXDOORS).
   Nothing calls it today: both leaves are static (see audio.js MXDOORS). Stand-in sample: 'door' (close = as is, open = latch release, lower and slower). */
function sndDoor(id,state){const d=MXDOORS[id];if(!d||(state!=='open'&&state!=='close'))return false;const sc=mxScale(MX.s);return sndPlay('door',state==='close'?{v:.34*sc.step,pos:d}:{v:.2*sc.step,rate:.85,pos:d})}
/* the door leaf is driven by the game: BIO 'door:state' (audio.js mxDoorCue). From the first event on, the automatic threshold sound of the Garderobe is off (the leaf's own sound replaces it). */
function sndDoorEvent(e){const cue=mxDoorCue(e);if(!cue)return false;SND.doorEvents=true;const sc=mxScale(MX.s),d=MXDOORS[e.id];
 if(cue==='refuse')return SND.buf.interlock_buzz?sndPlay('interlock_buzz',{v:.45*sc.step,pos:d}):false;return sndDoor(e.id,cue)}
if(typeof BIO!=='undefined'&&BIO.on)BIO.on('door:state',e=>{try{sndDoorEvent(e)}catch(x){console.error('door sound',x)}});
/* cart: see the contract at the top of this file */
function sndCart(speed,pos){MX.cartV=Math.max(0,Number(speed)||0);MX.cartPos=pos||null;MX.cartAt=performance.now()}
function sndCartState(){if(performance.now()-MX.cartAt<400)return {v:MX.cartV,pos:MX.cartPos};
 const roll=typeof cartHeavy==='function'&&cartHeavy()&&PL.mv>.3&&!PL.lift;return {v:roll?Math.min(2.2,PL.mv*.7):0,pos:null}}
function sndSync(){const c=SFX.ctx;if(!c||!SFX.on||c.state!=='running')return;const now=c.currentTime;if(now-SFX.lastSync<.12)return;SFX.lastSync=now;const act=GM.started&&!GM.over;mxInit();
 MX.room=PL.fl>0?'prod':roomOf(PL);try{mxListener(c,now)}catch(e){}
 /* synthesised machine sounds stay silent: the recordings speak */
 if(SFX.ambient)SFX.ambient.g.gain.setTargetAtTime(0,now,.3);for(const id in SFX.voices)SFX.voices[id].g.gain.setTargetAtTime(0,now,.2);
 for(const k in SND.loops)SND.loops[k].live=0;
 mxDuckSet(typeof VX!=='undefined'&&!!VX.cur);if(typeof vxSpatialTick==='function')vxSpatialTick();
 if(act){const wz=typeof wbaZone==='function'?wbaZone(PL):null,zn=wz||mxZone(MX.room,PL.fl),sc=mxScale(MX.s);
  /* ambience: hall tone + room tone per area, cross-faded as you walk (gain and filter are smoothed) */
  sndLoop('vent','vent_loop',zn.v,.94,null,{bus:'amb'});sndLoop('room','vent_loop',zn.r,1.22,null,{bus:'amb',lp:zn.lp});MX.zone=wz?'wb1':Object.keys(MXZ).find(k=>MXZ[k]===zn)||'';
  /* slice: dedicated Garderobe HVAC room tone once the generated loop exists (assets/sfx-wb101/garderobe_hvac_loop.mp3) */
  if(SND.buf.garderobe_hvac_loop){const gh=MX.zone==='spog'?.6:0;if(gh>0||SND.loops.spog_hvac)sndLoop('spog_hvac','garderobe_hvac_loop',gh,1,null,{bus:'amb'})}
  /* slice: WB1 room tone and the distant pump bed of the hall (room ambience from approved files, see wb101-audio.js); both follow the listener's zone */
  if(typeof wbaBedGain==='function'){const bk=MX.zone==='wb1'||MX.zone==='prod'||MX.zone==='corr'?MX.zone:'',bg=wbaBedGain(bk);
   if(SND.buf[WBA_HALL_BED.sample]&&(bg>0||SND.loops.hall_pumps))sndLoop('hall_pumps',WBA_HALL_BED.sample,bg,WBA_HALL_BED.rate,null,{bus:'amb',lp:WBA_HALL_BED.lp});
   if(SND.buf[WBA_WB1_TONE.sample]&&(MX.zone==='wb1'||SND.loops.wb1_hvac))sndLoop('wb1_hvac',WBA_WB1_TONE.sample,MX.zone==='wb1'?WBA_WB1_TONE.vol:0,WBA_WB1_TONE.rate,null,{bus:'amb'})}
  for(const id of Object.keys(E)){const v=E[id],a=sfxMachine(v),pos={x:v.x,z:v.z||0,fl:v.fl},r=sfxClamp(Number(v.rpm)||0,0,1600);
   if(a.drive>0||SND.loops['d:'+id]){const cen=v.type==='cent',nm=cen?'centrifuge_loop':v.type==='reac'||v.type==='nut'||v.type==='dry'?'agitator_loop':'pump_loop';sndLoop('d:'+id,nm,sfxClamp(a.drive,0,1)*(cen?.7:.6),cen?.7+r/2000:v.type==='reac'?.8+r/900:1,pos)}
   if(a.hiss>0||SND.loops['h:'+id])sndLoop('h:'+id,'gas_hiss',a.hiss*.9,1,pos);
   /* flow: liquid transfer, vacuum pump of the dryer; the extraction hood is an air movement, played with the ventilation recording (stand-in) */
   if(a.flow>0||SND.loops['f:'+id]){const wb=v.type==='wb';const dn=wb&&SND.buf.booth_downflow_loop;sndLoop('f:'+id,dn?'booth_downflow_loop':wb?'vent_loop':v.type==='dry'?'pump_loop':'liquid_flow',a.flow*(dn?2.2:wb?1.1:.8),wb&&!dn?1.5:1,pos)}}
  const cs=sndCartState();if(cs.v>.12||SND.loops.cart)sndLoop('cart','cart',cs.v>.12?.5*Math.pow(Math.min(1,cs.v/1.8),.8):0,Math.max(.8,Math.min(1.3,.82+cs.v*.16)),cs.pos,{bus:'sfx'});
  if(PL.lift||SND.loops.lift)sndLoop('lift','lift',PL.lift?.5:0,1,null,{bus:'sfx'});
  /* a door falls shut behind you when you change room */
  const rr=MX.room,shut=x=>x==='spog'||x==='sala'||x==='mag';if(SND.room&&rr!==SND.room&&(shut(rr)||shut(SND.room))){const dp=rr==='spog'||SND.room==='spog'?MXDOORS.spog:null;if(!(dp&&SND.doorEvents))sndPlay('door',dp?{v:.34*sc.step,pos:dp}:{v:.34*sc.step});if(SND.buf.interlock_buzz&&dp&&!SND.doorEvents)sndPlay('interlock_buzz',{v:.3*sc.step,delay:.12,pos:dp})}SND.room=rr}
 /* WB-101 station loops (sim/wb101-audio.js): kept alive from the controller state, same rules as the machine loops above */
 if(act&&typeof wbaSync==='function'){try{wbaSync(now,act)}catch(e){console.error('wba sync',e)}}
 for(const k in SND.loops){const L=SND.loops[k];if(!L.live){L.g.gain.setTargetAtTime(0,now,.2);L.q++;if(L.q>25)sndKill(k)}}}
/* slice: epoxy floors (Garderobe, corridor, the closed WB1 room) get the epoxy footstep, every other floor keeps the concrete takes */
function sndEpoxy(){if(MX.room==='spog'||MX.room==='corr')return true;const w=typeof E!=='undefined'&&E.WB1;return !!(w&&PL.fl===(w.fl||0)&&Math.hypot(PL.x-w.x,PL.z-(w.z||0))<7)}
/* ---- hooks: same names as before, with the recording when there is one ---- */
{const s0=sfx,sync0=sfxSync,init0=sfxInit;
 const ONE={valve:['valve_turn',.9],radio:['radio_squelch_2',.6],alarm:['alarm',.75]};
 /* footsteps: cadence comes from the walking animation (world.js); surface from where you are (grating/stairs vs. floor);
    the sound follows the walking speed, and never repeats the same take twice in a row */
 const FLOOR={prod:1,corr:.85,lab:.7,sala:.65,spog:.7,mag:.8};
 sfx=function(k){if(SND.ok&&SFX.on&&SFX.ctx&&SFX.ctx.state==='running'){const now=performance.now(),sc=mxScale(MX.s);
   if(k==='step'||k==='stepm'){if(SFX.last[k]&&now-SFX.last[k]<65)return;SFX.last[k]=now;const spd=sfxClamp((PL.mv||2)/3.2,.55,1.25),surf=k==='stepm'?1:(FLOOR[MX.room]||.85);
    /* surface per floor material (audio.js mxSurface): epoxy / grating / tile / concrete, one stride = one step sound (the caller counts the stride) */
    const sk=k==='stepm'?'grating':mxSurface(MX.room,PL.fl,false,!!(SND.buf.step_epoxy&&sndEpoxy())),T=MXSTEP[sk],nm=T.pick?sndPick(T.s,T.pick):T.s;SND.surf=sk;SND.steps=(SND.steps||0)+1;
    if(sndPlay(nm,{v:T.v*surf*sc.step*(.8+.25*spd),rate:T.rate*(.94+Math.random()*.12)*(k==='stepm'?1:.98+.05*spd)}))return}
   else if(ONE[k]&&SND.buf[ONE[k][0]]&&!(k==='valve'&&typeof ASMR!=='undefined'&&ASMR.id)){if(SFX.last[k]&&now-SFX.last[k]<(k==='alarm'?1400:65))return;SFX.last[k]=now;if(sndPlay(ONE[k][0],{v:ONE[k][1]*(k==='alarm'?sc.alarm:1),rate:k==='valve'?.95+Math.random()*.1:1}))return}}
  s0(k)};
 sfxSync=function(){if(!SND.ok){sync0();return}sndSync()};
 sfxInit=function(){init0();try{sndInit()}catch(e){}}}
if(typeof aPlay==='function'){const a0=aPlay,MAP={valve:['valve_turn',.9],clamp:['clamp',.95],door:['locker',.7],drum:['drum_set',.75],powder:['bag_rustle',.75],paper:['paper',.6],sheet:['paper',.5],glass:['glass',.55],zipfab:['zipper_cloth',.65],zip:['zipper_cloth',.6],helmet:['helmet_on',.7]};
 aPlay=function(k,d){const m=MAP[k];if(m&&SND.ok&&sndPlay(m[0],{v:m[1],rate:.96+Math.random()*.08})){if(typeof ASMR!=='undefined'){ASMR.n++;ASMR.lastK=k}return true}return a0(k,d)}}

/* ---- voices: recorded line if there is one (voices.js), otherwise the device voice as before ---- */
/* cpSpeak(text, rate, o): o = {chan, npc, speaker} from the speech director (sim/speech.js). Without a cast recording the device voice
   is used only if VXCFG.device is true (default false: a robotic system voice must not stand in for a cast character). */
if(typeof cpSpeak==='function'){const sp0=cpSpeak;
 cpSpeak=function(tx,rate,o){o=o||{};if(typeof CP!=='undefined'&&CP.vox&&SFX.on&&typeof vxHave==='function'){const code=vxCode(tx);if(vxHave(code)&&vxPlay({code,kind:vxKind(code),speaker:o.speaker,npc:o.npc,chan:o.chan,text:tx}))return true}
  return (typeof VXCFG==='undefined'||VXCFG.device)?sp0(tx,rate):false}}
/* radio from the shift system: the squelch click stays as the "key pressed" sound; if the German line has a recording it follows */
/* crew messages (sim/crew.js crewSay -> shiftRadio with the colleague's name) are voiced once, by voSay when the card is shown */
if(typeof shiftRadio==='function'){const sr0=shiftRadio;
 shiftRadio=function(from,it,de,level){const n0=typeof SHIFT!=='undefined'?SHIFT.radio.length:0;sr0.apply(this,arguments);try{const crew=typeof OPS==='object'&&Object.values(OPS).some(o=>String(from).indexOf(o.name)===0);if(!crew&&typeof SHIFT!=='undefined'&&SHIFT.radio.length>n0&&typeof CP!=='undefined'&&CP.vox&&SFX.on&&typeof vxHave==='function'){const code=vxCode(de);if(vxHave(code))vxPlay({code,kind:'radio',open:false,delay:.38,speaker:vxWho(code)||'LS',chan:'radio'})}}catch(e){}}}

/* ---- Audio panel: sliders for effects / ambience / voices and the reduced-intensity switch ---- */
if(typeof cpAudio==='function'){const au0=cpAudio;
 cpAudio=function(){au0();try{const box=$('#card .au');if(!box||box.querySelector('.au-mix'))return;const sl=(id,l,v)=>`<label class="au-row"><span>${l}</span><input type="range" id="${id}" min="0" max="150" step="5" value="${Math.round(v*100)}"></label>`;
  const d=document.createElement('div');d.className='au-mix';
  d.innerHTML=sl('mx-sfx',acL('Effetti','Effekte'),MX.s.sfx)+sl('mx-amb',acL('Ambiente e macchine','Umgebung und Maschinen'),MX.s.amb)+sl('mx-voice',acL('Voci','Stimmen'),MX.s.voice)
   +`<div class="au-tg"><button class="lmq ${MX.s.reduced?'on':''}" id="mx-red" style="grid-column:1/-1"><span>${acL('Intensità ridotta · meno picchi e rumore di macchine','Reduzierte Intensität · weniger Spitzen und Maschinenlärm')}</span></button></div>`;
  box.insertBefore(d,box.querySelector('.au-t')||null);
  for(const k of['sfx','amb','voice']){const e=$('#mx-'+k);if(e){e.oninput=ev=>mxSet(k,+ev.target.value/100);e.onchange=()=>{if(k==='sfx')sfx('click')}}}
  $('#mx-red').onclick=e=>{mxSet('reduced',!MX.s.reduced);e.currentTarget.classList.toggle('on',MX.s.reduced)}}catch(e){console.error('mixer panel',e)}}}
window.SNDDBG={SND,sndPlay,sndInit,SFX,toggle:()=>sfxToggle(),MX,sndCart,sndDoor,sndDoorEvent,
 /* graph inspection for tests: listener, zone and every loop with its place, expected distance gain and wall factor */
 snapshot:()=>{const c=SFX.ctx,L=c&&c.listener,o={state:c&&c.state,zone:MX.zone,room:MX.room,duck:MX.duck,mix:MX.s,listener:L&&L.positionX?{x:L.positionX.value,y:L.positionY.value,z:L.positionZ.value}:null,loops:{}};
  for(const k in SND.loops){const l=SND.loops[k];o.loops[k]={name:l.name,gain:l.g.gain.value,spatial:!!l.sp,panner:l.sp?l.sp.pn.panningModel:null,pos:l.pos,lp:l.sp?l.sp.lp.frequency.value:l.lp?l.lp.frequency.value:null,wall:l.sp?l.sp.og.gain.value:null,
   dist:l.pos?mxDist3(l.pos,{x:PL.x,z:PL.z,fl:PL.fl}):null}}return o}};

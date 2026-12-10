/* ================= WB-101 AUDIO: station soundscape + Alex lines (Audio/Characters specialist) =================
   Everything audible at the weighing station is derived from the ONE controller state (wbSnap() / bus 'wb101:event'):
   no timers, no random values and no wall clock decide WHAT sounds or WHEN. Pulse patterns (alarm) are counted in
   VIRTUAL controller seconds, so a paused game is silent and a replay of the same inputs gives the same cue list.
   Sound design: generated station sounds (assets/sfx-wb101, Scenario ElevenLabs SFX v3, processed; own manifest) for feeder
   fine/coarse, booth downflow, stable beep and label printer; CC0 stand-ins (assets/audio) for container handling and glass;
   procedural synthesis for scanner, rejection and alarm tones and as fallback when a file is missing. Nothing is a recording of real equipment. All sources go through the spatial graph and the mixer buses
   of sounds.js (effects slider, reduced-intensity switch, voice ducking, walls and distance).

   Exam mode: no success jingles, no tolerance feedback. A neutral "reading stable" tick is the balance's own indicator
   (it fires for any stable reading, right or wrong); rejection tones stay (reasons stay visible too); Alex says nothing.

   Alex lines: WBTXT.next[key].alex are shown by wb101-game.js through the existing Alex card (uxSay) and spoken only if a cast
   recording exists (found by the text hash; wbaVoiceInstall() runs at session start). Recording drop-in without code changes: put assets/voice/el/<id>.mp3 (id = WBTXT.voice[].id, e.g. wb_ppe.mp3) and
   run node build.js; wbaVoiceInstall() aliases it to the text hash the voice engine looks up. Without a file the line is
   subtitle-only (no device voice, no fake audio).

   Public (tests, QA): WBA (pure logic), window.WBADBG {log(), state()}.                                                  */

/* ---------- pure logic (Node-testable: sim/test/regression-wb101-audio.js) ---------- */
/* feeder vibration: one generated loop per rate (assets/sfx-wb101); the level follows the ACTUAL feed, never the request */
const WBA_FEED={off:{vol:0,rate:1,sample:null},fine:{vol:.4,rate:1,sample:'feeder_fine_loop'},coarse:{vol:.45,rate:1,sample:'feeder_coarse_loop'}};
const WBA_FEED_SAMPLES=['feeder_fine_loop','feeder_coarse_loop'];
const WBA_ALARM={ack:5};                        /* quiet reminder period after acknowledge, virtual seconds; the active alarm is a loop */
const WBA_ALARM_LOOP={vol:.7,rate:1,sample:'alarm_loop'};
/* MIX POLICY (measured file loudness x gain, before distance and walls; Alex's voice recordings are -18.5 LUFS):
   one-shot cues <= -21 LUFS (<= -19.5 for the critical rejection), loops <= -24 LUFS, the alarm loop <= -21 LUFS, ambience bed per zone (sum) <= -24 LUFS.
   While Alex speaks the effects bus is ducked another 4.4 dB and ambience 7.5 dB (sounds.js mxDuck). Checked in sim/test/regression-wb101-audio.js against the
   'lufs' field of assets/audio/manifest.json and assets/sfx-wb101/manifest.json. cue -> [sample, gain]. */
const WBA_VOL={container_place:['container_place',.8],container_lift:['container_lift',.7],key:['key_press',.6],scan:['scanner_chirp',.45],print:['label_printer',.7],shield:['shield_slide',.6],
 stable:['balance_stable_beep',.3],stable_ok:['balance_stable_beep',.3],deny:['input_rejected',.38],deny_critical:['input_rejected',.45],alarm_ack:['alarm_ack',.5],alarm_ack_reminder:['alarm_ack',.3]};
const WBA_POLICY={cue:-21,cue_critical:-19.5,loop:-24,alarm_loop:-21,bed:-24,voice:-18.5};
/* ambience beds that are not tied to a machine: dedicated room tone of the WB1 dispensing room and the distant pump bed of the production hall.
   Both are ROOM AMBIENCE (stand-ins from the approved files, declared in assets/audio/LICENSES.md); no process value is derived from them. */
const WBA_WB1={x0:-16.30,x1:-10.75,z0:-1.00,z1:3.35};
const WBA_ZONE_WB1={v:.14,r:.1,lp:3200};                     /* hall ventilation muffled by the room walls, quiet HVAC tone */
const WBA_WB1_TONE={sample:'garderobe_hvac_loop',vol:.5,rate:.9};
const WBA_HALL_BED={sample:'pump_loop',rate:.8,lp:650,gain:{prod:.1,corr:.03,wb1:.02}};   /* distant pumps behind the walls, low-passed */
function wbaInWb1(p){return !!p&&(p.fl||0)===0&&p.x>WBA_WB1.x0&&p.x<WBA_WB1.x1&&p.z>WBA_WB1.z0&&p.z<WBA_WB1.z1}
/* zone of the listener: the WB1 room has its own tone, everything else follows mxZone (audio.js) */
function wbaZone(p){return wbaInWb1(p)?WBA_ZONE_WB1:null}
function wbaBedGain(zone){return WBA_HALL_BED.gain[zone]||0}
const WBA_SAY_GAP=20;                           /* the same Alex line is not repeated within 20 virtual seconds */
/* cue -> where it sounds */
const WBA_CUE_AT={container_place:'plate',container_lift:'plate',scan:'supply',print:'printer',shield:'shield',stable:'terminal',stable_ok:'terminal',
 deny:'terminal',deny_critical:'terminal',key:'terminal',alarm_ack:'terminal',alarm_ack_reminder:'terminal',alarm_clear:'terminal'};
/* cues that confirm correctness: never in exam mode */
const WBA_GUIDED_ONLY=['stable_ok'];

/* event (controller record) -> cues. Only what the controller accepted/rejected; nothing is invented. */
function wbaEventCues(e,mode){
 if(!e)return [];const out=[];
 if(e.accepted){
  if(e.action==='placeContainer'&&e.outcome==='container_on_pan')out.push('container_place');
  else if(e.action==='removeContainer'&&e.outcome==='container_removed')out.push('container_lift');
  else if(e.action==='viewLabel')out.push('scan');
  else if(e.action==='applyLabel')out.push('print');
  else if(e.action==='shield'&&(e.outcome==='shield_open'||e.outcome==='shield_closed'||e.outcome==='shield_closed_cause_cleared'))out.push('shield');
  else if(e.action==='sensor_alarm'&&e.outcome==='cleared')out.push('alarm_clear');
  if(e.action==='ack'&&e.actor==='operator')out.push('alarm_ack');
  if(e.origin==='hmi'&&e.actor==='operator')out.push('key')}      /* a button pressed on the HMI terminal */
 else if(e.actor==='operator')out.push(e.critical?'deny_critical':'deny');
 return mode==='exam'?out.filter(c=>!WBA_GUIDED_ONLY.includes(c)):out}

const wbaAlarmState=sn=>!sn||!sn.balance||!sn.balance.alarm?'off':sn.balance.acknowledged?'ack':'active';
/* per-frame state -> cues. mem is the previous result (start with wbaMem()); returns {cues,mem}. */
const wbaMem=()=>({stable:false,alarm:'off',pulse:-1,t0:0});
function wbaStep(mem,sn,mode){
 mem=mem||wbaMem();const cues=[],next={stable:mem.stable,alarm:mem.alarm,pulse:mem.pulse,t0:mem.t0};if(!sn||!sn.balance)return {cues,mem:next};
 /* reading became stable while weighing, with material in the container and the feeder stopped */
 const weighing=!!sn.balance.actual&&sn.target&&sn.target.fillU>0&&sn.feed.actual==='off'&&!sn.balance.alarm;
 const stable=!!sn.stable&&weighing;
 if(stable&&!mem.stable)cues.push(mode!=='exam'&&sn.inTolerance?'stable_ok':'stable');
 next.stable=stable;
 /* alarm by state: the active alarm is a loop (wbaLoops); after the acknowledge the cause may remain: a quiet reminder every
    WBA_ALARM.ack VIRTUAL seconds, so a paused game is silent */
 const al=wbaAlarmState(sn);
 if(al==='off'){next.alarm='off';next.pulse=-1}
 else if(al!==mem.alarm){next.alarm=al;next.pulse=0;next.t0=sn.seconds}
 else if(al==='ack'){const idx=Math.floor((Math.round(sn.seconds*10)-Math.round(mem.t0*10))/10/WBA_ALARM.ack+1e-9);if(idx!==mem.pulse){next.pulse=idx;cues.push('alarm_ack_reminder')}}
 return {cues,mem:next}}

/* continuous sounds: feeder vibration level follows the actual feed, extraction hum follows the controller's hood switch */
function wbaLoops(sn){
 if(!sn||!sn.feed)return {feed:WBA_FEED.off,hood:false,alarm:{vol:0,rate:1,sample:null}};
 const live=!sn.paused,f=live?WBA_FEED[sn.feed.actual]||WBA_FEED.off:WBA_FEED.off;
 return {feed:f,hood:!!sn.hood,alarm:live&&wbaAlarmState(sn)==='active'?WBA_ALARM_LOOP:{vol:0,rate:1,sample:null}}}

/* Alex: the line to show now (guided mode only, once per change of the expected step) */
function wbaAlex(mem,sn){
 if(!sn||sn.mode!=='guided'||!sn.hint)return null;mem.said=mem.said||{};
 const k=sn.hint,t=mem.said[k];if(t!=null&&sn.seconds-t<WBA_SAY_GAP&&sn.seconds>=t)return null;
 mem.said[k]=sn.seconds;return k}

/* voice manifest: id -> text hash (vxCode, audio.js) -> file name for a later recording */
function wbaVoiceManifest(txt,vxCodeFn){
 return (txt&&txt.voice||[]).map(v=>({id:v.id,text:v.text,code:vxCodeFn(v.text),file:'assets/voice/el/'+v.id+'.mp3'}))}
/* recordings are normally ingested under the text hash (assets/voice/el/<code>.mp3, ASSET.voice_el_<code>); a file named by line id is aliased to the hash. Returns the number of lines that have a recording by either name */
function wbaVoiceAlias(man,assets,meta){
 let n=0;if(!assets)return 0;
 for(const m of man){const a=assets['voice_el_'+m.id]||assets['voice_el_'+m.code];if(!a)continue;n++;if(!assets['voice_el_'+m.code])assets['voice_el_'+m.code]=a;
  if(meta&&!meta[m.code])meta[m.code]=['alex',0,'Alex']}
 return n}
if(typeof module!=='undefined')module.exports={wbaLineText,WBA_VOL,WBA_POLICY,WBA_WB1,WBA_ZONE_WB1,WBA_WB1_TONE,WBA_HALL_BED,wbaInWb1,wbaZone,wbaBedGain,WBA_ALARM_LOOP,WBA_FEED,WBA_FEED_SAMPLES,WBA_ALARM,WBA_SAY_GAP,WBA_CUE_AT,WBA_GUIDED_ONLY,wbaEventCues,wbaAlarmState,wbaMem,wbaStep,wbaLoops,wbaAlex,wbaVoiceManifest,wbaVoiceAlias};

/* ---------- Web Audio glue (browser only) ---------- */
const WBA={mem:wbaMem(),alex:{},log:[],lastMode:null,voiceFound:0};
const wbaPos=k=>{try{const a=typeof WB3D!=='undefined'&&WB3D.anchor&&WB3D.anchor[k];if(a&&isFinite(a.x))return {x:a.x,z:a.z||0,fl:0}}catch(e){}
 const w=typeof E!=='undefined'&&E.WB1;return w?{x:w.x,z:w.z||0,fl:w.fl||0}:null};
function wbaLog(cue,played){WBA.log.push({cue,played:!!played,t:typeof wbSnap==='function'&&wbSnap()?wbSnap().seconds:null});if(WBA.log.length>120)WBA.log.shift()}
/* one cue = a few scheduled sources behind one spatial chain, all on the effects bus (sliders, ducking, reduced mode apply) */
function wbaSeq(pos,items,v){const c=SFX.ctx;if(!c||!SFX.on||c.state!=='running'||typeof mxInit!=='function')return false;mxInit();if(!MX.sfx)return false;
 if(pos&&mxAudible(pos)*(v==null?1:v)<.004)return true;
 const bus=MX.sfx;let sp=null,inp=bus;if(pos){sp=mxSpatial(c,pos,bus);mxOccApply(sp,c,c.currentTime,.001);inp=sp.in}
 const t0=c.currentTime,nodes=[];let end=0;
 items.forEach((it,i)=>{const at=t0+(it.at||0),g=c.createGain();g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(it.v,at+.008);g.gain.exponentialRampToValueAtTime(.0001,at+it.d);g.connect(inp);
  let s;if(it.n){s=c.createBufferSource();const f=c.createBiquadFilter();s.buffer=SFX.buffer;f.type='bandpass';f.frequency.value=it.f;f.Q.value=it.q||1;s.connect(f);f.connect(g);nodes.push(f);s.start(at,(i*.37)%2,it.d+.02)}
  else{s=c.createOscillator();s.type=it.type||'sine';s.frequency.setValueAtTime(it.f,at);if(it.f2)s.frequency.exponentialRampToValueAtTime(it.f2,at+it.d);s.connect(g);s.start(at);s.stop(at+it.d+.02)}
  nodes.push(s,g);end=Math.max(end,(it.at||0)+it.d+.03)});
 const last=nodes[nodes.length-2];if(last)last.onended=()=>{try{for(const n of nodes)n.disconnect();if(sp){sp.lp.disconnect();sp.og.disconnect();sp.pn.disconnect()}}catch(e){}};
 return true}
const wbaTone=(f,d,type,v,at,f2)=>({f,d,type,v,at,f2});
const wbaNz=(f,d,v,at,q)=>({n:1,f,d,v,at,q});
function wbaRec(name,o){return typeof sndPlay==='function'&&typeof SND!=='undefined'&&SND.buf&&SND.buf[name]&&sndPlay(name,o)}
function wbaPlay(cue){const V=k=>WBA_VOL[k];
 const pos=wbaPos(WBA_CUE_AT[cue]==='terminal'?'terminal':WBA_CUE_AT[cue]);let ok=false;const sc=typeof mxScale==='function'&&typeof MX!=='undefined'?mxScale(MX.s):{alarm:1,step:1};
 switch(cue){
  case 'container_place':ok=wbaRec(V('container_place')[0],{v:V('container_place')[1]*sc.step,pos})||wbaRec('drum_set',{v:.5*sc.step,rate:1.3,pos})||wbaSeq(pos,[wbaNz(180,.16,.12,0,1),wbaTone(95,.12,'triangle',.06,0,60)]);break;
  case 'container_lift':ok=wbaRec(V('container_lift')[0],{v:V('container_lift')[1]*sc.step,pos})||wbaRec('drum_set',{v:.3*sc.step,rate:1.45,pos})||wbaSeq(pos,[wbaNz(260,.12,.07,0,1.2)]);break;
  case 'key':ok=wbaRec(V('key')[0],{v:V('key')[1],pos})||wbaSeq(pos,[wbaNz(2400,.03,.05,0,3)]);break;
  case 'scan':ok=wbaRec(V('scan')[0],{v:V('scan')[1],pos})||wbaSeq(pos,[wbaTone(1900,.045,'square',.035,0),wbaTone(2500,.06,'square',.035,.07)]);break;
  case 'print':{ok=wbaRec(V('print')[0],{v:V('print')[1],pos});if(!ok){const it=[wbaTone(150,.9,'sawtooth',.018,0,120)];for(let i=0;i<9;i++)it.push(wbaNz(2600,.04,.07,.06+i*.1,3));ok=wbaSeq(pos,it);wbaRec('paper',{v:.3,rate:1.1,pos,delay:.95})}break}
  case 'shield':ok=wbaRec(V('shield')[0],{v:V('shield')[1],pos})||wbaRec('glass',{v:.45,rate:.9,pos})||wbaSeq(pos,[wbaNz(1400,.1,.08,0,2),wbaTone(240,.1,'triangle',.04,0,170)]);break;
  case 'stable':ok=wbaRec(V('stable')[0],{v:V('stable')[1],pos})||wbaSeq(pos,[wbaTone(1320,.07,'sine',.05,0)]);break;
  case 'stable_ok':ok=wbaRec(V('stable_ok')[0],{v:V('stable_ok')[1],pos});if(ok)wbaRec(V('stable_ok')[0],{v:V('stable_ok')[1],pos,rate:1.335,delay:.24});else ok=wbaSeq(pos,[wbaTone(1320,.08,'sine',.05,0),wbaTone(1760,.1,'sine',.05,.1)]);break;
  case 'deny':ok=wbaRec(V('deny')[0],{v:V('deny')[1],pos})||wbaSeq(pos,[wbaTone(230,.18,'triangle',.07,0,160)]);break;
  case 'deny_critical':ok=wbaRec(V('deny_critical')[0],{v:V('deny_critical')[1],rate:.8,pos})&&wbaRec(V('deny_critical')[0],{v:V('deny_critical')[1],rate:.8,pos,delay:.3})||wbaSeq(pos,[wbaTone(260,.16,'triangle',.08,0,180),wbaTone(200,.2,'triangle',.08,.2,130)]);break;
  case 'alarm_ack':ok=wbaRec(V('alarm_ack')[0],{v:V('alarm_ack')[1]*sc.alarm,pos})||wbaSeq(pos,[wbaTone(520,.22,'triangle',.05*sc.alarm,0)]);break;
  case 'alarm_ack_reminder':ok=wbaRec(V('alarm_ack_reminder')[0],{v:V('alarm_ack_reminder')[1]*sc.alarm,rate:.85,pos})||wbaSeq(pos,[wbaTone(520,.22,'triangle',.04*sc.alarm,0)]);break;
  case 'alarm_clear':ok=wbaSeq(pos,[wbaTone(660,.12,'sine',.04,0)]);break}
 wbaLog(cue,ok);return ok}

/* Alex: the card is the existing one; the recording (if any) is found by the text hash */
function wbaVoiceInstall(){
 try{if(typeof WBTXT==='undefined'||typeof vxCode!=='function'||typeof ASSET==='undefined')return 0;
  const man=wbaVoiceManifest(WBTXT,vxCode);WBA.manifest=man;
  const meta=typeof vxElMeta==='function'?vxElMeta():null;WBA.voiceFound=wbaVoiceAlias(man,ASSET,meta);return WBA.voiceFound}catch(e){return 0}}
/* text of a spoken line by key: 'label' / 'wb_label' -> the WBTXT.voice entry (the recorded text), else the step's Alex line in WBTXT.next, else the entrance/gowning
   line in WBE_TXT (sim/wb101-game.js: badge, tuta, scarpe, casco, occhiali, guanti; same shape, passed as `ent`) */
function wbaLineText(txt,key,ent){if(!key)return null;const k=key.replace(/^wb_/,''),id='wb_'+k,v=txt&&(txt.voice||[]).find(x=>x.id===id),e=txt&&txt.next&&txt.next[k],g=ent&&ent[k];return v?v.text:(e&&e.alex)||(g&&g.alex)||null}
function wbaSay(key){
 try{const tx=wbaLineText(typeof WBTXT!=='undefined'?WBTXT:null,key,typeof WBE_TXT!=='undefined'?WBE_TXT:null);if(!tx||typeof uxSay!=='function')return false;
  wbaVoiceInstall();uxSay(tx,tx);wbaLog('alex:'+key,true);return true}catch(er){return false}}

function wbaOnFrame(sn){
 if(!sn)return;const r=wbaStep(WBA.mem,sn,sn.mode);WBA.mem=r.mem;for(const c of r.cues)wbaPlay(c)}
/* Alex's card and the one-line-per-step trigger belong to sim/wb101-game.js (uxSay on a change of the expected step); this module
   only makes the recordings findable (wbaVoiceInstall) and offers wbaSay()/wbaAlex() for callers that need a line by key. */
/* called from sndSync (sounds.js) every audio sync while the game runs: loops are kept alive only while the state asks for them */
function wbaSync(now,act){
 if(!act||typeof wbActive!=='function'||!wbActive()||typeof sndLoop!=='function')return;
 const sn=wbSnap();if(!sn)return;const L=wbaLoops(sn),pos=wbaPos('feeder');if(!pos)return;
 const sc=mxScale(MX.s),ap=wbaPos('terminal'),al=L.alarm;
 if(ap&&(al.vol>0||SND.loops['wb:alarm']))sndLoop('wb:alarm',SND.buf.alarm_loop?'alarm_loop':'alarm',al.vol*sc.alarm,al.rate,ap,{bus:'sfx'});
 for(const nm of WBA_FEED_SAMPLES){const key='wb:feed:'+nm,v=L.feed.sample===nm?L.feed.vol:0;
  if(v>0||SND.loops[key])sndLoop(key,SND.buf[nm]?nm:'pump_loop',v,L.feed.rate,pos,{bus:'sfx'})}}
if(typeof window!=='undefined'&&typeof BIO!=='undefined'&&BIO.on){
 BIO.on('wb101:start',p=>{WBA.mem=wbaMem();WBA.alex={};WBA.log.length=0;try{wbaVoiceInstall()}catch(e){}
  });
 BIO.on('wb101:event',e=>{const sn=typeof wbSnap==='function'?wbSnap():null;for(const c of wbaEventCues(e,sn?sn.mode:'guided'))wbaPlay(c)});
 if(typeof wbOnFrame==='function')wbOnFrame(wbaOnFrame);
 /* the extraction hood hum is the legacy booth loop; while a WB-101 session exists it follows the controller's switch, not the legacy flag */
 if(typeof sfxMachine==='function'){const m0=sfxMachine;sfxMachine=function(v){if(v&&v.type==='wb'&&typeof wbActive==='function'&&wbActive()){const sn=wbSnap();if(sn)return m0(Object.assign({},v,{hood:wbaLoops(sn).hood}))}return m0(v)}}
 window.WBADBG={WBA,log:()=>WBA.log.slice(),say:wbaSay,manifest:()=>(WBA.manifest||[]).slice(),found:()=>WBA.voiceFound,play:wbaPlay}}

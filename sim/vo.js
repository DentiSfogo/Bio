/* ================= SPEECH DIRECTOR (sim/speech.js, Audio team) =================
   One person speaks at a time and one communication card is on screen at a time, below the action, never over the objective.
   Channels (existing modules, wrapped here; nothing is removed):
     alex  #uxb    Alex, the trainer (uxSay / uxSayNext, sim/ux.js)                 instruction, highest priority
     crew  #crewr  colleagues on the plant radio (crewUi, sim/crew.js)              requests with Jetzt / Später
     spr   #spr    colleague remarks on the radio (spr / sprGo, sim/voices.js)
     pa    #pa     loudspeaker announcements (cpPA, sim/corp.js)                    ambient information, waits its turn
   Rules
   - A lower channel waits while a card or a voice is active; Alex pre-empts a loudspeaker announcement (card and voice).
   - Subtitles follow the real recording: a card stays up until its voice has finished (+0.7 s), never disappears mid-sentence.
   - Restart / back to the menu: voice stopped, queues and cards cleared, pending retries dropped (no stale line after reset).
   - Game paused: the voice stops; on resume Alex's current line is replayed from the start with its card.
   - Replay: the Alex card has a replay button (last instruction again).
   - Talk events (BIO-04, contract §2): BIO voice:start/voice:end, VX.talk (sim/voices.js vxEmit); SD.level() gives the voice level 0..1.
   Lines without a cast recording are shown as subtitles only (VXCFG, sim/voices.js).
   Alex's card is the element with id "uxb" (sim/ux.js uxEl): it was looked up as class ".uxb", which matched nothing, so a restart left
   Alex's last card on screen and the replay button was never attached (recovered from the Bio-Audio worktree, V5.1 M0 recovery audit). */
const SD={gen:0,pa:null,paGen:-1,paTx:'',sprGen:0,paused:false,resume:null,an:null,buf:null,last:null};
const sdOn=id=>{const e=document.getElementById(id);return !!(e&&e.classList.contains('on'))};
const sdAlex=()=>typeof UX!=='undefined'&&!!UX.say;
const sdCrew=()=>typeof CREW_RT!=='undefined'&&!!CREW_RT.ui;
/* which channel holds the comms slot right now ('' = free) */
function sdBusy(){if(sdAlex())return 'alex';if(sdCrew())return 'crew';if(sdOn('spr'))return 'spr';if(sdOn('pa'))return 'pa';if(typeof VX!=='undefined'&&VX.cur)return 'voice';return ''}
const sdLive=()=>typeof GM!=='undefined'&&GM.started&&!GM.over;

/* ---- clean stop: restart, menu ---- */
function sdReset(reason){SD.gen++;SD.pa=null;SD.resume=null;
 try{if(typeof vxStop==='function')vxStop(true,reason||'reset');if(typeof VX!=='undefined')VX.q=null}catch(e){}
 try{if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}
 try{if(typeof UX!=='undefined'){UX.q.length=0;clearTimeout(UX.sayT);UX.say=null;const b=document.getElementById('uxb');if(b)b.classList.remove('on')}}catch(e){}
 try{if(typeof SPV!=='undefined'){clearTimeout(SPV.hide);if(SPV.cur){SPV.cur.pause();SPV.cur=null}}const b=document.getElementById('spr');if(b)b.classList.remove('on')}catch(e){}
 try{if(typeof CP!=='undefined')clearTimeout(CP.paH);const b=document.getElementById('pa');if(b)b.classList.remove('on')}catch(e){}
 try{if(typeof CREW_RT!=='undefined'&&CREW_RT.ui){CREW_RT.ui=null;const b=document.getElementById('crewr');if(b)b.classList.remove('on')}}catch(e){}}

/* ---- subtitle follows the voice: when a line becomes audible, its card stays until the end of the clip ---- */
window.addEventListener('bio:talk',ev=>{const d=ev.detail||{};if(d.phase!=='start')return;const ms=Math.round((d.seconds||0)*1000)+700;
 try{if(d.chan==='alex'||d.chan==='near'){if(typeof UX!=='undefined'&&UX.say){UX.say.until=performance.now()+ms;clearTimeout(UX.sayT);UX.sayT=setTimeout(uxSayNext,Math.max(ms,UX.say.ms-(performance.now()-(UX.say.t0||performance.now()))))}}
  else if(d.chan==='spr'&&typeof SPV!=='undefined'){clearTimeout(SPV.hide);SPV.hide=setTimeout(()=>{const b=document.getElementById('spr');if(b)b.classList.remove('on')},Math.max(ms,4000))}
  else if(d.chan==='crew'&&sdCrew()){CREW_RT.ui.left=Math.max(CREW_RT.ui.left,ms/1000)}
  else if(d.chan==='pa'&&typeof CP!=='undefined'){clearTimeout(CP.paH);CP.paH=setTimeout(()=>{const b=document.getElementById('pa');if(b)b.classList.remove('on')},ms+400)}}catch(e){}});

/* ---- Alex: card + voice, replay, pre-empts the loudspeaker ---- */
if(typeof uxSayNext==='function'){const n0=uxSayNext;
 uxSayNext=function(){if(typeof UX!=='undefined'&&UX.q.length&&!UX.say&&sdOn('pa')){try{if(typeof VX!=='undefined'&&VX.cur&&VX.cur.chan==='pa')vxStop(true,'cancel');clearTimeout(CP.paH);document.getElementById('pa').classList.remove('on')}catch(e){}}
  const r=n0.apply(this,arguments);
  try{if(UX.say){UX.say.t0=performance.now();SD.last=UX.say.tx;const el=document.getElementById('uxb');if(el&&!el.querySelector('.sd-rp')){const b=document.createElement('button');b.className='sd-rp';b.type='button';b.title=acL('Ripeti','Wiederholen');b.setAttribute('aria-label',acL('Ripeti l’ultima frase','Letzten Satz wiederholen'));b.textContent='↻';b.onclick=e=>{e.stopPropagation();sdReplay()};el.appendChild(b)}}}catch(e){}
  return r}}
/* replay Alex's current (or last) line: voice from the start and the card for as long as it lasts */
function sdReplay(){const tx=(typeof UX!=='undefined'&&UX.say&&UX.say.tx)||SD.last;if(!tx||!sdLive())return false;
 if(typeof UX!=='undefined'&&!UX.say){UX.q.unshift({tx,ms:clamp(2400+tx.length*52,3600,11000),voice:true});uxSayNext();return true}
 try{if(typeof VX!=='undefined'&&VX.cur)vxStop(true,'cancel')}catch(e){}
 const ok=typeof cpSpeak==='function'&&cpSpeak(tx,1.02,{chan:'alex',speaker:'alex'});clearTimeout(UX.sayT);UX.sayT=setTimeout(uxSayNext,UX.say.ms);return ok}
/* the objective read aloud by the HUD (sim/hud.js, stuck for a while) never talks over Alex or a radio line */
if(typeof cpSpeak==='function'){const cs0=cpSpeak;
 cpSpeak=function(tx,rate,o){if(SD.paTx&&tx===SD.paTx&&SD.paGen!==SD.gen)return false;
  if(!o&&sdAlex()&&UX.say.tx!==tx)return false;
  if(!o&&sdAlex())o={chan:'alex',speaker:'alex'};return cs0(tx,rate,o)}}

/* ---- loudspeaker: waits for a free slot (safety announcement up to 60 s, others 25 s, then dropped) ---- */
if(typeof cpPA==='function'){const pa0=cpPA;
 cpPA=function(it,de,ms){const tx=acL(it,de),crit=/Hydrier|Notdusche|Feuer|Ex-Zone|idrogen|incend/i.test(de||'');SD.pa={it,de,ms,t:performance.now(),crit,gen:SD.gen};sdPaTry()};
 window.sdPaTry=function sdPaTry(){const p=SD.pa;if(!p)return;if(p.gen!==SD.gen){SD.pa=null;return}
  if(sdBusy()&&!(sdBusy()==='voice'&&VX.cur&&VX.cur.chan==='pa')){if(performance.now()-p.t>(p.crit?60000:25000)){SD.pa=null;return}setTimeout(sdPaTry,800);return}
  SD.pa=null;SD.paGen=SD.gen;SD.paTx=acL(p.it,p.de);const code=typeof vxCode==='function'?vxCode(SD.paTx):'',secs=typeof vxSecs==='function'?vxSecs(code):0;
  pa0(p.it,p.de,Math.max(p.ms||9000,secs?Math.round(secs*1000)+2600:0))}}

/* ---- colleagues: wait for the slot; nothing stale after a restart ---- */
if(typeof spr==='function'){const s0=spr;spr=function(ctx,force){SD.sprGen=SD.gen;return s0(ctx,force)}}
if(typeof sprShow==='function'){const ss0=sprShow;sprShow=function(l){if(SD.sprGen!==SD.gen||!sdLive())return;if(sdOn('pa')||sdCrew()){setTimeout(()=>sprShow(l),1200);return}return ss0(l)}}
if(typeof sprSay==='function'){const sy0=sprSay;sprSay=function(l){if(SD.sprGen!==SD.gen||!sdLive())return;if(sdOn('pa')||sdCrew()){setTimeout(()=>sprSay(l),1200);return}return sy0(l)}}
if(typeof crewUi==='function'){const cu0=crewUi;crewUi=function(rdt){if(typeof CREW_RT!=='undefined'&&!CREW_RT.ui&&(sdOn('pa')||(typeof VX!=='undefined'&&VX.cur&&VX.cur.chan!=='crew')))return;return cu0(rdt)}}
/* crew voice (sim/crew.js calls voSay(opId, German text, 'radio') when the card is shown): code = vxCode(opId + '|' + text) */
/* contract §2: voSay(speaker,text,code); crew.js calls voSay(id,text,'radio') -> a kind word in the 3rd slot is not a code */
function voSay(op,de,c3){if(typeof vxCode!=='function'||!de)return false;const code=(c3&&!/^(radio|near|pa|alex)$/.test(c3))?c3:vxCode(op+'|'+de);if(!vxHave(code))return false;
 return vxPlay({code,kind:'radio',speaker:op,text:de,npc:typeof CREW_LOOK==='object'&&CREW_LOOK[op]?CREW_LOOK[op].npc:null,chan:'crew'})}

/* ---- lifecycle ---- */
if(typeof gmStart==='function'){const g0=gmStart;gmStart=function(){sdReset('reset');return g0.apply(this,arguments)}}
if(typeof trMenu==='function'){const m0=trMenu;trMenu=function(){sdReset('reset');return m0.apply(this,arguments)}}
/* pause: stop the voice, keep the card; resume: Alex's line again from the start */
setInterval(()=>{const p=typeof SIM!=='undefined'&&!!SIM.paused&&sdLive();if(p===SD.paused)return;SD.paused=p;
 if(p){const v=typeof VX!=='undefined'&&VX.cur;SD.resume=v&&(v.chan==='alex'||v.chan==='near')&&sdAlex()?UX.say.tx:null;if(v)vxStop(true,'pause');if(sdAlex())clearTimeout(UX.sayT)}
 else{const tx=SD.resume;SD.resume=null;if(sdAlex()){if(tx&&tx===UX.say.tx)cpSpeak(tx,1.02,{chan:'alex',speaker:'alex'});clearTimeout(UX.sayT);UX.sayT=setTimeout(uxSayNext,Math.max(2500,UX.say.ms*.6))}}},250);

/* ---- voice level for subtle head/jaw motion (Graphics may read it; 0..1, smoothed RMS of the voice bus) ---- */
function sdLevel(){try{const c=SFX.ctx;if(!c||typeof MX==='undefined'||!MX.voice)return 0;if(!SD.an){SD.an=c.createAnalyser();SD.an.fftSize=512;MX.voice.connect(SD.an);SD.buf=new Float32Array(SD.an.fftSize)}
 if(!VX.cur)return 0;SD.an.getFloatTimeDomainData(SD.buf);let s=0;for(const v of SD.buf)s+=v*v;return Math.min(1,Math.sqrt(s/SD.buf.length)*4)}catch(e){return 0}}
SD.level=sdLevel;

/* ---- comms slot (BIO-11): every spoken card at the bottom centre, one at a time; the objective card at the top stays free ---- */
{const st=document.createElement('style');st.id='sd-css';st.textContent=`
#pa,#spr,#crewr{left:50%!important;right:auto!important;top:auto!important;bottom:92px!important;transform:translate(-50%,8px)!important;width:max-content!important;max-width:min(640px,calc(100% - 28px))!important;z-index:6!important}
#pa.on,#spr.on,#crewr.on{transform:translate(-50%,0)!important}
#pa{opacity:0;pointer-events:none;transition:opacity .25s,transform .25s}#pa.on{opacity:1}
#uxb{padding-right:44px!important}#uxb .sd-rp{position:absolute;right:8px;top:8px;width:30px;height:30px;border-radius:50%;border:1px solid #ffffff40;background:#ffffff14;color:#fff;font:700 15px/1 system-ui,sans-serif;cursor:pointer;pointer-events:auto}
#uxb .sd-rp:hover,#uxb .sd-rp:focus-visible{background:#ffffff2e;outline:2px solid #8fd3b5;outline-offset:1px}
@media(max-width:700px){#pa,#spr,#crewr{left:8px!important;right:8px!important;width:auto!important;max-width:none!important;transform:translateY(8px)!important;bottom:206px!important}#pa.on,#spr.on,#crewr.on{transform:none!important}}
@media(prefers-reduced-motion:reduce){#pa,#spr,#crewr{transition:none!important}}`;document.head.appendChild(st)}

window.SPEECHDBG={SD,busy:sdBusy,reset:sdReset,replay:sdReplay,level:sdLevel,voSay,talk:()=>typeof VX!=='undefined'?VX.talk:null,trace:()=>typeof VX!=='undefined'?VX.trace.slice():[]};

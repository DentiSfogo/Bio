/* ================= BATTUTE DEI COLLEGHI, VOCE DI ALEX E ANNUNCI: LA VOCE ================= 
   EVENT FOR CHARACTERS (English): window 'bio:speech' on start/end of every audible line with {code,character,speaker,seconds,words:[{text,start,end}],t0 (SIM.t at the event),ctxT};
   full contract at vxSpeech() below. Lip sync and gestures consume it; they never write back.
   Il collega via radio commenta quello che succede: ispezione andata bene o male, DPI dimenticati, deviazioni,
   Znüni, fine turno. Testo in dialetto con il sottotitolo nella lingua scelta.

   Voce, in ordine:
   1. una registrazione caricata dall'utente (menu → Battute dei colleghi, resta nel browser);
   1b. file premium opzionali assets/voice/el/<codice>.mp3 (ASSET.voice_el_<codice>, vedi el/README.md), prima dei file Piper;
   2. la voce di SINTESI TEDESCA incorporata (assets/voice/<codice>.mp3, vedi assets/voice/manifest.json e LICENSES.md):
      Piper + modello Thorsten-Voice (CC0), tedesco standard, uguale per Alex, colleghi e altoparlante. È una voce
      sintetica (TTS), mai presentata come registrazione di una persona vera e non è dialetto;
   3. la voce tedesca del dispositivo (speechSynthesis), se il file manca.
   Codici: le battute dei colleghi usano il proprio codice (start_1 ...); ogni altra frase (Alex, altoparlante, radio di
   turno) il codice 'v' + hash FNV-1a del testo tedesco (vxCode in audio.js, tools/voice/lines.js). Se la frase cambia,
   il file non corrisponde più e il gioco passa alla voce del dispositivo finché non si rifà `node tools/voice/gen.js`.
   Una voce alla volta: Alex ha la precedenza, poi annuncio, poi radio (la radio attende fino a 9 s). Mentre parla una voce
   effetti e ambiente si abbassano (ducking). La radio passa per un filtro passa-banda con rumore e clic di trasmissione. */
const SPR=[
 ['start_1','start','Hoi zäme! Guet gschlafe? Denn los, d Charge wartet nöd.','Ciao a tutti! Dormito bene? Allora via, il lotto non aspetta.','Hallo zusammen! Gut geschlafen? Dann los, die Charge wartet nicht.'],
 ['start_2','start','Morge! Zerscht d Schutzbrülle, denn s Batch Record.','Buongiorno! Prima gli occhiali, poi il batch record.','Morgen! Zuerst die Schutzbrille, dann das Batch Record.'],
 ['ok_1','ok','Suuber gschaffet!','Lavoro pulito!','Sauber gearbeitet!'],
 ['ok_2','ok','Tipptopp, so gfallt mer das.','Perfetto, così mi piace.','Tipptopp, so gefällt mir das.'],
 ['ok_3','ok','Merci vilmal, das hesch guet gmacht.','Grazie mille, questo l’hai fatto bene.','Vielen Dank, das hast du gut gemacht.'],
 ['ok_4','ok','Wow, bisch du hüt zwäg!','Però, oggi sei in forma!','Wow, bist du heute in Form!'],
 ['ppe_1','ppe','Halt, halt! Ohni richtigi Usrüschtig gahsch mer nöd dri.','Alt, alt! Senza l’equipaggiamento giusto lì dentro non ci vai.','Halt, halt! Ohne richtige Ausrüstung gehst du mir da nicht rein.'],
 ['ppe_2','ppe','Hesch nöd öppis vergässe? Lueg emal uf d SiFo.','Non hai dimenticato qualcosa? Guarda la SiFo.','Hast du nicht etwas vergessen? Schau mal auf die SiFo.'],
 ['ground_1','ground','Zerscht erde, denn schütte. Immer i dere Reihefolg.','Prima la messa a terra, poi versare. Sempre in quest’ordine.','Zuerst erden, dann schütten. Immer in dieser Reihenfolge.'],
 ['label_1','label','Lueg nomal uf d Etikette. Zweimal läse, eimal chläbe.','Riguarda l’etichetta. Leggere due volte, incollare una.','Schau nochmals auf die Etikette. Zweimal lesen, einmal kleben.'],
 ['dev_1','dev','Ou nei… das git en Abwiichig. Schriib s grad uf, solang d s no weisch.','Oh no… questa è una deviazione. Scrivila subito, finché te la ricordi.','Oh nein… das gibt eine Abweichung. Schreib sie gleich auf, solange du es noch weisst.'],
 ['dev_2','dev','Nöd verstecke, mälde! Das isch kei Schand.','Non nascondere, segnala! Non è una vergogna.','Nicht verstecken, melden! Das ist keine Schande.'],
 ['isp_come_1','isp_come','Pssst… d Inspektion isch im Huus. Alles suuber?','Pssst… l’ispezione è in casa. Tutto in ordine?','Pssst… die Inspektion ist im Haus. Alles sauber?'],
 ['isp_come_2','isp_come','Achtung, Bsuech! Kittel zue und fründlich lächle.','Attenzione, visita! Camice chiuso e un bel sorriso.','Achtung, die Inspektion kommt. Arbeitsplatz aufgeräumt, Dokumente griffbereit?'],
 ['isp_ok_1','isp_ok','Bravo! Kei einzigi Beanstandig. Hüt zahl ich de Kafi.','Bravo! Nemmeno un rilievo. Oggi il caffè lo pago io.','Bravo! Keine einzige Beanstandung. Heute zahle ich den Kaffee.'],
 ['isp_ok_2','isp_ok','Guet gange! D Inspektion het sogar glächlet.','Andata bene! L’ispezione ha perfino sorriso.','Gut gegangen! Die Inspektion hat sogar gelächelt.'],
 ['isp_fail_1','isp_fail','Ui ui ui… das het de Inspektion gar nöd gfalle.','Ahi ahi ahi… all’ispezione non è piaciuto per niente.','Ui ui ui… das hat der Inspektion gar nicht gefallen.'],
 ['isp_fail_2','isp_fail','Chopf hoch. Morn mached mer s besser, mit Underschrift.','Su con la testa. Domani facciamo meglio, con la firma.','Kopf hoch. Morgen machen wir es besser, mit Unterschrift.'],
 ['isp_fail_3','isp_fail','Da hämmer de Salat. Jetzt gits Husufgabe.','Ecco il pasticcio. Adesso ci sono i compiti a casa.','Da haben wir den Salat. Jetzt gibt es Hausaufgaben.'],
 ['znueni_1','znueni','Znüni! Wär holt d Gipfeli?','Pausa delle nove! Chi va a prendere i cornetti?','Znüni! Wer holt die Gipfeli?'],
 ['zmittag_1','zmittag','En Guete! Aber zerscht Händ wäsche.','Buon appetito! Ma prima lavarsi le mani.','En Guete! Aber zuerst Hände waschen.'],
 ['wait_1','wait','Nume nid gsprängt. Guet Ding wott Wiil ha.','Con calma. Le cose buone vogliono tempo.','Nur nicht hetzen. Gut Ding will Weile haben.'],
 ['wait_2','wait','Geduld. De Kristall wachst nöd schnäller, wenn d zueluegsch.','Pazienza. Il cristallo non cresce più in fretta se lo guardi.','Geduld. Der Kristall wächst nicht schneller, wenn du zuschaust.'],
 ['end_1','end','Feierabend! Schönen Abend miteinander.','Fine turno! Buona serata a tutti.','Feierabend! Schönen Abend miteinander.'],
 ['end_2','end','Schicht fertig. D Übergab isch gmacht, gäll?','Turno finito. La consegna l’hai fatta, vero?','Schicht fertig. Die Übergabe ist gemacht, oder?']];
const SPV={on:true,last:-99,n:0,rec:{},db:null,seen:{},viol:0,stepI:-1,stepT:0,hr:-1,cur:null};
try{SPV.on=localStorage.getItem('pharma-voci')!=='0'}catch(e){}
/* ---- registrazioni caricate dall'utente: restano in questo browser ---- */
function sprDB(cb){if(SPV.db)return cb(SPV.db);try{const r=indexedDB.open('pharma-voci',1);r.onupgradeneeded=()=>r.result.createObjectStore('clip');r.onsuccess=()=>{SPV.db=r.result;cb(SPV.db)};r.onerror=()=>cb(null)}catch(e){cb(null)}}
function sprLoadAll(){sprDB(db=>{if(!db)return;try{const st=db.transaction('clip').objectStore('clip'),rq=st.openCursor();rq.onsuccess=()=>{const c=rq.result;if(!c)return;try{SPV.rec[c.key]=URL.createObjectURL(c.value)}catch(e){}c.continue()}}catch(e){}})}
function sprKeyOf(name){const b=name.toLowerCase().replace(/\.[a-z0-9]+$/,'').replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');return SPR.some(l=>l[0]===b)?b:null}
function sprAddFiles(files,done){let n=0,bad=[];[...files].forEach(f=>{const k=sprKeyOf(f.name);if(!k||!/^audio\//.test(f.type||'audio/x')){bad.push(f.name);return}n++;try{SPV.rec[k]=URL.createObjectURL(f)}catch(e){}sprDB(db=>{if(!db)return;try{db.transaction('clip','readwrite').objectStore('clip').put(f,k)}catch(e){}})});done(n,bad)}
function sprDel(k){delete SPV.rec[k];sprDB(db=>{if(!db)return;try{db.transaction('clip','readwrite').objectStore('clip').delete(k)}catch(e){}})}
function sprClip(k){return vxLookup(k,SPV.rec,typeof ASSET!=='undefined'?ASSET:null)}
/* ---- il motore della voce: decodifica, filtri per tipo (Alex pulito, radio a banda stretta, altoparlante), una voce alla volta ---- */
const VX={buf:{},pend:{},cur:null,q:null,meta:null,elMeta:null,talk:null,trace:[]};
const VXP={alex:3,pa:2,radio:1};
/* Source policy (owner 2026-12-03: ElevenLabs replaces every voice; Alex is female): a line is voiced only by a cast recording
   (assets/voice/el, ASSET.voice_el_<code>) or by the user's own upload. The male Piper TTS files (assets/voice/<code>.mp3) and the
   device voice would give a cast character the wrong voice, so they are off by default; without a recording the line is subtitle-only. */
const VXCFG={piper:false,device:false};
function vxMeta(){if(!VX.meta){try{VX.meta=JSON.parse((typeof ASSET!=='undefined'&&ASSET.voice_meta)||'{}')}catch(e){VX.meta={}}}return VX.meta}
/* cast recordings: code -> [kind, seconds, character] (build.js, from assets/voice/el/manifest.json) */
function vxElMeta(){if(!VX.elMeta){try{VX.elMeta=JSON.parse((typeof ASSET!=='undefined'&&ASSET.voice_el_meta)||'{}')}catch(e){VX.elMeta={}}}return VX.elMeta}
const vxKind=code=>(vxElMeta()[code]||vxMeta()[code]||[])[0]||'alex';
const vxWho=code=>(vxElMeta()[code]||[])[2]||null;
const vxSecs=code=>(VX.buf[code]&&VX.buf[code].duration)||(vxElMeta()[code]||[])[1]||0;
function vxSrc(code){const A=typeof ASSET!=='undefined'?ASSET:null;return (SPV.rec&&SPV.rec[code])||(A&&A['voice_el_'+code])||(VXCFG.piper&&A&&A['voice_'+code])||null}
const vxHave=code=>!!vxSrc(code);
function vxLoad(code,cb){if(VX.buf[code])return cb(VX.buf[code]);const u=vxSrc(code),c=SFX.ctx;if(!u||!c)return cb(null);
 (VX.pend[code]=VX.pend[code]||[]).push(cb);if(VX.pend[code].length>1)return;
 const fin=b=>{if(b)VX.buf[code]=b;const q=VX.pend[code]||[];delete VX.pend[code];q.forEach(f=>f(b))},dec=ab=>{try{const p=c.decodeAudioData(ab,fin,()=>fin(null));if(p&&p.catch)p.catch(()=>{})}catch(e){fin(null)}};
 if(/^data:/.test(u)){try{const bin=atob(u.split(',')[1]),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);dec(a.buffer)}catch(e){fin(null)}}
 else{try{fetch(u).then(r=>r.arrayBuffer()).then(dec).catch(()=>fin(null))}catch(e){fin(null)}}}
/* online build (index.html): clips are files (assets/voice/el/<code>.mp3?v=hash) fetched on first use. Once a mission is playable the
   remaining clips are fetched one by one at low priority into the HTTP cache only (no decoding, no memory), so later lines start at once.
   The offline build embeds them (data: URLs) and skips this. */
const VXPF={on:false,i:0,list:null};
function vxPrefetch(){if(VXPF.on||typeof ASSET==='undefined'||typeof fetch!=='function')return;VXPF.on=true;
 VXPF.list=Object.keys(ASSET).filter(k=>k.startsWith('voice_el_')&&k!=='voice_el_meta'&&typeof ASSET[k]==='string'&&!ASSET[k].startsWith('data:')).map(k=>ASSET[k]);
 const next=()=>{if(VXPF.i>=VXPF.list.length)return;const u=VXPF.list[VXPF.i++];let p;try{p=fetch(u,{priority:'low'})}catch(e){p=fetch(u)}p.then(r=>r.arrayBuffer()).catch(()=>{}).then(()=>setTimeout(next,120))};
 setTimeout(next,8000)}
if(typeof gmStart==='function'){const gp0=gmStart;gmStart=function(){const r=gp0.apply(this,arguments);try{vxPrefetch()}catch(e){}return r}}
function vxCurve(k){const n=256,a=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1;a[i]=Math.tanh(x*k)/Math.tanh(k)}return a}
/* talk events for animation and UI (BIO-04): window 'bio:talk' {phase:'start'|'end', speaker, npc, code, chan, seconds, reason}
   reason on end: 'ended' (clip finished), 'cancel' (interrupted by a higher-priority line), 'reset' (restart/menu), 'pause' (game paused).
   VX.talk holds the line that is audible right now (null otherwise): Graphics can poll it every frame instead of listening. */
/* contract v1.3 §2 speaker ids: trainer | op2 | isp | sf | pa | crew:<initials> */
function vxSpk(w){if(!w||w==='alex'||w==='near')return 'trainer';if(w==='pa'||w==='PA'||w==='LS')return 'pa';if(w==='QA1')return 'isp';if(w==='SL1')return 'sf';
 const L=typeof CREW_LOOK==='object'&&CREW_LOOK[w];if(L&&L.npc)return L.npc;const o=typeof OPS==='object'&&OPS[w];return 'crew:'+(o?o.initials:w)}
const VXR={ended:'done',cancel:'preempted',pause:'stopped',reset:'reset',stopped:'stopped'};
function vxEmit(phase,me,reason){if(phase==='start'){if(me.started||me.ended)return;me.started=true;VX.talk={speaker:me.speaker,npc:me.npc,code:me.code,chan:me.chan,seconds:me.dur,t0:performance.now()}}
 else{if(!me.started||me.ended)return;me.ended=true;if(VX.talk&&VX.talk.code===me.code)VX.talk=null}
 const d={phase,speaker:me.speaker,npc:me.npc,code:me.code,chan:me.chan,seconds:Math.round((me.dur||0)*100)/100,reason:phase==='end'?(reason||'ended'):undefined,at:Math.round(performance.now())};
 VX.trace.push(d);if(VX.trace.length>80)VX.trace.shift();try{window.dispatchEvent(new CustomEvent('bio:talk',{detail:d}))}catch(e){}
 vxSpeech(phase,me,d)
 try{const spk=vxSpk(me.speaker);if(window.BIO){if(phase==='start')BIO.emit('voice:start',{code:me.code,kind:me.kind,speaker:spk,text:me.text||'',dur:d.seconds});else BIO.emit('voice:end',{code:me.code,speaker:spk,reason:VXR[d.reason]||'stopped'})}}catch(e){}}
/* bio:speech (contract for characters: lip sync, gestures). Dispatched on window at the moment a line becomes audible ('start') and when it ends,
   is stopped or pre-empted ('end'). detail: {phase:'start'|'end', code, character:'alex'|'OP2'|..., speaker:'trainer'|'op2'|..., npc, chan, seconds,
   words:[{text,start,end}] (seconds from the start of the audio; [] when the manifest has no word timing), t0 (SIM.t = simulation clock in seconds AT THE EVENT; word times are offsets from the start event),
   ctxT (AudioContext.currentTime at the event), reason (end only: done|preempted|stopped|reset)}. Words come from assets/voice/el/manifest.json
   (ElevenLabs alignment); the level of the audio itself is on the analyser tap of MX.voice. Read-only for views, they must not feed back into the sim. */
function vxSpeech(phase,me,d){try{const el=typeof vxElMeta==='function'?vxElMeta()[me.code]:null,w=(el&&el[3])||[];
 const detail={phase,code:me.code,character:me.speaker,speaker:vxSpk(me.speaker),npc:me.npc,chan:me.chan,seconds:d.seconds,
  words:w.map(x=>({text:x[0],start:x[1],end:x[2]})),t0:typeof SIM!=='undefined'?SIM.t:null,ctxT:SFX.ctx?SFX.ctx.currentTime:null};
 if(phase==='end')detail.reason=d.reason;window.dispatchEvent(new CustomEvent('bio:speech',{detail}))}catch(e){}}
/* The audio clock advances independently of the 3D render loop. Update ducking at voice lifecycle boundaries, not only on the next frame. */
function vxDuck(on){if(typeof mxDuckSet==='function')mxDuckSet(on)}
function vxStop(fast,reason){const v=VX.cur;if(!v)return;VX.cur=null;vxDuck(false);vxEmit('end',v,reason||'cancel');try{v.g.gain.cancelScheduledValues(0);v.g.gain.setTargetAtTime(0,SFX.ctx.currentTime,fast?.025:.08);v.src.stop(SFX.ctx.currentTime+(fast?.1:.3))}catch(e){}}
/* o: {code, kind:'alex'|'radio'|'pa', open:false = no key-press click (the caller already played one), delay:seconds}; true = accepted */
/* o: {code, kind:'alex'|'radio'|'pa', speaker?:cast key (alex, OP2 ...), npc?:NPC id that speaks (trainer, op2 ...), chan?:comms channel,
       open:false = no key-press click (the caller already played one), delay:seconds}; true = accepted */
function vxPlay(o){const c=SFX.ctx;if(!c||!SFX.on||c.state!=='running'||!vxHave(o.code))return false;const kind=VXP[o.kind]?o.kind:'alex';
 if(VX.cur&&VX.cur.code===o.code)return true;                                     /* the same line is already playing: no double start */
 if(VX.cur&&VXP[kind]<VXP[VX.cur.kind]){VX.q={o,t:performance.now()};return true}
 vxLoad(o.code,buf=>{if(!buf||!SFX.on||c.state!=='running')return;if(VX.cur&&VX.cur.code===o.code)return;if(VX.cur&&VXP[kind]<VXP[VX.cur.kind]){VX.q={o,t:performance.now()};return}vxStop(true,'cancel');vxStart(o,kind,buf)});return true}
/* position of the speaking trainer NPC (null = unknown: the voice then stays non-spatial, never guessed) */
function vxTrainerPos(){try{const n=typeof NPC!=='undefined'&&NPC.trainer;if(n&&isFinite(n.x)&&isFinite(n.z))return {x:n.x,z:n.z,fl:n.fl||0}}catch(e){}return null}
/* called by sndSync (~8x per second): the source follows her while she walks */
function vxSpatialTick(){const v=VX.cur;if(!v||!v.sp||!SFX.ctx)return;const p=vxTrainerPos();if(!p)return;const pn=v.sp.pn,t=SFX.ctx.currentTime,y=(p.fl||0)*MXD.floor+1.5;
 try{if(pn.positionX){pn.positionX.setTargetAtTime(p.x,t,.08);pn.positionY.setTargetAtTime(y,t,.08);pn.positionZ.setTargetAtTime(p.z,t,.08)}else pn.setPosition(p.x,y,p.z);v.sp.pos=p;mxOccApply(v.sp,SFX.ctx,t,.25)}catch(e){}}
function vxStart(o,kind,buf){const c=SFX.ctx,dest=(typeof MX!=='undefined'&&MX.voice)||SFX.g,t0=c.currentTime+.02+(o.delay||0),src=c.createBufferSource(),g=c.createGain(),nodes=[src,g],extra=[];src.buffer=buf;g.gain.value=1;
 let head=src,pre=0;
 if(kind==='radio'){const hp=c.createBiquadFilter(),lp=c.createBiquadFilter(),sh=c.createWaveShaper(),pk=c.createBiquadFilter();hp.type='highpass';hp.frequency.value=330;hp.Q.value=.7;lp.type='lowpass';lp.frequency.value=3300;lp.Q.value=.8;sh.curve=vxCurve(2.2);pk.type='peaking';pk.frequency.value=1800;pk.gain.value=5;pk.Q.value=.9;
  src.connect(hp);hp.connect(lp);lp.connect(sh);sh.connect(pk);pk.connect(g);g.gain.value=1.3;nodes.push(hp,lp,sh,pk);
  if(SFX.buffer){const ns=c.createBufferSource(),bp=c.createBiquadFilter(),ng=c.createGain();ns.buffer=SFX.buffer;ns.loop=true;bp.type='bandpass';bp.frequency.value=1900;bp.Q.value=.6;ng.gain.value=.022;ns.connect(bp);bp.connect(ng);ng.connect(dest);extra.push(ns,bp,ng);ns.start(t0,Math.random()*2)}
  if(o.open!==false&&typeof sndPlay==='function'){sndPlay('radio_squelch_2',{v:.42,rate:1.3});pre=.2}}
 else if(kind==='pa'){const hp=c.createBiquadFilter(),lp=c.createBiquadFilter(),pk=c.createBiquadFilter(),d=c.createDelay(.3),fb=c.createGain(),wet=c.createGain();hp.type='highpass';hp.frequency.value=260;lp.type='lowpass';lp.frequency.value=4600;pk.type='peaking';pk.frequency.value=1300;pk.gain.value=3;pk.Q.value=.8;d.delayTime.value=.09;fb.gain.value=.24;wet.gain.value=.2;
  src.connect(hp);hp.connect(lp);lp.connect(pk);pk.connect(g);pk.connect(d);d.connect(fb);fb.connect(d);d.connect(wet);wet.connect(g);nodes.push(hp,lp,pk,d,fb,wet)}
 else src.connect(g);
 /* Alex speaks from where she stands: spatial graph of sounds.js (distance, direction, walls) when the trainer exists; radio, PA and anything else stay flat */
 const spk0=o.speaker||vxWho(o.code)||kind,tp=vxSpk(spk0)==='trainer'&&kind==='alex'?vxTrainerPos():null;let sp=null;
 if(tp&&typeof mxSpatial==='function'&&typeof MX!=='undefined'&&MX.voice){try{sp=mxSpatial(c,tp,dest);mxOccApply(sp,c,c.currentTime,.001);g.connect(sp.in);nodes.push(sp.lp,sp.og,sp.pn)}catch(e){sp=null;g.connect(dest)}}else g.connect(dest);
 const me={sp,src,g,kind,code:o.code,t:performance.now(),speaker:o.speaker||vxWho(o.code)||kind,npc:o.npc||null,chan:o.chan||kind,text:o.text||"",dur:buf.duration};VX.cur=me;vxDuck(true);VX.n=(VX.n||0)+1;(VX.log||(VX.log=[])).push({code:o.code,kind,speaker:me.speaker,spatial:!!sp});if(VX.log.length>40)VX.log.shift();
 const lead=Math.max(0,(t0+pre-c.currentTime)*1000);setTimeout(()=>{if(VX.cur===me)vxEmit('start',me)},lead);
 src.onended=()=>{[].concat(nodes,extra).forEach(n=>{try{n.disconnect()}catch(e){}});extra.forEach(n=>{try{n.stop()}catch(e){}});if(VX.cur===me){VX.cur=null;vxDuck(false);vxEmit('end',me,'ended');if(kind==='radio'&&o.open!==false&&typeof sndPlay==='function')sndPlay('radio_squelch',{v:.5});const q=VX.q;VX.q=null;if(q&&performance.now()-q.t<9000)setTimeout(()=>vxPlay(q.o),350)}};
 src.start(t0+pre);return true}
/* ---- voce ---- */
function sprVoice(){try{const vs=speechSynthesis.getVoices().filter(v=>v.localService===true);return vs.find(v=>/^de[-_]CH/i.test(v.lang))||vs.find(v=>/^de/i.test(v.lang))||null}catch(e){return null}}
function sprSay(l){if(typeof SFX!=='undefined'&&SFX.on===false)return;try{if(SPV.cur){SPV.cur.pause();SPV.cur=null}if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}
 if(vxHave(l[0])&&vxPlay({code:l[0],kind:'radio',speaker:SPR_WHO,chan:'spr'}))return;
 if(!VXCFG.piper&&!VXCFG.device)return;                       /* no cast recording: subtitle only (see VXCFG) */
 const u=sprClip(l[0]);if(u){try{const a=new Audio(u);a.volume=.9;SPV.cur=a;const p=a.play();if(p&&p.catch)p.catch(()=>{})}catch(e){}return}
 try{const v=sprVoice();if(!v)return;const s=new SpeechSynthesisUtterance(/^de[-_]CH/i.test(v.lang)?l[2]:l[4]);s.voice=v;s.lang=v.lang;s.rate=.96;s.pitch=.92;s.volume=.9;speechSynthesis.speak(s)}catch(e){}}
/* hidden page: no radio clip or speech keeps playing in the background (owner perf directive: suspend audio when hidden) */
if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('visibilitychange',()=>{if(!document.hidden)return;try{if(SPV.cur){SPV.cur.pause();SPV.cur=null}if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}});
/* ---- fumetto radio ---- */
/* the radio colleague is Reto Ammann (OP2, senior operator, sim/plant.js OPS): one person, one cast voice (tools/elevenlabs/cast.json).
   In German the subtitle is exactly what the voice says (Standard German); the dialect text stays in the colleague-lines list. */
const SPR_WHO='OP2';
function sprShow(l){let b=$('#spr');if(!b){b=document.createElement('div');b.id='spr';b.setAttribute('role','status');($('#stage')||document.body).appendChild(b)}
 const who=typeof OPS==='object'&&OPS[SPR_WHO]?OPS[SPR_WHO].name.split(' ')[0]:'Reto';
 if(typeof mhNote==='function')mhNote('colleague',who+' · '+acL(l[2],l[4]));
 b.innerHTML=LANG==='de'?`<i>${who[0]}</i><div><small>${esc(who)} · Betriebsfunk</small><b>${esc(l[4])}</b></div>`:`<i>${who[0]}</i><div><small>${esc(who)} · ${t(_('collega via radio'))}</small><b>${esc(l[2])}</b><span>${esc(l[3])}</span></div>`;b.classList.remove('on');void b.offsetWidth;b.classList.add('on');clearTimeout(SPV.hide);SPV.hide=setTimeout(()=>b.classList.remove('on'),7500)}
/* una battuta per contesto: mai due di fila uguali, non più di una ogni mezzo minuto (ispezione e fine turno passano sempre) */
function spr(ctx,force){if(!SPV.on||typeof GM==='undefined'||!GM.started)return;const now=performance.now()/1000;if(!force&&now-SPV.last<28)return;const L=SPR.filter(l=>l[1]===ctx);if(!L.length)return;
 let l=L[Math.floor(Math.random()*L.length)];if(L.length>1&&SPV.seen[ctx]===l[0])l=L[(L.indexOf(l)+1)%L.length];SPV.seen[ctx]=l[0];SPV.last=now;sprGo(l,0)}
/* one voice at a time: while Alex is speaking (subtitle up) the colleague waits, subtitle and voice together */
function sprGo(l,n){if(typeof UX!=='undefined'&&UX.say&&n<30){setTimeout(()=>sprGo(l,n+1),500);return}sprShow(l);sprSay(l)}
/* ---- elenco, prova e caricamento delle registrazioni ---- */
function sprCard(){const row=l=>`<div class="sprr"><button data-sp="${l[0]}" title="${t(_('Ascolta'))}">▶</button><div><code>${l[0]}</code><b>${esc(l[2])}</b><span>${esc(LANG==='de'?l[4]:l[3])}</span></div><em class="${SPV.rec[l[0]]?'ok':''}">${SPV.rec[l[0]]?t(_('registrata')):t(_('voce di sintesi'))}</em></div>`;
 const draw=()=>`<p class="qs">${t(_('Per sentire voci vere: registra la battuta con il telefono, dai al file il nome del codice (per esempio isp_fail_1.m4a) e caricalo qui. Resta salvato in questo browser.'))}</p><div class="sprt"><label class="btn2">${t(_('Carica registrazioni'))}<input type="file" id="sprf" accept="audio/*" multiple hidden></label><button class="btn2" id="spron">${t(_('Battute'))}: <b>${t(SPV.on?'sì':'no')}</b></button><span id="sprm"></span></div><div class="sprl">${SPR.map(row).join('')}</div>`;
 const bind=()=>{$$('#card [data-sp]').forEach(b=>b.onclick=()=>{const l=SPR.find(x=>x[0]===b.dataset.sp);sprShow(l);sprSay(l)});$('#spron').onclick=()=>{SPV.on=!SPV.on;try{localStorage.setItem('pharma-voci',SPV.on?'1':'0')}catch(e){}re()};
  $('#sprf').onchange=e=>sprAddFiles(e.target.files,(n,bad)=>{re();$('#sprm').textContent=tf(_('{0} caricate'),n)+(bad.length?' · '+tf(_('{0} con nome non riconosciuto'),bad.length):'')})},re=()=>{$('#card .cbd').innerHTML=draw();bind()};
 card({title:t(_('Battute dei colleghi')),sub:'Schwiizerdütsch',wide:1,body:draw(),after:bind,btns:[{l:'Chiudi',c:'big'}]})}
/* ---- agganci al gioco ---- */
function sprTick(){if(!GM.started||GM.over)return;
 if(FLD.viol&&FLD.viol.length>SPV.viol){SPV.viol=FLD.viol.length;spr('ppe')}
 const h=new Date(F.date0+(SIM.t-(GM.t0||0))*60000).getHours();if(h!==SPV.hr){if(SPV.hr>=0&&h===9)spr('znueni');if(SPV.hr>=0&&h===12)spr('zmittag');SPV.hr=h}
 const now=performance.now()/1000;if(SIM.stepI!==SPV.stepI){SPV.stepI=SIM.stepI;SPV.stepT=now}else if(now-SPV.stepT>240){SPV.stepT=now+600;spr('wait')}}
{const start0=gmStart,pop0=pop,dv0=dvOpen,close0=cardClose,tip0=tipIsp,rep0=gmReport,hud0=hudTick,menu0=gmMenuBtn,toast0=toast;
 gmStart=function(a,b,c){const r=start0(a,b,c);if(r!==false){SPV.viol=0;SPV.hr=-1;SPV.stepI=-1;SPV.last=-99;setTimeout(()=>spr('start',1),6000)}return r};
 pop=function(x){pop0(x);if(++SPV.n%3===0)spr('ok')};
 dvOpen=function(k,m,s){const d=dv0(k,m,s);if(d&&typeof GM!=='undefined'&&GM.started&&!GM.over)setTimeout(()=>spr('dev'),1500);return d};
 cardClose=function(){const bad=ISP.find.some(f=>f.c==='cri'||f.c==='maj');close0();setTimeout(()=>spr(bad?'isp_fail':'isp_ok',1),1200)};
 tipIsp=function(first){tip0(first);if(first)spr('isp_come',1)};
 gmReport=function(){spr('end',1);rep0()};
 hudTick=function(){hud0();try{sprTick()}catch(e){}};
 toast=function(m){toast0(m);const s=String(m);if(/messa a terra|pinza di terra|erdung|erdungszange/i.test(s))spr('ground');else if(/etichett|etikett/i.test(s)&&/sbagliat|errat|non corrisp|falsch|stimmt nicht/i.test(s))spr('label')};
 gmMenuBtn=function(){menu0();const o=$('#card .opts'),ref=$('#m4');if(!o)return;const b=document.createElement('button');b.className='opt';b.innerHTML=`<span>${t(_('Battute dei colleghi'))} · Schwiizerdütsch</span>`;b.onclick=()=>{closeCard();sprCard()};o.insertBefore(b,ref||null)}}
sprLoadAll();

/* debug / test access (sim/test/e2e/audio.js) */
window.VXDBG={VX,vxPlay,vxHave,vxLoad,vxStop,vxKind,vxCode,spr,SPR,sprSay};

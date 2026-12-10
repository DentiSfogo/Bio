/* ================= AUDIO CHE PARTE DAVVERO, ALTOPARLANTE DI REPARTO, LMRA, FEEDBACK DEL CAPOTURNO =================
   1. Audio: su iPhone il contesto audio si sblocca solo su touchend/click (non su pointerdown) e può finire
      in stato "interrupted"; qui lo si riprende a ogni tocco. Dove esiste, navigator.audioSession='playback'
      fa suonare il gioco anche con l'interruttore del silenzioso; altrimenti un <audio> muto in loop.
   2. Altoparlante: gong a tre note, striscia a schermo e voce del dispositivo (se ne ha una nella lingua scelta).
      Gli annunci sono generici, da reparto chimico qualunque: nessun dato aziendale.
   3. LMRA (Last Minute Risk Analysis): pratica diffusa nell'industria chimica, quattro controlli prima di entrare.
   4. Feedback di fine turno: frasi costruite sui punteggi veri del rapporto, non testo fisso. */
const CP={lmraPend:false,lmraAt:0,lmraWait:15000,lmraBack:0,lmraLost:null,k:'pharma-audio-v1',unl:false,sil:null,vox:true,paNext:0,paLast:-1,paH:0,first:false,h2:false,lmra:true,
 ios:/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)};
{let s={};try{s=JSON.parse(localStorage.getItem(CP.k)||'{}')||{}}catch(e){}CP.coarse=!!(window.matchMedia&&matchMedia('(pointer:coarse)').matches);SFX.volume=typeof s.v==='number'?Math.max(0,Math.min(1.5,s.v)):CP.coarse?1.1:.7;CP.compat=s.compat===true;if(s.on===false)SFX.on=false;if(s.vox===false)CP.vox=false}
/* SFX.failed (audio.js): the AudioContext could not start, so SFX.on=false is not the user's choice and must not be persisted: keep what was saved before */
function cpSave(){try{let on=SFX.on;if(SFX.failed){try{on=(JSON.parse(localStorage.getItem(CP.k)||'{}')||{}).on!==false}catch(e){on=true}}localStorage.setItem(CP.k,JSON.stringify({v:SFX.volume,on,vox:CP.vox,compat:!!CP.compat}))}catch(e){}}
function cpSilent(){try{const sr=22050,n=sr*2,b=new Uint8Array(44+n),v=new DataView(b.buffer),w=(o,s)=>{for(let i=0;i<s.length;i++)b[o+i]=s.charCodeAt(i)};
 w(0,'RIFF');v.setUint32(4,36+n,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n,true);
 let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));const a=new Audio();a.preload='auto';a.loop=true;a.setAttribute('playsinline','');a.setAttribute('x-webkit-airplay','deny');try{a.disableRemotePlayback=true}catch(e){}a.src='data:audio/wav;base64,'+btoa(s);CP.sil=a;CP.silErr='';const p=a.play();if(p&&p.catch)p.catch(e=>{CP.silErr=(e&&e.name)||'err'})}catch(e){CP.silErr='x'}}
/* uscita: presenza per gli altoparlanti piccoli, limitatore, e — in modalità compatibile — un <audio> al posto dell'uscita diretta
   (un elemento multimediale non viene zittito dall'interruttore del silenzioso) */
function cpRoute(compat){const c=SFX.ctx;if(!c||!SFX.g)return false;try{if(!CP.lim){CP.eq=c.createBiquadFilter();CP.eq.type='peaking';CP.eq.frequency.value=2300;CP.eq.Q.value=.7;CP.eq.gain.value=CP.coarse?5:0;CP.lim=c.createDynamicsCompressor();CP.lim.threshold.value=-16;CP.lim.knee.value=8;CP.lim.ratio.value=8;CP.eq.connect(CP.lim)}
  SFX.g.disconnect();SFX.g.connect(CP.eq);CP.lim.disconnect();
  if(compat&&c.createMediaStreamDestination){if(!CP.ms){CP.ms=c.createMediaStreamDestination();CP.el=new Audio();CP.el.setAttribute('playsinline','');CP.el.srcObject=CP.ms.stream}CP.lim.connect(CP.ms);const p=CP.el.play();if(p&&p.catch)p.catch(()=>{});CP.compat=true}
  else{if(CP.el)CP.el.pause();CP.lim.connect(c.destination);CP.compat=false}return true}catch(e){try{SFX.g.connect(c.destination)}catch(x){}return false}}
function cpUnlock(){if(!SFX.on)return;
 try{if(navigator.audioSession&&navigator.audioSession.type!=='playback')navigator.audioSession.type='playback'}catch(e){}
 sfxInit();const c=SFX.ctx;if(!c)return;if(c.state!=='running'){try{const p=c.resume();if(p&&p.catch)p.catch(()=>{})}catch(e){}}
 if(!CP.routed){CP.routed=true;cpRoute(CP.compat)}else if(CP.compat&&CP.el&&CP.el.paused&&!document.hidden){const p=CP.el.play();if(p&&p.catch)p.catch(()=>{})}
 if(!CP.hello){const go=()=>{if(c.state==='running'&&!CP.hello&&SFX.on){CP.hello=true;CPS.take5()}};go();if(!CP.hello&&!CP.helloL){CP.helloL=true;try{c.addEventListener('statechange',go)}catch(e){}}}
 if(!CP.unl){CP.unl=true;try{const s=c.createBufferSource();s.buffer=c.createBuffer(1,1,22050);s.connect(c.destination);s.start(0)}catch(e){}
  try{if(window.speechSynthesis){const v=cpVoice();if(v){const u=new SpeechSynthesisUtterance(' ');u.voice=v;u.volume=0;speechSynthesis.speak(u)}}}catch(e){}
  if(CP.ios)cpSilent()}
 else if(CP.sil&&CP.sil.paused&&!document.hidden){const p=CP.sil.play();if(p&&p.catch)p.catch(()=>{})}}
['touchend','pointerup','click','keydown'].forEach(ev=>document.addEventListener(ev,cpUnlock,{capture:true,passive:true}));
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(CP.sil)CP.sil.pause();if(CP.el)CP.el.pause();try{if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}}});

/* ---- suoni nuovi: gong dell'altoparlante e segnali di esito ---- */
const CPS={
 gong(){tone(659.3,1.1,'sine',.13);tone(1318.5,.5,'sine',.03);tone(523.3,1.1,'sine',.13,null,.42);tone(1046.5,.5,'sine',.03,null,.42);tone(392,1.7,'sine',.14,null,.84);tone(784,.8,'sine',.03,null,.84)},
 cash(){noise(.05,5200,.08,2);tone(1568,.16,'triangle',.07);tone(2093,.42,'triangle',.08,null,.09)},
 star(){tone(1318.5,.5,'sine',.1);tone(2637,.3,'sine',.035)},
 win(){[523.3,659.3,784,1046.5].forEach((f,i)=>tone(f,i===3?.9:.22,'triangle',.09,null,i*.13));tone(1568,.8,'sine',.04,null,.39)},
 fail(){tone(311.1,.38,'triangle',.09);tone(233.1,.7,'triangle',.1,null,.3);tone(116.5,.7,'sine',.06,null,.3)},
 rank(){[392,523.3,659.3,784,1046.5,1318.5].forEach((f,i)=>tone(f,i===5?1.2:.2,'triangle',.085,null,i*.11));tone(2093,1,'sine',.03,null,.55)},
 take5(){tone(740,.1,'sine',.07);tone(988,.24,'sine',.07,null,.1)}};
{const s0=sfx;sfx=function(k){if(CPS[k]){if(!SFX.ctx||!SFX.on||SFX.ctx.state!=='running')return;CPS[k]();return}s0(k)}}
{const v0=sprSay;sprSay=function(l){if(CP.vox)v0(l)}}

/* ---- voce del dispositivo nella lingua dell'interfaccia ---- */
function cpVoice(){try{const vs=speechSynthesis.getVoices(),re=new RegExp('^'+(LANG==='it'?'it':'de'),'i');return vs.find(v=>re.test(v.lang)&&v.localService===true)||null}catch(e){return null}}
function cpSpeak(tx,rate){if(!CP.vox||!SFX.on||!window.speechSynthesis)return false;try{const v=cpVoice();if(!v)return false;const u=new SpeechSynthesisUtterance(tx);u.voice=v;u.lang=v.lang;u.rate=rate||.95;u.pitch=1;u.volume=.95;speechSynthesis.speak(u);return true}catch(e){return false}}

/* ---- altoparlante di reparto ---- */
const PA_POOL=[
 ['Carrello elevatore in manovra al magazzino. Restare sulle corsie pedonali.','Stapler im Lager unterwegs. Bitte auf den Fussgängerwegen bleiben.'],
 ['Promemoria: docce di emergenza e lavaocchi vanno provati e registrati sul cartellino.','Erinnerung: Notduschen und Augenduschen prüfen und auf der Karte eintragen.'],
 ['La qualità ricorda: sul batch record si corregge con una riga sola, data e visto. Mai il bianchetto.','QA erinnert: Korrekturen im Batch Record mit einem Strich, Datum und Visum. Kein Tipp-Ex.'],
 ['Manutenzione al secondo piano per una taratura programmata. Rispettare i cartelli sugli apparecchi.','Instandhaltung im zweiten Stock für eine geplante Kalibrierung. Schilder an den Apparaten beachten.'],
 ['Consegna di azoto al parco serbatoi. Area transennata fino a fine travaso.','Stickstoff-Anlieferung im Tanklager. Bereich bis Ende Umschlag abgesperrt.'],
 ['Oggi in mensa: Älplermagronen con purea di mele. Buon appetito.','Heute in der Kantine: Älplermagronen mit Apfelmus. En Guete.'],
 ['Chi vede un quasi incidente lo segnala. Una segnalazione oggi evita un infortunio domani.','Beinahe-Unfälle melden. Eine Meldung heute verhindert einen Unfall morgen.'],
 ['Promemoria: nelle zone Ex niente telefoni privati né apparecchi non certificati.','Erinnerung: In Ex-Zonen keine privaten Handys und keine nicht zugelassenen Geräte.'],
 ['Formazione antincendio annuale: iscrizioni dal capoturno.','Jährliche Brandschutzschulung: Anmeldung bei der Schichtführung.']];
const PA_ICO='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#171b1f" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10v4h3l6 4V6l-6 4H4z"/><path d="M17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11"/></svg>';
function cpPA(it,de,ms){const tx=acL(it,de);if(typeof mhNote==='function')mhNote('pa',tx);sfx('gong');let b=$('#pa');if(!b){b=document.createElement('div');b.id='pa';b.setAttribute('role','status');($('#stage')||document.body).appendChild(b)}
 b.innerHTML=`<i>${PA_ICO}</i><div><small>${acL('Altoparlante di reparto','Betriebsdurchsage')}</small><b>${esc(tx)}</b></div>`;b.classList.remove('on');void b.offsetWidth;b.classList.add('on');clearTimeout(CP.paH);CP.paH=setTimeout(()=>b.classList.remove('on'),ms||9000);
 setTimeout(()=>cpSpeak(tx,.93),1500)}
function cpReward(n,why){try{const st=gtaStore();st.cash=(st.cash||0)+n;gtaSave(st)}catch(e){}sfx('cash');toast('+'+gtaF(n)+' · '+why)}

/* ---- LMRA: quattro controlli prima di entrare in reparto ---- */
const LM_ICO={task:'<path d="M9 4h6v3H9zM7 6H5v14h14V6h-2M9 12l2 2 4-4"/>',ppe:'<path d="M4 15a8 8 0 0 1 16 0M2 15h20v3H2zM12 7v4"/>',exit:'<path d="M14 4h6v16h-6M4 12h10M10 8l4 4-4 4"/>',chg:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'};
function cpLmra(){CP.lmra=true;CP.lmraPend=true;CP.lmraAt=performance.now();sfx('take5');const missing=()=>typeof ppeMiss==='function'?ppeMiss('base'):[];
 const status=()=>{const n=$('#lmn');if(n)n.textContent=$$('#card .lmq.on').length+' / 4 · '+acL('Controlli confermati','Prüfpunkte bestätigt')};
 const Q=[['task',acL('So cosa devo fare','Ich kenne meinen Auftrag')],['ppe',acL('Ho i DPI giusti','Richtige PSA an')],['exit',acL('Vie di fuga e doccia: viste','Fluchtweg und Notdusche gesehen')],['chg',acL('Niente di strano intorno','Nichts Ungewöhnliches')]];
 card({title:'LMRA',sub:acL('Ultimo controllo dei rischi · 10 secondi','Last Minute Risk Analysis · 10 Sekunden'),
  body:`<div class="lm">${Q.map(q=>`<button type="button" class="lmq" aria-pressed="false" data-lm="${q[0]}"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${LM_ICO[q[0]]}</svg><span>${esc(q[1])}</span></button>`).join('')}</div><p class="lmn bio-inline-feedback" id="lmn" data-bio-feedback role="status" aria-live="polite">0 / 4 · ${acL('Controlli confermati','Prüfpunkte bestätigt')}</p>`,
  btns:[{l:acL('Via libera','Freie Bahn'),c:'big',fn:()=>{if($$('#card .lmq.on').length<4)return acL('Tocca tutti e quattro i controlli','Alle vier Punkte antippen');const miss=missing();if(miss.length){const p=$('#card [data-lm="ppe"]');p.classList.remove('on');p.classList.add('ko');p.setAttribute('aria-pressed','false');return acL('Ti manca: ','Es fehlt: ')+miss.join(', ')}CP.lmraPend=false;cpReward(10,acL('LMRA fatta','LMRA gemacht'))}},
   {l:acL('Fermo e chiedo','Stopp, ich frage'),fn:()=>{CP.lmraPend=false;sfx('radio');const w=typeof gmWayText==='function'?gmWayText():'';toast(acL('Capoturno: «Giusto fermarsi. ','Schichtführung: «Richtig, dass du stoppst. ')+(w?acL('Adesso: ','Jetzt: ')+w:acL('Guarda il tablet.','Schau aufs Tablet.'))+'»')}}],
  after:()=>{$$('#card .lmq').forEach(b=>b.onclick=()=>{const miss=missing();if(b.dataset.lm==='ppe'&&miss.length&&!b.classList.contains('on')){b.classList.add('ko');$('#lmn').textContent=acL('Ti manca: ','Es fehlt: ')+miss.join(', ');sfx('deny');return}b.classList.remove('ko');b.classList.toggle('on');b.setAttribute('aria-pressed',String(b.classList.contains('on')));status()})}})}

/* chi chiude o copre la scheda LMRA senza rispondere lascia una traccia (per capire da dove arriva) */
{const c0=closeCard;closeCard=function(){try{if(CP.lmraPend&&document.querySelector('#card .lm'))CP.lmraLost={t:Math.round(performance.now()),why:(new Error().stack||'').split('\n').slice(2,4).join('|').replace(/\s+/g,' ')}}catch(e){}return c0.apply(this,arguments)}}

/* ---- ritmo degli annunci e momento della LMRA ---- */
function cpArm(){const now=performance.now()/1000;CP.lmraPend=false;CP.first=true;CP.h2=false;CP.paNext=now+9;CP.lmra=typeof MODE!=='undefined'&&MODE==='exam'}
{const a0=gmStart;gmStart=function(){const r=a0.apply(this,arguments);try{cpArm()}catch(e){}return r};const b0=gmResume;gmResume=function(){const r=b0.apply(this,arguments);try{cpArm();CP.first=false;CP.paNext+=60}catch(e){}return r}}
/* Resolve first-entry safety before starting a competing equipment interaction. Read the current position, not the previous frame's room. */
function cpEntryReviewDue(){return GM.started&&!GM.over&&VIEW==='fp'&&!PL.sg&&!PL.lift&&roomOf(PL)==='prod'&&(!CP.lmra||CP.lmraPend)}
function cpRequireEntryReview(){if(!cpEntryReviewDue())return false;if(!gmBlocked())cpLmra();return true}
/* The entry review is the player's own action (owner P0 2026-12-10: the card used to open by itself on entering production and again every 15 s, covering the view).
   Door post "LMRA durchführen" in the corridor (hotspot lmra:door, E), the objective points to it once the player stands in production without a review, and the
   gate cpRequireEntryReview opens the card when equipment is used first. Nothing opens by itself, nothing re-opens on a timer. */
const CP_POST={x:9.5,z:5.45};
const cpLmraOwed=()=>GM.started&&!GM.over&&(!CP.lmra||CP.lmraPend);
function cpLmraObjective(){if(!cpEntryReviewDue()||gmBlocked())return null;const h=typeof HSI!=='undefined'?HSI['lmra:door']:null;if(!h)return null;
 return {k:'go',ic:'go',h,title:acL('Fai la LMRA','LMRA durchführen'),sub:acL('Prima di usare gli impianti: ultimo controllo dei rischi alla colonnina.','Vor der Arbeit an Anlagen: letzter Risikocheck am Pfosten im Gang.')}}
{const g0=gmUse;gmUse=function(id){if(id==='lmra:door'){if(cpLmraOwed()&&!gmBlocked())cpLmra();return}return g0.apply(this,arguments)}}
{const v0=gmVerb;gmVerb=function(id){return id==='lmra:door'?acL('Fai la LMRA','LMRA durchführen'):v0.apply(this,arguments)}}
function cpTick(){if(!GM.started||GM.over||gmBlocked())return;const now=performance.now()/1000;
 if(E.HY1&&E.HY1.h2On&&!CP.h2){CP.h2=true;CP.paNext=now+150+Math.random()*90;cpPA('Idrogenazione in corso in HY1. Vietati fiamme libere e lavori a caldo in tutta l’area.','Hydrierung in HY1 läuft. Offenes Feuer und Heissarbeiten im ganzen Bereich verboten.');return}
 if(now<CP.paNext)return;CP.paNext=now+170+Math.random()*120;
 if(CP.first){CP.first=false;cpPA('Buon turno a tutti. Prima di entrare in reparto: DPI completi e controllo dei rischi.','Gute Schicht allerseits. Vor dem Betreten des Betriebs: vollständige PSA und Risikocheck.');return}
 let i;do{i=Math.floor(Math.random()*PA_POOL.length)}while(i===CP.paLast);CP.paLast=i;cpPA(PA_POOL[i][0],PA_POOL[i][1])}
{const p0=worldPost;worldPost=function(dt){p0(dt);try{cpTick()}catch(e){}}}

/* ---- feedback del capoturno, costruito sulla valutazione basata sulle prove (sim/assess.js) ---- */
function cpFeedback(rk0){const box=$('#modal .mbox.rep'),A=GM.assess,hero=box&&box.querySelector('.db-two');if(!hero||!A)return;
 /* BIO-09: the supervisor's words follow the evidence-based assessment (sim/assess.js), never the absence of errors */
 const O={not_assessed:['Hai chiuso prima che potessi valutare qualcosa. Ricominciamo insieme dal primo passo.','Du hast beendet, bevor ich etwas beurteilen konnte. Wir fangen nochmals mit dem ersten Schritt an.'],
  incomplete:['Turno chiuso prima della fine: il lavoro aperto passa al prossimo turno con una consegna.','Schicht vor dem Ende beendet: die offene Arbeit geht mit einer Übergabe an die nächste Schicht.'],
  failed:['Così non va: il punto critico lo vediamo con calma prima del prossimo turno.','So geht es nicht: den kritischen Punkt besprechen wir in Ruhe vor der nächsten Schicht.'],
  needs_work:['Lavoro fatto, ma un paio di cose vanno sistemate.','Arbeit erledigt, aber ein paar Punkte müssen besser werden.'],
  completed:['Lavoro fatto e nessun errore visto. Per una valutazione completa mi servono più prove.','Arbeit erledigt, ich habe keinen Fehler gesehen. Für eine volle Bewertung brauche ich mehr Nachweise.'],
  passed:['Turno pulito. Così si lavora.','Saubere Schicht. So wird gearbeitet.']}[A.outcome],open=acL(O[0],O[1]);
 let up='';try{const rk1=gtaRank(gtaStore().xp||0);if(rk0!=null&&rk1>rk0)up=`<div class="cp-up">${acL('Promozione','Beförderung')} · <b>${esc(acL(GT_RANK[rk1][1],GT_RANK[rk1][2]))}</b></div>`}catch(e){}
 hero.insertAdjacentHTML('beforebegin',`${up}<div class="cp-fb db-fb"><div class="cp-av" aria-hidden="true">${acL('CT','SL')}</div><div class="cp-tx"><small>${acL('Capoturno','Schichtleitung')}</small><p>${esc(open)}</p></div></div>`);
 /* subjective satisfaction: separate from the assessment and clearly labelled as such */
 const det=box.querySelector('.db-audit');if(det)det.insertAdjacentHTML('beforebegin',`<div class="cp-pu db-pu"><span>${acL('La tua impressione (non fa parte della valutazione)','Deine Einschätzung (nicht Teil der Bewertung)')}</span><button data-pu="2">${acL('Bene','Gut')}</button><button data-pu="1">${acL('Così così','Geht so')}</button><button data-pu="0">${acL('Male','Schlecht')}</button><small class="cp-pn">${acL('Resta su questo dispositivo.','Bleibt auf diesem Gerät.')}</small></div>`);
 $$('#modal .cp-pu button').forEach(b=>b.onclick=()=>{const v=+b.dataset.pu;try{const st=gtaStore();st.pulse=(st.pulse||[]).concat([[GM.mis.id,v]]).slice(-20);gtaSave(st)}catch(e){}sfx('click');
  $('#modal .cp-pu').innerHTML=`<em>${esc(v===2?acL('Bene. Andiamo avanti così.','Gut. Weiter so.'):v===1?acL('Va bene. Il punto meno sicuro lo ripassiamo in Accademia.','In Ordnung. Den unsicheren Punkt üben wir in der Akademie.'):acL('Grazie della franchezza. Il prossimo turno lo facciamo insieme, un passo alla volta.','Danke für die Offenheit. Die nächste Schicht machen wir zusammen, Schritt für Schritt.'))}</em>`});
 const done=A.dims.completion.st==='complete';if(up)sfx('rank');else if(A.outcome==='passed'||A.outcome==='completed')sfx('win');else if(A.outcome==='failed')sfx('fail');if(done&&$('#modal .gt-pay'))setTimeout(()=>sfx('cash'),950);setTimeout(()=>{if(GM.assess===A&&$('#modal .mbox.rep')===box)cpSpeak(open,.95,{chan:'radio',speaker:'SL1'})},1300)}
{const r0=gmReport;gmReport=function(){let rk0=null;try{rk0=gtaRank(gtaStore().xp||0)}catch(e){}r0();try{cpFeedback(rk0)}catch(e){console.error('corp',e)}};report=gmReport}

/* ---- prova audio dalla schermata iniziale ---- */
function cpTitleAudio(){if(!SFX.on){sfxToggle();cpSave()}cpUnlock();const m=$('#gt-aum');if(m)m.textContent='…';setTimeout(()=>{const c=SFX.ctx,ok=c&&c.state==='running';if(ok)CPS.gong();if(m)m.textContent=!c?acL('Questo browser non offre audio.','Dieser Browser bietet kein Audio.'):ok?acL('Sentito il gong? Se no: togli il silenzioso (levetta sul fianco) e alza il volume con i tasti. Ancora muto: Menu → Audio → Modalità iPhone.','Gong gehört? Wenn nicht: Stummschalter (seitlich) aus und Lautstärke mit den Tasten erhöhen. Immer noch stumm: Menü → Audio → iPhone-Modus.'):acL('Audio bloccato (stato: ','Audio blockiert (Status: ')+c.state+acL('). Tocca di nuovo; se resta così apri il link in Safari.','). Nochmals tippen; sonst den Link in Safari öffnen.')},420)}
function cpTech(){const c=SFX.ctx;let a='-';try{a=navigator.audioSession?navigator.audioSession.type:'n/d'}catch(e){}return (c?c.state+' · '+c.sampleRate+' Hz':'no ctx')+' · session '+a+(CP.ios?' · loop '+(CP.sil?(CP.sil.paused?'fermo':'ok')+(CP.silErr?' '+CP.silErr:''):'-'):'')+(CP.compat?' · compat '+(CP.el&&!CP.el.paused?'ok':'fermo'):'')}

/* ---- pannello Audio: stato, volume, prove ---- */
function cpAudio(){const C=window.AudioContext||window.webkitAudioContext,st=()=>!C?['k',acL('Audio non disponibile in questo browser','Audio in diesem Browser nicht verfügbar')]:!SFX.on?['w',acL('Suoni spenti','Töne aus')]:SFX.ctx&&SFX.ctx.state==='running'?['g',acL('Audio attivo','Audio aktiv')]:['w',acL('In attesa: tocca una prova qui sotto','Wartet: tippe unten auf einen Test')];
 const T=[['click',acL('Clic','Klick')],['valve',acL('Valvola','Ventil')],['alarm',acL('Allarme','Alarm')],['win',acL('Premio','Belohnung')],['pa',acL('Annuncio','Durchsage')],['vox',acL('Voce','Stimme')]];
 card({title:'Audio',sub:acL('Stato, volume e prove','Status, Lautstärke und Tests'),body:`<div class="au"><p class="au-st" id="au-st"></p>
  <label class="au-row"><span>${acL('Volume','Lautstärke')}</span><input type="range" id="au-v" min="0" max="150" step="5" value="${Math.round(SFX.volume*100)}"></label>
  <div class="au-tg"><button class="lmq ${SFX.on?'on':''}" id="au-on"><span>${acL('Suoni','Töne')}</span></button><button class="lmq ${CP.vox?'on':''}" id="au-vx"><span>${acL('Voci e annunci','Stimmen und Durchsagen')}</span></button><button class="lmq ${CP.compat?'on':''}" id="au-cp" style="grid-column:1/-1"><span>${acL('Modalità iPhone · se resta muto','iPhone-Modus · falls es stumm bleibt')}</span></button></div>
  <div class="au-t">${T.map(x=>`<button class="b" data-au="${x[0]}">${esc(x[1])}</button>`).join('')}</div>
  <p class="au-n">${CP.ios?acL('iPhone: se non senti nulla alza il volume con i tasti laterali e togli il silenzioso.','iPhone: Wenn nichts zu hören ist, Lautstärke mit den Seitentasten erhöhen und Stummschaltung aufheben.'):acL('Se non senti nulla controlla il volume del dispositivo.','Wenn nichts zu hören ist, die Gerätelautstärke prüfen.')}</p><p class="au-n" id="au-vn"></p><p class="au-n au-k" id="au-tk"></p></div>`,btns:[{l:'Chiudi',c:'big'}],
  after:()=>{const up=()=>{const e=$('#au-st');if(!e){clearInterval(iv);return}const s=st();e.className='au-st '+s[0];e.textContent=s[1];const v=window.speechSynthesis?cpVoice():null;$('#au-tk').textContent=cpTech();$('#au-vn').textContent=v?acL('Voce del dispositivo: ','Gerätestimme: ')+v.name:acL('Nessuna voce in italiano su questo dispositivo: gli annunci restano a schermo.','Keine deutsche Stimme auf diesem Gerät: Durchsagen bleiben auf dem Bildschirm.')},iv=setInterval(up,400);up();
   $('#au-v').oninput=e=>{SFX.volume=+e.target.value/100;if(SFX.g)SFX.g.gain.setTargetAtTime(SFX.on?SFX.volume:0,SFX.ctx.currentTime,.05);cpSave()};$('#au-v').onchange=()=>sfx('click');
   $('#au-on').onclick=e=>{sfxToggle();e.currentTarget.classList.toggle('on',SFX.on);cpSave();if(SFX.on)cpUnlock();up()};$('#au-cp').onclick=e=>{cpUnlock();cpRoute(!CP.compat);e.currentTarget.classList.toggle('on',CP.compat);cpSave();setTimeout(()=>{SFX.last.gong=0;sfx('gong')},250);up()};$('#au-vx').onclick=e=>{CP.vox=!CP.vox;e.currentTarget.classList.toggle('on',CP.vox);cpSave();if(!CP.vox)try{speechSynthesis.cancel()}catch(x){}};
   $$('#card [data-au]').forEach(b=>b.onclick=()=>{const k=b.dataset.au;if(k==='pa')cpPA('Prova dell’altoparlante: questo è un annuncio di prova.','Lautsprechertest: dies ist eine Testdurchsage.',6000);else if(k==='vox'){if(!cpSpeak(acL('Prova voce. Uno, due, tre.','Stimmtest. Eins, zwei, drei.')))toast(acL('Voce non disponibile o spenta','Stimme nicht verfügbar oder aus'))}else{SFX.last[k]=0;sfx(k)}})}})}
{const m0=gmMenuBtn;gmMenuBtn=function(){m0();const b=$('#m5');if(b)b.onclick=()=>{closeCard();cpAudio()}}}
window.CORPDBG={cpTick,cpRoute,cpTech,cpTitleAudio,CP,cpPA,cpLmra,cpAudio,cpUnlock,cpSpeak,CPS,PA_POOL};

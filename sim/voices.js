/* ================= BATTUTE DEI COLLEGHI IN SVIZZERO TEDESCO =================
   Il collega via radio commenta quello che succede: ispezione andata bene o male, DPI dimenticati, deviazioni,
   Znüni, fine turno. Testo in dialetto con il sottotitolo nella lingua scelta.
   Voce: se esiste una registrazione vera con il codice della battuta (assets/voice/<codice>.mp3 nel build, oppure
   caricata dal menu e salvata nel browser) si sente quella; altrimenti, se il dispositivo ha una voce tedesca
   di sintesi, la legge quella. Nessuna registrazione di terzi è inclusa: vanno fatte con i colleghi veri. */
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
 ['isp_come_2','isp_come','Achtung, Bsuech! Kittel zue und fründlich lächle.','Attenzione, visita! Camice chiuso e un bel sorriso.','Achtung, Besuch! Kittel zu und freundlich lächeln.'],
 ['isp_ok_1','isp_ok','Bravo! Kei einzigi Beanstandig. Hüt zahl ich de Kafi.','Bravo! Nemmeno un rilievo. Oggi il caffè lo pago io.','Bravo! Keine einzige Beanstandung. Heute zahle ich den Kaffee.'],
 ['isp_ok_2','isp_ok','Guet gange! D Inspektion het sogar glächlet.','Andata bene! L’ispezione ha perfino sorriso.','Gut gegangen! Die Inspektion hat sogar gelächelt.'],
 ['isp_fail_1','isp_fail','Ui ui ui… das het de Inspektion gar nöd gfalle.','Ahi ahi ahi… all’ispezione non è piaciuto per niente.','Ui ui ui… das hat der Inspektion gar nicht gefallen.'],
 ['isp_fail_2','isp_fail','Chopf hoch. Morn mached mer s besser, mit Underschrift.','Su con la testa. Domani facciamo meglio, con la firma.','Kopf hoch. Morgen machen wir es besser, mit Unterschrift.'],
 ['isp_fail_3','isp_fail','Da hämmer de Salat. Jetzt gits Husufgabe.','Ecco il pasticcio. Adesso ci sono i compiti a casa.','Da haben wir den Salat. Jetzt gibt es Hausaufgaben.'],
 ['znueni_1','znueni','Znüni! Wär holt d Gipfeli?','Pausa delle nove! Chi va a prendere i cornetti?','Znüni! Wer holt die Gipfeli?'],
 ['zmittag_1','zmittag','En Guete! Aber zerscht Händ wäsche.','Buon appetito! Ma prima lavarsi le mani.','En Guete! Aber zuerst Hände waschen.'],
 ['wait_1','wait','Nume nid gsprängt. Guet Ding wott Wiil ha.','Con calma. Le cose buone vogliono tempo.','Nur nicht hetzen. Gut Ding will Weile haben.'],
 ['wait_2','wait','Geduld. De Kristall wachst nöd schnäller, wenn d zueluegsch.','Pazienza. Il cristallo non cresce più in fretta se lo guardi.','Geduld. Der Kristall wächst nicht schneller, wenn du zuschaust.'],
 ['end_1','end','Fiirabig! Schöne Abig mitenand.','Fine turno! Buona serata a tutti.','Feierabend! Schönen Abend miteinander.'],
 ['end_2','end','Schicht fertig. D Übergab isch gmacht, gäll?','Turno finito. La consegna l’hai fatta, vero?','Schicht fertig. Die Übergabe ist gemacht, oder?']];
const SPV={on:true,last:-99,n:0,rec:{},db:null,seen:{},viol:0,stepI:-1,stepT:0,hr:-1,cur:null};
try{SPV.on=localStorage.getItem('pharma-voci')!=='0'}catch(e){}
/* ---- registrazioni caricate dall'utente: restano in questo browser ---- */
function sprDB(cb){if(SPV.db)return cb(SPV.db);try{const r=indexedDB.open('pharma-voci',1);r.onupgradeneeded=()=>r.result.createObjectStore('clip');r.onsuccess=()=>{SPV.db=r.result;cb(SPV.db)};r.onerror=()=>cb(null)}catch(e){cb(null)}}
function sprLoadAll(){sprDB(db=>{if(!db)return;try{const st=db.transaction('clip').objectStore('clip'),rq=st.openCursor();rq.onsuccess=()=>{const c=rq.result;if(!c)return;try{SPV.rec[c.key]=URL.createObjectURL(c.value)}catch(e){}c.continue()}}catch(e){}})}
function sprKeyOf(name){const b=name.toLowerCase().replace(/\.[a-z0-9]+$/,'').replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');return SPR.some(l=>l[0]===b)?b:null}
function sprAddFiles(files,done){let n=0,bad=[];[...files].forEach(f=>{const k=sprKeyOf(f.name);if(!k||!/^audio\//.test(f.type||'audio/x')){bad.push(f.name);return}n++;try{SPV.rec[k]=URL.createObjectURL(f)}catch(e){}sprDB(db=>{if(!db)return;try{db.transaction('clip','readwrite').objectStore('clip').put(f,k)}catch(e){}})});done(n,bad)}
function sprDel(k){delete SPV.rec[k];sprDB(db=>{if(!db)return;try{db.transaction('clip','readwrite').objectStore('clip').delete(k)}catch(e){}})}
function sprClip(k){return SPV.rec[k]||(typeof ASSET!=='undefined'&&ASSET['voice_'+k])||null}
/* ---- voce ---- */
function sprVoice(){try{const vs=speechSynthesis.getVoices();return vs.find(v=>/^de[-_]CH/i.test(v.lang))||vs.find(v=>/^de/i.test(v.lang))||null}catch(e){return null}}
function sprSay(l){if(typeof SFX!=='undefined'&&SFX.on===false)return;try{if(SPV.cur){SPV.cur.pause();SPV.cur=null}if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}
 const u=sprClip(l[0]);if(u){try{const a=new Audio(u);a.volume=.9;SPV.cur=a;const p=a.play();if(p&&p.catch)p.catch(()=>{})}catch(e){}return}
 try{const v=sprVoice();if(!v)return;const s=new SpeechSynthesisUtterance(/^de[-_]CH/i.test(v.lang)?l[2]:l[4]);s.voice=v;s.lang=v.lang;s.rate=.96;s.pitch=.92;s.volume=.9;speechSynthesis.speak(s)}catch(e){}}
/* ---- fumetto radio ---- */
function sprShow(l){let b=$('#spr');if(!b){b=document.createElement('div');b.id='spr';($('#stage')||document.body).appendChild(b)}
 b.innerHTML=`<i>U</i><div><small>Urs · ${t(_('collega via radio'))}</small><b>${esc(l[2])}</b><span>${esc(LANG==='de'?l[4]:l[3])}</span></div>`;b.classList.remove('on');void b.offsetWidth;b.classList.add('on');clearTimeout(SPV.hide);SPV.hide=setTimeout(()=>b.classList.remove('on'),7500)}
/* una battuta per contesto: mai due di fila uguali, non più di una ogni mezzo minuto (ispezione e fine turno passano sempre) */
function spr(ctx,force){if(!SPV.on||typeof GM==='undefined'||!GM.started)return;const now=performance.now()/1000;if(!force&&now-SPV.last<28)return;const L=SPR.filter(l=>l[1]===ctx);if(!L.length)return;
 let l=L[Math.floor(Math.random()*L.length)];if(L.length>1&&SPV.seen[ctx]===l[0])l=L[(L.indexOf(l)+1)%L.length];SPV.seen[ctx]=l[0];SPV.last=now;sprShow(l);sprSay(l)}
/* ---- elenco, prova e caricamento delle registrazioni ---- */
function sprCard(){const row=l=>`<div class="sprr"><button data-sp="${l[0]}" title="${t(_('Ascolta'))}">▶</button><div><code>${l[0]}</code><b>${esc(l[2])}</b><span>${esc(LANG==='de'?l[4]:l[3])}</span></div><em class="${sprClip(l[0])?'ok':''}">${sprClip(l[0])?t(_('registrata')):(SPV.rec[l[0]]?'':t(_('voce di sintesi')))}</em></div>`;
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

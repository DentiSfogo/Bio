/* ================= INGRESSO DIRETTO: SI GIOCA SUBITO =================
   Prima c'era un modulo d'iscrizione: profilo, otto lezioni, pacchetti, modalità, prerequisiti. Passava la voglia.
   Adesso: un tasto. «Gioca» ti mette nello spogliatoio con la prossima missione, guidata, senza blocchi.
   Il reparto, le procedure e i controlli sono identici; cambia solo quanta burocrazia c'è prima di entrare.
   Il percorso con qualifiche (Accademia) resta, ma è una scelta e non una porta chiusa. */
const GTA={k:'pharma-gta-v1',nk:'pharma-gta-next',order:['m1','m2','m3','m4','m5','full'],lvl:0,saved:null,fresh:false};
function gtaStore(){try{const s=JSON.parse(localStorage.getItem(GTA.k)||'{}');return s&&typeof s==='object'&&!Array.isArray(s)?s:{}}catch(e){return {}}}
function gtaSave(s){try{localStorage.setItem(GTA.k,JSON.stringify(s))}catch(e){}}
function gtaNext(){const d=gtaStore().done||{};return GTA.order.find(m=>!d[m])||'full'}
function gtaLabel(m){return m.id==='full'?acL('Lotto completo','Ganze Charge'):acL('Missione','Mission')+' '+(GTA.order.indexOf(m.id)+1)}
/* ---------- carriera (la parte «tycoon») ----------
   La paga è in franchi di gioco (₣): non sono prezzi né stipendi reali. Quello che la fa salire invece è vero:
   turno completato, sicurezza, documentazione, qualità del lotto, esito dell'ispezione. */
const GT_RANK=[[0,'Apprendista','Lernende/r'],[400,'Operatore di produzione','Produktionsmitarbeiter/in'],[1200,'Operatore esperto','Erfahrene/r Operator/in'],[2600,'Capoturno','Schichtführer/in'],[5000,'Capo reparto','Betriebsleiter/in']];
const GT_MIN={m1:20,m2:25,m3:20,m4:20,m5:25,full:120},GT_HELM=[['w','Bianco','Weiss',0xffffff,0],['y','Giallo','Gelb',0xf2c200,150],['b','Blu','Blau',0x2d6fb4,300],['g','Verde','Grün',0x2f9e5b,450],['o','Arancione','Orange',0xf07a1a,600]];
function gtaRankArt(){const a=typeof ASSET!=='undefined'&&ASSET.bio_award_progress;return typeof a==='string'&&a.startsWith('data:image/webp;base64,')?`<img class="gt-rank-art" src="${a}" alt="" aria-hidden="true" decoding="async">`:''}
function gtaRank(xp){let r=0;GT_RANK.forEach((x,i)=>{if(xp>=x[0])r=i});return r}
function gtaCar(){const s=gtaStore();return {xp:s.xp||0,cash:s.cash||0,kg:s.kg||0,shifts:s.shifts||0,clean:s.clean||0,stars:Object.values(s.best||{}).reduce((a,b)=>a+(b||0),0),best:s.best||{},own:s.own||{w:1},helm:s.helm||'w'}}
function gtaHelm(){const h=GT_HELM.find(x=>x[0]===gtaCar().helm);return h?h[3]:0xffffff}
const gtaStars=n=>'★'.repeat(n)+'☆'.repeat(3-n),gtaF=n=>'₣ '+String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,'’');
const gtaNarrow=()=>matchMedia('(max-width:700px)').matches,gtaTouch=()=>matchMedia('(pointer:coarse)').matches;

/* ---------- schermata del titolo ---------- */
function gtaMenu(saved){GTA.saved=saved;const el=$('#modal'),d=gtaStore().done||{},nd=GTA.order.filter(m=>d[m]).length;let view='home',C=gtaCar();
 const graphicsWarning=()=>W3.ok?'':`<p class="gt-warn" role="status">${esc(webglHelp())}</p>`;
 function home(){const m=MIS.find(x=>x.id===gtaNext());
  return `<div class="gt-logo"><span class="gt-overline">BIO / INDUSTRIAL SIMULATION</span><i>Operator</i><b>Training</b><span>${acL('Reparto API · sintesi del paracetamolo','API-Betrieb · Paracetamol-Synthese')}</span></div>
  <div class="gt-act">${graphicsWarning()}
   <div class="gt-car"><span><b>${esc(acL(GT_RANK[gtaRank(C.xp)][1],GT_RANK[gtaRank(C.xp)][2]))}</b></span><span>${gtaF(C.cash)}</span><span>${C.stars}/18 ★</span><span>${fx(C.kg,0)} kg API</span></div>
   ${saved?`<button class="gt-play" id="gt-res" ${W3.ok?'':'disabled'}><b>${acL('Continua','Weiter')}</b><small>${esc(saved)}</small></button>`:''}
   <button class="gt-play ${saved?'alt':''}" id="gt-go" ${W3.ok?'':'disabled'}><b>${saved?acL('Nuovo turno','Neue Schicht'):acL('Avvia','Starten')}</b><small>${esc(gtaLabel(m))} · ${esc(t(m.n))}${m.id!=='full'?' · '+esc(t(m.dur)):''}</small></button>
   <div class="gt-links"><button id="gt-mis">${acL('Missioni','Missionen')} <em>${nd}/6</em></button><button id="gt-pl">${acL('Reparto','Betrieb')}</button><button id="gt-ac">${acL('Accademia','Akademie')}</button></div><button class="gt-au" id="gt-au"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10v4h3l6 4V6l-6 4H4z"/><path d="M17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11"/></svg>${acL('Prova audio','Audio testen')}</button><p class="gt-aum" id="gt-aum"></p></div>`}
 function plant(){const r=gtaRank(C.xp),nx=GT_RANK[r+1],k=(a,b)=>`<div><b>${a}</b><small>${b}</small></div>`;
  return `<div class="gt-panel"><div class="gt-ph"><button id="gt-back" aria-label="${acL('Indietro','Zurück')}">←</button><b>${acL('Il tuo reparto','Dein Betrieb')}</b><span class="gt-cash">${gtaF(C.cash)}</span></div>
   <div class="gt-rank"><div class="gt-rank-head">${gtaRankArt()}<div><small>${acL('PROGRESSIONE SIMULATA','SIMULIERTER SPIELFORTSCHRITT')}</small><b>${esc(acL(GT_RANK[r][1],GT_RANK[r][2]))}</b><span>${Math.round(C.xp)} XP · ${acL('Livello','Stufe')} ${r+1}/${GT_RANK.length}</span></div></div><i><u style="width:${nx?Math.min(100,(C.xp-GT_RANK[r][0])/(nx[0]-GT_RANK[r][0])*100):100}%"></u></i><small>${nx?acL('Prossimo grado','Nächste Stufe')+': '+esc(acL(nx[1],nx[2]))+' · '+Math.max(0,Math.ceil(nx[0]-C.xp))+' XP':acL('Grado massimo','Höchste Stufe')}</small></div>
   <div class="gt-kpi">${k(C.shifts,acL('turni completati','Schichten abgeschlossen'))}${k(fx(C.kg,0)+' kg',acL('API conforme consegnato','konformer Wirkstoff geliefert'))}${k(C.stars+'/18',acL('stelle','Sterne'))}${k(C.clean,acL('turni senza violazioni di sicurezza','Schichten ohne Sicherheitsverstoss'))}</div>
   <div class="gt-sh"><b>${acL('Colore del casco','Helmfarbe')}</b><div class="gt-helms">${GT_HELM.map(h=>{const own=C.own[h[0]]||!h[4],on=C.helm===h[0];return `<button data-helm="${h[0]}" class="${on?'on':''}" ${!own&&C.cash<h[4]?'disabled':''}><i style="background:#${h[3].toString(16).padStart(6,'0')}"></i><span>${esc(acL(h[1],h[2]))}</span><small>${on?acL('in uso','aktiv'):own?acL('tuo','gekauft'):gtaF(h[4])}</small></button>`}).join('')}</div></div>
   <p class="gt-lvd">${acL('₣ sono franchi di gioco: né prezzi né stipendi reali. Li guadagni chiudendo i turni: contano sicurezza, documentazione, qualità e ispezione.','Spielfranken, Sterne und Helmfarben sind spielerische Belohnungen. Sicherheit, Dokumentation, Qualität und Inspektionen zählen. Keine echten Löhne oder Qualifikationen.')}</p></div>`}
 function list(){return `<div class="gt-panel"><div class="gt-ph"><button id="gt-back" aria-label="${acL('Indietro','Zurück')}">←</button><b>${acL('Scegli la missione','Mission wählen')}</b></div>
   <div class="gt-lv" role="group">${[0,1,2].map(i=>`<button data-lvl="${i}" aria-pressed="${GTA.lvl===i}">${esc(t(LVL[i][0]))}</button>`).join('')}</div><p class="gt-lvd">${esc(t(LVL[GTA.lvl][1]))}</p>
   ${graphicsWarning()}<div class="gt-list">${GTA.order.map((id,i)=>{const m=MIS.find(x=>x.id===id);return `<button class="gt-m ${d[id]?'done':''}" data-mid="${id}" ${W3.ok?'':'disabled'}><i>${String(i+1).padStart(2,'0')}</i><span><b>${esc(t(m.n))}</b><small>${esc(t(m.dur))}${C.best[id]?' · <u>'+gtaStars(C.best[id])+'</u>':''}</small></span><em>${d[id]?'✓':'▶'}</em></button>`}).join('')}</div></div>`}
 function openAcademy(event){
   event.currentTarget.focus({preventScroll:true});
   trMenu(saved);
 }
 function draw(){el.innerHTML=`<div class="gt ${view}">${view==='home'&&typeof ASSET!=='undefined'&&ASSET.bio_home?`<img class="gt-home-art" src="${ASSET.bio_home}" alt="" aria-hidden="true" decoding="async">`: ''}<div class="gt-bar"><span>GMP · Batch · API</span><span class="gt-lang"><button data-l="it" aria-pressed="${LANG==='it'}">IT</button><button data-l="de" aria-pressed="${LANG==='de'}">DE</button></span></div>
  <div class="gt-mid">${view==='home'?home():view==='plant'?plant():list()}${view==='plant'?`<aside class="gt-path"><span class="gt-kicker">TRAININGSPFAD</span><h2>Dein nächster Schritt</h2><p>Vom Kennenlernen zur selbstständigen Übung.</p><ol><li><b>Vorführung &amp; geführtes Training</b><small>Alex erklärt die Aufgabe und die Prüfkriterien.</small></li><li><b>Selbstständige Übung</b><small>Abläufe wiederholen und sicher entscheiden.</small></li><li><b>Praktische Prüfung</b><small>Ohne Lösungshinweise; Auswertung nach dem Lauf.</small></li></ol><button id="gt-path-ac" class="gt-path-cta">Zur Akademie <span>→</span></button><p class="gt-path-note">Spielrang, Sterne und Helmfarben sind Motivation, keine betriebliche Freigabe.</p></aside>`:''}</div><p class="gt-foot">${acL('Ambiente didattico · processo e dati generici e pubblici, nessun dato aziendale','Lernumgebung · generischer Prozess, öffentliche Daten, keine Firmendaten')} · ${acL('Progressi salvati nel browser. Nessun addestramento di modelli AI.','Lernstand lokal im Browser. Kein KI-Modelltraining im Spiel.')} </p></div>`;
  $$('#modal [data-l]').forEach(b=>b.onclick=()=>{setLang(b.dataset.l);draw()});
  if(view==='home'){$('#gt-go').onclick=()=>gtaStart(gtaNext(),0);if($('#gt-res'))$('#gt-res').onclick=()=>{if(gmResume()!==false)gtaAfter()};$('#gt-mis').onclick=()=>{view='list';draw()};$('#gt-pl').onclick=()=>{view='plant';draw()};$('#gt-ac').onclick=openAcademy;$('#gt-au').onclick=()=>{if(typeof cpTitleAudio==='function')cpTitleAudio()}}
  else{$('#gt-back').onclick=()=>{view='home';draw()};if($('#gt-path-ac'))$('#gt-path-ac').onclick=openAcademy;$$('#modal [data-helm]').forEach(b=>b.onclick=()=>{const h=GT_HELM.find(x=>x[0]===b.dataset.helm),st=gtaStore();st.own=st.own||{w:1};if(!st.own[h[0]]&&h[4]){if((st.cash||0)<h[4])return;st.cash-=h[4];st.own[h[0]]=1}st.helm=h[0];gtaSave(st);C=gtaCar();draw()});$$('#modal [data-lvl]').forEach(b=>b.onclick=()=>{GTA.lvl=+b.dataset.lvl;draw()});$$('#modal [data-mid]').forEach(b=>b.onclick=()=>gtaStart(b.dataset.mid,GTA.lvl))}}
 draw();el.hidden=false;
 /* «Prossima missione» dal rapporto: dopo il ricaricamento si entra direttamente */
 let nx=null;try{nx=JSON.parse(localStorage.getItem(GTA.nk)||'null');localStorage.removeItem(GTA.nk)}catch(e){}
 if(nx&&W3.ok&&MIS.some(m=>m.id===nx.mid)){el.innerHTML='<div class="gt wait"></div>';setTimeout(()=>gtaStart(nx.mid,[0,1,2].includes(nx.lvl)?nx.lvl:0),60)}}
gmMenu=function(saved){gtaMenu(saved)};

/* ---------- partenza: niente schede, il reparto davanti ---------- */
function gtaStart(mid,lvl){if(!W3.ok)return;GM.training=false;GM.trainingVersion=TR_VERSION;GM.trainingRecorded=false;GTA.fresh=true;let ok;try{ok=gmStart(mid,lvl,gtaStore().name||'OP1')}finally{GTA.fresh=false}if(ok===false)return;gtaAfter(true)}
function gtaAfter(fresh){if(W3.spin){W3.spin=false;setView('fp')}gmTablet(false);if(fresh)gtaSplash();gtaFace()}
/* all'ingresso si guarda verso il primo obiettivo, non verso il muro */
function gtaFace(n){const h=W3.way?HSI[W3.way]:null;if(!h){if((n||0)<8)setTimeout(()=>gtaFace((n||0)+1),150);return}if(h.fl!==PL.fl)return;const q=hsPos(h),dx=q.x-PL.x,dz=q.z-PL.z;if(Math.hypot(dx,dz)<.3)return;PL.ry=Math.atan2(-dx,-dz);PL.pt=clamp(Math.atan2(q.y-(FLY[PL.fl]+PL.eye),Math.max(.6,Math.hypot(dx,dz))),-.35,.3)}
function gtaSplash(){let s=$('#gt-splash');if(!s){s=document.createElement('div');s.id='gt-splash';$('#stage').appendChild(s)}const m=GM.mis;s.innerHTML=`<small>${esc(gtaLabel(m))}${m.id!=='full'?' · '+esc(t(m.dur)):''} · ${esc(t(LVL[GM.lvl][0]))}</small><b>${esc(t(m.n))}</b>`;s.classList.remove('on');void s.offsetWidth;s.classList.add('on')}
function gtaHint(){let h=$('#gt-hint');if(!h){h=document.createElement('div');h.id='gt-hint';$('#stage').appendChild(h)}
 h.innerHTML=gtaTouch()?`<span><i class="j"></i>${acL('cammina','gehen')}</span><span><i class="d"></i>${acL('trascina per guardare','ziehen: umsehen')}</span><span><i class="u"></i>${acL('tocca i cerchi per usare','Kreise antippen: benutzen')}</span>`
  :`<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>${acL('cammina','gehen')}</span><span><kbd>🖱</kbd>${acL('trascina per guardare','ziehen: umsehen')}</span><span><kbd class="y">E</kbd>${acL('usa','benutzen')}</span><span><kbd>Tab</kbd>Tablet</span><span><kbd>M</kbd>${acL('impianto','Anlage')}</span>`;
 h.classList.add('on');clearTimeout(GTA.ht);GTA.ht=setTimeout(()=>h.classList.remove('on'),7000)}
{const ci0=cardIntro;cardIntro=function(){if(GTA.fresh){gtaHint();return}ci0()}}

/* ---------- l'obiettivo resta sempre a schermo: quando il prossimo gesto è sul tablet lo dice ---------- */
{const wt0=wayTick;wayTick=function(){wt0();const el=$('#way'),tb=$('#tabbtn'),app=$('#app');if(!el.hidden){if(el.classList.contains('tab')){el.classList.remove('tab');tb.classList.remove('pulse')}return}
  const on=GM.started&&!GM.over&&VIEW==='fp'&&!PL.sg&&guided()&&gmCurQ&&!app.classList.contains('tab-on')&&!app.classList.contains('dcs-on'),txt=on?gmWayText():'';
  if(!txt){if(el.classList.contains('tab')){el.classList.remove('tab');tb.classList.remove('pulse')}return}
  el.hidden=false;el.classList.add('tab');tb.classList.add('pulse');const sig='gt|'+txt;if(el.dataset.s!==sig){el.dataset.s=sig;el.innerHTML=`<svg viewBox="0 0 24 24"><rect x="5" y="2.5" width="14" height="19" rx="2.5" fill="none" stroke="#171b1f" stroke-width="2"/><path d="M9 8h6M9 12h6M9 16h3" stroke="#171b1f" stroke-width="2" stroke-linecap="round"/></svg><span>${esc(txt)}</span><small>Tablet</small>`}};
 $('#way').addEventListener('click',()=>{if($('#way').classList.contains('tab'))gmTablet(true)})}

/* ---------- fine missione: si va avanti con un tocco ---------- */
{const rep0=gmReport;gmReport=function(){rep0();try{const A=GM.assess,done=!!A&&A.dims.completion.st==='complete',s=gtaStore(),i=GTA.order.indexOf(GM.mis.id),nid=done?GTA.order[i+1]:GM.mis.id,box=$('#modal .mbtn');
   /* BIO-09: pay and stars only from an assessed, completed shift (sim/assess.js), never from unobserved "perfect" scores */
   const mult=[1,1.5,2][GM.lvl]||1,base=(GT_MIN[GM.mis.id]||20)*10,stars=!done?0:A.outcome==='passed'?3:A.outcome==='completed'?2:A.outcome==='needs_work'?1:0,pay=done?Math.round(base*mult*stars/3):0;
   const key=GM.mis.id+'|'+GM.lvl+'|'+Math.round(GM.t0||0)+'|'+Math.round(SIM.t),r0=gtaRank(s.xp||0);let first=s.lastKey!==key;
   if(first){s.lastKey=key;if(done){(s.done||(s.done={}))[GM.mis.id]=1;s.xp=(s.xp||0)+pay;s.cash=(s.cash||0)+pay;s.shifts=(s.shifts||0)+1;if(!FLD.viol.length)s.clean=(s.clean||0)+1;s.best=s.best||{};s.best[GM.mis.id]=Math.max(s.best[GM.mis.id]||0,stars);
     try{if(F.qc&&F.qc.kg&&QSPEC(F.qc).every(r=>r[3]))s.kg=(s.kg||0)+F.qc.kg}catch(e){}}gtaSave(s)}
   const r1=gtaRank(s.xp||0),anchor=$('#modal .db-next');if(anchor&&done){const d=document.createElement('div');d.className='gt-pay db-pay';d.innerHTML=`${gtaRankArt()}<div class="gt-st" aria-label="${stars} / 3">${gtaStars(stars)}</div><div><b>${acL('Paga del turno','Schichtlohn')} +${gtaF(pay)}</b><small>${esc(acL(GT_RANK[r1][1],GT_RANK[r1][2]))} · ${acL('in cassa','Kasse')} ${gtaF(s.cash||0)} · ${acL('₣ = franchi di gioco','₣ = Spielfranken')}${first&&r1>r0?' · <em>'+acL('Nuovo grado','Neue Stufe')+': '+esc(acL(GT_RANK[r1][1],GT_RANK[r1][2]))+'</em>':''}</small></div>`;anchor.after(d)}
   if(box&&$('#rnew')){$('#rnew').textContent=acL('Menu','Menü');$('#rnew').classList.remove('big');if(nid){const nm=MIS.find(m=>m.id===nid),b=document.createElement('button');b.className='b big acc';b.id='gt-next';b.textContent=(done?acL('Prossima missione','Nächste Mission')+' · '+t(nm.n):acL('Riprova la missione','Mission wiederholen'))+' →';
     b.onclick=()=>{try{localStorage.removeItem(SK3);localStorage.setItem(GTA.nk,JSON.stringify({mid:nid,lvl:GM.lvl}))}catch(e){}location.reload()};box.appendChild(b)}}}catch(e){console.error('gta report',e)}};report=gmReport}

/* ---------- telefono: la velocità è un solo tasto che cicla ---------- */
$('#spd').addEventListener('click',e=>{if(!gtaNarrow())return;const b=e.target.closest('button');if(!b)return;e.stopPropagation();const L=[.1667,1,5,20,60,0],cur=SIM.paused?0:SIM.speed,i=L.findIndex(v=>Math.abs(v-cur)<.01);setSpeed(L[(i+1)%L.length])},true);
addEventListener('pointerdown',()=>{if(GM.started&&typeof sfxInit==='function')sfxInit()},{passive:true});

/* ---------- la schermata del titolo lascia vedere il reparto; dall'Accademia si torna indietro ---------- */
function gtaTitle(){const m=$('#modal'),on=!!m.querySelector('.gt');m.classList.toggle('gt-on',on);$('#app').classList.toggle('gt-title',on&&!m.hidden)}
new MutationObserver(()=>{const m=$('#modal');gtaTitle();const h=m.querySelector('.ac-head');if(h&&!m.querySelector('#gt-acback')&&!GM.started){const b=document.createElement('button');b.id='gt-acback';b.type='button';b.textContent='← '+acL('Gioca subito','Sofort spielen');b.onclick=()=>gtaMenu(GTA.saved);h.prepend(b)}}).observe($('#modal'),{childList:true,attributes:true,attributeFilter:['hidden']});
{const cm0=chrMe;chrMe=function(){const o=cm0();if(o&&o.helm!=null)o.helm=gtaHelm();return o}}
/* tabellone di reparto nel corridoio: i tuoi numeri, come le lavagne di turno vere */
{const wi0=worldInit;worldInit=function(){wi0();try{const C=gtaCar(),tx=cvT(1024,640,(x,w,h)=>{x.fillStyle='#f4f6f7';x.fillRect(0,0,w,h);x.fillStyle='#17324a';x.fillRect(0,0,w,104);x.fillStyle='#fff';x.font='800 46px Archivo, Arial, sans-serif';x.textBaseline='middle';x.fillText(acL('REPARTO API · ANDAMENTO','API-BETRIEB · KENNZAHLEN'),36,54);
   const K=[[String(C.shifts),acL('turni completati','Schichten abgeschlossen'),'#17324a'],[fx(C.kg,0)+' kg',acL('API conforme consegnato','konformer Wirkstoff geliefert'),'#1f7a3a'],[C.stars+' / 18',acL('stelle di turno','Schichtsterne'),'#b07a00'],[String(C.clean),acL('turni senza violazioni di sicurezza','Schichten ohne Sicherheitsverstoss'),'#1f7a3a']];
   K.forEach((k,i)=>{const cx=36+(i%2)*492,cy=136+Math.floor(i/2)*222;x.fillStyle='#fff';x.fillRect(cx,cy,460,196);x.strokeStyle='#c9d0d5';x.lineWidth=3;x.strokeRect(cx,cy,460,196);x.fillStyle=k[2];x.font='900 92px Archivo, Arial, sans-serif';x.fillText(k[0],cx+24,cy+84);x.fillStyle='#39424d';x.font='600 27px Archivo, Arial, sans-serif';x.fillText(k[1],cx+24,cy+158)});
   x.fillStyle='#6b7680';x.font='500 22px Archivo, Arial, sans-serif';x.fillText(acL('aggiornato a inizio turno · numeri della tua partita','Stand Schichtbeginn · Zahlen deines Spielstands'),36,610)});
  const g=new THREE.Group(),fr=new THREE.Mesh(new THREE.BoxGeometry(1.7,1.08,.04),new THREE.MeshStandardMaterial({color:0x39424d,roughness:.6,metalness:.4}));g.add(fr);const pl=plane(tx,1.6,1,0,0,.022,0,g);for(const lx of[-.7,.7]){const lg=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,1.25,10),fr.material);lg.position.set(lx,-1.16,0);g.add(lg)}g.position.set(9.6,1.78,7.45)/* west of the Garderobe door bay: at x 12.2 it hid the door and the badge reader from the corridor (lead visual review 2026-12-10) */;g.rotation.y=Math.PI;scene.add(g);GTA.board=g}catch(e){console.error('board',e)}}}
window.GTADBG={GTA,gtaStart,gtaStore,gtaNext,rep:()=>gmReport(),spot:h=>hsSpot(h)};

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
const gtaNarrow=()=>matchMedia('(max-width:700px)').matches,gtaTouch=()=>matchMedia('(pointer:coarse)').matches;

/* ---------- schermata del titolo ---------- */
function gtaMenu(saved){GTA.saved=saved;const el=$('#modal'),d=gtaStore().done||{},nd=GTA.order.filter(m=>d[m]).length;let view='home';
 function home(){const m=MIS.find(x=>x.id===gtaNext());
  return `<div class="gt-logo"><i>Pharma</i><b>Simulator</b><span>${acL('Reparto API · sintesi del paracetamolo','API-Betrieb · Paracetamol-Synthese')}</span></div>
  <div class="gt-act">${!W3.ok?`<p class="gt-warn">${acL('Grafica 3D non disponibile su questo dispositivo.','3D-Grafik auf diesem Gerät nicht verfügbar.')}</p>`:''}
   ${saved?`<button class="gt-play" id="gt-res"><b>${acL('Continua','Weiter')}</b><small>${esc(saved)}</small></button>`:''}
   <button class="gt-play ${saved?'alt':''}" id="gt-go" ${W3.ok?'':'disabled'}><b>${saved?acL('Nuovo turno','Neue Schicht'):acL('Gioca','Spielen')}</b><small>${esc(gtaLabel(m))} · ${esc(t(m.n))}${m.id!=='full'?' · '+esc(t(m.dur)):''}</small></button>
   <div class="gt-links"><button id="gt-mis">${acL('Missioni','Missionen')} <em>${nd}/6</em></button><button id="gt-ac">${acL('Accademia','Akademie')}</button></div></div>`}
 function list(){return `<div class="gt-panel"><div class="gt-ph"><button id="gt-back" aria-label="${acL('Indietro','Zurück')}">←</button><b>${acL('Scegli la missione','Mission wählen')}</b></div>
   <div class="gt-lv" role="group">${[0,1,2].map(i=>`<button data-lvl="${i}" aria-pressed="${GTA.lvl===i}">${esc(t(LVL[i][0]))}</button>`).join('')}</div><p class="gt-lvd">${esc(t(LVL[GTA.lvl][1]))}</p>
   <div class="gt-list">${GTA.order.map((id,i)=>{const m=MIS.find(x=>x.id===id);return `<button class="gt-m ${d[id]?'done':''}" data-mid="${id}" ${W3.ok?'':'disabled'}><i>${String(i+1).padStart(2,'0')}</i><span><b>${esc(t(m.n))}</b><small>${esc(t(m.dur))}</small></span><em>${d[id]?'✓':'▶'}</em></button>`}).join('')}</div></div>`}
 function draw(){el.innerHTML=`<div class="gt ${view}"><div class="gt-bar"><span>GMP · Batch · API</span><span class="gt-lang"><button data-l="it" aria-pressed="${LANG==='it'}">IT</button><button data-l="de" aria-pressed="${LANG==='de'}">DE</button></span></div>
  <div class="gt-mid">${view==='home'?home():list()}</div><p class="gt-foot">${acL('Ambiente didattico · processo e dati generici e pubblici, nessun dato aziendale','Lernumgebung · generischer Prozess, öffentliche Daten, keine Firmendaten')}</p></div>`;
  $$('#modal [data-l]').forEach(b=>b.onclick=()=>{setLang(b.dataset.l);draw()});
  if(view==='home'){$('#gt-go').onclick=()=>gtaStart(gtaNext(),0);if($('#gt-res'))$('#gt-res').onclick=()=>{gmResume();gtaAfter()};$('#gt-mis').onclick=()=>{view='list';draw()};$('#gt-ac').onclick=()=>trMenu(saved)}
  else{$('#gt-back').onclick=()=>{view='home';draw()};$$('#modal [data-lvl]').forEach(b=>b.onclick=()=>{GTA.lvl=+b.dataset.lvl;draw()});$$('#modal [data-mid]').forEach(b=>b.onclick=()=>gtaStart(b.dataset.mid,GTA.lvl))}}
 draw();el.hidden=false;
 /* «Prossima missione» dal rapporto: dopo il ricaricamento si entra direttamente */
 let nx=null;try{nx=JSON.parse(localStorage.getItem(GTA.nk)||'null');localStorage.removeItem(GTA.nk)}catch(e){}
 if(nx&&W3.ok&&MIS.some(m=>m.id===nx.mid)){el.innerHTML='<div class="gt wait"></div>';setTimeout(()=>gtaStart(nx.mid,[0,1,2].includes(nx.lvl)?nx.lvl:0),60)}}
gmMenu=function(saved){gtaMenu(saved)};

/* ---------- partenza: niente schede, il reparto davanti ---------- */
function gtaStart(mid,lvl){if(!W3.ok)return;GM.training=false;GM.trainingVersion=TR_VERSION;GM.trainingRecorded=false;GTA.fresh=true;let ok;try{ok=gmStart(mid,lvl,gtaStore().name||'OP1')}finally{GTA.fresh=false}if(ok===false)return;gtaAfter(true)}
function gtaAfter(fresh){if(W3.spin){W3.spin=false;setView('fp')}gmTablet(false);if(fresh)gtaSplash()}
function gtaSplash(){let s=$('#gt-splash');if(!s){s=document.createElement('div');s.id='gt-splash';$('#stage').appendChild(s)}const m=GM.mis;s.innerHTML=`<small>${esc(gtaLabel(m))}${m.id!=='full'?' · '+esc(t(m.dur)):''} · ${esc(t(LVL[GM.lvl][0]))}</small><b>${esc(t(m.n))}</b>`;s.classList.remove('on');void s.offsetWidth;s.classList.add('on')}
function gtaHint(){let h=$('#gt-hint');if(!h){h=document.createElement('div');h.id='gt-hint';$('#stage').appendChild(h)}
 h.innerHTML=gtaTouch()?`<span><i class="j"></i>${acL('cammina','gehen')}</span><span><i class="d"></i>${acL('trascina per guardare','ziehen: umsehen')}</span><span><i class="u"></i>${acL('tocca i cerchi per usare','Kreise antippen: benutzen')}</span>`
  :`<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>${acL('cammina','gehen')}</span><span><kbd>🖱</kbd>${acL('trascina per guardare','ziehen: umsehen')}</span><span><kbd class="y">E</kbd>${acL('usa','benutzen')}</span><span><kbd>Tab</kbd>Tablet</span><span><kbd>M</kbd>${acL('impianto','Anlage')}</span>`;
 h.classList.add('on');clearTimeout(GTA.ht);GTA.ht=setTimeout(()=>h.classList.remove('on'),12000)}
{const ci0=cardIntro;cardIntro=function(){if(GTA.fresh){gtaHint();return}ci0()}}

/* ---------- l'obiettivo resta sempre a schermo: quando il prossimo gesto è sul tablet lo dice ---------- */
{const wt0=wayTick;wayTick=function(){wt0();const el=$('#way'),tb=$('#tabbtn'),app=$('#app');if(!el.hidden){if(el.classList.contains('tab')){el.classList.remove('tab');tb.classList.remove('pulse')}return}
  const on=GM.started&&!GM.over&&VIEW==='fp'&&!PL.sg&&guided()&&gmCurQ&&!app.classList.contains('tab-on')&&!app.classList.contains('dcs-on'),txt=on?gmWayText():'';
  if(!txt){if(el.classList.contains('tab')){el.classList.remove('tab');tb.classList.remove('pulse')}return}
  el.hidden=false;el.classList.add('tab');tb.classList.add('pulse');const sig='gt|'+txt;if(el.dataset.s!==sig){el.dataset.s=sig;el.innerHTML=`<svg viewBox="0 0 24 24"><rect x="5" y="2.5" width="14" height="19" rx="2.5" fill="none" stroke="#171b1f" stroke-width="2"/><path d="M9 8h6M9 12h6M9 16h3" stroke="#171b1f" stroke-width="2" stroke-linecap="round"/></svg><span>${esc(txt)}</span><small>Tablet</small>`}};
 $('#way').addEventListener('click',()=>{if($('#way').classList.contains('tab'))gmTablet(true)})}

/* ---------- fine missione: si va avanti con un tocco ---------- */
{const rep0=gmReport;gmReport=function(){rep0();try{const done=SIM.stepI>=GM.end,s=gtaStore(),i=GTA.order.indexOf(GM.mis.id),nid=done?GTA.order[i+1]:GM.mis.id,box=$('#modal .mbtn');
   if(done){(s.done||(s.done={}))[GM.mis.id]=1;gtaSave(s)}
   if(box&&$('#rnew')){$('#rnew').textContent='Menu';$('#rnew').classList.remove('big');if(nid){const nm=MIS.find(m=>m.id===nid),b=document.createElement('button');b.className='b big acc';b.id='gt-next';b.textContent=(done?acL('Prossima missione','Nächste Mission')+' · '+t(nm.n):acL('Riprova la missione','Mission wiederholen'))+' →';
     b.onclick=()=>{try{localStorage.removeItem(SK3);localStorage.setItem(GTA.nk,JSON.stringify({mid:nid,lvl:GM.lvl}))}catch(e){}location.reload()};box.appendChild(b)}}}catch(e){}};report=gmReport}

/* ---------- telefono: la velocità è un solo tasto che cicla ---------- */
$('#spd').addEventListener('click',e=>{if(!gtaNarrow())return;const b=e.target.closest('button');if(!b)return;e.stopPropagation();const L=[.1667,1,5,20,60,0],cur=SIM.paused?0:SIM.speed,i=L.findIndex(v=>Math.abs(v-cur)<.01);setSpeed(L[(i+1)%L.length])},true);
addEventListener('pointerdown',()=>{if(GM.started&&typeof sfxInit==='function')sfxInit()},{passive:true});

/* ---------- la schermata del titolo lascia vedere il reparto; dall'Accademia si torna indietro ---------- */
function gtaTitle(){const m=$('#modal'),on=!!m.querySelector('.gt');m.classList.toggle('gt-on',on);$('#app').classList.toggle('gt-title',on&&!m.hidden)}
new MutationObserver(()=>{const m=$('#modal');gtaTitle();const h=m.querySelector('.ac-head');if(h&&!m.querySelector('#gt-acback')&&!GM.started){const b=document.createElement('button');b.id='gt-acback';b.type='button';b.textContent='← '+acL('Gioca subito','Sofort spielen');b.onclick=()=>gtaMenu(GTA.saved);h.prepend(b)}}).observe($('#modal'),{childList:true,attributes:true,attributeFilter:['hidden']});
window.GTADBG={GTA,gtaStart,gtaStore,gtaNext};

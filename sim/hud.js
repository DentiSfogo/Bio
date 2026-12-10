/* ================= HUD DI MISSIONE, DOCK E AIUTO =================
   Una sola cosa da fare alla volta, sempre a schermo e scritta per intero:
     · che cosa (la sotto-azione in corso della riga del batch record)
     · dove (locale, piano, metri) oppure «sul tablet» / «all'HMI»
     · come (il comando da usare adesso, per tastiera o per dita)
     · a che punto (passo della riga, righe firmate della missione)
   Quattro pulsanti con il nome scritto restano sempre visibili: Tablet, Mappa, Radio, Aiuto.
   L'aiuto cresce da solo se resti fermo sullo stesso obiettivo, e offre due vie d'uscita che non
   toccano mai prerequisiti, firme o interblocchi: «riportami in un punto libero» e, fuori dall'esame,
   «ricomincia la riga dall'ultimo checkpoint». */
const MH={el:null,dock:null,sig:'',q:null,qt:0,stage:0,ck:null,ckStep:-1,ckN:0,foc:null,expanded:false};
const MH_ICO={tablet:'<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M9 8h6M9 12h6M9 16h3"/>',map:'<path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5z"/><path d="M9 4v13M15 6.5v13"/>',radio:'<rect x="7" y="8" width="10" height="13" rx="2"/><path d="M10 8V3M10 12h4M10 16h4"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8M12 17h.01"/>'};
const mhTouch=()=>typeof gtaTouch==='function'?gtaTouch():matchMedia('(pointer:coarse)').matches;

/* Focused workstation chrome. Move the existing communication nodes (including
   actionable crew messages) rather than creating a second message/voice system. */
function mhWorkstation(){
 const app=$('#app'),stage=$('#stage'),top=$('#top'),scr=$('#brw .scr');
 if(!app||!stage||!top||!scr||$('#bio-status-toggle'))return;
 const identity=document.createElement('div');identity.id='bio-live-identity';identity.innerHTML='<b>BIO</b><span id="bio-live-mode"></span>';top.insertBefore(identity,top.firstChild);MH.identity=identity;
 const toggle=document.createElement('button');toggle.id='bio-status-toggle';toggle.type='button';toggle.className='hc';toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','clkw');top.dataset.bioExpanded='false';
 // Keep the first focusable status control anchored independently of live text and wrapping.
 top.insertBefore(toggle,top.firstChild);
 const setLabel=()=>{const expanded=top.dataset.bioExpanded==='true';toggle.textContent=acL('Stato','Status')+(expanded?' −':' +');toggle.setAttribute('aria-label',expanded?acL('Riduci dettagli di stato','Statusdetails einklappen'):acL('Mostra dettagli di stato','Statusdetails ausklappen'));toggle.setAttribute('aria-expanded',String(expanded))};
 toggle.onclick=()=>{top.dataset.bioExpanded=String(top.dataset.bioExpanded!=='true');setLabel()};
 setLabel();MH.statusLabel=setLabel;
 const meter=document.createElement('div');meter.id='bio-tab-progress';meter.hidden=true;
 const label=document.createElement('span');label.id='bio-tab-progress-label';
 const progress=document.createElement('progress');progress.max=1;progress.value=0;progress.setAttribute('aria-labelledby',label.id);
 meter.append(label,progress);scr.insertBefore(meter,scr.querySelector('.tpan'));MH.tabletMeter={meter,label,progress};
 const rail=document.createElement('div');rail.id='bio-comms';rail.setAttribute('aria-label',acL('Comunicazioni e feedback','Kommunikation und Rückmeldungen'));
 stage.appendChild(rail);
 const narrow=matchMedia('(max-width:860px)');
 const adopt=()=>{const inTablet=app.classList.contains('tab-on')&&(narrow.matches||app.classList.contains('dcs-on'));const dest=inTablet?scr:stage;
  if(rail.parentNode!==dest)dest.appendChild(rail);
  for(const id of ['crewr','crewq','pa','uxb','spr','toast','pop']){const e=document.getElementById(id);if(e&&e.parentNode!==rail)rail.appendChild(e)}
 };
 const layout=()=>{const end=(e,fallback)=>e&&!e.hidden&&e.getBoundingClientRect().height>0?Math.ceil(e.getBoundingClientRect().bottom):fallback;
  const topEnd=end(top,56),dockEnd=end(MH.dock,topEnd+48),hudEnd=end(MH.el,dockEnd+58);
  const vars={'--bio-top-end':topEnd,'--bio-mission-top':dockEnd+6,'--bio-hud-end':hudEnd};
  for(const [k,v] of Object.entries(vars)){const value=v+'px';if(app.style.getPropertyValue(k)!==value)app.style.setProperty(k,value)}
 };
 const change=()=>{adopt();layout()};
 new MutationObserver(adopt).observe(stage,{childList:true});
 new MutationObserver(change).observe(app,{attributes:true,attributeFilter:['class']});
 narrow.addEventListener('change',change);
 const ro=new ResizeObserver(layout);[top,MH.el,MH.dock].forEach(e=>{if(e)ro.observe(e)});
 adopt();layout();
}

function mhInit(){if(MH.el)return;const st=$('#stage'),app=$('#app');
 const h=document.createElement('div');h.id='mhud';h.hidden=true;h.setAttribute('role','status');h.setAttribute('aria-live','polite');
 h.innerHTML='<button class="mh-main" type="button" aria-controls="mh-expanded" aria-expanded="false"><span class="mh-heading"><span class="mh-k"></span><span class="mh-obj"></span><span class="mh-brief" aria-hidden="true"></span></span><span class="mh-chevron" aria-hidden="true">⌄</span></button><div class="mh-expandable" id="mh-expanded" hidden><p class="mh-full"></p><span class="mh-more"></span><div class="mh-row"><span class="mh-dest"></span><span class="mh-ctl"></span><button class="mh-action" type="button"></button></div><div class="mh-foot"><span class="mh-prog"></span><i class="mh-bar"><b></b></i><button class="mh-go" type="button" hidden></button></div><p class="mh-tip" hidden></p></div><i class="mh-mini-bar" aria-hidden="true"><b></b></i>';
 app.appendChild(h);MH.el=h;
 const d=document.createElement('nav');d.id='dock';d.hidden=true;d.setAttribute('aria-label',acL('Strumenti','Werkzeuge'));
 d.innerHTML=['tablet','map','radio','help'].map(k=>`<button type="button" data-dock="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${MH_ICO[k]}</svg><b></b><kbd>${{tablet:'Tab',map:'M',radio:'T',help:'H'}[k]}</kbd><em hidden></em></button>`).join('');
 app.appendChild(d);MH.dock=d;
 const act={tablet:()=>{gmTablet();mhFocusTab()},map:()=>setView(VIEW==='fp'?'orbit':'fp'),radio:()=>mhRadio(),help:()=>gmHelp()};
 d.querySelectorAll('[data-dock]').forEach(b=>b.addEventListener('click',e=>{if(gmBlocked())return;if(typeof hxCancel==='function')hxCancel('ui');act[b.dataset.dock]();if(e.detail>0)b.blur()}));
 h.querySelector('.mh-main').addEventListener('click',e=>{MH.expanded=!MH.expanded;MH.sig='';mhTick(0);if(e.detail>0)e.currentTarget.blur()});
 h.querySelector('.mh-go').addEventListener('click',e=>{gmGoWay();if(e.detail>0)e.currentTarget.blur()});
  h.querySelector('.mh-action').addEventListener('click',e=>{mhPrimary();if(e.detail>0)e.currentTarget.blur()});
  window.addEventListener('resize',()=>requestAnimationFrame(()=>{if(MH.el&&!MH.el.hidden){MH.sig='';mhTick(0)}}));
 mhWorkstation();mhLabels()}
function mhLabels(){if(!MH.dock)return;const L={tablet:'Tablet',map:acL('Mappa','Karte'),radio:acL('Radio','Funk'),help:acL('Aiuto','Hilfe')};MH.dock.querySelectorAll('[data-dock]').forEach(b=>{b.querySelector('b').textContent=L[b.dataset.dock];b.setAttribute('aria-label',L[b.dataset.dock]+' ('+b.querySelector('kbd').textContent+')')});if(MH.statusLabel)MH.statusLabel();MH.sig=''}
/* One radio entry point; pending requests remain actual crew tasks. */
function mhOpenRequests(){try{return typeof crewOn==='function'&&crewOn()&&typeof crewS==='function'?(crewS()?.msgs||[]).filter(m=>m.st==='open'&&crewReq(m)):[]}catch(e){return []}}
function mhNote(kind,text){if(!GM.started||GM.over)return;const key=GM.mis.id+'|'+GM.t0;if(MH.feedKey!==key){MH.feedKey=key;MH.feed=[]}const tx=String(text||'').trim();if(!tx)return;const last=MH.feed[0];if(last&&last.kind===kind&&last.text===tx)return;MH.feed.unshift({kind,text:tx,t:SIM.t});if(MH.feed.length>60)MH.feed.length=60}
function mhRecent(){return MH.feedKey===GM.mis.id+'|'+GM.t0?(MH.feed||[]):[]}
function mhRadio(){if(typeof shiftInbox==='function')shiftInbox();else gmPhone()}
function mhFocusTab(){if($('#app').classList.contains('tab-on')){const f=$('#brw button:not([disabled]),#brw input,#brw select');if(f&&document.activeElement&&document.activeElement.closest&&document.activeElement.closest('#dock'))return;}}
/* Tab: apre il tablet da qualunque punto (anche con un pulsante dell'HUD a fuoco); dentro tablet e HMI
   la navigazione con Tab resta quella del browser, Esc chiude e restituisce il fuoco al reparto */
function gmTabKey(e){const app=$('#app');if(!GM.started||GM.over||gmBlocked())return false;const a=document.activeElement,inSheet=a&&a.closest&&a.closest('#brw,#side');
 if(app.classList.contains('dcs-on'))return false;
 if(app.classList.contains('tab-on')){if(inSheet)return false;const f=$('#brw .tpan:not([hidden]) button:not([disabled]),#brw .tpan:not([hidden]) input,#ttabs button');if(f){e.preventDefault();f.focus();return true}return false}
 e.preventDefault();if(typeof hxCancel==='function')hxCancel('ui');MH.foc=a&&a!==document.body?a:null;gmTablet(true);return true}
{const esc0=gmEsc;gmEsc=function(){const was=$('#app').classList.contains('tab-on');esc0();if(was&&!$('#app').classList.contains('tab-on')){const a=document.activeElement;if(a&&a.closest&&a.closest('#brw'))a.blur()}}}

/* ---- che cosa c'è da fare adesso: una frase intera, mai tagliata ---- */
function mhSplit(tx){tx=String(tx||'').replace(/\s+/g,' ').trim();const m=tx.match(/^(.{18,150}?[.:!?])\s+(.+)$/);return m?[m[1].replace(/[:.]$/,''),m[2]]:[tx,'']}
function mhModeLabel(){return MODE==='exam'?acL('Esame','Prüfung'):MODE==='auto'?acL('Pratica autonoma','Selbständige Übung'):acL('Operatore · guidato','Operator · Geführt')}
function mhRows(){const start=ST.findIndex(x=>x.id===GM.mis.from),tot=Math.max(1,GM.end-start),d=Math.max(0,Math.min(tot,SIM.stepI-start));return {d,tot}}
function mhWhere(h){const q=hsPos(h),r=roomOf({x:q.x,z:q.z,fl:h.fl}),nm=r==='prod'?FLOORN[h.fl]:LOCN[r],dist=Math.round(Math.hypot(q.x-PL.x,q.z-PL.z)),df=h.fl-PL.fl;
 return (h.id==='cart'?acL('Carrello materiali','Materialwagen')+' · ':'')+(df?(df>0?'▲ ':'▼ ')+t(FLOORN[h.fl])+' · '+(typeof cartHeavy==='function'&&cartHeavy()?t('montacarichi'):t('scale')):t(nm)+' · '+dist+' m')}
function mhState(){const s=ST[SIM.stepI],app=$('#app'),touch=mhTouch(),R=mhRows(),o={k:'',obj:'',more:'',dest:'',ctl:'',prog:'',bar:R.d/R.tot,go:false,tab:false};
 if(!s){o.obj=acL('Missione completata','Mission abgeschlossen');o.dest=acL('Rapporto di fine turno','Schichtbericht');o.ctl=acL('Apri il menu','Menü öffnen');o.prog=R.d+' / '+R.tot;return o}
 const rowTx=acL('Missione','Mission')+': '+R.d+' '+acL('di','von')+' '+R.tot+' '+acL('righe firmate','Schritten visiert');
 if(!guided()||!FLD.on){/* esame o modalità senza guida: la riga in corso, senza suggerimenti di percorso */
  o.k=acL('Riga del batch record','Zeile des Batch Records')+' '+s.id;o.obj=t(s.op||s.id);o.dest=MODE==='exam'?acL('Esame: la strada la trovi tu','Prüfung: den Weg findest du selbst'):acL('Dettagli sul tablet','Details auf dem Tablet');o.ctl=touch?acL('Tocca Tablet per la riga','Tablet antippen für die Zeile'):acL('Tab · tablet con la riga','Tab · Tablet mit der Zeile');o.prog=rowTx;o.tab=true;return o}
 const g=guideState(s),q=g.cur>=0?g.L[g.cur]:null,n=g.L.length,i=g.cur<0?n:g.cur;o.prog=s.id+' · '+acL('passo','Teilschritt')+' '+Math.min(n,i+1)+' '+acL('di','von')+' '+n+'   ·   '+rowTx;
 if(!q){o.k=acL('Riga','Zeile')+' '+s.id;o.obj=acL('Riga completa: firma sul tablet','Zeile erfüllt: auf dem Tablet visieren');o.dest='Tablet';o.ctl=touch?acL('Tocca Tablet','Tablet antippen'):acL('Tab · apri il tablet','Tab · Tablet öffnen');o.tab=true;return o}
 const sp=mhSplit(L2(q.it,q.de));o.obj=sp[0];o.more=sp[1];o.k=acL('Adesso','Jetzt');const h=W3.way?HSI[W3.way]:null,a=q.a||'';
 if(h){o.dest=mhWhere(h);const reach=h.fl===PL.fl&&hsReach(h),man=typeof HXM!=='undefined'&&HXM[h.id];
  if(reach)o.ctl=man?(touch?acL('Trascina con il dito','Mit dem Finger ziehen'):acL('Trascina con il mouse · oppure tieni premuto E','Mit der Maus ziehen · oder E gedrückt halten')):(touch?acL('Tocca il pulsante giallo','Gelbe Taste antippen'):acL('Premi E','E drücken'));
  else{o.ctl=acL('Segui la scia gialla a terra','Der gelben Spur am Boden folgen');o.go=MODE!=='exam'&&h.fl===PL.fl}
  return o}
 /* nessun punto nel reparto: il gesto è sul tablet oppure all'HMI già aperta */
 if(app.classList.contains('dcs-on')&&q.eq){o.dest='HMI · '+q.eq;o.ctl=acL('Usa il pannello a destra','Panel rechts bedienen');return o}
 o.tab=true;o.dest=app.classList.contains('tab-on')?acL('Tablet aperto','Tablet offen'):'Tablet';
 o.ctl=app.classList.contains('tab-on')?(a==='sgO'||a==='sgV'?acL('Premi il pulsante di firma','Visum-Taste drücken'):acL('Fallo sul tablet','Auf dem Tablet erledigen')):(touch?acL('Tocca Tablet','Tablet antippen'):acL('Tab · apri il tablet','Tab · Tablet öffnen'));return o}
function mhPrimary(){const o=MH.o;if(!o)return;if(o.tab){gmTablet(true);return}const h=W3.way?HSI[W3.way]:null;if(h&&h.fl===PL.fl&&hsReach(h)){if(typeof HXM!=='undefined'&&HXM[h.id]){if(typeof hxHint==='function')hxHint(h.id)}else gmUse(h.id);return}if(h&&typeof gtaFace==='function')gtaFace(8);toast(o.ctl)}
function mhTick(dt){if(!MH.el)return;const on=GM.started&&!GM.over,app=$('#app');MH.dock.hidden=!on;MH.el.hidden=!on||!!PL.sg;if(!on){if(MH.tabletMeter)MH.tabletMeter.meter.hidden=true;MH.expanded=false;MH.sig='';return}
 if(MH.identity){const mode=MH.identity.querySelector('#bio-live-mode'),label=mhModeLabel();if(mode.textContent!==label)mode.textContent=label;}
 const o=MH.o=mhState(),key=o.obj+'|'+SIM.stepI;if(key!==MH.q){MH.q=key;MH.qt=0;MH.stage=0}else if(!gmBlocked()&&document.visibilityState!=='hidden'&&typeof speed!=='undefined')MH.qt+=dt;
 /* aiuto progressivo: più resti fermo sullo stesso obiettivo, più l'HUD ti dice */
 const st=guided()?(MH.qt>110?3:MH.qt>55?2:MH.qt>22?1:0):0;if(st!==MH.stage){MH.stage=st;if(st===2&&typeof cpSpeak==='function'&&typeof CP!=='undefined'&&CP.vox)try{cpSpeak(o.obj,1)}catch(e){}}
 const tip=st>=3?acL('Bloccato? Apri Aiuto: ti riporto in un punto libero o all’inizio della riga.','Blockiert? Hilfe öffnen: zurück an einen freien Ort oder an den Zeilenanfang.'):st>=2?(o.go?acL('Non trovi la strada? Tocca «Portami lì».','Weg nicht gefunden? «Bring mich hin» antippen.'):o.more?'':acL('Tocca questo riquadro: ti dico cosa usare.','Dieses Feld antippen: ich sage dir, was zu benutzen ist.')):'';
 const n=(typeof SHIFT!=='undefined'&&SHIFT&&SHIFT.radio?SHIFT.radio.filter(m=>!m.read).length:0)+mhOpenRequests().length,sig=[o.k,o.obj,o.more,o.dest,o.ctl,o.prog,o.bar.toFixed(3),o.go,st,tip,n,app.classList.contains('tab-on'),VIEW,LANG,MH.expanded].join('|');
 if(matchMedia('(max-width:700px)').matches){const top=$('#top');if(top)app.style.setProperty('--bio-dock-top',Math.ceil(top.getBoundingClientRect().bottom+6)+'px');app.style.setProperty('--bio-mission-top',Math.ceil(MH.dock.getBoundingClientRect().bottom+6)+'px')}
 if(sig===MH.sig)return;MH.sig=sig;const E=MH.el,Q=c=>E.querySelector(c);
 if(MH.tabletMeter){const R=mhRows(),m=MH.tabletMeter;m.meter.hidden=false;m.label.textContent=R.d+' / '+R.tot+' '+acL('righe firmate','Schritte visiert');m.progress.max=R.tot;m.progress.value=R.d}
 Q('.mh-k').textContent=o.k;Q('.mh-obj').textContent=o.obj;Q('.mh-brief').textContent=[o.dest,o.ctl].filter(Boolean).join(' · ');Q('.mh-brief').title=[o.dest,o.ctl].filter(Boolean).join(' · ');Q('.mh-full').textContent=o.obj;Q('.mh-more').textContent=o.more;Q('.mh-more').hidden=!o.more;
  E.dataset.expanded=String(MH.expanded);Q('.mh-expandable').hidden=!MH.expanded;Q('.mh-main').setAttribute('aria-expanded',String(MH.expanded));Q('.mh-main').setAttribute('aria-label',(MH.expanded?acL('Chiudi i dettagli della missione','Auftragsdetails schliessen'):acL('Mostra i dettagli della missione','Auftragsdetails anzeigen'))+': '+o.obj);
 Q('.mh-dest').textContent=o.dest;Q('.mh-ctl').textContent=o.ctl;Q('.mh-prog').textContent=o.prog;Q('.mh-bar b').style.width=Math.round(o.bar*100)+'%';Q('.mh-mini-bar b').style.width=Math.round(o.bar*100)+'%';
 const go=Q('.mh-go');go.hidden=!o.go;go.textContent=acL('Portami lì','Bring mich hin');const action=Q('.mh-action');action.hidden=!!o.go;action.textContent=o.tab?acL('Apri il tablet','Tablet öffnen'):acL('Mostra azione','Aktion zeigen');const tp=Q('.mh-tip');tp.hidden=!tip;tp.textContent=tip;E.dataset.st=st;E.classList.toggle('tab',!!o.tab);
 try{const st=$('#stage');st.style.setProperty('--mhb',Math.round(E.getBoundingClientRect().bottom-st.getBoundingClientRect().top)+'px')}catch(e){}
 const rb=MH.dock.querySelector('[data-dock="radio"] em');rb.hidden=!n;rb.textContent=n;rb.parentElement.setAttribute('aria-label',acL('Radio','Funk')+(n?' · '+n+' '+acL('in sospeso','offen'):'')+' (T)');MH.dock.querySelector('[data-dock="tablet"]').classList.toggle('on',app.classList.contains('tab-on'));MH.dock.querySelector('[data-dock="map"]').classList.toggle('on',VIEW==='orbit');MH.dock.querySelector('[data-dock="tablet"]').classList.toggle('pulse',!!o.tab&&!app.classList.contains('tab-on'))}

/* ---- checkpoint: lo stato all'inizio della riga in corso ---- */
function mhSnapshot(){try{return JSON.stringify({s:snap(),FLD,DV,ISP:Object.assign({},ISP,{moving:false}),SHIFT,EVS,PL:{x:PL.x,z:PL.z,fl:PL.fl,ry:PL.ry},GM:{mis:GM.mis.id,lvl:GM.lvl,end:GM.end,name:GM.name,t0:GM.t0,training:!!GM.training,trainingVersion:GM.trainingVersion,trainingRecorded:GM.trainingRecorded,trainingPass:GM.trainingPass,trainingSaved:GM.trainingSaved,over:GM.over},messN:typeof messN!=='undefined'?messN:0})}catch(e){return null}}
function mhCkTick(){if(!GM.started||GM.over)return;if(MH.ckStep!==SIM.stepI||MH.ckMis!==GM.mis.id+'|'+GM.t0){const j=mhSnapshot();if(j){MH.ck=j;MH.ckStep=SIM.stepI;MH.ckMis=GM.mis.id+'|'+GM.t0;MH.ckAt=typeof SIM!=='undefined'?SIM.t:0}}}
function gmCheckpoint(){if(MODE==='exam'){toast(acL('In esame non si torna indietro','In der Prüfung gibt es kein Zurück'));return false}if(!MH.ck)return false;if(typeof hxCancel==='function')hxCancel('ui');
 try{const keep=localStorage.getItem(SK3);localStorage.setItem(SK3,MH.ck);closeCard();const ok=gmResume();MH.ckN++;if(ok===false&&keep)localStorage.setItem(SK3,keep);
  log('warn',acL('Riga ricominciata dal checkpoint (inizio riga): lo stato dell’impianto è quello di allora','Zeile ab Checkpoint (Zeilenanfang) neu begonnen: Anlagenzustand wie damals'));if(typeof audit==='function')audit(F.sig.op,'Checkpoint','riga '+(ST[SIM.stepI]?ST[SIM.stepI].id:''),'ripristinato');gmSave();MH.sig='';MH.q=null;toast(acL('Sei di nuovo all’inizio della riga','Du bist wieder am Zeilenanfang'));return true}catch(e){console.warn('checkpoint',e);toast(acL('Checkpoint non disponibile','Checkpoint nicht verfügbar'));return false}}
/* punto libero più vicino sullo stesso piano: non cambia nulla dello stato dell'impianto */
function gmUnstuck(){if(typeof hxCancel==='function')hxCancel('ui');const fl=PL.fl,try0=[[PL.x,PL.z]];for(let r=.6;r<=4.2;r+=.6)for(let a=0;a<8;a++)try0.push([PL.x+Math.cos(a*Math.PI/4)*r,PL.z+Math.sin(a*Math.PI/4)*r]);
 let best=null;for(const [x,z] of try0){const c=collide(x,z,fl);let free=0;for(let a=0;a<8;a++){const c2=collide(c[0]+Math.cos(a*Math.PI/4)*.8,c[1]+Math.sin(a*Math.PI/4)*.8,fl);if(Math.hypot(c2[0]-c[0],c2[1]-c[1])>.6)free++}if(!best||free>best.f){best={x:c[0],z:c[1],f:free};if(free>=6)break}}
 const h=W3.way?HSI[W3.way]:null;PL.st=null;PL.sg=null;PL.lock=0;if(best){PL.x=best.x;PL.z=best.z}PL.y=FLY[fl];PL.pt=0;if(h&&typeof gtaFace==='function')gtaFace(8);closeCard();toast(acL('Sei in un punto libero: riparti da qui','Du stehst an einem freien Ort: von hier weiter'))}

/* ---- Aiuto: comandi, obiettivo per intero, vie d'uscita ---- */
function gmHelp(){if(gmBlocked())return;if(typeof hxCancel==='function')hxCancel('ui');const o=MH.o||mhState(),touch=mhTouch(),exam=MODE==='exam';
 const K=(k,tx)=>`<li><span class="hk">${k}</span><span>${esc(tx)}</span></li>`,kb=x=>x.split('|').map(k=>`<kbd>${k}</kbd>`).join('');
 const keys=[K(kb('W|A|S|D'),acL('cammina (frecce uguali, Maiusc = passo svelto)','gehen (Pfeiltasten gleich, Shift = zügig)')),K(kb(acL('mouse','Maus')),acL('tieni premuto e trascina per guardarti intorno','gedrückt halten und ziehen: umsehen')),K(kb('E'),acL('usa quello che hai davanti','benutzen, was vor dir ist')),K(kb('E')+' '+acL('a lungo','lang'),acL('oppure trascina: gira una leva, porta una pinza di terra','oder ziehen: Hebel drehen, Erdungszange bringen')),K(kb('F'),acL('prendi o lascia il carrello: resta esattamente dove lo lasci (Esc lo lascia pure)','Wagen greifen oder abstellen: er bleibt genau dort stehen (Esc stellt ihn auch ab)')),K(kb('Tab'),acL('tablet: batch record, campioni, manuale','Tablet: Batch Record, Proben, Handbuch')),K(kb('M'),acL('mappa dell’impianto dall’alto','Anlagenübersicht von oben')),K(kb('T'),acL('radio e telefono di reparto','Betriebsfunk und Telefon')),K(kb('H'),acL('questo aiuto','diese Hilfe')),...(typeof bioUnstuckOk==='function'&&bioUnstuckOk()?[K(kb('R'),acL('riporta la posizione sul percorso, i progressi restano','Position zurücksetzen: zurück auf den Weg, der Fortschritt bleibt'))]:[]),K(kb('Esc'),acL('chiudi, annulla, rimetti a posto','schliessen, abbrechen, zurücklegen'))].join('');
 const tch=[K('<i class="hj"></i>',acL('joystick a sinistra: cammina','Joystick links: gehen')),K('<i class="hd"></i>',acL('trascina sullo schermo: guardati intorno','über den Bildschirm ziehen: umsehen')),K('<i class="hu"></i>',acL('tocca un cerchio giallo o il pulsante giallo: usa','gelben Kreis oder gelbe Taste antippen: benutzen')),K('<i class="hg"></i>',acL('leve e pinze: tieni il dito sopra e trascina fino al bersaglio','Hebel und Zangen: Finger drauf und bis zum Ziel ziehen')),K('<i class="hk"></i>',acL('carrello: tocca il suo cerchio giallo per prenderlo, «Abstellen» in basso per lasciarlo','Wagen: gelben Kreis antippen zum Greifen, «Abstellen» unten zum Loslassen')),K('<i class="hb"></i>',acL('Tablet, Mappa, Radio, Aiuto: sempre a destra','Tablet, Karte, Funk, Hilfe: immer rechts'))].join('');
 card({title:acL('Aiuto','Hilfe'),sub:acL('Cosa fare adesso, comandi, vie d’uscita','Was jetzt zu tun ist, Bedienung, Auswege'),wide:true,
  body:`<section class="hp-now"><small>${esc(o.k||acL('Adesso','Jetzt'))}</small><b>${esc(o.obj)}</b>${o.more?`<p>${esc(o.more)}</p>`:''}<div class="hp-meta"><span>${esc(o.dest)}</span><span>${esc(o.ctl)}</span><span>${esc(o.prog)}</span></div></section>
   <div class="hp-cols"><section><h4>${touch?acL('Con le dita','Mit den Fingern'):acL('Tastiera e mouse','Tastatur und Maus')}</h4><ul class="hp-keys">${touch?tch:keys}</ul></section><section><h4>${touch?acL('Tastiera e mouse (WASD)','Tastatur und Maus (WASD)'):acL('Su telefono e tablet (joystick)','Auf Handy und Tablet (Joystick)')}</h4><ul class="hp-keys">${touch?keys:tch}</ul></section></div>
   <section class="hp-out"><h4>${acL('Se sei bloccato','Wenn du feststeckst')}</h4><p>${acL('Nessuna di queste scorciatoie firma, salta prerequisiti o toglie interblocchi: lo stato dell’impianto resta vero.','Keine dieser Abkürzungen visiert, überspringt Voraussetzungen oder hebt Verriegelungen auf: der Anlagenzustand bleibt echt.')}</p></section>`,
  btns:[{l:acL('Ho capito','Verstanden'),c:'big'},
   ...(o.go||(!exam&&W3.way&&HSI[W3.way]&&HSI[W3.way].fl===PL.fl)?[{l:acL('Portami all’obiettivo','Bring mich zum Ziel'),fn:()=>{closeCard();gmGoWay()},keep:true}]:[]),
   {l:acL('Riportami in un punto libero','An einen freien Ort bringen'),fn:()=>{gmUnstuck()},keep:true},
   ...(!exam&&MH.ck?[{l:acL('Ricomincia questa riga (checkpoint)','Diese Zeile neu beginnen (Checkpoint)'),fn:()=>{gmCheckpoint()},keep:true}]:[])]})}

{const i0=worldInit,p0=worldPost;worldInit=function(){i0();try{mhInit()}catch(e){console.error('hud',e)}};worldPost=function(dt){p0(dt);try{mhTick(dt||0);mhCkTick()}catch(e){console.error('hud',e)}}}
/* dock and objective are there the moment a mission starts, not only after the first rendered frame (that frame can take seconds:
   new scene, shader compilation; CI saw a zero-size dock 1.5 s after the start click) */
if(typeof gmStart==='function'){const gs0=gmStart;gmStart=function(){const r=gs0.apply(this,arguments);try{if(MH.el){const on=GM.started&&!GM.over;MH.dock.hidden=!on;if(on)mhTick(0)}}catch(e){console.error('hud start',e)}return r}}
window.HUDDBG={MH,mhState,gmCheckpoint,gmUnstuck};

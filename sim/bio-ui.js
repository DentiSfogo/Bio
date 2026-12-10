/* ================= BIO UI COMPONENTS (UI/UX specialist) =================
   Interaction patterns ported from shadcn/ui (MIT, Copyright (c) 2023 shadcn; see assets/LICENSE.md): Dialog / AlertDialog (aria-modal, focus trap, focus restore,
   Esc closes), Tabs (roving tabindex, arrow keys), Toast stack (Sonner style, newest on top, max 3, manual close). Plain JS/CSS under the --bio-* tokens; no React/Tailwind.
   Icons: Lucide via sim/bio-icons.js. Nothing here owns game state; no timers. Styling: sim/tablet-os.css ("one interface system" block). */
const BIOUI={opener:null,toasts:[]};
const BIOUI_FOCUS='a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
const bioFocusable=root=>[...root.querySelectorAll(BIOUI_FOCUS)].filter(e=>!e.hidden&&e.offsetParent!==null);
/* ---- Dialog: semantics, focus trap, focus restore on every legacy card() / closeCard() ---- */
function bioDialogSetup(){
 const c=$('#card');if(!c||c.hidden)return;const box=c.querySelector('.cbox');if(!box)return;
 box.setAttribute('role',box.querySelector('.cft button.ko')?'alertdialog':'dialog');box.setAttribute('aria-modal','true');
 const h=box.querySelector('h3');if(h){if(!h.id)h.id='bio-dlg-t';box.setAttribute('aria-labelledby',h.id)}
 if(!c.bioTrap){c.bioTrap=true;c.addEventListener('keydown',e=>{if(e.key!=='Tab'||c.hidden)return;const f=bioFocusable(c);if(!f.length)return;const a=document.activeElement,i=f.indexOf(a);
  if(e.shiftKey&&(i<=0)){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&(i===f.length-1||i<0)){e.preventDefault();f[0].focus()}},true)}
 if(!c.contains(document.activeElement)){if(!BIOUI.opener&&document.activeElement&&document.activeElement!==document.body)BIOUI.opener=document.activeElement;
  const f=bioFocusable(c),pri=c.querySelector('.cft .pri,.cft .big,.cft button:last-child');(pri&&pri.offsetParent!==null?pri:f[0])?.focus({preventScroll:true})}}
{const c0=card;card=function(o){const r=c0.apply(this,arguments);try{bioDialogSetup()}catch(e){console.error('bio dialog',e)}return r}}
/* focus returns to the control that opened the card only while that control is still visible and usable (P0: the tablet or the terminal may have
   closed meanwhile; a hidden focused button would take the next Enter/Space). Otherwise focus is released to the page so movement keys work. */
function bioFocusBackOk(o){if(!o||!o.isConnected||o.disabled)return false;if(o.closest&&o.closest('[aria-hidden="true"],[inert],[hidden]'))return false;
 if(o.getClientRects&&!o.getClientRects().length)return false;const app=document.getElementById('app');if(o.closest&&o.closest('#brw')&&app&&!app.classList.contains('tab-on'))return false;return true}
{const x0=closeCard;closeCard=function(){const r=x0.apply(this,arguments);try{const o=BIOUI.opener;BIOUI.opener=null;if(!$('#card').hidden)return r;
 if(bioFocusBackOk(o))o.focus({preventScroll:true});else{const a=document.activeElement;if(a&&a!==document.body&&a.blur&&!bioFocusBackOk(a))a.blur()}}catch(e){}return r}}
/* ---- Dialog with an explicit confirmation state (AlertDialog result): icon, message, one button; used after a decision is recorded ---- */
function bioConfirm(o){card({title:o.title||'Erfasst',sub:o.sub||'',body:`<div class="bio-conf" role="status">${bioIcon('circle-check','bio-conf-i')}<div><b>${esc(o.message||'')}</b>${o.detail?`<p>${esc(o.detail)}</p>`:''}</div></div>`,btns:[{l:o.button||'Weiter',c:'pri',fn:o.fn}]})}
/* ---- Toast stack: newest first, max 3, kinds ok/info/warn/alarm (shape + colour), manual close ---- */
function bioToast(msg,o){o=o||{};
 let h=$('#bio-toasts');if(!h){h=document.createElement('div');h.id='bio-toasts';h.setAttribute('aria-live','polite');document.body.appendChild(h)}
 const kind=o.kind||'info',ic={ok:'circle-check',info:'info',warn:'triangle-alert',alarm:'diamond'}[kind]||'info',el=document.createElement('div');
 el.className='bio-toast '+kind;el.setAttribute('role',kind==='alarm'?'alert':'status');
 el.innerHTML=`<i class="pr"></i>${bioIcon(ic,'bio-toast-i')}<div>${o.title?`<b>${esc(o.title)}</b>`:''}<span>${esc(msg)}</span></div><button type="button" aria-label="Schliessen">${bioIcon('x')}</button>`;
 el.querySelector('button').onclick=()=>{el.remove();BIOUI.toasts=BIOUI.toasts.filter(x=>x!==el)};
 h.prepend(el);BIOUI.toasts.unshift(el);while(BIOUI.toasts.length>3){const x=BIOUI.toasts.pop();x.remove()}return el}
/* ---- Tabs: roving tabindex + arrow keys, Pos1 and Ende on the tablet dock ---- */
function bioTabs(list){if(!list||list.bioTabs)return;list.bioTabs=true;list.setAttribute('role','tablist');
 list.addEventListener('keydown',e=>{const k=e.key;if(!['ArrowLeft','ArrowRight','Home','End'].includes(k))return;const t=[...list.querySelectorAll('button[data-tt]')].filter(b=>b.offsetParent!==null);if(!t.length)return;
  let i=t.indexOf(document.activeElement);if(i<0)i=t.findIndex(b=>b.classList.contains('on'));i=k==='Home'?0:k==='End'?t.length-1:(i+(k==='ArrowRight'?1:-1)+t.length)%t.length;e.preventDefault();t[i].focus();t[i].click()})}
try{bioTabs($('#ttabs'))}catch(e){}

/* ---- Menu (command list): icon, label, current value, chevron; arrow keys move, Enter runs, closes the dialog first ---- */
function bioMenu(o){
 const items=o.items.filter(Boolean);
 card({title:o.title,sub:o.sub||'',body:`<ul class="bio-menu" role="menu">${items.map((it,i)=>`<li role="none"><button type="button" role="menuitem" class="bio-mi" data-mi="${i}">${bioIcon(it.icon||'chevron-right','bio-mi-i')}<span class="bio-mi-t"><b>${esc(it.label)}</b>${it.sub?`<small>${esc(it.sub)}</small>`:''}</span>${it.value!=null?`<span class="bio-badge">${esc(it.value)}</span>`:''}${bioIcon('chevron-right','bio-mi-go')}</button></li>`).join('')}</ul>${o.note?`<p class="bio-menu-note">${esc(o.note)}</p>`:''}`,
  btns:[{l:o.close||'Schliessen',c:'pri'}],
  after:()=>{const ul=$('#card .bio-menu');if(!ul)return;const bs=[...ul.querySelectorAll('.bio-mi')];
   bs.forEach((b,i)=>{b.onclick=()=>{closeCard();const f=items[i].fn;if(f)f()};b.onkeydown=e=>{const k=e.key;if(k==='ArrowDown'||k==='ArrowUp'){e.preventDefault();bs[(i+(k==='ArrowDown'?1:-1)+bs.length)%bs.length].focus()}}});
   if(bs[0])bs[0].focus({preventScroll:true})}})}
/* P0 "Position zurücksetzen": one visible unstuck action (menu, tablet home, help) = Gameplay's wbsReset (same as key R): it moves the player
   forward onto the route and never changes progress. Shown while a shift runs; a refusal (stairs, camera pose) is said, not swallowed. */
try{if(typeof BIOI!=='undefined'&&!BIOI['locate-fixed'])BIOI['locate-fixed']='<line x1="2" x2="5" y1="12" y2="12" /><line x1="19" x2="22" y1="12" y2="12" /><line x1="12" x2="12" y1="2" y2="5" /><line x1="12" x2="12" y1="19" y2="22" /><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="3" />'}catch(e){}
function bioUnstuckOk(){return typeof wbsReset==='function'&&typeof GM!=='undefined'&&!!GM.started&&!GM.over}
function bioUnstuck(){if(!bioUnstuckOk())return false;let ok=false;try{ok=wbsReset()}catch(e){console.error('unstuck',e)}
 if(!ok&&typeof toast==='function')toast(acL('Ora non è possibile: scendi dalle scale e riprova.','Gerade nicht möglich: Treppe verlassen und noch einmal versuchen.'));return ok}
/* main menu: same actions as the legacy menu, rebuilt as the component */
{const m0=typeof gmMenuBtn==='function'?gmMenuBtn:null;if(m0)gmMenuBtn=function(){
 try{const on=b=>acL(b?'sì':'no',b?'ein':'aus');
  bioMenu({title:t('Menu'),note:t('Tasti')+': W A S D · '+t('frecce')+' · E · Tab · M · T · H'+(bioUnstuckOk()?' · R':'')+' · Esc',items:[
   {icon:'clipboard-list',label:'Schichtübergabe',fn:()=>shiftHandover()},
   GM.training?null:{icon:'eye',label:acL('Avvia visita','Besuch starten'),fn:()=>shiftVisitMenu()},
   GM.lvl<2?{icon:'graduation-cap',label:'Fachtrainer',fn:()=>shiftTrainer()}:null,
   bioUnstuckOk()?{icon:'locate-fixed',label:'Position zurücksetzen',sub:acL('Tasto R · torni sul percorso, i progressi restano','Taste R · zurück auf den Weg, der Fortschritt bleibt'),value:'R',fn:()=>bioUnstuck()}:null,
   {icon:'file-text',label:t('Batch record completo (documento)'),fn:()=>{delete $('#brdoc').dataset.scrolled;brDoc()}},
   {icon:'layout-grid',label:t('Vista in sezione degli apparecchi'),value:on(!!SECT),fn:()=>setSection(!SECT)},
   {icon:'languages',label:t('Lingua'),value:LANG==='it'?'Italiano':'Deutsch',fn:()=>setLang(LANG==='it'?'de':'it')},
   {icon:'volume-2',label:t('Audio'),value:on(typeof SFX!=='undefined'&&SFX.on),fn:()=>{if(typeof SFX!=='undefined')sfxToggle()}},
   {icon:'log-out',label:t('Chiudi il turno e vedi la valutazione'),fn:()=>gmReport()}],close:t('Chiudi')})}catch(e){console.error('bio menu',e);return m0.apply(this,arguments)}}}
/* ---- Radio hub: the three message groups become tabs (Anfragen / Meldungen / Feedback); the nodes are moved, so the request buttons keep their handlers ---- */
function bioRadioTabs(){
 const hub=$('#card .bio-radio-hub');if(!hub||hub.dataset.tabs)return;hub.dataset.tabs='1';
 const groups=[];const sec=hub.querySelector(':scope>section');if(sec)groups.push({n:sec.querySelector('h4')?.textContent||'Anfragen',el:sec,ic:'radio'});
 hub.querySelectorAll(':scope>details').forEach((d,i)=>groups.push({n:(d.querySelector('summary')?.textContent||'Meldungen'),el:d,ic:i?'message-square':'megaphone'}));
 if(groups.length<2)return;
 const bar=document.createElement('div');bar.className='bio-tabs';bar.setAttribute('role','tablist');
 const panes=groups.map((g,i)=>{const p=document.createElement('div');p.className='bio-tabpane';p.setAttribute('role','tabpanel');p.hidden=i!==0;
  if(g.el.tagName==='DETAILS'){g.el.open=true;g.el.querySelector('summary')?.remove();g.el.classList.add('bio-flat')}else g.el.querySelector('h4')?.remove();
  p.appendChild(g.el);return p});
 groups.forEach((g,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-selected',i===0?'true':'false');b.tabIndex=i===0?0:-1;b.innerHTML=bioIcon(g.ic,'bio-tab-i')+'<span>'+esc(g.n)+'</span>';
  b.onclick=()=>{bar.querySelectorAll('[role=tab]').forEach((x,j)=>{x.setAttribute('aria-selected',j===i?'true':'false');x.tabIndex=j===i?0:-1;panes[j].hidden=j!==i})};
  b.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();const t=bar.querySelectorAll('[role=tab]');const n=t[(i+(e.key==='ArrowRight'?1:-1)+t.length)%t.length];n.focus();n.click()}};bar.appendChild(b)});
 hub.prepend(bar);panes.forEach(p=>hub.appendChild(p))}
{const sb=typeof shiftInbox==='function'?shiftInbox:null;if(sb)shiftInbox=function(){const r=sb.apply(this,arguments);try{bioRadioTabs()}catch(e){console.error('bio radio',e)}return r}}

/* ---- Dialog component for the legacy dlg() (e-signature, phase messages, lot notes): semantics, header, focus trap and restore, and for signatures a
   signature meaning block (signer, meaning, reference, simulated time, PIN, explicit "simuliert" label). onOk/derr/ids (#dok #dno #derr #esp #esu #esv #esf) are unchanged. ---- */
BIOUI.sig=null;BIOUI.dlgOpener=null;
{const e0=typeof esign==='function'?esign:null;if(e0)esign=function(o){BIOUI.sig=o;try{return e0.apply(this,arguments)}finally{BIOUI.sig=null}}}
function bioSigBlock(o,login){
 const who=login?'—':(F.login||'—'),when=typeof dts==='function'?dts(SIM.t):'—',mean=t(o.mean||'Firma');
 const row=(k,v,id)=>`<div class="bio-sig-r"><dt>${k}</dt><dd${id?` id="${id}"`:''}>${v}</dd></div>`;
 return `<div class="bio-sig" aria-label="${esc(acL('Dati della firma','Angaben zur Signatur'))}"><span class="bio-badge bio-sig-sim">${bioIcon('shield-alert','bio-sig-i')}${esc(acL('Firma simulata','Simulierte Signatur'))}</span>
  <dl>${row(esc(acL('Firmatario','Unterzeichner')),esc(who),'bio-sig-who')}${row(esc(acL('Significato','Bedeutung')),esc(mean))}${row(esc(acL('Riferimento','Bezug')),esc(o.ref||'—'))}${row(esc(acL('Ora simulata','Simulierte Zeit')),esc(when))}${row(esc(acL('Verifica','Bestätigung')),esc(acL('Codice personale (PIN) richiesto','Persönlicher Code (PIN) erforderlich')))}</dl>
  <p class="bio-sig-n">${esc(acL('Visto di addestramento: nessun valore legale.','Übungs-Visum: ohne rechtliche Wirkung.'))}</p></div>`}
function bioDlgDecorate(d,o){
 const box=d.querySelector('.dbox');if(!box)return;const sig=BIOUI.sig;
 box.classList.add('bio-dlg');box.setAttribute('role',o.cls==='opm'||sig?'dialog':'alertdialog');box.setAttribute('aria-modal','true');
 const h=box.querySelector('h3');if(h){h.id='bio-dlg-title';box.setAttribute('aria-labelledby',h.id);
  const ic=sig?'file-signature':o.cls==='lotd'?'triangle-alert':o.cls==='opm'?'clipboard-check':'info';
  h.innerHTML=`<span class="bio-dlg-ic">${bioIcon(ic,'bio-dlg-i')}</span><span>${h.innerHTML}</span>`}
 if(sig){const login=!F.login;const blk=document.createElement('div');blk.innerHTML=bioSigBlock(sig,login);if(h)h.after(blk.firstElementChild);
  const u=$('#esu');if(u)u.addEventListener('input',()=>{const w=$('#bio-sig-who');if(w)w.textContent=u.value.trim()||'—'})}
 const p=$('#esp');if(p){p.setAttribute('aria-describedby','bio-sig-pin');const l=box.querySelector('label[for=esp]');if(l)l.id='bio-sig-pin'}
 box.querySelectorAll('input,textarea').forEach(i=>{if(!i.labels||!i.labels.length)i.setAttribute('aria-label',h?h.textContent:'')});
 const e=$('#derr');if(e){e.setAttribute('role','alert');e.setAttribute('aria-live','assertive')}
 if(!d.bioTrap){d.bioTrap=true;
  d.addEventListener('keydown',ev=>{if(ev.key!=='Tab'||d.hidden)return;const f=bioFocusable(d);if(!f.length)return;const a=document.activeElement,i=f.indexOf(a);
   if(ev.shiftKey&&i<=0){ev.preventDefault();f[f.length-1].focus()}else if(!ev.shiftKey&&(i===f.length-1||i<0)){ev.preventDefault();f[0].focus()}},true);
  new MutationObserver(()=>{if(d.hidden){const o2=BIOUI.dlgOpener;BIOUI.dlgOpener=null;if(o2&&o2.isConnected)try{o2.focus({preventScroll:true})}catch(x){}}}).observe(d,{attributes:true,attributeFilter:['hidden']})}}
{const d0=typeof dlg==='function'?dlg:null;if(d0)dlg=function(o){const a=document.activeElement;if(a&&a!==document.body&&!$('#dlg').contains(a))BIOUI.dlgOpener=a;
 const r=d0.apply(this,arguments);try{bioDlgDecorate($('#dlg'),o)}catch(x){console.error('bio dlg',x)}return r}}

/* ---- Stepper (progress through a real process: states come from the caller) and key/value fact rows ---- */
function bioStepper(steps,label){
 return `<ol class="bio-steps" aria-label="${esc(label||'Fortschritt')}">${steps.map((x,i)=>`<li class="${x.s}"${x.s==='cur'?' aria-current="step"':''}><i>${x.s==='done'?bioIcon('check','bio-steps-i'):i+1}</i><span>${esc(x.l)}${x.sub?`<small>${esc(x.sub)}</small>`:''}</span></li>`).join('')}</ol>`}
function bioFacts(rows){return `<dl class="bio-facts">${rows.map(r=>`<div class="bio-fact"><dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl>`}

/* ---- Deviation wizard (cardDev): option groups are radio groups, the rail is a step list (cardDev re-renders its body, so this re-applies on every change) ---- */
function bioWizardA11y(){const b=$('#card .cbox.dv-wizard .cbd');if(!b)return;
 b.querySelectorAll('.opts').forEach(g=>{g.setAttribute('role','radiogroup');const h=g.parentElement&&g.parentElement.querySelector('h4');if(h){if(!h.id)h.id='bio-dv-h';g.setAttribute('aria-labelledby',h.id)}});
 b.querySelectorAll('.opt[data-f]').forEach(o=>{o.setAttribute('role','radio');o.setAttribute('aria-checked',o.classList.contains('sel')?'true':'false')});
 const r=b.querySelector('.dv-rail');if(r){r.setAttribute('role','list');r.querySelectorAll('button').forEach(x=>x.setAttribute('aria-current',x.classList.contains('active')?'step':'false'))}}
{let obs=null;const c0=card;card=function(o){const r=c0.apply(this,arguments);try{const b=$('#card .cbox.dv-wizard .cbd');if(obs){obs.disconnect();obs=null}
 if(b){bioWizardA11y();obs=new MutationObserver(()=>{obs.disconnect();try{bioWizardA11y()}finally{obs.observe(b,{childList:true,subtree:true})}});obs.observe(b,{childList:true,subtree:true})}}catch(e){console.error('bio wizard',e)}return r}}

/* plant panel phase rail: expose the current step to assistive technology (the markup is re-rendered by plantui.js, so apply after each card()) */
{const c1=card;card=function(o){const r=c1.apply(this,arguments);try{const rl=$('#card .pu-phase-rail');if(rl){rl.setAttribute('role','list');rl.querySelectorAll(':scope>div').forEach(x=>{x.setAttribute('role','listitem');if(x.classList.contains('active'))x.setAttribute('aria-current','step')})}}catch(e){}return r}}

/* ---- Card anatomy v2 (experience pass 2026-12-10): every card() gets the same header (kind icon · context line · title · why), a body, and an
   action bar with secondary actions left and at most ONE primary action right. Presentation only: ids, data-cb, handlers and the card() API are
   unchanged; the context line is read from state (WB-101 order line of the session card, else the area the player stands in, #loc). ---- */
const BIO_CK=[
 [/^(SiFo|LOTO|LMRA)\b|PSA|Schutzausr|Sicherheit/i,'safety','shield-alert'],
 [/Abweichung|^DEV-|Alarm|verloren|Störung/i,'alarm','triangle-alert'],
 [/Ergebnis|Bewertung|Erfasst|Schichtübergabe/i,'result','clipboard-check'],
 [/Etikett|Statusschild|Cartellino|Status/i,'label','barcode'],
 [/Batch Record|Dokument|Auftrag|Protokoll/i,'doc','file-text'],
 [/simuliert|Kolleg|Telefon|Inspekt|OP2/i,'person','user-round'],
 [/Menü|^Menu|Audio|Einstellung/i,'menu','layout-grid'],
 [/Wägekabine|Waage|WB-101|Vorkontrolle|Wagen|Labor|Stazione|Station/i,'equip','scale'],
 [/Willkommen|Benvenuto/i,'intro','info']];
function bioCardKind(o,title){if(o&&o.kind){const f=BIO_CK.find(k=>k[1]===o.kind);if(f)return f}return BIO_CK.find(k=>k[0].test(title))||[null,'info','info']}
/* action bar order: dismiss actions (Schliessen, Abbrechen, Zurück…) left; the other actions right; the ONE primary action last.
   Primary = the last button the caller marked big/pri/acc, unless that is a dismiss while real actions exist (then none is promoted:
   the card offers equal choices, e.g. Reto: Zweitkontrolle / Zweites Visum). Decision pairs (ok/ko) are never coloured as a hint. */
const BIO_DISMISS=/^(schliessen|chiudi|abbrechen|annulla|zurück|indietro|später|nicht jetzt|ok, verstanden)$/i;
function bioCardActions(bs){const L=bs.map(b=>({c:b.c||'',dis:BIO_DISMISS.test(String(b.l||'').trim())}));let k=-1;L.forEach((b,i)=>{if(/(^|\s)(big|pri|acc)(\s|$)/.test(b.c))k=i});
 if(k>=0&&L[k].dis&&L.some(b=>!b.dis))k=-1;
 const acts=L.map((b,i)=>i).filter(i=>!L[i].dis&&i!==k),push=acts.length?acts[0]:k>=0?k:L.length-1;
 return {pri:k,dismiss:L.map((b,i)=>i).filter(i=>L[i].dis&&i!==k),push}}
function bioCardPrimary(cls){return bioCardActions(cls.map(c=>({c,l:''}))).pri}
function bioCardDecorate(o){
 const c=$('#card');if(!c||c.hidden)return;const box=c.querySelector('.cbox'),hd=box&&box.querySelector('.chd');if(!hd)return;
 const h=hd.querySelector('h3'),K=bioCardKind(o,h?h.textContent:'');box.classList.add('bio-card');if(box.dataset.kind!==K[1])box.dataset.kind=K[1];
 let ic=hd.querySelector(':scope>.bio-cic');if(!ic){ic=document.createElement('span');ic.className='bio-cic';ic.setAttribute('aria-hidden','true');hd.prepend(ic)}
 if(ic.dataset.k!==K[2]){ic.dataset.k=K[2];ic.innerHTML=bioIcon(K[2],'bio-cic-i')}
 const top=box.querySelector('.cbd .wbu-top'),area=typeof GM!=='undefined'&&GM.started?(($('#loc')||{}).textContent||'').trim():'';
 const ctx=o&&o.ctx?String(o.ctx):top?'WB-101 · '+top.textContent.replace(/\s+/g,' ').trim():area;
 let cx=hd.querySelector(':scope>.bio-ctx');
 if(ctx){if(!cx){cx=document.createElement('span');cx.className='bio-ctx';hd.insertBefore(cx,hd.querySelector(':scope>div'))}if(cx.textContent!==ctx)cx.textContent=ctx}else if(cx)cx.remove();
 box.classList.toggle('bio-ctx-on',!!ctx);
 const x=hd.querySelector('#cx');if(x&&!x.querySelector('svg')){x.innerHTML=bioIcon('x','bio-cx-i');x.classList.add('bio-x')}
 const ft=box.querySelector('.cft');if(ft){const bs=[...ft.querySelectorAll(':scope>button')],A=bioCardActions(bs.map(b=>({c:b.className,l:b.textContent})));
  bs.forEach((b,i)=>{b.classList.toggle('bio-pri',i===A.pri);b.classList.toggle('bio-sec',i!==A.pri);b.classList.toggle('bio-dismiss',A.dismiss.includes(i));b.classList.toggle('bio-end',i===A.push)});
  ft.classList.toggle('bio-nopri',A.pri<0)}}
{const c2=card;card=function(o){const r=c2.apply(this,arguments);try{bioCardDecorate(o||{})}catch(e){console.error('bio card',e)}return r}}

/* P0 input safety: world.js ignores every key typed into an input, textarea or select, so Esc inside a card field (deviation text, signature)
   or a tablet field closed nothing. Esc there now runs the same gmEsc chain (top layer first). #dlg and the terminal handle their own Esc;
   the menu card handles it in cardMenuKey (stops propagation). IME composition is left alone. */
function bioEscFromField(e){if(e.key!=='Escape'||e.defaultPrevented||e.isComposing)return false;const tg=e.target;
 if(!tg||!tg.closest||!/^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName||''))return false;if(tg.closest('#dlg,#wbt'))return false;
 if(!tg.closest('#card,#brw,#brdoc'))return false;if(typeof gmEsc!=='function')return false;e.preventDefault();gmEsc();return true}
try{document.addEventListener('keydown',e=>{try{bioEscFromField(e)}catch(x){console.error('bio esc',x)}})}catch(e){}

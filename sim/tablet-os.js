/* ================= TABLET OS (UI/UX specialist) — direction A "Swiss precision, light" =================
   An operating-system layer on the existing tablet (#brw): status bar, launcher (4 x 2 enamel tiles with monoline glyphs),
   frosted dock (the existing 7 app tabs, restyled), notification banner with priority bar, one live widget, short state-driven
   transitions and per-app state that survives closing the tablet and a reload. Nothing here owns a process value:
   clock = #clk, alarms = #bell + wbSnap(), widget = wbSnap()/wbTags(). The app panels and ttab() are the existing ones
   (tests and the guide keep working); the launcher is an overlay that opens them through the same dock buttons.
   Persistence: UI preferences only (open app, scroll position per app) in localStorage 'bio-tos-v1'. See sim/tablet-os.css. */
const TOSX={home:false,last:'br',cur:null,hist:[],rec:null,restored:false,scroll:{},note:null,seen:{},read:{},has:false,trs:[],trk:null,KEY:'bio-tos-v1',built:false,sig:''};
const TOSX_APPS=['task','br','ord','dev','smp','man','eqp','wb','alm','trd'];
const TOSX_GRID=['task','wb','br','ord','dev','smp','eqp','man','alm','trd'];/* order of the one app-control set (dock and home grid); alm and trd are native apps (no legacy panel) */
const TOSX_ALWAYS=['alm','trd'];
const tosxWbOn=()=>typeof WBG!=='undefined'&&!!WBG.on&&typeof wbActive==='function'&&wbActive();
/* launcher tiles = the apps this tablet really has right now (dock buttons that are visible); during a WB-101 session: its tablet panel + the Batch Record view */
/* glyphs: 24 px grid, 1.8 px stroke, round caps (the existing TOS_I paths are reused where they exist) */
/* Lucide glyphs (sim/bio-icons.js) */
const TOSX_L={task:'clipboard-check',br:'file-signature',ord:'file-text',dev:'file-warning',smp:'flask-conical',man:'book-open',eqp:'factory',wb:'scale',alm:'bell',trd:'chart-line',rec:'file-signature',home:'house',back:'arrow-left',bell:'bell',wifi:'wifi',batt:'battery-full',x:'x',hi:'diamond',mid:'triangle-alert',lo:'square'};
const tosxI=(k,c)=>bioIcon(TOSX_L[k]||TOSX_L.task,'tosx-i '+(c&&c!=='tosx-i'?c.replace('tosx-i','').trim():''));
const tosxName=k=>k==='wb'?['Einwaage','Einwaage','','']:k==='alm'?['Allarmi','Alarme','','']:k==='trd'?['Trend','Trends','','']:(typeof TOS_N!=='undefined'&&TOS_N[k])||[k,k,'',''];
const tosxGlyph=k=>k==='rec'?'br':k;
const tosxL=(k,i)=>{const n=tosxName(k);return acL(n[i*2],n[i*2+1])};
function tosxSave(){try{localStorage.setItem(TOSX.KEY,JSON.stringify({home:TOSX.home,last:TOSX.last,rec:TOSX.rec,scroll:TOSX.scroll,read:TOSX.read,has:TOSX.has}))}catch(e){}}
function tosxLoad(){try{const o=JSON.parse(localStorage.getItem(TOSX.KEY)||'null');if(o){TOSX.has=o.has===true;TOSX.last=TOSX_APPS.includes(o.last)?o.last:'br';TOSX.home=!!o.home;TOSX.rec=typeof o.rec==='string'?o.rec:null;TOSX.scroll=o.scroll&&typeof o.scroll==='object'?o.scroll:{};TOSX.read=o.read&&typeof o.read==='object'&&!Array.isArray(o.read)?Object.fromEntries(Object.entries(o.read).filter(([k,v])=>v===1&&typeof k==='string').slice(-200)):{}}}catch(e){}}
const tosxFmt=(v,p)=>v==null?'----':(Math.round(v*Math.pow(10,p))/Math.pow(10,p)).toFixed(p).replace('.',',').replace('-','−');

function tosxBuild(){
 const br=$('#brw'),scr=br&&br.querySelector('.scr');if(!scr||TOSX.built)return;TOSX.built=true;br.classList.add('tos');
 const bar=document.createElement('div');bar.id='tos-bar';
 /* status bar: only what the simulation knows (sim clock, area, training/exam mode, alarm count); no decorative wifi/battery glyphs */
 bar.innerHTML=`<button type="button" id="tos-back-btn" aria-label="Zurück" title="Zurück (Rücktaste)">${tosxI('back')}</button><button type="button" id="tos-home-btn" aria-label="Start" title="Start: alle Apps">${tosxI('home')}</button><b id="tos-clk">–</b><span class="tos-sep"></span><span id="tos-area"></span><span class="tos-role" id="tos-role"></span><span class="sp"></span><span class="tos-al" id="tos-al" title="Alarme">${tosxI('bell','tosx-i s')}<b id="tos-aln">0</b></span><button type="button" id="tos-close" aria-label="Tablet wegstecken" title="Tablet wegstecken (Esc)">${tosxI('x')}</button>`;
 scr.insertBefore(bar,scr.firstChild);
 const note=document.createElement('div');note.id='tos-note';note.hidden=true;note.setAttribute('role','alert');
 note.innerHTML=`<i class="pr"></i><span class="tos-nic" id="tos-nic"></span><div><b id="tos-nt"></b><span id="tos-nx"></span></div><time id="tos-ntm"></time><button type="button" id="tos-nclose" aria-label="Meldung schliessen">${tosxI('x','tosx-i s')}</button>`;
 scr.insertBefore(note,bar.nextSibling);
 /* ONE set of app controls: the dock buttons (#ttabs) ARE the launcher. On the home screen they are laid out as tiles, inside an app as the dock.
    The home screen adds only what the dock cannot show: the highest alarm, the live process value and "Weiter". */
 const home=document.createElement('div');home.id='tos-home';home.hidden=true;
 home.innerHTML=`<button type="button" id="tos-resume" hidden></button><section class="tos-alc" id="tos-alc" aria-label="Alarme"></section><div class="tos-wid" id="tos-wid"></div><button type="button" class="tos-qa" id="tos-unstuck" hidden></button>`;scr.appendChild(home);
 const wa=document.createElement('div');wa.id='tos-wbapp';wa.className='tos-app';wa.hidden=true;scr.insertBefore(wa,$('#ttabs'));
 $('#tos-home-btn').onclick=()=>tosxHome(!TOSX.home);$('#tos-back-btn').onclick=tosxBack;
 $('#tos-close').onclick=()=>gmTablet(false);
 tosxNativeTabs();
 $('#tos-nclose').onclick=()=>{if(TOSX.note&&TOSX.note.key)tosxMarkRead(TOSX.note.key);TOSX.note=null;tosxNote();if(TOSX.home)tosxHomeRender()};
 $('#tos-unstuck').onclick=()=>{gmTablet(false);if(typeof bioUnstuck==='function')bioUnstuck()};
 $('#tos-resume').onclick=()=>{if(TOSX.last&&TOSX_APPS.includes(TOSX.last))tosxOpen(TOSX.last)};
 $('#tos-alc').addEventListener('click',()=>tosxOpen('alm'));
 const wd=$('#tos-wid');wd.addEventListener('click',()=>tosxOpen('trd'));wd.setAttribute('role','button');wd.tabIndex=0;wd.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tosxOpen('trd')}});
 /* Alarme and Trends are native apps (no legacy panel); in a WB-101 session the seven apps are the session-scoped native views; Einwaage stays the Gameplay panel */
 $('#ttabs').addEventListener('click',e=>{const b=e.target.closest('button[data-tt]');if(!b)return;const k=b.dataset.tt;if(!(TOSX_ALWAYS.includes(k)||(tosxWbOn()&&k!=='wb')))return;e.stopPropagation();e.preventDefault();tosxOpen(k)},true);
 /* keyboard: on the home screen the arrow keys move through the tile grid in two dimensions (left/right also in the dock: bioTabs); Backspace = back */
 $('#ttabs').addEventListener('keydown',e=>{if(!TOSX.home||(e.key!=='ArrowUp'&&e.key!=='ArrowDown'))return;const t=[...$('#ttabs').querySelectorAll('button[data-tt]')].filter(b=>b.offsetParent!==null);const i=t.indexOf(document.activeElement);if(i<0)return;
  const cols=Math.max(1,getComputedStyle($('#ttabs')).gridTemplateColumns.split(' ').filter(Boolean).length),j=i+(e.key==='ArrowDown'?cols:-cols);e.preventDefault();e.stopPropagation();if(j>=0&&j<t.length)t[j].focus()},true);
 br.addEventListener('keydown',e=>{if(e.key!=='Backspace'||e.target.closest('input,textarea,select,[contenteditable]'))return;if(!$('#app').classList.contains('tab-on'))return;e.preventDefault();tosxBack()});
 wa.addEventListener('click',e=>{const r=e.target.closest('[data-rec]'),a=e.target.closest('[data-act]');
  if(r){TOSX.rec=r.dataset.rec;tosxNativeRender(true);tosxSave()}
  else if(a){if(a.dataset.act==='recback'){TOSX.rec=null;tosxNativeRender(true);tosxSave()}else if(a.dataset.act==='openrec'&&typeof wbRecordOpen==='function')wbRecordOpen();else if(a.dataset.act==='ack'&&typeof wbCmd==='function')wbCmd({action:'ack'});else if(a.dataset.act==='readall'){for(const x of tosxAlarms())TOSX.read[x.key]=1;tosxSave();tosxNativeRender(true);tosxNote()}}
  const rd=e.target.closest('[data-read]');if(rd){tosxMarkRead(rd.dataset.read);tosxNativeRender(true);tosxNote()}});
 /* per-app scroll position is kept while the app is closed or the tablet is put away */
 const sv=p=>p.addEventListener('scroll',()=>{if(TOSX.cur)TOSX.scroll[TOSX.cur]=p.scrollTop},{passive:true});
 for(const p of scr.querySelectorAll('.tpan'))sv(p);sv(wa);
}
/* ---- navigation: launcher (home), back history, app switching ---- */
function tosxOpen(k,fromBack){
 if(!TOSX_APPS.includes(k))return;
 if(k==='wb'&&!tosxWbOn()){if(typeof toast==='function')toast('Keine Wägesitzung aktiv. Die Einwaage WB-101 startest du im Training.');return}
 if(!fromBack&&TOSX.cur&&TOSX.cur!==k)TOSX.hist.push(TOSX.cur);if(TOSX.hist.length>12)TOSX.hist.shift();
 tosxHome(false,true);TOSX.cur=k;TOSX.last=k;TOSX.has=true;
 if(TOSX_ALWAYS.includes(k)||(tosxWbOn()&&k!=='wb'))tosxNative(k);
 else{tosxNativeOff();const b=document.querySelector('#ttabs [data-tt="'+k+'"]');if(b&&getComputedStyle(b).display!=='none')b.click();else ttab(k)}
 tosxSave()}
function tosxBack(){
 if(TOSX.home){tosxHome(false);return}
 const p=TOSX.hist.pop();if(p)tosxOpen(p,true);else tosxHome(true)}
function tosxHome(on,quiet){
 const h=$('#tos-home'),sc=$('#brw .scr');if(!h)return;TOSX.home=!!on;h.hidden=!on;if(sc)sc.classList.toggle('tos-home-on',!!on);
 const hb=$('#tos-home-btn');if(hb)hb.setAttribute('aria-pressed',on?'true':'false');
 if(on)tosxHomeRender();else if(!quiet)tosxRestoreScroll();
 const bk=$('#tos-back-btn');if(bk)bk.disabled=!on&&!TOSX.hist.length;
 tosxSave()}
function tosxRestoreScroll(){const k=TOSX.cur,p=TOSX_ALWAYS.includes(k)||(tosxWbOn()&&k!=='wb')?$('#tos-wbapp'):$('#tt-'+(k||GM.tt||'br'));if(p&&TOSX.scroll[k]!=null)p.scrollTop=TOSX.scroll[k]}
function tosxHomeRender(){
 const wb=tosxWbOn();
 for(const b of document.querySelectorAll('#ttabs button[data-tt]')){const k=b.dataset.tt;b.classList.toggle('cur',k===TOSX.cur);b.classList.toggle('off',k==='wb'&&!wb)}
 tosxAlarmCard();tosxResume();tosxWidget();tosxUnstuck()}
/* P0 system quick action: "Position zurücksetzen" (same action as key R and the menu entry); closes the tablet first so the player sees the result */
function tosxUnstuck(){const b=$('#tos-unstuck');if(!b)return;const ok=typeof bioUnstuckOk==='function'&&bioUnstuckOk();b.hidden=!ok;if(!ok||b.dataset.wired)return;b.dataset.wired='1';/* not data-on: ui.js binds every [data-on] as 'Entity|key' each frame (a flag there threw in updateUI every frame) */
 b.innerHTML=bioIcon('locate-fixed','tos-btn-i')+'<span><b>Position zurücksetzen</b><small>zurück auf den Weg · der Fortschritt bleibt</small></span><kbd>R</kbd>';b.setAttribute('aria-label','Position zurücksetzen (Taste R)')}
/* Alarme + Trends join the one app-control set (#ttabs); every button gets its full German label as aria-label/title (the visible label may wrap,
   never truncate), and the set is kept in the launcher order TOSX_GRID (re-appended only when another module inserted a button out of order) */
function tosxNativeTabs(){const tabs=$('#ttabs');if(!tabs)return;
 for(const k of TOSX_ALWAYS)if(!tabs.querySelector('button[data-tt="'+k+'"]')){const b=document.createElement('button');b.type='button';b.dataset.tt=k;b.className='tos-x';b.setAttribute('role','tab');b.setAttribute('aria-selected','false');b.innerHTML='<span class="tos-lbl">'+esc(tosxL(k,0))+'</span>'+(k==='alm'?'<em hidden></em>':'');tabs.appendChild(b)}
 const bs=[...tabs.querySelectorAll(':scope>button[data-tt]')],rank=k=>{const i=TOSX_GRID.indexOf(k);return i<0?99:i},want=bs.slice().sort((a,b)=>rank(a.dataset.tt)-rank(b.dataset.tt));
 if(want.some((b,i)=>b!==bs[i])){const f=document.activeElement;for(const b of want)tabs.appendChild(b);if(f&&f.isConnected&&tabs.contains(f))f.focus({preventScroll:true})}
 for(const b of want){const k=b.dataset.tt,l=tosxL(k,0);if(b.getAttribute('aria-label')!==l){b.setAttribute('aria-label',l);b.title=l}
  /* the visible label is a span (legacy buttons carry a bare text node: wrap it once, the text stays the same for tests and the guide) */
  if(!b.querySelector('.tos-lbl')){for(const n of [...b.childNodes])if(n.nodeType===3&&n.textContent.trim()){const s=document.createElement('span');s.className='tos-lbl';s.textContent=n.textContent.trim();n.replaceWith(s)}
   const sp=b.querySelector(':scope>span:not(.tos-lbl)');if(sp&&!sp.querySelector('*')&&!b.querySelector('.tos-lbl'))sp.classList.add('tos-lbl')}
  const lb=b.querySelector('.tos-lbl'),lg=typeof LANG!=='undefined'&&LANG==='it'?'it':'de-CH';if(lb&&lb.lang!==lg)lb.lang=lg}}
/* mode chip: what the simulation is running (training or exam), never a hard-coded person */
function tosxMode(){const sn=typeof wbActive==='function'&&wbActive()?wbSnap():null;return (sn&&sn.mode==='exam')||(typeof MODE!=='undefined'&&MODE==='exam')?'Prüfung':'Training'}
/* the one live widget: WB-101 net weight against the tolerance, straight from the controller */
/* widget: see the home block at the end of this file (tosxWidget) */
/* status bar: clock = game clock, area = current location, role, alarm count (legacy alarms + WB-101 alarm) */
function tosxBar(){
 const c=$('#tos-clk');if(!c)return;const set=(el,v)=>{if(el&&el.textContent!==v)el.textContent=v};
 set(c,($('#clk')||{}).textContent||'–');set($('#tos-area'),(($('#loc')||{}).textContent||'').trim());
 set($('#tos-role'),tosxMode());$('#tos-role').classList.toggle('exam',tosxMode()==='Prüfung');
 let n=0;const m=/(\d+)\s*$/.exec(($('#bell')||{}).textContent||'');if(m)n=+m[1];
 const sn=typeof wbActive==='function'&&wbActive()?wbSnap():null;if(sn&&sn.balance.alarm)n++;
 set($('#tos-aln'),String(n));$('#tos-al').classList.toggle('on',n>0);
 /* unread-alarm badge on the Alarme app button (only while the tablet is in the hand) */
 const ab=$('#ttabs button[data-tt="alm"] em');if(ab&&$('#app').classList.contains('tab-on')){const un=tosxAlarms().filter(x=>x.unread&&x.state!=='hist').length;if(ab.hidden!==!un)ab.hidden=!un;set(ab,un?String(un):'')}
 if(TOSX.home)tosxWidget()}
/* notification banner: red bar = active alarm, amber = critical mistake; it leaves when its cause is gone (no timer) */
function tosxLegacyAlarms(){
 if(typeof AP==='undefined')return;
 if(TOSX.note&&TOSX.note.ap!=null&&AP[TOSX.note.ap]&&AP[TOSX.note.ap].st!=='UNACK')TOSX.note=null;
 if(TOSX.note)return;
 for(const a of AP){if(a.st!=='UNACK'||TOSX.seen[a.i]===a.tOn||TOSX.read['ap:'+a.i+':'+a.tOn])continue;TOSX.seen[a.i]=a.tOn;
  TOSX.note={kind:a.pri===1?'red':a.pri===2?'amber':'blue',ap:a.i,key:'ap:'+a.i+':'+a.tOn,title:'Alarm · '+tagOf(a.e,a.k)+' · Priorität '+a.pri,text:t(a.d),time:($('#clk')||{}).textContent||''};break}}
function tosxNote(){
 const el=$('#tos-note');if(!el)return;tosxLegacyAlarms();
 /* WB-101 alarm: one alarm language (wbAlarmView): same text, priority and ack state as terminal, booth HMI and HUD */
 {const av=typeof wbAlarmView==='function'&&typeof wbActive==='function'&&wbActive()?wbAlarmView():null;if(av){const key='wb:'+av.since;if(!TOSX.read[key])TOSX.note={kind:'red',alarm:true,key,title:(av.state==='ack'?'Alarm quittiert':'Alarm')+' · WB-101',text:av.text,time:av.when};else if(TOSX.note&&TOSX.note.alarm&&TOSX.note.key===key)TOSX.note=null}}
 const n=TOSX.note;
 if(n&&n.alarm&&typeof wbActive==='function'&&wbActive()&&!wbSnap().balance.alarm)TOSX.note=null;
 const x=TOSX.note;el.hidden=!x;if(!x)return;el.className=x.kind;const ic=$('#tos-nic'),shape=x.kind==='red'?'hi':x.kind==='amber'?'mid':'lo';if(ic.dataset.k!==shape){ic.dataset.k=shape;ic.innerHTML=tosxI(shape,'tosx-i n')}$('#tos-nt').textContent=x.title;$('#tos-nx').textContent=x.text;$('#tos-ntm').textContent=x.time}
function tosxOnEvent(e){
 const T=typeof WBTXT!=='undefined'?WBTXT:null,mm=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
 if(e.action==='sensor_alarm'&&e.outcome==='active'||e.action==='ack'&&e.accepted){}
 else if(!e.accepted&&e.critical&&T){TOSX.note={kind:'amber',alarm:false,title:'Kritischer Fehler',text:T.outcomeCritical[e.outcome]||T.outcome[e.outcome]||e.outcome,time:mm(e.t)}}
 else return;tosxNote()}

/* ---- session-scoped native apps for the WB-101 session (same state as the Einwaage panel: wbSnap / wbRecord / wbScore / WBTXT) ---- */
const TOSX_QW={good:'gut',bad:'schlecht',stale:'veraltet'};
const tosxWho=a=>a==='operator'?'Operator':a==='simulated_second_operator'?'Zweite Person (simuliert)':a==='simulated_reviewer'?'QA-Prüfung (simuliert)':a==='simulation'?'Simulation':(a||'–');
const tosxMS=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
function tosxNativeOff(){const sc=$('#brw .scr'),w=$('#tos-wbapp');if(sc)sc.classList.remove('tos-native');if(w)w.hidden=true}
function tosxNative(k){
 const sc=$('#brw .scr'),w=$('#tos-wbapp');if(!w)return;sc.classList.add('tos-native');w.hidden=false;sc.dataset.app=k;
 for(const b of document.querySelectorAll('#ttabs button[data-tt]')){const on=b.dataset.tt===k;b.classList.toggle('on',on);b.setAttribute('aria-selected',on?'true':'false')}
 w.classList.remove('tos-in');void w.offsetWidth;w.classList.add('tos-in');tosxNativeRender(true);if(TOSX.scroll[k]!=null)w.scrollTop=TOSX.scroll[k]}
const tosxRow=(ic,t,sub,r,cls,attr)=>`<${attr?'button type="button"':'div'} class="tos-li ${cls||''}" ${attr||''}>${bioIcon(ic,'tos-li-i')}<span class="tos-li-t"><b>${esc(t)}</b>${sub?`<small>${esc(sub)}</small>`:''}</span>${r?`<span class="tos-li-r">${r}</span>`:''}</${attr?'button':'div'}>`;
const tosxHead=(t,sub)=>`<header class="tos-ah"><h2>${esc(t)}</h2>${sub?`<p>${esc(sub)}</p>`:''}</header>`;
function tosxNativeHtml(k){
 if(k==='alm')return tosxAlmHtml();if(k==='trd')return tosxTrdHtml();
 const sn=wbSnap(),rc=wbRecord(),ex=sn.mode==='exam',T=typeof WBTXT!=='undefined'?WBTXT:null,O=sn.order,g=u=>tosxFmt(u/10,1)+' g';
 const sub=`Einwaage WB-101 · ${ex?'Prüfung':'geführt'} · Sitzungszeit ${tosxMS(sn.seconds)}`;
 if(k==='task'){
  const s=wbScore(),nx=!ex&&T&&T.next[sn.next];
  let h=tosxHead('Aufgaben',sub);
  h+=ex?`<div class="tos-card"><b>Prüfung</b><p>In der Prüfung gibt es keine Hinweise. Gehe die Einwaage selbstständig durch.</p></div>`
   :sn.next==='done'||!nx?`<div class="tos-card ok"><b>Einwaage abgeschlossen</b><p>Alle Einträge sind erfüllt.</p></div>`
   :`<div class="tos-card cur"><small>Nächster Schritt</small><b>${esc(nx.title)}</b>${sn.hint?`<p>${esc(sn.hint)}</p>`:''}</div>`;
  h+=`<div class="tos-prog"><span>${s.milestones} von ${s.of} Meilensteinen</span><div class="bio-progress" role="img" aria-label="${s.percent} Prozent"><i style="width:${s.percent}%"></i></div></div>`;
  h+=`<div class="tos-list">${rc.lines.map(l=>tosxRow(l.done?'circle-check':'square',l.id+' · '+l.text,l.done?('erfüllt · '+tosxMS(l.at)+' · '+tosxWho(l.by)):'offen','',l.done?'done':'')).join('')}</div>`;return h}
 if(k==='br'){
  const lines=rc.lines;
  if(TOSX.rec){const l=lines.find(x=>x.id===TOSX.rec);if(l){
   return tosxHead(l.id+' · Eintrag',sub)+`<div class="tos-card"><b>${esc(l.text)}</b><dl class="tos-dl"><dt>Status</dt><dd>${l.done?'erfüllt':'offen'}</dd><dt>Wert</dt><dd>${esc(l.value||'–')}</dd><dt>Durch</dt><dd>${l.done?esc(tosxWho(l.by)):'–'}</dd><dt>Zeit</dt><dd>${l.done?tosxMS(l.at):'–'}</dd>${(l.id==='W3'||l.id==='W5')?`<dt>Zweites Visum</dt><dd>${l.visum2?esc(tosxWho(l.visum2.by))+' · '+tosxMS(l.visum2.at):'ausstehend'}</dd>`:''}</dl></div><button type="button" class="bio-btn" data-act="recback">${bioIcon('arrow-left','tos-btn-i')} Alle Einträge</button>`}}
  return tosxHead('Batch Record',rc.title)+`<div class="tos-list">${lines.map(l=>tosxRow(l.done?'circle-check':'square',l.id+' · '+l.text,l.done?(tosxWho(l.by)+' · '+tosxMS(l.at)):'offen',(l.id==='W3'||l.id==='W5')&&l.done&&!l.visum2?'<span class="bio-badge warn">Visum ausstehend</span>':'',l.done?'done':'',`data-rec="${l.id}"`)).join('')}</div>
   <p class="tos-note">${esc(rc.note)}</p><button type="button" class="bio-btn pri" data-act="openrec">Vollständigen Batch Record öffnen</button>`}
 if(k==='ord'){
  return tosxHead('Auftrag',sub)+`<div class="tos-card"><dl class="tos-dl"><dt>Wägeauftrag</dt><dd class="mono">${esc(O.id)}</dd><dt>Material</dt><dd>${esc(O.material)} · ${esc(O.materialName)}</dd><dt>Charge</dt><dd class="mono">${esc(O.batch)}</dd><dt>Los</dt><dd class="mono">${esc(O.lot)}</dd><dt>Soll</dt><dd>${g(O.targetU)}</dd><dt>Toleranz</dt><dd>± ${g(O.tolU)}</dd><dt>SOP</dt><dd>${esc(rc.sop)}</dd></dl></div><p class="tos-note">Das Etikett des Gebindes vergleichst du am Gebinde in der Wägekabine mit diesem Auftrag.</p>`}
 if(k==='dev'){
  const D=rc.deviations;
  return tosxHead('Abweichungen',sub)+(D.length?`<div class="tos-list">${D.map(d=>tosxRow('file-warning',d.id+' · '+d.container,d.reason,`<span class="bio-badge warn">${esc(d.status||'offen')}</span>`,'')).join('')}</div>`
   :`<div class="tos-card"><b>Keine Abweichung erfasst</b><p>Eine Abweichung meldest du am Gebinde, wenn Etikett und Wägeauftrag nicht übereinstimmen.</p></div>`)}
 if(k==='smp')return tosxHead('Proben',sub)+`<div class="tos-card"><b>Keine Proben in dieser Einwaage</b><p>Für die Einwaage WB-101 sind keine Proben vorgesehen. Proben nimmst du in den Reaktorschritten der Vollanlage.</p></div>`;
 if(k==='man'){
  return tosxHead('Handbuch',rc.sop)+(ex?`<div class="tos-card"><b>In der Prüfung gesperrt</b><p>Das Handbuch steht in der Prüfung nicht zur Verfügung.</p></div>`
   :`<div class="tos-list">${(T&&T.glossary||[]).map(x=>`<div class="tos-card"><b>${esc(x.term)}</b><p>${esc(x.text)}</p></div>`).join('')}</div>`)}
 if(k==='eqp'){
  /* live equipment overview: ISA-101 rules (grey, colour only for abnormal), values only from wbSnap/wbTags/wbAlarmView; what the controller does not publish says "nicht erfasst" */
  const B=sn.balance,av=typeof wbAlarmView==='function'?wbAlarmView(sn):null,FD={off:'aus',coarse:'grob',fine:'fein'},T={};for(const x of wbTags())T[x.id.split('.').pop()]=x;
  const PR={ok:'geprüft: in Ordnung',ko:'geprüft: Mangel'},pre=k2=>PR[sn.pre[k2]]||'noch nicht geprüft',preW=k2=>sn.pre[k2]==='ko';
  const bad=B.quality!=='good',net=T.NET&&!bad?tosxFmt(T.NET.value,1)+' g':'kein Wert';
  const dl=rows=>`<dl class="tos-dl">${rows.map(r=>`<dt>${esc(r[0])}</dt><dd class="${r[2]?'abn':''}">${esc(r[1])}</dd>`).join('')}</dl>`;
  const eq=(ic,name,id,state,warn,rows)=>`<section class="tos-eq${warn?' abn':''}"><header>${bioIcon(ic,'tos-li-i')}<span><b>${esc(name)}</b><small>${esc(id)}</small></span><span class="bio-badge ${warn?'warn':''}">${esc(state)}</span></header>${dl(rows)}</section>`;
  const opt=(t,label,pr)=>t&&t.value!=null?[label,tosxFmt(t.value,pr==null?1:pr)+' '+t.unit,(t.lo!=null&&t.value<t.lo)||(t.hi!=null&&t.value>t.hi)]:[label,'nicht erfasst',false];
  let h=tosxHead('Anlagen',sub);
  if(av)h+=`<section class="tos-eq alm ${av.state}"><header>${bioIcon('diamond','tos-li-i')}<span><b>${esc(av.head)}</b><small>Priorität ${esc(av.col.name)} · ${esc(av.id)}</small></span></header>${dl([['Text',av.text],['Seit',av.since!=null?tosxMS(av.since):'–'],['Quittiert',av.ackAt!=null?tosxMS(av.ackAt):(av.state==='ack'?'ja':'nein')]])}
   ${av.state==='unack'?'<button type="button" class="bio-btn pri" data-act="ack">'+bioIcon('check','tos-btn-i')+'Alarm quittieren</button>':'<p class="tos-note">Quittieren behebt die Ursache nicht: '+esc(av.cause)+'.</p>'}</section>`;
  h+=eq('scale','Waage','WB-101 · WI-101',av?(av.state==='ack'?'Alarm quittiert':'Alarm'):bad?'kein Wert':'in Betrieb',!!av||bad,[
    ['Messwert netto',net,bad],['Signalqualität',TOSX_QW[B.quality]||B.quality,bad],['Anzeige',bad?'–':sn.stable?'stabil':'unstabil',false],
    ['Kalibrierung',pre('cal'),preW('cal')],['Nullpunkt',sn.equipment&&sn.equipment.zeroAt!=null?(sn.equipment.zeroJudged==='ok'?'in Ordnung':'Mangel')+' · zuletzt '+tosxMS(sn.equipment.zeroAt):pre('zero'),preW('zero')],['Kalibrierung fällig',sn.equipment?sn.equipment.calDue+' ('+sn.equipment.calDueNote+')':'nicht erfasst',false]]);
  h+=eq('factory','Wägekabine','WB-101 · Absaugung',sn.hood?'Absaugung ein':'Absaugung aus',!sn.hood||!sn.shield,[
    ['Absaugung',sn.hood?'ein':'aus',!sn.hood],['Zugluftschutz',sn.shield?'geschlossen':'offen',!sn.shield],opt(T.AIRFLOW,'Luftstrom'),opt(T.DP,'Differenzdruck'),(T.LIGHT&&T.LIGHT.value!=null?['Licht',T.LIGHT.value?'ein':'aus',false]:['Licht','nicht erfasst',false]),['Vorkontrolle Absaugung',pre('hood'),preW('hood')]]);
  h+=eq('workflow','Dosierung','WB-101 · Zuführung',FD[sn.feed.actual]||sn.feed.actual,sn.feed.requested!==sn.feed.actual,[['Angefordert',FD[sn.feed.requested]||sn.feed.requested,false],['Ist',FD[sn.feed.actual]||sn.feed.actual,sn.feed.requested!==sn.feed.actual],['Waagschale',sn.pan?'Zielgebinde':'leer',false]]);
  h+=eq('barcode','Gebinde Quelle','WB-101 · '+sn.source.id,sn.source.blocked?'gesperrt':'frei',!!sn.source.blocked,[['Gebinde',sn.source.id,false],['Etikett angesehen',sn.source.viewed?'ja':'nein',false]]);
  return h}
 return ''}
function tosxNativeRender(force){
 const w=$('#tos-wbapp');if(!w||w.hidden||!TOSX.cur||TOSX.cur==='wb'||(!tosxWbOn()&&!TOSX_ALWAYS.includes(TOSX.cur)))return;
 let h='';try{h=tosxNativeHtml(TOSX.cur)}catch(e){h=`<div class="tos-card"><b>Anzeige nicht verfügbar</b></div>`;console.error('tos native',e)}
 if(!force&&w.dataset.h===h)return;const st=w.scrollTop;w.dataset.h=h;w.innerHTML=h;w.scrollTop=st}

/* app transition: a 150 ms ease on the panel that just became active (state change only) */
function tosxSwitch(k){TOSX.cur=k;TOSX.last=k;TOSX.has=true;const p=$('#tt-'+k);if(p){p.classList.remove('tos-in');void p.offsetWidth;p.classList.add('tos-in');if(TOSX.scroll[k]!=null)p.scrollTop=TOSX.scroll[k]}tosxSave()}
/* legacy ttab() (dock, guide, tests): keep the OS state in step with it */
{const t0=ttab;ttab=function(k){const r=t0.apply(this,arguments);try{tosxBuild();tosxNativeOff();if(TOSX.home)tosxHome(false,true);const kk=GM.tt||k;if(TOSX.cur&&TOSX.cur!==kk&&TOSX.hist[TOSX.hist.length-1]!==TOSX.cur)TOSX.hist.push(TOSX.cur);tosxSwitch(kk);const sc=$('#brw .scr');if(sc)sc.dataset.app=kk}catch(e){console.error('tos',e)}return r}}
{const u0=uxTabletStatus;uxTabletStatus=function(){const r=u0.apply(this,arguments);try{tosxBuild();tosxBar();tosxNote();if(TOSX.home)tosxHomeRender();else tosxNativeRender(false)}catch(e){console.error('tos bar',e)}return r}}
if(typeof wbOnFrame==='function')wbOnFrame(sn=>{try{tosxSample(sn);if(TOSX.home)tosxHomeRender();tosxBar();tosxNote();tosxNativeRender(false)}catch(e){}});
if(typeof BIO!=='undefined'&&BIO.on){BIO.on('wb101:event',tosxOnEvent);BIO.on('wb101:start',()=>{TOSX.note=null;TOSX.rec=null;TOSX.trs=[];TOSX.trk=null;try{tosxNote();tosxNativeRender(true)}catch(e){}})}
/* dock icons: Lucide, same glyph as the launcher tile */
function tosxDockIcons(){try{tosxNativeTabs()}catch(e){}for(const b of document.querySelectorAll('#ttabs button[data-tt]')){const k=b.dataset.tt;if(b.dataset.ic===k&&b.querySelector('.bio-i'))continue;b.dataset.ic=k;const old=b.querySelector('svg,.tos-art');if(old)old.remove();b.insertAdjacentHTML('afterbegin',bioIcon(TOSX_L[k]||TOSX_L.task,'tos-i'))}}
{const dk=typeof tosDock==='function'?tosDock:null;if(dk)tosDock=function(){const r=dk.apply(this,arguments);try{tosxDockIcons()}catch(e){}return r}}
tosxLoad();try{tosxBuild();tosxDockIcons()}catch(e){console.error('tos build',e)}
/* opening the tablet: first time after a load the last app (or the launcher) comes back; scroll position is restored */
{const gt=gmTablet;gmTablet=function(on){const r=gt.apply(this,arguments);try{
  if($('#app').classList.contains('tab-on')){tosxBuild();tosxDockIcons();tosxBar();
   /* default view = the launcher: the first time the tablet opens after a load it shows the home screen (last app offered as "Weiter"); later openings come back to where the player left it */
   if(!TOSX.restored){TOSX.restored=true;TOSX.opened=true;tosxHome(true)}
   else if(TOSX.home)tosxHomeRender();else{tosxRestoreScroll();tosxNativeRender(true)}}
  else{tosxSave();const a=document.activeElement;if(a&&a.closest&&a.closest('#brw')&&a.blur)a.blur()}}catch(e){console.error('tos open',e)}return r}}

/* ================= legacy apps outside the WB-101 session, re-rendered with the OS list/detail components =================
   Same data and actions as before (cardDev, takeSample/QC, MAN pages, gmDoc); only the presentation is rebuilt. Panels get .tos-leg so they share the app surface. */
{
const bad=(c,txt)=>`<span class="bio-badge ${c||''}">${esc(txt)}</span>`;
const pane=el=>{if(el)el.classList.add('tos-leg')};
const dvStat=d=>d.st==='aperta'?bad('warn',t('da documentare')):bad('ok',t('documentata'));
if(typeof renderDev==='function')renderDev=function(){const el=$('#tt-dev');if(!el)return;pane(el);const sig=DV.map(d=>d.st+d.pts).join()+LANG+MODE;if(el.dataset.s===sig)return;el.dataset.s=sig;
 const open=DV.filter(d=>d.st==='aperta').length;
 el.innerHTML=tosxHead(acL('Deviazioni','Abweichungen'),DV.length?`${DV.length} · ${open} ${acL('da documentare','zu dokumentieren')}`:acL('Nessuna registrata','Keine erfasst'))+(DV.length?`<div class="tos-list">${DV.slice().reverse().map(d=>{const m=DVM[d.key];
  return tosxRow(d.st==='aperta'?'file-warning':'circle-check',`DEV-${String(d.n).padStart(3,'0')} · ${t(m.n)}`,`${dts(d.t)}${d.pts!=null&&MODE!=='exam'?' · '+d.pts+' / 100':''}`,dvStat(d),d.st==='aperta'?'open':'done',`data-d="${d.n}"`)}).join('')}</div>`
  :`<div class="tos-card"><b>${esc(acL('Nessuna deviazione','Keine Abweichung'))}</b><p>${esc(t('Nessuna deviazione. Se trovi qualcosa che non va, la segnali sul posto: compare qui da compilare.'))}</p></div>`);
 el.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>cardDev(DV[+b.dataset.d-1]))};
if(typeof renderSmp==='function')renderSmp=function(){const el=$('#tt-smp');if(!el)return;pane(el);const sig=FLD.smp.map(x=>x.st+x.lab+(x.res?1:0)).join()+LANG+(F.qc?1:0)+Math.floor(SIM.t);if(el.dataset.s===sig)return;el.dataset.s=sig;
 const rows=FLD.smp.slice().reverse().map(x=>{const s=ST.find(q=>q.id===x.step),r=x.res||(s&&s.ipcS&&s.ipcS.res);let sub,badge='',cls='';
  if(x.rej){sub=t('scartato: senza etichetta');badge=bad('crit',acL('scartato','verworfen'))}
  else if(x.st==='cart'){sub=x.lab?t('con te: portalo al laboratorio'):t('con te, SENZA ETICHETTA');badge=bad(x.lab?'info':'warn',x.lab?acL('con te','bei dir'):acL('senza etichetta','ohne Etikett'))}
  else if(x.st==='lab'){sub=t('in analisi')+(s&&s.ipcS&&!s.ipcS.res?' · '+Math.ceil(s.ipcS.left)+' min':'');badge=bad('info',acL('in laboratorio','im Labor'))}
  else if(r){sub=trMsg(r.txt);badge=bad(r.ok?'ok':'crit',t(r.ok?'conforme':'non conforme'));cls=r.ok?'done':''}
  else{sub=t('analizzato');badge=bad('ok',acL('analizzato','analysiert'));cls='done'}
  return tosxRow('flask-conical',`${x.step} · ${t(x.n)}`,`${dts(x.t)} · ${sub}`,badge,cls)}).join('');
 const qc=F.qc?`<h3 class="tos-sec">QC</h3><div class="tos-list">${QSPEC(F.qc).map(r=>tosxRow(r[3]?'circle-check':'triangle-alert',t(r[0]),t(r[1]),bad(r[3]?'ok':'crit',t(r[3]?'conforme':'non conforme')),r[3]?'done':'')).join('')}</div>`:'';
 el.innerHTML=tosxHead(acL('Campioni','Proben'),FLD.smp.length?`${FLD.smp.length}`:acL('Nessun campione','Keine Proben'))+(FLD.smp.length?`<div class="tos-list">${rows}</div>`:`<div class="tos-card"><b>${esc(acL('Nessun campione','Keine Proben'))}</b><p>${esc(t('Nessun campione. Gli IPC si prelevano al punto di prelievo, si etichettano e si portano al laboratorio.'))}</p></div>`)+qc};
if(typeof renderMan==='function')renderMan=function(k){const el=$('#tt-man');if(!el)return;pane(el);
 if(!k){el.innerHTML=tosxHead(acL('Manuale','Handbuch'),t('Come funzionano le macchine, perché si fa così, da dove vengono i numeri.'))+`<div class="tos-list">${MAN.map((m,i)=>tosxRow('book-open',t(m.n),t(m.s),bioIcon('chevron-right','tos-li-go'),'',`data-m="${i}"`)).join('')}</div>`;
  el.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>renderMan(+b.dataset.m+1));el.scrollTop=0;return}
 const m=MAN[k-1];
 el.innerHTML=`<button type="button" class="bio-btn quiet" id="mback">${bioIcon('arrow-left','tos-btn-i')}${esc(t('Indice'))}</button>`+tosxHead(t(m.n),'')+m.b.map(x=>x[0]==='h'?`<h3 class="tos-sec">${esc(t(x[1]))}</h3>`:x[0]==='l'?`<div class="tos-card"><ul class="tos-ul">${x[1].map(q=>`<li>${esc(t(q))}</li>`).join('')}</ul></div>`:x[0]==='r'?`<div class="tos-card"><p>${bad('ok',t('documentato'))} ${esc(t(x[1]))}</p></div>`:x[0]==='m'?`<div class="tos-card"><p>${bad('info',t('modello'))} ${esc(t(x[1]))}</p></div>`:`<div class="tos-card"><p>${esc(t(x[1]))}</p></div>`).join('')
  +(m.src?`<p class="tos-note"><b>${esc(t('Fonti'))}</b><br>${m.src.map(s=>esc(s)).join('<br>')}</p>`:'');
 $('#mback').onclick=()=>renderMan(0);el.scrollTop=0};
if(typeof uxOrd==='function')uxOrd=function(){const el=$('#tt-ord');if(!el)return;pane(el);const j=FLD.judged.doc,dn=j!=null;
 el.innerHTML=tosxHead(acL('Ordine di produzione','Produktionsauftrag'),'')+`<div class="tos-card ${dn?'ok':'cur'}"><small>${esc(acL('Controllo documenti','Dokumentenprüfung'))}</small><b>${esc(acL('Ordine, lotto e versione','Auftrag, Charge und Version'))}</b><p>${esc(acL('Prima di iniziare si confrontano ordine, numero di lotto e versione del batch record: si lavora solo con documenti in vigore.','Vor dem Start werden Auftrag, Chargennummer und Version des Batch Records verglichen: gearbeitet wird nur mit gültigen Dokumenten.'))}</p>
  ${dn?`<p class="tos-res">${bioIcon(j==='ok'?'circle-check':'triangle-alert','tos-btn-i')} ${esc(acL('Controllo registrato','Kontrolle erfasst'))}: <b>${esc(t(j==='ok'?'Conforme':'Non conforme'))}</b></p>`:''}</div>
  <button type="button" class="bio-btn ${dn?'':'pri'}" id="ux-doc">${bioIcon('file-text','tos-btn-i')}${esc(dn?acL('Rivedi il confronto','Vergleich ansehen'):acL('Confronta ordine e batch record','Auftrag und Batch Record vergleichen'))}</button>`;
 $('#ux-doc').onclick=()=>gmDoc()};
['#tt-br','#tt-task','#tt-eqp'].forEach(q=>{const e=$(q);if(e)pane(e)});
}


/* ================= launcher v2: header, alarm card, live trend widget, Alarme and Trends apps (round 4) =================
   Values only from the controller (wbSnap / wbTags / wbTrend) and the legacy alarm list (AP); the booth history is sampled from wbTags once per virtual
   second (controller clock, never a wall-clock timer) and is empty until the session runs: "keine Daten". Read state of alarms persists in 'bio-tos-v1'. */
const TOSX_PR={1:{c:'red',i:'hi',n:'hoch'},2:{c:'amber',i:'mid',n:'mittel'},3:{c:'blue',i:'lo',n:'niedrig'}};
const tosxMM=v=>Math.floor(v/60)+':'+String(Math.floor(v%60)).padStart(2,'0');
function tosxMarkRead(key){TOSX.read[key]=1;const k=Object.keys(TOSX.read);if(k.length>200)for(const x of k.slice(0,k.length-200))delete TOSX.read[x];tosxSave()}
function tosxAlarms(){
 const L=[],wb=typeof wbActive==='function'&&wbActive(),av=wb&&typeof wbAlarmView==='function'?wbAlarmView():null;
 if(av)L.push({key:'wb:'+av.since,prio:1,state:av.state,title:'Alarm · WB-101',text:av.text,when:av.when,src:'wb'});
 if(typeof AP!=='undefined')for(const a of AP){if(a.st==='N')continue;L.push({key:'ap:'+a.i+':'+a.tOn,prio:a.pri,state:a.st==='UNACK'?'unack':a.st==='ACK'?'ack':'rtn',title:'Alarm · '+tagOf(a.e,a.k)+' · Priorität '+a.pri,text:t(a.d),when:a.tOn!=null&&typeof dts==='function'?dts(a.tOn).slice(11):'',src:'ap'})}
 if(wb){const r=wbRecord();for(const x of (r&&r.exceptions||[]).filter(x=>x.action==='sensor_alarm'&&x.outcome==='active')){const key='wb:'+x.at;if(av&&key==='wb:'+av.since)continue;L.push({key,prio:1,state:'hist',title:'Alarm · WB-101',text:'Alarm Messsignal beendet',when:'seit '+tosxMM(x.at),src:'wb'})}}
 for(const x of L)x.unread=!TOSX.read[x.key];return L}
function tosxAlarmCard(){
 const el=$('#tos-alc');if(!el)return;const L=tosxAlarms(),act=L.filter(x=>x.state!=='hist').sort((a,b)=>(a.state==='unack'?0:1)-(b.state==='unack'?0:1)||a.prio-b.prio),top=act[0],un=L.filter(x=>x.unread&&x.state!=='hist').length;
 const sig=top?[top.key,top.state,top.text,top.when,un,act.length].join('|'):'none';if(el.dataset.sig===sig)return;el.dataset.sig=sig;
 const ab=$('#ttabs button[data-tt="alm"] em');if(ab){ab.hidden=!un;ab.textContent=un||''}
 if(!top){el.className='tos-alc none';el.innerHTML=`<button type="button" class="tos-alc-b">${bioIcon('circle-check','tos-alc-i')}<span><b>Keine Alarme</b><small>Es steht nichts an</small></span></button>`;return}
 const P=TOSX_PR[top.prio]||TOSX_PR[3];el.className='tos-alc '+P.c+(top.state==='ack'?' ack':'')+(top.unread?' unread':'');
 el.innerHTML=`<button type="button" class="tos-alc-b">${tosxI(P.i,'tosx-i tos-alc-i')}<span><b>${esc(top.title)}</b><small>${esc(top.text)}</small><small class="tw">${esc(top.when)}${top.state==='ack'?' · quittiert':''}${top.unread?' · neu':''}</small></span>${act.length>1?`<em>+${act.length-1}</em>`:''}</button>`}
function tosxResume(){
 const b=$('#tos-resume');if(!b)return;const k=TOSX.last,ok=TOSX.has&&TOSX_APPS.includes(k)&&!(k==='wb'&&!tosxWbOn());b.hidden=!ok;if(!ok)return;
 const tx='Weiter: '+tosxL(k,0);if(b.dataset.t!==tx){b.dataset.t=tx;b.innerHTML=bioIcon(TOSX_L[k]||'chevron-right','tos-btn-i')+'<span>'+esc(tx)+'</span>'+bioIcon('chevron-right','tos-btn-i')}}
/* booth history: one sample per virtual second from wbTags (the net history comes from the controller ring wbTrend) */
function tosxSample(sn){
 if(!sn)return;const k=Math.floor(sn.seconds);if(k===TOSX.trk)return;TOSX.trk=k;const T={};for(const x of wbTags())T[x.id.split('.').pop()]=x;
 TOSX.trs.push({t:k,ap:T.AIRFLOW?T.AIRFLOW.value:null,dp:T.DP?T.DP.value:null});if(TOSX.trs.length>180)TOSX.trs.shift()}
/* sparkline (inline SVG): band = limits, line breaks on missing values, marker = last value (amber outside the limits) */
function tosxSpark(pts,o){
 const W=o.w||300,H=o.h||44,pad=3,now=o.now,span=o.span||180,x=t=>pad+(W-2*pad)*Math.max(0,Math.min(1,(t-(now-span))/span)),
  y=v=>H-pad-(H-2*pad)*Math.max(0,Math.min(1,(v-o.min)/((o.max-o.min)||1))),good=pts.filter(p=>p.v!=null);
 if(good.length<2)return `<svg class="tos-sp" viewBox="0 0 ${W} ${H}" role="img" aria-label="keine Daten"><text x="${W/2}" y="${H/2+4}" text-anchor="middle" class="tos-sp-e">keine Daten</text></svg>`;
 let d='',pen=false;for(const p of pts){if(p.v==null){pen=false;continue}d+=(pen?'L':'M')+x(p.t).toFixed(1)+' '+y(p.v).toFixed(1)+' ';pen=true}
 const last=good[good.length-1],out=(o.lo!=null&&last.v<o.lo)||(o.hi!=null&&last.v>o.hi);
 return `<svg class="tos-sp${o.dark?' dk':''}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label||'Trend')}">${o.lo!=null&&o.hi!=null?`<rect class="tos-sp-b" x="${pad}" width="${W-2*pad}" y="${y(o.hi).toFixed(1)}" height="${Math.max(1,y(o.lo)-y(o.hi)).toFixed(1)}"/>`:''}<path class="tos-sp-l" d="${d}"/><circle class="tos-sp-m${out?' abn':''}" cx="${x(last.t).toFixed(1)}" cy="${y(last.v).toFixed(1)}" r="3.2"/></svg>`}
function tosxSeries(){
 const sn=wbSnap(),T={};for(const x of wbTags())T[x.id.split('.').pop()]=x;const now=sn.seconds;
 const net=(wbTrend()||[]).map(q=>({t:q.t,v:q.net==null?null:q.net/10}));
 const mx=Math.max(T.SP.value*1.15,...net.map(p=>p.v==null?0:p.v*1.05));
 return {sn,T,now,net:{pts:net,min:0,max:mx,lo:T.SP.value-T.TOL.value,hi:T.SP.value+T.TOL.value},ap:{pts:TOSX.trs.map(r=>({t:r.t,v:r.ap})),T:T.AIRFLOW},dp:{pts:TOSX.trs.map(r=>({t:r.t,v:r.dp})),T:T.DP}}}
function tosxWidget(){
 const w=$('#tos-wid');if(!w)return;const sn=typeof wbSnap==='function'&&typeof wbActive==='function'&&wbActive()?wbSnap():null;
 if(!sn){if(w.dataset.sig==='none')return;w.dataset.sig='none';w.className='tos-wid empty';w.innerHTML=`<div class="wh"><span>Trend · Netto WB-101</span><span class="ws">keine Daten</span></div><p class="we">${bioIcon('chart-line','tos-btn-i')}Keine Wägesitzung aktiv. Der Trend erscheint, sobald die Einwaage läuft.</p>`;return}
 const S=tosxSeries(),T=S.T,B=sn.balance,bad=B.quality!=='good',sp=T.SP.value,tol=T.TOL.value,fr=tol*10,pv=T.NET.value;
 const pc=bad||pv==null?null:Math.max(0,Math.min(100,50+(pv-sp)/fr*50)),TS=typeof wbuiTol==='function'?wbuiTol(sn):{k:'na',t:'',warn:!bad&&!sn.inTolerance},out=TS.warn,st=B.alarm?'ALARM':bad?'KEIN WERT':TS.k==='over'?'über Toleranz':TS.k==='under'?'unter Soll':TS.k==='in'?'in Toleranz':'Kein Wert';
 const bo=T.AIRFLOW&&T.DP?`Luftstrom ${tosxFmt(T.AIRFLOW.value,2)} m/s · ΔP ${tosxFmt(T.DP.value,0)} Pa`:'';
 const sig=[tosxFmt(pv,1),st,pc==null?'':pc.toFixed(1),S.net.pts.length,Math.floor(S.now),bo].join('|');if(w.dataset.sig===sig)return;w.dataset.sig=sig;
 w.className='tos-wid'+(B.alarm?' al':out?' out':'');
 w.innerHTML=`<div class="wh"><span>WB-101 · Netto</span><span class="ws">${esc(st)}</span></div><div class="wv"><b>${tosxFmt(pv,1)}</b><span>g</span></div>
  <div class="wbar"><i class="band"></i>${pc==null?'':`<i class="mk" style="left:${pc.toFixed(2)}%"></i>`}</div><div class="wc"><span>−${tosxFmt(fr,1)}</span><span>Soll ${tosxFmt(sp,1)} g ± ${tosxFmt(tol,1)}</span><span>+${tosxFmt(fr,1)}</span></div>
  ${tosxSpark(S.net.pts,{now:S.now,min:S.net.min,max:S.net.max,lo:S.net.lo,hi:S.net.hi,w:300,h:40,label:'Netto, letzte 3 Minuten'})}<div class="wc"><span>−3:00</span><span>${esc(bo)}</span><span>jetzt</span></div>`}
function tosxAlmHtml(){
 const L=tosxAlarms().sort((a,b)=>(a.state==='hist')-(b.state==='hist')||(a.state==='unack'?0:1)-(b.state==='unack'?0:1)||a.prio-b.prio),un=L.filter(x=>x.unread&&x.state!=='hist').length;
 let h=tosxHead('Alarme',L.length?(un?un+' ungelesen':'alle gelesen')+' · '+L.filter(x=>x.state!=='hist').length+' aktiv':'Keine Alarme');
 if(!L.length)return h+`<div class="tos-card ok"><b>Keine Alarme</b><p>Es steht nichts an. Alarme erscheinen hier mit Priorität, Text und Zeit aus der Simulation.</p></div>`;
 if(un)h+=`<button type="button" class="bio-btn" data-act="readall">${bioIcon('check','tos-btn-i')}Alle als gelesen markieren</button>`;
 h+=`<div class="tos-list tos-alist">`+L.map(x=>{const P=TOSX_PR[x.prio]||TOSX_PR[3],st=x.state==='unack'?'nicht quittiert':x.state==='ack'?'quittiert':x.state==='rtn'?'zurückgekehrt':'beendet';
  return `<button type="button" class="tos-li tos-al ${P.c}${x.state==='hist'?' hist':''}${x.unread?' unread':''}" data-read="${esc(x.key)}">${tosxI(P.i,'tosx-i tos-li-i')}<span class="tos-li-t"><b>${esc(x.title)}</b><small>${esc(x.text)}</small><small>Priorität ${P.n} · ${esc(st)}${x.when?' · '+esc(x.when):''}</small></span>${x.unread&&x.state!=='hist'?'<span class="bio-badge info">neu</span>':''}</button>`}).join('')+`</div>`;
 if(L.some(x=>x.src==='wb'&&x.state==='unack'))h+=`<button type="button" class="bio-btn pri" data-act="ack">${bioIcon('check','tos-btn-i')}Alarm WB-101 quittieren</button>`;
 return h+`<p class="tos-note">Gelesen ist nicht quittiert: Quittieren bestätigt den Alarm im Prozess, Gelesen merkt sich nur diese Ansicht.</p>`}
function tosxTrdHtml(){
 const wb=typeof wbActive==='function'&&wbActive();
 if(!wb)return tosxHead('Trends','Letzte 3 Minuten Simulationszeit')+`<div class="tos-card"><b>keine Daten</b><p>Keine Wägesitzung aktiv. Netto, Luftstrom und Differenzdruck erscheinen hier, sobald die Einwaage WB-101 läuft.</p></div>`;
 const S=tosxSeries(),T=S.T,fm=(t,p)=>t&&t.value!=null?tosxFmt(t.value,p)+' '+t.unit:'–';
 const ch=(name,val,pts,o,note)=>`<section class="tos-card tos-trc"><header><b>${esc(name)}</b><span class="mono">${esc(val)}</span></header>${tosxSpark(pts,Object.assign({now:S.now,w:560,h:96,dark:true,label:name},o))}<div class="tos-trx"><span>−3:00</span><span>${esc(note)}</span><span>jetzt</span></div></section>`;
 const B=S.sn.balance;
 return tosxHead('Trends','WB-101 · letzte 3 Minuten Simulationszeit')
  +ch('Netto',B.quality==='good'?fm(T.NET,1):'kein Wert',S.net.pts,{min:S.net.min,max:S.net.max,lo:S.net.lo,hi:S.net.hi},'Toleranzband '+tosxFmt(S.net.lo,1)+' bis '+tosxFmt(S.net.hi,1)+' g')
  +ch('Luftstrom',fm(T.AIRFLOW,2),S.ap.pts,{min:T.AIRFLOW.min,max:T.AIRFLOW.max,lo:T.AIRFLOW.lo,hi:T.AIRFLOW.hi},'Grenzen '+tosxFmt(T.AIRFLOW.lo,2)+' bis '+tosxFmt(T.AIRFLOW.hi,2)+' m/s (synthetisch)')
  +ch('Differenzdruck',fm(T.DP,0),S.dp.pts,{min:T.DP.min,max:T.DP.max,lo:T.DP.lo,hi:T.DP.hi},'Grenzen '+tosxFmt(T.DP.lo,0)+' bis '+tosxFmt(T.DP.hi,0)+' Pa (synthetisch)')}



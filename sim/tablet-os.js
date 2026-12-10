/* ================= TABLET OS (UI/UX specialist) — direction A "Swiss precision, light" =================
   An operating-system layer on the existing tablet (#brw): status bar, launcher (4 x 2 enamel tiles with monoline glyphs),
   frosted dock (the existing 7 app tabs, restyled), notification banner with priority bar, one live widget, short state-driven
   transitions and per-app state that survives closing the tablet and a reload. Nothing here owns a process value:
   clock = #clk, alarms = #bell + wbSnap(), widget = wbSnap()/wbTags(). The app panels and ttab() are the existing ones
   (tests and the guide keep working); the launcher is an overlay that opens them through the same dock buttons.
   Persistence: UI preferences only (open app, scroll position per app) in localStorage 'bio-tos-v1'. See sim/tablet-os.css. */
const TOSX={home:false,last:'br',cur:null,hist:[],rec:null,restored:false,scroll:{},note:null,seen:{},KEY:'bio-tos-v1',built:false,sig:''};
const TOSX_APPS=['task','br','ord','dev','smp','man','eqp','wb'];
const tosxWbOn=()=>typeof WBG!=='undefined'&&!!WBG.on&&typeof wbActive==='function'&&wbActive();
/* launcher tiles = the apps this tablet really has right now (dock buttons that are visible); during a WB-101 session: its tablet panel + the Batch Record view */
/* glyphs: 24 px grid, 1.8 px stroke, round caps (the existing TOS_I paths are reused where they exist) */
/* Lucide glyphs (sim/bio-icons.js) */
const TOSX_L={task:'clipboard-check',br:'file-signature',ord:'file-text',dev:'file-warning',smp:'flask-conical',man:'book-open',eqp:'factory',wb:'scale',rec:'file-signature',home:'house',back:'arrow-left',bell:'bell',wifi:'wifi',batt:'battery-full',x:'x',hi:'diamond',mid:'triangle-alert',lo:'square'};
const tosxI=(k,c)=>bioIcon(TOSX_L[k]||TOSX_L.task,'tosx-i '+(c&&c!=='tosx-i'?c.replace('tosx-i','').trim():''));
const tosxName=k=>k==='wb'?['Einwaage','Einwaage','','']:(typeof TOS_N!=='undefined'&&TOS_N[k])||[k,k,'',''];
const tosxGlyph=k=>k==='rec'?'br':k;
const tosxL=(k,i)=>{const n=tosxName(k);return acL(n[i*2],n[i*2+1])};
function tosxSave(){try{localStorage.setItem(TOSX.KEY,JSON.stringify({home:TOSX.home,last:TOSX.last,rec:TOSX.rec,scroll:TOSX.scroll}))}catch(e){}}
function tosxLoad(){try{const o=JSON.parse(localStorage.getItem(TOSX.KEY)||'null');if(o){TOSX.last=TOSX_APPS.includes(o.last)?o.last:'br';TOSX.home=!!o.home;TOSX.rec=typeof o.rec==='string'?o.rec:null;TOSX.scroll=o.scroll&&typeof o.scroll==='object'?o.scroll:{}}}catch(e){}}
const tosxFmt=(v,p)=>v==null?'----':(Math.round(v*Math.pow(10,p))/Math.pow(10,p)).toFixed(p).replace('.',',').replace('-','−');

function tosxBuild(){
 const br=$('#brw'),scr=br&&br.querySelector('.scr');if(!scr||TOSX.built)return;TOSX.built=true;br.classList.add('tos');
 const bar=document.createElement('div');bar.id='tos-bar';
 bar.innerHTML=`<button type="button" id="tos-back-btn" aria-label="Zurück" title="Zurück">${tosxI('back')}</button><button type="button" id="tos-home-btn" aria-label="Start" title="Start (Übersicht aller Apps)">${tosxI('home')}</button><b id="tos-clk">–</b><span class="tos-sep"></span><span id="tos-area"></span><span class="tos-role" id="tos-role"></span><span class="sp"></span>${tosxI('wifi','tosx-i s')}${tosxI('batt','tosx-i s')}<span class="tos-al" id="tos-al" title="Alarme">${tosxI('bell','tosx-i s')}<b id="tos-aln">0</b></span><button type="button" id="tos-close" aria-label="Tablet wegstecken" title="Tablet wegstecken (Esc)">${tosxI('x')}</button>`;
 scr.insertBefore(bar,scr.firstChild);
 const note=document.createElement('div');note.id='tos-note';note.hidden=true;note.setAttribute('role','alert');
 note.innerHTML=`<i class="pr"></i><span class="tos-nic" id="tos-nic"></span><div><b id="tos-nt"></b><span id="tos-nx"></span></div><time id="tos-ntm"></time><button type="button" id="tos-nclose" aria-label="Meldung schliessen">${tosxI('x','tosx-i s')}</button>`;
 scr.appendChild(note);
 const home=document.createElement('div');home.id='tos-home';home.hidden=true;
 home.innerHTML=`<div class="tos-grid" id="tos-grid"></div><div class="tos-wid" id="tos-wid" hidden></div>`;scr.appendChild(home);
 const wa=document.createElement('div');wa.id='tos-wbapp';wa.className='tos-app';wa.hidden=true;scr.insertBefore(wa,$('#ttabs'));
 $('#tos-home-btn').onclick=()=>tosxHome(!TOSX.home);$('#tos-back-btn').onclick=tosxBack;
 $('#tos-close').onclick=()=>gmTablet(false);
 $('#tos-grid').innerHTML=TOSX_APPS.map(k=>`<button type="button" class="tos-tile" data-app="${k}"><span class="tos-ic">${tosxI(k)}<em hidden></em></span><span class="tos-lb">${esc(tosxL(k,0))}</span></button>`).join('');
 $('#tos-grid').addEventListener('click',e=>{const b=e.target.closest('[data-app]');if(b)tosxOpen(b.dataset.app)});
 $('#tos-nclose').onclick=()=>{TOSX.note=null;tosxNote()};
 const wd=$('#tos-wid');wd.addEventListener('click',()=>tosxOpen('wb'));wd.setAttribute('role','button');wd.tabIndex=0;wd.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tosxOpen('wb')}});
 /* WB-101 session: the dock buttons of the seven apps open the session-scoped native apps; Einwaage stays the Gameplay panel */
 $('#ttabs').addEventListener('click',e=>{const b=e.target.closest('button[data-tt]');if(!b||!tosxWbOn()||b.dataset.tt==='wb')return;e.stopPropagation();e.preventDefault();tosxOpen(b.dataset.tt)},true);
 wa.addEventListener('click',e=>{const r=e.target.closest('[data-rec]'),a=e.target.closest('[data-act]');
  if(r){TOSX.rec=r.dataset.rec;tosxNativeRender(true);tosxSave()}
  else if(a){if(a.dataset.act==='recback'){TOSX.rec=null;tosxNativeRender(true);tosxSave()}else if(a.dataset.act==='openrec'&&typeof wbRecordOpen==='function')wbRecordOpen();else if(a.dataset.act==='ack'&&typeof wbCmd==='function')wbCmd({action:'ack'})}});
 /* per-app scroll position is kept while the app is closed or the tablet is put away */
 const sv=p=>p.addEventListener('scroll',()=>{if(TOSX.cur)TOSX.scroll[TOSX.cur]=p.scrollTop},{passive:true});
 for(const p of scr.querySelectorAll('.tpan'))sv(p);sv(wa);
}
/* ---- navigation: launcher (home), back history, app switching ---- */
function tosxOpen(k,fromBack){
 if(!TOSX_APPS.includes(k))return;
 if(k==='wb'&&!tosxWbOn()){if(typeof toast==='function')toast('Keine Wägesitzung aktiv. Die Einwaage WB-101 startest du im Training.');return}
 if(!fromBack&&TOSX.cur&&TOSX.cur!==k)TOSX.hist.push(TOSX.cur);if(TOSX.hist.length>12)TOSX.hist.shift();
 tosxHome(false,true);TOSX.cur=k;TOSX.last=k;
 if(tosxWbOn()&&k!=='wb')tosxNative(k);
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
function tosxRestoreScroll(){const k=TOSX.cur,p=tosxWbOn()&&k!=='wb'?$('#tos-wbapp'):$('#tt-'+(k||GM.tt||'br'));if(p&&TOSX.scroll[k]!=null)p.scrollTop=TOSX.scroll[k]}
function tosxHomeRender(){
 const g=$('#tos-grid'),wb=tosxWbOn();
 for(const t of g.querySelectorAll('.tos-tile')){const k=t.dataset.app,e=t.querySelector('em'),src=k==='dev'&&!wb?$('#devn'):null,n=src&&!src.hidden?src.textContent:'';
  e.hidden=!n;e.textContent=n;t.classList.toggle('off',k==='wb'&&!wb);t.classList.toggle('cur',k===TOSX.cur);t.setAttribute('aria-label',tosxL(k,0)+(k==='wb'&&!wb?' (keine Wägesitzung aktiv)':''))}
 tosxWidget()}
/* the one live widget: WB-101 net weight against the tolerance, straight from the controller */
function tosxWidget(){
 const w=$('#tos-wid');if(!w)return;const sn=typeof wbSnap==='function'&&wbActive()?wbSnap():null;if(!sn){w.hidden=true;return}
 const T={};for(const x of wbTags())T[x.id.split('.').pop()]=x;const B=sn.balance,bad=B.quality!=='good',sp=T.SP.value,tol=T.TOL.value,fr=tol*10,pv=T.NET.value;
 const pc=bad||pv==null?null:Math.max(0,Math.min(100,50+(pv-sp)/fr*50));
 const out=!bad&&!sn.inTolerance,st=B.alarm?'ALARM':bad?'KEIN WERT':out?'ausserhalb Toleranz':'in Toleranz';
 const sig=[tosxFmt(pv,1),st,pc==null?'':pc.toFixed(1)].join('|');if(w.dataset.sig===sig&&!w.hidden)return;w.dataset.sig=sig;w.hidden=false;
 w.className='tos-wid'+(B.alarm?' al':out?' out':'');
 w.innerHTML=`<div class="wh"><span>WB-101 · Netto</span><span class="ws">${esc(st)}</span></div><div class="wv"><b>${tosxFmt(pv,1)}</b><span>g</span></div>
  <div class="wbar"><i class="band"></i>${pc==null?'':`<i class="mk" style="left:${pc.toFixed(2)}%"></i>`}</div><div class="wc"><span>−${tosxFmt(fr,1)}</span><span>Soll ${tosxFmt(sp,1)} g ± ${tosxFmt(tol,1)}</span><span>+${tosxFmt(fr,1)}</span></div>`}
/* status bar: clock = game clock, area = current location, role, alarm count (legacy alarms + WB-101 alarm) */
function tosxBar(){
 const c=$('#tos-clk');if(!c)return;const set=(el,v)=>{if(el&&el.textContent!==v)el.textContent=v};
 set(c,($('#clk')||{}).textContent||'–');set($('#tos-area'),(($('#loc')||{}).textContent||'').trim());
 set($('#tos-role'),(typeof F!=='undefined'&&F.sig&&F.sig.op?'Operator':'Operator'));
 let n=0;const m=/(\d+)\s*$/.exec(($('#bell')||{}).textContent||'');if(m)n=+m[1];
 const sn=typeof wbActive==='function'&&wbActive()?wbSnap():null;if(sn&&sn.balance.alarm)n++;
 set($('#tos-aln'),String(n));$('#tos-al').classList.toggle('on',n>0);
 if(TOSX.home)tosxWidget()}
/* notification banner: red bar = active alarm, amber = critical mistake; it leaves when its cause is gone (no timer) */
function tosxLegacyAlarms(){
 if(typeof AP==='undefined')return;
 if(TOSX.note&&TOSX.note.ap!=null&&AP[TOSX.note.ap]&&AP[TOSX.note.ap].st!=='UNACK')TOSX.note=null;
 if(TOSX.note)return;
 for(const a of AP){if(a.st!=='UNACK'||TOSX.seen[a.i]===a.tOn)continue;TOSX.seen[a.i]=a.tOn;
  TOSX.note={kind:a.pri===1?'red':a.pri===2?'amber':'blue',ap:a.i,title:'Alarm · '+tagOf(a.e,a.k)+' · Priorität '+a.pri,text:t(a.d),time:($('#clk')||{}).textContent||''};break}}
function tosxNote(){
 const el=$('#tos-note');if(!el)return;tosxLegacyAlarms();
 /* WB-101 alarm: one alarm language (wbAlarmView): same text, priority and ack state as terminal, booth HMI and HUD */
 {const av=typeof wbAlarmView==='function'&&typeof wbActive==='function'&&wbActive()?wbAlarmView():null;if(av)TOSX.note={kind:'red',alarm:true,title:(av.state==='ack'?'Alarm quittiert':'Alarm')+' · WB-101',text:av.text,time:av.when}}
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
   return tosxHead(l.id+' · Eintrag',sub)+`<div class="tos-card"><b>${esc(l.text)}</b><dl class="tos-dl"><dt>Status</dt><dd>${l.done?'erfüllt':'offen'}</dd><dt>Wert</dt><dd>${esc(l.value||'–')}</dd><dt>Durch</dt><dd>${l.done?esc(tosxWho(l.by)):'–'}</dd><dt>Zeit</dt><dd>${l.done?tosxMS(l.at):'–'}</dd>${(l.id==='W3'||l.id==='W5')?`<dt>Zweites Visum</dt><dd>${l.visum2?esc(tosxWho(l.visum2.by))+' · '+tosxMS(l.visum2.at):'ausstehend'}</dd>`:''}</dl></div><button type="button" class="bio-btn" data-act="recback">${bioIcon('arrow-left')} Alle Einträge</button>`}}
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
 const w=$('#tos-wbapp');if(!w||w.hidden||!tosxWbOn()||!TOSX.cur||TOSX.cur==='wb')return;
 let h='';try{h=tosxNativeHtml(TOSX.cur)}catch(e){h=`<div class="tos-card"><b>Anzeige nicht verfügbar</b></div>`;console.error('tos native',e)}
 if(!force&&w.dataset.h===h)return;const st=w.scrollTop;w.dataset.h=h;w.innerHTML=h;w.scrollTop=st}

/* app transition: a 150 ms ease on the panel that just became active (state change only) */
function tosxSwitch(k){TOSX.cur=k;TOSX.last=k;const p=$('#tt-'+k);if(p){p.classList.remove('tos-in');void p.offsetWidth;p.classList.add('tos-in');if(TOSX.scroll[k]!=null)p.scrollTop=TOSX.scroll[k]}tosxSave()}
/* legacy ttab() (dock, guide, tests): keep the OS state in step with it */
{const t0=ttab;ttab=function(k){const r=t0.apply(this,arguments);try{tosxBuild();tosxNativeOff();if(TOSX.home)tosxHome(false,true);const kk=GM.tt||k;if(TOSX.cur&&TOSX.cur!==kk&&TOSX.hist[TOSX.hist.length-1]!==TOSX.cur)TOSX.hist.push(TOSX.cur);tosxSwitch(kk);const sc=$('#brw .scr');if(sc)sc.dataset.app=kk}catch(e){console.error('tos',e)}return r}}
{const u0=uxTabletStatus;uxTabletStatus=function(){const r=u0.apply(this,arguments);try{tosxBuild();tosxBar();tosxNote()}catch(e){console.error('tos bar',e)}return r}}
if(typeof wbOnFrame==='function')wbOnFrame(()=>{try{if(TOSX.home)tosxWidget();tosxBar();tosxNote();tosxNativeRender(false)}catch(e){}});
if(typeof BIO!=='undefined'&&BIO.on){BIO.on('wb101:event',tosxOnEvent);BIO.on('wb101:start',()=>{TOSX.note=null;TOSX.rec=null;try{tosxNote();tosxNativeRender(true)}catch(e){}})}
/* dock icons: Lucide, same glyph as the launcher tile */
function tosxDockIcons(){for(const b of document.querySelectorAll('#ttabs button[data-tt]')){const k=b.dataset.tt;if(b.dataset.ic===k&&b.querySelector('.bio-i'))continue;b.dataset.ic=k;const old=b.querySelector('svg,.tos-art');if(old)old.remove();b.insertAdjacentHTML('afterbegin',bioIcon(TOSX_L[k]||TOSX_L.task,'tos-i'))}}
{const dk=typeof tosDock==='function'?tosDock:null;if(dk)tosDock=function(){const r=dk.apply(this,arguments);try{tosxDockIcons()}catch(e){}return r}}
tosxLoad();try{tosxBuild();tosxDockIcons()}catch(e){console.error('tos build',e)}
/* opening the tablet: first time after a load the last app (or the launcher) comes back; scroll position is restored */
{const gt=gmTablet;gmTablet=function(on){const r=gt.apply(this,arguments);try{
  if($('#app').classList.contains('tab-on')){tosxBuild();tosxDockIcons();tosxBar();
   if(!TOSX.restored){TOSX.restored=true;if(TOSX.home)tosxHome(true);else if(TOSX.last&&TOSX.last!==GM.tt&&!(TOSX.last==='wb'&&!tosxWbOn()))tosxOpen(TOSX.last,true)}
   else if(TOSX.home)tosxHomeRender();else{tosxRestoreScroll();tosxNativeRender(true)}}
  else tosxSave()}catch(e){console.error('tos open',e)}return r}}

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

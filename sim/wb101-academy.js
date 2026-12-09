/* ================= WB-101 ACADEMY (Academy specialist) =================
   Module card "Einwaage WB-101" in the Academy (pgScreen), prerequisites and locked state with the same rules and words as
   sim/progress.js (PG_PRE / PG_MODS m1 / PG_STATES), guided and exam starts through wb101Launch(mode) (sim/wb101-game.js),
   a progress record per attempt and the Leistungsübersicht (Performance Center) for WB-101.

   Source of every number: the WB-101 controller only. Per attempt the record keeps what the bus announced:
     'wb101:start' {mode,scenario,resumed}  -> opens an attempt for the simulated user who launched it
     'wb101:event' <controller event>       -> station time (e.t, virtual seconds), milestones reached, critical / rejected / alarms
     'wb101:end'   {score,...}              -> wbScore() (milestones, critical, rejected, alarms, deviations, complete, passed)
   Nothing is typed in, nothing is estimated, no wall-clock timer. The calendar date of an attempt is record metadata only.
   Trainer/Administrator starts are previews and are not recorded (same rule as pgRecord). Records are SIMULATED training data,
   local to the browser; a passed module is no operational qualification.                                                       */
const WBAC={KEY:'bio-wb101-academy-v1',d:null,pend:null,MAX:40};
const WBAC_MS={ppe:'PSA angelegt',equipment:'Vorkontrolle Waage',label:'Etikett geprüft',secondCheck:'Zweitkontrolle Etikett',tare:'Zielgebinde tariert',
 confirmWeight:'Gewicht übernommen',applyLabel:'Zielgebinde etikettiert',secondVisum:'Visum Zweitperson',review:'Batch Record abgeschlossen'};
const WBAC_MODE={guided:'Geführt',exam:'Prüfung'};
const wbacEsc=s=>typeof esc==='function'?esc(s):String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* station seconds -> m:ss (tabular); null stays a dash */
const wbacT=s=>{if(s==null||!isFinite(s))return '–';s=Math.max(0,Math.round(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const wbacDate=t=>{try{return new Date(t).toLocaleDateString('de-CH')}catch(e){return '–'}};

/* ---------- record store (simulated, per simulated user) ---------- */
function wbacLoad(){if(WBAC.d)return WBAC.d;let d=null;try{d=JSON.parse(localStorage.getItem(WBAC.KEY)||'null')}catch(e){d=null}
 if(!d||d.v!==1||!d.users||typeof d.users!=='object')d={v:1,users:{},open:null};return WBAC.d=d}
function wbacSave(){try{localStorage.setItem(WBAC.KEY,JSON.stringify(wbacLoad()))}catch(e){}}
function wbacUser(uid){const d=wbacLoad();return d.users[uid]||(d.users[uid]={seq:0,attempts:[]})}
function wbacOpen(){const d=wbacLoad(),o=d.open;if(!o||o.preview)return null;return (wbacUser(o.uid).attempts.find(a=>a.n===o.n))||null}
const wbacUid=()=>typeof PGU!=='undefined'&&PGU.uid?PGU.uid:'OP1';
const wbacPg=()=>typeof pgS==='function'?pgS():null;
function wbacIsStaff(uid){const S=wbacPg();try{return !!S&&pgIsStaff(S.users[uid])}catch(e){return false}}
/* WB-101 is the weighing slice of module m1: same general training and the same equipment instruction (Wägekabine/PSA) */
function wbacBase(S){const m=(S&&S.cfg&&S.cfg.mods||[]).find(x=>x.id==='m1')||(typeof PG_MODS!=='undefined'?PG_MODS.find(x=>x.id==='m1'):null);
 return m||{id:'m1',n:'Rundgang, Line Clearance und Einwaage',eq:'Wägekabine WB1 und Spind/PSA',pre:['gmp','safety','ppe','hyg','doc','orient']}}

/* ---------- state: PG_STATES words, rules as in pgState/pgCanStart ---------- */
function wbacState(uid){const S=wbacPg(),no=w=>({ok:false,why:w});
 if(!S||!S.users[uid])return {state:'Gesperrt',why:['Unbekannter Benutzer'],guided:no(['Unbekannter Benutzer']),exam:no(['Unbekannter Benutzer'])};
 if(pgIsStaff(S.users[uid]))return {state:'Freigeschaltet',why:[],preview:true,guided:{ok:true,why:[]},exam:{ok:true,why:[]},next:'Vorschau (wird nicht erfasst)'};
 if(pgTampered(S,uid)){const w=['Datensatz inkonsistent: bitte Trainer kontaktieren'];return {state:'Gesperrt',why:w,next:'Trainer kontaktieren',guided:no(w),exam:no(w)}}
 const r=pgRec(S,uid),base=wbacBase(S),why=[];
 for(const p of base.pre.filter(p=>!r.pre[p]))why.push('Grundausbildung nicht bestätigt: '+((PG_PRE.find(x=>x.id===p)||{n:p}).n));
 if(!r.eq[base.id])why.push('Anlagenspezifische Unterweisung nicht bestätigt: '+base.eq);
 if(why.length)return {state:'Voraussetzungen ausstehend',why,next:'Bestätigung durch einen Trainer einholen (Operatoren können sich nicht selbst freigeben)',guided:no(why),exam:no(why)};
 const A=wbacUser(uid).attempts,closed=A.filter(a=>a.status==='closed'),open=A.find(a=>a.status==='open');
 const guidedDone=closed.filter(a=>a.mode==='guided'&&a.complete),exams=closed.filter(a=>a.mode==='exam'),lastExam=exams[exams.length-1]||null;
 const passed=exams.some(a=>a.passed),failedOpen=!!lastExam&&!lastExam.passed&&!guidedDone.some(a=>a.n>lastExam.n);
 const exam=!guidedDone.length?no(['Die Prüfung setzt eine abgeschlossene geführte Übung voraus']):failedOpen?no(['Nach nicht bestandener Prüfung zuerst erneut geführt üben']):{ok:true,why:[]};
 const guided={ok:true,why:[]};
 if(open)return {state:open.mode==='exam'?'Prüfung ausstehend':'In Bearbeitung',why:[],next:'Laufende Einwaage fortsetzen oder neu starten',guided,exam,open};
 if(passed)return {state:'Bestanden',why:[],next:null,guided,exam};
 if(failedOpen)return {state:'Nicht bestanden',why:['Letzte Prüfung nicht bestanden'+(lastExam.critical?': '+lastExam.critical+' kritische Fehler':'')],next:'Geführte Übung wiederholen, danach neue Prüfung',guided,exam};
 if(guidedDone.length)return {state:'Praxistraining abgeschlossen',why:[],next:'Praktische Prüfung ablegen',guided,exam};
 if(closed.length)return {state:'In Bearbeitung',why:[],next:'Geführte Übung abschliessen',guided,exam};
 return {state:'Freigeschaltet',why:[],next:'Geführte Übung starten',guided,exam}}

/* ---------- recording from the bus ---------- */
function wbacCloseOpen(score,secs,note){const d=wbacLoad(),o=d.open,a=wbacOpen();d.open=null;if(!a){wbacSave();return null}
 const s=score||{};
 if(!a.ev&&!s.milestones){const U=wbacUser(o.uid);U.attempts=U.attempts.filter(x=>x!==a);wbacSave();return null}/* nothing happened: not an attempt */
 Object.assign(a,{status:'closed',secs:secs!=null?secs:a.t1,percent:s.percent,milestones:s.milestones!=null?s.milestones:Object.keys(a.ms).length,of:s.of!=null?s.of:WB101_MS_N(),
  critical:s.critical!=null?s.critical:a.crit,rejected:s.rejected!=null?s.rejected:a.rej,alarms:s.alarms!=null?s.alarms:a.alarm,deviations:s.deviations||0,
  found:s.found||0,missed:s.missed||0,falseFindings:s.falseFindings||0,complete:!!s.complete,passed:a.mode==='exam'?!!s.passed:null,note:note||''});
 wbacSave();try{BIO.emit('wb101:record',{uid:o.uid,n:a.n,mode:a.mode,complete:a.complete,passed:a.passed,critical:a.critical})}catch(e){}return a}
const WB101_MS_N=()=>typeof WB101_MILESTONES!=='undefined'?WB101_MILESTONES.length:Object.keys(WBAC_MS).length;
function wbacOnStart(p){p=p||{};const d=wbacLoad();
 if(p.resumed&&d.open)return;/* reload: the open attempt continues */
 if(d.open)wbacCloseOpen(null,null,'nicht beendet');/* a new session replaced an unfinished one */
 const pend=WBAC.pend||{uid:wbacUid(),mode:p.mode,extern:true};
 if(wbacIsStaff(pend.uid)){d.open={preview:true,uid:pend.uid};wbacSave();return}
 const U=wbacUser(pend.uid),n=(U.seq||0)+1;U.seq=n;
 U.attempts.push({n,run:pend.uid+'|wb101|'+n,mode:p.mode==='exam'?'exam':'guided',scenario:p.scenario||'',at:(typeof pgNow==="function"?pgNow():Date.now()),status:'open',src:pend.extern?'ausserhalb der Akademie':'Akademie',
  resumed:!!p.resumed,ev:0,t1:0,ms:{},crit:0,rej:0,alarm:0,log:[]});
 if(U.attempts.length>WBAC.MAX)U.attempts.splice(0,U.attempts.length-WBAC.MAX);
 d.open={uid:pend.uid,n};wbacSave()}
function wbacOnEvent(e){const a=wbacOpen();if(!a||!e)return;a.ev++;if(isFinite(e.t))a.t1=Math.max(a.t1,e.t);
 if(e.critical)a.crit++;if(!e.accepted&&e.actor==='operator')a.rej++;if(e.action==='sensor_alarm'&&e.outcome==='active')a.alarm++;
 if(e.accepted&&WBAC_MS[e.action]&&a.ms[e.action]==null)a.ms[e.action]=e.t;
 if(e.critical||(!e.accepted&&e.actor==='operator')||e.action==='sensor_alarm'||e.action==='fault'){a.log.push({t:e.t,action:e.action,outcome:e.outcome,critical:!!e.critical,accepted:!!e.accepted});if(a.log.length>40)a.log.shift()}
 wbacSave()}
function wbacOnEnd(p){const d=wbacLoad();if(!d.open)return;if(d.open.preview){d.open=null;wbacSave();return}
 let secs=null;try{if(typeof wbActive==='function'&&wbActive()){const sn=wbSnap();if(sn)secs=sn.seconds}}catch(e){}
 wbacCloseOpen(p&&p.score,secs,p&&p.complete===false?'abgebrochen':'')}
if(typeof BIO!=='undefined'&&BIO.on){BIO.on('wb101:start',wbacOnStart);BIO.on('wb101:event',wbacOnEvent);BIO.on('wb101:end',wbacOnEnd)}

/* ---------- launch (gating here; wb101Launch itself does not gate) ---------- */
function wbacDenied(mode,g){card({title:'Noch nicht freigeschaltet',sub:'Einwaage WB-101 · '+WBAC_MODE[mode],
 body:`<div class="wba"><p>Dieser Start ist für dich noch gesperrt. Grund:</p><ul class="wba-why">${(g.why||[]).map(w=>`<li>${wbacEsc(w)}</li>`).join('')}</ul></div>`,
 btns:[{l:'Zurück zur Akademie',fn:()=>setTimeout(()=>pgScreen(),30)},{l:'Schliessen',c:'big'}]})}
function wbacGo(mode){const uid=wbacUid(),st=wbacState(uid),g=mode==='exam'?st.exam:st.guided;
 if(!g.ok){wbacDenied(mode,g);return false}
 if(typeof W3!=='undefined'&&!W3.ok){toast(typeof webglHelp==='function'?webglHelp():'3D nicht verfügbar');return false}
 if(typeof wb101Launch!=='function'){toast('Einwaage WB-101 ist in diesem Build nicht verfügbar.');return false}
 WBAC.pend={uid,mode};let ok=false;try{if(typeof closeCard==='function'&&!$('#card').hidden)closeCard();ok=!!wb101Launch(mode)}catch(e){console.error('wb101 launch',e)}finally{WBAC.pend=null}
 if(!ok)toast('Die Einwaage konnte nicht gestartet werden.');return ok}
/* exam: the briefing from the training content first, then one explicit start */
function wbacStart(mode){const st=wbacState(wbacUid()),g=mode==='exam'?st.exam:st.guided;if(!g.ok){wbacDenied(mode,g);return false}
 if(mode!=='exam')return wbacGo('guided');
 const ex=typeof WBTXT!=='undefined'&&WBTXT.exam||{title:'Prüfung Einwaage WB-101',briefing:[],start:'Prüfung starten'};
 card({title:ex.title,sub:st.preview?'Trainer-Vorschau · wird nicht erfasst':'Praktische Prüfung · ein Durchgang',
  body:`<div class="wba"><span class="wba-badge">Prüfung</span><ul class="wba-brief">${ex.briefing.map(b=>`<li>${wbacEsc(b)}</li>`).join('')}</ul></div>`,
  btns:[{l:'Zurück',fn:()=>setTimeout(()=>pgScreen(),30)},{l:ex.start,c:'big pri',fn:()=>setTimeout(()=>wbacGo('exam'),30)}]});return true}

/* ---------- Academy card ---------- */
const WBAC_PIC='<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 56V12h48v44"/><path d="M8 12l6-5h36l6 5"/><path d="M14 18h36"/><path d="M12 40h40"/><path d="M16 40v16M48 40v16"/><rect x="20" y="31" width="18" height="9" rx="1.5"/><path d="M23 31v-3h12v3"/><rect x="41" y="33" width="7" height="7" rx="1"/><path d="M42.5 36.5h4"/></svg>';
function wbacSteps(uid,st){const A=wbacUser(uid).attempts.filter(a=>a.status==='closed'),g=A.some(a=>a.mode==='guided'&&a.complete),p=A.some(a=>a.mode==='exam'&&a.passed);
 const S=[['Geführt',g],['Prüfung',p]],cur=S.findIndex(s=>!s[1]),locked=['Gesperrt','Voraussetzungen ausstehend'].includes(st.state);
 return `<ol class="pg3-steps">${S.map((s,i)=>`<li class="${s[1]?'done':!locked&&i===cur?'now':''}"><i>${s[1]?'✓':i+1}</i><span>${s[0]}</span></li>`).join('')}</ol>`}
function wbacArticle(){const uid=wbacUid(),st=wbacState(uid),M=typeof WBTXT!=='undefined'&&WBTXT.module||{title:'Einwaage WB-101',goal:'',duration:'',objectives:[]};
 const locked=['Gesperrt','Voraussetzungen ausstehend'].includes(st.state),A=wbacUser(uid).attempts.filter(a=>a.status==='closed'),last=A[A.length-1];
 const chip=typeof pgChip==='function'?pgChip(st.state):`<span class="pg-chip">${wbacEsc(st.state)}</span>`;
 const btn=(k,l,g,cl)=>`<button class="pg3-b ${cl||''}" data-wba="${k}" ${g&&!g.ok?'disabled':''} title="${wbacEsc(g&&!g.ok?g.why.join(' · '):'')}">${l}</button>`;
 const sum=st.preview?'Trainer-Vorschau: Läufe werden nicht erfasst.':A.length?`${A.length} ${A.length===1?'Versuch':'Versuche'} · letzter: ${WBAC_MODE[last.mode]}, ${last.milestones}/${last.of} Meilensteine, ${last.critical} kritisch`:'Noch kein Versuch.';
 return `<article data-module="wb101" class="pg3-mod wba-mod ${locked?'lock':''} ${st.state==='Bestanden'?'passed':''}"><div class="pg3-pic">${WBAC_PIC}<i>WB</i>${locked?'<em class="pg3-lockic" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></em>':''}</div>
  <div class="pg3-body"><header><b>${wbacEsc(M.title)}</b>${chip}</header><small class="pg3-eq">Wägestation WB-101 · Waage WI-101 · ${wbacEsc(M.duration||'')}</small><p class="pg3-goal">${wbacEsc(M.goal)}</p>
  ${M.objectives&&M.objectives.length?`<details class="wba-obj"><summary>Lernziele (${M.objectives.length})</summary><ul>${M.objectives.map(o=>`<li>${wbacEsc(o)}</li>`).join('')}</ul></details>`:''}
  ${wbacSteps(uid,st)}${locked&&st.why.length?`<p class="pg3-why">${wbacEsc(st.why[0])}${st.why.length>1?' (+'+(st.why.length-1)+')':''}</p>`:''}<p class="wba-sum">${wbacEsc(sum)}</p>
  <div class="pg3-act">${btn('guided',st.open&&st.open.mode==='guided'?'Geführt neu starten':'Geführt',st.guided)}${btn('exam','Prüfung',st.exam,'exam')}${btn('pc','Leistungsübersicht',null,'sec')}</div></div></article>`}
function wbacInject(){const c=$('#card');if(!c||c.hidden||!$('#card #pg-user')||$('#card [data-module="wb101"]'))return;
 wbacCss();const path=$('#card .pg3-path'),tmp=document.createElement('div');tmp.innerHTML=wbacArticle();const art=tmp.firstElementChild;
 if(path)path.insertBefore(art,path.firstChild);
 else{const at=$('#card .pg-tabs');if(!at)return;const wrap=document.createElement('section');wrap.className='wba-staff';wrap.innerHTML='<h4>Einwaage WB-101 · Trainer-Vorschau</h4>';wrap.appendChild(art);at.parentNode.insertBefore(wrap,at.nextSibling)}
 art.querySelectorAll('[data-wba]').forEach(b=>b.onclick=()=>{const k=b.dataset.wba;if(k==='pc')wbacPC();else wbacStart(k)})}
if(typeof pgScreen==='function'){const ps0=pgScreen;pgScreen=function(){const r=ps0.apply(this,arguments);try{wbacInject()}catch(e){console.error('wb101 academy',e)}return r}}

/* ---------- Leistungsübersicht (Performance Center): event-derived, per attempt ---------- */
function wbacResult(a){if(a.status==='open')return ['Läuft','run'];if(!a.complete)return [a.note==='nicht beendet'?'Nicht beendet':'Abgebrochen','inc'];
 if(a.mode==='exam')return a.passed?['Bestanden','ok']:['Nicht bestanden','ko'];return a.critical?['Abgeschlossen, '+a.critical+' kritisch','warn']:['Abgeschlossen','ok']}
const wbacOutcome=c=>{const o=typeof WBTXT!=='undefined'&&WBTXT.outcome&&WBTXT.outcome[c];return typeof o==='string'?o:c};
function wbacRow(a){const [rl,rc]=wbacResult(a),ms=WB101_MS_N(),open=a.status==='open';
 const num=(v,warn)=>`<td class="wba-n ${warn&&v>0?'wba-hot':''}">${open?'–':v}</td>`;
 const tl=Object.keys(WBAC_MS).map(k=>`<li class="${a.ms[k]!=null?'done':''}"><span>${wbacEsc(WBAC_MS[k])}</span><b>${a.ms[k]!=null?wbacT(a.ms[k]):'–'}</b></li>`).join('');
 const ex=(a.log||[]).map(l=>`<li class="${l.critical?'crit':''}"><b>${wbacT(l.t)}</b><span>${l.critical?'Kritisch · ':l.action==='sensor_alarm'?'Alarm · ':l.action==='fault'?'Störung · ':'Abgelehnt · '}${wbacEsc(wbacOutcome(l.outcome))}</span></li>`).join('');
 return `<tr><td class="wba-n">${a.n}</td><td>${WBAC_MODE[a.mode]||a.mode}<small>${wbacDate(a.at)}${a.src!=='Akademie'?' · '+wbacEsc(a.src):''}</small></td><td class="wba-n">${open?'–':wbacT(a.secs)}</td>
  <td class="wba-n">${open?Object.keys(a.ms).length:a.milestones}/${open?ms:a.of}</td>${num(open?a.crit:a.critical,1)}${num(open?a.rej:a.rejected)}${num(open?a.alarm:a.alarms)}${num(a.deviations||0)}<td><span class="wba-res ${rc}">${rl}</span></td></tr>
  <tr class="wba-det"><td></td><td colspan="8"><details><summary>Ablauf in Stationszeit</summary><div class="wba-det-g"><ol class="wba-tl">${tl}</ol>${ex?`<ol class="wba-ex">${ex}</ol>`:'<p class="wba-mute">Keine abgelehnten Eingaben, Alarme oder kritischen Fehler.</p>'}</div></details></td></tr>`}
function wbacPC(){wbacCss();const uid=wbacUid(),S=wbacPg(),u=S&&S.users[uid],st=wbacState(uid),A=wbacUser(uid).attempts.slice().reverse(),C=A.filter(a=>a.status==='closed');
 const exams=C.filter(a=>a.mode==='exam'),tiles=[['Versuche',C.length],['Geführt abgeschlossen',C.filter(a=>a.mode==='guided'&&a.complete).length],['Prüfungen bestanden',exams.filter(a=>a.passed).length+' / '+exams.length],['Kritische Fehler (gesamt)',C.reduce((s,a)=>s+(a.critical||0),0)]];
 const body=`<div class="wba wba-pc"><div class="wba-head"><div><small>Modul</small><b>Einwaage WB-101</b></div><div><small>Benutzer (simuliert)</small><b>${wbacEsc(u?u.name:uid)}</b></div><div><small>Status</small>${typeof pgChip==='function'?pgChip(st.state):wbacEsc(st.state)}</div></div>
  <div class="wba-tiles">${tiles.map(t=>`<div><b>${t[1]}</b><small>${t[0]}</small></div>`).join('')}</div>
  ${A.length?`<table class="wba-tab"><thead><tr><th>Nr.</th><th>Modus</th><th>Dauer</th><th>Meilensteine</th><th>Kritisch</th><th>Abgelehnt</th><th>Alarme</th><th>Abweichungen</th><th>Ergebnis</th></tr></thead><tbody>${A.map(wbacRow).join('')}</tbody></table>`
   :`<p class="wba-mute">${st.preview?'Trainer-Vorschau: Läufe von Trainern und Administratoren werden nicht erfasst.':'Noch kein Versuch. Starte die geführte Übung in der Akademie.'}</p>`}
  <p class="wba-note">Alle Zahlen stammen aus dem Ereignisprotokoll der Waagensteuerung WB-101: Dauer in Stationszeit (virtuelle Sekunden, ohne Pause), Meilensteine, kritische Fehler, abgelehnte Eingaben, Alarme und Abweichungen aus der Auswertung der Steuerung. Simulierte Trainingsdaten, lokal im Browser; keine betriebliche Qualifikation.</p></div>`;
 card({title:'Leistungsübersicht',sub:'Einwaage WB-101 · pro Versuch',wide:true,body,btns:[{l:'Zurück zur Akademie',fn:()=>setTimeout(()=>pgScreen(),30)},{l:'Schliessen',c:'big'}]})}

/* ---------- styling (ART_DIRECTION: white panels, enamel blue accent, tabular numbers, no yellow outside safety) ---------- */
function wbacCss(){if(document.getElementById('wba-css'))return;const s=document.createElement('style');s.id='wba-css';s.textContent=`
.wba-mod .pg3-pic{background:#e9edf0}.wba-mod .pg3-pic>i{background:#1e4fa0;color:#fff}
.wba-mod .pg3-b:not(.sec):not(.exam):not(:disabled){background:#1e4fa0;color:#fff;border-color:#1e4fa0}
.wba-obj{margin:4px 0 6px;font-size:12.5px}.wba-obj summary{cursor:pointer;font-weight:600}.wba-obj ul{margin:6px 0 0 18px;padding:0}.wba-obj li{margin:2px 0}
.wba-sum{margin:4px 0 0;font-size:12px;opacity:.85;font-variant-numeric:tabular-nums}
.wba-staff{margin:12px 0}.wba-staff h4{margin:0 0 8px}
.wba{font-family:Archivo,"Inter","Segoe UI",system-ui,sans-serif;color:#161a1e}
.wba-why{margin:6px 0 0 18px}.wba-brief{margin:10px 0 0 18px;line-height:1.5}
.wba-badge{display:inline-block;padding:3px 10px;border-radius:6px;background:#1b2026;color:#fff;font:700 12px Archivo,system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase}
.wba-pc{background:#e6eaee;border-radius:12px;padding:16px;display:grid;gap:12px}
.wba-head{display:flex;gap:24px;flex-wrap:wrap;background:#fff;border:1px solid #dde2e6;border-radius:8px;padding:12px 16px}
.wba-head small,.wba-tiles small{display:block;color:#5b6670;font-size:11.5px;font-weight:600}.wba-head b{font-size:15px}
.wba-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.wba-tiles>div{background:#fff;border:1px solid #dde2e6;border-radius:8px;padding:10px 14px}
.wba-tiles b{display:block;font-size:22px;font-variant-numeric:tabular-nums;color:#161a1e}
.wba-tab{width:100%;border-collapse:collapse;background:#fff;border:1px solid #dde2e6;border-radius:8px;font-size:13px}
.wba-tab th{text-align:left;font-size:11.5px;color:#5b6670;font-weight:600;padding:8px 10px;border-bottom:1px solid #dde2e6}
.wba-tab td{padding:8px 10px;border-top:1px solid #eef1f3;vertical-align:top}.wba-tab td small{display:block;color:#5b6670;font-size:11.5px}
.wba-n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.wba-hot{color:#c4372b;font-weight:700}
.wba-res{display:inline-block;padding:2px 8px;border-radius:6px;font-weight:600;font-size:12px;border:1px solid currentColor}
.wba-res.ok{color:#1f8a4c}.wba-res.ko{color:#c4372b}.wba-res.warn{color:#9a5f00}.wba-res.inc,.wba-res.run{color:#5b6670}
.wba-det td{border-top:0;padding-top:0}.wba-det summary{cursor:pointer;color:#1e4fa0;font-weight:600;font-size:12.5px}
.wba-det-g{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:6px}
.wba-tl,.wba-ex{list-style:none;margin:0;padding:0;font-size:12.5px}
.wba-tl li,.wba-ex li{display:flex;justify-content:space-between;gap:12px;padding:3px 0;border-bottom:1px dashed #dde2e6;color:#5b6670}
.wba-tl li.done{color:#161a1e}.wba-tl b,.wba-ex b{font-variant-numeric:tabular-nums}.wba-ex li{justify-content:flex-start}.wba-ex li.crit{color:#c4372b}
.wba-mute{color:#5b6670}.wba-note{margin:0;color:#5b6670;font-size:11.5px}
@media (max-width:900px){.wba-tiles{grid-template-columns:repeat(2,1fr)}.wba-det-g{grid-template-columns:1fr}}`;document.head.appendChild(s)}
window.WBACDBG={WBAC,wbacState,wbacStart,wbacPC,wbacLoad};

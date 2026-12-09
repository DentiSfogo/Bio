/* ================= ACADEMY: ROLLEN, TRAININGSÜBERSICHT, FREISCHALTUNG =================
   Oberfläche zum Fortschrittsmodell in sim/progress.js. Alle Benutzer und Datensätze sind SIMULIERT
   (Prototyp ohne echte Anmeldung); ein bestandenes digitales Modul ist KEINE betriebliche Freigabe.
   Jeder Spielstart läuft durch gmStart: dort wird geprüft, Ergebnisse werden über trReport erfasst. */
const PGU={S:null,uid:'DEMO',k:'bio-user-v1',demo:false};
const PGPIN={TR1:'2026',AD1:'2026'};                 /* nur gegen Versehen im Prototyp, keine Sicherheit */
{try{PGU.S=pgLoad(localStorage);const u=localStorage.getItem(PGU.k);if(u&&PGU.S.users[u])PGU.uid=u}catch(e){PGU.S=pgFresh()}}
const pgS=()=>PGU.S,pgMe=()=>pgS().users[PGU.uid],pgStaff=()=>pgIsStaff(pgMe());
function pgPersist(){try{pgSave(localStorage,pgS())}catch(e){}}
const pgDate=t=>new Date(t).toLocaleDateString('de-CH');
const pgChip=s=>`<span class="pg-chip s${PG_STATES.indexOf(s)}">${esc(s)}</span>`;
const pgDisc=()=>`<p class="pg-disc">Simulierte Benutzer und Trainingsdaten (Prototyp, lokal im Browser). Keine echte Anmeldung, keine Anbindung an ein Lernmanagementsystem und keine betriebliche Qualifikation oder Arbeitsfreigabe.</p>`;

/* ---------- Start prüfen / Läufe erfassen ---------- */
{const gs0=gmStart;gmStart=function(mid,lvl,name){const S=pgS(),c=pgCanStart(S,PGU.uid,mid,lvl);
  if(!c.ok){pgDenied(mid,lvl,c);return false}
  const r=gs0(mid,lvl,PGU.uid);if(r===false)return false;
  GM.pg={uid:PGU.uid,mid,lvl,run:PGU.uid+'|'+mid+'|'+lvl+'|'+Date.now(),preview:!!c.preview||pgIsStaff(pgMe()),demo:!!PGU.demo};PGU.demo=false;GM.pgDone=false;
  if(lvl===2&&!GM.pg.preview){pgExamOpen(S,PGU.uid,mid);pgPersist()}
  return r};
 const pgNote=g=>{if(!g||g.preview||!g.res)return '';const r=g.res;return `<div class="note ${g.lvl===2?(r.pass?'g':'k'):'i'}"><b>${g.lvl===2?(r.pass?'Praktische Prüfung bestanden (simuliert)':'Praktische Prüfung nicht bestanden'):g.lvl===1?'Selbstständige Übung':'Geführte Übung'}</b><p>Modulstatus: ${esc(r.state)}${r.note?' · '+esc(r.note):''}. Dies ist ein simulierter Trainingsnachweis und keine betriebliche Qualifikation.</p></div>`};
 const tr0=trReport;trReport=function(e){const base=tr0(e),g=GM.pg;if(!g)return base;if(GM.pgDone)return base+pgNote(g);GM.pgDone=true;
  if(g.preview)return base+`<div class="note i"><b>Trainer-Vorschau</b><p>Dieser Lauf wurde nicht als Operator-Ergebnis gespeichert.</p></div>`;
  const S=pgS(),pass=g.lvl===2&&trAssess(e)&&!(F.stats&&F.stats.hints),note=!e.complete?'abgebrochen oder unvollständig':e.safety?'Sicherheitsverstoss':e.faked?'Eintrag ohne Kontrolle':e.missed?'Pflichtkontrolle nicht gesehen':e.gdp?'GDP-Mangel':e.open?'Abweichung offen':e.badDeviation?'Abweichung unvollständig':'';
  const r=pgRecord(S,g.uid,g.mid,g.lvl,g.run,{complete:e.complete,pass,note});pgPersist();const mod=S.cfg.mods.find(m=>m.mission===g.mid);g.res={ok:r.ok,pass,note,state:mod?pgState(S,g.uid,mod.id).state:'–'};return base+pgNote(g)};
 /* «Spielen» führt zum nächsten freigeschalteten Modul des Operators */
 const gn0=gtaNext;gtaNext=function(){const S=pgS();if(pgStaff())return gn0();for(const m of S.cfg.mods){const st=pgState(S,PGU.uid,m.id).state;if(st!=='Bestanden'&&pgCanStart(S,PGU.uid,m.mission,0).ok)return m.mission}return gn0()}}
function pgDenied(mid,lvl,c){const m=pgS().cfg.mods.find(x=>x.mission===mid);card({title:'Noch nicht freigeschaltet',sub:m?m.n:'Gesamte Anlage',body:`<p>Dieses Modul ist für dich noch gesperrt. Grund:</p><ul class="pg-why">${(c.why||[]).map(w=>`<li>${esc(w)}</li>`).join('')}</ul><p><b>Nächster Schritt:</b> ${esc(c.next||'Training öffnen')}</p>`,btns:[{l:'Mein Training öffnen',c:'big acc',fn:()=>{setTimeout(pgScreen,30)}},{l:'Schliessen'}]})}

/* ---------- Übersicht ---------- */
function pgScreen(tab){const S=pgS(),me=pgMe();tab=tab||(pgStaff()?'ops':'me');
 const head=`<div class="pg-top"><label>Benutzer (simuliert) <select id="pg-user">${Object.values(S.users).map(u=>`<option value="${u.id}" ${u.id===PGU.uid?'selected':''}>${esc(u.name)} · ${PG_ROLES[u.role]}</option>`).join('')}</select></label><span class="pg-role">${PG_ROLES[me.role]}</span></div>`;
 let body='';
 if(me.role==='operator')body=pgOperator(S,me);else body=`<div class="pg-tabs"><button data-pt="ops" class="${tab==='ops'?'on':''}">Operatoren</button><button data-pt="play" class="${tab==='play'?'on':''}">Inhalte und Vorschau</button>${me.role==='admin'?`<button data-pt="cfg" class="${tab==='cfg'?'on':''}">Lehrplan</button><button data-pt="log" class="${tab==='log'?'on':''}">Protokoll</button>`:''}</div>`+(tab==='play'?pgPlay():tab==='cfg'&&me.role==='admin'?pgCfg(S):tab==='log'&&me.role==='admin'?pgLogView(S):pgOps(S,me));
 card({title:'Training',sub:'Dein Weg von der Grundausbildung zur Anlage',wide:true,body:head+(W3.ok?'':`<p class="gt-warn" role="status">${esc(webglHelp())}</p>`)+body+pgDisc(),btns:[{l:'Schliessen',c:'big'}],after:()=>pgBind(tab)})}
function pgOperator(S,me){const r=pgRec(S,me.id),f=pgFacility(S,me.id);
 const gen=`<section class="pg-sec"><h4>1 · Allgemeine Grundausbildung <small>extern absolviert, durch einen Trainer bestätigt</small></h4><div class="pg-pre">${PG_PRE.map(p=>`<span class="${r.pre[p.id]?'ok':''}">${r.pre[p.id]?'✓':'○'} ${esc(p.n)}</span>`).join('')}</div>${PG_PRE.some(p=>!r.pre[p.id])?'<p class="pg-hint">Fehlende Bestätigungen kann nur ein Trainer erfassen. Du kannst dich nicht selbst freigeben.</p>':''}</section>`;
 const mods=S.cfg.mods.filter(m=>!me.assigned||me.assigned.includes(m.id)).map((m,i)=>{const st=pgState(S,me.id,m.id),c0=pgCanStart(S,me.id,m.mission,0),c1=pgCanStart(S,me.id,m.mission,1),c2=pgCanStart(S,me.id,m.mission,2),mm=r.mod[m.id]||{},locked=['Gesperrt','Voraussetzungen ausstehend'].includes(st.state);
  const b=(lv,c,l,cl)=>`<button class="b ${cl||''}" data-pgs="${m.mission}|${lv}" ${c.ok?'':'disabled'} title="${esc(c.ok?'':(c.why||[]).join(' · '))}">${l}</button>`;
  return `<article class="pg-mod ${locked?'pg-lock':''}"><header><i>${String(i+1).padStart(2,'0')}</i><div><b>${esc(m.n)}</b><small>${esc(m.eq)}</small></div>${pgChip(st.state)}</header><p class="pg-goal"><b>Lernziel:</b> ${esc(m.goal)}</p>
  ${st.why.length?`<ul class="pg-why">${st.why.map(w=>`<li>${esc(w)}</li>`).join('')}</ul>`:''}${st.next?`<p class="pg-next"><b>Nächster Schritt:</b> ${esc(st.next)}</p>`:''}
  <div class="pg-steps"><span class="${mm.guided?'ok':''}">Geführte Übung</span><span class="${mm.indep?'ok':''}">Selbstständige Übung</span><span class="${mm.passedAt?'ok':mm.lastExam&&!mm.lastExam.pass?'ko':''}">Praktische Prüfung</span></div>
  <div class="pg-act">${b('0|demo',c0,'Alex führt vor, dann Geführte Übung','pg-pri')}${b(0,c0,'Geführte Übung')}${b(1,c1,'Selbstständige Übung')}${b(2,c2,'Praktische Prüfung','pg-ko')}</div></article>`}).join('');
 const fac=`<section class="pg-sec"><h4>3 · Gesamte Anlage <small>${f.ok?'freigeschaltet':'wird nach allen bestandenen Pflichtmodulen freigeschaltet'}</small></h4>${f.ok?`<div class="pg-act"><button class="b pg-pri" data-pgs="full|0">Geführte Produktion</button><button class="b" data-pgs="full|1">Selbstständige Produktion</button><button class="b" disabled title="In Vorbereitung">Abweichungstraining (in Vorbereitung)</button><button class="b pg-ko" data-pgs="full|2">Abschlussprüfung</button></div>`:`<ul class="pg-why">${f.why.map(w=>`<li>${esc(w)}</li>`).join('')}</ul>`}</section>`;
 return gen+`<section class="pg-sec"><h4>2 · Praxismodule <small>Anlagen, die in BIO dargestellt sind</small></h4>${mods}</section>`+fac}
function pgOps(S,me){const ops=Object.values(S.users).filter(u=>u.role==='operator');
 return ops.map(u=>{const r=pgRec(S,u.id);return `<article class="pg-mod"><header><div><b>${esc(u.name)}</b><small>Kürzel ${esc(u.id)}${pgTampered(S,u.id)?' · Datensatz inkonsistent':''}</small></div></header>
  <p class="pg-lbl">Grundausbildung bestätigen</p><div class="pg-pre">${PG_PRE.map(p=>r.pre[p.id]?`<span class="ok">✓ ${esc(p.n)}<small>${esc(r.pre[p.id].by)} ${pgDate(r.pre[p.id].at)}</small></span>`:`<button data-pgc="pre|${u.id}|${p.id}">${esc(p.n)} bestätigen</button>`).join('')}</div>
  <p class="pg-lbl">Anlagenspezifische Unterweisung bestätigen</p><div class="pg-pre">${S.cfg.mods.map(m=>r.eq[m.id]?`<span class="ok">✓ ${esc(m.eq)}<small>${esc(r.eq[m.id].by)} ${pgDate(r.eq[m.id].at)}</small></span>`:`<button data-pgc="eq|${u.id}|${m.id}">${esc(m.n.split(' (')[0])} bestätigen</button>`).join('')}</div>
  <p class="pg-lbl">Stand</p><table class="pg-tab"><tbody>${S.cfg.mods.map(m=>{const st=pgState(S,u.id,m.id),mm=r.mod[m.id]||{};return `<tr><td>${esc(m.n)}</td><td>${pgChip(st.state)}</td><td>${(mm.exams||[]).map(x=>x.pass?'✓':'✗').join(' ')||'–'}</td></tr>`}).join('')}</tbody></table></article>`}).join('')}
function pgPlay(){const S=pgS();return `<p class="pg-hint">Trainer und Administratoren haben direkten Zugriff. Diese Läufe sind Vorschau: Sicherheitsverriegelungen und Prozessverhalten bleiben unverändert, es werden keine Operator-Ergebnisse erzeugt.</p>`+S.cfg.mods.map(m=>`<article class="pg-mod"><header><div><b>${esc(m.n)}</b><small>${esc(m.eq)}</small></div></header><div class="pg-act"><button class="b pg-pri" data-pgs="${m.mission}|0|demo">Vorführung durch Alex</button><button class="b" data-pgs="${m.mission}|0">Geführt</button><button class="b" data-pgs="${m.mission}|1">Selbstständig</button><button class="b pg-ko" data-pgs="${m.mission}|2">Prüfung ansehen</button></div></article>`).join('')+`<article class="pg-mod"><header><div><b>Gesamte Anlage</b></div></header><div class="pg-act"><button class="b pg-pri" data-pgs="full|0">Geführte Produktion</button><button class="b" data-pgs="full|1">Selbstständige Produktion</button><button class="b pg-ko" data-pgs="full|2">Abschlussprüfung ansehen</button></div></article>`}
function pgCfg(S){return `<p class="pg-hint">Lehrplan-Beispiel, nicht standortspezifisch. Änderungen werden protokolliert.</p><table class="pg-tab"><thead><tr><th>Modul</th><th>Pflicht</th><th>Voraussetzung (Module)</th></tr></thead><tbody>${S.cfg.mods.map(m=>`<tr><td>${esc(m.n)}</td><td><input type="checkbox" data-pgreq="${m.id}" ${m.req?'checked':''}></td><td>${S.cfg.mods.filter(x=>x.id!==m.id).map(x=>`<label><input type="checkbox" data-pgaft="${m.id}|${x.id}" ${m.after.includes(x.id)?'checked':''}> ${x.id}</label>`).join(' ')}</td></tr>`).join('')}</tbody></table>
 <p class="pg-lbl">Benutzer anlegen</p><div class="pg-pre"><input id="pg-nid" placeholder="Kürzel" maxlength="8" size="8"><select id="pg-nrole"><option value="operator">Operator</option><option value="instructor">Trainer</option><option value="admin">Administrator</option></select><button id="pg-nadd">Anlegen</button></div>`}
function pgLogView(S){return `<table class="pg-tab"><thead><tr><th>Zeit</th><th>Von</th><th>Aktion</th><th>Ziel</th><th>Detail</th></tr></thead><tbody>${S.audit.slice(-60).reverse().map(a=>`<tr><td>${new Date(a.t).toLocaleString('de-CH')}</td><td>${esc(a.by)}</td><td>${esc(a.act)}</td><td>${esc(a.target)}</td><td>${esc(a.det)}</td></tr>`).join('')||'<tr><td colspan=5>Noch keine Einträge</td></tr>'}</tbody></table>`}
function pgBind(tab){const S=pgS(),again=t=>setTimeout(()=>pgScreen(t||tab),20);
 $('#pg-user').onchange=e=>{const id=e.target.value,u=S.users[id];if(pgIsStaff(u)){const p=prompt('Zugangscode für '+u.name+' (Prototyp-Schutz, keine echte Authentifizierung):');if(p!==PGPIN[id]){toast('Zugangscode falsch');again();return}}PGU.uid=id;try{localStorage.setItem(PGU.k,id)}catch(x){}again(pgIsStaff(u)?'ops':'me')};
 $$('#card [data-pt]').forEach(b=>b.onclick=()=>again(b.dataset.pt));
 $$('#card [data-pgc]').forEach(b=>b.onclick=()=>{const [k,u,id]=b.dataset.pgc.split('|'),r=pgConfirm(S,PGU.uid,u,k,id);if(!r.ok)toast(r.err);pgPersist();again()});
 $$('#card [data-pgs]').forEach(b=>{
   if(!W3.ok){b.disabled=true;return}
   b.onclick=()=>{
     const [mid,lv,dm]=b.dataset.pgs.split('|');
     closeCard();
     PGU.demo=dm==='demo';
     try{gtaStart(mid,+lv)}finally{PGU.demo=false}
   };
 });
 $$('#card [data-pgreq]').forEach(b=>b.onchange=()=>{const r=pgSetCfg(S,PGU.uid,b.dataset.pgreq,{req:b.checked});if(!r.ok)toast(r.err);pgPersist();again()});
 $$('#card [data-pgaft]').forEach(b=>b.onchange=()=>{const [m,a]=b.dataset.pgaft.split('|'),mod=pgMod(S,m),next=b.checked?[...mod.after,a]:mod.after.filter(x=>x!==a),r=pgSetCfg(S,PGU.uid,m,{after:next});if(!r.ok)toast(r.err);pgPersist();again()});
 if($('#pg-nadd'))$('#pg-nadd').onclick=()=>{const r=pgAddUser(S,PGU.uid,$('#pg-nid').value,$('#pg-nrole').value,'');if(!r.ok)toast(r.err);pgPersist();again()}}

/* ---------- Titelbildschirm: Benutzer und Training ---------- */
function pgTitle(){const m=$('#modal'),act=m.querySelector('.gt-act');if(!act||m.querySelector('#pg-bar'))return;const me=pgMe();
 const bar=document.createElement('div');bar.id='pg-bar';bar.innerHTML=`<button id="pg-open" class="b"><b>Mein Training</b><small>${esc(me.name)} · ${PG_ROLES[me.role]}</small></button>`;act.insertBefore(bar,act.querySelector('.gt-links'));
 $('#pg-open').onclick=event=>{
   event.currentTarget.focus({preventScroll:true});
   pgScreen();
 }}
new MutationObserver(()=>{try{pgTitle()}catch(e){}}).observe($('#modal'),{childList:true});
window.PGDBG={PGU,pgScreen};

/* ================= ACADEMY V3: Lernreise mit Alex (Darstellung; Logik unverändert) =================
   Gleiche Zustände, Freischaltregeln und data-pgs-Starts wie pgOperator; nur die Präsentation ist neu.
   Bilder: Produkt-Renderings von Graphics (bio-team-handoff/graphics-academy, Tripo, kommerzielle Nutzung, assets/LICENSE.md). */
/* PG3_IMG (embedded photo key visual) removed with F07; key visuals are line art (PG3_SVG) */
const PG3_SVG={
 m1:'<path d="M8 56V12h48v44"/><path d="M8 12l6-5h36l6 5"/><path d="M14 18h36M12 40h40M16 40v16M48 40v16"/><rect x="20" y="31" width="18" height="9" rx="1.5"/><path d="M23 31v-3h12v3"/><rect x="41" y="33" width="7" height="7" rx="1"/>',
 m2:'<path d="M22 14h20v6l6 6v20a8 8 0 0 1-8 8H24a8 8 0 0 1-8-8V26l6-6z"/><path d="M32 8v6M16 34h32M26 40h12"/><circle cx="50" cy="12" r="4"/><path d="M46 12h-6"/>',
 m3:'<rect x="14" y="22" width="36" height="26" rx="4"/><circle cx="32" cy="35" r="9"/><path d="M32 26v18M23 35h18M20 48v6M44 48v6M24 22v-8h16v8"/>',
 m4:'<path d="M20 10h24v6H20zM22 16v28l10 10 10-10V16"/><path d="M27 20v20M32 20v24M37 20v20"/>',
 m5:'<rect x="12" y="14" width="40" height="30" rx="3"/><path d="M12 24h40M20 32h24M24 44l-4 10M40 44l4 10M18 54h28"/>',
 full:'<path d="M8 50V28l12 8V28l12 8V28l12 8V16h12v34z"/><path d="M48 16V8h4v8"/>'};
const PG3_PRE_I={gmp:'GMP',safety:'SIC',ppe:'PSA',hyg:'HYG',doc:'DOK',dev:'ABW',orient:'ORT'};
/* F07 (M0 review): line art only; photo-style key visuals (ASSET.bio_academy_*, PG3_IMG) are no longer shown (ART_DIRECTION: no stock photos) */
function pg3Pic(mid){return `<svg viewBox="0 0 64 64" aria-hidden="true">${PG3_SVG[mid]||PG3_SVG.full}</svg>`}
function pg3Steps(mm,mid,locked){const S=[...(mid==='m1'?[['Lektion',!!mm.lessonAt]]:[]),['Geführt',!!mm.guided],['Selbständig',!!mm.indep],['Prüfung',!!mm.passedAt]];
 const cur=S.findIndex(s=>!s[1]);return `<ol class="pg3-steps">${S.map((s,i)=>`<li class="${s[1]?'done':!locked&&i===cur?'now':''}"><i>${s[1]?'✓':i+1}</i><span>${s[0]}</span></li>`).join('')}</ol>`}
pgOperator=function(S,me){const r=pgRec(S,me.id),f=pgFacility(S,me.id),mods=S.cfg.mods.filter(m=>!me.assigned||me.assigned.includes(m.id));
 const preOk=PG_PRE.filter(p=>r.pre[p.id]).length;
 const nextM=mods.find(m=>{const st=pgState(S,me.id,m.id).state;return st!=='Bestanden'})||null,nst=nextM?pgState(S,me.id,nextM.id):null;
 const b=(m,lv,l,cl,lab)=>{const c=pgCanStart(S,me.id,m.mission,typeof lv==='number'?lv:0);return `<button class="pg3-b ${cl||''}" data-pgs="${m.mission}|${lv}" ${c.ok?'':'disabled'} title="${esc(c.ok?'':(c.why||[]).join(' · '))}">${l}${lab?`<small>${lab}</small>`:''}</button>`};
 const say=!nextM?'Alle Pflichtmodule bestanden. Die gesamte Anlage wartet auf dich.':nst.state==='Gesperrt'||nst.state==='Voraussetzungen ausstehend'?'Bevor wir anfangen, braucht es noch eine Bestätigung durch eine Trainerin oder einen Trainer.':nextM.mission==='m1'&&!(typeof L1!=='undefined'&&L1.done)?'Erster Tag? Zwei Minuten Lektion, dann zeige ich dir alles vor Ort.':'Weiter geht es mit «'+nextM.n+'». '+(nst.next||'');
 const hero=`<section class="pg3-hero"><img class="pg3-av" src="${typeof ALEX_AV!=='undefined'?ALEX_AV:''}" alt="${typeof ALEX_ALT!=='undefined'?ALEX_ALT:'Alex'}">
  <div class="pg3-say"><small>Alex · deine Ausbilderin</small><p>${esc(say)}</p><div class="pg3-cta">${nextM&&nextM.mission==='m1'&&typeof l1Open==='function'?`<button class="pg3-b pri" id="pg3-l1">${typeof L1!=='undefined'&&L1.done?'✓ ':''}Lektion: Erster Tag<small>2 Min.</small></button>`:''}${nextM?b(nextM,'0|demo','Alex führt vor','sec','dann geführte Übung'):''}</div></div>
  <div class="pg3-pre" title="Allgemeine Grundausbildung (extern, durch Trainer bestätigt)"><small>Grundausbildung ${preOk}/${PG_PRE.length}</small><div>${PG_PRE.map(p=>`<span class="${r.pre[p.id]?'ok':''}" title="${esc(p.n)}${r.pre[p.id]?' · bestätigt':' · ausstehend'}">${PG3_PRE_I[p.id]||'•'}</span>`).join('')}</div></div></section>`;
 const cards=mods.map((m,i)=>{const st=pgState(S,me.id,m.id),mm=r.mod[m.id]||{},locked=['Gesperrt','Voraussetzungen ausstehend'].includes(st.state),now=nextM&&m.id===nextM.id;
  return `<article data-module="${m.mission}" class="pg3-mod ${locked?'lock':''} ${now?'now':''} ${st.state==='Bestanden'?'passed':''}"><div class="pg3-pic">${pg3Pic(m.mission)}<i>${String(i+1).padStart(2,'0')}</i>${locked?'<em class="pg3-lockic" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></em>':''}</div>
   <div class="pg3-body"><header><b>${esc(m.n)}</b>${pgChip(st.state)}</header><small class="pg3-eq">${esc(m.eq)}</small><p class="pg3-goal">${esc(m.goal)}</p>${pg3Steps(mm,m.mission,locked)}
   ${locked&&st.why.length?`<p class="pg3-why">${esc(st.why[0])}${st.why.length>1?' (+'+(st.why.length-1)+')':''}</p>`:''}
   <div class="pg3-act">${b(m,'0|demo','Vorführung','sec')}${b(m,0,'Geführt')}${b(m,1,'Selbständig')}${b(m,2,'Prüfung','exam')}</div></div></article>`}).join('');
 const fac=`<article data-module="full" class="pg3-mod pg3-fac ${f.ok?'':'lock'}"><div class="pg3-pic">${pg3Pic('full')}<i>★</i></div><div class="pg3-body"><header><b>Gesamte Anlage</b><span class="pg-chip ${f.ok?'s2':'s0'}">${f.ok?'Freigeschaltet':'Gesperrt'}</span></header><p class="pg3-goal">Die ganze Charge, von der Einwaage bis zum Sieben.</p>
  ${f.ok?`<div class="pg3-act"><button class="pg3-b" data-pgs="full|0">Geführt</button><button class="pg3-b" data-pgs="full|1">Selbständig</button><button class="pg3-b exam" data-pgs="full|2">Abschlussprüfung</button></div>`:`<p class="pg3-why">${esc(f.why[0]||'Nach allen Pflichtmodulen')}</p>`}</div></article>`;
 return `<div class="pg3">${hero}<h4 class="pg3-h">Deine Lernreise <small>Lektion → Vorführung → geführt → selbständig → Prüfung</small></h4><div class="pg3-path">${cards}${fac}</div></div>`};
{const ps0=pgScreen;pgScreen=function(tab){ps0(tab);try{pgUserSeg()}catch(e){}try{const box=$('#card .cbox');if(box&&$('#card .pg3')){box.classList.add('pg3-box');const h=box.querySelector('.chd h3'),sb=box.querySelector('.chd p');if(h)h.textContent='Akademie';if(sb)sb.textContent='Lernen, zuschauen, üben, beweisen';const l=$('#pg3-l1');if(l)l.onclick=()=>{closeCard();setTimeout(()=>l1Open(0),30)}}}catch(e){}}}

/* F07 (M0 review): the simulated user is chosen with a segmented control, not a native <select>.
   The select stays in the DOM (hidden) as the single source; a button sets its value and runs the same handler as before. */
function pgUserSeg(){const sel=$('#card #pg-user');if(!sel||$('#card #pg-useg'))return;const lab=sel.closest('label')||sel.parentNode;
 const seg=document.createElement('div');seg.id='pg-useg';seg.className='pg-useg';seg.setAttribute('role','radiogroup');seg.setAttribute('aria-label','Benutzer (simuliert)');
 seg.innerHTML=[...sel.options].map(o=>{const u=pgS().users[o.value],n=u?u.name.replace(/\s*\(.*\)\s*$/,''):o.textContent;return `<button type="button" role="radio" aria-checked="${o.selected}" class="${o.selected?'on':''}" data-pgu="${esc(o.value)}" title="${esc(o.textContent)}"><b>${esc(n)}</b><small>${esc(u?PG_ROLES[u.role]:'')}</small></button>`}).join('');
 sel.hidden=true;sel.tabIndex=-1;lab.classList.add('pg-ulab');lab.parentNode.insertBefore(seg,lab.nextSibling);
 seg.querySelectorAll('[data-pgu]').forEach(b=>b.onclick=()=>{if(sel.value===b.dataset.pgu)return;sel.value=b.dataset.pgu;if(typeof sel.onchange==='function')sel.onchange({target:sel})})}

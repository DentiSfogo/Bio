/* ================= ANLAGEN-PANEL: eine Oberfläche je Anlage (Logik: sim/plant.js) =================
   Geöffnet am Statusschild (Hotspot tag:<id>, auch Kalibrierplakette / Sicherheitseinrichtungen der Anlage) oder vom Tablet
   (Reiter «Anlagen»). Zeigt: Anlage, wozu sie für PO-4471 gebraucht wird, Status, alle Prüfpunkte mit wer/wann, offene Punkte
   mit «prüfen» (Evidenz der Welt, Urteil konform / nicht konform), Visum «durchgeführt», Zweitkontrolle (erfasst vs. beobachtet,
   je Punkt «angesehen», Bestätigen / Ablehnen mit Begründung, Visum) und die Inbetriebnahme (frei oder gesperrt mit Grund).
   Geprüft und visiert wird nur vor Ort; vom Tablet aus ist das Panel eine Übersicht. Visum = simulierte Signatur. */
const PUI={id:null,from:'world',sel:null,disc:{},note:'',evn:-1,sig:''};
const PUST={unknown:['APERTO','OFFEN'],'in-check':['IN CONTROLLO','IN PRÜFUNG'],checked:['ATTENDE LA SECONDA VERIFICA','WARTET AUF ZWEITKONTROLLE'],verified:['VERIFICATO','GEPRÜFT'],
 rejected:['RESPINTO · BLOCCATO','ABGELEHNT · GESPERRT'],blocked:['BLOCCATO','GESPERRT'],ready:['PRONTO','BEREIT'],'in-use':['IN USO','IN GEBRAUCH'],'to-clean':['DA PULIRE','ZU REINIGEN']};
const puSt=s=>xL(...(PUST[s]||[s,s]));
const puWho=id=>{const o=opInfo(id);return o.player?esc(o.name):esc(o.name)+' <small>('+esc(o.initials)+')</small>'};
const puT=t0=>t0==null?'':(typeof dts==='function'?dts(t0).slice(11):Math.round(t0)+' min');
/* vor Ort = auf dem Stock der Anlage, höchstens ein paar Schritte vom Statusschild */
function puNear(id){const h=typeof HSI!=='undefined'?HSI['tag:'+id]:null;if(!h||typeof PL==='undefined')return false;const q=hsPos(h);return h.fl===PL.fl&&Math.hypot(q.x-PL.x,q.z-PL.z)<5}
const puFacts=F2=>'<table class="facts">'+F2.map(f=>`<tr><td>${esc(f[0])}</td><td>${esc(f[1])}</td></tr>`).join('')+'</table>';
function plantPanel(id,from){if(!plOn()||!EQ[id])return false;PUI.from=from||PUI.from||'world';if(PUI.id!==id){PUI.id=id;PUI.sel=null;PUI.disc={};PUI.note=''}
 const v=eqView(id),me=plantMe(),n=plantNext(id,me)||{},here=puNear(id),exam=MODE==='exam',sc=$('#card .cbd')?$('#card .cbd').scrollTop:0;
 const ok=v.items.filter(i=>i.st==='ok').length,act=n.act,can=here&&!gmBlockedExceptCard();
 let b=`<div class="pu-hd"><span class="pu-badge s-${v.status}">${puSt(v.status)}</span><span class="pu-why"><b>${xL('Per PO-4471','Für PO-4471')}:</b> ${esc(v.why[0])}</span><span class="pu-fl">${esc(t(FLOORN[v.eq.fl]))}</span></div>`;
 b+=`<div class="pu-prog"><i style="width:${Math.round(ok/v.items.length*100)}%"></i></div><p class="qs">${ok} / ${v.items.length} ${xL('punti conformi','Prüfpunkte konform')} · ${v.v2?xL('quattro occhi: serve il visto di un’altra persona','Vier-Augen: Visum einer anderen Person nötig'):''}</p>`;
 const r=v.record,ver=v.verification;
 b+=`<div class="pu-sig"><div><small>${xL('Eseguito','Durchgeführt')}</small>${r?puWho(r.by)+' · '+puT(r.sig1.t)+' · '+r.id+(r.sup?'<br><small class="pu-sup">'+xL('sotto supervisione (training): ','unter Aufsicht (Training): ')+esc(opName(r.sup))+'</small>':''):'<em>–</em>'}</div><div><small>${xL('Verificato','Geprüft')}</small>${ver&&ver.result==='confirmed'&&r&&r.status==='verified'?puWho(ver.by)+' · '+puT(ver.t)+' · '+ver.id:r&&r.status==='rejected'&&ver?'<b class="kot">'+xL('respinto da ','abgelehnt von ')+puWho(ver.by)+'</b>':r&&r.status==='awaiting-v2'?'<em>'+xL('in sospeso','ausstehend')+'</em>':'<em>–</em>'}</div></div>`;
 if(!here&&act!=='done')b+=`<div class="note i">${xL('Si controlla sul posto: vai al cartellino di '+id+' ('+t(FLOORN[v.eq.fl])+'). Qui sul tablet vedi solo lo stato.','Geprüft wird vor Ort: geh zum Statusschild von '+id+' ('+t(FLOORN[v.eq.fl])+'). Auf dem Tablet siehst du nur den Stand.')}</div>`;
 if(act==='wait'){const w=n.who?opInfo(n.who).name:xL('un collega','ein Kollege');b+=`<div class="note i">${n.why==='after-demo'?xL('Apparecchio equivalente: dopo la tua dimostrazione a '+n.dep+' lo controllano i colleghi qualificati. Tu poi verifichi la loro registrazione.','Gleichwertige Anlage: nach deinem Nachweis an '+n.dep+' prüfen sie qualifizierte Kollegen. Du prüfst danach ihre Aufzeichnung.'):n.why==='v2'||n.why==='v2-other'?xL(w+' fa la seconda verifica: confronta la registrazione con quello che vede.',w+' macht die Zweitkontrolle: vergleicht die Aufzeichnung mit dem, was zu sehen ist.'):n.why==='correct'?xL(w+' corregge i punti respinti.',w+' korrigiert die abgelehnten Punkte.'):xL(w+' controlla l’apparecchio.',w+' prüft die Anlage.')}</div>`}
 /* --- Zweitkontrolle: erfasst gegen beobachtet --- */
 if(act==='verify'&&r){const mine=(v.inspected||{})[me]||{},miss=Object.keys(r.values).filter(k=>!mine[k]);
  b+=`<div class="qh">${xL('Seconda verifica della registrazione di ','Zweitkontrolle der Aufzeichnung von ')}${esc(opInfo(r.by).name)}</div><p class="qs">${xL('Guarda ogni punto sul posto e confronta con quanto registrato. Non si ripete l’operazione: si controllano evidenza e valori.','Schau jeden Punkt vor Ort an und vergleiche mit der Aufzeichnung. Die Arbeit wird nicht wiederholt: geprüft werden Evidenz und erfasste Werte.')}</p><table class="pu-ver"><thead><tr><th>${xL('Punto','Prüfpunkt')}</th><th>${xL('Registrato','Erfasst')}</th><th>${xL('Osservato','Beobachtet')}</th><th>${xL('Discrepanza','Abweichung')}</th></tr></thead><tbody>`+
   Object.keys(r.values).map(k=>{const it=v.items.find(i=>i.key===k)||{name:k},rv=r.values[k],m=mine[k];return `<tr class="${m?'seen':''}"><td>${esc(it.name)}</td><td>${rv.recorded==='ok'?'✓ '+xL('conforme','konform'):'✗ '+xL('non conforme','nicht konform')}<br><small>${esc(opInfo(rv.by).initials)} · ${puT(rv.t)}</small>${rv.facts&&rv.facts.length?'<details><summary>'+xL('valori','Werte')+'</summary>'+puFacts(rv.facts)+'</details>':''}</td><td>${m?puFacts(m.obs)+'<small class="okt">✓ '+xL('guardato','angesehen')+'</small>':`<button class="b" data-pi="${k}" ${can?'':'disabled'}>${xL('Guarda','Ansehen')}</button>`}</td><td>${m?`<label class="pu-dc"><input type="checkbox" data-pd="${k}" ${PUI.disc[k]?'checked':''}> ${xL('non corrisponde','stimmt nicht')}</label>`:''}</td></tr>`}).join('')+'</tbody></table>';
  const nd=Object.keys(PUI.disc).filter(k=>PUI.disc[k]).length;
  b+=`<label class="dl" for="pu-note">${xL('Nota sulla discrepanza (obbligatoria se respingi)','Begründung der Abweichung (Pflicht beim Ablehnen)')}</label><textarea id="pu-note" rows="2">${esc(PUI.note)}</textarea>
   <div class="pu-act"><button class="b ok big" id="pu-conf" ${can&&!miss.length&&!nd?'':'disabled'}>${xL('Conferma · visto (simulato)','Bestätigen · Visum (simuliert)')}</button><button class="b ko" id="pu-rej" ${can&&!miss.length&&nd?'':'disabled'}>${xL('Respingi · visto (simulato)','Ablehnen · Visum (simuliert)')}</button></div>
   <p class="qs pu-reason">${miss.length?xL('Niente visto alla cieca: mancano ancora '+miss.length+' punti da guardare','Kein blindes Visum: noch '+miss.length+' Punkte nicht angesehen'):nd?xL('Hai segnato '+nd+' discrepanze: si può solo respingere','Du hast '+nd+' Abweichungen markiert: nur Ablehnen möglich'):''}</p>`}
 /* --- Prüfpunkte --- */
 if(act!=='verify'){b+=`<div class="qh">${xL('Punti di controllo','Prüfpunkte')}</div><ul class="pu-items">`+v.items.map(i=>{const sel=PUI.sel===i.key&&i.st==='open',mineOpen=i.st==='open'&&['prep','correct','sign'].includes(act);
   return `<li class="st-${i.st} ${sel?'sel':''}"><div class="pu-row"><i></i><span class="pu-nm">${esc(i.name)}${i.cal?` <small class="pu-cal">${xL('stato di taratura, non taratura','Status prüfen, nicht kalibrieren')}</small>`:''}${i.st==='open'&&i.why?`<small class="pu-re">${xL('da ricontrollare','neu zu prüfen')}: ${esc(i.why)}</small>`:''}</span>
    <span class="pu-by">${i.st==='open'?'':(i.st==='ok'?'✓ ':'✗ ')+esc(opInfo(i.by).initials)+' · '+puT(i.t)}</span>${mineOpen&&!sel?`<button class="b" data-pk="${i.key}" ${can?'':'disabled'}>${xL('Controlla','Prüfen')}</button>`:''}</div>
    ${sel?`<div class="pu-ev">${puFacts(i.facts)}<div class="pu-act"><button class="b ko" id="pu-ko">${xL('Non conforme','Nicht konform')}</button><button class="b ok" id="pu-ok">${xL('Conforme','Konform')}</button></div></div>`:''}</li>`}).join('')+'</ul>'}
 if(act==='impact')b+=`<div class="note w"><b>${esc(n.why||'')}</b><br>${xL('Lo strumento era fuori taratura: cosa si fa oltre alla nuova taratura?','Das Instrument war ausserhalb der Kalibrierung: was ist ausser der neuen Kalibrierung zu tun?')}</div><div class="opts">${[1,0,2].map(i=>`<button class="opt" data-im="${i}" ${can?'':'disabled'}><u></u><span>${esc(xL(...PL_IMPACT[i]))}</span></button>`).join('')}</div>`;
 if(act==='sign')b+=`<div class="pu-act"><button class="b big acc" id="pu-sign" ${can?'':'disabled'}>${xL('Visto (simulato): eseguito','Visum (simuliert): durchgeführt')}</button></div>`;
 /* --- Inbetriebnahme --- */
 const why=v.canCommission?(can?'':xL('sul posto','vor Ort')):(v.blockers[0]||'');
 if(act!=='done')b+=`<div class="pu-com ${v.canCommission?'on':''}"><button class="b big ${v.canCommission?'ok':''}" id="pu-com" ${v.canCommission&&can?'':'disabled'}>${xL('Messa in uso per il lotto SIM-0001','Inbetriebnahme für Charge SIM-0001')}</button><span>${v.canCommission?xL('Pronto: tutti i requisiti soddisfatti','Bereit: alle Voraussetzungen erfüllt'):esc(why)}</span></div>`;
 else b+=`<div class="note g">${xL('In uso dal ','In Gebrauch seit ')}${puT(v.com&&v.com.t)} · ${puWho(v.com&&v.com.by)}</div>`;
 const lb=(FLD.logb[id]||[]).slice(-3);if(lb.length)b+=`<details class="pu-log"><summary>${xL('Logbook dell’apparecchio','Logbuch der Anlage')}</summary><table class="facts">${lb.map(l=>`<tr><td>${typeof dts==='function'?dts(l.t):''}</td><td>${esc(t(l.txt))} · ${esc(l.by)}</td></tr>`).join('')}</table></details>`;
 b+=`<p class="qs pu-sim">${xL('Visto = firma simulata (sigla e ora), non una firma elettronica qualificata.','Visum = simulierte Signatur (Kürzel und Zeit), keine qualifizierte elektronische Unterschrift.')}</p>`;
 card({title:id+' · '+t(v.eq.name),sub:xL('Pannello dell’apparecchio','Anlagen-Panel')+(PUI.from==='tab'?' · Tablet':''),wide:true,body:b,btns:[...(!here&&MODE!=='exam'&&act!=='done'?[{l:xL('Mostrami la strada','Zeig mir den Weg'),fn:()=>{wayTo('tag:'+id)}}]:[]),{l:xL('Chiudi','Schliessen'),c:'big'}],onClose:()=>{PUI.id=null},after:()=>puBind(id)});
 const bd=$('#card .cbd');if(bd)bd.scrollTop=sc;$('#card .cbox').classList.add('pu');PUI.evn=(FLD.plant&&FLD.plant.evn)||0;PUI.sig=puSig(id);return true}
const gmBlockedExceptCard=()=>!$('#dlg').hidden||!$('#modal').hidden||!$('#brdoc').hidden;
const puSig=id=>{const v=eqView(id);return v?[v.status,v.items.map(i=>i.st+i.by).join(),v.record&&v.record.status,JSON.stringify(v.inspected),puNear(id),plantNext(id).act,LANG].join('|'):''};
function puMsg(r){if(!r)return;if(r.msg)toast(r.msg);if(r.ok&&typeof gmSave==='function')gmSave()}
function puBind(id){const me=plantMe(),re=()=>plantPanel(id);
 $$('#card [data-pk]').forEach(b=>b.onclick=()=>{PUI.sel=b.dataset.pk;re()});
 if($('#pu-ok'))$('#pu-ok').onclick=()=>{const r=eqCheck(id,PUI.sel,me,'ok');if(r.ok)PUI.sel=null;else toast(r.msg);if(typeof sfx==='function')sfx('click');re()};
 if($('#pu-ko'))$('#pu-ko').onclick=()=>{const r=eqCheck(id,PUI.sel,me,'ko');toast(r.msg);if(r.ok)PUI.sel=null;re()};
 $$('#card [data-im]').forEach(b=>b.onclick=()=>{puMsg(eqImpact(id,me,+b.dataset.im));re()});
 if($('#pu-sign'))$('#pu-sign').onclick=()=>{puMsg(eqSign1(id,me));re()};
 if($('#pu-com'))$('#pu-com').onclick=()=>{const r=eqCommission(id,me);puMsg(r);if(r.ok&&typeof sfx==='function')sfx('ok');re()};
 $$('#card [data-pi]').forEach(b=>b.onclick=()=>{const v=eqView(id);if(v.record){const r=eqInspect(v.record.id,b.dataset.pi,me);if(!r.ok)toast(r.msg)}re()});
 $$('#card [data-pd]').forEach(c=>c.onchange=()=>{PUI.disc[c.dataset.pd]=c.checked;PUI.note=$('#pu-note')?$('#pu-note').value:PUI.note;re()});
 if($('#pu-note'))$('#pu-note').oninput=e=>{PUI.note=e.target.value};
 const vr=(res)=>{const v=eqView(id);if(!v.record)return;const D=Object.keys(PUI.disc).filter(k=>PUI.disc[k]).map(k=>({k,note:PUI.note}));const r=eqVerify(v.record.id,me,res,D);puMsg(r);if(r.ok){PUI.disc={};PUI.note=''}re()};
 if($('#pu-conf'))$('#pu-conf').onclick=()=>vr('confirmed');if($('#pu-rej'))$('#pu-rej').onclick=()=>vr('rejected')}
/* offenes Panel folgt der Welt (Kollege bestätigt, Punkt läuft ab, man geht weg) */
function puTick(){if(!PUI.id||$('#card').hidden||!$('#card .cbox.pu')){if($('#card').hidden)PUI.id=null;return}if(document.activeElement&&document.activeElement.id==='pu-note')return;const s=puSig(PUI.id);if(s!==PUI.sig)plantPanel(PUI.id)}

/* ---------- Tablet: App «Anlagen» (Ausrüstungsliste, V3.1: Karten mit Vorschau statt Tabelle) ----------
   Vorschau je Anlagentyp: Strich-Piktogramm im Stil der Dock-Icons (2 px, runde Enden). PU_IMG nimmt die Freisteller von Graphics/Tripo
   (cut-hy1-reactor, cut-filter, cut-centrifuge, cut-wb1-booth …) als data-URI auf, sobald sie geliefert sind; bis dahin gilt das Piktogramm. */
const PU_IMG={};
const PU_PIC={reac:'<path d="M14 13h20v17c0 5-4.5 8-10 8s-10-3-10-8z"/><path d="M14 13c0-3 4.5-5 10-5s10 2 10 5M24 3v28M19 31h10M10 17v13M38 17v13M17 42l2-4M31 42l-2-4"/>',
 filt:'<path d="M15 9h18v26l-9 7-9-7z"/><path d="M15 9c0-2 4-4 9-4s9 2 9 4M20 13v18M24 13v20M28 13v18M24 42v4"/>',
 cent:'<rect x="8" y="14" width="32" height="22" rx="3"/><ellipse cx="24" cy="25" rx="9" ry="6"/><path d="M24 25l6-3M12 40h24M24 8v6"/>',
 nut:'<path d="M9 15h30v11c0 6-7 10-15 10S9 32 9 26z"/><path d="M12 25h24" stroke-dasharray="3 3"/><path d="M24 36v8M24 6v9"/>',
 dry:'<path d="M12 11h24l-7 22h-10z"/><path d="M24 33v7M17 42h14M24 4v7M8 20h4M36 20h4"/>',
 sieve:'<rect x="9" y="12" width="30" height="12" rx="2"/><path d="M12 18h24" stroke-dasharray="2 3"/><path d="M15 24l-2 16M33 24l2 16M13 40h22M24 4v8"/>',
 wb:'<path d="M6 42V11h36v31"/><path d="M6 11l6-5h24l6 5"/><path d="M14 15v7M24 15v7M34 15v7" stroke-dasharray="2 3"/><rect x="15" y="31" width="18" height="5" rx="1"/><path d="M12 36h24M20 31v-3h8v3"/>',
 dose:'<rect x="14" y="7" width="20" height="25" rx="6"/><path d="M24 32v6M14 42h20M17 38l-3 4M31 38l3 4M10 20h4"/>'};
const puPic=id=>{const c=(EQ[id]||{}).cls;return PU_IMG[c]?`<img src="${PU_IMG[c]}" alt="">`:`<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">${PU_PIC[c]||PU_PIC.reac}</svg>`};
const puName=id=>String(t((EQ[id]||{}).name||id)).replace(id,'').replace(/\s+/g,' ').replace(/^[\s·-]+|[\s·-]+$/g,'')||id;
const puVis=x=>x?esc(opInfo(x.by).initials)+' · '+puT(x.t):'–';
function puList(){const el=$('#tt-eqp');if(!el)return;if(!plOn()){el.innerHTML='';return}
 el.innerHTML=`<div class="pu-list"><p class="pu-lead">${xL('Un apparecchio alla volta: tutti i controlli in una visita, visto, seconda verifica, messa in uso.','Eine Anlage nach der anderen: alle Prüfpunkte in einem Besuch, Visum, Zweitkontrolle, Inbetriebnahme.')}</p><ul class="pu-cards">`+
  plantRow().map(r=>`<li><button type="button" class="pu-card s-${r.status}" data-eqp="${r.id}"><span class="pu-pic">${puPic(r.id)}</span><span class="pu-main"><b>${r.id}</b><span>${esc(puName(r.id))}</span><small>${esc(t(FLOORN[r.fl]))}</small></span><span class="pu-badge s-${r.status}">${puSt(r.status)}</span>
   <span class="pu-sg"><span><small>${xL('Eseguito','Durchgeführt')}</small>${puVis(r.done)}</span><span><small>${xL('Verificato','Geprüft')}</small>${r.ver&&r.ver.res==='rejected'?'✗ ':''}${puVis(r.ver)}</span></span></button></li>`).join('')+'</ul></div>';
 $$('#tt-eqp [data-eqp]').forEach(b=>b.onclick=()=>plantPanel(b.dataset.eqp,'tab'))}

/* ---------- Batch Record Zeile A2: Durchgeführt / Geprüft je Anlage (Formularraster, keine Tabelle) ---------- */
function puRow(){const s=ST[SIM.stepI],box=$('#step');if(!s||s.id!=='A2'||!box||!plOn())return;let tb=$('#pu-a2');
 const html=`<div class="pu-rh" aria-hidden="true"><span>${xL('Apparecchio','Anlage')}</span><span>${xL('Eseguito (visto)','Durchgeführt (Visum)')}</span><span>${xL('Verificato (visto)','Geprüft (Visum)')}</span><span>${xL('Stato','Status')}</span></div>`+plantRow().map(r=>`<button type="button" class="pu-r" data-eqp="${r.id}"><b>${r.id}</b><span>${r.done?esc(opInfo(r.done.by).initials)+' '+puT(r.done.t):''}</span><span>${r.ver?(r.ver.res==='rejected'?'✗ ':'')+esc(opInfo(r.ver.by).initials)+' '+puT(r.ver.t):''}</span><span><i class="pu-badge s-${r.status}">${puSt(r.status)}</i></span></button>`).join('');
 if(!tb){const ul=box.querySelector('ul.req');tb=document.createElement('div');tb.id='pu-a2';tb.className='pu-rows';if(ul)ul.replaceWith(tb);else{const p=box.querySelector('.par');(p||box.firstChild).after(tb)}}
 if(tb.dataset.h!==html){tb.dataset.h=html;tb.innerHTML=html;tb.querySelectorAll('[data-eqp]').forEach(tr=>tr.onclick=()=>plantPanel(tr.dataset.eqp,'tab'))}}

/* ---------- Anschlüsse an das Spiel ---------- */
{/* Statusschild, Kalibrierplakette und Sicherheitseinrichtungen einer Anlage öffnen ihr Panel (am Ende des Lotto: altes Schild für «ZU REINIGEN») */
 const MAPHS={'cal:WB1':'WB1','cal:R1':'R1','cal:HY1':'HY1','cal:N1':'N1','saf:HY1':'HY1'},endPh=()=>{const s=ST[SIM.stepI];return !s||s.ph==='J'};
 const gu0=gmUse;gmUse=function(id){const k=id.split(':')[0],a=id.slice(k.length+1),eq=k==='tag'&&EQ[a]?a:MAPHS[id];
  if(eq&&plOn()&&GM.started&&!endPh()){if(typeof sfx==='function')sfx('click');plantPanel(eq,'world');return}return gu0(id)};
 const gv1=gmVerb;gmVerb=function(id){const k=id.split(':')[0],a=id.slice(k.length+1);if(plOn()&&((k==='tag'&&EQ[a])||MAPHS[id])){const s=ST[SIM.stepI];if(s&&s.ph!=='J')return xL('Apri il pannello dell’apparecchio','Anlagen-Panel öffnen')}return gv1(id)};
 /* Tablet: Reiter «Anlagen» */
 const tb=$('#ttabs'),bt=document.createElement('button');bt.dataset.tt='eqp';bt.textContent=xL('Apparecchi','Anlagen');bt.onclick=()=>ttab('eqp');tb.appendChild(bt);
 const pn=document.createElement('div');pn.className='tpan';pn.id='tt-eqp';pn.hidden=true;$('#tt-br').parentNode.insertBefore(pn,$('#tt-dev'));
 const tt1=ttab;ttab=function(k){if(k!=='eqp'){$('#tt-eqp').hidden=true;tt1(k);return}GM.tt='eqp';$$('#ttabs button').forEach(b=>b.classList.toggle('on',b.dataset.tt==='eqp'));for(const q of['br','dev','smp','man','ord'])if($('#tt-'+q))$('#tt-'+q).hidden=true;$('#tt-eqp').hidden=false;puList()};
 const sl2=setLang;setLang=function(l){sl2(l);bt.textContent=xL('Apparecchi','Anlagen');if(GM.tt==='eqp')puList()};
 /* Batch Record: Ausrüstungsliste statt Lampenliste */
 const rb1=renderBR;renderBR=function(){rb1();try{puRow()}catch(e){console.error('plant row',e)}};
 const uu0=updateUI;updateUI=function(a,b){uu0(a,b);try{puRow();if(GM.tt==='eqp'&&$('#app').classList.contains('tab-on'))puList();puTick()}catch(e){console.error('plant ui',e)}};
 /* alter Spielstand ohne Anlagenzustand: neu anlegen (Vorschicht, wenn A2 schon visiert ist) */
/* new mission: colleagues have certified most of the plant before the shift (sim/plant.js plantPreCert); a resumed game keeps its saved state */
{const fs1=fieldStart;fieldStart=function(){const r=fs1.apply(this,arguments);try{if(typeof plantPreCert==='function')plantPreCert()}catch(e){console.error('plant precert',e)}return r}}
 const gr0=gmResume;gmResume=function(){const r=gr0();try{if(!FLD.plant){plantInit({mode:MODE});const i=ST.findIndex(s=>s.id==='A2');if(i>=0&&SIM.stepI>i)plantPrevShift('OP4','OP5')}}catch(e){console.error('plant resume',e)}return r};
 /* Zweitkontrolle der Batch-Record-Zeilen mit ver:1: crew.js kann übernehmen (crewVerifyRow(s) → true/false), sonst bisheriges Verhalten */
 const gv0=gmVerify;gmVerify=function(s){if(typeof crewVerifyRow==='function'){const r=crewVerifyRow(s);if(r===true||r===false)return r}return gv0(s)};
 /* ohne crew.js: kurze Meldungen, wenn der Ersatz-Kollege etwas erledigt (crew.js funkt selbst) */
 const say=(it,de)=>{if(FLD.plant&&FLD.plant.crew)return;if(typeof toast==='function')toast(xL(it,de))};
 plantOn('verified',d=>{const r=plRec(d.rec);if(r&&d.by!==plantMe())say(opName(d.by)+' ha verificato '+d.eq+': confermato',opName(d.by)+' hat '+d.eq+' geprüft: bestätigt')});
 plantOn('rejected',d=>{if(d.by!==plantMe())say(opName(d.by)+' ha respinto '+d.eq+': '+(d.disc[0]?d.disc[0].note:''),opName(d.by)+' hat '+d.eq+' abgelehnt: '+(d.disc[0]?d.disc[0].note:''))});
 plantOn('assigned',d=>say(d.eq+': lo controlla '+opName(d.op),d.eq+': '+opName(d.op)+' prüft die Anlage'));
 plantOn('record',d=>{if(d.by!==plantMe())say(opName(d.by)+' ha controllato '+d.eq+': serve la tua seconda verifica',opName(d.by)+' hat '+d.eq+' geprüft: deine Zweitkontrolle ist nötig')})}
/* Qualifikation des Spielers (PL-2): Academy-Modul der Mission m1 (Vorbereitung) bestanden -> eigenständiges Visum, sonst unter Aufsicht */
function plantQualified(){try{if(typeof pgS!=='function'||typeof pgState!=='function'||typeof PGU==='undefined')return false;const S=pgS(),m=S.cfg.mods.find(x=>x.mission==='m1');return !!m&&pgState(S,PGU.uid,m.id).state==='Bestanden'}catch(e){return false}}
window.PLANTDBG={plantPanel,puList,PUI,eqView,taskBoard,plantNext,plantRow};

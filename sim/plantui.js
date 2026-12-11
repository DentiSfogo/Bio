/* ================= ANLAGEN-PANEL: eine Oberfläche je Anlage (Logik: sim/plant.js) =================
   Geöffnet am Statusschild (Hotspot tag:<id>, auch Kalibrierplakette / Sicherheitseinrichtungen der Anlage) oder vom Tablet
   (Reiter «Anlagen»). Zeigt: Anlage, wozu sie für PO-4471 gebraucht wird, Status, alle Prüfpunkte mit wer/wann, offene Punkte
   mit «prüfen» (Evidenz der Welt, Urteil konform / nicht konform), Visum «durchgeführt», Zweitkontrolle (erfasst vs. beobachtet,
   je Punkt «angesehen», Bestätigen / Ablehnen mit Begründung, Visum) und die Inbetriebnahme (frei oder gesperrt mit Grund).
   Geprüft und visiert wird nur vor Ort; vom Tablet aus ist das Panel eine Übersicht. Visum = simulierte Signatur. */
const PUI={id:null,from:'world',sel:null,disc:{},note:'',evn:-1,sig:'',drawing:false,busy:false,feedback:null};
function puReset(){if(PUI.drawing)return;PUI.id=null;PUI.sel=null;PUI.disc={};PUI.note='';PUI.feedback=null;PUI.sig=''}
const PUST={unknown:['APERTO','OFFEN'],'in-check':['IN CONTROLLO','IN PRÜFUNG'],checked:['ATTENDE LA SECONDA VERIFICA','WARTET AUF ZWEITKONTROLLE'],verified:['VERIFICATO','GEPRÜFT'],
 rejected:['RESPINTO · BLOCCATO','ABGELEHNT · GESPERRT'],blocked:['BLOCCATO','GESPERRT'],ready:['PRONTO','BEREIT'],'in-use':['IN USO','IN GEBRAUCH'],'to-clean':['DA PULIRE','ZU REINIGEN']};
const puSt=s=>xL(...(PUST[s]||[s,s]));
const puWho=id=>{const o=opInfo(id);return o.player?esc(o.name):esc(o.name)+' <small>('+esc(o.initials)+')</small>'};
const puT=t0=>t0==null?'':(typeof dts==='function'?dts(t0).slice(11):Math.round(t0)+' min');
/* vor Ort = auf dem Stock der Anlage, höchstens ein paar Schritte vom Statusschild */
function puNear(id){const h=typeof HSI!=='undefined'?HSI['tag:'+id]:null;if(!h||typeof PL==='undefined')return false;const q=hsPos(h);return h.fl===PL.fl&&Math.hypot(q.x-PL.x,q.z-PL.z)<5}
const puOwn=id=>!$('#card').hidden&&$('#card [data-pu-eq]')?.dataset.puEq===id;
const puFacts=F2=>'<table class="facts">'+F2.map(f=>`<tr><td>${esc(f[0])}</td><td>${esc(f[1])}</td></tr>`).join('')+'</table>';
/* Waiting is a visible task state, not a disabled form. The count comes from actual inspected evidence. */
function puWaitState(id,n,r,v){if(n.act!=='wait'||!r||!['v2','v2-other'].includes(n.why))return null;
 const tk=typeof crewTasks==='function'&&typeof crewS==='function'&&crewS()?crewTasks().find(x=>x.eq===id&&x.kind==='verify'&&x.rec===r.id&&!['done','cancelled'].includes(x.state)):null;
 const who=tk&&(tk.reservedBy||tk.assignee)||n.who,o=who&&typeof crewS==='function'&&crewS()?.ops[who];
 const count=who?Object.keys((v.inspected||{})[who]||{}).length:0,total=Object.keys(r.values||{}).length;
 return {who:who?opInfo(who).name:xL('Collega qualificato','Qualifizierte Person'),stage:!o||!tk?.reservedBy||o.st!=='task'||o.task!==tk.id?'queue':o.mv?'travel':'inspect',count,total,fast:typeof crewDemoFast==='function'&&crewDemoFast(),mine:r.by===plantMe(),paused:!!SIM.paused,safety:typeof crewSafe==='function'&&!crewSafe(id)}}
function puEvidence(facts){return '<div class="pu-evidence">'+facts.map(f=>`<div><small>${esc(f[0])}</small><strong>${esc(f[1])}</strong></div>`).join('')+'</div>'}
function puPhases(v,act){const r=v.record,verified=!!(v.verification&&v.verification.result==='confirmed'&&r&&r.status==='verified'),done=v.status==='in-use',n=v.items.filter(i=>i.st==='ok').length;
 const stages=[[xL('Controlli','Prüfpunkte'),n===v.items.length],[xL('Visto','Visum'),!!r],[xL('Seconda verifica','Zweitkontrolle'),verified||(!v.v2&&!!r)],[xL('In uso','In Gebrauch'),done]];
 const active=stages.findIndex(s=>!s[1]);return '<div class="pu-phase-rail">'+stages.map((s,i)=>`<div class="${s[1]?'done':i===active?'active':''}"><i>${s[1]?'✓':i+1}</i><span>${s[0]}</span></div>`).join('')+'</div>'}
function plantPanel(id,from){if(!plOn()||!EQ[id])return false;/* A pending entry safety card must not be replaced by a fresh local equipment panel. */if(!puOwn(id)&&puNear(id)&&typeof cpRequireEntryReview==='function'&&cpRequireEntryReview())return false;PUI.from=from||PUI.from||'world';if(PUI.id!==id){PUI.id=id;PUI.sel=null;PUI.disc={};PUI.note='';PUI.feedback=null}
 const v=eqView(id),me=plantMe(),n=plantNext(id,me)||{},here=puNear(id),exam=MODE==='exam',sc=$('#card .cbd')?$('#card .cbd').scrollTop:0;
 const ok=v.items.filter(i=>i.st==='ok').length,act=n.act,can=here&&!gmBlockedExceptCard();
 if(PUI.sel&&(!['prep','correct','sign'].includes(act)||!v.items.some(i=>i.key===PUI.sel&&i.st==='open')))PUI.sel=null;
 const selected=v.items.find(i=>i.key===PUI.sel),active=!!selected;
 const nextText=active?xL('Leggi i dati, poi valuta il punto.','Lies die beobachteten Werte und beurteile den Prüfpunkt.'):act==='prep'||act==='correct'?xL('Seleziona un punto aperto.','Wähle einen offenen Prüfpunkt.'):act==='sign'?xL('Controlli conclusi: firma l’esecuzione.','Prüfungen abgeschlossen: Durchführung visieren.'):act==='verify'?xL('Confronta registrazione e osservazione.','Aufzeichnung mit der Beobachtung vergleichen.'):act==='commission'?xL('Tutti i requisiti soddisfatti.','Alle Voraussetzungen erfüllt: Inbetriebnahme.'):act==='blocked'?xL('Non usare l’apparecchio. Segui la deviazione.','Anlage nicht benutzen. Abweichung bearbeiten.'):act==='impact'?xL('Valuta l’impatto con QA.','Auswirkungen mit QA bewerten.'):act==='done'?xL('Apparecchio in uso.','Anlage in Gebrauch.'):xL('Attendi il controllo del collega.','Auf die Prüfung des Kollegen warten.');
 let b=`<div class="pu-hd" data-pu-eq="${esc(id)}" data-pu-key="${esc(PUI.sel||'')}"><span class="pu-badge s-${v.status}">${puSt(v.status)}</span><span class="pu-why"><b>${xL('Per PO-4471','Für PO-4471')}:</b> ${esc(v.why[0])}</span><span class="pu-fl">${esc(t(FLOORN[v.eq.fl]))}</span></div>`;
 b+=puPhases(v,act);
 b+=`<div class="pu-prog"><i style="width:${Math.round(ok/v.items.length*100)}%"></i></div><p class="qs">${ok} / ${v.items.length} ${xL('punti conformi','Prüfpunkte konform')} · ${v.v2?xL('quattro occhi: serve il visto di un’altra persona','Vier-Augen: Visum einer anderen Person nötig'):''}</p>`;
 b+=`<section class="pu-next" aria-label="${xL('Prossimo passo','Nächster Schritt')}"><div><small>${xL('PROSSIMO PASSO','NÄCHSTER SCHRITT')}</small><strong>${nextText}</strong></div>${active?`<button type="button" class="b" id="pu-back">${xL('← Elenco','← Übersicht')}</button>`:''}</section>`;
 if(PUI.feedback&&PUI.feedback.msg)b+=`<div class="note ${PUI.feedback.ok?'g':'w'} pu-feedback" role="status">${esc(PUI.feedback.msg)}</div>`;
 const r=v.record,ver=v.verification;
 if(!active)b+=`<div class="pu-sig"><div><small>${xL('Eseguito','Durchgeführt')}</small>${r?puWho(r.by)+' · '+puT(r.sig1.t)+' · '+r.id+(r.sup?'<br><small class="pu-sup">'+xL('sotto supervisione (training): ','unter Aufsicht (Training): ')+esc(opName(r.sup))+'</small>':''):'<em>–</em>'}</div><div><small>${xL('Verificato','Geprüft')}</small>${ver&&ver.result==='confirmed'&&r&&r.status==='verified'?puWho(ver.by)+' · '+puT(ver.t)+' · '+ver.id:r&&r.status==='rejected'&&ver?'<b class="kot">'+xL('respinto da ','abgelehnt von ')+(ver.by===plantMe()?xL('te','dir'):puWho(ver.by))+'</b>':r&&r.status==='awaiting-v2'?'<em>'+xL('in sospeso','ausstehend')+'</em>':'<em>–</em>'}</div></div>`;
 if(!here&&act!=='done')b+=`<div class="note i">${xL('Si controlla sul posto: vai al cartellino di '+id+' ('+t(FLOORN[v.eq.fl])+'). Qui sul tablet vedi solo lo stato.','Geprüft wird vor Ort: geh zum Statusschild von '+id+' ('+t(FLOORN[v.eq.fl])+'). Auf dem Tablet siehst du nur den Stand.')}</div>`;
 if(act==='blocked'){const ds=DV.filter(d=>String(d.msg).startsWith(id+':')),pending=ds.find(d=>d.st==='aperta'),recovery=plRecovery(id),need=recovery.need,waiting=recovery.waiting;
 const next=need.length?xL('Contatta il referente per richiedere l’intervento.','Zuständige Stelle anrufen und Behebung anfordern.'):pending?xL('Completa e invia il rapporto di deviazione a QA.','Abweichungsbericht ausfüllen und an QA senden.'):waiting.length?xL('Attendi la conclusione dell’intervento.','Auf Abschluss der Behebung warten.'):xL('Verifica lo stato con il referente.','Status mit der zuständigen Stelle klären.');
 b+=`<section class="pu-blocked"><b>${xL('Apparecchio bloccato','Anlage gesperrt')}</b><p>${esc(n.why||v.blockers[0]||'')}</p><div class="pu-recovery"><strong>${next}</strong><ol><li>${xL('Non avviare l’apparecchio.','Anlage nicht in Betrieb nehmen.')}</li><li>${xL('Contatta il referente.','Zuständige Stelle informieren.')}${waiting.length?' · '+xL('intervento richiesto','Behebung angefordert'):''}</li><li>${xL('Documenta e invia a QA.','Abweichung dokumentieren und an QA senden.')}${ds.length&&!pending?' · '+xL('documentata','dokumentiert'):''}</li><li>${xL('Attendi la correzione e la nuova verifica.','Behebung und erneute Prüfung abwarten.')}</li></ol></div><div class="pu-act"><button type="button" class="b ${need.length?'pri':''}" id="pu-radio">${xL('Richiedi intervento','Behebung anfordern')}</button><button type="button" class="b ${!need.length&&pending?'pri':''}" id="pu-dev">${pending?xL('Compila deviazione','Abweichung ausfüllen'):xL('Apri deviazioni','Abweichungen öffnen')}</button></div></section>`}
 const ws=puWaitState(id,n,r,v);
 if(ws){b+=`<section class="pu-wait-live" role="status"><div class="pu-wait-head"><i class="pu-wait-spin"></i><div><b>${xL('Seconda verifica','Zweitkontrolle')}</b><span>${esc(ws.who)} · ${ws.stage==='queue'?xL('richiesta inviata','angefragt'):ws.stage==='travel'?xL('in arrivo','unterwegs'):xL('controllo sul posto','prüft vor Ort')}</span></div>${ws.fast?`<small>${xL('Tempo compresso','Zeitraffer')}</small>`:''}</div><div class="pu-wait-progress"><i style="width:${ws.total?100*ws.count/ws.total:0}%"></i></div><p>${ws.count} / ${ws.total} ${xL('evidenze controllate','Nachweise geprüft')} · ${xL('Attendi il secondo visto.','Zweites Visum abwarten.')}</p>${ws.safety?`<p class="qs">${xL('Verifica sospesa per sicurezza. Attendi la conclusione della messa in sicurezza.','Zweitkontrolle aus Sicherheitsgründen unterbrochen. Behebung abwarten.')}</p>`:''}${ws.paused?`<div class="pu-act"><button type="button" class="b acc" id="pu-v2-resume">${xL('Riprendi il tempo','Zeit fortsetzen')}</button></div>`:''}${ws.mine?`<div class="pu-act"><button type="button" class="b acc" id="pu-v2-request">${xL('Richiedi / sollecita la seconda verifica','Zweitkontrolle anfragen / erinnern')}</button></div>`:''}</section>`}
 else if(act==='wait'){const w=n.who?opInfo(n.who).name:xL('un collega','ein Kollege');b+=`<div class="note i">${n.why==='after-demo'?xL('Apparecchio equivalente: dopo la tua dimostrazione a '+n.dep+' lo controllano i colleghi qualificati. Tu poi verifichi la loro registrazione.','Gleichwertige Anlage: nach deinem Nachweis an '+n.dep+' prüfen sie qualifizierte Kollegen. Du prüfst danach ihre Aufzeichnung.'):n.why==='v2'||n.why==='v2-other'?xL(w+' fa la seconda verifica: confronta la registrazione con quello che vede.',w+' macht die Zweitkontrolle: vergleicht die Aufzeichnung mit dem, was zu sehen ist.'):n.why==='correct'?xL(w+' corregge i punti respinti.',w+' korrigiert die abgelehnten Punkte.'):xL(w+' controlla l’apparecchio.',w+' prüft die Anlage.')}</div>`}
 /* --- Zweitkontrolle: erfasst gegen beobachtet --- */
 if(act==='verify'&&r){const mine=(v.inspected||{})[me]||{},miss=Object.keys(r.values).filter(k=>!mine[k]);
  b+=`<div class="qh">${xL('Seconda verifica della registrazione di ','Zweitkontrolle der Aufzeichnung von ')}${esc(opInfo(r.by).name)}</div><p class="qs">${xL('Guarda ogni punto sul posto e confronta con quanto registrato. Non si ripete l’operazione: si controllano evidenza e valori.','Schau jeden Punkt vor Ort an und vergleiche mit der Aufzeichnung. Die Arbeit wird nicht wiederholt: geprüft werden Evidenz und erfasste Werte.')}</p><table class="pu-ver"><thead><tr><th>${xL('Punto','Prüfpunkt')}</th><th>${xL('Registrato','Erfasst')}</th><th>${xL('Osservato','Beobachtet')}</th><th>${xL('Discrepanza','Abweichung')}</th></tr></thead><tbody>`+
   Object.keys(r.values).map(k=>{const it=v.items.find(i=>i.key===k)||{name:k},rv=r.values[k],m=mine[k];return `<tr class="${m?'seen':''}"><td>${esc(it.name)}</td><td>${rv.recorded==='ok'?'✓ '+xL('conforme','konform'):'✗ '+xL('non conforme','nicht konform')}<br><small>${esc(opInfo(rv.by).initials)} · ${puT(rv.t)}</small>${rv.facts&&rv.facts.length?'<details><summary>'+xL('valori','Werte')+'</summary>'+puFacts(rv.facts)+'</details>':''}</td><td>${m?puFacts(m.obs)+'<small class="okt">✓ '+xL('guardato','angesehen')+'</small>':`<button class="b" data-pi="${k}" ${can?'':'disabled'}>${xL('Guarda','Ansehen')}</button>`}</td><td>${m?`<label class="pu-dc"><input type="checkbox" data-pd="${k}" ${PUI.disc[k]?'checked':''}> ${xL('non corrisponde','stimmt nicht')}</label>`:''}</td></tr>`}).join('')+'</tbody></table>';
  const nd=Object.keys(PUI.disc).filter(k=>PUI.disc[k]).length;
  b+=`<label class="dl" for="pu-note">${xL('Nota sulla discrepanza (obbligatoria se respingi)','Begründung der Abweichung (Pflicht beim Ablehnen)')}</label><textarea id="pu-note" rows="2">${esc(PUI.note)}</textarea>
   <div class="pu-act"><button class="b ok big" id="pu-conf" ${can&&!miss.length&&!nd?'':'disabled'}>${xL('Conferma · visto (simulato)','Bestätigen · Visum (simuliert)')}</button><button class="b ko" id="pu-rej" ${can&&!miss.length&&nd?'':'disabled'}>${xL('Respingi · visto (simulato)','Ablehnen · Visum (simuliert)')}</button></div>
   <p class="qs pu-reason">${miss.length?xL('Niente visto alla cieca: mancano ancora '+miss.length+' punti da guardare','Kein blindes Visum: noch '+miss.length+' Punkte nicht angesehen'):nd?xL('Hai segnato '+nd+' discrepanze: si può solo respingere','Du hast '+nd+' Abweichungen markiert: nur Ablehnen möglich'):''}</p>`}
 /* --- Prüfpunkte --- */
 if(act!=='verify'){if(act==='blocked')b+='<details class="pu-block-checks"><summary>'+xL('Mostra tutti i controlli','Alle Prüfpunkte anzeigen')+'</summary>';b+=`<div class="qh pu-check-title">${active?xL('Controllo','Prüfpunkt')+' '+(v.items.indexOf(selected)+1)+' / '+v.items.length:xL('Punti di controllo','Prüfpunkte')}</div><ul class="pu-items ${active?'pu-focused':''}">`+(active?[selected]:v.items).map(i=>{const sel=PUI.sel===i.key&&i.st==='open',mineOpen=i.st==='open'&&['prep','correct','sign'].includes(act);
   return `<li class="st-${i.st} ${sel?'sel':''}"><div class="pu-row"><i></i><span class="pu-nm"><small class="pu-index">${String(v.items.indexOf(i)+1).padStart(2,'0')} · ${i.st==='ok'?xL('Registrato','Erfasst'):i.st==='ko'?xL('Bloccato','Gesperrt'):xL('Aperto','Offen')}</small>${esc(i.name)}${i.cal?` <small class="pu-cal">${xL('stato di taratura, non taratura','Status prüfen, nicht kalibrieren')}</small>`:''}${i.st==='open'&&i.why?`<small class="pu-re">${xL('da ricontrollare','neu zu prüfen')}: ${esc(i.why)}</small>`:''}</span>
    <span class="pu-by">${i.st==='open'?'':(i.st==='ok'?'✓ ':'✗ ')+esc(opInfo(i.by).initials)+' · '+puT(i.t)}</span>${mineOpen&&!sel?`<button class="b" data-pk="${i.key}" ${can?'':'disabled'}>${xL('Controlla','Prüfen')}</button>`:''}</div>
    ${sel?`<div class="pu-ev"><div class="pu-section">${xL('Dati osservati','Beobachtete Werte')}</div>${puEvidence(i.facts)}<div class="pu-decision"><div class="pu-section">${xL('Decisione sull’apparecchio','Anlage beurteilen')}</div><div class="pu-act"><button type="button" class="b ko" id="pu-ko" ${can?'':'disabled'}>${xL('Registra non conforme','Nicht konform erfassen')}</button><button type="button" class="b ok" id="pu-ok" ${can?'':'disabled'}>${xL('Registra conforme','Konform erfassen')}</button></div></div></div>`:''}</li>`}).join('')+'</ul>';if(act==='blocked')b+='</details>'}
 if(act==='impact')b+=`<div class="note w"><b>${esc(n.why||'')}</b><br>${xL('Lo strumento era fuori taratura: cosa si fa oltre alla nuova taratura?','Das Instrument war ausserhalb der Kalibrierung: was ist ausser der neuen Kalibrierung zu tun?')}</div><div class="opts">${[1,0,2].map(i=>`<button class="opt" data-im="${i}" ${can?'':'disabled'}><u></u><span>${esc(xL(...PL_IMPACT[i]))}</span></button>`).join('')}</div>`;
 if(act==='sign')b+=`<div class="pu-act"><button class="b big acc" id="pu-sign" ${can?'':'disabled'}>${xL('Visto (simulato): eseguito','Visum (simuliert): durchgeführt')}</button></div>`;
 /* --- Inbetriebnahme --- */
 const why=v.canCommission?(can?'':xL('sul posto','vor Ort')):(v.blockers[0]||'');
 if(!active&&act!=='done'&&act!=='blocked')b+=`<div class="pu-com ${v.canCommission?'on':''}"><button class="b big ${v.canCommission?'ok':''}" id="pu-com" ${v.canCommission&&can?'':'disabled'}>${xL('Messa in uso per il lotto SIM-0001','Inbetriebnahme für Charge SIM-0001')}</button><span>${v.canCommission?xL('Pronto: tutti i requisiti soddisfatti','Bereit: alle Voraussetzungen erfüllt'):esc(why)}</span></div>`;
 else if(act==='done')b+=`<div class="note g">${xL('In uso dal ','In Gebrauch seit ')}${puT(v.com&&v.com.t)} · ${puWho(v.com&&v.com.by)}</div>`;
 const lb=(FLD.logb[id]||[]).slice(-3);if(!active&&lb.length)b+=`<details class="pu-log"><summary>${xL('Logbook dell’apparecchio','Logbuch der Anlage')}</summary><table class="facts">${lb.map(l=>`<tr><td>${typeof dts==='function'?dts(l.t):''}</td><td>${esc(t(l.txt))} · ${esc(l.by)}</td></tr>`).join('')}</table></details>`;
 if(!active)b+=`<p class="qs pu-sim">${xL('Visto = firma simulata (sigla e ora), non una firma elettronica qualificata.','Visum = simulierte Signatur (Kürzel und Zeit), keine qualifizierte elektronische Unterschrift.')}</p>`;
 /* card() runs the previous onClose even on a redraw. Do not clear this panel's live state. */
 PUI.drawing=true;try{card({refreshKey:'plant:'+id,title:id+' · '+t(v.eq.name),sub:xL('Pannello dell’apparecchio','Anlagen-Panel')+(PUI.from==='tab'?' · Tablet':''),wide:true,body:b,btns:[...(!here&&MODE!=='exam'&&act!=='done'?[{l:xL('Mostrami la strada','Zeig mir den Weg'),fn:()=>{wayTo('tag:'+id)}}]:[]),{l:xL('Chiudi','Schliessen'),c:'big'}],onClose:puReset,after:()=>puBind(id)});}finally{PUI.drawing=false}
 const bd=$('#card .cbd');if(bd)bd.scrollTop=sc;$('#card .cbox').classList.add('pu');PUI.evn=(FLD.plant&&FLD.plant.evn)||0;PUI.sig=puSig(id);return true}
const gmBlockedExceptCard=()=>!$('#dlg').hidden||!$('#modal').hidden||!$('#brdoc').hidden;
const puSig=id=>{const v=eqView(id);return v?[v.status,v.items.map(i=>i.st+i.by).join(),v.record&&v.record.status,JSON.stringify(v.inspected),puNear(id),gmBlockedExceptCard(),plantNext(id)?.act,JSON.stringify(puWaitState(id,plantNext(id)||{},v.record,v)),JSON.stringify(Object.keys(FLD.fix||{}).filter(k=>k.endsWith('@'+id)).map(k=>[k,FLD.fix[k].st,Math.ceil(FLD.fix[k].left||0)])),(typeof DV!=='undefined'?DV:[]).map(d=>d.n+':'+d.st).join(','),MODE,LANG].join('|'):''};
function puMsg(r){if(!r)return;if(r.msg)toast(r.msg);if(r.ok&&typeof gmSave==='function')gmSave()}
/* Use the identity and item key of the rendered card, not a global selection that another
   close/redraw callback may have cleared. Never act on a stale or covered card. */
function puDecision(id,me,value,key){
 if(PUI.busy||!puOwn(id))return;PUI.busy=true;try{
 const marker=$('#card [data-pu-eq]'),rendered=marker.dataset.puKey||'';
 key=key||rendered;if(!key||key!==rendered)return;
 const v=eqView(id),n=plantNext(id,me),it=v&&v.items.find(i=>i.key===key&&i.st==='open');
 PUI.id=id;PUI.sel=key;
 const reject=msg=>{PUI.feedback={ok:false,msg};plantPanel(id);const bd=$('#card .cbd');if(bd)bd.scrollTop=0};
 if(!it||!n||!['prep','correct','sign'].includes(n.act))return reject(xL('Lo stato è cambiato. Segui il prossimo passo indicato.','Der Anlagenstatus hat sich geändert. Folge dem angezeigten nächsten Schritt.'));
 if(!puNear(id))return reject(xL('Controlla sul posto.','Prüfung nur direkt an der Anlage möglich.'));
 if(gmBlockedExceptCard())return reject(xL('Chiudi la finestra sovrapposta.','Schliesse zuerst das andere geöffnete Fenster.'));
 const kind=typeof crKind==='function'?crKind(it.k||it.key):null;
 if(kind&&typeof crLocked==='function'&&crLocked(kind))return reject(xL('Completa prima gli esempi.','Löse zuerst beide Übungsbeispiele.'));
 const r=eqCheck(id,it.key,me,value);PUI.feedback={ok:r.ok&&value==='ok',msg:r.msg||''};
 if(r.ok){if(kind&&typeof crCount==='function')crCount(kind);PUI.sel=null;
  if(value==='ok'&&MODE==='guided'){const a=plantNext(id,me),next=eqView(id).items.find(i=>i.st==='open');if(a&&['prep','correct'].includes(a.act)&&next)PUI.sel=next.key}}
 if(typeof gmSave==='function')gmSave();if(typeof sfx==='function')sfx(r.ok?'click':'fail');
 plantPanel(id);const bd=$('#card .cbd');if(bd)bd.scrollTop=0;
 }finally{PUI.busy=false}
}
function puBind(id){const me=plantMe(),key=PUI.sel,re=()=>plantPanel(id);
 $$('#card [data-pk]').forEach(b=>b.onclick=()=>{if(!puOwn(id)||b.disabled)return;PUI.id=id;PUI.sel=b.dataset.pk;PUI.feedback=null;re()});
 if($('#pu-back'))$('#pu-back').onclick=()=>{if(!puOwn(id))return;PUI.id=id;PUI.sel=null;PUI.feedback=null;re();const bd=$('#card .cbd');if(bd)bd.scrollTop=0};
 if($('#pu-dev'))$('#pu-dev').onclick=()=>{if(!puOwn(id))return;const d=DV.find(d=>d.st==='aperta'&&String(d.msg).startsWith(id+':'));closeCard();if(d)cardDev(d);else{gmTablet(true);ttab('dev')}};
 if($('#pu-radio'))$('#pu-radio').onclick=()=>{if(!puOwn(id))return;closeCard();gmPhone(id)};
 if($('#pu-ok'))$('#pu-ok').onclick=()=>puDecision(id,me,'ok',key);
 if($('#pu-ko'))$('#pu-ko').onclick=()=>puDecision(id,me,'ko',key);
 $$('#card [data-im]').forEach(b=>b.onclick=()=>{puMsg(eqImpact(id,me,+b.dataset.im));re()});
 if($('#pu-sign'))$('#pu-sign').onclick=()=>{puMsg(eqSign1(id,me));re()};
 if($('#pu-v2-request'))$('#pu-v2-request').onclick=()=>{if(!puOwn(id)||typeof crewRequestVerify!=='function')return;puMsg(crewRequestVerify(id));re()};
 if($('#pu-v2-resume'))$('#pu-v2-resume').onclick=()=>{if(!puOwn(id)||!SIM.paused)return;setSpeed(SIM.speed||1);re()};
 if($('#pu-com'))$('#pu-com').onclick=()=>{const r=eqCommission(id,me);puMsg(r);if(r.ok&&typeof sfx==='function')sfx('ok');re()};
 $$('#card [data-pi]').forEach(b=>b.onclick=()=>{const v=eqView(id);if(v.record){const r=eqInspect(v.record.id,b.dataset.pi,me);if(!r.ok)toast(r.msg)}re()});
 $$('#card [data-pd]').forEach(c=>c.onchange=()=>{PUI.disc[c.dataset.pd]=c.checked;PUI.note=$('#pu-note')?$('#pu-note').value:PUI.note;re()});
 if($('#pu-note'))$('#pu-note').oninput=e=>{PUI.note=e.target.value};
 const vr=(res)=>{const v=eqView(id);if(!v.record)return;const D=Object.keys(PUI.disc).filter(k=>PUI.disc[k]).map(k=>({k,note:PUI.note}));const r=eqVerify(v.record.id,me,res,D);puMsg(r);if(r.ok){PUI.disc={};PUI.note=''}re()};
 if($('#pu-conf'))$('#pu-conf').onclick=()=>vr('confirmed');if($('#pu-rej'))$('#pu-rej').onclick=()=>vr('rejected')}
/* offenes Panel folgt der Welt (Kollege bestätigt, Punkt läuft ab, man geht weg) */
/* Never replace the pressed button between pointerdown and click. */
let puPointer=null,puRelease=0,puWatch=0;
if(typeof document!=='undefined'&&document.addEventListener){document.addEventListener('pointerdown',e=>{if(e.target.closest&&e.target.closest('#card .cbox.pu')){clearTimeout(puRelease);clearTimeout(puWatch);puPointer=e.pointerId;puWatch=setTimeout(()=>{puPointer=null},5000)}},true);document.addEventListener('pointerup',e=>{if(puPointer===e.pointerId){clearTimeout(puWatch);puRelease=setTimeout(()=>{puPointer=null},80)}},true);document.addEventListener('pointercancel',()=>{puPointer=null},true);window.addEventListener('blur',()=>{puPointer=null})}
function puTick(){if(PUI.drawing||PUI.busy)return;const marker=$('#card [data-pu-eq]');if($('#card').hidden||!marker){puReset();return}if(puPointer!==null||document.activeElement&&document.activeElement.id==='pu-note')return;const id=marker.dataset.puEq;if(!plOn()||!EQ[id])return;if(PUI.id!==id){PUI.id=id;PUI.sel=marker.dataset.puKey||null;PUI.sig=''}const s=puSig(id);if(s!==PUI.sig)plantPanel(id)}

/* ---------- Tablet: Reiter «Anlagen» (Ausrüstungsliste) ---------- */
/* Decorative equipment categories, never evidence of identity or condition. */
function puArt(id){const eq=EQ[id],key=id==='HY1'?'hydro':eq&&eq.cls,a=typeof ASSET!=='undefined'&&ASSET['bio_eq_'+key];return typeof a==='string'&&a.startsWith('data:image/webp;base64,')?`<img class="pu-equip-art" src="${a}" alt="" aria-hidden="true" loading="lazy" decoding="async">`:''}
function puEquipmentHTML(rows){return '<div class="pu-equip-grid">'+rows.map(r=>{const v=eqView(r.id),total=v?.items?.length||0,count=v?.items?.filter(i=>i.st==='ok').length||0,n=plantNext(r.id)||{},w=v?puWaitState(r.id,n,v.record,v):null;return `<button type="button" class="pu-equip-card" data-eqp="${esc(r.id)}"><span class="pu-equip-identity">${puArt(r.id)}<span class="pu-equip-top"><b>${esc(r.id)}</b><span class="pu-equip-name">${esc(t(EQ[r.id].name))}</span><span class="pu-badge s-${r.status}">${r.status==='checked'?xL('Seconda verifica','Zweitkontrolle'):puSt(r.status)}</span></span></span>${w?`<span class="pu-equip-next">${esc(w.safety?xL('Blocco sicurezza','Sicherheitsblockierung'):w.paused?xL('Simulazione in pausa','Simulation pausiert'):w.who+' · '+(w.stage==='queue'?xL('in coda','angefragt'):w.stage==='travel'?xL('in arrivo','unterwegs'):xL('verifica sul posto','prüft vor Ort')))} · ${w.count}/${w.total}</span>`:''}<small>${esc(t(FLOORN[r.fl]))} · ${count}/${total} ${xL('punti eseguiti','Prüfpunkte erfasst')}</small><span class="pu-equip-track"><i style="width:${total?100*count/total:0}%"></i></span><span class="pu-equip-sign"><span>${xL('Eseguito','Durchgeführt')}: ${r.done?esc(opInfo(r.done.by).initials)+' '+puT(r.done.t):'–'}</span><span>${xL('Verificato','Geprüft')}: ${r.ver?(r.ver.res==='rejected'?'✗ ':'')+esc(opInfo(r.ver.by).initials)+' '+puT(r.ver.t):'–'}</span></span></button>`}).join('')+'</div>'}
let puEquipPressed=null,puEquipRelease=0;
document.addEventListener('pointerdown',e=>{const b=e.target.closest?.('#brw [data-eqp]');if(b){puEquipPressed=b;clearTimeout(puEquipRelease)}},true);
document.addEventListener('pointerup',()=>{puEquipRelease=setTimeout(()=>{puEquipPressed=null},80)},true);
document.addEventListener('pointercancel',()=>{puEquipPressed=null},true);
window.addEventListener('blur',()=>{puEquipPressed=null});
function puEquipmentUpdate(el,html){if(el.dataset.h===html||puEquipPressed&&el.contains(puEquipPressed))return;
 const tmp=document.createElement('div');tmp.innerHTML=html;const old=[...el.querySelectorAll('[data-eqp]')],next=[...tmp.querySelectorAll('[data-eqp]')];
 if(old.length&&old.length===next.length&&old.every((b,i)=>b.dataset.eqp===next[i].dataset.eqp)){old.forEach((b,i)=>{if(b.innerHTML!==next[i].innerHTML)b.innerHTML=next[i].innerHTML});const p=el.querySelector('.pu-equip-summary'),q=tmp.querySelector('.pu-equip-summary');if(p&&q)p.textContent=q.textContent}
 else{el.innerHTML=html;el.querySelectorAll('[data-eqp]').forEach(b=>b.onclick=()=>plantPanel(b.dataset.eqp,'tab'))}
 el.dataset.h=html}
function puList(){const el=$('#tt-eqp');if(!el)return;if(!plOn()){el.innerHTML='';delete el.dataset.h;return}const rows=plantRow();puEquipmentUpdate(el,`<div class="pu-list"><h3>${xL('Elenco dell’attrezzatura','Ausrüstungsliste')} · PO-4471</h3><small class="pu-art-note">${xL('Immagini illustrative; verifica sempre il cartellino sul posto.','Illustrative Anlagenkategorien; immer das Statusschild vor Ort prüfen.')}</small><p class="pu-equip-summary">${rows.filter(r=>r.status==='in-use').length} / ${rows.length} ${xL('in uso','in Gebrauch')}</p>${puEquipmentHTML(rows)}</div>`)}
/* Batch Record: same live equipment tiles, no squeezed four-column table. */
function puRow(){const s=ST[SIM.stepI],box=$('#step');if(!s||s.id!=='A2'||!box||!plOn())return;let tb=$('#pu-a2');
 if(!tb){const ul=box.querySelector('ul.req');tb=document.createElement('div');tb.id='pu-a2';if(ul)ul.replaceWith(tb);else{const p=box.querySelector('.par');(p||box.firstChild).after(tb)}}
 const rows=plantRow();puEquipmentUpdate(tb,`<p class="pu-equip-summary">${rows.filter(r=>r.status==='in-use').length} / ${rows.length} ${xL('in uso','in Gebrauch')}</p>`+puEquipmentHTML(rows))}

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
 /* P0 (browser-wb1-criteria, a49edaf): the open panel was refreshed only from updateUI (player actions). The second check is completed by the
    simulated colleague in the background, so the panel kept "Zweitkontrolle angefragt 0/4" and a disabled commission button while the model
    was 'ready'. The open panel now also compares its signature from the frame loop, 4x per second of frame time (signature only, redraw on change). */
 if(typeof worldPost==='function'){const wpP=worldPost;worldPost=function(dt){wpP.apply(this,arguments);PUI.acc=(PUI.acc||0)+(dt||0);if(PUI.acc>=.25){PUI.acc=0;try{if(!$('#card').hidden&&$('#card [data-pu-eq]'))puTick()}catch(e){console.error('plant ui',e)}}}}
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

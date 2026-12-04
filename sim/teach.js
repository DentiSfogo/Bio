/* ---------- Teaching layer for on-site conformity checks (V3) ----------
   Every "Konform / Nicht konform" card (cardInsp) becomes a short reasoning exercise instead of a guess:
   1 what am I checking, 2 where is the evidence, 3 why it matters, 4 the documented simulation criterion,
   5 compare actual with expected line by line, 6 what to do when something does not conform.
   Guided (level 0): full explanation, gauges, per-line feedback. Practice (level 1): criterion and gauges,
   feedback only after the decision. Exam (level 2): original card, no hints.
   Limits are the simulation's own values printed on the card (field.js INSP), not site SOP values. */
const TQ={log:{}};
const tqL=(it,de)=>acL(it,de);
/* per-check lesson: what / where / why / if-not-ok; rows: tip per fact label (Italian source key) */
const TQX={
 doc:{what:tqL('Che ordine e batch record siano gli stessi documenti validi.','Ob Auftrag und Batch Record dieselben gültigen Dokumente sind.'),
  where:tqL('Ordine di produzione · frontespizio del batch record','Produktionsauftrag · Deckblatt des Batch Records'),
  why:tqL('Una versione vecchia può avere altre quantità o limiti. Lotto sbagliato = scambio.','Eine alte Version kann andere Mengen oder Grenzen haben. Falsche Charge = Verwechslung.'),
  rule:tqL('Ogni dato deve essere identico su ordine e batch record.','Jede Angabe muss auf Auftrag und Batch Record identisch sein.')},
 util:{what:tqL('Che i servizi di reparto siano disponibili e dentro i limiti prima di iniziare.','Ob die Betriebsmedien vor dem Start verfügbar und innerhalb der Grenzen sind.'),
  where:tqL('DCS in sala controllo · pagina «Servizi»','DCS in der Leitwarte · Seite «Medien»'),
  why:tqL('Senza azoto niente inertizzazione, senza freddo o vuoto il processo non è controllabile.','Ohne Stickstoff keine Inertisierung, ohne Kühlung oder Vakuum ist der Prozess nicht beherrschbar.'),
  rule:tqL('«min» = il valore deve essere uguale o superiore. «max» = uguale o inferiore. Un solo valore fuori = non conforme.','«min» = der Wert muss gleich oder höher sein. «max» = gleich oder tiefer. Ein einziger Wert ausserhalb = nicht konform.')},
 'saf:HY1':{what:tqL('Che i dispositivi di sicurezza dell’idrogenazione siano integri e attivi.','Ob die Sicherheitseinrichtungen der Hydrierung intakt und aktiv sind.'),
  where:tqL('Zona HY1 · disco di rottura, valvola di sicurezza, rilevatori H₂','Zone HY1 · Berstscheibe, Sicherheitsventil, H₂-Melder'),
  why:tqL('L’idrogeno è estremamente infiammabile: questi dispositivi evitano esplosioni e sovrapressione.','Wasserstoff ist hochentzündlich: diese Einrichtungen verhindern Explosion und Überdruck.'),
  rule:tqL('Ogni dispositivo deve essere integro, piombato e senza guasti.','Jede Einrichtung muss intakt, plombiert und ohne Störung sein.')},
 cloth:{what:tqL('Che la tela filtrante della centrifuga sia integra.','Ob das Filtertuch der Zentrifuge intakt ist.'),where:tqL('Centrifuga Z1 aperta','Zentrifuge Z1, geöffnet'),
  why:tqL('Un foro fa passare i cristalli nel filtrato: perdita di resa.','Ein Loch lässt Kristalle ins Filtrat: Ausbeuteverlust.'),
  rule:tqL('Nessun foro, strappo o piega; fissaggio in sede.','Kein Loch, Riss oder Falte; Befestigung sitzt.')},
 cart:{what:tqL('Che le cartucce filtranti siano montate e a tenuta.','Ob die Filterkerzen montiert und dicht sind.'),where:tqL('Filtro F1 aperto','Filter F1, geöffnet'),
  why:tqL('Una guarnizione fuori sede crea un by-pass: il carbone attivo passa nella soluzione.','Eine verrutschte Dichtung erzeugt einen Bypass: Aktivkohle gelangt in die Lösung.'),
  rule:tqL('Tutte le guarnizioni in sede, corpo chiuso.','Alle Dichtungen sitzen, Gehäuse geschlossen.')},
 plate:{what:tqL('Che il fondo filtrante della nutsche sia integro e teso.','Ob der Filterboden der Nutsche intakt und gespannt ist.'),where:tqL('Nutsche N1','Nutsche N1'),
  why:tqL('Un bordo sollevato fa passare prodotto non filtrato.','Ein angehobener Rand lässt ungefiltertes Produkt durch.'),rule:tqL('Tela integra e tesa, porta chiusa.','Tuch intakt und gespannt, Tür geschlossen.')},
 sieve:{what:tqL('Che la rete del setaccio sia integra.','Ob das Siebgewebe intakt ist.'),where:tqL('Setaccio S1','Sieb S1'),
  why:tqL('Un filo mancante può essere finito nel prodotto: corpo estraneo.','Ein fehlender Draht kann im Produkt gelandet sein: Fremdkörper.'),rule:tqL('Nessun filo rotto o mancante.','Kein gebrochener oder fehlender Draht.')},
 cal:{what:tqL('Che lo strumento sia tarato e la taratura sia ancora valida oggi.','Ob das Messgerät kalibriert und die Kalibrierung heute noch gültig ist.'),where:tqL('Bollino di taratura sullo strumento','Kalibrierkleber am Messgerät'),
  why:tqL('Uno strumento scaduto può misurare sbagliato senza che nessuno se ne accorga.','Ein abgelaufenes Gerät kann falsch messen, ohne dass es jemand merkt.'),
  rule:tqL('«Valido fino» deve essere uguale o dopo la data di oggi.','«Gültig bis» muss gleich oder nach dem heutigen Datum sein.')}};
const TQ_ROW={
 'Azoto di rete':tqL('Inertizza reattori e centrifuga: niente ossigeno con i solventi.','Inertisiert Reaktoren und Zentrifuge: kein Sauerstoff zusammen mit Lösemitteln.'),
 'Idrogeno, pacco bombole':tqL('Gas di reazione dell’idrogenazione.','Reaktionsgas der Hydrierung.'),
 'Acqua purificata, conducibilità a 25 °C':tqL('Conducibilità alta = troppi sali disciolti nell’acqua.','Hohe Leitfähigkeit = zu viele gelöste Salze im Wasser.'),
 'Acqua purificata, TOC':tqL('Carbonio organico totale: misura le impurezze organiche.','Gesamter organischer Kohlenstoff: misst organische Verunreinigungen.'),
 'Bollino di taratura':tqL('Confronta «valido fino» con la data di oggi.','«Gültig bis» mit dem heutigen Datum vergleichen.'),
 'Batch record master richiesto dall’ordine':tqL('Confronta con la versione stampata qui sotto.','Mit der gedruckten Version darunter vergleichen.'),
 'Batch record stampato':tqL('Deve avere la stessa versione richiesta dall’ordine.','Muss dieselbe Version haben wie vom Auftrag verlangt.')};
function tqKey(id){return TQX[id]?id:id.startsWith('cal:')?'cal':id.startsWith('cloth')?'cloth':id.startsWith('cart')?'cart':id.startsWith('plate')?'plate':id.startsWith('sieve')?'sieve':null}
const tqNum=s=>parseFloat(String(s).replace('−','-').replace(',','.'));
/* "6,2 barg · min 5,0" → {v,u,kind,lim} */
function tqParse(s){const m=String(s).match(/^([−-]?\d+(?:,\d+)?)\s*([^·]*?)\s*·\s*(min|max)\s*([\d,]+)/);return m?{v:tqNum(m[1]),vs:m[1],u:m[2].trim(),kind:m[3],lim:tqNum(m[4]),ls:m[4]}:null}
function tqGauge(p,guided){const top=Math.max(p.kind==='min'?p.lim*2:p.lim*1.6,p.v*1.15,1),pc=x=>Math.max(0,Math.min(100,x/top*100));
 const okFrom=p.kind==='min'?pc(p.lim):0,okTo=p.kind==='min'?100:pc(p.lim);
 return `<div class="tq-g" role="img" aria-label="${esc(p.vs+' '+p.u+' · '+p.kind+' '+p.ls)}"><div class="tq-gt"><i class="tq-zone" style="left:${okFrom}%;width:${okTo-okFrom}%"></i><i class="tq-lim" style="left:${pc(p.lim)}%"><b>${p.kind} ${esc(p.ls)}</b></i><i class="tq-val" style="left:${pc(p.v)}%"></i></div>
  ${guided?`<p class="tq-cmp">${acL('Ist','Ist')} <b>${esc(p.vs)}</b> ${esc(p.u)} · ${acL('deve essere','muss')} ${p.kind==='min'?'≥':'≤'} <b>${esc(p.ls)}</b> ${acL('','sein')}</p>`:''}</div>`}
/* production order vs batch record: two documents side by side, the player confirms each pair */
function tqFocus(box,ans){const body=box.querySelector('.cbd'),list=body.querySelector('.tq-rows'),rows=Array.from(list?.querySelectorAll('.tq-r')||[]);if(!rows.length)return;
 const nav=document.createElement('section');nav.className='tq-flow';nav.innerHTML=`<div class="tq-flow-head"><b>${acL('Verifica','Prüfung')}</b><span data-tq-count></span></div><div class="tq-flow-rail" role="group" aria-label="${acL('Punti di verifica','Prüfpunkte')}">${rows.map((r,i)=>`<button type="button" data-tq-jump="${i}" aria-label="${esc(r.querySelector('.tq-rh span').textContent)}">${i+1}</button>`).join('')}</div>`;
 const actions=document.createElement('div');actions.className='tq-flow-actions';actions.innerHTML=`<button type="button" class="b" data-tq-prev>${acL('Indietro','Zurück')}</button><button type="button" class="b" data-tq-next>${acL('Avanti','Weiter')} →</button>`;
 body.insertBefore(nav,body.firstChild);const lesson=box.classList.contains('tq-docs')&&body.querySelector('.tq-les');if(lesson){const details=document.createElement('details');details.className='tq-context';const summary=document.createElement('summary');summary.textContent=acL('Criteri e contesto','Prüfkriterien und Kontext');lesson.before(details);details.append(summary,lesson)}list.after(actions);box.classList.add('tq-focus');let pos=0;
 const answered=i=>Object.prototype.hasOwnProperty.call(ans,i);
 const draw=()=>{const n=rows.filter((r,i)=>answered(i)).length;nav.querySelector('[data-tq-count]').textContent=n+' / '+rows.length+' '+acL('valutati','beurteilt');rows.forEach((r,i)=>{r.hidden=i!==pos;r.querySelectorAll('[data-tq]').forEach(b=>b.setAttribute('aria-pressed',String(answered(i)&&ans[i]===(b.dataset.tq==='1'))))});nav.querySelectorAll('[data-tq-jump]').forEach((b,i)=>{b.classList.toggle('active',i===pos);b.classList.toggle('done',answered(i));b.setAttribute('aria-current',i===pos?'step':'false');b.textContent=answered(i)?'✓':i+1});actions.querySelector('[data-tq-prev]').disabled=pos===0;const next=actions.querySelector('[data-tq-next]');next.disabled=!answered(pos)||n===rows.length;next.textContent=n===rows.length?acL('Verifica completata','Prüfpunkte vollständig'):acL('Prossimo punto','Nächster Prüfpunkt')+' →';body.querySelectorAll('.tq-df').forEach(e=>e.classList.toggle('hl',Number(e.dataset.p)===pos));box.querySelector('.cft')?.classList.toggle('tq-ready',n===rows.length)};
 const go=i=>{pos=i;draw();rows[pos].scrollIntoView({block:'nearest'})};nav.querySelectorAll('[data-tq-jump]').forEach((b,i)=>b.onclick=()=>go(i));actions.querySelector('[data-tq-prev]').onclick=()=>{if(pos>0)go(pos-1)};actions.querySelector('[data-tq-next]').onclick=()=>{const i=rows.findIndex((r,i)=>i>pos&&!answered(i));const j=i<0?rows.findIndex((r,i)=>!answered(i)):i;if(j>=0&&answered(pos))go(j)};list.addEventListener('click',e=>{if(e.target.closest('[data-tq]'))draw()});draw();}
function tqDoc(box,I){const guided=MODE==='guided',F=I.facts(),X=TQX.doc;box.classList.add('wide','tq','tq-docs');
 const ver=s=>String(s).split(' ').pop(),P=[
  {k:acL('Prodotto','Produkt'),a:'Paracetamol',b:'Paracetamol (APAP)',ok:true,tip:acL('Stesso principio attivo su entrambi.','Gleicher Wirkstoff auf beiden.')},
  {k:acL('Lotto','Charge'),a:F[1][1],b:F[2][1],ok:F[1][1]===F[2][1],tip:acL('Il numero di lotto deve essere identico, cifra per cifra.','Die Chargennummer muss Ziffer für Ziffer identisch sein.')},
  {k:acL('Versione del batch record','Version des Batch Records'),a:F[3][1],b:F[4][1],ok:!F[3][2],tip:acL('L’ordine chiede una versione: quella stampata deve essere la stessa.','Der Auftrag verlangt eine Version: die gedruckte muss dieselbe sein.')},
  {k:acL('Pagine','Seiten'),a:'—',b:F[5][1],ok:!F[5][2],tip:acL('Pagine numerate «1 di n», nessuna mancante.','Seiten nummeriert «1 von n», keine fehlt.')}];
 const fld=(i,v)=>`<div class="tq-df" data-p="${i}"><small>${esc(P[i].k)}</small><b>${esc(v)}</b></div>`;
 box.querySelector('.cbd').innerHTML=`<div class="tq-les"><div><small>${acL('Cosa controllo','Was prüfe ich?')}</small><p>${esc(X.what)}</p></div><div class="tq-rule"><small>${acL('Criterio','Kriterium')}</small><p>${esc(X.rule)}</p></div></div>
  <div class="tq-paper2"><article class="tq-paper"><header><small>${acL('Ordine di produzione','Produktionsauftrag')}</small><b>PO-4471</b></header>${fld(0,P[0].a)}${fld(1,P[1].a)}${fld(2,P[2].a)}<footer>${acL('Pianificazione · rilasciato','Planung · freigegeben')}</footer></article>
   <article class="tq-paper br"><header><small>Batch Record · ${acL('frontespizio','Deckblatt')}</small><b>MBR-SIM-APAP-001</b></header>${fld(0,P[0].b)}${fld(1,P[1].b)}${fld(2,ver(P[2].b))}${fld(3,P[3].b)}<footer>${acL('Pagina','Seite')} 1 / 14</footer></article></div>
  <button class="b tq-zoombtn" type="button">${acL('Modalità lettura','Lesemodus')}</button>
  <ol class="tq-rows tq-pairs">${P.map((p,i)=>`<li class="tq-r" data-i="${i}"><div class="tq-rh"><span>${esc(p.k)}</span><strong>${esc(p.a==='—'?p.b:p.a+'  ↔  '+(i===2?ver(p.b):p.b))}</strong></div>${guided?`<p class="tq-tip">${esc(p.tip)}</p>`:''}
   <div class="tq-ch"><button class="b tq-y" data-tq="1">${i===3?acL('Completo','Vollständig'):acL('Coincide','Stimmt überein')}</button><button class="b tq-n" data-tq="0">${i===3?acL('Manca qualcosa','Fehlt etwas'):acL('Diverso','Weicht ab')}</button></div><p class="tq-fb" aria-live="polite"></p></li>`).join('')}</ol>
  <details class="tq-nc"><summary>${acL('Se qualcosa non coincide','Wenn etwas nicht übereinstimmt')}</summary><p>${acL('Non iniziare e non correggere a mano. «Non conforme», poi avvisa la pianificazione (T).','Nicht beginnen und nicht von Hand korrigieren. «Nicht konform», dann die Planung informieren (T).')}</p></details>`;
 const fin=[...box.querySelectorAll('.cft button[data-cb]')];fin.forEach(b=>b.disabled=true);const st={ans:{}};
 box.querySelector('.tq-zoombtn').onclick=()=>box.classList.toggle('tq-zoom');
 box.querySelectorAll('.tq-r').forEach(li=>{const i=+li.dataset.i;li.addEventListener('pointerenter',()=>box.querySelectorAll(`.tq-df[data-p="${i}"]`).forEach(x=>x.classList.add('hl')));li.addEventListener('pointerleave',()=>box.querySelectorAll('.tq-df.hl').forEach(x=>x.classList.remove('hl')));
  li.querySelectorAll('.tq-ch button').forEach(b=>b.onclick=()=>{const v=b.dataset.tq==='1';st.ans[i]=v;li.querySelectorAll('.tq-ch button').forEach(x=>x.classList.toggle('on',x===b));li.classList.remove('tq-good','tq-bad');
   box.querySelectorAll('.tq-df.hl').forEach(x=>x.classList.remove('hl'));box.querySelectorAll(`.tq-df[data-p="${i}"]`).forEach(x=>x.classList.add('hl'));
   const fb=li.querySelector('.tq-fb');if(guided){const ok=v===P[i].ok;li.classList.add(ok?'tq-good':'tq-bad');fb.textContent=ok?acL('Giusto.','Richtig.'):acL('Guarda di nuovo i due documenti: ','Schau beide Dokumente nochmals an: ')+P[i].tip}else fb.textContent='';
   if(Object.keys(st.ans).length===P.length)fin.forEach(x=>x.disabled=false)})});
 tqFocus(box,st.ans);
 fin.forEach(b=>b.addEventListener('click',()=>{let r=0;P.forEach((p,i)=>{if(st.ans[i]===p.ok)r++});TQ.log.doc={right:r,n:P.length,mode:MODE,t:SIM.t};FLD.tq=TQ.log},true))}
function tqRender(id){const I=INSP[id];if(!I||MODE==='exam'||FLD.judged[id])return;const box=$('#card .cbox');if(!box)return;
 if(id==='doc')return tqDoc(box,I);if(id==='util')box.classList.add('tq-hmi');
 const guided=MODE==='guided',k=tqKey(id),X=k?TQX[k]:null,F=I.facts();box.classList.add('wide','tq');
 const tbl=box.querySelector('.cbd table.facts');if(!tbl)return;
 const rows=F.map((f,i)=>{const p=tqParse(f[1]),tip=TQ_ROW[f[0]];return `<li class="tq-r" data-i="${i}"><div class="tq-rh"><span>${esc(t(f[0]))}</span><strong>${esc(f[1])}</strong></div>
   ${p?tqGauge(p,guided):''}${guided&&tip?`<p class="tq-tip">${esc(tip)}</p>`:''}
   <div class="tq-ch" role="group" aria-label="${esc(t(f[0]))}"><button class="b tq-y" data-tq="1">${acL('Va bene','Passt')}</button><button class="b tq-n" data-tq="0">${acL('Non va','Passt nicht')}</button></div><p class="tq-fb" aria-live="polite"></p></li>`}).join('');
 const lesson=X?`<div class="tq-les"><div><small>${acL('Cosa controllo','Was prüfe ich?')}</small><p>${esc(X.what)}</p></div><div><small>${acL('Dove','Wo ist der Nachweis?')}</small><p>${esc(X.where)}</p></div>
   ${guided?`<div><small>${acL('Perché','Warum?')}</small><p>${esc(X.why)}</p></div>`:''}<div class="tq-rule"><small>${acL('Criterio','Kriterium')}</small><p>${esc(X.rule)}</p><em>${acL('Fonte: specifica del simulatore (valori sulla scheda). Non è una SOP di sito.','Quelle: Simulator-Vorgabe (Werte auf der Karte). Keine Standort-SOP.')}</em></div></div>`:'';
 tbl.outerHTML=`<div class="tq-live"><div><b>${acL('Valori osservati','Beobachtete Werte')}</b><span id="tq-progress-label">0 / ${F.length}</span></div><div class="tq-track"><i id="tq-progress-bar" style="width:0%"></i></div></div>${lesson?`<details class="tq-context"${guided?' open':''}><summary>${acL('Criteri e contesto','Prüfkriterien und Kontext')}</summary>${lesson}</details>`:''}<ol class="tq-rows">${rows}</ol>
  <p class="tq-step">${guided?acL('1 Valuta ogni riga · 2 Decidi per l’insieme','1 Jede Zeile beurteilen · 2 Gesamtentscheid treffen'):acL('Valuta ogni riga, poi decidi.','Jede Zeile beurteilen, dann entscheiden.')}</p>
  <details class="tq-nc"><summary>${acL('Se qualcosa non va','Wenn etwas nicht passt')}</summary><p>${acL('Non usare e non riparare da solo. Scegli «Non conforme»: si apre la deviazione. Avvisa via radio (T) chi è indicato.','Nicht verwenden und nicht selbst beheben. «Nicht konform» wählen: die Abweichung wird eröffnet. Über Funk (T) die angegebene Stelle informieren.')}</p></details>
  ${guided&&X&&typeof uxSay==='function'?`<button class="b tq-alex">${acL('Alex spiega','Alex erklärt')}</button>`:''}`;
 const fin=[...box.querySelectorAll('.cft button[data-cb]')];fin.forEach(b=>{b.disabled=true;b.title=acL('Prima valuta ogni riga','Zuerst jede Zeile beurteilen')});
 const st={ans:{},right:0};
 const showProgress=()=>{const n=Object.keys(st.ans).length;box.querySelector('#tq-progress-label').textContent=n+' / '+F.length;box.querySelector('#tq-progress-bar').style.width=(F.length?100*n/F.length:0)+'%'};
 box.querySelectorAll('.tq-r').forEach(li=>{const i=+li.dataset.i,truth=!F[i][2];li.querySelectorAll('.tq-ch button').forEach(b=>b.onclick=()=>{const v=b.dataset.tq==='1';st.ans[i]=v;
   li.querySelectorAll('.tq-ch button').forEach(x=>x.classList.toggle('on',x===b));li.classList.remove('tq-good','tq-bad');
   const fb=li.querySelector('.tq-fb');if(guided){const ok=v===truth;li.classList.add(ok?'tq-good':'tq-bad');
    const p=tqParse(F[i][1]);fb.textContent=ok?acL('Giusto.','Richtig.')+(p?' '+p.vs+(p.kind==='min'?(truth?' ≥ ':' < '):(truth?' ≤ ':' > '))+p.ls:''):acL('Guarda di nuovo: ','Schau nochmals: ')+(p?p.vs+' '+acL('è','ist')+' '+(p.v>=p.lim?acL('maggiore o uguale a','grösser oder gleich'):acL('minore di','kleiner als'))+' '+p.ls+' ('+p.kind+').':acL('confronta con il criterio qui sopra.','mit dem Kriterium oben vergleichen.'))}
   else fb.textContent='';
   showProgress();if(Object.keys(st.ans).length===F.length)fin.forEach(x=>{x.disabled=false;x.title=''})})});
 /* after the decision: record line-level evidence and, in practice, reveal the line feedback */
 fin.forEach(b=>b.addEventListener('click',()=>{let r=0;F.forEach((f,i)=>{if(st.ans[i]===!f[2])r++});TQ.log[id]={right:r,n:F.length,mode:MODE,t:SIM.t};FLD.tq=TQ.log},true));
 tqFocus(box,st.ans);
 const al=box.querySelector('.tq-alex');if(al)al.onclick=()=>{uxSay(X.why,X.why,{ms:7000})}}
if(typeof cardInsp==='function'){const ci0=cardInsp;cardInsp=function(id){const r=ci0(id);try{tqRender(id)}catch(e){console.error('teach',e)}return r}}
if(typeof window!=='undefined')window.TQDBG={TQ,tqParse,tqKey};
if(typeof module!=='undefined')module.exports={tqParse,tqKey,TQX};

/* ---------- BIO-08: visual intro lesson for mission m1 "Erster Tag" ----------
   4 cards, picture first, ≤ ~25 words each, last card = decision check with feedback.
   Process stages and equipment tags are the simulator's own plant; tolerance as in batch record row B3 (63,7 ± 0,3 kg). */
const L1={done:false};try{L1.done=localStorage.getItem('bio-l1')==='1'}catch(e){}
const L1C=[
 {k:acL('Il processo','Der Prozess'),h:acL('Dove va ciò che pesi oggi','Wohin geht, was du heute einwägst'),
  pic:()=>`<div class="l1-flow">${[['HY1',acL('Idrogenazione','Hydrierung'),'p-Nitrophenol → p-Aminophenol'],['R1 · Z1',acL('Acetilazione','Acetylierung'),acL('+ anidride acetica','+ Essigsäureanhydrid')],['R2 · F1 · R3',acL('Ricristallizzazione','Umkristallisation'),acL('purificare','reinigen')],['N1 · T1 · S1',acL('Filtrare, essiccare, setacciare','Filtrieren, trocknen, sieben'),'Paracetamol']].map((s,i)=>`<div class="l1-st${i===0?' l1-here':''}"><b>${s[0]}</b><span>${esc(s[1])}</span><small>${esc(s[2])}</small></div>`).join('<i class="l1-ar" aria-hidden="true">→</i>')}</div><p class="l1-you">${acL('Tu oggi: pesata in WB1 per HY1','Du heute: Einwaage in WB1 für HY1')}</p>`,
  txt:acL('La tua pesata entra nel primo passo. Un errore qui si porta fino al prodotto finito.','Deine Einwaage geht in den ersten Schritt. Ein Fehler hier zieht sich bis zum fertigen Produkt durch.')},
 {k:'PSA',h:acL('Prima di entrare: DPI di base','Vor dem Betreten: Basis-PSA'),
  pic:()=>`<div class="l1-ppe">${[['◼',acL('Tuta antistatica','Antistatischer Overall'),'EN 1149-5'],['▲',acL('Scarpe di sicurezza','Sicherheitsschuhe'),'EN ISO 20345'],['●',acL('Casco','Helm'),'EN 397'],['◆',acL('Occhiali','Schutzbrille'),'EN 166']].map(p=>`<div><i aria-hidden="true">${p[0]}</i><b>${esc(p[1])}</b><small>${p[2]}</small></div>`).join('')}</div><p class="l1-ex">Ex</p>`,
  txt:acL('Il reparto è zona Ex: abiti antistatici evitano scintille. Senza DPI non si entra.','Der Betrieb ist Ex-Zone: antistatische Kleidung verhindert Funken. Ohne PSA kein Zutritt.')},
 {k:acL('Stato','Status'),h:acL('Leggi il cartellino prima di usare','Etikette lesen, bevor du verwendest'),
  pic:()=>`<div class="l1-tags"><div class="l1-tag ok"><b>${acL('PULITO','GEREINIGT')}</b><span>WB1 · ${acL('valido fino','gültig bis')} 05.12.2026</span><em>✓ ${acL('usare','verwenden')}</em></div><div class="l1-tag q"><b>${acL('QUARANTENA','QUARANTÄNE')}</b><span>PNP-2312</span><em>✕ ${acL('non usare','nicht verwenden')}</em></div></div>`,
  txt:acL('Verde e valido: si usa. Giallo, scaduto o mancante: fermati e segnala.','Grün und gültig: verwenden. Gelb, abgelaufen oder fehlend: stoppen und melden.')},
 {k:acL('Verifica','Check'),h:acL('La bilancia mostra 64,1 kg','Die Waage zeigt 64,1 kg'),
  pic:()=>`<div class="tq-g"><div class="tq-gt"><i class="tq-zone" style="left:40%;width:20%"></i><i class="tq-lim" style="left:40%"><b>63,4</b></i><i class="tq-lim" style="left:60%"><b>64,0</b></i><i class="tq-val" style="left:67%"></i></div><p class="tq-cmp">${acL('Target','Soll')} <b>63,7 ± 0,3 kg</b> · Ist <b>64,1 kg</b></p></div>`,
  txt:acL('Cosa fai?','Was tust du?'),
  opts:[[acL('Firmo: è quasi giusto.','Visieren: ist fast richtig.'),0,acL('No: 64,1 è sopra il limite di 64,0. «Quasi» non è conforme.','Nein: 64,1 liegt über der Grenze 64,0. «Fast» ist nicht konform.')],
   [acL('Tolgo materiale fino a 63,4–64,0 kg, poi confermo.','Material entnehmen bis 63,4–64,0 kg, dann bestätigen.'),1,acL('Giusto: correggi prima di confermare. Si firma solo un valore nella tolleranza.','Richtig: vor dem Bestätigen korrigieren. Visiert wird nur ein Wert innerhalb der Toleranz.')],
   [acL('Cambio il target nel batch record.','Sollwert im Batch Record ändern.'),0,acL('No: il target è un dato approvato. Non si modifica per far tornare il conto.','Nein: der Sollwert ist eine genehmigte Vorgabe. Er wird nie angepasst, damit es aufgeht.')]]}];
function l1Open(i){i=i|0;const c=L1C[i],last=i===L1C.length-1;
 card({title:acL('Lezione · Primo giorno','Lektion · Erster Tag'),sub:(i+1)+' / '+L1C.length+' · '+c.k,wide:true,
  body:`<div class="l1"><div class="l1-pic">${c.pic()}</div><h3 class="l1-h">${esc(c.h)}</h3><p class="l1-t">${esc(c.txt)}</p>
   ${c.opts?`<div class="l1-opts">${c.opts.map((o,j)=>`<button class="opt" data-l1="${j}">${esc(o[0])}</button>`).join('')}</div><p class="l1-fb" role="status"></p>`:''}
   <div class="l1-dots" aria-hidden="true">${L1C.map((_x,j)=>`<i class="${j===i?'on':j<i?'done':''}"></i>`).join('')}</div>
   ${typeof uxSay==='function'?`<button class="b l1-alex">${acL('Alex lo dice','Alex sagt es dir')}</button>`:''}</div>`,
  after:()=>{const a=$('#card .l1-alex');if(a)a.onclick=()=>uxSay(c.h+'. '+c.txt,c.h+'. '+c.txt,{ms:6500});
   const nb=$('#card .cft [data-cb="1"]');if(last&&!L1.done&&nb)nb.disabled=true;
   $$('#card [data-l1]').forEach(b=>b.onclick=()=>{const o=c.opts[+b.dataset.l1],f=$('#card .l1-fb');$$('#card [data-l1]').forEach(x=>x.classList.remove('sel','l1-ok','l1-ko'));
    b.classList.add('sel',o[1]?'l1-ok':'l1-ko');f.className='l1-fb '+(o[1]?'ok':'ko');f.textContent=o[2];
    if(o[1]){L1.done=true;try{localStorage.setItem('bio-l1','1')}catch(e){}if(nb)nb.disabled=false}})},
  btns:[{l:i?acL('Indietro','Zurück'):acL('Chiudi','Schliessen'),fn:()=>{if(i)setTimeout(()=>l1Open(i-1),0)}},
   {l:last?acL('Fatto','Fertig'):acL('Avanti','Weiter'),c:'big acc',fn:()=>{if(!last)setTimeout(()=>l1Open(i+1),0)}}]})}
/* entry point: the task tab while the first row (A1) is current, in guided and practice mode */
if(typeof ckRender==='function'){const r0=ckRender;ckRender=function(){r0();try{const el=$('#tt-task');if(!el||el.hidden||el.querySelector('.l1-entry'))return;const c=ckCur();if(!c||c.s.id!=='A1'||MODE==='exam')return;
  const b=document.createElement('button');b.className='b l1-entry'+(L1.done?'':' acc');b.textContent=(L1.done?'✓ ':'')+acL('Lezione breve: primo giorno (2 min)','Kurzlektion: Erster Tag (2 Min.)');b.onclick=()=>l1Open(0);
  const ck=el.querySelector('.ck');if(ck)ck.prepend(b)}catch(e){}}}
if(typeof window!=='undefined')window.l1Open=l1Open;

/* ---------- Academy V3: Alex as host, learning journey, illustrated modules ----------
   Decorates the existing Academy (training.js trMenu) instead of replacing its gating/credit logic.
   Avatar: cropped from Graphics' Alex render (bio-team-handoff/graphics-evidence/alex-portrait.png), assets/ui/alex-avatar.jpg. */
const ALEX_ALT='Alex, deine Ausbilderin · Porträt',ALEX_AV='data:image/jpeg;base64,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';
const AC_I={gmp:'<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',gdp:'<path d="M5 3h10l4 4v14H5z"/><path d="M8 13l3 3 5-6"/>',
 material:'<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',equipment:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
 safety:'<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4.5M12 17.5v.5"/>',dev:'<path d="M4 4h16v12H8l-4 4z"/><path d="M12 7v4M12 13.5v.5"/>',quality:'<path d="M9 3h6M10 3v6L5 19a1.5 1.5 0 0 0 1.3 2h11.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/>',
 data:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>'};
function acDecorate(){const ac=$('#modal .academy');if(!ac||ac.classList.contains('ac-v3'))return;ac.classList.add('ac-v3');
 const lg=ac.querySelector('.ac-lang');if(lg)lg.remove();
 let p=null;try{p=trProfile(($('#opn')||{}).value||GM.name||'OP1',trStore())}catch(e){}
 const md=(p&&p.missions&&p.missions.m1)||[],done=p?TR_LESSONS.filter(l=>p.lessons[l.id]).length:0;
 const J=[[acL('Imparare','Lernen'),L1.done||done>0],[acL('Vedere','Zuschauen'),!!md[0]],[acL('Esercitarsi','Üben'),!!md[0]],[acL('Da solo','Selbständig'),!!md[1]],[acL('Esame','Prüfung'),!!md[2]]];
 const cur=J.findIndex(j=>!j[1]);
 const hero=document.createElement('section');hero.className='ac3-hero';
 hero.innerHTML=`<img class="ac3-av" src="${ALEX_AV}" alt="${ALEX_ALT}"><div class="ac3-say"><small>Alex · ${acL('la tua formatrice','deine Ausbilderin')}</small>
  <p>${L1.done?acL('Bene. Ora in reparto: ti mostro ogni passo, poi lo fai tu.','Gut. Jetzt in die Produktion: ich zeige dir jeden Schritt, dann machst du ihn.'):acL('Primo giorno? Due minuti di lezione, poi ti mostro tutto sul posto.','Erster Tag? Zwei Minuten Lektion, dann zeige ich dir alles vor Ort.')}</p>
  <button class="ac3-go" id="ac3-l1">${L1.done?'✓ ':''}${acL('Lezione: primo giorno','Lektion: Erster Tag')} <span>2 Min.</span></button></div>
  <ol class="ac3-path">${J.map((j,i)=>`<li class="${j[1]?'done':i===cur?'now':''}"><i>${j[1]?'✓':i+1}</i><span>${esc(j[0])}</span></li>`).join('')}</ol>`;
 const head=ac.querySelector('.ac-head');(head||ac.firstChild).after(hero);
 hero.querySelector('#ac3-l1').onclick=()=>l1Open(0);
 ac.querySelectorAll('.ac-lesson').forEach(b=>{const id=b.dataset.lesson;if(!b.querySelector('.ac3-ic'))b.insertAdjacentHTML('afterbegin',`<svg class="ac3-ic" viewBox="0 0 24 24" aria-hidden="true">${AC_I[id]||AC_I.gdp}</svg>`)})}
if(typeof MutationObserver!=='undefined'&&typeof document!=='undefined'){const go=()=>{const m=$('#modal');if(!m)return setTimeout(go,500);new MutationObserver(()=>{try{acDecorate()}catch(e){console.error('academy',e)}}).observe(m,{childList:true})};go()}

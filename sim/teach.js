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
  why:tqL('Un foro fa passare cristalli e catalizzatore nel filtrato: perdita di resa o contaminazione.','Ein Loch lässt Kristalle und Katalysator ins Filtrat: Ausbeuteverlust oder Kontamination.'),
  rule:tqL('Nessun foro, strappo o piega; fissaggio in sede.','Kein Loch, Riss oder Falte; Befestigung sitzt.')},
 cart:{what:tqL('Che le cartucce filtranti siano montate e a tenuta.','Ob die Filterkerzen montiert und dicht sind.'),where:tqL('Filtro F1 aperto','Filter F1, geöffnet'),
  why:tqL('Una guarnizione fuori sede crea un by-pass: il catalizzatore passa nel prodotto.','Eine verrutschte Dichtung erzeugt einen Bypass: Katalysator gelangt ins Produkt.'),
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
function tqRender(id){const I=INSP[id];if(!I||MODE==='exam'||FLD.judged[id])return;const box=$('#card .cbox');if(!box)return;
 const guided=MODE==='guided',k=tqKey(id),X=k?TQX[k]:null,F=I.facts();box.classList.add('wide','tq');
 const tbl=box.querySelector('.cbd table.facts');if(!tbl)return;
 const rows=F.map((f,i)=>{const p=tqParse(f[1]),tip=TQ_ROW[f[0]];return `<li class="tq-r" data-i="${i}"><div class="tq-rh"><span>${esc(t(f[0]))}</span><strong>${esc(f[1])}</strong></div>
   ${p?tqGauge(p,guided):''}${guided&&tip?`<p class="tq-tip">${esc(tip)}</p>`:''}
   <div class="tq-ch" role="group" aria-label="${esc(t(f[0]))}"><button class="b tq-y" data-tq="1">${acL('Va bene','Passt')}</button><button class="b tq-n" data-tq="0">${acL('Non va','Passt nicht')}</button></div><p class="tq-fb" aria-live="polite"></p></li>`}).join('');
 const lesson=X?`<div class="tq-les"><div><small>${acL('Cosa controllo','Was prüfe ich?')}</small><p>${esc(X.what)}</p></div><div><small>${acL('Dove','Wo ist der Nachweis?')}</small><p>${esc(X.where)}</p></div>
   ${guided?`<div><small>${acL('Perché','Warum?')}</small><p>${esc(X.why)}</p></div>`:''}<div class="tq-rule"><small>${acL('Criterio','Kriterium')}</small><p>${esc(X.rule)}</p></div></div>`:'';
 tbl.outerHTML=`${lesson}<ol class="tq-rows">${rows}</ol>
  <p class="tq-step">${guided?acL('1 Valuta ogni riga · 2 Decidi per l’insieme','1 Jede Zeile beurteilen · 2 Gesamtentscheid treffen'):acL('Valuta ogni riga, poi decidi.','Jede Zeile beurteilen, dann entscheiden.')}</p>
  <details class="tq-nc"${guided?' open':''}><summary>${acL('Se qualcosa non va','Wenn etwas nicht passt')}</summary><p>${acL('Non usare e non riparare da solo. Scegli «Non conforme»: si apre la deviazione. Avvisa via radio (T) chi è indicato.','Nicht verwenden und nicht selbst beheben. «Nicht konform» wählen: die Abweichung wird eröffnet. Über Funk (T) die angegebene Stelle informieren.')}</p></details>
  ${guided&&X&&typeof uxSay==='function'?`<button class="b tq-alex">${acL('Alex spiega','Alex erklärt')}</button>`:''}`;
 const fin=[...box.querySelectorAll('.cft button[data-cb]')];fin.forEach(b=>{b.disabled=true;b.title=acL('Prima valuta ogni riga','Zuerst jede Zeile beurteilen')});
 const st={ans:{},right:0};
 box.querySelectorAll('.tq-r').forEach(li=>{const i=+li.dataset.i,truth=!F[i][2];li.querySelectorAll('.tq-ch button').forEach(b=>b.onclick=()=>{const v=b.dataset.tq==='1';st.ans[i]=v;
   li.querySelectorAll('.tq-ch button').forEach(x=>x.classList.toggle('on',x===b));li.classList.remove('tq-good','tq-bad');
   const fb=li.querySelector('.tq-fb');if(guided){const ok=v===truth;li.classList.add(ok?'tq-good':'tq-bad');
    const p=tqParse(F[i][1]);fb.textContent=ok?acL('Giusto.','Richtig.')+(p?' '+p.vs+(p.kind==='min'?(truth?' ≥ ':' < '):(truth?' ≤ ':' > '))+p.ls:''):acL('Guarda di nuovo: ','Schau nochmals: ')+(p?p.vs+' '+acL('è','ist')+' '+(p.v>=p.lim?acL('maggiore o uguale a','grösser oder gleich'):acL('minore di','kleiner als'))+' '+p.ls+' ('+p.kind+').':acL('confronta con il criterio qui sopra.','mit dem Kriterium oben vergleichen.'))}
   else fb.textContent='';
   if(Object.keys(st.ans).length===F.length)fin.forEach(x=>{x.disabled=false;x.title=''})})});
 /* after the decision: record line-level evidence and, in practice, reveal the line feedback */
 fin.forEach(b=>b.addEventListener('click',()=>{let r=0;F.forEach((f,i)=>{if(st.ans[i]===!f[2])r++});TQ.log[id]={right:r,n:F.length,mode:MODE,t:SIM.t};FLD.tq=TQ.log},true));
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

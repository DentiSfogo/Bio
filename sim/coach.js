/* ---------- Operator checklist for the current action (BIO-07, BIO-05, BIO-06) ----------
   One immediate action at a time, taken from the engine's own guide state (guideState/guideOf), never a parallel task engine.
   For every action type of the primary route the checklist gives: (1) action, (2) where/which object, (3) what to observe,
   (4) control, (5) why THIS step matters, (6) objective success evidence (what the simulation checks), (7) what to do if it
   is wrong or blocked, (8) optional demonstration/reference.
   Separation of levels: scenario (mission rows) → parent batch-record row → immediate action. A PPE action is shown as
   "Vorbereitung", not inside the parent row's document check.
   Content is training material of a prototype: the plant, PPE sets and limits are simulation assumptions
   (docs/academy/SOURCE-REGISTER.md), not site SOPs. */
const CKP={base:'Indossa i DPI di base',polveri:'FFP3',corrosivi:'visiera'};
function ckPpeSet(q){const s=String(q.it||'');return s.includes(CKP.base)?'base':s.includes(CKP.polveri)?'polveri':s.includes(CKP.corrosivi)?'corrosivi':'base'}
function ckKind(q){if(!q)return 'none';if(!q.ok)return 'info';const a=q.a||'';
 if(a==='hs:ppe')return 'ppe:'+ckPpeSet(q);if(a==='hs:tab:doc')return 'doc';if(a==='sgO'||a==='sgV'||a==='ent'||a==='smp')return a;
 const m=a.match(/^hs:([a-z]+)/);if(m)return m[1];if(/Liste|elenco/.test(String(q.it)+String(q.de||'')))return 'tick';return 'other'}
const ckL=(it,de)=>acL(it,de);
/* checklist content per action type; c = {s,q,h} (row, guide item, hotspot) */
const CK={
 'ppe:base':c=>({prep:1,obj:ckL('Armadietto DPI nello spogliatoio','PSA-Schrank in der Garderobe'),
  look:ckL('Quattro pezzi: tuta antistatica, scarpe di sicurezza antistatiche, casco, occhiali. Accanto a ogni pezzo c’è la norma.','Vier Teile: antistatischer Overall, antistatische Sicherheitsschuhe, Helm, Schutzbrille. Neben jedem Teil steht die Norm.'),
  ctl:ckL('Davanti all’armadietto premi E · nella scheda «Indossa i DPI di base» · poi «Fatto»','Vor dem Schrank E drücken · im Fenster «Basis-PSA anziehen» · dann «Erledigt»'),
  why:ckL('Nel simulatore il reparto è zona Ex (solventi, idrogeno, polveri): abiti e scarpe antistatici evitano scintille da carica elettrostatica. Casco e occhiali proteggono da urti e schizzi. Gli abiti puliti proteggono anche il prodotto da te.','Im Simulator ist der Betrieb Ex-Zone (Lösemittel, Wasserstoff, Staub): antistatische Kleidung und Schuhe verhindern Funken durch elektrostatische Aufladung. Helm und Brille schützen vor Stoss und Spritzern. Saubere Kleidung schützt ausserdem das Produkt vor dir.'),
  ok:ckL('In basso a sinistra l’indicatore DPI dice «Basis-PSA angezogen»; il passo si spunta da solo.','Unten links zeigt die PSA-Anzeige «Basis-PSA angezogen»; der Schritt hakt sich selbst ab.'),
  bad:ckL('Niente tasto E? Avvicinati all’armadietto giallo e guardalo. Sei entrato in reparto senza DPI? È una violazione: torna subito nello spogliatoio.','Kein E-Hinweis? Näher an den gelb markierten Schrank gehen und ihn anschauen. Ohne PSA in die Produktion gegangen? Das ist ein Verstoss: sofort zurück in die Garderobe.'),
  ref:'ATEX 1999/92/EG Anh. II A 2.3 · VUV Art. 5/11 · ICH Q7 §3.21',demo:'ppe'}),
 'ppe:polveri':c=>({prep:1,obj:ckL('Armadietto DPI nello spogliatoio','PSA-Schrank in der Garderobe'),
  look:ckL('Semimaschera FFP3 (o elettroventilatore), tuta monouso, doppi guanti, occhiali.','Halbmaske FFP3 (oder Gebläsehaube), Einwegoverall, doppelte Handschuhe, Schutzbrille.'),
  ctl:ckL('Nello spogliatoio: E all’armadietto · scegli i pezzi · «Fatto»','In der Garderobe: E am Schrank · Teile wählen · «Erledigt»'),
  why:ckL('Il p-nitrofenolo è una polvere tossica: si pesa con protezione delle vie respiratorie anche se la cabina aspira.','p-Nitrophenol ist ein giftiger Staub: eingewogen wird mit Atemschutz, auch wenn die Kabine absaugt.'),
  ok:ckL('L’indicatore DPI mostra il set per polveri completo.','Die PSA-Anzeige zeigt das Set für Stäube vollständig.'),
  bad:ckL('Manca un pezzo? La scheda dell’armadietto dice quale.','Fehlt ein Teil? Das Schrankfenster sagt, welches.'),ref:'ICH Q7 §3.21 · VUV Art. 5/11 · '+ckL('assunzione del simulatore','Simulator-Annahme')}),
 'ppe:corrosivi':c=>({prep:1,obj:ckL('Armadietto DPI nello spogliatoio','PSA-Schrank in der Garderobe'),
  look:ckL('Visiera, guanti chimici a manichetta, grembiule antiacido.','Visier, Chemikalienschutzhandschuhe mit Stulpe, Säureschutzschürze.'),
  ctl:ckL('E all’armadietto · scegli i pezzi · «Fatto»','E am Schrank · Teile wählen · «Erledigt»'),
  why:ckL('L’anidride acetica è corrosiva (H314) e infiammabile (punto di infiammabilità 49 °C): schizzi su pelle e occhi causano ustioni gravi.','Essigsäureanhydrid ist ätzend (H314) und entzündbar (Flammpunkt 49 °C): Spritzer auf Haut und Augen verursachen schwere Verätzungen.'),
  ok:ckL('L’indicatore DPI mostra il set per liquidi corrosivi.','Die PSA-Anzeige zeigt das Set für ätzende Flüssigkeiten.'),
  bad:ckL('Manca un pezzo? La scheda dell’armadietto dice quale.','Fehlt ein Teil? Das Schrankfenster sagt, welches.'),ref:'GESTIS ZVG 12580 · VUV Art. 5/11'}),
 doc:c=>({obj:ckL('Tablet · scheda «Ordine»','Tablet · Reiter «Auftrag»'),
  look:ckL('Tre cose devono coincidere: prodotto, lotto SIM-0001 e versione del batch record master richiesta dall’ordine. Le pagine devono essere complete.','Drei Angaben müssen übereinstimmen: Produkt, Charge SIM-0001 und die vom Auftrag verlangte Version des Master Batch Records. Die Seiten müssen vollständig sein.'),
  ctl:ckL('Scheda «Ordine» · «Confronta ordine e batch record» · giudica Conforme / Non conforme','Reiter «Auftrag» · «Auftrag und Batch Record vergleichen» · Konform / Nicht konform wählen'),
  why:ckL('Si lavora solo con documenti validi: una versione vecchia può avere altre quantità o altri limiti, e un lotto sbagliato mescola le cariche.','Gearbeitet wird nur mit gültigen Dokumenten: eine alte Version kann andere Mengen oder Grenzen haben, eine falsche Charge führt zu Verwechslungen.'),
  ok:ckL('Nella scheda «Ordine» compare «Controllo registrato».','Im Reiter «Auftrag» steht «Kontrolle erfasst».'),
  bad:ckL('Una versione non coincide? Scegli «Non conforme», non firmare e avvisa il capoturno via radio (T).','Stimmt eine Version nicht? «Nicht konform» wählen, nicht visieren und die Schichtleitung über Funk (T) informieren.'),
  ref:'ICH Q7 §6.5 · docs/SOURCES.md',cta:'ord'}),
 tick:c=>({obj:ckL('Tablet · Batch record, elenco della riga','Tablet · Batch Record, Liste der Zeile'),
  look:ckL('Ogni voce dell’elenco: l’hai vista davvero sul posto?','Jeder Punkt der Liste: hast du ihn vor Ort wirklich gesehen?'),
  ctl:ckL('Spunta la casella; N/A solo con una giustificazione','Kästchen antippen; N/A nur mit Begründung'),
  why:ckL('Una spunta è una dichiarazione: «l’ho controllato». Spuntare senza controllo è un dato falso.','Ein Häkchen ist eine Aussage: «Ich habe es geprüft.» Ohne Prüfung abhaken ist ein falscher Eintrag (Datenintegrität).'),
  ok:ckL('Tutte le caselle della riga sono spuntate.','Alle Kästchen der Zeile sind abgehakt.'),
  bad:ckL('Non sei sicuro? Torna sul posto e guarda di nuovo. Le spunte senza controllo appaiono nel rapporto.','Unsicher? Zurück vor Ort und nochmals schauen. Häkchen ohne Kontrolle erscheinen im Bericht.'),
  ref:'ICH Q7 §6.52 · ALCOA+',cta:'br'}),
 sgO:c=>({obj:ckL('Tablet · Batch record · «Firma operatore»','Tablet · Batch Record · «Visum Operator»'),
  look:ckL('Tutti i punti della riga sono verdi.','Alle Punkte der Zeile sind grün.'),
  ctl:ckL('Premi «Firma operatore»','«Visum Operator» drücken'),
  why:ckL('Con la tua firma dichiari di aver eseguito tu la riga, adesso e come scritto.','Mit deinem Visum bestätigst du, dass du die Zeile selbst, jetzt und wie beschrieben ausgeführt hast.'),
  ok:ckL('La sigla appare nel campo operatore.','Dein Kürzel steht im Feld Operator.'),
  bad:ckL('Pulsante grigio? Un punto è ancora aperto: guardalo nell’elenco qui sopra.','Taste grau? Ein Punkt ist noch offen: siehe Liste oben.'),ref:'ICH Q7 §6.52',cta:'br'}),
 sgV:c=>({obj:ckL('Collega per la verifica a 4 occhi','Kollegin/Kollege für die 4-Augen-Kontrolle'),
  look:ckL('Il collega viene da te, guarda le prove e firma o respinge con un motivo.','Die zweite Person kommt zu dir, prüft die Nachweise und visiert oder weist mit Grund zurück.'),
  ctl:ckL('Tablet · «Verifica 2ª persona» / chiama il collega','Tablet · «Kontrolle 2. Person» / Kollegen rufen'),
  why:ckL('Le operazioni critiche si controllano con una seconda persona che non ha eseguito il lavoro.','Kritische Schritte prüft eine zweite Person, die den Schritt nicht selbst ausgeführt hat.'),
  ok:ckL('Il secondo visto è nel campo «Controllo».','Das zweite Visum steht im Feld «Kontrolle».'),
  bad:ckL('Respinto? Leggi il motivo, correggi e richiama.','Zurückgewiesen? Grund lesen, korrigieren und erneut rufen.'),ref:'ICH Q7 §6.52, §8.12',cta:'br'}),
 util:c=>({obj:ckL('Sala controllo · DCS, pagina «Servizi»','Leitwarte · DCS, Seite «Medien»'),
  look:ckL('Azoto, idrogeno, acqua purificata, fluido termico, salamoia, vuoto: disponibili e dentro i limiti mostrati.','Stickstoff, Wasserstoff, gereinigtes Wasser, Wärmeträger, Sole, Vakuum: verfügbar und innerhalb der angezeigten Grenzen.'),
  ctl:ckL('In sala controllo E alla stazione DCS · pagina «Servizi» · giudica','In der Leitwarte E an der DCS-Station · Seite «Medien» · beurteilen'),
  why:ckL('Senza azoto non si inertizza, senza vuoto o raffreddamento il processo non è controllabile: si verifica prima di iniziare.','Ohne Stickstoff keine Inertisierung, ohne Vakuum oder Kühlung kein beherrschbarer Prozess: geprüft wird vor dem Start.'),
  ok:ckL('Il giudizio sui servizi è registrato.','Die Beurteilung der Medien ist erfasst.'),
  bad:ckL('Un valore fuori limite? «Non conforme» e avvisa: non si parte.','Ein Wert ausserhalb? «Nicht konform» und melden: nicht starten.'),ref:ckL('assunzione del simulatore','Simulator-Annahme')}),
 tag:c=>({obj:c.h?ckL('Apparecchio ','Apparat ')+c.h.id.replace(/^tag:/,''):ckL('Apparecchio','Apparat'),
  look:ckL('Cartellino di stato PULITO con validità, nessun residuo del lotto precedente, bollino di taratura valido, dispositivi di sicurezza a posto.','Statusetikette GEREINIGT mit Gültigkeit, keine Reste der Vorcharge, gültiger Kalibrierkleber, Sicherheitseinrichtungen in Ordnung.'),
  ctl:ckL('Vai all’apparecchio · E sul cartellino · controlla ogni punto','Zum Apparat gehen · E an der Etikette · jeden Prüfpunkt beurteilen'),
  why:ckL('Un apparecchio non pulito o scaduto contamina il nuovo lotto: si controlla prima di usarlo.','Ein nicht gereinigter oder abgelaufener Apparat kontaminiert die neue Charge: geprüft wird vor der Verwendung.'),
  ok:ckL('L’apparecchio risulta controllato nell’elenco attrezzatura.','Der Apparat ist in der Ausrüstungsliste als geprüft erfasst.'),
  bad:ckL('Trovato un problema? Non usarlo: segnalalo, non correggerlo da solo.','Problem gefunden? Nicht verwenden: melden, nicht selbst beheben.'),ref:'ICH Q7 §5.21'}),
 lot:c=>({obj:ckL('Magazzino materie prime','Rohstofflager'),
  look:ckL('Etichetta: stato RILASCIATO (verde), numero di lotto, data di ritest. Gabbia gialla = quarantena.','Etikette: Status FREIGEGEBEN (grün), Chargennummer, Retest-Datum. Gelber Käfig = Quarantäne.'),
  ctl:ckL('E sul contenitore · leggi l’etichetta · preleva solo il rilasciato','E am Behälter · Etikette lesen · nur Freigegebenes entnehmen'),
  why:ckL('Il materiale in quarantena non è ancora approvato dalla qualità: usarlo rende il lotto dubbio.','Material in Quarantäne ist von der Qualität noch nicht freigegeben: wer es verwendet, macht die Charge fraglich.'),
  ok:ckL('Il lotto rilasciato è sul carrello.','Die freigegebene Charge ist auf dem Wagen.'),
  bad:ckL('Etichetta gialla o scaduta? Lascialo e prendi il lotto rilasciato.','Gelbe oder abgelaufene Etikette? Stehen lassen und die freigegebene Charge nehmen.'),ref:'ICH Q7 §7, §10'}),
 hood:c=>({obj:ckL('Cabina di pesata WB1','Wägekabine WB1'),
  look:ckL('L’indicatore di flusso dell’aspirazione deve stare nel verde.','Die Luftstromanzeige der Absaugung muss im grünen Bereich sein.'),
  ctl:ckL('E al pannello della cabina · accendi l’aspirazione','E am Kabinenpanel · Absaugung einschalten'),
  why:ckL('L’aspirazione tiene la polvere lontano da te e dagli altri materiali (contaminazione crociata).','Die Absaugung hält den Staub von dir und von anderen Materialien fern (Kreuzkontamination).'),
  ok:ckL('Aspirazione accesa, flusso OK.','Absaugung ein, Luftstrom OK.'),bad:ckL('Flusso basso? Non pesare: avvisa la manutenzione.','Luftstrom zu tief? Nicht wägen: Instandhaltung melden.'),ref:ckL('assunzione del simulatore','Simulator-Annahme')}),
 bal:c=>({obj:ckL('Bilancia della cabina WB1','Waage der Wägekabine WB1'),
  look:ckL('Lotto rilasciato scelto, tara a zero, peso dentro la tolleranza del batch record, etichetta stampata.','Freigegebene Charge gewählt, Tara auf null, Gewicht innerhalb der Toleranz des Batch Records, Etikette gedruckt.'),
  ctl:ckL('E alla bilancia · tara · dosa fino al valore · conferma · stampa l’etichetta','E an der Waage · tarieren · bis zum Sollwert dosieren · bestätigen · Etikette drucken'),
  why:ckL('La pesata decide la resa e la sicurezza della reazione; il contenitore deve dire cosa contiene e per quale lotto.','Die Einwaage bestimmt Ausbeute und Sicherheit der Reaktion; der Behälter muss zeigen, was drin ist und für welche Charge.'),
  ok:ckL('Peso registrato in tolleranza e contenitore etichettato.','Gewicht in Toleranz erfasst und Behälter etikettiert.'),bad:ckL('Fuori tolleranza? Non firmare: correggi la pesata.','Ausserhalb der Toleranz? Nicht visieren: Einwaage korrigieren.'),ref:'ICH Q7 §8.12'}),
 gnd:c=>({obj:ckL('Pinza di terra','Erdungszange'),
  look:ckL('Pinza sul bordo metallico pulito del fusto, cavo verso il punto di terra.','Zange auf dem sauberen Metallrand des Fasses, Kabel zum Erdungspunkt.'),
  ctl:ckL('E sulla pinza','E an der Zange'),
  why:ckL('Le parti conduttive non a terra possono caricarsi e fare scintille; l’anidride acetica è infiammabile.','Nicht geerdete leitfähige Teile können sich aufladen und Funken bilden; Essigsäureanhydrid ist entzündbar.'),
  ok:ckL('La pinza risulta collegata.','Die Zange ist als angeschlossen erfasst.'),bad:ckL('Prima la terra, poi il travaso: mai al contrario.','Zuerst erden, dann umfüllen: nie umgekehrt.'),ref:ckL('principio generale; procedura del fusto = SOP del sito (revisione SME)','allgemeiner Grundsatz; Fassverfahren = Standort-SOP (SME-Prüfung)')})};
function ckCur(){if(typeof ST==='undefined'||!GM.started||GM.over)return null;const s=ST[SIM.stepI];if(!s)return null;
 let g;try{g=guideState(s)}catch(e){return null}const q=g.cur>=0?g.L[g.cur]:null,kind=ckKind(q);
 const act=g.L.map((x,i)=>({x,i})).filter(o=>o.x.ok),pos=act.findIndex(o=>o.i===g.cur);
 let h=null;if(q&&q.a&&q.a.startsWith('hs:')&&!q.a.startsWith('hs:tab:')&&typeof HSI!=='undefined')h=HSI[q.a.slice(3)]||null;
 const f=CK[kind]||(kind.startsWith('ppe:')?CK['ppe:base']:null);const d=f?f({s,q,h}):{};
 return {s,L:g.L,cur:g.cur,q,kind,h,d,prep:!!d.prep,pos:pos<0?act.length:pos,tot:act.length}}
/* text of the parent row for context: "A1 · Dokumente prüfen" */
const ckRow=s=>s.id+' · '+t(s.op);

/* ---- HUD objective card: action, parent row and mission progress on separate levels ---- */
{const ms0=mhState;mhState=function(){const o=ms0();try{const c=ckCur();if(!c||!guided()||!FLD.on)return o;const R=mhRows();
  const mis=acL('Missione','Mission')+' '+R.d+'/'+R.tot+' '+acL('righe','Zeilen');
  if(c.q&&c.prep){o.k=acL('Preparazione','Vorbereitung');o.prog=acL('Prima di','Vor')+' '+c.s.id+'   ·   '+mis}
  else if(c.q){o.k=acL('Adesso','Jetzt');o.prog=acL('Riga','Zeile')+' '+c.s.id+' · '+acL('passo','Schritt')+' '+Math.min(c.tot,c.pos+1)+'/'+c.tot+'   ·   '+mis}
 }catch(e){}return o}}

/* ---- tablet tab «Aufgabe»: the current action as an operator checklist, separate from the batch record ---- */
const CKT={sig:'',viewKey:''};
function ckTabInit(){const tabs=$('#ttabs');if(!tabs||$('#tt-task'))return;
 const b=document.createElement('button');b.dataset.tt='task';b.textContent=acL('Compito','Aufgaben');b.className='ck-tabbtn';tabs.prepend(b);b.onclick=()=>ttab('task');
 const p=document.createElement('div');p.className='tpan';p.id='tt-task';p.hidden=true;p.setAttribute('aria-live','polite');$('#tt-br').before(p)}
{const tt0=ttab;ttab=function(k){ckTabInit();if(k!=='task'){const p=$('#tt-task');if(p)p.hidden=true;$$('#ttabs button[data-tt="task"]').forEach(b=>b.classList.remove('on'));tt0(k);return}
  GM.tt='task';$$('#ttabs button').forEach(b=>b.classList.toggle('on',b.dataset.tt==='task'));for(const q of['br','dev','smp','man','ord','eqp'])if($('#tt-'+q))$('#tt-'+q).hidden=true;$('#tt-task').hidden=false;CKT.sig='';ckRender()}}
function ckState(c,i){const x=c.L[i];if(!x.ok)return 'info';if(c.s.gdn&&c.s.gdn[i]&&i!==c.cur)return 'done';if(i===c.cur)return 'active';if((x.a==='sgO'||x.a==='sgV')&&!c.s.op1)return 'blocked';return 'pending'}
const CK_STL={done:['fatto','erledigt'],active:['adesso','jetzt'],pending:['in attesa','offen'],blocked:['bloccato','gesperrt'],info:['nota','Hinweis'],na:['n/a','N/A']};
/* Read recorded checks, not hidden truth. Never equate inspection count with release. */
function ckEquipment(c){
 if(!c||MODE!=='guided'||!c.h||typeof plOn!=='function'||!plOn())return null;
 const m=String(c.h.id).match(/^(?:tag|cal|saf):(.+)$/),id=m&&m[1];
 if(!id||!EQ[id]||!plP().eqs[id])return null;
 const states=plItems(id).map(x=>plSt(id,x.key).st);
 return {id,name:t(EQ[id].name),total:states.length,ok:states.filter(x=>x==='ok').length,ko:states.filter(x=>x==='ko').length};
}
function ckRender(){const el=$('#tt-task');if(!el||el.hidden)return;const c=ckCur();
 const restricted=MODE==='exam'||(MODE==='auto'&&!(c&&typeof HINT!=='undefined'&&HINT[c.s.id]));
 const equipment=restricted?null:ckEquipment(c),where=c&&(c.h&&typeof mhWhere==='function'?mhWhere(c.h):c.d.obj||'Tablet');
 const viewKey=c?[GM.mis.id,GM.t0,c.s.id,restricted?'row':c.cur,LANG,MODE].join('|'):'none|'+LANG;
 const same=CKT.viewKey===viewKey,scroll=same?el.scrollTop:0;
 const open=same?[...el.querySelectorAll('details[data-ck-disclosure][open]')].map(x=>x.dataset.ckDisclosure):[];
 const sig=!c||restricted?viewKey:[viewKey,c.kind,(c.s.gdn||[]).join(''),JSON.stringify(c.d),JSON.stringify(equipment)].join('|');
 if(sig===CKT.sig){const w=el.querySelector('.ck-where');if(w&&where&&w.textContent!==where)w.textContent=where;return}
 CKT.sig=sig;CKT.viewKey=viewKey;
 if(!c){el.innerHTML=`<div class="ck"><p class="ck-empty">${acL('Nessun compito aperto.','Keine offene Aufgabe.')}</p></div>`;return}
 const exam=MODE==='exam',auto=MODE==='auto',hinted=typeof HINT!=='undefined'&&HINT[c.s.id];
 const head=`<div class="ck-ctx"><span class="ck-lvl">${!restricted&&c.prep?acL('Preparazione','Vorbereitung'):acL('Riga del batch record','Zeile im Batch Record')}</span><span>${esc(!restricted&&c.prep?acL('prima di ','vor ')+ckRow(c.s):ckRow(c.s))}</span></div>`;
 if(exam||(auto&&!hinted)){/* assessment / independent: the row goal only, no answer leakage; help on request is counted */
  el.innerHTML=`<div class="ck">${head}<h3 class="ck-t">${esc(t(c.s.op))}</h3><p class="ck-par">${esc(t(c.s.par||''))}</p>
   ${exam?`<p class="ck-note">${acL('Esame: nessun aiuto. Decidi tu passi e ordine.','Prüfung: keine Hilfen. Schritte und Reihenfolge bestimmst du.')}</p>`:`<p class="ck-note">${acL('Pratica autonoma: i passi restano nascosti. Se ti servono, l’aiuto viene registrato.','Selbständige Übung: die Schritte bleiben verborgen. Wenn du sie brauchst, wird die Hilfe erfasst.')}</p><button class="b ck-cta" id="ck-hint">${acL('Mostra i passi (aiuto registrato)','Schritte anzeigen (Hilfe wird erfasst)')}</button>`}
   <div class="ck-act"><button class="b" data-ck="br">${acL('Apri il batch record','Batch Record öffnen')}</button></div></div>`;
  ckBind(el,c);return}
 const d=c.d,q=c.q,done=c.L.filter((x,i)=>ckState(c,i)==='done').length;
 const steps=c.L.map((x,i)=>{const st=ckState(c,i);if(st==='info')return '';return `<li class="ck-s ck-${st}"><i aria-hidden="true"></i><span>${esc(L2(x.it,x.de))}</span><em>${esc(acL(...CK_STL[st]))}</em></li>`}).join('');
 const field=(k,lbl,v,open)=>v?`<div class="ck-f ck-${k}"><b>${lbl}</b><p>${esc(v)}</p></div>`:'';
 const context=equipment?`<aside class="ck-equipment" aria-label="${acL('Controlli registrati','Erfasste Prüfpunkte')}"><small>${acL('Apparecchio','Anlage')} · ${esc(equipment.id)}</small><strong>${esc(equipment.name)}</strong><div><b>${equipment.ok+equipment.ko}</b> / ${equipment.total} ${acL('controlli registrati','Prüfpunkte erfasst')}</div><progress max="${Math.max(1,equipment.total)}" value="${equipment.ok+equipment.ko}" aria-label="${acL('Controlli registrati','Erfasste Prüfpunkte')}"></progress><span>${equipment.ok} ${acL('conformi registrati','konform erfasst')}</span><span>${equipment.ko} ${acL('non conformi registrati','nicht konform erfasst')}</span><small>${acL('Nessuna liberazione automatica.','Keine automatische Freigabe.')}</small><button type="button" class="b" data-ck="eqp">${acL('Elenco impianti','Anlagenliste')}</button></aside>`:'';
 el.innerHTML=`<div class="ck ck-focused">${head}
  <div class="ck-workspace${equipment?' has-equipment':''}"><section class="ck-main">
  ${q?`<div class="ck-now"><small>${c.prep?acL('Preparazione','Vorbereitung'):acL('Adesso','Jetzt')} · ${acL('passo','Schritt')} ${Math.min(c.tot,c.pos+1)} ${acL('di','von')} ${c.tot} · ${done}/${c.tot} ${acL('eseguiti','erledigt')}</small><progress class="ck-task-progress" max="${Math.max(1,c.tot)}" value="${done}" aria-label="${acL('Avanzamento dei passi','Fortschritt der Teilschritte')}"></progress><h3 class="ck-t">${esc(L2(q.it,q.de))}</h3>
   <div class="ck-chips"><span class="ck-chip ck-where">${esc(where)}</span>${d.ctl?`<span class="ck-chip ck-ctl">${esc(d.ctl)}</span>`:''}</div></div>
   <div class="ck-act">${d.cta?`<button class="b big acc" data-ck="${d.cta}">${d.cta==='ord'?acL('Apri «Ordine»','«Auftrag» öffnen'):acL('Al batch record','Zum Batch Record')}</button>`:c.h?`<button class="b big acc" data-ck="go">${acL('Mostrami la strada','Weg zeigen')}</button>`:''}${d.demo&&typeof uxSay==='function'?`<button class="b" data-ck="demo">${acL('Alex lo spiega','Alex erklärt es')}</button>`:''}</div>
   ${field('look',acL('Cosa guardare','Worauf achten'),d.look)}
   ${d.why||d.ok||d.bad?`<details class="ck-more" data-ck-disclosure="more"><summary>${acL('Spiegazione e risultato atteso','Erklärung und erwartetes Ergebnis')}</summary><div class="ck-detail-body">${field('why',acL('Perché questo passo','Warum dieser Schritt'),d.why)}${field('ok',acL('Fatto quando','Erledigt, wenn'),d.ok)}${field('bad',acL('Se qualcosa non va','Wenn etwas nicht stimmt'),d.bad)}</div></details>`:''}
   ${d.ref?`<p class="ck-ref">${acL('Riferimento','Grundlage')}: ${esc(d.ref)} · ${acL('contenuto didattico, non una SOP','Lerninhalt, keine SOP')}</p>`:''}`
  :`<div class="ck-now"><h3 class="ck-t">${acL('Riga pronta: firma sul batch record','Zeile erfüllt: im Batch Record visieren')}</h3></div><div class="ck-act"><button class="b big acc" data-ck="br">${acL('Al batch record','Zum Batch Record')}</button></div>`}
  </section>${context}</div><details class="ck-row" data-ck-disclosure="row"><summary>${acL('Passi di questa riga','Schritte dieser Zeile')} · ${esc(c.s.id)} <span class="ck-disclosure-count">${done}/${c.tot}</span></summary><ol class="ck-steps">${steps}</ol></details></div>`;
 ckBind(el,c);for(const n of el.querySelectorAll('details[data-ck-disclosure]'))n.open=open.includes(n.dataset.ckDisclosure);el.scrollTop=scroll}
function ckBind(el,c){el.querySelectorAll('[data-ck]').forEach(b=>b.onclick=()=>{const k=b.dataset.ck;
  if(k==='eqp'){ttab(k);return}
  if(k==='br'||k==='ord'){ttab(k);if(k==='br'){const sg=c.q&&(c.q.a==='sgO'||c.q.a==='sgV')?$('#'+c.q.a):null;if(sg){sg.scrollIntoView({block:'center',behavior:'smooth'});sg.classList.add('flash');setTimeout(()=>sg.classList.remove('flash'),2600)}}return}
  if(k==='go'&&c.q){showMe(c.q);gmTablet(false);return}
  if(k==='demo'&&c.d.why){uxSay(c.d.why.split(':')[0]+'.',c.d.why.split(':')[0]+'.',{ms:5000});uxSay(c.d.look,c.d.look);return}});
 const h=el.querySelector('#ck-hint');if(h)h.onclick=()=>{HINT[c.s.id]=1;F.stats.hints++;CKT.sig='';ckRender();if(typeof renderBR==='function')renderBR()}}
/* the tablet opens on the current task; the objective card's «Tab» goes to the place where the action happens */
{const gs0=gmStart;gmStart=function(...a){const r=gs0(...a);try{ckTabInit();ttab('task')}catch(e){}return r}}
{const gt0=gmTablet;gmTablet=function(on){const was=$('#app').classList.contains('tab-on');gt0(on);const now=$('#app').classList.contains('tab-on');if(now&&!was){try{ckTabInit();const c=ckCur();const k=c&&c.q&&(c.q.a==='sgO'||c.q.a==='sgV'||c.kind==='tick')?'br':c&&c.kind==='doc'?'task':GM.tt==='br'||!GM.tt?'task':GM.tt;ttab(k)}catch(e){}}}}
{const ht0=hudTick;hudTick=function(...a){const r=ht0(...a);try{if($('#app').classList.contains('tab-on'))uxTabletStatus()}catch(e){console.error('tablet status',e)}try{ckRender()}catch(e){console.error('coach',e)}return r}}
window.CKDBG={ckCur,ckKind,ckEquipment,CK};
if(typeof module!=='undefined')module.exports={CK,ckKind,ckPpeSet};

/* ---------- Tablet OS: app dock with icons + per-app header (V3) ----------
   The rugged device frame stays (ux.css). The software becomes a small operator OS: one app per job,
   icon dock at the bottom like a real tablet, the header names the open app and its context. */
const TOS={sig:''};
const TOS_I={task:'<path d="M9 6h11M9 12h11M9 18h11"/><path d="M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5L7.5 11"/><circle cx="5" cy="18" r="1.6"/>',
 br:'<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 11h7M9 15h7M9 19h4"/>',
 ord:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.5h6V4M8.5 10l2 2 4-4M8.5 16h7"/>',
 dev:'<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4.5M12 17.5v.5"/>',
 smp:'<path d="M9 3h6M10 3v6L5 19a1.5 1.5 0 0 0 1.3 2h11.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/><path d="M7.5 15h9"/>',
 man:'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19a2 2 0 0 1 2-2h13M8 7h7"/>',
 eqp:'<circle cx="12" cy="13" r="8"/><path d="M12 13l4-4M7 13h1.5M12 8v1.5M16.5 13H15"/>'};
const TOS_N={task:['Compito','Aufgaben','Il prossimo passo e come farlo','Nächster Schritt und wie'],br:['Batch record','Batch Record','MBR-SIM-APAP-001 · lotto SIM-0001','MBR-SIM-APAP-001 · Charge SIM-0001'],
 ord:['Ordine','Auftrag','Ordine di produzione PO-4471','Produktionsauftrag PO-4471'],dev:['Deviazioni','Abweichungen','Segnalare e documentare','Melden und dokumentieren'],
 smp:['Campioni','Proben','Prelievi e risultati','Probenahmen und Resultate'],man:['Manuale','Handbuch','Istruzioni e principi','Anweisungen und Grundsätze'],eqp:['Impianti','Anlagen','Stato degli apparecchi','Status der Apparate'],
 wb:['Pesata','Einwaage','Pesata WB-101 · cabina di pesata','Einwaage WB-101 · Wägekabine'],alm:['Allarmi','Alarme','Allarmi attivi e storico','Aktive Alarme und Verlauf'],trd:['Trend','Trends','Netto e cabina, ultimi minuti','Netto und Kabine, letzte Minuten']};
function tosArt(k){const a=typeof ASSET!=='undefined'&&ASSET['bio_app_'+k];return a?`<img class="tos-art" src="${a}" alt="" aria-hidden="true">`:`<svg class="tos-i" viewBox="0 0 24 24" aria-hidden="true">${TOS_I[k]||TOS_I.br}</svg>`}
function tosDock(){const tabs=$('#ttabs');if(!tabs)return;tabs.classList.add('tos-dock');tabs.setAttribute('role','tablist');
 tabs.querySelectorAll('button[data-tt]').forEach(b=>{const k=b.dataset.tt;b.setAttribute('role','tab');b.setAttribute('aria-selected',b.classList.contains('on')?'true':'false');
  if(!b.querySelector('.tos-i,.tos-art')&&TOS_I[k])b.insertAdjacentHTML('afterbegin',tosArt(k))})}
function tosHead(){const ab=$('#ux-ab');if(!ab)return;const k=GM.tt||'br',n=TOS_N[k]||TOS_N.br,sig=k+'|'+LANG;if(ab.dataset.tos===sig)return;
 ab.dataset.tos=sig;ab.className='tos-ab tos-'+k;ab.innerHTML=`<i>${tosArt(k)}</i><div><b>${acL(n[0],n[1])}</b><small>${acL(n[2],n[3])}</small></div>`}
{const uc0=uxChrome;uxChrome=function(...a){const r=uc0(...a);try{const ab=$('#ux-ab');if(ab&&!ab.querySelector('svg,.tos-art'))ab.dataset.tos='';tosHead()}catch(e){}return r}}
{const tt1=ttab;ttab=function(k){const r=tt1(k);try{uxTabletStatus();tosDock();tosHead();$$('#ttabs button[data-tt]').forEach(b=>b.setAttribute('aria-selected',b.classList.contains('on')?'true':'false'))}catch(e){}return r}}

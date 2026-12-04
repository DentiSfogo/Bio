/* ---------- Debrief / result screen (BIO-09, BIO-10) ----------
   Renders the assessment from sim/assess.js as a compact game result: outcome, evidence coverage, only the dimensions
   that were actually assessed, concrete strengths and errors, one next step, replay/review/return.
   The complete audit detail of the old report stays available in a collapsed "Full record" section. */
/* outcome title + one-line meaning; status chip text + colour class (texts resolved at render time) */
const DB_OUT={
 not_assessed:A=>[acL('Interrotto','Abgebrochen'),acL('Non valutato – troppo poche prove.','Nicht bewertet – zu wenig Nachweise.')],
 incomplete:A=>[acL('Parzialmente completato','Teilweise abgeschlossen')+' ('+A.coverage.done+' '+acL('di','von')+' '+A.coverage.total+')',acL('Valutato solo ciò che hai fatto davvero; il resto è aperto.','Bewertet wird nur, was du wirklich gemacht hast; der Rest ist offen.')],
 failed:A=>[acL('Completato – obiettivo non raggiunto','Abgeschlossen – Übungsziel nicht erreicht'),acL('C’è almeno un errore critico: va rivisto prima del prossimo turno.','Mindestens ein kritischer Fehler: vor der nächsten Schicht besprechen.')],
 needs_work:A=>[acL('Completato con errori','Abgeschlossen mit Mängeln'),acL('Il lavoro è fatto, ma alcune azioni vanno corrette.','Die Arbeit ist erledigt, aber einige Handlungen müssen besser werden.')],
 completed:A=>[acL('Completato','Abgeschlossen'),acL('Nessun errore osservato, ma troppe poche prove per giudicare tutte le aree.','Kein Fehler beobachtet, aber zu wenig Nachweise für alle Bereiche.')],
 passed:A=>[acL('Completato – obiettivo raggiunto','Abgeschlossen – Übungsziel erreicht'),acL('Risultato di esercizio: criteri illustrativi soddisfatti con prove osservate. Non è una qualifica.','Übungsergebnis: illustrative Kriterien mit beobachteten Nachweisen erfüllt. Keine Qualifikation.')]};
const DB_ST={
 not_assessed:['na',()=>acL('Non valutato – troppo poche prove','Nicht bewertet – zu wenig Nachweise')],insufficient:['na',()=>acL('Non valutato – troppo poche prove','Nicht bewertet – zu wenig Nachweise')],
 ok:['ok',()=>acL('In ordine','In Ordnung')],issues:['warn',()=>acL('Errori osservati','Fehler beobachtet')],critical:['bad',()=>acL('Critico','Kritisch')],
 complete:['ok',()=>acL('Completo','Vollständig')],partial:['warn',()=>acL('Parziale','Teilweise')],none:['na',()=>acL('Non iniziato','Nicht begonnen')],
 guided:['na',()=>acL('Non valutato – esercizio guidato','Nicht bewertet – geführte Übung')],demonstrated:['ok',()=>acL('Dimostrata nel simulatore','Im Simulator gezeigt')],
 not_demonstrated:['warn',()=>acL('Non ancora dimostrata','Noch nicht gezeigt')]};
const dbPl=(n,a,b)=>n+' '+(n===1?a:b);
/* one evidence line per dimension, always with its denominator or the reason it is not rated */
function dbDimLine(k,d,A){const R=A.rules,de=LANG==='de';
 if(k==='completion')return de?`${d.done} von ${dbPl(d.total,'Zeile','Zeilen')} visiert (${d.pct} %)`:`${d.done} di ${d.total} righe firmate (${d.pct} %)`;
 if(k==='safety'){if(d.st==='critical'||d.st==='issues')return de?`${dbPl(d.viol,'Verstoss','Verstösse')} beobachtet${d.crit?', davon '+d.crit+' kritisch':''}`:`${d.viol} ${d.viol===1?'violazione':'violazioni'} osservate${d.crit?', '+d.crit+' critiche':''}`;
  if(!d.obs)return de?`Noch kein Sicherheitsschritt beobachtet · Bewertung ab ${R.minSafetySteps}`:`Nessun passo di sicurezza osservato · valutazione da ${R.minSafetySteps}`;
  return de?`${dbPl(d.obs,'Sicherheitsschritt','Sicherheitsschritte')} beobachtet, kein Verstoss${d.st==='insufficient'?' · Bewertung ab '+R.minSafetySteps:''}`:`${d.obs} passi di sicurezza osservati, nessuna violazione`}
 if(k==='gmp'){if(d.n){const p=[];if(d.issues.fake)p.push(de?dbPl(d.issues.fake,'Häkchen ohne Kontrolle','Häkchen ohne Kontrolle'):d.issues.fake+' spunte senza controllo');if(d.issues.exc)p.push(de?dbPl(d.issues.exc,'Eintrag ausserhalb Toleranz','Einträge ausserhalb Toleranz'):d.issues.exc+' registrazioni fuori tolleranza');if(d.issues.missed)p.push(de?dbPl(d.issues.missed,'übersehener Befund','übersehene Befunde'):d.issues.missed+' anomalie non viste');if(d.issues.open)p.push(de?dbPl(d.issues.open,'offene Abweichung','offene Abweichungen'):d.issues.open+' deviazioni aperte');if(d.issues.bad)p.push(de?dbPl(d.issues.bad,'unvollständige Abweichung','unvollständige Abweichungen'):d.issues.bad+' deviazioni incomplete');return p.join(' · ')}
  if(!d.rows)return de?`Noch keine Zeile selbst visiert · Bewertung ab ${R.minRows} Zeilen`:`Nessuna riga firmata · valutazione da ${R.minRows} righe`;
  return de?`${d.clean} von ${dbPl(d.rows,'visierten Zeile','visierten Zeilen')} fehlerfrei${d.st==='insufficient'?' · Bewertung ab '+R.minRows+' Zeilen':''}`:`${d.clean} di ${d.rows} righe firmate senza errori · valutazione da ${R.minRows} righe`}
 if(k==='competency')return d.lvl===0?(de?'Geführte Übung: Hilfen waren aktiv, Kompetenz wird erst selbständig gemessen':'Esercizio guidato: aiuti attivi, la competenza si misura in autonomia'):(de?'Selbständig, gemessen an beobachteten Handlungen':'In autonomia, misurata sulle azioni osservate');
 if(k==='quality')return d.st==='ok'?(de?'QC-Resultat konform':'Risultato QC conforme'):(de?'QC-Resultat nicht konform':'Risultato QC non conforme');
 if(k==='inspection')return de?dbPl(d.n,'Beobachtung','Beobachtungen'):d.n+' osservazioni';return ''}
/* Decorative feedback: the evidence evaluator alone selects strengths. */
const DB_ART=Object.freeze({ppe:'safety',safetySteps:'safety',rowsClean:'records',anomFound:'investigation',devGood:'investigation',lines:'verification'});
function dbStrengthArt(k){const a=typeof ASSET!=='undefined'&&Object.prototype.hasOwnProperty.call(DB_ART,k)&&ASSET['bio_award_'+DB_ART[k]];return typeof a==='string'&&a.startsWith('data:image/webp;base64,')?`<img class="db-award-art" src="${a}" alt="" aria-hidden="true" decoding="async">`:''}
function dbStrength(s){const de=LANG==='de';return {
 ppe:de?'Basis-PSA angezogen, bevor du die Produktion betreten hast':'DPI di base indossati prima di entrare in reparto',
 safetySteps:de?`${s.n} Sicherheitsschritte korrekt ausgeführt (PSA, Erdung, Ventilstellung)`:`${s.n} passi di sicurezza eseguiti correttamente`,
 rowsClean:de?`${s.n} Zeilen nach echter Kontrolle fehlerfrei visiert`:`${s.n} righe firmate senza errori dopo un controllo reale`,
 anomFound:de?dbPl(s.n,'Befund erkannt und gemeldet','Befunde erkannt und gemeldet'):`${s.n} anomalie trovate e segnalate`,
 devGood:de?dbPl(s.n,'Abweichung vollständig dokumentiert','Abweichungen vollständig dokumentiert'):`${s.n} deviazioni documentate per intero`,
 lines:de?`${s.n} von ${s.tot} Prüfpunkten vor Ort richtig beurteilt (Ist mit Kriterium verglichen)`:`${s.n} di ${s.tot} punti di controllo valutati correttamente`}[s.k]||''}
function dbIssue(i){const de=LANG==='de';switch(i.k){
 case 'viol':return [t(i.msg),i.vk==='ppe'?(de?'Ohne PSA bist du Staub, Lösemitteln und Funken (Ex-Zone) ungeschützt ausgesetzt, und das Produkt ist nicht vor dir geschützt.':'Senza DPI sei esposto a polveri, solventi e scintille (zona Ex), e il prodotto non è protetto da te.'):(de?'Sicherheitsregeln schützen dich und die Kollegen: zuerst sichern, dann arbeiten.':'Le regole di sicurezza proteggono te e i colleghi.')];
 case 'lines':return [de?`${i.n} von ${i.tot} Prüfpunkten falsch beurteilt`:`${i.n} di ${i.tot} punti valutati in modo errato`,de?'Vergleiche jeden Ist-Wert mit dem Kriterium (min = gleich oder höher, max = gleich oder tiefer), bevor du entscheidest.':'Confronta ogni valore con il criterio prima di decidere.'];
 case 'fake':return [de?dbPl(i.n,'Häkchen gesetzt, ohne vor Ort zu prüfen','Häkchen gesetzt, ohne vor Ort zu prüfen'):i.n+' spunte senza controllo sul posto',de?'Ein Häkchen bestätigt eine Beobachtung. Ohne Beobachtung ist der Eintrag falsch (Datenintegrität).':'Una spunta conferma un’osservazione: senza osservazione il dato è falso.'];
 case 'gdp':return [de?dbPl(i.n,'Eintrag ausserhalb der Toleranz','Einträge ausserhalb der Toleranz'):i.n+' registrazioni fuori tolleranza',de?'Abweichende Werte nicht übergehen: melden und korrekt korrigieren.':'Valori fuori tolleranza: segnalare e correggere correttamente.'];
 case 'missed':return [de?dbPl(i.n,'vorhandener Befund nicht erkannt','vorhandene Befunde nicht erkannt'):i.n+' anomalie presenti non viste',de?'Etiketten, Status und Zustand vor Ort ansehen, bevor du visierst.':'Guarda etichette e stato sul posto prima di firmare.'];
 case 'devOpen':return [de?dbPl(i.n,'Abweichung offen gelassen','Abweichungen offen gelassen'):i.n+' deviazioni lasciate aperte',de?'Eine erkannte Abweichung wird erfasst und an die Schichtleitung/QA gemeldet.':'Una deviazione va registrata e segnalata.'];
 case 'devBad':return [de?dbPl(i.n,'Abweichung unvollständig erfasst','Abweichungen unvollständig erfasst'):i.n+' deviazioni incomplete',de?'Sofortmassnahme, Klassifizierung, Ursache, CAPA und Meldung gehören dazu.':'Servono misura immediata, classificazione, causa, CAPA e segnalazione.'];
 case 'quality':return [de?'QC-Resultat nicht konform':'Risultato QC non conforme',de?'Die Qualitätseinheit entscheidet; die Ursache liegt meist in einem Prozessschritt.':'Decide la funzione qualità; la causa è in un passo di processo.'];
 case 'inspection':return [de?'Kritische Beobachtung bei der Inspektion':'Osservazione critica in ispezione',de?'Nur sagen, was du weisst, und den Nachweis zeigen.':'Rispondi solo con ciò che sai e mostra il documento.'];
 case 'incomplete':return [de?`${dbPl(i.n,'Zeile','Zeilen')} der Mission nicht erledigt`:`${i.n} righe della missione non fatte`,de?'Offene Arbeit geht mit einer Übergabe an die nächste Schicht.':'Il lavoro aperto passa al turno successivo con una consegna.'];}
 return ['','']}
function dbNext(A){const de=LANG==='de',n=A.next,iss=A.issues.find(i=>i.sev==='cri')||A.issues.find(i=>i.k!=='incomplete');
 if(A.outcome==='not_assessed')return n&&n.sub?(de?`Starte neu und erledige den ersten Schritt: ${n.sub}`:`Ricomincia e fai il primo passo: ${n.sub}`):(de?'Starte die Mission neu und spiele mindestens den ersten Arbeitsschritt.':'Ricomincia e gioca almeno il primo passo.');
 if(iss){const x=dbIssue(iss);return (de?'Zuerst verbessern: ':'Prima correggi: ')+x[0]+'. '+x[1]}
 if(A.outcome==='incomplete'&&n)return n.sub?(de?`Weiter bei ${n.row}: ${n.sub}`:`Continua da ${n.row}: ${n.sub}`):(de?`Weiter bei ${n.row}: ${n.op}`:`Continua da ${n.row}: ${n.op}`);
 if(A.lvl===0)return de?'Nächste Stufe: dieselbe Mission selbständig, mit Hilfe nur auf Anfrage.':'Prossimo livello: la stessa missione in autonomia.';
 return de?'Nächste Mission oder dieselbe Mission als Prüfung ohne Hilfen.':'Prossima missione o la stessa come esame.'}
function dbHTML(A,o){const de=LANG==='de',O=DB_OUT[A.outcome](A),D=A.dims;
 const chip=st=>{const s=DB_ST[st]||DB_ST.not_assessed;return `<span class="db-chip db-${s[0]}">${esc(s[1]())}</span>`};
 const tile=(k,name,d)=>`<div class="db-tile"><small>${esc(name)}</small>${chip(d.st)}<p>${esc(dbDimLine(k,d,A))}</p></div>`;
 const tiles=[tile('completion',de?'Abschluss':'Completamento',D.completion),tile('safety',de?'Sicherheitsverhalten':'Sicurezza',D.safety),tile('gmp',de?'GMP und Dokumentation':'GMP e documentazione',D.gmp)];
 if(D.quality.st!=='not_assessed')tiles.push(tile('quality',de?'Produktqualität':'Qualità del prodotto',D.quality));
 if(D.inspection.st!=='not_assessed')tiles.push(tile('inspection',de?'Inspektion':'Ispezione',D.inspection));
 tiles.push(tile('competency',de?'Kompetenz':'Competenza',D.competency));
 const S=A.strengths.map(s=>`<li>${dbStrengthArt(s.k)}<span>${esc(dbStrength(s))}</span></li>`).join('');
 const I=A.issues.filter(i=>i.k!=='incomplete'||A.outcome!=='not_assessed').map(i=>{const x=dbIssue(i);return `<li class="db-${i.sev}"><b>${esc(x[0])}</b><small>${esc(x[1])}</small></li>`}).join('');
 const cov=A.coverage;
 return `<div class="mbox rep db" role="dialog" aria-modal="true" aria-labelledby="db-t">
 <header class="db-hero db-o-${A.outcome}"><div class="db-kick">${esc(o.kick)}</div><h2 id="db-t" tabindex="-1">${esc(O[0])}</h2><p class="lead">${esc(O[1])}</p>
  <div class="db-cov" role="img" aria-label="${esc(dbDimLine('completion',cov,A))}"><div class="db-bar"><i style="width:${cov.pct}%"></i></div><span>${esc(dbDimLine('completion',cov,A))}</span></div></header>
 <div class="db-body"><section class="db-tiles">${tiles.join('')}</section>
 <section class="db-two"><div><h3>${de?'Das hast du gezeigt':'Cosa hai dimostrato'}</h3>${S?`<ul class="db-list db-good">${S}</ul>`:`<p class="db-empty">${de?'Noch nichts Bewertbares: es wurde keine Handlung beobachtet, die als Stärke zählt.':'Ancora nulla di valutabile.'}</p>`}</div>
  <div><h3>${de?'Das musst du verbessern':'Cosa migliorare'}</h3>${I?`<ul class="db-list">${I}</ul>`:`<p class="db-empty">${A.outcome==='not_assessed'?(de?'Kein Fehler beobachtet, aber auch keine bewertbare Arbeit.':'Nessun errore osservato, ma nemmeno lavoro valutabile.'):(de?'Kein Fehler beobachtet.':'Nessun errore osservato.')}</p>`}</div></section>
 <section class="db-next"><h3>${de?'Nächster Schritt':'Prossimo passo'}</h3><p>${esc(dbNext(A))}</p></section>
 ${o.notes||''}
 <details class="db-audit"><summary>${de?'Vollständiges Protokoll und Bewertungsregeln':'Registro completo e regole di valutazione'}</summary>
  <div class="db-rules"><b>${de?'So wird bewertet':'Come si valuta'}</b><ul>
   <li>${de?`Abschluss = visierte Zeilen ÷ Zeilen der Mission (${cov.total}).`:`Completamento = righe firmate ÷ righe della missione (${cov.total}).`}</li>
   <li>${de?`Sicherheit wird erst ab ${A.rules.minSafetySteps} beobachteten Sicherheitsschritten bewertet; jeder Verstoss zählt immer.`:`Sicurezza valutata da ${A.rules.minSafetySteps} passi osservati; ogni violazione conta sempre.`}</li>
   <li>${de?`GMP/Dokumentation wird erst ab ${A.rules.minRows} selbst visierten Zeilen bewertet.`:`GMP valutata da ${A.rules.minRows} righe firmate.`}</li>
   <li>${de?'Fehlen von Fehlern ist keine Stärke. Kompetenz zeigt sich nur in selbständiger Übung oder Prüfung.':'L’assenza di errori non è un punto di forza.'}</li>
   <li>${de?'Illustrative Kriterien eines Trainingsprototyps; keine betriebliche Qualifikation, keine validierte Bewertung.':'Criteri illustrativi di un prototipo; nessuna qualifica.'}</li></ul></div>
  ${o.detail}</details></div>
 <footer class="mbtn db-act"><button class="b" id="rqa">${de?'QA-Prüfung':'Revisione QA'}</button><button class="b" id="rbr">${esc(t('Apri il batch record'))}</button><button class="b big" id="rnew">${esc(t('Nuovo turno'))}</button></footer></div>`}
if(typeof module!=='undefined')module.exports={DB_OUT,DB_ST,DB_ART,dbStrengthArt};

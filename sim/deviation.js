/* ================= ABWEICHUNGSTRAINING =================
   Eigener Modus der freigeschalteten Anlage: ein einzelnes, wiederholbares Szenario auf Basis der bestehenden Anomalien
   des Prozessmodells (sim/field.js FIX, sim/events.js). Dasselbe Modell, dieselben Verriegelungen, dieselben Geräte wie
   in der Produktion; ausser dem gewählten Szenario sind alle zufälligen Anomalien aus. Der Lauf zählt nicht als Übung oder
   Prüfung und verändert keinen Trainingsstand. Szenarien sind Lehrbeispiele, keine Standort-SOPs. */
const DVT={pending:null,active:null};
const DVT_SC=[
 {id:'docVer',mission:'m1',n:'Falsche Dokumentenversion',goal:'Dokumente vor dem Start vergleichen und eine Abweichung erkennen.',trigger:'Der gedruckte Batch Record trägt eine andere Version als der Auftrag.',expect:'Beim Dokumentencheck (Tablet, Reiter «Auftrag») die Abweichung erkennen, nicht arbeiten, melden und Klärung durch QS abwarten.',key:'docVer'},
 {id:'tagExp',mission:'m1',n:'Reinigungsstatus abgelaufen',goal:'Statusschilder nicht nur lesen, sondern das Datum beurteilen.',trigger:'Ein Gerät trägt «gereinigt», die Gültigkeit ist abgelaufen.',expect:'Gerät nicht in Betrieb nehmen, als «zu reinigen» kennzeichnen und die Reinigung veranlassen.',key:'tagExp@'},
 {id:'lotMis',mission:'m1',n:'Falsche Materialidentifikation',goal:'Chargennummer und Freigabestatus beim Entnehmen prüfen.',trigger:'Eine Palette aus der Quarantäne steht bei den freigegebenen Materialien.',expect:'Etikett und Status lesen, Palette nicht verwenden, Logistik und QS informieren.',key:'lotMis'},
 {id:'cal:HY1',mission:'m1',n:'Kalibrierung abgelaufen',goal:'Kalibrierplaketten bei den Anlagenprüfungen kontrollieren.',trigger:'Die Plakette eines Analysators an HY1 ist abgelaufen.',expect:'Messung nicht verwenden, E&I rufen, Wiederkalibrierung abwarten, dokumentieren.',key:'cal:HY1'},
 {id:'saf:h2det',mission:'m1',n:'Wasserstoffdetektor defekt',goal:'Sicherheitseinrichtungen vor der Wasserstoffzufuhr prüfen.',trigger:'Der Wasserstoffdetektor AT-1020 an HY1 meldet einen Fehler.',expect:'Nicht mit Wasserstoff arbeiten, E&I informieren, Funktionsprüfung mit Prüfgas abwarten.',key:'saf:h2det'},
 {id:'cloth',mission:'m3',n:'Zentrifugentuch beschädigt',goal:'Zentrifuge vor dem Start prüfen; Folgen eines übersehenen Schadens erkennen.',trigger:'Das Filtertuch von Z1 ist gerissen.',expect:'Beim Check an Z1 den Schaden erkennen, nicht starten, Instandhaltung rufen (LOTO vor dem Öffnen).',key:'cloth'},
 {id:'cartridge',mission:'m4',n:'Filterkerze F1 undicht',goal:'Heissfiltration überwachen und bei Durchschlag reagieren.',trigger:'Eine Dichtung an einer Kerze von F1 sitzt nicht richtig.',expect:'Vor dem Transfer prüfen; bei schwarzen Partikeln im Filtrat Transfer stoppen und melden.',key:'cartridge'},
 {id:'plate',mission:'m5',n:'Filterboden der Nutsche beschädigt',goal:'Nutsche vor dem Befüllen kontrollieren.',trigger:'Der Filterboden von N1 ist beschädigt.',expect:'Beim Check an N1 erkennen, nicht beschicken, Instandhaltung rufen.',key:'plate'}];
function dvtPick(){card({title:'Abweichungstraining',sub:'Wähle ein Szenario. Der Lauf zählt nicht als Prüfung.',wide:true,body:`<p class="pg-hint">Dasselbe Prozessmodell und dieselben Sicherheitsverriegelungen wie in der Produktion. Nur das gewählte Szenario ist aktiv, nichts davon beeinflusst deinen Trainingsstand.</p>`+DVT_SC.map(s=>`<article class="pg-mod"><header><div><b>${esc(s.n)}</b><small>Lernziel: ${esc(s.goal)}</small></div></header><p class="pg-goal"><b>Auslöser:</b> ${esc(s.trigger)}</p><div class="pg-act"><button class="b pg-pri" data-dvt="${s.id}">Szenario starten</button></div></article>`).join(''),btns:[{l:'Schliessen',c:'big'}],
  after:()=>$$('#card [data-dvt]').forEach(b=>b.onclick=()=>{const sc=DVT_SC.find(x=>x.id===b.dataset.dvt);closeCard();DVT.pending=sc;gtaStart(sc.mission,1);if(!GM.started)DVT.pending=null})})}
/* Szenario nach dem Start anwenden: Zufallsanomalien weg, nur das gewählte bleibt */
{const gs1=gmStart;gmStart=function(mid,lvl,name){const sc=DVT.pending;DVT.pending=null;const r=gs1(mid,lvl,name);if(r===false||!sc)return r;
  for(const k of Object.keys(FLD.anom))delete FLD.anom[k];EVS.plan=[];EVS.fired={};FLD.mess=FLD.mess.filter(m=>!m.left);
  const a=Object.assign({},sc);
  if(sc.id==='tagExp'){const id=LCEQ[0];FLD.tagInfo[id].valid='30.11.2026';FLD.anom['tagExp@'+id]=1;a.key='tagExp@'+id}
  else if(sc.id==='lotMis')FLD.anom.lotMis='PNP-2312';else FLD.anom[sc.key]=1;
  DVT.active=a;if(GM.pg)GM.pg.dev=sc.id;return r}}
/* Auswertung: Lernziel, erwartete Reaktion, ob eskaliert wurde; kein Eintrag im Trainingsstand */
{const tr1=trReport;trReport=function(e){if(!DVT.active)return tr1(e);const sc=DVT.active;if(GM.pg){GM.pgDone=true;GM.pg.preview=true}
  const f=FLD.fix&&FLD.fix[sc.key],done=!!(f&&f.st==='done');
  return `<div class="note i"><b>Abweichungstraining: ${esc(sc.n)}</b><p><b>Lernziel:</b> ${esc(sc.goal)}</p><p><b>Erwartete Reaktion:</b> ${esc(sc.expect)}</p><p><b>Dein Lauf:</b> ${f?(done?'Abweichung erkannt, eskaliert und behoben.':'Abweichung erkannt und eskaliert, Behebung noch offen.'):'Abweichung nicht eskaliert.'}${FLD.viol.length?' Sicherheitsverstösse: '+FLD.viol.length+'.':''}${DV.length?' Dokumentierte Abweichungen: '+DV.length+'.':''}</p><p>Dieser Lauf verändert deinen Trainingsstand nicht. Szenario als Lehrbeispiel, keine Standort-SOP.</p></div>`}}
{const gr0=gmReport;gmReport=function(){gr0();DVT.active=null}}
/* Schaltfläche in der Trainingsübersicht: Operator (Anlage freigeschaltet) sowie Trainer/Administratoren */
new MutationObserver(()=>{const c=$('#card');if(!W3.ok||!c||c.hidden||!c.querySelector('.pg-mod,.pg-sec'))return;
 for(const b of c.querySelectorAll('button[disabled]'))if(/^Abweichungstraining/.test(b.textContent.trim())){b.disabled=false;b.title='';b.textContent='Abweichungstraining';b.onclick=dvtPick}
 if(!c.querySelector('#dvt-staff')&&pgStaff()&&c.querySelector('[data-pgs="full|0"]')){const row=c.querySelector('[data-pgs="full|0"]').parentNode;const x=document.createElement('button');x.id='dvt-staff';x.className='b';x.textContent='Abweichungstraining';x.onclick=dvtPick;row.appendChild(x)}}).observe($('#card'),{childList:true,subtree:true});
window.DVTDBG={DVT,DVT_SC,dvtPick};
/* Die alte «Akademie» (Fragebogen) ist durch das praktische Training ersetzt: der Knopf öffnet die Trainingsübersicht */
trMenu=function(){pgScreen()};

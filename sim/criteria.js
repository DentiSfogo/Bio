/* ================= ANNAHMEKRITERIEN: zuerst verstehen, dann entscheiden (Integration, shared layer) =================
   Every Konform / Nicht konform decision on the plant panel (sim/plantui.js, all template items) and on the status tag (cardTag)
   gets, before the decision (on-site check cards cardInsp are taught by sim/teach.js, Academy):
     1 Was prüfe ich?   2 Warum ist das wichtig?   3 Annahmekriterium (with its source class)
     4 So liest du den Wert (gauge for numeric / date evidence)   5 Wenn nicht konform: was tun?
   Mode policy (assistance fades):
     guided  full lesson, gauge with acceptance zone, Alex explains the first time; the decision is locked until the learner
             has classified two worked examples (one conform, one not) correctly. The real item is never pre-judged.
     auto    (independent practice) task + criterion + neutral gauge; reasons/examples folded under «Hilfe»;
             after two own decisions of the same kind the criterion is folded as well.
     exam    only «Was prüfe ich?». No criterion, no gauge, no colour coding, no hint: the learner must know the rule.
   Honesty (CLAUDE.md, docs/SOURCES.md): every criterion is labelled
     sim = Simulator-Annahme of this training prototype (the rule the simulation itself evaluates: I_.truth in sim/plant.js,
           INSP.ok / tagTruth in sim/field.js) — NOT a site requirement;
     ref = public reference (named), still «am Standort gilt die validierte SOP / Spezifikation».
   No criterion is added that the simulation does not evaluate; where the simulation has no numeric limit, none is shown. */
const CRS=(it,de,src,ref)=>({it,de,src,ref:ref||''});
const CR={
 ident:{what:['Che l’apparecchio davanti a te sia quello previsto dall’ordine.','Ob die Anlage vor dir die im Auftrag vorgesehene ist.'],
  why:['Solo l’attrezzatura elencata per l’ordine PO-4471 può essere usata: un apparecchio scambiato significa parametri sbagliati o contaminazione crociata.','Nur die für den Auftrag PO-4471 aufgeführte Ausrüstung darf verwendet werden: eine verwechselte Anlage bedeutet falsche Parameter oder Kreuzkontamination.'],
  crit:[CRS('Numero sulla targhetta = numero nell’elenco dell’attrezzatura PO-4471','Nummer auf dem Typenschild = Nummer in der Ausrüstungsliste PO-4471','sim')],
  read:['Confronta carattere per carattere targhetta, elenco e piano.','Vergleiche Typenschild, Liste und Stock Zeichen für Zeichen.'],
  bad:['Non usarlo, non vistare, avvisa il capoturno.','Nicht verwenden, nicht visieren, Schichtleitung informieren.'],
  ex:[['R2 · targhetta R2 · in elenco','R2 · Typenschild R2 · aufgeführt',1,'Targhetta ed elenco coincidono.','Typenschild und Liste stimmen überein.'],['R2 · targhetta R3','R2 · Typenschild R3',0,'Il numero non coincide: è un altro apparecchio.','Die Nummer stimmt nicht: das ist eine andere Anlage.']]},
 clean:{what:['Lo stato di pulizia sul cartellino e se la pulizia è ancora valida oggi.','Den Reinigungsstatus auf dem Statusschild und ob die Reinigung heute noch gültig ist.'],
  why:['Residui del lotto precedente o del detergente finirebbero nel prodotto. Dopo la data di validità la pulizia non è più documentata.','Reste der Vorcharge oder des Reinigungsmittels würden ins Produkt gelangen. Nach dem Gültigkeitsdatum ist die Reinigung nicht mehr belegt.'],
  crit:[CRS('Cartellino «PULITO»','Statusschild «GEREINIGT»','sim','ICH Q7 Kap. 5'),CRS('«Valido fino al» uguale o dopo la data di oggi','«Gültig bis» gleich oder nach dem heutigen Datum','sim')],
  read:['Leggi lo stato, poi confronta «valido fino al» con la data di oggi sulla linea del tempo.','Lies den Status, dann vergleiche «Gültig bis» mit dem heutigen Datum auf der Zeitachse.'],
  bad:['«Non conforme»: non usarlo, chiedi una nuova pulizia al capoturno, deviazione.','«Nicht konform»: nicht verwenden, neue Reinigung über die Schichtleitung veranlassen, Abweichung.'],
  ex:[['GEREINIGT · gültig bis 05.12. · heute 02.12.','GEREINIGT · gültig bis 05.12. · heute 02.12.',1,'Pulito e ancora valido.','Gereinigt und noch gültig.'],['GEREINIGT · gültig bis 30.11. · heute 02.12.','GEREINIGT · gültig bis 30.11. · heute 02.12.',0,'Il cartellino dice pulito, ma la validità è scaduta.','Das Schild sagt gereinigt, aber die Gültigkeit ist abgelaufen.']]},
 area:{what:['Che intorno all’apparecchio non ci sia niente del lotto precedente (line clearance).','Dass um die Anlage nichts von der Vorcharge liegt (Line Clearance).'],
  why:['Un’etichetta o un materiale di un altro lotto può finire sul contenitore sbagliato: scambio (mix-up).','Eine Etikette oder Material einer anderen Charge kann am falschen Gebinde landen: Verwechslung (Mix-up).'],
  crit:[CRS('Nessun materiale, etichetta o documento di un altro lotto nell’area','Kein Material, keine Etikette und kein Dokument einer anderen Charge im Bereich','sim','GMP-Grundsatz Line Clearance')],
  read:['Guarda pavimento, superfici e documenti: tutto deve riguardare solo SIM-0001.','Schau Boden, Flächen und Dokumente an: alles darf nur Charge SIM-0001 betreffen.'],
  bad:['Raccogli il pezzo estraneo, annullalo e consegnalo; segnala. Poi ricontrolla.','Fremdes Teil aufnehmen, ungültig machen und abgeben; melden. Danach neu prüfen.'],
  ex:[['Boden sauber · nur Dokumente SIM-0001','Boden sauber · nur Dokumente SIM-0001',1,'Niente del lotto precedente.','Nichts von der Vorcharge.'],['Etikette «SIM-0000» am Boden','Etikette «SIM-0000» am Boden',0,'Un’etichetta di un altro lotto: rischio di scambio.','Eine Etikette einer anderen Charge: Verwechslungsgefahr.']]},
 cal:{what:['Lo stato di taratura dello strumento (il bollino), non la taratura stessa.','Den Kalibrierstatus des Instruments (die Plakette), nicht die Kalibrierung selbst.'],
  why:['Un valore misurato vale quanto la taratura dello strumento: con taratura scaduta peso, temperatura o pressione non sono dimostrati.','Ein Messwert ist nur so verlässlich wie die Kalibrierung: mit abgelaufener Kalibrierung sind Gewicht, Temperatur oder Druck nicht belegt.'],
  crit:[CRS('Bollino «valido fino» uguale o dopo la data di oggi','Plakette «gültig bis» gleich oder nach dem heutigen Datum','sim','ICH Q7 Kap. 5 (Kalibrierung)')],
  read:['Confronta la data del bollino con oggi sulla linea del tempo.','Vergleiche das Datum der Plakette mit heute auf der Zeitachse.'],
  bad:['Non usare lo strumento, chiama E&I, deviazione. Se hai già misurato: valutare l’impatto sulle misure.','Instrument nicht verwenden, E&I rufen, Abweichung. Wurde schon gemessen: Auswirkung auf die Messungen bewerten.'],
  ex:[['Plakette gültig bis 31.03.2027 · heute 02.12.2026','Plakette gültig bis 31.03.2027 · heute 02.12.2026',1,'La data è nel futuro: taratura valida.','Das Datum liegt in der Zukunft: Kalibrierung gültig.'],['Plakette gültig bis 30.11.2026 · heute 02.12.2026','Plakette gültig bis 30.11.2026 · heute 02.12.2026',0,'Scaduta due giorni fa.','Seit zwei Tagen abgelaufen.']]},
 psv:{what:['Disco di rottura e valvola di sicurezza del recipiente.','Berstscheibe und Sicherheitsventil des Behälters.'],
  why:['Proteggono il recipiente dalla sovrapressione. Una valvola con intercetto chiuso non protegge niente.','Sie schützen den Behälter vor Überdruck. Ein Ventil mit geschlossener Absperrung schützt nichts.'],
  crit:[CRS('Disco integro, indicatore di rottura non intervenuto','Berstscheibe intakt, Berstindikator nicht angesprochen','sim'),CRS('Valvola piombata, intercetto bloccato aperto','Sicherheitsventil plombiert, Absperrung offen verriegelt','sim')],
  read:['Leggi lo stato di ciascun dispositivo: tutti e due devono essere in ordine.','Lies den Zustand jeder Einrichtung: beide müssen in Ordnung sein.'],
  bad:['Non mettere in uso, manutenzione, deviazione.','Nicht in Betrieb nehmen, Instandhaltung rufen, Abweichung.'],
  ex:[['Indikator nicht angesprochen · Ventil plombiert, offen','Indikator nicht angesprochen · Ventil plombiert, offen',1,'Entrambi pronti a intervenire.','Beide bereit auszulösen.'],['Absperrung vor dem Ventil geschlossen','Absperrung vor dem Ventil geschlossen',0,'La valvola non può scaricare.','Das Ventil kann nicht abblasen.']]},
 gnd:{what:['La messa a terra dell’apparecchio.','Die Erdung der Anlage.'],
  why:['Nel simulatore il reparto è zona Ex: una carica elettrostatica può dare una scintilla e accendere solventi o idrogeno.','Im Simulator ist der Betrieb Ex-Zone: elektrostatische Aufladung kann einen Funken geben und Lösemittel oder Wasserstoff zünden.'],
  crit:[CRS('Cavi di terra collegati, morsetti serrati','Erdungskabel angeschlossen, Klemmen fest','sim','ATEX 1999/92/EG')],
  read:['Ogni cavo collegato e ogni morsetto serrato.','Jedes Kabel ist angeschlossen und jede Klemme ist fest.'],
  bad:['Non partire, chiama E&I.','Nicht starten und E&I rufen.'],
  ex:[['Kabel angeschlossen, Klemmen fest','Kabel angeschlossen, Klemmen fest',1,'Terra continua.','Erdung durchgehend.'],['Klemme lose','Klemme lose',0,'Collegamento non sicuro.','Verbindung nicht gesichert.']]},
 seal:{what:['Il liquido di sbarramento della tenuta dell’agitatore (thermosiphon).','Die Sperrflüssigkeit der Gleitringdichtung des Rührwerks (Thermosiphon).'],
  why:['Il liquido lubrifica e raffredda la tenuta e impedisce che il contenuto del reattore esca. Livello basso = tenuta a secco, perdita possibile.','Die Flüssigkeit schmiert und kühlt die Dichtung und verhindert, dass Reaktorinhalt austritt. Tiefer Füllstand = Dichtung läuft trocken, Leck möglich.'],
  crit:[CRS('Livello thermosiphon ≥ 40 %','Thermosiphon-Füllstand ≥ 40 %','sim'),CRS('Pressione di sbarramento sopra la pressione di processo','Sperrdruck über dem Prozessdruck','sim')],
  read:['Il segno sulla scala è il minimo: il valore deve stare a destra del segno.','Der Strich auf der Skala ist das Minimum: der Wert muss rechts davon liegen.'],
  bad:['Non partire, manutenzione (rabbocco), deviazione.','Nicht starten, Instandhaltung (Nachfüllen), Abweichung.'],
  ex:[['Füllstand 65 % · min 40','Füllstand 65 % · min 40',1,'65 è sopra 40.','65 liegt über 40.'],['Füllstand 30 % · min 40','Füllstand 30 % · min 40',0,'30 è sotto il minimo.','30 liegt unter dem Minimum.']]},
 h2det:{what:['I rilevatori di idrogeno della zona.','Die Wasserstoffmelder der Zone.'],
  why:['L’idrogeno è infiammabile in aria da circa 4 a 75 % in volume. Un rilevatore guasto non darebbe l’allarme.','Wasserstoff ist in Luft von etwa 4 bis 75 Vol.-% zündfähig. Ein gestörter Melder würde nicht alarmieren.'],
  crit:[CRS('Tutti i rilevatori in servizio (LED verde), prova con gas eseguita','Alle Melder in Betrieb (LED grün), Gasprüfung durchgeführt','sim')],
  read:['LED verde = in servizio; giallo = guasto.','LED grün = in Betrieb; gelb = Störung.'],
  bad:['Non iniziare l’idrogenazione, chiama E&I, deviazione.','Hydrierung nicht starten, E&I rufen, Abweichung.'],
  ex:[['AT-1020 LED grün','AT-1020 LED grün',1,'In servizio.','In Betrieb.'],['AT-1020 LED gelb','AT-1020 LED gelb',0,'Guasto: la zona non è sorvegliata.','Störung: die Zone ist nicht überwacht.']]},
 n2:{what:['L’azoto per l’inertizzazione del reattore.','Den Stickstoff für die Inertisierung des Reaktors.'],
  why:['Prima dell’idrogeno l’azoto scaccia l’ossigeno. Con pressione troppo bassa l’inertizzazione non è sicura.','Vor dem Wasserstoff verdrängt Stickstoff den Sauerstoff. Mit zu wenig Druck ist die Inertisierung nicht sicher.'],
  crit:[CRS('Azoto di rete al reattore ≥ 5,0 barg','Netzstickstoff am Reaktor ≥ 5,0 barg','sim'),CRS('Valvola di intercetto aperta','Absperrventil offen','sim')],
  read:['Il segno è il minimo 5,0 barg: il valore deve stare a destra.','Der Strich ist das Minimum 5,0 barg: der Wert muss rechts davon liegen.'],
  bad:['Non partire, avvisa servizi e utilities, deviazione.','Nicht starten, Betriebsmedien/Utilities informieren, Abweichung.'],
  ex:[['Stickstoff 6,0 barg · min 5,0','Stickstoff 6,0 barg · min 5,0',1,'6,0 è sopra 5,0.','6,0 liegt über 5,0.'],['Stickstoff 4,2 barg · min 5,0','Stickstoff 4,2 barg · min 5,0',0,'4,2 è sotto il minimo.','4,2 liegt unter dem Minimum.']]},
};
/* composed kinds */
CR.tag={what:['Cartellino di stato e area dell’apparecchio prima di metterlo IN USO.','Statusschild und Bereich der Anlage, bevor sie IN GEBRAUCH gesetzt wird.'],why:CR.clean.why,crit:[...CR.clean.crit,...CR.area.crit],read:CR.clean.read,bad:CR.clean.bad,ex:[CR.clean.ex[0],CR.area.ex[1]]};
/* which lesson belongs to a check */
const CRK={tcal:'cal',ancal:'cal',balcal:'cal',pcal:'cal',lccal:'cal'};
function crKind(k){if(!k)return null;k=String(k);if(CRK[k])return CRK[k];if(CR[k])return k;if(k.startsWith('cal:'))return 'cal';return null}
const crL=p=>acL(p[0],p[1]);
const crMode=()=>typeof MODE==='undefined'?'guided':MODE==='exam'?'exam':MODE==='guided'?'guided':'auto';
const crSt=kind=>{if(typeof FLD==='undefined')return {};FLD.learn=FLD.learn||{};return FLD.learn[kind]=FLD.learn[kind]||{ex:{},n:0}};
/* decision locked: guided only, until both worked examples were classified correctly once */
function crLocked(kind){if(!kind||!CR[kind]||crMode()!=='guided')return false;const s=crSt(kind);return !CR[kind].ex.every((e,i)=>s.ex[i]===1)}
const CRLOCKMSG=()=>acL('Completa entrambi gli esempi per sbloccare la verifica reale.','Löse beide Übungsbeispiele richtig, um die Anlagenentscheidung freizuschalten.');
/* ---- gauges from the real evidence rows (value · min/max limit, or a date against today) ---- */
const crNum=s=>parseFloat(String(s).replace(/[−–]/g,'-').replace(',','.'));
const crDate=s=>{const m=String(s).match(/(\d{2})\.(\d{2})\.(\d{4})/);return m?Date.UTC(+m[3],+m[2]-1,+m[1]):null};
const crToday=()=>crDate(typeof plDay==='function'&&typeof FLD!=='undefined'&&FLD.plant?plDay():(typeof TODAY!=='undefined'?TODAY:''));
function crGaugeNum(label,val,unit,kind,lim,zone){const v=crNum(val),L=crNum(lim);if(!isFinite(v)||!isFinite(L))return '';
 const top=kind==='min'?Math.max(L*2,v*1.25):Math.max(L*1.6,v*1.2),W=280,x=q=>8+Math.max(0,Math.min(1,q/top))*(W-16),xl=x(L),xv=x(v);
 const okZ=kind==='min'?[xl,W-8]:[8,xl],z=zone?`<rect x="${okZ[0]}" y="12" width="${okZ[1]-okZ[0]}" height="10" class="cr-okz"/>`:'';
 return `<figure class="cr-g"><figcaption>${esc(label)}</figcaption><svg viewBox="0 0 ${W} 44" role="img" aria-label="${esc(label+': '+val+' '+unit+', '+kind+' '+lim)}"><rect x="8" y="12" width="${W-16}" height="10" class="cr-bar"/>${z}
  <line x1="${xl}" y1="6" x2="${xl}" y2="28" class="cr-lim"/><text x="${xl}" y="40" class="cr-t" text-anchor="middle">${kind} ${esc(lim)}</text>
  <path d="M${xv-6},2 L${xv+6},2 L${xv},11 Z" class="cr-v"/></svg>
  <span class="cr-read">${acL('Valore','Wert')}: <b>${esc(val)} ${esc(unit)}</b> · ${acL('limite','Grenze')}: ${kind} ${esc(lim)}</span></figure>`}
function crGaugeDate(label,valid,zone){const d=crDate(valid),T=crToday();if(d==null||T==null)return '';const day=864e5,a=Math.min(d,T)-20*day,b=Math.max(d,T)+20*day,W=280,x=q=>8+(q-a)/(b-a)*(W-16),xd=x(d),xt=x(T);
 const z=zone?`<rect x="8" y="12" width="${Math.max(0,xd-8)}" height="10" class="cr-okz"/>`:'';
 return `<figure class="cr-g"><figcaption>${esc(label)}</figcaption><svg viewBox="0 0 ${W} 44" role="img" aria-label="${esc(label)}"><rect x="8" y="12" width="${W-16}" height="10" class="cr-bar"/>${z}
  <line x1="${xd}" y1="6" x2="${xd}" y2="28" class="cr-lim"/><text x="${xd}" y="40" class="cr-t" text-anchor="${xd<xt?'end':'start'}">${acL('valido fino','gültig bis')} ${esc(valid.match(/\d{2}\.\d{2}\.\d{4}/)[0])}</text>
  <path d="M${xt-6},2 L${xt+6},2 L${xt},11 Z" class="cr-v"/><text x="${xt}" y="${Math.abs(xt-xd)<70?4:40}" class="cr-t" text-anchor="${xd<xt?'start':'end'}" dx="${xd<xt?8:-8}">${acL('oggi','heute')}</text></svg></figure>`}
function crGauges(facts,zone){let h='';for(const f of facts||[]){const lab=String(f[0]),v=String(f[1]);
  const m=v.match(/^\s*(-?[\d.,]+)\s*([^\s·]*)\s*·\s*(min|max)\s*([\d.,]+)/);if(m){h+=crGaugeNum(lab,m[1],m[2],m[3],m[4],zone);continue}
  if(/valido fino|gültig bis|Valido fino|Gültig bis/i.test(lab+' '+v)&&crDate(v)!=null&&!/oggi|heute/i.test(lab))h+=crGaugeDate(lab,v,zone)}
 return h?`<div class="cr-gs">${h}</div>`:''}
/* ---- the lesson block ---- */
function crBlock(kind,facts){const C=CR[kind];if(!C)return '';const md=crMode(),s=crSt(kind),src=c=>`<em class="cr-src ${c.src}">${c.src==='sim'?acL('Assunzione del simulatore','Simulator-Annahme'):acL('Riferimento pubblico','Öffentliche Referenz')}${c.ref?' · '+esc(c.ref):''}</em>`;
 const what=`<p class="cr-what"><b>${acL('Cosa controllo?','Was prüfe ich?')}</b> ${esc(crL(C.what))}</p>`;
 if(md==='exam')return `<div class="cr cr-exam">${what}<p class="qs">${acL('Esame: decidi da solo, senza aiuti.','Prüfung: du entscheidest selbst, ohne Hilfe.')}</p></div>`;
 const crit=`<div class="cr-crit"><b>${acL('Criterio di accettazione','Annahmekriterium')}</b><ul>${C.crit.map(c=>`<li>${esc(acL(c.it,c.de))} ${src(c)}</li>`).join('')}</ul>
  <p class="cr-note">${acL('Limiti del simulatore di training, non requisiti del sito: in reparto vale la SOP validata.','Grenzen dieses Trainingssimulators, keine Standortvorgaben: im Betrieb gilt die validierte SOP.')}</p></div>`;
 const why=`<p><b>${acL('Perché è importante?','Warum ist das wichtig?')}</b> ${esc(crL(C.why))}</p>`,read=`<p><b>${acL('Come leggo il valore?','So liest du den Wert')}</b> ${esc(crL(C.read))}</p>`,
  bad=`<p><b>${acL('Se non è conforme','Wenn nicht konform')}</b> ${esc(crL(C.bad))}</p>`,g=crGauges(facts,md==='guided');
 const ex=`<div class="cr-ex"><b>${acL('1 · Esempi di esercitazione','1 · Übungsbeispiele')}</b>${C.ex.map((e,i)=>{const r=s.ex[i];return `<div class="cr-exr ${r===1?'ok':r===0?'no':''}"><span>${esc(acL(e[0],e[1]))}</span>
   ${r===1?`<i>✓ ${esc(acL(e[3],e[4]))}</i>`:`<button class="b" data-crx="${kind}|${i}|1">${acL('Conforme','Konform')}</button><button class="b" data-crx="${kind}|${i}|0">${acL('Non conforme','Nicht konform')}</button>${r===0?`<i>${acL('Non ancora: ','Noch nicht: ')}${esc(acL(e[3],e[4]))}</i>`:''}`}</div>`}).join('')}</div>`;
 if(md==='guided')return `<div class="cr cr-guided">${what}${why}${crit}${read}${g}${bad}${ex}<p class="cr-lock ${crLocked(kind)?'':'ready'}" role="status">${esc(crLocked(kind)?CRLOCKMSG():acL('Esempi completati. Ora valuta l’apparecchio reale.','Beispiele abgeschlossen. Beurteile jetzt die Anlage vor dir.'))}</p></div>`;
 const fold=s.n>=2;return `<div class="cr cr-auto">${what}${fold?'':crit}${g}<details class="cr-help"><summary>${acL('Aiuto','Hilfe')}</summary>${fold?crit:''}${why}${read}${bad}${ex}</details></div>`}
/* Scope each lesson to its own mounted card. Retry without rebuilding the surrounding panel. */
const CRM=new WeakMap();
function crSetExample(kind,i,v){
 const C=CR[kind];if(!C||!Number.isInteger(i)||i<0||i>=C.ex.length||![0,1].includes(v))return null;
 const s=crSt(kind),ok=(v===1)===!!C.ex[i][2];s.ex[i]=ok?1:0;return ok;
}
function crRender(host){
 const m=CRM.get(host);if(!m)return;
 const expanded=!!host.querySelector('.cr-help[open]');
 host.innerHTML=crBlock(m.kind,m.facts);
 if(expanded){const d=host.querySelector('.cr-help');if(d)d.open=true}
 const locked=crLocked(m.kind);
 for(const {b,disabled} of m.buttons){b.disabled=disabled||locked;b.classList.toggle('cr-locked',locked);
  if(b.disabled)b.setAttribute('aria-disabled','true');else b.removeAttribute('aria-disabled')}
}
function crMount(host,kind,facts,buttons){
 CRM.set(host,{kind,facts,buttons:[...buttons].map(b=>({b,disabled:b.disabled}))});host.className='cr-host';crRender(host);
}
if(typeof document!=='undefined')document.addEventListener('click',ev=>{
 const b=ev.target.closest&&ev.target.closest('[data-crx]'),host=b&&b.closest('.cr-host'),m=host&&CRM.get(host);
 if(!m||!host.isConnected)return;
 const [kind,i,v]=b.dataset.crx.split('|');if(kind!==m.kind)return;
 ev.preventDefault();ev.stopPropagation();const ok=crSetExample(kind,+i,+v);if(ok===null)return;
 if(typeof sfx==='function')sfx(ok?'click':'fail');
 crRender(host);
 if(typeof gmSave==='function')gmSave();
 const next=ok?host.querySelector('[data-crx]')||m.buttons.map(x=>x.b).find(x=>!x.disabled):host.querySelector('[data-crx="'+kind+'|'+i+'|'+v+'"]');
 if(next)next.focus({preventScroll:true});
},true);
/* first time a kind is taught in guided mode Alex says why it matters (voiced when the cast recording exists, else subtitle) */
function crAlex(kind){if(crMode()!=='guided'||typeof uxSay!=='function')return;const s=crSt(kind);if(s.said)return;s.said=1;const C=CR[kind];uxSay(C.why[0],C.why[1])}
const crCount=kind=>{if(kind)crSt(kind).n++};
/* ---- inject into the decision screens ---- */
const crStyle=()=>{if(document.getElementById('cr-css'))return;const st=document.createElement('style');st.id='cr-css';st.textContent=`
.cr{margin:.6em 0;padding:.7em .8em;border-radius:10px;background:var(--pn);border:1px solid var(--line);color:var(--ink);font-size:.95em;line-height:1.48}
.cr p{margin:.35em 0}.cr ul{margin:.25em 0 .2em 1.1em;padding:0}.cr li{margin:.15em 0}.cr-what{font-size:1.02em}
.cr-src{display:inline-block;font-style:normal;font-size:.78em;padding:.05em .45em;border-radius:6px;margin-left:.3em;background:#3a4a63;color:#dfe8f5}.cr-src.ref{background:#2f5a46;color:#e3f5ea}
.cr-note{font-size:.82em;color:var(--mute)}.cr-gs{display:flex;flex-wrap:wrap;gap:.4em 1em;margin:.4em 0}.cr-g{margin:0;flex:1 1 260px;max-width:320px}.cr-g figcaption{font-size:.82em;opacity:.85}
.cr-g svg{width:100%;height:auto;overflow:visible}.cr-bar{fill:#59606b}.cr-okz{fill:#3f9a64}.cr-lim{stroke:var(--ink);stroke-width:2.5}.cr-v{fill:#ffd24a}.cr-t{fill:var(--ink);font-size:10px}
.cr-read{display:block;font-size:.85em}.cr-ex{margin-top:.5em;padding:.5em;border-radius:8px;background:var(--soft);padding:10px}.cr-exr{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:9px 0;border-top:1px solid var(--line)}
.cr-exr span{flex:1 1 100%;font-weight:600}.cr-exr .b{padding:6px 12px;min-height:40px;flex:1}.cr-exr i{flex-basis:100%;font-size:.9em;font-style:normal;font-weight:600}.cr-exr.ok i{color:light-dark(#17633a,#9ce9b8)}.cr-exr.no i{color:light-dark(#8d3c0b,#ffba91)}
.cr-lock{font-weight:650;color:light-dark(#775100,#ffe18b);padding:9px 10px;background:light-dark(#fff4d3,#382b10);border-radius:8px}.cr-lock.ready{color:light-dark(#17633a,#9ce9b8);background:light-dark(#e6f5eb,#173c28)}.cr-locked:disabled{opacity:1!important;background:var(--soft)!important;border-color:var(--line)!important;color:var(--mute)!important;cursor:not-allowed}.cr-host button:focus-visible{outline:3px solid #b08b00;outline-offset:2px}.cr-help summary{cursor:pointer;font-weight:600;margin-top:.3em}`;document.head.appendChild(st)};
/* Mount after the real controls exist. Preserve other safety-related disabled states. */
if(typeof plantPanel==='function'){const pp0=plantPanel;plantPanel=function(id,from){const r=pp0.apply(this,arguments);try{
 const ev=document.querySelector('#card .pu-ev');
 if(r&&ev&&PUI.sel){const v=eqView(id),it=v&&v.items.find(i=>i.key===PUI.sel),kind=it&&crKind(it.k||it.key);
  if(kind&&CR[kind]){crStyle();const act=ev.querySelector('.pu-act'),d=document.createElement('div');
   ev.insertBefore(d,act.closest('.pu-decision')||act);crMount(d,kind,it.facts,act.querySelectorAll('#pu-ok,#pu-ko'));crAlex(kind)}}
 if(crMode()==='exam')document.querySelectorAll('#card .calst.ko').forEach(e=>e.classList.remove('ko'));
 }catch(e){console.warn('criteria/plant',e)}return r}}
/* on-site check cards (cardInsp: Betriebsmedien, safety devices, plaques, order vs batch record) are taught by sim/teach.js (Academy) */
/* Status-tag teaching uses the same scoped mount. The close button is never locked. */
if(typeof cardTag==='function'){const ct0=cardTag;cardTag=function(id){const r=ct0.apply(this,arguments);try{
 const dec=document.querySelectorAll('#card .cft .b.ko,#card .cft .b.big');
 if(document.querySelector('#card .cft .b.ko')&&dec.length){crStyle();const ti=FLD.tagInfo[id]||{},bd=document.querySelector('#card .cbd'),
 facts=[[acL('Valido fino al','Gültig bis'),ti.valid||'–']],d=document.createElement('div');
 bd.insertBefore(d,bd.firstChild.nextSibling);crMount(d,'tag',facts,dec);crAlex('tag');
 dec.forEach(b=>{const f=b.onclick;b.onclick=e=>{if(b.disabled)return;const result=f&&f.call(b,e);if(!b.isConnected){crCount('tag');if(typeof gmSave==='function')gmSave()}return result}})}
 }catch(e){console.warn('criteria/tag',e)}return r}}
if(typeof window!=="undefined")window.CRDBG={CR,crKind,crBlock,crLocked,crGauges,crMode,crSt};
if(typeof module!=='undefined')module.exports={CR,CRK,crKind};

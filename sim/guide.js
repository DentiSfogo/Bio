/* ===== Guida passo per passo: cosa fare (sotto-azioni) e perché ===== */
const L2=(it,de)=>LANG==='de'?de:it;
const nf=x=>String(x).replace('.',',');
const Q=(it,de,ok,a,eq)=>({it,de,ok,a,eq});
const g={
 info:(it,de,fly)=>Object.assign(Q(it,de,null),{fly}),
 sel:id=>Q(`Seleziona ${id}: clicca ${id} nell’impianto 3D o nei pulsanti in alto nell’HMI`,`Wähle ${id}: ${id} in der 3D-Anlage oder oben in den HMI-Tasten anklicken`,()=>selEq===id,'sel:'+id,id),
 hood:()=>Q('Riga Aspirazione: premi il pulsante per accenderla','Zeile Absaugung: Taste drücken, um sie einzuschalten',()=>E.WB1.hood,'hood','WB1'),
 weigh:(k,lot,kg)=>{const m=MATS.find(x=>x.k===k);return {get it(){return `Riga “${m.n}”: nel menu scegli il lotto ${lot} (rilasciato, non quello in quarantena), scrivi ${nf(kg)} e premi Pesa`},get de(){return `Zeile „${t(m.n)}“: im Menü die Charge ${lot} wählen (freigegeben, nicht die in Quarantäne), ${nf(kg)} eingeben und Wägen drücken`},ok:()=>!!W[k],a:'weigh:'+k,eq:'WB1'}},
 inert:(id,lim)=>Q(`Riga Atmosfera di ${id}: premi Inertizza. Partono 3 cicli vuoto/azoto (circa 10 min): aspetta che l’O₂ su ${tagOf(id,'O2')} scenda sotto ${lim} %`,`Zeile Atmosphäre von ${id}: Inertisieren drücken. Es laufen 3 Vakuum/Stickstoff-Zyklen (etwa 10 min): warten, bis O₂ an ${tagOf(id,'O2')} unter ${lim} % ist`,()=>E[id].O2<=lim&&!E[id].busy,'inert:'+id,id),
 water:(cid,kg,id)=>Q(`Carichi, riga acqua: scrivi ${nf(kg)} kg, premi Carica e conferma il messaggio di fase. Aspetta la fine del carico (barra nelle fasi di apparecchio)`,`Zugaben, Zeile Wasser: ${nf(kg)} kg eingeben, Zugeben drücken und die Phasenmeldung bestätigen. Ende der Zugabe abwarten (Balken bei den Equipment-Phasen)`,()=>CHD[cid]!=null,'charge:'+cid,id),
 charge:(cid,id)=>{const c=CH.find(x=>x.id===cid);return {get it(){return `Carichi: premi Carica su “${c.label}”, fai sul posto quello che chiede il messaggio di fase e conferma. Aspetta la fine del carico`},get de(){return `Zugaben: bei „${t(c.label)}“ Zugeben drücken, vor Ort ausführen, was die Phasenmeldung verlangt, und bestätigen. Ende der Zugabe abwarten`},ok:()=>CHD[cid]!=null,a:'charge:'+cid,eq:id||c.to}},
 agit:id=>Q(`Riga Agitatore di ${id}: accendilo`,`Zeile Rührwerk von ${id}: einschalten`,()=>E[id].agit,'agit:'+id,id),
 rpm:(id,n)=>Q(`Agitatore: scrivi ${n} rpm e premi Imposta (oppure clicca ${tagOf(id,'rpm')} e scrivi lo SP)`,`Rührwerk: ${n} rpm eingeben und Setzen drücken (oder ${tagOf(id,'rpm')} anklicken und SP schreiben)`,()=>E[id].rpmSet===n,'rpm:'+id,id),
 tsp:(id,T,r)=>Q(`Temperatura: scrivi ${nf(T)} °C${r?` e rampa ${r} K/h`:''}, poi Applica (oppure faceplate ${tagOf(id,'Ti')} → SP)`,`Temperatur: ${nf(T)} °C${r?` und Rampe ${r} K/h`:''} eingeben, dann Übernehmen (oder Faceplate ${tagOf(id,'Ti')} → SP)`,()=>E[id].TiSet===T&&(!r||E[id].ramp===r),'tset:'+id,id),
 wait:(it,de,ok,eq)=>Q(`Aspetta: ${it}. Per non aspettare in tempo reale premi “Avanza fino a riga completa”`,`Warten: ${de}. Um nicht in Echtzeit zu warten, „Vorspulen bis Zeile erfüllt“ drücken`,ok,null,eq),
 leak:()=>Q('Premi Prova di tenuta: HY1 va a 6 barg di azoto e per 15 min si misura il calo di pressione','Dichtheitsprüfung drücken: HY1 geht auf 6 barg Stickstoff, 15 min lang wird der Druckabfall gemessen',()=>!!F.leak,'leak','HY1'),
 vent:id=>Q(`Riga Atmosfera di ${id}: premi Sfiata, la pressione scende a circa 0,2 barg`,`Zeile Atmosphäre von ${id}: Entspannen drücken, der Druck sinkt auf etwa 0,2 barg`,()=>E[id].P<=0.3&&!E[id].valve,'vent:'+id,id),
 h2:p=>Q(`Riga Idrogeno: scrivi ${p} barg, premi Apri H₂ e conferma il messaggio di fase`,`Zeile Wasserstoff: ${p} barg eingeben, H₂ öffnen drücken und die Phasenmeldung bestätigen`,()=>E.HY1.h2On,'h2','HY1'),
 h2off:()=>Q('Riga Idrogeno: premi Chiudi H₂','Zeile Wasserstoff: H₂ schliessen drücken',()=>!E.HY1.h2On,'h2','HY1'),
 purge:()=>Q('Premi Bonifica H₂: 3 cicli di azoto portano l’H₂ nello spazio di testa (AI-1005) sotto 1 %','H₂-Spülung drücken: 3 Stickstoffzyklen bringen den Wasserstoff im Gasraum (AI-1005) unter 1 %',()=>E.HY1.H2<=1&&!E.HY1.busy,'purge','HY1'),
 fheat:(id,T)=>Q(`${id}: accendi il preriscaldamento e aspetta almeno ${T} °C`,`${id}: Vorheizen einschalten und mindestens ${T} °C abwarten`,()=>E[id].T>=T,'fheat:'+id,id),
 pset:(id,p)=>Q(`Riga Atmosfera di ${id}: scrivi azoto ${nf(p)} barg e premi Imposta. L’azoto spinge il liquido nel trasferimento`,`Zeile Atmosphäre von ${id}: Stickstoff ${nf(p)} barg eingeben und Setzen drücken. Der Stickstoff drückt die Flüssigkeit beim Transfer`,()=>E[id].Pset!=null&&E[id].Pset>=p-0.01,'pset:'+id,id),
 vopen:(id,dest)=>Q(`Premi Apri valvola di fondo di ${id} (o clicca la valvola sotto il recipiente nel sinottico) e conferma il messaggio di fase: il contenuto va verso ${dest}`,`Bodenventil von ${id} öffnen (oder das Ventil unter dem Behälter im Fliessbild anklicken) und die Phasenmeldung bestätigen: der Inhalt geht nach ${dest}`,()=>E[id].valve||tot(E[id].m)<=1,'valve:'+id,id),
 vclose:id=>Q(`Quando ${id} è vuoto (Contenuto 0 kg) premi Chiudi valvola di fondo`,`Wenn ${id} leer ist (Inhalt 0 kg), Bodenventil schliessen drücken`,()=>!E[id].valve&&tot(E[id].m)<=1,'valve:'+id,id),
 dose:r=>Q(`Seleziona R1. Riga Dosaggio: scrivi ${nf(r)} kg/min, premi Avvia dosaggio e conferma il messaggio di fase. Ti deve restare tra 50 e 65 °C`,`R1 wählen. Zeile Dosierung: ${nf(r)} kg/min eingeben, Dosierung starten und die Phasenmeldung bestätigen. Ti muss zwischen 50 und 65 °C bleiben`,()=>E.D1.dosing||(E.D1.m.Ac2O||0)<=0.3,'dose','R1'),
 zrpm:n=>Q(`Velocità di Z1: scrivi ${nf(n)} rpm e premi Imposta`,`Drehzahl von Z1: ${nf(n)} rpm eingeben und Setzen drücken`,()=>E.Z1.rpmSet===n,'zrpm','Z1'),
 zwash:(kg,i)=>Q(`Lavaggio ${i} di 2: scrivi ${kg} kg e premi Lava (il cesto deve girare)`,`Wäsche ${i} von 2: ${kg} kg eingeben und Waschen drücken (die Trommel muss drehen)`,()=>F.wZ1.length>=i,'zwash','Z1'),
 peel:()=>Q('Quando il cesto gira sotto 80 rpm premi Raschiatore: il grezzo cade nei sacchi','Wenn die Trommel unter 80 rpm dreht, Schälmesser drücken: das Rohprodukt fällt in die Säcke',()=>F.crudeKg>0,'peel','Z1'),
 npset:p=>Q(`Riga Azoto di N1: scrivi ${nf(p)} barg e premi Imposta`,`Zeile Stickstoff von N1: ${nf(p)} barg eingeben und Setzen drücken`,()=>E.N1.Pset>=p-0.01,'npset','N1'),
 fv:()=>Q('Apri la valvola del filtrato verso ML1','Filtratventil nach ML1 öffnen',()=>E.N1.fv,'fv','N1'),
 rot:()=>Q('Avvia la rotazione dell’agitatore di N1','Drehung des Rührwerks von N1 starten',()=>E.N1.rot,'rot','N1'),
 pos:x=>Q(`Porta l’agitatore di N1 in posizione “${x}”`,`Rührwerk von N1 in Position „${t(x)}“ bringen`,()=>E.N1.pos===x,'pos:'+x,'N1'),
 nwash:(kg,i)=>Q(`Lavaggio ${i} di 2: scrivi ${kg} kg e premi Lava`,`Wäsche ${i} von 2: ${kg} kg eingeben und Waschen drücken`,()=>F.wN1.length>=i,'nwash','N1'),
 blow:on=>Q(on?'Avvia il soffiaggio di azoto: l’azoto attraversa il cake e lo asciuga':'Ferma il soffiaggio di azoto',on?'Trockenblasen starten: der Stickstoff strömt durch den Kuchen und trocknet ihn':'Trockenblasen stoppen',()=>!!E.N1.blow===on,'blow','N1'),
 door:()=>Q('Apri la porta di scarico: il cake cade in T1 per gravità','Austragsöffnung öffnen: der Kuchen fällt im Freifall in T1',()=>E.N1.door,'door','N1'),
 vready:()=>Q('Riga Pompa e condensatore: mettili pronti (azoto di flussaggio e salamoia)','Zeile Pumpe und Kondensator: bereit machen (Spülstickstoff und Sole)',()=>E.T1.vacReady,'vready','T1'),
 screw:()=>Q('Avvia la vite dell’essiccatore','Schnecke des Trockners starten',()=>E.T1.screw,'screw','T1'),
 vac:p=>Q(`Vuoto: scrivi ${p} mbar e premi Avvia vuoto (o Imposta se il vuoto è già attivo)`,`Vakuum: ${p} mbar eingeben und Vakuum starten drücken (oder Setzen, wenn es schon läuft)`,()=>E.T1.vac&&E.T1.Pset===p,'vac','T1'),
 tj:T=>Q(`Camicia di T1: scrivi ${T} °C e premi Imposta`,`Mantel von T1: ${T} °C eingeben und Setzen drücken`,()=>E.T1.TjSet===T,'tj','T1'),
 brk:()=>Q('Premi Rompi vuoto con N₂','Vakuum mit N₂ brechen drücken',()=>!E.T1.vac&&!!E.T1.n2,'brk','T1'),
 drums:()=>Q('Seleziona S1 e premi Pesa ed etichetta','S1 wählen und Wägen und etikettieren drücken',()=>!!F.drums,'drums','S1'),
 qc:()=>Q('Premi Preleva campione QC','QC-Probe ziehen drücken',()=>!!F.qc,'qc','S1')};
const GD={
 A1:[g.info('Apri “Batch record” in alto: prodotto, lotto SIM-0001 e versione del batch record master devono corrispondere all’ordine di produzione','Öffne oben „Batch Record“: Produkt, Charge SIM-0001 und Version des Master Batch Records müssen dem Produktionsauftrag entsprechen')],
 A2:[g.info('Fai il giro dell’impianto (3D): in ogni apparecchio non devono esserci residui, materiali o etichette del lotto precedente. Guarda il cartellino verde PULITO appeso a ogni apparecchio: la data di validità non deve essere scaduta','Gehe durch die Anlage (3D): in keinem Apparat dürfen Rückstände, Materialien oder Etiketten der Vorcharge sein. Schau die grüne Etikette GEREINIGT an jedem Apparat an: die Gültigkeit darf nicht abgelaufen sein','tag:HY1')],
 A3:[g.info('Guarda i bollini verdi di taratura su bilance, sonde, analizzatori di O₂ e H₂ e manometri: la data non deve essere scaduta','Prüfe die grünen Kalibrierkleber an Waagen, Fühlern, O₂- und H₂-Analysatoren und Manometern: das Datum darf nicht abgelaufen sein','cal:WB1')],
 A4:[g.info('Controlla che azoto, idrogeno, acqua purificata, fluido termico, salamoia e vuoto siano disponibili e nei limiti','Prüfe, dass Stickstoff, Wasserstoff, gereinigtes Wasser, Wärmeträger, Sole und Vakuum verfügbar und in den Grenzen sind')],
 A5:[g.info('Controlla dischi di rottura, valvole di sicurezza, rilevatori di idrogeno, messa a terra di HY1 e F0 e thermosiphon degli agitatori','Prüfe Berstscheiben, Sicherheitsventile, Wasserstoffmelder, Erdung von HY1 und F0 und Thermosiphon der Rührwerke')],
 B1:[g.info('Vai al magazzino materie prime: a sinistra la gabbia gialla QUARANTENA, a destra l’area verde RILASCIATO. Confronta etichetta, lotto e data di ritest di ogni contenitore: si usano solo lotti con etichetta verde RILASCIATO','Geh ins Rohstofflager: links der gelbe Käfig QUARANTÄNE, rechts der grüne Bereich FREIGEGEBEN. Vergleiche Etikette, Charge und Retest-Datum jedes Behälters: nur Chargen mit grüner Etikette FREIGEGEBEN verwenden','quar'),g.info('Nel menu delle pesate (HMI WB1) ci sono anche lotti in quarantena, scaduti o respinti: il sistema li blocca. Scegli sempre quello RILASCIATO','Im Wägemenü (HMI WB1) gibt es auch Chargen in Quarantäne, abgelaufene oder zurückgewiesene: das System sperrt sie. Immer die FREIGEGEBENE wählen')],
 B2:[g.sel('WB1'),g.hood()],
 B3:[g.sel('WB1'),g.weigh('pNP','PNP-2311',63.7)],
 B4:[g.sel('WB1'),g.weigh('cat','CAT-2309',1.3),g.weigh('carb','CA-2310',2.5),g.weigh('dit','DIT-2308',0.25),g.weigh('seed','APAP-2310',0.25)],
 B5:[g.info('Collega la pinza di terra al fusto e alla linea verso D1','Erdungszange am Fass und an der Leitung nach D1 anschliessen'),g.sel('WB1'),g.weigh('Ac2O','AA-2310',51.5)],
 B6:[g.info('Etichetta ogni contenitore con materiale, lotto, peso e lotto di destinazione. Dopo la firma i contenitori vanno alle stazioni di carico: li vedi sui pallet accanto a CS1, CS2 e R3','Etikettiere jeden Behälter mit Material, Charge, Gewicht und Zielcharge. Nach dem Visieren kommen die Behälter zu den Einfüllstationen: du siehst sie auf den Paletten neben CS1, CS2 und R3','pal')],
 IDR1:[g.sel('HY1'),g.inert('HY1',1)],
 IDR2:[g.sel('HY1'),g.water('wHY1',450,'HY1'),g.agit('HY1')],
 IDR3:[g.sel('HY1'),g.charge('pNP','HY1')],
 IDR4:[g.charge('cat','HY1')],
 IDR5:[g.leak()],
 IDR6:[g.vent('HY1'),g.tsp('HY1',70),g.wait('Ti di HY1 almeno 68 °C (TIC-1001)','Ti von HY1 mindestens 68 °C (TIC-1001)',()=>E.HY1.Ti>=68,'HY1')],
 IDR7:[g.rpm('HY1',250),g.tsp('HY1',83),g.h2(5),g.wait('il p-nitrofenolo residuo deve scendere sotto 0,5 %. Segui FQI-1006: alla fine si consumano circa 30,8 Nm³ di H₂. All’inizio Ti sale da sola per il calore di reazione','das Rest-p-Nitrophenol muss unter 0,5 % sinken. Folge FQI-1006: am Ende sind etwa 30,8 Nm³ H₂ verbraucht. Am Anfang steigt Ti von selbst durch die Reaktionswärme',()=>pnpPct()<=0.5,'HY1')],
 IDR10:[g.h2off(),g.purge()],
 IDR11:[g.sel('F0'),g.fheat('F0',85),g.sel('R1'),g.inert('R1',5),g.tsp('R1',90),g.sel('HY1'),g.tsp('HY1',90),g.wait('Ti di HY1 almeno 85 °C','Ti von HY1 mindestens 85 °C',()=>E.HY1.Ti>=85,'HY1')],
 IDR12:[g.pset('HY1',1),g.vopen('HY1','F0 e R1'),g.vclose('HY1')],
 IDR13:[g.vent('HY1'),g.charge('rHY1','HY1'),g.pset('HY1',1),g.vopen('HY1','F0 e R1'),g.vclose('HY1')],
 C1:[g.sel('R1'),g.agit('R1'),g.rpm('R1',110),g.tsp('R1',55),g.wait('Ti di R1 tra 53 e 57 °C','Ti von R1 zwischen 53 und 57 °C',()=>inR(E.R1.Ti,53,57),'R1')],
 C2:[g.dose(0.85),g.wait('D1 si svuota in circa 60 min. Se Ti supera 65 °C abbassa la portata','D1 leert sich in etwa 60 min. Steigt Ti über 65 °C, Dosierstrom senken',()=>(E.D1.m.Ac2O||0)<=0.3,'R1')],
 C3:[g.tsp('R1',85)],
 C5:[g.tsp('R1',5,27)],
 D1:[g.sel('Z1'),g.inert('Z1',5)],
 D2:[g.zrpm(400)],
 D3:[g.sel('R1'),g.vopen('R1','Z1'),g.vclose('R1')],
 D4:[g.zrpm(1000)],
 D5:[g.zwash(40,1),g.zwash(40,2)],
 D6:[g.zrpm(1200)],
 D7:[g.zrpm(60),g.peel()],
 E1:[g.sel('R2'),g.inert('R2',5)],
 E2:[g.water('wR2',340,'R2'),g.agit('R2'),g.rpm('R2',70)],
 E3:[g.charge('dit','R2')],
 E4:[g.charge('crude','R2')],
 E5:[g.tsp('R2',96)],
 E6:[g.tsp('R2',90),g.wait('Ti di R2 sotto 92 °C prima del carbone (schiuma)','Ti von R2 unter 92 °C vor der Kohle (Schaum)',()=>E.R2.Ti<=92,'R2'),g.charge('carb','R2')],
 E7:[g.tsp('R2',95)],
 F1:[g.sel('F1'),g.fheat('F1',90),g.sel('R3'),g.inert('R3',5),g.tsp('R3',92)],
 F2:[g.info('Sul posto controlla che le cartucce di F1 siano integre e montate e che il percorso R2 → F1 → R3 sia aperto con le altre derivazioni chiuse','Prüfe vor Ort, dass die Kerzen von F1 intakt und montiert sind und der Weg R2 → F1 → R3 offen ist, die anderen Abzweige zu')],
 F3:[g.sel('R2'),g.pset('R2',1),g.vopen('R2','F1 e R3'),g.vclose('R2')],
 F4:[g.vent('R2'),g.charge('rR2','R2'),g.pset('R2',1),g.vopen('R2','F1 e R3'),g.vclose('R2')],
 G1:[g.sel('R3'),g.agit('R3'),g.rpm('R3',60),g.wait('Ti di R3 almeno 88 °C, soluzione limpida senza solidi','Ti von R3 mindestens 88 °C, klare Lösung ohne Feststoff',()=>E.R3.Ti>=88,'R3')],
 G2:[g.tsp('R3',80),g.wait('Ti di R3 tra 78 e 82 °C','Ti von R3 zwischen 78 und 82 °C',()=>inR(E.R3.Ti,78,82),'R3'),g.charge('seed','R3')],
 G3:[g.tsp('R3',20,10),g.wait('Ti di R3 sotto 22 °C (circa 6 h di rampa)','Ti von R3 unter 22 °C (etwa 6 h Rampe)',()=>E.R3.Ti<=22,'R3')],
 G4:[g.tsp('R3',5)],
 H1:[g.sel('N1'),g.inert('N1',5),g.pos('alto')],
 H2:[g.sel('R3'),g.vopen('R3','N1'),g.vclose('R3')],
 H3:[g.sel('N1'),g.npset(1.5),g.fv(),g.wait('il liquido sopra il cake deve passare in ML1 (resta solo il liquido nel cake)','die Flüssigkeit über dem Kuchen muss nach ML1 ablaufen (nur die Flüssigkeit im Kuchen bleibt)',()=>ST.find(x=>x.id==='H3').req[1][1](),'N1')],
 H4:[g.rot(),g.pos('liscia'),g.wait('5 minuti di lisciatura','5 Minuten Glätten',()=>!!F.smooth,'N1')],
 H5:[g.pos('alto'),g.nwash(60,1),g.nwash(60,2)],
 H6:[g.blow(true)],
 H7:[g.blow(false),g.sel('T1'),g.inert('T1',5),g.sel('N1'),g.rot(),g.pos('basso'),g.door(),g.wait('N1 vuota: il cake è caduto in T1','N1 leer: der Kuchen ist in T1 gefallen',()=>tot(E.N1.m)<=0.5,'N1')],
 I1:[g.sel('T1'),g.info('Controlla l’O₂ di T1 sul faceplate: se è sopra 5 % ripeti Inertizza','Prüfe O₂ von T1 am Faceplate: liegt er über 5 %, Inertisieren wiederholen')],
 I2:[g.sel('T1'),g.vready(),g.screw(),g.vac(100)],
 I3:[g.tj(55)],
 I4:[g.vac(10),g.wait('il vuoto scende sotto 20 mbar e la T prodotto si avvicina alla camicia: il prodotto è quasi secco. Dura alcune ore','das Vakuum sinkt unter 20 mbar und die Produkttemperatur nähert sich dem Mantel: das Produkt ist fast trocken. Dauert einige Stunden',()=>E.T1.P<=20&&E.T1.Tp>=E.T1.Tj-8,'T1')],
 I6:[g.tj(20),g.brk(),g.wait('T prodotto sotto 30 °C','Produkttemperatur unter 30 °C',()=>E.T1.Tp<=30,'T1')],
 J1:[g.sel('T1'),g.vopen('T1','S1'),g.wait('T1 vuoto: il prodotto passa dal setaccio nei fusti','T1 leer: das Produkt geht durch das Sieb in die Fässer',()=>tot(E.T1.m)<=0.5,'T1')],
 J2:[g.sel('S1'),g.drums()],
 J3:[g.qc()],
 J4:[g.info('Apri “Batch record” → Controllo qualità e resa: la resa deve stare tra 70 e 88 %','Öffne „Batch Record“ → Qualitätskontrolle und Ausbeute: die Ausbeute muss zwischen 70 und 88 % liegen')],
 J5:[g.info('Metti l’etichetta “da pulire” su tutto l’equipment: dopo la firma i cartellini in 3D diventano rossi. Il catalizzatore esausto in F0 resta bagnato e va al recupero','Bringe an allem Equipment die Etikette „zu reinigen“ an: nach dem Visieren werden die Etiketten in 3D rot. Der verbrauchte Katalysator in F0 bleibt feucht und geht zur Rückgewinnung','tag:R1')],
 J6:[g.info('Apri “Batch record”, controlla la Revisione per eccezione (eccezioni, deviazioni, correzioni) e consegna a QA','Öffne „Batch Record“, prüfe die Review by Exception (Ausnahmen, Abweichungen, Korrekturen) und übergib an QA')]};
const WHY={
 A1:['Si lavora solo con documenti validi: una versione vecchia può avere quantità o limiti diversi.','Gearbeitet wird nur mit gültigen Dokumenten: eine alte Version kann andere Mengen oder Grenzen haben.'],
 A2:['La line clearance evita contaminazioni crociate e scambi con il lotto precedente.','Die Line Clearance verhindert Kreuzkontamination und Verwechslungen mit der Vorcharge.'],
 A3:['Uno strumento fuori taratura dà valori sbagliati: tutto il lotto sarebbe dubbio.','Ein nicht kalibriertes Instrument liefert falsche Werte: die ganze Charge wäre fraglich.'],
 A4:['Se un servizio manca a metà processo (azoto, raffreddamento) si rischia la sicurezza e la qualità.','Fällt ein Medium mitten im Prozess aus (Stickstoff, Kühlung), sind Sicherheit und Qualität gefährdet.'],
 A5:['L’idrogenazione usa idrogeno sotto pressione: i dispositivi di sicurezza devono funzionare prima di iniziare.','Die Hydrierung arbeitet mit Wasserstoff unter Druck: die Sicherheitseinrichtungen müssen vor dem Start funktionieren.'],
 B1:['Un materiale in quarantena non è ancora stato liberato da QA: usarlo è una deviazione grave.','Ein Material in Quarantäne ist von QA noch nicht freigegeben: es zu verwenden ist eine schwere Abweichung.'],
 B2:['Il p-nitrofenolo è tossico e la polvere non va respirata: la cabina aspira verso il basso.','p-Nitrophenol ist giftig und der Staub darf nicht eingeatmet werden: die Kabine saugt nach unten ab.'],
 B3:['La quantità di p-nitrofenolo fissa la resa teorica (69,2 kg di paracetamolo).','Die Menge p-Nitrophenol bestimmt die theoretische Ausbeute (69,2 kg Paracetamol).'],
 B4:['Il catalizzatore resta bagnato: secco si accende all’aria (piroforico).','Der Katalysator bleibt feucht: trocken entzündet er sich an der Luft (pyrophor).'],
 B5:['L’anidride acetica è infiammabile: fusto e linea a terra evitano scintille elettrostatiche.','Essigsäureanhydrid ist brennbar: Fass und Leitung geerdet verhindern elektrostatische Funken.'],
 B6:['Ogni contenitore deve essere identificabile fino al carico: niente scambi.','Jeder Behälter muss bis zur Zugabe identifizierbar sein: keine Verwechslungen.'],
 IDR1:['Idrogeno e ossigeno formano miscele esplosive: prima si toglie l’aria dal reattore.','Wasserstoff und Sauerstoff bilden explosive Gemische: zuerst wird die Luft aus dem Reaktor entfernt.'],
 IDR2:['L’acqua è il solvente: il p-nitrofenolo si scioglie a caldo e il calore di reazione viene assorbito.','Wasser ist das Lösungsmittel: p-Nitrophenol löst sich in der Wärme und die Reaktionswärme wird aufgenommen.'],
 IDR3:['Si carica sotto azoto per non far entrare aria nel reattore già inertizzato.','Zugegeben wird unter Stickstoff, damit keine Luft in den inertisierten Reaktor kommt.'],
 IDR4:['Il palladio sul carbone è il catalizzatore: senza, l’idrogeno non reagisce.','Palladium auf Kohle ist der Katalysator: ohne ihn reagiert der Wasserstoff nicht.'],
 IDR5:['Una perdita con idrogeno a 5 barg è pericolosa: la tenuta si prova prima, con azoto.','Ein Leck mit Wasserstoff bei 5 barg ist gefährlich: die Dichtheit wird vorher mit Stickstoff geprüft.'],
 IDR6:['Si porta il reattore vicino alla temperatura di reazione e si abbassa la pressione dell’azoto prima di dare idrogeno (lo sfiato lascia comunque azoto nello spazio di testa, e va bene).','Der Reaktor wird nahe an die Reaktionstemperatur gebracht und der Stickstoffdruck gesenkt, bevor Wasserstoff kommt (beim Entlüften bleibt Stickstoff im Gasraum, und das ist in Ordnung).'],
 IDR7:['L’agitazione forte disperde l’idrogeno nel liquido: la velocità di reazione dipende da questo. La reazione è molto esotermica.','Starkes Rühren verteilt den Wasserstoff in der Flüssigkeit: davon hängt die Reaktionsgeschwindigkeit ab. Die Reaktion ist stark exotherm.'],
 IDR8:['Il tempo in più sotto idrogeno converte gli ultimi residui di p-nitrofenolo.','Die zusätzliche Zeit unter Wasserstoff setzt die letzten Reste p-Nitrophenol um.'],
 IDR9:['Si passa avanti solo se il laboratorio conferma la conversione completa.','Es geht erst weiter, wenn das Labor den vollständigen Umsatz bestätigt.'],
 IDR10:['Prima di aprire verso altri apparecchi l’idrogeno deve essere tolto dallo spazio di testa.','Bevor zu anderen Apparaten geöffnet wird, muss der Wasserstoff aus dem Gasraum entfernt werden.'],
 IDR11:['Il p-amminofenolo è solubile solo a caldo: se il filtro o R1 sono freddi cristallizza nel posto sbagliato.','p-Aminophenol ist nur heiss löslich: sind Filter oder R1 kalt, kristallisiert es am falschen Ort.'],
 IDR12:['Il filtro F0 trattiene il catalizzatore; la soluzione limpida va in R1. Il p-amminofenolo all’aria si ossida: R1 è inertizzato.','Der Filter F0 hält den Katalysator zurück; die klare Lösung geht in R1. p-Aminophenol oxidiert an der Luft: R1 ist inertisiert.'],
 IDR13:['Il risciacquo recupera il prodotto rimasto nelle linee e nel filtro.','Die Spülung holt das in Leitungen und Filter verbliebene Produkt zurück.'],
 C1:['L’acetilazione si fa a 50–65 °C: abbastanza veloce, senza formare l’impurezza diacetilata.','Die Acetylierung läuft bei 50–65 °C: schnell genug, ohne die Diacetyl-Verunreinigung zu bilden.'],
 C2:['La reazione libera calore: dosando piano la camicia riesce a togliere il calore. Se si dosa troppo veloce Ti sale: prima suona l’allarme di temperatura alta (65 °C) e c’è il tempo per ridurre la portata; solo se non si interviene a 70 °C l’interblocco ferma il dosaggio, e si riparte dopo il reset dal faceplate.','Die Reaktion setzt Wärme frei: bei langsamer Dosierung kann der Mantel die Wärme abführen. Wird zu schnell dosiert, steigt Ti: zuerst ertönt der Alarm für hohe Temperatur (65 °C) und es bleibt Zeit, den Dosierstrom zu senken; erst wenn man nicht eingreift, stoppt bei 70 °C die Verriegelung die Dosierung, und es geht nach dem Reset an der Faceplate weiter.'],
 C3:['A 85 °C la reazione si completa e il paracetamolo resta in soluzione. Il mantenimento è accettabile perché finito il dosaggio l’anidride è quasi tutta consumata o idrolizzata e 85 °C resta sotto gli 88 °C oltre i quali, nel modello, si forma l’impurezza diacetilata (soglia del modello, non un dato di impianto).','Bei 85 °C läuft die Reaktion fertig und Paracetamol bleibt in Lösung. Das Halten ist vertretbar, weil nach der Dosierung das Anhydrid fast ganz verbraucht oder hydrolysiert ist und 85 °C unter den 88 °C bleibt, ab denen im Modell die Diacetyl-Verunreinigung entsteht (Modellschwelle, kein Anlagenwert).'],
 C4:['L’IPC conferma che il p-amminofenolo è quasi tutto convertito.','Die IPC bestätigt, dass das p-Aminophenol fast vollständig umgesetzt ist.'],
 C5:['A freddo il paracetamolo è poco solubile e cristallizza: più è freddo, più resa.','In der Kälte ist Paracetamol wenig löslich und kristallisiert: je kälter, desto mehr Ausbeute.'],
 D1:['Il p-amminofenolo residuo si ossida all’aria e il prodotto asciutto è una polvere fine che può formare una nube e innescarsi: per questo la centrifuga lavora sotto azoto (il solvente è acqua, non un vapore infiammabile).','Restliches p-Aminophenol oxidiert an der Luft und das trockene Produkt ist ein feiner Staub, der eine Wolke bilden und sich entzünden kann: deshalb arbeitet die Zentrifuge unter Stickstoff (das Lösungsmittel ist Wasser, kein brennbarer Dampf).'],
 D2:['A bassa velocità la sospensione si distribuisce uniforme sul cesto, senza sbilanciarlo.','Bei tiefer Drehzahl verteilt sich die Suspension gleichmässig in der Trommel, ohne Unwucht.'],
 D3:['Il materiale scende per gravità dal piano di sopra: nessuna pompa sui cristalli.','Das Material fällt im Freifall vom oberen Stock: keine Pumpe auf die Kristalle.'],
 D4:['La forza centrifuga spinge il liquido attraverso la tela; i cristalli restano nel cesto.','Die Zentrifugalkraft drückt die Flüssigkeit durch das Tuch; die Kristalle bleiben in der Trommel.'],
 D5:['L’acqua fredda sposta le acque madri con le impurezze senza sciogliere il prodotto.','Kaltes Wasser verdrängt die Mutterlauge mit den Verunreinigungen, ohne das Produkt zu lösen.'],
 D6:['Ad alta velocità esce più liquido: il cake è più asciutto e pesa meno.','Bei hoher Drehzahl geht mehr Flüssigkeit raus: der Kuchen ist trockener und leichter.'],
 D7:['Il raschiatore lavora solo a bassa velocità: ad alta velocità si rovinano tela e lama.','Das Schälmesser arbeitet nur bei tiefer Drehzahl: bei hoher Drehzahl leiden Tuch und Messer.'],
 D8:['La LOD del grezzo serve a calcolare quanto prodotto secco entra nella purificazione.','Der LOD des Rohprodukts dient zur Berechnung, wie viel trockenes Produkt in die Reinigung geht.'],
 E1:['A caldo il paracetamolo si ossida facilmente: si lavora sotto azoto.','In der Wärme oxidiert Paracetamol leicht: es wird unter Stickstoff gearbeitet.'],
 E2:['Serve acqua in abbondanza: a 95 °C il paracetamolo si scioglie in circa 250 g per kg d’acqua (valore del modello, estrapolato oltre gli 80 °C: vedi il manuale), ma per sciogliere tutto il grezzo servono comunque circa 340 kg d’acqua.','Es braucht reichlich Wasser: Paracetamol löst sich bei 95 °C zu etwa 250 g pro kg Wasser (Modellwert, über 80 °C extrapoliert: siehe Handbuch), doch für das ganze Rohprodukt braucht es trotzdem etwa 340 kg Wasser.'],
 E3:['Il ditionito è un riducente: impedisce che si formino prodotti colorati.','Dithionit ist ein Reduktionsmittel: es verhindert farbige Produkte.'],
 E4:['Il grezzo contiene ancora impurezze e colore: la ricristallizzazione le toglie.','Das Rohprodukt enthält noch Verunreinigungen und Farbe: die Umkristallisation entfernt sie.'],
 E5:['Tutto il prodotto deve sciogliersi: i cristalli non disciolti porterebbero con sé le impurezze.','Das ganze Produkt muss sich lösen: ungelöste Kristalle würden die Verunreinigungen mitnehmen.'],
 E6:['Il carbone ha una superficie enorme che adsorbe i colorati; a 95 °C caricarlo fa schiuma.','Kohle hat eine riesige Oberfläche, die Farbstoffe adsorbiert; bei 95 °C zugegeben schäumt sie.'],
 E7:['Il tempo di contatto a caldo permette al carbone di adsorbire i colorati.','Die Kontaktzeit in der Wärme lässt die Kohle die Farbstoffe adsorbieren.'],
 F1:['Il filtro e R3 devono essere caldi, altrimenti il prodotto cristallizza nelle cartucce.','Filter und R3 müssen heiss sein, sonst kristallisiert das Produkt in den Kerzen.'],
 F2:['Una cartuccia rotta lascia passare il carbone nero nel prodotto finale.','Eine defekte Kerze lässt schwarze Kohle ins Endprodukt.'],
 F3:['La soluzione deve restare sopra 92 °C fino a R3; il carbone resta nelle cartucce.','Die Lösung muss bis R3 über 92 °C bleiben; die Kohle bleibt in den Kerzen.'],
 F4:['Il risciacquo caldo recupera il prodotto rimasto in R2 e nel filtro.','Die heisse Spülung holt das Produkt aus R2 und dem Filter zurück.'],
 G1:['Si controlla che la soluzione sia limpida prima di raffreddare: niente carbone, niente cristalli.','Vor dem Abkühlen wird geprüft, dass die Lösung klar ist: keine Kohle, keine Kristalle.'],
 G2:['Il seme dà ai cristalli un punto da cui crescere: si ottengono cristalli grandi e filtrabili.','Die Impfkristalle geben den Kristallen einen Startpunkt: es entstehen grosse, gut filtrierbare Kristalle.'],
 G3:['Raffreddare lentamente fa crescere i cristalli invece di formarne di nuovi e fini.','Langsames Abkühlen lässt die Kristalle wachsen, statt neue feine zu bilden.'],
 G4:['A 5 °C resta in soluzione pochissimo paracetamolo: resa massima.','Bei 5 °C bleibt sehr wenig Paracetamol gelöst: maximale Ausbeute.'],
 H1:['L’agitatore in alto lascia spazio alla sospensione; l’azoto evita l’ossidazione del p-amminofenolo e il rischio da polvere del prodotto.','Das Rührwerk oben lässt Platz für die Suspension; der Stickstoff verhindert die Oxidation von p-Aminophenol und die Staubgefahr des Produkts.'],
 H2:['La sospensione scende per gravità: i cristalli non si rompono.','Die Suspension fällt im Freifall: die Kristalle brechen nicht.'],
 H3:['La pressione di azoto spinge il liquido attraverso il fondo filtrante; il cake resta sopra.','Der Stickstoffdruck drückt die Flüssigkeit durch den Filterboden; der Kuchen bleibt oben.'],
 H4:['Un cake con crepe fa passare l’acqua di lavaggio nelle crepe senza lavare.','Bei einem Kuchen mit Rissen läuft das Waschwasser durch die Risse, ohne zu waschen.'],
 H5:['Il lavaggio toglie p-amminofenolo e acido acetico rimasti nelle acque madri del cake.','Die Wäsche entfernt p-Aminophenol und Essigsäure aus der Mutterlauge im Kuchen.'],
 H6:['L’azoto spinge fuori altro liquido: l’essiccamento sarà più corto.','Der Stickstoff drückt weitere Flüssigkeit heraus: die Trocknung wird kürzer.'],
 H7:['Il cake umido cade direttamente nell’essiccatore al piano di sotto, sotto azoto.','Der feuchte Kuchen fällt direkt in den Trockner im Stock darunter, unter Stickstoff.'],
 I1:['Il prodotto asciutto è una polvere fine e si ossida a caldo: l’essiccatore lavora inerte (il vapore è solo acqua e acido acetico residuo).','Das trockene Produkt ist ein feiner Staub und oxidiert in der Wärme: der Trockner arbeitet inert (der Dampf ist nur Wasser und restliche Essigsäure).'],
 I2:['La vite rimescola il prodotto; il condensatore freddo trattiene l’acqua prima della pompa.','Die Schnecke mischt das Produkt; der kalte Kondensator hält das Wasser vor der Pumpe zurück.'],
 I3:['A 55 °C il paracetamolo non si degrada e sotto vuoto l’acqua evapora comunque.','Bei 55 °C zersetzt sich Paracetamol nicht und unter Vakuum verdampft das Wasser trotzdem.'],
 I4:['Finché evapora acqua la T prodotto resta bassa; quando sale verso la camicia il prodotto è secco.','Solange Wasser verdampft, bleibt die Produkttemperatur tief; steigt sie Richtung Mantel, ist das Produkt trocken.'],
 I5:['La LOD finale deve essere sotto il limite di specifica prima di scaricare.','Der End-LOD muss vor dem Austrag unter der Spezifikation liegen.'],
 I6:['Il prodotto caldo all’aria può assorbire umidità e ossidarsi: si raffredda e si rompe il vuoto con azoto.','Warmes Produkt an der Luft kann Feuchte aufnehmen und oxidieren: es wird gekühlt und das Vakuum mit Stickstoff gebrochen.'],
 J1:['Il setaccio toglie grumi e corpi estranei prima del confezionamento.','Das Sieb entfernt Klumpen und Fremdkörper vor dem Abfüllen.'],
 J2:['Ogni fusto deve essere tracciabile; il prodotto resta in quarantena fino al rilascio QA.','Jedes Fass muss rückverfolgbar sein; das Produkt bleibt in Quarantäne bis zur QA-Freigabe.'],
 J3:['Il campione QC decide se il lotto rispetta la specifica.','Die QC-Probe entscheidet, ob die Charge die Spezifikation erfüllt.'],
 J4:['Una resa fuori range è un segnale di problema di processo: va indagata.','Eine Ausbeute ausserhalb des Bereichs ist ein Zeichen für ein Prozessproblem: sie muss untersucht werden.'],
 J5:['Lo stato “da pulire” impedisce di usare l’equipment prima della pulizia.','Der Status „zu reinigen“ verhindert, dass das Equipment vor der Reinigung benutzt wird.'],
 J6:['QA rilascia il lotto solo con un batch record completo e verificato.','QA gibt die Charge nur mit vollständigem und geprüftem Batch Record frei.']};
/* passaggi completi di una riga: specifici + generici (controlli, attese, campioni, firme) */
function guideOf(s){let L=(GD[s.id]||[]).slice();
 if(typeof FLD!=='undefined'&&FLD.on){const f=FTASK[s.id]||{},fq=q=>({it:q.it,get de(){return t(q.it)},ok:q.ok,a:q.hs?'hs:'+q.hs:null,fld:1,live:q.live,ppeSet:q.ppeSet});
  L=f.skipGD?[]:L.filter(q=>!q.a||!/^(charge:(pNP|cat|dit|crude|carb|seed)|weigh:|hood|vready|drums|qc)/.test(q.a)).map(q=>q.a&&q.a.startsWith('sel:')?Q(`Apri l’HMI di ${q.eq}: dal pannello locale accanto all’apparecchio oppure dalla stazione DCS in sala controllo`,`HMI von ${q.eq} öffnen: am Vor-Ort-Panel neben dem Apparat oder an der DCS-Station in der Leitwarte`,()=>selEq===q.eq&&canOperate(q.eq)&&$('#app').classList.contains('dcs-on'),'hs:pan:'+q.eq,q.eq):q);
  L=[...(f.pre||[]).map(fq),...L,...(f.post||[]).map(fq)];
  if(s.chk)L.push(Q('Le voci dell’elenco si spuntano quando fai il controllo sul posto; quelle che restano le spunti tu (N/A solo con giustificazione)','Die Punkte der Liste werden abgehakt, wenn du die Kontrolle vor Ort machst; die übrigen hakst du selbst ab (N/A nur mit Begründung)',()=>s.ck.every(Boolean)));
  if(s.hold)L.push(Q(`Mantieni la condizione “${s.hold.lbl}” per ${s.hold.min} min. Per non aspettare premi “Avanza fino a riga completa”`,`Bedingung „${t(s.hold.lbl)}“ ${s.hold.min} min halten. Um nicht zu warten, „Vorspulen bis Zeile erfüllt“ drücken`,()=>s.ht>=s.hold.min));
  if(s.ipc)L.push(Q('Aspetta il risultato del laboratorio (tablet, scheda Campioni). Se non è conforme, prosegui il processo e ripeti il campione','Laborresultat abwarten (Tablet, Reiter Proben). Ist es nicht konform, Prozess weiterführen und Probe wiederholen',()=>!!(s.ipcS&&s.ipcS.res&&s.ipcS.res.ok)));
  if(s.ent)L.push(Q(`Leggi il valore e scrivilo nel campo “${s.ent[0]}”, poi Registra`,`Wert ablesen und im Feld „${t(s.ent[0])}“ eintragen, dann Erfassen`,()=>s.entV!=null,'ent'));
  L.push(Q('Quando tutto è verde firma sul tablet con “Firma operatore”','Wenn alles grün ist, auf dem Tablet mit „Visum Operator“ visieren',()=>!!s.op1||s.done,'sgO'));
  if(s.ver)L.push(Q('Chiama il collega per la verifica a 4 occhi: viene da te, controlla e firma','Kollegen für die 4-Augen-Kontrolle rufen: er kommt zu dir, kontrolliert und visiert',()=>s.done,'sgV'));return L}
 if(s.chk)L.push(Q('Controlla sul posto e spunta le voci dell’elenco qui sotto (N/A solo con giustificazione)','Vor Ort prüfen und die Punkte in der Liste unten abhaken (N/A nur mit Begründung)',()=>s.ck.every(Boolean)));
 if(s.hold)L.push(Q(`Mantieni la condizione “${s.hold.lbl}” per ${s.hold.min} min: il timer si riempie da solo. Per non aspettare premi “Avanza fino a riga completa”`,`Bedingung „${t(s.hold.lbl)}“ ${s.hold.min} min halten: der Timer füllt sich selbst. Um nicht zu warten, „Vorspulen bis Zeile erfüllt“ drücken`,()=>stepReady(s)));
 if(s.ipc)L.push(Q('Premi “Preleva campione”: il laboratorio risponde dopo qualche minuto. Se non è conforme, aspetta e preleva di nuovo','„Probe ziehen“ drücken: das Labor antwortet nach einigen Minuten. Ist sie nicht konform, warten und neu ziehen',()=>!!(s.ipcS&&s.ipcS.res&&s.ipcS.res.ok),'smp'));
 if(s.ent)L.push(Q(`Leggi il valore e scrivilo nel campo “${s.ent[0]}”, poi Registra`,`Wert ablesen und im Feld „${t(s.ent[0])}“ eintragen, dann Erfassen`,()=>s.entV!=null,'ent'));
 L.push(Q('Quando tutti i pallini sono verdi premi “Firma operatore”','Wenn alle Punkte grün sind, „Visum Operator“ drücken',()=>!!s.op1||s.done,'sgO'));
 if(s.ver)L.push(Q('La seconda persona controlla e firma con “Verifica 2ª persona”','Die zweite Person kontrolliert und visiert mit „Kontrolle 2. Person“',()=>s.done,'sgV'));
 return L}
/* Un passo con una condizione viva si riapre se la condizione torna falsa (pinza tolta, DPI tolti, giudizio cancellato dalla
   riparazione...) finché la riga non è firmata: l'obiettivo punta sempre a ciò che blocca davvero la firma.
   Le voci senza condizione (solo informazione) restano fatte. */
function guideState(s){const L=guideOf(s);s.gdn=s.gdn||[];let cur=-1;L.forEach((q,i)=>{if(q.ok){if(!s.gdn[i]&&q.ok())s.gdn[i]=true}else s.gdn[i]=true});
 if(!s.done&&!s.op1)L.forEach((q,i)=>{if(q.ok&&s.gdn[i]&&!q.ok())s.gdn[i]=false});
 cur=L.findIndex((q,i)=>!s.gdn[i]);return {L,cur:guideFloorPick(s,L,cur)}}
/* Percorso senza scale inutili: tra i controlli sul posto consecutivi e indipendenti di una riga (voci «fld», non quelle
   reversibili di sicurezza e non le azioni di processo, il cui ordine è quello della procedura) si propone prima quello
   sul piano più vicino a dove stai. Le altre voci, e tutto ciò che segue un’azione di processo, restano nell’ordine della SOP. */
function guideFloorPick(s,L,cur){if(cur<0||typeof PL==='undefined'||typeof HSI==='undefined')return cur;
 const free=q=>q&&q.fld&&!q.live,flOf=q=>{const a=q.a||'';if(!a.startsWith('hs:')||a.startsWith('hs:tab:'))return PL.fl;const h=HSI[a.slice(3)];return h?h.fl:PL.fl};
 if(!free(L[cur]))return cur;let best=cur,bd=Math.abs(flOf(L[cur])-PL.fl);
 for(let i=cur+1;i<L.length&&free(L[i]);i++){if(s.gdn[i])continue;const d=Math.abs(flOf(L[i])-PL.fl);if(d<bd){bd=d;best=i}}
 return best}
/* concetti chiave: spiegati la prima volta che servono */
const CONC={
 quar:['Quarantena, rilasciato, respinto','Ogni lotto che arriva in magazzino riceve l’etichetta gialla QUARANTENA. QA lo campiona, il laboratorio lo analizza secondo la specifica e controlla il certificato del fornitore. Solo quando tutto è conforme QA mette lo stato RILASCIATO (etichetta verde) nel sistema. Finché il periodo di quarantena non è chiuso il materiale non si può pesare né usare, anche se sembra identico. RESPINTO (rosso) = non conforme, va reso o distrutto. Dopo la data di ritest il lotto è bloccato finché non viene rianalizzato. Nel simulatore il sistema blocca i lotti non rilasciati: in 3D li vedi nella gabbia gialla del magazzino.',
  'Quarantäne, freigegeben, zurückgewiesen','Jede Charge, die ins Lager kommt, erhält die gelbe Etikette QUARANTÄNE. QA zieht eine Probe, das Labor analysiert sie gemäss Spezifikation und prüft das Zertifikat des Lieferanten. Erst wenn alles konform ist, setzt QA den Status FREIGEGEBEN (grüne Etikette) im System. Solange die Quarantäne nicht abgeschlossen ist, darf das Material weder eingewogen noch verwendet werden, auch wenn es gleich aussieht. ZURÜCKGEWIESEN (rot) = nicht konform, geht zurück oder wird entsorgt. Nach dem Retest-Datum ist die Charge gesperrt, bis sie neu analysiert ist. Im Simulator sperrt das System nicht freigegebene Chargen: in 3D siehst du sie im gelben Käfig im Lager.'],
 lc:['Line clearance','Prima di iniziare un lotto si controlla che nell’area e negli apparecchi non resti niente del lotto precedente: materiale, residui, etichette, documenti. Serve a evitare scambi e contaminazioni crociate. Si firma in due (4 occhi).',
  'Line Clearance','Vor dem Start einer Charge wird geprüft, dass in Bereich und Apparaten nichts von der Vorcharge bleibt: Material, Rückstände, Etiketten, Dokumente. So werden Verwechslungen und Kreuzkontaminationen verhindert. Visiert wird zu zweit (4 Augen).'],
 stato:['Stato degli apparecchi','Ogni apparecchio ha un cartellino di stato: PULITO (verde, con data di validità della pulizia), IN USO (blu, con prodotto e lotto), DA PULIRE (rosso). Un apparecchio “da pulire” o con la pulizia scaduta non si usa. In 3D il cartellino è appeso davanti a ogni apparecchio.',
  'Status der Apparate','Jeder Apparat hat eine Statusetikette: GEREINIGT (grün, mit Gültigkeit der Reinigung), IN BETRIEB (blau, mit Produkt und Charge), ZU REINIGEN (rot). Ein Apparat „zu reinigen“ oder mit abgelaufener Reinigung wird nicht benutzt. In 3D hängt die Etikette vorne an jedem Apparat.'],
 tar:['Taratura','Bilance, sonde e analizzatori vengono tarati a intervalli fissi. Il bollino verde dice fino a quando la taratura è valida. Con una taratura scaduta i valori misurati non sono affidabili e il lotto diventa dubbio.',
  'Kalibrierung','Waagen, Fühler und Analysatoren werden in festen Abständen kalibriert. Der grüne Kleber zeigt, bis wann die Kalibrierung gültig ist. Mit abgelaufener Kalibrierung sind die Messwerte nicht zuverlässig und die Charge wird fraglich.'],
 occhi:['Principio dei 4 occhi','Le righe critiche (pesate, carichi, trasferimenti) sono controllate da una seconda persona che verifica sul posto e firma. Non può essere chi ha eseguito l’operazione.',
  '4-Augen-Prinzip','Kritische Zeilen (Einwaagen, Zugaben, Transfers) kontrolliert eine zweite Person vor Ort und visiert. Es darf nicht die Person sein, die den Schritt ausgeführt hat.'],
 inert:['Inertizzazione','L’aria contiene ossigeno: con idrogeno può formare miscele esplosive (HY1) e ossida il p-amminofenolo e il prodotto; dove c’è solo acqua (Z1, N1, T1) l’azoto serve contro l’ossidazione e il rischio da polvere. Si fa il vuoto e si riempie di azoto più volte, finché l’O₂ scende sotto il limite.',
  'Inertisierung','Luft enthält Sauerstoff: mit Wasserstoff kann er explosive Gemische bilden (HY1) und p-Aminophenol und Produkt oxidieren; wo nur Wasser vorhanden ist (Z1, N1, T1), dient der Stickstoff gegen Oxidation und Staubgefahr. Es wird mehrmals evakuiert und mit Stickstoff gefüllt, bis O₂ unter dem Grenzwert liegt.'],
 ipc:['Controllo in processo (IPC)','Un campione chiuso va al laboratorio durante il processo. Si passa allo step successivo solo con un risultato conforme. Se non è conforme si aspetta e si ripete, oppure si apre una deviazione.',
  'In-Prozess-Kontrolle (IPC)','Eine geschlossene Probe geht während des Prozesses ins Labor. Weiter geht es nur mit einem konformen Resultat. Ist es nicht konform, wird gewartet und wiederholt oder eine Abweichung eröffnet.'],
 ilk:['Interblocco','Una protezione automatica: se un valore supera un limite di sicurezza il sistema ferma l’operazione da solo (per esempio chiude l’idrogeno o ferma il dosaggio). Non va aggirato: si elimina la causa e solo dopo si fa il reset dal faceplate (non basta che il valore sia rientrato). Non è lo stesso di un «valore non valido» (inserimento fuori campo) né di un «permissivo non soddisfatto» (manca una condizione per partire).',
  'Verriegelung','Ein automatischer Schutz: überschreitet ein Wert eine Sicherheitsgrenze, stoppt das System den Vorgang selbst (zum Beispiel schliesst es den Wasserstoff oder stoppt die Dosierung). Nicht umgehen: Ursache beseitigen und erst danach an der Faceplate zurücksetzen (es genügt nicht, dass der Wert zurückgekehrt ist). Das ist etwas anderes als ein «ungültiger Wert» (Eingabe ausserhalb des Bereichs) oder eine «nicht erfüllte Freigabebedingung» (eine Startbedingung fehlt).'],
 grav:['Trasferimento per gravità o con azoto','Gli apparecchi sono uno sopra l’altro: il materiale scende per gravità al piano di sotto aprendo la valvola di fondo. Dove passa da un filtro si spinge con una piccola pressione di azoto. Così non servono pompe sui cristalli.',
  'Transfer im Freifall oder mit Stickstoff','Die Apparate stehen übereinander: das Material fällt durch Öffnen des Bodenventils in den Stock darunter. Wo es durch einen Filter geht, wird es mit etwas Stickstoffdruck gedrückt. So braucht es keine Pumpen für die Kristalle.'],
 gdp:['Documentazione (GDP)','Si scrive subito, in modo leggibile e vero. Ogni firma è personale. Gli errori non si cancellano: si barrano con una riga, si scrive il valore giusto con motivo, data e firma.',
  'Dokumentation (GDP)','Sofort, lesbar und wahrheitsgemäss eintragen. Jede Unterschrift ist persönlich. Fehler werden nicht gelöscht: einmal durchstreichen, richtigen Wert mit Grund, Datum und Visum dazuschreiben.'],
 resa:['Resa','La resa confronta il prodotto ottenuto con quello teorico calcolato dalla materia prima. Una resa troppo bassa o troppo alta indica un problema (perdite, errori di pesata, prodotto umido) e va indagata.',
  'Ausbeute','Die Ausbeute vergleicht das erhaltene Produkt mit der aus dem Rohstoff berechneten Theorie. Zu tief oder zu hoch deutet auf ein Problem hin (Verluste, Wägefehler, feuchtes Produkt) und muss untersucht werden.']};
const CMAP={A1:['gdp'],A2:['lc','stato'],A3:['tar'],B1:['quar'],B3:['quar','occhi'],B4:['quar'],B5:['quar'],IDR1:['inert'],IDR7:['ilk'],IDR9:['ipc'],IDR12:['grav'],C2:['ilk'],C4:['ipc'],D3:['grav'],D8:['ipc'],F3:['grav'],H2:['grav'],I5:['ipc'],J4:['resa'],J5:['stato']};
/* punti della telecamera per i controlli sul posto */
const FLYTO={A2:'tag:HY1',A3:'cal:WB1',B1:'quar',B6:'pal',J5:'tag:R1',F2:'F1'};

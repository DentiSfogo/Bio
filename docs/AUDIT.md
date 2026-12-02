# Audit del simulatore

Revisione severa da cinque punti di vista. Per ogni rilievo: cosa non va, perché conta, stato.
Stato: **fatto** = corretto in questo ramo · **aperto** = non ancora corretto.

## 1. Commissione di chimici di processo e produzione

| # | Rilievo | Stato |
|---|---|---|
| C1 | La ricristallizzazione usava 1 500 kg di acqua per circa 60 kg di grezzo: la solubilità a caldo era inventata e sei volte troppo bassa. | **fatto**: solubilità misurata 0–80 °C (Granberg e Rasmuson 1999; de Souza e altri 2017), estrapolata oltre; acqua ridotta a 340 kg; resa attesa 70–88 %. |
| C2 | La nucleazione spontanea scattava al 12 % di sovrasaturazione: con la curva vera la finestra di semina sarebbe di 1,5 K. | **fatto**: zona metastabile di 7 K, dichiarata come ipotesi del modello. |
| C3 | I limiti di qualità erano indicati come "didattici". | **fatto**: confrontati con la monografia Ph. Eur. 0049 (7ª ed.): titolo, 4-amminofenolo 50 ppm, perdita all'essiccamento 0,5 %, ceneri 0,1 % coincidono; l'impurezza non specificata è stata portata a 0,05 %. |
| C4 | Cinetiche, coefficienti di scambio, tempi di filtrazione ed essiccamento non derivano da misure. | aperto: servono dati di impianto o di letteratura per ogni operazione. Sono dichiarati nel manuale. |
| C5 | L'idrogenazione non modella il trasferimento gas-liquido (kLa), solo un fattore sui giri. | aperto. |
| C6 | Nessun bilancio dei solventi di lavaggio, nessun recupero delle acque madri, nessuna pulizia a fine lotto con campioni. | aperto. |
| C7 | Le soglie del rilevatore di idrogeno (20 e 40 % LEL) vengono da prassi comune, non da una norma verificata. | dichiarato nel manuale come ipotesi. |
| C8 | Le righe del batch record, i tag e i limiti di allarme sono inventati. | per scelta: il progetto non contiene dati aziendali. |

## 2. Studio di videogiochi

| # | Rilievo | Stato |
|---|---|---|
| G1 | Il primo minuto era un elenco di istruzioni da leggere. | **fatto**: scheda con i tasti disegnati. |
| G2 | Ogni azione era un clic istantaneo: nessun peso, nessun gesto. | **fatto** per valvole, pinze di terra, riordino: durata, mani che lavorano, barra di avanzamento, suono. Aperto per pesata e campionamento, che restano schede. |
| G3 | Nessun riscontro quando fai bene: solo errori. | **fatto**: conferma visiva e sonora a ogni operazione riuscita e a ogni riga firmata. |
| G4 | In prima persona non si vedeva il proprio corpo. | **fatto**: avambracci e guanti con il colore dei DPI, casco, visiera, maschera, rilevatore portatile. |
| G5 | Modelli fatti di primitive, illuminazione piatta e sovraesposta al piano terra, nessuna texture di usura. | aperto: è il limite più visibile. Servono modelli veri (GLTF) e un passaggio di illuminazione. |
| G6 | Le schede (deviazione, telefono, armadietto) erano moduli. | **fatto**: deviazione a passi con scelte grandi, telefono con le persone, armadietto con figura da vestire. Aperto: il batch record sul tablet resta testuale. |
| G7 | Nessuna progressione tra un turno e l'altro oltre all'accademia. | aperto. |
| G8 | Su telefono si gioca male: joystick minimo, schede strette. | aperto. |

## 3. Psicologia e fattori umani

| # | Rilievo | Stato |
|---|---|---|
| P1 | Carico cognitivo: tablet sempre aperto con guida lunga. | **fatto**: guida ridotta al passo corrente con barra; concetti chiusi di default. |
| P2 | L'errore veniva punito senza spiegazione in modalità esame. | per scelta in esame; in guidata e operatore ogni valutazione spiega il perché. |
| P3 | L'ispettore alle spalle può essere vissuto come punizione arbitraria. | mitigato: i colleghi avvisano per radio; l'ispettore annota solo lo stato reale, mai eventi casuali. |
| P4 | Nessun momento di riflessione a fine turno oltre ai punteggi. | parziale: il rapporto elenca cosa c'era e non è stato visto. Aperto: domande di debriefing. |
| P5 | Le abitudini sbagliate non vengono contrastate nel tempo (ripetizione distanziata). | aperto. |

## 4. Progettazione di simulatori di addestramento

| # | Rilievo | Stato |
|---|---|---|
| S1 | Fedeltà fisica alta sul processo, bassa sull'ambiente. | aperto (vedi G5). |
| S2 | Le competenze non erano legate a prove osservabili. | parziale: accademia con tre livelli e criteri espliciti; riunione di chiusura dell'ispezione con osservazioni classificate. |
| S3 | Nessuna emergenza. | **fatto** per la perdita di idrogeno: allarme, arresto di emergenza, allontanamento, chiamata, nuova prova di tenuta. Aperto: versamento, persona ferita, incendio. |
| S4 | Un'anomalia in riparazione risultava già riparata. | **fatto** (errore di logica corretto e coperto da test). |
| S5 | Il tempo compresso falsa la percezione delle attese. | dichiarato; aperto: compiti assegnati durante le attese. |
| S6 | Nessuna variabilità tra lotti; strumenti sempre giusti. | aperto. |

## 5. Come lo recensirebbe chi lavora in reparto

> "Finalmente si cammina e si fanno le cose a mano: line clearance, messa a terra, LOTO, campioni da etichettare. La SiFo appesa vicino al cartellino è come da noi."

> "I reattori sembrano ancora dei giocattoli e il piano terra è tutto bianco. Voglio vedere tubi, valvole e strumenti veri, non cilindri."

> "Il batch record sul tablet è troppo da leggere. Da noi è un foglio con le righe: fammelo vedere così."

> "Manca la pulizia a fine lotto e il cambio prodotto, che è metà del lavoro."

> "L'ispettore che ti arriva dietro è perfetto. Ma deve chiedermi i documenti e guardare dentro l'armadio, non solo farmi il quiz."

Da queste recensioni: i primi due punti corrispondono a G5 e G6 (aperti in parte), il terzo a C6, l'ultimo è coperto in parte dalle interviste con prova documentale del modulo di turno.

## Priorità per il prossimo giro

1. Modelli 3D veri e illuminazione (G5, S1).
2. Batch record come foglio (G6).
3. Pulizia a fine lotto e cambio prodotto (C6).
4. Altre emergenze e strumenti che sbagliano (S3, S6).
5. Uso su telefono (G8).

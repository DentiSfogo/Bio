# Simulatore di lotto Paracetamolo – specifica completa per un'altra AI

> **Scopo di questo file.** Contiene tutto quello che serve a un'altra AI (o a uno sviluppatore) per capire, mantenere ed estendere il simulatore 3D di produzione a lotti fino a un simulatore quasi reale.
> Il codice sorgente completo è nel file allegato `simulatore-sorgenti.zip`: un modulo per area, più `index.html` già assemblato.
> **Avvertenza.** Processo, quantità, limiti, apparecchi e nomi sono **didattici e generici**: non sono dati Lonza. I dati interni (SOP, batch record, P&ID, tag reali) si possono aggiungere solo con l'autorizzazione del responsabile e con l'AI approvata dall'azienda (per esempio Copilot aziendale).

---

## 0. Istruzioni per l'AI che riceve questo file

1. Leggi tutto il file, poi apri i sorgenti nell'ordine indicato al §2.
2. **Non riscrivere da zero.** Il motore funziona ed è testato (`test/run.js`: lotto completo, resa circa 74 %, prodotto conforme, nessuna deviazione). Estendi modulo per modulo.
3. Dopo ogni modifica:
   - ricostruisci `index.html` (§2.3);
   - lancia `node --check` sullo script estratto;
   - lancia `node test/run.js`: deve stampare `ENDED true`, nessun `STUCK`, `ALARMS []`, nessuna riga `GUIDE`, tranne IDR13 e F4 (§9).
4. Mantieni la lingua dell'interfaccia: **italiano** con traduzione **tedesca**. Ogni nuova stringa va in `i18n.js` (`DE`, oppure `FRAG` per i messaggi del registro).
5. Rispetta i principi didattici del §1.
6. Per il roadmap di realismo vedi il §10.

---

## 1. Che cos'è e principi di progetto

Un impianto 3D interattivo (three.js) in cui un operatore in formazione produce **un lotto di paracetamolo** seguendo un **batch record** riga per riga:
- pesata delle materie prime con controllo dello stato dei lotti (quarantena, rilasciato…);
- **idrogenazione catalitica** del p-nitrofenolo a p-amminofenolo (Pd/C, H₂ 5 barg) e filtrazione del catalizzatore;
- **acetilazione** con anidride acetica a paracetamolo grezzo, poi cristallizzazione e centrifuga;
- **ricristallizzazione**: ridissoluzione in acqua a 95 °C, carbone attivo, filtrazione a caldo, cristallizzazione con semina, Nutsche, lavaggi;
- **essiccamento** sotto vuoto (essiccatore conico), setaccio, fusti, campione QC, resa, chiusura del batch record.

**Principi (da mantenere):**
- **Niente scorciatoie.** Una riga si firma solo quando l'impianto è davvero nello stato richiesto (`req`, `hold`, `ipc`, `chk`, `ent`). Niente "next" gratuito.
- **Gli interblocchi** bloccano le azioni pericolose con un messaggio che spiega il perché.
- **Il materiale si muove fisicamente** tra le stazioni: per gravità al piano di sotto, oppure spinto con azoto attraverso un filtro. Il bilancio di massa è conservato.
- **La chimica è visibile.** Il pannello Chimica mostra molecola, equazione, contenuto e qualità. In 3D colore e solidi cambiano con il processo.
- **Si impara facendo.** Modalità guidata con passaggi spiegati, "Mostrami" e concetti GMP. Modalità autonoma ed esame per la valutazione.
- **GMP realistica:** firme, verifica a 4 occhi, correzioni GDP, N/A giustificati, audit trail, revisione per eccezione, deviazioni.

---

## 2. Architettura dei file

```
sim/
  shell.html   layout, CSS, markup statico, ciclo di frame, avvio, salvataggio. Contiene i segnaposto /*I18N*/ /*ENGINE*/ /*STEPS*/ /*DCS*/ /*GUIDE*/ /*UI*/ /*SCENE*/
  i18n.js      LANG, dizionario DE{italiano→tedesco}, FRAG (traduzione a frammenti dei messaggi), t(), trMsg()
  engine.js    motore di processo: stato SIM/E/F/W/CHD, chimica, termica, separazioni, trasferimenti, guasti
  steps.js     materie prime/lotti (MATS, LOTINFO), carichi (CH), azioni operatore (ACT), qualità (QSPEC), fasi (PH), righe del batch record (ST), firme, campioni, registrazione nel BR
  dcs.js       sistema di controllo: tag ISA, allarmi ISA-18.2, fasi ISA-88 (Hold/Restart/Abort)
  guide.js     guida passo per passo (GD), perché (WHY), concetti GMP (CONC/CMAP), punti telecamera (FLYTO)
  ui.js        interfaccia: HMI, faceplate, sinottico P&ID, trend, allarmi, batch record, documento BR, firme elettroniche, report, istruttore, tutorial
  scene.js     3D three.js r128: edificio, apparecchi, tubi, materiale visibile, ambiente, cartellini, etichette
  test/run.js  test headless in Node: esegue tutto il lotto chiamando ACT/sign/advance
  index.html   build finale (file unico, pubblicabile)
```

### 2.1 Dipendenze
three.js **r128**:
- `https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js`
- `OrbitControls.js` e `RoomEnvironment.js` da `https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/...`

Font: Archivo e Archivo Narrow (Google Fonts). Nessun framework: JS vanilla.

### 2.2 Ordine di caricamento (importante)
`I18N → ENGINE → STEPS → DCS → GUIDE → UI → SCENE`, poi lo script di avvio in `shell.html`. Tutto sta in un unico `<script>`: le variabili sono condivise nello scope globale del file.

### 2.3 Build
```python
h=open('shell.html').read()
for k,f in [('I18N','i18n.js'),('ENGINE','engine.js'),('STEPS','steps.js'),('DCS','dcs.js'),('GUIDE','guide.js'),('UI','ui.js'),('SCENE','scene.js')]:
    h=h.replace('/*'+k+'*/',open(f).read())
open('index.html','w').write(h)
```
Controllo della sintassi: estrai l'ultimo `<script>` e lancia `node --check`.

### 2.4 Debug nel browser
- `window.SIMDBG = {E, ST, SIM, ACT, F, W, CHD, FAULT, ALM, advance, sign, takeSample, stepReady, quality, QSPEC}`
- `window.SIMV = {cam, ctl, stop(), LQCOL, MFX, VIS()}`
- Nei test Playwright three.js si serve in locale con `page.route`; in headless si usa il renderer SwiftShader.

---

## 3. Modello di processo (engine.js)

### 3.1 Tempo
- `SIM.t` sono minuti di processo. `advance(dtMin)` divide il tempo in passi `step(dt)` di al massimo 0,2 min.
- La velocità è `SIM.speed`: ×1 vale 1 minuto di processo al secondo reale.
- `SIM.ffw` è l'avanzamento rapido fino a riga completa. Si ferma su allarme, interblocco o allarme di processo con priorità 1 o 2.

### 3.2 Stato
- **E[id]:** apparecchi, con `type`: reac, filt, cent, nut, dry, pack, dose, tank, wb.
  - Ogni apparecchio ha la massa per specie `m:{H2O, pNP, pAP, APAP, Ac2O, AcOH, cat, carb, dit, diac, col}` (kg).
  - Reattori: `Ti`, `Tj`, `TiSet`, `TiT` (setpoint della rampa), `ramp`, `tmode` (AUTO, MAN o null), `OP`, `OPm`, `P`, `Pset`, `O2`, `H2`, `agit`, `rpm`, `rpmSet`, `valve`, `flow`, `nuc`, `fines`, `seeded`, `busy`, `sealL`, `h2On`, `h2Set`, `h2Nm3`, `h2Rate`.
- **W:** pesate. **CHD:** carichi completati. **feeds:** carichi in corso `{c, to, total, left, held}`.
- **F:** dati del lotto:
  - lavaggi `wZ1`/`wN1`, deviazioni `devs`, grezzo `crude`/`crudeKg`, `leak`, `drums`, `qc`, `yield`, `smooth`;
  - batch record `rec`, `rng`, `start`, `signed`;
  - firme `sig`, `login`, `pw`; audit trail `audit`; commenti `com`; correzioni `corr`;
  - statistiche `stats`.
- **LOG**, **ALM:** messaggi e allarmi da confermare. **FAULT:** guasti dell'istruttore.

### 3.3 Chimica (valori didattici)
Pesi molecolari: pNP 139,11; pAP 109,13; APAP 151,16; Ac₂O 102,09; AcOH 60,05; H₂O 18,02.

- **Idrogenazione** (`hydro`): C₆H₅NO₃ + 3 H₂ → C₆H₇NO + 2 H₂O, ΔH ≈ −550 kJ/mol.
  - Velocità: r = 0,0036·(P/5)·min(rpm,300)/250·min(1,cat/1,3)·exp(0,03(Ti−80))·f(conc) mol/min.
  - Trasferimento di materia limitato dall'agitazione: sotto 100 rpm la reazione si ferma con un avviso.
  - Serve H₂ aperto, P ≥ 1 barg e catalizzatore ≥ 0,3 kg.
  - Consumo H₂ = 3·n·22,414 Nm³ (teorico circa 30,8 Nm³). Sopra 100 °C si formano prodotti colorati.
- **Acetilazione** (`acet`): pAP + Ac₂O → APAP + AcOH, k = 0,5·exp(0,06(Ti−55)), ΔH ≈ −90 kJ/mol.
  - Idrolisi concorrente Ac₂O + H₂O → 2 AcOH (−58 kJ/mol).
  - Sopra 88 °C, con Ac₂O in eccesso, si forma l'impurezza diacetilata.
- **Ossidazione** (`oxid`): pAP con O₂ > 5 % forma prodotti colorati (`col`). Il ditionito la impedisce.
- **Degradazione:** APAP → pAP sopra 80 °C (lenta).
- **Solubilità** (g/kg di solvente; `lerpT` su tabelle):
  - `S_APAP` = [[0,5,25,50,70,80,90,100],[6,5;7,5;14;22;33;38;44;52]]
  - `S_PAP` = [[0,20,40,60,80,95],[8,15,30,60,110,160]]
  - `solidsOf(m,T,nuc)` restituisce la parte sopra saturazione come solido. L'APAP precipita solo se `nuc`, cioè se c'è stata nucleazione.
- **Nucleazione:** senza seme è spontanea a forte sovrasaturazione e dà cristalli fini (`fines`: filtrazione lenta). Il seme a 78–82 °C dà cristalli grandi. Raffreddare troppo veloce dà cristalli fini.

### 3.4 Termica (`reacTick`)
- **Regolatore PI della temperatura interna:**
  - con l'errore e = TiT − Ti: Tj_target = TiT + 2,2·e + I − 10·dTi/dt;
  - l'integrale I si accumula solo se |e| < 8 e si azzera a ogni nuovo setpoint;
  - limiti −10…140 °C; nei glass-lined Tj resta entro Ti ± 50 K.
- **Modi:** MAN (Tj = −10 + 1,5·OP) e OFF.
- **Rampa:** `ramp` in K/h fa muovere `TiT` verso `TiSet`.
- **Scambio camicia:** UA = 120 W/K per HY1 e 80·(cap/1000)^0,67 per gli altri. Calore di reazione e capacità termica ∝ massa.
- **Guasti:** `coolR1`/`coolR3` (la camicia non raffredda: Tj ≥ Ti − 2), `seal` (il livello del thermosiphon cala).

### 3.5 Separazioni
- **Filtri F0 e F1** (`filterPass`): trattengono `cat` e `carb`. Se T < `need` (85 e 90 °C) il prodotto cristallizza nel filtro e la resa si perde. Δp cresce con il cake.
- **Centrifuga Z1** (`centTick`):
  - carico a 300–500 rpm; sopra c'è troppa vibrazione e scatta l'arresto;
  - a 1000 rpm il liquido passa in ML1; i lavaggi spostano le acque madri;
  - 1200 rpm per asciugare; il raschiatore (`peel`) lavora sotto 80 rpm;
  - guasti: `cloth` (solido nel filtrato) e `o2z1`.
- **Nutsche N1** (`nutTick`):
  - filtrazione con azoto; agitatore in posizione alto, liscia o basso;
  - la lisciatura chiude le crepe; senza lisciatura metà dell'acqua di lavaggio passa nelle crepe senza lavare;
  - soffiaggio di azoto; porta di scarico verso T1.
- **Essiccatore T1** (`dryTick`):
  - vuoto con tensione di vapore (Magnus), più acqua legata;
  - Tp resta bassa finché c'è acqua da evaporare, poi sale verso Tj;
  - LOD calcolata da `quality()`; guasto `brine` (il vuoto non scende sotto 180 mbar).

### 3.6 Trasferimenti
- `ROUTE` per l'apertura della valvola di fondo; con `push` serve P ≥ 0,4–0,5 barg di azoto.
- `routeBlock` contiene gli interblocchi di percorso: destinazione inertizzata, filtro caldo, centrifuga alla velocità di carico, idrogeno chiuso e bonificato, e così via.
- La portata dipende dalla pressione o dalla gravità. Il bilancio di massa passa per `take`/`mixIn`, che media le temperature.

### 3.7 Operazioni lunghe (`busy`)
`inert` (3 cicli vuoto/azoto, circa 10 min), `leak` (6 barg per 15 min), `purge` (bonifica H₂), `peel`.

### 3.8 Qualità (`quality`, `QSPEC`)
Aspetto (colore), titolo, 4-amminofenolo (ppm), impurezza diacetilata, LOD, ceneri. Ogni test confrontato con la specifica restituisce conforme o non conforme.

---

## 4. Batch record e flusso di una riga (steps.js)

Ogni riga `ST[i]` ha questi campi:
- `id`, `ph`, `eq` (apparecchio), `op` (testo), `par` (limiti);
- `req` (condizioni automatiche con etichetta), `chk` (spunte sul posto), `hold` (condizione mantenuta per N minuti), `ipc` (campione con ritardo di laboratorio e risultato), `ver` (seconda firma), `ent` (valore da leggere e registrare a mano), `hint`.

Per la sequenza vedi l'appendice B.

**Firma** (`sign('op')`, `sign('ver')`):
- richiede `stepReady(s)` (req, chk, hold e ipc conformi) e, se presente, `s.entV`;
- alla chiusura `recStep()` registra i valori misurati (range min–max per le righe con mantenimento o rampa), l'IPC, le deviazioni avvenute durante la riga, firme e N/A;
- se il valore scritto a mano differisce dalla misura oltre la tolleranza, la riga è un'**eccezione** nella revisione.

**Azioni dell'operatore** (`ACT.*`): hood, weigh, agit, rpm, tset, tman, toff, inert, pset, vent, leak, purge, h2, dose, charge, valve, fheat, zrpm, zwash, peel, npset, fv, pos, rot, nwash, blow, door, vready, screw, vac, tj, brk, drums, qc.
Ogni azione restituisce una stringa di interblocco se non è permessa; l'interblocco viene registrato.

**Lotti:** solo lo stato RILASCIATO è utilizzabile. QUARANTENA, SCADUTO/RITEST e RESPINTO sono bloccati con una spiegazione (interfaccia: dialogo `LOTWHY`).

---

## 5. Sistema di controllo (dcs.js)

- **Tag:** `tagOf(app, var)` restituisce prefisso-numero di unità-numero di strumento, per esempio TIC-1101 (temperatura interna di R1), PIC, AI (O₂ e H₂), SIC (agitatore), WI (peso), LI (livello), FQI/FI (H₂), PDI (Δp), VI (vibrazioni).
  - Numeri di unità: WB1 05, HY1 10, R1 11, R2 12, R3 13, D1 15, F0 16, F1 17, Z1 20, N1 21, T1 30, S1 40, ML1 50.
- **Allarmi ISA-18.2** (`AP`, appendice G):
  - stati N → UNACK → ACK; se il valore rientra prima della conferma, RTNUN;
  - banda morta dell'1 % e ritardo di attivazione; alcuni allarmi sono attivi solo in certe condizioni (per esempio O₂ solo con H₂ aperto);
  - `alarmTick` è chiamato in `step()`. Un lotto corretto non genera allarmi.
- **Fasi ISA-88** (`unitPhases`): busy, feed, dosaggio, rampa, idrogeno, trasferimento.
  - Stati RUNNING e HELD; comandi Hold, Restart e Abort (`phaseCmd`).
  - Un Abort di un carico registra la quantità parziale e apre una deviazione.
- **Messaggi di fase** (ui.js `promptFor`): prima di carichi, dosaggio, H₂ e trasferimenti l'operatore conferma le azioni sul posto (pinza di terra, valvole manuali…). La conferma va nell'audit trail.

---

## 6. Interfaccia (ui.js e shell.html)

- **Colonna sinistra – batch record:** fasi, riga corrente, parametro, box "Da sapere" (concetti), "Cosa fare, passo per passo" (sotto-passi che si spuntano da soli, "Mostrami", "Mostrami in 3D"), "Perché", requisiti con pallini, spunte con N/A, campo del valore manuale, campione IPC, avanzamento rapido, firme (codice solo al primo accesso, verifica con un clic e sigla diversa), anteprima delle righe successive.
- **Destra, scheda HMI per apparecchio:**
  - riquadro "Dentro ora" con descrizione del contenuto e pulsante "Guarda dentro";
  - tile-faceplate con tag e colore di allarme; cliccando un tile si apre il faceplate (PV, SP, OP, AUTO/MAN/OFF, limiti di allarme);
  - pannello delle fasi di ricetta; comandi locali; sinottico P&ID in SVG con valvole cliccabili; trend.
- **Scheda Chimica:** molecola, equazioni, contenuto per specie, solubilità, qualità.
- **Scheda Registro:** allarmi di processo con conferma, messaggi e deviazioni, eventi.
- **Documento "Batch record":**
  - intestazione; revisione per eccezione; materie prime pesate;
  - una tabella per fase con valori registrati, ora di inizio e fine, firme, correzioni barrate con motivo e commenti;
  - deviazioni, controllo qualità e resa, audit trail, rilascio; stampa in A4 orizzontale.
- **Modalità:** Guidata, Autonoma, Esame. Per il tutorial vedi `COACH`.
  - Istruttore: 7 guasti nascosti all'operatore.
  - Report: GDP, interblocchi per fase, tempo reale, tempo medio di conferma degli allarmi.
- **Salvataggio automatico** in localStorage con chiave `lp-sim-paracetamolo-v2`.
  - `snap()` salva SIM, apparecchi, F, W, CHD, feeds, righe e allarmi; `restore()` li ricarica.
  - All'avvio compare "Riprendi il lotto".
- **Lingua IT/DE:** `setLang()` e attributi `data-i18n` sui testi statici.

---

## 7. 3D (scene.js)

- **Edificio:**
  - quattro piani grigliati con aperture attorno ad apparecchi e tubi (FLY = [0; 4,5; 9; 13,5] m), travi, colonne, scale, montacarichi;
  - rack tubi con colori dei fluidi, condotte HVAC, segnaletica EX e DPI, estintori, doccia di emergenza, pacco bombole H₂.
- **Apparecchi** in LatheGeometry:
  - reattori glass-lined o inox con camicia, coibentazione, agitatore, thermosiphon, bocchelli, pannello locale;
  - filtri a candele, centrifuga con cesto forato, Nutsche, essiccatore conico con vite, setaccio, serbatoi.
- **Sezione:** piani di taglio locali per apparecchio (`clipMat`, quadrante x>vx e z>vz).
- **Materiale visibile** (`buildMatFX`/`updMatFX`):
  - superficie del liquido con vortice proporzionale ai giri;
  - colore da `LQCOL`: giallo p-nitrofenolo, nero catalizzatore o carbone, bianco cristalli, bruno ossidazione;
  - solidi come particelle (InstancedMesh) che girano con l'agitatore o si depositano a agitatore fermo;
  - bolle di H₂; getti di carico e trasferimento; cake su candele e cartucce; cake di centrifuga e Nutsche colorato; flussi nei tubi colorati;
  - sacchi in attesa sui pallet accanto alle stazioni di carico.
- **Ambiente** (`buildEnv`):
  - magazzino con gabbia QUARANTENA, aree RILASCIATO e RESPINTO, scaffali con etichette dei lotti;
  - muletto, laboratorio IPC, sala controllo con monitor, spogliatoio con segnaletica DPI;
  - operatori in DPI; esterno con parco serbatoi, azoto liquido, torre di raffreddamento, pipe bridge, edifici vicini, cielo e montagne.
- **Cartellini di stato** per ogni apparecchio: PULITO, poi IN USO dopo la line clearance, poi DA PULIRE dopo J5. Bollini di taratura.
- **Etichette HTML** sopra gli apparecchi con tag, stato, valori e contenuto; si possono nascondere.
- **Telecamera:** `focusEq`, `lookInside` (vista in sezione al livello del liquido), `flyTo('tag:ID' | 'cal:ID' | 'quar' | 'pal')`.

---

## 8. Sequenza corretta (autopilota)

Usata da `test/run.js` e dal test nel browser; riassume il "percorso giusto":

```
A1–A5 spunte e firme · B2 aspirazione · B3 pesa pNP 63,7 (PNP-2311) · B4 cat 1,3 / carbone 2,5 / ditionito 0,25 / seme 0,25 · B5 Ac2O 51,5 (AA-2310) · B6
IDR1 inertizza HY1 · IDR2 acqua 450 kg + agitatore · IDR3 carica pNP · IDR4 catalizzatore · IDR5 prova di tenuta · IDR6 sfiata + Ti 70
IDR7 250 rpm, Ti SP 83, H2 5 barg → attendi pNP ≤ 0,5 % · IDR8 hold 30 min (registra Ti) · IDR9 IPC · IDR10 chiudi H2 + bonifica
IDR11 F0 caldo, R1 inertizzato e Tj 90, HY1 90 · IDR12 azoto 1 barg, apri fondo, chiudi a vuoto · IDR13 sfiata, risciacquo 30 kg, azoto, trasferisci
C1 R1 110 rpm, Ti 55 · C2 dosaggio 0,85 kg/min · C3 Ti 85 hold · C4 IPC · C5 Ti 5 con rampa 27 K/h, hold (registra Ti)
D1 inertizza Z1 · D2 400 rpm · D3 R1 → Z1 · D4 1000 rpm · D5 2 lavaggi da 40 kg · D6 1200 rpm · D7 60 rpm + raschiatore (registra kg) · D8 IPC
E1 inertizza R2 · E2 acqua 1500 kg, 70 rpm · E3 ditionito · E4 grezzo · E5 Ti 96 · E6 Ti 90 → carbone · E7 Ti 95
F1 F1 caldo, R3 inertizzato, Ti 92 · F2 · F3 azoto 1 barg R2 → F1 → R3 · F4 risciacquo 50 kg
G1 R3 60 rpm · G2 Ti 80 → seme (registra Ti) · G3 Ti 20 con rampa 10 K/h · G4 Ti 5 hold
H1 inertizza N1, agitatore alto · H2 R3 → N1 · H3 azoto 1,5 barg + valvola filtrato · H4 rotazione + liscia · H5 alto, 2 lavaggi da 60 kg · H6 soffiaggio
H7 stop soffiaggio, inertizza T1, agitatore basso, porta aperta · I1 · I2 pompa pronta, vite, vuoto 100 · I3 Tj 55 · I4 vuoto 10 fino a secco · I5 IPC LOD · I6 Tj 20 + rompi vuoto
J1 T1 → S1 · J2 fusti (registra kg) · J3 QC · J4–J6
```
Risultato atteso: circa 43 h di processo, resa circa 74 % (circa 51 kg su 69,3 kg teorici), 4-amminofenolo circa 0 ppm, LOD circa 0,15 %.

---

## 9. Test

- `node test/run.js` carica engine, steps, dcs e guide e simula l'intero lotto. Verifica:
  - fine lotto, resa, assenza di deviazioni, assenza di allarmi di processo;
  - coerenza della guida: stampa `GUIDE id …` se un sotto-passo non risulta completato. IDR13 e F4 sono noti: l'autopilota sfiata prima che la riga diventi corrente.
- Browser (Playwright con Chrome e SwiftShader):
  - avvia, salta il tutorial, esegue l'autopilota (`/tmp/auto.js`, stessa sequenza del §8), controlla gli errori della pagina e fa screenshot.
  - Prove manuali: tutorial, prima firma con codice, guasti dell'istruttore, correzione GDP, ripristino, tedesco.

---

## 10. Roadmap per farlo diventare un simulatore "quasi reale"

In ordine di impatto:

1. **Dati reali dell'impianto** (con autorizzazione e AI aziendale): lista degli apparecchi con volumi, materiali, velocità; P&ID con tag reali; struttura delle schermate del DCS reale; batch record master reale.
   - Sostituire `E`, `ROUTE`, `tagOf`, `AP` e `ST` con dati letti da un **file di configurazione JSON/YAML** invece che dal codice.
   - Prevedere un **editor del batch record** per il team di training.
2. **Modelli 3D veri:** GLB/GLTF dei fornitori (reattori, centrifughe, Nutsche, essiccatori) caricati con `GLTFLoader`.
   - Mantenere le "ancore" (livello liquido, bocchelli, valvola di fondo, punti delle etichette) come nodi nominati.
   - Aggiungere materiali PBR con texture, SSAO e bloom (EffectComposer), e LOD per le prestazioni.
3. **Modello termico e cinetico più rigoroso:**
   - bilanci di energia con camicia a fluido singolo (TCU) e valvole di commutazione caldo/freddo;
   - coefficiente di scambio funzione dei giri e della viscosità;
   - condensatore e riflusso;
   - equilibrio gas-liquido di H₂ (kLa in funzione di rpm e potenza);
   - distribuzione granulometrica con popolazione di cristalli (population balance) per filtrabilità e LOD;
   - resistenza specifica del cake (legge di Darcy) per Δp e tempi di filtrazione.
4. **DCS realistico:**
   - ricette ISA-88 complete (procedura → operazioni → fasi) con logica di sequenza, stati completi (Idle, Running, Holding, Held, Restarting, Aborting, Aborted, Complete), messaggi operatore;
   - interblocchi in matrice causa-effetto;
   - gestione degli allarmi con shelving, soppressione, flood e prima causa.
5. **Batch record elettronico tipo MES:**
   - ruoli e utenti; review by exception completa; workflow delle deviazioni (classificazione, analisi delle cause, CAPA); stampa e firma QA;
   - genealogia materiali (lotti in entrata → lotto prodotto).
6. **Ambiente e persone:**
   - pulizia (CIP/SIP) e cambio prodotto; vestizione; permessi di lavoro e LOTO;
   - campionamento fisico; cambio turno con consegna;
   - scenari di emergenza (reazione fuori controllo, rilascio di H₂, incendio) con procedure di risposta.
7. **Didattica e misura:**
   - scenari brevi per fase con stato iniziale salvato; domande di verifica;
   - punteggio per competenza; esportazione CSV anonima o xAPI verso l'LMS;
   - modalità multi-utente con operatore e verificatore su due postazioni.
8. **Qualità del software:**
   - three.js e font inclusi localmente per l'uso offline o in intranet;
   - moduli ES con bundler; test automatici in CI;
   - separazione dei dati di configurazione dal codice; prestazioni sui PC aziendali.

---

## Appendici (generate dal codice)

### A. Fasi

| Fase | Nome |
|---|---|
| A | Preparazione e line clearance |
| B | Pesata |
| IDR | Idrogenazione (HY1, F0) |
| C | Acetilazione (R1) |
| D | Separazione del grezzo (Z1) |
| E | Ridissoluzione e decolorazione (R2) |
| F | Filtrazione a caldo (R2 → F1 → R3) |
| G | Cristallizzazione finale (R3) |
| H | Filtrazione e lavaggio (N1) |
| I | Essiccamento (T1) |
| J | Setacciatura, confezionamento e chiusura |

### B. Righe del batch record (71)

| ID | Fase | App. | Operazione | Limite / parametro | Requisiti automatici | Hold | IPC | 4 occhi | Azioni attese (HL) |
|---|---|---|---|---|---|---|---|---|---|
| A1 | A | WB1 | Controllare batch record, numero di lotto e versione delle istruzioni | Documenti in vigore |  |  |  | sì |  |
| A2 | A | R1 | Line clearance di HY1, F0, R1, Z1, R2, F1, R3, N1, T1, S1 | Nessun residuo, materiale o documento del lotto precedente |  |  |  | sì |  |
| A3 | A | WB1 | Controllare la taratura degli strumenti | Etichette di taratura valide |  |  |  |  |  |
| A4 | A | HY1 | Controllare i servizi | Disponibili e nei limiti |  |  |  |  |  |
| A5 | A | HY1 | Controllare i dispositivi di sicurezza | Tutti in servizio |  |  |  | sì |  |
| B1 | B | WB1 | Controllare stato, lotto e scadenza delle materie prime | Solo lotti “rilasciato” |  |  |  | sì |  |
| B2 | B | WB1 | Avviare l’aspirazione della cabina di pesata | Flusso ok | Aspirazione accesa |  |  |  | hood |
| B3 | B | WB1 | Pesare 63,7 kg di p-nitrofenolo in sacchi con valvola split | 63,7 ± 0,3 kg · lotto rilasciato | Pesata in tolleranza |  |  | sì | weigh:pNP |
| B4 | B | WB1 | Pesare catalizzatore, carbone attivo, sodio ditionito e seme | Pd/C 1,30 ± 0,03 kg · carbone 2,50 ± 0,05 kg · ditionito 0,25 ± 0,01 kg · seme 0,25 ± 0,01 kg | Catalizzatore; Carbone attivo; Sodio ditionito; Seme |  |  | sì | weigh:cat, weigh:carb, weigh:dit, weigh:seed |
| B5 | B | WB1 | Trasferire l’anidride acetica dal fusto al serbatoio D1, con fusto e linea messi a terra | 51,5 ± 0,3 kg sulle celle di carico di D1 | D1 caricato in tolleranza |  |  | sì | weigh:Ac2O |
| B6 | B | WB1 | Etichettare ogni contenitore pesato | Materiale, lotto, peso, lotto di destinazione |  |  |  |  |  |
| IDR1 | IDR | HY1 | Inertizzare HY1 con 3 cicli di vuoto e azoto | O₂ ≤ 1 % (idrogenazione) | O₂ ≤ 1 % |  |  |  | inert:HY1 |
| IDR2 | IDR | HY1 | Caricare 450 kg di acqua purificata e avviare l’agitatore | 450 ± 5 kg · 100 rpm | Acqua 445–455 kg; Agitatore ≥ 80 rpm |  |  |  | charge:wHY1, agit:HY1 |
| IDR3 | IDR | HY1 | Caricare il p-nitrofenolo da CS1 sotto azoto | Tutto il pesato; sospensione gialla | p-Nitrofenolo caricato |  |  | sì | charge:pNP |
| IDR4 | IDR | HY1 | Caricare il catalizzatore Pd/C come slurry in acqua | Mai secco (piroforico) · sotto azoto | Catalizzatore caricato |  |  | sì | charge:cat |
| IDR5 | IDR | HY1 | Prova di tenuta con azoto a 6 barg | Calo ≤ 0,1 bar in 15 min | Prova di tenuta superata |  |  |  | leak |
| IDR6 | IDR | HY1 | Sfiatare a 0,2 barg e scaldare a 70 °C | P ≤ 0,3 barg · Ti ≥ 68 °C | P ≤ 0,3 barg; Ti ≥ 68 °C |  |  |  | vent:HY1, tset:HY1 |
| IDR7 | IDR | HY1 | Idrogenare: agitatore a 250 rpm, idrogeno a 5 barg, Ti setpoint 83 °C | Ti 70–90 °C (il calore di reazione porta Ti sopra il setpoint) · interblocco H₂ a 95 °C · consumo teorico circa 30,8 Nm³ | Idrogeno aperto; Agitatore ≥ 230 rpm; p-Nitrofenolo residuo ≤ 0,5 % |  |  |  | rpm:HY1, tset:HY1, h2 |
| IDR8 | IDR | HY1 | Post-reazione sotto idrogeno | 30 min a 78–92 °C |  | 30 min: Ti 78–92 °C con H₂ aperto |  |  |  |
| IDR9 | IDR | HY1 | IPC 1: campione chiuso per HPLC | p-Nitrofenolo ≤ 0,1 % area |  |  | sì |  |  |
| IDR10 | IDR | HY1 | Chiudere l’idrogeno, sfiatare e bonificare con 3 cicli di azoto | H₂ nello spazio di testa ≤ 1 % · P ≤ 0,3 barg | Idrogeno chiuso; H₂ ≤ 1 %; P ≤ 0,3 barg |  |  |  | h2, purge |
| IDR11 | IDR | F0 | Preparare la filtrazione: F0 preriscaldato, R1 inertizzato con camicia a 90 °C, HY1 a 90 °C | F0 ≥ 85 °C · R1 O₂ ≤ 5 % · Ti HY1 ≥ 85 °C (il p-amminofenolo deve restare disciolto) | F0 ≥ 85 °C; R1 O₂ ≤ 5 %; R1 setpoint ≥ 80 °C; HY1 Ti ≥ 85 °C |  |  |  | fheat:F0, inert:R1, tset:R1, tset:HY1 |
| IDR12 | IDR | HY1 | Trasferire HY1 → F0 → R1 con azoto a 1 barg | Ti ≥ 85 °C durante il trasferimento · Δp F0 ≤ 1,5 bar · filtrato limpido | HY1 vuoto, valvola chiusa; p-Amminofenolo in R1 ≥ 45 kg |  |  | sì | pset:HY1, valve:HY1 |
| IDR13 | IDR | HY1 | Risciacquare HY1 e F0 verso R1 con 30 kg di acqua calda | 30 kg a 90 °C · catalizzatore resta bagnato sotto azoto in F0 | Risciacquo caricato; HY1 vuoto |  |  |  | charge:rHY1, pset:HY1, valve:HY1 |
| C1 | C | R1 | Agitatore a 110 rpm e Ti a 55 °C | Ti 53–57 °C | Agitatore ≥ 100 rpm; Ti 53–57 °C |  |  |  | agit:R1, rpm:R1, tset:R1 |
| C2 | C | R1 | Dosare l’anidride acetica da D1 in circa 60 min | circa 0,85 kg/min · Ti 50–65 °C · interblocco a 70 °C | D1 vuoto |  |  |  | dose |
| C3 | C | R1 | Scaldare a 85 °C e mantenere 30 min | Ti 82–88 °C |  | 30 min: Ti 82–88 °C |  |  | tset:R1 |
| C4 | C | R1 | IPC 2: campione chiuso per HPLC | p-Amminofenolo residuo ≤ 0,5 % area |  |  | sì |  |  |
| C5 | C | R1 | Raffreddare a 5 °C in circa 3 h e mantenere 1 h | Rampa circa 27 K/h · Ti ≤ 7 °C per 60 min |  | 60 min: Ti ≤ 7 °C |  |  | tset:R1 |
| D1 | D | Z1 | Preparare e inertizzare Z1 | O₂ ≤ 5 % in continuo | O₂ ≤ 5 % |  |  |  | inert:Z1 |
| D2 | D | Z1 | Portare Z1 alla velocità di carico | 400 rpm | 350–450 rpm |  |  |  | zrpm |
| D3 | D | R1 | Scaricare R1 in Z1 per gravità | Vibrazioni sotto l’allarme · velocità di carico | R1 vuoto, valvola chiusa |  |  |  | valve:R1 |
| D4 | D | Z1 | Centrifugare | 1’000 rpm per 10 min · filtrato limpido verso ML1 |  | 10 min: ≥ 950 rpm |  |  | zrpm |
| D5 | D | Z1 | Lavare con 2 × 40 kg di acqua a 5 °C | 2 lavaggi da 40 kg | 2 lavaggi da circa 40 kg |  |  |  | zwash |
| D6 | D | Z1 | Asciugare per rotazione | 1’200 rpm per 15 min |  | 15 min: ≥ 1’150 rpm |  |  | zrpm |
| D7 | D | Z1 | Scaricare il grezzo con il raschiatore in sacchi e pesare | ≤ 80 rpm · cake umido circa 65–75 kg | Grezzo scaricato |  |  | sì | zrpm, peel |
| D8 | D | Z1 | IPC 3: LOD del grezzo | Valore registrato per la resa |  |  | sì |  |  |
| E1 | E | R2 | Inertizzare R2 | O₂ ≤ 5 % | O₂ ≤ 5 % |  |  |  | inert:R2 |
| E2 | E | R2 | Caricare 1’500 kg di acqua purificata e avviare l’agitatore | 1’500 ± 10 kg · 70 rpm | Acqua 1’490–1’510 kg; Agitatore ≥ 60 rpm |  |  |  | charge:wR2, agit:R2, rpm:R2 |
| E3 | E | R2 | Caricare il sodio ditionito sotto azoto | Contenitore asciutto | Ditionito caricato |  |  | sì | charge:dit |
| E4 | E | R2 | Caricare il grezzo umido da CS2 | Tutti i sacchi del lotto | Grezzo caricato |  |  | sì | charge:crude |
| E5 | E | R2 | Scaldare a 95–98 °C fino a soluzione limpida | Nessun solido al vetro spia per 10 min |  | 10 min: Ti 94–99 °C e nessun solido |  |  | tset:R2 |
| E6 | E | R2 | Portare a 90 °C e caricare il carbone attivo a piccole porzioni | Ti ≤ 92 °C al carico (schiuma) | Carbone caricato |  |  | sì | tset:R2, charge:carb |
| E7 | E | R2 | Riscaldare a 95 °C e agitare 30 min | Ti 93–97 °C |  | 30 min: Ti 93–97 °C |  |  | tset:R2 |
| F1 | F | F1 | Preriscaldare F1; inertizzare R3 con camicia a 90 °C | F1 ≥ 90 °C · R3 O₂ ≤ 5 % | F1 ≥ 90 °C; R3 O₂ ≤ 5 %; R3 setpoint ≥ 88 °C |  |  |  | fheat:F1, inert:R3, tset:R3 |
| F2 | F | F1 | Controllare cartucce e percorso R2 → F1 → R3 | Cartucce integre, valvole come da schema |  |  |  | sì |  |
| F3 | F | R2 | Trasferire con azoto a 0,5–1 barg | Ti R2 ≥ 92 °C · Δp F1 ≤ 1,5 bar · filtrato limpido senza particelle nere | R2 vuoto, valvola chiusa |  |  |  | pset:R2, valve:R2 |
| F4 | F | R2 | Risciacquare R2 e F1 verso R3 con 50 kg di acqua a 95 °C | 50 kg | Risciacquo caricato; R2 vuoto |  |  |  | charge:rR2, pset:R2, valve:R2 |
| G1 | G | R3 | Controllare la soluzione in R3 | Ti ≥ 88 °C, limpida e incolore, agitatore 60 rpm | Ti ≥ 88 °C; Nessun solido; Agitatore ≥ 50 rpm |  |  |  | agit:R3, rpm:R3 |
| G2 | G | R3 | Raffreddare a 80 °C e aggiungere il seme | Ti 78–82 °C al momento della semina · opalescenza | Seme aggiunto e cristalli presenti |  |  | sì | tset:R3, charge:seed |
| G3 | G | R3 | Raffreddare da 80 a 20 °C con rampa | 10 ± 2 K/h (circa 6 h) | Ti ≤ 22 °C |  |  |  | tset:R3 |
| G4 | G | R3 | Raffreddare a 5 °C e mantenere 2 h | Ti ≤ 7 °C per 120 min |  | 120 min: Ti ≤ 7 °C |  |  | tset:R3 |
| H1 | H | N1 | Preparare N1: inertizzare, agitatore in alto | O₂ ≤ 5 % · fondo filtrante integro | O₂ ≤ 5 %; Agitatore in alto |  |  |  | inert:N1, pos:alto |
| H2 | H | R3 | Scaricare R3 in N1 per gravità | Livello in N1 sotto il massimo | R3 vuoto, valvola chiusa |  |  |  | valve:R3 |
| H3 | H | N1 | Filtrare con azoto a 1,5 barg | Δp e tempo registrati · filtrato limpido verso ML1 | Pressione ≥ 1 barg; Liquido sopra il cake drenato |  |  |  | npset, fv |
| H4 | H | N1 | Lisciare il cake con l’agitatore | Discesa lenta, in rotazione | Cake lisciato |  |  |  | rot, pos:liscia |
| H5 | H | N1 | Lavare con 2 × 60 kg di acqua a 5 °C | 2 lavaggi da 60 kg | 2 lavaggi da circa 60 kg |  |  |  | nwash |
| H6 | H | N1 | Soffiare azoto per 30 min | Valvola filtrato aperta, P ≥ 1 barg |  | 30 min: Soffiaggio attivo |  |  | blow |
| H7 | H | N1 | Scaricare il cake umido in T1 per gravità | T1 inertizzato · agitatore in basso in rotazione | T1 inertizzato; N1 vuota |  |  | sì | inert:T1, pos:basso, door |
| I1 | I | T1 | Chiudere T1 e verificare l’inertizzazione | O₂ ≤ 5 % | O₂ ≤ 5 % |  |  |  | inert:T1 |
| I2 | I | T1 | Avviare la vite e il vuoto gradualmente | 100 mbar · condensatore freddo | Vite in funzione; P ≤ 110 mbar |  |  |  | vready, screw, vac |
| I3 | I | T1 | Scaldare la camicia a 55 °C | T prodotto ≤ 55 °C | Tj setpoint 55 °C |  |  |  | tj |
| I4 | I | T1 | Essiccare fino a condensato fermo | Vuoto ≤ 20 mbar · T prodotto vicina a Tj | P ≤ 20 mbar; T prodotto ≥ Tj − 8 °C |  |  |  | vac |
| I5 | I | T1 | IPC 4: LOD | ≤ 0,5 % |  |  | sì |  |  |
| I6 | I | T1 | Raffreddare e rompere il vuoto con azoto | T prodotto ≤ 30 °C · P atmosferica | T prodotto ≤ 30 °C; Vuoto rotto con azoto |  |  |  | tj, brk |
| J1 | J | T1 | Scaricare T1 attraverso il setaccio S1 nei fusti | Setaccio integro · fusti messi a terra | T1 vuoto |  |  |  | valve:T1 |
| J2 | J | S1 | Pesare ed etichettare ogni fusto | Prodotto, lotto, peso netto, data, stato “quarantena” | Fusti etichettati |  |  | sì | drums |
| J3 | J | S1 | Prelevare il campione QC | Secondo il piano di campionamento | Campione analizzato |  |  |  | qc |
| J4 | J | S1 | Calcolare la resa | Tra 65 e 80 % del teorico (69,3 kg) |  |  |  | sì |  |
| J5 | J | S1 | Mettere l’equipment in stato “da pulire” | Etichette di stato aggiornate |  |  |  |  |  |
| J6 | J | S1 | Chiudere il batch record e consegnarlo a QA | Batch record completo |  |  |  | sì |  |

### C. Apparecchi

| ID | Tipo | Nome | x | z | piano | extra |
|---|---|---|---|---|---|---|
| WB1 | wb | Cabina di pesata WB1 | -13.5 | 0.5 | 0 |  |
| D1 | dose | Serbatoio di dosaggio D1 | -0.6 | -1.8 | 3 |  |
| HY1 | reac | Idrogenatore HY1 · 1’000 L inox | -8 | 0 | 2 | cap 1000 L, inox, R 0.62 m, H 1.1 m, idrogenazione |
| R1 | reac | Reattore R1 · 2’500 L glass-lined | -2 | 0 | 2 | cap 2500 L, glass-lined, R 0.85 m, H 1.4 m |
| R2 | reac | Reattore R2 · 2’500 L glass-lined | 5 | 0 | 2 | cap 2500 L, glass-lined, R 0.85 m, H 1.4 m |
| R3 | reac | Reattore R3 · 2’500 L glass-lined | 11 | 0 | 2 | cap 2500 L, glass-lined, R 0.85 m, H 1.4 m |
| F0 | filt | Filtro a candele F0 (catalizzatore) | -5 | 0 | 1 |  |
| F1 | filt | Filtro a cartucce F1 (carbone) | 8 | 0 | 1 |  |
| Z1 | cent | Centrifuga Z1 | -2 | 0 | 1 |  |
| N1 | nut | Nutsche N1 | 13.3 | 0 | 1 |  |
| T1 | dry | Essiccatore conico T1 | 13.3 | 0 | 0 |  |
| S1 | pack | Setaccio e confezionamento S1 | 9.5 | 0 | 0 |  |
| ML1 | tank | Serbatoio acque madri ML1 | -6.5 | 2.2 | 0 |  |

### D. Trasferimenti (ROUTE)

- HY1 → R1 via F0 (spinta con azoto)
- R1 → Z1 (gravità)
- R2 → R3 via F1 (spinta con azoto)
- R3 → N1 (gravità)
- T1 → S1 (gravità)

### E. Carichi (CH)

| id | verso | descrizione | tipo | default kg | T °C | kg/min |
|---|---|---|---|---|---|---|
| wHY1 | HY1 | Acqua purificata dal contatore | acqua | 450 | 20 | 30 |
| pNP | HY1 | p-Nitrofenolo da CS1 (valvola split) | solido/slurry |  |  | 8 |
| cat | HY1 | Catalizzatore Pd/C come slurry in acqua | solido/slurry |  |  | 2 |
| rHY1 | HY1 | Acqua calda di risciacquo, 30 kg a 90 °C | acqua |  | 90 | 15 |
| wR2 | R2 | Acqua purificata dal contatore | acqua | 1500 | 20 | 60 |
| dit | R2 | Sodio ditionito (sotto azoto) | solido/slurry |  |  | 1 |
| crude | R2 | Grezzo umido da CS2 (valvola split) | solido/slurry |  |  | 6 |
| carb | R2 | Carbone attivo a piccole porzioni | solido/slurry |  |  | 0.5 |
| rR2 | R2 | Acqua calda di risciacquo, 50 kg a 95 °C | acqua |  | 95 | 20 |
| seed | R3 | Seme di paracetamolo | solido/slurry |  |  | 0.5 |

### F. Materie prime e lotti

- pNP — p-Nitrofenolo: target 63.7 ± 0.3 kg; lotti: PNP-2311 · rilasciato, PNP-2312 · quarantena
- cat — Catalizzatore Pd/C 5 % (50 % umido): target 1.3 ± 0.03 kg; lotti: CAT-2309 · rilasciato
- carb — Carbone attivo: target 2.5 ± 0.05 kg; lotti: CA-2305 · scaduto, CA-2310 · rilasciato
- dit — Sodio ditionito: target 0.25 ± 0.01 kg; lotti: DIT-2308 · rilasciato, DIT-2310 · respinto
- seed — Seme di paracetamolo: target 0.25 ± 0.01 kg; lotti: APAP-2310 · rilasciato
- Ac2O — Anidride acetica → D1: target 51.5 ± 0.3 kg; lotti: AA-2311 · quarantena, AA-2310 · rilasciato

Stato lotti (LOTINFO): {"PNP-2311":{"st":"R","in":"02.10.2026","rel":"14.10.2026","exp":"10.2028"},"PNP-2312":{"st":"Q","in":"27.11.2026","note":"campionato il 28.11.2026, analisi QC in corso"},"CAT-2309":{"st":"R","in":"11.09.2026","rel":"22.09.2026","exp":"09.2027"},"CA-2310":{"st":"R","in":"05.10.2026","rel":"16.10.2026","exp":"10.2028"},"CA-2305":{"st":"S","in":"03.05.2024","rel":"15.05.2024","exp":"30.11.2026","note":"data di ritest superata il 30.11.2026"},"DIT-2308":{"st":"R","in":"18.08.2026","rel":"29.08.2026","exp":"08.2027"},"DIT-2310":{"st":"X","in":"02.11.2026","note":"titolo fuori specifica (OOS), in attesa di reso al fornitore"},"APAP-2310":{"st":"R","in":"20.10.2026","rel":"24.10.2026","exp":"10.2029"},"AA-2311":{"st":"Q","in":"30.11.2026","note":"in attesa del campionamento QA"},"AA-2310":{"st":"R","in":"09.10.2026","rel":"20.10.2026","exp":"10.2027"}}

### G. Punti di allarme ISA-18.2

| Tag | App. | Var | Tipo | Limite | Priorità | Descrizione | Ritardo min |
|---|---|---|---|---|---|---|---|
| TIC-1001 | HY1 | Ti | HH | 95 | 1 | Temperatura idrogenatore molto alta | 0.5 |
| TIC-1001 | HY1 | Ti | H | 93 | 2 | Temperatura idrogenatore alta | 0.5 |
| PIC-1003 | HY1 | P | H | 6.5 | 2 | Pressione idrogenatore alta | 0.5 |
| AI-1004 | HY1 | O2 | H | 1 | 1 | Ossigeno con idrogeno aperto | 0.5 |
| TIC-1101 | R1 | Ti | H | 70 | 1 | Temperatura alta durante il dosaggio di anidride | 0.5 |
| TIC-1101 | R1 | Ti | HH | 98 | 1 | Temperatura molto alta (limite glass-lined) | 0.5 |
| LI-1109 | R1 | sealL | L | 40 | 2 | Livello thermosiphon basso | 0.5 |
| LI-1109 | R1 | sealL | LL | 25 | 1 | Livello thermosiphon molto basso | 0.5 |
| TIC-1201 | R2 | Ti | L | 92 | 2 | Temperatura bassa durante la filtrazione a caldo | 0.5 |
| TIC-1301 | R3 | Ti | HH | 98 | 1 | Temperatura molto alta (limite glass-lined) | 0.5 |
| TIC-1301 | R3 | Ti | H | 84 | 3 | Temperatura alta dopo la semina | 10 |
| PDI-1602 | F0 | dp | H | 1.5 | 2 | Δp filtro catalizzatore alta | 0.5 |
| PDI-1702 | F1 | dp | H | 1.5 | 2 | Δp filtro carbone alta | 0.5 |
| AI-2004 | Z1 | O2 | H | 5 | 1 | Ossigeno alto con cesto in rotazione | 0.5 |
| VI-2002 | Z1 | vib | H | 5 | 2 | Vibrazioni alte | 0.5 |
| AI-2104 | N1 | O2 | H | 5 | 2 | Ossigeno alto in Nutsche | 0.5 |
| TI-3005 | T1 | Tp | H | 55 | 2 | Temperatura prodotto alta | 0.5 |
| PIC-3003 | T1 | P | H | Pset+60 | 2 | Vuoto non raggiunto | 20 |

### H. Valori da registrare a mano (ENT)

- IDR8: Ti letta su TIC-1001 a fine post-reazione [°C], tolleranza ±1
- C5: Ti letta su TIC-1101 a fine mantenimento [°C], tolleranza ±1
- D7: Peso del grezzo umido letto in bilancia [kg], tolleranza ±0.5
- G2: Ti letta su TIC-1301 alla firma [°C], tolleranza ±1
- J2: Peso netto totale dei fusti [kg], tolleranza ±0.5

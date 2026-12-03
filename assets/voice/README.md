# Voci dei colleghi (svizzero tedesco)

Questa cartella contiene **voci di sintesi (TTS)**, non registrazioni di persone: 146 frasi in tedesco standard generate con
Piper e il modello Thorsten-Voice (CC0), per Alex, i colleghi via radio e l'altoparlante di reparto. Licenza, origine e limiti:
`LICENSES.md`; elenco, lunghezze e controlli: `manifest.json`; rigenerazione: `node tools/voice/gen.js`.
Il dialetto svizzero tedesco non è sintetizzato: il testo dialettale compare solo come sottotitolo, la voce dice la frase in
tedesco standard. Non esistono raccolte scaricabili di frasi in svizzero tedesco con una licenza che permetta di ridistribuirle
(cercato su Wikimedia Commons / Lingua Libre, Freesound, Hugging Face; SwissDial e ArchiMob non hanno licenza chiara o sono
solo non commerciali, e gli spezzoni di TV e cabaret sono protetti): per voci vere vanno fatte registrazioni con colleghi veri.

Le battute qui sotto sono scritte per il simulatore. Per sentirle con voci vere:

1. registra ogni battuta (telefono, 2–5 secondi, senza rumore di fondo);
2. salva il file con il **codice** come nome: `isp_fail_1.m4a`, `znueni_1.mp3` … (mp3, m4a, ogg, wav, webm);
3. o lo carichi dal gioco (Menu → Battute dei colleghi → Carica registrazioni: resta nel browser),
   oppure lo metti in questa cartella e rifai `node build.js`: finisce dentro `index.html`.

Una registrazione caricata o messa in questa cartella con il nome del codice ha la precedenza sulla voce di sintesi incorporata; se non c'è nessuna delle due il gioco usa la voce tedesca del dispositivo, se c'è.
Il dialetto è un misto zurighese/bernese scritto a orecchio: chi lo parla è libero di dirlo a modo suo.

| Codice | Quando | Battuta | Italiano |
|---|---|---|---|
| `start_1` | Inizio turno | Hoi zäme! Guet gschlafe? Denn los, d Charge wartet nöd. | Ciao a tutti! Dormito bene? Allora via, il lotto non aspetta. |
| `start_2` | Inizio turno | Morge! Zerscht d Schutzbrülle, denn s Batch Record. | Buongiorno! Prima gli occhiali, poi il batch record. |
| `ok_1` | Lavoro fatto bene | Suuber gschaffet! | Lavoro pulito! |
| `ok_2` | Lavoro fatto bene | Tipptopp, so gfallt mer das. | Perfetto, così mi piace. |
| `ok_3` | Lavoro fatto bene | Merci vilmal, das hesch guet gmacht. | Grazie mille, questo l’hai fatto bene. |
| `ok_4` | Lavoro fatto bene | Wow, bisch du hüt zwäg! | Però, oggi sei in forma! |
| `ppe_1` | DPI sbagliati o mancanti | Halt, halt! Ohni richtigi Usrüschtig gahsch mer nöd dri. | Alt, alt! Senza l’equipaggiamento giusto lì dentro non ci vai. |
| `ppe_2` | DPI sbagliati o mancanti | Hesch nöd öppis vergässe? Lueg emal uf d SiFo. | Non hai dimenticato qualcosa? Guarda la SiFo. |
| `ground_1` | Messa a terra dimenticata | Zerscht erde, denn schütte. Immer i dere Reihefolg. | Prima la messa a terra, poi versare. Sempre in quest’ordine. |
| `label_1` | Etichetta sbagliata | Lueg nomal uf d Etikette. Zweimal läse, eimal chläbe. | Riguarda l’etichetta. Leggere due volte, incollare una. |
| `dev_1` | Deviazione aperta | Ou nei… das git en Abwiichig. Schriib s grad uf, solang d s no weisch. | Oh no… questa è una deviazione. Scrivila subito, finché te la ricordi. |
| `dev_2` | Deviazione aperta | Nöd verstecke, mälde! Das isch kei Schand. | Non nascondere, segnala! Non è una vergogna. |
| `isp_come_1` | Arriva una visita | Pssst… d Inspektion isch im Huus. Alles suuber? | Pssst… l’ispezione è in casa. Tutto in ordine? |
| `isp_come_2` | Arriva una visita | Achtung, Bsuech! Kittel zue und fründlich lächle. | Attenzione, visita! Camice chiuso e un bel sorriso. |
| `isp_ok_1` | Ispezione senza rilievi importanti | Bravo! Kei einzigi Beanstandig. Hüt zahl ich de Kafi. | Bravo! Nemmeno un rilievo. Oggi il caffè lo pago io. |
| `isp_ok_2` | Ispezione senza rilievi importanti | Guet gange! D Inspektion het sogar glächlet. | Andata bene! L’ispezione ha perfino sorriso. |
| `isp_fail_1` | Ispezione con rilievi critici o maggiori | Ui ui ui… das het de Inspektion gar nöd gfalle. | Ahi ahi ahi… all’ispezione non è piaciuto per niente. |
| `isp_fail_2` | Ispezione con rilievi critici o maggiori | Chopf hoch. Morn mached mer s besser, mit Underschrift. | Su con la testa. Domani facciamo meglio, con la firma. |
| `isp_fail_3` | Ispezione con rilievi critici o maggiori | Da hämmer de Salat. Jetzt gits Husufgabe. | Ecco il pasticcio. Adesso ci sono i compiti a casa. |
| `znueni_1` | Ore 9 | Znüni! Wär holt d Gipfeli? | Pausa delle nove! Chi va a prendere i cornetti? |
| `zmittag_1` | Ore 12 | En Guete! Aber zerscht Händ wäsche. | Buon appetito! Ma prima lavarsi le mani. |
| `wait_1` | Attesa lunga | Nume nid gsprängt. Guet Ding wott Wiil ha. | Con calma. Le cose buone vogliono tempo. |
| `wait_2` | Attesa lunga | Geduld. De Kristall wachst nöd schnäller, wenn d zueluegsch. | Pazienza. Il cristallo non cresce più in fretta se lo guardi. |
| `end_1` | Fine turno | Fiirabig! Schöne Abig mitenand. | Fine turno! Buona serata a tutti. |
| `end_2` | Fine turno | Schicht fertig. D Übergab isch gmacht, gäll? | Turno finito. La consegna l’hai fatta, vero? |

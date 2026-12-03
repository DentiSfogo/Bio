/* ================= MANUALE: come funziona, perché, da dove vengono i numeri =================
   ['r', testo] = dato documentato da una fonte pubblica · ['m', testo] = ipotesi del modello del simulatore */
const MAN=[
{n:_('Cosa è vero e cosa è semplificato'),s:_('Leggi questo prima di fidarti di un numero'),b:[
 ['p',_('Il simulatore unisce dati pubblici documentati e un modello didattico. Qui sotto è scritto quali sono gli uni e quali gli altri. Non contiene dati di nessuna azienda.')],
 ['h',_('Documentato')],
 ['r',_('Solubilità del paracetamolo in acqua tra 0 e 30 °C: 7,21 g/kg a 0 °C; 8,21 a 5 °C; 12,78 a 20 °C; 14,90 a 25 °C; 17,39 a 30 °C (Granberg e Rasmuson, 1999).')],
 ['r',_('Solubilità del paracetamolo in acqua tra 40 e 80 °C: 22,7 g/kg a 40 °C; 32,0 a 50 °C; 48,1 a 60 °C; 77,9 a 70 °C; 126,9 a 80 °C (de Souza e altri, 2017; frazioni molari convertite).')],
 ['r',_('Calore di idrogenazione del gruppo nitro: circa −555 kJ/mol, calcolato dalle entalpie di formazione tabulate. Idrolisi dell’anidride acetica: tra −56 e −58 kJ/mol.')],
 ['r',_('Idrogeno: infiammabile in aria tra il 4 e il 75 % in volume; energia minima di accensione circa 0,02 mJ; gruppo di gas IIC, classe di temperatura T1 (IEC 60079-20-1). Concentrazione limite di ossigeno con azoto: circa 5 %.')],
 ['r',_('Anidride acetica: punto di infiammabilità 49 °C, limiti di infiammabilità 2,7–10,3 %, provoca gravi ustioni (H314).')],
 ['r',_('4-amminofenolo: classificazione armonizzata come sospetto mutageno (Muta. 2, H341) e molto tossico per gli organismi acquatici (H400, H410).')],
 ['r',_('Reattori smaltati: campo tipico −25…+200 °C e −1…+6 bar (dati di costruttore). Lo smalto è attaccato da acido fluoridrico e da acido fosforico concentrato caldo.')],
 ['r',_('Limiti di qualità del paracetamolo secondo la monografia 0049 (testo della 11ª edizione, 04/2022): titolo 99,0–101,0 % sulla sostanza secca; 4-amminofenolo (impurezza K) al massimo 50 ppm; ogni altra impurezza non specificata al massimo 0,05 % (vale anche per il 4-nitrofenolo, impurezza F); impurezze totali al massimo 0,2 %; perdita all’essiccamento al massimo 0,5 %; ceneri solforiche al massimo 0,1 %; punto di fusione 168–172 °C. I limiti cambiano da un’edizione all’altra: nella 7ª edizione, per esempio, il 4-nitrofenolo era limitato a 0,05 % e le altre impurezze insieme a 0,1 %. Fa fede l’edizione in vigore, da controllare sempre.')],
 ['h',_('Ipotesi del modello')],
 ['m',_('Solubilità del paracetamolo oltre gli 80 °C: estrapolata dai dati misurati con l’equazione di van ’t Hoff (circa 200 g/kg a 90 °C, 250 a 95 °C). Coincide con le quantità sciolte negli esempi dei brevetti.')],
 ['m',_('Zona metastabile in cristallizzazione: 7 K sotto la saturazione prima della nucleazione spontanea. È un’ipotesi del modello: il valore reale dipende da agitazione, velocità di raffreddamento e purezza.')],
 ['m',_('Cinetiche, coefficienti di scambio termico, tempi di filtrazione ed essiccamento: scelti per dare andamenti credibili, non misurati su un impianto.')],
 ['m',_('Quantità del lotto, numeri dei tag, limiti di allarme e righe del batch record: inventati per la didattica.')],
 ['m',_('Sono ipotesi didattiche, non dati di un impianto: tutti i numeri dei tag, i limiti e le priorità degli allarmi, i punti di intervento degli interblocchi, la quantità del lotto, le righe del batch record, i numeri di lotto e di documento, i nomi dei ruoli, le regole del codice personale (PIN), il formato del LMRA, il tipo di documento della SiFo e le classi delle deviazioni.')],
 ['m',_('Sono ipotesi anche: la tabella di solubilità del 4-amminofenolo, il calore di acetilazione, il criterio della prova di tenuta, i limiti di O₂ e di H₂, la quantità di seme, la velocità di raffreddamento, i tempi di mantenimento, i parametri di centrifuga e Nutsche, i valori del thermosiphon, le date dei rilevatori e la finestra di resa del 70–88 %.')],
 ['m',_('In letteratura la solubilità del paracetamolo in acqua calda non è concordante: la carica di 340 kg d’acqua dipende quindi dal modello scelto (circa 250 g/kg a 95 °C, estrapolato) e non è un dato di impianto.')],
 ['m',_('La classificazione delle zone EX del reparto e le priorità degli allarmi (ripartizione indicativa tra alta, media e bassa, come linea guida ISA-18.2 / EEMUA 191) sono scelte didattiche.')],
 ['m',_('Il palladio residuo (impurezze elementari, ICH Q3D) è fuori dall’ambito del modello: il simulatore non calcola metalli residui nel prodotto.')],
 ['m',_('Soglie del rilevatore di idrogeno (allarme al 20 % del limite inferiore di infiammabilità, arresto al 40 %): valori tipici usati nel modello, non presi da una norma.')],
 ['m',_('Il tempo è compresso: analisi che in realtà chiedono ore o giorni arrivano in minuti.')],
 ['m',_('Iscrizione degli account e gestione delle identità sono semplificate: la sigla nasce al primo uso, non c’è un amministratore né una revisione degli accessi. Il collega OP2 firma con le sue credenziali, che il giocatore non digita mai.')],
 ['m',_('Colleghi e capoturno sono persone simulate: giudicano secondo ciò che si vede sull’apparecchio, tranne un errore previsto dallo scenario. Anche il visto di un collega non è una garanzia: per questo c’è la seconda verifica.')]],
 src:['Granberg R.A., Rasmuson Å.C., J. Chem. Eng. Data 1999, 44(6), 1391–1395, DOI 10.1021/je990124v','de Souza B., Keshavarz L., Cogoni G., Frawley P.J., J. Chem. Eng. Data 2017, 62(5), 1689–1700, DOI 10.1021/acs.jced.7b00118 (dati da NIST ThermoML)','Farmacopea Europea, 11ª edizione (testo 04/2022:0049), confrontata con la 7ª edizione, monografia “Paracetamol”','ECHA, classificazione armonizzata 4-amminofenolo (indice 612-128-00-X)','Pfaudler / GMM Pfaudler, schede tecniche reattori DIN BE','IEC 60079-20-1 (dati di infiammabilità dei gas, gruppo e classe di temperatura)','ICH Q3D, Guideline for Elemental Impurities','ANSI/ISA-18.2, Management of Alarm Systems; EEMUA 191','Brevetti US sulla purificazione del paracetamolo (dissoluzione a caldo in acqua)']},
{n:_('La chimica del lotto'),s:_('Dal p-nitrofenolo al paracetamolo'),b:[
 ['h',_('Idrogenazione')],['p',_('C₆H₅NO₃ + 3 H₂ → C₆H₇NO + 2 H₂O. Sulla superficie del palladio il gruppo nitro diventa ammina. La reazione libera molto calore e avviene dove l’idrogeno incontra il catalizzatore bagnato dal liquido: per questo dipende dall’agitazione.')],
 ['h',_('Acetilazione')],['p',_('C₆H₇NO + (CH₃CO)₂O → C₈H₉NO₂ + CH₃COOH. Reagisce l’azoto dell’ammina, più nucleofilo dell’ossigeno del fenolo. L’anidride si aggiunge poco per volta: il calore si controlla con la portata.')],
 ['h',_('Perché il p-amminofenolo va protetto dall’aria')],['p',_('All’aria si ossida e dà prodotti colorati che finirebbero nel prodotto. Per questo si lavora sotto azoto e in ricristallizzazione si usano un riducente e il carbone attivo.')],
 ['h',_('Ricristallizzazione')],['p',_('Il paracetamolo è molto più solubile in acqua calda che fredda: si scioglie a caldo, si filtra il carbone a caldo, poi si raffredda piano con il seme per avere cristalli grandi e filtrabili.')]],
 src:['Ellis F., Paracetamol: a curriculum resource, Royal Society of Chemistry','Ullmann’s Encyclopedia of Industrial Chemistry, voce Aminophenols']},
{n:_('Reattore smaltato (R1, R2, R3)'),s:_('Acciaio rivestito di vetro, camicia, agitatore con tenuta'),b:[
 ['p',_('Un recipiente d’acciaio con l’interno rivestito di smalto vetroso: resiste agli acidi e non cede metalli al prodotto. La camicia scalda e raffredda; l’agitatore entra dall’alto attraverso una tenuta meccanica.')],
 ['h',_('Cosa lo danneggia')],['l',[_('Sbalzi di temperatura troppo rapidi tra camicia e prodotto: lo smalto si incrina. Per questo il simulatore limita la differenza a 50 K (valore del modello; i limiti reali sono nei diagrammi del costruttore).'),_('Urti: un attrezzo caduto dal boccaporto scheggia lo smalto.'),_('Scariche elettrostatiche attraverso lo smalto con liquidi poco conduttivi.'),_('Acido fluoridrico, acido fosforico concentrato caldo, alcali caldi.')]],
 ['h',_('Thermosiphon della tenuta')],['p',_('La tenuta meccanica doppia è lubrificata da un liquido di sbarramento tenuto a pressione più alta del reattore. Se il livello nel serbatoio cala, la tenuta perde: verso il prodotto o verso l’esterno.')]],
 src:['De Dietrich Process Systems, guide all’ispezione e ai danni dello smalto (dedietrich.com)','GMM Pfaudler, DIN Reactors (gmmpfaudler.com)','EKATO, sistemi di alimentazione delle tenute (ekato.com)']},
{n:_('Idrogenatore (HY1)'),s:_('Idrogeno, catalizzatore, pressione'),b:[
 ['p',_('Reattore in acciaio inossidabile per pressione. L’idrogeno è poco solubile nel liquido: la velocità di reazione dipende da quanto gas l’agitatore riesce a disperdere. Agitatore fermo, reazione ferma.')],
 ['h',_('La sequenza di sicurezza')],['l',[_('Inertizzare con azoto prima dell’idrogeno: sotto il limite di ossigeno non può formarsi una miscela esplosiva.'),_('Prova di tenuta con azoto: le perdite si cercano con un gas che non brucia.'),_('A fine reazione chiudere l’idrogeno, sfiatare e bonificare con azoto prima di aprire o trasferire.')]],
 ['h',_('Il catalizzatore')],['p',_('Il palladio su carbone secco, e ancora di più dopo aver visto l’idrogeno, può incendiarsi all’aria. Si maneggia bagnato, si filtra sotto azoto, si lava con acqua e si conserva sott’acqua in fusti chiusi fino al recupero del metallo.')]],
 src:['EKATO, impianti di idrogenazione (ekato.com)','Stanford Environmental Health & Safety, indicazioni sulle idrogenazioni catalitiche','Evonik, manipolazione dei catalizzatori a metalli preziosi','ASTM E2079 e NFPA 69 (concentrazione limite di ossigeno)']},
{n:_('Inertizzazione'),s:_('Perché tre cicli e non uno'),b:[
 ['p',_('A ogni ciclo di vuoto e azoto l’ossigeno si riduce dello stesso fattore: dopo k cicli tra la pressione bassa P₁ e quella alta P₂ resta x = x₀ · (P₁/P₂)ᵏ. Con tre cicli da 0,2 a 1 bar assoluto si passa dal 21 % a circa lo 0,2 %.')],
 ['p',_('Il limite da rispettare si fissa sotto la concentrazione limite di ossigeno della sostanza, con un margine. Per l’idrogeno quel limite è circa il 5 %: per questo l’idrogenatore chiede ossigeno sotto l’1 %.')],
 ['p',_('L’azoto non si vede e non si sente: in un recipiente inertizzato non si entra e non ci si sporge. Tra il 1992 e il 2002 negli Stati Uniti l’asfissia da azoto ha causato 80 morti in 85 incidenti.')]],
 src:['US Chemical Safety Board, Safety Bulletin “Hazards of Nitrogen Asphyxiation”, 2003','NFPA 69, Standard on Explosion Prevention Systems']},
{n:_('Dosaggio e calore di reazione'),s:_('Perché si ferma l’aggiunta e non l’agitatore'),b:[
 ['p',_('In un semi-batch il reagente dosato reagisce man mano: il calore si libera alla velocità dell’aggiunta e la camicia lo porta via. Se si dosa troppo in fretta o a temperatura troppo bassa il reagente si accumula senza reagire.')],
 ['p',_('Il reagente accumulato è energia in attesa: appena la reazione riparte si libera tutta insieme. Per questo, se manca il raffreddamento o si ferma l’agitatore, la prima cosa è fermare il dosaggio. L’agitatore resta acceso per non creare strati.')]],
 src:['HSE, INDG254 “Chemical reaction hazards and the risk of thermal runaway”','Stoessel F., Thermal Safety of Chemical Processes, Wiley-VCH']},
{n:_('Filtri: candele e cartucce (F0, F1)'),s:_('Trattenere catalizzatore e carbone'),b:[
 ['p',_('Il liquido attraversa elementi filtranti che trattengono il solido. In F0 resta il catalizzatore, in F1 il carbone con i colorati adsorbiti.')],
 ['p',_('Filtro e linea si preriscaldano: se la soluzione si raffredda sotto la sua temperatura di saturazione il prodotto cristallizza dentro il filtro, lo intasa e la resa si perde.')],
 ['p',_('Una guarnizione fuori sede lascia passare il solido: per questo gli elementi si controllano prima dell’uso e il filtrato si guarda alla spia.')]],src:['DrM, filtri a candele FUNDABAC (drm.ch)','US 6,814,878, filtrazione e lavaggio di catalizzatori']},
{n:_('Centrifuga (Z1)'),s:_('Separare i cristalli dalle acque madri'),b:[
 ['p',_('Un cesto forato rivestito di tela gira e la forza centrifuga spinge il liquido attraverso il cake. Si carica a bassa velocità per distribuire il solido, si centrifuga, si lava, si asciuga per rotazione e si scarica con il raschiatore.')],
 ['p',_('Un carico sbilanciato dà vibrazioni: la macchina le misura e si ferma. Il cesto gira sotto azoto con l’ossigeno misurato: il solvente è acqua, quindi non c’è un vapore infiammabile, ma il p-amminofenolo residuo si ossida all’aria e il prodotto asciutto è una polvere fine che con una scarica può innescarsi.')],
 ['m',_('Velocità e limiti del simulatore (400, 1 000, 1 200 rpm; ossigeno 5 %; vibrazioni 5 mm/s) sono valori didattici.')]],src:['Comi Condor, HEINKEL, Andritz Krauss-Maffei: descrizioni del ciclo delle centrifughe filtranti']},
{n:_('Filtro Nutsche (N1)'),s:_('Filtrare, lavare e scaricare in un solo apparecchio'),b:[
 ['p',_('La sospensione si filtra sotto pressione di azoto su un fondo filtrante. L’agitatore, che si alza e si abbassa, liscia il cake e alla fine lo spinge verso la porta di scarico.')],
 ['p',_('Quando il liquido si ritira il cake si crepa. Nelle crepe l’acqua di lavaggio passa senza lavare: per questo prima del lavaggio a spostamento si liscia.')]],src:['De Dietrich Process Systems, filtri Nutsche ed essiccatori-filtro (dedietrich.com)']},
{n:_('Essiccatore sotto vuoto (T1)'),s:_('Asciugare senza scaldare troppo'),b:[
 ['p',_('Sotto vuoto l’acqua bolle a bassa temperatura: il prodotto si asciuga senza superare il suo limite. Il vapore si condensa in un condensatore freddo prima della pompa.')],
 ['p',_('Finché c’è acqua libera la temperatura del prodotto resta bassa, perché il calore serve a evaporare. Quando sale verso quella della camicia il prodotto è quasi secco: la conferma è il campione per la perdita all’essiccamento.')]],src:['Perry’s Chemical Engineers’ Handbook, sezione Drying']},
{n:_('Batch record e buona documentazione'),s:_('Quello che non è scritto non è stato fatto'),b:[
 ['l',[_('Si scrive subito, mentre si esegue, in modo leggibile e con inchiostro indelebile.'),_('Un errore si barra con una riga che lo lascia leggibile; accanto il valore giusto con data, firma e motivo.'),_('Non si firma per un altro, non si scrive prima e non si scrive dopo.'),_('Una voce che non si applica si segna N/A con la giustificazione, non si lascia vuota.')]],
 ['p',_('I dati devono essere attribuibili, leggibili, contemporanei, originali e accurati (ALCOA), e in più completi, coerenti, duraturi e disponibili.')],
 ['p',_('Le pesate critiche e le altre operazioni critiche vanno verificate da una seconda persona o con un controllo equivalente.')]],
 src:['ICH Q7, Good Manufacturing Practice Guide for Active Pharmaceutical Ingredients, capitoli 6 e 8','MHRA, ‘GXP’ Data Integrity Guidance and Definitions, 2018','PIC/S PI 041-1, Good Practices for Data Management and Integrity']},
{n:_('Deviazioni'),s:_('Trovarle è il sistema che funziona'),b:[
 ['p',_('Una deviazione è uno scostamento da un’istruzione approvata o da uno standard stabilito. Va documentata e spiegata; quelle critiche vanno indagate.')],
 ['l',[_('Subito: mettere in sicurezza persone, impianto e prodotto.'),_('Avvisare il capoturno e QA senza aspettare la fine del lotto.'),_('Scrivere i fatti: cosa, dove, quando, quale lotto e quale apparecchio. Niente supposizioni.'),_('QA la classifica, si cerca la causa vera e si decide cosa fare perché non si ripeta.')]],
 ['p',_('La classificazione in minore, maggiore e critica è prassi di settore: ogni azienda la definisce nelle proprie procedure. “Errore umano” da solo non è una causa: bisogna capire perché l’errore è stato possibile.')]],
 src:['ICH Q7, 2.16 e 8.15','ICH Q10, Pharmaceutical Quality System, 3.2.2','ICH Q9(R1), Quality Risk Management']},
{n:_('L’ispezione GMP'),s:_('Cosa guarda chi viene a controllare'),b:[
 ['p',_('Un’ispezione ha una riunione di apertura, il giro dell’impianto, l’esame di documenti e registrazioni, colloqui con chi lavora e una riunione di chiusura in cui si presentano le osservazioni.')],
 ['p',_('In reparto l’ispettore guarda lo stato reale: cartellini degli apparecchi, materiali identificati e separati per stato, ordine e pulizia, bollini di taratura, registrazioni fatte al momento, e se l’operatore sa spiegare cosa sta facendo e perché.')],
 ['p',_('Le carenze si classificano in critiche, maggiori e altre. In Svizzera le ispezioni sono condotte da Swissmedic e dagli ispettorati regionali secondo le linee guida GMP di PIC/S, equivalenti a quelle europee.')]],
 src:['EMA, Compilation of Union Procedures on Inspections and Exchange of Information','PIC/S PI 040-1, Guidance on Classification of GMP Deficiencies','Swissmedic, autorizzazioni d’esercizio e ispezioni (swissmedic.ch)']},
{n:_('Elettricità statica e messa a terra'),s:_('La scintilla che non si vede'),b:[
 ['p',_('Polveri che scorrono, liquidi che passano in un tubo e contenitori isolati accumulano carica. Una scarica può innescare vapori infiammabili o una nube di polvere: all’idrogeno bastano circa 0,02 mJ.')],
 ['p',_('Prima di versare o travasare si collegano a terra fusti, contenitori e linee. La pinza si mette prima di aprire e si toglie dopo aver chiuso.')]],src:['IEC TS 60079-32-1, Explosive atmospheres – Electrostatic hazards, guidance','Direttiva 1999/92/CE (ATEX, luoghi di lavoro)']},
{n:_('Crediti'),s:_('Grafica e suoni di terzi'),b:[
 ['p',_('Persone: corpo, scheletro, vestiti e texture di MakeHuman Community (CC0), assemblati con MPFB2 in Blender.')],
 ['p',_('Camice: derivato da «Winter coat» di punkduck (MakeHuman Community), licenza CC BY 3.0, modificato (ricolorato in bianco, semplificato).')],
 ['p',_('Ambiente luminoso ed estintore: Poly Haven (CC0). Calcestruzzo, grigliato e acciaio: ambientCG (CC0).')],
 ['p',_('Suoni: registrazioni CC0 da freesound.org e dai pacchetti di Kenney (opengameart.org), tagliate e livellate. Alcune sono controfigure dichiarate: per esempio l’agitatore è un’impastatrice da cucina e la centrifuga un ventilatore industriale. Autori, pagine di origine e licenze sono nel file assets/audio/LICENSES.md del progetto.')],
 ['p',_('Motore grafico: three.js (licenza MIT).')]],src:['makehumancommunity.org','polyhaven.com','ambientcg.com','freesound.org','opengameart.org','creativecommons.org/licenses/by/3.0/']}];
/* le fonti si mostrano senza t() nel render: tradotte al momento della stampa (String(x) chiama toString) */
MAN.forEach(m=>{if(m.src)m.src=m.src.map(s=>({toString:()=>t(s)}))});

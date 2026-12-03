/* ================= EVENTI E DEVIAZIONI =================
   Le anomalie non vengono annunciate: l'operatore le trova controllando, o ne vede i sintomi.
   Ogni deviazione ha un registro (DV) da compilare: azione immediata, notifica, classificazione,
   causa, azione correttiva. Il confronto con la valutazione di QA dà il punteggio. */
const DV=[];const EVS={lvl:0,plan:[],fired:{},seed:1};
const rnd=()=>{EVS.seed=(EVS.seed*16807)%2147483647;return (EVS.seed-1)/2147483646};
const pick=a=>a[Math.floor(rnd()*a.length)];
/* modelli: come QA valuta ogni tipo di deviazione. cls: min / maj / cri */
const DVM={
 lotMis:{n:_('Pallet in quarantena trovato nell’area dei rilasciati'),cls:'maj',who:'log',
  imm:[_('Non lo tocco, lo segnalo subito a logistica e QA e uso solo il lotto rilasciato'),_('Lo riporto io nella gabbia di quarantena e non dico niente'),_('Lo uso: il materiale è lo stesso')],
  cause:[_('Pallet depositato nel posto sbagliato al ricevimento'),_('Errore della bilancia'),_('Etichetta stampata male dal fornitore')],
  capa:[_('Controllo della posizione a magazzino con lettura del codice a ogni movimento'),_('Nessuna azione: è stato trovato in tempo'),_('Togliere la gabbia di quarantena')],
  why:_('Il materiale in quarantena deve restare separato finché QA non lo rilascia (ICH Q7, 7.20). Il sistema ha bloccato il prelievo, ma la separazione fisica è saltata: è un errore del sistema di magazzino, non un dettaglio.')},
 cal:{n:_('Strumento con taratura scaduta'),cls:'maj',who:'ei',
  imm:[_('Non uso lo strumento, metto il cartello FUORI SERVIZIO e chiamo E&I'),_('Lo uso lo stesso: fino a ieri andava bene'),_('Stacco il bollino scaduto')],
  cause:[_('Scadenza non intercettata dal piano di taratura'),_('Strumento difettoso'),_('Errore dell’operatore di turno')],
  capa:[_('Avviso automatico delle tarature in scadenza e controllo a inizio lotto'),_('Allungare gli intervalli di taratura'),_('Nessuna azione')],
  why:_('Uno strumento che non soddisfa i criteri di taratura non va usato (ICH Q7, 5.34). Se è già stato usato, QA deve valutare l’effetto sui lotti prodotti dall’ultima taratura valida (ICH Q7, 5.35).')},
 tag:{n:_('Apparecchio non idoneo alla line clearance'),cls:'maj',who:'capo',
  imm:[_('Non uso l’apparecchio, avviso il capoturno e aspetto la pulizia e il nuovo controllo'),_('Cambio io la data sul cartellino'),_('Parto lo stesso: sembra pulito')],
  cause:[_('Tempo massimo tra pulizia e uso superato o pulizia non eseguita'),_('Guasto dell’agitatore'),_('Materia prima non conforme')],
  capa:[_('Pianificare la pulizia vicino all’inizio del lotto e controllare la validità in line clearance'),_('Eliminare il cartellino'),_('Nessuna azione')],
  why:_('Lo stato di pulizia va identificato e la pulizia ha una validità definita in convalida (ICH Q7, 5.26; EU GMP Annex 15, 10.8). Un apparecchio fuori validità va ripulito o riverificato prima dell’uso.')},
 leftover:{n:_('Materiale del lotto precedente trovato in line clearance'),cls:'min',who:'qa',
  imm:[_('Lo tolgo dall’area, lo consegno a QA e lo scrivo nel batch record'),_('Lo butto nel cestino senza dirlo'),_('Lo lascio dov’è')],
  cause:[_('Line clearance del lotto precedente incompleta'),_('Vento'),_('Errore del laboratorio')],
  capa:[_('Richiamo sulla line clearance di fine lotto con doppio controllo'),_('Nessuna azione'),_('Vietare le etichette')],
  why:_('La line clearance serve a evitare scambi e contaminazioni tra lotti (EU GMP Parte I, 5.40). Trovare il residuo è il controllo che funziona; va documentato perché indica che la clearance precedente non era completa.')},
 doc:{n:_('Batch record nella versione sbagliata'),cls:'maj',who:'qa',
  imm:[_('Non inizio il lotto e chiedo a QA il batch record nella versione in vigore'),_('Correggo a penna la versione sulla prima pagina'),_('Uso questo: le differenze saranno piccole')],
  cause:[_('Emissione del documento da una versione superata'),_('Errore della bilancia'),_('Operatore non addestrato')],
  capa:[_('Emissione dei batch record solo dal sistema documentale, con controllo della versione'),_('Nessuna azione'),_('Stampare più copie')],
  why:_('Si lavora solo con documenti nella versione approvata e in vigore (ICH Q7, 6.1). Un batch record superato può contenere parametri non più validi.')},
 util:{n:_('Servizio fuori limite prima dell’inizio del lotto'),cls:'min',who:'serv',
  imm:[_('Non inizio, avviso i servizi e aspetto che il valore rientri'),_('Inizio lo stesso'),_('Modifico il limite nel batch record')],
  cause:[_('Anomalia dell’impianto dei servizi'),_('Errore di pesata'),_('Tela danneggiata')],
  capa:[_('Verifica dei servizi a inizio lotto, come previsto, e allarme sul valore'),_('Nessuna azione'),_('Togliere il controllo')],
  why:_('Azoto e acqua purificata entrano nel processo: fuori limite non danno le condizioni convalidate. Trovato prima di iniziare, il prodotto non è toccato.')},
 saf:{n:_('Dispositivo di sicurezza non in servizio'),cls:'maj',who:'ei',
  imm:[_('Non introduco idrogeno e non avvio finché non è riparato e provato'),_('Proseguo con più attenzione'),_('Escludo l’allarme')],
  cause:[_('Guasto del dispositivo'),_('Lotto di materia prima sbagliato'),_('Errore di calcolo della resa')],
  capa:[_('Prova periodica dei dispositivi e controllo a inizio lotto'),_('Nessuna azione'),_('Ridurre i controlli')],
  why:_('I dispositivi di sicurezza sono la condizione per lavorare con l’idrogeno. Senza rilevatori funzionanti o con la tenuta dell’agitatore a rischio non si parte.')},
 insp:{n:_('Difetto trovato al controllo prima dell’uso'),cls:'min',who:'mecc',
  imm:[_('Non uso l’apparecchio, chiamo la manutenzione e ripeto il controllo dopo la riparazione'),_('Uso l’apparecchio e controllo il filtrato'),_('Riparo io con il nastro')],
  cause:[_('Usura o montaggio non corretto'),_('Materia prima non conforme'),_('Temperatura troppo alta')],
  capa:[_('Controllo al montaggio con seconda persona e sostituzione a intervalli definiti'),_('Nessuna azione'),_('Togliere il controllo prima dell’uso')],
  why:_('Trovato prima dell’uso, il prodotto non è stato toccato: per questo è una deviazione minore. È esattamente a questo che serve il controllo.')},
 leak:{n:_('Prova di tenuta non superata'),cls:'min',who:'mecc',
  imm:[_('Non introduco idrogeno: cerco la perdita, la faccio sistemare e ripeto la prova'),_('Introduco idrogeno a pressione più bassa'),_('Ripeto la prova finché passa')],
  cause:[_('Valvola di carico non chiusa o guarnizione della flangia'),_('Catalizzatore poco attivo'),_('Temperatura troppo bassa')],
  capa:[_('Chiusura della valvola di carico come voce da spuntare prima della prova'),_('Nessuna azione'),_('Abbassare la pressione di prova')],
  why:_('La prova di tenuta con azoto serve a non scoprire la perdita con l’idrogeno. Fallita la prova, il processo si ferma finché la causa non è eliminata.')},
 drain:{n:_('Prodotto perso da una valvola di drenaggio aperta'),cls:'maj',who:'capo',
  imm:[_('Fermo il trasferimento, chiudo il drenaggio e avviso il capoturno'),_('Continuo: ormai è perso'),_('Recupero il prodotto dallo scarico e lo rimetto nel reattore')],
  cause:[_('Percorso non verificato sul posto prima del trasferimento'),_('Guasto della pompa'),_('Errore del laboratorio')],
  capa:[_('Verifica del percorso con seconda persona prima di ogni trasferimento'),_('Nessuna azione'),_('Togliere le valvole di drenaggio')],
  why:_('Resa fuori dall’atteso e prodotto finito nello scarico: la resa va confrontata con quella attesa e gli scostamenti indagati (ICH Q7, 8.14). Il materiale uscito dal processo non si rimette nel processo senza decisione QA (ICH Q7, 14.2).')},
 smp:{n:_('Campione non identificato'),cls:'min',who:'capo',
  imm:[_('Ripeto il campione e lo etichetto subito al punto di prelievo'),_('Chiedo al laboratorio di analizzarlo lo stesso'),_('Scrivo il risultato atteso')],
  cause:[_('Etichetta non applicata al momento del prelievo'),_('Guasto dello strumento'),_('Materia prima non conforme')],
  capa:[_('Etichette pronte prima del prelievo'),_('Nessuna azione'),_('Analizzare i campioni senza etichetta')],
  why:_('Un campione senza identificazione non dimostra niente: il risultato non si può attribuire al lotto.')},
 cool:{n:_('Perdita di raffreddamento durante il dosaggio'),cls:'maj',who:'mecc',
  imm:[_('Fermo subito il dosaggio, lascio l’agitatore in funzione e chiamo la manutenzione'),_('Aumento la portata per finire prima'),_('Fermo l’agitatore')],
  cause:[_('Guasto del circuito della camicia'),_('Catalizzatore poco attivo'),_('Errore di pesata')],
  capa:[_('Manutenzione preventiva del circuito e interblocco temperatura–dosaggio provato'),_('Nessuna azione'),_('Alzare il limite di temperatura')],
  why:_('In un dosaggio il calore si controlla con la portata: senza raffreddamento si ferma l’aggiunta, così non si accumula reagente che reagirebbe tutto insieme. L’agitatore resta acceso per non creare strati.')},
 seal:{n:_('Livello del thermosiphon in calo'),cls:'min',who:'mecc',
  imm:[_('Avviso la manutenzione e tengo sotto controllo il livello; al molto basso fermo l’agitatore'),_('Ignoro l’allarme'),_('Rabbocco con acqua di rete')],
  cause:[_('Tenuta meccanica dell’agitatore usurata'),_('Lotto sbagliato'),_('Errore del DCS')],
  capa:[_('Controllo del thermosiphon a inizio lotto e sostituzione programmata della tenuta'),_('Nessuna azione'),_('Togliere l’allarme')],
  why:_('Il liquido di sbarramento separa il prodotto dall’esterno: se cala, o entra nel prodotto o il prodotto esce. QA valuta se il liquido può aver contaminato il lotto.')},
 o2:{n:_('Ossigeno alto nella centrifuga'),cls:'min',who:'mecc',
  imm:[_('Lascio la centrifuga ferma, ripeto l’inertizzazione e faccio cercare l’ingresso d’aria'),_('Riparto subito'),_('Escludo l’analizzatore')],
  cause:[_('Guarnizione del coperchio o azoto insufficiente'),_('Tela danneggiata'),_('Materia prima non conforme')],
  capa:[_('Controllo della guarnizione prima dell’uso'),_('Nessuna azione'),_('Alzare il limite di ossigeno')],
  why:_('La centrifuga gira con solvente e polvere: l’ossigeno si tiene sotto il limite per non avere un’atmosfera esplosiva. L’arresto automatico ha funzionato.')},
 cloth:{n:_('Solido nel filtrato della centrifuga'),cls:'maj',who:'mecc',
  imm:[_('Fermo la centrifuga, avviso capoturno e manutenzione; il solido nelle acque madri non si recupera senza una procedura approvata'),_('Continuo e recupero il solido dal serbatoio'),_('Aumento i giri')],
  cause:[_('Tela danneggiata non vista al controllo prima dell’uso'),_('Temperatura troppo bassa'),_('Errore di pesata')],
  capa:[_('Controllo della tela con seconda persona e sostituzione a intervalli definiti'),_('Nessuna azione'),_('Togliere il vetro spia')],
  why:_('Perdita di resa e prodotto nelle acque madri. Il recupero da acque madri è ammesso solo con procedure approvate (ICH Q7, 14.40–14.43).')},
 brine:{n:_('Vuoto non raggiunto nell’essiccatore'),cls:'min',who:'serv',
  imm:[_('Controllo la salamoia al condensatore e avviso i servizi; non alzo la temperatura della camicia'),_('Alzo la camicia a 80 °C per fare prima'),_('Chiudo il lotto così')],
  cause:[_('Condensatore senza salamoia'),_('Tela danneggiata'),_('Errore di pesata')],
  capa:[_('Controllo della salamoia prima di avviare il vuoto'),_('Nessuna azione'),_('Alzare il limite di LOD')],
  why:_('Senza condensatore freddo il vapore arriva alla pompa e il vuoto non scende. Alzare la temperatura oltre il limite danneggerebbe il prodotto: si aspetta e si allunga l’essiccamento.')},
 sieve:{n:_('Rete del setaccio rotta dopo l’uso'),cls:'cri',who:'qa',
  imm:[_('Blocco i fusti, non li consegno e avviso subito QA: nel prodotto può esserci un frammento di metallo'),_('Tolgo il pezzo rotto e non dico niente'),_('Consegno i fusti: il QC lo troverà')],
  cause:[_('Rottura della rete per fatica o montaggio'),_('Temperatura troppo alta'),_('Errore di pesata')],
  capa:[_('Controllo della rete prima e dopo ogni lotto e sostituzione a intervalli definiti'),_('Nessuna azione'),_('Togliere il controllo dopo l’uso')],
  why:_('Possibile corpo estraneo nel prodotto finito: rischio diretto per il paziente, quindi critica. Per questo il setaccio si controlla prima e dopo.')},
 f1:{n:_('Particelle nere nel filtrato dopo il carbone'),cls:'maj',who:'mecc',
  imm:[_('Fermo il trasferimento, tengo caldo R2 e faccio sostituire la cartuccia'),_('Continuo: il QC deciderà'),_('Aggiungo altro carbone')],
  cause:[_('Guarnizione di una cartuccia fuori sede non vista al controllo'),_('Catalizzatore poco attivo'),_('Rampa troppo veloce')],
  capa:[_('Controllo delle cartucce con seconda persona prima del trasferimento'),_('Nessuna azione'),_('Usare meno carbone')],
  why:_('Il carbone nel prodotto dà aspetto e ceneri fuori specifica. Ripetere una filtrazione prevista dal processo è una rilavorazione ammessa, ma va decisa e documentata (ICH Q7, 14.20–14.22).')},
 proc:{n:_('Scostamento di processo'),cls:'min',who:'capo',
  imm:[_('Metto il processo in condizioni sicure, avviso il capoturno e documento cosa è successo'),_('Non dico niente: il valore è rientrato'),_('Correggo il valore nel batch record')],
  cause:[_('Da indagare con i dati del DCS'),_('Nessuna causa'),_('Colpa del turno precedente')],
  capa:[_('Da definire dopo l’indagine'),_('Nessuna azione'),_('Cancellare l’allarme')],
  why:_('Ogni deviazione va documentata e spiegata; quelle critiche vanno indagate (ICH Q7, 2.16).')}};
const DVKEY=[[/quarantena tra|lotMis/,'lotMis'],[/tenuta NON/,'leak'],[/drenaggio/,'drain'],[/senza etichetta/,'smp'],[/camicia non raffredda/,'cool'],[/thermosiphon/,'seal'],[/Z1: ossigeno/,'o2'],[/solido nel filtrato/,'cloth'],[/condensatore caldo/,'brine']];
function dvOpen(key,msg,src){const m=DVM[key]||DVM.proc;if(DV.some(d=>d.key===key&&d.msg===msg))return null;const d={n:DV.length+1,t:SIM.t,key:DVM[key]?key:'proc',msg:msg||m.n,src:src||'processo',st:'aperta',f:{},pts:null};DV.push(d);if(typeof onDev==='function')onDev(d);return d}
function dvFromLog(msg){for(const [re,k] of DVKEY)if(re.test(msg))return dvOpen(k,msg);return dvOpen('proc',msg)}
/* compilazione: a = {imm,cls,cause,capa} indici/valori scelti. Restituisce il confronto con QA */
function dvSubmit(d,a){const m=DVM[d.key];d.f=a;d.st='documentata';d.tDoc=SIM.t;const called=FLD.calls.some(c=>c.t>=d.t-1&&(c.who===m.who||c.who==='capo'||c.who==='qa'));
 const r={imm:a.imm===0,cls:a.cls===m.cls,cause:a.cause===0,capa:a.capa===0,call:called,fast:SIM.t-d.t<=60};d.res=r;d.pts=(r.imm?35:0)+(r.cls?20:0)+(r.cause?15:0)+(r.capa?15:0)+(r.call?10:0)+(r.fast?5:0);
 if(typeof audit==='function')audit(F.sig.op,'Deviazione documentata','DEV-'+String(d.n).padStart(3,'0'),t(m.n));return r}
const dvOpenN=()=>DV.filter(d=>d.st==='aperta').length;

/* ---------- scenario: quali anomalie ci sono in questo turno ---------- */
function evSetup(lvl,seed){EVS.lvl=lvl;EVS.seed=seed||(Date.now()%2147483646)+1;EVS.plan=[];EVS.fired={};if(lvl<=0)return;
 const pre=['cal:'+pick(Object.keys(CALPT)),'tagExp','leftover','docVer','util','saf:h2det','saf:seal','lotMis'],mid=['cloth','cartridge','plate','sieve','gasket'],prc=['coolR1','cat','o2z1','brine'];
 const take=(a,n)=>{const c=a.slice(),o=[];while(o.length<n&&c.length)o.push(c.splice(Math.floor(rnd()*c.length),1)[0]);return o};
 for(const k of[...take(pre,lvl>=2?3:2),...take(mid,lvl>=2?2:1)]){if(k==='tagExp'){const id=pick(LCEQ);FLD.tagInfo[id].valid='30.11.2026';FLD.anom['tagExp@'+id]=1}else if(k==='leftover'){const id=pick(LCEQ);FLD.anom.leftover=id;const p=PLACES[id];messAdd('etich',p.x+.5,p.z-.2,p.fl,{left:true})}
  else if(k==='util')FLD.anom.util=pick(['n2','pw']);else if(k==='lotMis')FLD.anom.lotMis='PNP-2312';else FLD.anom[k]=1}
 EVS.plan=take(prc,lvl>=2?2:1);
 // un po' di disordine reale
 messAdd('tubo',6.5,3.3,1);if(lvl>=2){messAdd('estint',7.2,3.6,2);messAdd('pozza',-6,3.2,0)}}
const curPh=()=>{const s=ST[SIM.stepI];return s?s.ph:''};
function eventTick(dt){if(!FLD.on)return;const has=k=>EVS.plan.includes(k)&&!EVS.fired[k],fire=k=>{EVS.fired[k]=SIM.t};
 if(has('cat')&&curPh()==='IDR'){FAULT.cat=true;fire('cat')}
 if(has('coolR1')&&E.D1.dosing&&(E.D1.m.Ac2O||0)<38){FAULT.coolR1=true;fire('coolR1')}
 if(has('o2z1')&&E.Z1.rpm>900&&tot(E.Z1.m)>50){FAULT.o2z1=true;fire('o2z1')}
 if(has('brine')&&E.T1.vac&&E.T1.Tj>50&&E.T1.cond>2){FAULT.brine=true;fire('brine')}
 // anomalie non viste ai controlli diventano guasti veri
 const lat=k=>FLD.anom[k]&&!(FLD.fix[k]&&FLD.fix[k].st==='done');
 if(lat('cloth')&&E.Z1.rpm>300&&!FAULT.cloth)FAULT.cloth=true;
 if(lat('saf:seal')&&E.R1.agit&&!FAULT.seal){FAULT.seal=true;E.R1.sealL=Math.min(E.R1.sealL,45)}
 if(lat('plate')&&E.N1.fv&&(E.N1.drain||0)>0){const sa=solidsOf(E.N1.m,E.N1.T).APAP,l=Math.min(sa,.012*sa*dt);if(l>0){E.N1.m.APAP-=l;add(E.ML1.m,'APAP',l);once('plate','dev',t(_('N1: solido nel filtrato, vetro spia torbido: fondo filtrante non a tenuta')))}}
 if(lat('sieve')&&F.drums&&!EVS.fired.sieveQ){fire('sieveQ')}}
function fieldLeakF(id){return FLD.on&&id==='F1'&&FLD.anom.cartridge&&!(FLD.fix.cartridge&&FLD.fix.cartridge.st==='done')?.02:0}
/* chiave della richiesta telefonica per un'anomalia trovata con un controllo */
function reqKeyOf(insp){if(insp==='doc')return 'docVer';if(insp==='util')return 'util';if(insp.startsWith('cal:'))return insp;if(insp==='saf:HY1')return FLD.anom['saf:h2det']?'saf:h2det':'saf:seal';if(insp==='cloth:Z1')return 'cloth';if(insp==='cart:F1')return 'cartridge';if(insp==='plate:N1')return 'plate';if(insp==='sieve:post')return 'sieve';return null}
const dvKeyOf=insp=>insp==='doc'?'doc':insp==='util'?'util':insp.startsWith('cal:')?'cal':insp.startsWith('saf')?'saf':insp==='sieve:post'?'sieve':'insp';

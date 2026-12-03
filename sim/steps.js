/* ================= AZIONI DELL'OPERATORE ================= */
const MATS=[
 {k:'pNP',n:'p-Nitrofenolo',t:63.7,tol:0.3,lots:['PNP-2311 · rilasciato','PNP-2312 · quarantena']},
 {k:'cat',n:'Catalizzatore Pd/C 5 % (50 % umido)',t:1.30,tol:0.03,lots:['CAT-2309 · rilasciato']},
 {k:'carb',n:'Carbone attivo',t:2.50,tol:0.05,lots:['CA-2305 · ritest superato','CA-2310 · rilasciato']},
 {k:'dit',n:'Sodio ditionito',t:0.25,tol:0.01,lots:['DIT-2308 · rilasciato','DIT-2310 · respinto']},
 {k:'seed',n:'Seme di paracetamolo',t:0.25,tol:0.01,lots:['APAP-2310 · rilasciato']},
 {k:'Ac2O',n:'Anidride acetica → D1',t:51.5,tol:0.3,lots:['AA-2311 · quarantena','AA-2310 · rilasciato']}];
const YTH=MATS[0].t/MW.pNP*MW.APAP;   // resa teorica: 63,7 kg / 139,11 · 151,16 = 69,22 kg
/* stato dei lotti: R rilasciato, Q quarantena, S ritest superato, X respinto */
const LOTINFO={'PNP-2311':{st:'R',in:'02.10.2026',rel:'14.10.2026',exp:'10.2028'},'PNP-2312':{st:'Q',in:'27.11.2026',note:'campionato il 28.11.2026, analisi QC in corso'},
 'CAT-2309':{st:'R',in:'11.09.2026',rel:'22.09.2026',exp:'09.2027'},'CA-2310':{st:'R',in:'05.10.2026',rel:'16.10.2026',exp:'10.2028'},'CA-2305':{st:'S',in:'03.05.2024',rel:'15.05.2024',exp:'30.11.2026',note:'data di ritest superata il 30.11.2026'},
 'DIT-2308':{st:'R',in:'18.08.2026',rel:'29.08.2026',exp:'08.2027'},'DIT-2310':{st:'X',in:'02.11.2026',note:'titolo fuori specifica (OOS), in attesa di reso al fornitore'},
 'APAP-2310':{st:'R',in:'20.10.2026',rel:'24.10.2026',exp:'10.2029'},'AA-2311':{st:'Q',in:'30.11.2026',note:'in attesa del campionamento QA'},'AA-2310':{st:'R',in:'09.10.2026',rel:'20.10.2026',exp:'10.2027'}};
const LOTST={R:'RILASCIATO',Q:'QUARANTENA',S:'RITEST SUPERATO',X:'RESPINTO'};
const CH=[
 {id:'wHY1',to:'HY1',label:'Acqua purificata dal contatore',water:true,def:450,T:20,rate:30},
 {id:'pNP',to:'HY1',label:'p-Nitrofenolo da CS1 (valvola split)',w:'pNP',comp:'pNP',rate:8,needAgit:true},
 {id:'cat',to:'HY1',label:'Catalizzatore Pd/C come slurry in acqua',w:'cat',comp:'cat',rate:2,extraWater:3},
 {id:'rHY1',to:'HY1',label:'Acqua calda di risciacquo, 30 kg a 90 °C',water:true,fixed:30,T:90,rate:15,empty:true},
 {id:'wR2',to:'R2',label:'Acqua purificata dal contatore',water:true,def:340,T:20,rate:30},
 {id:'dit',to:'R2',label:'Sodio ditionito (sotto azoto)',w:'dit',comp:'dit',rate:1},
 {id:'crude',to:'R2',label:'Grezzo umido da CS2 (valvola split)',crude:true,rate:6,needAgit:true},
 {id:'carb',to:'R2',label:'Carbone attivo a piccole porzioni',w:'carb',comp:'carb',rate:0.5,maxT:92},
 {id:'rR2',to:'R2',label:'Acqua calda di risciacquo, 50 kg a 95 °C',water:true,fixed:50,T:95,rate:20,empty:true},
 {id:'seed',to:'R3',label:'Seme di paracetamolo',w:'seed',comp:'APAP',rate:0.5,seed:true}];
const num=x=>{const v=parseFloat(String(x).replace(',','.'));return isNaN(v)?null:v};
const ACT={
 hood(on){E.WB1.hood=on;log('info',`WB1: aspirazione ${on?'accesa':'spenta'}`)},
 tripReset(k){return tripReset(k)},
 weigh(k,kgIn,lot){const m=MATS.find(x=>x.k===k),kg=num(kgIn);if(!lot)return perm('scegliere il lotto');if(/quarantena/.test(lot))return perm(`il lotto ${lot.split(' ·')[0]} è in quarantena: QA non l’ha ancora rilasciato, non si può usare`);if(/ritest superato/.test(lot))return perm(`il lotto ${lot.split(' ·')[0]} ha superato la data di ritest: bloccato fino a nuova analisi`);if(/respinto/.test(lot))return perm(`il lotto ${lot.split(' ·')[0]} è respinto da QA: non conforme, non si può usare`);
  if(kg==null||kg<=0)return inv('inserire la quantità da pesare');if(k!=='Ac2O'&&!E.WB1.hood)return perm('accendere l’aspirazione della cabina prima di pesare');
  if(CHD[k]||(k==='Ac2O'&&E.D1.dosing))return perm('materiale già caricato');
  const real=Math.round((kg+(Math.random()-0.5)*m.tol*0.3)*100)/100;W[k]={kg:real,lot};if(k==='Ac2O')E.D1.m={Ac2O:real};
  log('info',`${k==='Ac2O'?'D1':'WB1'}: ${m.n} ${real.toFixed(2).replace('.',',')} kg (lotto ${lot.split(' ·')[0]})`);return null},
 agit(id,on){const v=E[id];if(on&&tot(v.m)<v.min)return perm(`${id}: livello sotto il minimo per l’agitatore (${Math.round(v.min)} kg)`);v.agit=on;log('info',`${id}: agitatore ${on?'avviato':'fermato'}`)},
 rpm(id,x){const v=E[id],r=num(x),mx=v.hydro?300:150;if(r==null||r<20||r>mx)return inv(`${id}: velocità ammessa 20–${mx} rpm`);v.rpmSet=r;log('info',`${id}: agitatore a ${r} rpm`)},
 tset(id,x,rp){const v=E[id],t=num(x),r=num(rp)||0;const wasMan=v.tmode==='MAN',outM=wasMan?(()=>{let o=-10+1.5*clamp(v.OPm??20,0,100);return v.gl?clamp(o,v.Ti-50,v.Ti+50):o})():0;if(t==null||t<-5||t>120)return inv(`${id}: setpoint ammesso −5…120 °C`);v.TiSet=t;v.ramp=r>0?r:0;v.TiT=v.Ti;v.I=0;v.tmode='AUTO';v.rampHeld=false;if(wasMan){const tt=r>0?v.Ti:t;v.I=clamp(outM-(tt+2.2*(tt-v.Ti)),-60,60)}/* da MAN ad AUTO senza scalino: l'integrale parte dall'uscita manuale */log('info',`${id}: Ti setpoint ${t} °C${r>0?`, rampa ${r} K/h`:''}`)},
 tman(id,x){const v=E[id],o=num(x);if(o==null||o<0||o>100)return inv(`${id}: uscita ammessa 0…100 %`);v.tmode='MAN';v.OPm=o;log('info',`${id}: TIC in manuale, uscita ${o} %`)},
 toff(id){E[id].TiSet=null;E[id].tmode=null;log('info',`${id}: controllo di temperatura spento`)},
 inert(id){const v=E[id];if(v.busy)return perm(`${id}: operazione già in corso`);if(v.h2On)return perm('HY1: idrogeno aperto');if(v.valve||v.door)return perm(`${id}: chiudere prima le valvole di scarico`);
  if(v.type==='dry'&&v.vac)return perm('T1: fermare prima il vuoto');startBusy(v,'inert',v.type==='reac'?15:10);log('info',`${id}: inertizzazione avviata (3 cicli vuoto/azoto)`)},
 pset(id,x){const v=E[id],p=num(x),mx=v.gl?3:6;if(p==null||p<0||p>mx)return inv(`${id}: pressione di azoto ammessa 0–${mx} barg`);if(v.hydro&&v.h2On)return perm('HY1: chiudere prima l’idrogeno');v.Pset=p;log('info',`${id}: azoto a ${p} barg`)},
 vent(id){const v=E[id];if(v.hydro&&v.h2On)return perm('HY1: chiudere prima l’idrogeno');v.Pset=0.2;log('info',`${id}: sfiato verso lo sfiato sicuro, 0,2 barg`)},
 leak(){const v=E.HY1;if(v.busy)return perm('operazione in corso');if(v.O2>1)return perm('inertizzare prima HY1');if(!CHD.cat)return perm('caricare prima il catalizzatore (la prova si fa con il reattore pronto)');startBusy(v,'leak',15);log('info','HY1: prova di tenuta con azoto a 6 barg, 15 min')},
 purge(){const v=E.HY1;if(v.h2On)return perm('chiudere prima l’idrogeno');if(v.busy)return perm('operazione in corso');startBusy(v,'purge',15);log('info','HY1: bonifica idrogeno, 3 cicli di azoto')},
 h2(on,x){const v=E.HY1;if(!on){v.h2On=false;v.Pset=v.P;log('info','HY1: valvola dell’idrogeno chiusa');return}
  const tb=tripBlock('h2');if(tb)return perm(tb);const p=num(x);if(p==null||p<1||p>6)return inv('pressione H₂ ammessa 1–6 barg');if(v.O2>1)return perm('O₂ in HY1 oltre 1 %: inertizzare');if(!F.leak)return perm('eseguire prima la prova di tenuta');if(v.P>0.5)return perm('sfiatare l’azoto prima di introdurre idrogeno');
  if(!CHD.cat)return perm('catalizzatore non caricato');if(!v.agit)return perm('agitatore spento');if(v.busy)return perm('operazione in corso');v.h2Set=p;v.h2On=true;log('info',`HY1: idrogeno aperto a ${p} barg`)},
 dose(on,x){const d=E.D1,r=E.R1;if(!on){d.dosing=false;log('info','D1: dosaggio fermato');return}const k=num(x);if(k==null||k<=0||k>10)return inv('portata di dosaggio ammessa 0,1–10 kg/min');const tb=tripBlock('dose')||tripBlock('agit');if(tb)return perm(tb);
  if(!(d.m.Ac2O>0))return perm('D1 vuoto: pesare prima l’anidride acetica');if(!r.agit||r.rpm<100)return perm('agitatore di R1 spento o sotto 100 rpm');if(r.Ti>LIM.r1Trip)return perm('Ti di R1 oltre 70 °C');if(r.O2>5)return perm('R1 non inertizzato');if(r.valve)return perm('valvola di fondo di R1 aperta');
  d.rate=k;d.dosing=true;log('info',`D1: dosaggio di anidride acetica avviato a ${k} kg/min`)},
 charge(cid,kgIn){const c=CH.find(x=>x.id===cid),v=E[c.to];if(CHD[c.id])return perm('carico già eseguito');if(feeds.some(f=>f.to===c.to))return perm(`${c.to}: un altro carico è in corso`);
  const o2=v.hydro?1:5;if(v.O2>o2)return perm(`${v.id} non inertizzato (O₂ ${v.O2.toFixed(1)} %, massimo ${o2} %)`);if(v.hydro&&v.h2On)return perm('idrogeno aperto: nessun carico ammesso');if(v.P>0.5)return perm(`${v.id} in pressione: sfiatare prima del carico`);
  if(v.busy)return perm(`${v.id}: operazione in corso`);if(c.needAgit&&!v.agit)return perm(`avviare prima l’agitatore di ${v.id}`);if(c.maxT&&v.Ti>c.maxT)return perm(`Ti ${v.Ti.toFixed(0)} °C: il carbone si carica a ≤ ${c.maxT} °C (rischio di schiuma)`);
  if(c.empty&&tot(v.m)>5)return perm(`${v.id} non è vuoto: trasferire prima il contenuto`);
  let comp;if(c.water){const kg=c.fixed||num(kgIn);if(!kg||kg<=0)return inv('inserire la quantità del contatore');comp={H2O:kg}}
  else if(c.crude){if(!F.crude)return perm('nessun grezzo disponibile (scaricare prima Z1)');comp=F.crude;F.crude=null}
  else{const w=W[c.w];if(!w)return perm('materiale non ancora pesato in WB1');comp={[c.comp]:w.kg};if(c.extraWater)comp.H2O=c.extraWater}
  feeds.push({c,to:c.to,comp,left:tot(comp),total:tot(comp),rate:c.rate,T:c.T??20});log('info',`${v.id}: carico avviato, ${c.label} (${tot(comp).toFixed(1).replace('.',',')} kg)`)},
 valve(id,open){const v=E[id];if(!open){v.valve=false;log('info',`${id}: valvola di fondo chiusa`);return}const b=routeBlock(id);if(b)return perm(b);if(v.busy)return perm(`${id}: operazione in corso`);if(id==='R1'&&E.D1.dosing)return perm('dosaggio in corso');
  if(feeds.some(f=>f.to===id))return perm(`${id}: carico in corso`);if(ROUTE[id].push&&v.P<0.4)return perm(`${id}: pressione di azoto insufficiente per il trasferimento (impostare 0,5–1 barg)`);v.valve=true;log('info',`${id}: valvola di fondo aperta, ${ROUTE[id].lbl}`)},
 fheat(id,on){E[id].heat=on;log('info',`${id}: preriscaldamento ${on?'acceso':'spento'}`)},
 zrpm(x){const r=num(x);if(r==null||r<0||r>1300)return inv('Z1: velocità ammessa 0–1’300 rpm');if(r>0&&E.Z1.O2>5)return perm('Z1 non inertizzata');E.Z1.rpmSet=r;log('info',`Z1: velocità ${r} rpm`)},
 zwash(x){const kg=num(x),z=E.Z1;if(!kg||kg<=0)return inv('inserire i kg di acqua di lavaggio');if(z.rpm<300)return perm('Z1: lavare con il cesto in rotazione (≥ 300 rpm)');if(feeds.some(f=>f.to==='Z1'))return perm('lavaggio già in corso');
  feeds.push({wash:1,to:'Z1',comp:{H2O:kg},left:kg,total:kg,rate:10,T:5});F.wZ1.push(kg);log('info',`Z1: lavaggio con ${kg} kg di acqua a 5 °C`)},
 peel(){const z=E.Z1;if(z.rpm>80)return perm('Z1: scarico con il raschiatore solo sotto 80 rpm');if(tot(z.m)<2)return perm('Z1 vuota');if(z.busy)return perm('scarico già in corso');startBusy(z,'peel',10);log('info','Z1: raschiatore in avanzamento')},
 npset(x){const p=num(x);if(p==null||p<0||p>2)return inv('N1: pressione di azoto ammessa 0–2 barg');E.N1.Pset=p;log('info',`N1: azoto a ${p} barg`)},
 fv(on){E.N1.fv=on;log('info',`N1: valvola del filtrato ${on?'aperta verso ML1':'chiusa'}`)},
 pos(p){const n=E.N1;if(p==='basso'&&!n.rot)return perm('N1: abbassare l’agitatore solo in rotazione');n.pos=p;log('info',`N1: agitatore in posizione ${p}`)},
 rot(on){E.N1.rot=on;log('info',`N1: rotazione agitatore ${on?'avviata':'fermata'}`)},
 nwash(x){const kg=num(x),n=E.N1;if(!kg||kg<=0)return inv('inserire i kg di acqua di lavaggio');if(feeds.some(f=>f.to==='N1'))return perm('lavaggio già in corso');
  if(!F.smooth){feeds.push({wash:1,to:'N1',comp:{H2O:kg/2},left:kg/2,total:kg/2,rate:10,T:5});add(E.ML1.m,'H2O',kg/2);log('dev','N1: lavaggio con cake non lisciato: metà dell’acqua passa nelle crepe senza lavare')}
  else feeds.push({wash:1,to:'N1',comp:{H2O:kg},left:kg,total:kg,rate:10,T:5});F.wN1.push(kg);log('info',`N1: lavaggio con ${kg} kg di acqua a 5 °C`)},
 blow(on){E.N1.blow=on;log('info',`N1: soffiaggio con azoto ${on?'avviato':'fermato'}`)},
 door(on){E.N1.door=on;log('info',`N1: porta di scarico ${on?'aperta':'chiusa'}`)},
 vready(on){E.T1.vacReady=on;log('info',`T1: pompa per vuoto e condensatore ${on?'pronti (azoto di flussaggio, salamoia)':'fermi'}`)},
 vac(on,x){const t=E.T1;if(!on){t.vac=false;log('info','T1: vuoto fermato');return}const p=num(x);if(p==null||p<5||p>1000)return inv('T1: vuoto ammesso 5–1’000 mbar');if(!t.vacReady)return perm('T1: pompa per vuoto e condensatore non pronti');if(t.O2>5)return perm('T1 non inertizzato');if(t.valve)return perm('T1: valvola di scarico aperta');
  t.Pset=p;t.vac=true;t.n2=false;log('info',`T1: vuoto a ${p} mbar`)},
 tj(x){const v=num(x);if(v==null||v<5||v>90)return inv('T1: Tj ammessa 5–90 °C');E.T1.TjSet=v;log('info',`T1: Tj ${v} °C`)},
 screw(on){E.T1.screw=on;log('info',`T1: vite ${on?'avviata':'fermata'}`)},
 brk(){const t=E.T1;t.vac=false;t.n2=true;log('info','T1: rottura del vuoto con azoto')},
 drums(){const s=E.S1,kg=tot(s.m);if(kg<1)return perm('S1: nessun prodotto');if(tot(E.T1.m)>0.5)return perm('T1 non ancora vuoto');const n=Math.ceil(kg/25),d=[];let r=kg;for(let i=0;i<n;i++){const x=Math.min(25,r);d.push(x);r-=x}F.drums=d;log('info',`S1: ${n} fusti pesati ed etichettati (quarantena)`)},
 qc(){if(!F.drums)return perm('pesare ed etichettare prima i fusti');F.qc=quality(E.S1.m);log('info','S1: campione QC prelevato e analizzato')}
};
function quality(m){const A=m.APAP||0,M=tot(m),dry=M-(m.H2O||0)-(m.AcOH||0);return {kg:M,assay:dry>0?A/dry*100:0,pap:A>0?(m.pAP||0)/A*1e6:0,diac:A>0?(m.diac||0)/A*100:0,lod:M>0?((m.H2O||0)+(m.AcOH||0))/M*100:0,ash:dry>0?((m.dit||0)+(m.carb||0)+(m.cat||0))/dry*100:0,col:A>0?(m.col||0)/A*1e4:0,pnp:A>0?(m.pNP||0)/A*100:0}}
const QSPEC=q=>[['Aspetto',q.col<1.5?'Polvere cristallina bianca':q.col<4?'Polvere bianco sporco':'Polvere colorata','Polvere cristallina bianca',q.col<1.5],
 ['Titolo (sostanza secca)',q.assay.toFixed(1).replace('.',',')+' %','99,0–101,0 %',q.assay>=99&&q.assay<=101],['4-Amminofenolo',Math.round(q.pap)+' ppm','≤ 50 ppm',q.pap<=50],
 ['4-Nitrofenolo (materia prima di questa via)',q.pnp.toFixed(3).replace('.',',')+' %','≤ 0,05 %',q.pnp<=0.05],['Impurezza diacetilata',q.diac.toFixed(2).replace('.',',')+' %','≤ 0,05 %',q.diac<=0.05],['Impurezze totali (somma di quelle del modello)',(q.pap/1e4+q.pnp+q.diac).toFixed(3).replace('.',',')+' %','≤ 0,2 %',q.pap/1e4+q.pnp+q.diac<=0.2],['Perdita all’essiccamento',q.lod.toFixed(2).replace('.',',')+' %','≤ 0,5 %',q.lod<=0.5],['Ceneri e residui inorganici',q.ash.toFixed(2).replace('.',',')+' %','≤ 0,1 %',q.ash<=0.1]];

/* ================= BATCH RECORD ================= */
const PH=[
 {id:'A',n:'Preparazione e line clearance',chem:'Nessuna reazione: si verifica che impianto, documenti e servizi siano pronti.'},
 {id:'B',n:'Pesata',chem:'Si pesano le materie prime. Il p-nitrofenolo è un solido giallo; l’anidride acetica è un liquido corrosivo con odore pungente; il catalizzatore Pd/C si tiene sempre bagnato perché secco è piroforico.'},
 {id:'IDR',n:'Idrogenazione (HY1, F0)',chem:'Idrogenazione catalitica: sulla superficie del palladio il gruppo nitro (–NO₂) viene ridotto ad ammina (–NH₂) con 3 molecole di idrogeno; si formano 2 molecole d’acqua. La reazione libera circa 550 kJ/mol: la camicia raffredda. Il giallo del p-nitrofenolo sparisce man mano.',eq:'C₆H₅NO₃ + 3 H₂ → C₆H₇NO + 2 H₂O'},
 {id:'C',n:'Acetilazione (R1)',chem:'Acetilazione: l’azoto dell’ammina attacca il carbonio carbonilico dell’anidride acetica; si forma un intermedio tetraedrico, esce acetato e resta il legame ammidico –NH–CO–CH₃. Reagisce l’azoto e non l’ossigeno perché l’ammina è più nucleofila del fenolo. Raffreddando, il paracetamolo, poco solubile in acqua fredda, cristallizza.',eq:'C₆H₇NO + (CH₃CO)₂O → C₈H₉NO₂ + CH₃COOH'},
 {id:'D',n:'Separazione del grezzo (Z1)',chem:'Separazione solido-liquido: i cristalli di paracetamolo grezzo restano nel cesto; acqua, acido acetico e impurezze disciolte (p-amminofenolo residuo, prodotti colorati) vanno nelle acque madri.'},
 {id:'E',n:'Ridissoluzione e decolorazione (R2)',chem:'Ricristallizzazione: il grezzo si scioglie in acqua quasi bollente (solubilità circa 250 g/kg a 95 °C secondo il modello, valore estrapolato, contro circa 8 g/kg a 5 °C, valore misurato). Il sodio ditionito impedisce l’ossidazione; il carbone attivo adsorbe i prodotti colorati.'},
 {id:'F',n:'Filtrazione a caldo (R2 → F1 → R3)',chem:'Il carbone, con i colorati adsorbiti, resta nelle cartucce. La soluzione deve restare sopra 90 °C, altrimenti il paracetamolo cristallizza nel filtro.'},
 {id:'G',n:'Cristallizzazione finale (R3)',chem:'Cristallizzazione: la solubilità del paracetamolo scende da circa 200 g/kg a 90 °C (valore estrapolato dal modello) a circa 8 g/kg a 5 °C. Il seme guida la crescita di cristalli grandi e filtrabili; il p-amminofenolo resta in soluzione.'},
 {id:'H',n:'Filtrazione e lavaggio (N1)',chem:'L’acqua fredda sposta dal cake le acque madri, che contengono il p-amminofenolo residuo e l’acido acetico. Un cake con crepe si lava male.'},
 {id:'I',n:'Essiccamento (T1)',chem:'Sotto vuoto l’acqua bolle a bassa temperatura. Finché c’è acqua la T prodotto resta bassa (evaporazione); quando sale verso la T camicia il prodotto è quasi secco.'},
 {id:'J',n:'Setacciatura, confezionamento e chiusura',chem:'Prodotto finale: paracetamolo cristallino, C₈H₉NO₂, 151,16 g/mol.'}];
const pnpPct=()=>{const a=E.HY1.m.pNP||0,b=E.HY1.m.pAP||0;return a+b>0?a/(a+b)*100:100};
const papPct=()=>{const a=E.R1.m.pAP||0,b=E.R1.m.APAP||0;return a+b>0?a/(a+b)*100:100};
const solA=v=>v.nuc?Math.max(0,(v.m.APAP||0)-lerpT(S_APAP,v.Ti)*solvOf(v.m)/1000):0;
const wOK=(k,t,tol)=>W[k]&&Math.abs(W[k].kg-t)<=tol;
const ST=[
 {id:'A1',ph:'A',eq:'WB1',op:'Controllare batch record, numero di lotto e versione delle istruzioni',par:'Documenti in vigore',ver:1,chk:['Batch record del lotto SIM-0001 completo','Istruzioni di lavoro nella versione in vigore','Numero di lotto uguale all’ordine di produzione']},
 {id:'A2',ph:'A',eq:'R1',op:'Line clearance di HY1, F0, R1, Z1, R2, F1, R3, N1, T1, S1',par:'Nessun residuo, materiale o documento del lotto precedente',ver:1,chk:['Nessun materiale o etichetta del lotto precedente','Etichette di stato “pulito” valide e non scadute','Area sgombra e pulita']},
 {id:'A3',ph:'A',eq:'WB1',op:'Controllare lo stato di taratura degli strumenti',par:'Etichette di taratura valide',chk:['Bilance WB1 e celle di carico D1','Sonde di temperatura dei reattori','Analizzatori di O₂ e di H₂','Manometri e trasmettitori di pressione']},
 {id:'A4',ph:'A',eq:'HY1',op:'Controllare i servizi',par:'Disponibili e nei limiti',chk:['Azoto','Idrogeno (linea dal pacco bombole)','Acqua purificata','Fluido termico e salamoia','Vuoto']},
 {id:'A5',ph:'A',eq:'HY1',op:'Controllare i dispositivi di sicurezza',par:'Tutti in servizio',ver:1,chk:['Dischi di rottura e valvole di sicurezza in servizio','Rilevatori di idrogeno della zona HY1 attivi','Messa a terra di HY1 e F0 collegata','Thermosiphon degli agitatori: livello e pressione ok']},
 {id:'B1',ph:'B',eq:'WB1',op:'Controllare stato, lotto e scadenza delle materie prime',par:'Solo lotti “rilasciato”',ver:1,chk:['Etichette, lotti e scadenze controllati','Nessun materiale in quarantena verrà usato']},
 {id:'B2',ph:'B',eq:'WB1',op:'Avviare l’aspirazione della cabina di pesata',par:'Flusso ok',req:[['Aspirazione accesa',()=>E.WB1.hood]],hint:'HMI WB1: accendi l’aspirazione.'},
 {id:'B3',ph:'B',eq:'WB1',op:'Pesare 63,7 kg di p-nitrofenolo in sacchi con valvola split',par:'63,7 ± 0,3 kg · lotto rilasciato',ver:1,req:[['Pesata in tolleranza',()=>wOK('pNP',63.7,0.3)]],hint:'HMI WB1: scegli il lotto rilasciato, scrivi 63,7 e premi Pesa.'},
 {id:'B4',ph:'B',eq:'WB1',op:'Pesare catalizzatore, carbone attivo, sodio ditionito e seme',par:'Pd/C 1,30 ± 0,03 kg · carbone 2,50 ± 0,05 kg · ditionito 0,25 ± 0,01 kg · seme 0,25 ± 0,01 kg',ver:1,req:[['Catalizzatore',()=>wOK('cat',1.3,0.03)],['Carbone attivo',()=>wOK('carb',2.5,0.05)],['Sodio ditionito',()=>wOK('dit',0.25,0.01)],['Seme',()=>wOK('seed',0.25,0.01)]],chk:['Catalizzatore tenuto bagnato in contenitore chiuso']},
 {id:'B5',ph:'B',eq:'WB1',op:'Trasferire l’anidride acetica dal fusto al serbatoio D1, con fusto e linea messi a terra',par:'51,5 ± 0,3 kg sulle celle di carico di D1',ver:1,req:[['D1 caricato in tolleranza',()=>wOK('Ac2O',51.5,0.3)]],chk:['Fusto e linea messi a terra'],hint:'HMI WB1, riga Anidride acetica: attenzione al lotto.'},
 {id:'B6',ph:'B',eq:'WB1',op:'Etichettare ogni contenitore pesato',par:'Materiale, lotto, peso, lotto di destinazione',chk:['Tutti i contenitori etichettati']},
 {id:'IDR1',ph:'IDR',eq:'HY1',op:'Inertizzare HY1 con 3 cicli di vuoto e azoto',par:'O₂ ≤ 1 % (idrogenazione)',req:[['O₂ ≤ 1 %',()=>E.HY1.O2<=1]],hint:'HMI HY1: Inertizza.'},
 {id:'IDR2',ph:'IDR',eq:'HY1',op:'Caricare 450 kg di acqua purificata e avviare l’agitatore',par:'450 ± 5 kg · 100 rpm',req:[['Acqua 445–455 kg',()=>inR(E.HY1.m.H2O||0,445,460)],['Agitatore ≥ 80 rpm',()=>E.HY1.agit&&E.HY1.rpm>=80]]},
 {id:'IDR3',ph:'IDR',eq:'HY1',op:'Caricare il p-nitrofenolo da CS1 sotto azoto',par:'Tutto il pesato; sospensione gialla',ver:1,req:[['p-Nitrofenolo caricato',()=>CHD.pNP>0]]},
 {id:'IDR4',ph:'IDR',eq:'HY1',op:'Caricare il catalizzatore Pd/C come slurry in acqua',par:'Mai secco (piroforico) · sotto azoto',ver:1,req:[['Catalizzatore caricato',()=>CHD.cat>0]],chk:['Contenitore del catalizzatore risciacquato nel reattore']},
 {id:'IDR5',ph:'IDR',eq:'HY1',op:'Prova di tenuta con azoto a 6 barg',par:'Calo ≤ 0,1 bar in 15 min',req:[['Prova di tenuta superata',()=>!!F.leak]],hint:'HMI HY1: Prova di tenuta.'},
 {id:'IDR6',ph:'IDR',eq:'HY1',op:'Sfiatare a 0,2 barg e scaldare a 70 °C',par:'P ≤ 0,3 barg · Ti ≥ 68 °C',req:[['P ≤ 0,3 barg',()=>E.HY1.P<=0.3],['Ti ≥ 68 °C',()=>E.HY1.Ti>=68]],hint:'HMI HY1: Sfiata, poi Ti setpoint 70 °C.'},
 {id:'IDR7',ph:'IDR',eq:'HY1',op:'Idrogenare: agitatore a 250 rpm, idrogeno a 5 barg, Ti setpoint 83 °C',par:'Ti 70–90 °C (il calore di reazione porta Ti sopra il setpoint) · interblocco H₂ a 95 °C · consumo teorico circa 30,8 Nm³',req:[['Idrogeno aperto',()=>E.HY1.h2On],['Agitatore ≥ 230 rpm',()=>E.HY1.rpm>=230],['p-Nitrofenolo residuo ≤ 0,5 %',()=>pnpPct()<=0.5]],hint:'HMI HY1: rpm 250, Ti setpoint 83 °C, H₂ 5 barg → Apri H₂. All’inizio la reazione scalda da sola: osserva TIC-1001 e l’uscita OP della camicia. Il consumo di idrogeno rallenta verso la fine.'},
 {id:'IDR8',ph:'IDR',eq:'HY1',op:'Post-reazione sotto idrogeno',par:'30 min a 78–92 °C',hold:{min:30,lbl:'Ti 78–92 °C con H₂ aperto',c:()=>E.HY1.h2On&&inR(E.HY1.Ti,78,92)}},
 {id:'IDR9',ph:'IDR',eq:'HY1',op:'IPC 1: campione chiuso per HPLC',par:'p-Nitrofenolo ≤ 0,1 % area',ipc:{n:'HPLC p-nitrofenolo',d:20,f:()=>{const v=pnpPct();return {v,txt:`p-nitrofenolo ${v.toFixed(2).replace('.',',')} % area`,ok:v<=0.1}}}},
 {id:'IDR10',ph:'IDR',eq:'HY1',op:'Chiudere l’idrogeno, sfiatare e bonificare con 3 cicli di azoto',par:'H₂ nello spazio di testa ≤ 1 % · P ≤ 0,3 barg',req:[['Idrogeno chiuso',()=>!E.HY1.h2On],['H₂ ≤ 1 %',()=>E.HY1.H2<=1],['P ≤ 0,3 barg',()=>E.HY1.P<=0.3]],hint:'HMI HY1: Chiudi H₂, poi Bonifica H₂.'},
 {id:'IDR11',ph:'IDR',eq:'F0',op:'Preparare la filtrazione: F0 preriscaldato, R1 inertizzato con camicia a 90 °C, HY1 a 90 °C',par:'F0 ≥ 85 °C · R1 O₂ ≤ 5 % · Ti HY1 ≥ 85 °C (il p-amminofenolo deve restare disciolto)',req:[['F0 ≥ 85 °C',()=>E.F0.T>=85],['R1 O₂ ≤ 5 %',()=>E.R1.O2<=5],['R1 setpoint ≥ 80 °C',()=>E.R1.TiSet!=null&&E.R1.TiSet>=80],['HY1 Ti ≥ 85 °C',()=>E.HY1.Ti>=85]]},
 {id:'IDR12',ph:'IDR',eq:'HY1',op:'Trasferire HY1 → F0 → R1 con azoto a 1 barg',par:'Ti ≥ 85 °C durante il trasferimento · Δp F0 ≤ 1,5 bar · filtrato limpido',ver:1,req:[['HY1 vuoto, valvola chiusa',()=>tot(E.HY1.m)<=1&&!E.HY1.valve],['p-Amminofenolo in R1 ≥ 45 kg',()=>(E.R1.m.pAP||0)>=45]],hint:'HMI HY1: azoto 1 barg, poi Apri valvola di fondo.'},
 {id:'IDR13',ph:'IDR',eq:'HY1',op:'Risciacquare HY1 e F0 verso R1 con 30 kg di acqua calda',par:'30 kg a 90 °C · catalizzatore resta bagnato sotto azoto in F0',req:[['Risciacquo caricato',()=>CHD.rHY1>0],['HY1 vuoto',()=>tot(E.HY1.m)<=2&&CHD.rHY1>0]]},
 {id:'C1',ph:'C',eq:'R1',op:'Agitatore a 110 rpm e Ti a 55 °C',par:'Ti 53–57 °C',req:[['Agitatore ≥ 100 rpm',()=>E.R1.agit&&E.R1.rpm>=100],['Ti 53–57 °C',()=>inR(E.R1.Ti,53,57)]]},
 {id:'C2',ph:'C',eq:'R1',op:'Dosare l’anidride acetica da D1 in circa 60 min',par:'circa 0,85 kg/min · Ti 50–65 °C · interblocco a 70 °C',req:[['D1 vuoto',()=>(E.D1.m.Ac2O||0)<=0.3&&!!W.Ac2O]],hint:'HMI R1, Dosaggio: 0,85 kg/min → Avvia.'},
 {id:'C3',ph:'C',eq:'R1',op:'Scaldare a 85 °C e mantenere 30 min',par:'Ti 82–88 °C',hold:{min:30,lbl:'Ti 82–88 °C',c:()=>inR(E.R1.Ti,82,88)}},
 {id:'C4',ph:'C',eq:'R1',op:'IPC 2: campione chiuso per HPLC',par:'p-Amminofenolo residuo ≤ 0,5 % area',ipc:{n:'HPLC p-amminofenolo',d:20,f:()=>{const v=papPct();return {v,txt:`p-amminofenolo ${v.toFixed(2).replace('.',',')} % area`,ok:v<=0.5}}}},
 {id:'C5',ph:'C',eq:'R1',op:'Raffreddare a 5 °C in circa 3 h e mantenere 1 h',par:'Rampa circa 27 K/h · Ti ≤ 7 °C per 60 min',hold:{min:60,lbl:'Ti ≤ 7 °C',c:()=>E.R1.Ti<=7}},
 {id:'D1',ph:'D',eq:'Z1',op:'Preparare e inertizzare Z1',par:'O₂ ≤ 5 % in continuo',req:[['O₂ ≤ 5 %',()=>E.Z1.O2<=5]],chk:['Tela integra e ben fissata','Coperchio chiuso, interblocco attivo','Valvola del filtrato verso ML1']},
 {id:'D2',ph:'D',eq:'Z1',op:'Portare Z1 alla velocità di carico',par:'400 rpm',req:[['350–450 rpm',()=>inR(E.Z1.rpm,350,450)]]},
 {id:'D3',ph:'D',eq:'R1',op:'Scaricare R1 in Z1 per gravità',par:'Vibrazioni sotto l’allarme · velocità di carico',req:[['R1 vuoto, valvola chiusa',()=>tot(E.R1.m)<=1&&!E.R1.valve]],hint:'HMI R1: Apri valvola di fondo (Z1 deve girare a 300–500 rpm).'},
 {id:'D4',ph:'D',eq:'Z1',op:'Centrifugare',par:'1’000 rpm per 10 min · filtrato limpido verso ML1',hold:{min:10,lbl:'≥ 950 rpm',c:()=>E.Z1.rpm>=950}},
 {id:'D5',ph:'D',eq:'Z1',op:'Lavare con 2 × 40 kg di acqua a 5 °C',par:'2 lavaggi da 40 kg',req:[['2 lavaggi da circa 40 kg',()=>F.wZ1.filter(x=>inR(x,38,42)).length>=2]]},
 {id:'D6',ph:'D',eq:'Z1',op:'Asciugare per rotazione',par:'1’200 rpm per 15 min',hold:{min:15,lbl:'≥ 1’150 rpm',c:()=>E.Z1.rpm>=1150}},
 {id:'D7',ph:'D',eq:'Z1',op:'Scaricare il grezzo con il raschiatore in sacchi e pesare',par:'≤ 80 rpm · cake umido circa 65–75 kg',ver:1,req:[['Grezzo scaricato',()=>F.crudeKg>0]]},
 {id:'D8',ph:'D',eq:'Z1',op:'IPC 3: LOD del grezzo',par:'Valore registrato per la resa',ipc:{n:'LOD grezzo',d:15,f:()=>{const c=F.crude||{};const M=tot(c)||1,v=((c.H2O||0)+(c.AcOH||0))/M*100;return {v,txt:`LOD ${v.toFixed(1).replace('.',',')} %`,ok:true}}}},
 {id:'E1',ph:'E',eq:'R2',op:'Inertizzare R2',par:'O₂ ≤ 5 %',req:[['O₂ ≤ 5 %',()=>E.R2.O2<=5]]},
 {id:'E2',ph:'E',eq:'R2',op:'Caricare 340 kg di acqua purificata e avviare l’agitatore',par:'340 ± 5 kg · 70 rpm',req:[['Acqua 335–345 kg',()=>inR(CHD.wR2||0,335,345)],['Agitatore ≥ 60 rpm',()=>E.R2.agit&&E.R2.rpm>=60]]},
 {id:'E3',ph:'E',eq:'R2',op:'Caricare il sodio ditionito sotto azoto',par:'Contenitore asciutto',ver:1,req:[['Ditionito caricato',()=>CHD.dit>0]]},
 {id:'E4',ph:'E',eq:'R2',op:'Caricare il grezzo umido da CS2',par:'Tutti i sacchi del lotto',ver:1,req:[['Grezzo caricato',()=>CHD.crude>0]]},
 {id:'E5',ph:'E',eq:'R2',op:'Scaldare a 95–98 °C fino a soluzione limpida',par:'Nessun solido al vetro spia per 10 min',hold:{min:10,lbl:'Ti 94–99 °C e nessun solido',c:()=>inR(E.R2.Ti,94,99)&&solA(E.R2)<0.3}},
 {id:'E6',ph:'E',eq:'R2',op:'Portare a 90 °C e caricare il carbone attivo a piccole porzioni',par:'Ti ≤ 92 °C al carico (schiuma)',ver:1,req:[['Carbone caricato',()=>CHD.carb>0]]},
 {id:'E7',ph:'E',eq:'R2',op:'Riscaldare a 95 °C e agitare 30 min',par:'Ti 93–97 °C',hold:{min:30,lbl:'Ti 93–97 °C',c:()=>inR(E.R2.Ti,93,97)}},
 {id:'F1',ph:'F',eq:'F1',op:'Preriscaldare F1; inertizzare R3 con camicia a 90 °C',par:'F1 ≥ 90 °C · R3 O₂ ≤ 5 %',req:[['F1 ≥ 90 °C',()=>E.F1.T>=90],['R3 O₂ ≤ 5 %',()=>E.R3.O2<=5],['R3 setpoint ≥ 88 °C',()=>E.R3.TiSet!=null&&E.R3.TiSet>=88]]},
 {id:'F2',ph:'F',eq:'F1',op:'Controllare cartucce e percorso R2 → F1 → R3',par:'Cartucce integre, valvole come da schema',ver:1,chk:['Cartucce integre e montate','Percorso R2 → F1 → R3 aperto, altre derivazioni chiuse']},
 {id:'F3',ph:'F',eq:'R2',op:'Trasferire con azoto a 0,5–1 barg',par:'Ti R2 ≥ 92 °C · Δp F1 ≤ 1,5 bar · filtrato limpido senza particelle nere',req:[['R2 vuoto, valvola chiusa',()=>tot(E.R2.m)<=1&&!E.R2.valve]],hint:'HMI R2: azoto 1 barg, poi Apri valvola di fondo.'},
 {id:'F4',ph:'F',eq:'R2',op:'Risciacquare R2 e F1 verso R3 con 50 kg di acqua a 95 °C',par:'50 kg',req:[['Risciacquo caricato',()=>CHD.rR2>0],['R2 vuoto',()=>tot(E.R2.m)<=2&&CHD.rR2>0]]},
 {id:'G1',ph:'G',eq:'R3',op:'Controllare la soluzione in R3',par:'Ti ≥ 88 °C, limpida e incolore, agitatore 60 rpm',req:[['Ti ≥ 88 °C',()=>E.R3.Ti>=88],['Nessun solido',()=>solA(E.R3)<0.3],['Agitatore ≥ 50 rpm',()=>E.R3.agit&&E.R3.rpm>=50]]},
 {id:'G2',ph:'G',eq:'R3',op:'Raffreddare a 80 °C e aggiungere il seme',par:'Ti 78–82 °C al momento della semina · opalescenza',ver:1,req:[['Seme aggiunto e cristalli presenti',()=>CHD.seed>0&&E.R3.nuc]]},
 {id:'G3',ph:'G',eq:'R3',op:'Raffreddare da 80 a 20 °C con rampa',par:'10 ± 2 K/h (circa 6 h)',req:[['Ti ≤ 22 °C',()=>E.R3.Ti<=22]],hint:'HMI R3: Ti 20 °C, rampa 10 K/h.'},
 {id:'G4',ph:'G',eq:'R3',op:'Raffreddare a 5 °C e mantenere 2 h',par:'Ti ≤ 7 °C per 120 min',hold:{min:120,lbl:'Ti ≤ 7 °C',c:()=>E.R3.Ti<=7}},
 {id:'H1',ph:'H',eq:'N1',op:'Preparare N1: inertizzare, agitatore in alto',par:'O₂ ≤ 5 % · fondo filtrante integro',req:[['O₂ ≤ 5 %',()=>E.N1.O2<=5],['Agitatore in alto',()=>E.N1.pos==='alto']],chk:['Fondo filtrante integro','Guarnizione della porta di scarico ok']},
 {id:'H2',ph:'H',eq:'R3',op:'Scaricare R3 in N1 per gravità',par:'Livello in N1 sotto il massimo',req:[['R3 vuoto, valvola chiusa',()=>tot(E.R3.m)<=1&&!E.R3.valve]]},
 {id:'H3',ph:'H',eq:'N1',op:'Filtrare con azoto a 1,5 barg',par:'Δp e tempo registrati · filtrato limpido verso ML1',req:[['Pressione ≥ 1 barg',()=>E.N1.P>=1],['Liquido sopra il cake drenato',()=>{const s=sumO(solidsOf(E.N1.m,E.N1.T));return s>10&&tot(E.N1.m)-s<=s*(E.N1.fines?0.5:0.38)}]],hint:'HMI N1: azoto 1,5 barg e apri la valvola del filtrato.'},
 {id:'H4',ph:'H',eq:'N1',op:'Lisciare il cake con l’agitatore',par:'Discesa lenta, in rotazione',req:[['Cake lisciato',()=>F.smooth]],hint:'HMI N1: rotazione on, posizione “liscia” per 5 min.'},
 {id:'H5',ph:'H',eq:'N1',op:'Lavare con 2 × 60 kg di acqua a 5 °C',par:'2 lavaggi da 60 kg',req:[['2 lavaggi da circa 60 kg',()=>F.wN1.filter(x=>inR(x,57,63)).length>=2]]},
 {id:'H6',ph:'H',eq:'N1',op:'Soffiare azoto per 30 min',par:'Valvola filtrato aperta, P ≥ 1 barg',hold:{min:30,lbl:'Soffiaggio attivo',c:()=>E.N1.blow&&E.N1.fv&&E.N1.P>=0.8}},
 {id:'H7',ph:'H',eq:'N1',op:'Scaricare il cake umido in T1 per gravità',par:'T1 inertizzato · agitatore in basso in rotazione',ver:1,req:[['T1 inertizzato',()=>E.T1.O2<=5],['N1 vuota',()=>tot(E.N1.m)<=1&&tot(E.T1.m)>10]],hint:'Inertizza prima T1, poi HMI N1: posizione basso, porta aperta.'},
 {id:'I1',ph:'I',eq:'T1',op:'Chiudere T1 e verificare l’inertizzazione',par:'O₂ ≤ 5 %',req:[['O₂ ≤ 5 %',()=>E.T1.O2<=5]]},
 {id:'I2',ph:'I',eq:'T1',op:'Avviare la vite e il vuoto gradualmente',par:'100 mbar · condensatore freddo',req:[['Vite in funzione',()=>E.T1.screw],['P ≤ 110 mbar',()=>E.T1.P<=110]],hint:'HMI T1: Pompa e condensatore pronti, vite on, vuoto 100 mbar.'},
 {id:'I3',ph:'I',eq:'T1',op:'Scaldare la camicia a 55 °C',par:'T prodotto ≤ 55 °C',req:[['Tj setpoint 55 °C',()=>inR(E.T1.TjSet,53,57)]]},
 {id:'I4',ph:'I',eq:'T1',op:'Essiccare fino a condensato fermo',par:'Vuoto ≤ 20 mbar · T prodotto vicina a Tj',req:[['P ≤ 20 mbar',()=>E.T1.P<=20],['T prodotto ≥ Tj − 8 °C',()=>E.T1.Tp>=E.T1.Tj-8&&E.T1.Tj>40]]},
 {id:'I5',ph:'I',eq:'T1',op:'IPC 4: LOD',par:'≤ 0,5 %',ipc:{n:'LOD',d:15,f:()=>{const q=quality(E.T1.m);return {v:q.lod,txt:`LOD ${q.lod.toFixed(2).replace('.',',')} %`,ok:q.lod<=0.5}}}},
 {id:'I6',ph:'I',eq:'T1',op:'Raffreddare e rompere il vuoto con azoto',par:'T prodotto ≤ 30 °C · P atmosferica',req:[['T prodotto ≤ 30 °C',()=>E.T1.Tp<=30],['Vuoto rotto con azoto',()=>E.T1.P>=1000]]},
 {id:'J1',ph:'J',eq:'T1',op:'Scaricare T1 attraverso il setaccio S1 nei fusti',par:'Setaccio integro · fusti messi a terra',req:[['T1 vuoto',()=>tot(E.T1.m)<=0.5&&tot(E.S1.m)>10]],chk:['Setaccio integro prima e dopo']},
 {id:'J2',ph:'J',eq:'S1',op:'Pesare ed etichettare ogni fusto',par:'Prodotto, lotto, peso netto, data, stato “quarantena”',ver:1,req:[['Fusti etichettati',()=>!!F.drums]],chk:['Etichette riconciliate: stampate = applicate + annullate']},
 {id:'J3',ph:'J',eq:'S1',op:'Prelevare il campione QC',par:'Secondo il piano di campionamento',req:[['Campione analizzato',()=>!!F.qc]]},
 {id:'J4',ph:'J',eq:'S1',op:'Calcolare la resa',par:'Tra 70 e 88 % del teorico (69,2 kg)',ver:1,chk:['Resa calcolata e confrontata con il range']},
 {id:'J5',ph:'J',eq:'S1',op:'Mettere l’equipment in stato “da pulire”',par:'Etichette di stato aggiornate',chk:['Etichette “da pulire” su tutto l’equipment','Catalizzatore esausto in F0 consegnato bagnato al recupero']},
 {id:'J6',ph:'J',eq:'S1',op:'Chiudere il batch record e consegnarlo a QA',par:'Batch record completo',ver:1,chk:['Tutte le righe firmate','Deviazioni descritte','Logbook degli apparecchi aggiornato: uso, lotto, data, firma']}];
ST.forEach(s=>{s.done=false;s.op1=false;s.ck=(s.chk||[]).map(()=>false);s.ht=0;s.ipcS=null});
function reqOK(s){return (s.req||[]).every(r=>r[1]())}
function stepReady(s){return reqOK(s)&&s.ck.every(Boolean)&&(!s.hold||s.ht>=s.hold.min)&&(!s.ipc||(s.ipcS&&s.ipcS.res&&s.ipcS.res.ok))&&(typeof fieldBlock!=='function'||!fieldBlock(s))}
/* ---- avanzamento rapido: solo se la riga aspetta davvero il tempo di processo ----
   FFWPROC: per riga, quali requisiti si avverano da soli con il tempo (atmosfera, temperatura, vuoto, filtrazione).
   Gli altri requisiti (agitatore, valvole, cariche, pesate) richiedono un gesto del giocatore. */
const FFWPROC={IDR1:[0],IDR6:[0,1],IDR7:[2],IDR10:[1,2],IDR11:[0,1,3],C1:[1],D1:[0],D2:[0],E1:[0],F1:[0,1],G1:[0,1],G3:[0],H1:[0],H3:[1],H7:[0],I1:[0],I2:[1],I4:[0,1],I6:[0]};
const FFWHOLD={IDR8:1,C3:1,C5:1,D4:1,D6:1,E5:1,E7:1,G4:1};
function ffwSig(s){const e=E[s.eq];let g=Math.round(s.ht*100)+'|'+(s.ipcS&&!s.ipcS.res?Math.round(s.ipcS.left):'');if(e)for(const k in e){const v=e[k];if(typeof v==='number')g+='|'+Math.round(v*1000)}if(e&&e.m)g+='|'+Math.round(tot(e.m)*100);return g}
function ffwWait(s){if(!s||s.done||SIM.ended)return false;if(typeof fieldBlock==='function'&&fieldBlock(s))return false;
 if(s.ipc){if(!s.ipcS)return false;if(!s.ipcS.res)return true;if(!s.ipcS.res.ok)return false}
 const need=[];(s.req||[]).forEach((r,i)=>{if(!r[1]())need.push(i)});const holdOpen=!!s.hold&&s.ht<s.hold.min;
 if(!need.length&&!holdOpen)return false;
 if(need.some(i=>!(FFWPROC[s.id]||[]).includes(i)))return false;
 if(holdOpen&&!need.length&&!s.hold.c()&&!FFWHOLD[s.id])return false;
 return SIM.t-(s._sgT==null?-1e9:s._sgT)<5}
/* avanza al massimo max minuti simulati, fermandosi appena serve un gesto, scatta un allarme o la riga è pronta */
function ffwRun(s,max){let n=0;while(n<max&&SIM.ffw&&ffwWait(s)){advance(1);n++}if(!ffwWait(s))SIM.ffw=false;return n}
function stepsTick(dt){const s=ST[SIM.stepI];if(!s||SIM.ended)return;{const g=ffwSig(s);if(g!==s._sg){s._sg=g;s._sgT=SIM.t}}if(typeof fieldChecks==='function')fieldChecks(s);{const e=E[s.eq];if(e&&e.type==='reac'&&tot(e.m)>1){const r=F.rng[s.id]||(F.rng[s.id]={a:e.Ti,b:e.Ti});r.a=Math.min(r.a,e.Ti);r.b=Math.max(r.b,e.Ti)}}if(s.hold&&s.hold.c()&&reqOK(s))s.ht=Math.min(s.hold.min,s.ht+dt);
 if(s.ipc&&s.ipcS&&!s.ipcS.res){s.ipcS.left-=dt;if(s.ipcS.left<=0){s.ipcS.res=s.ipcS.snap;log(s.ipcS.res.ok?'info':'warn',`${s.id} ${s.ipc.n}: ${s.ipcS.res.txt} → ${s.ipcS.res.ok?'conforme':'NON conforme'}`)}}}
function takeSample(){const s=ST[SIM.stepI];if(!s.ipc)return;if(s.ipcS&&!s.ipcS.res)return perm('campione già in laboratorio');s.ipcS={left:s.ipc.d,res:null,snap:s.ipc.f()};log('info',`${s.id}: campione prelevato (${s.ipc.n}), risultato tra ${s.ipc.d} min`)}
function sign(role){const s=ST[SIM.stepI];if(!s||!['op','ver'].includes(role))return inv('firma non valida');if(role==='ver'&&(!s.ver||!s.op1||String(s.opBy||F.sig.op).toUpperCase()===String(s.verBy||F.sig.ver).toUpperCase()))return perm('verifica indipendente richiesta');if(typeof fieldBlock==='function'){const fb=fieldBlock(s);if(fb)return perm(fb)}if(!stepReady(s))return perm('la riga non è completa');if(s.ent&&s.entV==null)return perm('registrare prima il valore richiesto nel batch record');if(role==='op'){s.op1=true;if(!s.ver)finishStep(s)}else if(s.op1)finishStep(s)}
function finishStep(s){if(typeof fieldSeal==='function')fieldSeal(s);s.done=true;F.signed[s.id]=SIM.t;recStep(s);log('ok',`${s.id} firmato`);if(s.id==='J4'){const y=F.qc?F.qc.kg/YTH*100:0;F.yield=y;if(y<70||y>88)log('dev',`Resa ${y.toFixed(1)} % fuori range: indagine da aprire`)}
 SIM.stepI++;if(ST[SIM.stepI])F.start[ST[SIM.stepI].id]=SIM.t;if(SIM.stepI>=ST.length){SIM.ended=true;log('ok','Lotto completato e consegnato a QA')}}
/* pulsanti da evidenziare in modalità guidata */
const HL={B2:['hood'],B3:['weigh:pNP'],B4:['weigh:cat','weigh:carb','weigh:dit','weigh:seed'],B5:['weigh:Ac2O'],IDR1:['inert:HY1'],IDR2:['charge:wHY1','agit:HY1'],IDR3:['charge:pNP'],IDR4:['charge:cat'],IDR5:['leak'],IDR6:['vent:HY1','tset:HY1'],
 IDR7:['rpm:HY1','tset:HY1','h2'],IDR10:['h2','purge'],IDR11:['fheat:F0','inert:R1','tset:R1','tset:HY1'],IDR12:['pset:HY1','valve:HY1'],IDR13:['charge:rHY1','pset:HY1','valve:HY1'],
 C1:['agit:R1','rpm:R1','tset:R1'],C2:['dose'],C3:['tset:R1'],C5:['tset:R1'],D1:['inert:Z1'],D2:['zrpm'],D3:['valve:R1'],D4:['zrpm'],D5:['zwash'],D6:['zrpm'],D7:['zrpm','peel'],
 E1:['inert:R2'],E2:['charge:wR2','agit:R2','rpm:R2'],E3:['charge:dit'],E4:['charge:crude'],E5:['tset:R2'],E6:['tset:R2','charge:carb'],E7:['tset:R2'],F1:['fheat:F1','inert:R3','tset:R3'],F3:['pset:R2','valve:R2'],F4:['charge:rR2','pset:R2','valve:R2'],
 G1:['agit:R3','rpm:R3'],G2:['tset:R3','charge:seed'],G3:['tset:R3'],G4:['tset:R3'],H1:['inert:N1','pos:alto'],H2:['valve:R3'],H3:['npset','fv'],H4:['rot','pos:liscia'],H5:['nwash'],H6:['blow'],H7:['inert:T1','pos:basso','door'],
 I1:['inert:T1'],I2:['vready','screw','vac'],I3:['tj'],I4:['vac'],I6:['tj','brk'],J1:['valve:T1'],J2:['drums'],J3:['qc']};

/* ---- registrazione nel batch record ---- */
const f1=(v,d=1)=>v==null||isNaN(v)?'–':Number(v).toFixed(d).replace('.',',');
const RNG=['IDR7','IDR12','C2','F3','G3'];const WREC={B3:['pNP'],B4:['cat','carb','dit','seed'],B5:['Ac2O']};
function recVals(s){const e=E[s.eq],v=[];
 if(WREC[s.id]){for(const k of WREC[s.id]){const w=W[k],m=MATS.find(x=>x.k===k);if(w)v.push([m?m.n:k,`${f1(w.kg,2)} kg · ${w.lot.split(' ·')[0]}`])}return v}
 if(!e||!(s.req||s.hold||s.ipc))return v;
 if(e.type==='reac'){const r=(s.hold||RNG.includes(s.id))?F.rng[s.id]:null;v.push(['Ti',r&&Math.abs(r.b-r.a)>0.5?`${f1(r.a)}–${f1(r.b)} °C`:`${f1(e.Ti)} °C`],['P',`${f1(e.P,2)} barg`],['O₂',`${f1(e.O2)} %`]);if(e.agit)v.push(['rpm',`${Math.round(e.rpm)}`]);v.push(['m',`${f1(tot(e.m),1)} kg`]);if(e.hydro&&e.h2Nm3>0)v.push(['H₂',`${f1(e.h2Nm3)} Nm³`])}
 else if(e.type==='cent')v.push(['rpm',`${Math.round(e.rpm)}`],['O₂',`${f1(e.O2)} %`]);
 else if(e.type==='nut')v.push(['P',`${f1(e.P,2)} barg`],['O₂',`${f1(e.O2)} %`]);
 else if(e.type==='dry')v.push(['P',`${Math.round(e.P)} mbar`],['Tp',`${f1(e.Tp)} °C`],['Tj',`${f1(e.Tj)} °C`]);
 else if(e.type==='filt')v.push(['T',`${f1(e.T)} °C`],['Δp',`${f1(e.dp,2)} bar`]);
 else if(e.type==='pack'){if(F.drums)v.push(['m',`${f1(tot(e.m),2)} kg`])}
 else if(e.type==='dose')v.push(['m',`${f1(tot(e.m),1)} kg`]);
 if(s.id==='D7'&&F.crudeKg)v.push(['m',`${f1(F.crudeKg,1)} kg`]);
 if(s.id==='J4'&&F.yield!=null)v.push(['Resa',`${f1(F.yield)} %`]);
 return v}
function recStep(s){const t0=F.start[s.id]??SIM.t;F.rec[s.id]={t0,t1:SIM.t,v:recVals(s),ipc:s.ipcS&&s.ipcS.res?s.ipcS.res.txt:null,ok:s.ipcS&&s.ipcS.res?s.ipcS.res.ok:null,ck:(s.chk||[]).length,na:s.na?JSON.parse(JSON.stringify(s.na)):null,ent:s.ent?(m=>({l:s.ent[0],u:s.ent[1],v:s.entV,m,tol:s.ent[3],ok:Math.abs(s.entV-m)<=s.ent[3]}))(s.ent[2]()):null,op:s.opBy||F.sig.op,ver:s.ver?(s.verBy||F.sig.ver):null,dev:F.devs.filter(d=>d.t>=t0-0.01&&d.t<=SIM.t+0.01).map(d=>F.devs.indexOf(d)+1)}}

/* valori da registrare a mano (letti dallo strumento) */
const ENT={IDR8:['Ti letta su TIC-1001 a fine post-reazione','°C',()=>E.HY1.Ti,1],C5:['Ti letta su TIC-1101 a fine mantenimento','°C',()=>E.R1.Ti,1],D7:['Peso del grezzo umido letto in bilancia','kg',()=>F.crudeKg,0.5],G2:['Ti letta su TIC-1301 alla firma','°C',()=>E.R3.Ti,1],J2:['Peso netto totale dei fusti','kg',()=>tot(E.S1.m),0.5],J4:['Resa calcolata: kg nei fusti / 69,2 kg teorici × 100','%',()=>F.qc?F.qc.kg/YTH*100:0,0.5]};
for(const id in ENT){const s=ST.find(x=>x.id===id);if(s)s.ent=ENT[id]}

/* revisione per eccezione. Una correzione GDP di un valore critico non cancella il rilievo: il valore originale fuori tolleranza resta contato e
   la correzione resta «in attesa di revisione» della seconda persona / QA (ALCOA: l'originale resta leggibile, la modifica è attribuibile) */
function rbe(){const orig=(id,r)=>{const c=F.corr[id];return c&&c.length?c[0].old:r.ent.v};
 const exc=Object.entries(F.rec).filter(([id,r])=>r.ent&&(!r.ent.ok||Math.abs(orig(id,r)-r.ent.m)>r.ent.tol));
 const pend=Object.keys(F.corr).filter(id=>F.corr[id].length&&F.rec[id]&&F.rec[id].ent);
 const na=Object.values(F.rec).reduce((n,r)=>n+(r.na?Object.keys(r.na).length:0),0);
 return {exc,pend,na,corr:Object.values(F.corr).reduce((n,a)=>n+a.length,0),com:Object.values(F.com).reduce((n,a)=>n+a.length,0),devs:F.devs.length,palm:LOG.filter(l=>l.type==='palm').length}}

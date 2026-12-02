/* ===== Sistema di controllo: tag ISA, allarmi ISA-18.2, fasi ISA-88 ===== */
const UC={WB1:'05',HY1:'10',R1:'11',R2:'12',R3:'13',D1:'15',F0:'16',F1:'17',Z1:'20',N1:'21',T1:'30',S1:'40',ML1:'50'};
const TAGK={Ti:['TIC','01'],Tj:['TI','02'],P:['PIC','03'],O2:['AI','04'],H2:['AI','05'],h2Nm3:['FQI','06'],h2Rate:['FI','06'],rpm:['SIC','07'],M:['WI','08'],sealL:['LI','09'],D1:['WI','08'],T:['TIC','01'],dp:['PDI','02'],vib:['VI','02'],solid:['WI','05'],liq:['LI','06'],ml:['LI','01'],Tp:['TI','05'],cond:['WI','06'],rate:['FI','07']};
function tagOf(e,k){const v=E[e]||{};let [p,n]=TAGK[k]||['XI','99'];let u=UC[e]||'99';if(k==='D1')u='15';if(k==='ml')u='50';
 if(v.type==='dry'&&k==='Tj')p='TIC';if(v.type==='cent'&&k==='rpm')n='01';if(v.type==='reac'&&k==='Tj')p='TI';return `${p}-${u}${n}`}
/* punti di allarme: apparecchio, variabile, tipo, limite, priorità (1 alta, 2 media, 3 bassa), descrizione, condizione, ritardo (min) */
const AP=[
 ['HY1','Ti','HH',95,1,'Temperatura idrogenatore molto alta'],['HY1','Ti','H',93,2,'Temperatura idrogenatore alta'],
 ['HY1','P','H',6.5,2,'Pressione idrogenatore alta'],['HY1','O2','H',1,1,'Ossigeno con idrogeno aperto',()=>E.HY1.h2On],
 ['R1','Ti','H',70,1,'Temperatura alta durante il dosaggio di anidride',()=>E.D1.dosing],['R1','Ti','HH',98,1,'Temperatura molto alta (limite glass-lined)'],
 ['R1','sealL','L',40,2,'Livello thermosiphon basso'],['R1','sealL','LL',25,1,'Livello thermosiphon molto basso'],
 ['R2','Ti','L',92,2,'Temperatura bassa durante la filtrazione a caldo',()=>E.R2.valve&&tot(E.R2.m)>50],
 ['R3','Ti','HH',98,1,'Temperatura molto alta (limite glass-lined)'],['R3','Ti','H',84,3,'Temperatura alta dopo la semina',()=>E.R3.seeded&&tot(E.R3.m)>100,10],
 ['F0','dp','H',1.5,2,'Δp filtro catalizzatore alta'],['F1','dp','H',1.5,2,'Δp filtro carbone alta'],
 ['Z1','O2','H',5,1,'Ossigeno alto con cesto in rotazione',()=>E.Z1.rpm>50],['Z1','vib','H',5,2,'Vibrazioni alte',()=>E.Z1.rpm>50],
 ['N1','O2','H',5,2,'Ossigeno alto in Nutsche',()=>tot(E.N1.m)>1],
 ['T1','Tp','H',55,2,'Temperatura prodotto alta'],['T1','P','H',()=>E.T1.Pset+60,2,'Vuoto non raggiunto',()=>E.T1.vac,20]
].map(([e,k,typ,lim,pri,d,cond,delay],i)=>({i,e,k,typ,lim,pri,d,cond,delay:delay??0.5,st:'N',acc:0,tOn:null}));
const almLim=a=>typeof a.lim==='function'?a.lim():a.lim;
function alarmTick(dt){for(const a of AP){const v=E[a.e][a.k],L=almLim(a),hi=a.typ[0]==='H',db=Math.max(0.3,Math.abs(L)*0.01);
  const on=(!a.cond||a.cond())&&(hi?v>L:v<L),off=!(!a.cond||a.cond())||(hi?v<L-db:v>L+db);
  if(on){a.acc+=dt;if(a.acc>=a.delay&&(a.st==='N'||a.st==='RTNUN')){if(a.st==='N'){a.tOn=SIM.t;LOG.unshift({t:SIM.t,type:'palm',msg:`${tagOf(a.e,a.k)} ${a.typ} · ${a.d}`});if(a.pri<3)SIM.ffw=false}a.st='UNACK'}}
  else if(off){a.acc=0;if(a.st==='UNACK')a.st='RTNUN';else if(a.st==='ACK')a.st='N'}}}
function ackP(i){const a=AP[i];if(a.st==='UNACK'){a.st='ACK';F.stats.ack.push(SIM.t-a.tOn)}else if(a.st==='RTNUN')a.st='N'}
const pActive=()=>AP.filter(a=>a.st!=='N');
const pUnack=()=>AP.filter(a=>a.st==='UNACK'||a.st==='RTNUN').length;
function tagAlm(e,k){let p=0;for(const a of AP)if(a.e===e&&a.k===k&&a.st!=='N'&&a.st!=='RTNUN')p=p?Math.min(p,a.pri):a.pri;return p}
/* fasi di apparecchio (ISA-88) */
const BK={inert:'INERTIZZAZIONE',leak:'PROVA_TENUTA',purge:'BONIFICA_H2',peel:'SCARICO_CESTO'};
function unitPhases(id){const v=E[id],L=[];if(!v)return L;
 if(v.busy)L.push({k:'busy',n:BK[v.busy.kind]||v.busy.kind.toUpperCase(),st:v.busy.held?'HELD':'RUNNING',pr:1-v.busy.left/(v.busy.dur||v.busy.left||1),hold:1});
 feeds.forEach((f,i)=>{if(f.to===id)L.push({k:'feed',i,n:'CARICO',sub:f.c?f.c.label:f.wash?'Lavaggio':'',st:f.held?'HELD':'RUNNING',pr:1-f.left/f.total,hold:1})});
 if(id==='R1'&&E.D1.dosing)L.push({k:'dose',n:'DOSAGGIO_AC2O',st:E.D1.held?'HELD':'RUNNING',pr:1-(E.D1.m.Ac2O||0)/51.5,hold:1});
 if(v.type==='reac'&&v.TiSet!=null&&v.tmode!=='MAN'&&v.ramp>0&&v.TiT!=null&&Math.abs(v.TiT-v.TiSet)>0.05)L.push({k:'ramp',n:'RAMPA_TEMPERATURA',sub:`${f1(v.TiT,1)} → ${v.TiSet} °C`,st:v.rampHeld?'HELD':'RUNNING',hold:1});
 if(v.hydro&&v.h2On)L.push({k:'h2',n:'IDROGENAZIONE',st:'RUNNING'});
 if(v.valve&&ROUTE[id])L.push({k:'valve',n:'TRASFERIMENTO',sub:ROUTE[id].lbl,st:'RUNNING'});
 return L}
function unitState(id){const L=unitPhases(id);return L.some(p=>p.st==='HELD')?'HELD':L.length?'RUNNING':'IDLE'}
function phaseCmd(id,k,i,cmd){const v=E[id];
 if(k==='busy'){if(cmd==='hold')v.busy.held=true;else if(cmd==='restart')v.busy.held=false;else{log('dev',`${id}: fase ${BK[v.busy.kind]} abortita dall’operatore`);v.busy=null}}
 else if(k==='feed'){const f=feeds[i];if(!f)return;if(cmd==='hold')f.held=true;else if(cmd==='restart')f.held=false;else{feeds.splice(i,1);if(f.c)CHD[f.c.id]=f.total-f.left;log('dev',`${id}: carico abortito, caricati ${f1(f.total-f.left,1)} di ${f1(f.total,1)} kg`)}}
 else if(k==='dose'){if(cmd==='hold')E.D1.held=true;else if(cmd==='restart')E.D1.held=false;else{E.D1.dosing=false;E.D1.held=false;log('info','R1: dosaggio abortito dall’operatore')}}
 else if(k==='ramp'){if(cmd==='hold')v.rampHeld=true;else if(cmd==='restart')v.rampHeld=false;else{v.TiSet=Math.round(v.TiT*10)/10;v.rampHeld=false;log('info',`${id}: rampa abortita, setpoint fermo a ${f1(v.TiSet,1)} °C`)}}
 else if(k==='h2'&&cmd==='abort')ACT.h2(false);else if(k==='valve'&&cmd==='abort')ACT.valve(id,false);
 if(cmd!=='abort')log('info',`${id}: fase ${cmd==='hold'?'in HOLD':'ripresa (RESTART)'}`)}

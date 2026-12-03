/* Test headless della logica di campo: un lotto intero fatto “a mano”
   (DPI, magazzino, pesata, messe a terra, valvole manuali, campioni al laboratorio, controlli sul posto),
   poi un lotto con anomalie per verificare deviazioni e ispettore.   node sim/test/field.js */
const fs=require('fs'),path=require('path'),D=path.join(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const stub=`const $=()=>({classList:{contains:()=>true}});let selEq='HY1',MODE='guided';const HINT={};function audit(u,a,r,d){F.audit.push({t:SIM.t,user:u,act:a,ref:r,det:d||''})}function contDescr(){return ''}`;
const code=rd('i18n.js')+rd('engine.js')+rd('steps.js')+rd('dcs.js')+stub+rd('guide.js')+rd('field.js')+rd('plant.js')+rd('events.js')+rd('inspector.js')+rd('manual.js')+
 `;module.exports={eqView,eqCheck,eqSign1,eqInspect,eqVerify,eqCommission,eqImpact,plantNext,plantInUse,plantOn,PLROUTE,REQ,`+`E,ACT,ST,SIM,F,W,CHD,FLD,DV,ISP,EVS,FAULT,LOG,MATS,LOTINFO,CH,MV,INSP,OBS,FTASK,MAN,DVM,ISPQ,advance,sign,stepReady,reqOK,quality,QSPEC,tot,feeds,
  fieldStart,fieldTasks,fieldBlock,fieldDoom,fieldDoomClose,judge,lotPick,weighDone,labelDone,deliver,chargeAt,csClose,mvSet,mvOpen,gndSet,obsSet,lookOf,smpTake,smpLabel,smpDeliver,tagSet,evSetup,ispPlan,ispTick,ispChecks,ispAnswer,dvOpen,dvSubmit,dvFromLog,callFor,fakeTicks,guideState,ppeHas,PPE,takeSample,lineOK,
  setOnLog:f=>{onLog=f}}`;
const tmp=path.join(require('os').tmpdir(),'pharmasim-field-'+process.pid+'.js');
function load(){fs.writeFileSync(tmp,code);delete require.cache[tmp];const S=require(tmp);fs.unlinkSync(tmp);return S}

function play(S,opt){const {E,ACT,ST,SIM,F,W,CHD,FLD,advance,sign,stepReady,reqOK}=S;const o=opt||{};let fail=0;
 const cur=()=>ST[SIM.stepI];S.PPE.forEach(p=>FLD.ppe[p.k]=true);
 const SOL={IDR3:1,IDR4:1,E3:1,E4:1};
 const AUTO={IDR1:()=>ACT.inert('HY1'),IDR2:()=>{ACT.charge('wHY1',450);advance(16);ACT.agit('HY1',true)},IDR5:()=>ACT.leak(),IDR6:()=>{ACT.vent('HY1');ACT.tset('HY1',70)},IDR7:()=>{ACT.rpm('HY1',250);ACT.tset('HY1',83);ACT.h2(true,5)},IDR10:()=>{ACT.h2(false);ACT.purge()},
  IDR11:()=>{ACT.fheat('F0',true);ACT.inert('R1');ACT.tset('R1',90);ACT.tset('HY1',90)},IDR12:()=>{ACT.pset('HY1',1);advance(3);ACT.valve('HY1',true)},IDR13:()=>{ACT.vent('HY1');advance(5);ACT.charge('rHY1');advance(3);ACT.pset('HY1',1);for(let i=0;i<10&&CHD.rHY1===undefined;i++)advance(1);advance(3);ACT.valve('HY1',true)},
  C1:()=>{ACT.agit('R1',true);ACT.rpm('R1',110);ACT.tset('R1',55)},C2:()=>ACT.dose(true,.85),C3:()=>ACT.tset('R1',85),C5:()=>ACT.tset('R1',5,27),D1:()=>ACT.inert('Z1'),D2:()=>ACT.zrpm(400),D3:()=>ACT.valve('R1',true),D4:()=>ACT.zrpm(1000),D5:()=>{ACT.zwash(40);advance(10);ACT.zwash(40)},D6:()=>ACT.zrpm(1200),D7:()=>{ACT.zrpm(60);advance(10);ACT.peel()},
  E1:()=>ACT.inert('R2'),E2:()=>{ACT.charge('wR2',340);advance(30);ACT.agit('R2',true);ACT.rpm('R2',70)},E5:()=>ACT.tset('R2',96),E6:()=>{ACT.tset('R2',90);advance(45)},E7:()=>ACT.tset('R2',95),
  F1:()=>{ACT.fheat('F1',true);ACT.inert('R3');ACT.tset('R3',92)},F3:()=>{ACT.pset('R2',1);advance(3);ACT.valve('R2',true)},F4:()=>{ACT.vent('R2');advance(5);ACT.charge('rR2');advance(4);ACT.pset('R2',1);advance(2);ACT.valve('R2',true)},
  G1:()=>{ACT.agit('R3',true);ACT.rpm('R3',60)},G2:()=>{ACT.tset('R3',80);advance(40)},G3:()=>ACT.tset('R3',20,10),G4:()=>ACT.tset('R3',5),H1:()=>ACT.inert('N1'),H2:()=>ACT.valve('R3',true),H3:()=>{ACT.npset(1.5);ACT.fv(true)},H4:()=>{ACT.rot(true);ACT.pos('liscia')},
  H5:()=>{ACT.pos('alto');ACT.nwash(60);advance(20);ACT.nwash(60)},H6:()=>ACT.blow(true),H7:()=>{ACT.blow(false);ACT.inert('T1');advance(11);ACT.pos('basso');ACT.door(true)},I2:()=>{ACT.screw(true);ACT.vac(true,100)},I3:()=>ACT.tj(55),I4:()=>ACT.vac(true,10),I6:()=>{ACT.tj(20);ACT.brk()},J1:()=>ACT.valve('T1',true)};
 const INS={Z1:'cloth:Z1',F1:'cart:F1',N1:'plate:N1'};
 function doTask(q,s){const h=q.hs||'',k=h.split(':')[0],a=h.slice(k.length+1);
  if(k==='ppe')return;if(h==='tab:doc')return S.judge('doc',o.judge?o.judge('doc'):'ok');
  if(k==='tag'){if(s.id==='J5'){['HY1','F0','R1','Z1','R2','F1','R3','N1','T1','S1'].forEach(id=>S.tagSet(id,'D'));return}
   /* A2 Ausrüstungsliste: an der Anlage alle Prüfpunkte, Visum, Zweitkontrolle (eigene oder für Kollegen), Inbetriebnahme */
   const me=S.F.sig.op,n=S.plantNext(a,me)||{},v=S.eqView(a);
   if(n.act==='prep'||n.act==='correct'){const fix=n.act==='correct'||v.records.some(r=>r.status==='superseded');
    for(const it of v.items)if(it.st==='open'){const jk=it.hs.startsWith('cal:')||it.hs.startsWith('saf:')?it.hs:null;
     /* nach einer abgelehnten Zweitkontrolle schaut die Person genau hin: was die Evidenz zeigt, wird so erfasst */
     const j=fix?(it.facts.some(f=>f[2])?'ko':'ok'):(o.judge&&jk?o.judge(jk):'ok');S.eqCheck(a,it.key,me,j)}
    for(const f of Object.keys(S.FLD.flags))if(f.startsWith('req:')){const rk=f.slice(4),R=S.REQ[rk.split('@')[0]];if(R&&!S.FLD.fix[rk])S.callFor(R.who,rk)}
    S.eqSign1(a,me)}
   else if(n.act==='sign')S.eqSign1(a,me);
   else if(n.act==='verify'){const r=v.record,D=[];for(const k2 of Object.keys(r.values)){const x=S.eqInspect(r.id,k2,me);if(x.ok&&x.observed.some(f=>f[2]))D.push({k:k2,note:'abweichend'})}S.eqVerify(r.id,me,D.length?'rejected':'confirmed',D)}
   else if(n.act==='commission')S.eqCommission(a,me);
   else if(n.act==='impact')S.eqImpact(a,me,0);return}
  if(k==='cal'||k==='saf'||k==='util'){const id=k==='util'?'util':h;return S.judge(id,o.judge?o.judge(id):'ok')}
  if(k==='insp'){const id=a==='S1'?(FLD.judged['sieve:pre']==null?'sieve:pre':(S.tot(E.S1.m)>1?'sieve:post':null)):INS[a];if(id)S.judge(id,o.judge?o.judge(id):'ok');return}
  if(k==='lot')return S.lotPick(a);if(k==='hood')return ACT.hood(true);
  if(k==='bal'){for(const m of S.MATS){if(m.k==='Ac2O'||W[m.k]||!FLD.lots[m.k])continue;if(s.id==='B3'&&m.k!=='pNP')continue;const r=S.weighDone(m.k,m.t);if(r)console.log('  weigh!',r);}for(const kk in FLD.wc)if(!FLD.wc[kk].lab)S.labelDone(kk);return}
  if(k==='drum'){const r=S.weighDone('Ac2O',51.5);if(r)console.log('  drum!',r);return}
  if(k==='cs'||k==='seed'){const st=k==='seed'?'R3':a;S.deliver(st);const list=st==='R3'?['seed']:st==='CS1'?(s.id==='IDR3'?['pNP']:s.id==='IDR4'?['cat']:[]):(s.id==='E3'?['dit']:s.id==='E4'?['crude']:s.id==='E6'?['carb']:[]);
   for(const c of list){if(c==='seed'&&CHD.seed===false&&!S.feeds.some(f=>f.c&&f.c.id===c)){ACT.tset('R3',Math.max(6,E.R3.Ti-8));advance(25)}if((CHD[c]==null||CHD[c]===false)&&!S.feeds.some(f=>f.c&&f.c.id===c)){const r=S.chargeAt(c);if(r&&!/già|corso/.test(r))return}}if(s.id==='IDR4'&&CHD.cat!=null)FLD.flags.rinseCat=1;if(s.id==='IDR5'&&FLD.csOpen.CS1)S.csClose('CS1');return}
  if(k==='mv'){const want=!S.mvOpen(a);S.mvSet(a,want);return}if(k==='gnd')return S.gndSet(a,true);
  if(k==='sg'){const ob=S.OBS[s.id];if(ob&&ob.need())S.obsSet(s.id,S.lookOf(ob.eq));return}
  if(k==='smp'){if(s.ipc&&!reqOK(s))return;if(s.ipcS&&!s.ipcS.res)return;const r=S.smpTake();if(!r)S.smpLabel(FLD.smp.length-1);return}
  if(k==='lab'){if(FLD.smp.some(x=>x.st==='cart'))S.smpDeliver();return}
  if(k==='bag'){if(!FLD.flags.bagZ1)FLD.flags.bagZ1=1;else if(F.crude&&!FLD.cart.some(c=>c.kind==='crude'))FLD.cart.push({kind:'crude',k:'crude',lab:true,kg:F.crudeKg});return}
  if(k==='vp')return ACT.vready(true);if(k==='drums')return ACT.drums();if(k==='cat'){FLD.flags.catOut=1;return}}
 let guard=0;
 while(cur()&&guard++<200){const s=cur(),f=S.FTASK[s.id]||{};
  (f.pre||[]).forEach(q=>{if(!q.ok())doTask(q,s)});if(AUTO[s.id])AUTO[s.id]();let n=0;
  while(!stepReady(s)&&n++<1600){S.fieldTasks(s).forEach(q=>{if(!q.ok())doTask(q,s)});
   if(s.ipc&&s.ipcS&&s.ipcS.res&&!s.ipcS.res.ok&&!FLD.smp.some(x=>x.step===s.id&&x.st!=='done')){const r=S.smpTake();if(!r){S.smpLabel(FLD.smp.length-1);S.smpDeliver()}}
   s.ck=s.ck.map(c=>c||true);if(o.tick)o.tick(s);if(!S.doomSeen&&S.fieldDoom(s))S.doomSeen=s.id;advance(1)}
  if(!stepReady(s)){S.stuckDoom=S.fieldDoom(s);console.log('STUCK',s.id,'campo:',S.fieldBlock(s),'req:',(s.req||[]).map(r=>r[0]+':'+r[1]()).join(' | '),'ipc',JSON.stringify(s.ipcS));fail++;break}
  if(s.ent)s.entV=Math.round(s.ent[2]()*10)/10;sign('op');if(s.ver)sign('ver');if(!s.done){console.log('NOSIGN',s.id);fail++;break}}
 return fail}

let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL',m)}else console.log('ok  ',m)};
/* 1 · lotto pulito, tutto fatto sul campo */
{const S=load();S.fieldStart();S.evSetup(0);S.ispPlan(0);const f=play(S);
 ok(f===0&&S.SIM.ended,'lotto completo con operazioni manuali');ok(!S.doomSeen,'lotto pulito: mai dichiarato impossibile ('+S.doomSeen+')');ok(S.F.devs.length===0,'nessuna deviazione ('+S.F.devs.map(d=>d.msg).join('; ')+')');
 ok(S.F.qc&&S.QSPEC(S.F.qc).every(r=>r[3]),'prodotto conforme');ok(S.F.yield>70&&S.F.yield<88,'resa '+(S.F.yield||0).toFixed(1)+' %');
 ok(S.fakeTicks().length===0,'nessuna spunta senza controllo');ok(S.ispChecks(null).length===0,'nessuna osservazione dell’ispettore a fine lotto ('+S.ispChecks(null).map(o=>o.txt).join('; ')+')');ok(S.FLD.lost===0,'nessuna perdita dai drenaggi')}
/* 2 · interblocchi fisici */
{const S=load();S.fieldStart();const {FLD,ACT,E}=S;
 ok(typeof S.lotPick('PNP-2312')==='string','lotto in quarantena bloccato al prelievo');ok(S.lotPick('PNP-2311')===null,'lotto rilasciato prelevato');
 ok(typeof S.weighDone('cat',1.3)==='string','non si pesa ciò che non è alla bilancia');
 S.PPE.forEach(p=>FLD.ppe[p.k]=true);ACT.hood(true);ok(S.weighDone('pNP',63.7)===null,'pesata registrata');
 S.deliver('CS1');ok(/etichetta/.test(S.chargeAt('pNP')||''),'contenitore senza etichetta: non si carica')}
/* 3 · drenaggio lasciato aperto: prodotto perso e deviazione */
{const S=load();S.fieldStart();S.evSetup(0);S.ispPlan(0);let done=false;const f=play(S,{tick:s=>{if(s.id==='IDR12'&&!done){done=true;S.FLD.mv['V-1603']=true}}});
 ok(S.FLD.lost>1,'drenaggio aperto: '+S.FLD.lost.toFixed(1)+' kg persi');ok(S.F.devs.some(d=>/drenaggio/.test(d.msg)),'deviazione registrata')}
/* 4 · anomalie nascoste non viste: diventano guasti e osservazioni */
{const S=load();S.fieldStart();S.evSetup(0);S.ispPlan(0);S.FLD.anom['cal:WB1']=1;S.FLD.anom.cloth=1;let isp0=null,rej=null;
 S.plantOn('rejected',d=>{if(d.eq==='WB1'&&!rej){rej=d;isp0=S.ispChecks(null)}});const f=play(S);
 ok(Object.keys(S.FLD.flags).some(k=>k==='miss:cal:WB1'),'bollino scaduto dichiarato conforme: resta segnato');ok(S.F.devs.some(d=>/solido nel filtrato/.test(d.msg)),'tela rotta non vista: solido nel filtrato');
 ok(isp0&&isp0.some(o=>/taratura/.test(o.txt)),'l’ispettore trova lo strumento fuori taratura (finché non è ritarato)');
 ok(rej&&rej.disc.some(x=>x.k==='wb-std.balcal'),'quattro occhi: la seconda persona respinge il bollino scaduto registrato come conforme');
 ok(S.eqView('WB1').records.some(r=>r.corrects)&&S.FLD.fix['cal:WB1']&&S.FLD.fix['cal:WB1'].st==='done','correzione: E&I ritara, nuova registrazione che rimanda a quella respinta')
 ok(S.stuckDoom&&S.stuckDoom.have<S.stuckDoom.need,'riga impossibile dopo la perdita del solido (tela rotta): rilevata ('+(S.stuckDoom?S.stuckDoom.have.toFixed(1)+'/'+S.stuckDoom.need:'no')+')');
 S.SIM.ended=false;ok(S.fieldDoomClose(S.ST[S.SIM.stepI],S.stuckDoom)&&S.SIM.ended&&S.DV.some(d=>d.key==='drain'),'chiusura: deviazione registrata e lotto chiuso nel rapporto');}
/* 5 · anomalia vista e gestita: deviazione, telefonata, riparazione */
{const S=load();S.fieldStart();S.FLD.anom['cal:WB1']=1;ok(S.judge('cal:WB1','ko')===false,'controllo: non conforme riconosciuto');const d=S.dvOpen('cal','Bilancia');
 ok(S.callFor('mecc','cal:WB1').ok===false,'reparto sbagliato al telefono: rimanda a E&I');ok(S.callFor('ei','cal:WB1').ok===true,'E&I prende in carico');S.advance(30);ok(S.INSP['cal:WB1'].ok(),'dopo la ritaratura lo strumento è di nuovo valido');
 const r=S.dvSubmit(d,{imm:0,cls:'maj',cause:0,capa:0});ok(d.pts===100,'deviazione compilata bene: '+d.pts+' / 100')}
/* 6 · contenuti: ogni modello di deviazione e ogni domanda sono completi */
{const S=load();ok(Object.values(S.DVM).every(m=>m.imm.length===3&&m.cause.length===3&&m.capa.length===3&&m.why&&['min','maj','cri'].includes(m.cls)),'modelli di deviazione completi ('+Object.keys(S.DVM).length+')');
 ok(S.ISPQ.every(q=>q.a.length===3&&q.ph.length),'domande dell’ispettore complete ('+S.ISPQ.length+')');ok(S.MAN.every(m=>m.b.length&&m.src&&m.src.length),'ogni pagina del manuale cita le fonti ('+S.MAN.length+')')}
console.log(bad?'\nFALLITI: '+bad:'\nTUTTO OK');process.exit(bad?1:0);

const fs=require('fs');const code=fs.readFileSync(__dirname+'/../engine.js','utf8')+fs.readFileSync(__dirname+'/../steps.js','utf8')+fs.readFileSync(__dirname+'/../dcs.js','utf8')+'const LANG="it",t=x=>x;let selEq="WB1";'+fs.readFileSync(__dirname+'/../guide.js','utf8')+`
;module.exports={guideState,AP,E,ACT,ST,SIM,F,W,CHD,advance,sign,takeSample,stepReady,LOG,tot,quality,QSPEC,reqOK,feeds}`;
fs.writeFileSync('/tmp/simmod.js',code);const S=require('/tmp/simmod.js');const {guideState,E,ACT,ST,SIM,F,CHD,advance,sign,takeSample,stepReady,LOG,tot,quality,QSPEC}=S;
const cur=()=>ST[SIM.stepI];
function A(r){if(r)console.log('  !!',r)}
function done(maxMin=1500){ // tick check all checklists, sample, sign
 let t=0;const s=cur();guideState(s);s.ck=s.ck.map(()=>true);
 while(!stepReady(s)&&t<maxMin){guideState(s);if(s.ipc&&(!s.ipcS||(s.ipcS.res&&!s.ipcS.res.ok)))takeSample();advance(1);t++}
 if(!stepReady(s)){console.log('STUCK',s.id,s.req&&s.req.map(r=>r[0]+':'+r[1]()),'ht',s.ht);process.exit(1)}
 if(s.ent)s.entV=Math.round(s.ent[2]()*10)/10;{const gx=guideState(s);const miss=gx.L.filter((q,i)=>q.ok&&!s.gdn[i]&&!(q.a||'').startsWith('sel:')&&!['sgO','sgV'].includes(q.a));if(miss.length)console.log('GUIDE',s.id,miss.map(q=>q.it.slice(0,60)).join(' | '))}
 sign('op');if(s.ver)sign('ver');console.log(s.id.padEnd(6),'t='+Math.round(SIM.t),'waited',t)}
const go=id=>{if(cur().id!==id){console.log('expected',id,'got',cur().id);process.exit(1)}};
go('A1');done();done();done();done();done();
done();A(ACT.hood(true));done();A(ACT.weigh('pNP',63.7,'PNP-2311 · rilasciato'));done();
for(const[k,v,l]of[['cat',1.3,'CAT-2309 · rilasciato'],['carb',2.5,'CA-2310 · rilasciato'],['dit',.25,'DIT-2308 · rilasciato'],['seed',.25,'APAP-2310 · rilasciato']])A(ACT.weigh(k,v,l));done();
A(ACT.weigh('Ac2O',51.5,'AA-2310 · rilasciato'));done();done();
A(ACT.inert('HY1'));done();A(ACT.charge('wHY1',450));advance(16);A(ACT.agit('HY1',true));done();
A(ACT.charge('pNP'));done();A(ACT.charge('cat'));done();A(ACT.leak());done();A(ACT.vent('HY1'));A(ACT.tset('HY1',70));done();
A(ACT.rpm('HY1',250));A(ACT.tset('HY1',83));A(ACT.h2(true,5));
let mx=0;for(let i=0;i<400&&!stepReady(cur());i++){advance(1);mx=Math.max(mx,E.HY1.Ti);if(i%20==0)console.log('   hy t',i,'Ti',E.HY1.Ti.toFixed(1),'Tj',E.HY1.Tj.toFixed(1),'pNP',(E.HY1.m.pNP||0).toFixed(2),'Nm3',E.HY1.h2Nm3.toFixed(1))}
console.log('maxTi',mx.toFixed(1));done();done();done();
A(ACT.h2(false));A(ACT.purge());done();
A(ACT.fheat('F0',true));A(ACT.inert('R1'));A(ACT.tset('R1',90));A(ACT.tset('HY1',90));done();
A(ACT.pset('HY1',1));advance(3);A(ACT.valve('HY1',true));done();console.log('   R1',JSON.stringify(Object.fromEntries(Object.entries(E.R1.m).map(([k,v])=>[k,+v.toFixed(2)]))),'F0',JSON.stringify(E.F0.m));
A(ACT.vent('HY1'));advance(5);A(ACT.charge('rHY1'));advance(3);A(ACT.pset('HY1',1));for(let i=0;i<10&&CHD.rHY1===undefined;i++)advance(1);advance(3);A(ACT.valve('HY1',true));done();
A(ACT.agit('R1',true));A(ACT.rpm('R1',110));A(ACT.tset('R1',55));done();
A(ACT.dose(true,0.85));mx=0;for(let i=0;i<100&&(E.D1.m.Ac2O||0)>0.3;i++){advance(1);mx=Math.max(mx,E.R1.Ti);if(i%15==0)console.log('   dose',i,'Ti',E.R1.Ti.toFixed(1),'Tj',E.R1.Tj.toFixed(1),'Ac2O',(E.R1.m.Ac2O||0).toFixed(2))}console.log('maxTi R1',mx.toFixed(1));done();
A(ACT.tset('R1',85));done();done();A(ACT.tset('R1',5,27));done();
console.log('   R1',JSON.stringify(Object.fromEntries(Object.entries(E.R1.m).map(([k,v])=>[k,+v.toFixed(3)]))));
A(ACT.inert('Z1'));done();A(ACT.zrpm(400));done();A(ACT.valve('R1',true));done();A(ACT.zrpm(1000));done();
A(ACT.zwash(40));advance(10);A(ACT.zwash(40));done();A(ACT.zrpm(1200));done();A(ACT.zrpm(60));advance(10);A(ACT.peel());done();
console.log('   crude',F.crudeKg.toFixed(1),JSON.stringify(Object.fromEntries(Object.entries(F.crude).map(([k,v])=>[k,+v.toFixed(3)]))));done();
A(ACT.inert('R2'));done();A(ACT.charge('wR2',1500));advance(30);A(ACT.agit('R2',true));A(ACT.rpm('R2',70));done();A(ACT.charge('dit'));done();A(ACT.charge('crude'));done();
A(ACT.tset('R2',96));done();A(ACT.tset('R2',90));advance(45);A(ACT.charge('carb'));done();A(ACT.tset('R2',95));done();
A(ACT.fheat('F1',true));A(ACT.inert('R3'));A(ACT.tset('R3',92));done();done();A(ACT.pset('R2',1));advance(3);A(ACT.valve('R2',true));done();
A(ACT.vent('R2'));advance(5);A(ACT.charge('rR2'));advance(4);A(ACT.pset('R2',1));advance(2);A(ACT.valve('R2',true));done();
A(ACT.agit('R3',true));A(ACT.rpm('R3',60));done();A(ACT.tset('R3',80));advance(40);console.log('   R3 Ti',E.R3.Ti.toFixed(1),'nuc',E.R3.nuc);A(ACT.charge('seed'));done();
A(ACT.tset('R3',20,10));done();A(ACT.tset('R3',5));done();console.log('   R3 fines',E.R3.fines);
A(ACT.inert('N1'));done();A(ACT.valve('R3',true));done();A(ACT.npset(1.5));A(ACT.fv(true));done();
A(ACT.rot(true));A(ACT.pos('liscia'));done();A(ACT.pos('alto'));A(ACT.nwash(60));advance(20);A(ACT.nwash(60));done();A(ACT.blow(true));done();
A(ACT.blow(false));A(ACT.inert('T1'));advance(11);A(ACT.pos('basso'));A(ACT.door(true));done();
done();A(ACT.vready(true));A(ACT.screw(true));A(ACT.vac(true,100));done();A(ACT.tj(55));done();A(ACT.vac(true,10));
for(let i=0;i<600&&!stepReady(cur());i+=10){advance(10);if(i%60==0)console.log('   dry',i,'P',E.T1.P.toFixed(0),'Tp',E.T1.Tp.toFixed(1),'LOD',quality(E.T1.m).lod.toFixed(2),'rate',E.T1.rate.toFixed(2))}
done();done();A(ACT.tj(20));A(ACT.brk());done();A(ACT.valve('T1',true));done();A(ACT.drums());done();A(ACT.qc());done();
console.log(F.qc);console.log(QSPEC(F.qc).map(r=>r.join(' | ')).join('\n'));done();done();done();
console.log('RNG',JSON.stringify(F.rng));console.log('ENDED',SIM.ended,'yield',F.yield.toFixed(1),'t',(SIM.t/60).toFixed(1)+' h');console.log('DEVS',F.devs);
console.log('ML1',JSON.stringify(Object.fromEntries(Object.entries(E.ML1.m).map(([k,v])=>[k,+v.toFixed(2)]))));
console.log(LOG.filter(l=>l.type==='ilk'||l.type==='warn'||l.type==='alarm').map(l=>l.msg).slice(0,15));
;console.log('ALARMS',JSON.stringify(require('/tmp/simmod.js').LOG.filter(l=>l.type==='palm').map(l=>[Math.round(l.t),l.msg])))

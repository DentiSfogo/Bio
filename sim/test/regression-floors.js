/* Percorso guidato di una missione intera (m1: A1 → B6) senza su e giù: si fa tutto quello che serve nel piano in cui si è,
   poi si cambia piano. Si segue la guida vera (guideState) e si esegue ogni compito appena indicato; si registra il piano di
   ogni obiettivo. Verifiche: piani percorsi ≤ limite inferiore calcolato riga per riga (le righe restano nell’ordine del batch
   record), nessun A→B→A se non forzato da una dipendenza (elencate qui sotto, ognuna con il motivo).
   node sim/test/regression-floors.js */
const fs=require('fs'),path=require('path'),os=require('os'),D=path.join(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const stub=`const $=()=>({classList:{contains:()=>true}});let selEq='HY1',MODE='guided';const HINT={};function audit(u,a,r,d){F.audit.push({t:SIM.t,user:u,act:a,ref:r,det:d||''})}function contDescr(){return ''}var PL={fl:0},HSI={};const acL=(it,de)=>LANG==='de'?de:it;`;
const code=rd('i18n.js')+rd('i18n2.js')+rd('engine.js')+rd('steps.js')+rd('dcs.js')+stub+rd('guide.js')+rd('field.js')+rd('plant.js')+rd('events.js')+
 ';const X={};"E,ST,SIM,F,W,FLD,MV,MATS,ACT,advance,sign,stepReady,fieldStart,fieldTasks,guideState,judge,lotPick,weighDone,labelDone,deliver,gndSet,plantNext,eqView,eqCheck,eqSign1,eqInspect,eqVerify,eqCommission,eqImpact".split(",").forEach(n=>{X[n]=eval(n)});X.__hsi=h=>{HSI=h};X.__pl=f=>{PL.fl=f};X.__lang=l=>{LANG=l};module.exports=X';
const tmp=path.join(os.tmpdir(),'pharmasim-floors-'+process.pid+'.js');fs.writeFileSync(tmp,code);const S=require(tmp);fs.unlinkSync(tmp);
let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL',m)}else console.log('ok  ',m)};
const {E,ST,SIM,FLD}=S;S.__lang('de');S.fieldStart();
/* piano di ogni punto interattivo (come buildHS in world.js) */
const FLOOR={ppe:0,util:0,lab:0,bal:0,hood:0,drum:0,'gnd:DRUM':0,'cs:CS1':3,'cs:CS2':3,'gnd:CS1':3,'gnd:CS2':3,seed:2,'saf:HY1':2,'gnd:Z1':1,'gnd:S1':0,'insp:S1':0,'insp:Z1':1,'insp:F1':1,'insp:N1':1};
const flOf=h=>{if(FLOOR[h]!=null)return FLOOR[h];const [k,a]=[h.split(':')[0],h.split(':').slice(1).join(':')];if(k==='lot')return 0;if(k==='mv')return S.MV[a].fl;if(E[a])return E[a].fl;return null};
const hsi=new Proxy({},{get:(o,k)=>{const f=flOf(String(k));return f==null?undefined:{fl:f}}});S.__hsi(hsi);
const me=S.F.sig.op,seq=[];
function doTask(s,h){const k=h.split(':')[0],a=h.slice(k.length+1);
 if(k==='ppe'){S.ST&&['tuta','scarpe','casco','occhiali','mono','resp','guanti2','visiera','gchim','grembiule','guanti'].forEach(p=>FLD.ppe[p]=true);return}
 if(k==='tab')return S.judge('doc','ok');if(k==='util')return S.judge('util','ok');
 if(k==='tag'){for(let n=0;n<300;n++){const x=S.plantNext(a,me);if(!x||x.act==='done')return;const v=S.eqView(a);
   if(x.act==='prep'||x.act==='correct'){v.items.filter(i=>i.st==='open').forEach(i=>S.eqCheck(a,i.key,me,'ok'));S.eqSign1(a,me)}else if(x.act==='sign')S.eqSign1(a,me);
   else if(x.act==='verify'){Object.keys(v.record.values).forEach(kk=>S.eqInspect(v.record.id,kk,me));S.eqVerify(v.record.id,me,'confirmed',[])}
   else if(x.act==='commission')S.eqCommission(a,me);else if(x.act==='impact')S.eqImpact(a,me,0);else if(x.act==='wait'){S.advance(.5);if(x.why!=='v2')return}else return}return}
 if(k==='lot')return S.lotPick(a);if(k==='hood')return S.ACT.hood(true);
 if(k==='bal'){for(const m of S.MATS){if(m.k==='Ac2O'||S.W[m.k]||!FLD.lots[m.k])continue;if(s.id==='B3'&&m.k!=='pNP')continue;S.weighDone(m.k,m.t)}for(const kk in FLD.wc)if(!FLD.wc[kk].lab)S.labelDone(kk);return}
 if(k==='drum')return S.weighDone('Ac2O',51.5);if(k==='gnd')return S.gndSet(a,true);
 if(k==='cs'||k==='seed')return S.deliver(k==='seed'?'R3':a)}
/* missione m1: A1 … B6, guidata */
while(ST[SIM.stepI]&&ST[SIM.stepI].ph<='B'&&ST[SIM.stepI].ph!=='IDR'){const s=ST[SIM.stepI];s.gdn=[];
 for(let n=0;n<120;n++){const g=S.guideState(s);if(g.cur<0)break;const q=g.L[g.cur],a=q.a||'';
  if(!a.startsWith('hs:')){if(q.ok&&!q.ok())S.advance(1);else s.gdn[g.cur]=true;if(/^sg[OV]$/.test(a))break;continue}
  const h=a.slice(3),f=flOf(h);if(f!=null){const last=seq[seq.length-1];if(f!==S.__plf)seq.push({row:s.id,h,fl:f,why:q.floorWhy?q.floorWhy[1]:null});else if(last)last.n=(last.n||1)+1;S.__plf=f;S.__pl(f)}
  doTask(s,h);if(q.ok&&!q.ok())S.advance(.2)}
 s.ck=s.ck.map(()=>true);let g=0;while(!S.stepReady(s)&&g++<600)S.advance(1);if(!S.stepReady(s)){console.log('STUCK',s.id);bad++;break}S.sign('op');if(s.ver){s.verBy='OP2';S.sign('ver')}}
ok(ST[SIM.stepI]&&ST[SIM.stepI].id==='IDR1','missione m1 completata seguendo la guida (A1 → B6)');
/* piani percorsi e limite inferiore: per ogni riga l’insieme dei piani dei suoi punti; da piano f, coprire [lo,hi] costa min(|f-lo|,|f-hi|)+(hi-lo) */
const fl=[0,...seq.map(x=>x.fl)],levels=fl.reduce((n,x,i)=>n+(i?Math.abs(x-fl[i-1]):0),0),changes=seq.length;
const rows=[];for(const x of seq){const r=rows[rows.length-1];if(r&&r.row===x.row)r.f.push(x.fl);else rows.push({row:x.row,f:[x.fl]})}
let best={0:0};for(const r of rows){const lo=Math.min(...r.f),hi=Math.max(...r.f),nb={};for(const f in best){const c=best[f];const up=c+Math.abs(f-lo)+(hi-lo),dn=c+Math.abs(f-hi)+(hi-lo);nb[hi]=Math.min(nb[hi]??1e9,up);nb[lo]=Math.min(nb[lo]??1e9,dn)}best=nb}
const LB=Math.min(...Object.values(best));
console.log('   sequenza dei piani:',seq.map(x=>x.row+':'+x.h+'@'+x.fl).join(' → '));
ok(levels<=LB,'piani percorsi '+levels+' ≤ limite inferiore '+LB+' (cambi di piano: '+changes+')');
/* A→B→A: solo dove una dipendenza lo impone */
const FORCED={'A2>B1':'B1 (magazzino, piano terra) segue A2 nel batch record e A2 richiede tutti i piani fino al 3 (D1): la discesa viene dopo l’ultimo apparecchio',
 'B1>B6':'il materiale si preleva e si pesa al piano terra (B1–B5) prima di portarlo a CS1/CS2 (piano 3) e al bocchello di R3 (piano 2): righe in ordine di procedura'};
const zz=[];for(let i=1;i+1<fl.length;i++){if((fl[i]-fl[i-1])*(fl[i+1]-fl[i])<0)zz.push({at:i,key:seq[i-1].row+'>'+seq[i].row,f:[fl[i-1],fl[i],fl[i+1]]})}
for(const z of zz)ok(!!FORCED[z.key],'inversione '+z.f.join('→')+' ('+z.key+')'+(FORCED[z.key]?': forzata, '+FORCED[z.key]:': NON giustificata'));
const a2=seq.filter(x=>x.row==='A2').map(x=>x.fl);ok(a2.every((x,i)=>!i||x>=a2[i-1]),'A2 (elenco attrezzatura): piani sempre in salita '+a2.join('')+', mai su e giù');
ok(seq.filter(x=>x.why).every(x=>/^Weiter im /.test(x.why)),'ogni cambio di piano ha un motivo in tedesco ('+seq.filter(x=>x.why).map(x=>x.why).slice(0,3).join(' | ')+' …)');
console.log(bad?'\nFALLITI: '+bad:'\nTUTTO OK');process.exit(bad?1:0);

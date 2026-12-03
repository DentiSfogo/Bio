#!/usr/bin/env node
/* Statische Routenanalyse der Phase A (geführter Modus): Anlagenbesuche und Stockwechsel, alt (Kategorien, Commit 8e7f347)
   gegen neu (Ausrüstungsliste, Arbeitsbaum). Es wird der echte Führungscode (guideState / guideFloorPick) in Node geladen und
   jede vorgeschlagene Teilaufgabe sofort als erledigt markiert; gezählt wird die Folge der Orte, die die Führung vorschlägt.
   Keine Gehzeiten, keine 3D-Wege: «static route analysis».   node tools/route-analysis.js */
const fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process');
const ROOT=path.join(__dirname,'..'),OLD=process.env.OLD||'8e7f347';
const src=(f,old)=>old?cp.execSync(`git show ${OLD}:sim/${f}`,{cwd:ROOT,encoding:'utf8',maxBuffer:1<<26}):fs.readFileSync(path.join(ROOT,'sim',f),'utf8');
const stub=`const $=()=>({classList:{contains:()=>true}});let selEq='HY1',MODE='guided';const HINT={};function audit(u,a,r,d){F.audit.push({t:SIM.t,user:u,act:a,ref:r,det:d||''})}function contDescr(){return ''}var PL={fl:0},HSI={};`;
function load(old){const plant=!old&&fs.existsSync(path.join(ROOT,'sim','plant.js'));
 const code=src('i18n.js',old)+src('engine.js',old)+src('steps.js',old)+src('dcs.js',old)+stub+src('guide.js',old)+src('field.js',old)+(plant?src('plant.js'):'')+src('events.js',old)+
  ';const X={};"E,ST,SIM,F,W,FLD,MATS,ACT,MV,advance,sign,stepReady,fieldStart,guideState,lotPick,weighDone,labelDone,deliver,gndSet".split(",").forEach(n=>{try{X[n]=eval(n)}catch(e){}});'+(plant?'Object.assign(X,{plantNext,eqView,eqCheck,eqSign1,eqInspect,eqVerify,eqCommission,PLROUTE,EQ});':'')+'X.__pl=f=>{PL.fl=f};X.__hsi=h=>{HSI=h};module.exports=X';
 const tmp=path.join(os.tmpdir(),'bio-route-'+process.pid+'-'+(old?'o':'n')+'.js');fs.writeFileSync(tmp,code);delete require.cache[tmp];const S=require(tmp);fs.unlinkSync(tmp);return S}
/* Ort eines Hotspots: Anlage (für Anlagenbesuche) und Stock */
const placeOf=(S,a)=>{const h=a.replace(/^hs:/,''),[k,x]=[h.split(':')[0],h.split(':').slice(1).join(':')];
 if(k==='tag'||k==='cal'||k==='saf')return {eq:x,fl:S.E[x].fl};if(k==='util')return {eq:null,loc:'Leitwarte',fl:0};if(k==='ppe')return {eq:null,loc:'Garderobe',fl:0};if(k==='lot')return {eq:null,loc:'Lager',fl:0};if(['bal','hood','drum'].includes(k)||h==='gnd:DRUM')return {eq:null,loc:'Wägekabine/Fassstation',fl:0};if(k==='cs'||h==='gnd:CS1'||h==='gnd:CS2')return {eq:null,loc:x||h.slice(4),fl:3};if(k==='seed')return {eq:null,loc:'R3-Stutzen',fl:2};return null};
function run(old){const S=load(old),{ST,SIM,FLD,E}=S;S.fieldStart();const hsi={};for(const id in E)hsi['tag:'+id]={fl:E[id].fl};for(const k of['WB1','R1','HY1','N1'])hsi['cal:'+k]={fl:E[k].fl};hsi['saf:HY1']={fl:2};hsi.util={fl:0};hsi.ppe={fl:0};S.__hsi(new Proxy(hsi,{get:(o,k)=>{if(o[k])return o[k];const p=placeOf(S,'hs:'+String(k));return p?{fl:p.fl}:undefined}}));
 for(const k in FLD.ppe)FLD.ppe[k]=true;['tuta','scarpe','casco','occhiali'].forEach(k=>FLD.ppe[k]=true);
 const me=S.F.sig.op,stops=[];let fl=0;S.__pl(0);
 const stop=(p,what)=>{const last=stops[stops.length-1],key=p.eq||p.loc;if(!last||last.key!==key)stops.push({key,eq:p.eq,fl:p.fl,what:[what]});else last.what.push(what);fl=p.fl;S.__pl(fl)};
 const doNew=id=>{for(let n=0;n<400;n++){const x=S.plantNext(id,me);if(!x||x.act==='done')return true;const v=S.eqView(id);
   if(x.act==='prep'||x.act==='correct'){v.items.filter(i=>i.st==='open').forEach(i=>S.eqCheck(id,i.key,me,'ok'));S.eqSign1(id,me)}else if(x.act==='sign')S.eqSign1(id,me);
   else if(x.act==='verify'){Object.keys(v.record.values).forEach(k=>S.eqInspect(v.record.id,k,me));S.eqVerify(v.record.id,me,'confirmed',[])}
   else if(x.act==='commission')S.eqCommission(id,me);else if(x.act==='wait'&&x.why==='v2')S.advance(.5);else return false}return false};
 const PH=process.env.PHASES||'A';while(ST[SIM.stepI]&&PH.includes(ST[SIM.stepI].ph)&&ST[SIM.stepI].ph!=='IDR'){const s=ST[SIM.stepI];s.gdn=[];
  for(let n=0;n<80;n++){const g=S.guideState(s);if(g.cur<0)break;const q=g.L[g.cur],a=q.a||'';
   if(a==='hs:tab:doc'){FLD.judged.doc='ok';continue}if(!a.startsWith('hs:')){if(q.ok&&!q.ok())S.advance(1);else s.gdn[g.cur]=true;if(a==='sgO'||a==='sgV')break;continue}
   const p=placeOf(S,a);if(!p){s.gdn[g.cur]=true;continue}stop(p,s.id+' '+a.slice(3));const h=a.slice(3),k=h.split(':')[0];
   if(old){if(k==='tag')FLD.tag[h.slice(4)]='U';else if(k==='cal'||k==='saf')FLD.judged[h]='ok';else if(k==='util')FLD.judged.util='ok'}
   else{if(k==='tag'){if(!doNew(h.slice(4)))S.advance(1)}else if(k==='util')FLD.judged.util='ok'}
   const x=h.slice(k.length+1);if(k==='ppe')['mono','resp','guanti2','visiera','gchim','grembiule','guanti'].forEach(z=>FLD.ppe[z]=true);else if(k==='lot')S.lotPick(x);else if(k==='hood')S.ACT.hood(true);else if(k==='drum')S.weighDone('Ac2O',51.5);else if(k==='gnd')S.gndSet(x,true);else if(k==='cs'||k==='seed')S.deliver(k==='seed'?'R3':x);
   else if(k==='bal'){for(const m of S.MATS){if(m.k==='Ac2O'||S.W[m.k]||!FLD.lots[m.k])continue;if(s.id==='B3'&&m.k!=='pNP')continue;S.weighDone(m.k,m.t)}for(const kk in FLD.wc)if(!FLD.wc[kk].lab)S.labelDone(kk)}}
  s.ck=s.ck.map(()=>true);let g=0;while(!S.stepReady(s)&&g++<600)S.advance(1);if(!S.stepReady(s)){console.log('stuck',s.id);break}S.sign('op');if(s.ver){s.verBy='OP2';S.sign('ver')}}
 const eqStops=stops.filter(x=>x.eq),per={};eqStops.forEach(x=>per[x.eq]=(per[x.eq]||0)+1);
 const fls=stops.map(x=>x.fl),tr=fls.reduce((n,x,i)=>n+(i?(x!==fls[i-1]?1:0):(x!==0?1:0)),0),lv=fls.reduce((n,x,i)=>n+Math.abs(x-(i?fls[i-1]:0)),0);
 return {stops,eqVisits:eqStops.length,distinct:Object.keys(per).length,per,transitions:tr,levels:lv,rows:ST.filter(s=>s.ph==='A').map(s=>s.id)}}
const fmt=(n,r)=>`${n}: Phase-A-Zeilen ${r.rows.join(',')} · Anlagenbesuche ${r.eqVisits} (verschiedene Anlagen ${r.distinct}) · Stockwechsel ${r.transitions} (Stockwerke gesamt ${r.levels})\n   Mehrfach besucht: ${Object.entries(r.per).filter(([,v])=>v>1).map(([k,v])=>k+'×'+v).join(', ')||'keine'}\n   Folge: ${r.stops.map(x=>(x.eq||x.key)+'@'+x.fl).join(' → ')}`;
const a=run(true),b=run(false);
console.log('Statische Routenanalyse Phase '+(process.env.PHASES||'A')+' (geführt, ab Garderobe EG; Gehzeiten nicht modelliert)');console.log(fmt('ALT ('+OLD+', nach Kategorie)',a));console.log(fmt('NEU (Ausrüstungsliste, Arbeitsbaum)',b));

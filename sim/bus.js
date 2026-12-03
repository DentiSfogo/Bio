/* ================= BIO-BUS (Integration, contract.md §2) =================
   Tiny notification adapter between modules owned by different teams. State stays in the existing globals
   (SIM, ST, GM, FLD, VX, NPC…); events only announce changes. Producers call it guarded:
     window.BIO&&BIO.emit('voice:start',{code,kind,speaker,text,dur})
   Consumers: const off=BIO.on('voice:start',p=>{…}). Listener errors never break the producer (kept in BIO.err).
   BIO.log keeps the last 300 events for browser tests (real-input evidence, not a state source). */
const BIO=(()=>{const L={},last={},log=[],err=[];
 const now=()=>{try{return performance.now()}catch(e){return Date.now()}};
 return {last,log,err,
  on(id,fn){(L[id]=L[id]||[]).push(fn);return ()=>{const a=L[id];const i=a?a.indexOf(fn):-1;if(i>=0)a.splice(i,1)}},
  emit(id,p){p=p||{};last[id]=p;log.push({t:Math.round(now()),sim:typeof SIM!=='undefined'?SIM.t:null,id,p});if(log.length>300)log.shift();
   for(const fn of (L[id]||[]).slice()){try{fn(p,id)}catch(e){err.push({id,msg:String(e&&e.message||e)});if(err.length>50)err.shift();try{console.error('BIO.on',id,e)}catch(x){}}}
   return p}}})();
try{window.BIO=BIO}catch(e){}

/* ================= LIFECYCLE EVENTS (Integration, contract.md §2) =================
   Last module before gmBoot(): wraps the final gmStart / gmReport chain and the restart buttons and announces
   run:start, run:end, run:reset on the bus. It changes no game state. */
{const gs=gmStart;gmStart=function(mid,lvl){const fresh=typeof GTA!=='undefined'&&!!GTA.fresh,r=gs.apply(this,arguments);
  if(r!==false&&GM.started){const dv=typeof DVT!=='undefined'&&DVT.active?DVT.active.id:null;
   BIO.emit('run:start',{mid:GM.mis?GM.mis.id:mid,lvl:GM.lvl,mode:['guided','practice','exam'][GM.lvl]||'guided',scenario:dv,fresh})}
  return r};
 const rows=()=>{if(!GM.mis)return {done:0,total:0};const a=ST.findIndex(s=>s.id===GM.mis.from),b=GM.end==null?ST.length:GM.end,R=a<0?[]:ST.slice(a,b);return {done:R.filter(s=>s.done).length,total:R.length}};
 const gr=gmReport;gmReport=function(){const first=!GM.over;if(first){const r=rows();
   BIO.emit('run:end',{reason:SIM.stepI>=GM.end&&r.done===r.total?'complete':'early_exit',rowsDone:r.done,rowsTotal:r.total,simMin:Math.round((SIM.t-(GM.t0||0))*10)/10})}
  return gr.apply(this,arguments)};
 /* Restart (report #rnew "Menu", #gt-next "Mission wiederholen"/"Nächste Mission", any element marked data-restart): announce before the reload */
 document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('#rnew,#gt-next,[data-restart]');if(b)BIO.emit('run:reset',{via:b.id||'data-restart'})},true);
 addEventListener('pagehide',()=>{if(GM.started)BIO.emit('run:reset',{via:'pagehide'})})}
/* read-only diagnostic handles for browser tests (held keys, objective model); tests must not write through them */
try{window.BIODBG={KEYS,get MH(){return typeof MH!=='undefined'?MH:null},get UX(){return typeof UX!=='undefined'?UX:null}}}catch(e){}

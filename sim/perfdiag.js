/* ================= DIAGNOSE: ?perf=1 overlay (freeze analysis) =================
   Measures what really happens per frame and classifies every hitch (frame gap > 50 ms) by measurement, not by guess:
     SCRIPT  our update code (sim, world update, UI) dominates the frame
     ANIM    character animation (chrTick / csTick) dominates
     RENDER  render submit (R3D.render on the CPU: culling, uniforms, draw calls, shader compile, texture upload) dominates
     LOAD    an asset fetch / parse / clone / bake ran in that frame (GLB parse, skeleton clone, clip bake, HDR, texture)
     GAP     the frame gap is much larger than all measured work: browser, GC or GPU (see `loaf`, `dHeapMB`, `dProg` of the record)
     NAV     not a freeze: the player holds a movement key > 0.5 s and does not move while frames are normal (collision / navigation)
   Only active with ?perf=1. Without the flag this file does nothing: no wrapper, no listener, no DOM, no allocation.
   It reads game state (PL, KEYS, WBK, W3, NPC, CS, GM, R3D.info) and never writes any; it adds no input handling (the P key only reads).
   Timing model: our own requestAnimationFrame callback runs right after the game frame (registered later, same order every frame). The gap that
   ends at tick N is explained by the work done in the frame of tick N-1 (render3D, worldPre, R3D.render, character ticks, sim, UI) plus asset work
   that ran between the two ticks. CPU-side only: the GPU time of a frame is the part of the gap that no CPU slot explains ("Rest").
   window.__perfLog()  -> report object (JSON-serialisable); __perfLog(true) -> JSON text.   window.__perfDiag.window(ms) -> aggregate of the last ms. */
(function(){
 let flag=false;try{flag=/[?&]perf=1(&|$)/.test(location.search)}catch(e){}
 if(!flag||typeof window==='undefined'||typeof document==='undefined')return;
 const P=performance,WIN=2000,NF=1024,NH=64,NAV_HOLD=500,NAV_MOVE=.12;
 let HITCH=50;try{const q=/[?&]perfhitch=(\d+)/.exec(location.search);if(q)HITCH=Math.max(10,+q[1])}catch(e){}   /* ?perfhitch=250 for slow software-GL machines, where every frame is longer than 50 ms */
 /* slots: inclusive CPU ms per frame of every wrapped function (exclusive of the others only where stated in the class rules) */
 const SN=['advance','fieldTick','ispTick','gmDoomTick','recTrend','sfxSync','updateUI','hudTick','shiftHud','gmGuideWay','render3D',   /* 0..10: called by the frame loop itself ("outer") */
  'worldPre','worldPost','npcTick','chrTick','csTick','updMatFX','updEnv','wbwTick','mrgTick','artTick','spogTick','gmpLook','hxTick','crewPose','wb3dTick','uxWalkTick','handsTick','jobTick','fpcTick','hsTick','wayTick','miniDraw','dcsDisplayUpdate',
  'R3D.render'];
 const NS=SN.length,S_R3D=SN.indexOf('render3D'),S_CHR=SN.indexOf('chrTick'),S_CS=SN.indexOf('csTick'),S_RND=SN.indexOf('R3D.render'),NOUTER=11;
 const ACC=new Float64Array(NS),PRV=new Float64Array(NS);   /* this frame / the previous frame */
 let ldFrame=0,ldGap=0,inPre=0,lc=0,lt=0,plc=0,plt=0,pldF=0,rWrapped=false,rDepth=0;
 /* ---- frame ring ---- */
 const rT=new Float64Array(NF),rGap=new Float32Array(NF),rUpd=new Float32Array(NF),rAn=new Float32Array(NF),rRn=new Float32Array(NF),rLd=new Float32Array(NF),rCl=new Float32Array(NF),rTr=new Float32Array(NF),rSl=new Float32Array(NF*NS),sc=new Float64Array(NF);
 let head=0,nfr=0,prevNow=0,wasHid=false,t0=0,pUpd=0,pAn=0,pRn=0,lastGeo=0,lastTex=0,lastProg=0,progLog=[],heapA=0,heapB=0,hn=0;
 const counts={SCRIPT:0,ANIM:0,RENDER:0,LOAD:0,GAP:0,NAV:0},sums={n:0,gap:0,upd:0,an:0,rn:0,ld:0,max:0};
 /* ---- hitch ring (preallocated records, overwritten) ---- */
 const H=[];for(let i=0;i<NH;i++)H.push({t:0,cls:'',gap:0,upd:0,anim:0,render:0,load:0,rest:0,top:'',topMs:0,loadName:'',x:0,z:0,fl:0,room:'',play:0,dTex:0,dGeo:0,dProg:0,dHeapMB:0,loaf:'',keys:'',w0:0,w1:0});
 let hHead=0,hCount=0;
 /* ---- asset loading ---- */
 const LDN=12,ldName=new Array(LDN).fill(''),ldT0=new Float64Array(LDN);let ctxName='',lastStall={name:'',ms:0,t:0},stallN=0;const stalls=[];
 function ldStart(nm){for(let i=0;i<LDN;i++)if(!ldName[i]){ldName[i]=nm;ldT0[i]=P.now();return i}return -1}
 function ldEnd(i){if(i>=0)ldName[i]=''}
 function ldWork(nm,ms){   /* sync main-thread time of an asset step */
  if(inPre)ldFrame+=ms;else ldGap+=ms;lastLd=nm;lastLdMs=ms;
  if(ms>=8){lastStall={name:nm,ms:+ms.toFixed(1),t:+((P.now()-t0)/1000).toFixed(1)};if(stalls.length<40)stalls.push(lastStall);else stalls[(stallN++)%40]=lastStall}}
 let lastLd='',lastLdMs=0;
 function timed(nm,fn,self,args){const a=P.now();try{return fn.apply(self,args)}finally{ldWork(nm,P.now()-a)}}
 /* ---- wrappers (installed once, at load) ---- */
 function slot(i,fn){return function(){const a=P.now();try{return fn.apply(this,arguments)}finally{ACC[i]+=P.now()-a}}}
 function inst(name,get,set){const i=SN.indexOf(name);try{const f=get();if(typeof f==='function')set(slot(i,f))}catch(e){}}
 inst('advance',()=>advance,f=>{advance=f});inst('fieldTick',()=>fieldTick,f=>{fieldTick=f});inst('ispTick',()=>ispTick,f=>{ispTick=f});inst('gmDoomTick',()=>gmDoomTick,f=>{gmDoomTick=f});
 inst('recTrend',()=>recTrend,f=>{recTrend=f});inst('sfxSync',()=>sfxSync,f=>{sfxSync=f});inst('updateUI',()=>updateUI,f=>{updateUI=f});inst('hudTick',()=>hudTick,f=>{hudTick=f});
 inst('shiftHud',()=>shiftHud,f=>{shiftHud=f});inst('gmGuideWay',()=>gmGuideWay,f=>{gmGuideWay=f});inst('render3D',()=>render3D,f=>{render3D=f});
 inst('worldPre',()=>worldPre,f=>{worldPre=function(){inPre++;try{if(!rWrapped)wrapRender();return f.apply(this,arguments)}finally{inPre--}}});
 inst('worldPost',()=>worldPost,f=>{worldPost=f});inst('npcTick',()=>npcTick,f=>{npcTick=f});inst('chrTick',()=>chrTick,f=>{chrTick=f});inst('csTick',()=>csTick,f=>{csTick=f});
 inst('updMatFX',()=>updMatFX,f=>{updMatFX=f});inst('updEnv',()=>updEnv,f=>{updEnv=f});inst('wbwTick',()=>wbwTick,f=>{wbwTick=f});inst('mrgTick',()=>mrgTick,f=>{mrgTick=f});
 inst('artTick',()=>artTick,f=>{artTick=f});inst('spogTick',()=>spogTick,f=>{spogTick=f});inst('gmpLook',()=>gmpLook,f=>{gmpLook=f});inst('hxTick',()=>hxTick,f=>{hxTick=f});
 inst('crewPose',()=>crewPose,f=>{crewPose=f});inst('wb3dTick',()=>wb3dTick,f=>{wb3dTick=f});inst('uxWalkTick',()=>uxWalkTick,f=>{uxWalkTick=f});inst('handsTick',()=>handsTick,f=>{handsTick=f});
 inst('jobTick',()=>jobTick,f=>{jobTick=f});inst('fpcTick',()=>fpcTick,f=>{fpcTick=f});inst('hsTick',()=>hsTick,f=>{hsTick=f});inst('wayTick',()=>wayTick,f=>{wayTick=f});
 inst('miniDraw',()=>miniDraw,f=>{miniDraw=f});inst('dcsDisplayUpdate',()=>dcsDisplayUpdate,f=>{dcsDisplayUpdate=f});
 function wrapRender(){if(rWrapped||typeof R3D==='undefined'||!R3D||typeof R3D.render!=='function')return;rWrapped=true;const r0=R3D.render;
  R3D.render=function(s,c){const a=P.now();rDepth++;try{return r0.call(this,s,c)}finally{rDepth--;if(!rDepth){ACC[S_RND]+=P.now()-a;if(typeof scene!=='undefined'&&s===scene){const i=R3D.info.render;lc=i.calls;lt=i.triangles}}}}}
 /* asset loaders: sync parts are timed (stall), async spans are listed as "loading now" */
 try{const G=THREE.GLTFLoader&&THREE.GLTFLoader.prototype;if(G&&G.parse){const p0=G.parse;G.parse=function(data,path,onLoad,onError){const nm=ctxName||('GLB '+(data&&data.byteLength?(data.byteLength/1048576).toFixed(1)+' MB':'?')),id=ldStart(nm),a=P.now();
   const ok=function(g){const b=P.now();try{return onLoad&&onLoad(g)}finally{ldWork(nm+' (onLoad)',P.now()-b);ldEnd(id)}},bad=function(e){ldEnd(id);if(onError)return onError(e)};
   try{return p0.call(this,data,path,ok,bad)}finally{ldWork(nm+' (parse)',P.now()-a)}}}}catch(e){}
 try{const T=THREE.TextureLoader&&THREE.TextureLoader.prototype;if(T&&T.load){const l0=T.load;T.load=function(url,onLoad,onProg,onErr){const id=ldStart('Textur'),ok=function(t){const b=P.now();try{return onLoad&&onLoad(t)}finally{ldWork('Textur (onLoad)',P.now()-b);ldEnd(id)}},bad=function(e){ldEnd(id);if(onErr)return onErr(e)};return l0.call(this,url,ok,onProg,bad)}}}catch(e){}
 try{const R=THREE.RGBELoader&&THREE.RGBELoader.prototype;if(R&&R.parse){const r0=R.parse;R.parse=function(){return timed('HDR parse',r0,this,arguments)}}}catch(e){}
 try{const S=THREE.SkeletonUtils;if(S&&S.clone){const c0=S.clone;S.clone=function(){return timed('Skelett-Klon',c0,this,arguments)}}}catch(e){}
 function named(label,get,set,keyed){try{const f=get();if(typeof f!=='function')return;set(function(){const k=keyed?String(arguments[0]):'',prev=ctxName;ctxName=label+(k?' '+k:'');const nm=ctxName,a=P.now();let r;try{r=f.apply(this,arguments)}finally{ldWork(nm+' (sync)',P.now()-a);ctxName=prev}
   if(r&&typeof r.then==='function'){const id=ldStart(nm);r.then(()=>ldEnd(id),()=>ldEnd(id))}return r})}catch(e){}}
 named('Figur',()=>csLoadChar,f=>{csLoadChar=f},true);named('Clips',()=>csLoadLib,f=>{csLoadLib=f},true);named('Prop',()=>propLoad,f=>{propLoad=f},true);
 named('Art-GLB',()=>artGlbNow,f=>{artGlbNow=f},true);
 try{if(typeof csMake==='function'){const f=csMake;csMake=function(){return timed('Figur-Instanz (csMake)',f,this,arguments)}}}catch(e){}
 try{if(typeof csPrepare==='function'){const f=csPrepare;csPrepare=function(){return timed('Figur-Prep (csPrepare)',f,this,arguments)}}}catch(e){}
 try{if(typeof csApply==='function'){const f=csApply;csApply=function(){return timed('Figur-Anbindung (csApply)',f,this,arguments)}}}catch(e){}
 /* ---- long animation frames / long tasks (evidence for GAP hitches) ---- */
 const loafRing=[];let longTasks=0,longTaskMs=0,loafOk=false;
 function attachLoaf(e){let s='',best=0;try{const sc=e.scripts||[];for(let i=0;i<sc.length;i++)if(sc[i].duration>best){best=sc[i].duration;s=(sc[i].invoker||sc[i].invokerType||'script')+' '+Math.round(best)+'ms'+(sc[i].sourceFunctionName?' '+sc[i].sourceFunctionName:'')}}catch(x){}
  const txt=Math.round(e.duration)+'ms'+(e.blockingDuration?' block '+Math.round(e.blockingDuration):'')+(e.renderStart&&e.startTime?' style/layout '+Math.round(Math.max(0,e.startTime+e.duration-e.renderStart))+'ms':'')+(s?' | '+s:' | no script');
  const a=e.startTime,b=e.startTime+e.duration;for(let i=0;i<NH;i++){const h=H[i];if(h.cls&&h.cls!=='NAV'&&h.w1>=a&&h.w0<=b)h.loaf=txt}}
 try{if(typeof PerformanceObserver==='function'){const o=new PerformanceObserver(l=>{for(const e of l.getEntries())attachLoaf(e)});o.observe({type:'long-animation-frame',buffered:false});loafOk=true}}catch(e){}
 try{if(typeof PerformanceObserver==='function'){const o=new PerformanceObserver(l=>{for(const e of l.getEntries()){longTasks++;longTaskMs+=e.duration}});o.observe({type:'longtask',buffered:false})}}catch(e){}
 /* ---- classification (pure: exported for the regression test through __perfDiag.classify) ---- */
 function classify(gap,upd,anim,rnd,ld){
  if(gap<HITCH)return '';
  let m=upd,c='SCRIPT';if(anim>m){m=anim;c='ANIM'}if(rnd>m){m=rnd;c='RENDER'}if(ld>=m&&ld>0){m=ld;c='LOAD'}
  return m>=.4*gap?c:'GAP'}
 /* ---- input / position (read only) ---- */
 const MOVE_KEYS=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown'];let navOn=false,navFired=false,nx=0,nz=0,ny=0,nt=0;
 function held(){let s='';const K=typeof KEYS!=='undefined'?KEYS:null,B=typeof WBK!=='undefined'&&WBK.dn?WBK.dn:null;
  for(let i=0;i<6;i++){const c=MOVE_KEYS[i];if((K&&K[c])||(B&&B[c]))s+=(s?'+':'')+c}
  if(!s&&typeof W3!=='undefined'&&W3.joy&&(Math.abs(W3.joy.x)>.3||Math.abs(W3.joy.y)>.3))s='joystick';return s}
 const elCard=document.getElementById('card'),elModal=document.getElementById('modal');
 function playing(){return typeof GM!=='undefined'&&GM.started&&!GM.over}
 function blockedInput(){if(typeof PL==='undefined')return true;if(PL.lift||PL.sg||PL.lock>0)return true;if(elCard&&!elCard.hidden)return true;if(elModal&&elModal.hidden===false&&elModal.childNodes.length)return true;return false}
 function room(){try{return typeof roomOf==='function'?roomOf(PL):''}catch(e){return ''}}
 function put(cls,now,gap,upd,anim,rnd,ld,top,topMs,loadName,keys,dA,dB,dC,dH,w0,w1){
  const h=H[hHead];hHead=(hHead+1)%NH;if(hCount<NH)hCount++;counts[cls]++;
  h.t=+((now-t0)/1000).toFixed(2);h.cls=cls;h.gap=+gap.toFixed(1);h.upd=+upd.toFixed(1);h.anim=+anim.toFixed(1);h.render=+rnd.toFixed(1);h.load=+ld.toFixed(1);h.rest=+Math.max(0,gap-upd-anim-rnd).toFixed(1);
  h.top=top;h.topMs=+topMs.toFixed(1);h.loadName=loadName;h.keys=keys;h.dTex=dA;h.dGeo=dB;h.dProg=dC;h.dHeapMB=+dH.toFixed(1);h.loaf='';h.w0=w0;h.w1=w1;
  if(typeof PL!=='undefined'){h.x=+PL.x.toFixed(2);h.z=+PL.z.toFixed(2);h.fl=PL.fl|0}h.room=room();h.play=playing()?1:0}
 /* ---- the tick (own requestAnimationFrame; runs after the game frame) ---- */
 function tick(now){
  requestAnimationFrame(tick);
  if(!t0)t0=now;
  const hid=document.hidden===true,ta=P.now();
  /* work of the frame that just ran (this rAF phase) -> becomes "previous" for the next gap */
  const cU=outer(ACC),cA=ACC[S_CHR]+ACC[S_CS],cR=ACC[S_RND],cLf=ldFrame;
  const gap=prevNow?now-prevNow:0;
  if(prevNow&&!hid&&!wasHid&&gap>0&&gap<30000){
   /* attribute gap to the PREVIOUS frame's work + asset work between the two ticks */
   const ld=pldF+ldGap,upd=pUpd>pldF?pUpd-pldF:0,an=pAn,rn=pRn;
   const i=head;head=(head+1)%NF;if(nfr<NF)nfr++;
   rT[i]=now;rGap[i]=gap;rUpd[i]=upd;rAn[i]=an;rRn[i]=rn;rLd[i]=ld;rCl[i]=plc;rTr[i]=plt;const b=i*NS;for(let k=0;k<NS;k++)rSl[b+k]=PRV[k];
   sums.n++;sums.gap+=gap;sums.upd+=upd;sums.an+=an;sums.rn+=rn;sums.ld+=ld;if(gap>sums.max)sums.max=gap;
   let dT=0,dG=0,dP=0;if(typeof R3D!=='undefined'&&R3D&&R3D.info&&R3D.info.memory){const m=R3D.info.memory,pr=R3D.info.programs;dT=m.textures-lastTex;dG=m.geometries-lastGeo;dP=(pr?pr.length:0)-lastProg;if(dP>0&&pr){/* runtime shader programs: which material types were compiled, when and where (owner P0 freeze isolation) */const nm=pr.slice(-dP).map(p=>p.name||'?');progLog.push({t:+((now-t0)/1000).toFixed(1),n:dP,names:nm.slice(0,6),room:typeof PL!=='undefined'?room():'',at:typeof PL!=='undefined'?[+PL.x.toFixed(1),+PL.z.toFixed(1)]:null,gapMs:Math.round(gap)});if(progLog.length>80)progLog.shift()}lastTex=m.textures;lastGeo=m.geometries;lastProg=pr?pr.length:0}
   const cls=classify(gap,upd,an,rn,ld);
   if(cls){let top='',tm=0;for(let k=0;k<NS;k++){if(k===S_RND||k===S_R3D||k===SN.indexOf('worldPre'))continue;if(PRV[k]>tm){tm=PRV[k];top=SN[k]}}
    put(cls,now,gap,upd,an,rn,ld,top,tm,lastLd,'',dT>0?dT:0,dG>0?dG:0,dP>0?dP:0,hn>1?(heapB-heapA)/1048576:0,prevNow,now)}
   /* NAV: a held movement key and no movement while frames are normal */
   const ks=held();
   if(ks&&playing()&&!blockedInput()&&typeof PL!=='undefined'&&gap<HITCH){
    if(!navOn){navOn=true;navFired=false;nx=PL.x;nz=PL.z;ny=PL.y||0;nt=0}
    else{nt+=gap;if(Math.hypot(PL.x-nx,PL.z-nz)+Math.abs((PL.y||0)-ny)>NAV_MOVE){nx=PL.x;nz=PL.z;ny=PL.y||0;nt=0;navFired=false}
     else if(nt>=NAV_HOLD&&!navFired){navFired=true;put('NAV',now,nt,0,0,0,0,'',0,'',ks,0,0,0,0,now-nt,now)}}}
   else{navOn=false;navFired=false;nt=0}
  }else{navOn=false;nt=0}
  wasHid=hid;prevNow=now;
  /* this frame's work becomes the previous frame's work */
  pUpd=cU-cA>0?cU-cA:0;pAn=cA;pRn=cR;plc=lc;plt=lt;pldF=cLf;PRV.set(ACC);ACC.fill(0);ldFrame=0;ldGap=0;
  if(((++frames0)&3)===0){try{const m=P.memory;if(m){heapA=heapB;heapB=m.usedJSHeapSize;hn++}}catch(e){}}
  if(now-uiT>=500){uiT=now;try{refresh()}catch(e){if(!uiErr){uiErr=String(e&&e.message||e);console.warn('perfdiag',e)}}}
  selfMs=P.now()-ta}
 let frames0=0,uiT=0,uiErr='',selfMs=0;
 /* update time of the frame: everything the frame loop itself calls, with render submit and animation (inside render3D) taken out, that is
    sim + UI + world update + world post + 3D prep; the render3D slot already contains worldPre, worldPost and R3D.render */
 function outer(a){let s=0;for(let k=0;k<NOUTER;k++)s+=a[k];return s-a[S_RND]}
 /* ---- statistics over the last ms ---- */
 function windowStats(ms){const o={n:0,fps:0,avg:0,p95:0,worst:0,upd:0,anim:0,render:0,load:0,rest:0,calls:0,tris:0};if(!nfr)return o;
  const last=(head-1+NF)%NF,tEnd=rT[last];let n=0,sg=0,su=0,sa=0,sr=0,sl=0,w=0;
  for(let j=0;j<nfr;j++){const i=(last-j+NF)%NF;if(tEnd-rT[i]>ms)break;sc[n++]=rGap[i];sg+=rGap[i];su+=rUpd[i];sa+=rAn[i];sr+=rRn[i];sl+=rLd[i];if(rGap[i]>w)w=rGap[i]}
  if(!n)return o;const v=sc.subarray(0,n).sort();o.n=n;o.avg=sg/n;o.fps=sg>0?1000*n/sg:0;o.p95=v[Math.min(n-1,Math.floor(n*.95))];o.worst=w;o.upd=su/n;o.anim=sa/n;o.render=sr/n;o.load=sl/n;o.rest=Math.max(0,o.avg-o.upd-o.anim-o.render);o.calls=rCl[last];o.tris=rTr[last];return o}
 function slotAvg(ms){const r=[];if(!nfr)return r;const last=(head-1+NF)%NF,tEnd=rT[last];let n=0;const t=new Float64Array(NS),mx=new Float64Array(NS);
  for(let j=0;j<nfr;j++){const i=(last-j+NF)%NF;if(tEnd-rT[i]>ms)break;n++;for(let k=0;k<NS;k++){const v=rSl[i*NS+k];t[k]+=v;if(v>mx[k])mx[k]=v}}
  for(let k=0;k<NS;k++)if(t[k]>0)r.push({name:SN[k],avg:+(t[k]/n).toFixed(2),max:+mx[k].toFixed(1)});r.sort((a,b)=>b.avg-a.avg);return r}
 function chars(){const o={total:0,active:0,near:0,v2:0};if(typeof NPC==='undefined')return o;const px=typeof PL!=='undefined'?PL.x:0,pz=typeof PL!=='undefined'?PL.z:0;
  for(const id in NPC){const n=NPC[id];o.total++;const c=n.m&&n.m.glb;if(!c)continue;if(c.v2)o.v2++;if(!n.vis||!n.m.g||!n.m.g.visible)continue;const d=Math.abs(n.x-px)+Math.abs(n.z-pz);if(d<=60)o.active++;if(d<28)o.near++}return o}
 function loadingNow(){const a=[];const now=P.now();for(let i=0;i<LDN;i++)if(ldName[i])a.push(ldName[i]+' '+((now-ldT0[i])/1000).toFixed(1)+'s');return a}
 /* the GPU name is read once: getParameter is a synchronous GL query (a pipeline flush; 1.5 s per call measured on SwiftShader), and the
    report is built on P and by QA probes around interactions, so it must not add a stall to the moment it measures */
 let gpuName=null;function renderer(){if(gpuName)return gpuName;try{const g=R3D.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');gpuName=String(e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER))}catch(e){return ''}return gpuName}
 function hitches(){const a=[];for(let j=0;j<hCount;j++){const h=H[(hHead-hCount+j+NH)%NH];a.push({t:h.t,cls:h.cls,gapMs:h.gap,updateMs:h.upd,animMs:h.anim,renderMs:h.render,loadMs:h.load,restMs:h.rest,topScript:h.top,topScriptMs:h.topMs,lastAsset:h.cls==='LOAD'?h.loadName:'',keys:h.keys,x:h.x,z:h.z,floor:h.fl,room:h.room,playing:!!h.play,newTextures:h.dTex,newGeometries:h.dGeo,newPrograms:h.dProg,dHeapMB:h.dHeapMB,loaf:h.loaf})}return a}
 function report(){const w=windowStats(WIN),i=typeof R3D!=='undefined'&&R3D&&R3D.info?R3D.info:null,bm=document.querySelector('meta[name="bio-build"]');
  return {tool:'perfdiag v1',build:bm?bm.content:'',ua:navigator.userAgent,gpu:renderer(),devicePixelRatio:window.devicePixelRatio,viewport:innerWidth+'x'+innerHeight,
   canvas:typeof R3D!=='undefined'&&R3D?R3D.domElement.width+'x'+R3D.domElement.height:'',uptimeS:+((P.now()-t0)/1000).toFixed(1),
   note:'CPU-side classification; the GPU time of a frame is the Rest share. Frame gap = animation-frame interval.',
   window2s:{frames:w.n,fps:+w.fps.toFixed(1),frameMsAvg:+w.avg.toFixed(1),frameMsP95:+w.p95.toFixed(1),frameMsWorst:+w.worst.toFixed(1),updateMs:+w.upd.toFixed(2),animMs:+w.anim.toFixed(2),renderSubmitMs:+w.render.toFixed(2),loadMs:+w.load.toFixed(2),restMs:+w.rest.toFixed(2),drawCalls:w.calls,triangles:w.tris},
   scene:i?{geometries:i.memory.geometries,textures:i.memory.textures,programs:i.programs?i.programs.length:0}:null,characters:chars(),
   totals:{frames:sums.n,frameMsAvg:sums.n?+(sums.gap/sums.n).toFixed(2):0,updateMsAvg:sums.n?+(sums.upd/sums.n).toFixed(2):0,animMsAvg:sums.n?+(sums.an/sums.n).toFixed(2):0,renderMsAvg:sums.n?+(sums.rn/sums.n).toFixed(2):0,loadMsAvg:sums.n?+(sums.ld/sums.n).toFixed(2):0,worstMs:+sums.max.toFixed(1),hitchesByClass:Object.assign({},counts),longTasks,longTaskMs:+longTaskMs.toFixed(0),longAnimationFrameApi:loafOk,tickSelfMs:+selfMs.toFixed(3)},
   scriptsAvgMs:slotAvg(WIN).slice(0,12),loadingNow:loadingNow(),lastStall:lastStall,assetStalls:stalls.slice(),hitches:hitches(),
   shaderPrograms:{total:i&&i.programs?i.programs.length:0,checkShaderErrors:typeof R3D!=='undefined'&&R3D&&R3D.debug?R3D.debug.checkShaderErrors:null,compiledDuringPlay:progLog.slice()},prime:typeof PRIMEDBG!=='undefined'&&PRIMEDBG?PRIMEDBG.log.slice():null,faults:typeof FAULTDBG!=='undefined'&&FAULTDBG?{ctx:FAULTDBG.ctx.slice(),errs:FAULTDBG.errs.slice(),stalls:FAULTDBG.stall}:null,
   player:typeof PL!=='undefined'?{x:+PL.x.toFixed(2),z:+PL.z.toFixed(2),floor:PL.fl|0,room:room()}:null}}
 /* ---- overlay ---- */
 const box=document.createElement('pre');box.id='perfdiag';
 box.style.cssText='position:fixed;left:6px;top:56px;z-index:2147483000;margin:0;font:600 11px/14px ui-monospace,Menlo,Consolas,monospace;color:#d7f5e0;background:rgba(6,10,14,.78);padding:5px 8px;border-radius:5px;pointer-events:none;white-space:pre;max-width:min(560px,60vw);overflow:hidden;text-shadow:0 1px 0 #000';
 box.textContent='perf: warte auf Frames';(document.body||document.documentElement).appendChild(box);
 let note='',noteT=0;
 const f1=v=>v.toFixed(1),pad=(s,n)=>(s+'        ').slice(0,n);
 function refresh(){const w=windowStats(WIN),i=typeof R3D!=='undefined'&&R3D&&R3D.info?R3D.info:null,c=chars(),ld=loadingNow(),sa=slotAvg(WIN),L=[];
  L.push('PERF ?perf=1  [P] kopiert Bericht'+(note&&P.now()-noteT<4000?'  -> '+note:''));
  L.push('FPS '+f1(w.fps)+'  Frame o '+f1(w.avg)+'  p95 '+f1(w.p95)+'  max '+f1(w.worst)+' ms  (2 s, n='+w.n+')');
  L.push('CPU ms/Frame: Update '+f1(w.upd)+' | Anim '+f1(w.anim)+' | Render '+f1(w.render)+' | Rest '+f1(w.rest)+(w.load>=.05?' | Laden '+f1(w.load):''));
  L.push('Draws '+w.calls+' | Dreiecke '+(w.tris/1000).toFixed(0)+'k'+(i?' | Geo '+i.memory.geometries+' Tex '+i.memory.textures+' Prog '+(i.programs?i.programs.length:0):''));
  L.push('Figuren: '+c.active+' aktiv ('+c.near+' nah) von '+c.total+', System2 '+c.v2);
  L.push('Laden: '+(ld.length?ld.slice(0,3).join(', '):'nichts')+(lastStall.name?' | letzter Stall: '+lastStall.name+' '+lastStall.ms+' ms @'+lastStall.t+'s':''));
  L.push('Skripte ms: '+(sa.filter(s=>s.name!=='render3D'&&s.name!=='worldPre').slice(0,4).map(s=>s.name+' '+s.avg+'/'+s.max).join(' | ')||'-'));
  L.push('Hitches (>'+HITCH+' ms): SCRIPT '+counts.SCRIPT+' ANIM '+counts.ANIM+' RENDER '+counts.RENDER+' LOAD '+counts.LOAD+' GAP '+counts.GAP+' | NAV '+counts.NAV);
  const n=Math.min(8,hCount);for(let j=0;j<n;j++){const h=H[(hHead-1-j+NH*2)%NH];
   L.push(pad(h.t.toFixed(1)+'s',7)+pad(h.cls,7)+pad(h.cls==='NAV'?'hold '+h.gap.toFixed(0)+' ms':h.gap.toFixed(0)+' ms',12)+(h.cls==='NAV'?h.keys+' steht':'u'+h.upd+' a'+h.anim+' r'+h.render+' l'+h.load+' rest'+h.rest+(h.top?' '+h.top:''))+'  '+h.room+' '+h.x+','+h.z+' f'+h.fl)}
  box.textContent=L.join('\n')}
 /* ---- export ---- */
 function toText(){return JSON.stringify(report(),null,1)}
 function copy(){const s=toText();const ok=()=>{note='Bericht kopiert ('+s.length+' Z.)';noteT=P.now()};
  try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(s).then(ok,()=>fb(s));return}}catch(e){}fb(s)}
 function fb(s){try{const t=document.createElement('textarea');t.value=s;t.style.cssText='position:fixed;left:-9999px;top:0';document.body.appendChild(t);t.select();const r=document.execCommand('copy');document.body.removeChild(t);note=r?'Bericht kopiert':'Kopieren nicht moeglich: __perfLog(true) in der Konsole';}catch(e){note='Kopieren nicht moeglich: __perfLog(true) in der Konsole'}noteT=P.now();console.log(s)}
 window.addEventListener('keydown',e=>{if(e.code==='KeyP'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.repeat){const t=e.target;if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.isContentEditable))return;copy()}},{passive:true});
 window.__perfLog=function(asText){return asText?toText():JSON.parse(toText())};
 window.__perfDiag={window:ms=>windowStats(ms||WIN),scripts:ms=>slotAvg(ms||WIN),classify,hitches,report,copy,reset(){hCount=0;hHead=0;nfr=0;head=0;for(const k in counts)counts[k]=0;for(const k in sums)sums[k]=0;stalls.length=0;lastStall={name:'',ms:0,t:0}},slots:SN.slice(),constants:{HITCH,WIN,NAV_HOLD,NAV_MOVE}};
 requestAnimationFrame(tick);
})();

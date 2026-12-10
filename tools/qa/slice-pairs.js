/* Vertical-slice look loop: capture the grading poses P1..P7 (docs/SLICE.md) in ONE browser session and pair each frame
   with its target still (our frame left, target right, same size).

   LOOK EVIDENCE ONLY, never gameplay evidence. Default: the game's own grading switch (sim/wb101-game.js): `?pose=Pn` on the
   first pose of a variant, then window.__poseGo('Pn') in the same page; wait for window.__pose {name, ready}. The game starts
   the guided WB-101 session, hides HUD and cards, P7 opens the tablet. --place falls back to direct camera placement
   (SIMDBG.teleport + pinned yaw/pitch, HUD hidden) for builds without the switch.

   node tools/qa/slice-pairs.js [--loop K | --label NAME] [--variants V1,V2,...] [--only P1,P5] [--place] [--file index.html]
     variant = WxH[:query[:P5+P6]]   e.g. 960x540  ·  960x540:splat=0:P5+P6  ·  1920x1080::P5      (default: 960x540, all poses)
   One browser for all variants (viewport and URL change inside the session). The script takes the V5.1 browser lock itself
   (flock /home/bio-dev/bio-release/v51-browser.lock) and stops capturing at 270 s, so a round never holds the lock over 5 min.
   Output (under /home/bio-dev/bio-release/v5.1/slice/):
     poses/pN-name.png                      latest default frame (960x540, no query) = "Current frame" column of SLICE.md
     poses/loopK/pN-name<tag>.png           every frame of this loop; poses/loopK/stats.json (build, fps, draw calls, triangles)
     pairs/pairN-name-loopK<tag>.jpg        frame | target, tag = -1080 for 1920x1080 and -<query> for a query, e.g. -splat0   */
const fs=require('fs'),path=require('path'),{spawnSync,execFileSync}=require('child_process');
const LOCK='/home/bio-dev/bio-release/v51-browser.lock';
if(!process.env.BIO_V51_LOCKED){const r=spawnSync('flock',[LOCK,process.execPath,__filename,...process.argv.slice(2)],{stdio:'inherit',env:{...process.env,BIO_V51_LOCKED:'1'}});process.exit(r.status==null?1:r.status)}
require('./env.js');/* --root DIR: serve and test another checkout (e.g. the clean candidate worktree); its harness serves DIR/index.html + DIR/assets */
const {open}=require(require('path').join(process.argv.includes('--root')?require('path').resolve(process.argv[process.argv.indexOf('--root')+1]):require('path').resolve(__dirname,'../..'),'sim/test/e2e/harness'));const {PROBE}=require('./probe');
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d},has=k=>process.argv.includes(k);
const SL='/home/bio-dev/bio-release/v5.1/slice',PLACE=has('--place');
const POSES=[ /* id, name, x, z, yaw, pitch (docs/SLICE.md; used only by --place); P6 operator view at WB-101; P7 = P6 + tablet */
 ['P1','entrance',14.6,8.62,Math.PI,-.06],['P2','ppe-lockers',15.2,9.3,Math.PI*.92,-.10],['P3','ppe-exit',15.2,11.3,0.25,-.02],
 ['P4','corridor',14.6,6.4,Math.PI/2,-.04],['P5','wb1-front',-13.5,3.9,0,-.10],['P6','wb1-operator',-13.4,1.3,0.05,-.32],['P7','tablet',-13.4,1.3,0.05,-.32]];
/* --custom 'A1:0,3.5,0,-0.05;D1:10.4,6.1,-1.5708,-0.04' adds extra place-mode cameras (look/perf only; no target pair) */
for(const c of (arg('--custom','')||'').split(';').filter(Boolean)){const [id,v]=c.split(':'),n=v.split(',').map(Number);if(n.length===4&&n.every(Number.isFinite))POSES.push([id,'custom',...n])}
const ONLY=(arg('--only','')||'').split(',').filter(Boolean);
const VARIANTS=(arg('--variants','960x540')).split(',').filter(Boolean).map(v=>{const [sz,q='',ps='']=v.split(':'),[W,H]=sz.split('x').map(Number);
 const tag=(W>=1920?'-1080':W!==960?'-'+W+'x'+H:'')+(q?'-'+q.replace(/[^a-z0-9]+/gi,''):'');return {W,H,q,tag,poses:ps?ps.split('+'):ONLY}});
const lastLoop=()=>{let k=-1;try{for(const f of fs.readdirSync(SL+'/pairs')){const m=f.match(/-loop(\d+)/);if(m)k=Math.max(k,+m[1])}}catch(e){}return k};
const LOOP=arg('--loop')!=null?+arg('--loop'):lastLoop()+1;
const LABEL=arg('--label')||'loop'+LOOP; /* --label base-fe73c3b names a baseline capture instead of a loop */
const LD=SL+'/poses/'+LABEL;fs.mkdirSync(LD,{recursive:true});fs.mkdirSync(SL+'/pairs',{recursive:true});
/* deterministic render tier: high (shadows on), adaptive governor off (webdriver), same in every loop */
const FIX=`;try{Object.defineProperty(navigator,'webdriver',{get:()=>true});localStorage.setItem('pharma-gfx-v1','high')}catch(e){}`;
const HIDE=`(()=>{let s=document.getElementById('slice-hide');if(!s){s=document.createElement('style');s.id='slice-hide';s.textContent='body *{visibility:hidden!important}#c{visibility:visible!important}';document.head.appendChild(s)}return 1})()`;
const SHOW=`(()=>{const s=document.getElementById('slice-hide');if(s)s.remove();return 1})()`;
(async()=>{const T0=Date.now(),left=()=>270000-(Date.now()-T0),R={loop:LOOP,mode:PLACE?'camera placement (look only)':'?pose / __poseGo (look only)',shots:{}};
 const h=await open({out:LD,file:arg('--file','index.html')}),{js,wait,sleep,key,cdp}=h;
 const budget=()=>Math.max(10000,left()-15000);
 const frames=async n=>{const f0=await js('window.__gl.frames');await wait(async()=>(await js('window.__gl.frames'))>=f0+n,n+' frames',budget())};
 /* perf per pose: fps, mean frame ms, longest frame gap (rAF) over a 4 s window, draw calls and triangles per frame (PROBE counters) */
 const stats=()=>js(`new Promise(r=>{const g=window.__gl,a={c:g.calls,t:g.tris,f:g.frames},t0=performance.now();let last=t0,gap=0,on=true;const f=n=>{gap=Math.max(gap,n-last);last=n;if(on)requestAnimationFrame(f)};requestAnimationFrame(f);
   setTimeout(()=>{on=false;const df=g.frames-a.f,dt=performance.now()-t0;r({fps:+(df/(dt/1000)).toFixed(2),frameMs:df?Math.round(dt/df):null,maxGapMs:Math.round(gap),calls:df?Math.round((g.calls-a.c)/df):0,tris:df?Math.round((g.tris-a.t)/df):0})},${+arg('--window',4000)})})`);/* --window ms: longer windows reduce the 1-frame quantisation at ~1 fps */
 const pin=(x,z,ry,pt)=>js(`(()=>{clearInterval(window.__pin);SIMDBG.teleport({x:${x},z:${z},fl:0},${ry});SIMDBG.PL.pt=${pt};window.__pin=setInterval(()=>{SIMDBG.PL.ry=${ry};SIMDBG.PL.pt=${pt}},10);return 1})()`);
 const capture=async(V,id,name)=>{const base=id.toLowerCase()+'-'+name,f=path.join(LD,base+V.tag+'.png');const r=await cdp('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(f,Buffer.from(r.data,'base64'));
  if(!V.tag&&!arg('--label'))fs.copyFileSync(f,path.join(SL,'poses',base+'.png'));
  const t=path.join(SL,'targets','t'+id.slice(1)+'-'+name+'.jpg'),p=path.join(SL,'pairs','pair'+id.slice(1)+'-'+name+'-'+LABEL+V.tag+'.jpg');
  if(fs.existsSync(t)){execFileSync('ffmpeg',['-loglevel','error','-y','-i',f,'-i',t,'-filter_complex',`[0]scale=${V.W}:${V.H}[a];[1]scale=${V.W}:${V.H}[b];[a][b]hstack`,'-q:v','3',p]);return p}return f};
 const fp=()=>wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'first person',budget());
 try{
  await cdp('Page.enable');await cdp('Page.addScriptToEvaluateOnNewDocument',{source:PROBE+FIX});
  for(const V of VARIANTS){await h.viewport(V.W,V.H);let fresh=true;
   if(PLACE){await h.load(true,V.q?'?'+V.q:'');await h.tap('#gt-go');await fp();await sleep(1500);if(await js('document.querySelector("#app").classList.contains("tab-on")')){await key('Escape');await sleep(600)}}
   for(let [id,name,x,z,ry,pt] of POSES){if(V.poses.length&&!V.poses.includes(id))continue;const k=id+V.tag;if(left()<20000){R.shots[k]={skipped:'time budget'};console.log(k,'SKIPPED time budget');continue}
    try{
     if(!PLACE){/* first pose of a variant loads the page with ?pose=; later poses switch in the page (no reload) */
      if(fresh){await cdp('Page.navigate',{url:h.url+'?pose='+id+(V.q?'&'+V.q:'')});fresh=false}else await js('(window.__poseGo('+JSON.stringify(id)+'),1)');
      await wait(()=>js('!!window.__pose&&window.__pose.name==='+JSON.stringify(id)+'&&window.__pose.ready===true'),'pose '+id+' ready',budget());await sleep(800)}
     else{/* P6/P7: the same standing spot the game's pose switch uses (plate hotspot of the 3D station), when the build has it */
      if(id==='P6'){await js(SHOW);if(await js('typeof wb101Launch==="function"')){await js('(wb101Launch("guided"),1)');await fp()}/* builds before WB-101 (fe73c3b): the same camera on the old booth */await sleep(1500);if(await js('!document.querySelector("#card").hidden'))await key('Escape');/* the station spot exists once WB-101 is launched (HSI wb:plate); fall back to the table pose on older builds */const sp=await js('(()=>{try{const h=(typeof HSI!=="undefined")&&(HSI["wb:plate"]||HSI["wb:terminal"]);if(!h||typeof hsSpot!=="function")return null;const s=hsSpot(h);return s?[s.x,s.z,s.ry,s.pt]:null}catch(e){return null}})()');if(sp){[x,z,ry,pt]=sp;R.stationSpot=sp}else R.stationSpot=null;await pin(x,z,ry,pt)}
      else if(id!=='P7')await pin(x,z,ry,pt);
      if(id==='P7'){await js(SHOW);await key('Tab');await wait(()=>js('(()=>{const b=document.querySelector("#ttabs [data-tt]");if(!b)return false;const r=b.getBoundingClientRect();return r.width>0&&r.top>=0&&r.bottom<=innerHeight})()'),'tablet in view',budget());await sleep(1200)}
      else await js(HIDE)}
     if(!R.build)R.build=await js('(document.querySelector("meta[name=bio-build]")||{}).content||""');
     await frames(4);const st=await stats();
     /* ?prof=1 builds: per-stage frame cost from GPROF.fr [t,preMs,mrgMs,renderMs,gpuMs,calls,tris] (median of the last frames) + top draw contributors; diagnostics only */
     const gp=await js('(()=>{const G=window.GPROF;if(!G||!G.on||!G.fr||!G.fr.length)return null;const fr=G.fr.slice(-12),med=i=>{const v=fr.map(f=>f[i]).filter(x=>x!=null).sort((a,b)=>a-b);return v.length?Math.round(v[v.length>>1]*10)/10:null};return {n:fr.length,preMs:med(1),mrgMs:med(2),renderMs:med(3),gpuMs:med(4),calls:med(5),tris:med(6),top:G.top?G.top(10):null,why:G.why?G.why():null}})()').catch(()=>null);if(gp)st.gprof=gp;
     const mb=await js('(()=>{const m=window.__marble;if(!m)return null;const o={};for(const k of ["on","n","total","tier","cap","sortMs","sortMaxMs","sorts","overdraw","loadMs","maxFrameMs","worker"])if(m[k]!==undefined)o[k]=m[k];return o})()').catch(()=>null);if(mb)st.marble=mb;
     const pose=PLACE?null:JSON.parse(await js('JSON.stringify(window.__pose)'));const out=await capture(V,id,name);
     R.shots[k]={pose:id,name,size:V.W+'x'+V.H,query:V.q,...st,camera:pose||[x,z,ry,pt],out};console.log(k,name,V.W+'x'+V.H,V.q||'-',JSON.stringify(st),out)
    }catch(e){R.shots[k]={error:String(e.message||e).split('\n')[0].slice(0,200)};console.log(k,'ERROR',R.shots[k].error)}}}
  await js('(clearInterval(window.__pin),1)').catch(()=>{});R.errors=h.errors.slice(0,20);
  R.loadErrors=await js(`performance.getEntriesByType('resource').filter(e=>e.responseStatus>=400||(e.transferSize===0&&e.decodedBodySize===0&&e.responseStatus===0&&!/^data:|^blob:/.test(e.name))).map(e=>({u:e.name.replace(location.origin,''),s:e.responseStatus})).slice(0,20)`).catch(e=>['n/a '+e.message]);R.external=h.external.slice(0,10);
 }catch(e){R.fatal=String(e.stack||e).slice(0,600);console.error(R.fatal)}
 R.seconds=Math.round((Date.now()-T0)/1000);const sf=path.join(LD,'stats.json');let prev={};try{prev=JSON.parse(fs.readFileSync(sf,'utf8'))}catch(e){}
 /* several rounds of the same loop merge into one stats.json */
 fs.writeFileSync(sf,JSON.stringify({...prev,...R,shots:{...(prev.shots||{}),...R.shots},rounds:[...(prev.rounds||[]),{build:R.build,seconds:R.seconds,variants:VARIANTS.map(v=>v.W+'x'+v.H+(v.q?':'+v.q:'')),errors:R.errors}]},null,1));
 console.log('build',R.build,'stats',sf,R.seconds+'s');await h.close();process.exit(R.fatal?1:0)})();

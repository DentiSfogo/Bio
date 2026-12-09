/* Marble WB1 splat shell ON vs OFF, same cameras, one browser session (LOOK + perf evidence, placed cameras, not gameplay evidence).
   Frames: P5, P6 (game pose switch) and W1 = walk-in at the WB1 bay (x -12.85, z 4.3, ry 0, pt -0.08; eye height is the player's).
   For each of ?splat=1 and ?splat=0 (both with &perf=1): window.__marble, window.__perf, PROBE calls/tris/fps/max frame gap.
   node tools/qa/slice-marble.js --label before|after [--root DIR] [--file index.html] [--extra "&post=1"]
   -> /home/bio-dev/bio-release/v5.1/slice/marble/<label>/{P5,P6,W1}-splat{1,0}.png, pair-{P5,P6,W1}.jpg (ON | OFF), marble.json   */
const fs=require('fs'),path=require('path'),{spawnSync,execFileSync}=require('child_process');
const LOCK='/home/bio-dev/bio-release/v51-browser.lock';
if(!process.env.BIO_V51_LOCKED){const r=spawnSync('flock',[LOCK,process.execPath,__filename,...process.argv.slice(2)],{stdio:'inherit',env:{...process.env,BIO_V51_LOCKED:'1'}});process.exit(r.status==null?1:r.status)}
require('./env.js');
const {open}=require(path.join(process.argv.includes('--root')?path.resolve(process.argv[process.argv.indexOf('--root')+1]):path.resolve(__dirname,'../..'),'sim/test/e2e/harness'));
const {PROBE}=require('./probe');
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d};
const LABEL=arg('--label','before'),OUT='/home/bio-dev/bio-release/v5.1/slice/marble/'+LABEL,EXTRA=arg('--extra','');fs.mkdirSync(OUT,{recursive:true});
const FIX=`;try{Object.defineProperty(navigator,'webdriver',{get:()=>true});localStorage.setItem('pharma-gfx-v1','high')}catch(e){}`;
const W1=[-12.85,4.3,0,-.08];
(async()=>{const T0=Date.now(),R={label:LABEL,shots:{}};
 const h=await open({out:OUT,file:arg('--file','index.html')}),{js,wait,sleep,cdp}=h;
 const left=()=>285000-(Date.now()-T0),budget=()=>Math.max(10000,left()-10000);
 const frames=async n=>{const f0=await js('window.__gl.frames');await wait(async()=>(await js('window.__gl.frames'))>=f0+n,n+' frames',budget())};
 const stats=()=>js(`new Promise(r=>{const g=window.__gl,a={c:g.calls,t:g.tris,f:g.frames},t0=performance.now();let last=t0,gap=0,on=true;const f=n=>{gap=Math.max(gap,n-last);last=n;if(on)requestAnimationFrame(f)};requestAnimationFrame(f);
   setTimeout(()=>{on=false;const df=g.frames-a.f,dt=performance.now()-t0;r({fps:+(df/(dt/1000)).toFixed(2),frameMs:df?Math.round(dt/df):null,maxGapMs:Math.round(gap),calls:df?Math.round((g.calls-a.c)/df):0,tris:df?Math.round((g.tris-a.t)/df):0})},4000)})`);
 const read=()=>js(`(()=>{const c=o=>{try{return JSON.parse(JSON.stringify(o))}catch(e){return String(o)}};const ov=[...document.querySelectorAll('body *')].find(e=>/Marble WB1/.test(e.textContent||'')&&e.children.length<12);
   return {marble:c(window.__marble),perf:c(window.__perf),overlay:ov?(ov.innerText||'').replace(/\\s+/g,' ').slice(0,300):null,mrg:c(window.MRGDBG),cull:c(window.CULLDBG)}})()`);
 const shot=async nm=>{const f=path.join(OUT,nm+'.png');const r=await cdp('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(f,Buffer.from(r.data,'base64'));return f};
 try{
  await h.viewport(960,540);await cdp('Page.enable');await cdp('Page.addScriptToEvaluateOnNewDocument',{source:PROBE+FIX});await h.load(true);
  /* variant tokens: 0 | 1 | capN (= splat=1&splatcap=N), optional :P5+P6+W1 frame list; in priority order, skipped when the time budget runs out */
  for(const tok of arg('--splats','cap5000,cap15000:P5,1,0').split(',')){const [sp,fl]=tok.split(':'),cap=/^cap(\d+)$/.exec(sp),q=cap?'splat=1&splatcap='+cap[1]+'&splatn='+cap[1]:'splat='+sp,ids=fl?fl.split('+'):['P5','P6','W1'];
   if(left()<60000){for(const id of ids)R.shots[id+'-splat'+sp]={skipped:'time budget'};console.log(tok,'SKIPPED time budget');continue}
   await cdp('Page.navigate',{url:h.url+'?pose=P5&perf=1&'+q+EXTRA});
   for(const id of ids){const k=id+'-splat'+sp;if(left()<25000){R.shots[k]={skipped:'time budget'};console.log(k,'SKIPPED');continue}
    try{
     if(id==='P6'&&ids.indexOf('P6')>0||id==='P6'&&ids[0]!=='P5')await js('(window.__poseGo("P6"),1)');else if(id==='P6')await js('(window.__poseGo("P6"),1)');
     if(id!=='W1')await wait(()=>js(`!!window.__pose&&window.__pose.name==="${id}"&&window.__pose.ready===true`),id+' ready',budget());
     else await js(`(()=>{clearInterval(window.__pin);window.__pin=setInterval(()=>{PL.x=${W1[0]};PL.z=${W1[1]};PL.fl=0;PL.ry=${W1[2]};PL.pt=${W1[3]};PL.st=null},10);return 1})()`);
     if(!R.build)R.build=await js('(document.querySelector("meta[name=bio-build]")||{}).content||""');
     await sleep(6000);/* batching and splat sort settle (World: about 3.5 s after a view change) */await frames(3);
     const st=await stats(),rd=await read(),f=await shot(k);R.shots[k]={...st,...rd,file:f};console.log(k,JSON.stringify(st),JSON.stringify(rd.marble),rd.overlay||'')
    }catch(e){R.shots[k]={error:String(e.message).split('\n')[0].slice(0,200)};console.log(k,'ERROR',R.shots[k].error)}}
   await js('(clearInterval(window.__pin),1)').catch(()=>{})}
  R.errors=h.errors.slice(0,20);
 }catch(e){R.fatal=String(e.stack||e).slice(0,600);console.error('FATAL',R.fatal)}
 for(const id of ['P5','P6','W1'])for(const on of ['1','cap15000','cap5000']){const a=path.join(OUT,id+'-splat'+on+'.png'),b=path.join(OUT,id+'-splat0.png');
  if(fs.existsSync(a)&&fs.existsSync(b))execFileSync('ffmpeg',['-loglevel','error','-y','-i',a,'-i',b,'-filter_complex','[0][1]hstack','-q:v','3',path.join(OUT,'pair-'+id+(on==='1'?'':'-'+on)+'.jpg')])}
 R.seconds=Math.round((Date.now()-T0)/1000);fs.writeFileSync(path.join(OUT,'marble.json'),JSON.stringify(R,null,1));console.log('build',R.build,'marble',path.join(OUT,'marble.json'),R.seconds+'s');
 await h.close();process.exit(R.fatal?1:0)})();

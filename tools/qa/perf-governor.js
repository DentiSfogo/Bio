/* Checks the adaptive quality governor of sim/perf.js by feeding it synthetic frame-rate windows
   (no timing on this slow software renderer is involved) and inspecting what it does to the renderer.
   node tools/qa/perf-governor.js */
const {loadPlaywright,ARGS,ROOT}=require('./env.js'),{start}=require('./serve.js'),{PROBE,LITE}=require('./probe.js');
(async()=>{const {chromium}=loadPlaywright(),s=await start(ROOT),b=await chromium.launch({headless:true,args:ARGS}),p=await b.newPage({viewport:{width:480,height:300},deviceScaleFactor:2});
 const errs=[],fails=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',c=>{if(c.type()==='error')errs.push('console: '+c.text().slice(0,200))});
 const ok=(c,m)=>{if(!c){fails.push(m);console.log('FAIL',m)}else console.log('ok  ',m)};
 const st=()=>p.evaluate(()=>{const S=PERFDBG.S,r=window.__R3D,sun=window.__scene.children.find(o=>o.isDirectionalLight);return {tier:S.tier,ups:S.ups,downs:S.downs,pr:r.getPixelRatio(),type:r.shadowMap.type,auto:r.shadowMap.autoUpdate,size:sun.shadow.mapSize.x,ls:localStorage.getItem('pharma-gfx-v1')}});
 const feed=(fps,n,ms=2000)=>p.evaluate(([f,n,ms])=>{for(let i=0;i<n;i++)PERFDBG.feed(f,ms)},[fps,n,ms]);
 try{await p.addInitScript(PROBE);await p.addInitScript(LITE);await p.goto(s.url+'?gfx=auto&fps=1');
  await p.waitForFunction('!!window.SIMDBG&&!document.querySelector("#load")&&window.PERFDBG',null,{timeout:180000});
  await p.evaluate('PERFDBG.S.freeze=true');let a=await st();console.log(JSON.stringify(a));
  ok(a.tier==='high'&&a.auto===false&&a.size===2048&&a.type===2,'starts high, shadow autoUpdate off, 2048 PCFSoft');
  ok(await p.evaluate('!!document.querySelector("#perfro")'),'readout present with ?fps=1');
  await feed(30,1);a=await st();ok(a.tier==='high','one slow window does not step down');
  await feed(50,1);await feed(30,1);a=await st();ok(a.tier==='high','non-consecutive slow windows do not step down');
  await feed(30,2);a=await st();ok(a.tier==='medium'&&a.size===1024&&a.type===1&&a.pr<=1.25&&a.ls==='medium','two slow windows -> medium (1024, PCF, pr<=1.25), remembered');
  await feed(30,2);a=await st();ok(a.tier==='low'&&a.pr===1&&a.ls==='low','two more -> low (pr 1), remembered');
  await feed(30,4);a=await st();ok(a.tier==='low','cannot go below low');
  await feed(60,9);a=await st();ok(a.tier==='low','18 s above 57 fps is not enough');
  await feed(60,1);a=await st();ok(a.tier==='medium'&&a.ups===1,'20 s above 57 fps -> up one tier');
  await feed(58,5);await feed(50,1);await feed(60,9);a=await st();ok(a.tier==='medium','a window between 40 and 57 resets the 20 s clock');
  await feed(60,1);a=await st();ok(a.tier==='high'&&a.ups===2,'second step up -> high');
  await feed(30,2);a=await st();ok(a.tier==='medium','step down again after the ups');
  await feed(60,30);a=await st();ok(a.tier==='medium'&&a.ups===2,'never more than two ups per session');
  await p.reload();await p.waitForFunction('!!window.SIMDBG&&!document.querySelector("#load")&&window.PERFDBG',null,{timeout:180000});
  a=await st();ok(a.tier==='medium','new session starts at the remembered tier (medium)');
  await p.goto(s.url+'?gfx=high');await p.waitForFunction('!!window.SIMDBG&&!document.querySelector("#load")&&window.PERFDBG',null,{timeout:180000});
  a=await st();await feed(30,4);const b2=await st();ok(a.tier==='high'&&b2.tier==='high','?gfx=high pins the tier');
  ok(!errs.length,'no console/page errors '+JSON.stringify(errs));
 }finally{await b.close();await s.close()}
 console.log(fails.length?'FAILED '+fails.length:'ALL PASSED');process.exit(fails.length?1:0)})().catch(e=>{console.error(e);process.exit(1)});

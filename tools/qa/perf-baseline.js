/* Measures what the renderer really does. Real click on the title button; no game state is forced.
   node tools/qa/perf-baseline.js [--lite] [WxH]   */
const {loadPlaywright,ARGS,ROOT}=require('./env.js'),{start}=require('./serve.js'),{PROBE,LITE,fpsWindow}=require('./probe.js');
(async()=>{const lite=process.argv.includes('--lite'),m=(process.argv.find(a=>/^\d+x\d+$/.test(a))||'1280x800').split('x').map(Number);
 const {chromium}=loadPlaywright(),s=await start(ROOT),b=await chromium.launch({headless:true,args:ARGS}),p=await b.newPage({viewport:{width:m[0],height:m[1]}});
 const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',c=>{if(c.type()==='error')errs.push('console: '+c.text().slice(0,200))});
 try{await p.addInitScript(PROBE);if(lite)await p.addInitScript(LITE);await p.goto(s.url);
  await p.waitForFunction('!!window.SIMDBG&&!document.querySelector("#load")',null,{timeout:180000});await p.waitForTimeout(15000);
  const out={mode:lite?'lite (test-side)':'full quality',viewport:m.join('x'),title:await fpsWindow(p,8000)};
  await p.click('#gt-go',{timeout:120000});await p.waitForFunction('SIMDBG.GM.started',null,{timeout:120000});await p.waitForTimeout(8000);
  out.firstPersonSpawn=await fpsWindow(p,8000);out.errors=errs;console.log(JSON.stringify(out,null,1));
 }finally{await b.close();await s.close()}})().catch(e=>{console.error(e);process.exit(1)});

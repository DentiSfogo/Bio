/* Preview smoke test: loads the build exactly as the public preview serves it (through tools/preview/serve.js, with its CSP),
   waits for the game to finish loading, enters the title screen and reports page errors and CSP violations.
   Run: flock /home/bio-dev/bio-release/v51-browser.lock node tools/preview/smoke.js [url]   (default http://127.0.0.1:8088/) */
const {loadPlaywright,ARGS}=require('../qa/env.js');
const url=process.argv[2]||'http://127.0.0.1:8088/';
(async()=>{
 const {chromium}=loadPlaywright(),t0=Date.now(),br=await chromium.launch({headless:true,args:ARGS});
 const page=await br.newPage({viewport:{width:960,height:540},deviceScaleFactor:1}),errs=[],csp=[];
 page.on('pageerror',e=>errs.push(String(e).slice(0,300)));
 page.on('console',m=>{const t=m.text();if(/Content Security Policy|Refused to/i.test(t))csp.push(t.slice(0,300))});
 let ok=false,why='';
 try{
  const r=await page.goto(url,{timeout:120000});
  if(!r||r.status()!==200)throw new Error('HTTP '+(r&&r.status()));
  await page.waitForFunction('!!window.SIMDBG&&!document.querySelector("#load")',null,{timeout:300000});
  const title=await page.evaluate(()=>({title:document.title,build:(document.querySelector('meta[name="bio-build"]')||{}).content||'',canvas:!!document.querySelector('canvas')}));
  console.log('loaded in',((Date.now()-t0)/1000).toFixed(0),'s',JSON.stringify(title));
  await page.screenshot({path:'/home/bio-dev/bio-release/v5.1/m1/preview-smoke.png'});
  ok=title.canvas&&!errs.length&&!csp.length;why=errs.length?'page errors':csp.length?'CSP violations':title.canvas?'':'no canvas';
 }catch(e){why=String(e).slice(0,300)}
 for(const e of errs)console.log('pageerror:',e);for(const c of csp)console.log('csp:',c);
 console.log(ok?'PREVIEW SMOKE PASS':'PREVIEW SMOKE FAIL - '+why);
 await br.close();process.exit(ok?0:1);
})();

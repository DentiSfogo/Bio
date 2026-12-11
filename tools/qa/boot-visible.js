#!/usr/bin/env node
/* Boot overlay check on a live URL (owner 2026-12-11 Safari: after loading the game appeared, then the loading screen came back at the
   last percent with audio running underneath). Opens <url> in a fresh profile (BIO_BROWSER=webkit|chromium), waits for __boot.done,
   then samples for 4 s: #boot computed display/opacity and which element is on top in the middle of the screen. FAIL if #boot is visible
   or on top after ready, or if the boot failed. Screenshot at the end.
   Needs the v51 browser lock:  flock /home/bio-dev/bio-release/v51-browser.lock node tools/qa/boot-visible.js <url> <outdir> */
const fs=require('fs'),path=require('path'),{launchBrowser}=require('./env');
const URL_=process.argv[2],OUT=path.resolve(process.argv[3]||'/tmp/boot-visible'),B=process.env.BIO_BROWSER||'chromium';
(async()=>{fs.mkdirSync(OUT,{recursive:true});const br=await launchBrowser(),ctx=await br.newContext({viewport:{width:1280,height:720}}),pg=await ctx.newPage();
 const errs=[];pg.on('pageerror',e=>errs.push(String(e.message||e).slice(0,200)));const t0=Date.now();let R={url:URL_,browser:B};
 try{await pg.goto(URL_,{waitUntil:'domcontentloaded',timeout:240000});
  await pg.waitForFunction(()=>window.__boot&&(window.__boot.done||window.__boot.failed),null,{timeout:300000,polling:500});
  R.readyS=Math.round((Date.now()-t0)/100)/10;R.boot=await pg.evaluate(()=>({done:!!__boot.done,failed:!!__boot.failed,stage:__boot.stage,px:document.getElementById('boot').className}));
  const S=[];for(let i=0;i<8;i++){await pg.waitForTimeout(500);S.push(await pg.evaluate(()=>{const b=document.getElementById('boot'),cs=b?getComputedStyle(b):null,top=document.elementFromPoint(innerWidth/2,innerHeight/2);
   return {disp:cs&&cs.display,op:cs&&cs.opacity,htmlBoot:document.documentElement.classList.contains('boot'),onTop:top?(top.closest('#boot')?'BOOT':(top.id||top.tagName)):null}}))}
  R.samples=S;R.bootVisibleAfter=S.slice(1).some(s=>s.disp!=='none'&&s.op!=='0')||S.some(s=>s.onTop==='BOOT');
  await pg.screenshot({path:path.join(OUT,B+'-after-ready.png')});
 }catch(e){R.abort=String(e.message||e).slice(0,300)}
 R.pageErrors=errs;R.ok=!R.abort&&R.boot&&R.boot.done&&!R.boot.failed&&!R.bootVisibleAfter&&!errs.length;
 fs.writeFileSync(path.join(OUT,B+'.json'),JSON.stringify(R,null,1));
 console.log(B+' '+(R.ok?'PASS':'FAIL')+' ready '+R.readyS+'s boot '+JSON.stringify(R.boot)+' visibleAfter '+R.bootVisibleAfter+' last '+JSON.stringify(R.samples&&R.samples[R.samples.length-1])+' errors '+errs.length+(R.abort?' ABORT '+R.abort:''));
 await br.close();process.exit(R.ok?0:1)})();

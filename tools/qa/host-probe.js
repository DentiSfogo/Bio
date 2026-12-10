#!/usr/bin/env node
/* How a page behaves on a given host: boots to the title screen, then reports the exterior module's state and everything the
   browser complained about (console errors, which include failed requests; uncaught errors; HTTP status >= 400).
     flock -w 600 /home/bio-dev/bio-release/v51-browser.lock timeout 240 node tools/qa/host-probe.js <url> [out.json]
   Made to show the two cases of a published page: a preview server without the model routes (the page must ask /health, request
   no model file, keep its first exterior and log nothing) and a server that has them (the site is fetched and mounted).
   No game input, no gameplay evidence. Exit 1 on any console error, uncaught error, HTTP error or an aborted boot. */
const fs=require('fs'),{loadPlaywright,ARGS}=require('./env.js');
const url=process.argv[2],out=process.argv[3];if(!url){console.error('usage: host-probe.js <url> [out.json]');process.exit(2)}
(async()=>{const {chromium}=loadPlaywright(),br=await chromium.launch({headless:true,args:ARGS}),page=await br.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
 const R={url,consoleErrors:[],pageErrors:[],failed:[],httpErrors:[],requests:[]},rel=u=>u.replace(/^https?:\/\/[^/]+/,'');
 page.on('console',m=>{if(m.type()==='error')R.consoleErrors.push(m.text().slice(0,240))});page.on('pageerror',e=>R.pageErrors.push(String(e).slice(0,240)));
 page.on('requestfailed',q=>R.failed.push(rel(q.url()).slice(0,120)+' '+((q.failure()||{}).errorText||'')));
 page.on('response',r=>{if(/^(data|blob):/.test(r.url()))return;R.requests.push(r.status()+' '+rel(r.url()).slice(0,80));if(r.status()>=400)R.httpErrors.push(r.status()+' '+rel(r.url()).slice(0,120))});
 try{await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>!!window.SIMDBG&&!!document.querySelector('#gt-go')&&!document.querySelector('#load'),null,{timeout:170000});
  await page.waitForFunction(()=>{const s=window.CAMPUSDBG&&CAMPUSDBG.state();return !!s&&(s.ok||!!s.err||!!s.off||!s.on)},null,{timeout:40000});await page.waitForTimeout(2500);
  R.campus=await page.evaluate(()=>{const s=CAMPUSDBG.state();return {on:s.on,ok:s.ok,err:s.err,off:s.off,src:s.src,meshes:s.stats&&s.stats.meshes,old:s.old,slab:s.slab,glass:s.glass}});
  R.stamp=await page.evaluate(()=>{const m=document.querySelector('meta[name="bio-host"]');return m?m.content:null});R.build=await page.evaluate(()=>(document.querySelector('meta[name=bio-build]')||{}).content||'');
 }catch(e){R.abort=String(e&&e.message||e).split('\n')[0].slice(0,300)}
 await br.close();const bad=R.abort||R.consoleErrors.length||R.pageErrors.length||R.failed.length||R.httpErrors.length;
 console.log('host',url,'| stamp',R.stamp,'| campus',JSON.stringify(R.campus),'| requests',R.requests.join(', '));
 console.log('console errors',R.consoleErrors.length,JSON.stringify(R.consoleErrors.slice(0,5)),'| uncaught',R.pageErrors.length,JSON.stringify(R.pageErrors.slice(0,3)),'| failed requests',JSON.stringify(R.failed.slice(0,5)),'| http errors',JSON.stringify(R.httpErrors.slice(0,5)),R.abort?'| ABORT '+R.abort:'');
 if(out)fs.writeFileSync(out,JSON.stringify(R,null,1));process.exit(bad?1:0)})();

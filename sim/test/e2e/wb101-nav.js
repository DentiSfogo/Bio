/* Dump of the real collision geometry and hotspot standing spots of the WB-101 route (no input, observation only) + NAVDBG.audit().
   Output: /home/bio-dev/bio-release/v5.1/m1/game/nav-dump.json, analysed offline by node sim/test/nav-analyze.js.
   Run: node build.js && flock /home/bio-dev/bio-release/v51-browser.lock node sim/test/e2e/wb101-nav.js */
const fs=require('node:fs');
const {loadPlaywright,ARGS}=require('../../../tools/qa/env.js'),{start}=require('../../../tools/qa/serve.js'),{LITE}=require('../../../tools/qa/probe.js');
const OUT='/home/bio-dev/bio-release/v5.1/m1/game/';fs.mkdirSync(OUT,{recursive:true});
(async()=>{const srv=await start(),{chromium}=await loadPlaywright();
 const br=await chromium.launch({headless:true,args:ARGS}),page=await br.newPage({viewport:{width:640,height:360}});page.setDefaultTimeout(240000);
 await page.addInitScript(LITE);await page.addInitScript(()=>{try{localStorage.clear()}catch(e){}});
 try{await page.goto(srv.url+(process.env.NAVQ||''));await page.waitForFunction('!!window.SIMDBG&&!document.querySelector("#load")',null,{timeout:240000});
  await page.evaluate('wb101Launch("guided")');await page.waitForFunction('WBGDBG.WBG.on',null,{timeout:120000});
  const t0=Date.now();await page.waitForTimeout(25000);   /* art props (GLB colliders) arrive asynchronously */
  const d=await page.evaluate(()=>{const N=WBGDBG.NAV,hs=SIMDBG.HS.filter(h=>!h.dyn&&!h.npc).map(h=>{const q=WBGDBG.hsPos(h),s=GTADBG.spot(h);return {id:h.id,fl:h.fl,x:q.x,y:q.y,z:q.z,sx:s.x,sz:s.z}});
   const a=NAVDBG.audit();return {nav:N.map(n=>({b:n.b,r:n.r,c:n.c})),hs,audit:a,door:WBGDBG.wbDoorState(),pl:{x:SIMDBG.PL.x,z:SIMDBG.PL.z}}});
  fs.writeFileSync(OUT+'nav-dump.json',JSON.stringify(d));console.log('nav dump',d.nav[0].r.length,'rects',d.hs.length,'hotspots; audit',JSON.stringify(d.audit),'waited',Date.now()-t0,'ms')}
 finally{await br.close();srv.close&&srv.close()}})().catch(e=>{console.error(e);process.exit(1)});

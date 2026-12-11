/* Exterior campus on a deployed preview (default the live :8088 page): start the game with a real click, wait until sim/campus-world.js
   reports loaded / failed / switched off, and record how it got the model (file route vs embedded), the HTTP answer of assets/world/campus.glb,
   page and console errors, the build, and a screenshot of the player's start view (real camera) — plus one CAMPUSDBG.view shot that is a
   debug viewpoint, labelled as such, not gameplay evidence. BIO_BROWSER=webkit|chromium (tools/qa/env.js). Run under the v51 browser lock.
   Usage: node tools/qa/live-campus.js [url] [outdir] */
const fs=require('fs'),path=require('path');const {launchBrowser}=require('./env.js');
const URL=process.argv[2]||'http://167.233.89.220:8088/',OUT=process.argv[3]||'/home/bio-dev/bio-release/v5.1/campus-live',B=process.env.BIO_BROWSER||'chromium';
(async()=>{fs.mkdirSync(OUT,{recursive:true});const R={browser:B,url:URL,errors:[],console:[],campusReq:[]};const t0=Date.now();let br;
 try{br=await launchBrowser();const pg=await br.newPage({viewport:{width:1280,height:720}});
  pg.on('pageerror',e=>R.errors.push(String(e).slice(0,200)));pg.on('console',m=>{if(m.type()==='error')R.console.push(m.text().slice(0,160))});
  pg.on('response',r=>{if(/assets\/world\//.test(r.url()))R.campusReq.push({url:r.url().replace(/^https?:\/\/[^/]+/,''),status:r.status()})});
  pg.on('requestfailed',r=>{if(/assets\/world\//.test(r.url()))R.campusReq.push({url:r.url().replace(/^https?:\/\/[^/]+/,''),failed:r.failure()&&r.failure().errorText})});
  await pg.goto(URL,{timeout:120000});await pg.waitForSelector('#gt-go',{timeout:240000});
  await pg.click('#gt-go');await pg.waitForFunction(()=>window.SIMDBG&&SIMDBG.GM.started&&document.querySelector('#app').dataset.view==='fp',null,{timeout:300000});R.startS=Math.round((Date.now()-t0)/1000);
  await pg.waitForFunction(()=>{const C=window.CAMPUSDBG&&CAMPUSDBG.CAMPUS;return !C||C.ok||C.err||C.off},null,{timeout:180000,polling:500});
  R.campus=await pg.evaluate(()=>{const C=window.CAMPUSDBG&&CAMPUSDBG.CAMPUS;if(!C)return null;return {ok:!!C.ok,src:C.src||null,err:C.err||null,off:C.off||null,stats:C.stats||null,inScene:!!(C.g&&C.g.parent)}});
  R.campusS=Math.round((Date.now()-t0)/1000);R.build=await pg.evaluate(()=>fetch('build.json').then(r=>r.json()).then(j=>j.build).catch(()=>null));
  await pg.waitForTimeout(3000);await pg.screenshot({path:path.join(OUT,B+'-start-view.png')});
  if(R.campus&&R.campus.ok&&typeof (await pg.evaluate(()=>window.CAMPUSDBG&&typeof CAMPUSDBG.view))==='string'){
   R.debugView=await pg.evaluate(()=>{try{const v=CAMPUSDBG.views?Object.keys(CAMPUSDBG.views())[0]:null;if(typeof CAMPUSDBG.view==='function'){CAMPUSDBG.view(v||undefined);return v||'default'}}catch(e){return 'error '+String(e).slice(0,80)}return null});
   await pg.waitForTimeout(4000);await pg.screenshot({path:path.join(OUT,B+'-DEBUG-campus-view.png')})}
 }catch(e){R.abort=String(e).slice(0,300)}finally{if(br)await br.close()}
 R.totalS=Math.round((Date.now()-t0)/1000);fs.writeFileSync(path.join(OUT,B+'.json'),JSON.stringify(R,null,1));console.log(JSON.stringify(R));
 process.exit(R.abort||R.errors.length||!R.campus||!R.campus.ok?1:0)})();

/* bounded WebKit smoke (Playwright WebKit/WPE on the VPS, NOT Safari): load a URL (default live preview), start, real W key, report errors / WebGL / build.
   Needs ~/.local/webkit-libs/bin/wk_run.sh (user-local noble libs, no root; see docs/PROGRESS.md 2026-12-11). Run under the v51 browser lock. */
const {webkit}=require('/home/bio-dev/.nvm/versions/node/v24.23.0/lib/node_modules/@playwright/cli/node_modules/playwright-core');
(async()=>{const t0=Date.now(),R={errors:[],console:[]};let br;
 try{br=await webkit.launch({headless:true,executablePath:process.env.HOME+'/.local/webkit-libs/bin/wk_run.sh'});const pg=await br.newPage({viewport:{width:1280,height:720}});await pg.addInitScript(()=>{window.__errs=[];const ce=console.error;console.error=function(...a){try{for(const x of a)if(x&&x.stack){window.__errs.push(String(x.stack).slice(0,900));break}}catch(e){}return ce.apply(this,a)}});
  pg.on('pageerror',e=>R.errors.push(String(e).slice(0,200)));pg.on('console',m=>{if(m.type()==='error')R.console.push(m.text().slice(0,160))});
  await pg.goto(process.argv[2]||'http://167.233.89.220:8088/',{timeout:120000});
  R.gl=await pg.evaluate(()=>{const c=document.createElement('canvas');const g=c.getContext('webgl2')||c.getContext('webgl');return g?{v:g.getParameter(g.VERSION),r:g.getParameter(g.RENDERER)}:null});
  await pg.waitForSelector('#gt-go',{timeout:180000});R.titleS=Math.round((Date.now()-t0)/1000);
  await pg.click('#gt-go');await pg.waitForFunction('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"',null,{timeout:240000});R.startS=Math.round((Date.now()-t0)/1000);
  await pg.waitForTimeout(8000);R.build=await pg.evaluate(()=>fetch('/build.json').then(r=>r.json()).then(j=>j.build).catch(()=>null));
  R.fault=await pg.evaluate(()=>window.FAULTDBG?{renders:FAULTDBG.renders,lost:FAULTDBG.lost,stall:FAULTDBG.stall}:null);
  R.pl=await pg.evaluate(()=>({x:SIMDBG.PL.x,z:SIMDBG.PL.z,fl:SIMDBG.PL.fl}));
  await pg.keyboard.down('KeyW');await pg.waitForTimeout(4000);await pg.keyboard.up('KeyW');R.pl2=await pg.evaluate(()=>({x:SIMDBG.PL.x,z:SIMDBG.PL.z}));
  R.stacks=await pg.evaluate(()=>[...new Set(window.__errs)].slice(0,3));R.moved=Math.hypot(R.pl2.x-R.pl.x,R.pl2.z-R.pl.z).toFixed(2);
 }catch(e){R.abort=String(e).slice(0,300)}finally{if(br)await br.close()}
 console.log(JSON.stringify(R));process.exit(R.abort||R.errors.length?1:0)})();

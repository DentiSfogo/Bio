/* Post-release check of the PUBLIC GitHub Pages demo, rendered in real Chrome (headless, software GL).
   node tools/qa/public-smoke.js <expected-short-sha> [outdir] [url]
   PASS needs: page served, build meta starts with the expected sha (deployment really live, not a cached old build),
   title screen reached, WebGL available, no page errors, no request outside the Pages origin, mission start with a
   real click on "Spielen" (#gt-go) → mission running and objective HUD (#mhud) visible. Screenshots for the release record.
   Functional check only: software rendering on the VPS says nothing about FPS on the owner's Mac. */
const path=require('path'),fs=require('fs');
const {loadPlaywright,ARGS}=require('./env.js');
const sha=(process.argv[2]||'').trim(),out=process.argv[3]||path.join('/home/bio-dev/bio-team-handoff/integration-evidence/public',sha||'unknown'),base=process.argv[4]||'https://dentisfogo.github.io/Bio/';
if(!/^[0-9a-f]{7,40}$/.test(sha)){console.error('usage: node tools/qa/public-smoke.js <expected-short-sha> [outdir] [url]');process.exit(2)}
(async()=>{fs.mkdirSync(out,{recursive:true});const {chromium}=loadPlaywright(),origin=new URL(base).origin;
 const b=await chromium.launch({headless:true,args:ARGS}),p=await b.newPage({viewport:{width:1280,height:720}});const errs=[],ext=[],fail=[];
 const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fail.push(m)};
 p.on('pageerror',e=>errs.push(String(e.message||e).slice(0,200)));p.on('request',q=>{const u=q.url();if(!(u.startsWith(origin)||/^(data:|blob:|about:)/.test(u)))ext.push(u.slice(0,120))});
 const t0=Date.now();
 try{const url=base+(base.includes('?')?'&':'?')+'v='+sha+'-'+Date.now();const r=await p.goto(url,{timeout:180000});ok(!!r&&r.status()===200,'HTTP '+(r&&r.status())+' '+base);
  const meta=await p.evaluate(()=>(document.querySelector('meta[name=bio-build]')||{}).content||'');ok(meta.startsWith(sha.slice(0,7)),'deployed build "'+meta+'" = expected '+sha);
  const ready=await p.waitForFunction(()=>{const g=document.querySelector('#gt-go');return !!g&&g.getBoundingClientRect().width>0&&!document.querySelector('#load')},null,{timeout:300000}).then(()=>true,()=>false);
  ok(ready,'title screen reached in '+Math.round((Date.now()-t0)/1000)+' s');await p.screenshot({path:path.join(out,'public-title-1280.png'),timeout:180000});
  const gl=await p.evaluate(()=>{const c=document.createElement('canvas'),g=c.getContext('webgl2')||c.getContext('webgl');return g?g.getParameter(g.RENDERER):null});ok(!!gl,'WebGL ('+gl+')');
  if(ready){await p.click('#gt-go',{timeout:60000});const st=await p.waitForFunction(()=>window.SIMDBG&&SIMDBG.GM.started,null,{timeout:300000}).then(()=>true,()=>false);ok(st,'mission started by a real click on #gt-go');
   const hud=await p.waitForFunction(()=>{const e=document.querySelector('#mhud');return !!e&&!e.hidden&&e.getBoundingClientRect().height>10},null,{timeout:120000}).then(()=>true,()=>false);ok(hud,'objective HUD #mhud visible');
   await p.waitForTimeout(2500);await p.screenshot({path:path.join(out,'public-start-1280.png'),timeout:180000})}
  ok(errs.length===0,'no page errors '+JSON.stringify(errs.slice(0,5)));ok(ext.length===0,'no requests outside '+origin+' '+JSON.stringify(ext.slice(0,5)));
 }catch(e){ok(false,'exception '+String(e.message||e).slice(0,200))}
 await b.close();fs.writeFileSync(path.join(out,'public-smoke.txt'),new Date().toISOString()+' '+base+' expected '+sha+'\n'+(fail.length?'FAIL: '+fail.join(' | '):'PASS')+'\n');
 console.log(fail.length?'PUBLIC SMOKE FAIL '+fail.length:'PUBLIC SMOKE PASS');process.exit(fail.length?1:0)})();

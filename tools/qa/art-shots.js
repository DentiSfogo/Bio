/* VISUAL CAPTURE, NOT GAMEPLAY EVIDENCE.
   Fixed camera positions for before/after comparisons of the plant art (tech-art pass). The player is placed with the
   debug teleport and the view direction is set directly; HUD overlays are hidden so only the 3D canvas is shown.
   Full quality (shadows on, no LITE): software WebGL renders ~1 fps, so every wait is on game time.

   Run under the browser lock (one browser at a time on this VPS):
     flock /home/bio-dev/bio-release/browser.lock node tools/qa/art-shots.js both "" <baseline-dir>   before = <baseline-dir>/index.html, after = repo build
     flock /home/bio-dev/bio-release/browser.lock node tools/qa/art-shots.js art-after [view,view]     one set from the repo build
   → /home/bio-dev/bio-release/screenshots/<prefix>-<name>.png  and  /home/bio-dev/bio-release/reports/art-perf-<prefix>.json
   Perf = THREE.WebGLRenderer.info over the last 8 rendered frames (min = frame without shadow pass, max = with it) + geometries/textures. */
const fs=require('fs'),path=require('path');
const {loadPlaywright,ARGS,ROOT}=require('./env.js'),{start}=require('./serve.js');
const MODE=process.argv[2]||'art-after',ONLY=(process.argv[3]||'').split(',').filter(Boolean),BASE=process.argv[4]||ROOT;
const OUT='/home/bio-dev/bio-release/screenshots',REP='/home/bio-dev/bio-release/reports',PI=Math.PI;
/* name: [floor, x, z, ry, pitch]. Forward vector of the camera = (-sin ry, -cos ry). */
const VIEWS={
 'ground-floor':[0,-2.5,3.9,-1.15,-.02],
 'ground-floor-dryer':[0,10.4,3.5,-.35,-.04],
 'warehouse':[0,-8.5,7.0,PI,-.02],
 'weighing-booth':[0,-12.0,3.1,.85,-.05],
 'control-room':[0,7.7,11.5,0,-.06],
 'reactor-floor':[2,1.6,3.3,.5,-.05],
 'reactor-floor-hy1':[2,-5.6,3.3,-.35,-.05],
 'filter-centrifuge':[1,-6.6,3.4,-.55,-.04],
 'nutsche':[1,10.2,3.3,-.45,-.04],
 'stairs-bottom':[0,-17.1,-4.0,PI,.22],
 'stairs-top':[1,-17.1,-3.1,0,-.38],
 'charging-floor':[3,-3.6,3.2,.35,-.05]};
const names=Object.keys(VIEWS).filter(n=>!ONLY.length||ONLY.includes(n));
const INIT=`(()=>{let T;const patch=()=>{if(!T||!T.WebGLRenderer||T.WebGLRenderer.__art)return;const O=T.WebGLRenderer;
 const N=function(p){const r=new O(p);window.__R3D=r;window.__rs=[];const rr=r.render.bind(r);r.render=function(a,b){rr(a,b);const i=r.info.render;window.__rs.push([i.calls,i.triangles]);if(window.__rs.length>8)window.__rs.shift()};return r};N.prototype=O.prototype;N.__art=true;T.WebGLRenderer=N};
 Object.defineProperty(window,'THREE',{configurable:true,get(){patch();return T},set(v){T=v}});
 window.__gt=0;let l=performance.now();const f=n=>{window.__gt+=Math.min(.1,Math.max(0,(n-l)/1000));l=n;requestAnimationFrame(f)};requestAnimationFrame(f)})();`;
async function run(PRE,SERVE){
 const {chromium}=loadPlaywright(),srv=await start(SERVE),br=await chromium.launch({headless:true,args:ARGS}),
  pg=await br.newPage({viewport:{width:1280,height:720}}),errs=[];pg.setDefaultTimeout(240000);
 pg.on('pageerror',e=>errs.push(String(e).slice(0,300)));pg.on('console',m=>{const t=m.text();if(m.type()==='error'||(m.type()==='warning'&&/art|glb|decor/i.test(t)))errs.push(m.type()+': '+t.slice(0,300))});
 await pg.addInitScript(INIT);
 await pg.addInitScript(()=>{try{if(!sessionStorage.s){localStorage.clear();localStorage.setItem('bio-user-v1','DEMO');sessionStorage.s=1}}catch(e){}});
 const wait=async s=>{const t0=await pg.evaluate('window.__gt');await pg.waitForFunction(`window.__gt>=${t0+s}`,null,{timeout:300000,polling:200})};
 const cards=async()=>{for(let i=0;i<12;i++){const s=await pg.evaluate(()=>{const c=document.querySelector('#card');if(c&&!c.hidden)return c.querySelector('.lm')?'lm':'card';const m=document.querySelector('#modal');if(m&&!m.hidden)return 'modal';const d=document.querySelector('#dlg');if(d&&!d.hidden)return 'dlg';return ''});if(!s)return;
   if(s==='lm'){for(const b of await pg.$$('#card .lmq'))await b.click().catch(()=>{});await pg.waitForTimeout(150);const f=await pg.$$('#card .cft button');if(f.length)await f[0].click().catch(()=>{});await pg.waitForTimeout(300)}
   else if(s==='card'){const f=await pg.$$('#card .cft button');if(f.length)await f[f.length-1].click().catch(()=>{});else await pg.keyboard.press('Escape')}else await pg.keyboard.press('Escape');await pg.waitForTimeout(400)}};
 const perf={prefix:PRE,at:new Date().toISOString(),views:{}};
 try{
  await pg.goto(srv.url);await pg.waitForFunction('!!window.SIMDBG&&!document.querySelector("#load")',null,{timeout:300000});
  await pg.click('#gt-go');await pg.waitForFunction('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"',null,{timeout:300000});
  await cards();
  /* overlays hidden by CSS only (the game keeps running); the 3D canvas stays */
  await pg.addStyleTag({content:'#app *{visibility:hidden!important}#c{visibility:visible!important}#card,#modal,#dlg,#toast,#fade,#vig{display:none!important}'});
  perf.build=await pg.evaluate(()=>(document.querySelector('meta[name=bio-build]')||{}).content||'');
  perf.tier=await pg.evaluate(()=>window.PERFDBG?PERFDBG.tier:'?');
  perf.art=await pg.evaluate(()=>window.ARTDBG?{ok:ARTDBG.ok,stats:ARTDBG.stats,glb:ARTDBG.glb}:null);
  for(const n of names){const [fl,x,z,ry,pt]=VIEWS[n];
   await pg.evaluate(([fl,x,z,ry,pt])=>{SIMDBG.teleport({x,z,fl},ry);const p=SIMDBG.PL;p.pt=pt;p.lock=0},[fl,x,z,ry,pt]);
   await wait(.8);
   await pg.evaluate(([fl,x,z,ry,pt])=>{SIMDBG.teleport({x,z,fl},ry);SIMDBG.PL.pt=pt},[fl,x,z,ry,pt]);await wait(.9);
   const info=await pg.evaluate(()=>{const r=__R3D.info,rs=window.__rs||[],c=rs.map(a=>a[0]),t=rs.map(a=>a[1]);return {callsMin:Math.min(...c),callsMax:Math.max(...c),trisMin:Math.min(...t),trisMax:Math.max(...t),geometries:r.memory.geometries,textures:r.memory.textures,programs:(r.programs||[]).length}});
   const f=path.join(OUT,PRE+'-'+n+'.png');await pg.screenshot({path:f,timeout:240000});perf.views[n]=info;console.log(PRE,'shot',n,JSON.stringify(info))}
 }catch(e){console.log('EXC',String(e.stack||e).slice(0,600))}
 finally{perf.errors=errs;fs.writeFileSync(path.join(REP,'art-perf-'+PRE+'.json'),JSON.stringify(perf,null,1));try{await br.close()}catch(e){}try{await srv.close()}catch(e){}}
 console.log(PRE,'done',errs.length,'errors',errs.slice(0,6))}
(async()=>{fs.mkdirSync(OUT,{recursive:true});fs.mkdirSync(REP,{recursive:true});
 if(MODE==='both'){await run('art-before',BASE);await run('art-after',ROOT)}else await run(MODE,BASE);
 process.exit(0)})();

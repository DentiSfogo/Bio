#!/usr/bin/env node
/* Material kit and grounding (sim/art-kit.js): matching-camera before/after frames of the production hall and WB-101, with numbers.
   Needs the browser lock:  flock /home/bio-dev/bio-release/v51-browser.lock node tools/qa/kit-shots.js <outdir> [variants] [views] [WxH]
     variants  comma list of name=query, default  before=?kit=0,after=      (one page load per variant, same build, same cameras)
     views     comma list of the names below, default all
   LOOK EVIDENCE ONLY, never gameplay evidence: the camera is placed with SIMDBG.teleport and pinned yaw/pitch, the HUD is hidden,
   blocking cards are answered. Software renderer on this machine: colours and geometry are valid, frame time is not.
   Output: <outdir>/<variant>-<view>.png, pair-<view>.jpg (variants side by side), kit-shots.json (per view: draw calls, triangles;
   per variant: KITDBG.state, scene audit = materials by triangles), page errors. Exit 1 on a page error or a kit error. */
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process'),{open}=require('../../sim/test/e2e/harness');
const out=path.resolve(process.argv[2]||'/tmp/kit-shots'),VAR=(process.argv[3]||'before=?kit=0,after=').split(',').map(v=>{const i=v.indexOf('=');return [v.slice(0,i),v.slice(i+1)]}),
 [W,H]=(process.argv[5]||'1280x720').split('x').map(Number);
/* x, z, yaw (0 = looking to -z, pi/2 = to -x), pitch, floor */
const VIEWS={'hall-aisle':[14.6,6.4,Math.PI/2,-.04,0],'hall-vessels':[4.0,3.0,.46,-.05,0],'hall-floor':[8.0,2.4,Math.PI/2,-.24,0],'hall-skid':[-2.0,1.4,.29,-.02,0],
 'hall-west':[-6.0,3.2,-Math.PI/2+.5,-.06,0],'wb1-front':[-13.5,3.9,0,-.10,0],'wb1-station':[-13.5,2.3,0,-.22,0],
 /* outside, at eye height (the viewpoints of assets/world/campus.json): what a trainee sees round the building; variants  before=,after=?campus=1 */
 'ext-forecourt':[33,14,1.337,.02,0],'ext-entrance':[24,10.4,Math.PI/2,.03,0],'ext-dock':[-34,2,-1.446,.04,0],'ext-tankfarm':[30,-10,-.785,.06,0],'ext-hall-east':[14,0,-Math.PI/2,.02,0],
 /* inside, towards the windows: what of the outside world is seen from the hall and from the upper floors */
 'hall-south':[-8,9,Math.PI,.05,0],'hall-east-end':[9,1.5,-Math.PI/2,.04,0],'f1-south':[2,3.2,Math.PI,-.04,1],'f1-east':[11,0.5,-Math.PI/2,0,1],'f2-south':[-4,3.2,Math.PI,-.1,2]};
const want=(process.argv[4]&&process.argv[4]!=='all'?process.argv[4].split(','):Object.keys(VIEWS)).filter(v=>VIEWS[v]);
(async()=>{fs.mkdirSync(out,{recursive:true});const h=await open({out}),{js,wait,sleep,tap,key,shot}=h;let ok=true;const R={viewport:[W,H],variants:{},views:{}},say=(...a)=>console.log(...a);
 const cards=async()=>{let k=0;for(;k<10;k++){const c=await js(`(()=>{const c=document.querySelector('#card');if(!c||c.hidden)return null;const ko=c.querySelector('.lmq.ko'),q=ko?[]:[...c.querySelectorAll('.lmq')].filter(b=>!b.classList.contains('on')&&!b.disabled),f=[...c.querySelectorAll('.cft button')];
    const b=q.length?q[0]:f.length?f[f.length-1]:null;if(!b)return {none:1};const r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
   if(!c)return k;if(c.none)await key('Escape');else await h.tapXY(c.x,c.y);await sleep(600)}return k};
 try{await h.viewport(W,H);
  for(const [name,q] of VAR){await h.load(true,q);await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'start',120000);await sleep(2500);
   if(await js('document.querySelector("#app").classList.contains("tab-on")')){await key('Escape');await sleep(800)}
   const V={};
   for(const v of want){const [x,z,ry,pt,fl]=VIEWS[v];await js(`(SIMDBG.teleport({x:${x},z:${z},fl:${fl}},${ry}),SIMDBG.PL.pt=${pt},1)`);await sleep(1500);for(let i=0;i<3;i++){await cards();await sleep(700)}
    await js(`(()=>{let s=document.getElementById('kit-hide');if(!s){s=document.createElement('style');s.id='kit-hide';document.head.appendChild(s)}s.textContent='body *{visibility:hidden!important}#c{visibility:visible!important}';return 1})()`);
    await js(`(()=>{const P=SIMDBG.PL;P.x=${x};P.z=${z};P.ry=${ry};P.pt=${pt};P.vx=P.vz=0;return 1})()`);await sleep(2500);await js(`(SIMDBG.PL.ry=${ry},SIMDBG.PL.pt=${pt},1)`);await sleep(2000);
    await shot(name+'-'+v);const i=await js('window.KITDBG?KITDBG.info():null'),p=await js('({x:+SIMDBG.PL.x.toFixed(2),z:+SIMDBG.PL.z.toFixed(2)})');V[v]={info:i,at:p};
    say(name,v,JSON.stringify(i),JSON.stringify(p));await js(`(()=>{const s=document.getElementById('kit-hide');if(s)s.textContent='';return 1})()`)}
   const st=await js('window.KITDBG?KITDBG.state():null'),au=await js('window.KITDBG?KITDBG.audit():null');R.variants[name]={query:q,state:st,audit:au,views:V,build:await js('(document.querySelector("meta[name=bio-build]")||{}).content||""')};
   say(name,'state',JSON.stringify(st));if(st&&st.err){ok=false;say('KIT ERROR',st.err)}}
  for(const v of want){const f=VAR.map(([n])=>path.join(out,n+'-'+v+'.png')).filter(f=>fs.existsSync(f));
   if(f.length>1)execFileSync('ffmpeg',['-y','-loglevel','error',...f.flatMap(x=>['-i',x]),'-filter_complex','hstack=inputs='+f.length,'-q:v','3',path.join(out,'pair-'+v+'.jpg')])}
  R.errors=h.errors.slice(0,10);if(h.errors.length){ok=false;say('page errors',JSON.stringify(R.errors))}
  fs.writeFileSync(path.join(out,'kit-shots.json'),JSON.stringify(R,null,1));say('done',out)
 }catch(e){ok=false;say('ABORT',e.message)}await h.close();process.exit(ok?0:1)})();

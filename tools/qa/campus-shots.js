#!/usr/bin/env node
/* Exterior campus (sim/campus-world.js) through the game's own renderer: the named viewpoints of assets/world/campus.json.
   The campus is part of every build and on by default; needs the browser lock:
     node build.js && flock -w 600 /home/bio-dev/bio-release/v51-browser.lock timeout 300 node tools/qa/campus-shots.js <outdir> [views] [WxH]
   It also measures what the site costs at three interior viewpoints (draw calls and triangles with the site drawn and with its
   group hidden), counts the shader programs at the start of play and after all views, lists what else is still drawn outside the
   building (leftovers), and takes the open overview (key M) last.
   LOOK AND PIPELINE EVIDENCE ONLY, never gameplay evidence: the camera is a QA camera (CAMPUSDBG.view), the trainee does not walk
   there yet (no arrival walk in the game flow). Software renderer on this machine: geometry, materials and counts are valid,
   frame time is not.
   Output: <outdir>/campus-<view>.png, campus-overview.png, campus-sheet.jpg, campus-shots.json (state, cost inside, leftovers, per view draw calls
   and triangles, page errors).
   Exit 1 when the campus did not load, a view is missing or the page reported an error. */
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process'),{open}=require('../../sim/test/e2e/harness');
const out=path.resolve(process.argv[2]||'/tmp/campus-shots'),[W,H]=(process.argv[4]||'1280x720').split('x').map(Number);
(async()=>{fs.mkdirSync(out,{recursive:true});const h=await open({out}),{js,wait,sleep,tap,key,shot}=h;let ok=true;const R={viewport:[W,H],views:{}},say=(...a)=>console.log(...a);
 try{await h.viewport(W,H);await h.load(true,'');await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'start',120000);
  await wait(async()=>{const s=await js('window.CAMPUSDBG?CAMPUSDBG.state():null');return s&&(s.ok||s.err||s.off)},'campus loaded',120000);
  const st=await js('CAMPUSDBG.state()');R.state=st;say('state',JSON.stringify(st));if(!st.ok)throw new Error('campus not loaded: '+(st.err||st.off));
  /* shader programs: how many exist at the start of play, what the mount of the site compiled (sim/gfx.js warm-up log), and whether any appeared later */
  const progs=()=>js('window.PRIMEDBG&&typeof PRIMEDBG.programs==="function"?PRIMEDBG.programs().map(p=>p.name+" "+p.id):null');const P0=await progs();
  R.programs={atStart:P0?P0.length:null,warm:await js('window.GFXWDBG?GFXWDBG.log.map(e=>({tag:e[0],compileMs:e[1],texMs:e[2],programs:e[3],textures:e[4]})):null')};say('programs at start',R.programs.atStart,'warm-up log',JSON.stringify(R.programs.warm));
  if(await js('document.querySelector("#app").classList.contains("tab-on")')){await key('Escape');await sleep(800)}
  await js(`(()=>{const s=document.createElement('style');s.textContent='body *{visibility:hidden!important}#c{visibility:visible!important}';document.head.appendChild(s);return 1})()`);
  const want=process.argv[3]&&process.argv[3]!=='all'?process.argv[3].split(','):st.views,files=[];
  for(const v of want){if(!await js(`CAMPUSDBG.view(${JSON.stringify(v)})`)){ok=false;say('view missing',v);continue}await sleep(3500);await shot('campus-'+v);files.push(path.join(out,'campus-'+v+'.png'));
   R.views[v]=await js('CAMPUSDBG.info()');say(v,JSON.stringify(R.views[v]))}
  await js('CAMPUSDBG.view(null)');
  /* what the site costs from inside: the same frame with the site drawn and with its group hidden */
  R.inside={};for(const [n,x,z,ry,pt,fl] of[['hall-south',-8,9,Math.PI,.05,0],['hall-east-end',14,0,-Math.PI/2,.02,0],['f1-east',11,.5,-Math.PI/2,0,1]]){await js(`(SIMDBG.teleport({x:${x},z:${z},fl:${fl}},${ry}),SIMDBG.PL.pt=${pt},1)`);await sleep(3000);
   const m=await js(`(()=>{const g=CAMPUSDBG.CAMPUS.g,D=window.SHDDBG?SHDDBG.SHD:null,one=()=>{if(window.PERFDBG){PERFDBG.S.force=false;PERFDBG.S.sf=0}if(D)D.force=false;return CAMPUSDBG.info()},a=one();g.visible=false;const b=one();g.visible=true;
     return {with:a,without:b,calls:a.calls-b.calls,triangles:a.triangles-b.triangles,state:CAMPUSDBG.state()}})()`);R.inside[n]=m;
   say('inside',n,'site adds',m.calls,'draw calls /',m.triangles,'triangles (frame',m.with.calls,'calls,',m.with.triangles,'triangles; roof drawn:',m.state.roofOn,'walls drawn:',m.state.wallsOn+')');
   if(m.calls>20){ok=false;say('BUDGET: more than 20 extra draw calls at',n)}}
  {const P1=await progs();R.programs.afterInside=P1?P1.length:null;R.programs.added=P0&&P1?P1.filter(x=>!P0.includes(x)):null;say('programs after the exterior and interior views',R.programs.afterInside,'new since start:',JSON.stringify(R.programs.added))}
  R.outside=await js('CAMPUSDBG.outside()');say('still drawn outside the building, not part of the site:',R.outside.length,JSON.stringify(R.outside.slice(0,12)));
  await key('m');await sleep(5000);R.overview={view:await js('document.querySelector("#app").dataset.view'),info:await js('CAMPUSDBG.info()'),state:await js('CAMPUSDBG.state()')};await shot('campus-overview');files.push(path.join(out,'campus-overview.png'));
  say('overview',JSON.stringify(R.overview.info),'view',R.overview.view,'walls drawn:',R.overview.state.wallsOn,'roof drawn:',R.overview.state.roofOn);
  if(files.length>1){const n=files.length,c=Math.min(3,n);execFileSync('ffmpeg',['-y','-loglevel','error',...files.flatMap(f=>['-i',f]),'-filter_complex',files.map((_,k)=>`[${k}:v]scale=640:360[s${k}]`).join(';')+';'+files.map((_,k)=>`[s${k}]`).join('')+`xstack=inputs=${n}:layout=`+files.map((_,k)=>`${(k%c)*640}_${Math.floor(k/c)*360}`).join('|')+':fill=black','-q:v','3',path.join(out,'campus-sheet.jpg')])}
  R.build=await js('(document.querySelector("meta[name=bio-build]")||{}).content||""');R.errors=h.errors.slice(0,10);if(h.errors.length){ok=false;say('page errors',JSON.stringify(R.errors))}
  fs.writeFileSync(path.join(out,'campus-shots.json'),JSON.stringify(R,null,1));say('done',out)
 }catch(e){ok=false;say('ABORT',e.message)}await h.close();process.exit(ok?0:1)})();

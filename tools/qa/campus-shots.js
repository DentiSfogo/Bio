#!/usr/bin/env node
/* Exterior campus (sim/campus-world.js) through the game's own renderer: the named viewpoints of assets/world/campus.json.
   Needs a build made with BIO_CAMPUS=1 and the browser lock:
     BIO_CAMPUS=1 node build.js && flock /home/bio-dev/bio-release/v51-browser.lock node tools/qa/campus-shots.js <outdir> [views] [WxH]
   LOOK AND PIPELINE EVIDENCE ONLY, never gameplay evidence: the camera is a QA camera (CAMPUSDBG.view), the trainee does not walk
   there yet (no arrival walk in the game flow). Software renderer on this machine: geometry, materials and counts are valid,
   frame time is not.
   Output: <outdir>/campus-<view>.png, campus-sheet.jpg, campus-shots.json (state, per view draw calls and triangles, page errors).
   Exit 1 when the campus did not load, a view is missing or the page reported an error. */
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process'),{open}=require('../../sim/test/e2e/harness');
const out=path.resolve(process.argv[2]||'/tmp/campus-shots'),[W,H]=(process.argv[4]||'1280x720').split('x').map(Number);
(async()=>{fs.mkdirSync(out,{recursive:true});const h=await open({out}),{js,wait,sleep,tap,key,shot}=h;let ok=true;const R={viewport:[W,H],views:{}},say=(...a)=>console.log(...a);
 try{await h.viewport(W,H);await h.load(true,'?campus=1');await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'start',120000);
  await wait(async()=>{const s=await js('window.CAMPUSDBG?CAMPUSDBG.state():null');return s&&(s.ok||s.err)},'campus loaded',120000);
  const st=await js('CAMPUSDBG.state()');R.state=st;say('state',JSON.stringify(st));if(!st.ok)throw new Error('campus not loaded: '+st.err);
  if(await js('document.querySelector("#app").classList.contains("tab-on")')){await key('Escape');await sleep(800)}
  await js(`(()=>{const s=document.createElement('style');s.textContent='body *{visibility:hidden!important}#c{visibility:visible!important}';document.head.appendChild(s);return 1})()`);
  const want=process.argv[3]&&process.argv[3]!=='all'?process.argv[3].split(','):st.views,files=[];
  for(const v of want){if(!await js(`CAMPUSDBG.view(${JSON.stringify(v)})`)){ok=false;say('view missing',v);continue}await sleep(3500);await shot('campus-'+v);files.push(path.join(out,'campus-'+v+'.png'));
   R.views[v]=await js('CAMPUSDBG.info()');say(v,JSON.stringify(R.views[v]))}
  await js('CAMPUSDBG.view(null)');
  if(files.length>1){const n=files.length,c=Math.min(3,n);execFileSync('ffmpeg',['-y','-loglevel','error',...files.flatMap(f=>['-i',f]),'-filter_complex',files.map((_,k)=>`[${k}:v]scale=640:360[s${k}]`).join(';')+';'+files.map((_,k)=>`[s${k}]`).join('')+`xstack=inputs=${n}:layout=`+files.map((_,k)=>`${(k%c)*640}_${Math.floor(k/c)*360}`).join('|')+':fill=black','-q:v','3',path.join(out,'campus-sheet.jpg')])}
  R.build=await js('(document.querySelector("meta[name=bio-build]")||{}).content||""');R.errors=h.errors.slice(0,10);if(h.errors.length){ok=false;say('page errors',JSON.stringify(R.errors))}
  fs.writeFileSync(path.join(out,'campus-shots.json'),JSON.stringify(R,null,1));say('done',out)
 }catch(e){ok=false;say('ABORT',e.message)}await h.close();process.exit(ok?0:1)})();

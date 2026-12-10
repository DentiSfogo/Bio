#!/usr/bin/env node
/* Product stills from the game's own renderer, for interface screens (the instructor's portrait, the WB-101 booth).
     flock -w 600 /home/bio-dev/bio-release/v51-browser.lock timeout 300 node tools/qa/stills.js <outdir> [portrait|wb101|all]
   NOT gameplay evidence and not a test: the picture is staged. The instructor is put on a spot (her position is written, nobody
   gives her orders meanwhile), the camera is a QA camera (CAMPUSDBG.view with a free viewpoint) or the trainee's eye after a
   teleport, and for the portrait the far plane ends just behind her over a plain #f4f6f8 background. What is drawn is the game's
   model, clips, materials, lights and renderer: no generated image.
   Several variants are written; choose one and convert it with tools/qa/stills-webp.py (crop, size, byte limit).
   Output: <outdir>/portrait-<k>.png (1024 x 1024), wb101-<k>.png (1920 x 1080), stills.json (poses, build, page errors). */
const fs=require('fs'),path=require('path'),{open}=require('../../sim/test/e2e/harness');
const out=path.resolve(process.argv[2]||'/tmp/stills'),what=process.argv[3]||'all';
/* put the instructor on a spot, facing ry (forward = sin ry, cos ry), standing */
const PUT=(x,z,ry)=>`(()=>{const n=SIMDBG.NPC.trainer;if(!n)return null;n.x=${x};n.z=${z};n.fl=0;n.ry=${ry};n.path=[];n.to=null;n.cb=null;n.face=null;n.look=false;n.turn=false;return 1})()`;
const HEAD=`(()=>{const n=SIMDBG.NPC.trainer,g=n&&n.m&&n.m.g;if(!g)return null;let hb=null;g.traverse(o=>{if(!hb&&o.isBone&&/head/i.test(o.name))hb=o});if(!hb)return {err:'no head bone'};
  g.updateWorldMatrix(true,true);const p=new THREE.Vector3();hb.getWorldPosition(p);return {x:+p.x.toFixed(3),y:+p.y.toFixed(3),z:+p.z.toFixed(3),ry:n.ry,bone:hb.name,st:CSDBG.st('trainer').state}})()`;
(async()=>{fs.mkdirSync(out,{recursive:true});const h=await open({out}),{js,wait,sleep,tap,key,shot}=h;let ok=true;const R={},say=(...a)=>console.log(...a);
 try{await h.viewport(1024,1024);await h.load(true,'');await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'start',120000);
  if(await js('document.querySelector("#app").classList.contains("tab-on")')){await key('Escape');await sleep(800)}
  await wait(()=>js('!!(window.CSDBG&&CSDBG.st("trainer").v2)'),'instructor attached',90000);
  if(!await js('!!(window.CAMPUSDBG&&CAMPUSDBG.bg)'))throw new Error('this build has no free QA camera (CAMPUSDBG.view / bg)');
  await js(`(()=>{const s=document.createElement('style');s.textContent='body *{visibility:hidden!important}#c{visibility:visible!important}';document.head.appendChild(s);return 1})()`);
  R.hold=await js('window.WBIDBG?WBIDBG.hold(true):null');
  if(what==='all'||what==='portrait'){
   /* an open place on the hall floor: free for a metre all round, so nothing stands inside the thin depth range of the camera */
   const spot=await js(`(()=>{for(const [x,z] of[[8,2.4],[4,3],[0,3.5],[11,5.6],[14.6,6.4]]){let f=CSDBG.navFree(x,z,0);for(let k=0;k<8&&f;k++)f=CSDBG.navFree(x+Math.sin(k*Math.PI/4),z+Math.cos(k*Math.PI/4),0);if(f)return [x,z]}return null})()`);
   if(!spot)throw new Error('no open spot for the portrait');await js(PUT(spot[0],spot[1],0));await js('(SIMDBG.teleport({x:15,z:9,fl:0},0),1)');await sleep(6000);
   const hp=await js(HEAD);R.portrait={spot,head:hp,variants:[]};say('portrait: instructor at',JSON.stringify(spot),'head',JSON.stringify(hp));if(!hp||hp.err)throw new Error('head: '+(hp&&hp.err));
   await js('CAMPUSDBG.bg(0xf4f6f8)');let k=0;
   for(const [deg,dist,dy] of[[0,1.9,-.02],[20,1.9,-.02],[-20,1.9,-.02],[20,2.2,-.04],[12,1.7,0]]){k++;const a=hp.ry+deg*Math.PI/180,v=[hp.x+Math.sin(a)*dist,hp.y+.04,hp.z+Math.cos(a)*dist,hp.x,hp.y+dy,hp.z,25,dist-.6,dist+.45];
    if(!await js(`CAMPUSDBG.view(${JSON.stringify(v)})`))throw new Error('view refused');await sleep(2500);await shot('portrait-'+k);R.portrait.variants.push({k,deg,dist,dy,view:v});say('portrait-'+k,'camera',deg,'deg,',dist,'m')}
   await js('(CAMPUSDBG.view(null),CAMPUSDBG.bg(null),1)')}
  if(what==='all'||what==='wb101'){await h.viewport(1920,1080);R.wb101=[];let k=0;
   /* the trainee's own eye in front of the booth; the instructor beside its entrance, turned towards him */
   for(const [ax,az,cx,cz,ry,pt] of[[-14.75,2.9,-13.5,3.9,0,-.10],[-14.9,2.3,-13.5,3.9,0,-.10],[-14.75,2.9,-13.1,4.2,.07,-.09],[-12.2,2.9,-13.8,4.1,-.06,-.09]]){k++;
    await js(PUT(ax,az,+Math.atan2(cx-ax,cz-az).toFixed(3)));await js(`(SIMDBG.teleport({x:${cx},z:${cz},fl:0},${ry}),SIMDBG.PL.pt=${pt},1)`);await sleep(k===1?7000:4000);
    const st=await js('CSDBG.st("trainer")');await shot('wb101-'+k);R.wb101.push({k,alex:[ax,az],eye:[cx,cz,ry,pt],state:st.state,at:[st.x,st.z]});say('wb101-'+k,'instructor',ax,az,'state',st.state,'eye',cx,cz)}}
  await js('window.WBIDBG?WBIDBG.hold(false):null');
  R.build=await js('(document.querySelector("meta[name=bio-build]")||{}).content||""');R.errors=h.errors.slice(0,10);if(h.errors.length){ok=false;say('page errors',JSON.stringify(R.errors))}
  fs.writeFileSync(path.join(out,'stills.json'),JSON.stringify(R,null,1));say('done',out)
 }catch(e){ok=false;say('ABORT',e.message)}await h.close();process.exit(ok?0:1)})();

#!/usr/bin/env node
/* Shadow pass: what it draws and what it costs, per view.
     flock -w 600 /home/bio-dev/bio-release/v51-browser.lock timeout 300 node tools/qa/shadow-probe.js <outdir> [query]
   For each fixed pose (teleport: a MEASUREMENT of renderer work, never gameplay evidence) it renders one frame with the shadow
   map refreshed and one without (difference = draw calls of the shadow pass), and lists the shadow casters of the scene:
   by kind (batch / single / skinned / instanced), by size class (world radius of the bounding sphere) and by owning named group.
   It also runs 40 ordinary frames and counts how many of them asked for a shadow refresh (sim/perf.js) and how many drew one
   (the static-map policy of sim/gfx.js, SHD, keeps the map when its picture has not changed).
   Software renderer here: counts are valid, frame rate is not. Output: <outdir>/shadow-probe.json + one line per view. */
const fs=require('fs'),path=require('path'),{open}=require('../../sim/test/e2e/harness');
const out=path.resolve(process.argv[2]||'/tmp/shadow-probe'),Q=process.argv[3]||'';
const VIEWS={f0_hall:[0,3.5,Math.PI/2,-.04,0],f1_east:[12,0,Math.PI/2,-.05,1],f1_stairs:[-16.1,3.8,Math.PI,-.1,1],f3_mid:[0,0,-Math.PI/2,-.05,3]};
const PROBE=`(()=>{const P=window.PERFDBG,eff=o=>{for(let p=o;p;p=p.parent)if(p.visible===false)return false;return true},
 own=o=>{for(let p=o.parent;p;p=p.parent)if(p.name)return p.name;return o.name||'(scene)'},cls=r=>r<.1?'r<0.1':r<.25?'r<0.25':r<.5?'r<0.5':r<1?'r<1':r<3?'r<3':'r>=3';
 const C={meshes:0,visible:0,casters:0,receivers:0,casterTris:0},kind={},size={},grp=new Map();
 scene.traverse(o=>{if(!o.isMesh)return;C.meshes++;if(!eff(o))return;C.visible++;if(o.receiveShadow)C.receivers++;if(!o.castShadow)return;C.casters++;
  const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();const e=o.matrixWorld.elements,sc=Math.sqrt(Math.max(e[0]*e[0]+e[1]*e[1]+e[2]*e[2],e[4]*e[4]+e[5]*e[5]+e[6]*e[6],e[8]*e[8]+e[9]*e[9]+e[10]*e[10]));
  const k=o.isSkinnedMesh?'skinned':o.isInstancedMesh?'instanced':o.name==='mrg-batch'?'batch':'single',s=cls(g.boundingSphere.radius*sc);
  C.casterTris+=Math.round((g.index?g.index.count:g.attributes.position.count)/3);kind[k]=(kind[k]||0)+1;size[k+' '+s]=(size[k+' '+s]||0)+1;const n=k+' | '+own(o);grp.set(n,(grp.get(n)||0)+1)});
 const one=sh=>{if(P){P.S.force=!!sh;P.S.sf=0}if(window.SHDDBG)SHDDBG.SHD.force=!!sh;R3D.shadowMap.needsUpdate=!!sh;const i=KITDBG.info();return {calls:i.calls,tris:i.triangles}};
 const a=one(true),b=one(false);
 /* the refresh policy over 40 ordinary frames: R3D.shadowMap.needsUpdate is consumed by the render that refreshes the map */
 let upd=0;const sm=R3D.shadowMap,r0=sm.render;sm.render=function(l,s,c){if(sm.enabled&&(sm.autoUpdate||sm.needsUpdate))upd++;return r0.call(this,l,s,c)};
 const D=window.SHDDBG?SHDDBG.SHD:null,d0=D?D.drawn+D.pass:0;
 try{for(let i=0;i<40;i++)R3D.render(scene,cam)}finally{sm.render=r0}
 const drawn=D&&D.hk?D.drawn+D.pass-d0:upd;
 return {withShadow:a,noShadow:b,shadowCalls:a.calls-b.calls,shadowTris:a.tris-b.tris,askedIn40:upd,refreshIn40:drawn,count:C,kind,size,groups:[...grp].sort((x,y)=>y[1]-x[1]).slice(0,28),
  tier:P?P.tier:null,shd:window.SHDDBG?SHDDBG.state():null}})()`;
(async()=>{fs.mkdirSync(out,{recursive:true});const R={query:Q,views:{}};let ok=true;const h=await open({out}),{js,wait,sleep,tap,key}=h;
 try{await h.viewport(1280,720);await h.load(true,Q);await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'start',120000);
  if(await js('document.querySelector("#app").classList.contains("tab-on")')){await key('Escape');await sleep(800)}
  for(const v of Object.keys(VIEWS)){const [x,z,ry,pt,fl]=VIEWS[v];await js(`(SIMDBG.teleport({x:${x},z:${z},fl:${fl}},${ry}),SIMDBG.PL.pt=${pt},1)`);await sleep(4000);
   const r=await js(PROBE).catch(e=>({err:String(e).slice(0,300)}));R.views[v]=r;
   console.log(v.padEnd(10),r.err?'ERR '+r.err:`shadow pass ${r.shadowCalls} calls / ${r.shadowTris} tris | main ${r.noShadow.calls} | casters ${r.count.casters} of ${r.count.visible} visible meshes | refreshes in 40 frames ${r.refreshIn40} | ${JSON.stringify(r.kind)}${r.shd?' | static map: drawn '+r.shd.drawn+', kept '+r.shd.kept+', moving '+r.shd.moving+', '+JSON.stringify(r.shd.why):''}`)}
  /* the open overview (key M): the sun lights the whole plant there */
  await key('m');await sleep(5000);{const r=await js(PROBE).catch(e=>({err:String(e).slice(0,300)}));R.views.orbit=r;R.orbitView=await js('document.querySelector("#app").dataset.view');
   console.log('orbit'.padEnd(10),r.err?'ERR '+r.err:`shadow pass ${r.shadowCalls} calls / ${r.shadowTris} tris | main ${r.noShadow.calls} | casters ${r.count.casters} | refreshes in 40 frames ${r.refreshIn40} | view ${R.orbitView}`)}
  R.errors=h.errors.slice(0,8);if(h.errors.length){ok=false;console.log('page errors',JSON.stringify(R.errors))}
 }catch(e){ok=false;console.log('ABORT',e.message)}await h.close();fs.writeFileSync(path.join(out,'shadow-probe.json'),JSON.stringify(R,null,1));console.log('done',out);process.exit(ok?0:1)})();

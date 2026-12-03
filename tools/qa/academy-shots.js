/* Academy artwork from the real in-game models (Graphics). Capture only, not gameplay evidence.
   - module cards 672x512: isolated equipment groups (VIS[id].g) rendered with a second renderer on a white studio background
   - close-ups 1920x1080: camera placed by diagnostic teleport 1 m in front of the real interaction point, HUD hidden
   - Alex front 600x800 in her idle pose
   timeout 2400 flock -w 2400 /home/bio-dev/bio-team-handoff/heavy.lock node tools/qa/academy-shots.js [only-regex] */
const fs=require('fs');const {open}=require('../../sim/test/e2e/harness');
const OUT='/home/bio-dev/bio-team-handoff/graphics-academy',ONLY=process.argv[2]?new RegExp(process.argv[2]):null,want=n=>!ONLY||ONLY.test(n);
(async()=>{const h=await open({out:OUT,file:'index.html'}),{js,wait,sleep,tap,key,shot}=h;const R={};
try{await h.viewport(1920,1080);await h.load(true);await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'fp',120000);await sleep(4000);
 if(await js('document.querySelector("#app").classList.contains("tab-on")')){await key('Escape');await sleep(800)}
 R.vis=await js('Object.keys(VIS).filter(k=>VIS[k]&&VIS[k].g)');
 R.hs=await js('HS.map(h=>h.id).filter(i=>/^(tag|cal|gnd|n2|saf|seal)/.test(i)).slice(0,60)');
 /* studio renderer */
 const studio=async(name,ids,w,hh,opt)=>{if(!want(name))return;const r=await js(`(()=>{const ids=${JSON.stringify(ids)},O=${JSON.stringify(opt||{})};
  const S=new THREE.Scene();S.background=new THREE.Color(0xffffff);S.add(new THREE.HemisphereLight(0xffffff,0xb8bcc0,.9));const d=new THREE.DirectionalLight(0xffffff,1.6);d.position.set(4,8,6);S.add(d);const d2=new THREE.DirectionalLight(0xdfe8ff,.6);d2.position.set(-6,4,-3);S.add(d2);
  if(scene.environment)S.environment=scene.environment;const G=new THREE.Group();S.add(G);const box=new THREE.Box3();let n=0;
  for(const id of ids){let src=id==='ALEX'?(NPC.trainer&&NPC.trainer.m.glb&&NPC.trainer.m.glb.root):(VIS[id]&&VIS[id].g);if(!src)continue;src.updateWorldMatrix(true,true);
   const c=id==='ALEX'?THREE.SkeletonUtils.clone(src):src.clone(true);c.applyMatrix4(src.parent?src.parent.matrixWorld:new THREE.Matrix4());if(id!=='ALEX'){}else{c.position.setFromMatrixPosition(src.matrixWorld);c.quaternion.setFromRotationMatrix(new THREE.Matrix4().extractRotation(src.matrixWorld));c.scale.setFromMatrixScale(src.matrixWorld)}
   G.add(c);n++}
  if(!n)return {err:'no source',ids};G.updateMatrixWorld(true);box.setFromObject(G);const sz=box.getSize(new THREE.Vector3()),ct=box.getCenter(new THREE.Vector3());
  const cv=document.createElement('canvas');cv.width=${w};cv.height=${hh};const rr=new THREE.WebGLRenderer({canvas:cv,antialias:true,preserveDrawingBuffer:true});rr.outputEncoding=THREE.sRGBEncoding;rr.toneMapping=THREE.ACESFilmicToneMapping;rr.toneMappingExposure=O.exp||1;rr.localClippingEnabled=false;
  const cam2=new THREE.PerspectiveCamera(O.fov||30,${w}/${hh},.05,200);const az=O.az!=null?O.az:.65,el=O.el!=null?O.el:.28,rad=Math.max(sz.x,sz.y*1.25,sz.z)*(O.k||1.9)/Math.tan((O.fov||30)*Math.PI/360)/2;
  cam2.position.set(ct.x+Math.sin(az)*Math.cos(el)*rad,ct.y+Math.sin(el)*rad,ct.z+Math.cos(az)*Math.cos(el)*rad);cam2.lookAt(ct);rr.render(S,cam2);const url=cv.toDataURL('image/png');rr.dispose();rr.forceContextLoss();return {url,n,sz:[sz.x,sz.y,sz.z].map(v=>+v.toFixed(2))}})()`);
  if(r&&r.url){fs.writeFileSync(OUT+'/'+name+'.png',Buffer.from(r.url.split(',')[1],'base64'));delete r.url}R[name]=r};
 await studio('academy-m1',['WB1'],672,512,{az:.7});
 await studio('academy-m2',['HY1','F0'],672,512,{});
 await studio('academy-m3',['R1','Z1'],672,512,{});
 await studio('academy-m4',['R2','F1','R3'],672,512,{});
 await studio('academy-m5',['N1','T1','S1'],672,512,{});
 await studio('alex-front',['ALEX'],600,800,{az:0,el:.05,k:1.25,fov:24});
 /* in-world close-ups: HUD hidden, camera 1 m in front of the real point */
 await js(`(()=>{const s=document.createElement('style');s.id='hidehud';s.textContent='body *{visibility:hidden!important}#c{visibility:visible!important}';document.head.appendChild(s);return 1})()`);
 const close=async(name,hsId,opt)=>{if(!want(name))return;const p=await js(`(()=>{const h=HSI[${JSON.stringify(hsId)}];if(!h)return null;const q=hsPos(h);return {x:q.x,y:q.y,z:q.z,fl:h.fl!=null?h.fl:(h.f||0)}})()`);if(!p){R[name]={err:'no hotspot '+hsId};return}
  const o=opt||{},a=o.a!=null?o.a:0,dist=o.d||1.0,cx=p.x+Math.sin(a)*dist,cz=p.z+Math.cos(a)*dist,ry=Math.atan2(cx-p.x,cz-p.z);
  await js(`(SIMDBG.teleport({x:${cx},z:${cz},fl:${p.fl}},${ry}),1)`);await sleep(2500);
  const pt=await js(`(()=>{const P=SIMDBG.PL;const ey=P.y+P.eye;return Math.atan2(${p.y}-ey,${dist})})()`);await js(`(SIMDBG.PL.ry=${ry},SIMDBG.PL.pt=${'$'}{0},1)`.replace('${0}',String(pt)));await sleep(4000);await shot(name);R[name]={hs:hsId,at:p}};
 if(want('n2-manometer')){const id=await js("(()=>{const K=Object.keys((window.ARTP||{}).n2g||{});return K.includes('HY1')?'HY1':K[0]||null})()");R.n2id=id;
  if(id){const q=await js("(()=>{const n=ARTP.n2g["+JSON.stringify(id)+"];const v=new THREE.Vector3();n.g.getWorldPosition(v);return {x:v.x,y:v.y,z:v.z,fl:n.fl}})()");
   await js("(SIMDBG.teleport({x:"+q.x+",z:"+(q.z+.95)+",fl:"+q.fl+"},0),1)");await sleep(2500);
   const pt=await js("Math.atan2("+q.y+"-(SIMDBG.PL.y+SIMDBG.PL.eye),.95)");await js("(SIMDBG.PL.ry=0,SIMDBG.PL.pt="+pt+",1)");await sleep(4000);await shot('n2-manometer');R['n2-manometer']={at:q}}}
 R.closeIds=await js('HS.map(h=>h.id).filter(i=>/^(tag:WB1|cal:HY1|gnd:)/.test(i))');
 await close('status-tag-wb1','tag:WB1');
 await close('cal-sticker-hy1','cal:HY1');
 const g=R.closeIds.find(i=>/^gnd:/.test(i));if(g)await close('drum-earthing',g,{d:.9});
 R.errors=h.errors.slice(0,5);
}catch(e){R.fatal=String(e.stack||e).slice(0,500)}console.log(JSON.stringify(R));await h.close();process.exit(0)})();

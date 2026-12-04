/* Academy / UI artwork rendered from the REAL in-game models (Graphics). Capture only, not gameplay evidence.
   One studio rig for everything (same lights, exposure, lens), so all images match.
   - module cards 672x512 on white (+ WebP)             academy-m1..m5
   - transparent cut-outs 512x384 PNG + 1024x768 WebP   cut-<name>      (meshes fully inside a box around the real object)
   - Alex front 600x800 (transparent + white)            alex-front
   - in-world close-ups 1920x1080, HUD hidden, camera 1 m in front of the real point (diagnostic teleport, framing only)
   timeout 2400 flock -w 2400 /home/bio-dev/bio-team-handoff/heavy.lock node tools/qa/academy-shots.js [only-regex] */
const fs=require('fs');const {open}=require('../../sim/test/e2e/harness');
const OUT='/home/bio-dev/bio-team-handoff/graphics-academy',ONLY=process.argv[2]?new RegExp(process.argv[2]):null,want=n=>!ONLY||ONLY.test(n);
(async()=>{const h=await open({out:OUT,file:'index.html'}),{js,wait,sleep,tap,key,shot}=h;const R={};
try{await h.viewport(1920,1080);await h.load(true);await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'fp',120000);await sleep(6000);
 if(await js('document.querySelector("#app").classList.contains("tab-on")')){await key('Escape');await sleep(800)}
 /* studio: src = list of VIS ids | 'ALEX' | {box:[x0,y0,z0,x1,y1,z1]} region */
 await js(`(()=>{const {scene,R3D,VIS,HS,HSI,NPC,hsPos,SPOG}=GFXDBG;window.__studio=async function(src,w,hh,O){O=O||{};const S=new THREE.Scene();if(!O.alpha)S.background=new THREE.Color(0xffffff);
  S.add(new THREE.HemisphereLight(0xffffff,0xb0b4b8,.85));const d=new THREE.DirectionalLight(0xfff6ec,1.7);d.position.set(5,9,7);S.add(d);const d2=new THREE.DirectionalLight(0xdfe8ff,.55);d2.position.set(-7,4,-3);S.add(d2);const d3=new THREE.DirectionalLight(0xffffff,.35);d3.position.set(0,3,-9);S.add(d3);
  if(scene.environment)S.environment=scene.environment;const G=new THREE.Group();S.add(G);let n=0;
  const addObj=o=>{o.updateWorldMatrix(true,true);const c=o.isSkinnedMesh||o.type==='Group'&&o.getObjectByProperty('isSkinnedMesh',true)?THREE.SkeletonUtils.clone(o):o.clone(true);
   const m=o.matrixWorld;c.matrix.copy(m);c.matrix.decompose(c.position,c.quaternion,c.scale);G.add(c);n++};
  if(src.box){const b=new THREE.Box3(new THREE.Vector3(src.box[0],src.box[1],src.box[2]),new THREE.Vector3(src.box[3],src.box[4],src.box[5])),bb=new THREE.Box3();
   scene.traverse(o=>{if(!(o.isMesh)||o.isSkinnedMesh||!o.visible)return;let p=o,vis=true;while(p){if(!p.visible){vis=false;break}p=p.parent}if(!vis)return;
    if(o.material&&(o.material.transparent&&o.material.opacity<.05))return;bb.setFromObject(o);if(bb.isEmpty())return;if(b.containsBox(bb)){const c=o.clone(false);o.updateWorldMatrix(true,false);c.matrix.copy(o.matrixWorld);c.matrix.decompose(c.position,c.quaternion,c.scale);G.add(c);n++}})}
  else if(src.glb){const A=GFXDBG.ASSET;if(!A||!A[src.glb])return {err:'no asset '+src.glb};const g=await new Promise((ok,no)=>new THREE.GLTFLoader().parse(GFXDBG.chrBytes(A[src.glb]),'',ok,no));
   const o=g.scene;o.traverse(n=>{if(n.isMesh&&n.material){n.material.metalness=Math.min(n.material.metalness,.4);n.material.roughness=Math.max(n.material.roughness,.4)}});const b0=new THREE.Box3().setFromObject(o),s0=b0.getSize(new THREE.Vector3());
   const k=src.w?src.w/Math.max(s0.x,s0.z):(src.h||1)/s0.y;o.scale.setScalar(k);o.position.set(-(b0.min.x+b0.max.x)/2*k,-b0.min.y*k,-(b0.min.z+b0.max.z)/2*k);o.rotation.y=src.ry||0;G.add(o);n++;
   if(src.gnd){const W3=GFXDBG.W3,q=W3&&W3.gnd&&W3.gnd[src.gnd];if(q&&q.cl){const c=q.cl.clone(true);q.cl.updateWorldMatrix(true,true);c.matrix.copy(q.cl.matrixWorld);c.matrix.decompose(c.position,c.quaternion,c.scale);
     const d=new THREE.Vector3(q.to.x-q.home.x,0,q.to.z-q.home.z).normalize();c.position.set(-d.x*(s0.x*k/2+.01),q.to.y,-d.z*(s0.z*k/2+.01));G.add(c);n++}}}
  else for(const id of src){const o=id==='ALEX'?(NPC.trainer&&NPC.trainer.m.glb&&NPC.trainer.m.glb.root):(VIS[id]&&VIS[id].g);if(o)addObj(o)}
  if(!n)return {err:'empty'};if(O.matte)G.traverse(o=>{if(o.isMesh&&o.material&&!Array.isArray(o.material)){o.material=o.material.clone();o.material.metalness=Math.min(o.material.metalness,.35);o.material.roughness=Math.max(o.material.roughness,.38)}});G.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(G),sz=box.getSize(new THREE.Vector3()),ct=box.getCenter(new THREE.Vector3());
  const cv=document.createElement('canvas');cv.width=w;cv.height=hh;const rr=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:!!O.alpha,preserveDrawingBuffer:true});if(O.alpha)rr.setClearColor(0x000000,0);
  rr.outputEncoding=THREE.sRGBEncoding;rr.toneMapping=THREE.ACESFilmicToneMapping;rr.toneMappingExposure=O.exp||1;rr.localClippingEnabled=false;rr.physicallyCorrectLights=R3D.physicallyCorrectLights;
  const fov=O.fov||28,cam2=new THREE.PerspectiveCamera(fov,w/hh,.02,300),az=O.az!=null?O.az:.62,el=O.el!=null?O.el:.26;
  const fitH=sz.y/2/Math.tan(fov*Math.PI/360),fitW=Math.max(sz.x,sz.z)/2/Math.tan(fov*Math.PI/360)/(w/hh),rad=Math.max(fitH,fitW)*(O.k||1.25)+Math.max(sz.x,sz.z)/2;
  cam2.position.set(ct.x+Math.sin(az)*Math.cos(el)*rad,ct.y+Math.sin(el)*rad,ct.z+Math.cos(az)*Math.cos(el)*rad);cam2.lookAt(ct.x,ct.y+(O.dy||0),ct.z);rr.render(S,cam2);
  const url=cv.toDataURL('image/png');rr.dispose();rr.forceContextLoss();return {url,n,sz:[sz.x,sz.y,sz.z].map(v=>+v.toFixed(2))}};return 1})()`);
 const studio=async(name,src,w,hh,opt)=>{if(!want(name))return;const r=await js(`__studio(${JSON.stringify(src)},${w},${hh},${JSON.stringify(opt||{})})`);
  if(r&&r.url){fs.writeFileSync(OUT+'/'+name+'.png',Buffer.from(r.url.split(',')[1],'base64'));delete r.url}R[name]=r;console.log(name,JSON.stringify(r))};
 /* real positions from the game */
 R.P=await js(`(()=>{const {scene,R3D,VIS,HS,HSI,NPC,hsPos,SPOG}=GFXDBG;const p=id=>{const h=HSI[id];if(!h)return null;const q=hsPos(h);return [q.x,q.y,q.z]};const sc=HS.find(h=>h.ic==='scale'),gn=HS.find(h=>/^gnd:/.test(h.id));
  return {ppe:p('ppe'),tag:p('tag:WB1'),scale:sc?p(sc.id):null,gnd:gn?p(gn.id):null,gndId:gn?gn.id:null,vis:Object.keys(VIS).filter(k=>VIS[k]&&VIS[k].g)}})()`);
 /* module cards (white) */
 for(const id of ['WB1','HY1','F0','R1','Z1','R2','F1','R3','N1','T1','S1'])await studio('obj-'+id,[id],1024,768,{alpha:true,k:1.12});
 /* transparent cut-outs, rendered at 2x */
 const P=R.P,bx=(c,hx,y0,y1,hz)=>c?{box:[c[0]-hx,y0,c[2]-(hz||hx),c[0]+hx,y1,c[2]+(hz||hx)]}:null;
 const cut=async(name,src,opt)=>{if(src)await studio('cut-'+name,src,1024,768,Object.assign({alpha:true},opt||{}))};
 await cut('hy1-reactor',['HY1']);await cut('filter',['F0']);await cut('centrifuge',['Z1']);await cut('wb1-booth',['WB1']);
 if(P.ppe&&want('cut-ppe-locker-open'))await js('(()=>{const SPOG=GFXDBG.SPOG;if(SPOG&&SPOG.door){SPOG.door.rotation.y=SPOG.ang;SPOG.inside.visible=true;for(const k in SPOG.items)SPOG.items[k].visible=true}return 1})()');
 await cut('ppe-locker-open',bx(P.ppe,2.1,-.05,2.3,.75),{az:.45,el:.12,k:1.05});
 await cut('balance-terminal',{glb:'prop_floorscale',w:1.15},{az:.55});
 await cut('drum-with-clamp',{glb:'prop_drum',h:.88,gnd:P.gndId?P.gndId.slice(4):'DRUM'},{az:.7,el:.22});
 await cut('status-tag',bx(P.tag,.3,P.tag?P.tag[1]-.3:0,P.tag?P.tag[1]+.32:2,.2),{az:Math.PI,el:0,k:1.08});
 await cut('hose',{glb:'prop_hosereel',h:.85},{az:.4,el:.15});
 /* small in-game instruments as crisp studio cut-outs (the real dial/sticker meshes) */
 if(want('cut-n2-manometer')){const n=await js(`(()=>{const N=(GFXDBG.ARTP||window.ARTP||{}).n2g||{},id=N.HY1?'HY1':Object.keys(N)[0];if(!id)return null;const v=new THREE.Vector3();N[id].g.getWorldPosition(v);return [v.x,v.y,v.z]})()`);
  if(n)await cut('n2-manometer',{box:[n[0]-.1,n[1]-.2,n[2]-.08,n[0]+.1,n[1]+.09,n[2]+.08]},{az:0,el:.05,k:1.05,matte:true})}
 {const c=await js(`(()=>{const h=GFXDBG.HSI['cal:HY1'];if(!h)return null;const q=GFXDBG.hsPos(h);return [q.x,q.y,q.z]})()`);
  if(c){await cut('cal-sticker-a',{box:[c[0]-.15,c[1]-.15,c[2]-.15,c[0]+.15,c[1]+.15,c[2]+.15]},{az:0,el:0,k:1.1});await cut('cal-sticker-b',{box:[c[0]-.15,c[1]-.15,c[2]-.15,c[0]+.15,c[1]+.15,c[2]+.15]},{az:Math.PI,el:0,k:1.1})}}
 /* Alex */
 await studio('alex-front',['ALEX'],600,800,{alpha:true,az:Math.PI,el:.04,k:1.08,fov:22});
 await studio('alex-front-white',['ALEX'],600,800,{az:Math.PI,el:.04,k:1.08,fov:22});
 /* in-world close-ups */
 await js(`(()=>{const s=document.createElement('style');s.id='hidehud';s.textContent='body *{visibility:hidden!important}#c{visibility:visible!important}';document.head.appendChild(s);return 1})()`);
 const look=async(name,q,fl,a,dist)=>{const cx=q[0]+Math.sin(a)*dist,cz=q[2]+Math.cos(a)*dist,ry=Math.atan2(cx-q[0],cz-q[2]);
  await js(`(SIMDBG.teleport({x:${cx},z:${cz},fl:${fl}},${ry}),1)`);await sleep(2500);const pt=await js(`Math.atan2(${q[1]}-(SIMDBG.PL.y+SIMDBG.PL.eye),${dist})`);
  await js(`(SIMDBG.PL.ry=${ry},SIMDBG.PL.pt=${pt},1)`);await sleep(4500);await shot(name);R[name]={at:q}};
 const hp=async id=>js(`(()=>{const {scene,R3D,VIS,HS,HSI,NPC,hsPos,SPOG}=GFXDBG;const h=HSI[${JSON.stringify(id)}];if(!h)return null;const q=hsPos(h);return {q:[q.x,q.y,q.z],fl:h.fl!=null?h.fl:0}})()`);
 if(want('n2-manometer')){const n=await js(`(()=>{const N=(window.ARTP||{}).n2g||{},id=N.HY1?'HY1':Object.keys(N)[0];if(!id)return null;const v=new THREE.Vector3();N[id].g.getWorldPosition(v);return {q:[v.x,v.y,v.z],fl:N[id].fl,id}})()`);if(n)await look('n2-manometer',n.q,n.fl,0,.5)}
 if(want('locker25-open')&&P.ppe){await js('(()=>{const S=GFXDBG.SPOG;if(S&&S.door){S.door.rotation.y=S.ang;S.inside.visible=true;for(const k in S.items)S.items[k].visible=true;S.want=true}return 1})()');
  /* keep the door open while the game loop runs (spogTick closes it when no card is open) */
  await js('(()=>{const S=GFXDBG.SPOG;if(!S||S.__hold)return 1;S.__hold=1;const f=()=>{if(S.door){S.door.rotation.y=S.ang;S.inside.visible=true;S.k=1}requestAnimationFrame(f)};f();return 1})()');
  await look('locker25-open',[P.ppe[0]+.15,P.ppe[1]+.1,P.ppe[2]+.3],0,Math.PI,1.45)}
 for(const [name,id,d,a] of [['status-tag-wb1','tag:WB1',1.0,Math.PI],['cal-sticker-hy1','cal:HY1',.6,0]]){if(!want(name)||!id)continue;const p=await hp(id);if(p)await look(name,p.q,p.fl,a,d);else R[name]={err:'no hotspot '+id}}
 R.errors=h.errors.slice(0,5);
}catch(e){R.fatal=String(e.stack||e).slice(0,500)}fs.writeFileSync(OUT+'/academy-shots.json',JSON.stringify(R,null,1));console.log(JSON.stringify(R).slice(0,1500));await h.close();process.exit(0)})();

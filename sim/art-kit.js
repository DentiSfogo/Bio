/* ================= art-kit: material kit and grounding for the production hall and WB-101 (Technical Art) =================
   One pass after the world is built (worldInit chain, last art module). Static, cosmetic: no process value, no per-frame work,
   no new shader variant after the first frame (everything is assigned before the warm-up of sim/gfx.js runs).
   1. MATERIAL KIT (assets/env/kit_*.webp, made by tools/env/make_textures.py, table in assets/env/kit.json): tileable normal and
      roughness maps for brushed and bead-blasted stainless, the self-levelling epoxy floor, powder coat, the cleanroom sandwich
      panel with its flush joint, galvanised steel, rubber and sealed concrete. The existing shared materials are upgraded IN PLACE
      (the same Material objects every batch already uses): the mean roughness, the colour and the metalness of each stay what
      the art direction set; the maps add the micro-surface (grain direction, orange peel, slow gloss change, joints).
   2. GROUNDING: one baked contact-shadow layer for the whole ground floor. The static scene is drawn once from above into a
      height map (orthographic, 3.5 cm per texel), every texel gets the occlusion of what stands near it (two radii: contact and
      ambient), and one transparent plane 4 mm above the floor shows it. 1 draw call, 2 triangles, 1 texture; made once after
      the game starts and once more if props arrived later. People, the cart and the doors are not in it.
   Draw calls: sim/gfx.js batches the plain one-per-mesh materials of the scene code by equal properties and gives every textured
   material its own identity. So by default only materials that are ALREADY shared objects are upgraded (GMP.M, ART.M, the plant
   floor): no batch is split. ?kit=all also upgrades the plain per-mesh materials by class (comparison; needs texture identity in
   the batch key of gfx.js before it can be the default).
   ?kit=0 switches the module off (A/B pairs), ?kit=mat / ?kit=ao one half only. KITDBG (tools/qa/kit-shots.js): audit(), state. */
const KIT={on:true,mat:true,ao:true,loose:false,tx:{},done:false,stats:{mats:{},skipped:0},bake:null,err:null};
try{const v=new URLSearchParams(location.search).get('kit');if(v==='0')KIT.on=false;else if(v==='mat')KIT.ao=false;else if(v==='ao')KIT.mat=false;else if(v==='all')KIT.loose=true}catch(e){}
/* mean of the roughness map (G) per set: the material's own roughness is divided by it, so the mean stays what it was */
const KIT_SET={ss_brush:{g:.24,tile:[.5,.5]},ss_bead:{g:.42,tile:[.25,.25]},epoxy:{g:.365,tile:[4,4]},powder:{g:.465,tile:[.25,.25]},panel:{g:.38,tile:[1.2,3]},galv:{g:.40,tile:[.6,.6]},rubber:{g:.82,tile:[.25,.25]},concrete:{g:.74,tile:[2,2]}};
function kitTex(set,map,rx,ry){const k='kit_'+set+'_'+map,key=k+'@'+rx.toFixed(3)+'x'+ry.toFixed(3);if(key in KIT.tx)return KIT.tx[key];if(typeof ASSET==='undefined'||!ASSET[k])return KIT.tx[key]=null;
 const t=new THREE.TextureLoader().load(ASSET[k]);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;t.repeat.set(rx,ry);if(map==='c')t.encoding=THREE.sRGBEncoding;t.name=key;return KIT.tx[key]=t}
function kitHas(set){return typeof ASSET!=='undefined'&&!!ASSET['kit_'+set+'_n']&&!!ASSET['kit_'+set+'_orm']}
/* the micro-surface of a set on an existing material; rx, ry = repeats over the material's UVs; ns = normal strength */
function kitApply(m,set,rx,ry,ns,o){if(!m||m.userData.kit||!kitHas(set))return false;const S=KIT_SET[set];o=o||{};
 m.normalMap=kitTex(set,'n',rx,ry);m.normalScale.set(ns,ns);m.roughnessMap=kitTex(set,'orm',rx,ry);m.roughness=Math.min(1,m.roughness/S.g);
 if(o.colour){const c=kitTex(set,'c',rx,ry);if(c){m.map=c;if(o.white)m.color.setHex(0xffffff)}}
 m.userData.kit=set;m.needsUpdate=true;KIT.stats.mats[set]=(KIT.stats.mats[set]||0)+1;return true}
/* which set suits a material nobody named: decided from what it is (metalness, roughness, colour), never from where it is */
function kitClass(m){if(!m.isMeshStandardMaterial||m.userData.kit||m.map||m.normalMap||m.roughnessMap||m.transparent||m.skinning||m.morphTargets||m.vertexColors)return null;
 if(m.emissive&&(m.emissive.r+m.emissive.g+m.emissive.b)>.02)return null;const hsl=m.color.getHSL({h:0,s:0,l:0});
 if(m.metalness>=.85)return m.roughness>=.4?(hsl.s<.12?'galv':null):hsl.s<.12&&hsl.l>.45?(m.roughness>=.34?'ss_bead':'ss_brush'):null;
 if(m.metalness>.3)return null;
 if(hsl.l<.16&&m.roughness>=.75)return 'rubber';
 if(m.roughness>=.3&&m.roughness<=.72&&hsl.l<.86)return 'powder';   /* painted steel: frames, cabinets, guards, coloured pipes */
 return null}
function kitMaterials(){const M=typeof GMP!=='undefined'?GMP.M:{},A=typeof ART!=='undefined'?ART.M:{};
 /* the named ones */
 if(M.floor)kitApply(M.floor,'epoxy',.25,.25,1,{colour:true,white:true});            /* world UVs in metres: 4 m tile */
 /* wall panels: first real frames (kit/k1, WB-101) showed diagonal streaks and a darker wall instead of a clean panel, so the
    panel set is not applied by default until it is tuned on a GPU (?kit=all keeps it for that work) */
 if(M.wall&&KIT.loose){const m=M.wall;if(kitHas('panel')&&!m.userData.kit){m.normalMap=kitTex('panel','n',1/1.2,1/3);m.normalScale.set(1,1);m.roughnessMap=kitTex('panel','orm',1/1.2,1/3);m.roughness=Math.min(1,m.roughness/KIT_SET.panel.g);m.userData.kit='panel';m.needsUpdate=true;KIT.stats.mats.panel=(KIT.stats.mats.panel||0)+1}}
 for(const k of['ss','trim'])if(M[k])kitApply(M[k],'ss_brush',2,2,.8);
 if(A.ss)kitApply(A.ss,'ss_brush',4,2,.8);if(A.ssd)kitApply(A.ssd,'ss_bead',4,4,.8);if(A.zinc)kitApply(A.zinc,'galv',2,2,.8);if(A.rub)kitApply(A.rub,'rubber',4,4,.8);
 /* the plant floor of sim/gfx.js (one plane, its own UVs 0..1) and everything nobody named */
 const seen=new Set(),skip=new Set();if(typeof NPC!=='undefined')for(const id in NPC)if(NPC[id].m&&NPC[id].m.g)skip.add(NPC[id].m.g);if(typeof W3!=='undefined'&&W3.me&&W3.me.g)skip.add(W3.me.g);
 (window.PEOPLE||[]).forEach(p=>{if(p.g)skip.add(p.g)});
 const walk=o=>{if(skip.has(o)||o.isSkinnedMesh)return;const m=o.material;
  if(o.isMesh&&m&&!Array.isArray(m)&&!seen.has(m)){seen.add(m);
   const P=o.geometry&&o.geometry.type==='PlaneGeometry'?o.geometry.parameters:null;
   if(P&&m.map&&m.map.image&&m.map.image.width===256&&m.roughness===.4&&m.metalness===0&&P.width*P.height>60&&!m.userData.kit&&kitHas('epoxy')){   /* gfx.js epoxy */
    const rx=P.width/4,ry=P.height/4;m.map=kitTex('epoxy','c',rx,ry);m.color.setHex(0xffffff);m.normalMap=kitTex('epoxy','n',rx,ry);m.normalScale.set(1,1);m.roughnessMap=kitTex('epoxy','orm',rx,ry);m.roughness=Math.min(1,.4/KIT_SET.epoxy.g);
    m.userData.kit='epoxy';m.needsUpdate=true;KIT.stats.mats.epoxy=(KIT.stats.mats.epoxy||0)+1;KIT.stats.floor=[+P.width.toFixed(1),+P.height.toFixed(1)]}
   else if(KIT.loose){const c=kitClass(m);if(c){const d=c==='ss_brush'?[4,2]:c==='ss_bead'||c==='rubber'?[4,4]:c==='galv'?[2,2]:[6,6];if(!kitApply(m,c,d[0],d[1],c==='powder'?.5:.8))KIT.stats.skipped++}}}
  for(const ch of o.children)walk(ch)};
 walk(scene)}
/* ---------- grounding: baked contact shadows of the ground floor ---------- */
const KIT_AO={x0:-18.2,x1:18.2,z0:-5.2,z1:15.0,top:2.3,px:1024,pz:576,y:.004};   /* the plant's ground floor with a margin; what is lower than `top` counts */
function kitAoHidden(){const L=[];const add=g=>{if(g&&g.visible){g.visible=false;L.push(g)}};
 if(typeof NPC!=='undefined')for(const id in NPC)add(NPC[id].m&&NPC[id].m.g);if(typeof W3!=='undefined'&&W3.me)add(W3.me.g);(window.PEOPLE||[]).forEach(p=>add(p.g));
 if(typeof GMPDOOR!=='undefined')for(const k in GMPDOOR)add(GMPDOOR[k].piv);
 scene.traverse(o=>{if(o.visible&&(o.userData.kitAo||o.isSprite||o.isPoints||o.isLine||/(^|[-_ ])(cart|trolley|hands|held|splat|sky|backdrop|marker|hotspot)([-_ ]|$)|gmp-ao/i.test(o.name||'')))add(o)});return L}
function kitAoBake(){const A=KIT_AO,W=A.px,H=A.pz;if(typeof R3D==='undefined'||!R3D||!scene)return false;
 const oc=new THREE.OrthographicCamera(A.x0,A.x1,-A.z0,-A.z1,0,A.top+.5);oc.position.set(0,A.top,0);oc.up.set(0,0,-1);oc.lookAt(0,0,0);oc.updateMatrixWorld(true);oc.updateProjectionMatrix();
 const rt=new THREE.WebGLRenderTarget(W,H,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:true}),dm=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide}),db=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.BackSide});
 const hid=kitAoHidden(),ov=scene.overrideMaterial,bg=scene.background,cu=typeof CULL!=='undefined'?CULL.on:null,sh=R3D.shadowMap.autoUpdate,prev=R3D.getRenderTarget(),cc=R3D.getClearColor(new THREE.Color()),ca=R3D.getClearAlpha();
 const px=new Uint8Array(W*H*4),pb=new Uint8Array(W*H*4);let ok=true;
 try{if(cu!=null)CULL.on=false;scene.overrideMaterial=dm;scene.background=null;R3D.shadowMap.autoUpdate=false;R3D.setRenderTarget(rt);R3D.setClearColor(0xffffff,1);R3D.clear();R3D.render(scene,oc);R3D.readRenderTargetPixels(rt,0,0,W,H,px);
  scene.overrideMaterial=db;R3D.clear();R3D.render(scene,oc);R3D.readRenderTargetPixels(rt,0,0,W,H,pb)}
 catch(e){ok=false;KIT.err=String(e&&e.message||e)}
 scene.overrideMaterial=ov;scene.background=bg;R3D.shadowMap.autoUpdate=sh;if(cu!=null)CULL.on=cu;R3D.setRenderTarget(prev);R3D.setClearColor(cc,ca);for(const g of hid)g.visible=true;rt.dispose();dm.dispose();db.dispose();if(!ok)return false;
 /* height above the floor per texel (0 = floor or nothing, up to `top`); rows of the read-back run from the far edge (z1) to z0.
    A thing taller than `top` is cut open by the camera's near plane: the first surface seen is then a back face (the inside of a
    wall, a column, a tall vessel), and the texel counts as occupied to the full height. */
 const N=W*H,hgt=new Float32Array(N),far=A.top+.5,dep=(p,i)=>(p[i]/4278190080+p[i+1]/16711680+p[i+2]/65280+p[i+3]/255)*(255/256);let occ=0,cut=0;
 for(let i=0;i<N;i++){const d=dep(px,i*4),b=dep(pb,i*4),y=A.top-d*far;if(d<.999&&Math.abs(d-b)<2e-4){hgt[i]=A.top;cut++}else hgt[i]=y>.03?Math.min(A.top,y):0;if(hgt[i]>0)occ++}
 /* occlusion: what stands there darkens the floor around it. contact = within 0.18 m (weight by how low the thing starts to matter:
    everything that reaches the floor region counts), ambient = within 0.9 m. Box blurs (two passes each) are enough at this softness. */
 const m0=new Float32Array(N);for(let i=0;i<N;i++)m0[i]=hgt[i]>0?1:0;
 const blur=(src,r)=>{const t=new Float32Array(N),o=new Float32Array(N),k=1/(2*r+1);
  for(let y=0;y<H;y++){let s=0;const b=y*W;for(let x=-r;x<=r;x++)s+=src[b+Math.min(W-1,Math.max(0,x))];for(let x=0;x<W;x++){t[b+x]=s*k;s+=src[b+Math.min(W-1,x+r+1)]-src[b+Math.max(0,x-r)]}}
  for(let x=0;x<W;x++){let s=0;for(let y=-r;y<=r;y++)s+=t[Math.min(H-1,Math.max(0,y))*W+x];for(let y=0;y<H;y++){o[y*W+x]=s*k;s+=t[Math.min(H-1,y+r+1)*W+x]-t[Math.max(0,y-r)*W+x]}}return o};
 const mpp=(A.x1-A.x0)/W,c1=blur(blur(m0,Math.max(1,Math.round(.09/mpp))),Math.max(1,Math.round(.09/mpp))),c2=blur(blur(m0,Math.round(.45/mpp)),Math.round(.45/mpp));
 const cv=document.createElement('canvas');cv.width=W;cv.height=H;const cx=cv.getContext('2d'),im=cx.createImageData(W,H),D=im.data;let mx=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(H-1-y)*W+x,j=(y*W+x)*4;   /* canvas row 0 = z0 side (v = 1 with flipY) */
  /* on the floor next to things: contact up to .42, ambient up to .26; under things (occupied texel) the floor is not seen from above: same value, so an open frame or a table gets its shadow too */
  const a=Math.min(.6,Math.min(1,c1[i]*1.9)*.42+Math.min(1,c2[i]*1.5)*.26);D[j]=14;D[j+1]=18;D[j+2]=22;D[j+3]=Math.round(a*255);if(a>mx)mx=a}
 cx.putImageData(im,0,0);
 let P=KIT.bake;if(!P){const t=new THREE.CanvasTexture(cv);t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;
  const mat=new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});mat.name='kit-ground-ao';
  const g=new THREE.PlaneGeometry(A.x1-A.x0,A.z1-A.z0);g.rotateX(-Math.PI/2);const mesh=new THREE.Mesh(g,mat);mesh.position.set((A.x0+A.x1)/2,A.y,(A.z0+A.z1)/2);mesh.name='kit-ground-ao';mesh.userData.kitAo=true;mesh.userData.art=true;mesh.renderOrder=1;mesh.matrixAutoUpdate=false;mesh.updateMatrix();mesh.raycast=()=>{};
  scene.add(mesh);P=KIT.bake={mesh,tex:t,n:0}}else{P.tex.image=cv;P.tex.needsUpdate=true}
 P.n++;P.cut=+(cut/N).toFixed(3);P.occ=+(occ/N).toFixed(3);P.max=+mx.toFixed(2);P.meshes=kitCount();return true}
function kitCount(){let n=0;scene.traverse(o=>{if(o.isMesh)n++});return n}
/* made when play starts (the world and its props are there), checked again later by frame count, never by the clock */
function kitTick(){if(!KIT.on||!KIT.ao||KIT.err)return;const B=KIT.bake;KIT.f=(KIT.f||0)+1;
 if(!B){if(typeof GM!=='undefined'&&GM.started&&KIT.f>2)try{kitAoBake()}catch(e){KIT.err=String(e&&e.stack||e)}return}
 if(B.n<3&&KIT.f%900===0&&kitCount()!==B.meshes)try{kitAoBake()}catch(e){KIT.err=String(e&&e.stack||e)}}
function kitInit(){if(!KIT.on||KIT.done)return;KIT.done=true;if(KIT.mat)try{kitMaterials()}catch(e){KIT.err=String(e&&e.stack||e);console.warn('art-kit',e)}
 if(typeof gfxWarm==='function'&&typeof GFXW!=='undefined')GFXW.want=GFXW.want||'kit'}
{const wi=worldInit,wp=worldPre;worldInit=function(){wi();try{kitInit()}catch(e){console.warn('art-kit',e)}};
 worldPre=function(dt){wp(dt);try{kitTick()}catch(e){if(!KIT.err){KIT.err=String(e&&e.stack||e);console.warn('art-kit',e)}}}}
/* diagnostics for tools/qa/kit-shots.js: what the scene is made of (materials by kind, triangles, meshes) and what the renderer drew */
if(typeof window!=='undefined')window.KITDBG={KIT,bake:()=>kitAoBake(),
 state:()=>({on:KIT.on,mat:KIT.mat,ao:KIT.ao,err:KIT.err,stats:KIT.stats,textures:Object.keys(KIT.tx).filter(k=>KIT.tx[k]).length,bake:KIT.bake?{n:KIT.bake.n,cut:KIT.bake.cut,occ:KIT.bake.occ,max:KIT.bake.max,meshes:KIT.bake.meshes}:null}),
 /* one frame of the current view, counted over all its passes (shadow maps and the post stack included) */
 info:()=>{const inf=R3D.info,ar=inf.autoReset;inf.autoReset=false;inf.reset();try{R3D.render(scene,cam)}finally{inf.autoReset=ar}const r=inf.render,m=inf.memory;return {calls:r.calls,triangles:r.triangles,geometries:m.geometries,textures:m.textures,programs:inf.programs?inf.programs.length:null}},
 audit:()=>{const M=new Map();let meshes=0,tris=0;scene.traverse(o=>{if(!o.isMesh||!o.geometry)return;meshes++;const g=o.geometry,t=g.index?g.index.count/3:g.attributes.position?g.attributes.position.count/3:0;tris+=t;
   for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m)continue;let e=M.get(m);if(!e){e={name:m.name||'',type:m.type.replace('Mesh','').replace('Material',''),col:m.color?m.color.getHexString():'',r:m.roughness!=null?+m.roughness.toFixed(2):null,mt:m.metalness!=null?+m.metalness.toFixed(2):null,
      map:!!m.map,nm:!!m.normalMap,rm:!!m.roughnessMap,tr:!!m.transparent,em:m.emissive?m.emissive.getHexString():'',kit:m.userData.kit||'',uv:!!g.attributes.uv,gt:g.type.replace('Geometry','').replace('Buffer','B'),n:0,t:0};M.set(m,e)}e.n++;e.t+=t}});
  return {meshes,tris:Math.round(tris),materials:M.size,top:[...M.values()].sort((a,b)=>b.t-a.t).slice(0,60).map(e=>(e.t=Math.round(e.t),e))}}};

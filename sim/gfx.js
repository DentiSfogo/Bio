/* ================= RESA: COLORE, CONTRASTO, PAVIMENTO =================
   Same scene and physical materials (CC0 warehouse HDRI, steel, concrete), rendered less "CAD": ACES filmic, one fixed
   exposure, neutral 4000-4500 K light (docs/ART_DIRECTION.md "Swiss GMP, calm precision"): no coloured mood light.
   Plant floor: light grey epoxy (RAL 7035 family, roughness ~.4) with a faint deterministic mottle and trolley wear;
   room walls: off-white sandwich panels (the panel joints are added per room in sim/art-rooms.js). */
{const wi0=worldInit;worldInit=function(){wi0();try{
  if(typeof R3D!=='undefined'&&R3D){R3D.toneMappingExposure*=.86}
  /* neutral daylight-white sun and sky: no warm/blue cast on the white panels */
  scene.traverse(o=>{if(o.isDirectionalLight)o.color.setHex(0xfff4e8);else if(o.isHemisphereLight){o.color.setHex(0xfbfaf7);o.groundColor.setHex(0x8a8f92)}});
  /* RAL 7035 epoxy (deterministic: no Math.random, same floor on every load) */
  let sd=7;const rnd=()=>(sd=sd*16807%2147483647)/2147483647;
  const ep=document.createElement('canvas');ep.width=ep.height=256;{const x=ep.getContext('2d');x.fillStyle='#c3c7c5';x.fillRect(0,0,256,256);
   for(let i=0;i<60;i++){const px=rnd()*256,py=rnd()*256,r=20+rnd()*60,g=x.createRadialGradient(px,py,0,px,py,r),d=rnd()<.5;g.addColorStop(0,d?'rgba(60,64,66,.035)':'rgba(255,255,255,.035)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(px-r,py-r,2*r,2*r)}
   for(let i=0;i<5200;i++){const v=rnd()<.5;x.fillStyle=v?'rgba(255,255,255,.05)':'rgba(40,44,46,.05)';x.fillRect(rnd()*256,rnd()*256,1,1)}}
  const epT=new THREE.CanvasTexture(ep);epT.wrapS=epT.wrapT=THREE.RepeatWrapping;epT.repeat.set(12,4);epT.anisotropy=8;epT.encoding=THREE.sRGBEncoding;
  scene.traverse(o=>{const m=o.material;if(!m||!m.color||Array.isArray(m))return;const hx=m.color.getHex();
   /* ground-floor epoxy of the plant: light grey, satin, soft reflections of the luminaires */
   if(hx===0xaab8ae&&o.geometry&&o.geometry.type==='PlaneGeometry'){m.color.setHex(0xffffff);m.map=epT;m.roughness=.4;m.metalness=0;m.envMapIntensity=.75;if(m.normalScale)m.normalScale.set(.06,.06);m.needsUpdate=true}
   /* room walls: off-white panel (not pure white, so a wall still reads as a wall up close) */
   else if(hx===0xe7ebee){m.color.setHex(0xe2e6e8);m.roughness=.6}
   /* stainless and metal surfaces: full environment reflections */
   else if(m.isMeshStandardMaterial&&m.metalness>.6&&m.envMapIntensity===1){m.envMapIntensity=1.2}
   /* legacy luminaire diffusers (warm yellow emissive) -> neutral white LED */
   else if(m.emissive&&m.emissive.getHex()===0xffe9a0){m.color.setHex(0xf7f8f8);m.emissive.setHex(0xfffbf4)}})
 }catch(e){console.error('gfx',e)}}}
/* ---- post stack (three.js r128 examples, vendor/: EffectComposer, UnrealBloomPass, FXAAShader; MIT) ----
   Order after the render recipe: scene into an sRGB target (same tone mapping and encoding as on screen), bloom with
   threshold on the LED panels only (8-bit input = clamped), FXAA to screen. No SAO / Reflector: both render the scene
   again (Garderobe ~960 draw calls) and break the frame budget; contact AO is baked into the room shells, the floor
   reads the PMREM environment instead. On: high/medium tier for real users. Off: low tier, automated browsers (keeps
   gate timing unchanged) unless ?post=1 or localStorage bio-post=1; ?post=0 forces off. */
const POST={on:false,c:null,bloom:null,fxaa:null,w:0,h:0,err:null,frames:0,pref:null,dead:false,v2:null};
function postPref(){let v=null;try{v=new URLSearchParams(location.search).get('post')||localStorage.getItem('bio-post')}catch(e){}
 if(v==='0'||!THREE.EffectComposer||!THREE.UnrealBloomPass||!THREE.FXAAShader)return false;return v==='1'||!navigator.webdriver}
function postWanted(){return POST.pref&&!POST.dead&&!(typeof PERF!=='undefined'&&PERF.tier==='low')}
function postSize(){const v=R3D.getDrawingBufferSize(POST.v2);if(v.x===POST.w&&v.y===POST.h)return;POST.w=v.x;POST.h=v.y;const pr=R3D.getPixelRatio();
 POST.c.setPixelRatio(pr);POST.c.setSize(v.x/pr,v.y/pr);POST.fxaa.material.uniforms.resolution.value.set(1/v.x,1/v.y)}
function postInstall(){if(POST.c||typeof R3D==='undefined'||!R3D)return;POST.pref=postPref();if(!POST.pref)return;POST.v2=new THREE.Vector2();
 const c=new THREE.EffectComposer(R3D);for(const rt of[c.renderTarget1,c.renderTarget2])rt.texture.encoding=THREE.sRGBEncoding;
 /* strength, radius, threshold (sRGB 0..1): only the LED panels (toneMapped false, 1.0) and specular hot spots pass */
 const b=new THREE.UnrealBloomPass(new THREE.Vector2(256,256),.32,.45,.93);const f=new THREE.ShaderPass(THREE.FXAAShader);f.renderToScreen=true;c.addPass(b);c.addPass(f);
 POST.c=c;POST.bloom=b;POST.fxaa=f;
 const raw=R3D.render;R3D.render=function(s,cm){
  if(!(s&&s.isScene)||!postWanted()){POST.on=false;return raw.call(this,s,cm)}
  const cur=R3D.render,inf=R3D.info,ar=inf.autoReset;
  try{postSize();R3D.setRenderTarget(c.readBuffer);raw.call(this,s,cm);
   /* passes: raw renderer (no outer wrappers), draw calls added to the scene's count of this frame */
   R3D.render=raw;inf.autoReset=false;b.render(R3D,c.writeBuffer,c.readBuffer,0,false);f.render(R3D,null,c.readBuffer,0,false);POST.on=true;POST.frames++}
  catch(e){POST.err=String(e&&e.message||e).slice(0,200);POST.dead=true;POST.on=false;console.warn('post',e);R3D.setRenderTarget(null);raw.call(this,s,cm)}
  finally{R3D.render=cur;inf.autoReset=ar;R3D.setRenderTarget(null)}}}
{const wi=worldInit;worldInit=function(){wi();try{postInstall()}catch(e){POST.err=String(e).slice(0,200)}}}
window.POSTDBG=POST;
/* ---- per-room culling (F01): portal + small-detail culling inside the renderer's frustum test ----
   Patches THREE.Frustum.intersectsObject only (render and shadow culling); object.visible, layers and raycasts stay
   untouched. Each mesh is zoned once by its world bounding sphere (re-zoned when it moves): inside a portal room, fully
   outside all portal rooms, or mixed (never portal-culled). In first person on the ground floor, below the ceilings, an
   object on the other side of a portal room's opening is drawn only if its sphere meets the pyramid from the camera
   through that opening. Everywhere: spheres under 1.5 px radius on screen are skipped. ?cull=0 switches it off. */
const CULL={on:true,fp:false,f:0,cx:0,cy:0,cz:0,cam:null,P:[],tested:0,culled:0,portal:0,detail:0,frame:-1,
 rooms:[{k:'spog',b:[13.2,0,8.2,17.2,3.05,12.4],door:[[14.0,0,8.2],[15.2,0,8.2],[15.2,2.2,8.2],[14.0,2.2,8.2]]},
  {k:'wb1',b:[-16.3,0,-1.0,-10.75,3.6,3.35],door:[[-14.95,0,3.35],[-10.75,0,3.35],[-10.75,2.35,3.35],[-14.95,2.35,3.35]]}]};
try{if(new URLSearchParams(location.search).get('cull')==='0')CULL.on=false}catch(e){}
function cullSphereBox(c,r,b){const dx=Math.max(b[0]-c.x,0,c.x-b[3]),dy=Math.max(b[1]-c.y,0,c.y-b[4]),dz=Math.max(b[2]-c.z,0,c.z-b[5]);return dx*dx+dy*dy+dz*dz<=r*r}
function cullInside(c,r,b){return c.x-r>=b[0]-.05&&c.x+r<=b[3]+.05&&c.y-r>=b[1]-.05&&c.y+r<=b[4]+.05&&c.z-r>=b[2]-.05&&c.z+r<=b[5]+.05}
function cullPt(p,b){return p.x>b[0]&&p.x<b[3]&&p.y>b[1]&&p.y<b[4]&&p.z>b[2]&&p.z<b[5]}
function cullZone(o){const g=o.geometry;if(!g)return null;if(!g.boundingSphere)g.computeBoundingSphere();const s=g.boundingSphere;if(!s||!isFinite(s.radius))return null;
 const e=o.matrixWorld.elements,c=s.center.clone().applyMatrix4(o.matrixWorld),r=s.radius*Math.sqrt(Math.max(e[0]*e[0]+e[1]*e[1]+e[2]*e[2],e[4]*e[4]+e[5]*e[5]+e[6]*e[6],e[8]*e[8]+e[9]*e[9]+e[10]*e[10]));
 let z=-1;for(let i=0;i<CULL.rooms.length;i++){const b=CULL.rooms[i].b;if(cullInside(c,r,b)){z=i;break}if(cullSphereBox(c,r,b)){z=-2;break}}
 return {c,r,z,tx:e[12],ty:e[13],tz:e[14]}}
/* camera state, once per frame: zone of the camera and, per portal room, the 4 inward planes of camera -> opening */
function cullFrame(){const c=CULL.cam=typeof cam!=='undefined'?cam:null;if(!c)return;const p=c.position;CULL.cx=p.x;CULL.cy=p.y;CULL.cz=p.z;
 CULL.fp=typeof VIEW!=='undefined'&&VIEW==='fp'&&typeof PL!=='undefined'&&!PL.sg&&!(PL.fl>0)&&p.y<2.95;
 let cz=-1;CULL.rooms.forEach((R,i)=>{if(cullPt(p,R.b))cz=i});CULL.camZ=cz;
 const dbh=R3D.getDrawingBufferSize(CULL.v2||(CULL.v2=new THREE.Vector2())).y;CULL.f=dbh/2/Math.tan((c.fov||60)*Math.PI/360);
 CULL.P=CULL.rooms.map(R=>{const q=R.door,ctr=[0,0,0];for(const v of q)for(let k=0;k<3;k++)ctr[k]+=v[k]/4;const pl=[];
  for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4],ax=a[0]-p.x,ay=a[1]-p.y,az=a[2]-p.z,bx=b[0]-p.x,by=b[1]-p.y,bz=b[2]-p.z;
   let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
   if(nx*(ctr[0]-p.x)+ny*(ctr[1]-p.y)+nz*(ctr[2]-p.z)<0){nx=-nx;ny=-ny;nz=-nz}
   pl.push([nx,ny,nz])}
  return pl})}
function cullKeep(o){let z=o.__cz;const e=o.matrixWorld.elements;
 if(z===undefined||(z&&(z.tx!==e[12]||z.ty!==e[13]||z.tz!==e[14]))){
  /* only objects of the world scene (full-screen quads, PMREM and other helper renders are never touched) */
  let r=o;while(r.parent)r=r.parent;if(typeof scene==='undefined'||r!==scene)return true;z=o.__cz=cullZone(o)}
 if(!z)return true;
 CULL.tested++;const dx=z.c.x-CULL.cx,dy=z.c.y-CULL.cy,dz=z.c.z-CULL.cz,d=Math.sqrt(dx*dx+dy*dy+dz*dz);
 if(d>z.r&&z.r*CULL.f<1.5*(d-z.r)){CULL.detail++;return false}
 if(!CULL.fp||z.z===-2)return true;
 for(let i=0;i<CULL.rooms.length;i++){if((CULL.camZ===i)===(z.z===i))continue;const pl=CULL.P[i];
  /* opening plane: if the camera stands within 0.3 m of it, skip (the pyramid degenerates) */
  const R=CULL.rooms[i],oz=R.door[0][2];if(Math.abs(CULL.cz-oz)<.3)continue;
  for(const n of pl)if(n[0]*dx+n[1]*dy+n[2]*dz<-z.r){CULL.portal++;return false}}
 return true}
{const F=THREE.Frustum.prototype,io=F.intersectsObject;F.intersectsObject=function(o){if(!io.call(this,o))return false;if(!CULL.on||o.isSkinnedMesh||o.isInstancedMesh)return true;
  if(CULL.frame!==(R3D.info.render.frame|0)){CULL.frame=R3D.info.render.frame|0;CULL.tested=CULL.culled=CULL.portal=CULL.detail=0;cullFrame()}
  try{return cullKeep(o)}catch(e){CULL.err=String(e).slice(0,200);CULL.on=false;return true}}}
window.CULLDBG=CULL;
/* ---- static batching by material (F01, render recipe "merge by material") ----
   Meshes that stayed still for 120 frames are merged per (cell, material, shadow flags, attribute layout) into one mesh;
   cells = portal rooms (Garderobe, WB1) and an 8 m grid elsewhere, so frustum and portal culling still work. Originals stay in
   the scene untouched (visible, raycasts, references, shared materials: colour changes reach the batch); they are only skipped
   by the renderer's frustum test. A batch rebuilds without an original as soon as that original moves, is hidden (itself or a
   parent) or leaves the scene; it then renders on its own again. Excluded: skinned / instanced / morph / transparent /
   multi-material / renderOrder / custom onBeforeRender / non-float attributes / radius > 4 m. ?merge=0 switches it off. */
const MRG={on:true,phase:0,t0:0,tm:0,fm:0,view:'',passes:0,snap:null,batches:[],n:0,src:0,err:null,rebuilt:0,grp:null};
try{if(new URLSearchParams(location.search).get('merge')==='0')MRG.on=false}catch(e){}
const MRG_ATTR={position:3,normal:3,uv:2,uv2:2,color:0};
function mrgSig(o){const e=o.matrixWorld.elements;return e[0]+','+e[2]+','+e[5]+','+e[12]+','+e[13]+','+e[14]}
function mrgSame(o,a,j){const e=o.matrixWorld.elements,b=j*6;return a[b]===e[0]&&a[b+1]===e[2]&&a[b+2]===e[5]&&a[b+3]===e[12]&&a[b+4]===e[13]&&a[b+5]===e[14]}
function mrgEffVis(o){let p=o;while(p){if(!p.visible)return false;if(p===scene)return true;p=p.parent}return false}
function mrgOk(o){if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||!o.frustumCulled||o.renderOrder||o.__mergeNo||o.__mrgB)return false;
 const m=o.material,g=o.geometry;if(!m||Array.isArray(m)||m.transparent||!g||!g.isBufferGeometry)return false;
 if(o.onBeforeRender!==THREE.Object3D.prototype.onBeforeRender)return false;if(g.morphAttributes&&Object.keys(g.morphAttributes).length)return false;
 const a=g.attributes;if(!a.position||!a.normal)return false;for(const k in a){if(!(k in MRG_ATTR))return false;const at=a[k];if(at.normalized||at.isInterleavedBufferAttribute||!(at.array instanceof Float32Array))return false}
 if(g.index&&g.index.count>196608)return false;if(!g.boundingSphere)g.computeBoundingSphere();const s=g.boundingSphere,e=o.matrixWorld.elements;
 const sc=Math.sqrt(Math.max(e[0]*e[0]+e[1]*e[1]+e[2]*e[2],e[4]*e[4]+e[5]*e[5]+e[6]*e[6],e[8]*e[8]+e[9]*e[9]+e[10]*e[10]));if(!(s.radius*sc<=4))return false;
 return mrgEffVis(o)}
function mrgCell(o){const z=cullZone(o);if(!z)return null;if(z.z>=0)return 'r'+z.z;return 'g'+Math.floor(z.c.x/8)+','+Math.floor(z.c.y/6)+','+Math.floor(z.c.z/8)}
function mrgKey(o){const g=o.geometry,a=g.attributes;let sig='';for(const k of Object.keys(a).sort())sig+=k+a[k].itemSize;return o.material.uuid+'|'+(o.castShadow?1:0)+(o.receiveShadow?1:0)+'|'+sig}
function mrgBuild(list){const first=list[0],g0=first.geometry,names=Object.keys(g0.attributes);let nv=0,ni=0;
 for(const o of list){const g=o.geometry;nv+=g.attributes.position.count;ni+=g.index?g.index.count:g.attributes.position.count}
 const out={};for(const k of names)out[k]=new Float32Array(nv*g0.attributes[k].itemSize);const idx=nv>65535?new Uint32Array(ni):new Uint16Array(ni);
 const v=new THREE.Vector3(),nm=new THREE.Matrix3();let vo=0,io=0;
 for(const o of list){const g=o.geometry,A=g.attributes,c=A.position.count,M=o.matrixWorld;nm.getNormalMatrix(M);const flip=M.determinant()<0;
  for(let i=0;i<c;i++){v.fromBufferAttribute(A.position,i).applyMatrix4(M);out.position.set([v.x,v.y,v.z],(vo+i)*3);
   v.fromBufferAttribute(A.normal,i).applyMatrix3(nm).normalize();out.normal.set([v.x,v.y,v.z],(vo+i)*3)}
  for(const k of names){if(k==='position'||k==='normal')continue;out[k].set(A[k].array.subarray(0,c*A[k].itemSize),vo*A[k].itemSize)}
  if(g.index){const s=g.index.array;for(let i=0;i<g.index.count;i+=3){idx[io+i]=s[i]+vo;idx[io+i+1]=(flip?s[i+2]:s[i+1])+vo;idx[io+i+2]=(flip?s[i+1]:s[i+2])+vo}io+=g.index.count}
  else{for(let i=0;i<c;i+=3){idx[io+i]=vo+i;idx[io+i+1]=vo+(flip?i+2:i+1);idx[io+i+2]=vo+(flip?i+1:i+2)}io+=c}
  vo+=c}
 const G=new THREE.BufferGeometry();for(const k of names)G.setAttribute(k,new THREE.BufferAttribute(out[k],g0.attributes[k].itemSize));G.setIndex(new THREE.BufferAttribute(idx,1));G.computeBoundingSphere();
 const m=new THREE.Mesh(G,first.material);m.castShadow=first.castShadow;m.receiveShadow=first.receiveShadow;m.matrixAutoUpdate=false;m.raycast=()=>{};m.name='mrg-batch';m.__mergeNo=true;return m}
function mrgMake(key,list){const B={key,list:list.slice(),mesh:null,snap:(()=>{const a=new Float64Array(list.length*6);list.forEach((o,j)=>{const e=o.matrixWorld.elements;a.set([e[0],e[2],e[5],e[12],e[13],e[14]],j*6)});return a})(),mat:list.map(o=>o.material),geo:list.map(o=>o.geometry)};B.mesh=mrgBuild(B.list);MRG.grp.add(B.mesh);for(const o of B.list)o.__mrgB=B;MRG.batches.push(B);return B}
/* anisotropic filtering for repeated textures (grating / floor moire at grazing angles): once per texture, after its image is there */
function gfxAniso(){const mx=Math.min(8,R3D.capabilities.getMaxAnisotropy?R3D.capabilities.getMaxAnisotropy():1);if(mx<=1)return;
 scene.traverse(o=>{const m=o.material;if(!m||Array.isArray(m))return;for(const k of['map','normalMap','roughnessMap','metalnessMap','aoMap']){const t=m[k];
  if(t&&t.isTexture&&!t.isDataTexture&&t.anisotropy<mx&&t.image&&(t.image.width||t.image.length)){t.anisotropy=mx;t.needsUpdate=true}}})}
function mrgRun(){try{gfxAniso()}catch(e){}if(!MRG.grp){MRG.grp=new THREE.Group();MRG.grp.name='mrg-static';scene.add(MRG.grp)}
 const groups=new Map();scene.traverse(o=>{if(o===MRG.grp||!mrgOk(o)||!o.__mrgT||o.__mrgT!==mrgSig(o))return;
  const c=mrgCell(o);if(!c)return;const k=c+'#'+mrgKey(o);let l=groups.get(k);if(!l)groups.set(k,l=[]);l.push(o)});
 for(const [k,l] of groups)if(l.length>=2)mrgMake(k,l);MRG.passes++;MRG.n=MRG.batches.length;MRG.src=MRG.batches.reduce((a,b)=>a+b.list.length,0)}
function mrgMark(){scene.traverse(o=>{if(o.isMesh&&!o.__mrgB)o.__mrgT=mrgSig(o)})}
/* per frame: an original that moved / hid / left the scene leaves its batch for good, the batch rebuilds */
function mrgWatch(){for(let i=MRG.batches.length-1;i>=0;i--){const B=MRG.batches[i];let bad=null;
  for(let j=0;j<B.list.length;j++){const o=B.list[j];if(!mrgEffVis(o)||!mrgSame(o,B.snap,j)||o.material!==B.mat[j]||o.geometry!==B.geo[j]){(bad||(bad=[])).push(o)}}
  if(!bad)continue;for(const o of bad){o.__mergeNo=true;o.__mrgB=null}MRG.grp.remove(B.mesh);B.mesh.geometry.dispose();MRG.batches.splice(i,1);MRG.rebuilt++;
  const keep=B.list.filter(o=>!bad.includes(o));for(const o of keep)o.__mrgB=null;if(keep.length>=2)mrgMake(B.key,keep)}MRG.n=MRG.batches.length}
/* passes (render scheduling only, no process values): mark 1.5 s after start / after a view change / every 10 s,
   merge what stayed still and visible 2 s (and >= 3 frames) later */
function mrgTick(){if(!MRG.on||MRG.err||typeof scene==='undefined')return;const now=performance.now(),f=R3D.info.render.frame|0;if(!MRG.t0)MRG.t0=now;
 const v=(typeof VIEW!=='undefined'?VIEW:'')+(typeof GM!=='undefined'&&GM.started?'1':'0');if(v!==MRG.view){MRG.view=v;MRG.phase=0;MRG.t0=now}
 if(MRG.phase===0&&now-MRG.t0>1500){mrgMark();MRG.tm=now;MRG.fm=f;MRG.phase=1}
 else if(MRG.phase===1&&now-MRG.tm>2000&&f-MRG.fm>=3){mrgRun();MRG.phase=0;MRG.t0=now+8500}
 if(MRG.batches.length)mrgWatch()}
{const wp=worldPre;worldPre=function(dt){wp(dt);try{const a=performance.now();mrgTick();MRG.ms=performance.now()-a;if(MRG.ms>(MRG.maxMs||0))MRG.maxMs=Math.round(MRG.ms)}catch(e){MRG.err=String(e&&e.message||e).slice(0,200);console.warn('merge',e);
  for(const B of MRG.batches){for(const o of B.list)o.__mrgB=null;MRG.grp&&MRG.grp.remove(B.mesh)}MRG.batches=[]}}}
{const F=THREE.Frustum.prototype,io2=F.intersectsObject;F.intersectsObject=function(o){if(o.__mrgB)return false;return io2.call(this,o)}}
window.MRGDBG=MRG;
/* ?prof=1 (VPS diagnostics, render scheduling only): per-frame CPU split worldPre / batching / render and a GPU flush estimate
   (1-pixel readPixels after every 4th render) into window.GPROF.fr = [t, preMs, mrgMs, renderMs, gpuMs, calls, tris] */
const GPROF={on:/[?&]prof=1/.test(location.search),fr:[],n:0};window.GPROF=GPROF;
if(GPROF.on){{const wp=worldPre;worldPre=function(dt){const a=performance.now();GPROF.t=a;wp(dt);GPROF.pre=performance.now()-a}}
 {const wi=worldInit;worldInit=function(){const r=wi.apply(this,arguments);try{const gl=R3D.getContext(),rr=R3D.render,px=new Uint8Array(4);
  R3D.render=function(sc,cm){const a=performance.now();rr.call(R3D,sc,cm);const b=performance.now();if(sc!==scene)return;let g=-1;
   if(++GPROF.n%4===0){gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);g=+(performance.now()-b).toFixed(1)}
   GPROF.fr.push([Math.round(GPROF.t||a),+(GPROF.pre||0).toFixed(1),+(MRG.ms||0).toFixed(1),+(b-a).toFixed(1),g,R3D.info.render.calls,R3D.info.render.triangles]);if(GPROF.fr.length>400)GPROF.fr.shift()}}catch(e){GPROF.err=String(e)}return r}}}

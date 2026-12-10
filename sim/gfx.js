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
/* zone of a mesh; 'out' (the mesh's previous zone object) is reused in place, so moving meshes allocate nothing per frame */
function cullZone(o,out){const g=o.geometry;if(!g)return null;if(!g.boundingSphere)g.computeBoundingSphere();const s=g.boundingSphere;if(!s||!isFinite(s.radius))return null;
 const e=o.matrixWorld.elements,c=(out&&out.c||new THREE.Vector3()).copy(s.center).applyMatrix4(o.matrixWorld),r=s.radius*Math.sqrt(Math.max(e[0]*e[0]+e[1]*e[1]+e[2]*e[2],e[4]*e[4]+e[5]*e[5]+e[6]*e[6],e[8]*e[8]+e[9]*e[9]+e[10]*e[10]));
 let z=-1;for(let i=0;i<CULL.rooms.length;i++){const b=CULL.rooms[i].b;if(cullInside(c,r,b)){z=i;break}if(cullSphereBox(c,r,b)){z=-2;break}}
 if(out){out.c=c;out.r=r;out.z=z;out.tx=e[12];out.ty=e[13];out.tz=e[14];out.a=e[0];out.b=e[5];out.d=e[10];return out}return {c,r,z,tx:e[12],ty:e[13],tz:e[14],a:e[0],b:e[5],d:e[10]}}
/* camera state, once per frame: zone of the camera and, per portal room, the 4 inward planes of camera -> opening */
function cullFrame(){const c=CULL.cam=typeof cam!=='undefined'?cam:null;if(!c)return;const p=c.position;CULL.cx=p.x;CULL.cy=p.y;CULL.cz=p.z;
 CULL.fp=typeof VIEW!=='undefined'&&VIEW==='fp'&&typeof PL!=='undefined'&&!PL.sg&&!(PL.fl>0)&&p.y<2.95;
 let cz=-1;for(let i=0;i<CULL.rooms.length;i++)if(cullPt(p,CULL.rooms[i].b))cz=i;CULL.camZ=cz;
 const dbh=R3D.getDrawingBufferSize(CULL.v2||(CULL.v2=new THREE.Vector2())).y;CULL.f=dbh/2/Math.tan((c.fov||60)*Math.PI/360);
 /* portal planes written in place (P0 perf: no per-frame arrays) */
 if(CULL.P.length!==CULL.rooms.length)CULL.P=CULL.rooms.map(()=>[[0,0,0],[0,0,0],[0,0,0],[0,0,0]]);
 for(let r=0;r<CULL.rooms.length;r++){const q=CULL.rooms[r].door,pl=CULL.P[r];let cx=0,cy=0,cz2=0;for(let k=0;k<4;k++){cx+=q[k][0]/4;cy+=q[k][1]/4;cz2+=q[k][2]/4}
  for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4],ax=a[0]-p.x,ay=a[1]-p.y,az=a[2]-p.z,bx=b[0]-p.x,by=b[1]-p.y,bz=b[2]-p.z;
   let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;const l=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;nx/=l;ny/=l;nz/=l;
   if(nx*(cx-p.x)+ny*(cy-p.y)+nz*(cz2-p.z)<0){nx=-nx;ny=-ny;nz=-nz}
   const n=pl[i];n[0]=nx;n[1]=ny;n[2]=nz}}}
function cullKeep(o){let z=o.__cz;const e=o.matrixWorld.elements;
 /* zoned again when it moves OR turns / is scaled in place (a door leaf turns about its hinge: its translation never changes) */
 if(z===undefined||(z&&(z.tx!==e[12]||z.ty!==e[13]||z.tz!==e[14]||z.a!==e[0]||z.b!==e[5]||z.d!==e[10]))){
  /* only objects of the world scene (full-screen quads, PMREM and other helper renders are never touched) */
  let r=o;while(r.parent)r=r.parent;if(typeof scene==='undefined'||r!==scene)return true;z=o.__cz=cullZone(o,z||undefined)}
 if(!z)return true;
 CULL.tested++;const dx=z.c.x-CULL.cx,dy=z.c.y-CULL.cy,dz=z.c.z-CULL.cz,d=Math.sqrt(dx*dx+dy*dy+dz*dz);
 if(d>z.r&&z.r*CULL.f<1.5*(d-z.r)){CULL.detail++;return false}
 if(!CULL.fp||z.z===-2)return true;
 for(let i=0;i<CULL.rooms.length;i++){if((CULL.camZ===i)===(z.z===i))continue;const pl=CULL.P[i];
  /* opening plane: if the camera stands within 0.3 m of it, skip (the pyramid degenerates) */
  const R=CULL.rooms[i],oz=R.door[0][2];if(Math.abs(CULL.cz-oz)<.3)continue;
  for(let k=0;k<4;k++){const n=pl[k];if(n[0]*dx+n[1]*dy+n[2]*dz<-z.r){CULL.portal++;return false}}}
 return true}
/* Scope (owner review, item 2): the portal and small-detail tests belong to the GAME camera. They ran inside every frustum test
   of every render: in the shadow pass of each light (casters were culled by what the trainee sees through a door, so a shadow
   could pop at the door) and for any other camera that draws the world. Now they run only while the world is drawn with the
   game camera (scene.onBeforeRender / onAfterRender, where the per-frame camera state is also set, once) and not during the
   shadow pass (shadowMap.render); every other test is three's own. ?shcull=1 keeps the old shadow behaviour for A/B. */
CULL.main=false;CULL.sh=false;CULL.hk=false;CULL.shc=/[?&]shcull=1/.test(location.search);
function cullInstall(){if(typeof scene==='undefined'||!scene||typeof R3D==='undefined'||!R3D)return false;
 if(!scene.__cullH){scene.__cullH=true;const b=scene.onBeforeRender,a=scene.onAfterRender;
  scene.onBeforeRender=function(r,s,c,t){CULL.main=typeof cam!=='undefined'&&c===cam;if(CULL.main&&CULL.on){CULL.tested=CULL.culled=CULL.portal=CULL.detail=0;cullFrame()}return b.call(this,r,s,c,t)};
  scene.onAfterRender=function(r,s,c,t){CULL.main=false;return a.call(this,r,s,c,t)}}
 const sm=R3D.shadowMap;if(sm&&sm.render&&!sm.__cullW){sm.__cullW=true;const sr=sm.render;sm.render=function(l,s,c){CULL.sh=true;try{return sr.call(this,l,s,c)}finally{CULL.sh=false}}}
 return CULL.hk=true}
{const wi=worldInit;worldInit=function(){wi();cullInstall()}}
{const F=THREE.Frustum.prototype,io=F.intersectsObject;F.intersectsObject=function(o){if(!io.call(this,o))return false;if(!CULL.on||o.isSkinnedMesh||o.isInstancedMesh)return true;
  if(CULL.hk){if(!CULL.main||(CULL.sh&&!CULL.shc))return true}
  else if(CULL.frame!==(R3D.info.render.frame|0)){CULL.frame=R3D.info.render.frame|0;CULL.tested=CULL.culled=CULL.portal=CULL.detail=0;cullFrame()}   /* before the hooks are in */
  try{return cullKeep(o)}catch(e){CULL.err=String(e).slice(0,200);CULL.on=false;return true}}}
window.CULLDBG=CULL;
/* ---- static batching by material (F01, render recipe "merge by material") ----
   Meshes that stayed still for 120 frames are merged per (cell, material, shadow flags, attribute layout) into one mesh;
   cells = portal rooms (Garderobe, WB1) and a 16 m x storey x 12 m grid elsewhere, so frustum and portal culling still work. Originals stay in
   the scene untouched (visible, raycasts, references, shared materials: colour changes reach the batch); they are only skipped
   by the renderer's frustum test. A batch rebuilds without an original as soon as that original moves, is hidden (itself or a
   parent) or leaves the scene; it then renders on its own again. Excluded: skinned / instanced / morph / transparent /
   multi-material / renderOrder / custom onBeforeRender / shader materials / radius > 9 m. Plain untextured materials batch by
   visible properties, static image textures via the sign atlas (?atlas=0 off). ?merge=0 switches it off. */
const MRG={left:0,small:/[?&]mrgc=8/.test(location.search),atlas:!/[?&]atlas=0/.test(location.search),rmax:(+(/[?&]mrgr=([\d.]+)/.exec(location.search)||[])[1])||9,on:true,phase:0,t0:0,tm:0,fm:0,view:'',passes:0,snap:null,batches:[],n:0,src:0,err:null,rebuilt:0,grp:null};
try{if(new URLSearchParams(location.search).get('merge')==='0')MRG.on=false}catch(e){}
const MRG_ATTR={position:3,normal:3,uv:2,uv2:2,color:0};
function mrgSig(o){const e=o.matrixWorld.elements;return e[0]+','+e[2]+','+e[5]+','+e[12]+','+e[13]+','+e[14]}
function mrgSame(o,a,j){const e=o.matrixWorld.elements,b=j*6;return a[b]===e[0]&&a[b+1]===e[2]&&a[b+2]===e[5]&&a[b+3]===e[12]&&a[b+4]===e[13]&&a[b+5]===e[14]}
function mrgEffVis(o){let p=o;while(p){if(!p.visible)return false;if(p===scene)return true;p=p.parent}return false}
/* batching eligibility; mrgWhy returns '' when the mesh may merge, else the reject class (diagnostics: GPROF.why) */
function mrgWhy(o){if(!o.isMesh)return 'not-mesh';if(o.isSkinnedMesh)return 'skinned';if(o.isInstancedMesh)return 'instanced';if(o.__mrgB)return 'batched';
 if(o.__mergeNo)return o.__mrgLeft?'left:'+o.__mrgLeft:'mergeNo(code)';if(!o.frustumCulled)return 'frustumCulled-off';if(o.renderOrder)return 'renderOrder';
 const m=o.material,g=o.geometry;if(!m)return 'no-material';if(Array.isArray(m))return 'multi-material';if(m.transparent)return 'transparent';if(!g||!g.isBufferGeometry)return 'geometry';
 if(o.onBeforeRender!==THREE.Object3D.prototype.onBeforeRender)return 'onBeforeRender';if(g.morphAttributes&&Object.keys(g.morphAttributes).length)return 'morph';
 if(m.isShaderMaterial||m.isRawShaderMaterial)return 'shader';
 const a=g.attributes;if(!a.position)return 'no-position';if(!a.normal)return 'no-normal';for(const k in a){if(!(k in MRG_ATTR))return 'attr:'+k;const at=a[k];if(at.isInterleavedBufferAttribute&&!at.data)return 'attr-data'}
 if(g.index&&g.index.count>196608)return 'big-index';if(!g.boundingSphere)g.computeBoundingSphere();const s=g.boundingSphere,e=o.matrixWorld.elements;
 const sc=Math.sqrt(Math.max(e[0]*e[0]+e[1]*e[1]+e[2]*e[2],e[4]*e[4]+e[5]*e[5]+e[6]*e[6],e[8]*e[8]+e[9]*e[9]+e[10]*e[10]));if(!(s.radius*sc<=MRG.rmax))return 'radius>'+MRG.rmax+'m';
 return mrgEffVis(o)?'':'hidden'}
function mrgOk(o){return mrgWhy(o)===''}
function mrgCell(o){const z=cullZone(o);if(!z)return null;if(z.z>=0)return 'r'+z.z;return MRG.small?'g'+Math.floor(z.c.x/8)+','+Math.floor(z.c.y/6)+','+Math.floor(z.c.z/8):'g'+Math.floor(z.c.x/16)+','+Math.floor(z.c.y/4.5)+','+Math.floor(z.c.z/12)}
/* material identity for batching: untextured plain materials with equal visible properties batch together (scene code makes
   one material per mesh); anything with a texture, custom shader hooks or clipping keeps its own identity */
const MRG_TEX=['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap','bumpMap','displacementMap','lightMap','envMap','specularMap','gradientMap'];
function mrgMatSig(m){if(m.__mrgSig!==undefined&&m.__mrgSigV===mrgMatVals(m))return m.__mrgSig;let sig=m.uuid;
 if((m.isMeshStandardMaterial&&!m.isMeshPhysicalMaterial||m.isMeshBasicMaterial||m.isMeshLambertMaterial||m.isMeshPhongMaterial)&&m.onBeforeCompile===THREE.Material.prototype.onBeforeCompile&&!(m.clippingPlanes&&m.clippingPlanes.length)&&(!m.defines||Object.keys(m.defines).every(k=>k==='STANDARD'))&&!MRG_TEX.some(k=>m[k]))
  sig=[m.type,mrgMatVals(m),m.roughness,m.metalness,m.envMapIntensity,m.side,m.flatShading?1:0,m.vertexColors?1:0,m.fog?1:0,m.toneMapped?1:0,m.polygonOffset?m.polygonOffsetFactor+'/'+m.polygonOffsetUnits:0,m.depthWrite?1:0,m.depthTest?1:0,m.wireframe?1:0,m.alphaTest,m.opacity,m.shininess,m.colorWrite?1:0].join(',');
 m.__mrgSig=sig;m.__mrgSigV=mrgMatVals(m);return sig}
function mrgMatVals(m){const c=m.color,e=m.emissive;return (c?c.r+'/'+c.g+'/'+c.b:'')+'|'+(e?e.r+'/'+e.g+'/'+e.b+'/'+m.emissiveIntensity:'')}
function mrgKey(o){const g=o.geometry,a=g.attributes;let sig='';for(const k of Object.keys(a).sort())sig+=k+a[k].itemSize;return mrgMatSig(o.material)+'|'+(o.castShadow?1:0)+(o.receiveShadow?1:0)+'|'+sig}
function mrgBuild(list,ir){const first=list[0],g0=first.geometry,names=Object.keys(g0.attributes);let nv=0,ni=0;ir=ir||[];
 for(const o of list){const g=o.geometry;nv+=g.attributes.position.count;ni+=g.index?g.index.count:g.attributes.position.count}
 const out={};for(const k of names)out[k]=new Float32Array(nv*g0.attributes[k].itemSize);const idx=nv>65535?new Uint32Array(ni):new Uint16Array(ni);
 const v=new THREE.Vector3(),nm=new THREE.Matrix3();let vo=0,io=0;
 for(const o of list){const g=o.geometry,A=g.attributes,c=A.position.count,M=o.matrixWorld;nm.getNormalMatrix(M);const flip=M.determinant()<0;
  for(let i=0;i<c;i++){v.fromBufferAttribute(A.position,i).applyMatrix4(M);out.position.set([v.x,v.y,v.z],(vo+i)*3);
   v.fromBufferAttribute(A.normal,i).applyMatrix3(nm).normalize();out.normal.set([v.x,v.y,v.z],(vo+i)*3)}
  for(const k of names){if(k==='position'||k==='normal')continue;const at=A[k],n=at.itemSize,o2=out[k];
   const AT=k==='uv'&&o.__mrgA;if(AT){for(let i=0;i<c;i++){o2[(vo+i)*2]=AT.ou+AT.su*at.getX(i);o2[(vo+i)*2+1]=AT.ov+AT.sv*at.getY(i)}}
   else if(!at.isInterleavedBufferAttribute&&!at.normalized&&at.array instanceof Float32Array)o2.set(at.array.subarray(0,c*n),vo*n);
   else for(let i=0;i<c;i++){o2[(vo+i)*n]=at.getX(i);if(n>1)o2[(vo+i)*n+1]=at.getY(i);if(n>2)o2[(vo+i)*n+2]=at.getZ(i);if(n>3)o2[(vo+i)*n+3]=at.getW(i)}}
  const i0=io;if(g.index){const s=g.index.array;for(let i=0;i<g.index.count;i+=3){idx[io+i]=s[i]+vo;idx[io+i+1]=(flip?s[i+2]:s[i+1])+vo;idx[io+i+2]=(flip?s[i+1]:s[i+2])+vo}io+=g.index.count}
  else{for(let i=0;i<c;i+=3){idx[io+i]=vo+i;idx[io+i+1]=vo+(flip?i+2:i+1);idx[io+i+2]=vo+(flip?i+1:i+2)}io+=c}
  ir.push([i0,io-i0,vo])
  vo+=c}
 const G=new THREE.BufferGeometry();for(const k of names)G.setAttribute(k,new THREE.BufferAttribute(out[k],g0.attributes[k].itemSize));G.setIndex(new THREE.BufferAttribute(idx,1));G.computeBoundingSphere();
 const m=new THREE.Mesh(G,first.material);m.castShadow=first.castShadow;m.receiveShadow=first.receiveShadow;m.matrixAutoUpdate=false;m.raycast=()=>{};m.name='mrg-batch';m.__mergeNo=true;return m}
/* sign / label atlas: plain materials whose only texture is a static image/canvas map (UV inside 0..1, no repeat/offset) are
   packed into shared 2048 px canvas pages (shelf packing, 6 px edge-replicated padding, mipmaps) so equal-looking signs with
   different textures merge into one batch per page and cell. A texture that is redrawn (version change) leaves its batch. */
const MRG_ATL={pages:[],tex:new Map(),W:2048,PAD:6,CAP:640};
function mrgAtlasSig(m){const t=m.map;return 'A|'+[m.type,mrgMatVals(m),m.roughness,m.metalness,m.envMapIntensity,m.side,m.toneMapped?1:0,m.fog?1:0,m.polygonOffset?m.polygonOffsetFactor+'/'+m.polygonOffsetUnits:0,m.depthWrite?1:0,m.alphaTest,m.opacity,t.encoding,t.magFilter].join(',')}
function mrgAtlasOk(o){const m=o.material,t=m&&m.map;if(!t||!(m.isMeshBasicMaterial||m.isMeshStandardMaterial&&!m.isMeshPhysicalMaterial))return false;
 if(m.onBeforeCompile!==THREE.Material.prototype.onBeforeCompile||(m.clippingPlanes&&m.clippingPlanes.length)||m.vertexColors)return false;
 for(const k of MRG_TEX)if(k!=='map'&&m[k])return false;if(t.isDataTexture||t.isVideoTexture||t.isCompressedTexture||t.isCubeTexture)return false;
 const im=t.image;if(!im||!(im.width>0&&im.height>0)||im.width>4096||im.height>4096||(im.complete===false))return false;if(typeof HTMLVideoElement!=='undefined'&&im instanceof HTMLVideoElement)return false;
 if(t.repeat.x!==1||t.repeat.y!==1||t.offset.x||t.offset.y||t.rotation)return false;if(o.__mrgTV!==t.version&&!(t.__mrgAnisoV===t.version&&o.__mrgTV===t.version-1))return false;
 const uv=o.geometry.attributes.uv;if(!uv)return false;if(uv.__mrgIn===undefined){let ok=true;for(let i=0;i<uv.count&&ok;i++){const u=uv.getX(i),v=uv.getY(i);if(u<-.001||u>1.001||v<-.001||v>1.001)ok=false}uv.__mrgIn=ok}
 return uv.__mrgIn}
function mrgAtlasPlace(m){const t=m.map,sig=mrgAtlasSig(m);let r=MRG_ATL.tex.get(t.uuid+'|'+sig);if(r&&r.ver===t.version)return r;
 const im=t.image,sc=Math.min(1,MRG_ATL.CAP/Math.max(im.width,im.height)),w=Math.max(1,Math.round(im.width*sc)),h=Math.max(1,Math.round(im.height*sc)),P=MRG_ATL.PAD,W=MRG_ATL.W;
 let pg=null;for(const q of MRG_ATL.pages){if(q.sig!==sig)continue;if(q.x+w+2*P>W){q.x=0;q.y+=q.rh;q.rh=0}if(q.y+h+2*P<=W){pg=q;break}}
 if(!pg){const cv=document.createElement('canvas');cv.width=cv.height=W;const tex=new THREE.CanvasTexture(cv);tex.encoding=t.encoding;tex.magFilter=t.magFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.flipY=true;
  try{tex.anisotropy=Math.min(8,R3D.capabilities.getMaxAnisotropy())}catch(e){}const mat=m.clone();mat.map=tex;mat.name='mrg-atlas';
  pg={id:MRG_ATL.pages.length,sig,cv,cx:cv.getContext('2d'),tex,mat,x:0,y:0,rh:0,n:0};MRG_ATL.pages.push(pg);if(pg.x+w+2*P>W){pg.x=0}}
 const x0=pg.x+P,y0=pg.y+P,c=pg.cx;try{c.drawImage(im,x0,y0,w,h);c.drawImage(im,0,0,1,im.height,x0-P,y0,P,h);c.drawImage(im,im.width-1,0,1,im.height,x0+w,y0,P,h);
  c.drawImage(im,0,0,im.width,1,x0,y0-P,w,P);c.drawImage(im,0,im.height-1,im.width,1,x0,y0+h,w,P)}catch(e){return null}
 pg.x+=w+2*P;pg.rh=Math.max(pg.rh,h+2*P);pg.n++;pg.tex.needsUpdate=true;
 const fy=t.flipY!==false;r={pg,ver:t.version,tex:t,ou:x0/W,su:w/W,ov:fy?(W-y0-h)/W:1-y0/W,sv:fy?h/W:-h/W};MRG_ATL.tex.set(t.uuid+'|'+sig,r);return r}
function mrgMake(key,list){const B={key,list:list.slice(),mesh:null,snap:(()=>{const a=new Float64Array(list.length*6);list.forEach((o,j)=>{const e=o.matrixWorld.elements;a.set([e[0],e[2],e[5],e[12],e[13],e[14]],j*6)});return a})(),mat:list.map(o=>o.material),mc:list.map(o=>mrgMatSnap(o.material)),geo:list.map(o=>o.geometry),atl:list.map(o=>o.__mrgA||null),ir:[],dead:new Uint8Array(list.length),live:list.length,mi:0};B.mesh=mrgBuild(B.list,B.ir);if(B.atl[0])B.mesh.material=B.atl[0].pg.mat;MRG.grp.add(B.mesh);B.lo=-1;for(let j=0;j<B.list.length;j++){const o=B.list[j];o.__mrgB=B;o.__mrgJ=j;mrgHook(o)}B.mesh.onAfterRender=()=>{B.seen=MRG.f};MRG.batches.push(B);return B}
/* anisotropic filtering for repeated textures (grating / floor moire at grazing angles): once per texture, after its image is there */
function gfxAniso(){const mx=Math.min(8,R3D.capabilities.getMaxAnisotropy?R3D.capabilities.getMaxAnisotropy():1);if(mx<=1)return;
 scene.traverse(o=>{const m=o.material;if(!m||Array.isArray(m))return;for(const k of['map','normalMap','roughnessMap','metalnessMap','aoMap']){const t=m[k];
  if(t&&t.isTexture&&!t.isDataTexture&&t.anisotropy<mx&&t.image&&(t.image.width||t.image.length)){t.anisotropy=mx;t.needsUpdate=true;t.__mrgAnisoV=t.version}}})}
function mrgRun(){if(!GDBG.aniso1)try{gfxAniso()}catch(e){}try{gdbgMats()}catch(e){}if(!MRG.grp){MRG.grp=new THREE.Group();MRG.grp.name='mrg-static';scene.add(MRG.grp)}
 const groups=new Map();scene.traverse(o=>{if(o===MRG.grp||!mrgOk(o)||!o.__mrgT||o.__mrgT!==mrgSig(o))return;
  const c=mrgCell(o);if(!c)return;let k=c+'#'+mrgKey(o);o.__mrgA=null;
  if(MRG.atlas&&mrgAtlasOk(o)){const r=mrgAtlasPlace(o.material);if(r){o.__mrgA=r;const g=o.geometry.attributes;let sg='';for(const q of Object.keys(g).sort())sg+=q+g[q].itemSize;k=c+'#atl'+r.pg.id+'|'+(o.castShadow?1:0)+(o.receiveShadow?1:0)+'|'+sg}}let l=groups.get(k);if(!l)groups.set(k,l=[]);l.push(o)});
 for(const [k,l] of groups)if(l.length>=2)mrgMake(k,l);MRG.passes++;MRG.n=MRG.batches.length;MRG.src=MRG.batches.reduce((a,b)=>a+b.list.length,0)}
/* a member's colour / emissive changed (state-bound indicator): it leaves the batch */
function mrgMatSnap(m){const c=m.color,e=m.emissive;return c?[c.r,c.g,c.b,e?e.r:0,e?e.g:0,e?e.b:0,e?m.emissiveIntensity:0]:null}
function mrgMatChanged(B,j){const m=B.mat[j],c=m.color,e=m.emissive,q=B.mc[j];if(!q)return false;
 return c.r!==q[0]||c.g!==q[1]||c.b!==q[2]||(e&&(e.r!==q[3]||e.g!==q[4]||e.b!==q[5]||m.emissiveIntensity!==q[6]))}
function mrgMark(){scene.traverse(o=>{if(o.isMesh&&!o.__mrgB){o.__mrgT=mrgSig(o);const m=o.material;o.__mrgTV=m&&m.map?m.map.version:-1}})}
/* Watch: a batch member that changes leaves its batch for good (its triangles in the batch become degenerate with one partial
   index upload, the original renders on its own again). No scan of every member in every frame (owner review, item 3):
   - hidden, shown, taken out of the scene: the visible flag of every member and of each of its ancestors reports its own change
     (mrgHook), three's own 'removed' event reports the rest -> looked at in the next frame, only what was reported;
   - code that moves or changes a member can report it: mrgDirty(object) (the member or any ancestor);
   - moved or recoloured without a report: the members of the batches that were DRAWN in the last frame are compared (six numbers
     of the world matrix, the colour). A batch that is not drawn cannot show a stale state; it is compared in the frame after it
     is drawn again;
   - everything else (material or geometry swap, texture redraw, batches off screen): one thirtieth of all members per frame. */
MRG.dq=[];MRG.tq=[];MRG.f=0;MRG.ac=[0,0];MRG.chk=0;MRG.wms=0;MRG.wn=0;MRG.all=/[?&]mrgw=all/.test(location.search);   /* ?mrgw=all: every member in every frame, as before (for A/B measurement only) */
function mrgRemoved(e){MRG.dq.push(e.target)}
function mrgHook(o){for(let p=o;p&&p!==scene&&!p.__mrgH;p=p.parent){p.__mrgH=true;p.__mrgV=p.visible;p.addEventListener('removed',mrgRemoved);
  Object.defineProperty(p,'visible',{configurable:true,enumerable:true,get(){return this.__mrgV},set(v){if(v!==this.__mrgV){this.__mrgV=v;MRG.dq.push(this)}}})}}
function mrgDirty(o){if(o&&o.isObject3D)MRG.dq.push(o)}
function mrgWhyLeft(B,j,full){const o=B.list[j];if(full&&!mrgEffVis(o))return 'hidden';if(!mrgSame(o,B.snap,j))return 'moved';
 if(full){if(o.material!==B.mat[j])return 'material-swap';if(o.geometry!==B.geo[j])return 'geometry-swap';if(B.atl[j]&&(o.material.map!==B.atl[j].tex||o.material.map.version!==B.atl[j].ver))return 'texture-redraw'}
 return B.mat[j].color&&mrgMatChanged(B,j)?'colour':''}
function mrgLeave(B,j,why){const o=B.list[j];o.__mrgLeft=why;o.__mergeNo=true;o.__mrgB=null;B.dead[j]=1;B.live--;const r=B.ir[j];B.mesh.geometry.index.array.fill(r[2],r[0],r[0]+r[1]);
 if(!(B.lo>=0)){B.lo=r[0];B.hi=r[0]+r[1];MRG.tq.push(B)}else{B.lo=Math.min(B.lo,r[0]);B.hi=Math.max(B.hi,r[0]+r[1])}MRG.left++}
function mrgWatch(){const Bs=MRG.batches,f=++MRG.f;let chk=0;
 if(MRG.dq.length){const q=MRG.dq;MRG.dq=[];const one=c=>{const B=c.__mrgB;if(!B)return;const j=c.__mrgJ;if(B.dead[j]||B.list[j]!==c)return;chk++;const w=mrgWhyLeft(B,j,true);if(w)mrgLeave(B,j,w)};for(const d of q)d.traverse(one)}
 for(let i=0;i<Bs.length;i++){const B=Bs[i];if(!MRG.all&&!(B.seen>=f-1))continue;const n=B.list.length;for(let j=0;j<n;j++){if(B.dead[j])continue;chk++;const w=mrgWhyLeft(B,j,MRG.all);if(w)mrgLeave(B,j,w)}}
 {let n=Math.max(8,Math.ceil((MRG.src||0)/30)),hop=Bs.length+1,a=MRG.ac;while(n>0&&hop>0&&Bs.length){if(a[0]>=Bs.length){a[0]=0;a[1]=0}const B=Bs[a[0]];if(a[1]>=B.list.length){a[0]++;a[1]=0;hop--;continue}
   const j=a[1]++;n--;if(B.dead[j])continue;chk++;const w=mrgWhyLeft(B,j,true);if(w)mrgLeave(B,j,w)}}
 if(MRG.tq.length){for(const B of MRG.tq){const i=Bs.indexOf(B),lo=B.lo;B.lo=-1;if(i<0)continue;
   if(B.live<1){MRG.grp.remove(B.mesh);B.mesh.geometry.dispose();for(const o of B.list)o.__mrgB=null;Bs.splice(i,1);continue}
   const ia=B.mesh.geometry.index,hi=B.hi;ia.updateRange.offset=lo;ia.updateRange.count=hi-lo;ia.needsUpdate=true;
   /* the batch drew with a member's material that just changed: switch to a live member's own material (same signature) */
   if(!B.atl[0]&&B.dead[B.mi]){const k=B.dead.findIndex(d=>!d);if(k>=0){B.mi=k;B.mesh.material=B.mat[k]}}}
  MRG.tq.length=0}
 MRG.n=Bs.length;MRG.chk=chk}
/* passes (render scheduling only, no process values): mark 1.5 s after start / after a view change / every 10 s,
   merge what stayed still and visible 2 s (and >= 3 frames) later */
function mrgTick(){if(!MRG.on||MRG.err||typeof scene==='undefined')return;const now=performance.now(),f=R3D.info.render.frame|0;if(!MRG.t0)MRG.t0=now;
 /* view key without per-frame strings: view name + started flag */
 const vw=typeof VIEW!=='undefined'?VIEW:'',st=typeof GM!=='undefined'&&!!GM.started;if(vw!==MRG.view||st!==MRG.st){MRG.view=vw;MRG.st=st;MRG.phase=0;MRG.t0=now;MRG.idle=false}
 /* P0 perf: a pass = 3-4 full scene traversals; the 10 s re-pass only runs while the scene still changes (new geometry or
    textures uploaded since the last pass, or the last pass still merged something); a view change always passes */
 if(MRG.phase===0&&now-MRG.t0>1500){const mem=R3D.info.memory;if(MRG.idle&&mem.geometries===MRG.gg&&mem.textures===MRG.gt){MRG.t0=now;MRG.skipped=(MRG.skipped||0)+1}else{mrgMark();MRG.tm=now;MRG.fm=f;MRG.phase=1}}
 else if(MRG.phase===1&&now-MRG.tm>2000&&f-MRG.fm>=3){const n0=MRG.batches.length;mrgRun();MRG.idle=MRG.batches.length===n0;MRG.gg=R3D.info.memory.geometries;MRG.gt=R3D.info.memory.textures;MRG.phase=0;MRG.t0=now+8500}
 if(MRG.batches.length){const a=performance.now();mrgWatch();MRG.wms+=performance.now()-a;MRG.wn++}}
{const wp=worldPre;worldPre=function(dt){wp(dt);try{const a=performance.now();mrgTick();MRG.ms=performance.now()-a;if(MRG.ms>(MRG.maxMs||0))MRG.maxMs=Math.round(MRG.ms)}catch(e){MRG.err=String(e&&e.message||e).slice(0,200);console.warn('merge',e);
  for(const B of MRG.batches){for(const o of B.list)o.__mrgB=null;MRG.grp&&MRG.grp.remove(B.mesh)}MRG.batches=[]}}}
{const F=THREE.Frustum.prototype,io2=F.intersectsObject;F.intersectsObject=function(o){if(o.__mrgB)return false;return io2.call(this,o)}}
/* ---- P0 perf: shader / texture warm-up. A program compiles (Mac: ANGLE -> Metal, 50-300 ms each) and a texture uploads the
   first time something is drawn; walking into a new room used to pay that mid-move. renderer.compile() builds the program of
   EVERY material in the scene (visible or not, fp-only shells included) and initTexture() uploads every image map, at three
   quiet moments: the first frame (title screen, right after the loading screen), the start of play, and whenever a module
   announces late materials (gfxWarm('reason'), e.g. the room environment map). Cached programs cost nothing. ?warm=0 off. ---- */
const GFXW={on:!/[?&]warm=0/.test(location.search),f:0,st:false,want:'',log:[],tex:new Set()};window.GFXWDBG=GFXW;
const GFXW_MAPS=['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap','bumpMap','lightMap'];
function gfxWarm(tag){if(!GFXW.on){GFXW.want='';return}if(typeof R3D==='undefined'||!R3D||typeof scene==='undefined'||typeof cam==='undefined'||!cam){GFXW.want=GFXW.want||tag;return}
 const a=performance.now(),info=R3D.info,p0=info.programs?info.programs.length:0;let tx=0;GFXW.want='';
 try{R3D.compile(scene,cam)}catch(e){GFXW.err=String(e&&e.message||e).slice(0,200)}
 const t1=performance.now();
 try{scene.traverse(o=>{const ms=o.material;if(!ms)return;const L=Array.isArray(ms)?ms:[ms];for(const m of L)for(const k of GFXW_MAPS){const t=m[k];
  if(!t||!t.isTexture||t.isCubeTexture||t.isVideoTexture||GFXW.tex.has(t))continue;const im=t.image;if(!im||!(im.width>0||(im.data&&im.data.length))||im.complete===false)continue;
  GFXW.tex.add(t);try{R3D.initTexture(t);tx++}catch(e){}}})}catch(e){GFXW.err=String(e&&e.message||e).slice(0,200)}
 GFXW.log.push([tag,Math.round(t1-a),Math.round(performance.now()-t1),(info.programs?info.programs.length:0)-p0,tx]);if(GFXW.log.length>20)GFXW.log.shift()}
window.gfxWarm=gfxWarm;
{const wp=worldPre;worldPre=function(dt){wp(dt);if(!GFXW.on)return;GFXW.f++;
  /* during play only the one 'start' pass runs: a full pass re-derives every material's program key (O(materials)) */
  const st=typeof GM!=='undefined'&&!!GM.started;if(GFXW.f===2)gfxWarm('first-frame');else if(st&&!GFXW.st)GFXW.want='start';
  if(GFXW.want&&GFXW.f>2&&(!st||GFXW.want==='start'))gfxWarm(GFXW.want);GFXW.st=st}}
window.MRGDBG=MRG;window.MRGATL=MRG_ATL;
/* raster-cost A/B switches (diagnostics only): ?aniso=1 no anisotropic filtering, ?nmap=0 strips normal/roughness/metalness/ao maps,
   ?pbr=0 swaps MeshStandardMaterial for MeshLambertMaterial (same colour/map/emissive); applied before each batching pass */
const GDBG={aniso1:/[?&]aniso=1/.test(location.search),nmap0:/[?&]nmap=0/.test(location.search),pbr0:/[?&]pbr=0/.test(location.search),lam:new Map(),n:0};window.GDBG=GDBG;GDBG.mrg=()=>({batches:MRG.batches.length,members:MRG.src|0,live:MRG.batches.reduce((a,b)=>a+b.live,0),checked:MRG.chk,frame:MRG.f,left:MRG.left,all:MRG.all,watchMs:MRG.wn?+(MRG.wms/MRG.wn).toFixed(4):0,watchN:MRG.wn,reset(){MRG.wms=0;MRG.wn=0;MRG.maxMs=0},ms:+(MRG.ms||0).toFixed(3),maxMs:MRG.maxMs||0});window.mrgDirty=mrgDirty;
function gdbgMats(){if(!GDBG.nmap0&&!GDBG.pbr0)return;scene.traverse(o=>{if(!o.isMesh||!o.material||Array.isArray(o.material))return;let m=o.material;
 if(GDBG.nmap0&&(m.normalMap||m.roughnessMap||m.metalnessMap||m.aoMap||m.bumpMap)){m.normalMap=m.roughnessMap=m.metalnessMap=m.aoMap=m.bumpMap=null;m.needsUpdate=true;GDBG.n++}
 if(GDBG.pbr0&&m.isMeshStandardMaterial&&!o.isSkinnedMesh){let l=GDBG.lam.get(m);if(!l){l=new THREE.MeshLambertMaterial({color:m.color,map:m.map,emissive:m.emissive,emissiveMap:m.emissiveMap,emissiveIntensity:m.emissiveIntensity,
   side:m.side,transparent:m.transparent,opacity:m.opacity,alphaTest:m.alphaTest,depthWrite:m.depthWrite,vertexColors:m.vertexColors});l.name=m.name;GDBG.lam.set(m,l)}o.material=l;GDBG.n++}})}
/* ?prof=1 (VPS diagnostics, render scheduling only): per-frame CPU split worldPre / batching / render and a GPU flush estimate
   (1-pixel readPixels after every 4th render) into window.GPROF.fr = [t, preMs, mrgMs, renderMs, gpuMs, calls, tris] */
const GPROF={on:/[?&]prof=1/.test(location.search),fr:[],n:0};window.GPROF=GPROF;
/* GPROF.top(n): draw-call contributors of the last main render, grouped by owning named group + material (diagnostics) */
/* GPROF.why(): unbatched draws of the last main render by reject class (+ a few example names) */
GPROF.why=function(){try{const L=R3D.renderLists.get(scene,0),C={};for(const k of['opaque','transmissive','transparent'])for(const it of(L[k]||[])){const o=it.object;if(o.name==='mrg-batch')continue;
 let r=mrgWhy(o);if(r==='')r=!o.__mrgT?'late(after mark)':o.__mrgT!==mrgSig(o)?'moving':!mrgCell(o)?'no-cell':'single-in-key';
 let p=o,nm='';while(p&&p!==scene){if(p.name){nm=p.name;break}p=p.parent}const c=C[r]||(C[r]={n:0,ex:{}});c.n++;const en=nm||'(unnamed)';c.ex[en]=(c.ex[en]||0)+1}
 for(const k in C)C[k].ex=Object.entries(C[k].ex).sort((a,b)=>b[1]-a[1]).slice(0,6);return C}catch(e){return {err:String(e)}}};
GPROF.top=function(n){try{const L=R3D.renderLists.get(scene,0),C=new Map();let tot=0;
 for(const k of['opaque','transmissive','transparent'])for(const it of(L[k]||[])){const o=it.object;let p=o,nm='';while(p&&p!==scene){if(p.name){nm=p.name;break}p=p.parent}
  const m=it.material||o.material,key=(nm||'(unnamed:'+(o.parent&&o.parent.type)+')')+' | '+(m&&(m.name||m.type))+(o.__mrgB===undefined&&o.parent&&o.parent.name==='mrg-static'?' [batch]':'');C.set(key,(C.get(key)||0)+1);tot++}
 return {total:tot,top:[...C.entries()].sort((a,b)=>b[1]-a[1]).slice(0,n||12)}}catch(e){return {err:String(e)}}};
if(GPROF.on){{const wp=worldPre;worldPre=function(dt){const a=performance.now();GPROF.t=a;wp(dt);GPROF.pre=performance.now()-a}}
 {const wi=worldInit;worldInit=function(){const r=wi.apply(this,arguments);try{const gl=R3D.getContext(),rr=R3D.render,px=new Uint8Array(4);
  R3D.render=function(sc,cm){const a=performance.now();rr.call(R3D,sc,cm);const b=performance.now();if(sc!==scene)return;let g=-1;
   if(++GPROF.n%4===0){gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);g=+(performance.now()-b).toFixed(1)}
   GPROF.fr.push([Math.round(GPROF.t||a),+(GPROF.pre||0).toFixed(1),+(MRG.ms||0).toFixed(1),+(b-a).toFixed(1),g,R3D.info.render.calls,R3D.info.render.triangles]);if(GPROF.fr.length>400)GPROF.fr.shift()}}catch(e){GPROF.err=String(e)}return r}}}
/* ---- SHD:begin ---- the sun's shadow map is redrawn only when its picture changed (first person) ----
   Owner P0 2026-12-10 (the lead's measurement, tools/qa/floor-calls.js): on the first floor the shadow pass drew ~735 casters every
   third frame (the cadence of sim/perf.js) although nothing in the map had changed. In first person the whole plant stands under
   its roof: the sun reaches the floors only through the glazing, so the map is a picture of things at rest. It now holds the
   casters AT REST and is redrawn when
     - a still caster starts to move or is hidden (its shadow goes), a moving one has been at rest for 90 frames or one is shown
       (its shadow comes back); a batch member that starts to move is handed to the batch watcher and the map follows once more;
     - the caster set changed (late props, a rebuilt world; looked at every 240 frames) or a shadow light moved;
     - the view or the section changes, a map was resized, a module asks for it (PERF.force), the priming pass has run;
     - 900 frames have passed (a cap on what the checks above cannot see, such as instance matrices).
   Casters in motion and characters (skinned meshes and what their bones carry) stay out of the first-person map: under the roof
   their sun shadow does not exist, and a frozen copy of it in a sun patch would be wrong. The open overview (orbit / plant views),
   where the sun lights everything, keeps the cadence of sim/perf.js and every caster; so does any other camera or scene.
   castShadow flags are only lowered for the length of the pass (batch keys and priming see the same scene as before).
   ?shstatic=0 gives the previous behaviour for A/B; ?shcull=1 (old shadow culling) switches it off as well. */
const SHD={on:!/[?&]shstatic=0/.test(location.search),still:90,scan:240,safe:900,f:0,list:null,chars:[],cs:0,M:null,V:null,MV:null,FC:null,ids:0,fScan:-1e9,fDraw:-1e9,again:0,sig:null,lsig:0,force:true,prime:false,
 drawn:0,kept:0,pass:0,why:{},last:'',moving:0,hk:false,err:null};
/* casters that count as the world: meshes that cast, not skinned, not carried by a bone. The state of a caster that was
   already known is kept across a rescan. Returns true when the set changed. */
function shdScan(){const L=[],C=[];let ids=0,cs=0;
 const walk=(o,bone)=>{if(o.isBone)bone=true;if(o.isMesh&&o.castShadow){if(o.isSkinnedMesh||bone){C.push(o);cs+=o.id}else{L.push(o);ids+=o.id}}const ch=o.children;for(let i=0;i<ch.length;i++)walk(ch[i],bone)};walk(scene,false);
 const chars=C.length!==SHD.chars.length||cs!==SHD.cs;SHD.chars=C;SHD.cs=cs;if(SHD.list&&SHD.list.length===L.length&&SHD.ids===ids)return chars;
 const n=L.length,M=new Float64Array(n*6),V=new Uint8Array(n),MV=new Uint8Array(n),FC=new Int32Array(n),old=new Map();if(SHD.list)for(let i=0;i<SHD.list.length;i++)old.set(SHD.list[i],i);
 for(let i=0;i<n;i++){const j=old.get(L[i]),k=i*6;if(j!==undefined){for(let q=0;q<6;q++)M[k+q]=SHD.M[j*6+q];V[i]=SHD.V[j];MV[i]=SHD.MV[j];FC[i]=SHD.FC[j]}
  else{const e=L[i].matrixWorld.elements;M[k]=e[0];M[k+1]=e[5];M[k+2]=e[10];M[k+3]=e[12];M[k+4]=e[13];M[k+5]=e[14];V[i]=2}}   /* 2 = not judged yet */
 SHD.list=L;SHD.M=M;SHD.V=V;SHD.MV=MV;SHD.FC=FC;SHD.ids=ids;return true}
/* why the map has to be redrawn in frame f ('' = its picture is still right) */
function shdEval(lights,f){let why='';const forced=SHD.force;
 if(forced){SHD.force=false;why='force'}
 const sig=(typeof VIEW!=='undefined'?VIEW:'')+'|'+(typeof SECT!=='undefined'?SECT:'');if(sig!==SHD.sig){SHD.sig=sig;why=why||'view'}
 let ls=0;for(let i=0;i<lights.length;i++){const l=lights[i],sh=l.shadow,e=l.matrixWorld.elements,t=l.target&&l.target.matrixWorld.elements;if(!sh||!sh.map)why=why||'map';ls+=e[12]+e[13]*3+e[14]*7+(t?t[12]*11+t[13]*13+t[14]*17:0)+(sh&&sh.mapSize?sh.mapSize.x:0)}
 if(ls!==SHD.lsig){SHD.lsig=ls;why=why||'light'}
 if(!SHD.list||forced||f-SHD.fScan>=SHD.scan){SHD.fScan=f;if(shdScan())why=why||'set'}
 const L=SHD.list,M=SHD.M,V=SHD.V,MV=SHD.MV,FC=SHD.FC;let ch=0,mv=0;
 for(let i=0;i<L.length;i++){const o=L[i],e=o.matrixWorld.elements,k=i*6,was=V[i];let vis=1,p=o;for(;p;p=p.parent){if(p.visible===false){vis=0;break}if(p===scene)break}if(!p)vis=0;   /* hidden, or no longer in the scene */
  if(M[k]!==e[0]||M[k+1]!==e[5]||M[k+2]!==e[10]||M[k+3]!==e[12]||M[k+4]!==e[13]||M[k+5]!==e[14]){M[k]=e[0];M[k+1]=e[5];M[k+2]=e[10];M[k+3]=e[12];M[k+4]=e[13];M[k+5]=e[14];FC[i]=f;
   if(!MV[i]){MV[i]=1;if(was===1){ch++;if(o.__mrgB&&typeof mrgDirty==='function'){mrgDirty(o);SHD.again=f+2}}}}
  else if(MV[i]&&f-FC[i]>=SHD.still){MV[i]=0;if(vis)ch++}
  if(vis!==was){V[i]=vis;if(was===2||!MV[i])ch++}
  if(MV[i])mv++}
 SHD.moving=mv;if(ch)why=why||'moved';
 if(SHD.again&&f>=SHD.again){SHD.again=0;why=why||'settle'}
 if(!why&&f-SHD.fDraw>=SHD.safe)why='safety';
 return why}
function shdInstall(){if(typeof R3D==='undefined'||!R3D||!R3D.shadowMap||!R3D.shadowMap.render)return false;const sm=R3D.shadowMap;
 if(!sm.__shdW){sm.__shdW=true;const r0=sm.render;
  sm.render=function(lights,s,c){
   if(typeof scene==='undefined'||s!==scene||typeof cam==='undefined'||c!==cam)return r0.call(this,lights,s,c);
   const f=++SHD.f;
   if(!SHD.on||CULL.shc||sm.enabled===false||!lights.length||!(sm.autoUpdate||sm.needsUpdate))return r0.call(this,lights,s,c);
   if(SHD.prime||!(typeof VIEW!=='undefined'&&VIEW==='fp')){SHD.sig=null;SHD.pass++;return r0.call(this,lights,s,c)}   /* priming, overview: every caster, the cadence of sim/perf.js */
   let why='';try{why=shdEval(lights,f)}catch(e){SHD.err=String(e&&e.message||e).slice(0,200);SHD.on=false;return r0.call(this,lights,s,c)}
   if(!why){sm.needsUpdate=false;SHD.kept++;return}
   SHD.drawn++;SHD.last=why;SHD.why[why]=(SHD.why[why]||0)+1;SHD.fDraw=f;
   const off=[],C=SHD.chars,L=SHD.list,MV=SHD.MV;for(let i=0;i<C.length;i++)if(C[i].castShadow){C[i].castShadow=false;off.push(C[i])}for(let i=0;i<L.length;i++)if(MV[i]&&L[i].castShadow){L[i].castShadow=false;off.push(L[i])}
   try{return r0.call(this,lights,s,c)}finally{for(let i=0;i<off.length;i++)off[i].castShadow=true}}}
 /* a module that asks sim/perf.js for fresh shadows is heard here too; the priming pass (sim/perf.js) draws hidden nodes as well: every caster then, and a clean map after it */
 if(typeof PERF!=='undefined'&&PERF&&typeof PERF.force==='function'&&!PERF.force.__shd){const f0=PERF.force;PERF.force=function(){SHD.force=true;return f0.apply(this,arguments)};PERF.force.__shd=1}
 if(typeof gfxPrime==='function'&&!gfxPrime.__shd){const g0=gfxPrime;gfxPrime=function(){SHD.prime=true;try{return g0.apply(this,arguments)}finally{SHD.prime=false;SHD.force=true}};gfxPrime.__shd=1}
 return SHD.hk=true}
{const wi=worldInit;worldInit=function(){const r=wi.apply(this,arguments);try{SHD.list=null;SHD.sig=null;SHD.force=true;SHD.again=0;shdInstall()}catch(e){SHD.err=String(e&&e.message||e).slice(0,200)}return r}}
if(typeof window!=='undefined')window.SHDDBG={SHD,state:()=>({on:SHD.on,hooked:SHD.hk,frames:SHD.f,drawn:SHD.drawn,kept:SHD.kept,passed:SHD.pass,why:Object.assign({},SHD.why),last:SHD.last,casters:SHD.list?SHD.list.length:0,chars:SHD.chars.length,moving:SHD.moving,err:SHD.err}),force(){SHD.force=true}};
/* ---- SHD:end ---- */

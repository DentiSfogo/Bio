/* ================= campus-world: the site round the plant (World) =================
   assets/world/campus.glb + campus.json, made by tools/world/campus_gen.py (deterministic, real geometry; draw calls and triangles
   in campus.json "budget"): Bau 3 from outside, the neighbouring production blocks, forecourt with gate and lodge, roads and
   paths, tank farm, pipe bridges, loading dock, car park, lawns, a valley backdrop and a sky dome. Game coordinates in metres,
   origin = centre of the production floor.
   ON BY DEFAULT (?campus=0 switches it off). What the trainee sees of it today: the site through the glazing of Bau 3 (the south
   windows of the hall, the ribbon windows of the upper floors, the glazed east gable: sim/art-shell.js) and round the open
   overview (key M). The arrival walk (entrance door, forecourt, collision) belongs to gameplay and comes next: CAMPUS.data
   carries colliders / walk / openings for it; nothing is registered in the game's collision or navigation from here.
   What this module does:
     - fetches the GLB once while the world is built (a file next to the page, assets/world/campus.glb; embedded only in an
       offline build made with BIO_CAMPUS_EMBED=1) and mounts it when it has arrived, normally under the title screen; its two
       shader programs and textures are compiled and primed at that moment (gfxWarm('campus')), it adds no light and hides none;
     - static, no per-frame work except: sky and backdrop follow the camera, and the two visibility rules below (a handful of
       comparisons);
     - REPLACES the plant's first outdoor props (scene.js "ESTERNO": four tanks, nitrogen tank, cooling tower, rack stub, grey
       neighbour boxes, asphalt) and cuts the 120 x 70 m ground slab down to the building: both before the static batches are built;
     - Bau 3's own outside: walls (nodes b0w_*) are drawn only in first person / QA views from OUTSIDE the building (inside, the
       interior shell is the wall); the roof and its plant (b0r_*) only in first person and not from the ground floor inside.
       The open overview shows neither: it is a cutaway;
     - sits 2 cm below the interior floor level so no outdoor surface can fight the plant floor under the building;
     - the glazing of Bau 3 turns clear only once the site stands behind it (artShellGlass), and there is no silent fallback: if
       the file is missing or does not load, CAMPUS.err says why, the first props and the slab come back and the glazing stays
       a translucent daylight panel. A preview host whose server has no route for the file yet is the one expected case: it is
       asked first (campusHost), nothing is requested or changed, and CAMPUS.off says so;
     - CAMPUSDBG.view(name) shows a named viewpoint of campus.json through the game's own renderer (tools/qa/campus-shots.js).
   Gaussian splats (photographic surroundings) are a later layer on top of this geometry, never a replacement for it. */
const CAMPUS={on:true,ok:false,g:null,data:null,err:null,src:null,follow:[],walls:[],roof:[],old:[],slab:null,hold:null,stats:null,vw:null,vr:null};
try{CAMPUS.on=new URLSearchParams(location.search).get('campus')!=='0'}catch(e){}
function campusWanted(){return CAMPUS.on&&!CAMPUS.err&&!CAMPUS.off&&typeof ASSET!=='undefined'&&!!ASSET.world_campus&&!!ASSET.world_campus_json&&!!THREE.GLTFLoader}
/* the site is mounted (sim/art-shell.js asks when it builds the glazing, also after a world rebuild) */
function campusUp(){return CAMPUS.ok&&!!CAMPUS.g}
function campusBytes(v){if(/^data:/.test(v)){const b=atob(v.slice(v.indexOf(',')+1)),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return Promise.resolve(u.buffer)}return fetch(v).then(r=>{if(!r.ok)throw new Error(v+' '+r.status);return r.arrayBuffer()})}
/* the first outdoor props stand where the site is now: every mesh added straight to the scene whose centre lies outside Bau 3
   (the two rack posts in the east gable included: 0.7 m margin on that side). Only what is visible is taken, and remembered. */
function campusOld(hide){const b=CAMPUS.data.b0;
 if(hide){CAMPUS.old=CAMPUS.old.filter(o=>o.parent===scene);for(const o of scene.children){if(!o.isMesh||!o.visible||o.userData.art)continue;const p=o.position;if(p.x>b.x1-.7||p.x<b.x0||p.z<b.z0||p.z>b.z1){o.visible=false;CAMPUS.old.push(o)}}}
 else{for(const o of CAMPUS.old)o.visible=true;CAMPUS.old=[]}}
/* the ground slab of the first scene (120 x 70 m of concrete round the plant) becomes the slab under the building: same
   material, same texel density and phase (the uv of the smaller plane are the full slab's at the same place) */
function campusSlab(on){const b=CAMPUS.data.b0;let s=CAMPUS.slab;
 if(!s||s.o.parent===null){s=null;scene.traverse(o=>{if(!s&&o.isMesh&&o.geometry&&o.geometry.type==='PlaneGeometry'&&o.geometry.parameters.width===120&&o.geometry.parameters.height===70)s={o,g0:o.geometry,p0:o.position.clone()}});CAMPUS.slab=s;if(!s)return false}
 if(!on){s.o.geometry=s.g0;s.o.position.copy(s.p0);return true}
 if(!s.g1){const w=b.x1-b.x0,d=b.z1-b.z0,cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2,g=new THREE.PlaneGeometry(w,d),u=g.attributes.uv;
  for(let i=0;i<u.count;i++)u.setXY(i,((u.getX(i)-.5)*w+cx-s.p0.x)/120+.5,((u.getY(i)-.5)*d-(cz-s.p0.z))/70+.5);s.g1=g;s.c=[cx,cz]}
 s.o.geometry=s.g1;s.o.position.set(s.c[0],s.p0.y,s.c[1]);return true}
function campusFail(msg){CAMPUS.err=msg;CAMPUS.ok=false;CAMPUS.loading=false;console.warn('campus: '+msg);
 try{if(CAMPUS.data){campusOld(false);campusSlab(false)}if(typeof artShellGlass==='function')artShellGlass(false)}catch(e){console.warn('campus',e)}}
/* Bau 3 from outside: walls only when the camera is outside the building, the roof not from the ground floor inside */
function campusVis(){if(!CAMPUS.ok||typeof cam==='undefined'||!cam)return;const b=CAMPUS.data.b0,H=CAMPUS.hold,fp=!!H||(typeof VIEW!=='undefined'&&VIEW==='fp'),p=H?H.cam.position:cam.position;
 const inside=p.x>b.x0&&p.x<b.x1&&p.z>b.z0&&p.z<b.z1&&p.y<(p.z>b.wing.z0?b.wing.h:b.h),w=fp&&!inside,r=fp&&(!inside||p.y>b.wing.h-1.2);
 if(w!==CAMPUS.vw){CAMPUS.vw=w;for(const o of CAMPUS.walls)o.visible=w}
 if(r!==CAMPUS.vr){CAMPUS.vr=r;for(const o of CAMPUS.roof)o.visible=r}
 for(const o of CAMPUS.follow){o.position.x=p.x;o.position.z=p.z}}
/* Does this host deliver the file? A BIO preview host (tools/preview/publish.js stamps the page: meta bio-host) serves fixed routes
   only, and an older server has none for assets/world. Its /health says what it serves, so a host that cannot deliver the file is
   never asked for it (no failed request, nothing in the console), the plant keeps its first exterior, and the same release shows
   the site as soon as the server can. Any other host (QA servers, a plain web server) has the folder next to the page. */
function campusHost(){const m=typeof document!=='undefined'&&document.querySelector('meta[name="bio-host"]');if(!m||m.getAttribute('content')!=='preview')return Promise.resolve(true);
 return fetch('health',{cache:'no-store'}).then(r=>r.ok?r.text():'').then(t=>/(^|\s)assets=([a-z]+,)*world(,|\s|$)/.test(t)).catch(()=>false)}
function campusLoad(){if(!CAMPUS.on||CAMPUS.err||CAMPUS.off||typeof ASSET==='undefined'||!THREE.GLTFLoader)return;
 if(!ASSET.world_campus||!ASSET.world_campus_json){CAMPUS.err='not in this build';return}
 if(!CAMPUS.data){try{CAMPUS.data=JSON.parse(ASSET.world_campus_json)}catch(e){campusFail('campus.json: '+e.message);return}}
 /* after a world rebuild: first props away, slab cut, the loaded site attached again */
 if(CAMPUS.g){campusOld(true);campusSlab(true);if(CAMPUS.g.parent!==scene){scene.add(CAMPUS.g);CAMPUS.vw=CAMPUS.vr=null}return}
 if(CAMPUS.loading)return;CAMPUS.loading=true;const src=ASSET.world_campus,file=!/^data:/.test(src);CAMPUS.src=file?'file':'embedded';
 (file?campusHost():Promise.resolve(true)).then(can=>{if(!can){CAMPUS.loading=false;CAMPUS.off='this host does not serve assets/world yet';return null}
  /* the file is on its way: the first outdoor props go and the slab is cut now (the host answers at once: before the static batches are built) */
  campusOld(true);campusSlab(true);
  return campusBytes(src).then(buf=>new Promise((res,rej)=>new THREE.GLTFLoader().parse(buf,'',res,rej))).then(g=>{const G=g.scene;G.name='campus';let tris=0,meshes=0;
  G.traverse(o=>{o.userData.art=true;if(!o.isMesh)return;meshes++;tris+=o.geometry.index?o.geometry.index.count/3:0;o.castShadow=o.receiveShadow=false;o.raycast=()=>{};
   const far=/^(sky|backdrop)$/.test(o.name);/* neither writes depth, so their order is fixed: the sky dome first, the valley walls and peaks over it (found in the first real frames: equal order let the dome paint over the mountains) */
   if(far){o.material.fog=false;o.material.depthWrite=false;o.material.toneMapped=false;o.renderOrder=o.name==='sky'?-21:-20;o.frustumCulled=false;CAMPUS.follow.push(o)}
   else{o.matrixAutoUpdate=false;o.updateMatrix()}
   if(/^b0w_/.test(o.name))CAMPUS.walls.push(o);else if(/^b0r_/.test(o.name))CAMPUS.roof.push(o);
   if(o.material.isMeshStandardMaterial)o.material.envMapIntensity=/glass$/.test(o.name)?1.4:o.name==='grass'?1:.6   /* lawns, hedges and crowns: more sky light on their shaded sides */});
  campusOld(true);campusSlab(true);   /* again: the world may have been rebuilt while the file was on its way */
  G.position.y=-.02;scene.add(G);CAMPUS.g=G;CAMPUS.ok=true;CAMPUS.loading=false;CAMPUS.stats={meshes,tris:Math.round(tris)};campusVis();
  if(typeof artShellGlass==='function')artShellGlass(true);
  /* its two shader programs and textures are compiled and primed at once (sim/gfx.js; sim/perf.js links and primes on this tag) */
  if(typeof gfxWarm==='function')gfxWarm('campus')})})
 .catch(e=>campusFail(String(e&&e.message||e)))}
{const wi=worldInit,wp=worldPre;worldInit=function(){wi();try{campusLoad()}catch(e){campusFail(String(e&&e.message||e))}};
 worldPre=function(dt){wp(dt);campusVis()}}
/* QA: one viewpoint through the game's renderer: a named one of campus.json, or [ex,ey,ez, tx,ty,tz, fov, near, far] (stills of
   the plant and its people, tools/qa/stills.js). While a view is held, the scene is drawn from that camera instead of the
   trainee's (R3D.render is wrapped only for that time); view(null) gives the game its camera back. bg(hex) / bg(null): a plain
   background for a cut-out still, and back. */
if(typeof window!=='undefined')window.CAMPUSDBG={CAMPUS,
 state:()=>({on:CAMPUS.on,ok:CAMPUS.ok,err:CAMPUS.err,off:CAMPUS.off||null,src:CAMPUS.src,stats:CAMPUS.stats,views:CAMPUS.data?Object.keys(CAMPUS.data.views):[],hold:CAMPUS.hold?CAMPUS.hold.name:null,
  old:CAMPUS.old.length,slab:!!(CAMPUS.slab&&CAMPUS.slab.g1&&CAMPUS.slab.o.geometry===CAMPUS.slab.g1),walls:CAMPUS.walls.length,roof:CAMPUS.roof.length,wallsOn:CAMPUS.vw,roofOn:CAMPUS.vr,glass:typeof ART!=='undefined'?!!ART.glass:null}),
 view:name=>{const H=CAMPUS.hold;if(H){R3D.render=H.r0;if(typeof scene!=='undefined'&&scene.fog&&H.fog){scene.fog.near=H.fog[0];scene.fog.far=H.fog[1]}CAMPUS.hold=null;campusVis()}if(name==null)return true;
  const free=Array.isArray(name),v=free?name:CAMPUS.data&&CAMPUS.data.views[name];if(!v||v.length<6||(!free&&!CAMPUS.ok))return false;const c=new THREE.PerspectiveCamera(v[6]||55,cam.aspect,v[7]||.2,v[8]||900);c.position.set(v[0],v[1],v[2]);c.lookAt(v[3],v[4],v[5]);c.updateMatrixWorld(true);
  const r0=R3D.render,fog=scene.fog?[scene.fog.near,scene.fog.far]:null;if(scene.fog&&!free){scene.fog.near=120;scene.fog.far=700}   /* outdoors: haze over hundreds of metres, not the indoor fog */
  CAMPUS.hold={name:free?'free':name,cam:c,r0,fog};campusVis();R3D.render=function(s,k){c.aspect=cam.aspect;c.updateProjectionMatrix();return r0.call(this,s,s===scene&&k===cam?c:k)};return true},
bg:hex=>{if(hex==null){if(CAMPUS.bg0!==undefined){scene.background=CAMPUS.bg0;delete CAMPUS.bg0}return true}if(CAMPUS.bg0===undefined)CAMPUS.bg0=scene.background;scene.background=new THREE.Color(hex);return true},
 /* what else stands outside the building and is still drawn (leftovers of earlier outdoor dressing would show up here) */
 outside:()=>{const b=CAMPUS.data&&CAMPUS.data.b0,L=[];if(!b)return L;const bx=new THREE.Box3(),c=new THREE.Vector3();
  scene.traverse(o=>{if(!o.isMesh||o.name==='mrg-batch')return;for(let p=o;p;p=p.parent){if(p.visible===false||p===CAMPUS.g)return}
   bx.setFromObject(o);if(bx.isEmpty())return;bx.getCenter(c);if(c.x>b.x1+.3||c.x<b.x0-.3||c.z<b.z0-.3||c.z>b.z1+.3)L.push([o.name||(o.parent&&o.parent.name)||o.geometry.type,+c.x.toFixed(1),+c.y.toFixed(1),+c.z.toFixed(1)])});return L},
 info:()=>{const inf=R3D.info,ar=inf.autoReset;inf.autoReset=false;inf.reset();try{R3D.render(scene,cam)}finally{inf.autoReset=ar}return {calls:inf.render.calls,triangles:inf.render.triangles}}};

/* ================= campus-world: the exterior campus round the plant (World) =================
   assets/world/campus.glb + campus.json, made by tools/world/campus_gen.py (deterministic, real geometry, 15 draw calls, 13.6k
   triangles): production blocks, forecourt with gate and security lodge, roads and paths, tank farm, pipe bridges, loading dock,
   lawns, a valley backdrop and a sky dome. Game coordinates in metres, origin = centre of the production hall; the plant's own
   exterior shell is part of it (with the openings listed in campus.json: clerestory, east glazing, dock gate, entrance).
   OPT-IN for now (?campus=1): the interior shell has no openings yet and the arrival walk is not in the game flow (lead: gameplay,
   collision, shell). What this module does when it is on:
     - loads the GLB once after the world is built, static (no per-frame work except: sky and backdrop follow the camera position);
     - sits 2 cm below the interior floor level so no outdoor surface can fight the plant floor under the building;
     - publishes the site data for the game side: CAMPUS.data = {colliders, walk, openings, views} (nothing is registered in the
       game's collision or navigation from here);
     - CAMPUSDBG.view(name) shows a named viewpoint of campus.json through the game's own renderer (QA frames, tools/qa/campus-shots.js).
   Gaussian splats (photographic surroundings) are a later layer on top of this geometry, never a replacement for it. */
const CAMPUS={on:false,ok:false,g:null,data:null,err:null,follow:[],hold:null,stats:null};
try{CAMPUS.on=new URLSearchParams(location.search).get('campus')==='1'}catch(e){}
function campusBytes(v){if(/^data:/.test(v)){const b=atob(v.slice(v.indexOf(',')+1)),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return Promise.resolve(u.buffer)}return fetch(v).then(r=>{if(!r.ok)throw new Error(v+' '+r.status);return r.arrayBuffer()})}
function campusLoad(){if(!CAMPUS.on||CAMPUS.g||CAMPUS.loading||typeof ASSET==='undefined'||!ASSET.world_campus||!THREE.GLTFLoader)return;CAMPUS.loading=true;
 try{CAMPUS.data=JSON.parse(ASSET.world_campus_json)}catch(e){CAMPUS.err='campus.json: '+e.message;return}
 campusBytes(ASSET.world_campus).then(buf=>new Promise((res,rej)=>new THREE.GLTFLoader().parse(buf,'',res,rej))).then(g=>{const G=g.scene;G.name='campus';let tris=0,meshes=0;
  G.traverse(o=>{o.userData.art=true;if(!o.isMesh)return;meshes++;tris+=o.geometry.index?o.geometry.index.count/3:0;o.castShadow=o.receiveShadow=false;o.raycast=()=>{};
   const far=/^(sky|backdrop)$/.test(o.name);if(far){o.material.fog=false;o.material.depthWrite=false;o.material.toneMapped=false;o.renderOrder=-20;o.frustumCulled=false;CAMPUS.follow.push(o)}
   else{o.matrixAutoUpdate=false;o.updateMatrix()}
   if(o.material.isMeshStandardMaterial)o.material.envMapIntensity=o.name==='glass'?1.4:.6});
  G.position.y=-.02;scene.add(G);CAMPUS.g=G;CAMPUS.ok=true;CAMPUS.stats={meshes,tris:Math.round(tris)};if(typeof gfxWarm==='function'&&typeof GFXW!=='undefined')GFXW.want=GFXW.want||'campus'})
 .catch(e=>{CAMPUS.err=String(e&&e.message||e);console.warn('campus',e)})}
{const wi=worldInit,wp=worldPre;worldInit=function(){wi();try{campusLoad()}catch(e){console.warn('campus',e)}};
 worldPre=function(dt){wp(dt);if(CAMPUS.ok&&typeof cam!=='undefined'&&cam){const p=CAMPUS.hold?CAMPUS.hold.cam.position:cam.position;for(const o of CAMPUS.follow){o.position.x=p.x;o.position.z=p.z}}}}
/* QA: one named viewpoint through the game's renderer. While a view is held, the scene is drawn from that camera instead of the
   trainee's (R3D.render is wrapped only for that time); view(null) gives the game its camera back. */
if(typeof window!=='undefined')window.CAMPUSDBG={CAMPUS,
 state:()=>({on:CAMPUS.on,ok:CAMPUS.ok,err:CAMPUS.err,stats:CAMPUS.stats,views:CAMPUS.data?Object.keys(CAMPUS.data.views):[],hold:CAMPUS.hold?CAMPUS.hold.name:null}),
 view:name=>{const H=CAMPUS.hold;if(H){R3D.render=H.r0;if(typeof scene!=='undefined'&&scene.fog&&H.fog){scene.fog.near=H.fog[0];scene.fog.far=H.fog[1]}CAMPUS.hold=null}if(name==null)return true;
  const v=CAMPUS.data&&CAMPUS.data.views[name];if(!v||!CAMPUS.ok)return false;const c=new THREE.PerspectiveCamera(55,cam.aspect,.2,900);c.position.set(v[0],v[1],v[2]);c.lookAt(v[3],v[4],v[5]);c.updateMatrixWorld(true);
  const r0=R3D.render,fog=scene.fog?[scene.fog.near,scene.fog.far]:null;if(scene.fog){scene.fog.near=120;scene.fog.far=700}   /* outdoors: haze over hundreds of metres, not the indoor fog */
  CAMPUS.hold={name,cam:c,r0,fog};R3D.render=function(s,k){c.aspect=cam.aspect;c.updateProjectionMatrix();return r0.call(this,s,s===scene&&k===cam?c:k)};return true},
 info:()=>{const inf=R3D.info,ar=inf.autoReset;inf.autoReset=false;inf.reset();try{R3D.render(scene,cam)}finally{inf.autoReset=ar}return {calls:inf.render.calls,triangles:inf.render.triangles}}};

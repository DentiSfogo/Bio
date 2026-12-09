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

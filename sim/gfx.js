/* ================= RESA: COLORE, CONTRASTO, PAVIMENTO =================
   Stessa scena e stessi materiali fisici (HDRI di capannone, acciaio, calcestruzzo: tutto CC0), ma con una resa
   meno «da CAD»: esposizione più bassa per non bruciare pareti e pavimento, resina del pavimento lucida che
   riflette l'ambiente, vernici di sicurezza più sature, leggera vignettatura come un obiettivo vero. */
{const wi0=worldInit;worldInit=function(){wi0();try{
  if(typeof R3D!=='undefined'&&R3D){R3D.toneMappingExposure*=.86}
  scene.traverse(o=>{const m=o.material;if(!m||!m.color||Array.isArray(m))return;const hx=m.color.getHex();
   /* resina epossidica del piano terra: più scura e lucida, riflette luci e apparecchi */
   if(hx===0xaab8ae&&o.geometry&&o.geometry.type==='PlaneGeometry'){m.color.setHex(0x7d968a);m.roughness=.2;m.metalness=0;m.envMapIntensity=1.25;if(m.normalScale)m.normalScale.set(.12,.12);m.needsUpdate=true}
   /* pareti dei locali: non più bianco puro, così da vicino si capisce che è una parete e i segnaposto si leggono */
   else if(hx===0xe7ebee){m.color.setHex(0xcfd6db);m.roughness=.82}
   /* acciaio e superfici metalliche: riflessi d'ambiente pieni */
   else if(m.isMeshStandardMaterial&&m.metalness>.6&&m.envMapIntensity===1){m.envMapIntensity=1.2}})
 }catch(e){console.error('gfx',e)}}}

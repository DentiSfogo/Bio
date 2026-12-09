/* ================= art-rooms: WB-101 route world pass (Garderobe -> corridor -> WB1 weighing booth) =================
   Swiss GMP finish of docs/ART_DIRECTION.md on the room shells only (no equipment, no hotspots, no NAV change):
   - Scenario PBR sets (assets/gmp_*.jpg, model_patina-material, originals + sha256 in bio-release/v5.1/scenario-assets/p1-materials):
     light grey epoxy floor, white sandwich-panel walls (1.20 m modules, joint drawn over the Scenario albedo), perforated ceiling
     tiles, perforated stainless return-air grille. ONE texture object per map, shared by every mesh: the meshes get world-space
     UVs in metres (planar projection on the dominant normal), so the repeat is a property of the material, not of the mesh.
   - coved floor/wall junction (45 degree cove strip) and baked contact shadow strips at wall bases (one batched mesh each);
   - WB1 booth shell (key art wb1-keyart.jpg): brushed stainless sides and roof, perforated stainless rear wall, corner trims, lit perforated ceiling diffuser; the three grey placeholder rectangles
     on the back wall are hidden (the low perforated return-air wall of fx.js is the real one);
   - luminaire diffusers neutral LED white; synthetic room plate 0.05 on the booth (the Garderobe already has its sign).
   Runs once after the world is built (worldInit chain, after art-spog/art-hall). Cosmetic only. */
const GMP={tx:{},M:{},stats:{},ok:false};
function gmpTex(k,rep,srgb){const key=k;if(key in GMP.tx)return GMP.tx[key];if(typeof ASSET==='undefined'||!ASSET[k])return GMP.tx[key]=null;
 const t=new THREE.TextureLoader().load(ASSET[k]);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;t.repeat.set(rep,rep);if(srgb)t.encoding=THREE.sRGBEncoding;return GMP.tx[key]=t}
/* WB1 reflection environment: Scenario skybox panorama styled on the WB1 key art (assets/gmp_env_wb1.jpg, 1024x512),
   prefiltered ONCE with PMREM and shared by every material that asks for it. Not a visible background.
   Other modules (station equipment) call gmpUseEnv(material[, intensity]); the map is assigned as soon as it is ready. */
GMP.envQ=[];
function gmpUseEnv(mat,k){if(!mat)return;GMP.envQ.push([mat,k]);if(GMP.env){mat.envMap=GMP.env;if(k!=null)mat.envMapIntensity=k;mat.needsUpdate=true}}
function gmpEnvInit(){if(GMP.envT||typeof ASSET==='undefined'||!ASSET.gmp_env_wb1||typeof R3D==='undefined')return;const im=new Image();GMP.envT=1;
 im.onload=()=>{try{const t=new THREE.Texture(im);t.encoding=THREE.sRGBEncoding;t.mapping=THREE.EquirectangularReflectionMapping;t.needsUpdate=true;
  const pm=new THREE.PMREMGenerator(R3D);const rt=pm.fromEquirectangular(t);pm.dispose();t.dispose();GMP.env=rt.texture;GMP.stats.env=GMP.envQ.length;
  for(const [m,k] of GMP.envQ){m.envMap=GMP.env;if(k!=null)m.envMapIntensity=k;m.needsUpdate=true}}catch(e){GMP.envErr=String(e)}};im.src=ASSET.gmp_env_wb1}
window.gmpUseEnv=gmpUseEnv;
/* world-space UVs in metres: floor/ceiling u=x v=-z, walls facing x u=z, walls facing z u=x, v=y */
function gmpWorldUV(m){m.updateMatrixWorld(true);const g=m.geometry.clone(),p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;if(!uv||!n)return;
 const nm=new THREE.Matrix3().getNormalMatrix(m.matrixWorld),v=new THREE.Vector3(),w=new THREE.Vector3();
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);w.fromBufferAttribute(n,i).applyMatrix3(nm);const ax=Math.abs(w.x),ay=Math.abs(w.y),az=Math.abs(w.z);
  if(ay>=ax&&ay>=az)uv.setXY(i,v.x,-v.z);else if(ax>=az)uv.setXY(i,v.z,v.y);else uv.setXY(i,v.x,v.y)}
 uv.needsUpdate=true;m.geometry=g}
function gmpMaterials(){const M=GMP.M;
 /* epoxy: 2 m texture tile */
 M.floor=new THREE.MeshStandardMaterial({color:0xffffff,map:gmpTex('gmp_floor_c',.5,1),normalMap:gmpTex('gmp_floor_n',.5),roughness:.4,metalness:0,envMapIntensity:.7});M.floor.normalScale.set(.3,.3);M.floor.name='gmp-floor';
 /* sandwich panel: Scenario albedo (fine orange peel) with a 4 cm stainless joint cover strip at u=0 (key art wb1-keyart.jpg); texture tile 1.2 x 1.2 m */
 const cv=document.createElement('canvas');cv.width=cv.height=512;const x=cv.getContext('2d');
 const joint=()=>{const g=x.createLinearGradient(0,0,18,0);g.addColorStop(0,'#8e979d');g.addColorStop(.25,'#d6dbde');g.addColorStop(.6,'#b3bbc0');g.addColorStop(1,'#7f888e');x.fillStyle=g;x.fillRect(0,0,18,512);x.fillStyle='rgba(0,0,0,.08)';x.fillRect(18,0,4,512);x.fillStyle='rgba(0,0,0,.04)';x.fillRect(508,0,4,512)};
 x.fillStyle='#eef0f0';x.fillRect(0,0,512,512);joint();
 const wt=new THREE.CanvasTexture(cv);wt.wrapS=wt.wrapT=THREE.RepeatWrapping;wt.anisotropy=8;wt.encoding=THREE.sRGBEncoding;wt.repeat.set(1/1.2,1/1.2);GMP.tx.wallCv=wt;
 if(typeof ASSET!=='undefined'&&ASSET.gmp_wall_c){const im=new Image();im.onload=()=>{x.drawImage(im,0,0,512,512);x.fillStyle='rgba(236,238,238,.35)';x.fillRect(0,0,512,512);joint();wt.needsUpdate=true};im.src=ASSET.gmp_wall_c}
 M.wall=new THREE.MeshStandardMaterial({color:0xe8ebeb,map:wt,normalMap:gmpTex('gmp_wall_n',1/1.2),roughness:.55,metalness:0,envMapIntensity:.45});M.wall.normalScale.set(.4,.4);M.wall.name='gmp-wall';
 /* ceiling: 2 x 2 tiles of 0.60 m per texture tile */
 M.ceil=new THREE.MeshStandardMaterial({color:0xffffff,map:gmpTex('gmp_ceil_c',1/1.2,1),normalMap:gmpTex('gmp_ceil_n',1/1.2),roughness:.8,metalness:0,envMapIntensity:.25,side:THREE.DoubleSide});M.ceil.name='gmp-ceil';
 /* lit perforated downflow diffuser of the booth: the same tile, glowing */
 M.diff=M.ceil.clone();M.diff.emissive=new THREE.Color(0xffffff);M.diff.emissiveMap=M.ceil.map;M.diff.emissiveIntensity=.55;M.diff.side=THREE.FrontSide;M.diff.name='gmp-diffuser';
 /* perforated stainless return grille: 0.15 m texture tile (about 11 mm hole pitch, key art) */
 M.grille=new THREE.MeshStandardMaterial({color:0xd8dcde,map:gmpTex('gmp_grille_c',1/.15,1),normalMap:gmpTex('gmp_grille_n',1/.15),roughness:.38,metalness:.75,envMapIntensity:1});M.grille.name='gmp-grille';
 M.trim=new THREE.MeshStandardMaterial({color:0xd4d9dc,roughness:.3,metalness:1,envMapIntensity:1.1});
 /* booth body: brushed stainless (key art: stainless downflow booth with a perforated rear wall) */
 M.ss=new THREE.MeshStandardMaterial({color:0xaab1b6,roughness:.3,metalness:.92,envMapIntensity:1.05});M.ss.name='gmp-ss';
 M.cove=new THREE.MeshStandardMaterial({color:0x9ba3a9,roughness:.55,metalness:0,envMapIntensity:.4});
 /* contact shadow / AO strip: dark at the wall, fading out (alpha only), drawn over the floor and the wall foot */
 const ao=document.createElement('canvas');ao.width=4;ao.height=64;{const c=ao.getContext('2d'),g=c.createLinearGradient(0,64,0,0);g.addColorStop(0,'rgba(18,22,26,.34)');g.addColorStop(.35,'rgba(18,22,26,.14)');g.addColorStop(1,'rgba(18,22,26,0)');c.fillStyle=g;c.fillRect(0,0,4,64)}
 const at=new THREE.CanvasTexture(ao);at.encoding=THREE.sRGBEncoding;
 M.ao=new THREE.MeshBasicMaterial({map:at,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});M.ao.name='gmp-ao'}
/* cove + contact shadow along a wall base: from (x0,z0) to (x1,z1), n = unit normal pointing into the room */
function gmpBase(B,BA,x0,z0,x1,z1,nx,nz,aoW=.34,aoH=.22){const M=GMP.M,len=Math.hypot(x1-x0,z1-z0),cx=(x0+x1)/2,cz=(z0+z1)/2,ryF=Math.atan2(nx,nz),ryD=Math.atan2(-nx,-nz),c=.1;
 B.add(gPl(),M.cove,artMat4(cx+nx*c/2,c/2,cz+nz*c/2,-Math.PI/4,ryF,0,len,c*Math.SQRT2,1));
 BA.add(gPl(),M.ao,artMat4(cx+nx*aoW/2,.0095,cz+nz*aoW/2,-Math.PI/2,ryD,0,len,aoW,1));
 BA.add(gPl(),M.ao,artMat4(cx+nx*.004,aoH/2,cz+nz*.004,0,ryF,0,len,aoH,1))}
/* small lit room plate (synthetic room number + name), w x h metres, facing (nx,nz) */
function gmpPlate(G,no,name,x,y,z,nx,nz,w=.36,h=.15){const cv=document.createElement('canvas');cv.width=512;cv.height=Math.round(512*h/w);const c=cv.getContext('2d'),H=cv.height;
 c.fillStyle='#f4f5f5';c.fillRect(0,0,512,H);c.fillStyle='#1e4fa0';c.fillRect(0,0,14,H);c.fillStyle='#16191c';c.textBaseline='middle';
 c.font='700 '+Math.round(H*.36)+'px ui-monospace, Consolas, monospace';c.fillText(no,34,H*.33);c.font='600 '+Math.round(H*.27)+'px Archivo, Arial, sans-serif';c.fillText(name,34,H*.72);
 c.strokeStyle='#9aa3a8';c.lineWidth=3;c.strokeRect(1.5,1.5,509,H-3);
 const t=new THREE.CanvasTexture(cv);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;
 const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:t,roughness:.45,metalness:0,envMapIntensity:.3,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
 m.position.set(x+nx*.006,y,z+nz*.006);m.rotation.y=Math.atan2(nx,nz);m.castShadow=false;m.receiveShadow=true;G.add(m);return m}
function gmpRoute(){const M=GMP.M,S=GMP.stats,G=new THREE.Group();G.name='gmp-route';scene.add(G);const B=artBatch(),BA=artBatch();
 gmpMaterials();S.floor=0;S.wall=0;S.ceil=0;
 const inR=(c,x0,z0,x1,z1)=>c.x>=x0&&c.x<=x1&&c.z>=z0&&c.z<=z1,bb=new THREE.Box3(),ct=new THREE.Vector3();
 const meshes=[];scene.traverse(o=>{if(o.isMesh&&o.geometry&&o.material&&!Array.isArray(o.material))meshes.push(o)});
 for(const o of meshes){const g=o.geometry,P=g.parameters||{},mat=o.material,hx=mat.color?mat.color.getHex():-1;o.updateMatrixWorld(true);if(!g.boundingBox)g.computeBoundingBox();bb.copy(g.boundingBox).applyMatrix4(o.matrixWorld);bb.getCenter(ct);
  /* floors: plant ground floor (35 x 10.2 at y .005) and hall apron (35 x 9.6, art-shell M.epoxy) -> one continuous epoxy */
  if(g.type==='PlaneGeometry'&&P.width===35&&(P.height===10.2||P.height===9.6)&&ct.y<.02&&(mat===ART.M.epoxy||P.height===10.2)){gmpWorldUV(o);o.material=M.floor;o.receiveShadow=true;S.floor++;continue}
  /* hall walls and ceilings of the first-person shell (art-shell.js) */
  if(ART.M.wallH&&mat===ART.M.wallH){gmpWorldUV(o);o.material=M.wall;S.wall++;continue}
  if(ART.shell&&o.parent===ART.shell&&g.type==='PlaneGeometry'&&mat.side===THREE.DoubleSide&&Math.abs(ct.y-4.48)<.05){gmpWorldUV(o);o.material=M.ceil;S.ceil++;continue}
  /* room walls along the route: Garderobe shell, control-room / lab walls facing the corridor (off-white boxes, gfx.js colour) */
  if(g.type==='BoxGeometry'&&(hx===0xe2e6e8||hx===0xdce0e2)&&ct.y<3.3&&(inR(ct,13.0,8.0,17.4,12.6)||inR(ct,-2.4,7.4,11.4,12.4))){gmpWorldUV(o);o.material=M.wall;S.wall++}}
 /* ---- WB1 weighing booth shell (scene.js): walls, roof, diffuser, placeholder grilles; equipment untouched ---- */
 const V=typeof VIS!=='undefined'&&VIS.WB1;S.booth=0;
 if(V&&V.g){const bx=V.x,bz=V.z;for(const o of V.g.children){if(!o.isMesh||!o.geometry||o.geometry.type!=='BoxGeometry')continue;const P=o.geometry.parameters,hx=o.material.color.getHex();
   if(hx===0xe8ecef){gmpWorldUV(o);o.material=(P.width>2.7&&P.depth<.1)?M.grille:M.ss;S.booth++}
   else if(Math.abs(P.width-.7)<1e-6&&Math.abs(P.height-.5)<1e-6&&P.depth<.03)o.visible=false;
   else if(Math.abs(P.width-2.6)<1e-6&&Math.abs(P.height-.06)<1e-6){gmpWorldUV(o);o.material=M.diff;o.castShadow=false}}
  /* stainless corner trims (front and back verticals) and the front roof edge */
  for(const sx of[-1,1]){B.box(M.trim,bx+sx*1.415,1.3,bz+1.265,.04,2.6,.04);B.box(M.trim,bx+sx*1.415,1.3,bz-1.265,.04,2.6,.04)}
  B.box(M.trim,bx,2.66,bz+1.315,2.9,.12,.012);
  /* low return-air wall of fx.js (2.7 x 0.9 plane at the back) -> perforated stainless */
  scene.traverse(o=>{if(o.isMesh&&o.geometry&&o.geometry.type==='PlaneGeometry'&&o.geometry.parameters.width===2.7&&o.geometry.parameters.height===.9){o.updateMatrixWorld(true);const w=new THREE.Vector3();o.getWorldPosition(w);if(Math.abs(w.x-bx)<.2&&Math.abs(w.z-(bz-1.2))<.2){gmpWorldUV(o);o.material=M.grille;S.grille=1}}});
  /* coves + contact shadows: inside (back, left, right) and outside of the booth */
  const X0=bx-1.36,X1=bx+1.36,Zb=bz-1.21,Zf=bz+1.25;
  gmpBase(B,BA,X0,Zb,X1,Zb,0,1);gmpBase(B,BA,X0,Zb,X0,Zf,1,0);gmpBase(B,BA,X1,Zb,X1,Zf,-1,0);
  gmpBase(B,BA,bx-1.44,bz-1.29,bx+1.44,bz-1.29,0,-1);gmpBase(B,BA,bx-1.44,bz-1.29,bx-1.44,Zf,-1,0);gmpBase(B,BA,bx+1.44,bz-1.29,bx+1.44,Zf,1,0);
  gmpPlate(G,'0.05','Wägekabine WB1',bx+1.44,1.62,bz+.95,1,0)}
 /* ---- Garderobe (key art garderobe-keyart.jpg): full-height white sandwich panels with stainless joint strips replace the
   ceramic tile wainscot + paint of art-spog; the panels sit 8 mm in front of the old wall faces (skirting stays in front),
   the north wall only above the locker bank. The tile batch is hidden (one draw call less). ---- */
 if(typeof SPOG!=='undefined'&&SPOG.g){const Y0=.062,o=.008,pn=(cx,cz,w,y0,y1,ry)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,y1-y0),M.wall);m.position.set(cx,(y0+y1)/2,cz);m.rotation.y=ry;m.receiveShadow=true;m.castShadow=false;G.add(m);gmpWorldUV(m);S.spog=(S.spog||0)+1};
  pn(13.2535+o,10.3,4.1,Y0,2.8,Math.PI/2);pn(17.1465-o,10.305,4.09,Y0,2.8,-Math.PI/2);pn(13.61,8.2535+o,.72,Y0,2.8,0);pn(16.19,8.2635+o,1.92,Y0,2.8,0);/* door header keeps the art-spog paint: the 'PSA-Pflicht ab dieser Tuer' sign is mounted there */
  pn(15.2,12.3465-o,3.9,Y0+2.0,2.8,Math.PI);
  SPOG.g.traverse(o2=>{if(o2.isMesh&&o2.material&&o2.material.name==='spog-tile')o2.visible=false});
  /* Garderobe floor: the same light blue-grey epoxy as the corridor (key art), instead of white ceramic tiles */
  const fb=new THREE.Box3(),fc=new THREE.Vector3(),fs=new THREE.Vector3();scene.traverse(o2=>{if(!o2.isMesh||!o2.visible||!o2.geometry||Array.isArray(o2.material))return;o2.updateMatrixWorld(true);if(!o2.geometry.boundingBox)o2.geometry.computeBoundingBox();
   fb.copy(o2.geometry.boundingBox).applyMatrix4(o2.matrixWorld);fb.getCenter(fc);fb.getSize(fs);
   if(fs.y<.03&&fc.y>.03&&fc.y<.09&&fs.x>3&&fs.z>3&&fc.x>13.2&&fc.x<17.2&&fc.z>8.2&&fc.z<12.4&&o2.material.isMeshStandardMaterial){gmpWorldUV(o2);o2.material=M.floor;S.spogFloor=(S.spogFloor||0)+1}})}
 /* ---- corridor: coves + contact shadows at the Garderobe front wall and the control-room parapet ---- */
 gmpBase(B,BA,13.2,8.14,14.0,8.14,0,-1);gmpBase(B,BA,15.2,8.14,17.2,8.14,0,-1);gmpBase(B,BA,4.2,7.55,11.2,7.55,0,-1);
 /* ---- luminaires: neutral LED white diffusers (no warm/blue cast) ---- */
 for(const k of['lamp','lampW','lampC'])if(ART.M[k])ART.M[k].color.setHex(0xfffaf3);
 S.batch=B.build(G,{shadow:false})+BA.build(G,{shadow:false});G.traverse(o=>{if(o.isMesh&&o.material===M.ao){o.receiveShadow=false;o.renderOrder=2}});
 /* ---- exterior backdrop (QA F16): no blue sky and green/blue mountain bands behind the plant; a neutral light-grey
   industrial-estate haze instead, so the plant reads as a building on an industrial site, not a toy in a landscape ---- */
 {scene.traverse(o=>{if(o.isMesh&&o.geometry&&o.geometry.type==='PlaneGeometry'&&o.geometry.parameters.width===420&&o.geometry.parameters.height===105){o.visible=false;S.mtnHidden=(S.mtnHidden||0)+1}});
  const bg=document.createElement('canvas');bg.width=4;bg.height=256;const c=bg.getContext('2d'),gr=c.createLinearGradient(0,0,0,256);gr.addColorStop(0,'#c9ced2');gr.addColorStop(.55,'#dfe2e4');gr.addColorStop(1,'#e9ebec');c.fillStyle=gr;c.fillRect(0,0,4,256);
  const bt=new THREE.CanvasTexture(bg);bt.encoding=THREE.sRGBEncoding;scene.background=bt;if(scene.fog)scene.fog.color.set(0xe2e5e7)}
 gmpEnvInit();for(const [m,k] of[[M.ss,1],[M.trim,1.1],[M.grille,1],[M.floor,.6],[M.wall,.4],[M.cove,.4],[M.ceil,.25],[M.diff,.25]])gmpUseEnv(m,k);
 GMP.ok=true;window.GMPDBG=GMP}
{const wi=worldInit;worldInit=function(){wi();try{gmpRoute()}catch(e){GMP.err=String(e&&e.stack||e).slice(0,400);console.warn('art-rooms',e)}}}

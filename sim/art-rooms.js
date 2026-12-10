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
/* source choice for the A/B pair: ?env=gmp (Scenario panorama, LDR) or ?env=ph (Poly Haven 'Photo Studio 01', CC0, HDR,
   512x256 RGBE in assets/env_ph_studio.hdr); also localStorage 'bio-env'. Default: Scenario panorama. */
function gmpEnvSrc(){let v=null;try{v=new URLSearchParams(location.search).get('env')||localStorage.getItem('bio-env')}catch(e){}return v==='ph'&&typeof ASSET!=='undefined'&&ASSET.env_ph_studio&&THREE.RGBELoader?'ph':'gmp'}
function gmpEnvDone(tex){GMP.env=tex;GMP.stats.env=GMP.envQ.length;GMP.stats.envSrc=GMP.envSrc;for(const [m,k] of GMP.envQ){m.envMap=GMP.env;if(k!=null)m.envMapIntensity=k;m.needsUpdate=true}
 /* the envMap changes these materials' programs: rebuild them now (warm-up, sim/gfx.js), not when first seen */
 if(typeof gfxWarm==='function')GFXW.want=GFXW.want||'room-env'}
function gmpEnvInit(){if(GMP.envT||typeof ASSET==='undefined'||typeof R3D==='undefined')return;GMP.envSrc=gmpEnvSrc();
 if(GMP.envSrc==='ph'){GMP.envT=1;try{const s=ASSET.env_ph_studio,bin=atob(s.slice(s.indexOf(',')+1)),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
   const d=new THREE.RGBELoader().setDataType(THREE.UnsignedByteType).parse(u.buffer);const tx=new THREE.DataTexture(d.data,d.width,d.height,d.format,d.type);tx.encoding=THREE.RGBEEncoding;tx.minFilter=tx.magFilter=THREE.NearestFilter;tx.generateMipmaps=false;tx.flipY=true;tx.needsUpdate=true;
   const pm=new THREE.PMREMGenerator(R3D);const rt=pm.fromEquirectangular(tx);pm.dispose();tx.dispose();gmpEnvDone(rt.texture)}catch(e){GMP.envErr=String(e)}return}
 if(!ASSET.gmp_env_wb1)return;const im=new Image();GMP.envT=1;
 im.onload=()=>{try{const t=new THREE.Texture(im);t.encoding=THREE.sRGBEncoding;t.mapping=THREE.EquirectangularReflectionMapping;t.needsUpdate=true;
  const pm=new THREE.PMREMGenerator(R3D);const rt=pm.fromEquirectangular(t);pm.dispose();t.dispose();gmpEnvDone(rt.texture)}catch(e){GMP.envErr=String(e)}};im.src=ASSET.gmp_env_wb1}
window.gmpUseEnv=gmpUseEnv;
/* world-space UVs in metres: floor/ceiling u=x v=-z, walls facing x u=z, walls facing z u=x, v=y */
function gmpWorldUV(m){m.updateMatrixWorld(true);const g=m.geometry.clone(),p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;if(!uv||!n)return;
 const nm=new THREE.Matrix3().getNormalMatrix(m.matrixWorld),v=new THREE.Vector3(),w=new THREE.Vector3();
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);w.fromBufferAttribute(n,i).applyMatrix3(nm);const ax=Math.abs(w.x),ay=Math.abs(w.y),az=Math.abs(w.z);
  if(ay>=ax&&ay>=az)uv.setXY(i,v.x,-v.z);else if(ax>=az)uv.setXY(i,v.z,v.y);else uv.setXY(i,v.x,v.y)}
 uv.needsUpdate=true;m.geometry=g}
function gmpMaterials(){const M=GMP.M;
 /* epoxy: 2 m texture tile */
 M.floor=new THREE.MeshStandardMaterial({color:0xc9cfd2,map:gmpTex('gmp_floor_c',.5,1),normalMap:gmpTex('gmp_floor_n',.5),roughness:.4,metalness:0,envMapIntensity:.7});M.floor.normalScale.set(.3,.3);M.floor.name='gmp-floor';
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
/* ---- WB1 dispensing room (slice P5, key art t5): a closed room around the downflow booth, built from real geometry with
   colliders (artBlock) so the player, Alex and the path grid respect it.
   Room x -16.30..-10.75, z -1.00..3.35, ceiling 3.60 m. The front is a 4.15 m wide entrance bay (x -14.95..-10.80) under a
   panel header: every WB1 hotspot (balance, hood, calibration, drum station) is reached along the hall aisle (z 3.85)
   and then straight in, so the bay keeps those straight approaches free. The material-lock door with vision window,
   interlock lamp and room pressure gauge sits on the back wall left of the booth (decorative, closed). ---- */
function gmpDoorLeafTex(){const cv=document.createElement('canvas');cv.width=256;cv.height=512;const c=cv.getContext('2d');
 c.fillStyle='#eceeee';c.fillRect(0,0,256,512);
 if(typeof ASSET!=='undefined'&&ASSET.gmp_door_c){const im=new Image();im.onload=()=>{c.globalAlpha=.5;c.drawImage(im,0,0,256,512);c.globalAlpha=1;win();t.needsUpdate=true};im.src=ASSET.gmp_door_c}
 const win=()=>{const x=58,y=70,w=140,h=150,r=26;const rr=(x,y,w,h,r)=>{c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()};
  c.fillStyle='#202427';rr(x-7,y-7,w+14,h+14,r+6);c.fill();const g=c.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,'#8d9aa3');g.addColorStop(.5,'#c9d3d9');g.addColorStop(1,'#7d8a93');c.fillStyle=g;rr(x,y,w,h,r);c.fill();
  c.fillStyle='rgba(255,255,255,.35)';c.beginPath();c.moveTo(x+18,y+h-20);c.lineTo(x+w-50,y+14);c.lineTo(x+w-30,y+14);c.lineTo(x+38,y+h-20);c.fill();
  c.fillStyle='#c4cacd';c.fillRect(0,470,256,42);c.fillStyle='rgba(0,0,0,.08)';c.fillRect(0,0,3,512);c.fillRect(253,0,3,512)};
 win();const t=new THREE.CanvasTexture(cv);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;return t}
function gmpDialTex(kind){const cv=document.createElement('canvas');cv.width=cv.height=256;const c=cv.getContext('2d');
 c.fillStyle='#d9dde0';c.beginPath();c.arc(128,128,126,0,7);c.fill();c.fillStyle='#fbfbfa';c.beginPath();c.arc(128,128,110,0,7);c.fill();
 c.strokeStyle='#1b1f22';c.lineWidth=3;for(let i=0;i<=10;i++){const a=Math.PI*(.75+1.5*i/10);c.beginPath();c.moveTo(128+Math.cos(a)*92,128+Math.sin(a)*92);c.lineTo(128+Math.cos(a)*104,128+Math.sin(a)*104);c.stroke()}
 c.fillStyle='#1b1f22';c.font='700 22px Archivo, Arial, sans-serif';c.textAlign='center';c.fillText(kind==='dp'?'Pa':'',128,186);c.font='600 16px Archivo, Arial, sans-serif';c.fillText(kind==='dp'?'Δp Raum':'',128,92);
 c.fillStyle='#2f9e44';c.beginPath();c.arc(128,128,96,Math.PI*1.55,Math.PI*1.85);c.arc(128,128,86,Math.PI*1.85,Math.PI*1.55,true);c.fill();
 c.strokeStyle='#b42318';c.lineWidth=5;const a=Math.PI*1.68;c.beginPath();c.moveTo(128,128);c.lineTo(128+Math.cos(a)*84,128+Math.sin(a)*84);c.stroke();c.fillStyle='#1b1f22';c.beginPath();c.arc(128,128,9,0,7);c.fill();
 const t=new THREE.CanvasTexture(cv);t.encoding=THREE.sRGBEncoding;return t}
/* ---- P4 hall (t4): overhead pipe bundle along the hall edge on trapeze hangers, colour bands, and linear high-bay LED
   rows under the level-1 grating; all batched by material (about 8 draw calls), no shadows, nothing below 3.4 m (NAV untouched) */
function gmpHall(G){const M=GMP.M,B=artBatch(),HX0=-17.4,HX1=17.4,L=HX1-HX0,cx=(HX0+HX1)/2;
 const paint=new THREE.MeshStandardMaterial({color:0x8a949a,roughness:.5,metalness:.45}),
  band={g:new THREE.MeshStandardMaterial({color:0x2f8f4e,roughness:.5}),b:new THREE.MeshStandardMaterial({color:0x2d6db0,roughness:.5}),
   y:new THREE.MeshStandardMaterial({color:0xe0b51c,roughness:.5}),w:new THREE.MeshStandardMaterial({color:0xe9ecec,roughness:.5})};
 /* level 1 (y 3.58 / 3.88) and level 2 (y 4.17, with a ladder cable tray); z kept clear of the columns at z 4.6 (x -18, -11, -4, 3, 10, 17) */
 const pipes=[[3.58,4.02,.055,M.ss,'g'],[3.58,4.20,.075,M.ss,'b'],[3.58,4.38,.045,paint,'y'],[3.88,4.07,.09,M.ss,'w'],[3.88,4.33,.06,paint,'g'],
  [4.17,4.04,.04,M.ss,'b'],[4.17,4.16,.05,paint,'w'],[4.17,4.27,.035,M.ss,'y']];
 for(const [y,z,r,m,bk] of pipes){B.cyl(m,cx,y,z,r,L,0,0,Math.PI/2,12);for(let x=HX0+2;x<HX1-1;x+=6)B.cyl(band[bk],x,y,z,r+.005,.3,0,0,Math.PI/2,12)}
 for(let x=HX0+.6;x<HX1;x+=3){for(const y of[3.49,3.79,4.10])B.box(paint,x,y,4.20,.05,.05,.62);for(const z of[3.9,4.5])B.box(M.trim,x,3.98,z,.016,.98,.016)}
 /* level 2 cable tray (z 4.36..4.46) with cables */
 B.box(M.trim,cx,4.12,4.36,L,.05,.012);B.box(M.trim,cx,4.12,4.46,L,.05,.012);for(let x=HX0+.3;x<HX1;x+=.6)B.box(M.trim,x,4.1,4.41,.02,.012,.1);
 for(let k=0;k<3;k++)B.cyl(k%2?band.w:paint,cx,4.13,4.38+k*.03,.012,L,0,0,Math.PI/2,6);
 /* back-wall equipment (z -5.15..-4.35): inside the 0.9 m strip that NAV never lets the player enter (floor-0 bound z -4.3,
    radius 0.3), so no new colliders; x clear of the columns (x -18, -11, -4, 3, 10, 17), the extinguisher at x 12, the H2 rack and the GLB cabinets at x -9.2 / -7.9 (art-equip.js) */
 const blue=new THREE.MeshStandardMaterial({color:0x2c5d8c,roughness:.45,metalness:.3}),cab=new THREE.MeshStandardMaterial({color:0xc8ccc8,roughness:.55,metalness:.2}),
  dark=new THREE.MeshStandardMaterial({color:0x2a2f33,roughness:.6}),yel=band.y;
 const skid=(x)=>{const z=-4.75;B.box(paint,x,.06,z,1.7,.12,.72);B.box(paint,x,.14,z,1.6,.04,.62);
  B.cyl(blue,x-.35,.42,z,.2,.62,0,0,Math.PI/2,16);B.cyl(blue,x-.7,.42,z,.21,.06,0,0,Math.PI/2,16);B.box(blue,x-.35,.2,z,.36,.12,.34);
  B.cyl(yel,x+.03,.42,z,.11,.16,0,0,Math.PI/2,12);B.cyl(M.ss,x+.33,.42,z,.24,.14,0,0,Math.PI/2,20);B.box(M.ss,x+.33,.22,z,.3,.14,.3);
  B.cyl(M.ss,x+.33,.95,z,.055,.85,0,0,0,12);B.cyl(M.ss,x+.6,.42,z,.065,.4,0,0,Math.PI/2,12);B.cyl(M.ss,x+.82,.8,z,.065,.86,0,0,0,12);
  B.box(dark,x+.33,1.12,z+.08,.12,.12,.08);B.cyl(M.ss,x+.33,1.15,z+.13,.04,.02,Math.PI/2,0,0,12)};
 const cabinet=(x,w)=>{const z=-5.0;B.box(cab,x,1.0,z,w,2.0,.4);B.box(cab,x,.05,z,w+.02,.1,.42);for(let i=0;i<Math.round(w/.6);i++){const dx=x-w/2+.3+i*.6;
   B.box(dark,dx+.2,1.1,z+.205,.03,.18,.02);B.box(dark,dx,1.75,z+.205,.32,.18,.01);B.box(M.trim,dx,.6,z+.205,.36,.2,.01)}};
 for(const x of[-16.0,-6.0,-1.6,5.0])skid(x);cabinet(.6,1.2);cabinet(-13.7,1.8);cabinet(7.9,1.2);cabinet(13.9,1.2)
 const led=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false});
 for(const z of[-2.3,.3,2.4])for(let x=-16.6;x<17;x+=3.5){if(x>-16.6&&x<-10.4&&z>-1.3&&z<3.6)continue;if(z<-2&&x>-10.5&&x<14.5&&!/[?&]hallmx=0/.test(location.search))continue;/* high-bay fittings of art-hall-machinery.js hang there */
  B.box(M.trim,x,4.33,z,1.42,.06,.17);B.box(led,x,4.296,z,1.36,.012,.11);B.box(M.trim,x,4.42,z,.02,.16,.02)}
 B.build(G,{shadow:false});GMP.stats.hall=1}
/* Garderobe door (opening x 14.0..15.2, z 8.2): laminate leaf held open flat against the corridor side of the wall, hold-open magnet */
/* control room glazing (P4 key art t4: glass-walled control room on the corridor): the scene.js glass band (y 1.0..3.0, z 7.6,
   x 4.2..11.2, plus the x 11.2 side) gets anodised mullions every ~1.17 m, a sill and a head rail; one batch, no colliders */
function gmpCtrlGlass(G){const B=artBatch(),al=new THREE.MeshStandardMaterial({color:0x3a4148,roughness:.35,metalness:.8}),Z=7.6;
 for(let x=4.2+1.17;x<11.15;x+=1.17){if(x>6.45&&x<7.55)continue;B.box(al,x,2.0,Z-.01,.05,2.0,.07)}
 B.box(al,7.7,1.02,Z-.04,7.0,.04,.1);B.box(al,7.7,2.98,Z-.02,7.0,.05,.08);
 for(let z=Z+1.15;z<12.15;z+=1.15)B.box(al,11.2,1.5,z,.07,3.0,.05);
 B.build(G,{shadow:false});GMP.stats.ctrlGlass=1}
/* Garderobe door: hinged leaf in the Zarge opening (x 14.015..15.185, z 8.2), hinge on the east jamb, swings into the corridor.
   gmpDoorSet('spog', f) sets the target opening 0 (closed) .. 1 (open 95 deg); the leaf follows in the frame loop (dt, about
   0.9 s for a full swing) and the doorway collider is in place while the leaf is under 0.3 open. Gameplay drives it from its
   PPE interlock state, Audio plays the sounds; window.GMPDOOR = {spog:{f, target, blocked}}. Default: open (route unchanged). */
const GMPDOOR={};window.GMPDOOR=GMPDOOR;
function gmpSpogDoor(G){const M=GMP.M;if(!M.door)return;const W=1.15,HD=2.18,X0=14.015,HX=15.185,Z=8.2;
 const piv=new THREE.Group();piv.name='gmp-spog-door';piv.position.set(HX,.02,Z);G.add(piv);
 const leaf=new THREE.Mesh(new THREE.BoxGeometry(W,HD,.04),M.door);leaf.position.set(-W/2,HD/2,0);leaf.castShadow=false;leaf.receiveShadow=true;piv.add(leaf);
 const hw=new THREE.MeshStandardMaterial({color:0xc9cdd0,roughness:.3,metalness:.9});
 for(const sz of[-1,1]){const h=new THREE.Mesh(new THREE.BoxGeometry(.13,.022,.022),hw);h.position.set(-W+.12,1.02,sz*.045);piv.add(h);
  const r=new THREE.Mesh(new THREE.BoxGeometry(.05,.16,.012),hw);r.position.set(-W+.07,1.0,sz*.027);piv.add(r)}
 for(const y of[.25,1.9]){const k=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.12,8),hw);k.position.set(.0,y,.0);piv.add(k)}
 piv.traverse(o=>{if(o.isMesh)o.__mergeNo=true});/* moves: never batched (sim/gfx.js) */
 const rect=[X0-.02,Z-.05,HX+.02,Z+.05];GMPDOOR.spog={piv,f:1,target:1,blocked:false,rect,X0,HX};gmpDoorApply(GMPDOOR.spog);GMP.stats.spogDoor=1}
function gmpDoorApply(D){D.piv.rotation.y=-D.f*1.66;const want=D.f<.3;if(want===D.blocked)return;D.blocked=want;
 if(typeof NAV!=='undefined'&&NAV[0]){const r=NAV[0].r,i=r.indexOf(D.rect);if(want&&i<0)r.push(D.rect);if(!want&&i>=0)r.splice(i,1)}
 if(typeof NG!=='undefined'&&NG.g)NG.g[0]=null}
function gmpDoorSet(id,f){const D=GMPDOOR[id];if(!D)return false;D.target=Math.max(0,Math.min(1,+f||0));return true}
function gmpDoorTick(dt){for(const k in GMPDOOR){const D=GMPDOOR[k];if(D.f===D.target)continue;const s=Math.min(1,dt/.9);
 D.f=D.f<D.target?Math.min(D.target,D.f+s):Math.max(D.target,D.f-s);gmpDoorApply(D)}}
function gmpWb1Room(G,B,BA){const M=GMP.M,S=GMP.stats,X0=-16.30,X1=-10.75,Z0=-1.00,Z1=3.35,H=3.6,T=.1,XO=-14.95;
 /* GW: the PBR shell parts that the Marble splat shell (sim/wb101-world.js) replaces while it is shown; colliders stay */
 const GW=new THREE.Group();GW.name='gmp-wb1-shell';G.add(GW);const BW=artBatch();GMP.wb1={GW,box:[X0,Z0,X1,Z1,H]};
 const wall=(cx,cy,cz,w,h,d,par)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),M.wall);m.position.set(cx,cy,cz);m.castShadow=false;m.receiveShadow=true;(par||G).add(m);gmpWorldUV(m);return m};
 wall(X0-T/2,H/2,(Z0+Z1)/2,T,H,Z1-Z0+T,GW);wall(X1+T/2,H/2,(Z0+Z1)/2,T,H,Z1-Z0+T);/* east wall stays PBR: the Marble world has no wall there */wall((X0+X1)/2,H/2,Z0-T/2,X1-X0+2*T,H,T,GW);
 wall((X0+XO)/2,H/2,Z1+T/2,XO-X0,H,T);wall((XO+X1)/2,(H+2.35)/2,Z1+T/2,X1-XO,H-2.35,T);
 /* colliders (floor 0) */
 artBlock(0,X0-T,Z0,X0,Z1+T);artBlock(0,X1,Z0,X1+T,Z1+T);artBlock(0,X0-T,Z0-T,X1+T,Z0);artBlock(0,X0-T,Z1,XO,Z1+T);if(typeof NG!=='undefined'&&NG.g)NG.g[0]=null;
 /* ceiling 3.6 m (matches the Marble shell): 0.6 m perforated tiles (world UV), flush 0.6 m LED panels with a soft glow halo */
 const ce=new THREE.Mesh(new THREE.PlaneGeometry(X1-X0,Z1-Z0),M.ceil);ce.rotation.x=Math.PI/2;ce.position.set((X0+X1)/2,H,(Z0+Z1)/2);ce.castShadow=false;ce.receiveShadow=false;GW.add(ce);gmpWorldUV(ce);
 {const top=new THREE.Mesh(new THREE.PlaneGeometry(X1-X0+2*T,Z1-Z0+2*T),new THREE.MeshStandardMaterial({color:0xb7bec3,roughness:.8}));top.rotation.x=-Math.PI/2;top.position.set((X0+X1)/2,H+.06,(Z0+Z1)/2);top.receiveShadow=true;G.add(top)
  /* exterior skins (outward-facing, 5 mm outside the walls): seen from the hall when the Marble shell replaces GW; back-face culled from inside */
  for(const [x,z,w,ry] of[[X0-T-.005,(Z0+Z1)/2,Z1-Z0+2*T,-Math.PI/2],[X1+T+.005,(Z0+Z1)/2,Z1-Z0+2*T,Math.PI/2],[(X0+X1)/2,Z0-T-.005,X1-X0+2*T,Math.PI]]){
   const sk=new THREE.Mesh(new THREE.PlaneGeometry(w,H),M.wall);sk.rotation.y=ry;sk.position.set(x,H/2,z);sk.receiveShadow=true;G.add(sk);gmpWorldUV(sk)}} /* roof of the room seen from the gallery levels */
 const led=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false});led.name='gmp-led';
 const hc=document.createElement('canvas');hc.width=hc.height=128;{const c=hc.getContext('2d'),g=c.createRadialGradient(64,64,20,64,64,64);g.addColorStop(0,'rgba(255,252,246,.55)');g.addColorStop(1,'rgba(255,252,246,0)');c.fillStyle=g;c.fillRect(0,0,128,128)}
 const ht=new THREE.CanvasTexture(hc);const halo=new THREE.MeshBasicMaterial({map:ht,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
 for(const [x,z] of[[-15.6,2.55],[-13.5,2.55],[-11.45,2.55],[-15.65,.3],[-11.4,.3]]){BW.box(M.trim,x,H-.012,z,.64,.02,.64);BW.box(led,x,H-.025,z,.6,.01,.6);BW.add(gPl(),halo,artMat4(x,H-.04,z,Math.PI/2,0,0,1.25,1.25,1))}
 /* coves and contact shadows inside the room and along the bay header */
 gmpBase(B,BA,X0,Z0,X0,Z1,1,0);gmpBase(B,BA,X1,Z0,X1,Z1,-1,0);gmpBase(B,BA,X0,Z0,-14.95,Z0,0,1);gmpBase(B,BA,-12.05,Z0,X1,Z0,0,1);gmpBase(B,BA,X0,Z1,XO,Z1,0,-1);
 for(const [cx,cz,len,nx,nz] of[[X0+.006,(Z0+Z1)/2,Z1-Z0,1,0],[X1-.006,(Z0+Z1)/2,Z1-Z0,-1,0],[(X0+X1)/2,Z0+.006,X1-X0,0,1]])BA.add(gPl(),M.ao,artMat4(cx,H-.16,cz,0,Math.atan2(nx,nz),Math.PI,len,.32,1));
 /* stainless edge trims of the entrance bay */
 B.box(M.trim,XO,1.175,Z1+.06,.05,2.35,.05);B.box(M.trim,X1-.02,1.175,Z1+.06,.05,2.35,.05);B.box(M.trim,(XO+X1)/2,2.35,Z1+.06,X1-XO,.05,.05);
 /* material-lock door (back wall, left of the booth): laminate leaf with vision window, stainless frame, lever, kick plate */
 const dx=-15.65,dz=Z0+.012;M.door=new THREE.MeshStandardMaterial({map:gmpDoorLeafTex(),normalMap:gmpTex('gmp_door_n',1),roughness:.45,metalness:0,envMapIntensity:.5});M.door.name='gmp-door';
 const leaf=new THREE.Mesh(new THREE.PlaneGeometry(1.0,2.1),M.door);leaf.position.set(dx,1.05,dz+.01);leaf.receiveShadow=true;leaf.castShadow=false;GW.add(leaf);
 BW.box(M.trim,dx-.53,1.08,dz,.06,2.16,.04);BW.box(M.trim,dx+.53,1.08,dz,.06,2.16,.04);BW.box(M.trim,dx,2.14,dz,1.12,.06,.04);
 BW.box(M.trim,dx+.36,1.05,dz+.05,.16,.025,.03);BW.box(M.trim,dx+.43,1.05,dz+.03,.03,.06,.04);
 /* interlock lamp (green = free, red = locked; static synthetic state) and the room pressure gauge */
 BW.box(M.trim,dx,2.32,dz+.02,.16,.08,.04);BW.box(new THREE.MeshBasicMaterial({color:0x37d05a,toneMapped:false}),dx-.035,2.32,dz+.045,.045,.045,.01);BW.box(new THREE.MeshBasicMaterial({color:0x5a1d1d}),dx+.035,2.32,dz+.045,.045,.045,.01);
 const dial=new THREE.Mesh(new THREE.CircleGeometry(.11,40),new THREE.MeshStandardMaterial({map:gmpDialTex('dp'),roughness:.3,metalness:0}));dial.position.set(X0+.02,1.62,Z0+.55);dial.rotation.y=Math.PI/2;GW.add(dial);
 BW.cyl(M.trim,X0+.012,1.62,Z0+.55,.125,.02,0,0,Math.PI/2,28);
 BW.build(GW,{shadow:false});GW.traverse(o=>{if(o.isMesh&&o.material&&o.material.transparent)o.renderOrder=2});S.wb1Room=1}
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
  pn(13.2535+o,10.3,4.1,Y0,2.8,Math.PI/2);pn(17.1465-o,10.305,4.09,Y0,2.8,-Math.PI/2);pn(13.61,8.2535+.004,.72,Y0,2.8,0);pn(16.19,8.2635+.004,1.92,Y0,2.8,0);/* 4 mm only: the 'PSA-Pflicht' sign (z 8.27) stays in front *//* door header keeps the art-spog paint: the 'PSA-Pflicht ab dieser Tuer' sign is mounted there */
  pn(15.2,12.3465-o,3.9,Y0+2.0,2.8,Math.PI);
  /* soft occlusion where walls meet the ceiling (2.80 m): the room no longer reads as one flat white box */
  for(const [cx,cz,len,nx,nz] of[[13.2535+.013,10.3,4.1,1,0],[17.1465-.013,10.305,4.09,-1,0],[15.2,8.2635+.006,3.9,0,1],[15.2,12.3465-.013,3.9,0,-1]])BA.add(gPl(),M.ao,artMat4(cx,2.8-.16,cz,0,Math.atan2(nx,nz),Math.PI,len,.32,1));
  SPOG.g.traverse(o2=>{if(o2.isMesh&&o2.material&&o2.material.name==='spog-tile')o2.visible=false});
  /* Garderobe floor: the same light blue-grey epoxy as the corridor (key art), instead of white ceramic tiles */
  const fb=new THREE.Box3(),fc=new THREE.Vector3(),fs=new THREE.Vector3();scene.traverse(o2=>{if(!o2.isMesh||!o2.visible||!o2.geometry||Array.isArray(o2.material))return;o2.updateMatrixWorld(true);if(!o2.geometry.boundingBox)o2.geometry.computeBoundingBox();
   fb.copy(o2.geometry.boundingBox).applyMatrix4(o2.matrixWorld);fb.getCenter(fc);fb.getSize(fs);
   if(fs.y<.08&&fc.y>.01&&fc.y<.09&&fs.x>3&&fs.z>3&&fc.x>13.2&&fc.x<17.2&&fc.z>8.2&&fc.z<12.4&&o2.material.isMeshStandardMaterial){gmpWorldUV(o2);o2.material=M.floor;S.spogFloor=(S.spogFloor||0)+1}})}
 gmpWb1Room(G,B,BA);try{gmpHall(G)}catch(e){GMP.hallErr=String(e).slice(0,200)}try{gmpSpogDoor(G)}catch(e){GMP.doorErr=String(e).slice(0,200)}try{gmpCtrlGlass(G)}catch(e){GMP.ctrlErr=String(e).slice(0,200)}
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
 /* Garderobe atlas (stainless lockers, bench): the bright room environment as its own map, set once (no per-room swap) */
 if(typeof SPOG!=='undefined'&&SPOG.M&&SPOG.M.a&&!SPOG.M.a.envMap&&!GMPL.envSwap)gmpUseEnv(SPOG.M.a);
 gmpEnvInit();for(const [m,k] of[[M.ss,1],[M.trim,1.1],[M.grille,1],[M.floor,.6],[M.wall,.4],[M.cove,.4],[M.ceil,.25],[M.diff,.25]])gmpUseEnv(m,k);
 GMP.ok=true;window.GMPDBG=GMP}
{const wi=worldInit;worldInit=function(){wi();try{gmpRoute()}catch(e){GMP.err=String(e&&e.stack||e).slice(0,400);console.warn('art-rooms',e)}}}
/* per-room look (slice P1-P5): in the white rooms (Garderobe, corridor, WB1) every material that reads scene.environment
   reflects the bright room environment (GMP.env: Scenario WB1 panorama, or Poly Haven studio with ?env=ph) instead of the
   hall HDRI, so stainless lockers, benches and booth read as brushed steel and not as dark metal; exposure per room on top
   of artTick's value (eased, never compounding). ?roomlook=0 switches it off for the A/B pair. */
/* per-room exposure and white balance (light colour multiplier), tuned against the slice targets t1-t6 by mean colour:
   hall/corridor read too bright and cool-green against t3/t4/t5 (warm, darker industrial light), Garderobe close to t1/t2 */
const GMPL={k:1,zone:'',lastIn:1,lastOut:-1,envHall:undefined,EXP:{spog:1.04,corr:.95,wb1:1.0,hall:.88},
 WB:{spog:[1,.985,.96],corr:[1,.97,.93],wb1:[1,.975,.94],hall:[1,.965,.91]},wb:[1,1,1],L:null,scanF:0,off:false};
try{GMPL.off=new URLSearchParams(location.search).get('roomlook')==='0';GMPL.envSwap=new URLSearchParams(location.search).get('roomenv')==='1'}catch(e){}
/* ?envmap=0: no image-based lighting anywhere (raster-cost A/B, diagnostics only) */
try{GMPL.noEnv=new URLSearchParams(location.search).get('envmap')==='0'}catch(e){}
function gmpZone(p){if(p.y>4.3)return 'hall';if(p.x>13.2&&p.x<17.2&&p.z>8.2&&p.z<12.4)return 'spog';if(p.x>-16.3&&p.x<-10.75&&p.z>-1&&p.z<3.35)return 'wb1';
 if(p.z>4.7&&p.z<7.6)return 'corr';return 'hall'}
function gmpLook(dt){if(GMPL.off||!GMP.ok||typeof cam==='undefined'||!cam||typeof VIEW==='undefined')return;const fp=VIEW==='fp',z=fp?gmpZone(cam.position):'hall';
 if(GMPL.envHall===undefined)GMPL.envHall=scene.environment;
 /* P0 perf: swapping scene.environment per room changed the program key of every material that reads it (different PMREM
    encoding) -> a mass shader recompile / re-setup at each room boundary (first crossing = freeze). Off by default; the
    Garderobe atlas gets the room environment as its own envMap once instead (gmpRoute). ?roomenv=1 restores the swap (A/B). */
 GMPL.zone=z;if(GMPL.envSwap){const want=GMPL.noEnv?null:z!=='hall'&&GMP.env?GMP.env:GMPL.envHall;if(scene.environment!==want)scene.environment=want}
 else if(GMPL.noEnv&&scene.environment)scene.environment=null
 const k=GMPL.EXP[z]||1;GMPL.k+=(k-GMPL.k)*Math.min(1,dt*3);
 if(R3D.toneMappingExposure!==GMPL.lastOut)GMPL.lastIn=R3D.toneMappingExposure;GMPL.lastOut=R3D.toneMappingExposure=GMPL.lastIn*GMPL.k;
 /* white balance: every light keeps its own base colour (scanned again every ~300 frames for lights added later) */
 if(!GMPL.L||++GMPL.scanF>(GMPL.scans>6?3600:300)){GMPL.scanF=0;GMPL.scans=(GMPL.scans||0)+1;/* full traversal: every 300 frames at first (late lights), then every 3600 */const L=[];scene.traverse(o=>{if(o.isLight&&o.color&&!o.__wbSkip){if(!o.__wbBase)o.__wbBase=o.color.clone();L.push(o)}});GMPL.L=L}
 const T=GMPL.WB[z]||[1,1,1],w=GMPL.wb,a=Math.min(1,dt*3);let ch=false;for(let i=0;i<3;i++){const v=w[i]+(T[i]-w[i])*a;if(Math.abs(v-w[i])>1e-5){w[i]=v;ch=true}}
 if(ch||GMPL.scanF===0)for(const o of GMPL.L){/* someone else recoloured the light since our last write: that colour becomes the new base */
  if(o.__wbK&&o.color.r!==o.__wbLast)o.__wbBase.setRGB(o.color.r/o.__wbK[0],o.color.g/o.__wbK[1],o.color.b/o.__wbK[2]);
  o.color.setRGB(o.__wbBase.r*w[0],o.__wbBase.g*w[1],o.__wbBase.b*w[2]);o.__wbK=w.slice();o.__wbLast=o.color.r}}
{const wp=worldPre;worldPre=function(dt){wp(dt);try{gmpLook(dt)}catch(e){if(!GMPL.err)GMPL.err=String(e).slice(0,200)}try{gmpDoorTick(dt)}catch(e){GMP.doorErr=String(e).slice(0,200)}}}
window.GMPLDBG=GMPL;

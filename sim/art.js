/* ================= ART: PREMIUM-LOOK PASS (technical art) =================
   Everything here is additive and cosmetic: it adds geometry, materials, lights and signage on top of scene.js / decor.js,
   never touches gameplay state, interaction points or collisions. Repeated hardware (flanges, clamps, rungs, rivets, gauges)
   is merged per material (artBatch) so the pass costs a handful of draw calls. GLB props (Tripo Studio, assets/props)
   load through the same GLTFLoader path as the extinguisher and fall back to the procedural geometry when they fail.
   Static decor that the player can walk into is registered as collision through the existing NAV rectangles (artBlock).
   Shell (ceilings, front walls, windows, interior lights) is first-person only: orbit view keeps the open dollhouse look. */
const ART={tex:{},M:{},lights:{},glb:{},stats:{},fp:null,shell:null,ia:.95,ib:1,kExp:1.02,kHemi:1.35,_c:{}};
ART.has=k=>typeof ASSET!=='undefined'&&!!ASSET[k];ART.col=h=>ART._c[h]||(ART._c[h]=new THREE.Color(h));
const _aM=new THREE.Matrix4(),_aE=new THREE.Euler(),_aQ=new THREE.Quaternion(),_aV=new THREE.Vector3(),_aS=new THREE.Vector3(),_aU=new THREE.Vector3(0,1,0),_aD=new THREE.Vector3();
const AG={};const ag=(k,f)=>AG[k]||(AG[k]=f());
const gBox=()=>ag('b',()=>new THREE.BoxGeometry(1,1,1)),gCyl=(s=14)=>ag('c'+s,()=>new THREE.CylinderGeometry(1,1,1,s)),gSph=()=>ag('s',()=>new THREE.SphereGeometry(1,14,10)),gPl=()=>ag('p',()=>new THREE.PlaneGeometry(1,1));
function artMat4(x,y,z,rx,ry,rz,sx,sy,sz){_aE.set(rx||0,ry||0,rz||0,'YXZ');_aQ.setFromEuler(_aE);return new THREE.Matrix4().compose(_aV.set(x,y,z),_aQ,_aS.set(sx,sy,sz))}
function artBatch(){const B=new Map();
 const api={
  add(geo,mat,m){let e=B.get(mat);if(!e){e={mat,l:[]};B.set(mat,e)}e.l.push([geo,m])},
  box(mat,x,y,z,w,h,d,ry=0,rx=0,rz=0){api.add(gBox(),mat,artMat4(x,y,z,rx,ry,rz,w,h,d))},
  cyl(mat,x,y,z,r,h,rx=0,ry=0,rz=0,seg=14){api.add(gCyl(seg),mat,artMat4(x,y,z,rx,ry,rz,r,h,r))},
  sph(mat,x,y,z,r,sy=1){api.add(gSph(),mat,artMat4(x,y,z,0,0,0,r,r*sy,r))},
  /* cylinder between two points */
  seg(mat,a,b,r,seg=10){const ax=a.x,ay=a.y,az=a.z,bx=b.x,by=b.y,bz=b.z;_aD.set(bx-ax,by-ay,bz-az);const L=_aD.length();if(L<1e-4)return;_aQ.setFromUnitVectors(_aU,_aD.normalize());const m=new THREE.Matrix4().compose(_aV.set((ax+bx)/2,(ay+by)/2,(az+bz)/2),_aQ,_aS.set(r,L,r));api.add(gCyl(seg),mat,m)},
  build(parent,opt={}){let n=0,tri=0;for(const e of B.values()){const P=[],N=[],U=[],I=[];let off=0;
   for(const [g,m] of e.l){const p=g.attributes.position,nn=g.attributes.normal,u=g.attributes.uv,nm=new THREE.Matrix3().getNormalMatrix(m);
    for(let i=0;i<p.count;i++){_aV.fromBufferAttribute(p,i).applyMatrix4(m);P.push(_aV.x,_aV.y,_aV.z);_aV.fromBufferAttribute(nn,i).applyMatrix3(nm).normalize();N.push(_aV.x,_aV.y,_aV.z);U.push(u?u.getX(i):0,u?u.getY(i):0)}
    if(g.index)for(let i=0;i<g.index.count;i++)I.push(g.index.getX(i)+off);else for(let i=0;i<p.count;i++)I.push(i+off);off+=p.count}
   const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));
   G.setIndex(off>65535?new THREE.Uint32BufferAttribute(I,1):new THREE.Uint16BufferAttribute(I,1));
   const me=new THREE.Mesh(G,e.mat);me.castShadow=opt.shadow!==false&&!e.mat.transparent;me.receiveShadow=true;me.userData.art=1;parent.add(me);n++;tri+=I.length/3}
   ART.stats.meshes=(ART.stats.meshes||0)+n;ART.stats.tris=(ART.stats.tris||0)+tri;return n}};
 return api}
/* texture from the embedded CC0 assets; the same repeat applies to map, normal and roughness (three r128 shares one uv transform) */
function artTex(k,rx,ry,srgb){if(typeof ASSET==='undefined'||!ASSET[k])return null;const t=new THREE.TextureLoader().load(ASSET[k]);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=8;if(srgb)t.encoding=THREE.sRGBEncoding;return t}
function artPbr(set,rx,ry,o={}){const ns0=o.ns,oo=Object.assign({},o);delete oo.ns;o=Object.assign({ns:ns0},o);const m=new THREE.MeshStandardMaterial(Object.assign({color:0xffffff,roughness:1,metalness:0,envMapIntensity:.8},oo));
 const c=artTex(set+'_c',rx,ry,1),n=artTex(set+'_n',rx,ry),r=artTex(set+'_r',rx,ry);if(c)m.map=c;if(n){m.normalMap=n;m.normalScale=new THREE.Vector2(o.ns||.6,o.ns||.6)}if(r)m.roughnessMap=r;return m}
const artCv=(w,h,draw,rep)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;t.encoding=THREE.sRGBEncoding;if(rep)t.repeat.set(rep[0],rep[1]);return t};
const artStd=(c,o={})=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.5,metalness:0,envMapIntensity:.9},o));
/* collision through the existing NAV structure (rectangles x0,z0,x1,z1 on a floor); used only for new walkable-area decor */
function artBlock(fl,x0,z0,x1,z1){if(typeof NAV!=='undefined'&&NAV[fl])NAV[fl].r.push([Math.min(x0,x1),Math.min(z0,z1),Math.max(x0,x1),Math.max(z0,z1)]);
 /* props load asynchronously: drop the cached walk grid and trail so the route planner sees the new obstacle */
 try{if(NG&&NG.g)NG.g[fl]=null;if(NV)NV.sig=''}catch(e){}}

/* ---------- materials ---------- */
function artMaterials(){const M=ART.M;
 M.ss=artStd(0xd3d8dc,{metalness:1,roughness:.26,envMapIntensity:1.25});M.ssd=artStd(0x9aa3aa,{metalness:1,roughness:.36,envMapIntensity:1.1});
 M.zinc=artStd(0xaeb6bb,{metalness:.9,roughness:.45,envMapIntensity:1});M.blk=artStd(0x1b1f23,{roughness:.55});M.rub=artStd(0x24272a,{roughness:.9});
 M.yel=artStd(0xe8b400,{roughness:.45,metalness:.1});M.red=artStd(0xb3261e,{roughness:.4,metalness:.15});M.grn=artStd(0x1f7a46,{roughness:.45,metalness:.1});M.blu=artStd(0x24558f,{roughness:.4,metalness:.3});
 M.gry=artStd(0x56636e,{roughness:.55,metalness:.35});M.drv=artStd(0x365d86,{roughness:.38,metalness:.4});M.wht=artStd(0xeceff1,{roughness:.4});M.cu=artStd(0xb5733c,{metalness:.9,roughness:.35});
 M.clad=artPbr('clad',2,1,{metalness:.9,roughness:1,envMapIntensity:1,ns:.5});M.cladP=artPbr('clad',1,1,{metalness:.9,roughness:1,envMapIntensity:1,ns:.5});
 M.glass=new THREE.MeshPhysicalMaterial({color:0xe6f1fa,transparent:true,opacity:.2,roughness:.03,metalness:0,depthWrite:false,envMapIntensity:1.2});
 /* gauge dial atlas: white face, 270 degree scale, red end zone, needle */
 const gt=artCv(128,128,(x,w,h)=>{x.fillStyle='#f6f6f2';x.fillRect(0,0,w,h);x.strokeStyle='#15191c';x.fillStyle='#15191c';x.lineWidth=2;for(let i=0;i<=20;i++){const a=Math.PI*.75+i/20*Math.PI*1.5,l=i%5?6:12;x.lineWidth=i%5?1.2:2.2;x.beginPath();x.moveTo(64+Math.cos(a)*50,64+Math.sin(a)*50);x.lineTo(64+Math.cos(a)*(50-l),64+Math.sin(a)*(50-l));x.stroke()}
  x.strokeStyle='#c4372b';x.lineWidth=4;x.beginPath();x.arc(64,64,46,Math.PI*.75+Math.PI*1.2,Math.PI*2.25);x.stroke();x.fillStyle='#15191c';x.font='700 12px Arial';x.textAlign='center';x.fillText('bar',64,92);x.strokeStyle='#15191c';x.lineWidth=3;x.beginPath();x.moveTo(64,64);x.lineTo(64+Math.cos(Math.PI*1.15)*38,64+Math.sin(Math.PI*1.15)*38);x.stroke();x.beginPath();x.arc(64,64,5,0,7);x.fill()});
 M.gauge=new THREE.MeshStandardMaterial({map:gt,roughness:.25,metalness:0,envMapIntensity:.7});
 /* tag plate atlas: engraved stainless plates (4 columns x 8 rows) */
 ART.TAGS=['TIC 1101','PIC 1101','LIC 1101','PSV 1101','TI 1201','PI 1201','FIT 1301','XV 2001','TIC 1201','PIC 1201','LIC 1301','PSV 1201','TI 1301','PI 1301','PIC 1401','XV 2101','ZSC 3001','XA 9001','PI 1501','FIC 1501','TIC 1601','PI 1601','TT 1701','PT 1701','LT 1801','PT 1801','HS 9101','ESD 9102','SG 1101','SG 1201','SG 1301','SG 1401'];
 const tg=artCv(1024,512,(x,w,h)=>{x.fillStyle='#c9d0d5';x.fillRect(0,0,w,h);ART.TAGS.forEach((t,i)=>{const cx=(i%4)*256,cy=Math.floor(i/4)*64;x.fillStyle='#cdd3d8';x.fillRect(cx+2,cy+2,252,60);x.strokeStyle='#5c666e';x.lineWidth=2;x.strokeRect(cx+3,cy+3,250,58);x.fillStyle='#1b2024';x.font='700 30px Archivo, Arial, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(t,cx+128,cy+34)})});
 M.tag=new THREE.MeshStandardMaterial({map:tg,roughness:.35,metalness:.6,envMapIntensity:.9});
 M.lamp=new THREE.MeshBasicMaterial({color:0xfff6e4,toneMapped:false});M.lampW=new THREE.MeshBasicMaterial({color:0xffe9c9,toneMapped:false});M.lampC=new THREE.MeshBasicMaterial({color:0xe9f4ff,toneMapped:false})}
/* one tag plate (w x h) at a position; i = index in ART.TAGS */
function artTagGeo(i){return ag('tag'+i,()=>{const g=new THREE.PlaneGeometry(1,1),u=g.attributes.uv,c=i%4,r=Math.floor(i/4);for(let k=0;k<u.count;k++)u.setXY(k,(c+u.getX(k))/4,1-(r+1-u.getY(k))/8);return g})}

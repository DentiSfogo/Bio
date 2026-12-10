/* ================= IMPIANTO 3D REALISTICO ================= */
const FLY=[0,4.5,9,13.5];
let R3D,scene,cam,ctl;const VIS={},FLOWS={},VALV={};let camTween=null,SECT=true;const CLIP=[];
function init3D(){
 const canvas=$('#c'),stage=$('#stage'),P=Math.PI,V=(x,y,z=0)=>new THREE.Vector3(x,y,z);
 R3D=new THREE.WebGLRenderer({canvas,antialias:true});/* production: no synchronous shader status/info-log queries after every link (66 % of boot CPU in the VPS profile, a main-thread stall per new program on Mac/ANGLE); ?shaderdebug=1 restores three.js error checking */R3D.debug.checkShaderErrors=/[?&]shaderdebug=1/.test(location.search);R3D.setPixelRatio(Math.min(devicePixelRatio,1.75));R3D.outputEncoding=THREE.sRGBEncoding;R3D.toneMapping=THREE.ACESFilmicToneMapping;R3D.toneMappingExposure=.82;
 R3D.shadowMap.enabled=true;R3D.shadowMap.type=THREE.PCFSoftShadowMap;R3D.localClippingEnabled=true;
 scene=new THREE.Scene();scene.background=new THREE.Color(0xd9dee2);scene.fog=new THREE.Fog(0xd9dee2,45,120);
 if(THREE.RoomEnvironment){const pm=new THREE.PMREMGenerator(R3D);scene.environment=pm.fromScene(new THREE.RoomEnvironment(),.04).texture}
 /* riflessi e luce d'ambiente da una HDRI vera di capannone (Poly Haven, CC0) */
 const HAS=typeof ASSET!=='undefined';let HDRI=false;
 if(HAS&&ASSET.env_warehouse_1k&&THREE.RGBELoader){try{const bin=atob(ASSET.env_warehouse_1k.split(',')[1]),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);const d=new THREE.RGBELoader().setDataType(THREE.UnsignedByteType).parse(u.buffer);
   const tx=new THREE.DataTexture(d.data,d.width,d.height,d.format,d.type);tx.encoding=THREE.RGBEEncoding;tx.minFilter=tx.magFilter=THREE.NearestFilter;tx.generateMipmaps=false;tx.flipY=true;tx.needsUpdate=true;const pm2=new THREE.PMREMGenerator(R3D);scene.environment=pm2.fromEquirectangular(tx).texture;tx.dispose();pm2.dispose();HDRI=true}catch(e){}}
 const TL=new THREE.TextureLoader(),atx=(k,rx,ry,srgb)=>{const t=TL.load(ASSET[k]);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=8;if(srgb)t.encoding=THREE.sRGBEncoding;return t};
 cam=new THREE.PerspectiveCamera(38,1,.1,400);cam.position.set(8,15,40);ctl=new THREE.OrbitControls(cam,canvas);ctl.enableDamping=true;ctl.target.set(-1,6.5,0);ctl.maxPolarAngle=P*.53;ctl.minDistance=2.5;ctl.maxDistance=85;
 scene.add(new THREE.HemisphereLight(0xffffff,0x7d868d,HDRI?.2:.5));if(HDRI)R3D.toneMappingExposure=.66;const sun=new THREE.DirectionalLight(0xfff6ea,1.25);sun.position.set(14,32,22);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
 Object.assign(sun.shadow.camera,{left:-26,right:26,top:22,bottom:-6,near:1,far:90});sun.shadow.bias=-.0006;sun.shadow.normalBias=.02;scene.add(sun);
 /* --- texture --- */
 const ctex=(w,h,draw,rep)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;if(rep)t.repeat.set(...rep);t.anisotropy=4;return t};
 const noise=(base,amp,n)=>(x,w,h)=>{x.fillStyle=base;x.fillRect(0,0,w,h);for(let i=0;i<n;i++){const v=Math.random()*amp-amp/2;x.fillStyle=`rgba(${v>0?255:0},${v>0?255:0},${v>0?255:0},${Math.abs(v)/255})`;x.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*2,1+Math.random()*2)}};
 const concT=ctex(256,256,noise('#a9aeb1',60,9000),[14,8]);
 const epoxT=ctex(256,256,noise('#9fb1a6',26,4000),[10,4]);
 const grA=ctex(64,64,(x,w,h)=>{x.fillStyle='#000';x.fillRect(0,0,w,h);x.fillStyle='#fff';for(let i=0;i<w;i+=8)x.fillRect(i,0,3,h);for(let j=0;j<h;j+=32)x.fillRect(0,j,w,3)},[70,16]);
 const panT=ctex(128,256,(x,w,h)=>{x.fillStyle='#dfe3e6';x.fillRect(0,0,w,h);for(let i=0;i<w;i+=16){x.fillStyle='#c9ced2';x.fillRect(i,0,3,h);x.fillStyle='#eef1f3';x.fillRect(i+3,0,2,h)}x.fillStyle='#b8bec3';x.fillRect(0,h-3,w,3)},[40,3]);
 const hazT=ctex(64,16,(x,w,h)=>{x.fillStyle='#f0b400';x.fillRect(0,0,w,h);x.fillStyle='#1c1c1c';for(let i=-16;i<w+16;i+=16){x.beginPath();x.moveTo(i,h);x.lineTo(i+8,h);x.lineTo(i+16,0);x.lineTo(i+8,0);x.fill()}},[60,1]);
 const signT=(t,bg='#ffffff',fg='#16191c',w=256,h=96,fs=54)=>ctex(w,h,(x)=>{x.fillStyle=bg;x.fillRect(0,0,w,h);x.strokeStyle=fg;x.lineWidth=6;x.strokeRect(3,3,w-6,h-6);x.fillStyle=fg;let f=fs;x.font=`700 ${f}px Archivo, Arial, sans-serif`;while(x.measureText(t).width>w-28&&f>12){f-=2;x.font=`700 ${f}px Archivo, Arial, sans-serif`}x.textAlign='center';x.textBaseline='middle';x.fillText(t,w/2,h/2+3)});
 /* --- materiali --- */
 const std=(c,o={})=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.5,metalness:0,envMapIntensity:.55},o));
 const phy=(c,o={})=>new THREE.MeshPhysicalMaterial(Object.assign({color:c,envMapIntensity:.55},o));
 const BRT=(()=>{const c=document.createElement('canvas');c.width=256;c.height=256;const x=c.getContext('2d');x.fillStyle='#808080';x.fillRect(0,0,256,256);for(let i=0;i<1400;i++){const y=Math.random()*256,v=110+Math.random()*60|0;x.fillStyle=`rgba(${v},${v},${v},.35)`;x.fillRect(0,y,256,Math.random()*1.4+.3)}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,3);return t})();
const SS=std(0xd6dbe0,{metalness:1,roughness:.28,roughnessMap:BRT,bumpMap:BRT,bumpScale:.0015}),SSM=std(0xc6ccd2,{metalness:1,roughness:.42}),CLAD=std(0xe4e8eb,{metalness:.85,roughness:.32}),PAINT=std(0x2f5d8a,{metalness:.25,roughness:.45});
 const ENAMEL=phy(0x1e4fa0,{roughness:.08,clearcoat:1,clearcoatRoughness:.05}),BEAM=std(0x45627f,{metalness:.35,roughness:.5}),COL=std(0x56636e,{metalness:.35,roughness:.55}),YEL=std(0xf0b400,{roughness:.45});
 const MOT=std(0x4d6170,{metalness:.35,roughness:.42}),GEAR=std(0x6f7f88,{metalness:.3,roughness:.45}),BLACK=std(0x1c2024,{roughness:.55}),RUB=std(0x202224,{roughness:.9}),ACT=std(0x2a3c58,{metalness:.3,roughness:.4});
 const WHITE=std(0xf4f5f6,{roughness:.35}),RED=std(0xb32020,{roughness:.4}),GRNP=std(0x4f8f5f,{roughness:.5}),BLUEW=std(0x2f6fb4,{roughness:.45}),N2C=std(0x8d969c,{roughness:.45}),H2C=std(0xb03a2e,{roughness:.45});
 const CAKE=std(0xeee5cf,{roughness:.95}),CLOTH=std(0x5a6068,{roughness:.95}),GLASS=phy(0xeef6ff,{transparent:true,opacity:.3,roughness:.02,depthWrite:false}),LAMP=std(0xfff3c4,{emissive:0xffe9a0,emissiveIntensity:1.3});
 const GRATE=std(0x7c858c,{metalness:.6,roughness:.5,alphaMap:grA,alphaTest:.5,side:THREE.DoubleSide});
 if(HAS&&ASSET.steel_r){SS.roughnessMap=atx('steel_r',2,2);SS.normalMap=atx('steel_n',2,2);SS.normalScale=new THREE.Vector2(.3,.3);SS.bumpMap=null;SS.roughness=.55;SS.envMapIntensity=1;SSM.envMapIntensity=.9;CLAD.envMapIntensity=.9}
 if(HAS&&ASSET.walk_c){GRATE.map=atx('walk_c',3,1,1);GRATE.alphaMap=atx('walk_o',3,1);GRATE.normalMap=atx('walk_n',3,1);GRATE.color.setHex(0xffffff);GRATE.metalness=.8}
 const clipMat=(m,x,z)=>{const c=m.clone();c.side=THREE.DoubleSide;c.clipIntersection=true;c.userData.cp=[new THREE.Plane(V(-1,0,0),x),new THREE.Plane(V(0,0,-1),z)];c.clippingPlanes=SECT?c.userData.cp:[];c.clipShadows=true;CLIP.push(c);return c};
 /* --- geometrie --- */
 const G=()=>new THREE.Group();
 const add=(g,m,x=0,y=0,z=0)=>{m.position.set(x,y,z);g.add(m);if(m.isMesh){m.castShadow=true;m.receiveShadow=true}return m};
 const cyl=(a,b,h,m,s=32,o=false)=>new THREE.Mesh(new THREE.CylinderGeometry(a,b,h,s,1,o),m),box=(w,h,d,m)=>new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
 const sph=(r,m,s=16)=>new THREE.Mesh(new THREE.SphereGeometry(r,s,Math.round(s*.7)),m),tor=(r,t,m,arc=P*2)=>new THREE.Mesh(new THREE.TorusGeometry(r,t,10,48,arc),m);
 const lathe=(pts,m,seg=56)=>new THREE.Mesh(new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(Math.max(.0005,p[0]),p[1])),seg),m);
 const vp=(r,yb,yt,hb,ht,n=12)=>{const a=[];for(let i=0;i<=n;i++){const t=P/2-i/n*P/2;a.push([r*Math.cos(t),yb-hb*Math.sin(t)])}for(let i=0;i<=n;i++){const t=i/n*P/2;a.push([r*Math.cos(t),yt+ht*Math.sin(t)])}return a};
 const hp=(r,y,h,n=12)=>{const a=[];for(let i=0;i<=n;i++){const t=i/n*P/2;a.push([r*Math.cos(t),y+h*Math.sin(t)])}return a};
 const tubeM=(g,pts,r,m,elb=true)=>{const path=new THREE.CurvePath();for(let i=1;i<pts.length;i++)path.add(new THREE.LineCurve3(pts[i-1],pts[i]));const t=add(g,new THREE.Mesh(new THREE.TubeGeometry(path,Math.max(8,pts.length*24),r,10,false),m));t.position.set(0,0,0);if(elb)pts.slice(1,-1).forEach(p=>add(g,sph(r*1.02,m,10),p.x,p.y,p.z));return t};
 const flg=(g,r,x,y,z,m=SS,n=8,axis)=>{const f=add(g,cyl(r,r,.035,m,24),x,y,z);if(axis==='x')f.rotation.z=P/2;if(axis==='z')f.rotation.x=P/2;if(!axis&&n)for(let k=0;k<n;k++){const a=k/n*P*2;add(g,cyl(.011,.011,.07,SSM,6),x+Math.cos(a)*r*.8,y,z+Math.sin(a)*r*.8)}return f};
 const motor=(len,r,m=MOT)=>{const g=G();add(g,cyl(r,r,len,m,28),0,len/2);for(let k=0;k<16;k++){const a=k/16*P*2;add(g,box(.012,len*.8,r*.22,m),Math.cos(a)*r*1.08,len*.45,Math.sin(a)*r*1.08).rotation.y=-a}
  add(g,cyl(r*1.1,r*1.1,len*.3,m,28),0,len*1.12);add(g,cyl(r*1.02,r*1.02,.012,BLACK,28),0,len*1.28);add(g,box(r*.9,r*.7,r*.7,m),r*1.15,len*.6,0);return g};
 const gearbox=(w,h,d)=>{const g=G();add(g,box(w,h,d,GEAR));add(g,cyl(h*.48,h*.48,d*1.05,GEAR,20),w*.25,0,0).rotation.x=P/2;add(g,box(w*1.1,.04,d*1.1,GEAR),0,-h/2,0);return g};
 const valve=(r,auto=true)=>{const g=G();add(g,sph(r,SS)).scale.set(1.25,1,1);for(const s of[-1,1])add(g,cyl(r*.95,r*.95,.03,SS,20),s*r*1.25,0,0).rotation.z=P/2;
  let ind=null;if(auto){add(g,cyl(r*.18,r*.18,r*1.3,SS,8),0,r*1.05,0);add(g,cyl(r*1.15,r*1.15,r*1.1,ACT,20),0,r*2.15,0);ind=add(g,cyl(r*.32,r*.32,r*.35,std(0xc4372b,{emissive:0x400000})),0,r*2.88,0)}else{add(g,cyl(r*.15,r*.15,r*1.2,SS,8),0,r,0);add(g,tor(r*.7,r*.08,RED),0,r*1.6,0).rotation.x=P/2}g.userData.ind=ind;return g};
 const gauge=(r=.05)=>{const g=G();add(g,cyl(r,r,.035,SS,20)).rotation.x=P/2;add(g,cyl(r*.86,r*.86,.037,WHITE,20)).rotation.x=P/2;add(g,box(r*.08,r*.7,.01,BLACK),0,r*.18,.022).rotation.z=-.6;add(g,cyl(r*.18,r*.18,r*1.2,SS,8),0,-r*1.4,0);return g};
 const blade=(r0,r1,sw,th,hg,m)=>{const s=new THREE.Shape(),a=[],b=[];for(let i=0;i<=10;i++){const t=i/10,r=r0+(r1-r0)*t,q=-sw*t;a.push(new THREE.Vector2(r*Math.cos(q),r*Math.sin(q)));b.push(new THREE.Vector2(r*Math.cos(q+th/r),r*Math.sin(q+th/r)))}
  s.moveTo(a[0].x,a[0].y);a.forEach(p=>s.lineTo(p.x,p.y));b.reverse().forEach(p=>s.lineTo(p.x,p.y));const ge=new THREE.ExtrudeGeometry(s,{depth:hg,bevelEnabled:false});ge.rotateX(-P/2);ge.translate(0,-hg/2,0);const me=new THREE.Mesh(ge,m);me.castShadow=true;return me};
 const helicoid=(ri,ro,len,pitch,m)=>{const seg=26,n=Math.ceil(len/pitch*seg),pos=[],idx=[];for(let i=0;i<=n;i++){const th=i/seg*P*2,y=-len/2+i/seg*pitch;pos.push(ri*Math.cos(th),y,ri*Math.sin(th),ro*Math.cos(th),y,ro*Math.sin(th))}
  for(let i=0;i<n;i++){const a=2*i;idx.push(a,a+1,a+3,a,a+3,a+2)}const ge=new THREE.BufferGeometry();ge.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));ge.setIndex(idx);ge.computeVertexNormals();const mm=m.clone();mm.side=THREE.DoubleSide;return new THREE.Mesh(ge,mm)};
 const plate=(g,txt,x,y,z,ry=0,w=.5,bg='#ffffff',fg='#16191c')=>{const p=add(g,new THREE.Mesh(new THREE.PlaneGeometry(w,w*.375),new THREE.MeshStandardMaterial({map:signT(txt,bg,fg),roughness:.6})),x,y,z);p.rotation.y=ry;p.castShadow=false;return p};
 const ibeam=(len,hh=.22,bw=.12)=>{const s=new THREE.Shape();const t=.018,w=.012;s.moveTo(-bw/2,-hh/2);s.lineTo(bw/2,-hh/2);s.lineTo(bw/2,-hh/2+t);s.lineTo(w/2,-hh/2+t);s.lineTo(w/2,hh/2-t);s.lineTo(bw/2,hh/2-t);s.lineTo(bw/2,hh/2);s.lineTo(-bw/2,hh/2);s.lineTo(-bw/2,hh/2-t);s.lineTo(-w/2,hh/2-t);s.lineTo(-w/2,-hh/2+t);s.lineTo(-bw/2,-hh/2+t);s.lineTo(-bw/2,-hh/2);
  const ge=new THREE.ExtrudeGeometry(s,{depth:len,bevelEnabled:false});ge.translate(0,0,-len/2);return ge};
 const B=(len,m,hh,bw)=>{const me=new THREE.Mesh(ibeam(len,hh,bw),m);me.castShadow=true;me.receiveShadow=true;return me};
 /* ===== EDIFICIO ===== */
 const BLD=G();scene.add(BLD);const X0=-18,X1=17,Z0=-4.6,Z1=4.6,XC=(X0+X1)/2,XL=X1-X0;
 const gr=add(BLD,new THREE.Mesh(new THREE.PlaneGeometry(120,70),std(0xffffff,{map:concT,roughness:.92})));gr.rotation.x=-P/2;
 if(HAS&&ASSET.conc_c){gr.material.map=atx('conc_c',44,26,1);gr.material.normalMap=atx('conc_n',44,26);gr.material.roughnessMap=atx('conc_r',44,26);gr.material.roughness=1;gr.material.color.setHex(0xa9adb0)}
 const ep=add(BLD,new THREE.Mesh(new THREE.PlaneGeometry(XL,Z1-Z0+1),std(0xffffff,{map:epoxT,roughness:.6})),XC,.005,0);ep.rotation.x=-P/2;if(HAS&&ASSET.conc_n){ep.material.color.setHex(0xaab8ae);ep.material.normalMap=atx('conc_n',12,4);ep.material.normalScale=new THREE.Vector2(.25,.25);ep.material.roughness=.42}
 for(const z of[2.9,4.2]){const l=add(BLD,new THREE.Mesh(new THREE.PlaneGeometry(XL-1,.1),YEL),XC,.01,z);l.rotation.x=-P/2}
 const wall=add(BLD,new THREE.Mesh(new THREE.PlaneGeometry(XL+2,19.5),std(0xffffff,{map:panT,roughness:.7})),XC,9.75,Z0-.6);
 const win=add(BLD,new THREE.Mesh(new THREE.PlaneGeometry(XL+2,1.1),phy(0x9fc2dd,{roughness:.1,metalness:.2})),XC,17.2,Z0-.58);
 const sw=add(BLD,new THREE.Mesh(new THREE.PlaneGeometry(Z1-Z0+1.2,19.5),std(0xffffff,{map:panT,roughness:.7})),X0-.4,9.75,0);sw.rotation.y=P/2;
 for(let f=1;f<4;f++){const y=FLY[f];
  for(const z of[Z0,Z1]){const b=add(BLD,B(XL,BEAM,.3,.15),XC,y-.17,z);b.rotation.y=P/2}
  const kp=add(BLD,new THREE.Mesh(new THREE.BoxGeometry(XL,.12,.012),std(0xffffff,{map:hazT})),XC,y+.06,Z1+.01);
  for(let x=X0;x<=X1+.01;x+=1.75){add(BLD,box(.045,1.1,.045,YEL),x,y+.55,Z1)}for(const hh of[1.1,.55])add(BLD,cyl(.025,.025,XL,YEL,8),XC,y+hh,Z1).rotation.z=P/2;
  for(let x=X0+2;x<X1;x+=4)for(const z of[-2,2]){add(BLD,box(1.2,.06,.22,std(0xdddddd)),x,y-.25,z);add(BLD,box(1.12,.02,.16,LAMP),x,y-.285,z)}}
 for(let x=X0;x<=X1+.01;x+=7){for(const z of[Z0,Z1]){const c=add(BLD,B(FLY[3]+4.2,COL,.26,.26),x,(FLY[3]+4.2)/2,z);c.rotation.x=P/2}}
 for(let x=X0;x<=X1+.01;x+=3.5)add(BLD,B(Z1-Z0+.4,BEAM,.4,.18),x,FLY[3]+4.2,0);
 // scale
 for(let f=0;f<3;f++){const y0=FLY[f],y1=FLY[f+1],dir=f%2?-1:1,za=-3.6*dir,zb=3.0*dir,sx=X0+.9+(f%2?1.25:0);const n=24;
  for(let i=0;i<n;i++){const t=i/n;add(BLD,box(1.0,.04,.26,GRATE),sx,y0+(y1-y0)*t+.02,za+(zb-za)*t)}
  const ang=Math.atan2(y1-y0,Math.abs(zb-za)),L=Math.hypot(y1-y0,zb-za);for(const dx of[-.52,.52]){const s=add(BLD,box(.03,.22,L,BEAM),sx+dx,(y0+y1)/2,(za+zb)/2);s.rotation.x=-dir*ang;const r=add(BLD,cyl(.022,.022,L,YEL,8),sx+dx,(y0+y1)/2+1,(za+zb)/2);r.rotation.x=P/2-dir*ang}}
 // montacarichi
 {const lx=-15.4,lz=5.6;for(const [a,b]of[[-.8,-.8],[.8,-.8],[-.8,.8],[.8,.8]])add(BLD,box(.1,FLY[3]+3,.1,YEL),lx+a,(FLY[3]+3)/2,lz+b);
  for(let f=0;f<4;f++){const m=add(BLD,box(1.6,1.6,.02,GRATE),lx,FLY[f]+.85,lz+.8);m.castShadow=false}add(BLD,box(1.5,.08,1.5,COL),lx,FLY[1]+.04,lz);plate(BLD,'LASTENAUFZUG',lx,FLY[0]+2.1,lz+.84,0,.9)}
 // rack tubazioni sul fondo
 const rackCols=[[0xc5ccd2,.07,'Processo'],[0x2f6fb4,.06,'Acqua purificata'],[0x4f8f5f,.08,'Acqua di raffreddamento'],[0x8d969c,.05,'Azoto'],[0xb03a2e,.04,'Idrogeno'],[0xd0782a,.07,'Fluido termico']];
 for(let f=0;f<4;f++){const y=FLY[f]+3.5;rackCols.forEach(([c,r],i)=>{if(f===0&&i===4)return;const m=std(c,{metalness:c===0xc5ccd2?.9:.2,roughness:.4});const p=add(BLD,cyl(r,r,XL,m,12),XC,y+(i%2)*.14,Z0+.25+i*.2);p.rotation.z=P/2;p.castShadow=false});
  for(let x=X0+1;x<X1;x+=3){add(BLD,box(.06,.06,1.4,BEAM),x,y-.1,Z0+.75);add(BLD,box(.06,.5,.06,BEAM),x,y+.12,Z0+.06)}
  add(BLD,box(XL,.04,.45,GRATE),XC,y+.55,Z0+.4);for(let k=0;k<5;k++)add(BLD,cyl(.015,.015,XL,BLACK,6),XC,y+.6,Z0+.25+k*.07).rotation.z=P/2}
 // sicurezza
 const ext=(x,y,z)=>{(window.EXTM=window.EXTM||[]).push({x,y,z,m:[add(BLD,cyl(.09,.09,.5,RED,16),x,y+.45,z),add(BLD,cyl(.04,.04,.08,BLACK,10),x,y+.74,z)]});add(BLD,box(.22,.3,.012,std(0xffffff,{map:signT('FEUERLÖSCHER','#b32020','#ffffff',256,96,40)})),x,y+1.3,z+.11)};
 for(let f=0;f<4;f++){ext(-14.3,FLY[f],Z1-.3);ext(7.2,FLY[f],Z1-.3)}
 {const x=-10.5,z=Z1-.6;(window.ARTP=window.ARTP||{}).shower=[add(BLD,cyl(.04,.04,2.4,GRNP,10),x,1.2,z),add(BLD,cyl(.18,.12,.12,GRNP,20),x+.2,2.35,z)];ARTP.shower[1].rotation.z=.1;plate(BLD,'NOTDUSCHE',x,2.7,z+.05,0,.5,'#2f8f4f','#ffffff')}
 const ex=(x,y,z)=>{const t=add(BLD,new THREE.Mesh(new THREE.PlaneGeometry(.45,.4),new THREE.MeshStandardMaterial({map:ctex(128,112,(c)=>{c.fillStyle='#f0b400';c.beginPath();c.moveTo(64,6);c.lineTo(122,106);c.lineTo(6,106);c.closePath();c.fill();c.strokeStyle='#111';c.lineWidth=6;c.stroke();c.fillStyle='#111';c.font='700 38px Arial';c.textAlign='center';c.fillText('EX',64,90)}),transparent:true})),x,y,z);return t};
 ex(-10.2,FLY[2]+2.2,Z0-.5);plate(BLD,'WASSERSTOFFZONE',-8,FLY[2]+2.8,Z0-.5,0,1.1,'#b03a2e','#ffffff');ex(4,FLY[1]+2.2,Z0-.5);ex(12,FLY[0]+2.2,Z0-.5);
 // pacco bombole idrogeno
 {const g=G();scene.add(g);g.position.set(15.8,0,-3.2);add(g,box(1.4,.1,1,COL),0,.05,0);for(let i=0;i<4;i++)for(let j=0;j<2;j++){add(g,cyl(.11,.11,1.5,H2C,16),-.5+i*.33,.85,-.22+j*.44);add(g,sph(.11,H2C),-.5+i*.33,1.6,-.22+j*.44)}
  for(const [a,b] of[[-.7,-.5],[.7,-.5],[-.7,.5],[.7,.5]])add(g,box(.05,1.8,.05,YEL),a,.9,b);plate(g,'H₂',0,2.1,.52,0,.6,'#b03a2e','#ffffff');const hp2=[V(15.8,1.9,-3.2),V(15.8,FLY[2]+3.55,-3.2),V(15.8,FLY[2]+3.55,Z0+1.05)];tubeM(scene,hp2,.03,H2C)}
 /* ===== APPARECCHI ===== */
 function reactorM(v){const g=G();scene.add(g);g.position.set(v.x,0,v.z||0);const x=v.x,z=v.z||0,b=FLY[v.fl],R=v.R,H=v.H,h=R*.36,gl=v.gl,k=R/.8;const C=m=>clipMat(m,x,z);
  const yt=b+.85,yb=yt-H;const headY=r=>yt+h*Math.sqrt(Math.max(0,1-r*r/(R*R)));
  add(g,lathe(vp(R,yb,yt,h,h),C(gl?ENAMEL:SS)));add(g,lathe(hp(R+.006,yt,h+.004),C(gl?PAINT:SS)));
  const jp=[];for(let i=0;i<=10;i++){const t=P/3-i/10*P/3;jp.push([(R+.06)*Math.cos(t),yb-(h+.04)*Math.sin(t)])}jp.unshift([R*Math.cos(P/3),yb-h*Math.sin(P/3)]);jp.push([R+.06,yt-.1],[R,yt-.1]);add(g,lathe(jp,C(gl?PAINT:SSM)));
  const cp=[];for(let i=0;i<=10;i++){const t=P/4-i/10*P/4;cp.push([(R+.15)*Math.cos(t),yb-(h+.1)*Math.sin(t)])}cp.unshift([(R+.06)*Math.cos(P/4),yb-(h+.04)*Math.sin(P/4)]);cp.push([R+.15,yt-.18],[R+.06,yt-.18]);
  const clad=C(CLAD);add(g,lathe(cp,clad));for(let y=yb+.2;y<yt-.2;y+=.42)add(g,tor(R+.152,.005,clad),0,y,0).rotation.x=P/2;
  for(let q=0;q<4;q++){const a=P/4+q*P/2,lx=Math.cos(a)*(R+.27),lz=Math.sin(a)*(R+.27);const l=add(g,box(.22*k,.24,.3*k,gl?PAINT:SSM),lx,b+.2,lz);l.rotation.y=-a;add(g,cyl(.06*k,.06*k,.08,GEAR,16),lx,b+.04,lz)}
  // contenuto
  const lg=G();lg.position.y=yb-h+.01;g.add(lg);const lm=new THREE.MeshStandardMaterial({color:0xbfd8ee,transparent:true,opacity:.5,roughness:.15,metalness:0,depthWrite:false,side:THREE.DoubleSide});
  const pts=vp(R-.015,h,h+H-.04,h-.01,0).slice(0,14);pts.push([.001,h+H-.04]);const lq=add(lg,lathe(pts,lm));lq.castShadow=false;
  // valvola di fondo
  const by=yb-h;flg(g,.11*k,0,by-.02,0,gl?PAINT:SS,8);add(g,cyl(.09*k,.11*k,.16,SS),0,by-.12,0);add(g,cyl(.07*k,.07*k,.32*k,ACT,20),.24*k,by-.12,0).rotation.z=P/2;const ind=add(g,cyl(.045,.045,.05,std(0xc4372b,{emissive:0x400000}),12),.42*k,by-.12,0);ind.rotation.z=P/2;
  add(g,cyl(.045,.045,.22,SS),0,by-.31,0);
  // ugelli
  const noz=(r,a,nr,len)=>{const nx=Math.cos(a)*r,nz=Math.sin(a)*r,y0=headY(r);add(g,cyl(nr,nr,len,gl?PAINT:SS,20),nx,y0+len/2-.02,nz);flg(g,nr*1.6,nx,y0+len,nz,SS,nr>.06?8:4);return V(x+nx,y0+len+.02,z+nz)};
  const mh=noz(.55*R,P*1.12,.2*k,.18);add(g,cyl(.32*k,.32*k,.05,gl?PAINT:SS,28),mh.x-x,mh.y+.02,mh.z-z);for(let q=0;q<10;q++){const a=q/10*P*2;add(g,box(.03,.08,.05,SSM),mh.x-x+Math.cos(a)*.34*k,mh.y,mh.z-z+Math.sin(a)*.34*k).rotation.y=-a}
  const sg=noz(.68*R,P*1.62,.06,.12);add(g,cyl(.07,.07,.02,GLASS,20),sg.x-x,sg.y+.01,sg.z-z);const lt=noz(.68*R,P*1.8,.05,.1);add(g,cyl(.06,.06,.13,BLACK,20),lt.x-x,lt.y+.07,lt.z-z);add(g,cyl(.05,.05,.01,LAMP,20),lt.x-x,lt.y+.14,lt.z-z);
  const vap=noz(.6*R,P*.85,.09*k,.22);tubeM(scene,[vap,V(vap.x,b+3.3,vap.z),V(vap.x,b+3.3,Z0+.45)],.08*k,SS);
  const ps=noz(.62*R,P*.55,.07*k,.12);add(g,cyl(.12*k,.12*k,.05,YEL,20),ps.x-x,ps.y+.03,ps.z-z);tubeM(scene,[V(ps.x,ps.y+.06,ps.z),V(ps.x,b+3.9,ps.z),V(ps.x,b+3.9,Z0+.3)],.07*k,SS);
  const dos=noz(.5*R,P*.2,.045,.12);add(g,cyl(.022,.022,H+h*.5,gl?ENAMEL:SS,10),dos.x-x,(yt+yb)/2+.1,dos.z-z);
  const bf=noz(.72*R,P*.33,.06,.12);add(g,cyl(.04*k,.04*k,H+.1,gl?ENAMEL:SS,14),bf.x-x,(yt+yb)/2-.05,bf.z-z);add(g,box(.04,.5*k,.16*k,gl?ENAMEL:SS),bf.x-x,yb+.1,bf.z-z-.08);add(g,cyl(.05,.05,.08,BLUEW,14),bf.x-x,bf.y+.06,bf.z-z);
  const n2=noz(.72*R,P*1.38,.035,.12);tubeM(scene,[n2,V(n2.x,b+3.55,n2.z),V(n2.x,b+3.55,Z0+.85)],.025,N2C);add(g,valve(.035,false),n2.x-x,n2.y+.35,n2.z-z);{const ng=add(g,gauge(.055),n2.x-x+.07,n2.y+.62,n2.z-z);const nd=plane(dialTex('bar',0,6,1.5,4,'N₂'),.094,.094,0,0,0,0);ng.add(nd);nd.position.set(0,0,.0195);(window.ARTP=window.ARTP||{}).n2g=ARTP.n2g||{};ARTP.n2g[v.id]={g:ng,fl:v.fl}}
  const pt=noz(.38*R,P*1.55,.035,.1);const pg=add(g,gauge(.06),pt.x-x,pt.y+.12,pt.z-z);pg.rotation.y=-P*.25;
  const chg=noz(.45*R,P*.05,.06*k,.15),sol=noz(.42*R,P*1.35,.09*k,.14),wat=noz(.42*R,P*.68,.045,.12);
  // azionamento
  const dy=headY(0);add(g,cyl(.12*k,.12*k,.14,gl?PAINT:SS),0,dy+.05,0);flg(g,.18*k,0,dy+.12,0,SS,8);add(g,cyl(.13*k,.13*k,.22,clipMat(SS,x,z)),0,dy+.25,0);
  for(let q=0;q<4;q++){const a=P/4+q*P/2;add(g,box(.035,.4*k,.035,GEAR),Math.cos(a)*.16*k,dy+.37+.2*k,Math.sin(a)*.16*k)}add(g,cyl(.2*k,.2*k,.04,GEAR),0,dy+.37,0);add(g,cyl(.2*k,.2*k,.04,GEAR),0,dy+.37+.4*k,0);
  const drvP=[add(g,gearbox(.5*k,.33*k,.4*k),0,dy+.57+.4*k,0),add(g,motor(.46*k,.16*k),0,dy+.74+.4*k,0)];
  const tx=-.45*k,tz=-.32*k;add(g,cyl(.08*k,.08*k,.38*k,SS),tx,dy+.6,tz);add(g,sph(.08*k,SS),tx,dy+.6+.19*k,tz);add(g,sph(.08*k,SS),tx,dy+.6-.19*k,tz);add(g,gauge(.04),tx,dy+.6+.35*k,tz);
  /* V3 lesson detail: thermosiphon level glass with a red MIN mark (40 %) and a readable barrier-pressure dial; the liquid follows E[id].sealL (worldPost hook below) */
  {const lx=tx+.115*k,lh=.34*k,ly0=dy+.6-lh/2;add(g,cyl(.022,.022,.03,SS,12),lx,ly0-.015,tz);add(g,cyl(.022,.022,.03,SS,12),lx,ly0+lh+.015,tz);
   const tube=add(g,cyl(.016,.016,lh,sealMat('glass'),12),lx,ly0+lh/2,tz);tube.castShadow=false;const liq=add(g,cyl(.012,.012,1,sealMat('liq'),10),lx,ly0,tz);liq.castShadow=false;
   add(g,cyl(.019,.019,.008,sealMat('min'),12),lx,ly0+lh*.4,tz);const pl=plane(lgTex(),.07,.09,lx+.05,ly0+lh*.55,tz+.02,0);g.add(pl);pl.position.set(lx+.055,ly0+lh*.5,tz+.012);
   tubeM(g,[V(tx+.07,dy+.6-.15*k,tz),V(lx,ly0-.02,tz)],.006,SS,false);tubeM(g,[V(tx+.07,dy+.6+.15*k,tz),V(lx,ly0+lh+.02,tz)],.006,SS,false);
   const dl=plane(dialTex('bar',0,10,3,8,'Sperrdruck'),.068,.068,0,0,0,0);g.add(dl);dl.position.set(tx,dy+.6+.35*k,tz+.022);
   (window.ARTP=window.ARTP||{}).seal=ARTP.seal||{};ARTP.seal[v.id]={liq,y0:ly0,h:lh}}
  tubeM(g,[V(tx+.06,dy+.5,tz+.04),V(-.12,dy+.22,-.05)],.01,SS,false);tubeM(g,[V(tx+.06,dy+.72,tz+.04),V(-.12,dy+.3,-.05)],.01,SS,false);
  if(v.hydro){add(g,box(.12,.18,.08,std(0xf0b400)),.9*R,yt+.25,.5*R);add(g,box(.12,.18,.08,std(0xf0b400)),-.9*R,yt+.25,-.5*R)}
  // interni
  const rot=G();g.add(rot);add(rot,cyl(.04*k,.04*k,dy+.37-(by+.2),gl?ENAMEL:SS,12),0,(dy+.37+by+.2)/2,0);
  if(gl){add(rot,cyl(.08*k,.1*k,.11,ENAMEL,20),0,by+.2,0);for(let q=0;q<3;q++){const bl=add(rot,blade(.07*k,.58*R,.9,.035,.11,ENAMEL),0,by+.2,0);bl.rotation.y=q*P*2/3}}
  else{add(rot,cyl(.07*k,.07*k,.1,SS,20),0,by+.3,0);for(let q=0;q<4;q++){const qg=G();qg.rotation.y=q*P/2;rot.add(qg);add(qg,box(.42*R/.8,.02,.12*k,SS),.3*R,by+.3,0).rotation.x=P/4}if(v.hydro){add(rot,cyl(.06,.06,.08,SS,20),0,by+.75,0);for(let q=0;q<6;q++){const qg=G();qg.rotation.y=q*P/3;rot.add(qg);add(qg,box(.12,.1,.01,SS),.12,by+.75,0)}}}
  // pannello locale
  const pz=-(R+.75),pn=add(scene,box(.42,.62,.2,std(0xd8dde1)),x+.9*R,b+1.05,z+pz);add(scene,box(.3,.2,.01,std(0x0d2a3a,{emissive:0x1d6fa0,emissiveIntensity:.5})),x+.9*R,b+1.18,z+pz+.105);add(scene,box(.04,.9,.04,COL),x+.9*R,b+.45,z+pz);
  for(let q=0;q<3;q++)add(scene,cyl(.018,.018,.02,[std(0x1f8a4c,{emissive:0x0a4020}),std(0xc4372b,{emissive:0x400000}),std(0xf0b400)][q],10),x+.9*R-.1+q*.1,b+.93,z+pz+.11).rotation.x=P/2;
  plate(scene,v.id,x+.9*R,b+1.5,z+pz+.01,0,.42);
  // tubi della camicia
  tubeM(scene,[V(x-(R+.06)*.7,yb-.1,z-(R+.06)*.7),V(x-(R+.6),yb-.1,z-(R+.6)*.7),V(x-(R+.6),b+3.45,z-(R+.6)*.7),V(x-(R+.6),b+3.45,Z0+1.05)],.045,GRNP);
  tubeM(scene,[V(x-(R+.06)*.7,yt-.25,z+(R+.06)*.7),V(x-(R+.8),yt-.25,z+(R+.06)*.7),V(x-(R+.8),b+3.65,z+(R+.06)*.7),V(x-(R+.8),b+3.65,Z0+1.25)],.045,std(0xd0782a));
  VIS[v.id]={drvP,g,lq,lm,lg,rot,ind,top:dy+.9+.9*k,x,z,bot:V(x,by-.42,z),chg,sol,wat,dos,hl:yt+h,R,yb,yt,h,H};}
 Object.values(E).filter(v=>v.type==='reac').forEach(reactorM);
 // filtri F0 / F1
 for(const id of['F0','F1']){const v=E[id],x=v.x,b=FLY[1],g=G();scene.add(g);g.position.set(x,0,0);const C=m=>clipMat(m,x,0),R=.32,yb=b+.75,yt=b+1.75;
  add(g,lathe(vp(R,yb,yt,.14,.14),C(SS)));add(g,cyl(R+.05,R+.05,.75,C(SSM)),0,(yb+yt)/2,0);flg(g,R+.08,0,yt+.02,0,SS,12);
  for(let q=0;q<3;q++){const a=q*P*2/3;add(g,cyl(.04,.04,.75,COL,10),Math.cos(a)*(R+.08),b+.37,Math.sin(a)*(R+.08))}
  for(let q=0;q<7;q++){const a=q/7*P*2;add(g,cyl(.035,.035,.9,id==='F0'?std(0x9aa3aa,{roughness:.8}):WHITE,12),q?Math.cos(a)*.17:0,(yb+yt)/2+.05,q?Math.sin(a)*.17:0)}
  add(g,cyl(.05,.05,.25,SS),0,yt+.25,0);add(g,cyl(.04,.04,.18,SS),0,yb-.22,0);const gg=add(g,gauge(.05),.2,yt+.35,.1);
  const lamp=add(g,sph(.06,std(0xe08a00,{emissive:0x804000})),R+.1,yt-.1,.15);plate(g,id,0,b+.45,R+.12,0,.38);
  VIS[id]={g,lamp,top:yt+.9,x,z:0,in:V(x,yt+.38),out:V(x,yb-.32)}}
 // centrifuga Z1
 {const v=E.Z1,x=v.x,b=FLY[1],g=G();scene.add(g);g.position.set(x,b,0);const C=m=>clipMat(m,x,0);
  add(g,box(2.1,.18,1.7,COL),0,.09,0);for(const a of[-.8,.8])for(const c of[-.6,.6])add(g,cyl(.08,.08,.14,RUB,14),a,.25,c);add(g,box(2.0,.12,1.6,COL),0,.38,0);
  const hy0=.9,hy1=1.65;add(g,lathe([[.15,.45],[.72,hy0-.05],[.78,hy0],[.78,hy1]],C(SSM)));add(g,lathe([[.001,hy1+.18],[.6,hy1+.15],[.8,hy1+.02],[.8,hy1-.02]],C(SS)));add(g,tor(.8,.03,SS),0,hy1,0).rotation.x=P/2;
  add(g,cyl(.04,.04,.25,SSM,10),-.82,hy1+.05,0).rotation.x=P/2;add(g,box(.08,.12,.08,YEL),.78,hy1+.06,.2);
  const bk=G();bk.position.y=1.25;g.add(bk);const pc=document.createElement('canvas');pc.width=pc.height=64;const px=pc.getContext('2d');px.fillStyle='#fff';px.fillRect(0,0,64,64);px.fillStyle='#000';for(let i=0;i<4;i++)for(let j=0;j<4;j++){px.beginPath();px.arc(8+i*16+(j%2)*8,8+j*16,4.5,0,7);px.fill()}
  const pt=new THREE.CanvasTexture(pc);pt.wrapS=pt.wrapT=THREE.RepeatWrapping;pt.repeat.set(26,6);
  add(bk,cyl(.62,.62,.62,C(std(0xc8ced4,{metalness:.9,roughness:.3,alphaMap:pt,alphaTest:.5,side:THREE.DoubleSide})),56,true));add(bk,cyl(.62,.62,.03,SS),0,-.31,0);add(bk,tor(.62,.02,SS),0,.31,0).rotation.x=P/2;
  const clm=CLOTH.clone();clm.side=THREE.DoubleSide;const cl=add(bk,cyl(.61,.61,.6,C(clm),56,true));const ck=add(bk,cyl(.6,.6,.56,C(std(0xeee5cf,{roughness:.95,side:THREE.DoubleSide})),56,true));
  const sl=add(bk,cyl(.5,.5,.3,new THREE.MeshStandardMaterial({color:0xe8e2d0,transparent:true,opacity:.75})),0,-.12,0);add(bk,cyl(.18,.24,.1,SS,20),0,-.36,0);
  add(g,cyl(.14,.18,.5,GEAR,20),0,.62,0);add(g,motor(.5,.17),.85,.44,-.25);add(g,box(.32,.22,.9,YEL),.45,.7,-.25);
  const pk=G();pk.position.set(-.35,1.25,-.2);g.add(pk);add(pk,cyl(.04,.04,.7,SS,12),0,.05,0);add(pk,box(.32,.5,.03,SSM),.17,-.02,0);add(g,cyl(.07,.07,.4,ACT,14),-.35,hy1+.35,-.2);
  add(g,box(.22,.3,.16,WHITE),.85,hy1-.2,.3);add(g,cyl(.2,.25,.4,SSM,20,true),0,.25,0);plate(g,'Z1',0,.45,.82,0,.38);
  VIS.Z1={g,bk,ck,sl,pk,top:b+2.4,x,z:0,in:V(x+.2,b+hy1+.3),fo:V(x+.75,b+.6,.3)}}
 // Nutsche N1
 {const v=E.N1,x=v.x,b=FLY[1],g=G();scene.add(g);g.position.set(x,b,0);const C=m=>clipMat(m,x,0);const Rn=.8,y0=.95,y1=1.95,ht=.28;
  add(g,lathe([[.001,y0-.12],[Rn,y0-.12],[Rn,y1],...hp(Rn,y1,ht).slice(1)],C(SS)));add(g,lathe([[.001,y0-.2],[Rn+.06,y0-.2],[Rn+.06,y1-.1],[Rn,y1-.1]],C(SSM)));add(g,lathe([[Rn+.06,y0-.05],[Rn+.14,y0-.05],[Rn+.14,y1-.18],[Rn+.06,y1-.18]],C(CLAD)));
  for(let q=0;q<4;q++){const a=P/4+q*P/2;add(g,box(.12,y0+.3,.12,COL),Math.cos(a)*(Rn+.3),(y0+.3)/2,Math.sin(a)*(Rn+.3));add(g,box(.32,.1,.24,SSM),Math.cos(a)*(Rn+.22),y0+.3,Math.sin(a)*(Rn+.22)).rotation.y=-a}
  add(g,cyl(Rn-.005,Rn-.005,.04,SSM),0,y0,0);add(g,cyl(Rn-.008,Rn-.008,.012,CLOTH),0,y0+.026,0);
  const ck=add(g,cyl(Rn-.01,Rn-.01,1,CAKE),0,y0+.03,0);ck.geometry.translate(0,.5,0);const lqm=new THREE.MeshStandardMaterial({color:0xbfd8ee,transparent:true,opacity:.5,depthWrite:false});const lq=add(g,cyl(Rn-.012,Rn-.012,1,lqm),0,y0+.03,0);lq.geometry.translate(0,.5,0);lq.castShadow=false;
  const ag=G();g.add(ag);add(ag,cyl(.06,.06,1.9,SS,14),0,.95,0);for(const s of[0,P]){const arm=G();arm.rotation.y=s;ag.add(arm);add(arm,box(.75,.06,.1,SS),.38,0,0);for(let q=0;q<3;q++)add(arm,box(.14,.1,.04,SS),.25+q*.2,-.05,0).rotation.y=.6}
  const hy=y1+ht;flg(g,.22,0,hy+.02,0,SS,10);add(g,cyl(.16,.16,.4,C(SS)),0,hy+.22,0);for(const s of[-1,1])add(g,cyl(.05,.05,1.1,SS,14),s*.34,hy+.55,0);add(g,box(.9,.12,.25,GEAR),0,hy+1.1,0);
  add(g,cyl(.09,.09,.75,YEL,14),0,hy+.8,0);add(g,gearbox(.45,.32,.36),0,hy+1.35,0);const mo=add(g,motor(.42,.15),.32,hy+1.2,0);mo.rotation.z=-P/2;
  const vv=[.55*Math.cos(P*.75),.55*Math.sin(P*.75)];add(g,cyl(.16,.16,.45,SSM),vv[0],hy+.2,vv[1]);add(g,sph(.16,SSM),vv[0],hy+.42,vv[1]).scale.y=.5;
  const da=P*.15,dx=Math.cos(da)*(Rn+.2),dz=Math.sin(da)*(Rn+.2);const door=add(g,box(.34,.26,.28,SS),dx,y0+.14,dz);door.rotation.y=-da;const dact=add(g,cyl(.06,.06,.5,ACT,14),Math.cos(da)*(Rn+.55),y0+.14,Math.sin(da)*(Rn+.55));dact.rotation.z=P/2;dact.rotation.y=-da;
  flg(g,.08,0,y0-.24,0,SS,6);add(g,valve(.06),0,y0-.38,0);plate(g,'N1',0,.6,Rn+.32,0,.38);
  VIS.N1={g,ck,lq,lqm,ag,door,dx,top:b+hy+1.8,x,z:0,y0,in:V(x+.35,b+y1+ht+.1,.2),fo:V(x,b+y0-.45),dout:V(x+Math.cos(da)*(Rn+.3),b+y0,Math.sin(da)*(Rn+.3))}}
 // essiccatore conico T1 + skid vuoto
 {const v=E.T1,x=v.x,b=FLY[0],g=G();scene.add(g);g.position.set(x,b,0);const C=m=>clipMat(m,x,0);const yB=.75,yT=2.55,Rt=.95;
  add(g,lathe([[.13,yB],[Rt,yT-.1],[Rt,yT+.05],[.001,yT+.12]],C(SS)));add(g,lathe([[.25,yB+.2],[.32,yB+.2],[Rt+.07,yT-.15],[Rt,yT-.15]],C(SSM)));add(g,lathe([[.36,yB+.35],[.44,yB+.35],[Rt+.16,yT-.25],[Rt+.07,yT-.25]],C(CLAD)));
  add(g,tor(Rt+.2,.06,COL),0,yT-.3,0).rotation.x=P/2;for(let q=0;q<4;q++){const a=P/4+q*P/2;add(g,box(.12,yT-.3,.12,COL),Math.cos(a)*(Rt+.2),(yT-.3)/2,Math.sin(a)*(Rt+.2))}
  const pm=new THREE.MeshStandardMaterial({color:0xeee5cf,roughness:.95});const pr=add(g,lathe([[.12,0],[Rt-.03,1],[.001,1]],pm),0,yB,0);
  add(g,valve(.1),0,yB-.12,0).rotation.z=P/2;
  const orb=G();orb.position.y=yB;g.add(orb);const ax=G();orb.add(ax);const L=yT-yB-.1,tilt=Math.atan((Rt-.15)/L);ax.position.set((Rt+.15)/2-.1,L/2+.05,0);ax.rotation.z=-tilt;const sc=G();ax.add(sc);add(sc,cyl(.035,.035,L*1.02,SS,10));sc.add(helicoid(.035,.13,L*.95,.16,SS));
  add(g,gearbox(.7,.4,.6),0,yT+.4,0);const mo=add(g,motor(.45,.15),.25,yT+.55,0);mo.rotation.z=-P/2;
  add(g,cyl(.18,.18,.45,SSM),-.55,yT+.35,-.2);add(g,sph(.18,SSM),-.55,yT+.58,-.2).scale.y=.5;tubeM(scene,[V(x-.55,b+yT+.66,-.2),V(x-.55,b+yT+1.0,-.2),V(x-2.6,b+yT+1.0,-.2),V(x-2.6,b+1.9,-2.2)],.06,SS);
  plate(g,'T1',0,.5,Rt+.25,0,.38);
  const sk=G();scene.add(sk);sk.position.set(x-3,b,-2.4);add(sk,box(1.8,.12,.8,COL),0,.06,0);add(sk,box(.95,.34,.42,std(0x3b5b7a,{metalness:.3})),.15,.4,0);const pmo=add(sk,motor(.5,.15),-.45,.4,0);pmo.rotation.z=P/2;
  add(sk,cyl(.14,.14,.8,SSM),.75,.5,-.1);add(sk,cyl(.2,.2,1.1,SSM),.4,1.2,.0);plate(sk,'VP1',0,.62,.42,0,.36);
  VIS.T1={g,pr,pm,orb,sc,top:b+yT+1.3,x,z:0,in:V(x+.3,b+yT+.15,.3),out:V(x,b+yB-.25)}}
 // D1
 {const v=E.D1,x=v.x,z=v.z,b=FLY[3],g=G();scene.add(g);g.position.set(x,b,z);const C=m=>clipMat(m,x,z);add(g,lathe(vp(.34,.9,1.4,.12,.12),C(SS)));
  for(let q=0;q<3;q++){const a=q*P*2/3;add(g,cyl(.035,.035,.8,COL,8),Math.cos(a)*.36,.4,Math.sin(a)*.36);add(g,cyl(.05,.05,.06,GEAR,12),Math.cos(a)*.36,.82,Math.sin(a)*.36)}
  const lm=new THREE.MeshStandardMaterial({color:0xf3f0e0,transparent:true,opacity:.7,depthWrite:false});const lq=add(g,cyl(.32,.32,.6,lm),0,.8,0);lq.geometry.translate(0,.3,0);add(g,valve(.04),0,.62,0);plate(g,'D1',0,.3,.4,0,.32);
  VIS.D1={g,lq,top:b+2,x,z,out:V(x,b+.55,z)}}
 // ML1
 {const v=E.ML1,x=v.x,z=v.z,b=FLY[0],g=G();scene.add(g);g.position.set(x,b,z);const C=m=>clipMat(m,x,z);add(g,lathe(vp(.75,.6,1.9,.2,.2),C(SS)));for(let q=0;q<4;q++){const a=P/4+q*P/2;add(g,cyl(.05,.05,.5,COL,8),Math.cos(a)*.7,.25,Math.sin(a)*.7)}
  const lm=new THREE.MeshStandardMaterial({color:0xd8c79a,transparent:true,opacity:.6,depthWrite:false});const lq=add(g,cyl(.73,.73,1,lm),0,.45,0);lq.geometry.translate(0,.5,0);plate(g,'ML1',0,1.2,.78,0,.4);VIS.ML1={g,lq,top:b+2.6,x,z,in:V(x,b+2.12,z)}}
 // WB1
 {const v=E.WB1,x=v.x,z=v.z,b=FLY[0],g=G();scene.add(g);g.position.set(x,b,z);const pw=std(0xe8ecef,{roughness:.6});add(g,box(2.8,2.6,.08,pw),0,1.3,-1.25);add(g,box(.08,2.6,2.5,pw),-1.4,1.3,0);add(g,box(.08,2.6,2.5,pw),1.4,1.3,0);add(g,box(2.88,.12,2.6,pw),0,2.66,0);
  for(let q=0;q<3;q++)add(g,box(.7,.5,.02,std(0xc9d0d6,{roughness:.9})),-.9+q*.9,1.6,-1.2);add(g,box(2.6,.06,2.4,std(0xf5f7f8,{emissive:0xffffff,emissiveIntensity:.25})),0,2.57,0);
  for(let q=0;q<10;q++){const s=add(g,box(.26,2.3,.005,new THREE.MeshPhysicalMaterial({color:0xe8f3ff,transparent:true,opacity:.18,depthWrite:false})),-1.17+q*.26,1.3,1.25);s.castShadow=false}
  add(g,box(.8,.08,.8,SS),0,.08,-.2);add(g,box(.5,.35,.05,std(0x1c2024)),0,.95,-1.15);add(g,box(.42,.2,.01,std(0x0d2a3a,{emissive:0x1d6fa0,emissiveIntensity:.5})),0,1.0,-1.12);
  const bins={};MATS.filter(m=>m.k!=='Ac2O').forEach((m,i)=>{const c=add(g,cyl(.17,.17,.4,std(0x2d6fb4,{roughness:.5}),20),-1+i*.5,.2,.7);c.visible=false;bins[m.k]=c});plate(g,'WB1 · EINWAAGE',0,2.4,1.27,0,.9);
  VIS.WB1={g,bins,top:b+3.3,x,z}}
 // S1 + fusti
 {const v=E.S1,x=v.x,b=FLY[0],g=G();scene.add(g);g.position.set(x,b,0);add(g,cyl(.45,.38,.4,SS,28),0,1.15,0);add(g,cyl(.46,.46,.05,SSM,28),0,1.38,0);for(let q=0;q<4;q++)add(g,box(.06,.95,.06,COL),q%2?.35:-.35,.48,q<2?.35:-.35);
  add(g,cyl(.12,.16,.35,SS),0,.8,0);add(g,box(1.25,.12,1.25,std(0x9c7b52,{roughness:.9})),-1.4,.06,.9);const drums=[];for(let q=0;q<4;q++){const d=add(g,cyl(.27,.27,.85,std(0x2d6fb4,{roughness:.5}),24),-1.68+(q%2)*.56,.55,.62+Math.floor(q/2)*.56);d.visible=false;drums.push(d)}
  plate(g,'S1',0,.4,.45,0,.32);VIS.S1={g,drums,top:b+2.1,x,z:0,in:V(x,b+1.45)}}
 // stazioni di carico con IBC
 for(const [id,rid] of[['CS1','HY1'],['CS2','R2']]){const r=VIS[rid],b=FLY[3],g=G();scene.add(g);g.position.set(r.sol.x,b,r.sol.z);add(g,cyl(.38,.08,.55,SS),0,.6,0);add(g,cyl(.1,.1,.18,ACT),0,.25,0);add(g,box(1.0,.06,1.0,COL),0,.92,0);
  for(const [a,c]of[[-.45,-.45],[.45,-.45],[-.45,.45],[.45,.45]])add(g,box(.05,.9,.05,COL),a,.45,c);const ibc=G();ibc.position.y=.95;g.add(ibc);add(ibc,box(.95,.85,.95,std(0xf2f4f5,{roughness:.6,transparent:true,opacity:.85})),0,.5,0);
  for(let q=0;q<5;q++){add(ibc,box(.98,.025,.025,COL),0,.1+q*.2,.49);add(ibc,box(.98,.025,.025,COL),0,.1+q*.2,-.49)}plate(g,id,0,.5,.52,0,.32);VIS[id]={g,top:b+2.2,x:r.sol.x,z:r.sol.z,out:V(r.sol.x,b+.3,r.sol.z)}}
 /* ===== TUBAZIONI DI PROCESSO ===== */
 const steel=std(0xc5ccd2,{metalness:.9,roughness:.32}),vi=VIS;
 const paths={HY1a:[vi.HY1.bot,V(vi.HY1.x,FLY[1]+2.7),V(vi.F0.x,FLY[1]+2.7),vi.F0.in],HY1b:[vi.F0.out,V(vi.F0.x,FLY[1]+.45),V(-3.9,FLY[1]+.45),V(-3.9,FLY[2]+3.0),V(vi.R1.chg.x,FLY[2]+3.0),vi.R1.chg],
  R1:[vi.R1.bot,V(vi.R1.x,vi.Z1.in.y+.4),V(vi.Z1.in.x,vi.Z1.in.y+.4),vi.Z1.in],Z1f:[vi.Z1.fo,V(vi.Z1.fo.x+.4,vi.Z1.fo.y,.3),V(vi.Z1.fo.x+.4,FLY[0]+2.4,.3),V(vi.Z1.fo.x+.4,FLY[0]+2.4,vi.ML1.z),V(vi.ML1.x,FLY[0]+2.4,vi.ML1.z),vi.ML1.in],
  R2a:[vi.R2.bot,V(vi.R2.x,FLY[1]+2.7),V(vi.F1.x,FLY[1]+2.7),vi.F1.in],R2b:[vi.F1.out,V(vi.F1.x,FLY[1]+.45),V(9.6,FLY[1]+.45),V(9.6,FLY[2]+3.0),V(vi.R3.chg.x,FLY[2]+3.0),vi.R3.chg],
  R3:[vi.R3.bot,V(vi.R3.x,FLY[1]+3.4),V(vi.N1.in.x,FLY[1]+3.4),vi.N1.in],N1f:[vi.N1.fo,V(vi.N1.x,FLY[0]+2.8),V(vi.N1.x,FLY[0]+2.8,2.9),V(vi.ML1.x+.3,FLY[0]+2.8,2.9),V(vi.ML1.x+.3,FLY[0]+2.8,vi.ML1.z),V(vi.ML1.x+.3,vi.ML1.in.y,vi.ML1.z)],
  N1d:[vi.N1.dout,V(vi.N1.dout.x+.35,vi.N1.dout.y,vi.N1.dout.z),V(vi.N1.dout.x+.35,vi.T1.in.y+.5,vi.N1.dout.z),V(vi.T1.in.x,vi.T1.in.y+.5,vi.T1.in.z),vi.T1.in],
  T1:[vi.T1.out,V(vi.T1.x,FLY[0]+.3),V(vi.S1.x,FLY[0]+.3),V(vi.S1.x,vi.S1.in.y)],D1:[vi.D1.out,V(vi.D1.x,FLY[2]+3.6,vi.D1.z),V(vi.R1.dos.x,FLY[2]+3.6,vi.D1.z),V(vi.R1.dos.x,FLY[2]+3.6,vi.R1.dos.z),vi.R1.dos],
  CS1:[vi.CS1.out,vi.HY1.sol],CS2:[vi.CS2.out,vi.R2.sol],wHY1:[V(vi.HY1.wat.x,FLY[2]+3.64,Z0+.45),V(vi.HY1.wat.x,FLY[2]+3.64,vi.HY1.wat.z),vi.HY1.wat],wR2:[V(vi.R2.wat.x,FLY[2]+3.64,Z0+.45),V(vi.R2.wat.x,FLY[2]+3.64,vi.R2.wat.z),vi.R2.wat]};
 const pmat={D1:std(0xcfd6dc,{metalness:.8,roughness:.3}),wHY1:BLUEW,wR2:BLUEW,CS1:SSM,CS2:SSM};
 for(const k in paths){const pts=paths[k],r=k.startsWith('CS')?.09:k[0]==='w'?.04:.055;tubeM(scene,pts,r,pmat[k]||steel);
  const L=[];for(let i=1;i<pts.length;i++)L.push(pts[i].distanceTo(pts[i-1]));const SL=L.reduce((a,b)=>a+b,0);const dm=new THREE.MeshBasicMaterial({color:k[0]==='w'?0x63b3ff:k==='D1'?0x7cf09a:0xffc23a,transparent:true,opacity:.9});
  const dots=[];for(let i=0;i<Math.max(6,Math.round(SL*3));i++){const d=new THREE.Mesh(new THREE.SphereGeometry(r*1.35,8,6),dm);d.visible=false;scene.add(d);dots.push(d)}FLOWS[k]={pts,L,SL,dots}}
 for(const [id,pts] of[['HY1',paths.HY1a],['R1',paths.R1],['R2',paths.R2a],['R3',paths.R3],['T1',paths.T1]]){const a=pts[0],b2=pts[1];const vg=valve(.08);vg.position.lerpVectors(a,b2,.5);if(Math.abs(a.y-b2.y)>.1)vg.rotation.z=P/2;scene.add(vg);vg.traverse(o=>{if(o.isMesh){o.castShadow=true}});VALV[id]=vg.userData.ind}
 /* ===== PIANI GRIGLIATI CON APERTURE ===== */
 const grB=ctex(64,64,(x,w,h)=>{x.fillStyle='#000';x.fillRect(0,0,w,h);x.fillStyle='#fff';for(let i=0;i<w;i+=8)x.fillRect(i,0,3,h);for(let j=0;j<h;j+=32)x.fillRect(0,j,w,3)});
 const GR2=std(0x7c858c,{metalness:.6,roughness:.5,alphaMap:grB,alphaTest:.5,side:THREE.DoubleSide});
 if(HAS&&ASSET.walk_c){GR2.map=atx('walk_c',.5,.5,1);GR2.alphaMap=atx('walk_o',.5,.5);GR2.normalMap=atx('walk_n',.5,.5);GR2.color.setHex(0xffffff);GR2.metalness=.8}
 const HOLES={1:[],2:[],3:[]};const hc=(f,x,z,r)=>HOLES[f].push({x,z,r});
 Object.values(E).filter(v=>v.type==='reac').forEach(v=>{hc(2,v.x,v.z||0,v.R+.2);const R=v.R;hc(2,v.x-(R+.6),(v.z||0)-(R+.6)*.7,.09);hc(2,v.x-(R+.8),(v.z||0)+(R+.06)*.7,.09)});
 hc(2,-3.9,0,.12);hc(2,9.6,0,.12);hc(1,vi.Z1.fo.x+.4,.3,.12);hc(1,vi.N1.x,0,.12);hc(1,vi.N1.dout.x+.35,vi.N1.dout.z,.16);hc(1,15.8,-3.2,.1);hc(2,15.8,-3.2,.1);
 hc(3,vi.D1.x,vi.D1.z,.1);hc(3,vi.HY1.sol.x,vi.HY1.sol.z,.2);hc(3,vi.R2.sol.x,vi.R2.sol.z,.2);
 for(let f=1;f<4;f++){const y=FLY[f],dir=(f-1)%2?-1:1,za=-3.6*dir,zb=3.0*dir,sx=X0+.9+((f-1)%2?1.25:0);const st={x0:sx-.62,x1:sx+.62,z0:Math.min(za,zb),z1:Math.max(za,zb)};
  const sh=new THREE.Shape();sh.moveTo(X0,-Z0);sh.lineTo(X1,-Z0);sh.lineTo(X1,-Z1);sh.lineTo(X0,-Z1);sh.lineTo(X0,-Z0);
  const sp=new THREE.Path();sp.moveTo(st.x0,-st.z0);sp.lineTo(st.x0,-st.z1);sp.lineTo(st.x1,-st.z1);sp.lineTo(st.x1,-st.z0);sp.lineTo(st.x0,-st.z0);sh.holes.push(sp);
  HOLES[f].forEach(h=>{const p=new THREE.Path();p.absarc(h.x,-h.z,h.r,0,P*2,true);sh.holes.push(p)});
  const ge=new THREE.ShapeGeometry(sh,28);ge.rotateX(-P/2);const pa=ge.attributes.position,uv=[];for(let i=0;i<pa.count;i++)uv.push(pa.getX(i)/.5,pa.getZ(i)/.5);ge.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const sm=new THREE.Mesh(ge,GR2);sm.position.y=y;sm.receiveShadow=true;BLD.add(sm);
  HOLES[f].forEach(h=>{if(h.r>.3){const c=add(BLD,cyl(h.r,h.r,.1,YEL,48,true),h.x,y+.05,h.z);c.material=c.material.clone();c.material.side=THREE.DoubleSide;add(BLD,tor(h.r+.06,.03,BEAM,P*2),h.x,y-.05,h.z).rotation.x=P/2}else add(BLD,cyl(h.r+.03,h.r+.03,.08,SSM,20,true),h.x,y+.04,h.z)});
  for(const z of[st.z0,st.z1])add(BLD,box(st.x1-st.x0,.1,.02,YEL),(st.x0+st.x1)/2,y+.05,z);add(BLD,box(.02,.1,st.z1-st.z0,YEL),st.x1,y+.05,(st.z0+st.z1)/2);
  for(let bx=X0;bx<=X1+.01;bx+=3.5){let segs=[[Z0,Z1]];HOLES[f].filter(h=>h.r>.3&&Math.abs(h.x-bx)<h.r+.15).forEach(h=>{const nz=[];segs.forEach(([a,b])=>{const c0=h.z-h.r-.15,c1=h.z+h.r+.15;if(c1<=a||c0>=b)nz.push([a,b]);else{if(c0>a)nz.push([a,c0]);if(c1<b)nz.push([c1,b])}});segs=nz});
   if(bx<st.x1+.1&&bx>st.x0-.1)segs=segs.flatMap(([a,b])=>{const r=[];if(st.z0>a)r.push([a,st.z0]);if(st.z1<b)r.push([st.z1,b]);return r});
   segs.forEach(([a,b])=>{if(b-a>.2)add(BLD,B(b-a,BEAM,.22,.1),bx,y-.13,(a+b)/2)})}
  HOLES[f].filter(h=>h.r>.3).forEach(h=>{for(const s2 of[-1,1]){const tb=add(BLD,B(2*h.r+.5,BEAM,.22,.1),h.x+s2*(h.r+.12),y-.13,h.z)}})}
 buildEnv();buildMatFX();
 // etichette HTML
 const LB=$('#labels');Object.values(E).forEach(v=>{const d=document.createElement('button');d.className='lb';d.dataset.sel=v.id;d.innerHTML=`<b>${v.id}</b><i class="stc"></i><span></span><em></em>`;LB.appendChild(d);VIS[v.id].lab=d});
 const ray=new THREE.Raycaster(),nd=new THREE.Vector2();let down=null;
 canvas.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);canvas.addEventListener('pointerup',e=>{if(typeof VIEW!=='undefined'&&VIEW==='fp')return;if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;const r=canvas.getBoundingClientRect();nd.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(nd,cam);
  let best=null,bd=1e9;for(const id in E){const s=VIS[id];if(!s||!s.g)continue;const h=ray.intersectObject(s.g,true);if(h.length&&h[0].distance<bd){bd=h[0].distance;best=id}}if(best){selEq=best;if(tab!=='chem'){tab='hmi';showTab()}renderHMI();renderChem()}});
 const fit=()=>{const w=stage.clientWidth,h=stage.clientHeight;R3D.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()};new ResizeObserver(fit).observe(stage);fit();
}
function setSection(on){SECT=on;CLIP.forEach(m=>{m.clippingPlanes=on?m.userData.cp:[];m.needsUpdate=true})}
const MID={Z1:1.2,N1:1.4,T1:1.5,F0:1.2,F1:1.2,D1:1.1,ML1:1.2,WB1:1.3,S1:1.0};function focusEq(id){const v=VIS[id],e=E[id];if(!v||!cam)return;if(typeof VIEW!=='undefined'&&VIEW==='fp')return;const b=FLY[e.fl];const t=new THREE.Vector3(v.x,v.hl?v.hl-.7:b+(MID[id]||1.2),v.z||0);const pb=t.clone().add(new THREE.Vector3(3.2,2.2,7.4));if(e.fl<3)pb.y=Math.min(pb.y,FLY[e.fl+1]-.45);camTween={t0:performance.now(),a:ctl.target.clone(),b:t,pa:cam.position.clone(),pb}}
const LQCOL=(m,T,nuc)=>{const M=tot(m)||1,so=solidsOf(m,T,nuc),sf=clamp((so.APAP+so.pAP)/M*5,0,1),y=clamp((m.pNP||0)/M*30,0,1),dk=clamp(((m.cat||0)+(m.carb||0))/M*300,0,1),br=clamp((m.col||0)/M*3000,0,1);
 const c=new THREE.Color(.72,.84,.96);c.lerp(new THREE.Color(1,.8,.12),y);c.lerp(new THREE.Color(.55,.32,.2),br*.85);c.lerp(new THREE.Color(.97,.96,.93),sf);c.lerp(new THREE.Color(.12,.12,.13),dk);return {c,o:clamp(.4+sf*.55+dk*.5+y*.3+br*.3,.4,.97)}};
const ang={};
function render3D(dt){if(!R3D)return;
 if(camTween){const k=Math.min(1,(performance.now()-camTween.t0)/900),e=k<.5?2*k*k:1-(-2*k+2)**2/2;ctl.target.lerpVectors(camTween.a,camTween.b,e);cam.position.lerpVectors(camTween.pa,camTween.pb,e);if(k>=1)camTween=null}
 for(const id in E){const v=E[id],s=VIS[id];if(!s)continue;
  if(v.type==='reac'){const M=tot(v.m);s.lq.visible=M>1;s.lq.parent.scale.y=clamp(M/v.cap,0.01,1);const k=LQCOL(v.m,v.Ti,v.nuc);s.lm.color.copy(k.c);s.lm.opacity=k.o;ang[id]=(ang[id]||0)+dt*v.rpm/60*1.5;s.rot.rotation.y=ang[id];
   s.ind.material.color.setHex(v.valve?0x1f8a4c:0xc4372b);s.ind.material.emissive.setHex(v.valve?0x0a4020:0x400000)}
  if(v.type==='filt'){const ok=v.T>=v.need;s.lamp.material.color.setHex(ok?0x1f8a4c:v.heat?0xe08a00:0x777777);s.lamp.material.emissive.setHex(ok?0x0a5020:v.heat?0x804000:0x000000)}
  if(id==='Z1'){ang.Z1=(ang.Z1||0)+dt*v.rpm/60*2;s.bk.rotation.y=ang.Z1;const so=sumO(solidsOf(v.m,v.T)),liq=tot(v.m)-so;s.ck.visible=so>0.5;const f=1-clamp(so/80,0,.6)*.5;s.ck.scale.set(f,1,f);s.sl.visible=liq>2&&v.rpm<300;s.pk.rotation.y+=((v.busy&&v.busy.kind==='peel'?-.9:0)-s.pk.rotation.y)*Math.min(1,dt*2)}
  if(id==='N1'){const so=sumO(solidsOf(v.m,v.T)),liq=tot(v.m)-so,b=s.y0+.03;const hc=clamp(so/90,0,1)*.32,hl=clamp(liq/1700,0,1)*.88;s.ck.visible=so>0.5;s.ck.scale.y=Math.max(.001,hc);s.lq.visible=liq>1;s.lq.scale.y=Math.max(.001,hl);s.lq.position.y=b+hc;
   const py={alto:.95,liscia:hc+.08,basso:hc*.4+.03}[v.pos];s.ag.position.y+=((b+py)-s.ag.position.y)*Math.min(1,dt*2);if(v.rot){ang.N1=(ang.N1||0)+dt*1.5;s.ag.rotation.y=ang.N1}s.door.position.x=s.dx+(v.door?.12:0)}
  if(id==='T1'){const M=tot(v.m);s.pr.visible=M>0.5;const f=clamp(M/80,0.08,1);s.pr.scale.set(f,f*1.7,f);const lod=quality(v.m).lod,w=clamp(lod/25,0,1);s.pm.color.setRGB(.93-.25*w,.9-.2*w,.82-.1*w);if(v.screw){ang.T1=(ang.T1||0)+dt;s.orb.rotation.y=ang.T1*.3;s.sc.rotation.y=ang.T1*4}}
  if(id==='D1'){const a=v.m.Ac2O||0;s.lq.visible=a>0.05;s.lq.scale.y=Math.max(.01,a/55)}
  if(id==='ML1'){s.lq.scale.y=Math.max(.01,clamp(tot(v.m)/3000,0,1)*1.35)}
  if(id==='WB1'){for(const k in s.bins)s.bins[k].visible=!!W[k]&&!CHD[k]}
  if(id==='S1'){s.drums.forEach((d,i)=>d.visible=!!F.drums&&i<F.drums.length)}}
 updMatFX(dt);updEnv();
 for(const id in VALV){const on=E[id].valve,m=VALV[id].material;m.color.setHex(on?0x1f8a4c:0xc4372b);m.emissive.setHex(on?0x0a4020:0x400000)}
 const fd=k=>feeds.some(f=>f.c&&f.c.id===k),act={HY1a:E.HY1.valve&&E.HY1.flow>0,HY1b:E.HY1.valve&&E.HY1.flow>0,R1:E.R1.valve&&E.R1.flow>0,Z1f:(E.Z1.drain||0)>0,R2a:E.R2.valve&&E.R2.flow>0,R2b:E.R2.valve&&E.R2.flow>0,R3:E.R3.valve&&E.R3.flow>0,N1f:(E.N1.drain||0)>0,N1d:E.N1.door,T1:E.T1.valve&&E.T1.flow>0,D1:E.D1.dosing,CS1:fd('pNP')||fd('cat'),CS2:fd('crude')||fd('dit')||fd('carb'),wHY1:fd('wHY1')||fd('rHY1'),wR2:fd('wR2')||fd('rR2')};
 const tt=performance.now()/1000;for(const k in FLOWS){const f=FLOWS[k],on=act[k];f.dots.forEach((d,i)=>{d.visible=!!on;if(!on)return;let s=((tt*.9+i/f.dots.length)%1)*f.SL,j=0;while(j<f.L.length-1&&s>f.L[j]){s-=f.L[j];j++}d.position.lerpVectors(f.pts[j],f.pts[j+1],Math.min(1,s/f.L[j]))})}
 if(typeof worldPre==='function')worldPre(dt);else ctl.update();
 if(GM.started&&PL.fl===0&&PL.x>2&&PL.x<13&&PL.z>6.5&&Math.floor((W3.t-dt)*4)!==Math.floor(W3.t*4))dcsDisplayUpdate();
 R3D.render(scene,cam);if(typeof worldPost==='function')worldPost(dt);
 const w=R3D.domElement.clientWidth,h=R3D.domElement.clientHeight,cur=ST[SIM.stepI],p=new THREE.Vector3();
 for(const id in E){const s=VIS[id];if(!s||!s.lab)continue;p.set(s.x,s.top,s.z||0).project(cam);if(p.z < -1||p.z>1||Math.abs(p.x)>1.05||Math.abs(p.y)>1.05){s.lab.style.display='none';continue}s.lab.style.display='';s.lab.style.transform=`translate(${(p.x+1)/2*w}px,${(1-p.y)/2*h}px) translate(-50%,-100%)`;s.lab.classList.toggle('cur',!!cur&&cur.eq===id);s.lab.classList.toggle('sel',selEq===id)}}
function updateLabels(){for(const id in E){const s=VIS[id],v=E[id];if(!s||!s.lab)continue;let t='';
 if(v.type==='reac')t=`${fx(v.Ti)} °C · ${fx(tot(v.m),0)} kg`;else if(v.type==='filt')t=`${fx(v.T,0)} °C · Δp ${fx(v.dp,2)} bar`;else if(v.type==='cent')t=`${fx(v.rpm,0)} rpm`;else if(v.type==='nut')t=`${fx(v.P,1)} barg · ${fx(tot(v.m),0)} kg`;
 else if(v.type==='dry')t=`${fx(v.P,0)} mbar · ${fx(v.Tp)} °C`;else if(v.type==='dose')t=`${fx(v.m.Ac2O||0,1)} kg`;else if(v.type==='tank'||v.type==='pack')t=`${fx(tot(v.m),0)} kg`;else t=v.hood?tr('aspirazione accesa'):'';
 if(v.busy)t+=' · '+(typeof window.t==='function'?'':'')+tr('in corso');s.lab.querySelector('span').textContent=t;const em=s.lab.querySelector('em');if(em)em.textContent=v.type==='wb'?'':contDescr(id);const sc=s.lab.querySelector('.stc');if(sc&&typeof eqState==='function'){const q=eqState();sc.className='stc '+q;sc.textContent=tr(q==='P'?'PULITO':q==='U'?'IN USO':'DA PULIRE')}}}
const tr=x=>(typeof DE!=='undefined'&&LANG==='de'&&DE[x])?DE[x]:x;

/* ===== materiale visibile: liquidi, solidi, bolle, flussi, cake, sacchi ===== */
const MFX={};const _o=new THREE.Object3D(),_c=new THREE.Color();
const SCOL={pNP:new THREE.Color(1,.82,.15),cat:new THREE.Color(.06,.06,.07),carb:new THREE.Color(.1,.1,.1),APAP:new THREE.Color(.98,.98,.96),pAP:new THREE.Color(.78,.7,.6),dit:new THREE.Color(.95,.95,.95)};
function solidMix(v){const m=v.m,T=v.Ti??v.T??20,so=solidsOf(m,T,v.nuc)||{};const o={pNP:(m.pNP||0)*clamp((68-T)/45,0,1),cat:m.cat||0,carb:m.carb||0,APAP:so.APAP||0,pAP:so.pAP||0,dit:(m.dit||0)*.3};return o}
function buildMatFX(){
 for(const id in E){const v=E[id],s=VIS[id];if(v.type!=='reac'||!s)continue;const k=s.R/.8;
  const sm=new THREE.MeshStandardMaterial({color:0xbfd8ee,transparent:true,opacity:.8,roughness:.22,metalness:0,envMapIntensity:.3,depthWrite:false,side:THREE.DoubleSide});s.lm.envMapIntensity=.25;
  const sp=[];for(let i=0;i<=12;i++){const r=i/12;sp.push(new THREE.Vector2(r,-(1-r*r)))}const surf=new THREE.Mesh(new THREE.LatheGeometry(sp,40),sm);surf.renderOrder=3;scene.add(surf);
  const N=Math.round(240*k),pm=new THREE.MeshStandardMaterial({roughness:.6,metalness:0}),pi=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),pm,N);pi.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for(let i=0;i<N;i++)pi.setColorAt(i,SCOL.APAP);scene.add(pi);const P=[];for(let i=0;i<N;i++)P.push({r:Math.sqrt(Math.random()),a:Math.random()*6.283,h:Math.random(),w:.6+Math.random()*.8,sz:(.011+Math.random()*.012)*k,ph:Math.random()*6.28});
  const NB=v.hydro?70:0,bm=new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.55,roughness:.05,metalness:0,depthWrite:false}),bi=NB?new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,6),bm,NB):null;const B=[];if(bi){bi.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(bi);for(let i=0;i<NB;i++)B.push({r:Math.random()*.35,a:Math.random()*6.28,h:Math.random(),sz:(.008+Math.random()*.012)*k})}
  const stm=new THREE.MeshStandardMaterial({color:0xcfe3f5,transparent:true,opacity:.65,roughness:.05,depthWrite:false}),st=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,10,1,true),stm);st.visible=false;scene.add(st);
  const fi=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({roughness:.7}),40);fi.instanceMatrix.setUsage(THREE.DynamicDrawUsage);fi.visible=false;for(let i=0;i<40;i++)fi.setColorAt(i,SCOL.pNP);scene.add(fi);
  MFX[id]={surf,sm,pi,P,N,bi,B,st,stm,fi,ft:0}}
 // cake sulle candele / cartucce
 for(const id of['F0','F1']){const s=VIS[id];if(!s)continue;const b=FLY[1],yb=b+.75,yt=b+1.75,cm=new THREE.MeshStandardMaterial({color:0x111111,roughness:.95}),sl=[];
  for(let q=0;q<7;q++){const a=q/7*Math.PI*2,m=new THREE.Mesh(new THREE.CylinderGeometry(1,1,.88,12),cm);m.position.set(s.x+(q?Math.cos(a)*.17:0),(yb+yt)/2+.05,q?Math.sin(a)*.17:0);m.visible=false;scene.add(m);sl.push(m)}
  const lm=new THREE.MeshStandardMaterial({color:0xbfd8ee,transparent:true,opacity:.35,depthWrite:false}),lq=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.9,24),lm);lq.position.set(s.x,(yb+yt)/2,0);lq.visible=false;scene.add(lq);MFX[id]={sl,cm,lq,lm}}
 // materiali dei cake e dei serbatoi: colore proprio
 {const s=VIS.N1;if(s&&s.ck){s.ck.material=s.ck.material.clone()}}
 if(VIS.ML1&&VIS.ML1.lq)VIS.ML1.lq.material=VIS.ML1.lq.material.clone();
 // flussi: un materiale per flusso, colore del fluido
 for(const k in FLOWS){const f=FLOWS[k];if(!f.dots.length)continue;f.mat=f.dots[0].material.clone();f.dots.forEach(d=>d.material=f.mat)}
 // getto in Z1, N1, T1, S1
 for(const id of['Z1','N1','T1','S1']){const s=VIS[id];if(!s)continue;const m=new THREE.MeshStandardMaterial({color:0xcfe3f5,transparent:true,opacity:.6,roughness:.1,depthWrite:false}),st=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,10,1,true),m);st.visible=false;scene.add(st);MFX[id]={st,stm:m}}
 // sacchi e contenitori in attesa di carico
 const bagM=c=>new THREE.MeshStandardMaterial({color:c,roughness:.85}),PAL=new THREE.MeshStandardMaterial({color:0x9a7a4e,roughness:.9});
 const stage=(x,y,z,items)=>{const g=new THREE.Group();g.position.set(x,y,z);scene.add(g);const p=new THREE.Mesh(new THREE.BoxGeometry(1.0,.12,.8),PAL);p.position.y=.06;g.add(p);const o={};
  items.forEach(([k,c,n,lbl],j)=>{const gg=new THREE.Group();g.add(gg);for(let i=0;i<n;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(.36,.2,.3),bagM(c));b.geometry.translate(0,.1,0);b.position.set(-.27+(i%2)*.4+(j%2)*.0,.12+Math.floor(i/2)*.21+j*0,(-.2+(j%2)*.38));b.rotation.y=(Math.random()-.5)*.2;b.castShadow=true;gg.add(b)}o[k]=gg});return {g,o}};
 const c1=VIS.CS1,c2=VIS.CS2,b3=FLY[3];
 if(c1){MFX.ST1=stage(c1.x+1.25,b3,(c1.z||0)+.2,[['pNP',0xe8e2cf,4],['cat',0x2b2b2b,1]])}
 if(c2){MFX.ST2=stage(c2.x+1.25,b3,(c2.z||0)+.2,[['crude',0xf2f2ee,4],['dit',0xdfe8f0,1],['carb',0x333333,2]])}
 if(VIS.R3){MFX.ST3=stage(VIS.R3.x-1.6,FLY[2],(VIS.R3.z||0)+1.65,[['seed',0xf4f4f4,1]])}
 const dm=new THREE.MeshStandardMaterial({color:0x2a5ea8,roughness:.4,metalness:.3}),dr=new THREE.Mesh(new THREE.CylinderGeometry(.29,.29,.88,24),dm);dr.castShadow=true;
 if(VIS.WB1){dr.position.set(VIS.WB1.x+2.2,FLY[E.WB1.fl]+.44,(VIS.WB1.z||0)+1.4);scene.add(dr);MFX.drum=dr}
}
const lvlY=(s,v)=>{const M=tot(v.m);const sc=clamp(M/v.cap,0.01,1);return {y:s.lg.position.y+(s.h+s.H-.04)*sc,M}};
const radAt=(s,y)=>y>=s.yb?s.R-.02:Math.max(.02,(s.R-.02)*Math.sqrt(Math.max(0,1-((s.yb-y)/s.h)**2)));
function stream(st,a,b,r){if(!a||!b||a.y<=b.y+.02){st.visible=false;return}st.visible=true;const L=a.y-b.y;st.position.set((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);st.scale.set(r,L,r);st.lookAt(b.x,b.y,b.z);st.rotateX(Math.PI/2)}
function srcCol(id){const v=E[id];if(!v)return new THREE.Color(.8,.9,1);if(v.type==='reac')return LQCOL(v.m,v.Ti,v.nuc).c;return new THREE.Color(.8,.9,1)}
function updMatFX(dt){const tt=performance.now()/1000;
 for(const id in MFX){const f=MFX[id],v=E[id],s=VIS[id];if(!v||v.type!=='reac')continue;const {y:ly,M}=lvlY(s,v),on=M>1,bot=s.yb-s.h+.04,top=ly-.02,rr=radAt(s,ly);
  // superficie con vortice
  f.surf.visible=on;if(on){const k=LQCOL(v.m,v.Ti,v.nuc);f.sm.color.copy(k.c);f.sm.opacity=Math.min(.95,k.o+.2);const d=v.agit?clamp(v.rpm/320,0,1)*Math.min(.22*s.R,(ly-bot)*.5):0;f.surf.scale.set(rr,Math.max(.001,d),rr);f.surf.position.set(s.x,ly+.005,s.z)}
  // solidi sospesi o depositati
  const mix=solidMix(v),sol=Object.values(mix).reduce((a,b)=>a+b,0),frac=on?clamp(Math.sqrt(sol/(M+1))*1.9,0,1):0,n=sol>.25&&on?Math.max(25,Math.round(f.N*frac)):0;
  const keys=Object.keys(mix).filter(k=>mix[k]>0);let acc=0;const cum=keys.map(k=>(acc+=mix[k])/sol);const ag=v.agit&&v.rpm>15,w=ag?v.rpm/60*6.283*.32:0;
  for(let i=0;i<f.N;i++){const p=f.P[i];if(i>=n){_o.scale.setScalar(0);_o.position.set(s.x,bot,s.z);_o.updateMatrix();f.pi.setMatrixAt(i,_o.matrix);continue}
   if(ag){p.a+=dt*w*p.w;p.h+=Math.sin(tt*p.w+p.ph)*dt*.25;if(p.h>1)p.h=1-(p.h-1);if(p.h<0)p.h=-p.h}else p.h=Math.max(0,p.h-dt*.35*p.w);
   const hh=ag?p.h:Math.min(p.h,.08*p.r+.02),y=bot+(top-bot)*hh,r=Math.min(radAt(s,y)*.9,(s.R-.05))*p.r;_o.position.set(s.x+Math.cos(p.a)*r,y,s.z+Math.sin(p.a)*r);_o.rotation.set(p.ph,p.a,0);_o.scale.setScalar(p.sz);_o.updateMatrix();f.pi.setMatrixAt(i,_o.matrix);
   const q=i/Math.max(1,n);let j=0;while(j<cum.length-1&&q>cum[j])j++;f.pi.setColorAt(i,SCOL[keys[j]]||SCOL.APAP)}
  f.pi.instanceMatrix.needsUpdate=true;if(f.pi.instanceColor)f.pi.instanceColor.needsUpdate=true;
  // bolle di idrogeno
  if(f.bi){const go=on&&v.h2On&&v.rpm>50;f.bi.visible=go;if(go){for(let i=0;i<f.B.length;i++){const b=f.B[i];b.h+=dt*(.35+b.sz*20);b.a+=dt*w*.5;if(b.h>1){b.h=0;b.r=Math.random()*.6}const y=bot+.1+(top-bot-.1)*b.h,r=Math.min(radAt(s,y)*.85,s.R)*b.r;_o.position.set(s.x+Math.cos(b.a)*r,y,s.z+Math.sin(b.a)*r);_o.scale.setScalar(b.sz);_o.updateMatrix();f.bi.setMatrixAt(i,_o.matrix)}f.bi.instanceMatrix.needsUpdate=true}}
  // getti in ingresso
  const fd=feeds.find(x=>x.to===id&&!x.held);let a=null,col=null,solid=false;
  if(fd){if(fd.c&&!fd.c.water&&['pNP','crude','dit','carb','seed','cat'].includes(fd.c.id)){a=fd.c.id==='cat'?s.chg:s.sol;solid=fd.c.id!=='cat';col=SCOL[fd.c.id==='crude'?'APAP':fd.c.id]||SCOL.APAP;if(fd.c.id==='cat')col=new THREE.Color(.15,.15,.15)}else{a=s.wat;col=new THREE.Color(.8,.9,1)}}
  else if(id==='R1'&&E.D1.dosing&&!E.D1.held){a=s.dos;col=new THREE.Color(.92,.95,.97)}
  else if(id==='R1'&&E.HY1.valve&&E.HY1.flow>0){a=s.chg;col=srcCol('HY1')}else if(id==='R3'&&E.R2.valve&&E.R2.flow>0){a=s.chg;col=srcCol('R2').lerp(new THREE.Color(.85,.92,1),.6)}
  const A=a?new THREE.Vector3(a.x,Math.min(a.y,s.yt+.02),a.z):null,Bv=A?new THREE.Vector3(a.x,ly+.01,a.z):null;
  if(A&&!solid){stream(f.st,A,Bv,.018*(s.R/.8));f.stm.color.copy(col)}else f.st.visible=false;
  f.fi.visible=!!(A&&solid);if(A&&solid){for(let i=0;i<40;i++){const q=((tt*1.4+i/40)%1);_o.position.set(A.x+Math.sin(i*7.1)*.03,A.y-(A.y-ly)*q,A.z+Math.cos(i*3.3)*.03);_o.scale.setScalar(.014);_o.updateMatrix();f.fi.setMatrixAt(i,_o.matrix);f.fi.setColorAt(i,col)}f.fi.instanceMatrix.needsUpdate=true;if(f.fi.instanceColor)f.fi.instanceColor.needsUpdate=true}}
 // filtri: cake sulle candele e liquido nel corpo
 for(const id of['F0','F1']){const f=MFX[id],v=E[id];if(!f)continue;const kg=(v.m.cat||0)+(v.m.carb||0)+(v.m.APAP||0)+(v.m.pAP||0),th=clamp(kg/(id==='F0'?1.4:2.6),0,1)*.028;
  f.sl.forEach(m=>{m.visible=kg>.02;m.scale.set(.036+th,1,.036+th)});f.cm.color.setRGB(...((v.m.APAP||0)>(v.m.cat||0)+(v.m.carb||0)?[.95,.95,.92]:[.07,.07,.08]));
  const src=id==='F0'?'HY1':'R2',fl=E[src].valve&&E[src].flow>0;f.lq.visible=fl;if(fl){f.lm.color.copy(srcCol(src))}}
 // centrifuga, nutsche, essiccatore: colore del cake, getti
 const cakeCol=(m)=>{const q=tot(m)||1,c=new THREE.Color(.97,.96,.92);c.lerp(new THREE.Color(.75,.6,.42),clamp((m.col||0)/q*4000,0,1));c.lerp(new THREE.Color(.85,.78,.55),clamp((m.pAP||0)/q*60,0,1));return c};
 if(VIS.Z1&&VIS.Z1.ck)VIS.Z1.ck.material.color.copy(cakeCol(E.Z1.m));if(VIS.N1&&VIS.N1.ck)VIS.N1.ck.material.color.copy(cakeCol(E.N1.m));if(VIS.N1&&VIS.N1.lq&&VIS.N1.lq.material)VIS.N1.lq.material.color.copy(LQCOL(E.N1.m,E.N1.T??20).c);
 if(VIS.ML1&&VIS.ML1.lq){const m=E.ML1.m,q=tot(m)||1;VIS.ML1.lq.material.color.copy(new THREE.Color(.85,.88,.8).lerp(new THREE.Color(.72,.52,.3),clamp((m.col||0)/q*6000+(m.pAP||0)/q*20,0,1)))}
 const sj=(id,from,on,col,r)=>{const f=MFX[id];if(!f)return;if(!on||!from){f.st.visible=false;return}const s=VIS[id];stream(f.st,from,new THREE.Vector3(from.x,id==='N1'&&s.y0!=null?s.y0+.15:FLY[E[id].fl]+1.0,from.z),r);f.stm.color.copy(col)};
 const top=id=>{const q=VIS[id];return new THREE.Vector3(q.x,q.top-1.0,q.z||0)};
 sj('Z1',VIS.Z1&&top('Z1'),E.R1.valve&&E.R1.flow>0,srcCol('R1').lerp(new THREE.Color(1,1,1),.3),.03);
 sj('N1',VIS.N1&&top('N1'),E.R3.valve&&E.R3.flow>0,srcCol('R3').lerp(new THREE.Color(1,1,1),.4),.035);
 // flussi nei tubi: colore del fluido
 const FC={HY1a:'HY1',HY1b:'HY1',R1:'R1',R2a:'R2',R2b:'R2',R3:'R3'};for(const k in FLOWS){const f=FLOWS[k];if(!f.mat)continue;if(FC[k])f.mat.color.copy(srcCol(FC[k]));else if(k==='Z1f'||k==='N1f')f.mat.color.setRGB(.8,.85,.7);else if(k==='N1d'||k==='T1')f.mat.color.setRGB(.96,.95,.92);else if(k==='D1')f.mat.color.setRGB(.9,.93,.96);else if(k==='CS1')f.mat.color.copy(feeds.some(x=>x.c&&x.c.id==='cat')?new THREE.Color(.12,.12,.12):SCOL.pNP);else if(k==='CS2')f.mat.color.copy(feeds.some(x=>x.c&&x.c.id==='carb')?new THREE.Color(.12,.12,.12):SCOL.APAP);else f.mat.color.setRGB(.75,.87,1)}
 // materiale in attesa di carico
 if(typeof FLD!=='undefined'&&FLD.on)return;const moved=!!(ST.find(x=>x.id==='B6')||{}).done;const vis=(st,k,c)=>{if(st&&st.o[k])st.o[k].visible=c};
 vis(MFX.ST1,'pNP',moved&&!!W.pNP&&CHD.pNP==null);vis(MFX.ST1,'cat',moved&&!!W.cat&&CHD.cat==null);
 vis(MFX.ST2,'crude',F.crudeKg>0&&CHD.crude==null);vis(MFX.ST2,'dit',moved&&!!W.dit&&CHD.dit==null);vis(MFX.ST2,'carb',moved&&!!W.carb&&CHD.carb==null);vis(MFX.ST3,'seed',moved&&!!W.seed&&CHD.seed==null);
 if(MFX.ST1)MFX.ST1.g.visible=Object.values(MFX.ST1.o).some(o=>o.visible);if(MFX.ST2)MFX.ST2.g.visible=Object.values(MFX.ST2.o).some(o=>o.visible);if(MFX.ST3)MFX.ST3.g.visible=MFX.ST3.o.seed.visible;
 if(MFX.drum)MFX.drum.visible=!W.Ac2O;
 if(VIS.WB1&&VIS.WB1.bins&&moved)for(const k in VIS.WB1.bins)VIS.WB1.bins[k].visible=false}
/* guarda dentro l'apparecchio */
function lookInside(id){const s=VIS[id],v=E[id];if(!s||!cam)return;if(typeof VIEW!=='undefined'&&VIEW==='fp'){sightIn(id);return}if(!SECT){setSection(true);const b=$('#sect');if(b){b.textContent=t('Sezione')+': '+t('sì');b.setAttribute('aria-pressed',true)}}
 const fl=v.fl,lo=FLY[Math.max(0,fl-1)],hi=FLY[fl];let ty,cy,k=(s.R||.6)/.8,off=1.9*k+.7;
 if(v.type==='reac'){const ly=lvlY(s,v).y;if(ly<hi+.15){ty=Math.max(ly-.25,s.yb-s.h+.25);cy=clamp(ly+.2,lo+1.0,hi-.35);off=1.7*k+.7}else{ty=Math.max((ly+Math.max(s.yb-s.h,hi))/2,hi+.1);cy=clamp(ly+.55,hi+.5,(FLY[fl+1]??hi+4)-.5);off=1.6*k+.6}}else{ty=(s.y0??FLY[fl])+.8;cy=Math.min(ty+.9,(FLY[fl+1]??ty+3)-.5);off=2.2}
 const tg=new THREE.Vector3(s.x,ty,s.z||0),pb=new THREE.Vector3(s.x+off*1.3,cy,(s.z||0)+off*.62);
 $('#fol').checked=false;follow=false;camTween={t0:performance.now(),a:ctl.target.clone(),b:tg,pa:cam.position.clone(),pb}}

/* ===== AMBIENTE INTORNO ALL'IMPIANTO, CARTELLINI ED ETICHETTE ===== */
const ENV={tags:{},pts:{}};
const cvT=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.anisotropy=4;t.encoding=THREE.sRGBEncoding;return t};
const sm=(c,o={})=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.6,metalness:0},o));
const mk=(geo,mat,x,y,z,g)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;(g||scene).add(m);return m};
const bx=(w,h,d,mat,x,y,z,g)=>mk(new THREE.BoxGeometry(w,h,d),mat,x,y,z,g);
const cy=(r1,r2,h,mat,x,y,z,g,s=20)=>mk(new THREE.CylinderGeometry(r1,r2,h,s),mat,x,y,z,g);
function txtFit(x,s,maxW,px,weight=700){let f=px;x.font=`${weight} ${f}px Archivo, Arial, sans-serif`;while(x.measureText(s).width>maxW&&f>10){f-=2;x.font=`${weight} ${f}px Archivo, Arial, sans-serif`}x.fillText(s,0,0)}
/* etichetta a riquadro: banda colorata con parola grande + righe */
function labTex(band,bandBg,bandFg,lines,w=512,h=340){return cvT(w,h,(x)=>{x.fillStyle='#fff';x.fillRect(0,0,w,h);x.fillStyle=bandBg;x.fillRect(0,0,w,h*.36);x.strokeStyle='#222';x.lineWidth=8;x.strokeRect(4,4,w-8,h-8);
 x.fillStyle=bandFg;x.textBaseline='middle';x.save();x.translate(24,h*.18);txtFit(x,band,w-48,Math.round(h*.24),800);x.restore();x.fillStyle='#16191c';lines.forEach((l,i)=>{x.save();x.translate(24,h*.36+h*.15*(i+.62));txtFit(x,l,w-48,Math.round(h*.105),i===0?700:500);x.restore()})})}
function signTex(txt,bg,fg,w=512,h=128){return cvT(w,h,(x)=>{x.fillStyle=bg;x.fillRect(0,0,w,h);x.fillStyle=fg;x.textBaseline='middle';x.save();x.translate(20,h/2);txtFit(x,txt,w-40,Math.round(h*.55),800);x.restore()})}
/* cartello leggibile da entrambi i lati: il retro è una seconda faccia, non il testo allo specchio */
const plane=(tex,w,h,x,y,z,ry=0,g)=>{const mat=new THREE.MeshBasicMaterial({map:tex,toneMapped:false}),geo=new THREE.PlaneGeometry(w,h),m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.y=ry;const bk=new THREE.Mesh(geo,mat);bk.rotation.y=Math.PI;m.add(bk);(g||scene).add(m);return m};
const STC={R:['RILASCIATO','#1f7a3a','#fff'],Q:['QUARANTENA','#f2c200','#111'],S:['BLOCCATO · RITEST','#e07a10','#fff'],X:['RESPINTO','#b42318','#fff']};
const LOTL=[];function lotTex(code,mat){const li=LOTINFO[code]||{st:'R'},[b,bg,fg]=STC[li.st];return labTex(tr(b),bg,fg,[tr(mat),`${tr('Lotto')} ${code}`,li.st==='R'?`${tr('Rilasciato')} ${li.rel} · ${tr('ritest')} ${li.exp}`:li.st==='Q'?`${tr('Arrivato')} ${li.in} · ${tr('NON USARE')}`:li.st==='S'?`${tr('Ritest scaduto')} ${li.exp} · ${tr('NON USARE')}`:`${tr('Non conforme')} · ${tr('NON USARE')}`])}
function lotLabel(code,mat,g,x,y,z,ry=0,w=.42){const m=plane(lotTex(code,mat),w,w*.66,x,y,z,ry,g);LOTL.push({m,code,mat});return m}
function person(col,x,z,ry,y0=0,helm=0xffffff){const g=new THREE.Group();g.position.set(x,y0,z);g.rotation.y=ry;scene.add(g);(window.PEOPLE=window.PEOPLE||[]).push({g,col,helm});const cv=sm(col,{roughness:.8}),dk=sm(0x23303c,{roughness:.8}),skin=sm(0xd9b59a,{roughness:.7});
 for(const s of[-1,1]){cy(.075,.07,.8,cv,s*.1,.42,0,g,10);bx(.12,.08,.24,dk,s*.1,.04,.04,g);cy(.055,.05,.6,cv,s*.27,1.08,0,g,10).rotation.z=s*.12;mk(new THREE.SphereGeometry(.05,10,8),sm(0x3c6fb0),s*.3,.76,0,g)}
 bx(.44,.62,.25,cv,0,1.14,0,g);bx(.46,.08,.27,dk,0,.86,0,g);cy(.05,.05,.08,skin,0,1.49,0,g,10);mk(new THREE.SphereGeometry(.11,16,12),skin,0,1.6,0,g);
 const hm=mk(new THREE.SphereGeometry(.128,16,10,0,Math.PI*2,0,Math.PI/2),sm(helm,{roughness:.35}),0,1.63,0,g);bx(.3,.012,.3,sm(helm,{roughness:.35}),0,1.63,.03,g);bx(.18,.045,.03,sm(0x1a2a33,{roughness:.1,metalness:.3}),0,1.6,.105,g);return g}
const dcsDisplays=[];
function dcsDisplay(kind,w,h,x,y,z,ry,parent){
 const display=dcsDisplays[kind]??(dcsDisplays[kind]={kind,tex:cvT(512,288,()=>{}),shown:''});
 const {tex}=display;
 const panel=mk(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex,toneMapped:false}),x,y,z,parent);
 panel.rotation.y=ry;
 panel.castShadow=false;
 return panel;
}
function dcsDisplayUpdate(){
 const step=GM.started?ST[SIM.stepI]?.id||'–':'–';
 const temp=GM.started?fx(E.R1.Ti)+' °C':'–';
 const pressure=GM.started?fx(E.F1.dp,2)+' bar':'–';
 const status=GM.started?dts(SIM.t).slice(0,16):acL('Pronto','Bereit');
 const values=[
   [['Batch Record',step],[acL('Tempo simulato','Simulationszeit'),status]],
   [[acL('Temperatura R1','Temperatur R1'),temp],[acL('Pressione differenziale F1','Differenzdruck F1'),pressure]]
 ];
 const sig=[LANG,step,temp,pressure,status].join('|');
 for(const d of dcsDisplays){
   if(d.shown===sig)continue;
   d.shown=sig;
   const g=d.tex.image.getContext('2d');
   g.fillStyle='#10202b';g.fillRect(0,0,512,288);
   g.fillStyle='#1b3442';g.fillRect(0,0,512,58);
   g.fillStyle='#edf7f8';g.font='700 25px Arial';g.fillText(d.kind?acL('DCS / Valori di processo','DCS / Prozesswerte'):acL('DCS / Sala controllo','DCS / Leitwarte'),22,37);
   for(const [i,[label,value]] of values[d.kind].entries()){
     const top=88+i*86;
     g.fillStyle='#1b303e';g.fillRect(18,top,476,70);
     g.fillStyle='#afc4ce';g.font='20px Arial';g.fillText(label,32,top+27);
     g.fillStyle='#f2fbfc';g.font='700 23px Arial';g.fillText(value,32,top+55);
   }
   d.tex.needsUpdate=true;
 }
}
function buildControlRoomDesks(xc){
 const desks=new THREE.Group();desks.name='control-room-desks';scene.add(desks);
 const worktop=sm(0x303b42,{roughness:.45});
 const powderCoat=sm(0x657680,{roughness:.62,metalness:.22});
 const housing=sm(0x19242c,{roughness:.66,metalness:.1});
 const bezel=sm(0x313e47,{roughness:.34,metalness:.22});
 const rubber=sm(0x151b20,{roughness:.82});
 const led=new THREE.MeshBasicMaterial({color:0x7ec6bd,toneMapped:false});
 const keyCap=new THREE.BoxGeometry(.017,.004,.017);
 const keyPose=new THREE.Matrix4();
 for(const rowZ of [8.7,10.5]){
   for(const offset of [-1.28,1.28]){
     const desk=new THREE.Group();desk.name='control-room-console';
     desk.position.set(xc+.3+offset,0,rowZ);desks.add(desk);
     bx(2.48,.06,.9,worktop,0,.76,0,desk);
     bx(2.48,.024,.025,bezel,0,.755,.445,desk);
     bx(2.25,.54,.055,powderCoat,0,.43,-.36,desk);
     for(const side of [-1,1]){
       bx(.08,.72,.72,powderCoat,side*1.17,.37,0,desk);
       bx(.11,.024,.74,rubber,side*1.17,.019,0,desk);
     }
     for(const [kind,screenX] of [-.37,.37].entries()){
       bx(.26,.025,.20,housing,screenX,.803,-.21,desk);
       bx(.064,.23,.055,powderCoat,screenX,.916,-.245,desk);
       bx(.66,.397,.06,housing,screenX,1.139,-.24,desk);
       bx(.65,.382,.011,bezel,screenX,1.149,-.205,desk);
       dcsDisplay(kind,.611,.344,screenX,1.159,-.198,0,desk);
       bx(.025,.004,.004,led,screenX+.265,.969,-.199,desk).castShadow=false;
     }
     bx(.392,.014,.122,housing,-.06,.800,.15,desk);
     const keys=new THREE.InstancedMesh(keyCap,bezel,72);
     for(let i=0;i<72;i++){
       keyPose.makeTranslation(-.236+(i%18)*.020,.809,.116+Math.floor(i/18)*.022);
       keys.setMatrixAt(i,keyPose);
     }
     desk.add(keys);
     bx(.23,.004,.22,rubber,.35,.793,.16,desk);
     const mouse=mk(new THREE.SphereGeometry(.05,14,8),housing,.35,.811,.16,desk);
     mouse.scale.set(.64,.44,1.0);
   }
 }
}
function buildEnv(){
 const GAL=sm(0xb9c1c8,{metalness:.7,roughness:.35}),EPX=sm(0xb8c3c9,{roughness:.55}),GRY=sm(0x8a959d),WH=sm(0xf2f4f5,{roughness:.4}),GLS=new THREE.MeshPhysicalMaterial({color:0xdfefff,transparent:true,opacity:.22,roughness:.05,metalness:0,depthWrite:false});
 // pavimento del capannone davanti all'impianto
 const fl=mk(new THREE.PlaneGeometry(35,9.6),EPX,-.5,.004,9.6);fl.rotation.x=-Math.PI/2;fl.castShadow=false;
 const line=(x,z,w,d,c)=>{const m=mk(new THREE.PlaneGeometry(w,d),sm(c,{roughness:.5}),x,.007,z);m.rotation.x=-Math.PI/2;m.castShadow=false;return m};
 /* Pedestrian-lane boundaries: one yellow pair (z 5.0 / 7.4) in sim/art-shell.js artFloors; the former inner green pair is gone. */
 // ---- MAGAZZINO MATERIE PRIME ----
 const hz=cvT(128,32,(x,w,h)=>{x.fillStyle='#f2c200';x.fillRect(0,0,w,h);x.fillStyle='#111';for(let i=-32;i<w+32;i+=32){x.beginPath();x.moveTo(i,h);x.lineTo(i+16,h);x.lineTo(i+32,0);x.lineTo(i+16,0);x.fill()}});hz.wrapS=THREE.RepeatWrapping;hz.repeat.set(6,1);
 const zone=(x0,z0,x1,z1,col,tex)=>{for(const [a,b,w,d] of[[ (x0+x1)/2,z0,x1-x0,.12],[(x0+x1)/2,z1,x1-x0,.12],[x0,(z0+z1)/2,.12,z1-z0],[x1,(z0+z1)/2,.12,z1-z0]]){const m=mk(new THREE.PlaneGeometry(w,d),tex?new THREE.MeshStandardMaterial({map:tex,roughness:.6}):sm(col),a,.008,b);m.rotation.x=-Math.PI/2;m.castShadow=false}};
 const floorTxt=(t,x,z,col,w=2.6)=>{const m=mk(new THREE.PlaneGeometry(w,w*.25),new THREE.MeshStandardMaterial({map:signTex(t,'rgba(0,0,0,0)',col),transparent:true,roughness:.6}),x,.009,z);m.rotation.x=-Math.PI/2;m.castShadow=false};
 const PAL=sm(0x9a7a4e,{roughness:.9});const pallet=(x,z,y=0,g)=>{bx(1.2,.14,.8,PAL,x,y+.07,z,g);return y+.14};
 const drum=(x,y,z,c=0x2a5ea8)=>{const m=cy(.29,.29,.88,sm(c,{roughness:.4,metalness:.3}),x,y+.44,z,null,24);(window.ARTP=window.ARTP||{}).drums=(window.ARTP.drums||[]).concat([m]);return m};/* static drums: ART swaps them for the GLB drum when it loads */
 const sack=(x,y,z,c=0xe8e2cf)=>{const m=bx(.5,.18,.36,sm(c,{roughness:.9}),x,y+.09,z);m.rotation.y=(Math.random()-.5)*.15;return m};
 const ibc=(x,y,z)=>{bx(1.0,1.0,1.0,new THREE.MeshPhysicalMaterial({color:0xf4f4ee,transparent:true,opacity:.8,roughness:.3}),x,y+.62,z);for(const a of[-.5,.5])for(const b of[-.5,.5])cy(.02,.02,1.06,GAL,x+a,y+.62,z+b,null,6)};
 // gabbia QUARANTENA
 const qx0=-13.3,qx1=-10.2,qz0=9.6,qz1=13.4;zone(qx0,qz0,qx1,qz1,0,hz);floorTxt('QUARANTÄNE',(qx0+qx1)/2,qz0+.6,'#b88a00',2.8);
 const mesh=cvT(64,64,(x,w,h)=>{x.fillStyle='#000';x.fillRect(0,0,w,h);x.strokeStyle='#fff';x.lineWidth=3;for(let i=0;i<=w;i+=16){x.beginPath();x.moveTo(i,0);x.lineTo(i,h);x.moveTo(0,i);x.lineTo(w,i);x.stroke()}});mesh.wrapS=mesh.wrapT=THREE.RepeatWrapping;
 const fm=(w)=>{const t=mesh.clone();t.needsUpdate=true;t.repeat.set(w*5,11);return new THREE.MeshStandardMaterial({color:0xf2c200,alphaMap:t,alphaTest:.5,side:THREE.DoubleSide,metalness:.4,roughness:.5})};
 const YP=sm(0xf2c200,{metalness:.3,roughness:.5});
 for(const [x,z,w,ry] of[[(qx0+qx1)/2,qz0,qx1-qx0-1.4,0],[qx0,(qz0+qz1)/2,qz1-qz0,Math.PI/2],[qx1,(qz0+qz1)/2,qz1-qz0,Math.PI/2],[(qx0+qx1)/2,qz1,qx1-qx0,0]]){const p=mk(new THREE.PlaneGeometry(w,2.2),fm(w),x+(z===qz0?.7:0),1.1,z);p.rotation.y=ry;p.castShadow=false}
 for(const [x,z] of[[qx0,qz0],[qx1,qz0],[qx0,qz1],[qx1,qz1],[qx0+1.4,qz0],[qx0,(qz0+qz1)/2],[qx1,(qz0+qz1)/2]])bx(.06,2.25,.06,YP,x,1.12,z);
 plane(signTex('QUARANTÄNE · nur QA','#f2c200','#111',1024,128),2.6,.33,(qx0+qx1)/2+.4,2.45,qz0,0);plane(signTex('QUARANTÄNE · nur QA','#f2c200','#111',1024,128),2.8,.35,(qx0+qx1)/2,2.45,qz1+.02,0);
 let y=pallet(-12.5,10.6);for(let i=0;i<6;i++)sack(-12.75+(i%2)*.52,y+Math.floor(i/2)*.19,10.45+(i%3===2?.3:0),0xe8e2cf);lotLabel('PNP-2312','p-Nitrofenolo',null,-12.5,y+.45,11.03,0);
 y=pallet(-11.0,10.6);drum(-11.3,y,10.6,0x2a5ea8);drum(-10.7,y,10.6,0x2a5ea8);lotLabel('AA-2311','Anidride acetica',null,-11.0,y+.55,10.92,0,.36);
 y=pallet(-12.4,12.6);for(let i=0;i<4;i++)sack(-12.65+(i%2)*.52,y+Math.floor(i/2)*.19,12.6,0x2b2b2b);lotLabel('CA-2305','Carbone attivo',null,-12.4,y+.42,13.03,0,.36);
 // area RESPINTO
 zone(-9.9,11.9,-8.3,13.4,0xb42318);floorTxt('ZURÜCKGEWIESEN',-9.1,12.15,'#b42318',1.5);y=pallet(-9.1,12.8);for(let i=0;i<2;i++)sack(-9.3+i*.45,y,12.8,0xdfe8f0);lotLabel('DIT-2310','Sodio ditionito',null,-9.1,y+.3,13.23,0,.34);
 // area RILASCIATO con scaffale
 zone(-7.9,9.6,-2.9,13.4,0x2e9e57);floorTxt('FREIGEGEBEN',-5.4,9.95,'#1f7a3a',2.6);
 const UP=sm(0x2f5d8a,{metalness:.4,roughness:.5}),BM=sm(0xe0731b,{metalness:.3,roughness:.5});
 for(const x of[-7.7,-5.4,-3.1])for(const z of[12.0,13.1])bx(.08,4.2,.08,UP,x,2.1,z);
 for(const yy of[.15,1.55,2.95])for(const z of[12.0,13.1]){bx(4.6,.1,.06,BM,-5.4,yy,z)}
 const shelf=(x,yy,kind,code,mat)=>{const y0=pallet(x,12.55,yy+.05);if(kind==='drum'){drum(x-.3,y0,12.55);drum(x+.3,y0,12.55)}else if(kind==='ibc')ibc(x,y0,12.55);else for(let i=0;i<6;i++)sack(x-.26+(i%2)*.52,y0+Math.floor(i/2)*.19,12.55,kind==='dark'?0x2b2b2b:0xe8e2cf);lotLabel(code,mat,null,x,y0+.35,12.98,0,.36)};
 shelf(-6.55,.15,'sack','PNP-2311','p-Nitrofenolo');shelf(-4.25,.15,'drum','AA-2310','Anidride acetica');shelf(-6.55,1.55,'dark','CA-2310','Carbone attivo');shelf(-4.25,1.55,'sack','DIT-2308','Sodio ditionito');shelf(-6.55,2.95,'sack','APAP-2310','Seme di paracetamolo');shelf(-4.25,2.95,'drum','CAT-2309','Catalizzatore Pd/C');
 plane(signTex('ROHSTOFFLAGER','#2f5d8a','#fff',1024,128),3.2,.4,-8.2,3.4,8.6,0);
 ENV.pts.quar=[new THREE.Vector3(-10.4,1.0,12.0),new THREE.Vector3(-9.2,2.3,17.2)];
 // muletto
 {const g=new THREE.Group();g.position.set(-8.2,0,7.9);g.rotation.y=-.5;scene.add(g);const Y=sm(0xf2b600,{roughness:.45,metalness:.2}),K=sm(0x1d1f21,{roughness:.7});
  bx(1.0,.6,1.6,Y,0,.55,0,g);bx(.9,.5,.5,K,0,1.0,-.55,g);for(const [a,b] of[[-.45,.55],[.45,.55],[-.45,-.55],[.45,-.55]]){const w=cy(.24,.24,.18,K,a,.25,b,g,16);w.rotation.z=Math.PI/2}
  for(const a of[-.42,.42]){bx(.05,2.0,.05,K,a,1.25,-.75,g);bx(.05,2.2,.05,K,a,1.1,.85,g)}bx(.9,.05,.05,K,0,2.2,.05,g);bx(.95,.05,1.65,K,0,2.24,.05,g);bx(.3,.4,.3,sm(0x333333),0,1.0,.1,g);
  for(const a of[-.25,.25])bx(.1,.04,1.0,sm(0x555555,{metalness:.6}),a,.12,1.35,g);bx(.95,1.3,.06,K,0,.8,.95,g);y=pallet(0,1.35,.14,g)}
 // ---- LABORATORIO IPC ----
 {const x0=-2.2,x1=2.8,z0=7.6,z1=12.2;bx(x1-x0,.012,z1-z0,sm(0xdfe6ea),(x0+x1)/2,.007,(z0+z1)/2);bx(x1-x0,.25,.1,WH,(x0+x1)/2,.13,z1);
  for(const [ga,gb] of [[x0,-.8],[.8,x1]]){const gw=mk(new THREE.PlaneGeometry(gb-ga,3),GLS,(ga+gb)/2,1.5,z0);gw.castShadow=false}for(const dx of[-.8,.8])bx(.08,2.3,.08,GRY,dx,1.15,z0);bx(1.68,.08,.08,GRY,0,2.3,z0);for(const x of[x0,x1]){const s=mk(new THREE.PlaneGeometry(z1-z0,3),GLS,x,1.5,(z0+z1)/2);s.rotation.y=Math.PI/2;s.castShadow=false;bx(.06,3,.06,GRY,x,1.5,z0)}
  bx(x1-x0,.08,.06,GRY,(x0+x1)/2,3,z0);const LB=new THREE.Group();scene.add(LB);ARTP.labBench=LB;bx(3.6,.05,.75,sm(0x2c3a44,{roughness:.3}),.3,.92,11.6,LB);bx(3.6,.88,.7,WH,.3,.45,11.6,LB);
  bx(1.3,2.2,.85,WH,-1.4,1.1,11.55);mk(new THREE.PlaneGeometry(1.1,.8),GLS,-1.4,1.25,11.12).castShadow=false;bx(1.1,.06,.06,GRY,-1.4,.85,11.12);
  for(let i=0;i<3;i++){bx(.5,.3,.55,sm(0xe9e4d6),.9,1.1+i*.3,11.55,LB);bx(.18,.12,.01,sm(0x203040,{emissive:0x0a2030}),.9,1.12+i*.3,11.27,LB)}
  for(let i=0;i<8;i++)cy(.035,.035,.14,sm(0x8a4b12,{roughness:.2,transparent:true,opacity:.85}),.05+(i%4)*.1,1.02,11.4+Math.floor(i/4)*.12,LB,10);
  plane(signTex('IPC-LABOR','#2f5d8a','#fff',768,128),2.2,.37,(x0+x1)/2,3.25,z0,0);person(0xf4f6f8,1.6,10.9,Math.PI,0,0xffffff)}
 // ---- SALA CONTROLLO (vetrata verso l'impianto, aperta verso chi guarda) ----
 {const x0=4.2,x1=11.2,z0=7.6,z1=12.2,xc=(x0+x1)/2;bx(x1-x0,.012,z1-z0,sm(0x55606a,{roughness:.8}),xc,.007,(z0+z1)/2);bx(x1-x0,.25,.1,sm(0xe7ebee),xc,.13,z1);
  const gw=mk(new THREE.PlaneGeometry(x1-x0,2.0),GLS,xc,2.0,z0);gw.castShadow=false;bx(x1-x0,1.0,.1,sm(0xe7ebee),xc,.5,z0);bx(x1-x0,.1,.08,GRY,xc,3,z0);
  /* Closed, wall-mounted illustrative fire-hose cabinet. The opaque structural bay supports it;
     it does not project across the glass or obstruct the marked pedestrian lane. */
  bx(.96,2.0,.12,sm(0xdce0e2,{roughness:.82}),7.0,2.0,z0);
  const hc=new THREE.Group();hc.name='corridor-fire-hose-cabinet';hc.position.set(7.0,1.26,7.465);scene.add(hc);
  const red=sm(0xa9252b,{roughness:.72,metalness:.06}),edge=sm(0x6e2025,{roughness:.8});
  bx(.66,.68,.15,edge,0,0,0,hc);bx(.62,.64,.025,red,0,0,-.086,hc);
  bx(.026,.12,.018,sm(0x222a30,{roughness:.7}),.245,-.02,-.11,hc);
  const hs=signTex('LÖSCHSCHLAUCH','#a9252b','#ffffff',512,128);plane(hs,.46,.115,0,.19,-.104,Math.PI,hc);
  bx(.1,3,z1-z0,sm(0xe7ebee),x0,1.5,(z0+z1)/2);const s2=mk(new THREE.PlaneGeometry(z1-z0,3),GLS,x1,1.5,(z0+z1)/2);s2.rotation.y=Math.PI/2;s2.castShadow=false;bx(.08,3,.08,GRY,x1,1.5,z0);bx(.08,3,.08,GRY,x0,1.5,z0);
  dcsDisplays.length=0;
  bx(.06,1.16,2.1,sm(0x26333c),x0+.07,1.9,(z0+z1)/2);
  dcsDisplay(0,1.96,1.10,x0+.104,1.9,(z0+z1)/2,Math.PI/2,scene);
  buildControlRoomDesks(xc);
  dcsDisplayUpdate();
  for(const dz of [8.7,10.5])for(let i=0;i<2;i++){
   const cx=xc-.9+i*2.4;
   cy(.25,.25,.06,sm(0x222831),cx,.5,dz+.6,null,16);
   bx(.45,.5,.06,sm(0x222831),cx,.8,dz+.85);
   cy(.03,.03,.45,GAL,cx,.25,dz+.6,null,8);
  }
  person(0x2f5d8a,xc-.9,9.35,Math.PI,0,0xf2c200);plane(signTex('LEITWARTE','#16191c','#fff',768,128),2.6,.37,xc,3.25,z0,0)}
 // ---- ACCESSO / SPOGLIATOIO ----
 {bx(2.0,3,.12,sm(0xe7ebee),16.2,1.5,8.2);bx(1.2,.8,.12,sm(0xe7ebee),14.6,2.6,8.2);plane(signTex('GARDEROBE · PSA','#2f5d8a','#fff',1024,128),3.0,.38,15.2,2.6,8.13,Math.PI);
  const ppe=cvT(256,256,(x,w,h)=>{x.fillStyle='#fff';x.fillRect(0,0,w,h);x.fillStyle='#1d5fb0';x.beginPath();x.arc(128,110,90,0,7);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(128,118,44,Math.PI,0);x.fill();x.fillRect(74,116,108,14);x.fillStyle='#111';x.font='700 26px Arial';x.textAlign='center';x.fillText('HELM',128,235)});
  for(let i=0;i<3;i++)plane(ppe,.32,.32,15.8+i*.38,1.5,8.13,Math.PI);
  /* no green AUSGANG sign over this door: seen from the corridor it pointed escape routes into a dead-end room */}
 // ---- CONDOTTE HVAC ----
 for(let f=0;f<3;f++){const yy=FLY[f]+3.93;bx(34.5,.3,.45,GAL,-.5,yy,-4.0).castShadow=false;for(let x=-16;x<16;x+=4.5){bx(.5,.08,.5,sm(0xdde2e6),x,yy-.19,-3.75).castShadow=false}}
 // ---- OPERATORI ----
 person(0xf4f6f8,-12.4,1.9,Math.PI*.85,0,0xffffff);person(0x2f5d8a,-9.2,7.2,-.8,0,0xf2c200);person(0xf4f6f8,-1.2,1.4,Math.PI*.9,FLY[2],0xffffff);person(0xf4f6f8,12.0,1.8,Math.PI,FLY[1],0xffffff);
 // ---- ESTERNO: parco serbatoi, azoto, torre di raffreddamento, montagne ----
 const asp=mk(new THREE.PlaneGeometry(50,60),sm(0x5d6266,{roughness:.95}),43,.003,0);asp.rotation.x=-Math.PI/2;asp.castShadow=false;for(let z=-25;z<28;z+=3){line(21,z,.12,1.6,0xf0f0f0)}
 bx(.3,.8,10.5,sm(0xc9c9c4),24,.4,-1);bx(.3,.8,10.5,sm(0xc9c9c4),33,.4,-1);bx(9.3,.8,.3,sm(0xc9c9c4),28.5,.4,-6.1);bx(9.3,.8,.3,sm(0xc9c9c4),28.5,.4,4.1);
 for(let i=0;i<4;i++){const tx=26+(i%2)*4.6,tz=-3.6+Math.floor(i/2)*5.2;cy(1.5,1.5,6.2,sm(0xeef0f1,{roughness:.4,metalness:.2}),tx,3.1,tz,null,32);mk(new THREE.SphereGeometry(1.5,24,10,0,Math.PI*2,0,Math.PI/2),sm(0xeef0f1,{roughness:.4}),tx,6.2,tz).scale.y=.25;
  plane(signTex(`T-90${i+1} · LÖSUNGSMITTEL`,'#fff','#16191c',512,96),1.6,.3,tx,2.6,tz+1.52,0)}
 {const nx=36.5,nz=7;for(let i=0;i<4;i++)cy(.06,.06,1.2,GAL,nx+Math.cos(i*1.57)*1.0,.6,nz+Math.sin(i*1.57)*1.0,null,8);cy(1.15,1.15,8.5,sm(0xf7f8f8,{roughness:.35}),nx,5.4,nz,null,32);plane(signTex('FLÜSSIGSTICKSTOFF · N₂','#fff','#2f5d8a',512,96),1.7,.32,nx,3,nz+1.17,0);
  for(let i=0;i<6;i++)for(let j=0;j<2;j++){bx(.06,3.2,.5,GAL,nx-3+i*.32,1.7,nz+j*.9-.4);}}
 {bx(5,4,5,sm(0x8d9aa3,{metalness:.3,roughness:.5}),40,2,-8);cy(1.8,1.9,1.4,sm(0x6c7880,{metalness:.3}),40,4.7,-8,null,28);}
 for(let x=17.5;x<24;x+=2.2){bx(.18,6,.18,sm(0x56636e,{metalness:.35}),x,3,-2.5);bx(.18,6,.18,sm(0x56636e,{metalness:.35}),x,3,-1.3)}
 [0xc5ccd2,0x4f8f5f,0x8d969c,0xd0782a].forEach((c,i)=>{const p=cy(.08,.08,7,sm(c,{metalness:.5,roughness:.4}),20.8,6.1,-2.4+i*.3,null,10);p.rotation.z=Math.PI/2});
 // edifici vicini
 for(const [x,z,w,h,d,c] of[[34,-24,22,14,10,0xd5dade],[-6,-30,30,18,12,0xc9cfd4],[52,14,10,9,20,0xd9dcdf],[-40,-8,12,12,26,0xcfd4d8]]){bx(w,h,d,sm(c,{roughness:.8}),x,h/2,z);for(let k=0;k<Math.floor(w/3);k++)bx(1.6,1.1,.05,sm(0x9fb6c8,{metalness:.4,roughness:.15}),x-w/2+2+k*3,h*.6,z+d/2+.03)}
 // cielo e montagne
 const sky=cvT(8,512,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#8fb6dc');g.addColorStop(.6,'#cfe0ee');g.addColorStop(1,'#e8eef2');x.fillStyle=g;x.fillRect(0,0,w,h)});scene.background=sky;
 const mtn=(seed)=>cvT(2048,512,(x,w,h)=>{x.clearRect(0,0,w,h);const layer=(base,amp,col,snow,k)=>{x.fillStyle=col;x.beginPath();x.moveTo(0,h);let yy=base;const P=[];for(let i=0;i<=w;i+=8){yy+=(Math.sin(i*.004*k+seed)+Math.sin(i*.011*k+seed*2)*.6+Math.sin(i*.023+seed*3)*.25)*amp*.05;yy=Math.max(h*.08,Math.min(h*.85,yy));P.push([i,yy]);x.lineTo(i,yy)}x.lineTo(w,h);x.fill();if(snow){x.fillStyle='rgba(255,255,255,.85)';P.forEach(([px,py])=>{if(py<h*.3)x.fillRect(px,py,8,(h*.3-py)*.6)})}};
  layer(h*.35,60,'#8d9fb0',true,1);layer(h*.55,40,'#6f8396',false,1.7);layer(h*.75,25,'#566a5c',false,2.3)});
 for(const [x,z,ry,s] of[[0,-160,0,1.2],[190,10,-Math.PI/2,7],[-190,10,Math.PI/2,3]]){const m=new THREE.Mesh(new THREE.PlaneGeometry(420,105),new THREE.MeshBasicMaterial({map:mtn(s),transparent:true,fog:false,depthWrite:false}));m.position.set(x,45,z);m.rotation.y=ry;scene.add(m)}
 if(scene.fog){scene.fog.near=70;scene.fog.far=260;scene.fog.color.set(0xdde6ee)}
 // ---- CARTELLINI DI STATO E BOLLINI DI TARATURA ----
 const OFF={reac:v=>v.R+.45,filt:()=>.6,cent:()=>1.0,nut:()=>1.15,dry:()=>1.25,pack:()=>.95,dose:()=>.5,tank:()=>.95,wb:()=>1.6};
 const cal=cvT(256,256,(x,w,h)=>{x.fillStyle='#1f7a3a';x.beginPath();x.arc(128,128,124,0,7);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(128,128,104,0,7);x.fill();x.fillStyle='#1f7a3a';x.textAlign='center';x.font='800 44px Arial';x.fillText('KALIBRIERT',128,98);x.font='700 28px Arial';x.fillText('gültig bis',128,142);x.font='800 40px Arial';x.fillText('03.2027',128,190)});
 for(const id in E){const v=E[id],s=VIS[id];if(!s)continue;const o=(OFF[v.type]||(()=>1))(v),y0=FLY[v.fl]+1.55;let px=s.x-.35,pz=(s.z||0)+o;if(id==='D1'){pz=(s.z||0)-.55;px=s.x+.6}
  const tag=plane(labTex('GEREINIGT','#1f7a3a','#fff',['']),.5,.33,px,y0,pz,0);tag.castShadow=false;const cl=plane(cal,.17,.17,px-.17,y0-.29,pz,0);cl.castShadow=false;
  bx(.01,.35,.01,sm(0x333333),px,y0+.33,pz-.01).castShadow=false;ENV.tags[id]={tag,st:null,pos:new THREE.Vector3(px,y0,pz),cal:new THREE.Vector3(px-.17,y0-.29,pz)}}
}
function eqState(){const A2=(ST.find(x=>x.id==='A2')||{}).done,J5=(ST.find(x=>x.id==='J5')||{}).done;return J5?'D':A2?'U':'P'}
let envLang='it';function updEnv(){const st0=eqState();if(envLang!==LANG){envLang=LANG;LOTL.forEach(o=>{o.m.material.map.dispose();o.m.material.map=lotTex(o.code,o.mat);o.m.material.needsUpdate=true});for(const id in ENV.tags)ENV.tags[id].st=null}for(const id in ENV.tags){const g=ENV.tags[id];const st=(typeof FLD!=='undefined'&&FLD.on&&FLD.tag[id])?FLD.tag[id]+(FLD.tagInfo[id]||{}).valid:st0;if(g.st===st)continue;g.st=st;const nm=E[id].name.split(' · ')[0];
  const N=tr(nm),k=st[0],ti=(typeof FLD!=='undefined'&&FLD.tagInfo[id])||{clean:'01.12.2026',valid:'08.12.2026',by:'OP3'};const tex=k==='P'?labTex(tr('PULITO'),'#1f7a3a','#fff',[N,`${tr('Pulito il')} ${ti.clean} · ${ti.by}`,`${tr('Valido fino al')} ${ti.valid}`]):k==='U'?labTex(tr('IN USO'),'#2d6fb4','#fff',[N,`${tr('Prodotto')}: ${tr('Paracetamolo')}`,`${tr('Lotto')} SIM-0001`]):labTex(tr('DA PULIRE'),'#b42318','#fff',[N,`${tr('Lotto')} SIM-0001 ${tr('terminato')}`,tr('Non usare prima della pulizia')]);
  const m=g.tag.material;if(m.map)m.map.dispose();m.map=tex;m.needsUpdate=true}}
function flyTo(key){if(!cam)return;if(typeof VIEW!=='undefined'&&VIEW==='fp'){wayTo(key.replace(/^cal:/,'cal:'));return}let tg=null,pb=null;
 if(key.startsWith('tag:')||key.startsWith('cal:')){const id=key.slice(4),g=ENV.tags[id];if(!g)return;tg=(key[0]==='t'?g.pos:g.cal).clone();pb=tg.clone().add(new THREE.Vector3(.5,.25,1.7))}
 else if(key==='quar'){[tg,pb]=ENV.pts.quar.map(v=>v.clone())}else if(key==='pal'&&MFX.ST1){tg=MFX.ST1.g.position.clone().add(new THREE.Vector3(0,.5,0));pb=tg.clone().add(new THREE.Vector3(1.4,1.2,2.6))}
 else if(E[key]){focusEq(key);return}
 if(!tg)return;$('#fol').checked=false;follow=false;camTween={t0:performance.now(),a:ctl.target.clone(),b:tg,pa:cam.position.clone(),pb}}

/* V3 lesson gauges: cached materials and dial/plate textures (German labels) */
function sealMat(k){const C=sealMat.c||(sealMat.c={});if(!C[k])C[k]=k==='glass'?new THREE.MeshPhysicalMaterial({color:0xe8f4ff,transparent:true,opacity:.3,roughness:.05,metalness:0,depthWrite:false}):
 k==='liq'?new THREE.MeshStandardMaterial({color:0x2f86c8,roughness:.25,emissive:0x0b2f4c,emissiveIntensity:.5}):new THREE.MeshStandardMaterial({color:0xd0202a,roughness:.5,emissive:0x400000});return C[k]}
function dialTex(unit,a,b,lo,hi,lbl){const key=[unit,a,b,lo,hi,lbl].join('|'),C=dialTex.c||(dialTex.c={});if(C[key])return C[key];const cv=document.createElement('canvas');cv.width=cv.height=256;const x=cv.getContext('2d'),c=128,R=112,A0=Math.PI*.75,A1=Math.PI*2.25,ang=v=>A0+(v-a)/(b-a)*(A1-A0);
 x.fillStyle='#f6f6f2';x.beginPath();x.arc(c,c,124,0,7);x.fill();x.lineWidth=14;x.strokeStyle='#2e9a4a';x.beginPath();x.arc(c,c,R-10,ang(lo),ang(hi));x.stroke();x.strokeStyle='#d0202a';x.beginPath();x.arc(c,c,R-10,A0,ang(lo));x.stroke();
 x.strokeStyle='#111';x.fillStyle='#111';x.textAlign='center';x.textBaseline='middle';x.font='700 22px Arial';for(let v=a;v<=b+1e-6;v+=(b-a)/10){const t=ang(v),maj=Math.abs(v-Math.round(v))<1e-6&&Math.round(v)%((b-a)>6?2:1)===0;x.lineWidth=maj?4:2;x.beginPath();x.moveTo(c+Math.cos(t)*(R-(maj?24:16)),c+Math.sin(t)*(R-(maj?24:16)));x.lineTo(c+Math.cos(t)*R,c+Math.sin(t)*R);x.stroke();if(maj)x.fillText(String(Math.round(v)),c+Math.cos(t)*(R-42),c+Math.sin(t)*(R-42))}
 x.font='700 24px Arial';x.fillText(unit,c,c+46);x.font='600 20px Arial';x.fillText(lbl,c,c-40);x.fillStyle='#d0202a';x.font='700 16px Arial';x.fillText('MIN',c+Math.cos(ang(lo))*(R-62),c+Math.sin(ang(lo))*(R-62));
 const nv=(lo+hi)/2;x.strokeStyle='#111';x.lineWidth=6;x.beginPath();x.moveTo(c-Math.cos(ang(nv))*14,c-Math.sin(ang(nv))*14);x.lineTo(c+Math.cos(ang(nv))*(R-20),c+Math.sin(ang(nv))*(R-20));x.stroke();x.beginPath();x.arc(c,c,10,0,7);x.fillStyle='#222';x.fill();
 const t=new THREE.CanvasTexture(cv);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return C[key]=t}
function lgTex(){if(lgTex.t)return lgTex.t;const cv=document.createElement('canvas');cv.width=128;cv.height=164;const x=cv.getContext('2d');x.fillStyle='#f4f4f0';x.fillRect(0,0,128,164);x.strokeStyle='#333';x.lineWidth=4;x.strokeRect(2,2,124,160);
 x.fillStyle='#111';x.font='700 22px Arial';x.textAlign='center';x.fillText('Füllstand',64,30);x.font='600 18px Arial';x.fillText('Thermosiphon',64,54);x.fillStyle='#d0202a';x.fillRect(10,104,108,8);x.font='700 22px Arial';x.fillText('MIN 40 %',64,140);
 const t=new THREE.CanvasTexture(cv);t.encoding=THREE.sRGBEncoding;return lgTex.t=t}

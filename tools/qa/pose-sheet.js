#!/usr/bin/env node
/* Pose sheet of a system-2 character WITHOUT a browser or Blender: the real three r128 mixer, the real state machine of
   sim/chars.js and the real clip library pose the real skeleton; the GLB's own vertices are skinned on the CPU with the GLB's own
   weights and drawn by a small z-buffer rasteriser (texture colour, one light). One tile per moment of the default set:
   standing, walking (four phases), talking (four moments), listening, pointing left/right, turning.
     node tools/qa/pose-sheet.js <character.glb> <out.png> [tile height px, default 560]
   What it is for: skin weights and bind pose of a new or changed character (a torn sleeve, a collapsing shoulder, a hand through
   the thigh show here in a minute), before a browser slot is spent. It is an ASSET check, not gameplay evidence.
   Numbers per moment: largest edge stretch against the bind pose and where it is (a short seam edge between the legs stretching
   six times is normal), the longest length an edge gained (a spike of many centimetres = a vertex bound to the wrong bone),
   share of edges stretched over 1.6x, lowest vertex against the floor.
   Exit 1 when an edge grew by more than 12 cm, more than 1.5 % of the edges are over 1.6x, or a vertex is not finite. */
const fs=require('fs'),path=require('path'),vm=require('vm'),{execFileSync}=require('child_process');
const D=path.join(__dirname,'..','..'),rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const GLB=path.resolve(process.argv[2]||path.join(D,'assets/characters/rbx-alex.glb')),OUT=path.resolve(process.argv[3]||'/tmp/pose-sheet.png'),TH=+process.argv[4]||560,TW=Math.round(TH*.7);
const src=rd('sim/chars.js'),a=src.indexOf('/* ================= CHARACTER SYSTEM 2'),b=src.lastIndexOf('{const wi=worldInit');
const wsrc=rd('sim/world.js'),mover=(()=>{const i=wsrc.indexOf('function npcTick(dt){');let d=0,j=wsrc.indexOf('{',i);for(;j<wsrc.length;j++){if(wsrc[j]==='{')d++;else if(wsrc[j]==='}'&&--d===0)break}return wsrc.slice(i,j+1)})();
const clock={ms:0},c=vm.createContext({console:{log(){},warn(...x){console.error('warn',x.map(String).join(' ').slice(0,300))}},self:{},window:{},performance:{now:()=>clock.ms}});c.self=c;
vm.runInContext(rd('vendor/three.min.js'),c);vm.runInContext(rd('vendor/SkeletonUtils.js'),c);
vm.runInContext('var clamp=(v,a,b)=>Math.max(a,Math.min(b,v));var navFree=()=>true,navClear=()=>true;var NPC={},PL={x:0,y:0,z:30,fl:0,ry:0,vx:0,vz:0},FLY=[0,4.5,9,13.5],cam={position:new THREE.Vector3(0,1.6,30)};'+mover+';'+src.slice(a,b)+
 ';{const nt=npcTick;npcTick=function(dt){csNpcTick(nt,dt)}};this.X={THREE,CS,NPC,PL,cam,CS_STATES,csLibMake,csPrepare,csAttach,csTick,csSpeech,tick:dt=>npcTick(dt)};',c);
const X=c.X,THREE=X.THREE,CS=X.CS,NPC=X.NPC;
/* ---- the GLB: nodes, skins, meshes, images ---- */
const buf=fs.readFileSync(GLB),jl=buf.readUInt32LE(12),G=JSON.parse(buf.slice(20,20+jl).toString()),BIN=buf.slice(28+jl);
const CT={5120:[Int8Array,1],5121:[Uint8Array,1],5122:[Int16Array,2],5123:[Uint16Array,2],5125:[Uint32Array,4],5126:[Float32Array,4]},NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
function acc(i){const A=G.accessors[i],V=G.bufferViews[A.bufferView],[T,sz]=CT[A.componentType],n=NC[A.type],o=(V.byteOffset||0)+(A.byteOffset||0),st=V.byteStride||sz*n,out=new Float32Array(A.count*n);
 const dv=new DataView(BIN.buffer,BIN.byteOffset+o),rdv={5120:'getInt8',5121:'getUint8',5122:'getInt16',5123:'getUint16',5125:'getUint32',5126:'getFloat32'}[A.componentType],k=A.normalized?1/({5120:127,5121:255,5122:32767,5123:65535}[A.componentType]):1;
 for(let e=0;e<A.count;e++)for(let j=0;j<n;j++)out[e*n+j]=dv[rdv](e*st+j*sz,true)*k;return {d:out,n,count:A.count}}
const joints=new Set(G.skins.flatMap(s=>s.joints)),objs=G.nodes.map((n,i)=>{const o=joints.has(i)?new THREE.Bone():new THREE.Object3D();o.name=THREE.PropertyBinding.sanitizeNodeName(n.name||'');
 if(n.translation)o.position.fromArray(n.translation);if(n.rotation)o.quaternion.fromArray(n.rotation);if(n.scale)o.scale.fromArray(n.scale);return o});
G.nodes.forEach((n,i)=>(n.children||[]).forEach(k=>objs[i].add(objs[k])));const scene=new THREE.Group();for(const i of G.scenes[G.scene||0].nodes)scene.add(objs[i]);
const SK=new THREE.Skeleton(objs.filter(o=>o.isBone));
G.nodes.forEach((n,i)=>{if(n.mesh==null)return;const M=G.meshes[n.mesh],TN=M.extras&&M.extras.targetNames;for(const p of M.primitives){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(G.accessors[p.attributes.POSITION].count*3),3));
  const mat=new THREE.MeshStandardMaterial();mat.name=(G.materials[p.material]||{}).name||'';const m=n.skin!=null?new THREE.SkinnedMesh(g,mat):new THREE.Mesh(g,mat);if(TN){m.morphTargetDictionary={};TN.forEach((t,k)=>{m.morphTargetDictionary[t]=k});m.morphTargetInfluences=TN.map(()=>0)}objs[i].add(m);if(n.skin!=null)m.bind(SK)}});
const J=JSON.parse(rd('assets/characters/clips-f.json')),bb=fs.readFileSync(path.join(D,'assets/characters/clips-f.bin'));X.csLibMake('f',J,bb.buffer.slice(bb.byteOffset,bb.byteOffset+bb.byteLength));
CS.src.alex=X.csPrepare('alex',scene);
const limb=()=>({rotation:{x:0}}),n={id:'trainer',x:0,y:0,z:0,fl:0,ry:0,v:1.35,path:[],to:null,cb:null,face:null,look:false,turn:false,vis:true,ph:0,clip:null,m:{g:new THREE.Group(),LL:limb(),LR:limb(),AR:limb(),AL:limb(),glb:null}};NPC.trainer=n;
const ch=X.csAttach(n,CS.cast.trainer);if(!ch||!ch.v2)throw new Error('character did not attach');
const byName={};ch.root.traverse(o=>{if(o.name&&!(o.name in byName))byName[o.name]=o});
/* textures: decoded once by ffmpeg to raw RGBA, 256 px */
const tmp=fs.mkdtempSync('/tmp/pose-sheet-'),TEX={};
function tex(ti){if(ti==null)return null;const tx=G.textures[ti],im=tx.source!=null?tx.source:((tx.extensions||{}).EXT_texture_webp||{}).source;if(im==null)return null;if(im in TEX)return TEX[im];const I=G.images[im],V=G.bufferViews[I.bufferView],f=path.join(tmp,'i'+im+'.'+(I.mimeType||'image/png').split('/')[1]);
 fs.writeFileSync(f,BIN.slice(V.byteOffset||0,(V.byteOffset||0)+V.byteLength));try{const raw=execFileSync('ffmpeg',['-loglevel','error','-i',f,'-vf','scale=256:256','-f','rawvideo','-pix_fmt','rgba','-'],{maxBuffer:1<<24});return TEX[im]={d:raw,w:256,h:256}}catch(e){return TEX[im]=null}}
const PR=[];G.nodes.forEach((nd,i)=>{if(nd.mesh==null)return;const sk=nd.skin!=null?G.skins[nd.skin]:null,ib=sk?acc(sk.inverseBindMatrices).d:null,jn=sk?sk.joints.map(j=>byName[objs[j].name]):null,host=byName[objs[i].name]||null;
 for(const p of G.meshes[nd.mesh].primitives){const M=G.materials[p.material]||{},R=M.pbrMetallicRoughness||{},P=acc(p.attributes.POSITION),I=p.indices!=null?acc(p.indices).d:null;
  PR.push({name:(G.meshes[nd.mesh].name||'')+'/'+(M.name||''),P:P.d,nv:P.count,I,UV:p.attributes.TEXCOORD_0!=null?acc(p.attributes.TEXCOORD_0).d:null,JN:sk?acc(p.attributes.JOINTS_0).d:null,W:sk?acc(p.attributes.WEIGHTS_0).d:null,ib,jn,host,
   col:R.baseColorFactor||[1,1,1,1],tex:tex(R.baseColorTexture?R.baseColorTexture.index:null),cut:M.alphaMode==='MASK'||/opacity/i.test(M.name||'')?.42:M.alphaMode==='BLEND'?2:0,out:new Float32Array(P.count*3)})}});
/* ---- CPU skinning of one frame ---- */
const m4=new THREE.Matrix4(),mi=new THREE.Matrix4(),E=new Float32Array(16);
function skin(){n.m.g.updateMatrixWorld(true);let low=Infinity,bad=0;
 for(const p of PR){const O=p.out;
  if(p.jn){const MS=p.jn.map((bn,k)=>{mi.fromArray(p.ib,k*16);return m4.multiplyMatrices(bn.matrixWorld,mi).toArray()});
   for(let v=0;v<p.nv;v++){const x=p.P[v*3],y=p.P[v*3+1],z=p.P[v*3+2];let ox=0,oy=0,oz=0,ws=0;for(let k=0;k<4;k++){const w=p.W[v*4+k];if(!w)continue;const e=MS[p.JN[v*4+k]];ws+=w;ox+=w*(e[0]*x+e[4]*y+e[8]*z+e[12]);oy+=w*(e[1]*x+e[5]*y+e[9]*z+e[13]);oz+=w*(e[2]*x+e[6]*y+e[10]*z+e[14])}
    ws=ws||1;O[v*3]=ox/ws;O[v*3+1]=oy/ws;O[v*3+2]=oz/ws;if(!Number.isFinite(ox+oy+oz))bad++;if(O[v*3+1]<low)low=O[v*3+1]}}
  else if(p.host){p.host.matrixWorld.toArray(E);for(let v=0;v<p.nv;v++){const x=p.P[v*3],y=p.P[v*3+1],z=p.P[v*3+2];O[v*3]=E[0]*x+E[4]*y+E[8]*z+E[12];O[v*3+1]=E[1]*x+E[5]*y+E[9]*z+E[13];O[v*3+2]=E[2]*x+E[6]*y+E[10]*z+E[14]}}}
 return {low,bad}}
/* edge lengths in the bind pose (first call) and now */
let BIND=null;function edges(){const L=[];for(const p of PR){if(!p.jn||!p.I)continue;const O=p.out,a=new Float32Array(p.I.length);for(let i=0;i<p.I.length;i+=3)for(let k=0;k<3;k++){const u=p.I[i+k],v=p.I[i+(k+1)%3];a[i+k]=Math.hypot(O[u*3]-O[v*3],O[u*3+1]-O[v*3+1],O[u*3+2]-O[v*3+2])}L.push(a)}return L}
function stretch(){const L=edges();let mx=0,over=0,nE=0,at=null,bl=0,add=0;const SP=PR.filter(p=>p.jn&&p.I);for(let i=0;i<L.length;i++)for(let k=0;k<L[i].length;k++){const b0=BIND[i][k];if(b0<.004)continue;const r=L[i][k]/b0;nE++;if(L[i][k]-b0>add)add=L[i][k]-b0;if(r>mx){mx=r;bl=b0;const v=SP[i].I[k];at=[SP[i].out[v*3]-n.x,SP[i].out[v*3+1],SP[i].out[v*3+2]-n.z]}if(r>1.6)over++}return {max:mx,over:over/(nE||1),at,bl,add}}
/* ---- rasteriser: orthographic, view turned by `yaw` about the vertical, one tile ---- */
const SHOTS=[],COLS=8,IMGW=()=>TW*Math.min(COLS,SHOTS.length),IMGH=()=>TH*Math.ceil(SHOTS.length/COLS);let IMG=null,OX=0,OZ=0;
function draw(tile,yaw,label){const cy=Math.cos(yaw),sy=Math.sin(yaw),S=TH/2.05,zb=new Float32Array(TW*TH).fill(-1e9),x0=(tile%COLS)*TW,y0=Math.floor(tile/COLS)*TH,W=IMG.w;
 for(let y=0;y<TH;y++)for(let x=0;x<TW;x++){const o=((y0+y)*W+x0+x)*3,g=y>TH-(.1*S)?150:205-(y/TH)*22;IMG.d[o]=g;IMG.d[o+1]=g+2;IMG.d[o+2]=g+5}
 const lx=.35,ly=.55,lz=.76;
 for(const p of PR){if(!p.I||p.cut===2)continue;const O=p.out,T=p.tex,U=p.UV,cf=p.col;
  for(let i=0;i<p.I.length;i+=3){const ia=p.I[i],ibb=p.I[i+1],ic=p.I[i+2];const X3=[],Y3=[],Z3=[];
   for(const v of[ia,ibb,ic]){const wx=O[v*3]-OX,wy=O[v*3+1],wz=O[v*3+2]-OZ,vx=wx*cy-wz*sy,vz=wx*sy+wz*cy;X3.push(TW/2+vx*S);Y3.push(TH-.1*S-wy*S);Z3.push(vz)}
   const ax=O[ibb*3]-O[ia*3],ay=O[ibb*3+1]-O[ia*3+1],az=O[ibb*3+2]-O[ia*3+2],bx=O[ic*3]-O[ia*3],by=O[ic*3+1]-O[ia*3+1],bz=O[ic*3+2]-O[ia*3+2];let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;const nl=Math.hypot(nx,ny,nz)||1;nx/=nl;ny/=nl;nz/=nl;
   const vnx=nx*cy-nz*sy,vnz=nx*sy+nz*cy;let sh=Math.abs(vnx*lx+ny*ly+vnz*lz);sh=.38+.62*sh;
   const area=(X3[1]-X3[0])*(Y3[2]-Y3[0])-(X3[2]-X3[0])*(Y3[1]-Y3[0]);if(Math.abs(area)<1e-6)continue;
   const mnx=Math.max(0,Math.floor(Math.min(X3[0],X3[1],X3[2]))),mxx=Math.min(TW-1,Math.ceil(Math.max(X3[0],X3[1],X3[2]))),mny=Math.max(0,Math.floor(Math.min(Y3[0],Y3[1],Y3[2]))),mxy=Math.min(TH-1,Math.ceil(Math.max(Y3[0],Y3[1],Y3[2])));
   for(let y=mny;y<=mxy;y++)for(let x=mnx;x<=mxx;x++){const px=x+.5,py=y+.5,w0=((X3[1]-px)*(Y3[2]-py)-(X3[2]-px)*(Y3[1]-py))/area,w1=((X3[2]-px)*(Y3[0]-py)-(X3[0]-px)*(Y3[2]-py))/area,w2=1-w0-w1;if(w0<0||w1<0||w2<0)continue;
    const z=w0*Z3[0]+w1*Z3[1]+w2*Z3[2],zi=y*TW+x;if(z<=zb[zi])continue;let r=cf[0]*255,g=cf[1]*255,bl=cf[2]*255;
    if(T&&U){let u=w0*U[ia*2]+w1*U[ibb*2]+w2*U[ic*2],v=w0*U[ia*2+1]+w1*U[ibb*2+1]+w2*U[ic*2+1];u-=Math.floor(u);v-=Math.floor(v);const t=(Math.min(T.h-1,Math.floor(v*T.h))*T.w+Math.min(T.w-1,Math.floor(u*T.w)))*4;if(p.cut&&T.d[t+3]/255<p.cut)continue;
     r=Math.pow(T.d[t]/255,2.2)*cf[0];g=Math.pow(T.d[t+1]/255,2.2)*cf[1];bl=Math.pow(T.d[t+2]/255,2.2)*cf[2];r=Math.pow(r,1/2.2)*255;g=Math.pow(g,1/2.2)*255;bl=Math.pow(bl,1/2.2)*255}
    zb[zi]=z;const o=((y0+y)*W+x0+x)*3;IMG.d[o]=Math.min(255,r*sh);IMG.d[o+1]=Math.min(255,g*sh);IMG.d[o+2]=Math.min(255,bl*sh)}}}}
/* ---- the moments ---- */
const frame=dt=>{clock.ms+=dt*1000;X.tick(dt);X.csTick(dt);n.m.g.updateMatrixWorld(true)},run=s=>{for(let t=0;t<s-1e-9;t+=1/60)frame(1/60)};
const halt=()=>{n.path=[];n.to=null;n.cb=null;n.face=null},reset=()=>{halt();X.csSpeech({npc:'trainer',phase:'end'});ch.aim=null;ch.pose=null;n.x=0;n.z=0;n.ry=0;ch.sm=null;ch.vry=0;run(1.2)};
const res=[];let fail=false;const take=(label,yaw)=>{const s=skin();SHOTS.push({label,yaw,ox:ch.sm?ch.sm.px:n.x,oz:ch.sm?ch.sm.pz:n.z,snap:PR.map(p=>p.out.slice())});const st=stretch();res.push({moment:label,state:ch.an.cur,stretchMax:+st.max.toFixed(2),addCm:+(st.add*100).toFixed(1),over16:+(st.over*100).toFixed(2),lowCm:+(s.low*100).toFixed(1),at:st.at?st.at.map(v=>+v.toFixed(2)).join(',')+' bind '+(st.bl*1000).toFixed(0)+' mm':''});if(s.bad||st.add>.12||st.over>.015)fail=true};
n.m.g.updateMatrixWorld(true);skin();BIND=edges();
reset();take('stand',.5);take('stand back',Math.PI-.5);
reset();n.path=[{x:0,y:0,z:40,fl:0}];n.to=n.path[0];n.v=1.35;run(1.5);for(let k=0;k<4;k++){run(.3);take('walk '+(k+1),k%2?1.2:-1.2+0)}
reset();X.csSpeech({npc:'trainer',phase:'start',seconds:40});for(const t of[2,5,6,8]){run(t);take('talk',.35)}
reset();ch.pose='listen';run(4);take('listen',.35);
reset();ch.aim={x:2,y:1.1,z:1.4};run(.45);take('point L',.3);run(.75);take('point L',-.69);
reset();ch.aim={x:-2,y:1.1,z:1.4};run(1.3);take('point R',.69);
reset();n.ry=Math.PI/2;run(.9);take('turn',.4);
IMG={w:IMGW(),h:IMGH(),d:Buffer.alloc(IMGW()*IMGH()*3,200)};SHOTS.forEach((s,i)=>{PR.forEach((p,k)=>p.out.set(s.snap[k]));OX=s.ox;OZ=s.oz;draw(i,s.yaw,s.label)});
const ppm=path.join(tmp,'sheet.ppm');fs.writeFileSync(ppm,Buffer.concat([Buffer.from('P6\n'+IMG.w+' '+IMG.h+'\n255\n'),IMG.d]));execFileSync('ffmpeg',['-y','-loglevel','error','-i',ppm,OUT]);fs.rmSync(tmp,{recursive:true,force:true});
const tris=PR.reduce((s,p)=>s+(p.I?p.I.length/3:0),0);console.log(path.basename(GLB)+': '+PR.length+' primitives, '+tris+' triangles, '+SK.bones.length+' bones -> '+OUT);
for(const r of res)console.log('  '+r.moment.padEnd(11)+r.state.padEnd(10)+' stretch max '+String(r.stretchMax).padEnd(5)+' longest added '+String(r.addCm).padEnd(5)+'cm'+' edges over 1.6x '+String(r.over16).padEnd(5)+'%  lowest vertex '+String(r.lowCm).padEnd(5)+' cm  at '+r.at);
if(fail){console.log('FAIL: an edge grew by more than 12 cm (a vertex on the wrong bone), more than 1.5 % of the edges are stretched over 1.6x, or a vertex is not finite');process.exit(1)}
console.log('PASS: no edge grew by more than 12 cm, under 1.5 % of the edges stretched over 1.6x');

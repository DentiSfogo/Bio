/* Small GLB toolkit for asset scripts (plain Node, no dependency): read a GLB into editable parts, build simple solids, write a GLB,
   write a PNG. Covers what Blender's exporter writes for static props: float32 POSITION / NORMAL / TEXCOORD_0, uint16 or uint32
   indices, embedded images, one scene, flat or nested nodes with translation / rotation / scale. Everything is deterministic. */
'use strict';
const fs=require('fs'),zlib=require('zlib');
const CT={5121:[Uint8Array,1],5123:[Uint16Array,2],5125:[Uint32Array,4],5126:[Float32Array,4]},NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
function readGLB(file){const b=fs.readFileSync(file);if(b.readUInt32LE(0)!==0x46546c67)throw new Error('not a GLB: '+file);
 const jl=b.readUInt32LE(12),J=JSON.parse(b.slice(20,20+jl).toString('utf8')),bin=b.slice(20+jl+8,20+jl+8+b.readUInt32LE(20+jl));
 if(J.extensionsRequired&&J.extensionsRequired.length)throw new Error('extensions not supported: '+J.extensionsRequired);
 const acc=i=>{if(i==null)return null;const a=J.accessors[i],v=J.bufferViews[a.bufferView],[T,sz]=CT[a.componentType],n=NC[a.type],off=(v.byteOffset||0)+(a.byteOffset||0),st=v.byteStride||sz*n,out=new T(a.count*n);
  for(let k=0;k<a.count;k++)for(let c=0;c<n;c++){const o=off+k*st+c*sz;out[k*n+c]=T===Float32Array?bin.readFloatLE(o):T===Uint16Array?bin.readUInt16LE(o):T===Uint32Array?bin.readUInt32LE(o):bin[o]}return out};
 /* vertex colours as float RGB 0..1 (read only: writeGLB does not write them) */
 const rgb=i=>{if(i==null)return null;const a=J.accessors[i],v=acc(i),n=NC[a.type],k=a.componentType===5126?1:a.componentType===5123?65535:255,o=new Float32Array(a.count*3);for(let j=0;j<a.count;j++)for(let c=0;c<3;c++)o[j*3+c]=v[j*n+c]/k;return o};
 const images=(J.images||[]).map(im=>{const v=J.bufferViews[im.bufferView];return {name:im.name,mimeType:im.mimeType,data:Buffer.from(bin.slice(v.byteOffset||0,(v.byteOffset||0)+v.byteLength))}});
 const nodes=J.nodes.map(n=>({name:n.name,t:n.translation?n.translation.slice():[0,0,0],r:n.rotation?n.rotation.slice():[0,0,0,1],s:n.scale?n.scale.slice():[1,1,1],extras:n.extras?{...n.extras}:null,children:n.children?n.children.slice():[],
  prims:n.mesh==null?[]:J.meshes[n.mesh].primitives.map(p=>({pos:acc(p.attributes.POSITION),nrm:acc(p.attributes.NORMAL),uv:acc(p.attributes.TEXCOORD_0),col:rgb(p.attributes.COLOR_0),idx:Uint32Array.from(acc(p.indices)),mat:p.material}))}));
 return {nodes,roots:J.scenes[J.scene||0].nodes.slice(),materials:JSON.parse(JSON.stringify(J.materials||[])),textures:JSON.parse(JSON.stringify(J.textures||[])),samplers:JSON.parse(JSON.stringify(J.samplers||[])),images,extras:JSON.parse(JSON.stringify(J.scenes[J.scene||0].extras||{}))}}
function writeGLB(file,M,generator){const chunks=[];let len=0;const views=[],accs=[],pad=()=>{const p=(4-len%4)%4;if(p){chunks.push(Buffer.alloc(p));len+=p}};
 const view=(buf,target)=>{pad();views.push(Object.assign({buffer:0,byteOffset:len,byteLength:buf.length},target?{target}:{}));chunks.push(buf);len+=buf.length;return views.length-1};
 const accF=(arr,type,mm)=>{const a={bufferView:view(Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength),34962),componentType:5126,count:arr.length/NC[type],type};
  if(mm){const n=NC[type],mn=Array(n).fill(Infinity),mx=Array(n).fill(-Infinity);for(let i=0;i<arr.length;i++){const c=i%n;if(arr[i]<mn[c])mn[c]=arr[i];if(arr[i]>mx[c])mx[c]=arr[i]}a.min=mn;a.max=mx}accs.push(a);return accs.length-1};
 const accI=(idx,nv)=>{const A=nv>65535?Uint32Array.from(idx):Uint16Array.from(idx);accs.push({bufferView:view(Buffer.from(A.buffer,A.byteOffset,A.byteLength),34963),componentType:nv>65535?5125:5123,count:A.length,type:'SCALAR'});return accs.length-1};
 const meshes=[],nodes=M.nodes.map(n=>{const o={name:n.name};if(n.t.some(v=>v))o.translation=n.t.map(Math.fround);if(n.r[0]||n.r[1]||n.r[2]||n.r[3]!==1)o.rotation=n.r.map(Math.fround);if(n.s.some(v=>v!==1))o.scale=n.s.map(Math.fround);
  if(n.extras)o.extras=n.extras;if(n.children&&n.children.length)o.children=n.children;
  if(n.prims.length){meshes.push({name:n.name,primitives:n.prims.map(p=>{const at={POSITION:accF(p.pos,'VEC3',true),NORMAL:accF(p.nrm,'VEC3')};if(p.uv)at.TEXCOORD_0=accF(p.uv,'VEC2');return {attributes:at,indices:accI(p.idx,p.pos.length/3),material:p.mat}})});o.mesh=meshes.length-1}return o});
 const images=M.images.map(im=>({name:im.name,mimeType:im.mimeType,bufferView:view(im.data)}));pad();
 const J={asset:{version:'2.0',generator:generator||'bio tools/pipeline/reactor/glb.js'},scene:0,scenes:[Object.assign({name:'Scene',nodes:M.roots},Object.keys(M.extras||{}).length?{extras:M.extras}:{})],nodes,meshes,materials:M.materials,accessors:accs,bufferViews:views,buffers:[{byteLength:len}]};
 if(images.length){J.images=images;J.textures=M.textures;J.samplers=M.samplers}
 let js=Buffer.from(JSON.stringify(J),'utf8');if(js.length%4)js=Buffer.concat([js,Buffer.alloc(4-js.length%4,0x20)]);const bin=Buffer.concat(chunks),h=Buffer.alloc(12),jh=Buffer.alloc(8),bh=Buffer.alloc(8);
 h.writeUInt32LE(0x46546c67,0);h.writeUInt32LE(2,4);h.writeUInt32LE(12+8+js.length+8+bin.length,8);jh.writeUInt32LE(js.length,0);jh.writeUInt32LE(0x4e4f534a,4);bh.writeUInt32LE(bin.length,0);bh.writeUInt32LE(0x004e4942,4);
 fs.writeFileSync(file,Buffer.concat([h,jh,js,bh,bin]));return {bytes:12+16+js.length+bin.length,tris:M.nodes.reduce((a,n)=>a+n.prims.reduce((s,p)=>s+p.idx.length/3,0),0)}}
/* ---- small vector helpers (arrays) ---- */
const qRot=(q,v)=>{const [x,y,z,w]=q,[a,b,c]=v,ix=w*a+y*c-z*b,iy=w*b+z*a-x*c,iz=w*c+x*b-y*a,iw=-x*a-y*b-z*c;return [ix*w+iw*-x+iy*-z-iz*-y,iy*w+iw*-y+iz*-x-ix*-z,iz*w+iw*-z+ix*-y-iy*-x]};
const qMul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const qInv=q=>[-q[0],-q[1],-q[2],q[3]],norm=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l]},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
/* the rotation that takes +Y to the unit vector d */
const qFromY=d=>{const c=d[1];if(c<-.999999)return [1,0,0,0];const ax=[d[2],0,-d[0]],q=[ax[0],ax[1],ax[2],1+c],l=Math.hypot(q[0],q[1],q[2],q[3]);return q.map(v=>v/l)};
const qAxis=(ax,ang)=>{const s=Math.sin(ang/2),n=norm(ax);return [n[0]*s,n[1]*s,n[2]*s,Math.cos(ang/2)]};
/* ---- solids: {pos,nrm,uv,idx} as plain arrays, Y is the axis of round things ---- */
function solid(){return {pos:[],nrm:[],uv:[],idx:[]}}
function quad(S,a,b,c,d){const n=norm(cross([b[0]-a[0],b[1]-a[1],b[2]-a[2]],[d[0]-a[0],d[1]-a[1],d[2]-a[2]])),i=S.pos.length/3;for(const p of[a,b,c,d]){S.pos.push(p[0],p[1],p[2]);S.nrm.push(n[0],n[1],n[2])}S.uv.push(0,0,1,0,1,1,0,1);S.idx.push(i,i+1,i+2,i,i+2,i+3);return S}
function box(w,h,d,c){const S=solid(),x=w/2,y=h/2,z=d/2,P=(a,b,e)=>[a*x,b*y,e*z];
 quad(S,P(-1,-1,1),P(1,-1,1),P(1,1,1),P(-1,1,1));quad(S,P(1,-1,-1),P(-1,-1,-1),P(-1,1,-1),P(1,1,-1));quad(S,P(1,-1,1),P(1,-1,-1),P(1,1,-1),P(1,1,1));
 quad(S,P(-1,-1,-1),P(-1,-1,1),P(-1,1,1),P(-1,1,-1));quad(S,P(-1,1,1),P(1,1,1),P(1,1,-1),P(-1,1,-1));quad(S,P(-1,-1,-1),P(1,-1,-1),P(1,-1,1),P(-1,-1,1));return c?move(S,c):S}
/* prism / tube along Y from y0 to y1: outer radius r, n sides; ri > 0 makes it a ring (annulus) with an inner wall; smooth side normals unless flat */
function prism(r,y0,y1,n,o){o=o||{};const S=solid(),ri=o.ri||0,flat=o.flat,ph=o.phase||0,ring=(rad,y,ny,inward)=>{const i0=S.pos.length/3;for(let k=0;k<=n;k++){const a=ph+k/n*Math.PI*2,c=Math.cos(a),s=Math.sin(a);S.pos.push(c*rad,y,s*rad);
   if(ny)S.nrm.push(0,ny,0);else S.nrm.push(inward?-c:c,0,inward?-s:s);S.uv.push(k/n,y)}return i0};
 if(flat){for(let k=0;k<n;k++){const a=ph+k/n*Math.PI*2,b=ph+(k+1)/n*Math.PI*2;quad(S,[Math.cos(b)*r,y0,Math.sin(b)*r],[Math.cos(a)*r,y0,Math.sin(a)*r],[Math.cos(a)*r,y1,Math.sin(a)*r],[Math.cos(b)*r,y1,Math.sin(b)*r])}}
 else{const a=ring(r,y0),b=ring(r,y1);for(let k=0;k<n;k++)S.idx.push(a+k,b+k,b+k+1,a+k,b+k+1,a+k+1)}
 if(ri>0){const a=ring(ri,y0,0,true),b=ring(ri,y1,0,true);for(let k=0;k<n;k++)S.idx.push(a+k,b+k+1,b+k,a+k,a+k+1,b+k+1)}
 for(const [y,ny] of[[y1,1],[y0,-1]]){if(o.open)break;const a=ring(r,y,ny);if(ri>0){const b=ring(ri,y,ny);for(let k=0;k<n;k++)ny>0?S.idx.push(a+k,b+k,b+k+1,a+k,b+k+1,a+k+1):S.idx.push(a+k,b+k+1,b+k,a+k,a+k+1,b+k+1)}
  else{const c=S.pos.length/3;S.pos.push(0,y,0);S.nrm.push(0,ny,0);S.uv.push(.5,.5);for(let k=0;k<n;k++)ny>0?S.idx.push(c,a+k+1,a+k):S.idx.push(c,a+k,a+k+1)}}
 return S}
function torus(R,r,n,m,y){const S=solid();for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a);for(let j=0;j<=m;j++){const b=j/m*Math.PI*2,cb=Math.cos(b),sb=Math.sin(b);S.pos.push((R+r*cb)*ca,(y||0)+r*sb,(R+r*cb)*sa);S.nrm.push(cb*ca,sb,cb*sa);S.uv.push(i/n,j/m)}}
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=i*(m+1)+j,b=a+m+1;S.idx.push(a,a+1,b,b,a+1,b+1)}return S}
/* pipe bend: a quarter (or any angle) of a torus in the XY plane, from the +X end turning towards +Y; centre line radius R, pipe radius r */
function bend(R,r,ang,n,m){const S=solid();for(let i=0;i<=n;i++){const a=i/n*ang,ca=Math.cos(a),sa=Math.sin(a);for(let j=0;j<=m;j++){const b=j/m*Math.PI*2,cb=Math.cos(b),sb=Math.sin(b);S.pos.push((R+r*cb)*ca-R,(R+r*cb)*sa,r*sb);S.nrm.push(cb*ca,cb*sa,sb);S.uv.push(i/n,j/m)}}
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=i*(m+1)+j,b=a+m+1;S.idx.push(a,b,a+1,b,b+1,a+1)}return S}
/* part of a tube wall along Y (a guard, a half shell): from angle a0 to a1, drawn from both sides by a double-sided material */
function arc(r,y0,y1,a0,a1,n){const S=solid();for(let k=0;k<=n;k++){const a=a0+(a1-a0)*k/n,c=Math.cos(a),s=Math.sin(a);S.pos.push(c*r,y0,s*r,c*r,y1,s*r);S.nrm.push(c,0,s,c,0,s);S.uv.push(k/n,0,k/n,1)}
 for(let k=0;k<n;k++){const i=k*2;S.idx.push(i,i+1,i+3,i,i+3,i+2)}return S}
/* an empty model to build into */
function model(){return {nodes:[],roots:[],materials:[],textures:[],samplers:[{magFilter:9729,minFilter:9987}],images:[],extras:{}}}
function move(S,t){for(let i=0;i<S.pos.length;i+=3){S.pos[i]+=t[0];S.pos[i+1]+=t[1];S.pos[i+2]+=t[2]}return S}
function rotate(S,q){for(let i=0;i<S.pos.length;i+=3){const p=qRot(q,[S.pos[i],S.pos[i+1],S.pos[i+2]]),n=qRot(q,[S.nrm[i],S.nrm[i+1],S.nrm[i+2]]);S.pos[i]=p[0];S.pos[i+1]=p[1];S.pos[i+2]=p[2];S.nrm[i]=n[0];S.nrm[i+1]=n[1];S.nrm[i+2]=n[2]}return S}
function scale(S,s){const inv=[1/s[0],1/s[1],1/s[2]];for(let i=0;i<S.pos.length;i+=3){S.pos[i]*=s[0];S.pos[i+1]*=s[1];S.pos[i+2]*=s[2];const n=norm([S.nrm[i]*inv[0],S.nrm[i+1]*inv[1],S.nrm[i+2]*inv[2]]);S.nrm[i]=n[0];S.nrm[i+1]=n[1];S.nrm[i+2]=n[2]}return S}
function merge(list){const S=solid();for(const s of list){const o=S.pos.length/3;for(const v of s.pos)S.pos.push(v);for(const v of s.nrm)S.nrm.push(v);for(const v of s.uv)S.uv.push(v);for(const v of s.idx)S.idx.push(v+o)}return S}
/* a solid as a primitive of a node, or added to the node's primitive that already has this material */
function addTo(node,S,mat){const p=node.prims.find(q=>q.mat===mat&&q.uv);if(!p){node.prims.push({pos:Float32Array.from(S.pos),nrm:Float32Array.from(S.nrm),uv:Float32Array.from(S.uv),idx:Uint32Array.from(S.idx),mat});return}
 const o=p.pos.length/3,cat=(a,b)=>{const r=new Float32Array(a.length+b.length);r.set(a);r.set(b,a.length);return r},ix=new Uint32Array(p.idx.length+S.idx.length);ix.set(p.idx);for(let i=0;i<S.idx.length;i++)ix[p.idx.length+i]=S.idx[i]+o;
 p.pos=cat(p.pos,S.pos);p.nrm=cat(p.nrm,S.nrm);p.uv=cat(p.uv,S.uv);p.idx=ix}
function bbox(node){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const p of node.prims)for(let i=0;i<p.pos.length;i++){const c=i%3;if(p.pos[i]<lo[c])lo[c]=p.pos[i];if(p.pos[i]>hi[c])hi[c]=p.pos[i]}return {lo,hi}}
/* ---- PNG (8 bit RGB or RGBA, no filter) ---- */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc(buf){let c=0xffffffff;for(let i=0;i<buf.length;i++)c=CRC[(c^buf[i])&255]^(c>>>8);return (c^0xffffffff)>>>0}
function png(w,h,px,ch){ch=ch||3;const raw=Buffer.alloc((w*ch+1)*h);for(let y=0;y<h;y++){raw[y*(w*ch+1)]=0;Buffer.from(px.buffer,px.byteOffset+y*w*ch,w*ch).copy(raw,y*(w*ch+1)+1)}
 const chunk=(t,d)=>{const b=Buffer.alloc(12+d.length);b.writeUInt32BE(d.length,0);b.write(t,4,'ascii');d.copy(b,8);b.writeUInt32BE(crc(b.slice(4,8+d.length)),8+d.length);return b},ih=Buffer.alloc(13);
 ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=ch===4?6:2;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',zlib.deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))])}
module.exports={bend,arc,model,readGLB,writeGLB,qRot,qMul,qInv,qFromY,qAxis,norm,cross,dot,solid,quad,box,prism,torus,move,rotate,scale,merge,addTo,bbox,png};

/* Re-encode the embedded images of a GLB as JPEG at most N px (ffmpeg) and repack the BIN chunk. Geometry, nodes, names and pivots are untouched.
   Used for Scenario-generated hero parts (assets/props/*.glb); the editable source stays in assets/src/*.blend.
     node tools/pipeline/glb-optimise-textures.js <in.glb> <out.glb> [maxPx=512] [quality=4]                                         */
const fs=require('fs'),path=require('path'),cp=require('child_process'),os=require('os');
const [src,dst,mx,qq]=process.argv.slice(2);if(!src||!dst){console.error('usage: in.glb out.glb [maxPx] [quality]');process.exit(2)}
const MAX=+mx||512,Q=+qq||4,b=fs.readFileSync(src),jl=b.readUInt32LE(12),j=JSON.parse(b.slice(20,20+jl).toString()),bo=20+jl+8,bin=b.slice(bo,bo+b.readUInt32LE(20+jl));
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'glbopt-')),img={};
(j.images||[]).forEach((im,i)=>{const bv=j.bufferViews[im.bufferView],raw=bin.slice(bv.byteOffset||0,(bv.byteOffset||0)+bv.byteLength),ext=im.mimeType==='image/png'?'png':'jpg',a=path.join(tmp,'i'+i+'.'+ext),o=path.join(tmp,'o'+i+'.jpg');
 fs.writeFileSync(a,raw);cp.execFileSync('ffmpeg',['-v','error','-y','-i',a,'-vf',`scale='min(${MAX},iw)':-2:flags=lanczos`,'-q:v',String(Q),o]);img[bv===undefined?i:im.bufferView]=fs.readFileSync(o);im.mimeType='image/jpeg'});
const chunks=[];let off=0;const nb=j.bufferViews.map((bv,i)=>{const data=img[i]||bin.slice(bv.byteOffset||0,(bv.byteOffset||0)+bv.byteLength),pad=(4-(off%4))%4;if(pad){chunks.push(Buffer.alloc(pad));off+=pad}
 const o=Object.assign({},bv,{byteOffset:off,byteLength:data.length});chunks.push(data);off+=data.length;return o});
const pad=(4-(off%4))%4;if(pad){chunks.push(Buffer.alloc(pad));off+=pad}j.bufferViews=nb;j.buffers=[{byteLength:off}];
const jb=Buffer.from(JSON.stringify(j)),jp=(4-(jb.length%4))%4,jj=Buffer.concat([jb,Buffer.alloc(jp,0x20)]),bb=Buffer.concat(chunks),h=Buffer.alloc(12),c1=Buffer.alloc(8),c2=Buffer.alloc(8);
h.write('glTF',0);h.writeUInt32LE(2,4);h.writeUInt32LE(12+8+jj.length+8+bb.length,8);c1.writeUInt32LE(jj.length,0);c1.write('JSON',4);c2.writeUInt32LE(bb.length,0);c2.write('BIN\0',4);
fs.writeFileSync(dst,Buffer.concat([h,c1,jj,c2,bb]));fs.rmSync(tmp,{recursive:true});console.log(src,'->',dst,fs.statSync(src).size,'->',fs.statSync(dst).size,'bytes,',(j.images||[]).length,'images')

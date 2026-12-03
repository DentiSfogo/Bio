// Tripo GLB -> game GLB: decode meshopt, weld, simplify, centre pivot below, WebP textures.  Needs (outside the repo): npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
// usage: node proc.mjs in.glb out.glb targetTris [texSize]
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS,EXTTextureWebP} from '@gltf-transform/extensions';
import {dequantize,weld,simplify,textureCompress,prune,dedup,resample,center} from '@gltf-transform/functions';
import {MeshoptDecoder,MeshoptSimplifier,MeshoptEncoder} from 'meshoptimizer';
import sharp from 'sharp';
const [,,inp,out,tris='4000',ts='512']=process.argv;
await MeshoptDecoder.ready;await MeshoptSimplifier.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const doc=await io.read(inp);
let n0=0;for(const m of doc.getRoot().listMeshes())for(const p of m.listPrimitives())n0+=(p.getIndices()?p.getIndices().getCount():p.getAttribute('POSITION').getCount())/3;
await doc.transform(dequantize(),weld({tolerance:1e-4}));
const ratio=Math.min(1,+tris/n0);
if(ratio<1)await doc.transform(simplify({simplifier:MeshoptSimplifier,ratio,error:0.01,lockBorder:false}));
await doc.transform(center({pivot:'below'}));await doc.transform(textureCompress({encoder:sharp,targetFormat:'webp',resize:[+ts,+ts],quality:78}),prune(),dedup());
// drop the meshopt extension flag: the exported file is plain
for(const e of doc.getRoot().listExtensionsUsed())if(e.extensionName==='EXT_meshopt_compression')e.dispose();
let n1=0;for(const m of doc.getRoot().listMeshes())for(const p of m.listPrimitives())n1+=(p.getIndices()?p.getIndices().getCount():p.getAttribute('POSITION').getCount())/3;
const io2=new NodeIO().registerExtensions(ALL_EXTENSIONS);
await io2.write(out,doc);
const bb=(()=>{let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(const m of doc.getRoot().listMeshes())for(const p of m.listPrimitives()){const a=p.getAttribute('POSITION');const t=[0,0,0];for(let i=0;i<a.getCount();i++){a.getElement(i,t);for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],t[k]);mx[k]=Math.max(mx[k],t[k])}}}return {mn,mx}})();
console.log(JSON.stringify({tris0:Math.round(n0),tris1:Math.round(n1),bb,exts:doc.getRoot().listExtensionsUsed().map(e=>e.extensionName)}));

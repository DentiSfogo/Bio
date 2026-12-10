/* Node helper for tests: real three.js r128 + GLTFLoader.parse of a repo GLB with a stubbed image element (geometry, names, materials, node transforms are real).
   const {THREE,loadGlb}=require('./lib-gltf-node.js');  loadGlb('assets/props/reactor.glb') -> Promise<{scene,gltf}>                                  */
const fs=require('fs'),path=require('path'),vm=require('vm'),root=path.join(__dirname,'..','..');
if(!global.THREE){const stub=()=>new Proxy({},{get:(t,k)=>k==='measureText'?()=>({width:100}):k in t?t[k]:()=>{},set:(t,k,v)=>{t[k]=v;return true}});
 global.window=global;global.self=global;
 global.document={createElement:()=>({width:0,height:0,getContext:stub,style:{}}),createElementNS:()=>{const l={};return {addEventListener(e,f){l[e]=f},removeEventListener(){},set src(v){this._s=v;setTimeout(()=>l.load&&l.load({}),1)},get src(){return this._s},width:16,height:16}}};
 global.THREE=require(path.join(root,'vendor','three.min.js'));vm.runInThisContext(fs.readFileSync(path.join(root,'vendor','GLTFLoader.js'),'utf8'))}
function loadGlb(rel){const b=fs.readFileSync(path.join(root,rel));return new Promise((ok,no)=>new global.THREE.GLTFLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'',g=>ok({scene:g.scene,gltf:g}),no))}
module.exports={THREE:global.THREE,loadGlb,root};

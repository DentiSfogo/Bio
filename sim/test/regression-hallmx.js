/* Hall machinery (sim/art-hall-machinery.js): budget and placement, for the procedural vessels and for the generated reactor (assets/props/reactor.glb).
   The pure generator is cut out of the real source and run with the real three.js and GLTFLoader: <=40 merged meshes, <=150k triangles, every item outside
   the walk lanes / WB1 and SPOG boxes / equipment rings, deterministic.                                              node sim/test/regression-hallmx.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const {THREE:T,loadGlb,root}=require('./lib-gltf-node.js'),src=fs.readFileSync(path.join(root,'sim','art-hall-machinery.js'),'utf8');
const cut=src.slice(src.indexOf('const HMX='),src.indexOf('function hmxInit'));
vm.runInThisContext(cut+';globalThis.__h={HMX,hmxMats,hmxGenerate,hmxReactorParts}');const c=globalThis.__h;
let n=0;const ok=(t,f)=>{f();n++;console.log('  ok  '+t)};
const inter=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
const KEEP={'aisle z 2.9..7.5 below 2.6 m':[-18,2.9,17.6,7.5,0,2.6],'WB1 box':[-16.3,-1.0,-10.75,3.35,0,3.6],'SPOG box':[13.2,8.2,17.2,12.4,0,3.05],'stairs':[-17.72,-3.6,-16.48,3.0,0,4.5],
 'ML1 ring':[-7.75,1.25,-5.25,3.15,0,3],'T1 ring':[11.92,-1.38,14.68,1.38,0,3],'S1 ring':[8.9,-.6,10.1,.6,0,3],'block A':[9.4,-2.85,11.2,-1.95,0,3],'block B':[7.45,.28,8.75,1.52,0,3],'block C':[15.05,-3.75,16.55,-2.65,0,3],'column':[-11.66,1.54,-10.94,2.26,0,4.5],'back skids/cabinets':[-18,-5.3,17.6,-4.45,0,3]};
(async()=>{const {scene}=await loadGlb('assets/props/reactor.glb');
const run=w=>{const M=c.hmxMats(T);return c.hmxGenerate(T,M,w?{reactor:c.hmxReactorParts(T,scene,M)}:null)};
for(const w of[false,true]){const tag=w?'GLB reactor: ':'procedural vessels: ',r=run(w);
 ok(tag+'draw calls <= 40',()=>assert(r.stats.calls<=c.HMX.LIMIT.calls,'calls '+r.stats.calls));
 ok(tag+'triangles <= 150k',()=>assert(r.stats.tris<=c.HMX.LIMIT.tris,'tris '+r.stats.tris));
 ok(tag+'4 vessels, 3 pumps, colliders for each',()=>{assert.equal(r.stats.vessels,4);assert.equal(r.stats.pumps,3);assert(r.colliders.length>=8);assert.equal(r.stats.glbVessels,w)});
 ok(tag+'footprints (vessels, pumps, pipe bank) stay out of lanes, boxes and rings',()=>{for(const b of r.bounds)for(const k in KEEP){const f=KEEP[k];assert(!(inter(b,f)&&b[4]<f[5]),'bound '+b.map(v=>+v.toFixed(2))+' hits '+k)}});
 ok(tag+'every collider inside the hall shell and outside the corridor',()=>{for(const q of r.colliders)assert(q[0]>=-18&&q[2]<=17.6&&q[1]>=-4.6&&q[3]<=2.9,'collider '+q.map(v=>+v.toFixed(2)))});
 ok(tag+'colliders (vessel+platform, pumps, pipe bank) do not overlap each other',()=>{for(let i=0;i<r.colliders.length;i++)for(let j=i+1;j<r.colliders.length;j++)assert(!inter(r.colliders[i],r.colliders[j]),'collider '+r.colliders[i].map(v=>+v.toFixed(2))+' overlaps '+r.colliders[j].map(v=>+v.toFixed(2)))});
 ok(tag+'no mesh vertices inside the WB1 box, the aisle volume below 2.6 m or above the deck',()=>{const bad=[];for(const m of r.meshes){const p=m.geometry.attributes.position.array;for(let i=0;i<p.length;i+=3){const x=p[i],y=p[i+1],z=p[i+2];
   if(x>-16.3&&x<-10.75&&z>-1&&z<3.35&&y<3.6)bad.push('wb1');if(z>2.9&&y<2.6)bad.push('aisle '+x.toFixed(1)+','+y.toFixed(1)+','+z.toFixed(1));if(y>4.49)bad.push('above deck')}}assert.equal(bad.length,0,[...new Set(bad)].slice(0,6).join(' | '))});
 ok(tag+'deterministic: second run is identical',()=>{const r2=run(w);assert.equal(JSON.stringify(r2.stats),JSON.stringify(r.stats));assert.equal(JSON.stringify(r2.colliders),JSON.stringify(r.colliders))});
 if(w)ok('GLB vessels: textured stainless keeps uv, painted parts share one vertex-colour material, no internal agitator shaft, vessel bodies inside the hall volume',()=>{
   const acc=r.meshes.filter(m=>m.mat.vertexColors),ss=r.meshes.filter(m=>m.mat.map);assert(acc.length>=1&&ss.length>=1);for(const m of acc)assert(m.geometry.attributes.color);for(const m of ss)assert(m.geometry.attributes.uv.count===m.geometry.attributes.position.count);
   const mm=c.hmxReactorParts(T,scene,c.hmxMats(T));let full=0;scene.traverse(o=>{if(o.isMesh)full++});assert.equal(mm.parts.length,full-1,'only the agitator shaft is dropped');assert(Math.abs(mm.top[1]-2.184)<.02,'top nozzle '+mm.top)});
 console.log('hallmx '+tag+'calls='+r.stats.calls+' tris='+r.stats.tris)}
ok('module is gated by ?hallmx=0 / ?hallrx=0 and makes no wall-clock or random calls',()=>{assert(/get\('hallmx'\)==='0'/.test(src));assert(/get\('hallrx'\)!=='0'/.test(src));assert(!/Math\.random|Date\.now|setInterval|setTimeout/.test(src))});
console.log('hallmx: '+n+' ok')})().catch(e=>{console.error(e);process.exit(1)});

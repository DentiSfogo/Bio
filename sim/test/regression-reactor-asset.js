/* Generated reactor (assets/props/reactor.glb, Scenario Opus 5.5 3D job_EawxtguxLZtr9votJxUDd8uQ, optimised by tools/pipeline/glb-optimise-textures.js).
   Contract for the runtime: the 26 named parts, size and triangle budget, pivots of the four moving parts (agitator shaft, manway cover hinge, bottom handwheel,
   gauge needle) and the pure state binding rxBind of sim/art-reactor.js.                                              node sim/test/regression-reactor-asset.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const {THREE,loadGlb,root}=require('./lib-gltf-node.js');
const F='assets/props/reactor.glb',buf=fs.readFileSync(path.join(root,F));let n=0;const ok=(t,f)=>{f();n++;console.log('  ok  '+t)};
const jl=buf.readUInt32LE(12),J=JSON.parse(buf.slice(20,20+jl).toString());
const NAMES='shell_body head_top cone_bottom jacket_cladding jacket_nozzle_in jacket_nozzle_out leg_1 leg_2 leg_3 leg_4 agitator_motor agitator_gearbox agitator_shaft manway_ring manway_cover sightglass_1 sightglass_2 nozzle_top_1 nozzle_top_2 nozzle_top_3 bottom_outlet_body bottom_outlet_handwheel gauge_body gauge_needle nameplate earth_lug'.split(' ');
const src=fs.readFileSync(path.join(root,'sim','art-reactor.js'),'utf8'),cut=src.slice(src.indexOf('const RX='),src.indexOf('/*RX-END*/'));
vm.runInThisContext(cut+';globalThis.__rx={RX,rxFind,rxBind,rxPivotCheck}');const X=globalThis.__rx;
(async()=>{const {scene}=await loadGlb(F);scene.updateMatrixWorld(true);
 const P={};scene.traverse(o=>{if(NAMES.includes(o.name))P[o.name]=o});
 ok('file <= 1.0 MB, textures JPEG <= 512 px, <= 6 materials',()=>{assert(buf.length<=1000000,'bytes '+buf.length);assert(J.images.every(i=>i.mimeType==='image/jpeg'));for(const im of J.images){const bv=J.bufferViews[im.bufferView],o=20+jl+8+(bv.byteOffset||0),d=buf.slice(o,o+bv.byteLength);let k=2,w=0,h=0;while(k<d.length){if(d[k]!==0xff){k++;continue}const m=d[k+1];if(m>=0xc0&&m<=0xc3){h=d.readUInt16BE(k+5);w=d.readUInt16BE(k+7);break}k+=2+d.readUInt16BE(k+2)}assert(w>0&&w<=512&&h<=512,'image '+w+'x'+h)}assert(J.materials.length<=6)});
 ok('all 26 requested named parts exist exactly once',()=>{for(const k of NAMES)assert(P[k],'missing '+k);assert.equal(J.nodes.filter(x=>NAMES.includes(x.name)).length,26)});
 let tris=0;scene.traverse(o=>{if(o.isMesh)tris+=(o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count)/3});
 ok('triangles <= 20,500 (hall instances it 4x)',()=>assert(tris<=20500,'tris '+tris));
 const box=new THREE.Box3().setFromObject(scene),sz=box.getSize(new THREE.Vector3());
 ok('real-scale: height 3.0 m +-0.05, width <= 2.0 m (jacket nozzles), depth <= 1.7 m, on the floor, centred on the vessel axis',()=>{assert(Math.abs(sz.y-3.0)<.05,'h '+sz.y);assert(sz.x<=2.0&&sz.z<=1.7);assert(Math.abs(box.min.y)<.02);assert(Math.abs((box.min.x+box.max.x)/2)<.05)});
 ok('pivots: shaft on the vessel axis, manway hinge at the cover edge, handwheel and needle centred on their own origin',()=>{const r=X.rxPivotCheck(THREE,scene);for(const k in r)assert(r[k].ok,k+' '+JSON.stringify(r[k]))});
 ok('rxBind: agitator turns only while agitating, valve handwheel eases open/closed, needle follows pressure and clamps',()=>{
  const mk=()=>({rotation:{x:0,y:0,z:0}}),pt={agitator_shaft:mk(),bottom_outlet_handwheel:mk(),gauge_needle:mk(),manway_cover:mk()},st={agit:false,rpm:0,valve:false,P:0};
  X.rxBind(pt,st,.1);assert.equal(pt.agitator_shaft.rotation.y,0);st.agit=true;st.rpm=100;X.rxBind(pt,st,.1);const a1=pt.agitator_shaft.rotation.y;assert(a1>0);X.rxBind(pt,st,.1);assert(pt.agitator_shaft.rotation.y>a1);
  st.agit=false;const a2=pt.agitator_shaft.rotation.y;X.rxBind(pt,st,.5);assert.equal(pt.agitator_shaft.rotation.y,a2);
  st.valve=true;for(let i=0;i<60;i++)X.rxBind(pt,st,.1);assert(Math.abs(pt.bottom_outlet_handwheel.rotation.z-X.RX.WHEEL_OPEN)<.01);st.valve=false;for(let i=0;i<60;i++)X.rxBind(pt,st,.1);assert(Math.abs(pt.bottom_outlet_handwheel.rotation.z)<.01);
  st.P=0;for(let i=0;i<60;i++)X.rxBind(pt,st,.1);const z0=pt.gauge_needle.rotation.z;st.P=3;for(let i=0;i<60;i++)X.rxBind(pt,st,.1);const z3=pt.gauge_needle.rotation.z;st.P=99;for(let i=0;i<60;i++)X.rxBind(pt,st,.1);const zm=pt.gauge_needle.rotation.z;
  assert(z3<z0&&zm<z3,'clockwise sweep');assert(Math.abs((z0-zm)-X.RX.SWEEP)<.01,'sweep '+(z0-zm));assert.equal(pt.manway_cover.rotation.z,0,'no engine state for the manway: stays closed')});
 console.log('reactor asset: '+n+' ok  bytes='+buf.length+' tris='+tris)})().catch(e=>{console.error(e);process.exit(1)});

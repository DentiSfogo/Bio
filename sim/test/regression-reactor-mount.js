#!/usr/bin/env node
/* Reactor GLB mount (sim/art-reactor-mount.js, opt-in ?rxglb=1): the real GLBs (assets/machinery/reactor-hy1.glb, reactor-gl.glb) are parsed with the real
   GLTFLoader (stubbed image element), the module runs in a vm context with stub scene/VIS/E, and the contract is asserted: nothing without the flag, draw calls per
   reactor, merge integrity (no triangle lost), moving parts driven by rxBind from E state only, own tag plate only, section-view clip materials, alignment,
   procedural vessel hidden but liquid + seal glass kept, failure path leaves the procedural reactor visible without console output.
                                                                                                 node sim/test/regression-reactor-mount.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const {THREE,root}=require('./lib-gltf-node.js');
let nOk=0;const bad=[],ok=(name,fn)=>{try{const r=fn();nOk++;console.log('  ok  '+name+(r?'  ['+r+']':''))}catch(e){bad.push(name);console.log('  FAIL '+name+'\n       '+String(e&&e.message||e).split("\n").slice(0,5).join(" / "))}};
const rxSrc=fs.readFileSync(path.join(root,'sim/art-reactor.js'),'utf8').slice(0,fs.readFileSync(path.join(root,'sim/art-reactor.js'),'utf8').indexOf('/*RX-END*/')),
 mSrc=fs.readFileSync(path.join(root,'sim/art-reactor-mount.js'),'utf8'),buf=f=>{const b=fs.readFileSync(path.join(root,'assets/machinery',f));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};
const SPEC={HY1:{f:'reactor-hy1.glb',k:'mach_reactor_hy1',x:-6,R:.62,H:1.1},R1:{f:'reactor-gl.glb',k:'mach_reactor_gl',x:-2.5,R:.85,H:1.4},R2:{f:'reactor-gl.glb',k:'mach_reactor_gl',x:1,R:.85,H:1.4},R3:{f:'reactor-gl.glb',k:'mach_reactor_gl',x:4.5,R:.85,H:1.4}};
const FLY2=8,NF=[]; /* floor 2 of the plant: any number, the module only uses VIS */
/* a fresh page: stub scene.js state (VIS entry with the procedural group, liquid group, seal glass), E, CLIP, ASSET; flag via location.search */
function page(search,asset,csBuf){const log={warn:0,error:0,csBuf:0},con={log(){},warn(){log.warn++},error(){log.error++}};
 const sb={THREE,document:global.document,location:{search},console:con,Math,Promise,Set,Object,Array,String,Error,JSON,URLSearchParams};sb.window=sb;const ctx=vm.createContext(sb);
 vm.runInContext('let worldInit=function(){},worldPost=function(dt){},SECT=true;const CLIP=[],VIS={},E={},ASSET={},ARTP={seal:{}};const scene=new THREE.Scene();const ART={driveFb:new THREE.Group()};function csBuf(v){return __csBuf(v)}',ctx);
 sb.__csBuf=csBuf||(v=>{log.csBuf++;return Promise.resolve(buf(v))});sb.__log=log;
 vm.runInContext(rxSrc+';\n'+mSrc,ctx);
 const ids=Object.keys(SPEC);sb.__ids=ids;sb.__spec=SPEC;
 vm.runInContext(`for(const id of __ids){const sp=__spec[id],g=new THREE.Group();g.position.set(sp.x,0,0);scene.add(g);
  const proc=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial());proc.name='proc-vessel';g.add(proc);const lg=new THREE.Group();lg.name='liquid';g.add(lg);
  const yt=8+.85,h=sp.R*.36,k=sp.R/.8,dy=yt+h,tx=-.45*k,tz=-.32*k,lx=tx+.115*k,lh=.34*k,ly0=dy+.6-lh/2,mk=(n,x,y,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(.02,.02,.02),new THREE.MeshBasicMaterial());m.name=n;m.position.set(x,y,z);g.add(m);return m};
  const liq=mk('seal-liq',lx,ly0,tz);mk('seal-tube',lx,ly0+lh/2,tz);mk('seal-min',lx,ly0+lh*.4,tz);mk('seal-label',lx+.055,ly0+lh*.5,tz+.012);mk('seal-pot',tx,dy+.6,tz);ARTP.seal[id]={liq,y0:ly0,h:lh};
  VIS[id]={g,lg,x:sp.x,z:0,yt,h,R:sp.R,yb:yt-sp.H,drvP:[proc]};E[id]={id,agit:false,rpm:0,valve:false,P:0};ASSET[sp.k]=sp.f}`,ctx);
 if(asset)vm.runInContext(asset,ctx);
 return {ctx,sb,log,run:c=>vm.runInContext(c,ctx)}}
const meshes=o=>{const r=[];o.traverse(x=>{if(x.isMesh)r.push(x)});return r},tris=m=>(m.geometry.index?m.geometry.index.count:m.geometry.attributes.position.count)/3;
(async()=>{
 ok('default (no flag): worldInit/worldPost create, load and hide nothing',()=>{const p=page('?perf=1&rxglb=0');p.run('worldInit();worldPost(1/60)');
  assert.equal(p.run('RXM.on'),false);assert.equal(p.run('Object.keys(RXM.load).length'),0);assert.equal(p.log.csBuf,0,'no fetch/parse');
  assert.equal(p.run('Object.values(VIS).every(s=>s.g.children.length===7&&s.g.children.every(c=>c.visible&&!/^rx-/.test(c.name)))'),true);assert.equal(p.run('scene.children.length'),4,'only the four vessel groups');assert.equal(p.run('RXM.pending'),null);return 'flag off'});
 ok('rxmFlag only accepts rxglb=1',()=>{const p=page('');for(const [q,w] of[['',false],['?rxglb=1',true],['?a=1&rxglb=1',true],['?rxglb=1&b=2',true],['?rxglb=0',false],['?rxglb=10',false],['?xrxglb=1',false]])assert.equal(p.run(`rxmFlag(${JSON.stringify(q)})`),w,q)});
 const P=page('?rxglb=1');P.run('worldInit()');await P.run('RXM.pending');
 const R=id=>P.run(`RXM.inst[${JSON.stringify(id)}]`),grp={};for(const id of Object.keys(SPEC))grp[id]=R(id)&&R(id).group;
 ok('flag on: all four reactors mounted from the two files, no error',()=>{assert.equal(P.run('RXM.err'),null,String(P.run('RXM.err')));assert.deepEqual(Object.keys(P.run('RXM.inst')).sort(),['HY1','R1','R2','R3']);assert.equal(P.run('RXM.on'),true);assert.equal(P.run('Object.keys(RXM.load).length'),2,'two files, R1-R3 share one parse');assert.equal(P.log.csBuf,2);assert.equal(P.log.warn+P.log.error,0)});
 const calls={};
 ok('draw calls per reactor <= 14 (meshes in the instance group)',()=>{const out=[];for(const id in SPEC){const g=grp[id];assert.ok(g,id);const ms=meshes(g);calls[id]=ms.length;assert.ok(ms.length<=14,id+' '+ms.length+' meshes');assert.equal(ms.length,P.run(`RXM.stats.${id}.calls`));out.push(id+' '+ms.length+' ('+Math.round(ms.reduce((a,m)=>a+tris(m),0))+' tris)')}return out.join(', ')});
 {const {loadGlb}=require('./lib-gltf-node.js');for(const [file,ids] of[['reactor-hy1.glb',['HY1']],['reactor-gl.glb',['R1','R2','R3']]]){const {scene}=await loadGlb('assets/machinery/'+file);let all=0,left=0;
  scene.traverse(o=>{if(o.isMesh)all+=tris(o)});scene.children.forEach(n=>{if(/^leg_\d$/.test(n.name)||/^tagplate_/.test(n.name))n.traverse(o=>{if(o.isMesh)left+=tris(o)})});
  for(const id of ids){const own=tris(scene.getObjectByName('tagplate_'+id));let got=0;for(const m of meshes(grp[id]))if(!/^rx-dial|^tagplate_/.test(m.name))got+=tris(m);
   const lugPosts=48; /* 4 boxes x 12 triangles */
   ok(id+': triangle count = source - legs - other tag plates + lug posts',()=>{assert.equal(Math.round(got),Math.round(all-left+lugPosts),'got '+got+' want '+(all-left+lugPosts));return Math.round(got)+' tris'})}}}
 ok('moving parts are separate objects of every instance, found by rxFind; static parts are merged',()=>{for(const id in SPEC){const p=P.run(`RXM.inst.${id}.parts`);for(const k of['agitator_shaft','bottom_outlet_handwheel','gauge_needle','manway_cover'])assert.ok(p[k],id+' '+k);
  assert.ok(grp[id].children.length<=14);for(const k of['agitator_shaft','gauge_needle']){assert.notEqual(p[k],P.run(`RXM.inst.${id==='HY1'?'R1':'HY1'}.parts.${k}`),'not shared between instances')}
  for(const k of['shell_body','head_top','leg_1','jacket_cladding'])assert.equal(p[k],undefined,k+' is part of a merged mesh, no own node')}});
 ok('rxBind from E state moves them via the frame hook (worldPost): agitator turns with rpm, handwheel opens with valve, needle follows P, manway stays closed',()=>{
  for(const id in SPEC)P.run(`Object.assign(E.${id},{agit:true,rpm:120,valve:true,P:3})`);for(let i=0;i<120;i++)P.run('worldPost(1/60)');
  for(const id in SPEC){const p=P.run(`RXM.inst.${id}.parts`),RX=P.run('RX');assert.ok(Math.abs(p.agitator_shaft.rotation.y-6)<.02,id+' shaft '+p.agitator_shaft.rotation.y);assert.ok(p.bottom_outlet_handwheel.rotation.z>9,id+' wheel');
   assert.ok(Math.abs(p.gauge_needle.rotation.z-(RX.NEEDLE_REST-.5*RX.SWEEP))<.01,id+' needle at 3 bar');assert.ok(p.manway_cover.rotation.z===0)}
  for(const id in SPEC)P.run(`Object.assign(E.${id},{agit:false,rpm:0,valve:false,P:0})`);const a=P.run('RXM.inst.HY1.parts.agitator_shaft.rotation.y');for(let i=0;i<180;i++)P.run('worldPost(1/60)');
  const p=P.run('RXM.inst.HY1.parts');assert.equal(p.agitator_shaft.rotation.y,a,'stops with agit=false');assert.ok(Math.abs(p.bottom_outlet_handwheel.rotation.z)<.01,'valve closed');assert.ok(Math.abs(p.gauge_needle.rotation.z-P.run('RX.NEEDLE_REST'))<.01,'needle back at 0 bar');
  const z=P.run('RXM.inst.R1.parts.gauge_needle.rotation.z');P.run('worldPost(0)');assert.equal(P.run('RXM.inst.R1.parts.gauge_needle.rotation.z'),z,'dt=0 changes nothing: time only from the frame loop')});
 ok('independent per reactor: only R2 agitating moves only R2',()=>{const a1=P.run('RXM.inst.R1.parts.agitator_shaft.rotation.y');P.run('Object.assign(E.R2,{agit:true,rpm:60})');for(let i=0;i<60;i++)P.run('worldPost(1/60)');assert.equal(P.run('RXM.inst.R1.parts.agitator_shaft.rotation.y'),a1);assert.ok(P.run('RXM.inst.R2.parts.agitator_shaft.rotation.y')>1.4);P.run('Object.assign(E.R2,{agit:false,rpm:0})')});
 ok('only the instance\'s own tag plate is built (R1, R2, R3 each their own; HY1 its own)',()=>{for(const id in SPEC){const tg=meshes(grp[id]).filter(m=>/^Tag_|^tagplate_/.test(m.name)||/^Tag_/.test(m.material.name));assert.equal(tg.length,1,id+' tag meshes '+tg.length);assert.equal(tg[0].material.name,'Tag_'+id);assert.equal(tg[0].name,'tagplate_'+id)}
  assert.notEqual(grp.R1.getObjectByName('tagplate_R1').material,grp.R2.getObjectByName('tagplate_R2').material)});
 ok('section view: extras.clip parts (shell, heads, cone, jacket, liner, internals) use clip materials registered in CLIP, others do not',()=>{const CL=P.run('CLIP');assert.ok(CL.length>=4);
  for(const id in SPEC){const ms=meshes(grp[id]),cm=ms.filter(m=>m.userData.rxk==='clip');assert.ok(cm.length>=1,id+' clip meshes');for(const m of cm){assert.ok(m.material.userData.rxClip&&CL.includes(m.material),id+' '+m.name+' is a clip material');assert.equal(m.material.clippingPlanes.length,2);assert.equal(m.material.side,THREE.DoubleSide);assert.equal(m.material.clipIntersection,true)}
   for(const m of ms.filter(m=>m.userData.rxk!=='clip'))assert.ok(!(m.material.userData&&m.material.userData.rxClip),id+' '+m.name+' must not be clipped')}
  const gl=meshes(grp.R1).filter(m=>m.userData.rxk==='clip');assert.equal(gl.length,3,'glass-lined: stainless, blue glass-lined paint, lining+baffle');assert.equal(meshes(grp.HY1).filter(m=>m.userData.rxk==='clip').length,1,'HY1: one clip material');
  return 'HY1 1, R1-R3 3 clip meshes'});
 ok('section materials are per reactor (planes through that vessel axis), geometry is shared by R1-R3',()=>{const a=meshes(grp.R1).find(m=>m.userData.rxk==='clip'),b=meshes(grp.R2).find(m=>m.userData.rxk==='clip');assert.notEqual(a.material,b.material);assert.equal(a.geometry,b.geometry);assert.equal(a.material.userData.cp[0].constant,SPEC.R1.x);assert.equal(b.material.userData.cp[0].constant,SPEC.R2.x)});
 ok('alignment: flange level jointY lands on the procedural flange yt, the shell base on yb, the lug posts reach the slab, nothing below the cone',()=>{for(const id in SPEC){const sp=SPEC[id],g=grp[id],pl=P.run(`VIS.${id}.g.children.includes(RXM.inst.${id}.group)`);assert.ok(pl);const yt=P.run(`VIS.${id}.yt`);
   const shell=meshes(g).filter(m=>m.userData.rxk==='clip').reduce((b,m)=>b.union(m.geometry.boundingBox.clone().translate(new THREE.Vector3(0,g.position.y,0))),new THREE.Box3());
   const acc=meshes(g).find(m=>m.userData.rxk==='accent').geometry.boundingBox;assert.ok(Math.abs(acc.min.y+g.position.y-(8))<.02,id+' lug posts start at the slab (b=8): '+(acc.min.y+g.position.y));
   assert.ok(shell.max.y>yt-.05&&shell.max.y<yt+.45,id+' dome '+shell.max.y.toFixed(2)+' over flange '+yt.toFixed(2));assert.ok(Math.abs(shell.min.y-(yt-sp.H-.36))<.15||shell.min.y<yt-sp.H,id+' cone below shell base yb='+(yt-sp.H).toFixed(2))}});
 ok('procedural vessel hidden, liquid group kept, drive prop hook disarmed, colliders/VIS entries untouched',()=>{for(const id in SPEC){const s=P.run(`VIS.${id}`);assert.equal(s.g.getObjectByName('proc-vessel').visible,false);assert.equal(s.lg.visible,true);assert.equal(s.drvP,null);assert.ok(s.g.visible&&s.x===SPEC[id].x&&s.yt>0)}
  assert.equal(P.run('ART.driveFb.visible'),false,'shared drive batch hidden once all four are GLB')});
 ok('thermosiphon level glass kept: liquid column, tube, MIN mark and label moved beside the GLB gearbox, pot dropped; liq still driven by the same local coordinates',()=>{for(const id in SPEC){const g=P.run(`VIS.${id}.g`),sg=g.getObjectByName('rx-seal');assert.ok(sg,id);const n=sg.children.map(c=>c.name).sort();assert.deepEqual(n,['seal-label','seal-liq','seal-min','seal-tube']);assert.ok(sg.children.every(c=>c.visible));
   assert.equal(g.getObjectByName('seal-pot').visible,false);const liq=P.run(`ARTP.seal.${id}.liq`);assert.equal(liq.parent,sg);g.updateMatrixWorld(true);const w=liq.getWorldPosition(new THREE.Vector3());assert.ok(Math.abs(w.x-SPEC[id].x)>.1&&Math.abs(w.x-SPEC[id].x)<.4,id+' seal glass beside the gearbox, x offset '+(w.x-SPEC[id].x).toFixed(2))}});
 ok('dial overlay: one shared scale material, placed at the dial of the gauge body',()=>{for(const id in SPEC){const d=grp[id].getObjectByName('rx-dial-scale');assert.ok(d,id);assert.ok(d.geometry.parameters.radius>.03&&d.geometry.parameters.radius<.07);const gb=P.run(`RXM.inst.${id}.parts.gauge_needle`);
   assert.ok(Math.hypot(d.position.x-gb.position.x,d.position.y-gb.position.y)<.02,id+' dial centred on the needle pivot (xy)')}assert.equal(grp.HY1.getObjectByName('rx-dial-scale').material,grp.R1.getObjectByName('rx-dial-scale').material)});
 ok('gate with the scenarios: mesh budget summary',()=>{const t=Object.entries(calls).map(([k,v])=>k+'='+v).join(' ');assert.ok(Object.values(calls).every(v=>v<=14));return t});
 /* failure path */
 for(const [name,csb] of[['file absent (ASSET key missing)',null],['fetch rejects',()=>Promise.reject(new Error('404 reactor'))],['garbage bytes',()=>Promise.resolve(new Uint8Array([1,2,3,4,5,6,7,8,9,10,11,12]).buffer)]]){
  const F=page('?rxglb=1',name.startsWith('file')?'for(const k of Object.keys(ASSET))delete ASSET[k]':'',csb);F.run('worldInit()');await F.run('RXM.pending');
  ok('failure path ('+name+'): procedural reactors stay visible, error in RXDBG.err, no console output, no frame-hook work',()=>{assert.equal(F.run('RXM.on'),false);assert.ok(F.run('RX.err'),'RXDBG.err set');assert.equal(F.run('RXM.err'),F.run('RX.err'));assert.equal(F.log.warn+F.log.error,0);
   for(const id in SPEC){const s=F.run(`VIS.${id}`);assert.equal(s.g.getObjectByName('proc-vessel').visible,true);assert.equal(s.g.children.length,7,'unchanged');assert.ok(s.drvP)}F.run('worldPost(1/60)');return String(F.run('RX.err')).slice(0,48)})}
 {const H=page('?rxglb=1','ASSET.mach_reactor_gl=""');H.run('worldInit()');await H.run('RXM.pending');
  ok('one file failing does not touch the other reactors: HY1 mounted, R1-R3 procedural, shared drive batch stays visible',()=>{assert.deepEqual(Object.keys(H.run('RXM.inst')),['HY1']);for(const id of['R1','R2','R3'])assert.equal(H.run(`VIS.${id}.g.getObjectByName("proc-vessel").visible`),true);assert.equal(H.run('ART.driveFb.visible'),true);assert.ok(H.run('RXM.err'))})}
 console.log('\nreactor mount: '+nOk+' ok'+(bad.length?', '+bad.length+' FAIL':''));process.exit(bad.length?1:0)})().catch(e=>{console.error(e);process.exit(1)});

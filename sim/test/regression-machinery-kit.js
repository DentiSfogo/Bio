#!/usr/bin/env node
/* Pump unit and pipe kit (assets/machinery/pump-process.glb, pipe-kit.glb) built by tools/pipeline/machinery/build-pump-kit.js:
   in sync with the builder, named parts, moving parts on their axes, anchors, budgets, mesh sanity.
                                                                                   node sim/test/regression-machinery-kit.js */
const fs=require('fs'),path=require('path'),assert=require('assert');
const D=path.join(__dirname,'..','..'),G=require(path.join(D,'tools/pipeline/reactor/glb.js')),B=require(path.join(D,'tools/pipeline/machinery/build-pump-kit.js'));
let nOk=0;const bad=[],ok=(name,fn)=>{try{const r=fn();nOk++;console.log('  ok  '+name+(r?'  ['+r+']':''))}catch(e){bad.push(name);console.log('  FAIL '+name+'\n       '+String(e&&e.message||e).split('\n')[0])}};
const load=f=>{const M=G.readGLB(path.join(D,'assets/machinery',f)),N={};for(const n of M.nodes)N[n.name]=n;return {M,N}},quiet=f=>{const l=console.log;console.log=()=>{};try{return f()}finally{console.log=l}};
const same=(file,build)=>{const p=path.join(D,'assets/machinery',file),keep=fs.readFileSync(p);try{quiet(build);assert.ok(fs.readFileSync(p).equals(keep),'rebuild differs from the committed '+file)}finally{fs.writeFileSync(p,keep)}return keep.length};
const sane=(M,maxTris,maxPrims)=>{let tris=0,prims=0,worst=0,lo=Infinity;for(const n of M.nodes)for(const p of n.prims){prims++;const cnt=p.pos.length/3;assert.equal(p.nrm.length,p.pos.length,n.name);for(let i=0;i<p.pos.length;i++)assert.ok(Number.isFinite(p.pos[i]),n.name);
   for(let i=0;i<p.nrm.length;i+=3)worst=Math.max(worst,Math.abs(Math.hypot(p.nrm[i],p.nrm[i+1],p.nrm[i+2])-1));for(let i=0;i<p.idx.length;i++)assert.ok(p.idx[i]<cnt,n.name+' index');assert.ok(p.mat>=0&&p.mat<M.materials.length);tris+=p.idx.length/3;
   for(let i=1;i<p.pos.length;i+=3)lo=Math.min(lo,p.pos[i]+n.t[1])}
  assert.ok(worst<.02,'normal length off by '+worst.toFixed(3));assert.ok(tris<=maxTris,'triangles '+tris+' > '+maxTris);assert.ok(prims<=maxPrims,'primitives '+prims+' > '+maxPrims);assert.ok(/synthetic/.test(M.extras.note),'marked synthetic');return {tris,prims,lo}};
const axisR=(n,a,b)=>{let r=0,c=[0,0];for(const p of n.prims)for(let i=0;i<p.pos.length;i+=3){c[0]+=p.pos[i+a];c[1]+=p.pos[i+b]}const cnt=n.prims.reduce((s,p)=>s+p.pos.length/3,0);return Math.hypot(c[0]/cnt,c[1]/cnt)};
ok('pump: the file is what the builder makes today',()=>same('pump-process.glb',B.pump)+' bytes');
ok('pump: named parts, tag plate, budget (one unit: at most 16 draw calls before batching, 5,000 triangles)',()=>{const {M,N}=load('pump-process.glb');
 for(const k of['base_frame','motor','motor_fan_cover','terminal_box','coupling_guard','shaft_coupling','bearing_housing','casing','flange_suction','flange_discharge','nameplate','tagplate_P-001'])assert.ok(N[k]&&N[k].prims.length,'part '+k);
 const s=sane(M,5000,16);assert.ok(s.lo>-1e-4&&s.lo<.01,'stands on the floor ('+s.lo.toFixed(3)+')');assert.deepEqual(N['tagplate_P-001'].extras.text,['P-001','SIMULIERT']);return s.tris+' triangles, '+s.prims+' primitives'});
ok('pump: the coupling turns about the shaft axis, anchors point out of the nozzles',()=>{const {M,N}=load('pump-process.glb'),c=N.shaft_coupling,AX=M.extras.shaftAxisY;assert.equal(c.extras.spin,'x');assert.ok(Math.abs(c.t[1]-AX)<1e-6&&c.t[2]===0,'origin on the shaft axis');
 assert.ok(axisR(c,1,2)<.004,'its mesh is centred on that axis ('+axisR(c,1,2).toFixed(4)+')');const bb=G.bbox(N.coupling_guard),cb=G.bbox(c);assert.ok(Math.max(Math.abs(cb.lo[2]),cb.hi[2])<bb.hi[2],'inside the guard');
 const s=N.anchor_suction,d=N.anchor_discharge;assert.ok(!s.prims.length&&!d.prims.length);const ds=G.qRot(s.r,[0,1,0]),dd=G.qRot(d.r,[0,1,0]);assert.ok(ds[0]>.99&&Math.abs(s.t[1]-AX)<1e-6,'suction: along the shaft, at shaft height');assert.ok(dd[1]>.99&&d.t[1]>AX+.25,'discharge: up');
 const fs2=G.bbox(N.flange_suction);assert.ok(Math.abs(fs2.hi[0]-s.t[0])<.02,'suction anchor on the flange face');return 'ok'});
ok('pipe kit: the file is what the builder makes today',()=>same('pipe-kit.glb',B.kit)+' bytes');
ok('pipe kit: every piece is a named node at its own origin, pieces do not overlap, budget',()=>{const {M,N}=load('pipe-kit.glb'),P=M.extras.pieces;assert.deepEqual(P,['flange_pair_dn50','elbow90_dn50','flange_pair_dn80','elbow90_dn80','tee_dn50','pipe_shoe','valve_ball_dn50','rack_bay','rack_stringer']);
 let last=-Infinity;for(const k of P){const n=N[k];assert.ok(n&&n.prims.length&&n.extras.piece===1,'piece '+k);const b=G.bbox(n);assert.ok(b.lo[0]<=.001&&b.hi[0]>=-.001,k+': its origin lies inside its own extent');if(k!=='rack_stringer'){assert.ok(n.t[0]+b.lo[0]>last-.001,k+' overlaps the piece before it');last=n.t[0]+b.hi[0]}}
 const s=sane(M,4000,14);for(const [k,od] of[['flange_pair_dn50',.165],['flange_pair_dn80',.2]]){const b=G.bbox(N[k]);assert.ok(Math.abs(b.hi[1]-b.lo[1]-od)<.02,k+' outer diameter '+(b.hi[1]-b.lo[1]).toFixed(3))}
 for(const [k,R] of[['elbow90_dn50',.09],['elbow90_dn80',.1335]]){const e=N[k].extras.ends;assert.ok(Math.abs(e[1][0]+R)<1e-6&&Math.abs(e[1][1]-R)<1e-6,k+' end point')}
 const rb=G.bbox(N.rack_bay);assert.ok(Math.abs(rb.lo[1])<1e-6&&Math.abs(rb.hi[1]-4)<1e-6&&N.rack_bay.extras.tiers.every(y=>y<4),'rack bay 4 m, on the floor');return s.tris+' triangles, '+s.prims+' primitives'});
ok('pipe kit: the valve lever is its own node on the stem axis',()=>{const {N}=load('pipe-kit.glb'),v=N.valve_ball_dn50,h=N.valve_ball_dn50_handle;assert.equal(v.extras.handle,'valve_ball_dn50_handle');assert.equal(h.extras.pivot,'y');assert.ok(Math.abs(h.extras.closed-Math.PI/2)<1e-3);
 assert.ok(h.t[0]===v.t[0]&&h.t[2]===0&&h.t[1]>G.bbox(v).hi[1]-.005,'origin on top of the stem');const b=G.bbox(h);assert.ok(b.hi[0]>.15&&b.lo[0]>-.03,'lever points along the pipe when open ('+b.hi[0].toFixed(2)+' m)');return 'lever '+b.hi[0].toFixed(2)+' m'});
console.log('regression-machinery-kit: '+(bad.length?bad.length+' FAILED, ':'')+nOk+(bad.length?' ok':' checks OK'));process.exit(bad.length?1:0);

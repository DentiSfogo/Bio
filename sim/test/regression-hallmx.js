/* Hall machinery (sim/art-hall-machinery.js): budget and placement. The pure generator is cut out of the real source and run with the real
   three.js: <=40 merged meshes, <=150k triangles, every item outside the walk lanes / WB1 and SPOG boxes / equipment rings, deterministic.
                                                                                       node sim/test/regression-hallmx.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const root=path.join(__dirname,'..','..'),src=fs.readFileSync(path.join(root,'sim','art-hall-machinery.js'),'utf8');
const c=vm.createContext({console,self:{},window:{},location:{search:''}});c.self=c;vm.runInContext(fs.readFileSync(path.join(root,'vendor','three.min.js'),'utf8'),c);
const cut=src.slice(src.indexOf('const HMX='),src.indexOf('function hmxInit'));
vm.runInContext(cut+';this.HMX=HMX;this.hmxMats=hmxMats;this.hmxGenerate=hmxGenerate',c);
const T=c.THREE,run=()=>c.hmxGenerate(T,c.hmxMats(T));let n=0;const ok=(t,f)=>{f();n++;console.log('  ok  '+t)};
const r=run();
ok('draw calls <= 40 ',()=>assert(r.stats.calls<=c.HMX.LIMIT.calls,'calls '+r.stats.calls));
ok('triangles <= 150k',()=>assert(r.stats.tris<=c.HMX.LIMIT.tris,'tris '+r.stats.tris));
ok('has the dense content: 4 vessels, 3 pumps, colliders for each',()=>{assert.equal(r.stats.vessels,4);assert.equal(r.stats.pumps,3);assert(r.colliders.length>=8)});
const inter=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
const KEEP={'aisle z 2.9..7.5 below 2.6 m':[-18,2.9,17.6,7.5,0,2.6],'WB1 box':[-16.3,-1.0,-10.75,3.35,0,3.6],'SPOG box':[13.2,8.2,17.2,12.4,0,3.05],'stairs':[-17.72,-3.6,-16.48,3.0,0,4.5],
 'ML1 ring':[-7.75,1.25,-5.25,3.15,0,3],'T1 ring':[11.92,-1.38,14.68,1.38,0,3],'S1 ring':[8.9,-.6,10.1,.6,0,3],'block A':[9.4,-2.85,11.2,-1.95,0,3],'block B':[7.45,.28,8.75,1.52,0,3],'block C':[15.05,-3.75,16.55,-2.65,0,3],'column':[-11.66,1.54,-10.94,2.26,0,4.5],'back skids/cabinets':[-18,-5.3,17.6,-4.45,0,3]};
ok('footprints (vessels, pumps, pipe bank) stay out of lanes, boxes and rings',()=>{for(const b of r.bounds)for(const k in KEEP){const f=KEEP[k];assert(!(inter(b,f)&&b[4]<f[5]),'bound '+b.map(v=>+v.toFixed(2))+' hits '+k)}});
ok('every collider inside the hall shell and outside the corridor',()=>{for(const q of r.colliders){assert(q[0]>=-18&&q[2]<=17.6&&q[1]>=-4.6&&q[3]<=2.9,'collider '+q.map(v=>+v.toFixed(2)))}});
ok('no mesh vertices inside the WB1 box or the aisle volume below 2.6 m',()=>{const bad=[];for(const m of r.meshes){const p=m.geometry.attributes.position.array;for(let i=0;i<p.length;i+=3){const x=p[i],y=p[i+1],z=p[i+2];
  if(x>-16.3&&x<-10.75&&z>-1&&z<3.35&&y<3.6)bad.push('wb1');if(z>2.9&&y<2.6)bad.push('aisle '+x.toFixed(1)+','+y.toFixed(1)+','+z.toFixed(1));if(y>4.49)bad.push('above deck')}}assert.equal(bad.length,0,[...new Set(bad)].slice(0,6).join(" | "))});
ok('deterministic: second run is identical',()=>{const r2=run();assert.equal(JSON.stringify(r2.stats),JSON.stringify(r.stats));assert.equal(JSON.stringify(r2.colliders),JSON.stringify(r.colliders))});
ok('module is gated by ?hallmx=0 and makes no wall-clock or random calls',()=>{assert(/get\('hallmx'\)==='0'/.test(src));assert(!/Math\.random|Date\.now|setInterval|setTimeout/.test(src))});
console.log('hallmx: '+n+' ok  calls='+r.stats.calls+' tris='+r.stats.tris);

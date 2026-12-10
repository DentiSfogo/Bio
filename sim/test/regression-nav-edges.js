/* P0 (lead 2026-12-10, CPU profile of the real badge press): path searches near a locked door must stay cheap.
   Real sim/nav.js grid search (NG..navCompute helpers) on a 10 x 6 m floor split by a wall with a door gap, collide() counted:
   (1) target behind a closed door (no grid path): navLeg returns null without the strict search;
   (2) grid path through a gap that is blocked only by a thin leaf (grid says free, edges say blocked): the strict search's edge checks are
       cached, a repeated search costs a fraction of the first;  (3) removing the door leaf rect resets the cache and the route is found;
   (4) results are identical with and without the cache (same route length). */
const fs=require('fs'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'../nav.js'),'utf8');
const slice=src.slice(src.indexOf('const NG='),src.indexOf('/* dove porta la scia'));
let fail=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fail++};
function make(rects){const ctx={console,Math,Float32Array,Int32Array,Uint8Array,calls:0};
 const fx=`const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));const NAV=[{b:[0,10,0,6],r:${JSON.stringify(rects)},c:[]}];
 function collide(x,z,fl){calls++;const n=NAV[fl],R=.3;x=clamp(x,n.b[0]+R,n.b[1]-R);z=clamp(z,n.b[2]+R,n.b[3]-R);
  for(const q of n.r){if(x>q[0]-R&&x<q[2]+R&&z>q[1]-R&&z<q[3]+R){const d=[x-(q[0]-R),(q[2]+R)-x,z-(q[1]-R),(q[3]+R)-z],m=Math.min(...d);if(m===d[0])x=q[0]-R;else if(m===d[1])x=q[2]+R;else if(m===d[2])z=q[1]-R;else z=q[3]+R}}return [x,z]}`;
 vm.createContext(ctx);vm.runInContext(fx+'\n'+slice+';this.navLeg=navLeg;this.NAV=NAV;this.NG=NG;',ctx);return ctx}
const A={x:1.5,z:3},B={x:8.5,z:3};
/* wall at x 4.9-5.1 with a 1.6 m gap at z 2.2-3.8 */
const wall=[[4.9,0,5.1,2.2],[4.9,3.8,5.1,6]];
/* (1) closed: the gap is filled by a door rect that also blocks the grid cells -> no grid path */
let c=make([...wall,[4.9,2.2,5.1,3.8]]);c.calls=0;const r1=c.navLeg(A,B,0);const n1=c.calls;
ok(r1===null,'closed door: no route');
/* how much a strict search would have cost (old behaviour): call the strict A* directly */
c.calls=0;c.navAstar=null;const strictCost=(()=>{const cc=make([...wall,[4.9,2.2,5.1,3.8]]);cc.calls=0;vm.runInContext('navAstar({x:1.5,z:3},{x:8.5,z:3},0,true)',cc);return cc.calls})();
ok(n1<strictCost/3,'closed door: the futile strict search is skipped ('+n1+' collide calls vs '+strictCost+' for one strict search)');
/* (2) the grid is built while the door is OPEN (cells free); then a thin leaf closes it: grid path exists, every leg crosses the leaf */
c=make(wall);vm.runInContext('navGrid(0)',c);c.NAV[0].r.push([4.98,2.2,5.02,3.8]);
c.calls=0;const r2=c.navLeg(A,B,0);const first=c.calls;c.calls=0;const r2b=c.navLeg(A,B,0);const second=c.calls;
ok(r2===null&&r2b===null,'thin closed leaf: no route (strict search agrees)');
ok(second<first*.5,'repeated strict search uses the edge cache ('+first+' -> '+second+' collide calls)');
/* (3) leaf removed -> signature changes -> cache reset, route found */
c.NAV[0].r.pop();const r3=c.navLeg(A,B,0);ok(Array.isArray(r3)&&r3.length>=2,'leaf removed: route found again (cache reset by the collider signature)');
/* (4) same route with a fresh scope (no cache) */
const d=make(wall);vm.runInContext('navGrid(0)',d);const r4=d.navLeg(A,B,0);const len=p=>p.reduce((s,q,i)=>i?s+Math.hypot(q.x-p[i-1].x,q.z-p[i-1].z):0,0);
ok(r4&&Math.abs(len(r4)-len(r3))<1e-6,'route identical with and without the cache ('+len(r3).toFixed(2)+' m)');
console.log(fail?'\nFAILED '+fail:'\nALL OK');process.exit(fail?1:0);

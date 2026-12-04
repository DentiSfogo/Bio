/* The actual trail renderer must reject a route with unverified or blocked legs. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=fs.existsSync(path.join(__dirname,'nav.js'))?__dirname:path.resolve(__dirname,'..');
const src=fs.readFileSync(path.join(dir,'nav.js'),'utf8');
const f=src.slice(src.indexOf('function navRouteValid('),src.indexOf('/* verifica di tutte le mete'));
const fixture=`let goal={x:2,z:0,fl:0},ok=true,clear=true;const PL={x:0,z:0,fl:0},NV={pts:[1,2],len:2,goal};const navGoal=()=>goal,navFree=()=>true,navClear=()=>clear,navCompute=()=>({ok,R:[{x:0,z:0,y:0,fl:0},{x:2,z:0,y:0,fl:0}]});`;
const checks=`navPath();assert.equal(NV.pts.length,2);ok=false;navPath();assert.equal(NV.pts.length,0,'no unverified fallback trail');assert.equal(NV.goal,null);ok=true;clear=false;navPath();assert.equal(NV.pts.length,0,'no blocked segment rendered');clear=true;navPath();assert.equal(NV.pts.length,2);goal=null;navPath();assert.equal(NV.goal,null,'clear stale goal');console.log('PASS navigation trail: valid route shown, blocked/invalid routes suppressed');`;
vm.runInNewContext(fixture+'\n'+f+'\n'+checks,{assert,console});

/* A grid can have free corner cells but a blocked diagonal between them. */
const search=src.slice(src.indexOf('const NG='),src.indexOf('/* dove porta la scia'));
const edgeFixture=`const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));const NAV=[{b:[-.3,1.3,-.3,1.3]}];function collide(x,z){const dx=x-.125,dz=z-.125,d=Math.hypot(dx,dz),r=.11;if(d>=r)return [x,z];return d?[.125+dx*r/d,.125+dz*r/d]:[.235,.125]}`;
const edgeChecks=`const a={x:0,z:0},b={x:.25,z:.25};assert.equal(navClear(a,b,0),false);assert.equal(navFree(0,.25,0),true);const p=navLeg(a,b,0);assert.ok(p,'must recover with a walkable detour instead of dropping the route');assert.ok(p.length>=3);assert.ok(p.every((x,i)=>i===0||navClear(p[i-1],x,0)));console.log('PASS detour around obstacle between grid nodes');`;
vm.runInNewContext([edgeFixture,search,edgeChecks].join(String.fromCharCode(10)),{assert,console});

/* Alternate stance is considered only when the first route is invalid, with the same segment validation. */
vm.runInNewContext(`const navFree=()=>true,navClear=()=>true;let candidates=0;const from={x:0,z:0,fl:0};function navCompute(a,b){return {ok:b.x===2,R:[a,b]}}function hsSpot(h,accept){candidates++;const q={x:2,z:0,fl:0};return accept(q)?q:null}`+f+`const x=navFind(from,{x:1,z:0,fl:0,h:{}});assert.equal(x.g.x,2);assert.equal(navRouteValid(x.r),true);assert.equal(candidates,1);navFind(from,{x:2,z:0,fl:0,h:{}});assert.equal(candidates,1,'valid route must not do an alternate search');`,{assert});
console.log('PASS alternative reachable interaction stance');

/* Stair approach must be reachable and aligned with the real ramp, not an arbitrary projected side. */
const cross=src.slice(src.indexOf('function navCompute('),src.indexOf('/* The closest usable stance'));
vm.runInNewContext(`const FLY=[0,4.5],STAIRS=[{sx:0,dir:1}];const route=()=>[{x:0,z:0,fl:0},{x:0,z:2,fl:1},{x:0,z:2.55,fl:1}];const collide=(x,z,fl)=>z===0&&fl===0?[1,0]:[x,z];const navLeg=(a,b,fl)=>b.x===1?null:[a,b];`+cross+`const r=navCompute({x:-1,z:-1,fl:0},{x:2,z:3,fl:1});assert.equal(r.ok,true);assert.ok(r.R.some(p=>p.fl===0&&p.x===0&&p.z===-.55));`,{assert});
console.log('PASS stair approach uses the actual reachable ramp entrance');

/* Actual stair rectangle geometry and boundary: the nominal down-ramp exit (4.1) is outside the floor (4.0). */
const world=fs.readFileSync(path.join(dir,'world.js'),'utf8'),stairs=world.slice(world.indexOf('function buildNav('),world.indexOf(' const c=(f,x,z,r)'))+'}',collision=world.slice(world.indexOf('function collide('),world.indexOf('const LOCN=')),routes=world.slice(world.indexOf('function chain0('),world.indexOf('const routeLen='));
vm.runInNewContext(`const NAV={},STAIRS=[],FLY=[0,4.5,9,13.5],AISLE=3.85,HUBS=[[-16,3.85],[-14.4,3.95],[-14.6,3.85],[-16,3.85]],clamp=(n,a,b)=>Math.max(a,Math.min(b,n));`+stairs+collision+routes+search+cross+`buildNav();const from={x:-15.15,z:-3.75,fl:2},g={x:-5,z:2,fl:1};assert.equal(navFree(-15.85,4.1,1),false);assert.equal(navFree(-15.85,4,1),true);const r=navCompute(from,g);assert.equal(r.ok,true);assert.ok(r.R.some(p=>p.fl===1&&Math.abs(p.z-4)<1e-7));assert.ok(r.R.every((b,i)=>{if(!i)return true;const a=r.R[i-1];return a.fl!==b.fl||b.st||a.st&&!navFree(a.x,a.z,a.fl)||navClear(a,b,b.fl)}));`,{assert});
console.log('PASS descending stair exit lands on the real walkable floor');

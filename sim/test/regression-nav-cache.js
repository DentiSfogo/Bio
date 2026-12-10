/* P0 (lead 2026-12-10): the guidance trail must not run the full standing-spot search (hsSpot: one A* per candidate) on every replan.
   Real sim/nav.js navRouteValid..navPath with counted stubs (no browser):
   (1) waypoint whose direct route is invalid but a standing spot works: the spot search runs once, later replans cost one A* each;
   (2) unreachable waypoint: the search repeats at most every 1.5 s;  (3) a collider change (door rect added/removed) resolves again;
   (4) a reachable waypoint keeps the old behaviour (one A*, same goal). */
const fs=require('fs'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'../nav.js'),'utf8');
const f=src.slice(src.indexOf('function navRouteValid('),src.indexOf('/* verifica di tutte le mete'));
let fail=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fail++};
const ctx={console,Math,
 PL:{x:0,z:0,fl:0},NV:{pts:[],len:0,goal:null,t:0},W3:{way:'wbe:badge'},NAV:[{r:[[1,1,2,2]],c:[]}],
 HSI:{},goal:{x:5,z:0,fl:0,h:{id:'wbe:badge'}},spotOk:true,direct:false,astar:0,spotSearch:0};
const fixture=`const navGoal=()=>goal,navFree=()=>true,navClear=()=>true;
function navCompute(a,b){astar++;const ok=(b.x===5&&b.z===0)?direct:spotOk;return {ok,R:[{x:a.x,z:a.z,y:0,fl:0},{x:b.x,z:b.z,y:0,fl:0}]}}
function hsSpot(h,accept){spotSearch++;for(const p of [{x:4,z:1,fl:0},{x:4,z:-1,fl:0},{x:6,z:1,fl:0}]){if(accept(p))return p}return null}`;
vm.createContext(ctx);vm.runInContext(fixture+'\n'+f+';this.navPath=navPath;',ctx);
const walk=(n,dt)=>{for(let i=0;i<n;i++){ctx.PL.x+=.6;ctx.NV.t+=dt||.2;ctx.navPath()}};
/* (1) */
walk(20);ok(ctx.spotSearch===1,'blocked direct route, reachable spot: spot search ran once over 20 replans ('+ctx.spotSearch+')');
ok(ctx.astar<=20+1+3,'about one A* per replan ('+ctx.astar+' for 20 replans)');ok(ctx.NV.goal&&ctx.NV.goal.x===4,'trail goes to the resolved standing spot');
/* (2) */
ctx.spotSearch=0;ctx.spotOk=false;ctx.W3.way='wb:hood';ctx.goal={x:5,z:0,fl:0,h:{id:'wb:hood'}};walk(7,.2);
ok(ctx.spotSearch===1,'unreachable waypoint: one search within 1.4 s ('+ctx.spotSearch+')');walk(2,.2);ok(ctx.spotSearch===2,'searched again after 1.5 s ('+ctx.spotSearch+')');
ok(ctx.NV.pts.length===0&&ctx.NV.goal===null,'unreachable: no trail drawn');
/* (3) */
ctx.spotOk=true;ctx.spotSearch=0;ctx.NAV[0].r.pop();walk(1);ok(ctx.spotSearch===1,'collider set changed (door rect removed): resolved again');
/* (4) */
ctx.direct=true;ctx.W3.way='wb:plate';ctx.goal={x:5,z:0,fl:0,h:{id:'wb:plate'}};ctx.spotSearch=0;ctx.astar=0;walk(10);
ok(ctx.spotSearch===0&&ctx.astar===10&&ctx.NV.goal&&ctx.NV.goal.x===5,'reachable waypoint: one A* per replan, no spot search, goal unchanged');
console.log(fail?'\nFAILED '+fail:'\nALL OK');process.exit(fail?1:0);

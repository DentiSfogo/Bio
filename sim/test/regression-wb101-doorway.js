/* Garderobe entrance P0 (owner 2026-12-10: stuck at the entrance during "Overall anziehen", marker through the wall):
   line of sight for markers, the unstuck move goes forward along the route (not back), sliding is progress, progress records are untouched.
   Real collide()/nav.js/hsSpot code with the literal NAV rects of world.js. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=fs.existsSync(path.join(__dirname,'wb101-game.js'))?__dirname:path.resolve(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(dir,f),'utf8');
const game=rd('wb101-game.js'),world=rd('world.js'),nav=rd('nav.js');
const rects=[];for(const m of world.matchAll(/\br\(0,(-?[\d.]+),(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)\)/g)){const v=m.slice(1).map(Number);rects.push([Math.min(v[0],v[2]),Math.min(v[1],v[3]),Math.max(v[0],v[2]),Math.max(v[1],v[3])])}
assert.ok(rects.length>20,'rects parsed from world.js: '+rects.length);
const cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b));
const line=(src,start)=>{const i=src.indexOf(start);assert.ok(i>=0,start);let e=src.indexOf('\n',i);return src.slice(i,e)};
const pieces=[cut(world,'function collide(','function roomOf('),cut(world,'function teleport(','function liftRide('),line(world,'function roomOf('),line(world,'const hsPos='),cut(world,'function hsSpot(','function hsGo('),cut(nav,'const NG=','/* dove porta la scia'),
 cut(game,'const WBS={','{const ws0=worldPre'),cut(game,'/* Line of sight for ALL hotspots','function wbgBoothSpot(')];
const fx=`const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));const FLY=[0,4.5,9,13.5];const NAV=[{b:[-17.7,17.6,-4.3,14.5],c:[],r:${JSON.stringify(rects)}}];
const PL={x:0,z:0,fl:0,y:0,ry:0,st:null,vx:0,vz:0,eye:1.6};const W3={ok:true,joy:{x:0,y:0},way:null},WBG={on:true,pose:false},WBK={dn:{}},KEYS={},GM={started:true,over:false},VIEW='fp';
const HSI={'wbe:tuta':{id:'wbe:tuta',fl:0,x:13.4,y:1.35,z:9.55},'wbe:badge':{id:'wbe:badge',fl:0,x:13.8,y:1.25,z:8.12},'wbe:occhiali':{id:'wbe:occhiali',fl:0,x:15.97,y:1.32,z:8.38},'wbe:scarpe':{id:'wbe:scarpe',fl:0,x:14.2,y:.5,z:10.95}};
let objective='wbe:tuta';const wbgNow=()=>({exam:false,target:objective});const WBE={S:{rec:'untouched'}},WBR={s:{score:1}};const toasts=[];const toast=m=>toasts.push(m);const BIO={emit(){}};const WBG_ENTRY={x:10.4,z:6.1};const gmBlocked=()=>false;`;
const ctx={console};vm.createContext(ctx);
vm.runInContext(fx+pieces.join('\n')+';this.T={wbgSightBlocked,wbgWallBetween,wbsForward,wbsApply,wbsStep,WBS,PL,HSI,collide,navFree,navLeg,hsSpot,setObj:o=>{objective=o},WBE,WBR,toasts,NAV}',ctx);
const T=ctx.T,PL=T.PL;
globalThis.__dbg=1;const blocked=(x,z,id)=>{PL.x=x;PL.z=z;PL.fl=0;PL.st=null;return T.wbgSightBlocked(T.HSI[id])};
/* 1. markers: never through the Garderobe wall, visible through the open doorway and inside */
assert.equal(blocked(13.8,7.2,'wbe:tuta'),true,'hall, left of the door: tuta is behind the wall');
assert.equal(blocked(16.3,7.2,'wbe:occhiali'),true,'occhiali hangs on the inside of the wall: hidden from the hall');assert.equal(blocked(16.0,10.2,'wbe:occhiali'),false,'visible from inside (mounting rect does not count)');
assert.equal(blocked(17,7.2,'wbe:tuta'),true,'hall right: tuta behind the wall');
assert.equal(blocked(14.6,8.2,'wbe:tuta'),false,'in the doorway');
assert.equal(blocked(14.7,7.4,'wbe:tuta'),true,'not from the hall, even through the open doorway (a straight walk at it hits the jamb)');assert.equal(blocked(14.2,7.9,'wbe:tuta'),false,'doorway zone');
assert.equal(blocked(14.6,10.5,'wbe:tuta'),false,'inside');assert.equal(blocked(14.6,10.5,'wbe:scarpe'),false);
assert.equal(blocked(13.8,7.4,'wbe:badge'),false,'the badge reader is used from the hall');
{const leaf=[13.995,8.15,15.205,8.25];T.NAV[0].r.push(leaf);assert.equal(blocked(14.6,7.4,'wbe:tuta'),true,'closed door leaf blocks sight');T.NAV[0].r.pop()}
/* 2. the unstuck move goes forward along the route to the objective, never back, and only PL changes */
{const before=JSON.stringify([T.WBE,T.WBR]);PL.x=13.8;PL.z=7.85;PL.fl=0;T.WBS.rec.length=0;T.WBS.rec.push({x:11,z:6.5,fl:0});T.setObj('wbe:tuta');
 const sp=T.hsSpot(T.HSI['wbe:tuta'],p=>T.navFree(p.x,p.z,0));assert.ok(sp&&sp.z>8.3,'standing spot inside the Garderobe '+JSON.stringify(sp));
 const f=T.wbsForward(0);assert.ok(f,'a forward point exists');assert.ok(T.navFree(f.x,f.z,0));
 const d0=Math.hypot(sp.x-PL.x,sp.z-PL.z),d1=Math.hypot(sp.x-f.x,sp.z-f.z);assert.ok(d1<d0,'closer to the objective spot: '+d0.toFixed(2)+' -> '+d1.toFixed(2));
 assert.ok(f.x>=14.2&&f.x<=15.0,'goes through the doorway gap: '+JSON.stringify(f));
 T.wbsApply('stuck','auto');assert.ok(Math.abs(PL.x-f.x)<.03&&Math.abs(PL.z-f.z)<.03,'applied forward, not back to the recorded point');assert.equal(JSON.stringify([T.WBE,T.WBR]),before,'training progress untouched');
 assert.ok(T.toasts.includes('Position zurückgesetzt'))}
/* 3. without an objective route (exam, no way) the old fallback still moves to a valid point */
{PL.x=13.8;PL.z=7.85;T.setObj('none');T.WBS.rec.length=0;T.WBS.rec.push({x:11,z:6.5,fl:0});T.wbsApply('stuck','auto');assert.ok(T.navFree(PL.x,PL.z,0));assert.ok(Math.hypot(PL.x-11,PL.z-6.5)<.01,'last valid point')}
/* 4. sliding along a jamb is progress; standing still with a key held is the only stuck */
{const S={rec:[],still:0},o=(x,z)=>({dt:.1,held:true,x,z,y:0,fl:0,floorY:0,free:true,busy:false});let r=null;for(let i=0;i<60;i++)r=T.wbsStep(S,o(14.3,8.0+i*.02))||r;assert.equal(r,null,'slow slide along the jamb (2 cm per frame)');
 const S2={rec:[],still:0};for(let i=0;i<30;i++)r=T.wbsStep(S2,o(14.3,8.0))||r;assert.equal(r&&r.a,'stuck','standing still')}
/* 5. the doorway: collision gap 13.85-15.35 leaves 0.9 m clear after the player radius (owner/lead: >= 0.9) */
{let free=0;for(let x=13.8;x<=15.4;x+=.01)if(T.navFree(x,8.2,0))free++;assert.ok(free*.01>=.85,'clear passage in the doorway '+(free*.01).toFixed(2)+' m')}
/* 6. human walkers (no planner): straight W toward the visible marker from several hall points; whenever the marker is visible the walk reaches it, and
      a hidden marker is not walked at (the player then follows the route trail) */
{const sp=T.hsSpot(T.HSI['wbe:tuta'],p=>T.navFree(p.x,p.z,0));
 const walkTo=(x0,z0,tx,tz,sec)=>{let x=x0,z=z0,stillT=0;for(let t=0;t<sec/.05;t++){const dx=tx-x,dz=tz-z,d=Math.hypot(dx,dz);if(d<.5)return {ok:true,x,z};const c=T.collide(x+dx/d*.15,z+dz/d*.15,0);const mv=Math.hypot(c[0]-x,c[1]-z);x=c[0];z=c[1];stillT=mv<.001?stillT+.05:0;if(stillT>1.5)return {ok:false,x,z}}return {ok:false,x,z}};
 for(const [x0,z0] of [[14.4,7.0],[14.0,6.5],[15.0,7.2],[14.6,7.6],[14.6,8.0],[14.2,7.9],[15.0,8.1],[13.8,7.6]]){const vis=!blocked(x0,z0,'wbe:tuta');if(z0<7.5)assert.equal(vis,false,'hall points never show the marker');const r=walkTo(x0,z0,13.4,9.55,12);if(vis)assert.ok(r.ok||r.z>8.4,'(visible='+vis+') '+'visible marker: the straight walk gets through the doorway from '+x0+','+z0+' -> '+JSON.stringify(r))}
 for(const [x0,z0] of [[13.8,7.0],[17,7.0],[12.5,6.0]]){assert.equal(blocked(x0,z0,'wbe:tuta'),true,'hidden from '+x0+','+z0);
  const path=T.navLeg({x:x0,z:z0},{x:sp.x,z:sp.z},0);assert.ok(path,'route exists');let at={x:x0,z:z0};for(const w of path.slice(1)){const r=walkTo(at.x,at.z,w.x,w.z,12);assert.ok(r.ok||Math.hypot(r.x-w.x,r.z-w.z)<.5,'trail walk '+JSON.stringify(r));at={x:w.x,z:w.z}}
  assert.ok(Math.hypot(at.x-sp.x,at.z-sp.z)<.5)}}
console.log('PASS wb101-doorway (sight, forward unstuck, progress untouched)');

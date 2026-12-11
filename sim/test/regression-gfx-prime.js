/* P0 Mac freeze (owner playtest 2026-12-10): shader link + pipeline priming in sim/perf.js.
   (1) gfxWarm('first-frame'|'start') draws every mesh once (hidden nodes shown, culling off, 1x1 scissor, shadow pass requested) and restores
       visibility, frustumCulled, viewport, scissor, autoClear exactly;
   (2) every program known to the renderer gets its uniforms/attributes fetched (= the blocking link happens at warm-up, not on the first visible frame);
   (3) later warm tags only link, no full draw; programs are linked once;  (4) ?prime=0 and ?warm=0 switch it off.  Stubbed scope, no browser. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'../perf.js'),'utf8');let fail=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fail++};
function run(search,warmOn,extra){
 const V=(x,y,z,w)=>({x,y,z,w,set(a,b,c,d){this.x=a;this.y=b;this.z=c;this.w=d;return this},copy(o){return this.set(o.x,o.y,o.z,o.w)}});
 const mk=(name,vis,mesh)=>({name,visible:vis,isMesh:mesh,frustumCulled:true,children:[]});
 const hidden=mk('floor1',false,false),m1=mk('a',true,true),m2=mk('b',true,true),m3=mk('c-hidden',false,true);m2.frustumCulled=false;hidden.children.push(m3);
 const scene={name:'scene',visible:true,children:[hidden,m1,m2],traverse(f){const w=o=>{f(o);(o.children||[]).forEach(w)};w(this)}};
 const progs=[],mkProg=()=>{const p={u:0,a:0,getUniforms(){this.u++},getAttributes(){this.a++}};progs.push(p);return p};mkProg();mkProg();
 let seen=null;const vp=V(0,0,800,600),sc=V(0,0,800,600);let scis=false;
 const R3D={autoClear:false,shadowMap:{autoUpdate:true,needsUpdate:false},info:{programs:progs,render:{calls:0}},
  getViewport(t){return t.copy(vp)},getScissor(t){return t.copy(sc)},getScissorTest(){return scis},setScissorTest(v){scis=v},
  setViewport(a,b,c,d){if(typeof a==='object')vp.copy(a);else vp.set(a,b,c,d)},setScissor(a,b,c,d){if(typeof a==='object')sc.copy(a);else sc.set(a,b,c,d)},
  render(s){seen={h:hidden.visible,m3:m3.visible,fc:[m1.frustumCulled,m2.frustumCulled,m3.frustumCulled],vp:[vp.z,vp.w],scis,sh:this.shadowMap.needsUpdate,ac:this.autoClear};mkProg()},
  getPixelRatio(){return 1},setPixelRatio(){}};
 const warmLog=[];const ctx={R3D,scene,cam:{},THREE:{Vector4:function(){return V(0,0,0,0)},PCFSoftShadowMap:2,PCFShadowMap:1},performance:{now:()=>0},
  console:{log(){},warn(){},error:console.error},window:{devicePixelRatio:1},location:{search},localStorage:{getItem(){return null},setItem(){}},navigator:{webdriver:false},
  document:{hidden:false,createElement:()=>({style:{}}),body:{appendChild(){}}},URLSearchParams,worldInit(){},GFXW:{on:warmOn},requestAnimationFrame:f=>raf.push(f)};const raf=[];if(extra)Object.assign(ctx,typeof extra==='function'?extra(ctx,R3D,scene):extra);
 vm.createContext(ctx);vm.runInContext('function gfxWarm(tag){warmLog.push(tag)};'+src+';this.gw=function(t){return gfxWarm(t)};this.P=PRIME;',Object.assign(ctx,{warmLog}));
 return {raf,ctx,R3D,hidden,m1,m2,m3,progs,get seen(){return seen},vp,sc,get scis(){return scis},warmLog}}

const t=run('',true);t.ctx.gw('first-frame');
ok(t.warmLog[0]==='first-frame','original gfxWarm still runs (compile + texture upload)');
ok(t.seen&&t.seen.h===true&&t.seen.m3===true&&t.seen.fc.every(v=>v===false),'priming draw sees hidden nodes shown and culling off');
ok(t.seen&&t.seen.vp[0]===1&&t.seen.vp[1]===1&&t.seen.scis===true&&t.seen.sh===true,'priming draw is a 1x1 scissored frame with the shadow pass requested');
ok(t.hidden.visible===false&&t.m3.visible===false&&t.m1.frustumCulled===true&&t.m2.frustumCulled===false&&t.m3.frustumCulled===true,'visibility and frustumCulled restored exactly');
ok(t.vp.z===800&&t.vp.w===600&&t.sc.z===800&&t.scis===false&&t.R3D.autoClear===false,'viewport, scissor and autoClear restored');
ok(t.progs.every(p=>p.u===1&&p.a===1),'every program (incl. one created by the priming draw) linked once ('+t.progs.map(p=>p.u).join(',')+')');
const n0=t.progs.length;t.ctx.gw('env');ok(t.progs.length===n0&&t.progs.every(p=>p.u===1),'late warm tag: no full draw, no relink');
t.R3D.info.programs.push({u:0,a:0,getUniforms(){this.u++},getAttributes(){this.a++}});t.ctx.gw('env2');ok(t.progs[t.progs.length-1].u===1,'late warm tag links a new program');
ok(t.ctx.P.log.length===3&&t.ctx.P.log[0].tag==='first-frame'&&t.ctx.P.log[0].shown===2,'prime log records the pass ('+JSON.stringify(t.ctx.P.log[0])+')');
const off=run('?prime=0',true);off.ctx.gw('start');ok(off.seen===null&&off.progs.every(p=>p.u===0),'?prime=0: no priming, no forced link');
/* the title menu never runs worldPre (static backdrop): the warm-up + priming run 2 frames after the world is built ('load'), and the in-play
   'first-frame'/'start' passes only link unless the program set changed */
const L=run('',true);L.ctx.worldInit();for(let i=0;i<2;i++)L.raf.splice(0).forEach(f=>f(0));
ok(L.warmLog[0]==='load'&&!!L.seen&&L.ctx.P.log[0].tag==='load','world built -> warm-up + priming draw on the loading/title screen (tag load)');
const nL=L.progs.length;L.seen&&(L.ctx.__s=1);const before=L.ctx.P.log.length;L.ctx.gw('first-frame');
ok(L.progs.length===nL&&L.ctx.P.log.length===before+1&&L.ctx.P.log[before].linked===0&&L.ctx.P.log[before].drawMs===undefined,'in-play first-frame with an unchanged program set: no second priming draw');
L.R3D.info.programs.push({u:0,a:0,getUniforms(){this.u++},getAttributes(){this.a++}});L.ctx.gw('start');
ok(L.ctx.P.log[L.ctx.P.log.length-1].tag==='start'&&L.ctx.P.log[L.ctx.P.log.length-1].drawMs!==undefined,'program set changed -> start primes again');
/* characters attach later (async): csApply -> one more warm + prime ('chars') when the program set changed */
const C=run('',true);C.ctx.csApply=function(){C.ctx.__cs=(C.ctx.__cs||0)+1};C.ctx.worldInit();for(let i=0;i<2;i++)C.raf.splice(0).forEach(f=>f(0));
C.R3D.info.programs.push({u:0,a:0,getUniforms(){this.u++},getAttributes(){this.a++}});C.ctx.csApply();C.raf.splice(0).forEach(f=>f(0));
const lc=C.ctx.P.log[C.ctx.P.log.length-1];ok(C.ctx.__cs===1&&C.warmLog.includes('chars')&&lc.tag==='chars'&&lc.drawMs!==undefined,'characters attached -> warm + priming draw (tag chars), original csApply still runs');
/* the player's avatar is rebuilt per PPE set: once the character library is ready, a hidden avatar per body with every gear piece joins one priming draw */
const G=run('',true);const made=[];G.ctx.CHR={ok:false,S:{}};G.ctx.chrMake=o=>{const r={name:'gear-'+made.length,visible:true,isMesh:true,frustumCulled:true,children:[]};made.push(o);return {root:r}};
G.ctx.THREE.Group=function(){this.children=[];this.visible=true;this.parent=null;this.add=c=>this.children.push(c)};
G.ctx.scene.add=function(c){this.children.push(c);c.parent=this};G.ctx.scene.remove=function(c){this.children=this.children.filter(x=>x!==c);c.parent=null};
G.ctx.gw('load');const nG=G.ctx.P.log.length;G.ctx.gw('first-frame');ok(made.length===0,'library not ready: no gear avatars');
G.ctx.CHR.ok=true;let inScene=null;const r0=G.R3D.render;G.R3D.render=function(s){inScene=s.children.some(c=>c.name==='prime-gear'&&c.visible&&c.children.length===3);return r0.apply(this,arguments)};
G.ctx.gw('chars');const lg=G.ctx.P.log[G.ctx.P.log.length-1];
ok(made.length===3&&made.some(o=>o.mask==='papr'&&o.visor&&o.apron&&o.det&&o.glong)&&made.some(o=>o.mask==='ffp'&&o.helm)&&made.some(o=>o.coat),'3 gear avatars (PAPR+visor+apron+detector+long gloves, FFP+helmet, lab coat)');
ok(inScene===true&&lg.tag==='chars'&&lg.drawMs!==undefined,'gear avatars drawn (shown) in a priming pass even with an unchanged program set');
ok(!G.ctx.scene.children.some(c=>c.name==='prime-gear'),'gear avatars removed from the scene after the pass');
G.ctx.gw('chars');ok(made.length===3,'gear avatars built once');
/* a character attached later (csAttach, also via chrSwap) has no program yet: the 'chars' pass draws even with an unchanged program count */
const K=run('',true);let att=0;K.ctx.csAttach=function(n){att++;return {root:{},v2:true}};K.ctx.csApply=function(){};K.ctx.worldInit();for(let i=0;i<2;i++)K.raf.splice(0).forEach(f=>f(0));
const kn=K.ctx.P.log.length;K.ctx.csAttach({m:{glb:null}});K.raf.splice(0).forEach(f=>f(0));const lk=K.ctx.P.log[K.ctx.P.log.length-1];
ok(att===1&&K.ctx.P.log.length===kn+1&&lk.tag==='chars'&&lk.drawMs!==undefined,'new character attached -> priming draw (tag chars) with an unchanged program count');
/* character sources are parsed at world build (chars.js csLoad inside worldInit, perf.js wraps it later): the load hook is installed before
   that call, and each parsed source is compiled once inside the world scene, then removed */
let comp=null;const csrc={name:'rbx-src',parent:null,children:[],visible:true};let resolveSrc;
const X=run('',true,(ctx,R3D,scene)=>{R3D.compile=function(s,c){comp={inScene:s.children.includes(csrc),c}};scene.add=function(o){this.children.push(o);o.parent=this};scene.remove=function(o){this.children=this.children.filter(x=>x!==o);o.parent=null};
 return {csLoadChar:function(){return new Promise(r=>{resolveSrc=r})},worldInit:function(){ctx.__p=ctx.csLoadChar('alex')}}});
X.ctx.worldInit();resolveSrc({scene:csrc});
setTimeout(()=>{ok(!!comp&&comp.inScene===true,'parsed character source compiled inside the world scene (hook installed before csLoad)');
 ok(!X.ctx.scene.children.includes(csrc)&&csrc.parent===null,'source removed from the scene again');
 const lgs=X.ctx.P.log.filter(l=>l.tag==='char-src');ok(lgs.length===1,'char-src logged once');
 finish()},0);
const w0=run('',false);w0.ctx.gw('start');ok(w0.seen===null,'?warm=0: no priming');
function finish(){console.log(fail?'\nFAILED '+fail:'\nALL OK');process.exit(fail?1:0)}

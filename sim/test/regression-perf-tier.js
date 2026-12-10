/* Adaptive quality controller (sim/perf.js), owner perf directive 2026-12-10:
   (1) a tier change never changes a shader program (no needsUpdate on materials, S.recompiles stays 0);
   (2) a visible frame gap > 1 s is recorded and counts as a low window (two in a row step the tier down) instead of being discarded;
   (3) a hidden page records nothing. Runs sim/perf.js in a stubbed scope (no browser). */
const fs=require('fs'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'../perf.js'),'utf8');let fail=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fail++};
let now=0,needs=0;const mats=[{set needsUpdate(v){needs++}}];
const sun={isDirectionalLight:true,castShadow:true,shadow:{mapSize:{set(){}},map:null}};
const R3D={pr:1,setPixelRatio(p){this.pr=p},getPixelRatio(){return this.pr},shadowMap:{enabled:false,type:0,autoUpdate:true,needsUpdate:false},render(){},info:{render:{calls:0,triangles:0}}};
const scene={traverse(f){f(sun);mats.forEach(m=>f({material:m}))}};
const ctx={R3D,scene,THREE:{PCFSoftShadowMap:2,PCFShadowMap:1},performance:{now:()=>now},console:{log(){},warn(){},error:console.error},
 window:{devicePixelRatio:2},location:{search:'?gfx=auto'},localStorage:{getItem(){return null},setItem(){}},navigator:{webdriver:false},
 document:{hidden:false,createElement:()=>({style:{}}),body:{appendChild(){}}},URLSearchParams,worldInit(){}};
ctx.window.PERFDBG=null;vm.createContext(ctx);vm.runInContext(src+';this.PERF=PERF;',ctx);
const P=ctx.PERF;ctx.worldInit();
ok(P.S.tier==='high'&&R3D.shadowMap.enabled===true,'starts high with shadows on');
const frame=dt=>{now+=dt;R3D.render(scene,{})};
/* past warm-up, then two severe gaps */
for(let i=0;i<300;i++)frame(16);needs=0;
frame(1600);frame(16);frame(1700);
ok(P.S.severe===2&&P.S.gaps.length===2&&P.S.gaps[0].ms>=1600,'gaps > 1 s are recorded ('+P.S.severe+')');
ok(P.S.tier==='medium'&&P.S.downs===1,'two severe gaps step the tier down ('+P.S.tier+')');
ok(needs===0&&P.S.recompiles===0,'tier change high -> medium touches no material program (needsUpdate '+needs+')');
P.setTier('low',true);ok(R3D.shadowMap.enabled===true&&needs===0&&P.S.recompiles===0,'low keeps the same shadow program (no recompilation)');
P.setTier('high',true);ok(needs===0&&P.S.recompiles===0&&R3D.pr===1.75,'back to high without recompilation');
ctx.document.hidden=true;const s0=P.S.severe;for(let i=0;i<5;i++)frame(3000);ctx.document.hidden=false;
ok(P.S.severe===s0,'hidden page records no gap');
console.log(fail?'\nFAILED '+fail:'\nALL OK');process.exit(fail?1:0);

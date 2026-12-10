/* Regression of the ?perf=1 diagnostics (sim/perfdiag.js), no browser: the real module in a vm context with stand-ins for the game,
   a controllable clock and a manual requestAnimationFrame.
   Checks: inert without the flag (nothing wrapped, no DOM, no listener, no frame loop); with the flag every hitch class is measured and
   classified (SCRIPT, ANIM, RENDER, LOAD, GAP) and the NAV case (held key, no movement, normal frames) is told apart from a freeze;
   the hitch ring and the frame ring are bounded; the report is JSON.
   node sim/test/regression-perf.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const SRC=fs.readFileSync(path.join(__dirname,'..','perfdiag.js'),'utf8');
let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL',m)}else console.log('ok  ',m)};

function make(search){
 const log={createElement:0,addEventListener:0,raf:0,append:0};let box={style:{},textContent:''};
 const ctx={console,location:{search},navigator:{userAgent:'test'},innerWidth:800,innerHeight:600,devicePixelRatio:1,
  document:{hidden:false,body:{appendChild(){log.append++}},getElementById:()=>null,querySelector:()=>null,createElement(){log.createElement++;return box},documentElement:{appendChild(){}}},
  addEventListener(){log.addEventListener++},PerformanceObserver:undefined};
 let clock=0;const cbs=[];ctx.performance={now:()=>clock};ctx.requestAnimationFrame=f=>{log.raf++;cbs.push(f)};ctx.window=ctx;
 vm.createContext(ctx);
 /* the game, reduced to what the module touches: the frame chain render3D -> worldPre -> chrTick/csTick, R3D.render, sim and UI ticks, loaders, input and position */
 vm.runInContext(`
  var cost={sim:0,ui:0,pre:0,anim:0,render:0,load:0,preLoad:0},clk=null;
  var KEYS={},WBK={dn:{}},W3={joy:{x:0,y:0}},GM={started:true,over:false},NPC={};
  var PL={x:1,z:2,y:0,fl:0,lift:0,sg:0,lock:0},scene={};
  const R3D={info:{render:{calls:321,triangles:123000},memory:{textures:5,geometries:6},programs:[1,2]},render(s,c){tick(cost.render)},domElement:{width:800,height:600}};
  function roomOf(){return 'prod'}
  function advance(){tick(cost.sim)}function updateUI(){tick(cost.ui)}
  function chrTick(){tick(cost.anim)}function csTick(){}
  function propLoad(key,cb){tick(cost.load);cb&&cb()}
  function worldPre(dt){tick(cost.pre);if(cost.preLoad)propLoad('inside');chrTick(dt);csTick(dt)}
  function worldPost(){}
  function render3D(dt){worldPre(dt);R3D.render(scene,{});worldPost(dt)}
  function gameFrame(dt){advance(dt);render3D(dt);updateUI()}
 `,ctx);
 ctx.tick=ms=>{clock+=ms};vm.runInContext('function tick(ms){__adv(ms)}',ctx);ctx.__adv=ms=>{clock+=ms};
 const refs=vm.runInContext('({advance,render3D,worldPre,chrTick,propLoad,render:R3D.render})',ctx);
 vm.runInContext(SRC,ctx);
 return {ctx,log,box,refs,cbs,set clock(v){clock=v},get clock(){return clock}};
}
const C=(m,o)=>Object.assign(m.ctx.cost,{sim:0,ui:0,pre:0,anim:0,render:0,load:0,preLoad:0},o);

/* 1. inert without the flag */
{const m=make('?x=1');const now=vm.runInContext('({advance,render3D,worldPre,chrTick,propLoad,render:R3D.render})',m.ctx);
 ok(m.log.raf===0&&m.log.createElement===0&&m.log.addEventListener===0&&m.log.append===0,'no flag: no frame loop, no DOM, no listener');
 ok(Object.keys(now).every(k=>now[k]===m.refs[k]),'no flag: no function wrapped');
 ok(typeof m.ctx.__perfLog==='undefined'&&typeof m.ctx.__perfDiag==='undefined','no flag: no global added');
 const m2=make('?perf=0');ok(m2.log.raf===0&&typeof m2.ctx.__perfLog==='undefined','?perf=0 is off');}

/* driver: one game frame at timestamp ts, then our tick at that timestamp; the next frame starts `gap` ms after this one */
function drive(m){let ts=1000;
 return {frame(work,gap,after){m.clock=ts;C(m,work||{});vm.runInContext('gameFrame(.016)',m.ctx);const t=m.cbs[m.cbs.length-1];
   m.clock=ts;t(ts);
   if(after)after();      /* asset work between this tick and the next frame (promise callbacks) */
   ts+=gap;},
  get ts(){return ts}}}
const diag=m=>m.ctx.__perfDiag;
const last=m=>{const h=diag(m).hitches();return h[h.length-1]};

/* 2. wrappers on, one test per class */
{const m=make('?perf=1'),d=drive(m);
 ok(typeof m.ctx.__perfLog==='function'&&m.log.raf===1&&m.log.createElement===1,'flag: overlay element and frame loop are created');
 ok(m.ctx.advance!==m.refs.advance&&m.ctx.render3D!==m.refs.render3D&&m.ctx.chrTick!==m.refs.chrTick,'flag: game functions are wrapped');
 for(let i=0;i<5;i++)d.frame({sim:1,pre:1,anim:1,render:2},16);
 ok(diag(m).hitches().length===0,'normal frames (16 ms) are no hitch');
 /* SCRIPT: our update dominates the frame whose gap is long */
 d.frame({sim:60,pre:10,anim:1,render:3},90);d.frame({sim:1},16);
 ok(last(m)&&last(m).cls==='SCRIPT'&&last(m).topScript==='advance','SCRIPT: sim update 60 of 90 ms -> '+JSON.stringify(last(m)&&[last(m).cls,last(m).topScript]));
 /* ANIM */
 d.frame({sim:1,pre:2,anim:75,render:3},95);d.frame({sim:1},16);
 ok(last(m).cls==='ANIM'&&last(m).animMs>=70,'ANIM: character animation 75 of 95 ms -> '+last(m).cls);
 /* RENDER */
 d.frame({sim:1,pre:2,anim:1,render:100},120);d.frame({sim:1},16);
 ok(last(m).cls==='RENDER'&&last(m).renderMs>=99&&last(m).newTextures===0,'RENDER: submit 100 of 120 ms -> '+last(m).cls);
 /* LOAD between frames (a promise callback parses a GLB) */
 d.frame({sim:1,pre:1,render:2},110,()=>{m.ctx.cost.load=90;vm.runInContext("propLoad('prop_x')",m.ctx)});d.frame({sim:1},16);
 ok(last(m).cls==='LOAD'&&last(m).loadMs>=89,'LOAD: asset parse between frames 90 of 110 ms -> '+last(m).cls);
 /* LOAD inside the frame (worldPre starts a load): not counted as SCRIPT */
 d.frame({sim:1,pre:1,preLoad:1,load:80,render:2},100);d.frame({sim:1},16);
 ok(last(m).cls==='LOAD'&&last(m).updateMs<20,'LOAD inside the update: counted as load, not as script (update '+last(m).updateMs+' ms)');
 /* GAP: all measured work is small, the frame is late anyway */
 d.frame({sim:2,pre:2,anim:1,render:3},150);d.frame({sim:1},16);
 ok(last(m).cls==='GAP'&&last(m).restMs>130,'GAP: 8 ms of work in a 150 ms gap -> '+last(m).cls+' rest '+last(m).restMs);
 /* threshold */
 const n0=diag(m).hitches().length;d.frame({sim:1,render:30},45);d.frame({sim:1},16);
 ok(diag(m).hitches().length===n0,'a 45 ms gap is below the hitch threshold');
 /* draw calls and triangles come from the renderer of the last frame */
 const w=diag(m).window(2000);ok(w.calls===321&&w.tris===123000,'draw calls and triangles read from renderer.info of the frame');
 /* the overlay shows the numbers after 500 ms */
 for(let i=0;i<40;i++)d.frame({sim:1,pre:1,render:2},16);
 ok(/FPS/.test(m.box.textContent)&&/Draws 321/.test(m.box.textContent)&&/SCRIPT/.test(m.box.textContent),'overlay text has fps, draw calls and hitch classes');
 const rep=m.ctx.__perfLog();ok(rep.hitches.length>=5&&rep.totals.hitchesByClass.SCRIPT>=1&&JSON.parse(m.ctx.__perfLog(true)).tool==='perfdiag v1','__perfLog() returns the report and the JSON text');
 ok(rep.hitches.every(h=>typeof h.t==='number'&&h.room==='prod'&&h.x===1&&h.floor===0),'hitch records carry time, class, numbers, position, floor, room');
 m.ctx.__perfDiag.reset();ok(m.ctx.__perfLog().hitches.length===0,'reset clears the log');
}

/* 3. NAV: key held, no movement, normal frames -> NAV; moving, frozen frames or a card -> not NAV */
{const m=make('?perf=1'),d=drive(m),nav=()=>diag(m).hitches().filter(h=>h.cls==='NAV');
 for(let i=0;i<10;i++)d.frame({sim:1,render:2},16);
 m.ctx.KEYS.KeyW=true;for(let i=0;i<20;i++)d.frame({sim:1,render:2},16);   /* 320 ms */
 ok(nav().length===0,'NAV: not before 0.5 s');
 for(let i=0;i<20;i++)d.frame({sim:1,render:2},16);
 ok(nav().length===1&&nav()[0].keys==='KeyW'&&nav()[0].gapMs>=500,'NAV: W held > 0.5 s, position unchanged, normal frames');
 for(let i=0;i<40;i++)d.frame({sim:1,render:2},16);
 ok(nav().length===1,'NAV is reported once per hold');
 m.ctx.KEYS.KeyW=false;d.frame({},16);m.ctx.KEYS.KeyW=true;for(let i=0;i<45;i++){m.ctx.PL.z-=.05;d.frame({sim:1,render:2},16)}
 ok(nav().length===1,'no NAV while the player moves');
 m.ctx.KEYS.KeyW=false;d.frame({},16);d.frame({},16);
 m.ctx.KEYS.KeyW=true;for(let i=0;i<8;i++)d.frame({sim:1,render:2},16);d.frame({sim:60,render:2},100);for(let i=0;i<8;i++)d.frame({sim:1,render:2},16);
 ok(nav().length===1,'a freeze while a key is held is not NAV (counter restarts)');
 const k=diag(m).hitches().filter(h=>h.cls!=='NAV').length;ok(k>=1,'... and the freeze itself is a classified hitch');
 m.ctx.KEYS.KeyW=false;d.frame({},16);d.frame({},16);
 m.ctx.PL.lock=1;m.ctx.KEYS.KeyW=true;for(let i=0;i<60;i++)d.frame({sim:1,render:2},16);m.ctx.PL.lock=0;
 ok(nav().length===1,'no NAV while input is locked (cutscene / lift)');
 m.ctx.KEYS.KeyW=false;d.frame({},16);m.ctx.WBK.dn.KeyS=true;for(let i=0;i<45;i++)d.frame({sim:1,render:2},16);
 ok(nav().length===2&&nav()[1].keys==='KeyS','NAV also reads the WB-101 held-key state');
}

/* 4. bounded memory */
{const m=make('?perf=1'),d=drive(m);
 for(let i=0;i<400;i++){d.frame({sim:70},90)}
 ok(diag(m).hitches().length===64&&m.ctx.__perfLog().hitches.length===64,'hitch ring is bounded (64) after 400 hitches');
 ok(m.ctx.__perfLog().totals.hitchesByClass.SCRIPT>=399,'class totals keep counting beyond the ring');
 for(let i=0;i<3000;i++)d.frame({sim:1},16);
 const w=diag(m).window(1e9);ok(w.n<=1024,'frame ring is bounded (<=1024 frames), window n='+w.n);
 ok(m.log.createElement===1&&m.log.append===1,'one overlay element for the whole run (no per-frame DOM)');
}
console.log(bad?'\nFAILED '+bad:'\nALL OK');process.exit(bad?1:0);

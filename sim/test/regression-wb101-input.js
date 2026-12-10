/* Walking input regression (sim/wb101-game.js, section "walking: one speed, independent of the frame rate"): the distance a held key
   produces is speed x the time the key was really down, whether the frame rate is 1, 4 or 60 fps; short taps are not stretched to a
   whole frame; the legacy key state (cleared on focus loss) releases the key.                  node sim/test/regression-wb101-input.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const g=fs.readFileSync(path.join(__dirname,'..','wb101-game.js'),'utf8'),a=g.indexOf('const WBK='),b=g.indexOf('/* ---------- movement safety net');
assert(a>0&&b>a);
const KEYS={},W3={joy:{x:0,y:0}},seen=[];let worldPre=dt=>{seen.push({fwd:-W3.joy.y,side:W3.joy.x,keysW:!!KEYS.KeyW,dt})};
const ctx={KEYS,W3,addEventListener(){},performance:{now:()=>0},console,worldPre};vm.createContext(ctx);
vm.runInContext(g.slice(a,b).replace('{const wp0=worldPre;worldPre=function','{const wp0=worldPre;worldPre=function')+';this.X={WBK,wbkDown,wbkUp,wbkInput,get wp(){return worldPre}}',ctx);
let n=0;const ok=(t,f)=>{f();n++;console.log('  ok  '+t)};
/* simulate: key W held from t0 to t1 (ms); frames every `step` ms; integrate fwd share x span = distance in "m" at 1 m/s */
function dist(step,t0,t1,total=3000){const X=ctx.X;X.WBK.dn={};X.WBK.t={};X.WBK.acc={};X.WBK.last=0;let d=0,down=false;const B=10000;X.wbkInput(B);
 for(let t=step;t<=total+1e-9;t+=step){/* events inside (t-step,t] happen before the frame at t */
  if(!down&&t0>t-step&&t0<=t){X.wbkDown('KeyW',B+t0);down=true}if(down&&t1>t-step&&t1<=t){X.wbkUp('KeyW',B+t1);down=false}
  const r=X.wbkInput(B+t);d+=r.fwd*step/1000}return d}
ok('held 1.0 s gives 1.0 s of walking at 1, 4, 10 and 60 fps',()=>{for(const st of[1000,250,100,16.667])assert(Math.abs(dist(st,500,1500)-1)<1e-6,'fps step '+st)});
ok('a 0.3 s tap inside a 1 s frame is 0.3 s of walking, not a whole frame',()=>{assert(Math.abs(dist(1000,1100,1400)-.3)<1e-6);assert(Math.abs(dist(250,1100,1400)-.3)<1e-6)});
ok('a tap that starts and ends between two frames is not lost',()=>{assert(Math.abs(dist(1000,100,250)-.15)<1e-6)});
ok('a key still held when the frame ends counts up to the frame end and continues next frame',()=>{assert(Math.abs(dist(500,200,2900)-2.7)<1e-6)});
ok('opposite keys cancel, share never exceeds 1',()=>{const X=ctx.X;X.WBK.dn={};X.WBK.t={};X.WBK.acc={};X.WBK.last=0;X.wbkInput(1000);X.wbkDown('KeyW',1000);X.wbkDown('ArrowUp',1000);X.wbkDown('KeyS',1000);const r=X.wbkInput(1100);assert.equal(r.fwd,0);X.wbkUp('KeyS',1100);const r2=X.wbkInput(1200);assert.equal(r2.fwd,1)});
ok('wrapped worldPre feeds analog input, hides the on/off key and restores both; legacy-cleared key is released',()=>{const X=ctx.X;X.WBK.dn={};X.WBK.t={};X.WBK.acc={};X.WBK.last=0;seen.length=0;
 ctx.performance.now=()=>1000;X.wp(.1);X.wbkDown('KeyW',1100);KEYS.KeyW=1;ctx.performance.now=()=>1600;X.wp(.1);
 const s=seen[seen.length-1];assert(Math.abs(s.fwd-500/600)<1e-9&&s.keysW===false&&W3.joy.y===0&&KEYS.KeyW===1);
 delete KEYS.KeyW;ctx.performance.now=()=>2100;X.wp(.1);assert(!X.WBK.dn.KeyW,'key released when legacy state is cleared')});
console.log(n+' passed');

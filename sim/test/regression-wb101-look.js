/* Mouse look never depends on a prompt/marker/hand state (QA 1680c6c 03-cont-cur): a drag that starts on a hotspot marker or the prompt turns the view,
   the world's own canvas drag is not doubled, no look while locked/blocked/holding, a drag over a marker is not a click. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const g=fs.readFileSync(path.join(__dirname,'..','wb101-game.js'),'utf8'),a=g.indexOf('const WBL={'),b=g.indexOf('/* a hand interaction that survived');assert.ok(a>0&&b>a);
const L={};const document={addEventListener:(n,f,c)=>{(L[n]=L[n]||[]).push({f,c})}};
const PL={ry:1,pt:0},FPC={lock:false,sens:1};let blocked=false;const HX={mode:'idle'};
const fpLook=(dy,dp)=>{PL.ry+=dy;PL.pt=Math.max(-1.25,Math.min(1.25,PL.pt+dp))};
const ctx={document,PL,FPC,HX,fpLook,VIEW:'fp',gmBlocked:()=>blocked,setTimeout:()=>0,console};vm.createContext(ctx);vm.runInContext(g.slice(a,b),ctx);
const fire=(n,e)=>{for(const l of L[n]||[])l.f(e)};
const marker={id:'',closest:s=>/#hsl/.test(s)?marker:null},canvas={id:'c',closest:()=>null},other={id:'x',closest:()=>null};
const drag=(tg,x0,x1,world)=>{const ry0=PL.ry;fire('pointerdown',{target:tg,pointerType:'mouse',button:0,pointerId:1,clientX:x0,clientY:300});
 for(let x=x0+20;;x+=20){const xx=Math.min(x,x1);if(world)PL.ry-=(xx-(xx-20<x0?x0:xx-20))*.0042;fire('pointermove',{pointerId:1,clientX:xx,clientY:300,pointerType:'mouse'});if(xx>=x1)break}
 fire('pointerup',{pointerId:1});return PL.ry-ry0};
let n=0;const ok=(t,f)=>{f();n++;console.log('  ok  '+t)};
ok('drag starting on a hotspot marker turns the view (Alex in front of the camera)',()=>assert.ok(Math.abs(drag(marker,300,520))>.5));
ok('drag starting on the canvas turns the view once (world handler present: not doubled)',()=>{const d=drag(canvas,300,520,true);assert.ok(Math.abs(d+.924)<.01,'turned '+d)});
ok('drag on another element does nothing',()=>assert.equal(drag(other,300,520),0));
ok('no fallback look while the pointer is locked, a card blocks, or a held object is manipulated',()=>{FPC.lock=true;assert.equal(drag(marker,300,520),0);FPC.lock=false;blocked=true;assert.equal(drag(marker,300,520),0);blocked=false;HX.mode='manip';assert.equal(drag(marker,300,520),0);HX.mode='idle'});
ok('a drag longer than 8 px does not click the marker, a tap does',()=>{let stopped=0;const ev=()=>({target:marker,stopPropagation:()=>stopped++,preventDefault(){}});drag(marker,300,520);fire('click',ev());assert.equal(stopped,1);
 fire('pointerdown',{target:marker,pointerType:'mouse',button:0,pointerId:1,clientX:5,clientY:5});fire('pointerup',{pointerId:1});fire('click',ev());assert.equal(stopped,1,'a tap is a click')});
console.log(n+' passed');

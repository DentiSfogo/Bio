/* Movement safety net (owner P0 2026-12-10): invalid states are repaired, a held key without progress relocates the player, the manual reset works,
   characters never collide with the player. Real collide() / nav.js code; booth rects as in regression-wb101-booth.js. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=fs.existsSync(path.join(__dirname,'wb101-game.js'))?__dirname:path.resolve(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(dir,f),'utf8');
const game=rd('wb101-game.js'),world=rd('world.js'),nav=rd('nav.js');
const a=game.indexOf('/* ---------- movement safety net'),b=game.indexOf('/* observation handles');assert.ok(a>0&&b>a);
const body=game.slice(a,b).replace(/\{const ws0=worldPre;[^\n]*\n/,'').replace(/try\{addEventListener\([^\n]*\n/,'').replace(/\{const mb0=gmMenuBtn;[^\n]*\n/,'');
const collide=world.slice(world.indexOf('function collide('),world.indexOf('function roomOf('));
const tele=world.slice(world.indexOf('function teleport('),world.indexOf('function liftRide('));
const search=nav.slice(nav.indexOf('const NG='),nav.indexOf('/* dove porta la scia'));
/* booth as it was before the P0 fix: bench collider 0.02 m from the east wall rect = the pocket at (-12.45, 0.5) */
const rects=[[-14.95,-.85,-12.05,-.65],[-14.95,-.8,-14.85,1.75],[-12.15,-.8,-12.05,1.75],[-14.53,-.75,-12.47,.2],[-14.84,.27,-14.16,.93]];
const fx=`const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));const FLY=[0,4.5,9,13.5];const NAV=[{b:[-17.7,17.6,-4.3,14.5],c:[[-11.3,1.9,.36]],r:${JSON.stringify(rects)}},{b:[-17.7,16.7,-4.3,4.3],c:[],r:[]}];
const PL={x:0,z:0,fl:0,y:0,ry:0,st:null,vx:0,vz:0};const KEYS={},W3={ok:true,joy:{x:0,y:0}},GM={started:true,over:false},WBG={pose:false},WBK={dn:{}},VIEW='fp';
const WBG_Q=new URLSearchParams(''),WBG_ENTRY={x:10.4,z:6.1};const toasts=[],evs=[];const toast=m=>toasts.push(m);const BIO={emit:(n,d)=>evs.push([n,d])};const gmBlocked=()=>false;`;
const ctx={assert,console,URLSearchParams};vm.createContext(ctx);
vm.runInContext(fx+collide+tele+search+body+';this.T={wbsStep,wbsTarget,wbsApply,wbsReset,wbsTick,WBS,PL,KEYS,GM,W3,WBG,toasts,evs,collide,navFree,FLY}',ctx);
const T=ctx.T,PL=T.PL;
const S=()=>({rec:[],still:0,wx:0,wz:0,wfl:0});
const o=(x,z,extra)=>Object.assign({dt:.5,held:true,x,z,y:0,fl:0,floorY:0,free:true,busy:false},extra);
/* 1. watchdog: 2 s of held input without progress -> stuck; progress, no input, busy never trigger */
{const s=S();let r=null;for(let i=0;i<4;i++)r=T.wbsStep(s,o(1,1));assert.equal(r,null,'1.5 s is not enough');r=T.wbsStep(s,o(1,1));assert.deepEqual(JSON.parse(JSON.stringify(r)),{a:'stuck'},'2 s held without progress');
 const s2=S();for(let i=0;i<20;i++)assert.equal(T.wbsStep(s2,o(1+i*.2,1)),null,'sliding along a wall is progress');
 const s3=S();for(let i=0;i<20;i++)assert.equal(T.wbsStep(s3,o(1,1,{held:false})),null,'no input');
 const s4=S();for(let i=0;i<20;i++)assert.equal(T.wbsStep(s4,o(1,1,{busy:true})),null,'card/lift/stairs');}
/* 2. invalid states */
{const s=S();assert.equal(T.wbsStep(s,o(NaN,1)).a,'void');assert.equal(T.wbsStep(s,o(1,1,{free:false})).a,'inside');assert.equal(T.wbsStep(s,o(1,1,{y:-3})).a,'floor');assert.equal(T.wbsStep(s,o(1,1,{y:-.03})),null,'within tolerance')}
/* 3. repair against the real geometry */
{Object.assign(PL,{x:-13.5,z:1.3,fl:0,y:0});const W=T.WBS;W.rec.length=0;T.wbsStep(W,o(-13.5,1.3));T.wbsStep(W,o(-13.5,2.0,{dt:.1}));
 /* inside the bench: depenetrated by collide to a free point, no relocation */
 PL.x=-13.5;PL.z=-.2;PL.y=0;assert.equal(T.navFree(PL.x,PL.z,0),false);T.wbsApply('inside','t');assert.ok(T.navFree(PL.x,PL.z,0),'depenetrated');
 /* below the floor */
 PL.y=-7;T.wbsApply('floor','t');assert.equal(PL.y,0);
 /* NaN position -> last valid record */
 PL.x=NaN;PL.z=NaN;T.wbsApply('void','t');assert.ok(Number.isFinite(PL.x)&&T.navFree(PL.x,PL.z,0),'recovered from NaN');
 /* floor 1 safe, unknown level falls back to 0 */
 PL.fl=7;PL.x=0;PL.z=0;T.wbsApply('void','t');assert.equal(PL.fl,0)}
/* 4. the real pocket: walk into (-12.45, 0.5), hold the key, the watchdog moves the player out, >= 0.8 m, to a free point */
{const W=T.WBS;W.rec.length=0;W.still=0;Object.assign(PL,{x:-12.9,z:1.6,fl:0,y:0,st:null});T.KEYS.KeyW=true;let relocated=0;
 for(let i=0;i<5;i++){W.rec.length||T.wbsStep(W,o(PL.x,PL.z));}
 /* walk toward the corner, one step per .1 s, like plMove does (target behind the bench) */
 for(let t=0;t<400;t++){const dx=-12.4-PL.x,dz=.1-PL.z,d=Math.hypot(dx,dz)||1,q=T.collide(PL.x+dx/d*.05,PL.z+dz/d*.05,0);PL.x=q[0];PL.z=q[1];const n0=W.n;T.wbsTick(.1);if(W.n>n0){relocated++;break}}
 assert.equal(relocated,1,'stuck player is relocated');assert.ok(T.navFree(PL.x,PL.z,0));assert.ok(T.toasts.includes('Position zurückgesetzt'));assert.ok(T.evs.some(e=>e[0]==='wb101:safe'));
 assert.ok(Math.hypot(PL.x+12.45,PL.z-.5)>=.7,'out of the pocket '+PL.x+','+PL.z);T.KEYS.KeyW=false}
/* 5. manual reset: works anywhere valid, not on stairs, not in pose mode, not after the end */
{Object.assign(PL,{x:-13.2,z:1.4,fl:0,y:0,st:null});T.WBS.rec.length=0;T.wbsStep(T.WBS,o(-13.2,1.4));T.wbsStep(T.WBS,o(-12.8,1.4));
 assert.equal(T.wbsReset(),true);assert.ok(T.navFree(PL.x,PL.z,0));PL.st=0;assert.equal(T.wbsReset(),false,'not on stairs');PL.st=null;T.WBG.pose=true;assert.equal(T.wbsReset(),false,'not in pose mode');T.WBG.pose=false;T.GM.over=true;assert.equal(T.wbsReset(),false);T.GM.over=false}
/* 6. nothing in the code base lets a character block the player: collide() knows only NAV, and no character module touches NAV */
assert.ok(!/NPC|chars|WBC|trainer/i.test(collide),'collide() is geometry only');
for(const f of['chars.js','wb101-chars.js','wb101-instructor.js'])if(fs.existsSync(path.join(dir,f)))assert.ok(!/NAV\s*\[|artBlock\(/.test(rd(f)),f+' must not add colliders');
/* 7. the door interlock cannot deadlock: from every state and side, once the conditions hold and the player stands at the door, it opens within 20 ticks;
      a locked door always names a reason that a hotspot can resolve (badge: wbe:badge, ppe: wbe:tuta..guanti) */
{const da=game.indexOf('const WBE_DOOR_C='),db=game.indexOf('const WBE={S:null');assert.ok(da>0&&db>da);const c2={assert};vm.createContext(c2);
 vm.runInContext(game.slice(da,db)+';this.F={wbeDoorCreate,wbeDoorStep,wbeDoorOpen}',c2);const F=c2.F;
 for(const st of['locked','closed','opening','open','closing'])for(const side of['out','in'])for(const dist of[0,1,2,5]){
  const D=F.wbeDoorCreate();D.state=st;D.t0=0;let tick=1,opened=false;for(;tick<=20;tick++){F.wbeDoorStep(D,{tick,dist:Math.min(dist,1.2),side,badge:true,done:true});if(D.state==='open'){opened=true;break}}
  assert.ok(opened,'opens '+st+' '+side+' d'+dist)}
 for(const side of['out','in']){const D=F.wbeDoorCreate();F.wbeDoorStep(D,{tick:1,dist:.5,side,badge:false,done:false});assert.equal(D.state,'locked');assert.ok(['badge','ppe'].includes(D.reason),'reason named')}
 /* no input combination leaves the machine in an unknown state */
 const D=F.wbeDoorCreate();for(let i=0;i<500;i++){F.wbeDoorStep(D,{tick:i,dist:(i*7%30)/10,side:i%3?'out':'in',badge:!!(i%5),done:!!(i%4)});assert.ok(['locked','closed','opening','open','closing'].includes(D.state))}}
{const ok=/^(world|art|art-[a-z0-9-]+|wb101-game|wb101-world|nav|fx|interact|cart)\.js$/;const bad=fs.readdirSync(dir).filter(f=>f.endsWith('.js')&&!ok.test(f)&&/NAV\[[^\]]*\]\.(r|c)\.push|artBlock\(/.test(rd(f)));
 assert.deepEqual(bad,[],'only geometry modules may add colliders (no character, audio or UI module): '+bad)}
console.log('PASS wb101-safety (watchdog, repair, pocket, manual reset, characters)');

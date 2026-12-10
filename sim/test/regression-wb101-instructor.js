/* Instructor behaviour of the character system 2 Alex (sim/wb101-chars.js on top of sim/chars.js), without a browser.
   A small room with one station on the north wall. The game's intents (guide, wait, demonstrate, observe, respond) are fed in as the game
   emits them; locomotion is the real planner (csLoco) on the real clip library.
   - her place is walkable, beside the trainee's place (1.0..2.7 m from him), never on his line to the station, with a free view of him;
   - guide: she walks there (never faster than the speed policy), then faces the trainee and indicates the station once;
   - demonstrate: turned between station and trainee, arm aimed at the anchor, gaze changes between anchor and trainee;
   - observe: looks at the trainee's hands, listening pose, no pointing;  respond: a walk order is dropped, she turns to the trainee;
   - the trainee walks into her: she makes room;  no station / other floor / no run: the companion (sim/ux.js) is in charge again.
                                                                                   node sim/test/regression-wb101-instructor.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const D=path.join(__dirname,'..','..'),src=fs.readFileSync(path.join(D,'sim','chars.js'),'utf8'),wsrc=fs.readFileSync(path.join(D,'sim','wb101-chars.js'),'utf8');
const a=src.indexOf('/* ================= CHARACTER SYSTEM 2'),b=src.lastIndexOf('{const wi=worldInit');assert.ok(a>0&&b>a,'system 2 section found');
const wa=wsrc.indexOf('/* ================= INSTRUCTOR BEHAVIOUR'),wb=wsrc.indexOf("if(typeof module!=='undefined'");assert.ok(wa>0&&wb>wa,'instructor section found');
const c=vm.createContext({console,self:{},window:{},performance:{now:()=>0}});c.self=c;
vm.runInContext(fs.readFileSync(path.join(D,'vendor','three.min.js'),'utf8'),c);
/* the room: 8 x 6 m, walls 0.3 m, a machine block at the north wall with the station anchor on it */
vm.runInContext(`var clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
var navFree=(x,z)=>x>.3&&x<7.7&&z>.3&&z<5.7&&!(x>3.1&&x<4.9&&z<.9);
var navClear=(p,q)=>{const d=Math.hypot(q.x-p.x,q.z-p.z),n=Math.max(1,Math.ceil(d/.1));for(let k=0;k<=n;k++)if(!navFree(p.x+(q.x-p.x)*k/n,p.z+(q.z-p.z)*k/n))return false;return true};
var navCompute=(f,g)=>({R:[{x:f.x,z:f.z,fl:f.fl,y:0},{x:g.x,z:g.z,fl:g.fl,y:0}],ok:navClear(f,g)}),navRouteValid=r=>!!(r&&r.ok);
var PL={x:7,z:5,fl:0,y:0,ry:0,st:null,lift:null,sg:null,eye:1.68},GM={started:true,over:false},VIEW='fp',gmBlocked=()=>false,RUN=true,wbSnap=()=>RUN?{mode:'guided'}:null;
var HSI={'wb:plate':{id:'wb:plate',x:4,y:1.05,z:.55,fl:0}},hsSpot=h=>({x:h.x,z:h.z+1.45,fl:0});
var SUBS=[],wbOnAlex=f=>{SUBS.push(f)},BIO={on(){}} ,COMPANION=0,uxAlexTick=function(){COMPANION++};var NPC={};`+src.slice(a,b)+wsrc.slice(wa,wb)+
 ';this.X={CS,csLoco,csFoot,csLibMake,csSpeed,csWrap,WBI,wbiSpot,wbiTrainee,wbiTick,wbiIntent,NPC,PL,SUBS,tick:()=>uxAlexTick(),companion:()=>COMPANION,setRun:v=>{RUN=v},navFree,navClear};',c);
const X=c.X;let n=0;const bad=[];const ok=(name,fn)=>{try{fn();n++;console.log('  ok  '+name)}catch(e){bad.push(name);console.log('  FAIL '+name+'\n       '+String(e&&e.message||e).split('\n')[0])}};
const CD=path.join(D,'assets','characters'),J=JSON.parse(fs.readFileSync(path.join(CD,'clips-f.json'),'utf8')),buf=fs.readFileSync(path.join(CD,'clips-f.bin')),L=X.csLibMake('f',J,buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
const ST={id:'wb:plate',x:4,y:1.05,z:.55,fl:0},wrap=X.csWrap,ang=(p,q)=>Math.atan2(q.x-p.x,q.z-p.z);
const mk=()=>({v2:1,K:{rs:1},L,s:1,lo:{mode:'idle',u:0,plan:null,idleT:0,idleN:0},vry:0,lx:null,lz:null,ft:{L:X.csFoot(),R:X.csFoot()},gest:null,spk:false});
let seq=0;const intent=(k,target,o)=>Object.assign({intent:k,target,lookAt:'player',gesture:null,say:null,reason:'',step:'s',mode:'guided',exam:false,seq:++seq},o||{});
/* gestures and expressions need the mixer: recorded instead (same names as sim/chars.js) */
const calls=[];vm.runInContext('csGesture=function(c,id){if(c.lo.mode!=="idle")return false;c.gest={id};G.push("g:"+id);return true};csExpr=function(c,n){G.push("e:"+n);return true};',Object.assign(c,{G:calls}));
const fresh=(px,pz)=>{const ch=mk(),nn={id:'trainer',x:6.6,y:0,z:4.6,fl:0,ry:-2.4,path:[],v:1.45,vis:true,look:true,m:{glb:ch}};ch.vry=nn.ry;X.NPC.trainer=nn;Object.assign(X.PL,{x:px,z:pz,fl:0,ry:0});X.CS.t=0;X.setRun(true);
 X.WBI.i=null;X.WBI.spot=null;X.WBI.held=false;X.WBI.err=null;calls.length=0;return {ch,nn}};
/* one frame = the game's order: behaviour tick, then locomotion. each(t,standing) sees the state the tick worked on. A one-shot gesture (settle after a
   stop or a turn, nod, wave) is given 0.8 s, as the animation layer would */
const step=(ch,nn,secs,each)=>{const dt=1/60;let t=0,vmax=0;for(;t<secs;t+=dt){X.CS.t+=dt;const x0=nn.x,z0=nn.z,st=!nn.path.length&&ch.lo.mode==='idle';X.tick();
  if(each&&each(t,st&&!nn.path.length)===false)break;X.csLoco(ch,nn,dt);vmax=Math.max(vmax,Math.hypot(nn.x-x0,nn.z-z0)/dt);if(ch.gest){ch.gest._u=(ch.gest._u||0)+dt;if(ch.gest._u>.8)ch.gest=null}}return {t,vmax}};
const segDist=(p,a2,b2)=>{const dx=b2.x-a2.x,dz=b2.z-a2.z,l=dx*dx+dz*dz,k=l?Math.max(0,Math.min(1,((p.x-a2.x)*dx+(p.z-a2.z)*dz)/l)):0;return Math.hypot(p.x-a2.x-dx*k,p.z-a2.z-dz*k)};
assert.equal(X.SUBS.length,1,'the layer subscribes to the intents once');const feed=i=>X.SUBS[0](i);

ok('her place: walkable, beside the trainee, off his line to the station, he stays in view',()=>{
 for(const [px,pz] of[[7,5],[4,2],[3.2,1.9],[5.2,1.7],[1,5],[4,3.3]]){const {nn}=fresh(px,pz),P=X.wbiTrainee(ST),q=X.wbiSpot(nn,ST);assert.ok(q,'a place for trainee at '+px+','+pz);
  assert.ok(X.navFree(q.x,q.z),'walkable');const d=Math.hypot(q.x-P.x,q.z-P.z);assert.ok(d>=1&&d<=2.7,'distance to the trainee '+d.toFixed(2));
  assert.ok(segDist(q,P,ST)>.6,'not on his line to the station ('+segDist(q,P,ST).toFixed(2)+' m)');assert.ok(X.navClear(q,P),'free view');
  assert.ok(Math.hypot(q.x-ST.x,q.z-ST.z)<3,'at the station')}});

ok('guide: walks to her place at walking pace, faces the trainee, indicates the station once',()=>{const {ch,nn}=fresh(7,5);feed(intent('guide',ST,{reason:'next-station'}));
 X.tick();assert.ok(X.WBI.held&&nn.look===false,'she is under instructor control');assert.ok(nn.path.length>0,'walk order');assert.equal(X.companion(),0,'companion not consulted');
 const q=X.WBI.spot,L0=Math.hypot(q.x-nn.x,q.z-nn.z);let aims=0,was=false;
 const r=step(ch,nn,14,()=>{const on=!!ch.aim;if(on&&!was)aims++;was=on});
 assert.ok(Math.hypot(nn.x-q.x,nn.z-q.z)<.05,'arrived at her place');assert.ok(r.vmax<2.45,'never faster than a brisk walk ('+r.vmax.toFixed(2)+' m/s over '+L0.toFixed(1)+' m)');
 assert.ok(Math.abs(wrap(ang(nn,X.PL)-nn.ry))<.31,'turned to the trainee');assert.equal(aims,1,'indicated once');assert.equal(ch.look,'player','eye contact');
 feed(intent('wait',ST,{reason:'lagging'}));aims=0;was=false;step(ch,nn,6,()=>{const on=!!ch.aim;if(on&&!was)aims++;was=on});assert.ok(aims>=1&&aims<=2,'lagging: indicates again ('+aims+')');assert.equal(nn.path.length,0,'stays')});

ok('demonstrate: between station and trainee, indicates the anchor once, gaze changes between anchor and trainee',()=>{const {ch,nn}=fresh(7,5);feed(intent('guide',ST));step(ch,nn,12);
 Object.assign(X.PL,{x:4,z:2.0,ry:0});feed(intent('demonstrate',ST,{lookAt:'target',gesture:'point',reason:'at-station',say:'wb_x'}));
 let aimT=0,lookT=0,lookP=0,total=0,edges=0,was=false;step(ch,nn,20,(t,st)=>{if(!st)return;total++;if(!!ch.aim!==was){was=!!ch.aim;if(was)edges++}if(ch.aim){aimT++;assert.ok(Math.abs(ch.aim.x-ST.x)<1e-6&&Math.abs(ch.aim.y-ST.y)<1e-6,'aims at the anchor')}if(ch.look==='player')lookP++;else if(ch.look)lookT++});
 const d=Math.hypot(nn.x-X.PL.x,nn.z-X.PL.z);assert.ok(d>=.95&&d<=3.2,'beside the trainee ('+d.toFixed(2)+' m)');assert.ok(X.navClear(nn,X.PL),'sees him');
 const dT=ang(nn,ST),dP=ang(nn,X.PL),e1=Math.abs(wrap(nn.ry-dT)),e2=Math.abs(wrap(nn.ry-dP)),sp=Math.abs(wrap(dP-dT));assert.ok(e1<=sp+.31&&e2<=sp+.31,'turned between station and trainee');
 assert.ok(aimT>0&&edges===1,'indicates the anchor once in 20 s, not again and again ('+edges+' times, '+(aimT/total).toFixed(2)+' of the time)');assert.ok(lookT>total*.15&&lookP>total*.25,'looks at both ('+(lookT/total).toFixed(2)+' / '+(lookP/total).toFixed(2)+')');
 assert.ok(calls.includes('e:soft'),'friendly face')});

ok('observe: watches the hands in a listening pose, no pointing; exam: never looks for eye contact',()=>{const {ch,nn}=fresh(4,2);feed(intent('observe',ST,{lookAt:'hands',reason:'player-working'}));
 let hands=0,face=0,total=0;step(ch,nn,17,(t,st)=>{if(!st)return;total++;assert.ok(!ch.aim,'no pointing');if(ch.look==='player')face++;else if(ch.look===X.WBI.hands)hands++;assert.equal(ch.pose,'listen')});
 assert.ok(hands>total*.7&&face>0&&face<total*.3,'mostly the hands, a glance at the face ('+(hands/total).toFixed(2)+' / '+(face/total).toFixed(2)+')');
 const H=X.WBI.hands;assert.ok(Math.hypot(H.x-X.PL.x,H.z-(X.PL.z-.42))<1e-6&&Math.abs(H.y-1.02)<1e-6,'hands = in front of the trainee at bench height');
 feed(intent('observe',ST,{lookAt:'hands',reason:'exam',exam:true,mode:'exam'}));face=0;step(ch,nn,17,()=>{if(ch.look==='player')face++});assert.equal(face,0,'exam: silent observer')});

ok('respond: drops the walk, turns to the trainee, concerned, says no; an alarm is indicated instead',()=>{const {ch,nn}=fresh(7,5);feed(intent('guide',ST));step(ch,nn,1.2);assert.ok(nn.path.length>0,'on her way');
 Object.assign(X.PL,{x:4,z:2});feed(intent('respond',ST,{reason:'wrong-label'}));X.tick();assert.equal(nn.path.length,0,'walk order dropped');const x0=nn.x,z0=nn.z;step(ch,nn,5);
 assert.ok(Math.hypot(nn.x-x0,nn.z-z0)<1.2,'comes to rest within a step or two');assert.ok(Math.abs(wrap(ang(nn,X.PL)-ch.vry))<.4,'body turned to the trainee');
 assert.ok(calls.includes('e:concerned')&&calls.includes('g:deny'),'concerned + no ('+calls.join(' ')+')');assert.equal(ch.look,'player');
 calls.length=0;feed(intent('respond',ST,{reason:'alarm'}));let aimed=0;step(ch,nn,5,()=>{if(ch.aim)aimed++});assert.ok(calls.includes('e:serious')&&!calls.includes('g:deny'),'alarm: serious, no head shake');assert.ok(aimed>60,'alarm: indicates the terminal')});

ok('the trainee walks into her: she makes room',()=>{const {ch,nn}=fresh(4,2);feed(intent('observe',ST,{reason:'player-working'}));step(ch,nn,10);const q0={x:nn.x,z:nn.z};
 Object.assign(X.PL,{x:q0.x+.2,z:q0.z+.1});step(ch,nn,9);const d=Math.hypot(nn.x-X.PL.x,nn.z-X.PL.z);assert.ok(d>=.95,'at least a step away again ('+d.toFixed(2)+' m)');assert.ok(X.navFree(nn.x,nn.z))});

ok('no station, other floor, no run: the companion is in charge and her own look-at is restored',()=>{const {ch,nn}=fresh(4,2);feed(intent('observe',ST));step(ch,nn,3);assert.ok(X.WBI.held);
 let k0=X.companion();feed(intent('wait',null,{reason:'tablet'}));step(ch,nn,.5);assert.ok(X.companion()>k0,'no station -> companion');assert.ok(!X.WBI.held&&nn.look===true&&!ch.aim&&!ch.pose,'released');assert.equal(ch.look,'player','still eye contact while waiting');
 feed(intent('observe',ST));step(ch,nn,.5);assert.ok(X.WBI.held);X.PL.fl=1;k0=X.companion();step(ch,nn,.5);assert.ok(X.companion()>k0&&!X.WBI.held,'trainee on another floor -> companion');X.PL.fl=0;
 step(ch,nn,.5);assert.ok(X.WBI.held);X.setRun(false);k0=X.companion();step(ch,nn,.5);assert.ok(X.companion()>k0&&!X.WBI.held,'no run -> companion');assert.equal(X.WBI.err,null,'no error')});

console.log('regression-wb101-instructor: '+(bad.length?bad.length+' FAILED, ':'')+n+' ok');process.exit(bad.length?1:0);

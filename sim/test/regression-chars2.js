/* Character system 2 (sim/chars.js): motion library, move planner and root-motion locomotion, without a browser.
   - library: every clip decodes into normalised quaternion tracks for bones of the rig, walk loops carry stride and contacts;
   - planner (pure): phases in order, planned distance = path length, stride and clock scale inside their limits,
     arrival within +-0.1 s of the npcGo ETA on paths >= 6 m and never early by more than 0.1 s (short hops arrive late: a person
     needs a start and a stop step; agreed with the lead 2026-12-10);
   - locomotion on a lane path with a corner: arrives exactly on the last waypoint, calls n.cb once, never moves backwards,
     stays within the corner-rounding distance of the route, keeps the logical heading along the way;
   - replanning while walking, a withdrawn order (brake), turning on the spot, German grapheme -> viseme timeline.
                                                                                   node sim/test/regression-chars2.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const D=path.join(__dirname,'..','..'),src=fs.readFileSync(path.join(D,'sim','chars.js'),'utf8');
const a=src.indexOf('/* ================= CHARACTER SYSTEM 2'),b=src.lastIndexOf('{const wi=worldInit');assert.ok(a>0&&b>a,'system 2 section found');
const c=vm.createContext({console,self:{},window:{},performance:{now:()=>0}});c.self=c;
vm.runInContext(fs.readFileSync(path.join(D,'vendor','three.min.js'),'utf8'),c);
vm.runInContext('var clamp=(v,a,b)=>Math.max(a,Math.min(b,v));var navClear=()=>true,navFree=()=>true;'+src.slice(a,b)+
 ';this.X={THREE,csAim,csSpeed,CS,CS_UP,csPlan,csPlanTime,csPlanDist,csLoco,csFoot,csLibMake,csClip,csG2V,csTimeline,csTrim,csRemain,csRound,csPlanted,csWrap};',c);
const X=c.X;let n=0;const bad=[];const ok=(name,fn)=>{try{fn();n++;console.log('  ok  '+name)}catch(e){bad.push(name);console.log('  FAIL '+name+'\n       '+String(e&&e.message||e).split('\n')[0])}};
const CD=path.join(D,'assets','characters'),glbJson=f=>{const buf=fs.readFileSync(path.join(CD,f)),jl=buf.readUInt32LE(12);return JSON.parse(buf.slice(20,20+jl).toString())};
const libs={};for(const g of['f','m']){const jf=path.join(CD,'clips-'+g+'.json');if(!fs.existsSync(jf))continue;const J=JSON.parse(fs.readFileSync(jf,'utf8')),buf=fs.readFileSync(path.join(CD,'clips-'+g+'.bin'));
 libs[g]={J,L:X.csLibMake(g,J,buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength)),bytes:buf.length}}
assert.ok(libs.f,'female clip library present');

for(const g in libs){const {J,L,bytes}=libs[g],K=J.clips;
 ok(g+': library decodes ('+Object.keys(K).length+' clips, '+(bytes/1024|0)+' kB)',()=>{assert.equal(J.int16*2,bytes,'bin length');
  for(const id of['walk','walk_slow','walk_fast','walk_start','walk_stop','idle','talk_1','turn_l90','turn_r90','turn_l180','turn_r180'])assert.ok(K[id],'clip '+id);
  for(const id in K){const clip=X.csClip(L,id,null,1);assert.ok(clip&&clip.tracks.length>10,id+' tracks');assert.ok(clip.duration>0,id+' duration');
   for(const t of clip.tracks){const v=t.values;if(/quaternion$/.test(t.name)){for(let i=0;i<v.length;i+=4){const l=Math.hypot(v[i],v[i+1],v[i+2],v[i+3]);assert.ok(Math.abs(l-1)<1e-3,id+' '+t.name+' unit quaternion')}}
    else for(const x of v)assert.ok(Number.isFinite(x)&&Math.abs(x)<3,id+' '+t.name+' finite');
    for(let i=1;i<t.times.length;i++)assert.ok(t.times[i]>t.times[i-1],id+' '+t.name+' key times ascend')}}});
 ok(g+': walk loops carry speed, stride and both foot contacts',()=>{for(const id of['walk','walk_slow','walk_fast']){const C=K[id];assert.ok(C.loop&&C.kind==='loco');assert.ok(C.speed>.6&&C.speed<2,'speed '+C.speed);
   assert.ok(Math.abs(C.cycle.stride-C.speed*(C.n-1)/C.fps)<.02,'stride = speed x period');assert.ok(C.fc.L.length&&C.fc.R.length,'contacts');
   let both=0,none=0;for(let f=0;f<C.n-1;f++){const l=X.csPlanted(C,'L',f,true),r=X.csPlanted(C,'R',f,true);if(l&&r)both++;if(!l&&!r)none++}assert.ok(none<=(C.n-1)*.25,id+': a foot is on the floor nearly always ('+none+' free frames)')}
  for(const id of['turn_l90','turn_r90','turn_l180','turn_r180']){const C=X.csTrim(K[id]);assert.ok(Math.abs(Math.abs(C.yaw)-(/180/.test(id)?180:90))<3,id+' yaw '+C.yaw);assert.equal(Math.sign(C.yaw),/_l/.test(id)?1:-1,'left = positive');assert.ok(C._b>C._a+8,'turn window')}
  const S=X.csTrim(K.walk_stop);assert.ok(S._b<S.n-5&&S._vb>.9*S.dist,'stop clip: arrival before the settle')});
 ok(g+': every track bone exists in the rigs of that gender',()=>{const names=new Set(J.bones);for(const f of fs.readdirSync(CD)){const m=f.match(/^rbx-([a-z0-9]+)\.glb$/);if(!m||((X.CS.chars[m[1]]||{}).g||'f')!==g)continue;
   const G=glbJson(f),have=new Set(G.nodes.map(x=>x.name));for(const bn of names)assert.ok(have.has(bn),f+' has bone '+bn);
   const face=G.meshes.find(me=>me.extras&&me.extras.targetNames&&me.extras.targetNames.includes('v_aa'));assert.ok(face,f+' face mesh with visemes');
   for(const k of['v_PP','v_FF','v_aa','v_O','v_U','eyeBlinkLeft','eyeBlinkRight','mouthSmileLeft','browInnerUp'])assert.ok(face.extras.targetNames.includes(k),f+' morph '+k)}});

 ok(g+': planner: phases, distance, limits, arrival envelope',()=>{let worstLate=0,worstLong=0;
  for(const v of[.8,1.1,1.35,1.8])for(let len=.25;len<42;len+=.37){const P=X.csPlan(K,1,len,v,0,null);assert.ok(P,'plan for '+len.toFixed(2)+' m at '+v);
   const ks=P.ph.map(p=>p.k).join(' ');assert.ok(/^(start (loop )?stop|shift)$/.test(ks),'phase order: '+ks);
   let d=0;for(const p of P.ph)d+=p.dist||0;assert.ok(Math.abs(d*P.w-len)<1e-6,'planned distance = path length');
   assert.ok(P.ts>=.78-1e-9&&P.ts<=1.32+1e-9,'clock scale '+P.ts);assert.ok(P.w<=1.25,'stride never stretched beyond 25 % (L '+len.toFixed(2)+', w '+P.w.toFixed(3)+')');if(len>=3)assert.ok(P.w>=.6,'stride scale '+P.w.toFixed(3)+' at '+len.toFixed(2)+' m');
   const t=X.csPlanTime(P),eta=len/Math.max(.6,v),late=t-eta;assert.ok(late>-.1,'never early by more than 0.1 s ('+late.toFixed(2)+')');
   if(len>=6){worstLong=Math.max(worstLong,Math.abs(late));assert.ok(Math.abs(late)<=.1,'arrival within 0.1 s of the ETA on '+len.toFixed(2)+' m at '+v+' ('+late.toFixed(2)+' s)')}else worstLate=Math.max(worstLate,late)}
  assert.ok(worstLate<1.5,'short hops: at most 1.5 s after the linear ETA ('+worstLate.toFixed(2)+')');console.log('        arrival: >= 6 m within '+worstLong.toFixed(3)+' s, short hops up to +'+worstLate.toFixed(2)+' s')});
 ok(g+': planner: a large heading error starts with a captured turn, a walking replan has no start',()=>{
  const P=X.csPlan(K,1,8,1.35,2.2,null);assert.equal(P.ph[0].k,'turn');assert.ok(/^turn_l/.test(P.ph[0].clip),'left turn for a positive error');assert.equal(X.csPlan(K,1,8,1.35,-2.2,null).ph[0].clip.slice(0,6),'turn_r');
  assert.equal(X.csPlan(K,1,8,1.35,.5,null).ph[0].k,'start','small errors are steered in the first step');
  const Q=X.csPlan(K,1,8,1.35,0,{lp:'walk',ph:.4});assert.equal(Q.ph[0].k,'loop');assert.equal(Q.ph[Q.ph.length-1].k,'stop');let d=0;for(const p of Q.ph)d+=p.dist;assert.ok(Math.abs(d*Q.w-8)<1e-6)});

 const mk=()=>({v2:1,K:{rs:1},L,s:1,lo:{mode:'idle',u:0,plan:null,idleT:0,idleN:0},vry:0,lx:null,lz:null,ft:{L:X.csFoot(),R:X.csFoot()},gest:null});
 const npc=(x,z,pts,v)=>({id:'t',x,y:0,z,fl:0,ry:0,v:v||1.35,face:null,look:false,cb:null,path:pts.map(p=>({x:p[0],y:0,z:p[1],fl:0}))});
 const segDist=(px,pz,A,B)=>{const dx=B[0]-A[0],dz=B[1]-A[1],l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((px-A[0])*dx+(pz-A[1])*dz)/l)):0;return Math.hypot(px-A[0]-dx*t,pz-A[1]-dz*t)};
 const run=(ch,nn,secs,each)=>{const dt=1/60;let t=0;for(;t<secs;t+=dt){X.csLoco(ch,nn,dt);if(each&&each(t)===false)break}return t};

 ok(g+': walks a lane path with a corner: exact arrival, one callback, no backward step, stays on the route',()=>{
  const route=[[0,0],[0,8],[5,8]],ch=mk(),nn=npc(0,0,route.slice(1));let cbs=0,tArr=null;nn.cb=()=>{cbs++};const len=13,eta=len/1.35;
  let remPrev=X.csRemain(nn),maxOff=0,maxV=0,px=nn.x,pz=nn.z,tt=0,maxTurn=0,pry=0;
  run(ch,nn,eta+3,t=>{tt=t;const rem=X.csRemain(nn);assert.ok(rem<=remPrev+1e-6,'distance to go never grows');remPrev=rem;
   const off=Math.min(segDist(nn.x,nn.z,route[0],route[1]),segDist(nn.x,nn.z,route[1],route[2]));maxOff=Math.max(maxOff,off);
   const sp=Math.hypot(nn.x-px,nn.z-pz)*60;maxV=Math.max(maxV,sp);px=nn.x;pz=nn.z;maxTurn=Math.max(maxTurn,Math.abs(X.csWrap(ch.vry-pry))*60);pry=ch.vry;
   assert.ok(Number.isFinite(nn.x+nn.z+ch.vry),'finite state');if(cbs&&tArr==null){tArr=t;return false}});
  assert.equal(cbs,1,'n.cb called once');assert.ok(Math.abs(nn.x-5)<1e-9&&Math.abs(nn.z-8)<1e-9,'on the last waypoint');assert.equal(nn.path.length,0);assert.equal(ch.lo.mode,'idle');
  assert.ok(Math.abs(tArr-eta)<=.12,'arrival '+tArr.toFixed(2)+' s vs ETA '+eta.toFixed(2)+' s');assert.ok(maxOff<.2,'at most 0.2 m off the route (corner rounding), got '+maxOff.toFixed(3));
  assert.ok(maxV<2.3,'walking speed stays human ('+maxV.toFixed(2)+' m/s)');assert.ok(maxTurn<4.2,'heading turns smoothly ('+maxTurn.toFixed(2)+' rad/s)');
  assert.ok(Math.abs(X.csWrap(ch.vry-Math.PI/2))<.12,'ends facing along the last segment (+x), heading '+ch.vry.toFixed(2));assert.ok(Math.abs(X.csWrap(nn.ry-ch.vry))<1e-6,'logical heading = visual heading on arrival')});
 ok(g+': n.face is applied on arrival and the body turns to it',()=>{const ch=mk(),nn=npc(0,0,[[0,7]]);nn.face=Math.PI;let done=0;nn.cb=()=>{done=1};run(ch,nn,12,()=>!done);assert.equal(nn.ry,Math.PI);
  run(ch,nn,5);assert.ok(Math.abs(X.csWrap(ch.vry-Math.PI))<.02,'body faces n.face after the turn, heading '+ch.vry.toFixed(3));assert.equal(ch.lo.mode,'idle')});
 ok(g+': a new destination while walking: no stop, arrives at the new one',()=>{const ch=mk(),nn=npc(0,0,[[0,12]]);let done=0;nn.cb=()=>{done++};run(ch,nn,3);assert.equal(ch.lo.mode,'move');const z0=nn.z;assert.ok(z0>1.5,'under way');
  nn.path=[{x:0,y:0,z:z0+2,fl:0},{x:4,y:0,z:z0+2,fl:0}];let stopped=false,px=nn.x,pz=nn.z,k=0;run(ch,nn,12,()=>{if(done)return false;if(k++>30&&Math.hypot(nn.x-px,nn.z-pz)*60<.15&&X.csRemain(nn)>1.2)stopped=true;px=nn.x;pz=nn.z});
  assert.equal(done,1);assert.ok(!stopped,'kept walking through the change');assert.ok(Math.abs(nn.x-4)<1e-9&&Math.abs(nn.z-(z0+2))<1e-9,'at the new destination')});
 ok(g+': a withdrawn order: the walk dies down within half a second and a short distance',()=>{const ch=mk(),nn=npc(0,0,[[0,12]]);nn.cb=()=>{throw new Error('must not arrive')};run(ch,nn,3);const x0=nn.x,z0=nn.z;
  nn.path=[];nn.cb=null;const t=run(ch,nn,2,()=>ch.lo.mode!=='idle');assert.ok(t<=.55,'idle after '+t.toFixed(2)+' s');const d=Math.hypot(nn.x-x0,nn.z-z0);assert.ok(d<.45&&d>.02,'rolled out '+d.toFixed(2)+' m');assert.ok(Math.abs(nn.x)<1e-6,'straight ahead')});
 ok(g+': turning on the spot follows the logical heading with a captured turn',()=>{for(const tgt of[2.0,-1.2,3.0,.7]){const ch=mk(),nn=npc(3,3,[]);nn.ry=tgt;let moved=false,turned=false;run(ch,nn,5,()=>{if(ch.lo.mode==='move')turned=true;if(Math.hypot(nn.x-3,nn.z-3)>1e-9)moved=true});
   assert.ok(turned,'used a turn clip for '+tgt);assert.ok(!moved,'no travel');assert.ok(Math.abs(X.csWrap(ch.vry-tgt))<.02,'reached '+tgt+' (at '+ch.vry.toFixed(3)+')');assert.equal(nn.ry,tgt,'logical heading untouched')}
  const ch=mk(),nn=npc(0,0,[]);nn.ry=.3;run(ch,nn,2);assert.ok(Math.abs(ch.vry-.3)<.01,'a few degrees: slow pivot')});
 ok(g+': short hops and a teleport',()=>{for(const len of[.1,.4,.9,1.6,2.4]){const ch=mk(),nn=npc(0,0,[[0,len]]);let done=0;nn.cb=()=>{done++};const t=run(ch,nn,6,()=>!done);assert.equal(done,1,'arrived after '+len+' m');assert.ok(Math.abs(nn.z-len)<1e-9);assert.ok(t<3.2,len+' m took '+t.toFixed(2)+' s')}
  const ch=mk(),nn=npc(0,0,[]);run(ch,nn,.5);nn.x=20;nn.z=-4;nn.ry=1.1;run(ch,nn,.1);assert.ok(Math.abs(ch.vry-1.1)<1e-9,'a teleport takes the logical heading at once')});
 ok(g+': a walk order with a broken target is dropped, nobody walks to NaN',()=>{const ch=mk(),nn=npc(2,3,[[0,NaN]]);let done=0;nn.cb=()=>{done++};run(ch,nn,1);
  assert.equal(nn.path.length,0,'order dropped');assert.ok(nn.x===2&&nn.z===3,'she stays where she is');assert.equal(done,0,'no arrival is reported');assert.equal(ch.lo.mode,'idle');
  const c2=mk(),n2=npc(0,0,[[0,8]]);run(c2,n2,2.5);n2.path=[{x:NaN,y:0,z:1,fl:0}];run(c2,n2,2);assert.ok(Number.isFinite(n2.x)&&Number.isFinite(n2.z)&&n2.path.length===0&&c2.lo.mode==='idle','broken order while walking: she stops, position stays valid')});
}
ok('corner rounding keeps the end points and never leaves an unwalkable gap',()=>{const nn={x:0,y:0,z:0,path:[{x:0,y:0,z:4,fl:0},{x:4,y:0,z:4,fl:0},{x:4,y:0,z:8,fl:0}]},last=nn.path[2];X.csRound(nn);
 assert.ok(nn.path.length>3,'corners replaced by curves');assert.equal(nn.path[nn.path.length-1],last,'same last waypoint object');for(const q of nn.path)assert.ok(Number.isFinite(q.x+q.z)&&q.fl===0);
 const before=nn.path.length;X.csRound(nn);assert.equal(nn.path.length,before,'rounded once')});
ok('German words -> viseme timeline',()=>{const v=w=>X.csG2V(w).map(x=>x[0]).join(' ');
 assert.equal(v('Schutzbrille').split(' ')[0],'CH');assert.equal(v('Waage'),'FF aa KK E');assert.equal(v('Pumpe'),'PP U PP PP E');assert.ok(/^aa/.test(v('Achtung')));assert.equal(v('zwei'),'SS FF aa I');assert.equal(v('Sie'),'SS I');
 const tl=X.csTimeline([{text:'Guten',start:.1,end:.5},{text:'Morgen.',start:.55,end:1.0}]);assert.ok(tl.length>=8);for(let i=1;i<tl.length;i++)assert.ok(tl[i].a>=tl[i-1].a-1e-9,'ascending');
 assert.ok(Math.abs(tl[0].a-.1)<1e-9&&Math.abs(tl[tl.length-1].b-1.0)<1e-9,'covers the words');assert.equal(X.csTimeline([{text:'...',start:0,end:1}]).length,0,'punctuation only: silent')});
ok('indicating arm: the hand goes onto the line shoulder -> target, elbow below it, the far side and the back are refused',()=>{const T=X.THREE,mkB=(nm,par,x,y,z)=>{const b=new T.Bone();b.name=nm;b.position.set(x,y,z);par.add(b);return b};
 const root=new T.Group(),B={};for(const [s,sg] of[['L',1],['R',-1]]){B[s+'UpperArm']=mkB(s+'UpperArm',root,.18*sg,1.42,0);B[s+'Forearm']=mkB(s+'Forearm',B[s+'UpperArm'],.14*sg,-.25,0);B[s+'Hand']=mkB(s+'Hand',B[s+'Forearm'],.08*sg,-.23,.06);B[s+'Finger1']=mkB(s+'Finger1',B[s+'Hand'],.02*sg,-.08,0)}
 const rest={};for(const k in B)rest[k]=B[k].quaternion.clone();const ch={v2:1,B,K:{rest},lo:{mode:'idle'},vry:0,aim:null},nn={x:0,z:0};
 const run=(tgt,secs)=>{ch.aim=tgt;for(let t=0;t<secs;t+=1/60){for(const k in B)B[k].quaternion.copy(rest[k]);root.updateMatrixWorld(true);X.csAim(ch,nn,1/60)}root.updateMatrixWorld(true)};
 const wp=b=>new T.Vector3().setFromMatrixPosition(b.matrixWorld),chk=(s,tg)=>{const S=wp(B[s+'UpperArm']),E=wp(B[s+'Forearm']),H=wp(B[s+'Hand']),u=new T.Vector3(tg.x,tg.y,tg.z).sub(S).normalize(),h=H.clone().sub(S),len=h.length();
  const ang=Math.acos(Math.min(1,h.clone().normalize().dot(u)));assert.ok(ang<.12,s+' hand on the line to the target ('+(ang*57.3).toFixed(1)+' deg)');assert.ok(len>.4&&len<.62,s+' arm nearly stretched ('+len.toFixed(2)+' m)');
  const e=E.clone().sub(S);e.addScaledVector(h.normalize(),-e.dot(h));assert.ok(e.y<=.005,s+' elbow not above the line ('+e.y.toFixed(3)+')')};
 let tg={x:1.6,y:1.15,z:1.6};run(tg,2);assert.equal(ch.aimS,'L','target on the left (+x when facing +z) -> left arm');assert.ok(ch.aimW>.98);chk('L',tg);
 run(null,2);assert.ok(ch.aimW===0&&ch.aimS===null,'arm released');const H0=wp(B.LHand);assert.ok(Math.abs(H0.x-.40)<1e-3&&Math.abs(H0.y-.94)<1e-3,'back in the clip pose');
 tg={x:-1.2,y:.9,z:2};run(tg,2);assert.equal(ch.aimS,'R');chk('R',tg);run(null,2);
 run({x:.3,y:1.1,z:-2},2);assert.ok(ch.aimW<.01,'a target behind her is not indicated (the body turns first)');
 ch.lo.mode='move';run({x:1.6,y:1.15,z:1.6},1);assert.ok(ch.aimW<.01,'not while walking');
 assert.equal(X.csSpeed({v:2.95},4),1.85);assert.equal(X.csSpeed({v:2.95},12),2.3);assert.equal(X.csSpeed({v:1.35},30),1.35);assert.equal(X.csSpeed({v:1.8},3),1.8)});

if(bad.length){console.log('regression-chars2: '+bad.length+' FAILED, '+n+' ok');process.exit(1)}
console.log('regression-chars2: '+n+' checks OK');

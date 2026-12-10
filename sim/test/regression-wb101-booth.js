/* Booth standing spots and wall rule (real world.js collide + nav.js route code, booth rects from world.js + art-wb101.js).
   Regression for: walking toward the WB1 booth hotspots ended outside the booth (spots at x -11.6 behind the east wall) or wedged at (-12.45, 0.5),
   the pocket between the wall's collision edge and the bench collider. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=fs.existsSync(path.join(__dirname,'wb101-game.js'))?__dirname:path.resolve(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(dir,f),'utf8');
const game=rd('wb101-game.js'),world=rd('world.js'),nav=rd('nav.js');
const a=game.indexOf('/* ---------- booth standing spots'),b=game.indexOf('/* ---------- hotspots in the booth');
assert.ok(a>0&&b>a,'booth block markers');
const collide=world.slice(world.indexOf('function collide('),world.indexOf('function roomOf('));
const search=nav.slice(nav.indexOf('const NG='),nav.indexOf('/* dove porta la scia'));
/* rects: world.js booth walls + circle, art-wb101.js bench (root -13.5,0.5: px±1.03, pz-1.25..pz-.3) and hero drum (-14.5,0.6 ±.34/.33) */
const rects=[[-14.95,-.85,-12.05,-.65],[-14.95,-.8,-14.85,1.75],[-12.15,-.8,-12.05,1.75],[-14.53,-.75,-12.47,.2],[-14.84,.27,-14.16,.93]];
const fixture=`const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));const FLY=[0,4.5];const NAV=[{b:[-17.7,17.6,-4.3,14.5],c:[[-11.3,1.9,.36]],r:${JSON.stringify(rects)}}];
const PL={x:-10,z:2,fl:0,eye:1.6};const WBG={on:true,pose:false};
const HP={'wb:lamp':{id:'wb:precheck',fl:0,x:-13.16,y:1.55,z:-.6},'wb:terminal':{id:'wb:terminal',fl:0,x:-13.5,y:1.2,z:-.5},'wb:plate':{id:'wb:plate',fl:0,x:-13.5,y:1.0,z:-.1},
 'wb:printer':{id:'wb:printer',fl:0,x:-12.7,y:1.0,z:-.2},'wb:supply':{id:'wb:supply',fl:0,x:-14.1,y:1.0,z:-.3},'wb:shield':{id:'wb:shield',fl:0,x:-13.5,y:1.2,z:.3},'wb:hood':{id:'wb:hood',fl:0,x:-12.145,y:1.4,z:.9},'ppe':{id:'ppe',fl:0,x:15,y:1,z:9}};
const hsPos=h=>h;`;
const ctx={assert,console,out:null};vm.createContext(ctx);
vm.runInContext(fixture+collide+search+game.slice(a,b)+';this.T={wbgBoothSpot,wbgBehindWall,WBG_STAND,navFree,navLeg,collide,PL,HP}',ctx);
const T=ctx.T;
/* 1. every standing spot is free (>= 0.3 m clear of colliders) and keeps the whole booth within the 2.5 m reach */
for(const s of T.WBG_STAND){assert.ok(T.navFree(s[0],s[1],0),'free '+s);
  for(const dx of[-.1,.1])for(const dz of[-.1,.1])assert.ok(T.navFree(s[0]+dx,s[1]+dz,0),'clearance '+s)}
for(const k of Object.keys(T.HP)){if(k==='ppe')continue;const h=T.HP[k];T.PL.x=-10;T.PL.z=2;const sp=T.wbgBoothSpot(h);assert.ok(sp,'spot '+k);assert.ok(sp.x<-12.5&&sp.x>-14.5&&sp.z>.9,'inside the booth '+k+JSON.stringify(sp));
  assert.ok(Math.hypot(h.x-sp.x,h.z-sp.z)<2.5,'in reach '+k);assert.ok(Math.abs(h.y-1.6-0)<2.6)}
assert.equal(T.wbgBoothSpot(T.HP.ppe),null,'only booth hotspots');
/* 2. reachable from the hall and from the corridor, no leg ends in the (-12.45, 0.5) pocket, and a plain walker never stops outside the booth */
for(const from of[[-10,2],[-11,6],[-8,3],[0,2],[-12.0,2.3],[-13.4,3.4]])for(const k of Object.keys(T.HP)){if(k==='ppe')continue;T.PL.x=from[0];T.PL.z=from[1];const sp=T.wbgBoothSpot(T.HP[k]);
  const p=T.navLeg({x:from[0],z:from[1]},{x:sp.x,z:sp.z},0);assert.ok(p,'route '+from+' -> '+k);
  for(const w of p)assert.ok(Math.hypot(w.x+12.45,w.z-.5)>.4,'route avoids the pocket '+from+' '+k+JSON.stringify(w))}
/* 3. straight-line walking toward the lamp from the hall is the old failure: the booth spot is still where the walker (waypoint tolerance .5) ends */
{let s={x:-11.9,z:3.5};const g=T.wbgBoothSpot(T.HP['wb:lamp']);const path=T.navLeg(s,{x:g.x,z:g.z},0);assert.ok(path&&path.length>=2);
 let still=0;for(const w of path.slice(1)){for(let i=0;i<400&&Math.hypot(w.x-s.x,w.z-s.z)>.05;i++){const d=Math.hypot(w.x-s.x,w.z-s.z),c=T.collide(s.x+(w.x-s.x)/d*.11,s.z+(w.z-s.z)/d*.11,0);if(Math.hypot(c[0]-s.x,c[1]-s.z)<.002){still++;break}s={x:c[0],z:c[1]}}}
 assert.ok(Math.hypot(s.x-g.x,s.z-g.z)<.6&&still===0,'walker reaches the booth spot '+JSON.stringify(s))}
/* 4. wall rule: no use through the booth walls, free from the front */
const bw=(x,z)=>T.wbgBehindWall({x,z,fl:0});
assert.equal(bw(-11.6,.05),true,'east of the east wall');assert.equal(bw(-15.2,.5),true,'west of the west wall');assert.equal(bw(-13.4,-1.5),true,'behind the back wall');
assert.equal(bw(-13.2,1.2),false,'inside');assert.equal(bw(-12.5,.9),false,'inside east edge');assert.equal(bw(-12.0,2.2),false,'in front of the east wall (z >= 1.85)');assert.equal(bw(-13.5,3),false);
assert.equal(T.wbgBehindWall({x:-11.6,z:.05,fl:1}),false,'only floor 0');
/* 5. pose mode / inactive module keep the generic planner */
assert.ok(game.includes('WBG.on&&!WBG.pose?wbgBoothSpot(h,accept):null'),'pose and inactive sessions use the generic hsSpot');
console.log('PASS wb101-booth (standing spots, pocket, wall rule)');

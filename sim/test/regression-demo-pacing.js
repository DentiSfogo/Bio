/* Actual crew pacing and route math; the normal simulation must remain unchanged. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const rd=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const crew=rd('crew.js'),world=rd('world.js');
const pick=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const fixture=`let GM={started:true,over:false},MODE='guided',SIM={paused:false};const NPC={op2:{x:0,y:0,z:0,fl:0}};const route=()=>[{x:36,y:0,z:0,fl:0}];const routeLen=()=>36;`;
const code=pick(crew,'function crewDemoFast()','/* Arbeitszeit je Prüfpunkt')+pick(world,'function npcGo(','function npcTick(');
vm.runInNewContext(fixture+code+`
assert.equal(crewDemoFast(),true);assert.ok(Math.abs(crewWorkDelta(0,.1)-.3)<1e-9);assert.equal(crewWorkDelta(.2,0),0);assert.equal(npcGo('op2',{},0),20);assert.equal(NPC.op2.v,1.8);assert.equal(npcGo('op2',{},1),20);assert.equal(crewAbsenceSeconds(20),3);SIM.paused=true;assert.equal(crewWorkDelta(0,.1),0);SIM.paused=false;MODE='exam';assert.equal(crewDemoFast(),false);assert.equal(crewWorkDelta(.2,0),.2);assert.equal(npcGo('op2',{},0),36/1.35);assert.equal(NPC.op2.v,1.35);GM.demoFast=false;MODE='guided';assert.equal(crewDemoFast(),false);assert.equal(crewWorkDelta(.2,0),.2);console.log('PASS demo pacing, normal/exam unchanged, pause honoured');`,{assert,console});

/* Only urgent crew travel is accelerated; every route is still traversed. */
vm.runInNewContext(fixture+pick(crew,'function crewDemoFast()','/* Arbeitszeit je Prüfpunkt')+pick(crew,'function crewTravelSpeed(','function crewGo(')+`
assert.equal(crewTravelSpeed(36,true),8);
assert.equal(crewTravelSpeed(100,true),10);
assert.equal(crewTravelSpeed(4,true),1.8);
assert.equal(crewTravelSpeed(36,false),1.8);
MODE='exam';assert.equal(crewTravelSpeed(36,true),1.35);
MODE='guided';GM.demoFast=false;assert.equal(crewTravelSpeed(36,true),1.35);
console.log('PASS guided urgent travel speed; normal/exam unaffected');`,{assert,console});

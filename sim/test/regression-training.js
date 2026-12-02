const assert=require('node:assert/strict');const {TR_VERSION,TR_LESSONS,trProfile,trOnboard,trGate,trAssess,trRecord}=require('../training.js');const {sfxMachine}=require('../audio.js');
const p=trProfile('OP1',{});assert.equal(trGate(p,'m1',0),false);assert.equal(trOnboard(p),false);
for(const l of TR_LESSONS){assert.equal(l.a.length,3);assert.ok(l.ok>=0&&l.ok<3);assert.ok(l.text.every(Boolean));p.lessons[l.id]=true}
assert.equal(trOnboard(p),true);assert.equal(trGate(p,'m1',0),true);assert.equal(trGate(p,'m1',1),false);assert.equal(trGate(p,'full',2),false);
const clean={complete:true,safety:0,faked:0,missed:0,gdp:0,open:0,badDeviation:0,criticalInspection:0,quality:true};
for(const k of ['safety','faked','missed','gdp','open','badDeviation','criticalInspection'])assert.equal(trAssess({...clean,[k]:1}),false,k);
assert.equal(trAssess({...clean,complete:false}),false);assert.equal(trAssess({...clean,quality:false}),false);
assert.equal(trRecord(p,'m1',0,{...clean,complete:false}),false);assert.equal(trGate(p,'m1',1),false);
assert.equal(trRecord(p,'m1',0,clean),true);assert.equal(trGate(p,'m1',1),true);assert.equal(trGate(p,'m2',1),false);assert.equal(trRecord(p,'m1',2,clean),false);
for(const mid of ['m1','m2','m3','m4','m5'])for(const lvl of [0,1,2])assert.equal(trRecord(p,mid,lvl,clean),true);
assert.equal(trGate(p,'full',2),true);assert.equal(trGate(p,'full',1),false);assert.equal(trProfile('OP2',{OP1:p}).history.length,0);assert.equal(trProfile('OP1',{OP1:{...p,version:'old'}}).history.length,0);
assert.equal(sfxMachine({type:'cent',rpm:0}).drive,0);assert.ok(sfxMachine({type:'cent',rpm:1000}).freq>sfxMachine({type:'cent',rpm:400}).freq);
assert.equal(sfxMachine({type:'reac',rpm:200,agit:false}).drive,0);assert.equal(sfxMachine({type:'dry',vac:true,vacReady:false}).flow,0);assert.ok(sfxMachine({type:'dry',vac:true,vacReady:true}).flow>0);assert.equal(sfxMachine({type:'dose',dosing:true,held:true}).drive,0);
console.log('Academy gates, unsafe/incomplete results, profile isolation, revision reset and machine audio: PASS');

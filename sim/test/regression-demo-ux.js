/* Focused source regression: verified localisation, local voice policy, bounded NPC pace, UI anchors. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const r=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
assert.ok(r('field.js').includes("[_('Fluido termico, mandata'),t('disponibile')]"));
for(const [file,fn] of [['corp.js','cpVoice'],['voices.js','sprVoice']]){
 const src=r(file).split('\n').find(l=>l.startsWith('function '+fn+'()'));
 assert.ok(src,fn);const ctx={LANG:'de',speechSynthesis:{getVoices:()=>[{lang:'de-DE',localService:false}]}};
 vm.createContext(ctx);vm.runInContext(src,ctx);assert.equal(vm.runInContext(fn+'()',ctx),null,'cloud fallback rejected');
 ctx.speechSynthesis.getVoices=()=>[{lang:'de-CH',localService:true}];assert.equal(vm.runInContext(fn+'()',ctx).localService,true);
}
assert.ok(!r('chars.js').includes('function chrGesture('),'no incompatible procedural arm rotations');
const npc=r('world.js').split('\n').find(l=>l.startsWith('function npcGo('));const ctx={NPC:{trainer:{x:0,y:0,z:0,fl:0},op2:{x:0,y:0,z:0,fl:0}},route:()=>[{x:19,y:0,z:0,fl:0}],routeLen:()=>19};
vm.createContext(ctx);vm.runInContext(npc,ctx);assert.ok(vm.runInContext("npcGo('trainer',{},0)<10",ctx));assert.equal(vm.runInContext("npcGo('op2',{},0)",ctx),10);
assert.ok(r('gta.js').includes('Kein KI-Modelltraining im Spiel'));assert.ok(r('learn.css').includes('.pg3-path'));
// Academy actions must never inherit the compact alarm .pri marker dimensions.
assert.ok(r('lesson.js').includes('class="pg3-b pg3-primary" id="pg3-l1"'));
assert.ok(!r('lesson.js').includes('class="pg3-b pri"'));
assert.ok(r('learn.css').includes('.pg3-b.pg3-primary{'));
assert.ok(!r('learn.css').includes('.pg3-b.pri{'));
console.log('PASS demo UX: localisation, local-only speech, NPC pace and UI anchors');

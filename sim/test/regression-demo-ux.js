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
vm.createContext(ctx);vm.runInContext(npc,ctx);assert.equal(vm.runInContext("npcGo('trainer',{},0)",ctx),19/1.35);assert.equal(vm.runInContext("npcGo('op2',{},0)",ctx),19/1.35);assert.equal(vm.runInContext("npcGo('op2',{},1)",ctx),19/1.35);
assert.ok(r('gta.js').includes('Kein KI-Modelltraining im Spiel'));assert.ok(r('learn.css').includes('.pg3-path'));
{const a=fs.readFileSync(path.join(__dirname,'..','..','assets','bio_tablet_frame.webp'));assert.equal(a.toString('ascii',0,4),'RIFF');assert.equal(a.toString('ascii',8,12),'WEBP');assert.ok(a.length<150000,'compact embedded tablet housing');assert.ok(r('ux.js').includes('ASSET.bio_tablet_frame'));assert.ok(r('tablet.css').includes('border-image-source:var(--bio-tablet-frame)'));assert.ok(fs.readFileSync(path.join(__dirname,'..','..','build.js'),'utf8').includes("webp:'image/webp'"))}
for(const key of ['bio_home','bio_item_cart','bio_item_container','bio_item_sample',...['m1','m2','m3','m4','m5','full'].map(k=>'bio_academy_'+k),...['task','br','ord','dev','smp','man','eqp'].map(k=>'bio_app_'+k)]){const a=fs.readFileSync(path.join(__dirname,'..','..','assets',key+'.webp'));assert.equal(a.toString('ascii',0,4),'RIFF',key);assert.equal(a.toString('ascii',8,12),'WEBP',key);assert.ok(a.length<150000,key+' compact local asset')}
for(const key of ['wb','reac','hydro','filt','cent','nut','dry','sieve','dose']){const a=fs.readFileSync(path.join(__dirname,'..','..','assets','bio_eq_'+key+'.webp'));assert.equal(a.toString('ascii',0,4),'RIFF',key);assert.equal(a.toString('ascii',8,12),'WEBP',key);assert.ok(a.length<150000,key+' compact equipment asset')}
console.log('PASS demo UX: localisation, local-only speech, NPC pace and UI anchors');

for(const key of ['safety','records','investigation','verification','progress']){const a=fs.readFileSync(path.join(__dirname,'..','..','assets','bio_award_'+key+'.webp'));assert.equal(a.toString('ascii',0,4),'RIFF',key);assert.equal(a.toString('ascii',8,12),'WEBP',key);assert.ok(a.length<150000,key+' compact award asset')}

for(const key of [...['tuta','scarpe','casco','occhiali','guanti','gasdet','mono','resp','papr','guanti2','visiera','gchim','grembiule'].map(k=>'bio_ppe_'+k),'bio_item_phone']){const a=fs.readFileSync(path.join(__dirname,'..','..','assets',key+'.webp'));assert.equal(a.toString('ascii',0,4),'RIFF',key);assert.equal(a.toString('ascii',8,12),'WEBP',key);assert.ok(a.length<150000,key+' compact asset')}
assert.ok(r('gear.js').includes('ppeProductArt(p.k)'));assert.ok(r('gear.js').includes('glyURL(k)'));

// The tablet chrome must be usable before a guide tick, including in a paused mission.
{
 const src=r('ux.js'),start=src.indexOf('function uxTabletStatus(){'),end=src.indexOf('function uxChrome(){',start);
 assert.ok(start>=0&&end>start,'tablet status renderer');
 const nodes=Object.fromEntries(['[data-ux-sim]','[data-ux-mode]','[data-ux-operator]','[data-ux-clock]'].map(k=>[k,{textContent:''}]));
 let initialized=false,created=0;
 const sb={querySelector:k=>initialized?nodes[k]:null,set innerHTML(v){initialized=true;created++}};
 const put={dataset:{},textContent:'',set innerHTML(v){this.textContent=v}};
 const clock={textContent:'0:00'};
 const ctx={GM:{started:true,over:false},F:{login:null,sig:{op:'OP1'}},LANG:'de',MODE:'guided',acL:(it,de)=>ctx.LANG==='de'?de:it,$:k=>({'#ux-sb':sb,'#ux-put':put,'#clk':clock}[k])};
 vm.createContext(ctx);vm.runInContext(src.slice(start,end)+'\nuxTabletStatus()',ctx);
 assert.equal(nodes['[data-ux-sim]'].textContent,'SIMULATION');assert.ok(put.textContent.includes('Tablet wegstecken'));assert.equal(nodes['[data-ux-clock]'].textContent,'0:00');
 clock.textContent='0:23';ctx.MODE='exam';vm.runInContext('uxTabletStatus()',ctx);assert.equal(nodes['[data-ux-clock]'].textContent,'0:23');assert.equal(nodes['[data-ux-mode]'].textContent,'exam');assert.equal(created,1,'live update preserves DOM nodes');
 assert.ok(r('coach.js').includes('try{uxTabletStatus();tosDock();tosHead();'),'explicit tablet open refreshes status');
 console.log('PASS tablet chrome: paused initialization, live values, stable nodes and explicit tab refresh');
}

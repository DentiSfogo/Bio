#!/usr/bin/env node
/* Static shadow map in first person (sim/gfx.js, block SHD): the sun's shadow map is redrawn only when its picture changed.
   The block is run as it stands in a stubbed scope (no browser): a scene of plain objects, a shadow-map stub that records which
   casters each pass would draw. Checked: the map is kept while nothing changes; one redraw when a still caster starts to move,
   comes to rest, is hidden, shown, added or removed; characters and movers stay out of the first-person map and their flags come
   back; the overview and other cameras keep every caster and the cadence of sim/perf.js; PERF.force, priming, a moved light,
   the 900-frame cap; ?shstatic=0 and ?shcull=1 give the previous behaviour.           node sim/test/regression-gfx-shadow.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(path.join(__dirname,'../gfx.js'),'utf8'),a=src.indexOf('/* ---- SHD:begin'),b=src.indexOf('/* ---- SHD:end ---- */');
let nOk=0;const bad=[],ok=(name,fn)=>{try{const r=fn();nOk++;console.log('  ok  '+name+(r?'  ['+r+']':''))}catch(e){bad.push(name);console.log('  FAIL '+name+'\n       '+String(e&&e.message||e).split('\n')[0])}};
if(a<0||b<a){console.log('regression-gfx-shadow: FAILED (block SHD not found in sim/gfx.js)');process.exit(1)}
const BLOCK=src.slice(a,b);
function world(search,opt={}){let id=1;
 const obj=(name,o={})=>Object.assign({id:id++,name,visible:true,children:[],parent:null,matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}},o),
  add=(p,c)=>{c.parent=p;p.children.push(c);return c},mesh=(name,o={})=>obj(name,Object.assign({isMesh:true,castShadow:true},o)),
  move=(o,x,y,z)=>{const e=o.matrixWorld.elements;e[12]=x;e[13]=y;e[14]=z};
 const scene=obj('scene'),cam=obj('cam'),sun=obj('sun',{shadow:{map:{},mapSize:{x:2048}},target:obj('target')});move(sun,14,32,22);
 const passes=[],sm={enabled:true,autoUpdate:false,needsUpdate:false,fail:false,render(lights,s,c){if(!this.enabled||!(this.autoUpdate||this.needsUpdate)||!lights.length)return;this.needsUpdate=false;
   const L=[];const w=(o,vis)=>{vis=vis&&o.visible!==false;if(vis&&o.isMesh&&o.castShadow)L.push(o.name);o.children.forEach(k=>w(k,vis))};w(s,true);passes.push(L);if(this.fail)throw new Error('pass failed')}};
 const C={location:{search:search||''},window:{},scene,cam,R3D:{shadowMap:sm},CULL:{shc:!!opt.shc},VIEW:'fp',SECT:0,dirty:[],primed:0,forced:0};
 C.mrgDirty=o=>C.dirty.push(o.name);C.PERF={force(){C.forced++}};C.gfxPrime=function(tag){C.primed++;sm.needsUpdate=true;sm.render([sun],scene,cam);sm.needsUpdate=true;return tag};C.worldInit=function(){return 'built'};
 vm.createContext(C);vm.runInContext(BLOCK,C);
 /* one frame of the game: sim/perf.js asks for a refresh every third frame (ask=true), the renderer runs its shadow pass */
 const frame=(ask,s,c)=>{if(ask)sm.needsUpdate=true;C.R3D.shadowMap.render([sun],s||scene,c||cam)},run=(n,every=3)=>{const p0=passes.length;for(let i=0;i<n;i++)frame(i%every===every-1);return passes.length-p0};
 return {C,scene,cam,sun,sm,passes,obj,add,mesh,move,frame,run,get S(){return C.window.SHDDBG.SHD},last:()=>passes[passes.length-1]}}
function plant(W){const {scene,add,mesh,obj}=W,g=add(scene,obj('equipment')),R={};
 R.wall=add(scene,mesh('wall'));R.tank=add(g,mesh('tank'));R.door=add(g,mesh('door'));R.drum=add(g,mesh('drum'));R.g=g;
 const ch=add(scene,obj('operator'));R.body=add(ch,mesh('body',{isSkinnedMesh:true}));const bone=add(ch,obj('head',{isBone:true}));R.helmet=add(bone,mesh('helmet'));R.sign=add(scene,mesh('sign',{castShadow:false}));return R}

ok('installed at world build: the shadow pass, PERF.force and the priming pass are wrapped once',()=>{const W=world(''),r0=W.sm.render;assert.equal(W.C.worldInit(),'built');assert.ok(W.sm.__shdW&&W.sm.render!==r0,'shadow pass not wrapped');
 const r1=W.sm.render,f1=W.C.PERF.force,p1=W.C.gfxPrime;assert.ok(f1.__shd&&p1.__shd);W.C.worldInit();assert.ok(W.sm.render===r1&&W.C.PERF.force===f1&&W.C.gfxPrime===p1,'wrapped twice');return 'SHD.hk '+W.S.hk});

ok('first person: one draw, then the map is kept while nothing changes (and the request is cleared)',()=>{const W=world('');plant(W);W.C.worldInit();
 assert.equal(W.run(3),1,'first requested refresh must draw');assert.deepStrictEqual(W.last().slice().sort(),['door','drum','tank','wall'],'the map holds the still casters, no character');
 assert.equal(W.run(300),0,'redrawn although nothing changed');assert.equal(W.sm.needsUpdate,false,'the request was left standing');assert.equal(W.S.kept,100);return 'kept '+W.S.kept+' of 101 requests, reason of the draw: '+W.S.last});

ok('a still caster that starts to move leaves the map once; at rest for 90 frames it comes back once',()=>{const W=world(''),P=plant(W);W.C.worldInit();W.run(3);
 let n=0;for(let i=0;i<60;i++){W.move(P.door,i*.01,0,0);n+=W.run(3)}assert.equal(n,1,'draws while the door moves: '+n);assert.ok(!W.passes[W.passes.length-1].includes('door'),'the moving door is in the map');
 const rest=W.run(84);assert.equal(rest,0,'redrawn before the door had been at rest for 90 frames');assert.equal(W.run(12),1,'no draw after the door came to rest');assert.ok(W.last().includes('door'),'the door did not come back');
 assert.equal(P.door.castShadow,true,'castShadow of the door was not restored');return '2 draws for one movement ('+Object.keys(W.S.why).join(', ')+')'});

ok('a batch member that starts to move is handed to the batch watcher and the map is drawn once more two frames later',()=>{const W=world(''),P=plant(W);W.C.worldInit();W.run(3);P.drum.__mrgB={};
 W.move(P.drum,1,0,0);const n=W.run(9);assert.deepStrictEqual(W.C.dirty,['drum'],'mrgDirty not called');assert.equal(n,2,'draws: '+n);assert.equal(W.S.why.settle,1);return 'moved + settle'});

ok('hidden and shown (the caster or a group above it), added and removed: one redraw each',()=>{const W=world(''),P=plant(W);W.C.worldInit();W.run(3);
 P.g.visible=false;assert.equal(W.run(3),1,'hiding the group');assert.deepStrictEqual(W.last(),['wall']);assert.equal(W.run(30),0);
 P.g.visible=true;assert.equal(W.run(3),1,'showing the group');assert.equal(W.run(30),0);
 const late=W.add(W.scene,W.mesh('late prop'));const n=W.run(240);assert.equal(n,1,'a late prop must enter the map within 240 frames, draws: '+n);assert.ok(W.last().includes('late prop'));assert.equal(W.S.why.set,1);
 W.scene.children.splice(W.scene.children.indexOf(late),1);late.parent=null;assert.equal(W.run(3),1,'a removed caster');assert.ok(!W.last().includes('late prop'));return Object.entries(W.S.why).map(e=>e.join(' ')).join(', ')});

ok('characters (skinned, or carried by a bone) and their motion: never in the first-person map, never a reason to redraw, flags restored',()=>{const W=world(''),P=plant(W);W.C.worldInit();W.run(3);
 let n=0;for(let i=0;i<50;i++){W.move(P.helmet,0,1.7+i*.001,0);W.move(P.body,i*.02,0,0);n+=W.run(3)}assert.equal(n,0,'draws caused by a character: '+n);
 W.S.force=true;W.run(3);assert.ok(!W.last().includes('body')&&!W.last().includes('helmet'));assert.ok(P.body.castShadow&&P.helmet.castShadow,'castShadow not restored');assert.equal(W.S.chars.length,2);
 W.sm.fail=true;W.S.force=true;assert.throws(()=>W.run(3));assert.ok(P.body.castShadow&&P.helmet.castShadow,'castShadow not restored after a failed pass');return 'chars '+W.S.chars.length});

ok('a character that appears later is taken out of the map at the next look at the scene',()=>{const W=world(''),P=plant(W);W.C.worldInit();W.run(3);const c=W.add(W.scene,W.obj('alex')),m=W.add(c,W.mesh('alex body',{isSkinnedMesh:true}));
 const n=W.run(240);assert.equal(n,1,'draws: '+n);assert.ok(!W.last().includes('alex body'));assert.equal(m.castShadow,true);return 'reason '+W.S.last});

ok('the overview keeps every caster and the cadence of sim/perf.js; back in first person the map is redrawn once',()=>{const W=world(''),P=plant(W);W.C.worldInit();W.run(3);W.C.VIEW='orbit';
 assert.equal(W.run(30),10,'every requested refresh must draw in the overview');assert.ok(W.last().includes('body')&&W.last().includes('helmet'),'characters must cast in the overview');
 W.C.VIEW='fp';assert.equal(W.run(3),1);assert.equal(W.S.last,'view');assert.ok(!W.last().includes('body'));assert.equal(W.run(30),0);
 W.C.SECT=1;assert.equal(W.run(3),1,'section change');return 'overview '+W.S.pass+' passes'});

ok('PERF.force, the priming pass, a moved light, a resized map and the 900-frame cap each redraw',()=>{const W=world(''),P=plant(W);W.C.worldInit();W.run(3);
 W.C.PERF.force();assert.equal(W.C.forced,1,'the original PERF.force was not called');assert.equal(W.run(3),1,'PERF.force');assert.equal(W.S.last,'force');
 const p0=W.passes.length;assert.equal(W.C.gfxPrime('load'),'load');assert.equal(W.passes.length,p0+1,'the priming pass must draw');assert.ok(W.last().includes('body'),'priming draws every caster');assert.equal(W.frame(true)||W.passes.length,p0+2,'a clean map after priming');assert.ok(!W.last().includes('body'));
 W.move(W.sun,10,30,20);assert.equal(W.run(3),1,'moved light');assert.equal(W.S.last,'light');W.sun.shadow.map=null;assert.equal(W.run(3),1,'map gone');W.sun.shadow.map={};
 assert.equal(W.run(897),0);assert.equal(W.run(6),1,'safety cap');assert.equal(W.S.last,'safety');return Object.entries(W.S.why).map(e=>e.join(' ')).join(', ')});

ok('another camera or another scene is not touched',()=>{const W=world(''),P=plant(W);W.C.worldInit();W.run(3);const other=W.obj('qa camera'),f=W.S.f;
 for(let i=0;i<5;i++)W.frame(true,W.scene,other);assert.equal(W.passes.length,6,'a QA camera must get its shadow pass every time');assert.ok(W.last().includes('body'));assert.equal(W.S.f,f,'counted as a game frame');return '5 of 5 drawn'});

ok('?shstatic=0 and ?shcull=1: the previous behaviour (every requested refresh draws every caster)',()=>{for(const [q,o] of[['?shstatic=0',{}],['',{shc:true}]]){const W=world(q,o),P=plant(W);W.C.worldInit();
  assert.equal(W.run(30),10,(q||'shcull')+': draws');assert.ok(W.last().includes('body'),(q||'shcull')+': characters')}return 'both pass through'});

ok('an error inside the policy switches it off and the pass still runs',()=>{const W=world(''),P=plant(W);W.C.worldInit();W.run(3);W.S.list=[{matrixWorld:null}];W.S.fScan=1e9;
 assert.equal(W.run(3),1,'the pass must run');assert.equal(W.S.on,false);assert.ok(W.S.err);assert.equal(W.run(30),10);return 'err: '+W.S.err.slice(0,40)});

console.log(bad.length?'regression-gfx-shadow: '+bad.length+' FAILED ('+bad.join('; ')+')':'regression-gfx-shadow: '+nOk+' checks OK');process.exit(bad.length?1:0);

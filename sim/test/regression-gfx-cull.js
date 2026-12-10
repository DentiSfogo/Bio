#!/usr/bin/env node
/* Room culling (sim/gfx.js): the portal and small-detail tests belong to the game camera only (owner review, item 2).
   The real culling code of gfx.js (from `const CULL=` to `window.CULLDBG=CULL`) runs under Node with three r128; the renderer
   is replaced by the three calls three's own renderer makes: scene.onBeforeRender, shadowMap.render, scene.onAfterRender.
     node sim/test/regression-gfx-cull.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const D=path.join(__dirname,'..','..'),rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const src=rd('sim/gfx.js'),a=src.indexOf('const CULL={'),b=src.indexOf('window.CULLDBG=CULL;');assert.ok(a>0&&b>a,'culling code found in sim/gfx.js');
const mk=search=>{const c=vm.createContext({console,URLSearchParams,location:{search},window:{}});c.self=c;vm.runInContext(rd('vendor/three.min.js'),c);
 vm.runInContext('var scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(60,16/9,.1,200),VIEW="fp",PL={fl:0,sg:0},inits=0,worldInit=function(){inits++};'+
  'var shadowDraw=null,R3D={info:{render:{frame:0}},getDrawingBufferSize:v=>v.set(1280,720),shadowMap:{render(l,s,c){if(shadowDraw)shadowDraw()}}};\n'+src.slice(a,b)+
  ';this.X={THREE,scene,cam,CULL,cullInstall,R3D,init:()=>worldInit(),inits:()=>inits,onShadow:f=>{shadowDraw=f}};',c);return c.X};
let nOk=0;const bad=[],ok=(name,fn)=>{try{const r=fn();nOk++;console.log('  ok  '+name+(r?'  ['+r+']':''))}catch(e){bad.push(name);console.log('  FAIL '+name+'\n       '+String(e&&e.message||e).split('\n')[0])}};
/* the trainee stands in the hall, outside WB1 (room box x -16.3..-10.75, z -1..3.35, opening in the wall z = 3.35) */
const world=X=>{const T=X.THREE,geo=new T.SphereGeometry(.2,8,6),m=new T.MeshBasicMaterial(),at=(x,y,z)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);X.scene.add(o);return o};
 const seen=at(-18,1,-.5),hidden=at(-11.5,1,-.5),hall=at(-3,1,6);X.cam.position.set(-5,1.6,8);X.cam.updateMatrixWorld(true);X.scene.updateMatrixWorld(true);
 const all=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().makeOrthographic(-100,100,100,-100,-100,100)),light=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().makeOrthographic(-90,90,90,-90,-90,90));
 /* one render of the world as three does it: hooks, the game camera's frustum tests, the shadow pass, hooks */
 const render=(camera,objs)=>{const R={main:[],shadow:[]};X.R3D.info.render.frame++;X.scene.onBeforeRender(X.R3D,X.scene,camera,null);for(const o of objs)R.main.push(all.intersectsObject(o));
  X.onShadow(()=>{for(const o of objs)R.shadow.push(light.intersectsObject(o))});X.R3D.shadowMap.render([],X.scene,camera);X.onShadow(null);X.scene.onAfterRender(X.R3D,X.scene,camera);return R};
 return {T,seen,hidden,hall,all,light,render,objs:[seen,hidden,hall]}};

ok('game camera: what cannot be seen through the opening of a room is not drawn; what can, and the hall, is',()=>{const X=mk(''),W=world(X);X.init();assert.equal(X.inits(),1,'the module still calls the earlier worldInit');assert.ok(X.CULL.hk,'hooks are in');
 const R=W.render(X.cam,W.objs);assert.deepEqual(R.main,[true,false,true],'seen through the opening / beside it / in the hall');assert.equal(X.CULL.portal,1);assert.equal(X.CULL.tested,3,'counted once per object');return 'main '+R.main.join()});

ok('shadow pass: the light\'s own frustum only (a caster beside the opening still casts), counters are the game camera\'s',()=>{const X=mk(''),W=world(X);X.init();
 const R=W.render(X.cam,W.objs);assert.deepEqual(R.shadow,[true,true,true],'no portal test in the shadow pass');assert.equal(X.CULL.tested,3,'the shadow pass is not counted');assert.equal(X.CULL.sh,false,'flag is off after the pass');
 X.onShadow(()=>{throw new Error('x')});assert.throws(()=>X.R3D.shadowMap.render([],X.scene,X.cam));assert.equal(X.CULL.sh,false,'also when the pass throws');return 'shadow '+R.shadow.join()});

ok('?shcull=1 keeps the old shadow behaviour for A/B measurement',()=>{const X=mk('?shcull=1'),W=world(X);X.init();const R=W.render(X.cam,W.objs);assert.deepEqual(R.shadow,[true,false,true]);return 'shadow '+R.shadow.join()});

ok('another camera that draws the world (bake, probe, preview): three\'s own test, and the game camera\'s state is not touched',()=>{const X=mk(''),W=world(X);X.init();W.render(X.cam,W.objs);
 const cx=X.CULL.cx,other=new W.T.PerspectiveCamera(50,1,.1,100);other.position.set(40,30,40);const R=W.render(other,W.objs);assert.deepEqual(R.main,[true,true,true]);assert.equal(X.CULL.cx,cx,'camera state unchanged');
 assert.equal(X.CULL.main,false,'off after the render');assert.ok(W.all.intersectsObject(W.hidden),'a test outside any render of the world (helper scene) is three\'s own');return 'other camera '+R.main.join()});

ok('existing scene hooks are kept, installing twice changes nothing',()=>{const X=mk(''),W=world(X);let n=0;X.scene.onBeforeRender=()=>{n++};X.scene.onAfterRender=()=>{n+=10};X.init();const f=X.scene.onBeforeRender,g=X.R3D.shadowMap.render;X.cullInstall();
 assert.ok(X.scene.onBeforeRender===f&&X.R3D.shadowMap.render===g,'not wrapped twice');W.render(X.cam,W.objs);assert.equal(n,11,'earlier handlers still run');return 'ok'});

ok('before the hooks are in (first frames) the test works as it did',()=>{const X=mk(''),W=world(X);assert.equal(X.CULL.hk,false);X.R3D.info.render.frame=5;assert.deepEqual(W.objs.map(o=>W.all.intersectsObject(o)),[true,false,true]);return 'ok'});

ok('an object that turns or is scaled in place is zoned again (a door leaf turns about its hinge)',()=>{const X=mk(''),W=world(X);X.init();const T=W.T,g=new T.BoxGeometry(.9,1,.05);g.translate(.45,.5,0);
 const leaf=new T.Mesh(g,new T.MeshBasicMaterial());leaf.position.set(-12.5,1,2.6);X.scene.add(leaf);X.scene.updateMatrixWorld(true);W.render(X.cam,[leaf]);const z0=leaf.__cz.z,c0=leaf.__cz.c.clone();assert.equal(z0,1,'closed: inside WB1 (zone '+z0+')');
 leaf.rotation.y=-Math.PI/2;X.scene.updateMatrixWorld(true);W.render(X.cam,[leaf]);assert.ok(leaf.__cz.c.distanceTo(c0)>.5,'its sphere moved with the turn ('+leaf.__cz.c.distanceTo(c0).toFixed(2)+' m)');assert.equal(leaf.__cz.z,-2,'now across the wall: never portal-culled');
 leaf.scale.setScalar(.2);X.scene.updateMatrixWorld(true);W.render(X.cam,[leaf]);assert.ok(leaf.__cz.r<.3,'scaled in place: radius follows ('+leaf.__cz.r.toFixed(2)+')');return 'zone '+z0+' -> -2'});

ok('?cull=0 switches all of it off',()=>{const X=mk('?cull=0'),W=world(X);X.init();const R=W.render(X.cam,W.objs);assert.deepEqual(R.main,[true,true,true]);assert.equal(X.CULL.tested,0);return 'ok'});

console.log('regression-gfx-cull: '+(bad.length?bad.length+' FAILED, ':'')+nOk+(bad.length?' ok':' checks OK'));process.exit(bad.length?1:0);

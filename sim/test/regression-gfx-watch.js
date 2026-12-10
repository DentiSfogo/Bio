#!/usr/bin/env node
/* Static batches (sim/gfx.js): a member that changes leaves its batch, without a scan of every member in every frame.
   The real batching code of gfx.js (from `const MRG=` to the watcher) runs under Node with three r128; no renderer:
   "drawn" is what three's renderer reports through onAfterRender of the batch mesh, called here by hand.
     node sim/test/regression-gfx-watch.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const D=path.join(__dirname,'..','..'),rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const src=rd('sim/gfx.js'),a=src.indexOf('const MRG={'),b=src.indexOf('/* passes (render scheduling only');assert.ok(a>0&&b>a,'batching code found in sim/gfx.js');
const c=vm.createContext({console,location:{search:''},performance:{now:()=>0},window:{}});c.self=c;vm.runInContext(rd('vendor/three.min.js'),c);
vm.runInContext('var scene=new THREE.Scene(),GDBG={},R3D={info:{render:{frame:0},memory:{}}};function cullZone(){return null}function gdbgMats(){}\n'+src.slice(a,b)+
 ';MRG.grp=new THREE.Group();MRG.grp.name="mrg-static";scene.add(MRG.grp);this.X={THREE,scene,MRG,mrgMake,mrgWatch,mrgDirty,mrgKey};',c);
const X=c.X,THREE=X.THREE,scene=X.scene,MRG=X.MRG;
let nOk=0;const bad=[],ok=(name,fn)=>{try{const r=fn();nOk++;console.log('  ok  '+name+(r?'  ['+r+']':''))}catch(e){bad.push(name);console.log('  FAIL '+name+'\n       '+String(e&&e.message||e).split('\n')[0])}};
/* three rooms, each a group of 40 small parts with one shared material and geometry: one batch per room */
const geo=new THREE.BoxGeometry(.2,.2,.2),rooms=[];
for(let r=0;r<3;r++){const G=new THREE.Group(),sub=new THREE.Group(),mat=new THREE.MeshStandardMaterial({color:0x808890}),L=[];G.add(sub);scene.add(G);
 for(let i=0;i<40;i++){const m=new THREE.Mesh(geo,mat);m.position.set(r*10+i*.3,1,0);(i%2?sub:G).add(m);L.push(m)}rooms.push({G,sub,mat,L})}
scene.updateMatrixWorld(true);
const Bs=rooms.map((R,r)=>X.mrgMake('room'+r,R.L));MRG.src=120;
const frame=drawn=>{scene.updateMatrixWorld();X.mrgWatch();for(const r of drawn||[])if(MRG.batches.includes(Bs[r]))Bs[r].mesh.onAfterRender()},left=o=>o.__mrgLeft||'',inBatch=o=>!!o.__mrgB;

ok('nothing changes: nobody leaves, and a frame looks at the drawn batch plus a thirtieth of the rest, not at everybody',()=>{let mx=0;for(let i=0;i<120;i++){frame([0]);mx=Math.max(mx,MRG.chk)}
 assert.equal(MRG.left,0,'no member left');assert.equal(MRG.batches.length,3);assert.ok(mx<=40+8,'members looked at per frame: '+mx+' of 120');
 for(let i=0;i<5;i++)frame([]);assert.ok(MRG.chk<=8,'nothing drawn: only the audit slice ('+MRG.chk+')');return 'at most '+mx+' of 120 per frame, '+MRG.chk+' when nothing is drawn'});

ok('hidden or shown is reported by the flag itself, also through an ancestor and for a batch that is not drawn',()=>{const R=rooms[1];R.sub.visible=false;frame([]);
 const gone=R.L.filter(o=>left(o)==='hidden').length;assert.equal(gone,20,'the 20 parts under the hidden group left in the next frame ('+gone+')');assert.equal(Bs[1].live,20);
 const ia=Bs[1].mesh.geometry.index,r=Bs[1].ir[1],s=new Set(Array.from(ia.array.subarray(r[0],r[0]+r[1])));assert.equal(s.size,1,'their triangles in the batch are degenerate');
 R.sub.visible=false;const q=MRG.dq.length;assert.equal(q,0,'setting the same value again reports nothing');R.L[0].visible=false;frame([]);assert.equal(left(R.L[0]),'hidden','a single part hidden');return '20 + 1 left'});

ok('taken out of the scene: three\'s removed event reports it',()=>{const o=rooms[1].L[2];o.parent.remove(o);frame([]);assert.equal(left(o),'hidden');assert.ok(!inBatch(o));return 'left in the next frame'});

ok('moved or recoloured in a batch that is drawn: seen in the next frame without a report',()=>{const o=rooms[0].L[5],p=rooms[0].L[6];frame([0]);o.position.x+=.5;frame([0]);assert.equal(left(o),'moved');
 const live=Bs[0].live;assert.equal(live,39);rooms[0].mat.color.setHex(0xff0000);frame([0]);const n=rooms[0].L.filter(x=>left(x)==='colour').length;assert.equal(n,live,'the shared material changed colour: its '+live+' parts draw with their own state again ('+n+')');
 assert.ok(inBatch(p)===false&&!MRG.batches.includes(Bs[0]),'and the batch is taken down');return 'moved: 1 frame, recoloured: 1 frame'});

ok('moved in a batch that is not drawn: reported -> next frame; not reported -> the frame after it is drawn again, or the audit',()=>{const R=rooms[2],o1=R.L[0],o2=R.L[1],o3=R.L[3];
 o1.position.y+=.4;X.mrgDirty(o1);frame([]);assert.equal(left(o1),'moved','mrgDirty(member): next frame');
 o2.position.y+=.4;frame([]);const early=left(o2);frame([2]);frame([2]);assert.equal(left(o2),'moved','seen once the batch is drawn again');
 o3.position.y+=.4;let n=0;while(!left(o3)&&n<40){frame([]);n++}assert.equal(left(o3),'moved');assert.ok(n<=31,'the audit finds it within 31 frames ('+n+')');
 R.G.position.z+=1;X.mrgDirty(R.G);frame([]);assert.equal(Bs[2].live,0,'mrgDirty(ancestor): every member under it is looked at');return 'audit after '+n+' frames'+(early?' (early: '+early+')':'')});

ok('a batch nobody is left in is taken down; material and geometry swaps are found by the audit',()=>{assert.ok(!MRG.batches.includes(Bs[2]),'empty batch removed from the list');assert.ok(!MRG.grp.children.includes(Bs[2].mesh),'and from the scene');
 const R=rooms[1],o=R.L.find(inBatch),g=R.L.filter(inBatch)[1];o.material=new THREE.MeshStandardMaterial({color:0x808890});g.geometry=new THREE.BoxGeometry(.3,.3,.3);let n=0;while((!left(o)||!left(g))&&n<40){frame([]);n++}
 assert.equal(left(o),'material-swap');assert.equal(left(g),'geometry-swap');assert.ok(n<=31,'within 31 frames ('+n+')');return 'swaps after '+n+' frames'});

ok('a part that left renders on its own again and is never batched twice',()=>{const o=rooms[0].L[5];assert.ok(o.__mergeNo&&!o.__mrgB);assert.ok(o.visible===true,'still visible');
 const d=Object.getOwnPropertyDescriptor(o,'visible');assert.ok(d&&d.get,'the flag still reports');return 'ok'});

console.log('regression-gfx-watch: '+(bad.length?bad.length+' FAILED, ':'')+nOk+(bad.length?' ok':' checks OK'));process.exit(bad.length?1:0);

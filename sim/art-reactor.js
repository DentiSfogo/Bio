/* ---------- art-reactor (Industrial 3D): generated jacketed reactor assets/props/reactor.glb (Scenario Opus 5.5 3D) ----------
   The GLB carries 26 individually named parts with their origins at the mechanical pivots (names in RX.NAMES). This module is the single place that
   knows the pivots and maps engine state onto them; views read E[id] and never invent values:
     agitator_shaft            rotation.y   <- E.rpm while E.agit (same visual factor 1.5 as scene.js)
     bottom_outlet_handwheel   rotation.z   <- E.valve (open = 1.5 turns, eased)
     gauge_needle              rotation.z   <- E.P bar 0..6 on a 270 degree sweep (the dial overlay in rxMount carries the scale)
     manway_cover              rotation.z   no engine state: stays closed (hinge axis local Z, negative angle opens)
   rxMount() builds one instance for the engine reactors (HY1, R1-R3: M2 step, see handoff-3d.md); the hall vessels in art-hall-machinery.js use the same GLB as
   static merged geometry. Pure helpers (no THREE globals) are covered by sim/test/regression-reactor-asset.js. */
const RX={NAMES:'shell_body head_top cone_bottom jacket_cladding jacket_nozzle_in jacket_nozzle_out leg_1 leg_2 leg_3 leg_4 agitator_motor agitator_gearbox agitator_shaft manway_ring manway_cover sightglass_1 sightglass_2 nozzle_top_1 nozzle_top_2 nozzle_top_3 bottom_outlet_body bottom_outlet_handwheel gauge_body gauge_needle nameplate earth_lug'.split(' '),
 SWEEP:Math.PI*1.5,PMAX:6,WHEEL_OPEN:Math.PI*3,NEEDLE_TIP0:2.2819,ZERO_ANGLE:Math.PI*1.25,MANWAY_OPEN:-1.9,EASE:3};
RX.NEEDLE_REST=RX.ZERO_ANGLE-RX.NEEDLE_TIP0; /* needle rotation.z that puts the tip on the 0 bar mark (lower left); the tip lies at 130.7 degrees in the GLB */
function rxFind(root){const m={};root.traverse(o=>{if(RX.NAMES.includes(o.name)&&!m[o.name])m[o.name]=o});return m}
function rxBind(p,v,dt){const e=1-Math.exp(-dt*RX.EASE);
 if(p.agitator_shaft)p.agitator_shaft.rotation.y+=dt*(v.agit?v.rpm:0)/60*1.5;
 if(p.bottom_outlet_handwheel){const r=p.bottom_outlet_handwheel.rotation;r.z+=((v.valve?RX.WHEEL_OPEN:0)-r.z)*e}
 if(p.gauge_needle){const r=p.gauge_needle.rotation,f=Math.max(0,Math.min(1,(+v.P||0)/RX.PMAX));r.z+=(RX.NEEDLE_REST-f*RX.SWEEP-r.z)*e}}
/* geometry checks of the four moving parts (used by the regression and available for a runtime sanity log) */
function rxPivotCheck(T,root){root.updateMatrixWorld(true);const p=rxFind(root),r={},wp=o=>o.getWorldPosition(new T.Vector3()),lb=o=>{const b=new T.Box3();o.traverse(c=>{if(c.isMesh){c.geometry.computeBoundingBox();b.union(c===o?c.geometry.boundingBox.clone():c.geometry.boundingBox.clone().applyMatrix4(new T.Matrix4().compose(c.position,c.quaternion,c.scale)))}});return b};
 const s=wp(p.agitator_shaft);r.shaft={ok:Math.abs(s.x)<.01&&Math.abs(s.z)<.01&&s.y>2&&s.y<2.4,x:s.x,z:s.z};
 const mb=lb(p.manway_cover);r.manway={ok:mb.max.x<.03&&mb.min.x<-.4&&Math.abs(mb.min.z+mb.max.z)<.02&&mb.max.z>.2,min:mb.min.x,max:mb.max.x};
 const hb=lb(p.bottom_outlet_handwheel),hs=hb.getSize(new T.Vector3());r.wheel={ok:Math.abs(hb.min.x+hb.max.x)<.01&&Math.abs(hb.min.y+hb.max.y)<.01&&hs.z<.04&&hs.x>.1,size:hs.toArray()};
 const nb=lb(p.gauge_needle),tip=new T.Vector3();let far=0;p.gauge_needle.traverse(c=>{if(c.isMesh){const a=c.geometry.attributes.position;for(let i=0;i<a.count;i++){const d=Math.hypot(a.getX(i),a.getY(i));if(d>far){far=d;tip.set(a.getX(i),a.getY(i),0)}}}});
 let dial=null;p.gauge_body.traverse(c=>{if(c.isMesh&&/Dial/.test(c.material.name)){c.geometry.computeBoundingBox();dial=c.geometry.boundingBox.getCenter(new T.Vector3()).add(wp(p.gauge_body))}});
 const np=wp(p.gauge_needle);r.needle={ok:!!dial&&Math.hypot(np.x-dial.x,np.y-dial.y)<.004&&np.z>dial.z-.001&&Math.abs(Math.atan2(tip.y,tip.x)-RX.NEEDLE_TIP0)<.05&&far>.03&&far<.06,off:dial?Math.hypot(np.x-dial.x,np.y-dial.y):null,tip:Math.atan2(tip.y,tip.x)};
 return r}
/*RX-END*/
/* One instance for an engine reactor: clone of the parsed GLB scene under `parent` at (x,y,z), uniform scale s, yaw ry, with a printed 0..6 bar scale over the
   blank dial so the needle is readable. Returns {root,parts}; the caller runs rxBind(inst.parts,E[id],dt) from its frame hook. Not wired by default (M2). */
function rxMount(src,parent,o){const root=src.clone(true);root.position.set(o.x,o.y||0,o.z);root.scale.setScalar(o.s||1);root.rotation.y=o.ry||0;parent.add(root);const parts=rxFind(root);
 try{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),R=128;g.fillStyle='#f4f2ea';g.beginPath();g.arc(R,R,R,0,7);g.fill();g.strokeStyle='#15191c';g.fillStyle='#15191c';g.lineWidth=5;g.font='700 26px sans-serif';g.textAlign='center';g.textBaseline='middle';
  for(let i=0;i<=6;i++){const a=RX.ZERO_ANGLE-i/6*RX.SWEEP,ca=Math.cos(a),sa=-Math.sin(a);g.beginPath();g.moveTo(R+ca*92,R+sa*92);g.lineTo(R+ca*112,R+sa*112);g.stroke();g.fillText(String(i),R+ca*72,R+sa*72)}g.font='600 22px sans-serif';g.fillText('bar',R,R+52);
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;const d=new THREE.Mesh(new THREE.CircleGeometry(.056,40),new THREE.MeshBasicMaterial({map:t}));d.name='rx-dial-scale';
  parts.gauge_body.add(d);d.position.set(0,.293,.0135) /* dial centre in gauge_body space, 0.5 mm over the blank dial */}catch(e){}
 return {root,parts}}
window.RXDBG=RX;

/* ================= ART: CHANGING ROOM (Garderobe · PSA) — BIO-01 =================
   Replaces the placeholder lockers, bench, helmet domes and coat slabs (W3.props.spogLegacy, built in world.js / fx.js)
   with Tripo Studio props (assets/props/lockers.glb, bench.glb, ppestation.glb; task ids in assets/props/manifest.json).
   Cosmetic only: the interaction point 'ppe' stays as it is. The placeholders are hidden only once all three GLBs loaded
   (graceful fallback: missing asset -> placeholders stay). */
function artSpog(){const need=['prop_lockers','prop_bench','prop_ppestation'];if(need.some(k=>typeof ASSET==='undefined'||!ASSET[k]))return;
 const G=new THREE.Group();G.name='art-spog';G.visible=false;scene.add(G);let n=0;const done=()=>{if(++n<need.length)return;G.visible=true;const L=W3.props.spogLegacy;if(L)L.visible=false};
 /* two locker banks against the back wall (z 12.35), doors facing the room (-z) */
 artGlb('prop_lockers',(src,bb)=>{src.traverse(n=>{const m=n.isMesh&&n.material;if(m){m.normalMap=null;m.needsUpdate=true;m.metalness=Math.min(m.metalness,.2);m.roughness=Math.max(m.roughness,.8);m.envMapIntensity=.55;if(m.color)m.color.multiplyScalar(1.12)}});for(const x of[14.4,16.0]){const r=artPlaceFacing(src,bb,1.95,x,12.0,0,-1,G);const s=Math.min(1,1.58/r.w);r.g.scale.set(s,1,s);r.g.position.z=12.35-r.d*s/2}done()});
 /* bench at the west side (x 13.6-14.8), out of the spawn -> PSA-locker path, with collision */
 artGlb('prop_bench',(src,bb)=>{const r=artPlaceFacing(src,bb,.85,14.2,10.9,0,-1,G);const s=Math.min(1,1.2/r.w);r.g.scale.set(s,1,s);artBlock(0,14.2-r.w*s/2,10.9-r.d*s/2,14.2+r.w*s/2,10.9+r.d*s/2);done()});
 /* PPE station on the west wall (x 13.25), facing east */
 artGlb('prop_ppestation',(src,bb)=>{const r=artPlaceFacing(src,bb,1.25,13.25,10.0,1,0,G);r.g.position.y=.55;r.g.position.x=13.25+r.d/2;done()})}
{const wi=worldInit;worldInit=function(){wi();try{artSpog()}catch(e){console.warn('art-spog',e)}}}
/* WB1 weighing booth: Tripo floor scale (platform + terminal column) replaces the flat box platform and wall terminal */
function artWb1Scale(){const v=typeof VIS!=='undefined'&&VIS.WB1;if(!v||typeof ASSET==='undefined'||!ASSET.prop_floorscale)return;
 artGlb('prop_floorscale',(src,bb)=>{const sx=bb.max.x-bb.min.x,sz=bb.max.z-bb.min.z,s=1.15/Math.max(sx,sz),h=(bb.max.y-bb.min.y)*s;
  const w=artPlace(src,bb,h,0,0,-.3,sz>sx?Math.PI/2:0,v.g);w.userData.art=1;
  v.g.children.forEach(m=>{const p=m.geometry&&m.geometry.parameters;if(!p)return;if((p.width===.8&&p.height===.08)||(p.width===.5&&p.height===.35)||(p.width===.42&&p.height===.2))m.visible=false})})}
{const wi=worldInit;worldInit=function(){wi();try{artWb1Scale()}catch(e){console.warn('art-wb1',e)}}}

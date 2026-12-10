/* ---------- art-reactor-mount (Industrial 3D): the four engine reactors HY1, R1, R2, R3 as the GLB variants of assets/machinery/ ----------
   OPT-IN: only with ?rxglb=1 (default off: nothing is fetched, built or hidden, the procedural reactorM vessels of scene.js stay as they are).
   Files: reactor-hy1.glb (HY1, stainless pressure vessel) and reactor-gl.glb (R1-R3, glass-lined), fetched on demand (ASSET.mach_reactor_hy1 / mach_reactor_gl is a
   URL in index.html / index-cdn.html and a data URI in index-offline.html built with BIO_RXGLB=1, see build.js), parsed with the page's GLTFLoader.
   Draw calls: the static parts are merged per material with their node matrices baked (same idea as hmxReactorParts in art-hall-machinery.js), the section-view parts
   (extras.clip, plus the internals baffle/liner) are merged per clip material, plain paint/dial/needle parts share one vertex-colour material, and only the four
   moving parts stay separate (agitator_shaft, bottom_outlet_handwheel, gauge_needle, manway_cover): 11 (HY1) / 13 (R1-R3) meshes per reactor incl. tag plate and
   the printed 0..6 bar dial overlay. The merged geometry is built once per file and shared by R1-R3.
   Behaviour: rxBind(parts,E[id],dt) from the worldPost frame hook; no timers, no random values. Hanging in the platform opening: the GLB's own support lugs are used
   (legs hidden), its flange level jointY is aligned with the procedural flange yt = FLY+.85, the lug posts reach down to the slab.
   Procedural reactor: every child of VIS[id].g is hidden except the liquid group (lg, follows E.m through render3D) and the thermosiphon level glass (follows
   E.sealL in art-equip.js), which moves beside the GLB gearbox. Hotspots, colliders and VIS are untouched. If a GLB fails to load or mount, the procedural
   reactor stays visible and the error text is in RXDBG.err (no console output). Not mapped: the pipes (tubeM) still end at the procedural nozzle positions;
   art-equip.js artReactors (PSV, transmitters, davit) still draws its pieces at the procedural head.
   Pure part (everything above the RXM-END marker, THREE as parameter) is covered by sim/test/regression-reactor-mount.js. */
const RXM={on:false,err:null,errs:{},inst:{},stats:{},load:{},pending:null,SLAB:.85,LIMIT:{calls:14},
 KEY:{HY1:'mach_reactor_hy1',R1:'mach_reactor_gl',R2:'mach_reactor_gl',R3:'mach_reactor_gl'},
 MOVING:['agitator_shaft','bottom_outlet_handwheel','gauge_needle','manway_cover']};
function rxmFlag(search){return /(?:^|[?&])rxglb=1(?:&|$)/.test(search||'')}
/* append one mesh (positions, normals and uv with the matrix baked in, optional vertex colour) to a merge bucket */
function rxmAdd(T,b,g,mx,col){const p=g.attributes.position,nr=g.attributes.normal,uv=g.attributes.uv,v=new T.Vector3(),nm=new T.Matrix3().getNormalMatrix(mx),o=b.n,flip=mx.determinant()<0;
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(mx);b.P.push(v.x,v.y,v.z);if(nr){v.fromBufferAttribute(nr,i).applyMatrix3(nm).normalize();b.N.push(v.x,v.y,v.z)}else b.N.push(0,1,0);b.U.push(uv?uv.getX(i):0,uv?uv.getY(i):0);if(col)b.C.push(col.r,col.g,col.b)}
 const cnt=g.index?g.index.count:p.count,at=i=>(g.index?g.index.getX(i):i)+o;
 for(let i=0;i<cnt;i+=3){if(flip)b.I.push(at(i),at(i+2),at(i+1));else b.I.push(at(i),at(i+1),at(i+2))}b.n+=p.count}
function rxmGeo(T,b){const G=new T.BufferGeometry();G.setAttribute('position',new T.BufferAttribute(new Float32Array(b.P),3));G.setAttribute('normal',new T.BufferAttribute(new Float32Array(b.N),3));G.setAttribute('uv',new T.BufferAttribute(new Float32Array(b.U),2));
 if(b.C.length)G.setAttribute('color',new T.BufferAttribute(new Float32Array(b.C),3));G.setIndex(new T.BufferAttribute(b.n>65535?new Uint32Array(b.I):new Uint16Array(b.I),1));G.computeBoundingBox();G.computeBoundingSphere();return G}
/* section-view material as scene.js clipMat (clone, double sided, two clipping planes through the vessel axis, registered in CLIP so setSection toggles it) */
function rxmClip(T,x,z,sect,list){return m=>{const c=m.clone();c.side=T.DoubleSide;c.clipIntersection=true;c.userData.cp=[new T.Plane(new T.Vector3(-1,0,0),x),new T.Plane(new T.Vector3(0,0,-1),z)];c.clippingPlanes=sect?c.userData.cp:[];c.clipShadows=true;c.userData.rxClip=1;if(list)list.push(c);return c}}
/* printed 0..6 bar scale over the blank dial (same drawing as rxMount in art-reactor.js), one shared material; null without a canvas */
function rxmDialMat(T){if(RXM.dialMat!==undefined)return RXM.dialMat;RXM.dialMat=null;
 try{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),R=128;g.fillStyle='#f4f2ea';g.beginPath();g.arc(R,R,R,0,7);g.fill();g.strokeStyle='#15191c';g.fillStyle='#15191c';g.lineWidth=5;g.font='700 26px sans-serif';g.textAlign='center';g.textBaseline='middle';
  for(let i=0;i<=6;i++){const a=RX.ZERO_ANGLE-i/6*RX.SWEEP,ca=Math.cos(a),sa=-Math.sin(a);g.beginPath();g.moveTo(R+ca*92,R+sa*92);g.lineTo(R+ca*112,R+sa*112);g.stroke();g.fillText(String(i),R+ca*72,R+sa*72)}g.font='600 22px sans-serif';g.fillText('bar',R,R+52);
  const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=4;RXM.dialMat=new T.MeshBasicMaterial({map:t})}catch(e){RXM.dialMat=null}
 return RXM.dialMat}
/* Once per parsed file: merged geometry buckets, moving-part nodes, tag plates, dial and gearbox placement. src = parsed glTF scene (flat node list, extras in userData). */
function rxmPlan(T,src,slab){src.updateMatrixWorld(true);const ex=src.userData||{},B=new Map(),tags={},mov={},buckets=[];
 const bucket=(kind,mat,key)=>{let b=B.get(key);if(!b){b={kind,mat,P:[],N:[],U:[],C:[],I:[],n:0,tris:0};B.set(key,b);buckets.push(b)}return b};
 for(const nd of src.children){const nm=nd.name,ud=nd.userData||{};
  if(/^anchor_/.test(nm)||/^leg_\d$/.test(nm))continue;   /* anchors carry no mesh; the procedural reactor hangs on lugs, so the legs are not built */
  if(/^tagplate_/.test(nm)){tags[ud.tag||nm.slice(9)]=nd;continue}
  if(RXM.MOVING.includes(nm)){mov[nm]=nd;continue}
  const clip=ud.clip===1||ud.internal===1;   /* internals are cut with the shell in the section view */
  nd.traverse(o=>{if(!o.isMesh||!o.geometry||!o.geometry.attributes.position)return;const m=o.material,own=!!m.map||/sight/i.test(m.name||''),kind=clip?'clip':own?(m.map?'steel':'glass'):'accent';
   const b=bucket(kind,kind==='accent'?null:m,kind==='accent'?'a':kind[0]+m.uuid);rxmAdd(T,b,o.geometry,o.matrixWorld,kind==='accent'&&m.color?m.color:kind==='accent'?new T.Color(.5,.5,.5):null)})}
 /* lug posts: steel blocks from the slab (the platform opening) up to the underside of each support lug, into the accent bucket */
 const jointY=ex.jointY||0,slabY=jointY-slab,post=new T.Color(.2,.21,.22);
 for(let q=1;q<=4;q++){const l=src.getObjectByName('support_lug_'+q);if(!l)continue;const bb=new T.Box3().setFromObject(l),h=bb.min.y-slabY;if(h<.03)continue;
  const gx=new T.BoxGeometry(.09,h,.09),c=bb.getCenter(new T.Vector3());rxmAdd(T,bucket('accent',null,'a'),gx,new T.Matrix4().makeTranslation(c.x,slabY+h/2,c.z),post)}
 for(const b of buckets){b.geo=rxmGeo(T,b);b.tris=b.I.length/3;b.name='rx-'+b.kind+(b.mat?'-'+(b.mat.name||''):'');b.P=b.N=b.U=b.C=b.I=null}
 let dial=null;const gbn=src.getObjectByName('gauge_body');
 if(gbn)gbn.traverse(o=>{if(o.isMesh&&/Dial/i.test(o.material.name||'')){o.geometry.computeBoundingBox();const bb=o.geometry.boundingBox,c=bb.getCenter(new T.Vector3());
  dial={r:Math.min(bb.max.x-bb.min.x,bb.max.y-bb.min.y)/2,mx:new T.Matrix4().multiplyMatrices(o.matrixWorld,new T.Matrix4().makeTranslation(c.x,c.y,bb.max.z+.0006))}}});
 const gn=src.getObjectByName('agitator_gearbox'),gb=gn?new T.Box3().setFromObject(gn):new T.Box3(new T.Vector3(-.14,2,-.14),new T.Vector3(.14,2.4,.14));
 return {buckets,mov,tags,dial,dialGeo:dial?new T.CircleGeometry(dial.r,40):null,jointY,shellBaseY:ex.shellBaseY||0,gear:{min:gb.min.toArray(),max:gb.max.toArray()},
  accent:new T.MeshStandardMaterial({name:'rx-accent',vertexColors:true,roughness:.45,metalness:0,envMapIntensity:.85})}}
/* One instance in GLB coordinates (group origin = vessel axis at the group's y): o={tag:'HY1'|'R1'..,y:offset,clip:fn(material)->clip material}. Returns {group,parts,stats}. */
function rxmInstance(T,plan,o){const g=new T.Group();g.name='rx-glb-'+o.tag;g.position.y=o.y||0;g.userData.rxm=1;
 for(const b of plan.buckets){const m=new T.Mesh(b.geo,b.kind==='clip'?o.clip(b.mat):b.kind==='accent'?plan.accent:b.mat);m.name=b.name;m.castShadow=b.kind!=='glass';m.receiveShadow=true;m.userData.rxk=b.kind;g.add(m)}
 for(const k of RXM.MOVING){const s=plan.mov[k];if(!s)continue;const c=s.clone(true);c.traverse(x=>{if(x.isMesh){x.castShadow=true;x.receiveShadow=true;x.userData.rxk='moving'}});g.add(c)}
 const tg=plan.tags[o.tag];if(tg){const m=new T.Mesh(tg.geometry,tg.material);m.applyMatrix4(tg.matrixWorld);m.name='tagplate_'+o.tag;m.receiveShadow=true;m.userData.rxk='tag';g.add(m)}
 if(plan.dial){const dm=rxmDialMat(T);if(dm){const m=new T.Mesh(plan.dialGeo,dm);m.applyMatrix4(plan.dial.mx);m.name='rx-dial-scale';m.userData.rxk='dial';g.add(m)}}
 let calls=0,tris=0;g.traverse(x=>{if(x.isMesh){calls++;tris+=(x.geometry.index?x.geometry.index.count:x.geometry.attributes.position.count)/3}});
 return {group:g,parts:rxFind(g),stats:{calls,tris:Math.round(tris)}}}
/*RXM-END*/
function rxmErr(e,id){const s=String(e&&e.message||e).slice(0,300);RXM.err=s;if(id)RXM.errs[id]=s;RX.err=s}   /* no console output: read RXDBG.err */
function rxmSearch(){try{return location.search}catch(e){return ''}}
function rxmLoad(key){if(RXM.load[key])return RXM.load[key];
 return RXM.load[key]=new Promise((ok,no)=>{if(typeof ASSET==='undefined'||!ASSET[key])return no(new Error('absent '+key));if(typeof csBuf!=='function'||!THREE.GLTFLoader)return no(new Error('no loader'));
  csBuf(ASSET[key]).then(b=>new THREE.GLTFLoader().parse(b,'',g=>{try{g.scene.traverse(n=>{if(n.isMesh&&n.material){n.material.envMapIntensity=.85;if(n.material.map)n.material.map.anisotropy=4}});ok(g.scene)}catch(e){no(e)}},no)).catch(no)})}
/* the seal-pot level glass of reactorM (end fittings, glass, liquid column, MIN mark, label) moves into rx-seal beside the GLB gearbox; the rest of the drive is the GLB's */
function rxmSeal(id,s,plan,y){const S=typeof ARTP!=='undefined'&&ARTP.seal&&ARTP.seal[id];if(!S||!S.liq)return [];
 const lx=S.liq.position.x,tz=S.liq.position.z,y0=S.y0,lh=S.h,mem=s.g.children.filter(c=>c!==s.lg&&Math.abs(c.position.x-lx)<.07&&Math.abs(c.position.z-tz)<.05&&c.position.y>y0-.05&&c.position.y<y0+lh+.05);
 if(!mem.length)return [];const sg=new THREE.Group();sg.name='rx-seal';const gmin=plan.gear.min,gmax=plan.gear.max;
 sg.position.set(gmax[0]+.05-lx,y+(gmin[1]+gmax[1])/2-(y0+lh/2),(gmin[2]+gmax[2])/2-tz);for(const c of mem){c.visible=true;sg.add(c)}s.g.add(sg);return mem}
function rxmMount(id,src){const s=VIS[id],e=E[id];if(!s||!s.g||!e)throw new Error('no vessel '+id);
 const plan=src.userData.rxmPlan||(src.userData.rxmPlan=rxmPlan(THREE,src,RXM.SLAB)),y=s.yt-plan.jointY;
 const inst=rxmInstance(THREE,plan,{tag:id,y,clip:rxmClip(THREE,s.x,s.z,typeof SECT==='undefined'?true:SECT,typeof CLIP!=='undefined'?CLIP:null)});   /* nothing is touched before this succeeded */
 const keep=new Set([s.lg]);for(const c of s.g.children.slice())if(!keep.has(c))c.visible=false;
 rxmSeal(id,s,plan,y);s.g.add(inst.group);s.drvP=null;   /* prop_drive of art-equip.js must not put its drive on the GLB */
 if(typeof scene!=='undefined')for(const c of scene.children)if(c.userData&&c.userData.art&&Math.abs(c.position.x-s.x)<.01&&Math.abs(c.position.z-s.z)<.01&&c.position.y>s.yt)c.visible=false;
 RXM.inst[id]=inst;RXM.stats[id]=inst.stats;RXM.on=true;
 if(Object.keys(RXM.inst).length===Object.keys(RXM.KEY).length&&typeof ART!=='undefined'&&ART.driveFb)ART.driveFb.visible=false;   /* drive fan cowl / terminal box batch for all four vessels */
 return inst}
function rxmStart(){const keys=[...new Set(Object.values(RXM.KEY))];
 RXM.pending=Promise.all(keys.map(k=>rxmLoad(k).then(src=>{for(const id in RXM.KEY)if(RXM.KEY[id]===k)try{rxmMount(id,src)}catch(e){rxmErr(e,id)}}).catch(e=>rxmErr(e))))}
{const i0=worldInit,p0=worldPost;
 worldInit=function(){i0();if(!rxmFlag(rxmSearch()))return;try{rxmStart()}catch(e){rxmErr(e)}};
 worldPost=function(dt){p0(dt);if(!RXM.on)return;try{for(const id in RXM.inst)rxBind(RXM.inst[id].parts,E[id],dt||0)}catch(e){rxmErr(e)}}}
RX.err=null;RX.rxm=RXM;

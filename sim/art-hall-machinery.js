/* ---------- art-hall-machinery (Industrial 3D, owner: slice P4 hall density) ----------
   Fills the production hall (floor 0, x -18..17, z -4.6..4.6) with process machinery in the free volume only:
   - three overhead pipe racks (stainless, aluminium-clad insulation with bands, colour-coded service pipes, flanged spools, trapeze hangers)
     plus cross runs and risers to the vessels, a cable tray, and high-bay LED fittings over the vessel row;
   - a dense low pipe bank with flanged spools and handwheel valves along the back wall (z -4.0);
   - four jacketed stainless vessels on legs with agitator drives, manways, nozzles, level glass, platform + railing + caged ladder
     and pump skids on plinths.
   Rules from World (hall data 2026-12-10): nothing below 2.6 m in the aisle/corridor z 2.9..7.5, keep out of the WB1 box
   (x -16.3..-10.75, z -1..3.35) and the SPOG box, 0.8 m rings around ML1 / T1 / S1 / blocks, stairs at x -17.1, existing back-wall skids and
   cabinets (z <= -4.2) and World's own rack (z 4.0..4.4) are not duplicated.
   Everything is merged per (cell, material); materials come from ART.M when present. Budget: <=40 draw calls, <=150k triangles.
   ?hallmx=0 switches the module off (A/B). Static, cosmetic only: no process values. The only moving part count is zero.
   hmxGenerate(THREE) is pure (used by sim/test/regression-hallmx.js). */
const HMX={on:false,stats:{},err:null,CELL:12,X0:-18,NC:3,LIMIT:{calls:40,tris:150000}};
function hmxMats(T){const A=(typeof ART!=='undefined'&&ART&&ART.M)||{},mk=(c,o)=>new T.MeshStandardMaterial(Object.assign({color:c,roughness:.5,metalness:0,envMapIntensity:.9},o)),g=(k,c,o,n)=>{const m=A[k]||mk(c,o);return m};
 const M={ss:g('ss',0xd3d8dc,{metalness:1,roughness:.26}),ssd:g('ssd',0x9aa3aa,{metalness:1,roughness:.36}),zinc:g('zinc',0xaeb6bb,{metalness:.9,roughness:.45}),blk:g('blk',0x1b1f23,{roughness:.55}),
  yel:g('yel',0xe8b400,{roughness:.45,metalness:.1}),blu:g('blu',0x24558f,{roughness:.4,metalness:.3}),grn:g('grn',0x1f7a46,{roughness:.45,metalness:.1}),gry:g('gry',0x56636e,{roughness:.55,metalness:.35}),
  drv:g('drv',0x365d86,{roughness:.38,metalness:.4}),wht:g('wht',0xeceff1,{roughness:.4})};
 M.acc=mk(0xffffff,{roughness:.45,vertexColors:true});M.acc.name='hmx-accent';M.con=mk(0x9a9ea0,{roughness:.92});M.led=new T.MeshBasicMaterial({color:0xe2e8f0});M.led.name='hmx-led';M.con.name='hmx-plinth';return M}
function hmxGenerate(T,M,rt){
 rt=rt||{};const RXP=rt.reactor||null;
 const out={meshes:[],colliders:[],bounds:[]},cells=HMX.NC,L=new Map(),_e=new T.Euler(),_q=new T.Quaternion(),_p=new T.Vector3(),_s=new T.Vector3(),_u=new T.Vector3(0,1,0);
 const U={box:new T.BoxGeometry(1,1,1),c8:new T.CylinderGeometry(1,1,1,8,1),c16:new T.CylinderGeometry(1,1,1,16,1),c24:new T.CylinderGeometry(1,1,1,24,1),sph:new T.SphereGeometry(1,10,7)};
 const m4=(x,y,z,rx,ry,rz,sx,sy,sz)=>{_e.set(rx||0,ry||0,rz||0,'YXZ');_q.setFromEuler(_e);return new T.Matrix4().compose(_p.set(x,y,z),_q,_s.set(sx,sy,sz))};
 const cellOf=x=>Math.max(0,Math.min(cells-1,Math.floor((x-HMX.X0)/HMX.CELL)));
 const add=(mat,geo,mx,col)=>{const g=geo.index?geo.toNonIndexed():geo.clone();g.applyMatrix4(mx);if(col){const n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=col[0];a[i*3+1]=col[1];a[i*3+2]=col[2]}g.setAttribute('color',new T.BufferAttribute(a,3))}const c=cellOf(mx.elements[12]);const k=c+'|'+mat.uuid;let e=L.get(k);if(!e){e={c,mat,l:[]};L.set(k,e)}e.l.push(g)};
 const box=(mat,x,y,z,w,h,d,ry)=>add(mat,U.box,m4(x,y,z,0,ry,0,w,h,d));
 const cyl=(mat,x,y,z,r,h,rx,ry,rz,k)=>add(mat,U[k||'c8'],m4(x,y,z,rx,ry,rz,r,h,r));
 const sph=(mat,x,y,z,r,sy)=>add(mat,U.sph,m4(x,y,z,0,0,0,r,r*(sy||1),r));
 const seg=(mat,a,b,r,k)=>{const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),l=d.length();if(l<1e-4)return;_q.setFromUnitVectors(_u,d.normalize());add(mat,U[k||'c8'],new T.Matrix4().compose(_p.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),_q,_s.set(r,l,r)))};
 const lathe=(mat,pts,seg_,x,y,z,sx)=>add(mat,new T.LatheGeometry(pts.map(p=>new T.Vector2(Math.max(.002,p[0]),p[1])),seg_||28),m4(x,y,z,0,0,0,sx||1,1,sx||1));
 /* flange pair with four visible bolt heads, at end point p of a pipe along direction d */
 const flange=(p,d,r,mat)=>{const l=Math.hypot(d[0],d[1],d[2])||1,n=[d[0]/l,d[1]/l,d[2]/l];seg(mat,[p[0]-n[0]*.012,p[1]-n[1]*.012,p[2]-n[2]*.012],[p[0]+n[0]*.012,p[1]+n[1]*.012,p[2]+n[2]*.012],r*1.85,'c16')};
 /* pipe along a polyline: spools of <=5.5 m with flanges, spheres at the bends; banded = insulation straps every 1.1 m */
 const run=(mat,pts,r,banded)=>{for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(d[0],d[1],d[2]),n=Math.max(1,Math.ceil(l/5.5));
   for(let k=0;k<n;k++){const p=[a[0]+d[0]*k/n,a[1]+d[1]*k/n,a[2]+d[2]*k/n],q=[a[0]+d[0]*(k+1)/n,a[1]+d[1]*(k+1)/n,a[2]+d[2]*(k+1)/n];seg(mat,p,q,r);if(k>0)flange(p,d,r,M.ssd);
    if(banded){const sl=l/n,m=Math.floor(sl/1.1);for(let j=1;j<=m;j++){const t=j/(m+1),c=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,p[2]+(q[2]-p[2])*t],e=[c[0]+d[0]/l*.03,c[1]+d[1]/l*.03,c[2]+d[2]/l*.03];seg(M.ssd,c,e,r*1.1)}}}
   if(i>0)sph(mat,a[0],a[1],a[2],r*1.06)}};
 /* handwheel valve on a horizontal pipe along x at (x,y,z) */
 const valve=(x,y,z,r,mat)=>{sph(M.ss,x,y,z,r*1.55,.8);cyl(M.ss,x,y,z,r*1.7,.2,0,0,Math.PI/2,'c16');seg(M.ssd,[x,y,z],[x,y+r*3.2,z],.012);cyl(M.red||M.yel,x,y+r*3.3,z,r*1.9,.016,0,0,0,'c16')};
 /* ---- overhead racks: trapeze every 2.5 m hung from the deck (y 4.48), service pipes side by side ---- */
 const DECK=4.48,PIPES=[[M.ssd,.09,0],[M.zinc,.11,1],[M.blu,.04,0],[M.grn,.06,0],[M.ss,.075,0],[M.yel,.035,0],[M.wht,.05,0]];
 const rack=(x0,x1,zc,yb,list)=>{const sp=.235,W=list.length*sp,za=zc-W/2+sp/2;for(let x=x0+.6;x<x1;x+=2.5){box(M.gry,x,yb-.05,zc,.06,.06,W+.2);for(const s of[-1,1])seg(M.gry,[x,yb-.02,zc+s*(W/2+.05)],[x,DECK,zc+s*(W/2+.05)],.011)}
  list.forEach((pp,i)=>{const z=za+i*sp,y=yb+pp[1]+.02;run(pp[0],[[x0,y,z],[x1,y,z]],pp[1],pp[2])});
  /* equipment tag plates would add draw calls: none */};
 rack(-10,14,-3.3,3.25,PIPES);rack(-10,12,-.8,3.5,PIPES.slice(1));rack(-9.5,11,1.2,3.05,PIPES.slice(0,6));
 /* cable tray over the free strip z 1.9 and cable bundles */
 box(M.gry,.85,3.0,1.95,22.3,.05,.45);box(M.gry,.85,3.1,1.73,22.3,.12,.02);box(M.gry,.85,3.1,2.17,22.3,.12,.02);for(const dz of[-.12,0,.12])seg(M.blk,[-10.3,3.06,1.95+dz],[12,3.06,1.95+dz],.025);for(let x=-9.9;x<12;x+=2.5)for(const s of[-1,1])seg(M.gry,[x,3.0,1.95+s*.24],[x,DECK,1.95+s*.24],.01);
 /* ---- vessels ---- */
 const vessel=(x,z,r,h,k)=>{const ys=.62;let rj=r*1.13;
  let top=[x-.35,h+.5,z-.2];
  if(RXP){/* generated reactor (assets/props/reactor.glb, Scenario Opus 5.5 3D): static, merged, uniformly scaled; shell 0.756 m, jacket 0.795 m, jacket nozzles to 0.99 m, height 3.0 m */
   const sc=h/3.0,Y=Math.PI*(k.yaw||0),Rm=new T.Matrix4().compose(new T.Vector3(x,0,z),new T.Quaternion().setFromAxisAngle(_u,Y),new T.Vector3(sc,sc,sc));
   for(const q of RXP.parts)add(q.mat,q.geo,new T.Matrix4().multiplyMatrices(Rm,q.m),q.col);
   top=[x+RXP.top[0]*sc,RXP.top[1]*sc,z+RXP.top[2]*sc];rj=.99*sc}
  else{
  for(const [ax,az] of[[1,1],[-1,1],[1,-1],[-1,-1]]){const lx=x+ax*r*.78,lz=z+az*r*.78;box(M.ssd,lx,ys/2,lz,.09,ys,.09);box(M.gry,lx,.012,lz,.22,.024,.22)}
  lathe(M.ss,[[.001,ys],[r*.45,ys+.02],[r*.85,ys+.14],[r,ys+.4],[r,h-.4],[r*.86,h-.17],[r*.45,h-.04],[.001,h]],36,x,0,z);
  lathe(M.zinc,[[r,ys+.55],[rj,ys+.58],[rj,h-.62],[r,h-.6]],36,x,0,z);
  for(const yy of[ys+.9,(ys+h)/2,h-.9])cyl(M.ssd,x,yy,z,rj+.012,.035,0,0,0,'c24');
  /* agitator drive + gearbox + seal, manway, sight glass, gauge, nozzles */
  box(M.gry,x,h+.2,z,.34,.26,.34);cyl(M.drv,x+.02,h+.52,z,.14,.5,0,0,0,'c16');cyl(M.ssd,x,h+.06,z,.2,.12,0,0,0,'c16');cyl(M.ss,x+.45,h-.06,z+.2,.17,.1,0,0,0,'c16');
  for(let i=0;i<8;i++){const a=i*Math.PI/4;cyl(M.ssd,x+.45+Math.cos(a)*.14,h-.005,z+.2+Math.sin(a)*.14,.016,.03,0,0,0)}
  cyl(M.blk,x-.35,h-.12,z+r*.55,.075,.04,Math.PI/2*0,0,0,'c16');seg(M.ssd,[x+rj-.02,ys+.9,z+.05],[x+rj-.02,h-.9,z+.05],.02);box(M.ss,x+rj+.05,(ys+h)/2,z+.05,.08,h-ys-1.6,.04);
  cyl(M.ssd,x-rj,h*.62,z,.02,.2,0,0,Math.PI/2);cyl(M.ss,x-rj-.1,h*.62,z,.055,.03,0,0,Math.PI/2,'c16');
  /* nozzle stubs: top (to rack), jacket in/out */
  seg(M.ss,[x-.35,h-.1,z-.2],[x-.35,h+.5,z-.2],.055);flange([x-.35,h+.5,z-.2],[0,1,0],.055,M.ssd);
  for(const dz of[-.3,.3]){seg(M.ssd,[x+rj,ys+.9+(dz>0?0:1.1),z+dz],[x+rj+.18,ys+.9+(dz>0?0:1.1),z+dz],.035);flange([x+rj+.18,ys+.9+(dz>0?0:1.1),z+dz],[1,0,0],.035,M.ssd)}
  }
  /* riser to the rack A (z -3.3, y 3.35) with a valve, then the cross spool */
  const ry=3.3,rz=-3.3;run(M.ss,[top,[top[0],ry,top[2]],[top[0],ry,rz]],.055,0);valve(top[0],Math.min(ry-.5,top[1]+.6),top[2],.055);
  /* platform beside the vessel (east side), caged ladder on its outer edge, railing */
  if(k.plat){const pz=z,px=x+rj+.7,hp=k.hp||1.9,w=1.2,d=1.4;box(M.gry,px,hp,pz,w,.045,d);for(const s of[[-1,-1],[1,-1],[-1,1],[1,1]])box(M.gry,px+s[0]*(w/2-.05),hp/2,pz+s[1]*(d/2-.05),.07,hp,.07);box(M.gry,px,hp*.5,pz,w,.05,.05);
   for(const [a,b] of[[[px-w/2,pz-d/2],[px+w/2,pz-d/2]],[[px+w/2,pz-d/2],[px+w/2,pz+d/2]],[[px+w/2,pz+d/2],[px-w/2,pz+d/2]]]){seg(M.yel,[a[0],hp+1.05,a[1]],[b[0],hp+1.05,b[1]],.018);seg(M.yel,[a[0],hp+.55,a[1]],[b[0],hp+.55,b[1]],.014);seg(M.yel,[a[0],hp+.03,a[1]],[b[0],hp+.03,b[1]],.02)}
   for(const [a,b] of[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2],[w/2,0]])seg(M.yel,[px+a,hp,pz+b],[px+a,hp+1.05,pz+b],.017);
   const lx=px+w/2+.04,lz=pz+d/2-.35;for(const s of[-1,1])box(M.ssd,lx,(hp+1.0)/2,lz+s*.2,.035,hp+1.0,.035);for(let y=.3;y<hp+.9;y+=.3)seg(M.ss,[lx,y,lz-.2],[lx,y,lz+.2],.011);
   for(const yy of[2.4,3.0]){if(yy<hp+1.0)continue}
   for(const yy of[hp+.35,hp+.75]){cyl(M.ssd,lx+.16,yy,lz,.3,.012,Math.PI/2,0,0,'c16')}
   out.colliders.push([x-rj-.12,z-rj-.12,px+w/2+.3,z+rj+.12])}
  else out.colliders.push([x-rj-.15,z-rj-.15,x+rj+.15,z+rj+.15]);
  out.bounds.push([x-rj,z-rj,x+rj,z+rj,0,h+1.1])};
 vessel(-8.2,-1.9,.62,2.5,{plat:1,hp:1.8});vessel(-3.2,-2.4,.8,3.0,{plat:1,hp:2.1});vessel(2.8,-2.3,.7,2.7,{plat:1,hp:1.9});vessel(-13.0,-3.2,.55,2.2,{});
 /* ---- pump skids on plinths (free strip between vessels and the aisle) ---- */
 const pump=(x,z,ry)=>{const c=Math.cos(ry||0),s=Math.sin(ry||0),P=(a,b)=>[x+a*c+b*s,z-a*s+b*c];box(M.con,x,.06,z,1.5,.12,.8,ry);box(M.gry,x,.15,z,1.3,.06,.6,ry);
  let p=P(.35,0);lathe(M.ssd,[[.001,-.17],[.14,-.16],[.2,-.06],[.21,.06],[.13,.17],[.001,.18]],20,p[0],.35,p[1]);cyl(M.ssd,p[0],.35,p[1],.06,.7,0,0,Math.PI/2,'c16');
  p=P(-.28,0);cyl(M.drv,p[0],.38,p[1],.15,.5,0,(ry||0)+Math.PI/2,Math.PI/2,'c16');box(M.yel,P(.05,0)[0],.37,P(.05,0)[1],.22,.12,.18,ry);box(M.ssd,P(-.28,0)[0],.17,P(-.28,0)[1],.4,.1,.3,ry);
  const a=P(.55,0);seg(M.ss,[a[0],.35,a[1]],[a[0],.8,a[1]],.045);flange([a[0],.8,a[1]],[0,1,0],.045,M.ssd);out.colliders.push([x-.85,z-.5,x+.85,z+.5]);out.bounds.push([x-.85,z-.5,x+.85,z+.5,0,.9])};
 pump(-4.9,-0.7,0);pump(-0.7,-0.7,0);pump(5.3,-0.7,0);
 /* ---- low pipe bank along the back wall (z -4.0), four levels, posts every 3.5 m, valves ---- */
 const LV=[[.45,M.ss,.05,0,.8],[1.05,M.zinc,.08,1,3.4],[1.65,M.blu,.045,0,6.2],[2.25,M.grn,.05,0,2.1]],BX0=-7.2,BX1=13.8,BZ=-4.0;
 for(let x=BX0+.4;x<BX1;x+=3.5){box(M.gry,x,1.35,BZ-.22,.1,2.7,.1);for(const l of LV)box(M.gry,x,l[0]-.07,BZ-.1,.1,.04,.5)}
 for(const l of LV){run(l[1],[[BX0,l[0],BZ],[BX1,l[0],BZ]],l[2],l[3]);for(let x=BX0+l[4];x<BX1-.5;x+=7)valve(x,l[0],BZ,l[2]);}
 out.colliders.push([BX0,-4.4,BX1,-3.85]);out.bounds.push([BX0,-4.4,BX1,-3.7,0,2.8]);
 /* ---- high-bay LED fittings over the vessel row: dark housing, emissive panel, two hanger rods ---- */
 for(const [x,z] of[[-8.2,-2.6],[-3.2,-3.3],[2.8,-3.1],[-5.7,-0.4],[-0.2,-0.4],[5.3,-0.4]]){box(M.blk,x,4.12,z,1.2,.08,.22);box(M.led,x,4.075,z,1.12,.012,.16);for(const s of[-1,1])seg(M.gry,[x+s*.5,4.16,z],[x+s*.5,DECK,z],.008)}
 /* ---- build merged meshes ---- */
 let calls=0,tris=0;for(const e of L.values()){let n=0;for(const g of e.l)n+=g.attributes.position.count;const P=new Float32Array(n*3),N=new Float32Array(n*3),UV=new Float32Array(n*2),CO=e.mat.vertexColors?new Float32Array(n*3):null;let o=0;
  for(const g of e.l){P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);if(g.attributes.uv)UV.set(g.attributes.uv.array,o*2);if(CO&&g.attributes.color)CO.set(g.attributes.color.array,o*3);o+=g.attributes.position.count;g.dispose()}
  const G=new T.BufferGeometry();G.setAttribute('position',new T.BufferAttribute(P,3));G.setAttribute('normal',new T.BufferAttribute(N,3));G.setAttribute('uv',new T.BufferAttribute(UV,2));if(CO)G.setAttribute('color',new T.BufferAttribute(CO,3));G.computeBoundingBox();G.computeBoundingSphere();
  out.meshes.push({cell:e.c,mat:e.mat,geometry:G,name:'hmx:'+e.c+':'+(e.mat.name||e.mat.uuid.slice(0,4))});calls++;tris+=n/3}
 out.stats={calls,tris:Math.round(tris),vessels:4,pumps:3,glbVessels:!!RXP};return out}
/* generated reactor (assets/props/reactor.glb): static parts as {geo,mat,m,col}; brushed stainless keeps its GLB material (map + ORM), every painted/glass/dial part goes to one
   vertex-colour material so a vessel costs 2 draw calls per cell. The internal agitator shaft is dropped (hidden by the shell). Pure: takes the parsed glTF scene. */
function hmxReactorParts(T,root,M){root.updateMatrixWorld(true);const parts=[];let top=null;
 root.traverse(n=>{if(!n.isMesh||!n.geometry)return;const nm=(n.parent&&n.parent!==root&&n.parent.name)||n.name;if(/^agitator_shaft/.test(nm))return;const mat=n.material,ss=/Stainless/i.test(mat.name||'');
  if(!n.geometry.boundingBox)n.geometry.computeBoundingBox();
  if(/^nozzle_top_1/.test(nm)&&!top){const b=n.geometry.boundingBox,c=new T.Vector3((b.min.x+b.max.x)/2,b.max.y,(b.min.z+b.max.z)/2).applyMatrix4(n.matrixWorld);top=[c.x,c.y,c.z]}
  if(ss){mat.envMapIntensity=1;parts.push({geo:n.geometry,mat,m:n.matrixWorld.clone(),col:null})}else parts.push({geo:n.geometry,mat:M.acc,m:n.matrixWorld.clone(),col:[mat.color.r,mat.color.g,mat.color.b]})});
 return {parts,top:top||[-.52,2.19,-.2]}}
function hmxInit(){let q;try{q=new URLSearchParams(location.search)}catch(e){q=new URLSearchParams('')}if(q.get('hallmx')==='0'||typeof scene==='undefined'||typeof THREE==='undefined')return;
 try{const M=hmxMats(THREE),r=hmxGenerate(THREE,M),G=new THREE.Group();G.name='hall-machinery';G.userData.hmx=1;
  const fill=(g,res)=>{for(const m of res.meshes){const me=new THREE.Mesh(m.geometry,m.mat);me.name=m.name;me.castShadow=false;me.receiveShadow=true;g.add(me)}};
  fill(G,r);scene.add(G);
  if(typeof artBlock==='function')for(const c of r.colliders)artBlock(0,c[0],c[1],c[2],c[3]);
  HMX.on=true;HMX.stats=r.stats;HMX.group=G;HMX.bounds=r.bounds;
  /* generated reactor asset: when it has parsed, rebuild the group with the GLB vessels (procedural vessels stay if it is absent or fails) */
  if(typeof artGlb==='function'&&typeof ASSET!=='undefined'&&ASSET.prop_reactor&&q.get('hallrx')!=='0')artGlb('prop_reactor',(src)=>{try{const rx=hmxReactorParts(THREE,src,M),r2=hmxGenerate(THREE,M,{reactor:rx});
   for(const c of G.children.slice()){G.remove(c);c.geometry.dispose()}fill(G,r2);HMX.stats=r2.stats;HMX.bounds=r2.bounds}catch(e){HMX.err=String(e&&e.stack||e).slice(0,300)}})}
 catch(e){HMX.err=String(e&&e.stack||e).slice(0,400);console.warn('art-hall-machinery',e)}}
{const wi=worldInit;worldInit=function(){wi();hmxInit()}}
window.HMXDBG=HMX;

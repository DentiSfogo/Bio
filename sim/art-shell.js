/* ================= ART (2/3): shell, lights, floors, zones, rack, HVAC =================
   See art.js for the principles. Shell = first person only (W3.props.fpOnly). */
function artShell(){const G=new THREE.Group();G.name='art-shell';(W3.props.fpOnly||scene).add(G);ART.shell=G;const M=ART.M;
 const X0=-18,X1=17.75,ZB=14.72,ZF=4.78;
 /* wall: off-white insulated sandwich panels, 1.20 m modules with a fine vertical joint (Swiss GMP, docs/ART_DIRECTION.md);
    the panel width is kept in world metres by scaling each wall's u coordinate (pl below) */
 const wallT=()=>artCv(256,64,(x,w,h)=>{x.fillStyle='#e9ecec';x.fillRect(0,0,w,h);x.fillStyle='#b4bbbf';x.fillRect(0,0,2,h);x.fillStyle='#f7f8f8';x.fillRect(2,0,1,h);x.fillStyle='rgba(0,0,0,.025)';x.fillRect(w-3,0,3,h)});
 M.wallH=artStd(0xffffff,{map:wallT(),roughness:.6,envMapIntensity:.4});
 const ceilT=artCv(128,128,(x,w,h)=>{x.fillStyle='#e6e8e8';x.fillRect(0,0,w,h);x.fillStyle='rgba(0,0,0,.04)';for(let i=0;i<260;i++)x.fillRect(Math.random()*w,Math.random()*h,2,2);x.strokeStyle='#aeb4b8';x.lineWidth=3;x.strokeRect(0,0,w,h)});
 M.ceil=artStd(0xffffff,{map:ceilT,roughness:.9,envMapIntensity:.2,side:THREE.DoubleSide});
 /* glazing: clear glass when the site outside is real geometry (sim/campus-world.js), else a translucent daylight panel
    (polycarbonate): bright and soft. One material and ONE merged mesh for every pane of the building (BW, built at the end), so
    the glazing is a single draw call whichever look it has; artShellGlass switches the look, never the shader program. */
 const winT=artCv(16,128,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#f3f7fa');g.addColorStop(1,'#d3e0ea');x.fillStyle=g;x.fillRect(0,0,w,h)});
 M.win=new THREE.MeshBasicMaterial({map:winT,toneMapped:false,fog:false});M.frame=artStd(0x3b454c,{roughness:.5,metalness:.6});
 const BW=artBatch(),gl=(w,h,x,y,z,ry)=>BW.add(gPl(),M.win,artMat4(x,y,z,0,ry,0,w,h,1));
 const gW=w=>{const k=Math.max(1,Math.round(w/1.2*100)/100);return ag('wallH'+k,()=>{const g=new THREE.PlaneGeometry(1,1),u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setX(i,u.getX(i)*k);return g})};
 const pl=(mat,w,h,x,y,z,ry,rx,cast)=>{const m=new THREE.Mesh(mat===M.wallH?gW(w):gPl(),mat);m.scale.set(w,h,1);m.position.set(x,y,z);m.rotation.set(rx||0,ry||0,0);m.castShadow=cast!==false;m.receiveShadow=true;G.add(m);return m};
 const cy=4.5,hole=[-16.5,-14.3,4.7,6.6];
 const ceil=(x0,z0,x1,z1)=>{const m=pl(M.ceil,x1-x0,z1-z0,(x0+x1)/2,cy-.02,(z0+z1)/2,0,Math.PI/2);m.material=M.ceil.clone();m.material.map=ceilT.clone();m.material.map.needsUpdate=true;m.material.map.repeat.set((x1-x0)/1.2,(z1-z0)/1.2)};
 ceil(X0,4.6,hole[0],ZB);ceil(hole[1],4.6,X1,ZB);ceil(hole[0],hole[3],hole[1],ZB);
 const wp=(x0,x1,y0,y1,z,mat)=>pl(mat,x1-x0,y1-y0,(x0+x1)/2,(y0+y1)/2,z,Math.PI);
 /* hall front wall: base and head bands, ribbon windows between piers */
 wp(X0,X1,0,1.5,ZB,M.wallH);wp(X0,X1,3.6,4.5,ZB,M.wallH);
 const fb=new THREE.Group();G.add(fb);const B0=artBatch();
 for(let x=X0+.1;x<X1-1;x+=3.5){wp(x,x+.4,1.5,3.6,ZB,M.wallH);wp(x+3.1,x+3.5,1.5,3.6,ZB,M.wallH);gl(2.7,2.1,x+1.75,2.55,ZB-.02,Math.PI);B0.box(M.frame,x+1.75,3.6,ZB-.05,2.8,.07,.1);B0.box(M.frame,x+1.75,1.5,ZB-.05,2.8,.07,.1);B0.box(M.frame,x+1.75,2.55,ZB-.05,.06,2.1,.1)}
 /* side walls of the hall */
 pl(M.wallH,ZB-4.6,4.5,X0-.06,2.25,(ZB+4.6)/2,Math.PI/2);pl(M.wallH,ZB-4.6,4.5,X1,2.25,(ZB+4.6)/2,-Math.PI/2);
 /* facade of the plant floors */
 for(let f=1;f<4;f++){const y0=FLY[f]-.3,y1=f<3?FLY[f+1]-.3:FLY[3]+4.3;
  for(const [xa,xb] of[[X0,hole[0]],[hole[1],X1]]){wp(xa,xb,y0,y0+1.3,ZF,M.wallH);wp(xa,xb,y0+3.2,y1,ZF,M.wallH);gl(xb-xa,1.9,(xa+xb)/2,y0+2.25,ZF-.02,Math.PI);
   B0.box(M.frame,(xa+xb)/2,y0+1.3,ZF-.05,xb-xa,.07,.1);B0.box(M.frame,(xa+xb)/2,y0+3.2,ZF-.05,xb-xa,.07,.1);for(let x=Math.ceil(xa/3.5)*3.5;x<=xb;x+=3.5)B0.box(M.frame,x,y0+2.25,ZF-.05,.1,1.9,.12)}}
 /* east gable of the plant: one glazed bay per floor, z -3.7 .. 3.7 with mullions at 0 and +-1.85: the same openings as the
    exterior facade (tools/world/campus_gen.py; campus.json openings hall-east, east-1..3). The ground floor used to be open to
    the yard; it now has a 0.9 m sill wall and glazing up to 4.2 m. Render only: the navigation boundary (x 17.6) does not move. */
 {const xe=X1+.02,za=-5.2,E0=-3.7,E1=3.7,ew=(z0,z1,y0,y1)=>{if(y1-y0>.01)pl(M.wallH,z1-z0,y1-y0,xe,(y0+y1)/2,(z0+z1)/2,-Math.PI/2)};
  const bay=(yb,yt,y0,y1)=>{ew(za,ZF,yb,y0);ew(za,ZF,y1,yt);ew(za,E0,y0,y1);ew(E1,ZF,y0,y1);gl(E1-E0,y1-y0,xe-.02,(y0+y1)/2,0,-Math.PI/2);
   for(const y of[y0,y1])B0.box(M.frame,xe-.05,y,0,.1,.07,E1-E0+.1);for(const z of[E0,-1.85,0,1.85,E1])B0.box(M.frame,xe-.05,(y0+y1)/2,z,.1,y1-y0,.08)};
  bay(0,FLY[1]-.3,.9,FLY[1]-.3);for(let f=1;f<4;f++){const y0=FLY[f]-.3;bay(y0,f<3?FLY[f+1]-.3:18.3,y0+1.3,y0+3.2)}}
 const roof=pl(M.ceil,X1-X0,ZF+5.2,(X0+X1)/2,FLY[3]+4.35,(ZF-5.2)/2,0,Math.PI/2);roof.material=M.ceil.clone();roof.material.map=ceilT.clone();roof.material.map.needsUpdate=true;roof.material.map.repeat.set((X1-X0)/1.2,(ZF+5.2)/1.2);
 /* ceiling light fixtures (batched emissive panels) */
 /* flush 0.6 x 0.6 m LED panels in a thin white-aluminium frame (key art wb1/garderobe), two per bay along the walkway */
 {const lf=artStd(0xe4e7e8,{roughness:.35,metalness:.6});for(const z of[6.0,10.8])for(let x=-15.5;x<17;x+=4.2)if(!(x>-17&&x<-13.8&&z<7))for(const dx of[-.45,.45]){B0.box(lf,x+dx,4.462,z,.66,.025,.66);B0.box(M.lamp,x+dx,4.452,z,.6,.02,.6)}}
 for(let x=-16;x<17;x+=4.2)for(const z of[-2.6,2.2])B0.box(M.lampC,x,FLY[3]+4.3,z,1.2,.05,.3);
 B0.build(G,{shadow:false});
 BW.build(G,{shadow:false});{const g=G.children[G.children.length-1];g.name='art-shell-glass';g.renderOrder=-10;g.receiveShadow=false;ART.glassMesh=g}
 artShellGlass(typeof campusWanted==='function'&&campusWanted())}
/* glazing look: clear glass over the real site (on=true), or the translucent daylight panel when there is nothing to show outside.
   The same material and shader program either way: only opacity, the transparent flag and depth writing change. */
function artShellGlass(on){const m=ART.M.win;if(!m)return;on=!!on;m.transparent=on;m.opacity=on?.14:1;m.depthWrite=!on;m.needsUpdate=true;ART.glass=on}

/* two movable point lights; colour temperature and strength follow the area the player is in */
/* one neutral LED white (~4300 K) everywhere: no warm/blue mood per room (docs/ART_DIRECTION.md); only the strength and reach differ */
const ART_AREA={prod:[0xfff3e6,1,15],corr:[0xfff3e6,.9,12],mag:[0xfff3e6,.95,14],lab:[0xfff3e6,1.1,7.5],sala:[0xfff3e6,.95,7.5],spog:[0xfff3e6,1,6.5]};
function artLights(){const mk=()=>{const l=new THREE.PointLight(0xffffff,0,12,1.7);l.castShadow=false;scene.add(l);return l};ART.lights={A:mk(),B:mk(),a:0,b:0,col:new THREE.Color(0xfff3e6)}}
function artTick(dt){const L=ART.lights;if(!L||!L.A)return;const fp=VIEW==='fp'&&!PL.sg,rm=roomOf(PL),pr=PL.fl>0||rm==='prod',k=Math.min(1,dt*3);
 /* exposure and sky light follow the view: with the shell closed the first-person interior needs a little more of both than the open orbit view */
 if(!ART.base){let hl=null;scene.traverse(o=>{if(o.isHemisphereLight)hl=o});ART.base={exp:R3D.toneMappingExposure,hl,hi:hl?hl.intensity:0}}
 {const B=ART.base,t=fp?1:0;ART.t=(ART.t||0)+(t-(ART.t||0))*k;R3D.toneMappingExposure=B.exp*(1+(ART.kExp-1)*ART.t);if(B.hl)B.hl.intensity=B.hi*(1+(ART.kHemi-1)*ART.t)}
 L.a+=((fp&&pr?1:0)-L.a)*k;L.b+=((fp&&!pr?1:0)-L.b)*k;
 L.A.position.set(clamp(PL.x,-14,14),FLY[PL.fl]+3.2,PL.fl===0?1.4:.2);L.A.color.setHex(0xfff3e6);L.A.distance=15;L.A.intensity=ART.ia*L.a;
 const ar=ART_AREA[rm]||ART_AREA.corr,T={lab:[.3,2.7,9.9],sala:[7.7,2.7,10],spog:[15.2,2.7,10.3],mag:[clamp(PL.x,-15,-3),3.6,10.6],corr:[clamp(PL.x,-15,15),3.7,6.2]}[rm]||[PL.x,3.6,8];
 L.B.position.lerp(_aV.set(T[0],T[1],T[2]),Math.min(1,dt*4));L.col.lerp(ART.col(ar[0]),Math.min(1,dt*3));L.B.color.copy(L.col);L.B.distance=ar[2];L.B.intensity=ar[1]*ART.ib*L.b}

/* ---------- floors: area-specific finishes, safety markings; wall bands ---------- */
function artFloors(){const M=ART.M,G=new THREE.Group();G.name='art-floor';scene.add(G);const B=artBatch();
 /* hall apron and corridor: the same light grey self-levelling epoxy as the plant floor (RAL 7035 family), satin, faint mottle;
    deterministic noise (no Math.random) */
 let sd=19;const rnd=()=>(sd=sd*16807%2147483647)/2147483647;
 const flake=artCv(256,256,(x,w,h)=>{x.fillStyle='#c3c7c5';x.fillRect(0,0,w,h);for(let i=0;i<60;i++){const px=rnd()*w,py=rnd()*h,r=20+rnd()*60,g=x.createRadialGradient(px,py,0,px,py,r),d=rnd()<.5;g.addColorStop(0,d?'rgba(60,64,66,.035)':'rgba(255,255,255,.035)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(px-r,py-r,2*r,2*r)}
  for(let i=0;i<5200;i++){x.fillStyle=rnd()<.5?'rgba(255,255,255,.05)':'rgba(40,44,46,.05)';x.fillRect(rnd()*w,rnd()*h,1,1)}},[14,4]);
 M.epoxy=artStd(0xffffff,{map:flake,roughness:.4,metalness:0,envMapIntensity:.75});if(ART.has('conc_n')){M.epoxy.normalMap=artTex('conc_n',14,4);M.epoxy.normalScale.set(.06,.06)}
 /* find the hall apron plane (35 x 9.6) created in buildEnv and retexture it */
 scene.traverse(o=>{if(o.isMesh&&o.geometry&&o.geometry.type==='PlaneGeometry'&&o.geometry.parameters.width===35&&o.geometry.parameters.height===9.6){o.material=M.epoxy;o.receiveShadow=true}});
 const pl=(mat,w,h,x,y,z,tilt=true)=>{const m=new THREE.Mesh(gPl(),mat);m.scale.set(w,h,1);m.position.set(x,y,z);m.rotation.x=-Math.PI/2;m.receiveShadow=true;G.add(m);return m};
 /* warehouse zone: darker graphite epoxy with orange edge marking, so storage reads differently from corridors */
 M.ware=artStd(0x5b646b,{roughness:.32,envMapIntensity:1,metalness:0});pl(M.ware,15.4,6.7,-10.3,.0062,11.0);
 /* corridor: no separate overlay plane any more (it z-fought the apron and the plant floor edge); one continuous epoxy floor */
 M.corrF=M.epoxy;
 /* lab: white hygienic tile; changing room: grey tile; control room: dark blue-grey antistatic */
 M.tileL=artPbr('tile',4,3.4,{roughness:1,envMapIntensity:.9,ns:.4});M.tileL.color.setHex(0xf4f6f7);const tL=M.tileL;
 pl(tL,5,4.6,.3,.0135,9.9);
 M.tileS=artPbr('tile',3.5,3.5,{roughness:1,envMapIntensity:.8,ns:.4});M.tileS.color.setHex(0xb9c3c9);pl(M.tileS,4.1,4.3,15.2,.0615,10.3);
 M.ctrl=artStd(0x3d4c59,{roughness:.55,envMapIntensity:.6});pl(M.ctrl,7,4.6,7.7,.0135,9.9);
 /* floor markings (safety yellow only, ART_DIRECTION): the two edges of the 2.4 m pedestrian walkway in front of the plant and the
    dashed forklift lane by the warehouse. The former green arrows and the second, 0.8 m-wide line pair were decoration. */
 M.mkY=artStd(0xe0b000,{roughness:.5,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});M.mkG=M.mkY;M.mkW=artStd(0xe9ecee,{roughness:.45});
 for(const z of[5.0,7.4])pl(M.mkY,34,.08,-.5,.0075,z);
 for(let x=-17.5;x<17;x+=1.4)pl(M.mkY,.7,.12,x,.0078,13.9);
 /* wear: scuffs, tyre/trolley tracks and faint stains, one soft transparent layer over the hall and the plant floor */
 const wearT=artCv(1024,512,(x,w,h)=>{x.clearRect(0,0,w,h);for(let i=0;i<520;i++){const px=Math.random()*w,py=Math.random()*h,l=8+Math.random()*70,a=Math.random()*Math.PI;x.strokeStyle=`rgba(22,24,26,${.04+Math.random()*.08})`;x.lineWidth=.6+Math.random()*1.8;x.beginPath();x.moveTo(px,py);x.lineTo(px+Math.cos(a)*l,py+Math.sin(a)*l);x.stroke()}
  for(let i=0;i<46;i++){const px=Math.random()*w,py=Math.random()*h,r=8+Math.random()*30,g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,'rgba(22,24,26,.11)');g.addColorStop(1,'rgba(22,24,26,0)');x.fillStyle=g;x.fillRect(px-r,py-r,2*r,2*r)}
  for(const yy of[h*.52,h*.57]){x.strokeStyle='rgba(18,20,22,.13)';x.lineWidth=3;x.beginPath();x.moveTo(0,yy);x.lineTo(w,yy+6);x.stroke()}});
 M.wear=new THREE.MeshBasicMaterial({map:wearT,transparent:true,opacity:.55,depthWrite:false,fog:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 pl(M.wear,35,9.6,-.5,.0066,9.6);pl(M.wear,35,9.2,-.5,.0066,0);
 /* wall base: light grey coved skirting along the hall walls (hygienic floor-wall junction, not a dark band) */
 const strip=artStd(0xc6cbcd,{roughness:.5});B.box(strip,-.5,.08,14.68,35.5,.16,.08);B.box(strip,-17.98,.08,9.65,.08,.16,10);B.box(strip,17.7,.08,9.65,.08,.16,10);
 /* sprinkler pipe and heads along the hall ceiling (red), cable tray */
 const sp=artStd(0xb3261e,{roughness:.45,metalness:.4});B.box(sp,-.5,4.2,4.9,35,.07,.07);for(let x=-16;x<17;x+=4){B.cyl(sp,x,4.1,4.9,.02,.2);B.cyl(M.ss,x,4.0,4.9,.045,.03)}
 /* hall main duct (round, galvanised) with joint rings and hangers, branch drops above lab and control room */
 for(const [x0,x1,z,y,r] of[[-17,16.5,8.9,4.0,.34]]){B.cyl(M.zinc,(x0+x1)/2,y,z,r,x1-x0,0,0,Math.PI/2,24);for(let x=x0+1;x<x1;x+=2.4){B.cyl(M.ssd,x,y,z,r*1.04,.05,0,0,Math.PI/2,24);B.box(M.gry,x,y+r+.1,z,.03,(4.5-y-r),.03)}}
 for(const bx of[.3,7.7]){B.cyl(M.zinc,bx,3.55,9.9,.28,.9,0,0,0,20);B.box(M.zinc,bx,3.1,9.9,.7,.05,.7);B.box(M.wht,bx,3.07,9.9,.6,.02,.6)}
 B.build(G)}

/* ---------- rack, cable trays, HVAC on every plant floor ---------- */
function artRack(){const M=ART.M,G=new THREE.Group();G.name='art-rack';scene.add(G);const B=artBatch(),X0=-18,X1=17,Z0=-4.6,XL=X1-X0;
 for(let f=0;f<4;f++){const y=FLY[f];
  /* ladder-type cable tray at ceiling height with cables */
  const ty=y+4.05,tz=-3.05;B.box(M.zinc,(X0+X1)/2,ty,tz-.22,XL,.06,.025);B.box(M.zinc,(X0+X1)/2,ty,tz+.22,XL,.06,.025);
  for(let x=X0+.5;x<X1;x+=.5)B.box(M.zinc,x,ty-.01,tz,.025,.02,.44);
  for(let k=0;k<4;k++)B.cyl(k%2?M.blk:M.rub,(X0+X1)/2,ty+.03,tz-.15+k*.1,.022,XL,0,0,Math.PI/2,6);
  for(let x=X0+1;x<X1;x+=3.5){B.box(M.gry,x,ty+.2,tz-.22,.03,.4,.03);B.box(M.gry,x,ty+.2,tz+.22,.03,.4,.03)}
  /* HVAC duct flanges / joints, hangers and duct-mounted louvres */
  const dy=y+3.93;for(let x=X0+.4;x<X1;x+=2.5){B.box(M.zinc,x,dy,-4.0,.05,.36,.52);B.box(M.gry,x+.2,dy+.45,-4.0,.03,.55,.03)}
  /* rack: pipe supports every 3 m already exist; add clamps and insulation joints on the metallic line */
  for(let x=X0+2;x<X1;x+=3){const zz=Z0+.25;B.cyl(M.ssd,x,y+3.5,zz,.095,.05,0,0,Math.PI/2,16);B.cyl(M.ssd,x+.04,y+3.5,zz,.095,.05,0,0,Math.PI/2,16)}
  /* handrail: stainless post caps along the front edge */
  if(f>0)for(let x=X0;x<=X1+.01;x+=1.75)B.sph(M.ss,x,y+1.12,4.6,.032)}
 B.build(G)}

/* ================= ART (3/3): pipe hardware, instruments, reactor detail, signage, GLB props, entry point =================
   See art.js for the principles. All geometry is merged per material (artBatch). */
const ART_PIPEMAT=new Set([0xc5ccd2,0xcfd6dc,0xc9d0d6,0x8d969c]);
/* flanges (with gasket), pipe shoes / hangers on every tube segment of the process pipes, cooling lines and rack feeds */
function artPipes(){const G=new THREE.Group();G.name='art-pipes';scene.add(G);const B=artBatch(),M=ART.M;scene.updateMatrixWorld(true);let nf=0;
 const a=new THREE.Vector3(),b=new THREE.Vector3(),d=new THREE.Vector3(),p=new THREE.Vector3(),q=new THREE.Vector3();
 scene.traverse(o=>{if(!o.isMesh||o.userData.art||!o.geometry||o.geometry.type!=='TubeGeometry')return;const P=o.geometry.parameters,r=P.radius,path=P.path;if(!path||!path.curves||r<.028||r>.12)return;
  const col=o.material&&o.material.color?o.material.color.getHex():0;const fm=ART_PIPEMAT.has(col)?M.ss:col===0xb03a2e||col===0xd0782a?M.ssd:M.zinc;
  for(const c of path.curves){a.copy(c.v1).applyMatrix4(o.matrixWorld);b.copy(c.v2).applyMatrix4(o.matrixWorld);const L=a.distanceTo(b);if(L<.9)continue;d.subVectors(b,a).divideScalar(L);
   for(let t=.55;t<L-.4;t+=2.4){p.copy(a).addScaledVector(d,t);const R=r*1.9;
    q.copy(p).addScaledVector(d,-.026);b.copy(q);const e=new THREE.Vector3().copy(p).addScaledVector(d,-.012);B.seg(fm,q,e,R,16);
    const f=new THREE.Vector3().copy(p).addScaledVector(d,.012),g=new THREE.Vector3().copy(p).addScaledVector(d,.026);B.seg(fm,f,g,R,16);B.seg(M.blk,e,f,R*.93,16);nf++;
    /* bolt ring: eight small heads around the flange */
    for(let k=0;k<8;k++){const an=k/8*Math.PI*2;const u=new THREE.Vector3(1,0,0).cross(d);if(u.lengthSq()<.01)u.set(0,0,1).cross(d);u.normalize();const w=new THREE.Vector3().crossVectors(d,u);const off=u.clone().multiplyScalar(Math.cos(an)*R*.8).addScaledVector(w,Math.sin(an)*R*.8);const c0=p.clone().add(off);B.seg(M.ssd,c0.clone().addScaledVector(d,-.03),c0.clone().addScaledVector(d,.03),r*.13,5)}}
   /* shoes and hangers on horizontal runs: post to the floor below (low lines) or rod to the slab above (rack lines) */
   if(Math.abs(d.y)<.2&&L>2.2)for(let t=1.4;t<L-.5;t+=3.2){p.copy(a).addScaledVector(d,t);let fy=0;for(const y of FLY)if(y<=p.y+.05)fy=y;const up=fy+4.18,hh=p.y-fy;
    B.seg(M.gry,q.set(p.x,p.y-r*1.05,p.z),b.set(p.x,p.y-r*1.0,p.z),r*1.35,10);
    if(hh<2.9){B.seg(M.gry,q.set(p.x,fy+.02,p.z),b.set(p.x,p.y-r,p.z),.018,6);B.box(M.gry,p.x,fy+.02,p.z,.14,.02,.14)}
    else{B.seg(M.gry,q.set(p.x,p.y+r,p.z),b.set(p.x,up,p.z),.012,6);B.cyl(M.ssd,p.x,p.y,p.z,r*1.2,.05,0,0,Math.PI/2*(Math.abs(d.x)>.5?1:0),12)}}}});
 ART.stats.flanges=nf;B.build(G)}

/* ---------- instruments ---------- */
function artGauge(B,x,y,z,ry,r){r=r||.055;const M=ART.M,sx=Math.sin(ry),cx=Math.cos(ry);B.cyl(M.ss,x,y,z,r,.04,Math.PI/2,ry,0,22);B.cyl(M.ssd,x,y,z,r*1.08,.012,Math.PI/2,ry,0,22);
 B.add(gPl(),M.gauge,artMat4(x+sx*.026,y,z+cx*.026,0,ry,0,r*1.75,r*1.75,1));B.cyl(M.ss,x,y-r-.03,z,.011,.07)}
function artTransmitter(B,x,y,z,tag,ry){ry=ry||0;const M=ART.M;B.cyl(M.blu,x,y,z,.04,.11);B.sph(M.ss,x,y+.055,z,.041,.7);B.cyl(M.ss,x,y-.095,z,.013,.08);B.box(M.ss,x,y-.03,z,.05,.05,.05);B.cyl(M.ssd,x+Math.cos(ry)*.044,y,z-Math.sin(ry)*.044,.012,.04,0,0,Math.PI/2);
 B.add(artTagGeo(tag),M.tag,artMat4(x+Math.sin(ry)*.043,y-.015,z+Math.cos(ry)*.043,0,ry,0,.1,.025,1))}
function artInstruments(){const G=new THREE.Group();G.name='art-instr';scene.add(G);const B=artBatch(),M=ART.M;let ti=0;
 /* gauges and transmitters on the process lines (horizontal legs, operator side) */
 for(const k in FLOWS){const f=FLOWS[k];let done=0;for(let i=1;i<f.pts.length&&done<2;i++){const A=f.pts[i-1],C=f.pts[i],L=A.distanceTo(C);if(L<1.6||Math.abs(A.y-C.y)>.15)continue;const t=done?.3:.62,x=A.x+(C.x-A.x)*t,y=A.y,z=A.z+(C.z-A.z)*t;
   B.seg(M.ss,_aV.set(x,y,z),_aD.set(x,y+.14,z),.012,6);if(done)artTransmitter(B,x,y+.2,z,(ti++)%32,0);else{artGauge(B,x,y+.2,z,0,.055)}done++}}
 /* E-stop mushroom buttons on the local panels */
 for(const id of PANELS){const p=panPos(id),y=FLY[p.fl],x=p.x+.36,z=p.z;B.box(M.yel,x,y+1.12,z+.02,.11,.13,.08);B.cyl(M.red,x,y+1.12,z+.075,.034,.03,Math.PI/2);B.cyl(M.ssd,x,y+1.12,z+.062,.04,.008,Math.PI/2)}
 B.build(G)}

/* ---------- reactor detail: load cells, relief valve, instrument heads, davit, drive cowl, nameplate, dials ---------- */
function artReactors(){const G=new THREE.Group();G.name='art-reactors';scene.add(G);const Gd=new THREE.Group();Gd.name='art-drive-fallback';scene.add(Gd);ART.driveFb=Gd;const Bd=artBatch(),B=artBatch(),M=ART.M,P=Math.PI,b=FLY[2];
 for(const id of['HY1','R1','R2','R3']){const s=VIS[id];if(!s)continue;const R=s.R,k=R/.8,x=s.x,z=s.z,yt=s.yt,h=s.h,hy=r=>yt+h*Math.sqrt(Math.max(0,1-r*r/(R*R)));
  /* load cells under the four support lugs */
  for(let q=0;q<4;q++){const an=P/4+q*P/2,lx=x+Math.cos(an)*(R+.27),lz=z+Math.sin(an)*(R+.27);B.cyl(M.blu,lx,b+.1,lz,.12*k,.045,0,0,0,18);B.cyl(M.ss,lx,b+.1,lz,.045*k,.06,0,0,0,12);B.cyl(M.blk,lx+Math.cos(an)*.13*k,b+.1,lz+Math.sin(an)*.13*k,.012,.1,0,0,Math.PI/2)}
  /* pressure relief valve: red body, spring bonnet, outlet elbow */
  {const an=P*.45,r=.82*R,px=x+Math.cos(an)*r,pz=z+Math.sin(an)*r,py=hy(r);B.cyl(M.ss,px,py+.03,pz,.065,.06);B.cyl(M.red,px,py+.18,pz,.05,.2);B.cyl(M.red,px,py+.36,pz,.036,.18);B.sph(M.ss,px,py+.47,pz,.04);B.cyl(M.ss,px+.1,py+.14,pz,.03,.18,0,0,P/2);B.cyl(M.ss,px+.19,py+.05,pz,.032,.22);B.cyl(M.ssd,px+.19,py-.06,pz,.055,.02)
   B.add(artTagGeo(3),M.tag,artMat4(px,py+.2,pz+.052,0,0,0,.11,.03,1))}
  /* temperature and pressure transmitter heads on small nozzles */
  for(const [an,r,tg,ry] of[[P*1.0,.3*R,0,P],[P*.7,.2*R,1,0],[P*1.3,.7*R,23,P]]){const px=x+Math.cos(an)*r,pz=z+Math.sin(an)*r,py=hy(r);B.cyl(M.ss,px,py+.04,pz,.04,.08);B.cyl(M.ssd,px,py+.085,pz,.065,.022);artTransmitter(B,px,py+.22,pz,tg,ry)}
  /* davit on the manway: post and swing arm */
  {const an=P*1.12,r=.55*R,px=x+Math.cos(an)*r,pz=z+Math.sin(an)*r,py=hy(r);const ox=Math.cos(an)*.34*k,oz=Math.sin(an)*.34*k;B.cyl(M.ssd,px+ox,py+.2,pz+oz,.02,.5);B.seg(M.ssd,_aV.set(px+ox,py+.42,pz+oz),_aD.set(px,py+.42,pz),.017,8);B.sph(M.ss,px,py+.42,pz,.03);B.seg(M.ssd,_aV.set(px,py+.42,pz),_aD.set(px,py+.12,pz),.008,5)}
  /* drive: fan cowl, terminal box with conduit, nameplate on the gearbox, motor foot */
  {const dy=hy(0),gy=dy+.57+.4*k,my=dy+.74+.4*k,top=my+.46*k*1.28;Bd.cyl(M.blk,x,top+.02,z,.16*k,.05,0,0,0,24);Bd.cyl(M.drv,x,my+.46*k*.5,z,.172*k,.03,0,0,0,24);
   Bd.box(M.drv,x+.2*k,my+.3*k,z,.12,.11,.13);Bd.seg(M.blk,_aV.set(x+.26*k,my+.3*k,z),_aD.set(x+.32*k,gy-.1*k,z),.012,6);
   Bd.add(artTagGeo(20),M.tag,artMat4(x,gy,z+.2*k+.004,0,0,0,.11*k,.03*k,1));
   /* guard rings around the coupling lantern */
   for(const y of[dy+.45+.1*k,dy+.37+.4*k])Bd.cyl(M.yel,x,y,z,.205*k,.012,0,0,0,24)}
  }
 B.build(G);Bd.build(Gd)}

/* ---------- filters, centrifuge, nutsche, dryer, sieve: load cells, drip trays, hazard skirt, interlock and vibration sensors ---------- */
function artEquipExtra(){const G=new THREE.Group();G.name='art-equip';scene.add(G);const B=artBatch(),M=ART.M,P=Math.PI,b1=FLY[1];
 const haz=artCv(128,32,(x,w,h)=>{x.fillStyle='#e8b400';x.fillRect(0,0,w,h);x.fillStyle='#1b1b1b';for(let i=-32;i<w+32;i+=32){x.beginPath();x.moveTo(i,h);x.lineTo(i+16,h);x.lineTo(i+32,0);x.lineTo(i+16,0);x.fill()}},[6,1]);M.haz=artStd(0xffffff,{map:haz,roughness:.5});
 const cell=(x,y,z,r)=>{B.cyl(M.blu,x,y,z,r,.1,0,0,0,18);B.cyl(M.ss,x,y+.06,z,r*.45,.03,0,0,0,12);B.cyl(M.blk,x+r*1.05,y,z,.012,.1,0,0,P/2)};
 /* filters F0/F1: stainless drip tray with lip, differential pressure gauge on the lid line */
 for(const id of['F0','F1']){const v=E[id];if(!v)continue;B.box(M.ss,v.x,b1+.03,0,1.05,.05,1.05);for(const [dx,dz,w,d] of[[0,.5,1.05,.04],[0,-.5,1.05,.04],[.5,0,.04,1.05],[-.5,0,.04,1.05]])B.box(M.ssd,v.x+dx,b1+.07,dz,w,.06,d);artGauge(B,v.x+.3,b1+2.2,.1,0,.05)}
 /* Z1 centrifuge: hazard skirt along the frame, interlock switch on the cover, vibration sensor on the housing */
 {const v=E.Z1;if(v){const x=v.x;const hz=new THREE.Mesh(gPl(),M.haz);hz.scale.set(2.0,.1,1);hz.position.set(x,b1+.28,.862);G.add(hz);B.box(M.yel,x+.78,b1+1.7,.16,.1,.12,.1);B.box(M.red,x+.78,b1+1.7,.23,.04,.04,.03);B.cyl(M.blu,x-.74,b1+1.1,.5,.04,.1,P/2,0,0,14);B.cyl(M.ss,x-.74,b1+1.1,.58,.025,.03,P/2,0,0,10)}}
 /* N1 nutsche and T1 dryer: load cells under the four legs */
 {const v=E.N1;if(v)for(let q=0;q<4;q++){const a=P/4+q*P/2;cell(v.x+Math.cos(a)*1.1,b1+.07,Math.sin(a)*1.1,.1)}}
 {const v=E.T1;if(v)for(let q=0;q<4;q++){const a=P/4+q*P/2;cell(v.x+Math.cos(a)*1.15,.07,Math.sin(a)*1.15,.1)}}
 /* goods lift: tread-plate floor on the car (moves with it) */
 {const cab=W3.props.cab;if(cab&&ART.has('tread_c')){const m=artPbr('tread',2,2,{metalness:.75,roughness:1,ns:.8});m.color.setHex(0xd2d6d9);const p=new THREE.Mesh(gPl(),m);p.scale.set(1.46,1.46,1);p.rotation.x=-P/2;p.position.y=.086;p.receiveShadow=true;p.userData.art=1;cab.add(p)}}
 B.build(G)}

/* ---------- stairs: risers, yellow nosings, posts and mid-rails on the flights; guard rails with toe boards round the stair openings on the
   upper floors (open only where the flight arrives); floor level signs on the west wall. Purely visual: the flights and the NAV
   stair rectangles are unchanged (geometry in scene.js, movement in world.js). ---------- */
function artStairs(){const G=new THREE.Group();G.name='art-stairs';scene.add(G);const B=artBatch(),M=ART.M,n=24;
 M.riser=artPbr('tread',1,1,{metalness:.7,roughness:1,ns:.8});M.riser.color.setHex(0xb9bec2);
 const rg=new THREE.Group();rg.name='art-risers';G.add(rg);const R=artBatch();
 for(const S of STAIRS){const y0=FLY[S.f],y1=FLY[S.f+1],{sx,za,zb,dir}=S;
  for(let i=0;i<n;i++){const t=i/n,zc=za+(zb-za)*t,yc=y0+(y1-y0)*t,yt=yc+.04,zf=zc-dir*.13;
   R.box(M.riser,sx,yt-.0935,zf,1.0,.1875,.012);          /* closed riser (tread plate) */
   B.box(M.yel,sx,yt+.007,zf+dir*.025,.96,.014,.05);      /* yellow nosing */
   if(i%4===1)for(const dx of[-.52,.52]){B.box(M.yel,sx+dx,yc+.5,zc,.035,1.0,.035)}}   /* posts */
  /* mid-rails along the slope */
  for(const dx of[-.52,.52]){B.seg(M.yel,{x:sx+dx,y:y0+.58,z:za},{x:sx+dx,y:y1+.58,z:zb-dir*.28},.016,8)}
  /* guard rails round the opening on the upper floor: both long sides and the closed end (za side) */
  const yu=y1,zlo=Math.min(za,zb),zhi=Math.max(za,zb),x0=sx-.66,x1=sx+.66,zEnd=za+(za<zb?-.04:.04);
  const post=(x,z)=>B.box(M.yel,x,yu+.52,z,.045,1.04,.045),rail=(a,b,y,r)=>B.seg(M.yel,{x:a[0],y,z:a[1]},{x:b[0],y,z:b[1]},r,8);
  for(const x of[x0,x1]){for(let z=zlo;z<=zhi+.01;z+=1.65)post(x,z);rail([x,zlo],[x,zhi],yu+1.04,.02);rail([x,zlo],[x,zhi],yu+.55,.015);B.box(M.yel,x,yu+.06,(zlo+zhi)/2,.012,.12,zhi-zlo)}
  post(x0,za);post(x1,za);post(sx,za);rail([x0,za],[x1,za],yu+1.04,.02);rail([x0,za],[x1,za],yu+.55,.015);B.box(M.yel,sx,yu+.06,za,x1-x0,.12,.012);
  /* level sign at the arrival (west wall) */
  }
 B.build(G);R.build(rg);
 /* floor level signs on the west wall of the plant */
 const wl=['EG · EBENE 0','1. OG · EBENE 1','2. OG · EBENE 2','3. OG · EBENE 3'],cols=['#46515a','#2f5d8a','#2f7a4a','#8a5a2b'];
 for(let f=0;f<4;f++){const p=plane(signTex(wl[f],cols[f],'#ffffff',512,128),1.3,.325,-18.34,FLY[f]+2.55,-3.1,Math.PI/2,G);p.castShadow=false}}

/* ---------- cladding texture on insulated surfaces (jacket cladding of reactors, dryer, nutsche) ---------- */
function artClad(){let n=0;if(!ART.has('clad_c'))return;const t=(k,rx,ry,s)=>artTex(k,rx,ry,s);
 const cache={};const get=(rx,ry)=>{const key=rx+'x'+ry;return cache[key]||(cache[key]={c:t('clad_c',rx,ry,1),n:t('clad_n',rx,ry),r:t('clad_r',rx,ry)})};
 scene.traverse(o=>{const m=o.material;if(!m||Array.isArray(m)||!m.isMeshStandardMaterial||m.map||o.userData.art)return;if(m.color.getHex()===0xe4e8eb&&m.metalness>.8){const T=get(5,2);m.map=T.c;m.roughnessMap=T.r;m.normalMap=T.n;m.normalScale=new THREE.Vector2(.45,.45);m.roughness=1;m.color.setHex(0xe8ebee);m.needsUpdate=true;n++}});ART.stats.clad=n}

/* ---------- signage: mandatory PPE, GHS, exit; plant labels in German ---------- */
function artSigns(){const G=new THREE.Group();G.name='art-signs';(W3.props.fpOnly||scene).add(G);
 const ps=(draw,bg,cap)=>cvT(256,320,(x,w,h)=>{x.fillStyle='#fff';x.fillRect(0,0,w,h);if(bg==='M'){x.fillStyle='#1d5fb0';x.beginPath();x.arc(128,118,108,0,7);x.fill();x.strokeStyle='#fff';x.fillStyle='#fff';x.lineWidth=11;x.lineCap='round';x.lineJoin='round';draw(x)}
  else if(bg==='G'){x.save();x.translate(128,118);x.rotate(Math.PI/4);x.strokeStyle='#c4261d';x.lineWidth=14;x.strokeRect(-72,-72,144,144);x.restore();x.strokeStyle='#111';x.fillStyle='#111';x.lineWidth=9;x.lineCap='round';x.lineJoin='round';draw(x)}
  else{x.fillStyle='#1f8a4c';x.fillRect(10,10,236,236);x.fillStyle='#fff';x.strokeStyle='#fff';x.lineWidth=9;x.lineCap='round';draw(x)}
  x.fillStyle='#16191c';x.textAlign='center';x.textBaseline='middle';let f=30;x.font=`800 ${f}px Archivo, Arial, sans-serif`;while(x.measureText(cap).width>240&&f>12){f-=2;x.font=`800 ${f}px Archivo, Arial, sans-serif`}x.fillText(cap,128,292)});
 const helm=x=>{x.beginPath();x.arc(128,128,50,Math.PI,0);x.closePath();x.fill();x.fillRect(66,128,124,14)};
 const goggle=x=>{x.beginPath();x.ellipse(98,118,32,24,0,0,7);x.stroke();x.beginPath();x.ellipse(158,118,32,24,0,0,7);x.stroke();x.beginPath();x.moveTo(130,118);x.lineTo(126,118);x.stroke();x.beginPath();x.moveTo(66,114);x.lineTo(46,106);x.moveTo(190,114);x.lineTo(210,106);x.stroke()};
 const ear=x=>{x.beginPath();x.arc(128,118,52,Math.PI*1.05,Math.PI*1.95);x.stroke();x.beginPath();x.ellipse(74,124,15,26,0,0,7);x.fill();x.beginPath();x.ellipse(182,124,15,26,0,0,7);x.fill()};
 const shoe=x=>{x.beginPath();x.moveTo(70,86);x.lineTo(110,86);x.lineTo(112,128);x.lineTo(170,136);x.quadraticCurveTo(190,140,190,160);x.lineTo(70,160);x.closePath();x.fill()};
 const glove=x=>{x.fillRect(92,96,72,58);for(let i=0;i<4;i++)x.fillRect(94+i*17,64+(i%2)*8,12,42);x.fillRect(150,110,34,14)};
 const flame=x=>{x.beginPath();x.moveTo(128,172);x.bezierCurveTo(78,160,98,112,114,92);x.bezierCurveTo(114,116,138,112,134,78);x.bezierCurveTo(180,116,182,168,128,172);x.fill()};
 const excl=x=>{x.lineWidth=16;x.beginPath();x.moveTo(128,76);x.lineTo(128,136);x.stroke();x.beginPath();x.arc(128,168,3,0,7);x.stroke()};
 const corr=x=>{x.lineWidth=7;x.strokeRect(70,86,40,34);x.strokeRect(146,86,40,34);for(const a of[90,166]){x.beginPath();x.moveTo(a,124);x.lineTo(a,146);x.stroke()}x.fillRect(64,152,60,12);x.beginPath();x.moveTo(140,176);x.lineTo(196,176);x.lineTo(188,150);x.lineTo(148,156);x.closePath();x.fill()};
 const exit=x=>{x.beginPath();x.arc(100,70,14,0,7);x.fill();x.beginPath();x.moveTo(100,88);x.lineTo(90,140);x.lineTo(66,184);x.moveTo(90,140);x.lineTo(124,176);x.lineTo(120,212);x.moveTo(64,116);x.lineTo(100,102);x.lineTo(134,124);x.stroke();x.fillRect(158,60,50,160);x.fillStyle='#1f8a4c';x.fillRect(166,68,34,144)};
 const sg=(tex,x,y,z,ry,s=.34)=>{const p=plane(tex,s,s*1.25,x,y,z,ry,G);p.castShadow=false};
 const T={helm:ps(helm,'M','Helm tragen'),gog:ps(goggle,'M','Schutzbrille tragen'),ear:ps(ear,'M','Gehörschutz tragen'),shoe:ps(shoe,'M','Sicherheitsschuhe'),glv:ps(glove,'M','Handschuhe tragen'),flm:ps(flame,'G','Entzündbar'),exc:ps(excl,'G','Achtung'),cor:ps(corr,'G','Ätzend'),ext:ps(exit,'E','Notausgang')};
 /* PPE board at the east entrance of the production hall and at the production edge */
 [['helm'],['gog'],['ear'],['shoe']].forEach(([k],i)=>sg(T[k],17.66,1.78,6.4+i*.42,-Math.PI/2,.34));
 /* GHS signs at the storage (west wall) */
 [['flm'],['cor'],['exc']].forEach(([k],i)=>sg(T[k],-17.9,1.8,9.4+i*.45,Math.PI/2,.34));
 sg(T.glv,-17.9,1.8,11.0,Math.PI/2,.34);
 /* emergency exit signs on the front wall */
 for(const x of[-12,0,12])sg(T.ext,x,3.3,14.66,Math.PI,.4);
 /* area headings (colour-coded bands): hall zones */
 const zn=(txt,bg,x,z,w,ry)=>{const p=plane(signTex(txt,bg,'#ffffff',768,128),w,w*.1667,x,3.9,z,ry,G);p.castShadow=false};
 zn('WARENEINGANG · LAGER','#b5651d',-8.9,14.64,3.2,Math.PI);zn('UMKLEIDE · SCHLEUSE','#2f7a4a',15.2,14.64,2.6,Math.PI)}

/* ---------- GLB props (Tripo Studio, CC0-compatible terms recorded in assets/LICENSE.md); graceful fallback ---------- */
/* V3 load time (Integration): GLB props are queued and built only after the first playable first-person frames, one every ~120 ms,
   so they never delay the click -> first-person step. Shared geometry/materials between clones (artPlace clones). */
/* off by default for the release: prop appearance after the queue is not yet browser-verified; set ARTQ.off=false to enable */
const ARTQ={off:true,q:[],fr:0,t:0,first:['prop_sink','prop_floorscale','prop_eyewash','prop_hosereel']};
function artGlb(key,cb){if(typeof ASSET==='undefined'||!ASSET[key]||!THREE.GLTFLoader||typeof chrBytes!=='function'){ART.glb[key]='absent';return}if(ARTQ.off){artGlbNow(key,cb);return}ART.glb[key]='queued';ARTQ.q.push({key,cb})}
function artGlbPump(){if(!ARTQ.q.length)return;const fp=typeof GM!=='undefined'&&GM.started&&typeof VIEW!=='undefined'&&VIEW==='fp';if(!fp){ARTQ.fr=0;return}if(++ARTQ.fr<3)return;
 const now=performance.now();if(now-ARTQ.t<120)return;ARTQ.t=now;let i=ARTQ.q.findIndex(e=>ARTQ.first.includes(e.key));if(i<0)i=0;const e=ARTQ.q.splice(i,1)[0];artGlbNow(e.key,e.cb)}
{const p0=worldPost;worldPost=function(dt){p0(dt);try{artGlbPump()}catch(e){}}}
function artGlbNow(key,cb){
 try{new THREE.GLTFLoader().parse(chrBytes(ASSET[key]),'',g=>{try{g.scene.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;const m=n.material;if(m){m.envMapIntensity=.85;if(m.map)m.map.anisotropy=8}}});const bb=new THREE.Box3().setFromObject(g.scene);cb(g.scene,bb);ART.glb[key]='ok'}catch(e){ART.glb[key]='err';console.warn('art glb',key,e)}},e=>{ART.glb[key]='err';console.warn('art glb',key,e)})}catch(e){ART.glb[key]='err';console.warn('art glb',key,e)}}
/* put a clone of a loaded GLB at (x,y,z): height h (m), yaw ry, base on y */
function artPlace(src,bb,h,x,y,z,ry,parent){const s=h/(bb.max.y-bb.min.y),w=new THREE.Group(),o=src.clone();o.scale.setScalar(s);o.position.set(-(bb.min.x+bb.max.x)/2*s,-bb.min.y*s,-(bb.min.z+bb.max.z)/2*s);w.add(o);w.position.set(x,y,z);w.rotation.y=ry||0;(parent||scene).add(w);return w}
/* furniture-like props: the front is guessed from the footprint (the wide side is the width, the narrow side points to the front) and turned
   to face (dx,dz); returns {w,d} (footprint after scaling) so the caller can register collision */
function artPlaceFacing(src,bb,h,x,z,dx,dz,parent){const sx=bb.max.x-bb.min.x,sz=bb.max.z-bb.min.z,wideZ=sz>sx,s=h/(bb.max.y-bb.min.y),a0=wideZ?Math.PI/2:0,a1=Math.atan2(dx,dz);
 const w=artPlace(src,bb,h,x,0,z,a1-a0,parent);w.userData.art=1;return {g:w,w:(wideZ?sz:sx)*s,d:(wideZ?sx:sz)*s}}
function artProps(){
 /* electrical / instrument cabinets along the back wall of every plant floor (facing the aisle); collision through NAV */
 artGlb('prop_cabinet',(src,bb)=>{for(let f=0;f<4;f++)for(const x of f?[-9.2]:[-9.2,-7.9]){const r=artPlaceFacing(src,bb,1.9,x,-4.2,0,1,scene);r.g.position.y=FLY[f];r.g.position.z=-4.62+r.d/2;artBlock(f,x-r.w/2,-4.7,x+r.w/2,-4.62+r.d)}});
 /* laboratory fume hood against the east wall of the lab (facing the room); collision through NAV */
 artGlb('prop_hood',(src,bb)=>{const r=artPlaceFacing(src,bb,2.35,2.4,9.4,-1,0,scene);r.g.position.x=2.77-r.d/2;artBlock(0,2.8-r.d-.05,9.4-r.w/2,2.8,9.4+r.w/2)});
 /* steel drums: the static procedural ones (storage) are swapped for the GLB drum; if loading fails they stay */
 artGlb('prop_drum',(src,bb)=>{const L=(window.ARTP&&ARTP.drums)||[];L.forEach(m=>{const p=m.position,w=artPlace(src,bb,.88,p.x,p.y-.44,p.z,(L.indexOf(m)*2.399)%6.28,m.parent||scene);m.visible=false;m.castShadow=false;w.userData.art=1})});
 /* emergency shower + eye wash station replaces the primitive pole at the aisle end */
 artGlb('prop_shower',(src,bb)=>{const w=artPlace(src,bb,2.4,-10.5,0,4.0,0,scene);w.userData.art=1;(window.ARTP&&ARTP.shower||[]).forEach(m=>m.visible=false)});
 /* agitator drive (motor + gearbox + coupling guard) on the lantern of each reactor; replaces the primitive gearbox and motor.
    The agitator shaft, lantern posts and the rotating internals stay (they carry the simulation visuals). */
 artGlb('prop_drive',(src,bb)=>{let n=0;for(const id of['HY1','R1','R2','R3']){const s=VIS[id];if(!s||!s.drvP)continue;const k=s.R/.8,dy=s.yt+s.h,base=dy+.39+.4*k,h=.35+.59*k;
   const w=artPlace(src,bb,h,s.x,base,s.z,0,scene);w.userData.art=1;s.drvP.forEach(m=>m.visible=false);n++}
  if(n&&ART.driveFb)ART.driveFb.visible=false;ART.stats.drives=n});
 /* flanged ball valves with red levers, one per process line (horizontal legs only; manual valves of the field layer are skipped) */
 artGlb('prop_valve',(src,bb)=>{const own=[];for(const k in W3.mv){const q=new THREE.Vector3();W3.mv[k].lv.parent.getWorldPosition(q);own.push(q)}
  const H=bb.max.y-bb.min.y,len=bb.max.z-bb.min.z,s=.42/len,hh=H*s;let n=0;
  for(const k in FLOWS){const f=FLOWS[k];for(let i=1;i<f.pts.length;i++){const A=f.pts[i-1],C=f.pts[i],L=A.distanceTo(C);if(L<1.2||Math.abs(A.y-C.y)>.1)continue;const t=.46,x=A.x+(C.x-A.x)*t,y=A.y,z=A.z+(C.z-A.z)*t;
    if(own.some(q=>Math.hypot(q.x-x,q.y-y,q.z-z)<.75))continue;const alongX=Math.abs(C.x-A.x)>Math.abs(C.z-A.z);
    const w=artPlace(src,bb,hh,x,y-.24*hh,z,alongX?Math.PI/2:0,scene);w.userData.art=1;n++;break}}
  ART.stats.valves=n});
 /* pallets with sacks: extra storage bays along the west wall of the warehouse (collision added through NAV) */
 artGlb('prop_pallet',(src,bb)=>{for(const [x,z,ry] of[[-16.9,10.6,.1],[-16.9,12.3,-.08],[-15.9,13.7,Math.PI/2]]){const w=artPlace(src,bb,1.05,x,0,z,ry,scene);w.userData.art=1}artBlock(0,-17.5,9.9,-16.2,13.2);artBlock(0,-16.5,13.2,-15.2,14.2)})}

/* ---------- entry point and hook into the world chain ---------- */
function artBuild(){
 const step=(n,f)=>{try{f()}catch(e){console.warn('art:'+n,e&&e.stack||e)}};
 step('mat',artMaterials);step('shell',artShell);step('lights',artLights);step('floors',artFloors);step('rack',artRack);step('pipes',artPipes);step('instr',artInstruments);step('reac',artReactors);step('extra',artEquipExtra);step('stairs',artStairs);step('clad',artClad);step('signs',artSigns);step('props',artProps);
 ART.ok=true;window.ARTDBG=ART}
{const wi=worldInit;worldInit=function(){wi();artBuild()};const wp=worldPre;worldPre=function(dt){wp(dt);if(ART.ok)try{artTick(dt)}catch(e){if(!ART.err){ART.err=1;console.warn('art tick',e)}}}}
/* ---------- environment props, Tripo batch 2 (assets/props/*.glb, task ids in manifest): corridor safety equipment,
   changing-room wash basin, warehouse pallet jack. Each one only if its GLB is present. ---------- */
function artEnv2(){const W=(k,f)=>{if(typeof ASSET!=='undefined'&&ASSET[k])artGlb(k,f)};
 /* corridor, control-room wall (corridor face z 7.55): fire hose reel and eyewash, facing the corridor (-z) */
 W('prop_hosereel',(src,bb)=>{const r=artPlaceFacing(src,bb,.85,7.0,7.5,0,-1,scene);r.g.position.y=.75;r.g.position.z=7.55-r.d/2});
 W('prop_eyewash',(src,bb)=>{const r=artPlaceFacing(src,bb,1.7,9.6,7.5,0,-1,scene);artBlock(0,9.6-r.w/2,7.55-r.d,9.6+r.w/2,7.55);r.g.position.z=7.55-r.d/2});
 /* changing room east wall (inner face x 17.15): wash basin facing west */
 W('prop_sink',(src,bb)=>{src.traverse(n=>{const m=n.isMesh&&n.material;if(m){m.metalness=Math.min(m.metalness,.3);m.roughness=Math.max(m.roughness,.35);m.envMapIntensity=.9;if(m.color)m.color.setRGB(Math.max(m.color.r,.8),Math.max(m.color.g,.8),Math.max(m.color.b,.82))}});const r=artPlaceFacing(src,bb,1.5,17.0,9.2,-1,0,scene);r.g.position.y=.45;r.g.position.x=17.15-r.d/2});
 /* warehouse: pallet jack parked next to the pallets */
 W('prop_palletjack',(src,bb)=>{const w=artPlace(src,bb,1.2,-15.3,0,11.2,-.35,scene);w.userData.art=1;artBlock(0,-15.9,10.5,-14.7,11.9)})}
{const wi=worldInit;worldInit=function(){wi();try{artEnv2()}catch(e){console.warn('art env2',e)}}}
/* ---------- V3 Tripo batch: control-room consoles, QC lab bench, IBC (each only if its GLB is present) ---------- */
function artFit(src,bb,w,hMax,x,z,dx,dz,parent){const r=artPlaceFacing(src,bb,1,x,z,dx,dz,parent);let k=w/r.w;if(k>hMax)k=hMax;r.g.scale.setScalar(k);return {g:r.g,w:r.w*k,d:r.d*k}}
function artEnv3(){const W=(k,f)=>{if(typeof ASSET!=='undefined'&&ASSET[k])artGlb(k,f)},P=window.ARTP||{};
 /* Leitwarte: two rows of two consoles replace the box desks (ARTP.salaDesk); screens face +z, operators sit on the +z side looking at the plant glass (-z) */
 W('prop_dcsconsole',(src,bb)=>{src.traverse(n=>{const m=n.isMesh&&n.material;if(m){m.metalness=Math.min(m.metalness,.3);m.roughness=Math.max(m.roughness,.5)}});
  for(const dz of[8.7,10.5])for(const dx of[-1.3,1.3]){const r=artFit(src,bb,2.5,1.45,8.0+dx,dz,0,-1,scene),kz=Math.min(1,1.0/r.d);r.g.scale.z*=kz;r.g.position.z=dz-.45+r.d*kz/2}if(P.salaDesk)P.salaDesk.visible=false});
 /* IPC-Labor: QC bench with HPLC and balance replaces the box bench (ARTP.labBench), facing the lab door (-z) */
 W('prop_labbench',(src,bb)=>{src.traverse(n=>{const m=n.isMesh&&n.material;if(m){m.metalness=Math.min(m.metalness,.25);m.roughness=Math.max(m.roughness,.45)}});
  const r=artFit(src,bb,3.4,1.65,.75,11.6,0,-1,scene);r.g.position.z=11.95-r.d/2;if(P.labBench)P.labBench.visible=false});
 /* warehouse: one IBC by the rack end */
 /* front-west corner of the warehouse, beside the sack pallets: off the ZURÜCKGEWIESEN approach (lot DIT-2310), the cage access strip and the exit route */
 W('prop_ibc',(src,bb)=>{const X=-16.85,Z=8.7,r=artFit(src,bb,1.15,1.2,X,Z,1,0,scene);artBlock(0,X-r.d/2,Z-r.w/2,X+r.d/2,Z+r.w/2)})}
{const wi=worldInit;worldInit=function(){wi();try{artEnv3()}catch(e){console.warn('art env3',e)}}}
/* Audio contract (bio-audio): 'equip:near' {id,kind,x,y,z,near} for equipment that hums without process state.
   near:true within 10 m of the player, near:false beyond 14 m (hysteresis), one event per transition, stable ids.
   Later art modules register with artEquipNear(id,kind,x,y,z). */
const EQN={L:[],t:0};function artEquipNear(id,kind,x,y,z){if(!EQN.L.some(e=>e.id===id))EQN.L.push({id,kind,x,y,z,on:false})}
function artEquipTick(){if(!window.BIO||!BIO.emit||typeof PL==='undefined')return;const now=performance.now();if(now-EQN.t<250)return;EQN.t=now;const py=PL.y+(PL.eye||1.6);
 for(const e of EQN.L){const d=Math.hypot(e.x-PL.x,e.y-py,e.z-PL.z),on=e.on?d<=14:d<10;if(on!==e.on){e.on=on;try{BIO.emit('equip:near',{id:e.id,kind:e.kind,x:e.x,y:e.y,z:e.z,near:on})}catch(er){}}}}
{const p0=worldPost,i0=worldInit;worldPost=function(dt){p0(dt);try{artEquipTick()}catch(e){}};worldInit=function(){i0();try{
 artEquipNear('leitwarte-pc','pc',7.7,1.0,9.6);artEquipNear('lab-hood','hood',2.3,1.6,9.4);artEquipNear('lab-hplc','pc',.75,1.1,11.6)}catch(e){}}}
/* thermosiphon level glass follows E[id].sealL (geometry in scene.js reactorM) */
{const p0=worldPost;worldPost=function(dt){p0(dt);try{if(window.ARTP&&ARTP.seal&&typeof E!=='undefined')for(const id in ARTP.seal){const S=ARTP.seal[id],L=Math.max(0,Math.min(100,(E[id]&&E[id].sealL!=null)?E[id].sealL:70)),hh=Math.max(.002,S.h*L/100);if(S.l!==hh){S.l=hh;S.liq.scale.y=hh;S.liq.position.y=S.y0+hh/2}}}catch(e){}}}
/* QA/art capture handle (tools/qa/academy-shots.js): read-only getters, no behaviour */
window.GFXDBG={get W3(){return W3},get ASSET(){return typeof ASSET!=='undefined'?ASSET:null},chrBytes,get scene(){return scene},get R3D(){return R3D},get cam(){return cam},VIS,HS,HSI,NPC,hsPos,get SPOG(){return typeof SPOG!=='undefined'?SPOG:null}};

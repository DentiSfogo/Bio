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
function artGlb(key,cb){if(typeof ASSET==='undefined'||!ASSET[key]||!THREE.GLTFLoader||typeof chrBytes!=='function'){ART.glb[key]='absent';return}
 try{new THREE.GLTFLoader().parse(chrBytes(ASSET[key]),'',g=>{try{g.scene.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;const m=n.material;if(m){m.envMapIntensity=.85;if(m.map)m.map.anisotropy=8}}});const bb=new THREE.Box3().setFromObject(g.scene);cb(g.scene,bb);ART.glb[key]='ok'}catch(e){ART.glb[key]='err';console.warn('art glb',key,e)}},e=>{ART.glb[key]='err';console.warn('art glb',key,e)})}catch(e){ART.glb[key]='err';console.warn('art glb',key,e)}}
/* put a clone of a loaded GLB at (x,y,z): height h (m), yaw ry, base on y */
function artPlace(src,bb,h,x,y,z,ry,parent){const s=h/(bb.max.y-bb.min.y),w=new THREE.Group(),o=src.clone();o.scale.setScalar(s);o.position.set(-(bb.min.x+bb.max.x)/2*s,-bb.min.y*s,-(bb.min.z+bb.max.z)/2*s);w.add(o);w.position.set(x,y,z);w.rotation.y=ry||0;(parent||scene).add(w);return w}
function artProps(){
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
 step('mat',artMaterials);step('shell',artShell);step('lights',artLights);step('floors',artFloors);step('rack',artRack);step('pipes',artPipes);step('instr',artInstruments);step('reac',artReactors);step('clad',artClad);step('signs',artSigns);step('props',artProps);
 ART.ok=true;window.ARTDBG=ART}
{const wi=worldInit;worldInit=function(){wi();artBuild()};const wp=worldPre;worldPre=function(dt){wp(dt);if(ART.ok)try{artTick(dt)}catch(e){if(!ART.err){ART.err=1;console.warn('art tick',e)}}}}

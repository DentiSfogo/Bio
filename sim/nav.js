/* ================= NON CI SI PERDE: LA SCIA A TERRA =================
   Quando c'è un obiettivo sul posto, una fila di frecce gialle corre sul pavimento da dove sei fino a lì,
   scale comprese (o montacarichi, se spingi un carrello pesante), e una colonna di luce segna il punto.
   È un aiuto di gioco, come il navigatore di un'auto: in reparto non esiste, e infatti in Esame non c'è.
   Usa lo stesso calcolo di percorso dei colleghi (route), quindi passa da porte, corridoi e scale veri. */
const NV={n:96,step:.62,mesh:null,beam:null,ring:null,pts:[],len:0,sig:'',t:0,m:null,q:null,e:null,v:null};
function navBuild(){const s=new THREE.Shape();s.moveTo(0,.2);s.lineTo(.2,-.04);s.lineTo(.2,-.2);s.lineTo(0,.04);s.lineTo(-.2,-.2);s.lineTo(-.2,-.04);s.closePath();
 const g=new THREE.ShapeGeometry(s);g.rotateX(-Math.PI/2);g.rotateY(Math.PI);            /* piatta sul pavimento, punta verso +z */
 const m=new THREE.MeshBasicMaterial({color:0xffd21a,transparent:true,opacity:.92,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,side:THREE.DoubleSide});
 NV.mesh=new THREE.InstancedMesh(g,m,NV.n);NV.mesh.frustumCulled=false;NV.mesh.renderOrder=5;NV.mesh.count=0;scene.add(NV.mesh);
 const cv=document.createElement('canvas');cv.width=4;cv.height=128;const x=cv.getContext('2d'),gr=x.createLinearGradient(0,128,0,0);gr.addColorStop(0,'rgba(255,214,40,.75)');gr.addColorStop(.35,'rgba(255,214,40,.28)');gr.addColorStop(1,'rgba(255,214,40,0)');x.fillStyle=gr;x.fillRect(0,0,4,128);
 const tx=new THREE.CanvasTexture(cv);NV.beam=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,3.2,28,1,true),new THREE.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,toneMapped:false}));NV.beam.renderOrder=6;NV.beam.visible=false;scene.add(NV.beam);
 NV.ring=new THREE.Mesh(new THREE.RingGeometry(.4,.52,40),new THREE.MeshBasicMaterial({color:0xffd21a,transparent:true,opacity:.9,depthWrite:false,toneMapped:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));NV.ring.rotation.x=-Math.PI/2;NV.ring.renderOrder=5;NV.ring.visible=false;scene.add(NV.ring);
 NV.m=new THREE.Matrix4();NV.q=new THREE.Quaternion();NV.e=new THREE.Euler(0,0,0,'YXZ');NV.v=new THREE.Vector3();NV.s=new THREE.Vector3(1,1,1)}
/* dove porta la scia: l'obiettivo, oppure il montacarichi del piano se il carrello è pesante e c'è da cambiare piano */
function navGoal(){const h=W3.way?HSI[W3.way]:null;if(!h)return null;const q=hsPos(h);if(h.fl!==PL.fl&&typeof cartHeavy==='function'&&cartHeavy()){const l=HSI['lift:'+PL.fl];if(l){const p=hsPos(l);return {x:p.x,z:p.z,fl:PL.fl,bx:p.x,bz:p.z}}}
 /* ci si ferma un passo prima dell'oggetto, dalla parte calpestabile */
 const c=collide(q.x,q.z,h.fl);return {x:c[0],z:c[1],fl:h.fl,bx:q.x,bz:q.z}}
function navPath(){const g=navGoal();if(!g){NV.pts=[];NV.len=0;return}let R;const me={x:PL.x,z:PL.z,fl:PL.fl,y:FLY[PL.fl]},near=g.fl===PL.fl&&(Math.hypot(g.x-PL.x,g.z-PL.z)<4.5||(PL.fl===0&&typeof roomOf==='function'&&roomOf(me)===roomOf(g)&&roomOf(me)!=='prod'));
 if(near)R=[me,{x:g.x,z:g.z,fl:g.fl,y:FLY[g.fl]}];else try{R=[{x:PL.x,z:PL.z,fl:PL.fl,y:FLY[PL.fl]},...route({x:PL.x,z:PL.z,fl:PL.fl},g)]}catch(e){R=[{x:PL.x,z:PL.z,fl:PL.fl,y:FLY[PL.fl]},{x:g.x,z:g.z,fl:g.fl,y:FLY[g.fl]}]}
 /* punti cumulati lungo il percorso */
 const P=[];let L=0;for(let i=0;i<R.length;i++){if(i){const d=Math.hypot(R[i].x-R[i-1].x,R[i].z-R[i-1].z,R[i].y-R[i-1].y);if(d<.02)continue;L+=d}P.push({x:R[i].x,y:R[i].y,z:R[i].z,l:L})}NV.pts=P;NV.len=L;NV.goal=g}
function navTick(dt){if(!NV.mesh)return;NV.t+=dt;const on=GM.started&&!GM.over&&VIEW==='fp'&&!PL.sg&&W3.way&&HSI[W3.way];
 if(!on){NV.mesh.count=0;NV.beam.visible=NV.ring.visible=false;NV.sig='';return}
 const sig=W3.way+'|'+Math.round(PL.x*1.6)+'|'+Math.round(PL.z*1.6)+'|'+PL.fl+'|'+(typeof cartHeavy==='function'&&cartHeavy()?1:0);if(sig!==NV.sig){NV.sig=sig;navPath()}
 const P=NV.pts,g=NV.goal;if(!g||P.length<2){NV.mesh.count=0;NV.beam.visible=NV.ring.visible=false;return}
 /* frecce che scorrono verso la meta; le prime sotto i piedi si saltano */
 let n=0,seg=1;const ph=(NV.t*1.15)%NV.step;for(let l=.55+ph;l<NV.len-.25&&n<NV.n;l+=NV.step){while(seg<P.length-1&&P[seg].l<l)seg++;const a=P[seg-1],b=P[seg],k=(l-a.l)/Math.max(1e-4,b.l-a.l),dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y,hd=Math.hypot(dx,dz);
  NV.v.set(a.x+dx*k,a.y+dy*k+.035,a.z+dz*k);NV.e.set(-Math.atan2(dy,Math.max(1e-4,hd)),Math.atan2(dx,dz),0);NV.q.setFromEuler(NV.e);const far=Math.min(1,(NV.len-l)/1.2),nr=Math.min(1,(l-.4)/1.2),sc=.75+.25*Math.min(far,nr);NV.s.set(sc,sc,sc);NV.m.compose(NV.v,NV.q,NV.s);NV.mesh.setMatrixAt(n++,NV.m)}
 NV.mesh.count=n;NV.mesh.instanceMatrix.needsUpdate=true;
 const y=FLY[g.fl],pu=.5+.5*Math.sin(NV.t*3.2),d=Math.hypot(g.bx-PL.x,g.bz-PL.z),same=g.fl===PL.fl;
 NV.beam.visible=same&&d>3.6;NV.beam.position.set(g.bx,y+1.6,g.bz);NV.beam.material.opacity=.55+.35*pu;
 NV.ring.visible=same&&d>2.6;NV.ring.position.set(g.x,y+.04,g.z);NV.ring.scale.setScalar(.85+.3*pu);NV.ring.material.opacity=.95-.45*pu}
{const init0=worldInit,post0=worldPost;worldInit=function(){init0();try{navBuild()}catch(e){console.error('nav',e)}};worldPost=function(dt){post0(dt);try{navTick(dt||0)}catch(e){}}}
window.NAVDBG={NV};

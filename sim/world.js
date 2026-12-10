/* ================= REPARTO IN PRIMA PERSONA =================
   L'operatore cammina nell'impianto: 4 piani, scale, montacarichi, magazzino, laboratorio,
   sala controllo, spogliatoio. Ogni cosa che si fa a mano è un punto interattivo (HS). */
let VIEW='fp';
const PL={x:15.4,z:9.2,fl:0,y:0,ry:0,pt:0,st:null,ss:0,eye:1.68,bob:0,mv:0,sg:null,lift:null,lock:0};
const KEYS={},NAV={},STAIRS=[],HS=[],HSI={},NPC={},W3={ok:false,way:null,foc:null,joy:{x:0,y:0},props:{},mv:{},gnd:{},mess:{},t:0,orb:null,step:0};
const AISLE=3.85,HUBS=[[-16,3.85],[-14.4,3.95],[-14.6,3.85],[-16,3.85]];
const V3=(x,y,z)=>new THREE.Vector3(x,y,z);

/* ---------- navigazione: confini, ostacoli, scale ---------- */
function buildNav(){
 for(let f=0;f<4;f++)NAV[f]={b:f?[-17.7,16.7,-4.3,4.3]:[-17.7,17.6,-4.3,14.5],c:[],r:[]};
 for(let f=0;f<3;f++){const dir=f%2?-1:1,sx=-17.1+(f%2?1.25:0),za=-3.6*dir,zb=3.0*dir;STAIRS.push({f,sx,za,zb,dir});const q=[sx-.62,Math.min(za,zb),sx+.62,Math.max(za,zb)];NAV[f].r.push(q);NAV[f+1].r.push(q)}
 const c=(f,x,z,r)=>NAV[f].c.push([x,z,r]),r=(f,x0,z0,x1,z1)=>NAV[f].r.push([Math.min(x0,x1),Math.min(z0,z1),Math.max(x0,x1),Math.max(z0,z1)]);
 // piano terra: impianto
 r(0,-14.95,-.85,-12.05,-.65);r(0,-14.95,-.8,-14.85,1.75);r(0,-12.15,-.8,-12.05,1.75);c(0,-11.3,1.9,.36);c(0,E.ML1.x,E.ML1.z,.95);c(0,E.T1.x,0,1.38);r(0,9.4,-2.85,11.2,-1.95);c(0,E.S1.x,0,.6);r(0,7.45,.28,8.75,1.52);
 r(0,15.05,-3.75,16.55,-2.65);c(0,-10.5,4.0,.28);r(0,-16.25,4.75,-14.55,6.45);
 // piano terra: magazzino, laboratorio, sala controllo, spogliatoio
 r(0,-13.35,9.55,-10.15,13.45);r(0,-9.75,12.35,-8.45,13.25);r(0,-7.85,11.9,-2.95,13.2);c(0,-8.2,7.9,1.15);
 r(0,-2.25,7.55,-.8,7.65);r(0,.8,7.55,2.85,7.65);r(0,-2.25,7.6,-2.15,12.2);r(0,2.75,7.6,2.85,12.2);r(0,-2.1,11.2,2.2,12.02);
 r(0,4.15,7.55,11.25,7.65);r(0,6.65,7.34,7.35,7.55);r(0,4.15,7.6,4.25,12.2);r(0,11.15,7.6,11.25,12.2);r(0,5.35,8.25,10.65,9.15);r(0,5.35,10.05,10.65,10.95);
 r(0,13.15,8.15,13.85,8.25);r(0,15.35,8.15,17.25,8.25);/* Garderobe door: collision gap 1.5 m (visual opening 14.0-15.2): 0.9 m clear for the 0.3 m player, the camera stays 0.15 m from the jamb (near plane 0.1) */r(0,13.15,8.2,13.25,12.45);r(0,17.15,8.2,17.25,12.45);r(0,13.15,12.35,17.25,12.45);r(0,13.3,11.85,17.1,12.35);
 // piano 1
 c(1,E.F0.x,0,.62);r(1,-3.1,-.9,-.85,.9);c(1,E.F1.x,0,.62);c(1,E.N1.x,0,1.32);c(1,-3.9,0,.14);c(1,9.6,0,.14);c(1,15.8,-3.2,.12);
 // piano 2: teste dei reattori nelle aperture
 Object.values(E).filter(v=>v.type==='reac').forEach(v=>c(2,v.x,v.z||0,v.R+.45));c(2,15.8,-3.2,.12);r(2,E.R3.x-2.15,1.25,E.R3.x-1.05,2.05);
 // piano 3
 c(3,E.D1.x,E.D1.z,.6);for(const id of['CS1','CS2']){const s=VIS[id];if(s){c(3,s.x,s.z,.78);r(3,s.x+.72,s.z-.22,s.x+1.78,s.z+.62)}}
}
function collide(nx,nz,fl){const n=NAV[fl],R=.3;nx=clamp(nx,n.b[0]+R,n.b[1]-R);nz=clamp(nz,n.b[2]+R,n.b[3]-R);
 for(let it=0;it<3;it++){for(const q of n.c){const dx=nx-q[0],dz=nz-q[1],d=Math.hypot(dx,dz),m=q[2]+R;if(d<m){if(d<1e-4){nx=q[0]+m}else{nx=q[0]+dx/d*m;nz=q[1]+dz/d*m}}}
  for(const q of n.r){const x0=q[0]-R,z0=q[1]-R,x1=q[2]+R,z1=q[3]+R;if(nx>x0&&nx<x1&&nz>z0&&nz<z1){const a=nx-x0,b=x1-nx,cc=nz-z0,d=z1-nz,m=Math.min(a,b,cc,d);if(m===a)nx=x0;else if(m===b)nx=x1;else if(m===cc)nz=z0;else nz=z1}}}
 return [clamp(nx,n.b[0]+R,n.b[1]-R),clamp(nz,n.b[2]+R,n.b[3]-R)]}
function roomOf(p){if(p.fl>0)return 'prod';if(p.z<4.7)return 'prod';if(p.z<7.5)return 'corr';if(p.x>13.2&&p.x<17.2&&p.z>8.2&&p.z<12.4)return 'spog';if(p.x>4.2&&p.x<11.2&&p.z<12.2)return 'sala';if(p.x>-2.2&&p.x<2.8&&p.z<12.2)return 'lab';if(p.x<-2.6)return 'mag';if(p.x>4.2&&p.x<11.2&&p.z<13.2)return 'sala';if(Math.abs(p.x-.3)<2.6)return 'lab';return 'corr'}
const LOCN={prod:[_('Piano terra · essiccamento, setaccio e pesata'),_('Piano 1 · filtri, centrifuga e Nutsche'),_('Piano 2 · reattori'),_('Piano 3 · carico solidi e dosaggio')],corr:_('Corridoio pedonale'),spog:_('Spogliatoio'),sala:_('Sala controllo'),lab:_('Laboratorio IPC'),mag:_('Magazzino materie prime')};

/* ---------- figure: operatore, collega, ispettore ---------- */
function mkPerson(o){const g=new THREE.Group(),suit=sm(o.suit,{roughness:.85}),dk=sm(0x23303c,{roughness:.8}),skin=sm(0xd9b59a,{roughness:.7});
 const leg=s=>{const p=new THREE.Group();p.position.set(s*.1,.86,0);g.add(p);cy(.075,.065,.8,suit,0,-.4,0,p,10);bx(.12,.08,.26,dk,0,-.82,.05,p);return p};
 const arm=s=>{const p=new THREE.Group();p.position.set(s*.27,1.4,0);g.add(p);cy(.055,.05,.6,suit,0,-.3,0,p,10);mk(new THREE.SphereGeometry(.05,10,8),sm(0x3c6fb0),0,-.62,0,p);return p};
 const LL=leg(-1),LR=leg(1),AL=arm(-1),AR=arm(1);bx(.44,.62,.25,suit,0,1.14,0,g);bx(.46,.08,.27,dk,0,.86,0,g);cy(.05,.05,.08,skin,0,1.49,0,g,10);mk(new THREE.SphereGeometry(.11,16,12),skin,0,1.6,0,g);
 if(o.helm!=null){mk(new THREE.SphereGeometry(.128,16,10,0,Math.PI*2,0,Math.PI/2),sm(o.helm,{roughness:.35}),0,1.63,0,g);bx(.3,.012,.3,sm(o.helm,{roughness:.35}),0,1.63,.03,g)}
 bx(.18,.045,.03,sm(0x1a2a33,{roughness:.1,metalness:.3}),0,1.6,.105,g);
 if(o.vest){bx(.47,.42,.275,sm(o.vest,{roughness:.6}),0,1.2,0,g);bx(.475,.04,.28,sm(0xd8dde2,{metalness:.6,roughness:.3}),0,1.12,0,g)}
 if(o.clip){AL.rotation.x=-1.0;bx(.22,.3,.02,sm(0x6b4a2a,{roughness:.7}),0,-.62,.14,AL).rotation.x=1.2;bx(.19,.26,.005,sm(0xffffff),0,-.6,.155,AL).rotation.x=1.2}
 scene.add(g);return {g,LL,LR,AL,AR,o}}
function npcAdd(id,o,p){const m=mkPerson(o);NPC[id]={id,m,x:p.x,z:p.z,fl:p.fl,y:FLY[p.fl],ry:p.ry||0,path:[],v:1.45,ph:0,vis:true,clip:!!o.clip};m.g.position.set(p.x,FLY[p.fl],p.z);m.g.rotation.y=p.ry||0;return NPC[id]}
/* percorso sul piano e tra i piani, lungo corsie e scale */
function chain0(p,tx){const C=[];const P=(x,z)=>C.push({x,z,fl:0,y:0});const rm=roomOf(p);
 if(rm==='prod'){if(Math.abs(p.z-AISLE)>.6)P(p.x,AISLE);return {C,t:{x:p.x,z:AISLE}}}
 if(rm==='spog'){P(14.6,9.0);P(14.6,6.9);return {C,t:{x:14.6,z:6.5}}}
 if(rm==='corr'&&p.z<7.5)return {C,t:{x:p.x,z:p.z}};
 const cs=[-2.55,3.5,12.2],cx=cs.reduce((a,b)=>Math.abs(b-(p.x+tx)/2)<Math.abs(a-(p.x+tx)/2)?b:a);
 if(rm==='sala'&&p.z<12.2)P(p.x,12.7);P(p.x,13.9);P(cx,13.9);P(cx,6.9);return {C,t:{x:cx,z:6.5},front:1}}
function route(a,b){const R=[];const P=(x,z,fl,st)=>R.push({x,z,fl,y:FLY[fl],st});
 const flat=(c,d)=>{if(c.fl===0){const A=chain0(c,d.x),B=chain0(d,c.x);if(A.front&&B.front){if(roomOf(c)==='sala'&&c.z<12.2)P(c.x,12.7,0);P(c.x,13.9,0);P(d.x,13.9,0);if(roomOf(d)==='sala'&&d.z<12.2)P(d.x,12.7,0)}else{A.C.forEach(q=>P(q.x,q.z,0));P(A.t.x,A.t.z,0);if(Math.abs(A.t.z-B.t.z)>.5&&Math.abs(A.t.x-B.t.x)>.5)P(B.t.x,A.t.z,0);P(B.t.x,B.t.z,0);B.C.slice().reverse().forEach(q=>P(q.x,q.z,0))}}
  else{if(Math.abs(c.z-AISLE)>.6)P(c.x,AISLE,c.fl);P(d.x,AISLE,c.fl)}P(d.x,d.z,d.fl)};
 let c={x:a.x,z:a.z,fl:a.fl};
 while(c.fl!==b.fl){const up=b.fl>c.fl,f=up?c.fl:c.fl-1,s=STAIRS[f],h=HUBS[c.fl];flat(c,{x:h[0],z:h[1],fl:c.fl});
  if(up){if(f!==1){P(f===0?-16:-14.6,-4.1,f);P(s.sx,-4.1,f)}else P(s.sx,4.15,f);P(s.sx,s.za,f);P(s.sx,s.zb,f+1,1);P(s.sx,s.zb+s.dir*.55,f+1);c={x:s.sx,z:s.zb+s.dir*.55,fl:f+1}}
  else{P(s.sx,s.zb+s.dir*.55,f+1);P(s.sx,s.zb,f+1);P(s.sx,s.za,f,1);P(s.sx,s.za-s.dir*.5,f);if(f!==1){P(f===0?-16:-14.6,-4.1,f)}c={x:f!==1?(f===0?-16:-14.6):s.sx,z:f!==1?-4.1:4.15,fl:f}}}
 flat(c,b);return R}
const routeLen=R=>{let L=0;for(let i=1;i<R.length;i++)L+=Math.hypot(R[i].x-R[i-1].x,R[i].z-R[i-1].z,R[i].y-R[i-1].y);return L};
function npcGo(id,to,eta,cb){const n=NPC[id];if(!n)return 0;const R=[{x:n.x,z:n.z,fl:n.fl,y:n.y},...route(n,to)];const L=routeLen(R);n.path=R.slice(1);const fast=typeof crewDemoFast==='function'&&crewDemoFast();const cap=fast?1.8:1.35; n.v=eta?Math.min(cap,Math.max(.6,L/eta)):cap;n.cb=cb;n.to=to;return L/Math.max(.6,n.v)}
function npcTick(dt){for(const id in NPC){const n=NPC[id],m=n.m;if(n.path.length){let step=n.v*dt;while(step>0&&n.path.length){const q=n.path[0],dx=q.x-n.x,dy=q.y-n.y,dz=q.z-n.z,d=Math.hypot(dx,dy,dz);
    if(d<=step){n.x=q.x;n.y=q.y;n.z=q.z;n.fl=q.fl;step-=d;n.path.shift()}else{n.x+=dx/d*step;n.y+=dy/d*step;n.z+=dz/d*step;step=0;if(Math.hypot(dx,dz)>.01){let tr=Math.atan2(dx,dz),dr=tr-n.ry;while(dr>Math.PI)dr-=6.283;while(dr<-Math.PI)dr+=6.283;n.ry+=dr*Math.min(1,dt*8)}if(q.st)n.fl=dy>0?q.fl-1:q.fl}}
   n.ph+=dt*n.v*4.2;const s=Math.sin(n.ph)*.55;m.LL.rotation.x=s;m.LR.rotation.x=-s;m.AR.rotation.x=s*.7;if(!n.clip)m.AL.rotation.x=-s*.7;
   if(!n.path.length){m.LL.rotation.x=m.LR.rotation.x=m.AR.rotation.x=0;if(!n.clip)m.AL.rotation.x=0;if(n.face!=null)n.ry=n.face;const cb=n.cb;n.cb=null;if(cb)cb()}}
  /* attention: the head follows the player (chars.js chrHead, ±60°); the body turns only when the player is far to the side
     (hysteresis 1.0 -> 0.3 rad), time-based, and not while the trainer explains a piece of equipment she is facing */
  else if(n.look&&n.fl===PL.fl&&!(id==='trainer'&&typeof UXD!=='undefined'&&UXD.run&&UXD.run.phase==='say')){const tr=Math.atan2(PL.x-n.x,PL.z-n.z);let dr=tr-n.ry;while(dr>Math.PI)dr-=6.283;while(dr<-Math.PI)dr+=6.283;
   if(Math.hypot(PL.x-n.x,PL.z-n.z)>9)n.turn=false;else if(Math.abs(dr)>1.0)n.turn=true;else if(Math.abs(dr)<.3)n.turn=false;if(n.turn)n.ry+=dr*(1-Math.exp(-dt*3))}
  m.g.visible=n.vis;m.g.position.set(n.x,n.y,n.z);m.g.rotation.y=n.ry}}
const npcDist=id=>{const n=NPC[id];return n&&n.vis?Math.hypot(n.x-PL.x,n.z-PL.z)+Math.abs(n.y-PL.y)*3:1e9};

/* ---------- oggetti del campo: valvole a leva, pinze di terra, pannelli, prelievi ---------- */
function buildProps(){const SSm=sm(0xc9d0d6,{metalness:1,roughness:.3}),YEL=sm(0xf2c200,{roughness:.45}),RED=sm(0xb32020,{roughness:.4}),GRY=sm(0x56636e,{metalness:.35,roughness:.55}),BLK=sm(0x1c2024,{roughness:.6}),GY=sm(0x7fb23a,{roughness:.5});
 const b0=FLY[0],b1=FLY[1],b2=FLY[2],b3=FLY[3];
 // --- valvole manuali a sfera con leva: leva lungo il tubo = aperta, di traverso = chiusa
 const valve=(k,x,y,z,dir,col)=>{const g=new THREE.Group();g.position.set(x,y,z);scene.add(g);mk(new THREE.SphereGeometry(.085,16,12),SSm,0,0,0,g);for(const s of[-1,1]){const f=cy(.1,.1,.03,SSm,dir==='v'?0:s*.11,dir==='v'?s*.11:0,0,g,16);if(dir!=='v')f.rotation.z=Math.PI/2}
  cy(.022,.022,.1,SSm,0,0,.1,g,8).rotation.x=Math.PI/2;const lv=new THREE.Group();lv.position.set(0,0,.15);g.add(lv);bx(.34,.035,.02,col||YEL,.12,0,0,lv);bx(.1,.05,.03,BLK,.26,0,0,lv);
  plane(signTex(k,'#f2c200','#111',256,96),.26,.1,x,y+.26,z+.02,0);W3.mv[k]={lv,dir,a:0}};
 const F=k=>FLOWS[k].pts;
 valve('V-1601',E.F0.x,b1+2.42,0,'v');valve('V-1602',E.F0.x+.55,b1+.45,0,'h');valve('V-1701',E.F1.x,b1+2.42,0,'v');valve('V-1702',E.F1.x+.8,b1+.45,0,'h');
 for(const [k,id] of[['V-1603','F0'],['V-1703','F1']]){const x=E[id].x;cy(.04,.04,.5,SSm,x,b1+.36,.25,null,10).rotation.x=Math.PI/2;valve(k,x,b1+.36,.42,'h');W3.mv[k].lv.parent.rotation.y=Math.PI/2;cy(.04,.04,.2,SSm,x,b1+.26,.62,null,10);cy(.14,.07,.14,GRY,x,b1+.07,.62,null,14)}
 {const p=F('R1')[3];valve('V-2001',p.x,b1+2.15,p.z,'v')}{const p=F('Z1f')[0];valve('V-2003',p.x+.2,p.y,p.z,'h')}
 {const p=F('R3')[3];valve('V-2101',p.x,b1+2.8,p.z-.1,'v')}
 valve('V-1501',E.D1.x,b3+.3,E.D1.z,'v');valve('V-9001',15.8,1.82,-3.2,'v',RED);valve('V-3021',11.05,1.25,-2.4,'h');
 cy(.03,.03,.9,sm(0x4f8f5f),11.05,.8,-2.4,null,8);cy(.03,.03,.7,sm(0x4f8f5f),10.7,1.25,-2.4,null,8).rotation.z=Math.PI/2;
 // --- pinze di terra: avvolgicavo giallo-verde, pinza rossa, cavo
 const gnd=(k,x,y,z,tx,ty,tz)=>{bx(.05,y-FLY[HSfl(y)],.05,GRY,x,(y+FLY[HSfl(y)])/2,z);bx(.22,.22,.1,GY,x,y,z);plane(signTex('⏚','#7fb23a','#111',96,96),.12,.12,x,y,z+.055,0);
  const cl=bx(.07,.12,.05,RED,x,y-.2,z+.05);const geo=new THREE.BufferGeometry().setFromPoints([V3(x,y-.1,z),V3(x,y-.2,z+.05)]);const ln=new THREE.Line(geo,new THREE.LineBasicMaterial({color:0x5c8f1f}));scene.add(ln);
  W3.gnd[k]={cl,ln,home:V3(x,y-.2,z+.05),to:V3(tx,ty,tz),a:V3(x,y-.1,z)}};
 const HSfl=y=>y>=b3?3:y>=b2?2:y>=b1?1:0;
 gnd('DRUM',-10.75,b0+1.1,1.55,-11.3,b0+.8,2.18);
 for(const id of['CS1','CS2']){const s=VIS[id];if(s)gnd(id,s.x-.75,b3+1.15,s.z+.55,s.x-.3,b3+.75,s.z+.42)}
 gnd('Z1',E.Z1.x-1.6,b1+1.1,1.15,E.Z1.x-1.15,b1+.55,1.25);gnd('S1',E.S1.x-2.25,b0+1.1,1.75,E.S1.x-1.6,b0+.75,1.55);
 // --- contenitore del grezzo sotto lo scarico di Z1
 {const g=new THREE.Group();g.position.set(E.Z1.x-1.15,b1,1.25);scene.add(g);bx(.6,.06,.6,sm(0x9a7a4e,{roughness:.9}),0,.03,0,g);cy(.26,.24,.62,sm(0x2a5ea8,{roughness:.4,metalness:.3}),0,.37,0,g,22);const ck=cy(.24,.24,.05,sm(0xf4f2ea,{roughness:.9}),0,.64,0,g,22);W3.props.bagZ1=g;W3.props.bagZ1k=ck;g.visible=false}
 // --- pannelli locali sul lato operatore
 const scr=cvT(256,160,(x,w,h)=>{x.fillStyle='#0d1a24';x.fillRect(0,0,w,h);x.fillStyle='#1f8a4c';x.fillRect(12,12,60,18);x.fillStyle='#9fb6c8';x.font='700 20px Arial';x.fillText('HMI',84,28);x.strokeStyle='#5d7a90';x.lineWidth=3;x.strokeRect(20,48,90,90);x.fillStyle='#8fb3d9';x.fillRect(22,96,86,40);x.fillStyle='#e8edf1';for(let i=0;i<4;i++)x.fillRect(128,52+i*22,104,14)});
 W3.pan={};for(const id of PANELS){const p=panPos(id);const g=new THREE.Group();g.position.set(p.x,FLY[p.fl],p.z);scene.add(g);bx(.06,1.0,.06,GRY,0,.5,0,g);const hd=bx(.46,.34,.1,sm(0xd8dde1,{roughness:.5}),0,1.18,0,g);hd.rotation.x=-.25;const s=plane(scr,.38,.24,0,1.19,.062,0,g);s.rotation.x=-.25;plane(signTex(id,'#16191c','#fff',192,72),.2,.075,0,.93,.04,0,g);W3.pan[id]=g}
 // --- punti di prelievo campioni
 for(const id of['HY1','R1','T1']){const p=smpPos(id);cy(.025,.025,.3,SSm,p.x,p.y,p.z-.12,null,8).rotation.x=Math.PI/2;mk(new THREE.SphereGeometry(.05,12,10),SSm,p.x,p.y,p.z);cy(.035,.03,.1,sm(0x8a4b12,{transparent:true,opacity:.8,roughness:.2}),p.x,p.y-.11,p.z,null,10)}
 // --- montacarichi: cabina e pulsantiere
 {const lx=-15.4,lz=5.6;const cab=new THREE.Group();scene.add(cab);bx(1.5,.08,1.5,GRY,0,.04,0,cab);for(const [a,b] of[[-.72,-.72],[.72,-.72],[-.72,.72],[.72,.72]])bx(.05,2.1,.05,YEL,a,1.05,b,cab);bx(1.5,.05,1.5,GRY,0,2.12,0,cab);cab.position.set(lx,0,lz);W3.props.cab=cab;
  for(let f=0;f<4;f++){bx(.16,.26,.06,YEL,lx+.95,FLY[f]+1.25,4.58);mk(new THREE.SphereGeometry(.03,10,8),sm(0x1f8a4c,{emissive:0x0a4020}),lx+.95,FLY[f]+1.3,4.54);plane(signTex(t('MONTACARICHI')+' · '+f,'#16191c','#fff',512,96),.9,.17,lx,FLY[f]+2.25,4.62,Math.PI)}}
 // --- spogliatoio: pareti, armadietti, panca
 {const WL=sm(0xe7ebee,{roughness:.8}),LK=sm(0x6f8aa3,{metalness:.3,roughness:.5});bx(.1,3,4.2,WL,13.2,1.5,10.3);bx(.1,3,4.2,WL,17.2,1.5,10.3);bx(4.1,3,.1,WL,15.2,1.5,12.4);bx(.8,3,.1,WL,13.6,1.5,8.2);
  /* placeholder lockers and bench: grouped so the art pass (sim/art-spog.js) can replace them */
  const SG=new THREE.Group();scene.add(SG);W3.props.spogLegacy=SG;for(let i=0;i<7;i++){bx(.5,1.9,.45,LK,13.6+i*.53,.95,12.1,SG);bx(.02,.3,.02,BLK,13.78+i*.53,1.1,11.86,SG)}bx(2.2,.06,.4,sm(0x9a7a4e,{roughness:.8}),15.2,.45,10.9,SG);for(const a of[14.3,16.1])bx(.06,.45,.36,GRY,a,.22,10.9,SG);
  plane(signTex(t('DPI obbligatori oltre questa porta'),'#1d5fb0','#fff',1024,128),2.4,.3,15.6,2.45,8.27,0);bx(4.1,.06,4.3,sm(0xb9c1c8,{roughness:.7}),15.2,.03,10.3)}
 // --- pareti di fondo di laboratorio e sala controllo: solo in prima persona
 {const g=new THREE.Group();scene.add(g);W3.props.fpOnly=g;const WL=sm(0xe7ebee,{roughness:.8});bx(1.4,3,.08,WL,-1.5,1.5,12.24,g);bx(1.4,3,.08,WL,2.1,1.5,12.24,g);plane(signTex(t('Accettazione campioni'),'#2f5d8a','#fff',768,128),1.9,.3,.3,2.5,12.3,0,g);
  bx(2.6,3,.08,WL,5.5,1.5,12.24,g);bx(2.6,3,.08,WL,9.9,1.5,12.24,g);bx(7,.5,.08,WL,7.7,2.75,12.24,g);plane(signTex(t('Sala controllo'),'#16191c','#fff',768,128),1.9,.3,7.7,2.75,12.3,0,g)}
 // --- carrello dell'operatore
 {const g=new THREE.Group();scene.add(g);bx(.6,.05,.9,GRY,0,.2,0,g);for(const [a,b] of[[-.25,-.38],[.25,-.38],[-.25,.38],[.25,.38]])cy(.06,.06,.05,BLK,a,.07,b,g,10).rotation.z=Math.PI/2;for(const a of[-.27,.27])bx(.03,.8,.03,GRY,a,.6,.43,g);bx(.57,.03,.03,GRY,0,1.0,.43,g);
  const ld=new THREE.Group();g.add(ld);W3.props.cart=g;W3.props.cartLoad=ld;g.visible=false}
 // --- pallet fuori posto (evento: lotto in quarantena tra i rilasciati)
 {const g=new THREE.Group();g.position.set(-5.4,0,10.9);scene.add(g);bx(1.2,.14,.8,sm(0x9a7a4e,{roughness:.9}),0,.07,0,g);for(let i=0;i<6;i++)bx(.5,.18,.36,sm(0xe8e2cf,{roughness:.9}),-.26+(i%2)*.52,.23+Math.floor(i/2)*.19,0,g);lotLabel('PNP-2312','p-Nitrofenolo',g,0,.62,.43,0,.4);g.visible=false;W3.props.mis=g}
 // --- faro per il punto da raggiungere
 {const g=new THREE.Group();scene.add(g);const m=new THREE.MeshBasicMaterial({color:0xf2c200,transparent:true,opacity:.28,depthWrite:false});mk(new THREE.CylinderGeometry(.06,.06,2.4,10,1,true),m,0,1.4,0,g).castShadow=false;const d=mk(new THREE.OctahedronGeometry(.11),new THREE.MeshBasicMaterial({color:0xf2c200}),0,.25,0,g);d.castShadow=false;W3.props.beacon=g;W3.props.bdia=d;g.visible=false}
 // --- luci dei vetri spia
 W3.sgl=new THREE.PointLight(0xfff1d0,0,5.5,1.6);scene.add(W3.sgl);
 // --- lampeggiante e sirena di reparto
 {const m=sm(0xff5a1f,{emissive:0x000000});W3.props.beac=[];for(const [x,y,z] of[[-8,b2+3.0,-3.9],[8,b1+3.0,-3.9],[12,b0+3.0,-3.9],[7.7,2.7,7.9]]){const b=mk(new THREE.SphereGeometry(.12,12,10),m,x,y,z);b.castShadow=false;W3.props.beac.push(b)}W3.props.beacM=m}
}
/* posizioni dei punti interattivi sul lato operatore (+z) di ogni apparecchio */
function panPos(id){const v=E[id],o=FRONT[v.type](v);return {x:v.x+(v.type==='reac'?v.R+.25:v.type==='dry'?1.1:v.type==='nut'?1.3:v.type==='cent'?1.3:.75),z:(v.z||0)+o-.55,fl:v.fl}}
function smpPos(id){const v=E[id];if(id==='T1')return {x:v.x-.75,y:FLY[0]+1.15,z:.75,fl:0};return {x:v.x+.25,y:FLY[2]+1.15,z:v.R+.42,fl:2}}
function buildHS(){const A=(id,fl,x,y,z,ic,lbl,o)=>{const h=Object.assign({id,fl,x,y:FLY[fl]+y,z,ic,lbl},o||{});HS.push(h);HSI[id]=h;return h};
 A('ppe',0,15.3,1.35,11.85,'ppe',()=>t('Armadietto DPI'));
 A('dcs',0,8.0,1.2,10.3,'dcs',()=>t('Stazione DCS'));A('util',0,6.05,1.2,10.3,'eye',()=>t('Pagina “Servizi”'));
 A('lab',0,.3,1.05,12.05,'lab',()=>t('Accettazione campioni'));
 const rk=[[-6.55,.69,'PNP-2311'],[-4.25,.69,'AA-2310'],[-6.55,2.09,'CA-2310'],[-4.25,2.09,'DIT-2308'],[-6.55,3.49,'APAP-2310'],[-4.25,3.49,'CAT-2309']];
 rk.forEach(([x,y,c])=>A('lot:'+c,0,x,y,13.05,'tag',()=>c));
 A('lot:PNP-2312',0,-12.5,1.2,13.45,'tag',()=>'PNP-2312',{dyn:()=>FLD.anom.lotMis==='PNP-2312'&&!(FLD.fix.lotMis&&FLD.fix.lotMis.st==='done')?{x:-5.4,y:.62,z:11.35}:null});
 A('lot:CA-2305',0,-12.0,1.2,13.45,'tag',()=>'CA-2305');A('lot:AA-2311',0,-11.0,1.2,13.45,'tag',()=>'AA-2311');A('lot:DIT-2310',0,-9.1,.9,13.3,'tag',()=>'DIT-2310');
 A('bal',0,-13.5,1.0,-.5,'scale',()=>t('Bilancia WB1'));A('hood',0,-12.25,1.4,.9,'sw',()=>t('Aspirazione della cabina'));A('cal:WB1',0,-14.0,1.25,-.55,'cal',()=>t('Bollino di taratura'));
 A('drum',0,-11.3,1.05,2.05,'drum',()=>t('Fusto di anidride acetica → D1'),{vis:()=>!!FLD.flags.drumAt||!!W.Ac2O});A('gnd:DRUM',0,-10.75,1.0,1.6,'gnd',()=>t('Pinza di terra'));
 A('mv:V-9001',0,15.8,1.82,-2.85,'valve',()=>'V-9001');A('mv:V-3021',0,11.05,1.25,-2.05,'valve',()=>'V-3021');A('vp',0,10.2,1.0,-1.9,'sw',()=>t('Gruppo vuoto VP1'));
 for(const id in E){const g=ENV.tags[id];if(g)A('tag:'+id,E[id].fl,g.pos.x,g.pos.y-FLY[E[id].fl],g.pos.z+.03,'tag',()=>t('Cartellino')+' '+id)}
 for(const id of PANELS){const p=panPos(id);A('pan:'+id,p.fl,p.x,1.2,p.z+.08,'dcs',()=>t('Pannello locale')+' '+id)}
 for(const id of['HY1','R1','R2','R3']){const v=E[id];A('sg:'+id,2,v.x-.95,1.25,v.R+.5,'eye',()=>t('Vetro spia')+' '+id)}
 A('sg:N1',1,E.N1.x-.9,1.5,1.25,'eye',()=>t('Vetro spia')+' N1');A('sg:Z1',1,E.Z1.x+.15,1.6,1.0,'eye',()=>t('Vetro spia')+' Z1');A('sg:T1',0,E.T1.x+.6,1.6,1.3,'eye',()=>t('Vetro spia')+' T1');
 for(const id of['HY1','R1','T1']){const p=smpPos(id);A('smp:'+id,p.fl,p.x,p.y-FLY[p.fl],p.z,'smp',()=>t('Presa campione')+' '+id)}
 A('smp:Z1',1,E.Z1.x-1.15,.85,1.5,'smp',()=>t('Campione del grezzo'),{vis:()=>F.crudeKg>0});A('smp:S1',0,E.S1.x-1.4,1.05,1.6,'smp',()=>t('Campione QC dai fusti'),{vis:()=>!!F.drums});
 A('saf:HY1',2,E.HY1.x-1.45,1.5,.6,'eye',()=>t('Dispositivi di sicurezza HY1'));A('cal:HY1',2,ENV.tags.HY1.cal.x,ENV.tags.HY1.cal.y-FLY[2],ENV.tags.HY1.cal.z+.04,'cal',()=>t('Bollino di taratura'));
 A('cal:R1',2,ENV.tags.R1.cal.x,ENV.tags.R1.cal.y-FLY[2],ENV.tags.R1.cal.z+.04,'cal',()=>t('Bollino di taratura'));A('cal:N1',1,ENV.tags.N1.cal.x,ENV.tags.N1.cal.y-FLY[1],ENV.tags.N1.cal.z+.04,'cal',()=>t('Bollino di taratura'));
 A('seed',2,E.R3.x-1.6,1.0,1.75,'bag',()=>t('Bocchello di carico di R3'));
 A('mv:V-1601',1,E.F0.x,2.2,.2,'valve',()=>'V-1601');A('mv:V-1602',1,E.F0.x+.55,.5,.25,'valve',()=>'V-1602');A('mv:V-1603',1,E.F0.x-.25,.5,.62,'valve',()=>'V-1603');A('cat:F0',1,E.F0.x-.6,.9,.55,'bag',()=>t('Scarico del catalizzatore esausto'),{vis:()=>ST[SIM.stepI]&&ST[SIM.stepI].ph==='J'});
 A('mv:V-1701',1,E.F1.x,2.2,.2,'valve',()=>'V-1701');A('mv:V-1702',1,E.F1.x+.8,.5,.25,'valve',()=>'V-1702');A('mv:V-1703',1,E.F1.x-.25,.5,.62,'valve',()=>'V-1703');A('insp:F1',1,E.F1.x+.2,1.5,.62,'eye',()=>t('Cartucce di F1'));
 A('sg:F1',1,E.F1.x+.45,.75,.4,'eye',()=>t('Spia sul filtrato di F1'));
 {const p=FLOWS.R1.pts[3];A('mv:V-2001',1,p.x+.05,2.0,p.z+.25,'valve',()=>'V-2001')}{const p=FLOWS.Z1f.pts[0];A('mv:V-2003',1,p.x+.2,.7,p.z+.25,'valve',()=>'V-2003')}
 A('insp:Z1',1,E.Z1.x-.3,1.75,.95,'eye',()=>t('Tela e coperchio di Z1'));A('bag:Z1',1,E.Z1.x-1.15,.75,1.25,'bag',()=>t('Contenitore del grezzo'));A('gnd:Z1',1,E.Z1.x-1.6,1.0,1.2,'gnd',()=>t('Pinza di terra'));
 {const p=FLOWS.R3.pts[3];A('mv:V-2101',1,p.x,2.3,p.z+.25,'valve',()=>'V-2101')}A('insp:N1',1,E.N1.x+.2,1.2,1.2,'eye',()=>t('Fondo filtrante e porta di N1'));
 A('insp:S1',0,E.S1.x+.1,1.4,.55,'eye',()=>t('Rete del setaccio S1'));A('drums',0,E.S1.x-1.4,.95,1.35,'scale',()=>t('Fusti del prodotto'));A('gnd:S1',0,E.S1.x-2.25,1.0,1.8,'gnd',()=>t('Pinza di terra'));
 A('mv:V-1501',3,E.D1.x,.45,E.D1.z+.3,'valve',()=>'V-1501');
 for(const id of['CS1','CS2']){const s=VIS[id];if(s){A('cs:'+id,3,s.x,1.45,s.z+.6,'bag',()=>t('Stazione di carico')+' '+id);A('gnd:'+id,3,s.x-.75,1.05,s.z+.6,'gnd',()=>t('Pinza di terra'))}}
 for(let f=0;f<4;f++)A('lift:'+f,f,-14.45,1.3,4.25,'lift',()=>t('Montacarichi'));
}
function hsDyn(){ // punti che compaiono e scompaiono: disordine, colleghi
 for(const m of FLD.mess){const id='mess:'+m.id;if(!HSI[id]){const h={id,fl:m.fl,x:m.x,y:FLY[m.fl]+.45,z:m.z,ic:'broom',lbl:()=>t(MESS[m.type].n),vis:()=>!m.fixed};HS.push(h);HSI[id]=h}}
 for(const id in NPC){const k='npc:'+id,n=NPC[id];if(!HSI[k]){const h={id:k,fl:n.fl,x:n.x,y:n.y+1.75,z:n.z,ic:'talk',npc:1,lbl:()=>id==='isp'?shiftName():id==='trainer'?'Alex · Ausbilderin':t('Collega OP2'),vis:()=>n.vis&&!n.path.length};HS.push(h);HSI[k]=h}const h=HSI[k];h.fl=n.fl;h.x=n.x;h.y=n.y+1.75;h.z=n.z}}

/* ---------- stato fisico → grafica ---------- */
function buildMess(m){const g=new THREE.Group();g.position.set(m.x,FLY[m.fl],m.z);scene.add(g);const k=m.type;
 if(k==='sacco'){const b=bx(.55,.05,.4,sm(0xe8e2cf,{roughness:.95}),0,.03,0,g);b.rotation.y=.5;bx(.3,.03,.3,sm(0xd9d0b5,{roughness:.95}),.2,.06,.1,g).rotation.y=-.4}
 else if(k==='tubo'){const p=new THREE.CatmullRomCurve3([V3(-.8,.04,0),V3(-.3,.04,.35),V3(.2,.04,-.3),V3(.8,.04,.1)]);mk(new THREE.TubeGeometry(p,24,.035,8),sm(0x2c2f33,{roughness:.6}),0,0,0,g)}
 else if(k==='pozza'){const p=mk(new THREE.CircleGeometry(.5,24),new THREE.MeshStandardMaterial({color:0x9fc2dd,transparent:true,opacity:.55,roughness:.05,metalness:.2}),0,.012,0,g);p.rotation.x=-Math.PI/2;p.scale.set(1,.7,1);p.castShadow=false}
 else if(k==='etich'){const p=plane(labTex(t('IN USO'),'#2d6fb4','#fff',['Ibuprofen','Charge LP-0457','']),.26,.17,0,.012,0,0,g);p.rotation.x=-Math.PI/2;p.rotation.z=.6}
 else if(k==='estint'){bx(1.2,.14,.8,sm(0x9a7a4e,{roughness:.9}),0,.07,0,g);for(let i=0;i<4;i++)bx(.5,.3,.36,sm(0xc9b48c,{roughness:.9}),-.27+(i%2)*.54,.29+Math.floor(i/2)*.31,0,g)}
 else if(k==='fusto'){cy(.29,.29,.88,sm(0x2a5ea8,{roughness:.4,metalness:.3}),0,.44,0,g,22);cy(.27,.27,.02,sm(0xf4f2ea,{roughness:.9}),0,.86,0,g,22);const l=cy(.3,.3,.03,sm(0x2a5ea8,{roughness:.4,metalness:.3}),.5,.02,.2,g,22)}
 W3.mess[m.id]=g}
function worldSync(dt){
 for(const k in W3.mv){const v=W3.mv[k];if(v.hold)continue;const on=mvOpen(k),tg=(v.dir==='v'?Math.PI/2:0)+(on?0:Math.PI/2);v.a+=(tg-v.a)*Math.min(1,dt*10);v.lv.rotation.z=v.a}
 for(const k in W3.gnd){const g=W3.gnd[k];if(g.hold)continue;const on=!!FLD.gnd[k],p=on?g.to:g.home;g.cl.position.lerp(p,Math.min(1,dt*8));g.ln.geometry.setFromPoints([g.a,g.cl.position]);g.ln.geometry.attributes.position.needsUpdate=true}
 for(const m of FLD.mess){if(!W3.mess[m.id])buildMess(m);W3.mess[m.id].visible=!m.fixed}
 const P=W3.props;P.bagZ1.visible=!!FLD.flags.bagZ1&&!cartHas('crude')&&!(atSt('CS2','crude')||CHD.crude!=null);P.bagZ1k.visible=F.crudeKg>0;P.mis.visible=FLD.anom.lotMis==='PNP-2312'&&!(FLD.fix.lotMis&&FLD.fix.lotMis.st==='done');
 P.fpOnly.visible=VIEW==='fp';
 // carrello: oggetto del mondo (sim/cart.js + sim/interact.js), non più incollato davanti alla telecamera
 if(typeof cartSync==='function')cartSync(dt);
 // materiali alle stazioni di carico
 if(FLD.on){const vis=(st,k,c)=>{if(st&&st.o[k])st.o[k].visible=c};vis(MFX.ST1,'pNP',!!atSt('CS1','pNP')&&CHD.pNP==null);vis(MFX.ST1,'cat',!!atSt('CS1','cat')&&CHD.cat==null);vis(MFX.ST2,'crude',!!atSt('CS2','crude')&&CHD.crude==null);vis(MFX.ST2,'dit',!!atSt('CS2','dit')&&CHD.dit==null);vis(MFX.ST2,'carb',!!atSt('CS2','carb')&&CHD.carb==null);vis(MFX.ST3,'seed',!!atSt('R3','seed')&&!(CHD.seed>0));
  for(const s of[MFX.ST1,MFX.ST2])if(s)s.g.visible=Object.values(s.o).some(o=>o.visible);if(MFX.ST3)MFX.ST3.g.visible=MFX.ST3.o.seed.visible;
  if(MFX.drum)MFX.drum.visible=!!FLD.flags.drumAt;if(VIS.WB1&&VIS.WB1.bins)for(const k in VIS.WB1.bins)VIS.WB1.bins[k].visible=!!cartHas('pes',k)&&roomOf(PL)==='prod'&&Math.hypot(PL.x+13.5,PL.z-.5)<3}
 // faro
 const h=W3.way?HSI[W3.way]:null;P.beacon.visible=false;if(h){const q=hsPos(h);P.beacon.children[0].visible=false;P.beacon.visible=false;/* V3: spinning diamond retired; goal = floor ring + interaction prompt */P.beacon.position.set(q.x,FLY[h.fl],q.z);P.bdia.position.y=q.y-FLY[h.fl]+.42+Math.sin(W3.t*3)*.06;P.bdia.rotation.y=W3.t*2}
 // lampeggianti quando c'è un allarme non confermato
 const al=typeof pUnack==='function'&&(pUnack()>0||ALM.some(a=>!a.ack));P.beacM.emissive.setHex(al&&Math.floor(W3.t*2.5)%2?0xff3a00:0x000000);
 // montacarichi
 if(!PL.lift)P.cab.position.y+=(FLY[PL.fl]-P.cab.position.y)*Math.min(1,dt*2)}
const hsPos=h=>{const d=h.dyn?h.dyn():null;return d?{x:d.x,y:d.y,z:d.z}:h};

/* ---------- comandi ---------- */
function worldInput(){const cv=$('#c');let drag=null;
 addEventListener('keydown',e=>{const tg=e.target;if(tg&&(/INPUT|TEXTAREA|SELECT/.test(tg.tagName)))return;if(!gmBlocked()&&/^(KeyE|Enter|Space)$/.test(e.code)&&typeof hsActionFocus==='function')W3.foc=hsActionFocus();if(typeof hxKey==='function'&&hxKey(e))return;if(gmBlocked()){if(e.code==='Escape')gmEsc();return}
  if(e.code==='Tab'&&!e.shiftKey&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&typeof gmTabKey==='function'&&gmTabKey(e))return;if(e.code==='KeyE'||e.code==='Enter'||e.code==='Space'){e.preventDefault();if(!e.repeat)hsUse();return}if(e.code==='KeyM'){setView(VIEW==='fp'?'orbit':'fp');return}if(e.code==='KeyT'&&!e.repeat){gmPhone();return}if(e.code==='KeyH'&&!e.repeat&&typeof gmHelp==='function'){gmHelp();return}if(e.code==='Escape'){gmEsc();return}
  if(/^(Key[WASD]|Arrow|Shift)/.test(e.code)){KEYS[e.code]=1;if(e.code.startsWith('Arrow'))e.preventDefault()}});
 addEventListener('keyup',e=>{delete KEYS[e.code];if(typeof hxKeyUp==='function')hxKeyUp(e)});addEventListener('blur',()=>{for(const k in KEYS)delete KEYS[k]});
 cv.addEventListener('pointerdown',e=>{if(VIEW!=='fp'||FPC.lock||gmBlocked())return;if(typeof hxDown==='function'&&hxDown(e))return;drag={x:e.clientX,y:e.clientY,id:e.pointerId,m:0};try{cv.setPointerCapture(e.pointerId)}catch(x){}});
 cv.addEventListener('pointermove',e=>{if(!drag||VIEW!=='fp')return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.m+=Math.abs(dx)+Math.abs(dy);const k=(e.pointerType==='touch'?.006:.0042)*FPC.sens;fpLook(-dx*k,-dy*k)});
 const up=()=>{drag=null};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
 cv.addEventListener('wheel',e=>{if(VIEW==='fp')e.preventDefault()},{passive:false});
 // joystick per il tocco
 const jy=$('#joy');if(matchMedia('(pointer:coarse)').matches)jy.hidden=false;let jt=null;const jm=e=>{const r=jy.getBoundingClientRect(),tt=[...e.touches].find(q=>q.identifier===jt);if(!tt)return;let x=(tt.clientX-r.left-r.width/2)/(r.width/2),y=(tt.clientY-r.top-r.height/2)/(r.height/2);const d=Math.hypot(x,y);if(d>1){x/=d;y/=d}W3.joy.x=x;W3.joy.y=y;jy.firstChild.style.transform=`translate(${x*34}px,${y*34}px)`;e.preventDefault()};
 jy.addEventListener('touchstart',e=>{jt=e.changedTouches[0].identifier;jm(e)},{passive:false});jy.addEventListener('touchmove',jm,{passive:false});const je=()=>{jt=null;W3.joy.x=W3.joy.y=0;jy.firstChild.style.transform=''};jy.addEventListener('touchend',je);jy.addEventListener('touchcancel',je);
 $('#prompt').onclick=()=>hsUse();$('#way').onclick=()=>gmGoWay()}
function plMove(dt){if(PL.lift||PL.sg||PL.lock>0){PL.lock=Math.max(0,PL.lock-dt);PL.mv=0;return}
 let f=0,s=0;if(KEYS.KeyW||KEYS.ArrowUp)f+=1;if(KEYS.KeyS||KEYS.ArrowDown)f-=1;if(KEYS.KeyD)s+=1;if(KEYS.KeyA)s-=1;f-=W3.joy.y;s+=W3.joy.x;
 if(KEYS.ArrowLeft)fpLook(2.0*dt,0);if(KEYS.ArrowRight)fpLook(-2.0*dt,0);
 /* velocità in MOVE (sotto): passo 3,0 m/s, passo svelto 4,7 m/s solo fuori dal reparto; in reparto e sulle scale Shift non fa correre (avviso), carrello pesante -20 %; la velocità
    sale e scende in circa 0,15 s e lungo i muri si scivola (la parte della velocità contro il muro si annulla) */
 const run=KEYS.ShiftLeft||KEYS.ShiftRight,noRun=FLD.loc==='prod'||PL.st!=null,v=(run&&!noRun?MOVE.fast:MOVE.walk)*(cartHeavy()?.8:1),m=Math.hypot(f,s);if(m>1){f/=m;s/=m}
 if(run&&noRun&&m>.01)moveNoRunHint();
 const fx=-Math.sin(PL.ry),fz=-Math.cos(PL.ry),rx=Math.cos(PL.ry),rz=-Math.sin(PL.ry),tx=(fx*f+rx*s)*v,tz=(fz*f+rz*s)*v,k=1-Math.exp(-dt/(m>.01?.055:.04));
 PL.vx=(PL.vx||0)+(tx-(PL.vx||0))*k;PL.vz=(PL.vz||0)+(tz-(PL.vz||0))*k;if(m<.01&&Math.hypot(PL.vx,PL.vz)<.05){PL.vx=PL.vz=0;PL.mv=0;if(PL.st==null)return}
 let dx=PL.vx*dt,dz=PL.vz*dt;PL.mv=Math.hypot(PL.vx,PL.vz);
 /* sulla scala si sale più piano che in piano (MOVE.stair); ingresso e uscita senza salti: la posizione lungo la scala parte da
    dove sei e può uscire un poco da 0..1 sul pianerottolo (recupero di 2985c1e, hotfix scale) */
 if(PL.st!=null){const S=STAIRS[PL.st],al=dz*S.dir,mg=Math.hypot(dx,dz);/* owner P0 2026-12-10: intent within ~70 deg of the flight counts at full pace (looking aside no longer halves the climb) */
  PL.ss+=(Math.abs(al)>=.34*mg?Math.sign(al)*mg:al)*MOVE.stair/6.6;PL.x+=(S.sx-PL.x)*Math.min(1,dt*6);PL.z=S.za+(S.zb-S.za)*PL.ss;PL.y=FLY[S.f]+4.5*clamp(PL.ss,0,1);
  if(PL.ss<-.0615){PL.st=null;PL.fl=S.f;PL.y=FLY[S.f]}else if(PL.ss>1.12){PL.st=null;PL.fl=S.f+1;PL.y=FLY[S.f+1]}return}
 // (senza comando si prosegue solo per inerzia)
 // ingresso sulle scale
 /* owner P0 2026-12-10: the whole flight width enters (0.62 half-width + 0.3 body radius: no invisible wall at the first step, the landings at the
    feet are only 0.7 m deep); where two flights meet on a landing the one whose centre line is nearest wins */
 if(m>=.01){let S=null,up=false,best=9;for(const Q of STAIRS){const lx=Math.abs(PL.x-Q.sx);if(lx>.9||lx>=best)continue;
   const u=PL.fl===Q.f&&(PL.z-Q.za)*Q.dir>-.75&&(PL.z-Q.za)*Q.dir<.05&&tz*Q.dir>.05,d=PL.fl===Q.f+1&&(PL.z-Q.zb)*Q.dir<.75&&(PL.z-Q.zb)*Q.dir>-.05&&tz*Q.dir<-.05;
   if(u||d){S=Q;up=u;best=lx}}
  if(S){if(cartHeavy()){if(!W3.stw||W3.t-W3.stw>4){W3.stw=W3.t;toast(typeof cartStairsHint==='function'?cartStairsHint():t('Con il carrello non si usano le scale: prendi il montacarichi'))}}else{PL.st=S.f;PL.ss=clamp((PL.z-S.za)/(S.zb-S.za),up?-.065:.9,up?.1:1.11);return}}}
 const q=collide(PL.x+dx,PL.z+dz,PL.fl);PL.vx=(q[0]-PL.x)/Math.max(dt,1e-4);PL.vz=(q[1]-PL.z)/Math.max(dt,1e-4);PL.x=q[0];PL.z=q[1];PL.y=FLY[PL.fl]}
function teleport(p,ry){PL.st=null;PL.x=p.x;PL.z=p.z;PL.fl=p.fl;PL.y=FLY[p.fl];if(ry!=null)PL.ry=ry;PL.pt=0;const q=collide(PL.x,PL.z,PL.fl);PL.x=q[0];PL.z=q[1]}
function liftRide(fl){if(fl===PL.fl||PL.lift)return;PL.lift={y0:PL.y,y1:FLY[fl],fl,k:0};PL.x=-15.4;PL.z=5.3;PL.ry=0;if(typeof sfx==='function')sfx('lift')}
/* ---------- first-person controls (BIO-03, Graphics) ----------
   MOVE: walking speeds in m/s (contract §7: walk 3.0 m/s real time at any FPS ≥ 5). Faster walk (Shift) only outside production; in production
   and on stairs Shift does not make you run (a short hint says why). Stairs are climbed at 70 % of the walking pace.
   FPC: pointer-lock mouse look (click the 3D view to capture the mouse, Esc releases it; drag-to-look stays as fallback and
   for touch), sensitivity, field of view, reduced motion (no head bob), and smoothing of camera turns that come from code
   (guide turns, trainer, re-spawn) instead of instant snaps. Settings: localStorage bio-mouse (sensitivity factor, 0.3..3),
   bio-mouse-inv=1 (invert Y), or URL ?mouse=1.4 */
const MOVE={walk:3.0,fast:4.7,stair:.7};
const FPC={lock:false,want:false,fov:62,sens:1,inv:false,calm:false,off:{ry:0,pt:0},last:null,inDy:0,inDp:0,hintT:0,lockT:0};
{try{const q=new URLSearchParams(location.search),v=+(q.get('mouse')||localStorage.getItem('bio-mouse')||1);FPC.sens=clamp(v||1,.3,3);FPC.inv=localStorage.getItem('bio-mouse-inv')==='1'}catch(e){}
 try{const mq=matchMedia('(prefers-reduced-motion: reduce)');FPC.calm=mq.matches;mq.addEventListener&&mq.addEventListener('change',e=>{FPC.calm=e.matches})}catch(e){}}
function moveNoRunHint(){if(W3.t-FPC.hintT<20)return;FPC.hintT=W3.t;toast(acL('Nel reparto e sulle scale non si corre','Im Betrieb und auf Treppen wird nicht gerannt'))}
/* look input: every change of yaw/pitch made by the player is counted here, so that what remains is a change made by code */
/* camLookAt (contract §2 rule 1): a gentle suggestion where to look (trainer speaking); dt-based, yields to the player (no auto-turn
   while mouse/keys moved the view in the last 1.5 s or the player walks), none with reduced motion. Call it every frame/tick while wanted. */
function fpLookHint(x,z){FPC.hint={x,z,t:performance.now()}}
function camLookAt(t){if(t&&t.x!=null)fpLookHint(t.x,t.z)}
function fpHintTick(dt){const h=FPC.hint;if(!h||performance.now()-h.t>600){FPC.hint=null;return}if(FPC.calm||performance.now()-(FPC.inT||0)<1500||PL.mv>.2||PL.sg||PL.lift||(typeof HX!=='undefined'&&HX.mode!=='idle'))return;
 let d=Math.atan2(-(h.x-PL.x),-(h.z-PL.z))-PL.ry;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;if(Math.abs(d)<.05)return;PL.ry+=d*(1-Math.exp(-dt/.7))}
function fpLook(dy,dp){if(Math.abs(dy)>1e-5||Math.abs(dp)>1e-5)FPC.inT=performance.now();PL.ry+=dy;const p0=PL.pt;PL.pt=clamp(PL.pt+dp,-1.25,1.25);FPC.inDy+=dy;FPC.inDp+=PL.pt-p0}
/* camera aim = logical aim (PL.ry/PL.pt, used by targeting) minus a decaying offset: an instant turn done by code is shown as a
   quick, eased turn (~0.25 s) instead of a cut; player input is never smoothed (no lag on mouse look) */
function fpCamAim(dt){const L=FPC.last;if(L&&!PL.lift){let dy=PL.ry-L.ry-FPC.inDy,dp=PL.pt-L.pt-FPC.inDp;while(dy>Math.PI)dy-=2*Math.PI;while(dy<-Math.PI)dy+=2*Math.PI;
  if(Math.abs(dy)>.12||Math.abs(dp)>.12){FPC.off.ry+=dy;FPC.off.pt+=dp}}
 FPC.last={ry:PL.ry,pt:PL.pt};FPC.inDy=FPC.inDp=0;const k=Math.exp(-dt/.085);FPC.off.ry*=k;FPC.off.pt*=k;if(Math.abs(FPC.off.ry)<1e-4)FPC.off.ry=0;if(Math.abs(FPC.off.pt)<1e-4)FPC.off.pt=0;
 if(FPC.calm){FPC.off.ry=FPC.off.pt=0}
 return {ry:PL.ry-FPC.off.ry,pt:clamp(PL.pt-FPC.off.pt,-1.3,1.3)}}
function fpcCanLock(){const a=$('#app');return VIEW==='fp'&&typeof GM!=='undefined'&&GM.started&&!GM.over&&!gmBlocked()&&!a.classList.contains('tab-on')&&!a.classList.contains('dcs-on')&&!PL.sg}
function fpcRelease(){if(document.pointerLockElement)try{document.exitPointerLock()}catch(e){}}
/* A click on a manual object is an interaction, not a request to capture the mouse. */
function fpcClickLock(x,y){if(!fpcCanLock())return false;if(typeof HX!=='undefined'&&(HX.mode!=='idle'||HX.car||performance.now()-HX.just<700))return false;return typeof hxPick!=='function'||!hxPick(x,y,false)}
function fpcInit(){const cv=$('#c');if(!cv||!cv.requestPointerLock)return;
 const dot=document.createElement('div');dot.id='fpdot';dot.hidden=true;dot.setAttribute('aria-hidden','true');dot.style.cssText='position:fixed;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:rgba(255,255,255,.92);box-shadow:0 0 0 1.5px rgba(10,14,18,.55);pointer-events:none;z-index:6';document.body.appendChild(dot);
 const tip=document.createElement('div');tip.id='fplock';tip.hidden=true;tip.style.cssText='position:fixed;left:50%;top:58%;transform:translateX(-50%);padding:6px 12px;border-radius:8px;background:rgba(14,18,22,.72);color:#eef2f4;font:600 13px/1.3 system-ui,-apple-system,sans-serif;pointer-events:none;z-index:6;white-space:nowrap';tip.textContent=acL('Clicca nella vista per guardarti intorno col mouse · Esc libera il mouse','Klicke in die Ansicht, um dich mit der Maus umzusehen · Esc gibt die Maus frei');document.body.appendChild(tip);
 /* a click (not a drag) on the 3D view captures the mouse */
 let dn=null;cv.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button===0)dn={x:e.clientX,y:e.clientY,t:performance.now()}},true);
 cv.addEventListener('click',e=>{const d=dn;dn=null;if(FPC.lock||!d||Math.hypot(e.clientX-d.x,e.clientY-d.y)>6||!fpcClickLock(e.clientX,e.clientY))return;FPC.want=true;try{const r=cv.requestPointerLock();if(r&&r.catch)r.catch(()=>{})}catch(x){}});
 document.addEventListener('pointerlockchange',()=>{const on=document.pointerLockElement===cv;if(FPC.lock&&!on){for(const k in KEYS)delete KEYS[k];if(typeof hxCancel==='function')try{hxCancel('pointerlocklost')}catch(x){}}FPC.lock=on;FPC.lockT=performance.now();dot.hidden=!on});
 document.addEventListener('pointerlockerror',()=>{FPC.lock=false;FPC.want=false;dot.hidden=true});
 document.addEventListener('mousemove',e=>{if(!FPC.lock||VIEW!=='fp'||(typeof HX!=='undefined'&&HX.mode!=='idle'))return;let mx=e.movementX||0,my=e.movementY||0;if(performance.now()-FPC.lockT<80||Math.abs(mx)>400||Math.abs(my)>400)return;
  const k=.0022*FPC.sens;fpLook(-mx*k,-(FPC.inv?-my:my)*k)});
 /* while the mouse is captured the left button does what E does (use / hold to operate) */
 document.addEventListener('mousedown',e=>{if(!FPC.lock||e.button!==0)return;if(gmBlocked()){fpcRelease();return}e.preventDefault();const ev={code:'KeyE',key:'e',repeat:false,shiftKey:false,ctrlKey:false,altKey:false,metaKey:false,target:document.body,preventDefault(){},stopPropagation(){}};
  if(typeof hxKey==='function'&&hxKey(ev))return;hsUse()});
 document.addEventListener('mouseup',e=>{if(!FPC.lock||e.button!==0)return;if(typeof hxKeyUp==='function')hxKeyUp({code:'KeyE'})});
 addEventListener('blur',()=>{for(const k in KEYS)delete KEYS[k]});document.addEventListener('visibilitychange',()=>{if(document.hidden)for(const k in KEYS)delete KEYS[k]})}
/* every frame: release the mouse when a card, the tablet, a panel or the menu needs it; show the hint when it is free */
function fpcTick(){const dot=$('#fpdot'),tip=$('#fplock');if(!dot)return;const can=fpcCanLock();if(FPC.lock&&!can)fpcRelease();
 if(tip)tip.hidden=!(FPC.want&&!FPC.lock&&can&&matchMedia('(pointer:fine)').matches);if(dot)dot.hidden=!(FPC.lock&&can)}
function setView(v){VIEW=v;$('#app').dataset.view=v;if(!cam)return;if(v==='orbit'){ctl.enabled=true;cam.fov=38;cam.updateProjectionMatrix();const o=W3.orb||{p:V3(9,16,42),t:V3(-.5,7,0)};cam.position.copy(o.p);ctl.target.copy(o.t);cam.rotation.order='XYZ'}else{W3.orb={p:cam.position.clone(),t:ctl.target.clone()};ctl.enabled=false;cam.fov=FPC.fov;cam.updateProjectionMatrix();if(SECT)setSection(false)}
 $('#mapbtn').textContent=t(v==='fp'?'Vista impianto':'Torna in reparto');if(W3.me)W3.me.g.visible=v==='orbit'}
/* vetro spia: la telecamera entra nel recipiente */
function sightIn(id){const s=VIS[id],v=E[id];if(!s)return;PL.sg={id,ry:0,pt:0};$('#vig').hidden=false;if(typeof sfx==='function')sfx('click')}
function sightOut(){PL.sg=null;$('#vig').hidden=true;$('#vigx').hidden=true;W3.sgl.intensity=0}
function sightCam(){const id=PL.sg.id,s=VIS[id],v=E[id];let p,l;
 if(v.type==='reac'){const top=s.yt+s.h*.55;p=V3(s.x-s.R*.55,top,s.z+s.R*.5);const ly=lvlY(s,v).y;l=V3(s.x+s.R*.15,Math.min(ly,s.yt)-(tot(v.m)>1?.05:.6),s.z-s.R*.1);W3.sgl.position.set(s.x+s.R*.3,s.yt+s.h*.4,s.z-s.R*.3)}
 else if(id==='N1'){const b=FLY[1];p=V3(s.x-.45,b+2.08,.35);l=V3(s.x+.1,b+1.05,-.05);W3.sgl.position.set(s.x+.3,b+2.0,-.2)}
 else if(id==='Z1'){const b=FLY[1];p=V3(s.x+.2,b+1.72,.28);l=V3(s.x-.2,b+1.0,-.15);W3.sgl.position.set(s.x-.1,b+1.7,-.1)}
 else{const b=FLY[0];p=V3(s.x+.5,b+2.5,.35);l=V3(s.x-.1,b+1.1,-.05);W3.sgl.position.set(s.x-.2,b+2.45,-.2)}
 W3.sgl.intensity=1.6;cam.position.copy(p);cam.lookAt(l)}

/* ---------- punti interattivi: quale è a portata, segnaposto a schermo ---------- */
const ICON={ppe:'<path d="M4 14a8 8 0 0 1 16 0v2H4z"/><path d="M2 16h20"/>',dcs:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',lab:'<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/>',
 tag:'<path d="M4 4h9l7 8-7 8H4z"/><circle cx="8.5" cy="12" r="1.3"/>',scale:'<path d="M5 20h14M12 4v16M5 8h14M5 8l-2 6h4zM19 8l-2 6h4z"/>',sw:'<circle cx="12" cy="12" r="8"/><path d="M12 6v6"/>',cal:'<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',drum:'<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/>',
 gnd:'<path d="M12 3v9M5 12h14M8 16h8M10.5 20h3"/>',valve:'<path d="M3 8l9 4-9 4zM21 8l-9 4 9 4z"/><path d="M12 12V5M8 5h8"/>',smp:'<path d="M10 3h4v5l3 10a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3l3-10z"/>',bag:'<path d="M6 8h12l1 12H5z"/><path d="M9 8a3 3 0 0 1 6 0"/>',lift:'<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 10l3-3 3 3M9 14l3 3 3-3"/>',
 broom:'<path d="M14 3l-4 9M6 14l8 3-2 4H5z"/>',talk:'<path d="M4 5h16v11H9l-5 4z"/>'};
function hsVisible(h){return !h.vis||h.vis()}
function hsTick(){const el=$('#hsl');if(VIEW!=='fp'||PL.sg){W3.foc=null;$('#prompt').hidden=true;return}hsDyn();const w=R3D.domElement.clientWidth,hh=R3D.domElement.clientHeight,p=V3(0,0,0),fx=-Math.sin(PL.ry),fz=-Math.cos(PL.ry);let best=null,bs=1e9;
 const todo=typeof gmTodoHS==='function'?gmTodoHS():{};
 for(const h of HS){let m=h.el;const q=hsPos(h),dy=q.y-(PL.y+PL.eye),dx=q.x-PL.x,dz=q.z-PL.z,d=Math.hypot(dx,dz),near=Math.abs(q.y-PL.y-1.2)<2.6&&d<11&&hsVisible(h),isWay=W3.way===h.id&&!(typeof wbgSightBlocked==='function'&&wbgSightBlocked(h));
  if(!near&&!isWay){if(m)m.style.display='none';continue}
  if(!m){m=h.el=document.createElement('button');m.className='hsm';m.innerHTML=`<i><svg viewBox="0 0 24 24">${ICON[h.ic]||ICON.eye}</svg></i><span></span>`;m.onclick=e=>{e.stopPropagation();if(W3.foc===h||hsReach(h))gmUse(h.id);else if(!hsGo(h))toast(t('Avvicinati per usarlo'))};if(typeof hxMarker==='function')hxMarker(h,m);el.appendChild(m)}
  p.set(q.x,q.y,q.z).project(cam);if(p.z>1||Math.abs(p.x)>1.1||Math.abs(p.y)>1.1||!near){m.style.display='none';continue}
  /* V3 contextual markers: task targets always; anything else only within reach range AND roughly where the player looks (no floating dots everywhere) */
  const far=d>4.6,rel=!!todo[h.id]||isWay||W3.foc===h,va=d<.3?0:Math.acos(clamp((dx*fx+dz*fz)/d,-1,1)),show=rel||(!far&&va<.6);
  m.style.display=show?'':'none';m.style.transform=`translate(${(p.x+1)/2*w}px,${(1-p.y)/2*hh}px) translate(-14px,-50%)`;m.classList.toggle('far',far);m.classList.toggle('todo',!!todo[h.id]||isWay);m.classList.toggle('npc',!!h.npc);
  if(show&&!far){const sp=m.lastChild,tx=h.lbl();if(sp.textContent!==tx)sp.textContent=tx}
  if(hsReach(h)){const ang=d<.3?0:Math.acos(clamp((dx*fx+dz*fz)/d,-1,1)),sc=ang*2.2+d*.5-(todo[h.id]?.6:0);if(ang<1.05&&sc<bs){bs=sc;best=h}}}
 if(W3.foc&&W3.foc!==best&&W3.foc.el)W3.foc.el.classList.remove('foc');W3.foc=best;const pr=$('#prompt');
 if(best){best.el.classList.add('foc');const a=gmVerb(best.id);pr.hidden=false;const sig=best.id+a;if(pr.dataset.s!==sig){pr.dataset.s=sig;pr.innerHTML=`<kbd>E</kbd><span>${esc(a)}<small>${esc(best.lbl())}</small></span>`}}else pr.hidden=true}
const hsReach=h=>{const q=hsPos(h);return Math.hypot(q.x-PL.x,q.z-PL.z)<(h.npc?3.2:2.5)&&Math.abs(q.y-PL.y-1.2)<2.6};
/* dove mettersi davanti a un oggetto: un punto libero a un passo, nella stessa stanza, il più vicino a dove sei.
   Restituisce anche lo sguardo: girati verso l'oggetto, non verso il muro. */
function hsSpot(h,accept){const q=hsPos(h),fl=h.fl,rq=fl===0?roomOf({x:q.x,z:q.z,fl}):'prod',same=PL.fl===fl&&(fl>0||roomOf(PL)===rq);let best=null,bs=1e9;
 for(const strict of[true,false]){if(best)break;const candidates=[];for(const r of[1.7,1.4,2.0,1.1,2.25,.9])for(let k=0;k<16;k++){const a=k*Math.PI/8,cx=q.x+Math.sin(a)*r,cz=q.z+Math.cos(a)*r,p=collide(cx,cz,fl),mv=Math.hypot(p[0]-cx,p[1]-cz),d=Math.hypot(p[0]-q.x,p[1]-q.z);
   if(mv>.12||d<.55||d>2.4)continue;if(strict&&fl===0&&roomOf({x:p[0],z:p[1],fl})!==rq)continue;
   const sc=(same?Math.hypot(p[0]-PL.x,p[1]-PL.z)*.35:0)+Math.abs(d-1.7)*1.4;if(accept)candidates.push({p,sc});else if(sc<bs){bs=sc;best=p}}if(accept){candidates.sort((a,b)=>a.sc-b.sc);const seen=new Set();for(const {p} of candidates){const key=p.map(v=>v.toFixed(3)).join(',');if(seen.has(key))continue;seen.add(key);if(accept({x:p[0],z:p[1],fl})){best=p;break}}}}
 if(!best){if(accept)return null;best=collide(q.x,q.z,fl)}
 const dx=q.x-best[0],dz=q.z-best[1];return {x:best[0],z:best[1],fl,ry:Math.atan2(-dx,-dz),pt:clamp(Math.atan2(q.y-(FLY[fl]+PL.eye),Math.max(.4,Math.hypot(dx,dz))),-.28,.4)}}
/* tocco su un segnaposto lontano: ci vai e lo usi, senza cercare il punto giusto a mano (in esame si cammina) */
function hsGo(h){if((typeof MODE!=='undefined'&&MODE==='exam')||h.fl!==PL.fl||PL.lift||PL.sg)return false;const s=hsSpot(h);$('#fade').classList.add('on');
 setTimeout(()=>{teleport({x:s.x,z:s.z,fl:s.fl},s.ry);PL.pt=s.pt;$('#fade').classList.remove('on');setTimeout(()=>{if(hsReach(h))gmUse(h.id)},160)},240);return true}
/* Interaction focus is derived from the current world state, never a stale frame. */
function hsActionFocus(){if(gmBlocked())return null;hsDyn();const todo=typeof gmTodoHS==='function'?gmTodoHS():{},fx=-Math.sin(PL.ry),fz=-Math.cos(PL.ry);let best=null,bs=Infinity;for(const h of HS){if(h.fl!==PL.fl||!hsVisible(h)||!hsReach(h))continue;const q=hsPos(h),dx=q.x-PL.x,dz=q.z-PL.z,d=Math.hypot(dx,dz),ang=d<.3?0:Math.acos(clamp((dx*fx+dz*fz)/d,-1,1)),sc=ang*2.2+d*.5-(todo[h.id]?.6:0);if(ang<1.05&&sc<bs){best=h;bs=sc}}return best}
function hsUse(){if(gmBlocked())return;if(PL.sg){sightOut();return}const h=hsActionFocus();W3.foc=h;if(h)gmUse(h.id)}
function wayTo(id){W3.way=id&&HSI[id]?id:null}
function wayTick(){const el=$('#way'),h=W3.way?HSI[W3.way]:null;if(!h||VIEW!=='fp'||PL.sg){el.hidden=true;return}const q=hsPos(h),dx=q.x-PL.x,dz=q.z-PL.z,d=Math.hypot(dx,dz),df=h.fl-PL.fl;
 let a=Math.atan2(dx,-dz)+PL.ry;const txt=typeof gmWayText==='function'?gmWayText():h.lbl();
 if(df!==0){const tgt=cartHeavy()?HSI['lift:'+PL.fl]:null;if(tgt){a=Math.atan2(tgt.x-PL.x,-(tgt.z-PL.z))+PL.ry}else{const S=STAIRS[df>0?PL.fl:PL.fl-1],z=df>0?S.za-S.dir*.5:S.zb+S.dir*.5;a=Math.atan2(S.sx-PL.x,-(z-PL.z))+PL.ry}}
 el.hidden=false;const sig=txt+'|'+df+'|'+Math.round(d);if(el.dataset.s!==sig){el.dataset.s=sig;el.innerHTML=`<svg viewBox="0 0 24 24"><path d="M12 3l6 16-6-4-6 4z" fill="#171b1f"/></svg><span>${esc(txt)}</span><small>${df?(df>0?'▲ ':'▼ ')+t(FLOORN[h.fl])+(cartHeavy()?' · '+t('montacarichi'):' · '+t('scale')):Math.round(d)+' m'}</small>`}
 el.firstChild.style.transform=`rotate(${a}rad)`}

/* ---------- minimappa del piano ---------- */
function miniDraw(){const cv=$('#mini');if(!cv||cv.offsetParent===null)return;const x=cv.getContext('2d'),Wd=cv.width,Hd=cv.height,S=12.4,ox=18.6*S,oz=5.2*S;x.clearRect(0,0,Wd,Hd);const X=v=>ox+v*S,Z=v=>oz+v*S,fl=PL.fl;
 x.fillStyle='rgba(255,255,255,.07)';x.fillRect(X(-18),Z(-4.6),35*S,9.2*S);x.strokeStyle='rgba(255,255,255,.35)';x.lineWidth=2;x.strokeRect(X(-18),Z(-4.6),35*S,9.2*S);
 x.font='600 17px Archivo, sans-serif';x.textBaseline='middle';x.textAlign='center';
 if(fl===0){x.strokeStyle='rgba(255,255,255,.25)';x.lineWidth=1.5;for(const [a,b,c,d,n] of[[-13.3,9.6,-2.9,13.4,'ROH'],[-2.2,7.6,2.8,12.2,'LAB'],[4.2,7.6,11.2,12.2,'DCS'],[13.2,8.2,17.2,12.4,'PSA']]){x.strokeRect(X(a),Z(b),(c-a)*S,(d-b)*S);x.fillStyle='rgba(255,255,255,.5)';x.fillText(n,X((a+c)/2),Z((b+d)/2))}}
 else{x.fillStyle='rgba(255,255,255,.45)';x.textAlign='left';x.fillText(t(FLOORN[fl]),X(-18),Z(8))}
 x.textAlign='center';
 for(const id in E){const v=E[id];if(v.fl!==fl&&!(v.type==='reac'&&fl===1))continue;const cur=ST[SIM.stepI]&&ST[SIM.stepI].eq===id;x.beginPath();x.arc(X(v.x),Z(v.z||0),(v.R||.6)*S*(v.fl!==fl?.8:1),0,7);x.fillStyle=v.fl!==fl?'rgba(255,255,255,.08)':cur?'#f2c200':'rgba(255,255,255,.3)';x.fill();if(v.fl===fl){x.fillStyle=cur?'#171b1f':'#fff';x.font='700 15px "Archivo Narrow", sans-serif';x.fillText(id,X(v.x),Z(v.z||0)+1)}}
 x.fillStyle='rgba(255,255,255,.55)';for(const s of STAIRS){if(s.f===fl||s.f+1===fl){x.fillRect(X(s.sx-.5),Z(Math.min(s.za,s.zb)),S,6.6*S);}}x.fillStyle='#63b3ff';x.fillRect(X(-16.2),Z(4.7),1.6*S,1.2*S);
 if(typeof gmTodoHS==='function'){const td=gmTodoHS();for(const id in td){const h=HSI[id];if(!h||h.fl!==fl)continue;const q=hsPos(h);x.beginPath();x.arc(X(q.x),Z(q.z),5,0,7);x.fillStyle='#f2c200';x.fill()}}
 if(W3.way&&HSI[W3.way]&&HSI[W3.way].fl===fl){const q=hsPos(HSI[W3.way]);x.beginPath();x.arc(X(q.x),Z(q.z),9+Math.sin(W3.t*4)*2,0,7);x.strokeStyle='#f2c200';x.lineWidth=3;x.stroke()}
 for(const id in NPC){const n=NPC[id];if(!n.vis||n.fl!==fl)continue;x.beginPath();x.arc(X(n.x),Z(n.z),6,0,7);x.fillStyle=id==='isp'?'#ff6a2a':'#63b3ff';x.fill();x.strokeStyle='#fff';x.lineWidth=2;x.stroke()}
 x.save();x.translate(X(PL.x),Z(PL.z));x.rotate(-PL.ry);x.beginPath();x.moveTo(0,-11);x.lineTo(8,9);x.lineTo(0,4);x.lineTo(-8,9);x.closePath();x.fillStyle='#fff';x.fill();x.strokeStyle='#171b1f';x.lineWidth=2;x.stroke();x.restore()}

/* ---------- ciclo ---------- */
function worldInit(){buildNav();buildProps();buildHS();worldInput();npcAdd('op2',{suit:0x2f5d8a,helm:0xf2c200},{x:-9.2,z:7.2,fl:0,ry:-.8});npcAdd('isp',{suit:0xf4f6f8,helm:0xffffff,vest:0xff6a00,clip:1},{x:16.5,z:6.8,fl:0});NPC.isp.vis=false;NPC.op2.look=true;NPC.isp.look=true;const trainer=npcAdd('trainer',{suit:0x38675c,helm:0xffffff,clip:1},{x:14.1,z:9.4,fl:0,ry:0});trainer.vis=false;trainer.look=true;
 W3.me=mkPerson({suit:0x2f5d8a,helm:0xffffff});W3.me.g.visible=false;W3.ok=true;setView('fp');fpcInit()}
function worldPre(dt){if(!W3.ok){ctl.update();return}W3.t+=dt;
 /* the player's own walking and looking use real elapsed time (BIO-03): the game clamps dt to 0.1 s for the simulation, which
    turned walking into slow motion whenever the frame rate dropped below 10 fps. Capped at 0.25 s (tab switch, hitch) and
    integrated in sub-steps of at most 1/45 s so collisions stay exact. */
 const now=performance.now(),rdt=W3.rt0?clamp((now-W3.rt0)/1000,dt,1):dt;W3.rt0=now;W3.rdt=rdt;
 if(VIEW==='orbit'){ctl.update();W3.me.g.position.set(PL.x,PL.y,PL.z);W3.me.g.rotation.y=PL.ry+Math.PI}
 else{if(!gmBlocked()){const n=Math.max(1,Math.ceil(rdt*45));for(let i=0;i<n;i++)plMove(rdt/n)}else PL.mv=0;
  if(PL.lift){const L=PL.lift;L.k=Math.min(1,L.k+rdt/Math.max(1.6,Math.abs(L.y1-L.y0)/2.4));const e=L.k<.5?2*L.k*L.k:1-(-2*L.k+2)**2/2;PL.y=L.y0+(L.y1-L.y0)*e;W3.props.cab.position.y=PL.y;if(L.k>=1){PL.fl=L.fl;PL.y=FLY[L.fl];PL.lift=null;PL.z=4.05;PL.x=-14.9;PL.ry=0}}
  if(PL.sg)sightCam();else{if(PL.mv>.2){PL.bob+=rdt*Math.min(PL.mv,3.6)*3.1;const st=Math.floor(PL.bob/Math.PI);if(st!==W3.step){W3.step=st;if(typeof sfx==='function')sfx(PL.fl>0||PL.st!=null?'stepm':'step')}}
   fpHintTick(rdt);const c=fpCamAim(rdt),bob=FPC.calm?0:Math.sin(PL.bob)*.018*Math.min(1,PL.mv/2);cam.rotation.order='YXZ';cam.position.set(PL.x,PL.y+PL.eye+bob,PL.z);cam.rotation.set(c.pt,c.ry,0)}}
 FLD.pos={x:PL.x,z:PL.z,fl:PL.fl};FLD.loc=roomOf(PL);npcTick(rdt);worldSync(dt)}
function worldPost(dt){if(!W3.ok)return;fpcTick();hsTick();wayTick();if(Math.floor(W3.t*8)!==W3.mt){W3.mt=Math.floor(W3.t*8);miniDraw();const l=FLD.loc,nm=l==='prod'?LOCN.prod[PL.fl]:LOCN[l];const el=$('#loc');if(el.dataset.s!==nm+LANG){el.dataset.s=nm+LANG;el.textContent=t(nm)}}}
/* Audio contract (bio-audio): NPC footsteps 'anim:npcStep' {id,foot,x,y,z,surf} — stride-based contact (~0.65 m per step),
   only within 12 m of the camera, at most one event per NPC per 250 ms; surf 'metal' on upper floors/platforms and stairs. */
{const nt0=npcTick,SP={};npcTick=function(dt){const p0={};for(const id in NPC)p0[id]=[NPC[id].x,NPC[id].z];nt0(dt);if(!window.BIO||!BIO.emit||!cam)return;const now=performance.now();
 for(const id in NPC){const n=NPC[id],a=p0[id];if(!a)continue;const d=Math.hypot(n.x-a[0],n.z-a[1]);const s=SP[id]||(SP[id]={acc:0,foot:'L',t:0});if(d>1||d<1e-4){if(d>1)s.acc=0;continue}
  s.acc+=d;if(s.acc<.65)continue;s.acc-=.65;s.foot=s.foot==='L'?'R':'L';if(now-s.t<250||!n.vis)continue;const y=n.y||FLY[n.fl||0];
  if(Math.hypot(n.x-cam.position.x,y-cam.position.y,n.z-cam.position.z)>12)continue;s.t=now;
  try{BIO.emit('anim:npcStep',{id,foot:s.foot,x:+n.x.toFixed(2),y:+y.toFixed(2),z:+n.z.toFixed(2),surf:(n.fl||0)>0||Math.abs(y-FLY[n.fl||0])>.05?'metal':'concrete'})}catch(e){}}}}

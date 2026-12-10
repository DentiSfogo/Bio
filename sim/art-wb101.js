/* ================= WB-101 STATION IN 3D (Industrial 3D specialist) =================
   Procedural, state-driven weighing station inside the existing WB1 booth (VIS.WB1.g, booth-local coordinates, floor y=0,
   open front at +z, back wall at z=-1.21). Reads ONLY wbSnap(); it owns no process value (ART_DIRECTION: nothing animates on a timer).
     wb3dBuild(root?)     idempotent; hooked on worldInit (after the booth exists). root defaults to VIS.WB1.g
     wb3dTick(snap,dt)    every frame (hooked in front of render3D); geometry/texture work only when the snapshot changed,
                          animation phase (vibration, stream texture, sash easing) advances with dt, amplitude comes from the snapshot
     WB3D.anchor          world positions {terminal,plate,supply,printer,shield,hood,feeder,lamp,bench} for hotspots
     WB3D.stats()         {meshes,triangles}   WB3D.state  last applied view state (read-only, for tests)
   Replaces the old floor-scale GLB (artWb1Scale becomes a no-op) and hides the old flat platform / wall terminal boxes.
   Bench footprint is registered as a collider (artBlock) so the player walks around it.                                      */
const WB3D=(function(){
'use strict';
const T=THREE,PI=Math.PI;
const U={built:false,root:null,group:null,anchor:{},state:null,o:{},k:{},phase:0,sash:0,bench:null,hero:{},heroBase:'',S0:{x:0,y:1.295,z:-.8},vib:null};
/* deterministic texture noise (cosmetic only; no gameplay value comes from it) */
let _sd=20261209;const rnd=()=>{_sd=(_sd*1664525+1013904223)>>>0;return _sd/4294967296};
const cv=(w,h,fn)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');if(fn)fn(x,w,h);return c};
/* Scenario PBR set (assets/wb1_*.jpg embedded as ASSET.wb1_*; dev page loads from U.assetBase). Smoothness is inverted into a roughness canvas. */
function pbrTex(key,o){o=o||{};const t=new T.Texture();t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;if(o.srgb)t.encoding=T.sRGBEncoding;
 const src=(typeof ASSET!=='undefined'&&ASSET[key])||(U.assetBase?U.assetBase+key+'.jpg':null);if(!src)return null;
 const im=new Image();im.onload=()=>{let img=im;if(o.invert){const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);const d=g.getImageData(0,0,c.width,c.height),a=d.data;for(let i=0;i<a.length;i+=4){a[i]=255-a[i];a[i+1]=255-a[i+1];a[i+2]=255-a[i+2]}g.putImageData(d,0,0);img=c}t.image=img;t.needsUpdate=true};im.src=src;return t}
const useEnv=(m,k)=>{if(typeof window!=='undefined'&&window.gmpUseEnv)window.gmpUseEnv(m,k)};
const mkTex=(c,o)=>{o=o||{};const t=new T.CanvasTexture(c);if(o.srgb!==false)t.encoding=T.sRGBEncoding;t.anisotropy=8;if(o.rep){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(o.rep[0],o.rep[1])}return t};
const FONT='Archivo,Inter,"Segoe UI",system-ui,Arial,sans-serif',MONO='ui-monospace,"SFMono-Regular",Consolas,"DejaVu Sans Mono",monospace';
const fmt=u=>u==null?'----':(u<0?'−':'')+(Math.abs(u)/10).toFixed(1).replace('.',',');   /* integer tenths of a gram -> German decimal comma */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/* ---------- geometry helpers ---------- */
const _e=new T.Euler(),_q=new T.Quaternion(),_p=new T.Vector3(),_s=new T.Vector3();
const X=(x,y,z,rx,ry,rz,sx,sy,sz)=>{_e.set(rx||0,ry||0,rz||0,'YXZ');_q.setFromEuler(_e);return new T.Matrix4().compose(_p.set(x,y,z),_q,_s.set(sx||1,sy||1,sz||1))};
const mul=(a,b)=>new T.Matrix4().multiplyMatrices(a,b);
/* box with chamfered (2 segment) edges: real hardware has no sharp 90 degree edges */
function bevBox(w,h,d,r){r=Math.min(r,w/2-1e-4,h/2-1e-4,d/2-1e-4);if(r<.0006)return new T.BoxGeometry(w,h,d);
 const sw=w-2*r,sd=d-2*r,sh=new T.Shape();sh.moveTo(-sw/2,-sd/2);sh.lineTo(sw/2,-sd/2);sh.lineTo(sw/2,sd/2);sh.lineTo(-sw/2,sd/2);sh.closePath();
 const g=new T.ExtrudeGeometry(sh,{depth:h-2*r,bevelEnabled:true,bevelThickness:r,bevelSize:r,bevelOffset:0,bevelSegments:2,steps:1});
 g.rotateX(-PI/2);g.translate(0,-(h/2-r),0);return g}
const cyl=(rt,rb,h,s)=>new T.CylinderGeometry(rt,rb,h,s||20,1);
const lathe=(pts,seg)=>new T.LatheGeometry(pts.map(p=>new T.Vector2(Math.max(.0003,p[0]),p[1])),seg||40);
function tube(pts,r,seg){const c=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(p[0],p[1],p[2])));return new T.TubeGeometry(c,seg||24,r,6,false)}
/* merge many parts of one material into ONE mesh (draw-call budget) */
function Batch(){this.m=new Map()}
Batch.prototype.add=function(mat,geo,mx){const g=geo.index?geo.toNonIndexed():geo.clone();if(mx)g.applyMatrix4(mx);let l=this.m.get(mat);if(!l){l=[];this.m.set(mat,l)}l.push(g);if(geo.dispose&&geo.index)geo.dispose()};
Batch.prototype.build=function(parent,name,order){const out=[];for(const [mat,list] of this.m){let n=0;for(const g of list)n+=g.attributes.position.count;
  const P=new Float32Array(n*3),N=new Float32Array(n*3),UV=new Float32Array(n*2);let o=0;
  for(const g of list){const c=g.attributes.position.count;P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);if(g.attributes.uv)UV.set(g.attributes.uv.array,o*2);o+=c;g.dispose()}
  const G=new T.BufferGeometry();G.setAttribute('position',new T.BufferAttribute(P,3));G.setAttribute('normal',new T.BufferAttribute(N,3));G.setAttribute('uv',new T.BufferAttribute(UV,2));
  const me=new T.Mesh(G,mat);me.name=(name||'wb3d')+':'+(mat.name||'mat');me.castShadow=!mat.transparent;me.receiveShadow=true;if(order)me.renderOrder=order;parent.add(me);out.push(me)}
 this.m.clear();return out};

/* ---------- materials: ART_DIRECTION (316L stainless metalness 1 / rough .22-.32, RAL 7035 powder coat, black rubber) ---------- */
let M=null;
function mats(){if(M)return M;
 const brush=mkTex(cv(512,512,(x,w,h)=>{x.fillStyle='#d2d2d2';x.fillRect(0,0,w,h);for(let i=0;i<2600;i++){const y=rnd()*h,l=40+rnd()*260,xx=rnd()*w,v=150+rnd()*105|0;x.fillStyle='rgba('+v+','+v+','+v+','+(.08+rnd()*.25)+')';x.fillRect(xx,y,l,1)}}),{srgb:false,rep:[2,2]});
 const mk=(c,o,name)=>{const m=new T.MeshStandardMaterial(Object.assign({color:c,roughness:.5,metalness:0,envMapIntensity:.9},o));m.name=name;return m};
 M={ss:mk(0xe2e6e9,{metalness:1,roughness:.3,roughnessMap:brush},'ss316'),
  ssSat:mk(0xcfd4d8,{metalness:1,roughness:.38},'ssSatin'),
  ssB:mk(0x8b9195,{metalness:1,roughness:.45,map:pbrTex('wb1_ss_c',{srgb:1}),normalMap:pbrTex('wb1_ss_n'),roughnessMap:pbrTex('wb1_ss_r',{invert:1}),envMapIntensity:1.15},'ssBooth'),
  perf:mk(0x9aa0a4,{metalness:1,roughness:.5,map:pbrTex('wb1_perf_c',{srgb:1}),normalMap:pbrTex('wb1_perf_n'),envMapIntensity:1.0},'perfBooth'),
  paint:mk(0xc9cecf,{metalness:.1,roughness:.52},'ral7035'),
  paintDk:mk(0x586068,{metalness:.2,roughness:.55},'ral7011'),
  black:mk(0x1b1d1f,{roughness:.88,envMapIntensity:.4},'rubber'),
  plastic:mk(0xe9ebec,{roughness:.5,envMapIntensity:.6},'hdpe'),
  plasticGrey:mk(0xaeb4b8,{roughness:.5,envMapIntensity:.6},'hdpeLid'),
  alu:mk(0xc0c5c9,{metalness:.9,roughness:.36},'anodised'),
  drum:mk(0x2b5a96,{roughness:.5,envMapIntensity:.6},'hdpeDrum'),
  powder:mk(0xece8dc,{roughness:1,envMapIntensity:.3},'powder'),
  pc:new T.MeshPhysicalMaterial({color:0xdce8ee,transparent:true,opacity:.15,roughness:.04,metalness:0,envMapIntensity:1.3,side:T.DoubleSide,depthWrite:false,clearcoat:.4}),
  pail:new T.MeshPhysicalMaterial({color:0xf1f4f5,transparent:true,opacity:.34,roughness:.2,metalness:0,envMapIntensity:1,side:T.DoubleSide,depthWrite:false}),
  lamp:new T.MeshStandardMaterial({color:0xc4cace,roughness:.25,metalness:0,emissive:0x000000,emissiveIntensity:1,envMapIntensity:.9}),
  led:new T.MeshStandardMaterial({color:0x2a2e31,roughness:.3,emissive:0x000000,emissiveIntensity:1})};
 M.pc.name='polycarbonate';if(M.ssB.normalMap)M.ssB.normalScale.set(.6,.6);if(M.perf.normalMap)M.perf.normalScale.set(.8,.8);
 for(const k of['ss','ssSat','ssB','perf','alu','pc','lamp'])useEnv(M[k],k==='pc'?1.2:null);return M}

/* ---------- nameplate atlas (one texture, 8 plates, synthetic IDs) ---------- */
const PLATES=[['WI-101 · Präzisionswaage','6000 g · d = 0,1 g · SN SIM-000101'],['DF-101 · Vibrationsdosierer','SN SIM-000102 · Typ SIM'],['WT-101 · Wägeterminal','SN SIM-000103'],['LP-101 · Etikettendrucker','SN SIM-000104'],
 ['ZS-101 · Zugluftschutz','Polycarbonat · SN SIM-000105'],['WB-101 · Einwaage','Kabine WB1 · Training (synthetisch)'],['KALIBRIERT · WI-101','gültig bis 2027-06 · SIM-KAL-0101'],['SIMULATION','Keine echten Daten · Trainingsgerät']];
function plateTex(){return mkTex(cv(1024,512,(x,w,h)=>{x.fillStyle='#8f969b';x.fillRect(0,0,w,h);
  PLATES.forEach((p,i)=>{const c=i%2,r=(i/2)|0,x0=c*512,y0=r*128,cal=i===6,sim=i===7;
   x.fillStyle=cal?'#ffffff':sim?'#f2c200':'#d5d9dc';x.fillRect(x0+4,y0+4,504,120);x.strokeStyle=cal?'#1e4fa0':'#3b434a';x.lineWidth=4;x.strokeRect(x0+10,y0+10,492,108);
   x.fillStyle=sim?'#16191c':cal?'#1e4fa0':'#1b2026';x.textBaseline='alphabetic';x.font='700 38px '+FONT;x.fillText(p[0],x0+26,y0+58,462);x.font='400 28px '+MONO;x.fillStyle=sim?'#16191c':'#3b434a';x.fillText(p[1],x0+26,y0+98,462);
   [[20,20],[492,20],[20,108],[492,108]].forEach(q=>{x.fillStyle='#6d757b';x.beginPath();x.arc(x0+q[0],y0+q[1],4,0,PI*2);x.fill()})})}))}
function plateGeo(w,h,i){const g=new T.PlaneGeometry(w,h),c=i%2,r=(i/2)|0,u0=c*.5,u1=u0+.5,v1=1-r/4,v0=v1-.25,uv=g.attributes.uv;
 uv.setXY(0,u0,v1);uv.setXY(1,u1,v1);uv.setXY(2,u0,v0);uv.setXY(3,u1,v0);return g}

/* ---------- canvas drawing: terminal, labels ---------- */
const rr=(x,a,b,w,h,r)=>{x.beginPath();x.moveTo(a+r,b);x.lineTo(a+w-r,b);x.quadraticCurveTo(a+w,b,a+w,b+r);x.lineTo(a+w,b+h-r);x.quadraticCurveTo(a+w,b+h,a+w-r,b+h);x.lineTo(a+r,b+h);x.quadraticCurveTo(a,b+h,a,b+h-r);x.lineTo(a,b+r);x.quadraticCurveTo(a,b,a+r,b);x.closePath()};
const feedWord=f=>f==='coarse'?'GROB':f==='fine'?'FEIN':'AUS';
const QW={good:'GUT',bad:'SCHLECHT',stale:'VERALTET'};
function alarmText(s){const b=s.balance;return s.cause==='draft'?'Zugluft · Schutzscheibe offen':s.cause==='signal'?'Signalstörung · Messwert veraltet':b.quality==='stale'?'Messwert veraltet':'Überlast · Messwert ungültig'}
const NUMF='"Archivo Narrow","Arial Narrow",Archivo,Inter,system-ui,sans-serif';
const TW=2048,TH=875;   /* terminal face: 2K, aspect of the display glass of the hero GLB (0.262 x 0.112 m) */
function drawTerm(x,w,h,s){
 x.textBaseline='alphabetic';x.textAlign='left';
 if(!s){x.fillStyle='#14181c';x.fillRect(0,0,w,h);x.fillStyle='#4a535b';x.font='700 96px '+FONT;x.textAlign='center';x.fillText('STANDBY',w/2,h/2);x.font='400 52px '+MONO;x.fillText('WB-101 \u00b7 keine Sitzung',w/2,h/2+90);x.textAlign='left';return}
 const b=s.balance,good=b.quality==='good',O=s.order,ink='#1b2026',mute='#46515b',LW=1230;
 x.fillStyle='#f1f3f4';x.fillRect(0,0,w,h);
  /* calm indicator face (slice target): small NET + chips, very large tabular net value, teal target bar 0/50/100 %, compact facts row */
 const chip=(a,txt,fill,fg,stroke)=>{x.font='700 40px '+FONT;const tw=x.measureText(txt).width+48;rr(x,a,10,tw,56,12);if(fill){x.fillStyle=fill;x.fill()}x.lineWidth=4;x.strokeStyle=stroke||fg;x.stroke();x.fillStyle=fg;x.fillText(txt,a+24,52);return a+tw+16};
 x.font='700 46px '+FONT;x.fillStyle=mute;x.fillText('NETTO',40,150);x.font='400 36px '+MONO;x.fillText('WB-101 \u00b7 '+O.id+' \u00b7 '+O.material+' \u00b7 '+O.lot,40,60);
 let cx=w-40;const chips=[];if(good&&s.inTolerance)chips.push(['IN TOLERANZ',null,ink,ink]);chips.push([QW[b.quality]||b.quality.toUpperCase(),good?null:'#7a3fa0',good?ink:'#ffffff',good?'#7b858d':'#7a3fa0']);if(good)chips.push([s.stable?'● STABIL':'○ INSTABIL',null,ink,'#7b858d']);
 x.textAlign='left';x.font='700 40px '+FONT;{let tot=0;for(const c of chips)tot+=x.measureText(c[0]).width+48+16;let a=w-40-tot+16;for(const c of chips)a=chip(a,c[0],c[1],c[2],c[3])}
 x.textAlign='right';x.font='700 440px '+NUMF;x.fillStyle=good?ink:'#8d949a';x.fillText(good?fmt(b.net):'----',1640,500,1500);
 x.textAlign='left';x.font='700 190px '+FONT;x.fillText('g',1675,500);
 /* teal target bar: 0 % .. 120 % of Soll, ticks at 0/50/100 %, tolerance band, PV fill */
 const bx0=70,bw=w-140,by=560,bh=54,rng=O.targetU*1.2,px=v=>bx0+clamp(v/rng,0,1)*bw;
 x.fillStyle='#c9ced2';rr(x,bx0,by,bw,bh,10);x.fill();
 if(good&&b.net!=null&&b.net>0){x.fillStyle=s.inTolerance?'#118a78':'#2aa391';rr(x,bx0,by,Math.max(14,px(b.net)-bx0),bh,10);x.fill()}
 const tx0=px(O.targetU-O.tolU),tx1=px(O.targetU+O.tolU);x.fillStyle='rgba(27,32,38,.85)';x.fillRect(tx0-3,by-14,Math.max(6,tx1-tx0)+6,bh+28);
 x.font='700 38px '+FONT;x.fillStyle=mute;[[0,'0 %'],[.5,'50 %'],[1,'100 %']].forEach(t=>{const X=px(O.targetU*t[0]);x.fillRect(X-2,by+bh,4,12);x.textAlign=t[0]===0?'left':'center';x.fillText(t[1],t[0]===0?bx0:X,by+bh+52)});
 x.textAlign='right';x.fillText('Soll '+fmt(O.targetU)+' g ± '+fmt(O.tolU),w-70,by+bh+52);x.textAlign='left';
 /* facts row from the controller state */
 const col=(a,l,v,warn)=>{x.font='700 34px '+FONT;x.fillStyle=mute;x.fillText(l,a,712);x.font='700 50px '+MONO;x.fillStyle=warn?'#b36a00':ink;x.fillText(v,a,768,300)};
 col(40,'BRUTTO',good?fmt(b.gross)+' g':'---- g');col(380,'TARA',fmt(b.tare)+' g');
 col(720,'DOSIERUNG',feedWord(s.feed.requested)+' / '+feedWord(s.feed.actual),s.feed.requested!==s.feed.actual);
 col(1180,'SCHUTZSCHEIBE',s.shield?'ZU':'OFFEN',!s.shield);col(1600,'ABSAUGUNG',s.hood?'EIN':'AUS',!s.hood);
 /* alarm band */
 if(b.alarm){x.fillStyle='#c4372b';x.fillRect(0,800,w,75);x.fillStyle='#ffffff';x.font='700 46px '+FONT;x.fillText('ALARM · '+alarmText(s),40,850,1300);x.textAlign='right';x.font='400 40px '+FONT;x.fillText(b.acknowledged?'quittiert, Ursache aktiv':'nicht quittiert',w-40,850);x.textAlign='left'}
 else{x.fillStyle='#d6d9dc';x.fillRect(0,800,w,75);x.fillStyle=mute;x.font='700 44px '+FONT;x.fillText('Kein Alarm',40,850)}}
const matName=c=>c==='RM-A'?'Rohstoff A (synthetisch)':c==='RM-B'?'Rohstoff B (synthetisch)':'Material '+c;
function barcode(x,seed,a,b,w,h){let v=0;for(let i=0;i<seed.length;i++)v=(v*31+seed.charCodeAt(i))>>>0;x.fillStyle='#16191c';let p=a;while(p<a+w-6){v=(v*1664525+1013904223)>>>0;const bw=2+(v>>>28)%4;x.fillRect(p,b,bw,h);p+=bw+2+(v>>>24)%4}}
function drawSupplyLabel(x,w,h,s){x.fillStyle='#ffffff';x.fillRect(0,0,w,h);x.strokeStyle='#16191c';x.lineWidth=4;x.strokeRect(4,4,w-8,h-8);
 const L=s&&s.source&&s.source.label;
 if(!L){x.fillStyle='#8d949a';x.font='700 38px '+FONT;x.fillText('Etikett',28,70);x.font='400 28px '+MONO;x.fillText('— kein Auftrag —',28,120);return}
 const st=L.status,band=st==='FREIGEGEBEN'?'#1f8a4c':st==='QUARANTÄNE'?'#f2c200':st==='GESPERRT'?'#c4372b':'#69737b',dark=st==='QUARANTÄNE';
 x.fillStyle=band;x.fillRect(8,8,w-16,70);x.fillStyle=dark?'#16191c':'#ffffff';x.font='700 50px '+FONT;x.fillText(st,28,62);
 x.textAlign='right';x.font='700 30px '+MONO;x.fillText(s.source.id,w-28,60);x.textAlign='left';
 x.fillStyle='#16191c';x.font='700 30px '+FONT;x.fillText('ROHSTOFF',28,114);
 x.font='700 100px '+MONO;x.fillText(L.material,28,200,w-56);x.font='400 34px '+FONT;x.fillStyle='#46515b';x.fillText(matName(L.material),28,244,w-56);
 x.fillStyle='#16191c';x.font='400 30px '+FONT;x.fillText('Charge',28,288);x.font='700 38px '+MONO;x.fillText(L.lot,150,288);
 x.font='400 30px '+FONT;x.fillText('Verwendbar bis',28,330);x.font='700 38px '+MONO;x.fillText(L.expiry,250,330);
 barcode(x,L.material+L.lot,28,346,w-56,22);x.fillStyle='#69737b';x.font='700 22px '+FONT;x.fillText('SYNTHETISCH · NUR TRAINING',w-300,h-12)}
function drawTag(x,w,h,s){x.fillStyle='#c4372b';x.fillRect(0,0,w,h);x.strokeStyle='#ffffff';x.lineWidth=8;x.strokeRect(12,12,w-24,h-24);x.fillStyle='#fff';x.beginPath();x.arc(w/2,44,13,0,PI*2);x.fillStyle='#8f2218';x.fill();
 x.fillStyle='#ffffff';x.textAlign='center';x.font='700 52px '+FONT;x.fillText('GESPERRT',w/2,150,w-40);x.font='400 28px '+FONT;x.fillText('Gebinde '+(s.source?s.source.id:''),w/2,206);
 const d=s.deviations&&s.deviations[s.deviations.length-1];x.font='700 26px '+MONO;x.fillText(d?d.id:'Abweichung offen',w/2,248,w-40);x.font='400 22px '+FONT;x.fillText('nicht verwenden',w/2,290);x.textAlign='left'}
function drawTargetLabel(x,w,h,s){x.fillStyle='#ffffff';x.fillRect(0,0,w,h);x.strokeStyle='#16191c';x.lineWidth=4;x.strokeRect(4,4,w-8,h-8);
 const L=s&&s.target&&s.target.labelApplied;if(!L)return;
 x.fillStyle='#69737b';x.fillRect(8,8,w-16,58);x.fillStyle='#ffffff';x.font='700 36px '+FONT;x.fillText('EINWAAGE · VORPORTIONIERT',24,50,w-48);
 x.fillStyle='#16191c';x.font='700 76px '+MONO;x.fillText(L.material,24,142);x.font='400 28px '+FONT;x.fillStyle='#46515b';x.fillText(matName(L.material),24,176,w-48);
 x.fillStyle='#16191c';x.font='400 28px '+FONT;x.fillText('Charge',24,214);x.font='700 32px '+MONO;x.fillText(L.lot,128,214);
 x.font='400 28px '+FONT;x.fillText('Netto',24,258);x.font='700 54px '+MONO;x.fillText(fmt(L.netU)+' g',128,262,w-150);
 x.font='400 24px '+MONO;x.fillStyle='#46515b';x.fillText(L.order+' · '+L.batch+' · Sim '+L.at.toFixed(1).replace('.',',')+' s',24,292,w-48);
 barcode(x,L.order+L.lot+L.netU,24,300,w-190,12);x.fillStyle='#69737b';x.font='700 18px '+FONT;x.fillText('SYNTHETISCH',w-150,311)}
function drawHood(x,w,h,s){x.fillStyle='#eceef0';x.fillRect(0,0,w,h);x.fillStyle='#d6d9dc';x.fillRect(0,0,w,64);x.fillStyle='#1b2026';x.font='700 34px '+FONT;x.textAlign='center';x.fillText('ABSAUGUNG',w/2,44);
 if(!s){x.fillStyle='#8d949a';x.font='700 70px '+FONT;x.fillText('—',w/2,170);x.textAlign='left';return}
 if(s.hood){x.fillStyle='#1b2026';x.font='700 96px '+FONT;x.fillText('EIN',w/2,174);x.font='400 28px '+FONT;x.fillStyle='#46515b';x.fillText('Luftstrom aktiv',w/2,222)}
 else{x.fillStyle='#e08a00';x.fillRect(0,100,w,96);x.fillStyle='#16191c';x.font='700 84px '+FONT;x.fillText('AUS',w/2,174);x.font='700 26px '+FONT;x.fillStyle='#b36a00';x.fillText('einschalten',w/2,232)}x.textAlign='left'}
function drawPrinter(x,w,h,s){x.fillStyle='#14181c';x.fillRect(0,0,w,h);x.fillStyle='#d6d9dc';x.font='700 30px '+MONO;x.fillText('LP-101',10,36);
 const t=!s?'AUS':s.target.labelApplied?'GEDRUCKT':s.flags.weighed?'DRUCKBEREIT':'BEREIT';x.font='700 38px '+FONT;x.fillStyle=s&&s.target.labelApplied?'#ffffff':'#aeb4b8';x.fillText(t,10,86)}

/* ---------- build ---------- */
function build(root){
 if(U.built)return U;
 root=root||(typeof VIS!=='undefined'&&VIS.WB1&&VIS.WB1.g);if(!root||typeof THREE==='undefined')return null;
 const m=mats(),S=new T.Group();S.name='wb3d-station';root.add(S);U.root=root;U.group=S;const o=U.o;
 /* P0 freeze (lead 2026-12-10): the booth key light exists from the world build on, as a direct scene child at intensity 0. three counts the VISIBLE
    lights per type into every lit program's key: adding it when the booth GLB mounted (game start) recompiled + relinked ~50 programs at once
    (SwiftShader 3.6 s; Mac 50-300 ms per program), and any hidden ancestor would do it again. Same pose as before (booth frame). */
 if(typeof scene!=='undefined'&&scene){const kl=new T.SpotLight(0xf3f6ff,0,3.2,1.25,.9,1.6);kl.castShadow=false;kl.name='wb3d-keylight';root.updateMatrixWorld(true);
  kl.position.set(0,1.98,-.45).applyMatrix4(S.matrixWorld);kl.target.position.set(0,.9,-.55).applyMatrix4(S.matrixWorld);scene.add(kl);scene.add(kl.target);kl.target.updateMatrixWorld();U.keyL=kl}
 const parts={},TOPY=.9,PT=.994,CX=0,CZ=-.8;U.PT=PT;let st=parts.bench=new Batch();const part=n=>(st=parts[n]=new Batch());
 const pm=new T.MeshStandardMaterial({map:plateTex(),metalness:.55,roughness:.42,envMapIntensity:.8});pm.name='nameplates';   /* bench top, plate top, plate centre */
 const SS=m.ss,SAT=m.ss,PA=m.paint,PD=m.paintDk,BK=m.black,AL=m.alu;
 const sbox=(mat,w,h,d,r,x,y,z,rx,ry,rz,par)=>{const mx=X(x,y,z,rx,ry,rz);st.add(mat,bevBox(w,h,d,r),par?mul(par,mx):mx)};
 const scyl=(mat,rt,rb,h,s,x,y,z,rx,ry,rz,par)=>{const mx=X(x,y,z,rx,ry,rz);st.add(mat,cyl(rt,rb,h,s),par?mul(par,mx):mx)};
 /* ===== stainless bench, 0.90 m ===== */
 sbox(SS,2.0,.04,.85,.004,0,.88,-.775);sbox(SS,2.0,.10,.02,.003,0,.95,-1.19);
 sbox(SAT,1.92,.07,.03,.003,0,.825,-.385);sbox(SAT,1.92,.07,.03,.003,0,.825,-1.165);
 for(const sx of[-1,1]){sbox(SAT,.03,.07,.76,.003,sx*.96,.825,-.775);sbox(SAT,.03,.04,.76,.003,sx*.96,.21,-.775)}
 for(const sx of[-1,1])for(const z of[-.40,-1.15]){sbox(SAT,.05,.82,.05,.003,sx*.96,.47,z);scyl(BK,.026,.03,.03,14,sx*.96,.02,z);scyl(SAT,.012,.012,.03,10,sx*.96,.045,z)}
 sbox(SAT,1.88,.02,.72,.003,0,.22,-.775);sbox(SAT,1.88,.04,.03,.003,0,.2,-.40);sbox(SAT,1.88,.04,.03,.003,0,.2,-1.15);
 /* under-bench cabinet with two drawers (left) */
 sbox(PA,.53,.50,.74,.004,-.675,.62,-.775);
 for(let i=0;i<2;i++){sbox(SAT,.50,.22,.018,.003,-.675,.74-i*.245,-.396);sbox(SS,.20,.016,.03,.004,-.675,.80-i*.245,-.372)}
 part('scale');
 /* ===== WI-101 precision platform scale: 400 x 300 mm plate ===== */
 sbox(PA,.44,.07,.36,.006,CX,.947,CZ);
 for(const sx of[-1,1])for(const sz of[-1,1])scyl(BK,.02,.024,.012,14,CX+sx*.18,.906,CZ+sz*.14);
 sbox(SS,.40,.012,.30,.003,CX,.988,CZ);
 sbox(BK,.43,.006,.35,.002,CX,.981,CZ);                         /* dark gap between housing and load receptor */
 scyl(m.led,.014,.014,.004,20,CX-.17,.984,CZ+.165-.03,0,0,0);   /* spirit level (static) */
 sbox(PD,.04,.03,.02,.003,CX+.2,.935,CZ-.178);                  /* cable gland */
 part('shield');
 /* ===== draft shield ZS-101: frame + polycarbonate, front sash slides up ===== */
 const SW=.64,SD=.56,SY0=.922,SY1=1.38,SH=SY1-SY0;
 for(const sx of[-1,1])for(const sz of[-1,1]){sbox(AL,.016,SH+(sz>0?.4:0),.016,.002,CX+sx*SW/2,SY0+(SH+(sz>0?.4:0))/2,CZ+sz*SD/2);scyl(AL,.012,.014,.012,10,CX+sx*SW/2,SY0-.004,CZ+sz*SD/2)}
 for(const sy of[SY0+.008,SY1-.008]){sbox(AL,SW,.016,.016,.002,CX,sy,CZ-SD/2);sbox(AL,SW,.016,.016,.002,CX,sy,CZ+SD/2);for(const sx of[-1,1])sbox(AL,.016,.016,SD,.002,CX+sx*SW/2,sy,CZ)}
 sbox(AL,SW,.016,.016,.002,CX,SY0+SH+.4-.008,CZ+SD/2);                              /* guide bar above the parked sash */
 const pc=new Batch(),pcPane=(w,h,d,x,y,z)=>pc.add(m.pc,new T.BoxGeometry(w,h,d),X(x,y,z));
 pcPane(.004,SH-.02,SD-.02,CX-SW/2,SY0+SH/2,CZ);pcPane(.004,SH-.02,SD-.02,CX+SW/2,SY0+SH/2,CZ);pcPane(SW-.02,SH-.02,.004,CX,SY0+SH/2,CZ-SD/2);
 {const sh=new T.Shape();sh.moveTo(-(SW-.02)/2,-(SD-.02)/2);sh.lineTo((SW-.02)/2,-(SD-.02)/2);sh.lineTo((SW-.02)/2,(SD-.02)/2);sh.lineTo(-(SW-.02)/2,(SD-.02)/2);sh.closePath();const hole=new T.Path();hole.absarc(0,0,.0375,0,PI*2,true);sh.holes.push(hole);
  const g=new T.ExtrudeGeometry(sh,{depth:.004,bevelEnabled:false});g.rotateX(-PI/2);pc.add(m.pc,g,X(CX,SY1-.002,CZ))}
 /* ===== sash (front panel): own group, y offset follows snap.shield ===== */
 const sash=new T.Group();sash.position.set(CX,SY0,CZ+SD/2);S.add(sash);o.sash=sash;
 {const sb=new Batch(),sp=new Batch();const ah=SH-.02,aw=SW-.04;
  sb.add(AL,bevBox(aw,.014,.014,.002),X(0,.007,0));sb.add(AL,bevBox(aw,.014,.014,.002),X(0,ah-.007,0));for(const sx of[-1,1])sb.add(AL,bevBox(.014,ah,.014,.002),X(sx*(aw/2-.007),ah/2,0));
  sp.add(m.pc,new T.BoxGeometry(aw-.02,ah-.02,.004),X(0,ah/2,0));
  sb.add(SS,cyl(.007,.007,.2,14),X(0,.03,.034,0,0,PI/2));for(const sx of[-1,1])sb.add(SS,cyl(.005,.005,.034,10),X(sx*.09,.03,.017,PI/2,0,0));
  sb.build(sash,'sash');sp.build(sash,'sashPC',2)}
 part('feeder');
 /* ===== feeder DF-101: column, boom, drive, trough, hopper ===== */
 const COLX=.34,COLZ=-1.10;parts.stand=st;st=parts.stand;delete parts.feeder;
 sbox(SAT,.12,.012,.12,.003,COLX,.906,COLZ);scyl(SS,.025,.025,.62,18,COLX,1.22,COLZ);scyl(SAT,.032,.032,.03,18,COLX,.93,COLZ);scyl(SAT,.032,.032,.03,18,COLX,1.36,COLZ);
 sbox(SAT,.36,.04,.04,.004,.17,1.36,COLZ);sbox(SAT,.30,.012,.30,.003,0,1.384,-1.04);   /* boom + shelf carrying the feeder */
 part('feeder');
 sbox(PA,.18,.11,.20,.008,0,1.445,-1.0);                        /* drive housing */
 for(const sx of[-1,1]){sbox(SAT,.06,.012,.06,.003,sx*.12,1.494,-1.0);scyl(SS,.008,.008,.30,10,sx*.13,1.65,-1.0)}
 sbox(PD,.20,.012,.16,.003,0,1.502,-.99);                       /* drive top plate */
 U.o.trough=new T.Group();U.o.trough.position.set(0,1.51,-.92);S.add(U.o.trough);
 {const tb=new Batch(),tz=0;for(const sx of[-1,1])for(const sz of[-1,1])tb.add(BK,cyl(.007,.007,.04,8),X(sx*.05,.02,sz*.1));
  tb.add(SS,bevBox(.09,.008,.34,.002),X(0,.046,tz));tb.add(SS,bevBox(.004,.03,.34,.001),X(-.04,.065,tz));tb.add(SS,bevBox(.004,.03,.34,.001),X(.04,.065,tz));tb.add(SS,bevBox(.09,.03,.004,.001),X(0,.065,.17));
  tb.add(SS,cyl(.02,.02,.26,20),X(0,-.087,.12-.0));            /* discharge tube, outlet at plate centre */
  tb.add(SS,cyl(.026,.026,.012,20),X(0,.036,.12));
  tb.build(U.o.trough,'trough')}
 scyl(BK,.04,.04,.08,18,0,1.60,-1.0);scyl(SS,.045,.045,.012,18,0,1.638,-1.0);scyl(SS,.045,.045,.012,18,0,1.562,-1.0);     /* flexible sleeve + clamps */
 st.add(SS,lathe([[.03,1.64],[.15,1.80],[.15,1.94],[.152,1.95]],48),X(0,0,-1.0));
 st.add(SS,cyl(.168,.168,.016,48),X(0,1.80,-1.0));st.add(SS,new T.TorusGeometry(.152,.008,8,48),X(0,1.944,-1.0,PI/2,0,0));
 st.add(SS,cyl(.156,.156,.016,48),X(0,1.958,-1.0));st.add(SS,cyl(.012,.012,.05,10),X(0,1.99,-1.0));st.add(SS,new T.SphereGeometry(.02,12,8),X(0,2.02,-1.0));
 for(let i=0;i<6;i++){const a=i/6*PI*2;st.add(SS,cyl(.006,.006,.012,8),X(Math.cos(a)*.14,1.81,-1.0+Math.sin(a)*.14))}   /* flange bolts */
 /* ===== status lamp (on the feeder column) ===== */
 st=parts.stand;sbox(BK,.07,.022,.07,.004,COLX,1.5,COLZ);
 const lampG=new T.Mesh(cyl(.032,.034,.075,24),m.lamp);lampG.position.set(COLX,1.55,COLZ);lampG.name='wb3d-lamp';S.add(lampG);o.lamp=lampG;
 scyl(BK,.034,.034,.016,24,COLX,1.598,COLZ);
 part('terminal');
 /* ===== terminal WT-101 (separate indicator on a desk stand) ===== */
 const TX=.56,TZ=-.62,TRY=-.28,TM=X(TX,.9,TZ,0,TRY,0),HM=mul(TM,X(0,.2,0,-.32,0,0));
 sbox(PD,.26,.03,.22,.005,0,.015,0,0,0,0,TM);for(const sx of[-1,1])for(const sz of[-1,1])scyl(BK,.014,.016,.008,12,sx*.1,.004,sz*.08,0,0,0,TM);
 scyl(SS,.02,.02,.12,16,0,.09,0,0,0,0,TM);sbox(SAT,.08,.022,.05,.004,0,.155,-.005,0,0,0,TM);
 sbox(PD,.30,.215,.055,.006,0,0,0,0,0,0,HM);sbox(BK,.288,.202,.006,.003,0,.0,.0285,0,0,0,HM);
 for(let i=0;i<6;i++)sbox(m.black,.034,.014,.008,.002,-.085+i*.034,-.092,.034,0,0,0,HM);
 sbox(PD,.20,.05,.02,.004,0,-.1,-.036,0,0,0,HM);
 const scr=new T.Mesh(new T.PlaneGeometry(.24,.1026),null);
 U.k.term={c:cv(TW,TH),key:null};U.k.term.t=mkTex(U.k.term.c);U.k.term.t.minFilter=T.LinearMipmapLinearFilter;
 /* single source of the terminal face: the UI module's wbTerminalCanvas (indicator style, drawn from wbSnap by wb101-ui.js). drawTerm below is only the fallback when that module is absent (dev page). */
 if(typeof wbTerminalCanvas==='function'){try{const ui=wbTerminalCanvas(TW,TH,{style:'indicator'});if(ui&&ui.texture){ui.texture.minFilter=T.LinearMipmapLinearFilter;U.ui=ui;U.k.term.t=ui.texture}}catch(e){console.warn('wb3d terminal canvas',e)}}
 scr.material=new T.MeshStandardMaterial({color:0x101214,roughness:.18,metalness:0,emissive:0xffffff,emissiveMap:U.k.term.t,emissiveIntensity:.85,envMapIntensity:.7});
 scr.applyMatrix4(mul(HM,X(0,.022,.0325)));scr.name='wb3d-terminal-screen';S.add(scr);o.screen=scr;
 part('printer');
 /* ===== label printer LP-101 ===== */
 const PX=.84,PZ=-.84,PRY=-.22,PM=X(PX,.9,PZ,0,PRY,0);
 sbox(PD,.17,.15,.26,.008,0,.075,0,0,0,0,PM);sbox(PA,.17,.03,.20,.006,0,.165,-.02,0,0,0,PM);sbox(PD,.12,.008,.01,.002,0,.04,.131,0,0,0,PM);sbox(PD,.14,.012,.05,.003,0,.045,.15,.15,0,0,PM);
 scyl(PD,.05,.05,.03,20,0,.19,-.1,0,0,PI/2,PM);for(const sx of[-1,1])sbox(PD,.01,.01,.01,.002,sx*.06,.003,.1,0,0,0,PM);
 const plc=new T.Mesh(new T.PlaneGeometry(.075,.0375),null);U.k.prn={c:cv(256,128),key:null};U.k.prn.t=mkTex(U.k.prn.c);
 plc.material=new T.MeshStandardMaterial({color:0x101214,roughness:.2,emissive:0xffffff,emissiveMap:U.k.prn.t,emissiveIntensity:.9});plc.applyMatrix4(mul(PM,X(-.02,.118,.1315)));S.add(plc);o.prnLcd=plc;
 const led=new T.Mesh(new T.SphereGeometry(.006,10,8),m.led.clone());led.applyMatrix4(mul(PM,X(.05,.125,.1315)));led.name='wb3d-printer-led';S.add(led);o.prnLed=led;
 part('extraction');
 /* ===== extraction indicator (east wall, at hood hotspot) + duct ===== */
 const HW=X(1.355,1.4,.4,0,-PI/2,0);
 sbox(PD,.17,.23,.03,.004,0,0,0,0,0,0,HW);for(const sx of[-1,1])for(const sy of[-1,1])scyl(SS,.005,.005,.006,8,sx*.075,sy*.1,.016,PI/2,0,0,HW);
 const hl=new T.Mesh(new T.PlaneGeometry(.14,.175),null);U.k.hood={c:cv(256,320),key:null};U.k.hood.t=mkTex(U.k.hood.c);
 hl.material=new T.MeshStandardMaterial({color:0x101214,roughness:.3,emissive:0xffffff,emissiveMap:U.k.hood.t,emissiveIntensity:.85});hl.applyMatrix4(mul(HW,X(0,.0,.0155)));S.add(hl);o.hoodLcd=hl;
 part('duct');sbox(PA,.42,1.30,.07,.004,.75,1.9,-1.15);sbox(PD,.40,.11,.03,.004,.75,1.18,-1.10);for(let i=0;i<7;i++)sbox(PD,.36,.006,.012,.001,.75,1.15+i*.014,-1.083);
 /* airflow indicator: three tell-tale ribbons at the extraction grille, deflected toward it only while snap.hood */
 {const rb=new Batch(),rm=new T.MeshStandardMaterial({color:0xf2f3f4,roughness:.6,side:T.DoubleSide});for(let i=0;i<3;i++){const g=new T.PlaneGeometry(.016,.07);g.translate(.6+i*.15,-.035,0);rb.add(rm,g,null)}
  const r=rb.build(S,'wb3d-ribbons')[0];r.position.set(0,1.228,-1.07);r.castShadow=false;o.rib=r}
 /* label paper leaving the printer slot (length follows labelApplied) */
 {const pg=new T.BoxGeometry(.06,.0012,1);pg.translate(0,0,.5);const pp=new T.Mesh(pg,new T.MeshStandardMaterial({color:0xffffff,roughness:.7}));pp.applyMatrix4(mul(PM,X(0,.0455,.13)));pp.visible=false;pp.name='wb3d-printer-paper';S.add(pp);o.paper=pp;pp.userData.sz=.0001}
 /* ===== cables ===== */
 parts.terminal.add(BK,tube([[.2,.935,-.94],[.24,.912,-.96],[.40,.909,-.80],[.5,.912,-.70],[.52,.925,-.66]],.0045),null);
 parts.printer.add(BK,tube([[.62,.91,-.70],[.72,.906,-.76],[.8,.912,-.80]],.004),null);
 parts.stand.add(BK,tube([[.05,1.40,-1.11],[.20,1.40,-1.13],[.30,1.2,-1.12],[.30,.95,-1.12],[.22,.908,-1.11],[.10,.906,-1.16]],.0045),null);
 parts.stand.add(PD,bevBox(.08,.05,.04,.004),X(.08,.93,-1.16));
 /* ===== nameplates ===== */
  const pq=(n,i,w,h,mx)=>parts[n].add(pm,plateGeo(w,h,i),mx);
 pq('scale',0,.12,.03,X(CX,.943,CZ+.1815));pq('feeder',1,.12,.03,X(0,1.443,-.8985));pq('terminal',2,.1,.025,mul(TM,X(0,.016,.1115)));pq('printer',3,.085,.0213,mul(PM,X(0,.072,.1315)));
 pq('shield',4,.12,.03,X(-SW/2-.0085,SY1-.05,CZ+.15,0,-PI/2,0));pq('bench',5,.18,.045,X(.45,.825,-.3695));pq('bench',6,.12,.03,X(-.5,1.25,-1.2085));pq('bench',7,.12,.03,X(-.675,.52,-.3955));
 /* ===== static parts out ===== */
 for(const n of Object.keys(parts)){const g=new T.Group();g.name='wb3d-part:'+n;S.add(g);parts[n].build(g,'wb3d-'+n);if(n==='shield')pc.build(g,'wb3d-shield-pc',2);parts[n]=g}
 U.parts=parts;
 /* ===== containers: supply drum (G1/G2) and target pail T1, both with state-bound content ===== */
 const dG=new T.Group();dG.position.set(-.62,TOPY,-.8);S.add(dG);o.drum=dG;
 {const db=new Batch();db.add(m.drum,lathe([[0,0],[.128,0],[.14,.014],[.14,.325],[.136,.336]],40),null);db.add(m.drum,new T.TorusGeometry(.14,.005,6,40),X(0,.1,0,PI/2,0,0));db.add(m.drum,new T.TorusGeometry(.14,.005,6,40),X(0,.23,0,PI/2,0,0));
  db.add(m.plasticGrey,bevBox(.296,.034,.296,.01),X(0,.352,0));db.add(m.plasticGrey,cyl(.147,.147,.034,40),X(0,.352,0));db.add(m.plasticGrey,new T.TorusGeometry(.07,.006,8,24),X(0,.372,0,PI/2,0,0));db.build(dG,'drum')}
 {const lw=.21,lr=.1412,ang=lw/lr,c=cv(512,384);U.k.sup={c,key:null,t:mkTex(c)};
  const g=new T.CylinderGeometry(lr,lr,.16,28,1,true,-ang/2,ang),mm=new T.MeshStandardMaterial({map:U.k.sup.t,roughness:.45,envMapIntensity:.5});const lab=new T.Mesh(g,mm);lab.position.set(0,.19,0);lab.name='wb3d-supply-label';dG.add(lab);o.supLabel=lab}
 {const tc=cv(256,384);U.k.tag={c:tc,key:null,t:mkTex(tc)};const tg=new T.Group();tg.position.set(.112,.275,.108);tg.rotation.set(0,.62,.06);dG.add(tg);
  const tm=new T.Mesh(new T.PlaneGeometry(.10,.15),new T.MeshStandardMaterial({map:U.k.tag.t,roughness:.5,side:T.DoubleSide}));tm.name='wb3d-blocked-tag';tg.add(tm);
  const cord=new T.Mesh(cyl(.0012,.0012,.04,4),m.black);cord.position.set(0,.092,0);tg.add(cord);tg.visible=false;o.tag=tg}
 const pG=new T.Group();pG.position.set(CX,PT,CZ);S.add(pG);o.pail=pG;
 {const pr=y=>.1+.015*(y/.2);
  const pb=new Batch();pb.add(m.pail,lathe([[0,.002],[.092,.002],[.1,.008],[.115,.198],[.121,.2]],40),null);pb.add(m.pail,new T.TorusGeometry(.12,.0045,6,40),X(0,.199,0,PI/2,0,0));pb.build(pG,'wb3d-pail',1);
  const fillG=cyl(.104,.098,1,32);fillG.translate(0,.5,0);const fill=new T.Mesh(fillG,m.powder);fill.position.y=.004;fill.visible=false;fill.name='wb3d-fill';fill.castShadow=false;pG.add(fill);o.fill=fill;
  const mg=new T.ConeGeometry(.1,1,28);mg.translate(0,.5,0);const mound=new T.Mesh(mg,m.powder);mound.visible=false;mound.castShadow=false;mound.name='wb3d-mound';pG.add(mound);o.mound=mound;
  const lw=.158,y0=.045,y1=.155,rb=pr(y0)+.0008,rt=pr(y1)+.0008,lr2=(rb+rt)/2,ang=lw/lr2,c=cv(512,320);U.k.tgt={c,key:null,t:mkTex(c)};
  const lab=new T.Mesh(new T.CylinderGeometry(rt,rb,y1-y0,28,1,true,-ang/2,ang),new T.MeshStandardMaterial({map:U.k.tgt.t,roughness:.45,envMapIntensity:.5}));lab.position.y=(y0+y1)/2;lab.name='wb3d-target-label';lab.visible=false;pG.add(lab);o.tgtLabel=lab}
 pG.visible=false;
 /* ===== material stream ===== */
 {const sc=cv(64,256,(x,w,h)=>{x.fillStyle='#000';x.fillRect(0,0,w,h);for(let i=0;i<260;i++){x.fillStyle='rgba(255,255,255,'+(.5+rnd()*.5)+')';x.fillRect(rnd()*w,rnd()*h,1+rnd()*3,2+rnd()*5)}});
  const at=mkTex(sc,{srgb:false,rep:[1,4]});U.k.stream=at;const g=new T.CylinderGeometry(1,1,1,10,1,true);
  const sm=new T.MeshStandardMaterial({color:0xece8dc,roughness:1,alphaMap:at,transparent:true,alphaTest:.25,side:T.DoubleSide,depthWrite:false,envMapIntensity:.3});
  const stream=new T.Mesh(g,sm);stream.visible=false;stream.name='wb3d-stream';stream.castShadow=false;S.add(stream);o.stream=stream}
 /* old geometry of the booth: flat platform + wall terminal boxes are replaced by this station */
 /* fx.js propsBuild() adds a second, legacy WB1 equipment set (bench, shield panes, printer, pole, terminal 'WI-0508 FLOW AUS kg', floor-scale plate) in its own group at E.WB1: hide it, keep the perforated return wall and the waste bin */
 try{if(typeof scene!=='undefined'&&typeof E!=='undefined'&&E.WB1)for(const c of scene.children){if(c===root||c===U.group||c.type!=='Group'||c.children.length<8)continue;if(Math.abs(c.position.x-E.WB1.x)>.01||Math.abs(c.position.z-E.WB1.z)>.01||Math.abs(c.position.y)>.01)continue;
   let n=0;for(const k of c.children){const g=k.geometry,t=g&&g.type,q=g&&g.parameters;if(!g)continue;if(t==='CylinderGeometry'||(t==='PlaneGeometry'&&q.width===2.7&&q.height===.9))continue;if(k.visible){k.visible=false;n++}}U.legacyHidden=(U.legacyHidden||0)+n}}catch(e){console.warn('wb3d legacy hide',e)}
 try{root.children.forEach(c=>{const p=c.geometry&&c.geometry.parameters;if(!p||c===S)return;if((p.width===.8&&p.height===.08)||(p.width===.5&&p.height===.35)||(p.width===.42&&p.height===.2))c.visible=false})}catch(e){}
 root.updateMatrixWorld(true);
 const W=(x,y,z)=>root.localToWorld(new T.Vector3(x,y,z));
 U.press=(hit)=>{/* hit = three.js raycast intersection with WB3D.hmi.mesh: u, 1-v from the top-left corner -> UI canvas press (wbCmd inside) */const h=U.hmi;if(!h||!hit||!hit.uv)return null;return h.canvas.press(hit.uv.x,1-hit.uv.y)};
 U.anchor={terminal:W(TX-.03,1.18,TZ+.04),plate:W(CX,PT,CZ),supply:W(-.62,TOPY+.19,-.8+.14),printer:W(PX,1.0,PZ),shield:W(CX,1.15,CZ+SD/2),hood:W(1.355,1.4,.4),feeder:W(0,1.8,-1.0),lamp:W(COLX,1.55,COLZ),bench:W(0,.9,-.775)};
 /* collider: the bench block (world coordinates; the booth group is not rotated) */
 try{if(typeof artBlock==='function'&&root.position){const px=root.position.x,pz=root.position.z;artBlock(0,px-1.03,pz-1.25,px+1.03,pz-.3);U.bench=[px-1.03,pz-1.25,px+1.03,pz-.3]}}catch(e){console.warn('wb3d collider',e)}
 U.frames={terminal:{x:TX,y:.9,z:TZ,ry:TRY},scale:{x:CX,y:.9,z:CZ,ry:0},printer:{x:PX,y:.9,z:PZ,ry:PRY},feeder:{x:0,y:.9,z:-1.0,ry:0},shield:{x:CX,y:.9,z:CZ,ry:0},bench:{x:0,y:0,z:-.775,ry:0},extraction:{x:1.355,y:1.4,z:.4,ry:-PI/2}};
 autoMaps();U.o.plateMat=pm;
 U.built=true;U.k.stream.needsUpdate=true;U.phase=0;U.sash=1;U.t=0;U.emerge=0;U.rib=0;U.settle=0;U.lastPan=null;U.lastSeq=0;U.kp=0;loadHero();
 apply(null,0,true);return U}

/* ---------- optional PBR sets (Scenario texture sets) and GLB part replacement; procedural stays the fallback ---------- */
const MAPSETS={stainless_brushed:['ss','ssSat'],powdercoat_grey:['paint','paintDk'],rubber_black:['black'],hdpe_white:['plastic','plasticGrey'],drum_blue:['drum']};
const ROLES={map:['basecolor','albedo','color','diffuse','c'],normalMap:['normal','nrm','n'],roughnessMap:['roughness','rough','r'],metalnessMap:['metallic','metalness','metal','m']};
function loadMap(src,role,rep){return new Promise(res=>{new T.TextureLoader().load(src,t=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rep||2,rep||2);t.anisotropy=8;if(role==='map')t.encoding=T.sRGBEncoding;res(t)},undefined,()=>res(null))})}
/* setMaps('stainless_brushed',{map:url,normalMap:url,roughnessMap:url,metalnessMap:url},repeat): url may be a data: URI (ASSET entry) or a path.
   sRGB only on the base colour. Materials of the set keep their procedural values wherever a role is missing. */
function setMaps(key,roles,rep){const names=MAPSETS[key];if(!names||!M)return false;let any=false;
 for(const role of Object.keys(roles))if(ROLES[role]&&roles[role])loadMap(roles[role],role,rep).then(t=>{if(!t)return;for(const n of names){const m=M[n];m[role]=t;if(role==='map'&&n!=='paintDk')m.color.setHex(0xffffff);if(role==='normalMap')m.normalScale=new T.Vector2(.6,.6);m.needsUpdate=true}});else continue;
 return any=true}
/* looks up ASSET keys <key>_<role>, mat_<key>_<role>, p1_<key>_<role> (the lead's embed names), so building after the sets exist needs no code change */
function autoMaps(){if(typeof ASSET==='undefined'||!ASSET)return;for(const key of Object.keys(MAPSETS)){const r={};
  for(const role of Object.keys(ROLES))for(const suf of ROLES[role])for(const pre of['','mat_','p1_']){const k=pre+key+'_'+suf;if(ASSET[k]&&!r[role]){r[role]=ASSET[k]}}
  if(r.map||r.normalMap||r.roughnessMap)setMaps(key,r,2)}}
const PARTS_NOTE='parts: bench scale shield feeder terminal printer extraction';
/* replace(name,obj): hide the procedural part and mount obj (a GLB scene authored floor-origin, +z front, metres) at the same frame;
   state-bound overlays (terminal screen, printer LCD, lamp, labels, fill, stream) stay and keep working. restore(name) undoes it. */
function replace(name,obj){const f=U.frames&&U.frames[name],g=U.parts&&U.parts[name];if(!f||!g||!obj)return false;g.visible=false;obj.position.set(f.x,f.y,f.z);obj.rotation.set(0,f.ry,0);obj.userData.wb3dPart=name;U.group.add(obj);return true}
function restore(name){const g=U.parts&&U.parts[name];if(!g)return false;g.visible=true;U.group.children.filter(c=>c.userData.wb3dPart===name).forEach(c=>U.group.remove(c));return true}

/* ---------- hero GLBs (Scenario 3D, cleaned): terminal + platform scale replace the procedural parts 1:1; procedural stays as fallback ---------- */
function glbBytes(key,file){return new Promise((res,rej)=>{const src=typeof ASSET!=='undefined'&&ASSET&&ASSET['prop_'+key];
 if(src)return fetch(src).then(r=>r.arrayBuffer()).then(res,rej);if(!U.heroBase)return rej(new Error('no source'));fetch(U.heroBase+file).then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer()}).then(res,rej)})}
function glbLoad(key,file){return glbBytes(key,file).then(b=>new Promise((res,rej)=>new T.GLTFLoader().parse(b,'',g=>res(g.scene),rej)))}
function heroPrep(sc){sc.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;(Array.isArray(n.material)?n.material:[n.material]).forEach(m=>{m.envMapIntensity=.9})}});return sc}
const byName=(sc,n)=>{let r=null;sc.traverse(c=>{if(c.name===n&&!r)r=c});return r};
function sliceGeo(g,gr){const ix=g.index?g.index.array:null,P=g.attributes.position.array,N=g.attributes.normal?g.attributes.normal.array:null,UVa=g.attributes.uv?g.attributes.uv.array:null,n=gr.count,p=new Float32Array(n*3),q=new Float32Array(n*3),u=new Float32Array(n*2);
 for(let i=0;i<n;i++){const k=ix?ix[gr.start+i]:gr.start+i;p[i*3]=P[k*3];p[i*3+1]=P[k*3+1];p[i*3+2]=P[k*3+2];if(N){q[i*3]=N[k*3];q[i*3+1]=N[k*3+1];q[i*3+2]=N[k*3+2]}if(UVa){u[i*2]=UVa[k*2];u[i*2+1]=UVa[k*2+1]}}
 const r=new T.BufferGeometry();r.setAttribute('position',new T.BufferAttribute(p,3));r.setAttribute('normal',new T.BufferAttribute(q,3));r.setAttribute('uv',new T.BufferAttribute(u,2));if(!N)r.computeVertexNormals();return r}
/* merge a hero scene by material (draw-call budget): meshes named in keep stay separate for animation; subst(material) -> shared material, or null to drop the primitive */
function mergeHero(sc,keep,subst,name){sc.updateMatrixWorld(true);const inv=new T.Matrix4().copy(sc.matrixWorld).invert(),B=new Batch();
 sc.traverse(n=>{if(!n.isMesh||!n.visible||keep.indexOf(n.name)>=0)return;const g=n.geometry,mats=Array.isArray(n.material)?n.material:[n.material],
  groups=g.groups&&g.groups.length?g.groups:[{start:0,count:g.index?g.index.count:g.attributes.position.count,materialIndex:0}],mx=new T.Matrix4().multiplyMatrices(inv,n.matrixWorld);
  for(const gr of groups){const tg=subst(mats[gr.materialIndex||0]);if(tg)B.add(tg,sliceGeo(g,gr),mx)}n.geometry=new T.BufferGeometry()});   /* node stays (children, animation anchors), it just draws nothing */
 B.build(sc,name||'wb3d-hero')}
function mountTerminal(sc){const f=U.frames.terminal;heroPrep(sc);sc.position.set(f.x,f.y,f.z);sc.rotation.set(0,f.ry,0);sc.name='wb3d-hero:terminal';
 {let br=null;sc.traverse(n=>{if(n.isMesh)(Array.isArray(n.material)?n.material:[n.material]).forEach(m=>{if(m.name==='stainless_316L_brushed')br=m})});
  mergeHero(sc,['function_keys'],m=>{switch(m.name){case 'display_glass_dark':return null;case 'silicone_gasket':case 'membrane_polyester':return M.black;case 'stainless_316L_machined':case 'stainless_316L_brushed':return M.ss;default:return m}},'wb3d-hero-terminal')   /* the GLB links a packed ORM image as base colour (renders magenta): use the shared brushed 316L instead */}U.group.add(sc);U.parts.terminal.visible=false;
 const housing=byName(sc,'housing'),scr=U.o.screen;if(!housing)return false;
 /* display overlay: the CanvasTexture plane sits on the glass of the hero housing (0.262 x 0.112 m, housing local) */
 scr.geometry.dispose();scr.geometry=new T.PlaneGeometry(.262,.112);scr.position.set(0,.036,.0474);scr.quaternion.identity();scr.scale.set(1,1,1);housing.add(scr);
 U.hero.terminal=sc;U.keys=byName(sc,'function_keys');U.gland=byName(sc,'cable_gland');return true}
function mountScale(sc){const f=U.frames.scale;heroPrep(sc);sc.position.set(f.x,f.y,f.z+.02);sc.rotation.set(0,0,0);sc.name='wb3d-hero:scale';U.group.add(sc);U.parts.scale.visible=false;
 const cab=byName(sc,'cable');if(cab)cab.visible=false;
 {const bub=new T.MeshStandardMaterial({color:0xa8c98f,roughness:.25});mergeHero(sc,['weighing_pan'],m=>{if(m.name==='rubber_black')return M.black;if(/^bubble_/.test(m.name))return bub;if(m.name==='cable_pvc_grey')return null;return m},'wb3d-hero-scale')}U.panMesh=byName(sc,'weighing_pan');U.PT=f.y+.11;U.hero.scale=sc;U.k.skey=null;
 /* nameplate on the front of the base housing */
 const pq=new T.Mesh(plateGeo(.1,.025,0),U.o.plateMat);pq.position.set(0,.052,.1815);pq.name='wb3d-plate-wi';sc.add(pq);return true}
function mountPrinter(sc){const f=U.frames.printer,o=U.o;heroPrep(sc);sc.position.set(f.x,f.y,f.z);sc.rotation.set(0,f.ry,0);sc.name='wb3d-hero:printer';U.group.add(sc);U.parts.printer.visible=false;o.prnLcd.visible=false;o.paper.visible=false;o.prnLed.visible=false;
 const led=byName(sc,'status_led');if(led){led.scale.set(3,3,3);led.material=led.material.clone();o.prnLed=led}
 U.plabel=byName(sc,'label');if(U.plabel)U.plabel.position.z=-.05;
 let an=null;sc.traverse(n=>{if(n.isMesh)(Array.isArray(n.material)?n.material:[n.material]).forEach(m=>{if(m.name==='anthracite_plastic')an=m})});
 mergeHero(sc,['label','status_led'],m=>{switch(m.name){case 'slot_dark':case 'rubber_black':case 'button_grey':return M.black;case 'anthracite_lid':return an||m;default:return m}},'wb3d-hero-printer');
 const pq=new T.Mesh(plateGeo(.085,.0213,3),U.o.plateMat);pq.position.set(0,.03,.1415);pq.name='wb3d-plate-lp';sc.add(pq);U.k.skey=null;return true}
function mountFeeder(sc){const f=U.frames.feeder,o=U.o;heroPrep(sc);sc.position.set(0,1.401,-.98);sc.rotation.set(0,-PI/2,0);sc.name='wb3d-hero:feeder';U.group.add(sc);U.parts.feeder.visible=false;o.trough.visible=false;
 const tray=byName(sc,'tray'),spout=byName(sc,'spout');
 mergeHero(sc,['tray','spout'],m=>{switch(m.name){case 'black_rubber':case 'gland_polyamide':case 'cable_pvc':return M.black;default:return m}},'wb3d-hero-feeder');
 U.vib=[tray,spout].filter(Boolean).map(n=>({n,b:[0,0,0]}));
 /* the stream leaves the spout: world position of its outlet (spout local x .207, bottom y .121) */
 U.root.updateMatrixWorld(true);const p=U.group.worldToLocal(sc.localToWorld(new T.Vector3(.207,.121,0)));U.S0={x:p.x,y:p.y,z:p.z};
 const pq=new T.Mesh(plateGeo(.1,.025,1),U.o.plateMat);pq.position.set(-.07,.1,.0985);pq.name='wb3d-plate-df';sc.add(pq);U.k.skey=null;return true}
function mountDrum(sc){const o=U.o,px=-1.0,pz=.1;heroPrep(sc);sc.position.set(px,0,pz);sc.rotation.set(0,0,0);sc.name='wb3d-hero:drum';U.group.add(sc);o.drum.visible=false;
 const fl=byName(sc,'floor');if(fl)fl.visible=false;sc.traverse(n=>{if(n.name==='Plane')n.visible=false});
 mergeHero(sc,[],m=>{switch(m.name){case 'floor':return null;case 'grey_rubber':return M.black;default:return m}},'wb3d-hero-drum');
 /* supply label: curved patch on the drum body (radius .2585), state-bound texture; blocked tag hangs from the clamp lever */
 const R=.2586,aw=.36/R,lab=o.supLabel;lab.geometry.dispose();lab.geometry=new T.CylinderGeometry(R,R,.27,36,1,true,-aw/2,aw);lab.position.set(0,.64,0);sc.add(lab);
 const tg=o.tag;tg.position.set(.262,.945,.19);tg.rotation.set(0,.95,.04);tg.scale.set(1.5,1.5,1.5);sc.add(tg);
 try{if(typeof artBlock==='function'&&U.root.position)artBlock(0,U.root.position.x+px-.34,U.root.position.z+pz-.33,U.root.position.x+px+.34,U.root.position.z+pz+.33)}catch(e){}
 U.hero.drum=sc;U.k.skey=null;return true}
/* downflow booth (Scenario hero): wraps the bench as in the key art. Scaled 1.3 x 1.0 x 1.1 so the 0.9 m work surface covers the bench and the booth rear faces the cell wall;
   its led_strip / filter_diffuser follow snap.hood (airflow on = lit). Stainless textures were dropped from the GLB (2.5 MB): shared brushed 316L + a procedural perforation. */
function perfMat(){if(U.perf)return U.perf;const t=mkTex(cv(256,256,(x,w,h)=>{x.fillStyle='#b9bec3';x.fillRect(0,0,w,h);x.fillStyle='#2a2f33';for(let i=0;i<16;i++)for(let k=0;k<16;k++){x.beginPath();x.arc(8+i*16+(k%2)*8,8+k*16,4.2,0,PI*2);x.fill()}}),{rep:[30,10]});
 return U.perf=new T.MeshStandardMaterial({map:t,metalness:.8,roughness:.4,envMapIntensity:.8})}
/* dP gauge (booth GLB part pressure_gauge): the needle mesh is split off and pivots about the dial centre; its sweep follows snap.hood (extraction running), no invented pressure value */
function boothGauge(sc){let ndl=null,dial=null;sc.traverse(n=>{if(n.isMesh&&n.material){if(n.material.name==='gauge_needle_black')ndl=n;else if(n.material.name==='gauge_dial_white')dial=n}});
 if(!ndl||!dial)return;dial.geometry.computeBoundingBox();const c=dial.geometry.boundingBox.getCenter(new T.Vector3());
 const g=ndl.geometry.clone();g.translate(-c.x,-c.y,-c.z);const pv=new T.Group();pv.name='wb3d-gauge-pivot';pv.position.copy(c);
 const nm=new T.Mesh(g,ndl.material);nm.name='wb3d-gauge-needle';pv.add(nm);sc.add(pv);ndl.parent.remove(ndl);U.needle=pv;U.needleA=0}
/* sheet-metal details on the booth: folded front-edge flanges with rivets, bullnose bench lip, weld seams (rippled bead texture), flanged extraction duct with damper + earthing strap */
function boothDetails(){const m=mats(),B=new Batch(),W=new Batch(),mm=(g,x,y,z,rx,ry,rz)=>B.add(m.ss,g,X(x,y,z,rx,ry,rz));
 if(!M.weld){const t=mkTex(cv(64,32,(x,w,h)=>{x.fillStyle='#7d8083';x.fillRect(0,0,w,h);for(let i=0;i<8;i++){const a=i*8+4;x.fillStyle='#5d6064';x.beginPath();x.ellipse(a,h/2,5.4,12.5,0,0,PI*2);x.fill();x.fillStyle='#9aa0a4';x.beginPath();x.ellipse(a-.6,h/2,4.2,10.5,0,0,PI*2);x.fill();x.fillStyle='#d6d9db';x.beginPath();x.ellipse(a-1.4,h/2-1,2,7,0,0,PI*2);x.fill()}}),{rep:[1,1]});
  M.weld=new T.MeshStandardMaterial({color:0xcfd3d6,map:t,metalness:.85,roughness:.5,envMapIntensity:.9});M.weld.name='weld';useEnv(M.weld,null)}
 /* folded front edges of the side panels (panels end at z -0.338, y .15-2.4) */
 for(const sx of[-1,1]){mm(bevBox(.1,2.25,.007,.003),sx*1.0,1.275,-.3415);for(let k=0;k<15;k++)mm(cyl(.0055,.0055,.004,6),sx*1.0,.28+k*.15,-.3445,PI/2,0,0)}
 /* canopy front lip + rivets */
 mm(bevBox(1.99,.05,.007,.003),0,2.375,-.3415);for(let k=0;k<14;k++)mm(cyl(.0055,.0055,.004,6),-.9+k*.1385,2.375,-.3445,PI/2,0,0);
 /* bullnose lip of the work surface (rolled edge) */
 mm(cyl(.02,.02,2.08,14),0,.88,-.352,0,0,PI/2);
 /* weld seams: inner corners rear plenum / side panels and work surface / side panels */
 const seam=(a,b)=>{const len=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),g=tube([a,b],.0042,1);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*len/.011);W.add(M.weld,g)};
 for(const sx of[-1,1]){const x=sx*.9615;seam([x,.915,-1.185],[x,1.99,-1.185]);seam([x,.905,-1.185],[x,.905,-.355])}
 /* extraction duct on the canopy: flanges with bolts, damper section, quadrant handle, earthing strap */
 const DX=.55,DZ=-.95,flange=y=>{mm(bevBox(.40,.02,.40,.004),DX,y,DZ);for(const [bx,bz] of[[-.17,-.17],[0,-.17],[.17,-.17],[-.17,0],[.17,0],[-.17,.17],[0,.17],[.17,.17]])mm(cyl(.0085,.0085,.009,6),DX+bx,y+.0145,DZ+bz)};
 flange(2.41);mm(bevBox(.30,.20,.30,.003),DX,2.52,DZ);flange(2.63);mm(bevBox(.32,.12,.32,.004),DX,2.70,DZ);flange(2.77);mm(bevBox(.30,.20,.30,.003),DX,2.88,DZ);flange(2.99);mm(bevBox(.30,.58,.30,.003),DX,3.29,DZ);flange(3.59);   /* up to the 3.6 m WB1 ceiling (World) */
 
 mm(bevBox(.004,.09,.06,.001),DX+.1705,2.70,DZ+.04);mm(cyl(.01,.01,.01,8),DX+.17,2.70,DZ,0,0,PI/2);
 /* earthing strap: flat braid from the damper flange to the canopy plus two lugs */
 mm(bevBox(.016,.34,.003,.001),DX-.2,2.55,DZ-.0,0,0,0);mm(bevBox(.03,.03,.004,.001),DX-.2,2.385,DZ);mm(bevBox(.03,.03,.004,.001),DX-.2,2.715,DZ);
 /* booth HMI (UI module): 16:9 touch panel on the canopy fascia; stainless bezel is part of the detail batch, the screen shows the UI CanvasTexture */
 if(typeof wbBoothHmiCanvas==='function'){try{const hc=wbBoothHmiCanvas(1024,576);if(hc&&hc.texture){const PW=.40,PH=.225,PX=.62,PY=2.2,PZ=-.338;mm(bevBox(PW+.03,PH+.03,.012,.004),PX,PY,PZ+.006);
   const sm=new T.MeshStandardMaterial({color:0x101214,roughness:.2,metalness:0,emissive:0xffffff,emissiveMap:hc.texture,emissiveIntensity:.8,envMapIntensity:.5}),sc2=new T.Mesh(new T.PlaneGeometry(PW,PH),sm);sc2.position.set(PX,PY,PZ+.0126);sc2.name='wb3d-booth-hmi';sc2.castShadow=false;U.group.add(sc2);
   U.hmi={canvas:hc,mesh:sc2};U.group.updateMatrixWorld(true);U.anchor.boothHmi=U.group.localToWorld(new T.Vector3(PX,PY,PZ+.03))}}catch(e){console.warn('wb3d booth hmi',e)}}
 B.build(U.group,'wb3d-booth-detail');W.build(U.group,'wb3d-booth-weld');
 /* damper handle (state-bound): rod through the housing, lever + wing nut; rotates with the extraction state */
 const dp=new T.Group();dp.name='wb3d-damper';dp.position.set(DX+.17,2.70,DZ);const H=new Batch();H.add(m.alu,cyl(.006,.006,.12,8),X(.06,0,0,0,0,PI/2));H.add(m.alu,bevBox(.012,.15,.02,.003),X(.12,.04,0));H.add(m.alu,cyl(.011,.011,.012,8),X(.13,.04,0,0,0,PI/2));H.build(dp,'wb3d-damper-h');U.group.add(dp);U.damper=dp;dp.rotation.x=1.5}
function mountBooth(sc){const o=U.o;heroPrep(sc);sc.scale.set(1.3,1,1.1);sc.position.set(0,0,-.833);sc.name='wb3d-hero:booth';U.group.add(sc);U.parts.bench.visible=false;U.parts.duct.visible=false;
 const led=byName(sc,'led_strip'),dif=byName(sc,'filter_diffuser');
 boothGauge(sc);
 if(led){led.material=led.material.clone();U.led=led}if(dif){dif.material=dif.material.clone();U.dif=dif}
 mergeHero(sc,['led_strip','filter_diffuser','wb3d-gauge-pivot','wb3d-gauge-needle'],m=>{switch(m.name){case 'stainless_316L_brushed':return M.ssB;case 'stainless_perforated':return M.perf;case 'foot_pad_rubber':return M.ssB;default:return m}},'wb3d-hero-booth');
 /* plates that lived on the procedural bench */
 const q=(i,w,h,x,y,z,ry)=>{const m=new T.Mesh(plateGeo(w,h,i),U.o.plateMat);m.position.set(x,y,z);m.rotation.y=ry||0;m.name='wb3d-plate-booth'+i;U.group.add(m)};
 q(5,.18,.045,.45,.88,-.3475);q(6,.12,.03,-.5,1.25,-1.178);q(7,.12,.03,-.45,.88,-.3475);
 /* the lit diffuser ceiling is the key light of the booth interior (slice target P6): soft downward spot, level follows snap.hood */
 if(U.keyL&&!(U.keyL.intensity>0))U.keyL.intensity=1; /* the light itself is created in build() (constant light set) */
 boothDetails();
 o.rib.position.set(0,1.405,-1.17);U.hero.booth=sc;U.k.skey=null;return true}
function heroCable(){const sc=U.hero.scale,tm=U.hero.terminal;if(!sc||!tm||!U.gland)return;U.root.updateMatrixWorld(true);
 const sg=byName(sc,'cable_gland'),box=n=>{const b=new T.Box3().setFromObject(n),c=b.getCenter(new T.Vector3());return U.group.worldToLocal(c)},g0=box(sg),g1=box(U.gland);
 const pts=[[g0.x,g0.y,g0.z-.01],[g0.x,g0.y-.01,g0.z-.05],[g0.x+.06,.908,g0.z-.10],[.30,.906,-.99],[g1.x+.03,.906,-.86],[g1.x+.03,1.0,g1.z-.12],[g1.x+.02,g1.y-.07,g1.z-.07],[g1.x,g1.y-.02,g1.z-.025]];
 const me=new T.Mesh(tube(pts,.0045,40),M.black);me.name='wb3d-cable';me.castShadow=true;U.group.add(me);U.hero.cable=me}
function finishHero(){U.root.updateMatrixWorld(true);const W=(x,y,z)=>U.root.localToWorld(new T.Vector3(x,y,z));
 if(U.hero.terminal){const p=new T.Vector3();U.o.screen.getWorldPosition(p);U.anchor.terminal=p}
 if(U.hero.scale)U.anchor.plate=W(0,U.PT,-.8);if(U.hero.drum)U.anchor.supply=W(-1.0,.64,.1+.2586);if(U.hero.printer)U.anchor.printer=W(.84,1.0,-.84);if(U.hero.feeder)U.anchor.feeder=W(U.S0.x,U.S0.y,U.S0.z);heroCable()}
const HEROES=[['terminal','wb101_terminal','wb101_terminal.glb',mountTerminal],['scale','wb101_scale','wb101_scale.glb',mountScale],['printer','wb101_printer','wb101_printer.glb',mountPrinter],['feeder','wb101_feeder','wb101_feeder.glb',mountFeeder],['drum','wb101_drum','wb101_drum.glb',mountDrum],['booth','wb101_booth','wb101_booth.glb',mountBooth]];
function loadHero(){if(!T.GLTFLoader||U.heroTried)return;U.heroTried=true;
 Promise.all(HEROES.map(h=>glbLoad(h[1],h[2]).then(sc=>{const ok=h[3](sc);if(ok)U.hero[h[0]]=U.hero[h[0]]||sc;return ok}).catch(e=>{console.warn('wb3d '+h[0]+' glb: procedural fallback',e&&e.message||e);return false}))).then(r=>{finishHero();U.heroDone=true;U.heroResult=r})}

/* ---------- state -> view ---------- */
const BASE={trough:[0,1.51,-.92]};
function view(s){const v={null:!s};if(!s){Object.assign(v,{shield:true,pan:null,fillU:0,feed:'off',labelApplied:null,hood:null,alarm:false,ack:false,quality:'good',blocked:false,target:25000});return v}
 v.shield=!!s.shield;v.pan=s.pan;v.fillU=s.target.fillU;v.feed=s.pan==='T1'?s.feed.actual:'off';v.labelApplied=s.target.labelApplied;v.hood=!!s.hood;v.alarm=!!s.balance.alarm;v.ack=!!s.balance.acknowledged;v.quality=s.balance.quality;v.blocked=!!s.source.blocked;v.target=s.order.targetU;return v}
function setTex(k,key,fn){if(k.key===key)return false;k.key=key;const x=k.c.getContext('2d');x.clearRect(0,0,k.c.width,k.c.height);fn(x,k.c.width,k.c.height);k.t.needsUpdate=true;return true}
function apply(s,dt,force){
 const o=U.o,m=M,v=view(s),sj=(a)=>JSON.stringify(a);
 U.state=v;
 /* terminal / labels / lcds: redraw only when the controller state they show changed */
 if(!U.ui)setTex(U.k.term,s?sj([s.tick,s.stable,s.balance,s.feed,s.shield,s.hood,s.inTolerance,s.order.id,s.cause]):'0',(x,w,h)=>drawTerm(x,w,h,s));
 setTex(U.k.sup,s?sj([s.source.id,s.source.label]):'0',(x,w,h)=>drawSupplyLabel(x,w,h,s));
 setTex(U.k.tgt,s?sj(s.target.labelApplied):'0',(x,w,h)=>drawTargetLabel(x,w,h,s));
 setTex(U.k.tag,s?sj([s.source.id,s.deviations.length?s.deviations[s.deviations.length-1].id:null]):'0',(x,w,h)=>drawTag(x,w,h,s||{}));
 setTex(U.k.hood,s?sj([!!s.hood]):'0',(x,w,h)=>drawHood(x,w,h,s));
 setTex(U.k.prn,s?sj([!!s.target.labelApplied,!!s.flags.weighed]):'0',(x,w,h)=>drawPrinter(x,w,h,s));
 o.tag.visible=v.blocked;o.tgtLabel.visible=!!v.labelApplied;
 /* containers */
 o.pail.visible=v.pan==='T1';
 const full=v.target/.55,frac=clamp(v.fillU/full,0,.95),fh=v.fillU>0?.006+.18*frac:0;
 o.fill.visible=fh>0;o.fill.scale.set(1,Math.max(fh,.0001),1);
 const mh=v.feed==='coarse'?.04:v.feed==='fine'?.02:v.fillU>0?.008:0,mhc=Math.min(mh,Math.max(0,.196-(.004+fh)));
 o.mound.visible=o.pail.visible&&mhc>.001&&fh>0;o.mound.position.y=.004+fh;o.mound.scale.set(.5+.5*clamp(fh/.1,0,1),mhc,.5+.5*clamp(fh/.1,0,1));
 U.fillTopY=U.PT+.004+fh+mhc;
 /* stream: radius from the actual feed rate */
 const run=v.feed==='coarse'||v.feed==='fine',y0=U.S0.y,len=y0-U.fillTopY;
 o.stream.visible=run&&o.pail.visible&&len>.02;
 if(o.stream.visible){const r=v.feed==='coarse'?.0085:.003;o.stream.scale.set(r,len,r);o.stream.position.set(U.S0.x,y0-len/2,U.S0.z);U.k.stream.repeat.set(1,len/.06)}
 /* lamp: alarm unacknowledged red; acknowledged / bad / stale quality violet; otherwise neutral */
 const lm=o.lamp.material,red=v.alarm&&!v.ack,vio=!red&&(v.alarm||v.quality!=='good');
 lm.color.setHex(red?0xe0261a:vio?0x8a4fc0:0xc4cace);lm.emissive.setHex(red?0xff2010:vio?0x9a5cff:0x000000);lm.emissiveIntensity=red?2.2:vio?1.8:0;
 /* booth airflow lighting follows extraction */
 if(U.keyL)U.keyL.intensity=v.hood?1.15:.35;
 if(U.led){const on=!!v.hood;U.led.material.emissive.setHex(on?0xeef4ff:0x000000);U.led.material.emissiveIntensity=on?.85:0;if(U.dif){U.dif.material.emissive.setHex(on?0xdfe8f5:0x000000);U.dif.material.emissiveIntensity=on?.3:0}}
 /* printer led: green only for a confirmed printed label */
 const pl=o.prnLed.material;pl.emissive.setHex(v.labelApplied?0x1f8a4c:0x000000);pl.emissiveIntensity=v.labelApplied?2:0;pl.color.setHex(v.labelApplied?0x2fc56a:0x2a2e31);
 /* hood lamp is the LCD itself; terminal screen is emissive: nothing else to set */
 U.view=v;U.target={sash:v.shield?0:1}}
function tick(s,dt){
 if(!U.built)return;dt=clamp(dt||0,0,.1);
 const key=s?s.tick+'|'+s.seconds+'|'+(s.lastEvent?s.lastEvent.seq:0)+'|'+s.shield+'|'+s.pan+'|'+s.target.fillU:'null';
 if(key!==U.k.skey){U.k.skey=key;apply(s,dt,false)}
 const o=U.o,v=U.view;U.t+=dt;
 /* sash eases toward the state (0 = closed .. 1 = open); time only shapes the transition */
 const goal=U.target.sash;U.sash+=(goal-U.sash)*(1-Math.exp(-dt*9));if(Math.abs(U.sash-goal)<.001)U.sash=goal;o.sash.position.y=.922+U.sash*.40;
 /* dP gauge needle and damper lever follow the extraction state (eased, dt only) */
 {const on=!!v.hood,k=1-Math.exp(-dt*3);if(U.needle){U.needleA+=((on?2.5:0)-U.needleA)*k;U.needle.rotation.x=U.needleA}if(U.damper)U.damper.rotation.x+=((on?0:1.5)-U.damper.rotation.x)*k}
 /* vibration and stream texture: phase advances with dt, amplitude and speed come from the actual feed rate */
 const a=v.feed==='coarse'?.0007:v.feed==='fine'?.00028:0;U.phase+=dt*2*PI*37;
 for(const vb of U.vib||(U.vib=[{n:o.trough,b:BASE.trough}]))vb.n.position.set(vb.b[0],vb.b[1]+Math.sin(U.phase)*a,vb.b[2]+Math.sin(U.phase*.5+1)*a*.6);

 /* pan settle: a short damped dip when the container is put on the plate (impulse from the pan change, decays with dt) */
 const seq=s&&s.lastEvent?s.lastEvent.seq:0;if(seq!==U.lastSeq){const e=s&&s.lastEvent;if(e&&seq>U.lastSeq&&e.accepted&&e.actor==='operator'&&/^(tare|start|stop|ack|confirmWeight|dose|applyLabel)$/.test(e.action))U.kp=1;U.lastSeq=seq}
 U.kp*=Math.exp(-dt*9);if(U.keys)U.keys.position.z=-.0009*U.kp;
 if(v.pan!==U.lastPan){if(v.pan==='T1')U.settle=1;U.lastPan=v.pan}
 U.settle*=Math.exp(-dt*7);const dip=-.0018*U.settle*Math.cos(U.t*38);o.pail.position.y=U.PT+(v.pan==='T1'?dip:0);if(U.panMesh)U.panMesh.position.y=v.pan==='T1'?dip*.5:0;
 /* printer label emerges once the controller recorded the printed label; extraction ribbons lean toward the grille only while extraction is on */
 const eg=v.labelApplied?1:0;U.emerge+=(eg-U.emerge)*(1-Math.exp(-dt*3));if(U.plabel){U.plabel.position.z=-.05*(1-U.emerge)}else{o.paper.visible=U.emerge>.01;o.paper.scale.z=Math.max(.0001,U.emerge*.07)}
 const rg=v.hood?1:0;U.rib+=(rg-U.rib)*(1-Math.exp(-dt*4));o.rib.rotation.x=U.rib*.95+U.rib*Math.sin(U.t*3.1)*.09;
 if(o.stream.visible)U.k.stream.offset.y-=dt*(v.feed==='coarse'?2.4:1.1)}
return Object.assign(U,{build,tick,setMaps,autoMaps,replace,restore,stats(){let tr=0,me=0;if(!U.group)return{meshes:0,triangles:0};U.group.traverse(n=>{if(n.isMesh&&n.visible&&n.geometry.attributes.position){me++;const g=n.geometry;tr+=(g.index?g.index.count:g.attributes.position.count)/3}});return{meshes:me,triangles:Math.round(tr)}}})})();

function wb3dBuild(root){return WB3D.build(root)}
function wb3dTick(snap,dt){return WB3D.tick(snap,dt)}

/* ---- hooks (wrap, never edit the owners) ---- */
if(typeof artWb1Scale==='function')artWb1Scale=function(){};   /* the Tripo floor scale is replaced by this station */
if(typeof worldInit==='function'){const _wb3dInit=worldInit;worldInit=function(){_wb3dInit.apply(this,arguments);try{wb3dBuild()}catch(e){console.warn('wb3d build',e)}}}
if(typeof render3D==='function'){const _wb3dR=render3D;let _wb3dErr=0;render3D=function(dt){try{wb3dTick(typeof wbSnap==='function'?wbSnap():null,dt)}catch(e){if(!_wb3dErr++)console.warn('wb3d tick',e)}return _wb3dR.apply(this,arguments)}}

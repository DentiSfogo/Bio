/* ---------- procedural changing room (no external assets, no spend) ----------
   Industrial changing area of a chemical API plant: powder-coated locker bank with sloped top, louvres, number plates and
   rotary-latch hardware; the player's locker (in front of the 'ppe' point) has a hinged door that opens while the PSA card
   is open and shows the basic PPE inside (items disappear once worn); bench with shoe rack (collision); coverall hook rail
   and helmet shelf on the west wall; PSA board and dispensers by the exit; wall tiles, paint, skirting, door frame, a 2.8 m
   suspended ceiling (first person only) and soft contact shadows.
   One texture atlas (colour + roughness/metalness) carries every opaque part: plain-colour parts point their UVs at a
   palette swatch (constant UV -> mip 0, no bleeding), so the whole room is a handful of draw calls:
   room batch, wall tiles, contact shadows, ceiling, player-locker door (+ up to 4 PPE items while the door is open). */
const SPOG={ok:false,k:0,want:false,ang:1.72,door:null,inside:null,items:{},stats:{},M:{},R:{},u:{}};
/* ----- atlas: 1024 x 1024 colour (sRGB) + roughness (G) / metalness (B) ----- */
const SPOG_D={W:.356,H:1.724,lv:[.07,.017,6,.16,.0065],plate:[.245,.075,.045],card:[.315,.085,.032],hdl:[.874,.05],cyl:.80};
/* slice look: brushed-stainless gowning cabinets (carcass, doors, plinth), stainless bench, white helmets */
const SPOG_PAL=[['#c3c9cd',.4,.5],['#8f9592',.66,0],['#cdd3d7',.36,.55],['#aab2b7',.42,.5],['#15181a',.95,0],['#1d2022',.5,0],['#dcdfe1',.17,1],['#b6bbbe',.33,1],
 ['#c3c8cb',.38,.9],['#efefeb',.3,0],['#eebb12',.32,0],['#2c2f32',.75,0],['#132842',.88,0],['#c6cbce',.3,.35],['#2a2b2d',.5,0],['#5d6064',.85,0],
 ['#bcc3c8',.36,.55],['#dfe2df',.88,0],['#8f989d',.6,0],['#d5d9da',.4,0],['#9fb9c8',.06,.2],['#26476d',.9,0],['#858b8f',.45,.55],['#b9a07c',.55,0]];
const SPOG_P={body:0,inner:1,door:2,plinth:3,recess:4,black:5,chrome:6,ss:7,alu:8,hw:9,hy:10,harn:11,navyD:12,refl:13,leather:14,sole:15,frame:16,paint:17,skirt:18,disp:19,lens:20,navy:21,zarge:22,endg:23};
function spogAtlas(){const S=1024,mk=()=>{const c=document.createElement('canvas');c.width=c.height=S;return c},cv=mk(),rv=mk(),c=cv.getContext('2d'),r=rv.getContext('2d');
 let sd=11;const rnd=()=>(sd=sd*16807%2147483647)/2147483647;const R=SPOG.R;
 const rm=(x,y,w,h,ro,me)=>{r.fillStyle=`rgb(0,${Math.round(ro*255)},${Math.round(me*255)})`;r.fillRect(x,y,w,h)};
 const reg=(k,x,y,w,h)=>(R[k]={px:x,py:y,w,h,u0:x/S,u1:(x+w)/S,v0:1-(y+h)/S,v1:1-y/S});
 c.fillStyle='#808080';c.fillRect(0,0,S,S);rm(0,0,S,S,.6,0);
 const D=SPOG_D;
 /* door front and back (door .356 x 1.724 m): powder coat, folded-edge shading, pressed louvres, name-card holder, wear */
 const door=(k,x0,back)=>{const g=reg(k,x0,0,208,1004),sx=g.w/D.W,sy=g.h/D.H,X=m=>x0+m*sx,Y=m=>m*sy;
  c.fillStyle=SPOG_PAL[2][0];c.fillRect(x0,0,g.w,g.h);rm(x0,0,g.w,g.h,.36,.55);
  for(let i=0;i<900;i++){const v=150+rnd()*90|0;c.fillStyle=`rgba(${v},${v+3},${v+6},${.05+rnd()*.14})`;c.fillRect(x0+rnd()*g.w,rnd()*g.h,.8+rnd(),20+rnd()*220)}
  {const sg=c.createLinearGradient(x0,0,x0+g.w,0);sg.addColorStop(0,'rgba(255,255,255,.10)');sg.addColorStop(.5,'rgba(0,0,0,.05)');sg.addColorStop(1,'rgba(255,255,255,.08)');c.fillStyle=sg;c.fillRect(x0,0,g.w,g.h)}
  for(let i=0;i<2600;i++){const a=rnd()<.5;c.fillStyle=a?'rgba(255,255,255,.022)':'rgba(0,0,0,.035)';c.fillRect(x0+rnd()*g.w,rnd()*g.h,1+rnd(),1+rnd())}
  const lg=c.createLinearGradient(0,0,0,g.h);lg.addColorStop(0,'rgba(255,255,255,.07)');lg.addColorStop(.5,'rgba(255,255,255,0)');lg.addColorStop(1,'rgba(0,0,0,.08)');c.fillStyle=lg;c.fillRect(x0,0,g.w,g.h);
  c.fillStyle='rgba(255,255,255,.16)';c.fillRect(x0,0,g.w,3);c.fillStyle='rgba(0,0,0,.2)';c.fillRect(x0,g.h-3,g.w,3);c.fillStyle='rgba(0,0,0,.1)';c.fillRect(x0,0,2,g.h);c.fillRect(x0+g.w-2,0,2,g.h);
  const [l0,lp,ln,lw,lh]=D.lv;
  for(const top of[l0,D.H-l0-(ln-1)*lp])for(let k2=0;k2<ln;k2++){const cy=Y(top+k2*lp),w=lw*sx,h=Math.max(3,lh*sy),xx=x0+(g.w-w)/2;
   const rad=Math.max(1.5,h*.5);for(let dx=rad*1.6;dx<w-rad;dx+=rad*3.1){c.fillStyle='#12161a';c.beginPath();c.arc(xx+dx,cy,rad,0,7);c.fill();c.fillStyle='rgba(255,255,255,.22)';c.beginPath();c.arc(xx+dx+.5,cy+rad*.9,rad*.5,0,7);c.fill()}rm(xx,cy-h/2,w,h,.7,.3)}
  if(!back){/* name-card holder (clear window, blank card) */const [cy0,cw,ch]=D.card,w=cw*sx,h=ch*sy,xx=x0+(g.w-w)/2,yy=Y(cy0)-h/2;c.fillStyle='#b8bdc0';c.fillRect(xx-2,yy-2,w+4,h+4);c.fillStyle='#f3f3ee';c.fillRect(xx,yy,w,h);c.fillStyle='rgba(120,130,140,.35)';c.fillRect(xx+8,yy+h*.62,w-16,1.5);rm(xx-2,yy-2,w+4,h+4,.18,0);
   /* soft shadow and wear around the rotary latch (free edge = left of the front face) */const hx=X(D.hdl[1]),hy=Y(D.hdl[0]);let rg=c.createRadialGradient(hx,hy,4,hx,hy,46);rg.addColorStop(0,'rgba(0,0,0,.22)');rg.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=rg;c.fillRect(hx-50,hy-60,100,120);
   for(let i=0;i<26;i++){c.strokeStyle=`rgba(255,255,255,${.05+rnd()*.07})`;c.lineWidth=.8;c.beginPath();const a=rnd()*6.28,d=14+rnd()*24;c.moveTo(hx+Math.cos(a)*d,hy+Math.sin(a)*d);c.lineTo(hx+Math.cos(a)*d+rnd()*8-4,hy+Math.sin(a)*d+rnd()*6-3);c.stroke()}
   for(let i=0;i<40;i++){c.fillStyle=`rgba(0,0,0,${.03+rnd()*.05})`;c.fillRect(x0+rnd()*g.w,g.h-6-rnd()*70,4+rnd()*22,1+rnd()*1.5)}}
  else{/* inside: lock case with latch rods at the free edge (right), laminated PSA checklist */const lx=X(D.W-.045),ly=Y(D.hdl[0]);c.fillStyle='rgba(0,0,0,.18)';c.fillRect(lx-9,0,4,g.h);c.fillStyle='#8f969a';c.fillRect(lx-12,8,5,g.h-16);c.fillStyle='#a3a9ac';c.fillRect(lx-22,ly-50,36,100);c.fillStyle='rgba(0,0,0,.25)';c.fillRect(lx-22,ly+48,36,3);rm(lx-22,ly-50,36,100,.4,.6);rm(lx-12,8,5,g.h-16,.4,.6);
   const cx0=x0+30,cy0=Y(.40),cw=g.w-80,chh=118;c.fillStyle='rgba(0,0,0,.18)';c.fillRect(cx0+2,cy0+3,cw,chh);c.fillStyle='#fbfbf7';c.fillRect(cx0,cy0,cw,chh);c.fillStyle='#1d5fb0';c.fillRect(cx0,cy0,cw,22);c.fillStyle='#fff';c.font='800 14px Archivo, Arial, sans-serif';c.textBaseline='middle';c.fillText('Basis-PSA',cx0+8,cy0+11);
   c.fillStyle='#1a1f24';c.font='600 11px Archivo, Arial, sans-serif';['Overall','Sicherheitsschuhe','Helm','Schutzbrille'].forEach((s,i)=>{const yy=cy0+36+i*21;c.strokeStyle='#1a1f24';c.lineWidth=1.2;c.strokeRect(cx0+8,yy-6,11,11);c.fillText(s,cx0+26,yy)});rm(cx0,cy0,cw,chh,.25,0)}};
 door('DF',0,false);door('DB',208,true);
 /* navy twill fabric (coveralls) */
 {const g=reg('FB',416,0,256,512);c.fillStyle='#1c3558';c.fillRect(g.px,g.py,g.w,g.h);rm(g.px,g.py,g.w,g.h,.95,0);c.save();c.beginPath();c.rect(g.px,g.py,g.w,g.h);c.clip();
  for(let i=-g.h;i<g.w;i+=3){c.strokeStyle=i%6?'rgba(255,255,255,.035)':'rgba(0,0,0,.06)';c.lineWidth=1;c.beginPath();c.moveTo(g.px+i,g.py);c.lineTo(g.px+i+g.h,g.py+g.h);c.stroke()}
  for(let i=0;i<70;i++){const x=g.px+rnd()*g.w,y=g.py+rnd()*g.h,rw=10+rnd()*30,rh=30+rnd()*90,rg=c.createRadialGradient(x,y,1,x,y,rh);rg.addColorStop(0,`rgba(0,0,0,${.06+rnd()*.07})`);rg.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=rg;c.save();c.translate(x,y);c.scale(rw/rh,1);c.translate(-x,-y);c.fillRect(x-rh,y-rh,2*rh,2*rh);c.restore()}
  for(let i=0;i<40;i++){const x=g.px+rnd()*g.w,y=g.py+rnd()*g.h;c.strokeStyle=`rgba(255,255,255,${.03+rnd()*.04})`;c.lineWidth=2+rnd()*3;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+rnd()*10-5,y+30,x+rnd()*8-4,y+50+rnd()*60);c.stroke()}c.restore()}
 /* lacquered beech slats, three grain variants */
 {const g=reg('WD',672,0,352,128);c.fillStyle='#c4cbd0';c.fillRect(g.px,g.py,g.w,g.h);rm(g.px,g.py,g.w,g.h,.36,.55);c.save();c.beginPath();c.rect(g.px,g.py,g.w,g.h);c.clip();
  for(let i=0;i<120;i++){const y0=g.py+rnd()*g.h,a=1+rnd()*3,f=.01+rnd()*.03,ph=rnd()*6;c.strokeStyle=`rgba(${190+rnd()*50|0},${195+rnd()*50|0},${200+rnd()*50|0},${.06+rnd()*.16})`;c.lineWidth=.5+rnd()*1.4;c.beginPath();for(let x=0;x<=g.w;x+=6){const y=y0+Math.sin(x*f+ph)*a;x?c.lineTo(g.px+x,y):c.moveTo(g.px+x,y)}c.stroke()}
  for(let i=0;i<14;i++){c.fillStyle=`rgba(70,76,82,${.05+rnd()*.06})`;c.fillRect(g.px+rnd()*g.w,g.py+rnd()*g.h,20+rnd()*60,2+rnd()*3)}c.restore()}
 /* white twill (coverall for the dispensing rooms) */
 {const g=reg('FW',640,768,128,256);c.fillStyle='#e9ecee';c.fillRect(g.px,g.py,g.w,g.h);rm(g.px,g.py,g.w,g.h,.9,0);c.save();c.beginPath();c.rect(g.px,g.py,g.w,g.h);c.clip();for(let i=-g.h;i<g.w;i+=3){c.strokeStyle=i%6?'rgba(255,255,255,.35)':'rgba(120,130,140,.12)';c.lineWidth=1;c.beginPath();c.moveTo(g.px+i,g.py);c.lineTo(g.px+i+g.h,g.py+g.h);c.stroke()}
  for(let i=0;i<24;i++){const x=g.px+rnd()*g.w,y=g.py+rnd()*g.h,rh=20+rnd()*50,rg=c.createRadialGradient(x,y,1,x,y,rh);rg.addColorStop(0,`rgba(90,100,110,${.05+rnd()*.05})`);rg.addColorStop(1,'rgba(90,100,110,0)');c.fillStyle=rg;c.fillRect(x-rh,y-rh,2*rh,2*rh)}c.restore()}
 /* number plates 21..30 (brushed aluminium, black figures) and the player's name card */
 {const g=reg('LB',672,128,350,126);for(let i=0;i<10;i++){const x=g.px+(i%5)*70,y=g.py+Math.floor(i/5)*42,lg=c.createLinearGradient(x,y,x,y+42);lg.addColorStop(0,'#dde1e3');lg.addColorStop(1,'#b6bcbf');c.fillStyle=lg;c.fillRect(x,y,70,42);
   for(let k2=0;k2<14;k2++){c.fillStyle='rgba(255,255,255,.18)';c.fillRect(x+2,y+2+k2*3,66,1)}c.strokeStyle='#7d8488';c.lineWidth=2;c.strokeRect(x+1,y+1,68,40);c.fillStyle='#15191c';c.font='800 27px Archivo, Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(String(21+i),x+35,y+23);rm(x,y,70,42,.32,.75)}
  R.lb=i=>{const x=g.px+(i%5)*70,y=g.py+Math.floor(i/5)*42;return {u0:x/S,u1:(x+70)/S,v0:1-(y+42)/S,v1:1-y/S}};
  const n=reg('NC',672,264,160,48);c.fillStyle='#f6f6f1';c.fillRect(n.px,n.py,n.w,n.h);c.fillStyle='#1d2a36';c.font='800 24px Archivo, Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('SCHULUNG',n.px+80,n.py+25);rm(n.px,n.py,n.w,n.h,.2,0);c.textAlign='left'}
 /* PSA board (0.80 x 0.42 m): ISO-style blue mandatory signs, German (Swiss) wording */
 {const g=reg('SB',416,512,512,256),x0=g.px,y0=g.py;c.fillStyle='#fbfbf8';c.fillRect(x0,y0,g.w,g.h);rm(x0,y0,g.w,g.h,.45,0);c.fillStyle='#1d5fb0';c.fillRect(x0,y0,g.w,50);c.fillStyle='#fff';c.font='800 29px Archivo, Arial, sans-serif';c.textBaseline='middle';c.textAlign='left';c.fillText('Basis-PSA',x0+18,y0+26);
  c.font='600 17px Archivo, Arial, sans-serif';c.textAlign='right';c.fillText('Pflicht im ganzen Betrieb',x0+g.w-16,y0+27);
  const ic=[x=>{x.beginPath();x.arc(0,-27,7,0,7);x.fill();x.beginPath();x.moveTo(-12,-18);x.lineTo(12,-18);x.lineTo(22,6);x.lineTo(16,9);x.lineTo(10,-4);x.lineTo(10,4);x.lineTo(12,34);x.lineTo(3,34);x.lineTo(0,10);x.lineTo(-3,34);x.lineTo(-12,34);x.lineTo(-10,4);x.lineTo(-10,-4);x.lineTo(-16,9);x.lineTo(-22,6);x.closePath();x.fill()},
   x=>{x.beginPath();x.moveTo(-28,-6);x.lineTo(-6,-6);x.lineTo(-6,8);x.lineTo(14,12);x.quadraticCurveTo(28,14,28,24);x.lineTo(-28,24);x.closePath();x.fill();x.fillRect(-28,-24,20,18)},
   x=>{x.beginPath();x.arc(0,8,26,Math.PI,0);x.closePath();x.fill();x.fillRect(-34,6,68,8);x.fillRect(-3,-20,6,12)},
   x=>{x.lineWidth=6;x.strokeStyle='#fff';x.beginPath();x.ellipse(-14,0,13,10,0,0,7);x.stroke();x.beginPath();x.ellipse(14,0,13,10,0,0,7);x.stroke();x.beginPath();x.moveTo(-1,-2);x.lineTo(1,-2);x.stroke();x.beginPath();x.moveTo(-27,-3);x.lineTo(-36,-8);x.moveTo(27,-3);x.lineTo(36,-8);x.stroke()}];
  ['Overall','Sicherheitsschuhe','Helm','Schutzbrille'].forEach((s,i)=>{const cx=x0+64+i*128,cy=y0+124;c.fillStyle='#1d5fb0';c.beginPath();c.arc(cx,cy,50,0,7);c.fill();c.fillStyle='#fff';c.save();c.translate(cx,cy);ic[i](c);c.restore();
   c.fillStyle='#16191c';let f=18;c.font=`700 ${f}px Archivo, Arial, sans-serif`;while(c.measureText(s).width>120&&f>11){f--;c.font=`700 ${f}px Archivo, Arial, sans-serif`}c.textAlign='center';c.fillText(s,cx,y0+202)});
  c.fillStyle='#4a535b';c.font='600 14px Archivo, Arial, sans-serif';c.textAlign='center';c.fillText('Vor dem Betreten der Anlage anziehen · Zustand prüfen',x0+g.w/2,y0+236);c.textAlign='left'}
 /* dispenser fronts: safety glasses (window with stacked glasses), ear plugs (clear tank, yellow foam plugs) */
 {const g=reg('GD',416,768,128,96),x0=g.px,y0=g.py;c.fillStyle='#d6dadb';c.fillRect(x0,y0,g.w,g.h);rm(x0,y0,g.w,g.h,.4,0);const wx=x0+8,wy=y0+8,ww=g.w-16,wh=58,lg=c.createLinearGradient(wx,wy,wx,wy+wh);lg.addColorStop(0,'#c9d6de');lg.addColorStop(1,'#a8bac6');c.fillStyle=lg;c.fillRect(wx,wy,ww,wh);rm(wx,wy,ww,wh,.08,.1);
  for(let k2=0;k2<3;k2++){const yy=wy+14+k2*15;c.strokeStyle='#28323a';c.lineWidth=2;for(const s of[-1,1]){c.beginPath();c.ellipse(x0+64+s*19,yy,16,7,0,0,7);c.stroke()}c.fillStyle='rgba(235,244,250,.55)';for(const s of[-1,1]){c.beginPath();c.ellipse(x0+64+s*19,yy,15,6,0,0,7);c.fill()}c.fillStyle='#28323a';c.fillRect(x0+40,yy-8,48,2.5)}
  c.fillStyle='rgba(255,255,255,.28)';c.beginPath();c.moveTo(wx+70,wy);c.lineTo(wx+88,wy);c.lineTo(wx+50,wy+wh);c.lineTo(wx+32,wy+wh);c.fill();c.fillStyle='#fff';c.fillRect(x0+14,y0+72,g.w-28,16);c.fillStyle='#1d2a36';c.font='700 11px Archivo, Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('Schutzbrillen',x0+64,y0+80.5);c.textAlign='left'}
 {const g=reg('ED',544,768,96,168),x0=g.px,y0=g.py;c.fillStyle='#d7dbdc';c.fillRect(x0,y0,g.w,g.h);rm(x0,y0,g.w,g.h,.4,0);const tw=g.w-12,th=104,tx=x0+6,ty=y0+6,lg=c.createLinearGradient(tx,0,tx+tw,0);lg.addColorStop(0,'#b7c6cf');lg.addColorStop(.5,'#dbe5ea');lg.addColorStop(1,'#aebfc9');c.fillStyle=lg;c.fillRect(tx,ty,tw,th);rm(tx,ty,tw,th,.08,.1);
  for(let i=0;i<140;i++){const px=tx+4+rnd()*(tw-8),py=ty+30+Math.pow(rnd(),.6)*(th-34);c.fillStyle=rnd()<.5?'#f2a516':'#f7c331';c.beginPath();c.ellipse(px,py,4,2.6,rnd()*3,0,7);c.fill()}
  c.fillStyle='rgba(255,255,255,.3)';c.fillRect(tx+10,ty+4,6,th-8);c.fillStyle='#f0b400';c.fillRect(x0,y0+114,g.w,54);rm(x0,y0+114,g.w,54,.45,0);c.fillStyle='#16191c';c.fillRect(x0+30,y0+152,36,8);c.fillStyle='#fff';c.fillRect(x0+8,y0+120,g.w-16,22);c.fillStyle='#16191c';c.font='800 10px Archivo, Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('Gehörschutz',x0+48,y0+131.5);c.textAlign='left'}
 /* palette swatches (constant UV) */
 SPOG_PAL.forEach(([h,ro,me],i)=>{const x=768+(i%8)*32,y=768+Math.floor(i/8)*32;c.fillStyle=h;c.fillRect(x,y,32,32);rm(x,y,32,32,ro,me)});
 const col=new THREE.CanvasTexture(cv);col.encoding=THREE.sRGBEncoding;col.anisotropy=8;const rmt=new THREE.CanvasTexture(rv);rmt.anisotropy=8;
 SPOG.M.a=new THREE.MeshStandardMaterial({map:col,roughnessMap:rmt,metalnessMap:rmt,roughness:1,metalness:1,envMapIntensity:.85});SPOG.M.a.name='spog-atlas';if(typeof gmpUseEnv==='function')gmpUseEnv(SPOG.M.a,.9)}
/* ----- geometry helpers: UV remap to a palette swatch or an atlas region ----- */
function spogPal(i){return [(768+(i%8)*32+16)/1024,1-(768+Math.floor(i/8)*32+16)/1024]}
function spogUV(g,f){const c=g.clone(),u=c.attributes.uv;for(let i=0;i<u.count;i++){const r=f(u.getX(i),u.getY(i),i);u.setXY(i,r[0],r[1])}u.needsUpdate=true;return c}
const spogMapR=(R,u,v)=>[R.u0+(R.u1-R.u0)*u,R.v0+(R.v1-R.v0)*v];
function spogPG(base,key,i){const k=key+'|'+i;return SPOG.u[k]||(SPOG.u[k]=spogUV(base,()=>spogPal(i)))}
function spogRG(base,key,R){const k=key+'|R'+R.u0+','+R.v0+','+R.u1;return SPOG.u[k]||(SPOG.u[k]=spogUV(base,(u,v)=>spogMapR(R,u,v)))}
/* unit box, faces px,nx,py,ny,pz,nz: each face a swatch index or a region */
function spogBoxF(key,F){if(SPOG.u[key])return SPOG.u[key];const g=new THREE.BoxGeometry(1,1,1),u=g.attributes.uv;
 for(let f=0;f<6;f++){const e=F[f];for(let k=0;k<4;k++){const i=f*4+k,a=typeof e==='number'?spogPal(e):spogMapR(e,u.getX(i),u.getY(i));u.setXY(i,a[0],a[1])}}u.needsUpdate=true;return SPOG.u[key]=g}
/* elliptical tube with soft drape noise (cloth); seam at the back (-z) */
function spogTube(rt,rb,ez,h,seg,hs,amp,seed){const g=new THREE.CylinderGeometry(rt,rb,h,seg,hs,false,Math.PI,Math.PI*2),p=g.attributes.position;
 for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const rr=Math.hypot(x,z);if(rr<1e-6)continue;const a=Math.atan2(x,z),n=1+amp*(Math.sin(a*3+seed+y*9)+.6*Math.sin(a*5-seed*1.7+y*5.3));p.setXYZ(i,x*n,y,z*n*ez)}
 g.computeVertexNormals();return g}
/* parent * local transform helper for grouped props */
const spogM4=(P,x,y,z,rx,ry,rz,sx,sy,sz)=>new THREE.Matrix4().multiplyMatrices(P,artMat4(x,y,z,rx,ry,rz,sx,sy,sz));
/* hard hat: lathe shell (elongated), inner shell, brim with front peak, crest and side ribs (tubes on the shell), harness */
function spogHelmetGeo(){if(SPOG.u.helm)return SPOG.u.helm;const prof=[[.113,0],[.1135,.014],[.111,.036],[.104,.066],[.09,.094],[.071,.117],[.047,.132],[.022,.14],[.001,.142]],EZ=1.22;
 const rAt=y=>{for(let i=1;i<prof.length;i++)if(y<=prof[i][1]){const a=prof[i-1],b=prof[i],t=(y-a[1])/(b[1]-a[1]);return a[0]+(b[0]-a[0])*t}return 0};
 const shell=new THREE.LatheGeometry(prof.map(p=>new THREE.Vector2(p[0],p[1])),24);shell.scale(1,1,EZ);shell.computeVertexNormals();
 const inner=new THREE.LatheGeometry(prof.slice().reverse().map(p=>new THREE.Vector2(p[0]*.95,p[1]*.94)),20);inner.scale(1,1,EZ);inner.computeVertexNormals();
 const a=.113,b=.113*EZ,N=40,sh=new THREE.Shape();for(let i=0;i<=N;i++){const t=i/N*Math.PI*2,o=.009+.055*Math.pow(Math.max(0,Math.cos(t)),3),x=(a+o)*Math.sin(t),y=-(b+o)*Math.cos(t);i?sh.lineTo(x,y):sh.moveTo(x,y)}
 const hole=new THREE.Path();for(let i=0;i<=N;i++){const t=-i/N*Math.PI*2,x=(a-.005)*Math.sin(t),y=-(b-.005)*Math.cos(t);i?hole.lineTo(x,y):hole.moveTo(x,y)}sh.holes.push(hole);
 const brim=new THREE.ExtrudeGeometry(sh,{depth:.005,bevelEnabled:false,curveSegments:1});brim.rotateX(-Math.PI/2);{const p=brim.attributes.position;for(let i=0;i<p.count;i++){const z=p.getZ(i);if(z>b-.01)p.setY(i,p.getY(i)-(z-b+.01)*.32)}}brim.computeVertexNormals();
 const rib=(x0,rad)=>{const P=[],ys=[];const ym=(()=>{let y=.142;while(y>0&&rAt(y)<=x0+.002)y-=.002;return y})();
  for(let k=0;k<=12;k++)ys.push(.03+(ym-.03)*k/12);const pt=(y,s)=>{const rr=rAt(y),z=EZ*Math.sqrt(Math.max(0,rr*rr-x0*x0));return new THREE.Vector3(x0,y+.002,s*z)};
  ys.forEach(y=>P.push(pt(y,1)));for(let k=ys.length-2;k>=0;k--)P.push(pt(ys[k],-1));return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P),18,rad,5,false)};
 const crest=rib(0,.0095),ribL=rib(-.052,.0055),ribR=rib(.052,.0055);
 const band=new THREE.TorusGeometry(.091,.006,5,24);band.rotateX(Math.PI/2);band.scale(1,1,EZ);
 return SPOG.u.helm={shell,inner,brim,crest,ribL,ribR,band}}
function spogHelmet(B,mat,x,y,z,ry,sw){const H=spogHelmetGeo(),P=artMat4(x,y,z,0,ry,0,1,1,1),I=new THREE.Matrix4();
 const add=(g,k,s,m)=>B.add(spogPG(g,'helm'+k,s),mat,m?new THREE.Matrix4().multiplyMatrices(P,m):P);
 add(H.shell,'s',sw);add(H.crest,'c',sw);add(H.ribL,'l',sw);add(H.ribR,'r',sw);add(H.brim,'b',sw,artMat4(0,-.002,0,0,0,0,1,1,1));add(H.inner,'i',SPOG_P.harn);add(H.band,'h',SPOG_P.black,artMat4(0,.035,0,0,0,0,1,1,1));
 for(const s of[-1,1])B.add(spogPG(gBox(),'b',SPOG_P.black),mat,spogM4(P,0,.1,0,0,s*.62,0,.014,.004,.2))}
/* safety shoe (toe to local +z), sole on y=0 */
function spogShoe(B,mat,P){const L=SPOG_P.leather,box=(s,x,y,z,w,h,d,rx=0)=>B.add(spogPG(gBox(),'b',s),mat,spogM4(P,x,y,z,rx,0,0,w,h,d)),sp=(s,x,y,z,sx,sy,sz)=>B.add(spogPG(gSph(),'s',s),mat,spogM4(P,x,y,z,0,0,0,sx,sy,sz));
 box(SPOG_P.sole,0,.014,0,.106,.028,.29);sp(L,0,.036,.07,.052,.052,.105);box(L,0,.07,-.055,.098,.088,.15);sp(L,0,.07,-.118,.049,.066,.05);
 B.add(spogPG(gCyl(14),'c14',L),mat,spogM4(P,0,.122,-.066,0,0,0,.05,.03,.058));B.add(spogPG(gCyl(14),'c14',SPOG_P.harn),mat,spogM4(P,0,.1375,-.066,0,0,0,.039,.002,.046));box(L,0,.104,.012,.058,.022,.085,-.45)}
/* hanging work coverall (navy, EN 1149-5 style reflective bands), hang point at the collar = local origin, front = local +z */
function spogCoverall(B,mat,P,seed,white){const F=white?SPOG.R.FW:SPOG.R.FB,fab=(g,k)=>spogRG(g,k,F),add=(g,k,m)=>B.add(fab(g,k),mat,new THREE.Matrix4().multiplyMatrices(P,m)),pal=(g,k,s,m)=>B.add(spogPG(g,k,s),mat,new THREE.Matrix4().multiplyMatrices(P,m));
 const G=SPOG.u.cov||(SPOG.u.cov={torso:spogTube(.205,.196,.3,.74,18,7,.022,1),leg:spogTube(.098,.086,.62,.68,14,6,.028,2),sleeve:spogTube(.06,.05,.8,.56,12,5,.03,3),collar:spogTube(.07,.078,.75,.045,14,1,0,0),
  cuff:spogTube(.053,.053,.82,.035,12,1,0,0),hem:spogTube(.089,.089,.64,.03,12,1,0,0),bandL:spogTube(.092,.091,.64,.05,12,1,0,0),bandS:spogTube(.0575,.056,.82,.04,12,1,0,0)});
 const j=s=>Math.sin(seed*12.9898+s*78.233)*.5;
 add(G.torso,'cT',artMat4(0,-.44,0,0,0,0,1,1,1));add(gSph(),'cS',artMat4(0,-.088,0,0,0,0,.214,.062,.064));add(G.collar,'cC',artMat4(0,-.03,.004,-.15,0,0,1,1,1));add(gSph(),'cX',artMat4(0,-.83,0,0,0,0,.12,.055,.06));
 for(const s of[-1,1]){add(G.leg,'cL',artMat4(s*.1,-1.16,0,0,0,s*.015,1,1,1));pal(G.hem,'cH',SPOG_P.navyD,artMat4(s*.103,-1.485,0,0,0,s*.015,1,1,1));pal(G.bandL,'cB',SPOG_P.refl,artMat4(s*.102,-1.29,0,0,0,s*.015,1,1,1));
  const rz=s*(.05+j(s)*.04);add(G.sleeve,'cV',artMat4(s*.226,-.37,.014,0,0,rz,1,1,1));pal(G.cuff,'cF',SPOG_P.navyD,artMat4(s*.226+Math.sin(rz)*.29,-.665,.014,0,0,rz,1,1,1));pal(G.bandS,'cBs',SPOG_P.refl,artMat4(s*.226+Math.sin(rz)*.2,-.57,.014,0,0,rz,1,1,1));
  pal(gBox(),'b',SPOG_P.navyD,artMat4(s*.097,-.2,.063,0,0,0,.12,.028,.008))}
 pal(gBox(),'b',SPOG_P.navyD,artMat4(0,-.44,.062,0,0,0,.028,.70,.006));pal(gBox(),'b',SPOG_P.ss,artMat4(0,-.085,.068,0,0,0,.012,.02,.006))}
/* ----- the room ----- */
function spogBuild(){const L=W3.props.spogLegacy;
 spogAtlas();const M=SPOG.M.a,P=SPOG_P,R=SPOG.R,G=new THREE.Group();G.name='art-spog';scene.add(G);SPOG.g=G;
 const B=artBatch(),box=(s,x,y,z,w,h,d,ry=0,rx=0,rz=0)=>B.add(spogPG(gBox(),'b',s),M,artMat4(x,y,z,rx,ry,rz,w,h,d)),
  cyl=(s,x,y,z,r,h,rx=0,ry=0,rz=0,sg=12)=>B.add(spogPG(gCyl(sg),'c'+sg,s),M,artMat4(x,y,z,rx,ry,rz,r,h,r)),
  sph=(s,x,y,z,r,sy=1)=>B.add(spogPG(gSph(),'s',s),M,artMat4(x,y,z,0,0,0,r,r*sy,r)),
  seg=(s,a,b,r,sg=8)=>{const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),l=d.length(),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());B.add(spogPG(gCyl(sg),'c'+sg,s),M,new THREE.Matrix4().compose(new THREE.Vector3((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),q,new THREE.Vector3(r,l,r)))},
  pl=(s,x,y,z,w,h,ry=0,rx=0)=>B.add(spogPG(gPl(),'p',s),M,artMat4(x,y,z,rx,ry,0,w,h,1));
 const Y0=.062,XA=13.27,XB=17.13,N=10,CW=(XB-XA)/N,yB=Y0+.10,yT=Y0+1.90,ZF=11.875,ZD=11.877,DT=.018,ZK=11.915,ZW=12.345,D=SPOG_D,PI=5;
 const yDb=yB+.038,yDt=yT-.038,yDc=(yDb+yDt)/2,xc=i=>XA+(i+.5)*CW;SPOG.lk={XA,XB,CW,PI,x:xc(PI)};
 /* --- locker bank: carcass, dark recess behind the gaps, frame, sloped top, recessed plinth --- */
 box(P.body,(XA+XB)/2,(yB+yT)/2,ZW-.003,XB-XA,yT-yB,.006);
 for(const [x,s] of[[XA+.006,1],[XB-.006,-1]])box(P.body,x,(yB+yT)/2,(ZF+ZW)/2,.012,yT-yB,ZW-ZF);
 const x5a=XA+PI*CW,x5b=XA+(PI+1)*CW;box(P.recess,(XA+x5a)/2,(yB+yT)/2,ZK-.002,x5a-XA,yT-yB,.003);box(P.recess,(x5b+XB)/2,(yB+yT)/2,ZK-.002,XB-x5b,yT-yB,.003);
 box(P.body,(XA+XB)/2,yT-.0175,(ZF+ZK)/2,XB-XA,.035,ZK-ZF);box(P.body,(XA+XB)/2,yB+.0175,(ZF+ZK)/2,XB-XA,.035,ZK-ZF);
 for(let i=0;i<=N;i++){const xb=XA+i*CW,h=yT-yB-.07,yc=(yB+yT)/2,z=(ZF+ZK)/2,d=ZK-ZF;
  if(i===0)box(P.body,XA+.007,yc,z,.014,h,d);else if(i===N)box(P.body,XB-.007,yc,z,.014,h,d);
  else if(i%2===0){box(P.body,xb-.006,yc,z,.0095,h,d);box(P.body,xb+.006,yc,z,.0095,h,d)}else box(P.body,xb,yc,z,.02,h,d)}
 {const zf=ZF-.002,zb=ZW,yt2=yT+.30,v=[XA,yT,zf, XA,yt2,zb, XB,yt2,zb, XA,yT,zf, XB,yt2,zb, XB,yT,zf, XA,yT,zf, XA,yT,zb, XA,yt2,zb, XB,yT,zf, XB,yt2,zb, XB,yT,zb],g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();const uv=[],c=spogPal(P.body);for(let i=0;i<v.length/3;i++)uv.push(c[0],c[1]);g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));B.add(g,M,new THREE.Matrix4())}
 box(P.plinth,(XA+XB)/2,Y0+.05,(11.905+ZW)/2,XB-XA-.02,.10,ZW-11.905);
 /* --- doors (player's door is built separately, hinged) --- */
 const DF=R.DF,DB=R.DB,doorG=spogBoxF('door',[P.door,P.door,P.door,P.door,DB,DF]);
 const doorParts=(add,x0,num,local)=>{/* x0 = hinge edge (-x); everything relative to the door's front plane at ZD */
  const W2=D.W/2,cx=x0+W2,z0=local?0:ZD,yc=local?yDc:yDc,fr=cx+W2;
  add(doorG,cx,yc,z0+DT/2,D.W,D.H,DT);
  add(spogBoxF('plate'+num,[P.alu,P.alu,P.alu,P.alu,P.alu,R.lb(num)]),cx,yDt-D.plate[0],z0-.001,D.plate[1],D.plate[2],.002);
  const hx=fr-D.hdl[1],hy=yDt-D.hdl[0];
  add(null,hx,hy,z0-.003,.032,.10,.006,P.black);add(null,hx,hy-.012,z0-.013,.018,.068,.014,P.black);add('cyl',hx,hy+.018,z0-.01,.012,.012,0,P.black);
  add('cyl',hx,yDt-D.cyl,z0-.004,.0095,.008,0,P.chrome);add(null,hx,yDt-D.cyl,z0-.0085,.0018,.009,.001,P.recess);
  const [l0,lp,ln,lw,lh]=D.lv;for(const top of[l0,D.H-l0-(ln-1)*lp])for(let k=0;k<ln;k++)0};
 const addW=(g,x,y,z,w,h,d,s)=>{if(g===null)box(s,x,y,z,w,h,d);else if(g==='cyl')cyl(s,x,y,z,w,h,Math.PI/2,0,0,14);else B.add(g,M,artMat4(x,y,z,0,0,0,w,h,d))};
 for(let i=0;i<N;i++){const num=N-1-i,x0=xc(i)-D.W/2;
  for(const yy of[yDb+.25,yDt-.25])cyl(P.ss,x0-.0015,yy,ZD+.006,.0055,.05,0,0,0,10);
  if(i!==PI)doorParts(addW,x0,num,false)}
 /* --- player's compartment interior (static: hidden by the closed door) --- */
 {const a=x5a+.01,b=x5b-.01,w=b-a,cx=(a+b)/2,dz=(ZK+ZW)/2,dd=ZW-ZK-.01;
  box(P.inner,a-.005,(yB+yT)/2,dz,.01,yT-yB,dd);box(P.inner,b+.005,(yB+yT)/2,dz,.01,yT-yB,dd);box(P.inner,cx,(yB+yT)/2,ZW-.012,w,yT-yB,.01);box(P.inner,cx,yB+.03,dz,w,.01,dd);box(P.inner,cx,yT-.04,dz,w,.01,dd);
  for(const y of[1.0,1.6]){box(P.inner,cx,y+.0075,dz,w,.015,dd);box(P.inner,cx,y-.008,ZK+.006,w,.03,.01)}
  cyl(P.chrome,cx,1.54,12.12,.009,w,0,0,Math.PI/2,10)}
 /* --- bench with shoe rack (x 13.60-14.80, z 10.78-11.12, seat 0.43 m) --- */
 {const X0=13.6,X1=14.8,zc=10.95,F=P.frame,WD=R.WD,sl=k=>({u0:WD.u0,u1:WD.u1,v0:WD.v0+(WD.v1-WD.v0)*k/3,v1:WD.v0+(WD.v1-WD.v0)*(k+1)/3});
  for(const fx of[13.665,14.735]){for(const z of[10.81,11.09]){box(F,fx,Y0+.012+.194,z,.03,.388,.03);box(P.black,fx,Y0+.006,z,.034,.012,.034)}box(F,fx,Y0+.385,zc,.03,.03,.34);box(F,fx,Y0+.10,zc,.025,.02,.30)}
  for(const z of[10.82,11.08])box(F,(X0+X1)/2,Y0+.385,z,1.04,.03,.02);
  for(let k=0;k<5;k++)cyl(P.chrome,(X0+X1)/2,Y0+.112,10.83+k*.06,.0055,1.05,0,0,Math.PI/2,8);
  [10.83,10.95,11.07].forEach((z,k)=>B.add(spogBoxF('slat'+k,[P.endg,P.endg,sl(k),sl(k),sl(k),sl(k)]),M,artMat4((X0+X1)/2,Y0+.4125,z,0,0,0,X1-X0,.025,.1)));
  for(const [x,ry] of[[13.95,Math.PI],[14.42,Math.PI+.12]])for(const s of[-1,1]){const Pm=artMat4(x+s*.062,Y0+.1175,10.95,0,ry+s*.03,0,1,1,1);spogShoe(B,M,Pm)}
  artBlock(0,X0,10.775,X1,11.125);if(typeof NG!=='undefined'&&NG.g)NG.g[0]=null}
 /* --- west wall: hook rail with three coveralls, helmet shelf above --- */
 {const wx=13.2535;box(P.alu,wx+.006,1.80,9.8,.012,.05,2.0);
  for(const z of[9.0,9.55,10.1,10.65]){box(P.alu,wx+.019,1.80,z,.014,.045,.03);seg(P.chrome,[wx+.02,1.795,z],[wx+.095,1.82,z],.0055);seg(P.chrome,[wx+.095,1.82,z],[wx+.104,1.85,z],.0055);sph(P.chrome,wx+.105,1.853,z,.009)}
  [9.0,9.55,10.1].forEach((z,k)=>spogCoverall(B,M,artMat4(wx+.082,1.805,z,0,Math.PI/2+(k-1)*.03,0,1,1,1),k+1,k===1));
  for(const x of[13.30,13.38,13.46,13.54])cyl(P.chrome,x,2.02,9.8,.009,2.0,Math.PI/2,0,0,10);
  for(const z of[8.84,9.8,10.76]){box(P.alu,wx+.003,1.94,z,.006,.2,.035);box(P.alu,13.41,2.0,z,.30,.02,.008);seg(P.alu,[wx+.008,1.855,z],[13.45,1.993,z],.006)}
  [[8.98,P.hw],[9.36,P.hw],[9.74,P.hw],[10.12,P.hw],[10.5,P.hw]].forEach(([z,s],k)=>spogHelmet(B,M,13.405,2.033,z,Math.PI/2+(k%2?.12:-.08),s))}
 /* --- exit wall (inside, east of the door): PSA board, glasses and ear-plug dispensers --- */
 {const zw=8.2635;B.add(spogBoxF('board',[P.alu,P.alu,P.alu,P.alu,R.SB,P.alu]),M,artMat4(16.25,1.86,zw+.006,0,0,0,.80,.42,.008));
  box(P.alu,16.25,2.077,zw+.008,.82,.012,.016);box(P.alu,16.25,1.643,zw+.008,.82,.012,.016);box(P.alu,15.844,1.86,zw+.008,.012,.446,.016);box(P.alu,16.656,1.86,zw+.008,.012,.446,.016);
  B.add(spogBoxF('gdisp',[P.disp,P.disp,P.disp,P.disp,R.GD,P.disp]),M,artMat4(15.97,1.32,zw+.05,0,0,0,.30,.225,.10));box(P.disp,15.97,1.195,zw+.065,.30,.025,.13);
  B.add(spogBoxF('edisp',[P.disp,P.disp,P.disp,P.disp,R.ED,P.disp]),M,artMat4(16.52,1.33,zw+.06,0,0,0,.15,.262,.12));cyl(P.disp,16.52,1.226,zw+.128,.022,.018,Math.PI/2,0,0,16)}
 /* --- mirror frame (mirror from fx.js at x 17.13, z 9.8-10.6, y 0.55-2.05), door frame (Zarge) --- */
 {const x=17.135;box(P.alu,x,1.3,9.7925,.03,1.545,.025);box(P.alu,x,1.3,10.6075,.03,1.545,.025);box(P.alu,x,.54,10.2,.03,.025,.84);box(P.alu,x,2.06,10.2,.03,.025,.84)}
 {const Z=P.zarge;box(Z,13.985,Y0+1.094,8.2,.06,2.188,.15);box(Z,15.215,Y0+1.094,8.2,.06,2.188,.15);box(Z,14.6,2.225,8.2,1.29,.05,.15)}
 /* --- walls: paint above the tiles, aluminium tile edge, skirting --- */
 {const yt=1.662,yc=(yt+2.8)/2,hh=2.8-yt;
  pl(P.paint,13.2535,yc,10.3,4.1,hh,Math.PI/2);pl(P.paint,17.1465,yc,10.305,4.09,hh,-Math.PI/2);pl(P.paint,13.61,yc,8.2535,.72,hh);pl(P.paint,16.19,yc,8.2635,1.92,hh);pl(P.paint,14.6,2.525,8.2635,1.26,.55);pl(P.paint,15.2,2.4,12.3465,3.9,.8,Math.PI);
  box(P.alu,13.256,yt,10.3,.006,.008,4.1);box(P.alu,17.144,yt,10.305,.006,.008,4.09);box(P.alu,13.61,yt,8.256,.72,.008,.006);box(P.alu,16.19,yt,8.266,1.92,.008,.006);
  box(P.skirt,13.2585,Y0+.035,10.06,.01,.07,3.62);box(P.skirt,17.1415,Y0+.035,10.065,.01,.07,3.61);box(P.skirt,13.61,Y0+.035,8.2585,.72,.07,.01);box(P.skirt,16.19,Y0+.035,8.2685,1.92,.07,.01)}
 SPOG.stats.room=B.build(G,{shadow:false});
 /* --- wall tiles (CC0 'tile' set, 0.20 m tiles, 1.6 m high) --- */
 {const T=artPbr('tile',1,1,{roughness:1,envMapIntensity:.7,ns:.35});T.color.setHex(0xd9dddc);T.name='spog-tile';SPOG.M.tile=T;const BT=artBatch(),yt=1.662,h=yt-Y0;
  const wall=(cx,cz,w,ry)=>{const g=new THREE.PlaneGeometry(w,h),u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*w/1.6,u.getY(i)*h/1.6);BT.add(g,T,artMat4(cx,Y0+h/2,cz,0,ry,0,1,1,1))};
  wall(13.2535,10.3,4.1,Math.PI/2);wall(17.1465,10.305,4.09,-Math.PI/2);wall(13.61,8.2535,.72,0);wall(16.19,8.2635,1.92,0);SPOG.stats.tiles=BT.build(G,{shadow:false})}
 /* --- contact shadows (one transparent batch) --- */
 {const cv=artCv(256,192,(x,w,h)=>{x.clearRect(0,0,w,h);[.2,.36,.56].forEach((a,row)=>{const oy=row*64,col=`rgba(14,16,18,${a})`,c0='rgba(14,16,18,0)';
   let g=x.createRadialGradient(32,oy+32,0,32,oy+32,30);g.addColorStop(0,col);g.addColorStop(1,c0);x.fillStyle=g;x.fillRect(0,oy,64,64);
   g=x.createLinearGradient(0,oy+62,0,oy+2);g.addColorStop(0,col);g.addColorStop(1,c0);x.fillStyle=g;x.fillRect(64,oy,64,64);
   x.fillStyle=`rgba(14,16,18,${a/9})`;for(let i=0;i<9;i++){const d=3+i*2.6;x.fillRect(128+d,oy+d,64-2*d,64-2*d)}
   g=x.createLinearGradient(0,oy+2,0,oy+62);g.addColorStop(0,col);g.addColorStop(1,c0);x.fillStyle=g;x.fillRect(192,oy,64,64)})});cv.wrapS=cv.wrapT=THREE.ClampToEdgeWrapping;
  const SM=new THREE.MeshBasicMaterial({map:cv,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});SM.name='spog-ao';SPOG.M.ao=SM;
  /* q(shape, strength 0..2, x,y,z, w,h, rx,ry): shapes 0 blob, 1 gradient dark at v=0, 2 soft box, 3 gradient dark at v=1 */
  const BS=artBatch(),q=(k,st,x,y,z,w,h,rx,ry)=>{const R2={u0:(k*64+2)/256,u1:(k*64+62)/256,v0:1-(st*64+62)/192,v1:1-(st*64+2)/192};BS.add(spogRG(gPl(),'ao'+k+st,R2),SM,artMat4(x,y,z,rx,ry,0,w,h,1))};
  const fy=.0645,FL=-Math.PI/2;
  q(1,2,15.2,fy,11.78,XB-XA,.26,FL,0);
  q(2,1,14.2,fy,10.95,1.42,.62,FL,0);for(const fx of[13.665,14.735])for(const z of[10.81,11.09])q(0,2,fx,fy,z,.13,.13,FL,0);
  q(1,1,13.31,fy,10.06,3.62,.13,FL,-Math.PI/2);q(1,1,17.09,fy,10.06,3.62,.13,FL,Math.PI/2);q(1,1,13.61,fy,8.31,.72,.11,FL,Math.PI);q(1,1,16.19,fy,8.32,1.92,.11,FL,Math.PI);
  for(const z of[9.0,9.55,10.1])q(2,1,13.255,1.05,z,.62,1.62,0,Math.PI/2);q(3,1,13.255,1.94,9.8,2.0,.18,0,Math.PI/2);
  q(2,1,15.97,1.30,8.265,.40,.33,0,0);q(2,1,16.52,1.32,8.265,.24,.38,0,0);q(2,0,16.25,1.86,8.265,.92,.54,0,0);
  for(const [x,z,ry,w] of[[13.2555,10.3,Math.PI/2,4.1],[17.1445,10.3,-Math.PI/2,4.1],[13.61,8.2555,0,.72],[16.19,8.2655,0,1.92]])q(3,0,x,2.71,z,w,.18,0,ry);
  SPOG.stats.ao=BS.build(G,{shadow:false});G.children[G.children.length-1].renderOrder=2}
 /* --- suspended ceiling at 2.80 m (first person only): mineral tiles, T-bar grid, LED panels, diffuser, detector; baked falloff --- */
 {const CX0=13.25,CX1=17.15,CZ0=8.25,CZ1=12.35,S=180,W2=Math.round((CX1-CX0)*S),H2=Math.round((CZ1-CZ0)*S);
  const tx=artCv(W2,H2,(x,w,h)=>{const X=m=>(m-CX0)*S,Z=m=>(CZ1-m)*S;x.fillStyle='#bfc3c3';x.fillRect(0,0,w,h);
   let sd=5;const rnd=()=>(sd=sd*16807%2147483647)/2147483647;for(let i=0;i<9000;i++){x.fillStyle=rnd()<.5?'rgba(255,255,255,.07)':'rgba(0,0,0,.06)';x.fillRect(rnd()*w,rnd()*h,1.4,1.4)}
   for(const [px,pz] of[[15.2,9.4],[15.2,11.2]]){const g=x.createRadialGradient(X(px),Z(pz),20,X(px),Z(pz),260);g.addColorStop(0,'rgba(255,255,255,.22)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,w,h)}
   const e=x.createLinearGradient(0,0,w,0);e.addColorStop(0,'rgba(0,0,0,.16)');e.addColorStop(.12,'rgba(0,0,0,0)');e.addColorStop(.88,'rgba(0,0,0,0)');e.addColorStop(1,'rgba(0,0,0,.16)');x.fillStyle=e;x.fillRect(0,0,w,h);
   const e2=x.createLinearGradient(0,0,0,h);e2.addColorStop(0,'rgba(0,0,0,.14)');e2.addColorStop(.12,'rgba(0,0,0,0)');e2.addColorStop(.88,'rgba(0,0,0,0)');e2.addColorStop(1,'rgba(0,0,0,.18)');x.fillStyle=e2;x.fillRect(0,0,w,h);
   x.fillStyle='#e6e8e8';for(let gx=13.7;gx<17.15;gx+=.6)x.fillRect(X(gx)-2.5,0,5,h);for(let gz=8.8;gz<12.35;gz+=.6)x.fillRect(0,Z(gz)-2.5,w,5);x.fillStyle='rgba(0,0,0,.12)';for(let gx=13.7;gx<17.15;gx+=.6)x.fillRect(X(gx)+2.5,0,1,h);for(let gz=8.8;gz<12.35;gz+=.6)x.fillRect(0,Z(gz)+2.5,w,1);
   for(const [px,pz] of[[15.2,9.4],[15.2,11.2]]){const a=X(px-.3)+4,b=Z(pz-.3)+4,s=.6*S-8;x.fillStyle='#e9ecec';x.fillRect(a-3,b-3,s+6,s+6);const g=x.createLinearGradient(a,b,a,b+s);g.addColorStop(0,'#ffffff');g.addColorStop(.5,'#fbfcfd');g.addColorStop(1,'#ffffff');x.fillStyle=g;x.fillRect(a+3,b+3,s-6,s-6);x.strokeStyle='rgba(180,188,192,.6)';x.lineWidth=2;x.strokeRect(a+3,b+3,s-6,s-6)}
   {const a=X(16.4-.3)+6,b=Z(10.3-.3)+6,s=.6*S-12;x.fillStyle='#d9dcdc';x.fillRect(a,b,s,s);for(let k=0;k<5;k++){x.strokeStyle=k%2?'rgba(0,0,0,.16)':'rgba(255,255,255,.4)';x.lineWidth=3;x.strokeRect(a+8+k*9,b+8+k*9,s-16-k*18,s-16-k*18)}x.fillStyle='#4b5357';x.fillRect(a+s/2-9,b+s/2-9,18,18)}
   {const a=X(14.0-.3)+6,b=Z(11.2-.3)+6,s=.6*S-12;x.fillStyle='#d3d6d6';x.fillRect(a,b,s,s);x.fillStyle='rgba(40,46,50,.55)';for(let k=0;k<12;k++)x.fillRect(a+10,b+10+k*7.5,s-20,3.5)}
   x.fillStyle='#f2f3f2';x.beginPath();x.arc(X(15.2),Z(10.3),9,0,7);x.fill();x.strokeStyle='rgba(0,0,0,.25)';x.lineWidth=1.5;x.stroke();x.fillStyle='#c22';x.beginPath();x.arc(X(15.2)+3,Z(10.3),1.6,0,7);x.fill();
   x.fillStyle='#b44';x.beginPath();x.arc(X(16.4),Z(9.4),4,0,7);x.fill()});tx.wrapS=tx.wrapT=THREE.ClampToEdgeWrapping;tx.anisotropy=4;
  const CM=new THREE.MeshBasicMaterial({map:tx});CM.color.setRGB(1.18,1.18,1.18);CM.name='spog-ceiling';SPOG.M.ceil=CM;const g=new THREE.PlaneGeometry(CX1-CX0,CZ1-CZ0);g.rotateX(Math.PI/2);
  const m=new THREE.Mesh(g,CM);m.position.set((CX0+CX1)/2,2.8,(CZ0+CZ1)/2);m.castShadow=false;m.receiveShadow=false;m.userData.art=1;(W3.props.fpOnly||G).add(m);SPOG.ceil=m}
 /* --- player's locker door: hinged on its -x edge at the front plane, opens towards the room --- */
 {const x0=xc(PI)-D.W/2,pv=new THREE.Group();pv.position.set(x0,0,ZD);pv.userData.dyn=true;G.add(pv);SPOG.door=pv;const BD=artBatch();
  doorParts((g,x,y,z,w,h,d,s)=>{if(g===null)BD.add(spogPG(gBox(),'b',s),M,artMat4(x-x0,y,z,0,0,0,w,h,d));else if(g==='cyl')BD.add(spogPG(gCyl(14),'c14',s),M,artMat4(x-x0,y,z,Math.PI/2,0,0,w,h,w));else BD.add(g,M,artMat4(x-x0,y,z,0,0,0,w,h,d))},x0,N-1-PI,true);
  BD.add(spogBoxF('ncard',[P.alu,P.alu,P.alu,P.alu,P.alu,R.NC]),M,artMat4(D.W/2,yDt-D.card[0],-.0011,0,0,0,D.card[1]-.006,D.card[2]-.006,.0012));
  BD.add(spogPG(gBox(),'b',P.black),M,artMat4(D.W-.055,yDt-.36,DT+.012,0,0,0,.02,.04,.024));
  BD.build(pv,{shadow:false});pv.traverse(o=>{o.userData.dyn=true})}
 /* --- PPE inside the player's locker: one mesh per item, shown only while the door is open and the item is not worn --- */
 {const I=new THREE.Group();I.userData.dyn=true;I.visible=false;G.add(I);SPOG.inside=I;const cx=xc(PI),one=(k,f)=>{const b=artBatch();f(b);b.build(I,{shadow:false});const m=I.children[I.children.length-1];m.userData.dyn=true;m.userData.ppe=k;SPOG.items[k]=m};
  one('casco',b=>spogHelmet(b,M,cx,1.6155,12.11,Math.PI,P.hw));
  one('tuta',b=>{const F=R.FB;[[.30,.03,.335,1.03],[.295,.028,.33,1.059],[.29,.028,.325,1.087]].forEach(([w,h,d,y],k)=>{b.add(spogBoxF('fold'+k,[F,F,F,F,F,F]),M,artMat4(cx+(k-1)*.004,y,12.12,0,(k-1)*.02,0,w,h,d));b.add(spogRG(gCyl(10),'fr',F),M,artMat4(cx+(k-1)*.004,y,12.12-d/2,0,0,Math.PI/2,h*.55,w,h*.55))})});
  one('occhiali',b=>{const y=1.11,z=12.03,box2=(s,x,yy,zz,w,h,d,rx=0)=>b.add(spogPG(gBox(),'b',s),M,artMat4(x,yy,zz,rx,0,0,w,h,d));box2(P.black,cx,y+.036,z,.152,.012,.01);for(const s of[-1,1]){box2(P.lens,cx+s*.037,y+.019,z,.068,.036,.004);box2(P.black,cx+s*.06,y+.004,z+.06,.006,.008,.12)}box2(P.black,cx,y+.026,z-.001,.012,.02,.01)});
  one('scarpe',b=>{for(const s of[-1,1])spogShoe(b,M,artMat4(cx+s*.064,yB+.036,12.12,0,Math.PI+s*.04,0,1,1,1))})}
 if(L)L.visible=false;
 SPOG.stats.tris=0;G.traverse(o=>{if(o.isMesh&&o.geometry.index)SPOG.stats.tris+=o.geometry.index.count/3});SPOG.stats.meshes=0;G.traverse(o=>{if(o.isMesh)SPOG.stats.meshes++});SPOG.ok=true;window.SPOG=SPOG;
 /* QA only (capture comparisons): try another colour/intensity for the changing-room area light of art-shell.js; never called by the game */
 SPOG.qaLight=(c,i)=>{if(typeof ART_AREA!=='undefined'&&ART_AREA.spog){if(c!=null)ART_AREA.spog[0]=c;if(i!=null)ART_AREA.spog[1]=i}return ART_AREA.spog.slice()}}
/* door: eased 0.4 s swing while the PSA card is open; contents follow what is worn */
function spogTick(dt){const c=document.getElementById('card'),open=!!(SPOG.want&&c&&!c.hidden&&c.querySelector('.lock'));if(SPOG.want&&c&&c.hidden)SPOG.want=false;
 const tg=open?1:0;if(SPOG.k!==tg&&(SPOG.k===0||SPOG.k===1)&&window.BIO&&BIO.emit){const q=SPOG.door.getWorldPosition(new THREE.Vector3());try{BIO.emit('anim:locker',{id:'25',state:tg?'open':'close',x:+q.x.toFixed(2),y:+q.y.toFixed(2),z:+q.z.toFixed(2)})}catch(e){}}/* Audio: once per door move start */
 if(SPOG.k!==tg){SPOG.k=tg>SPOG.k?Math.min(1,SPOG.k+dt/.4):Math.max(0,SPOG.k-dt/.4);const k=SPOG.k,e=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;SPOG.door.rotation.y=e*SPOG.ang}
 const vis=SPOG.k>0;if(SPOG.inside.visible!==vis)SPOG.inside.visible=vis;if(vis&&typeof FLD!=='undefined'&&FLD.ppe)for(const k in SPOG.items)SPOG.items[k].visible=!FLD.ppe[k]}
{const c0=cardPPE;cardPPE=function(){SPOG.want=true;return c0.apply(this,arguments)}}
{const c0=closeCard;closeCard=function(){SPOG.want=false;return c0.apply(this,arguments)}}
{const wi=worldInit;worldInit=function(){wi();if(typeof SPOG_TRIPO!=='undefined'&&SPOG_TRIPO)return;try{spogBuild()}catch(e){SPOG.err=String(e&&e.stack||e).slice(0,400);console.warn('art-spog',e)}};
 const wp=worldPre;worldPre=function(dt){wp(dt);if(SPOG.ok)try{spogTick(Math.min(.1,dt||0))}catch(e){if(!SPOG.terr){SPOG.terr=1;console.warn('art-spog tick',e)}}}}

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
/* Tripo variant of the changing room (kept for comparison, not hooked by default): set SPOG_TRIPO=true to load the GLB lockers,
   bench and PPE station instead of the procedural room above (spogBuild is skipped then). */
const SPOG_TRIPO=false;
{const wi=worldInit;worldInit=function(){wi();if(SPOG_TRIPO)try{artSpog()}catch(e){console.warn('art-spog',e)}}}
/* WB1 weighing booth: Tripo floor scale (platform + terminal column) replaces the flat box platform and wall terminal */
function artWb1Scale(){const v=typeof VIS!=='undefined'&&VIS.WB1;if(!v||typeof ASSET==='undefined'||!ASSET.prop_floorscale)return;
 artGlb('prop_floorscale',(src,bb)=>{const sx=bb.max.x-bb.min.x,sz=bb.max.z-bb.min.z,s=1.15/Math.max(sx,sz),h=(bb.max.y-bb.min.y)*s;
  const w=artPlace(src,bb,h,0,0,-.3,sz>sx?Math.PI/2:0,v.g);w.userData.art=1;
  v.g.children.forEach(m=>{const p=m.geometry&&m.geometry.parameters;if(!p)return;if((p.width===.8&&p.height===.08)||(p.width===.5&&p.height===.35)||(p.width===.42&&p.height===.2))m.visible=false})})}
{const wi=worldInit;worldInit=function(){wi();try{artWb1Scale()}catch(e){console.warn('art-wb1',e)}}}

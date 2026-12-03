/* ================= PERSONE VERE: MODELLO glTF + DPI =================
   Operatore, collega, ispettore, formatore e le persone ferme in reparto usano un modello umano con scheletro
   e animazioni (assets/characters/operator.glb, MakeHuman CC0 → Blender headless, vedi tools/pipeline).
   I DPI sono oggetti veri montati sulle ossa: casco con visiera e nervatura, occhiali a mascherina, FFP3,
   semimaschera con filtri P3, cappuccio ventilato con tubo e unità filtrante, schermo facciale, grembiule,
   guanti (colore sui vertici delle mani), rilevatore di gas e tesserino sul petto.
   Se il modello manca o non si carica restano le figure semplici: il simulatore funziona comunque. */
const CHR={ok:false,S:{},clips:{},mix:[],gc:{}};
function chrBytes(uri){const bin=atob(uri.split(',')[1]),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u.buffer}
/* osso prevalente di ogni vertice */
function chrDom(mesh,fn){const g=mesh.geometry,si=g.attributes.skinIndex.array,sw=g.attributes.skinWeight.array,bones=mesh.skeleton.bones,n=g.attributes.position.count;for(let i=0;i<n;i++){let b=0,w=-1;for(let k=0;k<4;k++){if(sw[i*4+k]>w){w=sw[i*4+k];b=si[i*4+k]}}fn(i,bones[b]?bones[b].name:'')}}
/* misure del modello in posa di riposo: testa, petto, bacino (servono a montare i DPI senza numeri a occhio) */
function chrMeasure(K){const D={hd:{top:-9,chin:9,front:-9,back:9,hw:0},ch:{y0:9,y1:-9,front:-9,back:9,hw:0},pv:{y0:9,y1:-9,front:-9,back:9,hw:0},bone:{}},v=new THREE.Vector3();K.src.updateMatrixWorld(true);
 const acc=(o,v)=>{o.front=Math.max(o.front,v.z);o.back=Math.min(o.back,v.z);o.hw=Math.max(o.hw,Math.abs(v.x))};
 K.src.traverse(n=>{if(n.isBone)D.bone[n.name]=new THREE.Vector3().setFromMatrixPosition(n.matrixWorld);if(!n.isSkinnedMesh)return;const nm=n.material.name,p=n.geometry.attributes.position;
  if(nm==='Skin')chrDom(n,(i,b)=>{if(b!=='head')return;v.fromBufferAttribute(p,i).applyMatrix4(n.matrixWorld);D.hd.top=Math.max(D.hd.top,v.y);D.hd.chin=Math.min(D.hd.chin,v.y);acc(D.hd,v)});
  if(nm==='Suit')chrDom(n,(i,b)=>{const o=b==='spine_03'?D.ch:b==='pelvis'?D.pv:null;if(!o)return;v.fromBufferAttribute(p,i).applyMatrix4(n.matrixWorld);o.y0=Math.min(o.y0,v.y);o.y1=Math.max(o.y1,v.y);acc(o,v)})});
 K.D=D}
function chrLoad(){if(typeof ASSET==='undefined'||!ASSET.char_operator||!THREE.GLTFLoader||!THREE.SkeletonUtils)return;
 for(const k of['operator','labcoat']){if(!ASSET['char_'+k])continue;try{new THREE.GLTFLoader().parse(chrBytes(ASSET['char_'+k]),'',g=>{try{const K={k,src:g.scene};if(k==='operator')g.animations.forEach(a=>{CHR.clips[a.name.toLowerCase()]=a});
   const bb=new THREE.Box3().setFromObject(g.scene),h=bb.max.y-bb.min.y;K.scale=h>0?1.77/h:1;K.y0=bb.min.y;chrMeasure(K);if(K.D.hd.top>0){CHR.S[k]=K;if(k==='operator')CHR.ok=true;if(CHR.ok)chrApply(k==='labcoat')}}catch(e){console.warn('chars',e)}},e=>{})}catch(e){}}}
/* colore per vertice: A ovunque, B dove comanda un osso che rispetta la regola (pantaloni, guanti) */
function chrTint(mesh,cA,cB,re,div,K){const key=K.k+mesh.material.name+'|'+cA+'|'+cB+'|'+re.source;if(CHR.gc[key])return CHR.gc[key];const g=mesh.geometry.clone(),n=g.attributes.position.count,a=new Float32Array(n*3),A=new THREE.Color(cA),B=new THREE.Color(cB);
 if(div){B.r/=div[0];B.g/=div[1];B.b/=div[2]}chrDom(mesh,(i,b)=>{const c=re.test(b)?B:A;a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b});g.setAttribute('color',new THREE.BufferAttribute(a,3));return CHR.gc[key]=g}
/* pezzi connessi della tuta (vertici saldati per posizione): è «sopra» il pezzo che tocca petto, spalle o braccia */
function chrParts(mesh,K){if(K.parts)return K.parts;const g=mesh.geometry,p=g.attributes.position,n=p.count,par=new Int32Array(n),key={},find=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i]}return i};
 for(let i=0;i<n;i++){const k=Math.round(p.getX(i)*2000)+','+Math.round(p.getY(i)*2000)+','+Math.round(p.getZ(i)*2000);if(key[k]==null){key[k]=i;par[i]=i}else par[i]=key[k]}
 const ix=g.index.array;for(let i=0;i<ix.length;i+=3){const a=find(ix[i]),b=find(ix[i+1]),c=find(ix[i+2]);par[b]=a;par[find(c)]=a}
 const up={};chrDom(mesh,(i,b)=>{if(/spine_0[23]|clavicle|upperarm|lowerarm|neck/.test(b))up[find(i)]=1});const out=new Uint8Array(n);for(let i=0;i<n;i++)out[i]=up[find(i)]?1:0;return K.parts=out}
function chrSuit(mesh,cT,cB,K){const key=K.k+'suit|'+cT+'|'+cB;if(CHR.gc[key])return CHR.gc[key];const pt=chrParts(mesh,K),g=mesh.geometry.clone(),n=pt.length,a=new Float32Array(n*3),T=new THREE.Color(cT),B=new THREE.Color(cB);for(let i=0;i<n;i++){const c=pt[i]?T:B;a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b}g.setAttribute('color',new THREE.BufferAttribute(a,3));return CHR.gc[key]=g}
const CHM={};
function chm(k,f){return CHM[k]||(CHM[k]=f())}
function chrArc(g,mat,rx,rz,y,zc,a0,a1,tube,dy=0){const pts=[];for(let i=0;i<=18;i++){const a=a0+(a1-a0)*i/18;pts.push(new THREE.Vector3(rx*Math.sin(a),y+dy*Math.cos(a),zc+rz*Math.cos(a)))}return mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),24,tube,5,false),mat,0,0,0,g)}
/* ---- DPI: coordinate nel sistema della persona (y in alto, z in avanti, metri), H = misure della testa ---- */
function gearHelmet(g,H,col){const m=sm(col,{roughness:.36}),yr=H.top-.07,zc=H.zc+.006,rx=H.hw+.032,ry=H.top-yr+.034,rz=H.dep/2+.024;
 const sh=mk(new THREE.SphereGeometry(1,28,12,0,Math.PI*2,0,Math.PI/2),m,0,yr,zc,g);sh.scale.set(rx,ry,rz);
 const tg=new THREE.TorusGeometry(1,.05,6,32);tg.rotateX(Math.PI/2);const rim=mk(tg,m,0,yr,zc,g);rim.scale.set(rx,.13,rz);
 const pk=mk(new THREE.CylinderGeometry(1,1,1,22,1,false,-Math.PI/2,Math.PI),m,0,yr-.004,zc+.01,g);pk.scale.set(rx*.9,.007,rz+.045);pk.rotation.x=.13;
 const rd=mk(new THREE.TorusGeometry(1,.1,6,18,Math.PI),m,0,yr,zc,g);rd.rotation.y=Math.PI/2;rd.scale.set(rz*.985,ry*.99,.15);
 for(const s of[-1,1]){const sl=bx(.004,.022,.034,chm('dk',()=>sm(0x23282d,{roughness:.6})),s*(rx+.001),yr+.014,zc-.01,g);sl.castShadow=false}
 return yr}
function gearGlasses(g,H){const r=H.hw+.014,zl=H.front-.014-r,ye=H.eye,gl=chm('lens',()=>new THREE.MeshPhysicalMaterial({color:0xdff1fb,transparent:true,opacity:.3,roughness:.04,metalness:0,side:THREE.DoubleSide,depthWrite:false})),fr=chm('dk',()=>sm(0x23282d,{roughness:.6}));
 const l=mk(new THREE.CylinderGeometry(r,r,.04,22,1,true,-.98,1.96),gl,0,ye-.004,zl,g);l.castShadow=false;
 chrArc(g,fr,r,r,ye+.017,zl,-1.0,1.0,.003);for(const s of[-1,1]){const a=new THREE.Vector3(s*r*Math.sin(1),ye+.017,zl+r*Math.cos(1)),b=new THREE.Vector3(s*(H.hw+.004),ye+.008,H.zc-.035);mk(new THREE.TubeGeometry(new THREE.LineCurve3(a,b),1,.003,5,false),fr,0,0,0,g)}}
function gearCup(g,H,mat,w,h,d){const cg=new THREE.SphereGeometry(1,18,10,0,Math.PI*2,0,Math.PI/2);cg.rotateX(Math.PI/2);const z0=H.front-.058,c=mk(cg,mat,0,H.mouth+.018,z0,g);c.scale.set(w,h,d);return z0}
function gearFFP(g,H){const wm=chm('ffp',()=>sm(0xf3f3ee,{roughness:.95})),ym=chm('strap',()=>sm(0xf2c200,{roughness:.8})),z0=gearCup(g,H,wm,.052,.06,.07);
 const v=cy(.017,.019,.012,chm('ffpv',()=>sm(0xdcdcd6,{roughness:.6})),.0,H.mouth+.004,z0+.068,g,16);v.rotation.x=Math.PI/2;bx(.046,.005,.004,chm('alu',()=>sm(0xc9ced3,{metalness:.9,roughness:.35})),0,H.mouth+.068,z0+.035,g);
 chrArc(g,ym,H.hw+.004,H.dep/2-.006,H.eye+.035,H.zc,.72,Math.PI*2-.72,.0022,-.035);chrArc(g,ym,H.hw*.8,H.dep/2*.78,H.mouth-.012,H.zc-.012,.62,Math.PI*2-.62,.0022,.02)}
function gearHalf(g,H){const dm=chm('half',()=>sm(0x4b545c,{roughness:.55})),bk=chm('dk',()=>sm(0x23282d,{roughness:.6})),fm=chm('p3',()=>sm(0xf1f1ee,{roughness:.8})),mg=chm('mag',()=>sm(0xb0237a,{roughness:.6})),z0=gearCup(g,H,dm,.047,.054,.064);
 const v=cy(.022,.024,.016,bk,0,H.mouth-.004,z0+.06,g,16);v.rotation.x=Math.PI/2;
 for(const s of[-1,1]){const fg=new THREE.Group();fg.position.set(s*.058,H.mouth+.006,z0+.026);fg.rotation.set(0,s*.95,0);g.add(fg);const f=cy(.04,.04,.024,fm,0,0,.012,fg,20);f.rotation.x=Math.PI/2;const r=cy(.0405,.0405,.007,mg,0,0,.012,fg,20);r.rotation.x=Math.PI/2}
 chrArc(g,bk,H.hw+.004,H.dep/2-.006,H.eye+.04,H.zc,.75,Math.PI*2-.75,.003,-.04);chrArc(g,bk,H.hw*.8,H.dep/2*.78,H.mouth-.012,H.zc-.012,.62,Math.PI*2-.62,.003,.02)}
function gearHood(g,H){const wm=chm('hood',()=>sm(0xf1f3f4,{roughness:.92,side:THREE.DoubleSide})),vm=chm('lens2',()=>new THREE.MeshPhysicalMaterial({color:0xcfe6f5,transparent:true,opacity:.28,roughness:.05,side:THREE.DoubleSide,depthWrite:false})),yc=(H.top+H.chin)/2+.012,rx=H.hw+.055,ry=(H.top-H.chin)/2+.06,rz=H.dep/2+.05;
 const part=(geo,mat)=>{const m=mk(geo,mat,0,yc,H.zc,g);m.scale.set(rx,ry,rz);return m},T0=.27*Math.PI,T1=.7*Math.PI,P0=Math.PI/2-1.0;
 part(new THREE.SphereGeometry(1,24,8,0,Math.PI*2,0,T0),wm);part(new THREE.SphereGeometry(1,24,6,0,Math.PI*2,T1,Math.PI-T1),wm);part(new THREE.SphereGeometry(1,20,8,P0+2.0,Math.PI*2-2.0,T0,T1-T0),wm);part(new THREE.SphereGeometry(1,14,8,P0,2.0,T0,T1-T0),vm).castShadow=false;
 const cape=mk(new THREE.CylinderGeometry(rx*.82,H.shw||.23,.16,20,1,true),wm,0,H.chin-.07,H.zc-.01,g);cape.scale.z=.8}
function gearShield(g,H,yr){const y1=yr!=null?yr:H.top-.07,r=H.dep/2+.045,vm=chm('lens3',()=>new THREE.MeshPhysicalMaterial({color:0xd8ecf8,transparent:true,opacity:.26,roughness:.04,side:THREE.DoubleSide,depthWrite:false})),bk=chm('dk',()=>sm(0x23282d,{roughness:.6}));
 const s=mk(new THREE.CylinderGeometry(r,r,.215,22,1,true,-1.2,2.4),vm,0,y1-.105,H.zc,g);s.scale.x=(H.hw+.04)/r;s.castShadow=false;const b=mk(new THREE.CylinderGeometry(r+.002,r+.002,.022,22,1,true,-1.25,2.5),bk,0,y1+.004,H.zc,g);b.scale.x=(H.hw+.04)/r}
/* ---- un'istanza: clone con il suo scheletro, colori e DPI ---- */
function chrMake(o){const K=(o.coat&&CHR.S.labcoat)||CHR.S.operator,hs=o.h||1,s=K.scale*hs,root=THREE.SkeletonUtils.clone(K.src),B={},D=K.D;root.scale.setScalar(s);root.position.y=-K.y0*s;
 const top=o.top!=null?o.top:0x24507f,bot=o.bot!=null?o.bot:top,HAND=/hand|index|middle|ring|pinky|thumb/,ARM=/hand|index|middle|ring|pinky|thumb|lowerarm/;
 root.traverse(n=>{if(n.isBone)B[n.name]=n;if(!n.isSkinnedMesh)return;n.castShadow=true;n.receiveShadow=true;n.frustumCulled=false;const nm=n.material.name;
  if(nm==='Suit'){const m=n.material.clone();m.color.setHex(0xffffff);m.vertexColors=true;n.material=m;n.geometry=K.k==='labcoat'?chrSuit(n,top,top,K):chrSuit(n,top,bot,K)}
  else if(nm==='Clothes'){const m=n.material.clone();m.color.setHex(bot);n.material=m}
  else if(nm==='Skin'&&(o.gloves!=null||o.skin!=null)){const m=n.material.clone();m.vertexColors=true;n.material=m;const sk=o.skin!=null?o.skin:0xffffff;n.geometry=o.gloves!=null?chrTint(n,sk,o.gloves,o.glong?ARM:HAND,[.8,.62,.52],K):chrTint(n,sk,sk,HAND,null,K)}
  else if((nm==='Hair'||nm==='Brows')&&o.hair!=null){const m=n.material.clone();m.color.setHex(o.hair);n.material=m}
  if(nm==='Hair'&&o.mask==='papr')n.visible=false});
 root.updateMatrixWorld(true);
 /* supporto allineato alla persona, agganciato a un osso: i DPI si descrivono in metri, y in alto e z in avanti */
 const mount=bn=>{const b=B[bn];if(!b)return null;const p=new THREE.Vector3().setFromMatrixPosition(b.matrixWorld),h=new THREE.Group();new THREE.Matrix4().copy(b.matrixWorld).invert().multiply(new THREE.Matrix4().makeTranslation(p.x,p.y,p.z)).decompose(h.position,h.quaternion,h.scale);b.add(h);const g=new THREE.Group();g.position.set(-p.x,-p.y,-p.z);h.add(g);return g};
 const Y=v=>(v-K.y0)*s,W=v=>v*s,hd=D.hd,H={top:Y(hd.top),chin:Y(hd.chin),front:W(hd.front),back:W(hd.back),hw:W(hd.hw)};H.dep=H.front-H.back-.022;H.zc=(H.front-.022+H.back)/2;H.eye=H.top-(H.top-H.chin)*.46;H.mouth=H.chin+(H.top-H.chin)*.26;H.shw=W(D.ch.hw)*.62;
 const hg=mount('head');
 if(hg){let yr=null;if(o.mask==='papr')gearHood(hg,H);else{if(o.helm!=null)yr=gearHelmet(hg,H,o.helm);if(o.mask==='ffp')gearFFP(hg,H);if(o.mask==='half')gearHalf(hg,H)}
  if(o.glasses&&o.mask!=='papr')gearGlasses(hg,H);if(o.visor&&o.mask!=='papr')gearShield(hg,H,yr)}
 const cg=mount('spine_03'),ch=D.ch,cF=W(ch.front),cy0=Y(ch.y0),cy1=Y(ch.y1),cY=cy0+(cy1-cy0)*.5;
 if(cg){if(o.det){const dg=new THREE.Group();dg.position.set(.088,cY,cF-.012+(o.apron?.034:0));dg.rotation.x=-.12;cg.add(dg);bx(.052,.09,.03,chm('yel',()=>sm(0xf2c200,{roughness:.5})),0,0,.015,dg);bx(.036,.026,.002,chm('scr',()=>sm(0x0e1a16,{roughness:.2,emissive:0x123a2a})),0,.016,.031,dg);bx(.03,.012,.004,chm('dk',()=>sm(0x23282d,{roughness:.6})),0,-.022,.031,dg);cy(.004,.004,.003,chm('led',()=>sm(0x39d67a,{emissive:0x1f8a4c})),.016,-.004,.031,dg,8).rotation.x=Math.PI/2}
  if(o.badge){const bg=new THREE.Group();bg.position.set(-.09,cY-.004,cF-.004);bg.rotation.x=-.06;cg.add(bg);bx(.054,.086,.002,chm('wh',()=>sm(0xfbfbfa,{roughness:.5})),0,0,.004,bg);bx(.054,.018,.0022,sm(o.badge,{roughness:.5}),0,.034,.0042,bg);bx(.024,.03,.0022,chm('ph',()=>sm(0xb9c2c9,{roughness:.6})),-.01,-.004,.0042,bg);bx(.006,.03,.006,chm('dk',()=>sm(0x23282d,{roughness:.6})),0,.055,.004,bg)}
  if(o.mask==='papr'){const hm=chm('hose',()=>sm(0x3a4047,{roughness:.7})),bz=W(ch.back);mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0,H.chin+.02,H.back-.03),new THREE.Vector3(.05,cy1-.02,bz-.07),new THREE.Vector3(.04,cy0+.02,bz-.06),new THREE.Vector3(0,cy0-.16,bz-.045)]),20,.016,8,false),hm,0,0,0,cg)}}
 const pg=mount('pelvis'),pv=D.pv;
 if(pg&&o.mask==='papr'){const py=Y(pv.y1)-.03,pb=W(pv.back);bx(.2,.13,.065,chm('half',()=>sm(0x4b545c,{roughness:.55})),0,py,pb-.04,pg);const f=cy(.045,.045,.03,chm('p3',()=>sm(0xf1f1ee,{roughness:.8})),-.13,py,pb-.035,pg,18);f.rotation.z=Math.PI/2;
  const tg=new THREE.TorusGeometry(1,.06,6,28);tg.rotateX(Math.PI/2);const bl=mk(tg,chm('dk',()=>sm(0x23282d,{roughness:.6})),0,py+.02,(W(pv.front)+pb)/2,pg);bl.scale.set(W(pv.hw)+.012,.35,(W(pv.front)-pb)/2+.012)}
 const ag=o.apron?mount('spine_02'):null;
 if(ag){const am=chm('apron',()=>sm(0x1f6a50,{roughness:.42,side:THREE.DoubleSide})),zc=(cF+W(ch.back))/2,rz=(cF-W(ch.back))/2+.03,rx=W(D.pv.hw)+.035,y1=cy1-.07,y0=Y(D.bone.calf_l?D.bone.calf_l.y:.5*hd.top)-.08;
  const a=mk(new THREE.CylinderGeometry(1,1.16,y1-y0,16,1,true,-1.15,2.3),am,0,(y1+y0)/2,zc,ag);a.scale.set(rx,1,rz);
  for(const sd of[-1,1])mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(sd*.085,y1,zc+rz*.93),new THREE.Vector3(sd*.075,cy1+.085,zc+.03),new THREE.Vector3(sd*.03,cy1+.07,zc-rz*.8)]),10,.006,5,false),am,0,0,0,ag)}
 if(o.clip&&B.hand_r){const k=new THREE.Group(),ws=new THREE.Vector3();B.hand_r.getWorldScale(ws);k.scale.setScalar(1/ws.x);B.hand_r.add(k);const c=new THREE.Group();c.position.set(0,.13,.02);c.rotation.set(0,0,0);k.add(c);bx(.215,.31,.008,chm('clipb',()=>sm(0x6b4a2a,{roughness:.7})),0,0,0,c);bx(.19,.27,.003,chm('wh',()=>sm(0xfbfbfa,{roughness:.5})),0,-.008,.006,c);bx(.09,.022,.012,chm('alu',()=>sm(0xc9ced3,{metalness:.9,roughness:.35})),0,.14,.008,c)}
 const mixer=new THREE.AnimationMixer(root),A={};for(const k of['walk','idle'])if(CHR.clips[k]){A[k]=mixer.clipAction(CHR.clips[k]);A[k].play();A[k].setEffectiveWeight(k==='idle'?1:0)}
 if(A.idle)A.idle.time=Math.random()*2.5;mixer.update(0);
 /* head and neck for the gaze/speech layer (chrHead): rest pose kept to reset bones the clips do not animate, so nothing accumulates */
 const hb=B.head||null,nb=B.neck_01||B.neck||null;return {root,mixer,A,w:0,hd:hb,nk:nb,hq0:hb?hb.quaternion.clone():null,nq0:nb?nb.quaternion.clone():null,hy:0,hp:0,sp:0,ph:Math.random()*6}}
function chrSwap(holder,o,old){if(old){holder.remove(old.root);const i=CHR.mix.indexOf(old);if(i>=0)CHR.mix.splice(i,1)}else holder.children.slice().forEach(c=>{c.visible=false});const c=chrMake(o);holder.add(c.root);CHR.mix.push(c);return c}
/* chi indossa cosa */
const CHW={op2:{top:0x24507f,helm:0xf2c200,glasses:1,gloves:0x4a5560,det:1,badge:0x2f5d8a,skin:0xf2dccb,h:1.02},
 isp:{coat:1,top:0xf4f5f6,bot:0x39424d,helm:0xffffff,glasses:1,clip:1,badge:0xc4372b,h:.99},
 trainer:{coat:1,top:0xf4f5f6,bot:0x24507f,helm:0x2f7fd0,glasses:1,clip:1,badge:0x1f8a4c,skin:0xe6cdb8,h:.97}};
function chrMe(){const P=FLD.ppe||{};return {top:P.mono?0xf3f5f6:P.tuta?0x24507f:0x8d979f,bot:P.mono?0xf3f5f6:P.tuta?0x24507f:0x39424d,helm:P.casco&&!P.papr?0xffffff:null,glasses:!!P.occhiali,mask:P.papr?'papr':P.resp?'ffp':null,visor:!!P.visiera,apron:!!P.grembiule,det:!!P.gasdet,badge:0x2f5d8a,
  gloves:P.gchim?0x2f8f5f:P.guanti2?0x3f74c9:P.guanti?0x4a5560:null,glong:!!P.gchim}}
function chrSig(){const P=FLD.ppe||{};return Object.keys(P).filter(k=>P[k]).sort().join(',')}
function chrApply(redo){if(!CHR.ok||!W3.ok)return;
 /* il camice arriva dopo: chi lo porta viene rivestito */
 if(redo){for(const id in NPC){const n=NPC[id],w=CHW[id];if(w&&w.coat&&n.m.glb)n.m.glb=chrSwap(n.m.g,w,n.m.glb)}(window.PEOPLE||[]).forEach(p=>{if(p.glb&&p.glb!==1&&p.wear&&p.wear.coat)p.glb=chrSwap(p.g,p.wear,p.glb)})}
 for(const id in NPC){const n=NPC[id];if(n.m.glb)continue;n.m.glb=chrSwap(n.m.g,CHW[id]||CHW.op2)}
 if(W3.me&&!W3.me.glb){W3.me.sig=chrSig();W3.me.glb=chrSwap(W3.me.g,chrMe());W3.me.gear=null}
 const SK=[0xffffff,0xeed6c4,0xd9b99f,0xf6e6da],HT=[1,.96,1.03,.94,1.01];
 (window.PEOPLE||[]).forEach((p,i)=>{if(p.glb)return;const z=p.g.position.z,inAnnex=z>8,white=p.col===0xf4f6f8,lab=inAnnex&&white;
  if(NPC.op2&&Math.hypot(p.g.position.x-NPC.op2.x,z-NPC.op2.z)<.4&&p.g.position.y<1){p.glb=1;p.g.visible=false;return}
  p.wear={coat:lab,top:white?0xf2f4f5:p.col===0x2f5d8a?0x24507f:p.col,bot:lab?0x39424d:white?0xf2f4f5:p.col===0x2f5d8a?0x24507f:p.col,helm:inAnnex?null:p.helm,glasses:!inAnnex||lab,gloves:lab?0x3f74c9:inAnnex?null:0x4a5560,mask:white&&!inAnnex&&p.g.position.y<1&&p.g.position.x<-11?'ffp':null,det:!inAnnex,badge:0x2f5d8a,skin:SK[(i+1)%SK.length],h:HT[i%HT.length]};p.glb=chrSwap(p.g,p.wear)})}
function chrTick(dt){if(!CHR.ok)return;for(const id in NPC){const n=NPC[id],c=n.m.glb;if(!c)continue;const mv=n.path.length?1:0;c.w+=(mv-c.w)*Math.min(1,dt*6);if(c.A.walk){c.A.walk.setEffectiveWeight(c.w);c.A.walk.timeScale=clamp(n.v/1.35,.7,1.9)}if(c.A.idle)c.A.idle.setEffectiveWeight(1-c.w)}
 const cx=PL.x,cz=PL.z;for(const c of CHR.mix){const p=c.root.parent;if(!p||!p.visible)continue;const d=Math.abs(p.position.x-cx)+Math.abs(p.position.z-cz);if(d<45)c.mixer.update(dt)}
 try{chrHead(dt)}catch(e){if(!CHR.herr){CHR.herr=1;console.warn('chrHead',e)}}}
/* ---------- gaze and speech (BIO-04): ONE writer for head and neck of every NPC ----------
   Runs after the animation mixer. Bones the clips do not animate are first put back to their rest pose (no drift).
   Target: the player when the NPC is idle and attentive (n.look) or speaking, within 7 m and not behind the shoulders;
   otherwise straight ahead (or down at the clipboard while working). Angles are clamped (yaw ±60°, pitch -25°..+17°) and
   damped with a time constant (frame-rate independent), split 40 % neck / 60 % head. While the NPC speaks a small nod/sway
   fades in and out (no lip-sync is claimed). Speaking = the trainer during her demonstration line, or a crew member whose
   radio/colleague message is on screen. */
const _hq=new THREE.Quaternion(),_hq2=new THREE.Quaternion(),_hpq=new THREE.Quaternion(),_hv=new THREE.Vector3(),_hax=new THREE.Vector3(),_hup=new THREE.Vector3(0,1,0);
/* contract §2: voice:start/voice:end {code,kind,speaker} from Audio drive the talk layer of the speaking NPC only (bus.js; no-op without it) */
const CHR_TALK={};function chrTalkBus(){if(CHR_TALK.on||!window.BIO||!BIO.on)return;CHR_TALK.on=1;
 BIO.on('voice:start',p=>{if(p&&p.speaker)CHR_TALK[p.speaker]=performance.now()+((p.dur||8)+1)*1000});BIO.on('voice:end',p=>{if(p&&p.speaker)delete CHR_TALK[p.speaker]})}
function chrSpeaking(id){chrTalkBus();if(CHR_TALK[id]&&performance.now()<CHR_TALK[id])return true;try{if(id==='trainer'&&typeof UXD!=='undefined'&&UXD.run&&UXD.run.phase==='say'&&typeof UX!=='undefined'&&UX.say)return true;
 if(typeof CREW_RT!=='undefined'&&CREW_RT.ui&&typeof crewS==='function'){const m=(crewS().msgs||[]).find(x=>x.id===CREW_RT.ui.id);if(m&&m.from&&typeof CREW_LOOK!=='undefined'&&CREW_LOOK[m.from]&&CREW_LOOK[m.from].npc===id)return true}}catch(e){}return false}
function chrHeadRot(b,q0,yaw,pitch,ry){if(!b)return;if(!b.userData.anim)b.quaternion.copy(q0);b.parent.updateWorldMatrix(true,false);b.parent.getWorldQuaternion(_hpq);
 /* yaw about world up, pitch about the NPC's (yawed) right axis, expressed in the parent's space */
 _hq.setFromAxisAngle(_hup,yaw);_hax.set(Math.cos(ry+yaw),0,-Math.sin(ry+yaw));_hq2.setFromAxisAngle(_hax,-pitch);_hq.premultiply(_hq2);
 const inv=_hpq.clone().invert();_hq.premultiply(inv).multiply(_hpq);b.quaternion.premultiply(_hq)}
function chrHead(dt){if(!CHR.ok||!cam)return;const T=performance.now()/1000,kd=1-Math.exp(-dt/.22),ks=1-Math.exp(-dt/.2);
 if(!CHR.animB&&CHR.clips.idle){CHR.animB={};for(const k in CHR.clips)for(const tr of CHR.clips[k].tracks)CHR.animB[tr.name.split('.')[0]]=1}
 for(const id in NPC){const n=NPC[id],c=n.m.glb;if(!c||!c.hd||!n.vis||!n.m.g.visible)continue;if(Math.abs(n.x-PL.x)+Math.abs(n.z-PL.z)>30)continue;
  if(c.hd.userData.anim==null){c.hd.userData.anim=!!(CHR.animB&&CHR.animB[c.hd.name]);if(c.nk)c.nk.userData.anim=!!(CHR.animB&&CHR.animB[c.nk.name])}
  const spk=chrSpeaking(id);c.sp+=((spk?1:0)-c.sp)*ks;
  let ty=0,tp=c.work?-.32:0;const hx=n.x,hy=n.y+1.62,hz=n.z,dx=cam.position.x-hx,dy=cam.position.y-hy,dz=cam.position.z-hz,dh=Math.hypot(dx,dz);
  if((n.look||spk)&&!n.path.length&&dh<7&&dh>.35){let a=Math.atan2(dx,dz)-n.ry;while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;if(Math.abs(a)<1.75){ty=clamp(a,-1.05,1.05);tp=clamp(Math.atan2(dy,dh),-.44,.3)}}
  c.hy+=(ty-c.hy)*kd;c.hp+=(tp-c.hp)*kd;c.ph+=dt;
  const nod=c.sp*(.035*Math.sin(c.ph*2*Math.PI*1.55)+.015*Math.sin(c.ph*2*Math.PI*2.7+1.3)),sway=c.sp*.022*Math.sin(c.ph*2*Math.PI*.55);
  const yaw=c.hy+sway,pitch=c.hp+nod;c.dbg={yaw,pitch,spk:c.sp};
  chrHeadRot(c.nk,c.nq0,yaw*.4,pitch*.4,n.ry);chrHeadRot(c.hd,c.hq0,yaw*.6,pitch*.6,n.ry+yaw*.4)}}
/* agganci: carica dopo la costruzione del reparto, anima a ogni fotogramma, rivesti l'operatore quando cambia i DPI */
{const init0=worldInit,pre0=worldPre,gear0=typeof avatarGear==='function'?avatarGear:null;
 worldInit=function(){init0();chrLoad();window.CHRDBG={CHR,chrSwap,scene,W3,npcGo}};
 worldPre=function(dt){pre0(dt);chrTick(dt)};
 if(gear0)avatarGear=function(){const me=W3.me;if(me&&me.glb){const sg=chrSig();if(sg!==me.sig){me.sig=sg;me.glb=chrSwap(me.g,chrMe(),me.glb)}return}gear0()}}

/* ---------- oggetti reali (Poly Haven, CC0) al posto delle primitive: estintori ---------- */
function propLoad(key,cb){if(typeof ASSET==='undefined'||!ASSET[key]||!THREE.GLTFLoader)return;try{new THREE.GLTFLoader().parse(chrBytes(ASSET[key]),'',g=>{g.scene.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true}});const bb=new THREE.Box3().setFromObject(g.scene);cb(g.scene,bb)},()=>{})}catch(e){}}
function propsApply(){
 propLoad('prop_korean_fire_extinguisher_01',(src,bb)=>{const h=bb.max.y-bb.min.y,s=.58/h;(window.EXTM||[]).forEach(e=>{e.m.forEach(m=>m.visible=false);const o=src.clone();o.scale.setScalar(s);o.position.set(e.x,e.y-bb.min.y*s+.02,e.z);scene.add(o)})});
}
{const init1=worldInit;worldInit=function(){init1();propsApply()}}
/* ---------- Alex · Ausbilderin (owner decision: female single trainer) ----------
   Tripo Studio character (assets/characters/alex.glb: text-to-model HD v3.5, Tripo rig (mixamo convention), preset idle + walk
   retargeted and baked; task ids in assets/manifest). Replaces the trainer's MakeHuman body; same NPC holder, same chrTick/chrHead
   (clips 'idle'/'walk', head/neck bones found by name). Fallback: if the file is missing the MakeHuman trainer stays. */
const ALEX={src:null,clips:{},scale:1,y0:0};
function alexLoad(){if(typeof ASSET==='undefined'||!ASSET.char_alex||!THREE.GLTFLoader||!THREE.SkeletonUtils)return;
 try{new THREE.GLTFLoader().parse(chrBytes(ASSET.char_alex),'',g=>{try{g.scene.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;n.frustumCulled=false;if(n.material)n.material.envMapIntensity=.8}});
  const L=g.animations.slice().sort((a,b)=>a.duration-b.duration);for(const a of g.animations){const nm=a.name.toLowerCase();if(/walk/.test(nm))ALEX.clips.walk=a;else if(/idle/.test(nm))ALEX.clips.idle=a}
  if(!ALEX.clips.idle&&g.animations[0])ALEX.clips.idle=g.animations[0];if(!ALEX.clips.walk&&g.animations[1])ALEX.clips.walk=g.animations[1];
  const bb=new THREE.Box3().setFromObject(g.scene),h=bb.max.y-bb.min.y;ALEX.scale=h>0?1.70/h:1;ALEX.y0=bb.min.y;ALEX.src=g.scene;alexApply()}catch(e){console.warn('alex',e)}},e=>console.warn('alex',e))}catch(e){console.warn('alex',e)}}
function alexMake(){const root=THREE.SkeletonUtils.clone(ALEX.src),s=ALEX.scale;root.scale.setScalar(s);root.position.y=-ALEX.y0*s;const mixer=new THREE.AnimationMixer(root),A={};
 for(const k of['idle','walk'])if(ALEX.clips[k]){A[k]=mixer.clipAction(ALEX.clips[k]);A[k].play();A[k].setEffectiveWeight(k==='idle'?1:0)}mixer.update(0);
 let hb=null,nb=null;root.traverse(n=>{if(!n.isBone)return;if(!hb&&/head$/i.test(n.name))hb=n;if(!nb&&/neck$/i.test(n.name))nb=n});
 const animated=new Set();for(const k in ALEX.clips)for(const tr of ALEX.clips[k].tracks)if(/quaternion/.test(tr.name))animated.add(tr.name.split('.')[0]);
 if(hb)hb.userData.anim=animated.has(hb.name);if(nb)nb.userData.anim=animated.has(nb.name);
 return {root,mixer,A,w:0,hd:hb,nk:nb,hq0:hb?hb.quaternion.clone():null,nq0:nb?nb.quaternion.clone():null,hy:0,hp:0,sp:0,ph:Math.random()*6,alex:1}}
function alexApply(){if(!ALEX.src||typeof NPC==='undefined'||!NPC.trainer||!W3.ok)return;const n=NPC.trainer,old=n.m.glb;if(old&&old.alex)return;
 if(old&&old.root){n.m.g.remove(old.root);const i=CHR.mix.indexOf(old);if(i>=0)CHR.mix.splice(i,1)}else n.m.g.children.slice().forEach(c=>{c.visible=false});
 const c=alexMake();n.m.g.add(c.root);CHR.mix.push(c);n.m.glb=c;CHR.alex=1}
{const ca=chrApply;chrApply=function(r){ca(r);try{alexApply()}catch(e){console.warn('alex',e)}}}
{const wi=worldInit;worldInit=function(){wi();try{alexLoad()}catch(e){console.warn('alex',e)}}}
/* V3 talk gestures: additive forearm/upper-arm layer while an NPC speaks and stands (one writer, after the mixer).
   Bones found by name on both rigs (Mixamo "mixamorigRightForeArm", MakeHuman game rig "lowerarm_r"). */
function chrArmBones(c){if(c.gb!==undefined)return c.gb;const f={};const an=new Set();
 for(const S of[typeof CHR!=='undefined'?CHR.clips:null,typeof ALEX!=='undefined'?ALEX.clips:null])if(S)for(const k in S)for(const tr of S[k].tracks)an.add(tr.name.split('.')[0]);
 c.root.traverse(n=>{if(!n.isBone)return;const s=n.name;
  if(!f.rf&&/(rightforearm|lowerarm_?r$|forearm[._]?r$)/i.test(s))f.rf=n;else if(!f.lf&&/(leftforearm|lowerarm_?l$|forearm[._]?l$)/i.test(s))f.lf=n;
  else if(!f.ru&&/(rightarm$|upperarm_?r$|upper_arm[._]?r$)/i.test(s))f.ru=n});
 for(const k in f){f[k].userData.anim=an.has(f[k].name);f[k+'0']=f[k].quaternion.clone()}c.gb=f.rf?f:null;return c.gb}
function chrGesture(dt){if(!CHR.ok)return;for(const id in NPC){const n=NPC[id],c=n.m.glb;if(!c||!n.vis||!n.m.g.visible||c.work)continue;if(Math.abs(n.x-PL.x)+Math.abs(n.z-PL.z)>20)continue;
  const B=chrArmBones(c);if(!B)continue;const g=(c.sp||0)*(n.path&&n.path.length?0:1);c.gw=(c.gw||0)+(g-(c.gw||0))*(1-Math.exp(-dt/.35));
  const w=c.gw,t=c.ph||0;if(w<.01){if(c.gwOn){c.gwOn=false;for(const k of['ru','rf','lf'])if(B[k]&&!B[k].userData.anim)B[k].quaternion.copy(B[k+'0'])}continue}c.gwOn=true;
  const r=w*(.62+.2*Math.sin(t*2*Math.PI*.7)+.08*Math.sin(t*2*Math.PI*1.9)),l=w*(.3+.12*Math.sin(t*2*Math.PI*.5+1.1)),u=w*(.16+.06*Math.sin(t*2*Math.PI*.7+.4));
  if(B.ru)chrHeadRot(B.ru,B.ru0,0,u,n.ry);chrHeadRot(B.rf,B.rf0,0,r,n.ry);if(B.lf)chrHeadRot(B.lf,B.lf0,0,l,n.ry)}}
{const h0=chrHead;chrHead=function(dt){h0(dt);try{chrGesture(dt)}catch(e){}}}

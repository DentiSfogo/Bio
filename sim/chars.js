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
/* The supplied MakeHuman clips place forearms inside the torso. Correct their authored
   local upper-arm rotations once, before blending, rather than adding frame-wise gestures. */
function chrClearanceClip(clip){const c=clip.clone(),q=new THREE.Quaternion(),off=new THREE.Quaternion(),axis=new THREE.Vector3(0,0,1);for(const tr of c.tracks){const m=tr.name.match(/^upperarm_([lr])\.quaternion$/);if(!m)continue;off.setFromAxisAngle(axis,m[1]==='l'?.32:-.32);for(let i=0;i<tr.values.length;i+=4){q.fromArray(tr.values,i).multiply(off).normalize().toArray(tr.values,i)}}return c}
function chrLoad(){if(typeof ASSET==='undefined'||!ASSET.char_operator||!THREE.GLTFLoader||!THREE.SkeletonUtils)return;
 for(const k of['operator','labcoat']){if(!ASSET['char_'+k])continue;try{new THREE.GLTFLoader().parse(chrBytes(ASSET['char_'+k]),'',g=>{try{const K={k,src:g.scene,clips:{}};g.animations.forEach(a=>{K.clips[a.name.toLowerCase()]=chrClearanceClip(a)});if(k==='operator')CHR.clips=K.clips;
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
 const mixer=new THREE.AnimationMixer(root),A={};for(const k of['walk','idle'])if(K.clips[k]){A[k]=mixer.clipAction(K.clips[k]);A[k].play();A[k].setEffectiveWeight(k==='idle'?1:0)}
 if(A.idle)A.idle.time=Math.random()*2.5;mixer.update(0);
 /* head and neck for the gaze/speech layer (chrHead): rest pose kept to reset bones the clips do not animate, so nothing accumulates */
 const hb=B.head||null,nb=B.neck_01||B.neck||null;return {root,mixer,A,w:0,hd:hb,nk:nb,hq0:hb?hb.quaternion.clone():null,nq0:nb?nb.quaternion.clone():null,hy:0,hp:0,sp:0,ph:Math.random()*6}}
function chrSwap(holder,o,old){if(old){holder.remove(old.root);const i=CHR.mix.indexOf(old);if(i>=0)CHR.mix.splice(i,1)}else holder.children.slice().forEach(c=>{c.visible=false});const c=chrMake(o);holder.add(c.root);CHR.mix.push(c);return c}
/* chi indossa cosa */
const CHW={op2:{top:0xf2f4f5,bot:0xf2f4f5,helm:0xffffff,glasses:1,mask:'ffp',gloves:0xf4f6f6,badge:0x2f5d8a,skin:0xf2dccb,h:1.02},/* art bible: WB1 white coverall + white helmet + glasses + mask + gloves */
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
function alexLoad(){if(typeof ASSET==='undefined'||!(ASSET.char_alex||ASSET.char_alex_mpfb)||!THREE.GLTFLoader||!THREE.SkeletonUtils)return;
 const lq=typeof location!=='undefined'?location.search:'',mp=!!ASSET.char_alex_mpfb&&!/[?&]alex=tripo/.test(lq)&&(/[?&]alex=mpfb/.test(lq)||ASSET.char_alex_default==='mpfb');/* default stays Tripo until assets/characters/alex_mpfb.ready exists (QA sign-off); ?alex=mpfb / ?alex=tripo force either */ALEX.mesh=mp?'mpfb':'tripo';
 try{new THREE.GLTFLoader().parse(chrBytes(mp?ASSET.char_alex_mpfb:ASSET.char_alex),'',g=>{try{g.scene.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;n.frustumCulled=false;if(n.material)n.material.envMapIntensity=.8}});
  const L=g.animations.slice().sort((a,b)=>a.duration-b.duration);for(const a of g.animations){const nm=a.name.toLowerCase();if(/walk/.test(nm))ALEX.clips.walk=a;else if(/idle/.test(nm))ALEX.clips.idle=a}
  if(!ALEX.clips.idle&&g.animations[0])ALEX.clips.idle=g.animations[0];if(!ALEX.clips.walk&&g.animations[1])ALEX.clips.walk=g.animations[1];
  const bb=new THREE.Box3().setFromObject(g.scene),h=bb.max.y-bb.min.y;ALEX.scale=h>0?1.70/h:1;ALEX.y0=bb.min.y;ALEX.src=g.scene;alexApply()}catch(e){console.warn('alex',e)}},e=>console.warn('alex',e))}catch(e){console.warn('alex',e)}}
function alexMake(){const root=THREE.SkeletonUtils.clone(ALEX.src),s=ALEX.scale;root.scale.setScalar(s);root.position.y=-ALEX.y0*s;const mixer=new THREE.AnimationMixer(root),A={};
 for(const k of['idle','walk'])if(ALEX.clips[k]){A[k]=mixer.clipAction(ALEX.clips[k]);A[k].play();A[k].setEffectiveWeight(k==='idle'?1:0)}mixer.update(0);
 let hb=null,nb=null;root.traverse(n=>{if(!n.isBone)return;if(!hb&&/head$/i.test(n.name))hb=n;if(!nb&&/neck(_01)?$/i.test(n.name))nb=n});
 const animated=new Set();for(const k in ALEX.clips)for(const tr of ALEX.clips[k].tracks)if(/quaternion/.test(tr.name))animated.add(tr.name.split('.')[0]);
 if(hb)hb.userData.anim=animated.has(hb.name);if(nb)nb.userData.anim=animated.has(nb.name);
 return {root,mixer,A,w:0,hd:hb,nk:nb,hq0:hb?hb.quaternion.clone():null,nq0:nb?nb.quaternion.clone():null,hy:0,hp:0,sp:0,ph:Math.random()*6,alex:1}}
function alexApply(){if(!ALEX.src||typeof NPC==='undefined'||!NPC.trainer||!W3.ok)return;const n=NPC.trainer,old=n.m.glb;if(old&&(old.alex||old.v2))return;
 if(old&&old.root){n.m.g.remove(old.root);const i=CHR.mix.indexOf(old);if(i>=0)CHR.mix.splice(i,1)}else n.m.g.children.slice().forEach(c=>{c.visible=false});
 const c=alexMake();n.m.g.add(c.root);CHR.mix.push(c);n.m.glb=c;CHR.alex=1}
{const ca=chrApply;chrApply=function(r){ca(r);try{alexApply()}catch(e){console.warn('alex',e)}}}
{const wi=worldInit;worldInit=function(){wi();try{alexLoad()}catch(e){console.warn('alex',e)}}}
/* Keep the authored walk/idle arm tracks intact. The previous procedural world-axis
   arm rotations were unsafe on different skeleton rigs (visible twisting/clipping).
   Speech gaze remains; reintroduce gestures only with rig-specific validated clips. */

/* ================= CHARACTER SYSTEM 2 · one rig, one mocap library, every NPC =================
   Characters: assets/characters/rbx-<id>.glb (Microsoft Rocketbox avatars, MIT, dressed by tools/pipeline/rbx/build_avatar.py):
   3ds Max Biped skeleton with short bone names (Pelvis, Spine.., LThigh, LCalf, LFoot.., LEye/REye), meshes Body / Face (morph targets:
   15 visemes v_*, blink, brows, smile, eye-look) / Helmet / Glasses. Motion: assets/characters/clips-<f|m>.json + .bin, motion capture
   converted by tools/pipeline/rbx/build_clips.py: absolute parent-relative rotations in three.js axes (a key is assigned to
   bone.quaternion as is, for every avatar of that skeleton), pelvis position relative to a clean root, root path per clip
   (forward metres, yaw), foot-contact intervals and the walk-cycle frame at which start/stop clips connect.
   DEFAULT (owner P0 2026-12-10, "simplify and stabilize"): the game's own mover owns position, heading and collision; a small cached
   state machine shows it (idle, walk in place at the real speed, talk, listen, point) with standard crossfades; a guard puts a
   character back on a valid place and lets the trainer step out of the trainee's way. See "default animation" below.
   ONLY WITH ?cs=plan (comparison): locomotion is root-motion driven: the NPC advances along its path by exactly the distance the
   captured root travelled (turn in place -> start -> loop -> stop; the stride is warped by a few percent so the stop lands on the last
   waypoint, the clock is scaled so arrival happens at the ETA npcGo promised), with a toe lock + two-bone leg IK (?cs=ik).
   View layer only: reads NPC path/speed/facing and the speech event; never writes process state. Fallback: without the files the
   previous characters stay (chrLoad/alexLoad above). ?chars=legacy forces the fallback. */
const CS={ok:false,on:true,lib:{},src:{},inst:[],sp:{},err:[],t:0,
 /* default: the small set (see "default animation" below). plan = root-motion planner with start/stop/turn clips, ik = foot lock,
    aim = procedural arm aim, gest = gesture clips, eyes = procedural eye tracking and saccades, face = face morph targets (blink,
    expression, lip-sync): for comparison only, ?cs=full or a list such as ?cs=face,eyes */
 f:{plan:false,ik:false,aim:false,gest:false,eyes:false,face:false},rc:{n:0,last:null},yn:0,
 chars:{alex:{g:'f'},marcel:{g:'m'},tech:{g:'f'},clean:{g:'m'}},
 cast:{trainer:{ch:'alex',yield:true}}};
function csFlags(q){const m=/[?&]cs=([a-z,]+)/.exec(q||'');if(!m)return CS.f;const L=m[1].split(',');for(const k in CS.f)CS.f[k]=L.includes('full')||L.includes(k);if(CS.f.ik||CS.f.aim||CS.f.gest)CS.f.plan=true;return CS.f}   /* eyes and face work with either animation */
const CS_UP=/^(Spine1|Spine2|Neck|Head|[LR](Clavicle|UpperArm|Forearm|Hand|Finger\d+))$/,CS_NOPATH=[];
function csWrap(a){while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a}
function csHash(i){let x=Math.imul(i^0x9e3779b9,0x85ebca6b);x^=x>>>13;x=Math.imul(x,0xc2b2ae35);x^=x>>>16;return (x>>>0)/4294967296}
function csBuf(v){if(/^data:/.test(v))return Promise.resolve(chrBytes(v).buffer);return fetch(v).then(r=>{if(!r.ok)throw new Error(v+' '+r.status);return r.arrayBuffer()})}
/* ---------- clip library ---------- */
function csLibMake(g,J,buf){return CS.lib[g]={g,J,d:new Int16Array(buf,0,J.int16),clips:{}}}
function csLoadLib(g){if(CS.lib[g])return Promise.resolve(CS.lib[g]);const j=ASSET['rbx_clips_'+g],b=ASSET['rbx_clips_'+g+'_bin'];if(!j||!b)return Promise.reject(new Error('no clip library '+g));
 const J=/^\s*\{/.test(j)?Promise.resolve(j).then(JSON.parse):fetch(j).then(r=>r.json());return Promise.all([J,csBuf(b)]).then(([J,buf])=>csLibMake(g,J,buf))}
function csClip(L,id,mask,rs){rs=rs||1;const key=id+(mask?':'+mask:'')+(rs!==1?'@'+rs.toFixed(3):'');if(L.clips[key])return L.clips[key];const C=L.J.clips[id];if(!C)return null;
 const d=L.d,fps=C.fps,tr=[];
 for(const [bi,n,off] of C.t){const name=L.J.bones[bi];if(mask&&(mask==='upper')!==CS_UP.test(name))continue;const tm=new Float32Array(n),v=new Float32Array(n*4);
  for(let i=0;i<n;i++){tm[i]=d[off+i]/fps;const o=off+n+i*4,x=d[o],y=d[o+1],z=d[o+2],w=d[o+3],l=Math.hypot(x,y,z,w)||1;v[i*4]=x/l;v[i*4+1]=y/l;v[i*4+2]=z/l;v[i*4+3]=w/l}
  tr.push(new THREE.QuaternionKeyframeTrack(name+'.quaternion',tm,v))}
 if(mask!=='upper'){const [n,off]=C.p,tm=new Float32Array(n),v=new Float32Array(n*3);for(let i=0;i<n;i++){tm[i]=d[off+i]/fps;for(let k=0;k<3;k++)v[i*3+k]=d[off+n+i*3+k]/10000*rs}tr.push(new THREE.VectorKeyframeTrack('Pelvis.position',tm,v))}
 const clip=new THREE.AnimationClip(key,(C.n-1)/fps,tr);clip.meta=C;return L.clips[key]=clip}
function csRootAt(C,k,fr){const a=C.root&&C.root[k];if(!a)return 0;const f=Math.max(0,Math.min(a.length-1,fr)),i=Math.floor(f),j=Math.min(a.length-1,i+1);return a[i]+(a[j]-a[i])*(f-i)}
function csPlanted(C,side,fr,loop){const iv=C.fc&&C.fc[side];if(!iv)return false;const n=C.n-1;if(loop&&n>0)fr=((fr%n)+n)%n;for(const [a,e] of iv)if(fr>=a-.5&&fr<=e+.5)return true;return false}
/* ---------- characters ---------- */
function csPrepare(id,scene){const K={id,scene,g:(CS.chars[id]||{}).g||'f',rs:1};scene.updateMatrixWorld(true);const B={};
 scene.traverse(n=>{if(n.isBone)B[n.name]=n;if(!n.isMesh)return;n.castShadow=true;n.receiveShadow=true;n.frustumCulled=false;const m=n.material;if(!m)return;
  if(m.map)m.map.anisotropy=4;m.envMapIntensity=.7;
  if(/opacity/i.test(m.name)){m.transparent=false;m.alphaTest=.42;m.side=THREE.DoubleSide;m.depthWrite=true}
  else if(/glass/i.test(m.name)){n.material=new THREE.MeshPhysicalMaterial({color:0xe6f2f8,transparent:true,opacity:.2,roughness:.04,metalness:0,side:THREE.DoubleSide,depthWrite:false,skinning:true,envMapIntensity:1.4});n.material.name='x_glass';n.renderOrder=3;n.castShadow=false}});
 for(const k of['Pelvis','Head','LThigh','LCalf','LFoot','LToe0','RThigh','RCalf','RFoot','RToe0'])if(!B[k])throw new Error('rig bone missing: '+k);
 const v=new THREE.Vector3();K.hip=v.setFromMatrixPosition(B.Pelvis.matrixWorld).y;K.eye=B.LEye?v.setFromMatrixPosition(B.LEye.matrixWorld).y:K.hip*1.75;K.ank=v.setFromMatrixPosition(B.LFoot.matrixWorld).y;K.fy={};for(const k of['LFoot','RFoot','LToe0','RToe0'])K.fy[k]=v.setFromMatrixPosition(B[k].matrixWorld).y;K.rest={};for(const k in B)K.rest[k]=B[k].quaternion.clone();return K}
function csLoadChar(id){if(CS.src[id])return Promise.resolve(CS.src[id]);const v=ASSET['rbx_'+id];if(!v)return Promise.reject(new Error('no character '+id));
 return csBuf(v).then(buf=>new Promise((res,rej)=>new THREE.GLTFLoader().parse(buf,'',g=>{try{res(CS.src[id]=csPrepare(id,g.scene))}catch(e){rej(e)}},rej)))}
function csFoot(){return {on:false,tx:0,tz:0,w:0,cool:0,dx:0,dz:0}}
function csMake(id,o){const K=CS.src[id],L=K&&CS.lib[K.g];if(!K||!L)return null;const root=THREE.SkeletonUtils.clone(K.scene),s=(o&&o.h)||1;root.scale.setScalar(s);
 /* the face has two parts (skin; lashes and hair cards): the skin carries the morph targets, the other part shares its influences */
 const B={},fm=[];root.traverse(n=>{if(n.isBone)B[n.name]=n;if(n.isSkinnedMesh&&n.morphTargetDictionary&&n.morphTargetDictionary.v_aa!=null)fm.push(n)});
 fm.sort((a,b)=>b.geometry.attributes.position.count-a.geometry.attributes.position.count);const face=fm[0]||null;for(let i=1;i<fm.length;i++)fm[i].morphTargetInfluences=face.morphTargetInfluences;
 K.rs=Math.round(K.hip/L.J.hip*1000)/1000;
 const c={v2:1,ch:id,K,L,root,B,s,mixer:new THREE.AnimationMixer(root),A:{},w:0,hd:null,nk:null,sp:0,work:0,face,md:face?face.morphTargetDictionary:{},
  lay:[],lo:{mode:'idle',u:0,plan:null,idleT:0,idleN:0},vry:0,lx:null,lz:null,ft:{L:csFoot(),R:csFoot()},
  gz:{y:0,p:0,ey:0,ep:0,bl:-1,nb:1.5+csHash(CS.inst.length*7+1)*3,n:0,sx:0,sy:0,st:0,tgt:null},vis:{},ex:{},exT:{},gest:null,seed:CS.inst.length*101+7,dbg:{}};
 CS.inst.push(c);if(!CS.f.plan)csAnimInit(c);return c}
/* ---------- animation layers (only with ?cs=plan): times and weights are set by hand, the mixer only evaluates (deterministic, phase-exact blends) ---------- */
function csLayer(c,id){let l=c.lay.find(x=>x.id===id);if(l)return l;const clip=csClip(c.L,id,null,c.K.rs);if(!clip)return null;const a=c.mixer.clipAction(clip);a.setLoop(THREE.LoopRepeat,Infinity);a.setEffectiveTimeScale(0);a.setEffectiveWeight(0);a.play();
 l={id,a,dur:clip.duration,C:clip.meta,t:0,w:0,tw:0,k:5,auto:false,once:false,done:false};c.lay.push(l);return l}
function csBase(c,id,o){o=o||{};const l=csLayer(c,id);if(!l)return null;const k=1/Math.max(.01,o.fade==null?.25:o.fade);for(const x of c.lay){x.tw=x===l?1:0;x.k=k}
 if(l.w<.02||o.restart){l.t=o.t||0;l.done=false}l.auto=!!o.auto;l.once=!!o.once;c.base=l;return l}
function csMix(c,dt){let sum=0;for(const l of c.lay){const d=l.tw-l.w,st=l.k*dt;l.w+=Math.abs(d)<=st?d:Math.sign(d)*st;if(l.auto){l.t+=dt;if(l.once){if(l.t>=l.dur-1e-3){l.t=l.dur-1e-3;l.done=true}}else if(l.t>=l.dur)l.t-=l.dur}sum+=l.w}
 if(sum<=0&&c.base){c.base.w=1;sum=1}
 for(let i=c.lay.length-1;i>=0;i--){const l=c.lay[i];if(l.w<=0&&l.tw<=0&&l!==c.base){l.a.stop();c.lay.splice(i,1);continue}   /* stop only: three r128 loses the shared bone bindings of the other actions when one is uncached (bindings are not reference-counted per action), and the next update() throws */
  const sm=l.w*l.w*(3-2*l.w);l.a.time=Math.max(0,Math.min(l.dur-1e-4,l.t));l.a.setEffectiveWeight(sm)}
 let s2=0;for(const l of c.lay)s2+=l.a.getEffectiveWeight();if(s2>0)for(const l of c.lay)l.a.setEffectiveWeight(l.a.getEffectiveWeight()/s2);
 c.mixer.update(0)}
/* ================= default animation: a minimal state machine (owner P0 2026-12-10) =================
   Position, heading and collision belong to the game's own mover (npcTick: route, speed, arrival callback). This part only shows it.
   - One action per state, made when the character is made and kept for her lifetime: nothing is uncached or rebuilt while playing
     (three r128 loses the shared bone bindings of the other actions when one is uncached; the next update() then throws).
   - A state change is one linear crossfade of CS_FADE seconds, kept as plain weights (csAnimStep): what is being left loses weight,
     what is shown has the rest, so the weights add up to 1 by construction and the bind pose never shows through, however fast the
     game changes its mind. A running crossfade ends before the next one starts (the latest wish wins); only a walk order cuts in.
   - Lighter and safer (owner 2026-12-10): a state at weight 0 is off the mixer; an invisible character or one further than 60 m
     is not animated at all, beyond 28 m only the mixer runs (no ground, gaze or face work; 0.1 ms a frame on the build machine, so
     no frame skipping: it would cost smoothness for nothing measurable); a state without a clip or a pose that is not finite
     falls back to idle (csFault); while she explains she stands: she turns to the trainee once, then only the head follows.
   - idle (breathing only), walk (three captured cycles, played in place at the speed she really moves), talk, listen, point (a captured
     presenting gesture to her left or right, once per request). The mixer runs on the game's dt. No IK, no procedural arm, no root
     motion. The head turns a little to the trainee (rigid head and neck bones, clamped); the eyes rest in the head and the face
     keeps the sculpted expression: no morph target, no eye bone and no lip-sync is driven unless ?cs=face / ?cs=eyes asks for it. */
const CS_FADE=.25,CS_STATES={idle:['idle_breathe'],walk_slow:['walk_slow'],walk:['walk'],walk_fast:['walk_fast'],talk:['talk_1'],listen:['listen'],point_l:['@point','L'],point_r:['@point','R'],
 turn_l60:['turn_l60',0,-1],turn_l90:['turn_l90',0,-1],turn_l120:['turn_l120',0,-1],turn_l180:['turn_l180',0,-1],turn_r60:['turn_r60',0,-1],turn_r90:['turn_r90',0,-1],turn_r120:['turn_r120',0,-1],turn_r180:['turn_r180',0,-1]};
/* a state [clip] loops; [clip,f0,f1] plays frames f0..f1 once and holds the last one; [clip,0,-1] plays the whole clip once (the turns) */
const CS_TURN_MIN=.7,CS_TURN_SET=[[60,75],[90,105],[120,150],[180,999]];   /* rad: smaller heading changes are followed without a step; [clip angle, used below this many degrees] */
/* frames f0..f1 of a clip as a clip of its own, every track sampled on every frame (no track is lost, whatever its keys) */
function csSub(clip,key,f0,f1,fps){const tr=[];for(const t of clip.tracks){const ip=t.createInterpolant(),m=f1-f0+1,vs=t.getValueSize(),tm=new Float32Array(m),v=new Float32Array(m*vs);
  for(let i=0;i<m;i++){tm[i]=i/fps;const r=ip.evaluate(Math.min(clip.duration,(f0+i)/fps));for(let k=0;k<vs;k++)v[i*vs+k]=r[k]}tr.push(new t.constructor(t.name,tm,v))}
 return new THREE.AnimationClip(key,(f1-f0)/fps,tr)}
/* Hands and pointing, prepared once per library and cached like every other clip (no layer, nothing per frame).
   - Walking and turning takes hold the fingers nearly straight, which reads as splayed: those states keep the fingers of the idle take,
     a little more closed (15 to 24 deg per joint).
   - Pointing: the library has no pointing take (its "presentation" takes raise an open palm to head height and read as a wave).
     This one is authored on top of the idle take: one arm rises towards the side at chest height, index finger out, the other
     fingers closed; it holds and returns to exactly the idle arm. Arm rotations solved once against the idle pose
     (upper arm 58 deg to the side and 16 deg below the horizontal, forearm 20 deg further in: a bent elbow, the hand at 1.24 m,
     12 cm under the shoulder; a straight horizontal arm reads rigid). */
const CS_FING=/Finger/,CS_PT={L:{UpperArm:[-.1649,.0618,-.3236,.9297],Forearm:[.0119,.0804,-.152,.985]},R:{UpperArm:[-.1781,.089,.3039,-.9317],Forearm:[-.0148,-.0819,-.1512,.985]}},
 CS_PT_T=[.55,2.0,2.7],CS_CURL={'2':1,'21':1.3,'22':.9,'3':1.05,'31':1.35,'32':.9,'4':1.1,'41':1.35,'42':.9,'01':.35,'02':.45};
function csHands(L,clip,key){if(L.clips[key])return L.clips[key];const idle=csClip(L,'idle_breathe',null,1);if(!idle)return clip;const by={};for(const t of idle.tracks)by[t.name]=t;
 const z=new THREE.Vector3(0,0,1),tr=clip.tracks.map(t=>{const i=CS_FING.test(t.name)&&by[t.name];if(!i)return t;const k=/Finger(\d)(\d?)/.exec(t.name),th=k[1]==='0',cu=k[2]===''?(th?0:.26):k[2]==='1'?(th?.15:.42):(th?.15:.28);   /* a relaxed hand: the idle fingers, a little more closed */
  return new THREE.QuaternionKeyframeTrack(t.name,[0],new THREE.Quaternion().fromArray(i.values,0).multiply(new THREE.Quaternion().setFromAxisAngle(z,cu)).toArray())});
 return L.clips[key]=new THREE.AnimationClip(key,clip.duration,tr)}
function csPointClip(L,s,rs){const key='point_'+s+'@'+rs.toFixed(3);if(L.clips[key])return L.clips[key];const idle=csClip(L,'idle_breathe',null,rs),C=L.J.clips.idle_breathe;if(!idle||!C)return null;
 const T=CS_PT_T,n=Math.min(C.n-1,Math.round(T[2]*C.fps)),base=csSub(idle,key+':b',0,n,C.fps),D=n/C.fps,ez=x=>x*x*(3-2*x),w=t=>t<T[0]?ez(t/T[0]):t<T[1]?1:ez(Math.max(0,(D-t)/(D-T[1]))),
  K=[];for(let i=0;i<=n;i+=2)K.push(i/C.fps);if(K[K.length-1]<D)K.push(D);
 const q=new THREE.Quaternion(),g=new THREE.Quaternion(),z=new THREE.Vector3(0,0,1),tr=base.tracks.map(t=>{const b=t.name.replace('.quaternion','');if(b[0]!==s||b===t.name)return t;const f=CS_FING.test(b),k=f?b.replace(/^.Finger/,''):b.slice(1);
   if(!(f?(k in CS_CURL):!!CS_PT[s][k]))return t;const ip=t.createInterpolant(),v=new Float32Array(K.length*4);
   for(let i=0;i<K.length;i++){q.fromArray(ip.evaluate(K[i]));if(f)g.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(z,CS_CURL[k]));else g.fromArray(CS_PT[s][k]);q.slerp(g,w(K[i]));q.toArray(v,i*4)}
   return new THREE.QuaternionKeyframeTrack(t.name,K,v)});
 return L.clips[key]=new THREE.AnimationClip(key,D,tr)}
function csAnimInit(c){const A=c.an={act:{},off:{},w:{},cur:null,want:'idle',fade:0,n:0};
 for(const st in CS_STATES){const S=CS_STATES[st];let clip=S[0]==='@point'?csPointClip(c.L,S[1],c.K.rs):csClip(c.L,S[0],null,c.K.rs);if(!clip)continue;
  if(/^(walk|turn)/.test(st))clip=csHands(c.L,clip,clip.name+':h');
  if(S[1]!=null&&S[2]>0){const key=clip.name+'#'+S[1]+'-'+S[2];clip=c.L.clips[key]||(c.L.clips[key]=csSub(clip,key,S[1],S[2],c.L.J.clips[S[0]].fps))}
  if(S[2]===-1){const C=csTrim(c.L.J.clips[S[0]]);A.off[st]=C._a/C.fps}                 /* a turn starts where the captured body starts to turn */
  const a=c.mixer.clipAction(clip);if(S[1]!=null){a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=true}A.act[st]=a}
 if(A.act.idle){A.act.idle.play();A.cur='idle';A.w.idle=1}return A}
function csAnimStep(c,dt){const A=c.an,W=A.w,wk=s=>s.charCodeAt(0)===119;if(!(dt>=0))dt=0;A.fade=Math.max(0,A.fade-dt);
 if(!A.act[A.want])A.want='idle';   /* a state without a usable clip: she stands */
 /* A state is kept for one crossfade before the next change, except a walk order: the mover is already moving, every frame in a
    standing pose is a slide (real-browser take p1: two frames = 20 cm). */
 if(A.want!==A.cur&&(A.fade<=0||(wk(A.want)&&!wk(A.cur)))){const from=A.act[A.cur],to=A.act[A.want];
  if(!(W[A.want]>0&&wk(A.want))){to.reset();if(A.off[A.want])to.time=A.off[A.want];   /* (a walk she had just left is still in the blend: its stride goes on) */
   if(from&&wk(A.cur)&&wk(A.want))to.time=from.time/from.getClip().duration*to.getClip().duration;   /* walk to walk: the same phase of the stride (all cycles start on the right foot) */
   to.setEffectiveTimeScale(1);to.play()}
  A.prev=A.cur;A.cur=A.want;A.fade=CS_FADE;A.n++}
 /* The blend, in plain numbers (no fade schedule of the mixer: real-browser take p2, a walk order in the frame in which the mixer
    had switched the fading walk off left EVERY weight at 0, she glided in a frozen pose): each state that is being left loses
    dt/CS_FADE, the state that is shown has the rest. The weights add up to 1 by construction; a state at 0 is taken off the mixer. */
 {const k=dt/CS_FADE;let rest=0;for(const s in W){if(s===A.cur)continue;const w=W[s]-k,a=A.act[s];if(w>1e-4){W[s]=w;rest+=w;a.setEffectiveWeight(w)}else{delete W[s];a.stop()}}
  const w=Math.max(0,1-rest),a=A.act[A.cur];W[A.cur]=w;a.enabled=true;a.setEffectiveWeight(w)}
 c.mixer.update(dt)}
/* which state shows what the game is doing with her */
const CS_GAITS=['walk_slow','walk','walk_fast'],CS_VMAX=1.9,CS_LAG=.15;   /* m/s: the fastest walk the captured cycles show without sliding; nobody runs in the plant */
function csGait(c,v){let best=null,bs=9;for(const g of CS_GAITS){if(!c.an.act[g])continue;const sp=(c.L.J.clips[g].speed||1.3)*c.K.rs*c.s,e=Math.abs(Math.log(v/sp));if(e<bs){bs=e;best=g}}return best}
function csSimple(c,n,dt){const A=c.an,J=c.L.J.clips,S=c.sm||(c.sm={x:n.x,y:n.y,z:n.z,px:n.x,py:n.y,pz:n.z,v:0,gait:null,gv:0,pt:null,ptOk:true,ptT:0,tn:null,tnT:0,ox:0,oz:0});
 const d=Math.hypot(n.x-S.x,n.z-S.z),tele=d>1.2||Math.abs(n.y-S.y)>1.5,step=!!(c.gd&&c.gd.ys),go=(n.path.length>0||step)&&!tele;
 S.x=n.x;S.y=n.y;S.z=n.z;
 /* The mover starts and stops at full speed in one frame; a body cannot. What is SHOWN follows the mover's place with a short lag
    (first order, CS_LAG): it eases into the walk, rounds a corner by a hand's width and eases onto the spot where the mover already
    is (0.2 m behind at walking pace, 0 at rest). The stride follows the speed that is shown, so the feet do not slide while the
    idle pose blends into the cycle and back. Position, arrival and callbacks stay the mover's. */
 if(tele){S.px=n.x;S.py=n.y;S.pz=n.z;S.v=0}
 else if(dt>1e-5){const k=1-Math.exp(-dt/CS_LAG),qx=S.px,qz=S.pz;S.px+=(n.x-S.px)*k;S.py+=(n.y-S.py)*k;S.pz+=(n.z-S.pz)*k;S.v=Math.hypot(S.px-qx,S.pz-qz)/dt;
  if(!go&&Math.hypot(n.x-S.px,n.z-S.pz)<.0008){S.px=n.x;S.py=n.y;S.pz=n.z}}
 const mv=go||(S.v>.3&&!tele);
 /* heading: the game's heading, followed at a human rate (no snap at a corner, on arrival or when she is told to face somebody).
    Standing, a change of more than 40 degrees is a captured turn on the spot: the body turns exactly as far as the feet of that
    clip step (its own turn curve, scaled to the angle that is asked for), then the clip settles into the standing pose. The mover
    eases its heading to the trainee (n.turn), so the angle is taken to where that will end. A walk order ends the turn at once. */
 const ty=!go&&n.turn&&n.look&&typeof PL!=='undefined'&&PL.fl===n.fl?Math.atan2(PL.x-n.x,PL.z-n.z):n.ry;
 if(tele||!Number.isFinite(c.vry)){c.vry=n.ry;S.tn=null;S.ox=S.oz=0}
 else if(go){S.tn=null;const e=csWrap(n.ry-c.vry);c.vry+=Math.sign(e)*Math.min(Math.abs(e),7.5*dt)}
 else if(S.tn){const T=S.tn,a=A.act[T.k];if(A.cur===T.k){const C=T.C,p=clamp((csRootAt(C,'y',a.time*C.fps)-C._va)/((C._vb-C._va)||1),0,1);c.vry=csWrap(T.y0+T.tot*p);a.setEffectiveTimeScale(CS_TURN);
    {const fr=Math.min(a.time*C.fps,C._b),f=(csRootAt(C,'f',fr)-T.f0)*T.sc,l=(csRootAt(C,'l',fr)-T.l0)*T.sc,sy=Math.sin(T.y0),cy=Math.cos(T.y0);S.ox=T.bx+f*sy+l*cy;S.oz=T.bz+f*cy-l*sy}   /* the few centimetres the captured body travels while it turns: shown, so planted feet stay */
    if(a.time*C.fps>=C._b||!a.isRunning()){c.vry=csWrap(T.y0+T.tot);S.tn=null;S.tnT=CS.t+.6}}}
 else{const e=csWrap(ty-c.vry),ad=Math.abs(e)*57.2958,settled=S.v<.05&&A.fade<=0&&A.cur.charCodeAt(0)!==119;
  if(!c.spk)S.al=false;else if(Math.abs(e)<.3)S.al=true;const hold=c.spk&&S.al&&Math.abs(e)<1.9;   /* explaining: once she faces the trainee she stands; only somebody who goes behind her makes her step round */
  if(Math.abs(e)>CS_TURN_MIN&&!S.pt&&CS.t>=S.tnT&&settled&&!hold){let k=null;   /* only from a settled standing pose: a turn blended into the last step slid the planted foot (p1: 16 cm) */const tot=ty===n.ry?e:e-Math.sign(e)*.28;   /* the mover stops easing 0.3 rad short of the trainee */
   for(const [deg,lim] of CS_TURN_SET)if(ad<lim){k='turn_'+(e>0?'l':'r')+deg;break}
   if(k&&A.act[k]){const C=csTrim(J[CS_STATES[k][0]]);S.tn={k,y0:c.vry,tot,C,f0:csRootAt(C,'f',C._a),l0:csRootAt(C,'l',C._a),bx:S.ox,bz:S.oz,sc:c.K.rs*c.s}}}
  if(!S.tn&&!hold&&(settled||Math.abs(e)<=CS_TURN_MIN))c.vry+=Math.sign(e)*Math.min(Math.abs(e),(Math.abs(e)>CS_TURN_MIN?3:2)*dt)}   /* a large change waits for the stand, then steps round: never a body gliding round on the spot */
 let st='idle';
 if(mv){const v=n.path.length?n.v||1.35:step?1.5:S.gv||1.35;if(!S.gait||Math.abs(v-S.gv)>.3){S.gait=csGait(c,v);S.gv=v}S.pt=null;
  if(S.gait){st=S.gait;if(A.cur===st){const C=J[CS_STATES[st][0]],w=A.act[st].getEffectiveWeight(),wn=A.fade>0?Math.min(1,w+dt/CS_FADE):w;   /* the weight this frame will be drawn with: at 12 frames a second the fade-in is three frames long */
   A.act[st].setEffectiveTimeScale(clamp(Math.max(S.v+(S.ov||0),.2)/((C.speed||1.3)*c.K.rs*c.s*Math.max(.3,wn)),.25,1.3))}}}
 else{S.gait=null;const t=c.aim;if(!t)S.ptOk=true;
  /* point: one captured gesture per request, to the side the thing is on; it plays to its end (only a walk order interrupts it) */
  else if(!S.pt&&!S.tn&&S.ptOk&&CS.t>=S.ptT){const a=csWrap(Math.atan2(t.x-n.x,t.z-n.z)-c.vry),k=Math.abs(a)>.45&&Math.abs(a)<1.9?(a>0?'point_l':'point_r'):null;   /* the arm goes out 50 deg to the side: only for things that are there (26..109 deg), never for a thing behind her */if(k&&A.act[k]){S.pt=k;S.ptOk=false}}
  if(S.tn){S.pt=null;st=S.tn.k}
  else if(S.pt){if(A.cur===S.pt&&A.fade<=0&&!A.act[S.pt].isRunning()){S.pt=null;S.ptT=CS.t+3.5}else st=S.pt}
  if(!S.pt&&!S.tn)st=c.spk&&A.act.talk?'talk':c.pose==='listen'&&A.act.listen?'listen':'idle'}
 /* that offset goes away unseen: 5 cm a second while she walks (2.5 cm in one stance; 30 cm/s showed as a 20 cm slide of the
    first step in the real-browser take p1), a centimetre a second while she stands; only what is over 25 cm goes faster */
 S.ov=0;if(!S.tn&&(S.ox||S.oz)){const d=Math.hypot(S.ox,S.oz),k=Math.max(0,d-((mv?.05:.01)+(d>.25?.3:0))*dt)/(d||1),ax=S.ox,az=S.oz;S.ox*=k;S.oz*=k;
  if(mv&&dt>1e-5)S.ov=((S.ox-ax)*Math.sin(n.ry)+(S.oz-az)*Math.cos(n.ry))/dt}   /* what that adds to her speed along the way: the stride follows it */
 {const sy=Math.sin(n.ry),cy=Math.cos(n.ry),wx=S.ox+S.px-n.x,wz=S.oz+S.pz-n.z;c.root.position.x=wx*cy-wz*sy;c.root.position.z=wx*sy+wz*cy;c.oy=S.py-n.y}
 if(A.act[st])A.want=st;csAnimStep(c,dt)}
/* feet on the floor: where a blend of two poses would put a foot under the floor (up to 2.5 cm for a moment between a stride and a
   standing pose), the whole figure is lifted by exactly that much. No IK: one height, taken from the four foot joints. */
function csGround(c,n){const B=c.B,F=c.K.fy,s=c.s,e=13;let low=Infinity;for(const k in F){const y=B[k].matrixWorld.elements[e]-F[k]*s;if(y<low)low=y}
 low-=n.y+(c.gy||0)+(c.oy||0);c.gy=low<0&&low>-.5?Math.min(.06,-low):0;c.root.position.y=c.gy+(c.oy||0)}
/* an animation that gives a pose which is not finite (a damaged clip): the states in the blend are dropped for this character, she
   stands in idle from this frame on and goes on without them. Idle itself not finite: csFault (new mixer, at most three times). */
function csBadPose(c){const A=c.an,S=c.sm;if(CS.f.plan||!A||!A.act.idle||(A.cur==='idle'&&Object.keys(A.w).length<2))throw new Error('pose not finite');
 const lost=[];for(const s in A.act)if(s!=='idle'&&(A.w[s]>0||s===A.cur)){A.act[s].stop();delete A.act[s];lost.push(s)}
 A.w={idle:1};A.cur=A.want='idle';A.fade=0;const a=A.act.idle;a.enabled=true;a.setEffectiveWeight(1);if(!a.isRunning())a.reset().play();if(S){S.tn=null;S.pt=null;S.gait=null}
 c.mixer.update(0);c.bad=(c.bad||[]).concat(lost);if(!CS.badLog){CS.badLog='pose not finite: '+lost.join(',');console.warn('chars2: '+CS.badLog+' -> idle')}}
/* an exception while animating one character (never seen with the cached actions; kept as a net): her mixer is made again, at most
   three times, then she is left alone. Nobody else is affected. */
function csFault(c,e){c.errN=(c.errN||0)+1;if(!CS.terr){CS.terr=String(e&&e.stack||e);console.warn('chars2 tick',e)}if(c.errN>3){c.off=true;return}
 try{c.mixer.stopAllAction()}catch(x){}c.mixer=new THREE.AnimationMixer(c.root);c.lay.length=0;c.base=null;c.gest=null;if(CS.f.plan){csBase(c,'idle',{auto:true});c.base.w=1}else csAnimInit(c)}
/* ---------- safe recovery and giving way (logic side, after the mover) ----------
   A character that is where she cannot be (no valid position, below the floor, on a route without making way for 2 s, standing
   outside the walkable area for 2 s) is put on the nearest place she can stand; the walk order ends and its callback runs, so the
   game never waits for her. Each case is counted (CSDBG.st: recov) and logged. */
function csNear(n){if(typeof navFree!=='function')return null;for(let r=0;r<=4.01;r+=.25)for(let k=0;k<(r?16:1);k++){const a=k*Math.PI/8,x=n.x+Math.sin(a)*r,z=n.z+Math.cos(a)*r;if(navFree(x,z,n.fl))return {x,z}}return null}
function csRecover(c,n,why){const G=c.gd,last=n.path.length?n.path[n.path.length-1]:null;let q=null;
 if(why==='stuck on the way'&&last&&Number.isFinite(last.x)&&Number.isFinite(last.z)){q={x:last.x,z:last.z};if(last.fl!=null)n.fl=last.fl;if(Number.isFinite(last.y))n.y=last.y}
 else{if(!Number.isFinite(n.x)||!Number.isFinite(n.z)){n.x=G.x;n.z=G.z}q=csNear(n)||{x:G.x,z:G.z};const fy=typeof FLY!=='undefined'?FLY[n.fl]:null;if(fy!=null)n.y=fy;else if(!Number.isFinite(n.y))n.y=G.y||0}
 n.x=q.x;n.z=q.z;n.path.length=0;n.to=null;if(n.face!=null)n.ry=n.face;if(!Number.isFinite(n.ry))n.ry=0;G.x=n.x;G.y=n.y;G.z=n.z;G.still=0;G.off=0;
 CS.rc.n++;CS.rc.last={id:n.id,why,x:+n.x.toFixed(2),z:+n.z.toFixed(2),t:+CS.t.toFixed(1)};if(CS.rc.n<6)console.warn('chars2: '+n.id+' put back on a valid place ('+why+')');
 if(n.m&&n.m.g){n.m.g.position.set(n.x,n.y,n.z);n.m.g.rotation.y=n.ry}const cb=n.cb;n.cb=null;if(cb)try{cb()}catch(e){console.warn('chars2',e)}}
/* she never stands in the trainee's way: when he walks at her, or stands in her, she steps off his line, about a metre to the side
   that is nearer and free, and faces him again. The step is hers (no walk order is used or cancelled); a walk order ends it. */
function csYield(c,n,dt){const k=CS.cast[n.id],G=c.gd;G.yc=Math.max(0,G.yc-dt);
 if(G.ys){const q=G.ys;if(n.path.length){G.ys=null;return true}const dx=q.x-n.x,dz=q.z-n.z,d=Math.hypot(dx,dz),st=1.5*dt;
  if(!(d>st)){n.x=q.x;n.z=q.z;G.ys=null;if(typeof PL!=='undefined')n.ry=Math.atan2(PL.x-n.x,PL.z-n.z)}else{n.x+=dx/d*st;n.z+=dz/d*st;n.ry+=csWrap(Math.atan2(dx,dz)-n.ry)*Math.min(1,dt*8)}
  G.x=n.x;G.z=n.z;if(n.m&&n.m.g){n.m.g.position.set(n.x,n.y,n.z);n.m.g.rotation.y=n.ry}return true}
 if(!k||!k.yield||G.yc>0||n.path.length||typeof PL==='undefined'||PL.fl!==n.fl||typeof navFree!=='function')return false;
 const dx=n.x-PL.x,dz=n.z-PL.z,d=Math.hypot(dx,dz);if(d>3.2)return false;const sp=Math.hypot(PL.vx||0,PL.vz||0);let ux,uz;
 /* walking: his line passes within 0.6 m of her and he would be there in less than 0.8 s; standing: he is closer than 0.6 m */
 if(sp>.3&&d>.05){ux=PL.vx/sp;uz=PL.vz/sp;const a=dx*ux+dz*uz;if(a<=0||a>Math.max(.9,sp*.8)||Math.abs(dz*ux-dx*uz)>.6)return false}
 else if(d<.6){if(d>.05){ux=dx/d;uz=dz/d}else{ux=Math.sin(n.ry);uz=Math.cos(n.ry)}}else return false;
 const al=Math.max(.5,dx*ux+dz*uz),sd=(dz*ux-dx*uz)>=0?1:-1;
 for(const [s,r,a] of[[sd,1,al],[-sd,1,al],[sd,1,al+.7],[-sd,1,al+.7],[sd,1.5,al],[-sd,1.5,al]]){const q={x:PL.x+ux*a-uz*s*r,y:n.y,z:PL.z+uz*a+ux*s*r,fl:n.fl};
  if(!navFree(q.x,q.z,n.fl)||(typeof navClear==='function'&&!navClear(n,q,n.fl)))continue;
  G.ys=q;G.yc=1.4;CS.yn++;if(typeof wbiYielded==='function')wbiYielded(n,q);return true}
 return false}
function csGuard(dt){for(const id in NPC){const n=NPC[id],c=n.m&&n.m.glb;if(!c||!c.v2||!n.vis)continue;const G=c.gd||(c.gd={x:n.x,y:n.y,z:n.z,still:0,off:0,yc:0,ys:null,kx:null,kz:0});let why=null;
  const fy=typeof FLY!=='undefined'?FLY[n.fl]:null,walk=n.path.length>0;
  if(!Number.isFinite(n.x)||!Number.isFinite(n.z)||!Number.isFinite(n.y))why='no valid position';
  else if(fy!=null&&n.y<fy-.05)why='below the floor';
  else if(walk){G.off=0;if(Math.hypot(n.x-G.x,n.z-G.z)+Math.abs(n.y-G.y)>.25){G.x=n.x;G.y=n.y;G.z=n.z;G.still=0}else if((G.still+=dt)>2)why='stuck on the way'}
  else{G.still=0;G.x=n.x;G.y=n.y;G.z=n.z;      /* a place she was put on twice is meant (a staged scene): left alone the second time */
   if(typeof navFree==='function'&&!G.ys&&!navFree(n.x,n.z,n.fl)&&!(G.kx!=null&&Math.hypot(n.x-G.kx,n.z-G.kz)<.1)){if((G.off+=dt)>2){G.kx=n.x;G.kz=n.z;why='outside the walkable area'}}else G.off=0}
  if(why){G.ys=null;csRecover(c,n,why)}else csYield(c,n,dt)}}
/* the mover: by default the game's own (npcTick), for every character alike, at a walking pace; with ?cs=plan a system-2 character
   advances by the root motion of her clips instead. Either way the guard runs after it. */
function csNpcTick(nt,dt){const d=Math.min(.1,dt||0);
 if(CS.ok&&CS.f.plan){const held=[];for(const id in NPC){const n=NPC[id],c=n.m&&n.m.glb;if(c&&c.v2){held.push(n,n.path,n.look);n.path=CS_NOPATH;n.look=false}}
  nt(dt);for(let i=0;i<held.length;i+=3){const n=held[i];n.path=held[i+1];n.look=held[i+2];try{csLoco(n.m.glb,n,d)}catch(e){if(!CS.lerr){CS.lerr=String(e&&e.stack||e);console.warn('chars2 loco',e)}n.m.glb.lo.mode='lin'}
   n.m.g.position.set(n.x,n.y,n.z);n.m.g.rotation.y=n.ry}}
 else{let hl=null;if(CS.ok)for(const id in NPC){const n=NPC[id],c=n.m&&n.m.glb;if(!c||!c.v2)continue;if(n.path.length&&n.v>CS_VMAX)n.v=CS_VMAX;
   if(c.gd&&c.gd.ys&&n.look){n.look=false;(hl||(hl=[])).push(n)}}          /* while she steps aside the mover does not turn her to the trainee */
  nt(dt);if(hl)for(const n of hl)n.look=true}
 if(CS.ok)try{csGuard(d)}catch(e){if(!CS.lerr){CS.lerr=String(e&&e.stack||e);console.warn('chars2 guard',e)}}}
/* ---------- locomotion (only with ?cs=plan) ---------- */
const CS_TURN=1.15;                                                  /* turn clips play a little faster than captured */
function csRemain(n){let L=0,x=n.x,y=n.y,z=n.z;for(const q of n.path){L+=Math.hypot(q.x-x,q.y-y,q.z-z);x=q.x;y=q.y;z=q.z}return L}
function csAhead(n,dist){let x=n.x,z=n.z,rem=dist;for(const q of n.path){const d=Math.hypot(q.x-x,q.z-z);if(d>=rem&&d>1e-4){const k=rem/d,ax=x+(q.x-x)*k-n.x,az=z+(q.z-z)*k-n.z;if(Math.hypot(ax,az)>.02)return Math.atan2(ax,az)}rem-=d;x=q.x;z=q.z}
 return Math.hypot(x-n.x,z-n.z)>.03?Math.atan2(x-n.x,z-n.z):null}
function csAdvance(n,ds){while(ds>1e-9&&n.path.length){const q=n.path[0],dx=q.x-n.x,dy=q.y-n.y,dz=q.z-n.z,d=Math.hypot(dx,dy,dz);
  if(d<=ds){n.x=q.x;n.y=q.y;n.z=q.z;n.fl=q.fl;ds-=d;if(n.path.length>1)n.path.shift();else break}else{n.x+=dx/d*ds;n.y+=dy/d*ds;n.z+=dz/d*ds;ds=0;if(q.st)n.fl=dy>0?q.fl-1:q.fl}}}
/* sharp corners of a route become short curves (checked against the walkable area), so the body never moves sideways through a corner */
function csRound(n){const p=n.path;if(p.length<2||p._r||typeof navClear!=='function')return;p._r=1;let ax=n.x,az=n.z,ay=n.y;
 for(let i=0;i<p.length-1;i++){const b=p[i],c=p[i+1],d1=Math.hypot(b.x-ax,b.z-az),d2=Math.hypot(c.x-b.x,c.z-b.z);
  if(!(b.st||c.st||b.fl!==c.fl||Math.abs(b.y-ay)>.01||Math.abs(c.y-b.y)>.01||d1<.3||d2<.3)){
   const ux=(b.x-ax)/d1,uz=(b.z-az)/d1,vx=(c.x-b.x)/d2,vz=(c.z-b.z)/d2,cs=ux*vx+uz*vz;
   if(cs<.966&&cs>-.5){const r=Math.min(.45,d1*.45,d2*.45),A={x:b.x-ux*r,z:b.z-uz*r},E={x:b.x+vx*r,z:b.z+vz*r};
    if(navClear(A,E,b.fl)){const pts=[];for(let k=0;k<=4;k++){const t=k/4,q=1-t;pts.push({x:q*q*A.x+2*q*t*b.x+t*t*E.x,z:q*q*A.z+2*q*t*b.z+t*t*E.z,y:b.y,fl:b.fl})}
     p.splice(i,1,...pts);i+=pts.length-1;ax=E.x;az=E.z;ay=b.y;continue}}}
  ax=b.x;az=b.z;ay=b.y}}
function csSync(C,lp){const s=C&&C.sync;return s&&s[lp]?s[lp].frame:0}
function csFam(J,lp){return /^(jog|run)$/.test(lp)&&J.run_start&&J.run_stop?{st:'run_start',sp:'run_stop'}:{st:'walk_start',sp:'walk_stop'}}
/* useful window of a clip: a stop clip has arrived when its root has covered 97 % of its way (the rest of the clip is the settle),
   a turn clip turns between 4 % and 96 % of its yaw */
function csTrim(C){if(C._b!=null)return C;const k=C.kind==='turn'?'y':'f',a=C.root[k],m=a.length-1,d=a[m];let i=0,j=m;
 if(k==='y'){while(i<m-1&&Math.abs(a[i+1])<.04*Math.abs(d))i++;while(j>i+1&&Math.abs(a[j-1])>.96*Math.abs(d))j--}else{j=0;while(j<m&&a[j]<.97*d)j++}
 C._a=i;C._b=j;C._va=a[i];C._vb=a[j];return C}
function csTurnPh(J,e){let tc=null,bd=9;for(const id in J){const C=J[id];if(C.kind!=='turn'||!C.yaw||Math.sign(C.yaw)!==Math.sign(e))continue;const d=Math.abs(Math.log(Math.abs(e)/Math.abs(C.yaw*Math.PI/180)));if(d<bd){bd=d;tc=id}}
 if(!tc)return null;const C=csTrim(J[tc]);return {k:'turn',clip:tc,dur:(C._b-C._a)/C.fps/CS_TURN,yaw:e,u:0}}
/* plan of one move. J = clip index of the library, rs = size of this character relative to the library skeleton, L = path length (m),
   v = wanted speed, e = heading error at the start (rad), from = null (standing) or {lp, ph} (walking, phase 0..1 of loop lp).
   Phases: [turn] -> start -> loop (whole cycles up to the frame where the stop clip connects) -> stop. Two free numbers make it fit:
   w = stride scale (distance; applied to the legs by csFeet, so feet stay planted) and ts = clock scale (time: arrival at L/v).
   Pure function: no THREE, no state. */
function csPlan(J,rs,L,v,e,from,T0){const T=T0||L/Math.max(.6,v),ph=[];let tT=0;
 if(!from){if(Math.abs(e)>.87){const p=csTurnPh(J,e);if(p){ph.push(p);tT=p.dur}}
  if(L<.2){ph.push({k:'shift',dur:.45,dist:L,u:0});return {lp:null,L,T:tT+.45,ts:1,w:1,ph,i:0,s:0}}}
 let b=null;for(const lp of(v>1.6&&L>5.5?['walk_fast','jog','run']:['walk_slow','walk','walk_fast'])){const W=J[lp];if(!W||!W.cycle)continue;const fam=csFam(J,lp),St=J[fam.st],Sp=J[fam.sp];if(!St||!Sp)continue;csTrim(Sp);
  const N=W.n-1,str=W.cycle.stride*rs,dS=from?0:St.dist*rs,dP=Sp._vb*rs,tS=from?0:(St.n-1)/St.fps,tP=Sp._b/Sp.fps,fa=from?from.ph*N:csSync(St,lp),base=(((csSync(Sp,lp)-fa)%N)+N)%N;
  for(let k=0;k<600;k++){const F=base+k*N,D=dS+F*str/N+dP,w=L/D,tau=tT+tS+F/W.fps+tP,ts=Math.max(.78,Math.min(1.32,tau/T));
   /* cost: stride far from the captured one (stretching is worse than shortening), clock far from 1, seconds off the promised arrival */
   const c=Math.abs(Math.log(w))*(w>1?1.7:.8)+(w>1.22?(w-1.22)*6:0)+Math.abs(Math.log(ts))*.6+Math.abs(tau/ts-T)*.25+(from?(lp===from.lp?0:.08):(lp==='walk'?0:.03))+(lp==='run'&&v<2.6?.15:0);
   if(!b||c<b.c)b={c,lp,F,w,tau,fam,fa,N,fps:W.fps,dS,dP,tS,tP,str};if(D>L*2.2)break}}
 if(!b)return null;
 if(!from)ph.push({k:'start',clip:b.fam.st,dur:b.tS,dist:b.dS,u:0});
 if(b.F>1e-6)ph.push({k:'loop',clip:b.lp,f0:b.fa,F:b.F,dur:b.F/b.fps,dist:b.F*b.str/b.N,u:0});
 ph.push({k:'stop',clip:b.fam.sp,dur:b.tP,dist:b.dP,u:0});
 return {lp:b.lp,L,T,ts:Math.max(.78,Math.min(1.32,b.tau/T)),w:b.w,ph,i:0,s:0,N:b.N,fps:b.fps}}
function csPlanTime(P){let t=0;for(const p of P.ph)t+=p.dur;return t/P.ts}
function csPlanDist(J,P){/* distance travelled since the plan began */let s=0;for(let i=0;i<P.i&&i<P.ph.length;i++)s+=P.ph[i].dist||0;const p=P.ph[P.i];
 if(p&&p.dist){const C=J[p.clip];if(p.k==='start')s+=p.dist*Math.min(1,csRootAt(C,'f',p.u*C.fps)/C.dist);else if(p.k==='stop')s+=p.dist*Math.min(1,csRootAt(C,'f',p.u*C.fps)/C._vb);
  else if(p.k==='loop')s+=p.dur>0?p.dist*Math.min(1,p.u/p.dur):0;else if(p.k==='shift'){const x=Math.min(1,p.u/p.dur);s+=p.dist*x*x*(3-2*x)}}return s*P.w}
function csPlanBind(c,n,P){P.ref=n.path;P.last=n.path[n.path.length-1];P.v=n.v;P.y0=c.vry;c.lo.plan=P;c.lo.mode='move';c.lo.s=0;c.gest=null}
/* speed policy: nobody sprints indoors. An order faster than a brisk walk becomes a brisk walk; only a long way (> 9 m) is jogged */
function csSpeed(n,L){const v=n.v||1.35;return v<=1.85?v:L>9?Math.min(v,2.3):1.85}
function csLocoStart(c,n){const L0=csRemain(n);if(!Number.isFinite(L0)){n.path.length=0;CS.lerr='walk order with an invalid target dropped ('+n.id+')';return}const v=csSpeed(n,L0),T0=L0/Math.max(.6,v);/* the ETA npcGo promised is that of the route as given */csRound(n);const dir=csAhead(n,.5),e=dir==null?0:csWrap(dir-c.vry),P=csPlan(c.L.J.clips,c.K.rs*c.s,csRemain(n),v,e,null,T0);if(!P){c.lo.mode='lin';return}csPlanBind(c,n,P)}
function csLocoReplan(c,n){const P=c.lo.plan,p=P.ph[P.i],L0=csRemain(n);if(!Number.isFinite(L0)){n.path.length=0;CS.lerr='walk order with an invalid target dropped ('+n.id+')';return}const v=csSpeed(n,L0),T0=L0/Math.max(.6,v);csRound(n);
 if(p&&p.k==='loop'){const Q=csPlan(c.L.J.clips,c.K.rs*c.s,csRemain(n),v,0,{lp:P.lp,ph:((((p.f0+p.u*P.fps)%P.N)+P.N)%P.N)/P.N},T0);if(Q){csPlanBind(c,n,Q);return}}
 P.ref=n.path;P.last=n.path[n.path.length-1];P.v=n.v;P.dirty=true}
function csArrive(c,n,settle){const q=n.path[n.path.length-1];if(q){n.x=q.x;n.y=q.y;n.z=q.z;n.fl=q.fl}n.path.length=0;n.ry=n.face!=null?n.face:c.vry;c.lo.mode='idle';c.lo.plan=null;if(settle)c.gest={id:settle,settle:1};const cb=n.cb;n.cb=null;if(cb)cb()}
/* the order to walk was withdrawn mid-stride: the steps shorten to nothing over a moment instead of freezing */
function csBrake(c,n){const lo=c.lo,P=lo.plan,p=P&&P.ph[Math.min(P.i,P.ph.length-1)];n.ry=c.vry;lo.plan=null;if(!p||p.k==='turn'||p.k==='shift'){lo.mode='idle';return}
 const C=c.L.J.clips[p.clip],N=C.n-1,sc=c.K.rs*c.s*P.w*P.ts;let v0,t;
 if(p.k==='loop'){v0=C.speed*sc;t=((((p.f0+p.u*C.fps)%N)+N)%N)/C.fps}else{const f=p.u*C.fps;v0=(csRootAt(C,'f',f+1)-csRootAt(C,'f',f))*C.fps*sc;t=p.u}
 lo.mode='brake';lo.br={u:0,dur:.45,v0:Math.max(0,v0),w0:P.w,w:P.w,clip:p.clip,loop:p.k==='loop',t,ts:P.ts,N,fps:C.fps}}
function csFeetReset(c){for(const s of['L','R']){const F=c.ft[s];F.on=false;F.w=0;F.dx=F.dz=0;F.cool=0}c.sw=1}
function csLoco(c,n,dt){const lo=c.lo,J=c.L.J.clips;
 if(c.lx!=null&&lo.mode==='idle'&&Math.hypot(n.x-c.lx,n.z-c.lz)>1){c.vry=n.ry;csFeetReset(c)}                 /* teleported */
 if(lo.mode==='lin'){/* library incomplete: constant speed, as npcTick */if(n.path.length){csAdvance(n,csSpeed(n,csRemain(n))*dt);const d=csAhead(n,.3);if(d!=null)c.vry+=csWrap(d-c.vry)*Math.min(1,dt*8);n.ry=c.vry;if(n.path.length===1&&Math.hypot(n.path[0].x-n.x,n.path[0].z-n.z)<1e-3)csArrive(c,n)}else lo.mode='idle'}
 if(lo.mode==='brake'){const b=lo.br;b.u+=dt;const x=Math.min(1,b.u/b.dur),k=(1-x)*(1-x),ds=b.v0*k*dt;b.t+=dt*b.ts;b.w=b.w0*k;
  if(n.path.length){lo.mode='idle';lo.br=null}
  else{const nx=n.x+Math.sin(c.vry)*ds,nz=n.z+Math.cos(c.vry)*ds;if(typeof navFree!=='function'||navFree(nx,nz,n.fl)){n.x=nx;n.z=nz}n.ry=c.vry;if(x>=1){lo.mode='idle';lo.br=null}}}
 if(lo.mode==='idle'){
  if(n.path.length)csLocoStart(c,n);
  else{/* facing: the logical heading n.ry is the wish; the body follows with a captured turn (scaled to the angle) or, for a few degrees, a slow pivot */
   if(n.look&&typeof PL!=='undefined'&&n.fl===PL.fl){const d=Math.hypot(PL.x-n.x,PL.z-n.z),tr=Math.atan2(PL.x-n.x,PL.z-n.z);if(d<9&&d>.4&&Math.abs(csWrap(tr-n.ry))>.9)n.ry=tr}
   const e=csWrap(n.ry-c.vry),ae=Math.abs(e);
   if(ae>.5){const p=csTurnPh(J,e);if(p){lo.plan={turnOnly:true,ph:[p],i:0,ts:1,w:1,y0:c.vry,s:0};lo.mode='move';c.gest=null}else c.vry+=Math.sign(e)*Math.min(ae,2.2*dt)}
   else if(ae>.004)c.vry+=Math.sign(e)*Math.min(ae,1.1*dt)}}
 if(lo.mode==='move'){let P=lo.plan;
  if(P.turnOnly){if(n.path.length){lo.mode='idle';lo.plan=null;csLocoStart(c,n)}}
  else if(!n.path.length)csBrake(c,n);
  else if(n.path!==P.ref||n.path[n.path.length-1]!==P.last||n.v!==P.v){const d=csAhead(n,.4),e=d==null?0:Math.abs(csWrap(d-c.vry)),cur=P.ph[Math.min(P.i,P.ph.length-1)];if(e>1.4&&cur.k!=='turn')csBrake(c,n);else csLocoReplan(c,n)}
  if(lo.mode==='move'){P=lo.plan;let rem=dt*P.ts,g=0;
   while(rem>1e-9&&P.i<P.ph.length&&g++<6){const p=P.ph[P.i],left=p.dur-p.u;if(rem<left){p.u+=rem;break}
    p.u=p.dur;rem-=left;if(p.k==='turn')c.vry=P.y0+p.yaw;else{const s1=csPlanDist(J,P);csAdvance(n,s1-lo.s);lo.s=s1}
    P.i++;
    if(P.dirty&&P.i<P.ph.length){if(p.k==='turn'){lo.mode='idle';lo.plan=null;csLocoStart(c,n);if(lo.mode!=='move')break;P=lo.plan}else if(P.ph[P.i].k==='loop'){P.dirty=false;csLocoReplan(c,n);P=lo.plan}}}
   if(lo.mode==='move'){const Q=lo.plan,p=Q.ph[Math.min(Q.i,Q.ph.length-1)];
    if(p.k==='turn'){if(Q.i<Q.ph.length){const C=csTrim(J[p.clip]);c.vry=Q.y0+(csRootAt(C,'y',C._a+p.u*C.fps*CS_TURN)-C._va)/((C._vb-C._va)||1)*p.yaw}}
    else{const s1=csPlanDist(J,Q);csAdvance(n,s1-lo.s);lo.s=s1;const d=csAhead(n,.45);if(d!=null){const e=csWrap(d-c.vry),k=p.k==='start'?Math.min(1,p.u/p.dur*2.2):1;c.vry+=Math.sign(e)*Math.min(Math.abs(e)*Math.min(1,dt*8),4*dt)*k}}
    if(!Q.turnOnly)n.ry=c.vry;
    if(Q.i>=Q.ph.length){const last=Q.ph[Q.ph.length-1];
     if(Q.turnOnly){c.vry=Q.y0+last.yaw;lo.mode='idle';lo.plan=null;c.gest={id:last.clip,settle:1}}
     else if(Q.dirty&&n.path.length&&csRemain(n)>.3){lo.mode='idle';lo.plan=null}
     else csArrive(c,n,last.k==='stop'?last.clip:null)}}}}
 c.lx=n.x;c.lz=n.z}
/* which clip shows the current locomotion state */
function csLocoAnim(c,dt){const lo=c.lo,P=lo.plan,J=c.L.J.clips;
 if(lo.mode==='move'&&P){const p=P.ph[Math.min(P.i,P.ph.length-1)];
  if(p.k==='shift'){csBase(c,'idle',{fade:.3,auto:true});return}
  const l=csBase(c,p.clip,{fade:p.k==='turn'?.2:.22});if(!l)return;l.auto=false;
  if(p.k==='loop')l.t=((((p.f0+p.u*P.fps)%P.N)+P.N)%P.N)/P.fps;else if(p.k==='turn'){const C=csTrim(J[p.clip]);l.t=(C._a+p.u*C.fps*CS_TURN)/C.fps}else l.t=p.u;return}
 if(lo.mode==='brake'){const b=lo.br;if(b.u<b.dur*.5){const l=csBase(c,b.clip,{fade:.2});if(l){l.auto=false;l.t=b.loop?((((b.t*b.fps)%b.N)+b.N)%b.N)/b.fps:Math.min(b.t,l.dur-1e-3)}}else csBase(c,'idle',{fade:.32,auto:true});return}
 const g=c.gest;if(g){const l=csBase(c,g.id,{fade:g.fade||.3,auto:true,once:!g.loop,restart:g.fresh});g.fresh=false;if(l&&!l.done)return;c.gest=null}
 /* idle: mostly the neutral idle, now and then one cycle of a variant (deterministic sequence per character) */
 lo.idleT+=dt;const V=['idle','idle_2','idle_breathe','idle_3','idle_look'],pick=()=>{const r=csHash(c.seed+lo.idleN*13);return r<.5?'idle':V[1+Math.floor((r-.5)*2*(V.length-1))%(V.length-1)]};
 if(!lo.idleId||(c.base&&c.base.id===lo.idleId&&lo.idleT>c.base.dur-.4)){lo.idleN++;lo.idleT=0;lo.idleId=c.work?'idle':pick();if(!J[lo.idleId])lo.idleId='idle'}
 const id=c.talk&&J[c.talk]?c.talk:c.work&&J[c.workId||'docs_idle']?(c.workId||'docs_idle'):c.pose&&J[c.pose]?c.pose:lo.idleId;csBase(c,id,{fade:.4,auto:true})}
function csGesture(c,id,o){if(!CS.f.gest||!c||!c.v2||!c.L.J.clips[id])return false;if(c.lo.mode!=='idle')return false;c.gest=Object.assign({id,fresh:true},o||{});return true}
/* ---------- indicating: one arm reaches toward a world point (c.aim={x,y,z}) over whatever clip plays, the hand opens. Only while standing. ---------- */
function csAim(c,n,dt){const t=c.aim;let want=t&&c.lo.mode==='idle'?1:0;
 if(want){const a=csWrap(Math.atan2(t.x-n.x,t.z-n.z)-c.vry);if(!c.aimS||c.aimW<.04)c.aimS=a>0?'L':'R';if(Math.abs(a)>2.1)want=0;else(c.aimP||(c.aimP=new THREE.Vector3())).set(t.x,t.y,t.z)}
 c.aimW=(c.aimW||0)+(want-(c.aimW||0))*(1-Math.exp(-dt/(want?.22:.3)));if(c.aimW<.01||!c.aimP||!c.aimS){if(!want){c.aimW=0;c.aimS=null}return}
 const s=c.aimS,B=c.B,up=B[s+'UpperArm'],fo=B[s+'Forearm'],hd=B[s+'Hand'];if(!up||!fo||!hd)return;
 const w=c.aimW*c.aimW*(3-2*c.aimW),sg=s==='L'?1:-1,hx=Math.sin(c.vry),hz=Math.cos(c.vry),S=csWPos(up,_cv[10]),u=_cv[8].subVectors(c.aimP,S),dist=u.length();if(dist<.05)return;u.multiplyScalar(1/dist);
 /* the arm stays in front of and beside the body, between hip height and a little above the shoulder */
 const az=Math.max(-.3,Math.min(1.9,sg*Math.atan2(u.x*hz-u.z*hx,u.x*hx+u.z*hz)))*sg,el=Math.max(-.85,Math.min(.4,Math.asin(clamp(u.y,-1,1)))),ce=Math.cos(el),ca=Math.cos(az),sa=Math.sin(az);
 u.set(ce*(hx*ca+hz*sa),Math.sin(el),ce*(hz*ca-hx*sa));
 const E=csWPos(fo,_cv[11]),H=csWPos(hd,_cv[7]),reach=S.distanceTo(E)+E.distanceTo(H),G=_cv[9].copy(S).addScaledVector(u,Math.min(reach*.86,Math.max(.28,dist-.1)));
 H.lerp(G,w);csLegIK(up,fo,hd,H,_cv[9].set(hz,0,-hx));
 /* elbow: below and a little outside the line shoulder-hand */
 const S2=csWPos(up,_cv[10]),ax=csWPos(hd,_cv[8]).sub(S2);if(ax.lengthSq()>1e-6){ax.normalize();const e=csWPos(fo,_cv[11]).sub(S2);e.addScaledVector(ax,-e.dot(ax));
  const pl=_cv[9].set(hz*sg*.45-hx*.2,-1,-hx*sg*.45-hz*.2);pl.addScaledVector(ax,-pl.dot(ax));
  if(e.lengthSq()>1e-6&&pl.lengthSq()>1e-6){_cq[2].setFromAxisAngle(ax,Math.atan2(_cv[6].crossVectors(e,pl).dot(ax),e.dot(pl))*w);csRotW(up,_cq[2])}}
 const R=c.K.rest;if(R){if(!c.fing)c.fing={L:Object.keys(B).filter(k=>/^LFinger/.test(k)),R:Object.keys(B).filter(k=>/^RFinger/.test(k))};
  if(R[s+'Hand'])hd.quaternion.slerp(R[s+'Hand'],w*.85);for(const k of c.fing[s])if(R[k])B[k].quaternion.slerp(R[k],w*.75);hd.updateMatrixWorld(true)}}
/* ---------- feet: toe lock + two-bone leg IK (world space; bones are refreshed top-down after every change) ---------- */
const _cv=[0,1,2,3,4,5,6,7,8,9,10,11].map(()=>new THREE.Vector3()),_cq=[0,1,2,3,4,5,6].map(()=>new THREE.Quaternion());
function csWPos(b,v){return v.setFromMatrixPosition(b.matrixWorld)}
function csRotW(b,dq){const pq=_cq[4],wq=_cq[5];if(b.parent)b.parent.getWorldQuaternion(pq);else pq.identity();wq.copy(pq).multiply(b.quaternion).premultiply(dq);b.quaternion.copy(pq.invert()).multiply(wq);b.updateMatrixWorld(true)}
function csSetWQ(b,q){const pq=_cq[4];if(b.parent)b.parent.getWorldQuaternion(pq);else pq.identity();b.quaternion.copy(pq.invert()).multiply(q);b.updateMatrixWorld(true)}
function csLegIK(up,lo,ft,T,hint){const A=csWPos(up,_cv[0]),B=csWPos(lo,_cv[1]),C=csWPos(ft,_cv[2]),l1=A.distanceTo(B),l2=B.distanceTo(C),AT=_cv[3].subVectors(T,A);
 const d=Math.min(Math.max(AT.length(),Math.abs(l1-l2)+1e-3),(l1+l2)*.9995),BA=_cv[4].subVectors(A,B).normalize(),BC=_cv[5].subVectors(C,B).normalize();
 const cur=Math.acos(clamp(BA.dot(BC),-1,1)),want=Math.acos(clamp((l1*l1+l2*l2-d*d)/(2*l1*l2),-1,1)),ax=_cv[6].crossVectors(BA,BC);if(ax.lengthSq()<1e-7)ax.copy(hint);ax.normalize();
 _cq[0].setFromAxisAngle(ax,want-cur);csRotW(lo,_cq[0]);                       /* knee: BA x BC is the bend axis, +angle opens the knee */
 const C2=csWPos(ft,_cv[2]),AC=_cv[4].subVectors(C2,A).normalize(),AN=_cv[5].copy(AT).normalize();_cq[1].setFromUnitVectors(AC,AN);csRotW(up,_cq[1])}
function csFeet(c,n,dt){const B=c.B,l=c.base;if(!l)return;const lo=c.lo,fr=l.t*l.C.fps,hx=Math.sin(c.vry),hz=Math.cos(c.vry),hint=_cv[9].set(-hz,0,hx),lim=.24*c.s;
 const wT=lo.mode==='move'&&lo.plan&&!lo.plan.turnOnly?lo.plan.w:lo.mode==='brake'?lo.br.w:1;if(c.sw==null)c.sw=1;c.sw+=(wT-c.sw)*Math.min(1,dt*10);const sw=c.sw-1;
 for(const s of['L','R']){const F=c.ft[s],toe=B[s+'Toe0'],ft=B[s+'Foot'],A=csWPos(ft,_cv[8]),P=csWPos(toe,_cv[7]);
  /* stride warp: the foot's forward offset from the root scales with the stride, so a planted foot stays planted at any stride length */
  const a=(A.x-n.x)*hx+(A.z-n.z)*hz,wx=hx*a*sw,wz=hz*a*sw;P.x+=wx;P.z+=wz;
  const pl=l.w>.55&&csPlanted(l.C,s,fr,l.C.loop);F.cool=Math.max(0,F.cool-dt);
  if(pl&&!F.on&&F.cool<=0){F.on=true;F.tx=P.x+F.dx;F.tz=P.z+F.dz}else if(!pl&&F.on)F.on=false;
  if(F.on){const ex=F.tx-P.x,ez=F.tz-P.z;if(Math.hypot(ex,ez)>lim){F.on=false;F.cool=.22}else{F.w=Math.min(1,F.w+14*dt);F.dx=ex*F.w;F.dz=ez*F.w}}
  if(!F.on){const w0=F.w;F.w=Math.max(0,F.w-7*dt);const k=w0>1e-4?F.w/w0:0;F.dx*=k;F.dz*=k}
  const ox=wx+F.dx,oz=wz+F.dz;if(Math.abs(ox)+Math.abs(oz)<.0015)continue;
  ft.getWorldQuaternion(_cq[6]);A.x+=ox;A.z+=oz;csLegIK(B[s+'Thigh'],B[s+'Calf'],ft,A,hint);csSetWQ(ft,_cq[6])}}
/* ---------- gaze: eyes first, then head and neck; blink ---------- */
function csGazeTarget(c,n){const g=c.gz;if(c.look&&typeof c.look==='object'){g.tgt=c.look;return}
 const want=c.look==='player'||((n.look||c.spk)&&c.lo.mode!=='move');
 if(want&&typeof cam!=='undefined'&&cam&&typeof PL!=='undefined'&&n.fl===PL.fl){const d=Math.hypot(cam.position.x-n.x,cam.position.z-n.z);if(d<8&&d>.3){g.tgt=cam.position;return}}g.tgt=null}
/* the head turn of the last frame is taken off before the clips are evaluated: the mixer writes a bone only when its value changed, so
   a turn left on a bone that a clip holds still would be added to again and again */
function csUngaze(c){const u=c.gq;if(u&&u.on){c.B.Head.quaternion.copy(u.h);if(c.B.Neck)c.B.Neck.quaternion.copy(u.n);u.on=false}}
function csGaze(c,n,dt){const B=c.B,g=c.gz,hd=B.Head,nk=B.Neck,le=B.LEye,re=B.REye;if(!hd)return;const lat=_cv[1],E=_cv[0],up=_cv[5].set(0,1,0);
 if(le&&re){const a=csWPos(le,_cv[3]),b=csWPos(re,_cv[4]);lat.subVectors(a,b).setY(0).normalize();E.addVectors(a,b).multiplyScalar(.5)}else{lat.set(Math.cos(c.vry),0,-Math.sin(c.vry));csWPos(hd,E);E.y+=.09*c.s}
 if(le&&re&&c.K.rest.LEye&&c.K.rest.REye){le.quaternion.copy(c.K.rest.LEye);re.quaternion.copy(c.K.rest.REye)}   /* no clip animates the eye bones: without this every frame's turn is added to the last one */
 const ya=Math.atan2(-lat.z,lat.x),T=g.tgt,sm=!CS.f.plan,hb=sm&&!!c.an&&!!c.an.cur&&/^(walk|turn)/.test(c.an.cur);let ty=0,tp=0,hy=0,has=false;   /* hb: walking, pointing or turning on the spot: the head is the clip's */
 if(T){const dx=T.x-E.x,dy=T.y-E.y,dz=T.z-E.z,dh=Math.hypot(dx,dz);const rel=csWrap(Math.atan2(dx,dz)-c.vry);if(dh>.25&&Math.abs(rel)<(sm?2.1:1.95)){ty=csWrap(Math.atan2(dx,dz)-ya);tp=Math.atan2(dy,dh);has=true;hy=sm?(hb?0:csWrap(clamp(rel,-.6,.6)+c.vry-ya)):ty*.72}}
 if(has&&Math.abs(ty-(g.ly||0))>.5&&g.bl<0)g.bl=0;g.ly=ty;
 const kh=1-Math.exp(-dt/(sm?.32:.17));g.y+=((has?clamp(hy,sm?-.8:-1,sm?.8:1):0)-g.y)*kh;g.p+=((has&&!hb?clamp(tp*.65,sm?-.3:-.42,sm?.25:.36):0)-g.p)*kh;
 const turn=(b,yaw,pit)=>{_cq[0].setFromAxisAngle(up,yaw);const lr=_cv[6].copy(lat).applyQuaternion(_cq[0]);_cq[1].setFromAxisAngle(lr,-pit).multiply(_cq[0]);csRotW(b,_cq[1])};
 if(Math.abs(g.y)>2e-4||Math.abs(g.p)>2e-4){const u=c.gq||(c.gq={h:new THREE.Quaternion(),n:new THREE.Quaternion(),on:false});u.h.copy(hd.quaternion);if(nk)u.n.copy(nk.quaternion);u.on=true;if(nk)turn(nk,g.y*.35,g.p*.35);turn(hd,g.y*.65,g.p*.65)}
 if(!CS.f.eyes){g.ey=g.ep=0;g.bl=-1;return}
 /* eyes take what the head does not; small saccades keep them alive */
 g.st-=dt;if(g.st<=0){g.n++;g.st=.9+csHash(c.seed+g.n*3)*2.2;g.sx=(csHash(c.seed+g.n*5)-.5)*.07;g.sy=(csHash(c.seed+g.n*11)-.5)*.04}
 const ke=1-Math.exp(-dt/.035);g.ey+=((has?clamp(ty-g.y,-.5,.5):0)+g.sx-g.ey)*ke;g.ep+=((has?clamp(tp-g.p,-.36,.27):0)+g.sy-g.ep)*ke;
 if(le&&re&&(Math.abs(g.ey)>1e-3||Math.abs(g.ep)>1e-3)){turn(le,g.ey,g.ep);turn(re,g.ey,g.ep)}
 g.nb-=dt;if(g.nb<=0&&g.bl<0){g.bl=0;g.n++;g.nb=2.2+csHash(c.seed+g.n*17)*3.8}if(g.bl>=0){g.bl+=dt;if(g.bl>.19)g.bl=-1}}
/* ---------- face: visemes from the word timings of the playing line, expression, blink ---------- */
const CS_EXPR={neutral:{mouthSmileLeft:.06,mouthSmileRight:.06},soft:{mouthSmileLeft:.16,mouthSmileRight:.16,cheekSquintLeft:.06,cheekSquintRight:.06},
 friendly:{mouthSmileLeft:.42,mouthSmileRight:.42,cheekSquintLeft:.28,cheekSquintRight:.28,browInnerUp:.1},concerned:{browInnerUp:.55,mouthFrownLeft:.22,mouthFrownRight:.22,browDownLeft:.12,browDownRight:.12},
 serious:{browDownLeft:.3,browDownRight:.3,mouthPressLeft:.2,mouthPressRight:.2},surprised:{browInnerUp:.55,browOuterUpLeft:.55,browOuterUpRight:.55,eyeWideLeft:.45,eyeWideRight:.45}};
function csG2V(word){const w=String(word||'').toLowerCase().replace(/[^a-zäöüß]/g,''),out=[],P=(v,k)=>out.push([v,k||1]);let i=0;
 while(i<w.length){const r=w.slice(i),pv=w[i-1];
  if(/^tsch/.test(r)){P('CH');i+=4}else if(/^sch/.test(r)){P('CH');i+=3}else if(/^ch/.test(r)){P(pv&&'aou'.includes(pv)?'KK':'CH',.8);i+=2}
  else if(/^(ei|ai|ey|ay)/.test(r)){P('aa',1.2);P('I',.8);i+=2}else if(/^au/.test(r)){P('aa',1.2);P('U',.8);i+=2}else if(/^(eu|äu)/.test(r)){P('O',1.2);P('I',.8);i+=2}
  else if(/^ie/.test(r)){P('I',1.5);i+=2}else if(/^(aa|ah)/.test(r)){P('aa',1.7);i+=2}else if(/^(ee|eh)/.test(r)){P('E',1.6);i+=2}else if(/^(oo|oh)/.test(r)){P('O',1.7);i+=2}else if(/^uh/.test(r)){P('U',1.6);i+=2}
  else if(/^(pf|ph)/.test(r)){P('FF');i+=2}else if(/^qu/.test(r)){P('KK',.7);P('FF',.6);i+=2}else if(i===0&&/^s[pt]/.test(r)){P('CH',.8);i+=1}
  else{const ch=w[i];i++;if(ch==='a')P('aa',1.4);else if(ch==='ä'||ch==='e')P('E',i===w.length?.7:1.2);else if('iyj'.includes(ch))P('I',1.2);else if('oö'.includes(ch))P('O',1.4);else if('uü'.includes(ch))P('U',1.3);
   else if('bpm'.includes(ch))P('PP',.9);else if('fvw'.includes(ch))P('FF',.9);else if('dt'.includes(ch))P('DD',.7);else if('nl'.includes(ch))P('nn',.7);else if('kgcqx'.includes(ch))P('KK',.7);else if('szß'.includes(ch))P('SS',.8);else if(ch==='r')P('RR',.6)}}
 return out}
function csTimeline(words){const tl=[];for(const w of words||[]){const seq=csG2V(w.text),d=w.end-w.start;if(!seq.length||!(d>0))continue;let tot=0;for(const x of seq)tot+=x[1];let t=w.start;for(const [v,k] of seq){const dd=d*k/tot;tl.push({a:t,b:t+dd,v});t+=dd}}return tl}
function csSpT(S){try{if(!CS.pclock&&S.ctxT!=null&&typeof SFX!=='undefined'&&SFX.ctx)return SFX.ctx.currentTime-S.ctxT}catch(e){}return performance.now()/1000-S.p0}   /* CS.pclock: page clock only (frame-stepped recordings) */
function csSpeech(d){if(!d)return;const id=d.npc||(d.speaker==='alex'||d.character==='alex'?'trainer':null);if(!id)return;
 if(d.phase==='start'){CS.spN=(CS.spN||0)+1;CS.sp[id]={p0:performance.now()/1000,ctxT:d.ctxT,sec:d.seconds||0,tl:csTimeline(d.words),code:d.code,n:CS.spN}}
 else if(d.phase==='end'){const S=CS.sp[id];if(S&&(!d.code||S.code===d.code))delete CS.sp[id]}}
function csLevel(){/* loudness of the voice bus (real audio), for lines without word timings */try{if(typeof SFX==='undefined'||!SFX.ctx||typeof MX==='undefined'||!MX.voice)return 0;
  if(!CS.an){CS.an=SFX.ctx.createAnalyser();CS.an.fftSize=256;MX.voice.connect(CS.an);CS.ab=new Uint8Array(128)}CS.an.getByteTimeDomainData(CS.ab);let s=0;for(let i=0;i<128;i++){const v=(CS.ab[i]-128)/128;s+=v*v}return Math.min(1,Math.sqrt(s/128)*4.5)}catch(e){return 0}}
function csSpeak(c,n,dt){const S=CS.sp[n.id];let spk=!!S;if(S&&S.sec&&csSpT(S)>S.sec+.5){delete CS.sp[n.id];spk=false}
 if(!spk&&typeof chrSpeaking==='function')try{spk=!!chrSpeaking(n.id)}catch(e){}
 c.spk=spk;c.sp+=((spk?1:0)-c.sp)*(1-Math.exp(-dt/.2));const TK=['talk_1','talk_relaxed','talk_2','talk_3'];if(spk){if(!c.talk)c.talk=TK[((S?S.n:0)+c.seed)%TK.length]}else c.talk=null}
function csFace(c,n,dt){const f=c.face;if(!f)return;const inf=f.morphTargetInfluences;if(!CS.f.face){if(c.fz!==0){for(let i=0;i<inf.length;i++)inf[i]=0;c.fz=0}return}c.fz=1;
 const md=c.md,g=c.gz,S=CS.sp[n.id],V=c.vis,set=(k,w)=>{const i=md[k];if(i!=null)inf[i]=Math.max(inf[i],w)};
 for(let i=0;i<inf.length;i++)inf[i]=0;
 const tg={};if(S&&S.tl.length){const t=csSpT(S);for(const s of S.tl){if(t<s.a-.08)break;if(t>s.b+.08)continue;const w=Math.max(0,Math.min(1,(t-(s.a-.05))/.07,((s.b+.06)-t)/.08));if(w>(tg[s.v]||0))tg[s.v]=w}}
 else if(c.spk){const lv=csLevel();tg.aa=lv*.8;tg.O=lv*.25*(.5+.5*Math.sin(CS.t*7.3+c.seed))}
 const kv=1-Math.exp(-dt/.032);for(const v of['PP','FF','TH','DD','KK','CH','SS','nn','RR','aa','E','I','O','U']){const a=(tg[v]||0)*(v==='PP'?1:'aaEIOU'.includes(v)?.82:.66);V[v]=(V[v]||0)+(a-(V[v]||0))*kv;if(V[v]>.004)set('v_'+v,V[v])}
 /* expression: timed override, else the character's resting expression; a little more open while speaking */
 if(c.exU>0){c.exU-=dt;if(c.exU<=0)c.exName=null}const X=CS_EXPR[c.exName||c.exDef||'neutral']||CS_EXPR.neutral,ke=1-Math.exp(-dt/.25);
 for(const k in c.ex)if(!(k in X))c.ex[k]+=(0-c.ex[k])*ke;for(const k in X)c.ex[k]=(c.ex[k]||0)+(X[k]-(c.ex[k]||0))*ke;for(const k in c.ex)if(c.ex[k]>.004)set(k,c.ex[k]*(k.indexOf('mouth')===0?1-.5*c.sp:1));
 if(c.sp>.05){const em=.5+.5*Math.sin(CS.t*1.9+c.seed);set('browInnerUp',.14*c.sp*em)}
 const bl=g.bl<0?0:g.bl<.06?g.bl/.06:Math.max(0,1-(g.bl-.06)/.13),dn=clamp(-g.ep/.36,0,1),upw=clamp(g.ep/.27,0,1);
 set('eyeBlinkLeft',Math.max(bl,dn*.35));set('eyeBlinkRight',Math.max(bl,dn*.35));if(dn>.02){set('eyeLookDownLeft',dn*.6);set('eyeLookDownRight',dn*.6)}if(upw>.02){set('eyeLookUpLeft',upw*.6);set('eyeLookUpRight',upw*.6)}}
function csExpr(c,name,secs){if(!c||!c.v2||!CS_EXPR[name])return false;c.exName=name;c.exU=secs||2.5;return true}
/* ---------- per frame ---------- */
function csTick(dt){if(!CS.ok||typeof NPC==='undefined')return;dt=Math.min(.1,dt||0);CS.t+=dt;const px=typeof PL!=='undefined'?PL.x:0,pz=typeof PL!=='undefined'?PL.z:0,full=CS.f.plan;
 for(const id in NPC){const n=NPC[id],c=n.m&&n.m.glb;if(!c||!c.v2||c.off)continue;
  try{c.root.rotation.y=csWrap(c.vry-n.ry);if(!n.vis||!n.m.g.visible)continue;const d=Math.abs(n.x-px)+Math.abs(n.z-pz);if(d>60)continue;
   csUngaze(c);csSpeak(c,n,dt);if(full){csLocoAnim(c,dt);csMix(c,dt)}else{csSimple(c,n,dt);c.root.rotation.y=csWrap(c.vry-n.ry)}
   {const bl=c.bl||(c.bl=Object.values(c.B));let q=0;for(let i=0;i<bl.length;i++)q+=bl[i].quaternion.x;if(!Number.isFinite(q))csBadPose(c)}   /* one sum over the bones: a pose that is not finite never reaches the screen */
   if(d<28){n.m.g.updateMatrixWorld(true);if(!full)csGround(c,n);if(full&&CS.f.ik)csFeet(c,n,dt);if(full&&CS.f.aim)csAim(c,n,dt);csGazeTarget(c,n);csGaze(c,n,dt);csFace(c,n,dt);
    if(CS.rec&&CS.rec.length<6000&&id===(CS.recId||'trainer')){const l=c.base,A=c.an,a=csWPos(c.B.LToe0,_cv[0]),b=csWPos(c.B.RToe0,_cv[1]);let C=l?l.C:null,fr=l?l.t*l.C.fps:0,lp=l?l.C.loop:true;
     if(!full&&A&&A.cur){const S=CS_STATES[A.cur];C=c.L.J.clips[S[0]==='@point'?'idle_breathe':S[0]];fr=A.act[A.cur].time*C.fps+(S[1]>0?S[1]:0);lp=S[1]==null}
     CS.rec.push([+CS.t.toFixed(3),n.x,n.z,c.vry,full?c.lo.mode:n.path.length||(c.gd&&c.gd.ys)?'move':'idle',l?l.id:A?A.cur:'',a.x,a.y,a.z,C&&csPlanted(C,'L',fr,lp)?1:0,b.x,b.y,b.z,C&&csPlanted(C,'R',fr,lp)?1:0])}}}
  catch(e){csFault(c,e)}}}
function csAttach(n,k){const old=n.m.glb;if(old&&old.v2)return old;const c=csMake(k.ch,k);if(!c)return null;if(old&&old.root){n.m.g.remove(old.root);const i=CHR.mix.indexOf(old);if(i>=0)CHR.mix.splice(i,1)}
 n.m.g.children.slice().forEach(ch=>{ch.visible=false});c.vry=n.ry;c.exDef=k.expr||'neutral';n.m.g.add(c.root);n.m.glb=c;if(CS.f.plan){csBase(c,'idle',{auto:true});c.base.w=1}CS.ok=true;return c}
function csReady(id){const k=CS.cast[id];return !!(CS.on&&k&&CS.src[k.ch]&&CS.lib[CS.src[k.ch].g])}
function csApply(){if(!CS.on||typeof NPC==='undefined'||typeof W3==='undefined'||!W3.ok)return;for(const id in CS.cast)if(NPC[id]&&NPC[id].m&&csReady(id))csAttach(NPC[id],CS.cast[id])}
function csLoad(){if(typeof ASSET==='undefined'||!THREE.GLTFLoader||!THREE.SkeletonUtils)return;if(typeof location!=='undefined'){if(/[?&]chars=legacy/.test(location.search)){CS.on=false;return}csFlags(location.search)}
 const need={};for(const id in CS.cast){const ch=CS.cast[id].ch;if(ASSET['rbx_'+ch])need[ch]=1}
 for(const ch in need){const g=(CS.chars[ch]||{}).g||'f';Promise.all([csLoadLib(g),csLoadChar(ch)]).then(()=>{try{csApply()}catch(e){CS.err.push(String(e&&e.stack||e));console.warn('chars2',e)}},e=>{CS.err.push(String(e&&e.message||e));console.warn('chars2',e)})}}
{const wi=worldInit,ca=chrApply,sw=chrSwap,wp=worldPre,nt=npcTick;
 worldInit=function(){wi();try{csLoad()}catch(e){console.warn('chars2',e)}};
 chrApply=function(r){ca(r);try{csApply()}catch(e){console.warn('chars2',e)}};
 chrSwap=function(h,o,old){if(CS.ok&&typeof NPC!=='undefined')for(const id in NPC){const n=NPC[id];if(n.m&&n.m.g===h){if(n.m.glb&&n.m.glb.v2)return n.m.glb;if(csReady(id)){const c=csAttach(n,CS.cast[id]);if(c)return c}}}return sw(h,o,old)};
 worldPre=function(dt){wp(dt);try{csTick(dt)}catch(e){if(!CS.terr){CS.terr=String(e&&e.stack||e);console.warn('chars2 tick',e)}}};
 npcTick=function(dt){csNpcTick(nt,dt)};
 if(typeof window!=='undefined'){window.addEventListener('bio:speech',e=>{try{csSpeech(e.detail)}catch(x){}});/* diagnostics for tools/qa/chars2-capture.js: state of one character, a walk order through the normal npcGo, a per-frame record of the toes */
  window.CSDBG={CS,csGesture,csExpr,goNav:(id,x,z,v)=>{const n=NPC[id];if(!n||typeof navCompute!=='function')return 0;const r=navCompute({x:n.x,z:n.z,fl:n.fl},{x,z,fl:n.fl});if(!navRouteValid(r))return 0;n.path=r.R.slice(1);n.to={x,z,fl:n.fl};n.v=v||1.35;n.cb=null;n.face=null;return n.path.length},navFree:(x,z,fl)=>navFree(x,z,fl||0),navClear:(a,b,fl)=>navClear(a,b,fl||0),gesture:(id,g,o)=>{const n=NPC[id],c=n&&n.m&&n.m.glb;return !!(c&&c.v2&&csGesture(c,g,o))},expr:(id,e,secs)=>{const n=NPC[id],c=n&&n.m&&n.m.glb;return !!(c&&c.v2&&csExpr(c,e,secs))},aim:(id,x,y,z)=>{const n=NPC[id],c=n&&n.m&&n.m.glb;if(!c||!c.v2)return false;c.aim=x==null?null:{x,y,z};return true},pose:(id,p)=>{const n=NPC[id],c=n&&n.m&&n.m.glb;if(!c||!c.v2)return false;c.pose=p||null;return true},face:(id,ry)=>{const n=NPC[id];if(!n)return false;if(ry==null){n.look=true;return true}n.ry=ry;n.look=false;n.turn=false;return true},csPlan,csSpeech,csG2V,go:(id,x,z,fl)=>npcGo(id,{x,z,fl:fl||0},0,null),char:id=>{const n=NPC[id];return n&&n.m&&n.m.glb&&n.m.glb.v2?n.m.glb:null},
   st:id=>{const n=NPC[id],c=n&&n.m&&n.m.glb;if(!c||!c.v2)return {v2:false,err:CS.err,on:CS.on,lib:Object.keys(CS.lib),src:Object.keys(CS.src)};const lo=c.lo,P=lo.plan,p=P&&P.ph[Math.min(P.i,P.ph.length-1)];
    return {v2:true,x:+n.x.toFixed(3),y:+n.y.toFixed(3),z:+n.z.toFixed(3),fl:n.fl,ry:+n.ry.toFixed(3),vry:+c.vry.toFixed(3),simple:!CS.f.plan,state:c.an?c.an.cur:null,changes:c.an?c.an.n:0,actions:c.mixer._actions?c.mixer._actions.length:null,recov:CS.rc.n,rlast:CS.rc.last,yields:CS.yn,errN:c.errN||0,off:!!c.off,mode:CS.f.plan?lo.mode:n.path.length||(c.gd&&c.gd.ys)?'move':'idle',ph:p?p.k:null,clip:c.base?c.base.id:c.an&&c.an.cur?CS_STATES[c.an.cur][0]:null,w:P?+P.w.toFixed(3):1,ts:P?+P.ts.toFixed(3):1,path:n.path.length,vis:n.vis,spk:c.spk,aim:c.aim?+(c.aimW||0).toFixed(2):0,arm:c.aimS||null,look:c.look&&typeof c.look==='object'?'point':c.look||null,pose:c.pose||null,gest:c.gest?c.gest.id:null,expr:c.exName||null,lay:c.lay.length,terr:CS.terr||null,lerr:CS.lerr||null,err:CS.err}},
   rec:on=>{CS.rec=on?[]:null},recData:()=>CS.rec,pclock:on=>{CS.pclock=!!on;return CS.pclock}}}}

/* ================= PERSONAGGI DA MODELLO glTF =================
   Sostituisce le figure fatte di primitive con un modello umano vero (assets/characters/operator.glb, CC0):
   operatore, collega, ispettore e le persone ferme in reparto. Se il modello manca o non si carica,
   restano le figure semplici: il simulatore funziona comunque. */
const CHR={ok:false,src:null,clips:{},mix:[],static:[]};
function chrBytes(uri){const bin=atob(uri.split(',')[1]),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u.buffer}
function chrLoad(){if(typeof ASSET==='undefined'||!ASSET.char_operator||!THREE.GLTFLoader||!THREE.SkeletonUtils)return;
 try{new THREE.GLTFLoader().parse(chrBytes(ASSET.char_operator),'',g=>{CHR.src=g.scene;g.animations.forEach(a=>{CHR.clips[a.name.toLowerCase()]=a});
   const bb=new THREE.Box3().setFromObject(g.scene),h=bb.max.y-bb.min.y;CHR.scale=h>0?1.76/h:1;CHR.yoff=-bb.min.y*CHR.scale;CHR.ok=true;chrApply()},e=>{})}catch(e){}}
/* un'istanza: clone con il suo scheletro, tinta della tuta, casco e oggetti in mano */
function chrMake(o){const root=THREE.SkeletonUtils.clone(CHR.src);root.scale.setScalar(CHR.scale);root.position.y=CHR.yoff;let head=null,hand=null;
 root.traverse(n=>{if(n.isMesh||n.isSkinnedMesh){n.castShadow=true;n.receiveShadow=true;n.frustumCulled=false;const ms=Array.isArray(n.material)?n.material:[n.material];const out=ms.map(m=>{const nm=(m.name||'').toLowerCase();if(/suit|cloth|shirt|pant|trous|overall|jacket|body_?cloth/.test(nm)&&o.suit!=null){const c=m.clone();c.color=new THREE.Color(o.suit);if(c.map&&o.plain){c.map=null}return c}return m});n.material=Array.isArray(n.material)?out:out[0]}
  if(n.isBone){const nm=n.name.toLowerCase();if(!head&&/^head$|head(?!.*(top|end|nub))/.test(nm))head=n;if(!hand&&/(hand.*(_r|\.r|right)$)|(^r(ight)?_?hand)|(hand_?r$)/.test(nm))hand=n}});
 const inv=1/CHR.scale;
 if(o.helm!=null&&head){const hg=new THREE.Group();hg.scale.setScalar(inv);const hm=sm(o.helm,{roughness:.35});const dome=mk(new THREE.SphereGeometry(.118,18,10,0,Math.PI*2,0,Math.PI/2),hm,0,.085,0,hg);dome.scale.set(1,1.05,1.12);const brim=mk(new THREE.CylinderGeometry(.135,.14,.012,20),hm,0,.085,.02,hg);brim.scale.z=1.15;head.add(hg)}
 if(o.clip&&hand){const cg=new THREE.Group();cg.scale.setScalar(inv);bx(.2,.28,.012,sm(0x6b4a2a,{roughness:.7}),0,-.12,.03,cg);bx(.17,.24,.004,sm(0xffffff),0,-.12,.038,cg);hand.add(cg)}
 if(o.vest){root.traverse(n=>{})}
 const mixer=new THREE.AnimationMixer(root),A={};for(const k of['walk','idle'])if(CHR.clips[k]){A[k]=mixer.clipAction(CHR.clips[k]);A[k].play();A[k].setEffectiveWeight(k==='idle'?1:0)}
 if(A.idle)A.idle.time=Math.random()*2;return {root,mixer,A,w:0}}
function chrSwap(holder,o){const keep=[];holder.children.slice().forEach(c=>{c.visible=false;keep.push(c)});const c=chrMake(o);holder.add(c.root);c.hidden=keep;return c}
function chrApply(){if(!CHR.ok||!W3.ok)return;
 for(const id in NPC){const n=NPC[id];if(n.m.glb)continue;n.m.glb=chrSwap(n.m.g,{suit:id==='isp'?0xe9edf0:0x2f5d8a,helm:id==='isp'?0xffffff:0xf2c200,clip:id==='isp'});CHR.mix.push(n.m.glb)}
 if(W3.me&&!W3.me.glb){W3.me.glb=chrSwap(W3.me.g,{suit:0x2f5d8a,helm:0xffffff});W3.me.gear=null;CHR.mix.push(W3.me.glb)}
 (window.PEOPLE||[]).forEach(p=>{if(p.glb)return;p.glb=chrSwap(p.g,{suit:p.col,helm:p.helm});CHR.mix.push(p.glb)})}
function chrTick(dt){if(!CHR.ok)return;for(const id in NPC){const n=NPC[id],c=n.m.glb;if(!c)continue;const mv=n.path.length?1:0;c.w+=(mv-c.w)*Math.min(1,dt*6);if(c.A.walk){c.A.walk.setEffectiveWeight(c.w);c.A.walk.timeScale=clamp(n.v/1.35,.7,1.9)}if(c.A.idle)c.A.idle.setEffectiveWeight(1-c.w)}
 const cx=PL.x,cz=PL.z;for(const c of CHR.mix){const p=c.root.parent;if(!p||!p.visible)continue;const d=Math.abs(p.position.x-cx)+Math.abs(p.position.z-cz);if(d<45)c.mixer.update(dt)}}
/* agganci: carica dopo la costruzione del reparto, anima a ogni fotogramma */
{const init0=worldInit,pre0=worldPre,gear0=typeof avatarGear==='function'?avatarGear:null;
 worldInit=function(){init0();chrLoad()};
 worldPre=function(dt){pre0(dt);chrTick(dt)};
 if(gear0)avatarGear=function(){if(W3.me&&W3.me.glb){const c=W3.me.glb;if(!c.suitM){c.root.traverse(n=>{if((n.isMesh||n.isSkinnedMesh)&&!c.suitM){const ms=Array.isArray(n.material)?n.material:[n.material];const m=ms.find(q=>/suit|cloth|shirt|overall/i.test(q.name||''));if(m)c.suitM=m}})}if(c.suitM)c.suitM.color.setHex(FLD.ppe.mono?0xf4f6f8:0x2f5d8a);return}gear0()}}

/* ---------- oggetti reali (Poly Haven, CC0) al posto delle primitive: estintori, carrello, cassettiera ---------- */
function propLoad(key,cb){if(typeof ASSET==='undefined'||!ASSET[key]||!THREE.GLTFLoader)return;try{new THREE.GLTFLoader().parse(chrBytes(ASSET[key]),'',g=>{g.scene.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true}});const bb=new THREE.Box3().setFromObject(g.scene);cb(g.scene,bb)},()=>{})}catch(e){}}
function propsApply(){
 propLoad('prop_korean_fire_extinguisher_01',(src,bb)=>{const h=bb.max.y-bb.min.y,s=.58/h;(window.EXTM||[]).forEach(e=>{e.m.forEach(m=>m.visible=false);const o=src.clone();o.scale.setScalar(s);o.position.set(e.x,e.y-bb.min.y*s+.02,e.z);scene.add(o)})});
}
{const init1=worldInit;worldInit=function(){init1();propsApply()}}

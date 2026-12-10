/* ================= NON CI SI PERDE: LA SCIA A TERRA =================
   Quando c'è un obiettivo sul posto, una fila di frecce gialle corre sul pavimento da dove sei fino a lì,
   scale comprese (o montacarichi, se spingi un carrello pesante), e una colonna di luce segna il punto.
   È un aiuto di gioco, come il navigatore di un'auto: in reparto non esiste, e infatti in Esame non c'è.
   Usa lo stesso calcolo di percorso dei colleghi (route), quindi passa da porte, corridoi e scale veri. */
const NV={n:96,step:.85,mesh:null,beam:null,ring:null,pts:[],len:0,sig:'',t:0,m:null,q:null,e:null,v:null};
function navBuild(){const s=new THREE.Shape();s.moveTo(0,.2);s.lineTo(.2,-.04);s.lineTo(.2,-.2);s.lineTo(0,.04);s.lineTo(-.2,-.2);s.lineTo(-.2,-.04);s.closePath();
 const g=new THREE.ShapeGeometry(s);g.rotateX(-Math.PI/2);g.rotateY(Math.PI);            /* piatta sul pavimento, punta verso +z */
 const m=new THREE.MeshBasicMaterial({color:0xffd21a,transparent:true,opacity:.6,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,side:THREE.DoubleSide});
 NV.mesh=new THREE.InstancedMesh(g,m,NV.n);NV.mesh.frustumCulled=false;NV.mesh.renderOrder=5;NV.mesh.count=0;scene.add(NV.mesh);
 const cv=document.createElement('canvas');cv.width=4;cv.height=128;const x=cv.getContext('2d'),gr=x.createLinearGradient(0,128,0,0);gr.addColorStop(0,'rgba(255,214,40,.75)');gr.addColorStop(.35,'rgba(255,214,40,.28)');gr.addColorStop(1,'rgba(255,214,40,0)');x.fillStyle=gr;x.fillRect(0,0,4,128);
 const tx=new THREE.CanvasTexture(cv);NV.beam=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,3.2,28,1,true),new THREE.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,toneMapped:false}));NV.beam.renderOrder=6;NV.beam.visible=false;scene.add(NV.beam);
 NV.ring=new THREE.Mesh(new THREE.RingGeometry(.4,.52,40),new THREE.MeshBasicMaterial({color:0xffd21a,transparent:true,opacity:.9,depthWrite:false,toneMapped:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));NV.ring.rotation.x=-Math.PI/2;NV.ring.renderOrder=5;NV.ring.visible=false;scene.add(NV.ring);
 NV.m=new THREE.Matrix4();NV.q=new THREE.Quaternion();NV.e=new THREE.Euler(0,0,0,'YXZ');NV.v=new THREE.Vector3();NV.s=new THREE.Vector3(1,1,1)}
/* ---------- percorsi validi: griglia di calpestabilità presa dalle stesse collisioni del giocatore ----------
   Niente più linee rette «a occhio»: ogni tratto della scia è controllato contro collide(); dove la retta è
   sbarrata si cerca la strada sulla griglia (A*) e poi la si raddrizza solo dove c'è visuale libera. */
const NG={s:.25,g:[]};
function navFree(x,z,fl){const c=collide(x,z,fl);return Math.abs(c[0]-x)<.02&&Math.abs(c[1]-z)<.02}
function navClear(a,b,fl){const d=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.ceil(d/.12));for(let k=0;k<=n;k++){const x=a.x+(b.x-a.x)*k/n,z=a.z+(b.z-a.z)*k/n,c=collide(x,z,fl);if(Math.hypot(c[0]-x,c[1]-z)>.05)return false}return true}
function navGrid(fl){if(NG.g[fl])return NG.g[fl];const b=NAV[fl].b,s=NG.s,x0=b[0]+.3,z0=b[2]+.3,w=Math.floor((b[1]-b[0]-.6)/s)+1,h=Math.floor((b[3]-b[2]-.6)/s)+1,f=new Uint8Array(w*h);for(let j=0;j<h;j++)for(let i=0;i<w;i++)f[j*w+i]=navFree(x0+i*s,z0+j*s,fl)?1:0;return NG.g[fl]={x0,z0,w,h,f}}
function navCell(G,x,z,fl){const s=NG.s,ci=clamp(Math.round((x-G.x0)/s),0,G.w-1),cj=clamp(Math.round((z-G.z0)/s),0,G.h-1);let best=-1,bd=Infinity;
 /* Check the continuous connector to each candidate, not just whether its cell is free. */
 for(let dj=-6;dj<=6;dj++)for(let di=-6;di<=6;di++){const i=ci+di,j=cj+dj;if(i<0||j<0||i>=G.w||j>=G.h||!G.f[j*G.w+i])continue;const p={x:G.x0+i*s,z:G.z0+j*s},d=Math.hypot(p.x-x,p.z-z);if(d>=bd||fl!=null&&!navClear({x,z},p,fl))continue;best=j*G.w+i;bd=d}return best}
/* P0 (lead 2026-12-10): collider signature of a floor (door rects are pushed/spliced at runtime) and a per-floor cache of strict edge checks
   (navClear between neighbouring grid cells: symmetric, depends only on the floor's rects/circles). Reset whenever the signature changes. */
function navSig(fl){const n=NAV[fl]||{},R=n.r||[],C=n.c||[];let h=R.length*131+C.length;for(const q of R)h=(h*31+q[0]*7+q[1]*13+q[2]*17+q[3]*19)%1e9;for(const q of C)h=(h*31+q[0]*7+q[1]*13+q[2]*17)%1e9;return h}
const NEC={};function navEdges(fl,G){const s=navSig(fl);let e=NEC[fl];if(!e||e.s!==s||e.G!==G){e=NEC[fl]={s,G,a:new Uint8Array(G.w*G.h*9),n:0}}return e}
function navAstar(a,b,fl,strict=false){const G=navGrid(fl),EC=strict?navEdges(fl,G):null,s=NG.s,S=navCell(G,a.x,a.z,fl),T=navCell(G,b.x,b.z,fl);if(S<0||T<0)return null;const W=G.w,N=W*G.h,gs=new Float32Array(N).fill(1e9),from=new Int32Array(N).fill(-1),open=[S],inO=new Uint8Array(N),done=new Uint8Array(N),ti=T%W,tj=(T-ti)/W,hh=k=>{const i=k%W,j=(k-i)/W,dx=Math.abs(i-ti),dz=Math.abs(j-tj);return (Math.max(dx,dz)+.414*Math.min(dx,dz))};gs[S]=0;inO[S]=1;
 let guard=0;while(open.length&&guard++<60000){let bi=0,bf=1e9;for(let q=0;q<open.length;q++){const f=gs[open[q]]+hh(open[q]);if(f<bf){bf=f;bi=q}}const k=open.splice(bi,1)[0];inO[k]=0;if(k===T)break;done[k]=1;const i=k%W,j=(k-i)/W;
  for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){if(!di&&!dj)continue;const ni=i+di,nj=j+dj;if(ni<0||nj<0||ni>=W||nj>=G.h)continue;const nk=nj*W+ni;if(!G.f[nk]||done[nk])continue;if(di&&dj&&(!G.f[j*W+ni]||!G.f[nj*W+i]))continue;if(strict){const ei=k*9+(dj+1)*3+(di+1);let ev=EC.a[ei];if(!ev){ev=navClear({x:G.x0+i*s,z:G.z0+j*s},{x:G.x0+ni*s,z:G.z0+nj*s},fl)?1:2;EC.a[ei]=ev;EC.a[nk*9+(1-dj)*3+(1-di)]=ev;EC.n++}if(ev===2)continue}const c=gs[k]+(di&&dj?1.414:1);if(c<gs[nk]){gs[nk]=c;from[nk]=k;if(!inO[nk]){inO[nk]=1;open.push(nk)}}}}
 if(from[T]<0&&S!==T)return null;const P=[];for(let k=T;k>=0;k=from[k]){P.push({x:G.x0+(k%W)*s,z:G.z0+Math.floor(k/W)*s});if(k===S)break}P.reverse();
 /* raddrizza: salta i punti intermedi finché la visuale è libera */
 const pts=[{x:a.x,z:a.z},...P,{x:b.x,z:b.z}],out=[pts[0]];let i=0;while(i<pts.length-1){let j=pts.length-1;while(j>i+1&&!navClear(pts[i],pts[j],fl))j--;out.push(pts[j]);i=j}return out}
/* Same-floor route: fast search first; if a grid edge crosses a collision boundary, retry with continuous edge validation. Never render an invalid leg. */
function navLeg(a,b,fl){if(navClear(a,b,fl))return [{x:a.x,z:a.z},{x:b.x,z:b.z}];const valid=p=>p&&p.every((x,i)=>i===0||navClear(p[i-1],x,fl));let p=navAstar(a,b,fl);if(valid(p))return p;if(!p)return null;p=navAstar(a,b,fl,true);return valid(p)?p:null}
/* dove porta la scia: il punto libero da cui l'oggetto si usa, oppure il montacarichi del piano se il carrello è pesante */
function navGoal(){const h=W3.way?HSI[W3.way]:null;if(!h)return null;const q=hsPos(h);if(h.fl!==PL.fl&&typeof cartHeavy==='function'&&cartHeavy()){const l=HSI['lift:'+PL.fl];if(l){const p=hsPos(l),sp=hsSpot(l);return {x:sp.x,z:sp.z,fl:PL.fl,bx:p.x,bz:p.z,h:l}}}
 const sp=hsSpot(h);return {x:sp.x,z:sp.z,fl:h.fl,bx:q.x,bz:q.z,h}}
/* percorso completo da un punto a una meta: ogni tratto in piano è validato, le scale restano quelle di route() */
function navCompute(from,g){const Y=f=>FLY[f],R=[{x:from.x,z:from.z,fl:from.fl,y:Y(from.fl)}];let ok=true;
 const leg=(a,b,fl)=>{const L=navLeg(a,b,fl);if(!L){ok=false;R.push({x:b.x,z:b.z,fl,y:Y(fl)});return}for(const p of L.slice(1))R.push({x:p.x,z:p.z,fl,y:Y(fl)})};
 if(g.fl===from.fl){leg(from,g,g.fl);return {R,ok}}
 let W;try{W=route({x:from.x,z:from.z,fl:from.fl},g)}catch(e){W=null}if(!W||!W.length){R.push({x:g.x,z:g.z,fl:g.fl,y:Y(g.fl)});return {R,ok:false}}
 /* di route() si tengono solo le rampe (tratti che cambiano piano); in mezzo si cammina sulla griglia */
 let cur={x:from.x,z:from.z,fl:from.fl};for(let i=0;i<W.length;i++){const p=W[i];if(p.fl!==cur.fl){const prev=i?W[i-1]:cur;if(prev.fl===cur.fl&&(Math.abs(prev.x-cur.x)>.05||Math.abs(prev.z-cur.z)>.05)){const c=collide(prev.x,prev.z,cur.fl);let near={x:c[0],z:c[1]};/* Collision projection at the ramp endpoint can choose the wrong side of a stairwell. Prefer the actual approach just beyond the ramp, if reachable. */const stair=STAIRS[Math.min(cur.fl,p.fl)],dir=p.fl>cur.fl?-stair.dir:stair.dir,ep=collide(stair.sx,prev.z+dir*.55,cur.fl),entry={x:ep[0],z:ep[1]};if(Math.abs(entry.x-stair.sx)<.08&&Math.abs(entry.z-prev.z)<.8&&navLeg(cur,entry,cur.fl))near=entry;leg(cur,near,cur.fl);if(Math.hypot(near.x-prev.x,near.z-prev.z)>.05)R.push({x:prev.x,z:prev.z,fl:cur.fl,y:Y(cur.fl),st:1})/* imbocco della rampa: non è pavimento */}R.push({x:p.x,z:p.z,fl:p.fl,y:Y(p.fl),st:1});cur={x:p.x,z:p.z,fl:p.fl};const c2=collide(cur.x,cur.z,cur.fl);if(Math.hypot(c2[0]-cur.x,c2[1]-cur.z)>.05){/* in cima alla rampa: primo punto calpestabile */const nx=W[i+1];if(nx&&nx.fl===cur.fl){const landing=collide(nx.x,nx.z,nx.fl);if(Math.hypot(landing[0]-nx.x,landing[1]-nx.z)>.25||!navFree(landing[0],landing[1],nx.fl)){ok=false;break}const exit={x:landing[0],z:landing[1],fl:nx.fl};R.push({...exit,y:Y(nx.fl),st:1});cur=exit;i++}}}}
 leg(cur,g,g.fl);return {R,ok}}
/* The closest usable stance can be separated by a wall or a narrow aisle. Try other actual interaction stances before giving up. */
function navRouteValid(r){if(!r||!r.ok||!r.R||r.R.length<2)return false;for(let i=1;i<r.R.length;i++){const a=r.R[i-1],b=r.R[i];if(a.fl!==b.fl||b.st||a.st&&!navFree(a.x,a.z,a.fl))continue;if(!navClear(a,b,b.fl))return false}return true}
function navFind(from,g){let r=navCompute(from,g);if(navRouteValid(r)||!g.h)return {g,r};const sp=hsSpot(g.h,p=>{if(!navFree(p.x,p.z,p.fl))return false;const next=navCompute(from,p);if(!navRouteValid(next))return false;r=next;return true});return {g:sp?{...g,x:sp.x,z:sp.z}:g,r}}
/* P0 (lead 2026-12-10, CPU profile of the real badge press: 2.3 s of navClear/collide in navAstar under navTick): the trail replans every ~0.6 m of
   walking; when the direct route to the waypoint is invalid (target behind the locked Garderobe door, inside a booth) navFind also ran an A* per
   candidate standing spot (hsSpot) on EVERY replan. The resolved goal is cached per waypoint + collider set (rect/circle counts change when a door
   collider is added or removed): one A* per replan while it is valid; the full spot search for an unreachable goal runs at most every 1.5 s. */
function navFindCached(from,g){const n=typeof NAV!=='undefined'&&NAV[g.fl]?NAV[g.fl]:null,k=(typeof W3!=='undefined'&&W3?W3.way:'')+'|'+g.fl+'|'+g.x+'|'+g.z+'|'+(n?(typeof navSig==='function'?navSig(g.fl):n.r.length+'/'+n.c.length):'');
 const C=NV.gc,t=NV.t||0;if(C&&C.k===k){const r=navCompute(from,C.g);if(navRouteValid(r)){NV.gcHit=(NV.gcHit||0)+1;return {g:C.g,r}}if(C.bad&&t-C.t<1.5){NV.gcHit=(NV.gcHit||0)+1;return {g:C.g,r}}}
 const found=navFind(from,g);NV.gc={k,g:found.g,bad:!navRouteValid(found.r),t};NV.gcMiss=(NV.gcMiss||0)+1;return found}
function navPath(){let g=navGoal();NV.pts=[];NV.len=0;NV.goal=null;if(!g)return;const found=navFindCached({x:PL.x,z:PL.z,fl:PL.fl},g);g=found.g;const R=found.r.R;
 /* Never present the straight-line error fallback as a valid walking route. */
 if(!navRouteValid(found.r))return;
 /* punti cumulati lungo il percorso */
 const P=[];let L=0;for(let i=0;i<R.length;i++){if(i){const d=Math.hypot(R[i].x-R[i-1].x,R[i].z-R[i-1].z,R[i].y-R[i-1].y);if(d<.02)continue;L+=d}P.push({x:R[i].x,y:R[i].y,z:R[i].z,l:L})}NV.pts=P;NV.len=L;NV.goal=g}
/* verifica di tutte le mete: da una griglia di punti di partenza, ogni tratto in piano deve essere libero e la
   meta deve finire a portata dell'oggetto. Usata dal banco prova (nessun tratto sbarrato ammesso). */
/* navAudit(only): only = one floor index (the browser gate samples floor 0: the 4-floor audit exceeds the CDP 45 s cap on SwiftShader) */
function navAudit(only){const keep={x:PL.x,z:PL.z,fl:PL.fl,y:PL.y,ry:PL.ry,pt:PL.pt,st:PL.st},out={paths:0,blocked:0,far:0,ex:[]};
 try{for(let fl=0;fl<4;fl++){if(only!=null&&fl!==only)continue;const G=navGrid(fl),seen=new Uint8Array(G.w*G.h),A=fl?{x:HUBS[fl][0],z:HUBS[fl][1]}:{x:15.4,z:9.2},q=[navCell(G,A.x,A.z)],starts=[];if(q[0]>=0)seen[q[0]]=1;
   /* punti di partenza: solo dove si può stare davvero, cioè raggiungibili a piedi dall'ingresso o dalla testa della scala */
   while(q.length){const k=q.pop(),i=k%G.w,j=(k-i)/G.w;for(const [di,dj] of[[1,0],[-1,0],[0,1],[0,-1]]){const ni=i+di,nj=j+dj;if(ni<0||nj<0||ni>=G.w||nj>=G.h)continue;const nk=nj*G.w+ni;if(G.f[nk]&&!seen[nk]&&navClear({x:G.x0+i*NG.s,z:G.z0+j*NG.s},{x:G.x0+ni*NG.s,z:G.z0+nj*NG.s},fl)){seen[nk]=1;q.push(nk)}}}
   const st=fl?8:7;for(let j=1;j<G.h;j+=st)for(let i=1;i<G.w;i+=st)if(seen[j*G.w+i])starts.push({x:G.x0+i*NG.s,z:G.z0+j*NG.s,fl});out.starts=(out.starts||0)+starts.length;
   for(const h of HS){if(h.dyn||h.npc)continue;for(const st of starts){if(st.fl!==h.fl&&(out.paths%7))continue;PL.x=st.x;PL.z=st.z;PL.fl=st.fl;PL.y=FLY[st.fl];PL.st=null;const sp=hsSpot(h),q=hsPos(h),found=navFind(st,{x:sp.x,z:sp.z,fl:h.fl,h}),g=found.g,r=found.r;out.paths++;let bad=!r.ok;
     for(let i=1;i<r.R.length&&!bad;i++){const a=r.R[i-1],c=r.R[i];if(a.fl!==c.fl||c.st||a.st&&!navFree(a.x,a.z,a.fl))continue;if(!navClear(a,c,c.fl))bad=true}
     if(bad){out.blocked++;if(out.ex.length<8)out.ex.push(h.id+' ← '+st.x.toFixed(1)+','+st.z.toFixed(1)+' p'+st.fl)}
     if(Math.hypot(g.x-q.x,g.z-q.z)>2.5){out.far++;if(out.ex.length<8)out.ex.push('lontano '+h.id)}}}}}
 finally{Object.assign(PL,keep)}return out}
function navTick(dt){if(!NV.mesh)return;NV.t+=dt;const on=GM.started&&!GM.over&&VIEW==='fp'&&!PL.sg&&W3.way&&HSI[W3.way];
 if(!on){NV.mesh.count=0;NV.beam.visible=NV.ring.visible=false;NV.sig='';return}
 const sig=W3.way+'|'+Math.round(PL.x*1.6)+'|'+Math.round(PL.z*1.6)+'|'+PL.fl+'|'+(typeof cartHeavy==='function'&&cartHeavy()?1:0);if(sig!==NV.sig){NV.sig=sig;navPath()}
 const P=NV.pts,g=NV.goal;if(!g||P.length<2){NV.mesh.count=0;NV.beam.visible=NV.ring.visible=false;return}
 /* frecce che scorrono verso la meta; le prime sotto i piedi si saltano */
 /* V3: contextual trail — only the next 8 m ahead, smaller and fainter, fading out at the end of the window; none while a card is open */
 const cardOn=(()=>{const c=document.getElementById('card');return !!c&&!c.hidden})(),WIN=8;
 let n=0,seg=1;const ph=(NV.t*1.15)%NV.step;for(let l=.8+ph;!cardOn&&l<Math.min(NV.len-.25,WIN)&&n<NV.n;l+=NV.step){while(seg<P.length-1&&P[seg].l<l)seg++;const a=P[seg-1],b=P[seg],k=(l-a.l)/Math.max(1e-4,b.l-a.l),dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y,hd=Math.hypot(dx,dz);
  NV.v.set(a.x+dx*k,a.y+dy*k+.035,a.z+dz*k);NV.e.set(-Math.atan2(dy,Math.max(1e-4,hd)),Math.atan2(dx,dz),0);NV.q.setFromEuler(NV.e);const far=Math.min(1,(NV.len-l)/1.2),nr=Math.min(1,(l-.4)/1.2),sc=(.42+.2*Math.min(far,nr))*Math.min(1,(WIN-l)/2.5);NV.s.set(sc,sc,sc);NV.m.compose(NV.v,NV.q,NV.s);NV.mesh.setMatrixAt(n++,NV.m)}
 NV.mesh.count=n;NV.mesh.instanceMatrix.needsUpdate=true;
 const y=FLY[g.fl],pu=.5+.5*Math.sin(NV.t*3.2),d=Math.hypot(g.bx-PL.x,g.bz-PL.z),same=g.fl===PL.fl;
 /* contract §5: light column only far away (>15 m); subtle floor ring; nothing while a card is open */
 NV.beam.visible=!cardOn&&same&&d>15;NV.beam.position.set(g.bx,y+1.6,g.bz);NV.beam.material.opacity=.22+.12*pu;
 NV.ring.visible=!cardOn&&same&&d>1.6;NV.ring.position.set(g.x,y+.02,g.z);NV.ring.scale.setScalar(.7+.08*pu);NV.ring.material.opacity=.55-.2*pu}
{const init0=worldInit,post0=worldPost;worldInit=function(){init0();try{navBuild()}catch(e){console.error('nav',e)}};worldPost=function(dt){post0(dt);try{navTick(dt||0)}catch(e){}}}
window.NAVDBG={NV,audit:navAudit,navCompute,navClear,navFree};

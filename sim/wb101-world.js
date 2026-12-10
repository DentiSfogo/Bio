/* ================= wb101-world: Scenario Marble world as the visual shell of the WB1 dispensing room =================
   WHERE IT IS RENDERED (playable location, ground floor, world metres, y up):
   - Room: WB1 dispensing room, x -16.30..-10.75, z -1.00..3.35, ceiling 3.60 m (art-rooms.js gmpWb1Room). The WB-101
     booth and station stand inside it (back wall z -1.00); the Marble splats are its four walls, ceiling, lights and
     the material-lock door (the real epoxy floor and the real, interactive station are not splats).
   - Entrance: open bay on the south side, x -14.95..-10.75 at z 3.35, clear height 2.35 m, facing the hall aisle (z 3.85).
   - Route from the Garderobe: leave the Garderobe by its door (x 14.0..15.2, z 8.2) into the corridor (z 4.7..7.5),
     walk west along the corridor / hall aisle (z ~3.85) for ~28 m to x ~ -13, turn north and step through the bay.
   - Poses: P5 (-13.5, 3.9, ry 0, pitch -0.10) looks into the room through the bay; P6 is the operator at the station
     (wb:plate spot) inside the room. index.html?pose=P5 / ?pose=P6.
   Shown whenever the player or the camera is in the room or in front of it (x -18..-7.5, z -2.5..7.6, ground floor):
   the splat walls sit 3 cm inside the PBR walls/ceiling of art-rooms.js, which stay as backstop behind any gap in the
   reconstruction; colliders stay the real geometry (artBlock).
   No silent fallback: if the splats cannot render (asset missing, no DecompressionStream, decode error, still loading)
   the reason goes to console.warn, window.__marble={on,n,reason,visible} and the ?perf=1 overlay line
   ("Marble WB1: on · 150.0k splats · sort x ms" / "Marble WB1: OFF · <reason>"); the PBR shell alone then shows. Since the owner's
   art direction of 2026-12-10 the interior splat is OFF by default (reason "default off ...") and ?splat=1 opts in.
   Source (v2): Scenario Marble 1.1 world generated from our 360 deg WB1 panorama (isPano, wb1-marble-pano-500k.spz,
   489k Gaussians, SH0; the panorama camera sits at the room centre). Offline (scratch tool pack-world2.js, reproducible):
   yaw -7.5 deg and a per-axis scale (x 2.614, y 2.380, z 1.865 with z mirrored) that puts the reconstructed side walls,
   back/booth wall, front wall, floor and ceiling onto the WB1 room planes, inset 3 cm; covariances transformed exactly
   (L S L^T, re-decomposed by Jacobi into rotation + 3 scales); 17 bytes per splat -> gzip -> assets/wb1_splat.bin.
   (v1, from the WB1 key art, had no east/south walls and was replaced after CPU reference renders from P5 / room poses.)
   Runtime: a real Gaussian splat renderer (technique of antimatter15/splat, MIT, ported to three.js r128 ShaderMaterial):
   per splat centre + full 3D covariance (quaternion and 3 scales) + colour in a float data texture, one instanced quad per
   splat, EWA projection to a 2D ellipse in the vertex shader, exp(-r^2/2) alpha, premultiplied back-to-front blending,
   depth tested against the real station / floor (no depth write), CPU 16-bit counting sort when the camera moves or turns.
   Math checked offline against a CPU reference renderer (scratch ewacpu.js) from the P5 and room poses.
   Crop (pack-world2.js): room box only; floor layer (y < 3.5 cm); the baked booth (x -15.05..-11.95, z -0.95..1.9,
   y < 3.45; the real booth and station stand there); the south bay opening (x -14.95..-10.75, z > 3.0, y < 2.35) so the
   hall stays visible; importance order alpha x area, first 150k splats. */
const WBW={on:false,ready:false,mesh:null,n:0,N:0,err:null,ms:0,reason:'loading',warned:'',tier:'',cap:0,worker:null,busy:false,want:false,
 sortMs:0,sortMax:0,sorts:0,od:0,slowT:0,slowN:0,fastT:0,lastT:0,steps:0,box:null,fr:null,pm:null,inView:false};
/* splat budget per level; the ceiling is the gfx tier, the governor moves between levels; 'min' only after a frame > 1 s at 'low' */
/* splat count: ceiling per gfx tier; the governor halves / doubles the active count (prefix of the importance-ordered pack,
   so it degrades gracefully); floor 4000; ?splatn=N forces a count (evidence), ?splatcap=N caps it */
const WBW_TIER={low:40000,medium:80000,high:200000},WBW_FLOOR=4000,WBW_BOT=15000;
const WBW_M={on:false,n:0,reason:'loading',visible:false};window.__marble=WBW_M;
/* owner art direction 2026-12-10 (docs/ART_DIRECTION.md): interiors are 3D + PBR, Marble is for the exterior campus.
   The WB1 interior splat stays available as an explicit opt-in comparison (?splat=1); default OFF with a visible reason. */
/* off reason, read ONCE (P0 perf: no per-frame URL parsing); '' = on (?splat=1) */
const WBW_OFF=(()=>{try{if(new URLSearchParams(location.search).get('splat')==='1')return ''}catch(e){}return 'default off (interior PBR, ?splat=1 opt-in)'})();
function wbwOff(){return WBW_OFF}
function wbwFail(r){WBW.reason=r;if(WBW.warned!==r){WBW.warned=r;console.warn('Marble WB1 OFF: '+r)}}
/* ---- self-contained cores (run in the Worker, or on the main thread as fallback; no outer references) ---- */
async function wbwUnpack(b64){const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
 const buf=new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 let nl=0;while(buf[nl]!==10)nl++;const hd=JSON.parse(new TextDecoder().decode(buf.subarray(0,nl))),N=hd.n,dv=new DataView(buf.buffer,nl+1);
 /* per splat: centre, 3D covariance R S S^T R^T (full rotation and scale), colour; data texture of 3 RGBA32F texels per splat:
    t0 = centre.xyz, alpha; t1 = c11 c12 c13 c22; t2 = c23 c33, rgb packed as r*65536+g*256+b (exact in float32), 0.
    The pack is ordered by importance (alpha x area), so the first n splats are the best n for a tier. */
 const RW=1024,TW=RW*3,TH=Math.ceil(N/RW),D=new Float32Array(TW*TH*4),P=new Float32Array(N*3),R=new Float32Array(N);
 for(let i=0;i<N;i++){const b=i*17,o=((Math.floor(i/RW))*TW+(i%RW)*3)*4;
  for(let k=0;k<3;k++){const v=hd.lo[k]+dv.getUint16(b+2*k,true)/65535*(hd.hi[k]-hd.lo[k]);P[3*i+k]=v;D[o+k]=v}
  D[o+3]=dv.getUint8(b+9)/255;
  const s0=Math.exp(dv.getUint8(b+10)/16-10),s1=Math.exp(dv.getUint8(b+11)/16-10),s2=Math.exp(dv.getUint8(b+12)/16-10),s=[s0,s1,s2];R[i]=Math.max(s0,s1,s2);
  let x=dv.getInt8(b+13)/127,y=dv.getInt8(b+14)/127,z=dv.getInt8(b+15)/127,w=dv.getInt8(b+16)/127;const l=Math.hypot(x,y,z,w)||1;x/=l;y/=l;z/=l;w/=l;
  /* rotation matrix columns = local axes in world space (convention checked: wall and ceiling splats are flat along the normal) */
  const ax=[[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y)],[2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)],[2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)]];
  let c11=0,c12=0,c13=0,c22=0,c23=0,c33=0;for(let k=0;k<3;k++){const a=ax[k],q=s[k]*s[k];c11+=q*a[0]*a[0];c12+=q*a[0]*a[1];c13+=q*a[0]*a[2];c22+=q*a[1]*a[1];c23+=q*a[1]*a[2];c33+=q*a[2]*a[2]}
  D[o+4]=c11;D[o+5]=c12;D[o+6]=c13;D[o+7]=c22;D[o+8]=c23;D[o+9]=c33;D[o+10]=dv.getUint8(b+6)*65536+dv.getUint8(b+7)*256+dv.getUint8(b+8);D[o+11]=0}
 return {D,P,R,N,TW,TH,bmin:hd.lo,bmax:hd.hi}}
/* back-to-front order of the first n splats: 16-bit counting sort on view depth (antimatter15/splat); overdraw estimate =
   sum of the splats' screen areas (2.5 sigma of the largest axis) over the screen area */
function wbwSortCore(P,R,n,e,f,area,hgt){const t0=performance.now(),C=wbwSortCore._c||(wbwSortCore._c={zs:new Float32Array(0),keys:new Uint16Array(0),cnt:new Uint32Array(65536)});
 if(C.zs.length<n){C.zs=new Float32Array(n);C.keys=new Uint16Array(n)}const zs=C.zs,keys=C.keys,cnt=C.cnt,ord=new Float32Array(n);cnt.fill(0);
 let lo=1e9,hi=-1e9,ov=0,mr=0;for(let i=0;i<n;i++){const z=e[2]*P[3*i]+e[6]*P[3*i+1]+e[10]*P[3*i+2]+e[14];zs[i]=z;if(z<lo)lo=z;if(z>hi)hi=z;
  if(z<-.3){const r=2.5*f*R[i]/-z;if(r>mr)mr=r;if((i&7)===0){const rc=Math.min(r,hgt/8);ov+=8*3.1416*rc*rc}}}
 const k=65535/Math.max(1e-6,hi-lo);for(let i=0;i<n;i++){const q=((zs[i]-lo)*k)|0;keys[i]=q;cnt[q]++}
 for(let i=1;i<65536;i++)cnt[i]+=cnt[i-1];for(let i=n-1;i>=0;i--)ord[--cnt[keys[i]]]=i;
 return {ord,ms:performance.now()-t0,od:ov/area,maxR:mr}}
/* Worker: unpack + sort off the frame; created from a Blob URL; if that fails (policy, file:// quirks) the same cores run on
   the main thread (unpack once at load, sort <= ~2 ms for 93k) and the reason is shown in __marble.worker */
function wbwWorker(){try{const src=wbwUnpack.toString()+'\n'+wbwSortCore.toString()+'\nlet P=null,R=null;\n'+
  'onmessage=async function(ev){const msg=ev.data;try{\n'+
  'if(msg.t==="load"){const pack=await wbwUnpack(msg.b64);P=pack.P;R=pack.R;postMessage({t:"data",D:pack.D,N:pack.N,TW:pack.TW,TH:pack.TH,bmin:pack.bmin,bmax:pack.bmax},[pack.D.buffer])}\n'+
  'else if(msg.t==="sort"){const res=wbwSortCore(P,R,msg.n,msg.vm,msg.f,msg.area,msg.h);postMessage({t:"order",ord:res.ord,ms:res.ms,od:res.od,maxR:res.maxR,n:msg.n},[res.ord.buffer])}\n'+
  '}catch(err){postMessage({t:"err",msg:String(err&&err.message||err)})}};';
  const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));const w=new Worker(url);WBW.workerInfo='worker';return w}catch(e){WBW.workerInfo='main thread ('+String(e&&e.message||e).slice(0,80)+')';return null}}
function wbwTierN(){const t=typeof PERF!=='undefined'&&PERF.tier?PERF.tier:'high';return WBW_TIER[t]||WBW_TIER.high}
function wbwQN(k){try{const v=+new URLSearchParams(location.search).get(k);return v>0?Math.floor(v):0}catch(e){return 0}}
/* set the active count; going down compacts the current sorted order in place (a subsequence of a back-to-front order is
   still back to front: no new sort, no blank frame); going up asks for a new sort and keeps drawing until it arrives */
function wbwSetCount(n,why){const top=Math.min(WBW.N,WBW.forceN||WBW.capN||1e9,WBW.forceN?1e9:WBW.tierN);n=Math.max(Math.min(WBW_FLOOR,top),Math.min(Math.floor(n),top));
 if(n===WBW.cap)return;const down=n<WBW.cap;WBW.cap=n;if(why){WBW.steps++;console.warn('Marble WB1: '+why+' -> '+n+' splats')}
 if(down&&WBW.n>0){const a=WBW.sattr.array;let k=0;for(let i=0;i<WBW.n;i++){const v=a[i];if(v<n)a[k++]=v}WBW.n=k;WBW.mesh.geometry.instanceCount=k;WBW.sattr.needsUpdate=true}
 else WBW.want=true}
async function wbwLoad(){if(typeof ASSET==='undefined'||!ASSET.wb1_splat){wbwFail('asset wb1_splat missing in this build');return}
 if(typeof DecompressionStream==='undefined'){wbwFail('browser has no DecompressionStream (gzip)');return}const t0=performance.now();
 const b64=ASSET.wb1_splat.slice(ASSET.wb1_splat.indexOf(',')+1);
 let d;const w=wbwWorker();
 if(w){WBW.worker=w;d=await new Promise((res,rej)=>{w.onmessage=ev=>{const m=ev.data;if(m.t==='data')res(m);else if(m.t==='err')rej(new Error(m.msg))};w.onerror=ev=>rej(new Error('worker: '+(ev.message||'error')));w.postMessage({t:'load',b64})})
   .catch(e=>{WBW.workerInfo='main thread (worker failed: '+String(e.message).slice(0,80)+')';WBW.worker=null;try{w.terminate()}catch(x){}return null})}
 if(!d){const u=await wbwUnpack(b64);WBW.P=u.P;WBW.R=u.R;d=u}
 else w.onmessage=ev=>wbwOnOrder(ev.data);
 wbwBuild(d);WBW.ms=Math.round(performance.now()-t0)}
function wbwBuild(d){const N=d.N,TW=d.TW,TH=d.TH;WBW.N=N;
 const tex=new THREE.DataTexture(d.D,TW,TH,THREE.RGBAFormat,THREE.FloatType);tex.minFilter=tex.magFilter=THREE.NearestFilter;tex.generateMipmaps=false;tex.flipY=false;tex.needsUpdate=true;
 const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);
 const sa=new THREE.InstancedBufferAttribute(new Float32Array(N),1);sa.setUsage(THREE.DynamicDrawUsage);g.setAttribute('sidx',sa);g.instanceCount=0;
 /* Gaussian splat shader after antimatter15/splat (MIT): EWA projection of the 3D covariance with the Jacobian of the perspective
    projection (three.js view space, camera looks down -z), 0.3 px low-pass, eigen axes of the 2D covariance give the quad,
    exp(-r^2/2) alpha out to 2.5 sigma, premultiplied, blended back to front (CPU depth sort), depth tested, no depth write */
 const m=new THREE.ShaderMaterial({uniforms:{uData:{value:tex},uTex:{value:new THREE.Vector2(TW,TH)},uView:{value:new THREE.Vector2(960,540)},uQ:{value:2.5},uMaxR:{value:27}},
  transparent:true,depthWrite:false,depthTest:true,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneMinusSrcAlphaFactor,
  vertexShader:['uniform sampler2D uData;uniform vec2 uTex;uniform vec2 uView;uniform float uQ;uniform float uMaxR;attribute float sidx;varying vec4 vC;varying vec2 vP;',
   'vec4 px(float k,float r,float c){return texture2D(uData,vec2((c*3.0+k+0.5)/uTex.x,(r+0.5)/uTex.y));}',
   'void main(){',
   'float row=floor(sidx/1024.0);float col=sidx-row*1024.0;',
   'vec4 t0=px(0.0,row,col);vec4 t1=px(1.0,row,col);vec4 t2=px(2.0,row,col);',
   'vec4 cv=modelViewMatrix*vec4(t0.xyz,1.0);vec4 cl=projectionMatrix*cv;',
   'if(cv.z>-0.3||abs(cl.x)>1.3*cl.w||abs(cl.y)>1.3*cl.w){gl_Position=vec4(0.0,0.0,2.0,1.0);return;}',
   'float fx=projectionMatrix[0][0]*uView.x*0.5;float fy=projectionMatrix[1][1]*uView.y*0.5;float z=cv.z;',
   'vec3 j0=vec3(-fx/z,0.0,fx*cv.x/(z*z));vec3 j1=vec3(0.0,-fy/z,fy*cv.y/(z*z));',
   'vec3 w0=modelViewMatrix[0].xyz;vec3 w1=modelViewMatrix[1].xyz;vec3 w2=modelViewMatrix[2].xyz;',
   'vec3 u0=vec3(dot(j0,w0),dot(j0,w1),dot(j0,w2));vec3 u1=vec3(dot(j1,w0),dot(j1,w1),dot(j1,w2));',
   'mat3 V=mat3(t1.x,t1.y,t1.z,t1.y,t1.w,t2.x,t1.z,t2.x,t2.y);',
   'float qa=dot(u0,V*u0)+0.3;float qb=dot(u0,V*u1);float qc=dot(u1,V*u1)+0.3;',
   'float mid=0.5*(qa+qc);float rad=length(vec2(0.5*(qa-qc),qb));float l1=mid+rad;float l2=mid-rad;',
   'if(l2<=0.0){gl_Position=vec4(0.0,0.0,2.0,1.0);return;}',
   'vec2 d=abs(qb)>1e-7?normalize(vec2(qb,l1-qa)):(qa>=qc?vec2(1.0,0.0):vec2(0.0,1.0));',
   'vec2 e1=d*min(sqrt(l1),uMaxR);vec2 e2=vec2(-d.y,d.x)*min(sqrt(l2),uMaxR);',
   'vec2 off=(position.x*e1+position.y*e2)*uQ;',
   'gl_Position=vec4(cl.xy/cl.w+off*2.0/uView,cl.z/cl.w,1.0);',
   'float pk=t2.z;float cr=floor(pk/65536.0);float cg=floor((pk-cr*65536.0)/256.0);float cbl=pk-cr*65536.0-cg*256.0;',
   'vC=vec4(vec3(cr,cg,cbl)/255.0,t0.w);vP=position.xy*uQ;}'].join('\n'),
  /* the splat colours are display-referred (photographic): written as they are, no tone mapping */
  fragmentShader:['uniform float uQ;varying vec4 vC;varying vec2 vP;',
   'void main(){float r2=dot(vP,vP);','if(r2>uQ*uQ)discard;','float g=exp(-0.5*r2)*vC.w;','if(g<0.004)discard;','gl_FragColor=vec4(vC.rgb*g,g);}'].join('\n')});
 m.name='wb1-marble-splat';const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;mesh.visible=false;mesh.name='wb1-marble';
 mesh.renderOrder=-1;mesh.onBeforeRender=function(r){const v=r.getDrawingBufferSize(WBW.v2||(WBW.v2=new THREE.Vector2()));m.uniforms.uView.value.copy(v);m.uniforms.uMaxR.value=v.y/8/m.uniforms.uQ.value};
 scene.add(mesh);WBW.mesh=mesh;WBW.sattr=sa;WBW.box=new THREE.Box3(new THREE.Vector3(d.bmin[0],d.bmin[1],d.bmin[2]),new THREE.Vector3(d.bmax[0],d.bmax[1],d.bmax[2]));
 WBW.fr=new THREE.Frustum();WBW.pm=new THREE.Matrix4();WBW.forceN=wbwQN('splatn');WBW.capN=wbwQN('splatcap');WBW.tierN=wbwTierN();WBW.cap=0;
 /* start: forced count, else the tier count; automated browsers (CPU raster) start at 15k */
 wbwSetCount(WBW.forceN||(navigator.webdriver?WBW_BOT:WBW.tierN));WBW.ready=true;WBW.reason=''}
/* a sorted order arrives (worker or main): draw exactly the sorted, tier-capped splats */
function wbwOnOrder(m){if(m.t==='err'){WBW.err=m.msg;wbwFail('sort error: '+m.msg);WBW.busy=false;return}if(m.t!=='order')return;WBW.busy=false;
 if(m.n!==WBW.cap){WBW.want=true;return}WBW.maxR=Math.round(m.maxR);WBW.sattr.array.set(m.ord);WBW.sattr.needsUpdate=true;WBW.mesh.geometry.instanceCount=m.n;WBW.n=m.n;
 WBW.sortMs=Math.round(m.ms*10)/10;WBW.sortMax=Math.max(WBW.sortMax,WBW.sortMs);WBW.sorts++;WBW.od=Math.round(m.od*10)/10}
/* sort request on a meaningful camera change (>= 0.1 m or >= 2 deg) or a tier change; one in flight at a time */
function wbwMaybeSort(){const c=cam,p=c.position;c.updateMatrixWorld();const e=c.matrixWorld.elements,L=WBW.last||(WBW.last=[1e9,0,0,0,0,0]);
 const fx=-e[8],fy=-e[9],fz=-e[10];if(!WBW.want&&Math.hypot(p.x-L[0],p.y-L[1],p.z-L[2])<.1&&fx*L[3]+fy*L[4]+fz*L[5]>.99939)return;if(WBW.busy)return;
 L[0]=p.x;L[1]=p.y;L[2]=p.z;L[3]=fx;L[4]=fy;L[5]=fz;WBW.want=false;
 const v=c.matrixWorldInverse.elements,sz=R3D.getDrawingBufferSize(WBW.v3||(WBW.v3=new THREE.Vector2())),f=c.projectionMatrix.elements[5]*sz.y/2,area=sz.x*sz.y,ev=WBW.ev||(WBW.ev=new Float64Array(16));for(let k=0;k<16;k++)ev[k]=v[k];const h=sz.y;
 WBW.busy=true;if(WBW.worker)WBW.worker.postMessage({t:'sort',n:WBW.cap,vm:ev,f,area,h});else wbwOnOrder(Object.assign({t:'order',n:WBW.cap},wbwSortCore(WBW.P,WBW.R,WBW.cap,ev,f,area,h)))}
/* frame-time governor while the splats are drawn (not with ?splatn): 3 frames over 250 ms in a row halve the count, one frame
   over 1 s quarters it; 2 s of frames under 20 ms double it again up to the tier count */
function wbwGovern(){const now=performance.now(),dt=WBW.lastT?now-WBW.lastT:0;WBW.lastT=now;if(dt<=0||dt>60000)return;
 WBW.lastDt=Math.round(dt);if(dt>(WBW.maxDt||0))WBW.maxDt=Math.round(dt);if(WBW.forceN)return;
 if(dt>1000){WBW.slowN=0;WBW.fastT=0;wbwSetCount(WBW.cap/4,'frame '+Math.round(dt)+' ms');return}
 if(dt>250){WBW.fastT=0;if(++WBW.slowN>=3){WBW.slowN=0;wbwSetCount(WBW.cap/2,'3 frames over 250 ms')}return}
 WBW.slowN=0;if(dt<20){WBW.fastT+=dt;if(WBW.fastT>2000&&WBW.n===WBW.cap){WBW.fastT=0;wbwSetCount(WBW.cap*2,'frames within budget for 2 s')}}else WBW.fastT=0}
/* on whenever the player or the camera is in / in front of WB1 on the ground floor and the room box is in the view frustum;
   the PBR shell is hidden meanwhile; nothing is sorted or drawn otherwise */
function wbwIn(p){return p.x>-18&&p.x<-7.5&&p.z>-2.5&&p.z<7.6}
/* off (default): fully inert, the status object is written once and nothing runs per frame */
function wbwTick(){if(WBW_OFF){if(!WBW.inert){WBW.inert=true;WBW.reason=WBW_OFF;const M=WBW_M;M.on=false;M.n=0;M.total=0;M.reason=WBW_OFF;M.visible=false;M.shell=false;M.renderer='gaussian-ewa'}return}
 if(typeof cam==='undefined'||!cam)return;const w=typeof GMP!=='undefined'&&GMP.wb1,p=cam.position;
 const near=(p.y<4.2&&wbwIn(p))||(typeof PL!=='undefined'&&!(PL.fl>0)&&wbwIn(PL));const off=wbwOff();
 if(off)WBW.reason=off;const on=near&&WBW.ready&&!off;
 if(near&&!on&&!off&&WBW.reason)wbwFail(WBW.reason);
 let vis=false;if(on){cam.updateMatrixWorld();WBW.pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);WBW.fr.setFromProjectionMatrix(WBW.pm);vis=WBW.fr.intersectsBox(WBW.box)}
 WBW.inView=vis;if(vis&&WBW.mesh.visible)wbwGovern();else WBW.lastT=0;if(vis)wbwMaybeSort();
 const M=WBW_M;M.on=WBW.ready&&!off;M.n=WBW.n;M.total=WBW.N;M.reason=off||WBW.reason||'';M.visible=on&&vis&&WBW.n>0;M.shell=on;M.renderer='gaussian-ewa';
 M.cap=WBW.cap;M.tierN=WBW.tierN||0;M.forceN=WBW.forceN||0;M.capN=WBW.capN||0;M.steps=WBW.steps;M.frameMs=WBW.lastDt||0;M.maxFrameMs=WBW.maxDt||0;
 M.sortMs=WBW.sortMs;M.sortMaxMs=WBW.sortMax;M.sorts=WBW.sorts;M.overdraw=WBW.od;M.maxQuadPx=WBW.maxR||0;M.loadMs=WBW.ms;M.worker=WBW.workerInfo||'';
 if(WBW.mesh)WBW.mesh.visible=on&&vis&&WBW.n>0;
 if(on===WBW.on)return;WBW.on=on;if(w&&w.GW)w.GW.visible=true}
/* ?perf=1: one status line above the perf overlay of wb101-game.js (Marble, post stack, culling) */
function wbwPerfLine(){let q=null;try{q=new URLSearchParams(location.search).get('perf')}catch(e){}if(q!=='1')return;
 const el=document.createElement('div');el.id='wbw-perf';el.style.cssText='position:fixed;left:8px;bottom:58px;z-index:99;font:600 11px/15px ui-monospace,Menlo,monospace;color:#d7f5e0;background:rgba(8,12,16,.72);padding:4px 8px;border-radius:5px;pointer-events:none;white-space:pre';document.body.appendChild(el);
 let t=0;const up=now=>{requestAnimationFrame(up);if(now-t<500)return;t=now;const m=window.__marble||{},o=m.on?'on · '+(m.n/1000).toFixed(1)+'k/'+(m.total/1000).toFixed(1)+'k splats'+(m.forceN?' (splatn)':'')+' · frame '+m.frameMs+' ms (max '+m.maxFrameMs+')'+' · quad max '+m.maxQuadPx+' px'+(m.visible?' · drawn':' · not in view')+' · sort '+m.sortMs+' ms (max '+m.sortMaxMs+') · overdraw '+m.overdraw+'x · '+m.worker:'OFF · '+(m.reason||'?');
  const P=window.POSTDBG,C=window.CULLDBG;el.textContent='Marble WB1: '+o+'\npost: '+(P&&P.on?'bloom+FXAA':'off'+(P&&P.err?' ('+P.err+')':''))+' · cull: '+(C&&C.on?'portal '+C.portal+' · detail '+C.detail+' / '+C.tested:'off')};requestAnimationFrame(up)}
{const wi=worldInit;worldInit=function(){wi();if(wbwOff()){WBW.reason=wbwOff();return}if(WBW.mesh||WBW.loading)return;WBW.loading=true;
  wbwLoad().catch(e=>{WBW.err=String(e&&e.message||e).slice(0,200);wbwFail('decode error: '+WBW.err)})}}
{const wp=worldPre;worldPre=function(dt){wp(dt);try{wbwTick()}catch(e){if(!WBW.err){WBW.err=String(e).slice(0,200);wbwFail('tick error: '+WBW.err)}}}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wbwPerfLine);else wbwPerfLine();
window.WBWDBG=WBW;

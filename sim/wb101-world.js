/* ================= wb101-world: Scenario Marble world as the visual shell of the WB1 dispensing room =================
   WHERE IT IS RENDERED (playable location, ground floor, world metres, y up):
   - Room: WB1 dispensing room, x -16.30..-10.75, z -1.00..3.35, ceiling 3.60 m (art-rooms.js gmpWb1Room). The WB-101
     booth and station stand inside it (back wall z -1.00); the Marble splats are its walls, ceiling, lights, ΔP gauge and
     the material-lock door on the back wall (the real epoxy floor and the real, interactive station are not splats).
   - Entrance: open bay on the south side, x -14.95..-10.75 at z 3.35, clear height 2.35 m, facing the hall aisle (z 3.85).
   - Route from the Garderobe: leave the Garderobe by its door (x 14.0..15.2, z 8.2) into the corridor (z 4.7..7.5),
     walk west along the corridor / hall aisle (z ~3.85) for ~28 m to x ~ -13, turn north and step through the bay.
   - Poses: P5 (-13.5, 3.9, ry 0, pitch -0.10) looks into the room through the bay; P6 is the operator at the station
     (wb:plate spot) inside the room. index.html?pose=P5 / ?pose=P6.
   Shown whenever the player or the camera is in the room or in front of it (x -18..-7.5, z -2.5..7.6, ground floor):
   then the PBR walls/ceiling of art-rooms.js (GMP.wb1.GW) are hidden; colliders stay the real geometry (artBlock).
   No silent fallback: if the splats cannot render (asset missing, no DecompressionStream, decode error, still loading)
   the reason goes to console.warn, window.__marble={on,n,reason,visible} and the ?perf=1 overlay line
   ("Marble WB1: on · 99.9k splats" / "Marble WB1: OFF · <reason>"); the PBR shell then shows. ?splat=0 is only the
   explicit A/B comparison switch (reason "?splat=0"). All render tiers draw it.
   Source: Scenario Marble 1.1 world generated from the WB1 key art (wb1-marble-500k.spz, 454k Gaussians, SH0).
   Offline (scratch tool pack-world.js, reproducible): yaw -17.5 deg, uniform scale 1.144 so the splat room's side walls
   meet the WB1 room walls; cropped to the room, without the floor layer, the baked booth and the drum;
   99.9k splats, 17 bytes each, gzip -> assets/wb1_splat.bin.
   Runtime: one instanced draw of oriented discs (the two largest Gaussian axes, about 1.7 sigma), alpha-tested and
   depth-writing, so no per-frame sort. */
const WBW={on:false,ready:false,mesh:null,n:0,err:null,ms:0,reason:'loading',warned:''};
window.__marble={on:false,n:0,reason:'loading',visible:false};
function wbwOff(){try{if(new URLSearchParams(location.search).get('splat')==='0')return '?splat=0'}catch(e){}return ''}
function wbwFail(r){WBW.reason=r;if(WBW.warned!==r){WBW.warned=r;console.warn('Marble WB1 OFF: '+r)}}
async function wbwLoad(){if(typeof ASSET==='undefined'||!ASSET.wb1_splat){wbwFail('asset wb1_splat missing in this build');return}
 if(typeof DecompressionStream==='undefined'){wbwFail('browser has no DecompressionStream (gzip)');return}const t0=performance.now();
 const b64=ASSET.wb1_splat.slice(ASSET.wb1_splat.indexOf(',')+1),bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
 const buf=new Uint8Array(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 let nl=0;while(buf[nl]!==10)nl++;const hd=JSON.parse(new TextDecoder().decode(buf.subarray(0,nl))),N=hd.n,dv=new DataView(buf.buffer,nl+1);
 const C=new Float32Array(N*3),A1=new Float32Array(N*3),A2=new Float32Array(N*3),K=new Uint8Array(N*4);
 for(let i=0;i<N;i++){const b=i*17;for(let k=0;k<3;k++)C[3*i+k]=hd.lo[k]+dv.getUint16(b+2*k,true)/65535*(hd.hi[k]-hd.lo[k]);
  for(let k=0;k<4;k++)K[4*i+k]=dv.getUint8(b+6+k);
  const s=[0,1,2].map(k=>Math.exp(dv.getUint8(b+10+k)/16-10));let x=dv.getInt8(b+13)/127,y=dv.getInt8(b+14)/127,z=dv.getInt8(b+15)/127,w=dv.getInt8(b+16)/127;const l=Math.hypot(x,y,z,w)||1;x/=l;y/=l;z/=l;w/=l;
  /* rotation matrix columns = local axes in world space */
  const ax=[[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y)],[2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)],[2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)]];
  const o=[0,1,2].sort((p,q)=>s[q]-s[p]),k1=o[0],k2=o[1],m1=Math.min(s[k1],.25)*2,m2=Math.min(s[k2],.25)*2;
  for(let k=0;k<3;k++){A1[3*i+k]=ax[k1][k]*m1;A2[3*i+k]=ax[k2][k]*m2}}
 const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);
 g.setAttribute('ctr',new THREE.InstancedBufferAttribute(C,3));g.setAttribute('ax1',new THREE.InstancedBufferAttribute(A1,3));g.setAttribute('ax2',new THREE.InstancedBufferAttribute(A2,3));g.setAttribute('rgba',new THREE.InstancedBufferAttribute(K,4,true));g.instanceCount=N;
 const m=new THREE.ShaderMaterial({side:THREE.DoubleSide,depthWrite:true,depthTest:true,transparent:false,
  vertexShader:['attribute vec3 ctr;attribute vec3 ax1;attribute vec3 ax2;attribute vec4 rgba;varying vec4 vC;varying vec2 vP;',
   'void main(){vC=rgba;vP=position.xy;vec3 p=ctr+position.x*ax1+position.y*ax2;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}'].join('\n'),
  /* the splat colours are already display-referred (photographic): written as they are, no tone mapping */
  fragmentShader:['varying vec4 vC;varying vec2 vP;','void main(){float g=exp(-2.*dot(vP,vP))*vC.w;','if(g<.22)discard;','gl_FragColor=vec4(vC.rgb,1.);}'].join('\n')});
 m.name='wb1-marble-splat';const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;mesh.visible=false;mesh.name='wb1-marble';mesh.renderOrder=-1;
 scene.add(mesh);WBW.mesh=mesh;WBW.n=N;WBW.ready=true;WBW.reason='';WBW.ms=Math.round(performance.now()-t0)}
/* on whenever the player or the camera is in / in front of WB1 on the ground floor; PBR shell hidden meanwhile */
function wbwIn(p){return p.x>-18&&p.x<-7.5&&p.z>-2.5&&p.z<7.6}
function wbwTick(){if(typeof cam==='undefined'||!cam)return;const w=typeof GMP!=='undefined'&&GMP.wb1,p=cam.position;
 const near=(p.y<4.2&&wbwIn(p))||(typeof PL!=='undefined'&&!(PL.fl>0)&&wbwIn(PL));const off=wbwOff();
 if(off)WBW.reason=off;const on=near&&WBW.ready&&!off;
 if(near&&!on&&!off&&WBW.reason)wbwFail(WBW.reason);
 window.__marble={on:WBW.ready&&!off,n:WBW.n,reason:off||WBW.reason||'',visible:on};
 if(on===WBW.on)return;WBW.on=on;if(WBW.mesh)WBW.mesh.visible=on;if(w&&w.GW)w.GW.visible=!on}
/* ?perf=1: one status line above the perf overlay of wb101-game.js (Marble, post stack, culling) */
function wbwPerfLine(){let q=null;try{q=new URLSearchParams(location.search).get('perf')}catch(e){}if(q!=='1')return;
 const el=document.createElement('div');el.id='wbw-perf';el.style.cssText='position:fixed;left:8px;bottom:58px;z-index:99;font:600 11px/15px ui-monospace,Menlo,monospace;color:#d7f5e0;background:rgba(8,12,16,.72);padding:4px 8px;border-radius:5px;pointer-events:none;white-space:pre';document.body.appendChild(el);
 let t=0;const up=now=>{requestAnimationFrame(up);if(now-t<500)return;t=now;const m=window.__marble||{},o=m.on?'on · '+(m.n/1000).toFixed(1)+'k splats'+(m.visible?' · drawn':' · not in view'):'OFF · '+(m.reason||'?');
  const P=window.POSTDBG,C=window.CULLDBG;el.textContent='Marble WB1: '+o+'\npost: '+(P&&P.on?'bloom+FXAA':'off'+(P&&P.err?' ('+P.err+')':''))+' · cull: '+(C&&C.on?'portal '+C.portal+' · detail '+C.detail+' / '+C.tested:'off')};requestAnimationFrame(up)}
{const wi=worldInit;worldInit=function(){wi();if(wbwOff()){WBW.reason=wbwOff();return}if(WBW.mesh||WBW.loading)return;WBW.loading=true;
  wbwLoad().catch(e=>{WBW.err=String(e&&e.message||e).slice(0,200);wbwFail('decode error: '+WBW.err)})}}
{const wp=worldPre;worldPre=function(dt){wp(dt);try{wbwTick()}catch(e){if(!WBW.err){WBW.err=String(e).slice(0,200);wbwFail('tick error: '+WBW.err)}}}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wbwPerfLine);else wbwPerfLine();
window.WBWDBG=WBW;

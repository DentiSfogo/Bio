#!/usr/bin/env node
/* Reactor variants from the recovered paid asset assets/props/reactor.glb (26 named parts, pivots at the mechanical axes).
   Plain Node, deterministic, no Blender and no paid generation:   node tools/pipeline/reactor/build-variants.js [hy1|gl ...]
     assets/machinery/reactor-hy1.glb  HY1  stainless pressure (hydrogenation) reactor, shell R 0.62 m, cylinder 1.10 m
     assets/machinery/reactor-gl.glb   R1-R3 glass-lined reactor, shell R 0.85 m, cylinder 1.40 m (one vessel, three tag plates)
   The sizes are the simulator's own (sim/engine.js reac(): R, H). The 26 part names and their pivots are kept, so
   sim/art-reactor.js (rxFind / rxBind) drives a variant exactly like the base asset. Added:
   - detail: stud bolts on every flange, weld / closure beads, cladding bands and lap strip, leg base plates with anchor bolts,
     lifting lugs, cable gland; HY1: bolted body flange, safety valve, hydrogen inlet; glass-lined: clamped head flange, painted
     head and bottom, glass-lined agitator, baffle and inner lining;
   - anchor_* nodes (no mesh): where a pipe connects, +Y of the node points out of the nozzle;
   - support_lug_1..4: side brackets for a vessel that hangs in a platform opening (alternative to leg_1..4);
   - tagplate_<TAG>: the name plate text as a small texture (synthetic: tag, nominal volume, "SIMULIERT"); the glass-lined file
     carries R1, R2 and R3: show the one of the instance and hide the other two (R1 lies on top if nothing is hidden);
   - extras.clip = 1 on the parts a section plane cuts (shell, heads, jacket, lining); internals carry extras.internal = 1. */
'use strict';
const path=require('path'),fs=require('fs'),G=require('./glb');
const ROOT=path.join(__dirname,'..','..','..'),SRC=path.join(ROOT,'assets/props/reactor.glb'),OUT=path.join(ROOT,'assets/machinery');
const B={ZB:.68,CYL:1.10,ZT:1.78,RS:.756,RJ:.795,DISH:.30};   /* the base asset: shell base and top (m), shell and jacket radius, dish height at the axis */
const VAR={hy1:{file:'reactor-hy1.glb',R:.62,H:1.10,zb:.68,sp:.82,gl:false,tags:[['HY1','1000 L']]},
           gl:{file:'reactor-gl.glb',R:.85,H:1.40,zb:.80,sp:1,gl:true,tags:[['R1','2500 L'],['R2','2500 L'],['R3','2500 L']]}};
const lin=h=>[(h>>16&255),(h>>8&255),(h&255)].map(c=>{c/=255;return +(c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)).toFixed(5)}).concat(1);
const FONT={H:'10001100011000111111100011000110001',Y:'10001100010101000100001000010000100',R:'11110100011000111110101001001010001',S:'01111100001000001110000010000111110',I:'01110001000010000100001000010001110',
 M:'10001110111010110101100011000110001',U:'10001100011000110001100011000101110',L:'10000100001000010000100001000011111',E:'11111100001000011110100001000011111',T:'11111001000010000100001000010000100',
 0:'01110100011001110101110011000101110',1:'00100011000010000100001000010001110',2:'01110100010000100010001000100011111',3:'11110000010000101110000010000111110',5:'11111100001111000001000011000101110',P:'11110100011000111110100001000010000','-':'00000000000000011111000000000000000',' ':'0'.repeat(35)};
function tagImage(lines){const W=256,H=128,px=new Uint8Array(W*H*3),put=(x,y,v)=>{if(x>=0&&y>=0&&x<W&&y<H){const i=(y*W+x)*3;px[i]=px[i+1]=px[i+2]=v}};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const v=196+((x*7+y*3)%5)-((y%4)===0?6:0);put(x,y,v)}                       /* brushed plate, deterministic */
 for(let x=6;x<W-6;x++)for(const y of[6,7,H-8,H-7])put(x,y,40);for(let y=6;y<H-6;y++)for(const x of[6,7,W-8,W-7])put(x,y,40);
 for(const [cx,cy] of[[16,16],[W-17,16],[16,H-17],[W-17,H-17]])for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++)if(a*a+b*b<=9)put(cx+a,cy+b,70);   /* rivets */
 for(const [text,sc,y0] of lines){const w=text.length*6*sc-sc,x0=Math.round((W-w)/2);[...text].forEach((ch,k)=>{const g=FONT[ch]||FONT[' '];for(let r=0;r<7;r++)for(let c=0;c<5;c++)if(g[r*5+c]==='1')for(let a=0;a<sc;a++)for(let b=0;b<sc;b++)put(x0+k*6*sc+c*sc+a,y0+r*sc+b,28)})}
 return G.png(W,H,px,3)}
function build(key){const v=VAR[key],M=G.readGLB(SRC),N={};for(const n of M.nodes)N[n.name]=n;
 const sr=v.R/B.RS,sh=v.H/B.CYL,zb=v.zb,sp=v.sp,zt=zb+B.CYL*sh,RS=v.R,RJ=B.RJ*sr,headY=y=>zt+(y-B.ZT)*sr,wallY=y=>zb+(y-B.ZB)*sh;
 const mat=name=>{const i=M.materials.findIndex(m=>m.name===name);if(i<0)throw new Error('material '+name);return i},addMat=m=>{M.materials.push(m);return M.materials.length-1};
 const SS=mat('Stainless304_Brushed'),GREY=mat('Paint_Grey_RAL7037'),BLACK=mat('Gauge_Needle_Black');
 const node=(name,t,r,extras)=>{const n={name,t:t||[0,0,0],r:r||[0,0,0,1],s:[1,1,1],extras:extras||null,children:[],prims:[]};M.nodes.push(n);M.roots.push(M.nodes.length-1);N[name]=n;return n};
 const each=(n,f)=>{for(const p of n.prims){for(let i=0;i<p.pos.length;i+=3){const q=f(p.pos[i],p.pos[i+1],p.pos[i+2]);p.pos[i]=q[0];p.pos[i+1]=q[1];p.pos[i+2]=q[2]}}};
 const scl=(n,s)=>{each(n,(x,y,z)=>[x*s[0],y*s[1],z*s[2]]);for(const p of n.prims)for(let i=0;i<p.nrm.length;i+=3){const q=G.norm([p.nrm[i]/s[0],p.nrm[i+1]/s[1],p.nrm[i+2]/s[2]]);p.nrm[i]=q[0];p.nrm[i+1]=q[1];p.nrm[i+2]=q[2]}};
 const old={};for(const n of M.nodes)old[n.name]=n.t.slice();
 /* ---- 1. the vessel at the simulator's size ---- */
 scl(N.shell_body,[sr,sh,sr]);N.shell_body.t[1]=zb;
 each(N.jacket_cladding,(x,y,z)=>[x*sr,y<=.04?y:.04+(y-.04)*sh,z*sr]);N.jacket_cladding.t[1]=zb-.04;
 scl(N.cone_bottom,[sr,sr,sr]);N.cone_bottom.t[1]=zb;scl(N.head_top,[sr,sr,sr]);N.head_top.t[1]=headY(old.head_top[1]);
 for(const k of['manway_ring','nozzle_top_1','nozzle_top_2','nozzle_top_3','gauge_body','agitator_gearbox']){const n=N[k];n.t=[n.t[0]*sr,headY(n.t[1]),n.t[2]*sr];scl(n,[sp,sp,sp])}
 for(const [k,p] of[['manway_cover','manway_ring'],['gauge_needle','gauge_body'],['agitator_motor','agitator_gearbox']]){const n=N[k];n.t=n.t.map((c,i)=>N[p].t[i]+(c-old[p][i])*sp);scl(n,[sp,sp,sp])}
 {const n=N.agitator_shaft;n.t=[0,headY(old.agitator_shaft[1]),0];const ky=(n.t[1]-(zb-.13*sr))/1.65;each(n,(x,y,z)=>[x*sr,y>0?y*sp:y*ky,z*sr])}
 const out=t=>{const r=Math.hypot(t[0],t[2]),k=(r+B.RJ*(sr-1))/r;return [t[0]*k,t[1],t[2]*k]};
 for(const k of['jacket_nozzle_in','jacket_nozzle_out','sightglass_1','sightglass_2','nameplate']){const n=N[k];n.t=out(n.t);n.t[1]=wallY(n.t[1])}
 const legK=(zb+.209)/.889;for(let i=1;i<=4;i++){const n=N['leg_'+i];n.t=out(n.t);scl(n,[1,legK,1])}N.earth_lug.t=out(N.earth_lug.t);
 {const o=N.bottom_outlet_body,h=N.bottom_outlet_handwheel,y=zb-.43*sr;h.t=h.t.map((c,i)=>c+(i===1?y-old.bottom_outlet_body[1]:0));o.t[1]=y}
 /* ---- 2. detail ---- */
 const flange=(n,ax)=>{const o=[(ax+1)%3,(ax+2)%3];let rm=0,a0=Infinity,a1=-Infinity;for(const p of n.prims)for(let i=0;i<p.pos.length;i+=3)rm=Math.max(rm,Math.hypot(p.pos[i+o[0]],p.pos[i+o[1]]));
  for(const p of n.prims)for(let i=0;i<p.pos.length;i+=3)if(Math.hypot(p.pos[i+o[0]],p.pos[i+o[1]])>.93*rm){a0=Math.min(a0,p.pos[i+ax]);a1=Math.max(a1,p.pos[i+ax])}return {rm,a0,a1}};
 const studs=(n,ax,cnt,hr)=>{const f=flange(n,ax),L=[];for(let k=0;k<cnt;k++){const a=(k+.5)/cnt*Math.PI*2,s=G.prism(hr,f.a0-hr*1.3,f.a1+hr*1.3,6,{flat:1});G.move(s,[Math.cos(a)*(f.rm-hr*1.8),0,Math.sin(a)*(f.rm-hr*1.8)]);L.push(s)}
  const S=G.merge(L);if(ax===0)G.rotate(S,G.qFromY([1,0,0]));G.addTo(n,S,SS);return f};
 studs(N.nozzle_top_1,1,8,.009*sp);studs(N.nozzle_top_2,1,4,.008*sp);studs(N.nozzle_top_3,1,8,.008*sp);studs(N.manway_ring,1,16,.011*sp);studs(N.jacket_nozzle_in,0,8,.008);studs(N.jacket_nozzle_out,0,8,.008);
 for(const k of['sightglass_1','sightglass_2']){const L=[];for(let i=0;i<10;i++){const a=(i+.5)/10*Math.PI*2;L.push(G.move(G.prism(.007,0,.012,6,{flat:1}),[Math.cos(a)*.072,0,Math.sin(a)*.15]))}G.addTo(N[k],G.merge(L),SS)}
 G.addTo(N.shell_body,G.torus(RS+.001,.005,48,6,B.CYL*sh),SS);                                                          /* weld between shell and head */
 {const jb=G.bbox(N.jacket_cladding),h=jb.hi[1]-jb.lo[1],L=[G.torus(RJ-.002,.009,48,6,jb.hi[1])];   /* closure bead at the top (the bottom of the jacket is dished), bands, lap strip */
  for(const f of[.34,.67])L.push(G.prism(RJ+.004,jb.lo[1]+h*f-.02,jb.lo[1]+h*f+.02,48,{ri:RJ-.003}));
  const a=3.6,strip=G.box(.05,h-.03,.007);G.rotate(strip,G.qAxis([0,1,0],Math.PI/2-a));G.move(strip,[Math.cos(a)*(RJ+.002),jb.lo[1]+h/2,Math.sin(a)*(RJ+.002)]);L.push(strip);G.addTo(N.jacket_cladding,G.merge(L),SS)}
 for(let i=1;i<=4;i++){const n=N['leg_'+i],b=G.bbox(n),cx=(b.lo[0]+b.hi[0])/2,cz=(b.lo[2]+b.hi[2])/2,L=[G.box(.30,.024,.30,[cx,.012,cz])];
  for(const [a,c] of[[1,1],[1,-1],[-1,1],[-1,-1]])L.push(G.move(G.prism(.012,.024,.052,6,{flat:1}),[cx+a*.125,0,cz+c*.125]));G.addTo(n,G.merge(L),SS)}
 {const L=[];for(const a of[.52,Math.PI-.52]){const r=.60,y=B.DISH*Math.sqrt(1-r*r/.5625)-.012,lug=G.merge([G.box(.016,.12,.09,[0,y+.05,0]),G.move(G.rotate(G.prism(.013,-.03,.03,10),G.qFromY([1,0,0])),[0,y+.085,0])]);
   G.rotate(lug,G.qAxis([0,1,0],Math.PI/2-a));G.move(lug,[Math.cos(a)*r,0,Math.sin(a)*r]);L.push(lug)}const S=G.merge(L);G.scale(S,[sr,sr,sr]);G.addTo(N.head_top,S,SS)}
 {const b=G.bbox(N.agitator_motor),y=(b.lo[1]+b.hi[1])/2,gland=G.merge([G.prism(.02*sp,0,.035*sp,8),G.prism(.011*sp,.035*sp,.16*sp,8)]);G.rotate(gland,G.qFromY([0,-1,0]));G.move(gland,[b.hi[0]-.05*sp,y-.02*sp,0]);   /* cable gland under the terminal box, cable going down */G.addTo(N.agitator_motor,gland,BLACK)}
 /* ---- 3. what makes the two vessels different ---- */
 const jy=B.CYL*sh;                                                                                                   /* the joint between shell and head, in shell_body space */
 if(!v.gl){const L=[G.prism(RS+.075,jy-.05,jy+.04,48,{ri:RS-.002})];for(let k=0;k<24;k++){const a=(k+.5)/24*Math.PI*2;L.push(G.move(G.prism(.011,jy-.072,jy+.062,6,{flat:1}),[Math.cos(a)*(RS+.045),0,Math.sin(a)*(RS+.045)]))}
   G.addTo(N.shell_body,G.merge(L),SS);                                                                              /* bolted body flange of a pressure vessel */
   const n2=N.nozzle_top_2,d=G.norm([n2.t[0],0,n2.t[2]]),top=.013*sp,psv=node('psv',[n2.t[0],n2.t[1]+top,n2.t[2]],null,{detail:'safety valve (simulated)'});
   const arm=G.merge([G.prism(.034,0,.17,12),G.prism(.058,.15,.17,16)]);G.rotate(arm,G.qFromY(d));G.move(arm,[0,.09,0]);
   G.addTo(psv,G.merge([G.prism(.062,0,.02,16),G.prism(.048,.02,.16,16),G.prism(.03,.16,.33,12),G.prism(.02,.33,.36,8),arm]),SS);N.__psv={t:[psv.t[0]+d[0]*.17,psv.t[1]+.09,psv.t[2]+d[2]*.17],d};
   const a=4.36,dir=[Math.cos(a),0,Math.sin(a)],h2=node('nozzle_h2_in',[dir[0]*(RJ+.16),zb+.22,dir[2]*(RJ+.16)],G.qFromY(dir),{detail:'hydrogen inlet (simulated)'});
   G.addTo(h2,G.merge([G.prism(.03,-.16-(RJ-RS)-.05,0,16),G.prism(.07,-.02,0,20)]),SS);studs(h2,1,4,.008);
   const bf=node('internal_baffle',[0,zb+B.CYL*sh*.5,0],null,{internal:1}),L2=[];for(const q of[.9,.9+Math.PI]){const s=G.box(.07,B.CYL*sh*.9,.012);G.rotate(s,G.qAxis([0,1,0],-q));G.move(s,[Math.cos(q)*(RS-.06),0,Math.sin(q)*(RS-.06)]);L2.push(s)}G.addTo(bf,G.merge(L2),SS)}
 else{const PAINT=addMat({name:'Paint_Blue_GL',doubleSided:true,pbrMetallicRoughness:{baseColorFactor:lin(0x2f5d8a),metallicFactor:.25,roughnessFactor:.45}}),
   LINING=addMat({name:'GlassLining_Blue',doubleSided:true,pbrMetallicRoughness:{baseColorFactor:lin(0x1e4fa0),metallicFactor:0,roughnessFactor:.08}});
  /* the lining first (from the bare shell, heads): the same surfaces 14 mm further in, facing inward */
  const ln=node('liner_inner',[0,0,0],null,{clip:1,internal:1}),k=1-.014/RS;for(const src of[N.shell_body,N.cone_bottom,N.head_top])for(const p of src.prims){if(p.mat!==SS)continue;const S=G.solid(),uni=src!==N.shell_body;
    for(let i=0;i<p.pos.length;i+=3){S.pos.push(p.pos[i]*k+src.t[0],p.pos[i+1]*(uni?k:1)+src.t[1],p.pos[i+2]*k+src.t[2]);S.nrm.push(-p.nrm[i],-p.nrm[i+1],-p.nrm[i+2])}for(const u of p.uv)S.uv.push(u);
    for(let i=0;i<p.idx.length;i+=3)S.idx.push(p.idx[i],p.idx[i+2],p.idx[i+1]);G.addTo(ln,S,LINING)}
  for(const p of N.head_top.prims)if(p.mat===SS)p.mat=PAINT;for(const p of N.cone_bottom.prims)if(p.mat===SS)p.mat=PAINT;for(const p of N.agitator_shaft.prims)if(p.mat===SS)p.mat=LINING;
  G.addTo(N.head_top,G.prism(RS+.05,.01*sr-.035,.01*sr+.035,48,{ri:RS-.002}),PAINT);                                     /* thick flange pair of a glass-lined vessel ... */
  {const L=[];for(let i=0;i<24;i++){const a=(i+.5)/24*Math.PI*2,c=G.merge([G.box(.045,.13,.03,[0,0,.015]),G.box(.045,.026,.07,[0,.062,-.01]),G.box(.045,.026,.07,[0,-.062,-.01])]);
    G.rotate(c,G.qAxis([0,1,0],Math.PI/2-a));G.move(c,[Math.cos(a)*(RS+.055),.01*sr,Math.sin(a)*(RS+.055)]);L.push(c)}G.addTo(N.head_top,G.merge(L),SS)}   /* ... held by C clamps */
  const q=5.2,bf=node('internal_baffle',[Math.cos(q)*RS*.62,0,Math.sin(q)*RS*.62],null,{internal:1}),tail=G.prism(.05,zb+.18,zt+.12,14);G.scale(tail,[1,1,.45]);G.rotate(tail,G.qAxis([0,1,0],-q));G.addTo(bf,tail,LINING)}
 /* ---- 4. platform brackets, tag plates, anchors, section flags ---- */
 for(let i=1;i<=4;i++){const l=N['leg_'+i],a=Math.atan2(l.t[2],l.t[0]),n=node('support_lug_'+i,[Math.cos(a)*RJ,zb+B.CYL*sh*.62,Math.sin(a)*RJ],G.qAxis([0,1,0],-a),{alt:'leg_'+i,use:'vessel hanging in a platform opening'});
  G.addTo(n,G.merge([G.box(.012,.28,.28,[.004,.06,0]),G.box(.22,.022,.24,[.11,0,0]),G.box(.19,.17,.012,[.095,.096,.085]),G.box(.19,.17,.012,[.095,.096,-.085])]),SS)}
 {const np=N.nameplate;np.s=[1.5,1.5,1.5];v.tags.forEach(([tag,vol],ti)=>{const py=.0086-ti*.0004;   /* the first tag lies on top: a vessel whose plates are all left visible still reads as one tag */
   M.images.push({name:'tag_'+tag,mimeType:'image/png',data:tagImage([[tag,6,22],[vol,3,74],['SIMULIERT',2,102]])});M.textures.push({sampler:0,source:M.images.length-1});
   const m=addMat({name:'Tag_'+tag,pbrMetallicRoughness:{baseColorTexture:{index:M.textures.length-1},metallicFactor:.55,roughnessFactor:.45}}),n=node('tagplate_'+tag,np.t.slice(),np.r.slice(),{tag,text:[tag,vol,'SIMULIERT']});n.s=np.s.slice();
   n.prims.push({pos:Float32Array.from([-.036,py,-.076, -.036,py,.076, .036,py,.076, .036,py,-.076]),nrm:Float32Array.from([0,1,0,0,1,0,0,1,0,0,1,0]),uv:Float32Array.from([0,1,1,1,1,0,0,0]),idx:Uint32Array.from([0,1,2,0,2,3]),mat:m})})}
 const anchor=(name,n,local,dirLocal,extras)=>{const p=G.qRot(n.r,local.map((c,i)=>c*n.s[i])),d=G.norm(G.qRot(n.r,dirLocal));node('anchor_'+name,[n.t[0]+p[0],n.t[1]+p[1],n.t[2]+p[2]],G.qFromY(d),Object.assign({anchor:1,dn:Math.round(flange(n,dirLocal[0]?0:1).rm*1000)},extras||{}))};
 for(const k of['nozzle_top_1','nozzle_top_2','nozzle_top_3'])anchor(k,N[k],[0,.013*sp,0],[0,1,0],!v.gl&&k==='nozzle_top_2'?{occupied:'psv'}:null);
 anchor('jacket_in',N.jacket_nozzle_in,[-.016,0,0],[-1,0,0]);anchor('jacket_out',N.jacket_nozzle_out,[.016,0,0],[1,0,0]);anchor('bottom_outlet',N.bottom_outlet_body,[0,-.195,0],[0,-1,0]);
 if(!v.gl){anchor('h2_in',N.nozzle_h2_in,[0,0,0],[0,1,0]);node('anchor_psv_out',N.__psv.t,G.qFromY(N.__psv.d),{anchor:1,dn:58})}delete N.__psv;
 for(const k of['shell_body','head_top','cone_bottom','jacket_cladding'])N[k].extras=Object.assign(N[k].extras||{},{clip:1});N.agitator_shaft.extras={internal:1};
 M.extras={variant:key,tags:v.tags.map(t=>t[0]),shellRadius:v.R,cylinderHeight:v.H,shellBaseY:zb,jointY:+zt.toFixed(4),source:'assets/props/reactor.glb',note:'synthetic training asset, no real plant data'};
 fs.mkdirSync(OUT,{recursive:true});const r=G.writeGLB(path.join(OUT,v.file),M,'bio tools/pipeline/reactor/build-variants.js');
 console.log(key.padEnd(4),v.file.padEnd(18),'tris',r.tris,'bytes',r.bytes,'nodes',M.nodes.length,'materials',M.materials.length);return r}
if(require.main===module){const want=process.argv.slice(2).filter(k=>VAR[k]);for(const k of want.length?want:Object.keys(VAR))build(k)}
module.exports={build,VAR,B,tagImage,lin};

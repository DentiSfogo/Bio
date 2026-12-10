#!/usr/bin/env node
/* CPU picture of static GLB props, no browser and no Blender (z-buffer rasteriser, 2x2 supersampling): the same cameras for every
   file, one row per file, so a before / after pair is a real comparison.
     node tools/qa/glb-render.js <out.png> <a.glb> [b.glb ...] [--tile=480x600] [--views=front,back,top,cut,detail,low] [--alt]
                                  [--cams=<json with {name:[ex,ey,ez,tx,ty,tz]}> --views=<names>] [--fov=32] [--only=<regex of node names>] [--zoom=2] [--cull] [--texpx=512]
   Materials: base colour factor or, for our own small PNG textures, the texture; JPEG-textured metal is drawn as brushed steel with
   a studio reflection. View "cut" removes the quadrant x > 0, z > 0 of every node with extras.clip (the game's section view).
   It shows shape, proportions, detail and material assignment; it is not the game's renderer and says nothing about frame rate. */
'use strict';
const fs=require('fs'),zlib=require('zlib'),path=require('path'),os=require('os'),{execFileSync}=require('child_process'),G=require('../pipeline/reactor/glb');
const args=process.argv.slice(2),opt={};for(const a of args.filter(a=>a.startsWith('--'))){const [k,v]=a.slice(2).split('=');opt[k]=v||'1'}
const files=args.filter(a=>!a.startsWith('--')),out=files.shift();if(!out||!files.length){console.error('usage: glb-render.js <out.png> <a.glb> [b.glb ...]');process.exit(2)}
const [TW,TH]=(opt.tile||'480x600').split('x').map(Number),SS=2,W=TW*SS,H=TH*SS;
const VIEWS={front:[.62,.16,1],back:[3.6,.2,1],top:[.9,.75,.62,.82],cut:[.78,.22,1],detail:[.3,.3,.5,.5],low:[1.1,-.02,.6,.12],plate:[2.618,.05,.3,.27],psv:[3.79,.4,.34,.68],h2:[4.36,.1,.42,.25]};   /* azimuth, elevation (rad), distance factor, target height as a share of the model */
if(opt.cams){const J=JSON.parse(fs.readFileSync(opt.cams,'utf8')),V=J.views||J;for(const k in V)if(Array.isArray(V[k])&&V[k].length===6)VIEWS[k]={eye:V[k].slice(0,3),at:V[k].slice(3)}}   /* --cams=<json>: {name:[ex,ey,ez,tx,ty,tz]} or {views:{...}} */
const FOV=+(opt.fov||32),want=(opt.views||'front,back,top,cut').split(',').filter(v=>VIEWS[v]);
/* JPEG textures through ffmpeg (128 px, enough for a colour impression); without ffmpeg such a material is drawn as brushed steel */
const TX=+(opt.texpx||128);   /* --texpx=512: sharper textures (signs) */
function jpgRGB(buf){try{const f=path.join(os.tmpdir(),'glb-render-'+process.pid+'.jpg');fs.writeFileSync(f,buf);try{const px=execFileSync('ffmpeg',['-v','error','-i',f,'-vf','scale='+TX+':'+TX,'-f','rawvideo','-pix_fmt','rgb24','-'],{maxBuffer:1<<26});return px.length===TX*TX*3?{w:TX,h:TX,px:new Uint8Array(px)}:null}finally{fs.unlinkSync(f)}}catch(e){return null}}
function pngRGB(buf){let p=8,w=0,h=0,ct=2,bd=8;const id=[];while(p<buf.length){const n=buf.readUInt32BE(p),t=buf.toString('ascii',p+4,p+8);if(t==='IHDR'){w=buf.readUInt32BE(p+8);h=buf.readUInt32BE(p+12);bd=buf[p+16];ct=buf[p+17]}if(t==='IDAT')id.push(buf.slice(p+8,p+8+n));p+=12+n}
 if(bd!==8||(ct!==2&&ct!==6))return null;const ch=ct===6?4:3,st=w*ch,raw=zlib.inflateSync(Buffer.concat(id)),cur=new Uint8Array(st),prev=new Uint8Array(st),px=new Uint8Array(w*h*3),al=ct===6?new Uint8Array(w*h):null;
 for(let y=0;y<h;y++){const f=raw[y*(st+1)],o=y*(st+1)+1;for(let i=0;i<st;i++){const a=i>=ch?cur[i-ch]:0,b=prev[i],c=i>=ch?prev[i-ch]:0,x=raw[o+i];let v;
    if(f===0)v=x;else if(f===1)v=x+a;else if(f===2)v=x+b;else if(f===3)v=x+((a+b)>>1);else{const pa=Math.abs(b-c),pb=Math.abs(a-c),pc=Math.abs(a+b-2*c);v=x+(pa<=pb&&pa<=pc?a:pb<=pc?b:c)}cur[i]=v&255}
  for(let x=0;x<w;x++){for(let c=0;c<3;c++)px[(y*w+x)*3+c]=cur[x*ch+c];if(al)al[y*w+x]=cur[x*ch+3]}prev.set(cur)}
 return {w,h,px,al}}
function load(file){const M=G.readGLB(file),tris=[],lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
 const mats=M.materials.map(m=>{const p=m.pbrMetallicRoughness||{},f=p.baseColorFactor||[1,1,1,1];let tex=null,steel=false;
  if(p.baseColorTexture){const im=M.images[M.textures[p.baseColorTexture.index].source];tex=im.mimeType==='image/png'?pngRGB(im.data):jpgRGB(im.data);if(!tex)steel=true}
  return {name:m.name,col:steel?[.56,.58,.6]:f.slice(0,3),metal:steel?1:(p.metallicFactor==null?1:p.metallicFactor),rough:steel?.35:(p.roughnessFactor==null?1:p.roughnessFactor),tex,glass:/Glass_Sight/.test(m.name),unlit:/sky|backdrop/.test(m.name||'')}});
 const only=opt.only?new RegExp(opt.only):null;   /* --only=<regex>: draw (and frame) only the nodes whose name matches */
 for(const n of M.nodes){if(only&&!only.test(n.name))continue;if(n.extras&&n.extras.alt&&!opt.alt)continue;   /* alternative parts (platform brackets instead of legs) only with --alt */
  const clip=!!(n.extras&&n.extras.clip);for(const p of n.prims){const cnt=p.pos.length/3,wp=new Float32Array(cnt*3),wn=new Float32Array(cnt*3);
   for(let i=0;i<cnt;i++){const q=G.qRot(n.r,[p.pos[i*3]*n.s[0],p.pos[i*3+1]*n.s[1],p.pos[i*3+2]*n.s[2]]),m=G.qRot(n.r,[p.nrm[i*3],p.nrm[i*3+1],p.nrm[i*3+2]]);
    for(let c=0;c<3;c++){wp[i*3+c]=q[c]+n.t[c];wn[i*3+c]=m[c];if(wp[i*3+c]<lo[c])lo[c]=wp[i*3+c];if(wp[i*3+c]>hi[c])hi[c]=wp[i*3+c]}}
   tris.push({wp,wn,uv:p.uv,vc:p.col,idx:p.idx,mat:mats[p.mat],clip})}}
 return {name:path.basename(file),tris,lo,hi,n:tris.reduce((a,t)=>a+t.idx.length/3,0)}}
const models=files.map(load),lo=[0,1,2].map(c=>Math.min(...models.map(m=>m.lo[c]))),hi=[0,1,2].map(c=>Math.max(...models.map(m=>m.hi[c]))),size=Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]);
const sheet=new Uint8Array(TW*want.length*TH*models.length*3),toS=v=>Math.round(255*Math.pow(Math.min(1,Math.max(0,v)),1/2.2));
function render(m,vn,ox,oy){const V=VIEWS[vn];let eye,fwd;if(V.eye){eye=V.eye;fwd=G.norm([V.at[0]-eye[0],V.at[1]-eye[1],V.at[2]-eye[2]])}
  else{const [az,el,df,th]=V,tg=[(lo[0]+hi[0])/2,lo[1]+(hi[1]-lo[1])*(th==null?.5:th),(lo[2]+hi[2])/2],dist=size*1.5*df/(+opt.zoom||1);fwd=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)];eye=[tg[0]-fwd[0]*dist,tg[1]-fwd[1]*dist,tg[2]-fwd[2]*dist]}
  const rt=G.norm(G.cross(fwd,[0,1,0])),up=G.cross(rt,fwd),f=H/2/Math.tan(.5*FOV*Math.PI/180),cut=vn==='cut';
 const col=new Float32Array(W*H*3),zb=new Float32Array(W*H).fill(Infinity);for(let y=0;y<H;y++){const g=.80-.16*y/H;for(let x=0;x<W;x++){const i=(y*W+x)*3;col[i]=g*.97;col[i+1]=g*.985;col[i+2]=g}}
 const L1=G.norm([.5,.8,.45]),L2=G.norm([-.7,.3,-.2]);
 for(const T of m.tris){const cnt=T.wp.length/3,sx=new Float32Array(cnt),sy=new Float32Array(cnt),sz=new Float32Array(cnt);
  for(let i=0;i<cnt;i++){const d=[T.wp[i*3]-eye[0],T.wp[i*3+1]-eye[1],T.wp[i*3+2]-eye[2]],z=G.dot(d,fwd);sz[i]=z;sx[i]=W/2+G.dot(d,rt)/z*f;sy[i]=H/2-G.dot(d,up)/z*f}
  for(let t=0;t<T.idx.length;t+=3){const a=T.idx[t],b=T.idx[t+1],c=T.idx[t+2];if(sz[a]<.05||sz[b]<.05||sz[c]<.05)continue;
   const x0=Math.max(0,Math.floor(Math.min(sx[a],sx[b],sx[c]))),x1=Math.min(W-1,Math.ceil(Math.max(sx[a],sx[b],sx[c]))),y0=Math.max(0,Math.floor(Math.min(sy[a],sy[b],sy[c]))),y1=Math.min(H-1,Math.ceil(Math.max(sy[a],sy[b],sy[c])));
   const ar=(sx[b]-sx[a])*(sy[c]-sy[a])-(sx[c]-sx[a])*(sy[b]-sy[a]);if(Math.abs(ar)<1e-9)continue;if(opt.cull&&ar>0)continue;   /* --cull: front faces only, as the game draws single-sided materials */
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const px=x+.5,py=y+.5,w0=((sx[b]-px)*(sy[c]-py)-(sx[c]-px)*(sy[b]-py))/ar,w1=((sx[c]-px)*(sy[a]-py)-(sx[a]-px)*(sy[c]-py))/ar,w2=1-w0-w1;if(w0<0||w1<0||w2<0)continue;
    const iz=w0/sz[a]+w1/sz[b]+w2/sz[c],z=1/iz,k=y*W+x;if(z>=zb[k])continue;const q0=w0/sz[a]*z,q1=w1/sz[b]*z,q2=1-q0-q1,P=i=>q0*T.wp[a*3+i]+q1*T.wp[b*3+i]+q2*T.wp[c*3+i];
    const wx=P(0),wy=P(1),wz=P(2);if(cut&&T.clip&&wx>0&&wz>0)continue;
    let n=G.norm([q0*T.wn[a*3]+q1*T.wn[b*3]+q2*T.wn[c*3],q0*T.wn[a*3+1]+q1*T.wn[b*3+1]+q2*T.wn[c*3+1],q0*T.wn[a*3+2]+q1*T.wn[b*3+2]+q2*T.wn[c*3+2]]);
    const vd=G.norm([eye[0]-wx,eye[1]-wy,eye[2]-wz]);if(G.dot(n,vd)<0)n=[-n[0],-n[1],-n[2]];
    const M=T.mat;let base=M.col;if(M.tex&&T.uv){const u=q0*T.uv[a*2]+q1*T.uv[b*2]+q2*T.uv[c*2],v=q0*T.uv[a*2+1]+q1*T.uv[b*2+1]+q2*T.uv[c*2+1],tx=Math.min(M.tex.w-1,Math.floor((u-Math.floor(u))*M.tex.w)),ty=Math.min(M.tex.h-1,Math.floor((v-Math.floor(v))*M.tex.h)),o=(ty*M.tex.w+tx)*3;
     if(M.tex.al&&M.tex.al[o/3]<128)continue;base=[0,1,2].map(i=>Math.pow(M.tex.px[o+i]/255,2.2))}
    if(T.vc)base=[0,1,2].map(i=>base[i]*(q0*T.vc[a*3+i]+q1*T.vc[b*3+i]+q2*T.vc[c*3+i]));
    const nv=G.dot(n,vd),r=[2*nv*n[0]-vd[0],2*nv*n[1]-vd[1],2*nv*n[2]-vd[2]],d1=Math.max(0,G.dot(n,L1)),d2=Math.max(0,G.dot(n,L2));
    const env=.16+.62*Math.min(1,Math.max(0,r[1]*.9+.42))+.5*Math.pow(Math.max(0,G.dot(r,L1)),M.rough<.2?60:14),dif=.3+.72*d1+.2*d2,fr=Math.pow(1-Math.max(0,nv),4);
    const mt=M.metal,sp=(1-mt)*(.04+.5*fr)*(1-M.rough*.7)*env;zb[k]=z;if(M.unlit){for(let i=0;i<3;i++)col[k*3+i]=base[i];continue}for(let i=0;i<3;i++)col[k*3+i]=base[i]*(mt*env*1.05+(1-mt)*dif)+sp+(M.glass?.12*env:0)}}}
 for(let y=0;y<TH;y++)for(let x=0;x<TW;x++){const o=((oy+y)*TW*want.length+ox+x)*3;for(let c=0;c<3;c++){let s=0;for(let a=0;a<SS;a++)for(let b=0;b<SS;b++)s+=col[((y*SS+a)*W+x*SS+b)*3+c];sheet[o+c]=toS(s/(SS*SS))}}}
models.forEach((m,r)=>want.forEach((v,c)=>render(m,v,c*TW,r*TH)));
fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,G.png(TW*want.length,TH*models.length,sheet,3));
console.log('glb-render:',models.map(m=>m.name+' '+m.n+' tris').join(' | '),'views',want.join(','),'->',out);

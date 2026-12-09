const fs=require('fs');const R0=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),R=R0.filter(r=>!r.id||r.id==='trainer');
const out={};
for(const side of['L','R']){const a=R.filter(r=>r.s===side);const iv=[];let cur=null;
 let prev=null;for(const r of a){const jump=prev&&Math.hypot(r.nx-prev.nx,r.nz-prev.nz)>1.5;prev=r;if(jump&&cur){iv.push(cur);cur=null}if(r.on){if(!cur)cur={rows:[]};cur.rows.push(r)}else if(cur){iv.push(cur);cur=null}}if(cur)iv.push(cur);
 const res=iv.filter(c=>c.rows.length>=4).map(c=>{const f=c.rows[0],l=c.rows[c.rows.length-1];
  const sl=(x,z,x2,z2)=>Math.hypot(x2-x,z2-z)*100;
  // slide = how far the foot moved in the world during the whole stance (path of ankle after IK)
  let path1=0,path0=0;for(let i=1;i<c.rows.length;i++){path1+=Math.hypot(c.rows[i].x1-c.rows[i-1].x1,c.rows[i].z1-c.rows[i-1].z1);path0+=Math.hypot(c.rows[i].x0-c.rows[i-1].x0,c.rows[i].z0-c.rows[i-1].z0)}
  return {n:c.rows.length,slideAfter_cm:+(sl(f.x1,f.z1,l.x1,l.z1)).toFixed(1),slideRaw_cm:+(sl(f.x0,f.z0,l.x0,l.z0)).toFixed(1),pathAfter_cm:+(path1*100).toFixed(1),pathRaw_cm:+(path0*100).toFixed(1)}});
 out[side]={stances:res.length,res};}
const all=R.map(r=>r.h1),raw=R.map(r=>r.h0);
out.minHeightAfter_cm=+(Math.min(...all)*100).toFixed(2);out.minHeightRaw_cm=+(Math.min(...raw)*100).toFixed(2);
const st=R.filter(r=>r.on);out.stanceMeanHeightAfter_cm=+(st.reduce((a,r)=>a+r.h1,0)/Math.max(1,st.length)*100).toFixed(2);out.stanceMeanHeightRaw_cm=+(st.reduce((a,r)=>a+r.h0,0)/Math.max(1,st.length)*100).toFixed(2);
const mean=a=>a.reduce((x,y)=>x+y,0)/Math.max(1,a.length);
for(const side of['L','R']){const v=out[side].res.map(r=>r.slideAfter_cm),w=out[side].res.map(r=>r.slideRaw_cm);out[side].meanSlideAfter_cm=+mean(v).toFixed(1);out[side].meanSlideRaw_cm=+mean(w).toFixed(1);out[side].maxSlideAfter_cm=Math.max(0,...v)}
console.log(JSON.stringify(out));

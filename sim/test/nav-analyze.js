/* Offline analysis of the dump written by sim/test/e2e/wb101-nav.js (real NAV after the art props arrived).
   Finds passages that exist for the 0.3 m player but vanish with 0.1 m extra margin (narrow passages and dead-end pockets), and hotspot
   standing spots that are not in the comfortable main area.   node sim/test/nav-analyze.js [dump.json] [--json]                  */
const fs=require('node:fs');
const F=process.argv.find(a=>a.endsWith('.json'))||'/home/bio-dev/bio-release/v5.1/m1/game/nav-dump.json';
const D=JSON.parse(fs.readFileSync(F,'utf8')),fl=+(process.env.FL||0),n=D.nav[fl],S=.05,M=+(process.env.MARGIN||.1);
const [bx0,bx1,bz0,bz1]=n.b;const W=Math.round((bx1-bx0)/S)+1,H=Math.round((bz1-bz0)/S)+1;
const blocked=(x,z,R)=>{if(x<bx0+R||x>bx1-R||z<bz0+R||z>bz1-R)return true;for(const q of n.c)if(Math.hypot(x-q[0],z-q[1])<q[2]+R-1e-9)return true;for(const q of n.r)if(x>q[0]-R&&x<q[2]+R&&z>q[1]-R&&z<q[3]+R)return true;return false};
const grid=R=>{const g=new Uint8Array(W*H);for(let j=0;j<H;j++)for(let i=0;i<W;i++)g[j*W+i]=blocked(bx0+i*S,bz0+j*S,R)?0:1;return g};
const comps=g=>{const c=new Int32Array(W*H).fill(-1);let k=0;const sz=[];for(let s=0;s<W*H;s++){if(!g[s]||c[s]>=0)continue;const st=[s];c[s]=k;let m=0;while(st.length){const a=st.pop();m++;const i=a%W,j=(a-i)/W;for(const[di,dj]of[[1,0],[-1,0],[0,1],[0,-1]]){const ni=i+di,nj=j+dj;if(ni<0||nj<0||ni>=W||nj>=H)continue;const b=nj*W+ni;if(g[b]&&c[b]<0){c[b]=k;st.push(b)}}}sz.push(m);k++}return {c,sz}};
const at=(x,z)=>Math.round((z-bz0)/S)*W+Math.round((x-bx0)/S);
const g30=grid(.3),g40=grid(.3+M),C30=comps(g30),C40=comps(g40);
const start=fl?null:at(10.4,6.1),main30=C30.c[start],main40=C40.c[at(10.4,6.1)];
const out={floor:fl,margin:M,rects:n.r.length,circles:n.c.length,pockets:[],narrow:[],spotsOutside:[],spotsTight:[],unreach:[]};
/* cells in the reachable 0.3 set that are not in the main 0.3+margin set */
const diff=new Uint8Array(W*H);for(let s=0;s<W*H;s++)if(g30[s]&&C30.c[s]===main30&&!(g40[s]&&C40.c[s]===main40))diff[s]=1;
const dc=comps(diff);const info=dc.sz.map(()=>({n:0,x0:1e9,x1:-1e9,z0:1e9,z1:-1e9,adj:new Set()}));
for(let s=0;s<W*H;s++){const k=dc.c[s];if(k<0)continue;const i=s%W,j=(s-i)/W,x=bx0+i*S,z=bz0+j*S,o=info[k];o.n++;o.x0=Math.min(o.x0,x);o.x1=Math.max(o.x1,x);o.z0=Math.min(o.z0,z);o.z1=Math.max(o.z1,z);
 for(const[di,dj]of[[1,0],[-1,0],[0,1],[0,-1]]){const ni=i+di,nj=j+dj;if(ni<0||nj<0||ni>=W||nj>=H)continue;const b=nj*W+ni;if(g40[b]&&C40.c[b]>=0&&C40.sz[C40.c[b]]>40)o.adj.add(C40.c[b])}}
for(const o of info){if(o.n<6)continue;const r={cells:o.n,area:+(o.n*S*S).toFixed(2),x:[+o.x0.toFixed(2),+o.x1.toFixed(2)],z:[+o.z0.toFixed(2),+o.z1.toFixed(2)],joins:o.adj.size};(o.adj.size>=2?out.narrow:out.pockets).push(r)}
out.narrow.sort((a,b)=>b.area-a.area);out.pockets.sort((a,b)=>b.area-a.area);
for(const h of D.hs){if(h.fl!==fl)continue;const s=at(h.sx,h.sz);if(!(g30[s]&&C30.c[s]===main30))out.unreach.push({id:h.id,spot:[h.sx,h.sz]});else if(!(g40[s]&&C40.c[s]===main40))out.spotsTight.push({id:h.id,spot:[+h.sx.toFixed(2),+h.sz.toFixed(2)]})}
console.log(process.argv.includes('--json')?JSON.stringify(out):`floor ${fl}: ${out.rects} rects, ${out.circles} circles; margin ${M} m\nnarrow passages (join regions at R=.3, gone at R=${.3+M}): ${out.narrow.length}\n${out.narrow.slice(0,25).map(r=>` x ${r.x} z ${r.z} area ${r.area}`).join('\n')}\ndead-end pockets: ${out.pockets.length}\n${out.pockets.slice(0,25).map(r=>` x ${r.x} z ${r.z} area ${r.area}`).join('\n')}\nunreachable standing spots: ${JSON.stringify(out.unreach)}\ntight standing spots: ${JSON.stringify(out.spotsTight)}`);

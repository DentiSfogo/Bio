#!/usr/bin/env node
/* Aggregates the raw output of tools/qa/perf-profile.js (loc-*.json, walk-*.json, *.cpuprofile) into small tables. Reads only the folder given.
   node tools/qa/perf-aggregate.js <dir> [--top=14] [--json]
   CPU profiles: self time and inclusive time per function, mapped from the inlined index.html line back to sim/<module>.js:line
   (every module is inlined verbatim, so its start line in index.html is found by searching its text). */
const fs=require('fs'),path=require('path');
const A=process.argv.slice(2),dir=path.resolve(A.find(a=>!a.startsWith('--'))||'.'),TOP=+((A.find(a=>a.startsWith('--top='))||'--top=14').slice(6)),ROOT=path.resolve(__dirname,'../..');
const fx=(v,d=1)=>v==null?'-':(+v).toFixed(d);
/* html line -> module file:line */
function lineMap(){const bj=fs.readFileSync(path.join(ROOT,'build.js'),'utf8'),idx=path.join(ROOT,'index.html');if(!fs.existsSync(idx))return null;const html=fs.readFileSync(idx,'utf8'),M=[];
 for(const m of bj.matchAll(/\['([A-Z0-9_]+)','([^']+\.js)'\]/g)){const f=path.join(ROOT,'sim',m[2]);if(!fs.existsSync(f))continue;const src=fs.readFileSync(f,'utf8'),i=html.indexOf(src);if(i<0)continue;
  let n=0;for(let k=html.lastIndexOf('\n',i);k>=0;k=html.lastIndexOf('\n',k-1)){n++;if(k===0)break}
  const start=html.slice(0,i).split('\n').length-1;M.push({file:'sim/'+m[2],start,end:start+src.split('\n').length})}
 return M}
const MAP=lineMap();
function where(cf){if(!cf.url||/^(chrome|extension)/.test(cf.url))return cf.url||'';if(!MAP||cf.lineNumber==null)return cf.url.replace(/^.*\//,'')+':'+cf.lineNumber;
 for(const m of MAP)if(cf.lineNumber>=m.start&&cf.lineNumber<m.end)return m.file+':'+(cf.lineNumber-m.start+1);return 'index.html:'+(cf.lineNumber+1)+' (vendor/other)'}
function profile(file){const P=JSON.parse(fs.readFileSync(file,'utf8')),N=new Map(),par=new Map();for(const n of P.nodes){N.set(n.id,n);for(const c of n.children||[])par.set(c,n.id)}
 const self=new Map(),incl=new Map(),mod=new Map();let total=0,idle=0,gc=0,prog=0;
 const key=n=>{const c=n.callFrame;return (c.functionName||'(anonymous)')+' @ '+where(c)};
 const S=P.samples,D=P.timeDeltas;
 for(let i=0;i<S.length;i++){const dt=(D[i+1]!==undefined?D[i+1]:D[i])/1000,n=N.get(S[i]);if(!n)continue;const nm=n.callFrame.functionName;
  if(nm==='(idle)'){idle+=dt;continue}total+=dt;if(nm==='(garbage collector)')gc+=dt;if(nm==='(program)')prog+=dt;
  const k=key(n);self.set(k,(self.get(k)||0)+dt);const w=where(n.callFrame).replace(/:\d+.*$/,'');mod.set(w,(mod.get(w)||0)+dt);
  const seen=new Set();for(let id=S[i];id!==undefined;id=par.get(id)){const m=N.get(id);if(!m)break;const kk=key(m);if(!seen.has(kk)){seen.add(kk);incl.set(kk,(incl.get(kk)||0)+dt)}}}
 const top=(m,k)=>[...m.entries()].sort((a,b)=>b[1]-a[1]).slice(0,k).map(([n,v])=>({fn:n,ms:+v.toFixed(0),pct:+(100*v/(total||1)).toFixed(1)}));
 return {file:path.basename(file),wallMs:+((P.endTime-P.startTime)/1000).toFixed(0),busyMs:+total.toFixed(0),idleMs:+idle.toFixed(0),gcMs:+gc.toFixed(0),programMs:+prog.toFixed(0),topSelf:top(self,TOP),topInclusive:top(incl,TOP+8).filter(x=>!/^\(/.test(x.fn)),byFile:top(mod,10)}}
const files=fs.readdirSync(dir).sort(),R={dir,locations:[],walks:[],profiles:[]};
for(const f of files){if(/^loc-.*\.json$/.test(f)){const j=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')),w=j.window,t=j.report.totals,c=j.report.characters;
  R.locations.push({name:j.name,room:j.at.room,fl:j.at.fl,fps:+fx(w.fps,2),frameMs:+fx(w.avg,0),p95:+fx(w.p95,0),worst:+fx(w.worst,0),updateMs:+fx(w.upd),animMs:+fx(w.anim,2),renderSubmitMs:+fx(w.render),loadMs:+fx(w.load),restMs:+fx(w.rest,0),
   calls:w.calls,tris:w.tris,chars:c.active+'/'+c.near+'/'+c.total,geo:j.report.scene&&j.report.scene.geometries,tex:j.report.scene&&j.report.scene.textures,prog:j.report.scene&&j.report.scene.programs,hitches:t.hitchesByClass,
   mainBusy:j.metrics.mainThreadBusy,scriptS:j.metrics.ScriptDuration,layoutS:j.metrics.LayoutDuration,styleS:j.metrics.RecalcStyleDuration,heapMB:j.metrics.heapMB,heapDelta:j.metrics.heapDeltaMB,topScripts:j.scripts.filter(s=>s.name!=='render3D'&&s.name!=='worldPre').slice(0,4).map(s=>s.name+' '+s.avg+'/'+s.max)})}
 else if(/^walk-.*\.json$/.test(f)){const j=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')),w=j.window;R.walks.push({name:f.replace(/^walk-|\.json$/g,''),movedM:j.movedM,frames:w.n,frameMs:+fx(w.avg,0),updateMs:+fx(w.upd),animMs:+fx(w.anim,2),renderSubmitMs:+fx(w.render),loadMs:+fx(w.load),hitches:j.report.totals.hitchesByClass,mainBusy:j.metrics.mainThreadBusy,
   topScripts:j.scripts.filter(s=>s.name!=='render3D'&&s.name!=='worldPre').slice(0,4).map(s=>s.name+' '+s.avg+'/'+s.max)})}
 else if(/\.cpuprofile$/.test(f))R.profiles.push(profile(path.join(dir,f)));
 else if(f==='boot.json'){const j=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));R.boot={attached:j.attached,ms:j.ms,metrics:j.metrics,assetStalls:j.report.assetStalls.sort((a,b)=>b.ms-a.ms).slice(0,12),hitchesByClass:j.report.totals.hitchesByClass,longTasks:j.report.totals.longTasks,longTaskMs:j.report.totals.longTaskMs,worstFrameMs:j.report.totals.worstMs,hitches:j.report.hitches.slice(-12)}}
 else if(f==='nav-probe.json')R.nav=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'))}
if(A.includes('--json'))console.log(JSON.stringify(R,null,1));
else{console.log('LOCATIONS (SwiftShader: fps/frame ms/rest are software-GL numbers, CPU columns are comparable)');
 for(const l of R.locations)console.log([l.name.padEnd(17),(l.room+'/f'+l.fl).padEnd(8),'fps',String(l.fps).padStart(5),'frame',String(l.frameMs).padStart(5),'upd',String(l.updateMs).padStart(6),'anim',String(l.animMs).padStart(5),'rend',String(l.renderSubmitMs).padStart(6),'load',l.loadMs,'calls',l.calls,'tri',Math.round(l.tris/1000)+'k','chars',l.chars,'geo/tex/prog',l.geo+'/'+l.tex+'/'+l.prog,'busy',l.mainBusy,'script',l.scriptS,'layout',l.layoutS,'style',l.styleS,JSON.stringify(l.hitches),'|',l.topScripts.join(' ; ')].join(' '));
 for(const w of R.walks)console.log('WALK',JSON.stringify(w));
 if(R.boot)console.log('BOOT',JSON.stringify(R.boot));
 if(R.nav)console.log('NAV',JSON.stringify({ang:R.nav.ang,from:R.nav.from,to:R.nav.to,records:R.nav.nav}));
 for(const p of R.profiles){console.log('\nPROFILE',p.file,'wall',p.wallMs,'ms busy',p.busyMs,'idle',p.idleMs,'gc',p.gcMs,'program',p.programMs);
  console.log(' self:');for(const s of p.topSelf)console.log('  ',String(s.ms).padStart(6),'ms',String(s.pct).padStart(5)+'%',s.fn);
  console.log(' inclusive:');for(const s of p.topInclusive.slice(0,TOP))console.log('  ',String(s.ms).padStart(6),'ms',String(s.pct).padStart(5)+'%',s.fn);
  console.log(' by file:',p.byFile.map(s=>s.fn+' '+s.ms).join(' | '))}}
fs.writeFileSync(path.join(dir,'aggregate.json'),JSON.stringify(R,null,1));

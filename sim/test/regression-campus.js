#!/usr/bin/env node
/* The site round the plant (assets/world/campus.glb + campus.json, tools/world/campus_gen.py, sim/campus-world.js):
   in sync with the generator, inside its draw-call / triangle / shader budget, mesh sanity, the openings of Bau 3 where the
   interior shell has its glazing, and the runtime contract (on by default, replaces the first outdoor props, clear glazing).
   Browser facts (what is actually drawn, frames) are NOT checked here: tools/qa/kit-shots.js and tools/qa/campus-shots.js.
                                                                                   node sim/test/regression-campus.js */
const fs=require('fs'),os=require('os'),path=require('path'),assert=require('assert'),crypto=require('crypto'),{execFileSync}=require('child_process');
const D=path.join(__dirname,'..','..'),G=require(path.join(D,'tools/pipeline/reactor/glb.js')),rd=f=>fs.readFileSync(path.join(D,f),'utf8');
let nOk=0;const bad=[],ok=(name,fn)=>{try{const r=fn();nOk++;console.log('  ok  '+name+(r?'  ['+r+']':''))}catch(e){bad.push(name);console.log('  FAIL '+name+'\n       '+String(e&&e.message||e).split('\n')[0])}};
const GLB=path.join(D,'assets/world/campus.glb'),J=JSON.parse(rd('assets/world/campus.json')),M=G.readGLB(GLB),N={};for(const n of M.nodes)N[n.name]=n;
const near=(a,b,e=1e-6)=>Math.abs(a-b)<=e,sha=b=>crypto.createHash('sha256').update(b).digest('hex');

ok('the committed files are what the generator makes (deterministic)',()=>{const py='/home/bio-dev/bio-release/v5.1/fable/venv/bin/python';if(!fs.existsSync(py))return 'python environment with numpy + Pillow not on this machine: NOT CHECKED';
 const t=fs.mkdtempSync(path.join(os.tmpdir(),'campus-'));try{execFileSync(py,[path.join(D,'tools/world/campus_gen.py'),'--out',t],{stdio:'pipe',timeout:240000});
  for(const f of['campus.glb','campus.json'])assert.equal(sha(fs.readFileSync(path.join(t,f))),sha(fs.readFileSync(path.join(D,'assets/world',f))),f+' differs from a fresh run of tools/world/campus_gen.py (regenerate: python tools/world/campus_gen.py)');
  return 'campus.glb '+fs.statSync(GLB).size+' bytes, sha256 '+sha(fs.readFileSync(GLB)).slice(0,12)}finally{fs.rmSync(t,{recursive:true,force:true})}});

ok('budget: one draw call per node, at most 24 nodes, 20,000 triangles, 1.5 MB',()=>{let tris=0;for(const n of M.nodes){assert.equal(n.prims.length,1,n.name+' has '+n.prims.length+' primitives');assert.equal(n.prims[0].idx.length/3,J.tris[n.name],n.name+' triangles');tris+=n.prims[0].idx.length/3}
 assert.equal(M.nodes.length,J.budget.draws);assert.equal(tris,J.budget.tris);assert.ok(M.nodes.length<=24,'draw calls '+M.nodes.length);assert.ok(tris<=20000,'triangles '+tris);assert.ok(fs.statSync(GLB).size<=1.5e6,'file '+fs.statSync(GLB).size);
 const all=[...J.nodes.site,...J.nodes.walls,...J.nodes.roof];assert.deepStrictEqual(all.slice().sort(),M.nodes.map(n=>n.name).sort(),'campus.json nodes = GLB nodes');
 assert.ok(J.nodes.walls.every(n=>/^b0w_/.test(n))&&J.nodes.roof.every(n=>/^b0r_/.test(n))&&J.nodes.site.every(n=>!/^b0[wr]_/.test(n)),'group prefixes');
 /* from inside the building the facades of Bau 3 are hidden (sim/campus-world.js): what an interior viewpoint can add */
 return M.nodes.length+' nodes ('+J.nodes.site.length+' site + '+J.nodes.roof.length+' roof + '+J.nodes.walls.length+' walls), '+tris+' triangles; interior viewpoints draw at most '+(J.nodes.site.length+J.nodes.roof.length)});

ok('two shader variants: lit = base map + normal map, unlit = base map; every primitive has vertex colours',()=>{const raw=JSON.parse((()=>{const b=fs.readFileSync(GLB),n=b.readUInt32LE(12);return b.slice(20,20+n).toString('utf8')})());
 let lit=0,unlit=0,blend=0;for(const m of raw.materials){const p=m.pbrMetallicRoughness||{},u=!!(m.extensions&&m.extensions.KHR_materials_unlit);assert.ok(p.baseColorTexture,m.name+' has no base colour map');
  assert.ok(!m.doubleSided,m.name+' is double sided');assert.ok(!m.alphaMode||m.alphaMode==='BLEND',m.name+' alphaMode '+m.alphaMode);assert.ok(!m.emissiveTexture&&!m.occlusionTexture&&!p.metallicRoughnessTexture,m.name+' has an extra map');
  if(u){unlit++;assert.ok(!m.normalTexture,m.name+': unlit with a normal map')}else{lit++;assert.ok(m.normalTexture,m.name+': lit without a normal map (would be a third variant)')}if(m.alphaMode)blend++}
 for(const me of raw.meshes)for(const p of me.primitives){for(const a of['POSITION','NORMAL','TEXCOORD_0','COLOR_0'])assert.ok(p.attributes[a]!=null,me.name+' has no '+a);assert.equal(Object.keys(p.attributes).length,4,me.name+' attributes')}
 assert.equal(J.budget.programs,2);assert.ok(blend<=1,'more than one blended material');assert.deepStrictEqual(raw.extensionsUsed,['KHR_materials_unlit']);return lit+' lit, '+unlit+' unlit, '+blend+' blended (fence)'});

ok('mesh sanity: unit normals, indices in range, nothing below the ground plane of the site, backdrop and sky are the far nodes',()=>{let worst=0,lo=Infinity;
 for(const n of M.nodes){const p=n.prims[0],cnt=p.pos.length/3;assert.equal(p.nrm.length,p.pos.length,n.name);assert.equal(p.uv.length,cnt*2,n.name);assert.equal(p.col.length,cnt*3,n.name);
  for(let i=0;i<p.idx.length;i++)assert.ok(p.idx[i]<cnt,n.name+' index');for(let i=0;i<p.nrm.length;i+=3)worst=Math.max(worst,Math.abs(Math.hypot(p.nrm[i],p.nrm[i+1],p.nrm[i+2])-1));
  for(let i=0;i<p.pos.length;i++)assert.ok(Number.isFinite(p.pos[i]),n.name+' position');if(!/^(sky|backdrop|grass)$/.test(n.name))for(let i=1;i<p.pos.length;i+=3)lo=Math.min(lo,p.pos[i]);
  for(let i=0;i<p.col.length;i++)assert.ok(p.col[i]>=0&&p.col[i]<=1,n.name+' colour')}
 assert.ok(worst<.02,'normal length off by '+worst.toFixed(3));assert.ok(lo>=-.011,'geometry '+lo.toFixed(3)+' m under the site level');assert.ok(N.sky&&N.backdrop,'sky / backdrop');return 'normals within '+worst.toFixed(4)+', lowest point '+lo.toFixed(3)+' m'});

ok('Bau 3 has its glazing where the interior shell has it (sim/art-shell.js)',()=>{const S=rd('sim/art-shell.js'),O={};for(const o of J.openings)O[o.id]=o;
 /* the interior layout, as art-shell.js builds it; the literals below must still be in that file */
 for(const lit of['const X0=-18,X1=17.75,ZB=14.72,ZF=4.78;','hole=[-16.5,-14.3,4.7,6.6]','for(let x=X0+.1;x<X1-1;x+=3.5)','gl(2.7,2.1,x+1.75,2.55,ZB-.02,Math.PI)','gl(xb-xa,1.9,(xa+xb)/2,y0+2.25,ZF-.02,Math.PI)','E0=-3.7,E1=3.7','[E0,-1.85,0,1.85,E1]','bay(0,FLY[1]-.3,.9,FLY[1]-.3)','bay(y0,f<3?FLY[f+1]-.3:18.3,y0+1.3,y0+3.2)'])
  assert.ok(S.includes(lit),'art-shell.js no longer has "'+lit+'": update tools/world/campus_gen.py and this check together');
 const FLY=[0,4.5,9,13.5],hs=[];for(let x=-18+.1;x<17.75-1;x+=3.5)hs.push([x+1.75-1.35,x+1.75+1.35]);
 assert.equal(O['hall-south'].spans.length,hs.length);hs.forEach((s,k)=>assert.ok(near(s[0],O['hall-south'].spans[k][0],1e-6)&&near(s[1],O['hall-south'].spans[k][1],1e-6),'hall window '+k));
 assert.ok(near(O['hall-south'].y0,2.55-1.05)&&near(O['hall-south'].y1,2.55+1.05),'hall window height');
 for(let f=1;f<4;f++){const y0=FLY[f]-.3,s=O['south-'+f],e=O['east-'+f];assert.ok(near(s.y0,y0+1.3)&&near(s.y1,y0+3.2)&&near(e.y0,y0+1.3)&&near(e.y1,y0+3.2),'ribbon height floor '+f);
  assert.deepStrictEqual(s.spans,[[-18,-16.5],[-14.3,17.75]],'south ribbon floor '+f);assert.ok(near(e.a0,-3.7)&&near(e.a1,3.7),'east bay floor '+f)}
 assert.ok(near(O['hall-east'].a0,-3.7)&&near(O['hall-east'].a1,3.7)&&near(O['hall-east'].y0,.9)&&near(O['hall-east'].y1,4.2),'east bay, ground floor');
 /* the outer faces stand 0.2 - 0.3 m outside the inner ones: a wall, not a sheet */
 const b=J.b0;assert.ok(b.x1-17.75>=.2&&b.x1-17.75<=.3&&b.z1-14.72>=.2&&b.z1-14.72<=.3&&-18-b.x0>=.2,'wall thickness');
 /* and the facade really is open there: no facade triangle of the wall group covers the middle of a pane */
 const hit=(px,py,pz,ax)=>{for(const k of J.nodes.walls){if(/glass|steel|detail/.test(k))continue;const p=N[k].prims[0];for(let t=0;t<p.idx.length;t+=3){const a=p.idx[t]*3,c=p.idx[t+1]*3,d=p.idx[t+2]*3,P=p.pos,u=ax==='x'?2:0;
    if(Math.abs(P[a+(ax==='x'?0:2)]-(ax==='x'?px:pz))>.02||Math.abs(P[c+(ax==='x'?0:2)]-(ax==='x'?px:pz))>.02||Math.abs(P[d+(ax==='x'?0:2)]-(ax==='x'?px:pz))>.02)continue;
    const q=[ax==='x'?pz:px,py],A=[P[a+u],P[a+1]],B=[P[c+u],P[c+1]],C=[P[d+u],P[d+1]],s=(X,Y,Z)=>(X[0]-Z[0])*(Y[1]-Z[1])-(Y[0]-Z[0])*(X[1]-Z[1]),d1=s(q,A,B),d2=s(q,B,C),d3=s(q,C,A);
    if(!((d1<0||d2<0||d3<0)&&(d1>0||d2>0||d3>0)))return k}}return ''};
 let n=0;for(const s of O['hall-south'].spans){assert.equal(hit((s[0]+s[1])/2+.4,2.55,b.z1,'z'),'','hall window is walled up');n++}
 for(const id of['hall-east','east-1','east-2','east-3']){assert.equal(hit(b.x1,(O[id].y0+O[id].y1)/2,.9,'x'),'',id+' is walled up');n++}
 for(let f=1;f<4;f++){assert.equal(hit(0.9,(O['south-'+f].y0+O['south-'+f].y1)/2,b.wing.z0,'z'),'','south-'+f+' is walled up');n++}
 /* the test itself must see walls: a pier between two hall windows, a pier of the east gable, the sill under the east bay */
 assert.notEqual(hit(-10.9,2.55,b.z1,'z'),'','the pier between two hall windows is not wall');assert.notEqual(hit(b.x1,2.5,-4.5,'x'),'','the pier of the east gable is not wall');assert.notEqual(hit(b.x1,.75,.9,'x'),'','the sill under the east bay is not wall');return n+' panes open, '+J.openings.length+' openings listed'});

ok('site data for the game side: views, walk areas and colliders keep their names and stay consistent',()=>{
 for(const v of['forecourt','gate','dock','hall_east','aerial','tankfarm','entrance','arrival','south','f1_south','f2_east']){assert.ok(Array.isArray(J.views[v])&&J.views[v].length===6,'view '+v)}
 for(const id of['hall-east','entrance','dock-gate','goods-in'])assert.ok(J.openings.some(o=>o.id===id),'opening '+id);
 assert.equal(J.version,2);assert.ok(J.walk.length>=4&&J.colliders.length>=10);
 for(const r of[...J.walk,...J.colliders]){assert.equal(r.length,4);assert.ok(r[0]<r[2]&&r[1]<r[3],'rectangle '+r)}
 /* no walk area reaches into a building or the bund (0.05 m tolerance at shared edges) */
 const cut=(a,b)=>Math.min(a[2],b[2])-Math.max(a[0],b[0])>.05&&Math.min(a[3],b[3])-Math.max(a[1],b[1])>.05,B3=[J.b0.x0,J.b0.z0,J.b0.x1,J.b0.z1];
 for(const w of J.walk){assert.ok(!cut(w,B3),'walk area '+w+' reaches into Bau 3');for(const c of J.colliders)if((c[2]-c[0])*(c[3]-c[1])>40)assert.ok(!cut(w,c),'walk area '+w+' reaches into the block '+c)}
 /* the entrance and the dock gate open onto a walk area */
 const e=J.openings.find(o=>o.id==='entrance'),d=J.openings.find(o=>o.id==='dock-gate');
 assert.ok(J.walk.some(w=>near(w[0],e.c,.01)&&w[1]<=e.a0&&w[3]>=e.a1),'entrance door has no walk area in front');assert.ok(J.walk.some(w=>near(w[2],d.c,.01)&&w[1]<=d.a0&&w[3]>=d.a1),'dock gate has no walk area in front');
 return Object.keys(J.views).length+' views, '+J.walk.length+' walk areas, '+J.colliders.length+' colliders'});

ok('the overview keeps its sight of the plant: nothing tall stands between the default orbit camera and the hall',()=>{
 /* default orbit camera (sim/scene.js) at (9, 16, 42) looking at (-1, 6.5, 0); the facades and roof of Bau 3 are hidden there. A site
    vertex may not rise above the sight line from the camera to the foot of the hall's south wall, within the width of the building. */
 const cam=[9,16,42],zf=J.b0.z1;let worst=-Infinity,who='';
 for(const k of J.nodes.site){if(/^(sky|backdrop)$/.test(k))continue;const P=N[k].prims[0].pos;for(let i=0;i<P.length;i+=3){const x=P[i],y=P[i+1],z=P[i+2];if(z<=zf+.3||z>=cam[2]-1)continue;
   const t=(z-zf)/(cam[2]-zf),xs=x-(cam[0]*t);if(xs<J.b0.x0*(1-t)-1||xs>J.b0.x1*(1-t)+1)continue;const over=y-cam[1]*t;if(over>worst){worst=over;who=k+' at '+x.toFixed(1)+', '+y.toFixed(1)+', '+z.toFixed(1)}}}
 assert.ok(worst<=.6,'site geometry '+worst.toFixed(2)+' m above the sight line: '+who);return 'nearest to the sight line: '+worst.toFixed(2)+' m ('+who+')'});

ok('runtime contract: on by default, replaces the first outdoor props, one glazing mesh that turns clear when the site is mounted',()=>{const c=rd('sim/campus-world.js'),s=rd('sim/art-shell.js'),b=rd('build.js');
 assert.ok(c.includes("get('campus')!=='0'"),'?campus=0 is the only switch');assert.ok(/function campusOld\(/.test(c)&&/function campusSlab\(/.test(c)&&/function campusFail\(/.test(c)&&/function campusVis\(/.test(c),'campusOld / campusSlab / campusFail / campusVis');
 assert.ok(c.includes('campusOld(false);campusSlab(false)')&&c.includes('artShellGlass(false)'),'a failed load puts the first props, the slab and the translucent panels back');
 assert.ok(c.includes('o.castShadow=o.receiveShadow=false'),'the site neither casts nor receives shadows (no shadow-pass cost)');assert.ok(!/new THREE\.[A-Za-z]*Light\(/.test(c),'the site adds no light');
 assert.ok(/\/\^b0w_\//.test(c)&&/\/\^b0r_\//.test(c),'walls and roof of Bau 3 are told apart by their prefixes');
 assert.ok(c.includes("o.renderOrder=o.name==='sky'?-21:-20"),'the sky dome is drawn before the valley backdrop (neither writes depth)');
 assert.ok(s.includes("BW.build(G,{shadow:false})")&&s.includes("g.name='art-shell-glass'")&&!/pl\(M\.win,/.test(s),'every pane goes into the one glazing mesh');
 assert.ok(/function artShellGlass\(on\)\{[^}]*m\.transparent=on;m\.opacity=on\?\.14:1;m\.depthWrite=!on;/.test(s),'artShellGlass switches opacity / transparent / depthWrite only');
 assert.ok(s.includes("artShellGlass(typeof campusUp==='function'&&campusUp())")&&/function campusUp\(\)\{return CAMPUS\.ok&&!!CAMPUS\.g\}/.test(c),'the shell builds clear glass only over a mounted site (also after a world rebuild)');
 {const a=c.indexOf('scene.add(G);CAMPUS.g=G;CAMPUS.ok=true'),g=c.lastIndexOf('artShellGlass(true)'),w=c.lastIndexOf("gfxWarm('campus')");assert.ok(a>0&&g>a&&w>g,'mount, then clear glass, then the warm-up of its programs (tag campus)');assert.ok(!c.includes("gfxWarm('load')")&&!/GFXW\.want/.test(c),'no deferred warm-up: the programs exist when the site is first drawn')}
 assert.ok(!/\.intensity\s*=|isLight[^)]*\)\s*o\.visible/.test(c),'the site changes no light');
 assert.ok(b.includes("process.env.BIO_CAMPUS!=='0'")&&b.includes("['CAMPUS','campus-world.js']"),'build.js carries the campus unless BIO_CAMPUS=0');
 for(const w of['Math.random','setTimeout','setInterval','Date.now','performance.now','requestAnimationFrame'])assert.ok(!c.includes(w),'campus-world.js uses '+w);return 'default on, fallback explicit'});

ok('delivery: campus.glb is a file next to the page, copied by the publisher and served from a fixed route; embedded only on request',()=>{const b=rd('build.js'),p=rd('tools/preview/publish.js'),sv=rd('tools/preview/serve.js'),c=rd('sim/campus-world.js');
 assert.ok(b.includes("if(WCAMPUS&&!assets.world_campus)lazy.world_campus='assets/world/campus.glb?v='"),'index.html / index-cdn.html carry the file URL with a content hash unless the GLB is embedded');assert.ok(b.includes("process.env.BIO_CAMPUS_EMBED==='1'"),'the GLB is embedded only with BIO_CAMPUS_EMBED=1');
 assert.ok(/return fetch\(v\)\.then\(r=>\{if\(!r\.ok\)throw new Error/.test(c),'a missing file is an explicit error (campusFail), not a silent hole');
 /* the publisher's two rules, run on sample text */
 const pr=[...p.matchAll(/\['(world|machinery)',\/(.+?)\/g\]/g)];assert.equal(pr.length,2,'publish.js: one rule each for assets/world and assets/machinery');
 const txt='"world_campus":"assets/world/campus.glb?v=0123456789","mach_reactor_hy1":"assets/machinery/reactor-hy1.glb?v=abcdef0123","x":"assets/world/../secret.glb","y":"assets/machinery/a/b.glb","z":"assets/world/other.glb"',got=[];
 for(const m of pr)for(const h of txt.matchAll(new RegExp(m[2],'g')))got.push(m[1]+'/'+h[1]);assert.deepEqual(got.sort(),['machinery/reactor-hy1.glb','world/campus.glb'],'only plain names from the two folders: '+got);
 assert.ok(p.includes("toString('latin1')!=='glTF'")&&p.includes('(hash mismatch)'),'a copied model must be a GLB and match its ?v= hash');
 /* the preview server's route */
 const rm=/const gm=\/(.+?)\/\.exec\(p\);/.exec(sv);assert.ok(rm,'serve.js has the model route');const re=new RegExp(rm[1]);
 for(const u of['/assets/world/campus.glb','/assets/machinery/reactor-hy1.glb','/assets/machinery/pump-process.glb'])assert.ok(re.test(u),u+' is served');
 for(const u of['/assets/world/../index.html','/assets/world/..glb','/assets/world/.glb','/assets/world/a/b.glb','/assets/other/campus.glb','/assets/world/Campus.GLB','/assets/world/campus.glb/','/assets/world/campus.glb%00','/assets/world/%2e%2e/x.glb','/assets/world/campus.json','/assets/world/campus.glb.bak','//assets/world/campus.glb'])assert.ok(!re.test(u),u+' must not be served');
 assert.ok(/path\.join\(cur\.real,'assets',gm\[1\],gm\[2\]\)/.test(sv),'the file path is built from the two captured, validated parts only');
 /* the builds, when they are here */
 const ex=f=>fs.existsSync(path.join(D,f));if(!ex('index.html'))return 'rules OK; index.html not built here: build content NOT CHECKED';
 /* a tracked index.html of another commit says nothing about these sources (the gate builds first) */
 {const other=(()=>{try{const m=/<meta name="bio-build" content="([0-9a-f]{7,40})/.exec(fs.readFileSync(path.join(D,'index.html'),'utf8').slice(0,4000)),c=require('child_process').execFileSync('git',['rev-parse','--short','HEAD'],{cwd:D,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();return m&&c&&m[1]!==c?m[1]:''}catch(e){return ''}})();if(other)return 'rules OK; index.html is a build of '+other+', not of this commit: build content NOT CHECKED (node build.js)'}
 const h=rd('index.html');if(/"world_campus":"data:model\/gltf-binary/.test(h)){assert.ok(h.includes('world_campus_json'),'campus.json');return 'rules OK; index.html embeds the GLB (built with BIO_CAMPUS_EMBED=1)'}
 const m=/"world_campus":"assets\/world\/campus\.glb\?v=([0-9a-f]{10})"/.exec(h);assert.ok(m,'index.html has no campus file URL (run node build.js)');assert.ok(sha(fs.readFileSync(path.join(D,'assets/world/campus.glb'))).startsWith(m[1]),'the ?v= of index.html is not the hash of assets/world/campus.glb (run node build.js)');
 assert.ok(!/"world_campus":"data:/.test(h)&&h.includes('world_campus_json'),'index.html does not embed the GLB, and carries campus.json');
 if(ex('index-offline.html')){const o=rd('index-offline.html');assert.ok(!/"world_campus":"assets\//.test(o),'the offline file must not point at a file URL');return 'rules OK; index.html fetches the file (?v='+m[1]+'), offline '+(/"world_campus":"data:/.test(o)?'embeds it (BIO_CAMPUS_EMBED=1)':'leaves it out')}
 return 'rules OK; index.html fetches the file (?v='+m[1]+')'});

/* an older preview server has no route for the file: the page must find that out without a failed request */
const okA=async(name,fn)=>{try{const r=await fn();nOk++;console.log('  ok  '+name+(r?'  ['+r+']':''))}catch(e){bad.push(name);console.log('  FAIL '+name+'\n       '+String(e&&e.message||e).split('\n')[0])}};
okA('a preview host is asked what it serves before the file is requested; an older server costs no request for the file and no change',async()=>{
 const c=rd('sim/campus-world.js'),p=rd('tools/preview/publish.js'),sv=rd('tools/preview/serve.js'),m=/function campusHost\(\)\{[\s\S]*?\.catch\(\(\)=>false\)\}/.exec(c);assert.ok(m,'campusHost not found');
 const run=async(meta,health)=>{const asked=[],doc={querySelector:q=>{assert.equal(q,'meta[name="bio-host"]');return meta==null?null:{getAttribute:()=>meta}}},
   fx=(u,o)=>{asked.push(u);if(health==='down')return Promise.reject(new Error('net'));return Promise.resolve({ok:health!=null,text:()=>Promise.resolve(health||'not found')})};
  return {can:await new Function('document','fetch',m[0]+';return campusHost()')(doc,fx),asked}};
 let r=await run(null,'x');assert.deepEqual([r.can,r.asked],[true,[]],'a host that is not a BIO preview is asked for the file directly');
 r=await run('other','x');assert.deepEqual([r.can,r.asked],[true,[]],'only the stamp "preview" counts');
 r=await run('preview','ok 0123456789abcdef');assert.deepEqual([r.can,r.asked],[false,['health']],'older server: one request to /health, none for the file');
 for(const [h,want] of[['ok 0123456789abcdef assets=world,machinery',true],['ok ab assets=machinery,world',true],['ok ab assets=world',true],['ok ab assets=machinery',false],['ok ab assets=underworld',false],['ok ab xassets=world',false],['ok ab assets=world2',false],[null,false],['down',false]]){
  r=await run('preview',h);assert.equal(r.can,want,'health "'+h+'"')}
 /* the refusal changes nothing: no prop hidden, no slab cut, no console output, the reason is kept */
 const L=c.slice(c.indexOf('function campusLoad()'),c.indexOf('{const wi=worldInit')),no=L.indexOf("if(!can){CAMPUS.loading=false;CAMPUS.off='this host does not serve assets/world yet';return null}"),hide=L.indexOf('campusOld(true);campusSlab(true);\n  return campusBytes(src)');
 assert.ok(no>0&&hide>no,'the host is asked before the first props are hidden');assert.ok(L.indexOf('campusOld(true)')>L.indexOf('if(CAMPUS.g){')&&!/console\./.test(L.slice(no,hide)),'nothing is changed or logged when the host cannot deliver');
 assert.ok(/CAMPUS\.off\|\|typeof ASSET/.test(L)&&c.includes('off:CAMPUS.off||null'),'the state is kept and reported (CAMPUSDBG.state().off)');
 /* the publisher stamps every published page, the server says what it serves, the publisher's smoke follows the same answer */
 assert.ok(p.includes('<meta name="bio-host" content="preview">')&&p.includes('no <head> in the build for the host stamp'),'publish.js stamps the page');
 assert.ok(sv.includes("Buffer.from('ok '+f.tag+' assets=world,machinery')"),'serve.js: /health names the model folders it has routes for');
 assert.ok(p.includes("if(!can(k)){late.push(k);continue}")&&p.includes('preview: WARNING the running server has no route for assets/'),'an older server is a warning in the publisher, not a rollback');
 assert.ok(!rd('build.js').includes('bio-host')&&!rd('sim/shell.html').includes('bio-host'),'a build is never stamped, only a published copy');
 return 'no stamp: file asked directly; stamp + older server: /health only; stamp + assets=world: file'}).then(()=>{
console.log(bad.length?'regression-campus: '+bad.length+' FAILED ('+bad.join('; ')+')':'regression-campus: '+nOk+' checks OK');process.exit(bad.length?1:0);});


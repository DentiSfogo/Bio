#!/usr/bin/env node
/* Material kit and exterior world: what must stay true between the generator, the manifest, the runtime module and the build.
   Node only, no browser: this proves consistency of the pipeline, never the look (look = tools/qa/kit-shots.js frames).
     node sim/test/regression-art-kit.js */
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert');
const D=path.join(__dirname,'..','..'),rd=f=>fs.readFileSync(path.join(D,f),'utf8'),ex=f=>fs.existsSync(path.join(D,f));
let nOk=0;const bad=[],ok=(name,fn)=>{try{const r=fn();nOk++;console.log('  ok  '+name+(r?'  ['+r+']':''))}catch(e){bad.push(name);console.log('  FAIL '+name+'\n       '+String(e&&e.message||e).split('\n')[0])}};
const kit=rd('sim/art-kit.js'),campus=rd('sim/campus-world.js'),M=JSON.parse(rd('assets/env/kit.json')),m=/const KIT_SET=(\{.*?\});/.exec(kit);
assert.ok(m,'KIT_SET literal in sim/art-kit.js');const SET=new Function('return '+m[1])();

ok('every material set of the runtime has its maps on disk, as real WebP files, and is in the manifest',()=>{let n=0,bytes=0;
 for(const k of Object.keys(SET)){const e=M.materials[k];assert.ok(e,k+' is not in assets/env/kit.json');
  for(const mp of e.maps){const f='assets/env/kit_'+k+'_'+mp+'.webp';assert.ok(ex(f),f+' is missing');const b=fs.readFileSync(path.join(D,f));assert.ok(b.slice(0,4).toString()==='RIFF'&&b.slice(8,12).toString()==='WEBP',f+' is not a WebP file');n++;bytes+=b.length}
  assert.ok(e.maps.includes('n')&&e.maps.includes('orm'),k+' has a normal map and an ORM map')}
 assert.strictEqual(bytes,M.bytes,'bytes on disk = bytes in the manifest (regenerate with tools/env/make_textures.py)');assert.ok(bytes<=400*1024,'kit under 400 kB ('+bytes+')');return n+' maps, '+Math.round(bytes/1024)+' kB'});

ok('the roughness the runtime divides by is the mean of the texture (the material keeps the roughness the scene gave it)',()=>{const r=[];
 for(const k of Object.keys(SET)){const[a,b]=M.materials[k].roughness;assert.ok(SET[k].g>=a-.005&&SET[k].g<=b+.005,k+': g '+SET[k].g+' outside the texture range '+a+'..'+b);
  assert.deepStrictEqual(SET[k].tile.map(Number),M.materials[k].tile.map(Number),k+': tile size in metres');r.push(k+' '+SET[k].g)}return r.join(', ')});

ok('physically plausible: a surface is a metal or it is not; no mirror, nothing glassy',()=>{for(const[k,e]of Object.entries(M.materials)){assert.ok(e.metalness===0||e.metalness>=.9,k+' metalness '+e.metalness);
  assert.ok(e.roughness[0]>=.18,k+' is polished to '+e.roughness[0]+' (limit 0.18: brushed steel, not chrome)');if(e.metalness===0)assert.ok(e.roughness[0]>=.3,k+' dielectric roughness '+e.roughness[0]+' under 0.30 reads as wet or glassy')}
 return 'lowest roughness '+Math.min(...Object.values(M.materials).map(e=>e.roughness[0]))});

ok('no clock, no random numbers, no timers in the art modules; the kit can be switched off',()=>{for(const[n,s]of[['art-kit.js',kit],['campus-world.js',campus]])for(const w of['Math.random','setTimeout','setInterval','Date.now','performance.now','requestAnimationFrame'])assert.ok(!s.includes(w),n+' uses '+w);
 assert.ok(kit.includes("get('kit');if(v==='0')KIT.on=false"),'?kit=0 switches the kit off');assert.ok(campus.includes("get('campus')!=='0'"),'the campus is on unless ?campus=0 (owner 2026-12-10: the exterior must show in the default build)');return '?kit=0, ?campus=0'});

ok('the build carries the kit and the campus (BIO_CAMPUS=0 leaves the campus out)',()=>{const b=rd('build.js'),sh=rd('sim/shell.html');assert.ok(b.includes("['ART_KIT','art-kit.js']")&&sh.includes('/*ART_KIT*/'),'module ART_KIT wired');assert.ok(b.includes("['CAMPUS','campus-world.js']")&&sh.includes('/*CAMPUS*/'),'module CAMPUS wired');
 assert.ok(b.includes("process.env.BIO_CAMPUS!=='0'"),'the campus is in the build unless BIO_CAMPUS=0');
 if(!ex('index.html'))return 'index.html not built here: embedding NOT CHECKED';const h=rd('index.html');for(const k of Object.keys(SET))assert.ok(h.includes('kit_'+k+'_n'),'index.html has no kit_'+k+'_n (run node build.js)');{const other=(()=>{try{const m=/<meta name="bio-build" content="([0-9a-f]{7,40})/.exec(fs.readFileSync(path.join(D,'index.html'),'utf8').slice(0,4000)),c=require('child_process').execFileSync('git',['rev-parse','--short','HEAD'],{cwd:D,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();return m&&c&&m[1]!==c?m[1]:''}catch(e){return ''}})();if(!other)assert.ok(h.includes('world_campus_json')&&h.includes('assets/world/campus.glb?v='),'index.html has no campus data or file URL (run node build.js)')}return 'index.html has all '+Object.keys(SET).length+' sets and the campus'});

ok('the world archive manifest matches the campus files in the tree',()=>{const A=JSON.parse(rd('assets/world/ARCHIVE.json')),sha=f=>crypto.createHash('sha256').update(fs.readFileSync(path.join(D,f))).digest('hex');let n=0;
 for(const f of['campus.glb','campus.json','campus-plan.png']){const e=A.files.find(x=>x.file.endsWith(f));assert.ok(e,f+' is not in ARCHIVE.json');assert.strictEqual(e.sha256,sha('assets/world/'+f),f+' changed after the archive was built (python3 tools/world/archive.py build)');n++}
 const sp=A.files.filter(x=>/splat/.test(x.kind||''));assert.ok(sp.length>=2,'both Marble worlds are archived');assert.ok(A.files.every(x=>/^[0-9a-f]{64}$/.test(x.sha256)&&x.bytes>0),'every file has a hash and a size');return A.files.length+' files, '+n+' campus files in sync, '+sp.length+' splats'});

ok('campus data for the game side: every viewpoint and collider is a finite number, triangle count as built',()=>{const C=JSON.parse(rd('assets/world/campus.json')),flat=[...C.colliders,...C.walk,...Object.values(C.views)].flat();assert.ok(flat.every(Number.isFinite),'finite numbers');
 const t=Object.values(C.tris).reduce((a,b)=>a+b,0);assert.ok(t<=60000,'triangles '+t);return Object.keys(C.tris).length+' draw calls, '+t+' triangles, '+C.colliders.length+' colliders, '+Object.keys(C.views).length+' viewpoints'});

console.log('regression-art-kit: '+(bad.length?bad.length+' FAILED, ':'')+nOk+(bad.length?' ok':' checks OK'));process.exit(bad.length?1:0);

#!/usr/bin/env node
/* Paid-asset inventory (owner 2026-12-10 "recover every existing paid asset"). Deterministic, read-only.
   1. Parses every job row of bio-ops/CREDITS.md (date | job ids | model | purpose | quote | charged | status | cumulative).
   2. Finds local files that carry each job id (in file names or in text/JSON metadata) under the asset roots.
   3. Reads GLB structure (named nodes, meshes, materials, triangles, size) without three.js.
   4. Marks integration: is the file (or its basename) referenced by build.js, sim/*.js, sim/shell.html or tools/preview?
   Output: docs/ASSET-INVENTORY.md (concise table; quality/placement columns are filled by the lead's visual review)
           + /home/bio-dev/bio-release/v5.1/assets/inventory.json (raw).
   node tools/assets/inventory.js [--roots a,b,c] */
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const ROOT=path.resolve(__dirname,'../..'),OUTJ='/home/bio-dev/bio-release/v5.1/assets/inventory.json',OUTM=path.join(ROOT,'docs/ASSET-INVENTORY.md');
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d};
const ROOTS=(arg('--roots','')||[path.join(ROOT,'assets'),path.join(ROOT,'bio-ops'),'/home/bio-dev/BIO-Fable/assets','/home/bio-dev/BIO-Fable/fable','/home/bio-dev/bio-release/v5.1','/home/bio-dev/bio-release/scenario','/home/bio-dev/BIO-Fable/tools'].join(',')).split(',').filter(d=>fs.existsSync(d));
/* 1. ledger rows */
const led=fs.readFileSync(path.join(ROOT,'bio-ops/CREDITS.md'),'utf8').split('\n');
const jobs=[];for(const l of led){if(!/^\|/.test(l)||!/job_[A-Za-z0-9]+/.test(l))continue;const c=l.split('|').map(s=>s.trim());
 const ids=(c[2].match(/job_[A-Za-z0-9]+/g)||[]);const charged=parseFloat((c[6]||'').replace(/[^0-9.]/g,''));
 jobs.push({date:c[1],ids,model:c[3],purpose:c[4],charged:isNaN(charged)?null:charged,status:c[7]||'',files:[]})}
/* 2. files carrying a job id: names + text metadata (grep -rlF over text files) */
const allIds=[...new Set(jobs.flatMap(j=>j.ids))];const idFile=path.join(require('os').tmpdir(),'bio-inv-ids.txt');fs.writeFileSync(idFile,allIds.join('\n'));
const hits={};const add=(id,f)=>{(hits[id]=hits[id]||new Set()).add(f)};
for(const r of ROOTS){let out='';try{out=execFileSync('grep',['-rlF','-f',idFile,'--include=*.json','--include=*.md','--include=*.txt','--include=*.log','--include=*.csv',r],{maxBuffer:64<<20}).toString()}catch(e){out=(e.stdout||'').toString()}
 for(const f of out.split('\n').filter(Boolean)){const t=fs.readFileSync(f,'utf8');for(const id of allIds)if(t.includes(id))add(id,f)}
 let names='';try{names=execFileSync('find',[r,'-type','f'],{maxBuffer:64<<20}).toString()}catch(e){}
 for(const f of names.split('\n'))for(const id of allIds)if(f.includes(id))add(id,f)}
/* metadata files point at their payloads: siblings with the same stem or files named inside the JSON */
const payloadExt=/\.(glb|gltf|blend|spz|ply|splat|bin|png|webp|jpg|jpeg|ktx2|mp3|ogg|wav|fbx)$/i;
function payloads(f){const o=new Set();if(payloadExt.test(f))o.add(f);if(/\.json$/i.test(f)){try{const t=fs.readFileSync(f,'utf8');for(const m of t.matchAll(/["']([^"']+\.(?:glb|gltf|blend|spz|ply|splat|png|webp|jpg|ktx2|mp3|ogg|wav))["']/gi)){const p=path.isAbsolute(m[1])?m[1]:path.resolve(path.dirname(f),m[1]);if(fs.existsSync(p))o.add(p)}}catch(e){}
  const stem=f.replace(/\.json$/i,'');for(const e of['.glb','.blend','.spz','.png','.webp','.jpg'])if(fs.existsSync(stem+e))o.add(stem+e)}return o}
/* 3. GLB structure */
function glb(f){try{const b=fs.readFileSync(f);if(b.readUInt32LE(0)!==0x46546c67)return null;const jl=b.readUInt32LE(12),j=JSON.parse(b.slice(20,20+jl).toString());
 let tris=0;for(const m of j.meshes||[])for(const p of m.primitives||[]){const a=p.indices!=null?j.accessors[p.indices]:j.accessors[p.attributes.POSITION];tris+=Math.round((a?a.count:0)/3)}
 const named=(j.nodes||[]).map(n=>n.name).filter(n=>n&&!/^(Object|mesh|node|geometry)_?\d*$/i.test(n));
 return {nodes:(j.nodes||[]).length,named:named.length,names:named.slice(0,40),meshes:(j.meshes||[]).length,materials:(j.materials||[]).length,textures:(j.textures||[]).length,skins:(j.skins||[]).length,anims:(j.animations||[]).length,tris,ext:j.extensionsUsed||[]}}catch(e){return {error:String(e).slice(0,80)}}}
/* 4. integration references */
const refSrc=['build.js','sim/shell.html',...fs.readdirSync(path.join(ROOT,'sim')).filter(f=>f.endsWith('.js')).map(f=>'sim/'+f),...(fs.existsSync(path.join(ROOT,'tools/preview'))?fs.readdirSync(path.join(ROOT,'tools/preview')).map(f=>'tools/preview/'+f):[])]
 .map(f=>{try{return fs.readFileSync(path.join(ROOT,f),'utf8')}catch(e){return ''}}).join('\n');
const integ=f=>{if(/p1-materials\/([a-z_]+)\//.test(f)&&refSrc.includes(f.match(/p1-materials\/([a-z_]+)\//)[1]))return 'referenced';const b=path.basename(f),inRepo=f.startsWith(ROOT+'/');const rel=inRepo?path.relative(ROOT,f):null;return refSrc.includes(b)||(rel&&refSrc.includes(rel))?'referenced':inRepo?'in repo, unreferenced':'outside repo'};
const kb=f=>{try{return Math.round(fs.statSync(f).size/1024)}catch(e){return 0}};
/* explicit purpose -> files map (downloads are named by content, not by job id). SA = Scenario downloads, A = optimised game assets. */
const GMP={floor_epoxy:'floor',wall_panel:'wall',ceiling_panel:'ceil',grille_perforated:'grille',door_laminate:'door'};
const SA='/home/bio-dev/bio-release/v5.1/scenario-assets/',A=ROOT+'/assets/',RL='/home/bio-dev/bio-release/v5.1/';
const MAP=[[/floor_epoxy|wall_panel|stainless_brushed|powdercoat_grey|rubber_black|hdpe_white|drum_blue|ceiling_panel|grille_perforated|door_laminate/,j=>{const m=j.purpose.match(/(floor_epoxy|wall_panel|stainless_brushed|powdercoat_grey|rubber_black|hdpe_white|drum_blue|ceiling_panel|grille_perforated|door_laminate)/)[1];return [SA+'p1-materials/'+m+'/basecolor.png',...(GMP[m]?[A+'gmp_'+GMP[m]+'_c.jpg',A+'gmp_'+GMP[m]+'_n.jpg']:[])]}],
 [/weighing terminal/,()=>[SA+'hero/terminal.glb',A+'props/wb101_terminal.glb']],[/bench scale/,()=>[SA+'hero/scale.glb',A+'props/wb101_scale.glb']],
 [/downflow weighing booth/,()=>[SA+'hero/booth.glb',A+'props/wb101_booth.glb']],[/drum \+ stainless trolley/,()=>[SA+'hero/drum_trolley.glb',A+'props/wb101_drum.glb']],
 [/label printer/,()=>[SA+'hero/label_printer.glb',A+'props/wb101_printer.glb']],[/vibratory feeder/,()=>[SA+'hero/feeder.glb',A+'props/wb101_feeder.glb']],
 [/reflection panorama/,()=>[SA+'world/wb1-reflection-pano.jpg']],[/concept A/,()=>[SA+'ui/tablet-concept-A-light.jpg']],[/concept B/,()=>[SA+'ui/tablet-concept-B-graphite.jpg']],
 [/icon sheet/,()=>[SA+'ui/icon-sheet-A.png']],[/ISA-101 reactor/,()=>[SA+'ui/hmi-ref-reactor-dcs.jpg']],[/HMI reference: weighing/,()=>[SA+'ui/hmi-ref-weighing-terminal.jpg']],
 [/UI kit design board/,()=>[SA+'ui/ui-kit-board-A.jpg']],[/key art/,()=>[SA+'keyart/wb1-keyart.jpg',SA+'keyart/garderobe-keyart.jpg']],
 [/WB1 world v2|isPa/,()=>[SA+'world/wb1-marble-pano-500k.spz',RL+'world-archive/marble/wb1-marble-pano-500k.spz']],[/Scenario World WB1 from key art/,()=>[SA+'world/wb1-marble-500k.spz',RL+'world-archive/marble/wb1-marble-500k.spz']],
 [/point at label/,()=>[SA+'anim/alex_point_cartwheel.glb']],[/agree\/approve/,()=>[SA+'anim/alex_approve_meshy25.glb']],[/Alex walk loop/,()=>[SA+'anim/alex_walk_uthana.glb']],
 [/Alex idle/,()=>[SA+'anim/alex_idle_uthana.glb']],[/explaining gesture/,()=>[SA+'anim/alex_explain_uthana.glb']],[/Slice target stills/,()=>[RL+'slice/targets/t1-entrance.jpg',RL+'slice/targets/t7-tablet.jpg']],
 [/Alex body pilot mesh/,()=>[RL+'fable/scenario/alex-tripo.glb']],[/Alex body pilot \(Fable/,()=>[RL+'fable/scenario']],[/reactor 4-view reference/,()=>[RL+'m2/reactor-ref']],
 [/jacketed reactor/,()=>[RL+'m2/reactor-gen/reactor.glb',RL+'m2/reactor-gen/reactor.blend','/tmp/claude-1003/s/023881550824/scratchpad/wt-reactor/assets/props/reactor.glb']],
 [/SFX|sound|scanner|alarm|feeder fine|key press/i,()=>fs.readdirSync(SA+'sfx').map(x=>SA+'sfx/'+x).slice(0,3)]];
const refN=p=>{const b=path.basename(p);return refSrc.includes(b)};
for(const j of jobs){const fs1=new Set();for(const [re,fn] of MAP)if(re.test(j.purpose+' '+j.model)){for(const p of fn(j))if(fs.existsSync(p))fs1.add(p)}
 /* job-id metadata hits are listed as evidence (j.meta) but not expanded to payloads: one manifest lists every job */
 j.files=[...fs1].map(f=>({f,kb:kb(f),integ:integ(f),glb:/\.glb$/i.test(f)?glb(f):undefined}));
 j.meta=[...new Set(j.ids.flatMap(id=>[...(hits[id]||[])]))].filter(f=>!payloadExt.test(f)).slice(0,6)}
fs.mkdirSync(path.dirname(OUTJ),{recursive:true});fs.writeFileSync(OUTJ,JSON.stringify({at:new Date().toISOString(),roots:ROOTS,jobs},null,1));
/* markdown */
const short=f=>f.replace('/home/bio-dev/BIO-Professional/','').replace('/home/bio-dev/bio-release/v5.1/','rel/').replace('/home/bio-dev/BIO-Fable/','fable/');
const st=j=>{const fl=j.files;if(!fl.length)return 'NO LOCAL FILE';if(fl.some(x=>x.integ==='referenced'))return 'INTEGRATED';if(fl.some(x=>x.integ==='in repo, unreferenced'))return 'in repo, not loaded';return 'local only'};
let md='# Paid asset inventory\n\nGenerated by `node tools/assets/inventory.js` ('+new Date().toISOString().slice(0,16)+' UTC) from bio-ops/CREDITS.md + local files. Raw: '+OUTJ+'.\nStatus is mechanical (file found / referenced by the build). Quality and placement come from the lead\'s in-game visual review (column Review).\n\n';
const sum={};for(const j of jobs){const s=st(j);sum[s]=(sum[s]||0)+(j.charged||0)}
md+='CU by status: '+Object.entries(sum).map(([k,v])=>k+' '+v).join(' · ')+' · ledger rows '+jobs.length+'\n\n| Date | Model | Purpose | CU | Status | Key files (kB · GLB nodes/named/tris) | Review |\n|---|---|---|---|---|---|---|\n';
for(const j of jobs){const fl=j.files.sort((a,b)=>(b.integ==='referenced')-(a.integ==='referenced')||b.kb-a.kb).slice(0,3).map(x=>short(x.f)+' '+x.kb+'kB'+(x.glb&&!x.glb.error?' · '+x.glb.nodes+'/'+x.glb.named+'/'+x.glb.tris:'')+(x.integ==='referenced'?' ✔':'')).join('<br>');
 md+=`| ${j.date} | ${j.model.slice(0,34)} | ${j.purpose.slice(0,70).replace(/\|/g,'/')} | ${j.charged??'—'} | ${st(j)} | ${fl||'—'} | |\n`}
fs.writeFileSync(OUTM,md);
console.log('rows',jobs.length,'· CU',jobs.reduce((s,j)=>s+(j.charged||0),0),'·',JSON.stringify(sum),'· md',OUTM);

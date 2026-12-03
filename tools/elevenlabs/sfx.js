#!/usr/bin/env node
/* ElevenLabs Sound Effects pipeline for Operator Training (same ledger and quota guard as the voices, see ingest.js).
   Spec files: tools/elevenlabs/sfx/*.json = [{code, prompt, seconds?, loop?, where, trigger, priority}]
     code     [a-z0-9_]+ : the existing sound name it replaces (ASSET.snd_<code>, assets/audio/manifest.json) or a new name
     prompt   English SFX prompt: one concrete sound, texture, space ("close-mic", "large concrete hall"); no visual words
   Per effect (single generation coordinator only):
     node tools/elevenlabs/sfx.js next <N>             -> JSON array of specs still to generate (priority order)
     node tools/elevenlabs/sfx.js check <spec.json>    -> SKIP | RECOVER <flow> <session> | GO   (exit 3 = quota reached)
     creative_generate_in_flow {node_type:'sfx', model_id:'eleven_text_to_sound_v3', prompt, flow_id, generations_count:1}
     node tools/elevenlabs/sfx.js pending <spec.json>  (spec + session_id, credits)
     creative_get_flow_run_status ... then add generation_id, url (content_url) to the spec file
     node tools/elevenlabs/sfx.js ingest <spec.json>   -> master outside the repo, game file assets/audio/el/<code>.mp3, manifest
     node tools/elevenlabs/sfx.js verify
   Game file: mono (positional sounds go through PannerNodes), 44.1 kHz, 64 kbit/s, loudness -20 LUFS (the mixer sets the level);
   loops get a 40 ms fade at both ends so the seam does not click. */
const fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process');
const ROOT=path.join(__dirname,'..','..'),OUT=path.join(ROOT,'assets','audio','el'),SPEC=path.join(__dirname,'sfx'),LEDGER=(process.env.VO_LEDGER||'/home/bio-dev/bio-release/el-ledger.jsonl') /* private: account flow/session ids stay out of the public repo */;
const MASTER=process.env.VO_MASTER||'/home/bio-dev/bio-release/vo-master';
const CEILING=32000; /* V2 (2026-12-03): hard stop 32,000 of the 40,000 monthly credits = 8,000 kept as correction reserve; never buy or trigger overage (same as ingest.js) */
const MODEL='eleven_text_to_sound_v3';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const rd=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const ledger=()=>fs.existsSync(LEDGER)?fs.readFileSync(LEDGER,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l)):[];
const append=e=>fs.appendFileSync(LEDGER,JSON.stringify(Object.assign({t:new Date().toISOString()},e))+'\n');
const manPath=path.join(OUT,'manifest.json');
const manifest=()=>fs.existsSync(manPath)?rd(manPath):{about:'ElevenLabs Sound Effects for Operator Training (generated offline, synthetic; not recordings of real equipment). See LICENSES.md.',sfx:{}};
const keyOf=s=>sha([MODEL,s.prompt,s.seconds||'',s.loop?'loop':''].join('|')).slice(0,16);
function spec(f){const s=rd(f);if(!/^[a-z0-9_]+$/.test(s.code||''))throw new Error('bad code '+s.code);if(!s.prompt)throw new Error('prompt required');s.key=keyOf(s);s.lcode='sfx_'+s.code;return s}
function spent(){const seen=new Set();let tot=0;for(const e of ledger()){if(!e.session_id||!e.credits||seen.has(e.session_id))continue;seen.add(e.session_id);tot+=e.credits}return tot}
function specs(){const out=[];if(!fs.existsSync(SPEC))return out;for(const f of fs.readdirSync(SPEC).filter(f=>f.endsWith('.json')).sort())for(const s of rd(path.join(SPEC,f)))out.push(Object.assign({file:f},s));return out}
const done=()=>new Set(ledger().filter(e=>e.status==='ingested'&&e.category==='sfx').map(e=>e.code+'|'+e.key));
const [cmd,arg]=process.argv.slice(2);
if(cmd==='next'){const d=done(),seen=new Set(),todo=[];for(const s of specs()){if(seen.has(s.code)){console.error('duplicate sfx code '+s.code+' ('+s.file+')');process.exit(1)}seen.add(s.code);if(!d.has('sfx_'+s.code+'|'+keyOf(s)))todo.push(s)}
 todo.sort((a,b)=>(a.priority||3)-(b.priority||3));console.log(JSON.stringify(todo.slice(0,+arg||10),null,1));console.error(todo.length+' effects still to generate');process.exit(0)}
if(cmd==='check'){const s=spec(arg),L=ledger().filter(e=>e.code===s.lcode);
 const ok=L.filter(e=>e.status==='ingested'&&e.key===s.key).pop();if(ok){console.log('SKIP',ok.generation_id);process.exit(0)}
 const ing=new Set(L.filter(e=>e.status==='ingested').map(e=>e.session_id)),p=L.filter(e=>e.status==='pending'&&e.key===s.key&&!ing.has(e.session_id)).pop();
 if(p){console.log('RECOVER',p.flow_id,p.session_id);process.exit(0)}
 const t=spent();if(t+60>CEILING){console.log('QUOTA',t,'>',CEILING);process.exit(3)}console.log('GO',MODEL,'spent',t);process.exit(0)}
if(cmd==='pending'){const s=spec(arg);if(!s.session_id||!s.credits)throw new Error('pending needs session_id and credits');
 append({status:'pending',code:s.lcode,category:'sfx',model:MODEL,key:s.key,flow_id:s.flow_id,session_id:s.session_id,credits:s.credits});console.log('PENDING',s.lcode);process.exit(0)}
if(cmd==='ingest'){const s=spec(arg);for(const k of['url','generation_id','session_id','credits'])if(!s[k])throw new Error('ingest needs '+k);
 fs.mkdirSync(OUT,{recursive:true});fs.mkdirSync(MASTER,{recursive:true});const raw=path.join(MASTER,'sfx_'+s.code+'__'+s.generation_id+'.mp3');
 cp.execFileSync('curl',['-sS','--fail','-o',raw,s.url]);
 const head=fs.readFileSync(raw).subarray(0,3);if(!(head[0]===0x49&&head[1]===0x44&&head[2]===0x33)&&!(head[0]===0xff&&(head[1]&0xe0)===0xe0))throw new Error('download is not an mp3');
 const rawDur=+cp.execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',raw],{encoding:'utf8'}).trim();
 const af=['loudnorm=I=-20:TP=-1.5:LRA=11'];if(s.loop)af.push('afade=t=in:d=0.04','afade=t=out:st='+Math.max(0,rawDur-0.04).toFixed(3)+':d=0.04');
 const out=path.join(OUT,s.code+'.mp3'),tmp=out+'.tmp.mp3';
 cp.execFileSync('ffmpeg',['-v','error','-y','-i',raw,'-af',af.join(','),'-ac','1','-ar','44100','-b:a','64k','-map_metadata','-1',tmp]);fs.renameSync(tmp,out);
 const secs=+cp.execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',out],{encoding:'utf8'}).trim(),buf=fs.readFileSync(out);
 const m=manifest();m.sfx[s.code]={prompt:s.prompt,loop:!!s.loop,where:s.where||'',trigger:s.trigger||'',seconds:Math.round(secs*100)/100,bytes:buf.length,sha256:sha(buf),model:MODEL,credits:s.credits,generation_id:s.generation_id,session_id:s.session_id,created:new Date().toISOString().slice(0,10)};
 const so={};for(const k of Object.keys(m.sfx).sort())so[k]=m.sfx[k];m.sfx=so;fs.writeFileSync(manPath,JSON.stringify(m,null,1)+'\n');
 append({status:'ingested',code:s.lcode,category:'sfx',model:MODEL,key:s.key,session_id:s.session_id,generation_id:s.generation_id,credits:s.credits,seconds:Math.round(secs*100)/100,sha256:sha(buf)});
 console.log('INGESTED sfx',s.code,(buf.length/1024).toFixed(1)+' kB',secs.toFixed(2)+' s','| spent',spent(),'of',CEILING);process.exit(0)}
if(cmd==='verify'){const m=manifest();let bad=0;for(const [c,e] of Object.entries(m.sfx)){const f=path.join(OUT,c+'.mp3');if(!fs.existsSync(f)){console.log('MISSING',c);bad++;continue}if(sha(fs.readFileSync(f))!==e.sha256){console.log('HASH',c);bad++}}
 console.log(bad?'FAIL':'OK',Object.keys(m.sfx).length,'effects');process.exit(bad?1:0)}
console.log('usage: sfx.js next <N> | check|pending|ingest <spec.json> | verify');process.exit(2);

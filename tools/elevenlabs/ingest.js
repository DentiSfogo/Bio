#!/usr/bin/env node
/* ElevenLabs voice pipeline for Operator Training: budget guard, crash-safe ledger, download, loudness, transcode, manifest.
   Only ONE generation coordinator may call ElevenLabs. Per line it runs:
     node tools/elevenlabs/ingest.js check <meta.json>    -> prints SKIP | RECOVER <flow_id> <session_id> | GO     (exit 3 = quota reached: do NOT generate)
     (creative_generate_speech, generations_count 1, flow_id from cast.json)
     node tools/elevenlabs/ingest.js pending <meta.json>  -> ledger entry 'pending' right after the generation started (needs session_id, credits)
     (creative_get_flow_run_status until completed)
     node tools/elevenlabs/ingest.js ingest <meta.json>   -> needs url (content_url, used once, never stored), generation_id, duration, words
   Other commands:
     node tools/elevenlabs/ingest.js budget               -> credits spent per category, ceiling, remaining
     node tools/elevenlabs/ingest.js verify               -> every manifest line has its file, sha256 and metadata (exit 1 otherwise)
   meta.json: {code, character, prompt, sub, kind?, scene?, model?, category:'casting'|'dialogue'|'sfx'|'stt'|'extras', flow_id?, session_id?, generation_id?, credits?, duration?, words?, url?}
     code   : [a-z0-9_]+ ; existing game lines keep their code (SPR code or 'v'+FNV of the German text, see tools/voice/lines.js)
     prompt : exact text sent to ElevenLabs (may contain v4 audio tags [warmly] and IPA /.../)
     sub    : subtitle = exactly the words spoken, without tags
   Files: tools/elevenlabs/ledger.jsonl (append-only), assets/voice/el/<code>.mp3 + manifest.json (game), masters outside the repo
   in /home/bio-dev/bio-release/vo-master/ (untouched downloads, for re-processing without spending credits again).
   Signed download URLs are never written to disk. */
const fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process');
const ROOT=path.join(__dirname,'..','..'),EL=path.join(ROOT,'assets','voice','el'),LEDGER=(process.env.VO_LEDGER||'/home/bio-dev/bio-release/el-ledger.jsonl') /* private: account flow/session ids stay out of the public repo */;
const MASTER=process.env.VO_MASTER||'/home/bio-dev/bio-release/vo-master';
const CAST=JSON.parse(fs.readFileSync(path.join(__dirname,'cast.json'),'utf8'));
/* Owner budget, 2026-12-03: whole plan quota allowed, no purchases/overage. V2 brief: keep a correction reserve -> hard stop at 32,000 of 40,000 credits.
   Hard stop at the plan quota (Starter: 40,000 credits per month) so that nothing is bought and no overage is ever triggered.
   Categories are kept for reporting only. */
const BUDGET={ceiling:32000,cats:['casting','dialogue','sfx','stt','extras']};
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const rd=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const ledger=()=>fs.existsSync(LEDGER)?fs.readFileSync(LEDGER,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l)):[];
const append=e=>fs.appendFileSync(LEDGER,JSON.stringify(Object.assign({t:new Date().toISOString()},e))+'\n');
const manPath=path.join(EL,'manifest.json');
const manifest=()=>fs.existsSync(manPath)?rd(manPath):{about:'ElevenLabs voice lines for Operator Training (synthetic voices, generated offline; see LICENSES.md).',lines:{}};
function meta(f){const m=rd(f);if(!/^[a-z0-9_]+$/.test(m.code||''))throw new Error('bad code '+m.code);
 const c=CAST.characters[m.character];if(!c)throw new Error('unknown character '+m.character);
 if(!m.prompt||!m.sub)throw new Error('prompt and sub are required');
 m.model=m.model||CAST.default_model;m.voice_id=c.voice_id;m.voice_name=c.voice_name;m.kind=m.kind||c.kind;m.category=m.category||'dialogue';
 if(!BUDGET.cats.includes(m.category))throw new Error('bad category '+m.category);
 m.key=sha([m.character,m.voice_id,m.model,m.prompt].join('|')).slice(0,16);return m}
/* credits spent or committed: every started generation counts once (pending or ingested), keyed by session */
function spent(){const by={},seen=new Set();let tot=0;for(const e of ledger()){if(!e.session_id||!e.credits||seen.has(e.session_id))continue;seen.add(e.session_id);tot+=e.credits;by[e.category]=(by[e.category]||0)+e.credits}return {tot,by}}
const estimate=m=>Math.ceil(m.prompt.length*(/flash|turbo/.test(m.model)?0.5:1))+5;
const cmd=process.argv[2],arg=process.argv[3];
if(cmd==='check'){const m=meta(arg),L=ledger().filter(e=>e.code===m.code);
 const done=L.filter(e=>e.status==='ingested'&&e.key===m.key).pop();if(done){console.log('SKIP',done.generation_id);process.exit(0)}
 const ingestedSessions=new Set(L.filter(e=>e.status==='ingested').map(e=>e.session_id));
 const pend=L.filter(e=>e.status==='pending'&&e.key===m.key&&!ingestedSessions.has(e.session_id)).pop();if(pend){console.log('RECOVER',pend.flow_id,pend.session_id);process.exit(0)}
 const s=spent(),est=estimate(m);
 if(s.tot+est>BUDGET.ceiling){console.log('QUOTA total',s.tot,'+',est,'>',BUDGET.ceiling);process.exit(3)}
 console.log('GO',m.voice_id,m.model,'est',est,'credits; spent',s.tot);process.exit(0)}
if(cmd==='pending'){const m=meta(arg);if(!m.session_id||!m.credits)throw new Error('pending needs session_id and credits');
 append({status:'pending',code:m.code,character:m.character,voice_id:m.voice_id,model:m.model,key:m.key,category:m.category,flow_id:m.flow_id,session_id:m.session_id,credits:m.credits});console.log('PENDING',m.code,m.session_id);process.exit(0)}
if(cmd==='ingest'){const m=meta(arg);for(const k of['url','generation_id','session_id','credits'])if(!m[k])throw new Error('ingest needs '+k);
 fs.mkdirSync(EL,{recursive:true});fs.mkdirSync(MASTER,{recursive:true});
 const raw=path.join(MASTER,m.code+'__'+m.generation_id+'.mp3');
 cp.execFileSync('curl',['-sS','--fail','-o',raw,m.url]);
 const head=fs.readFileSync(raw).subarray(0,3);if(!(head[0]===0x49&&head[1]===0x44&&head[2]===0x33)&&!(head[0]===0xff&&(head[1]&0xe0)===0xe0))throw new Error('download is not an mp3');
 const out=path.join(EL,m.code+'.mp3'),tmp=out+'.tmp.mp3';
 /* game file: loudness -18 LUFS (one speech level for all characters), mono, 48 kHz, 64 kbit/s (contract §7) (V2: clarity first, owner found the voice hard to understand); no trimming, so word timestamps stay valid */
 /* two-pass loudnorm (measure, then linear gain) so every clip lands on -18 LUFS; single pass drifts ~1 LU on 10 s clips */
 const ln=cp.spawnSync('ffmpeg',['-hide_banner','-nostats','-i',raw,'-af','loudnorm=I=-18:TP=-1.5:LRA=11:print_format=json','-f','null','-'],{encoding:'utf8'}).stderr;
 const J=JSON.parse(ln.slice(ln.lastIndexOf('{'),ln.lastIndexOf('}')+1));
 const af='loudnorm=I=-18:TP=-1.5:LRA=11:measured_I='+J.input_i+':measured_TP='+J.input_tp+':measured_LRA='+J.input_lra+':measured_thresh='+J.input_thresh+':offset='+J.target_offset+':linear=true';
 cp.execFileSync('ffmpeg',['-v','error','-y','-i',raw,'-af',af,'-ac','1','-ar','48000','-b:a','64k','-map_metadata','-1',tmp]);
 fs.renameSync(tmp,out);
 const secs=+cp.execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',out],{encoding:'utf8'}).trim();
 const buf=fs.readFileSync(out);
 /* word timings without audio tags: "[short", "pause]" and dashes are dropped */
 const words=[];let inTag=false;for(const w of(m.words||[])){const t=String(w.text||'');if(inTag){if(t.includes(']'))inTag=false;continue}if(t.startsWith('[')){if(!t.includes(']'))inTag=true;continue}if(/^[—–-]+$/.test(t)||w.type&&w.type!=='word')continue;words.push([t,Math.round(w.start*100)/100,Math.round(w.end*100)/100])}
 const man=manifest();man.lines[m.code]={character:m.character,name:CAST.characters[m.character].name,voice_id:m.voice_id,voice_name:m.voice_name,model:m.model,kind:m.kind,scene:m.scene||'',text:m.prompt,sub:m.sub,seconds:Math.round(secs*100)/100,bytes:buf.length,sha256:sha(buf),words,credits:m.credits,generation_id:m.generation_id,session_id:m.session_id,flow_id:m.flow_id,created:new Date().toISOString().slice(0,10)};
 const sorted={};for(const k of Object.keys(man.lines).sort())sorted[k]=man.lines[k];man.lines=sorted;fs.writeFileSync(manPath,JSON.stringify(man,null,1)+'\n');
 append({status:'ingested',code:m.code,character:m.character,voice_id:m.voice_id,model:m.model,key:m.key,category:m.category,flow_id:m.flow_id,session_id:m.session_id,generation_id:m.generation_id,credits:m.credits,seconds:Math.round(secs*100)/100,sha256:sha(buf)});
 const s=spent();console.log('INGESTED',m.code,(buf.length/1024).toFixed(1)+' kB',secs.toFixed(2)+' s','words',words.length,'| spent',s.tot,'of',BUDGET.ceiling);
 console.log('NOTICE STT: never transcribe with connect_from = the TTS node (it only echoes the prompt). For an independent check upload the FILE: node tools/elevenlabs/stt.js prep '+m.code+' ; then record the result with node tools/elevenlabs/stt.js record '+m.code+' <result.json>');process.exit(0)}
if(cmd==='budget'){const s=spent();console.log(JSON.stringify({spent:s.tot,by:s.by,ceiling:BUDGET.ceiling,remaining:BUDGET.ceiling-s.tot}));process.exit(0)}
if(cmd==='verify'){const man=manifest();let bad=0,n=0,secs=0,bytes=0;for(const [code,e] of Object.entries(man.lines)){n++;const f=path.join(EL,code+'.mp3');
  if(!fs.existsSync(f)){console.log('MISSING',code);bad++;continue}const b=fs.readFileSync(f);if(sha(b)!==e.sha256){console.log('HASH',code);bad++}
  if(!e.sub||!e.character||!CAST.characters[e.character]){console.log('META',code);bad++}secs+=e.seconds;bytes+=b.length}
 for(const f of fs.existsSync(EL)?fs.readdirSync(EL):[]){const m=f.match(/^([a-z0-9_]+)\.mp3$/);if(m&&!man.lines[m[1]]){console.log('ORPHAN',f);bad++}}
 console.log((bad?'FAIL':'OK'),n,'lines',Math.round(secs)+' s',(bytes/1048576).toFixed(2)+' MB');process.exit(bad?1:0)}
console.log('usage: ingest.js check|pending|ingest <meta.json> | budget | verify');process.exit(2);

#!/usr/bin/env node
/* Independent speech-to-text check of generated voice lines (ElevenLabs Scribe), with word error rate against the subtitle.
   IMPORTANT: a transcription node wired (connect_from) to a TTS node does NOT listen to the audio: it echoes the TTS prompt and
   alignment (tags like "[warmly]" come back as words). The audio FILE must be uploaded and transcribed:
     node tools/elevenlabs/stt.js prep <code>      -> name, mime_type, file_size for creative_create_asset_upload + the curl PUT command
     (creative_create_asset_upload -> curl PUT -> creative_finalize_asset_upload {asset_id, flow_id} -> creative_transcribe_audio
      {model_id:'eleven_scribe_v1', flow_id, connect_from:[uploaded node_id]} -> creative_get_flow_run_status)
     node tools/elevenlabs/stt.js record <code> <result.json>   result.json = {text, language_code, session_id, credits}
       -> word error rate vs manifest sub, verdict, appends tools/elevenlabs/stt.jsonl and the credits to ledger.jsonl
     node tools/elevenlabs/stt.js report            -> summary of all checks (exit 1 if any verdict is not ok)
   Rejected as echo (not recorded as a check): transcript containing "[" or "]". */
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','..'),EL=path.join(ROOT,'assets','voice','el'),STT=path.join(__dirname,'stt.jsonl'),LEDGER=(process.env.VO_LEDGER||'/home/bio-dev/bio-release/el-ledger.jsonl') /* private: account flow/session ids stay out of the public repo */;
const man=()=>JSON.parse(fs.readFileSync(path.join(EL,'manifest.json'),'utf8'));
const tok=s=>String(s).toLowerCase().replace(/ß/g,'ss').replace(/[–—-]/g,' ').replace(/[^\p{L}\p{N}\s]/gu,' ').split(/\s+/).filter(Boolean);
function wer(ref,hyp){const r=tok(ref),h=tok(hyp),d=Array.from({length:r.length+1},(_,i)=>[i]);for(let j=1;j<=h.length;j++)d[0][j]=j;
 for(let i=1;i<=r.length;i++)for(let j=1;j<=h.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(r[i-1]===h[j-1]?0:1));
 return r.length?d[r.length][h.length]/r.length:0}
const [cmd,code,file]=process.argv.slice(2);
if(cmd==='prep'){const f=path.join(EL,code+'.mp3');if(!fs.existsSync(f)){console.error('no file '+f);process.exit(1)}
 console.log(JSON.stringify({name:'stt-'+code+'.mp3',mime_type:'audio/mpeg',file_size:fs.statSync(f).size,file:f}));
 console.log("curl -sS --fail -X PUT -H 'Content-Type: audio/mpeg' --data-binary @"+f+" '<upload_url>' -o /dev/null -w '%{http_code}\\n'");process.exit(0)}
if(cmd==='record'){const e=man().lines[code];if(!e){console.error('unknown code '+code);process.exit(1)}const r=JSON.parse(fs.readFileSync(file,'utf8'));
 if(/[\[\]]/.test(r.text||'')){console.error('REJECTED: transcript contains audio tags -> it is an echo of the TTS prompt, not a transcription of the file. Upload the mp3 and transcribe the uploaded node.');process.exit(2)}
 const w=Math.round(wer(e.sub,r.text)*1000)/1000,lang=r.language_code||'',ok=w<=0.1&&(!lang||lang==='deu'||lang==='de');
 const rec={t:new Date().toISOString(),code,character:e.character,transcript:r.text,lang,wer:w,verdict:ok?'ok':'check: wer '+w+(lang&&lang!=='deu'?' lang '+lang:''),credits:r.credits||0};
 fs.appendFileSync(STT,JSON.stringify(rec)+'\n');
 if(r.session_id&&r.credits)fs.appendFileSync(LEDGER,JSON.stringify({t:rec.t,status:'stt',code,character:e.character,category:'stt',session_id:r.session_id,credits:r.credits})+'\n');
 console.log(rec.verdict.toUpperCase().startsWith('OK')?'OK':'CHECK',code,'wer',w,'lang',lang||'?');process.exit(0)}
if(cmd==='report'){const L=fs.existsSync(STT)?fs.readFileSync(STT,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l)):[];const valid=L.filter(x=>!/[\[\]]/.test(x.transcript||''));
 const bad=valid.filter(x=>x.verdict!=='ok'),chars=[...new Set(valid.map(x=>x.character))];
 console.log(valid.length+' independent checks ('+(L.length-valid.length)+' echo entries ignored), characters: '+chars.join(','));
 for(const x of bad)console.log('CHECK',x.code,x.character,x.verdict,'|',x.transcript);
 if(valid.length)console.log('mean WER',Math.round(valid.reduce((s,x)=>s+(x.wer||0),0)/valid.length*1000)/1000);process.exit(bad.length?1:0)}
console.log('usage: stt.js prep <code> | record <code> <result.json> | report');process.exit(2);

#!/usr/bin/env node
/* Voice script validator and batch planner for the ElevenLabs pipeline (Operator Training).
     node tools/elevenlabs/script-check.js            -> validates tools/elevenlabs/script/*.json, prints totals (exit 1 on errors)
     node tools/elevenlabs/script-check.js next <N>   -> JSON array of the next N lines to generate (priority order, not yet ingested
                                                         with the same character+voice+model+prompt), each ready for ingest.js
     node tools/elevenlabs/script-check.js codes      -> code -> {file, character, sub} map (used by tests)
   Script entry: {code?, match?, by_speaker?, character, kind?, scene, prompt, sub, priority, model?}
     code        explicit id [a-z0-9_]+ (scripted lines, e.g. lc_intro_1) or an existing game code (SPR code / 'v'+FNV)
     match       exact German text the game passes to the voice system: code = vxCode(match)   (same function as sim/audio.js)
     by_speaker  with match: code = vxCode(character+'|'+match), so the same sentence can be voiced by different colleagues (voSay)
     character   key of tools/elevenlabs/cast.json
     prompt      text sent to ElevenLabs (eleven_v4 tags allowed: [warmly] [short pause] ...; IPA between slashes)
     sub         subtitle = exactly the spoken words, no tags, no IPA
     priority    1 = first playable milestone, 2 = main guided path, 3 = everything else */
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {vxCode}=require('../../sim/audio.js');
const DIR=path.join(__dirname,'script'),CAST=JSON.parse(fs.readFileSync(path.join(__dirname,'cast.json'),'utf8'));
const LEDGER=(process.env.VO_LEDGER||'/home/bio-dev/bio-release/el-ledger.jsonl') /* private: account flow/session ids stay out of the public repo */;
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
/* words that must never be heard or read in the German game (Italian residue) */
const IT=/\b(il|della|delle|questo|quello|anche|perché|allora|grazie|buongiorno|lotto|reparto|fase|controllo)\b/i;
function load(){const out=[],err=[];if(!fs.existsSync(DIR))return {out,err};
 for(const f of fs.readdirSync(DIR).filter(f=>f.endsWith('.json')).sort()){let arr;try{arr=JSON.parse(fs.readFileSync(path.join(DIR,f),'utf8'))}catch(e){err.push(f+': '+e.message);continue}
  if(!Array.isArray(arr)){err.push(f+': top level must be an array');continue}
  arr.forEach((e,i)=>{const at=f+'#'+i+(e.code?' '+e.code:'');const c=CAST.characters[e.character];
   if(!c)err.push(at+': unknown character '+e.character);
   let code=e.code;if(e.match){code=vxCode(e.by_speaker?e.character+'|'+e.match:e.match);if(e.code&&e.code!==code)err.push(at+': code does not match vxCode(match)')}
   if(!code||!/^[a-z0-9_]+$/.test(code))err.push(at+': missing/bad code');
   if(!e.prompt||!e.sub)err.push(at+': prompt and sub required');
   const sub=String(e.sub||''),pr=String(e.prompt||'');
   if(/[\[\]\/]/.test(sub))err.push(at+': sub contains tags or IPA');
   if(/ß/.test(sub+pr))err.push(at+': ß (Swiss Standard German uses ss)');
   if(IT.test(sub))err.push(at+': Italian word in sub');
   if(pr.length>320)err.push(at+': prompt longer than 320 characters ('+pr.length+')');
   if(![1,2,3].includes(e.priority))err.push(at+': priority must be 1, 2 or 3');
   if(e.kind&&!['near','radio','pa'].includes(e.kind))err.push(at+': kind must be near|radio|pa');
   out.push({file:f,code,character:e.character,kind:e.kind||(c&&c.kind)||'near',scene:e.scene||'',prompt:pr,sub,priority:e.priority||3,model:e.model||CAST.default_model,match:e.match||null,by_speaker:!!e.by_speaker})})}
 const seen={};for(const l of out){if(seen[l.code])err.push('duplicate code '+l.code+' in '+seen[l.code]+' and '+l.file);else seen[l.code]=l.file}
 return {out,err}}
const keyOf=l=>sha([l.character,CAST.characters[l.character].voice_id,l.model,l.prompt].join('|')).slice(0,16);
function done(){const s=new Set();if(fs.existsSync(LEDGER))for(const ln of fs.readFileSync(LEDGER,'utf8').split('\n').filter(Boolean)){const e=JSON.parse(ln);if(e.status==='ingested')s.add(e.code+'|'+e.key)}return s}
const {out,err}=load(),cmd=process.argv[2];
if(cmd==='next'){if(err.length){console.error(err.join('\n'));process.exit(1)}const n=+process.argv[3]||10,d=done();
 const todo=out.filter(l=>!d.has(l.code+'|'+keyOf(l))).sort((a,b)=>a.priority-b.priority);
 console.log(JSON.stringify(todo.slice(0,n).map(l=>({code:l.code,character:l.character,kind:l.kind,scene:l.scene,prompt:l.prompt,sub:l.sub,model:l.model,category:'dialogue'})),null,1));
 console.error(todo.length+' lines still to generate, '+todo.reduce((s,l)=>s+l.prompt.length,0)+' characters');process.exit(0)}
if(cmd==='codes'){const m={};for(const l of out)m[l.code]={file:l.file,character:l.character,sub:l.sub,kind:l.kind};console.log(JSON.stringify(m));process.exit(err.length?1:0)}
const by={},byf={};let ch=0;for(const l of out){by[l.character]=(by[l.character]||0)+l.prompt.length;byf[l.file]=(byf[l.file]||0)+1;ch+=l.prompt.length}
const d=done(),left=out.filter(l=>!d.has(l.code+'|'+keyOf(l)));
console.log(out.length+' lines, '+ch+' prompt characters; still to generate: '+left.length+' ('+left.reduce((s,l)=>s+l.prompt.length,0)+' chars)');
console.log('by file',JSON.stringify(byf));console.log('chars by character',JSON.stringify(by));
if(err.length){console.log('ERRORS ('+err.length+'):\n'+err.join('\n'));process.exit(1)}console.log('OK');

#!/usr/bin/env node
/* Collects the German lines that the guided demo path speaks, and gives each one a stable code.
     node tools/voice/lines.js            -> prints a summary (count, characters, estimated seconds)
     require('./lines.js').collect()      -> [{code,kind,text,src}]
   Codes: colleague radio lines keep their SPR code (start_1, isp_fail_2 ...). Every other line gets
   'v' + FNV-1a(32 bit) of the normalised German text, the same function that sim/audio.js (vxCode) uses at run time:
   the game finds a recording by hashing the text it is about to speak, so changing a sentence in the source
   retires its recording automatically (the game falls back to the device voice) and `gen.js` renders the new one.
   Nothing is read from the network; the lines come from the source files of this repository. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','..'),SIM=path.join(ROOT,'sim');
const rd=f=>fs.readFileSync(path.join(SIM,f),'utf8');
const norm=s=>String(s).replace(/\s+/g,' ').trim();
const fnv=s=>{let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return h>>>0};
const vxCode=text=>'v'+fnv(norm(text)).toString(16).padStart(8,'0');
/* the spoken form drops the step prefix ("B3 · ") that only the subtitle shows */
const spoken=text=>norm(text).replace(/^[A-Z]{1,4}\d+ · /,'');

/* Text actually sent to the speech engine: units, tag names and abbreviations written out the way an operator says them.
   (The subtitle and the code keep the original text.) */
const SPELL=w=>w.split('').join(' ');
const tts=text=>{let s=norm(text);
 s=s.replace(/\b(p)-(Nitrophenol|Aminophenol)/g,'para-$2').replace(/Pd\/C/g,'Palladium auf Kohle')
  .replace(/O₂/g,'O zwei').replace(/H₂/g,'H zwei').replace(/N₂/g,'N zwei')
  .replace(/(\d) ?°C/g,'$1 Grad Celsius').replace(/°C/g,'Grad Celsius')
  .replace(/(\d)\s?[–]\s?(\d)/g,'$1 bis $2')
  .replace(/(\d) ?kg\b/g,'$1 Kilogramm').replace(/(\d) ?min\b/g,'$1 Minuten')
  .replace(/\b1 ?h(?![\wäöüÄÖÜß])/g,'1 Stunde').replace(/(\d) ?h(?![\wäöüÄÖÜß])/g,'$1 Stunden')
  .replace(/\bbarg\b/g,'bar Überdruck').replace(/\brpm\b/g,'Umdrehungen pro Minute')
  .replace(/×/g,' mal ').replace(/→/g,' nach ').replace(/(\d) ?%/g,'$1 Prozent')
  .replace(/\b([A-Z]{1,3})-(\d\d)(\d\d)\b/g,'$1 $2 $3')
  .replace(/\b(IPC|HPLC|QC|QA|PSA|LMRA|HMI|DCS|LEL|OOS|LOD|CS|SOP|GDP)\b/g,w=>SPELL(w))
  .replace(/\b([A-Z]{1,3})(\d{1,2})\b/g,(m,a,n)=>SPELL(a)+' '+n);
 return s.replace(/\s+/g,' ').trim()};

/* split the arguments of the call that starts at src[i] === '(' ; returns [argsText[], endIndex] */
function args(src,i){const out=[];let depth=0,cur='',q=null,k=i;for(;k<src.length;k++){const c=src[k];
  if(q){cur+=c;if(c==='\\'){cur+=src[++k];continue}if(c===q)q=null;continue}
  if(c==="'"||c==='"'||c==='`'){q=c;cur+=c;continue}
  if(c==='('||c==='['||c==='{'){depth++;if(depth>1)cur+=c;continue}
  if(c===')'||c===']'||c==='}'){depth--;if(depth===0){out.push(cur);return [out,k]}cur+=c;continue}
  if(c===','&&depth===1){out.push(cur);cur='';continue}cur+=c}return [out,k]}
const lits=expr=>{const r=[],re=/'((?:[^'\\]|\\.)*)'/g;let m;while((m=re.exec(expr)))r.push(new Function('return \''+m[1]+'\'')());return r};
const calls=(src,name)=>{const r=[],re=new RegExp('\\b'+name+'\\(','g');let m;while((m=re.exec(src))){const [a]=args(src,m.index+name.length);r.push(a)}return r};
const isGerman=s=>/[a-zA-Z]{3}/.test(s)&&s.length>8;

function collect(){const L=[],seen=new Set(),add=(kind,text,src)=>{text=spoken(text);if(!isGerman(text))return;const code=vxCode(text);if(seen.has(code))return;seen.add(code);L.push({code,kind,text,src})};

 /* 1. colleagues on the radio: SPR table, standard German (4th field) */
 {const v=rd('voices.js'),i=v.indexOf('const SPR='),j=v.indexOf('const SPV=');const arr=new Function('return '+v.slice(i+10,j).trim().replace(/;$/,''))();
  for(const l of arr)if(!seen.has(l[0])){seen.add(l[0]);L.push({code:l[0],kind:'radio',text:norm(l[4]),src:'sim/voices.js SPR'})}}

 /* 2. Alex (trainer): uxSay literals in all sources (German = 2nd argument; ternaries give both variants) */
 for(const f of fs.readdirSync(SIM).filter(x=>x.endsWith('.js'))){const src=rd(f);
  for(const a of calls(src,'uxSay')){if(a.length<2)continue;for(const s of lits(a[1]))add('alex',s,'sim/'+f+' uxSay')}}
 /* demo walk-through (UXD.steps): ['target','German text'] */
 {const u=rd('ux.js'),i=u.indexOf('const UXD='),j=u.indexOf('function uxDemoStop');const blk=u.slice(i,j);
  const re=/\['([A-Za-z0-9:_-]+)','((?:[^'\\]|\\.)*)'\]/g;let m;while((m=re.exec(blk)))add('alex',new Function('return \''+m[2]+'\'')(),'sim/ux.js UXD')}
 /* voice test button of the Audio panel */
 add('alex','Stimmtest. Eins, zwei, drei.','sim/corp.js Audio panel');

 /* 3. step introductions: uxStepIntro speaks  t(step.op) + '. ' + WHY[step][1] */
 {const code=['i18n.js','i18n2.js','engine.js','steps.js','dcs.js','guide.js'].map(rd).join('\n')+';\nLANG="de";({ST,WHY,t})';
  const r=vm.runInNewContext(code,{console,performance:{now:()=>0},document:{},window:{},localStorage:{getItem:()=>null}});
  r.STEP_IDS=r.ST.map(s=>s.id);
  for(const s of r.ST){const w=r.WHY[s.id];add('alex',s.id+' · '+r.t(s.op)+(w?'. '+w[1]:''),'step '+s.id)}}

 /* 4. loudspeaker announcements and shift feedback (cpPA / PA_POOL / cpFeedback) */
 {const c=rd('corp.js');for(const a of calls(c,'cpPA')){if(a.length>=2)for(const s of lits(a[1]))add('pa',s,'sim/corp.js cpPA')}
  const i=c.indexOf('const PA_POOL='),j=c.indexOf('const PA_ICO');const re=/\['((?:[^'\\]|\\.)*)','((?:[^'\\]|\\.)*)'\]/g;let m;const blk=c.slice(i,j);while((m=re.exec(blk)))add('pa',new Function('return \''+m[2]+'\'')(),'sim/corp.js PA_POOL');
  add('pa','Lautsprechertest: dies ist eine Testdurchsage.','sim/corp.js Audio panel');
  const fi=c.indexOf('const open='),fj=c.indexOf(';\n',fi);for(const a of calls(c.slice(fi,fj),'acL'))if(a.length>=2)for(const s of lits(a[1]))add('alex',s,'sim/corp.js cpFeedback')}

 /* 5. radio messages from the control room / QA (shiftRadio) whose German text is a plain literal */
 for(const f of fs.readdirSync(SIM).filter(x=>x.endsWith('.js'))){const src=rd(f);
  for(const a of calls(src,'shiftRadio')){if(a.length<3)continue;const de=a[2].trim();if(/^'((?:[^'\\]|\\.)*)'$/.test(de))add('radio',lits(de)[0],'sim/'+f+' shiftRadio')}}
 return L}

module.exports={collect,vxCode,spoken,norm,fnv,tts};
if(require.main===module){const L=collect(),by={};let ch=0;for(const l of L){by[l.kind]=(by[l.kind]||0)+1;ch+=l.text.length}
 console.log(L.length+' lines',JSON.stringify(by),ch+' characters, about '+Math.round(ch/14)+' s of speech');
 if(process.argv.includes('--list'))for(const l of L)console.log(l.code,l.kind,l.text.length,l.text.slice(0,70))}

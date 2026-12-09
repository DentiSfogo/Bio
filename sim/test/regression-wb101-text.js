/* WB-101 training text regression (V5.1 M1): every next() key and every outcome code parsed from sim/wb101.js has German
   text; no ß, no Italian markers, no real names; voice ids unique; UI length limits; debrief placeholders are score fields.
                                                                            node sim/test/regression-wb101-text.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const D=path.join(__dirname,'..');
const SRC=fs.readFileSync(path.join(D,'wb101.js'),'utf8');
const ctx={console};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(D,'wb101.js'),'utf8')+';'+fs.readFileSync(path.join(D,'wb101-text.js'),'utf8')+';this.X={WBTXT,wb101Create};',ctx);
const W=JSON.parse(JSON.stringify(Object.assign({},ctx.X.WBTXT,{fill:0,debriefKey:0}))),wb101Create=ctx.X.wb101Create;W.fill=ctx.X.WBTXT.fill;W.debriefKey=ctx.X.WBTXT.debriefKey;
let n=0;const ok=(name,fn)=>{fn();n++;console.log('  ok  '+name)};

/* ---- parse the controller source ---- */
function strings(s){const o=[],re=/'([^'\\]*)'/g;let m;while((m=re.exec(s)))o.push(m[1]);return o}
function callArgs(src,start){ /* start = index after '(' ; returns top-level args, respecting strings and nesting */
 const a=[];let d=0,q=null,cur='';
 for(let i=start;i<src.length;i++){const c=src[i];
  if(q){cur+=c;if(c==='\\'){cur+=src[++i]}else if(c===q)q=null;continue}
  if(c==="'"||c==='"'||c==='`'){q=c;cur+=c;continue}
  if('([{'.includes(c)){d++;cur+=c;continue}
  if(')]}'.includes(c)){if(d===0){a.push(cur);return a}d--;cur+=c;continue}
  if(c===','&&d===0){a.push(cur);cur='';continue}
  cur+=c}
 throw new Error('unbalanced call')}
function outcomeCodes(){
 const out=new Set(),add=e=>{for(const s of strings(e)){
  if(s==='feed_'){['coarse','fine'].forEach(r=>out.add('feed_'+r))}
  else if(s==='fault_'){['draft','signal','cleared'].forEach(r=>out.add('fault_'+r))}
  else if(/^[a-z]+(_[a-z]+)*$/.test(s))out.add(s)}};
 let m;const reR=/\bR\(/g;while((m=reR.exec(SRC))){const a=callArgs(SRC,m.index+2);if(a.length>=2)add(a[1])}
 const reS=/\bsysEvent\(/g;while((m=reS.exec(SRC))){const a=callArgs(SRC,m.index+9);if(a.length>=2)add(a[1])}
 return out}
function nextKeys(){
 const i=SRC.indexOf('function next(){'),j=SRC.indexOf('function hint()'),body=SRC.slice(i,j),out=new Set();
 const re=/return\s+([^;]*?)(?:;|\}\s*$)/g;let m;
 for(const seg of body.split(';')){const k=seg.indexOf('return ');if(k<0)continue;for(const s of strings(seg.slice(k)))if(!['off','ok'].includes(s))out.add(s)}
 return out}
const CODES=outcomeCodes(),KEYS=nextKeys();

console.log('WB-101 text');
const GOLD_KEYS=['ppe','hood','precheck','equipment','viewLabel','label','secondCheck','placeContainer','tare','start','dose','remove','settle','confirmWeight','applyLabel','secondVisum','review','reportDeviation','awaitReview','ack','clearCause','done'];
ok('parser sees every known next() key and plausible outcome codes',()=>{
 assert.deepEqual([...KEYS].sort(),GOLD_KEYS.slice().sort());
 for(const c of['accepted','label_mismatch_missed','weight_out_of_tolerance','feed_coarse','fault_draft','active','cleared','hood_off_precheck_void','session_closed'])assert.ok(CODES.has(c),c);
 assert.ok(CODES.size>=50,'codes '+CODES.size)});

const isText=t=>typeof t==='string'&&t.trim().length>=3;
ok('every next() key has title, alex, hint',()=>{for(const k of KEYS){const e=W.next[k];assert.ok(e,'next.'+k);for(const f of['title','alex','hint'])assert.ok(isText(e[f]),'next.'+k+'.'+f)}
 for(const k of Object.keys(W.next))assert.ok(KEYS.has(k),'unknown next key '+k)});
ok('every outcome code has text; no stale codes',()=>{for(const c of CODES)assert.ok(isText(W.outcome[c]),'outcome.'+c);
 for(const c of Object.keys(W.outcome))assert.ok(CODES.has(c),'stale outcome '+c)});
ok('critical wording exists for every outcome that can be critical and says so plainly',()=>{
 for(const c of['precheck_missed_defect','label_mismatch_missed','weight_out_of_tolerance','independent_second_check_required','second_visum_interlock']){
  assert.ok(CODES.has(c));assert.match(W.outcomeCritical[c]||'',/^Kritischer Fehler/,c)}
 for(const c of Object.keys(W.outcomeCritical))assert.ok(CODES.has(c),c)});
ok('rejections explain what to do (not a bare refusal)',()=>{
 const rej=[...CODES].filter(c=>/interlock|invalid|required|not_|false_|missed|out_of|rejected|occupied|empty|^running$|^role$|no_active|no_unreported|ppe_required/.test(c));
 for(const c of rej)assert.ok(W.outcome[c].length>=30,c+' too short: '+W.outcome[c])});

/* ---- structure ---- */
ok('module, sop, deviation, exam, debrief, glossary are complete',()=>{
 for(const f of['title','goal','duration'])assert.ok(isText(W.module[f]),'module.'+f);
 assert.ok(W.module.prerequisites.length>=1&&W.module.objectives.length>=4);
 assert.equal(W.sop.id,'SOP-SIM-WB-101');assert.match(W.sop.label,/synthetisch/i);
 assert.deepEqual(W.sop.ppe.length>=3,true);
 assert.deepEqual(W.sop.precheck.map(p=>p.id),['status','cal','zero','hood']);
 assert.deepEqual(W.sop.identity.map(p=>p.id),['material','lot','status','expiry']);
 assert.deepEqual(W.sop.steps.map(s=>s.n),W.sop.steps.map((s,i)=>i+1));
 const order=GOLD_KEYS.filter(k=>W.sop.steps.some(s=>s.key===k));
 let last=-1;for(const s of W.sop.steps){assert.ok(isText(s.title)&&isText(s.text));assert.ok(KEYS.has(s.key),s.key);const i=GOLD_KEYS.indexOf(s.key);assert.ok(i>=last,'SOP order at '+s.n);last=i}
 for(const k of['ppe','hood','precheck','equipment','viewLabel','secondCheck','placeContainer','tare','start','dose','confirmWeight','applyLabel','secondVisum','review'])assert.ok(W.sop.steps.some(s=>s.key===k),'sop step '+k);
 assert.match(JSON.stringify(W.sop),/Vier-Augen-Prinzip|Zweitkontrolle/);
 assert.ok(W.deviation.reasons.length>=3&&isText(W.deviation.reviewer.answer)&&isText(W.deviation.correction)&&isText(W.deviation.capa));
 for(const f of['reviewer','correction','capa'])assert.match(JSON.stringify(W.deviation[f]),/[Ss]imuliert/,'deviation.'+f+' labelled');
 assert.ok(W.exam.briefing.length>=4);assert.match(W.exam.briefing.join(' '),/keine Hinweise/);assert.match(W.exam.briefing.join(' '),/nicht durch andere Punkte ausgleichen/);
 for(const k of['passed','failedCritical','incomplete']){const d=W.debrief[k];assert.ok(isText(d.title)&&isText(d.summary)&&d.details.length>=1&&isText(d.next),k)}
 for(const t of['Tara','Netto','Brutto','Toleranz','Vier-Augen-Prinzip','Abweichung','CAPA','Batch Record','Signalqualität'])assert.ok(W.glossary.some(g=>g.term===t&&isText(g.text)),t)});
ok('simulated people are labelled; order data matches the controller',()=>{
 const s=wb101Create({}),o=s.cfg.order;
 assert.match(W.sop.order,new RegExp(o.id));assert.match(W.sop.order,new RegExp(o.lot));assert.match(W.sop.order,/2500,0 g/);assert.match(W.sop.order,/5,0 g/);
 assert.match(W.module.goal,/2500,0 g/);assert.match(W.module.goal,new RegExp(o.id));
 assert.equal(s.cfg.people.reviewer,W.deviation.reviewer.name);
 assert.match(W.next.secondCheck.alex,/simuliert/);assert.match(W.next.secondVisum.alex,/simuliert/)});
ok('debrief placeholders are score fields only and the picker follows the score',()=>{
 const sc=wb101Create({}).score();
 for(const f of W.scoreFields)assert.ok(f in sc,'score field '+f);
 for(const k of Object.keys(W.debrief)){const txt=[W.debrief[k].summary,...W.debrief[k].details,W.debrief[k].next].join(' ');
  for(const m of txt.matchAll(/\{(\w+)\}/g))assert.ok(W.scoreFields.includes(m[1]),k+' uses {'+m[1]+'}');
  assert.ok(!/\{\w+\}/.test(W.fill(txt,sc)),k+' unfilled')}
 assert.equal(W.debriefKey({complete:true,critical:0}),'passed');assert.equal(W.debriefKey({complete:true,critical:2}),'failedCritical');
 assert.equal(W.debriefKey({complete:false,critical:0}),'incomplete');assert.equal(W.debriefKey({complete:false,critical:3}),'incomplete');
 assert.equal(W.debriefKey(sc),'incomplete');
 assert.match(W.fill(W.debrief.failedCritical.summary,{critical:2,percent:40,milestones:4,of:9}),/2 kritische/)});

/* ---- voice manifest ---- */
ok('voice manifest: unique ids wb_*, one line per next() key, text equals Alex line',()=>{
 const ids=W.voice.map(v=>v.id);assert.equal(new Set(ids).size,ids.length,'duplicate voice id');
 for(const v of W.voice){assert.match(v.id,/^wb_[A-Za-z0-9_]+$/);assert.ok(isText(v.text));assert.ok(v.text.length<=260,v.id+' long');assert.ok(!/\{|\}/.test(v.text),v.id+' placeholder')}
 for(const k of KEYS){const v=W.voice.find(x=>x.id==='wb_'+k);assert.ok(v,'voice '+k);assert.equal(v.text,W.next[k].alex)}});

/* ---- language and UI hygiene over every string ---- */
function allStrings(o,out=[]){if(typeof o==='string')out.push(o);else if(Array.isArray(o))o.forEach(x=>allStrings(x,out));else if(o&&typeof o==='object')Object.values(o).forEach(x=>allStrings(x,out));return out}
const ALL=allStrings(W),BLOB=' '+ALL.join(' \n ')+' ';
ok('no ß, no Italian marker words, no real chemical or company names',()=>{
 assert.ok(!BLOB.includes('ß'),'contains ß');
 const IT=[' il ',' della ',' dello ',' delle ',' con ',' non ',' che ',' una ',' sono ','Pesata','pesatura','lotto','Bilancia','Materiale','Tolleranza','Taratura','Operatore','Controllo','Grazie','Prego','Cominciamo','Peso '];
 for(const w of IT)assert.ok(!BLOB.includes(w),'Italian marker «'+w+'»');
 const REAL=['Lonza','Sartorius','Mettler','Toledo','Pfizer','Roche','Novartis','Merck','Sigma','Aldrich','Bayer','Sanofi','Ethanol','Natriumchlorid','Glucose','Paracetamol','Ibuprofen','Aspirin','Kochsalz','Methanol','Aceton','Hamilton'];
 for(const w of REAL)assert.ok(!new RegExp(w,'i').test(BLOB),'real name '+w)});
ok('UI lengths: title <= 48, hint <= 140, alex <= 260, outcomes <= 220',()=>{
 for(const k of KEYS){const e=W.next[k];assert.ok(e.title.length<=48,k+' title '+e.title.length);assert.ok(e.hint.length<=140,k+' hint '+e.hint.length);assert.ok(e.alex.length<=260,k+' alex '+e.alex.length)}
 for(const s of W.sop.steps)assert.ok(s.title.length<=48,'sop title '+s.n);
 for(const [c,t] of Object.entries(W.outcome))assert.ok(t.length<=220,c+' '+t.length);
 for(const [c,t] of Object.entries(W.outcomeCritical))assert.ok(t.length<=220,c+' '+t.length);
 for(const d of Object.values(W.debrief))assert.ok(d.title.length<=48)});
ok('no leftover template or placeholder tokens outside the debrief',()=>{
 for(const t of ALL)assert.ok(!/TODO|FIXME|lorem|undefined|\[object/i.test(t),t);
 for(const [c,t] of Object.entries(W.outcome))assert.ok(!/\{/.test(t),c)});
ok('guided and exam: exam text carries no hint of the next step',()=>{
 const ex=W.exam.briefing.join(' ');for(const k of KEYS)assert.ok(!ex.includes(W.next[k].hint),'exam briefing leaks '+k)});
console.log('\n'+n+' passed');

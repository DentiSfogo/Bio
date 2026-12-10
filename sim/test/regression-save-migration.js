/* Save slot migration + quarantine (P0 2026-12-10).  node sim/test/regression-save-migration.js
   Fixtures: sim/test/fixtures/save/*.json = localStorage captured (synthetic training data, operator "OP1") from the real builds, played with real input.
   Covers: every historical format reads into the current one; unknown / corrupt / newer data is backed up byte-exact BEFORE anything is removed and is never lost;
   the source keeps one shared entry for New Game and Continue, an unbreakable frame loop and a German notice. */
const fs=require('fs'),path=require('path'),os=require('os');
const root=path.join(__dirname,'../..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const tmp=path.join(os.tmpdir(),'bio-save-'+process.pid+'.js');fs.writeFileSync(tmp,read('sim/save.js'));const S=require(tmp);fs.unlinkSync(tmp);
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
const mem=(o={})=>{const d=Object.assign({},o);return {d,getItem:k=>k in d?d[k]:null,setItem:(k,v)=>{d[k]=String(v)},removeItem:k=>{delete d[k]}}};
const CTX={missions:['m1','m2','m3','m4','m5','full','wb101'],steps:400};
const dir=path.join(__dirname,'fixtures/save');const fx=fs.readdirSync(dir).filter(f=>f.endsWith('.json')).sort();
ok(fx.length>=6,'at least four captured fixtures present ('+fx.join(', ')+')');
const seen=new Set();let f3raw=null;
for(const f of fx){const F=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')),raw=F.localStorage[S.BSV.KEY];
 ok(typeof raw==='string'&&F.build,f+': fixture has build tag and a save slot ('+F.build+')');
 const m=S.bsvMigrate(raw,CTX);ok(m.ok,f+': migrates to the current schema ('+(m.ok?m.from+' -> v'+m.d.v:m.reason)+')');
 if(!m.ok)continue;seen.add(m.from);
 const o=JSON.parse(raw);ok(m.d.v===S.BSV.VER&&m.d.GM.mis===o.GM.mis&&m.d.s===o.s&&m.d.PL.x===o.PL.x&&m.d.GM.lvl===o.GM.lvl,f+': mission, level, process state and position are unchanged');
 ok(JSON.stringify(m.d.FLD)===JSON.stringify(o.FLD)&&JSON.stringify(m.d.DV)===JSON.stringify(o.DV),f+': field state and deviations unchanged');
 if(m.from==='f3'&&!f3raw)f3raw=raw;
 const pk=S.bsvPeek(mem({[S.BSV.KEY]:raw}),Object.assign({stepIds:Array.from({length:400},(_,i)=>'S'+i)},CTX));ok(pk.state==='ok'&&/^S\d+$/.test(pk.label),f+': title peek offers Continue with the step label ('+pk.label+')');
 const leak=JSON.stringify(F);ok(!/@|\/home\/|password|token|api[_-]?key/i.test(leak),f+': no personal data / secrets in the fixture')}
ok(seen.has('v2'),'a slot written by the recovery build itself (v2) is read as-is');
ok(seen.has('f3')&&seen.has('f3w'),'fixtures cover the plain (f3: fe73c3b/b99eeea/3d9a545 New Game) and WB-101 (f3w) formats; seen: '+[...seen].join(','));
/* older formats: derived from a real f3 sample by removing exactly the fields the older gmSave did not write (git: 11fd9e9, 2e5fc28) */
if(f3raw){const base=JSON.parse(f3raw);
 const f2=JSON.parse(f3raw);delete f2.SHIFT;delete f2.GM.over;delete f2.GM.trainingRecorded;delete f2.GM.trainingPass;delete f2.GM.trainingSaved;
 const f1=JSON.parse(JSON.stringify(f2));delete f1.GM.training;delete f1.GM.trainingVersion;f1.ISP.q=null;
 const m2=S.bsvMigrate(JSON.stringify(f2),CTX),m1=S.bsvMigrate(JSON.stringify(f1),CTX);
 ok(m2.ok&&m2.from==='f2'&&m2.d.GM.over===false&&m2.d.v===2,'f2 (2e5fc28, training fields) migrates');
 ok(m1.ok&&m1.from==='f1'&&m1.d.GM.training===false&&m1.d.GM.over===false&&m1.d.v===2&&m1.notes.length===3,'f1 (11fd9e9, first format) migrates through the whole chain: '+(m1.notes||[]).join(' | '));
 ok(m1.d.s===base.s&&m1.d.GM.name===base.GM.name,'f1: nothing the player achieved is dropped');
 const cur=S.bsvMigrate(JSON.stringify(m1.d),CTX);ok(cur.ok&&cur.from==='v2'&&cur.notes.length===0,'current format (v2) is read as-is');
 /* quarantine cases */
 const cases={newer:Object.assign(JSON.parse(f3raw),{v:3,extra:{from:'future'}}),unknownMission:Object.assign(JSON.parse(f3raw),{GM:Object.assign({},base.GM,{mis:'m99'})}),noPos:Object.assign(JSON.parse(f3raw),{PL:null}),
  noState:Object.assign(JSON.parse(f3raw),{s:'{"SIM":'}),badLevel:Object.assign(JSON.parse(f3raw),{GM:Object.assign({},base.GM,{lvl:7})})};
 const raws=Object.entries(cases).map(([k,v])=>[k,JSON.stringify(v)]);raws.push(['truncated',f3raw.slice(0,f3raw.length>>1)],['garbage','<html>not a save</html>'],['array','[1,2,3]'],['empty-object','{}']);
 for(const [k,raw] of raws){const st=mem({[S.BSV.KEY]:raw,other:'keep'});const m=S.bsvMigrate(raw,CTX);ok(!m.ok&&m.reason,'unreadable case "'+k+'" is refused with a reason ('+m.reason+')');
  const pk=S.bsvPeek(st,CTX,1000);const bk=Object.keys(st.d).filter(x=>x.startsWith(S.BSV.BK));
  ok(pk.state==='bad'&&bk.length===1&&st.d[bk[0]]===raw,'"'+k+'": byte-exact backup under '+(bk[0]||'-'));
  ok(!(S.BSV.KEY in st.d)&&st.d.other==='keep','"'+k+'": active slot freed only after the backup exists; unrelated keys untouched');
  const note=S.bsvTakeNote(st);ok(note&&/Spielstand/.test(note)&&/neues Spiel/i.test(note)&&!/ß/.test(note)&&/pharma-sim-v3\.backup\./.test(note),'"'+k+'": German notice names the backup and offers a new game');
  ok(S.bsvTakeNote(st)===null,'"'+k+'": notice is shown once')}
 /* backup cannot be written -> nothing is removed */
 const st=mem({[S.BSV.KEY]:'garbage'});const set0=st.setItem;st.setItem=(k,v)=>{if(k.startsWith(S.BSV.BK))throw Error('QuotaExceededError');set0(k,v)};
 const q=S.bsvQuarantine(st,'test',5);ok(q.key===null&&!q.removed&&st.d[S.BSV.KEY]==='garbage','backup failure (quota): the original stays in place, nothing is deleted');
 const st2=mem({[S.BSV.KEY]:'x'});st2.getItem=k=>k.startsWith(S.BSV.BK)?'different':(k in st2.d?st2.d[k]:null);ok(S.bsvQuarantine(st2,'t',1).removed===false,'backup that does not read back identical: original stays');
 ok(S.bsvPeek(mem(),CTX).state==='none','no slot: no Continue');
 const two=mem({[S.BSV.KEY]:'a'});S.bsvQuarantine(two,'t',77);two.d[S.BSV.KEY]='b';S.bsvQuarantine(two,'t',77);ok(Object.keys(two.d).filter(k=>k.startsWith(S.BSV.BK)).length===2,'two quarantines in the same millisecond never overwrite each other')}
/* source contracts */
const G=read('sim/game.js'),W=read('sim/wb101-game.js'),T=read('sim/gta.js');
ok(/function gmEnterPlay\(/.test(G)&&/gmEnterPlay\(\);ttab\('br'\)/.test(G)&&/gmResumeApply\(L\.d\);gmEnterPlay\(\)/.test(G),'New Game and Continue share one entry function (gmEnterPlay)');
ok(/function frame\(now\)\{requestAnimationFrame\(frame\);try\{frame0\(now\)\}catch/.test(G),'frame loop re-arms first and catches faults: one exception can no longer freeze the game');
ok(/gmSave\(\)\{[^]*?v:BSV\.VER/.test(G),'gmSave writes the schema version');
ok(!/removeItem\(SK3\)/.test(W)&&!/removeItem\(WBG\.KEY\);}catch\(e\)\{\}toast\('Der Speicherstand/.test(W),'WB-101 resume no longer deletes the slot without a backup');
ok(/if\(gmResume\(\)!==false\)gtaAfter\(\)/.test(T),'title Continue does not run the post-start flow after a failed resume');
ok(/Neues Spiel starten/.test(G)&&!/ß/.test(read('sim/save.js'))&&!/ß/.test(G.match(/function gmSaveNotice[^]*?\n/)[0]),'German banner with a New Game button (no ß)');
console.log(bad?'\nFAILED: '+bad:'\nall save-migration checks passed');process.exit(bad?1:0);

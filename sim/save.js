/* Save slot: schema version, migration chain, quarantine.  Pure helpers (no DOM); the game wires them in sim/game.js (gmSave/gmResume/gmBoot).
   Why this exists (P0 2026-12-10): all builds served from one origin share localStorage('pharma-sim-v3'). A newer build (WB-101 session, GM.mis='wb101')
   wrote a slot that an older build resumed with GM.mis undefined: updateUI() threw inside the frame loop, the loop died (no movement, clock 0:00, empty objective).
   Rules: an unreadable / unknown / newer slot is NEVER deleted. It is copied byte-exact to 'pharma-sim-v3.backup.<n>' (verified by read-back) and only then
   taken out of the active slot; the player is told in German and can start a new game.
   Formats found in the history (git log of gmSave):
     f1  11fd9e9  2026-12-02  {s,FLD,DV,ISP(q:null),EVS,PL,GM{mis,lvl,end,name,t0},messN}
     f2  2e5fc28  2026-12-02  + GM.training, GM.trainingVersion
     f3  03fcb6c  2026-12-05  + SHIFT, GM.trainingRecorded/Pass/Saved, GM.over            (fe73c3b, b99eeea, a68bc07)
     f3w 3d9a545  2026-12-09  f3 with GM.mis==='wb101' (WB-101 session; companions 'bio-wb101-v1' and WBG.KEY)
     v2  this file            f3 + v:2 (+ build tag).  Future versions (v>2) are kept, not interpreted.
   node: module.exports (sim/test/regression-save-migration.js). */
const BSV={VER:2,KEY:'pharma-sim-v3',BK:'pharma-sim-v3.backup.',NOTE:'pharma-sim-v3.notice',seq:0};
const bsvIsObj=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const bsvNum=n=>typeof n==='number'&&isFinite(n);
function bsvCtx(){return {missions:(typeof MIS!=='undefined'?MIS.map(m=>m.id):[]).concat(typeof WBG!=='undefined'?['wb101']:[]),steps:typeof ST!=='undefined'?ST.length:0}}
/* detect the format of a parsed slot */
function bsvFormat(d){if(!bsvIsObj(d))return null;if(d.v!==undefined)return bsvNum(d.v)?'v'+d.v:null;const g=d.GM;if(!bsvIsObj(g))return null;
 if(g.mis==='wb101')return 'f3w';if('SHIFT' in d||'over' in g||'trainingRecorded' in g)return 'f3';if('training' in g||'trainingVersion' in g)return 'f2';return 'f1'}
/* structural validation of the current shape; returns '' or the reason */
function bsvInvalid(d,ctx){ctx=ctx||{};
 if(!bsvIsObj(d))return 'kein Objekt';
 if(typeof d.s!=='string')return 'Prozesszustand fehlt';let s;try{s=JSON.parse(d.s)}catch(e){return 'Prozesszustand nicht lesbar'}
 if(!bsvIsObj(s)||!bsvIsObj(s.SIM)||!bsvNum(s.SIM.stepI)||!bsvNum(s.SIM.t))return 'Prozesszustand unvollständig';
 if(ctx.steps&&(s.SIM.stepI<0||s.SIM.stepI>ctx.steps))return 'Schritt ausserhalb des Ablaufs';
 if(!bsvIsObj(d.FLD))return 'Rundgangszustand fehlt';if(!Array.isArray(d.DV))return 'Abweichungen fehlen';if(!bsvIsObj(d.ISP)||!Array.isArray(d.ISP.visits))return 'Inspektionszustand fehlt';
 if(!bsvIsObj(d.EVS))return 'Ereigniszustand fehlt';
 const p=d.PL;if(!bsvIsObj(p)||![p.x,p.z,p.fl,p.ry].every(bsvNum))return 'Position fehlt';
 const g=d.GM;if(!bsvIsObj(g)||typeof g.mis!=='string')return 'Auftrag fehlt';if(![0,1,2].includes(g.lvl))return 'Modus unbekannt';if(!bsvNum(g.end)||!bsvNum(g.t0))return 'Auftragsdaten unvollständig';
 if(ctx.missions&&ctx.missions.length&&!ctx.missions.includes(g.mis))return 'Auftrag «'+g.mis.slice(0,20)+'» ist in dieser Version nicht vorhanden';
 return ''}
/* migration chain: each step lifts exactly one format and only ADDS defaults; nothing the player achieved is dropped */
const BSV_STEPS=[
 ['f1','f2',d=>{d.GM.training=!!d.GM.training;if(d.ISP&&d.ISP.q===undefined)d.ISP.q=null}],
 ['f2','f3',d=>{if(d.GM.over===undefined)d.GM.over=false;if(d.GM.trainingRecorded===undefined)d.GM.trainingRecorded=false}],
 ['f3w','f3',d=>{}],
 ['f3','v2',d=>{d.v=2}]];
function bsvMigrate(raw,ctx){const R={ok:false,from:null,notes:[],reason:''};let d;
 if(typeof raw!=='string'||!raw){R.reason='leer';R.code='none';return R}
 try{d=JSON.parse(raw)}catch(e){R.reason='kein gültiges JSON';R.code='corrupt';return R}
 let f=bsvFormat(d);R.from=f;
 if(!f){R.reason='unbekanntes Format';R.code='unknown';return R}
 if(/^v\d+$/.test(f)&&+f.slice(1)>BSV.VER){R.reason='stammt aus einer neueren Programmversion (v'+d.v+')';R.code='newer';return R}
 const wb=f==='f3w';
 for(let i=0;i<8&&f!=='v2';i++){const st=BSV_STEPS.find(x=>x[0]===f);if(!st){R.reason='keine Migration für '+f;R.code='unknown';return R}
  try{st[2](d)}catch(e){R.reason='Migration '+st[0]+' fehlgeschlagen';R.code='corrupt';return R}f=st[1];if(st[0]!==f)R.notes.push(st[0]+' → '+st[1])}
 if(f!=='v2'){R.reason='Migration unvollständig';R.code='unknown';return R}
 const bad=bsvInvalid(d,ctx);if(bad){R.reason=bad;R.code='invalid';return R}
 R.ok=true;R.d=d;R.wb=wb||d.GM.mis==='wb101';return R}
/* byte-exact copy into a backup key; read-back verified. Returns the backup key or null (then nothing is removed). */
function bsvBackup(store,raw,tag,now){if(typeof raw!=='string')return null;const key=BSV.BK+(now==null?(typeof Date!=='undefined'?Date.now():0):now)+(tag?'.'+tag:'')+(BSV.seq++?'.'+BSV.seq:'');
 try{store.setItem(key,raw);if(store.getItem(key)===raw)return key}catch(e){}return null}
/* unreadable slot: backup first, only then free the active slot. Returns {key,removed}. */
function bsvQuarantine(store,why,now){let raw=null;try{raw=store.getItem(BSV.KEY)}catch(e){}if(raw==null)return {key:null,removed:false};
 const key=bsvBackup(store,raw,'',now);let removed=false;if(key){try{store.removeItem(BSV.KEY);removed=true}catch(e){}}
 bsvSetNote(store,key?'Der gespeicherte Spielstand konnte nicht geladen werden ('+why+'). Er wurde unverändert gesichert ('+key+'). Du kannst ein neues Spiel starten.':'Der gespeicherte Spielstand konnte nicht geladen werden ('+why+') und konnte nicht gesichert werden; er bleibt unverändert im Speicher. Du kannst ein neues Spiel starten.');
 return {key,removed}}
function bsvSetNote(store,msg){try{store.setItem(BSV.NOTE,JSON.stringify({msg}))}catch(e){}}
function bsvTakeNote(store){let m=null;try{const o=JSON.parse(store.getItem(BSV.NOTE)||'null');if(o&&typeof o.msg==='string')m=o.msg;store.removeItem(BSV.NOTE)}catch(e){}return m}
/* title screen: what does the slot hold? {state:'none'|'ok'|'bad', label?, d?, notes?, wb?}. A bad slot is quarantined here, before the player can click Continue. */
function bsvPeek(store,ctx,now){let raw=null;try{raw=store.getItem(BSV.KEY)}catch(e){}if(raw==null)return {state:'none'};
 const m=bsvMigrate(raw,ctx);if(!m.ok){const q=bsvQuarantine(store,m.reason,now);return {state:'bad',reason:m.reason,code:m.code,backup:q.key}}
 let id='';try{id=(ctx.stepIds&&ctx.stepIds[JSON.parse(m.d.s).SIM.stepI])||''}catch(e){}
 return {state:'ok',d:m.d,from:m.from,notes:m.notes,wb:m.wb,label:id}}
if(typeof module!=='undefined')module.exports={BSV,bsvFormat,bsvInvalid,bsvMigrate,bsvBackup,bsvQuarantine,bsvPeek,bsvSetNote,bsvTakeNote,bsvCtx,BSV_STEPS};

/* ================= WB-101 RUNTIME (lead) =================
   Holds the ONE live WB-101 session, advances it from the game frame loop (same gating as the process: no advance while
   a modal dialog is open, the game is paused or over), publishes every controller event on the bus and saves it.
   Views never hold process values: they call wbSnap()/wbTags()/wbRecord() and send wbCmd({...}).

   Public API (stable for views, 3D, Alex, tablet, tests):
     wbActive()                 -> true while a WB-101 session exists
     wbSnap()                   -> controller snapshot (cached until the next change)
     wbTags()                   -> tag list {id,label,value,unit,precision,min,max,t,quality,source}
     wbRecord()                 -> event-derived Batch Record
     wbScore()                  -> event-derived score
     wbCmd({action,...})        -> the recorded event {seq,accepted,outcome,critical,...}; origin defaults to 'world'
     wbStart(mode,scenario)     -> starts a fresh session ('guided'|'exam', 'normal'|'wrong-label'|'sensor-fault'|'exam')
     wbEnd()                    -> ends the session (keeps nothing in memory)
     wbTrend()                  -> [{t,net,quality}] one sample per virtual second, last 3 min (net in 0.1 g units or null)
     wbOnFrame(fn)              -> fn(snap,dt) after every frame in which the station advanced or changed (views render here;
                                   no setInterval/setTimeout for process display)
   Bus events: 'wb101:start' {mode,scenario} · 'wb101:event' <event> · 'wb101:end' {score}                           */
const WBR={s:null,snap:null,seq:0,key:'bio-wb101-v1',restored:null,views:[],dirty:true};
const wbEmit=(n,p)=>{try{if(typeof BIO!=='undefined'&&BIO.emit)BIO.emit(n,p)}catch(e){console.error('wb101 bus',e)}};
function wbActive(){return !!WBR.s}
function wbSnap(){return WBR.s?(WBR.snap||(WBR.snap=WBR.s.snapshot())):null}
function wbTags(){return WBR.s?WBR.s.tags():[]}
function wbRecord(){return WBR.s?WBR.s.batchRecord():null}
function wbScore(){return WBR.s?WBR.s.score():null}
function wbTrend(){return WBR.s?WBR.s.trend():[]}
function wbOnFrame(fn){if(typeof fn==='function'&&!WBR.views.includes(fn))WBR.views.push(fn);return ()=>{const i=WBR.views.indexOf(fn);if(i>=0)WBR.views.splice(i,1)}}
function wbViews(dt){if(!WBR.dirty)return;WBR.dirty=false;const sn=wbSnap();for(const f of WBR.views){try{f(sn,dt)}catch(e){console.error('wb101 view',e)}}}
function wbFlush(){if(!WBR.s)return;const ev=WBR.s.eventsSince(WBR.seq);if(!ev.length)return;WBR.snap=null;WBR.dirty=true;for(const e of ev){WBR.seq=e.seq;wbEmit('wb101:event',e)}}
function wbStart(mode,scenario){WBR.s=wb101Create({mode:mode||'guided',scenario:scenario||'normal'});WBR.snap=null;WBR.seq=0;WBR.restored=null;WBR.dirty=true;
 wbEmit('wb101:start',{mode:WBR.s.snapshot().mode,scenario:WBR.s.snapshot().scenario});wbSave();return wbSnap()}
function wbEnd(){if(!WBR.s)return null;const sc=WBR.s.score();WBR.s=null;WBR.snap=null;WBR.seq=0;try{localStorage.removeItem(WBR.key)}catch(e){}wbEmit('wb101:end',{score:sc});return sc}
function wbCmd(i){if(!WBR.s)return null;const e=WBR.s.apply(Object.assign({origin:'world'},i));WBR.snap=null;WBR.dirty=true;wbFlush();wbSave();wbViews(0);return e}
/* virtual time: one real second of unpaused play = one second at the station (bounded catch-up inside the controller) */
function wbFrame(dt){if(!WBR.s)return;const paused=typeof SIM!=='undefined'&&(SIM.paused||SIM.ended);WBR.s.pause(paused);if(paused)return;
 if(WBR.s.advanceSeconds(dt)){WBR.snap=null;WBR.dirty=true;wbFlush();const tk=wbSnap().tick;if(tk-(WBR.savedTick||0)>=50)wbSave()}wbViews(dt)}
/* saved on every command, every 50 virtual steps (5 s) and whenever the game saves; never on a wall-clock timer */
function wbSave(){if(!WBR.s)return;WBR.savedTick=WBR.s.snapshot().tick;try{localStorage.setItem(WBR.key,JSON.stringify(WBR.s.save()))}catch(e){}}
/* resume: a corrupt or foreign save is refused (never half-loaded); the caller is told so it can say it to the player */
function wbResume(){let o=null;try{o=JSON.parse(localStorage.getItem(WBR.key)||'null')}catch(e){o=null}if(!o)return {ok:false,reason:'none'};
 const s=wb101Load(o);if(!s){try{localStorage.removeItem(WBR.key)}catch(e){}return {ok:false,reason:'invalid'}}
 WBR.s=s;WBR.snap=null;WBR.seq=s.snapshot().lastEvent?s.snapshot().lastEvent.seq:0;WBR.restored=true;wbEmit('wb101:start',{mode:s.snapshot().mode,scenario:s.snapshot().scenario,resumed:true});return {ok:true}}
/* frame hook: fieldTick runs only while the game runs and no modal is open, so the station shares the process gating */
if(typeof fieldTick==='function'){const _wbFieldTick=fieldTick;fieldTick=function(a,dt){const r=_wbFieldTick.apply(this,arguments);try{wbFrame(dt)}catch(e){console.error('wb101 frame',e)}return r}}
if(typeof gmSave==='function'){const _wbGmSave=gmSave;gmSave=function(){const r=_wbGmSave.apply(this,arguments);try{wbSave()}catch(e){}return r}}

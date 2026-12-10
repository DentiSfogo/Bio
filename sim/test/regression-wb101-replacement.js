/* Replacement container G2 (E2E run 8 failure: the label card for G2 did not open). Root cause: the UI label card keeps the last rating
   result (WBUI.lab.res = the G1 mismatch) and shows it instead of a fresh rating form once the supply is G2. The game module resets it on
   an accepted resolveDeviation. Controller driven through wrong label -> report -> QA answer -> G2 label; the game routing and the
   reset are executed from the real source.                                        node sim/test/regression-wb101-replacement.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const D=path.join(__dirname,'..'),rd=f=>fs.readFileSync(path.join(D,f),'utf8'),g=rd('wb101-game.js');
const cut=(a,b)=>{const i=g.indexOf(a),j=g.indexOf(b,i);assert(i>=0&&j>i,'marker '+a);return g.slice(i,j)};
const bus={h:{},on(n,f){(bus.h[n]=bus.h[n]||[]).push(f)},emit(n,p){for(const f of bus.h[n]||[])f(p)}};
const calls=[];const ctx={console,BIO:bus,WBE:{on:false},WBUI:{lab:{r:{},res:null}},toast(){},wbLabelOpen(){calls.push('label')},wbDeviationOpen(){calls.push('deviation')},wbTerminalOpen(){},wbPrecheckOpen(){},wbgOp2Card(){},wbgCmd(){}};
vm.createContext(ctx);vm.runInContext(rd('wb101.js')+';this.W={wb101Create}',ctx);
const s=ctx.W.wb101Create({mode:'guided',scenario:'wrong-label'});ctx.wbSnap=()=>s.snapshot();
vm.runInContext(cut('function wbgUse(id)','/* The booth packs plate')+';'+cut('/* Root cause of the "G2 label card','if(typeof BIO!==\'undefined\'&&BIO.on)BIO.on(\'wb101:event\'')+
 "if(typeof BIO!=='undefined'&&BIO.on)BIO.on('wb101:event',e=>{if(e.action==='resolveDeviation'&&e.accepted)wbgFreshLabel()});",ctx);
let seq=0;const flush=()=>{for(const e of s.eventsSince(seq)){seq=e.seq;bus.emit('wb101:event',e);
  /* what the UI label card does with a rating result (sim/wb101-ui.js: L.res=e on accepted/mismatch outcomes) */
  if(e.action==='label'&&(e.accepted||e.outcome==='label_mismatch_detected'||e.outcome==='label_mismatch_missed'))ctx.WBUI.lab.res=e}};
const A=o=>{const e=s.apply(o);flush();return e};
let n=0;const ok=(t,f)=>{f();n++;console.log('  ok  '+t)};
A({action:'ppe',value:1});A({action:'hood',value:1});for(const k of['status','cal','zero','hood'])A({action:'precheck',item:k,judged:'ok'});A({action:'equipment'});
A({action:'viewLabel'});A({action:'label',ratings:{material:'ok',lot:'ko',status:'ok',expiry:'ok'}});
ok('after the G1 mismatch the card holds the stale result and the supply hotspot opens the deviation form',()=>{assert.equal(ctx.WBUI.lab.res.outcome,'label_mismatch_detected');ctx.wbgUse('wb:supply');assert.equal(JSON.stringify(calls.splice(0)),'["deviation"]')});
A({action:'reportDeviation',reason:'Chargenabweichung'});for(let i=0;i<80;i++)s.step(1);flush();
ok('QA answer: replacement G2, no open deviation, label not yet checked',()=>{const r=A({action:'resolveDeviation',actor:'simulated_reviewer'});assert(r.accepted);const sn=s.snapshot();assert.equal(sn.source.id,'G2');assert.equal(sn.flags.deviation,false);assert.equal(sn.flags.label,false);assert.equal(sn.source.viewed,false)});
ok('the stale G1 rating result is cleared when the replacement arrives (fresh rating form)',()=>{assert.equal(ctx.WBUI.lab.res,null);assert.equal(JSON.stringify(ctx.WBUI.lab.r),'{}')});
ok('supply hotspot routes to the label card for G2, not to the deviation form',()=>{calls.length=0;ctx.wbgUse('wb:supply');assert.equal(JSON.stringify(calls),'["label"]')});
ok('G2 can be viewed and rated ok; next step is the second check',()=>{A({action:'viewLabel'});const r=A({action:'label',ratings:{material:'ok',lot:'ok',status:'ok',expiry:'ok'}});assert(r.accepted);assert.equal(s.snapshot().next,'secondCheck')});
ok('source guard: the UI label card still decides by WBUI.lab.res (this regression must be revisited if that changes)',()=>{const ui=rd('wb101-ui.js');assert(/const res=L\.res;\s*\n\s*if\(res&&\(res\.outcome==='label_mismatch_detected'/.test(ui))});

/* E acts on the prompt: hsActionFocus wrapper (booth hotspots are packed within 1.5 m) */
const SUP={id:'wb:supply',fl:0},PLT={id:'wb:plate',fl:0};
const c2={WBG:{on:true},W3:{foc:SUP},PL:{fl:0},gmBlocked:()=>false,hsVisible:()=>true,hsReach:()=>true,hsActionFocus:()=>PLT};vm.createContext(c2);
vm.runInContext(cut('/* The booth packs plate','{const gu0=gmUse')+';this.f=()=>hsActionFocus()',c2);
ok('E acts on the hotspot under the crosshair (prompt), not on the legacy score: supply wins over the closer plate',()=>{assert.equal(c2.f().id,'wb:supply')});
ok('fallbacks: no focus, other floor, out of reach, blocked, or not a WB-101 session keep the legacy choice',()=>{c2.W3.foc=null;assert.equal(c2.f().id,'wb:plate');c2.W3.foc=SUP;c2.hsReach=()=>false;assert.equal(c2.f().id,'wb:plate');c2.hsReach=()=>true;c2.PL.fl=1;assert.equal(c2.f().id,'wb:plate');c2.PL.fl=0;c2.WBG.on=false;assert.equal(c2.f().id,'wb:plate');c2.WBG.on=true;c2.gmBlocked=()=>true;assert.equal(c2.f().id,'wb:plate')});
console.log(n+' passed');

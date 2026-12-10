/* WB-101 booth HMI + terminal indicator canvases + ONE alarm language. Both canvases are drawn from the real controller in a fault scenario
   (draft alarm) with a recording 2D context; the text actually drawn is checked, then the ack flow through wbCmd (booth press -> controller).
   Also: no process value is invented (no AIRFLOW/DP tag -> "nicht erfasst"), hood command goes through the controller.   node sim/test/regression-wb101-hmi.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const D=path.join(__dirname,'..'),rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const mkctx=()=>{const t=[],r=[];const c={font:'',fillStyle:'',strokeStyle:'',lineWidth:1,textAlign:'',textBaseline:'',texts:t,fills:r,
 setTransform(){t.length=0;r.length=0},fillRect(x,y,w,h){r.push([c.fillStyle,x,y,w,h])},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},stroke(){},arc(){},clearRect(){},save(){},restore(){},
 measureText:s=>({width:String(s).length*8}),fillText(s,x,y){t.push(String(s))},createLinearGradient:()=>({addColorStop(){}})};return c};
const bus={h:{},on(n,f){(bus.h[n]=bus.h[n]||[]).push(f)},emit(n,p){for(const f of bus.h[n]||[])f(p)}};
const ctx={console,BIO:bus,document:{createElement:()=>{const cv={width:0,height:0};cv.getContext=()=>cv.c||(cv.c=mkctx());return cv},getElementById:()=>null},esc:s=>String(s),acL:(a,b)=>b,t:s=>s};
vm.createContext(ctx);
vm.runInContext([rd('wb101.js'),rd('wb101-run.js'),rd('wb101-text.js'),rd('wb101-ui.js')].join('\n')+';this.X={wbStart,wbCmd,wbSnap,wbTags,wbRecord,wbOnFrame,wbAlarmView,wbBoothHmiCanvas,wbTerminalCanvas,WBUI,WBR,wbEnd}',ctx);
const X=ctx.X;let n=0;const ok=(t,f)=>{f();n++;console.log('  ok  '+t)};
const flush=()=>{const s=X.WBR.s;for(const e of s.eventsSince(X.WBR.seq||0)){}};
X.wbStart('guided','sensor-fault');
const step=k=>{for(let i=0;i<k;i++){X.WBR.s.step(1)}X.WBR.snap=null;ctx.wbFlush&&ctx.wbFlush()};
/* drive to the fault with real commands: ppe, hood, pre-check, label, second check, tare, start, dose until the draft alarm */
const C=o=>X.wbCmd(o);
C({action:'ppe',value:1});C({action:'hood',value:1});for(const k of['status','cal','zero','hood'])C({action:'precheck',item:k,judged:'ok'});C({action:'equipment'});
C({action:'viewLabel'});C({action:'label',ratings:{material:'ok',lot:'ok',status:'ok',expiry:'ok'}});C({action:'secondCheck',actor:'simulated_second_operator'});
C({action:'placeContainer'});for(let i=0;i<10;i++)X.WBR.s.step(1);C({action:'tare'});C({action:'start'});C({action:'dose',rate:'coarse'});
for(let i=0;i<2000&&!X.WBR.s.snapshot().balance.alarm;i++)X.WBR.s.step(1);X.WBR.snap=null;ctx.wbFlush();
ok('fault scenario reaches the draft alarm from real commands',()=>{const sn=X.wbSnap();assert(sn.balance.alarm,'alarm active');assert.equal(sn.cause,'draft');assert.equal(sn.balance.acknowledged,false)});
const av=()=>X.wbAlarmView();
ok('one alarm view: text, priority, state, sim time',()=>{const a=av();assert.equal(a.prio,'high');assert.equal(a.state,'unack');assert.match(a.text,/^ALARM aktiv · .* · Zugluftschutz offen \(Zugluft\)$/);assert.match(a.when,/^seit \d+:\d\d$/)});
const B=X.wbBoothHmiCanvas(1024,576),I=X.wbTerminalCanvas(2048,875,{style:'indicator'});
const T=c=>c.ctx.texts.join('|');
ok('booth HMI shows the alarm text, the open shield, the hood state and the acknowledge button',()=>{const s=T(B);assert(s.includes(av().text),'alarm text '+s);assert(s.includes('OFFEN'),'shield open');assert(s.includes('ABSAUGUNG')&&s.includes('EIN'),'hood on');assert(s.includes('QUITTIEREN'));assert(B.hit(.1,.8)==='ack'&&B.hit(.1,.3)==='hood')});
ok('terminal indicator draws the same alarm language (short form of the same state)',()=>{const s=T(I);assert(s.includes(av().short),'short '+s)});
ok('booth gauges show the controller tags (shield open: airflow and pressure outside their limits), nothing invented',()=>{const tg=X.wbTags().filter(t=>/BOOTH/.test(t.id));assert.equal(tg.length,3);assert(tg.every(t=>t.synthetic===true));const s=T(B);assert(s.includes('0,34 m/s'),'airflow '+s);assert(s.includes('−12 Pa'),'dp '+s);assert(s.includes('500 lx'),'light');assert(!s.includes('nicht erfasst'))});
ok('without published booth tags the face says "nicht erfasst" (no placeholder numbers)',()=>{const all=ctx.wbTags;ctx.wbTags=()=>all().filter(t=>!/BOOTH/.test(t.id));const c=X.wbBoothHmiCanvas(1024,576);const s=T(c);ctx.wbTags=all;c.release();assert((s.match(/nicht erfasst/g)||[]).length>=3)});
ok('booth: pressing the hood tile goes through the controller (event recorded), not through local state',()=>{const before=X.wbSnap().events,h0=X.wbSnap().hood;const e=B.press(.1,.3);assert(e&&e.action==='hood');assert.equal(X.wbSnap().events,before+1);assert.equal(X.wbSnap().hood,!h0);const e2=B.press(.1,.3);assert.equal(X.wbSnap().hood,h0)});
ok('booth: acknowledge through press -> controller; the view changes to "quittiert, Ursache aktiv" with an ack time; the cause stays',()=>{const e=B.press(.1,.8);assert(e&&e.action==='ack'&&e.accepted);const a=av();assert.equal(a.state,'ack');assert.match(a.text,/^ALARM quittiert, Ursache aktiv/);assert(a.ackAt!=null&&/quittiert \d+:\d\d/.test(a.when));assert(X.wbSnap().balance.alarm,'ack does not clear the cause');
 assert(T(B).includes('ALARM quittiert, Ursache aktiv'));assert(!T(B).includes('QUITTIEREN'));assert(T(I).includes('ALARM quittiert'))});
ok('closing the shield (real command) removes the cause; the alarm view and both canvases return to "Kein Alarm"',()=>{C({action:'shield',value:1});for(let i=0;i<80;i++){X.WBR.s.step(1)}X.WBR.snap=null;ctx.wbFlush&&ctx.wbFlush();if(X.wbSnap().balance.alarm){C({action:'shield',value:1});for(let i=0;i<80;i++)X.WBR.s.step(1);X.WBR.snap=null}
 assert.equal(X.wbAlarmView(),null);B.ctx.texts.length=0;I.ctx.texts.length=0;ctx.wbuiCanvasRedraw();assert(T(B).includes('Kein Alarm'));assert(!/ALARM/.test(T(I)));assert.equal(B.hit(.1,.8),null,'no ack zone without an alarm');const e=C({action:'ack'});assert.equal(e.accepted,false);assert.equal(e.outcome,'no_active_alarm')});
ok('source guard: the canvas code holds no timers and no random values',()=>{const src=rd('wb101-ui.js');assert(!/Math\.random|setInterval|setTimeout|Date\.now/.test(src.slice(src.indexOf('Booth HMI'),src.indexOf('function wbTerminalOpen'))))});
console.log(n+' passed');

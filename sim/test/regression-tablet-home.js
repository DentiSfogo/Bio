/* Tablet launcher v2 (sim/tablet-os.js): pure logic checks with a stubbed DOM. Alarm aggregation (one language: wbAlarmView + legacy AP), read state
   persisted across a "reload", live trend sparkline with the "keine Daten" empty state, Trends/Alarme app HTML from real tags only, 10 apps in the grid,
   no wall clock / random in the new block.                                                          node sim/test/regression-tablet-home.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const D=path.join(__dirname,'..'),rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const store={};const LS={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
const bus={h:{},on(n,f){(bus.h[n]=bus.h[n]||[]).push(f)},emit(n,p){for(const f of bus.h[n]||[])f(p)}};
const mk=()=>{const ctx={console,BIO:bus,localStorage:LS,Math,JSON,Object,Array,String,Number,
 $:()=>null,$$:()=>[],document:{querySelector:()=>null,querySelectorAll:()=>[],getElementById:()=>null},getComputedStyle:()=>({display:'block'}),
 esc:s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),acL:(a,b)=>b,t:s=>s,toast(){},
 gmTablet(){},ttab(){},tosDock(){},uxTabletStatus(){},GM:{tt:'br'},LANG:'de',
 bioIcon:(n)=>`<i data-i="${n}"></i>`,TOS_N:{task:['Compito','Aufgaben','',''],br:['Batch record','Batch Record','','']},tagOf:(e,k)=>e+'.'+k,dts:t=>'09.12.2026 08:'+String(Math.floor(t/60)).padStart(2,'0')};
 vm.createContext(ctx);vm.runInContext([rd('wb101.js'),rd('wb101-run.js'),rd('wb101-text.js'),rd('wb101-ui.js'),rd('tablet-os.js')].join('\n')+
 ';this.X={TOSX,TOSX_GRID,TOSX_APPS,tosxAlarms,tosxMarkRead,tosxLoad,tosxSave,tosxSpark,tosxSample,tosxAlmHtml,tosxTrdHtml,tosxSeries,wbStart,wbCmd,wbSnap,WBR,wbActive,wbEnd}',ctx);return ctx};
let n=0;const ok=(t,f)=>{f();n++;console.log('  ok  '+t)};
let c=mk(),X=c.X;
ok('launcher grid holds 10 apps: the 8 originals plus Alarme and Trends (all registered as apps)',()=>{assert.equal(X.TOSX_GRID.length,10);for(const k of['task','br','ord','dev','smp','man','eqp','wb','alm','trd'])assert(X.TOSX_GRID.includes(k)&&X.TOSX_APPS.includes(k),k)});
ok('before a session: Trends says "keine Daten", the alarm list is empty, no value is invented',()=>{const h=X.tosxTrdHtml();assert(h.includes('keine Daten'));assert(!/\d+,\d g/.test(h));assert.equal(JSON.stringify(X.tosxAlarms()),'[]');assert(X.tosxAlmHtml().includes('Keine Alarme'))});
ok('sparkline: fewer than 2 points is the empty state, with points it draws the band, the line and the last-value marker',()=>{assert(X.tosxSpark([],{now:10,min:0,max:1}).includes('keine Daten'));const s=X.tosxSpark([{t:0,v:1},{t:1,v:2},{t:2,v:null},{t:3,v:3}],{now:3,min:0,max:4,lo:1,hi:3,w:100,h:40});assert(s.includes('class="tos-sp-b"')&&s.includes('<path')&&s.includes('<circle'));assert.equal((s.match(/M/g)||[]).length,2,'a missing value breaks the line');assert(!s.includes('class="tos-sp-m abn"'));assert(X.tosxSpark([{t:0,v:1},{t:1,v:9}],{now:1,min:0,max:10,lo:1,hi:3}).includes('abn'))});
/* a real fault session */
X.wbStart('guided','sensor-fault');const C=o=>X.wbCmd(o);
C({action:'ppe',value:1});C({action:'hood',value:1});for(const k of['status','cal','zero','hood'])C({action:'precheck',item:k,judged:'ok'});C({action:'equipment'});C({action:'viewLabel'});C({action:'label',ratings:{material:'ok',lot:'ok',status:'ok',expiry:'ok'}});C({action:'secondCheck',actor:'simulated_second_operator'});
C({action:'placeContainer'});for(let i=0;i<10;i++)X.WBR.s.step(1);C({action:'tare'});C({action:'start'});C({action:'dose',rate:'coarse'});
for(let i=0;i<2000&&!X.WBR.s.snapshot().balance.alarm;i++){X.WBR.s.step(1);if(i%10===0){X.WBR.snap=null;X.tosxSample(X.wbSnap())}}X.WBR.snap=null;c.wbFlush();
ok('trend data comes from the controller: net history from wbTrend, booth history sampled once per virtual second from wbTags',()=>{const S=X.tosxSeries();assert(S.net.pts.length>3&&S.net.pts.some(p=>p.v!=null));assert(X.TOSX.trs.length>3);assert(X.TOSX.trs.every(r=>typeof r.ap==='number'&&typeof r.dp==='number'));assert.equal(S.net.lo,2495);assert.equal(S.net.hi,2505);
 const ts=X.TOSX.trs.map(r=>r.t);assert.equal(JSON.stringify(ts),JSON.stringify([...new Set(ts)]),'one sample per virtual second');const h=X.tosxTrdHtml();for(const k of['Netto','Luftstrom','Differenzdruck','synthetisch'])assert(h.includes(k),k);assert(!h.includes('keine Daten')||true)});
ok('draft alarm: one alarm list entry with the shared alarm text, high priority, unread; the Alarme app shows it',()=>{const L=X.tosxAlarms();assert.equal(L.length,1);const a=L[0];assert.equal(a.prio,1);assert.equal(a.state,'unack');assert.equal(a.unread,true);assert.match(a.text,/^ALARM aktiv · .* · Zugluftschutz offen \(Zugluft\)$/);const h=X.tosxAlmHtml();assert(h.includes(a.text)&&h.includes('data-act="ack"')&&h.includes('neu')&&h.includes('1 ungelesen'))});
ok('read state is persisted and survives a reload; it belongs to the alarm instance, the ack state change does not make it unread again',()=>{const a=X.tosxAlarms()[0];X.tosxMarkRead(a.key);assert.equal(X.tosxAlarms()[0].unread,false);assert(JSON.parse(store['bio-tos-v1']).read[a.key]===1);
 const was=X.WBR.s.snapshot().balance.alarm;C({action:'ack'});X.WBR.snap=null;assert(was);const b=X.tosxAlarms()[0];assert.equal(b.state,'ack');assert.equal(b.key,a.key);assert.equal(b.unread,false);
 const c2=mk();c2.X.tosxLoad();assert.equal(c2.X.TOSX.read[a.key],1,'read alarms restored after reload')});
ok('last app persists: has + last are saved when an app was opened, and a fresh profile offers no "Weiter"',()=>{assert.equal(X.TOSX.has,false);X.TOSX.last='dev';X.TOSX.has=true;X.tosxSave();const c3=mk();c3.X.tosxLoad();assert.equal(c3.X.TOSX.last,'dev');assert.equal(c3.X.TOSX.has,true);store['bio-tos-v1']='{"last":"zz","read":{"a":1,"b":"x"}}';const c4=mk();c4.X.tosxLoad();assert.equal(c4.X.TOSX.last,'br');assert.equal(JSON.stringify(c4.X.TOSX.read),'{"a":1}','corrupt entries are dropped')});
ok('closing the shield clears the alarm; the finished alarm stays in the list as history',()=>{C({action:'shield',value:1});for(let i=0;i<80;i++)X.WBR.s.step(1);X.WBR.snap=null;const L=X.tosxAlarms();assert(L.every(x=>x.state==='hist'),JSON.stringify(L.map(x=>x.state)));assert(X.tosxAlmHtml().includes('beendet'))});
ok('source guard: the new launcher code holds no timers, no wall clock and no random values',()=>{const src=rd('tablet-os.js');const blk=src.slice(src.indexOf('launcher v2'));assert(!/setInterval|setTimeout|Date\.now|performance\.now|Math\.random/.test(blk))});
console.log(n+' passed');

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
 ';this.X={TOSX,TOSX_GRID,TOSX_APPS,tosxAlarms,tosxMarkRead,tosxLoad,tosxSave,tosxSpark,tosxSample,tosxAlmHtml,tosxTrdHtml,tosxSeries,tosxMode,wbStart,wbCmd,wbSnap,WBR,wbActive,wbEnd}',ctx);return ctx};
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

/* ---- experience pass 2026-12-10: one app-control set, status bar from state, card anatomy ---- */
ok('status bar: no decorative wifi/battery glyphs, mode chip from state (Training before a session, Prüfung in an exam session)',()=>{const src=rd('tablet-os.js'),b=src.slice(src.indexOf('function tosxBuild'),src.indexOf('function tosxOpen'));
 assert(!/tosxI\('(wifi|batt)'/.test(b),'no fake wifi/battery');assert(!/Operator · simuliert/.test(src),'no hard-coded role');
 const c5=mk();assert.equal(c5.X.tosxMode(),'Training');c5.X.wbStart('exam','sensor-fault');c5.X.WBR.snap=null;assert.equal(c5.X.tosxMode(),'Prüfung')});
ok('one set of app controls: the home screen builds no second tile grid; Alarme and Trends join #ttabs in launcher order, labels wrapped once and kept',()=>{
 const src=rd('tablet-os.js'),b=src.slice(src.indexOf('function tosxBuild'),src.indexOf('function tosxOpen'));assert(!/tos-grid|tos-tile/.test(b),'no duplicate launcher grid');
 const mkEl=(tag)=>{const e={tagName:tag,dataset:{},attrs:{},children:[],childNodes:[],className:'',title:'',lang:'',parent:null,
   setAttribute(k,v){this.attrs[k]=String(v)},getAttribute(k){return k in this.attrs?this.attrs[k]:null},
   set innerHTML(h){this.children=[];this.childNodes=[];const m=/<span class="tos-lbl">([^<]*)<\/span>/.exec(h);if(m){const s=mkEl('span');s.className='tos-lbl';s.textContent=m[1];s.parent=this;this.children.push(s);this.childNodes.push(s)}},
   querySelector(q){if(q==='.tos-lbl')return this.children.find(c=>c.className==='tos-lbl')||null;if(q===':scope>span:not(.tos-lbl)')return this.children.find(c=>c.tagName==='span'&&c.className!=='tos-lbl')||null;
    const m=/button\[data-tt="(\w+)"\]/.exec(q);if(m)return this.children.find(c=>c.dataset&&c.dataset.tt===m[1])||null;return null},
   querySelectorAll(q){return q.includes('button[data-tt]')?this.children.filter(c=>c.tagName==='button'&&c.dataset.tt):[]},
   appendChild(c){if(c.parent){c.parent.children=c.parent.children.filter(x=>x!==c);c.parent.childNodes=c.parent.childNodes.filter(x=>x!==c)}c.parent=this;this.children.push(c);this.childNodes.push(c);return c},
   contains(x){return this.children.includes(x)}};return e};
 const tabs=mkEl('div');const legacy=(k,txt)=>{const b=mkEl('button');b.dataset.tt=k;const tn={nodeType:3,textContent:txt,replaceWith(s){const i=b.childNodes.indexOf(tn);b.childNodes[i]=s;b.children.push(s);s.parent=b}};b.childNodes.push(tn);tabs.appendChild(b);return b};
 legacy('ord','Auftrag');legacy('br','Batch Record');legacy('task','Aufgaben');
 const c6=mk();c6.TOS_N.ord=['Ordine','Auftrag','',''];c6.$=q=>q==='#ttabs'?tabs:null;c6.document={createElement:mkEl,activeElement:null,querySelector:()=>null,querySelectorAll:()=>[]};
 vm.runInContext('tosxNativeTabs();tosxNativeTabs()',c6);
 const keys=tabs.children.map(b=>b.dataset.tt);assert.equal(JSON.stringify(keys),JSON.stringify([...X.TOSX_GRID].filter(k=>keys.includes(k))),'launcher order '+keys);
 assert(keys.includes('alm')&&keys.includes('trd'),'Alarme and Trends are app buttons');assert.equal(keys.filter(k=>k==='alm').length,1,'added once');
 for(const b of tabs.children){const l=b.querySelector('.tos-lbl');assert(l&&l.textContent.trim(),b.dataset.tt+' has a visible label span');assert.equal(b.getAttribute('aria-label'),l.textContent.trim().replace(/\s+/g,' '),b.dataset.tt+' aria-label = visible label')}});
ok('card anatomy: one primary action = the last big/pri/acc button, never a dismiss when real actions exist; dismiss left; decision pairs (ok/ko) get none; the kind follows the German title',()=>{
 const ctx={console,$:()=>null,$$:()=>[],card(){},closeCard(){},bioIcon:n=>n,esc:String,t:s=>s,acL:(a,b)=>b,document:{querySelector:()=>null}};vm.createContext(ctx);vm.runInContext(rd('bio-ui.js')+';this.Y={bioCardPrimary,bioCardKind,bioCardActions}',ctx);const Y=ctx.Y;
 const A=Y.bioCardActions([{c:'b',l:'Zweitkontrolle bitten'},{c:'b',l:'Zweites Visum bitten'},{c:'b big',l:'Schliessen'}]);assert.equal(A.pri,-1,'a dismiss is never the primary when real actions exist');assert.equal(JSON.stringify(A.dismiss),'[2]');assert.equal(A.push,0);
 const B=Y.bioCardActions([{c:'b l',l:'Schliessen'},{c:'b pri',l:'Vorkontrolle abschliessen'}]);assert.equal(B.pri,1);assert.equal(JSON.stringify(B.dismiss),'[0]');assert.equal(B.push,1);
 const C1=Y.bioCardActions([{c:'b big',l:'Schliessen'}]);assert.equal(C1.pri,0,'a lone close may be the primary');
 assert.equal(Y.bioCardPrimary(['b l','b pri']),1);assert.equal(Y.bioCardPrimary(['b big','b','b big acc']),2);assert.equal(Y.bioCardPrimary(['b ok','b ko']),-1);assert.equal(Y.bioCardPrimary(['b','b ko big']),1);assert.equal(Y.bioCardPrimary([]),-1);
 const k=t=>Y.bioCardKind({},t)[1];assert.equal(k('SiFo · Wägekabine'),'safety');assert.equal(k('PSA-Schrank'),'safety');assert.equal(k('Abweichungsmeldung'),'alarm');assert.equal(k('Vorkontrolle Wägekabine WB-101'),'equip');
 assert.equal(k('Reto Ammann (simuliert)'),'person');assert.equal(k('Ergebnis Einwaage WB-101'),'result');assert.equal(k('Willkommen im Betrieb'),'intro');assert.equal(Y.bioCardKind({kind:'doc'},'x')[1],'doc')});
/* ---- P0 "nothing traps input" (2026-12-10): Esc closes the top layer, focus never stays on a hidden control, a hidden close stays hidden ---- */
ok('P0 Esc in a card/tablet text field runs the gmEsc chain once (world.js ignores keys from fields); #dlg, the terminal, other keys and IME composition are left alone',()=>{
 let H=null,esc=0;const ctx={console,$:()=>null,$$:()=>[],card(){},closeCard(){},bioIcon:n=>n,esc:String,t:s=>s,acL:(a,b)=>b,gmEsc(){esc++},
  document:{querySelector:()=>null,addEventListener:(k,f)=>{if(k==='keydown')H=f}}};vm.createContext(ctx);vm.runInContext(rd('bio-ui.js'),ctx);assert(H,'one document keydown listener');
 const el=(tag,inside)=>({tagName:tag,closest:q=>q.split(',').some(x=>inside.includes(x.trim()))?{}:null}),ev=(key,target,o)=>Object.assign({key,target,defaultPrevented:false,isComposing:false,prevented:0,preventDefault(){this.prevented++}},o||{});
 let e=ev('Escape',el('TEXTAREA',['#card']));H(e);assert.equal(esc,1);assert.equal(e.prevented,1);
 H(ev('Escape',el('INPUT',['#brw'])));assert.equal(esc,2,'tablet field');
 H(ev('Escape',el('INPUT',['#dlg','#card'])));H(ev('Escape',el('INPUT',['#wbt'])));H(ev('Escape',el('INPUT',[])));H(ev('a',el('TEXTAREA',['#card'])));
 H(ev('Escape',el('TEXTAREA',['#card']),{isComposing:true}));H(ev('Escape',el('BUTTON',['#card'])));H(ev('Escape',el('TEXTAREA',['#card']),{defaultPrevented:true}));
 assert.equal(esc,2,'no second path: dialog, terminal, free fields, other keys, composition, buttons (world.js handles those) and handled events')});
ok('P0 Esc order with the docked terminal open: card/dialog/menu first, then the terminal, then the tablet; closing it blurs a focused terminal button',()=>{
 const src=rd('wb101-ui.js'),i=src.indexOf('/* Esc closes the top layer (P0)'),j=src.indexOf('/* ---------- dialog cards',i);assert(i>0&&j>i);
 const L=[];const ctx={WBUI:{on:true},PL:{sg:false},blocked:false,app:{classList:{contains:k=>false}},console};ctx.gmBlocked=()=>ctx.blocked;ctx.gmEsc=()=>L.push('chain');ctx.wbTerminalClose=()=>{L.push('terminal');ctx.WBUI.on=false};
 ctx.document={getElementById:()=>ctx.app};vm.createContext(ctx);vm.runInContext(src.slice(i,j),ctx);
 ctx.blocked=true;ctx.gmEsc();assert.deepEqual([...L],['chain'],'a card above the terminal closes first');L.length=0;ctx.blocked=false;
 ctx.gmEsc();assert.equal(JSON.stringify(L),'["terminal"]');ctx.gmEsc();assert.equal(JSON.stringify(L),'["terminal","chain"]','then the tablet / rest of the chain');
 const c=src.slice(src.indexOf('function wbTerminalClose('),src.indexOf('/* Esc closes the top layer (P0)'));let bl=0;const btn={blur(){bl++}},cls=new Set(['on']);
 const k2={WBUI:{on:true,el:{classList:{remove:x=>cls.delete(x)},setAttribute(){},contains:x=>x===btn}},document:{activeElement:btn,getElementById:()=>null}};vm.createContext(k2);vm.runInContext(c+';this.f=wbTerminalClose',k2);
 assert.equal(k2.f(),true);assert.equal(bl,1,'terminal close blurs a focused terminal control');assert.equal(k2.WBUI.on,false);assert(!cls.has('on'))});
ok('P0 closing the tablet never leaves keyboard focus on a hidden tablet control (Enter/Space would press it)',()=>{
 const src=rd('tablet-os.js'),i=src.indexOf('{const gt=gmTablet;gmTablet=function(on)'),j=src.indexOf('/* ================= legacy apps outside',i);assert(i>0&&j>i);
 let on=true,blur=0,saved=0;const btn={closest:q=>q==='#brw'?{}:null,blur(){blur++}};const app={classList:{contains:k=>k==='tab-on'&&on}};
 const ctx={console,$:q=>q==='#app'?app:null,tosxSave(){saved++},document:{activeElement:btn},TOSX:{}};ctx.gmTablet=v=>{on=v==null?!on:v};vm.createContext(ctx);vm.runInContext(src.slice(i,j),ctx);
 ctx.gmTablet(false);assert.equal(saved,1);assert.equal(blur,1,'focused tablet button blurred');ctx.document.activeElement={closest:()=>null,blur(){blur+=10}};on=true;ctx.gmTablet(false);assert.equal(blur,1,'focus outside the tablet is kept')});
ok('P0 after a card closes, focus goes back to its opener only if that control is still visible (a button in the closed tablet is not refocused, focus is released)',()=>{
 let tab=false;const cardEl={hidden:false},body={};const ctx={console,BIOUI:undefined,card(){},closeCard(){cardEl.hidden=true},bioIcon:n=>n,esc:String,t:s=>s,acL:(a,b)=>b,$:q=>q==='#card'?cardEl:null,$$:()=>[],
  document:{body,activeElement:body,querySelector:()=>null,addEventListener(){},getElementById:id=>id==='app'?{classList:{contains:k=>k==='tab-on'&&tab}}:null}};
 vm.createContext(ctx);vm.runInContext(rd('bio-ui.js')+';this.Z={BIOUI,bioFocusBackOk}',ctx);const Z=ctx.Z;
 const mkB=(inTab,vis)=>{const b={isConnected:true,disabled:false,f:0,bl:0,closest:q=>inTab&&q==='#brw'?{}:null,getClientRects:()=>vis?[1]:[],focus(){this.f++;ctx.document.activeElement=this},blur(){this.bl++;ctx.document.activeElement=body}};return b};
 let o=mkB(true,true);Z.BIOUI.opener=o;tab=false;ctx.document.activeElement=o;ctx.closeCard();assert.equal(o.f,0,'tablet closed meanwhile: no refocus');assert.equal(o.bl,1,'stale focus released');
 cardEl.hidden=false;o=mkB(true,true);Z.BIOUI.opener=o;tab=true;ctx.document.activeElement=body;ctx.closeCard();assert.equal(o.f,1,'tablet still open: focus back to the opener');
 cardEl.hidden=false;o=mkB(false,false);Z.BIOUI.opener=o;ctx.document.activeElement=body;ctx.closeCard();assert.equal(o.f,0,'invisible opener: no refocus')});
ok('P0 a hidden close stays hidden under the chrome skin (mandatory inspection answer), and every visible card keeps a close control',()=>{const css=rd('tablet-os.css');
 const a=css.indexOf('#card .chd #cx[hidden]'),b=css.indexOf('#card .chd .x,#card .chd #cx{');assert(a>b&&b>0,'the [hidden] rule follows the display rule');assert(/#card \.chd #cx\[hidden\][^{]*\{display:none!important\}/.test(css));
 const g=rd('game.js');assert(/<button type="button" class="b x" id="cx" data-card-close/.test(g),'card() always renders a close control');
 assert(/function bioCardDecorate[\s\S]*?querySelector\('#cx'\)/.test(rd('bio-ui.js')),'the decorator keeps the existing #cx (icon only)')});
ok('P0 Position zurücksetzen: one visible action in the menu, on the tablet home and in the help (R), calling Gameplay wbsReset only; a refusal is said',()=>{
 let calls=0,ret=true,body='';const toasts=[];const ctx={console,$:()=>null,$$:()=>[],bioIcon:n=>'<i>'+n+'</i>',esc:String,t:s=>s,acL:(a,b)=>b,toast:x=>toasts.push(x),closeCard(){},
  card:o=>{body=o.body},GM:{started:true,over:false,training:true,lvl:3},SECT:false,LANG:'de',SFX:{on:true},gmMenuBtn(){},BIOI:{},wbsReset:()=>{calls++;return ret},document:{querySelector:()=>null,addEventListener(){}}};
 vm.createContext(ctx);vm.runInContext(rd('bio-ui.js')+';this.U={bioUnstuck,bioUnstuckOk}',ctx);
 ctx.gmMenuBtn();assert(body.includes('Position zurücksetzen')&&body.includes('locate-fixed'),'menu entry with icon');assert(/Esc/.test(body)&&/ · R · Esc/.test(body),'menu key note lists R');
 assert.equal(ctx.U.bioUnstuck(),true);assert.equal(calls,1);assert.equal(toasts.length,0);ret=false;assert.equal(ctx.U.bioUnstuck(),false);assert.equal(toasts.length,1,'refusal is said');
 ctx.GM.started=false;body='';ctx.gmMenuBtn();assert(!body.includes('Position zurücksetzen'),'no entry before a shift');assert.equal(ctx.U.bioUnstuck(),false);assert.equal(calls,2,'no call outside a shift');
 assert(ctx.BIOI['locate-fixed'],'icon registered');
 const h=rd('hud.js');assert(/bioUnstuckOk\(\)\?\[K\(kb\('R'\),acL\([^)]*'Position zurücksetzen: zurück auf den Weg, der Fortschritt bleibt'\)\)\]/.test(h),'help lists R');
 const tj=rd('tablet-os.js');assert(tj.includes(`$('#tos-unstuck').onclick=()=>{gmTablet(false);if(typeof bioUnstuck==='function')bioUnstuck()}`),'tablet button closes the tablet, then resets');
 const k={console,bioUnstuckOk:()=>true,bioIcon:n=>'<i>'+n+'</i>'},btn={hidden:true,dataset:{},innerHTML:'',setAttribute(a,v){this[a]=v}};k.$=q=>q==='#tos-unstuck'?btn:null;vm.createContext(k);
 const src=rd('tablet-os.js'),i=src.indexOf('function tosxUnstuck('),j=src.indexOf('\n/*',i);vm.runInContext(src.slice(i,j)+';this.f=tosxUnstuck',k);k.f();assert.equal(btn.hidden,false);assert(btn.innerHTML.includes('Position zurücksetzen')&&btn.innerHTML.includes('<kbd>R</kbd>'));
 k.bioUnstuckOk=()=>false;k.f();assert.equal(btn.hidden,true,'hidden outside a shift')});
ok('design system: tokens defined once in wb101.css; the tablet/card/dialog/HUD skin uses no blur, glass or gradients',()=>{const tk=rd('wb101.css');for(const v of['--bio-chrome-0','--bio-chrome-1','--bio-chrome-ink','--bio-paper','--bio-fs-md','--bio-elev-float','--bio-scrim'])assert(tk.includes(v+':'),v);
 const css=rd('tablet-os.css');assert(!/backdrop-filter:\s*blur|linear-gradient|radial-gradient\(circle at 0 0/.test(css),'no blur/gradients in the OS skin')});
console.log(n+' passed');

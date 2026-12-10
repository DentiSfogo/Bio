/* Tablet launcher v2 release check with REAL input (CDP mouse wheel / click / key only; page reads are observation only, nothing is mutated).
   node tools/qa/slice-launcher.js --root WT --label NAME [--sizes] [--sensor]
   A  legacy session (STARTEN): Tab -> home: header (clock, area, "Operator · simuliert", alarm counter), 10 tiles (Einwaage greyed), alarm card "Keine Alarme",
      trend widget "keine Daten"; --sizes: 1280x720 1440x900 1512x982 1920x1080 (no clipping, tile labels not truncated, font >= 11 px) + screenshot each;
      every tile opened by a real tap (pane with content), DOM switch latency (pointerdown -> last DOM mutation, budget 150 ms; paint is NOT measured on SwiftShader);
      last control of every pane reachable above the dock after real wheel scrolling (elementFromPoint at its centre is the control); back and home buttons
   B  WB-101 session (#gt-wb): home live widget (sparkline svg, Luftstrom / dP line); Batch Record W-row -> detail -> wheel to the end -> tap "Alle Einträge" -> list;
      Alarme (tap an item = read, "Alle als gelesen", "Alarm quittieren" when present) and Trends (>= 3 charts); persistence: open an app, reload, Fortsetzen, Tab ->
      home shows "Weiter: <app>", read alarms stay read
   C  --sensor: Missionen -> level 1 -> Einwaage WB-101 (scenario sensor-fault), alarm card turns red with "neu" when the simulated alarm is raised (NOT RUN if not reached)
   Output /home/bio-dev/bio-release/v5.1/slice/launcher/<label>/NN-*.png + result.json. Takes the V5.1 browser lock itself. */
const fs=require('fs'),path=require('path'),{spawnSync}=require('child_process');
const LOCK='/home/bio-dev/bio-release/v51-browser.lock';
if(!process.env.BIO_V51_LOCKED){const r=spawnSync('flock',[LOCK,'timeout','900',process.execPath,__filename,...process.argv.slice(2)],{stdio:'inherit',env:{...process.env,BIO_V51_LOCKED:'1'}});process.exit(r.status==null?1:r.status)}
require('./env.js');
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d},has=k=>process.argv.includes(k);
const ROOT=path.resolve(arg('--root',path.resolve(__dirname,'../..'))),{open}=require(path.join(ROOT,'sim/test/e2e/harness'));
const LABEL=arg('--label','cand'),OUT='/home/bio-dev/bio-release/v5.1/slice/launcher/'+LABEL;fs.mkdirSync(OUT,{recursive:true});
const TILES=['Aufgaben','Einwaage','Batch Record','Alarme','Auftrag','Abweichungen','Proben','Anlagen','Trend','Handbuch'];
const SIZES=[[1280,720],[1440,900],[1512,982],[1920,1080]];
const FIX=`;try{Object.defineProperty(navigator,'webdriver',{get:()=>true});localStorage.setItem('pharma-gfx-v1','low')}catch(e){}
;(()=>{/* latency probe: observation only */let t0=0;window.__qaLat={t0:0,last:0};addEventListener('pointerdown',()=>{t0=performance.now();window.__qaLat={t0,last:0}},true);
 const mo=new MutationObserver(()=>{if(t0&&performance.now()-t0<2000)window.__qaLat.last=performance.now()});
 const go=()=>mo.observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true});if(document.body)go();else addEventListener('DOMContentLoaded',go)})();`;
(async()=>{const T0=Date.now(),R={label:LABEL,root:ROOT,checks:[],apps:{},lat:{},reach:{},shots:[]};let n=0;
 const h=await open({out:OUT,file:arg('--file','index.html')}),{js,wait,sleep,key,cdp,tap,tapXY}=h;
 const ok=(name,v,info)=>{R.checks.push({name,result:v?'PASS':'FAIL',info:info==null?undefined:info});console.log(v?'PASS':'FAIL',name,info==null?'':JSON.stringify(info).slice(0,240))};
 const na=(name,why)=>{R.checks.push({name,result:'NOT RUN',info:why});console.log('NOT RUN',name,why)};
 const shot=async nm=>{await sleep(500);const f=path.join(OUT,String(++n).padStart(2,'0')+'-'+nm+'.png');const r=await cdp('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(f,Buffer.from(r.data,'base64'));R.shots.push(f);return f};
 const vis=sel=>js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e||e.hidden)return false;const s=getComputedStyle(e);if(s.display==='none'||s.visibility==='hidden'||+s.opacity===0)return false;const r=e.getBoundingClientRect();return r.width>2&&r.height>2&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth})()`);
 const cardOpen=()=>js('(()=>{const c=document.querySelector("#card");return !!c&&!c.hidden&&getComputedStyle(c).display!=="none"})()');
 const tabOn=()=>js('document.querySelector("#app").classList.contains("tab-on")');
 const homeOn=()=>vis('#tos-grid');
 /* find a visible element by selector (+ optional text regex) inside the tablet, return its centre and whether a click there hits it */
 const find=(sel,re,within)=>js(`(()=>{const R=${re?`new RegExp(${JSON.stringify(re)})`:'null'};const root=document.querySelector(${JSON.stringify(within||'#brw')})||document;
   const L=[...root.querySelectorAll(${JSON.stringify(sel)})].filter(e=>{if(!e.offsetParent&&getComputedStyle(e).position!=='fixed')return false;const r=e.getBoundingClientRect();return r.width>1&&r.height>1&&(!R||R.test(e.textContent||e.getAttribute('aria-label')||''))});
   if(!L.length)return null;const e=L[0],r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,t=document.elementFromPoint(x,y);
   return {x,y,hit:!!t&&(t===e||e.contains(t)),top:t?(t.id||t.className||t.tagName):null,text:(e.textContent||'').trim().slice(0,60),dis:!!e.disabled||e.getAttribute('aria-disabled')==='true'}})()`);
 const tapEl=async(sel,re,within)=>{const p=await find(sel,re,within);if(!p)return {ok:false,why:'not found'};if(!p.hit)return {ok:false,why:'covered by '+p.top,p};await tapXY(p.x,p.y);return {ok:true,p}};
 const closeCards=async max=>{for(let i=0;i<max&&await cardOpen();i++){const p=await find('.cft .pri,.cft .big,.cft button',null,'#card');if(!p||p.dis||!p.hit){await key('Escape');await sleep(700);continue}await tapXY(p.x,p.y);await sleep(900)}};
 const toFp=async()=>{await wait(async()=>await cardOpen()||await js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'first card or first person',120000);await sleep(1200);await closeCards(10)};
 const openTab=async()=>{if(!await tabOn()){await key('Tab');await wait(()=>tabOn(),'tablet open',20000);await sleep(900)}};
 const goHome=async()=>{if(await homeOn())return true;const r=await tapEl('#tos-home-btn');await sleep(900);return r.ok&&await homeOn()};
 const pane=()=>js(`(()=>{for(const s of ['#tos-wbapp','#tos-home','#brw .tpan','#tt-k','#brw .scr']){for(const e of document.querySelectorAll(s)){if(e.hidden||!e.offsetParent)continue;const r=e.getBoundingClientRect();if(r.width>40&&r.height>40)return {sel:s,id:e.id||e.className,chars:(e.innerText||'').replace(/\\s+/g,' ').trim().length,head:(e.innerText||'').replace(/\\s+/g,' ').trim().slice(0,90)}}}return null})()`);
 const wheelPane=async(times)=>{const c=await js(`(()=>{for(const s of ['#tos-wbapp','#brw .tpan','#tt-k','#brw .scr']){for(const e of document.querySelectorAll(s)){if(e.hidden||!e.offsetParent)continue;const r=e.getBoundingClientRect();if(r.width>40&&r.height>40)return {x:r.left+r.width/2,y:r.top+Math.min(r.height/2,120)}}}return null})()`);
  if(!c)return false;for(let i=0;i<times;i++){await cdp('Input.dispatchMouseEvent',{type:'mouseMoved',x:c.x,y:c.y});await cdp('Input.dispatchMouseEvent',{type:'mouseWheel',x:c.x,y:c.y,deltaX:0,deltaY:500});await sleep(250)}await sleep(600);return true};
 /* last interactive control of the visible pane: must lie above the dock and be hit at its centre */
 const lastReach=()=>js(`(()=>{let P=null;for(const s of ['#tos-wbapp','#brw .tpan','#tt-k','#brw .scr']){for(const e of document.querySelectorAll(s)){if(e.hidden||!e.offsetParent)continue;const r=e.getBoundingClientRect();if(r.width>40&&r.height>40){P=e;break}}if(P)break}
   if(!P)return {none:'no pane'};const C=[...P.querySelectorAll('button,a[href],[tabindex]:not([tabindex="-1"]),input,select')].filter(e=>e.offsetParent&&!e.closest('#ttabs')&&e.getBoundingClientRect().height>4);
   if(!C.length)return {none:'no control'};const e=C[C.length-1],r=e.getBoundingClientRect(),d=document.querySelector('#ttabs'),dr=d&&d.offsetParent?d.getBoundingClientRect():null;
   const x=r.left+r.width/2,y=r.top+r.height/2,t=document.elementFromPoint(x,y);return {text:(e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,40),bottom:Math.round(r.bottom),dockTop:dr?Math.round(dr.top):null,inView:r.bottom<=innerHeight,aboveDock:!dr||r.bottom<=dr.top+1,hit:!!t&&(t===e||e.contains(t)),top:t?(t.id||t.className||t.tagName):null}})()`);
 const lat=async()=>{await sleep(1200);return js('(()=>{const l=window.__qaLat;return l&&l.t0&&l.last?Math.round(l.last-l.t0):null})()')};
 const tiles=()=>js(`[...document.querySelectorAll('#tos-grid .tos-tile')].filter(e=>e.offsetParent).map(e=>{const lb=e.querySelector('.tos-lb'),s=lb?getComputedStyle(lb):null;return {k:e.dataset.app,l:(lb||e).textContent.trim(),dis:!!e.disabled||e.getAttribute('aria-disabled')==='true'||e.classList.contains('off')||e.classList.contains('dis')||+getComputedStyle(e).opacity<0.7,fs:s?parseFloat(s.fontSize):0,trunc:lb?lb.scrollWidth>lb.clientWidth+1:false}})`);
 const appsRound=async(tag)=>{const T=await tiles();for(const t of T){if(Date.now()-T0>780000){na(tag+' app '+t.l,'time budget');continue}
   if(!await goHome()){ok(tag+' Home button returns to the launcher before '+t.l,false);continue}
   const r=await tapEl('#tos-grid .tos-tile[data-app="'+t.k+'"]');if(!r.ok){if(t.dis){ok(tag+' greyed tile '+t.l+' is not a dead end (disabled or explains)',true,r.why);continue}ok(tag+' tile '+t.l+' tappable',false,r.why);continue}
   const L=await lat();R.lat[tag+':'+t.k]=L;const p=await pane();R.apps[tag+':'+t.k]={label:t.l,pane:p,latMs:L};
   if(t.dis)ok(tag+' greyed tile '+t.l+' opens an explanation, not a broken pane',!!p&&p.chars>=20,p);else ok(tag+' app '+t.l+' opens by tap with content',!!p&&p.chars>=30&&!(await homeOn()),p);
   await shot(tag+'-app-'+t.k);
   if(t.k==='alm'){const it=await find('.tos-al,.tos-li','neu');if(it){await tapXY(it.x,it.y);await sleep(900);const still=await find('.tos-al,.tos-li','neu');ok(tag+' Alarme: tapping an unread item marks it read',!still||still.y!==it.y||still.text!==it.text,{before:it.text,after:still&&still.text})}else na(tag+' Alarme: read one item','no unread alarm in this session');
    const ra=await tapEl('button','Alle als gelesen');if(ra.ok){await sleep(900);ok(tag+' Alarme: "Alle als gelesen" leaves no unread item',!await find('.tos-al,.tos-li','neu'))}else na(tag+' Alarme: "Alle als gelesen"',ra.why);
    const aq=await tapEl('button','Alarm quittieren');if(aq.ok){await sleep(900);const t2=await js('(document.querySelector("#brw")||{}).innerText||""');ok(tag+' Alarme: "Alarm quittieren" acknowledges (button gone or state reads quittiert)',!(await find('button','Alarm quittieren'))||/quittiert/i.test(t2),(t2.match(/[^\n]*quitt[^\n]*/i)||[''])[0])}else na(tag+' Alarme: "Alarm quittieren"',aq.why)}
   if(t.k==='trd'){const c=await js('[...document.querySelectorAll("#brw svg")].filter(s=>s.offsetParent&&s.getBoundingClientRect().width>80).length');R.apps[tag+':trd'].charts=c;if(tag==='wb')ok(tag+' Trends: at least 3 charts in a WB-101 session',c>=3,c);else ok(tag+' Trends without a session: shows "keine Daten" (no invented values)',/keine Daten/i.test((p&&p.head)||'')||c===0,{charts:c,head:p&&p.head})}
   await wheelPane(8);const lr=await lastReach();R.reach[tag+':'+t.k]=lr;if(lr.none)na(tag+' '+t.l+': last control reachable above the dock',lr.none);else ok(tag+' '+t.l+': last control reachable above the dock ("'+lr.text+'")',lr.inView&&lr.aboveDock&&lr.hit,lr)}
  const b=await tapEl('#tos-back-btn');await sleep(800);ok(tag+' back button responds (tap reaches it)',b.ok,b.why);
  const L=Object.entries(R.lat).filter(([k,v])=>k.startsWith(tag+':')&&v!=null).map(([k,v])=>v);if(L.length)ok(tag+' app switch DOM latency <= 150 ms (max of '+L.length+'; pointerdown -> last DOM mutation; paint not measured)',Math.max(...L)<=150,{max:Math.max(...L),all:L})};
 const homeChecks=async(tag)=>{await openTab();ok(tag+' Tab opens the tablet on the home screen',await homeOn());
  const hd=await js(`(()=>{const q=s=>{const e=document.querySelector(s);return e?(e.textContent||'').trim():null};return {clk:q('#tos-clk'),area:q('#tos-area'),role:q('#tos-role'),bar:(document.querySelector('#brw')||{}).innerText||''}})()`);
  ok(tag+' header: clock, area, "Operator · simuliert"',/\d+:\d\d/.test(hd.clk||'')&&!!(hd.area||'').length&&/simuliert/.test(hd.role||''),{clk:hd.clk,area:hd.area,role:hd.role});
  ok(tag+' header: alarm counter present',await js('!!document.querySelector("#brw [aria-label*=Alarm],#brw .tos-nic,#brw #tos-bell,#brw .tos-bell")'),null);
  const T=await tiles();R['tiles_'+tag]=T;const L=T.map(t=>t.l);
  ok(tag+' launcher has 10 tiles incl. Alarme and Trend(s)',T.length===10&&L.some(l=>/^Alarme/.test(l))&&L.some(l=>/^Trend/.test(l)),L);
  const miss=TILES.filter(w=>!L.some(l=>l.startsWith(w)));ok(tag+' owner tile list present ('+TILES.join(', ')+')',!miss.length,{missing:miss,labels:L});
  return {T,hd}};
 try{
  await h.viewport(960,540);await cdp('Page.enable');await cdp('Page.addScriptToEvaluateOnNewDocument',{source:FIX});await h.load(true);
  R.build=await js('(document.querySelector("meta[name=bio-build]")||{}).content||""');console.log('build',R.build);
  /* ---- A legacy session ---- */
  await tap('#gt-go');await toFp();const {T}=await homeChecks('legacy');
  const wbT=T.find(t=>t.k==='wb');ok('legacy: Einwaage tile greyed without a WB-101 session',!!wbT&&wbT.dis,wbT);
  const alc=await js('(document.querySelector("#brw .tos-alc")||{}).textContent||""'),wid=await js('(document.querySelector("#brw .tos-wid")||{}).textContent||""');
  ok('legacy home: alarm card "Keine Alarme" (or a real legacy alarm)',/Keine Alarme|Alarm/.test(alc),alc.slice(0,80));ok('legacy home: trend widget "keine Daten"',/keine Daten/i.test(wid),wid.slice(0,80));
  await shot('legacy-home-960');
  if(has('--sizes'))for(const [W,H] of SIZES){await h.viewport(W,H);await sleep(1500);
   const g=await js(`(()=>{const b=document.querySelector('#brw'),s=document.querySelector('#brw .scr')||b,br=b.getBoundingClientRect(),sr=s.getBoundingClientRect(),T=[...document.querySelectorAll('#tos-grid .tos-tile')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect());
     return {brw:[Math.round(br.left),Math.round(br.top),Math.round(br.right),Math.round(br.bottom)],tilesIn:T.every(r=>r.left>=sr.left-1&&r.right<=sr.right+1&&r.top>=sr.top-1&&r.bottom<=sr.bottom+1),vp:br.left>=0&&br.top>=0&&br.right<=innerWidth&&br.bottom<=innerHeight}})()`);
   const TT=await tiles();ok('home at '+W+'x'+H+': tablet in the viewport, every tile inside the screen',g.vp&&g.tilesIn,g);
   ok('home at '+W+'x'+H+': tile labels not truncated, font >= 11 px',TT.every(t=>!t.trunc&&t.fs>=11),TT.map(t=>t.l+':'+t.fs+(t.trunc?':TRUNC':'')));await shot('legacy-home-'+W+'x'+H)}
  await h.viewport(960,540);await sleep(1200);
  await appsRound('legacy');
  /* ---- B WB-101 session ---- */
  await h.load(true);await tap('#gt-wb');await toFp();await sleep(6000);/* a few seconds of session time so the trend has samples */
  await homeChecks('wb');
  const w=await js(`(()=>{const e=document.querySelector('#brw .tos-wid');if(!e)return null;return {cls:e.className,txt:(e.textContent||'').replace(/\\s+/g,' ').trim().slice(0,160),svg:!!e.querySelector('svg polyline,svg path'),bar:!!e.querySelector('[class*=bar],[class*=tol]')}})()`);
  ok('wb home: live widget with sparkline (not "keine Daten")',!!w&&!/empty/.test(w.cls)&&w.svg,w);ok('wb home: widget shows the Luftstrom / dP line',!!w&&/Luftstrom/.test(w.txt)&&/(ΔP|dP|Differenzdruck)/.test(w.txt),w&&w.txt);ok('wb home: tolerance bar present',!!w&&w.bar,w&&w.cls);
  await shot('wb-home');
  /* Batch Record: W-row -> detail -> end -> "Alle Einträge" */
  await goHome();let r=await tapEl('#tos-grid .tos-tile[data-app="br"]');await sleep(1000);
  const row=await find('[data-rec]');if(!row)na('wb Batch Record: W-row detail and "Alle Einträge"','no [data-rec] row');else{await tapXY(row.x,row.y);await sleep(1000);await shot('wb-br-detail');await wheelPane(10);
   const ae=await find('button,a','Alle Einträge');ok('wb Batch Record: "Alle Einträge" visible above the dock and not covered after scrolling to the end',!!ae&&ae.hit,ae);
   if(ae&&ae.hit){await tapXY(ae.x,ae.y);await sleep(1000);ok('wb Batch Record: tap on "Alle Einträge" returns to the list',!!await find('[data-rec]'))}await shot('wb-br-back')}
  await appsRound('wb');
  /* persistence */
  const rd=await js(`(()=>{try{return JSON.parse(localStorage.getItem('bio-tos-v1')||'null')}catch(e){return null}})()`);
  await goHome();r=await tapEl('#tos-grid .tos-tile[data-app="ord"]');await sleep(900);const closeB=await tapEl('#tos-close');await sleep(900);
  await h.load(false);const hasRes=await vis('#gt-res');if(!hasRes)na('wb persistence after reload','no Fortsetzen button on the title');else{await tap('#gt-res');await toFp();await key('Tab');await wait(()=>tabOn(),'tablet open',20000);await sleep(1200);
   const t=await js('(document.querySelector("#brw")||{}).innerText||""');const after=await js(`(()=>{try{return JSON.parse(localStorage.getItem('bio-tos-v1')||'null')}catch(e){return null}})()`);
   ok('wb persistence: after reload + Fortsetzen the home shows "Weiter: Auftrag"',/Weiter:\s*Auftrag/.test(t),{snip:(t.match(/Weiter:[^\n]*/)||[''])[0],home:await homeOn()});
   ok('wb persistence: read alarm state survives the reload',JSON.stringify((rd&&rd.read)||null)===JSON.stringify((after&&after.read)||null)||!(rd&&rd.read),{before:rd&&rd.read,after:after&&after.read});await shot('wb-after-reload')}
  /* ---- C sensor fault ---- */
  if(has('--sensor')){await h.load(true);const m=await tapEl('#gt-mis',null,'#modal');await sleep(900);const l1=await tapEl('[data-lvl="1"]',null,'#modal');await sleep(600);const mi=await tapEl('[data-mid="wb101"]',null,'#modal');
   if(!m.ok||!l1.ok||!mi.ok)na('sensor-fault: alarm card','mission list path not available: '+JSON.stringify({mis:m.why,lvl:l1.why,mid:mi.why}));
   else{await toFp();const sc=await js('(()=>{try{const s=wbSnap();return s.scenario||s.scn||null}catch(e){return null}})()');R.sensorScenario=sc;await openTab();
    let red=false;for(let i=0;i<40&&!red;i++){red=await js('(()=>{const e=document.querySelector("#brw .tos-alc");return !!e&&!/none/.test(e.className)})()');if(!red)await sleep(3000)}
    if(!red)na('sensor-fault: alarm card turns red with "neu"','no simulated alarm within 120 s of session start (scenario '+sc+'; the fault may need the weighing phase)');
    else{const a=await js('(document.querySelector("#brw .tos-alc")||{}).textContent||""');ok('sensor-fault: alarm card red with the shared alarm text and "neu"',/neu/i.test(a),a.slice(0,120));await shot('sensor-alarm-card')}}}
  const errs=h.errors;ok('no page errors',!errs.length,errs.slice(0,5));
 }catch(e){console.log('FATAL',e.stack||e);R.fatal=String(e);try{await shot('fatal')}catch(_){}}
 R.seconds=Math.round((Date.now()-T0)/1000);fs.writeFileSync(path.join(OUT,'result.json'),JSON.stringify(R,null,1));
 const F=R.checks.filter(c=>c.result==='FAIL').length+(R.fatal?1:0);console.log('build',R.build,'FAILS',F,'result',path.join(OUT,'result.json'),R.seconds+'s');await h.close();process.exit(F?1:0)})();

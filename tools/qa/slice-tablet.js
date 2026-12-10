/* Tablet + dialog release check with REAL input (CDP mouse/key events only; page reads are observation only).
   Same script for the baseline and the candidate, so the two runs compare directly.
   node tools/qa/slice-tablet.js --label cand|base-fe73c3b [--file index.html] [--big]
   1  title -> STARTEN (tap #gt-go) -> first blocking card: role=dialog, aria-modal, focus inside, Tab x6 stays inside
   2  cards closed with their own buttons (tap) -> first person
   3  Tab key opens the tablet: geometry (centred, bottom), dock hidden while open, close control present
   4  every app (launcher tile, or tab button on builds without a launcher) opened by tap: panel visible with content; screenshot each
      required apps (owner list): Aufgaben, Batch Record, Auftrag, Abweichungen, Proben, Handbuch, Anlagen
   5  launcher Home button returns to the launcher; localStorage 'bio-tos-v1' keeps the last app (candidate only)
   6  close control (tap) closes the tablet; dock visible again
   7  --big: the tablet at 1920x1080 as well;  candidate: wbTerminalCanvas(1024,640) default and {style:'faceplate'} saved as PNG
   Output: /home/bio-dev/bio-release/v5.1/slice/tablet/<label>/NN-*.png + result.json. Takes the V5.1 browser lock itself; < 5 min. */
const fs=require('fs'),path=require('path'),{spawnSync}=require('child_process');
const LOCK='/home/bio-dev/bio-release/v51-browser.lock';
if(!process.env.BIO_V51_LOCKED){const r=spawnSync('flock',[LOCK,process.execPath,__filename,...process.argv.slice(2)],{stdio:'inherit',env:{...process.env,BIO_V51_LOCKED:'1'}});process.exit(r.status==null?1:r.status)}
require('./env.js');/* --root DIR: serve and test another checkout (e.g. the clean candidate worktree); its harness serves DIR/index.html + DIR/assets */
const {open}=require(require('path').join(process.argv.includes('--root')?require('path').resolve(process.argv[process.argv.indexOf('--root')+1]):require('path').resolve(__dirname,'../..'),'sim/test/e2e/harness'));
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d},has=k=>process.argv.includes(k);
const MODE=arg('--mode','legacy'),LABEL=arg('--label','cand')+(MODE==='wb'?'-wb':''),OUT='/home/bio-dev/bio-release/v5.1/slice/tablet/'+LABEL;fs.mkdirSync(OUT,{recursive:true});
const REQ=['Aufgaben','Batch Record','Auftrag','Abweichungen','Proben','Handbuch','Anlagen'];
const FIX=`;try{Object.defineProperty(navigator,'webdriver',{get:()=>true});localStorage.setItem('pharma-gfx-v1','low')}catch(e){}`;
(async()=>{const T0=Date.now(),R={label:LABEL,checks:[],apps:{},shots:[]};let n=0;
 const h=await open({out:OUT,file:arg('--file','index.html')}),{js,wait,sleep,key,cdp,tap}=h;
 const ok=(name,v,info)=>{R.checks.push({name,result:v?'PASS':'FAIL',info:info==null?undefined:info});console.log(v?'PASS':'FAIL',name,info==null?'':JSON.stringify(info).slice(0,200))};
 const na=(name,why)=>{R.checks.push({name,result:'NOT RUN',info:why});console.log('NOT RUN',name,why)};
 const shot=async nm=>{await sleep(500);const f=path.join(OUT,String(++n).padStart(2,'0')+'-'+nm+'.png');const r=await cdp('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(f,Buffer.from(r.data,'base64'));R.shots.push(f);return f};
 const vis=sel=>js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e||e.hidden)return false;const s=getComputedStyle(e);if(s.display==='none'||s.visibility==='hidden'||+s.opacity===0)return false;const r=e.getBoundingClientRect();return r.width>2&&r.height>2&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth})()`);
 const cardOpen=()=>js('(()=>{const c=document.querySelector("#card");return !!c&&!c.hidden&&getComputedStyle(c).display!=="none"})()');
 const tabOn=()=>js('document.querySelector("#app").classList.contains("tab-on")');
 const closeCards=async max=>{for(let i=0;i<max&&await cardOpen();i++){const sel=await js(`(()=>{const c=document.querySelector('#card');const b=[...c.querySelectorAll('.cft .pri,.cft .big,.cft button')].filter(b=>!b.disabled&&b.offsetParent);if(!b.length)return null;b[0].setAttribute('data-qa-x',String(Date.now()%1e6));return '[data-qa-x="'+b[0].getAttribute('data-qa-x')+'"]'})()`);if(!sel){await key('Escape');await sleep(600);continue}await tap(sel);await sleep(900)}};
 try{
  await h.viewport(960,540);await cdp('Page.enable');await cdp('Page.addScriptToEvaluateOnNewDocument',{source:FIX});await h.load(true);
  R.build=await js('(document.querySelector("meta[name=bio-build]")||{}).content||""');console.log('build',R.build);
  await tap(MODE==='wb'?'#gt-wb':'#gt-go');R.mode=MODE;
  await wait(async()=>await cardOpen()||await js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'first card or first person',90000);await sleep(1200);
  if(await cardOpen()){await shot('first-card');
   const d=await js(`(()=>{const b=document.querySelector('#card .cbox');return {role:b&&b.getAttribute('role'),modal:b&&b.getAttribute('aria-modal'),focusIn:document.querySelector('#card').contains(document.activeElement)}})()`);
   ok('first card is role=dialog/alertdialog with aria-modal=true',/dialog/.test(d.role||'')&&d.modal==='true',d);ok('focus is inside the first card',d.focusIn,d);
   let inside=true;for(let i=0;i<6;i++){await key('Tab');if(!await js('document.querySelector("#card").contains(document.activeElement)')){inside=false;break}}ok('Tab x6 keeps focus inside the card',inside);
   await closeCards(8)}else na('first card dialog semantics','no blocking card appeared after STARTEN');
  await wait(async()=>!await cardOpen()&&await js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'first person',90000);await sleep(800);
  if(await tabOn()){await key('Escape');await sleep(600)}
  await shot('fp-before-tablet');const dock0=await vis('#dock');
  await key('Tab');await wait(()=>tabOn(),'tablet open (Tab key)',30000);await sleep(1500);await shot('tablet-open');
  const geo=await js(`(()=>{const e=document.querySelector('#brw');const r=e.getBoundingClientRect();return {x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height),cx:Math.round((r.left+r.right)/2-innerWidth/2),gapBottom:Math.round(innerHeight-r.bottom)}})()`);
  R.geometry960=geo;ok('tablet fully on screen at 960x540',geo.x>=0&&geo.y>=0&&geo.x+geo.w<=960&&geo.y+geo.h<=540,geo);
  const launcher=await js('!!document.querySelector("#tos-grid")');R.launcher=launcher;
  if(launcher){ok('tablet centred horizontally (|dx|<=48px)',Math.abs(geo.cx)<=48,geo);ok('dock hidden while the tablet is open',dock0?!(await vis('#dock')):true,{dockBefore:dock0});
   ok('close control in the status bar is visible',await vis('#tos-close'))}
  /* apps: enumerate what the build offers, open each with a tap */
  const apps=await js(`(()=>{const o=[];for(const b of document.querySelectorAll('#ttabs button[data-tt]')){if(getComputedStyle(b).display==='none')continue;o.push({k:b.dataset.tt,l:(b.textContent||'').replace(/\\s+/g,' ').trim()})}
    for(const t of document.querySelectorAll('#tos-grid [data-app]')){const k=t.dataset.app;const l=(t.textContent||'').replace(/\\s+/g,' ').trim();const x=o.find(a=>a.k===k);if(x)x.tile=l;else o.push({k,l,tile:l})}return o})()`);
  R.appList=apps;console.log('apps',JSON.stringify(apps));
  for(const a of apps){try{
    if(launcher){if(!await vis('#tos-grid')){await tap('#tos-home-btn');await sleep(700)}await tap('#tos-grid [data-app="'+a.k+'"]')}
    else await tap('#ttabs [data-tt="'+a.k+'"]');
    await sleep(1200);
    const sels=['#tos-wbapp','#tt-'+a.k,'#brw .scr'];
    const st=await js(`(()=>{const ok=e=>{if(!e||e.hidden)return false;const s=getComputedStyle(e),r=e.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&r.width>20&&r.height>20};const p=${JSON.stringify(sels)}.map(q=>document.querySelector(q)).find(ok);if(!p)return {found:false};const s=getComputedStyle(p),r=p.getBoundingClientRect();return {found:true,pane:p.id||p.className,visible:s.display!=='none'&&s.visibility!=='hidden'&&r.width>20&&r.height>20,chars:(p.innerText||'').replace(/\\s+/g,' ').trim().length,head:(p.innerText||'').replace(/\\s+/g,' ').trim().slice(0,90)}})()`);
    const f=await shot('app-'+a.k);R.apps[a.k]={label:a.tile||a.l,...st,shot:f};ok('app "'+(a.tile||a.l)+'" opens by tap with content',st.found&&st.visible&&st.chars>=30,st)
    if(a.k==='br'&&await js('!!document.querySelector("#tos-wbapp:not([hidden]) [data-rec]")')){
     await tap('#tos-wbapp [data-rec]');await sleep(1000);const d=await js('(document.querySelector("#tos-wbapp").innerText||"").replace(/\\s+/g," ").slice(0,160)');await shot('app-br-row-detail');
     ok('Batch Record: tap on a W-row opens its detail',/Eintrag/.test(d),d);
     const back=await js(`(()=>{const b=[...document.querySelectorAll('#tos-wbapp button,#tos-wbapp a,#tos-back-btn')].find(e=>/Alle Eintr/.test(e.textContent||'')&&e.offsetParent)||document.querySelector('#tos-back-btn');if(!b)return null;b.setAttribute('data-qa-b','1');return '[data-qa-b="1"]'})()`);
     if(back){await tap(back);await sleep(1000);ok('Batch Record: "Alle Einträge"/back returns to the list',await js('!!document.querySelector("#tos-wbapp [data-rec]")'));await shot('app-br-back')}else ok('Batch Record: back control present',false)}
   }catch(e){R.apps[a.k]={label:a.tile||a.l,error:String(e.message).slice(0,160)};ok('app "'+(a.tile||a.l)+'" opens by tap',false,R.apps[a.k].error)}}
  const labels=apps.map(a=>((a.tile||'')+' '+a.l).toLowerCase());
  for(const q of REQ){const hit=labels.findIndex(l=>l.includes(q.toLowerCase()));ok('required app present: '+q,hit>=0,hit>=0?apps[hit].k:'missing');}
  if(launcher&&has('--sizes')){for(const [vw,vh] of [[1280,720],[1440,900],[1512,982],[1920,1080]]){await h.viewport(vw,vh);await sleep(1800);
    const g=await js(`(()=>{const q=s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return {x:Math.round(r.left),y:Math.round(r.top),r:Math.round(r.right),b:Math.round(r.bottom)}};return {brw:q('#brw'),scr:q('#brw .scr'),dock:(()=>{const d=document.querySelector('#dock');if(!d)return null;const s=getComputedStyle(d);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity>0})()}})()`);
    R['geometry'+vw]=g;ok(`no clipping at ${vw}x${vh} (device and screen inside the viewport)`,!!g.brw&&g.brw.x>=0&&g.brw.y>=0&&g.brw.r<=vw&&g.brw.b<=vh&&(!g.scr||(g.scr.r<=vw&&g.scr.b<=vh)),g);
    ok(`dock hidden at ${vw}x${vh} while the tablet is open`,!g.dock,g.dock);await shot(`tablet-${vw}x${vh}`)}
   await h.viewport(960,540);await sleep(1500)}
  if(launcher){/* Home toggles: first open an app from the launcher, then Home must bring the launcher back */if(await vis('#tos-grid')){await tap('#tos-grid [data-app="br"]');await sleep(900)}await tap('#tos-home-btn');await sleep(800);ok('Home button shows the launcher (from an open app)',await vis('#tos-grid'));await shot('launcher-home');
   const ls=await js('localStorage.getItem("bio-tos-v1")');ok('bio-tos-v1 keeps the last app',!!ls&&/"last":"[a-z]+"/.test(ls),ls);
   await tap('#tos-close');await sleep(1000);ok('close control closes the tablet',!(await tabOn()));ok('dock visible again after close',dock0?await vis('#dock'):true)}
  else{await key('Tab');await sleep(1000);ok('Tab closes the tablet',!(await tabOn()))}
  if(launcher&&has('--reload')){try{const before=JSON.parse(await js('localStorage.getItem("bio-tos-v1")')||'{}');
    await h.load(false);await sleep(1500);const res=await js('(()=>{const b=document.querySelector("#gt-res");return !!b&&!b.disabled&&!!b.offsetParent})()');
    await tap(res?'#gt-res':(MODE==='wb'?'#gt-wb':'#gt-go'));await wait(async()=>await cardOpen()||await js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'resume',90000);await sleep(1200);await closeCards(8);
    await wait(async()=>!await cardOpen()&&await js('document.querySelector("#app").dataset.view==="fp"'),'fp after resume',90000);if(await tabOn()){await key('Escape');await sleep(600)}
    await key('Tab');await wait(()=>tabOn(),'tablet after reload',30000);await sleep(1500);await shot('tablet-after-reload');
    const after=await js(`(()=>({home:!!document.querySelector('#tos-grid')&&!!document.querySelector('#tos-grid').offsetParent,app:(document.querySelector('#brw .scr')||{}).dataset?.app||null,store:localStorage.getItem('bio-tos-v1')}))()`);
    R.reload={before,after,resumedVia:res?'#gt-res':'new start'};ok('after reload the first Tab restores the last app (not the launcher)',!after.home&&(!before.last||after.store.includes('"last":"'+before.last+'"')),R.reload)}catch(e){ok('reload persistence',false,String(e.message).slice(0,160))}}
  if(has('--big')){await h.viewport(1920,1080);await sleep(1500);await key('Tab');await wait(()=>tabOn(),'tablet open 1080',30000);await sleep(1500);await shot('tablet-open-1080');
   R.geometry1080=await js(`(()=>{const r=document.querySelector('#brw').getBoundingClientRect();return {x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}})()`);await key('Escape');await h.viewport(960,540)}
  if(await js('typeof wbTerminalCanvas==="function"')){for(const [nm,opt] of [['terminal-indicator',''],['terminal-faceplate',",{style:'faceplate'}"]]){const u=await js(`(()=>{const r=wbTerminalCanvas(1024,640${opt});const c=r&&(r.toDataURL?r:(r.canvas||r.c||r.cv));return c&&c.toDataURL?c.toDataURL('image/png'):null})()`);if(!u){na('terminal canvas '+nm,'wbTerminalCanvas returned no canvas');continue}const f=path.join(OUT,nm+'.png');fs.writeFileSync(f,Buffer.from(u.split(',')[1],'base64'));R.shots.push(f)}}
  R.errors=h.errors.slice(0,20);ok('no page errors',!h.errors.length,h.errors.slice(0,3));
 }catch(e){R.fatal=String(e.stack||e).slice(0,600);console.error('FATAL',R.fatal);try{await shot('fatal')}catch(_){}}
 R.seconds=Math.round((Date.now()-T0)/1000);R.fails=R.checks.filter(c=>c.result==='FAIL').length;
 fs.writeFileSync(path.join(OUT,'result.json'),JSON.stringify(R,null,1));console.log('FAILS',R.fails,'result',path.join(OUT,'result.json'),R.seconds+'s');
 await h.close();process.exit(R.fatal||R.fails?1:0)})();

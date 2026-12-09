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
const LABEL=arg('--label','cand'),OUT='/home/bio-dev/bio-release/v5.1/slice/tablet/'+LABEL;fs.mkdirSync(OUT,{recursive:true});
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
  await tap('#gt-go');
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
    const sel=a.k==='rec'?'#wbrec, #wb-rec, .wb-rec, #brw .scr':'#tt-'+a.k;
    const st=await js(`(()=>{const p=document.querySelector(${JSON.stringify(sel)});if(!p)return {found:false};const s=getComputedStyle(p),r=p.getBoundingClientRect();return {found:true,visible:s.display!=='none'&&s.visibility!=='hidden'&&r.width>20&&r.height>20,chars:(p.innerText||'').replace(/\\s+/g,' ').trim().length,head:(p.innerText||'').replace(/\\s+/g,' ').trim().slice(0,90)}})()`);
    const f=await shot('app-'+a.k);R.apps[a.k]={label:a.tile||a.l,...st,shot:f};ok('app "'+(a.tile||a.l)+'" opens by tap with content',st.found&&st.visible&&st.chars>=30,st)
   }catch(e){R.apps[a.k]={label:a.tile||a.l,error:String(e.message).slice(0,160)};ok('app "'+(a.tile||a.l)+'" opens by tap',false,R.apps[a.k].error)}}
  const labels=apps.map(a=>((a.tile||'')+' '+a.l).toLowerCase());
  for(const q of REQ){const hit=labels.findIndex(l=>l.includes(q.toLowerCase()));ok('required app present: '+q,hit>=0,hit>=0?apps[hit].k:'missing');}
  if(launcher){await tap('#tos-home-btn');await sleep(800);ok('Home button shows the launcher',await vis('#tos-grid'));await shot('launcher-home');
   const ls=await js('localStorage.getItem("bio-tos-v1")');ok('bio-tos-v1 keeps the last app',!!ls&&/"last":"[a-z]+"/.test(ls),ls);
   await tap('#tos-close');await sleep(1000);ok('close control closes the tablet',!(await tabOn()));ok('dock visible again after close',dock0?await vis('#dock'):true)}
  else{await key('Tab');await sleep(1000);ok('Tab closes the tablet',!(await tabOn()))}
  if(has('--big')){await h.viewport(1920,1080);await sleep(1500);await key('Tab');await wait(()=>tabOn(),'tablet open 1080',30000);await sleep(1500);await shot('tablet-open-1080');
   R.geometry1080=await js(`(()=>{const r=document.querySelector('#brw').getBoundingClientRect();return {x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}})()`);await key('Escape');await h.viewport(960,540)}
  if(await js('typeof wbTerminalCanvas==="function"')){for(const [nm,opt] of [['terminal-indicator',''],['terminal-faceplate',",{style:'faceplate'}"]]){const u=await js(`wbTerminalCanvas(1024,640${opt}).toDataURL('image/png')`);const f=path.join(OUT,nm+'.png');fs.writeFileSync(f,Buffer.from(u.split(',')[1],'base64'));R.shots.push(f)}}
  R.errors=h.errors.slice(0,20);ok('no page errors',!h.errors.length,h.errors.slice(0,3));
 }catch(e){R.fatal=String(e.stack||e).slice(0,600);console.error('FATAL',R.fatal);try{await shot('fatal')}catch(_){}}
 R.seconds=Math.round((Date.now()-T0)/1000);R.fails=R.checks.filter(c=>c.result==='FAIL').length;
 fs.writeFileSync(path.join(OUT,'result.json'),JSON.stringify(R,null,1));console.log('FAILS',R.fails,'result',path.join(OUT,'result.json'),R.seconds+'s');
 await h.close();process.exit(R.fatal||R.fails?1:0)})();

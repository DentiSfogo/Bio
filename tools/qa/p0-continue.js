/* P0 recovery check: New Game / Continue with saves written by older and newer builds, REAL input only.
   One origin (127.0.0.1:PORT) serves several builds as sub-paths, so every build shares one localStorage (like the owner's browser).
   Real mouse / keyboard through Playwright (CDP Input.*); page reads are observation only (no state mutation, no teleport).
   node tools/qa/p0-continue.js --site DIR --plan 'new:b99eeea,cont:fe73c3b,...' [--out DIR] [--fresh] [--profile DIR]
   plan items  new:<build> | wb:<build> (WB-101 button) | cont:<build>[@fixture.json] | load:<build> (title only)   <build> = sub-directory of --site, or "cur" = working tree index.html
   Each step: load (same profile), title screenshot, Continue/New with a real click, wait, then
     WASD hold (position must change), timer (SIM.t advance), objective panel text, mouse look after a click (pointer lock / heading change), Tab = tablet.
   Output: <out>/<NN>-<mode>-<build>/{*.png,result.json,save-before.json,save-after.json,console.txt} + summary.json
   Needs the V5.1 browser lock: flock /home/bio-dev/bio-release/v51-browser.lock timeout 600 node tools/qa/p0-continue.js ... */
const fs=require('fs'),path=require('path'),http=require('http'),{spawnSync}=require('child_process');
const LOCK='/home/bio-dev/bio-release/v51-browser.lock';
if(!process.env.BIO_V51_LOCKED&&!process.argv.includes('--no-lock')){const r=spawnSync('flock',[LOCK,'timeout',process.env.BIO_P0_TIMEOUT||'2700',process.execPath,__filename,...process.argv.slice(2)],{stdio:'inherit',env:{...process.env,BIO_V51_LOCKED:'1'}});process.exit(r.status==null?1:r.status)}
const {loadPlaywright,ARGS}=require('./env.js');
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d},has=k=>process.argv.includes(k);
const SITE=path.resolve(arg('--site','/home/bio-dev/bio-release/v5.1/p0-continue/site')),OUT=path.resolve(arg('--out','/home/bio-dev/bio-release/v5.1/p0-continue/run')),
 PLAN=(arg('--plan','')||'').split(',').filter(Boolean),PROFILE=path.resolve(arg('--profile',path.join(OUT,'profile'))),CUR=path.resolve(arg('--cur',path.join(__dirname,'../..')));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const MIME={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',png:'image/png',jpg:'image/jpeg',json:'application/json',glb:'model/gltf-binary',mp3:'audio/mpeg',ogg:'audio/ogg',webp:'image/webp',bin:'application/octet-stream'};
function serve(){return new Promise(res=>{const s=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);let base=SITE;
  if(p.startsWith('/cur/')){base=CUR;p=p.slice(4)}
  if(p.endsWith('/'))p+='index.html';const f=path.join(base,p);if(!f.startsWith(base)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end('404')}
  r.setHeader('Content-Type',MIME[f.split('.').pop().toLowerCase()]||'application/octet-stream');r.setHeader('Cache-Control','no-store');fs.createReadStream(f).pipe(r)});
  s.listen(0,'127.0.0.1',()=>res({s,port:s.address().port}))})}
const LS_DUMP=`(()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);o[k]=localStorage.getItem(k)}return o})()`;
const FIX=`try{Object.defineProperty(navigator,'webdriver',{get:()=>true});localStorage.setItem('pharma-gfx-v1','low')}catch(e){}`;
(async()=>{
 fs.mkdirSync(OUT,{recursive:true});if(has('--fresh'))fs.rmSync(PROFILE,{recursive:true,force:true});fs.mkdirSync(PROFILE,{recursive:true});
 const {chromium}=loadPlaywright(),srv=await serve();const summary=[];
 let ctx,page;
 /* one browser per step on the same profile (= same origin storage); a stalled page (pointer lock in headless) is killed by profile path, never by pid guess */
 const launch=async()=>{ctx=await chromium.launchPersistentContext(PROFILE,{headless:true,args:ARGS,viewport:{width:960,height:540}});page=ctx.pages()[0]||await ctx.newPage();page.setDefaultTimeout(60000);await page.addInitScript(FIX)};
 const shut=async()=>{try{await Promise.race([ctx.close(),new Promise(r=>setTimeout(r,15000))])}catch(e){}spawnSync('pkill',['-f','--user-data-dir='+PROFILE]);await sleep(1500)};
 let n=0;
 for(const item of PLAN){const [mode,bf]=item.split(':'),[build,seed]=bf.split('@');const tag=String(++n).padStart(2,'0')+'-'+mode+'-'+build,dir=path.join(OUT,tag);fs.mkdirSync(dir,{recursive:true});
  await launch();
  const R={step:tag,mode,build,checks:[],errors:[],console:[]};const ok=(name,v,info)=>{R.checks.push({name,result:v?'PASS':'FAIL',info});console.log(v?'PASS':'FAIL',tag,'['+(R.buildMeta||'?')+']',name,info==null?'':JSON.stringify(info).slice(0,200))};
  const shot=async nm=>{await sleep(500);try{await page.screenshot({path:path.join(dir,nm+'.png'),timeout:60000})}catch(e){R.errors.push('shot '+nm+': '+e.message.split('\n')[0])}};
  page.on('crash',()=>R.errors.push('PAGE CRASH'));page.on('close',()=>R.errors.push('page closed'));const onc=m=>R.console.push(m.type()+': '+m.text().slice(0,400)),one=e=>R.errors.push('pageerror: '+String(e.message||e).slice(0,500));
  page.on('console',onc);page.on('pageerror',one);
  try{
   const url='http://127.0.0.1:'+srv.port+(build==='cur'?'/cur/index.html':'/'+build+'/index.html');
   if(seed){/* precondition: the browser already holds the save of another build (same origin). Set it on a non-game page of the origin, then load the game. */
    await page.goto('http://127.0.0.1:'+srv.port+'/__blank__');const fx=JSON.parse(fs.readFileSync(path.resolve(seed),'utf8'));
    await page.evaluate(o=>{localStorage.clear();for(const k in o)localStorage.setItem(k,o[k])},fx.localStorage||fx);R.seed=seed}
   await page.goto(url,{waitUntil:'load'});
   R.buildMeta=await page.evaluate(()=>(document.querySelector('meta[name=bio-build]')||{}).content||'');
   const before=await page.evaluate(LS_DUMP);fs.writeFileSync(path.join(dir,'localstorage-before.json'),JSON.stringify(before,null,1));
   if(before['pharma-sim-v3'])fs.writeFileSync(path.join(dir,'save-before.json'),before['pharma-sim-v3']);
   /* wait for the title */
   await page.waitForFunction(()=>!!document.querySelector('#gt-go,#mres,#gt-res,.gt'),null,{timeout:120000});await sleep(1500);
   R.title=await page.evaluate(()=>({buttons:[...document.querySelectorAll('#modal button')].map(b=>({id:b.id,text:b.textContent.trim().slice(0,60),disabled:b.disabled})),text:(document.querySelector('#modal')||{}).textContent?.replace(/\s+/g,' ').slice(0,300)}));
   R.notice=await page.evaluate(()=>(document.querySelector('#sv-notice')||{}).textContent||'');R.lsKeysAtTitle=await page.evaluate(()=>Object.keys(localStorage));
   if(seed&&/corrupt|future/.test(seed)){ok('unreadable slot: German notice at the title',/Spielstand/.test(R.notice)&&/gesichert/.test(R.notice),R.notice.slice(0,200));ok('unreadable slot: backup key exists and the slot is not offered as Continue',R.lsKeysAtTitle.some(k=>k.startsWith('pharma-sim-v3.backup.'))&&!R.title.buttons.some(b=>b.id==='gt-res'),R.lsKeysAtTitle)}
   await shot('title');
   if(mode==='load'){summary.push(R);await shut();continue}
   const sel=mode==='cont'?'#gt-res,#mres':mode==='wb'?'#gt-wb':'#gt-go';
   const box=await page.evaluate(s=>{const e=document.querySelector(s);if(!e||e.disabled)return null;const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,id:e.id}},sel);
   ok('title has the '+(mode==='cont'?'Continue':'New Game')+' button',!!box,box);
   if(!box){fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(R,null,1));summary.push(R);await shut();continue}
   await page.mouse.move(box.x,box.y);await page.mouse.down();await sleep(60);await page.mouse.up();
   await page.waitForFunction(()=>window.SIMDBG&&SIMDBG.GM.started,null,{timeout:90000}).catch(()=>{});
   await sleep(2500);
   R.afterStart=await page.evaluate(()=>({started:!!(window.SIMDBG&&SIMDBG.GM.started),modalHidden:document.querySelector('#modal').hidden,cardOpen:!document.querySelector('#card').hidden,toast:(document.querySelector('#toast')||{}).textContent||''}));
   ok('game started after '+mode,R.afterStart.started,R.afterStart);
   await shot('after-start');
   /* close blocking cards with real clicks, like a player */
   const clearCards=async()=>{for(let i=0;i<14;i++){
     const b=await page.evaluate(()=>{const c=document.querySelector('#card');if(!c||c.hidden)return null;const lm=c.querySelector('.lm');
      const pt=e=>{const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}};
      if(lm){const off=[...c.querySelectorAll('[data-lm]')].find(e=>!e.classList.contains('on'));if(off&&!(window.__lmTry=(window.__lmTry||0)+1,window.__lmTry>6))return Object.assign(pt(off),{t:'LMRA '+off.dataset.lm});
       /* a tile that cannot be confirmed (e.g. PPE not worn) is a real answer: stop and ask, like a player who is not ready */
       const stop=c.querySelector('[data-cb="1"]'),sub=c.querySelector('[data-cb="0"]');const e2=off&&stop?stop:sub;window.__lmTry=0;if(e2)return Object.assign(pt(e2),{t:off?'LMRA Stopp, ich frage':'LMRA Freie Bahn'})}
      const e=[...c.querySelectorAll('.cft .pri,.cft .big,.cft button,button')].find(b=>!b.disabled&&b.offsetParent);if(!e)return null;return Object.assign(pt(e),{t:e.textContent.trim().slice(0,30)})});
     if(!b)break;(R.cards||(R.cards=[])).push(b.t);await page.mouse.move(b.x,b.y);await page.mouse.down();await sleep(60);await page.mouse.up();await sleep(900)}};
   await clearCards();
   await sleep(1000);
   const st=()=>page.evaluate(()=>{const S=window.SIMDBG;if(!S)return null;const o=document.querySelector('#mhud .mh-obj'),w=document.querySelector('#way');
    const vis=e=>e&&e.getBoundingClientRect().width>2&&e.getBoundingClientRect().height>2&&getComputedStyle(e).visibility!=='hidden';
    return {x:+S.PL.x.toFixed(3),z:+S.PL.z.toFixed(3),ry:+S.PL.ry.toFixed(3),t:+S.SIM.t.toFixed(2),step:S.SIM.stepI,paused:S.SIM.paused,speed:S.SIM.speed,started:S.GM.started,over:S.GM.over,mis:S.GM.mis&&S.GM.mis.id,lvl:S.GM.lvl,
     clock:(document.querySelector('#clk')||{}).textContent||'',obj:vis(o)?o.textContent.trim().slice(0,200):'',way:vis(w)?w.textContent.trim().slice(0,120):'',
     view:document.querySelector('#app').dataset.view,blk:{dlg:!document.querySelector('#dlg').hidden,brdoc:!document.querySelector('#brdoc').hidden,dcs:document.querySelector('#app').classList.contains('dcs-on')},pl:{mv:S.PL.mv,sg:!!S.PL.sg,lift:!!S.PL.lift,fl:S.PL.fl},hx:(window.HXDBG&&HXDBG.HX&&HXDBG.HX.mode)||'',foc:document.activeElement&&(document.activeElement.id||document.activeElement.tagName),modal:!document.querySelector('#modal').hidden,card:!document.querySelector('#card').hidden,lock:document.pointerLockElement?1:0,tab:document.querySelector('#app').classList.contains('tab-on'),
     hud:[...document.querySelectorAll('#mhud,#hud,#top,#topbar')].map(e=>e.innerText.replace(/\s+/g,' ').slice(0,200)).join(' | ')}});
   const s0=await st();R.s0=s0;console.log(tag,'['+R.buildMeta+']','state0',JSON.stringify(s0));
   /* WASD: hold W then D (real key events) and measure position */
   await page.mouse.move(480,300);
   const trail=[];let moved=false;for(const k of ['KeyW','KeyD','KeyS','KeyA']){const a=await st();await page.keyboard.down(k);await sleep(1800);const b=await st();await page.keyboard.up(k);await sleep(200);const dd=a&&b?Math.hypot(b.x-a.x,b.z-a.z):0;trail.push({key:k,from:[a&&a.x,a&&a.z],to:[b&&b.x,b&&b.z],d:+dd.toFixed(3)});if(dd>0.05)moved=true}
   const s1=await st();R.s1=s1;R.trail=trail;
   ok('WASD moves the player (position changes with at least one key hold)',moved,trail);
   await clearCards();await sleep(2500);const s2=await st();R.s2=s2;
   const sec=c=>{const m=/(\d+):(\d+)/.exec(c||'');return m?+m[1]*60+ +m[2]:0};
   ok('timer advances (HUD clock #clk or SIM.t)',!!s2&&!!s0&&!s2.paused&&(s2.t>s0.t+0.01||sec(s2.clock)>sec(s0.clock)),{t0:s0&&s0.t,t2:s2&&s2.t,clk0:s0&&s0.clock,clk2:s2&&s2.clock,paused:s2&&s2.paused});
   ok('objective panel shows the current objective (after start and after walking)',!!s0&&(s0.obj.length>3)&&!!s2&&(s2.obj.length>3||s2.way.length>3),{obj0:s0&&s0.obj,obj2:s2&&s2.obj,way:s2&&s2.way});
   /* the autosave runs every 8 s of frame time (clamped dt): on SwiftShader that is minutes. Wait (observation only) until the slot exists so the next step has a real save. */
   if(mode!=='cont')for(let i=0;i<60;i++){if(await page.evaluate(()=>!!localStorage.getItem('pharma-sim-v3')))break;await sleep(3000)}
   {const mid=await page.evaluate(LS_DUMP);fs.writeFileSync(path.join(dir,'localstorage-mid.json'),JSON.stringify(mid,null,1));if(mid['pharma-sim-v3'])fs.writeFileSync(path.join(dir,'save-mid.json'),mid['pharma-sim-v3'])}
   fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(R,null,1));
   await page.keyboard.press('Tab');await sleep(1500);const s4=await st();R.s4=s4;ok('Tab opens the tablet',!!s4&&s4.tab,{tab:s4&&s4.tab});await shot('tablet');
   for(let i=0;i<3&&(await st()).tab;i++){await page.keyboard.press(i===0?'Escape':'Tab');await sleep(900)}
   R.tabClosed=!(await st()).tab;ok('tablet closes again (Esc)',R.tabClosed);
   /* mouse look: click on the canvas (pointer lock request), then move the mouse */
   const race=(p,ms,what)=>Promise.race([p,new Promise((_,rj)=>setTimeout(()=>rj(Error('stalled: '+what)),ms))]);
   try{await race((async()=>{
   /* (1) look by dragging (button held), as sim/test/e2e/p0.js: heading must change */
   const ry0=(await st()).ry;await page.mouse.move(300,330);await page.mouse.down();await sleep(120);for(let i=1;i<=10;i++){await page.mouse.move(300+i*22,330);await sleep(60)}await page.mouse.up();await sleep(600);
   const sd=await st();const dragOk=!!sd&&Math.abs(sd.ry-ry0)>0.01;
   /* (2) a click on the view requests the pointer lock (FPC.want / lock granted); headless may or may not grant it, and CDP moves carry no movementX under lock */
   await page.mouse.move(420,300);await page.mouse.down();await sleep(60);await page.mouse.up();
   let fp=null;for(let i=0;i<12;i++){await sleep(500);fp=await page.evaluate(()=>({lock:!!document.pointerLockElement,dot:!document.querySelector('#fpdot').hidden}));if(fp.lock||fp.dot)break}
   R.s3=await st();R.mouseLook={dragOk,ry0,ry1:sd&&sd.ry,fpc:fp};
   ok('mouse look: heading changes by drag',dragOk,{ry0,ry1:sd&&sd.ry,blk:sd&&sd.blk,card:sd&&sd.card});
   if(fp&&(fp.lock||fp.dot))ok('click on the view captures the mouse (pointer lock granted, crosshair shown)',true,fp);else{R.checks.push({name:'click on the view captures the mouse (pointer lock)',result:'NOT RUN',info:'headless Chromium did not grant the lock after the click (observed lock=false); the drag look above is the real-input equivalent. '+JSON.stringify(fp)});console.log('NOT RUN',tag,'pointer lock not granted by headless Chromium')}
   })(),90000,'mouse look')}catch(e){ok('mouse look phase',false,String(e.message))}
   await Promise.race([shot('play'),sleep(40000)]);
   R.exceptions=R.errors.length;
   const after=await Promise.race([page.evaluate(LS_DUMP),new Promise(r=>setTimeout(()=>r({}),20000))]);fs.writeFileSync(path.join(dir,'localstorage-after.json'),JSON.stringify(after,null,1));
   if(after['pharma-sim-v3'])fs.writeFileSync(path.join(dir,'save-after.json'),after['pharma-sim-v3']);
   R.backupKeys=Object.keys(after).filter(k=>/backup/.test(k));
  }catch(e){R.errors.push('driver: '+String(e.message||e).split('\n')[0]);ok('driver run',false,String(e.message||e).split('\n')[0])}
  await shut();
  fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(R,null,1));fs.writeFileSync(path.join(dir,'console.txt'),R.console.concat(R.errors).join('\n'));summary.push(R);
 }
 fs.writeFileSync(path.join(OUT,'summary.json'),JSON.stringify(summary.map(r=>({step:r.step,build:r.buildMeta,checks:r.checks.map(c=>c.result+' '+c.name),errors:r.errors.length})),null,1));
 srv.s.close();
 const bad=summary.reduce((a,r)=>a+r.checks.filter(c=>c.result!=='PASS').length,0);console.log(bad?'FAILED checks: '+bad:'ALL PASS');process.exit(bad?1:0)
})().catch(e=>{console.error(e);process.exit(2)});

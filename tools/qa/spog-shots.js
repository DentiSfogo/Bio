/* Changing room (Garderobe · PSA, BIO-01) screenshots and draw-call/triangle count at the spawn view.
   flock -w 600 /home/bio-dev/bio-team-handoff/heavy.lock node tools/qa/spog-shots.js <tag> [file] [w] [h]
   -> <BIO_EVIDENCE>/spog-<tag>-<view>.png and spog-<tag>.json
   Views:
     01-spawn        real start: tap #gt-go, Escape closes the tablet, no teleport (HUD as the player sees it)
     02-door         CAPTURE ONLY: teleport into the doorway looking into the room, HUD hidden
     03-locker       player placed in front of the PSA locker by teleport, then the REAL E key opens the locker card;
                     03-locker-card = as seen (card on top), 03-locker-open = CAPTURE ONLY with the HUD/card hidden by CSS
     03-locker-closed after Escape (real key) closed the card: the door must be back in its frame
     04-side         CAPTURE ONLY: west wall (coveralls, helmet shelf), HUD hidden
     05-exit         CAPTURE ONLY: from the lockers towards the door (PPE board, dispensers), HUD hidden
     06-bench        CAPTURE ONLY: bench and shoe rack, HUD hidden
     07-light        CAPTURE ONLY: spawn pose, HUD hidden, area light 0xfff0e0 (QA hook SPOG.qaLight) vs current colour
   Teleport/pitch placement is visual capture, never gameplay evidence. VPS: SwiftShader software WebGL, ~1 FPS. */
const fs=require('fs'),path=require('path');
const {open}=require('../../sim/test/e2e/harness');const {PROBE}=require('./probe');
const TAG=process.argv[2]||'cur',FILE=process.argv[3]||'index.html',W=+process.argv[4]||1280,H=+process.argv[5]||720;
const OUT=process.env.BIO_EVIDENCE||'/home/bio-dev/bio-team-handoff/graphics-evidence';fs.mkdirSync(OUT,{recursive:true});
const ONLY=(process.env.SPOG_VIEWS||'').split(',').filter(Boolean);
(async()=>{const h=await open({out:OUT,file:FILE}),{js,wait,sleep,tap,key,shot,cdp}=h;const R={tag:TAG,file:FILE,viewport:[W,H],views:{}};
 const want=v=>!ONLY.length||ONLY.includes(v);
 const frames=async n=>{const f0=await js('window.__gl.frames');await wait(async()=>(await js('window.__gl.frames'))>=f0+n,n+' frames',120000)};
 const hud=async on=>{await js(`(()=>{let s=document.getElementById('__spoghud');if(!s){s=document.createElement('style');s.id='__spoghud';document.head.appendChild(s)}s.textContent=${on?"''":"'body *{visibility:hidden!important}#c{visibility:visible!important}'"};return 1})()`)};
 /* capture-only placement: position, yaw, pitch; pinned by a 10 ms interval until the shot is taken because guide code turns the camera */
 const place=async(x,z,ry,pt)=>{await js(`(()=>{clearInterval(window.__pin);SIMDBG.teleport({x:${x},z:${z},fl:0},${ry});SIMDBG.PL.pt=${pt};window.__pin=setInterval(()=>{SIMDBG.PL.ry=${ry};SIMDBG.PL.pt=${pt}},10);return 1})()`);await frames(3)};
 const snap=async(name)=>{const f=`spog-${TAG}-${name}`;await shot(f);await js('(clearInterval(window.__pin),1)');R.views[name]={png:path.join(OUT,f+'.png'),pos:await js('({x:+SIMDBG.PL.x.toFixed(2),z:+SIMDBG.PL.z.toFixed(2),ry:+SIMDBG.PL.ry.toFixed(3),pt:+SIMDBG.PL.pt.toFixed(3)})')}};
 try{
  await h.viewport(W,H);await cdp('Page.enable');await cdp('Page.addScriptToEvaluateOnNewDocument',{source:PROBE});
  await h.load(true);R.build=await js('(document.querySelector("meta[name=bio-build]")||{}).content||""');
  await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'first-person start',90000);await sleep(2500);
  if(await js('document.querySelector("#app").classList.contains("tab-on")')){await key('Escape');await sleep(800)}
  await frames(3);
  /* 01 spawn view as the game starts (no teleport) + per-frame draw calls / triangles over ~8 s */
  await snap('01-spawn');
  R.spawnStats=await js(`new Promise(r=>{const g=window.__gl,a={c:g.calls,t:g.tris,f:g.frames},t0=performance.now();setTimeout(()=>{const df=g.frames-a.f;r({frames:df,sec:+((performance.now()-t0)/1000).toFixed(1),calls:df?Math.round((g.calls-a.c)/df):0,tris:df?Math.round((g.tris-a.t)/df):0})},8000)})`);
  R.spog=await js('(()=>{const S=window.SPOG;return S?{ok:!!S.ok,stats:S.stats,err:S.err||null}:null})()');
  R.legacyVisible=await js('(()=>{const g=SIMDBG&&window.CHRDBG&&CHRDBG.W3&&CHRDBG.W3.props.spogLegacy;return g?g.visible:null})()');
  await hud(false);
  if(want('02-door')){await place(14.6,8.62,Math.PI,-.06);await snap('02-door')}
  if(want('04-side')){await place(15.75,9.75,Math.PI/2+.12,.02);await snap('04-side')}
  if(want('05-exit')){await place(15.2,11.3,0.25,-.02);await snap('05-exit')}
  if(want('06-bench')){await place(15.6,9.6,Math.PI*.78,-.32);await snap('06-bench')}
  /* 07 light (CAPTURE ONLY, QA hook): spawn pose with the area-light colour suggested for art-shell.js ART_AREA.spog */
  if(want('07-light')&&await js('!!(window.SPOG&&SPOG.qaLight)')){const pos=R.views['01-spawn'].pos;R.lightBefore=await js('SPOG.qaLight()');await js('SPOG.qaLight(0xfff0e0,1.0)');await place(pos.x,pos.z,pos.ry,pos.pt);await snap('07-light-fff0e0');await js('SPOG.qaLight('+R.lightBefore[0]+','+R.lightBefore[1]+')');await place(pos.x,pos.z,pos.ry,pos.pt);await snap('07-light-orig')}
  /* 03 locker: placed in front of the PSA locker (capture), opened with the REAL E key */
  if(want('03-locker')){await hud(true);await place(15.36,11.42,Math.PI,-.12);await snap('03-locker-front');
   await key('KeyE');await wait(()=>js('!document.querySelector("#card").hidden&&!!document.querySelector("#card .lock")'),'PPE card open',30000);
   await frames(6);await snap('03-locker-card');await hud(false);await frames(1);await snap('03-locker-open');
   R.doorOpen=await js('(()=>{const S=window.SPOG;return S&&S.door?+S.door.rotation.y.toFixed(3):null})()');
   await hud(true);await key('Escape');await wait(()=>js('document.querySelector("#card").hidden'),'card closed',20000);await frames(6);await hud(false);await snap('03-locker-closed');
   R.doorClosed=await js('(()=>{const S=window.SPOG;return S&&S.door?+S.door.rotation.y.toFixed(3):null})()')}
  R.errors=h.errors.slice(0,20);
 }catch(e){R.fatal=String(e.stack||e).slice(0,800);console.error(e)}
 fs.writeFileSync(path.join(OUT,`spog-${TAG}.json`),JSON.stringify(R,null,1));console.log(JSON.stringify(R,null,1));await h.close();process.exit(R.fatal?1:0)})();

/* Real pointer/touch UI regression: compact objective, disclosure and screen bounds. */
const assert=require('node:assert/strict');
const {open}=require('./harness');
(async()=>{
 const h=await open({out:'hud-compact-evidence'}),{js,wait,tap,sleep,shot}=h;let failure;
 try{
  await h.viewport(1366,768);await h.load(true);await tap('#gt-go');
  await wait(()=>js('SIMDBG.GM.started&&!document.querySelector("#mhud").hidden'),'mission HUD',60000);
  for(const [w,hg,mobile] of [[1366,768,false],[1920,1080,false],[768,1024,true],[430,932,true],[390,844,true],[320,700,true]]){
   await h.viewport(w,hg,mobile);await sleep(400);
   const a=await js('(()=>{const e=document.querySelector("#mhud"),b=e.querySelector(".mh-main"),r=e.getBoundingClientRect(),d=document.querySelector("#dock").getBoundingClientRect(),other=document.querySelector("#uxo");return {left:r.left,right:r.right,bottom:r.bottom,height:r.height,visible:!e.hidden,expanded:b.getAttribute("aria-expanded"),details:e.querySelector(".mh-expandable").hidden,oneObjective:!other||getComputedStyle(other).display==="none",dockGap:r.top-d.bottom}})()');
   console.log('HUD viewport',w,hg,JSON.stringify(a));
   assert.ok(a.visible&&a.expanded==='false'&&a.details,'starts collapsed '+w);
   assert.ok(a.height>35&&a.height<90,'compact height '+w+': '+a.height);
   assert.ok(a.left>=-1&&a.right<=w+1&&a.bottom<hg,'HUD within viewport '+w);
   assert.ok(a.oneObjective,'redundant objective hidden '+w);
   if(w<=700)assert.ok(a.dockGap>=0,'dock and objective do not overlap '+w);
   await shot('hud-collapsed-'+w);await tap('#mhud .mh-main');
   await wait(()=>js('document.querySelector("#mhud .mh-main").getAttribute("aria-expanded")==="true"'),'open details',6000);
   assert.ok(await js('(()=>{const e=document.querySelector("#mhud");return !e.querySelector(".mh-expandable").hidden&&e.querySelector(".mh-full").textContent===e.querySelector(".mh-obj").textContent&&!!e.querySelector(".mh-dest").textContent})()'),'full details available '+w);
   await shot('hud-expanded-'+w);await tap('#mhud .mh-main');
   await wait(()=>js('document.querySelector("#mhud .mh-main").getAttribute("aria-expanded")==="false"'),'close details',6000);
  }
  assert.deepEqual(h.errors,[],'no browser exceptions');
  console.log('PASS compact HUD, accessible details, mobile and desktop viewport checks');
 }catch(e){failure=e;console.error(e);try{await shot('hud-failure')}catch(_){}}
 finally{await h.close()}if(failure)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});

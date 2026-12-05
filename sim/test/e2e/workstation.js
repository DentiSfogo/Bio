/* Real-input workstation layout gate. No game-state changes or synthetic progress. */
const assert=require('node:assert/strict');
const {open}=require('./harness');
(async()=>{
 const h=await open({out:'demo-visual-evidence'}),{js,wait,tap,at,shot,sleep}=h;let error;
 const click=async s=>{await wait(async()=>{const p=await at(s);return p&&p.hit&&!p.off},s+' clickable',20000);await tap(s)};
 try{
  await h.viewport(1440,900);await h.load(true);await click('#gt-go');
  await wait(()=>js('SIMDBG.GM.started&&!document.querySelector("#mhud").hidden'),'mission started',60000);
  if(await js('!document.querySelector("#card").hidden'))await click('#card #cx');
  await wait(()=>js('document.querySelector("#card").hidden'),'intro closed',15000);
  await click('[data-dock="radio"]');
  await wait(()=>js('!document.querySelector("#card").hidden&&!!document.querySelector("#card .bio-radio-hub")'),'single radio inbox',10000);
  await click('#card [data-cb="0"]');
  await wait(()=>js('!!document.querySelector("#card .phone-box")'),'phone accessible from radio hub',10000);
  await click('#card #cx');
  const status='#bio-status-toggle';
  const verifyStatus=async()=>{
   const before=await at(status);
   assert.ok(before&&before.hit&&!before.off,'status is reachable');
   await click(status);
   await wait(()=>js('document.querySelector("#bio-status-toggle").getAttribute("aria-expanded")==="true"'),'status expanded',5000);
   assert.equal(await js('getComputedStyle(document.querySelector("#spd button[data-sp=\\"20\\"]")).display!=="none"'),true,'expanded time controls available');
   const expanded=await at(status);
   assert.ok(expanded&&expanded.hit&&!expanded.off,'expanded status reachable');
   assert.ok(Math.abs(before.x-expanded.x)<=1&&Math.abs(before.y-expanded.y)<=1,'status stays anchored when details expand');
   // Use real input across live ticks; no synthetic click or game-state manipulation.
   await h.down(expanded.x,expanded.y);
   try{await sleep(1000);const during=await at(status);assert.ok(during&&during.hit&&Math.abs(during.x-expanded.x)<=1&&Math.abs(during.y-expanded.y)<=1,'status remains under pointer during live update')}finally{await h.up()}
   await wait(()=>js('document.querySelector("#bio-status-toggle").getAttribute("aria-expanded")==="false"'),'status collapsed',5000);
  };
  await verifyStatus();
  if(!await js('document.querySelector("#app").classList.contains("tab-on")'))await click('[data-dock="tablet"]');
  for(const [w,height] of [[1440,900],[1024,768],[390,844]]){
   await h.viewport(w,height,w<600);await sleep(650);
   await click('#ttabs [data-tt="ord"]');
   const s=await js('(()=>{const $=s=>document.querySelector(s),r=$("#brw").getBoundingClientRect(),m=$("#mhud").getBoundingClientRect(),d=$("#dock").getBoundingClientRect(),p=$("#bio-tab-progress progress"),rail=$("#bio-comms"),buttons=[...$("#ttabs").querySelectorAll("button")];return {w:r.width,h:r.height,inside:r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1,below:r.top>=m.bottom-2,toolbarClear:r.right<=d.left+2||r.top>=d.bottom-2,progress:p.value/p.max,actual:HUDDBG.MH.o.bar,progressVisible:!$("#bio-tab-progress").hidden,railCorrect:rail.parentElement===(innerWidth<=860?$("#brw .scr"):$("#stage")),buttons:buttons.every(b=>{const x=b.getBoundingClientRect();return x.width>20&&x.height>=40&&x.left>=r.left-1&&x.right<=r.right+1&&x.bottom<=r.bottom+1})}})()');
   console.log('workstation',w,JSON.stringify(s));
   assert.ok(s.inside&&s.below&&s.toolbarClear&&s.buttons,'tablet and controls inside screen '+w);
   if(w>860)assert.ok(s.w>s.h*1.25,'landscape desktop tablet '+w);
   assert.ok(s.progressVisible&&Math.abs(s.progress-s.actual)<1e-9,'signed-row progress matches mission '+w);
   assert.ok(s.railCorrect,'communications rail placement '+w);
   await shot('workstation-'+w);
  }
  await click('#ux-put');
  assert.ok(await js('!document.querySelector("#app").classList.contains("tab-on")'),'close tablet');
  assert.ok(await js('document.querySelector("#bio-comms").parentElement.id==="stage"'),'return communications to game');
  assert.deepEqual(h.errors,[],'no browser exceptions');
  console.log('PASS compact status, landscape tablet, live progress, mobile and communications rail');
 }catch(e){error=e;console.error(e);try{await shot('workstation-failure')}catch(_){}}
 finally{await h.close()}if(error)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});

/* Presentation capture only. Genuine browser-rendered pixels. No simulated success, no state mutation. */
const fs=require('fs');
const {open}=require('../../sim/test/e2e/harness');
(async()=>{const h=await open({out:'presentation-ui'}),{js,wait,tap,key,shot,sleep,at}=h;const result={};
 const click=async s=>{await wait(async()=>{const p=await at(s);return p&&!p.off&&p.hit},s,30000);await tap(s)};
 const vis=s=>js('(()=>{const e=document.querySelector('+JSON.stringify(s)+');return !!e&&e.getBoundingClientRect().width>0})()');
 try{await h.viewport(1440,900);await h.load(true);await sleep(1500);
  result.build=await js('document.querySelector("meta[name=bio-build]")?.content||""');await shot('01-title');
  await click('#gt-ac');await sleep(1500);await shot('02-academy');
  if(await vis('#gt-acback'))await click('#gt-acback');else if(await vis('#gt-back'))await click('#gt-back');
  await click('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'guided start',120000);await sleep(3500);await shot('03-guided');
  if(await js('!document.querySelector("#card").hidden'))await key('Escape');
  await key('Tab');await wait(()=>js('document.querySelector("#app").classList.contains("tab-on")'),'tablet',30000);await sleep(800);await shot('04-tablet');
  await key('Escape');await sleep(700);
  await click('#menubtn');await sleep(700);await click('#m4');
  await wait(()=>js('SIMDBG.GM.over&&!document.querySelector("#modal").hidden'),'early exit report',60000);await shot('05-report-early-exit');
 }catch(e){result.error=String(e);try{await shot('99-capture-stop')}catch(_){}}
 result.errors=h.errors;fs.writeFileSync('presentation-ui/capture.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));await h.close();
 if(result.error)process.exitCode=1
})().catch(e=>{console.error(e);process.exitCode=1});

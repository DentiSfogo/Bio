/* Read-only live UI integration smoke. Fixture opens the DCS; actual selections use pointer input.
   This is not a complete operator mission and must not replace browser-p0. */
const assert=require('node:assert/strict'),{open}=require('./harness');
(async()=>{const h=await open({out:'console-live-evidence'}),{js,tap,at,wait,shot}=h;
 const click=async s=>{await js('(()=>{const e=document.querySelector('+JSON.stringify(s)+');if(e)e.scrollIntoView({block:"nearest"});return !!e})()');await wait(async()=>{const p=await at(s);return p&&p.hit&&!p.off},s,30000);await tap(s)};
 try{await h.viewport(1440,900);await h.load(true);await click('#gt-go');await wait(()=>js('GM.started'),'start',120000);
  if(!await js('document.querySelector("#card").hidden'))await click('#card #cx');
  if(!await js('document.querySelector("#app").classList.contains("tab-on")'))await click('[data-dock="tablet"]');
  await click('#ttabs [data-tt="br"]');await wait(()=>js('!!document.querySelector("#bio-br-live .bc-br-count")'),'batch projection',30000);
  assert.ok(await js('(()=>{const m=bcBatch(ST,ST.findIndex(s=>s.id===GM.mis.from),GM.end,SIM.stepI);return document.querySelector("#bio-br-live .bc-bar").getAttribute("aria-valuenow")===String(bcProgress(m.done,m.total))})()'));await shot('01-batch');
  await click('#ttabs [data-tt="smp"]');await wait(()=>js('!!document.querySelector("#bio-smp-live")'),'sample projection',30000);
  assert.ok(await js('(()=>{const a=Object.values(bcSamples(FLD.smp));return [...document.querySelectorAll("#bio-smp-live strong")].every((e,i)=>e.textContent===String(a[i]))})()'));await shot('02-samples');
  await click('#ttabs [data-tt="dev"]');await wait(()=>js('!!document.querySelector("#bio-dev-live")'),'deviation projection',30000);await shot('03-deviations');
  await js('dcsOpen("HY1","sala");true');await wait(()=>js('!!document.querySelector("#bio-hmi-live")'),'DCS projection',30000);
  assert.ok(await js('document.querySelector("#bio-hmi-live .bc-mass").textContent===fx(tot(E.HY1.m),1)+" kg"'));await shot('04-dcs');
  await click('#hmi [data-sel="R1"]');await wait(()=>js('document.querySelector("#bio-hmi-live")?.dataset.key.startsWith("R1|")'),'equipment switch',30000);
  assert.ok(await js('document.querySelector("#bio-hmi-live .bc-mass").textContent===fx(tot(E.R1.m),1)+" kg"'));await shot('05-dcs-switch');
  assert.deepEqual(h.errors,[]);console.log('PASS live console DOM reflects signed steps, samples and selected equipment');
 }catch(e){console.error(e);try{await shot('99-failure')}catch(_){}process.exitCode=1}finally{await h.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

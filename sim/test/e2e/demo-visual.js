/* Actual browser renders; menu navigation uses only real CDP input. */
const assert=require('node:assert/strict');
const {open}=require('./harness');
(async()=>{const h=await open({out:'demo-visual-evidence'});let failed=false;
 const {js,wait,at,tap,shot,sleep}=h;
 const click=async s=>{await js('(()=>{const e=document.querySelector('+JSON.stringify(s)+');if(e)e.scrollIntoView({block:"nearest"});return !!e})()');await wait(async()=>{const p=await at(s);return p&&p.hit&&!p.off},s,30000);await tap(s)};
 const shown=s=>js('(()=>{const e=document.querySelector('+JSON.stringify(s)+');return !!e&&e.getBoundingClientRect().width>0&&getComputedStyle(e).visibility!=="hidden"})()');
 try{await h.viewport(1440,900);await h.load(true);await shot('01-title');
  await click('#gt-ac');await wait(()=>shown('#card .pg3-path'),'Academy V3',30000);await shot('02-academy');
  assert.ok(await js('document.querySelectorAll("#card [data-pgs]:disabled").length>0'),'prerequisites remain enforced');
  await click('#card #cx');await wait(()=>js('document.querySelector("#card").hidden'),'academy close',30000);
  await click('#gt-pl');await wait(()=>shown('#gt-path-ac'),'training path',30000);await shot('03-betrieb');
  assert.ok(await js('document.querySelector(".gt-foot").textContent.includes("Kein KI-Modelltraining")'));
  await click('#gt-path-ac');await wait(()=>shown('#card .pg3-path'),'academy from plant',30000);await shot('04-academy-from-plant');
  await h.viewport(390,844,true);await sleep(700);await shot('05-academy-mobile');
  assert.ok(await js('(()=>{const s=document.querySelector("#pg-user"),p=document.querySelector("#card .cbd");return s.getBoundingClientRect().right<=p.getBoundingClientRect().right})()'),'Academy user selector fits content');
  assert.ok(await js('(()=>{const r=document.querySelector("#card .cbox").getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1})()'),'Academy inside mobile viewport');
  await click('#card #cx');await wait(()=>js('document.querySelector("#card").hidden'),'mobile close',30000);await shot('06-betrieb-mobile');
  assert.ok(await js('(()=>{const a=document.querySelector(".gt.plant .gt-panel").getBoundingClientRect(),b=document.querySelector(".gt-path").getBoundingClientRect();return a.bottom<=b.top+1})()'),'mobile career panels do not overlap');
  await click('#gt-path-ac');await wait(()=>shown('#card .pg3-path'),'mobile Academy reachable',30000);
  assert.deepEqual(h.errors,[]);assert.deepEqual(h.external,[]);console.log('PASS title, Academy, locked modules, Betrieb, mobile bounds and real navigation');
 }catch(e){failed=true;console.error(e);try{await shot('99-failure')}catch(_){}}
 finally{await h.close()}if(failed)process.exitCode=1
})().catch(e=>{console.error(e);process.exitCode=1});

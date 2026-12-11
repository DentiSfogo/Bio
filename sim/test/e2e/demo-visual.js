/* Actual browser renders; menu navigation uses only real CDP input. */
const assert=require('node:assert/strict');
const {open}=require('./harness');
(async()=>{const h=await open({out:'demo-visual-evidence'});let failed=false;
 const {js,wait,at,tap,shot,sleep}=h;
 const click=async s=>{await js('(()=>{const e=document.querySelector('+JSON.stringify(s)+');if(e)e.scrollIntoView({block:"nearest"});return !!e})()');await wait(async()=>{const p=await at(s);return p&&p.hit&&!p.off},s,30000);await tap(s)};
 const shown=s=>js('(()=>{const e=document.querySelector('+JSON.stringify(s)+');return !!e&&e.getBoundingClientRect().width>0&&getComputedStyle(e).visibility!=="hidden"})()');
 try{await h.viewport(1440,900);await h.load(true);await wait(()=>js('!!document.querySelector(".gt-home-art")&&document.querySelector(".gt-home-art").naturalWidth>0'),'local title artwork',30000);await shot('01-title');
  await click('#gt-ac');await wait(()=>shown('#card .pg3-path'),'Academy V3',30000);await wait(()=>js('(()=>{const M=[...document.querySelectorAll("#card .pg3-mod")],P=[...document.querySelectorAll("#card .pg3-pic")];return M.length>=6&&P.length===M.length&&M.every(m=>{const p=m.querySelector(".pg3-pic");return p&&!!p.querySelector("svg")})&&!document.querySelector("#card .pg3-photo")})()'),'every academy module tile (>=6: modules, WB-101, full plant) has its own local line-art illustration, no photos (sim/lesson.js F07, no stock photos)',30000);await shot('02-academy');
  assert.ok(await js('document.querySelectorAll("#card [data-pgs]:disabled").length>0'),'prerequisites remain enforced');
  await h.key('Tab');
  assert.ok(await js('document.querySelector("#card").contains(document.activeElement)'));
  await h.key('Escape');
  await wait(()=>js('document.querySelector("#card").hidden'),'academy closes with Escape',30000);
  assert.equal(await js('document.activeElement.id'),'gt-ac','Academy restores launcher focus');
  await click('#gt-pl');await wait(()=>shown('#gt-path-ac'),'training path',30000);await shot('03-betrieb');
  assert.ok(await js('document.querySelector(".gt-foot").textContent.includes("Kein KI-Modelltraining")'));
  await click('#gt-path-ac');await wait(()=>shown('#card .pg3-path'),'academy from plant',30000);await shot('04-academy-from-plant');
  await h.viewport(390,844,true);await sleep(700);await shot('05-academy-mobile');
  assert.ok(await js('(()=>{const r=document.querySelector("#card .cbox").getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1})()'),'Academy inside mobile viewport');
  await click('#card #cx');await wait(()=>js('document.querySelector("#card").hidden'),'mobile close',30000);await shot('06-betrieb-mobile');
  await h.viewport(1440,900);
  await h.cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
    const getContext=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...options){
      return /webgl/i.test(kind)?null:getContext.call(this,kind,...options);
    };
  `});
  await h.cdp('Page.navigate',{url:h.url});
  await wait(()=>js('!!window.SIMDBG&&!!document.querySelector("#gt-go:disabled")'),'menu without WebGL',30000);
  assert.equal(await js('document.querySelector("#c").getAttribute("aria-label")'),'Betrieb in 3D');
  await click('#gt-ac');
  await wait(()=>shown('#card [role="status"]'),'Academy graphics notice',30000);
  assert.ok(await js('document.querySelectorAll("#card [data-pgs]").length>0&&[...document.querySelectorAll("#card [data-pgs]")].every(b=>b.disabled)'));
  assert.ok(await js('!document.querySelector("#pg3-l1").disabled'),'non-3D lesson remains available');
  await shot('07-academy-no-webgl');
  await click('#pg3-l1');
  await wait(()=>js('!document.querySelector("#card").hidden&&document.querySelector("#card h3").textContent.includes("Erster Tag")'),'lesson opens without WebGL',30000);
  assert.deepEqual(h.errors,[]);assert.deepEqual(h.external,[]);console.log('PASS title, Academy, locked modules, Betrieb, mobile bounds, keyboard focus and WebGL fallback');
 }catch(e){failed=true;console.error(e);try{await shot('99-failure')}catch(_){}}
 finally{await h.close()}if(failed)process.exitCode=1
})().catch(e=>{console.error(e);process.exitCode=1});

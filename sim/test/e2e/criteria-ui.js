/* Focused WB1 UI regression. Fixture positions the player at WB1 and opens its panel;
   every answer and actual equipment decision uses real CDP pointer input.
   Not a substitute for an end-to-end operator journey. */
const assert=require('node:assert/strict');
const {open}=require('./harness');
(async()=>{const h=await open({out:'wb1-evidence'}),{js,wait,tap,at,sleep,shot}=h;let error;
 const visible=async s=>{await js('document.querySelector('+JSON.stringify(s)+').scrollIntoView({block:"center",behavior:"instant"});true');await wait(async()=>{const p=await at(s);return p&&!p.off&&p.hit},s+' hit target',20000);await tap(s)};
 try{
  await h.viewport(1440,900);await h.load(true);
  await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'start',120000);
  await sleep(1000);
  await js('(()=>{closeCard();const s=GTADBG.spot(SIMDBG.HSI["tag:WB1"]);SIMDBG.teleport({x:s.x,z:s.z,fl:s.fl},s.ry);SIMDBG.PL.pt=s.pt;return true})()');
  await wait(()=>js('puNear("WB1")'),'WB1 fixture location',20000);
  await js('PLANTDBG.plantPanel("WB1","world");true');
  await wait(()=>js('!!document.querySelector("#card .pu [data-pk]:not(:disabled)")'),'WB1 open checks',30000);
  await visible('#card .pu [data-pk]:not(:disabled)');
  await wait(()=>js('!!document.querySelector('+JSON.stringify('[data-crx="ident|0|1"]')+')'),'identity examples',20000);
  const blocked=()=>js('document.querySelector("#pu-ok").disabled&&document.querySelector("#pu-ko").disabled');
  assert.equal(await blocked(),true,'real decisions natively disabled');
  const item=await js('PLANTDBG.PUI.sel');const initial=await js('PLANTDBG.eqView("WB1").items.filter(i=>i.st==="ok").length');
  await visible('[data-crx="ident|0|1"]');
  assert.equal(await blocked(),true,'one example is not enough');
  await visible('[data-crx="ident|1|1"]');
  assert.equal(await blocked(),true,'wrong answer is not enough');
  assert.equal(await js('PLANTDBG.PUI.sel'),item,'wrong answer keeps selected item');
  await shot('wb1-wrong-example');
  await visible('[data-crx="ident|1|0"]');
  assert.equal(await blocked(),false,'correct retry unlocks real buttons');
  assert.equal(await js('PLANTDBG.eqView("WB1").items.filter(i=>i.st==="ok").length'),initial,'examples do not sign equipment records');
  await visible('#pu-ok');
  await wait(()=>js('PLANTDBG.eqView("WB1").items.filter(i=>i.st==="ok").length==='+ (initial+1)),'first actual check',20000);
  assert.equal(await js('document.querySelector("#card").hidden'),false,'panel remains open');
  const next=await js('PLANTDBG.PUI.sel');assert.ok(next&&next!==item,'guided mode advances');
  await wait(()=>js('!!document.querySelector("#card .cr-host")'),'next lesson',20000);
  await shot('wb1-next-check');
  const kind=await js('CRDBG.crKind(PLANTDBG.eqView("WB1").items.find(i=>i.key===PLANTDBG.PUI.sel).k)');
  const examples=await js('CRDBG.CR['+JSON.stringify(kind)+'].ex.map(e=>Number(!!e[2]))');
  for(let i=0;i<examples.length;i++){const s='[data-crx="'+kind+'|'+i+'|'+examples[i]+'"]';if(await js('!!document.querySelector('+JSON.stringify(s)+')'))await visible(s)}
  assert.equal(await blocked(),false,'next item can be decided without reopening');
  await visible('#pu-ok');
  await wait(()=>js('PLANTDBG.eqView("WB1").items.filter(i=>i.st==="ok").length==='+ (initial+2)),'second actual check',20000);
  assert.equal(await js('document.querySelector("#card").hidden'),false);
  await shot('wb1-two-checks');
  await visible('#card #cx');
  assert.equal(await js('document.querySelector("#card").hidden'),true,'close control works');
  await js('PLANTDBG.plantPanel("WB1","world");true');
  assert.equal(await js('PLANTDBG.eqView("WB1").items.filter(i=>i.st==="ok").length'),initial+2,'reopen preserves recorded checks');
  assert.deepEqual(h.errors,[],'no uncaught browser exceptions');
  console.log('PASS WB1 wrong example -> retry -> two successive actual checks without reopening');
 }catch(e){error=e;console.error(e);try{await shot('wb1-regression-failure')}catch(_){}}
 finally{await h.close()}if(error)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});

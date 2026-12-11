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
  /* Direct fixture for the document comparison; use real pointer clicks for each answer. */
  await js('gmDoc();true');await wait(()=>js('!!document.querySelector("#card .tq-docs #tq-doc-count")'),'document comparison',20000);
  assert.ok(await js('[...document.querySelectorAll("#card .cft [data-cb]")].every(b=>b.disabled)'),'document decisions blocked before observations');
  await visible('#card .tq-r[data-i="0"] [data-tq="1"]');
  assert.ok(await js('document.querySelector("#tq-doc-count").textContent.startsWith("1 / 4")'),'document observation progress');
  const contrast=await js(`(()=>{const rgb=c=>c.match(/[\\d.]+/g).slice(0,3).map(v=>+v/255),lum=c=>rgb(c).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0),cr=(fg,bg)=>{const a=lum(fg),b=lum(bg);return(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};const fb=document.querySelector("#card .tq-fb"),row=fb.closest(".tq-r"),nc=document.querySelector("#card .tq-nc");return [cr(getComputedStyle(fb).color,getComputedStyle(row).backgroundColor),cr(getComputedStyle(nc.querySelector("p")).color,getComputedStyle(nc).backgroundColor)]})()`);
  assert.ok(contrast.every(v=>v>=4.5),'document feedback and warning contrast: '+contrast);
  for(let i=1;i<4;i++)await visible('#card .tq-r[data-i="'+i+'"] [data-tq="1"]');
  assert.ok(await js('[...document.querySelectorAll("#card .cft [data-cb]")].every(b=>!b.disabled)'),'document decision unlocked after all observations');
  await shot('document-comparison-readable');await visible('#card #cx');await wait(()=>js('document.querySelector("#card").hidden'),'document close',5000);
  // The document exercise does not equip PPE. Complete the actual locker controls before the production-entry fixture.
  await js('cardPPE();true');await visible('#card [data-cb="0"]');await visible('#card [data-cb="1"]');
  assert.equal(await js('SIMDBG.ppeHas("base")'),true,'base PPE actually equipped');
  await wait(()=>js('document.querySelector("#card").hidden'),'locker closed',10000);
  if(!await js('document.querySelector("#app").classList.contains("tab-on")'))await visible('[data-dock="tablet"]');
  assert.equal(await js('document.querySelector("#app").classList.contains("tab-on")'),true,'reproduce with tablet visible');
  await js('(()=>{closeCard();const s=GTADBG.spot(SIMDBG.HSI["tag:WB1"]);SIMDBG.teleport({x:s.x,z:s.z,fl:s.fl},s.ry);SIMDBG.PL.pt=s.pt;return true})()');
  await wait(()=>js('puNear("WB1")'),'WB1 fixture location',20000);
  // First entry into production is a separate safety task, not a WB1 close failure.
  // Attempt the real panel entry; it must not replace a pending LMRA.
  await js('PLANTDBG.plantPanel("WB1","world");true');
  await wait(()=>js('!!document.querySelector("#card .lm")&&!document.querySelector("#card").hidden'),'first-entry LMRA',20000);
  assert.equal(await js('!!document.querySelector("#card [data-pu-eq]")'),false,'safety review precedes equipment interaction');
  for(const k of ['task','ppe','exit','chg'])await visible('#card [data-lm="'+k+'"]');
  await visible('#card [data-cb="0"]');
  await wait(()=>js('document.querySelector("#card").hidden&&!CORPDBG.CP.lmraPend&&CORPDBG.CP.lmra'),'LMRA completed by real input',10000);
  await js('PLANTDBG.plantPanel("WB1","world");true');
  await wait(()=>js('!!document.querySelector("#card .pu [data-pk]:not(:disabled)")'),'WB1 open checks',30000);
  await js('window.__wbShell=document.querySelector("#card .cbox");window.__wbClose=document.querySelector("#cx");true');
  await visible('#card .pu [data-pk]:not(:disabled)');
  assert.equal(await js('window.__wbShell===document.querySelector("#card .cbox")&&window.__wbClose===document.querySelector("#cx")'),true,'selection preserves card and close target');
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
  await visible('#pu-ko');
  assert.equal(await js('PLANTDBG.PUI.sel'),item,'false nonconforming judgment keeps the current check');
  assert.equal(await js('!!document.querySelector("#card .pu-feedback")'),true,'false alarm gives actionable feedback');
  assert.equal(await js('PLANTDBG.eqView("WB1").items.filter(i=>i.st==="ok").length'),initial,'false alarm does not alter equipment record');
  await shot('wb1-actual-false-alarm');
  await visible('#pu-back');await wait(()=>js('!!document.querySelector("#card .pu [data-pk]:not(:disabled)")'),'back to overview',20000);
  await visible('#card .pu [data-pk]:not(:disabled)');
  assert.equal(await js('PLANTDBG.PUI.sel'),item,'select same check from overview');
  assert.equal(await blocked(),false,'examples remain completed after going back');
  await visible('#pu-ok');
  await wait(()=>js('PLANTDBG.eqView("WB1").items.filter(i=>i.st==="ok").length==='+ (initial+1)),'first actual check',20000);
  assert.equal(await js('document.querySelector("#card").hidden'),false,'panel remains open');
  const next=await js('PLANTDBG.PUI.sel');assert.ok(next&&next!==item,'guided mode advances');
  await wait(()=>js('!!document.querySelector("#card .cr-host")'),'next lesson',20000);
  const live=await js('CKDBG.ckEquipment({h:{id:"tag:WB1"}})');
  assert.equal(live.ok,initial+1,'live tablet reads the actual recorded checks');
  assert.equal(live.total,await js('PLANTDBG.eqView("WB1").items.length'),'live tablet uses actual inspection count');
  assert.equal(live.ko,await js('PLANTDBG.eqView("WB1").items.filter(i=>i.st==="ko").length'),'live tablet reads recorded nonconformities');
  await shot('wb1-next-check');
  const kind=await js('CRDBG.crKind(PLANTDBG.eqView("WB1").items.find(i=>i.key===PLANTDBG.PUI.sel).k)');
  const examples=await js('CRDBG.CR['+JSON.stringify(kind)+'].ex.map(e=>Number(!!e[2]))');
  for(let i=0;i<examples.length;i++){const s='[data-crx="'+kind+'|'+i+'|'+examples[i]+'"]';if(await js('!!document.querySelector('+JSON.stringify(s)+')'))await visible(s)}
  assert.equal(await blocked(),false,'next item can be decided without reopening');
  await visible('#pu-ok');
  await wait(()=>js('PLANTDBG.eqView("WB1").items.filter(i=>i.st==="ok").length==='+ (initial+2)),'second actual check',20000);
  assert.equal(await js('document.querySelector("#card").hidden'),false);
  assert.equal(await js('window.__wbShell===document.querySelector("#card .cbox")&&window.__wbClose===document.querySelector("#cx")'),true,'all refreshes keep stable shell');
  await shot('wb1-two-checks');
  await visible('#pu-back');
  await wait(()=>js('!!document.querySelector("#card .pu [data-pk]:not(:disabled)")'),'overview after two checks',20000);
  await shot('wb1-overview');
  await visible('#card #cx');
  await wait(()=>js('document.querySelector("#card").hidden'),'close control works',5000).catch(async e=>{console.log('close failure state',await js('({title:document.querySelector("#card h3")?.textContent,wb:!!document.querySelector("#card [data-pu-eq]"),lmra:CORPDBG.CP.lmraPend})'));throw e});
  await js('PLANTDBG.plantPanel("WB1","world");true');
  assert.equal(await js('PLANTDBG.eqView("WB1").items.filter(i=>i.st==="ok").length'),initial+2,'reopen preserves recorded checks');
  /* Continue through all remaining checks in the same panel, no closing between checks. */
  await visible('#card .pu [data-pk]:not(:disabled)');
  while(await js('!!document.querySelector("#pu-ok")')){
   const kind=await js('CRDBG.crKind(PLANTDBG.eqView("WB1").items.find(i=>i.key===PLANTDBG.PUI.sel).k)');
   const examples=await js('CRDBG.CR['+JSON.stringify(kind)+'].ex.map(e=>Number(!!e[2]))');
   for(let i=0;i<examples.length;i++){const s='[data-crx="'+kind+'|'+i+'|'+examples[i]+'"]';if(await js('!!document.querySelector('+JSON.stringify(s)+')'))await visible(s)}
   await visible('#pu-ok');
   assert.equal(await js('document.querySelector("#card").hidden'),false);
  }
  assert.equal(await js('PLANTDBG.eqView("WB1").items.filter(i=>i.st==="ok").length'),4,'all four checks completed');
  await shot('wb1-all-checks');
  await visible('#pu-sign');
  await wait(()=>js('PLANTDBG.eqView("WB1").canCommission'),'independent second verification',90000);
  assert.equal(await js('document.querySelector("#card").hidden'),false,'commission becomes available without reopening');
  assert.equal(await js('PLANTDBG.eqView("WB1").record.by!==PLANTDBG.eqView("WB1").verification.by'),true,'distinct verifier');
  /* diagnostic on failure: model vs panel (state source, guidance, panel cache) */
  try{await visible('#pu-com')}catch(e){const d=await js('(()=>{const v=PLANTDBG.eqView("WB1"),n=PLANTDBG.plantNext("WB1"),b=document.querySelector("#pu-com");return JSON.stringify({status:v.status,can:v.canCommission,blockers:v.blockers,rec:v.record&&{st:v.record.status,by:v.record.by},ver:v.verification,next:n&&{act:n.act,why:n.why,who:n.who},pui:{id:PLANTDBG.PUI.id,sig:String(PLANTDBG.PUI.sig).slice(0,300),busy:PLANTDBG.PUI.busy,drawing:PLANTDBG.PUI.drawing},btn:b&&{dis:b.disabled,cls:b.className},card:!document.querySelector("#card").hidden,paused:SIMDBG.SIM&&SIMDBG.SIM.paused})})()').catch(x=>String(x));for(let i=0;i<d.length;i+=380)console.log('PU-DIAG'+i,d.slice(i,i+380));
   const d2=await js('(()=>{const ae=document.activeElement;const r={ae:ae&&(ae.id||ae.tagName),uiTick:typeof updateUI},p=PLANTDBG.plantPanel("WB1");r.redraw=p;const b=document.querySelector("#pu-com");r.btnAfter=b&&{dis:b.disabled};r.sigAfter=String(PLANTDBG.PUI.sig).slice(0,40);return JSON.stringify(r)})()').catch(x=>String(x));console.log('PU-DIAG2',d2);throw e}
  await wait(()=>js('PLANTDBG.eqView("WB1").status==="in-use"'),'commissioned',20000);
  await shot('wb1-in-use');
  assert.deepEqual(h.errors,[],'no uncaught browser exceptions');
  console.log('PASS WB1 wrong answer, four checks, independent verification and commission without reopening');
 }catch(e){error=e;console.error(e);try{await shot('wb1-regression-failure')}catch(_){}}
 finally{await h.close()}if(error)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});

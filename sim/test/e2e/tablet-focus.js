/* Focused tablet workspace: real user input, state-driven progress, responsive layout. */
const assert=require('node:assert/strict');
const {open}=require('./harness');
(async()=>{
 const h=await open({out:'demo-visual-evidence'}),{js,wait,tap,at,shot,sleep}=h;let failure;
 const click=async s=>{await wait(async()=>{const p=await at(s);return p&&p.hit&&!p.off},s+' clickable',20000);await tap(s)};
 const taskActive=()=>js(`(()=>{const p=document.querySelector("#tt-task"),b=document.querySelector('#ttabs [data-tt="task"]');return !!(SIMDBG.GM.tt==="task"&&document.querySelector("#app").classList.contains("tab-on")&&p&&!p.hidden&&p.offsetWidth>0&&p.offsetHeight>0&&b?.classList.contains("on")&&b.getAttribute("aria-selected")==="true")})()`);
 const ready=async()=>{if(await js('!document.querySelector("#card").hidden'))await click('#card #cx');await wait(()=>js('document.querySelector("#card").hidden'),'intro closed',20000);if(!await js('document.querySelector("#app").classList.contains("tab-on")'))await click('[data-dock="tablet"]');await click('#ttabs [data-tt="task"]');await wait(taskActive,'Aufgabe selected and visible',10000)};
 try{
  await h.viewport(1440,900);await h.load(true);await click('#gt-go');
  await wait(()=>js('SIMDBG.GM.started&&!document.querySelector("#mhud").hidden'),'mission started',60000);
  await ready();
  assert.ok(await js('document.querySelector("#ux-sb [data-ux-sim]")?.textContent==="SIMULATION"&&document.querySelector("#ux-put").textContent.includes("Tablet wegstecken")&&document.querySelector("#ux-sb [data-ux-clock]")?.textContent===document.querySelector("#clk").textContent'),'tablet chrome initialized on open, including before the first guide tick');
  await wait(()=>js('!!document.querySelector("#tt-task .ck-task-progress")'),'live task progress',20000);
  for(const [w,height] of [[1440,900],[1024,768],[390,844]]){
   await h.viewport(w,height,w<600);await sleep(500);
   assert.ok(await taskActive(),'Aufgabe remains selected and visible after resize to '+w);
   const s=await js(`(()=>{const p=document.querySelector("#tt-task"),bar=p.querySelector(".ck-task-progress"),c=CKDBG.ckCur(),m=document.querySelector("#bio-tab-progress progress"),details=p.querySelector(".ck-row"),box=p.getBoundingClientRect(),task=p.querySelector(".ck-now").getBoundingClientRect(),act=p.querySelector(".ck-act").getBoundingClientRect();return {value:bar.value,max:bar.max,expected:c.L.filter((x,i)=>x.ok&&c.s.gdn&&c.s.gdn[i]&&i!==c.cur).length,total:c.tot,mission:m.value/m.max,actual:HUDDBG.MH.o.bar,collapsed:!details.open,ordered:act.top>=task.bottom-1,inside:task.left>=box.left-1&&task.right<=box.right+1,sim:document.querySelector("#ux-sb").textContent.includes("SIMULATION"),fakeBattery:!!document.querySelector("#ux-sb .bat")}})()`);
   console.log('task workspace',w,JSON.stringify(s));
   assert.equal(s.value,s.expected);assert.equal(s.max,Math.max(1,s.total));assert.ok(Math.abs(s.mission-s.actual)<1e-9,'mission progress remains separate');
   assert.ok(s.collapsed&&s.ordered&&s.inside&&s.sim&&!s.fakeBattery,'task hierarchy and honest status '+w);
   await shot('tablet-focus-'+w);
   assert.ok(await taskActive(),'Aufgabe stays selected throughout screenshot capture at '+w);
  }
  await h.viewport(1440,900);await sleep(300);
  assert.ok(await taskActive(),'Aufgabe remains visible on desktop return');
  // Explicit navigation must still work in both directions.
  await click('#ttabs [data-tt="br"]');
  await wait(()=>js('SIMDBG.GM.tt==="br"&&!document.querySelector("#tt-br").hidden&&document.querySelector("#tt-br").offsetHeight>0'),'explicit Batch Record navigation',10000);
  await click('#ttabs [data-tt="task"]');await wait(taskActive,'explicit Aufgabe navigation',10000);
  await js('document.querySelector("#tt-task .ck-row summary").scrollIntoView({block:"center",behavior:"instant"});true');
  await click('#tt-task .ck-row summary');
  await sleep(500);
  assert.ok(await taskActive(),'guide ticks preserve selected task tab');assert.ok(await js('document.querySelector("#tt-task .ck-row").open'),'disclosure stays open during live ticks');
  await shot('tablet-focus-expanded');
  await click('#ux-put');
  await wait(()=>js('!document.querySelector("#app").classList.contains("tab-on")'),'tablet closed',10000);
  // Existing trainer preview is an authorized route. No mutation of operator qualification.
  for(const lvl of [1,2]){
   await h.viewport(1440,900);await js('localStorage.setItem("bio-user-v1","TR1");true');await h.load(false);
   await wait(()=>js('PGDBG.PGU.uid==="TR1"'),'trainer preview profile',20000);
   await click('#gt-mis');await click('[data-lvl="'+lvl+'"]');await click('[data-mid="m1"]');
   await wait(()=>js('SIMDBG.GM.started&&SIMDBG.GM.lvl==='+lvl+'&&SIMDBG.GM.pg?.preview'),'authorized mode '+lvl,40000);
   await ready();
   assert.ok(await js('document.querySelector("#ux-sb [data-ux-mode]")?.textContent==='+JSON.stringify(lvl===1?'Selbständige Übung':'Prüfung')),'tablet mode reflects the actual training mode');
   assert.ok(await js('!document.querySelector("#tt-task .ck-task-progress,#tt-task .ck-equipment,#tt-task .ck-row,#tt-task .ck-more")'),'no unrequested guidance in mode '+lvl);
   assert.equal(await js('!!document.querySelector("#tt-task #ck-hint")'),lvl===1,'only independent practice offers recorded help');
   await shot('tablet-focus-mode-'+lvl);
  }
  assert.deepEqual(h.errors,[],'no browser exceptions');
  console.log('PASS real task navigation, separate progress, responsive layout and exam guidance isolation');
 }catch(e){failure=e;console.error(e);try{await shot('tablet-focus-failure')}catch(_){}}
 finally{await h.close()}if(failure)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});

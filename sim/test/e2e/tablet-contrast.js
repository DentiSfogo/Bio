/* Release visual smoke: real tablet navigation, computed contrast, visible comparison button. */
const assert=require('node:assert/strict');
const {open}=require('./harness');
(async()=>{const h=await open({out:'tablet-contrast-evidence'});const {js,wait,tap,at,shot}=h;let failed=false;
 const click=async s=>{await wait(async()=>{const p=await at(s);return p&&p.hit&&!p.off},s+' visible and clickable',20000);await tap(s)};
 try{
  await h.viewport(1440,900);await h.load(true);await click('#gt-go');
  await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'mission started',60000);
  // First-day introduction is a legitimate blocking card, not a tablet defect.
  if(await js('!document.querySelector("#card").hidden'))await click('#card #cx');
  await wait(()=>js('document.querySelector("#card").hidden'),'intro closed',20000);
  if(!await js('document.querySelector("#app").classList.contains("tab-on")'))await click('[data-dock="tablet"]');
  await click('#ttabs [data-tt="ord"]');
  await wait(()=>js('!!document.querySelector("#tt-ord .ux-ord")&&!document.querySelector("#tt-ord").hidden'),'Auftrag page',20000);
  for(const [w,hg] of [[1440,900],[1024,768]]){
   await h.viewport(w,hg);
   const state=await js(`(()=>{const card=document.querySelector("#tt-ord .ux-ord"),btn=card.querySelector("#ux-doc"),lum=c=>c.match(/[\\d.]+/g).slice(0,3).map(v=>+v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0),cr=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)},cs=e=>getComputedStyle(e),bg=cs(card).backgroundColor,r=card.getBoundingClientRect(),tr=document.querySelector("#brw").getBoundingClientRect(),voice=document.querySelector("#uxb"),chip=document.querySelector("#ixchip"),vr=voice?.getBoundingClientRect(),ir=chip?.getBoundingClientRect();return {contrast:[cr(cs(card.querySelector("h3")).color,bg),cr(cs(card.querySelector("p")).color,bg),cr(cs(btn).color,cs(btn).backgroundColor)],cardInside:r.left>=tr.left&&r.right<=tr.right&&r.right<=innerWidth,buttonHeight:btn.getBoundingClientRect().height,promptHidden:cs(document.querySelector("#prompt")).visibility==="hidden",separate:!voice?.classList.contains("on")||!chip||chip.hidden||vr.bottom<=ir.top+1||vr.top>=ir.bottom-1}})()`);
   console.log(w,JSON.stringify(state));assert.ok(state.contrast.every(x=>x>=4.5),'WCAG AA text contrast '+w);assert.ok(state.cardInside&&state.buttonHeight>=44&&state.promptHidden&&state.separate,'tablet and overlay layout '+w);
   await shot('auftrag-'+w);
  }
  await click('#ux-doc');await wait(()=>js('!document.querySelector("#card").hidden&&!!document.querySelector("#card .tq-docs")'),'actual comparison dialog',20000);await shot('comparison-open');
  assert.deepEqual(h.errors,[],'no runtime errors');assert.deepEqual(h.external,[],'no external requests');console.log('PASS Auftrag contrast and layout, real comparison interaction');
 }catch(e){failed=true;console.error(e);try{await shot('failure')}catch(_){}}
 finally{await h.close()}if(failed)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});

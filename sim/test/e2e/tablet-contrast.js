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
   const state=await js(`(()=>{const card=document.querySelector("#tt-ord .ux-ord"),btn=card.querySelector("#ux-doc"),lum=c=>c.match(/[\\d.]+/g).slice(0,3).map(v=>+v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0),cr=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)},cs=e=>getComputedStyle(e),bg=cs(card).backgroundColor,r=card.getBoundingClientRect(),tr=document.querySelector("#brw").getBoundingClientRect(),voice=document.querySelector("#uxb"),chip=document.querySelector("#ixchip"),vr=voice?.getBoundingClientRect(),ir=chip?.getBoundingClientRect();return {contrast:[cr(cs(card.querySelector("h3")).color,bg),cr(cs(card.querySelector("p")).color,bg),cr(cs(btn).color,cs(btn).backgroundColor)],cardInside:r.left>=tr.left&&r.right<=tr.right&&r.right<=innerWidth,buttonHeight:btn.getBoundingClientRect().height,promptHidden:cs(document.querySelector("#prompt")).visibility==="hidden",separate:!voice?.classList.contains("on")||!chip||chip.hidden||cs(chip).display==="none"||vr.bottom<=ir.top+1||vr.top>=ir.bottom-1}})()`);
   console.log(w,JSON.stringify(state));assert.ok(state.contrast.every(x=>x>=4.5),'WCAG AA text contrast '+w);assert.ok(state.cardInside&&state.buttonHeight>=44&&state.promptHidden&&state.separate,'tablet and overlay layout '+w);
   await shot('auftrag-'+w);
  }
  await click('#ux-doc');await wait(()=>js('!document.querySelector("#card").hidden&&!!document.querySelector("#card .tq-docs")'),'actual comparison dialog',20000);await shot('comparison-open');
  await click('#card #cx');
  await wait(()=>js('document.querySelector("#card").hidden'),'comparison closed',10000);
  // Scan all actual tablet routes in each supported mode using the existing trainer-preview
  // profile for independent/exam (never changes operator qualifications).
  const tabs=['task','br','ord','dev','smp','man','eqp'];
  const audit=async(mode,w,hg)=>{
   await h.viewport(w,hg,w<600);
   if(!await js('document.querySelector("#app").classList.contains("tab-on")'))await click('[data-dock="tablet"]');
   for(const tab of tabs){
    await click('#ttabs [data-tt="'+tab+'"]');
    await wait(()=>js('!document.querySelector("#tt-'+tab+'").hidden'),'tab '+tab,12000);
    const state=await js(`(()=>{const pane=document.querySelector("#tt-${tab}"),scr=document.querySelector("#brw .scr"),r=pane.getBoundingClientRect(),s=scr.getBoundingClientRect(),cs=getComputedStyle(pane),m=document.querySelector("#brw .ux-mark").textContent,meta=document.querySelector('meta[name="bio-build"]').content.split(" ")[0],lum=c=>c.match(/[\\d.]+/g).slice(0,3).map(v=>+v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0),cr=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)},bg=e=>{for(let n=e;n&&n!==scr.parentElement;n=n.parentElement){const v=getComputedStyle(n).backgroundColor;if(v!=="rgba(0, 0, 0, 0)"&&v!=="transparent")return v}return cs.backgroundColor},probes=[...pane.querySelectorAll(".ux-ord h3,.ux-ord p,.ck-t,.ck-par,.ck-note,.ck-f p,.ck-s span,.ck-s em,.ck-ref,.mlist button b,.mlist button small,.pu-equip-name,.pu-equip-card small,.dvi b,.dvi small,.small")].filter(e=>e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0&&!e.closest("[hidden]")),bad=probes.map(e=>({text:e.textContent.trim().slice(0,65),ratio:cr(getComputedStyle(e).color,bg(e))})).filter(x=>x.text&&x.ratio<4.5);return {ratio:cr(cs.color,cs.backgroundColor),bad,bounds:r.left>=s.left-1&&r.right<=s.right+1&&r.right<=innerWidth+1,marker:m.includes(meta),worldHidden:getComputedStyle(document.querySelector("#prompt")).visibility==="hidden",closeVisible:document.querySelector("#ux-put").getBoundingClientRect().height>=30,duplicate:getComputedStyle(document.querySelector("#ixchip")).display!=="none",active:[...document.querySelectorAll("#brw .tpan")].filter(x=>!x.hidden).map(x=>x.id)}})()`);
    console.log('TABLET',mode,w,tab,JSON.stringify(state));
    assert.ok(state.ratio>=4.5&&state.bad.length===0,mode+' '+tab+' text contrast: '+JSON.stringify(state.bad));
    assert.ok(state.bounds&&state.marker&&state.worldHidden&&state.closeVisible&&!state.duplicate&&state.active.length===1,mode+' '+tab+' layout and build marker');
    if(w>=1000)await shot(mode+'-'+w+'-'+tab);
   }
  };
  await audit('guided',1440,900);await audit('guided',390,844);
  for(const lvl of [1,2]){
   await h.viewport(1440,900);await js('localStorage.setItem("bio-user-v1","TR1");true');await h.load(false);
   await wait(()=>js('PGDBG.PGU.uid==="TR1"'),'trainer preview profile',20000);await click('#gt-mis');await click('[data-lvl="'+lvl+'"]');await click('[data-mid="m1"]');
   await wait(()=>js('SIMDBG.GM.started&&SIMDBG.GM.lvl==='+lvl+'&&SIMDBG.GM.pg?.preview'),'authorized mode '+lvl,40000);
   if(await js('!document.querySelector("#card").hidden'))await click('#card #cx');
   await wait(()=>js('document.querySelector("#card").hidden'),'preview ready',15000);
   await audit(lvl===1?'independent':'exam',1024,768);
  }
  assert.deepEqual(h.errors,[],'no runtime errors');assert.deepEqual(h.external,[],'no external requests');console.log('PASS Auftrag contrast and layout, real comparison interaction');
 }catch(e){failed=true;console.error(e);try{await shot('failure')}catch(_){}}
 finally{await h.close()}if(failed)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});

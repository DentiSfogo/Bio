/* UI acceptance gate + presentation screenshots: the redesigned screens of the REAL build, reached with real input only
   (CDP mouse/keys; game state is only read). Two sizes per run.   node tools/qa/ui-gate.js [outdir] [WxH,WxH]
   For every screen: a screenshot, plus a list of visible text overlays that overlap each other (> 600 px²) —
   duplicated or stacked instructions show up here. Run under heavy.lock. */
const {open}=require('../../sim/test/e2e/harness.js'),path=require('path');
const OUT=process.argv[2]||path.join(__dirname,'../../docs/presentation/screenshots');
const SIZES=(process.argv[3]||'1920x1080,1280x800').split(',').map(s=>s.split('x').map(Number));
const OVL=`(()=>{const vis=e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>4&&r.height>4&&c.visibility!=='hidden'&&+c.opacity>0.05&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth};
 const L=[...document.querySelectorAll('body *')].filter(e=>{const p=getComputedStyle(e).position;return (p==='absolute'||p==='fixed')&&vis(e)&&(e.innerText||'').trim().length>8&&e.id!=='c'&&(()=>{const r=e.getBoundingClientRect();return r.width*r.height<0.9*innerWidth*innerHeight})()});  /* full-screen layers (#app, #modal backdrop) are containers, not instructions */
 const top=L.filter(e=>!L.some(o=>o!==e&&o.contains(e)));const nm=e=>(e.id?'#'+e.id:e.tagName.toLowerCase()+'.'+[...e.classList].slice(0,2).join('.'))+' «'+(e.innerText||'').trim().slice(0,28).replace(/\\s+/g,' ')+'»';
 const out=[];for(let i=0;i<top.length;i++)for(let j=i+1;j<top.length;j++){const a=top[i].getBoundingClientRect(),b=top[j].getBoundingClientRect();
  const w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(w>0&&h>0&&w*h>600)out.push(nm(top[i])+' × '+nm(top[j])+' '+Math.round(w*h)+'px²')}
 return JSON.stringify({overlays:top.length,overlaps:out})})()`;
(async()=>{const h=await open({out:OUT});const {js,wait,sleep,tap,key,shot,load,errors}=h;const rep=[];
 const vis=s=>js('(()=>{const e=document.querySelector('+JSON.stringify(s)+');if(!e)return false;const r=e.getBoundingClientRect();return r.width>0&&r.top>=0&&r.bottom<=innerHeight})()');
 for(const [W,H] of SIZES){const tag=W+'x'+H;const S=async n=>{await sleep(900);await shot(tag+'-'+n);const o=JSON.parse(await js(OVL));rep.push([tag+'-'+n,o.overlays,o.overlaps]);console.log(tag+'-'+n,'overlays',o.overlays,o.overlaps.length?'OVERLAP '+o.overlaps.join(' | '):'')};
  try{await h.viewport(W,H);await load(true);await sleep(2500);await S('01-titel');
   if(await vis('#gt-ac')){await tap('#gt-ac');await sleep(2500);await S('02-akademie');await load(true);await sleep(2500)}  /* fresh page instead of hunting the close button */
   await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'mission started',300000);await sleep(5000);await S('03-start-garderobe');
   await key('Tab');await wait(()=>js('document.querySelector("#app").classList.contains("tab-on")'),'tablet',30000);await sleep(1500);await S('04-tablet-aufgabe');
   for(const [tt,n] of [['br','05-tablet-batch-record'],['ord','06-tablet-auftrag']]){await wait(()=>vis('#ttabs [data-tt="'+tt+'"]'),'app '+tt,30000);await tap('#ttabs [data-tt="'+tt+'"]');await sleep(1500);await S(n)}
   if(await vis('#ux-doc')){await tap('#ux-doc');await wait(()=>js('!!document.querySelector("#card")&&!document.querySelector("#card").hidden'),'doc card',30000);await sleep(800);await S('07-pruefkarte-dokumente');await key('Escape');await sleep(800)}
   if(!(await js('document.querySelector("#app").classList.contains("tab-on")'))){await key('Tab');await sleep(1200)}
   await key('Tab');await sleep(1200);
   await tap('#menubtn');await sleep(1200);await S('08-menue');
   if(await vis('#m4')){await tap('#m4');await wait(()=>js('SIMDBG.GM.over&&!document.querySelector("#modal").hidden'),'report',60000);await sleep(1200);await S('09-bericht')}
  }catch(e){console.log(tag,'STOP',String(e.message||e).slice(0,200));rep.push([tag,'STOP',String(e.message||e).slice(0,200)])}}
 const ov=rep.filter(r=>Array.isArray(r[2])&&r[2].length).length,stops=rep.filter(r=>r[1]==='STOP').length;
 console.log('ERRORS '+JSON.stringify(errors.slice(0,5)));console.log((stops||errors.length?'UI-GATE FAIL':'UI-GATE DONE')+' screens '+rep.length+' with overlaps '+ov+' stops '+stops);await h.close();process.exit(stops||errors.length?1:0)})();

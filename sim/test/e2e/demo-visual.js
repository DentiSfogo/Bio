/* Actual browser renders; menu navigation uses only real CDP input. */
const assert=require('node:assert/strict');
const {open}=require('./harness');
(async()=>{const h=await open({out:'demo-visual-evidence'});let failed=false;
 const {js,wait,at,tap,shot,sleep}=h;
 const click=async s=>{await js('(()=>{const e=document.querySelector('+JSON.stringify(s)+');if(e)e.scrollIntoView({block:"nearest"});return !!e})()');await wait(async()=>{const p=await at(s);return p&&p.hit&&!p.off},s,30000);await tap(s)};
 const shown=s=>js('(()=>{const e=document.querySelector('+JSON.stringify(s)+');return !!e&&e.getBoundingClientRect().width>0&&getComputedStyle(e).visibility!=="hidden"})()');

 // Detect the real Academy/DCS .pri class collision, clipped text and overlapping CTAs.
 const checkAcademyActions=async(label)=>{
  const issues=await js(`(()=>{
   const hero=document.querySelector('#card .pg3-hero'),cta=hero?.querySelector('.pg3-cta');
   if(!hero||!cta)return ['Academy hero/actions missing'];
   const buttons=[...cta.querySelectorAll('button')],errors=[];
   if(!buttons.length)return ['No Academy actions'];
   const bounds=cta.getBoundingClientRect(),rects=buttons.map(b=>b.getBoundingClientRect());
   const inside=(a,b)=>a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1;
   buttons.forEach((b,i)=>{
    const r=rects[i];
    if(r.width<80||r.height<43||!inside(r,bounds)||b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1)errors.push('Clipped action '+i+': '+Math.round(r.width)+'x'+Math.round(r.height));
    const range=document.createRange();range.selectNodeContents(b);
    for(const tr of range.getClientRects())if(tr.width&&tr.height&&!inside(tr,r))errors.push('Text outside action '+i);
    for(let j=0;j<i;j++){const q=rects[j];if(r.left<q.right-1&&r.right>q.left+1&&r.top<q.bottom-1&&r.bottom>q.top+1)errors.push('Overlapping actions '+j+'/'+i)}
    const x=r.x+r.width/2,y=r.y+r.height/2;
    if(!b.disabled&&x>=0&&x<innerWidth&&y>=0&&y<innerHeight&&!b.contains(document.elementFromPoint(x,y)))errors.push('Action covered '+i);
   });
   if(hero.scrollWidth>hero.clientWidth+1)errors.push('Academy hero horizontal overflow');
   return errors;
  })()`);
  assert.deepEqual(issues,[],label+' Academy action geometry');
 };
 try{await h.viewport(1440,900);await h.load(true);await shot('01-title');
  await click('#gt-ac');await wait(()=>shown('#card .pg3-path'),'Academy V3',30000);await shot('02-academy');
  assert.ok(await shown('#pg3-l1'),'first-day lesson action');
  await checkAcademyActions('1440x900');
  await h.viewport(1280,800);await sleep(300);await checkAcademyActions('1280x800');await shot('02b-academy-1280');
  await h.viewport(1440,900);
  assert.ok(await js('document.querySelectorAll("#card [data-pgs]:disabled").length>0'),'prerequisites remain enforced');
  await click('#card #cx');await wait(()=>js('document.querySelector("#card").hidden'),'academy close',30000);
  await click('#gt-pl');await wait(()=>shown('#gt-path-ac'),'training path',30000);await shot('03-betrieb');
  assert.ok(await js('document.querySelector(".gt-foot").textContent.includes("Kein KI-Modelltraining")'));
  await click('#gt-path-ac');await wait(()=>shown('#card .pg3-path'),'academy from plant',30000);await shot('04-academy-from-plant');
  await h.viewport(390,844,true);await sleep(700);await shot('05-academy-mobile');await checkAcademyActions('390x844');
  await h.viewport(320,640,true);await sleep(300);await checkAcademyActions('320x640');await shot('05b-academy-320');
  await h.viewport(390,844,true);await sleep(300);
  assert.ok(await js('(()=>{const r=document.querySelector("#card .cbox").getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1})()'),'Academy inside mobile viewport');
  await click('#card #cx');await wait(()=>js('document.querySelector("#card").hidden'),'mobile close',30000);await shot('06-betrieb-mobile');
  assert.deepEqual(h.errors,[]);assert.deepEqual(h.external,[]);console.log('PASS title, Academy, locked modules, Betrieb, mobile bounds and real navigation');
 }catch(e){failed=true;console.error(e);try{await shot('99-failure')}catch(_){}}
 finally{await h.close()}if(failed)process.exitCode=1
})().catch(e=>{console.error(e);process.exitCode=1});

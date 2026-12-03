/* Presentation screenshots of the real integrated build, 1920x1080, real CDP input only (no state writes).
   node tools/qa/present-shots.js [outdir]   (default docs/presentation/screenshots; run under heavy.lock)
   Software WebGL on the VPS: image quality is real, frame rate is not representative. */
const {open}=require('../../sim/test/e2e/harness.js'),path=require('path');
const OUT=process.argv[2]||path.join(__dirname,'../../docs/presentation/screenshots');
(async()=>{const h=await open({out:OUT});const {js,wait,sleep,viewport,tap,key,shot,load,errors}=h;const done=[];
 const S=async n=>{await shot(n);done.push(n)};
 const vis=s=>js('(()=>{const e=document.querySelector('+JSON.stringify(s)+');return !!e&&e.getBoundingClientRect().width>0})()');
 try{await viewport(1920,1080);await load(true);await sleep(3000);await S('01-titel-operator-training');
  for(const [id,n] of [['#gt-mis','02-missionen-uebersicht'],['#gt-ac','03-akademie-uebersicht'],['#gt-pl','04-betrieb-anlage']]){
   if(await vis(id)){await tap(id);await sleep(2500);await S(n);if(await vis('#gt-back')){await tap('#gt-back');await sleep(1500)}}}
  await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started'),'mission started',240000);await sleep(6000);await S('05-garderobe-start-alex');
  await key('Tab');await sleep(2500);await S('06-tablet-aufgabe');await key('Tab');await sleep(1500);
  await key('KeyW','down');await sleep(4000);await key('KeyW','up');await sleep(1500);await S('07-garderobe-psa-rundgang');
  await key('KeyW','down');await sleep(6000);await key('KeyW','up');await sleep(1500);await S('08-anlage-korridor');
  await tap('#menubtn');await sleep(1200);await S('09-menue');await tap('#m4');
  await wait(()=>js('SIMDBG.GM.over&&!document.querySelector("#modal").hidden'),'report',60000);await sleep(1500);await S('10-bericht-debrief');
 }catch(e){console.log('STOP '+String(e.message||e).slice(0,200))}
 console.log('SHOTS '+done.join(','));console.log('ERRORS '+JSON.stringify(errors.slice(0,5)));await h.close();process.exit(0)})();

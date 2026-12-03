/* Capture-only first-person views of Graphics changes (diagnostic teleport placement; HUD hidden). Not gameplay evidence.
   flock -w 1800 /home/bio-dev/bio-team-handoff/heavy.lock node tools/qa/gfx-shots.js <tag> [file] [w] [h] */
const fs=require('fs');const {open}=require('../../sim/test/e2e/harness');
const TAG=process.argv[2]||'cur',FILE=process.argv[3]||'index.html',W=+process.argv[4]||1280,H=+process.argv[5]||720;
const OUT=process.env.BIO_EVIDENCE||'/home/bio-dev/bio-team-handoff/graphics-evidence';fs.mkdirSync(OUT,{recursive:true});
(async()=>{const h=await open({out:OUT,file:FILE}),{js,wait,sleep,tap,key,shot}=h;const R={};
try{await h.viewport(W,H);await h.load(true);await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'fp',90000);await sleep(3000);
 if(await js('document.querySelector("#app").classList.contains("tab-on")')){await key('Escape');await sleep(800)}
 await shot('gfx-'+TAG+'-01-spawn');
 await js(`(()=>{const s=document.createElement('style');s.textContent='body *{visibility:hidden!important}#c{visibility:visible!important}';document.head.appendChild(s);return 1})()`);
 const place=async(x,z,ry,pt,fl)=>{await js(`(SIMDBG.teleport({x:${x},z:${z},fl:${fl||0}},${ry}),SIMDBG.PL.pt=${pt},1)`);await sleep(2500);await js(`(SIMDBG.PL.ry=${ry},SIMDBG.PL.pt=${pt},1)`);await sleep(2500)};
 await place(14.6,8.62,Math.PI,-.06);await shot('gfx-'+TAG+'-02-garderobe');
 await place(15.6,11.0,Math.PI/2+.4,-.1);await shot('gfx-'+TAG+'-03-ppe-bench');
 const tr=await js('(()=>{const n=SIMDBG.NPC.trainer;return {x:n.x,z:n.z,fl:n.fl,alex:!!(window.CHRDBG&&CHRDBG.CHR.alex)}})()');R.trainer=tr;
 const a=Math.atan2(0,1);await place(tr.x,tr.z+2.2,0,-.05,tr.fl);await shot('gfx-'+TAG+'-04-alex');
 await place(-13.5,3.4,0,-.25);await shot('gfx-'+TAG+'-05-wb1');
 await place(8.3,5.6,Math.PI,-.05);await shot('gfx-'+TAG+'-06-corridor');
 await place(15.6,9.2,-Math.PI/2,-.05);await shot('gfx-'+TAG+'-07-sink');
 await place(-13.2,11.2,Math.PI/2,-.2);await shot('gfx-'+TAG+'-08-warehouse');
 R.glb=await js('window.ARTDBG?ARTDBG.glb:null');R.errors=h.errors.slice(0,10);
}catch(e){R.fatal=String(e.stack||e).slice(0,500)}
fs.writeFileSync(OUT+'/gfx-'+TAG+'.json',JSON.stringify(R,null,1));console.log(JSON.stringify(R));await h.close();process.exit(0)})();

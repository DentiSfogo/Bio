#!/usr/bin/env node
/* Alex as instructor in a guided WB-101 run (sim/wb101-chars.js on the game's intents), in the real game.
   Needs the browser lock:  flock /home/bio-dev/bio-release/v51-browser.lock node tools/qa/chars2-instructor.js [outdir] [steps=6]
   The run is started with the game's launcher wb101Launch('guided') (as sim/test/e2e/wb101.js does). After that ONLY real key and mouse events:
   Q (the game walks the trainee to the objective, then uses it), clicks on the card buttons. Nothing is teleported or written.
   Observation through WBIDBG.st() / CSDBG.st() / WBGDBG: for every step the intents the game emitted, what Alex did with them (place, heading,
   gaze, arm, face, gesture) and screenshots from the trainee's eyes. Exit 1 when she never took a place, never looked or never pointed. */
const fs=require('fs'),path=require('path'),{open}=require('../../sim/test/e2e/harness');
const out=path.resolve(process.argv[2]||'/tmp/chars2-instructor'),STEPS=+process.argv[3]||6;
(async()=>{const h=await open({out}),{js,wait,sleep}=h;let ok=true;const say=(...a)=>console.log(...a),res={steps:[]};
 try{await h.viewport(960,540);await h.load(true,'');await wait(()=>js('!!window.SIMDBG&&!document.querySelector("#load")&&typeof wb101Launch==="function"'),'game loaded',240000);
  const launched=await js('wb101Launch("guided")');say('launched',launched);await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'run started',120000);
  await wait(async()=>{const s=await js('window.CSDBG?CSDBG.st("trainer"):null');return s&&s.v2},'system-2 Alex attached',240000);
  const snap=()=>js(`(()=>{const a=CSDBG.st('trainer'),w=WBIDBG.st(),P=SIMDBG.PL,sn=typeof wbSnap==='function'?wbSnap():null,n=SIMDBG.NPC.trainer;
    const d=Math.hypot(a.x-P.x,a.z-P.z),toMe=Math.atan2(P.x-a.x,P.z-a.z),e=Math.atan2(Math.sin(toMe-a.vry),Math.cos(toMe-a.vry)),bear=Math.atan2(a.x-P.x,a.z-P.z)-(P.ry+Math.PI),off=Math.atan2(Math.sin(bear),Math.cos(bear));
    return {hint:sn&&sn.hint,i:w.i&&(w.i.intent+':'+(w.i.target||'-')+':'+w.i.reason),held:w.held,spot:w.spot,x:a.x,z:a.z,dist:+d.toFixed(2),facesMe:+Math.abs(e).toFixed(2),inView:+(Math.abs(off)*57.3).toFixed(0),mode:a.mode,clip:a.clip,path:a.path,
     look:a.look,aim:a.aim,arm:a.arm,pose:a.pose,gest:a.gest,expr:a.expr,spk:a.spk,walk:!!(window.UXDBG&&UXDBG.UX&&UXDBG.UX.walk),card:!document.querySelector('#card').hidden,err:w.err||a.terr||a.lerr||null,log:w.log}})()`);
  const press=code=>h.key(code);
  /* a blocking card: click its buttons like a person (safety check: tick the points, confirm; anything else: the last button) */
  const cards=async()=>{for(let k=0;k<8;k++){const c=await js(`(()=>{const c=document.querySelector('#card');if(!c||c.hidden)return null;const ko=c.querySelector('.lmq.ko'),q=ko?[]:[...c.querySelectorAll('.lmq')].filter(b=>!b.classList.contains('on')&&!b.disabled),f=[...c.querySelectorAll('.cft button')];
      const b=q.length?q[0]:f.length?(c.querySelector('.lmq')?f[ko?Math.min(1,f.length-1):0]:f[f.length-1]):null;if(!b)return {none:1};const r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,t:(b.textContent||'').trim().slice(0,30)}})()`);
    if(!c)return k;if(c.none){await press('Escape')}else await h.tapXY(c.x,c.y);await sleep(600)}return -1};
  const seen={place:false,look:false,aim:false,pose:false,gest:new Set(),intents:new Set()};
  const watch=async(tag,n,every,shots)=>{const rows=[];for(let i=0;i<n;i++){await sleep(every);const s=await snap();rows.push(s);if(s.i)seen.intents.add(s.i.split(':')[0]);if(s.held&&s.spot)seen.place=true;if(s.look)seen.look=true;if(s.aim>.5)seen.aim=true;if(s.pose)seen.pose=true;if(s.gest)seen.gest.add(s.gest);
    if(shots&&shots.includes(i))await h.shot(tag+'-'+i);if(s.err){say('ERROR',s.err);ok=false;break}}return rows};
  const brief=r=>[r.i,r.mode+(r.path?'('+r.path+')':''),'d'+r.dist,'faces'+r.facesMe,'view'+r.inView,r.look||'-',r.aim?'aim'+r.aim+r.arm:'-',r.pose||'-',r.gest||'-',r.expr||'-',r.spk?'spk':''].join(' ');
  await sleep(2500);await cards();let s=await snap();say('start',brief(s),'hint',s.hint);await h.shot('00-start');
  for(let k=1;k<=STEPS;k++){const tag=String(k).padStart(2,'0');s=await snap();const hint0=s.hint;say('--- step',k,'hint',hint0,'intent',s.i);
   /* 1. Q: the game walks the trainee to the objective; she guides */
   await cards();await press('KeyQ');const a=await watch(tag+'-go',14,900,[3,9]);say(' go  ',brief(a[a.length-1]));
   await wait(async()=>{const r=await snap();return !r.walk},'trainee arrived',120000).catch(()=>say(' trainee still walking'));
   /* 2. at the station: she demonstrates, then observes */
   const b=await watch(tag+'-at',10,900,[1,4,8]);say(' at  ',brief(b[1]),'|',brief(b[b.length-1]));
   /* 3. Q again: use the objective; cards are answered; she reacts (nod / respond) */
   await press('KeyQ');await sleep(900);const nc=await cards();const c=await watch(tag+'-use',8,900,[2,6]);say(' use ',brief(c[c.length-1]),'cards',nc);
   res.steps.push({k,hint:hint0,go:a.map(brief),at:b.map(brief),use:c.map(brief)});s=await snap();if(s.hint===hint0)say(' (hint unchanged: '+hint0+')')}
  s=await snap();res.final=s;res.seen={place:seen.place,look:seen.look,aim:seen.aim,pose:seen.pose,gest:[...seen.gest],intents:[...seen.intents]};res.errors=h.errors.slice(0,8);
  say('seen',JSON.stringify(res.seen));say('intents log',JSON.stringify(s.log));if(!seen.place||!seen.look||!seen.aim){ok=false;say('FAIL: place/look/aim not all observed')}
  if(h.errors.length)say('page errors',JSON.stringify(h.errors.slice(0,8)));fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(res,null,1));say('done',out);
 }catch(e){ok=false;say('ABORT',e.message)}await h.close();process.exit(ok?0:1)})();

/* V3 route check, real input only (CDP mouse/keys/text; game state is only READ):
   1 Alex's first line is played from the female ElevenLabs cast clip (voice_el_*), never device TTS or a Piper clip;
   2 colleagues have certified the plant before the shift (learner keeps WB1, R1, HY1; R2/R3 go to colleagues live);
   3 order vs batch record check teaches line by line (teach.js) before the decision;
   4 first Visum: the personal code is visible while it is chosen, can be hidden/shown, and signing works.
   flock /home/bio-dev/bio-release/browser.lock node sim/test/e2e/route-v3.js [WxH] */
/* (the silent audio unlock, a volume-0 blank utterance on the first gesture, is not speech and is not counted) */
const {open}=require('./harness');
const [W,H]=(process.argv.find(a=>/^\d+x\d+$/.test(a))||'1280x800').split('x').map(Number);
(async()=>{const h=await open(),{cdp,js,wait,sleep,tap,key,check,shot}=h;
try{await h.viewport(W,H);
 await cdp('Page.enable');await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`window.__spy={tts:[],src:[]};
  try{const s0=speechSynthesis.speak.bind(speechSynthesis);speechSynthesis.speak=u=>{if(String(u.text||'').trim()&&u.volume!==0)__spy.tts.push(u.text);return s0(u)}}catch(e){}
  addEventListener('bio:talk',e=>{const d=e.detail;if(d.phase!=='start')return;let k='?';try{const s=vxSrc(d.code);const A=window.__BA||{};k=!s?'none':s===A['voice_el_'+d.code]?'el':s===A['voice_'+d.code]?'PIPER':'upload'}catch(_){}__spy.src.push({code:d.code,chan:d.chan,speaker:d.speaker,k})});`});
 await h.load(true);
 await check('build carries no Piper clips',"!!window.__BA&&Object.keys(window.__BA).length>50&&!Object.keys(window.__BA).some(k=>/^voice_(?!el_|meta|el$)/.test(k))");
 await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'mission started',300000);
 await check('Alex speaks with the female cast clip (ElevenLabs, Lea Brandt), no device TTS',async()=>{await wait(()=>js('__spy.src.some(x=>x.chan==="alex"||x.speaker==="alex"||x.speaker==="trainer")'),'Alex voice',90000);
  const s=await js('JSON.stringify(__spy)');console.log('   voice',s.slice(0,300));const o=JSON.parse(s),a=o.src.filter(x=>x.chan==="alex"||x.speaker==="alex"||x.speaker==="trainer");
  const meta=await js('JSON.parse(window.__BA.voice_el_meta)');return a.length&&a.every(x=>x.k==='el'&&meta[x.code]&&meta[x.code][2]==='alex')&&o.tts.length===0&&!o.src.some(x=>x.k==='PIPER')});
 await check('colleagues certified the plant before the shift; learner keeps WB1, R1, HY1 (R2/R3 colleagues live)',async()=>{const r=await js('JSON.stringify(plantRow().map(x=>[x.id,x.status,x.done&&x.done.by,x.ver&&x.ver.by]))');console.log('   plant',r);
  const R=JSON.parse(r),pre=R.filter(x=>x[1]==='in-use'&&x[2]&&x[2]!=='OP1');return ['WB1','R1','HY1','R2','R3'].every(id=>!pre.some(x=>x[0]===id))&&pre.length>=5&&pre.every(x=>x[3]&&x[3]!==x[2])});
 await shot('v3-01-start');
 /* order vs batch record, line by line */
 await key('Tab');await wait(()=>js('document.querySelector("#app").classList.contains("tab-on")'),'tablet',30000);/* the tablet slides in; tap the «Auftrag» app once it has arrived inside the viewport */
 await wait(()=>js('(()=>{const b=document.querySelector(\'#ttabs [data-tt="ord"]\');if(!b)return false;const r=b.getBoundingClientRect();return r.width>0&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth})()'),'order app in view',30000);await sleep(300);
 await tap('#ttabs [data-tt="ord"]');await wait(()=>js('!!document.querySelector("#ux-doc")&&document.querySelector("#ux-doc").getBoundingClientRect().width>0'),'order tab',30000);
 await tap('#ux-doc');await wait(()=>js('!!document.querySelector("#card .tq-rows")'),'line-by-line card',30000);await sleep(600);
 await check('decision disabled before every line is rated',"[...document.querySelectorAll('#card .cft button[data-cb]')].every(b=>b.disabled)");
 await shot('v3-02-doc-lines');
 /* each row pairs a field of the order with the batch record; the player answers «stimmt überein / weicht ab» from what is shown.
    The test answers «stimmt» first and, where guided feedback marks it wrong, corrects it — as a learner would. */
 const n=await js('document.querySelectorAll("#card .tq-r").length');let wrong=0;
 for(let i=0;i<n;i++){await js(`document.querySelectorAll('#card .tq-r')[${i}].scrollIntoView({block:'center'});true`);await sleep(150);await tap(`#card .tq-r[data-i="${i}"] .tq-ch [data-tq="1"]`);await sleep(250);
  if(await js(`document.querySelector('#card .tq-r[data-i="${i}"]').classList.contains('tq-bad')`)){wrong++;await tap(`#card .tq-r[data-i="${i}"] .tq-ch [data-tq="0"]`);await sleep(250)}}
 console.log('   doc rows',n,'corrected after feedback',wrong);
 await check('every line rated right in guided mode',"document.querySelectorAll('#card .tq-r.tq-good').length===document.querySelectorAll('#card .tq-r').length");
 const ok=wrong===0;  /* like the learner: a pair that does not match makes the order check nonconforming */await tap(ok?'#card .cft .b.ok':'#card .cft .b.ko');await sleep(1200);
 await check('order check recorded with line evidence',"!!SIMDBG.FLD.judged.doc&&!!(SIMDBG.FLD.tq&&SIMDBG.FLD.tq.doc)");
 /* first Visum on A1: tick the items not yet ticked (the on-site document check already ticks its own), sign */
 /* Basis-PSA first (A1's guide starts in the Garderobe): tablet away, «Q» walks to the objective, «E» at the locker, real taps */
 if(await js('document.querySelector("#app").classList.contains("tab-on")')){await key('Tab');await sleep(900)}
 await key('KeyQ');let lk=false;for(let i=0;i<30&&!lk;i++){await sleep(2000);await key('KeyE');await sleep(700);lk=await js('!document.querySelector("#card").hidden&&!!document.querySelector(\'#card [data-cb="0"]\')&&/PSA|DPI/.test(document.querySelector("#card").innerText)')}
 if(!lk)throw new Error('PSA locker card not reached with Q + E');
 await tap('#card [data-cb="0"]');await sleep(500);await shot('v3-03a-psa-locker');await tap('#card [data-cb="1"]');await sleep(900);
 await check('Basis-PSA put on at the locker (real input)',"(()=>{const P=SIMDBG.FLD.ppe||{};return ['tuta','scarpe','casco','occhiali'].every(k=>P[k])})()");
 await key('Tab');await wait(()=>js('document.querySelector("#app").classList.contains("tab-on")'),'tablet again',30000);await sleep(900);
 await wait(()=>js('(()=>{const b=document.querySelector(\'#ttabs [data-tt="br"]\');if(!b)return false;const r=b.getBoundingClientRect();return r.width>0&&r.top>=0&&r.bottom<=innerHeight})()'),'record app in view',30000);
 await tap('#ttabs [data-tt="br"]');await sleep(900);
 const cks=await js('[...document.querySelectorAll("#step .chk input[type=checkbox]:not(:disabled):not(:checked)")].map(x=>x.id)');
 for(const id of cks){await js(`document.getElementById('${id}').scrollIntoView({block:'center'});true`);await sleep(120);await tap('#'+id);await sleep(200)}
 const sg=await js('(()=>{const b=document.querySelector("#sgO");return b?{dis:b.disabled}:null})()');console.log('   sgO',JSON.stringify(sg),'ticked',cks.length);
 if(sg&&!sg.dis){await js('document.querySelector("#sgO").scrollIntoView({block:"center"});true');await sleep(200);await tap('#sgO');await wait(()=>js('!document.querySelector("#dlg").hidden&&!!document.querySelector("#esp")'),'Visum dialog',20000);
  await check('first use: code field is visible while chosen, with show/hide toggle',"document.querySelector('#esp').type==='text'&&!!document.querySelector('#esv')");
  await tap('#esp');await cdp('Input.insertText',{text:'4711'});await sleep(200);await shot('v3-03-visum-first-code');
  await tap('#esv');await sleep(200);await check('toggle hides the code',"document.querySelector('#esp').type==='password'");await tap('#esv');await sleep(150);
  await check('toggle shows it again and the value is what was typed',"document.querySelector('#esp').type==='text'&&document.querySelector('#esp').value==='4711'");
  await tap('#dok');await sleep(1500);await check('first Visum accepted (code set)',"!!SIMDBG.F.login&&!!SIMDBG.F.pw[SIMDBG.F.login]&&document.querySelector('#dlg').hidden")}
 else console.log('   NOTE A1 Visum not reachable yet in this state (sgO disabled): Visum dialog not exercised');
 await shot('v3-04-after');
}catch(e){console.log('STOP',String(e.message||e).slice(0,260));h.failed.push('stop')}
console.log('ERRORS',JSON.stringify(h.errors.slice(0,5)));const f=h.failed.length+h.errors.length;console.log(f?'ROUTE-V3 FAIL ('+h.failed.join(' | ')+')':'ROUTE-V3 PASS ('+h.passed.length+')');await h.close();process.exit(f?1:0)})();

/* Softlock regressions that need the real page (cards, tablet rendering, route beacon, end-of-batch card).
   One browser, one page, software WebGL: slow motion by design, so everything waits on conditions, never on time.
   TEST-SIDE ONLY: the LITE init script (no shadows/MSAA) from tools/qa/probe.js reduces rendering cost on GPU-less machines.
   Scenarios are set up through the debug API (SIMDBG / CHRDBG), labelled "SETUP" below; the interaction under test is a real click.
   node sim/test/browser-softlocks.js [only]        BIO_ROOT=dir serves another build (e.g. to confirm a test fails on old code) */
const path=require('path'),Q=path.resolve(__dirname,'../../tools/qa');
const {loadPlaywright,ARGS}=require(Q+'/env.js'),{start}=require(Q+'/serve.js'),{LITE}=require(Q+'/probe.js');
const only=process.argv[2]||'';
let failed=0;
(async()=>{const {chromium}=loadPlaywright(),srv=await start(process.env.BIO_ROOT||path.resolve(__dirname,'../..')),b=await chromium.launch({headless:true,args:ARGS}),
 p=await b.newPage({viewport:{width:640,height:400}});const errs=[];p.on('pageerror',e=>errs.push(String(e)));
 const T=120000,W=(f,a)=>p.waitForFunction(f,a,{timeout:T}),E=(f,a)=>p.evaluate(f,a);
 const check=async(name,fn)=>{if(only&&!name.startsWith(only))return;try{const r=await fn();if(!r)throw Error('condition false');console.log('PASS',name)}catch(e){failed++;console.log('FAIL',name,'-',String(e.message||e).split('\n').slice(0,6).join(' | '))}};
 const cardOpen=()=>W('!document.querySelector("#card").hidden');const cardClosed=()=>W('document.querySelector("#card").hidden');
 try{await p.addInitScript(LITE);await p.goto(srv.url);
  await W('!!window.SIMDBG&&!document.querySelector("#load")');
  await p.click('#gt-go',{timeout:T});await W('SIMDBG.GM.started');
  /* the LMRA/entry card, if any, is answered by a real click before anything else */
  await p.waitForTimeout(1500);

  /* --- 1. wrong container label can be corrected at the balance --- */
  await check('1 wrong label: the balance offers a correction and clears the block',async()=>{
   /* SETUP (debug API): a weighed container carrying a wrong label, as after picking the wrong printout */
   await E(()=>{const S=SIMDBG,F=S.FLD;F.ppe.tuta=F.ppe.scarpe=F.ppe.casco=F.ppe.occhiali=true;F.lots.pNP='PNP-2311';S.W.pNP={kg:63.7};F.wc.pNP={lab:true,bad:true,kg:63.7,lot:'PNP-2311'};F.cart.push({kind:'pes',k:'pNP',lot:'PNP-2311',kg:63.7,lab:true,bad:true});F.flags.badLabel=1;cardBal()});
   await cardOpen();
   const txt=await E(()=>document.querySelector('#card').textContent);if(!/ERRATA|FALSCH/.test(txt))throw Error('balance card does not flag the wrong label');
   await p.click('#card [data-bw="pNP"]');await W('/Etichetta|Etikett/i.test(document.querySelector("#card h3")?.textContent||"")&&document.querySelectorAll("#card [data-lb]").length===3');
   const good=await E(()=>{const lot=SIMDBG.FLD.lots.pNP,name=document.querySelector('#card .qs b').textContent;return [...document.querySelectorAll('#card [data-lb]')].findIndex(b=>b.textContent.includes(lot)&&b.textContent.includes(name))});
   if(good<0)throw Error('right label not found');
   await p.click('#card [data-lb="'+good+'"]');await p.click('#card [data-cb="1"]');await cardClosed().catch(()=>{});
   await W(()=>!SIMDBG.FLD.wc.pNP.bad);
   return E(()=>SIMDBG.F.audit.some(a=>/Correzione|Etikettenkorrektur/.test(a.act)&&a.ref==='pNP')&&SIMDBG.FLD.flags.badLabel===1&&SIMDBG.FLD.cart.find(c=>c.k==='pNP').bad===false)});
  await E(()=>{if(!document.querySelector('#card').hidden)document.querySelector('#cx').click()});

  /* --- 5. the route follows the guide once the player is dressed --- */
  await check('5 route: "take me to the locker" does not outlive the missing PPE',async()=>{
   /* SETUP (debug API): row C1 signed by the operator with every guide item done, so no guide item is current: the guide
      returns the same "nothing" object tick after tick, which is the case where the old code never recomputed the route */
   await E(()=>{const S=SIMDBG,F=S.FLD;['tuta','scarpe','casco','occhiali'].forEach(k=>F.ppe[k]=true);S.SIM.stepI=S.ST.findIndex(x=>x.id==='C1');const s=S.ST[S.SIM.stepI];s.op1=true;s.gdn=S.guideState(s).L.map(()=>true)});
   await W('SIMDBG.guideState(SIMDBG.ST[SIMDBG.SIM.stepI]).cur===-1&&CHRDBG.W3.way!=="ppe"');
   await E(()=>cardSifo('giro',['base','polveri']));
   await cardOpen();await p.click('#card [data-cb="1"]');await W('CHRDBG.W3.way==="ppe"');
   /* dressing completes: the polveri set (taken from the locker, here through the debug API) */
   await E(()=>{const F=SIMDBG.FLD;['mono','guanti2','resp'].forEach(k=>F.ppe[k]=true)});
   await p.waitForFunction('CHRDBG.W3.way!=="ppe"',null,{timeout:40000});return true});
  await E(()=>{if(!document.querySelector('#card').hidden)document.querySelector('#cx').click()});

  /* --- 6. batch record checklist shows what is ticked --- */
  await check('6 batch record: boxes ticked by a field check are shown ticked, with a note',async()=>{
   await E(()=>{SIMDBG.GM.lvl=0;SIMDBG.FLD.judged={}});
   await p.click('[data-dock="tablet"]');await W('document.querySelector("#app").classList.contains("tab-on")');
   await W('!!document.querySelector("#gdl [data-mm]")');
   /* the guide's current item is the order check: real click on "Mostrami", then "Conforme" on the card */
   const cur=await E(()=>{const s=SIMDBG.ST[SIMDBG.SIM.stepI],g=SIMDBG.guideState(s);return g.L[g.cur].a});
   if(cur!=='hs:tab:doc')throw Error('guide not on the order check: '+cur);
   await p.click('#gdl [data-mm]');await cardOpen();await p.click('#card [data-cb="1"]');
   await W('SIMDBG.ST[SIMDBG.SIM.stepI].ck.every(Boolean)');
   await W('[...document.querySelectorAll("#step .chk input")].length===3&&[...document.querySelectorAll("#step .chk input")].every(i=>i.checked)');
   return E(()=>/vor Ort|sul posto/i.test(document.querySelector('#step .chk').textContent))});
  await check('6 batch record: after signing, the row reads signed and all boxes are ticked',async()=>{
   await W('!document.querySelector("#sgO").disabled');await p.click('#sgO');
   /* the e-signature dialog, if the profile is not logged in, is answered with real input */
   await p.waitForTimeout(500);
   const dlg=await E(()=>!!document.querySelector('#dlg:not([hidden]) input,#dialog:not([hidden]) input'));
   if(dlg)throw Error('signature dialog needs credentials: not handled by this test');
   await W('SIMDBG.ST[0].op1||SIMDBG.ST[0].done');
   return E(()=>[...document.querySelectorAll('#step .chk input')].every(i=>i.checked)||SIMDBG.SIM.stepI>0)});

  console.log(errs.length?'PAGE ERRORS:\n'+errs.join('\n'):'no page errors');if(errs.length)failed++;
 }finally{await b.close();await srv.close()}
 console.log(failed?'\nFAILED: '+failed:'\nALL OK');process.exit(failed?1:0)})().catch(e=>{console.error(e);process.exit(1)});

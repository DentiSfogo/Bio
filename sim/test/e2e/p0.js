/* P0 regression gate: interaction, guidance and access defects from the owner rejection.
   Real mouse / keyboard / touch input. A debug placement (GTADBG.spot + SIMDBG.teleport) is used ONLY to stand
   in front of a test object; every action under test is performed with real input events. */
const {open}=require('./harness');
(async()=>{const h=await open(),{js,wait,sleep,tap,tapXY,at,down,drag,up,key,check,lerp,shot}=h;let code=0;
try{
 await h.viewport(1440,900);await h.load(true);
 const objText=()=>js('(()=>{const vis=e=>e&&e.getBoundingClientRect().width>2&&e.getBoundingClientRect().height>2;const a=document.querySelector("#mhud .mh-obj"),b=document.querySelector("#mhud .mh-more"),w=document.querySelector("#way");const tx=vis(a)?a.textContent+" "+(vis(b)?b.textContent:""):vis(w)?w.textContent:"";return tx.replace(/\\s+/g," ").trim()})()');
 const norm=x=>String(x).toLowerCase().replace(/[^a-z0-9àèéìòù]+/g,' ').trim();
 /* the LMRA review is owed on the first entry into production: open it at the door post with E and answer it like a player would, with real taps */
 const lmra=async()=>{
  if(!await js('SIMDBG.roomOf(SIMDBG.PL)==="prod"&&(!CORPDBG.CP.lmra||CORPDBG.CP.lmraPend)'))return;
  /* since 2007775 the review no longer opens by itself: stand at the corridor door post (debug placement) and press E (real key) */
  const lmUp=()=>js('!document.querySelector("#card").hidden&&!!document.querySelector("#card .lm")');
  if(!await lmUp()){await place('lmra:door');await sleep(900);for(let k=0;k<4&&!(await lmUp());k++){await key('KeyE');await sleep(600)}}
  await wait(lmUp,'production entry safety review (E at the door post lmra:door)',20000);
  const submit='#card [data-cb="0"]';
  if(await js('document.querySelectorAll("#card .lmq.on").length<4')){
   await tap(submit);
   await wait(()=>js('!document.querySelector("#card").hidden&&/Alle vier Punkte antippen|Tocca tutti e quattro i controlli/.test(document.querySelector("#card .bio-inline-feedback")?.textContent||"")&&CORPDBG.CP.lmraPend'),'invalid safety confirmation stays blocked with visible feedback',8000);
  }
  for(const k of ['task','ppe','exit','chg']){
   const s='#card [data-lm="'+k+'"]';
   if(!await js('document.querySelector('+JSON.stringify(s)+').classList.contains("on")'))await tap(s);
   await wait(()=>js('document.querySelector('+JSON.stringify(s)+').getAttribute("aria-pressed")==="true"'),'recorded LMRA check '+k,5000);
  }
  await wait(()=>js('document.querySelectorAll("#card .lmq.on").length===4&&document.querySelector("#lmn").textContent.includes("4 / 4")'),'four confirmed safety checks',5000);
  // Regress the old 6.5s feedback-removal race using real held pointer input.
  // The confirmation target must not shift or disappear while the user presses it.
  const before=await at(submit);if(!before||before.off||!before.hit)throw Error('LMRA confirmation not actionable');
  await down(before.x,before.y);
  try{
   await sleep(6800);
   const after=await at(submit);
   if(!after||!after.hit||Math.abs(after.x-before.x)>1||Math.abs(after.y-before.y)>1)throw Error('LMRA confirmation shifted during pointer press');
   if(!await js('CORPDBG.CP.lmraPend&&document.querySelectorAll("#card .lmq.on").length===4'))throw Error('LMRA changed without confirmation');
  }finally{await up()}
  await wait(()=>js('!CORPDBG.CP.lmraPend&&document.querySelector("#card").hidden'),'entry safety completed',10000);
 };
 const full=()=>js('(()=>{const s=SIMDBG.ST[SIMDBG.SIM.stepI],g=SIMDBG.guideState(s),q=g.cur>=0?g.L[g.cur]:null;return q?SIMDBG.L2(q.it,q.de).replace(/\\s+/g," ").trim():""})()');
 const place=id=>js('(()=>{const s=GTADBG.spot(SIMDBG.HSI['+JSON.stringify(id)+']);SIMDBG.teleport({x:s.x,z:s.z,fl:s.fl},s.ry);SIMDBG.PL.pt=s.pt;return true})()');
 const grab=id=>js('(()=>{if(window.HXDBG&&HXDBG.xy)return HXDBG.xy('+JSON.stringify(id)+');const e=SIMDBG.HSI['+JSON.stringify(id)+'].el,r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
 const ctr=sel=>js('(()=>{const e=document.querySelector('+JSON.stringify(sel)+'),h=document.querySelector("#hx");if(!e||!h||h.hidden||h.classList.contains("pre")||HXDBG.HX.mode!=="manip"||getComputedStyle(e).display==="none")return null;const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return r.width>1&&r.height>1&&x>0&&y>0&&x<innerWidth&&y<innerHeight?{x,y}:null})()');
 const idle=()=>js('!window.HXDBG||HXDBG.HX.mode==="idle"');
 const settle=()=>wait(idle,'controller idle',8000);
 const handState=()=>js('({mode:HXDBG.HX.mode,id:HXDBG.HX.m?.id,p:HXDBG.HX.p,ok:HXDBG.HX.m?.ok,card:document.querySelector("#card").hidden?null:document.querySelector("#card h3")?.textContent})');
 /* A new gesture may first walk up to an object. Release that tap and wait for the real controller to become idle before grasping again. */
 const beginDrag=async(id,sel,getGrip=grab)=>{for(let attempt=0;attempt<2;attempt++){await settle();const a=await getGrip(id);await down(a.x,a.y);try{const state=await wait(async()=>{const s=await handState();return s.id===id&&s.mode!=='idle'?s:null},'grasp '+id,4000);if(state.mode==='approach'){await up();await settle();continue}const b=await wait(()=>ctr(sel),'visible drop affordance '+sel,8000);return {a,b}}catch(e){console.log('   missing target',id,JSON.stringify(await handState()));await up();throw e}}throw Error('approach did not lead to a grasp: '+id)};
 const dragTo=async(id,sel)=>{const {a,b}=await beginDrag(id,sel);for(const p of lerp(a,b,10).slice(1)){await drag(p.x,p.y);await sleep(45)}await sleep(120);console.log('   before release',id,JSON.stringify(await handState()),JSON.stringify({from:a,to:b}));await up();await settle();console.log('   after release',id,JSON.stringify(await handState()));return true};

 await check('boot: title screen, no script errors','!!document.querySelector("#gt-go")&&!!window.SIMDBG');
 await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'first-person start',30000);await sleep(1500);
 await check('Alex: near player on guided mission start',async()=>{await wait(()=>js('(()=>{const n=SIMDBG.NPC.trainer,p=SIMDBG.PL;return n.vis&&n.fl===p.fl&&Math.hypot(n.x-p.x,n.z-p.z)<=3&&NAVDBG.navFree(n.x,n.z,n.fl)})()'),'Alex nearby on walkable floor',12000);return true});
 const t0=Date.now();

 /* --- access: Tablet, Map, Radio, Help always discoverable, by pointer and by key --- */
 for(const k of['tablet','map','radio','help'])await check('dock: '+k+' visible and not covered',async()=>{const p=await at('[data-dock="'+k+'"]');return p&&!p.off&&p.hit});
 await check('dock: labels are text, not icons only','[...document.querySelectorAll("[data-dock]")].length>=4&&[...document.querySelectorAll("[data-dock]")].every(b=>b.textContent.trim().length>=4)');
 await check('tablet opens with the Tablet button',async()=>{await tap('[data-dock="tablet"]');return js('document.querySelector("#app").classList.contains("tab-on")')});
 await check('Escape closes the tablet',async()=>{await key('Escape');return js('!document.querySelector("#app").classList.contains("tab-on")')});
 await check('Tab opens the tablet while a button has focus',async()=>{const tag=await js('(()=>{const b=document.querySelector(\'[data-dock="map"]\')||document.querySelector("#mapbtn");b.focus();return document.activeElement.tagName})()');await key('Tab');await sleep(150);const on=await js('document.querySelector("#app").classList.contains("tab-on")');if(on)await key('Escape');return on&&tag==='BUTTON'});
 await check('M switches to the plant view and back',async()=>{await key('KeyM');const a=await js('document.querySelector("#app").dataset.view');await key('KeyM');const b=await js('document.querySelector("#app").dataset.view');return a==='orbit'&&b==='fp'});
 await check('T opens the plant phone',async()=>{await key('KeyT');const on=await js('!document.querySelector("#card").hidden');await key('Escape');return on});
 await check('H opens help with the controls',async()=>{await key('KeyH');const on=await js('!document.querySelector("#card").hidden&&/WASD|joystick/i.test(document.querySelector("#card").textContent)');await key('Escape');return on});
 await sleep(Math.max(0,9000-(Date.now()-t0)));
 await check('help still reachable after the entry hints are gone',async()=>{await tap('[data-dock="help"]');const on=await js('!document.querySelector("#card").hidden');await key('Escape');return on});

 /* --- one objective, with destination, control and progress --- */
 await check('HUD: exactly one objective element','document.querySelectorAll("#mhud .mh-obj").length===1&&(!document.querySelector("#way")||document.querySelector("#way").getBoundingClientRect().width<2)');
 await check('HUD: destination, control and progress are shown','["mh-dest","mh-ctl","mh-prog"].every(c=>{const e=document.querySelector("#mhud ."+c);return e&&e.textContent.trim().length>0})');
 await shot('p0-01-hud');

 /* --- reversible safety prerequisite: PPE on, then off again --- */
 await check('guide returns to PPE when PPE is taken off again',async()=>{
  await place('ppe');await sleep(500);await key('KeyE');await wait(()=>js('!document.querySelector("#card").hidden'),'locker card',5000);
  await tap('#card [data-cb="0"]');await sleep(300);await tap('#card [data-cb="1"]');await sleep(900);const a=await objText();
  await key('KeyE');await wait(()=>js('!document.querySelector("#card").hidden'),'locker card again',5000);await tap('#card [data-p="casco"]');await sleep(300);const locked=await js('document.querySelector("#card [data-cb=\\"1\\"]").disabled');if(locked)await tap('#card #cx');else await tap('#card [data-cb="1"]');await sleep(900);const b=await objText();
  await key('KeyE');await wait(()=>js('!document.querySelector("#card").hidden'),'locker card 3',5000);await tap('#card [data-cb="0"]');await sleep(300);await tap('#card [data-cb="1"]');await sleep(600);
  const P=/DPI di base|Basis-PSA/;return locked&&!P.test(a)&&P.test(b)});

 /* --- manual valve: drag the lever --- */
 const V='mv:V-3021',vOpen=()=>js('!!SIMDBG.FLD.mv["V-3021"]'),ry=()=>js('SIMDBG.PL.ry');
 await place(V);await sleep(1400);await lmra();await place(V);await sleep(900);await shot('p0-02-valve');
 await check('valve: a plain tap does not switch it (it only walks you up to it)',async()=>{const s0=await vOpen(),p=await grab(V);await tapXY(p.x,p.y);await sleep(500);await settle();return (await vOpen())===s0});
 await check('valve: dragging the lever switches it and the camera stays still',async()=>{await settle();const s0=await vOpen(),r0=await ry();const ok=await dragTo(V,'#hx .hx-to');return ok&&(await vOpen())!==s0&&Math.abs((await ry())-r0)<1e-3});
 await check('valve: Escape during a drag puts the lever back',async()=>{await settle();const s0=await vOpen(),{a,b}=await beginDrag(V,'#hx .hx-to');const m=lerp(a,b,10)[5];await drag(m.x,m.y);await sleep(150);await key('Escape');await sleep(200);await up();await sleep(500);return (await vOpen())===s0&&await idle()});
 await check('valve: losing focus during a drag puts the lever back',async()=>{await settle();const s0=await vOpen(),{a,b}=await beginDrag(V,'#hx .hx-to');const m=lerp(a,b,10)[6];await drag(m.x,m.y);await sleep(150);await js('window.dispatchEvent(new Event("blur"));true');await sleep(300);await up();await sleep(400);return (await vOpen())===s0&&await idle()});
 await check('valve: releasing half way puts the lever back',async()=>{await settle();const s0=await vOpen(),{a,b}=await beginDrag(V,'#hx .hx-to');const m=lerp(a,b,10)[4];await drag(m.x,m.y);await sleep(150);await up();await sleep(500);return (await vOpen())===s0&&await idle()});
 await check('valve: holding E operates it, a short press does not',async()=>{await place(V);await sleep(700);const s0=await vOpen();await key('KeyE');await sleep(500);const s1=await vOpen();await key('KeyE','down');try{await wait(async()=>(await vOpen())!==s0,'valve switched by holding E',12000)}catch(e){console.log('   hold E diagnostic',JSON.stringify(await handState()));throw e}finally{await key('KeyE','up')}await sleep(500);return s1===s0&&(await vOpen())!==s0});
 await check('camera look still works after manipulations',async()=>{const r0=await ry();await down(700,300);for(const p of lerp({x:700,y:300},{x:880,y:300},6).slice(1)){await drag(p.x,p.y);await sleep(40)}await up();await sleep(200);return Math.abs((await ry())-r0)>.05});

 /* --- earthing clamp: carry it to the lug, valid and invalid drops --- */
 const G='gnd:DRUM',gOn=()=>js('!!SIMDBG.FLD.gnd.DRUM');
 await place(G);await sleep(900);await shot('p0-03-clamp');
 await check('clamp: a plain tap does not connect it',async()=>{const p=await grab(G);await tapXY(p.x,p.y);await sleep(500);await settle();return !(await gOn())});
 await check('clamp: dropped in mid-air it goes back to the hook',async()=>{await settle();await sleep(600);const {a}=await beginDrag(G,'#hx .hx-drop');for(const p of lerp(a,{x:a.x+40,y:a.y-170},8).slice(1)){await drag(p.x,p.y);await sleep(45)}await up();await sleep(700);return !(await gOn())&&await idle()});
 await check('clamp: dropped on the lug it connects',async()=>{const ok=await dragTo(G,'#hx .hx-drop');return ok&&await gOn()});
 await shot('p0-04-clamp-on');
 await check('clamp: carried back to the hook it disconnects',async()=>{const ok=await dragTo(G,'#hx .hx-drop');return ok&&!(await gOn())});

 /* --- navigation: the floor trail never crosses a wall --- */
 await check('navigation: no trail segment crosses a wall (ground floor sample)',async()=>{const r=await js('NAVDBG.audit?NAVDBG.audit(0):null');if(!r)return false;console.log('   nav audit',JSON.stringify(r).slice(0,300));return r.paths>40&&r.blocked===0});

 /* A failed manual interaction must not contaminate the separate touch checks. Keep the unexpected overlay a reported failure. */
 await check('manual interactions leave no unexpected blocking card',async()=>{const s=await handState();if(s.card)console.log('   unexpected card',s.card);return !s.card});
 if(await js('!document.querySelector("#card").hidden')){await key('Escape');await wait(()=>js('document.querySelector("#card").hidden'),'close blocking card for independent touch tests',8000)}
 /* --- touch --- */
 await h.viewport(390,844,true);await sleep(800);
 for(const k of['tablet','map','radio','help'])await check('touch dock: '+k+' visible and not covered',async()=>{const p=await at('[data-dock="'+k+'"]');return p&&!p.off&&p.hit});
 await check('touch: Tablet button opens and closes the tablet',async()=>{await tap('[data-dock="tablet"]');const a=await js('document.querySelector("#app").classList.contains("tab-on")');/* the open tablet hides the dock on purpose (tablet-os.css: #app.tab-on #dock); its own visible close control is the touch way back *//* the device slides in (transform transition, slow frames on SwiftShader): the control must become actionable, checked as a user would see it */let c=null;for(let k=0;k<20;k++){c=await at('#tos-close');if(c&&!c.off&&c.hit)break;await sleep(250)}if(!c||c.off||!c.hit)throw Error('tablet close control not actionable within 5 s '+JSON.stringify(c));await tap('#tos-close');const b=await js('document.querySelector("#app").classList.contains("tab-on")');return a&&!b});
 await place(V);await sleep(900);
 await check('touch: a tap walks up to the valve and does not switch it',async()=>{const s0=await vOpen(),p=await grab(V);await tapXY(p.x,p.y);await sleep(500);await settle();return (await vOpen())===s0});
 await shot('p0-05-touch-valve');
 await check('touch: dragging the lever switches the valve',async()=>{const s0=await vOpen();const ok=await dragTo(V,'#hx .hx-to');return ok&&(await vOpen())!==s0});
 // A completed drag rotates the visible grip. Establish an independent, reachable starting stance
 // for cancellation, and only use a real, unobstructed touch point on the canvas or its own marker.
 const touchGrip=async id=>wait(()=>js(`(()=>{const h=SIMDBG.HSI[${JSON.stringify(id)}],p=HXDBG.xy(${JSON.stringify(id)}),cv=document.querySelector("#c");if(!p||!h||!cv)return null;const hits=(x,y)=>{if(x<=0||y<=0||x>=innerWidth||y>=innerHeight)return false;const t=document.elementFromPoint(x,y);return t===cv||!!(h.el&&t&&h.el.contains(t))};for(const [dx,dy] of [[0,0],[18,0],[-18,0],[0,18],[0,-18],[30,0],[-30,0],[0,30],[0,-30]]){const x=p.x+dx,y=p.y+dy;if(hits(x,y))return {x,y}}if(h.el&&getComputedStyle(h.el).display!=="none"){const r=h.el.querySelector("i")?.getBoundingClientRect()||h.el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,t=document.elementFromPoint(x,y);if(t&&h.el.contains(t))return {x,y}}return null})()`),'unobstructed touch grip '+id,10000);
 await check('touch: a cancelled touch puts the lever back',async()=>{await settle();await place(V);await sleep(900);const s0=await vOpen(),{a,b}=await beginDrag(V,'#hx .hx-to',touchGrip);const m=lerp(a,b,10)[6];try{await drag(m.x,m.y);await wait(async()=>{const s=await handState();return s.mode==='manip'&&s.id===V&&s.p>.1&&s.p<.86},'partial touch manipulation before cancellation',8000)}finally{await h.cancel()}await settle();return (await vOpen())===s0&&await idle()});
 await shot('p0-06-touch-hud');

 /* --- objective text is complete (mission 2 starts with a long DCS instruction) --- */
 await h.viewport(1440,900);await h.load(true);await tap('#gt-mis');await sleep(400);await tap('[data-mid="m2"]');
 await check('Academy blocks an unqualified operator from mission 2',async()=>{await wait(()=>js('!document.querySelector("#card").hidden&&!!document.querySelector("#card .pg-why")'),'Academy denial',12000);return await js('!SIMDBG.GM.started')});
 // The test is about the HUD of mission 2, not earning qualifications. Seed the existing simulated trainer profile as a fixture, then start through the normal menu; no operator results are recorded.
 await js('localStorage.setItem("bio-user-v1","TR1");true');await h.load(false);
 await wait(()=>js('PGDBG.PGU.uid==="TR1"'),'trainer fixture',12000);await tap('#gt-mis');await sleep(400);await tap('[data-mid="m2"]');await wait(()=>js('SIMDBG.GM.started&&SIMDBG.GM.mis?.id==="m2"&&SIMDBG.GM.pg?.preview&&document.querySelector("#app").dataset.view==="fp"'),'m2 trainer preview start',30000).catch(async e=>{console.log('m2 diagnostic',JSON.stringify({errors:h.errors,state:await js('({started:SIMDBG.GM.started,mission:SIMDBG.GM.mis?.id,view:document.querySelector("#app").dataset.view,modal:document.querySelector("#modal").textContent.slice(0,160)})')}));throw e});await sleep(1500);
 // Mission 2 opens a genuine incoming-shift handover. Acknowledge it through its own control;
 // never force-close an unknown modal or click through a safety dialog.
 await check('mission 2: acknowledge incoming shift handover',async()=>{
  await wait(()=>js('!document.querySelector("#card").hidden&&document.querySelector("#card h3")?.textContent.trim()===SIMDBG.L2("Consegna di turno","Schichtübergabe")&&document.querySelector(\'#card [data-cb="0"]\')?.textContent.trim()===SIMDBG.L2("Prendo il turno","Ich übernehme die Schicht")'),'incoming shift handover',12000);
  await js('document.querySelector(\'#card [data-cb="0"]\').scrollIntoView({block:"center"});true');await tap('#card [data-cb="0"]');await wait(()=>js('document.querySelector("#card").hidden'),'handover acknowledged',10000);return true});
 await check('objective text is not truncated',async()=>{await wait(async()=>{const p=await at('#mhud .mh-main');return p&&!p.off&&p.hit},'unobstructed objective disclosure',10000);if(await js('document.querySelector("#mhud .mh-main").getAttribute("aria-expanded")==="false"'))await tap('#mhud .mh-main');await wait(()=>js('!document.querySelector("#mh-expanded").hidden'),'expanded mission details',8000);const f=await full(),detail=await js('(()=>{const a=document.querySelector("#mhud .mh-full"),b=document.querySelector("#mhud .mh-more"),visible=e=>!e.hidden&&e.getBoundingClientRect().height>0,complete=e=>e.scrollHeight<=e.clientHeight+2&&e.scrollWidth<=e.clientWidth+2;return {text:a.textContent+" "+(visible(b)?b.textContent:""),visible:visible(a),unclipped:complete(a)&&(!visible(b)||complete(b))}})()');console.log('   full:',f.slice(0,120),'| hud:',JSON.stringify(detail));return f.length>40&&norm(detail.text).includes(norm(f))&&detail.visible&&detail.unclipped});
 await shot('p0-07-m2-objective');
 await check('no browser errors, no external requests',()=>{if(h.errors.length)console.log('   errors',h.errors.slice(0,3).join(' | ').slice(0,400));return h.errors.length===0&&h.external.length===0});
}catch(e){console.log('ABORT',String(e.message||e).split('\n')[0]);code=1;try{await shot('p0-99-abort')}catch(x){}}
finally{console.log(`\nP0 gate: ${h.passed.length} passed, ${h.failed.length} failed`);await h.close();process.exitCode=code||(h.failed.length?1:0)}})();

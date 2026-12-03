/* Player harness for the walking tests: a real person at a keyboard and a mouse (Chromium via Playwright).
   Everything that moves the player goes through real key holds (W/A/S/D) and real mouse drags for looking.
   The debug API (SIMDBG / NAVDBG) is read here only to assert positions and to choose a diagnostic target.
   No teleport, no state mutation. Slow software WebGL runs the game at 1-4 fps and the game clamps frame time to
   0.1 s, so every wait here is on game time (window.__gt) or on a condition, never on wall-clock time. */
const {loadPlaywright,ARGS,ROOT}=require('../../../tools/qa/env.js'),{start}=require('../../../tools/qa/serve.js'),{LITE}=require('../../../tools/qa/probe.js');
const GT=`(()=>{window.__gt=0;let l=performance.now();const f=n=>{window.__gt+=Math.min(.1,Math.max(0,(n-l)/1000));l=n;requestAnimationFrame(f)};requestAnimationFrame(f)})();`;
const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
async function boot(o={}){const {chromium}=loadPlaywright(),srv=await start(ROOT),br=await chromium.launch({headless:true,args:ARGS}),
  page=await br.newPage({viewport:{width:o.w||640,height:o.h||400}}),errs=[];
 page.on('pageerror',e=>errs.push(String(e).slice(0,240)));page.on('crash',()=>console.log('PAGE CRASH'));page.on('close',()=>console.log('PAGE CLOSED'));br.on('disconnected',()=>console.log('BROWSER DISCONNECTED'));page.setDefaultTimeout(120000);
 if(o.lite!==false)await page.addInitScript(LITE);await page.addInitScript(GT);
 await page.addInitScript(()=>{try{if(!sessionStorage.s){localStorage.clear();localStorage.setItem('bio-user-v1','DEMO');sessionStorage.s=1}}catch(e){}});
 await page.goto(srv.url);await page.waitForFunction('!!window.SIMDBG&&!document.querySelector("#load")',null,{timeout:240000});
 await page.click('#gt-go');await page.waitForFunction('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"',null,{timeout:240000});
 const P={page,srv,br,errs,log:[],stuck:[],say:(...a)=>console.log(new Date().toISOString().slice(11,19),...a),
  st:()=>page.evaluate(()=>{const p=SIMDBG.PL;return {x:p.x,z:p.z,fl:p.fl,y:p.y,ry:p.ry,st:p.st,ss:p.ss,lift:!!p.lift,lock:p.lock,gt:window.__gt}}),
  gt:()=>page.evaluate('window.__gt'),
  /* wait for game time to pass (not wall-clock time) */
  async wait(sec){const t0=await P.gt();await page.waitForFunction(`window.__gt>=${t0+sec}`,null,{timeout:300000,polling:200})},
  /* a spot on the canvas where a drag reaches the game (not the HUD, dock or a marker) */
  async lookSpot(){return page.evaluate(()=>{const c=document.querySelector('#c'),r=c.getBoundingClientRect();for(const fy of[.5,.62,.4,.7,.3])for(const fx of[.5,.3,.7,.15,.85]){const x=r.left+r.width*fx,y=r.top+r.height*fy,e=document.elementFromPoint(x,y);if(e===c)return {x,y,w:r.width}}return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width}})},
  /* turn by delta radians (positive = counter-clockwise seen from above) with real mouse drags */
  async turn(delta){const sp=await P.lookSpot();let left=delta;const k=.0042,maxPx=Math.max(100,sp.w-120);
   while(Math.abs(left)>.02){const px=Math.max(-maxPx,Math.min(maxPx,-left/k)),x0=sp.x-px/2;await page.mouse.move(x0,sp.y);await page.mouse.down();
    await page.mouse.move(x0+px/2,sp.y);await page.mouse.move(x0+px,sp.y);await page.mouse.up();left-=-px*k}},
  async faceTo(ry,tol=.1){for(let i=0;i<8;i++){const s=await P.st(),d=wrap(ry-s.ry);if(Math.abs(d)<tol)return true;await P.turn(d)}return false},
  /* close every card/dialog like a player would (LMRA: tick all four, "Freie Bahn"; otherwise the last button) */
  async cards(){let n=0;for(let i=0;i<12;i++){const s=await page.evaluate(()=>{const c=document.querySelector('#card');if(c&&!c.hidden)return c.querySelector('.lm')?'lm':'card';const m=document.querySelector('#modal');if(m&&!m.hidden)return 'modal';const d=document.querySelector('#dlg');if(d&&!d.hidden)return 'dlg';return ''});
    if(!s)return n;n++;
    if(s==='lm'){const q=await page.$$('#card .lmq');for(const b of q)await b.click().catch(()=>{});await page.waitForTimeout(150);const f=await page.$$('#card .cft button');if(f.length)await f[0].click().catch(()=>{});
     /* ohne PSA bleibt «Freie Bahn» gesperrt: dann «Stopp, ich frage» (eine bewusste Antwort) */
     await page.waitForTimeout(300);if(await page.evaluate(()=>{const c=document.querySelector('#card');return !!c&&!c.hidden&&!!c.querySelector('.lm')})){const g=await page.$$('#card .cft button');if(g[1])await g[1].click().catch(()=>{})}}
    else if(s==='card'){const f=await page.$$('#card .cft button');if(f.length)await f[f.length-1].click().catch(()=>{});else await page.keyboard.press('Escape')}
    else await page.keyboard.press('Escape');
    await page.waitForTimeout(400)}return n},
  /* hold keys until pred(state) is true; records a stuck event when the position stays unchanged for stuckSec game seconds */
  async hold(keys,pred,o={}){const lim=o.sec||60,stuckSec=o.stuckSec||5;let s0=await P.st(),ref=s0,refT=s0.gt,res={done:false,stuck:null,t:0};const kk=[].concat(keys);
   for(const k of kk)await page.keyboard.down(k);
   try{for(;;){await page.waitForTimeout(350);if(o.cards!==false&&await P.cards()){for(const k of kk){await page.keyboard.up(k)}for(const k of kk)await page.keyboard.down(k);ref=await P.st();refT=ref.gt;continue}
     const s=await P.st();res.t=s.gt-s0.gt;if(process.env.BIO_V&&(P._n=(P._n||0)+1)%6===0)P.say('  hold',JSON.stringify([+s.x.toFixed(2),+s.z.toFixed(2),s.fl,s.st,+s.ry.toFixed(2),+s.gt.toFixed(1)]));if(await Promise.resolve(pred(s))){res.done=true;break}
     if(o.steer){const r=await o.steer(s);if(r==='stop')break}
     if(Math.hypot(s.x-ref.x,s.z-ref.z)>.03||Math.abs(s.y-ref.y)>.03||s.st!==ref.st||s.fl!==ref.fl){ref=s;refT=s.gt}
     else if(s.gt-refT>=stuckSec){res.stuck={x:+s.x.toFixed(2),z:+s.z.toFixed(2),fl:s.fl,st:s.st,ss:s.ss,t:+(s.gt-refT).toFixed(1)};break}
     if(res.t>lim)break}}
   finally{for(const k of kk)await page.keyboard.up(k)}
   res.end=await P.st();return res},
  /* walk to (x,z,fl) with W and looking, following the waypoints of the game's own planner (read only) */
  async walkTo(g,o={}){const tol=o.tol||.45;let guard=0;
   for(;;){if(guard++>o.maxLegs||guard>80)return {ok:false,why:'legs'};await P.cards();const s=await P.st();
    if(s.fl===g.fl&&Math.hypot(s.x-g.x,s.z-g.z)<tol&&s.st==null)return {ok:true};
    const R=await page.evaluate(({x,z,fl,gx,gz,gfl})=>NAVDBG.navCompute({x,z,fl},{x:gx,z:gz,fl:gfl}).R.map(p=>({x:p.x,z:p.z,fl:p.fl,st:p.st||0})),{x:s.x,z:s.z,fl:s.fl,gx:g.x,gz:g.z,gfl:g.fl});
    /* next waypoint that is not yet reached */
    let w=null;for(const p of R){if(p.fl!==s.fl&&s.st==null){w=p;break}if(Math.hypot(p.x-s.x,p.z-s.z)>.5){w=p;break}}
    if(!w)w=R[R.length-1];
    const dx=w.x-s.x,dz=w.z-s.z,want=Math.atan2(-dx,-dz);if(process.env.BIO_V)P.say('leg',JSON.stringify({s:[+s.x.toFixed(1),+s.z.toFixed(1),s.fl,s.st,+s.ry.toFixed(2)],w:[+w.x.toFixed(1),+w.z.toFixed(1),w.fl],gt:+s.gt.toFixed(1)}));
    if(s.st==null){await P.faceTo(want,.08)}else{await P.faceTo(want,.5)}
    const r=await P.hold('KeyW',st=>{if(st.st!=null||st.fl!==s.fl)return st.fl!==s.fl&&st.st==null;const d=Math.hypot(w.x-st.x,w.z-st.z);return d<tol},{sec:o.legSec||25,steer:async st=>{if(st.st!=null)return;const d2=wrap(Math.atan2(-(w.x-st.x),-(w.z-st.z))-st.ry);if(Math.abs(d2)>.22){await P.turn(d2)}}});
    if(r.stuck){P.stuck.push(Object.assign({to:{x:g.x,z:g.z,fl:g.fl}},r.stuck));return {ok:false,why:'stuck',stuck:r.stuck}}}},
  async shot(name){const f='/home/bio-dev/bio-release/screenshots/'+name+'.png';await page.screenshot({path:f,timeout:120000});return f},
  async close(){try{await br.close()}catch(e){}try{await srv.close()}catch(e){}}};
 return P}
module.exports={boot,wrap};

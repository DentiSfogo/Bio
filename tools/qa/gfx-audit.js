/* Graphics/movement audit (BIO-01/02/03). Real input through the CDP harness (Input.dispatch*), no synthetic DOM events.
   Measures what the player feels, separately:
     - rAF frame-time percentiles (browser/GPU cost)                 -> "low FPS"
     - movement distance per REAL second and per GAME second      -> "slow walking" vs "slow motion from the 0.1 s dt clamp"
     - key-down -> first position change latency (in frames and ms) -> "input lag"
   and captures first-person screenshots of the reference route.
   Run under the shared lock:  flock -w 600 /home/bio-dev/bio-team-handoff/heavy.lock node tools/qa/gfx-audit.js [tag] [file] [w] [h]
   Output: visual-audit/gfx/<tag>-*.png and visual-audit/gfx/<tag>-audit.json
   VPS note: SwiftShader software WebGL. FPS numbers here are relative only, never a hardware claim. */
const fs=require('fs'),path=require('path');
const {open,root}=require('../../sim/test/e2e/harness');
const TAG=process.argv[2]||'cur',FILE=process.argv[3]||'index.html',W=+process.argv[4]||1280,H=+process.argv[5]||720,LT=process.argv[6]==='lite';const {LITE}=require('./probe');
const OUT=process.env.BIO_EVIDENCE||'/home/bio-dev/bio-team-handoff/graphics-evidence';fs.mkdirSync(OUT,{recursive:true});
(async()=>{const h=await open({out:OUT,file:FILE}),{js,wait,sleep,tap,key,shot,cdp}=h;const R={tag:TAG,file:FILE,viewport:[W,H],t:new Date().toISOString()};
try{
 await h.viewport(W,H);R.lite=LT;if(LT){await cdp('Page.enable');await cdp('Page.addScriptToEvaluateOnNewDocument',{source:LITE})}const t0=Date.now();await h.load(true);R.bootMs=Date.now()-t0;
 R.gl=await js(`(()=>{const c=document.createElement('canvas').getContext('webgl2')||document.createElement('canvas').getContext('webgl');const e=c&&c.getExtension('WEBGL_debug_renderer_info');return c?{renderer:e?c.getParameter(e.UNMASKED_RENDERER_WEBGL):c.getParameter(c.RENDERER),ver:c.getParameter(c.VERSION)}:null})()`);
 R.build=await js('(document.querySelector("meta[name=bio-build]")||{}).content||""');
 /* frame probe: rAF deltas + game dt (the game clamps to 0.1 s) */
 await js(`(()=>{const F=window.__fp={d:[],on:false};let l=performance.now();const f=n=>{if(F.on)F.d.push(n-l);l=n;requestAnimationFrame(f)};requestAnimationFrame(f);return 1})()`);
 const t1=Date.now();await tap('#gt-go');await wait(()=>js('SIMDBG.GM.started&&document.querySelector("#app").dataset.view==="fp"'),'first-person start',60000);R.startMs=Date.now()-t1;
 await sleep(2500);await shot(TAG+'-01-start');
 R.hud=await js(`(()=>{const vis=e=>{if(!e)return false;const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>2&&r.height>2&&s.visibility!=='hidden'&&s.display!=='none'&&+s.opacity>0.05};
  const ids=['#mhud','#tablet','#hudbl','#prompt','#way','#sub','#mini','#dock','#hint','#pa','#card','#toast','#help'];const o={};for(const i of ids){const e=document.querySelector(i);o[i]=vis(e)?(()=>{const r=e.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]})():null}
  o.tabOn=document.querySelector('#app').classList.contains('tab-on');return o})()`);
 /* close the tablet if it opened by itself (Escape, like a player) */
 if(await js('document.querySelector("#app").classList.contains("tab-on")')){await key('Escape');await sleep(800)}
 await shot(TAG+'-02-start-notablet');
 R.pos0=await js('({x:SIMDBG.PL.x,z:SIMDBG.PL.z,ry:SIMDBG.PL.ry,fl:SIMDBG.PL.fl,eye:SIMDBG.PL.eye})');
 /* idle frame times (no input) */
 const frames=async ms=>{await js('(window.__fp.d=[],window.__fp.on=true,1)');await sleep(ms);return js(`(()=>{const d=window.__fp.d.slice().sort((a,b)=>a-b);window.__fp.on=false;const q=p=>d.length?+d[Math.min(d.length-1,Math.floor(p*d.length))].toFixed(1):null;const sum=d.reduce((a,b)=>a+b,0);return {n:d.length,fps:+(d.length/(sum/1000)).toFixed(2),p50:q(.5),p95:q(.95),p99:q(.99),max:d.length?+d[d.length-1].toFixed(1):null,low1:d.length?+(1000/(d.slice(Math.floor(d.length*.99)).reduce((a,b)=>a+b,0)/Math.max(1,d.length-Math.floor(d.length*.99)))).toFixed(2):null}})()`)};
 R.idle=await frames(4000);
 R.info=await js('(()=>{try{const r=window.R3D||null;return null}catch(e){return null}})()');
 /* walk test: turn to a free direction, hold W for N real seconds; game seconds = sum of clamped dt */
 await js(`(()=>{const P=SIMDBG.PL;window.__mv={t:0,g:0,d:0,first:null,k:0};let lx=P.x,lz=P.z,l=performance.now();const f=n=>{const M=window.__mv;if(M.on){const dt=(n-l)/1000;M.t+=dt;M.g+=Math.min(.1,dt);const d=Math.hypot(P.x-lx,P.z-lz);M.d+=d;M.k++;if(d>1e-4&&M.first==null)M.first={ms:n-M.t0,frames:M.k}}lx=P.x;lz=P.z;l=n;requestAnimationFrame(f)};requestAnimationFrame(f);return 1})()`);
 const walk=async(code,sec,shift)=>{await js('(()=>{const P=SIMDBG.PL;Object.assign(window.__mv,{t:0,g:0,d:0,first:null,k:0,x0:P.x,z0:P.z,t0:performance.now(),on:true});return 1})()');
  if(shift)await key('ShiftLeft','down');await key(code,'down');await js('(window.__fp.d=[],window.__fp.on=true,1)');await sleep(sec*1000);await key(code,'up');if(shift)await key('ShiftLeft','up');await sleep(400);
  return js(`(()=>{const M=window.__mv,P=SIMDBG.PL;M.on=false;window.__fp.on=false;const d=window.__fp.d.slice().sort((a,b)=>a-b);const q=p=>d.length?+d[Math.min(d.length-1,Math.floor(p*d.length))].toFixed(1):null;
   return {realS:+M.t.toFixed(2),gameS:+M.g.toFixed(2),path:+M.d.toFixed(2),net:+Math.hypot(P.x-M.x0,P.z-M.z0).toFixed(2),mPerRealS:+(M.d/M.t).toFixed(2),mPerGameS:+(M.d/Math.max(.01,M.g)).toFixed(2),firstMove:M.first,frames:{n:d.length,p50:q(.5),p95:q(.95),p99:q(.99)},loc:SIMDBG.FLD.loc,fl:P.fl}})()`)};
 /* face the corridor door from the changing room (direction from the guide arrow if any, else as spawned) */
 R.walkW=await walk('KeyW',6,false);await shot(TAG+'-03-after-walk');
 R.walkS=await walk('KeyS',3,false);
 R.runW=await walk('KeyW',4,true);await shot(TAG+'-04-after-run');
 /* corridor speed test. DIAGNOSTIC PLACEMENT (SIMDBG.teleport) to stand in the straight corridor; the walking itself is real key input */
 await js('(SIMDBG.teleport({x:12,z:6.2,fl:0},Math.PI/2),SIMDBG.PL.pt=0,1)');await sleep(1500);await shot(TAG+'-05-corridor');
 R.corrW=await walk('KeyW',6,false);R.corrFast=await walk('KeyW',4,true);await shot(TAG+'-06-corridor-after');
 R.corrNote='placement by debug teleport (diagnostic); movement by real W / Shift key input';
 /* key release: nothing keeps moving after keyup (stuck-key check) */
 await sleep(1500);const p1=await js('({x:SIMDBG.PL.x,z:SIMDBG.PL.z})');await sleep(1500);const p2=await js('({x:SIMDBG.PL.x,z:SIMDBG.PL.z})');R.driftAfterRelease=+Math.hypot(p2.x-p1.x,p2.z-p1.z).toFixed(4);
 /* turning with the mouse: a drag of 200 px */
 const ry0=await js('SIMDBG.PL.ry');await h.down(W/2,H/2);for(let i=1;i<=10;i++){await h.drag(W/2+i*20,H/2);await sleep(30)}await h.up();await sleep(300);R.dragTurn200px=+((await js('SIMDBG.PL.ry'))-ry0).toFixed(3);
 R.pointerLockAPI=await js('typeof document.body.requestPointerLock==="function"');
 /* pointer lock: a real click on the 3D view should capture the mouse; then mouse moves turn the view; Escape releases */
 await h.move(W/2,H/2);await h.down(W/2,H/2);await sleep(60);await h.up();await sleep(800);
 R.lockAfterClick=await js('document.pointerLockElement===document.querySelector("#c")');
 if(R.lockAfterClick){const a=await js('SIMDBG.PL.ry');for(let i=0;i<8;i++){await cdp('Input.dispatchMouseEvent',{type:'mouseMoved',x:W/2+ (i+1)*15,y:H/2});await sleep(120)}await sleep(600);R.lockTurn=+((await js('SIMDBG.PL.ry'))-a).toFixed(3);
  await key('Tab');await sleep(1200);R.lockAfterTab=await js('document.pointerLockElement===document.querySelector("#c")');await key('Escape');await sleep(800)}
 R.errors=h.errors.slice(0,20);R.external=h.external.slice(0,20);
}catch(e){R.fatal=String(e.stack||e).slice(0,800);console.error(e)}
fs.writeFileSync(path.join(OUT,TAG+'-audit.json'),JSON.stringify(R,null,1));console.log(JSON.stringify(R,null,1));await h.close();process.exit(R.fatal?1:0)})();

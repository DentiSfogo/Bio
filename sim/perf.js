/* ================= PRESTAZIONI: QUALITÀ ADATTIVA E OMBRE =================
   Modulo riservato alle ottimizzazioni di resa (regolatore di qualità, ombre, unione delle geometrie statiche).
   Si aggancia a worldInit (ultimo anello della catena) e a R3D.render: non tocca né logica di gioco né input.

   1. Ombre rallentate: la shadow map della luce direzionale non si ridisegna a ogni frame ma ogni 3 (alto) o 4 (medio)
      frame renderizzati, e subito dopo cambi di vista, teletrasporti, sezione, cambio livello o ricostruzione del mondo.
   2. Regolatore adattivo a tre livelli (alto / medio / basso) basato su finestre di ~2 s di frame reali.
   3. Lettura sul dispositivo vero: ?fps=1 (oppure localStorage pharma-fps=1).
   Parametri URL: ?gfx=high|medium|low|auto  ·  ?fps=1 */
const PERF=(()=>{
 const KEY='pharma-gfx-v1',KFPS='pharma-fps',ORDER=['low','medium','high'];
 /* Tiers change only pixel ratio, shadow-map size and shadow update rate. Shadow type and enablement are identical in every tier,
    so a tier change never alters a shader program (owner perf directive 2026-12-10: no recompilation during gameplay).
    high = pr ≤1.75, 2048, every 3rd frame; medium = ≤1.25, 1024, every 4th; low = 1, 512, every 12th (moving objects keep a coarse shadow). */
 const Q={high:{pr:1.75,size:2048,type:'soft',every:3},medium:{pr:1.25,size:1024,type:'soft',every:4},low:{pr:1,size:512,type:'soft',every:12}};
 const S={tier:'high',auto:true,locked:false,ups:0,downs:0,frames:0,sf:0,force:true,applied:null,fps:0,log:[],ro:null,gaps:[],severe:0,recompiles:0};
 const qs=(()=>{try{return new URLSearchParams(location.search)}catch(e){return new URLSearchParams('')}})();
 const ls={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
 const dpr=()=>window.devicePixelRatio||1;
 /* finestra di misura */
 let W={f:0,t:0},lastT=0,warmUntil=0,lowRun=0,okMs=0,sun=null;
 const resetWin=()=>{W={f:0,t:0};lastT=0};
 function findSun(){sun=null;scene.traverse(o=>{if(!sun&&o.isDirectionalLight&&o.castShadow)sun=o})}
 /* livello → renderer. Cambiare tipo/abilitazione delle ombre richiede di ricompilare i programmi: una volta sola per cambio */
 function applyTier(t,why){
  const q=Q[t];if(!q||!R3D)return;S.tier=t;
  const want={on:q.size>0,type:q.type,size:q.size};
  R3D.setPixelRatio(Math.min(dpr(),q.pr));
  const sm=R3D.shadowMap,prev=S.applied;
  const typeC=want.on?(q.type==='soft'?THREE.PCFSoftShadowMap:THREE.PCFShadowMap):sm.type;
  const progChange=!prev||prev.on!==want.on||(want.on&&prev.type!==want.type);
  sm.enabled=want.on;sm.type=typeC;sm.autoUpdate=false;
  if(sun){
   if(want.on&&(!prev||prev.size!==want.size)){sun.shadow.mapSize.set(want.size,want.size);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
   if(!want.on&&sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
  if(prev&&progChange){S.recompiles++;console.warn('perf: shader program change on tier '+t)}
  if(prev&&progChange)scene.traverse(o=>{const m=o.material;if(!m)return;if(Array.isArray(m))m.forEach(x=>x.needsUpdate=true);else m.needsUpdate=true});
  S.applied=want;S.force=true;S.sf=0;
  /* dopo un cambio il primo tratto è inquinato da ricompilazioni: non si misura */
  warmUntil=performance.now()+3000;resetWin();lowRun=0;okMs=0;
  S.log.push({t:Math.round(performance.now()),tier:t,why:why||''});
 }
 function persist(){ls.set(KEY,S.tier)}
 function step(dir,why){const i=ORDER.indexOf(S.tier),j=i+dir;if(j<0||j>=ORDER.length)return false;applyTier(ORDER[j],why);persist();return true}
 /* una finestra chiusa: decide il livello (solo in modalità auto) */
 function judge(fps){
  S.fps=fps;if(!S.auto)return;
  if(fps<40){lowRun++;okMs=0;if(lowRun>=2&&step(-1,'fps '+fps.toFixed(0)))S.downs++}
  else{lowRun=0;if(fps>57){okMs+=W.t;if(okMs>=20000&&S.ups<2&&S.tier!=='high'){if(step(1,'fps '+fps.toFixed(0)))S.ups++}}else okMs=0}}
 function sample(now){
  if(document.hidden||S.freeze){resetWin();return}
  if(lastT){const d=now-lastT;
   if(d>1000&&now>=warmUntil){
    /* a frame gap > 1 s while the page is visible is a severe stall: it is recorded (S.gaps, PERFDBG) and counts as a low window
       instead of being silently discarded (owner review finding). Hidden page and post-tier-change warm-up are excluded above/here. */
    S.severe++;S.gaps.push({t:Math.round(now),ms:Math.round(d),tier:S.tier});if(S.gaps.length>50)S.gaps.shift();
    resetWin();lastT=now;if(S.auto){lowRun++;okMs=0;if(lowRun>=2&&step(-1,'gap '+Math.round(d)+' ms'))S.downs++}return}
   if(d>1000||d<=0)resetWin();else{W.f++;W.t+=d}}
  lastT=now;
  if(now<warmUntil){resetWin();lastT=now;return}
  if(W.t>=2000&&W.f>=4){const fps=W.f*1000/W.t;judge(fps);if(W.t>0)resetWin();lastT=now}}
 /* cambiamenti che invalidano le ombre subito */
 let sigV=null,pX=0,pZ=0,pF=0,sigS=null;
 function watch(){
  const v=(typeof VIEW!=='undefined'?VIEW:'')+'|'+(typeof SECT!=='undefined'?SECT:'');
  if(v!==sigV){sigV=v;S.force=true}
  if(typeof PL!=='undefined'){if(PL.fl!==pF||Math.abs(PL.x-pX)>1.2||Math.abs(PL.z-pZ)>1.2)S.force=true;pF=PL.fl;pX=PL.x;pZ=PL.z}}
 function beforeRender(){
  S.frames++;
  if(!S.applied||S.applied.on===false)return;
  watch();const q=Q[S.tier];
  if(S.force||++S.sf>=q.every){S.sf=0;S.force=false;R3D.shadowMap.needsUpdate=true}}
 /* lettura a schermo */
 let box=null,boxT=0,bf=0,bT=0;
 function readout(now){
  if(!box)return;bf++;if(now-bT<500)return;
  const i=R3D.info.render,fps=bf*1000/(now-bT);bf=0;bT=now;
  box.textContent=`${fps.toFixed(0)} fps · ${i.calls} calls · ${(i.triangles/1000).toFixed(0)}k tri · ${S.tier}${S.auto?'':'*'} · pr ${R3D.getPixelRatio().toFixed(2)}`}
 function mkReadout(){
  if(box)return;box=document.createElement('div');box.id='perfro';
  /* in alto al centro, sopra la barra: lontano da #hudbl e #mini (in basso) */
  box.style.cssText='position:fixed;left:50%;top:2px;transform:translateX(-50%);z-index:9;font:600 10px/14px ui-monospace,Menlo,monospace;color:#cfe;background:rgba(10,13,16,.55);padding:0 6px;border-radius:4px;pointer-events:none;white-space:nowrap';
  document.body.appendChild(box)}
 function install(){
  if(!R3D||S.ro)return;
  findSun();
  const g=(qs.get('gfx')||'').toLowerCase(),st=ls.get(KEY);
  /* browser automatici (test, soak) non sono utenti: niente adattamento a meno di ?gfx=auto */
  const bot=!!navigator.webdriver;
  S.auto=g==='auto'||(!Q[g]&&!bot);
  const t=Q[g]?g:Q[st]?st:'high';
  R3D.shadowMap.autoUpdate=false;
  applyTier(t,'start');
  const r0=R3D.render;
  R3D.render=function(s,c){const now=performance.now();beforeRender();r0.call(this,s,c);sample(now);readout(now)};
  if(qs.get('fps')==='1'||ls.get(KFPS)==='1')mkReadout();
  S.ro=r0}
 /* ombre aggiornate subito anche quando cambia la sezione (clipShadows) */
 if(typeof setSection==='function'){const s0=setSection;setSection=function(on){s0(on);S.force=true}}
 /* ricostruzione del mondo */
 {const wi0=worldInit;worldInit=function(){wi0();try{install()}catch(e){console.error('perf',e)}S.force=true}}
 return {S,Q,force(){S.force=true},feed(fps,ms){W.t=ms;judge(fps);resetWin()},setTier(t,pin){if(pin)S.auto=false;applyTier(t,'api')},showReadout:mkReadout,get tier(){return S.tier}};
})();
window.PERFDBG=PERF;
/* ---- P0 Mac freeze (owner playtest 2026-12-10, c8c71b2: GAP 4216 ms / 938 ms at the badge reader, RENDER 450 ms): shader LINK + GPU pipeline priming.
   three r128 creates a program in renderer.compile() but fetches its uniforms lazily (WebGLProgram.getUniforms on the first draw); that first
   getActiveUniform blocks until the driver has linked (Mac: ANGLE -> Metal, 50-300 ms per program). With checkShaderErrors off (c8c71b2) nothing
   forces the link at warm-up any more, so every room that becomes visible for the first time (Garderobe door opening after the badge, the hall)
   paid its links inside one frame. gfxWarm (gfx.js) now (1) forces the link of every known program and (2) at the two quiet warm moments
   (title 'first-frame', 'start') draws EVERY mesh once into a 1x1 scissored viewport with culling off and hidden nodes shown (shadow pass
   included), so the GPU builds its pipelines before play. Everything it touches is restored in the same call. ?prime=0 off (A/B). ---- */
const PRIME={on:!/[?&]prime=0/.test(typeof location!=='undefined'?location.search:''),linked:new WeakSet(),log:[],n:-1};
function gfxLink(){const P=(typeof R3D!=='undefined'&&R3D&&R3D.info&&R3D.info.programs)||[];let n=0;
 for(const p of P){if(!p||PRIME.linked.has(p))continue;PRIME.linked.add(p);try{p.getUniforms();p.getAttributes();n++}catch(e){}}return n}
function gfxPrime(tag){if(typeof R3D==='undefined'||!R3D||typeof scene==='undefined'||!scene||typeof cam==='undefined'||!cam)return null;
 const a=performance.now(),info=R3D.info,p0=info.programs?info.programs.length:0,shown=[],unc=[],vp=new THREE.Vector4(),sc=new THREE.Vector4();
 const st=R3D.getScissorTest(),ac=R3D.autoClear,sh=R3D.shadowMap,shU=sh.needsUpdate;let err='';
 R3D.getViewport(vp);R3D.getScissor(sc);
 try{scene.traverse(o=>{if(o!==scene&&o.visible===false){o.visible=true;shown.push(o)}if((o.isMesh||o.isLine||o.isPoints||o.isSprite)&&o.frustumCulled!==false){o.frustumCulled=false;unc.push(o)}});
  R3D.setViewport(0,0,1,1);R3D.setScissor(0,0,1,1);R3D.setScissorTest(true);R3D.autoClear=true;sh.needsUpdate=true;
  /* compile() builds a program for every shown material independent of render-time culling (a character drawn only after a later
     wrapper decision was missing: Alex's 6 skinned programs compiled in view at the WB-101 booth); render() then links and draws the shadow pass */
  if(typeof R3D.compile==='function')R3D.compile(scene,cam);R3D.render(scene,cam)}catch(e){err=String(e&&e.message||e).slice(0,200)}
 finally{for(const o of shown)o.visible=false;for(const o of unc)o.frustumCulled=true;
  R3D.setScissorTest(st);R3D.setScissor(sc);R3D.setViewport(vp);R3D.autoClear=ac;sh.needsUpdate=shU||sh.autoUpdate===false}
 const t1=performance.now(),ln=gfxLink(),r={tag,ms:Math.round(performance.now()-a),drawMs:Math.round(t1-a),newPrograms:(info.programs?info.programs.length:0)-p0,linked:ln,shown:shown.length,objects:unc.length,err};
 PRIME.log.push(r);if(PRIME.log.length>10)PRIME.log.shift();return r}
/* P0 (lead 2026-12-10, program diff at the WB-101 booth on a57588d: 6 skinned programs compiled there, 2.3 s link on SwiftShader): the player's
   own avatar is rebuilt (chrSwap -> chrMake) every time the PPE set changes, and each gear piece (PAPR / FFP mask, visor, apron, gas detector,
   long chemical gloves, helmet, lab coat body) has its own material features. Once the character library is ready, one hidden avatar per body
   with every gear piece is added for the next priming draw and removed right after it (materials are not disposed: the programs stay cached). */
function primeGear(){if(PRIME.gear||typeof chrMake!=='function'||typeof CHR==='undefined'||!CHR||!CHR.ok||typeof scene==='undefined'||!scene||typeof scene.add!=='function')return false;
 PRIME.gear={n:0,err:''};const g=new THREE.Group();g.name='prime-gear';g.visible=false;
 const all={top:0xf3f5f6,bot:0xf3f5f6,helm:null,glasses:true,mask:'papr',visor:true,apron:true,det:true,badge:0x2f5d8a,gloves:0x2f8f5f,glong:true};
 for(const o of [all,Object.assign({},all,{helm:0xffffff,mask:'ffp',gloves:0x4a5560,glong:false}),Object.assign({},all,{coat:true})]){
  try{const c=chrMake(o);if(c&&c.root){g.add(c.root);PRIME.gear.n++}}catch(e){PRIME.gear.err=String(e&&e.message||e).slice(0,120)}}
 if(!PRIME.gear.n)return false;scene.add(g);PRIME.gearG=g;return true}
function primeGearDone(){const g=PRIME.gearG;if(g&&g.parent&&typeof g.parent.remove==='function')g.parent.remove(g);PRIME.gearG=null}
if(typeof gfxWarm==='function'){const gw0=gfxWarm;gfxWarm=function(tag){const r=gw0.apply(this,arguments);try{if(PRIME.on&&!(typeof GFXW!=='undefined'&&!GFXW.on)){const np=typeof R3D!=='undefined'&&R3D&&R3D.info&&R3D.info.programs?R3D.info.programs.length:0;
   /* full priming draw only when the program set changed since the last one (the in-play 'first-frame'/'start' passes after a 'load' prime are then a link check) */
   const prim=tag==='load'||tag==='first-frame'||tag==='start'||tag==='chars'||tag==='campus',gear=prim&&primeGear(),fresh=prim&&PRIME.charsNew;
   if(prim&&(np!==PRIME.n||gear||fresh)){PRIME.charsNew=0;const r=gfxPrime(tag);primeGearDone();if(r)PRIME.n=typeof R3D!=='undefined'&&R3D.info.programs?R3D.info.programs.length:np}else PRIME.log.push({tag,linked:gfxLink()})}}catch(e){PRIME.err=String(e&&e.message||e).slice(0,200)}return r};
 if(typeof window!=='undefined')window.gfxWarm=gfxWarm}
/* characters (chars.js) load asynchronously after worldInit: when csApply has attached them, warm + prime once more (tag 'chars'), so their skinned /
   alpha-test / shadow-depth programs are not compiled on their first appearance. csApply is wrapped at worldInit (all modules are loaded by then). */
/* a newly attached character has no program yet (it compiles on its first draw), so the 'chars' pass must draw even when the program count is
   unchanged (seen on a57588d/0150613: booth operator GLB attached near WB-101, 'chars' pass only linked, 6 skinned programs compiled in view) */
function primeCharsQ(){try{if(PRIME.on&&!PRIME.charsQ&&typeof requestAnimationFrame==='function'){PRIME.charsQ=1;requestAnimationFrame(()=>{PRIME.charsQ=0;try{gfxWarm('chars')}catch(e){PRIME.err=String(e&&e.message||e).slice(0,200)}})}}catch(e){}}
/* character sources (sim/chars.js csLoadChar: parsed at world build, under the title) are attached to their NPC much later, often in view
   (measured: Alex's v2 model attached ~10+ s into play, 6 skinned programs compiled on that frame). The source's materials are compiled
   once inside the world scene (same lights -> same program keys) right after parsing; csMake clones share these material objects. */
function primeSrc(src){if(!PRIME.on||!src||src.__primed||typeof R3D==='undefined'||!R3D||typeof R3D.compile!=='function'||typeof scene==='undefined'||!scene||typeof cam==='undefined'||!cam)return;
 src.__primed=1;const a=performance.now(),p0=R3D.info.programs?R3D.info.programs.length:0,par=src.parent;let err='';
 try{scene.add(src);R3D.compile(scene,cam)}catch(e){err=String(e&&e.message||e).slice(0,160)}finally{scene.remove(src);if(par)par.add(src)}
 PRIME.log.push({tag:'char-src',ms:Math.round(performance.now()-a),newPrograms:(R3D.info.programs?R3D.info.programs.length:0)-p0,linked:gfxLink(),err});if(PRIME.log.length>10)PRIME.log.shift()}
function primeHookChars(){if(typeof csLoadChar==='function'&&!csLoadChar.__prime){const l0=csLoadChar;csLoadChar=function(){return l0.apply(this,arguments).then(K=>{try{primeSrc(K&&K.scene)}catch(e){}return K})};csLoadChar.__prime=1}
 if(typeof csAttach==='function'&&!csAttach.__prime){const a0=csAttach;csAttach=function(n){const old=n&&n.m&&n.m.glb,r=a0.apply(this,arguments);if(r&&r!==old){PRIME.charsNew=1;primeCharsQ()}return r};csAttach.__prime=1}
 if(typeof csApply!=='function'||csApply.__prime)return;const c0=csApply;csApply=function(){const r=c0.apply(this,arguments);
  try{if(PRIME.on&&!PRIME.charsQ&&typeof requestAnimationFrame==='function'){PRIME.charsQ=1;requestAnimationFrame(()=>{PRIME.charsQ=0;try{gfxWarm('chars')}catch(e){PRIME.err=String(e&&e.message||e).slice(0,200)}})}}catch(e){}return r};csApply.__prime=1}
if(typeof worldInit==='function'){const wi2=worldInit;worldInit=function(){try{primeHookChars()}catch(e){}/* before chars.js csLoad() inside wi2 starts the character loads */const r=wi2.apply(this,arguments);try{primeHookChars();if(PRIME.on&&typeof requestAnimationFrame==='function')requestAnimationFrame(()=>requestAnimationFrame(()=>{try{if(typeof gfxWarm==='function')gfxWarm('load')}catch(e){PRIME.err=String(e&&e.message||e).slice(0,200)}}))}catch(e){}return r}}
/* diagnostics: program cache keys (which parameter splits a material into several programs) */
PRIME.keys=()=>((typeof R3D!=='undefined'&&R3D&&R3D.info&&R3D.info.programs)||[]).map(p=>({id:p.id,name:p.name,key:String(p.cacheKey||'')}));
/* diagnostic: which objects use the given program ids (name chain up to 4 parents, material type) */
PRIME.owners=ids=>{const want=new Set(ids),out=[];if(typeof scene==='undefined'||!scene||typeof R3D==='undefined'||!R3D||!R3D.properties)return out;scene.traverse(o=>{if(!o.isMesh&&!o.isSkinnedMesh)return;for(const m of [].concat(o.material||[])){const pr=R3D.properties.get(m),p=pr&&(pr.program||pr.currentProgram);if(p&&want.has(p.id)){let c=[],q=o;for(let i=0;i<5&&q;i++){c.push(q.name||q.type);q=q.parent}out.push({chain:c.join('<'),mat:m.type,vis:o.visible,skinned:!!o.isSkinnedMesh})}}});return out.slice(0,40)};
PRIME.find=name=>{const out=[];if(typeof scene==='undefined'||!scene)return out;scene.traverse(o=>{if(o.name!==name)return;let c=[],q=o,v=true;for(let i=0;i<7&&q;i++){c.push((q.name||q.type)+(q.visible?'':'(h)'));v=v&&q.visible;q=q.parent}out.push({chain:c.join('<'),vis:v,inScene:true})});
 if(typeof NPC!=='undefined')for(const id in NPC){const n=NPC[id],g=n&&n.m&&n.m.g;if(!g)continue;let q=g,inS=false;while(q){if(q===scene){inS=true;break}q=q.parent}out.push({npc:id,inScene:inS,vis:g.visible,v2:!!(n.m.glb&&n.m.glb.v2),fl:n.fl,x:Math.round(n.x||0),z:Math.round(n.z||0)})}return out};
PRIME.progOf=id=>{const out=[];const n=typeof NPC!=='undefined'&&NPC[id];if(!n||!n.m||!n.m.g||typeof R3D==='undefined')return out;n.m.g.traverse(o=>{if(!o.isMesh)return;for(const m of [].concat(o.material||[])){const pr=R3D.properties.get(m);out.push((o.name||'?')+':'+m.type.replace('Mesh','').replace('Material','')+':'+(pr&&pr.program?pr.program.id:'none')+(o.visible?'':'(h)')+(o.layers&&o.layers.mask!==1?'(L'+o.layers.mask+')':''))}});return out};
PRIME.lights=()=>{const L=[];if(typeof scene!=='undefined'&&scene)scene.traverse(o=>{if(o.isLight){let v=o.visible,p=o.parent;while(v&&p){v=p.visible;p=p.parent}L.push({type:o.type,name:o.name||(o.parent&&o.parent.name)||'',vis:v,shadow:!!o.castShadow,i:+(o.intensity||0).toFixed(2)})}});return {lights:L,shadowMap:typeof R3D!=='undefined'?R3D.shadowMap.enabled:null}};
if(typeof window!=='undefined')window.PRIMEDBG=PRIME;
/* ---- P0 white screen (owner playtest 2026-12-10): never leave the trainee on an unexplained blank page.
   (1) WebGL context loss (Safari drops the context after a long GPU stall or under memory pressure): three r128 stops drawing and rebuilds its
       caches on restore; this adds a visible notice, re-primes the shaders on restore, and after 8 s without a restore offers a reload that keeps
       the saved progress (gmSave first). (2) Uncaught errors and unhandled rejections are recorded (PERFDBG / ?perf=1 report: faults).
   (3) Render watchdog: the page is visible, the game loop runs (rAF) but the scene has not been rendered for 3 s -> the same notice with the
       first recorded error. Fault detection only: no process value, score or progress depends on it. ---- */
const PFAULT={ctx:[],errs:[],stall:0,ui:null,lastRender:0,lost:false,hooked:false,renders:0};
function faultUi(title,msg,reload){try{let u=PFAULT.ui;if(!u){u=PFAULT.ui=document.createElement('div');u.id='bio-fault';u.setAttribute('role','alertdialog');
  u.style.cssText='position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:rgba(14,18,22,.92);color:#eef2f4;font:15px/1.45 system-ui,sans-serif';
  document.body.appendChild(u)}
 u.innerHTML='<div style="max-width:440px;padding:24px 28px;border:1px solid #3a4652;border-radius:10px;background:#1b232b"><h3 style="margin:0 0 8px;font-size:18px"></h3><p style="margin:0 0 16px"></p>'+(reload?'<button type="button" style="font:600 15px system-ui;padding:10px 18px;border-radius:8px;border:0;background:#2f7dd1;color:#fff;cursor:pointer">Neu laden (Fortschritt bleibt gespeichert)</button>':'')+'</div>';
 u.querySelector('h3').textContent=title;u.querySelector('p').textContent=msg;u.hidden=false;
 const b=u.querySelector('button');if(b){b.onclick=()=>{try{if(typeof gmSave==='function')gmSave()}catch(e){}location.reload()};b.focus()}}catch(e){}}
function faultHide(){if(PFAULT.ui)PFAULT.ui.hidden=true}
function faultNote(kind,e){PFAULT.errs.push({t:Math.round(performance.now()),kind,msg:String(e&&(e.message||e.reason&&e.reason.message||e.reason)||e).slice(0,240)});if(PFAULT.errs.length>20)PFAULT.errs.shift()}
if(typeof window!=='undefined'&&window.addEventListener){
 window.addEventListener('error',e=>faultNote('error',e.error||e.message));
 window.addEventListener('unhandledrejection',e=>faultNote('rejection',e.reason));
 {const wi1=worldInit;worldInit=function(){wi1();try{const cv=R3D&&R3D.domElement;if(!cv||cv.__bioFault)return;cv.__bioFault=1;
  cv.addEventListener('webglcontextlost',ev=>{ev.preventDefault();PFAULT.lost=true;PFAULT.ctx.push({t:Math.round(performance.now()),ev:'lost'});
   faultUi('Grafik wird wiederhergestellt','Der Browser hat die 3D-Grafik kurz zurückgesetzt. Die Sitzung bleibt erhalten.',false);
   const n=PFAULT.ctx.length;setTimeout(()=>{if(PFAULT.lost&&PFAULT.ctx.length===n)faultUi('Grafik nicht verfügbar','Die 3D-Grafik konnte nicht wiederhergestellt werden. Neu laden setzt die Sitzung am gespeicherten Stand fort.',true)},8000)},false);
  cv.addEventListener('webglcontextrestored',()=>{PFAULT.lost=false;PFAULT.ctx.push({t:Math.round(performance.now()),ev:'restored'});faultHide();
   try{if(R3D.shadowMap)R3D.shadowMap.needsUpdate=true;if(PRIME.on)requestAnimationFrame(()=>gfxPrime('restore'))}catch(e){faultNote('restore',e)}},false)}catch(e){faultNote('ctx-hook',e)}}}
 /* render watchdog: own rAF observer (diagnostic, not a gameplay timer) */
 {let lastF=0;const wd=now=>{requestAnimationFrame(wd);if(!PFAULT.hooked||PFAULT.renders<10||document.hidden||PFAULT.lost||typeof GM==='undefined'||!GM.started||GM.over){PFAULT.lastRender=now;lastF=now;return}
   if(now-lastF>1000)PFAULT.lastRender=now;lastF=now; /* page was paused/hidden: no verdict on the gap */
   if(PFAULT.lastRender&&now-PFAULT.lastRender>3000&&!(PFAULT.ui&&!PFAULT.ui.hidden)){PFAULT.stall++;const e=PFAULT.errs[PFAULT.errs.length-1];
    faultUi('Darstellung angehalten','Die Szene wird nicht mehr gezeichnet'+(e?' ('+e.msg.slice(0,120)+')':'')+'. Neu laden setzt die Sitzung am gespeicherten Stand fort.',true)}};
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(wd)}
 const hookRender=()=>{if(typeof R3D==='undefined'||!R3D||!R3D.render||R3D.render.__pfault)return;const rr=R3D.render;R3D.render=function(){PFAULT.lastRender=performance.now();PFAULT.renders++;if(PFAULT.stall&&PFAULT.ui&&!PFAULT.ui.hidden&&!PFAULT.lost)faultHide();return rr.apply(this,arguments)};R3D.render.__pfault=1;PFAULT.hooked=true};
 hookRender();if(typeof worldInit==='function'){const wi3=worldInit;worldInit=function(){const r=wi3.apply(this,arguments);try{hookRender()}catch(e){}return r}}}
if(typeof window!=='undefined')window.FAULTDBG=PFAULT;

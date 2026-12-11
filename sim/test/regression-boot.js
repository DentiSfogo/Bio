/* Boot lifecycle (owner P0 2026-12-11: r187 start showed the Italian shell, an incomplete Batch Record tablet and a grey stage).
   Static checks on the built index.html (run `node build.js` first; the gate does): the page starts German with html.boot, the boot layer is the
   first element of <body> and the only visible one while html.boot is set, sim/boot.js is the first inline script (before three.js and the
   assets), every asset chunk reports real progress with what it contained, the game starts through __boot.run(gmBoot), and the boot layer
   contains no Italian. Behaviour of sim/boot.js in a minimal DOM stub: success removes html.boot in the same task as gmBoot, an exception or a
   script error before the start shows the error panel and keeps html.boot. */
const fs=require('fs'),path=require('path'),vm=require('vm');const R=path.join(__dirname,'..','..');let fail=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fail++};
const html=fs.readFileSync(path.join(R,'index.html'),'utf8'),boot=fs.readFileSync(path.join(R,'sim','boot.js'),'utf8');
ok(/<html lang="de" class="boot">/.test(html),'page starts German with html.boot');
ok(/html\.boot body>\*:not\(#boot\)\{visibility:hidden!important\}/.test(html),'everything but #boot is hidden while html.boot');
ok(/<body>\s*<div id="boot"/.test(html),'#boot is the first element of <body>');
const firstScript=html.indexOf('<script>'),bootAt=html.indexOf('var B=window.__boot=');ok(bootAt>firstScript&&bootAt<html.indexOf('<script>',firstScript+8),'sim/boot.js is the first inline script');
/* after ready no skin may show #boot again (owner 2026-12-11 Safari: loading screen came back over the running game at the last percent) */
ok(/html:not\(\.boot\)(?::not\([^)]*\))*\s*#boot\{display:none!important\}/.test(html),'after ready #boot is hidden with !important (a skin selector cannot bring it back)');
{const tj=html.search(/\bWebGLRenderer\b/);ok(tj>0&&bootAt<tj,'boot runs before three.js is parsed');}
const chunks=(html.match(/Object\.assign\(__BA,/g)||[]).length,prog=(html.match(/Object\.assign\(__BA,[\s\S]*?\);__lp\(\d+,"[^"]+ geladen","Datei \d+ von \d+"\)/g)||[]).length;
ok(chunks>0&&prog===chunks,'every asset chunk reports progress and what it loaded ('+prog+'/'+chunks+')');
ok(/__boot\.run\(gmBoot\);\s*\}\s*<\/script>\s*<\/body>/.test(html),'the game starts through __boot.run(gmBoot)');
const layer=(html.match(/<div id="boot"[\s\S]*?<\/div><\/div><\/div>/)||[''])[0];
ok(layer&&!/\b(caricamento|errore|riprova|ricarica|avvio)\b/i.test(layer)&&/Neu laden/.test(layer),'boot layer is German (no Italian), has "Neu laden"');
/* behaviour */
function env(){const cls=new Set(['boot']),els={},L={};const mk=id=>els[id]||(els[id]={id,hidden:id==='boot-err',style:{},textContent:'',setAttribute(){},onclick:null});
 const w={performance:{now:()=>1},document:{documentElement:{classList:{remove:c=>cls.delete(c),contains:c=>cls.has(c)}},getElementById:mk},
  addEventListener:(t,f)=>{(L[t]=L[t]||[]).push(f)},requestAnimationFrame:f=>f(),setTimeout:f=>f(),CustomEvent:function(t,o){this.type=t;this.detail=o&&o.detail},dispatchEvent(){},Event:function(){},console:{error(){}},location:{reload(){}}};
 w.window=w;vm.createContext(w);vm.runInContext(boot,w);['boot-err','boot-errmsg'].forEach(mk);return {w,cls,els,L}}
{const e=env();let ran=0;e.w.__boot.run(()=>{ran++;ok(e.cls.has('boot'),'html.boot still set while gmBoot runs')});ok(ran===1&&!e.cls.has('boot')&&e.w.__boot.done,'success: html.boot removed right after gmBoot');ok(e.els['boot-err'].hidden,'success: no error panel');ok(e.w.__boot.stage==='ready'&&e.w.__boot.log.some(l=>l[0]==='world'),'stage log: world -> ready')}
{const e=env();e.w.__boot.run(()=>{throw new Error('worldInit failed')});ok(e.cls.has('boot')&&!e.els['boot-err'].hidden&&/worldInit failed/.test(e.els['boot-errmsg'].textContent),'exception in gmBoot: error panel with the message, gameplay stays hidden')}
{const e=env();(e.L.error||[]).forEach(f=>f({message:'TypeError: x is undefined',lineno:42}));ok(e.cls.has('boot')&&!e.els['boot-err'].hidden&&/Zeile 42/.test(e.els['boot-errmsg'].textContent),'script error before the start: error panel')}
{const e=env();(e.L.load||[]).forEach(f=>f());ok(!e.els['boot-err'].hidden,'load without __boot.run (main script never reached gmBoot): error panel')}
{const e=env();e.w.__boot.run(()=>{});(e.L.error||[]).forEach(f=>f({message:'late error'}));ok(e.els['boot-err'].hidden,'an error after a successful start does not block the game')}
console.log(fail?'\nFAILED '+fail:'\nALL OK');process.exit(fail?1:0);

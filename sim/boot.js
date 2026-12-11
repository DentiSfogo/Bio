/* ================= BOOT LIFECYCLE (owner P0 2026-12-11) =================
   Inlined by build.js as the first script of the page (before three.js and the asset chunks), so it runs before anything else.
   - html.boot (set in sim/shell.html) hides every gameplay element until the title is complete; #boot is the only visible layer.
   - __lp(percent, what, detail): real progress. build.js calls it after each script chunk with the share of bytes really parsed and what
     the chunk contained; __boot.run() then names the start-up step that runs.
   - __boot.run(gmBoot): paints "Werk wird aufgebaut", then runs gmBoot; html.boot is removed in the same task as a successful gmBoot, so
     no half-built screen is ever painted. An exception (or a page script that failed before gmBoot was reached) shows a German error
     panel with "Neu laden" instead of a half-initialised game.
   - __boot.times: measured milestones in ms since navigation start (parse of the page scripts, gmBoot, total until the title). */
(function(){
 var B=window.__boot={times:{},started:false,done:false,failed:false,stage:'engine',log:[]};
 var now=function(){return Math.round(performance.now())};
 var el=function(id){return document.getElementById(id)};
 var mark=function(k){B.times[k]=now()};
 /* stage contract (shared with the Experience boot skin, sim/px-*): __boot.stage, __boot.log [[stage, ms, share]], window event 'bio:boot'
    {stage, p}. Stages: engine, assets, program, world, world-built, menu, ready (or failed). Shares are real (bytes parsed / steps done). */
 B.mark=function(stage,p){B.stage=stage;B.log.push([stage,now(),p==null?null:p]);try{window.dispatchEvent(new CustomEvent('bio:boot',{detail:{stage:stage,p:p}}))}catch(e){}};
 window.__lp=function(p,what,detail){var b=el('boot-bar'),w=el('boot-what'),d=el('boot-detail'),pc=el('boot-pc'),r=el('boot');
  if(b)b.style.width=p+'%';if(w&&what)w.textContent=what;if(d)d.textContent=detail||'';if(pc)pc.textContent=p+' %';if(r)r.setAttribute('aria-valuenow',p);
  B.mark(p>=92?'world':p>=90?'program':p>=5?'assets':'engine',p);if(p>=90&&!B.times.scripts)mark('scripts')};
 B.fail=function(msg){if(B.done||B.failed)return;B.failed=true;mark('failed');
  var e=el('boot-err');if(!e){document.documentElement.classList.remove('boot');return}
  var m=el('boot-errmsg');if(m)m.textContent=String(msg||'Unbekannter Fehler').slice(0,300);e.hidden=false;
  B.mark('failed',null);var w=el('boot-what');if(w)w.textContent='Start fehlgeschlagen';var bb=el('boot-reload');if(bb)bb.onclick=function(){location.reload()}};
 /* a script error before gmBoot started means the program is incomplete: never continue into a half-initialised page */
 addEventListener('error',function(ev){if(!B.started&&ev&&ev.message)B.fail(ev.message+(ev.lineno?' (Zeile '+ev.lineno+')':''))});
 addEventListener('load',function(){mark('load');setTimeout(function(){if(!B.started)B.fail('Das Programm wurde nicht vollständig geladen.')},0)});
 B.run=function(boot){B.started=true;mark('run');__lp(92,'Werk wird aufgebaut','3D-Szene, Räume, Maschinen und Personen');
  /* two frames so the step above is painted before the synchronous build */
  requestAnimationFrame(function(){requestAnimationFrame(function(){mark('build0');
   try{boot()}catch(e){console.error('boot',e);B.fail((e&&e.message)||e);return}
   mark('title');B.done=true;B.mark('ready',100);document.documentElement.classList.remove('boot');
   try{window.dispatchEvent(new Event('bio:booted'))}catch(e){}})})};
})();

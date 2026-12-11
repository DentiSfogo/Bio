/* [data-on] is a binding owned by sim/ui.js: every element carries 'Entity|key' and updateUI reads E[Entity][key] each frame.
   A module that used data-on as a private flag (tablet-os.js #tos-unstuck, data-on="1") made updateUI throw on every frame
   ("frame TypeError ... E[e][k]", seen in WebKit and Chromium on b5dd64a), skipping the rest of the HUD update.
   Static check over sim/*.js: data-on is only written by ui.js, and every literal value has the form Entity|key. */
const fs=require('fs'),path=require('path');const D=path.join(__dirname,'..');let fail=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fail++};
const files=fs.readdirSync(D).filter(f=>f.endsWith('.js'));const bad=[];
for(const f of files){const s=fs.readFileSync(path.join(D,f),'utf8');
 for(const m of s.matchAll(/dataset\.on\s*=(?!=)|setAttribute\(\s*['"]data-on['"]/g))if(f!=='ui.js')bad.push(f+': '+s.slice(Math.max(0,m.index-30),m.index+40).replace(/\s+/g,' '));
 for(const m of s.matchAll(/data-on="([^"$]*)"/g))if(!/^[A-Za-z0-9_]+\|[A-Za-z0-9_]+$/.test(m[1]))bad.push(f+': data-on="'+m[1]+'"')}
ok(bad.length===0,'data-on is written only by ui.js with Entity|key values'+(bad.length?' — '+bad.join(' ; '):''));
console.log(fail?'\nFAILED '+fail:'\nALL OK');process.exit(fail?1:0);

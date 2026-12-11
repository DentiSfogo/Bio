#!/usr/bin/env node
/* Asset regression guard (owner 2026-12-11: "every new build must preserve previously approved characters, machinery, environments,
   animations, audio and UI unless explicitly replaced"). Compares the assets of a candidate page with a reference page (default: the live
   stable release): embedded assets (window.__BA keys, sha256 of the data) and lazily loaded files (assets/... ?v=<hash>).
   Prints removed / changed / added per key; exit 1 if anything was removed or changed, unless --accept="<reason>" names the replacement.
   Usage: node tools/preview/asset-diff.js <candidate index.html> [reference index.html] [--accept="..."] [--json out.json] */
const fs=require('fs'),crypto=require('crypto');
const CAND=process.argv[2],REF=process.argv[3]&&!process.argv[3].startsWith('--')?process.argv[3]:'/home/bio-dev/bio-preview/current/index.html';
const acc=(process.argv.find(a=>a.startsWith('--accept='))||'').slice(9);
function inv(file){const s=fs.readFileSync(file,'utf8'),o={};
 for(const m of s.matchAll(/Object\.assign\(__BA,(\{[\s\S]*?\})\);(?:__lp|<\/script>)/g)){let j;try{j=JSON.parse(m[1])}catch(e){continue}
  for(const [k,v] of Object.entries(j)){const lazy=/^assets\/[a-z]+\/[A-Za-z0-9_.-]+\?v=([0-9a-f]+)$/.exec(v);
  /* content hash in both delivery forms: sha256 of the bytes, first 10 hex (= the ?v= of a file), so moving an asset from embedded to a file is not a change */
  if(lazy){o[k]=lazy[1].slice(0,10);continue}const m=/^data:[^,]*;base64,(.*)$/s.exec(v);o[k]=crypto.createHash('sha256').update(m?Buffer.from(m[1],'base64'):Buffer.from(v)).digest('hex').slice(0,10)}}
 return o}
const a=inv(REF),b=inv(CAND),removed=[],changed=[],added=[];
for(const k of Object.keys(a)){if(!(k in b))removed.push(k);else if(a[k]!==b[k]){changed.push(k+' '+a[k]+' -> '+b[k])}}
for(const k of Object.keys(b))if(!(k in a))added.push(k);
const R={reference:REF,candidate:CAND,counts:{reference:Object.keys(a).length,candidate:Object.keys(b).length},removed,changed,added,accepted:acc||null};
if(process.argv.includes('--json'))fs.writeFileSync(process.argv[process.argv.indexOf('--json')+1],JSON.stringify(R,null,1));
console.log('assets: reference '+R.counts.reference+', candidate '+R.counts.candidate+' | removed '+removed.length+', changed '+changed.length+', added '+added.length);
for(const [n,l] of [['REMOVED',removed],['CHANGED',changed],['added',added]])for(const x of l.slice(0,60))console.log('  '+n+' '+x);
if((removed.length||changed.length)&&!acc){console.log('asset-diff: FAIL (approved assets removed or changed; name the replacement with --accept="...")');process.exit(1)}
console.log('asset-diff: '+(removed.length||changed.length?'ACCEPTED ('+acc+')':'PASS'));

#!/usr/bin/env node
/* Unisce uno o più file JSON {italiano: tedesco} in sim/i18n2.js (dizionario aggiuntivo DE).
   node tools/i18n-merge.js a.json b.json ...                                               */
const fs=require('fs'),path=require('path'),out=path.join(__dirname,'..','sim','i18n2.js');
let cur={};if(fs.existsSync(out)){const s=fs.readFileSync(out,'utf8');const m=s.match(/Object\.assign\(DE,(\{[\s\S]*\})\);/);if(m)cur=JSON.parse(m[1])}
let n=0;for(const f of process.argv.slice(2)){const o=JSON.parse(fs.readFileSync(f,'utf8'));for(const k in o){if(typeof o[k]==='string'&&o[k]&&o[k]!==k){cur[k]=o[k];n++}}}
const keys=Object.keys(cur).sort();const body='{\n'+keys.map(k=>JSON.stringify(k)+':'+JSON.stringify(cur[k])).join(',\n')+'\n}';
fs.writeFileSync(out,'/* Traduzioni tedesche dei moduli nuovi (tedesco standard svizzero). Generato da tools/i18n-merge.js */\nObject.assign(DE,'+body+');\n');
console.log('voci unite:',n,'· totale in i18n2.js:',keys.length);

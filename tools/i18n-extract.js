#!/usr/bin/env node
/* Elenca le stringhe italiane dei moduli nuovi che non hanno ancora la traduzione tedesca.
   node tools/i18n-extract.js            → stampa quante mancano
   node tools/i18n-extract.js out.json   → scrive l'elenco in out.json                        */
const fs=require('fs'),path=require('path'),D=path.join(__dirname,'..','sim');
const src=f=>fs.readFileSync(path.join(D,f),'utf8');
const i18n=src('i18n.js')+(fs.existsSync(path.join(D,'i18n2.js'))?src('i18n2.js'):'');const DE=new Function(i18n+';return Object.assign({},DE,typeof DE2!=="undefined"?DE2:{})')();
const files=['field.js','events.js','inspector.js','manual.js','game.js','world.js','safety.js','gear.js','fx.js','decor.js','voices.js','steps.js','shell.html'];
const found=new Set();
const str=String.raw`'((?:[^'\\\n]|\\.)*)'`;
for(const f of files){const s=src(f);
 for(const re of [new RegExp(String.raw`(?:\b_|\bt|\btf)\(\s*`+str,'g'),new RegExp(String.raw`\bl:`+str,'g'),new RegExp(String.raw`data-i18n="([^"]+)"`,'g'),new RegExp(String.raw`\bt\(([a-zA-Z.!&|=' ]+)\?`+str+String.raw`:`+str,'g')]){
  let m;while((m=re.exec(s))){for(const g of m.slice(1)){if(g&&/[A-Za-zÀ-ú]{2}/.test(g)&&!/^[a-z]+:[a-zA-Z]/.test(g))found.add(g.replace(/\\'/g,"'"))}}}
 // ternari dentro t(...): t(cond?'a':'b')
 const re2=new RegExp(String.raw`\?\s*`+str+String.raw`\s*:\s*`+str,'g');let m;while((m=re2.exec(s))){for(const g of [m[1],m[2]])if(g&&/[A-Za-zÀ-ú]{3}/.test(g)&&/[ àèéìòù’]/.test(g))found.add(g)}}
/* falsi positivi dell'estrazione: condizioni di codice, HTML, identificatori di variabili */
const CODE=/[=&|]{2}|^<|^[a-z]+\.[a-z.]+$|^[a-z]\.?[a-z]*$|^(ac|busy|ok|SECT|SPV\.on)$/,GER=/\b(deinem|deine|deiner|der|die|das|nicht|und)\b|[äöüÄÖÜ]/;
const miss=[...found].filter(k=>DE[k]==null&&!CODE.test(k)&&!GER.test(k)).sort();
if(process.argv[2]){fs.writeFileSync(process.argv[2],JSON.stringify(miss,null,1));console.log('scritte',miss.length,'stringhe in',process.argv[2])}
else console.log('stringhe trovate:',found.size,'· senza tedesco:',miss.length);

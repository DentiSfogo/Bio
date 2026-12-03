#!/usr/bin/env node
/* Audit statico: cerca letterali italiani che finiscono davanti al giocatore senza passare dal tedesco.
   node tools/i18n-audit.js [--all]  -> stampa file:riga; exit 1 se trova candidati ad alta confidenza (score>=3).
   Un letterale e' "coperto" se e' argomento di t()/_()/tf()/acL()/L2() come prima parte, o ha una voce DE diversa. */
const fs=require('fs'),path=require('path'),D=path.join(__dirname,'..','sim');
const rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const DE=new Function(rd('i18n.js')+(fs.existsSync(path.join(D,'i18n2.js'))?rd('i18n2.js'):'')+';return Object.assign({},DE,typeof DE2!=="undefined"?DE2:{})')();
const STOP=new Set('il lo la le gli un uno una di del della dei delle degli da dal dalla nel nella nei sul sulla sui con per tra fra che non è sono sei hai ho ha si se ma più anche prima dopo poi quando dove come ancora già solo tutto tutti tutte questo questa questi queste quel quello al alla ai alle allo agli e ed o su in a'.split(' '));
const STRONG=new Set('il lo gli della dei delle degli dal dalla nel nella nei sul sulla sui che non è sono hai ha più anche prima dopo quando dove come ancora già solo tutto tutti questo questa quello alla ai alle allo agli verso controlla chiudi apri premi vai porta prendi metti fai attendi aspetta devi puoi prova indossa registra firma compila ripeti completa riprova passa misura pesa carica scarica sempre mai molto troppo ogni senza dentro fuori sopra sotto'.split(' '));
const FRAG=new Function(rd('i18n.js')+(fs.existsSync(path.join(D,'i18n2.js'))?rd('i18n2.js'):'')+';return typeof FRAG!=="undefined"?FRAG:[]')();
const DESTOP=new Set('der die das den dem des und nicht ist sind mit von zu auf für bei nach vor ein eine einen einer dich dir du wird werden kann wenn aber oder noch nur auch wie im am zum zur über unter bis als sich hast hat sein ihr bitte dann'.split(' '));
const deScore=s=>(s.toLowerCase().match(/[a-zäöüß]+/g)||[]).filter(w=>DESTOP.has(w)).length;
function trm(m){if(DE[m])return DE[m];let r=m;for(const [a,b] of FRAG)if(r.includes(a))r=r.split(a).join(b);return r}
function variants(s){const r=/\$\{[^{}?]*\?\s*'([^']*)'\s*:\s*'([^']*)'\s*\}/;const m=r.exec(s);if(!m)return[s];return [...variants(s.replace(r,m[1])),...variants(s.replace(r,m[2]))]}
const out=[];const all=process.argv.includes('--all');
const files=fs.readdirSync(D).filter(f=>/\.(js|html)$/.test(f)&&!/^i18n/.test(f)&&!/originale/.test(f));
const lit=/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;
const _c=new Map();function lineHasDe(ln,skip){if(_c.has(ln))return _c.get(ln);let m,c=0;const l2=/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;while((m=l2.exec(ln))){const x=m[1]||m[2]||m[3]||'';if((deScore(x)>=2||/[äöüß]/.test(x))&&score(x)<2)c++}_c.set(ln,c>0);return c>0}
function score(s){s=s.replace(/\bTi\b/g,'Tx').replace(/\b[A-Z]{1,4}-?\d{2,}\b/g,' ');const w=(s.toLowerCase().match(/[a-zàèéìòù']+/g)||[]);if(w.length<2)return /[a-z]{4,}[àèéìòù]\b/i.test(s)?1:0;let st=0,sg=0;for(const x of w){if(STOP.has(x))st++;if(STRONG.has(x))sg++}return sg*2+st+(/[a-z][àèéìòù]\b/i.test(s)?1:0)}
for(const f of files){const lines=rd(f).replace(/\/\*[\s\S]*?\*\//g,m=>m.replace(/[^\n]/g,' ')).split('\n');
 lines.forEach((ln,i)=>{if(/^\s*\/\//.test(ln))return;let m;lit.lastIndex=0;
  while((m=lit.exec(ln))){const s=(m[1]!==undefined?m[1]:m[2]!==undefined?m[2]:m[3]).replace(/\\'/g,"'");const pre=ln.slice(Math.max(0,m.index-60),m.index);
   if(s.length<5||/^[#.\w\/:-]+$/.test(s))continue;
   if(DE[s]!=null&&DE[s]!==s)continue;
   if(/\b(?:t|_|tf|acL|xL|L2|tr)\(\s*$/.test(pre))continue;
   if(/\b(?:acL|xL|L2|shiftRadio)\((?:[^()]|\([^()]*\))*,\s*$/.test(pre))continue;
   if(deScore(s)>=2||/[äöüß]/.test(s)||/\bt\(|^<svg|^[#.][\w-]/.test(s))continue;
   const sc=Math.max(...variants(s).map(v=>score(v.replace(/<[^>]*>/g,' ').replace(/\$\{[^}]*\}/g,' ').replace(/^[\s\S]*$/,x=>trm(x)))));
   if(sc>=1&&(lineHasDe(ln,m.index)||lineHasDe(lines[i+1]||'',-1)||lineHasDe(lines[i-1]||'',-1)))continue;
   if(sc>=3||(all&&sc>=1))out.push({f,l:i+1,sc,s:s.slice(0,90)})}})}
out.sort((a,b)=>b.sc-a.sc);
for(const o of out)console.log(`${o.f}:${o.l} [${o.sc}] ${o.s}`);
console.log(out.length+' candidati');
process.exit(out.some(o=>o.sc>=3)?1:0);

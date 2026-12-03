/* Regressione traduzioni: nessun italiano residuo nei valori tedeschi, nessuna chiave t()/_() senza tedesco.
   node sim/test/regression-i18n.js */
const fs=require('fs'),path=require('path'),cp=require('child_process');
const D=path.join(__dirname,'..'),root=path.join(D,'..');
const rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const DE=new Function(rd('i18n.js')+(fs.existsSync(path.join(D,'i18n2.js'))?rd('i18n2.js'):'')+';return Object.assign({},DE,typeof DE2!=="undefined"?DE2:{})')();
const FRAG=new Function(rd('i18n.js')+(fs.existsSync(path.join(D,'i18n2.js'))?rd('i18n2.js'):'')+';return typeof FRAG!=="undefined"?FRAG:[]')();
let fail=0;const bad=(m)=>{fail++;console.log('FAIL',m)};
/* 1. chiavi estratte dal codice senza tedesco */
const ex=cp.spawnSync('node',[path.join(root,'tools','i18n-extract.js')],{encoding:'utf8'});
const mm=/senza tedesco:\s*(\d+)/.exec(ex.stdout||'');
if(!mm)bad('extractor non eseguito: '+(ex.stderr||'').slice(0,200));else if(+mm[1]>0)bad('chiavi senza tedesco: '+mm[1]+' (node tools/i18n-extract.js out.json)');
/* 2. valore tedesco identico alla chiave italiana (esclusi identificatori) */
const IDENT=/^[^a-zà-ú]*$|^[A-Z0-9][A-Za-z0-9₂₃ .\-–·\/+%°()²³µ:,≤≥±×]{0,24}$/;
let same=[];for(const k in DE){const v=DE[k];if(typeof v!=='string')continue;if(v===k&&!IDENT.test(k)&&/[a-zà-ú]{4,}/.test(k)&&/\s/.test(k))same.push(k)}
if(same.length)bad('valori identici alla chiave italiana ('+same.length+'): '+same.slice(0,12).map(s=>JSON.stringify(s.slice(0,60))).join(' | '));
/* 3. parole italiane proibite nei valori tedeschi */
const WEAK=new Set('di da del dei per con una uno un sul nel al alle ai si se ma ho ha hai ti mi ci lo la le'.split(' '));
const FORB=new Set('il gli della dello delle degli nella nelle sul sulla sui che sono più già anche dopo quando dove tutto tutti questo questa quello controlla chiudi premi vai prendi metti attendi aspetta devi puoi indossa ripeti riprova senza dentro fuori sopra sotto verso lotto lotti reparto bilancia valvola piano scarico carico'.split(' '));
/* tolleranze: nomi propri/identificatori in valori tedeschi */
const ALLOW=new Set(['non']);
const hits=[];
const chk=(v,src)=>{if(typeof v!=='string')return;const w=(v.replace(/<[^>]*>/g,' ').replace(/\$\{[^}]*\}/g,' ').toLowerCase().match(/[a-zàèéìòùäöü]+/g)||[]);const f=w.filter(x=>FORB.has(x)&&!ALLOW.has(x));const wk=w.filter(x=>WEAK.has(x)&&!/^(la|le|lo|ha|hat|si|se|ma|ho|mi|ti|ci|un|di|da|con|al|ai)$/.test(x)||0);if(f.length||wk.length>=2)hits.push(src+' ['+[...new Set(f)].join(',')+'] '+v.slice(0,70))};
for(const k in DE)chk(DE[k],'DE '+k.slice(0,40));
for(const [a,b] of FRAG)chk(b,'FRAG '+a.slice(0,40));
/* tabelle con coppie it/de nei moduli: voci SPR della voce parlata */
const vsrc=rd('voices.js');const sp=/\['([a-z0-9_]+)','([a-z0-9_]+)','((?:[^'\\]|\\.)*)','((?:[^'\\]|\\.)*)','((?:[^'\\]|\\.)*)'\]/g;let m,nsp=0;
while((m=sp.exec(vsrc))){nsp++;chk(m[3],'SPR gsw '+m[1]);chk(m[5],'SPR de '+m[1])}
const ctxT=new Set();sp.lastIndex=0;while((m=sp.exec(vsrc)))ctxT.add(m[2]);
const used=new Set();for(const f of fs.readdirSync(D).filter(x=>/\.js$/.test(x))){let r=/\bspr\('([a-z_]+)'/g,q;const t0=rd(f);while((q=r.exec(t0)))used.add(q[1])}
for(const c of used)if(!ctxT.has(c))bad('contesto vocale senza righe SPR: '+c);
if(!/de\[-_\]CH/i.test(vsrc))bad('sprVoice non cerca de-CH');
if(/it[-_]IT|\/\^it/i.test(vsrc))bad('sprVoice può scegliere una voce italiana');
if(!nsp)bad('voices.js: nessuna riga SPR riconosciuta');
if(hits.length)bad('italiano residuo nei valori tedeschi ('+hits.length+'):\n  '+hits.slice(0,30).join('\n  '));
/* 4. voci: il parlato non deve mai scegliere una voce italiana con LANG de */
const corp=rd('corp.js');
if(/\bit-IT\b|lang\s*=\s*['"]it['"]/.test(vsrc))bad('voices.js contiene una lingua it');
const spk=/function cpSpeak[\s\S]{0,1500}/.exec(corp);
if(spk&&/it-IT|'it'/.test(spk[0])&&!/de-CH|de-DE|'de'/.test(spk[0]))bad('cpSpeak senza ramo tedesco');
/* 5. messaggi di registro di una partita completa (run.js): dopo trMsg non deve restare italiano */
{const dump=path.join(require('os').tmpdir(),'bio-i18n-log-'+process.pid+'.json');
 const r=cp.spawnSync('node',['-r',path.join(__dirname,'i18n-logdump.js'),path.join(__dirname,'run.js')],{env:Object.assign({},process.env,{I18N_DUMP:dump}),encoding:'utf8'});
 let msgs=[];try{msgs=JSON.parse(fs.readFileSync(dump,'utf8'));fs.unlinkSync(dump)}catch(e){}
 if(r.status!==0||!msgs.length)bad('run.js non eseguito o registro vuoto (exit '+r.status+')');
 const trMsg=m=>{if(DE[m])return DE[m];let x=m;for(const [a,b] of FRAG)if(x.includes(a))x=x.split(a).join(b);return x};
 const ITL=/\b(il|la|le|gli|della|dello|nel|nella|sul|che|non|sono|più|già|anche|dopo|quando|del|dei|per|con|è|ancora|prima|senza|verso|oltre|sotto|sopra|aperta|aperto|chiusa|chiuso|avviato|fermato|superata|completata|lotto|valvola|pressione|livello|agitatore|caricare|inertizzare|bassa|alta|troppo|porta|scarico|carico|campione|prelevato|risultato|uscita|manuale|sfiato|posizione|azoto|filtrato)\b/i;
 const left=msgs.map(trMsg).filter(x=>ITL.test(x));
 if(left.length)bad('registro con italiano residuo ('+left.length+'/'+msgs.length+'): '+left.slice(0,6).join(' | '));}
console.log(fail?'i18n: FALLITO ('+fail+')':'i18n: OK ('+Object.keys(DE).length+' voci DE, '+FRAG.length+' frammenti, '+nsp+' righe SPR)');
process.exit(fail?1:0);

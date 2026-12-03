/* Regressione delle correzioni della revisione scientifica (processo, GMP, automazione).
   node sim/test/regression-science.js */
const fs=require('fs'),path=require('path'),os=require('os'),D=path.join(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const stub=`const $=()=>({classList:{contains:()=>true}});let selEq='HY1',MODE='guided';const HINT={};function audit(u,a,r,d){F.audit.push({t:SIM.t,user:u,act:a,ref:r,det:d||''})}function contDescr(){return ''}`;
const code=rd('i18n.js')+rd('i18n2.js')+rd('engine.js')+rd('steps.js')+rd('dcs.js')+stub+rd('guide.js')+rd('field.js')+rd('events.js')+rd('inspector.js')+rd('manual.js')+
 ';module.exports={E,ACT,ST,SIM,F,W,CHD,LOG,AP,ALM,MAN,WHY,CONC,advance,sigAuth,esignAudit,hsh,DE,QSPEC,quality,tot,feeds}';
const tmp=path.join(os.tmpdir(),'pharmasim-science-'+process.pid+'.js');fs.writeFileSync(tmp,code);const S=require(tmp);fs.unlinkSync(tmp);
let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL',m)}else console.log('ok  ',m)};
const {F,E,ACT,AP,LOG,SIM}=S;

/* --- 1. solubilità: il testo del passo E2 dice 250 g/kg, estrapolato --- */
{const w=S.WHY.E2;ok(/250 g/.test(w[0])&&/250 g/.test(w[1])&&!/45 g/.test(w[0]+w[1]),'E2: la solubilità a 95 °C è circa 250 g/kg (non 45)');ok(/estrapolat/.test(w[0])&&/extrapoliert/.test(w[1]),'E2: dichiarato valore estrapolato del modello')}

/* --- 2. firma elettronica: il codice serve a ogni firma, seconda persona con credenziali proprie --- */
{ok(S.sigAuth('OP1','',  'A1')==='Codice di almeno 4 caratteri.','firma senza codice rifiutata');
 ok(S.sigAuth('OP1','1234','A1')===null,'primo accesso: la sigla si registra con un codice valido (nessun codice precedente)');F.pw.OP1=S.hsh('OP1'+'1234');
 const n0=F.audit.length,pf=F.stats.pwFail;ok(S.sigAuth('OP1','9999','A2')==='Codice errato.'&&F.stats.pwFail===pf+1&&F.audit.length===n0+1&&/rifiutata/.test(F.audit[F.audit.length-1].act),'codice errato: rifiutato e registrato nell’audit trail');
 ok(S.sigAuth('OP1','1234','A2')===null,'codice giusto: la firma successiva passa solo con il codice');ok(S.sigAuth('','1234','A2')==='Inserire la sigla.','sigla mancante rifiutata');
 S.esignAudit('OP2','Verificato','B3','',true);const a=F.audit[F.audit.length-1];ok(a.user==='OP2'&&/Verificato/.test(a.act)&&/firma con credenziali proprie/.test(a.det),'verifica: voce di audit esplicita “OP2 · firma con credenziali proprie”');
 S.esignAudit('OP1','Eseguito','B3','',false);ok(!/credenziali proprie/.test(F.audit[F.audit.length-1].det),'firma dell’operatore: nessuna dicitura del collega');
 const ui=rd('ui.js');ok(/FLD\.on\?'':`<button class="lnk" id="chver">/.test(ui),'in modalità campo il link “cambia” del verificatore è nascosto');
 ok(!/if\(u0&&!o\.extra\)/.test(ui)&&/sigAuth\(u,p,o\.ref\)/.test(ui),'ogni firma dell’operatore passa dalla verifica del codice (nessuna scorciatoia a un clic)');
 ok(S.MAN[0].b.some(b=>/identità/.test(b[1])&&/semplificat/.test(b[1])),'manuale: iscrizione degli account semplificata')}

/* --- 3. LOTO: ordine di 29 CFR 1910.147(d) --- */
{const src=rd('safety.js'),m=src.match(/const LOTOS=\[\[[\s\S]*?\]\];\nconst LOTOX=\{[^\n]*\};/);ok(!!m,'LOTOS trovato');
 const {LOTOS,LOTOX}=new Function('_','t',m[0]+';return {LOTOS,LOTOX}')(x=>x,x=>x);const T=LOTOS.map(x=>x[0]);const at=re=>T.findIndex(x=>re.test(x));
 const o=[/arresto/,/Seziona/,/proprio lucchetto/,/energia residua/,/Prova di avviamento/,/atmosfera/,/permesso/].map(at);
 ok(o.every((v,i)=>v===i),'LOTO: arresto, sezionamento, lucchetti personali, energia residua, prova di avviamento, gas, permesso (ordine '+o.join(',')+')');
 ok(/0 bar/.test(T[3])&&/sfiata/.test(T[3]),'LOTO: passo distinto per scaricare l’energia residua e verificare 0 bar');ok(/Ogni persona/.test(T[2])&&/cassetta di gruppo/.test(T[2]),'LOTO: ogni persona applica il proprio lucchetto (cassetta di gruppo)');
 ok(/19,5–23,5/.test(T[5])&&/10 %/.test(T[5])&&/gas tossico/.test(T[5]),'LOTO: test atmosfera O₂ 19,5–23,5 %, infiammabili < 10 % LFL, gas tossico');
 ok(/H₂/.test(LOTOX.HY1)&&/flangia cieca/.test(LOTOX.HY1),'LOTO: per HY1 H₂ e linee di processo, doppio blocco e sfiato o flangia cieca');
 ok(/i===5&&done===5&&!FLD\.ppe\.gasdet/.test(src),'LOTO: il rilevatore portatile resta richiesto prima della misura');
 ok(['H₂ e linee di processo: doppio blocco e sfiato o flangia cieca',...T].every(x=>S.DE[x]),'LOTO: tutti i passi hanno la traduzione tedesca')}

console.log(bad?'\nFALLITI: '+bad:'\nTUTTO OK');process.exit(bad?1:0);

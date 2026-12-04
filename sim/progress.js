/* ================= TRAININGSFORTSCHRITT: ROLLEN, VORAUSSETZUNGEN, FREISCHALTUNG =================
   Reines Modell ohne DOM (in Node testbar). Alle Daten sind SIMULIERT: lokale Prototyp-Datensätze im Browser,
   keine echte Authentifizierung, keine Anbindung an ein LMS und KEINE betriebliche Qualifikation.
   Die Voraussetzungen und Abhängigkeiten sind ein Lehrplan-Beispiel, vom Administrator konfigurierbar. */
const PG_KEY='bio-progress-v1',PG_VERSION=1;
const PG_STATES=['Gesperrt','Voraussetzungen ausstehend','Freigeschaltet','In Bearbeitung','Praxistraining abgeschlossen','Prüfung ausstehend','Nicht bestanden','Bestanden','Auffrischung erforderlich'];
/* allgemeine Grundausbildung (extern absolviert, vom Trainer bestätigt) */
const PG_PRE=[{id:'gmp',n:'GMP-Grundausbildung'},{id:'safety',n:'Arbeitssicherheit'},{id:'ppe',n:'Persönliche Schutzausrüstung'},{id:'hyg',n:'Hygiene'},{id:'doc',n:'Dokumentation'},{id:'dev',n:'Verhalten bei Abweichungen'},{id:'orient',n:'Anlagenorientierung'}];
/* Praxismodule = die in BIO dargestellten Anlagen und Abläufe. `mission` verweist auf das bestehende Szenario,
   `eq` ist die anlagenspezifische Unterweisung, `after` die Module, die vorher bestanden sein müssen. */
const PG_MODS=[
 {id:'m1',mission:'m1',n:'Rundgang, Line Clearance und Einwaage',eq:'Wägekabine WB1 und Spind/PSA',equip:['WB1','Garderobe'],pre:['gmp','safety','ppe','hyg','doc','orient'],after:[],req:true,goal:'PSA anlegen, Dokumente und Anlagenstatus prüfen, Rohstoffe identifizieren, wiegen und etikettieren.'},
 {id:'m2',mission:'m2',n:'Hydrierung (HY1, Filter F0)',eq:'Hydrierreaktor HY1 mit Wasserstoff',equip:['HY1','F0'],pre:['safety','dev'],after:['m1'],req:true,goal:'Inertisieren, Dichtheitsprüfung, Wasserstoff sicher zuführen, Katalysator filtern.'},
 {id:'m3',mission:'m3',n:'Acetylierung und Zentrifuge (R1, Z1)',eq:'Reaktor R1 und Zentrifuge Z1',equip:['R1','D1','Z1'],pre:['safety','dev'],after:['m2'],req:true,goal:'Essigsäureanhydrid temperaturgeführt dosieren, kristallisieren, Rohprodukt abtrennen.'},
 {id:'m4',mission:'m4',n:'Rekristallisation (R2, F1, R3)',eq:'Reaktoren R2/R3 und Heissfiltration F1',equip:['R2','F1','R3'],pre:['safety','dev'],after:['m3'],req:true,goal:'Lösen, Aktivkohle, Heissfiltration, Kühlungskristallisation mit Impfung.'},
 {id:'m5',mission:'m5',n:'Isolierung, Trocknung und Abschluss (N1, T1, S1)',eq:'Nutsche N1, Trockner T1, Sieb S1',equip:['N1','T1','S1'],pre:['safety','dev','doc'],after:['m4'],req:true,goal:'Filtrieren und waschen, Vakuumtrocknung, Sieben, Fässer, QC-Probe, Chargenabschluss.'}];
const PG_ROLES={operator:'Operator',instructor:'Trainer',admin:'Administrator'};
/* simulierte Benutzer: Anzeige-Namen, keine Personen */
const PG_SEED=[{id:'OP1',role:'operator',name:'Neuer Operator (alles gesperrt)'},{id:'DEMO',role:'operator',name:'Demo-Operator (Voraussetzungen vorab bestätigt)'},{id:'TR1',role:'instructor',name:'Trainer'},{id:'AD1',role:'admin',name:'Administrator'}];
const pgNow=()=>Date.now();
const pgHash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h.toString(36)};
const pgRecNew=()=>({pre:{},eq:{},mod:{},sum:''});
function pgSeal(S){for(const id in S.rec)S.rec[id].sum=pgHash(JSON.stringify([S.rec[id].pre,S.rec[id].eq,S.rec[id].mod]))}
function pgFresh(){const S={v:PG_VERSION,users:{},rec:{},cfg:{mods:JSON.parse(JSON.stringify(PG_MODS)),refreshDays:365},audit:[],runs:{}};
 for(const u of PG_SEED){S.users[u.id]={id:u.id,role:u.role,name:u.name,assigned:null};if(u.role==='operator')S.rec[u.id]=pgRecNew()}
 /* Demo-Operator: nur für die Präsentation, ausdrücklich als simuliert gekennzeichnet */
 const d=S.rec.DEMO;for(const p of PG_PRE)d.pre[p.id]={by:'TR1',at:pgNow(),demo:true};for(const m of PG_MODS)d.eq[m.id]={by:'TR1',at:pgNow(),demo:true};pgSeal(S);return S}
/* Datensätze, die ausserhalb des Programms verändert wurden, werden erkannt (Schutz gegen Versehen, keine Sicherheit) */
function pgTampered(S,id){const r=S.rec[id];return !!r&&r.sum!==pgHash(JSON.stringify([r.pre,r.eq,r.mod]))}
function pgLoad(store){let S=null;try{S=JSON.parse(store.getItem(PG_KEY)||'null')}catch(e){}if(!S||S.v!==PG_VERSION||!S.users||!S.rec||!S.cfg)S=pgFresh();return S}
function pgSave(store,S){try{store.setItem(PG_KEY,JSON.stringify(S));return true}catch(e){return false}}
function pgLog(S,actor,act,target,det){S.audit.push({t:pgNow(),by:actor,act,target,det:det||''});if(S.audit.length>400)S.audit.splice(0,S.audit.length-400)}
const pgMod=(S,id)=>S.cfg.mods.find(m=>m.id===id)||null;
const pgUser=(S,id)=>S.users[id]||null;
const pgIsStaff=u=>!!u&&(u.role==='instructor'||u.role==='admin');
const pgRec=(S,id)=>S.rec[id]||(S.rec[id]=pgRecNew());
/* Zustand eines Moduls für einen Operator – deterministisch aus den Datensätzen */
const PG_DEMO_NOTE='Demo-Profil: Module frei zum Vorführen',pgIsDemo=(S,uid)=>uid==='DEMO';
function pgState(S,uid,mid){const u=pgUser(S,uid),m=pgMod(S,mid);if(!u||!m)return {state:'Gesperrt',why:['Unbekanntes Modul'],next:null};
 if(pgIsStaff(u))return {state:'Freigeschaltet',why:[],next:null,staff:true};
 const r=pgRec(S,uid);if(pgTampered(S,uid))return {state:'Gesperrt',why:['Datensatz inkonsistent: bitte Trainer kontaktieren'],next:'Trainer kontaktieren'};
 const mm=r.mod[mid]||{},why=[];
 if(mm.passedAt){const days=(pgNow()-mm.passedAt)/864e5;if(days>S.cfg.refreshDays)return {state:'Auffrischung erforderlich',why:['Letzte bestandene Prüfung älter als '+S.cfg.refreshDays+' Tage (simuliert)'],next:'Selbstständige Übung wiederholen, dann Prüfung',allowPractice:true};return {state:'Bestanden',why:[],next:null,allowPractice:true}}
 const pend=m.after.filter(a=>!(r.mod[a]&&r.mod[a].passedAt));if(pend.length&&!pgIsDemo(S,uid))return {state:'Gesperrt',why:pend.map(a=>'Zuerst bestehen: '+(pgMod(S,a)?pgMod(S,a).n:a)),next:'Modul «'+pgMod(S,pend[0]).n+'» abschliessen',need:'module'};
 /* Demo-Profil (Integration/Owner 2026-12-04): Übungen jedes Moduls frei zum Vorführen; die Prüfung behält ihre Voraussetzungen */
 const dm=pend.length?{demo:PG_DEMO_NOTE,demoPend:pend}:{};
 for(const p of m.pre.filter(p=>!r.pre[p]))why.push('Grundausbildung nicht bestätigt: '+(PG_PRE.find(x=>x.id===p)||{n:p}).n);
 if(!r.eq[mid])why.push('Anlagenspezifische Unterweisung nicht bestätigt: '+m.eq);
 if(why.length)return {...dm,state:'Voraussetzungen ausstehend',why,next:'Bestätigung durch einen Trainer einholen (Operatoren können sich nicht selbst freigeben)',need:'instructor'};
 if(mm.examOpen)return {...dm,state:'Prüfung ausstehend',why:[],next:'Prüfung abschliessen',examReady:true};
 if(mm.lastExam&&!mm.lastExam.pass&&!mm.practiceSince)return {...dm,state:'Nicht bestanden',why:['Letzte Prüfung nicht bestanden'+(mm.lastExam.note?': '+mm.lastExam.note:'')],next:'Selbstständige Übung wiederholen, danach neue Prüfung',allowPractice:true};
 if(mm.guided&&mm.indep)return {...dm,state:'Praxistraining abgeschlossen',why:[],next:'Praktische Prüfung ablegen',examReady:true,allowPractice:true};
 if(mm.guided||mm.indep||mm.started)return {...dm,state:'In Bearbeitung',why:[],next:mm.guided?'Selbstständige Übung durchführen':'Geführte Übung abschliessen',allowPractice:true};
 return {...dm,state:'Freigeschaltet',why:[],next:'Geführte Übung starten',allowPractice:true}}
/* Prüfung erst nach Geführter UND Selbstständiger Übung; nach Nichtbestehen erneut üben */
function pgCanStart(S,uid,mid,lvl){const u=pgUser(S,uid);if(!u)return {ok:false,why:['Unbekannter Benutzer']};
 if(pgIsStaff(u))return {ok:true,preview:true,why:[]};
 if(mid==='full')return pgFacility(S,uid);
 const m=S.cfg.mods.find(x=>x.mission===mid);if(!m)return {ok:false,why:['Unbekanntes Modul']};const st=pgState(S,uid,m.id);
 if(['Gesperrt','Voraussetzungen ausstehend'].includes(st.state))return {ok:false,why:st.why,next:st.next};
 const mm=pgRec(S,uid).mod[m.id]||{};
 if(lvl===2&&st.demoPend)return {ok:false,why:st.demoPend.map(a=>'Zuerst bestehen: '+(pgMod(S,a)?pgMod(S,a).n:a)),next:'Vorheriges Modul abschliessen'};
 if(lvl===1&&!mm.guided&&!pgIsDemo(S,uid))return {ok:false,why:['Zuerst die Geführte Übung abschliessen'],next:'Geführte Übung starten'};
 if(lvl===2&&st.state!=='Bestanden'&&!(mm.guided&&mm.indep&&!(mm.lastExam&&!mm.lastExam.pass&&!mm.practiceSince)))return {ok:false,why:['Die Prüfung setzt Geführte und Selbstständige Übung voraus'+(mm.lastExam&&!mm.lastExam.pass?' (nach nicht bestandener Prüfung erneut üben)':'')],next:'Üben'};
 return {ok:true,why:[]}}
/* gesamte Anlage: alle Pflichtmodule bestanden */
function pgFacility(S,uid){const u=pgUser(S,uid);if(pgIsStaff(u))return {ok:true,preview:true,why:[]};const r=pgRec(S,uid);const miss=S.cfg.mods.filter(m=>m.req&&!(r.mod[m.id]&&r.mod[m.id].passedAt));
 return miss.length?{ok:false,why:miss.map(m=>'Zuerst die Prüfung bestehen: '+m.n),next:'Pflichtmodule abschliessen'}:{ok:true,why:[]}}
const pgAllowed=(S,actor,perm)=>{const u=pgUser(S,actor);if(!u)return false;return perm==='confirm'||perm==='assign'?pgIsStaff(u):(perm==='config'||perm==='users')?u.role==='admin':false};
/* Bestätigungen: nur Trainer/Administrator, nie für sich selbst */
function pgConfirm(S,actor,target,kind,id){if(!pgAllowed(S,actor,'confirm'))return {ok:false,err:'Keine Berechtigung'};if(actor===target)return {ok:false,err:'Selbstfreigabe nicht erlaubt'};
 const t=pgUser(S,target);if(!t||t.role!=='operator')return {ok:false,err:'Ziel ist kein Operator'};const r=pgRec(S,target);
 if(kind==='pre'){if(!PG_PRE.some(p=>p.id===id))return {ok:false,err:'Unbekannte Voraussetzung'};if(r.pre[id])return {ok:true,dup:true};r.pre[id]={by:actor,at:pgNow()}}
 else if(kind==='eq'){if(!pgMod(S,id))return {ok:false,err:'Unbekanntes Modul'};if(r.eq[id])return {ok:true,dup:true};r.eq[id]={by:actor,at:pgNow()}}
 else return {ok:false,err:'Unbekannte Art'};pgLog(S,actor,'Bestätigung '+kind,target,id);pgSeal(S);return {ok:true}}
function pgRevoke(S,actor,target,kind,id){if(!pgAllowed(S,actor,'confirm')||actor===target)return {ok:false,err:'Keine Berechtigung'};const r=pgRec(S,target);if(kind==='pre')delete r.pre[id];else delete r.eq[id];pgLog(S,actor,'Bestätigung zurückgenommen '+kind,target,id);pgSeal(S);return {ok:true}}
/* Ergebnisse: ausschliesslich vom Spielsystem, nur für Operatoren und nur bei bewerteten Läufen */
function pgRecord(S,uid,mid,lvl,runId,res){const u=pgUser(S,uid);if(!u||u.role!=='operator')return {ok:false,err:'Nur Operator-Läufe werden erfasst (Trainer-Vorschau erzeugt keine Ergebnisse)'};
 const m=S.cfg.mods.find(x=>x.mission===mid);if(!m)return {ok:false,err:'Kein Modul'};if(!pgCanStart(S,uid,mid,lvl).ok)return {ok:false,err:'Modul nicht freigeschaltet'};
 if(S.runs[runId])return {ok:true,dup:true};S.runs[runId]=1;const keys=Object.keys(S.runs);if(keys.length>300)delete S.runs[keys[0]];
 const r=pgRec(S,uid),mm=r.mod[m.id]||(r.mod[m.id]={});mm.started=true;
 if(lvl===0){if(res.complete)mm.guided=true}
 else if(lvl===1){if(res.complete){mm.indep=true;mm.practiceSince=true}}
 else{mm.examOpen=false;mm.lastExam={at:pgNow(),pass:!!res.pass,note:res.note||'',run:runId};(mm.exams=mm.exams||[]).push({at:pgNow(),pass:!!res.pass,run:runId});if(res.pass)mm.passedAt=pgNow();mm.practiceSince=false}
 pgLog(S,'system','Ergebnis L'+lvl+(lvl===2?(res.pass?' bestanden':' nicht bestanden'):res.complete?' abgeschlossen':' abgebrochen'),uid,m.id);pgSeal(S);return {ok:true}}
function pgExamOpen(S,uid,mid){const m=S.cfg.mods.find(x=>x.mission===mid);if(!m)return;const mm=pgRec(S,uid).mod[m.id]||(pgRec(S,uid).mod[m.id]={});mm.examOpen=true;pgSeal(S)}
function pgSetCfg(S,actor,mid,patch){if(!pgAllowed(S,actor,'config'))return {ok:false,err:'Nur Administratoren'};const m=pgMod(S,mid);if(!m)return {ok:false,err:'Unbekanntes Modul'};
 if(patch.req!=null)m.req=!!patch.req;
 if(Array.isArray(patch.after)){if(!patch.after.every(a=>a!==mid&&pgMod(S,a)))return {ok:false,err:'Ungültige Abhängigkeit'};
  const seen=new Set(),dfs=x=>{if(x===mid)return true;if(seen.has(x))return false;seen.add(x);return (pgMod(S,x)?pgMod(S,x).after:[]).some(dfs)};if(patch.after.some(dfs))return {ok:false,err:'Zyklische Abhängigkeit'};m.after=patch.after}
 pgLog(S,actor,'Lehrplan geändert','-',mid+' '+JSON.stringify(patch));return {ok:true}}
function pgAssign(S,actor,target,ids){if(!pgAllowed(S,actor,'assign'))return {ok:false,err:'Keine Berechtigung'};const t=pgUser(S,target);if(!t||t.role!=='operator')return {ok:false,err:'Ziel ist kein Operator'};t.assigned=ids&&ids.length?ids.filter(i=>pgMod(S,i)):null;pgLog(S,actor,'Module zugewiesen',target,(t.assigned||[]).join(','));return {ok:true}}
function pgAddUser(S,actor,id,role,name){if(!pgAllowed(S,actor,'users'))return {ok:false,err:'Nur Administratoren'};id=String(id||'').trim().toUpperCase();if(!/^[A-Z0-9]{2,8}$/.test(id)||S.users[id])return {ok:false,err:'Kürzel ungültig oder vergeben'};if(!PG_ROLES[role])return {ok:false,err:'Rolle ungültig'};S.users[id]={id,role,name:name||id,assigned:null};if(role==='operator')S.rec[id]=pgRecNew();pgSeal(S);pgLog(S,actor,'Benutzer angelegt',id,role);return {ok:true}}
if(typeof module!=='undefined')module.exports={PG_PRE,PG_MODS,PG_STATES,pgFresh,pgState,pgCanStart,pgFacility,pgConfirm,pgRevoke,pgRecord,pgExamOpen,pgSetCfg,pgAssign,pgAddUser,pgLoad,pgSave,pgTampered,pgSeal,pgRec,pgNow,PG_KEY};

/* Progressionsmodell: Rollen, Voraussetzungen, Freischaltung, Prüfungen.  node sim/test/regression-progress.js */
const fs=require('fs'),path=require('path'),os=require('os');
const tmp=path.join(os.tmpdir(),'bio-progress-'+process.pid+'.js');fs.writeFileSync(tmp,fs.readFileSync(path.join(__dirname,'../progress.js'),'utf8'));const P=require(tmp);fs.unlinkSync(tmp);
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
const mem=()=>{const d={};return {getItem:k=>d[k]??null,setItem:(k,v)=>{d[k]=v}}};
let S=P.pgFresh();
ok(P.pgState(S,'OP1','m1').state==='Voraussetzungen ausstehend','frischer Operator: Modul 1 wartet auf Bestätigungen');
ok(P.pgState(S,'OP1','m2').state==='Gesperrt','frischer Operator: Modul 2 gesperrt (Modul 1 fehlt)');
ok(P.pgState(S,'OP1','m1').why.length>=7,'Sperrgrund nennt alle fehlenden Voraussetzungen');
ok(!P.pgCanStart(S,'OP1','m1',0).ok,'Start ohne Voraussetzungen nicht möglich');
ok(!P.pgConfirm(S,'OP1','OP1','pre','gmp').ok,'Operator kann sich nicht selbst freigeben');
ok(!P.pgConfirm(S,'OP1','DEMO','pre','gmp').ok,'Operator kann andere nicht freigeben');
ok(!P.pgConfirm(S,'TR1','TR1','pre','gmp').ok,'Trainer kann sich nicht selbst bestätigen');
for(const p of P.PG_PRE)P.pgConfirm(S,'TR1','OP1','pre',p.id);
ok(P.pgState(S,'OP1','m1').state==='Voraussetzungen ausstehend','Grundausbildung allein schaltet das Modul nicht frei (Anlagenunterweisung fehlt)');
ok(P.pgConfirm(S,'TR1','OP1','eq','m1').ok,'Trainer bestätigt Anlagenunterweisung');
ok(P.pgState(S,'OP1','m1').state==='Freigeschaltet','Modul 1 freigeschaltet');
ok(P.pgState(S,'OP1','m3').state==='Gesperrt','nicht verwandte Module bleiben gesperrt');
ok(P.pgConfirm(S,'TR1','OP1','eq','m1').dup,'doppelte Bestätigung wird nicht doppelt erfasst');
ok(P.pgCanStart(S,'OP1','m1',0).ok&&!P.pgCanStart(S,'OP1','m1',1).ok&&!P.pgCanStart(S,'OP1','m1',2).ok,'Reihenfolge: nur Geführt zuerst');
ok(P.pgRecord(S,'OP1','m1',0,'r1',{complete:true}).ok,'geführte Übung erfasst');
ok(P.pgRecord(S,'OP1','m1',0,'r1',{complete:true}).dup,'gleicher Lauf wird nicht doppelt erfasst');
ok(P.pgState(S,'OP1','m1').state==='In Bearbeitung','Zustand In Bearbeitung');
ok(!P.pgCanStart(S,'OP1','m1',2).ok,'Prüfung ohne selbstständige Übung gesperrt');
P.pgRecord(S,'OP1','m1',1,'r2',{complete:true});
ok(P.pgState(S,'OP1','m1').state==='Praxistraining abgeschlossen'&&P.pgCanStart(S,'OP1','m1',2).ok,'Praxistraining abgeschlossen: Prüfung möglich');
P.pgExamOpen(S,'OP1','m1');ok(P.pgState(S,'OP1','m1').state==='Prüfung ausstehend','Zustand Prüfung ausstehend');
P.pgRecord(S,'OP1','m1',2,'r3',{pass:false,note:'Sicherheitsfehler'});
ok(P.pgState(S,'OP1','m1').state==='Nicht bestanden','durchgefallen: Nicht bestanden');
ok(P.pgState(S,'OP1','m2').state==='Gesperrt','durchgefallene Prüfung schaltet Folgemodul nicht frei');
ok(!P.pgCanStart(S,'OP1','m1',2).ok,'nach Nichtbestehen: erst erneut üben');
P.pgRecord(S,'OP1','m1',1,'r4',{complete:true});ok(P.pgCanStart(S,'OP1','m1',2).ok,'nach Auffrischungsübung wieder prüfbar');
P.pgRecord(S,'OP1','m1',2,'r5',{pass:true});ok(P.pgState(S,'OP1','m1').state==='Bestanden','Prüfung bestanden');
ok(P.pgState(S,'OP1','m2').state==='Voraussetzungen ausstehend','Folgemodul: jetzt Bestätigungen offen, nicht mehr gesperrt');
ok(!P.pgFacility(S,'OP1').ok,'Gesamtanlage bleibt gesperrt solange Pflichtmodule fehlen');
/* Trainer / Administrator */
ok(P.pgCanStart(S,'TR1','full',2).ok&&P.pgCanStart(S,'AD1','m5',2).ok,'Trainer und Administrator haben direkten Zugriff');
ok(P.pgCanStart(S,'TR1','m5',2).preview,'Trainerlauf ist Vorschau');
ok(!P.pgRecord(S,'TR1','m1',2,'p1',{pass:true}).ok,'Trainer-Vorschau erzeugt keine Prüfungsergebnisse');
ok(!P.pgSetCfg(S,'TR1','m2',{req:false}).ok&&P.pgSetCfg(S,'AD1','m5',{req:false}).ok,'nur Administrator ändert den Lehrplan');
ok(!P.pgSetCfg(S,'AD1','m1',{after:['m5']}).ok,'zyklische Abhängigkeit abgelehnt');
ok(!P.pgAddUser(S,'TR1','X1','operator').ok&&P.pgAddUser(S,'AD1','X1','operator').ok,'nur Administrator legt Benutzer an');
/* Manipulation und Persistenz */
const st=mem();P.pgSave(st,S);const L=P.pgLoad(st);ok(P.pgState(L,'OP1','m1').state==='Bestanden','Fortschritt überlebt Neuladen');
L.rec.OP1.mod.m1.passedAt=1;ok(P.pgTampered(L,'OP1')&&P.pgState(L,'OP1','m1').state==='Gesperrt','Veränderter Datensatz wird erkannt und gesperrt');
/* alle Pflichtmodule bestanden schaltet die Gesamtanlage frei */
let T=P.pgFresh();for(const m of T.cfg.mods){P.pgConfirm(T,'TR1','DEMO','eq',m.id)}
for(const [i,m] of T.cfg.mods.entries()){P.pgRecord(T,'DEMO',m.mission,0,'a'+i,{complete:true});P.pgRecord(T,'DEMO',m.mission,1,'b'+i,{complete:true});ok(P.pgCanStart(T,'DEMO',m.mission,2).ok,'Demo: Prüfung '+m.id+' möglich');P.pgRecord(T,'DEMO',m.mission,2,'c'+i,{pass:true})}
ok(P.pgFacility(T,'DEMO').ok,'alle Pflichtmodule bestanden: Gesamtanlage freigeschaltet');
/* Demo-Profil: Übungen jedes Moduls frei (Vorführung), Prüfung behält ihre Voraussetzungen; echte Lernende bleiben gesperrt */
{const D=P.pgFresh();ok(P.pgCanStart(D,'DEMO','m2',0).ok&&P.pgCanStart(D,'DEMO','m4',1).ok,'Demo: Geführte und Selbstständige Übung in jedem Modul frei');
 ok(!P.pgCanStart(D,'DEMO','m2',2).ok&&!P.pgCanStart(D,'DEMO','m1',2).ok,'Demo: Prüfung weiterhin nur mit Voraussetzungen');
 ok(P.pgState(D,'DEMO','m3').demo&&!P.pgState(D,'DEMO','m1').demo,'Demo-Hinweis nur bei vorgezogenen Modulen');
 ok(!P.pgCanStart(D,'OP1','m2',0).ok,'Lernender: Folgemodul bleibt gesperrt');
 ok(!P.pgFacility(D,'DEMO').ok,'Demo: Gesamtanlage erst nach allen Prüfungen')}
console.log(bad?'\nFEHLER: '+bad:'\nTUTTO OK');process.exit(bad?1:0);

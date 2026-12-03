#!/usr/bin/env node
/* Erzeugt einen versionierten Offline-Release: node tools/release.js [Ausgabeordner]
   Enthält index.html (alle Bibliotheken, Assets und Audio eingebettet), Prüfsumme, Commit und die bekannten Einschränkungen.
   Prüft vorher, dass keine externen Skripte oder Netzwerkadressen zur Laufzeit nötig sind. */
const fs=require('fs'),path=require('path'),cp=require('child_process');
const root=path.resolve(__dirname,'..'),out=path.resolve(process.argv[2]||'/home/bio-dev/bio-release/build');
const sh=c=>cp.execSync(c,{cwd:root,encoding:'utf8'}).trim();
sh('node build.js');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
if(/<script[^>]+src=/.test(html))throw new Error('Externes Skript im Offline-Build');
const ext=[...html.matchAll(/(?:src|href)=["'](https?:[^"']+)["']/g)].map(m=>m[1]).filter(u=>!/^https?:\/\/(www\.)?(w3\.org)/.test(u));
const commit=sh('git rev-parse --short HEAD'),dirty=sh('git status --porcelain -- . ":!.claude"')?'-dirty':'';
const ver='BIO-'+new Date().toISOString().slice(0,10)+'-'+commit+dirty,dir=path.join(out,ver);fs.mkdirSync(dir,{recursive:true});
fs.copyFileSync(path.join(root,'index.html'),path.join(dir,'index.html'));
const sum=require('crypto').createHash('sha256').update(html).digest('hex');
fs.writeFileSync(path.join(dir,'SHA256.txt'),sum+'  index.html\n');
fs.writeFileSync(path.join(dir,'README.txt'),`BIO · Pharma Simulator (Trainings-Prototyp)
Version: ${ver}
Start: index.html per Doppelklick im Browser öffnen (Chrome oder Safari). Keine Installation, kein Netzwerk nötig.
Steuerung: W A S D gehen · Maus ziehen oder zwei Finger auf dem Trackpad: umsehen · E benutzen · Q zum Ziel bringen · Tab Tablet · M Anlage.
Audio: Der Ton startet nach dem ersten Klick (Browser-Vorgabe).

Einschränkungen (ehrlich):
- Lehrplan, Benutzer und Daten sind simuliert (Prototyp, lokal im Browser). Keine echte Anmeldung, keine betriebliche Qualifikation.
- Prozessdaten sind Lehrannahmen; keine Standort- oder Firmendaten. Siehe Handbuch → «Was ist belegt, was vereinfacht».
- Auf einem MacBook (Safari/Chrome, Retina, Trackpad, Schweizer Tastatur) noch NICHT physisch geprüft. Getestet: Chromium unter Linux mit Software-Rendering.
- Alex' Vorführung deckt je Modul drei Bedienpunkte ab; ein eigener Modus «Abweichungstraining» fehlt.
- KI-gestützte Fachprüfung ersetzt keine Validierung durch Fachexperten.
Prüfsumme: SHA-256 ${sum}
Commit: ${commit}${dirty}
`);
console.log(JSON.stringify({dir,size:(html.length/1048576).toFixed(1)+' MB',externalReferences:ext,sha256:sum},null,1));

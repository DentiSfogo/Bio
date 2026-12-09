#!/usr/bin/env node
/* Runs every check listed in quality-gate.json, in order. Any failing check makes the gate fail (exit code 1).
   Usage: node tools/quality-gate.js            all checks
          node tools/quality-gate.js --no-browser   only the checks that do not need Chrome
          node tools/quality-gate.js browser-p0     only the named check(s)
   Browser checks need Chrome or Chromium (CHROME_BIN or a standard path) and Node 22 or newer. */
const {spawnSync}=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),gate=JSON.parse(fs.readFileSync(path.join(root,'quality-gate.json'),'utf8'));
const args=process.argv.slice(2),noBrowser=args.includes('--no-browser'),only=args.filter(a=>!a.startsWith('--'));
const unknown=only.filter(n=>!gate.checks.some(c=>c.name===n));if(unknown.length){console.error('Unknown check: '+unknown.join(', '));process.exit(2)}
const rows=[];let bad=0;
for(const c of gate.checks){if(only.length&&!only.includes(c.name))continue;if(noBrowser&&c.browser){rows.push([c.name,'SKIPPED (browser)','']);continue}
 const t0=Date.now(),r=spawnSync(c.command[0],c.command.slice(1),{cwd:root,encoding:'utf8',maxBuffer:256*1024*1024,timeout:(c.timeoutMinutes||10)*60000});
 const ok=r.status===0,out=((r.stdout||'')+(r.stderr||'')).trim().split('\n'),last=out.filter(l=>l.trim()).pop()||'';
 if(!ok){bad++;console.log('---- '+c.name+' failed (exit '+r.status+(r.signal?', '+r.signal:'')+') ----');console.log(out.filter(l=>!/^PASS /.test(l)).map(l=>l.slice(0,400)).slice(-40).join('\n'))}
 rows.push([c.name,ok?'PASS':'FAIL',last.slice(0,110)+' · '+((Date.now()-t0)/1000).toFixed(0)+' s'])}
console.log('\nQuality gate');for(const r of rows)console.log(' '+r[1].padEnd(18)+r[0].padEnd(20)+r[2]);
console.log(bad?'\nGATE FAILED: '+bad+' check(s) failed':'\nGATE PASSED');
/* Live preview (owner authorisation 2026-12-09, port 8088; owner: "keep automatic updates enabled"): a FULL gate that passed,
   including the build, refreshes it automatically. BIO_PREVIEW=off skips it.
   publish.js does nothing where the preview is not installed (CI) and its refusal never changes the gate result. */
if(!bad&&!only.length&&rows.some(r=>r[0]==='build'&&r[1]==='PASS')&&process.env.BIO_PREVIEW!=='off'&&fs.existsSync(path.join(root,'tools','preview','publish.js'))){
 const p=spawnSync(process.execPath,[path.join(root,'tools','preview','publish.js')],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});console.log(((p.stdout||'')+(p.stderr||'')).trim())}
process.exit(bad?1:0);

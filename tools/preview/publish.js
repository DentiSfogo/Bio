#!/usr/bin/env node
/* Publishes the current offline build (index.html) to the live preview (tools/preview/serve.js, port 8088).
   Called automatically by tools/quality-gate.js after a FULL gate passed (all non-browser checks incl. build).
   Copies only the build artifact (never the repository), refuses if the sanitizer finds private paths, user names, keys,
   tokens, e-mail or tailnet addresses, or if an inline script does not parse. Atomic switch via the `current` symlink;
   the last 5 releases stay for rollback:  node tools/preview/publish.js --rollback   (back to the previous release)
   Writes nothing when the preview directory does not exist (e.g. CI). */
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto'),vm=require('node:vm'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..','..'),BASE=process.env.BIO_PREVIEW_DIR||'/home/bio-dev/bio-preview',REL=path.join(BASE,'releases'),CUR=path.join(BASE,'current');
if(!fs.existsSync(BASE)){console.log('preview: not installed on this machine, nothing published');process.exit(0)}
fs.mkdirSync(REL,{recursive:true});
const swap=target=>{const tmp=CUR+'.tmp';try{fs.unlinkSync(tmp)}catch(e){}fs.symlinkSync(target,tmp);fs.renameSync(tmp,CUR)};
const releases=()=>fs.readdirSync(REL).filter(d=>fs.existsSync(path.join(REL,d,'build.json'))).sort();
if(process.argv.includes('--rollback')){const all=releases(),now=fs.existsSync(CUR)?path.basename(fs.realpathSync(CUR)):null,i=all.indexOf(now);
 if(i<1){console.error('preview: no older release to roll back to');process.exit(1)}swap(path.join(REL,all[i-1]));console.log('preview: rolled back to '+all[i-1]);process.exit(0)}
const html=fs.readFileSync(path.join(root,'index.html')),text=html.toString('utf8');
/* sanitizer: embedded base64 assets are skipped (random bytes), everything else is scanned */
const scan=text.replace(/data:[a-z0-9.+\/-]+;base64,[A-Za-z0-9+\/=]+/gi,'data:-');
const BAD=[[/\/home\/[a-z]/i,'home directory path'],[/\bbio-dev\b/,'machine user name'],[/\bgh[pousr]_[A-Za-z0-9]{30,}/,'GitHub token'],[/github_pat_[A-Za-z0-9_]{20,}/,'GitHub token'],
 [/\bAKIA[0-9A-Z]{16}\b/,'AWS key'],[/-----BEGIN [A-Z ]*PRIVATE KEY-----/,'private key'],[/\bsk-[A-Za-z0-9_-]{24,}/,'API key'],[/xi-api-key|api[_-]?key\s*[:=]\s*["'][A-Za-z0-9]{16,}/i,'API key'],
 [/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z0-9.-]*[a-z]{2,}/,'e-mail address'],[/\b100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d+\.\d+\b|tailscale|\.ts\.net\b/i,'tailnet address']];
const hits=BAD.filter(([re])=>re.test(scan)).map(([,n])=>n);
if(hits.length){console.error('preview: REFUSED, sanitizer found: '+hits.join(', '));process.exit(1)}
/* every inline script must parse (a half-written module never goes public) */
let n=0;for(const m of text.matchAll(/<script>([\s\S]*?)<\/script>/g)){try{new vm.Script(m[1]);n++}catch(e){console.error('preview: REFUSED, inline script '+n+' does not parse: '+e.message);process.exit(1)}}
const git=a=>{try{return cp.execFileSync('git',a,{cwd:root,encoding:'utf8'}).trim()}catch(e){return ''}};
const meta=(text.match(/<meta name="bio-build" content="([^"]*)"/)||[])[1]||'',commit=git(['rev-parse','--short=12','HEAD']),dirty=git(['status','--porcelain','--untracked-files=no']).length>0;
const sha256=crypto.createHash('sha256').update(html).digest('hex'),at=new Date().toISOString(),id=at.replace(/[-:]/g,'').replace(/\..*/,'')+'-'+commit.slice(0,7)+(dirty?'-wip':'');
const dir=path.join(REL,id);fs.mkdirSync(dir);
fs.writeFileSync(path.join(dir,'index.html'),html);
fs.writeFileSync(path.join(dir,'index.html.gz'),zlib.gzipSync(html,{level:9}));
fs.writeFileSync(path.join(dir,'index.html.br'),zlib.brotliCompressSync(html,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:9,[zlib.constants.BROTLI_PARAM_SIZE_HINT]:html.length}}));
/* the voice recordings the build fetches on first use (assets/voice/el/<code>.mp3, the approved cast recordings): only files the build
   references, only plain names, only from that one folder. Anything else stays embedded or is not published. */
const VO=path.join(root,'assets','voice','el'),voDir=path.join(dir,'assets','voice','el');let vo=0,voBytes=0;
for(const name of new Set([...text.matchAll(/assets\/voice\/el\/([A-Za-z0-9_-]{1,40}\.mp3)/g)].map(m=>m[1]))){
 const src=path.join(VO,name);if(!fs.existsSync(src))continue;
 const b=fs.readFileSync(src);if(b.length<4||!(b[0]===0x49&&b[1]===0x44&&b[2]===0x33||b[0]===0xff&&(b[1]&0xe0)===0xe0))continue;
 fs.mkdirSync(voDir,{recursive:true});fs.writeFileSync(path.join(voDir,name),b);vo++;voBytes+=b.length}
const info={release:id,build:meta,commit,workingTreeChanges:dirty,branch:git(['rev-parse','--abbrev-ref','HEAD']),publishedAt:at,qualification:'tools/quality-gate.js full non-browser gate PASSED',bytes:html.length,sha256,
 note:'Training-simulator prototype with synthetic content. Simulated people and signatures are labelled as simulated.'};
fs.writeFileSync(path.join(dir,'build.json'),JSON.stringify(info,null,1)+'\n');
swap(dir);
for(const old of releases().slice(0,-5))if(old!==id)fs.rmSync(path.join(REL,old),{recursive:true,force:true});
console.log(`preview: published ${id} (${(html.length/1048576).toFixed(1)} MB, ${n} inline scripts parsed, sanitizer clean, ${vo} voice files ${(voBytes/1048576).toFixed(1)} MB)`);

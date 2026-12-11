#!/usr/bin/env node
/* Publishes an offline build (index.html) to one of two previews (tools/preview/serve.js). Owner 2026-12-09: never automatic.
   CANDIDATE  /home/bio-dev/bio-preview-candidate, served on 127.0.0.1:8089 only (owner reaches it through an SSH tunnel, no public port):
     --candidate --qualified=<QA sign-off>  a clean build of a commit (reproducible) whose QA sign-off file names the build
                                            ("build: <bio-build meta>") and says "functional: PASS", "reproducible: PASS", "performance: PASS".
     --candidate --review="<date + owner words>"  owner 2026-12-10: private visual review of a frozen, clean build while its QA runs;
                                            served copy gets an UNQUALIFIED - QA IN PROGRESS banner, build.json review:true, never promotable.
   STABLE incremental (owner 2026-12-10, explicit authorisation): --wip="<date + owner words>"  a clean build of a commit that passed the gate goes
                                            to the public preview as a development demo, with a WORK IN PROGRESS banner (build SHA + update time).
   Every publish is smoke-tested over HTTP after the atomic swap (build.json, page, one voice, one character and one model file per folder); on failure the
   previous release is switched back automatically and the new one removed.
   STABLE     /home/bio-dev/bio-preview, public on :8088, stays untouched until the owner approves the artistic quality:
     --promote=<candidate release id> --owner-approved="<date + owner words>"   copies that candidate release unchanged to stable;
     --restore                     a clean build of the checked-out commit put back as the last working preview (also with --candidate).
   --rollback [--candidate]        back to the previous release.
   CHANNEL    --channel=r187|int --wip=  (int = integration build of the teams' verified branches, served under /int/)
              --channel=r187 --wip="<date + owner words>" (owner 2026-12-11): a comparison build (Three.js r187, branch bio/three-modern) served by the
              stable server under /r187/ from <stable>/channels/r187; the stable release at / is not touched. Banner says it is a comparison build.
   Copies only the build artifact (never the repository), refuses if the sanitizer finds private paths, user names, keys,
   tokens, e-mail or tailnet addresses, or if an inline script does not parse. Atomic switch via the `current` symlink; 8 releases kept.
   Writes nothing when the preview directory does not exist (e.g. CI). */
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto'),vm=require('node:vm'),cp=require('node:child_process'),http=require('node:http');
const root=process.env.BIO_BUILD_ROOT?path.resolve(process.env.BIO_BUILD_ROOT):path.resolve(__dirname,'..','..'),CAND=process.argv.includes('--candidate'),STABLE_DIR=process.env.BIO_PREVIEW_DIR||'/home/bio-dev/bio-preview',CAND_DIR=process.env.BIO_CANDIDATE_DIR||'/home/bio-dev/bio-preview-candidate',
 CHAN=(()=>{const a=process.argv.find(x=>x.startsWith('--channel='));return a?a.slice(10):null})(),CHANNELS=['r187','int'];
if(CHAN!==null&&(CAND||!CHANNELS.includes(CHAN))){console.error('preview: REFUSED, --channel must be one of '+CHANNELS.join(', ')+' and goes to the stable server (no --candidate)');process.exit(1)}
const BASE=CHAN?path.join(STABLE_DIR,'channels',CHAN):CAND?CAND_DIR:STABLE_DIR,REL=path.join(BASE,'releases'),CUR=path.join(BASE,'current'),PFX=CHAN?'/'+CHAN:'';
if(!fs.existsSync(CHAN?STABLE_DIR:BASE)){console.log('preview: not installed on this machine, nothing published');process.exit(0)}
fs.mkdirSync(REL,{recursive:true});
const swap=target=>{const tmp=CUR+'.tmp';try{fs.unlinkSync(tmp)}catch(e){}fs.symlinkSync(target,tmp);fs.renameSync(tmp,CUR)};
const releases=()=>fs.readdirSync(REL).filter(d=>fs.existsSync(path.join(REL,d,'build.json'))).sort();
if(process.argv.includes('--rollback')){const all=releases(),now=fs.existsSync(CUR)?path.basename(fs.realpathSync(CUR)):null,i=all.indexOf(now);
 if(i<1){console.error('preview: no older release to roll back to');process.exit(1)}swap(path.join(REL,all[i-1]));console.log('preview: rolled back to '+all[i-1]);process.exit(0)}
const argv=k=>{const a=process.argv.find(x=>x===k||x.startsWith(k+'='));return a?(a.includes('=')?a.slice(a.indexOf('=')+1):true):null};
const promote=argv('--promote');
if(promote){if(CAND||CHAN){console.error('preview: --promote goes from candidate to stable; drop --candidate');process.exit(1)}
 const ok=argv('--owner-approved');if(typeof ok!=='string'||ok.trim().length<8){console.error('preview: REFUSED, --promote needs --owner-approved="<date + the owner\'s approval words>"');process.exit(1)}
 const src=path.join(CAND_DIR,'releases',String(promote));if(!/^[0-9TZ-]+[a-z0-9-]*$/i.test(String(promote))||!fs.existsSync(path.join(src,'build.json'))){console.error('preview: no candidate release '+promote);process.exit(1)}
 const sinfo=JSON.parse(fs.readFileSync(path.join(src,'build.json'),'utf8'));if(sinfo.review||/^UNQUALIFIED/.test(sinfo.qualification||'')){console.error('preview: REFUSED, '+promote+' is a private owner review build (UNQUALIFIED), never promotable: publish the qualified build with --candidate --qualified first');process.exit(1)}
 const id=new Date().toISOString().replace(/[-:]/g,'').replace(/\..*/,'')+'-promoted-'+promote,dir=path.join(REL,id);fs.cpSync(src,dir,{recursive:true});
 const info=JSON.parse(fs.readFileSync(path.join(dir,'build.json'),'utf8'));info.release=id;info.promotedFrom=String(promote);info.ownerApproval=ok.trim();info.promotedAt=new Date().toISOString();
 fs.writeFileSync(path.join(dir,'build.json'),JSON.stringify(info,null,1)+'\n');swap(dir);
 for(const old of releases().slice(0,-8))if(old!==id)fs.rmSync(path.join(REL,old),{recursive:true,force:true});
 console.log('preview: stable now '+id+' (owner-approved candidate '+promote+')');process.exit(0)}
let html=fs.readFileSync(path.join(root,'index.html'));const text=html.toString('utf8'),buildSha256=crypto.createHash('sha256').update(html).digest('hex');
/* sanitizer: embedded base64 assets are skipped (random bytes), everything else is scanned */
/* public author credits inside reused third-party code (three.js FXAAShader: NVIDIA FXAA 3.11 port) are not personal data */
const CREDIT_MAIL=['biro@archilogic.com','gameworks@nvidia.com'];
let scan=text.replace(/data:[a-z0-9.+\/-]+;base64,[A-Za-z0-9+\/=]+/gi,'data:-');for(const m of CREDIT_MAIL)scan=scan.split(m).join('credit');
const BAD=[[/\/home\/[a-z][a-z0-9_.-]*\//,'home directory path'],[/\bbio-dev\b/,'machine user name'],[/\bgh[pousr]_[A-Za-z0-9]{30,}/,'GitHub token'],[/github_pat_[A-Za-z0-9_]{20,}/,'GitHub token'],
 [/\bAKIA[0-9A-Z]{16}\b/,'AWS key'],[/-----BEGIN [A-Z ]*PRIVATE KEY-----/,'private key'],[/\bsk-[A-Za-z0-9_-]{24,}/,'API key'],[/xi-api-key|api[_-]?key\s*[:=]\s*["'][A-Za-z0-9]{16,}/i,'API key'],
 [/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z0-9.-]*[a-z]{2,}/,'e-mail address'],[/\b100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d+\.\d+\b|tailscale|\.ts\.net\b/i,'tailnet address']];
const hits=BAD.filter(([re])=>re.test(scan)).map(([,n])=>n);
if(hits.length){console.error('preview: REFUSED, sanitizer found: '+hits.join(', '));process.exit(1)}
/* every inline script must parse (a half-written module never goes public) */
let n=0;for(const m of text.matchAll(/<script>([\s\S]*?)<\/script>/g)){try{new vm.Script(m[1]);n++}catch(e){console.error('preview: REFUSED, inline script '+n+' does not parse: '+e.message);process.exit(1)}}
const arg=k=>{const a=process.argv.find(x=>x===k||x.startsWith(k+'='));return a?(a.split('=')[1]||true):null};
const git=a=>{try{return cp.execFileSync('git',a,{cwd:root,encoding:'utf8'}).trim()}catch(e){return ''}};
const meta=(text.match(/<meta name="bio-build" content="([^"]*)"/)||[])[1]||'',commit=git(['rev-parse','--short=12','HEAD']),dirty=git(['status','--porcelain','--untracked-files=no','--','.',':!index.html',':!index-cdn.html']).length>0 /* the build outputs themselves do not count */;
const at=new Date().toISOString();let banner=null;const signoff=arg('--qualified'),restore=arg('--restore'),review=CAND?arg('--review'):null,wip=CAND?null:arg('--wip'),clean=!dirty&&!/\+/.test(meta)&&meta.startsWith(commit.slice(0,7));let qualification='';
if(!clean){console.error('preview: REFUSED, only a clean build of the checked-out commit '+commit.slice(0,7)+' is published (index.html is "'+meta+'"): build it in a clean worktree, BIO_BUILD_ROOT=<worktree>');process.exit(1)}
if(CAND&&typeof signoff==='string'){const f=path.resolve(signoff);const t=fs.existsSync(f)?fs.readFileSync(f,'utf8'):'';
 const need=['functional','reproducible','performance'].filter(k=>!new RegExp('^'+k+':\\s*PASS\\b','m').test(t));
 if(!t.includes('build: '+meta)||need.length){console.error('preview: REFUSED, '+signoff+' is not a QA PASS sign-off for build "'+meta+'"'+(need.length?' (missing PASS: '+need.join(', ')+')':''));process.exit(1)}
 qualification='candidate: QA sign-off '+path.basename(f)+' (functional, reproducible, performance PASS); artistic approval pending with the owner'}
else if(CAND&&typeof review==='string'&&review.trim().length>=8){
 /* owner 2026-12-10: a frozen candidate build may be shown privately (127.0.0.1:8089 only) while its QA runs. The served copy carries a
    visible UNQUALIFIED banner, build.json says so, and --promote refuses it. The build itself (commit, worktree) is not touched. */
 qualification='UNQUALIFIED - QA IN PROGRESS: private owner visual review ('+review.trim()+'); not a qualified release, never promotable';
 banner=['#b3261e','UNQUALIFIED \u2014 QA IN PROGRESS \u00b7 private owner review \u00b7 '+meta]}
else if(!CAND&&typeof wip==='string'&&wip.trim().length>=8){
 /* owner 2026-12-10: incremental deployments to the public preview are authorised; it is a development demo, not a certified release */
 qualification='WORK IN PROGRESS - development demo; comprehensive QA continues internally ('+wip.trim()+'); not a certified release';
 banner=CHAN?['#1f4e8c',(CHAN==='int'?'INTEGRATION Technical Art + Experience':'VERGLEICH Three.js '+CHAN)+' \u00b7 nicht freigegeben \u00b7 Build '+commit.slice(0,7)+' \u00b7 '+at.slice(0,16).replace('T',' ')+' UTC']:['#7a4b00','WORK IN PROGRESS \u00b7 Entwicklungsdemo, QA l\u00e4uft \u00b7 Build '+commit.slice(0,7)+' \u00b7 aktualisiert '+at.slice(0,16).replace('T',' ')+' UTC'];if(CHAN)qualification='COMPARISON '+CHAN+' - '+qualification}
else if(restore)qualification='restored last working committed build (owner 2026-12-09: keep the last working preview available)';
else{console.error(CAND?'preview: NOT PUBLISHED. The candidate needs --qualified=<QA sign-off for this build>.':'preview: NOT PUBLISHED. Stable changes only through --promote=<candidate release> --owner-approved="..." or --restore (owner 2026-12-09).');process.exit(1)}
if(banner){const div='<div id="bio-build-banner" aria-hidden="true" style="position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:2147483647;pointer-events:none;background:'+banner[0]+';color:#fff;font:600 12px/1.7 system-ui,sans-serif;letter-spacing:.04em;padding:1px 14px;border-radius:0 0 6px 6px;opacity:.94;white-space:nowrap">'+banner[1].replace(/[<>&"]/g,'')+'</div>';
 if(!/<body[^>]*>/.test(text)){console.error('preview: REFUSED, no <body> in the build for the banner');process.exit(1)}
 html=Buffer.from(text.replace(/<body[^>]*>/,m=>m+div),'utf8')}
/* host stamp (every published page): this page is served by tools/preview/serve.js, whose routes are fixed. A module that wants a file from a route an
   older server may not have asks /health first instead of running into a 404 (sim/campus-world.js). The build itself is not touched. */
{const t=html.toString('utf8');if(!/<head[^>]*>/.test(t)){console.error('preview: REFUSED, no <head> in the build for the host stamp');process.exit(1)}html=Buffer.from(t.replace(/<head[^>]*>/,m=>m+'\n<meta name="bio-host" content="preview">'),'utf8')}
/* asset regression guard (owner 2026-12-11): a stable or integration publish may not silently drop or change an approved asset of the live
   stable release (characters, machinery, environment, animations, audio, UI images); a replacement is named with --accept-assets="<reason>" */
let assetDiff=null;{const live=path.join(STABLE_DIR,'current','index.html');if(!CAND&&(CHAN!=='r187')&&fs.existsSync(live)){const accA=argv('--accept-assets');
 const r=cp.spawnSync(process.execPath,[path.join(__dirname,'asset-diff.js'),path.join(root,'index.html'),live].concat(typeof accA==='string'&&accA.trim().length>=8?['--accept='+accA.trim()]:[]),{encoding:'utf8'});
 assetDiff=(r.stdout||'').trim().split('\n')[0];if(r.status!==0){console.error((r.stdout||'')+(r.stderr||''));console.error('preview: REFUSED, approved assets of the live stable release would be removed or changed (name the replacement with --accept-assets="...")');process.exit(1)}}}
const sha256=crypto.createHash('sha256').update(html).digest('hex'),id=at.replace(/[-:]/g,'').replace(/\..*/,'')+'-'+commit.slice(0,7)+(dirty?'-wip':'')+(qualification.startsWith('UNQUALIFIED')?'-review':qualification.startsWith('WORK IN PROGRESS')?'-wip':'');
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
/* character files the build loads lazily (assets/characters/rbx-<id>.glb, clips-<f|m>.bin, ?v=<hash prefix>): same rule, only files the
   build references, plain names from that one folder; a GLB must carry the glTF magic, and the ?v= prefix must match the file's sha256 or sha1. */
const CH=path.join(root,'assets','characters'),chDir=path.join(dir,'assets','characters');let ch=0,chBytes=0;
for(const m of text.matchAll(/assets\/characters\/(rbx-[a-z0-9_-]{1,40}\.glb|clips-[fm]\.bin)(?:\?v=([0-9a-f]{6,40}))?/g)){
 const name=m[1],v=m[2],src=path.join(CH,name);if(!fs.existsSync(src)||fs.existsSync(path.join(chDir,name)))continue;
 const b=fs.readFileSync(src);if(!b.length)continue;
 if(name.endsWith('.glb')&&b.subarray(0,4).toString('latin1')!=='glTF'){console.warn('preview: skipped '+name+' (not a GLB)');continue}
 if(v&&!crypto.createHash('sha256').update(b).digest('hex').startsWith(v)&&!crypto.createHash('sha1').update(b).digest('hex').startsWith(v)){console.warn('preview: skipped '+name+' (hash mismatch)');continue}
 fs.mkdirSync(chDir,{recursive:true});fs.writeFileSync(path.join(chDir,name),b);ch++;chBytes+=b.length}
/* models the build loads lazily: the site round the plant (assets/world/campus.glb) and the machinery variants (assets/machinery/<name>.glb, ?rxglb=1).
   Same rule as the character files: only what the build references, plain names from those two folders, glTF magic, ?v= must match the sha256. */
let gl=0,glBytes=0;const glDir=k=>path.join(dir,'assets',k);
for(const [k,re] of[['world',/assets\/world\/(campus\.glb)(?:\?v=([0-9a-f]{6,40}))?/g],['machinery',/assets\/machinery\/([a-z0-9][a-z0-9_-]{0,40}\.glb)(?:\?v=([0-9a-f]{6,40}))?/g]])for(const m of text.matchAll(re)){
 const name=m[1],v=m[2],src=path.join(root,'assets',k,name);if(!fs.existsSync(src)||fs.existsSync(path.join(glDir(k),name)))continue;
 const b=fs.readFileSync(src);if(b.length<12||b.subarray(0,4).toString('latin1')!=='glTF'){console.warn('preview: skipped '+k+'/'+name+' (not a GLB)');continue}
 if(v&&!crypto.createHash('sha256').update(b).digest('hex').startsWith(v)){console.warn('preview: skipped '+k+'/'+name+' (hash mismatch)');continue}
 fs.mkdirSync(glDir(k),{recursive:true});fs.writeFileSync(path.join(glDir(k),name),b);gl++;glBytes+=b.length}
const info={release:id,build:meta,commit,workingTreeChanges:dirty,branch:git(['rev-parse','--abbrev-ref','HEAD']),publishedAt:at,qualification,review:qualification.startsWith('UNQUALIFIED'),buildSha256,bytes:html.length,sha256,
 assetDiff,note:'Training-simulator prototype with synthetic content. Simulated people and signatures are labelled as simulated.'};
fs.writeFileSync(path.join(dir,'build.json'),JSON.stringify(info,null,1)+'\n');
let prev=null;try{prev=fs.realpathSync(CUR)}catch(e){}
swap(dir);
/* smoke over HTTP against the running preview server (same machine); any failure switches the previous release back */
const PORT=+(process.env.BIO_PREVIEW_PORT||(CAND?8089:8088));
const get=u=>new Promise(r=>{const q=http.get({host:'127.0.0.1',port:PORT,path:u,headers:{'accept-encoding':'identity'}},res=>{const b=[];res.on('data',c=>b.push(c));res.on('end',()=>r({code:res.statusCode,body:Buffer.concat(b)}))});
 q.on('error',e=>r({code:0,body:Buffer.from(String(e.message))}));q.setTimeout(20000,()=>q.destroy(new Error('timeout')))});
const firstIn=d=>{try{return fs.readdirSync(d)[0]||null}catch(e){return null}};
(async()=>{const fails=[];await new Promise(r=>setTimeout(r,300));
 const bj=await get(PFX+'/build.json');let rid='';try{rid=JSON.parse(bj.body.toString('utf8')).release}catch(e){}if(bj.code!==200||rid!==id)fails.push('build.json '+bj.code+' '+(rid||bj.body.toString('utf8').slice(0,60)));
 const ix=await get(PFX+'/');if(ix.code!==200||ix.body.length!==html.length)fails.push('page '+ix.code+' '+ix.body.length+'/'+html.length);
 const v=firstIn(voDir);if(v){const r=await get(PFX+'/assets/voice/el/'+v);if(r.code!==200)fails.push('voice '+r.code)}
 const c=firstIn(chDir);if(c){const r=await get(PFX+'/assets/characters/'+c);if(r.code!==200)fails.push('character file '+r.code)}
 /* model folders: a server that says it serves them (/health: assets=world,machinery) must deliver; an older server without those routes is not a
    failed release: the page asks /health as well and keeps the first exterior until the server is updated (install tools/preview/serve.js, restart) */
 const hl=await get(PFX+'/health'),can=k=>hl.code===200&&new RegExp('(^|\\s)assets=([a-z]+,)*'+k+'(,|\\s|$)').test(hl.body.toString('utf8')),late=[];
 const g=['world','machinery'].map(k=>[k,firstIn(glDir(k))]).filter(x=>x[1]);for(const [k,n] of g){if(!can(k)){late.push(k);continue}const r=await get(PFX+'/assets/'+k+'/'+n);if(r.code!==200)fails.push(k+' file '+r.code)}
 if(fails.length){if(prev)swap(prev);else try{fs.unlinkSync(CUR)}catch(e){}fs.rmSync(dir,{recursive:true,force:true});
  console.error('preview: SMOKE FAIL ('+fails.join('; ')+'): rolled back to '+(prev?path.basename(prev):'nothing'));process.exit(1)}
 for(const old of releases().slice(0,-8))if(old!==id)fs.rmSync(path.join(REL,old),{recursive:true,force:true});
 console.log('preview: smoke PASS on :'+PORT+PFX+' (build.json, page'+(v?', voice':'')+(c?', character file':'')+g.filter(x=>!late.includes(x[0])).map(x=>', '+x[0]+' file').join('')+')');
 if(late.length)console.warn('preview: WARNING the running server has no route for assets/'+late.join(', assets/')+' (older serve.js): published but not served; the page keeps its first exterior / built-in machinery until tools/preview/serve.js is installed and the server restarted');
 console.log(`preview: published ${id} (${(html.length/1048576).toFixed(1)} MB, ${n} inline scripts parsed, sanitizer clean, ${vo} voice files ${(voBytes/1048576).toFixed(1)} MB, ${ch} character files ${(chBytes/1048576).toFixed(1)} MB, ${gl} model files ${(glBytes/1048576).toFixed(1)} MB)`);})();

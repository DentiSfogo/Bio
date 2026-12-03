/* WebKit smoke with pass/fail (Playwright WebKit build = closest Safari proxy on this VPS; NOT macOS Safari).
   Based on the untracked original in /home/bio-dev/Bio/tools/qa (no assertions there).
   node tools/qa/webkit-smoke.js [outdir]   (run under the heavy lock; one browser at a time)
   PASS needs: title screen reached (#gt-go visible), WebGL available, no page errors, build meta = git HEAD,
   no request leaving 127.0.0.1, German UI (html lang de, no Italian start label). */
const path=require('path'),fs=require('fs'),os=require('os'),http=require('http'),{execSync}=require('child_process');
const LIBS=[path.join(os.homedir(),'.local/webkit-libs/root/usr/lib/x86_64-linux-gnu'),path.join(os.homedir(),'.local/chromium-libs/root/usr/lib/x86_64-linux-gnu')];
process.env.LD_LIBRARY_PATH=LIBS.join(':')+(process.env.LD_LIBRARY_PATH?':'+process.env.LD_LIBRARY_PATH:'');
const {loadPlaywright}=require('./env.js');
(async()=>{const pw=loadPlaywright(),root=path.resolve(__dirname,'../..'),out=process.argv[2]||'/home/bio-dev/bio-team-handoff/integration-evidence/webkit';fs.mkdirSync(out,{recursive:true});
 let head='';try{head=execSync('git rev-parse --short HEAD',{cwd:root,encoding:'utf8'}).trim()}catch(e){}
 const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0],f=path.join(root,u==='/'?'index.html':u);if(!f.startsWith(root)||!fs.existsSync(f)){r.statusCode=404;return r.end()}r.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream');r.end(fs.readFileSync(f))});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+srv.address().port+'/index.html';
 const t0=Date.now(),b=await pw.webkit.launch({headless:true}),p=await b.newPage({viewport:{width:1280,height:720}});const errs=[],ext=[];
 p.on('pageerror',e=>errs.push('pageerror: '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
 p.on('request',q=>{const u=q.url();if(!/^(http:\/\/127\.0\.0\.1|data:|blob:|about:)/.test(u))ext.push(u.slice(0,120))});
 const fail=[];const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fail.push(m)};
 try{await p.goto(url,{timeout:180000});
  const ready=await p.waitForFunction(()=>{const g=document.querySelector('#gt-go');return !!g&&g.getBoundingClientRect().width>0&&!document.querySelector('#load')},null,{timeout:240000}).then(()=>true,()=>false);
  const info=await p.evaluate(()=>{const c=document.createElement('canvas'),g=c.getContext('webgl2')||c.getContext('webgl');return {ua:navigator.userAgent,webgl:!!g,webgl2:!!c.getContext('webgl2'),renderer:g?g.getParameter(g.RENDERER):null,title:document.title,build:(document.querySelector('meta[name=bio-build]')||{}).content||'',lang:document.documentElement.lang,start:(document.querySelector('#gt-go')||{}).innerText||'',bus:typeof window.BIO==='object'}});
  await p.screenshot({path:path.join(out,'webkit-title-1280.png'),timeout:180000});
  ok(ready,'title screen reached (#gt-go visible) in '+Math.round((Date.now()-t0)/1000)+' s');ok(info.webgl,'WebGL available ('+info.renderer+')');
  ok(errs.length===0,'no page/console errors '+JSON.stringify(errs.slice(0,5)));ok(!head||info.build.startsWith(head),'build meta '+info.build+' = HEAD '+head+' (rebuild if not)');
  ok(ext.length===0,'no external requests '+JSON.stringify(ext.slice(0,5)));ok(/^de/i.test(info.lang)&&!/gioca/i.test(info.start),'German UI (lang='+info.lang+', start="'+info.start.trim()+'")');
  console.log(JSON.stringify({ms:Date.now()-t0,info},null,1));
 }catch(e){ok(false,'exception '+String(e.message||e).slice(0,200))}
 await b.close();srv.close();console.log(fail.length?'WEBKIT SMOKE FAIL '+fail.length:'WEBKIT SMOKE PASS');process.exit(fail.length?1:0)})();

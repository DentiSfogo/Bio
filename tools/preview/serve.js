#!/usr/bin/env node
/* BIO live preview server (owner authorisation 2026-12-09: public preview on TCP 8088).
   Serves ONLY the published build in <BIO_PREVIEW_DIR>/current (written by tools/preview/publish.js): no directory listing,
   no file-system paths taken from the request, GET/HEAD only, fixed routes, strict security headers. Runs unprivileged.
   Routes: /  /index.html  /build.json  /health  /assets/voice/el/<name>.mp3  /assets/characters/rbx-<id>.glb|clips-<f|m>.bin
   /assets/world/<name>.glb  /assets/machinery/<name>.glb  (everything else 404). Access log without client addresses.
   Comparison channels (owner 2026-12-11): /r187/ (Three.js r187 next to the stable release, native Safari) and /int/ (integration build with
   the latest verified Technical Art + Experience work) + the same routes below each, served from <BIO_PREVIEW_DIR>/channels/<name>/current (tools/preview/publish.js --channel=r187). Fixed list, the page uses relative URLs. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const BASE=process.env.BIO_PREVIEW_DIR||'/home/bio-dev/bio-preview',PORT=+(process.env.BIO_PREVIEW_PORT||8088),HOST=process.env.BIO_PREVIEW_HOST||'::';
const SEC={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',
 'Cross-Origin-Opener-Policy':'same-origin','Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
 'Content-Security-Policy':"default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"};
const CHANNELS={r187:path.join(BASE,'channels','r187'),int:path.join(BASE,'channels','int')};
const cache=new Map();
/* the published release is loaded into memory once; a new release (symlink swap) is picked up on the next request */
function release(base){const cur=cache.get(base)||{real:null,files:null};let real;try{real=fs.realpathSync(path.join(base,'current'))}catch(e){return null}
 if(real===cur.real)return cur.files;const rd=f=>{try{return fs.readFileSync(path.join(real,f))}catch(e){return null}};
 const html=rd('index.html'),meta=rd('build.json');if(!html||!meta)return cur.files;
 let tag='';try{tag=JSON.parse(meta).sha256.slice(0,16)}catch(e){tag=String(html.length)}
 const files={real,html,gz:rd('index.html.gz'),br:rd('index.html.br'),meta,tag};cache.set(base,{real,files});return files}
function send(res,code,type,body,extra){res.writeHead(code,Object.assign({'Content-Type':type,'Content-Length':body?body.length:0},SEC,extra||{}));res.end(res.req.method==='HEAD'?undefined:body)}
const log=(req,code,n)=>process.stdout.write(`${new Date().toISOString()} ${code} ${req.method} ${String(req.url).slice(0,80)} ${n}\n`);
const srv=http.createServer({requestTimeout:30000,headersTimeout:10000,maxHeaderSize:8192},(req,res)=>{
 res.req=req;
 if(req.method!=='GET'&&req.method!=='HEAD'){send(res,405,'text/plain; charset=utf-8',Buffer.from('method not allowed'),{Allow:'GET, HEAD'});return log(req,405,0)}
 let p=String(req.url||'/').split('?')[0];
 if(p.length>64){send(res,414,'text/plain; charset=utf-8',Buffer.from('uri too long'));return log(req,414,0)}
 let base=BASE;const ch=/^\/([a-z0-9]{1,12})(\/.*)?$/.exec(p);
 if(ch&&Object.prototype.hasOwnProperty.call(CHANNELS,ch[1])){if(!ch[2]){send(res,301,'text/plain; charset=utf-8',Buffer.from('moved'),{Location:'/'+ch[1]+'/','Cache-Control':'no-store'});return log(req,301,0)}base=CHANNELS[ch[1]];p=ch[2]}
 const f=release(base);
 if(!f){send(res,503,'text/plain; charset=utf-8',Buffer.from('preview not published yet'),{'Cache-Control':'no-store'});return log(req,503,0)}
 /* health also says which lazily loaded folders this server has routes for: a page published for a newer server asks here before it requests a file (sim/campus-world.js) */
 if(p==='/health'){send(res,200,'text/plain; charset=utf-8',Buffer.from('ok '+f.tag+' assets=world,machinery'),{'Cache-Control':'no-store'});return log(req,200,0)}
 if(p==='/build.json'){send(res,200,'application/json; charset=utf-8',f.meta,{'Cache-Control':'no-store'});return log(req,200,f.meta.length)}
 if(p==='/favicon.ico'){send(res,204,'image/x-icon',null);return log(req,204,0)}
 /* voice recordings published with the release: fixed folder, plain file name only (no slash, no dot except .mp3), loaded once */
 const vm=/^\/assets\/voice\/el\/([A-Za-z0-9_-]{1,40}\.mp3)$/.exec(p);
 if(vm){const vc=f.voice||(f.voice=new Map());let b=vc.get(vm[1]);
  if(b===undefined){try{b=fs.readFileSync(path.join(f.real,'assets','voice','el',vm[1]))}catch(e){b=null}vc.set(vm[1],b)}
  if(b){send(res,200,'audio/mpeg',b,{'Cache-Control':'public, max-age=3600'});return log(req,200,b.length)}}
 /* character files published with the release (system 2): same rule, fixed folder, plain names only; ?v= cache-busts per build */
 const cm=/^\/assets\/characters\/(rbx-[a-z0-9_-]{1,40}\.glb|clips-[fm]\.bin)$/.exec(p);
 if(cm){const cc=f.chars||(f.chars=new Map());let b=cc.get(cm[1]);
  if(b===undefined){try{b=fs.readFileSync(path.join(f.real,'assets','characters',cm[1]))}catch(e){b=null}cc.set(cm[1],b)}
  if(b){send(res,200,cm[1].endsWith('.glb')?'model/gltf-binary':'application/octet-stream',b,{'Cache-Control':'public, max-age=86400'});return log(req,200,b.length)}}
 /* models published with the release (the site round the plant, machinery variants): two fixed folders, plain lower-case names only; a miss is not remembered */
 const gm=/^\/assets\/(world|machinery)\/([a-z0-9][a-z0-9_-]{0,40}\.glb)$/.exec(p);
 if(gm){const gc=f.glb||(f.glb=new Map()),k=gm[1]+'/'+gm[2];let b=gc.get(k);
  if(b===undefined){try{b=fs.readFileSync(path.join(f.real,'assets',gm[1],gm[2]))}catch(e){b=null}if(b)gc.set(k,b)}
  if(b){send(res,200,'model/gltf-binary',b,{'Cache-Control':'public, max-age=86400'});return log(req,200,b.length)}}
 if(p==='/'||p==='/index.html'){
  const ae=String(req.headers['accept-encoding']||''),enc=f.br&&/\bbr\b/.test(ae)?'br':f.gz&&/\bgzip\b/.test(ae)?'gzip':null,body=enc==='br'?f.br:enc==='gzip'?f.gz:f.html;
  const etag=`"${f.tag}-${enc||'id'}"`,h={'Cache-Control':'no-cache','ETag':etag,'Vary':'Accept-Encoding'};if(enc)h['Content-Encoding']=enc;
  if(req.headers['if-none-match']===etag){res.writeHead(304,Object.assign({},SEC,h));res.end();return log(req,304,0)}
  send(res,200,'text/html; charset=utf-8',body,h);return log(req,200,body.length)}
 send(res,404,'text/plain; charset=utf-8',Buffer.from('not found'));log(req,404,0)});
srv.keepAliveTimeout=5000;srv.maxConnections=200;
srv.on('clientError',(e,sock)=>{try{sock.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n')}catch(_){}});
srv.listen(PORT,HOST,()=>console.log(`BIO preview listening on ${HOST}:${PORT}, serving ${BASE}/current`));

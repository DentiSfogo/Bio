/* Dependency-free browser harness (Chrome/Chromium + Node >= 22, CDP over WebSocket).
   Every interaction goes through Input.dispatch*Event: real mouse, keyboard and touch input, no synthetic DOM clicks.
   Screenshots are written to files only (never to stdout). */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),{spawn}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),root=path.resolve(__dirname,'../../..');
/* A not-yet-true predicate is expected; a broken test expression is not.
   Keep transient readiness/transport retries, but never disguise programming errors as timeouts. */
function evaluationError(details){
 const ex=details.exception,description=ex?.description||details.text||'Browser evaluation failed';
 const e=new Error(description);e.name=ex?.className||description.match(/^(ReferenceError|SyntaxError|TypeError|AssertionError):/)?.[1]||'BrowserEvaluationError';return e
}
function fatalWaitError(e){return ['ReferenceError','SyntaxError','AssertionError'].includes(e?.name)||/^(ReferenceError|SyntaxError|AssertionError):/.test(e?.message||'')||e?.code==='ERR_ASSERTION'}
async function wait(fn,desc,limit=60000){
 const end=Date.now()+limit;let last;
 while(Date.now()<end){
  try{const r=await fn();if(r)return r}
  catch(e){if(fatalWaitError(e))throw new Error('Test evaluation error: '+desc+' ('+e.message+')',{cause:e});last=e}
  await sleep(200)
 }
 throw Error('Timeout: '+desc+(last?' ('+last.message+')':''))
}
const VK={Tab:9,Enter:13,Escape:27,Space:32,KeyE:69,KeyH:72,KeyM:77,KeyT:84,KeyW:87,KeyA:65,KeyS:83,KeyD:68,ShiftLeft:16,ArrowUp:38,ArrowDown:40,ArrowLeft:37,ArrowRight:39};
async function open(o={}){const chrome=[process.env.CHROME_BIN,'/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/usr/bin/chromium-browser'].filter(Boolean).find(p=>fs.existsSync(p));assert.ok(chrome,'Chrome or Chromium required');assert.equal(typeof WebSocket,'function','Node 22+ required');
 const out=o.out||path.join(root,'visual-audit');fs.mkdirSync(out,{recursive:true});const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'bio-e2e-'));
 const MIME={'.mp3':'audio/mpeg','.ogg':'audio/ogg','.glb':'model/gltf-binary','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.json':'application/json'};
 /* the page plus the asset files it loads lazily (assets/..., e.g. voice clips of the online build); nothing outside assets/ */
 const server=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);if(u==='/index.html'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fs.readFileSync(path.join(root,o.file||'index.html')));return}
  const f=path.join(root,u);if(u.startsWith('/assets/')&&f.startsWith(path.join(root,'assets')+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()){res.setHeader('Content-Type',MIME[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));return}
  res.statusCode=404;res.end()});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/index.html';
 const child=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-first-run','--autoplay-policy=no-user-gesture-required','--mute-audio','--remote-debugging-port=0','--user-data-dir='+tmp,'about:blank'],{stdio:'ignore'});
 let seq=0;const pending=new Map(),errors=[],external=[],passed=[],failed=[];

 const port=await wait(()=>fs.existsSync(path.join(tmp,'DevToolsActivePort'))&&fs.readFileSync(path.join(tmp,'DevToolsActivePort'),'utf8').split('\n')[0],'Chrome launch');
 const target=await wait(async()=>{const r=await fetch('http://127.0.0.1:'+port+'/json/list');return (await r.json()).find(t=>t.type==='page')},'page target');
 const sock=new WebSocket(target.webSocketDebuggerUrl);await new Promise((r,j)=>{sock.addEventListener('open',r,{once:true});sock.addEventListener('error',j,{once:true})});
 sock.addEventListener('message',ev=>{const m=JSON.parse(ev.data);if(m.id){const p=pending.get(m.id);if(!p)return;pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);else if(m.method==='Network.requestWillBeSent'){const u=m.params.request.url;if(/^https?:/.test(u)&&!u.startsWith(url.split('/index')[0]))external.push(u)}});
 function cdp(method,params={}){return new Promise((resolve,reject)=>{const id=++seq,t=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout: '+method))},45000);pending.set(id,{resolve:v=>{clearTimeout(t);resolve(v)},reject:e=>{clearTimeout(t);reject(e)}});sock.send(JSON.stringify({id,method,params}))})}
 async function js(expression){const r=await cdp('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw evaluationError(r.exceptionDetails);return r.result.value}
 let touch=false,mx=0,my=0;
 async function viewport(w,h,mobile=false){await cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile});await cdp('Emulation.setTouchEmulationEnabled',mobile?{enabled:true,maxTouchPoints:5}:{enabled:false});touch=mobile;await sleep(300)}
 /* centre of a visible, enabled element that is really the topmost thing at that point (what a person could hit) */
 async function at(sel){return js('(()=>{const e=document.querySelector('+JSON.stringify(sel)+');if(!e||e.disabled)return null;const r=e.getBoundingClientRect();if(r.width<2||r.height<2)return null;const x=r.x+r.width/2,y=r.y+r.height/2;if(x<0||y<0||x>innerWidth||y>innerHeight)return {x,y,off:true};const t=document.elementFromPoint(x,y);return {x,y,hit:!!t&&(t===e||e.contains(t)),top:t?(t.id||t.className||t.tagName):null}})()')}
 async function move(x,y,buttons=0){mx=x;my=y;await cdp('Input.dispatchMouseEvent',{type:'mouseMoved',x,y,button:buttons?'left':'none',buttons})}
 async function down(x,y){mx=x;my=y;if(touch)await cdp('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});else{await move(x,y);await cdp('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1})}}
 async function drag(x,y){mx=x;my=y;if(touch)await cdp('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y,id:1}]});else await move(x,y,1)}
 async function up(){if(touch)await cdp('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',x:mx,y:my,button:'left',buttons:0,clickCount:1})}
 async function cancel(){if(touch)await cdp('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})}
 async function tapXY(x,y){await down(x,y);await sleep(60);await up();await sleep(220)}
 async function tap(sel){const p=await at(sel);assert.ok(p&&!p.off,'element on screen: '+sel);assert.ok(p.hit,'element not covered: '+sel+' (hit '+String(p.top)+')');await tapXY(p.x,p.y)}
 async function dragPath(pts,ms=40){await down(pts[0].x,pts[0].y);await sleep(120);for(let i=1;i<pts.length;i++){await drag(pts[i].x,pts[i].y);await sleep(ms)}}
 const lerp=(a,b,n)=>Array.from({length:n+1},(_,i)=>({x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n}));
 async function key(code,type){const vk=VK[code]||0,k=code.startsWith('Key')?code.slice(3).toLowerCase():code==='Space'?' ':code;const ev={code,key:k,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk};if(type!=='up')await cdp('Input.dispatchKeyEvent',{type:'rawKeyDown',...ev});if(type==='down')return;if(type!=='up')await sleep(50);await cdp('Input.dispatchKeyEvent',{type:'keyUp',...ev});await sleep(150)}
 async function shot(name){await sleep(400);const r=await cdp('Page.captureScreenshot',{format:'png',fromSurface:true});const b=Buffer.from(r.data,'base64');fs.writeFileSync(path.join(out,name+'.png'),b);return b.length}
 async function check(name,fn){try{const r=typeof fn==='string'?await js(fn):await fn();assert.ok(r,name);passed.push(name);console.log('PASS',name)}catch(e){failed.push(name);console.log('FAIL',name,'—',String(e.message||e).split('\n')[0].slice(0,220))}}
 async function load(clean=true,query=''){await cdp('Runtime.enable');await cdp('Page.enable');await cdp('Network.enable');if(clean){await cdp('Page.navigate',{url});await sleep(400);await js('try{localStorage.clear()}catch(e){};true')}await cdp('Page.navigate',{url:url+query});await wait(()=>js('!!window.SIMDBG&&!!document.querySelector("#gt-go")&&!document.querySelector("#load")'),'simulator boot',90000)}
 async function close(){try{sock.close()}catch(e){}try{child.kill()}catch(e){}server.close();try{fs.rmSync(tmp,{recursive:true,force:true})}catch(e){}}
 return {cdp,js,wait,sleep,viewport,at,move,down,drag,up,cancel,tap,tapXY,dragPath,lerp,key,shot,check,load,close,errors,external,passed,failed,out,url}}
module.exports={open,sleep,root,wait,evaluationError};

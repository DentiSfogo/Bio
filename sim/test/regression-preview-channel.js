/* tools/preview/serve.js comparison channel (owner 2026-12-11: Three.js r187 next to the stable release on the same host, native Safari).
   Runs the real server on a temporary preview folder with two releases (stable + channels/r187) and checks: each channel serves its own page,
   build.json, health and model files; /r187 redirects to /r187/; unknown prefixes and path tricks stay 404; stable routes are unchanged. */
const fs=require('fs'),os=require('os'),path=require('path'),http=require('http'),{spawn}=require('child_process');
let fail=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fail++};
const T=fs.mkdtempSync(path.join(os.tmpdir(),'bio-prev-'));
const mk=(base,id,html)=>{const d=path.join(base,'releases',id);fs.mkdirSync(path.join(d,'assets','world'),{recursive:true});fs.writeFileSync(path.join(d,'index.html'),html);
 fs.writeFileSync(path.join(d,'build.json'),JSON.stringify({release:id,sha256:require('crypto').createHash('sha256').update(id).digest('hex')}));
 fs.writeFileSync(path.join(d,'assets','world','campus.glb'),Buffer.concat([Buffer.from('glTF'),Buffer.from(id)]));fs.symlinkSync(d,path.join(base,'current'))};
mk(T,'stable-1','<html>STABLE</html>');const C=path.join(T,'channels','r187');fs.mkdirSync(C,{recursive:true});mk(C,'r187-1','<html>R187</html>');const CI=path.join(T,'channels','int');fs.mkdirSync(CI,{recursive:true});mk(CI,'int-1','<html>INT</html>');
const port=20000+Math.floor(process.pid%20000);
const srv=spawn(process.execPath,[path.join(__dirname,'..','..','tools','preview','serve.js')],{env:Object.assign({},process.env,{BIO_PREVIEW_DIR:T,BIO_PREVIEW_PORT:String(port),BIO_PREVIEW_HOST:'127.0.0.1'}),stdio:['ignore','pipe','inherit']});
const get=u=>new Promise(r=>{const q=http.get({host:'127.0.0.1',port,path:u},res=>{const b=[];res.on('data',c=>b.push(c));res.on('end',()=>r({code:res.statusCode,loc:res.headers.location,body:Buffer.concat(b).toString('latin1')}))});q.on('error',e=>r({code:0,body:String(e)}))});
srv.stdout.once('data',async()=>{try{
 let r=await get('/');ok(r.code===200&&r.body.includes('STABLE'),'stable page at /');
 r=await get('/build.json');ok(r.code===200&&r.body.includes('stable-1'),'stable build.json');
 r=await get('/assets/world/campus.glb');ok(r.code===200&&r.body.includes('stable-1'),'stable campus model');
 r=await get('/r187');ok(r.code===301&&r.loc==='/r187/','/r187 redirects to /r187/');
 r=await get('/r187/');ok(r.code===200&&r.body.includes('R187'),'r187 page at /r187/');
 r=await get('/r187/index.html');ok(r.code===200&&r.body.includes('R187'),'r187 /index.html');
 r=await get('/r187/build.json');ok(r.code===200&&r.body.includes('r187-1'),'r187 build.json is its own');
 r=await get('/r187/health');ok(r.code===200&&/assets=world,machinery/.test(r.body),'r187 health');
 r=await get('/r187/assets/world/campus.glb');ok(r.code===200&&r.body.includes('r187-1'),'r187 campus model from its own release');
 r=await get('/int/');ok(r.code===200&&r.body.includes('INT'),'int page at /int/');
 r=await get('/int/build.json');ok(r.code===200&&r.body.includes('int-1'),'int build.json is its own');
 r=await get('/int/assets/world/campus.glb');ok(r.code===200&&r.body.includes('int-1'),'int campus model from its own release');
 r=await get('/r188/');ok(r.code===404,'unknown channel 404');
 r=await get('/r187/../build.json');ok(r.code===404||(r.code===200&&r.body.includes('stable-1')),'dot segments never leave a release ('+r.code+')');
 r=await get('/r187/assets/world/..%2fbuild.json');ok(r.code===404,'encoded traversal 404');
 r=await get('/');ok(r.body.includes('STABLE'),'stable still served after channel requests');
}catch(e){ok(false,String(e))}finally{srv.kill();fs.rmSync(T,{recursive:true,force:true});console.log(fail?'\nFAILED '+fail:'\nALL OK');process.exit(fail?1:0)}});
setTimeout(()=>{ok(false,'server did not start');srv.kill();process.exit(1)},15000).unref();

/* Dependency-free static server for local play-testing.  node tools/qa/serve.js [port] [root] */
const http=require('http'),fs=require('fs'),path=require('path');
const MIME={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',png:'image/png',jpg:'image/jpeg',json:'application/json',glb:'model/gltf-binary',hdr:'application/octet-stream',webm:'video/webm',mp4:'video/mp4',mp3:'audio/mpeg',ogg:'audio/ogg',wav:'audio/wav'};
function start(root,port=0){root=path.resolve(root);
  const srv=http.createServer((q,s)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';const f=path.join(root,p);
    if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.statusCode=404;return s.end('404')}
    s.setHeader('Content-Type',MIME[f.split('.').pop().toLowerCase()]||'application/octet-stream');s.setHeader('Cache-Control','no-store');fs.createReadStream(f).pipe(s)});
  return new Promise(r=>srv.listen(port,'127.0.0.1',()=>r({srv,port:srv.address().port,url:'http://127.0.0.1:'+srv.address().port+'/index.html',close:()=>new Promise(c=>srv.close(c))})))}
module.exports={start};
if(require.main===module){start(process.argv[3]||path.resolve(__dirname,'../..'),+process.argv[2]||8765).then(s=>console.log('serving on',s.url))}

/* WB-101 station close-up frames (LOOK ONLY, placed camera, never gameplay evidence). One browser session.
   Starts the candidate with ?pose=P6 (game's grading switch), then places the camera at booth-relative viewpoints computed from the
   station group 'wb3d-station' (its local bounding box and named parts), pins yaw/pitch, captures. Also records the station's own
   mesh/triangle count (WB3D.stats) and the hood-bound indicators (gauge needle, damper) next to snap.hood — observation only.
   node tools/qa/slice-detail.js [--label loop3] [--file index.html]
   -> /home/bio-dev/bio-release/v5.1/slice/detail/<label>/dN-*.png + detail.json. Takes the V5.1 browser lock itself; < 5 min.   */
const fs=require('fs'),path=require('path'),{spawnSync}=require('child_process');
const LOCK='/home/bio-dev/bio-release/v51-browser.lock';
if(!process.env.BIO_V51_LOCKED){const r=spawnSync('flock',[LOCK,process.execPath,__filename,...process.argv.slice(2)],{stdio:'inherit',env:{...process.env,BIO_V51_LOCKED:'1'}});process.exit(r.status==null?1:r.status)}
require('./env.js');/* --root DIR: serve and test another checkout (e.g. the clean candidate worktree); its harness serves DIR/index.html + DIR/assets */
const {open}=require(require('path').join(process.argv.includes('--root')?require('path').resolve(process.argv[process.argv.indexOf('--root')+1]):require('path').resolve(__dirname,'../..'),'sim/test/e2e/harness'));const {PROBE}=require('./probe');
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d};
const LABEL=arg('--label','detail'),OUT='/home/bio-dev/bio-release/v5.1/slice/detail/'+LABEL;fs.mkdirSync(OUT,{recursive:true});
const FIX=`;try{Object.defineProperty(navigator,'webdriver',{get:()=>true});localStorage.setItem('pharma-gfx-v1','high')}catch(e){}`;
/* viewpoints in booth-local space; B = local bbox {L,R,Bk(rear z),F(front z),T(top y)}; target t, camera c ('eye' = player eye height) */
const VIEWS=`[
 ['d1-front-edge-bench-lip', B=>({t:[0,.93,B.F],c:[.38,null,B.F+.55]})],
 ['d2-rear-corner-left',     B=>({t:[B.L+.03,1.35,B.Bk+.03],c:[B.L+.75,null,B.Bk+1.05]})],
 ['d3-rear-corner-right',    B=>({t:[B.R-.03,1.35,B.Bk+.03],c:[B.R-.75,null,B.Bk+1.05]})],
 ['d4-duct-canopy-top',      B=>({t:N.damper||[.55,2.7,(B.Bk+B.F)/2],c:[.55,null,B.F+1.4]})],
 ['d5-dp-gauge',             B=>({t:N.gauge||[.72,1.68,(B.Bk+B.F)/2],c:[(N.gauge?N.gauge[0]:.72)-.62,null,(N.gauge?N.gauge[2]:(B.Bk+B.F)/2)+.35]})]]`;
(async()=>{const T0=Date.now(),R={label:LABEL,shots:{}};
 const h=await open({out:OUT,file:arg('--file','index.html')}),{js,wait,sleep,cdp}=h;
 const shot=async nm=>{const f=path.join(OUT,nm+'.png');const r=await cdp('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(f,Buffer.from(r.data,'base64'));return f};
 const frames=async n=>{const f0=await js('window.__gl.frames');await wait(async()=>(await js('window.__gl.frames'))>=f0+n,n+' frames',60000)};
 try{
  await h.viewport(960,540);await cdp('Page.enable');await cdp('Page.addScriptToEvaluateOnNewDocument',{source:PROBE+FIX});await h.load(true);
  await cdp('Page.navigate',{url:h.url+'?pose=P6'});await wait(()=>js('!!window.__pose&&window.__pose.name==="P6"&&window.__pose.ready===true'),'pose P6 ready',150000);await sleep(800);
  R.build=await js('(document.querySelector("meta[name=bio-build]")||{}).content||""');console.log('build',R.build);
  await sleep(4000);/* needle/damper ease with tau about 0.33 s */await frames(3);R.shots.p6=await shot('p6-wb1-operator');
  R.station=await js(`(()=>{const s=typeof WB3D!=='undefined'&&WB3D.stats?WB3D.stats():null;const S=scene.getObjectByName('wb3d-station');if(!S)return {stats:s,found:false};
    S.updateMatrixWorld(true);const inv=new THREE.Matrix4().copy(S.matrixWorld).invert(),bb=new THREE.Box3(),tmp=new THREE.Box3();
    S.traverse(n=>{if(n.isMesh&&n.visible&&n.geometry){if(!n.geometry.boundingBox)n.geometry.computeBoundingBox();tmp.copy(n.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,n.matrixWorld));bb.union(tmp)}});
    const loc=nm=>{const o=S.getObjectByName(nm);if(!o)return null;const v=new THREE.Vector3();o.getWorldPosition(v);S.worldToLocal(v);return [+v.x.toFixed(3),+v.y.toFixed(3),+v.z.toFixed(3)]};
    const nd=S.getObjectByName('wb3d-gauge-pivot')||S.getObjectByName('wb3d-gauge-needle'),dp=S.getObjectByName('wb3d-damper');const snap=typeof wbSnap==='function'?wbSnap():null;
    return {found:true,stats:s,bbox:{L:+bb.min.x.toFixed(3),R:+bb.max.x.toFixed(3),Bk:+bb.min.z.toFixed(3),F:+bb.max.z.toFixed(3),T:+bb.max.y.toFixed(3),Y0:+bb.min.y.toFixed(3)},
     gauge:loc('wb3d-gauge-pivot'),damper:loc('wb3d-damper'),needleRot:nd?[nd.rotation.x,nd.rotation.y,nd.rotation.z].map(a=>+(a*180/Math.PI).toFixed(1)):null,
     damperRot:dp?[dp.rotation.x,dp.rotation.y,dp.rotation.z].map(a=>+(a*180/Math.PI).toFixed(1)):null,hood:snap?snap.hood:undefined}})()`);
  console.log('station',JSON.stringify(R.station));
  if(R.station.found){
   const names=await js(`(()=>{const B=${JSON.stringify(R.station.bbox)},N={gauge:${JSON.stringify(R.station.gauge)},damper:${JSON.stringify(R.station.damper)}};return ${VIEWS}.map(([n,f])=>[n,f(B)])})()`.replace('${VIEWS}',VIEWS));
   for(const [nm,v] of names){if(Date.now()-T0>250000){R.shots[nm]='skipped: time budget';continue}
    /* place: camera point booth-local -> world; eye height from the live camera; yaw/pitch aim at the target */
    const aim=await js(`(()=>{clearInterval(window.__pin);const S=scene.getObjectByName('wb3d-station');const t=new THREE.Vector3(...${JSON.stringify(v.t)});S.localToWorld(t);
      const c=new THREE.Vector3(${v.c[0]},0,${v.c[2]});S.localToWorld(c);PL.x=c.x;PL.z=c.z;PL.st=null;return {tx:t.x,ty:t.y,tz:t.z,cx:c.x,cz:c.z}})()`);
    await frames(2);
    const pin=await js(`(()=>{const a=${JSON.stringify(aim)};const ey=cam.position.y,dx=a.tx-a.cx,dz=a.tz-a.cz,ry=Math.atan2(-dx,-dz),pt=Math.max(-1.2,Math.min(1.2,Math.atan2(a.ty-ey,Math.hypot(dx,dz))));
      window.__pin=setInterval(()=>{PL.x=a.cx;PL.z=a.cz;PL.ry=ry;PL.pt=pt},10);return {eye:+ey.toFixed(2),ry:+ry.toFixed(3),pt:+pt.toFixed(3),dist:+Math.hypot(dx,dz).toFixed(2)}})()`);
    await frames(4);R.shots[nm]={file:await shot(nm),target:v.t,camera:v.c,...pin};console.log(nm,JSON.stringify(R.shots[nm]))}
   await js('(clearInterval(window.__pin),1)')}
  R.errors=h.errors.slice(0,10);
 }catch(e){R.fatal=String(e.stack||e).slice(0,600);console.error('FATAL',R.fatal)}
 R.seconds=Math.round((Date.now()-T0)/1000);fs.writeFileSync(path.join(OUT,'detail.json'),JSON.stringify(R,null,1));console.log('detail',path.join(OUT,'detail.json'),R.seconds+'s');
 await h.close();process.exit(R.fatal?1:0)})();

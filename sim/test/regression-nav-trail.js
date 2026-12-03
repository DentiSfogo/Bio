/* The actual trail renderer must reject a route with unverified or blocked legs. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=fs.existsSync(path.join(__dirname,'nav.js'))?__dirname:path.resolve(__dirname,'..');
const src=fs.readFileSync(path.join(dir,'nav.js'),'utf8');
const f=src.slice(src.indexOf('function navPath()'),src.indexOf('/* verifica di tutte le mete'));
const fixture=`let goal={x:2,z:0,fl:0},ok=true,clear=true;const PL={x:0,z:0,fl:0},NV={pts:[1,2],len:2,goal};const navGoal=()=>goal,navFree=()=>true,navClear=()=>clear,navCompute=()=>({ok,R:[{x:0,z:0,y:0,fl:0},{x:2,z:0,y:0,fl:0}]});`;
const checks=`navPath();assert.equal(NV.pts.length,2);ok=false;navPath();assert.equal(NV.pts.length,0,'no unverified fallback trail');assert.equal(NV.goal,null);ok=true;clear=false;navPath();assert.equal(NV.pts.length,0,'no blocked segment rendered');clear=true;navPath();assert.equal(NV.pts.length,2);goal=null;navPath();assert.equal(NV.goal,null,'clear stale goal');console.log('PASS navigation trail: valid route shown, blocked/invalid routes suppressed');`;
vm.runInNewContext(fixture+'\n'+f+'\n'+checks,{assert,console});

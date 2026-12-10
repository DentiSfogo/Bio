/* WB-101 booth HMI wiring regression (sim/wb101-game.js): the hotspot "Kabinen-HMI" exists only when the 3D mesh and WB3D.press exist, the hint reads
   "Kabinen-HMI bedienen", E/click ray-casts the crosshair at WB3D.hmi.mesh and hands the hit to WB3D.press (-> wbCmd in the UI canvas); no hit = no press.
                                                                            node sim/test/regression-wb101-hmi.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const g=fs.readFileSync(path.join(__dirname,'..','wb101-game.js'),'utf8'),cut=(a,b)=>{const i=g.indexOf(a),j=g.indexOf(b,i);assert(i>=0&&j>i,'marker '+a);return g.slice(i,j)};
const L={toast:[],press:[],rc:[]};let hits=[];
class Raycaster{constructor(){this.far=0}setFromCamera(v,c){L.rc.push([v.x,v.y,c.tag])}intersectObject(m,rec){L.rc.push(['obj',m.name,rec,this.far]);return hits}}
const ctx={console,THREE:{Raycaster},cam:{tag:'cam'},toast:t=>L.toast.push(t),HS:[],HSI:{},WBG:{on:true,hs:null},wbActive:()=>true,wbgSn:()=>null,WBE:{on:false},WBE_ITEMS:[],wbSnap:()=>({}),wbgCmd(){},wbeDo(){}};
vm.createContext(ctx);
vm.runInContext(cut('const WBG_FB=','const WBG_TXT')+';'+cut('function wbgBuildHS','function wbgHsSync')+';'+cut('function wbgUse(id)','/* The booth packs plate')+';this.X={wbgBuildHS,wbgUse,wbgHmiReady,WBG_ANCH,WBG_FB}',ctx);
const X=ctx.X;let n=0;const ok=(name,fn)=>{fn();n++;console.log('  ok  '+name)};
const mesh={name:'wb3d-booth-hmi',updateMatrixWorld(){}};
const world=on=>{ctx.WB3D=on?{anchor:{boothHmi:{x:-12.9,y:2.2,z:-.8}},hmi:{mesh,canvas:{}},press:h=>{L.press.push(h);return {accepted:true}}}:undefined;if(!on)delete ctx.WB3D};
ok('hotspot id wb:hmi is built with the booth anchor mapping and a label',()=>{X.wbgBuildHS();const h=ctx.HSI['wb:hmi'];assert(h&&h.fl===0);assert.equal(h.lbl(),'Kabinen-HMI');assert.equal(X.WBG_ANCH.hmi,'boothHmi')});
ok('visible only when the 3D anchor, the mesh and WB3D.press exist (otherwise nothing to press)',()=>{const h=ctx.HSI['wb:hmi'];world(false);assert.equal(!!h.vis(),false);world(true);assert.equal(!!h.vis(),true);delete ctx.WB3D.press;assert.equal(!!h.vis(),false);world(true);delete ctx.WB3D.hmi;assert.equal(!!h.vis(),false)});
ok('E on the hotspot: ray from the camera centre at the HMI mesh (non-recursive, 3.2 m), hit goes to WB3D.press unchanged',()=>{world(true);L.press.length=0;L.rc.length=0;const hit={uv:{x:.25,y:.75},distance:1.4};hits=[hit];assert.equal(X.wbgUse('wb:hmi'),true);
 assert.equal(L.press.length,1);assert.equal(L.press[0],hit);assert.equal(JSON.stringify(L.rc),JSON.stringify([[0,0,'cam'],['obj','wb3d-booth-hmi',false,3.2]]))});
ok('crosshair beside the screen: no press, a hint to aim; no 3D world: no press, no error',()=>{world(true);L.press.length=0;L.toast.length=0;hits=[];X.wbgUse('wb:hmi');assert.equal(L.press.length,0);assert.equal(L.toast[0],'Zum Bedienen auf das Kabinen-HMI zielen.');
 hits=[{distance:1}];L.toast.length=0;X.wbgUse('wb:hmi');assert.equal(L.press.length,0,'a hit without uv is not a press');world(false);L.toast.length=0;X.wbgUse('wb:hmi');assert.equal(L.press.length,0);assert.equal(L.toast[0],'Das Kabinen-HMI ist noch nicht verfügbar.')});
ok('wiring in the source: hover hint "Kabinen-HMI bedienen" in gmVerb, the mesh name and WB3D.press are the only press path',()=>{assert(g.includes("'wb:hmi':'Kabinen-HMI bedienen'"));assert(!/wbCmd\([^)]*hmi/i.test(g),'the game must not press by itself, only via WB3D.press')});
/* tolerance status on every WB-101 display (sim/wb101-ui.js wbuiTol): calm while dosing below the Soll, warn only above the band, ---- without a good value */
const u=fs.readFileSync(path.join(__dirname,'..','wb101-ui.js'),'utf8'),ui=(a,b)=>{const i=u.indexOf(a),j=u.indexOf(b,i);assert(i>=0&&j>i,'marker '+a);return u.slice(i,j)};
const c2={};vm.createContext(c2);vm.runInContext(ui('const wbuiN=','const wbuiSet=')+';this.Y={wbuiTol}',c2);
ok('tolerance status: below Soll = calm "unter Soll · Rest", in band = "in Toleranz", above = warn "über Toleranz", bad quality = no value',()=>{const T=c2.Y.wbuiTol,s=(q,net,d,inT)=>({balance:{quality:q,net},deltaU:d,inTolerance:inT});
 let r=T(s('good',0,-25000,false));assert.equal(r.k,'under');assert.equal(r.warn,false);assert.equal(r.t+' '+r.v,'unter Soll · Rest 2500,0 g');
 r=T(s('good',24990,-10,true));assert.equal(r.k,'in');assert.equal(r.warn,false);assert.equal(r.v,'−1,0 g');
 r=T(s('good',25080,80,false));assert.equal(r.k,'over');assert.equal(r.warn,true);assert.equal(r.v,'+8,0 g');
 r=T(s('bad',null,null,false));assert.equal(r.k,'na');assert.equal(r.v,'----');assert.equal(r.warn,false);
 assert(!/ausserhalb Toleranz/.test(u),'one vocabulary on every display: unter Soll / in Toleranz / über Toleranz')});
console.log(n+' hmi checks passed');

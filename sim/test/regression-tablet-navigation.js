/* A guide tick must not hijack an open tablet; explicit navigation remains available. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'..','ux.js'),'utf8');
const start=src.indexOf('function uxFocusTablet(')>=0?src.indexOf('function uxFocusTablet('):src.indexOf('function uxTablet('),end=src.indexOf('function uxStepIntro(',start);
assert.ok(start>=0&&end>start,'guide navigation source present');
const tabs=['task','br','ord','dev','smp','man','eqp'];
function fixture(tab='task',step=null){
 const calls=[],frames=[],scrolled=[],flashed=[],panels=Object.fromEntries(tabs.map(k=>[k,{hidden:k!==tab,contains(el){return el.panel===k}}]));
 const el=(panel,id)=>({panel,scrollIntoView(o){scrolled.push([id,o.block])},classList:{add(k){flashed.push([id,k])},remove(){}}});
 const nodes={'#step':el('br','step'),'#sgO':el('br','sgO'),'#ux-doc':el('ord','doc')};
 for(const k of tabs)nodes['#tt-'+k]=panels[k];
 const app={open:true,classList:{contains(k){return k==='tab-on'&&app.open},toggle(){}}};nodes['#app']=app;
 const GM={started:true,over:false,tt:tab},UX={step,face:0},SIM={stepI:0};
 const ctx={GM,UX,SIM,ST:[{id:'A1'},{id:'A2'}],$:k=>nodes[k],guided:()=>true,uxObjective:()=>null,wayTo(){},uxFace(){},uxStepIntro(s){calls.push(['intro',s.id])},uxIdle(){},gmTablet(on){app.open=on},ttab(k){calls.push(['tab',k]);GM.tt=k;for(const t of tabs)panels[t].hidden=t!==k},requestAnimationFrame(fn){frames.push(fn)},setTimeout(){}};
 vm.createContext(ctx);vm.runInContext(src.slice(start,end),ctx);
 return {ctx,GM,UX,SIM,app,calls,scrolled,flashed,panels,run:code=>vm.runInContext(code,ctx),flush(){while(frames.length)frames.shift()()}};
}
for(const tab of tabs){
 const f=fixture(tab);f.run('uxTick()');f.flush();assert.equal(f.GM.tt,tab,'initial guide tick preserves '+tab);assert.deepEqual(f.calls,[],'initial guide tick does not select another tab');assert.equal(f.scrolled.length,0,'initial tick does not steal scroll');
 f.SIM.stepI=1;f.run('uxTick()');f.flush();assert.equal(f.GM.tt,tab,'row transition preserves '+tab);assert.deepEqual(f.calls,[['intro','A2']],'next-row announcement without tab change');assert.deepEqual(f.scrolled,tab==='br'?[['step','start']]:[],'row focus limited to existing Batch Record');
}
{const f=fixture();f.run('uxTablet({tt:"ord",focus:"#ux-doc"})');f.flush();assert.equal(f.GM.tt,'ord');assert.deepEqual(f.scrolled,[['doc','center']]);assert.deepEqual(f.flashed,[['doc','flash']]);}
{const f=fixture();f.run('uxTablet({focus:"#sgO"})');f.flush();assert.equal(f.GM.tt,'br');assert.deepEqual(f.scrolled,[['sgO','center']]);}
{const f=fixture();f.run('uxTablet({tt:"ord"})');f.flush();assert.equal(f.GM.tt,'ord');assert.deepEqual(f.scrolled,[],'no hidden Batch Record scroll');}
for(const action of ['ttab("task")','GM.over=true','GM.started=false','gmTablet(false)']){
 const f=fixture();f.run('uxTablet({focus:"#sgO"});'+action);f.flush();assert.deepEqual(f.scrolled,[],'stale animation frame ignored after '+action);assert.deepEqual(f.flashed,[]);}
{const f=fixture();f.run('uxTablet({tt:"ord",focus:"#sgO"})');f.flush();assert.deepEqual(f.scrolled,[],'focus from another panel ignored');}
{const f=fixture();f.run('uxTablet({focus:"#sgO"})');f.panels.br.hidden=true;f.flush();assert.deepEqual(f.scrolled,[],'hidden panel ignored');}
console.log('PASS tablet navigation: 7 tabs, first tick, row change, explicit actions, stale focus and hidden panels');

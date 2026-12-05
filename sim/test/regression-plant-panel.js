/* UI lifecycle regression: the real plant panel and close hook, with a tiny model/DOM fixture.
   The model tests cover GMP semantics separately. This checks rerender/close and the real button callbacks. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const rd=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const panel=rd('plantui.js').split('/* ---------- Tablet:')[0];
const hook=rd('interact.js').match(/\{let pend=null;const c0=card,cc0=closeCard;[^\n]*\n[^\n]*\}/)[0];
const fixture=`
let MODE='guided',LANG='de',locked=false,overlay=false,draws=0,nestedDraws=0,saveCount=0,feedback=[],calls=[];
const EQ={WB1:{name:'Wägekabine WB1',fl:0}},FLOORN=['EG'],FLD={plant:{evn:1},logb:{WB1:[]}},PL={x:0,z:0,fl:0},HSI={'tag:WB1':{x:0,z:0,fl:0}};
const items=['ident','clean','area','balcal'].map(k=>({key:'wb-std.'+k,k,name:k,st:'open',facts:[['Soll','Ist']]}));
const v={status:'unknown',eq:EQ.WB1,why:['Einwaage'],items,blockers:['Offen'],canCommission:false,v2:true};
const xL=(a,b)=>b,t=x=>x,esc=x=>String(x),opInfo=id=>({name:id,initials:id,player:true}),plantMe=()=>'OP1',plOn=()=>true,hsPos=h=>h,eqView=()=>v;
const plantNext=()=>({act:items.every(i=>i.st==='ok')?'sign':'prep'});
const eqCheck=(id,key,me,value)=>{calls.push([id,key,value]);const i=items.find(i=>i.key===key);if(!i||i.st!=='open')return {ok:false,msg:'invalid'};if(value==='ko')return {ok:false,msg:'retry'};i.st='ok';i.by=me;i.t=1;v.status='in-check';const n=draws;puTick();nestedDraws+=draws-n;return {ok:true,msg:'Erfasst'}};
const crKind=k=>k,crLocked=()=>locked,crCount=()=>{},gmSave=()=>saveCount++,toast=m=>feedback.push(m),sfx=()=>{},wayTo=()=>{};
const root={hidden:true,innerHTML:''},box={classList:{add(){}}},bd={scrollTop:0};let nodes={},owner=null;
const document={activeElement:null};
function make(id,pk,disabled){return {id,dataset:pk?{pk}:{},disabled,focus(){},getBoundingClientRect(){return {top:0}}}}
function card(o){draws++;root.hidden=false;root.innerHTML=o.body;const m=o.body.match(/data-pu-eq="([^"]+)"/);owner=m?{dataset:{puEq:m[1],puKey:(o.body.match(/data-pu-key="([^"]*)"/)||[])[1]||''}}:null;nodes={};for(const m of o.body.matchAll(/<button[^>]+>/g)){let s=m[0],id=s.match(/id="([^"]+)"/),pk=s.match(/data-pk="([^"]+)"/);if(id||pk){const key=id?id[1]:'pk:'+pk[1];nodes[key]=make(key,pk&&pk[1],/\\bdisabled\\b/.test(s))}}if(o.after)o.after()}
function closeCard(){root.hidden=true;root.innerHTML='';nodes={};owner=null}
const $=s=>s==='#card'?root:s==='#card .cbd'?bd:s==='#card [data-pu-eq]'?owner:s==='#card .cbox'||s==='#card .cbox.pu'?box:['#dlg','#modal','#brdoc'].includes(s)?{hidden:!overlay}:s[0]==='#'?nodes[s.slice(1)]||null:null;
const $$=s=>s==='#card [data-pk]'?Object.values(nodes).filter(b=>b.dataset.pk):[];
`;
const checks=`
plantPanel('WB1','world');assert.equal(PUI.id,'WB1','first open');
$$("#card [data-pk]")[0].onclick();assert.equal(PUI.id,'WB1','selection redraw must not close the panel state');assert.equal(PUI.sel,'wb-std.ident');
plantPanel('WB1');assert.equal(PUI.sel,'wb-std.ident','lesson redraw must retain selected item');assert.ok($('#pu-ok'));
locked=true;$('#pu-ok').onclick();assert.equal(calls.length,0,'locked exercise must not write a record');assert.ok(PUI.feedback.msg,'explain lock');
locked=false;PUI.id=null;PUI.sel=null;$('#pu-ok').onclick();assert.equal(calls.length,1);assert.equal(items[0].st,'ok');assert.equal(nestedDraws,0,'no reentrant render during model write');assert.equal(PUI.id,'WB1');assert.equal(PUI.sel,'wb-std.clean','guided mode selects next check');
$('#pu-ko').onclick();assert.equal(PUI.feedback.msg,'retry');assert.equal(items[1].st,'open');assert.equal(PUI.sel,'wb-std.clean','failed decision retains item');
overlay=true;const pre=puSig('WB1');$('#pu-ok').onclick();assert.equal(items[1].st,'open','blocked overlay cannot record a check');assert.ok(PUI.feedback.msg);overlay=false;assert.notEqual(puSig('WB1'),pre,'overlay changes invalidate button state');puTick();$('#pu-ok').onclick();assert.equal(items[1].st,'ok');assert.equal(PUI.sel,'wb-std.area');assert.equal(items.filter(i=>i.st==='ok').length,2);
$('#pu-back').onclick();assert.equal(PUI.sel,null,'back to list');PUI.id=null;$$("#card [data-pk]")[0].onclick();assert.equal(PUI.id,'WB1','visible overview recovers live identity');assert.equal(PUI.sel,'wb-std.area');
closeCard();assert.equal(PUI.id,null,'real close clears selection');assert.equal(PUI.sel,null);
plantPanel('WB1','world');assert.equal(items.filter(i=>i.st==='ok').length,2,'reopen does not lose records');assert.ok($$('#card [data-pk]').some(b=>b.dataset.pk==='wb-std.area'));
console.log('WB1 panel lifecycle PASS: selection, stale UI recovery, blocked overlay, wrong answer, two checks, back/reopen');`;
vm.runInNewContext(fixture+hook+'\n'+panel+'\n'+checks,{assert,console});

/* Waiting and second-check evidence show real progress, not fake timed percentages. */
vm.runInNewContext(fixture+panel+`
const wait=puWaitHTML({who:'Reto',stage:'inspect',count:2,total:5,fast:true,mine:true,paused:false,safety:false});
assert.ok(wait.includes('Prüfung läuft'));assert.ok(wait.includes('aria-valuenow="2"'));assert.ok(wait.includes('aria-valuemax="5"'));assert.ok(wait.includes('width:40%'));
const paused=puWaitHTML({who:'Reto',stage:'travel',count:0,total:5,fast:true,mine:true,paused:true,safety:false});
assert.ok(paused.includes('Pausiert'));assert.ok(paused.includes('pu-v2-resume'));
const blocked=puWaitHTML({who:'Reto',stage:'queue',count:0,total:5,fast:false,mine:true,paused:false,safety:true});
assert.ok(blocked.includes('Sicherheitsstopp'));assert.ok(!blocked.includes('pu-v2-request'));
const r={values:{'wb-std.ident':{recorded:'ok',by:'OP2',t:1,facts:[['Soll','Ist']]}}};
const unopened=puVerifyRows(v,r,{},true);assert.ok(unopened.includes('data-pi="wb-std.ident"'));assert.ok(!unopened.includes('data-pd='));
const inspected=puVerifyRows(v,r,{'wb-std.ident':{obs:[['Soll','Ist']]}},true);assert.ok(inspected.includes('data-pd="wb-std.ident"'));assert.ok(inspected.includes('aria-valuenow="1"'));
console.log('PASS live verification phases, actual evidence progress and safety states');`,{assert,console});

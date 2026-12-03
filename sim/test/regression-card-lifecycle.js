/* Execute the actual generic card implementation and its production cleanup wrapper.
   A small DOM fixture isolates lifecycle semantics; the browser gate remains required. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=fs.existsSync(path.join(__dirname,'game.js'))?__dirname:path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const game=read('game.js'),ix=read('interact.js');
const base=game.slice(game.indexOf('function card(o)'),game.indexOf('const gmBlocked='));
const hook=ix.match(/\{let pend=null;const c0=card,cc0=closeCard;[^\n]*\n[^\n]*\}/)[0];
const fixture=`
let html='',box=null,nodes=[],closed=0,notifications=[];
const root={hidden:true,get firstElementChild(){return box},get innerHTML(){return html},set innerHTML(s){html=s;box=s?{}:null;nodes=s?[...s.matchAll(/data-cb="(\\d+)"/g)].map(m=>({dataset:{cb:m[1]}})):[];if(s){box.dataset={};box.close={};box.header={innerHTML:'',querySelector:()=>null};box.body={innerHTML:'',scrollTop:0};box.footer={innerHTML:''};box.querySelector=q=>q==='.chd>div'?box.header:q==='.cbd'?box.body:q==='.cft'?box.footer:null}}};
const $=s=>s==='#card'?root:s==='#cx'?box.close:null,$$=s=>nodes;
const SIM={speed:1},esc=x=>String(x),t=x=>x,toast=s=>notifications.push(s),setSpeed=()=>{};
`;
const checks=`
card({title:'A',onClose:()=>closed++});$('#cx').onclick();assert.equal(closed,1,'close button disposes exactly once');assert.equal(root.hidden,true);
card({title:'A',onClose:()=>closed++,btns:[{l:'Next',fn:()=>{card({title:'B',onClose:()=>closed++})}}]});
nodes[0].onclick();assert.equal(root.hidden,false,'callback must not close a replacement card');assert.ok(root.innerHTML.includes('B'));assert.equal(closed,2);
closeCard();assert.equal(closed,3);
card({title:'C',btns:[{l:'Retry',fn:()=> 'Blocked'}]});nodes[0].onclick();assert.equal(root.hidden,false);assert.deepEqual(notifications,['Blocked']);closeCard();
card({title:'D',btns:[{l:'Done',fn:()=>{}}]});nodes[0].onclick();assert.equal(root.hidden,true);
let refreshDisposals=0;card({title:'WB1',refreshKey:'plant:WB1',body:'first',onClose:()=>refreshDisposals++});const sameBox=root.firstElementChild,sameClose=$('#cx');card({title:'WB1',refreshKey:'plant:WB1',body:'second',onClose:()=>refreshDisposals++});assert.equal(root.firstElementChild,sameBox,'refresh must preserve shell');assert.equal($('#cx'),sameClose,'refresh must preserve close target');assert.equal(refreshDisposals,0,'refresh must not dispose');assert.equal(sameBox.body.innerHTML,'second');sameClose.onclick();assert.equal(root.hidden,true);assert.equal(refreshDisposals,1,'one actual close');
console.log('PASS generic card lifecycle: close once, replacement preserved, retry, normal close');
`;
vm.runInNewContext(fixture+base+'\n'+hook+'\n'+checks,{assert,console});

/* Isolate actual source functions: a new position must not use the old rendered focus;
   an interaction must not activate pointer lock; grid endpoints must connect without crossing walls. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const w=read('world.js'),n=read('nav.js');const pick=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const world=pick(w,'const hsReach=','/* dove mettersi')+pick(w,'function hsUse()','function wayTo(');
const focus=w.includes('function hsActionFocus(')?pick(w,'function hsActionFocus(','function hsUse()'):'';
const lock=w.includes('function fpcClickLock(')?pick(w,'function fpcClickLock(','function fpcInit('):'function fpcClickLock(){return true}';
const fixture=`
const PL={x:0,z:0,y:0,fl:0,ry:0,sg:null},W3={foc:null},old={id:'old',fl:1,x:0,z:-1,y:1.2},fresh={id:'fresh',fl:0,x:0,z:-1,y:1.2},hidden={id:'hidden',fl:0,x:0,z:-.5,y:1.2,vis:()=>false},HS=[old,fresh,hidden];
const hx={mode:'idle',car:null,just:-1000};let HX=hx,picked=false,blocked=false,used=[];W3.foc=old;
const hsPos=h=>h,hsVisible=h=>!h.vis||h.vis(),hsDyn=()=>{},gmBlocked=()=>blocked,gmTodoHS=()=>({}),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),gmUse=id=>used.push(id),sightOut=()=>{},hxPick=()=>picked?fresh:null,fpcCanLock=()=>!blocked,performance={now:()=>1000};
`;
vm.runInNewContext(fixture+world+'\n'+focus+'\n'+lock+`\nhsUse();assert.deepEqual(used,['fresh'],'action must use current location and visible same-floor target');blocked=true;hsUse();assert.equal(used.length,1,'open modal blocks world action');blocked=false;assert.equal(fpcClickLock(1,1),true);picked=true;assert.equal(fpcClickLock(1,1),false,'object click must not lock mouse');picked=false;HX.mode='manip';assert.equal(fpcClickLock(1,1),false,'active drag must not lock');HX.mode='idle';HX.just=950;assert.equal(fpcClickLock(1,1),false,'completed gesture must not capture pointer');`,{assert});
const nf=pick(n,'function navCell(','function navAstar(');
vm.runInNewContext(`const NG={s:.25},clamp=(x,a,b)=>Math.max(a,Math.min(b,x));const G={x0:0,z0:0,w:4,h:3,f:new Uint8Array(12).fill(1)};const navClear=(a,b)=>!(a.x>=.1&&b.x<.1);`+nf+`\nassert.equal(navCell(G,.12,0,0),1,'nearest grid cell lies across wall; use reachable connector');assert.equal(navCell(G,.12,0),0,'grid audit without exact endpoint still works');`,{assert});
console.log('PASS fresh interaction focus, modal input isolation, manual manipulation lock guard and collision-aware grid endpoints');

/* Live PPE prerequisites stay visible when reopening the locker before the row is signed. */
const ppe=pick(read('gear.js'),'function ppeGuideSets(','/* Product illustrations');
vm.runInNewContext(`let MODE='guided',gmWayPpe=null,cur=1;const ST=[{}],SIM={stepI:0},PPERQ={base:[],polveri:[],corrosivi:[]},guided=()=>MODE==='guided',guideState=()=>({cur,L:[{ppeSet:'base'},{},{ppeSet:'polveri'}]});`+ppe+`assert.deepEqual(Array.from(ppeGuideSets()),['base']);cur=2;assert.deepEqual(Array.from(ppeGuideSets()),['base','polveri']);gmWayPpe=['corrosivi'];assert.deepEqual(Array.from(ppeGuideSets()),['corrosivi','base','polveri']);MODE='exam';assert.deepEqual(Array.from(ppeGuideSets()),[]);`,{assert});
/* Cancelling an approach by Escape or touch must not finish a manipulation. */
const hands=read('hands.js'),cancel=pick(hands,'function hxCancel(','/* ---- ogni fotogramma'),keys=pick(hands,'function hxKey(','function hxKeyUp(');
vm.runInNewContext(`const HX={mode:'approach'},hxRelease=()=>{HX.mode='idle'};let prevented=false;`+cancel+keys+`assert.equal(hxCancel('cancel'),true);assert.equal(HX.mode,'idle');HX.mode='approach';assert.equal(hxKey({code:'Escape',preventDefault(){prevented=true}}),true);assert.equal(HX.mode,'idle');assert.equal(prevented,true);`,{assert});
assert.ok(w.includes("hxCancel('pointerlocklost')"),'loss of pointer capture cancels, never commits the manipulation');
console.log('PASS reversible PPE requirements and interrupted object approaches');

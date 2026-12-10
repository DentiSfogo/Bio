/* Stair traversal (owner P0 2026-12-10): the real world.js collide/plMove with keys held, frame by frame (harness shared with regression-walk.js). node sim/test/regression-stairs.js */
const fs=require('fs'),path=require('path'),os=require('os'),D=path.join(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(D,f),'utf8');
/* estrae «function nome(...){...}» o «const nome=...;» dal sorgente di world.js */
function fn(src,name){const i=src.indexOf('function '+name+'(');if(i<0)throw new Error('manca '+name);let j=src.indexOf('{',i),d=0,k=j;for(;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(!d)break}}return src.slice(i,k+1)}
const W=rd('world.js');
const stub=`const $=()=>({classList:{contains:()=>true}});let selEq='HY1',MODE='guided';const HINT={};function audit(){}function contDescr(){return ''}
const FLY=[0,4.5,9,13.5],VIS={},toast=()=>{},V3=(x,y,z)=>({x,y,z});`;
const world=`const PL={x:15.4,z:10.4,fl:0,y:0,ry:0,pt:0,st:null,ss:0,eye:1.68,bob:0,mv:0,sg:null,lift:null,lock:0};
const KEYS={},NAV={},STAIRS=[],W3={joy:{x:0,y:0},t:0,stw:0};const AISLE=3.85,HUBS=[[-16,3.85],[-14.4,3.95],[-14.6,3.85],[-16,3.85]];
`+W.match(/const MOVE=\{[^}]*\};/)[0]+'const FPC={hintT:-99,inDy:0,inDp:0};'+(typeof acL==='undefined'&&!/const acL=/.test(stub)?'const acL=(it,de)=>de;':'')+
 ['buildNav','collide','roomOf','plMove','moveNoRunHint','fpLook'].map(n=>fn(W,n)).join('\n');
const code=rd('i18n.js')+rd('engine.js')+rd('steps.js')+rd('dcs.js')+stub+rd('guide.js')+rd('field.js')+world+
 ';buildNav();module.exports={PL,KEYS,NAV,STAIRS,FLD,E,plMove,collide,roomOf,AISLE,HUBS,FLY}';
const tmp=path.join(os.tmpdir(),'pharmasim-walk-'+process.pid+'.js');fs.writeFileSync(tmp,code);const S=require(tmp);fs.unlinkSync(tmp);
const {PL,KEYS,NAV,STAIRS,FLD,plMove,collide,roomOf,FLY}=S;
let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL',m)}else console.log('ok  ',m)};
S.FLD.on=false;FLD.cart=[];
const DT=1/30,wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
const place=(x,z,fl)=>{PL.x=x;PL.z=z;PL.fl=fl;PL.y=FLY[fl];PL.st=null;PL.ss=0;PL.lift=null;PL.lock=0;for(const k in KEYS)delete KEYS[k]};
const face=(x,z)=>{PL.ry=Math.atan2(-(x-PL.x),-(z-PL.z))};
/* tiene premuto W guardando verso (x,z) (come chi gira la testa col mouse e cammina) finché pred() o scade il tempo;
   restituisce i secondi di immobilità più lunghi con W premuto */
function walk(x,z,pred,maxS,o){o=o||{};let still=0,worst=0,t=0,px=PL.x,pz=PL.z,py=PL.y,pst=PL.st,pfl=PL.fl;KEYS.KeyW=1;if(o.shift)KEYS.ShiftLeft=1;
 while(t<maxS&&!pred()){if(!o.fixed)face(x,z);plMove(DT);t+=DT;
  if(Math.hypot(PL.x-px,PL.z-pz)<.002&&Math.abs(PL.y-py)<.002&&PL.st===pst&&PL.fl===pfl)still+=DT;else{still=0;px=PL.x;pz=PL.z;py=PL.y;pst=PL.st;pfl=PL.fl}worst=Math.max(worst,still)}
 delete KEYS.KeyW;delete KEYS.ShiftLeft;return {t,worst}}
const near=(x,z,r)=>()=>Math.hypot(PL.x-x,PL.z-z)<(r||.35);

const free=(x,z,fl)=>{const c=collide(x,z,fl);return Math.hypot(c[0]-x,c[1]-z)<.02};

/* ---- owner P0 (playtest 2026-12-10, "staircases are difficult to traverse"): no precise walking path needed ----
   a) the whole visible flight width can be entered (lateral offset up to 0.85 m, i.e. the stair half-width 0.62 + body radius),
      looking straight along the flight, without first being stopped by the flight's collider (no invisible wall at the first step);
   b) arriving at an angle (35 degrees off the axis) also enters;
   c) on the flight, looking 60 degrees to the side while holding W still climbs at >= 80 % of the straight pace;
   d) 20 up/down cycles per flight with alternating offsets: always arrives, never still > 1 s with W held. */
const tStraight={};
for(const S0 of STAIRS){const tag='flight '+(S0.f+1);
 let miss=[],tested=0;for(const dx of[-.85,-.7,-.6,.6,.7,.85]){for(const [fl,z0,tz,goal] of[[S0.f,S0.za-S0.dir*.36,S0.zb+S0.dir*1.2,S0.f+1],[S0.f+1,S0.zb+S0.dir*.6,S0.za-S0.dir*1.2,S0.f]]){
  place(S0.sx+dx,z0,fl);if(!free(PL.x,PL.z,fl))continue;tested++;PL.ry=Math.atan2(0,fl===S0.f?-S0.dir:S0.dir);const w=walk(0,0,()=>PL.fl===goal&&PL.st==null,25,{fixed:true});
  if(PL.fl!==goal||w.worst>1)miss.push((fl===S0.f?'up ':'down ')+dx+(w.worst>1?' still '+w.worst.toFixed(1)+'s':''))}}
 ok(tested>=3&&!miss.length,tag+': entered across the full width from the landing, offsets 0.6-0.85 m, straight look ('+tested+' starts; '+(miss.length?'FAILED: '+miss.join(', '):'all entered')+')');
 miss=[];for(const side of[-1,1]){const a=side*35*Math.PI/180;place(S0.sx-side*Math.sin(a)*1.6*S0.dir,S0.za-S0.dir*1.6,S0.f);if(!free(PL.x,PL.z,S0.f)){continue}
  PL.ry=Math.atan2(0,-S0.dir)+(S0.dir>0?-a:a);const w=walk(0,0,()=>PL.st!=null||PL.fl===S0.f+1,6,{fixed:true});if(PL.st==null&&PL.fl!==S0.f+1)miss.push(side)}
 ok(!miss.length,tag+': entered when arriving 35 degrees off the axis'+(miss.length?' (FAILED side '+miss.join(',')+')':''));
 place(S0.sx,S0.za-S0.dir*.5,S0.f);PL.ry=Math.atan2(0,-S0.dir);let w=walk(0,0,()=>PL.st!=null,5,{fixed:true});const ss0=PL.ss;w=walk(0,0,()=>false,1,{fixed:true});const straight=PL.ss-ss0;
 place(S0.sx,S0.za-S0.dir*.5,S0.f);PL.ry=Math.atan2(0,-S0.dir);walk(0,0,()=>PL.st!=null,5,{fixed:true});const ss1=PL.ss;PL.ry+=Math.PI/3;walk(0,0,()=>false,1,{fixed:true});const side=PL.ss-ss1;
 ok(straight>0&&side>=.8*straight,tag+': looking 60 degrees aside still climbs ('+(100*side/straight).toFixed(0)+' % of straight)');
 let bad2=0,worst=0;for(let c=0;c<20;c++){const dx=[0,.4,-.4,.8,-.8][c%5];
  place(S0.sx+dx,S0.za-S0.dir*1.2,S0.f);PL.ry=Math.atan2(0,-S0.dir);let r=walk(0,0,()=>PL.fl===S0.f+1&&PL.st==null,25,{fixed:true});worst=Math.max(worst,r.worst);if(PL.fl!==S0.f+1){bad2++;continue}
  walk(0,0,()=>false,.4,{fixed:true});PL.ry=Math.atan2(0,S0.dir);r=walk(0,0,()=>PL.fl===S0.f&&PL.st==null,25,{fixed:true});worst=Math.max(worst,r.worst);if(PL.fl!==S0.f)bad2++}
 ok(!bad2&&worst<=1,tag+': 20 up/down cycles with offsets 0..0.8 m ('+bad2+' failed, longest stand-still with W '+worst.toFixed(2)+' s)')}
console.log(bad?'\nFAILED '+bad:'\nALL OK');process.exit(bad?1:0);

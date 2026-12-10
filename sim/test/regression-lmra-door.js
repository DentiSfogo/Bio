/* P0 (owner 2026-12-10): the LMRA card covered the view because corp.js cpTick opened it by itself on entering production and again every 15 s.
   Now: nothing opens by itself; door post hotspot "LMRA durchführen" (E, lmra:door) in the corridor, objective points to it while the review is owed in
   production, and the existing gate cpRequireEntryReview opens the card when equipment is used first (legacy plant panels and WB-101 booth hotspots). */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=fs.existsSync(path.join(__dirname,'corp.js'))?__dirname:path.resolve(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(dir,f),'utf8');
const corp=rd('corp.js'),game=rd('wb101-game.js'),inter=rd('interact.js'),world=rd('world.js');
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a+' .. '+b);return s.slice(i,j)};
/* 1. static: no automatic opener left in cpTick, no timer re-open */
const tick=cut(corp,'function cpTick(){','{const p0=worldPost;');
assert.ok(!/cpLmra\(\)/.test(tick),'cpTick never opens the LMRA card');assert.ok(!/lmraWait|lmraBack/.test(tick),'no timed re-open');
/* 2. behaviour of the real corp.js pieces */
const seg=cut(corp,'function cpEntryReviewDue(','function cpTick(){');
const rects=[],circs=[];for(const m of world.matchAll(/\br\(0,(-?[\d.]+),(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)\)/g)){const v=m.slice(1).map(Number);rects.push([Math.min(v[0],v[2]),Math.min(v[1],v[3]),Math.max(v[0],v[2]),Math.max(v[1],v[3])])}
for(const m of world.matchAll(/\bc\(0,(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)\)/g))circs.push(m.slice(1).map(Number));
const fx=`const GM={started:true,over:false},PL={sg:null,lift:null,fl:0,x:5,z:3,ry:0},CP={lmra:false,lmraPend:false,lmraAt:0,lmraWait:15000,paNext:1e9},VIEW='fp';let room='prod',blocked=false,opens=0,now=0;
const roomOf=()=>room,gmBlocked=()=>blocked,performance={now:()=>now},acL=(it,de)=>de,sfx=()=>{};
const cpLmra=()=>{opens++;CP.lmra=true;CP.lmraPend=true;CP.lmraAt=now;blocked=true};
const HS=[],HSI={},NAV=[{c:[]}],made=[];const THREE={Group:function(){}};const scene={add:()=>{}};const sm=()=>0,bx=(...a)=>made.push(['bx',a[4],a[6]]),plane=(...a)=>made.push(['plane']),signTex=t=>t;
let worldInit=function(){};let gmUse=function(id){gmUse.legacy=id};let gmVerb=function(id){return 'legacy'};`;
const ctx={console};vm.createContext(ctx);
const post=cut(inter,'/* LMRA door post','/* LMRA (owner P0): the objective points');
vm.runInContext(fx+seg+post+`;worldInit();this.T={cpTick:()=>{},due:cpEntryReviewDue,req:cpRequireEntryReview,owed:cpLmraOwed,obj:cpLmraObjective,use:id=>gmUse(id),verb:id=>gmVerb(id),HSI,NAV,made,PL,CP,POST:CP_POST,set:o=>{if('room' in o)room=o.room;if('blocked' in o)blocked=o.blocked;if('now' in o)now=o.now},opens:()=>opens,gm:GM,legacy:()=>gmUse.legacy}`,ctx);
const T=ctx.T,h=T.HSI['lmra:door'];assert.ok(h,'hotspot lmra:door exists');
assert.equal(h.lbl(),'LMRA durchführen');assert.equal(T.verb('lmra:door'),'LMRA durchführen');assert.equal(T.verb('x:y'),'legacy','other verbs untouched');
/* post: in the corridor (visible before entering), on free floor, with a collider */
assert.ok(T.POST.z>4.7&&T.POST.z<7.5,'post stands in the corridor');
for(const q of rects)assert.ok(!(T.POST.x>q[0]-.45&&T.POST.x<q[2]+.45&&T.POST.z>q[1]-.45&&T.POST.z<q[3]+.45),'post clear of wall/furniture rect '+q);
for(const c of circs)assert.ok(Math.hypot(T.POST.x-c[0],T.POST.z-c[1])>c[2]+.45,'post clear of circle '+c);
assert.deepEqual(Array.from(T.NAV[0].c[0]),[T.POST.x,T.POST.z,.16],'collider registered');
/* owed -> visible; nothing opens by itself however long the player stays in production */
T.set({room:'prod',now:1e6});assert.equal(T.owed(),true);assert.equal(h.vis(),true);
for(let i=1;i<=200;i++){T.set({now:1e6+i*1000});}assert.equal(T.opens(),0,'no timer opens the card');
/* objective points to the post only in production while owed */
const o=T.obj();assert.ok(o&&o.k==='go'&&o.h===h&&/LMRA/.test(o.title),'objective: LMRA durchführen');
T.set({room:'corr'});assert.equal(T.obj(),null,'not in production: normal objective');T.set({room:'prod',blocked:true});assert.equal(T.obj(),null,'card open: no objective override');T.set({blocked:false});
/* gate: equipment first opens the card (existing behaviour) */
assert.equal(T.req(),true);assert.equal(T.opens(),1);T.set({blocked:false});
/* door use opens the card (E); done review hides the hotspot and the objective */
T.CP.lmra=false;T.CP.lmraPend=false;T.set({blocked:false});T.use('lmra:door');assert.equal(T.opens(),2,'E at the post opens the card');
T.use('other:id');assert.equal(T.legacy(),'other:id','other ids go to the legacy use');
T.CP.lmraPend=false;T.set({blocked:false});assert.equal(T.owed(),false);assert.equal(h.vis(),false,'answered: marker gone');assert.equal(T.obj(),null);assert.equal(T.req(),false,'answered: equipment free');
/* exam: no review owed (cpArm sets lmra for exam) */
T.CP.lmra=true;assert.equal(T.owed(),false);
/* 3. interact.js: the legacy objective wrapper asks cpLmraObjective first */
assert.ok(/uxObjective=function\(\)\{const o=typeof cpLmraObjective==='function'\?cpLmraObjective\(\):null;return o\|\|ob0\.apply/.test(inter),'legacy objective wrapper');
/* 4. WB-101: marker for guided + PPE done + owed, gate on wb: use, door use, objective */
const wvis=cut(game,'const hv0=hsVisible;','const hs0=hsSpot'),wuse=cut(game,"{const gu0=gmUse;gmUse=function(id){",'return gu0.apply(this,arguments)}}')+'return gu0.apply(this,arguments)}}';
const gx=`let hsVisible=h=>!h.vis||h.vis();const WBG={on:true,pose:false};let SN={mode:'guided',flags:{ppe:true}};const wbgSn=()=>SN,wbgSightBlocked=()=>false,WBE={on:false};let owed=true,cpOpen=0,gateHit=0,blocked=false,gated=false,used=[];
const cpLmraOwed=()=>owed,gmBlocked=()=>blocked,cpLmra=()=>cpOpen++,cpRequireEntryReview=()=>{gateHit++;return gated};const wbgUse=id=>{used.push(id);return true};let gmUse=function(id){used.push('legacy:'+id)};`;
const c2={};vm.createContext(c2);vm.runInContext(gx+wvis+wuse+';this.W={hv:()=>hsVisible,use:id=>gmUse(id),set:(o)=>{if(o.sn!==undefined)SN=o.sn;if(o.owed!==undefined)owed=o.owed;if(o.gated!==undefined)gated=o.gated},st:()=>({cpOpen,gateHit,used:JSON.stringify(used)})}',c2);
const W=c2.W,lm={id:'lmra:door',vis:()=>true};
assert.equal(W.hv()(lm),true,'guided, PPE done, owed: marker');W.set({sn:{mode:'guided',flags:{ppe:false}}});assert.equal(W.hv()(lm),false,'before PPE: no marker');
W.set({sn:{mode:'exam',flags:{ppe:true}}});assert.equal(W.hv()(lm),false,'exam: no marker');W.set({sn:{mode:'guided',flags:{ppe:true}},owed:false});assert.equal(W.hv()(lm),false,'done: no marker');W.set({owed:true});
W.use('lmra:door');assert.equal(W.st().cpOpen,1,'WB-101 door use opens the card');
W.set({gated:true});W.use('wb:terminal');assert.equal(W.st().used,'[]','owed review: booth hotspot is gated, no WB command');assert.equal(W.st().gateHit,1);
W.set({gated:false});W.use('wb:terminal');assert.equal(W.st().used,'["wb:terminal"]','review done: booth hotspot works');
W.use('npc:trainer');assert.ok(/npc:trainer/.test(W.st().used),'non-equipment ids are not gated');
assert.ok(/cpLmraObjective\(\):null;if\(o\)return o\}/.test(game),'WB-101 objective: LMRA first once PPE is done');
console.log('PASS lmra-door (no auto-open, door post, objective, equipment gate, WB-101)');

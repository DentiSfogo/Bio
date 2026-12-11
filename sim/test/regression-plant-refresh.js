/* P0 (browser-wb1-criteria on a49edaf): an open equipment panel must follow model changes that happen without a player action
   (the simulated colleague completes the second check in the background). The real frame-loop hook from sim/plantui.js is cut out
   and run with stubs: it calls puTick about 4x per second of frame time while a panel card is open, never when no panel is open. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'../plantui.js'),'utf8');
const m=src.match(/ if\(typeof worldPost==='function'\)\{const wpP=worldPost;[^\n]*/);
let fail=0;const ok=(c,msg)=>{console.log((c?'ok   ':'FAIL ')+msg);if(!c)fail++};
ok(!!m,'frame-loop refresh hook present in sim/plantui.js');
if(m){
 const card={hidden:false},marker={dataset:{puEq:'WB1'}};let ticks=0,posts=0;
 const ctx={PUI:{},console,puTick:()=>{ticks++},worldPost:()=>{posts++},
  $:sel=>sel==='#card'?card:sel==='#card [data-pu-eq]'?(card.hidden?null:marker):null};
 vm.createContext(ctx);vm.runInContext(m[0]+';this.wp=worldPost;',ctx);
 for(let i=0;i<60;i++)ctx.wp(1/60);
 ok(posts===60,'the original worldPost still runs every frame ('+posts+')');
 ok(ticks>=3&&ticks<=5,'panel open: about 4 signature checks per second of frame time ('+ticks+')');
 card.hidden=true;ticks=0;for(let i=0;i<60;i++)ctx.wp(1/60);
 ok(ticks===0,'no panel open: no checks');
}
console.log(fail?'\nFAILED '+fail:'\nALL OK');process.exit(fail?1:0);

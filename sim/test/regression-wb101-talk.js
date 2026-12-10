/* P0 slice 3: "talk to Alex" in a WB-101 guided session. Root cause: the WB-101 hotspot whitelist (hsVisible wrapper in wb101-game.js) hid every hotspot
   except wb:/wbe:/ppe/npc:op2, so npc:trainer existed in HSI but never became visible/focusable. Now: guided = Alex can be addressed (current step from the
   WB-101 state, "Nochmals erklären" -> forced instructor intent), exam = silent observer (no hotspot, no hint), line of sight and walking rules still apply.
   Also pins the QA tool to read the NPC table through SIMDBG (modules are not page globals). */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=fs.existsSync(path.join(__dirname,'wb101-game.js'))?__dirname:path.resolve(__dirname,'..');
const game=fs.readFileSync(path.join(dir,'wb101-game.js'),'utf8');
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a+' .. '+b);return s.slice(i,j)};
const vis=cut(game,'const hv0=hsVisible;','const hs0=hsSpot');
const alex=cut(game,'function wbgAlexCard(','/* The booth packs plate');
assert.ok(/case 'npc:trainer':wbgAlexCard\(\)/.test(game),'wbgUse routes npc:trainer');
assert.ok(/'npc:trainer':'Alex ansprechen'/.test(game),'verb label');
assert.ok(!/Math\.random|Date\.now|setTimeout|setInterval/.test(alex),'no wall clock / random in the Alex talk code');
const fx=`let hsVisible=h=>!h.vis||h.vis();const WBG={on:true,pose:false,now:{key:'viewLabel',title:'Etikett ansehen',hint:'Gebinde prüfen',alex:'Schau dir das Etikett an.',target:'wb:supply',exam:false}};
const WBE={on:false};let SN={mode:'guided'};const wbgSn=()=>SN;let BLOCK=false;const wbgSightBlocked=()=>BLOCK;const wbgNow=()=>WBG.now;
const esc=s=>String(s);const cards=[];const card=o=>cards.push(o);const emits=[];const wbAlexEmit=(sn,i,t,o)=>{emits.push({i,t,o});return {intent:i}};
`;
const ctx={};vm.createContext(ctx);
vm.runInContext(fx+vis+alex+';this.T={hv:()=>hsVisible,card:wbgAlexCard,ask:wbgAlexAsk,set:(m,b)=>{SN=m?{mode:m}:null;BLOCK=!!b},cards,emits}',ctx);
const T=ctx.T;
const trainer=(v)=>({id:'npc:trainer',vis:()=>v});
/* guided: visible when she stands (hv0 true), hidden while she walks (vis false) or behind a wall */
T.set('guided',false);assert.equal(T.hv()(trainer(true)),true,'guided + standing: the hotspot shows');
assert.equal(T.hv()(trainer(false)),false,'walking / hidden NPC: no hotspot');
T.set('guided',true);assert.equal(T.hv()(trainer(true)),false,'no marker through a wall');
T.set('exam',false);assert.equal(T.hv()(trainer(true)),false,'exam: Alex is a silent observer, no hotspot');
T.set(null,false);assert.equal(T.hv()(trainer(true)),false,'no WB-101 session state: hidden');
/* the other whitelist rules are unchanged */
T.set('guided',false);assert.equal(T.hv()({id:'npc:isp',vis:()=>true}),false,'legacy NPCs stay hidden');assert.equal(T.hv()({id:'wb:terminal'}),true);
/* card + repeat */
T.set('guided',false);T.card();assert.equal(T.cards.length,1);const c=T.cards[0];assert.ok(/simuliert/.test(c.title),'labelled simuliert');assert.ok(/Etikett ansehen/.test(c.body)&&/Schau dir das Etikett an/.test(c.body),'current step text from the WB-101 state');
assert.ok(!/ß/.test(JSON.stringify(c)),'no sharp s');const b=c.btns.find(x=>x.fn);b.fn();assert.equal(T.emits.length,1);
assert.equal(T.emits[0].i,'demonstrate');assert.equal(T.emits[0].t,'wb:supply');assert.equal(T.emits[0].o.force,true);assert.equal(T.emits[0].o.say,'wb_viewLabel');assert.equal(T.emits[0].o.reason,'asked');
T.set('exam',false);const n0=T.cards.length;T.card();assert.equal(T.cards.length,n0,'exam: no card');assert.equal(T.ask(),null);assert.equal(T.emits.length,1,'exam: no intent');
/* QA tool: reads NPC through SIMDBG, never as a page global */
const tool=fs.readFileSync(path.join(dir,'..','tools','qa','p0-baseline.js'),'utf8');
assert.ok(!/typeof NPC\b/.test(tool),'p0-baseline reads NPC via SIMDBG.NPC');
console.log('PASS wb101-talk (Alex hotspot guided/exam, card, repeat intent, QA tool NPC access)');

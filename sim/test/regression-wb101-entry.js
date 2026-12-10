/* WB-101 entrance + gowning + Garderobe door regression (sim/wb101-game.js, sections "Entrance and gowning core" and "entrance glue"):
   badge, fixed gowning order (order errors are NOT taken, counted, with a reason), the controller 'ppe' command only after the last item,
   the PPE interlock door (locked / closed / opening / open / closing + collider), attempts to pass, exam neutrality, persistence, determinism.
   Executed from the real source.                                                        node sim/test/regression-wb101-entry.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const D=path.join(__dirname,'..'),rd=f=>fs.readFileSync(path.join(D,f),'utf8');
const g=rd('wb101-game.js'),cut=(a,b)=>{const i=g.indexOf(a),j=g.indexOf(b,i);assert(i>=0&&j>i,'marker '+a);return g.slice(i,j)};
const code=cut('const WBE_ITEMS=','/* ---------- objective: HUD dock');
const bus={h:{},on(n,f){(bus.h[n]=bus.h[n]||[]).push(f)},emit(n,p){for(const f of bus.h[n]||[])f(p)}};
const L={toast:[],emit:[],cue:[],cmd:[],sfx:[],door:[]};
const ctx={console,BIO:bus,WBG:{pose:null,on:true},PL:{x:10.4,z:6.1,fl:0,st:null,lift:false},NAV:[{r:[]}],FLD:{ppe:{}},HS:[],HSI:{},
 toast:t=>L.toast.push(t),wbEmit:(n,p)=>L.emit.push([n,p]),wbCue:(n,d,e,sn)=>{L.cue.push([n,d])},wbgSaveGame(){},esc:x=>x,wbgT:x=>String(x),
 sndPlay:(n)=>{L.sfx.push(n);return true},aPlay:k=>{L.sfx.push('a:'+k)},wbgCmd:c=>ctx.S?ctx.S.apply(Object.assign({origin:'world'},c)):null};
vm.createContext(ctx);vm.runInContext(rd('wb101.js')+';this.X={wb101Create}',ctx);
const X=ctx.X;let n=0;const ok=(name,fn)=>{fn();n++;console.log('  ok  '+name)};
bus.on('door:state',o=>L.door.push(o));
vm.runInContext(code+';this.E={WBE,WBE_ITEMS,WBE_POS,wbeCreate,wbeDo,wbeTick,wbeStart,wbeStop,wbgKey,wbeDoorCreate,wbeDoorStep,wbeDoorOpen,wbDoorState,wbeRowText,wbeLogHtml};',ctx);
const E=ctx.E;
vm.runInContext("wbSnap=()=>S.snapshot()",ctx);
function session(mode){const S=X.wb101Create({mode,scenario:'normal'});ctx.S=S;for(const k in L)L[k].length=0;vm.runInContext('WBE.S=null;WBE.on=false;WBE.D=null;WBE.rect=null',ctx);ctx.NAV[0].r.length=0;
 Object.assign(ctx.PL,{x:10.4,z:6.1,fl:0,st:null,lift:false});const sn=S.snapshot();E.wbeStart(sn,null);return {S,tick(k){for(let i=0;i<(k||1);i++)S.step(1)},sn:()=>S.snapshot(),take:i=>E.wbeDo({action:'take',item:i}),badge:()=>E.wbeDo({action:'badge'}),at(x,z){ctx.PL.x=x;ctx.PL.z=z},frame(){E.wbeTick(S.snapshot())}}}
const deepEq=(a,b,m)=>assert.equal(JSON.stringify(a),JSON.stringify(b),m);
const ORDER=['tuta','scarpe','casco','occhiali','guanti'];

ok('order of the gowning items and the real props: coverall, shoes, helmet, glasses, gloves (locker hotspot "ppe")',()=>{assert.equal(JSON.stringify(E.WBE_ITEMS.map(i=>i.k)),JSON.stringify(ORDER));assert.equal(E.WBE_ITEMS[4].hs,'ppe');for(const k of['badge',...ORDER.slice(0,4)])assert(E.WBE_POS[k].length===3&&E.WBE_POS[k].every(Number.isFinite),k)});
ok('guided: no badge, no item (badge_required, counted, not taken); the badge itself is accepted once',()=>{const R=session('guided');const r=R.take('tuta');deepEq([r.accepted,r.outcome],[false,'badge_required']);assert(/Ausweis/.test(r.reason));
 assert.equal(E.WBE.S.has('tuta'),false);assert.equal(E.WBE.S.score().badgeErrors,1);assert.equal(R.badge().accepted,true);assert.equal(R.badge().outcome,'already');assert.equal(E.WBE.S.score().events,2)});
ok('wrong order: the item is not taken, interlock buzz + reason naming the next item (guided), counted',()=>{const R=session('guided');R.badge();const r=R.take('casco');deepEq([r.accepted,r.outcome],[false,'wrong_order']);
 assert.equal(r.reason,'Falsche Reihenfolge. Zuerst: Overall.');assert.equal(E.WBE.S.has('casco'),false);assert.equal(E.WBE.S.score().orderErrors,1);assert(L.sfx.includes('interlock_buzz'));
 assert.equal(L.toast[L.toast.length-1],r.reason);assert(L.cue.some(c=>c[0]==='entry:denied'&&c[1].reason==='wrong_order'&&c[1].item==='casco'));
 R.take('tuta');R.take('occhiali');assert.equal(E.WBE.S.score().orderErrors,2);assert.equal(E.WBE.S.snapshot().next,'scarpe')});
ok('exam: neutral reasons (no hint which item is next), errors counted and flagged scored',()=>{const R=session('exam');R.badge();const r=R.take('guanti');assert.equal(r.reason,'Falsche Reihenfolge.');assert(!/Overall/.test(r.reason));
 const g2=E.wbeDo({action:'gate',where:'out'});assert.equal(g2.reason,'Interlock: Ausgang gesperrt. PSA unvollständig.');assert.equal(g2.rec.missing,null);const sc=E.WBE.S.score();deepEq([sc.orderErrors,sc.gateDenials,sc.errors,sc.scored],[1,1,2,true]);
 assert(!L.toast.some(t=>/angelegt|akzeptiert/.test(t)),'no accepted-feedback toast in the exam')});
ok('full sequence: five items in order, controller ppe command sent exactly once, after the last item, Batch Record event is the controller\'s',()=>{const R=session('guided');R.badge();ORDER.forEach((k,i)=>{assert.equal(R.sn().flags.ppe,false,'before '+k);const r=R.take(k);assert.equal(r.accepted,true);assert.equal(!!r.complete,i===4)});
 assert.equal(R.sn().flags.ppe,true);assert.equal(R.sn().hint,'hood');deepEq(R.S.eventsSince(0).map(e=>e.action),['ppe'],'one controller event: ppe');
 deepEq(ORDER.map(k=>ctx.FLD.ppe[k]),[true,true,true,true,true]);const gown=L.cue.filter(c=>c[0]==='operator:gown');deepEq(gown.map(c=>c[1].item),ORDER);assert.equal(gown[4][1].complete,true);
 assert.equal(L.cue.filter(c=>c[0]==='operator:badge').length,1);deepEq(L.emit.filter(e=>e[0]==='wb101:entry').map(e=>e[1].action+':'+e[1].accepted),['badge:true',...ORDER.map(()=>'take:true')]);
 deepEq(L.sfx.filter(x=>x!=='interlock_buzz'),['scanner_chirp','a:zipfab','a:powder','a:helmet','a:glass','a:door'])});
ok('repeats are silent: item already worn, unknown item, badge twice: no log, no buzz, no toast',()=>{const R=session('guided');R.badge();R.take('tuta');const k=L.toast.length,ev=E.WBE.S.score().events;R.take('tuta');R.badge();E.wbeDo({action:'take',item:'bogus'});assert.equal(E.WBE.S.score().events,ev);assert.equal(L.toast.length,k);assert(!L.sfx.includes('interlock_buzz'))});
ok('gate logic F06: leaving with items missing is denied with the missing list; debounced 3.0 s; open when complete',()=>{const R=session('guided');R.badge();R.take('tuta');R.take('scarpe');
 const a=E.wbeDo({action:'gate',where:'out'});assert.equal(a.accepted,false);assert.equal(a.reason,'Interlock: Ausgang gesperrt. Es fehlt: Helm, Schutzbrille, Handschuhe.');deepEq(Array.from(a.rec.missing),['casco','occhiali','guanti']);
 R.tick(29);assert.equal(E.wbeDo({action:'gate',where:'out'}).debounced,true);const sc0=E.WBE.S.score().gateDenials;assert.equal(sc0,1,'debounced inside 3.0 s');
 R.tick(2);E.wbeDo({action:'gate',where:'out'});assert.equal(E.WBE.S.score().gateDenials,2);R.take('casco');R.take('occhiali');R.take('guanti');const o=E.wbeDo({action:'gate',where:'out'});assert.deepEqual([o.accepted,o.outcome,!!o.silent],[true,'open',true],'silent open');assert.equal(E.WBE.S.score().gateDenials,2)});
ok('gate in: without badge denied (counted as badge error), with badge silent',()=>{const R=session('guided');const a=E.wbeDo({action:'gate',where:'in'});deepEq([a.accepted,a.outcome],[false,'badge_required']);R.tick(31);R.badge();assert.equal(E.wbeDo({action:'gate',where:'in'}).outcome,'open');assert.equal(E.WBE.S.score().badgeErrors,1)});
ok('steps for objective/Alex: badge, tuta, scarpe, casco, occhiali, guanti, then the controller hint; exam follows the same keys',()=>{const R=session('guided');const seq=[E.wbgKey(R.sn())];R.badge();seq.push(E.wbgKey(R.sn()));for(const k of ORDER){R.take(k);seq.push(E.wbgKey(R.sn()))}
 deepEq(seq,['badge','tuta','scarpe','casco','occhiali','guanti','hood']);vm.runInContext('WBE.on=false',ctx);assert.equal(E.wbgKey(R.sn()),'hood')});

/* ---- door ---- */
const near=(D,tick,dist,side,badge,done)=>E.wbeDoorStep(D,{tick,dist,side,badge,done});
ok('door state machine: locked (badge) -> closed/opening/open when unlocked and approached -> closing -> closed -> locked (ppe) from inside',()=>{const D=E.wbeDoorCreate();deepEq([D.state,D.reason],['locked','badge']);
 assert.equal(near(D,1,1.0,'out',false,false),null);deepEq([D.state,D.reason],['locked','badge']);assert.equal(near(D,2,5,'out',true,false),'closed');assert.equal(near(D,3,1.5,'out',true,false),'opening');
 assert.equal(E.wbeDoorOpen(D),0);near(D,6,1.5,'out',true,false);assert(E.wbeDoorOpen(D)>0&&E.wbeDoorOpen(D)<1);assert.equal(near(D,9,1.0,'in',true,false),'open','lock is not re-evaluated while the leaf is moving or open (nobody is locked in the doorway)');assert.equal(E.wbeDoorOpen(D),1);
 assert.equal(near(D,10,1.9,'in',true,false),null);assert.equal(near(D,11,2.2,'in',true,false),'closing');near(D,15,2.5,'in',true,false);assert.equal(E.wbeDoorOpen(D),.5);assert.equal(near(D,19,2.5,'in',true,false),'closed');
 assert.equal(near(D,20,2.5,'in',true,false),'locked');assert.equal(D.reason,'ppe');assert.equal(near(D,21,1.0,'in',true,false),null,'locked: stays shut when approached');assert.equal(near(D,22,1.0,'in',true,true),'opening','unlocked once PPE is complete');
 assert.equal(near(D,23,1.0,'in',true,true),null)});
ok('door: walking back to a closing leaf re-opens it',()=>{const D=E.wbeDoorCreate();near(D,1,5,'out',true,true);near(D,2,1.0,'out',true,true);near(D,9,1.0,'out',true,true);assert.equal(D.state,'open');near(D,10,2.3,'out',true,true);assert.equal(D.state,'closing');assert.equal(near(D,12,1.0,'out',true,true),'opening')});
ok('door collider follows the state; door:state events carry id/state/locked/reason/open/tick; start emits locked',()=>{const R=session('guided');deepEq([L.door[0].id,L.door[0].state,L.door[0].locked,L.door[0].reason],['spog','locked',true,'badge']);
 assert.equal(ctx.NAV[0].r.length,1);deepEq(Array.from(ctx.NAV[0].r[0]),[13.85,8.15,15.35,8.25]);R.at(14.6,6.0);R.tick(1);R.frame();assert.equal(E.wbDoorState().state,'locked');assert.equal(ctx.NAV[0].r.length,1);
 R.badge();R.tick(1);R.frame();assert.equal(E.wbDoorState().state,'closed',L.door.map(d=>d.state).join());R.at(14.6,7.5);R.tick(1);R.frame();assert.equal(E.wbDoorState().state,'opening');assert.equal(ctx.NAV[0].r.length,1,'closed while opening');
 R.tick(7);R.frame();assert.equal(E.wbDoorState().state,'open');assert.equal(ctx.NAV[0].r.length,0,'collider removed');R.at(14.6,10.6);R.tick(1);R.frame();assert.equal(E.wbDoorState().state,'closing');R.tick(9);R.frame();assert.equal(E.wbDoorState().state,'closed');R.tick(1);R.frame();
 deepEq([E.wbDoorState().state,E.wbDoorState().reason],['locked','ppe']);assert.equal(ctx.NAV[0].r.length,1,'closed behind the player; locked until the PPE is complete');
 const st=L.door.map(d=>d.state);deepEq(st,['locked','closed','opening','open','closing','closed','locked']);for(const d of L.door)assert(['id','state','locked','reason','open','tick','t'].every(k=>k in d),'door:state fields')});
ok('World door leaf wiring: every door:state drives gmpDoorSet(spog) (locked/closed/closing -> 0, opening/open -> 1); World\'s collider is the only one; fallback rect without it',()=>{
 const calls=[];ctx.gmpDoorSet=(id,f)=>{calls.push([id,f]);return true};ctx.GMPDOOR={spog:{}};
 const R=session('guided');R.at(14.6,6.0);R.tick(1);R.frame();R.badge();R.tick(1);R.frame();R.at(14.6,7.5);R.tick(1);R.frame();R.tick(7);R.frame();R.at(14.6,10.6);R.tick(1);R.frame();R.tick(9);R.frame();R.tick(1);R.frame();
 deepEq(L.door.map(d=>d.state),['locked','closed','opening','open','closing','closed','locked']);deepEq(calls,[['spog',0],['spog',0],['spog',1],['spog',1],['spog',0],['spog',0],['spog',0]]);
 assert.equal(ctx.NAV[0].r.length,0,'no second collider next to World\'s');
 E.wbeStop();assert.deepEqual(calls[calls.length-1],['spog',1],'leaving the session restores the default: open');
 /* fallback: no World door -> own rect, no leaf calls */
 delete ctx.GMPDOOR;delete ctx.gmpDoorSet;calls.length=0;session('guided');assert.equal(ctx.NAV[0].r.length,1);assert.equal(calls.length,0);
 /* GMPDOOR present but the leaf was not built (gmpDoorSet would return false): rect stays the fallback */
 ctx.GMPDOOR={};ctx.gmpDoorSet=()=>false;session('guided');assert.equal(ctx.NAV[0].r.length,1);delete ctx.GMPDOOR;delete ctx.gmpDoorSet});
ok('touching the locked leaf is an attempt: hall side without badge, Garderobe side with items missing; standing at the reader is not',()=>{const R=session('guided');R.at(13.9,7.6);R.tick(1);R.frame();assert.equal(E.WBE.S.score().errors,0,'reader spot is no attempt');
 R.at(14.6,7.85);R.tick(1);R.frame();assert.equal(E.WBE.S.score().badgeErrors,1);assert(L.sfx.includes('interlock_buzz'));R.frame();assert.equal(E.WBE.S.score().badgeErrors,1,'debounced');
 R.tick(31);R.badge();E.WBE.D.state='locked';E.WBE.D.reason='ppe';R.at(14.6,8.55);R.tick(31);R.frame();assert.equal(E.WBE.S.score().gateDenials,1);assert(/Es fehlt: Overall/.test(L.toast[L.toast.length-1]),L.toast[L.toast.length-1])});
ok('PPE complete unlocks the door from inside; stop (end/drop) removes the collider and opens the leaf',()=>{const R=session('guided');R.badge();ORDER.forEach(k=>R.take(k));E.WBE.D.state='closed';R.at(14.6,9.0);R.tick(1);R.frame();assert.equal(E.wbDoorState().state,'opening');
 E.WBE.D.state='closed';R.frame();E.wbeStop();assert.equal(ctx.NAV[0].r.length,0);assert.equal(E.WBE.on,false);assert.equal(L.door[L.door.length-1].state,'open')});
ok('persistence: save/restore keeps badge, worn items, errors and log; the next step continues',()=>{const R=session('guided');R.badge();R.take('tuta');R.take('casco');const sv=E.WBE.S.save();const E2=ctx.E.wbeCreate('guided',JSON.parse(JSON.stringify(sv)));assert.equal(JSON.stringify(E2.snapshot()),JSON.stringify(E.WBE.S.snapshot()));
 assert.equal(E2.next(),'scarpe');assert.equal(E2.apply({action:'take',item:'scarpe',tick:5,t:.5}).accepted,true)});
ok('score and log rows come from events only; rows are readable text',()=>{const R=session('guided');R.badge();R.take('scarpe');R.take('tuta');const rows=E.WBE.S.snapshot().log.map(E.wbeRowText);
 deepEq(rows,['Ausweis am Leser (simuliert)','Abgelehnt: Falsche Reihenfolge. Zuerst: Overall.','Angelegt: Overall']);assert(E.wbeLogHtml().includes('Angelegt: Overall'));const sc=E.WBE.S.score();deepEq([sc.items,sc.events,sc.errors,sc.scored],[1,3,1,false])});
ok('determinism: same inputs, same log, door events and score',()=>{const run=()=>{const R=session('exam');R.at(14.6,7.85);R.tick(1);R.frame();R.tick(40);R.badge();R.take('casco');R.tick(3);ORDER.forEach(k=>R.take(k));R.at(14.6,7.5);R.tick(2);R.frame();return JSON.stringify([E.WBE.S.snapshot(),L.door,E.WBE.S.score()])};assert.equal(run(),run())});
console.log(n+' entry checks passed');

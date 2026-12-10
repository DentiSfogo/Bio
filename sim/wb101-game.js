/* ================= WB-101 GAME INTEGRATION (Gameplay specialist) =================
   Makes the WB-101 weighing slice playable inside the real game: launcher wb101Launch(mode), dedicated mission start/resume, hotspots in the
   booth, PPE from the locker, objective/HUD/Alex from wbSnap().next (guided only), simulated colleagues (OP2 walks to the booth,
   QA1 answers after a fixed amount of VIRTUAL station time), tablet Batch Record, result, save/resume.
   Academy card, prerequisites, locking and progress records are NOT here (sim/wb101-academy.js): they call wb101Launch(mode) and listen to
   the bus event 'wb101:end' {score,mode,scenario,complete} that this module emits once when the Batch Record is closed.

   The ONE authoritative state is the controller (sim/wb101.js) behind wbSnap()/wbCmd() (sim/wb101-run.js). This module holds only
   game-side glue: which hotspot is where, who is walking, what the HUD shows. It never invents a process value.
   While a WB-101 mission is active the legacy process clock does not advance (advance() is a no-op), legacy rows are hidden and
   the station clock is the controller, gated by pause and #modal exactly like the process (wbFrame via fieldTick).
   Time-based behaviour (QA answer, OP2 working) counts controller ticks, never setTimeout/Date.now.                              */
const WBG={pose:null,on:false,starting:false,lvl:0,endSent:false,key:null,opBusy:false,ppeCard:false,hs:null,finish:false,resultShown:false,syncSig:'',
 op2:{task:null,phase:null,until:0,spot:null,retry:0},tabSig:'',KEY:'bio-wb101-game-v1'};
const WBG_QA_TICKS=80,       /* QA1 answers 8.0 s of virtual station time after the report */
 WBG_OP2_TICKS=30,           /* OP2 looks at the station for 3.0 s of virtual time before the Visum is sent */
 WBG_MIS={id:'wb101',n:'Einwaage WB-101',d:'Einwaage an der Waage WB-101: Etikett, Vier-Augen-Prinzip, Batch Record.',from:'A1',to:null,dur:'10-15 min'};
/* fallback hotspot positions = the existing WB1 booth coordinates (sim/world.js buildHS); WB3D.anchor overrides when the 3D station exists */
const WBG_FB={terminal:[-13.5,1.2,-.5],plate:[-13.5,1.0,-.1],supply:[-14.1,1.0,-.3],printer:[-12.7,1.0,-.2],shield:[-13.5,1.2,.3],hood:[-12.25,1.4,.9],precheck:[-14.0,1.25,-.55],hmi:[-12.9,2.2,-.5]};   /* hmi: placeholder only, the hotspot stays hidden until WB3D.anchor.boothHmi and WB3D.hmi.mesh exist */
const WBG_ANCH={precheck:'lamp',hmi:'boothHmi'};
const WBG_TARGET={ppe:'ppe',hood:'wb:hood',precheck:'wb:precheck',equipment:'wb:precheck',viewLabel:'wb:supply',label:'wb:supply',reportDeviation:'wb:supply',
 secondCheck:'npc:op2',secondVisum:'npc:op2',placeContainer:'wb:plate',tare:'wb:terminal',start:'wb:terminal',confirmWeight:'wb:terminal',
 dose:'wb:terminal',settle:'wb:terminal',remove:'wb:terminal',ack:'wb:terminal',clearCause:'wb:shield',applyLabel:'wb:printer',
 badge:'wbe:badge',tuta:'wbe:tuta',scarpe:'wbe:scarpe',casco:'wbe:casco',occhiali:'wbe:occhiali',guanti:'ppe'};
/* only used when WBTXT.next lacks a key (the Academy file is the source of text) */
const WBG_TXT={ppe:'PSA im Spind anlegen',hood:'Absaugung einschalten',precheck:'Vorkontrolle der Waage durchführen',equipment:'Vorkontrolle abschliessen',viewLabel:'Etikett des Gebindes ansehen',
 label:'Etikett gegen den Wägeauftrag prüfen',reportDeviation:'Abweichung melden',awaitReview:'QA-Prüfung (simuliert) abwarten',secondCheck:'Zweitkontrolle durch die zweite Person anfordern',
 placeContainer:'Zielgebinde auf die Waage stellen',tare:'Tarieren',start:'Wägung starten',dose:'Dosieren',remove:'Überschuss entnehmen',settle:'Anzeige stabil werden lassen',
 confirmWeight:'Gewicht übernehmen',applyLabel:'Etikett drucken',secondVisum:'Zweites Visum anfordern',review:'Batch Record prüfen und abschliessen',ack:'Alarm quittieren',
 clearCause:'Ursache beheben',done:'Einwaage abgeschlossen'};
/* entrance and gowning steps (the Academy file has no entries for them yet; same shape as WBTXT.next[key]) */
const WBE_TXT={badge:{title:'Ausweis am Leser halten',alex:'Wir beginnen am Eingang. Halte deinen Ausweis an den Leser neben der Garderobentür. Der Ausweis ist simuliert.',hint:'Der Ausweisleser sitzt links neben der Garderobentür.'},
 tuta:{title:'Overall anziehen',alex:'Zuerst der Overall: Nimm ihn von der Garderobenstange an der Westwand. Danach folgen Sicherheitsschuhe, Helm, Schutzbrille und Handschuhe.',hint:'Reihenfolge: Overall, Sicherheitsschuhe, Helm, Schutzbrille, Handschuhe.'},
 scarpe:{title:'Sicherheitsschuhe anziehen',alex:'Jetzt die Sicherheitsschuhe.',hint:'Die Schuhe stehen im Regal unter der Bank.'},
 casco:{title:'Helm aufsetzen',alex:'Jetzt den Helm.',hint:'Die Helme liegen auf dem Regal über der Garderobenstange.'},
 occhiali:{title:'Schutzbrille nehmen',alex:'Jetzt die Schutzbrille.',hint:'Der Brillenspender hängt neben der Ausgangstür.'},
 guanti:{title:'Handschuhe aus dem Spind nehmen',alex:'Zuletzt die Handschuhe aus deinem Spind.',hint:'Dein Spind steht an der Rückwand.'}};
const wbgT=s=>{s=Math.max(0,Math.floor(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const wbgSn=()=>WBG.on&&typeof wbActive==='function'&&wbActive()?wbSnap():null;
function wbgText(key){const x=(typeof WBTXT!=='undefined'&&WBTXT.next&&WBTXT.next[key])||WBE_TXT[key];return x||{title:WBG_TXT[key]||key,alex:WBG_TXT[key]||'',hint:''}}

/* ---------- cue layer: one event-driven sync API for 3D, Audio, characters, Alex and UI (pure-derived, no process state) ----------
   Source = the controller event stream (bus 'wb101:event') plus edge detection on wbSnap() per frame (machine states). Nothing here has its own
   timer: a cue is emitted in the same frame the controller changed, so every consumer animates from the same instant.
   API   wbOnCue(fn)            all cues            -> returns unsubscribe()
         wbOnCue('machine:',fn) prefix filter       ('operator:pointLabel' = exact name)
         BIO.on('wb101:cue',fn) same cues on the bus
   Cue   {name,data,seq,tick,t,actor}   seq = controller event seq (0 for snapshot-derived machine cues)
   Names operator gestures:  operator:ppe  operator:checkScale  operator:pointLabel{container,ok}  operator:reportDeviation  operator:handleContainer{place}
                             operator:tare  operator:start  operator:dose{rate}  operator:remove  operator:confirmWeight  operator:applyLabel  operator:review
                             operator:shield{closed}  operator:hood{on}  ui:rejected{action,outcome}
         colleagues:         op2:approveCheck  op2:approveVisum  qa:answer{replacement}
         machine (snapshot): machine:feeder{state:'off'|'coarse'|'fine'}  machine:printer{netU}  machine:alarm{on}  machine:hood{on}  machine:shield{closed}
                             machine:weight{inTolerance,stable} (edge of "stable and within tolerance": cue for the "watch the scale" gesture)
   Late subscribers read wbSnap(); a cue is only an edge, never the only carrier of state.                                               */
const WBCUE={subs:[],prev:null};
function wbOnCue(a,b){const pre=typeof a==='string'?a:'',fn=typeof a==='function'?a:b;if(typeof fn!=='function')return ()=>{};const s={pre,fn};WBCUE.subs.push(s);
 return ()=>{const i=WBCUE.subs.indexOf(s);if(i>=0)WBCUE.subs.splice(i,1)}}
function wbCue(name,data,e,sn){const q={name,data:data||{},seq:e?e.seq:0,tick:e?e.tick:(sn?sn.tick:0),t:e?e.t:(sn?sn.seconds:0),actor:e?e.actor:'simulation'};
 for(const s of WBCUE.subs.slice()){if(s.pre&&!(s.pre.endsWith(':')?name.startsWith(s.pre):name===s.pre))continue;try{s.fn(q)}catch(x){console.error('wb cue',x)}}
 try{if(typeof BIO!=='undefined'&&BIO.emit)BIO.emit('wb101:cue',q)}catch(x){}return q}
const WBCUE_MAP={ppe:'operator:ppe',precheck:'operator:checkScale',viewLabel:'operator:pointLabel',label:'operator:pointLabel',reportDeviation:'operator:reportDeviation',
 tare:'operator:tare',start:'operator:start',stop:'operator:dose',remove:'operator:remove',confirmWeight:'operator:confirmWeight',applyLabel:'operator:applyLabel',
 review:'operator:review',secondCheck:'op2:approveCheck',secondVisum:'op2:approveVisum',resolveDeviation:'qa:answer'};
function wbCueEvent(e){if(!e||e.actor==='simulation'&&e.action!=='sensor_alarm')return;
 if(e.action==='sensor_alarm'){wbCue('machine:alarm',{on:e.outcome==='active'},e);return}
 if(e.action==='label'&&e.actor==='operator'&&e.outcome!=='role'){wbCue('operator:pointLabel',{container:e.container||null,ok:!!e.accepted,found:e.found||[]},e);if(!e.accepted)return}
 if(!e.accepted){if(e.actor==='operator')wbCue('ui:rejected',{action:e.action,outcome:e.outcome},e);return}
 const a=e.action;let n=WBCUE_MAP[a],d={};
 if(a==='label')return;else if(a==='viewLabel'){d={container:e.container||null,ok:null}}
 else if(a==='dose'){n='operator:dose';d={rate:e.outcome==='feed_off'?'off':e.outcome==='feed_fine'?'fine':'coarse'}}
 else if(a==='placeContainer'||a==='removeContainer'){n='operator:handleContainer';d={place:a==='placeContainer'}}
 else if(a==='shield'){n='operator:shield';d={closed:e.outcome!=='shield_open'}}
 else if(a==='hood'){n='operator:hood';d={on:e.outcome!=='hood_off'}}
 else if(a==='resolveDeviation')d={replacement:e.replacement||'G2'};
 else if(a==='applyLabel')wbCue('machine:printer',{netU:e.netU},e);
 if(n)wbCue(n,d,e)}
function wbCueFrame(sn){if(!sn)return;const p=WBCUE.prev,cur={feed:sn.feed.actual,hood:sn.hood,shield:sn.shield,ok:!!(sn.stable&&sn.inTolerance&&sn.pan)};
 if(p){if(cur.feed!==p.feed)wbCue('machine:feeder',{state:cur.feed||'off'},null,sn);
  if(cur.hood!==p.hood)wbCue('machine:hood',{on:!!cur.hood},null,sn);if(cur.shield!==p.shield)wbCue('machine:shield',{closed:!!cur.shield},null,sn);
  if(cur.ok!==p.ok)wbCue('machine:weight',{inTolerance:cur.ok,stable:cur.ok},null,sn)}WBCUE.prev=cur}
if(typeof BIO!=='undefined'&&BIO.on){BIO.on('wb101:event',wbCueEvent);BIO.on('wb101:start',()=>{WBCUE.prev=null});BIO.on('wb101:end',()=>{WBCUE.prev=null})}
if(typeof wbOnFrame==='function')wbOnFrame(wbCueFrame);

/* ---------- legacy process stays frozen while the WB-101 mission runs ---------- */
{const adv0=advance;advance=function(){if(WBG.on)return;return adv0.apply(this,arguments)};
 const pc0=pgCanStart;pgCanStart=function(S,uid,mid,lvl){if(WBG.starting&&mid==='m1')return {ok:true,why:[]};return pc0.apply(this,arguments)};
 const hv0=hsVisible;hsVisible=function(h){if(!WBG.on)return hv0(h);if(!h)return false;const id=String(h.id);if(id==='ppe'&&WBE.on&&WBE.S&&WBE.S.has('guanti'))return false;
  if(!WBG.pose&&wbgSightBlocked(h))return false;   /* a marker shows and works only with line of sight (walls, closed door leaf, booth walls); hsReach is distance only */
  /* Alex (guided): the instructor can be addressed (repeat the current explanation). Exam: she is a silent observer, no hotspot, no hints. */
  if(id==='lmra:door'){const sn=wbgSn();return !!sn&&sn.mode!=='exam'&&!!sn.flags.ppe&&typeof cpLmraOwed==='function'&&cpLmraOwed()&&hv0(h)}
  if(id==='npc:trainer'){const sn=wbgSn();return !!sn&&sn.mode!=='exam'&&hv0(h)}
  return (id.startsWith('wb:')||id.startsWith('wbe:')||id==='ppe'||id==='npc:op2')&&hv0(h)};
 const hs0=hsSpot;hsSpot=function(h,accept){const sp=WBG.on&&!WBG.pose?wbgBoothSpot(h,accept):null;return sp||hs0.apply(this,arguments)};
 const gv0=gmVerb;gmVerb=function(id){if(!WBG.on)return gv0(id);
  const m={'wb:terminal':'Wägeterminal bedienen','wb:precheck':'Vorkontrolle der Waage','wb:supply':'Etikett am Quellgebinde prüfen','wb:printer':'Etikett drucken','wb:hmi':'Kabinen-HMI bedienen',
   'wb:hood':(wbgSn()&&wbgSn().hood)?'Absaugung ausschalten':'Absaugung einschalten','wb:shield':(wbgSn()&&wbgSn().shield)?'Windschutz öffnen':'Windschutz schliessen',
   'wb:plate':(wbgSn()&&wbgSn().pan)?'Zielgebinde abnehmen':'Zielgebinde auflegen','npc:op2':'Zweite Person ansprechen','npc:trainer':'Alex ansprechen','ppe':WBE.on?'Handschuhe aus dem Spind nehmen':'Spind öffnen',
   'wbe:badge':'Ausweis an den Leser halten','wbe:tuta':'Overall nehmen','wbe:scarpe':'Sicherheitsschuhe anziehen','wbe:casco':'Helm aufsetzen','wbe:occhiali':'Schutzbrille nehmen'};
  return m[id]||gv0(id)};
 const gt0=gmTodoHS;gmTodoHS=function(){if(!WBG.on)return gt0();const o={},n=WBG.now;if(n&&!n.exam&&n.target&&n.kind==='go')o[n.target]=1;return o};
 const ppe0=cardPPE;cardPPE=function(){const r=ppe0.apply(this,arguments);if(WBG.on)WBG.ppeCard=true;return r};
 const rep0=gmReport;gmReport=function(){if(WBG.on){wbgResult();return}return rep0.apply(this,arguments)};
 const ud0=hudTick;hudTick=function(){const r=ud0.apply(this,arguments);if(WBG.on)try{wbgHud()}catch(e){console.error('wbg hud',e)}return r}}

/* ---------- booth standing spots ----------
   The generic planner (hsSpot) only looks at distance, so for hotspots on the far side of a booth wall it picked spots OUTSIDE the booth (x -11.6) and
   straight-line walking toward a hotspot behind the bench slid along the east wall into the 0.02 m pocket between the wall and the bench collider
   (-12.45, 0.5), where the player stops for good. The booth is walled on three sides (x -14.9 / -12.1, back wall z -0.75), the bench fills z -0.75..0.2
   (collider reaches z 0.5), the open side is +z. Spots inside the booth, in front of the bench, with >= 0.3 m clearance to every collider. */
const WBG_STAND=[[-13.5,1.2],[-12.85,1.2],[-13.5,1.7]];
function wbgBehindWall(p){return !!p&&p.fl===0&&p.z<1.85&&p.z>-4.3&&(p.x>-12.1||p.x<-14.9||p.z<-.8)}
/* Line of sight for ALL hotspots of a WB-101 session (owner P0 2026-12-10: "the interaction marker appears through the wall" at the Garderobe entrance).
   Walls = thin long NAV rects (<= 0.35 x >= 0.6 m: room walls, booth walls, the closed door leaf); furniture and machinery do not block sight. An open doorway is
   a gap, so a marker inside the Garderobe shows from the doorway and through the open door, never through the wall. A wall the hotspot is mounted on (hotspot within
   0.15 m of the rect) does not count, the booth rule (wbgBehindWall) still covers switches on the booth walls. */
function wbgSegHitsRect(x0,z0,x1,z1,q){let t0=0,t1=1;const dx=x1-x0,dz=z1-z0;
 for(const[p,d,lo,hi]of[[x0,dx,q[0],q[2]],[z0,dz,q[1],q[3]]]){if(Math.abs(d)<1e-9){if(p<lo||p>hi)return false}else{let a=(lo-p)/d,b=(hi-p)/d;if(a>b){const c=a;a=b;b=c}t0=Math.max(t0,a);t1=Math.min(t1,b);if(t0>t1)return false}}return true}
function wbgWallBetween(x0,z0,x1,z1,rects){for(const q of rects){const w=q[2]-q[0],d=q[3]-q[1];if(Math.min(w,d)>.35||Math.max(w,d)<.6)continue;
  if(x1>q[0]-.15&&x1<q[2]+.15&&z1>q[1]-.15&&z1<q[3]+.15)continue;if(x0>q[0]-.05&&x0<q[2]+.05&&z0>q[1]-.05&&z0<q[3]+.05)continue;
  if(wbgSegHitsRect(x0,z0,x1,z1,q))return true}return false}
function wbgSightBlocked(h){if(!WBG.on||!h||h.fl!==PL.fl||PL.st!=null||PL.lift||typeof NAV==='undefined'||!NAV[PL.fl])return false;
 const id=String(h.id);if(id.indexOf('wb:')===0&&wbgBehindWall(PL))return true;const q=hsPos(h),R=NAV[PL.fl].r;if(wbgWallBetween(PL.x,PL.z,q.x,q.z,R))return true;
 /* no marker through a doorway either: from another room it shows only once the player stands in the doorway (a straight walk at it from the hall hits the jamb) */
 if(typeof roomOf==='function'&&roomOf(PL)!==roomOf({x:q.x,z:q.z,fl:h.fl}))return !wbgInDoorway(PL,R);return false}
/* doorways = gaps of 0.4-3 m between two collinear thin wall pieces (world.js rects; the Garderobe door, the lab doors); zone = gap +-0.3 m along, +-0.7 m across */
function wbgInDoorway(p,rects){const th=[];for(const q of rects){const w=q[2]-q[0],d=q[3]-q[1];if(Math.min(w,d)<=.35&&Math.max(w,d)>=.6)th.push(q)}
 for(let i=0;i<th.length;i++)for(let j=i+1;j<th.length;j++){let a=th[i],b=th[j];
  if(a[2]-a[0]>a[3]-a[1]&&b[2]-b[0]>b[3]-b[1]&&Math.abs((a[1]+a[3])/2-(b[1]+b[3])/2)<.15){if(a[0]>b[0]){const c=a;a=b;b=c}const lo=a[2],hi=b[0],gap=hi-lo,zc=(a[1]+a[3])/2;
   if(gap>.4&&gap<3&&p.x>lo-.3&&p.x<hi+.3&&Math.abs(p.z-zc)<.7)return true}
  else if(a[2]-a[0]<=a[3]-a[1]&&b[2]-b[0]<=b[3]-b[1]&&Math.abs((a[0]+a[2])/2-(b[0]+b[2])/2)<.15){if(a[1]>b[1]){const c=a;a=b;b=c}const lo=a[3],hi=b[1],gap=hi-lo,xc=(a[0]+a[2])/2;
   if(gap>.4&&gap<3&&p.z>lo-.3&&p.z<hi+.3&&Math.abs(p.x-xc)<.7)return true}}
 return false}
function wbgBoothSpot(h,accept){if(!h||String(h.id).indexOf('wb:')!==0||h.fl!==0)return null;const q=hsPos(h),c=[];
 for(const s of WBG_STAND){if(typeof navFree==='function'&&!navFree(s[0],s[1],0))continue;const p={x:s[0],z:s[1],fl:0};if(accept&&!accept(p))continue;c.push({s,d:PL.fl===0?Math.hypot(s[0]-PL.x,s[1]-PL.z):0})}
 if(!c.length)return null;c.sort((a,b)=>a.d-b.d);const s=c[0].s,dx=q.x-s[0],dz=q.z-s[1];
 return {x:s[0],z:s[1],fl:0,ry:Math.atan2(-dx,-dz),pt:clamp(Math.atan2(q.y-(FLY[0]+PL.eye),Math.max(.4,Math.hypot(dx,dz))),-.28,.4)}}

/* ---------- hotspots in the booth ---------- */
function wbgBuildHS(){if(WBG.hs||typeof HS==='undefined')return;WBG.hs={};
 const mk=(k,ic,lbl)=>{const id='wb:'+k,f=WBG_FB[k],h={id,fl:0,x:f[0],y:f[1],z:f[2],ic,lbl,vis:()=>WBG.on&&typeof wbActive==='function'&&wbActive()};HS.push(h);HSI[id]=h;WBG.hs[k]=h};
 mk('terminal','dcs',()=>'Wägeterminal WB-101');
 mk('precheck','cal',()=>'Vorkontrolle Waage');
 mk('supply','tag',()=>{const s=wbgSn();return 'Etikett Quellgebinde'+(s?' '+s.source.id:'')});
 mk('plate','scale',()=>{const s=wbgSn();return s&&s.pan?'Waagschale: Zielgebinde abnehmen':'Waagschale: Zielgebinde auflegen'});
 mk('shield','sw',()=>{const s=wbgSn();return s&&s.shield?'Windschutz öffnen':'Windschutz schliessen'});
 mk('printer','tag',()=>'Etikettendrucker');
 mk('hood','sw',()=>{const s=wbgSn();return s&&s.hood?'Absaugung ausschalten':'Absaugung einschalten'});
 mk('hmi','dcs',()=>'Kabinen-HMI');WBG.hs.hmi.vis=()=>WBG.on&&typeof wbActive==='function'&&wbActive()&&wbgHmiReady()}
/* Booth HMI (3D mesh 'wb3d-booth-hmi'): E or click (a click while the pointer is locked is E) casts a ray through the crosshair at the mesh and presses the UI canvas via WB3D.press(hit) -> wbCmd */
const wbgHmiReady=()=>typeof WB3D!=='undefined'&&!!(WB3D.anchor&&WB3D.anchor.boothHmi&&WB3D.hmi&&WB3D.hmi.mesh&&typeof WB3D.press==='function');
function wbgHmiPress(){if(!wbgHmiReady()){toast('Das Kabinen-HMI ist noch nicht verfügbar.');return null}
 const rc=new THREE.Raycaster();rc.setFromCamera({x:0,y:0},cam);rc.far=3.2;WB3D.hmi.mesh.updateMatrixWorld(true);const hit=rc.intersectObject(WB3D.hmi.mesh,false)[0];
 if(!hit||!hit.uv){toast('Zum Bedienen auf das Kabinen-HMI zielen.');return null}
 return WB3D.press(hit)}
function wbgHsSync(){if(!WBG.hs)return;const A=typeof WB3D!=='undefined'&&WB3D.anchor?WB3D.anchor:null;if(!A)return;
 for(const k in WBG.hs){const a=A[WBG_ANCH[k]||k];if(a&&isFinite(a.x)&&isFinite(a.z)){const h=WBG.hs[k];h.x=a.x;h.y=a.y;h.z=a.z}}}
{const wi0=worldInit;worldInit=function(){wi0();try{wbgBuildHS();wbeBuildHS()}catch(e){console.error('wbg hs',e)}}}

/* ---------- messages from commands sent by hotspots ---------- */
function wbgFeedback(e){if(!e)return;const sn=wbSnap(),exam=sn&&sn.mode==='exam';if(e.accepted&&exam)return;
 const m=typeof wbuiMsg==='function'?wbuiMsg(e):null;if(m&&m.text)toast(m.text)}
function wbgCmd(c){const e=wbCmd(Object.assign({origin:'world'},c));wbgFeedback(e);return e}

/* ---------- use of interactive points ---------- */
function wbgUse(id){const sn=wbSnap();if(!sn)return true;
 if(id==='wbe:badge'){wbeDo({action:'badge'});return true}
 if(WBE.on&&(id.startsWith('wbe:')||id==='ppe')){const it=WBE_ITEMS.find(q=>q.hs===id);if(it){wbeDo({action:'take',item:it.k});return true}}
 switch(id){
  case 'wb:terminal':if(typeof wbTerminalOpen==='function')wbTerminalOpen();else toast('Das Wägeterminal ist noch nicht verfügbar');return true;
  case 'wb:precheck':if(typeof wbPrecheckOpen==='function')wbPrecheckOpen();else toast('Die Vorkontrolle ist noch nicht verfügbar');return true;
  case 'wb:supply':if(sn.flags.deviation&&typeof wbDeviationOpen==='function')wbDeviationOpen();else if(typeof wbLabelOpen==='function')wbLabelOpen();return true;
  case 'wb:plate':wbgCmd({action:sn.pan?'removeContainer':'placeContainer'});return true;
  case 'wb:shield':wbgCmd({action:'shield',value:sn.shield?0:1});return true;
  case 'wb:hood':wbgCmd({action:'hood',value:sn.hood?0:1});return true;
  case 'wb:printer':wbgCmd({action:'applyLabel'});return true;
  case 'wb:hmi':wbgHmiPress();return true;
  case 'npc:op2':wbgOp2Card();return true;
  case 'npc:trainer':wbgAlexCard();return true}
 return false}
/* Talk to Alex (guided only): the card shows the CURRENT step from the WB-101 state (never the legacy trainer text) and "Nochmals erklären" asks the
   instructor intent layer for a forced 'demonstrate' (same say-line path as the automatic explanation). No state change, no score effect. */
function wbgAlexCard(){const sn=wbgSn();if(!sn||sn.mode==='exam')return;const n=WBG.now||wbgNow();if(!n||n.exam)return;
 card({title:'Alex · Ausbilderin (simuliert)',sub:'Einwaage WB-101 · aktueller Schritt',body:`<div class="insq"><div class="who">AL</div><div class="bubble">${esc(n.alex||n.title||'')}</div></div><p class="qs"><b>${esc(n.title||'')}</b>${n.hint?' · '+esc(n.hint):''}</p><p class="qs">Simulierte Person: Alex erklärt nur, sie nimmt dir keine Handlung ab.</p>`,
  btns:[{l:'Nochmals erklären',fn:()=>wbgAlexAsk()},{l:'Schliessen',c:'big'}]})}
function wbgAlexAsk(){const sn=wbgSn();if(!sn||sn.mode==='exam')return null;const n=WBG.now||wbgNow();if(!n||n.exam)return null;
 return wbAlexEmit(sn,'demonstrate',n.target||null,{lookAt:n.target?'target':'player',gesture:n.target?'point':null,reason:'asked',say:'wb_'+n.key,force:true})}
/* The booth packs plate, supply, terminal, shield and printer within 1.5 m. The prompt shows W3.foc (the hotspot under the crosshair) but E
   used hsActionFocus() with its own score (angle, distance, todo bonus), so E could act on the plate while the prompt and the objective said
   "Etikett ansehen" (E2E run 8: replacement label never opened, the plate prompt was on screen). In a WB-101 session E acts on what the
   prompt shows, when it is visible and in reach; the legacy choice stays the fallback. */
{const af0=hsActionFocus;hsActionFocus=function(){const h=af0.apply(this,arguments);if(!WBG.on||gmBlocked())return h;
  const f=W3.foc;return f&&f.fl===PL.fl&&hsVisible(f)&&hsReach(f)?f:h}}
{const gu0=gmUse;gmUse=function(id){if(WBG.on){if(id==='lmra:door'){if(typeof cpLmraOwed==='function'&&cpLmraOwed()&&!gmBlocked())cpLmra();return}   /* entry review: the player's own action at the door post, never opened by itself */
  if(id.startsWith('wb:')&&typeof cpRequireEntryReview==='function'&&cpRequireEntryReview())return;   /* equipment first: the review card opens instead */
  if(wbgUse(id))return;if(id!=='ppe')return}return gu0.apply(this,arguments)}}

/* ---------- simulated second person (OP2 Reto Ammann): walks to the booth, then the controller action is sent ---------- */
/* a free spot beside the booth, never on the player's line: candidates around the plate, first one at least 1.8 m from the player */
function wbgOp2Spot(){const A=typeof WB3D!=='undefined'&&WB3D.anchor&&WB3D.anchor.plate,bx=A?A.x:-13.5,bz=A?A.z:.5;let best=null,bd=-1;
 for(const [dx,dz] of [[1.35,2.0],[-1.35,2.0],[2.3,1.2],[-2.3,1.2],[0,3.0],[2.6,2.4]]){const c=collide(bx+dx,bz+dz,0),d=Math.hypot(c[0]-PL.x,c[1]-PL.z);if(d>=1.8)return {x:c[0],z:c[1],fl:0};if(d>bd){bd=d;best={x:c[0],z:c[1],fl:0}}}
 return best}
function wbgOp2Card(){const sn=wbSnap();if(!sn)return;const busy=!!WBG.op2.task;
 card({title:'Reto Ammann (simuliert)',sub:'Zweite Person · Vier-Augen-Prinzip',body:`<div class="insq"><div class="who">OP2</div><div class="bubble">${busy?'Ich bin gleich bei der Waage.':'Wofür brauchst du mich? Ich prüfe nur, was ich selbst sehe.'}</div></div><p class="qs">Simulierte Person: Zweitkontrolle und zweites Visum sind Trainingseinträge, keine elektronische Unterschrift.</p>`,
  btns:[{l:'Zweitkontrolle bitten',fn:()=>wbgOp2Ask('secondCheck')},{l:'Zweites Visum bitten',fn:()=>wbgOp2Ask('secondVisum')},{l:'Schliessen',c:'big'}]})}
function wbgOp2Ask(task){const sn=wbSnap();if(!sn)return null;if(WBG.op2.task)return 'Reto Ammann ist bereits unterwegs.';
 const f=sn.flags;
 if(task==='secondCheck'){if(f.second)return 'Die Zweitkontrolle ist schon erfolgt.';if(!(f.ppe&&f.checked&&f.label&&!f.deviation))return 'Dafür ist es noch zu früh: Ich unterschreibe nur, was ich gesehen habe.'}
 else{if(f.visum2)return 'Das zweite Visum ist schon erteilt.';if(!(f.weighed&&f.labelled&&!f.deviation))return 'Dafür ist es noch zu früh: Ich unterschreibe nur, was ich gesehen habe.'}
 const sp=wbgOp2Spot();WBG.op2={task,phase:'walk',until:0,spot:sp,retry:0};npcGo('op2',sp,0,null);
 toast('Reto Ammann (simuliert) kommt zur Waage.');return null}
function wbgOp2Tick(sn){const o=WBG.op2;if(!o.task)return;const n=NPC.op2;if(!n){WBG.op2={task:null,phase:null,until:0,spot:null,retry:0};return}
 if(o.phase==='walk'){if(n.path.length)return;const d=Math.hypot(n.x-o.spot.x,n.z-o.spot.z);
  if(d<1.0){o.phase='work';o.until=sn.tick+WBG_OP2_TICKS;n.ry=Math.atan2(-13.5-n.x,.2-n.z);return}
  if(o.retry++<5)npcGo('op2',o.spot,0,null);else{WBG.op2={task:null,phase:null,until:0,spot:null,retry:0};toast('Reto Ammann findet den Weg nicht.')}return}
 if(o.phase==='work'&&sn.tick>=o.until&&!SIM.paused){const task=o.task;WBG.op2={task:null,phase:null,until:0,spot:null,retry:0};
  const e=wbCmd({action:task,actor:'simulated_second_operator',origin:'world'});
  if(e&&e.accepted)toast(task==='secondCheck'?'Reto Ammann (simuliert): Zweitkontrolle erfolgt.':'Reto Ammann (simuliert): zweites Visum erteilt.');
  else if(e){const m=typeof wbuiMsg==='function'?wbuiMsg(e):null;toast('Reto Ammann (simuliert): '+(m&&m.text?m.text:'Das kann ich so nicht bestätigen.'))}}}

/* ---------- simulated QA reviewer (QA1 Daniel Huber): answers after a fixed amount of virtual station time ---------- */
function wbgQaTick(sn){if(!(sn.flags.deviation&&sn.flags.reported)||SIM.paused)return;const d=sn.deviations[sn.deviations.length-1];if(!d||d.status!=='gemeldet')return;
 if(sn.seconds<d.reportedAt+WBG_QA_TICKS*.1-1e-9)return;
 const e=wbCmd({action:'resolveDeviation',actor:'simulated_reviewer',origin:'world'});
 if(e&&e.accepted){const tx=typeof WBTXT!=='undefined'&&WBTXT.deviation&&WBTXT.deviation.reviewer&&WBTXT.deviation.reviewer.answer||'Simuliert: Abweichung geprüft. Ersatzgebinde G2 wird bereitgestellt.';
  toast('Daniel Huber (QA, simuliert): '+tx);try{if(typeof shiftRadio==='function')shiftRadio('QA (simuliert)',tx,tx,'info')}catch(x){}}}

/* ---------- Alex instructor-intent layer (game logic only: WHAT Alex does and WHY, never how she moves) ----------
   Derived from the controller (wbSnap().hint, cue events, snapshot edges) and the player's distance to the step's station. No timers: waiting is
   counted in controller ticks. Positions are the existing anchors (hotspot ids -> WB3D.anchor / HSI / world coordinates), nothing is invented.
   Consumers (locomotion, animation: Characters/Fable) read ONE bus event:
     BIO.on('wb101:alex', i => ...)      or      wbOnAlex(fn) -> unsubscribe()      current intent: WBALEX.last
   Intent  {intent, target, lookAt, gesture, say, reason, step, mode, scenario, exam, tick, t, seq}
     intent   'guide'        walk ahead to the station of the next step (target)           reasons: welcome | next-station | follow
              'wait'         stand at a polite distance facing the player until he arrives or acts   reasons: lagging | colleague | qa-review | tablet | done
              'demonstrate'  point/gesture at the anchor while speaking (say)               reason: at-station
              'observe'      watch the player's hands at the station, silent               reasons: player-working | gowning | exam
              'respond'      turn to the player and react to an error (always at the step it concerns)  reasons: wrong-label | overweight | alarm | rejected | wrong-order | gate-denied
     target   {id,x,y,z,fl} = existing hotspot/anchor id ('ppe','wb:precheck','wb:supply','wb:plate','wb:terminal','wb:printer','wb:shield','wb:hood','npc:op2')
              plus the entrance/gowning anchors 'wbe:badge' (reader at the Garderobe door), 'wbe:tuta' (coverall rail), 'wbe:scarpe' (shoe rack), 'wbe:casco' (helmet shelf),
              'wbe:occhiali' (glasses dispenser), 'ppe' (own locker, gloves) -- with its world position (null = no station: the player is at the tablet / waiting). x,y,z may be null before the world exists: resolve by id.
     steps    entrance + gowning come first: step 'badge','tuta','scarpe','casco','occhiali','guanti' (then the controller hints: hood, precheck, ...). The first step is
              announced by guide/reason 'welcome' with say 'wb_welcome'; 'tuta' is demonstrated, the other gowning items are only observed (reason gowning).
     lookAt   'player' | 'target' | 'hands'  (hands = the player's hands at the station)
     gesture  'point' for demonstrate, else null
     say      voice id (WBTXT.voice[].id, e.g. 'wb_label') or null. At most once per step; the game speaks it (uxSay + recording via wbaSay).
     step     controller hint key at emission (exam: 'exam')   exam: true = silent observer, only 'observe', say is always null
   One intent per change, never repeated while identical. Sequence per guided step: guide (player far) -> wait (player lags >6.0 s virtual) ->
   demonstrate (player in reach, says the line) -> observe (player acts or >4.0 s virtual, silent). An error cue overrides with respond.            */
const WBA_LAG_TICKS=60,WBA_DEMO_TICKS=40,WBA_LEAVE_M=1.0;
const WBA_QUIET={scarpe:1,casco:1,occhiali:1,guanti:1};   /* gowning: Alex demonstrates the first item (coverall), then only watches */
const wbaKey=sn=>typeof wbgKey==='function'?wbgKey(sn):(sn.hint||'done');
const WBALEX={subs:[],st:null,last:null,seq:0,sig:'',pend:[],nearFn:null};
const WBA_EXAM_ST={'operator:ppe':'ppe','operator:checkScale':'wb:precheck','operator:pointLabel':'wb:supply','operator:reportDeviation':'wb:supply','operator:handleContainer':'wb:plate',
 'operator:tare':'wb:terminal','operator:start':'wb:terminal','operator:dose':'wb:terminal','operator:remove':'wb:terminal','operator:confirmWeight':'wb:terminal',
 'operator:applyLabel':'wb:printer','operator:shield':'wb:shield','operator:hood':'wb:hood','operator:badge':'wbe:badge'};
function wbOnAlex(fn){if(typeof fn!=='function')return ()=>{};WBALEX.subs.push(fn);return ()=>{const i=WBALEX.subs.indexOf(fn);if(i>=0)WBALEX.subs.splice(i,1)}}
function wbAlexReset(){WBALEX.st=null;WBALEX.last=null;WBALEX.seq=0;WBALEX.sig='';WBALEX.pend.length=0}
function wbAlexPos(id){if(!id)return null;const h=typeof HSI!=='undefined'?HSI[id]:null;
 if(h&&typeof hsPos==='function'){const q=hsPos(h);return {id,x:q.x,y:q.y,z:q.z,fl:h.fl||0}}
 const k=id.replace(/^wbe?:/,''),f=id==='ppe'?[15.3,1.35,11.85]:id.startsWith('wbe:')?WBE_POS[k]:WBG_FB[k];   /* ppe = world.js A('ppe',0,15.3,1.35,11.85) */
 return f?{id,x:f[0],y:f[1],z:f[2],fl:0}:{id,x:null,y:null,z:null,fl:0}}
function wbAlexNear(id,slack){if(!id)return false;if(WBALEX.nearFn)return !!WBALEX.nearFn(id,slack||0);
 const h=typeof HSI!=='undefined'?HSI[id]:null;if(!h||typeof PL==='undefined'||typeof hsPos!=='function')return false;
 if(h.fl!==PL.fl)return false;if(!slack)return hsReach(h);const q=hsPos(h);return Math.hypot(q.x-PL.x,q.z-PL.z)<(h.npc?3.2:2.5)+slack}
function wbAlexEmit(sn,intent,target,o){o=o||{};const tg=wbAlexPos(target),step=sn.mode==='exam'?'exam':(sn.hint||'done');
 const i={intent,target:tg,lookAt:o.lookAt||(tg?'target':'player'),gesture:o.gesture||null,say:sn.mode==='exam'?null:(o.say||null),reason:o.reason||'',step,
  mode:sn.mode,scenario:sn.scenario,exam:sn.mode==='exam',tick:sn.tick,t:sn.seconds,seq:0};
 const sig=[step,intent,tg&&tg.id,i.reason].join('|');if(!o.force&&sig===WBALEX.sig)return null;
 WBALEX.sig=sig;i.seq=++WBALEX.seq;WBALEX.last=i;
 for(const f of WBALEX.subs.slice()){try{f(i)}catch(x){console.error('wb alex',x)}}
 try{if(typeof BIO!=='undefined'&&BIO.emit)BIO.emit('wb101:alex',i)}catch(x){}return i}
/* error and action cues are queued; the next frame (snapshot after the command) turns them into one intent */
wbOnCue(c=>{const n=c.name;
 if(n==='ui:rejected')WBALEX.pend.push({k:'resp',r:'rejected',p:1});
 else if(n==='machine:alarm'){if(c.data.on)WBALEX.pend.push({k:'resp',r:'alarm',st:'wb:terminal',p:4})}
 else if(n==='operator:pointLabel'&&c.data.ok===false)WBALEX.pend.push({k:'resp',r:'wrong-label',st:'wb:supply',p:3});
 else if(n==='entry:denied')WBALEX.pend.push({k:'resp',r:c.data.reason==='wrong_order'?'wrong-order':'gate-denied',p:3});
 if(n.startsWith('operator:'))WBALEX.pend.push({k:'act',st:WBA_EXAM_ST[n]||(n==='operator:gown'?c.data.hs:null)})});
function wbAlexFrame(sn){if(!sn)return;const S=WBALEX.st||(WBALEX.st={key:null,phase:'',t0:0,said:false,first:true,prev:null});
 const pend=WBALEX.pend.splice(0),first=S.first;S.first=false;
 if(sn.mode==='exam'){if(first)wbAlexEmit(sn,'observe',typeof WBE!=='undefined'&&WBE.on?'wbe:badge':'wb:plate',{lookAt:'hands',reason:'exam'});
  const a=pend.filter(p=>p.k==='act'&&p.st).pop();if(a)wbAlexEmit(sn,'observe',a.st,{lookAt:'hands',reason:'exam'});return}
 const key=wbaKey(sn),st=WBG_TARGET[key]||null;
 if(key!==S.key){S.key=key;S.phase='new';S.t0=sn.tick;S.said=false}
 if(key==='remove'&&S.prev!=='remove')pend.push({k:'resp',r:'overweight',st:'wb:terminal',p:2});S.prev=key;
 const acted=pend.some(p=>p.k==='act'),rs=pend.filter(p=>p.k==='resp').sort((a,b)=>b.p-a.p)[0];
 const line=()=>{if(S.said)return null;S.said=true;return 'wb_'+key};
 if(rs){S.phase='resp';wbAlexEmit(sn,'respond',rs.st||st,{lookAt:'player',reason:rs.r,say:line(),force:true});return}
 const op2=typeof WBG!=='undefined'&&WBG.op2&&WBG.op2.task&&(key==='secondCheck'||key==='secondVisum');
 if(op2||key==='awaitReview'||key==='review'||key==='done'){S.phase='new';const why=op2?'colleague':key==='awaitReview'?'qa-review':key==='review'?'tablet':'done';
  wbAlexEmit(sn,'wait',null,{lookAt:'player',reason:why,say:op2?null:line()});return}
 if(!st)return;
 const stay=S.phase==='demo'||S.phase==='obs',near=wbAlexNear(st,stay?WBA_LEAVE_M:0);
 if(S.phase==='demo'||S.phase==='obs'){
  if(!near){S.phase='guide';S.t0=sn.tick;wbAlexEmit(sn,'guide',st,{reason:'follow'});return}
  if(S.phase==='demo'&&(acted||sn.tick-S.t0>=WBA_DEMO_TICKS)){S.phase='obs';wbAlexEmit(sn,'observe',st,{lookAt:'hands',reason:'player-working'})}return}
 if(near){if(WBA_QUIET[key]){S.phase='obs';S.t0=sn.tick;S.said=true;wbAlexEmit(sn,'observe',st,{lookAt:'hands',reason:'gowning'});return}
  S.phase='demo';S.t0=sn.tick;wbAlexEmit(sn,'demonstrate',st,{lookAt:'target',gesture:'point',reason:'at-station',say:line()});return}
 if(S.phase==='new'||S.phase==='resp'){S.phase='guide';S.t0=sn.tick;const w=first&&sn.tick<=1;
  wbAlexEmit(sn,'guide',st,{reason:w?'welcome':'next-station',say:w?'wb_welcome':null});return}
 if(S.phase==='guide'&&sn.tick-S.t0>=WBA_LAG_TICKS){S.phase='wait';wbAlexEmit(sn,'wait',st,{lookAt:'player',reason:'lagging'})}}
if(typeof wbOnFrame==='function')wbOnFrame(wbAlexFrame);
if(typeof BIO!=='undefined'&&BIO.on){BIO.on('wb101:start',wbAlexReset);BIO.on('wb101:end',wbAlexReset)}
/* the game executes 'say': Alex's card/subtitle and the recording (wbaSay finds it by text hash) */
if(typeof BIO!=='undefined'&&BIO.on)BIO.on('wb101:alex',i=>{if(!i.say||i.exam)return;const k=i.say.replace(/^wb_/,'');
 try{if(typeof wbaSay==='function'&&wbaSay(k))return}catch(x){}
 const x=(typeof WBTXT!=='undefined'&&WBTXT.next&&WBTXT.next[k])||WBE_TXT[k];if(x&&x.alex&&typeof uxSay==='function')uxSay(x.alex,x.alex)});

/* ---------- Entrance and gowning core (pure, deterministic; the game glue follows below) ----------
   The slice starts in the hall corridor: badge in at the Garderobe door (simulated badge reader), then gown in a fixed order, each item taken
   at its real prop: coverall (hook rail) -> safety shoes (bench) -> helmet (shelf) -> safety glasses (dispenser by the exit) -> gloves (own locker).
   Rules: no badge, no entry; an item out of order is NOT taken (interlock buzz + reason, counted); the exit door stays closed until all five
   items are worn (F06). The controller's own 'ppe' command is sent only when the last item was taken, so the Batch Record line "PSA angelegt"
   still comes from a real controller event. Everything here is logged with the controller tick (never a wall clock) and persisted with the game save.
   Guided: reasons name the next item. Exam: neutral reasons (no hint which item is next), errors counted and reported in 'wb101:end'.
   Bus: 'wb101:entry' {seq,tick,t,action,item,where,accepted,outcome,reason,mode}  ·  cues operator:badge, operator:gown{item,hs}, entry:denied{reason,where,item}. */
const WBE_ITEMS=[{k:'tuta',hs:'wbe:tuta',ppe:'tuta',n:'Overall'},{k:'scarpe',hs:'wbe:scarpe',ppe:'scarpe',n:'Sicherheitsschuhe'},{k:'casco',hs:'wbe:casco',ppe:'casco',n:'Helm'},
 {k:'occhiali',hs:'wbe:occhiali',ppe:'occhiali',n:'Schutzbrille'},{k:'guanti',hs:'ppe',ppe:'guanti',n:'Handschuhe'}];
/* positions of the existing Garderobe props (sim/art-spog.js): hook rail with coveralls x 13.25 z 9.0-10.1 · shoe rack under the bench x 13.6-14.8 z 10.95 ·
   helmet shelf x 13.4 z 8.98-10.5 y 2.03 · glasses dispenser (15.97, 1.32, 8.31) · locker 'ppe' (15.3, 1.35, 11.85, world.js) · badge reader on the wall west of the door frame (x 13.985) */
const WBE_POS={badge:[13.8,1.25,8.12],tuta:[13.4,1.35,9.55],scarpe:[14.2,.5,10.95],casco:[13.45,1.95,9.74],occhiali:[15.97,1.32,8.38]};
const WBE_GATE_DEBOUNCE=30,WBE_DOOR=[13.85,8.15,15.35,8.25];
function wbeCreate(mode,saved){
 const S=saved?JSON.parse(JSON.stringify(saved)):{badge:false,worn:[],err:{order:0,badge:0,gate:0},log:[],seq:0,lastGate:null,lastReason:''};S.mode=mode;
 const exam=mode==='exam',done=()=>S.worn.length===WBE_ITEMS.length,next=()=>!S.badge?'badge':done()?null:WBE_ITEMS[S.worn.length].k,
  nm=k=>(WBE_ITEMS.find(i=>i.k===k)||{n:k}).n,missing=()=>WBE_ITEMS.filter(i=>!S.worn.includes(i.k)).map(i=>i.k);
 function apply(c){c=c||{};const rec=o=>{const r=Object.assign({seq:++S.seq,tick:c.tick|0,t:c.t||0,action:c.action,item:c.item||null,where:c.where||null},o);S.log.push(r);return r};
  const deny=(outcome,reason,cnt,extra)=>{S.err[cnt]++;S.lastReason=reason;const r=rec(Object.assign({accepted:false,outcome,reason},extra||{}));return {accepted:false,outcome,reason,rec:r}};
  const R_BADGE=exam?'Zutritt verweigert.':'Die Tür bleibt zu: zuerst den Ausweis am Leser halten.';
  switch(c.action){
   case 'badge':{if(S.badge)return {accepted:false,outcome:'already',silent:true};S.badge=true;const r=rec({accepted:true,outcome:'badge_ok',reason:''});return {accepted:true,outcome:'badge_ok',rec:r}}
   case 'take':{const i=WBE_ITEMS.findIndex(q=>q.k===c.item);if(i<0)return {accepted:false,outcome:'unknown_item',silent:true};
    if(!S.badge)return deny('badge_required',R_BADGE,'badge');
    if(S.worn.includes(c.item))return {accepted:false,outcome:'already_worn',silent:true};
    if(i!==S.worn.length)return deny('wrong_order',exam?'Falsche Reihenfolge.':'Falsche Reihenfolge. Zuerst: '+nm(WBE_ITEMS[S.worn.length].k)+'.','order');
    S.worn.push(c.item);const r=rec({accepted:true,outcome:'worn',reason:''});return {accepted:true,outcome:'worn',complete:done(),rec:r}}
   case 'gate':{if(c.where==='in'?S.badge:done())return {accepted:true,outcome:'open',silent:true};
    if(S.lastGate!=null&&(c.tick|0)-S.lastGate<WBE_GATE_DEBOUNCE)return {accepted:false,outcome:'debounced',debounced:true,reason:S.lastReason};
    if(c.where==='in'){S.lastGate=c.tick|0;return deny('badge_required',R_BADGE,'badge')}
    S.lastGate=c.tick|0;
    return deny('ppe_incomplete',exam?'Interlock: Ausgang gesperrt. PSA unvollständig.':'Interlock: Ausgang gesperrt. Es fehlt: '+missing().map(nm).join(', ')+'.','gate',{missing:exam?null:missing()})}}
  return {accepted:false,outcome:'unknown_action',silent:true}}
 const score=()=>({items:S.worn.length,of:WBE_ITEMS.length,badge:S.badge,done:done(),orderErrors:S.err.order,badgeErrors:S.err.badge,gateDenials:S.err.gate,errors:S.err.order+S.err.badge+S.err.gate,scored:exam,events:S.log.length});
 return {apply,next,done,has:k=>S.worn.includes(k),badge:()=>S.badge,score,
  snapshot:()=>({mode,badge:S.badge,worn:S.worn.slice(),next:next(),done:done(),err:{...S.err},log:S.log.map(r=>({...r}))}),save:()=>JSON.parse(JSON.stringify(S))}}
/* ---- Garderobe door (id 'spog', doorway x 14.0-15.2 at z 8.2): the PPE interlock. States (bus 'door:state' {id,state,locked,reason,open,tick,t}):
   'locked'   closed and locked, collider closed. reason 'badge' (hall side, no badge yet) or 'ppe' (Garderobe side, gowning incomplete: F06)
   'closed'   unlocked but shut (nobody near)      'opening' leaf moving, collider still closed     'open' collider gone      'closing' closes behind the player
   open fraction 0..1 for the leaf = wbDoorState().open. Opens when the player comes within 1.6 m, closes when he is 2.2 m away. The lock is only re-evaluated
   while the door is shut, so nobody is locked in or out in the middle of the doorway. Ticks are controller ticks (0.1 s virtual), never a wall clock. */
const WBE_DOOR_C=[14.6,8.2],WBE_DOOR_OPEN_TICKS=6,WBE_DOOR_CLOSE_TICKS=8,WBE_DOOR_APPROACH=1.6,WBE_DOOR_LEAVE=2.2;
function wbeDoorCreate(){return {state:'locked',t0:0,reason:'badge',tick:0}}
const wbeDoorLock=(side,badge,done)=>side==='out'?(badge?null:'badge'):(done?null:'ppe');
function wbeDoorStep(D,i){const prev=D.state;D.tick=i.tick;
 if(D.state==='locked'||D.state==='closed'){const why=wbeDoorLock(i.side,i.badge,i.done);D.reason=why||'';
  if(why)D.state='locked';else if(i.dist<=WBE_DOOR_APPROACH){D.state='opening';D.t0=i.tick}else D.state='closed'}
 else if(D.state==='opening'){if(i.tick-D.t0>=WBE_DOOR_OPEN_TICKS)D.state='open'}
 else if(D.state==='open'){if(i.dist>=WBE_DOOR_LEAVE){D.state='closing';D.t0=i.tick}}
 else if(D.state==='closing'){if(i.dist<=WBE_DOOR_APPROACH){D.state='opening';D.t0=i.tick}else if(i.tick-D.t0>=WBE_DOOR_CLOSE_TICKS)D.state='closed'}
 return D.state!==prev?D.state:null}
const wbeDoorOpen=D=>D.state==='open'?1:D.state==='opening'?Math.min(1,(D.tick-D.t0)/WBE_DOOR_OPEN_TICKS):D.state==='closing'?Math.max(0,1-(D.tick-D.t0)/WBE_DOOR_CLOSE_TICKS):0;
const WBE={S:null,on:false,D:null,rect:null,entered:false,hs:null};
/* the step Alex/objective/HUD follow: the entrance and gowning steps first, then the controller's hint (never in the exam text) */
function wbgKey(sn){if(WBE.on&&WBE.S&&!(sn&&sn.flags&&sn.flags.ppe)){const k=WBE.S.next();if(k)return k}return sn&&sn.hint||'done'}

/* ---------- entrance glue: hotspots, door leaf collider, commands, feedback, persistence ---------- */
function wbeSfx(k){try{if(k==='deny'){if(typeof sndPlay==='function')sndPlay('interlock_buzz',{v:.7})}
 else if(k==='badge'){if(typeof sndPlay==='function')sndPlay('scanner_chirp',{v:.6})}
 else if(typeof aPlay==='function')aPlay({tuta:'zipfab',scarpe:'powder',casco:'helmet',occhiali:'glass',guanti:'door'}[k]||'tap')}catch(e){}}
function wbeBuildHS(){if(WBE.hs||typeof HS==='undefined')return;WBE.hs={};
 const mk=(k,ic,lbl)=>{const f=WBE_POS[k],id='wbe:'+k,h={id,fl:0,x:f[0],y:f[1],z:f[2],ic,lbl,vis:()=>WBG.on&&WBE.on&&!!WBE.S&&(k==='badge'?!WBE.S.badge():!WBE.S.has(k))};HS.push(h);HSI[id]=h;WBE.hs[k]=h};
 mk('badge','tag',()=>'Ausweis an den Leser halten (simuliert)');mk('tuta','ppe',()=>'Overall nehmen');mk('scarpe','ppe',()=>'Sicherheitsschuhe anziehen');
 mk('casco','ppe',()=>'Helm aufsetzen');mk('occhiali','ppe',()=>'Schutzbrille nehmen')}
/* the closed door leaf is a collider in the doorway (same rect format as the walls, world.js) */
/* World's hinged leaf (art-rooms.js gmpDoorSet('spog', 0..1), its own doorway collider while f<0.3) is the one source of truth when it exists; the rect below is only the fallback */
const wbeWorldDoor=()=>typeof GMPDOOR!=='undefined'&&!!GMPDOOR.spog&&typeof gmpDoorSet==='function';
const wbeLeafTarget=state=>state==='opening'||state==='open'?1:0;
function wbeDoorRect(want){const r=typeof NAV!=='undefined'&&NAV[0]&&NAV[0].r;if(!r)return;const i=WBE.rect?r.indexOf(WBE.rect):-1;if(wbeWorldDoor())want=false;
 if(want&&i<0){WBE.rect=WBE_DOOR.slice();r.push(WBE.rect)}else if(!want&&i>=0)r.splice(i,1)}
function wbDoorState(){const D=WBE.D;return D?{id:'spog',state:D.state,locked:D.state==='locked',reason:D.reason,open:wbeDoorOpen(D),tick:D.tick}:{id:'spog',state:'open',locked:false,reason:'',open:1,tick:0}}
function wbeDoorEmit(sn){const o=wbDoorState();o.t=sn?sn.seconds:0;try{if(wbeWorldDoor())gmpDoorSet('spog',wbeLeafTarget(o.state))}catch(e){console.error('wbg door leaf',e)}try{if(typeof BIO!=='undefined'&&BIO.emit)BIO.emit('door:state',o)}catch(e){}return o}
function wbeSyncPpe(){if(!WBE.S||typeof FLD==='undefined'||!FLD.ppe)return;for(const it of WBE_ITEMS)FLD.ppe[it.ppe]=WBE.S.has(it.k);try{if(typeof avatarGear==='function')avatarGear()}catch(e){}}
function wbeStart(sn,saved){WBE.S=wbeCreate(sn.mode,saved||null);WBE.on=true;WBE.D=wbeDoorCreate();WBE.D.tick=sn.tick;WBE.entered=false;wbeBuildHS();wbeSyncPpe();wbeDoorRect(true);wbeDoorEmit(sn)}
function wbeStop(){const was=WBE.on;WBE.on=false;wbeDoorRect(false);if(was&&WBE.D&&WBE.D.state!=='open'){WBE.D.state='open';WBE.D.reason='';wbeDoorEmit(null)}}
if(typeof BIO!=='undefined'&&BIO.on)BIO.on('wb101:end',wbeStop);
function wbeDo(c){const sn=wbSnap();if(!WBE.S||!sn)return null;c=Object.assign({},c,{tick:sn.tick,t:sn.seconds});const r=WBE.S.apply(c);wbeAfter(r,c,sn);return r}
function wbeAfter(r,c,sn){if(!r||r.debounced||r.silent)return;const exam=sn.mode==='exam';
 if(r.rec)wbEmit('wb101:entry',Object.assign({mode:sn.mode},r.rec));
 if(r.accepted){
  if(c.action==='badge'){wbCue('operator:badge',{hs:'wbe:badge'},null,sn);wbeSfx('badge');if(!exam)toast('Ausweis akzeptiert (simuliert). Die Garderobentür ist frei.')}
  else if(c.action==='take'){const it=WBE_ITEMS.find(q=>q.k===c.item);wbeSyncPpe();wbCue('operator:gown',{item:it.k,hs:it.hs,complete:!!r.complete},null,sn);wbeSfx(it.k);if(!exam)toast(it.n+' angelegt.');
   if(r.complete){if(!sn.flags.ppe)wbgCmd({action:'ppe',value:1});if(!exam)toast('PSA vollständig. Der Ausgang ist frei.')}}}
 else{wbCue('entry:denied',{reason:r.outcome,where:c.where||null,item:c.item||null},null,sn);wbeSfx('deny');toast(r.reason)}
 try{wbgSaveGame()}catch(e){}}
/* frame: door state machine, collider, attempts to pass a locked door (touching the leaf) */
function wbeTick(sn){if(!WBE.S||!WBE.on)return false;if(WBG.pose||PL.fl!==0||PL.st||PL.lift)return true;
 const D=WBE.D,dist=Math.hypot(PL.x-WBE_DOOR_C[0],PL.z-WBE_DOOR_C[1]),side=PL.z>WBE_DOOR_C[1]?'in':'out';
 const ch=wbeDoorStep(D,{tick:sn.tick,dist,side,badge:WBE.S.badge(),done:WBE.S.done()||!!sn.flags.ppe});if(ch)wbeDoorEmit(sn);
 wbeDoorRect(D.state!=='open');
 if(D.state==='locked'&&PL.x>13.7&&PL.x<15.5){if(side==='out'&&PL.z>=7.79)wbeDo({action:'gate',where:'in'});else if(side==='in'&&PL.z<=8.61)wbeDo({action:'gate',where:'out'})}
 return true}
function wbeRowText(r){if(r.action==='badge'&&r.accepted)return 'Ausweis am Leser (simuliert)';if(r.action==='take'&&r.accepted)return 'Angelegt: '+((WBE_ITEMS.find(q=>q.k===r.item)||{}).n||r.item);return 'Abgelehnt: '+(r.reason||'')}
function wbeLogHtml(){if(!WBE.S)return '<small>Noch keine Einträge.</small>';const L=WBE.S.snapshot().log;return L.length?L.map(r=>'<div>'+esc(wbgT(r.t))+' · '+esc(wbeRowText(r))+'</div>').join(''):'<small>Noch keine Einträge.</small>'}

/* ---------- objective: HUD dock, objective box, guide arrow, Alex (guided only; exam shows nothing helpful) ---------- */
function wbgNow(){const sn=wbgSn();if(!sn)return null;
 if(sn.mode==='exam')return {exam:true,key:'exam',title:'Einwaage WB-101 · Prüfung',hint:'',target:null,kind:'row'};
 const k=wbgKey(sn),x=wbgText(k);let kind='go',target=WBG_TARGET[k]||null,title=x.title,hint=x.hint;
 if(k==='awaitReview'){kind='wait';target=null}
 else if(k==='review'||k==='done'){kind='tab';target=null}
 else if(WBG.op2.task&&(k==='secondCheck'||k==='secondVisum')){kind='wait';target=null;title='Reto Ammann (simuliert) kommt zur Waage';hint='Er prüft und gibt dann die Bestätigung ab.'}
 return {exam:false,key:k,title,hint,alex:x.alex,target,kind,busy:!!WBG.op2.task}}
{const ob0=uxObjective;uxObjective=function(){if(!WBG.on)return ob0.apply(this,arguments);const n=WBG.now||wbgNow();if(!n||!GM.started||GM.over)return null;
  {const sn=wbgSn(),o=sn&&sn.mode!=='exam'&&sn.flags.ppe&&typeof cpLmraObjective==='function'?cpLmraObjective():null;if(o)return o}   /* in production without the entry review: LMRA first */
  if(n.exam)return {k:'row',ic:'tab',title:n.title,sub:'Prüfung: du arbeitest ohne Hilfe'};
  if(n.kind==='wait')return {k:'wait',ic:'wait',title:n.title,sub:n.hint};
  if(n.kind==='tab')return {k:'tab',ic:'tab',tab:1,title:n.title,sub:n.hint};
  const h=n.target?HSI[n.target]:null;return h?{k:'go',ic:'go',h,title:n.title,sub:n.hint}:{k:'row',ic:'tab',title:n.title,sub:n.hint}}}
{const ms0=mhState;mhState=function(){if(!WBG.on)return ms0.apply(this,arguments);
  const n=WBG.now||wbgNow(),touch=mhTouch(),sc=wbScore(),sn=wbSnap(),o={k:'',obj:'',more:'',dest:'',ctl:'',prog:'',bar:0,go:false,tab:false};
  if(!n||!sn)return o;
  if(n.exam){o.k='Einwaage WB-101 · Prüfung';o.obj='Führe die Einwaage nach Wägeauftrag allein durch.';o.dest='Prüfung: den Weg findest du selbst';o.ctl=touch?'Tablet antippen':'Tab · Tablet mit dem Batch Record';o.prog='Sitzungszeit '+wbgT(sn.seconds);return o}
  o.k='Jetzt';o.obj=n.title;o.more=n.hint;o.prog='Schritt '+sc.milestones+' von '+sc.of+' · Sitzungszeit '+wbgT(sn.seconds);o.bar=sc.milestones/sc.of;
  const h=n.target&&n.kind==='go'?HSI[n.target]:null;
  if(h){o.dest=mhWhere(h);const reach=h.fl===PL.fl&&hsReach(h);if(reach)o.ctl=touch?'Gelbe Taste antippen':'E drücken';else{o.ctl='Der gelben Spur am Boden folgen';o.go=h.fl===PL.fl}return o}
  if(n.kind==='tab'){o.tab=true;o.dest='Tablet';o.ctl=touch?'Tablet antippen: Batch Record':'Tab · Tablet: Batch Record öffnen';return o}
  o.dest='Warten';o.ctl='Die Zeit läuft im Hintergrund weiter';return o}}
function wbgFollow(sn){const n=WBG.now=wbgNow();if(!n)return;
 const sig=n.key+'|'+(n.busy?1:0)+'|'+(n.target||'');if(sig!==WBG.key){WBG.key=sig;
  wayTo(n.exam||!n.target?null:n.target);
  /* Alex's line is spoken by the intent layer (demonstrate/respond), not here */}}

/* ---------- HUD details: clock = station clock, no legacy progress ---------- */
function wbgHud(){const sn=wbSnap();if(!sn)return;const c=$('#clk'),d=$('#day'),p=$('#fieldprogress');
 if(c){const v=wbgT(sn.seconds);if(c.textContent!==v)c.textContent=v}if(d&&d.textContent!=='WB-101')d.textContent='WB-101';if(p)p.hidden=true}

/* ---------- tablet: WB-101 pane with the Batch Record ---------- */
const WBG_CSS=`#app.wbg #ttabs button:not([data-tt="wb"]){display:none!important}#app.wbg .tpan:not(#tt-wb){display:none!important}
#app.wbg #fieldprogress,#app.wbg #bio-tab-progress{display:none!important}
#tt-wb{padding:14px 16px}#tt-wb h3{margin:0 0 4px;font-size:17px}#tt-wb small{color:#aeb9c2}#tt-wb .wbg-st{margin:10px 0;padding:10px 12px;border:1px solid #3a4650;border-radius:8px;background:#1d252c}
#tt-wb .wbg-st b{display:block;margin-bottom:2px}#tt-wb .wbg-b{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}#tt-wb .wbg-b button{min-height:40px}`;
function wbgTabletBuild(){if($('#tt-wb'))return;const st=document.createElement('style');st.id='wbg-css';st.textContent=WBG_CSS;document.head.appendChild(st);
 const scr=$('#brw .scr'),tabs=$('#ttabs');if(!scr||!tabs)return;
 const b=document.createElement('button');b.dataset.tt='wb';b.className='on';b.textContent='Einwaage';b.onclick=()=>ttab('wb');tabs.appendChild(b);
 const p=document.createElement('div');p.className='tpan';p.id='tt-wb';p.hidden=true;
 p.innerHTML='<h3>Einwaage WB-101</h3><small id="wbg-mode"></small><div class="wbg-st" id="wbg-st" role="status"></div><div class="wbg-b"><button type="button" class="b pri" id="wbg-rec">Batch Record öffnen</button><button type="button" class="b" id="wbg-res" hidden>Ergebnis ansehen</button><button type="button" class="b" id="wbg-new">Zurück zum Titel</button></div><h4>Zutritt und PSA</h4><div class="qs" id="wbg-entry"></div><p class="qs">Alle Personen außer dir sind simuliert. Trainingsdatensatz, keine Qualifizierung.</p>';
 scr.appendChild(p);
 $('#wbg-rec').onclick=()=>{if(typeof wbRecordOpen==='function')wbRecordOpen();else toast('Der Batch Record ist noch nicht verfügbar')};
 $('#wbg-res').onclick=()=>wbgResult();
 $('#wbg-new').onclick=()=>{try{wbgSaveGame()}catch(e){}location.reload()}}
{const tt0=ttab;ttab=function(k){const r=tt0.apply(this,arguments);if(WBG.on){for(const q of $$('#brw .tpan'))q.hidden=q.id!=='tt-wb';$$('#ttabs button').forEach(b=>b.classList.toggle('on',b.dataset.tt==='wb'));GM.tt='wb';WBG.tabSig='';wbgTabletRender()}return r}}
function wbgTabletRender(){const sn=wbgSn(),el=$('#wbg-st');if(!sn||!el||!$('#app').classList.contains('tab-on'))return;const n=WBG.now||wbgNow(),sc=wbScore();
 const sig=[sn.mode,sn.flags.reviewed,sc.milestones,n&&n.key,n&&n.title,Math.floor(sn.seconds/5),WBE.S?WBE.S.score().events:0].join('|');if(sig===WBG.tabSig)return;WBG.tabSig=sig;
 const en=$('#wbg-entry');if(en)en.innerHTML=wbeLogHtml();
 $('#wbg-mode').textContent=(sn.mode==='exam'?'Prüfung':'Geführt')+' · Sitzungszeit '+wbgT(sn.seconds);
 const now=sn.flags.reviewed?'Einwaage abgeschlossen. Der Batch Record ist geschlossen.':sn.mode==='exam'?'Prüfung läuft. Der Batch Record zeigt, was bisher erfasst wurde.':(n?n.title:'');
 el.innerHTML='<b>'+(sn.flags.reviewed?'Fertig':sn.mode==='exam'?'Prüfung':'Nächster Schritt')+'</b>'+esc(now)+(sn.mode!=='exam'&&n&&n.hint&&!sn.flags.reviewed?'<br><small>'+esc(n.hint)+'</small>':'')+'<br><small>Meilensteine '+sc.milestones+' von '+sc.of+'</small>';
 $('#wbg-res').hidden=!sn.flags.reviewed}

/* ---------- end of session: announced once on the bus (the session itself stays readable for the result card) ---------- */
function wbgAnnounceEnd(){if(WBG.endSent)return;WBG.endSent=true;const sn=wbSnap();wbEmit('wb101:end',{score:wbScore(),mode:sn.mode,scenario:sn.scenario,complete:true,entry:WBE.S?WBE.S.score():null});wbgSaveGame()}
function wbgResult(){if(!wbgSn())return;if(typeof wbResultOpen==='function'&&wbResultOpen())return;
 const s=wbScore();card({title:'Ergebnis Einwaage WB-101',sub:'Trainingsbewertung (synthetisch)',body:`<p>Meilensteine ${s.milestones} von ${s.of}, kritische Fehler ${s.critical}, abgelehnte Eingaben ${s.rejected}, Abweichungen ${s.deviations}.</p><p>${s.complete?(s.passed?'Bestanden.':'Nicht bestanden.'):'Noch nicht abgeschlossen.'}</p>`,btns:[{l:'Schliessen',c:'big'}]})}

/* gate: the changing room is only left with the base PPE on (QA F06: a short walk out bypassed it). Pure rule on the controller flag:
   the last position inside the changing room is restored, nothing is mutated in the process. */
function wbgPpeGate(sn){if(sn.flags.ppe||PL.fl!==0||PL.st||PL.lift||WBG.pose)return;
 if(roomOf(PL)==='spog'){WBG.safe={x:PL.x,z:PL.z,ry:PL.ry};return}
 if(WBG.safe){const q=WBG.safe;teleport({x:q.x,z:q.z,fl:0},q.ry);toast('Zutritt nur mit Basis-PSA: zuerst im Spind anlegen.')}}

/* ---------- frame: runs only while the game runs and no modal is open (fieldTick wrap), like the station clock ---------- */
function wbgTick(){if(!WBG.on||!wbActive())return;const sn=wbSnap();if(!sn)return;
 wbgHsSync();
 if(NPC.op2&&HSI['npc:op2']&&HSI['npc:op2'].lbl&&!HSI['npc:op2'].wbg){HSI['npc:op2'].wbg=1;HSI['npc:op2'].lbl=()=>'Reto Ammann · simuliert'}
 if(NPC.trainer&&HSI['npc:trainer']&&HSI['npc:trainer'].lbl&&!HSI['npc:trainer'].wbg){HSI['npc:trainer'].wbg=1;HSI['npc:trainer'].lbl=()=>'Alex · Ausbilderin · simuliert'}
 /* PPE from the locker: evaluated once when the locker card closes */
 if($('#card .ppe-locker'))WBG.ppeCard=true;
 if(WBG.ppeCard&&!$('#card .ppe-locker')){WBG.ppeCard=false;const have=ppeHas('base');
  if(have&&!sn.flags.ppe)wbgCmd({action:'ppe',value:1});
  else if(!have&&sn.flags.ppe)wbgCmd({action:'ppe',value:0});
  else if(!have&&sn.mode!=='exam')toast('Die Basis-PSA ist noch nicht vollständig.')}
 if(!wbeTick(sn))wbgPpeGate(sn);
 wbgOp2Tick(sn);wbgQaTick(wbSnap());
 const s2=wbSnap();wbgFollow(s2);
 if(s2.flags.reviewed)wbgAnnounceEnd();
 if(s2.flags.reviewed&&!WBG.resultShown&&$('#card').hidden){WBG.resultShown=true;wbgResult()}
 wbgTabletRender()}
{const ft0=fieldTick;fieldTick=function(){const r=ft0.apply(this,arguments);try{wbgTick()}catch(e){console.error('wbg tick',e)}return r}}

/* ---------- start / resume ---------- */
function wbgModeFor(lvl){return lvl===2?['exam','exam']:lvl===1?['guided','sensor-fault']:['guided','wrong-label']}
function wbgSaveGame(){if(!WBG.on)return;try{localStorage.setItem(WBG.KEY,JSON.stringify({v:1,lvl:WBG.lvl,ended:!!WBG.endSent,pos:{x:PL.x,z:PL.z,fl:PL.fl,ry:PL.ry},entry:WBE.S?WBE.S.save():null}))}catch(e){}}
/* Enter WB-101 mode after the legacy start chain has prepared the world (player in the changing room, HUD, tablet, safety review armed) */
function wbgEnter(o){wbgFreeHands();WBG.on=true;WBG.lvl=o.lvl;WBG.endSent=!!o.ended;WBG.finish=false;WBG.resultShown=false;WBG.key=null;WBG.now=null;WBG.tabSig='';
 WBG.op2={task:null,phase:null,until:0,spot:null,retry:0};
 const sn=wbSnap();MODE=sn&&sn.mode==='exam'?'exam':'guided';try{$('#mode').value=MODE}catch(e){}
 GM.mis=WBG_MIS;GM.lvl=o.lvl;GM.end=ST.length;GM.over=false;GM.training=false;GM.name=o.uid;
 FLD.on=false;if(typeof evSetup==='function')evSetup(0);EVS.plan=[];EVS.fired={};ispPlan(0,0,GM.end);
 GM.pg=null;GM.pgDone=true;
 if(NPC.trainer)NPC.trainer.vis=true;   /* Alex stays in both modes: guided = instructor, exam = silent observer (only 'observe' intents, say:null, see the intent layer) */
 if(!o.ended&&!o.resumed)wbgStartPos();
 if(!o.ended&&sn){let sv=o.entry||null;if(!sv&&o.resumed&&sn.flags.ppe)sv={badge:true,worn:WBE_ITEMS.map(i=>i.k),err:{order:0,badge:0,gate:0},log:[],seq:0,lastGate:null,lastReason:''};wbeStart(sn,sv)}else wbeStop();
 $('#app').classList.add('wbg');wbgTabletBuild();wbgBuildHS();wbayReset();
 try{if(MH.el){MH.dock.hidden=false;MH.sig='';mhTick(0)}}catch(e){console.error('wbg hud',e)}
 lastStep=-1;ttab('wb');updateUI(true);try{gmSave()}catch(e){}wbgSaveGame()}
/* the slice starts in the Garderobe entrance (pose P1), not in the middle of the room */
function wbgStartPos(){teleport({x:WBG_ENTRY.x,z:WBG_ENTRY.z,fl:0},WBG_ENTRY.ry);PL.pt=WBG_ENTRY.pt}
function wbayReset(){const el=$('#way');if(el)el.dataset.s='';wayTo(null)}
function wbgLaunch(o){WBG.starting=true;let r;try{r=gmStartLegacy('m1',0,o.uid)}finally{WBG.starting=false}if(r===false)return false;wbgEnter(o);return true}
let gmStartLegacy=null;
/* a previous session is closed quietly when its end was already announced, otherwise wbEnd() announces the abandoned session */
function wbgDrop(){wbeStop();if(!wbActive())return;if(WBG.endSent){WBR.s=null;WBR.snap=null;WBR.seq=0}else wbEnd()}
{const gs0=gmStart;gmStartLegacy=gs0;
 gmStart=function(mid,lvl,name){if(mid!=='wb101'){wbeStop();return gs0.apply(this,arguments)}
  if(!W3.ok||![0,1,2].includes(lvl))return false;
  const sc=wbgModeFor(lvl);wbgDrop();WBG.on=false;wbStart(sc[0],sc[1]);
  if(!wbgLaunch({lvl,uid:name||'OP1'})){wbEnd();return false}
  return true}}
/* Launcher for the title/Academy: mode 'guided' (scenario wrong-label) or 'exam' (scenario exam). Gating and records are the caller's business. */
function wb101Launch(mode){if(!W3.ok)return false;const lvl=mode==='exam'?2:0;if(typeof closeCard==='function'&&!$('#card').hidden)closeCard();
 if(typeof gtaStart==='function'){gtaStart('wb101',lvl);return !!GM.started&&WBG.on}return gmStart('wb101',lvl,'OP1')!==false}
if(typeof gtaLabel==='function'){const gl0=gtaLabel;gtaLabel=function(m){return m&&m.id==='wb101'?'Einwaage WB-101':gl0(m)}}
/* Save recovery (P0 2026-12-10): nothing of a WB-101 save is deleted unseen. Raw copies go to 'pharma-sim-v3.backup.*' (sim/save.js) before any key is dropped. */
function wbgBackupKeys(){const ks=[typeof WBR!=='undefined'&&WBR.key,WBG.KEY].filter(Boolean);for(const k of ks){let raw=null;try{raw=localStorage.getItem(k)}catch(e){}if(raw!=null)bsvBackup(localStorage,raw,k.replace(/[^a-z0-9]+/gi,'_'))}}
function wbgResumeFail(raws,why){for(const r of raws)if(r!=null)bsvBackup(localStorage,r,'wb');const q=bsvQuarantine(localStorage,why);
 bsvSetNote(localStorage,'Der gespeicherte Einwaage-Spielstand passt nicht zu dieser Programmversion ('+why+'). Er wurde unverändert gesichert'+(q.key?' ('+q.key+')':'')+'. Du kannst ein neues Spiel starten.');
 try{localStorage.removeItem(WBG.KEY)}catch(e){}try{location.reload()}catch(e){}return false}
function wbgResumeGame(d){if(!W3.ok)return false;let g=null,rawG=null,rawR=null;try{rawG=localStorage.getItem(WBG.KEY);rawR=localStorage.getItem(WBR.key);g=JSON.parse(rawG||'null')}catch(e){g=null}
 const r=typeof wbResume==='function'?wbResume():{ok:false};
 if(!r.ok||!g||g.v!==1)return wbgResumeFail([rawR,rawG],!r.ok?'Zustand der Einwaage nicht lesbar ('+(r.reason||'?')+')':'Sitzungsdaten fehlen')
 if(!wbgLaunch({lvl:g.lvl,uid:'OP1',ended:g.ended,resumed:true,entry:g.entry||null})){wbEnd();return false}
 wbgFreeHands();
 if(g.pos&&Number.isFinite(g.pos.x)&&Number.isFinite(g.pos.z)&&[0,1,2,3].includes(g.pos.fl))teleport(g.pos,g.pos.ry);   /* a saved position that is not valid is dropped: the session start position stays */
 if(!navFree(PL.x,PL.z,PL.fl)||!Number.isFinite(PL.y))wbsApply('void','resume');
 const sn=wbSnap();if(sn&&sn.flags.reviewed){WBG.resultShown=true;wbgResult()}
 toast('Einwaage fortgesetzt.');return true}
{const gr0=gmResume;gmResume=function(){wbgFreeHands();let L=null;try{L=bsvMigrate(localStorage.getItem(SK3),bsvCtx())}catch(e){L=null}
  if(L&&L.ok&&L.wb)return wbgResumeGame(L.d);return gr0.apply(this,arguments)}}   /* an unreadable slot goes to gmResume's quarantine path */
{const sv0=gmSave;gmSave=function(){const r=sv0.apply(this,arguments);try{wbgSaveGame()}catch(e){}return r}}
/* title screen: the saved game says what it is */
{const gm0=gmMenu;gmMenu=function(saved){try{const d=JSON.parse(localStorage.getItem(SK3)||'null');if(saved&&d&&d.GM&&d.GM.mis==='wb101')saved='Einwaage WB-101 · fortsetzen'}catch(e){}return gm0.call(this,saved)}}
/* "Spielen" never lands on the WB-101 module (it is started from the Academy) */
if(typeof gtaNext==='function'){const gn0=gtaNext;gtaNext=function(){const r=gn0.apply(this,arguments);return r==='wb101'?'full':r}}
/* Root cause of the "G2 label card does not open" failure (E2E run 8): the label card keeps the result of the LAST rating in WBUI.lab.res.
   After resolveDeviation the supply is the replacement container G2, but the card still showed the old G1 mismatch result (no rating
   buttons). A new supply container always starts with a fresh rating form. (Source fix belongs to sim/wb101-ui.js too.) */
function wbgFreshLabel(){try{if(typeof WBUI!=='undefined'&&WBUI.lab)WBUI.lab={r:{},res:null}}catch(e){console.error('wbg label reset',e)}}
if(typeof BIO!=='undefined'&&BIO.on)BIO.on('wb101:event',e=>{if(e.action==='resolveDeviation'&&e.accepted)wbgFreshLabel();if(WBG.on&&e.action==='review'&&e.accepted)WBG.finish=true;if(WBG.on&&GM.started)try{gmSave()}catch(x){}});   /* the title's Continue needs the legacy save slot (SK3) for a WB-101 session too */
/* title screen: the new station is the first thing on the home view (the Academy card does the same with prerequisites) */
function wbgTitle(){const m=$('#modal');if(!m||m.hidden||GM.started)return;const go=m.querySelector('#gt-go');if(!go||m.querySelector('#gt-wb'))return;
 const b=document.createElement('button');b.type='button';b.id='gt-wb';b.className='gt-play';b.disabled=go.disabled;
 b.innerHTML='<b>Einwaage WB-101</b><small>Wägekabine · Etikett, Vier-Augen-Prinzip, Batch Record · neu</small>';
 b.onclick=()=>{if(typeof wbacStart==='function')wbacStart('guided');else wb101Launch('guided')};go.parentNode.insertBefore(b,go);go.classList.add('alt')}
try{new MutationObserver(()=>{try{wbgTitle()}catch(e){console.error('wbg title',e)}}).observe(document.getElementById('modal')||document.body,{childList:true,subtree:true})}catch(e){}

/* ---------- slice: entrance, collision buffer in front of the lockers (QA F06: camera clipped into the lockers) ---------- */
const WBG_ENTRY={x:10.4,z:6.1,ry:-Math.PI/2,pt:-.04};   /* hall corridor, facing east along the corridor to the Garderobe door (x 14.0-15.2, z 8.2); grading pose P1 is separate (?pose=P1) */
{const wi1=worldInit;worldInit=function(){wi1();try{if(NAV[0]&&NAV[0].r)NAV[0].r.push([13.2,11.55,17.2,12.5])}catch(e){console.error('wbg nav',e)}}}

/* ---------- grading switches: ?pose=P1..P7 (camera only, look evidence, never gameplay evidence), ?perf=1 overlay ----------
   ?pose=Pn starts the guided WB-101 session like the title button does (wb101Launch), hides HUD/cards (add &hud=1 to keep them),
   puts the camera at the pose of docs/SLICE.md and announces window.__pose={name,ready:true,x,z,ry,pt}. Nothing else changes:
   the PPE gate is off in this mode, no state is written for the pose. P6 = operator at the station, P7 = P6 + tablet open.        */
const WBG_Q=(()=>{try{return new URLSearchParams(location.search)}catch(e){return new URLSearchParams('')}})();
const WBG_STATION=[-13.4,1.3,.05,-.32];   /* P6 of docs/SLICE.md when the plate/terminal hotspot does not exist yet */
const WBG_POSES={P1:[14.6,8.62,Math.PI,-.06],P2:[15.2,9.3,.92*Math.PI,-.10],P3:[15.2,11.3,.25,-.02],P4:[14.6,6.4,Math.PI/2,-.04],P5:[-13.5,3.9,0,-.10],P6:'station',P7:'station'};
const WBG_POSE_CSS='body.wbg-pose #stage>*:not(#c):not(#vig):not(#vigx):not(#fade):not(#gearv){display:none!important}body.wbg-pose #dock,body.wbg-pose #mhud,body.wbg-pose #bio-toasts,body.wbg-pose #pa,body.wbg-pose #ixchip,body.wbg-pose #toast,body.wbg-pose #shift-radio,body.wbg-pose #mini,body.wbg-pose #hudbl,body.wbg-pose #top,body.wbg-pose #side,body.wbg-pose #coach,body.wbg-pose #tabbtn,body.wbg-pose #mapbtn,body.wbg-pose #menubtn,body.wbg-pose [id^="uxa"],body.wbg-pose [class*="alex"],body.wbg-pose [id*="radio"],body.wbg-pose [class*="toast"]{display:none!important}body.wbg-pose:not(.wbg-pose-tab) #card{display:none!important}';
/* one session serves all poses: window.__poseGo('P3') re-places the camera (P6/P7 = station, P7 with the tablet); __pose.ready turns true when settled */
function wbgPoseGo(k){k=String(k||'').toUpperCase();if(!(k in WBG_POSES))return false;
 if(!$('#wbg-pose-css')){const st=document.createElement('style');st.id='wbg-pose-css';st.textContent=WBG_Q.get('hud')==='1'?'':WBG_POSE_CSS;document.head.appendChild(st)}
 document.body.classList.add('wbg-pose');document.body.classList.toggle('wbg-pose-tab',k==='P7');
 WBG.pose=k;window.__pose={name:k,ready:false};let launched=false,stable=0,closed=0,wayOff=false;
 const wait=w=>{if(window.__pose&&window.__pose.wait!==w)window.__pose.wait=w},   /* what the page is waiting for while ready is false (QA diagnosis of a stalled pose) */
  place=()=>{let q=WBG_POSES[k];if(q==='station'){const h=HSI['wb:plate']||HSI['wb:terminal'],sp=h?hsSpot(h):null;q=sp?[sp.x,sp.z,sp.ry,sp.pt]:WBG_STATION}
  PL.x=q[0];PL.z=q[1];PL.fl=0;PL.y=FLY[0];PL.ry=q[2];PL.pt=q[3];PL.st=null;return true};
 const step=()=>{if(WBG.pose!==k)return;
  if(!(window.SIMDBG&&!document.querySelector('#load')&&W3.ok)){wait('world');requestAnimationFrame(step);return}
  if(!GM.started){if(!launched){launched=true;try{wb101Launch('guided')}catch(e){console.error('wbg pose launch',e)}}wait('launch');requestAnimationFrame(step);return}
  if(!WBG.on){wait('session');requestAnimationFrame(step);return}
  if(!$('#card').hidden&&typeof closeCard==='function'&&closed++<3)closeCard();   /* bounded: a card the game re-opens every frame must not turn this loop into a ping-pong */
  if(WBG_Q.get('hud')!=='1'&&!wayOff){wayOff=true;try{wayTo(null);NPC.trainer&&(NPC.trainer.vis=false)}catch(e){}}
  place();
  const tab=$('#app').classList.contains('tab-on');if(k==='P7'&&!tab)gmTablet(true);else if(k!=='P7'&&tab)gmTablet(false);
  if(++stable<5){wait('settle');requestAnimationFrame(step);return}
  window.__pose={name:k,ready:true,x:PL.x,z:PL.z,ry:PL.ry,pt:PL.pt}};
 requestAnimationFrame(step);return true}
window.__poseGo=wbgPoseGo;
function wbgPoseBoot(){const k=(WBG_Q.get('pose')||'').toUpperCase();if(k in WBG_POSES)wbgPoseGo(k)}
{const gb0=gmBoot;if(typeof gb0==='function'){gmBoot=function(){const r=gb0.apply(this,arguments);try{wbgPoseBoot();wbgPerfBoot()}catch(e){console.error('wbg grading switches',e)}return r}}}

/* ?perf=1: fps, frame time, draw calls, triangles, geometries, textures (renderer.info) for the Mac GPU check; window.__perf holds the numbers */
function wbgPerfBoot(){if(WBG_Q.get('perf')!=='1'||typeof R3D==='undefined')return;
 const box=document.createElement('div');box.id='wbg-perf';box.style.cssText='position:fixed;left:8px;bottom:8px;z-index:99;font:600 11px/15px ui-monospace,Menlo,monospace;color:#d7f5e0;background:rgba(8,12,16,.72);padding:4px 8px;border-radius:5px;pointer-events:none;white-space:pre';document.body.appendChild(box);
 let t0=performance.now(),n=0,worst=0,last=t0;const ms=[];
 const f=now=>{n++;const d=now-last;last=now;if(d>worst)worst=d;ms.push(d);
  if(now-t0>=500){const i=R3D.info,fps=n*1000/(now-t0),avg=(now-t0)/n;ms.sort((a,b)=>a-b);const p95=ms[Math.min(ms.length-1,Math.floor(ms.length*.95))];
   const o={fps:+fps.toFixed(1),frameMs:+avg.toFixed(1),p95Ms:+p95.toFixed(1),worstMs:+worst.toFixed(1),calls:i.render.calls,triangles:i.render.triangles,geometries:i.memory.geometries,textures:i.memory.textures,pixelRatio:+R3D.getPixelRatio().toFixed(2),size:R3D.domElement.width+'x'+R3D.domElement.height};
   window.__perf=o;box.textContent=o.fps+' fps · '+o.frameMs+' ms (p95 '+o.p95Ms+', max '+o.worstMs+')\n'+o.calls+' draw calls · '+(o.triangles/1000).toFixed(0)+'k triangles\n'+o.geometries+' geometries · '+o.textures+' textures · pr '+o.pixelRatio+' · '+o.size;
   t0=now;n=0;worst=0;ms.length=0}
  requestAnimationFrame(f)};requestAnimationFrame(f)}

/* ---------- walking: one speed, independent of the frame rate ----------
   plMove() already integrates with real elapsed time (3.0 m/s, exp. acceleration/deceleration ~0.05 s, sub-steps <= 1/45 s) but read the keys
   as on/off once per frame: at 1-4 fps a short tap moved a whole frame (QA F06: a short S hold walked out of the Garderobe) and a held key
   moved by frame quantum. Pattern of the three.js PointerLockControls example (velocity from key state, damped by delta): the key state is
   integrated over the real interval since the previous frame. The held share of that interval is fed to plMove as analog input
   (the touch-stick channel W3.joy), so distance = speed x time the key was really down, at 1 fps and at 60 fps alike.              */
const WBK={dn:{},t:{},acc:{},last:0,CODES:['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown']};
function wbkDown(c,now){if(!WBK.dn[c]){WBK.dn[c]=true;WBK.t[c]=now}}
function wbkUp(c,now){if(WBK.dn[c]){WBK.acc[c]=(WBK.acc[c]||0)+now-WBK.t[c];WBK.dn[c]=false}}
/* held share (0..1) of the interval that ends at `now`; consumes the interval */
function wbkShare(c,now,span){let h=WBK.acc[c]||0;if(WBK.dn[c]){h+=now-WBK.t[c];WBK.t[c]=now}WBK.acc[c]=0;return span>0?Math.max(0,Math.min(1,h/span)):0}
function wbkInput(now){const span=WBK.last?now-WBK.last:0;WBK.last=now;if(span<=0){for(const c of WBK.CODES)WBK.acc[c]=0;return null}
 const sh={};for(const c of WBK.CODES)sh[c]=wbkShare(c,now,span);
 return {fwd:Math.min(1,sh.KeyW+sh.ArrowUp)-Math.min(1,sh.KeyS+sh.ArrowDown),side:sh.KeyD-sh.KeyA}}
try{addEventListener('keydown',e=>{if(WBK.CODES.includes(e.code))wbkDown(e.code,performance.now())},true);
 addEventListener('keyup',e=>{if(WBK.CODES.includes(e.code))wbkUp(e.code,performance.now())},true);
 const rel=()=>{const n=performance.now();for(const c of WBK.CODES)wbkUp(c,n);W3.joy.x=W3.joy.y=0};   /* focus, tab or pointer lock lost: nothing keeps walking */
 addEventListener('blur',rel);document.addEventListener('visibilitychange',()=>{if(document.hidden)rel()});document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement)rel()})}catch(e){}
{const wp0=worldPre;worldPre=function(dt){const now=performance.now();for(const c of WBK.CODES)if(WBK.dn[c]&&!KEYS[c])wbkUp(c,now);   /* legacy code cleared the key (focus lost, pointer lock): it is up */
  const a=wbkInput(now);if(!a)return wp0.apply(this,arguments);
  const sv={};for(const c of WBK.CODES){sv[c]=KEYS[c];KEYS[c]=false}const jx=W3.joy.x,jy=W3.joy.y;
  W3.joy.y=jy-a.fwd;W3.joy.x=jx+a.side;
  try{return wp0.apply(this,arguments)}finally{for(const c of WBK.CODES){if(sv[c]===undefined)delete KEYS[c];else KEYS[c]=sv[c]}W3.joy.x=jx;W3.joy.y=jy}}}

/* ---------- movement safety net (owner P0 2026-12-10: freezes, floor penetration, getting trapped) ----------
   One small watchdog on top of the existing collide()/NAV, no new movement system. Per frame (frame dt, not process time):
   - invalid state: non-finite position, inside a collider (collide() would move it), below the floor of its level -> repaired at once
     (depenetrate with collide(); y back to the floor; otherwise to the last valid position)
   - no progress: a move key / stick held for WBS_T seconds while the position stays within WBS_MOVE -> back to the last valid position that is at least
     WBS_FAR away (a ring of positions recorded every WBS_REC metres of real progress), else the nearest free point, with a short German note
   - manual: key R and the Menu entry "Position zurücksetzen" do the same on demand (the tablet/HUD entry calls WBGDBG.wbsReset)
   Characters never take part (owner/lead 2026-12-10, a fail-safe so that no character bug can trap the player): collide() only knows NAV rects/circles,
   no NPC or Alex collider exists and no character module may add one (regression-wb101-safety.js checks both).
   ?safe=0 turns the automatic part off (the manual reset stays).                                                                       */
const WBS={rec:[],still:0,wx:0,wz:0,wfl:0,n:0,last:null},WBS_T=2.0,WBS_MOVE=.15,WBS_REC=.6,WBS_FAR=.8;
function wbsStep(S,o){
 if(o.busy){S.still=0;S.wx=o.x;S.wz=o.z;S.wfl=o.fl;return null}
 if(!Number.isFinite(o.x)||!Number.isFinite(o.z)||!Number.isFinite(o.y))return {a:'void'};
 if(!o.free)return {a:'inside'};
 if(o.y<o.floorY-.05)return {a:'floor'};
 const l=S.rec[S.rec.length-1];if(!l||l.fl!==o.fl||Math.hypot(l.x-o.x,l.z-o.z)>=WBS_REC){S.rec.push({x:o.x,z:o.z,fl:o.fl});if(S.rec.length>10)S.rec.shift()}
 /* progress = ANY position change: the distance walked since the window opened counts (sliding along a jamb, a wall or the door leaf is progress);
    only a player that really stands still for WBS_T seconds with a key held is stuck */
 const d=S.lx===undefined||o.fl!==S.wfl?0:Math.hypot(o.x-S.lx,o.z-S.lz);S.lx=o.x;S.lz=o.z;S.wx=o.x;S.wz=o.z;S.wfl=o.fl;
 if(!o.held){S.still=0;S.path=0;return null}
 S.path=(S.path||0)+d;if(S.path>=WBS_MOVE){S.path=0;S.still=0;return null}
 S.still+=o.dt;if(S.still>=WBS_T){S.still=0;S.path=0;return {a:'stuck'}}return null}
/* where to put the player: last recorded valid position >= WBS_FAR away, else the nearest free point on a ring search, else null */
function wbsTarget(S,x,z,fl,far){
 for(let i=S.rec.length-1;i>=0;i--){const r=S.rec[i];if(r.fl===fl&&(!far||!Number.isFinite(x)||Math.hypot(r.x-x,r.z-z)>=WBS_FAR)&&navFree(r.x,r.z,r.fl))return r}
 const cx=Number.isFinite(x)?x:0,cz=Number.isFinite(z)?z:0;
 for(let rad=.25;rad<=3;rad+=.25)for(let k=0;k<16;k++){const a=k*Math.PI/8,px=cx+Math.sin(a)*rad,pz=cz+Math.cos(a)*rad;if(Math.hypot(px-cx,pz-cz)>=(far?WBS_FAR:0)&&navFree(px,pz,fl))return {x:px,z:pz,fl}}
 return null}
function wbsFloorOk(fl){return fl===0||fl===1||fl===2||fl===3}
/* the way on: 1.2 m along the planner route from here to the standing spot of the current objective (guided/practice only: the exam gives no hint).
   Never touches the controller, the entrance record or the score: only PL moves. */
function wbsObjectiveHS(){try{const n=WBG.on?wbgNow():null;if(n&&!n.exam&&n.target&&HSI[n.target])return HSI[n.target];if(typeof W3!=='undefined'&&W3.way&&HSI[W3.way]&&!(n&&n.exam))return HSI[W3.way]}catch(e){}return null}
function wbsAlong(path,len){let acc=0;for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],d=Math.hypot(b.x-a.x,b.z-a.z);if(acc+d>=len){const k=(len-acc)/(d||1);return {x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k}}acc+=d}return path.length?{x:path[path.length-1].x,z:path[path.length-1].z}:null}
function wbsForward(fl){const h=wbsObjectiveHS();if(!h||h.fl!==fl||typeof navLeg!=='function'||typeof hsSpot!=='function')return null;
 const sp=hsSpot(h,p=>navFree(p.x,p.z,fl));if(!sp)return null;const path=navLeg({x:PL.x,z:PL.z},{x:sp.x,z:sp.z},fl);if(!path||path.length<2)return null;
 let total=0;for(let i=1;i<path.length;i++)total+=Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z);if(total<.6)return null;
 const p=wbsAlong(path,Math.min(1.2,total));if(!p||!navFree(p.x,p.z,fl)||Math.hypot(p.x-PL.x,p.z-PL.z)<.4)return null;return {x:p.x,z:p.z,fl}}
function wbsApply(act,why){
 const fl=wbsFloorOk(PL.fl)?PL.fl:0;let note=false;
 if(act==='floor'){PL.y=FLY[fl];WBS.last={act,why};return}
 if(act==='inside'){const q=collide(PL.x,PL.z,fl);if(navFree(q[0],q[1],fl)){PL.x=q[0];PL.z=q[1];PL.y=FLY[fl];PL.vx=PL.vz=0;WBS.last={act,why};return}act='void'}
 const t=(act==='stuck'&&wbsForward(fl))||wbsTarget(WBS,PL.x,PL.z,fl,act!=='void')||wbsTarget(WBS,NaN,NaN,0,false)||{x:WBG_ENTRY.x,z:WBG_ENTRY.z,fl:0};
 PL.vx=PL.vz=0;PL.lift=null;PL.sg=null;teleport({x:t.x,z:t.z,fl:t.fl},PL.ry);WBS.n++;WBS.last={act,why,x:t.x,z:t.z,fl:t.fl};WBS.still=0;WBS.wx=PL.x;WBS.wz=PL.z;WBS.wfl=PL.fl;
 if(typeof toast==='function')toast('Position zurückgesetzt');try{BIO.emit('wb101:safe',{act,why,x:t.x,z:t.z,fl:t.fl})}catch(e){}}
function wbsReset(){if(!W3.ok||!GM.started||GM.over||WBG.pose)return false;if(PL.st!=null)return false;wbsApply('stuck','manual');return true}
function wbsTick(dt){
 if(WBG_Q.get('safe')==='0'||!W3.ok||!GM.started||GM.over||WBG.pose)return;
 /* a movement lock that never ends (an interaction that lost its end) must not freeze the player: released after 5 s of frames */
 if(PL.lock>0&&!PL.lift&&!PL.sg&&PL.st==null&&!(typeof gmBlocked==='function'&&gmBlocked())){WBS.lockT=(WBS.lockT||0)+dt;if(WBS.lockT>5){PL.lock=0;WBS.lockT=0;WBS.last={act:'lock',why:'auto'}}}else WBS.lockT=0;
 const busy=!!(PL.lift||PL.sg||PL.lock>0||PL.st!=null||(typeof gmBlocked==='function'&&gmBlocked())||VIEW!=='fp');
 const held=!!(KEYS.KeyW||KEYS.KeyS||KEYS.KeyA||KEYS.KeyD||KEYS.ArrowUp||KEYS.ArrowDown||WBK.dn.KeyW||WBK.dn.KeyS||WBK.dn.KeyA||WBK.dn.KeyD||Math.abs(W3.joy.x)>.2||Math.abs(W3.joy.y)>.2);
 const fl=wbsFloorOk(PL.fl)?PL.fl:0,free=Number.isFinite(PL.x)&&Number.isFinite(PL.z)?navFree(PL.x,PL.z,fl):false;
 const a=wbsStep(WBS,{dt,held,x:PL.x,z:PL.z,y:PL.y,fl:PL.fl,floorY:FLY[fl],free,busy});if(a)wbsApply(a.a,'auto')}
{const ws0=worldPre;worldPre=function(dt){const r=ws0.apply(this,arguments);try{wbsTick(dt)}catch(e){console.error('wbs',e)}return r}}
try{addEventListener('keydown',e=>{if(e.code!=='KeyR'||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;const tg=e.target;if(tg&&/INPUT|TEXTAREA|SELECT/.test(tg.tagName))return;if(typeof gmBlocked==='function'&&gmBlocked())return;wbsReset()})}catch(e){}
{const mb0=gmMenuBtn;gmMenuBtn=function(){mb0.apply(this,arguments);try{const o=$('#card .opts');if(!o||$('#wbs-reset')||!GM.started||GM.over)return;const b=document.createElement('button');b.className='opt';b.id='wbs-reset';b.innerHTML='<span>Position zurücksetzen (R)</span>';b.onclick=()=>{closeCard();wbsReset()};o.appendChild(b)}catch(e){console.error('wbs menu',e)}}}

/* Mouse look must never depend on a prompt, a marker or a hand interaction (QA 1680c6c 03-cont-cur: drag in front of Alex did not turn the view).
   world.js turns the view from a pointerdown on the canvas only; a hotspot marker button (.hsm, e.g. Alex's "Sprechen") or the prompt over the canvas takes that
   pointerdown. Fallback: a drag that starts on the canvas, a marker or the prompt turns the view here whenever the world's own handler did not turn it in the same
   event; a drag longer than 8 px does not count as a click on the marker under it. Not active while the pointer is locked, a card is open, or a held object is manipulated. */
const WBL={d:null,drag:false};
try{document.addEventListener('pointerdown',e=>{WBL.d=null;WBL.drag=false;if(e.pointerType==='mouse'&&e.button!==0)return;if(typeof VIEW==='undefined'||VIEW!=='fp'||FPC.lock||(typeof gmBlocked==='function'&&gmBlocked()))return;
  const tg=e.target;if(!tg||!(tg.id==='c'||(tg.closest&&tg.closest('#hsl,#prompt'))))return;WBL.d={x:e.clientX,y:e.clientY,id:e.pointerId,m:0,ry:PL.ry,pt:PL.pt,t:e.pointerType}},true);
 document.addEventListener('pointermove',e=>{const d=WBL.d;if(!d||e.pointerId!==d.id)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;d.x=e.clientX;d.y=e.clientY;d.m+=Math.abs(dx)+Math.abs(dy);if(d.m>8)WBL.drag=true;
  if(PL.ry===d.ry&&PL.pt===d.pt&&(typeof HX==='undefined'||HX.mode==='idle')){const k=(d.t==='touch'?.006:.0042)*FPC.sens;fpLook(-dx*k,-dy*k)}d.ry=PL.ry;d.pt=PL.pt});
 const end=()=>{WBL.d=null;setTimeout(()=>{WBL.drag=false},0)};document.addEventListener('pointerup',end,true);document.addEventListener('pointercancel',end,true);
 document.addEventListener('click',e=>{if(WBL.drag&&e.target&&e.target.closest&&e.target.closest('#hsl,#prompt')){e.stopPropagation();e.preventDefault()}},true)}catch(e){}
/* a hand interaction that survived a resume or a session start must not hold the view: released (no-op when idle) */
function wbgFreeHands(){try{if(typeof hxCancel==='function'&&typeof HX!=='undefined'&&HX.mode!=='idle')hxCancel('session')}catch(e){}}

/* observation handles for tests (the game scripts live in a block scope: consts are not window properties) */
window.WBGDBG={wbgSightBlocked,wbgWallBetween,wbsForward,NAV,wbsStep,wbsTarget,wbsReset,WBS,wbgBoothSpot,wbgBehindWall,WBG_STAND,WBG,WBALEX,WBE,WBE_ITEMS,wbeDo,wbDoorState,wbgNow,wbgOp2Ask,wbgUse,WBCUE,W3,WBR,hsReach,hsPos,WBK,wbkInput,WBTXT:typeof WBTXT!=='undefined'?WBTXT:null};

/* ================= WB-101 VIEWS (UI/UX specialist) =================
   HMI terminal (non-modal docked panel), pre-check, label inspection, deviation report, Batch Record view, result/debrief.
   Reads wbSnap()/wbTags()/wbTrend()/wbRecord()/wbScore(); sends commands only through wbCmd(). Holds no process values:
   everything shown is formatted from the controller's snapshot/tags. Process display is rendered from wbOnFrame/bus callbacks,
   never from timers. UI-only state (open/closed, selected ratings, typed text, last message) lives in WBUI.
   Text: Swiss Standard German (no ss-ligature), synthetic data only. See docs/ART_DIRECTION.md and sim/wb101.css.

   Entry points for the lead (hotspots/tablet): wbTerminalOpen() wbTerminalClose() wbPrecheckOpen() wbLabelOpen()
   wbDeviationOpen() wbRecordOpen() wbResultOpen(). Each returns false when no WB-101 session exists. */
const WBUI={el:null,on:false,r:{},btn:{},msg:null,blocked:{},alarmAt:null,unsub:null,trKey:'',
 lab:{r:{},res:null},dev:{text:'',msg:null},pc:{msg:null},rec:{msg:null}};

/* ---------- text: single source is WBTXT (sim/wb101-text.js, loaded before this module); minimal fallback only if it is missing (dev page) ---------- */
const WBUI_G=x=>x==null?'----':(Math.round(x*10)/10).toFixed(1).replace('.',',').replace('-','\u2212')+' g';
const WBUI_TX=typeof WBTXT!=='undefined'?WBTXT:{outcome:{},outcomeCritical:{},accepted:{},next:{},debrief:{},deviation:{reasons:[],fields:{}},glossary:[],fill:(t)=>t,debriefKey:()=>'incomplete'};
const WBUI_PRE={status:'Gerätestatus',cal:'Kalibrierung',zero:'Nullpunkt',hood:'Absaugung'};
const WBUI_F=Object.assign({material:'Material',lot:'Charge',status:'Status',expiry:'Verfall'},WBUI_TX.deviation.fields||{});
const WBUI_ACT={ppe:'PSA',hood:'Absaugung',precheck:'Vorkontrolle',equipment:'Vorkontrolle',viewLabel:'Etikett ansehen',label:'Etikettenprüfung',reportDeviation:'Abweichung melden',resolveDeviation:'Abweichungsprüfung',
 secondCheck:'Zweitkontrolle',tare:'Tarieren',start:'Start',stop:'Stopp',ack:'Quittieren',confirmWeight:'Gewicht übernehmen',applyLabel:'Etikett drucken',secondVisum:'Zweites Visum',review:'Abschluss',
 placeContainer:'Gebinde auflegen',removeContainer:'Gebinde abnehmen',dose:'Dosieren',remove:'Entnehmen',shield:'Zugluftschutz',fault:'Störung',sensor_alarm:'Alarm Messsignal',boothTruth:'Szenario'};
/* which terminal button the controller's next-step hint refers to (guided mode only) */
const WBUI_NEXTBTN={tare:'tare',start:'start',ack:'ack',clearCause:'shield',confirmWeight:'confirm',remove:'remove',applyLabel:'print',placeContainer:'pan'};
const WBUI_CAUSE={draft:'Zugluftschutz offen (Zugluft)',signal:'Wägesignal ausgefallen'};
/* ONE alarm language for terminal, booth HMI, tablet and HUD: same text, one priority colour set (ISA-101: high = red diamond), ack state, time from the
   simulation clock. Built only from wbSnap(); the raise time comes from the event record, the ack time from the accepted ack event. */
const WBAL={high:{fg:'#c4372b',soft:'#f7e1de',ink:'#6e1a12',shape:'diamond',name:'hoch'},med:{fg:'#e08a00',soft:'#fbefd5',ink:'#5a3a00',shape:'triangle',name:'mittel'},low:{fg:'#2f7fa8',soft:'#e1eef6',ink:'#14324f',shape:'square',name:'niedrig'}};
function wbAlarmView(sn){
 sn=sn||(typeof wbSnap==='function'?wbSnap():null);if(!sn||!sn.balance||!sn.balance.alarm)return null;
 const B=sn.balance,ack=!!B.acknowledged,q=WBUI_QW[B.quality]||B.quality,cause=sn.cause?WBUI_CAUSE[sn.cause]:(B.quality==='bad'?'Wägebereich überschritten (Überlast)':'Messsignal ungültig');
 if(WBUI.alarmAt==null&&typeof wbRecord==='function'){const r=wbRecord(),ex=r?r.exceptions.filter(x=>x.action==='sensor_alarm'&&x.outcome==='active'):[];if(ex.length)WBUI.alarmAt=ex[ex.length-1].at}
 const head=ack?'ALARM quittiert, Ursache aktiv':'ALARM aktiv',since=WBUI.alarmAt,ackAt=ack?WBUI.ackAt:null;
 return {id:'WB-101.WI-101.NET.ALM',prio:'high',col:WBAL.high,state:ack?'ack':'unack',head,quality:q,cause,text:head+' · '+q+' · '+cause,short:(ack?'ALARM quittiert':'ALARM')+' · '+q,
  since,ackAt,when:(since!=null?'seit '+wbuiT(since):'')+(ackAt!=null?' · quittiert '+wbuiT(ackAt):'')}}
const WBUI_FEED={off:'AUS',coarse:'GROB',fine:'FEIN'};
const WBUI_QW={bad:'SCHLECHT',stale:'VERALTET',good:'GUT'};

/* German reason for an outcome code; critical events use WBTXT.outcomeCritical when it has the code */
function wbuiReason(code,e){
 const T=WBUI_TX;let tx=e&&e.critical&&T.outcomeCritical[code]?T.outcomeCritical[code]:T.outcome[code];
 if(tx==null)return null;if(e&&e.critical&&!T.outcomeCritical[code])tx='Kritischer Fehler. '+tx;return tx}
function wbuiNext(k){const n=WBUI_TX.next[k];return n?n.title:k}
/* text for one controller event: {text,kind:'ok'|'rej'|'crit'|'sys'} */
function wbuiMsg(e){
 const T=WBUI_TX;
 if((e.action==='sensor_alarm'&&e.outcome==='active'||e.action==='ack'&&e.accepted)&&typeof wbAlarmView==='function'){const av=wbAlarmView();if(av)return {text:av.text+(av.when?' ('+av.when+')':''),kind:e.action==='ack'?'sys':'rej'}}/* one alarm language: the same text as terminal, booth HMI and tablet */
 if(e.action==='sensor_alarm')return {text:T.outcome[e.outcome]||(e.outcome==='active'?'Alarm: Messsignal ungültig.':'Alarm beendet.'),kind:e.outcome==='active'?'rej':'sys'};
 if(!e.accepted)return {text:wbuiReason(e.outcome,e)||('Befehl abgelehnt (Code '+e.outcome+').'),kind:e.critical?'crit':'rej'};
 let tx=e.outcome==='accepted'?(T.accepted[e.action]||T.outcome.accepted):T.outcome[e.outcome];
 if(tx==null)tx='Ausgeführt: '+(WBUI_ACT[e.action]||e.action)+'.';
 if(e.outcome==='precheck_item')tx=(WBUI_PRE[e.item]||e.item)+': '+(e.judged==='ok'?'i.O.':'Mangel')+' beurteilt. '+tx;
 else if(e.outcome==='removed'&&e.u!=null)tx+=' ('+WBUI_G(e.u/10)+')';
 else if(e.action==='confirmWeight'&&e.netU!=null)tx+=' ('+WBUI_G(e.netU/10)+')';
 else if(e.action==='tare'&&e.tareU!=null)tx+=' ('+WBUI_G(e.tareU/10)+')';
 return {text:tx,kind:'ok'}}
function wbuiWho(a){const P=typeof WB101_CFG!=='undefined'?WB101_CFG.people:{};
 if(a==='operator')return 'Operator';if(a==='simulated_second_operator')return ((P.second||'Zweite Person').split(' · ')[0])+' (simuliert)';
 if(a==='simulated_reviewer')return ((P.reviewer||'QA').split(' · ')[0])+' (simuliert)';if(a==='simulation')return 'System (simuliert)';return a||'';}
const wbuiT=s=>{s=Math.max(0,Math.floor(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const wbuiN=(v,p)=>v==null?'----':(Math.round(v*Math.pow(10,p))/Math.pow(10,p)).toFixed(p).replace('.',',').replace('-','−');
/* tolerance status, the same words on every WB-101 display (docked terminal, 3D indicator, 3D faceplate, tablet widget).
   ISA-101 calm normal: dosing below the Soll is the normal working state (neutral, shows the rest to the Soll); only a value above the
   tolerance band is abnormal (warn). Reads wbSnap() only: balance quality and net, inTolerance, deltaU (0,1 g units). */
function wbuiTol(sn){const B=sn&&sn.balance;
 if(!B||B.quality!=='good')return {k:'na',t:'Kein gültiger Wert',v:'----',warn:false};
 if(B.net==null||sn.deltaU==null)return {k:'na',t:'Abweichung vom Soll',v:'----',warn:false};
 const d=sn.deltaU/10;
 if(sn.inTolerance)return {k:'in',t:'in Toleranz · Abweichung',v:(d>0?'+':'')+wbuiN(d,1)+' g',warn:false};
 if(d<0)return {k:'under',t:'unter Soll · Rest',v:wbuiN(-d,1)+' g',warn:false};
 return {k:'over',t:'über Toleranz · Abweichung',v:'+'+wbuiN(d,1)+' g',warn:true}}
const wbuiSet=(el,tx)=>{if(el&&el.textContent!==tx)el.textContent=tx};
const wbuiAttr=(el,k,v)=>{if(!el)return;if(v==null||v===false){if(el.hasAttribute(k))el.removeAttribute(k)}else if(el.getAttribute(k)!==String(v))el.setAttribute(k,v)};
const wbuiCls=(el,c,on)=>{if(el&&el.classList.contains(c)!==!!on)el.classList.toggle(c,!!on)};
const wbuiModeBadge=sn=>sn&&sn.mode==='exam'?'<span class="wbt-mode exam">PRÜFUNG</span>':'<span class="wbt-mode">GEFÜHRT</span>';

/* ---------- terminal ---------- */
const WBUI_BTNS=[
 {id:'tare',l:'Tarieren',cmd:()=>({action:'tare'})},
 {id:'start',l:'Start',cmd:()=>({action:'start'})},
 {id:'stop',l:'Stopp',cmd:()=>({action:'stop'})},
 {id:'ack',l:'Quittieren',cmd:()=>({action:'ack'})},
 {id:'coarse',l:'Grob dosieren',cmd:()=>({action:'dose',rate:'coarse'})},
 {id:'fine',l:'Fein dosieren',cmd:()=>({action:'dose',rate:'fine'})},
 {id:'off',l:'Dosierung aus',cmd:()=>({action:'dose',rate:'off'})},
 {id:'remove',l:'Entnehmen',cmd:()=>({action:'remove'})},
 {id:'confirm',l:'Gewicht übernehmen',cls:'pri span2',cmd:()=>({action:'confirmWeight'})},
 {id:'print',l:'Etikett drucken',cls:'span2',cmd:()=>({action:'applyLabel'})},
 {id:'shield',l:sn=>sn.shield?'Zugluftschutz öffnen':'Zugluftschutz schliessen',cls:'span2',cmd:sn=>({action:'shield',value:sn.shield?0:1})},
 {id:'pan',l:sn=>sn.pan?'Zielgebinde abnehmen':'Zielgebinde auflegen',cls:'span2',cmd:sn=>({action:sn.pan?'removeContainer':'placeContainer'})}];

function wbuiBuild(){
 if(WBUI.el)return WBUI.el;
 const host=document.getElementById('app')||document.body,el=document.createElement('aside');
 el.id='wbt';el.className='wbt';el.tabIndex=-1;el.setAttribute('aria-label','Wägeterminal WB-101');el.setAttribute('aria-hidden','true');
 el.innerHTML=`<header class="wbt-hd"><div class="wbt-ttl"><b>WB-101</b><span>Einwaage · Waage WI-101 · Terminal</span></div><span class="wbt-mode" data-r="mode"></span><button type="button" class="wbt-x" data-wbx aria-label="Terminal schliessen" title="Schliessen (Esc)">×</button></header>
<div class="wbt-bd">
 <dl class="wbt-ord"><div><dt>Auftrag</dt><dd class="mono" data-r="ord"></dd></div><div><dt>Charge</dt><dd class="mono" data-r="bat"></dd></div><div><dt>Los</dt><dd class="mono" data-r="lot"></dd></div><div class="wide"><dt>Material</dt><dd data-r="mat"></dd></div></dl>
 <div class="wbt-al" data-r="al" role="status" aria-live="polite"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2.5 20h19z"/><path d="M12 10v4.5M12 17.2v.1"/></svg><span class="tx" data-r="altx"></span><span class="tm" data-r="altm"></span></div>
 <section class="wbt-face" aria-label="Anzeige Netto">
  <div class="wbt-pvh"><span class="mono" data-r="tag">WB-101.WI-101.NET</span><span class="lbl">NETTO</span><span class="wbt-q" data-r="q" hidden></span><span class="sp"></span><span class="wbt-stab un" data-r="stab"><i></i><em style="font-style:normal" data-r="stabt">UNSTABIL</em></span></div>
  <div class="wbt-pv"><output data-r="net" aria-label="Netto">----</output><span class="u" data-r="unit">g</span></div>
  <div class="wbt-tolw" data-r="tolw"><span data-r="tolt"></span><b data-r="dev"></b></div>
  <dl class="wbt-sec"><div><dt>Brutto</dt><dd data-r="gross"></dd></div><div><dt>Tara</dt><dd data-r="tare"></dd></div><div><dt>Soll</dt><dd data-r="sp"></dd></div><div><dt>Toleranz ±</dt><dd data-r="tol"></dd></div></dl>
  <div class="wbt-bars"><div class="wbt-bar" data-r="bar1"><div class="band" data-r="band1"></div><div class="mk" data-r="mk1"></div></div>
   <div class="wbt-cap"><span>0 g</span><span data-r="cap1"></span></div>
   <div class="wbt-bar fine" data-r="bar2"><div class="band" data-r="band2"></div><div class="mk" data-r="mk2"></div><i class="cl l" data-r="cl" hidden></i><i class="cl r" data-r="cr" hidden></i></div>
   <div class="wbt-cap"><span data-r="cap2a"></span><span>Soll</span><span data-r="cap2b"></span></div></div>
  <div class="wbt-feed"><span>Dosierung</span><span data-r="feed"></span></div>
  <div class="wbt-stn" data-r="stn"></div>
 </section>
 <section class="wbt-tr" aria-label="Trend 3 Minuten"><div class="wbt-trh"><span>Trend 3 min · Netto</span><span data-r="trtop"></span></div><svg data-r="tr" viewBox="0 0 436 90" preserveAspectRatio="none" role="img" aria-label="Trend Netto, letzte 3 Minuten"></svg><div class="wbt-trx"><span>−3:00</span><span class="lg" data-r="trlg" hidden><i></i>Signal ungültig (Lücke)</span><span>jetzt</span></div></section>
 <div class="wbt-btns" data-r="btns"></div>
 <p class="wbt-msg" data-r="msg" role="status" aria-live="polite"><span class="tm" data-r="msgt"></span><span data-r="msgx">Keine Meldung.</span></p>
 <p class="wbt-hint" data-r="hint" hidden><b>Nächster Schritt</b><span data-r="hintx"></span></p>
</div>
<div class="wbt-off" data-r="off" hidden>Keine Wägesitzung aktiv.</div>`;
 host.appendChild(el);WBUI.el=el;
 for(const n of el.querySelectorAll('[data-r]'))WBUI.r[n.dataset.r]=n;
 const bx=WBUI.r.btns;
 for(const d of WBUI_BTNS){const b=document.createElement('button');b.type='button';b.dataset.b=d.id;b.className=d.cls||'';b.textContent=typeof d.l==='function'?'':d.l;bx.appendChild(b);WBUI.btn[d.id]=b;b.addEventListener('click',()=>wbuiPress(d))}
 el.querySelector('[data-wbx]').addEventListener('click',()=>wbTerminalClose());
 el.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();wbTerminalClose()}});
 return el}

function wbuiPress(d){
 const sn=wbSnap();if(!sn)return;
 const e=wbCmd(Object.assign({origin:'hmi'},d.cmd(sn)));
 if(e&&!e.accepted){WBUI.blocked[d.id]=wbuiReason(e.outcome,e)||e.outcome;wbuiRender(wbSnap())}}

function wbuiTrendDraw(sn,T){
 const tr=wbTrend(),R=WBUI.r,W=436,H=90,tNow=sn.seconds,t0=tNow-180,key=tr.length+':'+(tr.length?tr[tr.length-1].t:'')+':'+Math.floor(tNow)+':'+(T.SP?T.SP.value:'');
 if(key===WBUI.trKey)return;WBUI.trKey=key;
 const sp=T.SP?T.SP.value:0,tol=T.TOL?T.TOL.value:0,pts=tr.filter(p=>p.t>=t0);
 const vals=pts.filter(p=>p.net!=null).map(p=>p.net/10);
 const hi=Math.max(sp*1.1,...vals,1),lo=Math.min(0,...vals),pad=5,X=t=>(t-t0)/180*W,Y=v=>pad+(H-2*pad)*(1-(v-lo)/(hi-lo));
 let d='',seg=false,bad='',nb=0;
 for(const p of pts){
  if(p.net!=null&&p.quality==='good'){d+=(seg?'L':'M')+X(p.t).toFixed(1)+' '+Y(p.net/10).toFixed(1);seg=true}
  else{seg=false;nb++;bad+=`<rect x="${(X(p.t)-W/360).toFixed(1)}" y="${H-7}" width="${(W/180).toFixed(1)}" height="7" fill="#7a3fa0"/>`}}
 const yb=Y(sp+tol),yt=Y(sp-tol),bh=Math.max(3,yt-yb);
 R.tr.innerHTML=`<rect x="0" y="0" width="${W}" height="${H}" fill="none"/>`+[.25,.5,.75].map(f=>`<line x1="0" x2="${W}" y1="${(pad+(H-2*pad)*f).toFixed(1)}" y2="${(pad+(H-2*pad)*f).toFixed(1)}" stroke="#d3d7db" stroke-width="1"/>`).join('')+
  `<rect x="0" y="${(yb-(bh-(yt-yb))/2).toFixed(1)}" width="${W}" height="${bh.toFixed(1)}" fill="#c9ced3"/>`+
  `<path d="${d||'M0 0'}" fill="none" stroke="#1b2026" stroke-width="1.4" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`+bad;
 wbuiSet(R.trtop,'bis '+wbuiN(hi,0)+' g · Band: Soll ± Toleranz');
 R.trlg.hidden=!nb;
 R.tr.setAttribute('aria-label','Trend Netto, letzte 3 Minuten'+(vals.length?', zuletzt '+wbuiN(vals[vals.length-1],1)+' g':', noch keine Messwerte'))}

function wbuiRender(sn){
 const E=WBUI.el;if(!E||!WBUI.on)return;const R=WBUI.r;
 if(!sn){R.off.hidden=false;return}
 R.off.hidden=true;
 const T={};for(const x of wbTags())T[x.id.split('.').pop()]=x;
 const O=sn.order,B=sn.balance,exam=sn.mode==='exam',bad=B.quality!=='good';
 R.mode.className='wbt-mode'+(exam?' exam':'');wbuiSet(R.mode,exam?'PRÜFUNG':'GEFÜHRT');
 wbuiSet(R.ord,O.id);wbuiSet(R.bat,O.batch);wbuiSet(R.lot,O.lot);wbuiSet(R.mat,O.material+' · '+O.materialName);
 /* alarm band: active, or acknowledged while the cause is still there (it stays visible until the cause is gone) */
 const al=R.al;
 const av=wbAlarmView(sn);
 if(av){al.className='wbt-al '+(av.state==='ack'?'ack':'act');wbuiSet(R.altx,av.text);wbuiSet(R.altm,av.when)}
 else{WBUI.alarmAt=null;al.className='wbt-al';wbuiSet(R.altx,'Kein Alarm');wbuiSet(R.altm,'')}
 /* net PV */
 const NET=T.NET,pv=NET?NET.value:null,prec=NET?NET.precision:1;
 wbuiSet(R.net,wbuiN(pv,prec));wbuiCls(R.net,'bad',bad);wbuiSet(R.unit,NET?NET.unit:'g');
 wbuiSet(R.tag,NET?NET.id:'WB-101.WI-101.NET');
 const q=R.q;q.hidden=!bad;if(bad)wbuiSet(q,WBUI_QW[B.quality]);
 const stable=!!sn.stable&&!bad;wbuiCls(R.stab,'un',!stable);wbuiSet(R.stabt,bad?'KEIN WERT':stable?'STABIL':'UNSTABIL');
 wbuiSet(R.gross,T.GROSS?wbuiN(T.GROSS.value,T.GROSS.precision):'----');wbuiSet(R.tare,T.TARE?wbuiN(T.TARE.value,T.TARE.precision):'----');
 wbuiSet(R.sp,T.SP?wbuiN(T.SP.value,T.SP.precision):'----');wbuiSet(R.tol,T.TOL?wbuiN(T.TOL.value,T.TOL.precision):'----');
 const TS=wbuiTol(sn);
 wbuiCls(R.tolw,'out',TS.warn);wbuiAttr(R.tolw,'data-k',TS.k);
 wbuiSet(R.tolt,TS.t);wbuiSet(R.dev,TS.v);
 /* analog bars: coarse 0..120 % of Soll; fine ± 10 x Toleranz around Soll (display scales only) */
 const sp=T.SP?T.SP.value:0,tol=T.TOL?T.TOL.value:0,top=sp*1.2||1,fr=tol*10||1;
 wbuiCls(R.mk1,'na',bad||pv==null);wbuiCls(R.mk2,'na',bad||pv==null);
 if(!bad&&pv!=null){R.mk1.style.left=Math.max(0,Math.min(100,pv/top*100)).toFixed(2)+'%';
  const dv=pv-sp,pc=Math.max(0,Math.min(100,50+dv/fr*50));R.mk2.style.left=pc.toFixed(2)+'%';wbuiCls(R.mk2,'out',TS.warn);wbuiCls(R.mk1,'out',TS.warn);wbuiCls(R.mk2,'in',TS.k==='in');
  R.cl.hidden=!(dv<-fr);R.cr.hidden=!(dv>fr)}else{R.cl.hidden=R.cr.hidden=true}
 R.band1.style.left=((sp-tol)/top*100).toFixed(2)+'%';R.band1.style.width=(2*tol/top*100).toFixed(2)+'%';
 R.band2.style.left='45%';R.band2.style.width='10%';
 wbuiSet(R.cap1,wbuiN(top,1)+' g');wbuiSet(R.cap2a,'−'+wbuiN(fr,1)+' g');wbuiSet(R.cap2b,'+'+wbuiN(fr,1)+' g');
 /* actuator: requested vs actual side by side */
 const fq=sn.feed.requested,fa=sn.feed.actual,ft='Anf. '+(WBUI_FEED[fq]||fq)+' · Ist '+(WBUI_FEED[fa]||fa);
 wbuiCls(R.feed,'mis',fq!==fa);if(R.feed.dataset.v!==ft){R.feed.dataset.v=ft;R.feed.innerHTML='<b>'+ft+'</b>'}
 /* station facts from the snapshot */
 {const parts=[['Zugluftschutz '+(sn.shield?'geschlossen':'offen'),!sn.shield],['Absaugung '+(sn.hood?'ein':'aus'),!sn.hood],['Waagschale '+(sn.pan?'Zielgebinde':'leer'),false]],h=parts.map(p=>`<span${p[1]?' class="abn"':''}>${p[0]}</span>`).join('');
  if(R.stn.dataset.v!==h){R.stn.dataset.v=h;R.stn.innerHTML=h}}
 wbuiTrendDraw(sn,T);
 /* buttons */
 const closed=sn.flags.reviewed,nb=!exam&&sn.hint?WBUI_NEXTBTN[sn.hint]:null;
 for(const d of WBUI_BTNS){const b=WBUI.btn[d.id],lab=typeof d.l==='function'?d.l(sn):d.l;wbuiSet(b,lab);
  const rs=closed?'Die Sitzung ist abgeschlossen.':WBUI.blocked[d.id];
  wbuiCls(b,'blocked',!!rs&&!closed);wbuiAttr(b,'aria-disabled',closed?'true':null);wbuiAttr(b,'title',rs||null);wbuiCls(b,'next',nb===d.id&&!rs)}
 /* last message: the controller's reason for a rejected command, in German */
 const m=WBUI.msg;
 if(m){R.msg.className='wbt-msg'+(m.kind==='rej'?' rej':m.kind==='crit'?' crit':'');wbuiSet(R.msgt,wbuiT(m.t));wbuiSet(R.msgx,m.text)}
 else{R.msg.className='wbt-msg';wbuiSet(R.msgt,'');wbuiSet(R.msgx,'Keine Meldung.')}
 /* next-step hint: guided only; exam mode gives none (rejection reasons stay) */
 const hn=exam?null:sn.hint;R.hint.hidden=!hn;if(hn)wbuiSet(R.hintx,wbuiNext(hn))}

function wbuiEvent(e){
 WBUI.msg=Object.assign(wbuiMsg(e),{t:e.t,seq:e.seq});
 if(e.accepted)WBUI.blocked={};
 if(e.accepted&&e.action==='resolveDeviation')WBUI.lab={r:{},res:null};/* new supply container: the old rating result no longer applies */
 if(e.action==='sensor_alarm'){WBUI.alarmAt=e.outcome==='active'?e.t:null;WBUI.ackAt=null}
 if(e.action==='ack'&&e.accepted)WBUI.ackAt=e.t}
function wbuiReset(){WBUI.msg=null;WBUI.blocked={};WBUI.alarmAt=null;WBUI.ackAt=null;WBUI.trKey='';WBUI.lab={r:{},res:null};WBUI.dev={text:'',msg:null};WBUI.pc={msg:null};WBUI.rec={msg:null}}
function wbuiHook(){
 if(WBUI.unsub)return;
 WBUI.unsub=wbOnFrame(sn=>{if(WBUI.on)wbuiRender(sn);if(WBUI_CV.list.length)wbuiCanvasRedraw(sn)});
 if(typeof BIO!=='undefined'&&BIO.on){
  BIO.on('wb101:event',wbuiEvent);
  BIO.on('wb101:start',()=>{wbuiReset();if(WBUI.on)wbuiRender(wbSnap());if(WBUI_CV.list.length)wbuiCanvasRedraw()});
  BIO.on('wb101:end',()=>{wbuiReset();if(WBUI.on)wbuiRender(null);if(WBUI_CV.list.length)wbuiCanvasRedraw(null)})}}

function wbTerminalOpen(){
 if(!wbActive())return false;
 const E=wbuiBuild();wbuiHook();WBUI.on=true;WBUI.trKey='';
 const app=document.getElementById('app');if(app)app.classList.add('wb-on');
 E.setAttribute('aria-hidden','false');wbuiRender(wbSnap());
 void E.offsetWidth;E.classList.add('on');
 try{E.focus({preventScroll:true})}catch(x){}
 return true}
function wbTerminalClose(){
 if(!WBUI.el)return false;
 WBUI.on=false;WBUI.el.classList.remove('on');WBUI.el.setAttribute('aria-hidden','true');
 {const a=document.activeElement;if(a&&WBUI.el.contains(a)&&a.blur)a.blur()}
 const app=document.getElementById('app');if(app)app.classList.remove('wb-on');
 return true}

/* Esc closes the top layer (P0): a card, dialog, menu, sight glass or DCS above the terminal goes first through the gmEsc chain; with none of
   them open, the docked terminal (z 9, above the tablet) closes before the tablet. */
{const e0=typeof gmEsc==='function'?gmEsc:null;if(e0)gmEsc=function(){const a=document.getElementById('app');
 if(WBUI.on&&!(typeof gmBlocked==='function'&&gmBlocked())&&!(typeof PL!=='undefined'&&PL&&PL.sg)&&!(a&&a.classList.contains('dcs-on'))){wbTerminalClose();return}
 return e0.apply(this,arguments)}}
/* ---------- dialog cards ---------- */
const wbuiOk=()=>typeof card==='function'&&wbActive();
const wbuiTop=sn=>`<div class="wbu-top">${wbuiModeBadge(sn)}<span>Auftrag ${esc(sn.order.id)} · Charge ${esc(sn.order.batch)}</span></div>`;
const wbuiSub=sn=>'Einwaage WB-101 · '+sn.order.materialName;
const wbuiMsgHTML=m=>m?`<div class="wbu-msg ${m.kind==='crit'?'crit':m.kind==='ok'?'ok':m.kind==='info'?'info':'rej'}" role="status">${esc(m.text)}</div>`:'';
function wbuiRun(cmd){const e=wbCmd(Object.assign({origin:'world'},cmd));return e}
function wbuiMsgOf(e){const m=wbuiMsg(e),sn=wbSnap();if(e.accepted&&sn&&sn.mode==='exam')m.kind='info';return m}
function wbuiClose(){if(typeof closeCard==='function')closeCard()}

/* --- pre-check --- */
function wbPrecheckOpen(){
 if(!wbuiOk())return false;
 const sn=wbSnap(),items=[
  {k:'status',d:'Statusschild an der Waage: «Freigegeben für Einwaage»'},
  {k:'cal',d:'Kalibrierplakette der Waage: gültig, nicht abgelaufen'},
  {k:'zero',d:'Anzeige bei leerer Waagschale: 0,0 g'},
  {k:'hood',d:'Absaugung der Wägekabine: läuft (Anzeige: '+(sn.hood?'ein':'aus')+')'}];
 const rows=items.map(it=>{const j=sn.pre[it.k];return `<li data-item="${it.k}" class="${j?'j-'+j:''}"><div><b>${WBUI_PRE[it.k]}</b><small>${esc(it.d)}</small>${it.k==='hood'&&!sn.hood?'<button type="button" class="act" data-hood>Absaugung einschalten</button>':''}</div>
   <div class="wbu-seg" role="group" aria-label="${WBUI_PRE[it.k]} beurteilen"><button type="button" data-pc="${it.k}:ok" aria-pressed="${j==='ok'}">i.O.</button><button type="button" data-pc="${it.k}:ko" class="neg" aria-pressed="${j==='ko'}">Mangel</button></div>
   <em>${j==='ok'?'i.O. beurteilt':j==='ko'?'Mangel festgestellt':'offen'}</em></li>`}).join('');
 card({title:'Vorkontrolle Wägekabine WB-101',sub:wbuiSub(sn),refreshKey:'wbui-pre',wide:1,
  body:`<div class="wbu">${wbuiTop(sn)}<p class="wbu-lead">Beurteile jeden Punkt am Gerät. Ein Mangel darf nicht als i.O. beurteilt werden und umgekehrt.</p><ul class="wbu-chk">${rows}</ul>${wbuiMsgHTML(WBUI.pc.msg)}</div>`,
  btns:[{l:'Schliessen',c:'l'},{l:'Vorkontrolle abschliessen',c:'pri',keep:true,fn:()=>{
    const e=wbuiRun({action:'equipment'});WBUI.pc.msg=wbuiMsgOf(e);
    if(e.accepted){WBUI.pc.msg=null;wbuiClose()}else wbPrecheckOpen()}}],
  after(){const root=document.getElementById('card');if(!root)return;
   root.querySelectorAll('[data-pc]').forEach(b=>b.onclick=()=>{const[k,j]=b.dataset.pc.split(':'),e=wbuiRun({action:'precheck',item:k,judged:j});WBUI.pc.msg=wbuiMsgOf(e);wbPrecheckOpen();
     const nb=root.querySelector(`[data-pc="${k}:${j}"]`);if(nb)nb.focus()});
   root.querySelectorAll('[data-hood]').forEach(b=>b.onclick=()=>{const e=wbuiRun({action:'hood',value:1});WBUI.pc.msg=wbuiMsgOf(e);wbPrecheckOpen()})}});
 return true}

/* --- label inspection --- */
const WBUI_STAT={'FREIGEGEBEN':'released','QUARANTÄNE':'quarantine','GESPERRT':'blocked'};
function wbuiBarcode(s){ /* deterministic synthetic barcode from the printed text; no random values */
 let h=2166136261>>>0;const bars=[];for(let i=0;i<s.length;i++){h=Math.imul(h^s.charCodeAt(i),16777619)>>>0}
 let x=0;const W=300;let r=h;while(x<W){r=(Math.imul(r,1664525)+1013904223)>>>0;const w=1+(r>>>28)%3,gap=1+(r>>>24)%2;bars.push(`<rect x="${x}" y="0" width="${w}" height="34" fill="#111"/>`);x+=w+gap}
 return `<svg viewBox="0 0 ${W} 34" preserveAspectRatio="none" aria-hidden="true">${bars.join('')}</svg>`}
function wbuiExp(s){const m=/^(\d{4})-(\d{2})$/.exec(s||'');return m?m[2]+'/'+m[1]:(s||'----')}
function wbuiLabelHTML(src){
 const l=src.label,cls=WBUI_STAT[l.status]||'other';
 return `<div class="wbu-lbl" aria-label="Gebindeetikett ${esc(src.id)}"><div class="wbu-lbl-hd"><span>MATERIALETIKETT</span><span class="mono">GEBINDE ${esc(src.id)}</span></div>
 <div class="wbu-lbl-bd"><div class="wbu-lbl-r"><span>Material-Nr.</span><b>${esc(l.material)}</b></div><div class="wbu-lbl-r"><span>Charge / Los</span><b>${esc(l.lot)}</b></div><div class="wbu-lbl-r"><span>Verwendbar bis</span><b>${esc(wbuiExp(l.expiry))}</b></div></div>
 <div class="wbu-lbl-st ${cls}">${esc(l.status)}</div><div class="wbu-lbl-bc">${wbuiBarcode(l.material+'|'+l.lot+'|'+l.status+'|'+l.expiry)}</div>
 <div class="wbu-lbl-ft"><span class="mono">${esc(l.lot)}</span><span>SYNTHETISCH · nur Training</span></div></div>`}
function wbLabelOpen(){
 if(!wbuiOk())return false;
 let sn=wbSnap();
 if(!sn.source.viewed){wbuiRun({action:'viewLabel'});sn=wbSnap()}
 if(WBUI.lab.res&&WBUI.lab.res.container&&WBUI.lab.res.container!==sn.source.id)WBUI.lab={r:{},res:null};/* stale result of another container */
 const L=WBUI.lab,O=sn.order,today=typeof WB101_CFG!=='undefined'?WB101_CFG.today:'';
 const res=L.res;
 if(res&&(res.outcome==='label_mismatch_detected'||res.outcome==='label_mismatch_missed'||res.outcome==='accepted')){
  const ok=res.accepted,miss=res.outcome==='label_mismatch_missed',ex=sn.mode==='exam';
  const fl=(res.claimed||[]).map(f=>WBUI_F[f]).join(', ');
  const body=`<div class="wbu">${wbuiTop(sn)}${ok?`<div class="wbu-msg ${ex?'info':'ok'}" role="status">${esc(wbuiMsg(res).text)} Gebinde ${esc(res.container||sn.source.id)}.</div>`
    :`<div class="wbu-msg ${miss?'crit':'rej'}" role="status">${esc(wbuiReason(res.outcome,res)||'')} Gebinde ${esc(res.container||sn.source.id)} nicht verwenden.</div>
    <dl class="wbu-dl" style="margin-top:12px"><dt>Von dir beanstandet</dt><dd>${fl?esc(fl):'nichts'}</dd>${res.found&&res.found.length?`<dt>Richtig erkannt</dt><dd>${esc(res.found.map(f=>WBUI_F[f]).join(', '))}</dd>`:''}${res.missed&&res.missed.length?`<dt>Nicht erkannt</dt><dd>${esc(res.missed.map(f=>WBUI_F[f]).join(', '))}</dd>`:''}</dl>`}</div>`;
  card({title:'Etikettenprüfung Gebinde '+sn.source.id,sub:wbuiSub(sn),refreshKey:'wbui-lab',body,
   btns:ok?[{l:'Schliessen',c:'pri'}]:[{l:'Schliessen',c:'l'},{l:'Abweichung melden',c:'pri',keep:true,fn:()=>{wbuiClose();wbDeviationOpen()}}]});
  return true}
 const fields=[['material','Material','Material-Nr. des Etiketts gegen Wägeauftrag'],['lot','Charge','Chargennummer (Los) gegen Wägeauftrag'],['status','Status','Freigabestatus des Gebindes'],['expiry','Verfall','Verwendbar bis gegen heutiges Datum']];
 const rate=fields.map(f=>{const v=L.r[f[0]];return `<div class="row${v==='ko'?' neg':''}" data-f="${f[0]}"><div><b>${f[1]}</b><small>${f[2]}</small></div>
   <div class="wbu-seg" role="group" aria-label="${f[1]} beurteilen"><button type="button" data-rt="${f[0]}:ok" aria-pressed="${v==='ok'}">stimmt</button><button type="button" data-rt="${f[0]}:ko" class="neg" aria-pressed="${v==='ko'}">stimmt nicht</button></div></div>`}).join('');
 const body=`<div class="wbu">${wbuiTop(sn)}<div class="wbu-ins"><div><p class="wbu-h">Etikett am Gebinde ${esc(sn.source.id)}</p>${wbuiLabelHTML(sn.source)}</div>
  <div><p class="wbu-h">Wägeauftrag</p><div class="wbu-doc"><div class="wbu-doc-hd"><b>Wägeauftrag</b><span>${esc(O.id)}</span></div><dl><dt>Material-Nr.</dt><dd class="mono">${esc(O.material)}</dd><dt>Bezeichnung</dt><dd>${esc(O.materialName)}</dd><dt>Charge / Los</dt><dd class="mono">${esc(O.lot)}</dd><dt>Status</dt><dd>zulässig: FREIGEGEBEN</dd><dt>Verfall</dt><dd>nicht vor heute${today?' ('+esc(today.split('-').reverse().join('.'))+')':''}</dd><dt>Soll</dt><dd class="mono">${wbuiN(O.targetU/10,1)} g ± ${wbuiN(O.tolU/10,1)} g</dd></dl></div></div></div>
  <div class="wbu-rate" aria-label="Beurteilung">${rate}</div>${wbuiMsgHTML(L.msg)}</div>`;
 card({title:'Etikettenprüfung Gebinde '+sn.source.id,sub:wbuiSub(sn),refreshKey:'wbui-lab',wide:1,body,
  btns:[{l:'Schliessen',c:'l'},{l:'Identität bestätigen',c:'pri',keep:true,fn:()=>{
    if(!fields.every(f=>L.r[f[0]]))return;
    const e=wbuiRun({action:'label',ratings:Object.assign({},L.r)});
    if(e.accepted||e.outcome==='label_mismatch_detected'||e.outcome==='label_mismatch_missed'){L.res=e;L.msg=null;L.r={}}else{L.msg=wbuiMsgOf(e);L.r={}}
    wbLabelOpen()}}],
  after(){const root=document.getElementById('card');if(!root)return;
   const sync=()=>{const btn=root.querySelector('.cft button.pri');if(btn){const all=fields.every(f=>L.r[f[0]]);btn.disabled=!all;btn.title=all?'':'Zuerst die vier Punkte beurteilen'}};
   root.querySelectorAll('[data-rt]').forEach(b=>b.onclick=()=>{const[k,v]=b.dataset.rt.split(':');L.r[k]=v;
    root.querySelectorAll(`[data-rt^="${k}:"]`).forEach(x=>x.setAttribute('aria-pressed',x.dataset.rt===k+':'+v?'true':'false'));
    const row=root.querySelector(`.row[data-f="${k}"]`);if(row)row.classList.toggle('neg',v==='ko');sync()});
   sync()}});
 return true}

/* --- deviation report --- */
/* deviation progress, from the real flags: found -> described and reported -> QA review (simulated) -> replacement supplied */
function WBUI_DSTEPS(sn){const rep=sn.flags.reported,rev=sn.deviations.some(d=>d.reviewer),fin=rev;return [{l:'Abweichung erkannt',s:'done'},{l:'Beschreiben und melden',s:rep||fin?'done':'cur'},{l:'Prüfung durch QA (simuliert)',s:fin?'done':rep?'cur':'todo'},{l:'Ersatzgebinde',s:fin?'done':'todo'}]}
function wbDeviationOpen(){
 if(!wbuiOk())return false;
 const sn=wbSnap(),D=WBUI.dev,pending=sn.flags.deviation&&!sn.flags.reported,waiting=sn.flags.deviation&&sn.flags.reported;
 const devDl=d=>`<div class="wbu-card${/simuliert/.test(d.status)?' sim':''}"><dl class="wbu-dl"><dt>Abweichung</dt><dd class="mono">${esc(d.id)}</dd><dt>Gebinde</dt><dd>${esc(d.container)} · abweichend: ${esc((d.fields||[]).map(f=>WBUI_F[f]).join(', ')||'----')}</dd><dt>Begründung</dt><dd>${esc(d.reason)}</dd><dt>Gemeldet</dt><dd>${wbuiT(d.reportedAt)} von Operator</dd><dt>Status</dt><dd>${esc(d.status)}${d.reviewer?'<span class="wbu-sim">simuliert</span>':''}</dd>${d.correction?`<dt>Korrektur</dt><dd>${esc(d.correction)}</dd><dt>Massnahme (CAPA)</dt><dd>${esc(d.capa||'')}</dd>`:''}</dl></div>`;
 let body,btns;
 if(pending){
  const chips=WBUI_TX.deviation.reasons.length?WBUI_TX.deviation.reasons:['Chargennummer weicht ab','Material weicht ab','Status nicht freigegeben','Verfall überschritten'];
  const bad=D.msg&&D.msg.kind==='rej'&&!D.text.trim(),has=c=>D.text.includes(c);
  body=`<div class="wbu wbu-dev bio-os">${wbuiTop(sn)}${bioStepper(WBUI_DSTEPS(sn))}<div class="wbu-msg rej" role="status"><b>Abweichung offen:</b> Das Etikett von Gebinde ${esc(sn.source.id)} stimmt nicht mit dem Wägeauftrag überein. Das Gebinde ist gesperrt, die Wägung ist unterbrochen.</div>
   <div class="bio-field${bad?' bad':''}"><label for="wbu-reason">Beschreibung und Begründung<em>Pflichtfeld</em></label><textarea id="wbu-reason" maxlength="400" rows="4" aria-required="true"${bad?' aria-invalid="true"':''} aria-describedby="wbu-reason-h" placeholder="Was wurde festgestellt? Welches Gebinde, welcher Unterschied?">${esc(D.text)}</textarea>
    <div class="bio-field-f"><span id="wbu-reason-h">Nenne Gebinde und Unterschied. Textbausteine helfen beim Formulieren.</span><span class="bio-count" id="wbu-reason-c">${D.text.length} / 400</span></div></div>
   <div class="wbu-chips" role="group" aria-label="Textbausteine">${chips.map(c=>`<button type="button" data-chip="${esc(c)}" aria-pressed="${has(c)}">${esc(c)}</button>`).join('')}</div>${wbuiMsgHTML(D.msg)}
   <p class="wbu-note">Die Abweichung wird im Batch Record festgehalten. Die Prüfung erfolgt durch die QA (simuliert).</p></div>`;
  btns=[{l:'Schliessen',c:'l'},{l:'Abweichung melden',c:'pri',keep:true,fn:()=>{
    const ta=document.getElementById('wbu-reason'),txt=ta?ta.value.trim():D.text.trim();D.text=ta?ta.value:D.text;
    if(!txt){D.msg={kind:'rej',text:wbuiReason('deviation_reason_required')};wbDeviationOpen();const t2=document.getElementById('wbu-reason');if(t2)t2.focus();return}
    const e=wbuiRun({action:'reportDeviation',reason:txt});
    if(e.accepted){D.text='';D.msg=null}else D.msg=wbuiMsgOf(e);
    wbDeviationOpen()}}]}
 else if(waiting){
  body=`<div class="wbu bio-os">${wbuiTop(sn)}${bioStepper(WBUI_DSTEPS(sn))}<div class="bio-conf" role="status">${bioIcon('circle-check','bio-conf-i')}<div><b>Abweichung gemeldet</b><p>Die Prüfung durch die QA (simuliert) steht aus. Danach wird ein Ersatzgebinde bereitgestellt.</p></div></div>
   <div style="margin-top:12px">${sn.deviations.map(devDl).join('')}</div></div>`;btns=[{l:'Schliessen',c:'pri'}]}
 else{
  body=`<div class="wbu bio-os">${wbuiTop(sn)}${sn.deviations.length?bioStepper(WBUI_DSTEPS(sn)):''}${sn.deviations.length?sn.deviations.map(devDl).join(''):'<div class="wbu-msg info" role="status">Keine Abweichung offen.</div>'}${sn.deviations.some(d=>d.reviewer)&&WBUI_TX.deviation.reviewer?`<p class="wbu-note"><b>${esc(WBUI_TX.deviation.reviewer.name)}:</b> ${esc(WBUI_TX.deviation.reviewer.answer)}</p>`:''}${WBUI_TX.deviation.note?`<p class="wbu-note">${esc(WBUI_TX.deviation.note)}</p>`:''}</div>`;btns=[{l:'Schliessen',c:'pri'}]}
 card({title:WBUI_TX.deviation.title||'Abweichungsmeldung',sub:wbuiSub(sn),refreshKey:'wbui-dev',wide:1,body,btns,
  after(){const root=document.getElementById('card');if(!root)return;
   const ta=root.querySelector('#wbu-reason'),cn=root.querySelector('#wbu-reason-c'),sync=()=>{if(cn)cn.textContent=ta.value.length+' / 400';root.querySelectorAll('[data-chip]').forEach(b=>b.setAttribute('aria-pressed',String(ta.value.includes(b.dataset.chip))));ta.removeAttribute('aria-invalid');const f=ta.closest('.bio-field');if(f)f.classList.remove('bad')};if(ta)ta.oninput=()=>{D.text=ta.value;sync()};
   root.querySelectorAll('[data-chip]').forEach(b=>b.onclick=()=>{if(!ta)return;const c=b.dataset.chip;if(!ta.value.includes(c))ta.value=(ta.value?ta.value.replace(/\s+$/,'')+'. ':'')+c;D.text=ta.value;sync();ta.focus()})}});
 return true}

/* glossary (WBTXT.glossary), guided mode only */
function wbuiGlossary(){const g=WBUI_TX.glossary||[];return g.length?`<details class="wbu-gl"><summary>Begriffe</summary><dl class="wbu-dl">${g.map(x=>`<dt>${esc(x.term)}</dt><dd style="font-weight:400">${esc(x.text)}</dd>`).join('')}</dl></details>`:''}
/* --- Batch Record --- */
function wbuiW2(v){return String(v||'').split(' · ').map(p=>{const[k,j]=p.split(': ');return (WBUI_PRE[k]||k)+': '+(j==='ok'?'i.O.':j==='ko'?'Mangel':'offen')}).join(' · ')}
function wbRecordOpen(){
 if(!wbuiOk())return false;
 const sn=wbSnap(),r=wbRecord(),R=WBUI.rec;
 const lines=r.lines.map(l=>{const v=l.id==='W2'?wbuiW2(l.value):l.value;
  return `<tr><td class="id">${l.id}</td><td>${esc(l.text)}${v?`<small>${esc(v)}</small>`:''}</td><td class="st ${l.done?'done':'open'}">${l.done?'erfüllt':'offen'}</td><td class="n">${l.done?wbuiT(l.at):'–'}</td><td>${l.done?esc(wbuiWho(l.by)):'–'}</td><td>${l.visum2?esc(wbuiWho(l.visum2.by))+'<small>Visum '+wbuiT(l.visum2.at)+'</small>':(l.id==='W3'||l.id==='W5')?'<em class="wbu-pend">ausstehend</em>':'–'}</td></tr>`}).join('');
 const exc=r.exceptions.length?r.exceptions.map(x=>{const tx=wbuiMsg(Object.assign({accepted:false},x)).text;
  return `<tr class="${x.critical?'crit':''}"><td class="n">${wbuiT(x.at)}</td><td>${esc(WBUI_ACT[x.action]||x.action)}</td><td>${esc(tx)}</td><td>${x.critical?'<b>kritisch</b>':''}</td></tr>`}).join(''):'<tr><td colspan="4">Keine Ausnahmen.</td></tr>';
 const dev=r.deviations.length?r.deviations.map(d=>`<div class="wbu-card${d.reviewer?' sim':''}"><dl class="wbu-dl"><dt>Abweichung</dt><dd class="mono">${esc(d.id)}</dd><dt>Gebinde / Felder</dt><dd>${esc(d.container)} · ${esc((d.fields||[]).map(f=>WBUI_F[f]).join(', '))}</dd><dt>Begründung</dt><dd>${esc(d.reason)}</dd><dt>Status</dt><dd>${esc(d.status)}${d.reviewer?'<span class="wbu-sim">simuliert</span>':''}</dd>${d.correction?`<dt>Korrektur</dt><dd>${esc(d.correction)}</dd><dt>Massnahme (CAPA)</dt><dd>${esc(d.capa||'')}</dd>`:''}</dl></div>`).join(''):'<p class="wbu-note" style="margin:0">Keine Abweichungen.</p>';
 const body=`<div class="wbu">${wbuiTop(sn)}<dl class="wbu-dl" style="grid-template-columns:110px 1fr 110px 1fr"><dt>Anlage</dt><dd>${esc(r.equipment)} · Waage ${esc(r.balance)}</dd><dt>Auftrag</dt><dd class="mono">${esc(r.order)}</dd><dt>Material</dt><dd>${esc(r.material)} · ${esc(r.materialName)}</dd><dt>Charge / Los</dt><dd class="mono">${esc(r.batch)} / ${esc(r.lot)}</dd><dt>Vorschrift</dt><dd>${esc(r.sop)}</dd><dt>Stand</dt><dd>${r.closed?'<span class="wbu-stamp">ABGESCHLOSSEN</span>':'in Bearbeitung'}</dd></dl>
  <p class="wbu-sect">Einträge W1–W7</p><table class="wbu-tbl"><thead><tr><th>Nr.</th><th>Eintrag</th><th>Status</th><th>Zeit</th><th>Durch</th><th>Zweites Visum</th></tr></thead><tbody>${lines}</tbody></table>
  <p class="wbu-sect">Ausnahmen</p><table class="wbu-tbl"><thead><tr><th>Zeit</th><th>Vorgang</th><th>Ergebnis</th><th></th></tr></thead><tbody>${exc}</tbody></table>
  <p class="wbu-sect">Abweichungen</p>${dev}${wbuiMsgHTML(R.msg)}<p class="wbu-note">${esc(r.note)} Zeiten = Sitzungszeit (m:ss).</p>${sn.mode==='exam'?'':wbuiGlossary()}</div>`;
 card({title:r.title,sub:wbuiSub(sn),refreshKey:'wbui-rec',wide:1,body,
  btns:r.closed?[{l:'Ergebnis ansehen',c:'l',fn:()=>{wbuiClose();wbResultOpen()}},{l:'Schliessen',c:'pri'}]:
   [{l:'Schliessen',c:'l'},{l:'Prüfen und abschliessen',c:'pri',keep:true,fn:()=>{
     const e=wbuiRun({action:'review'});if(e.accepted){R.msg=null;wbuiClose();wbResultOpen()}else{R.msg=wbuiMsgOf(e);wbRecordOpen()}}}]});
 return true}

/* --- result / debrief --- */
function wbResultOpen(){
 if(!wbuiOk())return false;
 const sn=wbSnap(),s=wbScore(),r=wbRecord(),exam=sn.mode==='exam';
 const crit=r.exceptions.filter(x=>x.critical),rej=r.exceptions.filter(x=>x.action!=='sensor_alarm'&&x.action!=='fault');
 const key=WBUI_TX.debriefKey(s),D=WBUI_TX.debrief[key]||{title:s.passed?'Bestanden':s.complete?'Nicht bestanden':'Nicht abgeschlossen',summary:'',details:[],next:''},fl=x=>WBUI_TX.fill(x,s);
 const verdict=[s.passed?'pass':s.complete?'fail':'open',D.title,fl(D.summary)];
 const txt=x=>(WBUI_ACT[x.action]||x.action)+': '+wbuiMsg(Object.assign({accepted:false},x)).text;
 const body=`<div class="wbu">${wbuiTop(sn)}<div class="wbu-verdict ${verdict[0]}"><b>${verdict[1]}</b><span>${verdict[2]}</span></div>
  <div class="wbu-kpis"><div class="wbu-kpi"><b>${s.milestones} / ${s.of}</b><small>Meilensteine (${s.percent} %)</small></div><div class="wbu-kpi${s.critical?' bad':''}"><b>${s.critical}</b><small>Kritische Fehler</small></div><div class="wbu-kpi"><b>${s.rejected}</b><small>Abgelehnte Eingaben</small></div><div class="wbu-kpi"><b>${s.alarms}</b><small>Alarme</small></div><div class="wbu-kpi"><b>${s.deviations}</b><small>Abweichungen</small></div></div>
  <div class="wbu-bar" role="img" aria-label="Meilensteine ${s.milestones} von ${s.of}"><i style="width:${s.percent}%"></i></div>
  <p class="wbu-sect">Auswertung</p><ul class="wbu-list">${(D.details||[]).map(x=>`<li>${esc(fl(x))}</li>`).join('')}</ul>${D.next?`<p class="wbu-note" style="margin-top:8px"><b>Nächster Schritt:</b> ${esc(fl(D.next))}</p>`:''}
  ${crit.length?`<p class="wbu-sect">Kritische Fehler</p><ul class="wbu-list">${crit.map(x=>`<li class="crit">${esc(txt(x))}</li>`).join('')}</ul>`:''}
  ${rej.length?`<p class="wbu-sect">Abgelehnte Eingaben</p><ul class="wbu-list">${rej.map(x=>`<li${x.critical?' class="crit"':''}>${wbuiT(x.at)} · ${esc(txt(x))}</li>`).join('')}</ul>`:''}
  <p class="wbu-note">Trainingsbewertung aus dem Ereignisprotokoll der Simulation (synthetische Daten, ${exam?'Prüfungsmodus':'geführter Modus'}). Keine Qualifizierung.</p>${exam?'':wbuiGlossary()}</div>`;
 card({title:'Ergebnis Einwaage WB-101',sub:wbuiSub(sn),refreshKey:'wbui-res',wide:1,body,btns:[{l:'Batch Record ansehen',c:'l',fn:()=>{wbuiClose();wbRecordOpen()}},{l:'Schliessen',c:'pri'}]});
 return true}

/* ---------- display canvas for the 3D terminal (CanvasTexture source) ----------
   wbTerminalCanvas(w,h) -> {canvas,texture,width,height,release()}. The canvas shows the same faceplate as the docked panel (net PV, unit,
   quality, stable, alarm band, Soll/Tol/Tara/Brutto, analog bar with tolerance band, feed requested vs actual, 3-min trend) and is redrawn
   from wbOnFrame/bus callbacks only, from wbSnap()/wbTags()/wbTrend(). `texture` is a THREE.CanvasTexture (sRGB, needsUpdate set on every
   redraw) when THREE exists, else null. Default 1024x640 (hero faceplate budget: 2048x1280 max). The 3D side only maps it; it never draws values. */
const WBUI_CV={list:[]};
function wbuiCanvasDraw(c,sn){
 const g=c.ctx,W=c.canvas.width,H=c.canvas.height,u=W/1024,F=(w,s,f)=>`${w} ${Math.round(s*u)}px ${f||'Archivo,"Segoe UI",system-ui,sans-serif'}`,NUM='"Archivo Narrow","Arial Narrow",Archivo,system-ui,sans-serif',MONO='ui-monospace,Consolas,monospace';
 g.setTransform(1,0,0,1,0,0);g.fillStyle='#d6d9dc';g.fillRect(0,0,W,H);
 const txt=(s,x,y,font,col,al)=>{g.font=font;g.fillStyle=col;g.textAlign=al||'left';g.textBaseline='alphabetic';g.fillText(s,x,y)};
 g.fillStyle='#171b1f';g.fillRect(0,0,W,52*u);txt('WB-101',20*u,36*u,F(700,26),'#eef2f5');txt('Einwaage · Waage WI-101',160*u,35*u,F(400,18),'#b3bdc5');
 if(!sn){txt('Keine Wägesitzung aktiv',W/2,H/2,F(600,30),'#4d5761','center');return}
 const exam=sn.mode==='exam';g.fillStyle=exam?'#1e4fa0':'#171b1f';g.strokeStyle='#6b7782';g.lineWidth=1.5*u;const bx=W-190*u;g.fillRect(bx,12*u,170*u,28*u);if(!exam)g.strokeRect(bx,12*u,170*u,28*u);txt(exam?'PRÜFUNG':'GEFÜHRT',bx+85*u,32*u,F(700,17),'#fff','center');
 const T={};for(const x of wbTags())T[x.id.split('.').pop()]=x;const B=sn.balance,bad=B.quality!=='good',O=sn.order;
 txt(O.id+' · '+O.material+' · Charge '+O.batch+' · Los '+O.lot,20*u,82*u,F(600,19,MONO),'#1b2026');
 /* alarm band */
 const ay=96*u,ah=44*u;
 const av=wbAlarmView(sn);
 if(av){g.fillStyle=av.state==='ack'?av.col.soft:av.col.fg;g.fillRect(20*u,ay,W-40*u,ah);if(av.state==='ack'){g.fillStyle=av.col.fg;g.fillRect(20*u,ay,8*u,ah)}
  txt(av.text,40*u,ay+30*u,F(700,22),av.state==='ack'?av.col.ink:'#fff')}
 else{g.fillStyle='#eceef0';g.fillRect(20*u,ay,W-40*u,ah);g.strokeStyle='#aeb4ba';g.strokeRect(20*u,ay,W-40*u,ah);txt('Kein Alarm',40*u,ay+30*u,F(400,22),'#4d5761')}
 /* faceplate */
 const fy=ay+ah+14*u,fh=252*u;g.fillStyle='#eceef0';g.fillRect(20*u,fy,W-40*u,fh);g.strokeStyle='#aeb4ba';g.strokeRect(20*u,fy,W-40*u,fh);
 const NET=T.NET,pv=NET?NET.value:null,stable=!!sn.stable&&!bad;
 txt('WB-101.WI-101.NET',36*u,fy+28*u,F(600,16,MONO),'#4d5761');txt('NETTO',250*u,fy+28*u,F(700,17),'#1b2026');
 if(bad){g.fillStyle='#7a3fa0';g.fillRect(340*u,fy+10*u,120*u,26*u);txt(WBUI_QW[B.quality],400*u,fy+30*u,F(700,16),'#fff','center')}
 g.fillStyle=stable?'#1b2026':'rgba(0,0,0,0)';g.strokeStyle=stable?'#1b2026':'#4d5761';g.lineWidth=3*u;g.fillRect(W-250*u,fy+14*u,14*u,14*u);g.strokeRect(W-250*u,fy+14*u,14*u,14*u);
 txt(bad?'KEIN WERT':stable?'STABIL':'UNSTABIL',W-228*u,fy+28*u,F(700,17),stable?'#1b2026':'#4d5761');
 txt('g',W-40*u,fy+122*u,F(600,36),'#4d5761','right');txt(wbuiN(pv,NET?NET.precision:1),W-92*u,fy+130*u,F(600,118,NUM),bad?'#7a3fa0':'#1b2026','right');
 const TS=wbuiTol(sn);
 txt(TS.t+' '+TS.v,W-40*u,fy+158*u,F(600,20),TS.warn?'#8a5200':'#4d5761','right');
 const cells=[['Brutto',T.GROSS],['Tara',T.TARE],['Soll',T.SP],['Toleranz ±',T.TOL]],cw=(W-40*u)/4;
 cells.forEach((cl,i)=>{const x=20*u+i*cw;txt(cl[0],x+18*u,fy+190*u,F(400,15),'#4d5761');txt(cl[1]?wbuiN(cl[1].value,cl[1].precision)+' g':'----',x+cw-18*u,fy+218*u,F(600,30,NUM),'#1b2026','right')});
 /* analog bar: fine range, Soll +- 10 x Toleranz; tolerance band in the middle, PV marker */
 const by=fy+fh+16*u,sp=T.SP?T.SP.value:0,tol=T.TOL?T.TOL.value:0,fr=tol*10||1,x0=20*u,bw=W-40*u;
 g.fillStyle='#fff';g.fillRect(x0,by,bw,26*u);g.strokeStyle='#8f969d';g.lineWidth=1.5*u;g.strokeRect(x0,by,bw,26*u);
 g.fillStyle='#c9ced3';g.fillRect(x0+bw*.45,by,bw*.1,26*u);g.fillStyle='#5d666e';g.fillRect(x0+bw*.45,by,1.5*u,26*u);g.fillRect(x0+bw*.55,by,1.5*u,26*u);
 if(!bad&&pv!=null){const dv=pv-sp,pc=Math.max(0,Math.min(1,.5+dv/fr*.5));g.fillStyle=TS.warn?'#8a5200':'#1b2026';g.fillRect(x0+bw*pc-5*u,by-6*u,10*u,38*u)}
 txt('−'+wbuiN(fr,1)+' g',x0,by+46*u,F(400,15),'#4d5761');txt('Soll',x0+bw/2,by+46*u,F(400,15),'#4d5761','center');txt('+'+wbuiN(fr,1)+' g',x0+bw,by+46*u,F(400,15),'#4d5761','right');
 /* feed requested vs actual + station facts */
 const fq=sn.feed.requested,fa=sn.feed.actual;txt('Dosierung: Anf. '+(WBUI_FEED[fq]||fq)+' · Ist '+(WBUI_FEED[fa]||fa),20*u,by+84*u,F(700,22,MONO),fq!==fa?'#8a5200':'#1b2026');
 txt('Zugluftschutz '+(sn.shield?'geschlossen':'offen')+' · Absaugung '+(sn.hood?'ein':'aus')+' · Waagschale '+(sn.pan?'Zielgebinde':'leer'),W-20*u,by+84*u,F(400,17),'#4d5761','right');
 /* trend, last 3 min */
 const ty=by+100*u,th=H-ty-14*u;if(th>40*u){g.fillStyle='#eceef0';g.fillRect(x0,ty,bw,th);g.strokeStyle='#aeb4ba';g.lineWidth=1.5*u;g.strokeRect(x0,ty,bw,th);
  const tr=wbTrend(),tNow=sn.seconds,t0=tNow-180,pts=tr.filter(p=>p.t>=t0),vals=pts.filter(p=>p.net!=null).map(p=>p.net/10),hi=Math.max(sp*1.1,...vals,1),lo=Math.min(0,...vals),X=t=>x0+(t-t0)/180*bw,Y=v=>ty+6*u+(th-12*u)*(1-(v-lo)/(hi-lo));
  g.fillStyle='#c9ced3';g.fillRect(x0,Y(sp+tol),bw,Math.max(3*u,Y(sp-tol)-Y(sp+tol)));
  g.strokeStyle='#1b2026';g.lineWidth=2*u;g.beginPath();let seg=false;for(const p of pts){if(p.net!=null&&p.quality==='good'){const x=X(p.t),y=Y(p.net/10);if(seg)g.lineTo(x,y);else g.moveTo(x,y);seg=true}else seg=false}g.stroke();
  g.fillStyle='#7a3fa0';for(const p of pts)if(!(p.net!=null&&p.quality==='good'))g.fillRect(X(p.t)-bw/360,ty+th-9*u,bw/180,9*u);
  txt('Trend 3 min · Netto',x0+10*u,ty+18*u,F(400,14),'#4d5761')}}
/* hero-terminal LCD (target t6): light display, NET label, one very large tabular net weight, tolerance bar, facts row.
   Layout is proportional to the canvas height H and fitted to the width W, so it serves 2048x875 (2.34:1, the hero display glass) and 1024x640 alike.
   Everything is read from wbSnap()/wbTags(); bad quality shows ---- and the quality word. */
function wbuiIndicatorDraw(c,sn){
  const g=c.ctx,W=c.canvas.width,H=c.canvas.height,m=.055*H,SANS='Archivo,"Segoe UI",system-ui,sans-serif',NUM='"Archivo Narrow","Arial Narrow",Archivo,system-ui,sans-serif';
  const px=f=>Math.round(f*H),F=(w,f,fam)=>`${w} ${px(f)}px ${fam||SANS}`;
  const txt=(s,x,y,font,col,al)=>{g.font=font;g.fillStyle=col;g.textAlign=al||'left';g.textBaseline='alphabetic';g.fillText(s,x,y)};
  g.setTransform(1,0,0,1,0,0);g.fillStyle='#f2f4f2';g.fillRect(0,0,W,H);
  if(!sn){txt('WB-101',W/2,H*.55,F(700,.14),'#8a949c','center');return}
  const T={};for(const x of wbTags())T[x.id.split('.').pop()]=x;const B=sn.balance,bad=B.quality!=='good',NET=T.NET,pv=NET?NET.value:null,stable=!!sn.stable&&!bad,exam=sn.mode==='exam',al=B.alarm;
  /* top row: NET label, alarm / quality chip, mode */
  txt('NET',m,.15*H,F(700,.085),'#1b2026');
  const cx=m+.2*H,ch=.1*H,cy=.055*H;
  const av=wbAlarmView(sn);
  if(av){const w=Math.min(W*.5,.9*W-cx-W*.15);g.fillStyle=av.state==='ack'?av.col.soft:av.col.fg;g.fillRect(cx,cy,w,ch);if(av.state==='ack'){g.fillStyle=av.col.fg;g.fillRect(cx,cy,.012*H,ch)}
   txt(av.short,cx+.03*H,cy+.072*H,F(700,.06),av.state==='ack'?av.col.ink:'#fff')}
  else if(bad){g.fillStyle='#7a3fa0';g.fillRect(cx,cy,.42*H,ch);txt(WBUI_QW[B.quality],cx+.21*H,cy+.072*H,F(700,.06),'#fff','center')}
  txt(exam?'PRÜFUNG':'GEFÜHRT',W-m,.15*H,F(700,.055),exam?'#1e4fa0':'#4d5761','right');
  /* the number, fitted to the width */
  const str=wbuiN(pv,NET?NET.precision:1),unitW=.2*H;let size=.56*H;g.font=`600 ${Math.round(size)}px ${NUM}`;const avail=W-2*m-unitW;const mw=g.measureText(str).width;if(mw>avail)size*=avail/mw;
  txt('g',W-m,.56*H,F(600,.15),'#4d5761','right');
  g.font=`600 ${Math.round(size)}px ${NUM}`;g.fillStyle=bad?'#7a3fa0':'#1b2026';g.textAlign='right';g.textBaseline='alphabetic';g.fillText(str,W-m-unitW,.585*H);
  const TS=wbuiTol(sn);
  txt(TS.k==='na'?TS.t:TS.t+' '+TS.v,W-m,.675*H,F(600,.06),TS.warn?'#8a5200':'#4d5761','right');
  /* tolerance bar: Soll +- 10 x Toleranz, tolerance band in the middle, PV marker */
  const sp=T.SP?T.SP.value:0,tol=T.TOL?T.TOL.value:0,fr=tol*10||1,x0=m,bw=W-2*m,by=.72*H,bh=.075*H;
  g.fillStyle='#fff';g.fillRect(x0,by,bw,bh);g.strokeStyle='#7c858c';g.lineWidth=Math.max(2,.004*H);g.strokeRect(x0,by,bw,bh);
  if(!bad&&pv!=null){const pc0=Math.max(0,Math.min(1,.5+(pv-sp)/fr*.5));g.fillStyle=TS.warn?'#c98a2b':TS.k==='in'?'#6b757d':'#b4bcc2';g.fillRect(x0,by,bw*pc0,bh)}
  g.fillStyle='rgba(60,70,78,.28)';g.fillRect(x0+bw*.45,by,bw*.1,bh);g.fillStyle='#3d464d';g.fillRect(x0+bw*.45,by,Math.max(2,.004*H),bh);g.fillRect(x0+bw*.55,by,Math.max(2,.004*H),bh);
  if(!bad&&pv!=null){const pc=Math.max(0,Math.min(1,.5+(pv-sp)/fr*.5));g.fillStyle=TS.warn?'#8a5200':'#1b2026';g.fillRect(x0+bw*pc-.008*H,by-.016*H,.016*H,bh+.032*H)}
  const ly=by+bh+.055*H;txt('−'+wbuiN(fr,1)+' g',x0,ly,F(400,.042),'#4d5761');txt('Soll '+wbuiN(sp,1)+' g',x0+bw/2,ly,F(600,.042),'#1b2026','center');txt('+'+wbuiN(fr,1)+' g',x0+bw,ly,F(400,.042),'#4d5761','right');
  /* facts row: stable indicator, Brutto, Tara, feed requested vs actual */
  const fq=sn.feed.requested,fa=sn.feed.actual,ry=.975*H,sq=.036*H;
  const gv=T.GROSS?wbuiN(T.GROSS.value,T.GROSS.precision)+' g':'----',tv=T.TARE?wbuiN(T.TARE.value,T.TARE.precision)+' g':'----';
  /* facts row: measured and justified between the margins, the font shrinks before two facts can touch */
  const facts=[[bad?'KEIN WERT':stable?'STABIL':'UNSTABIL',700,stable?'#1b2026':'#4d5761',sq*1.6],['Brutto '+gv,600,'#1b2026',0],['Tara '+tv,600,'#1b2026',0],
   ['Dosierung '+(WBUI_FEED[fa]||fa)+(fq!==fa?' (Anf. '+(WBUI_FEED[fq]||fq)+')':''),600,fq!==fa?'#8a5200':'#1b2026',0]];
  let fs=.045;const meas=()=>facts.map(f=>{g.font=F(f[1],fs);return g.measureText(f[0]).width+f[3]}),gap=.05*H;let ws=meas();
  while(ws.reduce((a,b)=>a+b,0)+gap*(facts.length-1)>W-2*m&&fs>.03){fs-=.002;ws=meas()}
  const sum=ws.reduce((a,b)=>a+b,0),sp2=Math.max(gap,(W-2*m-sum)/(facts.length-1));let fx=m;
  g.fillStyle=stable?'#1b2026':'rgba(0,0,0,0)';g.strokeStyle=stable?'#1b2026':'#4d5761';g.lineWidth=Math.max(2,.004*H);g.fillRect(m,ry-sq,sq,sq);g.strokeRect(m,ry-sq,sq,sq);
  facts.forEach((f,i)=>{txt(f[0],fx+f[3],ry,F(f[1],fs),f[2]);fx+=ws[i]+sp2})}
function wbuiCanvasRedraw(sn){for(const c of WBUI_CV.list){try{(c.style==='faceplate'?wbuiCanvasDraw:c.style==='booth'?wbuiBoothDraw:wbuiIndicatorDraw)(c,sn===undefined?wbSnap():sn)}catch(e){console.error('wb101 canvas',e)}if(c.texture)c.texture.needsUpdate=true}}
/* wbTerminalCanvas(w,h,{style:'indicator'|'faceplate', aspect:'hero'|number}): aspect 'hero' = 2048x875 (2.34:1 display glass of the hero terminal); a number sets h=w/aspect when h is omitted */
function wbTerminalCanvas(w,h,opt){
 if(opt&&opt.aspect==='hero'){w=2048;h=875}else if(opt&&typeof opt.aspect==='number'&&!h){w=w||1024;h=Math.round(w/opt.aspect)}
 w=w||1024;h=h||640;const cv=document.createElement('canvas');cv.width=w;cv.height=h;
 const c={canvas:cv,ctx:cv.getContext('2d'),texture:null,width:w,height:h,style:(opt&&opt.style)||'indicator',release(){const i=WBUI_CV.list.indexOf(c);if(i>=0)WBUI_CV.list.splice(i,1)}};
 if(typeof THREE!=='undefined'&&THREE.CanvasTexture){c.texture=new THREE.CanvasTexture(cv);if(THREE.sRGBEncoding)c.texture.encoding=THREE.sRGBEncoding;c.texture.anisotropy=4}
 WBUI_CV.list.push(c);wbuiHook();(c.style==='faceplate'?wbuiCanvasDraw:wbuiIndicatorDraw)(c,wbSnap());if(c.texture)c.texture.needsUpdate=true;return c}

/* ================= Booth HMI (Wägekabine WB-101): ISA-101 style canvas face for the booth control panel =================
   wbBoothHmiCanvas(w,h) -> {canvas,ctx,texture,width,height,style:'booth',hit(u,v),press(u,v),last,release()}. Default size 1024x576 (16:9).
   Grey surface, colour only for abnormal states (amber = abnormal, red = alarm). Everything shown comes from wbSnap()/wbTags():
   hood and shield state, pre-check and release interlocks (flags), the active alarm (wbAlarmView) and, when the controller publishes them,
   the booth tags WB-101.BOOTH.AIRFLOW / .DP / .LIGHT (value, unit, min, max, lo/hi limits; synthetic training values). Where the controller publishes no value the
   tile says so ("nicht erfasst"): nothing is invented. Interaction: press(u,v) maps a UV hit to a command and sends it through wbCmd() only
   (hood on/off, alarm acknowledge); the controller validates it, the answer text is shown. u,v are 0..1 from the top-left corner. */
const WBUI_BH=[{id:'hood',x:.03,y:.17,w:.30,h:.30},{id:'ack',x:.03,y:.74,w:.22,h:.17}];
function wbuiBoothDraw(c,sn){
 const g=c.ctx,W=c.canvas.width,H=c.canvas.height,SANS='Archivo,"Segoe UI",system-ui,sans-serif',MONO='ui-monospace,Consolas,monospace';
 const px=f=>Math.round(f*H),F=(w,f,fam)=>`${w} ${px(f)}px ${fam||SANS}`,X=f=>f*W,Y=f=>f*H;
 const txt=(s,x,y,font,col,al)=>{g.font=font;g.fillStyle=col;g.textAlign=al||'left';g.textBaseline='alphabetic';g.fillText(s,x,y)};
 const box=(x,y,w,h,fill,stroke,lw)=>{g.fillStyle=fill;g.fillRect(X(x),Y(y),X(w),Y(h));if(stroke){g.strokeStyle=stroke;g.lineWidth=lw||Math.max(1,.004*H);g.strokeRect(X(x),Y(y),X(w),Y(h))}};
 const INK='#1b2026',MUTE='#4d5761',LINE='#9aa2a9',TILE='#e6e8ea',AMB='#e08a00',RED='#c4372b';
 g.setTransform(1,0,0,1,0,0);g.fillStyle='#cfd3d6';g.fillRect(0,0,W,H);c.hits=[];
 if(!sn){txt('WÄGEKABINE WB-101',W/2,H*.55,F(700,.08),'#8a949c','center');return}
 const T={};for(const x of wbTags())T[x.id.split('.').pop()]=x;const av=wbAlarmView(sn),F_=sn.flags,B=sn.balance;
 /* header */
 box(0,0,1,.12,'#aeb4ba');txt('WÄGEKABINE WB-101',X(.03),Y(.082),F(700,.058),INK);
 txt('Simulationszeit '+wbuiT(sn.seconds)+' · '+(sn.mode==='exam'?'PRÜFUNG':'GEFÜHRT'),X(.97),Y(.082),F(600,.04),INK,'right');
 /* tile: extraction (button) */
 const hoodOn=!!sn.hood,hy=WBUI_BH[0];
 box(hy.x,hy.y,hy.w,hy.h,TILE,hoodOn?LINE:AMB,hoodOn?undefined:.008*H);
 txt('ABSAUGUNG',X(hy.x+.015),Y(hy.y+.05),F(700,.036),MUTE);
 txt(hoodOn?'EIN':'AUS',X(hy.x+.015),Y(hy.y+.17),F(700,.115),hoodOn?INK:AMB);
 box(hy.x+.015,hy.y+.205,hy.w-.03,.07,hoodOn?'#d9dcde':'#f3e3c2',hoodOn?LINE:AMB);
 txt(hoodOn?'Ausschalten':'Einschalten',X(hy.x+hy.w/2),Y(hy.y+.255),F(700,.036),INK,'center');c.hits.push(hy);
 /* tile: shield */
 const sh=!!sn.shield,cd=sn.cause==='draft'&&av;
 box(.35,.17,.30,.14,TILE,sh?LINE:(cd?RED:AMB),sh?undefined:.008*H);txt('ZUGLUFTSCHUTZ',X(.365),Y(.22),F(700,.036),MUTE);
 txt(sh?'GESCHLOSSEN':'OFFEN',X(.365),Y(.29),F(700,.06),sh?INK:(cd?RED:AMB));
 /* tile: release interlocks, from flags */
 const rows=[['PSA',F_.ppe],['Vorkontrolle',F_.checked],['Etikett',F_.label],['Zweitkontrolle',F_.second]],free=rows.every(r=>r[1])&&!av&&!F_.deviation;
 box(.67,.17,.30,.30,TILE,LINE);txt('FREIGABEN',X(.685),Y(.22),F(700,.036),MUTE);
 rows.forEach((r,i)=>{const y=.285+i*.043;txt(r[0],X(.685),Y(y),F(500,.034),INK);txt(r[1]?'erfüllt':'offen',X(.95),Y(y),F(600,.034),r[1]?MUTE:INK,'right')});
 txt(free?'WÄGUNG FREI':'WÄGUNG GESPERRT',X(.685),Y(.455),F(700,.04),free?INK:AMB);
 /* gauges: airflow, differential pressure, light; values only from tags */
 const gauge=(x,y,w,label,t)=>{box(x,y,w,.14,TILE,LINE);txt(label,X(x+.015),Y(y+.05),F(700,.034),MUTE);
  if(!t||t.value==null){txt('– –',X(x+.015),Y(y+.115),F(700,.06),MUTE);txt('nicht erfasst',X(x+w-.015),Y(y+.115),F(500,.034),MUTE,'right');return}
  const lo=t.lo,hi=t.hi,out=(lo!=null&&t.value<lo)||(hi!=null&&t.value>hi)||t.quality!=='good',col=out?AMB:INK;
  txt(wbuiN(t.value,t.precision==null?1:t.precision)+' '+t.unit,X(x+.015),Y(y+.115),F(700,.06),col);
  const bx=X(x+.20),bw=X(w-.215),by=Y(y+.085),bh=Y(.025),sc=v=>bx+bw*Math.max(0,Math.min(1,(v-t.min)/((t.max-t.min)||1)));
  g.fillStyle='#d3d6d8';g.fillRect(bx,by,bw,bh);if(lo!=null&&hi!=null){g.fillStyle='#bfc4c8';g.fillRect(sc(lo),by,sc(hi)-sc(lo),bh)}
  g.strokeStyle=LINE;g.strokeRect(bx,by,bw,bh);g.fillStyle=col;g.fillRect(sc(t.value)-2,by-Y(.012),4,bh+Y(.024));
  if(lo!=null)txt(wbuiN(lo,t.precision==null?1:t.precision),sc(lo),by-Y(.02),F(500,.034),MUTE,'center');if(hi!=null)txt(wbuiN(hi,t.precision==null?1:t.precision),sc(hi),by-Y(.02),F(500,.034),MUTE,'center')};
 gauge(.35,.33,.30,'LUFTSTROM',T.AIRFLOW);gauge(.35,.49,.30,'DIFFERENZDRUCK',T.DP);
 gauge(.67,.49,.30,'KABINENLICHT',T.LIGHT);
 /* last command answer (controller wording) */
 if(c.last&&c.lastEv===sn.events)txt(c.last,X(.03),Y(.70),F(600,.036),c.lastOk?MUTE:AMB);
 /* alarm band with acknowledge button */
 const ay=.74,ah=.17;
 if(av){box(.03,ay,.94,ah,av.state==='ack'?av.col.soft:av.col.fg);if(av.state==='ack')box(.03,ay,.008,ah,av.col.fg);
  const ink=av.state==='ack'?av.col.ink:'#fff';
  g.fillStyle=ink;g.beginPath();const dx=X(.275),dy=Y(ay+.045),r=.02*H;g.moveTo(dx,dy-r);g.lineTo(dx+r,dy);g.lineTo(dx,dy+r);g.lineTo(dx-r,dy);g.closePath();g.fill();
  txt(av.text,X(.30),Y(ay+.055),F(700,.043),ink);txt(av.when,X(.30),Y(ay+.125),F(500,.036),ink);
  if(av.state==='unack'){const a=WBUI_BH[1];box(a.x+.01,a.y+.02,a.w-.02,a.h-.04,'#fff','#fff');txt('QUITTIEREN',X(a.x+a.w/2),Y(a.y+.1),F(700,.044),av.col.fg,'center');c.hits.push(a)}
  else txt('quittiert',X(.14),Y(ay+.1),F(700,.044),ink,'center')}
 else{box(.03,ay,.94,ah,'#e1e3e5',LINE);txt('Kein Alarm',X(.05),Y(ay+.105),F(500,.043),MUTE)}
 /* status line */
 txt('Quelle: Controller WB-101 · Zustand live',X(.03),Y(.965),F(400,.034),MUTE)}
function wbBoothHmiCanvas(w,h,opt){
 w=w||1024;h=h||Math.round(w*9/16);const cv=document.createElement('canvas');cv.width=w;cv.height=h;
 const c={canvas:cv,ctx:cv.getContext('2d'),texture:null,width:w,height:h,style:'booth',last:'',lastOk:true,hits:[],release(){const i=WBUI_CV.list.indexOf(c);if(i>=0)WBUI_CV.list.splice(i,1)},
  hit(u,v){for(const z of c.hits)if(u>=z.x&&u<=z.x+z.w&&v>=z.y&&v<=z.y+z.h)return z.id;return null},
  press(u,v){const id=c.hit(u,v);if(!id||!wbActive())return null;const sn=wbSnap();
   const e=id==='hood'?wbCmd({action:'hood',value:sn.hood?0:1}):wbCmd({action:'ack'});
   c.last=e&&!e.accepted?wbuiMsg(e).text:'';c.lastOk=!e||e.accepted;c.lastEv=wbSnap().events;wbuiBoothRedraw(c);return e}};
 if(typeof THREE!=='undefined'&&THREE.CanvasTexture){c.texture=new THREE.CanvasTexture(cv);if(THREE.sRGBEncoding)c.texture.encoding=THREE.sRGBEncoding;c.texture.anisotropy=4}
 WBUI_CV.list.push(c);wbuiHook();wbuiBoothRedraw(c);return c}
function wbuiBoothRedraw(c){try{wbuiBoothDraw(c,wbSnap())}catch(e){console.error('wb101 booth',e)}if(c.texture)c.texture.needsUpdate=true}

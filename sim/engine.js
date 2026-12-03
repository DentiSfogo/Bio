/* ================= MOTORE DI PROCESSO ================= */
const MW={pNP:139.11,pAP:109.13,APAP:151.16,Ac2O:102.09,AcOH:60.05,H2O:18.02};
const CN={pNP:['p-Nitrofenolo','C₆H₅NO₃'],pAP:['p-Amminofenolo','C₆H₇NO'],APAP:['Paracetamolo','C₈H₉NO₂'],Ac2O:['Anidride acetica','C₄H₆O₃'],AcOH:['Acido acetico','C₂H₄O₂'],H2O:['Acqua','H₂O'],cat:['Catalizzatore Pd/C','Pd/C'],carb:['Carbone attivo','C'],dit:['Sodio ditionito','Na₂S₂O₄'],diac:['Impurezza diacetilata','C₁₀H₁₁NO₃'],col:['Prodotti colorati (ossidazione)','–']};
const S_APAP=[[0,5,10,15,20,25,30,40,50,60,70,80,90,95,100],[7.21,8.21,9.44,10.97,12.78,14.90,17.39,22.7,32.0,48.1,77.9,126.9,202,253,315]];   // g/kg d’acqua · 0–30 °C: Granberg e Rasmuson, J. Chem. Eng. Data 1999, 44, 1391 · 40–80 °C: de Souza et al., J. Chem. Eng. Data 2017, 62, 1689 (frazioni molari convertite) · oltre 80 °C: estrapolazione di van ’t Hoff, coerente con i 250 g/kg a 95 °C dei brevetti
const S_PAP=[[0,20,40,60,80,95],[8,15,30,60,110,160]];           // g di p-amminofenolo per kg di solvente (didattico)
const lerpT=(tab,T)=>{const xs=tab[0],ys=tab[1];if(T<=xs[0])return ys[0];for(let i=1;i<xs.length;i++)if(T<=xs[i]){const f=(T-xs[i-1])/(xs[i]-xs[i-1]);return ys[i-1]+f*(ys[i]-ys[i-1])}return ys[ys.length-1]};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const inR=(x,a,b)=>x>=a&&x<=b;

const SIM={t:0,speed:5,paused:false,stepI:0,ended:false};
const W={};                 // pesate
const CHD={};               // carichi completati
const F={audit:[],pw:{},com:{},corr:{},rec:{},rng:{},start:{A1:0},sig:{op:'OP1',ver:'OP2'},date0:Date.now(),wZ1:[],wN1:[],devs:[],crude:null,crudeKg:0,smooth:false,leak:null,drums:null,qc:null,signed:{},once:{},yield:null,trip:{},ph:{}};
const LOG=[];const ALM=[];let almN=0;
const FAULT={cloth:false,coolR1:false,coolR3:false,seal:false,o2z1:false,brine:false,cat:false};
F.stats={ilk:{},real:{},hints:0,ack:[],pwFail:0};
const feeds=[];
let onLog=()=>{};

const reac=(id,name,cap,gl,R,H,x,extra)=>Object.assign({id,name,type:'reac',cap,gl,R,H,x,z:0,fl:2,m:{},sealL:70,h2Rate:0,Ti:20,Tj:20,TiSet:null,TiT:null,ramp:0,P:0,Pset:null,O2:21,H2:0,agit:false,rpm:0,rpmSet:100,valve:false,nuc:false,fines:false,seeded:false,busy:null,min:cap*0.1,dTh:0,coolT:0},extra||{});
const E={
 WB1:{id:'WB1',name:'Cabina di pesata WB1',type:'wb',x:-13.5,z:0.5,fl:0,hood:false,m:{}},
 D1:{id:'D1',name:'Serbatoio di dosaggio D1',type:'dose',x:-0.6,z:-1.8,fl:3,m:{},dosing:false,rate:0},
 HY1:reac('HY1','Idrogenatore HY1 · 1’000 L inox',1000,false,.62,1.1,-8,{hydro:true,h2On:false,h2Set:5,h2Nm3:0}),
 R1:reac('R1','Reattore R1 · 2’500 L glass-lined',2500,true,.85,1.4,-2),
 R2:reac('R2','Reattore R2 · 2’500 L glass-lined',2500,true,.85,1.4,5),
 R3:reac('R3','Reattore R3 · 2’500 L glass-lined',2500,true,.85,1.4,11),
 F0:{id:'F0',name:'Filtro a candele F0 (catalizzatore)',type:'filt',x:-5,z:0,fl:1,heat:false,T:20,m:{},dp:0.05,need:85},
 F1:{id:'F1',name:'Filtro a cartucce F1 (carbone)',type:'filt',x:8,z:0,fl:1,heat:false,T:20,m:{},dp:0.05,need:90},
 Z1:{id:'Z1',name:'Centrifuga Z1',type:'cent',x:-2,z:0,fl:1,m:{},rpm:0,rpmSet:0,O2:21,vib:0.8,T:20,busy:null,fines:false},
 N1:{id:'N1',name:'Nutsche N1',type:'nut',x:13.3,z:0,fl:1,m:{},P:0,Pset:0,O2:21,fv:false,pos:'alto',rot:false,blow:false,door:false,T:20,busy:null,fines:false,smoothT:0,blowT:0},
 T1:{id:'T1',name:'Essiccatore conico T1',type:'dry',x:13.3,z:0,fl:0,m:{},P:1013,Pset:100,vac:false,vacReady:false,n2:false,O2:21,Tj:20,TjSet:20,Tp:20,screw:false,cond:0,rate:0,valve:false,busy:null,fines:false},
 S1:{id:'S1',name:'Setaccio e confezionamento S1',type:'pack',x:9.5,z:0,fl:0,m:{}},
 ML1:{id:'ML1',name:'Serbatoio acque madri ML1',type:'tank',x:-6.5,z:2.2,fl:0,m:{}}
};
const ROUTE={HY1:{to:'R1',via:'F0',push:1,lbl:'HY1 → F0 → R1 (azoto)'},R1:{to:'Z1',lbl:'R1 → Z1 (gravità)'},R2:{to:'R3',via:'F1',push:1,lbl:'R2 → F1 → R3 (azoto)'},R3:{to:'N1',lbl:'R3 → N1 (gravità)'},T1:{to:'S1',lbl:'T1 → S1 (gravità)'}};

/* ---------- utilità di massa ---------- */
const tot=m=>{let s=0;for(const k in m)if(k!=='col')s+=m[k];return s};
const add=(m,k,v)=>{m[k]=(m[k]||0)+v;if(m[k]<1e-9)m[k]=0};
const take=(m,f)=>{const p={};for(const k in m){const d=m[k]*f;p[k]=d;m[k]-=d;if(m[k]<1e-9)m[k]=0}return p};
const solvOf=m=>(m.H2O||0)+(m.AcOH||0);
function solidsOf(m,T,nuc){const s=solvOf(m);const A=nuc===false?0:Math.max(0,(m.APAP||0)-lerpT(S_APAP,T)*s/1000);const B=Math.max(0,(m.pAP||0)-lerpT(S_PAP,T)*s/1000);
 return {APAP:A,pAP:B,diac:A>0?(m.diac||0)*0.6:0,cat:m.cat||0,carb:m.carb||0}}
const sumO=o=>{let s=0;for(const k in o)s+=o[k];return s};
function takeLiquor(m,T,dm,nuc){const so=solidsOf(m,T,nuc);const liq={};let L=0;for(const k in m){const v=m[k]-(so[k]||0);if(v>1e-9){liq[k]=v;if(k!=='col')L+=v}}
 if(L<=0)return {};const f=Math.min(1,dm/L),p={};for(const k in liq){const d=liq[k]*f;p[k]=d;m[k]-=d;if(m[k]<1e-9)m[k]=0}return p}
const tKey=d=>d.type==='reac'?'Ti':d.type==='dry'?'Tp':'T';
function mixIn(d,p,Tin){const M=tot(d.m),dm=tot(p);for(const k in p)add(d.m,k,p[k]);const k=tKey(d);if(d[k]!=null&&dm>0)d[k]=M<1?Tin:(d[k]*M+Tin*dm)/(M+dm)}

/* ---------- registro ---------- */
function log(type,msg){LOG.unshift({t:SIM.t,type,msg});if(LOG.length>300)LOG.pop();if(type==='alarm'||type==='dev'||type==='trip'){F.devs.push({t:SIM.t,msg});ALM.unshift({id:++almN,t:SIM.t,msg,ack:null});SIM.ffw=false}if(type==='ilk'){SIM.ffw=false;const p=typeof ST!=='undefined'&&ST[SIM.stepI]?ST[SIM.stepI].ph:'-';F.stats.ilk[p]=(F.stats.ilk[p]||0)+1}onLog(type==='trip'?'alarm':type,msg)}
/* tre classi di messaggio: valore non valido (validazione dell'ingresso), permissivo non soddisfatto (manca una condizione di avvio), interblocco (solo intervento automatico vero) */
const ilk=msg=>{log('ilk','Interblocco: '+msg);return msg};
const perm=msg=>{log('ilk','Permissivo non soddisfatto: '+msg);return msg};
const inv=msg=>{log('ilk','Valore non valido: '+msg);return msg};
/* limiti di allarme e di intervento: l'allarme scatta prima dell'interblocco, così l'operatore ha il tempo di agire (valori didattici) */
const LIM={hy1Trip:95,hy1HH:93,hy1H:91,r1Trip:70,r1H:65};
/* interblocchi con memoria: dopo l'intervento l'azione riparte solo con il reset dal faceplate, a causa eliminata */
const TRIPDEF={h2:{u:'HY1',lbl:'H₂ chiuso (Ti oltre 95 °C)',why:'Ti di HY1 ancora sopra il limite di allarme',ok:()=>E.HY1.Ti<=LIM.hy1H},
 dose:{u:'R1',lbl:'dosaggio fermato (Ti oltre 70 °C)',why:'Ti di R1 ancora sopra il limite di allarme',ok:()=>E.R1.Ti<=LIM.r1H},
 agit:{u:'R1',lbl:'dosaggio fermato (agitatore)',why:'agitatore di R1 spento o sotto 100 rpm',ok:()=>E.R1.agit&&E.R1.rpm>=100}};
const tripOn=k=>!!F.trip[k];
const tripOf=u=>Object.keys(F.trip).filter(k=>F.trip[k]&&TRIPDEF[k].u===u);
function tripSet(k,msg){F.trip[k]=true;log('trip',msg)}
function tripReset(k){const d=TRIPDEF[k];if(!d||!F.trip[k])return null;if(!d.ok())return perm(`${d.u}: reset non possibile, causa ancora presente (${d.why})`);delete F.trip[k];log('info',`${d.u}: interblocco ripristinato dall’operatore, causa eliminata`);return null}
const tripBlock=(k)=>F.trip[k]?`${TRIPDEF[k].u}: interblocco scattato, ripristinarlo dal faceplate dopo aver eliminato la causa`:null;
/* firma elettronica: 21 CFR 11.200(a)(1), ogni firma richiede almeno un elemento che solo il firmatario conosce (qui il codice personale) */
const hsh=s=>{let h=5381;for(const c of s)h=(h*33^c.charCodeAt(0))>>>0;return h.toString(36)};
function sigAuth(u,p,ref){if(!u)return 'Inserire la sigla.';if(!p||p.length<4)return 'Codice di almeno 4 caratteri.';
 if(F.pw[u]&&F.pw[u]!==hsh(u+p)){F.stats.pwFail++;audit(u,'Firma rifiutata: codice errato',ref);return 'Codice errato.'}return null}
/* la seconda persona firma con le credenziali proprie: il giocatore non conosce e non digita il codice di OP2 */
function esignAudit(u,mean,ref,det,own){audit(u,`Firma elettronica: ${mean}`,ref,[det,own?t('firma con credenziali proprie'):''].filter(Boolean).join(' · '))}
const once=(key,type,msg)=>{if(F.once[key])return;F.once[key]=1;log(type,msg)};

/* ---------- reazioni ---------- */
function hydro(v,dt){if(!v.hydro)return 0;const np=(v.m.pNP||0)/MW.pNP;
 if(np<=1e-7||!v.h2On||v.P<1||(v.m.cat||0)<0.3){v.h2Rate*=0.9;return 0}if(v.rpm<100){once('h2rpm','warn','HY1: agitazione troppo bassa, l’idrogeno non si disperde nel liquido');return 0}
 const fT=clamp(Math.exp(0.03*(v.Ti-80)),0.15,2.2);const r=(FAULT.cat?0.25:1)*0.0036*(v.P/5)*Math.min(v.rpm,300)/250*Math.min(1,v.m.cat/1.3)*fT*Math.min(1,np/0.03+0.04);
 const dn=Math.min(np,r*dt);v.m.pNP-=dn*MW.pNP;add(v.m,'pAP',dn*MW.pAP);add(v.m,'H2O',2*dn*MW.H2O);v.h2Nm3+=3*dn*22.414;v.h2Rate=v.h2Rate*0.9+(3*dn*22.414/dt*60)*0.1;
 if(v.Ti>100)add(v.m,'col',dn*0.4);return dn*550000}
function acet(v,dt){let Q=0;const na=(v.m.Ac2O||0)/MW.Ac2O;if(na<=1e-8)return 0;const nb=(v.m.pAP||0)/MW.pAP;
 if(nb>1e-8){const k=0.5*Math.exp(0.06*(v.Ti-55));const dn=Math.min(na,nb,k*Math.min(na,nb)*dt);
  v.m.Ac2O-=dn*MW.Ac2O;v.m.pAP-=dn*MW.pAP;add(v.m,'APAP',dn*MW.APAP);add(v.m,'AcOH',dn*MW.AcOH);Q+=dn*90000}
 let n2=(v.m.Ac2O||0)/MW.Ac2O;if((v.m.H2O||0)>5&&n2>0){const dh=Math.min(n2,0.004*Math.exp(0.06*(v.Ti-55))*n2*dt);v.m.Ac2O-=dh*MW.Ac2O;add(v.m,'H2O',-dh*MW.H2O);add(v.m,'AcOH',2*dh*MW.AcOH);Q+=dh*58000}
 n2=(v.m.Ac2O||0)/MW.Ac2O;if(v.Ti>88&&n2>0&&(v.m.APAP||0)>0){const dd=Math.min(n2,(v.m.APAP)/MW.APAP,0.0006*(v.Ti-88)*n2*dt);v.m.APAP-=dd*MW.APAP;add(v.m,'diac',dd*193.2);v.m.Ac2O-=dd*MW.Ac2O;add(v.m,'AcOH',dd*MW.AcOH)}
 return Q}
function oxid(v,dt){const pap=v.m.pAP||0;if(pap<0.05)return;if((v.m.dit||0)>0.02)return;
 const k=v.O2>5?0.0006*(v.O2/21)*(v.Ti>50?2:1):0.000004;add(v.m,'col',k*pap*dt);
 if(v.O2>5)once('ox'+v.id,'dev',`${v.id}: p-amminofenolo a contatto con l’aria (O₂ ${v.O2.toFixed(0)} %): la soluzione si scurisce`)}

/* ---------- operazioni lunghe (inertizzazione ecc.) ---------- */
function busyTick(v,dt){const b=v.busy;if(b.held)return;b.left-=dt;
 if(b.kind==='inert'&&b.left<=0&&v.id==='Z1')FAULT.o2z1=false;
 if(b.kind==='inert'){const ph=Math.sin((b.dur-b.left)/b.dur*Math.PI*6);if(v.type==='dry')v.P=1013-850*Math.abs(ph);else if(v.type!=='cent')v.P=0.2+0.5*ph;if(b.left<=0){v.O2=v.hydro?0.4:2.0;if(v.type==='dry')v.P=1013;else if(v.type!=='cent'){v.P=0.2;v.Pset=0.2};log('info',`${v.id}: inertizzazione completata, O₂ ${v.O2.toFixed(1)} %`)}}
 if(b.kind==='leak'){v.Pset=6;if(b.left<=0){if(typeof fldLeak==='function'&&fldLeak()){F.leak=null;log('dev',`${v.id}: prova di tenuta NON superata, calo di pressione 0,45 bar in 15 min: cercare la perdita`)}else{F.leak={drop:0.03};log('info',`${v.id}: prova di tenuta superata, calo di pressione 0,03 bar in 15 min`)}}}
 if(b.kind==='purge'){v.H2+=(0.3-v.H2)*Math.min(1,dt/4);v.P=0.2+0.4*Math.abs(Math.sin((b.dur-b.left)/b.dur*Math.PI*3));if(b.left<=0){v.H2=0.3;v.O2=0.4;v.P=0.2;v.Pset=0.2;log('info',`${v.id}: bonifica completata, H₂ nello spazio di testa 0,3 %`)}}
 if(b.kind==='peel'&&b.left<=0){const keep=Math.min(1,tot(v.m));const f=tot(v.m)>0?(tot(v.m)-keep)/tot(v.m):0;F.crude=take(v.m,f);F.crudeKg=tot(F.crude);log('info',`Z1: grezzo scaricato in sacchi, ${F.crudeKg.toFixed(1).replace('.',',')} kg umidi`)}
 if(b.left<=0)v.busy=null}
const startBusy=(v,kind,dur)=>{v.busy={kind,dur,left:dur}};

/* ---------- tick per tipo ---------- */
function reacTick(v,dt){const M=tot(v.m);
 if(v.busy)busyTick(v,dt);
 else if(v.hydro&&v.h2On){v.P+=(v.h2Set-v.P)*Math.min(1,dt/1.5);v.H2+=(98-v.H2)*Math.min(1,dt/3)}
 else if(v.Pset!=null)v.P+=(v.Pset-v.P)*Math.min(1,dt/1.5);
 if(v.agit&&M<v.min){v.agit=false;log('info',`${v.id}: agitatore fermato automaticamente, livello sotto il minimo (${Math.round(v.min)} kg)`)}
 v.rpm+=((v.agit?v.rpmSet:0)-v.rpm)*Math.min(1,dt/0.5);
 let TjT=20;
 if(v.tmode==='MAN'){TjT=-10+1.5*clamp(v.OPm??20,0,100);if(v.gl)TjT=clamp(TjT,v.Ti-50,v.Ti+50)}
 else if(v.TiSet!=null){if(v.TiT==null)v.TiT=v.Ti;if(v.rampHeld){}else if(v.ramp>0){const st=v.ramp/60*dt;v.TiT+=clamp(v.TiSet-v.TiT,-st,st)}else v.TiT=v.TiSet;
  const e=v.TiT-v.Ti;if(Math.abs(e)<8)v.I=clamp((v.I||0)+e*dt*0.1,-60,60);const dT=dt>0?(v.Ti-(v.TiP??v.Ti))/dt:0;v.TiP=v.Ti;TjT=clamp(v.TiT+2.2*e+(v.I||0)-10*dT,-10,140);if(v.gl)TjT=clamp(TjT,v.Ti-50,v.Ti+50)}else v.I=0;
 v.OP=clamp((TjT+10)/1.5,0,100);
 if((FAULT.coolR1&&v.id==='R1')||(FAULT.coolR3&&v.id==='R3')){TjT=Math.max(TjT,v.Ti-2);if(v.TiSet!=null&&v.Ti>v.TiSet+5)once('cool'+v.id+Math.floor(SIM.t/120),'alarm',`${v.id}: Ti oltre il setpoint di 5 K, la camicia non raffredda`)}
 if(FAULT.seal&&v.id==='R1'){v.sealL=Math.max(0,v.sealL-0.35*dt);if(v.sealL<40)once('seal','alarm','R1: livello del thermosiphon basso: possibile perdita della tenuta meccanica')}
 v.Tj+=(TjT-v.Tj)*Math.min(1,dt/4);
 const Cp=M*3.9+600,ag=v.agit?0.35+0.65*Math.min(v.rpm,150)/150:0.15,UA=M<2?0:(v.hydro?120:80*Math.pow(v.cap/1000,0.67))*ag*Math.min(1,0.3+M/(v.cap*0.5));
 const T0=v.Ti;const Q=hydro(v,dt)+acet(v,dt);oxid(v,dt);if(v.Ti>=80&&(v.m.APAP||0)>1&&(v.m.H2O||0)>50){const dg=(v.m.APAP)*1e-5*Math.exp(0.07*(v.Ti-90))*dt;v.m.APAP-=dg;add(v.m,'pAP',dg*MW.pAP/MW.APAP);add(v.m,'AcOH',dg*MW.AcOH/MW.APAP)}
 v.Ti+=(UA*(v.Tj-v.Ti)*dt+Q)/Cp;if(M<2)v.Ti+=(v.Tj-v.Ti)*Math.min(1,dt/3);
 v.dTh=v.dTh*0.9+((v.Ti-T0)/dt*60)*0.1;
 // cristallizzazione
 const sat=lerpT(S_APAP,v.Ti)*solvOf(v.m)/1000,A=v.m.APAP||0;
 if(A<=sat*0.995){if(v.nuc&&A>0.5&&v.id!=='R1')log('info',`${v.id}: i cristalli si sono sciolti`);v.nuc=false}
 else if(!v.nuc&&A>1&&A>lerpT(S_APAP,v.Ti+7)*solvOf(v.m)/1000){v.nuc=true;if(v.id==='R3'&&!v.seeded){v.fines=true;log('dev','R3: nucleazione spontanea senza seme: si formano cristalli fini (filtrazione lenta)')}}
 if(v.id==='R3'&&v.nuc&&v.dTh<-25){v.coolT+=dt;if(v.coolT>30&&!v.fines){v.fines=true;log('dev',`R3: raffreddamento troppo rapido (${Math.round(-v.dTh)} K/h): cristalli fini`)}}else v.coolT=0;
 // allarmi
 if(v.hydro&&v.h2On&&v.Ti>LIM.hy1Trip){v.h2On=false;v.Pset=v.P;tripSet('h2','Interblocco: HY1 Ti oltre 95 °C, valvola dell’idrogeno chiusa. Reset dal faceplate dopo aver eliminato la causa')}
 if(v.id==='R1'&&E.D1.dosing&&v.Ti>LIM.r1Trip){E.D1.dosing=false;tripSet('dose','Interblocco: R1 Ti oltre 70 °C, dosaggio dell’anidride fermato. Reset dal faceplate dopo aver eliminato la causa')}
 if(v.id==='R1'&&(v.m.Ac2O||0)>10)once('acc','alarm','R1: accumulo di anidride acetica (> 10 kg non reagiti): la reazione è troppo lenta, temperatura troppo bassa?');
 if(v.gl&&Math.abs(v.Tj-v.Ti)>49.5&&M>50)once('dt'+v.id,'warn',`${v.id}: ΔT camicia–massa al limite del glass-lined (50 K)`);
 if(v.id==='R2'&&(v.m.carb||0)>0&&v.Ti>=85&&(v.m.col||0)>0)v.m.col*=Math.exp(-0.06*dt);
}
function filtTick(f,dt){f.T+=((f.heat?95:20)-f.T)*Math.min(1,dt/8);f.dp=0.05+(f.m.cat||0)*0.04+(f.m.carb||0)*0.12+((f.m.APAP||0)+(f.m.pAP||0))*0.08;
 if(f.dp>1.5)once('dp'+f.id,'alarm',`${f.id}: Δp ${f.dp.toFixed(1)} bar, filtro intasato`)}
function filterPass(f,p,Tin){const Teff=f.T>=Tin-8?Tin-1:(Tin+f.T)/2;const lk=typeof fieldLeakF==='function'?fieldLeakF(f.id):0;for(const k of['cat','carb']){if(p[k]){add(f.m,k,p[k]*(1-lk));p[k]*=lk}}
 const s=solvOf(p);for(const [k,tab] of[['APAP',S_APAP],['pAP',S_PAP]]){const mx=lerpT(tab,Teff)*s/1000;if((p[k]||0)>mx){const r=p[k]-mx;add(f.m,k,r);p[k]=mx;if(r>0.05)once('cr'+f.id,'dev',`${f.id}: il prodotto cristallizza nel filtro (troppo freddo): perdita di resa`)}}}
function centTick(z,dt){if(z.busy)busyTick(z,dt);z.rpm+=(z.rpmSet-z.rpm)*Math.min(1,dt/1.5);
 if(FAULT.o2z1&&!z.busy){z.O2+=(9-z.O2)*Math.min(1,dt/8);if(z.O2>5&&z.rpmSet>0){z.rpmSet=0;if(E.R1.valve)E.R1.valve=false;log('alarm','Z1: ossigeno oltre 5 %, centrifuga in arresto: ripetere l’inertizzazione')}}
 const fed=E.R1.valve;const so=sumO(solidsOf(z.m,z.T));const liq=tot(z.m)-so;
 z.vib=0.8+(fed?(z.rpm>520?7.6:2.3):0)+(so>5&&z.rpm>900?0.6:0)+Math.random()*0.25;
 if(z.vib>7&&z.rpm>50){z.rpmSet=0;E.R1.valve=false;log('alarm','Z1: vibrazioni troppo alte, centrifuga in arresto: carico a velocità troppo alta')}
 if(z.rpm>=300&&liq>0){const resid=so*(z.rpm>=1100?0.11:z.rpm>=900?0.16:0.4)*(z.fines?1.8:1);const ex=liq-resid;if(ex>0){const dm=Math.min(ex,(z.rpm/1000)*30*dt);mixIn(E.ML1,takeLiquor(z.m,z.T,dm),z.T);z.drain=dm/dt;if(FAULT.cloth){const sa=solidsOf(z.m,z.T).APAP,l=Math.min(sa,0.03*sa*dt);if(l>0){z.m.APAP-=l;add(E.ML1.m,'APAP',l);once('cloth','alarm','Z1: solido nel filtrato, vetro spia torbido: tela danneggiata?')}}}else z.drain=0}else z.drain=0}
function nutTick(n,dt){if(n.busy)busyTick(n,dt);else n.P+=(n.Pset-n.P)*Math.min(1,dt/1.5);const so=sumO(solidsOf(n.m,n.T)),liq=tot(n.m)-so;
 if(n.fv&&n.P>=0.8&&liq>0){const target=so*(n.blow?(n.fines?0.24:0.13):(n.fines?0.45:0.33));const rate=(n.blow?0.8:7*n.P)*(n.fines?0.35:1);if(liq>target){const dm=Math.min(liq-target,rate*dt);mixIn(E.ML1,takeLiquor(n.m,n.T,dm),n.T);n.drain=dm/dt}else n.drain=0}else n.drain=0;
 if(n.pos==='basso'&&!n.rot&&so>5){n.pos='liscia';log('alarm','N1: agitatore abbassato nel cake senza rotazione: sovraccarico, risalito')}
 if(n.pos==='liscia'&&n.rot&&so>5&&liq<so*0.5){n.smoothT+=dt;if(n.smoothT>=5&&!F.smooth){F.smooth=true;log('info','N1: cake lisciato, nessuna crepa')}}
 if(n.blow&&n.P>=0.8)n.blowT+=dt;
 if(n.door){const t=E.T1;let blk=null;if(n.pos!=='basso'||!n.rot)blk='per scaricare l’agitatore deve essere in basso e in rotazione';else if(t.O2>5)blk='T1 non inertizzato';else if(t.P<900)blk='T1 sotto vuoto';
  if(blk){n.door=false;ilk('N1: '+blk)}else{const M=tot(n.m);if(M<0.05){n.door=false;log('info','N1: scarico completato')}else{const dm=Math.min(M,8*dt);mixIn(t,take(n.m,dm/M),n.T);t.fines=t.fines||n.fines}}}}
const psat=T=>6.11*Math.exp(17.27*T/(T+237.3));
function dryTick(t,dt){if(t.busy)busyTick(t,dt);let Pt=t.P;if(t.n2)Pt=1013;else if(t.vac&&t.vacReady){Pt=t.Pset;if(FAULT.brine){Pt=Math.max(Pt,180);if(t.P>150)once('brine'+Math.floor(SIM.t/240),'alarm','T1: condensatore caldo, il vuoto non scende: vapori verso la pompa')}}t.P+=(Pt-t.P)*Math.min(1,dt/6);
 t.Tj+=(t.TjSet-t.Tj)*Math.min(1,dt/5);const liq=(t.m.H2O||0)+(t.m.AcOH||0),M=tot(t.m);let ev=0;
 const bound=0.0015*(M-liq),free=liq-bound;if(free>1e-4&&t.P<psat(t.Tp)&&M>0){ev=Math.min(free,0.06*(1-t.P/psat(t.Tp))*(t.screw?1.6:1)*(t.fines?0.6:1)*Math.min(1,free/3+0.08)*dt);const fa=(t.m.AcOH||0)/liq;add(t.m,'AcOH',-ev*fa);add(t.m,'H2O',-ev*(1-fa));t.cond+=ev}
 t.rate=t.rate*0.8+(ev/dt*60)*0.2;const Cp=M*1.5+300,UA=M>0?25*(t.screw?1:0.5):5;t.Tp+=(UA*(t.Tj-t.Tp)*dt-ev*2300)/Cp;
 if(t.Tp>70&&(t.m.APAP||0)>1)add(t.m,'col',0.004*(t.Tp-70)*dt);
 if(t.Tp>55&&M>5)once('tp','alarm','T1: temperatura del prodotto oltre 55 °C');
 if(t.valve){const blk=routeBlock('T1');if(blk){t.valve=false;ilk(blk)}}}

/* ---------- trasferimenti ---------- */
function routeBlock(id){const s=E[id];
 if(id==='HY1'){if(s.h2On)return 'chiudere prima l’idrogeno';if(s.H2>1)return 'H₂ nello spazio di testa oltre 1 %: bonificare con azoto';if(!E.F0.heat||E.F0.T<85)return 'F0 non preriscaldato (≥ 85 °C)';if(E.R1.O2>5)return 'R1 non inertizzato'}
 if(id==='R1'){const z=E.Z1;if(z.O2>5)return 'Z1 non inertizzata';if(z.rpm<300||z.rpm>500)return 'Z1 non è alla velocità di carico (300–500 rpm)'}
 if(id==='R2'){if(!E.F1.heat||E.F1.T<90)return 'F1 non preriscaldato (≥ 90 °C)';if(E.R3.O2>5)return 'R3 non inertizzato'}
 if(id==='R3'){const n=E.N1;if(n.O2>5)return 'N1 non inertizzata';if(n.pos!=='alto')return 'agitatore di N1 non in posizione alta';if(n.door)return 'porta di scarico di N1 aperta'}
 if(id==='T1'){if(s.P<1000)return 'T1 ancora sotto vuoto';if(s.Tp>35)return 'prodotto troppo caldo (≤ 35 °C)'}
 return null}
function transfers(dt){for(const id in ROUTE){const s=E[id];if(!s.valve){s.flow=0;continue}const r=ROUTE[id],M=tot(s.m);
 if(M<0.05){s.valve=false;s.flow=0;log('info',`${id}: recipiente vuoto, valvola di fondo chiusa`);continue}
 const blk=routeBlock(id);if(blk){s.valve=false;s.flow=0;ilk(blk);continue}
 let rate=r.push?(s.P>=0.4?12*s.P:0):(id==='T1'?6:18);if(r.push&&s.P<0.4){s.flow=0;once('push'+id+Math.floor(SIM.t/30),'warn',`${id}: pressione di azoto insufficiente per spingere il trasferimento (≥ 0,5 barg)`);continue}
 if(r.via)rate*=clamp(1.6-E[r.via].dp,0.1,1);if(typeof fieldRouteFlow==='function')rate*=fieldRouteFlow(id);
 const dm=Math.min(M,rate*dt),part=take(s.m,dm/M),Tin=s[tKey(s)];if(r.via)filterPass(E[r.via],part,Tin);if(typeof fieldTransfer==='function')fieldTransfer(id,part);
 if(id==='HY1'&&Tin<85)once('hyT','dev','Filtrazione del catalizzatore sotto 85 °C: il p-amminofenolo cristallizza');
 if(id==='R2'&&Tin<92)once('r2T','dev','Filtrazione a caldo con R2 sotto 92 °C');
 mixIn(E[r.to],part,Tin);s.flow=dm/dt;}}
function feedTick(dt){for(let i=feeds.length-1;i>=0;i--){if(feeds[i].held)continue;const f=feeds[i],v=E[f.to],dm=Math.min(f.left,f.rate*dt),fr=dm/f.total,p={};for(const k in f.comp)p[k]=f.comp[k]*fr;mixIn(v,p,f.T);f.left-=dm;
 if(f.left<=1e-6){feeds.splice(i,1);if(f.c){CHD[f.c.id]=f.total;log('info',`${v.id}: carico completato, ${f.c.label}`);if(f.c.seed)seedEffect(v)}if(f.wash)log('info',`${v.id}: lavaggio di ${f.total} kg aggiunto`)}}}
function seedEffect(v){const sat=lerpT(S_APAP,v.Ti)*solvOf(v.m)/1000;if((v.m.APAP||0)<sat*0.98){CHD.seed=false;log('dev',`R3: il seme si è sciolto (soluzione a ${v.Ti.toFixed(0)} °C, sotto saturazione): ripetere la semina a 80 °C`)}else{v.nuc=true;v.seeded=true;log('info','R3: semina riuscita, la soluzione diventa opalescente')}}
function doseTick(dt){const d=E.D1,r=E.R1;if(!d.dosing||d.held){d.flow=0;return}
 if(!r.agit||r.rpm<100){d.dosing=false;tripSet('agit','Interblocco: dosaggio fermato, agitatore di R1 spento o sotto 100 rpm. Reset dal faceplate dopo aver eliminato la causa');return}
 const a=d.m.Ac2O||0;if(a<0.01){d.dosing=false;log('info','D1 vuoto: dosaggio completato');return}const dm=Math.min(a,d.rate*dt);d.m.Ac2O-=dm;mixIn(r,{Ac2O:dm},20);d.flow=dm/dt}

/* ---------- avanzamento ---------- */
function step(dt){SIM.t+=dt;feedTick(dt);doseTick(dt);transfers(dt);if(typeof alarmTick==='function')alarmTick(dt);if(typeof fieldTick==='function')fieldTick(dt,0);if(typeof eventTick==='function')eventTick(dt);
 for(const id in E){const v=E[id];if(v.type==='reac')reacTick(v,dt);else if(v.type==='filt')filtTick(v,dt);else if(v.type==='cent')centTick(v,dt);else if(v.type==='nut')nutTick(v,dt);else if(v.type==='dry')dryTick(v,dt)}
 stepsTick(dt)}
function advance(min){let r=min;while(r>1e-9){const d=Math.min(0.2,r);step(d);r-=d}}

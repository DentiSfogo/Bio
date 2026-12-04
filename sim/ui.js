/* ================= INTERFACCIA ================= */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fx=(v,d=1)=>v==null||isNaN(v)?'–':Number(v).toFixed(d).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,'’');
const hhmm=m=>{const h=Math.floor(m/60),mm=Math.floor(m%60);return `${h}:${String(mm).padStart(2,'0')}`};
let selEq='WB1',follow=true,tab='hmi',lastStep=-1,logDirty=true,MODE='guided';const IV={},HINT={};
const TR={HY1:[],R1:[],R2:[],R3:[],T1:[]};let trLast=-1;

/* ---- toast ---- */
onLog=(type,msg)=>{logDirty=true;if(type==='info'||type==='ok')return;const tt=$('#toast');const d=document.createElement('div');d.className='tst '+type;d.textContent=trMsg(msg);tt.prepend(d);setTimeout(()=>d.remove(),5000);while(tt.children.length>3)tt.lastChild.remove()};

/* ---- molecole 2D ---- */
function mol(kind,hl){const cx=70,cy=60,r=24,P=[];for(let k=0;k<6;k++){const a=(-90+60*k)*Math.PI/180;P.push([cx+r*Math.cos(a),cy+r*Math.sin(a)])}
 let s='';for(let k=0;k<6;k++){const a=P[k],b=P[(k+1)%6];s+=`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`;if(k%2===0){const jx=(a[0]-cx)*0.72+cx,jy=(a[1]-cy)*0.72+cy,kx=(b[0]-cx)*0.72+cx,ky=(b[1]-cy)*0.72+cy;s+=`<line x1="${jx}" y1="${jy}" x2="${kx}" y2="${ky}"/>`}}
 const lab={pNP:'NO₂',pAP:'NH₂',APAP:'NH–CO–CH₃'}[kind];const w=kind==='APAP'?92:40;
 return `<svg viewBox="0 0 140 128" class="mol" role="img" aria-label="${esc(t(CN[kind][0]))}"><g stroke="currentColor" stroke-width="2">${s}<line x1="${cx}" y1="${cy-r}" x2="${cx}" y2="${cy-r-12}"/><line x1="${cx}" y1="${cy+r}" x2="${cx}" y2="${cy+r+12}"/></g>
 <text x="${cx}" y="${cy-r-16}" text-anchor="middle" font-size="13" font-weight="600" fill="currentColor">OH</text>${hl?`<rect x="${cx-w/2}" y="${cy+r+13}" width="${w}" height="20" rx="6" fill="#f2c200" opacity=".45"/>`:''}<text x="${cx}" y="${cy+r+28}" text-anchor="middle" font-size="13" font-weight="600" fill="currentColor">${lab}</text></svg>`}

/* ---- valori ---- */
function gv(e,k){const v=E[e];switch(k){case'M':return tot(v.m);case'pnp':return pnpPct();case'D1':return E.D1.m.Ac2O||0;
 case'solid':return sumO(solidsOf(v.m,v[tKey(v)]||20,v.type==='reac'?v.nuc:true));case'liq':return tot(v.m)-sumO(solidsOf(v.m,v[tKey(v)]||20,v.type==='reac'?v.nuc:true));case'ml':return tot(E.ML1.m);default:return v[k]}}
const cssLiq=(m,T,nuc)=>{const M=tot(m)||1,so=solidsOf(m,T,nuc),sf=clamp((so.APAP+so.pAP)/M*5,0,1),y=clamp((m.pNP||0)/M*10,0,1),dk=clamp(((m.cat||0)+(m.carb||0))/M*80,0,1),br=clamp((m.col||0)/M*3000,0,1);
 let c=[184,214,240];const mix=(a,f)=>{c=c.map((x,i)=>x+(a[i]-x)*f)};mix([250,205,40],y);mix([140,82,50],br*.85);mix([246,244,236],sf);mix([35,35,38],dk);return `rgb(${c.map(Math.round).join(',')})`};

/* ---- sinottico ---- */
function mimic(id){const v=E[id],M=tot(v.m),lv=clamp(M/v.cap,0,1),top=56,bot=176,h=(bot-top)*lv,col=cssLiq(v.m,v.Ti,v.nuc);const on=c=>c?'#1f8a4c':'#c4372b';
 const vt=(x,y,o,a,rot=0)=>`<g class="mv" data-a="${a}" transform="translate(${x},${y}) rotate(${rot})"><path d="M-10 -7L10 7L10 -7L-10 7Z" fill="${on(o)}" stroke="#222"/></g>`;
 const ib=(x,y,tag,val)=>`<g><circle cx="${x}" cy="${y}" r="17" fill="#fff" stroke="#222"/><text x="${x}" y="${y-3}" text-anchor="middle" font-size="9" font-weight="700" fill="#222">${tag}</text><text x="${x}" y="${y+9}" text-anchor="middle" font-size="9.5" fill="#222">${val}</text></g>`;
 const rot=v.rpm>5?`<animateTransform attributeName="transform" type="rotate" from="0 180 160" to="360 180 160" dur="${(60/v.rpm*8).toFixed(1)}s" repeatCount="indefinite"/>`:'';
 const jc=v.Tj<v.Ti-2?'#2d6fb4':v.Tj>v.Ti+2?'#d0582a':'#8a949c';
 let s=`<svg viewBox="0 0 360 236" class="mim" role="img" aria-label="${esc(t('Sinottico'))} ${id}">
 <defs><clipPath id="cv${id}"><path d="M136 66 Q136 46 180 42 Q224 46 224 66 L224 166 Q224 190 180 194 Q136 190 136 166Z"/></clipPath></defs>
 <path d="M128 70 L128 166 Q128 198 180 202 Q232 198 232 166 L232 70" fill="none" stroke="${jc}" stroke-width="5" opacity=".75"/>
 <rect x="130" y="${194-h*1.25}" width="100" height="${h*1.25+2}" fill="${col}" clip-path="url(#cv${id})"/>
 <path d="M136 66 Q136 46 180 42 Q224 46 224 66 L224 166 Q224 190 180 194 Q136 190 136 166Z" fill="none" stroke="#222" stroke-width="2"/>
 <rect x="168" y="10" width="24" height="22" rx="3" fill="#56636e" stroke="#222"/><line x1="180" y1="32" x2="180" y2="162" stroke="#222" stroke-width="2"/>
 <g>${rot}<path d="M160 158 L200 164 M200 158 L160 164" stroke="#222" stroke-width="4"/></g>
 <text x="180" y="226" text-anchor="middle" font-size="11" fill="#555">${fx(M,0)} kg · ${fx(lv*100,0)} %</text>
 <line x1="180" y1="194" x2="180" y2="214" stroke="#222" stroke-width="2"/>${vt(180,206,v.valve,'valve:'+id,90)}<text x="194" y="214" font-size="10" fill="#555">→ ${ROUTE[id]?ROUTE[id].to:''}</text>
 <line x1="60" y1="26" x2="150" y2="26" stroke="#8d969c" stroke-width="3"/><line x1="150" y1="26" x2="150" y2="50" stroke="#8d969c" stroke-width="3"/>${vt(96,26,(v.Pset??0)>0.25||!!v.busy,'n2:'+id)}<text x="20" y="30" font-size="10" fill="#555">N₂</text>`;
 if(v.hydro)s+=`<line x1="300" y1="26" x2="210" y2="26" stroke="#b03a2e" stroke-width="3"/><line x1="210" y1="26" x2="210" y2="50" stroke="#b03a2e" stroke-width="3"/>${vt(262,26,v.h2On,'h2')}<text x="314" y="30" font-size="10" fill="#555">H₂</text>`;
 if(id==='R1')s+=`<line x1="300" y1="26" x2="210" y2="26" stroke="#4f8f5f" stroke-width="3"/><line x1="210" y1="26" x2="210" y2="50" stroke="#4f8f5f" stroke-width="3"/>${vt(262,26,E.D1.dosing,'dose')}<text x="306" y="22" font-size="10" fill="#555">D1</text><text x="306" y="34" font-size="10" fill="#555">${fx(E.D1.m.Ac2O||0,1)} kg</text>`;
 s+=ib(84,120,'TI',fx(v.Ti))+ib(276,120,'TJ',fx(v.Tj))+ib(84,74,'PI',fx(v.P,2))+ib(276,74,'O₂',fx(v.O2))+`<text x="230" y="100" font-size="10" fill="#555">${fx(v.rpm,0)} rpm</text></svg>`;return s}

/* ---- trend ---- */
function trend(id){const d=TR[id];if(!d||d.length<2)return `<p class="small">${t('Il trend compare dopo qualche minuto di processo.')}</p>`;const W=360,H=150,pl=34,pr=8,pt=10,pb=20;const now=d[d.length-1][0],t0=Math.max(d[0][0],now-480),pts=d.filter(p=>p[0]>=t0);
 const isD=id==='T1';const s1=pts.map(p=>p[1]),s2=pts.map(p=>p[2]);let lo=Math.min(...s1,...s2),hi=Math.max(...s1,...s2);if(hi-lo<10){hi+=5;lo-=5}
 const X=tt=>pl+(W-pl-pr)*(tt-t0)/Math.max(1,now-t0),Y=v=>pt+(H-pt-pb)*(1-(v-lo)/(hi-lo));const line=(arr,c,w=2)=>`<path d="${arr.map((v,i)=>(i?'L':'M')+X(pts[i][0]).toFixed(1)+' '+Y(v).toFixed(1)).join('')}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
 const p3=pts.map(p=>p[3]),plo=Math.min(...p3),phi=Math.max(...p3);
 return `<svg viewBox="0 0 ${W} ${H}" class="trd" role="img" aria-label="Trend ${id}"><rect x="${pl}" y="${pt}" width="${W-pl-pr}" height="${H-pt-pb}" fill="none" stroke="#ccd"/>${[0,.5,1].map(f=>{const v=lo+(hi-lo)*f;return `<text x="${pl-4}" y="${Y(v)+4}" text-anchor="end" font-size="10" fill="#777">${Math.round(v)}</text><line x1="${pl}" x2="${W-pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e3e6e9"/>`}).join('')}
 ${line(s2,'#d0782a')}${line(s1,'#2d6fb4',2.5)}<text x="${pl}" y="${H-4}" font-size="10" fill="#777">${hhmm(t0)}</text><text x="${W-pr}" y="${H-4}" text-anchor="end" font-size="10" fill="#777">${hhmm(now)}</text>
 <text x="${pl+6}" y="${pt+12}" font-size="10.5" fill="#2d6fb4" font-weight="700">${isD?t('T prodotto'):'Ti'}</text><text x="${pl+66}" y="${pt+12}" font-size="10.5" fill="#d0782a" font-weight="700">Tj</text><text x="${W-pr-4}" y="${pt+12}" text-anchor="end" font-size="10.5" fill="#666">P ${fx(plo,isD?0:2)}–${fx(phi,isD?0:2)} ${isD?'mbar':'barg'}</text></svg>`}
function recTrend(){const k=Math.floor(SIM.t/2);if(k===trLast)return;trLast=k;for(const id in TR){const v=E[id];const row=id==='T1'?[SIM.t,v.Tp,v.Tj,v.P]:[SIM.t,v.Ti,v.Tj,v.P];TR[id].push(row);if(TR[id].length>720)TR[id].shift()}}

/* ---- HMI ---- */
const tile=(e,k,l,u,d=1)=>`<div class="tile fpt" role="button" tabindex="0" data-fp="${e}|${k}|${esc(l)}|${u}|${d}" data-al="${e}|${k}"><small><span class="tag">${tagOf(e,k)}</span>${esc(t(l))}</small><b data-v="${e}|${k}|${d}">–</b><em>${u}</em>${CTRL(e,k)?`<i class="spm" data-sp="${e}|${k}"></i>`:''}</div>`;
const tg=(e,key,a,t1,t0)=>`<button class="tb" data-a="${a}" data-on="${e}|${key}" data-t1="${esc(t(t1))}" data-t0="${esc(t(t0))}">${esc(t(t0))}</button>`;
const inp=(id,ph,def,w=70)=>`<input id="${id}" inputmode="decimal" placeholder="${esc(t(ph))}" value="${IV[id]??def??''}" style="width:${w}px" aria-label="${esc(t(ph))}">`;
const btn=(a,l,ins='')=>`<button class="b" data-a="${a}" data-in="${ins}">${esc(t(l))}</button>`;
const row=(l,c)=>`<div class="ctl"><span>${esc(t(l))}</span><div>${c}</div></div>`;
function hmiHTML(id){const v=E[id];let h=`<div class="hh"><h3>${esc(t(v.name))}</h3><span class="busy" data-busy="${id}"></span></div><div class="cdesc"><span>${t('Dentro ora')}:</span> <b data-cd="${id}"></b> <button class="lnk" data-look="${id}">${t('Guarda dentro')}</button></div>`;
 if(v.type==='wb'){h+=`<p class="small">${t('Pesata in cabina con aspirazione. Scegli il lotto, scrivi la quantità e premi Pesa: la bilancia registra il valore reale.')}</p>`+row('Aspirazione',tg(id,'hood','hood','Accesa','Spenta'));
  h+='<div class="wtab">'+MATS.map(m=>`<div class="wrow"><div><b>${esc(t(m.n))}</b><small>${t('Target')} ${fx(m.t,2)} ± ${fx(m.tol,2)} kg</small></div><select id="lot-${m.k}" class="lotsel" aria-label="${t('Lotto')}"><option value="">${t('Lotto…')}</option>${m.lots.map(l=>{const c=l.split(' ·')[0],li=LOTINFO[c]||{st:'R'};return `<option value="${esc(l)}" ${IV['lot-'+m.k]===l?'selected':''}>${c} · ${t(LOTST[li.st])}</option>`}).join('')}</select>${inp('kg-'+m.k,'kg','',64)}${btn('weigh:'+m.k,'Pesa',`kg-${m.k},lot-${m.k}`)}<span class="wv" data-w="${m.k}"></span><small class="lst" data-lst="${m.k}">${lotLine(IV['lot-'+m.k])}</small></div>`).join('')+'</div>';return h}
 if(v.type==='reac'){h+='<div class="tiles">'+tile(id,'Ti','T interna','°C')+tile(id,'Tj','T camicia','°C')+tile(id,'P','Pressione','barg',2)+tile(id,'O2','Ossigeno','%')+(v.hydro?tile(id,'H2','H₂ testa','%')+tile(id,'h2Nm3','H₂ consumato','Nm³')+tile(id,'h2Rate','Portata H₂','Nm³/h'):'')+tile(id,'rpm','Agitatore','rpm',0)+tile(id,'M','Contenuto','kg')+tile(id,'sealL','Thermosiphon','%',0)+(id==='R1'?tile('R1','D1','Ac₂O in D1','kg',2):'')+'</div>';
  h+=`<div class="sub">${t('Sinottico')} <span class="small">${t('clicca le valvole per aprirle o chiuderle')}</span></div><div class="mimw" data-mim="${id}"></div>`;
  h+=row('Agitatore',tg(id,'agit',`agit:${id}`,'In funzione','Fermo')+inp(`rpm-${id}`,'rpm',v.rpmSet,56)+btn(`rpm:${id}`,'Imposta',`rpm-${id}`));
  h+=row('Temperatura',inp(`ti-${id}`,'Ti °C',v.TiSet??'',56)+inp(`rp-${id}`,'K/h',v.ramp||'',48)+btn(`tset:${id}`,'Applica',`ti-${id},rp-${id}`)+btn(`toff:${id}`,'Spegni'));
  h+=row('Atmosfera',btn(`inert:${id}`,'Inertizza')+inp(`p-${id}`,'barg','',48)+btn(`pset:${id}`,'Azoto',`p-${id}`)+btn(`vent:${id}`,'Sfiata'));
  if(v.hydro)h+=row('Idrogeno',btn('leak','Prova di tenuta')+inp('h2p','barg',5,44)+`<button class="tb" data-a="h2" data-in="h2p" data-on="HY1|h2On" data-t1="${t('Chiudi H₂')}" data-t0="${t('Apri H₂')}">${t('Apri H₂')}</button>`+btn('purge','Bonifica H₂'));
  if(id==='R1')h+=row('Dosaggio D1',inp('dr','kg/min',IV.dr??'',60)+`<button class="tb" data-a="dose" data-in="dr" data-on="D1|dosing" data-t1="${t('Ferma dosaggio')}" data-t0="${t('Avvia dosaggio')}">${t('Avvia dosaggio')}</button>`);
  const chs=CH.filter(c=>c.to===id);if(chs.length)h+=`<div class="sub">${t('Carichi')}</div>`+chs.map(c=>`<div class="crow"><span>${esc(t(c.label))}</span>${c.water&&!c.fixed?inp('ch-'+c.id,'kg',c.def,64):''}<button class="b" data-a="charge:${c.id}" data-in="${c.water&&!c.fixed?'ch-'+c.id:''}" data-ch="${c.id}">${t('Carica')}</button></div>`).join('');
  if(ROUTE[id])h+=row('Valvola di fondo',`<span class="route">${esc(t(ROUTE[id].lbl))}</span><button class="tb" data-a="valve:${id}" data-on="${id}|valve" data-t1="${t('Chiudi')}" data-t0="${t('Apri')}">${t('Apri')}</button>`);
  h+=`<div class="sub">${t('Trend')}</div><div class="trw" data-trd="${id}"></div>`;return h}
 if(v.type==='filt')return h+'<div class="tiles">'+tile(id,'T','Temperatura','°C')+tile(id,'dp','Δp','bar',2)+'</div>'+row('Preriscaldamento',tg(id,'heat',`fheat:${id}`,'Acceso','Spento'))+`<p class="small">${t('Il filtro deve essere caldo prima del trasferimento, altrimenti il prodotto cristallizza nel filtro. Minimo:')} ${v.need} °C.</p>`;
 if(v.type==='cent')return h+'<div class="tiles">'+tile(id,'rpm','Velocità','rpm',0)+tile(id,'O2','Ossigeno','%')+tile(id,'vib','Vibrazioni','mm/s')+tile(id,'solid','Solido','kg')+tile(id,'liq','Liquido','kg')+tile(id,'ml','Acque madri ML1','kg',0)+'</div>'+row('Atmosfera',btn('inert:Z1','Inertizza'))+row('Velocità',inp('zr','rpm',IV.zr??'',64)+btn('zrpm','Imposta','zr'))+row('Lavaggio',inp('zw','kg',40,56)+btn('zwash','Lava','zw'))+row('Scarico',btn('peel','Raschiatore'))+`<p class="small">${t('Carico 300–500 rpm · centrifugazione 1’000 rpm · asciugatura 1’200 rpm · scarico ≤ 80 rpm.')}</p>`;
 if(v.type==='nut')return h+'<div class="tiles">'+tile(id,'P','Pressione','barg',2)+tile(id,'O2','Ossigeno','%')+tile(id,'solid','Cake','kg')+tile(id,'liq','Liquido','kg')+tile(id,'ml','Acque madri ML1','kg',0)+'</div>'+row('Atmosfera',btn('inert:N1','Inertizza')+inp('np','barg','',48)+btn('npset','Azoto','np'))+row('Filtrato',tg(id,'fv','fv','Aperto verso ML1','Chiuso'))+
  row('Agitatore',tg(id,'rot','rot','In rotazione','Fermo')+['alto','liscia','basso'].map(p=>`<button class="b ${v.pos===p?'sel':''}" data-a="pos:${p}">${t(p)}</button>`).join(''))+row('Lavaggio',inp('nw','kg',60,56)+btn('nwash','Lava','nw'))+row('Soffiaggio',tg(id,'blow','blow','Attivo','Spento'))+row('Porta di scarico',tg(id,'door','door','Aperta verso T1','Chiusa'));
 if(v.type==='dry')return h+'<div class="tiles">'+tile(id,'P','Pressione','mbar',0)+tile(id,'Tj','T camicia','°C')+tile(id,'Tp','T prodotto','°C')+tile(id,'cond','Condensato','kg')+tile(id,'rate','Evaporazione','kg/h')+tile(id,'M','Contenuto','kg')+tile(id,'O2','Ossigeno','%')+'</div>'+row('Atmosfera',btn('inert:T1','Inertizza')+btn('brk','Rompi vuoto con N₂'))+row('Pompa e condensatore',tg(id,'vacReady','vready','Pronti','Fermi'))+row('Vuoto',inp('tv','mbar',IV.tv??'',60)+`<button class="tb" data-a="vac" data-in="tv" data-on="T1|vac" data-t1="${t('Ferma vuoto')}" data-t0="${t('Avvia vuoto')}">${t('Avvia vuoto')}</button>`)+row('Camicia',inp('tjv','°C',IV.tjv??'',52)+btn('tj','Imposta','tjv'))+row('Vite',tg(id,'screw','screw','In funzione','Ferma'))+row('Scarico a S1',`<button class="tb" data-a="valve:T1" data-on="T1|valve" data-t1="${t('Chiudi')}" data-t0="${t('Apri')}">${t('Apri')}</button>`)+`<div class="sub">${t('Trend')}</div><div class="trw" data-trd="T1"></div>`;
 if(v.type==='pack')return h+'<div class="tiles">'+tile(id,'M','Prodotto','kg')+'</div>'+row('Fusti',btn('drums','Pesa ed etichetta'))+row('Controllo qualità',btn('qc','Preleva campione QC'))+'<div id="qcbox"></div>';
 if(v.type==='dose')return h+'<div class="tiles">'+tile('R1','D1','Anidride acetica','kg',2)+`</div><p class="small">${t('Il dosaggio si comanda dall’HMI di R1.')}</p>`;
 if(v.type==='tank')return h+'<div class="tiles">'+tile(id,'M','Contenuto','kg',0)+`</div><p class="small">${t('Raccoglie filtrati e lavaggi di Z1 e N1.')}</p>`;return h}
function renderHMI(){const id=selEq;let h=hmiHTML(id);if(['reac','filt','cent','nut','dry','dose'].includes(E[id].type)){const c=[h.indexOf('<div class="sub">'),h.indexOf('<div class="ctl">'),h.indexOf('<p class="small">',h.indexOf('<div class="tiles"'))].filter(x=>x>0);const j=c.length?Math.min(...c):h.length;h=h.slice(0,j)+`<div class="phw" data-ph="${id==='D1'?'R1':id}"></div>`+h.slice(j)}
 $('#hmi').innerHTML=`<div class="eqpick">${Object.values(E).map(v=>`<button data-sel="${v.id}" class="${v.id===id?'on':''}">${v.id}</button>`).join('')}</div>`+h;$$('#hmi [data-ph]').forEach(el=>el.dataset.sig='');updateUI(true,true)}
document.addEventListener('input',e=>{if(e.target.id)IV[e.target.id]=e.target.value});
document.addEventListener('change',e=>{if(e.target.tagName==='SELECT'&&e.target.id)IV[e.target.id]=e.target.value});
document.addEventListener('click',e=>{const s=e.target.closest('[data-sel]');if(s){selEq=s.dataset.sel;if(tab!=='chem'){tab='hmi';showTab()}renderHMI();renderChem();return}
 const b=e.target.closest('[data-a]');if(!b)return;const [name,...args]=b.dataset.a.split(':');if(FLD.on){if(!canOperate(selEq)){toast(t('Da qui puoi solo leggere: comanda dal pannello locale o dalla sala controllo'));return}const on=name==='h2'?!E.HY1.h2On:name==='dose'?!E.D1.dosing:true;const fg=on?fldGate(name,args):null;if(fg){log('ilk',t('Permissivo non soddisfatto: ')+fg);return}if(typeof gmAct==='function'&&gmAct(name,args)===false)return}else if(!b.dataset.pok){const pm=promptFor(name,args);if(pm){opPrompt(pm,()=>{b.dataset.pok=1;b.dispatchEvent(new MouseEvent('click',{bubbles:true}));delete b.dataset.pok});return}}const ins=(b.dataset.in||'').split(',').filter(Boolean).map(i=>($('#'+i)||{}).value);
 const conv=args.map(a=>a==='1'?true:a==='0'?false:a);
 if(name==='h2')ACT.h2(!E.HY1.h2On,ins[0]??($('#h2p')||{}).value??5);else if(name==='dose')ACT.dose(!E.D1.dosing,ins[0]??($('#dr')||{}).value);else if(name==='vac')ACT.vac(!E.T1.vac,ins[0]);
 else if(name==='n2'){const v=E[args[0]];if((v.Pset??0)>0.25)ACT.vent(args[0]);else ACT.pset(args[0],1)}
 else if(name==='valve')ACT.valve(args[0],!E[args[0]].valve);else if(b.dataset.on){const [ee,k]=b.dataset.on.split('|');ACT[name](...conv,!E[ee][k])}else ACT[name](...conv,...ins);
 renderHMI();saveSoon()});

/* ---- batch record ---- */
/* spunta messa da sola perché il controllo è stato fatto sul posto: lo si vede, non solo nei dati */
function brCkTag(s,i){return s.ck[i]===true&&s.auto&&s.auto[i]?` <small class="vp" data-vp="${i}" style="color:var(--ok,#2e7d32);font-size:11px;margin-left:6px;white-space:nowrap">${esc(acL('verificato sul posto','vor Ort geprüft'))}</small>`:''}
function brSyncChecks(s){if(!s||!s.chk)return;s.chk.forEach((c,i)=>{const cb=document.getElementById('ck'+i);if(!cb||s.ck[i]==='NA'||cb.disabled)return;const on=s.ck[i]===true;if(cb.checked!==on)cb.checked=on;
  const lb=cb.nextElementSibling,tag=lb&&lb.querySelector('.vp');if(on&&s.auto&&s.auto[i]){if(lb&&!tag)lb.insertAdjacentHTML('beforeend',brCkTag(s,i))}else if(tag)tag.remove()})}
/* V3.1 tablet: the batch record is drawn as the paper form it stands for — header (product, batch, MBR version, page x/y),
   operations index, one step block (specification, checks, values, Visum fields like signature/stamp boxes), following rows.
   Ids, handlers and gating are unchanged; Visum state and check times are filled live by the Tablet OS (coach.js tosSync). */
function brPaper(){if($('#br-paper'))return;const tp=$('#tt-br');if(!tp)return;const pp=document.createElement('article');pp.id='br-paper';pp.className='br-paper';
 const hd=document.createElement('header');hd.id='br-hd';const ft=document.createElement('footer');ft.id='br-ft';pp.append(hd,$('#phases'),$('#step'),$('#next'),ft);tp.appendChild(pp)}
function renderBR(){const s=ST[SIM.stepI];const ph=s?PH.find(p=>p.id===s.ph):null;brPaper();
 const pg=s?Math.min(14,PH.indexOf(ph)+2):14,PG=`${acL('Pagina','Seite')} <b>${pg}</b> / 14`;
 if($('#br-hd'))$('#br-hd').innerHTML=`<div class="bh-top"><span>${acL('Batch record di produzione','Herstellprotokoll')}</span><span class="bh-pg">${PG}</span></div><div class="bh-prod">${acL('Paracetamolo','Paracetamol')} <small>(APAP) · C₈H₉NO₂</small></div><div class="bh-g"><div><small>${acL('Lotto','Charge')}</small><b>SIM-0001</b></div><div><small>${acL('Ordine','Auftrag')}</small><b>PO-4471</b></div><div><small>${acL('Istruzioni (MBR)','Vorschrift (MBR)')}</small><b>MBR-SIM-APAP-001</b></div><div><small>${acL('Versione','Version')}</small><b>1.0</b></div></div>`;
 if($('#br-ft'))$('#br-ft').innerHTML=`<span>MBR-SIM-APAP-001 · V 1.0</span><span>${acL('Documento didattico simulato','Simuliertes Lerndokument')}</span><span>${PG}</span>`;
 $('#phases').innerHTML=PH.map(p=>{const st=ST.filter(x=>x.ph===p.id),d=st.every(x=>x.done),c=s&&p.id===s.ph;return `<li class="${d?'done':c?'cur':''}"><i></i><span>${p.id} · ${esc(t(p.n))}</span><em>${st.filter(x=>x.done).length}/${st.length}</em></li>`}).join('');
 if(!s){$('#step').innerHTML=`<div class="bs-end"><h2>${t('Lotto completato')}</h2><p>${t('Il batch record è chiuso e consegnato a QA.')}</p><button class="b big" id="showRep">${t('Apri il report del lotto')}</button></div>`;$('#showRep').onclick=report;$('#next').innerHTML='';return}
 const spec=String(t(s.par||'')).split(' · ').map(x=>x.trim()).filter(Boolean);
 let h=`<div class="phn">${L2('Operazione','Operation')} ${ph.id} · ${esc(t(ph.n))}</div><h2><span>${s.id}</span>${esc(t(s.op))}</h2>`;
 if(MODE==='guided'||HINT[s.id]){const w=WHY[s.id];h+=`<details class="guide"${FLD.on?'':' open'}><summary>${t('Cosa fare, passo per passo')}</summary><ol id="gdl"></ol>${w?`<div class="why"><b>${t('Perché')}</b> ${esc(L2(w[0],w[1]))}</div>`:''}</details>`}else if(MODE==='auto')h+=`<button class="b" id="showHint">${t('Mostra i passaggi')}</button>`;
 h+=`<section class="bs par"><h4 class="bs-h">${t('Parametro / controllo')}</h4><ul class="bs-spec">${spec.map(x=>`<li${/\d/.test(x)?' class="num"':''}>${esc(x)}</li>`).join('')}</ul></section>`;
 if(MODE!=='exam'&&CMAP[s.id])h+=CMAP[s.id].map(k=>{const c=CONC[k];return `<details class="conc" ${MODE==='guided'&&!FLD.on?'open':''}><summary>${t('Da sapere')}: ${esc(L2(c[0],c[2]))}</summary><p>${esc(L2(c[1],c[3]))}</p></details>`}).join('');
 if(s.req)h+=`<section class="bs bs-req">${s.req.length?`<h4 class="bs-h">${acL('Verifiche del sistema','Prüfpunkte')}</h4>`:''}<ul class="req">`+s.req.map((r,i)=>`<li data-r="${i}"><i></i>${esc(t(r[0]))}</li>`).join('')+'</ul></section>';
 if(s.chk)h+=`<section class="bs bs-chk"><h4 class="bs-h">${acL('Controlli','Kontrollen')}</h4><ul class="chk">`+s.chk.map((c,i)=>s.ck[i]==='NA'?`<li class="nai"><input type="checkbox" id="ck${i}" checked disabled><label for="ck${i}"><s>${esc(t(c))}</s> <b>N/A</b> · ${esc(s.na[i].txt)}</label><button class="na" data-na="${i}">${t('Annulla N/A')}</button></li>`:`<li><input type="checkbox" id="ck${i}" ${s.ck[i]?'checked':''}><label for="ck${i}">${esc(t(c))}${brCkTag(s,i)}</label><span class="ck-ts" data-ts="${i}"></span><button class="na" data-na="${i}" title="${t('Non applicabile, con giustificazione')}">N/A</button></li>`).join('')+'</ul></section>';
 if(s.ent)h+=`<section class="bs ent"><h4 class="bs-h"><label for="entv">${esc(t(s.ent[0]))}</label></h4><div class="ent-g"><div class="ent-c"><small>${acL('Valore reale','Istwert')}</small><input id="entv" inputmode="decimal" autocomplete="off" value="${s.entV!=null?fx(s.entV,1):''}"></div><div class="ent-u"><small>${acL('Unità','Einheit')}</small><b>${s.ent[1]}</b></div><button class="b" id="entb">${t('Registra')}</button></div>${s.entV!=null?`<small class="okt">${t('registrato')} ${fx(s.entV,1)} ${s.ent[1]} · ${esc(s.entBy||'')}</small>`:''}</section>`;
 if(s.hold)h+=`<div class="hold"><div><span>${esc(t(s.hold.lbl))}</span><b id="holdT"></b></div><div class="bar"><i id="holdB"></i></div></div>`;
 if(s.ipc)h+=`<div class="ipc"><button class="b" id="smp">${t('Preleva campione')} · ${esc(t(s.ipc.n))}</button><span id="ipcS"></span></div>`;
 if(s.hold||s.ipc||s.req)h+=`<button class="b ffw" id="ffw">${t('Avanza fino a riga completa')}</button>`;
 const es=(role,lbl,mean,btn)=>`<div class="esig" data-sig="${role}"><div class="esig-h"><b>${lbl}</b><small>${mean}</small></div><div class="esig-f"><span class="esig-st" aria-hidden="true"><b></b><i></i></span><span class="esig-who"></span><span class="esig-t"></span></div>${btn}</div>`;
 h+=`<div class="sig">${es('op',acL('Operatore','Operator'),acL('Eseguito','Durchgeführt'),`<button class="b big" id="sgO">${t('Firma operatore')}</button>`)}${s.ver?es('ver',acL('Seconda persona','2. Person'),acL('Verificato','Geprüft'),`<button class="b big" id="sgV">${t('Verifica 2ª persona')}</button>`):`<div class="esig na"><div class="esig-h"><b>${acL('Seconda persona','2. Person')}</b><small>${acL('Verificato','Geprüft')}</small></div><div class="esig-f"><span class="esig-na">${acL('non richiesta per questa riga','für diese Zeile nicht verlangt')}</span></div></div>`}</div>`;
 h+=`<div class="who">${t('Operatore')}: <b>${esc(F.login||'—')}</b>${F.login?` <button class="lnk" id="logout">${t('Esci')}</button>`:''} · ${t('Verificatore')}: <b>${esc(F.sig.ver)}</b> ${FLD.on?'':`<button class="lnk" id="chver">${t('cambia')}</button>`}</div><div class="eqlink">${t('Apparecchio')}: <button data-sel="${s.eq}">${s.eq} · ${esc(t(E[s.eq].name))}</button></div>`;
 $('#step').innerHTML=h;s.ck.forEach((_,i)=>{if(s.ck[i]!=='NA')$('#ck'+i).onchange=e=>{s.ck[i]=e.target.checked;saveSoon()}});
 if($('#showHint'))$('#showHint').onclick=()=>{HINT[s.id]=1;F.stats.hints++;renderBR()};if($('#gdl'))renderGuide(s,true);
 if($('#logout'))$('#logout').onclick=()=>{audit(F.login,'Uscita',s.id);F.login=null;renderBR();saveSoon()};if($('#chver'))$('#chver').onclick=()=>dlg({title:t('Sigla del verificatore'),body:`<div class="fpc"><label for="nv">${t('Sigla')}</label><input id="nv" value="${esc(F.sig.ver)}" maxlength="8" style="width:110px"></div>`,ok:'OK',onOk:()=>{const v=$('#nv').value.trim();if(!v)return t('Inserire la sigla.');F.sig.ver=v;renderBR();saveSoon()}});
 if(s.ipc)$('#smp').onclick=()=>{if(FLD.on){wayTo('smp:'+SMPAT[s.id]);toast(t('Il campione si preleva sul posto: segui la freccia'))}else takeSample();updateUI()};$('#sgO').onclick=()=>esign({mean:'Eseguito',ref:s.id,user:F.sig.op,done:u=>{s.opBy=u;sign('op');updateUI();saveNow()}});if(s.ver)$('#sgV').onclick=()=>{if(FLD.on&&typeof gmVerify==='function'&&!gmVerify(s))return;esign({mean:'Verificato',ref:s.id,user:F.sig.ver,verOf:s.opBy,done:u=>{s.verBy=u;sign('ver');updateUI();saveNow()}})};
 if(s.ent){$('#entb').onclick=()=>{const v=num($('#entv').value);if(v==null){toast(t('Inserire un numero'));return}s.entV=v;s.entBy=F.sig.op;s.entT=SIM.t;audit(F.sig.op,'Valore registrato',s.id,`${t(s.ent[0])}: ${fx(v,1)} ${s.ent[1]}`);renderBR();saveSoon()}}
 $$('#step [data-na]').forEach(b=>b.onclick=()=>naItem(s,+b.dataset.na));
 if($('#ffw'))$('#ffw').onclick=()=>{SIM.ffw=!SIM.ffw;updateUI()};
 $('#next').innerHTML=(SIM.stepI+1<ST.length?`<li class="nx-h">${acL('Righe seguenti','Folgende Zeilen')}</li>`:'')+ST.slice(SIM.stepI+1,SIM.stepI+5).map(x=>`<li><b>${x.id}</b> ${esc(t(x.op))}</li>`).join('')}

/* ---- chimica ---- */
function stageOf(){const s=ST[SIM.stepI];const p=s?s.ph:'J';return ['A','B'].includes(p)?0:p==='IDR'?1:p==='C'?2:3}
function renderChem(){const v=E[selEq],s=ST[SIM.stepI],ph=PH.find(p=>p.id===(s?s.ph:'J')),st=stageOf();
 const card=(k,i,arrow)=>`<div class="mc ${st===i||(st===3&&i===2)?'on':''}">${mol(k,(st===1&&i<2)||(st===2&&i>0))}<b>${esc(t(CN[k][0]))}</b><small>${CN[k][1]} · ${MW[k]} g/mol</small></div>${arrow?`<div class="arr"><span>${arrow}</span>→</div>`:''}`;
 let h=`<div class="sch">${card('pNP',0,'H₂, Pd/C')}${card('pAP',1,'Ac₂O')}${card('APAP',2)}</div>`;
 h+=`<div class="what"><b>${t('Cosa succede ora')}</b><p>${esc(t(ph.chem))}</p>${ph.eq?`<div class="eqn">${esc(ph.eq)}</div>`:''}</div>`;
 const m=v.m||{},M=tot(m);const T=v[tKey(v)];
 if(M>0.001){const so=solidsOf(m,T??20,v.type==='reac'?v.nuc:true);
  h+=`<h4>${t('Contenuto di')} ${v.id} · ${fx(M)} kg${T!=null?` · ${fx(T)} °C`:''}</h4><table class="ct"><thead><tr><th>${t('Componente')}</th><th class="n">kg</th><th>${t('Stato')}</th></tr></thead><tbody>`+
  Object.keys(CN).filter(k=>k!=='col'&&(m[k]||0)>0.005).sort((a,b)=>m[b]-m[a]).map(k=>{const sol=so[k]||0,tt=m[k];const stt=['cat','carb'].includes(k)?t('solido'):k==='Ac2O'||k==='H2O'||k==='AcOH'?t('liquido'):sol>tt*0.98?t('solido'):sol>0.01?`${fx(sol/tt*100,0)} % ${t('solido')}`:t('disciolto');
   return `<tr><td><b>${esc(t(CN[k][0]))}</b> <small>${CN[k][1]}</small></td><td class="n">${fx(tt,tt<1?3:1)}</td><td>${stt}</td></tr>`}).join('')+'</tbody></table>';
  const A=m.APAP||0,org=A+(m.pAP||0)+(m.pNP||0)+(m.diac||0);const q=[];
  if((m.pNP||0)+(m.pAP||0)>0.01&&v.hydro)q.push(['Conversione idrogenazione',fx(100-pnpPct(),1)+' %']);
  if(org>0.5&&A>0.01)q.push(['Paracetamolo sul totale organico',fx(A/org*100,2)+' %']);
  if(A>0.5)q.push(['p-Amminofenolo',(m.pAP||0)/A*1e6<10000?fx((m.pAP||0)/A*1e6,0)+' ppm':fx((m.pAP||0)/A*100,2)+' %']);
  if(A>0.5&&(m.diac||0)>0.001)q.push(['Impurezza diacetilata',fx(m.diac/A*100,2)+' %']);
  const ci=(m.col||0)/Math.max(M,1)*1e4;q.push(['Colore',ci<0.5?t('incolore / bianco'):ci<2?t('leggermente colorato'):t('scuro (ossidazione)')]);
  if(v.type==='dry'||v.type==='pack')q.push(['LOD (umidità)',fx(quality(m).lod,2)+' %']);
  if(v.type==='reac'&&A>0.5){const sat=lerpT(S_APAP,v.Ti)*solvOf(m)/1000;q.push(['Paracetamolo in soluzione / saturazione',`${fx(Math.min(A,sat),1)} / ${fx(sat,1)} kg`])}
  h+=`<h4>${t('Qualità del contenuto')}</h4><table class="ct">`+q.map(r=>`<tr><td>${esc(t(r[0]))}</td><td class="n">${r[1]}</td></tr>`).join('')+'</table>'}
 else h+=`<p class="small">${esc(t(v.name))}: ${t('vuoto.')}</p>`;
 h+=`<p class="small" style="margin-top:12px"><b>${t('Solubilità del paracetamolo in acqua (misurata fino a 80 °C, poi estrapolata):')}</b> ${S_APAP[0].map((x,i)=>`${x} °C ${S_APAP[1][i]} g/kg`).join(' · ')}</p>`;
 $('#chem').innerHTML=h}

/* ---- registro e allarmi ---- */
function renderLog(){if(!logDirty)return;logDirty=false;const un=ALM.filter(a=>!a.ack);const pa=pActive().sort((a,b)=>(a.st==='UNACK'?0:1)-(b.st==='UNACK'?0:1)||a.pri-b.pri||b.tOn-a.tOn);
 const PS={UNACK:t('attivo, da confermare'),ACK:t('attivo, confermato'),RTNUN:t('rientrato, da confermare')};
 $('#alm').innerHTML=`<div class="almh"><b>${t('Allarmi di processo')} (${pa.length})</b>${HORN.on?`<button class="b" id="hornS">${t('Tacita')}</button>`:''}${pa.some(a=>a.st!=='ACK')?`<button class="b" id="ackP">${t('Conferma allarmi')}</button>`:''}</div><p class="small">${t('Tag, limiti e tempi sono ipotesi didattiche.')}</p>`+(pa.length?pa.map(a=>{const dd=a.k==='P'&&a.e!=='T1'?2:1;return `<div class="pai p${a.pri} ${a.st}"><i class="pri p${a.pri}">${a.pri}</i><div><b><code>${tagOf(a.e,a.k)}</code> ${a.typ}</b> <span>${esc(t(a.d))}</span><small>${hhmm(a.tOn)} · ${t('Limite')} ${fx(almLim(a),dd)} · ${t('Valore')} ${fx(E[a.e][a.k],dd)} · ${PS[a.st]}</small></div>${a.st!=='ACK'?`<button class="b" data-pack="${a.i}">${t('Conferma')}</button>`:'<span></span>'}</div>`}).join(''):`<p class="small">${t('Nessun allarme di processo attivo.')}</p>`)+`<div class="almh" style="margin-top:10px"><b>${t('Messaggi ed eventi')}</b></div>`+(un.length?`<div class="almh"><b>${t('Messaggi da confermare')} (${un.length})</b><button class="b" id="ackAll">${t('Conferma messaggi')}</button></div>`+un.map(a=>`<div class="almi"><time>${hhmm(a.t)}</time><span>${esc(trMsg(a.msg))}</span><button class="b" data-ack="${a.id}">${t('Conferma')}</button></div>`).join(''):`<p class="small">${t('Nessun messaggio da confermare.')}</p>`);
 $$('#hornS').forEach(b=>b.onclick=()=>{if(hornSilence())audit(F.sig.op,'Sirena tacitata','DCS','');logDirty=true;renderLog()});
 $$('[data-pack]').forEach(b=>b.onclick=()=>{ackP(+b.dataset.pack);logDirty=true;renderLog();saveSoon()});if($('#ackP'))$('#ackP').onclick=()=>{AP.forEach(a=>ackP(a.i));logDirty=true;renderLog();saveSoon()};$$('[data-ack]').forEach(b=>b.onclick=()=>ackA(+b.dataset.ack));if($('#ackAll'))$('#ackAll').onclick=()=>ALM.forEach(a=>{if(!a.ack)ackA(a.id)});
 $('#log').innerHTML=LOG.slice(0,150).map(l=>`<li class="${l.type==='trip'?'alarm trip':l.type}"><time>${hhmm(l.t)}</time>${esc(trMsg(l.msg))}</li>`).join('');
 const n=un.length+pUnack();$('#bell').textContent=n?`${t('Allarmi')} · ${n}`:t('Allarmi');$('#bell').classList.toggle('on',n>0)}
function ackA(id){const a=ALM.find(x=>x.id===id);if(!a||a.ack)return;a.ack=SIM.t;F.stats.ack.push(SIM.t-a.t);logDirty=true;renderLog();saveSoon()}
function showTab(){$$('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===tab));$('#hmi').hidden=tab!=='hmi';$('#chem').hidden=tab!=='chem';$('#logw').hidden=tab!=='log';if(tab==='log'){logDirty=true;renderLog()}}
$$('.tabs button').forEach(b=>b.onclick=()=>{tab=b.dataset.t;showTab();if(tab==='chem')renderChem()});
$('#bell').onclick=()=>{tab='log';showTab()};

/* ---- aggiornamento periodico ---- */
let slow=0;
function updateUI(force,fromHMI){
 if(SIM.stepI!==lastStep){lastStep=SIM.stepI;renderBR();const s=ST[SIM.stepI];if(s&&follow){selEq=s.eq;focusEq&&focusEq(s.eq)}if(!fromHMI){renderHMI();return}}
 const s=ST[SIM.stepI];
  if(s)brSyncChecks(s);
 if(s){(s.req||[]).forEach((r,i)=>{const li=document.querySelector(`.req li[data-r="${i}"]`);if(li)li.classList.toggle('ok',!!r[1]())});
  if(s.hold&&$('#holdT')){$('#holdT').textContent=`${Math.floor(s.ht)} / ${s.hold.min} min`;$('#holdB').style.width=(s.ht/s.hold.min*100)+'%'}
  if(s.ipc&&$('#ipcS')){const st=s.ipcS;$('#ipcS').innerHTML=!st?'':!st.res?`${t('in laboratorio')} · ${Math.ceil(st.left)} min`:`<b class="${st.res.ok?'okt':'kot'}">${esc(trMsg(st.res.txt))} · ${st.res.ok?t('conforme'):t('non conforme')}</b>`}
  const rd=stepReady(s)&&(!s.ent||s.entV!=null);if($('#entb'))$('#entb').classList.toggle('pulse',MODE==='guided'&&stepReady(s)&&s.entV==null);if($('#sgO')){$('#sgO').disabled=!rd||s.op1;$('#sgO').textContent=s.op1?t('Firmato operatore'):t('Firma operatore');$('#sgO').classList.toggle('pulse',MODE!=='exam'&&rd&&!s.op1)}
  if($('#sgV')){$('#sgV').disabled=!rd||!s.op1;$('#sgV').classList.toggle('pulse',MODE!=='exam'&&rd&&s.op1)}
  if($('#smp'))$('#smp').classList.toggle('pulse',MODE==='guided'&&reqOK(s)&&(!s.ipcS||(s.ipcS.res&&!s.ipcS.res.ok)));
  if($('#ffw')){$('#ffw').textContent=SIM.ffw?t('Ferma avanzamento'):t('Avanza fino a riga completa');$('#ffw').classList.toggle('on',SIM.ffw);if(SIM.ffw&&!ffwWait(s))SIM.ffw=false;$('#ffw').hidden=rd||!ffwWait(s)}
  $$('#phases li.cur em').forEach(e=>{const st=ST.filter(x=>x.ph===s.ph);e.textContent=`${st.filter(x=>x.done).length}/${st.length}`})}
 const gs=s&&$('#gdl')?guideState(s):null;if(gs)renderGuide(s);const cq=MODE==='guided'&&gs&&gs.cur>=0?gs.L[gs.cur]:null,ca=cq?cq.a:null;
 $$('#hmi [data-a]').forEach(b=>b.classList.toggle('pulse',!!ca&&b.dataset.a===ca));
 $$('.eqpick button').forEach(b=>b.classList.toggle('hint',!!cq&&!!cq.eq&&b.dataset.sel===cq.eq&&b.dataset.sel!==selEq));
 $$('[data-v]').forEach(el=>{const [e,k,d]=el.dataset.v.split('|');el.textContent=fx(gv(e,k),+d)});dcsUI();$$('[data-cd]').forEach(el=>{el.textContent=contDescr(el.dataset.cd)});
 $$('[data-on]').forEach(el=>{const [e,k]=el.dataset.on.split('|');const on=!!E[e][k];el.classList.toggle('on',on);el.textContent=on?el.dataset.t1:el.dataset.t0});
 $$('[data-w]').forEach(el=>{const w=W[el.dataset.w];el.textContent=w?`✓ ${fx(w.kg,2)} kg`:''});
 $$('[data-ch]').forEach(el=>{const c=el.dataset.ch,f=feeds.find(x=>x.c&&x.c.id===c);el.disabled=!!CHD[c]||!!f;el.textContent=CHD[c]?t('Caricato'):f?`${fx(f.total-f.left,0)} / ${fx(f.total,0)} kg`:t('Carica')});
 $$('[data-busy]').forEach(el=>{const b=E[el.dataset.busy].busy;el.textContent=b?`${t({inert:'Inertizzazione',leak:'Prova di tenuta',purge:'Bonifica H₂',peel:'Scarico'}[b.kind])} · ${Math.ceil(b.left)} min`:''});
 slow++;if(force||slow%4===0){$$('[data-mim]').forEach(el=>el.innerHTML=mimic(el.dataset.mim));$$('[data-trd]').forEach(el=>el.innerHTML=trend(el.dataset.trd))}
 if($('#qcbox')&&F.qc)$('#qcbox').innerHTML='<table class="ct">'+QSPEC(F.qc).map(r=>`<tr><td>${esc(t(r[0]))}</td><td class="n">${esc(t(r[1]))}</td><td class="${r[3]?'okt':'kot'}">${r[3]?t('conforme'):t('non conforme')}</td></tr>`).join('')+'</table>';
 $('#clk').textContent=hhmm(SIM.t);renderLog();updateLabels&&updateLabels()}

/* ---- report ---- */
function report(){const q=F.qc||quality(E.S1.m),rs=QSPEC(q),ok=rs.every(r=>r[3]);const y=q.kg/YTH*100;const un=ALM.filter(a=>!a.ack).length,ak=F.stats.ack,avg=ak.length?ak.reduce((a,b)=>a+b,0)/ak.length:0;
 const ilk=PH.map(p=>[p,F.stats.ilk[p.id]||0,F.stats.real[p.id]||0]);
 $('#modal').innerHTML=`<div class="mbox"><h2>${t('Report del lotto')} SIM-0001</h2><p class="lead">${ok&&F.devs.length===0?t('Lotto conforme, senza deviazioni.'):ok?t('Lotto conforme, con deviazioni da valutare.'):t('Lotto non conforme.')} ${t('Resa')} ${fx(y,1)} % (${fx(q.kg,1)} ${t('kg su 69,2 kg teorici')}) ${t('in')} ${hhmm(SIM.t)} h ${t('di processo')}. ${t('Modalità')}: ${t({guided:'guidata',auto:'autonoma',exam:'esame'}[MODE])}.</p>
 <table class="ct"><thead><tr><th>${t('Test')}</th><th class="n">${t('Risultato')}</th><th>${t('Specifica')}</th><th></th></tr></thead><tbody>${rs.map(r=>`<tr><td>${esc(t(r[0]))}</td><td class="n">${esc(t(r[1]))}</td><td>${esc(t(r[2]))}</td><td class="${r[3]?'okt':'kot'}">${r[3]?t('conforme'):t('non conforme')}</td></tr>`).join('')}</tbody></table>
 <h4>${t('Deviazioni e allarmi')} (${F.devs.length})</h4>${F.devs.length?'<ul>'+F.devs.map(d=>`<li><b>${hhmm(d.t)}</b> ${esc(trMsg(d.msg))}</li>`).join('')+'</ul>':`<p>${t('Nessuna.')}</p>`}
 <p class="small">${t('Allarmi non confermati')}: ${un} · ${t('tempo medio di conferma')}: ${fx(avg,0)} min · ${t('suggerimenti aperti')}: ${F.stats.hints}</p>
 ${(()=>{const x=rbe();return `<h4>${t('Documentazione (GDP)')}</h4><p class="small">${t('Valori registrati diversi dal DCS')}: ${x.exc.length} · ${t('Correzioni GDP')}: ${x.corr} (${x.pend.length} ${t('in attesa di revisione')}) · ${t('Voci N/A')}: ${x.na} · ${t('Firme rifiutate per password errata')}: ${F.stats.pwFail} · ${t('Allarmi di processo nel lotto')}: ${x.palm}</p>`})()}
 <h4>${t('Dove ci sono state più difficoltà')}</h4><table class="ct"><thead><tr><th>${L2('Operazione','Operation')}</th><th class="n">${t('Interblocchi')}</th><th class="n">${t('Tempo reale')}</th></tr></thead><tbody>${ilk.map(([p,n,r])=>`<tr><td>${p.id} · ${esc(t(p.n))}</td><td class="n">${n}</td><td class="n">${fx(r/60,1)} min</td></tr>`).join('')}</tbody></table>
 <p class="small">${t('Report anonimo, senza voto: serve a capire quali passi creano più difficoltà.')}</p><button class="b big" id="mclose">${t('Chiudi')}</button> <button class="b big" id="mnew">${t('Nuovo lotto')}</button></div>`;
 $('#modal').hidden=false;$('#mclose').onclick=()=>$('#modal').hidden=true;$('#mnew').onclick=newBatch}

/* ---- tutorial ---- */
const COACH=[['#brw','Batch record','Qui vedi la riga da eseguire e, sotto, “Cosa fare, passo per passo”: ogni passaggio si spunta da solo quando lo fai. “Mostrami” ti porta all’apparecchio e al comando giusto. Quando i pallini sono verdi, firmi.'],
 ['#side','HMI','Qui comandi l’apparecchio selezionato: agitatore, temperatura, azoto, carichi, valvole. In modalità guidata i pulsanti da usare lampeggiano in giallo.'],
 ['#stage','Impianto','Clicca un apparecchio per aprire il suo HMI. Trascina per ruotare, rotella per lo zoom. Con “Sezione” vedi l’interno degli apparecchi.'],
 ['.tabs','Chimica e registro','“Chimica” mostra la molecola, il contenuto del recipiente e la qualità. “Registro” elenca eventi e allarmi da confermare.'],
 ['#spd','Tempo','×1 = 1 minuto di processo al secondo. Nelle attese lunghe usa “Avanza fino a riga completa” nel batch record.']];
let coachI=-1;function coach(i){coachI=i;const o=$('#coach');if(i<0||i>=COACH.length){o.hidden=true;return}const [sel,h,txt]=COACH[i],r=$(sel).getBoundingClientRect();o.hidden=false;
 const hole=$('#chole');Object.assign(hole.style,{left:r.left-4+'px',top:r.top-4+'px',width:r.width+8+'px',height:r.height+8+'px'});const c=$('#ccard');
 c.innerHTML=`<b>${i+1}/${COACH.length} · ${esc(t(h))}</b><p>${esc(t(txt))}</p><div><button class="b" id="cskip">${t('Salta')}</button><button class="b big" id="cnext">${i<COACH.length-1?t('Avanti'):t('Inizia')}</button></div>`;
 const cw=320;let x=r.right+12,y=r.top+12;if(x+cw>innerWidth)x=r.left-cw-12;if(x<8){x=Math.min(innerWidth-cw-8,r.left+12);y=Math.min(r.bottom+12,innerHeight-200)}Object.assign(c.style,{left:x+'px',top:Math.max(8,Math.min(y,innerHeight-220))+'px'});
 $('#cnext').onclick=()=>coach(i+1);$('#cskip').onclick=()=>coach(-1)}

/* ---- istruttore ---- */
const FL=[['cloth','Tela di Z1 danneggiata','Il solido passa nel filtrato; resa più bassa.'],['coolR1','Raffreddamento perso su R1','La camicia non raffredda: durante il dosaggio Ti sale.'],['coolR3','Raffreddamento perso su R3','La cristallizzazione non scende di temperatura.'],['seal','Perdita della tenuta di R1','Il livello del thermosiphon cala lentamente.'],['o2z1','Ossigeno alto in Z1','L’O₂ sale: la centrifuga va in arresto.'],['brine','Salamoia del condensatore di T1 assente','Il vuoto non scende sotto 180 mbar.'],['cat','Catalizzatore poco attivo','L’idrogenazione è 4 volte più lenta.']];
function instructor(){$('#modal').innerHTML=`<div class="mbox"><h2>${t('Modalità istruttore')}</h2><p class="small">${t('I guasti non vengono annunciati all’operatore: vede solo i sintomi sull’impianto e sull’HMI.')}</p>
 <div class="flist">${FL.map(([k,n,d])=>`<div class="frow"><div><b>${esc(t(n))}</b><small>${esc(t(d))}</small></div><button class="tb ${FAULT[k]?'on':''}" data-f="${k}">${FAULT[k]?t('Attivo'):t('Spento')}</button></div>`).join('')}</div>
 <button class="b big" id="mclose">${t('Chiudi')}</button></div>`;$('#modal').hidden=false;$$('[data-f]').forEach(b=>b.onclick=()=>{const k=b.dataset.f;FAULT[k]=!FAULT[k];if(k==='seal'&&!FAULT[k])E.R1.sealL=70;instructor();saveSoon()});$('#mclose').onclick=()=>$('#modal').hidden=true}

/* ---- salvataggio ---- */
const SK='lp-sim-paracetamolo-v2';let saveT=0;
function snap(){const eq={};for(const id in E){const o={};for(const k in E[id])o[k]=E[id][k];eq[id]=o}
 return JSON.stringify({SIM,W,CHD,F,LOG:LOG.slice(0,150),eq,feeds:feeds.map(f=>Object.assign({},f,{c:f.c?f.c.id:null})),st:ST.map(s=>({done:s.done,op1:s.op1,ck:s.ck,ht:s.ht,ipcS:s.ipcS,na:s.na,entV:s.entV,entBy:s.entBy,entT:s.entT,opBy:s.opBy,verBy:s.verBy})),ap:AP.map(a=>[a.st,a.tOn,a.acc]),ALM,almN,TR,FAULT,MODE,HINT,LANG})}
function saveNow(){try{localStorage.setItem(SK,snap())}catch(e){}}
function saveSoon(){saveT=1}
function restore(js){const d=JSON.parse(js);Object.assign(SIM,d.SIM,{ffw:false});Object.assign(W,d.W);Object.assign(CHD,d.CHD);Object.assign(F,d.F);LOG.length=0;LOG.push(...d.LOG);
 for(const id in d.eq)Object.assign(E[id],d.eq[id]);feeds.length=0;d.feeds.forEach(f=>{f.c=f.c?CH.find(c=>c.id===f.c):null;feeds.push(f)});d.st.forEach((x,i)=>Object.assign(ST[i],x));
 if(d.ap)d.ap.forEach((x,i)=>{if(AP[i]){AP[i].st=x[0];AP[i].tOn=x[1];AP[i].acc=x[2]}});ALM.length=0;ALM.push(...d.ALM);almN=d.almN;for(const k in d.TR)TR[k]=d.TR[k];Object.assign(FAULT,d.FAULT);MODE=d.MODE;Object.assign(HINT,d.HINT);setLang(d.LANG||'de');$('#mode').value=MODE;lastStep=-1;logDirty=true}
function newBatch(){try{localStorage.removeItem(SK)}catch(e){}location.reload()}

/* ---- batch record completo (documento) ---- */
const dts=m=>{const d=new Date(Math.floor(F.date0/60000)*60000+m*60000),p=x=>String(x).padStart(2,'0');return `${p(d.getDate())}.${p(d.getMonth()+1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`};
const tm=m=>{const s=dts(m);return `<span class="dd">${s.slice(0,10)}</span> ${s.slice(11)}`};
function brDoc(phId){const o=$('#brdoc');o.hidden=false;renderDoc();if(phId){const el=$('#bp-'+phId);if(el)el.scrollIntoView({block:'start'})}}
function renderDoc(){const cur=ST[SIM.stepI];const devN=n=>'DEV-'+String(n).padStart(3,'0');
 const rows=s=>{const r=F.rec[s.id],isC=cur&&cur.id===s.id;
  let val='';if(r){val=r.v.map(([k,x])=>`<span class="rv"><em>${esc(t(k))}</em> ${esc(x)}</span>`).join(' ');if(r.ck)val+=` <span class="rv">${r.ck-(r.na?Object.keys(r.na).length:0)}× ${t('controllato')} ✓</span>`;if(r.ent){const cs=F.corr[s.id]||[];val+=`<div class="entv"><em>${esc(t(r.ent.l))}:</em> ${cs.map(c=>`<s>${fx(c.old,1)}</s> `).join('')}<b>${fx(r.ent.v,1)} ${r.ent.u}</b>${cs.map((c,i)=>`<sup>${i+1}</sup>`).join('')}${r.ent.ok?'':` <span class="exc">⚠ ${t('eccezione')}: ${t('DCS')} ${fx(r.ent.m,1)} ${r.ent.u}</span>`}${cs.length?` <span class="exc">⚠ ${t('correzione in attesa di revisione (seconda persona / QA)')}</span>`:''}${cs.map((c,i)=>`<div class="cn"><sup>${i+1}</sup> ${t('corretto da')} ${esc(c.user)}, ${dts(c.t)} · ${esc(t(c.why.split(':')[0]))}${c.why.includes(':')?esc(c.why.slice(c.why.indexOf(':'))):''}</div>`).join('')}</div>`}if(r.ipc)val+=`<div class="ipcv ${r.ok?'okt':'kot'}">${esc(trMsg(r.ipc))} · ${r.ok?t('conforme'):t('non conforme')}</div>`;if(r.dev.length)val+=`<div class="devref">→ ${r.dev.map(devN).join(', ')}</div>`}
  (F.com[s.id]||[]).forEach(c=>{val+=`<div class="cmt">${t('Commento')}: ${esc(c.txt)} — ${esc(c.user)}, ${dts(c.t)}</div>`});
  if(r||isC)val+=`<div class="rowb noprint"><button class="lnk" data-dc="${s.id}">${t('Commento')}</button>${r&&r.ent?`<button class="lnk" data-dk="${s.id}">${t('Correggi')}</button>`:''}</div>`;
  else if(isC)val=`<span class="inc">${t('in corso')}</span>`;
  return `<tr class="${r?'sg':isC?'cu':''}"><td class="id">${s.id}</td><td>${esc(t(s.op))}${s.chk?`<ul>${s.chk.map((c,i)=>r&&r.na&&r.na[i]?`<li>☒ <s>${esc(t(c))}</s> <b>N/A</b> · ${esc(r.na[i].txt)} (${esc(r.na[i].user)})</li>`:`<li>${r?'☑':'☐'} ${esc(t(c))}</li>`).join('')}</ul>`:''}</td><td class="lim">${esc(t(s.par))}</td><td class="val">${val||'<span class="blank"></span>'}</td><td class="tt">${r?tm(r.t0):isC&&F.start[s.id]!=null?tm(F.start[s.id]):''}</td><td class="tt">${r?tm(r.t1):''}</td><td class="sg1">${r?`<b>${esc(r.op)}</b>`:isC&&ST[SIM.stepI].op1?`<b>${esc(ST[SIM.stepI].opBy||'')}</b>`:''}</td><td class="sg1">${s.ver?(r?`<b>${esc(r.ver)}</b>`:'<span class="v4">4👁</span>'):'<span class="na">n/a</span>'}</td></tr>`};
 const q=F.qc,rs=q?QSPEC(q):null;
 const wl=MATS.map(m=>{const w=W[m.k];return `<tr><td>${esc(t(m.n))}</td><td class="n">${fx(m.t,2)} ± ${fx(m.tol,2)}</td><td>${w?esc(w.lot.split(' ·')[0]):''}</td><td class="n">${w?fx(w.kg,2):''}</td><td class="sg1">${w?`<b>${esc(F.sig.op)}</b>`:''}</td></tr>`}).join('');
 $('#brpaper').innerHTML=`<div class="dochd"><div><div class="dk">${t('Batch record di produzione')} · ${t('didattico')}</div><h1>Paracetamolo · ${t('Lotto')} SIM-0001</h1></div><div class="dk r">MBR-SIM-APAP-001 · ${t('versione')} 1.0<br>${t('Pagina generata il')} ${dts(SIM.t)}</div></div>
 <table class="hdr"><tr><th>${t('Prodotto')}</th><td>Paracetamolo (acetaminofene) C₈H₉NO₂</td><th>${t('Lotto')}</th><td>SIM-0001</td></tr><tr><th>${t('Dimensione del lotto')}</th><td>69,3 kg ${t('teorici')}</td><th>${t('Inizio lotto')}</th><td>${dts(0)}</td></tr>
 <tr><th>${t('Impianto')}</th><td>Launch Plant · HY1, F0, D1, R1, Z1, R2, F1, R3, N1, T1, S1</td><th>${t('Stato')}</th><td>${SIM.ended?t('Chiuso, consegnato a QA'):t('In lavorazione')} · ${ST.filter(s=>s.done).length}/${ST.length}</td></tr>
 <tr><th>${t('Sigla operatore')}</th><td><input id="sigop" class="noprint" value="${esc(F.sig.op)}" maxlength="8"><span class="ponly">${esc(F.sig.op)}</span></td><th>${t('Sigla verificatore')}</th><td><input id="sigver" class="noprint" value="${esc(F.sig.ver)}" maxlength="8"><span class="ponly">${esc(F.sig.ver)}</span></td></tr></table>
 <p class="dnote">${t('Documento didattico generato dal simulatore: non è il batch record di un’azienda reale. Le righe si compilano automaticamente alla firma con i valori misurati dall’impianto. 4👁 = richiesta verifica di una seconda persona.')}</p>
 ${(()=>{const x=rbe();return `<h2 class="bph">${t('Revisione per eccezione')}</h2><table class="hdr rbe"><tr><th>${t('Valori registrati diversi dal DCS')}</th><td class="${x.exc.length?'kot':'okt'}">${x.exc.length?x.exc.map(([id])=>id).join(', '):t('nessuno')}</td><th>${t('Deviazioni')}</th><td class="${x.devs?'kot':'okt'}">${x.devs}</td></tr><tr><th>${t('Correzioni GDP')}</th><td>${x.corr}</td><th>${t('Voci N/A')}</th><td>${x.na}</td></tr><tr><th>${t('Correzioni in attesa di revisione')}</th><td class="${x.pend.length?'kot':'okt'}">${x.pend.length?x.pend.join(', '):t('nessuna')}</td><th></th><td></td></tr><tr><th>${t('Commenti')}</th><td>${x.com}</td><th>${t('Allarmi di processo nel lotto')}</th><td>${x.palm}</td></tr></table>`})()}
 <h2 class="bph">${t('Materie prime pesate')}</h2><table class="br"><thead><tr><th>${t('Materiale')}</th><th class="n">${t('Target')} kg</th><th>${t('Lotto')}</th><th class="n">${t('Pesato')} kg</th><th>${t('Op.')}</th></tr></thead><tbody>${wl}</tbody></table>
 ${PH.map(p=>`<section class="bp" id="bp-${p.id}"><h2 class="bph">${p.id} · ${esc(t(p.n))}</h2><table class="br"><colgroup><col style="width:5%"><col style="width:29%"><col style="width:20%"><col style="width:22%"><col style="width:8%"><col style="width:8%"><col style="width:4%"><col style="width:4%"></colgroup><thead><tr><th>N°</th><th>${t('Operazione')}</th><th>${t('Limite / parametro')}</th><th>${t('Valore registrato')}</th><th>${t('Inizio')}</th><th>${t('Fine')}</th><th>${t('Op.')}</th><th>${t('Ver.')}</th></tr></thead><tbody>${ST.filter(s=>s.ph===p.id).map(rows).join('')}</tbody></table></section>`).join('')}
 <section class="bp"><h2 class="bph">${t('Deviazioni')}</h2>${F.devs.length?`<table class="br"><thead><tr><th>N°</th><th>${t('Data e ora')}</th><th>${t('Descrizione')}</th><th>${t('Valutazione QA')}</th></tr></thead><tbody>${F.devs.map((d,i)=>`<tr><td class="id">${devN(i+1)}</td><td class="tt">${tm(d.t)}</td><td>${esc(trMsg(d.msg))}</td><td><span class="blank"></span></td></tr>`).join('')}</tbody></table>`:`<p>${t('Nessuna deviazione registrata.')}</p>`}</section>
 <section class="bp"><h2 class="bph">${t('Controllo qualità e resa')}</h2>${rs?`<table class="br"><thead><tr><th>${t('Test')}</th><th>${t('Risultato')}</th><th>${t('Specifica')}</th><th></th></tr></thead><tbody>${rs.map(r=>`<tr><td>${esc(t(r[0]))}</td><td>${esc(t(r[1]))}</td><td>${esc(t(r[2]))}</td><td class="${r[3]?'okt':'kot'}">${r[3]?t('conforme'):t('non conforme')}</td></tr>`).join('')}</tbody></table><p>${t('Resa')}: <b>${fx(F.yield!=null?F.yield:q.kg/YTH*100,1)} %</b> (${fx(q.kg,2)} kg / ${fx(YTH,1)} kg) · ${t('range atteso')} 70–88 %</p>`:`<p>${t('Disponibile dopo il campionamento QC (riga J3).')}</p>`}</section>
 <section class="bp"><h2 class="bph">${t('Audit trail')}</h2>${F.audit.length?`<table class="br aud"><thead><tr><th>${t('Data e ora')}</th><th>${t('Utente')}</th><th>${t('Azione')}</th><th>${t('Riferimento')}</th><th>${t('Dettaglio')}</th></tr></thead><tbody>${F.audit.slice().reverse().map(a=>`<tr><td class="tt">${tm(a.t)}</td><td>${esc(a.user)}</td><td>${esc(t(a.act.split(': ')[0]))}${a.act.includes(': ')?': '+esc(t(a.act.split(': ')[1])):''}</td><td>${esc(a.ref)}</td><td>${esc(a.det)}</td></tr>`).join('')}</tbody></table>`:`<p>${t('Nessuna voce.')}</p>`}</section>
 <section class="bp rel"><h2 class="bph">${t('Revisione e rilascio')}</h2><table class="hdr"><tr><th>${t('Produzione: batch record completo e verificato')}</th><td>${SIM.ended?`<b>${esc(F.sig.op)}</b> · ${dts(SIM.t)}`:''}</td></tr><tr><th>${t('QA: revisione del batch record')}</th><td><span class="blank"></span></td></tr><tr><th>${t('QA: decisione di rilascio')}</th><td>☐ ${t('Rilasciato')} &nbsp; ☐ ${t('Respinto')} &nbsp; ☐ ${t('In attesa di indagine')}</td></tr></table></section>`;
 $('#sigop').onchange=e=>{F.sig.op=e.target.value.trim()||'OP1';saveSoon()};$('#sigver').onchange=e=>{F.sig.ver=e.target.value.trim()||'OP2';saveSoon()};
 const c=$('#brpaper .cu');if(c&&!$('#brdoc').dataset.scrolled){c.scrollIntoView({block:'center'});$('#brdoc').dataset.scrolled=1}}
document.addEventListener('click',e=>{const p=e.target.closest('#phases li');if(p){const id=p.querySelector('span').textContent.split(' ·')[0].trim();brDoc(id)}});

/* ===== sala controllo: faceplate, fasi, messaggi di fase ===== */
function toast(m){const tt=$('#toast');const d=document.createElement('div');d.className='ilk';d.textContent=m;tt.prepend(d);setTimeout(()=>d.remove(),5000)}
function CTRL(e,k){const v=E[e]||{};return (v.type==='reac'&&['Ti','rpm','P'].includes(k))||(v.type==='dry'&&['Tj','P'].includes(k))||(v.type==='cent'&&k==='rpm')||(v.type==='nut'&&k==='P')}
function spText(e,k){const v=E[e];
 if(v.type==='reac'&&k==='Ti'){const m=v.tmode==='MAN'?'MAN':v.TiSet!=null?'AUTO':'OFF';return `${m} · SP ${v.TiSet!=null&&m!=='MAN'?fx(v.TiSet,1):'–'} · OP ${fx(v.OP,0)} %`}
 if(k==='rpm'&&v.type==='reac')return `${v.agit?'ON':'OFF'} · SP ${fx(v.rpmSet,0)}`;
 if(k==='P'&&v.type==='reac')return v.hydro&&v.h2On?`H₂ · SP ${fx(v.h2Set,1)}`:`N₂ · SP ${v.Pset!=null?fx(v.Pset,2):'–'}`;
 if(v.type==='dry'&&k==='Tj')return `SP ${fx(v.TjSet,1)}`;if(v.type==='dry'&&k==='P')return `${v.vac?'ON':'OFF'} · SP ${fx(v.Pset,0)}`;
 if(v.type==='cent')return `SP ${fx(v.rpmSet,0)}`;if(v.type==='nut')return `SP ${fx(v.Pset,2)}`;return ''}
let lastAP='';
function dcsUI(){$$('[data-al]').forEach(el=>{const [e,k]=el.dataset.al.split('|'),p=tagAlm(e,k),un=AP.some(a=>a.e===e&&a.k===k&&a.st==='UNACK');el.classList.remove('al1','al2','al3','blk');if(p)el.classList.add('al'+p);if(un)el.classList.add('blk')});
 $$('[data-spm]').forEach(el=>{const [e,k]=el.dataset.spm.split('|');el.textContent=spText(e,k)});
 $$('[data-ph]').forEach(el=>{const id=el.dataset.ph,L=unitPhases(id),st=unitState(id),sig=st+JSON.stringify(L.map(p=>[p.n,p.st,p.sub,Math.round((p.pr||0)*20)]));if(el.dataset.sig===sig)return;el.dataset.sig=sig;
  el.innerHTML=`<div class="phh"><span>${t('Unità')} <b>${id}</b> · ${t('fasi di apparecchio (semplificate)')}</span><b class="ust ${st}">${st}</b></div><p class="small">${t('Tag, limiti e tempi sono ipotesi didattiche.')}</p>`+(L.length?L.map(p=>`<div class="phr"><div><code>${p.n}</code>${p.sub?`<small>${esc(t(p.sub))}</small>`:''}${p.pr!=null?`<span class="pbar"><i style="width:${Math.round(Math.max(0,Math.min(1,p.pr))*100)}%"></i></span>`:''}</div><b class="pst ${p.st}">${p.st}</b><div class="pbt">${p.st==='ABORTED'?`<button class="b" data-pc="${id}|abt||reset">Reset</button>`:''}${p.hold?(p.st==='HELD'?`<button class="b" data-pc="${id}|${p.k}|${p.i??''}|restart">Restart</button>`:`<button class="b" data-pc="${id}|${p.k}|${p.i??''}|hold">Hold</button>`):''}${p.st==='ABORTED'?'':`<button class="b ab" data-pc="${id}|${p.k}|${p.i??''}|abort">Abort</button>`}</div></div>`).join(''):`<p class="small">${t('Nessuna fase attiva: l’unità è in IDLE.')}</p>`)});
 const sg=AP.map(a=>a.st[0]).join('');if(sg!==lastAP){lastAP=sg;logDirty=true;renderLog()}
 if(FP)fpDyn()}
document.addEventListener('click',e=>{const pc=e.target.closest('[data-pc]');if(pc){const [id,k,i,cmd]=pc.dataset.pc.split('|');const go=()=>{phaseCmd(id,k,i===''?null:+i,cmd);audit(F.sig.op,`Comando di fase ${cmd.toUpperCase()}`,id,k==='abt'?'':k);$$('[data-ph]').forEach(x=>x.dataset.sig='');updateUI(true);saveSoon()};
  if(cmd==='abort')dlg({title:`${id} · Abort`,body:`<p>${t('Interrompere la fase? L’operazione resta incompleta e va documentata.')}</p>`,ok:'Abort',onOk:()=>{go()}});else go();return}
 const f=e.target.closest('[data-fp]');if(f){const [ee,k,l,u,d]=f.dataset.fp.split('|');openFP(ee,k,l,u,+d)}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches&&e.target.matches('.fpt'))e.target.click()});
/* faceplate */
let FP=null;
function openFP(e,k,l,u,d){FP={e,k,l,u,d,ts:tripOf(e).join()};const v=E[e];const tag=tagOf(e,k);let c='';
 if(v.type==='reac'&&k==='Ti')c=`<div class="fpm"><button class="b" data-fm="AUTO">AUTO</button><button class="b" data-fm="MAN">MAN</button><button class="b" data-fm="OFF">OFF</button></div>
  <div class="fpc"><label>SP °C</label><input id="fpsp" inputmode="decimal" value="${v.TiSet??''}" style="width:70px"><label>${t('rampa')} K/h</label><input id="fprp" inputmode="decimal" value="${v.ramp||''}" style="width:56px"><button class="b" id="fpw">${t('Scrivi SP')}</button></div>
  <div class="fpc"><label>OP %</label><input id="fpop" inputmode="decimal" value="${fx(v.OP,0)}" style="width:70px"><button class="b" id="fpwo">${t('Scrivi OP (MAN)')}</button></div><p class="small">${t('In AUTO il regolatore muove la camicia per portare Ti al setpoint. In MAN decidi tu l’uscita OP: 0 % = massimo raffreddamento, 100 % = massimo riscaldamento.')}</p>`;
 else if(v.type==='reac'&&k==='rpm')c=`<div class="fpm"><button class="b" data-fa="on">ON</button><button class="b" data-fa="off">OFF</button></div><div class="fpc"><label>SP rpm</label><input id="fpsp" inputmode="decimal" value="${v.rpmSet}" style="width:70px"><button class="b" id="fpw">${t('Scrivi SP')}</button></div>`;
 else if(v.type==='reac'&&k==='P')c=`<div class="fpc"><label>SP N₂ barg</label><input id="fpsp" inputmode="decimal" value="${v.Pset??''}" style="width:70px"><button class="b" id="fpw">${t('Scrivi SP')}</button><button class="b" id="fpv">${t('Sfiata')}</button></div>`;
 else if(v.type==='dry'&&k==='Tj')c=`<div class="fpc"><label>SP °C</label><input id="fpsp" inputmode="decimal" value="${v.TjSet}" style="width:70px"><button class="b" id="fpw">${t('Scrivi SP')}</button></div>`;
 else if(v.type==='dry'&&k==='P')c=`<div class="fpc"><label>SP mbar</label><input id="fpsp" inputmode="decimal" value="${v.Pset}" style="width:70px"><button class="b" id="fpw">${v.vac?t('Scrivi SP'):t('Avvia vuoto')}</button>${v.vac?`<button class="b" id="fpv">${t('Ferma vuoto')}</button>`:''}</div>`;
 else if(v.type==='cent'&&k==='rpm')c=`<div class="fpc"><label>SP rpm</label><input id="fpsp" inputmode="decimal" value="${v.rpmSet}" style="width:70px"><button class="b" id="fpw">${t('Scrivi SP')}</button></div>`;
 else if(v.type==='nut'&&k==='P')c=`<div class="fpc"><label>SP barg</label><input id="fpsp" inputmode="decimal" value="${v.Pset}" style="width:70px"><button class="b" id="fpw">${t('Scrivi SP')}</button></div>`;
 else c=`<p class="small">${t('Indicatore: solo lettura.')}</p>`;
 const al=AP.filter(a=>a.e===e&&a.k===k);
 $('#fp').innerHTML=`<div class="fph"><div><code>${tag}</code><small>${esc(t(E[e].name))} · ${esc(t(l))}</small></div><button class="b" id="fpx" aria-label="${t('Chiudi')}">×</button></div><div id="fpdyn"></div><div id="fptr">${trHTML(e)}</div>${c}${al.length?`<table class="fpa"><thead><tr><th>${t('Allarme')}</th><th>${t('Limite')}</th><th>P</th><th>${t('Stato')}</th></tr></thead><tbody>${al.map(a=>`<tr><td>${a.typ} · ${esc(t(a.d))}</td><td>${fx(almLim(a),d)}</td><td><i class="pri p${a.pri}">${a.pri}</i></td><td data-fas="${a.i}"></td></tr>`).join('')}</tbody></table>`:''}`;
 $('#fp').hidden=false;$('#fpx').onclick=()=>{FP=null;$('#fp').hidden=true};
 const W=(fn)=>{const b=fpState(e,k),r=fn();if(typeof r==='string')toast(r);else audit(F.sig.op,'Comando da faceplate',tag,fpChange(b,fpState(e,k)));openFP(e,k,l,u,d);renderHMI();saveSoon()};/* solo i comandi accettati vanno nell'audit, con valore prima → dopo */
FP.tb=()=>$$('#fp [data-tr]').forEach(b=>b.onclick=()=>{const r=ACT.tripReset(b.dataset.tr);if(typeof r==='string')toast(r);else audit(F.sig.op,'Reset interblocco',tag,t(TRIPDEF[b.dataset.tr].lbl));openFP(e,k,l,u,d);renderHMI();saveSoon()});FP.tb();
 $$('#fp [data-fm]').forEach(b=>b.onclick=()=>W(()=>{const m=b.dataset.fm;if(m==='AUTO')return ACT.tset(e,v.TiSet??Math.round(v.Ti),v.ramp);if(m==='MAN')return ACT.tman(e,Math.round(v.OP));return ACT.toff(e)}));
 $$('#fp [data-fa]').forEach(b=>b.onclick=()=>W(()=>{const on=b.dataset.fa==='on';if(on!==v.agit)return ACT.agit(e,on)}));
 if($('#fpw'))$('#fpw').onclick=()=>W(()=>{const x=$('#fpsp').value;if(v.type==='reac'&&k==='Ti')return ACT.tset(e,x,$('#fprp').value);if(v.type==='reac'&&k==='rpm')return ACT.rpm(e,x);if(v.type==='reac'&&k==='P')return ACT.pset(e,x);if(v.type==='dry'&&k==='Tj')return ACT.tj(x);if(v.type==='dry'&&k==='P')return ACT.vac(true,x);if(v.type==='cent')return ACT.zrpm(x);if(v.type==='nut')return ACT.npset(x)});
 if($('#fpwo'))$('#fpwo').onclick=()=>W(()=>ACT.tman(e,$('#fpop').value));
 if($('#fpv'))$('#fpv').onclick=()=>W(()=>v.type==='dry'?ACT.vac(false):ACT.vent(e));
 fpDyn()}
/* interblocchi con memoria dell'unità: reset solo con la causa eliminata */
function trHTML(e){const L=tripOf(e);return L.length?`<div class="fptr">${L.map(x=>`<div class="fpc"><b>${t('Interblocco scattato')}</b>: ${esc(t(TRIPDEF[x].lbl))} <button class="b ab" data-tr="${x}">${t('Reset interblocco')}</button></div>`).join('')}<p class="small">${t('Il reset è possibile solo dopo aver eliminato la causa.')}</p></div>`:''}
function fpDyn(){if(!FP||$('#fp').hidden)return;const {e,k,u,d}=FP,v=E[e];const ts=tripOf(e).join();if(FP.ts!==ts){FP.ts=ts;$('#fptr').innerHTML=trHTML(e);if(FP.tb)FP.tb()}const pv=gv(e,k);const ctl=CTRL(e,k);
 $('#fpdyn').innerHTML=`<div class="fpv"><b>${fx(pv,d)}</b><em>${u}</em><span>PV</span></div>${ctl?`<div class="fps">${spText(e,k)}</div>`:''}${v.type==='reac'&&k==='Ti'?`<div class="fpo"><span>OP</span><span class="pbar"><i style="width:${fx(v.OP,0).replace('’','')}%"></i></span><b>${fx(v.OP,0)} %</b></div>`:''}`;
 $$('#fp [data-fm]').forEach(b=>b.classList.toggle('sel',b.dataset.fm===(v.tmode==='MAN'?'MAN':v.TiSet!=null?'AUTO':'OFF')));$$('#fp [data-fa]').forEach(b=>b.classList.toggle('sel',(b.dataset.fa==='on')===!!v.agit));
 const PS={N:t('normale'),UNACK:t('attivo, da confermare'),ACK:t('attivo, confermato'),RTNUN:t('rientrato, da confermare')};$$('#fp [data-fas]').forEach(td=>{const a=AP[+td.dataset.fas];td.textContent=PS[a.st];td.className=a.st==='N'?'':'kot'})}
/* messaggi di fase (conferme dell'operatore prima delle operazioni manuali sul posto) */
function promptFor(name,args){
 if(name==='charge'){const c=CH.find(x=>x.id===args[0]);if(!c||CHD[c.id])return null;const msg=c.water?'Contatore dell’acqua purificata azzerato e linea collegata al bocchello del reattore.':['pNP','crude'].includes(c.id)?'Valvola split del sacco collegata alla stazione di carico, pinza di terra collegata, valvola manuale di carico aperta.':c.id==='cat'?'Contenitore del catalizzatore collegato sotto azoto, catalizzatore bagnato, pinza di terra collegata.':'Bocchello di carico aperto sotto azoto, aspirazione locale attiva, DPI per polveri indossati.';return {u:c.to,ph:'CARICO',msg,sub:c.label}}
 if(name==='dose'&&!E.D1.dosing)return {u:'R1',ph:'DOSAGGIO_AC2O',msg:'Valvola manuale D1 → R1 aperta, linea di dosaggio messa a terra.'};
 if(name==='h2'&&!E.HY1.h2On)return {u:'HY1',ph:'IDROGENAZIONE',msg:'Rilevatori di idrogeno attivi, area sgombra, valvola manuale del pacco bombole aperta.'};
 if(name==='valve'&&E[args[0]]&&!E[args[0]].valve&&ROUTE[args[0]])return {u:args[0],ph:'TRASFERIMENTO',msg:'Percorso verificato sul posto: valvole manuali allineate, derivazioni chiuse.',sub:ROUTE[args[0]].lbl};
 return null}
function opPrompt(pm,go){dlg({title:`${pm.u} · ${t('Messaggio di fase')} ${pm.ph}`,cls:'opm',body:`${pm.sub?`<p class="small">${esc(t(pm.sub))}</p>`:''}<p class="opmsg">${esc(t(pm.msg))}</p><p class="small">${t('Conferma solo dopo aver eseguito e controllato sul posto.')}</p>`,ok:'Conferma',onOk:()=>{audit(F.sig.op,'Messaggio di fase confermato',pm.u,`${pm.ph}: ${t(pm.msg)}`);go()}})}
/* dialogo generico */
function dlg(o){const d=$('#dlg');d.innerHTML=`<div class="dbox ${o.cls||''}"><h3>${esc(o.title)}</h3>${o.body}<p class="derr" id="derr"></p><div class="dbt"><button class="b" id="dno">${t(o.cancel||'Annulla')}</button><button class="b big" id="dok">${t(o.ok||'OK')}</button></div></div>`;d.hidden=false;
 const close=()=>{d.hidden=true;d.innerHTML=''};$('#dno').onclick=close;$('#dok').onclick=()=>{const r=o.onOk&&o.onOk();if(typeof r==='string'){$('#derr').textContent=r;return}close()};
 d.onkeydown=e=>{if(e.key==='Escape')close();if(e.key==='Enter'&&e.target.tagName!=='TEXTAREA'){e.preventDefault();$('#dok').click()}};const f=d.querySelector('input,textarea,select');(f||$('#dok')).focus()}
/* firma elettronica */
function audit(user,act,ref,det){F.audit.push({t:SIM.t,user,act,ref,det:det||''})}
function esign(o){
 if(o.mean==='Verificato'){const u=F.sig.ver;if(o.verOf&&u.toLowerCase()===String(o.verOf).toLowerCase()){toast(t('La verifica deve essere fatta da una persona diversa dall’esecutore.'));return}esignAudit(u,o.mean,o.ref,o.det||'',true);o.done(u);return}
 const u0=F.login,login=!u0;
 dlg({title:login?t('Primo accesso al visto (simulato)'):`${t(o.mean)} · ${o.ref}`,body:`${login?`<p class="small">${t('Inserisci la tua sigla e il codice personale. Ogni firma richiede di nuovo il codice. “Esci” chiude la sessione.')}</p>`:`<p class="small">${t('Firmi come')} <b>${esc(u0)}</b></p><p class="small"><button type="button" class="b" id="esf">${acL('Codice dimenticato?','Code vergessen?')}</button></p><div class="fpc"><label for="esp">${t('Codice')}</label><input id="esp" type="password" inputmode="numeric" autocomplete="off" style="width:110px"><button type="button" class="b esv" id="esv" aria-pressed="false">${acL('Mostra','Anzeigen')}</button></div>`}${o.extra||''}${login?`<div class="fpc"><label for="esu">${t('Sigla')}</label><input id="esu" value="${esc(F.sig.op||'')}" autocomplete="off" style="width:110px"><label for="esp">${t('Codice')}</label><input id="esp" type="password" inputmode="numeric" autocomplete="off" style="width:110px"><button type="button" class="b esv" id="esv" aria-pressed="false">${acL('Mostra','Anzeigen')}</button></div><p class="small" id="esh"></p>`:''}`,ok:'Firma',
  onOk:()=>{const u=login?$('#esu').value.trim():u0,p=$('#esp').value;const er=sigAuth(u,p,o.ref);if(er)return t(er);
   if(o.check){const r=o.check();if(r)return r}
   if(login){if(!F.pw[u])F.pw[u]=hsh(u+p);F.login=u;F.sig.op=u;audit(u,'Accesso con codice personale',o.ref)}
   esignAudit(u,o.mean,o.ref,o.det||'',false);o.done(u)}});
 /* the code is visible while it is chosen (first use) and can always be shown: a mistyped, masked first code would lock the learner out */
 const show=on=>{const p=$('#esp'),b=$('#esv');if(!p||!b)return;p.type=on?'text':'password';b.setAttribute('aria-pressed',on?'true':'false');b.textContent=on?acL('Nascondi','Verbergen'):acL('Mostra','Anzeigen')};
 if($('#esv'))$('#esv').onclick=()=>show($('#esp').type==='password');
 if(login){const hint=()=>{const u=$('#esu').value.trim(),first=u&&!F.pw[u];$('#esh').textContent=first?t('Primo uso di questa sigla: il codice scelto ora verrà chiesto al prossimo accesso.')+' '+acL('Il codice resta visibile mentre lo scegli: ricordalo.','Der Code bleibt sichtbar, während du ihn wählst: merke ihn dir.'):'';show(!!first)};$('#esu').oninput=hint;hint()}
 /* forgotten code: reset by the shift lead (simulated), recorded in the audit trail; the next signature sets a new code */
 if($('#esf'))$('#esf').onclick=()=>{delete F.pw[u0];F.login=null;audit(u0,acL('Codice personale azzerato dal capoturno (simulato)','Persönlicher Code von der Schichtleitung zurückgesetzt (simuliert)'),o.ref);if(typeof dlgClose==='function')dlgClose();else{const d=$('#dlg');if(d)d.hidden=true}toast(acL('Codice azzerato: scegline uno nuovo.','Code zurückgesetzt: wähle einen neuen.'));esign(o)};
 $('#esp').focus()}
function naItem(s,i){if(s.ck[i]==='NA'){esign({mean:'N/A annullato',ref:s.id,user:F.sig.op,done:()=>{s.ck[i]=false;delete s.na[i];renderBR();saveSoon()}});return}
 esign({mean:'Non applicabile',ref:s.id,user:F.sig.op,extra:`<p>${esc(t(s.chk[i]))}</p><label class="dl" for="naj">${t('Giustificazione (obbligatoria)')}</label><textarea id="naj" rows="2"></textarea>`,check:()=>($('#naj').value.trim().length<10?t('Scrivere una giustificazione di almeno 10 caratteri.'):null),
  done:u=>{const txt=$('#naj')?$('#naj').value.trim():'';s.na=s.na||{};s.na[i]={txt,user:u,t:SIM.t};s.ck[i]='NA';audit(u,'N/A',s.id,`${t(s.chk[i])}: ${txt}`);renderBR();saveSoon()}})}
/* commenti e correzioni GDP nel documento */
const CWHY=['Errore di trascrizione','Lettura errata dello strumento','Unità di misura errata','Altro'];
document.addEventListener('click',e=>{const c=e.target.closest('[data-dc]');if(c){const id=c.dataset.dc;let txt='';
  esign({mean:'Commento',ref:id,user:F.sig.op,extra:`<label class="dl" for="cmt">${t('Commento')}</label><textarea id="cmt" rows="3"></textarea>`,check:()=>{txt=$('#cmt').value.trim();return txt.length<3?t('Scrivere il commento.'):null},
   done:u=>{(F.com[id]=F.com[id]||[]).push({txt,user:u,t:SIM.t});audit(u,'Commento',id,txt);renderDoc();saveSoon()}});return}
 const k=e.target.closest('[data-dk]');if(k){const id=k.dataset.dk,r=F.rec[id];if(!r||!r.ent)return;let nv,why;
  esign({mean:'Correzione',ref:id,user:F.sig.op,extra:`<p>${esc(t(r.ent.l))}: <b>${fx(r.ent.v,1)} ${r.ent.u}</b></p><div class="fpc"><label for="cnv">${t('Valore corretto')}</label><input id="cnv" inputmode="decimal" style="width:90px"> ${r.ent.u}</div><label class="dl" for="cwh">${t('Motivo della correzione')}</label><select id="cwh">${CWHY.map(w=>`<option value="${w}">${t(w)}</option>`).join('')}</select><input id="cwt" placeholder="${t('Dettaglio (obbligatorio per Altro)')}" style="width:100%;margin-top:6px"><p class="small">${t('Il valore originale resta leggibile, barrato, con data, firma e motivo.')}</p>`,
   check:()=>{nv=num($('#cnv').value);why=$('#cwh').value+($('#cwt').value.trim()?': '+$('#cwt').value.trim():'');if(nv==null)return t('Inserire il valore corretto.');if($('#cwh').value==='Altro'&&!$('#cwt').value.trim())return t('Descrivere il motivo.');return null},
   done:u=>{(F.corr[id]=F.corr[id]||[]).push({old:r.ent.v,nv,why,user:u,t:SIM.t});audit(u,'Correzione',id,`${fx(r.ent.v,1)} → ${fx(nv,1)} ${r.ent.u} · ${why}`);r.ent.v=nv;r.ent.ok=Math.abs(nv-r.ent.m)<=r.ent.tol;renderDoc();saveSoon()}})}});

/* guida passo per passo */
let gdSig='';
function renderGuide(s,force){const el=$('#gdl');if(!el)return;const {L,cur}=guideState(s);const sig=s.id+'|'+cur+'|'+LANG+'|'+L.length;if(!force&&sig===gdSig)return;gdSig=sig;
 if(FLD.on){el.classList.add('cmp');let pg=el.previousElementSibling;if(!pg||!pg.classList.contains('gprog')){pg=document.createElement('div');pg.className='gprog';el.parentNode.insertBefore(pg,el)}pg.innerHTML=L.map((q,i)=>`<i class="${i===cur?'c':s.gdn[i]?'d':''}"></i>`).join('')}
 el.innerHTML=L.map((q,i)=>{const done=q.ok&&s.gdn[i]&&i!==cur,info=!q.ok;return `<li class="${info?'inf':done?'ok':i===cur?'cur':''}"><span>${esc(L2(q.it,q.de))}</span>${(i===cur&&(q.a||q.eq)&&!(FLD.on&&/^(sg[OV]|ent)$/.test(q.a||'')&&false))||(info&&q.fly)?`<button class="b mm" data-mm="${i}">${info?t('Mostrami in 3D'):t('Mostrami')}</button>`:''}</li>`}).join('');
 $$('#gdl [data-mm]').forEach(b=>b.onclick=()=>showMe(L[+b.dataset.mm]))}
function showMe(q){if(q.a&&q.a.startsWith('hs:')){if(q.a==='hs:tab:doc'){gmDoc();return}wayTo(q.a.slice(3));return}if(q.fly){if(typeof flyTo==='function')flyTo(q.fly);return}if(q.eq&&selEq!==q.eq){selEq=q.eq;renderHMI();renderChem()}if(tab!=='hmi'){tab='hmi';showTab()}if(q.eq&&typeof focusEq==='function'&&cam)focusEq(q.eq);
 let el=null;const a=q.a||'';if(a.startsWith('sel:'))el=$(`.eqpick [data-sel="${a.slice(4)}"]`);else if(a==='smp')el=$('#smp');else if(a==='sgO')el=$('#sgO');else if(a==='sgV')el=$('#sgV');else if(a==='ent')el=$('#entv');else if(a){el=[...$$(`#hmi [data-a="${a}"]`)].find(x=>!x.closest('svg'))||$(`#hmi [data-a="${a}"]`)}
 if(el){el.scrollIntoView({block:'center',behavior:'smooth'});el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),2600)}}
/* descrizione del contenuto */
function contDescr(id){const v=E[id];if(!v||!v.m)return'';const m=v.m,M=tot(m);if(M<0.5)return t('vuoto');
 if(v.type==='dry'){return quality(m).lod>3?t('polvere umida'):t('polvere secca')}
 if(v.type==='pack')return F.drums?t('prodotto nei fusti'):t('polvere setacciata');
 if(v.type==='dose')return t('anidride acetica liquida');if(v.type==='tank')return t('acque madri e lavaggi');
 if(v.type==='filt'){const c=(m.cat||0)+(m.carb||0);return c>0.05?(id==='F0'?t('catalizzatore trattenuto sulle candele'):t('carbone trattenuto sulle cartucce')):(m.APAP||0)>0.1?t('prodotto cristallizzato nel filtro'):t('vuoto')}
 const T=v.Ti??v.T??20,so=solidsOf(m,T,v.nuc)||{},sol=(so.APAP||0)+(so.pAP||0);
 if(v.type==='cent'||v.type==='nut'){const liq=M-sumO(so);return liq>sol*1.5?t('sospensione sopra il cake'):t('cake umido di cristalli bianchi')}
 const blk=(m.cat||0)+(m.carb||0),pnpS=(m.pNP||0)*clamp((68-T)/45,0,1),q=x=>x/M;
 if(blk>0.2)return (m.cat||0)>(m.carb||0)?t('sospensione nera (catalizzatore in acqua)'):t('sospensione nera (carbone attivo)');
 if(pnpS>1)return t('sospensione gialla di p-nitrofenolo');
 if(sol>1)return (so.APAP||0)>(so.pAP||0)?t('sospensione bianca di cristalli di paracetamolo'):t('sospensione di cristalli di p-amminofenolo');
 if(q(m.pNP||0)>0.004)return t('soluzione gialla di p-nitrofenolo');
 if(q(m.col||0)>0.0004)return t('soluzione brunastra (ossidazione)');
 if(q(m.H2O||0)>0.985)return t('acqua');
 if((m.pAP||0)>(m.APAP||0))return t('soluzione limpida di p-amminofenolo');
 return t('soluzione limpida di paracetamolo')}
document.addEventListener('click',e=>{const b=e.target.closest('[data-look]');if(b&&typeof lookInside==='function'){lookInside(b.dataset.look)}});

/* stato dei lotti nella cabina di pesata */
function lotLine(l){if(!l)return '';const c=l.split(' ·')[0],li=LOTINFO[c];if(!li)return '';const st=t(LOTST[li.st]);
 return li.st==='R'?`<i class="lch R">${st}</i> ${t('rilasciato il')} ${li.rel} · ${t('ritest')} ${li.exp}`:`<i class="lch ${li.st}">${st}</i> ${li.st==='Q'?`${t('arrivato il')} ${li.in}: ${t(li.note)}`:t(li.note||'')} · <b>${t('non utilizzabile')}</b>`}
const LOTWHY={Q:['Questo lotto è ancora in quarantena: è arrivato in magazzino ma QA non ha finito i controlli (campionamento, analisi in laboratorio, verifica del certificato del fornitore). Finché lo stato non diventa RILASCIATO non si può pesare né usare, anche se il materiale sembra uguale.','Diese Charge ist noch in Quarantäne: sie ist im Lager angekommen, aber QA hat die Kontrollen nicht abgeschlossen (Probenahme, Laboranalyse, Prüfung des Lieferantenzertifikats). Solange der Status nicht FREIGEGEBEN ist, darf sie weder eingewogen noch verwendet werden, auch wenn das Material gleich aussieht.'],
 S:['La data di ritest di questo lotto è superata: il materiale potrebbe essere cambiato nel tempo. È bloccato finché QA non lo rianalizza e lo rilascia di nuovo.','Das Retest-Datum dieser Charge ist überschritten: das Material könnte sich verändert haben. Es ist gesperrt, bis QA es neu analysiert und wieder freigibt.'],
 X:['Questo lotto è respinto: le analisi hanno dato un risultato fuori specifica. Non si usa mai; verrà reso al fornitore o smaltito.','Diese Charge ist zurückgewiesen: die Analysen ergaben ein Resultat ausserhalb der Spezifikation. Sie wird nie verwendet; sie geht an den Lieferanten zurück oder wird entsorgt.']};
document.addEventListener('change',e=>{const el=e.target;if(!el.classList||!el.classList.contains('lotsel'))return;const k=el.id.slice(4),l=el.value;const ln=$(`[data-lst="${k}"]`);if(ln)ln.innerHTML=lotLine(l);if(!l)return;
 const c=l.split(' ·')[0],li=LOTINFO[c];if(!li||li.st==='R')return;const m=MATS.find(x=>x.k===k);const ok=m.lots.find(x=>(LOTINFO[x.split(' ·')[0]]||{}).st==='R');
 dlg({title:`${c} · ${t(LOTST[li.st])}`,cls:'lotd',body:`<p class="opmsg lot${li.st}">${esc(L2(LOTWHY[li.st][0],LOTWHY[li.st][1]))}</p><p class="small">${li.note?esc(t(li.note))+' · ':''}${t('arrivato il')} ${li.in}</p>${ok?`<p>${t('Usa invece il lotto')} <b>${ok.split(' ·')[0]}</b> (${t('rilasciato il')} ${LOTINFO[ok.split(' ·')[0]].rel}).</p>`:''}`,ok:'Ho capito',cancel:'Chiudi',onOk:()=>{if(ok){el.value=ok;if(ln)ln.innerHTML=lotLine(ok)}}})});

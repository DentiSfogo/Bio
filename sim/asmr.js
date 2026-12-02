/* ================= SUONI TATTILI («ASMR») =================
   Ogni cosa che tocchi ha il suo suono, ravvicinato e morbido: la valvola scatta e stride, la pinza morde,
   la carta fruscia, il vetro tintinna, i guanti schioccano, la cerniera sale, il lucchetto fa clic.
   Tutto è sintetizzato sul momento con Web Audio (rumore filtrato, risonanze, grani): nessun file audio.
   Ogni colpo ha piccole variazioni di altezza e di posizione stereo, così non suona mai identico.
   Segue l'interruttore Audio del menu. */
const ASMR={id:null,dur:0,tok:0,done:-1,fin:false,skip:0,buf:null,n:0};
function aCtx(){const c=SFX.ctx;if(!c||!SFX.on||c.state!=='running')return null;if(!ASMR.buf){const b=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;ASMR.buf=b;ASMR.bus=c.createGain();ASMR.bus.gain.value=6;ASMR.bus.connect(SFX.g)}return c}
const aR=(a,b)=>a+Math.random()*(b-a);
function aOut(c,pan){const g=c.createGain();g.gain.value=ASMR.trim||1;if(c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=pan!=null?pan:aR(-.28,.28);g.connect(p);p.connect(ASMR.bus);g._p=p}else g.connect(ASMR.bus);return g}
function aFree(nodes,ms){setTimeout(()=>nodes.forEach(n=>{try{n.disconnect()}catch(e){}}),ms)}
/* rumore filtrato: d durata, f (→ f1) frequenza, q, v volume, t ritardo, a attacco, type del filtro */
function aN(o){const c=aCtx();if(!c)return;const at=c.currentTime+(o.t||0),s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(),out=aOut(c,o.pan),r=aR(.94,1.06);s.buffer=ASMR.buf;f.type=o.type||'bandpass';f.frequency.setValueAtTime(o.f*r,at);if(o.f1)f.frequency.exponentialRampToValueAtTime(o.f1*r,at+o.d);f.Q.value=o.q||1;
 g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(o.v,at+(o.a||.004));g.gain.exponentialRampToValueAtTime(.0001,at+o.d);s.connect(f);f.connect(g);g.connect(out);s.start(at,Math.random()*1.5,o.d+.05);aFree([s,f,g,out,out._p||out],((o.t||0)+o.d+.3)*1000)}
/* risonanza: f (→ f1) con parziali p, d decadimento, w forma d'onda */
function aP(o){const c=aCtx();if(!c)return;const at=c.currentTime+(o.t||0),out=aOut(c,o.pan),r=aR(.97,1.03),all=[out,out._p||out];(o.p||[1]).forEach((m,i)=>{const os=c.createOscillator(),g=c.createGain(),d=o.d/(1+i*.55);os.type=o.w||'sine';os.frequency.setValueAtTime(o.f*m*r,at);if(o.f1)os.frequency.exponentialRampToValueAtTime(o.f1*m*r,at+d);
  g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(o.v/(1+i*.75),at+(o.a||.003));g.gain.exponentialRampToValueAtTime(.0001,at+d);os.connect(g);g.connect(out);os.start(at);os.stop(at+d+.03);all.push(os,g)});aFree(all,((o.t||0)+o.d+.3)*1000)}
/* n grani distribuiti su span secondi, con un po' di irregolarità */
function aG(n,span,fn,t0=0){for(let i=0;i<n;i++)fn(t0+span*(i+aR(-.3,.3))/n,i/n)}
const AK={
 /* ---- impianto ---- */
 valve(d){const T=Math.max(.5,d||0);aN({d:T,f:760,f1:520,q:.8,v:.03,a:.06});aP({f:540,f1:640,d:T*.85,v:.01,w:'triangle',a:.08});aG(Math.round(T*9),T*.92,t=>aN({d:.018,f:1900,q:6,v:.065,t:Math.max(0,t)}));aN({d:.1,f:170,q:1,v:.17,t:T,type:'lowpass'});aP({f:1450,p:[1,2.76],d:.11,v:.028,t:T})},
 clamp(d){const T=Math.max(.32,d||0);aP({f:900,f1:1500,d:.13,v:.018,w:'triangle'});aP({f:1050,f1:1650,d:.11,v:.014,w:'triangle',t:T*.45});aN({d:T,f:420,q:.7,v:.02,a:.05});aP({f:2900,p:[1,1.47,2.09],d:.09,v:.055,t:T});aN({d:.03,f:4200,q:2,v:.085,t:T});aN({d:.05,f:240,v:.08,t:T+.01,type:'lowpass'})},
 knock(){for(const t of[0,.17]){aP({f:236,p:[1,2.6,4.1],d:.17,v:.065,w:'triangle',t});aN({d:.012,f:2600,q:3,v:.05,t})}},
 lock(){aP({f:2500,p:[1,1.9],d:.05,v:.06});aN({d:.014,f:3600,q:4,v:.06});aP({f:1700,p:[1,2.2],d:.06,v:.05,t:.1});aN({d:.03,f:320,v:.09,t:.1,type:'lowpass'});aG(4,.22,t=>aP({f:aR(4200,6400),p:[1,1.52],d:.12,v:.016,t}),.22)},
 door(){aN({d:.09,f:260,v:.17,type:'lowpass'});aP({f:900,p:[1,2.4,3.7],d:.2,v:.028});aP({f:620,f1:760,d:.16,v:.012,w:'triangle',t:.08});aN({d:.05,f:1800,q:2,v:.04,t:.2})},
 sw(){aN({d:.05,f:380,v:.15,type:'lowpass'});aP({f:1700,p:[1,2.3],d:.06,v:.035});aN({d:.012,f:2800,q:4,v:.05,t:.06})},
 estop(){aN({d:.09,f:300,v:.26,type:'lowpass'});aP({f:600,p:[1,1.8],d:.12,v:.05,w:'triangle'});aN({d:.016,f:2400,q:4,v:.08,t:.05})},
 btn(){aN({d:.014,f:2100,q:4,v:.07});aN({d:.03,f:300,v:.07,type:'lowpass'});aN({d:.02,f:1500,q:4,v:.045,t:.08})},
 scale(){aN({d:.07,f:180,v:.1,type:'lowpass'});aP({f:1950,d:.06,v:.028,t:.12});aN({d:.01,f:3800,q:5,v:.035,t:.03})},
 drum(){aN({d:.13,f:110,v:.2,type:'lowpass'});aP({f:330,p:[1,2.3,3.9,5.1],d:.55,v:.05});aN({d:.16,f:1500,f1:900,q:1.2,v:.03,t:.05,a:.04})},
 water(){aN({d:1.6,f:2600,q:.4,v:.075,a:.2});aN({d:1.5,f:700,q:.5,v:.04,a:.25});aG(8,1.2,t=>aP({f:aR(500,1300),f1:aR(900,2000),d:.05,v:.02,t}),.1)},
 /* ---- materiali ---- */
 paper(){aG(6,.32,t=>aN({d:aR(.03,.075),f:aR(3200,7000),q:.6,v:.045,t:Math.max(0,t),type:'highpass',a:.008}));aN({d:.05,f:500,q:.8,v:.03,t:.05})},
 pen(){for(let i=0;i<3;i++)aN({d:aR(.09,.13),f:2500,f1:aR(3400,4200),q:2.5,v:.05,t:i*.14,a:.012});aN({d:.02,f:400,v:.07,t:.46,type:'lowpass'});aN({d:.01,f:3000,q:4,v:.04,t:.46})},
 sticker(){aG(14,.38,(t,k)=>aN({d:.03,f:1800+k*4700,q:1.4,v:.04,t:Math.max(0,t),a:.004}));aN({d:.07,f:220,v:.12,t:.46,type:'lowpass'});aN({d:.05,f:2600,q:.7,v:.025,t:.47,type:'highpass'})},
 glass(){aP({f:3150,p:[1,1.71,2.42,3.3],d:.34,v:.05});aN({d:.02,f:6000,q:1,v:.045});aG(5,.24,t=>aN({d:.016,f:2200,q:4,v:.03,t}),.14)},
 liquid(){aG(7,.42,t=>{const f=aR(350,950);aP({f,f1:f*1.6,d:.055,v:.035,t:Math.max(0,t)})});aN({d:.42,f:5200,q:.6,v:.018,type:'highpass',a:.08})},
 sample(){AK.glass();setTimeout(AK.liquid,260)},
 powder(d){const T=Math.max(.7,d||0);aN({d:T,f:5200,q:.5,v:.05,a:.14});aN({d:T*.9,f:1600,q:.6,v:.02,a:.2});aG(8,T*.5,t=>aN({d:aR(.02,.05),f:aR(2500,5000),q:.8,v:.04,t:Math.max(0,t),type:'highpass'}));aN({d:.1,f:150,v:.12,t:T,type:'lowpass'})},
 /* ---- DPI ---- */
 fabric(){aN({d:.22,f:500,f1:1400,q:.6,v:.06,a:.06});aN({d:.2,f:1300,f1:520,q:.6,v:.05,a:.05,t:.2})},
 zip(){aG(26,.34,(t,k)=>aN({d:.012,f:1500+k*3700,q:3,v:.034,t:Math.max(0,t)}));aN({d:.014,f:2600,q:4,v:.05,t:.37})},
 zipfab(){AK.fabric();setTimeout(AK.zip,330)},
 shoes(){for(const t of[0,.3]){aN({d:.1,f:120,v:.19,t,type:'lowpass'});aN({d:.03,f:1700,q:1.5,v:.03,t})}aG(5,.2,t=>aN({d:.03,f:aR(2500,4500),q:1,v:.025,t}),.42)},
 helmet(){aP({f:410,p:[1,2.07,3.2],d:.13,v:.085,w:'triangle'});aN({d:.03,f:700,q:1,v:.06});aG(5,.2,t=>aN({d:.012,f:3000,q:5,v:.05,t}),.2)},
 goggles(){for(const t of[0,.13])aP({f:1900,p:[1,1.6],d:.035,v:.05,t});aN({d:.1,f:3800,q:1,v:.018,t:.03,a:.03})},
 glove(){aP({f:280,f1:820,d:.2,v:.028,w:'triangle',a:.03});aN({d:.18,f:2200,q:.8,v:.022,a:.05});aN({d:.035,f:2400,v:.12,t:.24,type:'highpass'});aP({f:700,f1:420,d:.05,v:.04,t:.24})},
 glove2(){AK.glove();setTimeout(AK.glove,330)},
 rubber(){aP({f:210,f1:520,d:.28,v:.035,w:'triangle',a:.04});aP({f:260,f1:640,d:.24,v:.03,w:'triangle',a:.04,t:.3});aN({d:.05,f:900,v:.13,t:.6,type:'lowpass'});aN({d:.03,f:1900,q:1.2,v:.06,t:.6})},
 mask(){for(const t of[0,.16])aP({f:190,f1:150,p:[1,2,3],d:.17,v:.04,w:'triangle',t});aG(3,.16,t=>aN({d:.04,f:aR(3000,5500),q:.7,v:.03,t,type:'highpass'}),.05)},
 crinkle(){aG(13,.5,t=>aN({d:aR(.015,.04),f:aR(4000,8500),q:.7,v:.05,t:Math.max(0,t),type:'highpass'}));aN({d:.4,f:900,q:.5,v:.02,a:.1})},
 blower(){aN({d:.012,f:2600,q:4,v:.05});aP({f:90,f1:250,d:1.0,v:.03,w:'triangle',a:.25});aN({d:1.15,f:1200,f1:2700,q:.5,v:.04,a:.45,t:.05})},
 flex(){aP({f:160,f1:92,p:[1,1.5],d:.3,v:.05,w:'triangle'});aN({d:.014,f:2300,q:4,v:.05,t:.28})},
 flap(){aN({d:.25,f:600,v:.09,a:.05,type:'lowpass'});aN({d:.22,f:520,v:.07,a:.05,t:.24,type:'lowpass'});aN({d:.014,f:2700,q:4,v:.055,t:.5})},
 device(){aN({d:.012,f:2800,q:4,v:.05});aP({f:2400,d:.07,v:.03,t:.08});aP({f:3200,d:.09,v:.03,t:.18})},
 /* ---- schermi e fogli ---- */
 tap(){aN({d:.03,f:260,v:.11,type:'lowpass'});aN({d:.012,f:3400,q:3,v:.028})},
 key(){aN({d:.012,f:3200,q:5,v:.05});aN({d:.025,f:500,v:.05,type:'lowpass'})},
 tick(){aN({d:.008,f:4200,q:6,v:.045})},
 sheet(){aN({d:.16,f:900,f1:2200,q:.5,v:.022,a:.05})},
 okk(){aN({d:.012,f:3000,q:5,v:.04});aP({f:1320,p:[1,2.01],d:.22,v:.022,t:.03});aP({f:1760,d:.26,v:.016,t:.12})},
 deny(){for(const t of[0,.13])aN({d:.06,f:190,v:.13,t,type:'lowpass'});aP({f:210,f1:170,d:.16,v:.03,w:'triangle'})}};
const AMAP={mv:'valve',util:'valve',vp:'valve',gnd:'clamp',tag:'paper',sifo:'paper',saf:'paper',loto:'lock',cal:'sticker',insp:'knock',smp:'sample',sg:'glass',lab:'glass',ppe:'door',lot:'drum',drum:'drum',drums:'drum',bag:'powder',seed:'powder',cat:'powder',bal:'scale',hood:'sw',pan:'tap',dcs:'key',cs:'btn',lift:'btn',estop:'estop',shower:'water'};
const APPE={tuta:'zipfab',scarpe:'shoes',casco:'helmet',occhiali:'goggles',guanti:'glove',gasdet:'device',mono:'crinkle',resp:'mask',papr:'blower',guanti2:'glove2',visiera:'flex',gchim:'rubber',grembiule:'flap'};
/* bilanciamento: i tocchi dell'interfaccia sono brevissimi e vanno alzati, gli schiocchi dei guanti abbassati */
const AV={tap:2.6,key:2.8,tick:3.2,sheet:2.6,btn:2.8,zip:2.6,shoes:2.6,pen:2.2,scale:1.7,fabric:1.7,zipfab:1.7,flap:1.7,device:1.5,deny:1.6,okk:1.4,sticker:1.6,blower:1.5,liquid:1.3,valve:1.4,glove:.7,glove2:.6};
function aPlay(k,d){if(!aCtx())return false;const f=AK[k]||AK.tap;ASMR.trim=AV[AK[k]?k:'tap']||1;try{f(d||0)}catch(e){}ASMR.trim=1;ASMR.n++;ASMR.lastK=k;return true}
function aKind(id){const k=String(id).split(':')[0];return AMAP[k]||null}
/* ---- agganci: il suono generico «click» diventa quello dell'oggetto toccato ---- */
{const sfx0=sfx,use0=gmUse,job0=typeof jobStart==='function'?jobStart:null;
 sfx=function(k){if(k==='click'||k==='valve'){if(performance.now()-ASMR.skip<45)return;if(ASMR.id){if(ASMR.fin||ASMR.done===ASMR.tok)return;ASMR.done=ASMR.tok;const kind=aKind(ASMR.id);if(kind){if(!aPlay(kind,ASMR.dur))sfx0(k);return}if(/^(mess|npc)$/.test(String(ASMR.id).split(':')[0]))return sfx0('radio')}if(!aPlay(k==='valve'?'valve':'tap'))sfx0(k);return}
  if(k==='ok'){if(!aPlay('okk'))sfx0(k);return}if(k==='deny'){if(!aPlay('deny'))sfx0(k);return}sfx0(k)};
 gmUse=function(id){ASMR.id=id;ASMR.dur=0;ASMR.tok++;try{return use0(id)}finally{ASMR.id=null}};
 if(job0)jobStart=function(id,dur,fn){if(FXS.job)return job0(id,dur,fn);const pid=ASMR.id;ASMR.id=id;ASMR.dur=dur;ASMR.tok++;try{return job0(id,dur,function(){const p2=ASMR.id;ASMR.id=id;ASMR.fin=true;try{return fn&&fn.apply(this,arguments)}finally{ASMR.id=p2;ASMR.fin=false}})}finally{ASMR.id=pid;ASMR.dur=0}};
 /* interfaccia: ogni tipo di comando ha il suo tocco */
 document.addEventListener('click',e=>{if(!aCtx()||!e.target.closest)return;const el=e.target.closest('[data-p],button,.opt,label,summary,input,select,[data-sel],#phases li');if(!el||el.closest('#hsl,#prompt'))return;const tx=(el.textContent||'').slice(0,60);let k='tap';
  if(el.dataset&&el.dataset.p)k=APPE[el.dataset.p]||'fabric';
  else if(el.matches('input[type=checkbox],input[type=radio],select')||el.closest('#spd'))k='tick';
  else if(/firm|unterschr|unterzeich|sign/i.test(tx))k='pen';
  else if(/etichett|etikett/i.test(tx))k='sticker';
  else if(el.closest('#side'))k='key';
  else if(el.closest('#brw'))k=el.matches('input')?'tick':'paper';
  else if(el.id==='tabbtn'||el.id==='cx'||el.closest('.cx'))k='sheet';
  else if(el.classList.contains('big'))k='btn';
  aPlay(k);ASMR.skip=performance.now()},true)}
window.ASMRDBG={aPlay,AK,ASMR,SFX,sfxInit};

/* ================= SUONI REGISTRATI =================
   Registrazioni vere (CC0, provenienza e licenza in assets/audio/manifest.json e LICENSES.md) al posto dei
   suoni sintetizzati, dove esiste una registrazione adatta:
     · passi su cemento e su grigliato, leva di valvola, scatto della pinza, armadietto, fusto, sacco, carta, vetro,
       cerniera della tuta, radio, sirena di allarme, porta
     · anelli guidati dallo stato dell'impianto: ventilazione del reparto, agitatori, centrifuga, pompe, sfiato di gas,
       liquido che scorre, carrello, montacarichi
   Ogni sorgente legata a un apparecchio è posizionata: volume con la distanza, più bassa da un piano all'altro,
   spostata a destra o a sinistra secondo dove guardi. Se un file manca o il browser non lo decodifica, resta il
   suono sintetizzato di prima: il gioco non resta mai muto per questo.
   Alcune registrazioni sono controfigure dichiarate (es. agitatore = impastatrice): vedi il manifest. */
const SND={buf:{},meta:{},n:0,tot:0,ok:false,busy:false,loops:{},played:{},bus:null,room:'',last:0,err:0};
function sndInit(){if(SND.busy||SND.ok)return;const c=SFX.ctx;if(!c)return;let meta={};try{meta=JSON.parse(ASSET.snd_meta||'{}')}catch(e){}SND.meta=meta;const names=Object.keys(meta).filter(k=>ASSET['snd_'+k]);SND.tot=names.length;if(!names.length)return;SND.busy=true;
 SND.bus=c.createGain();SND.bus.gain.value=1;SND.bus.connect(SFX.g);
 for(const k of names){try{const b64=ASSET['snd_'+k].split(',')[1],bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
   const done=buf=>{SND.buf[k]=buf;if(++SND.n+SND.err>=SND.tot)SND.ok=SND.n>0},fail=()=>{SND.err++;if(SND.n+SND.err>=SND.tot)SND.ok=SND.n>0};const p=c.decodeAudioData(u.buffer,done,fail);if(p&&p.catch)p.catch(()=>{})}catch(e){SND.err++}}}
/* volume e bilanciamento di una sorgente nel reparto */
function sndAt(p){if(!p)return [1,0];const dx=p.x-PL.x,dz=(p.z||0)-PL.z,fl=p.fl!=null?p.fl:PL.fl,dy=(fl-PL.fl)*4.5,d=Math.hypot(dx,dz,dy),room=FLD.loc||'prod',wall=fl>0||roomOf({x:p.x,z:p.z||0,fl})==='prod'?(room==='prod'?1:.22):1;
 return [wall*(fl===PL.fl?1:.14)/(1+d*.17+d*d*.016),sfxClamp((dx*Math.cos(PL.ry)-dz*Math.sin(PL.ry))/Math.max(2,d),-1,1)]}
function sndPlay(name,o){o=o||{};const c=SFX.ctx,b=SND.buf[name];if(!c||!b||!SFX.on||c.state!=='running')return false;const at=sndAt(o.pos),v=(o.v==null?1:o.v)*at[0];if(v<.004)return true;
 const s=c.createBufferSource(),g=c.createGain();s.buffer=b;s.playbackRate.value=o.rate||1;g.gain.value=v;let out=g;if(o.pos&&c.createStereoPanner){const pn=c.createStereoPanner();pn.pan.value=at[1];g.connect(pn);out=pn}out.connect(SND.bus);s.connect(g);
 const m=SND.meta[name],off=m&&b.duration>m[1]+.015?.02506:0;s.start(c.currentTime+(o.delay||0),off);s.onended=()=>{try{s.disconnect();g.disconnect();if(out!==g)out.disconnect()}catch(e){}};SND.played[name]=(SND.played[name]||0)+1;SND.last=performance.now();return true}
const sndPick=(base,n)=>base+'_'+(1+Math.floor(Math.random()*n));
/* anello tenuto vivo finché serve: il volume segue lo stato, la velocità di lettura segue i giri */
function sndLoop(key,name,vol,rate,pos){const c=SFX.ctx,b=SND.buf[name];if(!c||!b)return;let L=SND.loops[key];const now=c.currentTime,at=sndAt(pos),v=vol*at[0];
 if(!L){if(v<.003)return;const s=c.createBufferSource(),g=c.createGain(),pn=c.createStereoPanner?c.createStereoPanner():null;s.buffer=b;s.loop=true;const m=SND.meta[name],off=m&&b.duration>m[1]+.015?.02506:0;if(m){s.loopStart=off;s.loopEnd=off+m[1]}g.gain.value=0;s.connect(g);if(pn){g.connect(pn);pn.connect(SND.bus)}else g.connect(SND.bus);s.start(now,off+Math.random()*(m?m[1]*.8:0));L=SND.loops[key]={s,g,pn,name,q:0};SND.played[name]=(SND.played[name]||0)+1}
 L.g.gain.setTargetAtTime(v,now,.22);L.s.playbackRate.setTargetAtTime(rate||1,now,.3);if(L.pn)L.pn.pan.setTargetAtTime(pos?at[1]:0,now,.2);L.q=v<.003?L.q+1:0;L.live=1;
 if(L.q>25){try{L.s.stop();L.s.disconnect();L.g.disconnect();if(L.pn)L.pn.disconnect()}catch(e){}delete SND.loops[key]}}
function sndSync(){const c=SFX.ctx;if(!c||!SFX.on||c.state!=='running')return;const now=c.currentTime;if(now-SFX.lastSync<.12)return;SFX.lastSync=now;const act=GM.started&&!GM.over,room=FLD.loc||'spog';
 /* i suoni sintetizzati delle macchine tacciono: parlano le registrazioni */
 if(SFX.ambient)SFX.ambient.g.gain.setTargetAtTime(0,now,.3);for(const id in SFX.voices)SFX.voices[id].g.gain.setTargetAtTime(0,now,.2);
 for(const k in SND.loops)SND.loops[k].live=0;
 if(act){sndLoop('vent','vent_loop',room==='prod'?.32:room==='corr'?.16:room==='sala'?.08:.11,1,null);
  for(const id of Object.keys(E)){const v=E[id],a=sfxMachine(v),pos={x:v.x,z:v.z||0,fl:v.fl},r=sfxClamp(Number(v.rpm)||0,0,1600);
   if(a.drive>0||SND.loops['d:'+id]){const cen=v.type==='cent',nm=cen?'centrifuge_loop':v.type==='reac'||v.type==='nut'||v.type==='dry'?'agitator_loop':'pump_loop';sndLoop('d:'+id,nm,sfxClamp(a.drive,0,1)*(cen?.7:.6),cen?.7+r/2000:v.type==='reac'?.8+r/900:1,pos)}
   if(a.hiss>0||SND.loops['h:'+id])sndLoop('h:'+id,'gas_hiss',a.hiss*.9,1,pos);
   if(a.flow>0||SND.loops['f:'+id])sndLoop('f:'+id,v.type==='wb'||v.type==='dry'?'pump_loop':'liquid_flow',a.flow*.8,1,pos)}
  const roll=typeof cartHeavy==='function'&&cartHeavy()&&PL.mv>.3&&!PL.lift;if(roll||SND.loops.cart)sndLoop('cart','cart',roll?.42:0,.9+Math.min(.3,PL.mv*.12),null);
  if(PL.lift||SND.loops.lift)sndLoop('lift','lift',PL.lift?.5:0,1,null);
  /* una porta si chiude alle spalle quando cambi locale */
  const rr=PL.fl?'prod':roomOf(PL),shut=x=>x==='spog'||x==='sala'||x==='mag';if(SND.room&&rr!==SND.room&&(shut(rr)||shut(SND.room)))sndPlay('door',{v:.34});SND.room=rr}
 for(const k in SND.loops){const L=SND.loops[k];if(!L.live){L.g.gain.setTargetAtTime(0,now,.2);L.q++;if(L.q>25){try{L.s.stop();L.s.disconnect();L.g.disconnect();if(L.pn)L.pn.disconnect()}catch(e){}delete SND.loops[k]}}}}
/* ---- agganci: stessi nomi di prima, con la registrazione quando c'è ---- */
{const s0=sfx,sync0=sfxSync,init0=sfxInit;
 const ONE={valve:['valve_turn',.9],radio:['radio_squelch_2',.6],alarm:['alarm',.75]};
 sfx=function(k){if(SND.ok&&SFX.on&&SFX.ctx&&SFX.ctx.state==='running'){const now=performance.now();
   if(k==='step'||k==='stepm'){if(SFX.last[k]&&now-SFX.last[k]<65)return;SFX.last[k]=now;if(sndPlay(sndPick(k==='step'?'step_concrete':'step_metal',4),{v:k==='step'?.62:.52,rate:.94+Math.random()*.12}))return}
   else if(ONE[k]&&SND.buf[ONE[k][0]]&&!(k==='valve'&&typeof ASMR!=='undefined'&&ASMR.id)){if(SFX.last[k]&&now-SFX.last[k]<(k==='alarm'?1400:65))return;SFX.last[k]=now;if(sndPlay(ONE[k][0],{v:ONE[k][1],rate:k==='valve'?.95+Math.random()*.1:1}))return}}
  s0(k)};
 sfxSync=function(){if(!SND.ok){sync0();return}sndSync()};
 sfxInit=function(){init0();try{sndInit()}catch(e){}}}
if(typeof aPlay==='function'){const a0=aPlay,MAP={valve:['valve_turn',.9],clamp:['clamp',.95],door:['locker',.7],drum:['drum_set',.75],powder:['bag_rustle',.75],paper:['paper',.6],sheet:['paper',.5],glass:['glass',.55],zipfab:['zipper_cloth',.65],zip:['zipper_cloth',.6]};
 aPlay=function(k,d){const m=MAP[k];if(m&&SND.ok&&sndPlay(m[0],{v:m[1],rate:.96+Math.random()*.08})){if(typeof ASMR!=='undefined'){ASMR.n++;ASMR.lastK=k}return true}return a0(k,d)}}
window.SNDDBG={SND,sndPlay,sndInit,SFX,toggle:()=>sfxToggle()};

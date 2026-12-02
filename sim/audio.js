/* ================= SUONI (sintetizzati, nessun file) ================= */
const SFX={on:true,ctx:null,g:null,hum:null};
function sfxInit(){if(SFX.ctx)return;try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;SFX.ctx=new C();SFX.g=SFX.ctx.createGain();SFX.g.gain.value=.5;SFX.g.connect(SFX.ctx.destination);
 // rumore di fondo del reparto: ventilazione e motori
 const n=SFX.ctx.createBufferSource(),b=SFX.ctx.createBuffer(1,SFX.ctx.sampleRate*2,SFX.ctx.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){l=l*.985+(Math.random()*2-1)*.015;d[i]=l*6}n.buffer=b;n.loop=true;const f=SFX.ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=420;const g=SFX.ctx.createGain();g.gain.value=.16;n.connect(f);f.connect(g);g.connect(SFX.g);n.start();SFX.hum=g}catch(e){}}
function tone(f,d,type,v,slide,delay){const c=SFX.ctx;if(!c||!SFX.on)return;const t0=c.currentTime+(delay||0),o=c.createOscillator(),g=c.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t0);if(slide)o.frequency.exponentialRampToValueAtTime(slide,t0+d);g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(v||.2,t0+.012);g.gain.exponentialRampToValueAtTime(.0008,t0+d);o.connect(g);g.connect(SFX.g);o.start(t0);o.stop(t0+d+.05)}
function noise(d,fq,v,q){const c=SFX.ctx;if(!c||!SFX.on)return;const s=c.createBufferSource(),b=c.createBuffer(1,Math.ceil(c.sampleRate*d),c.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*(1-i/a.length);s.buffer=b;const f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=fq;f.Q.value=q||1;const g=c.createGain();g.gain.value=v||.2;s.connect(f);f.connect(g);g.connect(SFX.g);s.start()}
let sfxLast={};
function sfx(k){if(!SFX.ctx||!SFX.on)return;const now=performance.now();if(sfxLast[k]&&now-sfxLast[k]<(k==='alarm'?1500:60))return;sfxLast[k]=now;
 if(k==='step')noise(.07,260,.1,1.2);else if(k==='stepm'){noise(.06,900,.09,3);tone(180,.08,'triangle',.03)}else if(k==='click')tone(880,.05,'square',.04);
 else if(k==='valve'){noise(.25,1800,.08,2);tone(140,.12,'triangle',.06)}else if(k==='ok'){tone(660,.1,'sine',.1);tone(990,.16,'sine',.1,null,.09)}else if(k==='deny'){tone(200,.18,'sawtooth',.07,150)}
 else if(k==='alarm'){for(let i=0;i<3;i++)tone(960,.16,'square',.07,null,i*.24)}else if(k==='dev'){tone(520,.14,'triangle',.1);tone(390,.22,'triangle',.1,null,.14)}
 else if(k==='radio'){noise(.12,2400,.07,4);tone(1200,.06,'sine',.05,null,.1)}else if(k==='lift'){tone(70,2.2,'sawtooth',.05,90)}}

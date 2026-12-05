/* Mixer and voice logic (Node, no audio device).  node sim/test/regression-audio.js
   Covers the pure functions of sim/audio.js (distance attenuation, walls/floors, ambience zones, ducking, user mix and its
   persistence, voice-line codes and lookup) and the consistency of the shipped synthetic voice lines (assets/voice).
   The Web Audio graph itself is checked in the browser gate (sim/test/e2e/audio.js). Nothing here can say how it sounds. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const A=require('../audio.js'),ROOT=path.join(__dirname,'..','..'),rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
let n=0;const ok=(c,m)=>{n++;assert.ok(c,m)};

/* ---- distance: inverse model, monotonic, 1 at the reference distance, never negative ---- */
{let prev=2;for(let d=0;d<=80;d+=.5){const g=A.mxDist(d);ok(g<=prev+1e-12&&g>0&&g<=1,'attenuation falls with distance at '+d);prev=g}
 ok(A.mxDist(0)===1&&A.mxDist(A.MXD.ref)===1,'full level inside the reference distance');
 ok(Math.abs(A.mxDist(10)-A.MXD.ref/(A.MXD.ref+A.MXD.roll*(10-A.MXD.ref)))<1e-12,'matches the PannerNode inverse model');
 ok(A.mxDist(20)<A.mxDist(5)/2,'twenty metres is clearly quieter than five');
 ok(A.mxDist3({x:0,z:0,fl:0},{x:0,z:0,fl:1})===A.MXD.floor,'a floor is 4.5 m of distance');
 ok(A.mxDist(NaN)===1&&A.mxDist(undefined)===1,'bad input does not produce NaN')}

/* ---- zone selection by position and floor: roomOf() is taken from the game source ---- */
const roomOf=new Function(rd('sim/world.js').match(/^function roomOf\(p\)\{[^\n]*\}$/m)[0]+';return roomOf')();
{const at=(x,z,fl)=>roomOf({x,z,fl});
 ok(at(-10,2,0)==='prod'&&at(10,2,0)==='prod','production hall');ok(at(7,10,0)==='sala','control room');ok(at(15.4,10.4,0)==='spog','changing room (start position)');
 ok(at(0,10,0)==='lab','lab');ok(at(-8,10,0)==='mag','store');ok(at(0,6,0)==='corr','corridor');ok(at(7,10,2)==='prod','any upper floor counts as the hall');
 const z=(x,zz,fl)=>A.mxZone(roomOf({x,z:zz,fl}),fl);
 ok(z(-10,2,0)===A.MXZ.prod&&z(7,10,0)===A.MXZ.sala&&z(7,10,2)===A.MXZ.prod,'zones follow position and floor');
 ok(A.MXZ.sala.v<A.MXZ.corr.v&&A.MXZ.corr.v<A.MXZ.prod.v,'control room quieter than corridor, corridor quieter than hall');
 ok(Object.values(A.MXZ).every(q=>q.v>=0&&q.r>=0&&q.lp>=1000),'zone table is sane');
 ok(Object.keys(A.MXZ).every(k=>A.mxZone(k,0)===A.MXZ[k]),'every room has a zone');ok(A.mxZone('unknown',0)===A.MXZ.corr,'unknown room falls back to corridor')}

/* ---- walls and floors ---- */
{const same=A.mxOcc('prod',0,'prod',0);ok(same.g===1&&same.lp>=16000,'no wall in the same room');
 const o1=A.mxOcc('prod',1,'prod',0),o2=A.mxOcc('prod',2,'prod',0);ok(same.g>o1.g&&o1.g>o2.g,'every floor between attenuates more');ok(same.lp>o1.lp&&o1.lp>=o2.lp,'and muffles more');
 const door=A.mxOcc('prod',0,'corr',0),wall=A.mxOcc('prod',0,'sala',0);ok(door.g>wall.g&&door.lp>wall.lp,'a corridor opening to the hall is leakier than a closed room');
 ok(A.mxOcc('prod',0,'sala',0).g===A.mxOcc('sala',0,'prod',0).g,'symmetric');
 ok(A.mxOcc('lab',0,'sala',0).g<1,'wall between two small rooms');
 /* equipment on an upper floor heard from the control room is much quieter than the same unit heard in the hall */
 const heard=(sFl,lRoom,lFl,d)=>A.mxDist(d)*A.mxOcc('prod',sFl,lRoom,lFl).g;
 ok(heard(2,'sala',0,12)<heard(0,'prod',0,12)/5,'running unit on floor 2 is heard faintly from the control room');
 /* combined with distance the level never rises when moving away through the same walls */
 let prev=9;for(let d=0;d<50;d+=1){const v=heard(0,'corr',0,d);ok(v<=prev,'monotonic with walls');prev=v}}

/* ---- ducking and reduced intensity ---- */
{const on=A.mxDuck(true,false),off=A.mxDuck(false,false),red=A.mxDuck(true,true);ok(off.sfx===1&&off.amb===1,'no ducking without a voice');
 ok(on.sfx<1&&on.amb<on.sfx,'voice ducks ambience more than effects');ok(red.sfx<on.sfx&&red.amb<on.amb,'reduced intensity ducks deeper')}
{const base=A.mxScale(A.mxClean({})),red=A.mxScale(A.mxClean({reduced:true}));ok(red.sfx<base.sfx&&red.amb<base.amb&&red.alarm<base.alarm&&red.step<base.step,'reduced intensity lowers peaks and machinery');ok(red.voice===base.voice,'voices keep their level')}

/* ---- user mix: clamping and persistence (the real mxLoad/mxSave of sounds.js run against a fake localStorage) ---- */
{const c=A.mxClean({sfx:9,amb:-3,voice:'x',reduced:'yes'});ok(c.sfx===1.5&&c.amb===0&&c.voice===1&&c.reduced===false,'values are clamped, junk falls back to defaults, reduced must be a real boolean');
 ok(A.mxClean(null).sfx===1&&A.mxClean(undefined).reduced===false,'defaults');
 const m={sfx:.4,amb:.8,voice:1.2,reduced:true};ok(JSON.stringify(A.mxUnpack(A.mxPack(m)))===JSON.stringify(m),'round trip');ok(A.mxUnpack('{broken').sfx===1&&A.mxUnpack(null).voice===1,'corrupt storage gives defaults');
 const src=rd('sim/sounds.js'),fn=n=>src.match(new RegExp('^function '+n+'\\(\\)\\{[^\\n]*\\}$','m'))[0];
 const store={},sb={localStorage:{getItem:k=>(k in store?store[k]:null),setItem:(k,v)=>{store[k]=String(v)}},mxUnpack:A.mxUnpack,mxPack:A.mxPack,mxClean:A.mxClean,MX:{s:A.mxClean({sfx:.3,amb:.6,voice:.9,reduced:true})}};
 vm.createContext(sb);vm.runInContext(fn('mxLoad')+';'+fn('mxSave'),sb);
 ok(vm.runInContext('mxLoad()',sb).sfx===1,'nothing stored yet: defaults');vm.runInContext('mxSave()',sb);ok(store['bio-mix-v1']&&JSON.parse(store['bio-mix-v1']).amb===.6,'saved under bio-mix-v1');
 const back=vm.runInContext('mxLoad()',sb);ok(back.sfx===.3&&back.amb===.6&&back.voice===.9&&back.reduced===true,'settings survive a reload');
 sb.localStorage={getItem(){throw new Error('blocked')},setItem(){throw new Error('blocked')}};ok(vm.runInContext('mxLoad()',sb).sfx===1,'blocked storage does not break');vm.runInContext('mxSave()',sb)}

/* ---- voice lines: codes, lookup, shipped files ---- */
const L=require('../../tools/voice/lines.js');
{ok(A.vxCode('Hallo, Alex hier.')===L.vxCode('Hallo, Alex hier.'),'runtime and generator use the same hash');ok(A.vxCode('B3 · Hallo')===A.vxCode('Hallo'),'step prefix is not spoken and not part of the code');
 ok(A.vxCode('Hallo  \n du')===A.vxCode('Hallo du')&&A.vxCode('Hallo')!==A.vxCode('Hallo!'),'whitespace is normalised, text is not');ok(/^v[0-9a-f]{8}$/.test(A.vxCode('x')),'code format');
 const rec={a:'blob:1'},assets={voice_a:'data:x',voice_b:'data:y'};ok(A.vxLookup('a',rec,assets)==='blob:1','user recording beats the built-in clip');ok(A.vxLookup('b',rec,assets)==='data:y','built-in clip');const as2={voice_el_b:'data:el',voice_b:'data:piper',voice_el_d:'data:el2'};ok(A.vxLookup('b',null,as2)==='data:el'&&A.vxLookup('b',{b:'blob:u'},as2)==='blob:u'&&A.vxLookup('d',null,as2)==='data:el2','order: user upload, then el/ files, then built-in Piper');ok(A.vxLookup('c',rec,assets)===null&&A.vxLookup('c',null,null)===null,'no clip: null (the device voice takes over)')}
{const dir=path.join(ROOT,'assets','voice'),M=JSON.parse(rd('assets/voice/manifest.json'));
 ok(/synthetic/i.test(M.note)&&/not a recording/i.test(M.note),'manifest says the voice is synthetic');ok(M.model&&/CC0/.test(M.model.licence)&&M.model.sha256,'model licence and checksum recorded');
 ok(M.totals.bytes<4*1024*1024,'voice lines stay below 4 MB ('+M.totals.bytes+' bytes)');
 let bytes=0;const seen=new Set();for(const e of M.lines){const f=path.join(dir,e.code+'.mp3');ok(fs.existsSync(f),'file for '+e.code);const b=fs.readFileSync(f);bytes+=b.length;
  ok(b.length===e.bytes&&crypto.createHash('sha256').update(b).digest('hex')===e.sha256,'checksum of '+e.code);ok(!seen.has(e.code),'unique code '+e.code);seen.add(e.code);ok(['alex','radio','pa'].includes(e.kind),'kind of '+e.code);ok(e.seconds>.5&&e.seconds<40,'plausible length of '+e.code)}
 ok(bytes===M.totals.bytes,'total matches');
 ok(fs.readdirSync(dir).filter(f=>/\.mp3$/.test(f)).every(f=>seen.has(f.replace('.mp3',''))),'no mp3 without a manifest entry');
 const lic=rd('assets/voice/LICENSES.md');ok(/synthetic voice \(TTS\)/i.test(lic)&&/Thorsten/.test(lic)&&/CC0/.test(lic),'voice licence file names the synthetic voice and its licence');
 /* the lines the game speaks today: colleague codes must match their current German text exactly; coverage of the others is reported */
 const cur=L.collect(),by=new Map(M.lines.map(e=>[e.code,e]));let have=0;const miss=[];
 for(const l of cur){const e=by.get(l.code);if(e){have++;if(!/^v[0-9a-f]{8}$/.test(l.code))ok(e.text===l.text,'recording of '+l.code+' was made for another sentence: run node tools/voice/gen.js --force')}else miss.push(l)}
 console.log('   voice coverage: '+have+'/'+cur.length+' lines of the guided demo path have a recording'+(miss.length?'; without: '+miss.slice(0,3).map(l=>l.code).join(',')+(miss.length>3?' ...':'')+' (device voice is used for those)':''));
 ok(have/cur.length>=.8,'at least 80 % of the demo-path lines have a recording (run node tools/voice/gen.js)')}
/* the engine must find these lines: the built-in clip lookup uses ASSET.voice_<code> and the manifest kind (build.js) */
{const b=rd('build.js');ok(/assets\.voice_meta=/.test(b)&&/assets\['voice_el_'\+m\[1\]\]/.test(b)&&/assets\['voice_'\+m\[1\]\]/.test(b),'build.js embeds voice clips and their kinds')}

console.log('Audio mixer: distance, walls/floors, zones, ducking, user mix, voice lookup and shipped lines: PASS ('+n+' checks)');

/* Voice lifecycle drives the mixer even when the renderer is stalled. */
{const v=rd('sim/voices.js'),f=v.slice(v.indexOf('function vxDuck('),v.indexOf('/* o: {code, kind:'));
 const fixture=`const SFX={ctx:{currentTime:1}},events=[];const VX={cur:{g:{gain:{cancelScheduledValues(){},setTargetAtTime(){}}},src:{stop(){}}}};const mxDuckSet=x=>events.push(x),vxEmit=()=>{};`;
 vm.runInNewContext(fixture+f+`vxDuck(true);vxStop(true);assert.deepEqual(events,[true,false]);assert.equal(VX.cur,null);`,{assert});
 ok(v.includes('VX.cur=me;vxDuck(true)')&&v.includes("VX.cur=null;vxDuck(false);vxEmit('end',me,'ended')"),'voice start and natural end update mixer directly');}

/* The browser diagnostic must fail on stale AudioParams or a missing running source. */
{const {hoodSample,hoodSilent}=require('./e2e/audio-state');
 const frame=(room,patch={})=>({state:'running',room,zone:room,loops:{'f:WB1':{spatial:true,panner:'HRTF',dist:room==='prod'?3.35:7.43,wall:room==='prod'?1:.55,lp:room==='prod'?18000:2600,gain:.176,...patch}}});
 const near=frame('prod'),mid=frame('corr');
 ok(hoodSample(near,'prod')&&hoodSample(mid,'corr',near),'settled same-room and corridor graph accepted');
 ok(!hoodSample(frame('corr',{wall:1,lp:18000}),'corr',near),'stale graph rejected even after zone change');
 ok(!hoodSample({...mid,loops:{}},'corr',near),'missing running loop rejected');
 ok(!hoodSample(frame('corr',{wall:0}),'corr',near),'zero wall factor cannot bypass attenuation check');
 ok(!hoodSample(frame('corr',{gain:0}),'corr',near),'muted running source rejected');
 ok(!hoodSample(frame('corr',{dist:2}),'corr',near),'wrong distance rejected');
 ok(!hoodSilent(mid)&&hoodSilent(frame('corr',{gain:.01}))&&hoodSilent({...mid,loops:{}}),'only silent or released loop passes stop');
 ok(!hoodSilent({...mid,state:'suspended'})&&!hoodSilent({state:'running'}),'missing or suspended graph cannot prove silence');
 console.log('Audio spatial diagnostic settlement: PASS (8 checks)');}

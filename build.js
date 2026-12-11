#!/usr/bin/env node
/* Assembla i moduli di sim/ in file unici.
   node build.js
   → index.html            three.js incluso: un solo file, funziona offline e in intranet
   → index-cdn.html        three.js da CDN (file più leggero)                                  */
const fs=require('fs'),path=require('path');
const D=path.join(__dirname,'sim'),V=path.join(__dirname,'vendor');
const MODS=[['I18N','i18n.js'],['I18N2','i18n2.js'],['ENGINE','engine.js'],['STEPS','steps.js'],['DCS','dcs.js'],['GUIDE','guide.js'],
 ['FIELD','field.js'],['CART','cart.js'],['PLANT','plant.js'],['CREW','crew.js'],['EVENTS','events.js'],['INSPECTOR','inspector.js'],['MANUAL','manual.js'],['UI','ui.js'],['SAVE','save.js'],['GAME','game.js'],['ASSESS','assess.js'],['DEBRIEF','debrief.js'],['SCENE','scene.js'],['WORLD','world.js'],['AUDIO','audio.js'],['TRAINING','training.js'],['SHIFT','shift.js'],['SAFETY','safety.js'],['GEAR','gear.js'],['FX','fx.js'],['CHARS','chars.js'],['DECOR','decor.js'],['VOICES','voices.js'],['ASMR','asmr.js'],['GTA','gta.js'],['NAV','nav.js'],['GFX','gfx.js'],['ART','art.js'],['ART_SHELL','art-shell.js'],['ART_EQUIP','art-equip.js'],['CORP','corp.js'],['HANDS','hands.js'],['HUD','hud.js'],['SOUNDS','sounds.js'],['PERF','perf.js'],['UX','ux.js'],['PROGRESS','progress.js'],['LESSON','lesson.js'],['DEVTRAIN','deviation.js'],['INTERACT','interact.js'],['PLANTUI','plantui.js'],['GTA_CSS','gta.css'],['ACADEMY_CSS','academy.css'],['UX_CSS','ux.css'],['COACH','coach.js'],['TEACH','teach.js'],['PLANT_CSS','plant.css'],['LEARN_CSS','learn.css'],['TABLET_CSS','tablet.css'],['CARDS_CSS','cards.css'],['BUS','bus.js'],['LIFECYCLE','lifecycle.js'],['ART_SPOG','art-spog.js'],['ART_HALL','art-hall.js'],['ART_ROOMS','art-rooms.js'],['ART_HALL_MX','art-hall-machinery.js'],['ART_REACTOR','art-reactor.js'],['ART_REACTOR_MOUNT','art-reactor-mount.js'],['VO','vo.js'],['CRITERIA','criteria.js'],['WB101','wb101.js'],['WB101_TEXT','wb101-text.js'],['WB101_RUN','wb101-run.js'],['WB101_UI','wb101-ui.js'],['ART_WB101','art-wb101.js'],['ART_KIT','art-kit.js'],['CAMPUS','campus-world.js'],['WB101_WORLD','wb101-world.js'],['WB101_GAME','wb101-game.js'],['WB101_AUDIO','wb101-audio.js'],['WB101_CHARS','wb101-chars.js'],['WB101_ACADEMY','wb101-academy.js'],['WB101_CSS','wb101.css'],['BIO_ICONS','bio-icons.js'],['BIO_UI','bio-ui.js'],['TABLET_OS','tablet-os.js'],['TABLET_OS_CSS','tablet-os.css'],['PERFDIAG','perfdiag.js']];
let h=fs.readFileSync(path.join(D,'shell.html'),'utf8');
/* Build-Kennung: Commit, auf dem der Build beruht, und Zeitpunkt (sichtbar im Titelbildschirm, für Vorschau und Release) */
/* With uncommitted changes the commit alone does not identify the content: append "+" and a hash of the sources and assets. */
const BUILD=(()=>{let c='lokal';const cp=require('child_process');try{c=cp.execSync('git rev-parse --short HEAD',{cwd:__dirname,encoding:'utf8'}).trim();
 const dirty=cp.execSync('git status --porcelain -- sim assets build.js',{cwd:__dirname,encoding:'utf8'}).trim();
 if(dirty){const hs=require('crypto').createHash('sha256');const walk=d=>{for(const f of fs.readdirSync(d,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)){const p=path.join(d,f.name);if(f.isDirectory()){if(f.name!=='test'&&f.name!=='dev')walk(p)}else{hs.update(f.name);hs.update(fs.readFileSync(p))}}};
  walk(path.join(__dirname,'sim'));if(fs.existsSync(path.join(__dirname,'assets')))walk(path.join(__dirname,'assets'));hs.update(fs.readFileSync(__filename));c+='+'+hs.digest('hex').slice(0,7)}}catch(e){}
 return {commit:c,at:new Date().toISOString().slice(0,16).replace('T',' ')+' UTC'}})();
h=h.replace('<head>','<head>\n<meta name="bio-build" content="'+BUILD.commit+' '+BUILD.at+'">');
/* risorse grafiche CC0 (assets/LICENSE.md) incorporate nel file */
const AD=path.join(__dirname,'assets'),MIME={jpg:'image/jpeg',png:'image/png',webp:'image/webp',hdr:'application/octet-stream',bin:'application/octet-stream'};
const assets={};for(const f of fs.readdirSync(AD)){const e=f.split('.').pop();if(!MIME[e])continue;assets[f.replace(/\.[^.]+$/,'')]='data:'+MIME[e]+';base64,'+fs.readFileSync(path.join(AD,f)).toString('base64')}
/* changing-room Tripo GLBs: replaced by the procedural room (sim/art-spog.js SPOG_TRIPO=false), not shipped unless BIO_SPOG_TRIPO=1 (-1.3 MB) */
const PSKIP=process.env.BIO_SPOG_TRIPO==='1'?{dcsconsole:1}:{dcsconsole:1,lockers:1,bench:1,ppestation:1,cart:1};  /* cart.glb: no reference in sim/ (the cart is built procedurally) */
/* exterior campus (sim/campus-world.js, on by default; ?campus=0 switches it off at run time): the site seen through the glazing of Bau 3 and round the
   overview. campus.json (3 kB: viewpoints, openings, colliders) is in every build. campus.glb (1.3 MB) is a file next to index.html / index-cdn.html
   (assets/world/campus.glb?v=<content hash>, fetched while the world is built; tools/preview/publish.js copies it). index-offline.html has no
   file next to it: without the GLB it says 'not in this build' and keeps the translucent glazing and the first outdoor props.
   BIO_CAMPUS_EMBED=1 embeds the GLB in all three outputs (+1.8 MB of base64 each): one file for a USB stick, or a page for a host that
   cannot serve the file yet. BIO_CAMPUS=0 leaves the campus out of every build. */
const WCAMPUS=process.env.BIO_CAMPUS!=='0'&&fs.existsSync(path.join(AD,'world','campus.glb'))&&fs.existsSync(path.join(AD,'world','campus.json'));
if(WCAMPUS){assets.world_campus_json=fs.readFileSync(path.join(AD,'world','campus.json'),'utf8');if(process.env.BIO_CAMPUS_EMBED==='1')assets.world_campus='data:model/gltf-binary;base64,'+fs.readFileSync(path.join(AD,'world','campus.glb')).toString('base64')}
/* material kit (sim/art-kit.js): assets/env/kit_*.webp, made by tools/env/make_textures.py */
{const ED=path.join(AD,'env');if(fs.existsSync(ED))for(const f of fs.readdirSync(ED))if(/^kit_.*\.webp$/.test(f))assets[f.replace('.webp','')]='data:image/webp;base64,'+fs.readFileSync(path.join(ED,f)).toString('base64')}
const PD=path.join(AD,'props');if(fs.existsSync(PD))for(const f of fs.readdirSync(PD))if(f.endsWith('.glb')&&!PSKIP[f.replace('.glb','')])assets['prop_'+f.replace('.glb','')]='data:model/gltf-binary;base64,'+fs.readFileSync(path.join(PD,f)).toString('base64');
/* reactor GLB variants (assets/machinery/, opt-in ?rxglb=1, sim/art-reactor-mount.js): index.html / index-cdn.html only carry the file URL (fetched on demand); index-offline.html embeds them only when built with BIO_RXGLB=1 */
const MCH=[['mach_reactor_hy1','reactor-hy1.glb'],['mach_reactor_gl','reactor-gl.glb']];
if(process.env.BIO_RXGLB==='1')for(const [k,f] of MCH){const F=path.join(AD,'machinery',f);if(fs.existsSync(F))assets[k]='data:model/gltf-binary;base64,'+fs.readFileSync(F).toString('base64')}
for(const c of['operator','labcoat','alex','alex_mpfb']){const GLB=path.join(AD,'characters',c+'.glb');if(fs.existsSync(GLB))assets['char_'+c]='data:model/gltf-binary;base64,'+fs.readFileSync(GLB).toString('base64')}
if(fs.existsSync(path.join(AD,'characters','alex_mpfb.ready')))assets.char_alex_default='mpfb';
/* character system 2 (sim/chars.js): assets/characters/rbx-<id>.glb, clips-<f|m>.json (index) and clips-<f|m>.bin (int16 keys) */
{const CD=path.join(AD,'characters');for(const f of fs.existsSync(CD)?fs.readdirSync(CD):[]){let m;const b=()=>fs.readFileSync(path.join(CD,f)).toString('base64');
 if((m=f.match(/^rbx-([a-z0-9]+)\.glb$/)))assets['rbx_'+m[1]]='data:model/gltf-binary;base64,'+b();else if((m=f.match(/^clips-([a-z])\.json$/)))assets['rbx_clips_'+m[1]]=fs.readFileSync(path.join(CD,f),'utf8');else if((m=f.match(/^clips-([a-z])\.bin$/)))assets['rbx_clips_'+m[1]+'_bin']='data:application/octet-stream;base64,'+b()}}
for(const [k,f] of[['char_alex_clips','alex_clips.json'],['char_alex_mpfb_clips','alex_mpfb_clips.json']]){const CJ=path.join(AD,'characters',f);if(fs.existsSync(CJ))assets[k]=fs.readFileSync(CJ,'utf8')}/* Alex gesture clips (retargeted, upper body) used by sim/wb101-chars.js */
{const VD=path.join(AD,'voice'),MT={mp3:'audio/mpeg',ogg:'audio/ogg',m4a:'audio/mp4',wav:'audio/wav',webm:'audio/webm'};/* the male Piper TTS clips (assets/voice/<code>.mp3) are off at runtime (VXCFG.piper=false, sim/voices.js: Alex is female, cast voices only),
 so they are not shipped: 3.5 MB less to download and parse, and no male take in the release. BIO_PIPER=1 node build.js embeds them again. */
 if(fs.existsSync(VD)&&process.env.BIO_PIPER==='1')for(const f of fs.readdirSync(VD)){const m=f.match(/^([a-z0-9_]+)\.(mp3|ogg|m4a|wav|webm)$/);if(m)assets['voice_'+m[1]]='data:'+MT[m[2]]+';base64,'+fs.readFileSync(path.join(VD,f)).toString('base64')}
 /* premium voice files (assets/voice/el/<code>.mp3, e.g. ElevenLabs): looked up before the built-in Piper files, see vxLookup in sim/audio.js */
 {const ED=path.join(VD,'el');if(fs.existsSync(ED))for(const f of fs.readdirSync(ED)){const m=f.match(/^([a-z0-9_]+)\.(mp3|ogg|m4a|wav|webm)$/);if(m)assets['voice_el_'+m[1]]='data:'+MT[m[2]]+';base64,'+fs.readFileSync(path.join(ED,f)).toString('base64')}
  /* cast recordings: kind, length and character of every line (assets/voice/el/manifest.json), used for subtitle timing and speaker identity */
  const EM=path.join(ED,'manifest.json');if(fs.existsSync(EM)){const em={};for(const [code,e] of Object.entries(JSON.parse(fs.readFileSync(EM,'utf8')).lines||{}))if(assets['voice_el_'+code])em[code]=[e.kind==='near'?'alex':e.kind,e.seconds,e.character].concat(Array.isArray(e.words)&&e.words.length?[e.words]:[]);assets.voice_el_meta=JSON.stringify(em)}}
 /* kind (alex/radio/pa) and length of every synthetic voice line: assets/voice/manifest.json */
 if(fs.existsSync(path.join(VD,'manifest.json'))){const vm={};for(const e of JSON.parse(fs.readFileSync(path.join(VD,'manifest.json'),'utf8')).lines)if(assets['voice_'+e.code])vm[e.code]=[e.kind,e.seconds];assets.voice_meta=JSON.stringify(vm)}}
/* suoni registrati CC0 (assets/audio/manifest.json, LICENSES.md): solo quelli che il gioco usa davvero */
{const SKIP={button:1},meta={};for(const SD of [path.join(AD,'audio'),path.join(AD,'sfx-wb101')])if(fs.existsSync(path.join(SD,'manifest.json'))){for(const e of JSON.parse(fs.readFileSync(path.join(SD,'manifest.json'),'utf8'))){const f=path.join(SD,e.file);if(SKIP[e.name]||!fs.existsSync(f))continue;assets['snd_'+e.name]='data:audio/mpeg;base64,'+fs.readFileSync(f).toString('base64');meta[e.name]=[e.kind,e.seconds]}}if(Object.keys(meta).length)assets.snd_meta=JSON.stringify(meta)}/* assets/sfx-wb101: WB-101 station sounds (Scenario ElevenLabs SFX v3, processed), own manifest */
/* Assets as separate ~1.5 MB <script> chunks before the game code: each chunk runs as soon as it has arrived (parsing overlaps the
   download instead of waiting for one 15 MB script) and moves a real progress bar in #load (share of bytes already parsed).
   The game still reads one global ASSET object. */
const h0=h;
function emit(assets){let h=h0;
 const CH=1.5*1048576,keys=Object.keys(assets),chunks=[];let cur={},n=0;
 for(const k of keys){cur[k]=assets[k];n+=assets[k].length;if(n>=CH){chunks.push(cur);cur={};n=0}}if(Object.keys(cur).length)chunks.push(cur);
 const tot=chunks.reduce((a,c)=>a+JSON.stringify(c).length,0);let done=0;
 /* boot lifecycle (owner 2026-12-11): sim/boot.js defines __boot / __lp before any other script; the bar is the share of bytes really
    parsed, the label says what is being loaded (counted per kind of file), then what the start-up is doing (sim/boot.js __boot.run) */
 const kind=v=>/^data:image\//.test(v)?'img':/^data:model\/gltf/.test(v)?'glb':/^data:audio\//.test(v)?'snd':'dat',NAME={img:'Texturen und Bilder',glb:'3D-Modelle',chr:'Figuren',snd:'Töne',dat:'Daten'};
 const nAll=keys.length;let nDone=0;
 const lp='<script>window.__BA={};\n'+fs.readFileSync(path.join(D,'boot.js'),'utf8').replace(/<\/script/gi,'<\\/script')+'\n__lp(2,"3D-Engine wird geladen");</script>\n';
 const parts=chunks.map(c=>{const j=JSON.stringify(c);done+=j.length;const p=Math.round(5+83*done/tot);const ks=Object.keys(c);nDone+=ks.length;
  const cnt={};for(const k of ks){const t=/^(char_|rbx_)/.test(k)?'chr':kind(String(c[k]));cnt[t]=(cnt[t]||0)+1}
  const what=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]).map(t=>NAME[t]).join(', ');
  return `<script>Object.assign(__BA,${j});__lp(${p},${JSON.stringify(what+' geladen')},${JSON.stringify('Datei '+nDone+' von '+nAll)});</script>`});
 const tail=`<script>__lp(90,'Programm wird gestartet','Simulation, Bedienung und Training');</script>\n`;
 const at=h.indexOf('<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js');if(at<0)throw new Error('three.js tag not found');
 const main=h.indexOf('<script>',at+1);if(main<0)throw new Error('main script not found');
 h=h.slice(0,at)+lp+h.slice(at,main)+parts.join('\n')+'\n'+tail+h.slice(main);
 h=h.split('/*ASSETS*/').join('const ASSET=window.__BA;');
 for(const [k,f] of MODS){const p=path.join(D,f);const src=fs.readFileSync(p,'utf8');
  if(!h.includes('/*'+k+'*/'))throw new Error('segnaposto mancante: '+k);h=h.split('/*'+k+'*/').join(src)}
 const inl=f=>'<script>\n'+fs.readFileSync(path.join(V,f),'utf8').replace(/<\/script/gi,'<\\/script')+'\n</script>';
 const off=h.replace(/<script src="[^"]*three\.min\.js"><\/script>/,()=>'<!-- three.js r128 · licenza MIT · vendor/LICENSE-three.txt -->\n'+inl('three.min.js'))
  .replace(/<script src="[^"]*OrbitControls\.js"><\/script>/,()=>inl('OrbitControls.js'))
  .replace(/<script src="[^"]*RoomEnvironment\.js"><\/script>/,()=>inl('RoomEnvironment.js'))
  .replace(/<script src="[^"]*RGBELoader\.js"><\/script>/,()=>inl('RGBELoader.js'))
  .replace(/<script src="[^"]*GLTFLoader\.js"><\/script>/,()=>inl('GLTFLoader.js'))
  .replace(/<script src="[^"]*SkeletonUtils\.js"><\/script>/,()=>inl('SkeletonUtils.js'))
  .replace(/<script src="[^"]*CopyShader\.js"><\/script>/,()=>inl('CopyShader.js'))
  .replace(/<script src="[^"]*LuminosityHighPassShader\.js"><\/script>/,()=>inl('LuminosityHighPassShader.js'))
  .replace(/<script src="[^"]*FXAAShader\.js"><\/script>/,()=>inl('FXAAShader.js'))
  .replace(/<script src="[^"]*EffectComposer\.js"><\/script>/,()=>inl('EffectComposer.js'))
  .replace(/<script src="[^"]*ShaderPass\.js"><\/script>/,()=>inl('ShaderPass.js'))
  .replace(/<script src="[^"]*UnrealBloomPass\.js"><\/script>/,()=>inl('UnrealBloomPass.js'));
 if(/<script src=/.test(off))throw new Error('script esterni rimasti nella build offline');
 /* controllo di sintassi dello script principale */
 const m=h.match(/<script>\s*\{[\s\S]*\}\s*<\/script>\s*<\/body>/);
 if(m){const js=m[0].replace(/^<script>/,'').replace(/<\/script>\s*<\/body>$/,'');try{new Function(js)}catch(e){console.error('ERRORE DI SINTASSI:',e.stack||e.message);try{new(require('vm').Script)(js,{filename:'simulator-bundle.js'})}catch(v){console.error('VM PARSER:',v.stack||v.message)}process.exit(1)}}
 return {cdn:h,off}}
/* index.html / index-cdn.html (GitHub Pages, intranet web server): the cast voice clips stay files next to the page
   (assets/voice/el/<code>.mp3?v=<content hash>), fetched when a line is first spoken and prefetched into the HTTP cache once the
   game is playable (sim/voices.js vxPrefetch) — 5 MB less before the first frame. index-offline.html embeds everything
   (one file, works from a USB stick / file://). */
const lazy=Object.assign({},assets);
{const ED=path.join(AD,'voice','el');if(fs.existsSync(ED))for(const f of fs.readdirSync(ED)){const m=f.match(/^([a-z0-9_]+)\.(mp3|ogg|m4a|wav|webm)$/);if(m&&lazy['voice_el_'+m[1]])lazy['voice_el_'+m[1]]='assets/voice/el/'+f+'?v='+require('crypto').createHash('sha256').update(fs.readFileSync(path.join(ED,f))).digest('hex').slice(0,10)}}
/* characters and their clip data are fetched after the first frame as well (index.html / index-cdn.html); a missing file leaves the previous characters in place */
for(const k of Object.keys(lazy)){const m=k.match(/^rbx_(?:clips_([a-z])_bin|(?!clips_)([a-z0-9]+))$/);if(!m)continue;const f=m[1]?'clips-'+m[1]+'.bin':'rbx-'+m[2]+'.glb';lazy[k]='assets/characters/'+f+'?v='+require('crypto').createHash('sha256').update(fs.readFileSync(path.join(AD,'characters',f))).digest('hex').slice(0,10)}
for(const [k,f] of MCH){const F=path.join(AD,'machinery',f);if(fs.existsSync(F))lazy[k]='assets/machinery/'+f+'?v='+require('crypto').createHash('sha256').update(fs.readFileSync(F)).digest('hex').slice(0,10)}
if(WCAMPUS&&!assets.world_campus)lazy.world_campus='assets/world/campus.glb?v='+require('crypto').createHash('sha256').update(fs.readFileSync(path.join(AD,'world','campus.glb'))).digest('hex').slice(0,10);
const L=emit(lazy),O=emit(assets);
fs.writeFileSync(path.join(__dirname,'index-cdn.html'),L.cdn);fs.writeFileSync(path.join(__dirname,'index.html'),L.off);fs.writeFileSync(path.join(__dirname,'index-offline.html'),O.off);
console.log('index.html',(L.off.length/1024|0)+' kB · index-cdn.html',(L.cdn.length/1024|0)+' kB · index-offline.html',(O.off.length/1024|0)+' kB')

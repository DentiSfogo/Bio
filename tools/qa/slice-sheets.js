/* Contact sheets for the owner from frames already captured (no browser). Each cell 640x360 with a caption.
   node tools/qa/slice-sheets.js --after loop2 [--before base-fe73c3b]
   -> /home/bio-dev/bio-release/v5.1/slice/sheets/
      targets.jpg                         the seven target stills
      before-after-<after>.jpg            per pose: target | before (baseline) | after (candidate)
      marble-<after>.jpg                  P5 and P6: splat on | ?splat=0, same camera                                   */
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d};
const SL='/home/bio-dev/bio-release/v5.1/slice',OUT=SL+'/sheets',AFTER=arg('--after','loop2'),BEFORE=arg('--before','base-fe73c3b');fs.mkdirSync(OUT,{recursive:true});
const P=[['1','entrance'],['2','ppe-lockers'],['3','ppe-exit'],['4','corridor'],['5','wb1-front'],['6','wb1-operator'],['7','tablet']];
const FONT='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',W=640,H=360;
const esc=s=>s.replace(/\\/g,'\\\\').replace(/:/g,'\\:').replace(/'/g,"\u2019");
/* one cell: image (or grey "not captured") scaled to WxH with a caption bar */
function cell(file,caption,i){const lab=`drawtext=fontfile=${FONT}:text='${esc(caption)}':x=10:y=8:fontsize=18:fontcolor=white:box=1:boxcolor=0x0e1419@0.82:boxborderw=6`;
 return file&&fs.existsSync(file)?{inp:['-i',file],f:`[${i}]scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=0x0e1419,setsar=1,${lab}[c${i}]`}
  :{inp:['-f','lavfi','-i',`color=c=0x2a3238:s=${W}x${H}:d=1`],f:`[${i}]${lab},drawtext=fontfile=${FONT}:text='nicht aufgenommen':x=(w-tw)/2:y=(h-th)/2:fontsize=22:fontcolor=0x9aa5ad[c${i}]`}}
function sheet(rows,out){const inp=[],fl=[];let i=0;const rowIds=[];
 rows.forEach((r,ri)=>{const ids=[];for(const [file,cap] of r){const c=cell(file,cap,i);inp.push(...c.inp);fl.push(c.f);ids.push(`[c${i}]`);i++}
  fl.push(`${ids.join('')}hstack=inputs=${ids.length}[r${ri}]`);rowIds.push(`[r${ri}]`)});
 fl.push(rowIds.length>1?`${rowIds.join('')}vstack=inputs=${rowIds.length}[o]`:`${rowIds[0]}null[o]`);
 execFileSync('ffmpeg',['-loglevel','error','-y',...inp,'-filter_complex',fl.join(';'),'-map','[o]','-frames:v','1','-q:v','3',out]);console.log(out)}
const tgt=(n,nm)=>path.join(SL,'targets',`t${n}-${nm}.jpg`),frame=(lab,n,nm,tag='')=>path.join(SL,'poses',lab,`p${n}-${nm}${tag}.png`);
const build=lab=>{try{const s=JSON.parse(fs.readFileSync(path.join(SL,'poses',lab,'stats.json'),'utf8'));return s.build||''}catch(e){return ''}};
const bB=build(BEFORE)||BEFORE,bA=build(AFTER)||AFTER;
sheet([P.slice(0,4).map(([n,nm])=>[tgt(n,nm),`Ziel T${n} ${nm}`]),P.slice(4).concat([['','']]).map(([n,nm])=>n?[tgt(n,nm),`Ziel T${n} ${nm}`]:[null,' '])],path.join(OUT,'targets.jpg'));
sheet(P.map(([n,nm])=>[[tgt(n,nm),`P${n} Ziel`],[frame(BEFORE,n,nm),`P${n} vorher ${bB}`],[frame(AFTER,n,nm,arg('--after-tag','')),`P${n} nachher ${bA}${arg('--after-tag','')}`]]),path.join(OUT,`before-after-${AFTER}.jpg`));
sheet([['5','wb1-front'],['6','wb1-operator']].map(([n,nm])=>[[tgt(n,nm),`P${n} Ziel`],[frame(AFTER,n,nm),`P${n} Marble-Splat an`],[frame(AFTER,n,nm,'-splat0'),`P${n} ?splat=0`]]),path.join(OUT,`marble-${AFTER}.jpg`));

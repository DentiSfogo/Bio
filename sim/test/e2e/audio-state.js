/* Assertions over measured Web Audio graph snapshots, not commanded values.
   The same-room and corridor attenuation targets are specified in sim/audio.js.
   Never accept a missing running loop or an unmodified filter as a successful test. */
const {mxDist}=require('../../audio.js');
const loop=s=>s?.loops?.['f:WB1'];
function hoodSample(s,room,previous){
 const l=loop(s);
 if(s?.state!=='running'||s.zone!==room||s.room!==room||!l?.spatial||
    ![l.dist,l.wall,l.lp,l.gain].every(Number.isFinite)||l.gain<=.02||
    !['HRTF','equalpower'].includes(l.panner))return false;
 if(room==='prod')return l.dist>0&&l.dist<8&&l.wall>=.99&&l.lp>10000;
 if(room!=='corr'||!hoodSample(previous,'prod'))return false;
 const p=loop(previous);
 // Corridor leakage is .55 with a 2600 Hz low-pass; allow settling tolerance,
 // but require the actual graph to reach that neighborhood.
 return l.dist>p.dist&&l.wall>=.50&&l.wall<=.60&&l.lp>=2300&&l.lp<=3000&&
  l.gain*l.wall*mxDist(l.dist)<p.gain*p.wall*mxDist(p.dist);
}
function hoodSilent(s){
 const l=loop(s);
 return s?.state==='running'&&s.loops!=null&&(!l||(Number.isFinite(l.gain)&&l.gain>=0&&l.gain<.02));
}
module.exports={hoodSample,hoodSilent};

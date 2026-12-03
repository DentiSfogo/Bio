/* Sichtprüfung der Treppen aus Spielersicht, in voller Qualität (kein LITE): pro Treppe vier Ansichten.
   node sim/test/e2e/floors-shots.js [prefix]    → /home/bio-dev/bio-release/screenshots/<prefix>-stairN-*.png
   Die Blickpunkte werden per Debug-API gesetzt (nur zum Hinschauen, keine Funktionsprüfung); danach wird fotografiert. */
const {boot}=require('./play.js');
const PRE=process.argv[2]||'floors';
(async()=>{const P=await boot({w:800,h:500,lite:false}),pg=P.page,say=P.say;
 try{
  await P.cards();
  const view=async(name,o)=>{await pg.evaluate(o=>{const p=SIMDBG.PL;SIMDBG.teleport({x:o.x,z:o.z,fl:o.fl},o.ry);p.pt=o.pt;if(o.st!=null){p.st=o.st;p.ss=o.ss;p.fl=o.fl;p.y=o.y;p.z=o.z;p.x=o.x}},o);await P.wait(.5);await P.cards();await P.wait(.5);const f=await P.shot(PRE+'-'+name);say('shot',f)};
  for(let f=0;f<3;f++){const dir=f%2?-1:1,sx=-17.1+(f%2?1.25:0),za=-3.6*dir,zb=3.0*dir,FLY=[0,4.5,9,13.5],hd=dir>0?Math.PI:0,n='stair'+(f+1);
   await view(n+'-from-bottom',{x:sx,z:za-dir*.4,fl:f,ry:hd,pt:.22});
   await view(n+'-mid-flight',{x:sx,z:za+(zb-za)*.5,fl:f,ry:hd,pt:.1,st:f,ss:.5,y:FLY[f]+2.25});
   await view(n+'-from-top',{x:sx,z:zb+dir*.5,fl:f+1,ry:hd+Math.PI,pt:-.38});
   await view(n+'-side',{x:sx+(f%2?-3:3.2),z:(za+zb)/2,fl:f,ry:f%2?-Math.PI/2:Math.PI/2,pt:.35})}
 }catch(e){console.log('EXC',String(e.stack||e).slice(0,500))}finally{await P.close()}console.log('done');process.exit(0)})();

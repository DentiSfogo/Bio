/* Regressione del movimento a piedi: il vero codice di world.js (collide, scale, plMove) con tasti W/A/S/D tenuti premuti
   e sguardo girato come con il mouse, passo a passo come un fotogramma di gioco. Nessuna scorciatoia: si prova che
   ogni scala si sale e si scende nei due versi, che ogni porta e ogni angolo del piano terra si attraversa e si lascia,
   e che nessuno stato lascia fermo il giocatore più di 5 secondi con un tasto premuto mentre c'è spazio per muoversi.
   node sim/test/regression-walk.js */
const fs=require('fs'),path=require('path'),os=require('os'),D=path.join(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(D,f),'utf8');
/* estrae «function nome(...){...}» o «const nome=...;» dal sorgente di world.js */
function fn(src,name){const i=src.indexOf('function '+name+'(');if(i<0)throw new Error('manca '+name);let j=src.indexOf('{',i),d=0,k=j;for(;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(!d)break}}return src.slice(i,k+1)}
const W=rd('world.js');
const stub=`const $=()=>({classList:{contains:()=>true}});let selEq='HY1',MODE='guided';const HINT={};function audit(){}function contDescr(){return ''}
const FLY=[0,4.5,9,13.5],VIS={},toast=()=>{},V3=(x,y,z)=>({x,y,z});`;
const world=`const PL={x:15.4,z:10.4,fl:0,y:0,ry:0,pt:0,st:null,ss:0,eye:1.68,bob:0,mv:0,sg:null,lift:null,lock:0};
const KEYS={},NAV={},STAIRS=[],W3={joy:{x:0,y:0},t:0,stw:0};const AISLE=3.85,HUBS=[[-16,3.85],[-14.4,3.95],[-14.6,3.85],[-16,3.85]];
`+W.match(/const MOVE=\{[^}]*\};/)[0]+'const FPC={hintT:-99,inDy:0,inDp:0};'+(typeof acL==='undefined'&&!/const acL=/.test(stub)?'const acL=(it,de)=>de;':'')+
 ['buildNav','collide','roomOf','plMove','moveNoRunHint','fpLook'].map(n=>fn(W,n)).join('\n');
const code=rd('i18n.js')+rd('engine.js')+rd('steps.js')+rd('dcs.js')+stub+rd('guide.js')+rd('field.js')+world+
 ';buildNav();module.exports={PL,KEYS,NAV,STAIRS,FLD,E,plMove,collide,roomOf,AISLE,HUBS,FLY}';
const tmp=path.join(os.tmpdir(),'pharmasim-walk-'+process.pid+'.js');fs.writeFileSync(tmp,code);const S=require(tmp);fs.unlinkSync(tmp);
const {PL,KEYS,NAV,STAIRS,FLD,plMove,collide,roomOf,FLY}=S;
let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL',m)}else console.log('ok  ',m)};
S.FLD.on=false;FLD.cart=[];
const DT=1/30,wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
const place=(x,z,fl)=>{PL.x=x;PL.z=z;PL.fl=fl;PL.y=FLY[fl];PL.st=null;PL.ss=0;PL.lift=null;PL.lock=0;for(const k in KEYS)delete KEYS[k]};
const face=(x,z)=>{PL.ry=Math.atan2(-(x-PL.x),-(z-PL.z))};
/* tiene premuto W guardando verso (x,z) (come chi gira la testa col mouse e cammina) finché pred() o scade il tempo;
   restituisce i secondi di immobilità più lunghi con W premuto */
function walk(x,z,pred,maxS,o){o=o||{};let still=0,worst=0,t=0,px=PL.x,pz=PL.z,py=PL.y,pst=PL.st,pfl=PL.fl;KEYS.KeyW=1;if(o.shift)KEYS.ShiftLeft=1;
 while(t<maxS&&!pred()){if(!o.fixed)face(x,z);plMove(DT);t+=DT;
  if(Math.hypot(PL.x-px,PL.z-pz)<.002&&Math.abs(PL.y-py)<.002&&PL.st===pst&&PL.fl===pfl)still+=DT;else{still=0;px=PL.x;pz=PL.z;py=PL.y;pst=PL.st;pfl=PL.fl}worst=Math.max(worst,still)}
 delete KEYS.KeyW;delete KEYS.ShiftLeft;return {t,worst}}
const near=(x,z,r)=>()=>Math.hypot(PL.x-x,PL.z-z)<(r||.35);

/* ---- 1. scale: ogni rampa, salita e discesa, guardando lungo la scala, partendo dal pianerottolo davanti ---- */
for(const S0 of STAIRS){
 const up=(()=>{place(S0.sx,S0.za-S0.dir*.5,S0.f);const w=walk(S0.sx,S0.zb+S0.dir*1.2,()=>PL.fl===S0.f+1&&PL.st==null,40,{fixed:false});return {fl:PL.fl,worst:w.worst,t:w.t}})();
 ok(up.fl===S0.f+1&&up.worst<5,'scala '+(S0.f+1)+' salita: piano '+S0.f+' → '+up.fl+' in '+up.t.toFixed(1)+' s, fermo al massimo '+up.worst.toFixed(1)+' s');
 const dn=(()=>{place(S0.sx,S0.zb+S0.dir*.5,S0.f+1);const w=walk(S0.sx,S0.za-S0.dir*1.2,()=>PL.fl===S0.f&&PL.st==null,40);return {fl:PL.fl,worst:w.worst,t:w.t}})();
 ok(dn.fl===S0.f&&dn.worst<5,'scala '+(S0.f+1)+' discesa: piano '+(S0.f+1)+' → '+dn.fl+' in '+dn.t.toFixed(1)+' s, fermo al massimo '+dn.worst.toFixed(1)+' s');
 /* da dove si può imboccare: tutta la larghezza utile del pianerottolo, anche arrivando di sbieco da lato */
 let miss=[];for(const dx of[-.5,-.25,0,.25,.5]){place(S0.sx+dx,S0.za-S0.dir*.6,S0.f);PL.ry=Math.atan2(0,-S0.dir);const w=walk(S0.sx+dx,S0.zb+S0.dir*1.2,()=>PL.fl===S0.f+1&&PL.st==null,40,{fixed:true});if(PL.fl!==S0.f+1)miss.push(dx)}
 ok(!miss.length,'scala '+(S0.f+1)+': si imbocca con sguardo dritto anche decentrati ('+(miss.length?'non da '+miss.join(','):'tutti')+')')}

/* ---- 2. piano terra: porte e angoli di ogni locale ---- */
const rooms={lab:{x0:-2.2,x1:2.8,z0:7.7,z1:12.2,door:[0,7.6],out:[0,6.2]},sala:{x0:4.2,x1:11.2,z0:7.7,z1:12.2,door:null},mag:{x0:-14,x1:-2.6,z0:7.7,z1:13.9,door:null},spog:{x0:13.2,x1:17.2,z0:8.3,z1:12.4,door:[14.6,8.2],out:[14.6,6.9]}};
/* punti dentro ogni locale raggiungibili dal corridoio: si cerca il vero ingresso sulla griglia di calpestabilità */
const free=(x,z,fl)=>{const c=collide(x,z,fl);return Math.hypot(c[0]-x,c[1]-z)<.02};
function reach(fl,sx,sz){const s=.2,b=NAV[fl].b,x0=b[0]+.3,z0=b[2]+.3,w=Math.floor((b[1]-b[0]-.6)/s)+1,h=Math.floor((b[3]-b[2]-.6)/s)+1,seen=new Uint8Array(w*h),q=[],ci=Math.round((sx-x0)/s),cj=Math.round((sz-z0)/s);
 q.push(cj*w+ci);seen[cj*w+ci]=1;const F=new Uint8Array(w*h);for(let j=0;j<h;j++)for(let i=0;i<w;i++)F[j*w+i]=free(x0+i*s,z0+j*s,fl)?1:0;
 while(q.length){const k=q.pop(),i=k%w,j=(k-i)/w;for(const [di,dj] of[[1,0],[-1,0],[0,1],[0,-1]]){const ni=i+di,nj=j+dj;if(ni<0||nj<0||ni>=w||nj>=h)continue;const nk=nj*w+ni;if(F[nk]&&!seen[nk]){seen[nk]=1;q.push(nk)}}}
 return {inside:(x,z)=>{const i=Math.round((x-x0)/s),j=Math.round((z-z0)/s);return i>=0&&j>=0&&i<w&&j<h&&!!seen[j*w+i]},w,h,x0,z0,s,F,seen}}
const G0=reach(0,15.4,6.5);
for(const [name,R] of Object.entries(rooms)){
 /* punti liberi del locale; quelli che il corridoio non raggiunge sono un locale chiuso (difetto) */
 let n=0,un=0;for(let z=R.z0;z<=R.z1;z+=.4)for(let x=R.x0;x<=R.x1;x+=.4){if(!free(x,z,0)||![[.12,0],[-.12,0],[0,.12],[0,-.12]].every(d=>free(x+d[0],z+d[1],0)))continue;n++;if(!G0.inside(x,z))un++}
 ok(n>0&&un===0,'locale «'+name+'»: tutti i '+n+' punti liberi sono raggiungibili dal corridoio'+(un?' ('+un+' isolati)':''))}
/* porte: si attraversano a passo normale e di corsa, al centro e decentrati, entrando e uscendo */
for(const [name,R] of Object.entries(rooms)){if(!R.door)continue;const [dx,dz]=R.door,[ox,oz]=R.out,cz=(R.z0+R.z1)/2;
 for(const off of[0,-.25,.25]){for(const run of[false,true]){
  place(ox+off,oz,0);const a=walk(dx+off,cz,()=>PL.z>R.z0+.6,40,{shift:run,fixed:false});const inOk=PL.z>R.z0+.6&&a.worst<5;
  const b=walk(ox+off,oz,()=>PL.z<oz+.2,40,{shift:run});const outOk=PL.z<oz+.2&&b.worst<5;
  ok(inOk&&outOk,'porta «'+name+'» ('+(run?'di corsa':'a passo')+', scarto '+off+'): dentro e fuori'+(inOk&&outOk?'':' · fermo '+Math.max(a.worst,b.worst).toFixed(1)+' s a '+PL.x.toFixed(2)+','+PL.z.toFixed(2)))}}}
/* angoli: nel peggior punto del locale si tiene W verso l’angolo, poi ci si volta e si esce verso la porta senza restare bloccati */
for(const [name,R] of Object.entries(rooms)){const door=R.out?{x:R.door[0],z:R.out[1]}:{x:(R.x0+R.x1)/2,z:6.5};
 for(const [cx,cz] of[[R.x0,R.z0],[R.x1,R.z0],[R.x0,R.z1],[R.x1,R.z1]]){
  /* punto di partenza libero più vicino al centro del locale */
  let sx=(R.x0+R.x1)/2,sz=(R.z0+R.z1)/2,found=false;for(let r=0;r<6&&!found;r+=.3)for(let a=0;a<16;a++){const x=(R.x0+R.x1)/2+Math.cos(a*Math.PI/8)*r,z=(R.z0+R.z1)/2+Math.sin(a*Math.PI/8)*r;if(free(x,z,0)&&G0.inside(x,z)&&x>R.x0&&x<R.x1&&z>R.z0&&z<R.z1){sx=x;sz=z;found=true;break}}
  if(!found)continue;
  place(sx,sz,0);walk(cx,cz,()=>false,10,{fixed:false});const px=PL.x,pz=PL.z;
  /* esce: sguardo verso la porta/centro e W premuto, la posizione deve cambiare entro 5 s e allontanarsi dall’angolo */
  const w=walk(door.x,door.z,()=>Math.hypot(PL.x-px,PL.z-pz)>1.5,8,{fixed:false});
  ok(Math.hypot(PL.x-px,PL.z-pz)>1.5&&w.worst<5,'angolo ('+cx.toFixed(1)+','+cz.toFixed(1)+') di «'+name+'»: ci si cammina contro e se ne esce in '+w.t.toFixed(1)+' s'+(w.worst>=5?' · fermo '+w.worst.toFixed(1)+' s':''))}}

/* ---- 3. accettazione campioni: il punto «lab» (0,3 · 12,05, dietro il bancone) si raggiunge e si usa da dentro il laboratorio ---- */
{const hx=.3,hz=12.05,reachOK=(x,z)=>Math.hypot(hx-x,hz-z)<2.5;let cells=[],front=false;
 for(let z=7.7;z<=12.2;z+=.2)for(let x=-2.2;x<=2.8;x+=.2)if(free(x,z,0)&&G0.inside(x,z)&&reachOK(x,z)){cells.push([x,z]);if(Math.abs(x-hx)<.8&&z<11)front=true}
 ok(cells.length>8,'accettazione campioni: '+cells.length+' punti calpestabili a portata del punto «lab»');
 ok(front,'accettazione campioni: ci si può mettere di fronte al bancone, nel laboratorio');
 /* dalla porta del laboratorio al bancone, a piedi, con W */
 place(0,6.3,0);const a=walk(hx,10.6,()=>Math.hypot(PL.x-hx,PL.z-10.6)<.4,40);ok(Math.hypot(PL.x-hx,PL.z-10.6)<.5&&a.worst<5,'dalla porta al bancone dell’accettazione in '+a.t.toFixed(1)+' s')}

/* ---- 4. andatura (BIO-03, Graphics V2): passo 3,0 m/s (contratto §7), passo svelto 4,7 m/s solo fuori dal reparto; in reparto e sulle scale
   Shift non fa correre (si continua a camminare, nessun blocco); rampa di velocità ~0,15 s, si scivola lungo i muri ---- */
{const sp=()=>Math.hypot(PL.vx||0,PL.vz||0),run=(shift,T)=>{place(0,5.6,0);PL.vx=PL.vz=0;PL.ry=Math.PI;KEYS.KeyW=1;if(shift)KEYS.ShiftLeft=1;let t=0,v05=0;while(t<T){plMove(DT);t+=DT;if(Math.abs(t-.05)<DT/2)v05=sp()}const v=sp();delete KEYS.KeyW;delete KEYS.ShiftLeft;return {v,v05}};
 const w=run(false,.5);ok(w.v>2.9&&w.v<3.1,'passo: '+w.v.toFixed(2)+' m/s');ok(w.v05<2.2,'non è un salto: a 0,05 s la velocità è '+w.v05.toFixed(2)+' m/s');
 const r=run(true,.6);ok(r.v>4.5&&r.v<4.9,'passo svelto fuori dal reparto: '+r.v.toFixed(2)+' m/s');
 place(0,3.0,0);PL.vx=PL.vz=0;PL.ry=Math.PI;PL.st=null;FLD.loc='prod';KEYS.KeyW=1;KEYS.ShiftLeft=1;for(let i=0;i<30;i++)plMove(DT);const rp=sp();delete KEYS.KeyW;delete KEYS.ShiftLeft;ok(rp>2.9&&rp<3.1,'in reparto Shift non fa correre: si cammina a '+rp.toFixed(2)+' m/s (non un blocco)');FLD.loc=undefined;
 place(0,5.6,0);PL.vx=PL.vz=0;PL.ry=Math.PI;KEYS.KeyW=1;for(let i=0;i<20;i++)plMove(DT);delete KEYS.KeyW;let t=0;while(sp()>.05&&t<1){plMove(DT);t+=DT}ok(t<.45,'rilasciando i tasti ci si ferma in '+t.toFixed(2)+' s');
 /* parete: a 45° contro il muro del laboratorio (z=7.6) si scivola lungo il muro e non ci si ferma */
 place(1.2,6.9,0);PL.vx=PL.vz=0;PL.ry=Math.PI*1.25;KEYS.KeyW=1;const x0=PL.x;for(let i=0;i<24;i++)plMove(DT);delete KEYS.KeyW;ok(Math.abs(PL.x-x0)>1.0&&PL.z<7.4,'contro un muro in diagonale si scivola (x '+x0.toFixed(1)+' → '+PL.x.toFixed(1)+', z '+PL.z.toFixed(2)+', non entra nel muro)')}

/* ---- 5. scale: correnti e mancorrenti salgono come i gradini (l'estremo basso della trave sta al primo gradino) ---- */
{const line=rd('scene.js').split('\n').find(l=>l.includes('s.rotation.x=')&&l.includes('BEAM'))||'';
 const sign=/s\.rotation\.x=(-?)dir\*ang/.exec(line),rail=/r\.rotation\.x=P\/2([+-])dir\*ang/.exec(line);
 ok(sign&&sign[1]==='-','travi laterali: inclinazione -dir·ang (stessa direzione dei gradini)');
 ok(rail&&rail[1]==='-','mancorrenti: inclinazione π/2 - dir·ang (stessa direzione dei gradini)');
 try{global.self=global;const T=require(path.join(D,'..','vendor','three.min.js'));
  for(const f of[0,1,2]){const dir=f%2?-1:1,za=-3.6*dir,zb=3.0*dir,L=Math.hypot(4.5,zb-za),ang=Math.atan2(4.5,Math.abs(zb-za)),o=new T.Object3D();o.position.set(0,2.25,(za+zb)/2);o.rotation.x=-dir*ang;o.updateMatrixWorld(true);
   const a=o.localToWorld(new T.Vector3(0,0,-L/2)),b=o.localToWorld(new T.Vector3(0,0,L/2)),lo=a.y<b.y?a:b;ok(Math.abs(lo.z-za)<.01,'rampa '+(f+1)+': l’estremo basso della trave è al primo gradino (z '+lo.z.toFixed(1)+')')}}catch(e){ok(false,'three non caricabile: '+e.message)}}

/* (recuperato da 2985c1e, hotfix scale: ingresso e uscita senza scatti) */
/* ---- 6. scale, ogni rampa e ogni scenario di un giocatore vero: nessuno scatto, nessun blocco, altezza coerente con i gradini ---- */
{
 /* esegue un copione di tasti; registra la velocità massima da un fotogramma all'altro, la quota minima/massima e la posizione finale */
 const run=(S0,start,fl,ry,script,dt)=>{place(start[0],start[1],fl);PL.vx=PL.vz=0;PL.ry=ry;let px=PL.x,pz=PL.z,py=PL.y,pfl=PL.fl,maxV=0,maxVy=0,stuck=0,worstStuck=0,err=0;
  for(const [keys,sec] of script){for(const k in KEYS)delete KEYS[k];keys.forEach(k=>KEYS[k]=1);
   for(let t=0;t<sec;t+=dt){plMove(dt);maxV=Math.max(maxV,Math.hypot(PL.x-px,PL.z-pz)/dt);maxVy=Math.max(maxVy,Math.abs(PL.y-py)/dt);
    if(PL.st!=null){const n=Math.max(0,Math.min(23,Math.floor(((PL.z-S0.za)/(S0.zb-S0.za))*24+.5))),top=FLY[S0.f]+4.5*n/24+.04;err=Math.max(err,Math.abs(PL.y-top))}
    if(keys.length&&PL.st!=null&&Math.hypot(PL.x-px,PL.z-pz)<.0005&&PL.fl===pfl&&PL.y===py)stuck+=dt;else stuck=0;worstStuck=Math.max(worstStuck,stuck);px=PL.x;pz=PL.z;py=PL.y;pfl=PL.fl}}
  for(const k in KEYS)delete KEYS[k];return {maxV,maxVy,worstStuck,err,fl:PL.fl,st:PL.st,ss:PL.ss,x:PL.x,z:PL.z,y:PL.y}};
 for(const dt of[1/144,1/60,.1])for(const S0 of STAIRS){const dz=S0.dir>0?Math.PI:0,back=dz+Math.PI,tag='scala '+(S0.f+1)+' @'+Math.round(1/dt)+' fps';
  const lo=[S0.sx,S0.za-S0.dir*.4],hi=[S0.sx,S0.zb+S0.dir*.5];
  /* salita e discesa continue, a passo e di corsa: nessuno scatto (≤ velocità di corsa + margine) e quota entro ±0,16 m dalla pedata */
  for(const sprint of[false,true]){const K=sprint?['KeyW','ShiftLeft']:['KeyW'],lim=sprint?5.3:3.4;
   const u=run(S0,lo,S0.f,dz,[[K,9]],dt),d=run(S0,hi,S0.f+1,back,[[K,9]],dt);
   ok(u.fl===S0.f+1&&u.st==null&&u.maxV<lim&&u.err<.2&&u.worstStuck<.5,tag+(sprint?' corsa':' passo')+' salita: sale, v max '+u.maxV.toFixed(1)+' m/s, scarto pedata '+u.err.toFixed(2)+' m');
   ok(d.fl===S0.f&&d.st==null&&d.maxV<lim&&d.err<.2&&d.worstStuck<.5,tag+(sprint?' corsa':' passo')+' discesa: scende, v max '+d.maxV.toFixed(1)+' m/s, scarto '+d.err.toFixed(2)+', fermo '+d.worstStuck.toFixed(2)+' s, piano '+d.fl+', st '+d.st+' ss '+d.ss.toFixed(3))}
  /* fermarsi a metà, ripartire, voltarsi e tornare indietro: il pianerottolo di partenza si raggiunge senza saltare */
  const m=run(S0,lo,S0.f,dz,[[['KeyW'],1.0],[[],.8],[['KeyW'],.5],[[],.4]],dt);
  const ss0=PL.ss;for(let t=0;t<.5;t+=dt)plMove(dt);ok(m.st===S0.f&&m.ss>.15&&m.ss<.95&&Math.abs(PL.ss-ss0)<.002,tag+': fermo a metà scala (ss '+m.ss.toFixed(2)+', quota '+(m.y-FLY[S0.f]).toFixed(2)+' m), nessun scivolamento');
  /* voltarsi a metà e scendere di nuovo: si arriva al piano di partenza */
  const turn=(()=>{place(S0.sx,S0.za-S0.dir*.4,S0.f);PL.vx=PL.vz=0;PL.ry=dz;KEYS.KeyW=1;for(let t=0;t<1.2;t+=dt)plMove(dt);delete KEYS.KeyW;const mid=PL.ss;PL.ry=back;KEYS.KeyW=1;let t=0;while(t<8&&!(PL.st==null&&PL.fl===S0.f)){plMove(dt);t+=dt}delete KEYS.KeyW;return {mid,fl:PL.fl,st:PL.st,z:PL.z,t}})();
  ok(turn.fl===S0.f&&turn.st==null&&turn.t<6&&Math.abs(turn.z-(S0.za-S0.dir*.3))<.5,tag+': voltarsi a metà (ss '+turn.mid.toFixed(2)+') e tornare giù: piano '+turn.fl+' in '+turn.t.toFixed(1)+' s');
  /* indietro con S guardando la scala: si scende camminando all’indietro; di lato con A/D non si esce dalla scala né si cade */
  const bk=run(S0,hi,S0.f+1,dz,[[['KeyS'],9]],dt);ok(bk.fl===S0.f&&bk.st==null,tag+': all’indietro con S dalla cima si scende al piano '+bk.fl);
  const sd=run(S0,lo,S0.f,dz,[[['KeyW'],.8],[['KeyD'],1.5],[['KeyA'],1.5],[['KeyW'],8]],dt);ok(sd.fl===S0.f+1&&sd.st==null,tag+': con passi laterali a metà scala si arriva comunque in cima (piano '+sd.fl+')')}
 /* si arriva alla base da lontano, di sbieco e da lato lungo il muro, e si sale senza fermarsi */
 for(const S0 of STAIRS){const dz=S0.dir>0?Math.PI:0;
  for(const from of[[S0.sx+2.2,S0.za-S0.dir*.4],[S0.sx-.2,S0.za-S0.dir*.4],[S0.sx+1.4,S0.za-S0.dir*.4]]){
   place(from[0],from[1],S0.f);PL.vx=PL.vz=0;const w1=walk(S0.sx,S0.za-S0.dir*.4,()=>Math.abs(PL.x-S0.sx)<.15,12);PL.ry=dz;const w2=walk(S0.sx,S0.zb+S0.dir*1.5,()=>PL.fl===S0.f+1&&PL.st==null,25,{fixed:true});
   ok(PL.fl===S0.f+1&&PL.st==null&&w2.worst<1.5,'scala '+(S0.f+1)+': arrivo da lato (x '+from[0].toFixed(1)+') lungo il muro e salita: piano '+PL.fl)}}
 /* in cima e in fondo il pianerottolo è libero: ci si cammina attorno senza restare incastrati nelle aperture */
 for(const S0 of STAIRS){for(const [fl,z] of[[S0.f,S0.za-S0.dir*.35],[S0.f+1,S0.zb+S0.dir*.4]]){place(S0.sx,z,fl);PL.vx=PL.vz=0;const q=collide(S0.sx,z,fl);ok(Math.hypot(q[0]-S0.sx,q[1]-z)<.02,'pianerottolo '+(S0.f+1)+' piano '+fl+': il punto di arrivo (z '+z.toFixed(2)+') è libero');
   for(const [kx,kz] of[[1,0],[-1,0],[0,1],[0,-1]]){place(S0.sx,z,fl);PL.vx=PL.vz=0;PL.ry=Math.atan2(-kx,-kz);const w=walk(S0.sx+kx*3,z+kz*3,()=>false,1.5,{fixed:true});/* (si muove o è un muro: l'importante è non esplodere) */}}}}

/* 7. partenza (contratto §7, P0 Integration): dalla posizione iniziale nello spogliatoio, W tenuto 3 s a 2 fps reali
   (sotto-passi come worldPre) porta avanti di almeno 2 m verso gli armadietti: niente blocco iniziale */
{place(15.4,9.2,0);PL.vx=PL.vz=0;PL.ry=Math.PI;KEYS.KeyW=1;const x0=PL.x,z0=PL.z;for(let f=0;f<6;f++){const n=Math.ceil(.5*45);for(let i=0;i<n;i++)plMove(.5/n)}
 for(const k in KEYS)delete KEYS[k];const d=Math.hypot(PL.x-x0,PL.z-z0);ok(d>=2,'partenza: W 3 s a 2 fps dalla posizione iniziale → '+d.toFixed(2)+' m (≥ 2)')}
console.log(bad?'\nFALLITI: '+bad:'\nTUTTO OK');process.exit(bad?1:0);

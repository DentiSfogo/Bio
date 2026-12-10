#!/usr/bin/env node
/* Process pump unit and pipe kit, built from primitives (plain Node, deterministic, 0 CU):   node tools/pipeline/machinery/build-pump-kit.js
     assets/machinery/pump-process.glb   end-suction centrifugal pump on a base frame with motor, coupling guard, flanges, tag plate
     assets/machinery/pipe-kit.glb       reusable pieces, each its own named node at its own origin (clone the node you need):
                                         flange pairs DN50 / DN80, 90 degree bends, tee, pipe shoe, ball valve with lever, rack bay, stringer
   Conventions as for the reactor variants: named parts, moving parts as separate nodes with the origin on their axis
   (extras.spin / extras.pivot), anchor_* nodes with +Y out of the nozzle, tagplate_<TAG>, stainless = the reactor's material and
   textures (one look). Sizes are generic industrial sizes (no plant data); the pieces of the kit lie side by side for review. */
'use strict';
const path=require('path'),fs=require('fs'),G=require('../reactor/glb'),{tagImage,lin}=require('../reactor/build-variants');
const ROOT=path.join(__dirname,'..','..','..'),OUT=path.join(ROOT,'assets/machinery'),QX=G.qFromY([1,0,0]),QZ=G.qFromY([0,0,1]);
function start(){const M=G.model(),R=G.readGLB(path.join(ROOT,'assets/props/reactor.glb'));M.images=R.images.slice(0,2);M.textures=R.textures.slice(0,2);M.materials=[R.materials[0]];
 const mat=(name,hex,metal,rough)=>{M.materials.push({name,doubleSided:true,pbrMetallicRoughness:{baseColorFactor:lin(hex),metallicFactor:metal,roughnessFactor:rough}});return M.materials.length-1};
 const m={SS:0,GREY:mat('Paint_Grey_RAL7037',0x7a7f80,0,.5),FRAME:mat('Paint_Frame_Dark',0x3c4146,.3,.6),GUARD:mat('Paint_Guard_Yellow',0xc9a227,0,.5),BLUE:mat('Paint_Blue_Handwheel',0x3f5f96,0,.4),BLACK:mat('Rubber_Black',0x1c1c1c,0,.7)};
 const node=(name,t,extras,r)=>{const n={name,t:t||[0,0,0],r:r||[0,0,0,1],s:[1,1,1],extras:extras||null,children:[],prims:[]};M.nodes.push(n);M.roots.push(M.nodes.length-1);return n};
 /* round things along X: prism from x0 to x1 */
 const cx=(r,x0,x1,n,o)=>G.rotate(G.prism(r,x0,x1,n||20,o),QX);
 const studsX=(cnt,rb,hr,x0,x1)=>G.merge([...Array(cnt)].map((_,k)=>{const a=(k+.5)/cnt*Math.PI*2;return G.move(G.rotate(G.prism(hr,x0,x1,6,{flat:1}),QX),[0,Math.cos(a)*rb,Math.sin(a)*rb])}));
 const studsY=(cnt,rb,hr,y0,y1)=>G.merge([...Array(cnt)].map((_,k)=>{const a=(k+.5)/cnt*Math.PI*2;return G.move(G.prism(hr,y0,y1,6,{flat:1}),[Math.cos(a)*rb,0,Math.sin(a)*rb])}));
 const tag=(n0,tag2,lines,quad)=>{M.images.push({name:'tag_'+tag2,mimeType:'image/png',data:tagImage(lines)});M.textures.push({sampler:0,source:M.images.length-1});
  M.materials.push({name:'Tag_'+tag2,pbrMetallicRoughness:{baseColorTexture:{index:M.textures.length-1},metallicFactor:.55,roughnessFactor:.45}});
  const n=node('tagplate_'+tag2,n0.t.slice(),{tag:tag2,text:lines.map(l=>l[0])});n.prims.push({pos:Float32Array.from(quad.flat()),nrm:Float32Array.from([0,0,1,0,0,1,0,0,1,0,0,1]),uv:Float32Array.from([0,1,1,1,1,0,0,0]),idx:Uint32Array.from([0,1,2,0,2,3]),mat:M.materials.length-1});return n};
 return {M,m,node,cx,studsX,studsY,tag}}
function finish(M,file){fs.mkdirSync(OUT,{recursive:true});const r=G.writeGLB(path.join(OUT,file),M,'bio tools/pipeline/machinery/build-pump-kit.js'),prims=M.nodes.reduce((a,n)=>a+n.prims.length,0);
 console.log(file.padEnd(18),'tris',r.tris,'bytes',r.bytes,'nodes',M.nodes.length,'primitives (draw calls before batching)',prims);return Object.assign(r,{prims})}
function pump(){const {M,m,node,cx,studsX,studsY,tag}=start(),AX=.30,add=(n,S,mt)=>G.addTo(n,S,mt);
 const base=node('base_frame');add(base,G.merge([G.box(1.16,.08,.06,[-.04,.04,.15]),G.box(1.16,.08,.06,[-.04,.04,-.15]),G.box(.24,.012,.36,[-.32,.086,0]),G.box(.14,.012,.36,[.18,.086,0]),G.box(.16,.012,.36,[.385,.086,0]),G.box(.05,.06,.24,[-.6,.04,0]),G.box(.05,.06,.24,[.52,.04,0])]),m.FRAME);
 add(base,G.merge([[-.52,.15],[-.52,-.15],[.44,.15],[.44,-.15]].map(([x,z])=>G.merge([G.box(.07,.006,.07,[x,.083,z]),G.move(G.prism(.011,.08,.105,6,{flat:1}),[x,0,z])]))),m.SS);
 /* round parts are built on the axis (y = 0) and lifted to the shaft height; boxes are placed at their final height */
 const motor=node('motor'),fan=node('motor_fan_cover');
 add(motor,G.merge([G.move(G.merge([cx(.13,-.52,-.12,24),cx(.118,-.12,-.1,24)]),[0,AX,0]),G.box(.22,.11,.24,[-.32,.147,0]),...[...Array(18)].map((_,k)=>{const a=k/18*Math.PI*2+.17;if(Math.sin(a)<-.72)return null;const f=G.box(.36,.03,.009);G.rotate(f,G.qAxis([1,0,0],a-Math.PI/2));return G.move(f,[-.32,AX+Math.sin(a)*.142,Math.cos(a)*.142])}).filter(Boolean)]),m.GREY);
 add(fan,G.move(G.merge([cx(.136,-.625,-.52,24),cx(.1,-.64,-.625,20),...[...Array(5)].map((_,k)=>G.move(G.rotate(G.torus(.03+k*.02,.004,20,4),G.qAxis([0,0,1],Math.PI/2)),[-.642,0,0]))]),[0,AX,0]),m.FRAME);
 const tb=node('terminal_box');add(tb,G.merge([G.box(.13,.07,.11,[-.34,AX+.16,0]),G.box(.14,.008,.12,[-.34,AX+.199,0])]),m.GREY);add(tb,G.merge([G.move(G.rotate(G.prism(.016,0,.03,8),QZ),[-.34,AX+.155,.055]),G.move(G.rotate(G.prism(.009,.03,.065,8),QZ),[-.34,AX+.155,.055])]),m.BLACK);
 const guard=node('coupling_guard');add(guard,G.move(G.merge([G.rotate(G.arc(.088,-.115,.058,-.5,Math.PI+.5,14),QX),G.box(.012,.2,.01,[-.11,-.1,.086]),G.box(.012,.2,.01,[.052,-.1,.086]),G.box(.012,.2,.01,[-.11,-.1,-.086]),G.box(.012,.2,.01,[.052,-.1,-.086])]),[0,AX,0]),m.GUARD);
 const cpl=node('shaft_coupling',[-.03,AX,0],{spin:'x',note:'turns with the pump: rotation.x'});add(cpl,G.merge([cx(.019,-.09,.09,12),cx(.046,-.045,-.004,16),cx(.046,.004,.045,16),G.box(.02,.012,.1,[-.025,0,0])]),m.SS);
 const brg=node('bearing_housing');add(brg,G.merge([G.move(G.merge([cx(.068,.06,.3,20),cx(.082,.06,.085,20),cx(.082,.275,.3,20),G.move(G.prism(.012,0,.03,8),[.18,.066,0]),G.move(G.rotate(G.prism(.016,0,.012,10),QZ),[.14,-.02,.066])]),[0,AX,0]),G.box(.08,.15,.11,[.18,.167,0]),G.box(.012,.12,.012,[.18,.17,.06])]),m.GREY);
 const cas=node('casing');add(cas,G.merge([G.move(G.merge([cx(.15,.3,.335,28),cx(.172,.335,.43,32),cx(.118,.43,.452,24),cx(.05,.452,.55,16),studsX(12,.158,.008,.288,.35)]),[0,AX,0]),G.move(G.prism(.04,AX+.1,AX+.3,16),[.385,0,0]),G.box(.1,.05,.15,[.385,.117,0]),G.move(G.prism(.012,AX-.19,AX-.165,6,{flat:1}),[.385,0,0])]),m.SS);
 const fs2=node('flange_suction');add(fs2,G.move(G.merge([cx(.1,.53,.55,24),studsX(8,.08,.008,.518,.562)]),[0,AX,0]),m.SS);
 const fd=node('flange_discharge');add(fd,G.move(G.merge([G.prism(.09,AX+.28,AX+.3,24),studsY(4,.07,.008,AX+.268,AX+.312)]),[.385,0,0]),m.SS);
 const np=node('nameplate');add(np,G.box(.17,.07,.004,[-.05,.04,.182]),m.SS);np.t=[0,0,0];
 tag({t:[0,0,0]},'P-001',[['P-001',5,26],['SIMULIERT',2,96]],[[-.13,.008,.1845],[.03,.008,.1845],[.03,.072,.1845],[-.13,.072,.1845]]);
 node('anchor_suction',[.55,AX,0],{anchor:1,dn:80},QX);node('anchor_discharge',[.385,AX+.3,0],{anchor:1,dn:50});
 M.extras={unit:'process pump',shaftAxisY:AX,parts:M.nodes.filter(n=>n.prims.length).map(n=>n.name),source:'primitives',note:'synthetic training asset, no real plant data'};return finish(M,'pump-process.glb')}
function kit(){const {M,m,node,cx,studsX,studsY}=start(),add=(n,S,mt)=>G.addTo(n,S,mt),pieces=[];let x=0;const piece=(name,w,extras)=>{const n=node(name,[x+w/2,0,0],Object.assign({piece:1},extras||{}));pieces.push(name);x+=w+.25;return n};
 for(const [dn,od,fo,th,nb] of[[50,.06,.165,.018,4],[80,.089,.2,.02,8]]){const r=od/2,fr=fo/2,g=.003;
  const f=piece('flange_pair_dn'+dn,fo,{dn,axis:'x'});add(f,G.merge([cx(fr,-th-g/2,-g/2,24),cx(fr,g/2,th+g/2,24),cx(r,-th-g/2-.04,th+g/2+.04,16),studsX(nb,fr-.022,.008,-th-.014,th+.014)]),m.SS);add(f,cx(fr-.012,-g/2,g/2,24),m.BLACK);
  const R=od*1.5,e=piece('elbow90_dn'+dn,R+od,{dn,ends:[[0,0,0],[-R,R,0]],note:'from the origin along +Y, turning to -X'});add(e,G.merge([G.bend(R,r,Math.PI/2,10,14),G.torus(r+.002,.004,14,4,0),G.move(G.rotate(G.torus(r+.002,.004,14,4,0),G.qAxis([0,0,1],Math.PI/2)),[-R,R,0])]),m.SS)}
 {const r=.03,t=piece('tee_dn50',.24,{dn:50});add(t,G.merge([cx(r,-.12,.12,16),G.prism(r,0,.12,16),G.torus(r+.002,.004,14,4,.035)]),m.SS)}
 {const s=piece('pipe_shoe',.16,{note:'under a pipe, on a rack beam; the pipe axis is 0.10 m over the beam'});add(s,G.merge([G.box(.15,.012,.1,[0,.006,0]),G.box(.15,.07,.01,[0,.047,0]),G.move(G.rotate(G.arc(.032,-.075,.075,Math.PI+.5,2*Math.PI-.5,8),QX),[0,.1,0])]),m.FRAME)}
 {const v=piece('valve_ball_dn50',.27,{dn:50,handle:'valve_ball_dn50_handle'});add(v,G.merge([cx(.052,-.06,.06,20),cx(.03,-.117,.117,16),cx(.0825,-.135,-.117,24),cx(.0825,.117,.135,24),studsX(4,.06,.008,-.146,-.106),studsX(4,.06,.008,.106,.146),G.prism(.024,.04,.082,12),G.prism(.012,.082,.098,8)]),m.SS);
  const h=node('valve_ball_dn50_handle',[v.t[0],.098,0],{pivot:'y',open:0,closed:1.5708,of:'valve_ball_dn50'});add(h,G.merge([G.prism(.02,0,.014,12),G.box(.2,.008,.028,[.09,.01,0]),G.box(.07,.012,.034,[.165,.01,0])]),m.BLUE)}
 {const r=piece('rack_bay',3.32,{width:3,tiers:[2.6,3.5],note:'portal frame; beams carry pipes on pipe_shoe; place every 6 m with rack_stringer between'}),L=[];
  for(const s of[-1,1]){L.push(G.box(.16,4,.16,[s*1.5,2,0]),G.box(.32,.02,.32,[s*1.5,.01,0]));for(const y of[2.6,3.5]){const b=G.box(.5,.07,.07);G.rotate(b,G.qAxis([0,0,1],s*Math.PI/4));L.push(G.move(b,[s*1.26,y-.26,0]))}}
  for(const y of[2.6,3.5])L.push(G.box(3.16,.16,.14,[0,y,0]));add(r,G.merge(L),m.FRAME);
  add(r,G.merge([-1,1].flatMap(s=>[[.11,.11],[.11,-.11],[-.11,.11],[-.11,-.11]].map(([a,b])=>G.move(G.prism(.012,.02,.05,6,{flat:1}),[s*1.5+a,0,b])))),m.SS)}
 {const s=piece('rack_stringer',.14,{length:6,note:'along Z between two rack bays, at a tier height'});add(s,G.box(.12,.14,6,[0,0,0]),m.FRAME)}
 M.extras={kit:'pipes',pieces,source:'primitives',note:'synthetic training asset; clone a node by name, its origin is the piece origin'};return finish(M,'pipe-kit.glb')}
if(require.main===module){pump();kit()}
module.exports={pump,kit};

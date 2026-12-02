#!/usr/bin/env node
/* Scarica oggetti 3D CC0 da Poly Haven (glTF 1k), li ottimizza e li salva come GLB in assets/props/.
   node tools/pipeline/fetch-props.js
   Richiede: node 18+, rete, e @gltf-transform/cli (installato al volo con npx).                    */
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process'),os=require('os');
const ROOT=path.join(__dirname,'..','..'),OUT=path.join(ROOT,'assets','props'),TMP=path.join(os.tmpdir(),'pharmasim-props');
/* Solo oggetti dall'aspetto pulito: carrelli, fusti e cassettiere di Poly Haven sono arrugginiti e in un reparto GMP sarebbero sbagliati. */
const PROPS=['korean_fire_extinguisher_01'];
fs.mkdirSync(OUT,{recursive:true});fs.mkdirSync(TMP,{recursive:true});
const get=async(u,f)=>{if(fs.existsSync(f)&&fs.statSync(f).size>0)return;const r=await fetch(u);if(!r.ok)throw new Error(r.status+' '+u);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,Buffer.from(await r.arrayBuffer()))};
(async()=>{const man=[];
 for(const id of PROPS){try{const info=await (await fetch('https://api.polyhaven.com/files/'+id)).json(),g=info.gltf['1k'].gltf,dir=path.join(TMP,id);
   const main=path.join(dir,path.basename(g.url));await get(g.url,main);for(const rel in g.include)await get(g.include[rel].url,path.join(dir,rel));
   const out=path.join(OUT,id.toLowerCase()+'.glb');
   execFileSync('npx',['--yes','@gltf-transform/cli@4.1.0','optimize',main,out,'--compress','false','--texture-compress','webp','--texture-size','512','--simplify-ratio','0.5','--simplify-error','0.002'],{stdio:'pipe'});
   const kb=Math.round(fs.statSync(out).size/1024);console.log('ok',id,kb+' kB');man.push({file:'props/'+path.basename(out),bytes:fs.statSync(out).size,source:'Poly Haven · '+id,url:'https://polyhaven.com/a/'+id,licence:'CC0 1.0',processing:'glTF 1k → GLB, texture 512 px WebP, mesh semplificata'})}
  catch(e){console.log('FAIL',id,String(e.message).split('\n')[0].slice(0,200))}}
 fs.writeFileSync(path.join(OUT,'manifest.json'),JSON.stringify(man,null,1))})();

/* Browser-side probes injected by the tests (page.addInitScript). They observe; they never change game state.
   PROBE  counts WebGL draw calls / triangles / frames into window.__gl.
   LITE   TEST-SIDE ONLY render reduction for GPU-less machines (no shadows, no MSAA, pixel ratio 1) and
          exposes window.__R3D / window.__scene for statistics. Never shipped with the game. */
const PROBE=`(()=>{const C=[window.WebGL2RenderingContext,window.WebGLRenderingContext].filter(Boolean);window.__gl={calls:0,tris:0,frames:0};
for(const K of C){const P=K.prototype;for(const n of['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const o=P[n];if(!o)continue;
 P[n]=function(m,a,b){window.__gl.calls++;window.__gl.tris+=((n.startsWith('drawElements')?a:b)||0)/3;return o.apply(this,arguments)}}}
const raf=window.requestAnimationFrame.bind(window);(function tick(){window.__gl.frames++;raf(tick)})();})();`;
const LITE=`(()=>{let T;const patch=()=>{if(!T||!T.WebGLRenderer||T.WebGLRenderer.__lite)return;const O=T.WebGLRenderer;
 const N=function(p){const r=new O(Object.assign({},p,{antialias:false}));
  try{Object.defineProperty(r.shadowMap,'enabled',{get(){return false},set(){}})}catch(e){}
  const spr=r.setPixelRatio.bind(r);r.setPixelRatio=()=>spr(1);
  const rr=r.render.bind(r);r.render=function(s,c){if(s&&s.isScene&&(!window.__scene||s.children.length>window.__scene.children.length))window.__scene=s;return rr(s,c)};
  window.__R3D=r;return r};
 N.prototype=O.prototype;N.__lite=true;T.WebGLRenderer=N};
 Object.defineProperty(window,'THREE',{configurable:true,get(){patch();return T},set(v){T=v}});})();`;
/* average fps / draw calls / triangles over a window of real time */
async function fpsWindow(page,ms=5000){return page.evaluate(ms=>new Promise(r=>{const g=window.__gl,a={c:g.calls,t:g.tris,f:g.frames},t0=performance.now();
 setTimeout(()=>{const dt=(performance.now()-t0)/1000,df=g.frames-a.f;r({fps:+(df/dt).toFixed(2),calls:df?Math.round((g.calls-a.c)/df):0,tris:df?Math.round((g.tris-a.t)/df):0})},ms)}),ms)}
module.exports={PROBE,LITE,fpsWindow};

/* P0 UI/interaction regressions that need no browser (static + pure logic):
   1. a lever is picked along its whole bar (pivot -> grip), not only at the tip: after the valve has swung open the tip can sit under the HUD
   2. the tablet is centred with auto margins (no translateX(-50%)) so crossing the 860 px breakpoint never animates the transform
   3. at >= 861 px the tablet width is capped so the centred device clears the dock column
   4. the tablet's own close control has a 44 px touch target on coarse pointers
                                                                                    node sim/test/regression-p0-ui.js */
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const D=path.join(__dirname,'..'),rd=f=>fs.readFileSync(path.join(D,f),'utf8');
let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok',n,name)};
const hands=rd('hands.js'),css=rd('tablet-os.css').replace(/\/\*[\s\S]*?\*\//g,'');

ok('hxSegD: distance to a segment (tip -> 85 % of the way to the pivot)',()=>{
 const m=hands.match(/function hxSegD\([^)]*\)\{[^\n]*\}/);assert.ok(m,'hxSegD present');
 const hxSegD=new Function(m[0]+';return hxSegD')();
 const a={x:100,y:100},b={x:100,y:300};
 assert.equal(hxSegD(100,200,a,b),0);          /* on the bar */
 assert.equal(hxSegD(130,200,a,b),30);         /* beside the bar */
 assert.equal(hxSegD(100,60,a,b),40);          /* beyond the tip: distance to the end point */
 assert.equal(hxSegD(100,340,a,b),40);
 assert.equal(hxSegD(5,5,a,a),Math.hypot(95,95)); /* degenerate segment */
});
ok('hxPick measures levers against the bar, clamps against the point',()=>{
 const pick=hands.match(/function hxPick\([^\n]*\}\n/)[0];
 assert.ok(/m\.kind==='lever'/.test(pick)&&/hxSegD\(/.test(pick),'lever uses the bar distance');
 assert.ok(/getWorldPosition\(HXV\.b\)/.test(pick),'pivot comes from the lever object');
});
ok('HXDBG.xy returns an uncovered point on the lever bar (tip first)',()=>{
 const xy=hands.match(/xy:id=>\{[^\n]*\}\}\};/)[0];
 assert.ok(/elementFromPoint\(x,y\)===cv/.test(xy)&&/for\(let i=0;i<=8;i\+\+\)/.test(xy),'samples the bar from the tip, first uncovered point wins');
});
ok('tablet is centred with auto margins; no horizontal transform in the desktop rule',()=>{
 const rule=css.match(/#app:not\(\.dcs-on\) #brw\.tos\{box-sizing:border-box;position:absolute;[^}]*\}/)[0];
 assert.ok(/left:0;right:0;margin-inline:auto/.test(rule)&&/transform:none/.test(rule)&&!/translateX\(-50%\)/.test(rule));
 assert.ok(!/#brw\.tos\{transform:translate\(-50%/.test(css),'closed state slides vertically only');
 assert.ok(/#app:not\(\.tab-on\):not\(\.dcs-on\) #brw\.tos\{transform:translateY\(calc\(100% \+ 40px\)\)/.test(css));
});
ok('desktop tablet width clears the dock column (centred, <= 100vw - 312 px), also on short screens',()=>{
 assert.ok(/@media\(min-width:861px\)\{\s*#app\.tab-on:not\(\.dcs-on\)\{--bio-tablet-width:min\(92vw,1400px,calc\(\(100vh - 128px\)\*1\.55\),calc\(100vw - 312px\)\)/.test(css));
 assert.ok(/@media\(max-height:620px\) and \(min-width:861px\)\{[^}]*calc\(100vw - 312px\)/.test(css));
 /* geometry at the QA viewports: centred device right edge <= dock left (dock = right 12 px + ~137 px) */
 for(const [W,H] of [[1920,1080],[1512,982],[1440,900],[1280,800],[1024,768]]){
  const w=Math.min(.92*W,1400,(H-128)*1.55,W-312),right=(W+w)/2,dockLeft=W-12-137;
  assert.ok(right<=dockLeft+2,`${W}x${H}: tablet right ${right.toFixed(0)} vs dock ${dockLeft}`);
  assert.ok(w>(w/1.55)*1.25,'landscape');
 }
});
ok('#tos-close, home and back reach 44 px on coarse pointers',()=>{
 assert.ok(/@media\(pointer:coarse\)\{#tos-home-btn,#tos-back-btn,#tos-close\{width:44px;height:44px\}\}/.test(css));
});
console.log('regression-p0-ui: '+n+' ok');

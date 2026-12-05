/* Regression of the actual CDP evaluation and polling contract, without Chrome. */
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {wait,evaluationError}=require('./e2e/harness');
(async()=>{
 const src=fs.readFileSync(path.join(__dirname,'e2e','tablet-focus.js'),'utf8');
 const context={SIMDBG:{GM:{tt:'task'}},document:{querySelector(s){if(s==='#app')return {classList:{contains:k=>k==='tab-on'}};if(s==='#tt-task'||s==='#tt-br')return {hidden:false,offsetWidth:10,offsetHeight:10};return {classList:{contains:k=>k==='on'},getAttribute:k=>k==='aria-selected'?'true':null}}}};
 vm.createContext(context);
 const task=src.match(/const taskActive=\(\)=>js\(`([\s\S]*?)`\);/);
 const br=src.match(/await wait\(\(\)=>js\('([^']*)'\),'explicit Batch Record navigation'/);
 assert.ok(task&&br,'actual browser predicates found');
 assert.equal(vm.runInContext('typeof GM',context),'undefined','internal game state is private');
 assert.equal(vm.runInContext(task[1],context),true,'task predicate uses exposed game state');
 context.SIMDBG.GM.tt='br';assert.equal(vm.runInContext(task[1],context),false,'task predicate does not accept incorrect tab');
 assert.equal(vm.runInContext(br[1],context),true,'Batch Record predicate uses exposed game state');
 let n=0;await assert.rejects(wait(()=>{n++;throw evaluationError({exception:{className:'ReferenceError',description:'ReferenceError: GM is not defined'}})},'bad reference',1000),/Test evaluation error: bad reference.*GM is not defined/);assert.equal(n,1,'reference error never retried');
 n=0;await assert.rejects(wait(()=>{n++;throw evaluationError({exception:{className:'SyntaxError',description:'SyntaxError: Unexpected token'}})},'bad syntax',1000),/Test evaluation error: bad syntax/);assert.equal(n,1);
 n=0;await assert.rejects(wait(()=>{n++;assert.fail('broken assertion')},'bad assertion',1000),/Test evaluation error: bad assertion/);assert.equal(n,1);
 n=0;assert.equal(await wait(()=>++n===2?'ready':false,'normal readiness',1500),'ready');assert.equal(n,2);
 n=0;assert.equal(await wait(()=>{if(++n===1)throw new TypeError('element not ready');return 'ready'},'transient readiness',1500),'ready');
 await assert.rejects(wait(()=>false,'unfulfilled state',50),/^Error: Timeout: unfulfilled state$/);
 console.log('PASS browser harness: exact tablet predicates, reference/syntax/assertion fail-fast, readiness retry and bounded timeout');
})().catch(e=>{console.error(e);process.exitCode=1});

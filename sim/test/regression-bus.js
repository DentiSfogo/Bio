/* BIO-BUS adapter (contract.md §2): on/emit/off, last, log ring, listener isolation.  node sim/test/regression-bus.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const src=fs.readFileSync(path.join(__dirname,'..','bus.js'),'utf8')+';this.BIO=BIO;';
const ctx={console:{error(){}},performance:{now:()=>1}};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(src,ctx);const B=ctx.BIO;
let got=[];const off=B.on('voice:start',p=>got.push(p.code));B.on('voice:start',()=>{throw Error('boom')});B.on('voice:start',p=>got.push('2:'+p.code));
B.emit('voice:start',{code:'al_welcome'});
assert.deepEqual([...got],['al_welcome','2:al_welcome'],'all listeners run, a throwing listener does not stop the others');
assert.equal(B.err.length,1,'listener error recorded');assert.equal(B.last['voice:start'].code,'al_welcome','last payload');
off();got=[];B.emit('voice:start',{code:'x'});assert.deepEqual([...got],['2:x'],'off() removes only that listener');
for(let i=0;i<400;i++)B.emit('t',{i});assert.equal(B.log.length,300,'log ring capped at 300');assert.equal(B.log[299].p.i,399,'newest last');
assert.equal(JSON.stringify(B.emit('none')),'{}','emit without payload/listeners is harmless');
assert.equal(ctx.window.BIO,B,'exposed on window');
console.log('BIO-BUS: on/emit/off, isolation, log ring: PASS');

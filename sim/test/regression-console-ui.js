const assert=require('node:assert/strict');
const {bcProgress,bcBatch,bcSamples,bcMeter,bcAlarms}=require('../console-ui');
assert.equal(bcProgress(2,4),50);assert.equal(bcProgress(1,0),null);
const rows=[{id:'A',done:true},{id:'B',done:true},{id:'C',done:false}];
assert.deepEqual(bcBatch(rows,1,3,2),{done:1,total:2,current:'C'});assert.equal(bcBatch(rows,-1,3,2),null);assert.equal(bcBatch(rows,1,3,3).current,null);
assert.deepEqual(bcSamples([{st:'cart'},{st:'lab'},{st:'done'},{st:'done',rej:true}]),{cart:1,lab:1,done:1,rejected:1});
assert.deepEqual(bcMeter(30,120),{mass:30,litres:120});assert.deepEqual(bcMeter(4,undefined),{mass:4,litres:null});assert.equal(bcMeter(NaN,100).mass,null);
assert.equal(bcAlarms([{e:'R1',st:'ACK'},{e:'R1',st:'UNACK'},{e:'R1',st:'RTNUN'},{e:'R2',st:'ACK'}],'R1'),2);
console.log('PASS console projections: signed steps, sample states, separate mass/volume and active alarms');

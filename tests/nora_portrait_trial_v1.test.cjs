const assert=require('node:assert/strict');
const {test}=require('node:test');
const nora=require('../assets/nora_portrait_trial_v1.js');
test('Nora exposes the shared dialogue expression IDs with independent variant state',()=>{
 assert.equal(Object.keys(nora.expressions).length,18);
 const changed=nora.select(nora.select(nora.select(nora.initial,'hair','bun'),'outfit','moss'),'expression','surprise');
 assert.deepEqual(changed,{hair:'bun',outfit:'moss',expression:'surprise'});
 assert.deepEqual(nora.select(changed,'hair','braid'),{hair:'braid',outfit:'moss',expression:'surprise'});
 assert.deepEqual(nora.select(changed,'expression','think'),{hair:'bun',outfit:'moss',expression:'think'});
 assert.throws(()=>nora.select(changed,'outfit','unknown'),RangeError);
 assert.equal(nora.initial.hair,'braid');
});

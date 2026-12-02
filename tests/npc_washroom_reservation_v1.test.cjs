// Pure deterministic NPC bath occupancy and player-claim tests.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const window={DungeonEngineV1:{register(){},onTime(){}}};
for(const file of ['npc_core_v1','npc_catalog_v1','washroom_npc_props_v1','life_traces_v2']){
 new Function('window',fs.readFileSync(path.join(__dirname,'../assets',file+'.js'),'utf8'))(window);
}
const N=window.DungeonNpcCoreV1,L=window.DungeonLifeTracesV1;
let checks=0;function ck(v,m){assert(v,m);checks++;}
for(let seed=1;seed<=30;seed++){
 const r=Array.from({length:100},(_,i)=>N.baseRoutineAt('aino',seed,1440+1350+i)).find(x=>x?.activity==='shower');
 ck(!!r,'No shower time');
 const start=r.from,full=[1,2,3].map(stall=>({id:'wash-area',from:start-1,until:start+19,stall}));
 ck(N.validClaims(full),'Claims invalid');
 const waiting=N.routineAt('aino',seed,start+2,full),shown=L.scheduledResident(seed,start+2,full);
 ck(waiting.activity!=='shower'&&!shown.bath,'All stalls full');
 const partial=full.slice(0,1),assigned=N.routineAt('aino',seed,start+2,partial);
 ck(assigned.activity==='shower'&&assigned.stall!==1,'NPC should use another stall');
 const actor={seed,worldMinutes:start+2,scene:'rental-washroom',flags:{playerFacilityClaimsV1:partial}},before=JSON.stringify(actor);
 ck(L.occupancy(actor,'wash-area',{stall:assigned.stall}).busy,'Chosen stall must show occupied');
 ck(JSON.stringify(actor)===before,'Occupancy lookup should not mutate save');
 const short=full.map(v=>({...v,until:start+8}));
 ck(N.routineAt('aino',seed,start+2,short).activity!=='shower','NPC must wait');
 const released=N.routineAt('aino',seed,start+9,short);
 ck(released.activity==='shower'&&released.from===start+8,'Free stall should release waiting NPC');
 ck(!L.scheduledResident(seed,r.until+1,partial).bath,'NPC must release after visit');
}
console.log('PASS: '+checks+' NPC bathroom reservation and save isolation assertions');

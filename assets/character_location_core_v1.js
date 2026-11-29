/* Shared equipment, access and location services. Scene-specific definitions remain injected. */
(function(root){'use strict';
 const freeze=Object.freeze;
 function equipment({storage,definitions,capacity,beforeCommit=()=>{},full=()=>({ok:false,capacityBlocked:true,reason:'隨身空間不足，物品留在原處。'})}){
  const byId=id=>definitions.find(item=>item.id===id);
  const location=(a,id)=>storage.location(a.storageV1,id);
  const worn=a=>definitions.filter(item=>item.slot&&location(a,item.id)===storage.equip(item));
  const matches=(a,outfit)=>Object.entries(outfit).every(([slot,id])=>a.equipmentV1[slot]===id);
  const hasSlots=(a,slots)=>slots.every(slot=>definitions.some(item=>item.slot===slot&&a.equipmentV1[slot]===item.id));
  function move(a,commands,{visual=false}={}){
   const staged={locations:{...a.storageV1.locations}},equipment={...a.equipmentV1};
   const trial=storage.apply(staged,definitions,equipment,commands);if(!trial.ok)return trial;
   if(capacity){const previous=capacity(a),next=capacity({...a,storageV1:staged});if(next.used>next.limit&&next.used>previous.used)return full();}
   if(!visual)beforeCommit(a);
   return storage.apply(a.storageV1,definitions,a.equipmentV1,commands);
  }
  function carryChange(a,id,equip){
   const item=byId(id);if(!item?.slot)return {ok:false,reason:'找不到衣物。'};
   if(location(a,id)!==(equip?'carried':storage.equip(item)))return {ok:false,reason:'衣物不在可操作的位置。'};
   const commands=[],old=a.equipmentV1[item.slot];
   if(equip&&old&&old!==id)commands.push({id:old,to:'carried'});
   commands.push({id,to:equip?storage.equip(item):'carried'});
   return move(a,commands);
  }
  const pending=(a,ids)=>ids.map(byId).filter(item=>item&&location(a,item.id)!==storage.equip(item));
  const restorable=(a,ids)=>pending(a,ids).filter(item=>location(a,item.id)===storage.home(item)&&!a.equipmentV1[item.slot]);
  return freeze({byId,location,worn,matches,hasSlots,move,carryChange,pending,restorable});
 }
 root.DungeonEquipmentCoreV1=freeze({version:'1.0.0',create:equipment});
 function access({keys:defs,locks,initialKeys=()=>[],initialLocked=()=>false}){
  function ensure(a){if(!Array.isArray(a.keyringV1))a.keyringV1=[...initialKeys(a)];if(!a.locksV1)a.locksV1={};for(const id of Object.keys(locks))if(typeof a.locksV1[id]!=='boolean')a.locksV1[id]=!!initialLocked(a,id);return a;}
  const hasKey=(a,id)=>Object.hasOwn(defs,id)&&(Array.isArray(a.keyringV1)?a.keyringV1:initialKeys(a)).includes(id);
  const locked=(a,id)=>Object.hasOwn(locks,id)&&(typeof a.locksV1?.[id]==='boolean'?a.locksV1[id]:!!initialLocked(a,id));
  const keys=a=>Object.values(defs).filter(k=>hasKey(a,k.id));
  const canUnlock=(a,id)=>Object.hasOwn(locks,id)&&hasKey(a,locks[id].key);
  const canPass=(a,id)=>Object.hasOwn(locks,id)&&(!locked(a,id)||canUnlock(a,id));
  function setLock(a,id,value){if(!canUnlock(a,id))return false;ensure(a);a.locksV1[id]=!!value;return true;}
  function grant(a,id){if(!Object.hasOwn(defs,id))return false;ensure(a);if(!hasKey(a,id))a.keyringV1.push(id);return true;}
  return freeze({ensure,hasKey,locked,keys,canUnlock,canPass,setLock,grant});
 }
 root.DungeonAccessCoreV1=freeze({version:'1.0.0',create:access});
 function locations({scenes,routes,known=()=>false,permit=()=>true}){
  const has=id=>Object.hasOwn(scenes,id);
  const defs=routes.map(r=>{if(!has(r.from)||!has(r.to)||!Number.isSafeInteger(r.minutes)||r.minutes<0)throw Error('Invalid location route');return freeze({...r});});
  const visible=(a,r)=>r.hidden!==true||known(a,r);
  const adjacent=a=>defs.filter(r=>r.from===a.scene&&visible(a,r)).map(r=>({...r,allowed:!!permit(a,r)}));
  const resolve=(a,id,action)=>adjacent(a).find(r=>r.id===id&&r.action===action)||null;
  return freeze({scenes,has,routes:freeze(defs),adjacent,resolve});
 }
 root.DungeonLocationCoreV1=freeze({version:'1.0.0',create:locations});
 for(const id of ['character.equipment','world.access','world.locations'])root.DungeonEngineV1.register({id,version:'1.0.0',requires:['engine.registry']});
})(window);

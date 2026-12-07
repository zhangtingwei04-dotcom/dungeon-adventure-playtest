/* Separate city campaign slot. Never reads or writes the legacy forest save. */
(function(root){'use strict';
 const key='dungeon_city_campaign_v1',backupKey=key+'_backup';
 const map=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 // Optional environment record; older city saves need no migration or reset.
 const unit=(v,max)=>Number.isFinite(v)&&v>=0&&v<=max;
 const stamp=(v,minute)=>v===null||Number.isSafeInteger(v)&&v>=0&&v<=minute;
 function validEnvironment(v,now=Infinity){
  return map(v)&&Number.isSafeInteger(v.minute)&&v.minute>=0&&v.minute<=now&&typeof v.inside==='boolean'&&Number.isSafeInteger(v.npc)&&v.npc>=0&&v.npc<=3&&unit(v.roomMist,.91)&&Array.isArray(v.mirrorLevels)&&v.mirrorLevels.length===3&&v.mirrorLevels.every(n=>unit(n,.84))&&['wipedAt','lastWet'].every(key=>Array.isArray(v[key])&&v[key].length===3&&v[key].every(n=>stamp(n,v.minute)));
 }
 function emptyEnvironment(minute=0,inside=false){return {minute,inside,npc:0,roomMist:0,mirrorLevels:[0,0,0],wipedAt:[null,null,null],lastWet:[null,null,null]};}
 function bathEnvironment(previous,minute,stall){
  const e=validEnvironment(previous,minute)?JSON.parse(JSON.stringify(previous)):emptyEnvironment(minute,true);
  const elapsed=minute-e.minute;if(!e.inside)e.roomMist=Math.max(0,e.roomMist-elapsed*.91/30);
  e.minute=minute;e.inside=true;e.roomMist=Math.max(e.roomMist,.7128);
  e.wipedAt.fill(null);e.mirrorLevels=e.mirrorLevels.map(v=>Math.min(.84,Math.max(v,e.roomMist*.95)));
  if(Number.isInteger(stall)&&stall>=1&&stall<=3)e.lastWet[stall-1]=minute;
  return e;
 }
 function valid(a){
  if(!map(a)||!['rental-room','rental-corridor','rental-lobby','rental-street','rental-cafe','rental-washroom','rental-washroom-entry'].includes(a.scene)||!Number.isSafeInteger(a.worldMinutes)||a.worldMinutes<0||
   !map(a.flags)||!map(a.flags.furnitureOpen)||!map(a.equipmentV1)||!map(a.storageV1?.locations)||!map(a.reportV1)||
   !['desk','carried','delivered'].includes(a.reportV1.notice)||!Array.isArray(a.items)||!Array.isArray(a.travelLog)||!Array.isArray(a.notes)||!Array.isArray(a.seen))return false;
  if(a.noraMailV1!==undefined&&!root.DungeonNoraCounterMailV1?.valid(a.noraMailV1))return false;
  if(a.keyringV1!==undefined&&(!Array.isArray(a.keyringV1)||a.keyringV1.some(k=>typeof k!=='string')||new Set(a.keyringV1).size!==a.keyringV1.length))return false;
  if(a.locksV1!==undefined&&(!map(a.locksV1)||Object.values(a.locksV1).some(v=>typeof v!=='boolean')||(a.locksV1.rental_room_door===true&&a.flags.furnitureOpen.door===true)))return false;
  // Verify registered supplies without rejecting legacy saves that have no location overrides.
  const core=root.DungeonCityOpeningV1,defs=core?.roomSupplies||[];
  if(a.npcV1!==undefined&&!root.DungeonNpcCoreV1?.valid(a.npcV1,a.worldMinutes))return false;
  if(a.flags.playerFacilityClaimsV1!==undefined&&!root.DungeonNpcCoreV1?.validClaims(a.flags.playerFacilityClaimsV1,a.worldMinutes))return false;
  if(a.flags.washroomEnvironmentV1!==undefined&&!validEnvironment(a.flags.washroomEnvironmentV1,a.worldMinutes))return false;
  if(a.flags.washroomStockV1!==undefined&&(!core?.validWashroomStock(a.flags.washroomStockV1)||a.flags.washroomStockV1.cycle>core.washroomCycle(a.worldMinutes)))return false;
  if(a.flags.autoDressOnWake!==undefined&&typeof a.flags.autoDressOnWake!=='boolean')return false;
  if(a.flags.sleepOutfitV1!==undefined){
   const ids=a.flags.sleepOutfitV1,defs=core?.wardrobeItems||[];
   if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string'||!defs.some(v=>v.id===id)))return false;
   const slots=ids.map(id=>defs.find(v=>v.id===id).slot);
   if(new Set(slots).size!==slots.length)return false;
  }
  if(a.lifeV1!==undefined&&(!root.DungeonLifeActionsV1?.valid(a.lifeV1)||a.lifeV1.lastSleep!==null&&a.lifeV1.lastSleep>a.worldMinutes))return false;
  for(const key of Object.keys(root.DungeonLifeActionsV1.settings))if(a.flags[key]!==undefined&&typeof a.flags[key]!=='boolean')return false;
  for(const id of ['lobby-lamp','lobby-counter-oil'])if(a.flags.furnitureOpen[id]!==undefined&&typeof a.flags.furnitureOpen[id]!=='boolean')return false;
  const lobbyOverride=a.flags.lobbyWallOverrideV1;
  if(lobbyOverride!==undefined&&(!map(lobbyOverride)||typeof lobbyOverride.on!=='boolean'||!Number.isSafeInteger(lobbyOverride.until)||lobbyOverride.until<0||!([360,1080].includes(lobbyOverride.until%1440))))return false;
  if(a.flags.furnitureOpen.chair!==undefined&&(typeof a.flags.furnitureOpen.chair!=='boolean'||a.flags.furnitureOpen.chair&&a.scene!=='rental-room'))return false;
  if(a.flags.bedMadeV1!==undefined&&typeof a.flags.bedMadeV1!=='boolean')return false;
  const extra=a.flags.extraBagsV1;
  if(extra!==undefined){
   if(!map(extra))return false;
   for(const [id,b] of Object.entries(extra)){
    if(!core?.isBagId(id)||id==='travel-bag'||!map(b)||typeof b.name!=='string'||!b.name.trim()||typeof b.label!=='string'||!b.label.trim()||!Number.isSafeInteger(b.capacity)||b.capacity<1||b.capacity>1000||!['bed','carried','sleep','entry-bench'].includes(b.location))return false;
   }
   if(core.bags(a).filter(b=>b.location==='bed').length>1)return false;
  }
  if(a.flags.sleepBagOverflowV1!==undefined&&typeof a.flags.sleepBagOverflowV1!=='boolean')return false;
  if(a.flags.sleepBagOverflowV1&&a.items.includes('旅行袋'))return false;
  if(a.flags.entryBagPlacedV1!==undefined&&typeof a.flags.entryBagPlacedV1!=='boolean')return false;
  if(a.flags.entryBagPlacedV1&&(a.items.includes('旅行袋')||a.flags.sleepBagOverflowV1))return false;
  if(core?.bags(a).filter(b=>b.location==='entry-bench').length>1)return false;
  if(a.flags.sleepBagsV1!==undefined){
   const ids=a.flags.sleepBagsV1;if(!Array.isArray(ids)||new Set(ids).size!==ids.length||ids.some(id=>!['bed','sleep'].includes(core?.bagById(a,id)?.location)))return false;
  }
  if(core?.bags(a).some(b=>b.location==='sleep'&&!a.flags.sleepBagsV1?.includes(b.id)))return false;
  if(core?.bags(a).filter(b=>b.location==='bed').length>1)return false;
  const homes=a.flags.supplyHomesV1;
  if(homes!==undefined){
   if(!map(homes))return false;
   for(const [id,home] of Object.entries(homes)){
    const def=defs.find(v=>v.id===id);
    if(!def||def.kind==='bag'||!([def.container,'chest','travel-bag'].includes(home)||!!extra&&Object.hasOwn(extra,home)))return false;
   }
  }
  if(a.items.some(v=>typeof v!=='string'))return false;
  if(core?.bags(a).some(b=>core.containerSpace(a,b.id).used>b.capacity))return false;
  for(const def of defs)if(a.items.filter(v=>v===def.name).length>1)return false;
  const expected={academy_uniform:['chest','hanger-1'],starter_tunic:['chest','hanger-2'],academy_trousers:['legs','hanger-3'],starter_trousers:['legs','hanger-4'],academy_boots:['feet','shelf-1'],starter_boots:['feet','shelf-2']};
  const loc=a.storageV1.locations;
  if(Object.keys(loc).length!==6||!Array.isArray(a.equipmentV1.owned)||a.equipmentV1.owned.length!==6||new Set(a.equipmentV1.owned).size!==6)return false;
  for(const [id,[slot,home]] of Object.entries(expected)){
   if(!a.equipmentV1.owned.includes(id)||!['container:wardrobe:'+home,'carried','equipped:'+slot].includes(loc[id]))return false;
   if((loc[id]==='equipped:'+slot)!==(a.equipmentV1[slot]===id))return false;
  }
  const unique=Object.values(loc).filter(x=>x!=='carried');
  if(new Set(unique).size!==unique.length)return false;
  if(['chest','legs','feet'].some(slot=>a.equipmentV1[slot]!==null&&!Object.hasOwn(expected,a.equipmentV1[slot])))return false;
  if(a.items.filter(x=>x==='academy_report_notice').length!==(a.reportV1.notice==='carried'?1:0))return false;
  const done=a.reportV1.completed;
  if(done!==null&&(!map(done)||!Number.isSafeInteger(done.worldMinute)||done.worldMinute<0||done.worldMinute>a.worldMinutes||typeof done.late!=='boolean'||done.day!==Math.floor(done.worldMinute/1440)+1))return false;
  if((done!==null)!==(a.reportV1.notice==='delivered'))return false;
  return true;
 }
 function parse(raw){try{const d=JSON.parse(raw);if(d?.format!=='dungeon-city-campaign-v1'||!valid(d.state))return null;const a=d.state;root.DungeonCityOpeningV1?.ensureLocks(a);root.DungeonNpcCoreV1?.ensure(a);return a;}catch{return null;}}
 function load(storage){try{const raw=storage.getItem(key);if(raw===null)return {status:'empty',state:null};const state=parse(raw);return state?{status:'ok',state}:{status:'invalid',state:null};}catch{return {status:'unavailable',state:null};}}
 function write(storage,state,{replace=false}={}){
  if(!valid(state))return false;
  try{const raw=storage.getItem(key);if(raw!==null&&!parse(raw)&&!replace)return false;
   if(replace&&raw!==null)storage.setItem(backupKey,raw);
   const next=JSON.stringify({format:'dungeon-city-campaign-v1',state});
   if(raw!==next)storage.setItem(key,next);return true;
  }catch{return false;}
 }
 root.DungeonCityCampaignSaveV1=Object.freeze({key,backupKey,valid,load,write,validEnvironment,emptyEnvironment,bathEnvironment});
})(window);

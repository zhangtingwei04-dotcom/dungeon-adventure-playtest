/* NPC data core V1. Shared definitions, independent mutable state and save validation.
   No renderer, schedules, conversations or world-clock advancement. */
(function(root){'use strict';
 const freeze=Object.freeze,copy=value=>JSON.parse(JSON.stringify(value));
 const isMap=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
 const token=v=>typeof v==='string'&&/^[a-z][a-z0-9:-]*$/.test(v);
 const minute=v=>Number.isSafeInteger(v)&&v>=0;
 const unit=v=>Number.isFinite(v)&&v>=0&&v<=100;
 const activities=freeze(['idle','sleep','prepare','wash','shower','return','dress','eat','work','travel','rest']);
 const moods=freeze(['neutral','happy','shy','tired','serious','worried','upset']);
 const places=freeze(['rental-corridor','rental-washroom-entry','rental-washroom','rental-street','town-away']);
 const genders=freeze(['male','female','unknown']);
 const genderLabels=freeze({male:'男性',female:'女性',unknown:'性別不明'});
 const bathPolicies=freeze(['male-window','female-window','free-only','none']);
 const definitions=new Map();
 function genderLabel(gender){return genders.includes(gender)?genderLabels[gender]:null;}
 function byGender(gender){return genders.includes(gender)?Array.from(definitions.values()).filter(def=>def.gender===gender):[];}
 function canUseBath(id,group){
  const policy=definition(id)?.bathAccess;
  if(!policy||policy==='none')return false;
  return group==='all'||(group==='male'&&policy==='male-window')||(group==='female'&&policy==='female-window');
 }
 function deepFreeze(v){if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.values(v).forEach(deepFreeze);freeze(v);}return v;}
 function register(def){
  if(!isMap(def)||!token(def.id)||definitions.has(def.id)||typeof def.name!=='string'||!def.name.trim()||!genders.includes(def.gender)||!bathPolicies.includes(def.bathAccess)||!token(def.bodyProfile)||!token(def.home)||!Array.isArray(def.outfits)||!def.outfits.length||!def.outfits.every(token)||new Set(def.outfits).size!==def.outfits.length||!def.outfits.includes(def.initialOutfit))throw Error('Invalid NPC definition');
  const value=deepFreeze(copy(def));definitions.set(value.id,value);return value;
 }
 const definition=id=>definitions.get(id)||null;
 const locationValid=(def,location)=>location===def.home||places.includes(location);
 function fresh(def,at){
  return {location:def.home,activity:'idle',outfit:def.initialOutfit,vitality:100,cleanliness:100,satiety:100,mood:'neutral',relationship:{met:false,affinity:0,conversations:0,lastTalk:null},updatedAt:at};
 }
 function validResident(id,v,now){
  const def=definition(id),r=v?.relationship;
  return !!def&&isMap(v)&&locationValid(def,v.location)&&activities.includes(v.activity)&&def.outfits.includes(v.outfit)&&['vitality','cleanliness','satiety'].every(k=>unit(v[k]))&&moods.includes(v.mood)&&minute(v.updatedAt)&&v.updatedAt<=now&&isMap(r)&&typeof r.met==='boolean'&&Number.isFinite(r.affinity)&&r.affinity>=-100&&r.affinity<=100&&Number.isSafeInteger(r.conversations)&&r.conversations>=0&&(r.lastTalk===null||minute(r.lastTalk)&&r.lastTalk<=v.updatedAt)&&(!r.met?r.conversations===0&&r.lastTalk===null:true)&&(r.conversations===0?r.lastTalk===null:r.met&&r.lastTalk!==null);
 }
 function valid(data,now){
  return minute(now)&&isMap(data)&&data.version===1&&isMap(data.residents)&&Object.entries(data.residents).every(([id,v])=>validResident(id,v,now));
 }
 function ensure(actor){
  if(!minute(actor?.worldMinutes))throw Error('Invalid NPC world time');
  if(actor.npcV1===undefined)actor.npcV1={version:1,residents:{}};
  if(!valid(actor.npcV1,actor.worldMinutes))throw Error('Invalid NPC save');
  for(const [id,def] of definitions)if(!Object.hasOwn(actor.npcV1.residents,id))actor.npcV1.residents[id]=fresh(def,actor.worldMinutes);
  return actor.npcV1;
 }
 function snapshot(actor,id){const def=definition(id);if(!def)return null;const state=actor?.npcV1?.residents?.[id];return validResident(id,state,actor.worldMinutes)?{profile:copy(def),state:copy(state)}:null;}
 function update(actor,id,patch){
  const def=definition(id);if(!def||!isMap(patch)||Object.keys(patch).some(k=>!['location','activity','outfit','vitality','cleanliness','satiety','mood','relationship'].includes(k)))return {ok:false,reason:'Invalid NPC update'};
  if(patch.relationship!==undefined&&(!isMap(patch.relationship)||Object.keys(patch.relationship).some(k=>!['met','affinity','conversations','lastTalk'].includes(k))))return {ok:false,reason:'Invalid relationship update'};
  const all=ensure(actor),old=all.residents[id],next={...old,...copy(patch),relationship:{...old.relationship,...patch.relationship},updatedAt:actor.worldMinutes};
  if(!validResident(id,next,actor.worldMinutes))return {ok:false,reason:'Invalid NPC state'};
  all.residents[id]=next;return {ok:true,state:copy(next)};
 }
 function atLocation(actor,location){return Array.from(definitions.keys()).map(id=>snapshot(actor,id)).filter(v=>v&&v.state.location===location);}
 root.DungeonNpcCoreV1=freeze({version:'1.1.0',register,definition,definitions:()=>Array.from(definitions.values()),genders,genderLabel,byGender,bathPolicies,canUseBath,activities,moods,places,valid,ensure,snapshot,update,atLocation});
 root.DungeonEngineV1.register({id:'npc.core',version:'1.1.0',requires:['engine.time']});
})(window);

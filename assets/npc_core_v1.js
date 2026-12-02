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
 // Knowledge is explicit evidence, not an automatic function of affinity.
 const knowledgeFields=freeze(['name','age','education','role','gender']);
 const knowledgeSources=freeze(['introduction','conversation','document']);
 function knowable(def,field){return knowledgeFields.includes(field)&&(field!=='gender'||def.gender!=='unknown')&&(field!=='role'||def.background?.roleStatus==='confirmed')&&fact(def,field)!=null;}
 function fact(def,field){switch(field){case 'name':return def.name;case 'age':return def.age;case 'education':return def.background?.education;case 'role':return def.background?.role;case 'gender':return def.gender;default:return null;}}
 function emptyKnowledge(){return {encounteredAt:null,facts:{}};}
 function validKnowledge(def,k,now){
  return isMap(k)&&(k.encounteredAt===null||minute(k.encounteredAt)&&k.encounteredAt<=now)&&isMap(k.facts)&&Object.entries(k.facts).every(([field,e])=>knowable(def,field)&&isMap(e)&&knowledgeSources.includes(e.source)&&minute(e.at)&&e.at<=now&&k.encounteredAt!==null&&e.at>=k.encounteredAt)&&Object.keys(k).every(key=>['encounteredAt','facts'].includes(key));
 }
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
  return {location:def.home,activity:'idle',outfit:def.initialOutfit,vitality:100,cleanliness:100,satiety:100,mood:'neutral',knowledge:emptyKnowledge(),relationship:{met:false,affinity:0,conversations:0,lastTalk:null},updatedAt:at};
 }
 function validResident(id,v,now){
  const def=definition(id),r=v?.relationship;
  return !!def&&isMap(v)&&locationValid(def,v.location)&&activities.includes(v.activity)&&def.outfits.includes(v.outfit)&&['vitality','cleanliness','satiety'].every(k=>unit(v[k]))&&moods.includes(v.mood)&&minute(v.updatedAt)&&v.updatedAt<=now&&(v.knowledge===undefined||validKnowledge(def,v.knowledge,now))&&isMap(r)&&typeof r.met==='boolean'&&Number.isFinite(r.affinity)&&r.affinity>=-100&&r.affinity<=100&&Number.isSafeInteger(r.conversations)&&r.conversations>=0&&(r.lastTalk===null||minute(r.lastTalk)&&r.lastTalk<=v.updatedAt)&&(!r.met?r.conversations===0&&r.lastTalk===null:true)&&(r.conversations===0?r.lastTalk===null:r.met&&r.lastTalk!==null);
 }
 function valid(data,now){
  return minute(now)&&isMap(data)&&data.version===1&&isMap(data.residents)&&Object.entries(data.residents).every(([id,v])=>validResident(id,v,now));
 }

 // Autonomous resident schedules: deterministic world-time projection, no wall clock,
 // no hidden gender assignment, no player inventory or relationship changes.
 const ainoRoutine=freeze([
  [0,'home','sleep','daily'],[390,'home','prepare','daily'],
  [400,'rental-corridor','travel','daily'],[405,'rental-washroom-entry','wash','daily'],
  [419,'rental-corridor','return','daily'],[425,'home','dress','military'],
  [450,'home','eat','military'],[475,'rental-corridor','travel','military'],
  [480,'rental-street','travel','military'],[490,'town-away','work','military'],
  [720,'town-away','eat','military'],[750,'town-away','rest','military'],
  [780,'town-away','work','military'],[1040,'rental-street','return','military'],
  [1050,'rental-corridor','return','military'],[1055,'home','dress','daily'],
  [1080,'home','eat','daily'],[1140,'home','rest','daily'],
  [1350,'rental-washroom-entry','wash','daily'],[1360,'home','rest','daily'],
  [1390,'rental-washroom-entry','prepare','daily'],[1395,'rental-washroom','shower','daily'],
  [1415,'rental-washroom-entry','return','daily'],[1420,'home','sleep','daily']
 ].map(freeze));
 function dailyShift(seed,day,id){
  let h=2166136261;for(const ch of String(seed??0)+'|'+day+'|'+id)h=Math.imul(h^ch.charCodeAt(0),16777619);
  return ((h>>>0)%11)-5;
 }
 function baseRoutineAt(id,seed,now){
  const def=definition(id);if(id!=='aino'||!def||!minute(now))return null;
  const day=Math.floor(now/1440),m=now%1440,jitter=dailyShift(seed,day,id);
  const entries=ainoRoutine.map(([start,location,activity,outfit],i)=>({start:i===0?0:start+jitter,location:location==='home'?def.home:location,activity,outfit}));
  const i=entries.findIndex(v=>v.start>m),current=entries[i===-1?entries.length-1:i-1],end=i===-1?1440:entries[i].start;
  return {id,location:current.location,activity:current.activity,outfit:current.outfit,from:day*1440+current.start,until:day*1440+end,canTalk:!['sleep','shower','wash','dress','prepare'].includes(current.activity)&&['rental-corridor','rental-washroom-entry','rental-street'].includes(current.location)};
 }
 // Player-first claims are completed game-time intervals, shared by all views.
 const claimKinds=freeze(['entry-basin','washbasin','washbasin-1','washbasin-2','washbasin-3','wash-area','entry-bench']);
 function validClaims(claims,now=Infinity){
  return Array.isArray(claims)&&claims.length<=512&&claims.every(v=>v&&claimKinds.includes(v.id)&&minute(v.from)&&minute(v.until)&&v.until>v.from&&v.until-v.from<=20&&v.until<=now&&(v.id==='wash-area'?Number.isInteger(v.stall)&&v.stall>=1&&v.stall<=3:v.stall===null));
 }
 function claimsFor(actor){const claims=actor?.flags?.playerFacilityClaimsV1;return validClaims(claims)?claims:[];}
 function recordClaim(actor,id,duration,stall=null){
  const from=actor.worldMinutes,claim={id,from,until:from+duration,stall};
  if(!validClaims([claim]))return false;
  const previous=claimsFor(actor).filter(v=>v.until>=from-1440);
  if(previous.length>=512)return false;
  (actor.flags??={}).playerFacilityClaimsV1=[...previous,claim];return true;
 }
 function overlaps(a,from,until){return a.from<until&&a.until>from;}
 function routineAt(id,seed,now,claims=[]){
  const r=baseRoutineAt(id,seed,now);if(!r)return r;
  if(!validClaims(claims))claims=[];
  if(r.location==='rental-washroom-entry'&&r.activity==='wash'){
   // Closest legal public facility first; retain the selected facility for
   // the whole visit. Travel to the inner basin does not require bath access.
   const candidates=[{id:'entry-basin',location:'rental-washroom-entry',distance:0},...[1,2,3].map(n=>({id:'washbasin-'+n,location:'rental-washroom',distance:n}))];
   const free=(facility,t)=>!claims.some(v=>(v.id===facility.id||v.id==='washbasin'&&facility.id==='washbasin-1')&&v.from<t&&t<v.until)&&!(facility.id==='entry-basin'&&root.DungeonLifeTracesV1?.ambientBasinAt(seed,t,claims));
   for(let t=r.from;t<=r.until-8;t++){
    const selected=candidates.find(f=>free(f,t));
    if(!selected)continue;
    const start=t; // Adjacent public room route takes zero game minutes.
    if(now<start)return {...r,location:'rental-corridor',activity:'idle',canTalk:false};
    return {...r,location:selected.location,facility:selected.id,from:start};
   }
   return {...r,location:'rental-corridor',activity:'idle',canTalk:false};
  }
  // NPC waits in the corridor when player-first reservations leave no stall.
  if(r.location==='rental-washroom'&&r.activity==='shower'&&typeof root.DungeonLifeTracesV1?.bathReservation==='function'){
   const assigned=root.DungeonLifeTracesV1.bathReservation(seed,r.from,r.until,claims);
   if(!assigned||now<assigned.from)return {...r,location:'rental-corridor',activity:'idle',canTalk:false};
   return {...r,from:assigned.from,stall:assigned.style+1};
  }
  if(r.location==='rental-washroom-entry'&&['prepare','return'].includes(r.activity)&&claims.some(v=>v.id==='entry-bench'&&v.from<r.from&&overlaps(v,r.from,r.until)&&now<v.until))return {...r,location:'rental-corridor',activity:'idle',canTalk:false};
  return r;
 }

 // Personal inventory is projected from world-time activity. It is never
 // merged into the player's inventory or shared consumable stock.
 const personalCatalog=freeze([
  ['shoes','日常便鞋','footwear'],['boots','軍靴','footwear'],
  ['daily-top','日常上衣','clothing'],['daily-legs','日常長褲','clothing'],
  ['uniform-top','軍校制服上衣','clothing'],['uniform-legs','軍校制服長褲','clothing'],
  ['bag','旅行袋','bag'],['towel','毛巾','hygiene'],['bottle','清潔瓶','hygiene'],
  ['soap','肥皂','hygiene'],['brush','牙刷','hygiene'],['cup','漱口杯','hygiene'],['powder','牙粉罐','hygiene']
 ].map(([key,name,kind])=>freeze({key,name,kind})));
 function personalItems(id,seed,now,claims=[]){
  const r=routineAt(id,seed,now,claims);if(!r)return [];
  const home=definition(id).home,carried='carried:'+id,wear='worn:'+id;
  const bath=r.activity==='shower'&&r.location==='rental-washroom';
  const entry=r.location==='rental-washroom-entry',prepare=entry&&r.activity==='prepare',returning=entry&&r.activity==='return';
  const washing=r.activity==='wash',out=r.outfit==='military',sleep=r.activity==='sleep';
  const stall=bath?(root.DungeonLifeTracesV1?.scheduledResident(seed,now,claims)?.style??2)+1:null;
  const hygieneLocation=washing?r.facility||'entry-basin':bath?'wash-stall-'+stall:prepare||returning?'entry-bench':'cabinet:'+id;
  const place=entry||bath||washing?r.location:home;
  return personalCatalog.map(item=>{
   let location=home,scene=home,status='stored';
   if(item.kind==='footwear'){
    const selected=item.key===(out?'boots':'shoes');
    if(selected&&!sleep){location=bath?'entry-shoes':wear;scene=bath?'rental-washroom-entry':r.location;status=bath?'placed':'worn';}
   }else if(item.kind==='clothing'){
    const selected=item.key.startsWith(out?'uniform-':'daily-');
    if(selected){location=bath?'entry-bag':wear;scene=bath?'rental-washroom-entry':r.location;status=bath?'stored':'worn';}
   }else if(item.kind==='bag'){
    if(bath||prepare||returning){location='entry-bench';scene='rental-washroom-entry';status='placed';}
    else if(out&&r.location!==home){location=carried;scene=r.location;status='carried';}
   }else{
    const oral=['brush','cup','powder'].includes(item.key);
    if(washing&&oral||washing&&item.key==='towel'||bath&&!oral||prepare&&!oral||returning&&!oral){location=hygieneLocation;scene=place;status=washing||bath?'in-use':'placed';}
    else {location='cabinet:'+id;scene='rental-washroom';status='stored';}
   }
   return {...item,id:id+':'+item.key,owner:id,location,scene,status,wet:item.key==='towel'&&(bath||returning)};
  });
 }
 function itemsAt(actor,scene,location=null){
  return Array.from(definitions.keys()).flatMap(id=>personalItems(id,actor.seed,actor.worldMinutes,claimsFor(actor))).filter(v=>v.scene===scene&&(!location||v.location===location));
 }
 function personalItem(actor,itemId){
  return Array.from(definitions.keys()).flatMap(id=>personalItems(id,actor.seed,actor.worldMinutes,claimsFor(actor))).find(v=>v.id===itemId)||null;
 }
 function itemAccess(actor,itemId){const item=personalItem(actor,itemId);return item?{ok:false,reason:'這是其他住戶的私人物品，不能擅自取用。'}:{ok:false,reason:'找不到這件物品。'};}
 function applyRoutine(actor,id,v){
  const routine=routineAt(id,actor.seed,actor.worldMinutes,claimsFor(actor));if(!routine)return v;
  const next={...v,location:routine.location,activity:routine.activity,outfit:routine.outfit,updatedAt:actor.worldMinutes};
  if(!validResident(id,next,actor.worldMinutes))throw Error('Invalid NPC routine projection');
  return next;
 }
 function ensure(actor){
  if(!minute(actor?.worldMinutes))throw Error('Invalid NPC world time');
  if(actor.npcV1===undefined)actor.npcV1={version:1,residents:{}};
  if(!valid(actor.npcV1,actor.worldMinutes))throw Error('Invalid NPC save');
  for(const [id,def] of definitions)if(!Object.hasOwn(actor.npcV1.residents,id))actor.npcV1.residents[id]=fresh(def,actor.worldMinutes);
  for(const [id,v] of Object.entries(actor.npcV1.residents)){if(v.knowledge===undefined)v.knowledge=emptyKnowledge();actor.npcV1.residents[id]=applyRoutine(actor,id,v);}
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
 function encounter(actor,id){
  if(!definition(id))return false;
  const v=ensure(actor).residents[id];
  if(v.knowledge.encounteredAt===null)v.knowledge.encounteredAt=actor.worldMinutes;
  return true;
 }
 function learn(actor,id,field,source){
  const def=definition(id);
  if(!def||!knowable(def,field)||!knowledgeSources.includes(source))return false;
  const v=ensure(actor).residents[id];
  if(v.knowledge.encounteredAt===null)return false;
  if(!Object.hasOwn(v.knowledge.facts,field))v.knowledge.facts[field]={source,at:actor.worldMinutes};
  return true;
 }
 // UI must use this allowlisted view, not the internal snapshot.
 function publicProfile(actor,id){
  const data=snapshot(actor,id);if(!data)return null;
  const {profile:def,state:v}=data,k=v.knowledge||emptyKnowledge();
  if(k.encounteredAt===null)return null;
  const known=field=>Object.hasOwn(k.facts,field)&&knowable(def,field)?fact(def,field):null;
  const gender=known('gender')||'unknown';
  return {id,displayName:known('name')||'陌生人',gender,genderLabel:genderLabel(gender),age:known('age'),education:known('education'),role:known('role'),encounteredAt:k.encounteredAt,knownFields:Object.keys(k.facts).filter(field=>knowable(def,field)),relationship:{met:v.relationship.met,affinity:v.relationship.affinity,conversations:v.relationship.conversations}};
 }

 // Shared encounter authority: no scene sprite, no hidden identity disclosure.
 function encounterOptions(actor){
  if(!minute(actor?.worldMinutes))return [];
  return Array.from(definitions.keys()).flatMap(id=>{
   const routine=routineAt(id,actor.seed,actor.worldMinutes,claimsFor(actor));
   if(!routine?.canTalk||routine.location!==actor.scene)return [];
   const known=publicProfile(actor,id);
   return [{id,label:known?.knownFields.includes('name')?known.displayName:'陌生住戶'}];
  });
 }
 function beginConversation(actor,id,expectedMinute){
  if(actor?.worldMinutes!==expectedMinute||!encounterOptions(actor).some(v=>v.id===id))return {ok:false,reason:'對方已經離開，或現在不方便交談。'};
  ensure(actor);encounter(actor,id);
  const v=snapshot(actor,id).state,first=!v.relationship.met;
  const result=update(actor,id,{relationship:{met:true,conversations:v.relationship.conversations+1,lastTalk:actor.worldMinutes}});
  return result.ok?{ok:true,first,profile:publicProfile(actor,id)}:result;
 }
 function introduce(actor,id,expectedMinute){
  if(actor?.worldMinutes!==expectedMinute||!encounterOptions(actor).some(v=>v.id===id)||!snapshot(actor,id)?.state.relationship.met)return false;
  return learn(actor,id,'name','introduction');
 }
 function knownPeople(actor,gender=null){
  return Array.from(definitions.keys(),id=>publicProfile(actor,id)).filter(v=>v&&(gender===null||v.gender===gender));
 }
 function atLocation(actor,location){return Array.from(definitions.keys()).map(id=>snapshot(actor,id)).filter(v=>v&&v.state.location===location);}
 root.DungeonNpcCoreV1=freeze({version:'1.8.0',personalItems,itemsAt,personalItem,itemAccess,claimsFor,validClaims,recordClaim,baseRoutineAt,encounterOptions,beginConversation,introduce,routineAt,register,definition,definitions:()=>Array.from(definitions.values()),genders,genderLabel,byGender,bathPolicies,canUseBath,encounter,learn,publicProfile,knownPeople,activities,moods,places,valid,ensure,snapshot,update,atLocation});
 root.DungeonEngineV1.register({id:'npc.core',version:'1.8.0',requires:['engine.time']});
 root.DungeonEngineV1.register({id:'npc.schedule',version:'1.0.0',requires:['npc.core']});
 root.DungeonEngineV1.onTime('npc.schedule',actor=>{if(actor.npcV1!==undefined)ensure(actor);});
})(window);

/* 城鎮開場獨立原型；沿用世界時計、旅途紀錄及裝備ID，不寫舊存檔。 */
(function(root){'use strict';root.DungeonCityOpeningV1=(function cityCore(clock,events,time){
 const slots=Object.freeze({chest:"starter_tunic",legs:"starter_trousers",feet:"starter_boots"});
 const outfits=Object.freeze({daily:slots,academy:Object.freeze({chest:"academy_uniform",legs:"academy_trousers",feet:"academy_boots"})});
 const timed=root.DungeonTimedTasksV1,life=root.DungeonLifeActionsV1;
 const reportConfig=Object.freeze({day:1,deadline:660,windows:[
 {start:0,end:540,state:'early',accept:false},{start:540,end:660,state:'on-time',accept:true},{start:660,end:720,state:'late',accept:true},{start:720,end:780,state:'break',accept:false},{start:780,end:1020,state:'late',accept:true},{start:1020,end:1440,state:'closed',accept:false}
 ],messages:{early:'尚未開始受理，請於09:00後再來。', 'on-time':'目前為正常報到時段。',late:'已超過指定時段，可補辦報到。',break:'目前為午休時間，13:00恢復受理。',closed:'事務所已關閉，請隔日09:00後再來。'}});
 // Shared keyring and lock state, independent of ordinary inventory capacity.
 const keyDefs=Object.freeze({rental_room_key:Object.freeze({id:'rental_room_key',name:'出租屋鑰匙'})});
 const lockDefs=Object.freeze({rental_room_door:Object.freeze({key:'rental_room_key',name:'出租屋房門'})});
 const access=root.DungeonAccessCoreV1.create({keys:keyDefs,locks:lockDefs,initialKeys:()=>['rental_room_key'],initialLocked:(a,id)=>id==='rental_room_door'&&a.scene!=='rental-room'});
 const {ensure:ensureLocks,hasKey,locked,keys,canUnlock,canPass,setLock}=access;
 const rentalLock='rental_room_door';
 const noticeId='academy_report_notice';
 const noticeText='軍校教務處・畢業生派遣公文\\n一、請先完成住宿及生活安頓。\\n二、第1日09:00至11:00前往燈火會事務所報到。\\n三、須穿著完整軍校制服，並攜帶本通知。\\n四、後續考察任務由燈火會安排，須遵守當地規範。\\n五、派遣不代表正式錄取，任用資格依考察結果決定。'.replaceAll('\\n','\n');
 const academyReady=a=>equipment.matches(a,outfits.academy);
 const reportStatus=a=>{const status=timed.evaluate(reportConfig,a.worldMinutes),task=a.reportV1;
 const requirements=[{label:'完整軍校制服',ok:academyReady(a)},{label:'攜帶報到通知',ok:a.items.includes(noticeId)}];
 return {...status,completed:task.completed,read:!!a.flags.noticeRead,notice:task.notice,requirements,message:task.completed?(task.completed.late?'已補辦報到，留有遲到紀錄。':'已準時完成報到。'):reportConfig.messages[status.state]};};
 const storage=root.DungeonFurnitureStorageV1;
 const wardrobeItems=Object.freeze([{"id":"academy_uniform","name":"軍校制服上衣","slot":"chest","home":"hanger-1","kind":"uniform","color":"#3c4d56","container":"wardrobe","asset":"assets/interiors/wardrobe-items/uniform-painted-v1.webp"},{"id":"starter_tunic","name":"日常布衣","slot":"chest","home":"hanger-2","kind":"tunic","color":"#cfc7ad","container":"wardrobe","asset":"assets/interiors/wardrobe-items/tunic-painted-v1.webp"},{"id":"academy_trousers","name":"軍校制服長褲","slot":"legs","home":"hanger-3","kind":"trousers","color":"#43525e","container":"wardrobe","asset":"assets/interiors/wardrobe-items/academy-trousers-painted-v1.webp"},{"id":"starter_trousers","name":"日常長褲","slot":"legs","home":"hanger-4","kind":"trousers","color":"#77715c","container":"wardrobe","asset":"assets/interiors/wardrobe-items/trousers-painted-v1.webp"},{"id":"academy_boots","name":"軍靴","slot":"feet","home":"shelf-1","kind":"boots","color":"#46392f","container":"wardrobe","asset":"assets/interiors/wardrobe-items/academy-boots-painted-v1.webp"},{"id":"starter_boots","name":"日常便鞋","slot":"feet","home":"shelf-2","kind":"boots","color":"#74513a","container":"wardrobe","asset":"assets/interiors/wardrobe-items/daily-shoes-painted-v1.webp"}].map(Object.freeze));
 const equipment=root.DungeonEquipmentCoreV1.create({storage,definitions:wardrobeItems,capacity:a=>carryStatus(a),beforeCommit:a=>syncExposure(a),full:()=>fullResult()});
 const {byId:itemById,location:itemLocation,move:moveItems}=equipment;
 const wardrobeContents=a=>storage.contents(a.storageV1,wardrobeItems,'wardrobe');
 const clothingText=(a,id)=>root.DungeonClothingStateV1?.text(a,id,root.DungeonCharacterEnvironmentV1?.gear||{})||'';
 const syncExposure=a=>root.DungeonWeatherV1?.exposure(a,root.DungeonWeatherV1.isIndoor(a.scene));
 // Carry-only equipment action: no remote access to furniture.
 function wearCarried(a,id,equip){
  const item=itemById(id);if(!item)return {ok:false,reason:'找不到衣物。'};
  const result=equipment.carryChange(a,id,equip);if(!result.ok)return result;
  const message=equip?'穿戴了'+item.name+'。':'脫下'+item.name+'，收在隨身物品中。';
  clock.advance(a,1,{reason:'carried-equipment:'+id});events.appendTravel(a,'daily',message,'');
  return {ok:true,message,minutes:1};
 }
 const wornNames=a=>equipment.worn(a).map(item=>item.name);
 // Sleep uses registered equipment IDs and their existing home locations.
 const autoDressOnWake=a=>life.preference(a,'autoDressOnWake');
 const sleepPending=a=>equipment.pending(a,a.flags?.sleepOutfitV1||[]);
 const sleepBagsPending=a=>(a.flags?.sleepBagsV1||[]).map(id=>bagById(a,id)).filter(b=>b&&['bed','sleep'].includes(b.location));
 const hasSleepPending=a=>sleepPending(a).length>0||sleepBagsPending(a).length>0;
 function restoreSleepOutfit(a){
  const available=equipment.restorable(a,a.flags?.sleepOutfitV1||[]);
  if(available.length){const moved=moveItems(a,available.map(item=>({id:item.id,to:storage.equip(item)})));if(!moved.ok)return moved;}
  a.flags.sleepOutfitV1=sleepPending(a).map(item=>item.id);
  const picked=[];for(const bag of sleepBagsPending(a)){const result=moveBag(a,bag.id,'carried');if(result.ok)picked.push(bag.label);}
  const remaining=a.flags.sleepOutfitV1.length+sleepBagsPending(a).length;
  return {ok:true,count:available.length+picked.length,remaining,message:[available.length?'穿回了'+available.map(item=>item.name).join('、')+'。':'',picked.length?'取回了'+picked.join('、')+'。':'',!available.length&&!picked.length?'沒有可立即取回的睡前裝備。':'',remaining?'其餘裝備保留原位，未替換目前衣著。':''].filter(Boolean).join(' ')};
 }
 function prepareSleep(a,{visual=false}={}){
  const worn=equipment.worn(a);
  const record=[...worn,...sleepPending(a).filter(item=>!worn.some(w=>w.slot===item.slot))];
  if(worn.length){const moved=moveItems(a,worn.map(item=>({id:item.id,to:storage.home(item)})),{visual});if(!moved.ok)return moved;}
  a.flags.sleepOutfitV1=record.map(item=>item.id);
  const placed=[];for(const bag of carriedBags(a)){const result=moveBag(a,bag.id,bedBag(a)?'sleep':'bed',{sleep:true});if(result.ok)placed.push(bag.id);}
  a.flags.sleepBagsV1=[...new Set([...sleepBagsPending(a).map(b=>b.id),...placed])];closeStorage(a);leaveDesk(a);life.beforeSleep(a);
  return {ok:true,count:worn.length+placed.length};
 }
 const routine=life.createRoutine({clock,canAct:a=>a.scene==='rental-room',prepare:prepareSleep,wake:life.afterWake,pending:hasSleepPending,restore:restoreSleepOutfit,record:(a,message)=>events.appendTravel(a,'daily',message,'')});
 // Visual plans never advance time, emit events, or mutate the live actor.
 const visualCopy=a=>JSON.parse(JSON.stringify({scene:a.scene,seed:a.seed,worldMinutes:a.worldMinutes,flags:a.flags,storageV1:a.storageV1,equipmentV1:a.equipmentV1,items:a.items}));
 function sleepVisualPreparation(a){const snapshot=visualCopy(a),result=prepareSleep(snapshot,{visual:true});return result.ok?snapshot:null;}
 // Shared clothing presentation: remove displaced garments before equipping replacements.
 function sleepVisualSteps(from,to,mode){
  const state=visualCopy(from),steps=[],taking=mode==='take'||mode==='departure',changing=mode==='change';
  const differs=item=>itemLocation(from,item.id)!==itemLocation(to,item.id);
  const slotOrder=(item,putOn)=>({feet:putOn?2:0,chest:putOn?0:1,legs:putOn?1:2}[item.slot]??3);
  const stores=wardrobeItems.filter(item=>differs(item)&&itemLocation(to,item.id)===storage.home(item)).sort((a,b)=>slotOrder(a,false)-slotOrder(b,false));
  const wears=wardrobeItems.filter(item=>differs(item)&&itemLocation(to,item.id)===storage.equip(item)).sort((a,b)=>slotOrder(a,true)-slotOrder(b,true));
  const carried=changing?wardrobeItems.filter(item=>differs(item)&&itemLocation(to,item.id)==='carried'):[];
  const garments=[...(!taking?stores.map(item=>({item,mode:'store'})):[]),...(taking||changing?wears.map(item=>({item,mode:'take'})):[]),...carried.map(item=>({item,mode:'take'}))];
  if(garments.length){
   const wasOpen=!!state.flags.furnitureOpen?.wardrobe,keepOpen=changing&&!!to.flags.furnitureOpen?.wardrobe;
   if(!wasOpen){(state.flags.furnitureOpen??={}).wardrobe=true;steps.push({kind:'wardrobe',state:visualCopy(state),wait:460});}
   for(const {item,mode:direction} of garments){
    const before=visualCopy(state),result=storage.apply(state.storageV1,wardrobeItems,state.equipmentV1,[{id:item.id,to:itemLocation(to,item.id)}]);
    if(result.ok)steps.push({kind:'item',id:item.id,label:item.name,mode:direction,before,state:visualCopy(state)});
   }
   if(!keepOpen){state.flags.furnitureOpen.wardrobe=false;steps.push({kind:'wardrobe',state:visualCopy(state),wait:460});}
  }
  if(!changing)for(const bag of bags(from)){const target=bagById(to,bag.id);if(!target||target.location===bag.location||(taking?target.location!=='carried':bag.location!=='carried'))continue;
   const before=visualCopy(state),result=moveBag(state,bag.id,target.location,{sleep:true});
   if(result.ok)steps.push({kind:'bag',id:bag.id,label:bag.label,mode:taking?'take':mode,before,state:visualCopy(state)});
  }
  return steps;
 }
 // Keep one fixture registry and switch path; preserve all existing save keys.
 const fixtures=Object.freeze({
  lamp:['rental-room','吊燈','switch-on','switch-off'],
  'desk-lamp':['rental-room','桌上油燈','desk-lamp-on','desk-lamp-off'],
  'lobby-lamp':['rental-lobby','壁燈','lobby-lamp-on','lobby-lamp-off']
 });
 const lightMinute=n=>((n%1440)+1440)%1440;
 const nightWallLights=t=>t>=1080||t<360;
 // Return the next schedule boundary in absolute game minutes (including overnight).
 function lobbyNextLightSwitch(minute){
  const t=lightMinute(minute),day=minute-t;
  return day+(t<360?360:t<1080?1080:1800);
 }
 const lobbyCounterShift=Object.freeze({start:14*60,end:22*60});
 // Provisional back-room errands until the attendant gets a full movement schedule.
 const backRoomVisits=Object.freeze([[840,852],[1080,1100],[1300,1320]].map(Object.freeze));
 const noraLooks=Object.freeze([
  Object.freeze({hair:'braid',outfit:'slate',wardrobe:'braid-slate'}),
  Object.freeze({hair:'bun',outfit:'moss',wardrobe:'bun-moss'})
 ]);
 // Per-NPC visual chronology: stable across scene turns, lighting previews and saves.
 function noraLook(minute){
  const day=Math.floor(Math.max(0,Number(minute)||0)/1440);
  return noraLooks[day%2];
 }
 // Day 1 is Monday; weekends affect Nora, never the public lobby lights.
 function noraSchedule(minute,{preview=false}={}){
  minute=Math.max(0,Number(minute)||0);
  const dayIndex=Math.floor(minute/1440),day=dayIndex+1,weekday=dayIndex%7,t=lightMinute(minute);
  const weekend=weekday>=5,hasMorning=preview||weekday!==6,hasAfternoon=preview||!weekend;
  const morningStart=hasMorning?(dayIndex===0&&!preview?420:480):null;
  const morningEnd=hasMorning?660:null;
  const afternoonStart=hasAfternoon?lobbyCounterShift.start:null,afternoonEnd=hasAfternoon?lobbyCounterShift.end:null;
  const shift=hasMorning&&t>=morningStart&&t<morningEnd?'morning':hasAfternoon&&t>=afternoonStart&&t<afternoonEnd?'afternoon':null;
  const backRoom=shift==='afternoon'&&backRoomVisits.some(([start,end])=>t>=start&&t<end);
  return {day,weekday,weekend,hasMorning,hasAfternoon,morningStart,morningEnd,afternoonStart,afternoonEnd,shift,onDuty:shift!==null,backRoom};
 }
 function noraCounter(a,minute=a.worldMinutes){
  const schedule=noraSchedule(minute,{preview:a.noraDayPreview===true});
  return {...schedule,available:a.scene==='rental-lobby'&&schedule.onDuty&&!schedule.backRoom,
   introduced:a.flags?.noraIntroducedV1===true};
 }
 function introduceNora(a){
  const status=noraCounter(a);
  if(!status.available||status.introduced)return false;
  a.flags??={};a.flags.noraIntroducedV1=true;return true;
 }
 function lobbyLighting(a,{minute,brightness}={}){
  // Visual previews sample a clock face, never a new saved time or a new override.
  const preview=Number.isFinite(minute),t=lightMinute(preview?minute:a.worldMinutes);
  const actual=a.worldMinutes,override=a.flags?.lobbyWallOverrideV1;
  const wallManual=!preview&&override&&actual<override.until&&override.until===lobbyNextLightSwitch(actual);
  const wallOn=wallManual?override.on:nightWallLights(t);
  const clamp=n=>Math.max(0,Math.min(1,n));
  const wallStrength=wallOn?wallManual?1:t>=1080?.56+.44*clamp((t-1080)/12):.35+.65*clamp((360-t)/10):0;
  const sampleMinute=preview?actual-lightMinute(actual)+t:actual;
  const schedule=noraSchedule(sampleMinute,{preview:a.noraDayPreview===true});
  // The attendant owns this lamp; do not inherit the public wall switch.
  const counterOil=schedule.shift==='afternoon'&&(t>=1080||(Number.isFinite(brightness)&&brightness<.62));
  return {wallOn,wallStrength,wallManual:!!wallManual,clerkOnDuty:schedule.onDuty,counterOil,backRoomOn:schedule.backRoom};
 }
 function lightState(a,id,{minute,brightness,preview='auto',occupants=0,scene=a.scene}={}){
  const t=lightMinute(minute??a.worldMinutes);
  if(id==='corridor-lamps')return preview==='on'||(preview!=='off'&&nightWallLights(t));
  if(id==='washroom-lamps')return scene==='rental-washroom-entry'||scene==='rental-washroom'||Number(occupants)>0;
  if(id==='lobby-lamp'||id==='lobby-counter-oil'){
   const state=lobbyLighting(a,{minute,brightness});
   return id==='lobby-lamp'?state.wallOn:state.counterOil;
  }
  return Object.hasOwn(fixtures,id)&&a.flags?.furnitureOpen?.[id]===true;
 }
 function fixtureView(a,id){
  const [scene,name,on,off]=fixtures[id];
  if(a.scene!==scene)return null;
  const lit=lightState(a,id);
  return {id,text:name+(lit?'亮著。':'已熄滅。')+(id==='lobby-lamp'?'手動調整會保留到下一次自動開關。':''),actions:[[lit?off:on,(lit?'熄滅':'點亮')+name]]};
 }
 // Sequence lights using snapshots; the live state remains a single validated action.
 function lightVisualSteps(from,to){
  const state=visualCopy(to),old=from.flags?.furnitureOpen||{},target=to.flags?.furnitureOpen||{};
  const lights=state.flags.furnitureOpen??={};for(const id of ['desk-lamp','lamp'])lights[id]=!!old[id];
  const steps=[];
  for(const [on,order] of [[false,['desk-lamp','lamp']],[true,['lamp','desk-lamp']]])for(const id of order){
   if(!!target[id]!==on||!!lights[id]===on)continue;
   lights[id]=on;steps.push({id,on,state:visualCopy(state),wait:650});
  }
  return steps;
 }
 const objects=Object.freeze([{id:"bed",name:"床",x:20,y:68},{id:"wardrobe",name:"衣櫃",x:13,y:35},{id:"desk",name:"書桌",x:71,y:59},{id:"desk-drawer",name:"上層抽屜"},{id:"desk-drawer-middle",name:"中層抽屜"},{id:"desk-drawer-bottom",name:"下層抽屜"},{id:"window",name:"窗戶",x:48,y:26},{id:"mirror",name:"鏡子",x:84,y:31},{id:"door",name:"房門",x:89,y:65},{id:"chest",name:"木箱"},{id:"lamp",name:"吊燈"},{id:"desk-lamp",name:"桌上油燈"}].map(Object.freeze));
 // Approved second-floor plan: viewed along corridor from the stair landing.
 const floor2=Object.freeze([
  {id:"return",name:"私人房門",side:"left",order:1,access:"existing",scene:"rental-room"},
  {id:"tenant-a",name:"住戶房間 A",side:"left",order:2,access:"private",description:"這是另一位住戶的房間，沒有受到邀請，不宜擅自進入。"},
  {id:"tenant-b",name:"住戶房間 B",side:"left",order:3,access:"private",description:"這扇房門關著。"},
  {id:"storage-room",name:"儲物間",side:"right",order:1,access:"planned",description:"門上掛著儲物間的牌子，裡面存放住宅的備用品。"},
  {id:"washroom",name:"公共盥洗間",side:"right",order:2,access:"existing",scene:"rental-washroom",description:"這裡是住戶共用的盥洗間。"},
  {id:"stairs",name:"下樓樓梯",side:"right",order:0,access:"existing",scene:"rental-lobby"}
 ].map(Object.freeze));
 const actions=Object.freeze({bed:[["rest","稍作休息"]],wardrobe:[["dress","換上日常衣物"],["dress-academy","換上軍校制服"],["undress","換回室內衣著"]],desk:[["read","閱讀校方通知"]],window:[["look","望向街道"]],mirror:[["mirror","整理儀容"]],door:[["leave","走出房間"]],return:[["return","返回出租屋"]]});
 function create(){const equipmentV1={head:null,chest:null,main:null,legs:null,feet:null,neck:null,outer:null,offhand:null,hands:null,bag:null,owned:wardrobeItems.map(item=>item.id),starterOutfitV2:true};const a={seed:20261129,scene:"rental-room",worldMinutes:8*60,seen:[],notes:[],items:[],flags:{furnitureOpen:{lamp:true,window:true,"desk-lamp":true}},travelLog:[],equipmentV1,storageV1:storage.create(wardrobeItems),reportV1:{notice:"desk",completed:null}};ensureLocks(a);life.ensure(a);root.DungeonNpcCoreV1?.ensure(a);events.appendTravel(a,"daily","在出租屋醒來。","今天該看看校方寄來的報到通知。",0);return a}
 const outfitWorn=equipment.matches;
 const ready=a=>equipment.hasSlots(a,["chest","legs","feet"]);
 // The saved toggle retains its original key; preparation now happens at the room door.
 function departurePrep(a){
  if(a.scene!=='rental-room'||!life.preference(a,'autoStreetPrep'))return null;
  const slots=Object.keys(outfits.daily);
  const wearing=slots.filter(slot=>equipment.hasSlots(a,[slot]));
  const preferred=!wearing.length||wearing.some(slot=>a.equipmentV1[slot]===outfits.academy[slot])?outfits.academy:outfits.daily;
  const clothes=[];
  for(const [slot,defaultId] of Object.entries(preferred)){
   if(equipment.hasSlots(a,[slot]))continue;
   const options=[itemById(defaultId),...wardrobeItems.filter(item=>item.slot===slot&&item.id!==defaultId)];
   const item=options.find(item=>['carried',storage.home(item)].includes(itemLocation(a,item.id)));
   if(item)clothes.push({id:item.id,to:storage.equip(item)});
  }
  const bag=carriedBags(a).length?null:bedBag(a);
  return {clothes,bag,minutes:clothes.length+(bag?1:0)};
 }
 function prepareDeparture(a){
  const plan=departurePrep(a);
  if(!plan?.minutes)return {ok:true};
  if(plan.clothes.length){
   const moved=moveItems(a,plan.clothes);if(!moved.ok)return moved;
   clock.advance(a,plan.clothes.length,{reason:'city-opening:auto-departure-dress'});
   events.appendTravel(a,'daily','出門前穿上了'+plan.clothes.map(({id})=>itemById(id).name).join('、')+'。','');
  }
  if(plan.bag)return act(a,'bed','bag-pick:'+plan.bag.id);
  return {ok:true};
 }
 // Arrival is a saved physical anchor. Looking around never writes to it.
 const residentialEntries=Object.freeze(Object.fromEntries([
  ['lobby-stair-foot','rental-corridor','rental-lobby','downstairs','一樓樓梯口','counter'],
  ['lobby-door-inside','rental-street','rental-lobby','return','大門內側','stairs'],
  ['street-door-outside','rental-lobby','rental-street','exit-lobby','出租屋大門外','front'],
  ['cafe-bend','rental-street','rental-cafe','visit-cafe','街角咖啡廳外','front'],
  ['street-cafe-return','rental-cafe','rental-street','return-cafe','對街巷口','front'],
  ['corridor-stair-top','rental-lobby','rental-corridor','upstairs','二樓樓梯口','window']
 ].map(([id,from,scene,action,label,facing])=>[id,Object.freeze({id,from,scene,action,label,facing})])));
 function residentialEntry(a){
  const id=a?.flags?.residentialEntryV1;
  if(typeof id!=='string'||!Object.hasOwn(residentialEntries,id))return null;
  const entry=residentialEntries[id];return entry.scene===a.scene?entry:null;
 }
 function recordResidentialArrival(a,from,to,action){
  if(from===to)return;
  const entry=Object.values(residentialEntries).find(v=>v.from===from&&v.scene===to&&v.action===action);
  if(entry)a.flags.residentialEntryV1=entry.id;
  else delete a.flags.residentialEntryV1;
 }
 const locationGraph=root.DungeonLocationCoreV1.create({
  scenes:Object.freeze({'rental-room':['城鎮出租屋','住宅區・二樓私人房間'],'rental-corridor':['二樓公共走廊','住宅區・二樓住宿區'],'rental-lobby':['一樓大廳','住宅區・一樓入口'],'rental-street':['城鎮街道','住宅區・街道'],'rental-cafe':['街角咖啡廳','住宅區・石板巷轉角'],'rental-washroom':['公共盥洗間','住宅區・二樓共用盥洗間'],'rental-washroom-entry':['公共盥洗間前室','住宅區・二樓置物區']}),
  routes:[{from:'rental-room',to:'rental-corridor',id:'door',action:'leave',minutes:3},{from:'rental-corridor',to:'rental-room',id:'return',action:'return',minutes:3},{from:'rental-corridor',to:'rental-lobby',id:'stairs',action:'downstairs',minutes:3},{from:'rental-lobby',to:'rental-corridor',id:'stairs',action:'upstairs',minutes:3},{from:'rental-lobby',to:'rental-street',id:'street-door',action:'exit-lobby',minutes:0},{from:'rental-street',to:'rental-cafe',id:'cafe-lane',action:'visit-cafe',minutes:2},{from:'rental-cafe',to:'rental-street',id:'cafe-crossing',action:'return-cafe',minutes:2},{from:'rental-street',to:'rental-lobby',id:'return',action:'return',minutes:0},{from:'rental-corridor',to:'rental-washroom-entry',id:'washroom',action:'enter-washroom',minutes:1},{from:'rental-washroom-entry',to:'rental-washroom',id:'entry-slide-door',action:'enter-washroom',minutes:0},{from:'rental-washroom',to:'rental-washroom-entry',id:'return',action:'return',minutes:0},{from:'rental-washroom-entry',to:'rental-corridor',id:'return',action:'return',minutes:1}],
  known:(a,r)=>(a.cityInvestigated?.[a.scene]||[]).includes(r.id),
  permit:(a,r)=>['downstairs','exit-lobby'].includes(r.action)?ready(a):r.from==='rental-room'||r.to==='rental-room'?canPass(a,rentalLock):true
 });
 const containers=Object.freeze({
  "desk-drawer":{name:"上層抽屜",closed:"書桌上層抽屜關著。",open:"上層抽屜已拉開。"},
  "desk-drawer-middle":{name:"中層抽屜",closed:"書桌中層抽屜關著。",open:"中層抽屜已拉開。"},
  "desk-drawer-bottom":{name:"下層抽屜",closed:"書桌下層抽屜關著。",open:"下層抽屜已拉開。"},
  wardrobe:{name:"衣櫃",closed:"衣櫃的門關著。",open:"衣櫃裡的衣物可個別取用。"},
  chest:{name:"木箱",closed:"木箱的蓋子闔著。",open:"木箱蓋已掀起。"}
 });
 // Ordinary personal supplies: absence from the carried list means at their original home.
 const roomSupplies=Object.freeze([
  {id:'notebook',name:'空白筆記本',container:'desk-drawer'},
  {id:'ink',name:'備用墨水瓶',container:'desk-drawer'},
  {id:'personal-letter',name:'私人信件',container:'desk-drawer-middle'},
  {id:'coin-pouch',name:'空錢袋',container:'desk-drawer-middle'},
  {id:'travel-bag',name:'旅行袋',container:'bed',kind:'bag',capacity:24},
  {id:'cloth',name:'備用布巾',container:'chest'}
 ].map(Object.freeze));
 // Immutable item type catalog; existing item locations and saved IDs remain unchanged.
 const itemCatalog=root.DungeonItemCatalogV1.create([
  ...wardrobeItems.map(v=>({...v,category:'clothing'})),
  ...roomSupplies.map(v=>({...v,category:v.kind==='bag'?'bag':'supply'})),
  {id:noticeId,name:'校方通知',category:'quest',protected:true},
  ...Object.values(keyDefs).map(v=>({...v,category:'key',protected:true}))
 ]);
 const bagType=itemCatalog.get('travel-bag');
 // Initial city slot limits; no weight rules or changes to legacy forest inventory.
 const carryLimits=Object.freeze({pockets:6,travelBag:bagType.capacity});
 // The original bag retains its legacy marker; additional instances use unique stable IDs.
 const isBagId=id=>typeof id==='string'&&/^travel-bag(?:-(?:[2-9]|[1-9][0-9]+))?$/.test(id);
 function bags(a){return [{id:'travel-bag',name:bagType.name,label:'初始旅行袋',capacity:bagType.capacity,location:(a.items||[]).includes('旅行袋')?'carried':a.flags?.entryBagPlacedV1?'entry-bench':a.flags?.sleepBagOverflowV1?'sleep':'bed'},...Object.entries(a.flags?.extraBagsV1||{}).map(([id,b])=>({id,name:b.name,label:b.label,capacity:b.capacity,location:b.location}))];}
 const bagById=(a,id)=>bags(a).find(b=>b.id===id);
 const bedBag=a=>bags(a).find(b=>b.location==='bed')||null;
 const entryBag=a=>bags(a).find(b=>b.location==='entry-bench')||null;
 const carriedBags=a=>bags(a).filter(b=>b.location==='carried');
 const bagAccessible=(a,id)=>{const b=bagById(a,id);return !!b&&(b.location==='carried'||['bed','sleep'].includes(b.location)&&a.scene==='rental-room'||b.location==='entry-bench'&&a.scene==='rental-washroom-entry');};
 function addBag(a,{name=bagType.name,label,capacity=bagType.capacity}={}){
  if(!Number.isSafeInteger(capacity)||capacity<1||capacity>1000||typeof name!=='string'||!name.trim())return null;
  const all=a.flags.extraBagsV1??={};let n=2;while(all['travel-bag-'+n])n++;
  const id='travel-bag-'+n;all[id]={name,label:label||name+' '+n,capacity,location:'carried'};return id;
 }
 function moveBag(a,id,to,{sleep=false}={}){
  const b=bagById(a,id),room=a.scene==='rental-room',entry=a.scene==='rental-washroom-entry';
  const allowed=!!b&&((room&&['carried','bed','sleep'].includes(b.location)&&['bed','carried',...(sleep?['sleep']:[])].includes(to))||(entry&&['carried','entry-bench'].includes(b.location)&&['carried','entry-bench'].includes(to)));
  if(!allowed||b.location===to)return {ok:false,reason:'旅行袋不在可操作的位置。'};
  if(to==='entry-bench'&&entryBag(a))return {ok:false,reason:'長椅上已放有旅行袋。'};
  if(to==='bed'&&bedBag(a))return {ok:false,reason:'床邊已放有旅行袋。'};
  if(id==='travel-bag'){if(to==='carried')a.items.push('旅行袋');else a.items=a.items.filter(v=>v!=='旅行袋');a.flags.sleepBagOverflowV1=to==='sleep';a.flags.entryBagPlacedV1=to==='entry-bench';}
  else a.flags.extraBagsV1[id].location=to;
  if(['carried','entry-bench'].includes(to)&&Array.isArray(a.flags.sleepBagsV1))a.flags.sleepBagsV1=a.flags.sleepBagsV1.filter(v=>v!==id);
  return {ok:true,message:to==='entry-bench'?'將'+b.label+'放在前室長椅上。':(to==='bed'?'放下了':'攜帶了')+b.label+'。',minutes:1,moved:[b.label]};
 }
 function carryStatus(a){
  const items=Array.isArray(a.items)?a.items:[],hasBag=carriedBags(a).length>0;
  const pocketUsed=items.filter(v=>v!=='旅行袋').length+Object.values(a.storageV1?.locations||{}).filter(v=>v==='carried').length;
  const bagUsed=carriedBags(a).reduce((n,b)=>n+suppliesAt(a,b.id).length,0);
  const used=pocketUsed,limit=carryLimits.pockets;
  return {used,limit,free:Math.max(0,limit-used),hasBag,pocketUsed,bagUsed,bagLimit:carriedBags(a).reduce((n,b)=>n+b.capacity,0)};
 }
 const fullResult=()=>({ok:false,capacityBlocked:true,reason:'隨身空間不足，物品留在原處。'});
 const supplyHome=(a,item)=>item.kind==='bag'?item.container:a.flags.supplyHomesV1?.[item.id]||item.container;
 const suppliesAt=(a,id)=>containerCore.contents(a,id);
 const storageLimits=Object.freeze({'desk-drawer':4,'desk-drawer-middle':4,'desk-drawer-bottom':4,chest:20,'travel-bag':24});
 const accepts=(id,item)=>item.kind!=='bag'&&!item.protected&&(id==='chest'||isBagId(id)||item.container===id);
 const containerCore=root.DungeonContainerCoreV1.create({items:()=>roomSupplies,home:supplyHome,carried:(a,item)=>(a.items??[]).includes(item.name),capacity:(a,id)=>bagById(a,id)?.capacity||storageLimits[id]||0,accepts:(a,id,item)=>accepts(id,item)});
 const storableAt=containerCore.storable,containerSpace=containerCore.space;
 const storeFull=()=>({ok:false,capacityBlocked:true,reason:'收納空間不足，物品仍隨身攜帶。'});
 const takeFree=(a,id)=>carryStatus(a).free;
 function quickStorePlan(a,id){
  if(a.scene!=='rental-room'&&!(isBagId(id)&&bagAccessible(a,id)))return {count:0,steps:[]};
  const steps=[];let count=0;
  if(id==='bed')return bedBag(a)?quickStorePlan(a,bedBag(a).id):{count:0,steps:[]};
  if(isBagId(id)&&!bagAccessible(a,id))return {count:0,steps:[]};
  const allDrawers=id==='desk'||id==='desk-drawers',targets=allDrawers?drawerIds:[id];
  for(const target of targets){
   const items=target==='wardrobe'?wardrobeItems.filter(v=>itemLocation(a,v.id)==='carried'):storableAt(a,target);
   if(!items.length)continue;count+=items.length;
   // Opening another drawer closes the previously open drawer. For a desk batch,
   // every target is explicitly opened after the initial close sequence.
   if(!isBagId(target)&&(allDrawers||!isOpen(a,target)))steps.push({id:target,key:'open',wait:400});
   for(const item of items)steps.push(target==='wardrobe'?{id:'wardrobe-item:'+item.id,key:'item-store',wait:100}:{id:target,key:'supply-store:'+item.id,wait:100});
   if(!isBagId(target))steps.push({id:target,key:'close',wait:400});
  }
  if(allDrawers&&count)steps.unshift(...drawerIds.filter(drawer=>isOpen(a,drawer)).map(drawer=>({id:drawer,key:'close',wait:400})));
  return {count,steps};
 }
 const isOpen=(a,id)=>a.flags.furnitureOpen?.[id]===true;
 const drawerIds=Object.freeze(['desk-drawer','desk-drawer-middle','desk-drawer-bottom']);
 const isDrawer=id=>drawerIds.includes(id);
 // Plan only items belonging to the selected desk, in physical top-to-bottom order.
 // All transfers are executed through the existing guarded act() API.
 function deskClaimPlan(a,{includeNotice=true}={}){
  if(a.scene!=='rental-room')return {count:0,steps:[]};
  const steps=[],drawers=drawerIds.filter(id=>suppliesAt(a,id).length>0);
  let count=0;
  if(includeNotice&&a.reportV1.notice==='desk'){steps.push({id:'desk',key:'notice-take',wait:0});count++;}
  for(const id of drawers)count+=suppliesAt(a,id).length;
  if(!count)return {count,steps:[]};
  for(const id of drawerIds)if(isOpen(a,id))steps.push({id,key:'close',wait:400});
  for(const id of drawers){
   const available=suppliesAt(a,id);
   steps.push({id,key:'open',wait:400},{id,key:available.length>1?'supply-take-all':'supply-take:'+available[0].id,wait:100},{id,key:'close',wait:400});
  }
  return {count,steps};
 }
 function quickClaimPlan(a,id){
  if(id==='desk')return deskClaimPlan(a);
  if(id==='desk-drawers')return deskClaimPlan(a,{includeNotice:false});
  if(id==='bed')return a.scene==='rental-room'&&bedBag(a)?quickClaimPlan(a,bedBag(a).id):{count:0,steps:[]};
  if(isBagId(id)&&!bagAccessible(a,id))return {count:0,steps:[]};
  if(a.scene!=='rental-room'&&!(isBagId(id)&&bagAccessible(a,id)))return {count:0,steps:[]};
  const entries=id==='wardrobe'?wardrobeContents(a):(isBagId(id)||['chest',...drawerIds].includes(id))?suppliesAt(a,id):[];
  if(!entries.length)return {count:0,steps:[]};
  const steps=[];
  if(isBagId(id))for(const item of entries)steps.push({id,key:'supply-take:'+item.id,wait:100});
  else {
   if(!isOpen(a,id))steps.push({id,key:'open',wait:400});
   if(id==='wardrobe')for(const item of entries)steps.push({id:'wardrobe-item:'+item.id,key:'item-take',wait:100});
   else steps.push({id,key:entries.length>1?'supply-take-all':'supply-take:'+entries[0].id,wait:100});
   steps.push({id,key:'close',wait:400});
  }
  return {count:entries.length,steps};
 }
 function closeDrawers(a,except){for(const id of drawerIds)if(id!==except)(a.flags.furnitureOpen??={})[id]=false;}
 const seatedAtDesk=a=>a.scene==='rental-room'&&isOpen(a,'chair');
 const deskContext=id=>id==='desk'||id==='desk-drawers'||id==='desk-notice'||['desk-journal','journal-write','journal-read'].includes(id)||id==='chair'||id==='desk-lamp'||id==='report-notice'||isDrawer(id);
 function leaveDesk(a){if(!isOpen(a,'chair'))return false;(a.flags.furnitureOpen??={}).chair=false;return true;}
 function closeStorage(a,except){for(const id of [...drawerIds,'wardrobe','chest'])if(id!==except)(a.flags.furnitureOpen??={})[id]=false;}
 const isWardrobeInteraction=id=>id==="wardrobe"||id==="wardrobe-items"||typeof id==="string"&&id.startsWith("wardrobe-item:");
 function leaveWardrobe(a){if(a.scene!=="rental-room"||!isOpen(a,"wardrobe"))return false;(a.flags.furnitureOpen??={}).wardrobe=false;return true;}
 const curtainState=a=>["open","half","closed"].includes(a.flags.curtainState)?a.flags.curtainState:isOpen(a,"window")?"open":"closed";
 function inspectContainer(a,id){
  const item=containers[id],open=isOpen(a,id);
  const choices=open
   ? [["close","關上"+item.name],...(id==="wardrobe"?[["storage-list","管理衣物"]]:[]),...(actions[id]||[]).filter(([key])=>key==='dress'?!outfitWorn(a,outfits.daily):key==='dress-academy'?!outfitWorn(a,outfits.academy):key==='undress'?wornNames(a).length>0:true)]
   : [["open","打開"+item.name]];
  if(open&&id!=="wardrobe"){
   const available=suppliesAt(a,id);
   if(available.length>1)choices.unshift(["supply-take-all","全部領取"]);
   for(const supply of [...available,...storableAt(a,id)]){
    const carried=a.items.includes(supply.name);
    choices.push([('supply-'+(carried?'store:':'take:'))+supply.id,(carried?'放回':'取出')+supply.name]);
   }
   return {id,text:available.length?('裡面放著'+available.map(v=>v.name).join('、')+'。'):'裡面目前沒有物品。',actions:choices};
  }
  return {id,text:open&&id==="wardrobe"?"衣櫃內有 "+wardrobeContents(a).length+" 件衣物。":open?item.open:item.closed,actions:choices};
 }
 // Shared scheduled access: minute-of-day windows, eligible actor, and full action duration.
 const washroomHours=Object.freeze([
  Object.freeze({start:300,end:1020,group:'none',label:'公共清潔時段'}),
  Object.freeze({start:1020,end:1200,group:'female',label:'女性洗浴時段'}),
  Object.freeze({start:1200,end:1380,group:'male',label:'男性洗浴時段'}),
  Object.freeze({start:1380,end:1740,group:'all',label:'自由洗浴時段'})
 ]);
 const hourLabel=n=>String(Math.floor((n%1440)/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
 function scheduledAccess(windows,minute,group,duration){
  const day=Math.floor(minute/1440),allows=w=>w.group==='all'||w.group===group;
  const windowsNear=[day-1,day,day+1].flatMap(d=>windows.map(w=>({...w,from:d*1440+w.start,to:d*1440+w.end})));
  const current=windowsNear.find(w=>minute>=w.from&&minute<w.to);
  const allowed=!!current&&allows(current)&&minute+duration<=current.to;
  const next=windowsNear.find(w=>w.from>minute&&allows(w)&&w.to-w.from>=duration);
  return {allowed,current,next};
 }
 // One clean shared towel is available per daily housekeeping cycle. Reusable
 // cleaning bottle and soap must also be present; only the towel is consumed.
 const washroomRefreshMinute=300;
 const washroomDefaults=Object.freeze({towel:1,bottle:1,soap:1});
 const washroomCycle=minute=>Math.floor((minute-washroomRefreshMinute)/1440);
 function validWashroomStock(v){return !!v&&Number.isSafeInteger(v.cycle)&&v.cycle>=-1&&Object.keys(washroomDefaults).every(k=>Number.isInteger(v[k])&&v[k]>=0&&v[k]<=washroomDefaults[k])&&(v.towelUsedAt===undefined||(v.towel===0&&Number.isSafeInteger(v.towelUsedAt)&&v.towelUsedAt>=0));}
 function washroomStock(a,offset=0){
  const minute=a.worldMinutes+offset,cycle=washroomCycle(minute),stored=a.flags?.washroomStockV1;
  const stock=validWashroomStock(stored)&&stored.cycle===cycle?stored:{cycle,...washroomDefaults};
  const missing=[['towel','乾淨毛巾'],['bottle','清潔瓶'],['soap','肥皂']].filter(([k])=>stock[k]===0).map(([,label])=>label);
  const towelWet=stock.towel===0&&Number.isSafeInteger(stock.towelUsedAt)?Math.max(0,1-Math.max(0,minute-stock.towelUsedAt)/90):null;
  return {...stock,towelWet,towelState:stock.towel>0?'clean':towelWet===null?'used':towelWet>.5?'wet':towelWet>0?'damp':'used-dry',ready:missing.length===0,missing,nextRefresh:(cycle+1)*1440+washroomRefreshMinute};
 }
 function consumeWashroomStock(a,stock=washroomStock(a)){
  if(!stock.ready)return false;
  (a.flags??={}).washroomStockV1={cycle:stock.cycle,towel:stock.towel-1,bottle:stock.bottle,soap:stock.soap,towelUsedAt:a.worldMinutes};
  return true;
 }
 function washroomStockNotice(stock){const towelNote={wet:'使用過的毛巾仍濕，已放入待洗籃。',damp:'待洗毛巾仍有些潮濕。','used-dry':'待洗毛巾已乾，仍需清洗。',used:'用過的毛巾等待清洗。'}[stock.towelState];return '乾淨毛巾：'+stock.towel+'條｜清潔瓶：'+(stock.bottle?'有':'缺少')+'｜肥皂：'+(stock.soap?'有':'缺少')+'。'+(stock.ready?'':'缺少'+stock.missing.join('、')+'，暫時不能洗澡。')+' 每日05:00補充。'+(towelNote?'\n'+towelNote:'');}
 function washroomAccess(a,offset=0){
  const minute=a.worldMinutes+offset,gender=a.appearanceV1?.gender==='female'?'female':'male';
  const duration=life.hygiene['wash-body'].minutes;
  const {allowed:timeAllowed,current,next}=scheduledAccess(washroomHours,minute,gender,duration),stock=washroomStock(a,offset),allowed=timeAllowed&&stock.ready;
  const nextText=next?(Math.floor(next.from/1440)>Math.floor(minute/1440)?'明日 ':'今日 ')+hourLabel(next.from):'下一個開放時段';
  const currentText=current?current.label+'（'+hourLabel(current.from)+'–'+hourLabel(current.to)+'）':'未開放';
  const reason=timeAllowed?(stock.ready?'目前可以洗浴。':'缺少'+stock.missing.join('、')+'，暫時不能洗澡。'):current?.group==='none'?'目前只開放洗漱及整理儀容。':current?.group!=='all'&&current?.group!==gender?'目前是'+current?.label+'，你不在此時段的適用對象內。':'本時段剩餘時間不足'+duration+'分鐘。';
  return {allowed,timeAllowed,stock,currentText,nextText,reason,notice:currentText+'。'+reason+(!timeAllowed?' 下次開放：'+nextText+'。':'')+'\n'+washroomStockNotice(stock)};
 }
 function inspectRaw(a,id){
  if(id==='cafe-lane'&&a.scene==='rental-street')return {id,text:'對街兩棟屋子之間有一條石板巷。',actions:[['visit-cafe','沿石板巷前往街角咖啡廳']]};
  if(id==='cafe-crossing'&&a.scene==='rental-cafe')return {id,text:'沿原來的彎道走，就能回到出租屋對街。',actions:[['return-cafe','沿巷子返回對街']]};
  if(a.scene==='rental-washroom-entry'&&id==='entry-bench'){const b=entryBag(a),carried=carriedBags(a);return {id,text:b?'長椅上放著你的'+b.label+'，袋內物品仍在原處。':'供住戶暫放個人物品的長椅。',actions:b?[['bag-view:'+b.id,'檢視旅行袋'],['bag-pick:'+b.id,'取回旅行袋']]:carried.map(v=>['bag-place:'+v.id,carried.length===1?'放下旅行袋':'放下'+v.label])};}if(a.scene==='rental-washroom-entry'&&!isBagId(id)){const items={'entry-slide-door':{text:'雙片木製滑門通往公共盥洗間。',actions:[['enter-washroom','拉開雙門進入盥洗間']]},'entry-bench':{text:'供住戶暫放個人物品的長椅。置物功能尚在準備中。',actions:[]},'entry-basin':{text:'可在這裡洗手、洗臉與刷牙。',actions:[['wash-up','洗漱 · 8分鐘']]},'entry-mirror':{text:'洗手台上方的鏡子。',actions:[]},return:{text:'門外是二樓公共走廊。',actions:[['return','返回走廊']]}};return items[id]?{id,...items[id]}:null;}if(a.scene==='rental-washroom'){if(id==='return')return {id,text:'門外是盥洗間前室。',actions:[['return','返回前室']]};if(/^washbasin(-[123])?$/.test(id))return {id,text:'可在這裡洗手、洗臉與刷牙。',actions:[['wash-up','洗漱 · 8分鐘']]};if(id==='wash-area'){const access=washroomAccess(a);return {id,text:'設有遮簾的盥洗區。\n'+access.notice,actions:access.allowed?[['wash-body','盥洗 · 20分鐘']]:[]};}if(/^washroom-mirror(-[123])?$/.test(id))return {id,text:'洗手盆上方的鏡子，可以在這裡整理儀容。',actions:[['mirror','整理儀容']]};if(id==='washroom-cabinet')return {id,text:'公共清潔用品收在木櫃內，供住戶共用。\n'+washroomStockNotice(washroomStock(a)),actions:[]};return null;}if(a.scene==='rental-corridor'&&id==='washroom'){const access=washroomAccess(a,1);return {id,text:'這裡是住戶共用的盥洗間。\n05:00–17:00 公共清潔｜17:00–20:00 女性｜20:00–23:00 男性｜23:00–05:00 自由洗浴。\n'+access.notice,actions:[['enter-washroom','進入盥洗間']]};}if(seatedAtDesk(a)&&['desk-journal','journal-write','journal-read'].includes(id))return {id,text:id==='desk-journal'?'將旅程寫入日記，或翻閱過去的紀錄。':id==='journal-write'?'選擇要寫入的日記頁。':'選擇要閱讀的日記頁。',actions:id==='desk-journal'?[['journal-write-view','撰寫日記'],['journal-read-view','閱讀日記']]:[]};if(a.scene==='rental-room'&&id==='desk-drawers')return {id,text:'書桌右側有三層抽屜。',actions:drawerIds.map(drawer=>['drawer-view:'+drawer,containers[drawer].name])};if(a.scene==='rental-room'&&id==='desk-notice'){const desk=inspect(a,'desk');return {id,text:a.reportV1.notice==='desk'?'校方通知放在桌上。':a.reportV1.notice==='carried'?'通知已隨身攜帶。':'報到通知已交付。',actions:desk.actions.filter(([key])=>['read','notice-take','notice-store'].includes(key))};}if(id==='bag-place-select'&&a.scene==='rental-room'&&!bedBag(a)&&carriedBags(a).length){const list=carriedBags(a);return {id,text:'選擇要放在床邊的旅行袋。',actions:[...list.map(b=>['bag-place:'+b.id,b.label+'（'+containerSpace(a,b.id).used+'/'+b.capacity+' 格）']),['bag-back','返回床邊']]};}if(isBagId(id)&&bagAccessible(a,id)){const items=suppliesAt(a,id);return {id,text:items.length?'袋內有：'+items.map(v=>v.name).join('、')+'。':'旅行袋目前是空的。',actions:[...items.map(v=>['supply-take:'+v.id,'取出'+v.name]),...storableAt(a,id).map(v=>['supply-store:'+v.id,'放入'+v.name]),...(['bed','sleep','entry-bench'].includes(bagById(a,id).location)?[['bag-pick:'+id,'攜帶旅行袋'],['bag-back',bagById(a,id).location==='entry-bench'?'返回長椅':'返回床邊']]:[])]};}if(id==="report-notice"&&((a.scene==="rental-room"&&a.reportV1.notice==='desk')||a.items.includes(noticeId)))return {id,text:noticeText,actions:[...(a.scene==='rental-room'&&a.reportV1.notice==='desk'?[['notice-take','收好通知']]:[]),...(a.items.includes(noticeId)&&!a.flags.noticeRead?[['read','閱讀通知']]:[]),...(a.scene==="rental-room"&&a.reportV1.notice==='desk'?[["notice-back","返回書桌"]]:a.scene==="rental-street"?[["report-back","返回事務所"]]:[])]};if(a.scene==="rental-street"&&id==="report-office"){const r=reportStatus(a);const missing=r.requirements.filter(q=>!q.ok);const readyToReport=!r.completed&&missing.length===0;const wait=r.state==='early'?540-r.minute:r.state==='break'?780-r.minute:0;return {id,text:r.completed?'報到手續已辦妥。接下來，等候燈火會的安排。':r.message+(missing.length?'\\n還得準備好'+missing.map(q=>q.label).join('及')+'。':''),actions:[...(readyToReport&&r.accept?[["report","辦理報到"]]:[]),...(readyToReport&&!r.accept&&wait>0?[["wait-open","等候開始受理（"+wait+"分鐘）"]]:[]),...(a.items.includes(noticeId)?[["notice-view","查看報到通知"]]:[])]};}if(a.scene==="rental-room"&&isOpen(a,"wardrobe")){if(id==="wardrobe-items")return {id,text:"選擇要管理的衣物。",actions:[...wardrobeItems.map(item=>["item:"+item.id,item.name+"（"+({carried:"隨身",equipped:"穿戴中",container:"衣櫃"}[itemLocation(a,item.id)?.split(":")[0]]??"未知")+"）"]),["storage-back","返回衣櫃"]]};if(typeof id==="string"&&id.startsWith("wardrobe-item:")){const item=itemById(id.slice(14));if(!item)return null;const pos=itemLocation(a,item.id),home=storage.home(item),worn=item.slot&&pos===storage.equip(item);return {id,text:item.name+"・"+(worn?"穿戴中":pos===home?"存放於衣櫃":"隨身攜帶")+"\n"+clothingText(a,item.id),actions:[...(item.slot&&!worn?[["item-equip","穿上"]]:[]),...(pos===home?[["item-take","收進隨身物品"]]:[]),...(pos!==home?[["item-store",worn?"脫下並放回":"放回衣櫃"]]:[]),["storage-list","返回衣物列表"]]};}}if(a.scene==="rental-corridor"){const door=floor2.find(o=>o.id===id);if(door?.description)return {id,text:door.description,actions:[]};if(id==="return")return {id,text:locked(a,rentalLock)?"自己的房門已上鎖。":"自己的房門未上鎖。",actions:!locked(a,rentalLock)||canUnlock(a,rentalLock)?[["return","回到房間"]]:[]};if(id==="stairs")return {id,text:ready(a)?"木造樓梯通往一樓。":"木造樓梯通往一樓。下樓前，請先回房換好外出衣著與鞋子。",actions:ready(a)?[["downstairs","下樓到一樓大廳"]]:[]};return null;}if(a.scene==="rental-lobby"){const items={stairs:{text:"木造樓梯通往二樓公共走廊。",actions:[["upstairs","上樓回到走廊"]]},"street-door":{text:"玻璃木門通往屋外的石板街。",actions:ready(a)?[["exit-lobby","開門走出大廳"]]:[]},"lobby-window":{text:"拱窗旁的米白窗簾束向兩側，外頭的花盆靠著窗沿。",actions:[]},"lobby-sofa":{text:"沙發靠著窗邊，晴天能看到窗格投在地板上的光影。",actions:[]}};return items[id]?{id,...items[id]}:null;}if(a.scene==="rental-street"){return id==="return"?{id,text:"這扇門通往出租屋的一樓大廳。",actions:[["return","返回一樓大廳"]]}:null;}if(a.scene==="rental-room"&&!objects.some(o=>o.id===id)||a.scene==="rental-street"&&id!=="return"||!["rental-room","rental-street"].includes(a.scene))return null;if(Object.hasOwn(containers,id))return inspectContainer(a,id);if(id==="bed"){const b=bedBag(a),carried=carriedBags(a);return {id,text:(life.bedMade(a)?'床鋪已整理好。':'被褥尚未整理。')+(b?'床邊放著'+b.label+'。':'床邊的旅行袋放置處空著。'),actions:[...actions.bed,['sleep','睡眠'],...(!life.bedMade(a)?[['make-bed','整理床鋪']]:[]),...(hasSleepPending(a)?[['sleep-dress','取回睡前裝備']]:[]),...bags(a).filter(v=>v.location==='sleep').flatMap(v=>[['bag-view:'+v.id,'檢視暫放的'+v.label],['bag-pick:'+v.id,'攜帶暫放的'+v.label]]),...(b?[['bag-view','檢視旅行袋'],['bag-pick:'+b.id,'攜帶旅行袋']]:carried.length===1?[['bag-place:'+carried[0].id,'將旅行袋放回床邊']]:carried.length>1?[['bag-place-select','放置旅行袋']]:[])]};}if(id==="desk")return {id,text:(seatedAtDesk(a)?"你坐在書桌前。":"椅子收在書桌前。")+(a.reportV1.notice==="delivered"?"報到通知已交付。":a.reportV1.notice==="carried"?"報到通知已隨身攜帶。":"桌上放著軍校寄來的報到通知。"),actions:[[seatedAtDesk(a)?"stand-desk":"sit-desk",seatedAtDesk(a)?"起身並推回椅子":"坐下"],...(a.reportV1.notice==="desk"?[["read",a.flags.noticeRead?"查看校方通知":"閱讀校方通知"]]:[]),...(a.reportV1.notice==="desk"?[["notice-take","領取校方通知"]]:[]),...(a.reportV1.notice==="carried"?[["notice-store","將通知放回書桌"]]:[]),["drawer-view:desk-drawer","查看上層抽屜"],["drawer-view:desk-drawer-middle","查看中層抽屜"],["drawer-view:desk-drawer-bottom","查看下層抽屜"]]};if(id==="window"){const state=curtainState(a);return {id,text:{open:"窗簾已拉開，可以看見城鎮。",half:"窗簾半開，部分自然光進入室內。",closed:"窗簾已拉上，只剩少量透光。"}[state],actions:[...([["curtain-open","拉開窗簾"],["curtain-half","半開窗簾"],["curtain-close","拉上窗簾"]].filter(([key])=>key!==({open:"curtain-open",half:"curtain-half",closed:"curtain-close"}[state]))),...(state!=="closed"?actions.window:[])]};}if(id==="door"){const open=isOpen(a,id),lock=locked(a,rentalLock),key=canUnlock(a,rentalLock);return {id,text:open?"房門已打開。":lock?"房門已上鎖。":"房門關著，尚未上鎖。",actions:[...(open?[["door-close","關上房門"]]:lock?(key?[["door-unlock","解鎖房門"]]:[["lock-inspect","調查門鎖"]]):[["door-open","打開房門"],...(key?[["door-lock","上鎖"]]:[])]),...(!lock||key?actions.door:[])]};}const descriptions={bed:"一張簡單的木床，床邊放著昨晚整理好的物品。",desk:a.flags.noticeRead?"校方通知已閱讀，報到事項尚待確認。":"桌上放著軍校寄來的通知。",window:"街巷在窗外延伸。",mirror:"鏡中的自己，正準備開始新的一天。",door:ready(a)?"已經換好外出衣著，可以出門。":"先換好外出衣著，再出門。",return:"沿著街道走回自己的出租屋。"};return {id,text:descriptions[id],actions:actions[id]}}

 function objectOccupancy(a,id,key=null,stall=null){
  const duration=key&&Object.hasOwn(life.hygiene,key)?life.hygiene[key].minutes:0;
  return root.DungeonLifeTracesV1?.occupancy(a,id,{stall,duration})??{busy:false,reason:'',slots:[]};
 }
 function facilitySlots(a,id){
  if(a.scene!=='rental-washroom'||!['washbasin','wash-area','washroom-mirror'].includes(id))return [];
  const shower=id==='wash-area',mirror=id==='washroom-mirror',key=shower?'wash-body':mirror?'mirror':'wash-up',allowed=!shower||washroomAccess(a).allowed;
  return [1,2,3].map(n=>{
   const target=shower?id:id+'-'+n,occupied=objectOccupancy(a,target,key,shower?n:null).busy;
   return {target,slot:n,key,busy:occupied,enabled:allowed&&!occupied,label:occupied?'使用中':!allowed?'暫不可用':shower?'洗澡':mirror?'整理儀容':'洗漱'};
  });
 }
 // One shared umbrella, independent of pocket space and of all visual weather previews.
 const autoLobbyUmbrella=a=>a.flags?.autoLobbyUmbrella!==false;
 const lobbyUmbrellaCarried=a=>a.flags?.lobbyUmbrellaV1==='carried';
 function realStreetRain(a){
  const w=root.DungeonWeatherV1;
  return !!(w?.at&&w?.seedFor&&w.at(w.seedFor(a),a.worldMinutes,'rental-street').rain>.04);
 }
 function setLobbyUmbrella(a,carried){
  (a.flags??={}).lobbyUmbrellaV1=carried?'carried':'stored';
 }
 function umbrellaStatus(a){
  const carried=lobbyUmbrellaCarried(a);
  return {carried,inStand:!carried,open:carried&&['rental-street','rental-cafe'].includes(a.scene)&&realStreetRain(a)};
 }
 function umbrellaAtArrival(a,before,to){
  if(!autoLobbyUmbrella(a))return '';
  const carried=lobbyUmbrellaCarried(a);
  if(before==='rental-lobby'&&to==='rental-street'&&!carried&&realStreetRain(a)){
   setLobbyUmbrella(a,true);return '出門時順手拿了傘。';
  }
  if(before==='rental-street'&&to==='rental-lobby'&&carried){
   setLobbyUmbrella(a,false);return '收起雨傘，放回傘桶。';
  }
  return '';
 }
 function inspect(a,id){
  if(id==='umbrella-stand'){
   if(a.scene!=='rental-lobby')return null;
   return lobbyUmbrellaCarried(a)?{id,text:'傘桶空著。',actions:[['umbrella-store','放回傘桶']]}:{id,text:'一把收好的雨傘靠著桶緣。',actions:[['umbrella-take','從傘桶取傘']]};
  }
  const npc=root.DungeonNpcCoreV1;
  const personal=npc?.personalItem(a,id);
  if(personal)return personal.scene===a.scene&&['placed','in-use','stored'].includes(personal.status)&&!personal.location.startsWith('entry-bag')?{id,text:personal.name+'。這是其他住戶的私人物品。',actions:[]}:null;
  const view=Object.hasOwn(fixtures,id)?fixtureView(a,id):inspectRaw(a,id);if(!view)return view;
  const location=id==='washroom-cabinet'?'cabinet:aino':id;
  const items=npc?.itemsAt(a,a.scene,location)||[];
  if(items.some(v=>v.status==='placed'))view.text+='\n這裡有其他住戶暫放的私人物品。';
  const occupied=objectOccupancy(a,id);
  if(occupied.busy)return {...view,text:occupied.reason,actions:[]};
  const actions=view.actions.filter(([key])=>!objectOccupancy(a,id,key).busy);
  return actions.length!==view.actions.length?{...view,text:view.text+'\n'+objectOccupancy(a,id,view.actions.find(([key])=>objectOccupancy(a,id,key).busy)?.[0]).reason,actions}:view;
 }
 // Interaction presentation is separate from action authority (travel still
 // calls inspect/act via the navigation dock).
 function interactionView(a,id,{standalone=false,journalAvailable=false}={}){
  const container=Object.hasOwn(containers,id);
  const raw=inspect(a,id);
  if(raw&&id==='desk'){raw.actions=raw.actions.filter(([key])=>!key.startsWith('drawer-view:')&&!['read','notice-take','notice-store'].includes(key));if(journalAvailable&&seatedAtDesk(a))raw.actions.unshift(['journal-view','日記']);if(a.reportV1.notice!=='delivered')raw.actions.push(['desk-notice-view','校方通知']);raw.actions.push(['desk-drawers-view','抽屜']);}
  return root.DungeonObjectInteractionV1.view(raw,{filter:key=>standalone||!(id==='door'&&key==='leave'),exitLabel:choices=>{const back=choices.some(([key])=>root.DungeonObjectInteractionV1.returnAction(id,key,{isDrawer}));return back||container&&isOpen(a,id)?null:container?'返回':'離開';}});
 }
 function interactionEnds(id,key){
  return ((["wardrobe","chest"].includes(id)||isDrawer(id))&&key==="close")||
   (id==="lamp"&&["switch-on","switch-off"].includes(key))||
   (id==="desk-lamp"&&["desk-lamp-on","desk-lamp-off"].includes(key))||
   (id==="door"&&["door-open","door-close"].includes(key))||
   (id==="mirror"&&key==="mirror")||(id==="report-notice"&&key==="notice-take");
 }
 function act(a,id,key,{batch=false,sleepMinutes,stall=null}={}){
  if(root.DungeonNpcCoreV1?.personalItem(a,id))return root.DungeonNpcCoreV1.itemAccess(a,id);
  if(a.scene==='rental-washroom'&&id==='washbasin'&&Object.hasOwn(life.hygiene,key)){id=[1,2,3].map(n=>'washbasin-'+n).find(v=>!objectOccupancy(a,v,key).busy)||id;if(id==='washbasin')return {ok:false,reason:'三個洗手盆均有人使用。'};}
  const occupied=objectOccupancy(a,id,key,stall);if(occupied.busy)return {ok:false,reason:occupied.reason};
  if(id==='wash-area'&&key==='wash-body'&&a.scene==='rental-washroom'&&!washroomAccess(a).allowed)return {ok:false,reason:washroomAccess(a).notice};
  const view=inspect(a,id);if(!root.DungeonObjectInteractionV1.allows(view,key))return {ok:false,reason:"無法在目前位置執行此行動。"};
  if(id==='umbrella-stand'){
   const take=key==='umbrella-take';
   setLobbyUmbrella(a,take);
   const message=take?'從傘桶拿了雨傘。':'把雨傘放回傘桶。';
   events.appendTravel(a,'daily',message,'');return {ok:true,message,minutes:0};
  }
  if(Object.hasOwn(life.hygiene,key)){const stock=key==='wash-body'?washroomStock(a):null;if(stock&&!stock.ready)return {ok:false,reason:washroomStockNotice(stock)};const claimId=['entry-basin','wash-area'].includes(id)||/^washbasin(-[123])?$/.test(id)?id:null;
   if(claimId){const claims=root.DungeonNpcCoreV1;if(claimId==='wash-area'&&stall===null)stall=[1,2,3].find(n=>!objectOccupancy(a,id,key,n).busy)??null;if(!claims?.recordClaim(a,claimId,life.hygiene[key].minutes,stall))return {ok:false,reason:'無法保留設施使用權。'};}
   const result=life.performHygiene(a,key,clock);if(result.ok){if(stock){consumeWashroomStock(a,stock);result.message+=' 用過的毛巾已放入待清洗處。';}events.appendTravel(a,'daily',result.message,'');}return result;}
  if(key==='sit-desk'||key==='stand-desk'){if(key==='sit-desk')(a.flags.furnitureOpen??={}).chair=true;else leaveDesk(a);return {ok:true,message:key==='sit-desk'?'拉出椅子，在書桌前坐下。':'站起身，將椅子推回原位。',minutes:0};}
  if(key.startsWith('bag-pick:')||key.startsWith('bag-place:')){
   const bagId=key.slice(key.indexOf(':')+1),result=moveBag(a,bagId,key.startsWith('bag-pick:')?'carried':a.scene==='rental-washroom-entry'?'entry-bench':'bed');
   if(result.ok){if(a.scene==='rental-washroom-entry'&&id==='entry-bench')root.DungeonNpcCoreV1?.recordClaim(a,id,1);clock.advance(a,1,{reason:'bag-location'});if(!batch)events.appendTravel(a,'daily',result.message,'');}
   return result;
  }
  if(key==='supply-take-all'){
   if(a.scene!=='rental-room'||!isOpen(a,id))return {ok:false,reason:'請先打開收納處。'};
   const available=suppliesAt(a,id);
   if(available.length<2)return {ok:false,reason:'沒有可一次領取的多件物品。'};
   const accepted=available.slice(0,takeFree(a,id));
   if(!accepted.length)return fullResult();
   const minutes=accepted.length,remaining=available.length-minutes;
   a.items.push(...accepted.map(v=>v.name));
   const message='取出了'+accepted.map(v=>v.name).join('、')+'。'+(remaining?'空間不足，剩餘 '+remaining+' 件留在原處。':'');
   clock.advance(a,minutes,{reason:'room-supplies:take-all'});if(!batch)events.appendTravel(a,'daily',message,'');
   return {ok:true,message,minutes,capacityBlocked:remaining>0,moved:accepted.map(v=>v.name)};
  }
  if(key.startsWith('supply-take:')||key.startsWith('supply-store:')){
   const take=key.startsWith('supply-take:');
   const definition=itemCatalog.get(key.split(':')[1]);
   const supply=definition&&['supply','bag'].includes(definition.category)?roomSupplies.find(v=>v.id===definition.id):null;
   if(isBagId(id)&&!bagAccessible(a,id))return {ok:false,reason:'旅行袋不在可操作的位置。'};
   if(!supply||(a.scene!=='rental-room'&&!(isBagId(id)&&bagAccessible(a,id)))||(id==='bed'?supply.kind!=='bag':!isBagId(id)&&!isOpen(a,id)))return {ok:false,reason:'請先打開收納處。'};
   if(take&&!suppliesAt(a,id).includes(supply)||!take&&(!a.items.includes(supply.name)||(id==='bed'?supply.kind!=='bag':!accepts(id,supply))))return {ok:false,reason:'物品不在可操作的位置。'};
   if(take&&supply.kind!=='bag'&&!takeFree(a,id))return fullResult();
   // Taking or setting down a bag does not transfer its contents into pockets.
   if(!take&&supply.kind!=='bag'&&!containerSpace(a,id).free)return storeFull();
   if(take)a.items.push(supply.name);else {a.items=a.items.filter(v=>v!==supply.name);if(supply.kind!=='bag')(a.flags.supplyHomesV1??={})[supply.id]=id;}
   const message=(take?'取出了':'放回了')+supply.name+'。';
   clock.advance(a,1,{reason:'room-supplies:'+key});if(!batch)events.appendTravel(a,'daily',message,'');
   return {ok:true,message,minutes:1,moved:[supply.name]};
  }
  if(key==="lock-inspect")return {ok:true,message:"門鎖需要對應的鑰匙。",minutes:0};
  if(key==="door-lock"||key==="door-unlock"){
   if(isOpen(a,"door")||!setLock(a,rentalLock,key==="door-lock"))return {ok:false,reason:"目前無法操作門鎖。"};
   return {ok:true,message:key==="door-lock"?"房門已上鎖。":"房門已解鎖。",minutes:0};
  }
  if(key==="notice-take"||key==="notice-store"){const take=key==="notice-take";if(take&&!carryStatus(a).free)return fullResult();a.reportV1.notice=take?"carried":"desk";a.items=a.items.filter(v=>v!==noticeId);if(take)a.items.push(noticeId);return {ok:true,message:take?"將報到通知隨身收好。":"將報到通知放回書桌。",minutes:0,moved:["校方通知"]};}
  if(key==="report"){const r=reportStatus(a),result=timed.complete(a.reportV1,reportConfig,a.worldMinutes,r.requirements);if(!result.ok)return result;a.reportV1.notice="delivered";a.items=a.items.filter(v=>v!==noticeId);const message=result.record.late?"辦妥了報到手續，雖然比預定時間晚了一些。":"報到手續辦妥了。";clock.advance(a,2,{reason:"report"});events.appendTravel(a,"daily",message,"後續等待燈火會安排考察。");return {ok:true,message,minutes:2};}
  if(key==="wait-open"){const r=reportStatus(a),minutes=(r.state==="early"?540:780)-r.minute;clock.advance(a,minutes,{reason:"wait"});return {ok:true,message:"事務所開始受理報到了。",minutes};}
  if(typeof id==="string"&&id.startsWith("wardrobe-item:")&&["item-equip","item-take","item-store"].includes(key)){
   const item=itemById(id.slice(14));const to=key==="item-equip"?storage.equip(item):key==="item-take"?"carried":storage.home(item);
   const result=moveItems(a,[{id:item.id,to}]);if(!result.ok)return result;
   const message=key==="item-equip"?"穿戴了"+item.name+"。":key==="item-take"?"取出了"+item.name+"。":"將"+item.name+"放回衣櫃。";
   clock.advance(a,1,{reason:"storage:"+key});if(!batch)events.appendTravel(a,"daily",message,"");return {ok:true,message,minutes:1,moved:[item.name]};
  }
  if(key==="open"||key==="close"){
   if(key==="open")closeStorage(a,id);
   (a.flags.furnitureOpen??={})[id]=key==="open";
   return {ok:true,message:(key==="open"?"打開了":"關上了")+containers[id].name+"。",minutes:0};
  }
  if(key.startsWith("curtain-")){const state={"curtain-open":"open","curtain-half":"half","curtain-close":"closed"}[key];if(state){a.flags.curtainState=state;(a.flags.furnitureOpen??={}).window=state!=="closed";return {ok:true,message:{open:"拉開了窗簾。",half:"將窗簾拉至半開。",closed:"拉上了窗簾。"}[state],minutes:0};}}
  if(Object.hasOwn(fixtures,id)){
   const [,name,onKey]=fixtures[id],on=key===onKey;
   if(id==='lobby-lamp')a.flags.lobbyWallOverrideV1={on,until:lobbyNextLightSwitch(a.worldMinutes)};
   else life.setFixture(a,id,on);
   return {ok:true,message:(on?'點亮了':'熄滅了')+name+'。',minutes:0};
  }
  const departureStarted=a.worldMinutes;
  const routeKeys=["leave","downstairs","upstairs","exit-lobby","return","enter-washroom","visit-cafe","return-cafe"];
  const route=routeKeys.includes(key)?locationGraph.resolve(a,id,key):null;
  if(routeKeys.includes(key)&&!route?.allowed)return {ok:false,reason:"目前無法通行，請確認衣著與門鎖。"};
  if(key==="read"&&a.flags.noticeRead)return {ok:true,message:"再次閱讀報到通知。",minutes:0};
  let minutes=time.cost("inspect"),message="",thought="",to=a.scene;
  if(key==="sleep"||key==="rest"||key==="sleep-dress"){const result=routine.run(a,key==="sleep-dress"?'dress':key,{sleepMinutes});if(result.ok)leaveDesk(a);return result;}
  if(key==='make-bed'){life.makeBed(a);clock.advance(a,2,{reason:'city-opening:make-bed'});const message='將被褥與枕頭整理好了。';events.appendTravel(a,'daily',message,'');return {ok:true,message,minutes:2};}
  if(key==="dress"||key==="dress-academy"){const outfit=outfits[key==="dress"?"daily":"academy"];const name=key==="dress"?"日常衣物":"軍校制服";if(Object.entries(outfit).every(([slot,id])=>a.equipmentV1[slot]===id))return {ok:true,message:"已穿好"+name+"。",minutes:0};const moved=moveItems(a,Object.entries(outfit).map(([slot,id])=>({id,to:"equipped:"+slot})));if(!moved.ok)return moved;message="換上整套"+name+"。";}
  else if(key==="undress"){const worn=wardrobeItems.filter(item=>item.slot&&itemLocation(a,item.id)===storage.equip(item));if(!worn.length)return {ok:true,message:"已是室內衣著。",minutes:0};const moved=moveItems(a,worn.map(item=>({id:item.id,to:storage.home(item)})));if(!moved.ok)return moved;message="換回室內衣著。";}
  else if(key==="read"){a.flags.noticeRead=true;message="閱讀校方通知。";thought="九點到十一點得去燈火會報到，別忘了制服和這份通知。";}
  else if(key==="look"){message="你走到窗前，望向外面的街道。"}
  else if(key==="mirror"){message="整理了自己的儀容。"}
  else if(key==="leave"){const prepared=prepareDeparture(a);if(!prepared.ok)return prepared;const opened=leaveWardrobe(a);closeStorage(a);leaveDesk(a);life.beforeLeave(a);a.flags.furnitureOpen.door=false;const secured=setLock(a,rentalLock,true);minutes=route.minutes;to=route.to;message=(opened?"關上衣櫃後，":"")+"走出私人房間，關上房門"+(secured?"並上鎖":"")+"，來到二樓公共走廊。"}
  else if(key==="enter-washroom"){minutes=route.minutes;to=route.to;message=to==="rental-lobby"?"推開街門，回到一樓大廳。":to==="rental-washroom-entry"?"走進公共盥洗間前室。":"拉開雙門，走進公共盥洗間。";}
  else if(key==="downstairs"){minutes=route.minutes;to=route.to;message="沿著樓梯下到一樓大廳。";}
  else if(key==="upstairs"||key==="exit-lobby"){minutes=route.minutes;to=route.to;message=key==="upstairs"?"沿著樓梯回到二樓走廊。":"打開玻璃木門，來到城鎮街道。";}
  else if(key==="visit-cafe"||key==="return-cafe"){minutes=route.minutes;to=route.to;message=key==="visit-cafe"?"穿過對街的石板巷，來到街角咖啡廳。":"沿石板巷折返，回到出租屋對街。";}
  else if(key==="return"){(a.flags.furnitureOpen??={}).door=false;minutes=route.minutes;to=route.to;const wasLocked=locked(a,rentalLock);if(to==="rental-room"&&wasLocked)setLock(a,rentalLock,false);message=to==="rental-lobby"?"推開街門，回到一樓大廳。":to==="rental-washroom-entry"?"回到盥洗間前室。":to==="rental-corridor"?"回到二樓公共走廊。":wasLocked?"用鑰匙解鎖房門，回到私人房間。":"回到私人房間。"}
  const before=a.scene;clock.advance(a,minutes,{reason:"city-opening:"+key,fromScene:before,toScene:to});a.scene=to;recordResidentialArrival(a,before,to,key);if(key==="return"&&to==="rental-room")life.afterReturn(a);const umbrella=umbrellaAtArrival(a,before,to);if(umbrella)message+=umbrella;events.appendTravel(a,"daily",message,thought);return {ok:true,message:thought||message,minutes:key==="leave"?a.worldMinutes-departureStarted:minutes}
 }
 // Read-only inventory projection, retaining legacy storage and save structures.
 function inventoryEntries(a){
  return [
   ...itemCatalog.list('supply').map(v=>itemCatalog.project(v.id,{location:a.items.includes(v.name)?'pocket':supplyHome(a,v)})),
   ...bags(a).map(b=>({id:b.id,name:b.name,label:b.label,kind:'bag',location:b.location==='carried'?'carried-container':b.location,protected:true,capacity:b.capacity,used:containerSpace(a,b.id).used})),
   ...itemCatalog.list('clothing').map(v=>itemCatalog.project(v.id,{location:itemLocation(a,v.id)==='carried'?'pocket':itemLocation(a,v.id),protected:itemLocation(a,v.id)===storage.equip(v)})),
   itemCatalog.project(noticeId,{location:a.reportV1.notice==='carried'?'pocket':a.reportV1.notice}),
   ...keys(a).map(v=>itemCatalog.project(v.id,{location:'keyring'}))
  ];
 }
 // One shared executor for both animated furniture and carried bag transfers.
 // Individual actions still own all validation and time costs.
 function beginTransfer(a,id,mode='take',singleStep){
  const storing=mode==='store',plan=singleStep?{count:1,steps:[singleStep]}:(storing?quickStorePlan:quickClaimPlan)(a,id);
  return root.DungeonActionFlowV1.transfer({plan,mode,free:()=>carryStatus(a).free,execute:x=>act(a,x.id,x.key,{batch:true}),onFinish:moved=>{
   const target=bagById(a,id)?.label||({desk:'書桌','desk-drawers':'抽屜',wardrobe:'衣櫃',chest:'木箱',bed:'旅行袋','travel-bag':'旅行袋'})[id]||containers[id]?.name||'收納處';
   events.appendTravel(a,'daily',(storing?'將物品存入':'從'+target+'取出')+(storing?target+'：':'：')+moved.join('、')+'。','');
  }});
 }
 return Object.freeze({version:"1.29.1",noraLook,noraSchedule,noraCounter,introduceNora,autoLobbyUmbrella,umbrellaStatus,lightState,lobbyLighting,lobbyNextLightSwitch,departurePrep,prepareDeparture,facilitySlots,objectOccupancy,washroomHours,washroomAccess,washroomStock,validWashroomStock,washroomCycle,scheduledAccess,itemCatalog,locationGraph,residentialEntry,sleepVisualPreparation,sleepVisualSteps,lightVisualSteps,autoDressOnWake,sleepPending,sleepBagsPending,hasSleepPending,bags,bagById,bedBag,entryBag,carriedBags,isBagId,addBag,ensureLocks,keys,hasKey,locked,canUnlock,setLock,keyDefs,lockDefs,objects,floor2,slots,outfits,create,inspect,interactionView,interactionEnds,act,ready,isOpen,seatedAtDesk,deskContext,leaveDesk,isWardrobeInteraction,leaveWardrobe,curtainState,wardrobeItems,wardrobeContents,roomSupplies,suppliesAt,drawerIds,isDrawer,closeDrawers,closeStorage,deskClaimPlan,quickClaimPlan,quickStorePlan,beginTransfer,inventoryEntries,containerSpace,carryStatus,carryLimits,itemLocation,wornNames,wearCarried,reportStatus,noticeText,academyReady});
})(root.DungeonGameTimeV1,root.DungeonEventsV1,root.DungeonSceneActionTimeV1);root.DungeonEngineV1.register({id:'city.opening',version:'1.16.0',requires:['items.catalog','engine.time','engine.events','character.life-actions','items.containers','scene.object-interaction','scene.action-flow','character.equipment','world.access','world.locations'],available:()=>!!root.DungeonSceneActionTimeV1});})(window);
